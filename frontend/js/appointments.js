const box=document.getElementById('appointments');
const t=localStorage.getItem('token');
if(!t){box.innerHTML='<section class="form-card"><h2>Login required</h2><p>Please <a href="/login.html">login</a> to view and manage appointments.</p></section>';}
else {
 async function load(){
  try{
   const r=await fetch('/api/appointments/my',{headers:{Authorization:'Bearer '+t}});
   const rows=await r.json(); if(!r.ok) throw Error(rows.message||'Could not load appointments');
   const upcoming=rows.filter(a=>['BOOKED','CONFIRMED'].includes(a.status));
   const past=rows.filter(a=>!['BOOKED','CONFIRMED'].includes(a.status));
   box.innerHTML=`<div class="page-heading"><p class="eyebrow">PATIENT PORTAL</p><h1>My Appointments</h1><p class="small">View, manage and cancel your healthcare appointments.</p></div><div class="toolbar"><a class="btn" href="/hospitals.html">Book a new appointment</a><a class="btn secondary" href="/profile.html">My Profile</a></div><h2>Upcoming</h2>${render(upcoming,'No upcoming appointments.') }<h2 style="margin-top:30px">History</h2>${render(past,'No appointment history yet.')}`;
   document.querySelectorAll('.cancel').forEach(b=>b.onclick=cancel);
  }catch(e){box.innerHTML=`<p class="error">${e.message}</p>`;}
 }
 function render(rows,empty){return rows.length?rows.map(a=>`<article class="appointment"><div class="appointment-head"><div><h3>${esc(a.appointment_code)}</h3><p><b>${esc(a.doctor_name)}</b> · ${esc(a.department_name)}</p></div><span class="status">${esc(a.status)}</span></div><p>${esc(a.hospital_name)}, ${esc(a.city)}</p><p><b>${esc(a.appointment_date)}</b> at <b>${esc(a.appointment_time)}</b></p>${a.reason?`<p class="small">Reason: ${esc(a.reason)}</p>`:''}${['BOOKED','CONFIRMED'].includes(a.status)?`<button class="btn cancel" data-id="${a.appointment_id}">Cancel appointment</button>`:''}</article>`).join(''):`<p class="small">${empty}</p>`;}
 function esc(v){return String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));}
 async function cancel(){if(!confirm('Cancel this appointment? The time slot will become available again.'))return;const b=this;b.disabled=true;try{const r=await fetch('/api/appointments/'+b.dataset.id+'/cancel',{method:'PATCH',headers:{Authorization:'Bearer '+t}});const j=await r.json();if(!r.ok)throw Error(j.message);alert(j.message);load();}catch(e){alert(e.message);b.disabled=false;}}
 load();
}
