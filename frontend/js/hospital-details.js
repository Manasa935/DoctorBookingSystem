const id=new URLSearchParams(location.search).get('id');
async function load(){const r=await fetch('/api/hospitals/'+id);const j=await r.json();if(!r.ok){hospital.innerHTML='<p class="error">'+j.message+'</p>';return;}
hospital.innerHTML=`<section class="card"><h1>${j.hospital.hospital_name}</h1><p>${j.hospital.address}</p><p>${j.hospital.city}, ${j.hospital.state} ${j.hospital.pincode||''}</p><p>${j.hospital.phone||''}</p></section>`;
const dr=await fetch('/api/doctors?hospitalId='+id);const doctors=await dr.json();doctorsEl=document.getElementById('doctors');doctorsEl.innerHTML=doctors.map(d=>`<article class="card"><h3>${d.doctor_name}</h3><p>${d.department_name}</p><p>${d.qualification||''}</p><p>${d.experience_years} years experience · ₹${d.consultation_fee}</p><a class="btn" href="/doctor.html?id=${d.doctor_id}">View & Book</a></article>`).join('')||'<p>No doctors available.</p>';}
load();
