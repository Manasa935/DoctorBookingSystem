const token=localStorage.getItem('token');
const user=JSON.parse(localStorage.getItem('user')||'null');
const authLink=document.getElementById('authLink');
if(authLink&&token){authLink.textContent='Logout';authLink.href='#';authLink.onclick=e=>{e.preventDefault();localStorage.clear();location.href='/';};}
const dashboardLink=document.getElementById('dashboardLink');
if(dashboardLink&&token){dashboardLink.textContent=user?.role==='ADMIN'?'Admin Dashboard':'My Appointments';dashboardLink.href=user?.role==='ADMIN'?'/admin.html':'/appointments.html';}
