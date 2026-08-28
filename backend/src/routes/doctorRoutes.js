const router = require('express').Router();
const pool = require('../config/db');

router.get('/', async (req, res) => {
  try {
    const { hospitalId, departmentId, q } = req.query;
    let sql = `
      SELECT d.*, h.hospital_name, h.city, dep.department_name
      FROM doctors d
      JOIN hospitals h ON h.hospital_id=d.hospital_id
      JOIN departments dep ON dep.department_id=d.department_id
      WHERE d.status='ACTIVE' AND h.status='ACTIVE'
    `;
    const params = [];
    if (hospitalId) { sql += ' AND d.hospital_id=?'; params.push(hospitalId); }
    if (departmentId) { sql += ' AND d.department_id=?'; params.push(departmentId); }
    if (q) { sql += ' AND d.doctor_name LIKE ?'; params.push(`%${q}%`); }
    sql += ' ORDER BY d.doctor_name';

    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load doctors' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT d.*, h.hospital_name, h.city, h.address,
             dep.department_name
      FROM doctors d
      JOIN hospitals h ON h.hospital_id=d.hospital_id
      JOIN departments dep ON dep.department_id=d.department_id
      WHERE d.doctor_id=? AND d.status='ACTIVE'
    `, [req.params.id]);

    if (!rows.length) return res.status(404).json({ message: 'Doctor not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load doctor' });
  }
});

router.get('/:id/slots', async (req, res) => {
  try {
    const { date } = req.query;
    if (!date) return res.status(400).json({ message: 'date is required' });

    const [rows] = await pool.query(`
      SELECT s.slot_id, s.slot_date,
             TIME_FORMAT(s.start_time,'%H:%i') AS start_time,
             TIME_FORMAT(s.end_time,'%H:%i') AS end_time,
             s.status
      FROM appointment_slots s
      WHERE s.doctor_id=? AND s.slot_date=?
        AND (s.slot_date > CURDATE() OR (s.slot_date = CURDATE() AND s.start_time > CURTIME()))
      ORDER BY s.start_time
    `, [req.params.id, date]);

    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load slots' });
  }
});

module.exports = router;
