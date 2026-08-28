const doctorId=new URLSearchParams(location.search).get('id');
let selectedSlot=null;
let doctorInfo=null;
const dateEl=document.getElementById('date');
const slotsEl=document.getElementById('slots');
const summaryEl=document.getElementById('summary');
const reasonEl=document.getElementById('reason');
const bookBtn=document.getElementById('bookBtn');
const messageEl=document.getElementById('message');

function localDate(){
  const d=new Date(); const y=d.getFullYear(); const m=String(d.getMonth()+1).padStart(2,'0'); const day=String(d.getDate()).padStart(2,'0'); return `${y}-${m}-${day}`;
}
function esc(v){return String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));}

async function loadDoctor(){
  const r=await fetch('/api/doctors/'+encodeURIComponent(doctorId));
  doctorInfo=await r.json();
  if(!r.ok){document.getElementById('doctor').innerHTML='<p class="error">Doctor not found.</p>';return;}
  document.getElementById('doctor').innerHTML=`<section class="card"><p class="eyebrow">DOCTOR</p><h1>${esc(doctorInfo.doctor_name)}</h1><p>${esc(doctorInfo.department_name)} · ${esc(doctorInfo.hospital_name)}</p><p>${esc(doctorInfo.qualification||'')}</p><p>${esc(doctorInfo.experience_years)} years experience · ₹${esc(doctorInfo.consultation_fee)}</p></section>`;
}

async function loadSlots(){
  selectedSlot=null; summaryEl.innerHTML='<p class="small">Select an available time slot to continue.</p>';
  if(!dateEl.value){slotsEl.innerHTML='<p class="small">Choose a date.</p>';return;}
  const r=await fetch(`/api/doctors/${encodeURIComponent(doctorId)}/slots?date=${encodeURIComponent(dateEl.value)}`);
  const slots=await r.json();
  if(!r.ok){slotsEl.innerHTML=`<p class="error">${esc(slots.message||'Could not load slots')}</p>`;return;}
  const available=slots.filter(s=>s.status==='AVAILABLE');
  if(!available.length){slotsEl.innerHTML='<p class="small">No available slots for this date. Please choose another date.</p>';return;}
  slotsEl.innerHTML=slots.map(s=>`<button type="button" class="slot ${s.status==='BOOKED'?'booked':''}" ${s.status==='BOOKED'?'disabled':''} data-id="${s.slot_id}" data-time="${esc(s.start_time)}">${esc(s.start_time)}${s.status==='BOOKED'?' · Booked':''}</button>`).join('');
  document.querySelectorAll('.slot:not(.booked)').forEach(b=>b.onclick=()=>{
    document.querySelectorAll('.slot').forEach(x=>x.classList.remove('selected')); b.classList.add('selected'); selectedSlot=b.dataset.id;
    summaryEl.innerHTML=`<strong>${esc(doctorInfo.doctor_name)}</strong><br>${esc(doctorInfo.hospital_name)}<br>${esc(dateEl.value)} at ${esc(b.dataset.time)}`;
  });
}

dateEl.min=localDate(); dateEl.value=localDate(); dateEl.onchange=loadSlots;

bookBtn.onclick=async()=>{
  messageEl.textContent=''; messageEl.className='';
  if(!localStorage.getItem('token')){messageEl.textContent='Please login first.';messageEl.className='error';return;}
  if(!selectedSlot){messageEl.textContent='Select an available slot.';messageEl.className='error';return;}
  bookBtn.disabled=true;
  try{
    const r=await fetch('/api/appointments',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+localStorage.getItem('token')},body:JSON.stringify({slotId:selectedSlot,reason:reasonEl.value.trim()})});
    const j=await r.json(); if(!r.ok)throw Error(j.message||'Booking failed');
    messageEl.innerHTML=`<b>${esc(j.message)}</b><br>Appointment ID: <b>${esc(j.appointment.appointment_code)}</b><br>A confirmation email has been sent to your registered email address.`; messageEl.className='ok'; reasonEl.value=''; await loadSlots();
  }catch(e){messageEl.textContent=e.message;messageEl.className='error';}
  finally{bookBtn.disabled=false;}
};

loadDoctor().then(loadSlots);
