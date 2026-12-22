'use strict';
(async()=>{
 const me=await UI.boot();
 if(me){location.replace(Store.home(me.role));return}
 const msg=$('#msg');
 const fail=t=>{msg.className='msg err';msg.textContent=t};
 const go=u=>location.href=UI.safeNext(new URLSearchParams(location.search).get('next'))||Store.home(u.role);

 /* ---------- login ---------- */
 const lf=$('#loginForm');
 if(lf){
  $$('[data-demo]').forEach(b=>b.addEventListener('click',()=>{const [e,p]=b.dataset.demo.split('|');$('#email').value=e;$('#password').value=p;UI.clearErrors(lf)}));
  lf.addEventListener('submit',async e=>{
   e.preventDefault();msg.className='msg';
   if(!UI.validate(lf))return;
   const r=await Store.login($('#email').value,$('#password').value);
   r.ok?go(r.user):fail(r.error);
  });
 }

 /* ---------- register ---------- */
 const rf=$('#regForm');
 if(rf){
  UI.fillSelect($('#cIndustry'),Store.FIELDS,'Select industry');
  const role=()=>rf.elements.role.value;
  $$('[name=role]',rf).forEach(r=>r.addEventListener('change',()=>{
   $$('.only-student',rf).forEach(x=>x.hidden=role()!=='student');
   $$('.only-company',rf).forEach(x=>x.hidden=role()!=='company');
   UI.clearErrors(rf);
  }));
  rf.addEventListener('submit',async e=>{
   e.preventDefault();msg.className='msg';
   if(!UI.validate(rf))return;
   const s=role()==='student';
   const profile=s?{name:$('#sName').value.trim(),university:$('#sUni').value.trim(),course:$('#sCourse').value.trim(),phone:$('#phone').value.trim()}
    :{name:$('#cName').value.trim(),contact:$('#cContact').value.trim(),industry:$('#cIndustry').value,phone:$('#phone').value.trim()};
   const r=await Store.register({role:role(),email:$('#email').value,password:$('#pw').value,profile});
   if(!r.ok)return fail(r.error);
   const l=await Store.login($('#email').value,$('#pw').value);
   l.ok?go(l.user):location.href='login.html';
  });
 }
})();
