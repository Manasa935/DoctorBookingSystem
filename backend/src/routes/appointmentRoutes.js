const router = require('express').Router();
const crypto = require('crypto');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { sendAppointmentConfirmation, sendAppointmentCancellation } = require('../services/emailService');

router.post('/', authenticate, async (req, res) => {
  if (req.user.role !== 'PATIENT') return res.status(403).json({message:'Only patient accounts can book appointments'});
  const connection = await pool.getConnection();
  try {
    const { slotId, reason } = req.body;
    if (!slotId) return res.status(400).json({ message: 'slotId is required' });

    await connection.beginTransaction();

    const [slotRows] = await connection.query(`
      SELECT s.*, d.doctor_name, d.hospital_id, h.hospital_name,
             dep.department_name
      FROM appointment_slots s
      JOIN doctors d ON d.doctor_id=s.doctor_id
      JOIN hospitals h ON h.hospital_id=d.hospital_id
      JOIN departments dep ON dep.department_id=d.department_id
      WHERE s.slot_id=?
      FOR UPDATE
    `, [slotId]);

    if (!slotRows.length) {
      await connection.rollback();
      return res.status(404).json({ message: 'Slot not found' });
    }

    const slot = slotRows[0];
    const [[dateCheck]] = await connection.query('SELECT (DATE(?) < CURDATE()) AS is_past, (DATE(?) = CURDATE() AND TIME(?) <= CURTIME()) AS is_time_passed', [slot.slot_date, slot.slot_date, slot.start_time]);
    if (dateCheck.is_past || dateCheck.is_time_passed) {
      await connection.rollback();
      return res.status(400).json({message:'Past appointment slots cannot be booked'});
    }
    if (slot.status !== 'AVAILABLE') {
      await connection.rollback();
      return res.status(409).json({ message: 'This slot is no longer available' });
    }

    const appointmentCode = 'HC-' + Date.now().toString(36).toUpperCase() + '-' +
      crypto.randomBytes(2).toString('hex').toUpperCase();

    const [result] = await connection.query(`
      INSERT INTO appointments
      (appointment_code,patient_id,doctor_id,slot_id,reason,status)
      VALUES (?,?,?,?,?,'CONFIRMED')
    `, [appointmentCode, req.user.userId, slot.doctor_id, slotId, reason || null]);

    await connection.query(
      "UPDATE appointment_slots SET status='BOOKED' WHERE slot_id=?",
      [slotId]
    );

    await connection.commit();

    const [userRows] = await pool.query(
      'SELECT name,email FROM users WHERE user_id=?', [req.user.userId]
    );

    const appointment = {
      appointment_id: result.insertId,
      appointment_code: appointmentCode,
      hospital_name: slot.hospital_name,
      department_name: slot.department_name,
      doctor_name: slot.doctor_name,
      slot_date: slot.slot_date,
      start_time: slot.start_time,
      status: 'CONFIRMED'
    };

    try {
      await sendAppointmentConfirmation({
        to: userRows[0].email,
        patientName: userRows[0].name,
        appointment
      });
    } catch (mailErr) {
      console.error('Email sending failed:', mailErr.message);
    }

    res.status(201).json({
      message: 'Appointment booked successfully',
      appointment
    });
  } catch (err) {
    await connection.rollback();
    console.error(err);
    res.status(500).json({ message: 'Could not book appointment' });
  } finally {
    connection.release();
  }
});

router.get('/my', authenticate, async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT a.appointment_id, a.appointment_code, a.reason, a.status,
             DATE_FORMAT(s.slot_date,'%Y-%m-%d') AS appointment_date,
             TIME_FORMAT(s.start_time,'%H:%i') AS appointment_time,
             d.doctor_name, h.hospital_name, h.city,
             dep.department_name
      FROM appointments a
      JOIN appointment_slots s ON s.slot_id=a.slot_id
      JOIN doctors d ON d.doctor_id=a.doctor_id
      JOIN hospitals h ON h.hospital_id=d.hospital_id
      JOIN departments dep ON dep.department_id=d.department_id
      WHERE a.patient_id=?
      ORDER BY s.slot_date DESC, s.start_time DESC
    `, [req.user.userId]);

    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load appointments' });
  }
});

router.patch('/:id/cancel', authenticate, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [rows] = await connection.query(`
      SELECT a.*, s.status AS slot_status
      FROM appointments a
      JOIN appointment_slots s ON s.slot_id=a.slot_id
      WHERE a.appointment_id=? AND a.patient_id=?
      FOR UPDATE
    `, [req.params.id, req.user.userId]);

    if (!rows.length) {
      await connection.rollback();
      return res.status(404).json({ message: 'Appointment not found' });
    }

    const appointment = rows[0];

    if (!['BOOKED','CONFIRMED'].includes(appointment.status)) {
      await connection.rollback();
      return res.status(400).json({ message: 'This appointment cannot be cancelled' });
    }

    await connection.query(
      "UPDATE appointments SET status='CANCELLED', cancelled_at=NOW() WHERE appointment_id=?",
      [req.params.id]
    );

    await connection.query(
      "UPDATE appointment_slots SET status='AVAILABLE' WHERE slot_id=?",
      [appointment.slot_id]
    );

    const [details] = await connection.query(`
      SELECT a.appointment_code, s.slot_date, s.start_time, d.doctor_name,
             h.hospital_name, dep.department_name, u.name AS patient_name, u.email
      FROM appointments a
      JOIN appointment_slots s ON s.slot_id=a.slot_id
      JOIN doctors d ON d.doctor_id=a.doctor_id
      JOIN hospitals h ON h.hospital_id=d.hospital_id
      JOIN departments dep ON dep.department_id=d.department_id
      JOIN users u ON u.user_id=a.patient_id
      WHERE a.appointment_id=?`, [req.params.id]);

    await connection.commit();
    try {
      if (details[0]) await sendAppointmentCancellation({to:details[0].email,patientName:details[0].patient_name,appointment:details[0]});
    } catch(mailErr) { console.error('Cancellation email failed:',mailErr.message); }
    res.json({ message: 'Appointment cancelled and slot released' });
  } catch (err) {
    await connection.rollback();
    console.error(err);
    res.status(500).json({ message: 'Could not cancel appointment' });
  } finally {
    connection.release();
  }
});

module.exports = router;
