const router = require('express').Router();
const pool = require('../config/db');
const { authenticate, requireAdmin } = require('../middleware/auth');

router.use(authenticate, requireAdmin);

// Admin dashboard statistics
router.get('/stats', async (req, res) => {
  try {
    const [[hospitalResult]] = await pool.query(`
      SELECT COUNT(*) AS count
      FROM hospitals
      WHERE status = 'ACTIVE'
    `);

    const [[doctorResult]] = await pool.query(`
      SELECT COUNT(*) AS count
      FROM doctors
      WHERE status = 'ACTIVE'
    `);

    const [[patientResult]] = await pool.query(`
      SELECT COUNT(*) AS count
      FROM users
      WHERE role = 'PATIENT'
    `);

    const [[appointmentResult]] = await pool.query(`
      SELECT COUNT(*) AS count
      FROM appointments a
      JOIN appointment_slots s ON s.slot_id = a.slot_id
      WHERE s.slot_date >= CURDATE()
        AND a.status IN ('BOOKED', 'CONFIRMED')
    `);

    res.json({
      hospitals: hospitalResult.count,
      doctors: doctorResult.count,
      patients: patientResult.count,
      upcomingAppointments: appointmentResult.count
    });

  } catch (e) {
    console.error('Admin stats error:', e);
    res.status(500).json({
      message: 'Could not load dashboard statistics'
    });
  }
});

router.get('/hospitals', async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT hospital_id, hospital_name, city, state FROM hospitals WHERE status='ACTIVE' ORDER BY hospital_name");
    res.json(rows);
  } catch (e) { console.error(e); res.status(500).json({message:'Could not load hospitals'}); }
});
router.post('/hospitals', async (req, res) => {
  try {
    const {
      hospital_name,
      category,
      address,
      city,
      state,
      pincode,
      phone,
      email,
      website
    } = req.body;

    if (!hospital_name || !city || !state) {
      return res.status(400).json({
        message: 'Hospital name, city and state are required'
      });
    }

    const [result] = await pool.query(`
      INSERT INTO hospitals
      (
         hospital_name,
         category,
         address,
         city,
         state,
         pincode,
        phone,
         email,
         website,
         source_name,
        source_url
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Admin-created', 'Admin Dashboard')
    `, [
      hospital_name.trim(),
      category?.trim() || null,
      address?.trim() || null,
      city.trim(),
      state.trim(),
      pincode?.trim() || null,
      phone?.trim() || null,
      email?.trim() || null,
      website?.trim() || null
    ]);

    res.status(201).json({
      message: 'Hospital created successfully',
      hospital_id: result.insertId
    });

  } catch (e) {
    console.error('Add hospital error:', e);

    if (e.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        message: 'Hospital already exists'
      });
    }

    res.status(500).json({
      message: 'Could not create hospital'
    });
  }
});
router.get('/departments', async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT department_id, department_name, description FROM departments WHERE status='ACTIVE' ORDER BY department_name");
    res.json(rows);
  } catch (e) { console.error(e); res.status(500).json({message:'Could not load departments'}); }
});

