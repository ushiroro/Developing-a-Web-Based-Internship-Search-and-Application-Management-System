'use strict';
(async()=>{
 const me=await UI.boot();
 const list=$('#list'),q=$('#search'),fField=$('#fField'),fLoc=$('#fLoc'),fAllow=$('#fAllow'),fDur=$('#fDur'),fSort=$('#fSort'),count=$('#count');
 UI.fillSelect(fField,Store.FIELDS,'All fields');
 UI.fillSelect(fLoc,Store.LOCATIONS,'All locations');
 UI.fillSelect(fAllow,[[800,'RM 800+'],[1000,'RM 1,000+'],[1200,'RM 1,200+'],[1500,'RM 1,500+']],'Any allowance');
 UI.fillSelect(fDur,[[3,'3 months'],[4,'4 months'],[5,'5 months'],[6,'6 months or more']],'Any duration');
 UI.fillSelect(fSort,[['new','Newest first'],['allow','Highest allowance'],['deadline','Deadline soonest']]);
 q.value=new URLSearchParams(location.search).get('q')||'';

 const company=id=>Store.user(id)||{name:'(unknown company)'};
 function results(){
  const t=q.value.toLowerCase().trim();
  const r=Store.publicJobs().filter(j=>{
   if(t&&!(j.title+' '+company(j.companyId).name+' '+j.desc+' '+j.field).toLowerCase().includes(t))return false;
   if(fField.value&&j.field!==fField.value)return false;
   if(fLoc.value&&j.location!==fLoc.value)return false;
   if(fAllow.value&&j.allowance<+fAllow.value)return false;
   if(fDur.value&&(+fDur.value===6?j.duration<6:j.duration!==+fDur.value))return false;
   return true;
  });
  const s=fSort.value;
  r.sort((a,b)=>s==='allow'?b.allowance-a.allowance:s==='deadline'?a.deadline.localeCompare(b.deadline):b.created.localeCompare(a.created)||b.id.localeCompare(a.id));
  return r;
 }
 function actionBtn(j,cls=''){
  if(!me)return `<a class="btn ${cls}" href="login.html?next=internships.html">Login to Apply</a>`;
  if(me.role!=='student')return `<button class="btn" disabled title="Only students can apply">Students only</button>`;
  if(Store.hasApplied(me.id,j.id))return `<button class="btn" disabled>Applied &#10003;</button>`;
  return `<button class="btn" data-apply="${esc(j.id)}">Apply Now</button>`;
 }
 function render(){
  const res=results();
  count.textContent=res.length+' internship(s) found';
  list.innerHTML=res.length?res.map(j=>`<article class="card job-card"><h3>${esc(j.title)}</h3><p class="meta">${esc(company(j.companyId).name)} &bull; ${esc(j.location)}</p>
   <p><span class="tag">${esc(j.field)}</span><span class="tag">${j.duration} months</span><span class="tag">${Store.money(j.allowance)}/month</span></p>
   <p>${esc(j.desc)}</p><p class="meta">Apply by ${Store.fmtDate(j.deadline)}</p>
   <div class="actions"><button class="btn ghost" data-view="${esc(j.id)}">View Details</button>${actionBtn(j)}</div></article>`).join('')
   :UI.empty('No internships match your search. Try different keywords or reset the filters.');
 }
 [q,fField,fLoc,fAllow,fDur,fSort].forEach(el=>el.addEventListener('input',render));
 $('#reset').addEventListener('click',()=>{q.value='';[fField,fLoc,fAllow,fDur].forEach(s=>s.value='');fSort.value='new';render()});

 /* ---------- details ---------- */
 const detail=$('#detailModal');
 function showDetail(id){
  const j=Store.job(id),c=company(j.companyId);
  $('#dTitle').textContent=j.title;
  $('#dBody').innerHTML=`<p class="meta">${esc(c.name)}${c.industry?' &bull; '+esc(c.industry):''}</p>
   <dl class="info"><dt>Location</dt><dd>${esc(j.location)}</dd><dt>Field</dt><dd>${esc(j.field)}</dd><dt>Duration</dt><dd>${j.duration} months</dd>
   <dt>Allowance</dt><dd>${Store.money(j.allowance)} per month</dd><dt>Apply by</dt><dd>${Store.fmtDate(j.deadline)}</dd>
   <dt>Description</dt><dd>${esc(j.desc)}</dd><dt>Requirements</dt><dd>${esc(j.req||'Not specified')}</dd>
   <dt>About company</dt><dd>${esc(c.about||'-')}</dd>${c.website?`<dt>Website</dt><dd>${esc(c.website)}</dd>`:''}</dl>`;
  $('#dAction').innerHTML=actionBtn(j);
  UI.openModal(detail);
 }

 /* ---------- apply ---------- */
 const modal=$('#applyModal'),form=$('#applyForm'),aMsg=$('#aMsg');let current=null;
 function openApply(id){
  current=Store.job(id);
  $('#aTitle').textContent='Apply: '+current.title;
  $('#aSub').textContent=company(current.companyId).name;
  $('#aName').value=me.name;$('#aEmail').value=me.email;
  const hasResume=!!Store.getResume(me.id);
  $('#aResume').innerHTML=hasResume?UI.resumeLink(me.id,'Preview file'):'';
  aMsg.className=hasResume?'msg':'msg err';
  aMsg.innerHTML=hasResume?'':'You need to upload a resume before applying. <a href="student.html#profile">Go to My Profile</a>.';
  form.querySelector('[type=submit]').disabled=!hasResume;
  UI.clearErrors(form);$('#aWhy').value='';
  UI.closeModal(detail);UI.openModal(modal);
 }
 document.addEventListener('click',e=>{
  const v=e.target.closest('[data-view]');if(v)showDetail(v.dataset.view);
  const a=e.target.closest('[data-apply]');if(a)openApply(a.dataset.apply);
 });
 form.addEventListener('submit',e=>{
  e.preventDefault();
  if(!UI.validate(form))return;
  if(Store.hasApplied(me.id,current.id)||!Store.job(current.id))return;
  if(!Store.addApp({jobId:current.id,studentId:me.id,note:$('#aWhy').value.trim(),jobTitle:current.title,companyId:current.companyId,companyName:company(current.companyId).name}))return;
  UI.closeModal(modal);render();
  UI.toast('Application for '+current.title+' submitted successfully!');
 });
 render();
})();
