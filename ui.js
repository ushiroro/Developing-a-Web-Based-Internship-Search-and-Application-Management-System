'use strict';
/* =====================================================================
   Shared UI helpers: navigation, route guard, validation, modals,
   tabs, toast messages.
   ===================================================================== */
const $=(s,p=document)=>p.querySelector(s);
const $$=(s,p=document)=>[...p.querySelectorAll(s)];
const esc=Store.esc;

const UI=(()=>{
 /* ---------- boot: seed data, build nav, enforce role ---------- */
 async function boot(opts={}){
  await Store.ready();
  const me=Store.current();
  if(opts.role&&(!me||(opts.role!==me.role))){
   const next=location.pathname.split('/').pop()+location.hash;
   location.replace(me?Store.home(me.role):'login.html?next='+encodeURIComponent(next));
   return null;
  }
  buildNav(me);
  return me;
 }

 function buildNav(me){
  const ul=$('#navList');if(!ul)return;
  const page=location.pathname.split('/').pop()||'index.html';
  const items=[['index.html','Home'],['internships.html','Internships']];
  if(me)items.push([Store.home(me.role),me.role==='admin'?'Admin Panel':'My Dashboard']);
  items.push(['contact.html','Contact']);
  if(!me){items.push(['login.html','Login']);items.push(['register.html','Register'])}
  ul.innerHTML=items.map(([h,t])=>`<li><a href="${h}"${h===page?' class="active" aria-current="page"':''}>${t}</a></li>`).join('')+
   (me?`<li class="who"><span>${esc(me.name)} <small>(${me.role})</small></span> <button class="btn ghost small" id="logoutBtn" type="button">Logout</button></li>`:'');
  const lo=$('#logoutBtn');
  if(lo)lo.addEventListener('click',()=>{Store.logout();location.href='index.html'});
  const mb=$('#menuBtn');
  if(mb&&!mb.dataset.bound){mb.dataset.bound='1';mb.addEventListener('click',()=>{const o=ul.classList.toggle('open');mb.setAttribute('aria-expanded',o)})}
 }

 /* ---------- toast ---------- */
 function toast(msg,type='ok'){
  let box=$('#toasts');
  if(!box){box=document.createElement('div');box.id='toasts';box.setAttribute('role','status');box.setAttribute('aria-live','polite');document.body.appendChild(box)}
  const t=document.createElement('div');t.className='toast '+type;t.textContent=msg;box.appendChild(t);
  setTimeout(()=>t.remove(),4200);
 }

 /* ---------- modal ---------- */
 function openModal(el){
  el._prev=document.activeElement;el.classList.add('open');
  const f=$('input:not([readonly]):not([type=hidden]),textarea,select,button',el.querySelector('.box'));if(f)f.focus();
 }
 function closeModal(el){el.classList.remove('open');if(el._prev&&el._prev.focus)el._prev.focus()}
 document.addEventListener('keydown',e=>{if(e.key==='Escape')$$('.modal.open').forEach(closeModal)});
 document.addEventListener('click',e=>{if(e.target.classList&&e.target.classList.contains('modal'))closeModal(e.target);const c=e.target.closest&&e.target.closest('[data-close]');if(c){const m=c.closest('.modal');if(m)closeModal(m)}});

 /* ---------- tabs ---------- */
 function tabs(root,onChange){
  const btns=$$('[role=tab]',root),panels=$$('[role=tabpanel]',root);
  function show(name,push){
   if(!btns.some(b=>b.dataset.tab===name))name=btns[0].dataset.tab;
   btns.forEach(b=>{const on=b.dataset.tab===name;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1});
   panels.forEach(p=>p.hidden=p.dataset.panel!==name);
   if(push)history.replaceState(null,'','#'+name);
   if(onChange)onChange(name);
  }
  btns.forEach(b=>b.addEventListener('click',()=>show(b.dataset.tab,true)));
  show(location.hash.slice(1)||btns[0].dataset.tab);
  window.addEventListener('hashchange',()=>show(location.hash.slice(1)));
  return show;
 }

 /* ---------- select helper ---------- */
 function fillSelect(sel,list,placeholder){
  sel.innerHTML=(placeholder!=null?`<option value="">${esc(placeholder)}</option>`:'')+list.map(o=>{const v=Array.isArray(o)?o[0]:o,t=Array.isArray(o)?o[1]:o;return `<option value="${esc(v)}">${esc(t)}</option>`}).join('');
 }

 /* ---------- validation (data-rule on each input) ---------- */
 function clearErrors(f){$$('.error',f).forEach(e=>e.textContent='');$$('[aria-invalid]',f).forEach(e=>{e.removeAttribute('aria-invalid');e.classList.remove('invalid')})}
 function validate(f){
  clearErrors(f);let ok=true,first=null;
  $$('[data-rule]',f).forEach(el=>{
   if(el.closest('[hidden]'))return;                    /* skip fields of the other role */
   const v=el.value.trim(),r=el.dataset.rule,min=+el.dataset.min||0;let m='';
   if(!v){if(el.dataset.optional===undefined)m='This field is required.'}
   else if(r==='text'&&v.length<2)m='Please enter at least 2 characters.';
   else if(r==='email'&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v))m='Enter a valid email address.';
   else if(r==='phone'&&!/^(\+?6?01)[0-9]{8,9}$/.test(v.replace(/[\s-]/g,'')))m='Enter a valid Malaysian phone number (e.g. 012-3456789).';
   else if(r==='long'&&v.length<(min||20))m='Please write at least '+(min||20)+' characters.';
   else if(r==='password'&&!(v.length>=8&&/[A-Za-z]/.test(v)&&/\d/.test(v)))m='Use at least 8 characters with letters and numbers.';
   else if(r==='match'&&v!==$(el.dataset.match,f).value)m='Passwords do not match.';
   else if(r==='number'&&(isNaN(+v)||+v<(+el.dataset.min||0)||+v>(+el.dataset.max||1e9)))m='Enter a number between '+(el.dataset.min||0)+' and '+(el.dataset.max||'1,000,000')+'.';
   else if(r==='future'&&v<Store.today())m='Date cannot be in the past.';
   else if(r==='url'&&!/^https?:\/\/[^\s.]+\.[^\s]{2,}$/i.test(v))m='Enter a valid web address starting with http:// or https://';
   if(m){ok=false;el.classList.add('invalid');el.setAttribute('aria-invalid','true');const e=el.parentElement.querySelector('.error');if(e)e.textContent=m;if(!first)first=el}
  });
  if(first)first.focus();
  return ok;
 }

 /* ---------- small renderers ---------- */
 const badge=s=>`<span class="badge s-${esc(s)}">${esc(s)}</span>`;
 const stateBadge=s=>`<span class="badge j-${esc(s)}">${esc(s.charAt(0).toUpperCase()+s.slice(1))}</span>`;
 const empty=(msg,cols)=>cols?`<tr><td colspan="${cols}" class="empty">${msg}</td></tr>`:`<div class="empty">${msg}</div>`;
 function resumeLink(userId,label){
  const r=Store.getResume(userId);
  if(!r||String(r.data).indexOf('data:')!==0)return '<span class="meta">No resume uploaded</span>';
  return `<a class="btn ghost small" href="${esc(r.data)}" download="${esc(r.name)}">${esc(label||'Download resume')}</a> <span class="meta">${esc(r.name)} (${Math.max(1,Math.round(r.size/1024))} KB)</span>`;
 }
 const safeNext=n=>/^[a-z]+\.html(#[a-z]+)?$/i.test(n||'')?n:null;

 return {boot,toast,openModal,closeModal,tabs,fillSelect,validate,clearErrors,badge,stateBadge,empty,resumeLink,safeNext};
})();
