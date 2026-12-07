(()=>{'use strict';
// Preserve original library and its IndexedDB; intercept explicit download only.
const out=document.getElementById('ivResults');if(!out)return;
out.addEventListener('click',e=>{
const b=e.target.closest('button');if(!b||b.textContent.trim()!=='Descargar PDF')return;
const original=b.onclick;if(typeof original!=='function')return;
if(!/iPad|iPhone|iPod/i.test(navigator.userAgent)&&!(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))return;
if(!navigator.share||!navigator.canShare)return;
// The existing share button already builds the original file from stored bytes.
const share=[...b.parentElement.querySelectorAll('button')].find(x=>x.textContent.trim()==='Compartir por WhatsApp');
if(!share||typeof share.onclick!=='function')return;
e.preventDefault();e.stopImmediatePropagation();if(b.disabled)return;
b.disabled=true;Promise.resolve(share.onclick()).catch(()=>original.call(b)).finally(()=>{b.disabled=false;});
},true);
})();