const router = require('express').Router();
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

router.get('/', async (req,res)=>{
  try {
    const [[user]] = await pool.query('SELECT user_id,name,email,phone,role,created_at FROM users WHERE user_id=?',[req.user.userId]);
    if(!user) return res.status(404).json({message:'User not found'});
    res.json(user);
  } catch(e){ console.error(e); res.status(500).json({message:'Could not load profile'}); }
});

router.put('/', async (req,res)=>{
  try {
    const {name,phone} = req.body;
    if(!name || !name.trim()) return res.status(400).json({message:'Name is required'});
    await pool.query('UPDATE users SET name=?, phone=? WHERE user_id=?',[name.trim(),phone?.trim()||null,req.user.userId]);
    res.json({message:'Profile updated successfully'});
  } catch(e){ console.error(e); res.status(500).json({message:'Could not update profile'}); }
});

router.put('/password', async (req,res)=>{
  try {
    const {currentPassword,newPassword}=req.body;
    if(!currentPassword || !newPassword) return res.status(400).json({message:'Current and new passwords are required'});
    if(newPassword.length<6) return res.status(400).json({message:'New password must contain at least 6 characters'});
    const [[user]]=await pool.query('SELECT password_hash FROM users WHERE user_id=?',[req.user.userId]);
    if(!user || !(await bcrypt.compare(currentPassword,user.password_hash))) return res.status(401).json({message:'Current password is incorrect'});
    const hash=await bcrypt.hash(newPassword,12);
    await pool.query('UPDATE users SET password_hash=? WHERE user_id=?',[hash,req.user.userId]);
    res.json({message:'Password changed successfully. Please login again.'});
  } catch(e){ console.error(e); res.status(500).json({message:'Could not change password'}); }
});
module.exports=router;
