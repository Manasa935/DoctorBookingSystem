const express=require('express');
const cors=require('cors');
const path=require('path');
require('dotenv').config();

const authRoutes=require('./routes/authRoutes');
const hospitalRoutes=require('./routes/hospitalRoutes');
const departmentRoutes=require('./routes/departmentRoutes');
const doctorRoutes=require('./routes/doctorRoutes');
const appointmentRoutes=require('./routes/appointmentRoutes');
const adminRoutes=require('./routes/adminRoutes');
const profileRoutes=require('./routes/profileRoutes');

const app=express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({extended:true}));

app.use(express.static(path.join(__dirname,'../../frontend')));

app.get('/api/health',(req,res)=>res.json({status:'UP',service:'Health Connect Appointment Hub'}));

app.use('/api/auth',authRoutes);
app.use('/api/hospitals',hospitalRoutes);
app.use('/api/departments',departmentRoutes);
app.use('/api/doctors',doctorRoutes);
app.use('/api/appointments',appointmentRoutes);
app.use('/api/admin',adminRoutes);
app.use('/api/profile',profileRoutes);

app.use((err,req,res,next)=>{console.error(err);res.status(500).json({message:'Internal server error'});});

const port=Number(process.env.PORT||5000);
app.listen(port,()=>console.log(`Health Connect running at http://localhost:${port}`));
