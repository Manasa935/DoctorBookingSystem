async function post(url,data){
  const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const j=await r.json().catch(()=>({message:'Invalid server response'}));
  if(!r.ok) throw new Error(j.message||'Request failed');
  return j;
}
const loginForm=document.getElementById('loginForm');
if(loginForm){
  loginForm.addEventListener('submit',async e=>{
    e.preventDefault();
    const m=document.getElementById('message');
    try{
      const j=await post('/api/auth/login',{email:document.getElementById('email').value.trim(),password:document.getElementById('password').value});
      localStorage.setItem('token',j.token); localStorage.setItem('user',JSON.stringify(j.user));
      location.href=j.user.role==='ADMIN'?'/admin.html':'/appointments.html';
    }catch(x){m.textContent=x.message;m.className='error';}
  });
}
const registerForm=document.getElementById('registerForm');
if(registerForm){
  registerForm.addEventListener('submit',async e=>{
    e.preventDefault();
    const m=document.getElementById('message');
    try{
      const j=await post('/api/auth/register',{name:document.getElementById('name').value.trim(),email:document.getElementById('email').value.trim(),password:document.getElementById('password').value,phone:document.getElementById('phone').value.trim()});
      localStorage.setItem('token',j.token);localStorage.setItem('user',JSON.stringify(j.user));
      location.href='/appointments.html';
    }catch(x){m.textContent=x.message;m.className='error';}
  });
}
