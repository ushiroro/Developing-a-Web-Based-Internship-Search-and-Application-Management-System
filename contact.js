'use strict';
(async()=>{
 await UI.boot();
 const f=$('#contactForm'),m=$('#cFeedback');
 f.addEventListener('submit',e=>{
  e.preventDefault();
  if(!UI.validate(f)){m.className='msg err';m.textContent='Please fix the highlighted fields.';return}
  Store.addMessage({name:$('#cName').value.trim(),email:$('#cEmail').value.trim(),phone:$('#cPhone').value.trim(),message:$('#cMsg').value.trim()});
  m.className='msg ok';m.textContent='Thank you! Your message has been received. We will reply within 2 working days.';f.reset();
 });
})();
