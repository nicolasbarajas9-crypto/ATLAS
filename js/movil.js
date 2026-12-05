// Mobile navigation fix
(function () {
  function init() {
    const button=document.getElementById('mobileMenuBtn');
    const nav=document.getElementById('sideNav');
    const backdrop=document.getElementById('sideBackdrop');
    if(!button||!nav||!backdrop||button.dataset.atlasMenuBound)return;
    button.dataset.atlasMenuBound='true';
    const mobile=window.matchMedia('(max-width:700px)');
    function setOpen(open,focus){
      open=Boolean(open&&mobile.matches);
      document.body.classList.toggle('side-open',open);
      button.setAttribute('aria-expanded',String(open));
      button.setAttribute('aria-label',open?'Cerrar menú':'Abrir menú');
      if(!open&&focus)button.focus();
    }
    button.addEventListener('click',()=>setOpen(!document.body.classList.contains('side-open'),false));
    backdrop.addEventListener('click',()=>setOpen(false,true));
    nav.addEventListener('click',event=>{if(event.target.closest('.tab[data-view]'))setOpen(false,false);});
    document.addEventListener('keydown',event=>{if(event.key==='Escape'&&document.body.classList.contains('side-open'))setOpen(false,true);});
    document.getElementById('btnLogout')?.addEventListener('click',()=>setOpen(false,false));
    window.addEventListener('resize',()=>{if(!mobile.matches)setOpen(false,false);});
    setOpen(false,false);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();

(()=>{function adapt(){if(!matchMedia('(max-width:700px)').matches)return;document.querySelectorAll('main table,.modal table,.bm-batch-modal table').forEach(t=>{if(t.closest('#printArea,.officialdoc,.bm-tablewrap,.atlas-table-scroll'))return;const w=document.createElement('div');w.className='atlas-table-scroll';w.setAttribute('role','region');w.setAttribute('aria-label','Tabla desplazable horizontalmente');w.tabIndex=0;t.before(w);w.append(t);});}let pending=false;function queue(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;adapt();});}new MutationObserver(queue).observe(document.body,{childList:true,subtree:true});addEventListener('resize',queue);queue();if(location.protocol==='https:'||location.hostname==='localhost'){if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});}})();