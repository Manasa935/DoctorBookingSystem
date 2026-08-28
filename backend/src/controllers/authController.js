const bcrypt=require('bcryptjs');
const jwt=require('jsonwebtoken');
const pool=require('../config/db');
function tokenFor(user){return jwt.sign({userId:user.user_id,email:user.email,role:user.role,name:user.name},process.env.JWT_SECRET,{expiresIn:'8h'});}
function validEmail(v){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);}
async function register(req,res){
  try{
    const name=String(req.body.name||'').trim(), email=String(req.body.email||'').trim().toLowerCase(), password=String(req.body.password||''), phone=String(req.body.phone||'').trim();
    if(!name||!email||!password) return res.status(400).json({message:'Name, email and password are required'});
    if(!validEmail(email)) return res.status(400).json({message:'Enter a valid email address'});
    if(password.length<6) return res.status(400).json({message:'Password must contain at least 6 characters'});
    if(phone && !/^[0-9+()\-\s]{7,20}$/.test(phone)) return res.status(400).json({message:'Enter a valid phone number'});
    const [existing]=await pool.query('SELECT user_id FROM users WHERE email=?',[email]);
    if(existing.length) return res.status(409).json({message:'Email already registered'});
    const hash=await bcrypt.hash(password,12);
    const [r]=await pool.query('INSERT INTO users (name,email,password_hash,phone) VALUES (?,?,?,?)',[name,email,hash,phone||null]);
    const user={user_id:r.insertId,name,email,role:'PATIENT'};
    res.status(201).json({message:'Registration successful',token:tokenFor(user),user});
  }catch(e){console.error(e);res.status(500).json({message:'Registration failed'});}
}
async function login(req,res){
  try{
    const email=String(req.body.email||'').trim().toLowerCase(), password=String(req.body.password||'');
    if(!email||!password) return res.status(400).json({message:'Email and password are required'});
    const [rows]=await pool.query('SELECT * FROM users WHERE email=?',[email]);
    if(!rows.length||!(await bcrypt.compare(password,rows[0].password_hash))) return res.status(401).json({message:'Invalid email or password'});
    const user=rows[0];
    res.json({message:'Login successful',token:tokenFor(user),user:{user_id:user.user_id,name:user.name,email:user.email,role:user.role}});
  }catch(e){console.error(e);res.status(500).json({message:'Login failed'});}
}
module.exports={register,login};
