const nodemailer = require('nodemailer');
require('dotenv').config();
let transporter = null;
function getTransporter(){
  if(!process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  if(!transporter){
    transporter=nodemailer.createTransport({
      host:process.env.SMTP_HOST||'smtp.gmail.com',
      port:Number(process.env.SMTP_PORT||587),
      secure:String(process.env.SMTP_SECURE).toLowerCase()==='true',
      auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}
    });
  }
  return transporter;
}
async function sendMail({to,subject,text}){
  const transport=getTransporter();
  if(!transport){console.log('SMTP is not configured. Email skipped for local development.');return;}
  await transport.sendMail({from:process.env.MAIL_FROM||process.env.SMTP_USER,to,subject,text});
}
async function sendAppointmentConfirmation({to,patientName,appointment}){
  await sendMail({to,subject:`Health Connect - Appointment ${appointment.appointment_code} Confirmed`,text:`Hello ${patientName},\n\nYour Health Connect appointment is confirmed.\n\nAppointment ID: ${appointment.appointment_code}\nHospital: ${appointment.hospital_name}\nDepartment: ${appointment.department_name}\nDoctor: ${appointment.doctor_name}\nDate: ${appointment.slot_date}\nTime: ${appointment.start_time}\nStatus: ${appointment.status}\n\nPlease arrive a little before your scheduled time.\n\nHealth Connect Appointment Hub`});
}
async function sendAppointmentCancellation({to,patientName,appointment}){
  await sendMail({to,subject:`Health Connect - Appointment ${appointment.appointment_code} Cancelled`,text:`Hello ${patientName},\n\nYour Health Connect appointment has been cancelled.\n\nAppointment ID: ${appointment.appointment_code}\nHospital: ${appointment.hospital_name}\nDepartment: ${appointment.department_name}\nDoctor: ${appointment.doctor_name}\nDate: ${appointment.slot_date}\nTime: ${appointment.start_time}\nStatus: CANCELLED\n\nYou may book another available slot from the Health Connect portal.\n\nHealth Connect Appointment Hub`});
}
module.exports={sendAppointmentConfirmation,sendAppointmentCancellation};
