const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
require('dotenv').config();

// Small CSV parser that correctly handles commas inside quoted fields.
function parseCsv(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').trim();
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (ch === '"') {
      if (quoted && next === '"') {
        value += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (ch === ',' && !quoted) {
      row.push(value.trim());
      value = '';
    } else if ((ch === '\n' || ch === '\r') && !quoted) {
      if (ch === '\r' && next === '\n') i++;
      row.push(value.trim());
      if (row.some(v => v !== '')) rows.push(row);
      row = [];
      value = '';
    } else {
      value += ch;
    }
  }

  row.push(value.trim());
  if (row.some(v => v !== '')) rows.push(row);

  const headers = rows.shift().map(h => h.trim());
  return rows.map(values => Object.fromEntries(headers.map((h, i) => [h, values[i] ?? ''])));
}

function numberOrNull(value) {
  if (value === undefined || value === null || String(value).trim() === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`Invalid numeric value: ${value}`);
  return n;
}

function dateString(date) {
  return date.toISOString().slice(0, 10);
}

function timeToMinutes(time) {
  const [h, m] = String(time).split(':').map(Number);
  return h * 60 + m;
}

function minutesToTime(total) {
  const h = Math.floor(total / 60).toString().padStart(2, '0');
  const m = (total % 60).toString().padStart(2, '0');
  return `${h}:${m}:00`;
}

async function seed() {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // This project is intended for local development. Clear dependent data first
    // so the seed can safely be run again while developing.
    await connection.query('DELETE FROM appointments');
    await connection.query('DELETE FROM appointment_slots');
    await connection.query('DELETE FROM doctor_schedules');
    await connection.query('DELETE FROM doctors');
    await connection.query('DELETE FROM hospitals');
    await connection.query('DELETE FROM departments');

    const hospitals = parseCsv(path.join(__dirname, '../../data/hospitals.csv'));
    const departments = parseCsv(path.join(__dirname, '../../data/departments.csv'));
    const doctors = parseCsv(path.join(__dirname, '../../data/doctors.csv'));

    const departmentIds = {};
    for (const d of departments) {
      const [result] = await connection.query(
        `INSERT INTO departments (department_name, description) VALUES (?, ?)`,
        [d.department_name, d.description || null]
      );
      departmentIds[d.department_name] = result.insertId;
    }

    const hospitalIds = {};
    for (const h of hospitals) {
      const latitude = numberOrNull(h.latitude);
      const longitude = numberOrNull(h.longitude);

      const [result] = await connection.query(`
        INSERT INTO hospitals
        (hospital_name, category, address, city, state, pincode, phone, email,
         website, latitude, longitude, source_name, source_url)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        h.hospital_name,
        h.category || null,
        h.address || null,
        h.city,
        h.state || null,
        h.pincode || null,
        h.phone || null,
        h.email || null,
        h.website || null,
        latitude,
        longitude,
        'Government of India - National Hospital Directory (development extract)',
        'https://www.data.gov.in/resource/national-hospital-directory-geo-code-and-additional-parameters-updated-till-last-month'
      ]);

      hospitalIds[h.hospital_key] = result.insertId;
    }

    for (const d of doctors) {
      const hospitalId = hospitalIds[d.hospital_key];
      const departmentId = departmentIds[d.department_name];
      if (!hospitalId || !departmentId) {
        throw new Error(`Doctor mapping failed for ${d.doctor_name}: hospital=${d.hospital_key}, department=${d.department_name}`);
      }

      await connection.query(`
        INSERT INTO doctors
        (hospital_id, department_id, doctor_name, qualification, experience_years,
         consultation_fee, email, phone, data_source)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        hospitalId,
        departmentId,
        d.doctor_name,
        d.qualification || null,
        Number(d.experience_years || 0),
        Number(d.consultation_fee || 0),
        d.email || null,
        d.phone || null,
        'Synthetic development dataset - replace with licensed/public doctor data'
      ]);
    }

    const adminHash = await bcrypt.hash('Admin@123', 12);
    await connection.query(`
      INSERT INTO users (name, email, password_hash, role)
      VALUES ('System Admin', 'admin@healthconnect.local', ?, 'ADMIN')
      ON DUPLICATE KEY UPDATE password_hash=VALUES(password_hash), role='ADMIN'
    `, [adminHash]);

    // Two recurring schedules per doctor: Monday morning and Wednesday afternoon.
    const [doctorRows] = await connection.query('SELECT doctor_id FROM doctors ORDER BY doctor_id');
    for (const doctor of doctorRows) {
      await connection.query(`
        INSERT INTO doctor_schedules
        (doctor_id, day_of_week, start_time, end_time, slot_duration_minutes)
        VALUES (?, 1, '09:00:00', '13:00:00', 30),
               (?, 3, '14:00:00', '18:00:00', 30)
      `, [doctor.doctor_id, doctor.doctor_id]);
    }

    // Generate usable appointment slots for the next 30 days.
    const [schedules] = await connection.query(
      `SELECT * FROM doctor_schedules WHERE status='ACTIVE' ORDER BY schedule_id`
    );

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let slotCount = 0;

    for (let offset = 0; offset < 30; offset++) {
      const date = new Date(today);
      date.setDate(today.getDate() + offset);
      const dateValue = dateString(date);
      const dayOfWeek = date.getDay();

      for (const schedule of schedules) {
        if (Number(schedule.day_of_week) !== dayOfWeek) continue;

        const start = timeToMinutes(schedule.start_time);
        const end = timeToMinutes(schedule.end_time);
        const duration = Number(schedule.slot_duration_minutes);

        for (let current = start; current + duration <= end; current += duration) {
          const [result] = await connection.query(`
            INSERT IGNORE INTO appointment_slots
            (schedule_id, doctor_id, slot_date, start_time, end_time, status)
            VALUES (?, ?, ?, ?, ?, 'AVAILABLE')
          `, [
            schedule.schedule_id,
            schedule.doctor_id,
            dateValue,
            minutesToTime(current),
            minutesToTime(current + duration)
          ]);
          slotCount += result.affectedRows;
        }
      }
    }

    await connection.commit();

    console.log('--------------------------------------------');
    console.log('Health Connect seed completed successfully.');
    console.log(`Hospitals    : ${hospitals.length}`);
    console.log(`Departments  : ${departments.length}`);
    console.log(`Doctors      : ${doctors.length}`);
    console.log(`Schedules    : ${schedules.length}`);
    console.log(`Slots        : ${slotCount}`);
    console.log('Admin login  : admin@healthconnect.local / Admin@123');
    console.log('--------------------------------------------');
  } catch (error) {
    await connection.rollback();
    console.error('Seed failed:', error.message);
    process.exitCode = 1;
  } finally {
    connection.release();
    await pool.end();
  }
}

seed();
