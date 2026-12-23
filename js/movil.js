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
/* Keep the mobile page heading synchronized with the active navigation. */
(function(){
  function sync(){
    const view=document.querySelector('main .view.active[id^="view-"]');
    const key=view?.id.slice(5);
    const active=key?document.querySelector('#sideNav .tab[data-view="'+key+'"]'):document.querySelector('#sideNav .tab.active[data-view]');
    if(!active)return;
    let title=active.dataset.view==='inicio'?'Panel de control':(active.querySelector('.nav-label')?.textContent.trim()||active.dataset.view);
    if(active.dataset.view==='clientes'){
      const ficha=document.getElementById('bmFicha');
      if(ficha&&!ficha.hidden&&getComputedStyle(ficha).display!=='none'){
        title=ficha.querySelector('.bm-tab.active')?.textContent.trim()||title;
      }
    }
    const descriptions={marquillas:'Elige los equipos que requieren identificación.',inicio:new Intl.DateTimeFormat('es-CO',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'America/Bogota'}).format(new Date()),visitas:'Agenda de servicios y visitas por técnico.',solicitudes:'Listas para cotizar sin valores económicos.',reportes:'Consulta, busca y administra tus reportes técnicos.',nuevo:'Registra un nuevo servicio técnico.',clientes:'Administra clientes, equipos y documentos.',invima:'Consulta los registros sanitarios.',usuarios:'Administra los usuarios del sistema.'};
    const subtitle=document.getElementById('pageSubtitle');const description=title==='Reportes'&&active.dataset.view==='reportes'?descriptions.reportes:active.dataset.view==='clientes'&&title!=='Clientes'?'Consulta y administra '+title.toLowerCase()+'.':descriptions[active.dataset.view]||'';
    if(subtitle&&subtitle.textContent!==description)subtitle.textContent=description;
    for(const id of ['pageHeading','pageSection']){
      const el=document.getElementById(id);if(el&&el.textContent!==title)el.textContent=title;
    }
  }
  function init(){
    sync();
    let pending=false;const queue=()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;sync();});};
    const nav=document.getElementById('sideNav'),ficha=document.getElementById('bmFicha');
    const observer=new MutationObserver(queue);
    const main=document.querySelector('main');if(main)observer.observe(main,{attributes:true,attributeFilter:['class'],subtree:true});
    if(nav)observer.observe(nav,{attributes:true,attributeFilter:['class'],subtree:true,childList:true});
    if(ficha)observer.observe(ficha,{attributes:true,attributeFilter:['class','hidden','style'],subtree:true,childList:true});
    document.addEventListener('click',queue);window.addEventListener('resize',queue);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
