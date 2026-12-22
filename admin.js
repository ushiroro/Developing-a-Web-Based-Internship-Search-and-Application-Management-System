'use strict';
(async()=>{
 const me=await UI.boot({role:'admin'});if(!me)return;
 const acct=u=>`<span class="badge u-${esc(u.status)}">${u.status==='active'?'Active':'Suspended'}</span>`;
 const jobApps=id=>Store.apps().filter(a=>a.jobId===id).length;
 const cname=id=>(Store.user(id)||{name:'(deleted)'}).name;

 /* ---------- dashboard ---------- */
 function dashboard(){
  const jobs=Store.jobs(),apps=Store.apps();
  const open=jobs.filter(j=>Store.jobState(j)==='open'),expired=jobs.filter(j=>Store.jobState(j)==='expired');
  const tile=(n,l)=>`<div class="card stat"><b>${n}</b><span>${l}</span></div>`;
  $('#stats').innerHTML=tile(Store.byRole('student').length,'Students')+tile(Store.byRole('company').length,'Companies')+tile(open.length,'Open listings')+tile(expired.length,'Expired listings')+tile(apps.length,'Applications');
  const bars=(rows,cls)=>{const max=Math.max(1,...rows.map(r=>r[1]));return rows.map(([l,n])=>`<div class="bar ${cls?l:''}"><span>${esc(l)}</span><i style="width:${Math.round(n/max*100)}%"></i><b>${n}</b></div>`).join('')};
  $('#barStatus').innerHTML=bars(Store.STATUSES.map(s=>[s,apps.filter(a=>a.status===s).length]),true);
  $('#barField').innerHTML=bars(Store.FIELDS.map(f=>[f,open.filter(j=>j.field===f).length]),false);
 }

 /* ---------- students ---------- */
 const sSearch=$('#sSearch');
 function students(){
  const t=sSearch.value.toLowerCase().trim();
  const list=Store.byRole('student').filter(s=>!t||(s.name+s.email+(s.university||'')).toLowerCase().includes(t));
  $('#sBody').innerHTML=list.length?list.map(s=>`<tr><td><b>${esc(s.name)}</b><small>${esc(s.email)}</small></td><td>${esc(s.university||'-')}</td><td>${Store.apps().filter(a=>a.studentId===s.id).length}</td><td>${Store.getResume(s.id)?'Yes':'No'}</td><td>${acct(s)}</td>
   <td><div class="row-actions"><button class="btn ghost small" data-sus="${esc(s.id)}">${s.status==='active'?'Suspend':'Activate'}</button><button class="btn danger small" data-del="${esc(s.id)}">Delete</button></div></td></tr>`).join(''):UI.empty('No students found.',6);
 }
 sSearch.addEventListener('input',students);

 /* ---------- companies ---------- */
 const cSearch=$('#cSearch');
 function companies(){
  const t=cSearch.value.toLowerCase().trim();
  const list=Store.byRole('company').filter(c=>!t||(c.name+c.email).toLowerCase().includes(t));
  $('#cBody').innerHTML=list.length?list.map(c=>`<tr><td><b>${esc(c.name)}</b><small>${esc(c.email)}</small></td><td>${esc(c.industry||'-')}<small>${esc(c.location||'')}</small></td><td>${Store.jobs().filter(j=>j.companyId===c.id).length}</td><td>${acct(c)}</td>
   <td><div class="row-actions"><button class="btn ghost small" data-sus="${esc(c.id)}">${c.status==='active'?'Suspend':'Activate'}</button><button class="btn danger small" data-del="${esc(c.id)}">Delete</button></div></td></tr>`).join(''):UI.empty('No companies found.',5);
 }
 cSearch.addEventListener('input',companies);

 /* shared handler for student + company tables */
 function userActions(e,after){
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.sus){const u=Store.user(b.dataset.sus);const to=u.status==='active'?'suspended':'active';
   if(to==='suspended'&&!confirm('Suspend '+u.name+'? They will not be able to log in.'))return;
   Store.updateUser(u.id,{status:to});UI.toast(u.name+(to==='active'?' activated.':' suspended.'));after()}
  if(b.dataset.del){const u=Store.user(b.dataset.del);
   if(confirm('Permanently delete '+u.name+'?'+(u.role==='company'?' Their vacancies and the related applications will also be deleted.':' Their applications and resume will also be deleted.'))){Store.removeUser(u.id);UI.toast(u.name+' deleted.');after()}}
 }
 const refresh=()=>{dashboard();students();companies();listings();applications()};
 $('#sBody').addEventListener('click',e=>userActions(e,refresh));
 $('#cBody').addEventListener('click',e=>userActions(e,refresh));

 /* ---------- listings ---------- */
 const lFilter=$('#lFilter');
 UI.fillSelect(lFilter,[['open','Open'],['expired','Expired'],['closed','Closed by company'],['removed','Removed by admin']],'All listings');
 function listings(){
  const list=Store.jobs().filter(j=>!lFilter.value||Store.jobState(j)===lFilter.value).sort((a,b)=>b.created.localeCompare(a.created));
  $('#lBody').innerHTML=list.length?list.map(j=>{const st=Store.jobState(j);
   return `<tr><td><b>${esc(j.title)}</b></td><td>${esc(cname(j.companyId))}</td><td>${esc(j.field)}<small>${esc(j.location)}</small></td><td>${Store.fmtDate(j.deadline)}</td><td>${jobApps(j.id)}</td><td>${UI.stateBadge(st)}</td>
   <td><div class="row-actions">${j.status==='removed'?`<button class="btn ghost small" data-restore="${esc(j.id)}">Restore</button>`:`<button class="btn ghost small" data-hide="${esc(j.id)}">Remove</button>`}<button class="btn danger small" data-del="${esc(j.id)}">Delete</button></div></td></tr>`}).join(''):UI.empty('No listings in this view.',7);
 }
 lFilter.addEventListener('change',listings);
 $('#lBody').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.hide&&confirm('Remove this listing from public view?')){Store.updateJob(d.hide,{status:'removed'});UI.toast('Listing removed from public view.')}
  if(d.restore){Store.updateJob(d.restore,{status:'open'});UI.toast('Listing restored.')}
  if(d.del&&confirm('Permanently delete this listing? Students will keep it in their history.')){Store.removeJob(d.del);UI.toast('Listing deleted.')}
  refresh();
 });
 $('#purge').addEventListener('click',()=>{
  const ex=Store.jobs().filter(j=>Store.jobState(j)==='expired');
  if(!ex.length)return UI.toast('There are no expired listings.');
  if(confirm('Remove '+ex.length+' expired listing(s) from the system?')){ex.forEach(j=>Store.updateJob(j.id,{status:'removed'}));UI.toast(ex.length+' expired listing(s) removed.');refresh()}
 });

 /* ---------- applications ---------- */
 const aFilter=$('#aFilter');
 UI.fillSelect(aFilter,Store.STATUSES,'All statuses');
 function applications(){
  const list=Store.apps().filter(a=>!aFilter.value||a.status===aFilter.value).sort((a,b)=>b.date.localeCompare(a.date));
  $('#aBody').innerHTML=list.length?list.map(a=>`<tr><td>${esc(cname(a.studentId))}</td><td>${esc(a.jobTitle)}</td><td>${esc(a.companyName)}</td><td>${Store.fmtDate(a.date)}</td><td>${UI.badge(a.status)}</td>
   <td><div class="row-actions"><button class="btn danger small" data-del="${esc(a.id)}">Delete</button></div></td></tr>`).join(''):UI.empty('No applications to show.',6);
 }
 aFilter.addEventListener('change',applications);
 $('#aBody').addEventListener('click',e=>{
  const id=e.target.dataset.del;
  if(id&&confirm('Delete this application record?')){Store.removeApp(id);UI.toast('Application deleted.');refresh()}
 });

 UI.tabs($('#app'));
 refresh();
})();
