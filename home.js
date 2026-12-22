'use strict';
(async()=>{
 const me=await UI.boot();
 $('#quickSearch').addEventListener('submit',e=>{e.preventDefault();location.href='internships.html?q='+encodeURIComponent($('#q').value.trim())});
 $('#statJobs').textContent=Store.publicJobs().length;
 $('#statCompanies').textContent=Store.byRole('company').filter(c=>c.status==='active').length;
 $('#statStudents').textContent=Store.byRole('student').length;
 $('#cta').innerHTML=me?`<a class="btn alt" href="${Store.home(me.role)}">Go to my dashboard</a>`
  :'<a class="btn alt" href="register.html">Register</a><a class="btn ghost" href="login.html">Login</a>';
})();