router.get('/doctors', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT d.doctor_id, d.doctor_name, d.hospital_id, d.department_id,
             h.hospital_name, dep.department_name
      FROM doctors d
      JOIN hospitals h ON h.hospital_id=d.hospital_id
      JOIN departments dep ON dep.department_id=d.department_id
      WHERE d.status='ACTIVE'
      ORDER BY d.doctor_name
    `);
    res.json(rows);
  } catch (e) { console.error(e); res.status(500).json({message:'Could not load doctors'}); }
});

router.post('/departments', async (req,res) => {
  try {
    const { department_name, description } = req.body;
    if (!department_name) return res.status(400).json({message:'department_name is required'});
    const [r] = await pool.query(
      'INSERT INTO departments (department_name,description) VALUES (?,?)',
      [department_name,description || null]
    );
    res.status(201).json({message:'Department created', department_id:r.insertId});
  } catch(e){ console.error(e); if(e.code==='ER_DUP_ENTRY') return res.status(409).json({message:'Department already exists'}); res.status(500).json({message:'Could not create department'}); }
});

router.post('/doctors', async (req,res) => {
  try {
    const {hospital_id,department_id,doctor_name,qualification,experience_years,consultation_fee,email,phone} = req.body;
    if (!hospital_id || !department_id || !doctor_name) return res.status(400).json({message:'Hospital, department and doctor name are required'});

    const [[hospital]] = await pool.query("SELECT hospital_id FROM hospitals WHERE hospital_id=? AND status='ACTIVE'", [hospital_id]);
    if (!hospital) return res.status(400).json({message:'Selected hospital was not found'});
    const [[department]] = await pool.query("SELECT department_id FROM departments WHERE department_id=? AND status='ACTIVE'", [department_id]);
    if (!department) return res.status(400).json({message:'Selected department was not found'});

    const [r] = await pool.query(`
      INSERT INTO doctors
      (hospital_id,department_id,doctor_name,qualification,experience_years,consultation_fee,email,phone,data_source)
      VALUES (?,?,?,?,?,?,?,?, 'Admin-created')
    `,[hospital_id,department_id,doctor_name.trim(),qualification || null,Number(experience_years||0),Number(consultation_fee||0),email || null,phone || null]);
    res.status(201).json({message:'Doctor created successfully', doctor_id:r.insertId});
  } catch(e){ console.error(e); res.status(500).json({message:'Could not create doctor'}); }
});

router.get('/schedules', async (req,res) => {
  try {
    const [rows] = await pool.query(`
      SELECT s.schedule_id, s.doctor_id, s.day_of_week,
             TIME_FORMAT(s.start_time,'%H:%i') AS start_time,
             TIME_FORMAT(s.end_time,'%H:%i') AS end_time,
             s.slot_duration_minutes, d.doctor_name, h.hospital_name,
             CASE s.day_of_week WHEN 0 THEN 'Sunday' WHEN 1 THEN 'Monday' WHEN 2 THEN 'Tuesday' WHEN 3 THEN 'Wednesday' WHEN 4 THEN 'Thursday' WHEN 5 THEN 'Friday' WHEN 6 THEN 'Saturday' END AS day_name
      FROM doctor_schedules s
      JOIN doctors d ON d.doctor_id=s.doctor_id
      JOIN hospitals h ON h.hospital_id=d.hospital_id
      WHERE s.status='ACTIVE' AND d.status='ACTIVE'
      ORDER BY d.doctor_name, s.day_of_week, s.start_time
    `);
    res.json(rows);
  } catch(e){ console.error(e); res.status(500).json({message:'Could not load schedules'}); }
});

router.post('/schedules', async (req,res) => {
  try {
    const {doctor_id,day_of_week,start_time,end_time,slot_duration_minutes} = req.body;
    if (!doctor_id || day_of_week === undefined || !start_time || !end_time) {
      return res.status(400).json({message:'Doctor, day, start time and end time are required'});
    }
    const [[doctor]] = await pool.query("SELECT doctor_id FROM doctors WHERE doctor_id=? AND status='ACTIVE'", [doctor_id]);
    if (!doctor) return res.status(400).json({message:'Selected doctor was not found'});
    const duration=Number(slot_duration_minutes||15);
    if (duration <= 0) return res.status(400).json({message:'Slot duration must be greater than zero'});
    const [r] = await pool.query(`
      INSERT INTO doctor_schedules
      (doctor_id,day_of_week,start_time,end_time,slot_duration_minutes)
      VALUES (?,?,?,?,?)
    `,[doctor_id,Number(day_of_week),start_time,end_time,duration]);
    res.status(201).json({message:'Schedule created successfully',schedule_id:r.insertId});
  } catch(e){ console.error(e); res.status(500).json({message:'Could not create schedule'}); }
});

router.post('/schedules/:id/generate-slots', async (req,res) => {
  try {
    const { date } = req.body;
    if (!date) return res.status(400).json({message:'date is required'});
    const [schedules] = await pool.query(`SELECT * FROM doctor_schedules WHERE schedule_id=? AND status='ACTIVE'`,[req.params.id]);
    if (!schedules.length) return res.status(404).json({message:'Schedule not found'});
    const schedule=schedules[0];
    const d = new Date(`${date}T00:00:00`);
    const jsDay = d.getDay();
    if (jsDay !== Number(schedule.day_of_week)) return res.status(400).json({message:`Date does not match the selected schedule day`});
    const start = new Date(`1970-01-01T${schedule.start_time}`);
    const end = new Date(`1970-01-01T${schedule.end_time}`);
    const duration = Number(schedule.slot_duration_minutes);
    let created=0;
    for (let cur = new Date(start); cur < end; cur = new Date(cur.getTime()+duration*60000)) {
      const next = new Date(cur.getTime()+duration*60000); if (next > end) break;
      const st=cur.toTimeString().slice(0,8), et=next.toTimeString().slice(0,8);
      const [r]=await pool.query(`INSERT IGNORE INTO appointment_slots (schedule_id,doctor_id,slot_date,start_time,end_time,status) VALUES (?,?,?,?,?,'AVAILABLE')`,[schedule.schedule_id,schedule.doctor_id,date,st,et]);
      created += r.affectedRows;
    }
    res.json({message:'Slots generated',created});
  } catch(e){ console.error(e); res.status(500).json({message:'Could not generate slots'}); }
});


router.patch('/appointments/:id/cancel', async (req,res)=>{
  const connection=await pool.getConnection();
  try{
    await connection.beginTransaction();
    const [rows]=await connection.query(`SELECT a.*,s.slot_id FROM appointments a JOIN appointment_slots s ON s.slot_id=a.slot_id WHERE a.appointment_id=? FOR UPDATE`,[req.params.id]);
    if(!rows.length){await connection.rollback();return res.status(404).json({message:'Appointment not found'});}
    if(!['BOOKED','CONFIRMED'].includes(rows[0].status)){await connection.rollback();return res.status(400).json({message:'Appointment cannot be cancelled'});}
    await connection.query("UPDATE appointments SET status='CANCELLED',cancelled_at=NOW() WHERE appointment_id=?",[req.params.id]);
    await connection.query("UPDATE appointment_slots SET status='AVAILABLE' WHERE slot_id=?",[rows[0].slot_id]);
    await connection.commit();
    res.json({message:'Appointment cancelled and slot released'});
  }catch(e){await connection.rollback();console.error(e);res.status(500).json({message:'Could not cancel appointment'});}finally{connection.release();}
});

router.get('/appointments', async (req,res) => {
  try {
    const [rows]=await pool.query(`
      SELECT a.*, u.name AS patient_name,u.email AS patient_email,
             d.doctor_name,h.hospital_name,dep.department_name,
             DATE_FORMAT(s.slot_date,'%Y-%m-%d') AS appointment_date,
             TIME_FORMAT(s.start_time,'%H:%i') AS appointment_time
      FROM appointments a
      JOIN users u ON u.user_id=a.patient_id
      JOIN doctors d ON d.doctor_id=a.doctor_id
      JOIN hospitals h ON h.hospital_id=d.hospital_id
      JOIN departments dep ON dep.department_id=d.department_id
      JOIN appointment_slots s ON s.slot_id=a.slot_id
      ORDER BY s.slot_date DESC,s.start_time DESC
    `);
    res.json(rows);
  } catch(e){ console.error(e); res.status(500).json({message:'Could not load appointments'}); }
});

module.exports=router;
