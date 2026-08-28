const token=localStorage.getItem('token');
if(!token) location.href='/login.html';
const nameEl=document.getElementById('name'),emailEl=document.getElementById('email'),phoneEl=document.getElementById('phone');
const msgEl=document.getElementById('msg'),currentEl=document.getElementById('current'),newPasswordEl=document.getElementById('newPassword'),passwordMsgEl=document.getElementById('passwordMsg');
const auth={Authorization:'Bearer '+token,'Content-Type':'application/json'};
async function req(url,options={}){options.headers={...auth,...(options.headers||{})};const r=await fetch(url,options);const j=await r.json().catch(()=>({message:'Invalid response'}));if(!r.ok)throw Error(j.message||'Request failed');return j;}
async function load(){try{const u=await req('/api/profile');nameEl.value=u.name;emailEl.value=u.email;phoneEl.value=u.phone||'';}catch(e){msgEl.textContent=e.message;msgEl.className='error';}}
document.getElementById('save').onclick=async()=>{try{const j=await req('/api/profile',{method:'PUT',body:JSON.stringify({name:nameEl.value,phone:phoneEl.value})});msgEl.textContent=j.message;msgEl.className='ok';const u=JSON.parse(localStorage.getItem('user')||'{}');u.name=nameEl.value.trim();localStorage.setItem('user',JSON.stringify(u));}catch(e){msgEl.textContent=e.message;msgEl.className='error';}};
document.getElementById('change').onclick=async()=>{try{const j=await req('/api/profile/password',{method:'PUT',body:JSON.stringify({currentPassword:currentEl.value,newPassword:newPasswordEl.value})});passwordMsgEl.textContent=j.message;passwordMsgEl.className='ok';currentEl.value='';newPasswordEl.value='';}catch(e){passwordMsgEl.textContent=e.message;passwordMsgEl.className='error';}};
load();
