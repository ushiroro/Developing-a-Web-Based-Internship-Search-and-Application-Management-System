'use strict';
/* InternLink data layer: all data now lives in MySQL, reached through api.php */
const Store=(()=>{
 const FIELDS=['IT','Marketing','Finance','Design'];
 const LOCATIONS=['Johor Bahru','Kuala Lumpur','Penang','Selangor','Remote'];
 const STATUSES=['Pending','Shortlisted','Rejected','Accepted'];

 /* ---------- helpers ---------- */
 const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
 const z=n=>String(n).padStart(2,'0');
 const iso=d=>d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate());
 const today=()=>iso(new Date());
 const addDays=n=>{const d=new Date();d.setDate(d.getDate()+n);return iso(d)};
 const fmtDate=s=>{if(!s)return '-';const p=String(s).split('-');return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:s};
 const money=n=>'RM '+Number(n||0).toLocaleString('en-MY');

 /* ---------- talking to PHP (synchronous so the pages can stay as they are) ---------- */
 let db={me:null,users:[],jobs:[],apps:[],resumes:{}};
 function send(action,body){
  const x=new XMLHttpRequest();
  x.open(body?'POST':'GET','api.php?action='+action,false);
  x.setRequestHeader('X-Requested-With','XMLHttpRequest');
  try{x.send(body?JSON.stringify(body):null);return JSON.parse(x.responseText)}
  catch(e){return {ok:false,error:'Cannot reach the server. Open the site through http://localhost.'}}
 }
 function load(){const r=send('state');if(r.users)db=r;else alert(r.error)}
 function change(action,id,data){const r=send(action,{id,data});if(!r.ok)alert(r.error);load();return r.ok?r:false}
 load();

 const users=()=>db.users;
 const user=id=>users().find(u=>u.id===id)||null;
 const byRole=r=>users().filter(u=>u.role===r);
 const updateUser=(id,p)=>!!change('updateUser',id,p);
 const removeUser=id=>{change('removeUser',id)};
 async function register(d){const r=send('register',{data:d});load();return r}
 async function login(email,password){const r=send('login',{data:{email,password}});load();return r}
 const logout=()=>{send('logout',{});load()};
 const current=()=>db.me;
 const home=r=>({student:'student.html',company:'company.html',admin:'admin.html'}[r]||'index.html');

 const getResume=id=>db.resumes[id]||null;
 const setResume=(id,r)=>!!change('setResume',id,r);
 const clearResume=id=>{change('clearResume',id)};

 const jobs=()=>db.jobs.map(j=>({...j,duration:Number(j.duration),allowance:Number(j.allowance)}));
 const job=id=>jobs().find(j=>j.id===id)||null;
 const addJob=j=>change('addJob',null,j).job;
 const updateJob=(id,p)=>!!change('updateJob',id,p);
 const removeJob=id=>{change('removeJob',id)};
 /* state shown to humans: open | closed | expired | removed */
 function jobState(j){
  if(j.status==='removed')return 'removed';
  if(j.status==='closed')return 'closed';
  if(j.deadline<today())return 'expired';
  return 'open';
 }
 function publicJobs(){
  const active=new Set(byRole('company').filter(c=>c.status==='active').map(c=>c.id));
  return jobs().filter(j=>jobState(j)==='open'&&active.has(j.companyId));
 }

 const apps=()=>db.apps;
 const addApp=a=>change('addApp',null,a);
 const updateApp=(id,p)=>!!change('updateApp',id,p);
 const removeApp=id=>{change('removeApp',id)};
 const hasApplied=(s,j)=>apps().some(a=>a.studentId===s&&a.jobId===j);
 const addMessage=m=>!!change('addMessage',null,m);
 const ready=()=>Promise.resolve();

 return {FIELDS,LOCATIONS,STATUSES,esc,uid,today,addDays,fmtDate,money,ready,
  users,user,byRole,updateUser,removeUser,register,login,logout,current,home,
  getResume,setResume,clearResume,
  jobs,job,addJob,updateJob,removeJob,jobState,publicJobs,
  apps,addApp,updateApp,removeApp,hasApplied,addMessage};
})();
