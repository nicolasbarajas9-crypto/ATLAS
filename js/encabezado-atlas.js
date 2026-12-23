(() => {
  const button = document.getElementById('atlasNotice');
  const panel = document.getElementById('atlasNoticePanel');
  const stats = document.getElementById('visitStats');
  if (!button || !panel || !stats) return;
  const close = () => { panel.hidden = true; button.setAttribute('aria-expanded','false'); };
  function open() {
    panel.replaceChildren();
    const title = document.createElement('h3');
    title.textContent = 'Actividad pendiente';
    panel.append(title);
    const items = [...stats.querySelectorAll('button[data-goto]')].filter(el => !el.textContent.includes('Finalizadas'));
    if (!items.length) {
      const info = document.createElement('p');
      info.textContent = 'Sin actividad disponible.';
      panel.append(info);
    }
    items.forEach(item => {
      const entry = document.createElement('button');
      entry.type = 'button';
      const qty = document.createElement('b');
      qty.textContent = item.querySelector('b')?.textContent || '0';
      const name = document.createElement('span');
      name.textContent = item.textContent.slice(qty.textContent.length).trim();
      entry.append(name,qty);
      entry.addEventListener('click',() => { close(); item.click(); });
      panel.append(entry);
    });
    const pending=document.createElement('button');
    pending.type='button';pending.innerHTML='<span>Reportes por enviar</span><b></b>';
    pending.lastChild.textContent=document.getElementById('bmPendingReports').textContent;
    pending.onclick=()=>{close();document.querySelector('#sideNav [data-view="reportes"]').click();document.getElementById('bmShowPending').click()};
    panel.append(pending);
    panel.hidden=false;
    button.setAttribute('aria-expanded','true');
  }
  button.addEventListener('click',()=>panel.hidden?open():close());
  document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!button.contains(e.target)&&!panel.contains(e.target))close()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){close();button.focus()}});
  document.getElementById('btnLogout')?.addEventListener('click',close);
})();
