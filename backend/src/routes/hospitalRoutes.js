const router = require('express').Router();
const pool = require('../config/db');

router.get('/', async (req, res) => {
  try {
    const { city, department, q } = req.query;
    let sql = `
      SELECT DISTINCT h.*
      FROM hospitals h
      LEFT JOIN doctors d ON d.hospital_id=h.hospital_id
      LEFT JOIN departments dep ON dep.department_id=d.department_id
      WHERE h.status='ACTIVE'
    `;
    const params = [];

    if (city) { sql += ' AND h.city LIKE ?'; params.push(`%${city}%`); }
    if (department) { sql += ' AND dep.department_name LIKE ?'; params.push(`%${department}%`); }
    if (q) { sql += ' AND (h.hospital_name LIKE ? OR h.city LIKE ?)'; params.push(`%${q}%`, `%${q}%`); }

    sql += ' ORDER BY h.hospital_name';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load hospitals' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const [hospitals] = await pool.query(
      'SELECT * FROM hospitals WHERE hospital_id=? AND status=\'ACTIVE\'', [req.params.id]
    );
    if (!hospitals.length) return res.status(404).json({ message: 'Hospital not found' });

    const [departments] = await pool.query(`
      SELECT DISTINCT dep.*
      FROM departments dep
      JOIN doctors d ON d.department_id=dep.department_id
      WHERE d.hospital_id=? AND d.status='ACTIVE' AND dep.status='ACTIVE'
      ORDER BY dep.department_name
    `, [req.params.id]);

    res.json({ hospital: hospitals[0], departments });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load hospital' });
  }
});

module.exports = router;
