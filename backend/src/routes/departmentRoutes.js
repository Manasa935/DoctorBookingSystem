const router = require('express').Router();
const pool = require('../config/db');

router.get('/', async (req, res) => {
  const [rows] = await pool.query(
    "SELECT * FROM departments WHERE status='ACTIVE' ORDER BY department_name"
  );
  res.json(rows);
});

module.exports = router;
