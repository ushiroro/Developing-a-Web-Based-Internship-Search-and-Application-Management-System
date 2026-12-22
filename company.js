'use strict';
(async()=>{
 let me=await UI.boot({role:'company'});if(!me)return;
 $('#welcome').textContent=me.name;
 const show=UI.tabs($('#app'));
 const myJobs=()=>Store.jobs().filter(j=>j.companyId===me.id).sort((a,b)=>b.created.localeCompare(a.created));
 const myApps=()=>{const ids=new Set(myJobs().map(j=>j.id));return Store.apps().filter(a=>ids.has(a.jobId)).sort((a,b)=>b.date.localeCompare(a.date))};
 const countFor=id=>Store.apps().filter(a=>a.jobId===id).length;

 function chips(){
  const jobs=myJobs(),apps=myApps();
  $('#chips').innerHTML=`<div class="chip"><b>${jobs.filter(j=>Store.jobState(j)==='open').length}</b>Open vacancies</div><div class="chip"><b>${apps.length}</b>Applicants</div>`+
   `<div class="chip"><b>${apps.filter(a=>a.status==='Pending').length}</b>Awaiting review</div><div class="chip"><b>${apps.filter(a=>a.status==='Shortlisted').length}</b>Shortlisted</div>`;
 }

 /* ---------- vacancies: list / add / edit / close / delete ---------- */
 function renderJobs(){
  const jobs=myJobs();
  $('#jobBody').innerHTML=jobs.length?jobs.map(j=>{
   const st=Store.jobState(j);
   return `<tr><td><b>${esc(j.title)}</b><small>${j.duration} months</small></td><td>${esc(j.field)}<small>${esc(j.location)}</small></td><td>${Store.money(j.allowance)}</td><td>${Store.fmtDate(j.deadline)}</td><td>${countFor(j.id)}</td><td>${UI.stateBadge(st)}</td>
   <td><div class="row-actions"><button class="btn ghost small" data-edit="${esc(j.id)}">Edit</button>`+
   (st==='removed'?'':`<button class="btn ghost small" data-toggle="${esc(j.id)}">${j.status==='closed'?'Reopen':'Close'}</button>`)+
   `<button class="btn danger small" data-remove="${esc(j.id)}">Delete</button></div></td></tr>`}).join('')
   :UI.empty('You have not posted any vacancies yet. Click <b>+ Add vacancy</b> to start.',7);
  chips();fillJobFilter();
 }
 const modal=$('#jobModal'),form=$('#jobForm');let editing=null;
 UI.fillSelect($('#jField'),Store.FIELDS,'Select field');
 UI.fillSelect($('#jLoc'),Store.LOCATIONS,'Select location');
 $('#jDead').min=Store.today();
 function openJob(id){
  editing=id?Store.job(id):null;UI.clearErrors(form);form.reset();
  $('#jTitle').textContent=editing?'Edit vacancy':'Add vacancy';
  if(editing){$('#jName').value=editing.title;$('#jField').value=editing.field;$('#jLoc').value=editing.location;$('#jAllow').value=editing.allowance;$('#jDur').value=editing.duration;$('#jDead').value=editing.deadline;$('#jDesc').value=editing.desc;$('#jReq').value=editing.req||''}
  else{$('#jLoc').value=me.location||'';$('#jField').value=me.industry||''}
  UI.openModal(modal);
 }
 $('#addJob').addEventListener('click',()=>openJob());
 form.addEventListener('submit',e=>{
  e.preventDefault();
  /* an existing vacancy may keep a past deadline only if the date was not changed */
  const dead=$('#jDead');const keepOld=editing&&dead.value===editing.deadline;
  if(keepOld)dead.dataset.rule='text';else dead.dataset.rule='future';
  if(!UI.validate(form))return;
  const d={title:$('#jName').value.trim(),field:$('#jField').value,location:$('#jLoc').value,allowance:+$('#jAllow').value,duration:+$('#jDur').value,deadline:dead.value,desc:$('#jDesc').value.trim(),req:$('#jReq').value.trim()};
  if(editing){Store.updateJob(editing.id,d);
   /* keep the snapshot in student history accurate */
   Store.apps().filter(a=>a.jobId===editing.id).forEach(a=>Store.updateApp(a.id,{jobTitle:d.title}));
  }else Store.addJob(Object.assign({companyId:me.id},d));
  UI.closeModal(modal);renderJobs();renderApplicants();UI.toast(editing?'Vacancy updated.':'Vacancy posted.');
 });
 $('#jobBody').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.edit)openJob(d.edit);
  if(d.toggle){const j=Store.job(d.toggle);Store.updateJob(j.id,{status:j.status==='closed'?'open':'closed'});renderJobs();UI.toast(j.status==='closed'?'Vacancy reopened.':'Vacancy closed.')}
  if(d.remove&&confirm('Delete this vacancy? It disappears from the search page. Students who applied will still see it in their history.')){
   Store.removeJob(d.remove);renderJobs();renderApplicants();UI.toast('Vacancy deleted.');
  }
 });

 /* ---------- applicants ---------- */
 const aJob=$('#aJob'),aStatus=$('#aStatus');
 UI.fillSelect(aStatus,Store.STATUSES,'All statuses');
 function fillJobFilter(){const v=aJob.value;UI.fillSelect(aJob,myJobs().map(j=>[j.id,j.title]),'All vacancies');aJob.value=v}
 function renderApplicants(){
  const apps=myApps().filter(a=>(!aJob.value||a.jobId===aJob.value)&&(!aStatus.value||a.status===aStatus.value));
  $('#appBody').innerHTML=apps.length?apps.map(a=>{
   const s=Store.user(a.studentId)||{name:'(deleted student)'};
   return `<tr><td><b>${esc(s.name)}</b><small>${esc(s.university||'')}</small></td><td>${esc(a.jobTitle)}</td><td>${Store.fmtDate(a.date)}</td><td>${UI.badge(a.status)}</td>
   <td><select data-st="${esc(a.id)}" aria-label="Update status for ${esc(s.name)}">${Store.STATUSES.map(x=>`<option${x===a.status?' selected':''}>${x}</option>`).join('')}</select></td>
   <td><button class="btn ghost small" data-view="${esc(a.id)}">View profile</button></td></tr>`}).join('')
   :UI.empty('No applicants to show.',6);
  chips();
 }
 [aJob,aStatus].forEach(s=>s.addEventListener('change',renderApplicants));
 $('#appBody').addEventListener('change',e=>{
  const id=e.target.dataset.st;if(!id)return;
  Store.updateApp(id,{status:e.target.value});renderApplicants();UI.toast('Status updated to '+e.target.value+'.');
 });
 $('#appBody').addEventListener('click',e=>{
  const b=e.target.closest('[data-view]');if(!b)return;
  const a=Store.apps().find(x=>x.id===b.dataset.view),s=Store.user(a.studentId);
  if(!s)return UI.toast('This student account no longer exists.','err');
  $('#vTitle').textContent=s.name;
  $('#vBody').innerHTML=`<p class="meta">Applied for <b>${esc(a.jobTitle)}</b> on ${Store.fmtDate(a.date)} ${UI.badge(a.status)}</p>
   <dl class="info"><dt>Email</dt><dd>${esc(s.email)}</dd><dt>Phone</dt><dd>${esc(s.phone||'-')}</dd><dt>University</dt><dd>${esc(s.university||'-')}</dd><dt>Course</dt><dd>${esc(s.course||'-')} ${s.year?'('+esc(s.year)+')':''}</dd>
   <dt>Preferred field</dt><dd>${esc(s.field||'-')}</dd><dt>Skills</dt><dd>${esc(s.skills||'-')}</dd><dt>About</dt><dd>${esc(s.about||'-')}</dd>
   <dt>Why suitable</dt><dd>${esc(a.note||'-')}</dd><dt>Resume</dt><dd>${UI.resumeLink(s.id)}</dd></dl>`;
  UI.openModal($('#viewModal'));
 });

 /* ---------- company profile ---------- */
 UI.fillSelect($('#coIndustry'),Store.FIELDS,'Select industry');
 UI.fillSelect($('#coLoc'),Store.LOCATIONS,'Select location');
 const map={coName:'name',coContact:'contact',coPhone:'phone',coIndustry:'industry',coLoc:'location',coWeb:'website',coAbout:'about'};
 Object.keys(map).forEach(k=>$('#'+k).value=me[map[k]]||'');$('#coEmail').value=me.email;
 $('#coForm').addEventListener('submit',e=>{
  e.preventDefault();if(!UI.validate(e.target))return;
  const patch={};Object.keys(map).forEach(k=>patch[map[k]]=$('#'+k).value.trim());
  Store.updateUser(me.id,patch);me=Store.user(me.id);
  Store.apps().filter(a=>a.companyId===me.id).forEach(a=>Store.updateApp(a.id,{companyName:me.name}));
  $('#welcome').textContent=me.name;UI.toast('Company profile saved.');
 });
 renderJobs();renderApplicants();
})();
