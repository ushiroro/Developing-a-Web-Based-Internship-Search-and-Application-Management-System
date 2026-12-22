'use strict';
(async()=>{
 let me=await UI.boot({role:'student'});if(!me)return;
 $('#welcome').textContent='Welcome, '+me.name.split(' ')[0];
 UI.tabs($('#app'));

 /* ---------- applications ---------- */
 const filter=$('#statusFilter'),body=$('#trackBody');
 UI.fillSelect(filter,Store.STATUSES,'All statuses');
 function mine(){return Store.apps().filter(a=>a.studentId===me.id).sort((a,b)=>b.date.localeCompare(a.date))}
 function renderApps(){
  const all=mine(),shown=all.filter(a=>!filter.value||a.status===filter.value);
  $('#chips').innerHTML=`<div class="chip"><b>${all.length}</b>Total</div>`+Store.STATUSES.map(s=>`<div class="chip"><b>${all.filter(a=>a.status===s).length}</b>${s}</div>`).join('');
  body.innerHTML=shown.length?shown.map(a=>{
   const j=Store.job(a.jobId);const gone=!j||j.status==='removed';
   return `<tr><td>${esc(a.jobTitle)}${gone?'<small>Vacancy no longer listed</small>':''}</td><td>${esc(a.companyName)}</td><td>${Store.fmtDate(a.date)}</td><td>${UI.badge(a.status)}</td>
   <td>${a.status==='Pending'?`<button class="btn ghost small" data-del="${esc(a.id)}">Withdraw</button>`:'<span class="meta">-</span>'}</td></tr>`}).join('')
   :(all.length?UI.empty('No applications with this status.',5):UI.empty('You have not applied yet. Visit the <a href="internships.html">Internships</a> page to get started.',5));
 }
 filter.addEventListener('change',renderApps);
 body.addEventListener('click',e=>{
  const id=e.target.dataset.del;
  if(id&&confirm('Withdraw this application?')){Store.removeApp(id);renderApps();UI.toast('Application withdrawn.')}
 });
 renderApps();

 /* ---------- profile ---------- */
 UI.fillSelect($('#pYear'),['Year 1','Year 2','Year 3','Year 4','Final year','Graduate'],'Select year');
 UI.fillSelect($('#pField'),Store.FIELDS,'Select field');
 const map={pName:'name',pPhone:'phone',pUni:'university',pCourse:'course',pYear:'year',pField:'field',pSkills:'skills',pAbout:'about'};
 const fill=()=>{Object.keys(map).forEach(k=>$('#'+k).value=me[map[k]]||'');$('#pEmail').value=me.email};
 fill();
 $('#profileForm').addEventListener('submit',e=>{
  e.preventDefault();const f=e.target;
  if(!UI.validate(f))return;
  const patch={};Object.keys(map).forEach(k=>patch[map[k]]=$('#'+k).value.trim());
  if(Store.updateUser(me.id,patch)){me=Store.user(me.id);$('#welcome').textContent='Welcome, '+me.name.split(' ')[0];UI.toast('Profile saved.')}
  else UI.toast('Could not save (browser storage full).','err');
 });

 /* ---------- resume ---------- */
 const box=$('#resumeBox'),err=$('#resumeErr'),input=$('#resumeFile');
 function renderResume(){box.innerHTML=UI.resumeLink(me.id);$('#resumeDel').hidden=!Store.getResume(me.id)}
 input.addEventListener('change',()=>{
  err.textContent='';const file=input.files[0];if(!file)return;
  if(!/\.(pdf|docx?)$/i.test(file.name)){err.textContent='Only PDF, DOC or DOCX files are allowed.';input.value='';return}
  if(file.size>1024*1024){err.textContent='File is too large. Maximum size is 1 MB.';input.value='';return}
  const r=new FileReader();
  r.onload=()=>{
   const ok=Store.setResume(me.id,{name:file.name,type:file.type,size:file.size,data:r.result,uploaded:Store.today()});
   input.value='';
   if(ok){renderResume();UI.toast('Resume uploaded.')}else err.textContent='Browser storage is full. Remove other data and try again.';
  };
  r.onerror=()=>err.textContent='Could not read the file.';
  r.readAsDataURL(file);
 });
 $('#resumeDel').addEventListener('click',()=>{if(confirm('Remove your resume?')){Store.clearResume(me.id);renderResume();UI.toast('Resume removed.')}});
 renderResume();
})();
