'use strict';
/* =====================================================================
   InternLink data layer
   No server is available in this assignment, so localStorage acts as the
   "database". Collections: users (student/company/admin), jobs, apps.
   NOTE: client-side only - fine for a lab demo, NOT real security.
   ===================================================================== */
const Store=(()=>{
 const K={users:'il_users',jobs:'il_jobs',apps:'il_apps',msgs:'il_messages',seed:'il_seeded_v2',sess:'il_session',resume:'il_resume_'};
 const FIELDS=['IT','Marketing','Finance','Design'];
 const LOCATIONS=['Johor Bahru','Kuala Lumpur','Penang','Selangor','Remote'];
 const STATUSES=['Pending','Shortlisted','Rejected','Accepted'];

 /* ---------- helpers ---------- */
 const read=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}};
 const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
 const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
 const z=n=>String(n).padStart(2,'0');
 const iso=d=>d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate());
 const today=()=>iso(new Date());
 const addDays=n=>{const d=new Date();d.setDate(d.getDate()+n);return iso(d)};
 const fmtDate=s=>{if(!s)return '-';const p=String(s).split('-');return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:s};
 const money=n=>'RM '+Number(n||0).toLocaleString('en-MY');

 async function hash(pw,salt){
  const text=salt+':'+pw;
  if(window.crypto&&crypto.subtle){
   const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
   return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
  }
  let h=5381;for(let i=0;i<text.length;i++)h=((h<<5)+h+text.charCodeAt(i))>>>0; /* fallback only */
  return 'f'+h.toString(16);
 }

 /* ---------- users ---------- */
 const users=()=>read(K.users,[]);
 const saveUsers=a=>write(K.users,a);
 const user=id=>users().find(u=>u.id===id)||null;
 const byRole=r=>users().filter(u=>u.role===r);
 function updateUser(id,patch){const a=users();const u=a.find(x=>x.id===id);if(!u)return false;Object.assign(u,patch);return saveUsers(a)}
 function removeUser(id){
  const u=user(id);if(!u)return;
  if(u.role==='company'){
   const mine=jobs().filter(j=>j.companyId===id).map(j=>j.id);
   saveJobs(jobs().filter(j=>j.companyId!==id));
   saveApps(apps().filter(a=>!mine.includes(a.jobId)));
  }
  if(u.role==='student'){saveApps(apps().filter(a=>a.studentId!==id));try{localStorage.removeItem(K.resume+id)}catch(e){}}
  saveUsers(users().filter(x=>x.id!==id));
 }
 async function register(d){
  const email=d.email.trim().toLowerCase();
  if(users().some(u=>u.email===email))return {ok:false,error:'This email is already registered.'};
  const salt=uid();
  const u=Object.assign({},d.profile||{},{id:uid(),role:d.role,email,salt,passHash:await hash(d.password,salt),status:'active',created:today()});
  const a=users();a.push(u);
  return saveUsers(a)?{ok:true,user:u}:{ok:false,error:'Browser storage is full or disabled.'};
 }
 async function login(email,pw){
  const u=users().find(x=>x.email===String(email).trim().toLowerCase());
  if(!u||u.passHash!==await hash(pw,u.salt))return {ok:false,error:'Incorrect email or password.'};
  if(u.status!=='active')return {ok:false,error:'This account has been suspended. Please contact the administrator.'};
  try{sessionStorage.setItem(K.sess,u.id)}catch(e){}
  return {ok:true,user:u};
 }
 const logout=()=>{try{sessionStorage.removeItem(K.sess)}catch(e){}};
 function current(){
  let id=null;try{id=sessionStorage.getItem(K.sess)}catch(e){}
  const u=id&&user(id);
  return u&&u.status==='active'?u:null;
 }
 const home=r=>({student:'student.html',company:'company.html',admin:'admin.html'}[r]||'index.html');

 /* ---------- resume (kept in its own key so the users list stays small) ---------- */
 const getResume=id=>read(K.resume+id,null);
 const setResume=(id,r)=>write(K.resume+id,r);
 const clearResume=id=>{try{localStorage.removeItem(K.resume+id)}catch(e){}};

 /* ---------- jobs ---------- */
 const jobs=()=>read(K.jobs,[]);
 const saveJobs=a=>write(K.jobs,a);
 const job=id=>jobs().find(j=>j.id===id)||null;
 function addJob(j){const a=jobs();const n=Object.assign({id:uid(),status:'open',created:today()},j);a.push(n);saveJobs(a);return n}
 function updateJob(id,patch){const a=jobs();const j=a.find(x=>x.id===id);if(!j)return false;Object.assign(j,patch);return saveJobs(a)}
 function removeJob(id){saveJobs(jobs().filter(j=>j.id!==id))}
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

 /* ---------- applications ---------- */
 const apps=()=>read(K.apps,[]);
 const saveApps=a=>write(K.apps,a);
 function addApp(a){const all=apps();const n=Object.assign({id:uid(),status:'Pending',date:today()},a);all.push(n);saveApps(all);return n}
 function updateApp(id,patch){const a=apps();const x=a.find(i=>i.id===id);if(!x)return false;Object.assign(x,patch);return saveApps(a)}
 function removeApp(id){saveApps(apps().filter(a=>a.id!==id))}
 const hasApplied=(studentId,jobId)=>apps().some(a=>a.studentId===studentId&&a.jobId===jobId);

 /* ---------- contact messages ---------- */
 function addMessage(m){const a=read(K.msgs,[]);a.push(Object.assign({date:today()},m));return write(K.msgs,a)}

 /* ---------- demo data (created once) ---------- */
 async function seed(){
  if(localStorage.getItem(K.seed))return;
  const mk=async(id,role,email,pw,extra)=>Object.assign({id,role,email,salt:id,passHash:await hash(pw,id),status:'active',created:addDays(-40)},extra);
  const C='Company@123',S='Student@123';
  const U=[
   await mk('a1','admin','admin@internlink.my','Admin@123',{name:'System Administrator'}),
   await mk('c1','company','hr@technova.example',C,{name:'TechNova Sdn Bhd',contact:'Farah Ismail',phone:'0123456701',industry:'IT',location:'Johor Bahru',website:'https://technova.example',about:'Software house building websites and web apps for SMEs in Johor.'}),
   await mk('c2','company','hr@solvago.example',C,{name:'Solvago Labs',contact:'Kevin Tan',phone:'0123456702',industry:'IT',location:'Kuala Lumpur',website:'https://solvago.example',about:'Product studio focused on cross-platform mobile applications.'}),
   await mk('c3','company','hr@brightwave.example',C,{name:'BrightWave Media',contact:'Siti Aminah',phone:'0123456703',industry:'Marketing',location:'Penang',website:'https://brightwave.example',about:'Digital marketing agency running social media campaigns.'}),
   await mk('c4','company','hr@harmoni.example',C,{name:'Harmoni Capital',contact:'Rajesh Kumar',phone:'0123456704',industry:'Finance',location:'Johor Bahru',website:'https://harmoni.example',about:'Boutique financial advisory and accounting firm.'}),
   await mk('c5','company','hr@insightedge.example',C,{name:'InsightEdge',contact:'Michelle Wong',phone:'0123456705',industry:'IT',location:'Kuala Lumpur',website:'https://insightedge.example',about:'Business intelligence and data analytics consultancy.'}),
   await mk('c6','company','hr@pixelcraft.example',C,{name:'PixelCraft Studio',contact:'Hafiz Ahmad',phone:'0123456706',industry:'Design',location:'Penang',website:'https://pixelcraft.example',about:'Creative studio producing branding and print/web visuals.'}),
   await mk('s1','student','aisyah@student.example',S,{name:'Aisyah Rahman',phone:'0171234501',university:'Universiti Teknologi Malaysia',course:'Bachelor of Computer Science',year:'Year 3',field:'IT',skills:'HTML, CSS, JavaScript, MySQL',about:'Final-year student looking for a 6-month web development internship.'}),
   await mk('s2','student','daniel@student.example',S,{name:'Daniel Lim',phone:'0171234502',university:'Universiti Teknologi Malaysia',course:'Bachelor of Information Systems',year:'Year 3',field:'IT',skills:'Python, SQL, Power BI',about:'Interested in data analytics and business intelligence.'}),
   await mk('s3','student','nurul@student.example',S,{name:'Nurul Huda',phone:'0171234503',university:'Universiti Malaya',course:'Bachelor of Business Administration',year:'Year 2',field:'Marketing',skills:'Canva, Copywriting, Social media',about:'Creative and organised, passionate about digital marketing.'})
  ];
  const J=[
   {id:'j1',companyId:'c1',title:'Web Developer Intern',field:'IT',location:'Johor Bahru',duration:6,allowance:1200,deadline:addDays(30),desc:'Build and maintain responsive company websites using HTML, CSS and JavaScript.',req:'Basic HTML/CSS/JavaScript. Eager to learn. Currently enrolled in a computing programme.'},
   {id:'j2',companyId:'c2',title:'Mobile App Intern',field:'IT',location:'Kuala Lumpur',duration:6,allowance:1500,deadline:addDays(21),desc:'Assist the team in developing cross-platform mobile applications.',req:'Knowledge of Flutter or React Native is an advantage. Good problem-solving skills.'},
   {id:'j3',companyId:'c3',title:'Marketing Assistant Intern',field:'Marketing',location:'Penang',duration:4,allowance:900,deadline:addDays(14),desc:'Support social media campaigns and content creation.',req:'Good written English and Malay. Familiar with Instagram, TikTok and Canva.'},
   {id:'j4',companyId:'c4',title:'Accounting Intern',field:'Finance',location:'Johor Bahru',duration:5,allowance:1000,deadline:addDays(25),desc:'Help prepare financial reports and reconcile accounts.',req:'Accounting or finance student. Proficient in Excel.'},
   {id:'j5',companyId:'c5',title:'Data Analyst Intern',field:'IT',location:'Kuala Lumpur',duration:6,allowance:1400,deadline:addDays(35),desc:'Clean datasets and build dashboards for business teams.',req:'SQL and Excel. Python or Power BI is an advantage.'},
   {id:'j6',companyId:'c6',title:'Graphic Design Intern',field:'Design',location:'Penang',duration:3,allowance:800,deadline:addDays(10),desc:'Create visual assets for web and print campaigns.',req:'Portfolio required. Familiar with Figma, Photoshop or Illustrator.'},
   {id:'j7',companyId:'c1',title:'QA Tester Intern',field:'IT',location:'Remote',duration:4,allowance:1000,deadline:addDays(-5),desc:'Test web applications and report defects. (Application period ended.)',req:'Attention to detail.'}
  ].map(j=>Object.assign({status:'open',created:addDays(-30)},j));
  const A=[
   {jobId:'j1',studentId:'s1',status:'Shortlisted',date:addDays(-6),note:'I have built several responsive websites for my course projects and want to grow as a web developer.'},
   {jobId:'j5',studentId:'s1',status:'Pending',date:addDays(-2),note:'I enjoy working with data and have basic SQL experience from my database course.'},
   {jobId:'j4',studentId:'s1',status:'Accepted',date:addDays(-12),note:'I am detail oriented and comfortable with Excel for reconciliation tasks.'},
   {jobId:'j3',studentId:'s1',status:'Rejected',date:addDays(-9),note:'I run a small social media page and would like to learn campaign management.'},
   {jobId:'j1',studentId:'s2',status:'Pending',date:addDays(-3),note:'I am keen to apply my programming knowledge in a real software team.'},
   {jobId:'j5',studentId:'s2',status:'Shortlisted',date:addDays(-5),note:'Data analytics is my main interest and I have used Power BI in two projects.'},
   {jobId:'j3',studentId:'s3',status:'Pending',date:addDays(-1),note:'Marketing is my passion and I have experience managing a student club account.'}
  ].map((a,i)=>Object.assign({id:'p'+(i+1)},a));
  /* snapshots so history still reads well if a vacancy is deleted later */
  A.forEach(a=>{const j=J.find(x=>x.id===a.jobId);const c=U.find(x=>x.id===j.companyId);a.jobTitle=j.title;a.companyName=c.name;a.companyId=c.id});
  saveUsers(U);saveJobs(J);saveApps(A);
  localStorage.setItem(K.seed,'1');
 }
 const ready=(()=>{let p;return()=>p||(p=seed().catch(()=>{}))})();

 return {FIELDS,LOCATIONS,STATUSES,esc,uid,today,addDays,fmtDate,money,ready,
  users,user,byRole,updateUser,removeUser,register,login,logout,current,home,
  getResume,setResume,clearResume,
  jobs,job,addJob,updateJob,removeJob,jobState,publicJobs,
  apps,addApp,updateApp,removeApp,hasApplied,addMessage};
})();
