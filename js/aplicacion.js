
  const SESSION_KEY='biomind:session';
  // Session fallback when private/offline/file previews restrict sessionStorage.
  const bioSessionStore=(()=>{
    const memory=new Map();
    return {
      getItem(key){try{return sessionStorage.getItem(key)}catch(e){return memory.get(key)??null}},
      setItem(key,value){memory.set(key,String(value));try{sessionStorage.setItem(key,String(value))}catch(e){console.warn('Sesión temporal en memoria',e)}},
      removeItem(key){memory.delete(key);try{sessionStorage.removeItem(key)}catch(e){}},
    };
  })();
  // ---------- LOGIN BIOMIND ----------
  (function(){
    const loginScreen=document.getElementById('loginScreen');
    const form=document.getElementById('loginForm');
    const userInput=document.getElementById('loginUser');
    const passInput=document.getElementById('loginPass');
    const error=document.getElementById('loginError');
    const DEFAULT_USERS={
      admin:{name:'Administrador principal',password:'admin123',role:'Administrador',active:true},
      tecnico:{name:'Técnico de demostración',password:'tecnico123',role:'Técnico',active:true},
      auxiliar:{name:'Administrativo de demostración',password:'auxiliar123',role:'Administrativo',active:true}
    };
    const USERS_KEY='biomind:users';
    function getUsers(){
      try{
        const saved=JSON.parse(localStorage.getItem(USERS_KEY)||'null');
        if(saved && typeof saved==='object' && !Array.isArray(saved)) return saved;
      }catch(e){}
      try{localStorage.setItem(USERS_KEY,JSON.stringify(DEFAULT_USERS));}catch(e){console.warn('Almacenamiento de usuarios no disponible',e);}
      return JSON.parse(JSON.stringify(DEFAULT_USERS));
    }
    let USERS=getUsers();
    function saveUsers(){
      try{localStorage.setItem(USERS_KEY,JSON.stringify(USERS));return true;}
      catch(e){console.error('No se guardaron los usuarios',e);alert('No se pudo guardar el usuario en este navegador.');return false;}
    }
    function refreshUsers(){USERS=getUsers();}
    function renderUsuarios(){
      const box=document.getElementById('usuariosList'); if(!box) return;
      refreshUsers();
      const entries=Object.entries(USERS);
      if(!entries.length){box.innerHTML='<div class="users-empty">No hay usuarios registrados.</div>';return;}
      const safe=v=>String(v??'').replace(/[&<>\"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[ch]));
      box.innerHTML=entries.map(([username,u])=>{
        const safeName=safe(u.name||username), safeUser=safe(username), safeRole=safe(u.role);
        const initial=safeName.charAt(0).toUpperCase();
        return `<div class="user-card">
          <div class="user-avatar">${initial}</div>
          <div class="user-main"><div class="user-name">${safeName}</div><div class="user-meta">@${safeUser} · ${safeRole}</div></div>
          <span class="user-status ${u.active===false?'off':''}">${u.active===false?'Inactivo':'Activo'}</span>
          <div class="user-actions"><button class="btn btn-secondary btnEditUser" data-user="${safeUser}" type="button">Editar</button><button class="btn btn-danger-outline btnToggleUser" data-user="${safeUser}" type="button">${u.active===false?'Activar':'Desactivar'}</button></div>
        </div>`;
      }).join('');
      box.querySelectorAll('.btnEditUser').forEach(b=>b.addEventListener('click',()=>openUserModal(b.dataset.user)));
      box.querySelectorAll('.btnToggleUser').forEach(b=>b.addEventListener('click',()=>toggleUser(b.dataset.user)));
    }
    let editingUser=null;
    function openUserModal(username=null){
      editingUser=username; const u=username?USERS[username]:null;
      document.getElementById('modalUsuarioTitle').textContent=username?'Editar usuario':'Nuevo usuario';
      document.getElementById('u_nombre').value=u?.name||'';
      document.getElementById('u_usuario').value=username||'';
      document.getElementById('u_usuario').disabled=!!username;
      document.getElementById('u_password').value='';
      document.getElementById('u_password').placeholder=username?'Dejar vacío para conservarla':'Contraseña';
      document.getElementById('u_rol').value=u?.role||'Técnico';
      document.getElementById('u_estado').value=u?.active===false?'inactivo':'activo';
      document.getElementById('modalUsuario').classList.add('show');
    }
    function closeUserModal(){document.getElementById('modalUsuario').classList.remove('show');editingUser=null;}
    function toggleUser(username){
      if(!USERS[username]) return;
      if(username==='admin' && USERS[username].active!==false){alert('El administrador principal no puede desactivarse en esta versión.');return;}
      const nextActive=USERS[username].active===false;
      if(!confirm(nextActive?'¿Activar este usuario?':'¿Desactivar este usuario? No podrá iniciar sesión.')) return;
      const previous=USERS[username].active;
      USERS[username].active=nextActive;
      if(!saveUsers()){USERS[username].active=previous;return;}
      renderUsuarios();
    }
    function saveUserForm(){
      const name=document.getElementById('u_nombre').value.trim();
      const username=document.getElementById('u_usuario').value.trim().toLowerCase();
      const password=document.getElementById('u_password').value;
      const role=document.getElementById('u_rol').value;
      const active=document.getElementById('u_estado').value==='activo';
      if(!name||!username){alert('Completa nombre y usuario.');return;}
      if(!/^[a-z0-9._-]{3,30}$/.test(username)){alert('El usuario debe tener entre 3 y 30 caracteres: letras minúsculas, números, punto, guion o guion bajo.');return;}
      if(!editingUser && USERS[username]){alert('Ese usuario ya existe.');return;}
      if(!editingUser && password.length<8){alert('La contraseña debe tener al menos 8 caracteres.');return;}
      if(editingUser && password && password.length<8){alert('La contraseña debe tener al menos 8 caracteres.');return;}
      if(editingUser==='admin' && !active){alert('No puedes desactivar el administrador principal.');return;}
      if(editingUser==='admin' && role!=='Administrador'){alert('El administrador principal debe conservar su rol.');return;}
      const oldUser=editingUser?{...USERS[editingUser]}:null;
      if(editingUser){
        USERS[editingUser]={...USERS[editingUser],name,role,active};
        if(password) USERS[editingUser].password=password;
      }else USERS[username]={name,password,role,active};
      if(!saveUsers()){
        if(editingUser) USERS[editingUser]=oldUser;
        else delete USERS[username];
        return;
      }
      renderUsuarios(); closeUserModal();
      const current=(()=>{try{return JSON.parse(bioSessionStore.getItem(SESSION_KEY)||'null')}catch(e){return null}})();
      if(current && current.user===username){
        current.name=name;current.role=role;
        bioSessionStore.setItem(SESSION_KEY,JSON.stringify(current));
        updateAccountUI(current);
      }
    }
    window.renderUsuarios=renderUsuarios;
    window.openUserModal=openUserModal;
    window.closeUserModal=closeUserModal;
    window.saveUserForm=saveUserForm;
    function unlock(user){
      const termsKey='atlas:terms:r16.6:'+encodeURIComponent(user);
      let accepted=false;
      try{const prior=JSON.parse(localStorage.getItem(termsKey)||'null');accepted=prior?.user===user&&prior?.version==='R16.6-borrador-1'&&Boolean(prior.acceptedAt);}catch(e){}
      if(!accepted){
        const terms='ATLAS — BIO-MIND ERP | Condiciones de uso (borrador de prueba R16.6)\n\nNicolás Barajas es reconocido como desarrollador de ATLAS. Este reconocimiento no determina titularidad exclusiva ni modifica derechos de terceros. El acceso es personal y autorizado. La información de clientes y equipos debe tratarse de forma confidencial. Los documentos y datos técnicos requieren verificación por personal competente antes de su emisión.\n\n¿Aceptas estas condiciones para continuar?';
        bioSessionStore.removeItem(SESSION_KEY);
        if(loginScreen.querySelector('#atlasTerms'))return;
        const dialog=document.createElement('dialog');
        dialog.id='atlasTerms';
        dialog.setAttribute('aria-labelledby','atlasTermsTitle');
        dialog.style.cssText='margin:auto;padding:0;width:min(92vw,450px);max-height:90dvh;border:0;border-radius:18px;background:white;color:#15314a;text-align:left';
        dialog.innerHTML=`<div style="display:flex;flex-direction:column;max-height:88dvh;padding:20px;gap:14px;box-sizing:border-box">
          <h2 id="atlasTermsTitle" style="margin:0;font-size:21px">Condiciones de uso</h2>
          <div tabindex="0" style="overflow:auto;white-space:pre-line;font:16px/1.5 system-ui;overscroll-behavior:contain"></div>
          <button type="button" style="flex:none;background:#065d75;color:white;border:0;border-radius:10px;min-height:48px;font:bold 16px system-ui">Aceptar y entrar</button>
          <button type="button" style="flex:none;background:#edf4f8;color:#15314a;border:0;border-radius:10px;min-height:44px;font:16px system-ui">Volver al inicio de sesión</button></div>`;
        dialog.querySelector('[tabindex]').textContent=terms;
        const [accept,back]=dialog.querySelectorAll('button');
        const close=()=>{dialog.close();dialog.remove()};
        const decline=()=>{close();passInput.value='';passInput.focus()};
        back.onclick=decline;
        dialog.oncancel=e=>{e.preventDefault();decline()};
        accept.onclick=()=>{
          try{
            const record=JSON.stringify({user,version:'R16.6-borrador-1',acceptedAt:new Date().toISOString()});
            localStorage.setItem(termsKey,record);
            if(localStorage.getItem(termsKey)!==record)throw Error('storage');
          }catch(e){close();error.textContent='No se pudo guardar la aceptación. Habilita el almacenamiento local y vuelve a entrar.';return}
          close();
          startSession(user);
        };
        loginScreen.appendChild(dialog);
        dialog.showModal();
        return;
      }
      startSession(user);
    }
    function startSession(user){
      const session={user,role:USERS[user].role,name:USERS[user].name,at:Date.now()};
      bioSessionStore.setItem(SESSION_KEY,JSON.stringify(session));
      document.body.classList.remove('login-locked');
      window.dispatchEvent(new Event('session174'));
      loginScreen.classList.add('hidden');
      if(typeof updateAccountUI==='function') updateAccountUI(session);
      const usersTab=document.getElementById('tabUsuarios');
      if(usersTab) usersTab.style.display=session.role==='Administrador'?'':'none';
      if(session.role!=='Administrador' && document.getElementById('view-usuarios')?.classList.contains('active')){
        document.querySelector('.tab[data-view="reportes"]')?.click();
      }
    }
    function checkSession(){
      try{
        refreshUsers();
        const session=JSON.parse(bioSessionStore.getItem(SESSION_KEY)||'null');
        if(session && session.user && USERS[session.user] && USERS[session.user].active!==false){ unlock(session.user); return; }
        bioSessionStore.removeItem(SESSION_KEY);
      }catch(e){ try{bioSessionStore.removeItem(SESSION_KEY)}catch(_e){} }
    }
    form.addEventListener('submit',function(e){
      e.preventDefault();
      refreshUsers();
      const user=userInput.value.trim().toLowerCase();
      const pass=passInput.value;
      const restore=document.getElementById('btnRestoreDemo');
      if(USERS[user] && USERS[user].active!==false && USERS[user].password===pass){
        error.textContent='';
        if(restore) restore.hidden=true;
        try{unlock(user)}catch(err){
          console.error('Error al abrir sesión',err);
          error.textContent='No se pudo iniciar la sesión. Reabre el archivo con Chrome o Edge.';
        }
      }else{
        error.textContent=(USERS[user]?.active===false)?'Este usuario está desactivado.':'Usuario o contraseña incorrectos.';
        if(restore) restore.hidden=!(user==='admin' || user==='');
        passInput.value='';
        passInput.focus();
      }
    });
    document.getElementById('btnRestoreDemo')?.addEventListener('click',function(){
      if(!confirm('¿Restablecer únicamente el acceso del administrador de demostración a admin / admin123? No se borrarán clientes ni reportes.')) return;
      refreshUsers();
      const previous=USERS.admin?{...USERS.admin}:null;
      USERS.admin={name:previous?.name||'Administrador principal', password:'admin123',role:'Administrador',active:true};
      // Persist only the demo account; other users, clients and reports remain untouched.
      try{localStorage.setItem(USERS_KEY,JSON.stringify(USERS))}
      catch(err){console.warn('Usuarios temporales por bloqueo de almacenamiento',err)}
      error.textContent='Acceso de demostración restablecido. Ingresa admin / admin123.';
      userInput.value='admin'; passInput.value='admin123'; this.hidden=true;
    });
    document.getElementById('btnTogglePassword').addEventListener('click', function(){
      const visible=passInput.type==='password';
      passInput.type=visible?'text':'password';
      this.textContent=visible?'Ocultar contraseña':'Mostrar contraseña';
      this.setAttribute('aria-pressed',String(visible));
      this.setAttribute('aria-label',this.textContent);
    });
    checkSession();
  })();

  const btnLogout=document.getElementById('btnLogout');
  const modalLogout=document.getElementById('modalLogout');
  const btnCancelarLogout=document.getElementById('btnCancelarLogout');
  const btnConfirmarLogout=document.getElementById('btnConfirmarLogout');
  function updateAccountUI(session){
    if(!session) return;
    const name=document.getElementById('accountName');
    const role=document.getElementById('accountRole');
    const avatar=document.getElementById('accountAvatar');
    if(name) name.textContent=session.name || session.user || 'Usuario';
    if(role) role.textContent=session.role || 'Sesión activa';
    if(avatar) avatar.textContent=(session.user || 'U').charAt(0).toUpperCase();
  }
  try{ updateAccountUI(JSON.parse(bioSessionStore.getItem(SESSION_KEY)||'null')); }catch(e){}
  if(btnLogout) btnLogout.addEventListener('click',()=>{ modalLogout.classList.add('show'); });
  if(btnCancelarLogout) btnCancelarLogout.addEventListener('click',()=>modalLogout.classList.remove('show'));
  let prepareLogout=()=>Promise.resolve();
  async function cerrarSesion(){
    btnConfirmarLogout.disabled=true;
    try {
      const pending=prepareLogout();
      bioSessionStore.removeItem(SESSION_KEY);
      document.body.classList.add('login-locked');
      await Promise.race([pending,new Promise(resolve=>setTimeout(resolve,4000))]);
    } finally {
      bioSessionStore.removeItem(SESSION_KEY);
      location.replace(location.pathname);
    }
  }
  window.addEventListener('pageshow',event=>{
    if(event.persisted&&!bioSessionStore.getItem(SESSION_KEY))location.replace(location.pathname);
  });
  if(btnConfirmarLogout) btnConfirmarLogout.addEventListener('click',function(e){ e.preventDefault(); cerrarSesion(); });

(function(){
  const state = { clients: [], reports: [], selectedClientId: null, currentDetailId: null, pendingPhotos: [], editingClientId: null, editingReport: null };

  function toast(msg){
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(()=>t.classList.remove('show'), 2200);
  }

  function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,10); }
  function getLocalToday(){
    const d=new Date();
    return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
  }

  // ---------- photo handling ----------
  async function compressImage(file,maxWidth,quality){
    if(!file||!file.size)throw new Error('Archivo vacío');
    const heic=/\.(heic|heif)$/i.test(file.name||'')||/hei[cf]/i.test(file.type||'');
    const decode=async(blob)=>{
      const url=URL.createObjectURL(blob),img=new Image();
      try{
        await new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>reject(new Error('Tiempo agotado al abrir la foto')),15000);
          img.onload=()=>{clearTimeout(timer);resolve();};
          img.onerror=()=>{clearTimeout(timer);reject(new Error('Formato de imagen no compatible'));};
          img.src=url;
        });
        let w=img.naturalWidth,h=img.naturalHeight;
        if(!w||!h)throw Error('Imagen vacía');
        const factor=Math.min(1,maxWidth/Math.max(w,h));w=Math.max(1,Math.round(w*factor));h=Math.max(1,Math.round(h*factor));
        const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
        const ctx=canvas.getContext('2d');if(!ctx)throw Error('Memoria insuficiente para la foto');
        ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(img,0,0,w,h);
        const result=canvas.toDataURL('image/jpeg',quality);canvas.width=1;canvas.height=1;
        if(!result.startsWith('data:image/jpeg'))throw Error('Imagen vacía');
        return result;
      }finally{URL.revokeObjectURL(url);}
    };
    try{return await decode(file);}catch(e){
      try{const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file);});const blob=await (await fetch(data)).blob();return await decode(blob);}catch(second){
        if(heic||!file.type){try{await atlasLoadScript('https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js',()=>typeof window.heic2any==='function');const converted=await window.heic2any({blob:file,toType:'image/jpeg',quality:.8});return await decode(Array.isArray(converted)?converted[0]:converted);}catch(err){throw Error('No se pudo convertir la imagen HEIC: '+(err.message||err));}}
        throw e;
      }
    }
  }

  function renderPhotoGrid(){
    const grid = document.getElementById('photoGrid');
    const thumbs = state.pendingPhotos.map((dataUrl, idx)=>`
      <div class="photo-thumb">
        <img src="${dataUrl}" data-idx="${idx}">
        <button type="button" class="remove" data-remove="${idx}">✕</button>
      </div>
    `).join('');
    grid.innerHTML=thumbs;
    const status=document.getElementById('atlasPhotoStatus');
    if(status)status.textContent=state.pendingPhotos.length+' fotografía(s) adjunta(s)';
    grid.querySelectorAll('img[data-idx]').forEach(img=>{
      img.addEventListener('click', ()=>openLightbox(img.src));
    });
    grid.querySelectorAll('[data-remove]').forEach(btn=>{
      btn.addEventListener('click', (ev)=>{
        ev.stopPropagation();
        state.pendingPhotos.splice(Number(btn.dataset.remove), 1);
        renderPhotoGrid();
      });
    });
  }

  function atlasLoadScript(url,ready){
    if(ready())return Promise.resolve();
    return new Promise((resolve,reject)=>{const script=document.createElement('script');const timer=setTimeout(()=>{script.remove();reject(Error('No se pudo cargar la biblioteca'));},30000);script.src=url;script.onload=()=>{clearTimeout(timer);ready()?resolve():reject(Error('Biblioteca no disponible'));};script.onerror=()=>{clearTimeout(timer);reject(Error('Error de conexión al cargar biblioteca'));};document.head.append(script);});
  }
  let photosProcessing=false;
  const photoInputs=['f_fotoInput','f_cameraInput'].map(id=>document.getElementById(id));
  for(const input of photoInputs)input.addEventListener('change',async ev=>{
    const files=Array.from(ev.target.files||[]);
    if(!files.length||photosProcessing)return;
    const note=document.getElementById('photoCompressing'),status=document.getElementById('atlasPhotoStatus'),save=document.getElementById('btnGuardarReporte');
    const errors=[];let added=0;photosProcessing=true;save.disabled=true;photoInputs.forEach(i=>i.disabled=true);note.style.display='block';
    try{
      for(let n=0;n<files.length;n++){
        note.textContent='Procesando foto '+(n+1)+' de '+files.length+'…';
        try{const data=await compressImage(files[n],1280,.72);state.pendingPhotos.push(data);added++;renderPhotoGrid();}
        catch(err){errors.push((files[n].name||'Foto')+': '+err.message);}
      }
    }finally{
      photosProcessing=false;save.disabled=false;photoInputs.forEach(i=>{i.disabled=false;i.value='';});note.style.display='none';renderPhotoGrid();
      status.textContent=state.pendingPhotos.length+' fotografía(s) adjunta(s). '+(errors.length?errors.join(' / '):added+' agregada(s) correctamente.');
      if(errors.length)toast('Algunas fotografías no se pudieron agregar. Revisa el mensaje debajo de Galería.');
    }
  });

  function openLightbox(src){
    document.getElementById('lightboxImg').src = src;
    document.getElementById('lightbox').classList.add('show');
  }
  document.getElementById('lightboxClose').addEventListener('click', ()=>{
    document.getElementById('lightbox').classList.remove('show');
  });
  document.getElementById('lightbox').addEventListener('click', (e)=>{
    if(e.target.id === 'lightbox') document.getElementById('lightbox').classList.remove('show');
  });

  // ---------- tipo de mantenimiento ----------
  document.querySelectorAll('#tipoMantenimientoGroup input[name="tipoMant"]').forEach(radio=>{
    radio.addEventListener('change', ()=>{
      document.querySelectorAll('#tipoMantenimientoGroup .radio-option').forEach(opt=>opt.classList.remove('checked'));
      radio.closest('.radio-option').classList.add('checked');
    });
  });
  function atlasServiceLabel(type){return ({preventivo:'Preventivo',correctivo:'Correctivo',instalacion:'Instalación',diagnostico:'Diagnóstico'})[type]||'Sin tipo registrado';}
  function getTipoMantenimiento(){
    const checked = document.querySelector('#tipoMantenimientoGroup input[name="tipoMant"]:checked');
    return checked ? checked.value : 'correctivo';
  }
  function setTipoMantenimiento(val){
    document.querySelectorAll('#tipoMantenimientoGroup input[name="tipoMant"]').forEach(r=>{
      r.checked = (r.value === val);
      r.closest('.radio-option').classList.toggle('checked', r.checked);
    });
  }

  // ---------- repuestos rows ----------
  function addRepuestoRow(codigo, repuesto, cantidad){
    const tbody = document.getElementById('repuestosBody');
    const row = document.createElement('tr');
    row.innerHTML = `
      <td><input type="text" class="rep-codigo" value="${codigo?escapeHtml(codigo):''}"></td>
      <td><input type="text" class="rep-nombre" value="${repuesto?escapeHtml(repuesto):''}"></td>
      <td class="qty"><input type="text" class="rep-cant" value="${cantidad?escapeHtml(cantidad):''}"></td>
      <td class="rm"><button type="button" class="rm-btn">✕</button></td>
    `;
    row.querySelector('.rm-btn').addEventListener('click', ()=>row.remove());
    tbody.appendChild(row);
  }
  document.getElementById('btnAddRepuesto').addEventListener('click', ()=>addRepuestoRow());
  addRepuestoRow(); // start with one empty row

  function getRepuestos(){
    return Array.from(document.querySelectorAll('#repuestosBody tr')).map(row=>({
      codigo: row.querySelector('.rep-codigo').value.trim(),
      repuesto: row.querySelector('.rep-nombre').value.trim(),
      cantidad: row.querySelector('.rep-cant').value.trim()
    })).filter(r=>r.codigo || r.repuesto || r.cantidad);
  }
  function resetRepuestos(){
    document.getElementById('repuestosBody').innerHTML = '';
    addRepuestoRow();
  }

  // ---------- signature pads ----------
  const signaturePads = {};
  function setupSignaturePad(canvasId){
    const canvas = document.getElementById(canvasId);
    const ctx = canvas.getContext('2d');
    let drawing = false, hasDrawn = false;

    function resize(){
      const rect = canvas.getBoundingClientRect();
      // El formulario puede estar oculto al cargar la página. En ese caso
      // el canvas tendría ancho 0 y no se podría firmar.
      if(rect.width < 2 || rect.height < 2) return;
      const ratio = Math.max(1, window.devicePixelRatio || 1);
      const targetWidth=Math.round(rect.width*ratio), targetHeight=Math.round(rect.height*ratio);
      if(canvas.width===targetWidth && canvas.height===targetHeight) return;
      const snapshot=document.createElement('canvas');
      if(hasDrawn && canvas.width>0 && canvas.height>0){
        snapshot.width=canvas.width;snapshot.height=canvas.height;
        snapshot.getContext('2d').drawImage(canvas,0,0);
      }
      canvas.width=targetWidth;canvas.height=targetHeight;
      if(ctx.resetTransform) ctx.resetTransform();
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#1B2A23';
      if(snapshot.width) ctx.drawImage(snapshot,0,0,rect.width,rect.height);
    }

    function pos(ev){
      const rect = canvas.getBoundingClientRect();
      return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
    }
    function start(ev){
      ev.preventDefault();
      drawing = true;
      hasDrawn = true;
      try{ canvas.setPointerCapture(ev.pointerId); }catch(e){}
      const p = pos(ev);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x+0.1,p.y+0.1);
      ctx.stroke();
    }
    function move(ev){
      if(!drawing) return;
      ev.preventDefault();
      const p = pos(ev);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    function end(ev){
      if(!drawing) return;
      drawing = false;
      try{ canvas.releasePointerCapture(ev.pointerId); }catch(e){}
    }

    canvas.addEventListener('pointerdown', start);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('pointerleave', ev=>{ if(drawing) move(ev); });

    signaturePads[canvasId] = {
      resize,
      clear(){
        const rect = canvas.getBoundingClientRect();
        ctx.clearRect(0, 0, rect.width, rect.height);
        hasDrawn = false;
      },
      async restore(data){this.clear();if(!data)return;resize();const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=data;});const rect=canvas.getBoundingClientRect();ctx.drawImage(img,0,0,rect.width,rect.height);hasDrawn=true;},
      isEmpty(){ return !hasDrawn; },
      toDataUrl(){ return hasDrawn ? canvas.toDataURL('image/png') : null; }
    };

    resize();
  }
  setupSignaturePad('sigTecnico');
  setupSignaturePad('sigCliente');
  document.querySelectorAll('.sig-clear-btn').forEach(btn=>{
    btn.addEventListener('click', ()=>signaturePads[btn.dataset.clear].clear());
  });
  window.addEventListener('resize', ()=>{
    // Solo ajusta el canvas cuando su vista está visible.
    Object.values(signaturePads).forEach(pad=>pad.resize());
  });

  // ---------- storage helpers ----------
  // Funciona tanto dentro de la plataforma como abriendo este HTML directamente.
  function hasPlatformStorage(){
    return !!(window.storage && typeof window.storage.set === 'function' &&
      typeof window.storage.get === 'function' && typeof window.storage.list === 'function');
  }
  function atlasActor(){
    try{const u=JSON.parse(bioSessionStore.getItem(SESSION_KEY)||'null');return u?.user?{user:u.user,name:u.name||u.user,role:u.role||''}:null;}catch(e){return null;}
  }
  function atlasAuditStamp(value,previous,actor,at=Date.now()){
    if(!actor)return value;
    const before=previous?.audit||{};
    const action=previous?'Actualización':'Creación';
    value.audit={createdBy:previous?before.createdBy||null:actor,createdAt:previous?before.createdAt||null:at,modifiedBy:previous?actor:null,modifiedAt:previous?at:null,events:[...(Array.isArray(before.events)?before.events:[]),{action,actor,at}]};
    return value;
  }
  function atlasOrderFooter(r){
    const actor=r.audit?.createdBy?.name;
    const raw=r.audit?.createdAt;
    const d=raw==null?null:new Date(raw);
    const valid=d&&!Number.isNaN(d.getTime());
    const date=valid?new Intl.DateTimeFormat('es-CO',{timeZone:'America/Bogota',day:'2-digit',month:'2-digit',year:'numeric'}).format(d):'Fecha no registrada';
    const time=valid?new Intl.DateTimeFormat('es-CO',{timeZone:'America/Bogota',hour:'2-digit',minute:'2-digit',hour12:true}).format(d):'Hora no registrada';
    const label=atlasServiceLabel(r.tipoMantenimiento);
    return `<div class="atlas-order-footer" style="box-sizing:border-box;margin-top:2mm;border:1px solid #a0adb7;font-family:Arial,Helvetica,sans-serif;color:#21465e;break-inside:avoid;page-break-inside:avoid;overflow-wrap:anywhere;flex-shrink:0">
      <div style="background:#e7eef3;border-bottom:1px solid #a0adb7;text-align:center;font-size:11px;font-weight:bold;padding:1.5mm">CONTROL DE LA ORDEN DE SERVICIO</div>
      <div style="padding:1.5mm 2mm;font-size:10px;line-height:1.4">Orden de servicio creada por:<div style="font-size:14px;font-weight:bold;color:#21465e">${escapeHtml(actor||'Sin autor registrado')}</div></div>
      <table style="width:100%;table-layout:fixed;border-collapse:collapse;margin:0!important"><tr><td style="width:50%;font-size:10px!important;padding:1.2mm 2mm!important"><strong>Fecha de creación</strong><br>${escapeHtml(date)}</td><td style="width:50%;font-size:10px!important;padding:1.2mm 2mm!important"><strong>Hora de creación</strong><br>${escapeHtml(time)}</td></tr><tr><td style="font-size:10px!important;padding:1.2mm 2mm!important"><strong>N.º de orden</strong><br>${escapeHtml(r.numero||'—')}</td><td style="font-size:10px!important;padding:1.2mm 2mm!important"><strong>Tipo de servicio</strong><br>${escapeHtml(label)}</td></tr></table>
      <div style="font-size:8.5px;text-align:center;padding:1.2mm;line-height:1.25">MB EQUIPOS BIOMÉDICOS S.A.S. · Documento generado mediante ATLAS — BIO-MIND ERP</div>
    </div>`;
  }
  function atlasAuditName(r){return r.audit?.createdBy?.name||'Sin autor registrado';}
  function atlasAuditDate(v){return v?new Date(v).toLocaleString('es-CO'):'—';}
  window.atlasAuditStamp=atlasAuditStamp;
  async function storeSet(key, value){
    if(key.startsWith('client:')&&!managers())return false;
    if(key.startsWith('report:') && value && typeof value==='object'){
      const previous=await storeGet(key);atlasAuditStamp(value,previous,atlasActor());
    }
    const serialized = JSON.stringify(value);
    try{
      if(hasPlatformStorage()){
        const res = await window.storage.set(key, serialized, true);
        if(res) return true;
      }
    }catch(e){ console.warn('Platform storage failed, using localStorage', e); }
    try{
      localStorage.setItem('biomind:'+key, serialized);
      return localStorage.getItem('biomind:'+key) === serialized;
    }catch(e){ console.error('localStorage.set failed', key, e); return false; }
  }
  async function storeGet(key){
    try{
      if(hasPlatformStorage()){
        const res = await window.storage.get(key, true);
        if(res && res.value != null) return JSON.parse(res.value);
      }
    }catch(e){ console.warn('Platform storage get failed, using localStorage', e); }
    try{
      const raw = localStorage.getItem('biomind:'+key);
      return raw == null ? null : JSON.parse(raw);
    }catch(e){ return null; }
  }
  async function storeDelete(key){
    let ok=false;
    try{
      if(hasPlatformStorage() && typeof window.storage.delete === 'function'){
        await window.storage.delete(key,true);
        ok=true;
      }
    }catch(e){console.warn('No se borró del almacenamiento de plataforma',e);}
    try{
      localStorage.removeItem('biomind:'+key);
      ok=true;
    }catch(e){console.warn('No se borró del almacenamiento local',e);}
    return ok;
  }
  async function storeList(prefix){
    try{
      if(hasPlatformStorage()){
        const res = await window.storage.list(prefix, true);
        if(res && Array.isArray(res.keys)) return res.keys;
      }
    }catch(e){ console.warn('Platform storage list failed, using localStorage', e); }
    try{
      const p = 'biomind:'+prefix, keys = [];
      for(let i=0; i<localStorage.length; i++){
        const k = localStorage.key(i);
        if(k && k.startsWith(p)) keys.push(k.slice('biomind:'.length));
      }
      return keys;
    }catch(e){ return []; }
  }

  // Fotos: IndexedDB evita el límite pequeño de localStorage y conserva las
  // imágenes incluso cuando el reporte tiene varias fotos pesadas.
  const PHOTO_DB='biomindPhotosDB', PHOTO_STORE='photos';
  function photoDb(){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open(PHOTO_DB,1);
      req.onupgradeneeded=()=>{ if(!req.result.objectStoreNames.contains(PHOTO_STORE)) req.result.createObjectStore(PHOTO_STORE); };
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
  }
  async function photoSet(key,value){
    try{ const db=await photoDb(); return await new Promise((resolve,reject)=>{ const tx=db.transaction(PHOTO_STORE,'readwrite'); tx.objectStore(PHOTO_STORE).put(value,key); tx.oncomplete=()=>{db.close();resolve(true)}; tx.onerror=()=>{db.close();reject(tx.error)}; }); }
    catch(e){ console.warn('IndexedDB photo save failed',e); return false; }
  }
  async function photoGet(key){
    try{ const db=await photoDb(); return await new Promise((resolve,reject)=>{ const tx=db.transaction(PHOTO_STORE,'readonly'); const req=tx.objectStore(PHOTO_STORE).get(key); req.onsuccess=()=>{db.close();resolve(req.result||null)}; req.onerror=()=>{db.close();reject(req.error)}; }); }
    catch(e){ return null; }
  }
  async function photoKeys(prefix){
    try{ const db=await photoDb(); return await new Promise((resolve,reject)=>{ const tx=db.transaction(PHOTO_STORE,'readonly'); const req=tx.objectStore(PHOTO_STORE).getAllKeys(); req.onsuccess=()=>{db.close();resolve(req.result.filter(k=>String(k).startsWith(prefix)))}; req.onerror=()=>{db.close();reject(req.error)}; }); }
    catch(e){ return []; }
  }
  async function photoDelete(key){
    try{ const db=await photoDb(); return await new Promise((resolve,reject)=>{ const tx=db.transaction(PHOTO_STORE,'readwrite'); tx.objectStore(PHOTO_STORE).delete(key); tx.oncomplete=()=>{db.close();resolve(true)}; tx.onerror=()=>{db.close();reject(tx.error)}; }); }
    catch(e){ console.warn('IndexedDB photo delete failed',e); return false; }
  }

  // ---------- tabs ----------
  document.querySelectorAll('.tab').forEach(tab=>{
    tab.addEventListener('click', ()=>{
      document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
      document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById('view-'+tab.dataset.view).classList.add('active');
      if(tab.dataset.view === 'inicio')window.scrollTo(0,0);
      if(tab.dataset.view === 'nuevo'){
        if(!document.getElementById('f_fecha').value) document.getElementById('f_fecha').value=getLocalToday();
        renderClientPicker();
        requestAnimationFrame(()=>Object.values(signaturePads).forEach(pad=>pad.resize()));
      }
    });
  });

  const tabUsuarios=document.getElementById('tabUsuarios');
  const sessionForUsers=(()=>{try{return JSON.parse(bioSessionStore.getItem(SESSION_KEY)||'null')}catch(e){return null}})();
  if(sessionForUsers?.role!=='Administrador' && tabUsuarios) tabUsuarios.style.display='none';
  if(tabUsuarios) tabUsuarios.addEventListener('click',()=>{
    const current=(()=>{try{return JSON.parse(bioSessionStore.getItem(SESSION_KEY)||'null');}catch(e){return null;}})();
    if(current?.role==='Administrador') renderUsuarios();
  });
  document.getElementById('btnNuevoUsuario')?.addEventListener('click',()=>openUserModal());
  document.getElementById('btnCancelarUsuario')?.addEventListener('click',closeUserModal);
  document.getElementById('btnGuardarUsuario')?.addEventListener('click',saveUserForm);
  document.getElementById('modalUsuario')?.addEventListener('click',e=>{if(e.target.id==='modalUsuario')closeUserModal();});

  document.getElementById('reportSearch')?.addEventListener('input',renderReportesList);
  document.getElementById('reportFilter')?.addEventListener('change',renderReportesList);
  document.getElementById('clientSearch')?.addEventListener('input',renderClientPicker);
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'){document.querySelectorAll('.modal-overlay.show').forEach(m=>m.classList.remove('show')); document.getElementById('lightbox').classList.remove('show');} });
  document.querySelectorAll('.modal-overlay').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('show');}));

  // ---------- load data ----------
  async function loadClients(){
    const keys = await storeList('client:');
    const clients = [];
    for(const k of keys){
      const v = await storeGet(k);
      if(v) clients.push(v);
    }
    clients.sort((a,b)=> (a.nombre||'').localeCompare(b.nombre||''));
    state.clients = clients;
    document.getElementById('loadingNoteClientes').style.display = 'none';
    renderClientesList();
    renderClientPicker();
  }

  async function loadReports(){
    const keys = await storeList('report:');
    const reports = [];
    for(const k of keys){
      const v = await storeGet(k);
      if(v) reports.push(v);
    }
    reports.sort((a,b)=> (b.createdAt||0) - (a.createdAt||0));
    state.reports = reports;
    document.getElementById('loadingNote').style.display = 'none';
    renderReportesList();
  }

  // Numeración por iniciales, año y consecutivo por cliente (según prefijo).
  // El consecutivo se conserva aunque se borre un reporte.
  function initialsForClient(name){
    const words=String(name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
      .toUpperCase().match(/[A-Z0-9]+/g)||[];
    const base=words.filter((w,i)=>!(i>0 && ['S','A','SAS','SA','LTDA','SASBIC','EU','SUCURSAL'].includes(w)));
    const sig=base.slice(0,5).map(w=>w[0]).join('');
    return sig||'CLI';
  }
  function reportPrefix(client, date){
    if(!client||!/^\d{4}-\d{2}-\d{2}$/.test(date||'')) return '';
    return initialsForClient(client.nombre)+'-'+date.slice(0,4)+'-';
  }
  async function nextReportNumber(client, date){
    const prefix=reportPrefix(client,date);
    if(!prefix) return '';
    const counter=Number(await storeGet('consecutivo:'+prefix))||0;
    const previous=state.reports.reduce((max,r)=>{
      const num=String(r.numero||'');
      const match=num.startsWith(prefix) ? /^\d+$/.test(num.slice(prefix.length)) : false;
      return match ? Math.max(max,Number(num.slice(prefix.length))) : max;
    },0);
    return prefix+String(Math.max(counter,previous)+1).padStart(4,'0');
  }
  let numeroPreviewVersion=0;
  async function refreshReportNumberPreview(){
    if(state.editingReport){document.getElementById('f_numero').value=state.editingReport.numero;return;}
    const version=++numeroPreviewVersion;
    const client=state.clients.find(c=>c.id===state.selectedClientId);
    const date=document.getElementById('f_fecha').value;
    const number=await nextReportNumber(client,date);
    if(version===numeroPreviewVersion) document.getElementById('f_numero').value=number;
  }
  document.getElementById('f_fecha').addEventListener('change',refreshReportNumberPreview);

  // ---------- render: clients ----------
  function renderClientesList(){
    const wrap = document.getElementById('clientesList');
    if(state.clients.length === 0){
      wrap.innerHTML = `<div class="empty"><div class="glyph">🗂️</div><p>Todavía no hay clientes.</p><p>Crea el primero para empezar a levantar reportes.</p></div>`;
      return;
    }
    wrap.innerHTML = state.clients.map(c=>`
      <div class="card">
        <div class="top">
          <div>
            <div class="name">${escapeHtml(c.nombre)}</div>
            <div class="meta">${escapeHtml(c.ciudad||'—')} · NIT ${escapeHtml(c.nit||'—')}</div>
            <div class="meta">${escapeHtml(c.direccion||'')}</div>
            <div class="meta">${escapeHtml(c.contacto||'')} ${c.telefono? '· '+escapeHtml(c.telefono):''}</div>
          </div>
          <button class="btn btn-primary" type="button" data-open-client="${c.id}" style="width:auto;padding:8px 12px;font-size:12.5px;">Abrir ficha</button>
          <button class="btn btn-secondary" data-edit-client="${c.id}" style="width:auto; padding:8px 12px; font-size:12.5px;">Editar</button>
        </div>
      </div>
    `).join('');
    wrap.querySelectorAll('[data-open-client]').forEach(btn=>btn.addEventListener('click',()=>bmOpenClient(btn.dataset.openClient)));
    wrap.querySelectorAll('[data-edit-client]').forEach(btn=>{
      btn.addEventListener('click', ()=>openClienteModal(btn.dataset.editClient));
    });
  }

  function renderClientPicker(){
    const wrap = document.getElementById('clientPicker');
    const sel=document.getElementById('selectedClient');
    const selected=state.clients.find(c=>c.id===state.selectedClientId);
    bmRefreshNewServiceEquipment();
    refreshReportNumberPreview();
    if(sel){
      sel.textContent=selected?'✓ '+selected.nombre+(selected.ciudad?' · '+selected.ciudad:''):'';
      sel.style.display=selected?'block':'none';
    }
    const q=(document.getElementById('clientSearch')?.value||'').trim().toLowerCase();
    const clients=state.clients.filter(c=>!q || [c.nombre,c.nit,c.ciudad,c.contacto].join(' ').toLowerCase().includes(q));
    if(state.clients.length===0){ wrap.innerHTML=`<span style="font-size:13px;color:var(--ink-soft);">Aún no hay clientes creados.</span>`; return; }
    if(clients.length===0){ wrap.innerHTML=`<span style="font-size:13px;color:var(--ink-soft);">No se encontró el cliente.</span>`; return; }
    wrap.innerHTML=clients.map(c=>`<div class="client-chip ${state.selectedClientId===c.id?'selected':''}" data-id="${c.id}">${escapeHtml(c.nombre)}</div>`).join('');
    wrap.querySelectorAll('.client-chip').forEach(chip=>chip.addEventListener('click',()=>{
      state.selectedClientId=chip.dataset.id; renderClientPicker();
      const c=state.clients.find(x=>x.id===state.selectedClientId);
      const sel=document.getElementById('selectedClient');
      if(sel&&c){sel.textContent='✓ '+c.nombre+(c.ciudad?' · '+c.ciudad:'');sel.style.display='block';}
    }));
  }

  // ---------- render: reports ----------
  function renderReportesList(){
    const wrap = document.getElementById('reportesList');
    const q = (document.getElementById('reportSearch')?.value || '').trim().toLowerCase();
    const filter = document.getElementById('reportFilter')?.value || 'todos';
    let list = state.reports.filter(r=>{
      const hay = [getClientName(r),r.nombreEquipo,r.marca,r.modelo,r.serie,r.numero,r.sede].join(' ').toLowerCase();
      const matchesQ = !q || hay.includes(q);
      const matchesF = filter==='todos' || filter===r.tipoMantenimiento || filter===r.estado;
      return matchesQ && matchesF;
    });
    if(state.reports.length===0){
      wrap.innerHTML = `<div class="empty"><div class="glyph">🧾</div><p>Todavía no hay reportes.</p><p>Toca "Nuevo servicio" para crear el primero.</p></div>`;
      updateStats(); return;
    }
    if(list.length===0){
      wrap.innerHTML = `<div class="empty"><div class="glyph">⌕</div><p>No encontramos reportes.</p><p>Prueba otro término o filtro.</p></div>`;
      updateStats(); return;
    }
    wrap.innerHTML = list.map(r=>`
      <div class="card report-card" data-id="${r.id}" style="cursor:pointer;">
        <div class="top"><div>
          <div class="name">${escapeHtml(getClientName(r))}</div>
          <div class="meta">${escapeHtml(r.nombreEquipo||'Equipo sin nombre')} · ${escapeHtml([r.marca,r.modelo].filter(Boolean).join(' '))} ${r.serie? '· Serie '+escapeHtml(r.serie):''}</div>
          <div class="meta">${r.fecha? formatDate(r.fecha):'Sin fecha'} ${r.numero? '· N.º '+escapeHtml(r.numero):''} ${r.photoCount? '· 📷 '+r.photoCount:''}</div>
          <div class="meta">${escapeHtml(atlasServiceLabel(r.tipoMantenimiento))} · Creado por: ${escapeHtml(atlasAuditName(r))}</div>
          ${r.sede? `<div class="meta">📍 ${escapeHtml(r.sede)}</div>`:''}
        </div><span class="tag ${r.estado==='enviado'?'sent':'saved'}">${r.estado==='enviado'?'Enviado':'Guardado'}</span></div>
        <div class="report-actions">
          <button class="mini-btn" data-view-report="${r.id}">Ver detalle</button>
          <button class="mini-btn primary" data-send-report="${r.id}">Generar PDF</button>
        </div>
      </div>`).join('');
    wrap.querySelectorAll('.report-card').forEach(card=>{
      card.addEventListener('click', e=>{ if(e.target.closest('button')) return; openDetalle(card.dataset.id); });
    });
    wrap.querySelectorAll('[data-view-report]').forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();openDetalle(b.dataset.viewReport);}));
    wrap.querySelectorAll('[data-send-report]').forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();state.currentDetailId=b.dataset.sendReport;atlasShareReport();}));
    updateStats();
  }

  function updateStats(){
    const rs=state.reports;
    const set=(id,n)=>{const el=document.getElementById(id);if(el)el.textContent=n;};
    const sent=rs.filter(r=>r.estado==='enviado').length;
    const pending=rs.filter(r=>r.estado!=='enviado').length;
    const today=new Date(), month=today.getFullYear()+'-'+String(today.getMonth()+1).padStart(2,'0');
    const thisMonth=rs.filter(r=>String(r.fecha||'').slice(0,7)===month).length;
    set('statTotal',rs.length);
    set('statCorrectivos',rs.filter(r=>r.tipoMantenimiento==='correctivo').length);
    set('statInstalaciones',rs.filter(r=>r.tipoMantenimiento==='instalacion').length);
    set('statDiagnosticos',rs.filter(r=>r.tipoMantenimiento==='diagnostico').length);
    set('statPreventivos',rs.filter(r=>r.tipoMantenimiento==='preventivo').length);
    set('statEnviados',sent);
    set('bmPendingReports',pending);
    set('bmClientCount',state.clients.length);
    set('bmMonthReports',thisMonth);
    set('bmSentRatio',rs.length?Math.round(sent/rs.length*100)+'%':'0%');
    const recent=document.getElementById('bmRecentReports');
    if(recent){
      const top=[...rs].sort((a,b)=>String(b.fecha||'').localeCompare(String(a.fecha||'')) || (Number(b.createdAt||0)-Number(a.createdAt||0))).slice(0,3);
      recent.innerHTML=top.length?top.map(r=>`<button class="bm-dash-recent-row" type="button" data-bm-recent-id="${escapeHtml(r.id)}"><span class="bm-dash-recent-icon">${r.tipoMantenimiento==='preventivo'?'✓':'✚'}</span><span class="bm-dash-recent-main"><b>${escapeHtml(getClientName(r))}</b><small>${escapeHtml(r.nombreEquipo||'Equipo sin nombre')} · ${r.fecha?formatDate(r.fecha):'Sin fecha'}</small></span><span class="bm-dash-recent-status">${r.estado==='enviado'?'Enviado':'Guardado'}</span></button>`).join(''):'<p class="bm-dash-none">Todavía no hay reportes. Crea tu primer servicio para empezar.</p>';
    }
  }
  document.getElementById('view-reportes')?.addEventListener('click',event=>{
    const go=event.target.closest('[data-bm-go]');
    if(go){document.querySelector(`.tab[data-view="${go.dataset.bmGo}"]`)?.click();return;}
    const recent=event.target.closest('[data-bm-recent-id]');
    if(recent){openDetalle(recent.dataset.bmRecentId);return;}
    if(event.target.closest('#bmShowPending')){
      const filter=document.getElementById('reportFilter');
      if(filter){filter.value='guardado';renderReportesList();}
      document.getElementById('reportesList')?.scrollIntoView({behavior:'smooth',block:'start'});
    }
  });

  function formatDate(iso){
    try{
      const d = new Date(iso+'T00:00:00');
      return d.toLocaleDateString('es-CO', {day:'2-digit', month:'short', year:'numeric'});
    }catch(e){ return iso; }
  }

  function escapeHtml(s){
    if(s===undefined || s===null) return '';
    return String(s).replace(/[&<>"']/g, m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  }

  function getClientForReport(r){
    return state.clients.find(c=>c.id===r.clienteId) || null;
  }
  function getClientName(r){
    const c = getClientForReport(r);
    return c ? c.nombre : (r.clienteNombre || 'Sin cliente');
  }

  // ---------- create client ----------
  const modalCliente = document.getElementById('modalCliente');
  function openClienteModal(clientId){if(!managers())return;
    state.editingClientId = clientId || null;
    const c = clientId ? state.clients.find(x=>x.id===clientId) : null;
    document.getElementById('modalClienteTitle').textContent = c ? 'Editar cliente' : 'Nuevo cliente';
    document.getElementById('btnGuardarCliente').textContent = c ? 'Guardar cambios' : 'Guardar cliente';
    document.getElementById('c_nombre').value = c ? c.nombre||'' : '';
    document.getElementById('c_nit').value = c ? c.nit||'' : '';
    document.getElementById('c_telefono').value = c ? c.telefono||'' : '';
    document.getElementById('c_direccion').value = c ? c.direccion||'' : '';
    document.getElementById('c_ciudad').value = c ? c.ciudad||'' : '';
    document.getElementById('c_contacto').value = c ? c.contacto||'' : '';
    modalCliente.classList.add('show');
    bmRutOnOpen(clientId || null);
  }
  function closeClienteModal(){
    modalCliente.classList.remove('show');
    state.editingClientId = null;
    bmRutOnClose();
    ['c_nombre','c_nit','c_telefono','c_direccion','c_ciudad','c_contacto'].forEach(id=>document.getElementById(id).value='');
  }
  document.getElementById('btnNewClientInline').addEventListener('click', ()=>openClienteModal());
  document.getElementById('btnAbrirNuevoCliente').addEventListener('click', ()=>openClienteModal());
  document.getElementById('btnCancelarCliente').addEventListener('click', closeClienteModal);

  document.getElementById('btnGuardarCliente').addEventListener('click', async ()=>{
    const nombre = document.getElementById('c_nombre').value.trim();
    if(!nombre){ toast('Escribe el nombre del cliente'); return; }
    if(window.bmRutValidateCurrentNit && !window.bmRutValidateCurrentNit())return;
    const isEditing = !!state.editingClientId;
    const existing = isEditing ? state.clients.find(x=>x.id===state.editingClientId) : null;
    const client = {
      id: isEditing ? state.editingClientId : uid(),
      nombre,
      nit: document.getElementById('c_nit').value.trim(),
      telefono: document.getElementById('c_telefono').value.trim(),
      direccion: document.getElementById('c_direccion').value.trim(),
      ciudad: document.getElementById('c_ciudad').value.trim(),
      contacto: document.getElementById('c_contacto').value.trim(),
      createdAt: existing ? existing.createdAt : Date.now(),
      updatedAt: Date.now()
    };
    const btn = document.getElementById('btnGuardarCliente');
    btn.disabled = true; btn.textContent = isEditing ? 'Guardando…' : 'Guardando…';
    const ok = await storeSet('client:'+client.id, client);
    btn.disabled = false; btn.textContent = isEditing ? 'Guardar cambios' : 'Guardar cliente';
    if(ok){
      await bmRutSavePending(client.id);
      closeClienteModal();
      await loadClients();
      if(!isEditing){
        state.selectedClientId = client.id;
        renderClientPicker();
      }
      await loadReports(); // refresh so report cards show the updated client name
      toast(isEditing ? 'Cliente actualizado' : 'Cliente creado');
    }else{
      toast('No se pudo guardar. Intenta de nuevo.');
    }
  });


  // MB · listas tomadas de las hojas originales GT-FO-008 V00 de Sparza.
  // La plantilla ofrece actividades; NUNCA reutiliza los resultados históricos.
  const BM_CHECKLIST_TEMPLATES = [{"sheet":"Autoclave","equipment":"AUTOCLAVE","brand":"MELAG","model":"MELAtronic 23","serial":"","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Revisar el estado del sistema eléctrico y conexiones"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar estado del cable de poder, botones de mando, perilla y etiquetas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Revisar el estado del empaque del equipo y válvulas, realizar cambio si es necesario"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Inspeccionar el estado del sistema de presión y válvula de seguridad"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar estado del manómetro, cambiar si es necesario"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el sistema de cierre de la puerta, lubricar si es necesario"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el Operador"}],"measurements":["Presión fase esterilización:  _BAR___________","Temperatura fase esterilización:  ______Grados celsius______","Duración fase esterilización:  ______Minutos______"],"categoryType":"AUTOCLAVE","referenceSheet":"Autoclave"},{"sheet":"SEP26 · Bomba Succión","equipment":"BOMBA DE SUCCION","brand":"EVOTECH","model":"E-VAC 1HP PREMIUM","serial":"","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Revisar el estado del sistema eléctrico y conexiones"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar estado del cable de poder, botones de mando, perilla y etiquetas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Realizar revisión de motor, lubricar si es necesario."},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Inspeccionar las mangueras y conectores y si es necesario realizar al cambio de las mismas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Realizar revisión de los cojinetes, lubricar si es necesario"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el Operador"}],"measurements":[],"source":"Preventivos septiembre 2026 · Dra. Katherine López Roa","category":"Bomba Succión","categoryType":"BOMBA DE SUCCION","referenceSheet":"SEP26 · Bomba Succión"},{"sheet":"SEP26 · compresor ","equipment":"COMPRESOR","brand":"SCHULZ","model":"CSD 18","serial":"","checks":[{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Inspeccionar uniones y empaques"},{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Inspeccionar estado del cable de poder, botones de mando, perilla, mangueras y etiquetas"},{"section":"E S T R U C T U R A","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"E S T R U C T U R A","action":"REALICE EL PROCEDIMIENTO","text":"Inspeccionar las mangueras y conectores y si es necesario realizar al cambio de las mismas"},{"section":"E S T R U C T U R A","action":"REALICE EL PROCEDIMIENTO","text":"Revisar la faja y limpiar el radiador, poleas y correas. De ser necesario realizar cambio de este."},{"section":"E S T R U C T U R A","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el nivel de aceite y de ser necesario agregar"},{"section":"E S T R U C T U R A","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el drenaje del tanque de presión"},{"section":"E S T R U C T U R A","action":"REALICE EL PROCEDIMIENTO","text":"Verificar presión y filtro de salida de presión, drenar si es necesario"},{"section":"E S T R U C T U R A","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el arranque y frenado del compresor"},{"section":"E S T R U C T U R A","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el Operador"}],"measurements":[],"source":"Preventivos septiembre 2026 · Dra. Katherine López Roa","category":"compresor ","categoryType":"COMPRESOR","referenceSheet":"SEP26 · compresor "},{"sheet":"CONSOLA DE IMPLANTES 1","equipment":"CONSOLA DE IMPLANTES","brand":"BIEN AIR","model":"MEG-ENGINE II","serial":"","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Revisar el estado del sistema eléctrico y conexiones"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar estado del cable de poder, botones de mando, perilla, mangueras y etiquetas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Inspeccionar las mangueras y conectores y si es necesario realizar al cambio de las mismas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento de la pieza de mano, sujeción de la punta y vibración de la misma"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificación de frecuencias de salida del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el Operador"}],"measurements":[],"categoryType":"CONSOLA DE IMPLANTES","referenceSheet":"CONSOLA DE IMPLANTES 1"},{"sheet":"CONTRAANGULO 1","equipment":"CONTRAANGULO","brand":"MEGAGEN","model":"1:1","serial":"","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Revisar el estado del sistema eléctrico y conexiones"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar estado del cable de poder, botones de mando, perilla, mangueras y etiquetas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Inspeccionar las mangueras y conectores y si es necesario realizar al cambio de las mismas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento de la pieza de mano, sujeción de la punta y vibración de la misma"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificación de frecuencias de salida del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el Operador"}],"measurements":[],"categoryType":"CONTRAANGULO","referenceSheet":"CONTRAANGULO 1"},{"sheet":"destiladora","equipment":"DESTILADORA","brand":"CRISTOFOLI","model":"WS-303A","serial":"","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Revisar el estado del sistema eléctrico y conexiones"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar estado del cable de poder, botones de mando, perilla y etiquetas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Revisar el estado del empaque del equipo y válvulas, realizar cambio si es necesario"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Inspeccionar el estado del sistema de presión y válvula de seguridad"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar estado del manómetro, cambiar si es necesario"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el sistema de cierre de la puerta, lubricar si es necesario"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el Operador"}],"measurements":["Presión fase esterilización:  _BAR___________","Temperatura fase esterilización:  ______Grados celsius______","Duración fase esterilización:  ______Minutos______"],"categoryType":"DESTILADORA","referenceSheet":"destiladora"},{"sheet":"SEP26 · dinametro ","equipment":"DINAMETRO","brand":"WEIHENG","model":"PORTABLE","serial":"","checks":[{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Inspeccionar estado de la aguja , visor , excentricidad y repetitividad"},{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Verificar estado y funcionamiento"},{"section":"E S T R U C T U R A","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza integral del equipo"},{"section":"E S T R U C T U R A","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo"}],"measurements":["N/A"],"source":"Preventivos septiembre 2026 · Dra. Katherine López Roa","category":"dinametro ","categoryType":"DINAMETRO","referenceSheet":"SEP26 · dinametro "},{"sheet":"SEP26 · ELECTRO","equipment":"ELECTROBISTURI","brand":"BONART","model":"ART","serial":"","checks":[{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Inspeccionar estado de la aguja , visor , excentricidad y repetitividad"},{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Verificar estado y funcionamiento"},{"section":"E S T R U C T U R A","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza integral del equipo"},{"section":"E S T R U C T U R A","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo"}],"measurements":["N/A"],"source":"Preventivos septiembre 2026 · Dra. Katherine López Roa","category":"ELECTRO","categoryType":"ELECTROBISTURI","referenceSheet":"SEP26 · ELECTRO"},{"sheet":"GRAMERA","equipment":"GRAMERA","brand":"JAZ","model":"A02","serial":"","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar estado de bateria"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo"}],"measurements":["N/A"],"categoryType":"GRAMERA","referenceSheet":"GRAMERA"},{"sheet":"SEP26 · IMPRESORA 3D","equipment":"IMPRESORA 3D","brand":"ANYCUBIC","model":"PHOTON MONO","serial":"","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar uniones y empaques"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"verificar apertura y cierre del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el Operador"}],"measurements":[],"source":"Preventivos septiembre 2026 · Dra. Katherine López Roa","category":"IMPRESORA 3D","categoryType":"IMPRESORA 3D","referenceSheet":"SEP26 · IMPRESORA 3D"},{"sheet":"SEP26 · LAMPARA DE FOTO","equipment":"LAMPARA DE FOTOCURADO","brand":"VALO","model":"CORDELESS","serial":"","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar estado del cable de poder, batería, botones de mando, perilla y etiquetas"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Revisar el estado del sistema eléctrico y conexiones"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar estado de la pantalla y display"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar estado de la base cargador, punta y filtro"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Limpiar entrada de luz en el equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Examinar estado del bombillo del equipo e intensidad de ser necesario realizar cambio del mismo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar si el temporizador cumple con los tiempos prefijados y sus modos de funcionamiento"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el operador"}],"measurements":["Potencia radiometro: ___________________","Tiempo exposición: ___________________","Tiempo exposición: ___________________"],"source":"Preventivos septiembre 2026 · Dra. Katherine López Roa","category":"LAMPARA DE FOTO","categoryType":"LAMPARA DE FOTOCURADO","referenceSheet":"SEP26 · LAMPARA DE FOTO"},{"sheet":"LASER DIODO","equipment":"LASER DE DIODO","brand":"BIO LASE","model":"EZLASE 940","serial":"","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar estado del cable de poder, batería, botones de mando, perilla y etiquetas"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Revisar el estado del sistema eléctrico y conexiones"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar estado de la pantalla y display"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar estado de la base cargador, punta y filtro"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Limpiar entrada de luz en el equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Examinar estado del bombillo del equipo e intensidad de ser necesario realizar cambio del mismo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar si el temporizador cumple con los tiempos prefijados y sus modos de funcionamiento"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el operador"}],"measurements":["Potencia radiometro: ___________________","Tiempo exposición: ___________________","Tiempo exposición: ___________________"],"categoryType":"LASER DE DIODO","referenceSheet":"LASER DIODO"},{"sheet":"LAVADORA","equipment":"LAVADORA ULTRASONICA","brand":"BIO SONIC","model":"UC50D","serial":"","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Revisar el estado del sistema eléctrico y conexiones"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar estado del cable de poder, botones de mando, perilla, mangueras y etiquetas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Inspeccionar las mangueras y conectores y si es necesario realizar al cambio de las mismas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificación de frecuencias de salida del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el Operador"}],"measurements":[],"categoryType":"LAVADORA ULTRASONICA","referenceSheet":"LAVADORA"},{"sheet":"SEP26 · MAQUINA DE LAVADO Y CURADO","equipment":"MAQUINA DE LAVADO Y CURADO","brand":"ANYCUBIC","model":"WASH&CURE 3.0","serial":"","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Revisar el estado del sistema eléctrico y conexiones"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar estado del cable de poder, botones de mando, perilla, mangueras y etiquetas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Inspeccionar las mangueras y conectores y si es necesario realizar al cambio de las mismas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificación de frecuencias de salida del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el Operador"}],"measurements":[],"source":"Preventivos septiembre 2026 · Dra. Katherine López Roa","category":"MAQUINA DE LAVADO Y CURADO","categoryType":"MAQUINA DE LAVADO Y CURADO","referenceSheet":"SEP26 · MAQUINA DE LAVADO Y CURADO"},{"sheet":"MEGA ISQ","equipment":"MEDIDOR DE ESTABILIDAD DE IMPLANTES","brand":"MEGAGEN","model":"MEGA ISQ II","serial":"","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Revisar el estado del sistema eléctrico y conexiones"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar estado del cable de poder, botones de mando, perilla, mangueras y etiquetas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Inspeccionar las mangueras y conectores y si es necesario realizar al cambio de las mismas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento de la pieza de mano, sujeción de la punta y vibración de la misma"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificación de frecuencias de salida del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el Operador"}],"measurements":[],"categoryType":"MEDIDOR DE ESTABILIDAD DE IMPLANTES","referenceSheet":"MEGA ISQ"},{"sheet":"SEP26 · micro","equipment":"MICROMOTOR","brand":"NSK","model":"FX205 B2","serial":"","checks":[{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Inspeccionar que no se presente ningún tipo de fuga en el equipo"},{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Verificar que no presente ningún golpe"},{"section":"E S T R U C T U R A","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"E S T R U C T U R A","action":"REALICE EL PROCEDIMIENTO","text":"Lubricación de las piezas"},{"section":"E S T R U C T U R A","action":"REALICE EL PROCEDIMIENTO","text":"Verificar correcta sujección de la fresa"},{"section":"E S T R U C T U R A","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el Operador"}],"measurements":[],"source":"Preventivos septiembre 2026 · Dra. Katherine López Roa","category":"micro","categoryType":"MICROMOTOR","referenceSheet":"SEP26 · micro"},{"sheet":"MICROMOTOR ELECTRIC","equipment":"MICROMOTOR ELECTRICO","brand":"MICRO-NX","model":"ELM-B40S","serial":"","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Revisar el estado del sistema eléctrico y conexiones"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar estado del cable de poder, botones de mando, perilla, mangueras y etiquetas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Inspeccionar las mangueras y conectores y si es necesario realizar al cambio de las mismas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento de la pieza de mano, sujeción de la punta y vibración de la misma"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificación de frecuencias de salida del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el Operador"}],"measurements":[],"categoryType":"MICROMOTOR ELECTRICO","referenceSheet":"MICROMOTOR ELECTRIC"},{"sheet":"MOTOR DE IMPLANTES","equipment":"MOTOR DE IMPLANTES","brand":"BIEN AIR","model":"SWITZERLAN","serial":"","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Revisar el estado del sistema eléctrico y conexiones"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar estado del cable de poder, botones de mando, perilla, mangueras y etiquetas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Inspeccionar las mangueras y conectores y si es necesario realizar al cambio de las mismas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento de la pieza de mano, sujeción de la punta y vibración de la misma"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificación de frecuencias de salida del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el Operador"}],"measurements":[],"categoryType":"MOTOR DE IMPLANTES","referenceSheet":"MOTOR DE IMPLANTES"},{"sheet":"PIEZA DE ALTA","equipment":"PIEZA DE ALTA","brand":"PRODENTAL","model":"TU","serial":"","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Revisar el estado del sistema eléctrico y conexiones"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar estado del cable de poder, botones de mando, perilla, mangueras y etiquetas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Inspeccionar las mangueras y conectores y si es necesario realizar al cambio de las mismas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento de la pieza de mano, sujeción de la punta y vibración de la misma"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificación de frecuencias de salida del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el Operador"}],"measurements":[],"categoryType":"PIEZA DE ALTA","referenceSheet":"PIEZA DE ALTA"},{"sheet":"SEP26 · punta recta ","equipment":"PUNTA RECTA","brand":"NSK","model":"EX6C","serial":"","checks":[{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Inspeccionar que no se presente ningún tipo de fuga en el equipo"},{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Verificar que no presente ningún golpe"},{"section":"E S T R U C T U R A","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"E S T R U C T U R A","action":"REALICE EL PROCEDIMIENTO","text":"Lubricación de las piezas"},{"section":"E S T R U C T U R A","action":"REALICE EL PROCEDIMIENTO","text":"Verificar correcta sujección de la fresa"},{"section":"E S T R U C T U R A","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el Operador"}],"measurements":[],"source":"Preventivos septiembre 2026 · Dra. Katherine López Roa","category":"punta recta ","categoryType":"PUNTA RECTA","referenceSheet":"SEP26 · punta recta "},{"sheet":"SEP26 · RECORTADORA DE YESO","equipment":"RECORTADORA DE YESO","brand":"SJK LAB","model":"","serial":"","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Revisar el estado del sistema eléctrico y conexiones"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar estado del cable de poder, botones de mando, mangueras, etiquetas y disco de corte."},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Inspeccionar las mangueras y conectores y si es necesario realizar al cambio de las mismas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificación de frecuencias de salida del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el Operador"}],"measurements":[],"source":"Preventivos septiembre 2026 · Dra. Katherine López Roa","category":"RECORTADORA DE YESO","categoryType":"RECORTADORA DE YESO","referenceSheet":"SEP26 · RECORTADORA DE YESO"},{"sheet":"SCALER","equipment":"SCALER","brand":"BAOLAI MEDICAL","model":"MEGAGEN DMETC","serial":"","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar estado del cable de poder, fusible y portafusible, botones de mando, perilla y etiquetas"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Verificar que las perillas no tenga ningún problema y gire normalmente"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Verificar el funcionamiento del equipo en conjunto con el operador"}],"measurements":[],"categoryType":"SCALER","referenceSheet":"SCALER"},{"sheet":"Selladora","equipment":"SELLADORA","brand":"GLOBALDENT","model":"SEAL-320","serial":"","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar estado del cable de poder, fusible y portafusible, botones de mando, perilla y etiquetas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Inspeccionar que la banda selladora no tenga ningún residuo plástico. Realizar limpieza de esta"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar que la perilla de temperatura no tenga ningún problema y gire normalmente"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el operador"}],"measurements":[],"categoryType":"SELLADORA","referenceSheet":"Selladora"},{"sheet":"SEP26 · TERMOHIGROMETRO ","equipment":"TERMOHIGROMETRO","brand":"KEX GERMANY","model":"THERMO-HYGOMETER","serial":"","checks":[{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Inspeccionar estado de la aguja , visor , excentricidad y repetitividad"},{"section":"E S T R U C T U R A","action":"INSPECCIONE","text":"Verificar estado y funcionamiento"},{"section":"E S T R U C T U R A","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza integral del equipo"},{"section":"E S T R U C T U R A","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo"}],"measurements":["N/A"],"source":"Preventivos septiembre 2026 · Dra. Katherine López Roa","category":"TERMOHIGROMETRO ","categoryType":"TERMOHIGROMETRO","referenceSheet":"SEP26 · TERMOHIGROMETRO "},{"sheet":"SEP26 · unidad","equipment":"UNIDAD ODONTOLOGICA","brand":"","model":"","serial":"","checks":[{"section":"S I L L Ó N","action":"INSPECCIONE","text":"Mandos de Pedal Eléctrico"},{"section":"S I L L Ó N","action":"INSPECCIONE","text":"Cable de Pedal Eléctrico"},{"section":"S I L L Ó N","action":"INSPECCIONE","text":"cable de Poder"},{"section":"S I L L Ó N","action":"INSPECCIONE","text":"Tarjeta Electrónica Principal"},{"section":"S I L L Ó N","action":"INSPECCIONE","text":"Transformador"},{"section":"S I L L Ó N","action":"INSPECCIONE","text":"Switch de Encendido"},{"section":"S I L L Ó N","action":"INSPECCIONE","text":"sensor encoder motor sillón"},{"section":"S I L L Ó N","action":"INSPECCIONE","text":"switch final de carrera sillón"},{"section":"S I L L Ó N","action":"INSPECCIONE","text":"Motor sillón"},{"section":"S I L L Ó N","action":"INSPECCIONE","text":"Conversor VAC/VDC Sillón"},{"section":"S I L L Ó N","action":"INSPECCIONE","text":"sensor encoder motor espaldar"},{"section":"S I L L Ó N","action":"INSPECCIONE","text":"switch final de carrera espaldar"},{"section":"S I L L Ó N","action":"INSPECCIONE","text":"Motor espaldar"},{"section":"S I L L Ó N","action":"INSPECCIONE","text":"Conversor VAC/VDC Espaldar"},{"section":"S I L L Ó N","action":"REALICE EL PROCEDIMIENTO","text":"Lubrique tornillos sinfín de motores"},{"section":"S I L L Ó N","action":"REALICE EL PROCEDIMIENTO","text":"Ajuste Pernos de Soporte Unidad"},{"section":"S I L L Ó N","action":"REALICE EL PROCEDIMIENTO","text":"Ajuste contactos eléctricos"},{"section":"S I L L Ó N","action":"REALICE EL PROCEDIMIENTO","text":"Realice limpieza interna de Sillón"},{"section":"M O D U L O","action":"INSPECCIONE","text":"Mangueras De Agua"},{"section":"M O D U L O","action":"INSPECCIONE","text":"Manguera De Aire"},{"section":"M O D U L O","action":"INSPECCIONE","text":"Holder soporte Piezas"},{"section":"M O D U L O","action":"INSPECCIONE","text":"Terminales Borden"},{"section":"M O D U L O","action":"INSPECCIONE","text":"Switch de Encendido Agua Escupidera"},{"section":"M O D U L O","action":"INSPECCIONE","text":"Válvula Dupla"},{"section":"M O D U L O","action":"INSPECCIONE","text":"Tapa inferior Modulo"},{"section":"M O D U L O","action":"INSPECCIONE","text":"Tapa superior Modulo"},{"section":"M O D U L O","action":"INSPECCIONE","text":"Jeringa Triple"},{"section":"M O D U L O","action":"REALICE EL PROCEDIMIENTO","text":"limpieza interna de Modulo"},{"section":"M O D U L O","action":"REALICE EL PROCEDIMIENTO","text":"Lubrique y ajuste bloque neumático de Brazo"},{"section":"M O D U L O","action":"REALICE EL PROCEDIMIENTO","text":"Lubrique bujes del brazo"},{"section":"M O D U L O","action":"REALICE EL PROCEDIMIENTO","text":"Lubrique y ajuste Válvulas interruptoras"},{"section":"M O D U L O","action":"REALICE EL PROCEDIMIENTO","text":"Ajuste las conexiones de Mangueras"},{"section":"U N I A D G A U D A D E","action":"INSPECCIONE","text":"Mangueras De Agua"},{"section":"U N I A D G A U D A D E","action":"INSPECCIONE","text":"Manguera De Aire"},{"section":"U N I A D G A U D A D E","action":"INSPECCIONE","text":"Holder soporte eyector"},{"section":"U N I A D G A U D A D E","action":"INSPECCIONE","text":"Filtro detritos"},{"section":"U N I A D G A U D A D E","action":"INSPECCIONE","text":"Switch de Encendido Agua llenavaso"},{"section":"U N I A D G A U D A D E","action":"INSPECCIONE","text":"Switch de Encendido Agua Escupidera"},{"section":"U N I A D G A U D A D E","action":"INSPECCIONE","text":"Boquilla Eyector"},{"section":"U N I A D G A U D A D E","action":"INSPECCIONE","text":"Manguera Eyector"},{"section":"U N I A D G A U D A D E","action":"INSPECCIONE","text":"Manguera Desagüe"},{"section":"U N I A D G A U D A D E","action":"INSPECCIONE","text":"Válvula de Paso de agua Escupidera"},{"section":"U N I A D G A U D A D E","action":"INSPECCIONE","text":"Válvula de Paso de agua Llenavaso"},{"section":"U N I A D G A U D A D E","action":"INSPECCIONE","text":"Tapa inferior unidad de agua"},{"section":"U N I A D G A U D A D E","action":"INSPECCIONE","text":"Tapa superior Unidad de agua"},{"section":"U N I A D G A U D A D E","action":"INSPECCIONE","text":"Taza de Escupidera"},{"section":"U N I A D G A U D A D E","action":"REALICE EL PROCEDIMIENTO","text":"Lubrique y ajuste Válvulas interruptoras"},{"section":"U N I A D G A U D A D E","action":"REALICE EL PROCEDIMIENTO","text":"Ajuste las conexiones de Mangueras"},{"section":"U N I A D G A U D A D E","action":"REALICE EL PROCEDIMIENTO","text":"Limpieza interna de Unidad De Agua"},{"section":"U N I A D G A U D A D E","action":"REALICE EL PROCEDIMIENTO","text":"Lubricación bujes de Escupidera"},{"section":"R E F L E C T O R","action":"INSPECCIONE","text":"Fuente de voltaje"},{"section":"R E F L E C T O R","action":"INSPECCIONE","text":"Cableado y contactos eléctricos"},{"section":"R E F L E C T O R","action":"INSPECCIONE","text":"Si el bombillo presenta más de 6 meses de uso requiere cambio por desgaste."},{"section":"R E F L E C T O R","action":"INSPECCIONE","text":"Tapa superior brazo"},{"section":"R E F L E C T O R","action":"INSPECCIONE","text":"Tapa inferior cabezal reflector"},{"section":"R E F L E C T O R","action":"INSPECCIONE","text":"Tapa superior cabezal reflector"},{"section":"R E F L E C T O R","action":"INSPECCIONE","text":"Verifique la Intensidad de la luz"},{"section":"R E F L E C T O R","action":"INSPECCIONE","text":"Verifique el enfoque de la luz"},{"section":"R E F L E C T O R","action":"REALICE EL PROCEDIMIENTO","text":"Ajuste y/o cambie contactos eléctricos"},{"section":"R E F L E C T O R","action":"REALICE EL PROCEDIMIENTO","text":"Limpie y lubrique los bujes del brazo"},{"section":"R E F L E C T O R","action":"REALICE EL PROCEDIMIENTO","text":"Ajuste la tensión del resorte del brazo"},{"section":"R E F L E C T O R","action":"REALICE EL PROCEDIMIENTO","text":"Realice limpieza interna de Reflector"},{"section":"R E F L E C T O R","action":"REALICE EL PROCEDIMIENTO","text":"Mangueras de Agua y Aire"},{"section":"C A A B J A A S T D O E S","action":"INSPECCIONE","text":"Registro entrada de aire"},{"section":"C A A B J A A S T D O E S","action":"INSPECCIONE","text":"Registro entrada de agua"},{"section":"C A A B J A A S T D O E S","action":"INSPECCIONE","text":"Filtro regulador de Aire"}],"measurements":["PRESIÓN DE AIRE EN PSI ENTRADA UNIDAD","PRESIÓN DE AIRE EN PSI JERINGA TRIPLE","PRESIÓN DE AIRE EN PSI TERMINAL DE ALTA","PRESIÓN DE AIRE EN PSI TERMINAL DE BAJA","VOLTAJE ENTRADA UNIDAD EN Vs","VOLTAJE PRIMARIO TRANSFORMADOR Vs","VOLTAJE SECUNDARIO TRANSFORMADOR Vs","VOLTAJE SALIDA PARA REFLECTOR","VOLTAJE SALIDA PARA BOMBILLO HALÓGENO"],"source":"Preventivos septiembre 2026 · Dra. Katherine López Roa","category":"unidad","categoryType":"UNIDAD ODONTOLOGICA","referenceSheet":"SEP26 · unidad"},{"sheet":"MB · RAYOS X PERIAPICAL","equipment":"RAYOS X PERIAPICAL","brand":"","model":"","serial":"","categoryType":"RAYOS X PERIAPICAL","referenceSheet":"MB · PERIAPICAL · 2023","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccione las condiciones ambientales"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe resistencia de la pared"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe nivel cero de pared y piso"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Verifique pernos de sujeción a a piso y pared"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe nivel cero de la columna"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe y asegure montaje de brazo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe nivel cero de brazo soporte"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Lubrique bujes de brazo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe ajuste de cuña cabezote"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe estabilizad de cabezote"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe movimientos de brazo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe movimientos de cabezote"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe funcionamiento de switch de encendido"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe funcionamiento de panel de mandos"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe funcionamiento del disparador"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Verifique conexiones electricas"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inicio de Ajuste automático de parámetros"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inicio CONTROL CALIDAD del equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Verifique las etiquetas del equipo no hayan sido alteradas"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe Calidad de Imagen Periapical"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"limpieza interna del equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Conexión de equipo con toma regulada"}],"measurements":["Voltaje Entrada","Polo a tierra"],"draftReference":false},{"sheet":"MB · TOMOGRAFO","equipment":"TOMOGRAFO","brand":"","model":"","serial":"","categoryType":"TOMOGRAFO","referenceSheet":"MB · TOMOGRAFO · 2023","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccione las condiciones ambientales"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe resistencia de la pared"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe nivel cero de pared y piso"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Verifique pernos de sujeción a a piso y pared"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe nivel cero de la columna"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe y asegure montaje de brazo soporte arco en C con tornillos de sujeción."},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe nivel cero de brazo soporte arco en C"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Verifique fijaciòn de brazo soporte cefalostato"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Comprobar nivelación de brazo y columna con parametros de fabrica"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe conexión del control-disparador"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe comunicaciòn entre el Pc y sensor adquisición"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Ajuste automático movimientos vertical"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Ajuste y lubricación de motor Y"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Ajuste y lubricación de motor x"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Ajuste y lubricación de guayas"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Ajuste y balanceo de ruedas de arraste columna"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inicio de Ajuste automático de parámetros"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Desde el softwar seleccione el equipo en modo mantenimiento"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Realizar posicionamiento auto ajuste phantom"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Conexión de equipo en Red con equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inicio de ajuste automático tiempo aproximado 2 horas"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inicio CONTROL CALIDAD del equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Desde el software i-dixel salir de modo mantenimiento a modo usuario"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Prueba de Calidad geométrica test automático"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Prueba de Calidad de precisión posicionamiento del paciente"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"prueba de Calidad resolución y contraste del sistema"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Prueba de Calidad control Automático calidad Alto Voltaje"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Prueba de calidad lineas ubicación paciente"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Prueba y ajuste  plano sagital"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Prueba y ajuste plano medio"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Prueba y ajuste plano de Frankfort"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Prueba de funconamiento mandos de equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Prueba de funcionamiento de boton parada de emergencia"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Ajuste y pruebas de posicionamiento motor Y"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Ajuste y pruebas de posicionamiento motor Y"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe sujeción de agarres del paciente"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Ajuste lineal de olivas posicionamiento cefalometrico"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Verifique funcionamiento correcto del cableado y red LAN"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Verifique funcionamiento de interruptor principal"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Verifique las etiquetas del equipo no hayan sido alteradas"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe funcionamiento del enfoque automático"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Comprobar el funcionamiento del led amarillo de la caja de control ilumine durante la"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe correcta rotación del cabezal y que no hayan ruidos anormales."},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe movimiento del cranestato, asegurando que se mueve suavemente"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe Calidad de Imagen Cefalometrica"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe Calidad de Imagen Panorámica"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe Calidad de Imagen Tomografia"}],"measurements":["Voltaje Entrada","Polo a tierra"],"draftReference":false},{"sheet":"MB · RAYOS X PANORAMICO","equipment":"RAYOS X PANORAMICO","brand":"","model":"","serial":"","categoryType":"RAYOS X PANORAMICO","referenceSheet":"MB · PANORAMICO · 2023","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccione las condiciones ambientales"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe resistencia de la pared"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe nivel cero de pared y piso"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Verifique pernos de sujeción a a piso y pared"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe nivel cero de la columna"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe y asegure montaje de brazo soporte arco en C con tornillos de sujeción."},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe nivel cero de brazo soporte arco en C"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Verifique fijaciòn de brazo soporte cefalostato"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Comprobar nivelación de brazo y columna con parametros de fabrica"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe conexión del control-disparador"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe comunicaciòn entre el Pc y sensor adquisición"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Ajuste automático movimientos vertical"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Ajuste y lubricación de motor Y"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Ajuste y lubricación de motor x"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Ajuste y lubricación de guayas"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Ajuste y balanceo de ruedas de arraste columna"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inicio de Ajuste automático de parámetros"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Desde el softwar seleccione el equipo en modo mantenimiento"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Realizar posicionamiento auto ajuste phantom"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Conexión de equipo en Red con equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inicio de ajuste automático tiempo aproximado 2 horas"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inicio CONTROL CALIDAD del equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Desde el software i-dixel salir de modo mantenimiento a modo usuario"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Prueba de Calidad geométrica test automático"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Prueba de Calidad de precisión posicionamiento del paciente"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"prueba de Calidad resolución y contraste del sistema"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Prueba de Calidad control Automático calidad Alto Voltaje"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Prueba de calidad lineas ubicación paciente"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Prueba y ajuste  plano sagital"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Prueba y ajuste plano medio"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Prueba y ajuste plano de Frankfort"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Prueba de funconamiento mandos de equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Prueba de funcionamiento de boton parada de emergencia"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Ajuste y pruebas de posicionamiento motor Y"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Ajuste y pruebas de posicionamiento motor Y"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe sujeción de agarres del paciente"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Ajuste lineal de olivas posicionamiento cefalometrico"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Verifique funcionamiento correcto del cableado y red LAN"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Verifique funcionamiento de interruptor principal"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Verifique las etiquetas del equipo no hayan sido alteradas"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe funcionamiento del enfoque automático"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Comprobar el funcionamiento del led amarillo de la caja de control ilumine durante la"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe correcta rotación del cabezal y que no hayan ruidos anormales."},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe movimiento del cranestato, asegurando que se mueve suavemente"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe Calidad de Imagen Cefalometrica"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe Calidad de Imagen Panorámica"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Compruebe Calidad de Imagen Tomografia"}],"measurements":["Voltaje Entrada","Polo a tierra"],"draftReference":false},{"sheet":"MB · DIGITALIZADOR RX","equipment":"DIGITALIZADOR RX","brand":"","model":"","serial":"","categoryType":"DIGITALIZADOR RX","referenceSheet":"MB · DIGITALIZADOR CITY · 2026","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar uniones y empaques"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Inspeccionar las mangueras y conectores y si es necesario realizar al cambio de las mismas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"verificar el sistema de arrastre placas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el Operador"}],"measurements":[],"draftReference":false},{"sheet":"MB · INCUBADORA","equipment":"INCUBADORA","brand":"","model":"","serial":"","categoryType":"INCUBADORA","referenceSheet":"INCUBADORA · Excel MB abril 2026","checks":[],"measurements":[],"draftReference":false,"observationsOnly":true},{"sheet":"R16.6 · SENSOR RADIOGRAFICO DIGITAL","equipment":"SENSOR RADIOGRAFICO DIGITAL","brand":"","model":"","serial":"","categoryType":"SENSOR RADIOGRAFICO DIGITAL","referenceSheet":"Borrador de control documental · protocolo técnico pendiente","checks":[{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del equipo y código de inventario"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia del protocolo autorizado por el responsable técnico"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Registro de resultados y observaciones del servicio"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia de mediciones o certificados, cuando corresponda"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del responsable y documentación de soporte"}],"measurements":[],"draftReference":true},{"sheet":"R16.6 · MICROMOTOR QUIRURGICO","equipment":"MICROMOTOR QUIRURGICO","brand":"","model":"","serial":"","categoryType":"MICROMOTOR QUIRURGICO","referenceSheet":"Borrador de control documental · protocolo técnico pendiente","checks":[{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del equipo y código de inventario"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia del protocolo autorizado por el responsable técnico"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Registro de resultados y observaciones del servicio"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia de mediciones o certificados, cuando corresponda"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del responsable y documentación de soporte"}],"measurements":[],"draftReference":true},{"sheet":"R16.6 · CONTRAANGULO QUIRURGICO","equipment":"CONTRAANGULO QUIRURGICO","brand":"","model":"","serial":"","categoryType":"CONTRAANGULO QUIRURGICO","referenceSheet":"CONTRAANGULO 1","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Revisar el estado del sistema eléctrico y conexiones"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar estado del cable de poder, botones de mando, perilla, mangueras y etiquetas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Inspeccionar las mangueras y conectores y si es necesario realizar al cambio de las mismas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento de la pieza de mano, sujeción de la punta y vibración de la misma"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificación de frecuencias de salida del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el Operador"}],"measurements":[],"draftReference":false},{"sheet":"R16.6 · ESCANER INTRAORAL","equipment":"ESCANER INTRAORAL","brand":"","model":"","serial":"","categoryType":"ESCANER INTRAORAL","referenceSheet":"Borrador de control documental · protocolo técnico pendiente","checks":[{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del equipo y código de inventario"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia del protocolo autorizado por el responsable técnico"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Registro de resultados y observaciones del servicio"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia de mediciones o certificados, cuando corresponda"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del responsable y documentación de soporte"}],"measurements":[],"draftReference":true},{"sheet":"MB · LOCALIZADOR APICAL","equipment":"LOCALIZADOR APICAL","brand":"","model":"","serial":"","categoryType":"LOCALIZADOR APICAL","referenceSheet":"MB · LOCALIZADOR APICAL · pág. 10","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar estado del cable de poder, fusible y portafusible, botones de mando, perilla y etiquetas"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Verificar que las perillas no tenga ningún problema y gire normalmente"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Verificar el funcionamiento del equipo en conjunto con el operador"}],"measurements":[],"draftReference":false},{"sheet":"R16.6 · MOTOR DE ENDODONCIA","equipment":"MOTOR DE ENDODONCIA","brand":"","model":"","serial":"","categoryType":"MOTOR DE ENDODONCIA","referenceSheet":"Borrador de control documental · protocolo técnico pendiente","checks":[{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del equipo y código de inventario"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia del protocolo autorizado por el responsable técnico"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Registro de resultados y observaciones del servicio"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia de mediciones o certificados, cuando corresponda"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del responsable y documentación de soporte"}],"measurements":[],"draftReference":true},{"sheet":"R16.6 · CENTRIFUGA","equipment":"CENTRIFUGA","brand":"","model":"","serial":"","categoryType":"CENTRIFUGA","referenceSheet":"Toma de muestras 2026 · CENTRIFUGA","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar estado de batería"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo"}],"measurements":["N/A"],"draftReference":false},{"sheet":"R16.6 · NEGATOSCOPIO","equipment":"NEGATOSCOPIO","brand":"","model":"","serial":"","categoryType":"NEGATOSCOPIO","referenceSheet":"Borrador de control documental · protocolo técnico pendiente","checks":[{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del equipo y código de inventario"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia del protocolo autorizado por el responsable técnico"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Registro de resultados y observaciones del servicio"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia de mediciones o certificados, cuando corresponda"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del responsable y documentación de soporte"}],"measurements":[],"draftReference":true},{"sheet":"MB · LAMPARA DE BLANQUEAMIENTO","equipment":"LAMPARA DE BLANQUEAMIENTO","brand":"","model":"","serial":"","categoryType":"LAMPARA DE BLANQUEAMIENTO","referenceSheet":"MB · Lámpara Blanqueamiento · 2025","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar estado del cable de poder, botones de mando, perilla, fusible y portafusible y etiquetas"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Revisar el estado del sistema eléctrico y conexiones"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar estado de la pantalla y display"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el estado de funcionamiento de los bombillos y su intensidad. De ser necesario realizar cambio de estos."},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Examinar el estado de las ruedas y araña, realizar limpieza de esta y lubricación"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el Operador"}],"measurements":["Tiempo exposición 1","Tiempo exposición 2","Tiempo exposición 3"],"draftReference":false},{"sheet":"MB · IMPRESORA MEDICA","equipment":"IMPRESORA MEDICA","brand":"","model":"","serial":"","categoryType":"IMPRESORA MEDICA","referenceSheet":"MB · IMPRESORA · 2023","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar uniones y empaques"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza interna integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Inspeccionar las mangueras y conectores y si es necesario realizar al cambio de las mismas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"verificar el sistema de arrastre placas"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo en conjunto con el Operador"}],"measurements":[],"draftReference":false},{"sheet":"R16.6 · ARENADOR","equipment":"ARENADOR","brand":"","model":"","serial":"","categoryType":"ARENADOR","referenceSheet":"Borrador de control documental · protocolo técnico pendiente","checks":[{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del equipo y código de inventario"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia del protocolo autorizado por el responsable técnico"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Registro de resultados y observaciones del servicio"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia de mediciones o certificados, cuando corresponda"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del responsable y documentación de soporte"}],"measurements":[],"draftReference":true},{"sheet":"R16.6 · TERMOFORMADORA","equipment":"TERMOFORMADORA","brand":"","model":"","serial":"","categoryType":"TERMOFORMADORA","referenceSheet":"Borrador de control documental · protocolo técnico pendiente","checks":[{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del equipo y código de inventario"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia del protocolo autorizado por el responsable técnico"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Registro de resultados y observaciones del servicio"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia de mediciones o certificados, cuando corresponda"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del responsable y documentación de soporte"}],"measurements":[],"draftReference":true},{"sheet":"R16.6 · AEROPULIDOR","equipment":"AEROPULIDOR","brand":"","model":"","serial":"","categoryType":"AEROPULIDOR","referenceSheet":"Borrador de control documental · protocolo técnico pendiente","checks":[{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del equipo y código de inventario"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia del protocolo autorizado por el responsable técnico"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Registro de resultados y observaciones del servicio"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia de mediciones o certificados, cuando corresponda"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del responsable y documentación de soporte"}],"measurements":[],"draftReference":true},{"sheet":"MB · MICROSCOPIO ODONTOLOGICO","equipment":"MICROSCOPIO ODONTOLOGICO","brand":"","model":"","serial":"","categoryType":"MICROSCOPIO ODONTOLOGICO","referenceSheet":"MB · MICROSCOPIO ODONTOLOGICO · pág. 23","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar estado del cable de poder, fusible y portafusible, botones de mando, perilla y etiquetas"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Verificar que las perillas no tenga ningún problema y gire normalmente"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Verificar el funcionamiento del equipo en conjunto con el operador"}],"measurements":[],"draftReference":false},{"sheet":"MB · RAYOS X PORTATIL","equipment":"RAYOS X PORTATIL","brand":"","model":"","serial":"","categoryType":"RAYOS X PORTATIL","referenceSheet":"MB · RAYOS X PORTATIL · pág. 9","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar estado del cable de poder, botones de mando, perilla, fusible y portafusible y etiquetas"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Revisar el estado del sistema eléctrico y conexiones"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspección de conector de tubo de Rayos X"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspección funcionamiento de la lámpara indicadora"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar estado de la pantalla y display"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Efectuar limpieza interna integral del equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Realizar ajuste de freno"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Lubricar la articulación de brazo portatubo (Si es necesario)"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Verificar funcionamiento del compensador de voltaje de línea"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Verificar el funcionamiento del equipo en conjunto con el Operador"}],"measurements":["Voltaje Entrada","Voltaje Tubo"],"draftReference":false},{"sheet":"R16.6 · SOLDADOR DE PLACA","equipment":"SOLDADOR DE PLACA","brand":"","model":"","serial":"","categoryType":"SOLDADOR DE PLACA","referenceSheet":"Borrador de control documental · protocolo técnico pendiente","checks":[{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del equipo y código de inventario"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia del protocolo autorizado por el responsable técnico"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Registro de resultados y observaciones del servicio"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia de mediciones o certificados, cuando corresponda"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del responsable y documentación de soporte"}],"measurements":[],"draftReference":true},{"sheet":"R16.6 · HORNO DENTAL","equipment":"HORNO DENTAL","brand":"","model":"","serial":"","categoryType":"HORNO DENTAL","referenceSheet":"Borrador de control documental · protocolo técnico pendiente","checks":[{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del equipo y código de inventario"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia del protocolo autorizado por el responsable técnico"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Registro de resultados y observaciones del servicio"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia de mediciones o certificados, cuando corresponda"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del responsable y documentación de soporte"}],"measurements":[],"draftReference":true},{"sheet":"R16.6 · ENCERADOR ELECTRICO","equipment":"ENCERADOR ELECTRICO","brand":"","model":"","serial":"","categoryType":"ENCERADOR ELECTRICO","referenceSheet":"Borrador de control documental · protocolo técnico pendiente","checks":[{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del equipo y código de inventario"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia del protocolo autorizado por el responsable técnico"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Registro de resultados y observaciones del servicio"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia de mediciones o certificados, cuando corresponda"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del responsable y documentación de soporte"}],"measurements":[],"draftReference":true},{"sheet":"R16.6 · NEVERA","equipment":"NEVERA","brand":"","model":"","serial":"","categoryType":"NEVERA","referenceSheet":"Borrador de control documental · protocolo técnico pendiente","checks":[{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del equipo y código de inventario"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia del protocolo autorizado por el responsable técnico"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Registro de resultados y observaciones del servicio"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia de mediciones o certificados, cuando corresponda"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del responsable y documentación de soporte"}],"measurements":[],"draftReference":true},{"sheet":"R16.6 · MOTOR DE PULIR","equipment":"MOTOR DE PULIR","brand":"","model":"","serial":"","categoryType":"MOTOR DE PULIR","referenceSheet":"Borrador de control documental · protocolo técnico pendiente","checks":[{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del equipo y código de inventario"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia del protocolo autorizado por el responsable técnico"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Registro de resultados y observaciones del servicio"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia de mediciones o certificados, cuando corresponda"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del responsable y documentación de soporte"}],"measurements":[],"draftReference":true},{"sheet":"R16.6 · BOMBA DE SUCCION PORTATIL","equipment":"BOMBA DE SUCCION PORTATIL","brand":"","model":"","serial":"","categoryType":"BOMBA DE SUCCION PORTATIL","referenceSheet":"Borrador de control documental · protocolo técnico pendiente","checks":[{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del equipo y código de inventario"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia del protocolo autorizado por el responsable técnico"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Registro de resultados y observaciones del servicio"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Referencia de mediciones o certificados, cuando corresponda"},{"section":"CONTROL DOCUMENTAL","action":"REGISTRE","text":"Identificación del responsable y documentación de soporte"}],"measurements":[],"draftReference":true},{"sheet":"R16.6 · GLUCOMETRO","equipment":"GLUCOMETRO","brand":"","model":"","serial":"","categoryType":"GLUCOMETRO","referenceSheet":"Toma de muestras 2026 · GLUCOMETRO","checks":[{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Inspeccionar las condiciones ambientales en las que se encuentra el equipo"},{"section":"ESTRUCTURA","action":"INSPECCIONE","text":"Examinar el exterior del equipo y las condiciones físicas en general"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Efectuar limpieza integral del equipo"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar estado de batería"},{"section":"ESTRUCTURA","action":"REALICE EL PROCEDIMIENTO","text":"Verificar el funcionamiento del equipo"}],"measurements":["N/A"],"draftReference":false}];
  const bmFormCode=t=>t?.sheet==='MB · DIGITALIZADOR RX'?'MB-FO-008 V05':'GT-FO-008 V00';
  let bmDraftChecklistKey='';
  function bmCheckNorm(x){return String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();}
  function bmChecklistType(){return document.querySelector('input[name="tipoMant"]:checked')?.value||'correctivo';}
  // Un solo formato preventivo activo por tipo de equipo.
  // Marca, modelo y serie son datos del equipo, nunca razones para escoger un checklist de otro tipo.
  function bmCanonicalEquipmentType(v){
    const n=bmCheckNorm(v);
    const atlasR166Types=["RAYOS X PERIAPICAL","TOMOGRAFO","RAYOS X PANORAMICO","DIGITALIZADOR RX","INCUBADORA","SENSOR RADIOGRAFICO DIGITAL","MICROMOTOR QUIRURGICO","CONTRAANGULO QUIRURGICO","ESCANER INTRAORAL","LOCALIZADOR APICAL","MOTOR DE ENDODONCIA","CENTRIFUGA","NEGATOSCOPIO","LAMPARA DE BLANQUEAMIENTO","IMPRESORA MEDICA","ARENADOR","TERMOFORMADORA","AEROPULIDOR","MICROSCOPIO ODONTOLOGICO","RAYOS X PORTATIL","SOLDADOR DE PLACA","HORNO DENTAL","ENCERADOR ELECTRICO","NEVERA","MOTOR DE PULIR","BOMBA DE SUCCION PORTATIL","GLUCOMETRO"];
    if(atlasR166Types.includes(n))return n;
    if(/LECTOR (DE )?PLACAS|VISTA ?SCAN/.test(n))return 'DIGITALIZADOR RX';
    if(/BLANQUEAMIENTO/.test(n))return 'LAMPARA DE BLANQUEAMIENTO';
    if(/LOCALIZADOR.*APIC|ROOT ZX|APEX LOCATOR/.test(n))return 'LOCALIZADOR APICAL';
    if(/MICROSCOPIO/.test(n))return 'MICROSCOPIO ODONTOLOGICO';
    if(/IMPRESORA MEDICA/.test(n))return 'IMPRESORA MEDICA';
    if(/MOTOR.*ENDO/.test(n))return 'MOTOR DE ENDODONCIA';
    if(/SCANNER INTRAORAL/.test(n))return 'ESCANER INTRAORAL';
    if(/RADIOVISIO?GRAF|SENSOR INTRAORAL/.test(n))return 'SENSOR RADIOGRAFICO DIGITAL';
    if(/PORTATIL/.test(n)&&/RAYOS X|RX|PERIAPICAL/.test(n))return 'RAYOS X PORTATIL';
    const aliases=[[/CONTRA ?ANGULO.*QUIRURG/,'CONTRAANGULO QUIRURGICO'],[/MICROMOTOR.*QUIRURG/,'MICROMOTOR QUIRURGICO'],[/BOMBA.*SUCCION.*PORTATIL/,'BOMBA DE SUCCION PORTATIL'],[/PROF[IY] ?JET|AEROPULID/,'AEROPULIDOR'],[/STAR ?VAC|TERMOFORM/,'TERMOFORMADORA'],[/RADIOVISIOGRAF|SENSOR.*RADIOGRAF/,'SENSOR RADIOGRAFICO DIGITAL'],[/DIGITALIZADOR/,'DIGITALIZADOR RX'],[/TOMOGRAF/,'TOMOGRAFO'],[/PANORAMIC/,'RAYOS X PANORAMICO'],[/RAYOS X.*PORTATIL|RX.*PORTATIL/,'RAYOS X PORTATIL'],[/PERIAPICAL/,'RAYOS X PERIAPICAL'],[/ESCANER.*INTRAORAL|CAPTACION OPTICA/,'ESCANER INTRAORAL']];
    for(const [pattern,type] of aliases)if(pattern.test(n))return type;
    if(/DESTILADORA/.test(n))return 'DESTILADORA';
    if(/INCUBA/.test(n)&&!/NEONATAL|PEDIATR|INFANTIL/.test(n))return 'INCUBADORA';
    if(/AUTOCLAVE/.test(n))return 'AUTOCLAVE';
    if(/BIOSELL|SELLADORA|SELLADOR/.test(n))return 'SELLADORA';
    if(/MAQUINA.*LAVADO.*CURADO|WASH.*CURE/.test(n))return 'MAQUINA DE LAVADO Y CURADO';
    if(/LAVADORA|LAVADO ULTRASONICO/.test(n))return 'LAVADORA ULTRASONICA';
    if(/PUNTA RECTA/.test(n))return 'PUNTA RECTA';
    if(/CONTRA ?ANGULO/.test(n))return 'CONTRAANGULO';
    if(/PIEZA DE ALTA|PIEZA DE MANO|TURBINA/.test(n))return 'PIEZA DE ALTA';
    if(/MICROMOTOR ELECTRICO/.test(n))return 'MICROMOTOR ELECTRICO';
    if(/MICROMOTOR/.test(n))return 'MICROMOTOR';
    if(/MOTOR.*IMPLANTE/.test(n)&&!/CONSOLA/.test(n))return 'MOTOR DE IMPLANTES';
    if(/CONSOLA.*IMPLANTE/.test(n))return 'CONSOLA DE IMPLANTES';
    if(/SCALER|ULTRASONIDO DENTAL/.test(n))return 'SCALER';
    if(/FOTOCUR/.test(n))return 'LAMPARA DE FOTOCURADO';
    if(/LASER/.test(n))return 'LASER DE DIODO';
    if(/MEDIDOR.*IMPLANTE|MEGA ISQ/.test(n))return 'MEDIDOR DE ESTABILIDAD DE IMPLANTES';
    if(/UNIDAD ODONTOLOGICA|SILLON DENTAL/.test(n))return 'UNIDAD ODONTOLOGICA';
    if(/COMPRESOR/.test(n))return 'COMPRESOR';
    if(/SUCCION|BOMBA/.test(n))return 'BOMBA DE SUCCION';
    if(/ELECTROBISTURI|ELECTO BISTURI|ELECTRO BISTURI/.test(n))return 'ELECTROBISTURI';
    if(/TERMOHIGROM/.test(n))return 'TERMOHIGROMETRO';
    if(/GRAMERA|BALANZA/.test(n))return 'GRAMERA';
    if(/DINAMETRO/.test(n))return 'DINAMETRO';
    if(/RECORTADORA/.test(n))return 'RECORTADORA DE YESO';
    if(/IMPRESORA 3D/.test(n))return 'IMPRESORA 3D';
    return n;
  }
  function bmFindChecklist(){
    const type=bmCanonicalEquipmentType(document.getElementById('f_nombreEquipo').value);
    return BM_CHECKLIST_TEMPLATES.find(t=>bmCanonicalEquipmentType(t.equipment)===type)||null;
  }
  function bmRenderChecks(){
    const box=document.getElementById('bmChecklistBody');if(!box)return;
    const selected=document.getElementById('bmChecklistTemplate').value;
    const t=BM_CHECKLIST_TEMPLATES.find(x=>x.sheet===selected);
    bmDraftChecklistKey=t?.sheet||'';
    if(!t){box.innerHTML='<p class="bm-checklist-note">No existe una plantilla activa compatible. Selecciona el tipo correcto o revisa el formato original antes de continuar.</p>';return;}
    if(t.observationsOnly){box.innerHTML='<p class="bm-checklist-note">Incubadora de biológicos · El formato original no incluye actividades predefinidas. Registra el trabajo y las observaciones del servicio.</p>';return}
    if(t.draftReference){
      box.innerHTML='<p class="bm-checklist-note"><b>BORRADOR DOCUMENTAL — '+escapeHtml(t.categoryType||t.equipment)+'</b>. Pendiente de aprobación del protocolo técnico. No permite emitir un preventivo definitivo.</p><table class="bm-checklist-table"><thead><tr><th>Información requerida</th><th>Registro</th></tr></thead><tbody>'+t.checks.map((x,i)=>'<tr><td>'+escapeHtml(x.text)+'</td><td><input class="bm-measure" data-measure="'+i+'" placeholder="Referencia u observación" autocomplete="off"></td></tr>').join('')+'</tbody></table>';return;
    }
    if(!t.checks.length&&!t.measurements.length){box.innerHTML='<p class="bm-checklist-note">El Excel original de este equipo no contiene actividades detalladas de chequeo. No se agregaron actividades inventadas.</p>';return;}
    const checks=t.checks.map((x,i)=>`<tr><td><small>${escapeHtml(x.section||'')}</small><div>${escapeHtml(x.text)}</div></td><td><select class="bm-check-result" data-check="${i}"><option value="">Sin evaluar</option><option value="PASÓ">Pasó</option><option value="FALLÓ">Falló</option><option value="N/A">N/A</option></select></td></tr>`).join('');
    const measures=t.measurements.map((v,i)=>`<tr><td>${escapeHtml(v)}</td><td><input class="bm-measure" data-measure="${i}" placeholder="Valor medido" autocomplete="off"></td></tr>`).join('');
    box.innerHTML=`<table class="bm-checklist-table"><thead><tr><th>Parte / actividad / componente</th><th>Estado</th></tr></thead><tbody>${checks}${measures}</tbody></table><p class="bm-checklist-hint">Plantilla única: ${escapeHtml(t.categoryType||t.equipment)} · Referencia MB: ${escapeHtml(t.referenceSheet||t.sheet)} · ${bmFormCode(t)}. Los datos históricos no se copian como resultados actuales. Verifica que las actividades correspondan al equipo antes del servicio.</p>`;
  }
  function bmRefreshChecklist(preserve=false){
    const sec=document.getElementById('bmChecklistSection');if(!sec)return;
    sec.hidden=bmChecklistType()!=='preventivo';if(sec.hidden)return;
    const select=document.getElementById('bmChecklistTemplate');
    const currentType=JSON.stringify([bmCanonicalEquipmentType(document.getElementById('f_nombreEquipo').value),document.getElementById('bmPickEquipment')?.value||'',document.getElementById('f_serie')?.value||'']);
    if(select.dataset.kind===currentType&&select.value&&select.value===bmDraftChecklistKey&&document.querySelector('#bmChecklistBody .bm-check-result'))return;
    select.dataset.kind=currentType;
    const old=preserve?select.value:'';
    const best=bmFindChecklist();
    select.innerHTML='<option value="">Selecciona un formato</option>'+BM_CHECKLIST_TEMPLATES.map(t=>`<option value="${escapeHtml(t.sheet)}">${escapeHtml(t.categoryType||t.equipment)}${t.draftReference?' · Pendiente':''}</option>`).join('');
    select.value=(old&&BM_CHECKLIST_TEMPLATES.some(t=>t.sheet===old))?old:(best?.sheet||'');
    bmRenderChecks();
  }
  function bmTakeChecklist(){
    if(bmChecklistType()!=='preventivo')return null;
    const t=BM_CHECKLIST_TEMPLATES.find(x=>x.sheet===bmDraftChecklistKey);if(!t)return null;
    if(t.draftReference)return null;
    const expected=bmFindChecklist();
    if((expected&&expected.sheet!==t.sheet)||(t.observationsOnly&&!expected))return null;
    const states=[...document.querySelectorAll('#bmChecklistBody .bm-check-result')].map(x=>x.value);
    if(states.length!==t.checks.length)return null;
    const values=[...document.querySelectorAll('#bmChecklistBody .bm-measure')].map(x=>x.value.trim());
    return {template:t.sheet,observationsOnly:!!t.observationsOnly,checks:t.checks.map((x,i)=>({...x,result:states[i]||''})),measurements:t.measurements.map((label,i)=>({label,value:values[i]||''})),formCode:bmFormCode(t)};
  }
  document.getElementById('bmMarkAllPassed')?.addEventListener('click',()=>{
    const selects=[...document.querySelectorAll('#bmChecklistBody .bm-check-result')];
    if(!selects.length){toast('Primero selecciona una plantilla con actividades');return;}
    const exceptions=selects.filter(x=>x.value==='FALLÓ'||x.value==='N/A');
    if(exceptions.length&&!confirm(`Hay ${exceptions.length} actividades marcadas como FALLÓ o N/A. ¿Cambiar también esas respuestas a PASÓ?`))return;
    selects.forEach(x=>{x.value='PASÓ';x.dispatchEvent(new Event('change',{bubbles:true}));});
    toast(`${selects.length} actividades marcadas como PASÓ. Verifica cada resultado antes de guardar.`);
  });
  document.getElementById('bmChecklistTemplate')?.addEventListener('change',bmRenderChecks);
  document.querySelectorAll('input[name="tipoMant"]').forEach(el=>el.addEventListener('change',()=>bmRefreshChecklist()));
  document.getElementById('bmPickEquipment')?.addEventListener('change',()=>setTimeout(()=>bmRefreshChecklist(),240));
  ['f_nombreEquipo','f_modelo','f_serie'].forEach(id=>document.getElementById(id)?.addEventListener('change',()=>bmRefreshChecklist()));


  // Local draft, separate from definitive reports and scoped to the signed-in user.
  const params173=new URLSearchParams(location.search);
  const el174=id=>document.getElementById(id), safe174=x=>escapeHtml(String(x??''));
  const orders174=()=>JSON.parse(localStorage.getItem('agendaMB173')||'[]');
  const isTech=()=>atlasActor()?.role==='Técnico';
  const managers=()=>['Administrativo','Administrador'].includes(atlasActor()?.role);
  const owner=v=>v.assigned||['tecnico','laura'][v.tech];
  const cid174=v=>v.clientId||'demoVisita173_'+v.c;
  const allowed=v=>v&&(managers()||isTech()&&owner(v)===atlasActor().user);
  const visible174=()=>orders174().filter(allowed);
  const client174=v=>state.clients.find(c=>c.id===cid174(v))?.nombre||'Cliente no disponible';
  const technicians=()=>Object.entries(JSON.parse(localStorage.getItem('biomind:users')||'{}')).filter(([,a])=>a.active!==false&&a.role==='Técnico');
  const technician174=v=>technicians().find(([k])=>k===owner(v))?.[1].name||v.techName||owner(v);
  const status174=v=>v.cancel?'Cancelada':v.end?'Finalizada':v.start?'En curso':'Programada';
  const stamp174=()=>new Date().toLocaleString('es-CO',{timeZone:'America/Bogota'});
  const fmt174=d=>d.split('-').reverse().join('/');
  const visitBox=el174('view-visitas'),partBox=el174('view-solicitudes');
  const go174=k=>document.querySelector('.tab[data-view="'+k+'"]').click();
  function persist174(v){
    try{let all=orders174(),i=all.findIndex(x=>x.id===v.id);if(i<0)all.push(v);else all[i]=v;
      localStorage.setItem('agendaMB173',JSON.stringify(all));stats174();return true
    }catch{toast('Sin espacio para guardar.');return false}
  }
  // Inicio: usa las mismas visitas visibles para el perfil y los registros existentes.
  let home174Sequence=0;
  const home174Box=el174('view-inicio');
  function renderHome174(){
    if(!home174Box?.classList.contains('active') || !atlasActor())return;
    const sequence=++home174Sequence;
    const today=getLocalToday(), month=today.slice(0,7);
    const visits=visible174().slice().sort((a,b)=>String(a.date+a.time).localeCompare(String(b.date+b.time)));
    const pending=visits.filter(v=>!v.end&&!v.cancel);
    const next=pending.find(v=>v.date>=today)||pending[0];
    const dateLabel=v=>v.date===today?'Hoy':fmt174(v.date);
    el174('homeNextVisit').innerHTML=next
      ? '<p class="home-kicker">'+(next.start?'VISITA EN CURSO':next.date<today?'VISITA PENDIENTE':'PRÓXIMA VISITA')+'</p><h3>'+safe174(client174(next))+'</h3><p class="home-next-time">'+safe174(dateLabel(next))+' · '+safe174(next.time||'Sin hora')+' · '+safe174(status174(next))+'</p><p class="home-next-note">'+safe174(next.note||'Servicio técnico')+'</p><button type="button" class="home-primary" data-home-visit="'+safe174(next.id)+'">Abrir visita →</button>'
      : '<p class="home-kicker">PRÓXIMA VISITA</p><h3>Sin visitas pendientes</h3><p class="home-next-note">Consulta tu agenda'+(managers()?' o programa el próximo servicio.':'.')+'</p><button type="button" class="home-primary" data-home-go="visitas">Ver agenda →</button>';
    el174('homeClients').textContent=state.clients.length;
    el174('homeOpenVisits').textContent=pending.length;
    el174('homePendingReports').textContent=state.reports.filter(r=>r.estado!=='enviado').length;
    el174('homeEquipment').textContent='…';
    Promise.all(state.clients.map(c=>bmEquipments(c.id))).then(lists=>{
      if(sequence===home174Sequence)el174('homeEquipment').textContent=lists.reduce((n,list)=>n+list.length,0);
    }).catch(()=>{if(sequence===home174Sequence)el174('homeEquipment').textContent='—'});
    const day=visits.filter(v=>v.date===today);
    const statusClass=v=>v.cancel?'cancelled':v.end?'done':v.start?'running':'planned';
    el174('homeAgenda').innerHTML=day.length?day.slice(0,5).map(v=>'<button class="home-agenda-row" type="button" data-home-visit="'+safe174(v.id)+'"><strong>'+safe174(v.time||'—')+'</strong><span class="home-agenda-client"><b>'+safe174(client174(v))+'</b><small>'+safe174(v.note||'Servicio técnico')+'</small></span><span class="home-status '+statusClass(v)+'">'+safe174(status174(v))+'</span></button>').join('')+(day.length>5?'<button type="button" class="home-link home-more" data-home-go="today">Ver las '+day.length+' visitas →</button>':''):'<div class="home-empty"><strong>No hay visitas programadas para hoy.</strong><p>Revisa los próximos servicios en la agenda.</p></div>';
    const reports=state.reports.filter(r=>String(r.fecha||'').slice(0,7)===month),sent=reports.filter(r=>r.estado==='enviado').length;
    const percentage=reports.length?Math.round(sent/reports.length*100):0;
    el174('homeProgress').innerHTML='<div class="home-ring" style="--progress:'+percentage+'%"><div><strong>'+percentage+'%</strong><small>Enviados</small></div></div><div class="home-progress-legend"><p><span class="home-dot done"></span><b>'+sent+'</b> Enviados</p><p><span class="home-dot waiting"></span><b>'+(reports.length-sent)+'</b> Por enviar</p><p class="home-total">'+reports.length+' reportes registrados</p></div>';
  }
  home174Box?.addEventListener('click',event=>{
    const visit=event.target.closest('[data-home-visit]');
    if(visit){go174('visitas');detail174(Number(visit.dataset.homeVisit));return}
    const control=event.target.closest('[data-home-go]');if(!control)return;
    const to=control.dataset.homeGo;
    if(to==='today'){go174('visitas');agenda174(getLocalToday());return}
    if(to==='pending'){go174('reportes');const filter=el174('reportFilter');if(filter){filter.value='guardado';renderReportesList()}el174('reportesList')?.scrollIntoView({block:'start'});return}
    go174(to);
  });
  el174('homeNewService')?.addEventListener('click',()=>go174('nuevo'));
  document.querySelector('[data-view="inicio"]')?.addEventListener('click',()=>stats174());
  function stats174(){
    const a=visible174();
    el174('visitStats').innerHTML=['Programada','En curso','Finalizada','Repuestos pendientes'].map((s,i)=>`<button type="button" data-goto="${i===3?'solicitudes':'visitas'}"><b>${i===3?requestList().reduce((n,v)=>n+v.parts.filter(p=>!p.closed).length,0):a.filter(v=>status174(v)===s).length}</b>${['Programadas','En curso','Finalizadas',s][i]}</button>`).join('');
    renderHome174();
  }
  el174('visitStats').onclick=e=>{let k=e.target.closest('button')?.dataset.goto;if(k)go174(k)};
  function agenda174(filter='all',month=getLocalToday().slice(0,7)){
    const tomorrow=new Date(Date.parse(getLocalToday()+'T12:00Z')+86400000).toISOString().slice(0,10);
    const list=visible174().filter(v=>filter==='all'||v.date===filter||status174(v)===filter||filter==='mes'&&v.date.startsWith(month)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
    visitBox.innerHTML=`<div class="vaRow">${managers()?'<button class="vaMain" id="plan174">＋ Programar visita</button>':''}<select aria-label="Mostrar visitas" id="filter174">${[['all','Todas las visitas'],[getLocalToday(),'Hoy'],[tomorrow,'Mañana'],['mes','Calendario mensual'],...['Programada','En curso','Finalizada','Cancelada'].map(x=>[x,x])].map(([k,n])=>`<option value="${k}" ${k===filter?'selected':''}>${n}</option>`).join('')}</select></div>
    ${filter==='mes'?`<section><input type="month" aria-label="Mes" id="month174" value="${month}"><div class="vaGrid">${'LMXJVSD'.split('').map(x=>'<strong>'+x+'</strong>').join('')}${'<span></span>'.repeat((new Date(month+'-01T12:00').getDay()+6)%7)}${Array.from({length:new Date(+month.slice(0,4),+month.slice(5),0).getDate()},(_,i)=>{let d=month+'-'+String(i+1).padStart(2,'0'),n=list.filter(v=>v.date===d).length;return `<button data-day="${d}" class="${n?'vaMain':''}">${i+1}${n?'<br>• '+n:''}</button>`}).join('')}</div></section>`:''}
    <p>${list.length} visitas · ATLAS R17.7 · Local</p>${list.map(v=>`<section><div class="vaRow"><strong>${fmt174(v.date)} · ${v.time}</strong><span>${status174(v)}</span></div><h3>${safe174(client174(v))}</h3><small>OV-${v.id} · ${safe174(technician174(v))}</small><p>${safe174(v.note)}</p><button data-open="${v.id}">Abrir visita →</button></section>`).join('')||'<section>Sin visitas para esta selección.</section>'}`;
    el174('plan174')?.addEventListener('click',()=>plan174());
    el174('filter174').onchange=e=>agenda174(e.target.value);
    if(el174('month174'))el174('month174').onchange=e=>agenda174('mes',e.target.value||month);
    visitBox.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>agenda174(b.dataset.day));
    visitBox.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>detail174(+b.dataset.open));
  }
  function plan174(v){
    if(!managers())return;
    visitBox.innerHTML=`<button id="back174">← Agenda</button><section><h3>${v?'Reprogramar':'Programar visita'}</h3><form id="form174"><label>Cliente y sede<select required id="vc" ${v?'disabled':''}><option value="">Selecciona un cliente</option>${state.clients.map(c=>`<option value="${safe174(c.id)}">${safe174(c.nombre)}</option>`).join('')}</select></label><div class="vaRow"><label>Fecha<input required type="date" id="vd" value="${v?.date||getLocalToday()}"></label><label>Hora<input required type="time" id="vt" value="${v?.time||'08:00'}"></label></div><label>Técnico<select required id="vu"></select></label><label>Motivo<textarea required id="vn">${safe174(v?.note)}</textarea></label><button class="vaMain">Guardar y asignar</button></form></section>`;
    el174('back174').onclick=()=>agenda174();
    if(v)el174('vc').value=cid174(v);
    function available(){
      const pick=el174('vu'),prior=pick.value||v&&owner(v);
      pick.replaceChildren();
      for(const [u,t] of technicians()){
        const busy=orders174().some(x=>x.id!==v?.id&&!x.end&&!x.cancel&&owner(x)===u&&x.date===el174('vd').value&&x.time===el174('vt').value);
        const opt=new Option(t.name+(busy?' · Ocupado a esta hora':''),u);opt.disabled=busy;pick.add(opt)
      }
      if(prior&&[...pick.options].some(o=>!o.disabled&&o.value===prior))pick.value=prior;
      if(!pick.selectedOptions.length||pick.selectedOptions[0].disabled)pick.selectedIndex=[...pick.options].findIndex(o=>!o.disabled)
    }
    el174('vd').onchange=el174('vt').onchange=available;available();
    el174('form174').onsubmit=e=>{
      e.preventDefault();const assigned=el174('vu').value,note=el174('vn').value.trim(),date=el174('vd').value,time=el174('vt').value;
      if(!note||!assigned||!managers())return toast('Revisa el motivo y el técnico.');
      if(orders174().some(x=>x.id!==v?.id&&!x.end&&!x.cancel&&owner(x)===assigned&&x.date===date&&x.time===time))return toast('El técnico está ocupado a esa hora.');
      const record={...(v||{id:Math.max(0,...orders174().map(x=>x.id))+1,parts:[],createdBy:atlasActor().user}),clientId:el174('vc').value,assigned,techName:el174('vu').selectedOptions[0].textContent,date,time,note};
      if(persist174(record)){agenda174();toast('Visita asignada a '+record.techName)}
    }
  }
  async function detail174(id){
    const v=visible174().find(x=>x.id===id);if(!v)return agenda174();
    const eq=await bmEquipments(cid174(v)),reports=state.reports.filter(r=>r.visitaMB173===id);
    visitBox.innerHTML=`<button id="back174">← Agenda</button><section><strong>OV-${id} · ${status174(v)}</strong><h3>${safe174(client174(v))}</h3>${fmt174(v.date)} · ${v.time} · ${safe174(technician174(v))}<p>${safe174(v.note)}</p>
    ${!v.start&&!v.end&&!v.cancel&&managers()?'<button id="move174">Reprogramar</button> <button id="cancel174">Cancelar visita</button>':''}
    ${isTech()&&!v.end&&!v.cancel?`<label>Equipo en el consultorio<select id="ve">${eq.map(q=>`<option value="${safe174(q.id)}">${safe174([q.nombre,q.marca,q.serie].filter(Boolean).join(' · '))}</option>`).join('')}<option value="">Ingresar manualmente</option></select></label><div class="vaRow">${['Preventivo','Correctivo','Diagnóstico','Instalación'].map((n,i)=>`<button class="vaMain" data-format="${['preventivo','correctivo','diagnostico','instalacion'][i]}">${n}</button>`).join('')}</div>`:''}
    <p>${v.start?'Inicio · '+safe174(v.start):''} ${v.end?'Fin · '+safe174(v.end):''}</p></section>
    <section><h3>Reportes individuales · ${reports.length}</h3>${reports.map((r,i)=>`<button data-detail="${i}">${safe174(r.nombreEquipo)} · ${safe174(r.numero)}</button>`).join(' ')}<p><button id="parts174">Solicitudes de repuestos</button></p>${isTech()&&reports.length&&!v.end&&!v.cancel?'<button id="finish174" class="vaMain">Finalizar visita</button>':''}</section>`;
    el174('back174').onclick=()=>agenda174();
    el174('parts174').onclick=()=>{go174('solicitudes');parts174(id)};
    if(el174('move174'))el174('move174').onclick=()=>plan174(v);
    for(const [key,field] of [['cancel174','cancel'],['finish174','end']]){
      const b=el174(key);if(b)b.onclick=()=>{b.textContent='Confirmar · '+b.textContent;b.onclick=()=>{v[field]=stamp174();if(persist174(v))agenda174()}}
    }
    visitBox.querySelectorAll('[data-detail]').forEach(b=>b.onclick=()=>openDetalle(reports[b.dataset.detail].id));
    visitBox.querySelectorAll('[data-format]').forEach(b=>b.onclick=async()=>{
      v.start=v.start||stamp174();if(!persist174(v))return;
      await atlasDraftQueue;
      location.href='?'+new URLSearchParams({visita:id,equipo:el174('ve').value,tipo:b.dataset.format})
    })
  }
  function parts174(id,temp){
    const list=requestList();if(temp)list.unshift(temp);
    const v=list.find(x=>x.id===id)||list[0];
    partBox.innerHTML='<section><button class="vaMain" id="newRequest">＋ Solicitud sin visita</button></section>';
    if(v)partBox.insertAdjacentHTML('beforeend',`<section><label>Solicitud o visita<select id="vp">${list.map(x=>`<option value="${x.id}" ${x.id===v.id?'selected':''}>${requestRef(x)} · ${safe174(client174(x))} · ${fmt174(x.date)}</option>`).join('')}</select></label>
    ${v.parts.map((p,i)=>`<p>${safe174(p.equipment)} · ${+p.qty} × ${safe174(p.name)} · ${safe174(p.note)} · ${p.closed?'Atendida':'Pendiente'} ${managers()?`<button data-part="${i}">${p.closed?'Reabrir':'Marcar atendida'}</button>`:''}</p>`).join('')}
    ${v.parts.length?'<button id="download174">Descargar lista TXT</button> <button id="share174">Compartir</button>':''}</section>
    <section><h3>Agregar a la solicitud</h3><form id="request174"><label>Equipo<input required name="equipment"></label><label>Repuesto o servicio<input required name="name"></label><label>Cantidad<input name="qty" type="number" min="1" required value="1"></label><label>Referencia u observaciones<textarea name="note"></textarea></label><button class="vaMain">Agregar a la lista</button></form></section>`);
    el174('newRequest').onclick=newRequest;
    if(!v)return;
    el174('vp').onchange=e=>parts174(+e.target.value);
    el174('request174').onsubmit=e=>{e.preventDefault();const line=Object.fromEntries(new FormData(e.currentTarget));if(!line.name.trim()||!line.equipment.trim())return toast('Completa el equipo y el repuesto.');v.parts.push(line);if(saveRequest(v))parts174(v.id);else v.parts.pop()};
    partBox.querySelectorAll('[data-part]').forEach(b=>b.onclick=()=>{if(!managers())return;const p=v.parts[b.dataset.part];p.closed=!p.closed;if(saveRequest(v))parts174(v.id)});
    if(!v.parts.length)return;
    const text=['MB · Solicitud de cotización '+requestRef(v),client174(v),v.date,technician174(v),...v.parts.map(p=>p.equipment+' · '+p.qty+' × '+p.name+' · '+p.note+' · '+(p.closed?'Atendida':'Pendiente'))].join('\n');
    el174('download174').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));a.download='Repuestos-'+requestRef(v)+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
    el174('share174').onclick=async()=>{try{if(navigator.share)await navigator.share({text});else{await navigator.clipboard.writeText(text);toast('Lista copiada')}}catch(e){if(e.name!=='AbortError')toast('Usa Descargar lista para compartir el archivo.')}};
  }
  // Solicitudes independientes, sin generar visitas ficticias.
  const freeRequests=()=>JSON.parse(localStorage.getItem('biomind:parts-v1')||'[]');
  const requestList=()=>[...freeRequests().filter(allowed),...visible174()];
  const requestRef=v=>(v.independent?'SR-':'OV-')+Math.abs(v.id);
  function saveRequest(v){
    if(!allowed(v))return false;
    if(!v.independent)return persist174(v);
    try{
      const all=freeRequests(),i=all.findIndex(x=>x.id===v.id);
      if(i<0)all.unshift(v);else all[i]=v;
      localStorage.setItem('biomind:parts-v1',JSON.stringify(all));stats174();return true;
    }catch{toast('No se pudo guardar la solicitud.');return false}
  }
  function newRequest(){
    const box=el174('view-solicitudes');
    box.innerHTML='<section><h3>Solicitud sin visita</h3><label>Cliente<select id="requestClient"><option value="">Selecciona un cliente</option></select></label><button class="vaMain" id="requestNext">Agregar repuestos</button> <button id="requestBack">Volver</button></section>';
    const select=el174('requestClient');
    state.clients.forEach(c=>select.add(new Option(c.nombre,c.id)));
    el174('requestBack').onclick=()=>parts174();
    el174('requestNext').onclick=()=>{
      if(!select.value)return toast('Selecciona un cliente registrado.');
      const v={independent:true,id:-Date.now(),clientId:select.value,assigned:atlasActor().user,techName:atlasActor().name,date:getLocalToday(),parts:[]};
      parts174(v.id,v);
    };
  }

  function improveText(raw){
    const words={revision:'revisión',realizo:'realizó',tecnico:'técnico',valvula:'válvula',diagnostico:'diagnóstico',presion:'presión',conexion:'conexión',succion:'succión',instalacion:'instalación',lubricacion:'lubricación',optimas:'óptimas',optimos:'óptimos',funcionamieto:'funcionamiento',mantenimeinto:'mantenimiento',preventibo:'preventivo',verificacion:'verificación',realisa:'realiza',calibracion:'calibración',reparacion:'reparación',modulo:'módulo',electrico:'eléctrico',esterilizacion:'esterilización'};
    return raw.trim().split(/\n+/).map(line=>line.trim().replace(/[ \t]+/g,' ').replace(/\s+([,.;:])/g,'$1')
      .replace(/\b[a-z]+\b/gi,w=>words[w.toLowerCase()]||w)
      .replace(/^se hace (?:la )?revisión(?=\s|$)/iu,'Se realiza revisión')
      .replace(/^se cambia(n?) /i,'Se realiza el cambio de ')
      .replace(/^se revisa /i,'Se realiza revisión de ')
      .replace(/[,;]? +(se realiza[n]? |se verifica |se entrega |se procede |el equipo queda )/gi,(m,k,i,s)=>/(?:[.!?:]|\bno|\by|\bque|\bsi|\bni|\bse recomienda)$/i.test(s.slice(0,i))?' '+k:'. '+k)
      .replace(/([,;])(?=[a-záéíóú])/gi,'$1 ')
      .replace(/([^.!?])$/,'$1.').toLocaleUpperCase('es-CO')).join('\n');
  }
  function writing(field){
    const before=field.value.trim();
    if(!before)return toast('Escribe primero lo que observaste o realizaste.');
    const dlg=document.createElement('dialog');
    dlg.className='atlas-edit';
    dlg.innerHTML='<form method="dialog"><h3>Revisar redacción</h3><p>Confirma los datos técnicos y las referencias antes de aplicar.</p><textarea aria-label="Texto sugerido" rows="7"></textarea><div><button value="cancel">Cancelar</button> <button class="apply" value="apply">Aplicar texto</button></div></form>';
    const suggestion=dlg.querySelector('textarea');
    suggestion.value=improveText(before);
    dlg.onclose=()=>{
      if(dlg.returnValue==='apply'&&suggestion.value.trim()&&field.isConnected){
        const prior=field.value;field.value=suggestion.value.trim();
        field.dispatchEvent(new Event('input',{bubbles:true}));
        const undo=field.nextElementSibling?.querySelector('[data-undo]');
        if(undo){undo.hidden=false;undo.onclick=()=>{field.value=prior;field.dispatchEvent(new Event('input',{bubbles:true}));undo.hidden=true}}
      }
      dlg.remove();
    };
    document.body.append(dlg);dlg.showModal();
  }
  function attachWriting(){
    for(const key of ['f_trabajo','f_diagnostico','f_observaciones','batchWork','batchObs']){
      const field=el174(key);if(!field||field.disabled||field.dataset.writer)continue;
      field.dataset.writer='1';
      const row=document.createElement('div');row.className='atlas-write';
      row.innerHTML='<button type="button">Mejorar redacción</button> <button type="button" data-undo hidden>Deshacer</button>';
      row.firstChild.onclick=()=>writing(field);(field.closest("label")||field).after(row);
    }
  }
  attachWriting();
  const labelBox=el174('view-marquillas');
  el174('tabLabels').onclick=()=>{
    if(!managers())return;
    labelBox.innerHTML='<section><h3>Marquillas de mantenimiento</h3><p>Selecciona únicamente los equipos que requieren marquilla. Las fechas se pueden ajustar sin modificar el cronograma.</p><label>Cliente<select id="labelClient"><option value="">Selecciona un cliente</option></select></label><div id="labelRows"></div><button class="vaMain" id="printLabels" disabled>Imprimir selección</button></section>';
    const client=el174('labelClient'),rows=el174('labelRows'),print=el174('printLabels');
    state.clients.forEach(c=>client.add(new Option(c.nombre,c.id)));
    const month=x=>new Date(x+'-01T12:00:00').toLocaleDateString('es-CO',{month:'long',year:'numeric'}).replace(' de ',' ').toUpperCase();
    client.onchange=async()=>{
      rows.replaceChildren();print.disabled=true;const id=client.value;if(!id)return;
      const list=await bmEquipments(id);if(client.value!==id)return;
      if(!list.length)rows.textContent='Sin equipos registrados.';
      list.forEach(eq=>{
        const last=state.reports.filter(r=>r.clienteId===id&&r.equipoId===eq.id&&r.tipoMantenimiento==='preventivo').map(r=>r.fecha).sort().pop()?.slice(0,7)||String(eq.ultimo||'').slice(0,7);
        const plan=bmEquipmentPlan(eq).entries.filter(x=>x.type==='P'&&x.state==='P').map(x=>x.year+'-'+String(x.month).padStart(2,'0')).sort();
        const next=plan.find(x=>x>(last||'')&&x>=getLocalToday().slice(0,7))||'';
        const row=document.createElement('div');row.className='vaRow label-row';
        row.innerHTML='<label><input type="checkbox"> <span></span></label><label>Realizado<input type="month"></label><label>Próximo<input type="month"></label>';
        row.querySelector('span').textContent=[eq.nombre,eq.marca,eq.serie].filter(Boolean).join(' · ');
        const [check,a,b]=row.querySelectorAll('input');a.value=last;b.value=next;
        check.onchange=()=>print.disabled=!rows.querySelector(':checked');rows.append(row);
      });
    };
    print.onclick=()=>{
      const cards=[];
      for(const node of rows.querySelectorAll(':checked')){
        const [a,b]=[...node.closest('.label-row').querySelectorAll('[type=month]')].map(i=>i.value);
        if(!a||!b||a>=b)return toast('Revisa los meses de cada equipo seleccionado.');
        cards.push('<article><b>MB EQUIPOS BIOMÉDICOS</b><small>'+safe174(node.nextElementSibling.textContent)+'</small>REALIZADO '+month(a)+'<br>PRÓXIMO '+month(b)+'</article>');
      }
      if(!cards.length)return;
      const w=window.open('','_blank');if(!w)return toast('Permite ventanas emergentes para imprimir.');
      w.document.write('<!doctype html><html lang="es"><meta charset="utf-8"><title>Marquillas MB</title><style>@page{size:A4 landscape;margin:8mm}body{margin:0;display:flex;flex-wrap:wrap;align-content:flex-start}article{width:45mm;min-height:19mm;box-sizing:border-box;border:1px dashed #777;text-align:center;padding:2mm;break-inside:avoid;font:700 7.5pt/1.3 Arial}b,small{display:block;overflow-wrap:anywhere}b{color:#005EB8}</style><body>'+cards.join('')+'</body></html>');w.document.close();w.focus();w.print();
    };
  };

  function setup174(){
    el174('tabLabels').hidden=!managers();
    document.body.classList.toggle('tech174',isTech());
    el174('visitLabel').textContent=isTech()?'Mis visitas':'Programación de visitas';
    stats174();
    if(params173.has('orden')&&atlasActor()){go174('visitas');detail174(+params173.get('orden'));history.replaceState(null,'',location.pathname)}
  }
  window.addEventListener('session174',setup174);
  document.querySelector('[data-view="visitas"]').addEventListener('click',()=>agenda174());
  document.querySelector('[data-view="solicitudes"]').addEventListener('click',()=>parts174());
  document.querySelector('[data-view="reportes"]').addEventListener('click',stats174);
  const order173=JSON.parse(localStorage.getItem('agendaMB173')||'[]').find(x=>x.id===Number(params173.get('visita'))&&!x.end&&!x.cancel);
  const client173=order173?cid174(order173):null;
  const type173=params173.get('tipo'),eq173=params173.get('equipo');
  let linked173=false;
  async function enter173(){
    if(!order173||!['correctivo','preventivo','diagnostico','instalacion'].includes(type173))return;
    if(document.body.classList.contains('login-locked')){
      const watch=new MutationObserver(()=>{if(!document.body.classList.contains('login-locked')){watch.disconnect();enter173()}});
      watch.observe(document.body,{attributes:true,attributeFilter:['class']});return;
    }
    if(!isTech()||!allowed(order173)){go174('visitas');return}
    const link=document.createElement('a');
    link.href='?orden='+order173.id;
    link.textContent='← Volver a visita '+order173.id;
    link.style.cssText='display:block;padding:12px;background:#08665f;color:white;text-align:center;font-weight:bold';
    const view=document.getElementById('view-nuevo');
    link.onclick=async e=>{e.preventDefault();atlasDraftFlush();await atlasDraftQueue;location.replace(link.href)};
    view.prepend(link);
    document.getElementById('view-reportes').prepend(link.cloneNode(true));
    await atlasDraftRestore(atlasDraftUser());
    document.querySelector('.tab[data-view="nuevo"]').click();
    linked173=true;
    if(state.selectedClientId)return;
    state.selectedClientId=client173;renderClientPicker();await bmRefreshNewServiceEquipment();
    const pick=document.getElementById('bmPickEquipment');
    if(eq173){pick.value=eq173;pick.dispatchEvent(new Event('change',{bubbles:true}))}
    document.getElementById('f_tecnico').value=atlasActor().name;
    document.querySelector('input[name="tipoMant"][value="'+type173+'"]').click();
    setTipoMantenimiento(type173);bmRefreshChecklist();
    view.dispatchEvent(new Event('input'));
  }
  function atlasDraftUser(){try{const u=JSON.parse(bioSessionStore.getItem(SESSION_KEY)||'null')?.user;return u&&order173?u+'-visit-'+order173.id+'-'+eq173+'-'+type173:u||null;}catch{return null;}}
  function atlasDraftDb(mode,action){return new Promise((resolve,reject)=>{
    const req=indexedDB.open('atlas-service-drafts-v1',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('drafts');
    req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Base de borradores bloqueada'));
    req.onsuccess=()=>{const db=req.result;try{const tx=db.transaction('drafts',mode),op=action(tx.objectStore('drafts'));tx.oncomplete=()=>{db.close();resolve(op.result);};tx.onabort=tx.onerror=()=>{db.close();reject(tx.error);};}catch(e){db.close();reject(e);}};
  });}
  let atlasDraftOwner=null,atlasDraftBusy=false,atlasDraftLast='',atlasDraftQueue=Promise.resolve(),atlasDraftTimer=null,atlasDraftEpoch=0;
  const atlasDraftFields=['fecha','sede','estadoEquipo','nombreEquipo','marca','modelo','serie','diagnostico','trabajo','observaciones','tecnico','tecnicoTelefono','horaEntrada','horaSalida'].map(k=>'f_'+k).concat(['ve','pt','vf'].flatMap(k=>[1,2,3].map(n=>'m_'+k+n)));
  function atlasDraftStatus(t){const el=document.getElementById('atlasDraftStatus');if(el)el.textContent=t;}
  function atlasDraftCapture(){
    const fields=Object.fromEntries(atlasDraftFields.map(k=>[k,document.getElementById(k)?.value||'']));
    return {fields,client:state.selectedClientId,equipment:document.getElementById('bmPickEquipment')?.value||'',type:getTipoMantenimiento(),editing:state.editingReport?.id||null,repuestos:getRepuestos(),checklist:bmTakeChecklist(),photos:[...state.pendingPhotos],signatures:[signaturePads.sigTecnico.toDataUrl(),signaturePads.sigCliente.toDataUrl()]};
  }
  function atlasDraftHasContent(d){return !!(d.client||d.equipment||d.editing||d.type!=='correctivo'||d.photos.length||d.signatures.some(Boolean)||d.repuestos.length||Object.entries(d.fields).some(([k,v])=>v&&!['f_fecha','f_estadoEquipo'].includes(k))||d.checklist?.checks.some(x=>x.result)||d.checklist?.measurements.some(x=>x.value));}
  prepareLogout=()=>{
    clearTimeout(atlasDraftTimer);
    atlasDraftFlush();
    return atlasDraftQueue;
  };
  function atlasDraftFlush(){
    const user=atlasDraftUser();if(!user||user!==atlasDraftOwner||atlasDraftBusy||!document.getElementById('view-nuevo')?.classList.contains('active'))return;
    if(document.getElementById('btnGuardarReporte').disabled)return;
    try{const data=atlasDraftCapture(),serialized=JSON.stringify(data);if(serialized===atlasDraftLast)return;atlasDraftLast=serialized;const epoch=atlasDraftEpoch;
      atlasDraftQueue=atlasDraftQueue.catch(()=>{}).then(async()=>{if(epoch!==atlasDraftEpoch)return;if(atlasDraftHasContent(data)){await atlasDraftDb('readwrite',st=>st.put({data,at:Date.now()},user));if(epoch===atlasDraftEpoch&&atlasDraftOwner===user)atlasDraftStatus('Borrador guardado localmente · '+new Date().toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'}));}else await atlasDraftDb('readwrite',st=>st.delete(user));}).catch(()=>{if(epoch===atlasDraftEpoch){atlasDraftLast='';atlasDraftStatus('No se pudo guardar el borrador. Guarda el reporte manualmente.');}});
    }catch{atlasDraftStatus('No se pudo preparar el borrador.');}
  }
  function atlasDraftClear(){const user=atlasDraftOwner;if(!user)return;atlasDraftEpoch++;atlasDraftLast='';atlasDraftQueue=atlasDraftQueue.catch(()=>{}).then(()=>atlasDraftDb('readwrite',st=>st.delete(user))).catch(()=>atlasDraftStatus('No se pudo eliminar el borrador anterior.'));atlasDraftStatus('Sin borrador pendiente');}
  async function atlasDraftRestore(user){
    if(atlasDraftBusy)return;atlasDraftBusy=true;atlasDraftOwner=user;atlasDraftLast='';
    try{await atlasDraftQueue;const saved=await atlasDraftDb('readonly',st=>st.get(user));if(!saved||atlasDraftUser()!==user)return;
      if(!order173&&!confirm('Tienes un borrador guardado el '+new Date(saved.at).toLocaleString('es-CO')+'. ¿Recuperarlo?')){atlasDraftClear();return;}
      const d=saved.data;if(d.client&&!state.clients.some(c=>c.id===d.client))throw Error('El cliente del borrador ya no existe');
      const original=d.editing?state.reports.find(r=>r.id===d.editing):null;if(d.editing&&!original)throw Error('El reporte original ya no existe');
      state.editingReport=original;state.selectedClientId=d.client;renderClientPicker();await bmRefreshNewServiceEquipment();
      const picker=document.getElementById('bmPickEquipment');if(picker){if(d.equipment&&!Array.from(picker.options).some(o=>o.value===d.equipment))picker.add(new Option('Equipo del borrador',d.equipment));picker.value=d.equipment;}
      for(const [k,v] of Object.entries(d.fields)){const el=document.getElementById(k);if(el)el.value=v;}
      setTipoMantenimiento(d.type);bmDraftChecklistKey='';bmRefreshChecklist();
      if(d.checklist){const sel=document.getElementById('bmChecklistTemplate');if(sel&&Array.from(sel.options).some(o=>o.value===d.checklist.template)){sel.value=d.checklist.template;bmRenderChecks();document.querySelectorAll('#bmChecklistBody .bm-check-result').forEach((e,i)=>e.value=d.checklist.checks[i]?.result||'');document.querySelectorAll('#bmChecklistBody .bm-measure').forEach((e,i)=>e.value=d.checklist.measurements[i]?.value||'');}}
      document.getElementById('repuestosBody').innerHTML='';for(const p of d.repuestos)addRepuestoRow(p.codigo,p.repuesto,p.cantidad);if(!d.repuestos.length)addRepuestoRow();
      state.pendingPhotos=d.photos;renderPhotoGrid();
      await Promise.all([signaturePads.sigTecnico.restore(d.signatures[0]),signaturePads.sigCliente.restore(d.signatures[1])]);
      document.getElementById('btnGuardarReporte').textContent=original?'Guardar cambios':'Guardar reporte';document.getElementById('btnCancelarEdicionReporte').hidden=!original;refreshReportNumberPreview();atlasDraftLast=JSON.stringify(atlasDraftCapture());atlasDraftStatus('Borrador recuperado');
    }catch(e){atlasDraftStatus('No se pudo recuperar el borrador: '+e.message);}finally{atlasDraftBusy=false;}
  }
  function atlasDraftInit(){
    const view=document.getElementById('view-nuevo'),button=document.getElementById('btnGuardarReporte');
    const note=document.createElement('p');note.id='atlasDraftStatus';note.setAttribute('role','status');note.style.cssText='font-size:13px;color:#426674;margin:8px 0';note.textContent='Autoguardado local de borradores';button.parentElement.before(note);
    async function enter(){const user=atlasDraftUser();if(user&&user!==atlasDraftOwner)await atlasDraftRestore(user);
      if(!state.editingReport&&isTech()&&!document.getElementById('f_tecnico').value)document.getElementById('f_tecnico').value=atlasActor().name;
    }
    document.querySelector('.tab[data-view="nuevo"]')?.addEventListener('click',()=>{requestAnimationFrame(enter);});
    const schedule=()=>{clearTimeout(atlasDraftTimer);atlasDraftTimer=setTimeout(atlasDraftFlush,500);};
    for(const event of ['input','change','click','pointerup'])view.addEventListener(event,schedule);
    setInterval(()=>{if(view.classList.contains('active')){if(atlasDraftUser()!==atlasDraftOwner)enter();else atlasDraftFlush();}},2500);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)atlasDraftFlush();});window.addEventListener('pagehide',atlasDraftFlush);
  }

  // ---------- create report ----------
  document.getElementById('btnGuardarReporte').addEventListener('click', async ()=>{
    if(isTech()&&!state.editingReport)el174('f_tecnico').value=atlasActor().name;
    if(photosProcessing){toast('Espera a que terminen de procesarse las fotografías.');return;}
    if(linked173&&!state.editingReport&&state.selectedClientId!==client173){toast('Selecciona el cliente de la visita.');return}
    if(!state.selectedClientId){ toast('Selecciona o crea un cliente primero'); return; }
    const client = state.clients.find(c=>c.id===state.selectedClientId);
    const fecha=document.getElementById('f_fecha').value;
    const equipo=document.getElementById('f_nombreEquipo').value.trim();
    if(!fecha){toast('Selecciona la fecha del servicio');return;}
    if(!equipo){toast('Escribe el nombre del equipo');document.getElementById('f_nombreEquipo').focus();return;}
    if(getTipoMantenimiento()==='preventivo'){
      const checklist=bmTakeChecklist();
      if(checklist?.observationsOnly&&(!document.getElementById('f_trabajo').value.trim()||!document.getElementById('f_observaciones').value.trim()))return toast('Registra el trabajo y las observaciones de la incubadora.');
      if(!checklist || (!checklist.checks.length&&!checklist.observationsOnly)){
        toast('Selecciona el formato habilitado que corresponde al equipo. Los borradores no se pueden emitir.');
        document.getElementById('bmChecklistSection')?.scrollIntoView({behavior:'smooth',block:'center'});return;
      }
      const unanswered=[...document.querySelectorAll('#bmChecklistBody .bm-check-result')].filter(x=>!x.value);
      if(unanswered.length){toast('Completa el estado PASÓ, FALLÓ o N/A en todas las actividades del checklist.');unanswered[0].focus();return;}
    }
    const original=state.editingReport;
    if(original&&(original.clienteId!==state.selectedClientId||String(original.equipoId||'')!==String(document.getElementById('bmPickEquipment')?.value||'')||original.fecha!==fecha||original.tipoMantenimiento!==getTipoMantenimiento())){toast('Por ahora la edición conserva cliente, equipo vinculado, fecha y tipo para proteger el cronograma.');return;}
    const numeroReporte = original?original.numero:await nextReportNumber(client,fecha);
    if(!numeroReporte){toast('No se pudo generar el número de reporte.');return;}
    if(state.reports.some(r=>r.id!==original?.id&&(r.numero||'').trim().toLowerCase()===numeroReporte.toLowerCase())){
      toast('Ese número de reporte ya existe. Escribe uno diferente.');return;
    }
    const report = {
      ...(original||{}),
      ...(!original&&linked173&&state.selectedClientId===client173?{visitaMB173:order173.id}:{}),
      id: original?.id||uid(),
      clienteId: state.selectedClientId,
      equipoId: document.getElementById('bmPickEquipment')?.value || '',
      clienteNombre: client ? client.nombre : '',
      tipoMantenimiento: getTipoMantenimiento(),
      fecha: document.getElementById('f_fecha').value,
      numero: numeroReporte,
      sede: document.getElementById('f_sede').value.trim(),
      estadoEquipo: document.getElementById('f_estadoEquipo').value,
      nombreEquipo: document.getElementById('f_nombreEquipo').value.trim(),
      marca: document.getElementById('f_marca').value.trim(),
      modelo: document.getElementById('f_modelo').value.trim(),
      serie: document.getElementById('f_serie').value.trim(),
      diagnostico: document.getElementById('f_diagnostico').value.trim(),
      trabajo: document.getElementById('f_trabajo').value.trim(),
      mediciones: {
        voltajeEntrada: [document.getElementById('m_ve1').value.trim(), document.getElementById('m_ve2').value.trim(), document.getElementById('m_ve3').value.trim()],
        poloATierra: [document.getElementById('m_pt1').value.trim(), document.getElementById('m_pt2').value.trim(), document.getElementById('m_pt3').value.trim()],
        voltajeFuente: [document.getElementById('m_vf1').value.trim(), document.getElementById('m_vf2').value.trim(), document.getElementById('m_vf3').value.trim()]
      },
      repuestos: getRepuestos(),
      observaciones: document.getElementById('f_observaciones').value.trim(),
      tecnico: document.getElementById('f_tecnico').value.trim(),
      tecnicoTelefono: document.getElementById('f_tecnicoTelefono').value.trim(),
      checklistMB: bmTakeChecklist(),
      horaEntrada:document.getElementById('f_horaEntrada')?.value||'',horaSalida:document.getElementById('f_horaSalida')?.value||'',
      firmaTecnico: signaturePads.sigTecnico.toDataUrl(),
      firmaCliente: signaturePads.sigCliente.toDataUrl(),
      estado: 'guardado',
      photoCount: state.pendingPhotos.length,
      createdAt: original?.createdAt||Date.now()
    };
    const btn = document.getElementById('btnGuardarReporte');
    btn.disabled = true; btn.textContent = 'Guardando…';

    let photosOk = true;
    const storedPhotoKeys=[];
    const oldPhotoKeys=original?await photoKeys('photo:'+report.id+':'):[];
    const photoRevision=original?'rev-'+uid()+':':'';
    for(const photo of state.pendingPhotos){
      const key='photo:'+report.id+':'+photoRevision+storedPhotoKeys.length;
      if(await photoSet(key,photo)) storedPhotoKeys.push(key);
      else photosOk=false;
    }
    if(!photosOk){
      for(const key of storedPhotoKeys) await photoDelete(key);
      btn.disabled=false;
      btn.textContent='Guardar reporte';
      toast('No se guardó el reporte: revisa el almacenamiento de las fotos. Puedes intentarlo de nuevo.');
      return;
    }
    report.photoCount=storedPhotoKeys.length;
    report.photoKeys=storedPhotoKeys;
    // Reservamos el consecutivo antes de guardar el reporte para no reutilizarlo.
    const prefix=reportPrefix(client,fecha);
    const counterSaved=original||await storeSet('consecutivo:'+prefix,Number(numeroReporte.slice(prefix.length)));
    if(!counterSaved){
      for(const key of storedPhotoKeys) await photoDelete(key);
      btn.disabled=false;btn.textContent='Guardar reporte';
      toast('No se pudo reservar el número de reporte. Intenta otra vez.');
      return;
    }
    let ok = false;
    try{ ok = await storeSet('report:'+report.id, report); }
    catch(e){ console.error('Error guardando reporte', e); ok = false; }
    btn.disabled = false; btn.textContent = 'Guardar reporte';
    if(ok){
      for(const key of oldPhotoKeys)await photoDelete(key);
      atlasDraftClear();state.editingReport=null;document.getElementById('btnCancelarEdicionReporte').hidden=true;
      // Actualiza historial y última fecha del equipo vinculado, incluso si su serie es N/A.
      if(report.equipoId){
        try{
          const equipList=await bmEquipments(report.clienteId);
          const eq=equipList.find(x=>x.id===report.equipoId);
          if(eq){
            const isLatest=['correctivo','preventivo'].includes(report.tipoMantenimiento)&&(!eq.ultimo || report.fecha>=eq.ultimo);
            if(isLatest)eq.ultimo=report.fecha;
            // Un reporte guardado se refleja como realizado en el año y mes del servicio.
            if(['correctivo','preventivo'].includes(report.tipoMantenimiento)&&/^\d{4}-\d{2}-\d{2}$/.test(report.fecha)){
              const yr=report.fecha.slice(0,4),month=Number(report.fecha.slice(5,7));
              const kind=report.tipoMantenimiento==='preventivo'?'P':'C';
              eq.programacion=eq.programacion||{};
              eq.programacion[yr]={...(eq.programacion[yr]||{}),[month+'-'+kind]:'R'};
            }
            // Un correctivo nunca programa un preventivo. La fecha del siguiente
            // preventivo se consulta exclusivamente en eq.programacion.
            await bmSaveEquipments(report.clienteId,equipList);
          }
        }catch(err){console.warn('No se pudo actualizar cronograma automáticamente',err);}
      }
      if(report.visitaMB173&&linked173&&!original){
        linked173=false;
        btn.disabled=true;
        clearTimeout(atlasDraftTimer);
        atlasDraftOwner=null;
        await atlasDraftQueue;
        location.replace('?orden='+order173.id);
        return;
      }
      // reset form
      ['f_fecha','f_numero','f_sede','f_nombreEquipo','f_marca','f_modelo','f_serie',
       'f_diagnostico','f_trabajo','f_observaciones','f_tecnico','f_tecnicoTelefono',
       'm_ve1','m_ve2','m_ve3','m_pt1','m_pt2','m_pt3','m_vf1','m_vf2','m_vf3'].forEach(id=>document.getElementById(id).value='');
      document.getElementById('f_fecha').value=getLocalToday();
      document.getElementById('f_estadoEquipo').value='operativo';
      setTipoMantenimiento('correctivo');
      bmDraftChecklistKey='';bmRefreshChecklist();
      resetRepuestos();
      signaturePads.sigTecnico.clear();
      signaturePads.sigCliente.clear();
      state.selectedClientId = null;
      state.pendingPhotos = [];
      renderPhotoGrid();
      await loadReports();
      renderClientPicker();
      toast(original?'Cambios guardados':'Reporte guardado');
      document.querySelector('.tab[data-view="reportes"]').click();
    }else{
      for(const key of storedPhotoKeys) await photoDelete(key);
      toast('No se pudo guardar. Intenta de nuevo.');
    }
  });

  // ---------- detail modal ----------
  const modalDetalle = document.getElementById('modalDetalle');

  async function loadPhotosForReport(reportId){
    const prefix='photo:'+reportId+':';
    const record=state.reports.find(r=>r.id===reportId);
    const keys = Array.isArray(record?.photoKeys)?[...record.photoKeys]:await photoKeys(prefix);
    keys.sort((a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true}));
    const photos=[];
    for(const k of keys){
      const value=await photoGet(k);
      if(value) photos.push(value);
    }
    return photos;
  }

  async function atlasEditReport(r){
    if(photosProcessing)return;
    if(!confirm('¿Abrir este reporte para editar? Se reemplazará el borrador actual del formulario.'))return;
    try{
      const photos=await loadPhotosForReport(r.id);
      if(photos.length<(r.photoCount||0))throw Error('No se pudieron recuperar todas las fotografías originales');
      state.editingReport=r;state.selectedClientId=r.clienteId;
      modalDetalle.classList.remove('show');
      document.querySelector('.tab[data-view="nuevo"]').click();
      await bmRefreshNewServiceEquipment();
      const picker=document.getElementById('bmPickEquipment');if(picker){if(r.equipoId&&!Array.from(picker.options).some(o=>o.value===r.equipoId))picker.add(new Option('Equipo original',r.equipoId));picker.value=r.equipoId||'';}
      for(const k of ['fecha','numero','sede','estadoEquipo','nombreEquipo','marca','modelo','serie','diagnostico','trabajo','observaciones','tecnico','tecnicoTelefono','horaEntrada','horaSalida']){const el=document.getElementById('f_'+k);if(el)el.value=r[k]|| (k==='estadoEquipo'?'operativo':'');}
      for(const [key,prefix] of [['voltajeEntrada','ve'],['poloATierra','pt'],['voltajeFuente','vf']])for(let i=0;i<3;i++)document.getElementById('m_'+prefix+(i+1)).value=r.mediciones?.[key]?.[i]||'';
      setTipoMantenimiento(r.tipoMantenimiento||'correctivo');bmDraftChecklistKey='';bmRefreshChecklist();
      if(r.checklistMB){const sel=document.getElementById('bmChecklistTemplate');if(sel&&Array.from(sel.options).some(o=>o.value===r.checklistMB.template)){sel.value=r.checklistMB.template;bmRenderChecks();document.querySelectorAll('#bmChecklistBody .bm-check-result').forEach((e,i)=>e.value=r.checklistMB.checks?.[i]?.result||'');document.querySelectorAll('#bmChecklistBody .bm-measure').forEach((e,i)=>e.value=r.checklistMB.measurements?.[i]?.value||'');}}
      document.getElementById('repuestosBody').innerHTML='';for(const p of r.repuestos||[])addRepuestoRow(p.codigo,p.repuesto,p.cantidad);if(!r.repuestos?.length)addRepuestoRow();
      state.pendingPhotos=photos;renderPhotoGrid();
      await Promise.all([signaturePads.sigTecnico.restore(r.firmaTecnico),signaturePads.sigCliente.restore(r.firmaCliente)]);
      document.getElementById('btnGuardarReporte').textContent='Guardar cambios';
      document.getElementById('btnCancelarEdicionReporte').hidden=false;
      document.getElementById('f_numero').value=r.numero;
      toast('Editando reporte '+r.numero);
    }catch(e){toast('No se pudo abrir la edición: '+e.message);}
  }
  document.getElementById('btnCancelarEdicionReporte').addEventListener('click',()=>{
    if(!confirm('¿Descartar los cambios sin guardar?'))return;
    atlasDraftClear();
    state.editingReport=null;state.selectedClientId=null;state.pendingPhotos=[];
    for(const id of ['f_numero','f_sede','f_nombreEquipo','f_marca','f_modelo','f_serie','f_diagnostico','f_trabajo','f_observaciones','f_tecnico','f_tecnicoTelefono','f_horaEntrada','f_horaSalida','m_ve1','m_ve2','m_ve3','m_pt1','m_pt2','m_pt3','m_vf1','m_vf2','m_vf3']){const el=document.getElementById(id);if(el)el.value='';}
    document.getElementById('f_fecha').value=getLocalToday();document.getElementById('f_estadoEquipo').value='operativo';setTipoMantenimiento('correctivo');bmDraftChecklistKey='';bmRefreshChecklist();resetRepuestos();signaturePads.sigTecnico.clear();signaturePads.sigCliente.clear();renderPhotoGrid();renderClientPicker();
    document.getElementById('btnGuardarReporte').textContent='Guardar reporte';document.getElementById('btnCancelarEdicionReporte').hidden=true;document.querySelector('.tab[data-view="reportes"]').click();
  });

  async function openDetalle(id){
    const r = state.reports.find(x=>x.id===id);
    if(!r) return;
    state.currentDetailId = id;
    document.getElementById('modalDetalleContent').innerHTML = `
      <h2>${escapeHtml(getClientName(r))}</h2>
      <div class="detail-grid">
        <div class="detail-item"><div class="k">Tipo</div><div class="v">${atlasServiceLabel(r.tipoMantenimiento)}</div></div>
        <div class="detail-item"><div class="k">N.º de reporte</div><div class="v">${escapeHtml(r.numero)||'—'}</div></div>
        <div class="detail-item"><div class="k">Fecha</div><div class="v">${r.fecha? formatDate(r.fecha):'—'}</div></div>
        <div class="detail-item"><div class="k">Sede / ubicación</div><div class="v">${escapeHtml(r.sede)||'—'}</div></div>
         <div class="detail-item"><div class="k">Estado equipo</div><div class="v">${escapeHtml((r.estadoEquipo||'').replaceAll('_',' '))||'—'}</div></div>
         <div class="detail-item full"><div class="k">Equipo</div><div class="v">${escapeHtml(r.nombreEquipo)||'—'} · ${escapeHtml(r.marca)||''} ${escapeHtml(r.modelo)||''} · Serie ${escapeHtml(r.serie)||'—'}</div></div>
        <div class="detail-item full"><div class="k">Diagnóstico inicial</div><div class="v">${escapeHtml(r.diagnostico)||'—'}</div></div>
        <div class="detail-item full"><div class="k">Actividad realizada</div><div class="v">${escapeHtml(r.trabajo)||'—'}</div></div>
        <div class="detail-item full"><div class="k">Observaciones</div><div class="v">${escapeHtml(r.observaciones)||'—'}</div></div>
        <div class="detail-item"><div class="k">Técnico</div><div class="v">${escapeHtml(r.tecnico)||'—'}</div></div>
        <div class="detail-item"><div class="k">Tel. técnico</div><div class="v">${escapeHtml(r.tecnicoTelefono)||'—'}</div></div>
      </div>

      ${hasMediciones(r) ? `
      <div class="section-label">Mediciones</div>
      <table class="mediciones-table">
        <thead><tr><th style="text-align:left;">Elemento</th><th>1er</th><th>2do</th><th>3er</th></tr></thead>
        <tbody>
          <tr><td class="label">Voltaje entrada</td><td>${escapeHtml(r.mediciones.voltajeEntrada[0])||'—'}</td><td>${escapeHtml(r.mediciones.voltajeEntrada[1])||'—'}</td><td>${escapeHtml(r.mediciones.voltajeEntrada[2])||'—'}</td></tr>
          <tr><td class="label">Polo a tierra</td><td>${escapeHtml(r.mediciones.poloATierra[0])||'—'}</td><td>${escapeHtml(r.mediciones.poloATierra[1])||'—'}</td><td>${escapeHtml(r.mediciones.poloATierra[2])||'—'}</td></tr>
          <tr><td class="label">Voltaje de fuente</td><td>${escapeHtml(r.mediciones.voltajeFuente[0])||'—'}</td><td>${escapeHtml(r.mediciones.voltajeFuente[1])||'—'}</td><td>${escapeHtml(r.mediciones.voltajeFuente[2])||'—'}</td></tr>
        </tbody>
      </table>` : ''}

      ${r.repuestos && r.repuestos.length ? `
      <div class="section-label">Repuestos</div>
      <table class="mediciones-table">
        <thead><tr><th style="text-align:left;">Código</th><th style="text-align:left;">Repuesto</th><th>Cant.</th></tr></thead>
        <tbody>${r.repuestos.map(rp=>`<tr><td class="label">${escapeHtml(rp.codigo)||'—'}</td><td style="text-align:left;">${escapeHtml(rp.repuesto)||'—'}</td><td>${escapeHtml(rp.cantidad)||'—'}</td></tr>`).join('')}</tbody>
      </table>` : ''}

      ${r.checklistMB ? `<div class="section-label">Lista de chequeo</div><table class="mediciones-table"><thead><tr><th style="text-align:left">Actividad</th><th>Resultado</th></tr></thead><tbody>${(r.checklistMB.checks||[]).map(x=>`<tr><td class="label">${escapeHtml(x.text||'')}</td><td>${escapeHtml(x.result||'—')}</td></tr>`).join('')}${(r.checklistMB.measurements||[]).map(x=>`<tr><td class="label">${escapeHtml(x.label||'')}</td><td>${escapeHtml(x.value||'—')}</td></tr>`).join('')}</tbody></table>` : ''}

      <div class="section-label">Trazabilidad del servicio</div>
      <div class="detail-grid">
        <div class="detail-item"><div class="k">Creado por</div><div class="v">${escapeHtml(atlasAuditName(r))}</div></div>
        <div class="detail-item"><div class="k">Fecha y hora de creación</div><div class="v">${escapeHtml(atlasAuditDate(r.audit?.createdAt||r.createdAt))}</div></div>
        <div class="detail-item"><div class="k">Última modificación por</div><div class="v">${escapeHtml(r.audit?.modifiedBy?.name||'—')}</div></div>
        <div class="detail-item"><div class="k">Fecha de modificación</div><div class="v">${escapeHtml(atlasAuditDate(r.audit?.modifiedAt))}</div></div>
      </div>
      ${r.audit?.events?.length?`<details style="margin:8px 0"><summary>Historial de cambios (${r.audit.events.length})</summary>${r.audit.events.map(e=>`<div class="meta">${escapeHtml(e.action)} · ${escapeHtml(e.actor?.name||'—')} · ${escapeHtml(atlasAuditDate(e.at))}</div>`).join('')}</details>`:''}
      <div class="section-label">Fotografías</div>
      <div class="photo-grid" id="detailPhotoGrid"><span style="font-size:12.5px;color:var(--ink-soft);">Cargando fotos…</span></div>

      ${(r.firmaTecnico || r.firmaCliente) ? `
      <div class="section-label">Firmas</div>
      <div class="row2">
        <div>${r.firmaTecnico? `<img src="${r.firmaTecnico}" style="width:100%;border:1px solid var(--paper-line);border-radius:6px;">`:'<span style="font-size:12px;color:var(--ink-soft);">Sin firma</span>'}<div class="meta" style="margin-top:2px;">Técnico</div></div>
        <div>${r.firmaCliente? `<img src="${r.firmaCliente}" style="width:100%;border:1px solid var(--paper-line);border-radius:6px;">`:'<span style="font-size:12px;color:var(--ink-soft);">Sin firma</span>'}<div class="meta" style="margin-top:2px;">Cliente</div></div>
      </div>` : ''}

      <div class="btn-row" style="margin-top:16px;">
        <button class="btn btn-secondary" id="btnEditarReporte">Editar reporte</button><button class="btn btn-danger-outline" id="btnEliminarReporte">Eliminar</button>
        <button class="btn btn-secondary" id="btnCambiarEstadoReporte">${r.estado==='enviado'?'Marcar guardado':'Marcar enviado'}</button>
        ${r.checklistMB ? '<button class="btn btn-secondary" id="btnImprimirChecklistMB">Imprimir checklist MB</button>' : ''}
        <button class="btn btn-primary" id="btnAbrirEnviar">Generar PDF</button>
      </div>
      <button class="btn btn-ghost" id="btnCerrarDetalle" style="margin-top:6px;">Cerrar</button>
    `;
    modalDetalle.classList.add('show');

    loadPhotosForReport(id).then(photos=>{
      const grid = document.getElementById('detailPhotoGrid');
      if(!grid || state.currentDetailId!==id) return;
      if(photos.length === 0){
        grid.innerHTML = `<span style="font-size:12.5px;color:var(--ink-soft);">Sin fotos en este reporte.</span>`;
        return;
      }
      grid.innerHTML = photos.map(p=>`<div class="photo-thumb"><img src="${p}"></div>`).join('');
      grid.querySelectorAll('img').forEach(img=>img.addEventListener('click', ()=>openLightbox(img.src)));
    });

    document.getElementById('btnEditarReporte').addEventListener('click',()=>atlasEditReport(r));
    document.getElementById('btnCerrarDetalle').addEventListener('click', ()=>modalDetalle.classList.remove('show'));
    document.getElementById('btnImprimirChecklistMB')?.addEventListener('click',()=>bmPrintChecklistReport(r));
    document.getElementById('btnAbrirEnviar').addEventListener('click', ()=>{
      modalDetalle.classList.remove('show');
      atlasShareReport();
    });
    document.getElementById('btnCambiarEstadoReporte').addEventListener('click',async ()=>{
      const next=r.estado==='enviado'?'guardado':'enviado';
      if(next==='enviado' && !confirm('¿Confirmas que ya enviaste este reporte?')) return;
      const updated={...r,estado:next};
      if(!await storeSet('report:'+id,updated)){toast('No se pudo actualizar el estado');return;}
      modalDetalle.classList.remove('show');
      await loadReports();
      toast(next==='enviado'?'Reporte marcado como enviado':'Reporte marcado como guardado');
    });
    document.getElementById('btnEliminarReporte').addEventListener('click', async ()=>{
      if(!confirm('¿Seguro que deseas eliminar este reporte? Esta acción no se puede deshacer.')) return;
      if(!await storeDelete('report:'+id)){
        toast('No se pudo eliminar el reporte. Inténtalo de nuevo.');
        return;
      }
      const keys = await photoKeys('photo:'+id+':');
      for(const k of keys){await photoDelete(k);}
      modalDetalle.classList.remove('show');
      await loadReports();
      toast('Reporte eliminado');
    });
  }


  // Impresión fiel a la estructura del GT-FO-008 V00 (Excel MB), separando evidencias.
  // Función común para reporte individual, checklist y preventivos por lote.
  function bmMBPrintEsc(v){return escapeHtml(v==null?'':String(v));}
  function bmMBPrintCss(){return `<style id="bm-mb-v2-print">
  @page{size:A4 portrait;margin:8mm}
  .bm-mb-page{box-sizing:border-box;width:194mm;max-width:100%;height:280mm;margin:0 auto;background:#fff;color:#111;font-family:Arial,Helvetica,sans-serif;font-size:9.2px;line-height:1.25;display:flex;flex-direction:column;break-after:page;page-break-after:always;overflow:hidden}
  .bm-mb-page:last-child{break-after:auto;page-break-after:auto}
  .bm-mb-table{width:100%;table-layout:fixed;border-collapse:collapse;margin:0}
  .bm-mb-table td,.bm-mb-table th{border:1px solid #333;padding:2.2mm 1.7mm;vertical-align:middle;line-height:1.23;overflow-wrap:anywhere;font-weight:400}
  .bm-mb-table th{font-weight:700}
  .bm-mb-head td{height:20mm}
  .bm-mb-head .bm-mb-logo{padding:2mm;text-align:center;vertical-align:middle;width:31%}
  .bm-mb-logo img{display:block;margin:0 auto;width:42mm;height:auto;max-width:100%;max-height:22mm;object-fit:contain;object-position:center}
  .bm-mb-head .bm-mb-title{text-align:center;font-size:11px;font-weight:700;width:47%;line-height:1.3}
  .bm-mb-head .bm-mb-code{font-size:8.2px;width:22%;line-height:1.6;padding:1.5mm 2mm}
  .bm-mb-metadata td{padding:2.2mm 1.5mm;font-size:9px;height:7mm}
  .bm-mb-metadata .bm-mb-k{background:#f4f4f4;font-weight:700}
  .bm-mb-band{font-size:9px;font-weight:700;text-align:center;background:#ececec;border:1px solid #333;padding:1.7mm 2mm}
  .bm-mb-safety{font-size:8.2px;text-align:center;border:1px solid #333;border-top:0;padding:2.8mm 3mm;line-height:1.25}
  .bm-mb-checktable{font-size:9px}
  .bm-mb-checktable td,.bm-mb-checktable th{padding:1.2mm 1.1mm;line-height:1.16}
  .bm-mb-checktable th{text-align:center;background:#f3f3f3}
  .bm-mb-checktable td.bm-mb-mark{text-align:center;font-weight:700;font-size:10px}
  .bm-mb-section{flex-shrink:0;min-width:0}
  .bm-mb-long-ref{padding:2mm 1mm;text-align:center;font-size:8.4px;font-weight:700;border:1px solid #333;border-top:0}
  .bm-mb-long .bm-mb-checktable th,.bm-mb-long .bm-mb-checktable td{padding:1mm 1.2mm;line-height:1.15}
  .bm-mb-long .bm-mb-notes-grow{flex:0 1 auto;min-height:10mm}
  .bm-mb-long .bm-mb-notes-grow .bm-mb-note{min-height:10mm}
  .bm-mb-report:has(.bm-mb-checktable tbody tr:nth-child(31)){height:auto;min-height:280mm;overflow:visible}.bm-mb-report:has(.bm-mb-checktable tbody tr:nth-child(31)) .bm-mb-section{flex-shrink:1}
  .bm-mb-measures td,.bm-mb-measures th{padding:2.1mm 1.6mm;font-size:8.8px}
  .bm-mb-measures th{background:#f4f4f4;text-align:center}
  .bm-mb-note{border:1px solid #333;border-top:0;min-height:9mm;white-space:pre-wrap;overflow-wrap:anywhere;padding:2mm;font-size:9px;line-height:1.3}
  .bm-mb-notes-grow{flex:1 1 auto;min-height:12mm;display:flex;flex-direction:column}
  .bm-mb-notes-grow .bm-mb-note{flex:1 1 auto}
  .bm-mb-parts td,.bm-mb-parts th{padding:2mm 1.5mm;font-size:8.8px}
  .bm-mb-sign td{height:8mm;padding:1.3mm;font-size:8.4px}
  .bm-mb-sign .bm-mb-signature{height:15mm;vertical-align:bottom}
  .bm-mb-signature img{max-width:55mm;max-height:13mm;object-fit:contain}
  .bm-mb-photohead{text-align:center;border-bottom:1.5px solid #222;padding:3mm 0 4mm;font-size:13px;font-weight:700}
  .bm-mb-photosub{text-align:center;padding:3mm 1mm;font-size:9px}
  .bm-mb-photo-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3mm;align-content:start}
  .bm-mb-photo-item{border:1px solid #aeb7ba;margin:0;break-inside:avoid;page-break-inside:avoid;padding:1.5mm}
  .bm-mb-photo-item img{display:block;width:100%;height:101mm;object-fit:contain}
  .bm-mb-photo-item figcaption{font-size:8px;padding:1mm;text-align:center}
  .bm-mb-photos[data-count="1"] .bm-mb-photo-grid{grid-template-columns:1fr;max-width:160mm;margin:0 auto;width:100%}
  .bm-mb-photos[data-count="1"] img{height:185mm}
  .bm-mb-photos[data-count="2"] img{height:160mm}
  .bm-mb-photos[data-count="3"] .bm-mb-photo-item:last-child{grid-column:1/-1;max-width:48%;justify-self:center;width:100%}
  .bm-mb-photos[data-count="3"] img,.bm-mb-photos[data-count="4"] img{height:113mm}
  .bm-mb-photos[data-count="5"] .bm-mb-photo-grid,.bm-mb-photos[data-count="6"] .bm-mb-photo-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
  .bm-mb-photos[data-count="5"] img,.bm-mb-photos[data-count="6"] img{height:97mm}

  /* Fotografías realmente dentro de OBSERVACIONES y no como tabla independiente */
  .bm-mb-note.with-photos{display:flex;flex-direction:column;gap:1.5mm;padding:1.5mm 2mm;min-height:0}
  .bm-mb-note-text{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.22;flex:0 0 auto}
  .bm-mb-note.with-photos .bm-mb-inline-gallery{border:0;border-top:1px solid #777;padding:1mm 0 0;margin-top:auto;flex:0 0 auto}
  .bm-mb-note.with-photos .bm-mb-inline-gallery-title{font-size:8px;border:0;text-align:left;margin:0 0 1mm;padding:0}
  .bm-mb-note.with-photos .bm-mb-inline-gallery-grid{gap:1.5mm}
  .bm-mb-note.with-photos .bm-mb-inline-item img{height:28mm;object-fit:contain;border:1px solid #aaa;background:#fff}
  .bm-mb-inline-gallery[data-count="1"] .bm-mb-inline-item img{height:30mm}
  .bm-mb-inline-gallery[data-count="2"] .bm-mb-inline-item img{height:27mm}
  .bm-mb-inline-gallery[data-count="3"] .bm-mb-inline-item img{height:27mm}
  .bm-mb-inline-gallery[data-count="4"] .bm-mb-inline-gallery-grid{grid-template-columns:repeat(2,minmax(0,1fr));max-width:145mm;margin:0 auto}
  .bm-mb-inline-gallery[data-count="4"] .bm-mb-inline-item img{height:21mm}
  .bm-mb-inline-gallery-title{letter-spacing:.02em}
  .bm-mb-note.with-photos .bm-mb-inline-gallery-grid{max-width:158mm;margin:0 auto;width:100%}
  .bm-mb-report:has(.bm-mb-note.with-photos) .bm-mb-notes-grow{flex:1 1 auto;min-height:34mm}
  .bm-mb-report:has(.bm-mb-note.with-photos) .bm-mb-note{flex:1 1 auto}
  /* Registro fotográfico integrado en la ficha, según el formato de piezas de MB */
  .bm-mb-inline-gallery{flex:0 0 auto;border:1px solid #333;border-top:0;padding:1.1mm 1.3mm 1mm;min-height:0;background:#fff}
  .bm-mb-inline-gallery-title{text-align:center;font-weight:700;font-size:8.5px;border-bottom:1px solid #555;margin-bottom:1mm;padding-bottom:.7mm}
  .bm-mb-inline-gallery-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:2mm}
  .bm-mb-inline-gallery[data-count="1"] .bm-mb-inline-gallery-grid{grid-template-columns:1fr;max-width:75mm;margin:0 auto}
  .bm-mb-inline-gallery[data-count="2"] .bm-mb-inline-gallery-grid{grid-template-columns:repeat(2,minmax(0,1fr));max-width:150mm;margin:0 auto}
  .bm-mb-inline-item{margin:0;min-width:0;text-align:center;break-inside:avoid}
  .bm-mb-inline-item img{width:100%;height:29mm;display:block;object-fit:contain;border:1px solid #ddd}
  .bm-mb-inline-item figcaption{font-size:7.3px;line-height:1.1;padding:.7mm 0}
  .bm-mb-report:has(.bm-mb-inline-gallery) .bm-mb-notes-grow{min-height:8mm;flex:1 1 8mm}
  .bm-mb-report:has(.bm-mb-inline-gallery) .bm-mb-notes-grow .bm-mb-note{min-height:4mm;flex:1 1 auto}

  /* Registros fotográficos sin bloques exageradamente grandes */
  .bm-mb-photos[data-count="1"] .bm-mb-photo-grid{max-width:100mm;margin:0 auto}
  .bm-mb-photos[data-count="1"] img{height:75mm}
  .bm-mb-photos[data-count="2"] img{height:86mm}
  .bm-mb-photos[data-count="3"] img,.bm-mb-photos[data-count="4"] img{height:88mm}
  .bm-mb-photos[data-count="5"] img,.bm-mb-photos[data-count="6"] img{height:80mm}
  .bm-mb-print-controls{padding:10px;margin:5px auto;max-width:950px;font:13px Arial;background:#e6f0f2;display:flex;gap:10px;align-items:center}
  .bm-mb-print-controls button{border:1px solid #267081;padding:9px 12px;background:#fff;cursor:pointer;border-radius:5px}
  @media print{.bm-mb-report{height:auto;min-height:272mm;overflow:visible}.bm-mb-report .bm-mb-notes-grow{flex:1 0 auto}.bm-mb-report .bm-mb-note{min-height:9mm;overflow:visible}.bm-mb-report:not(.bm-mb-long):not(:has(.bm-mb-checktable tbody tr:nth-child(31))) .bm-mb-notes-grow{min-height:22mm}}
  @media screen{.bm-mb-page{border:1px solid #d4dadd;box-shadow:0 4px 20px #0002;margin:12px auto}.bm-mb-print-document{background:#f1f5f7;padding:8px}}
  @media print{html,body{margin:0!important;padding:0!important;background:#fff!important}.bm-mb-print-controls{display:none!important}.bm-mb-print-document{background:white!important;padding:0!important}.bm-mb-page{border:0!important;box-shadow:none!important;margin:0!important} .bm-mb-page table{break-inside:avoid;page-break-inside:avoid}.bm-mb-checktable tr{break-inside:avoid;page-break-inside:avoid}}
  
  /* ATLAS V6.3: identidad visual MB para preventivos individuales y por lote. */
  .bm-mb-page{color:#182a38;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
  .bm-mb-table td,.bm-mb-table th,.bm-mb-band,.bm-mb-note,.bm-mb-safety,.bm-mb-long-ref{border-color:#a0adb7;}
  .bm-mb-head .bm-mb-title{color:#21465e;letter-spacing:.025em;font-size:12px;}
  .bm-mb-head .bm-mb-code{color:#36566e;background:#f7f9fa;}
  .bm-mb-metadata .bm-mb-k{background:#f1f5f7;color:#344c60;}
  .bm-mb-band,.bm-mb-checktable th,.bm-mb-measures th,.bm-mb-parts th{background:#e7eef3;color:#21465e;font-weight:700;}
  .bm-mb-band{letter-spacing:.025em;}
  .bm-mb-safety{background:#f7f9fa;color:#4a5964;}
  .bm-mb-checktable tbody tr:nth-child(even){background:#f7f9fa;}
  .bm-mb-checktable td.bm-mb-mark{color:#21465e;}
  .bm-mb-note{color:#182a38;}
  .bm-mb-photohead{color:#21465e;border-color:#9bafbd;letter-spacing:.035em;}
  .bm-mb-photosub,.bm-mb-photo-item figcaption{color:#36566e;}
  .bm-mb-photo-item{border-color:#b9c6cf;}
  @media screen{.bm-mb-report{height:auto;min-height:280mm;overflow:visible;}}
</style>`;}
  function bmMBPreventivePages(record,client,photos,options={}){
    const e=bmMBPrintEsc,cl=record.checklistMB||{checks:[],measurements:[]};
    const cn=client||{};
    const docLogo=BM_PRINT_LOGO||document.querySelector('.login-mobile-logo img')?.src||'';
    const date=record.fecha?String(record.fecha).split('-').reverse().join('/'):'—';
    const clear=(v)=>v==null||v===''?'&nbsp;':e(v);
    const rowChecks=(cl.checks||[]).map(x=>`<tr><td>${clear(x.section)}</td><td>${clear(x.action)}</td><td>${clear(x.text)}</td><td class="bm-mb-mark">${x.result==='PASÓ'?'X':''}</td><td class="bm-mb-mark">${x.result==='FALLÓ'?'X':''}</td><td class="bm-mb-mark">${x.result==='N/A'?'X':''}</td></tr>`).join('');
    const measureRows=(cl.measurements||[]).map(x=>`<tr><td>${clear(x.label)}</td><td>${clear(x.value)}</td><td>&nbsp;</td><td>&nbsp;</td></tr>`);
    const general=record.mediciones||{};
    if(!measureRows.length && ['voltajeEntrada','poloATierra','voltajeFuente'].some(k=>(general[k]||[]).some(Boolean))){
      for(const [key,label] of [['voltajeEntrada','Voltaje entrada'],['poloATierra','Polo a tierra'],['voltajeFuente','Voltaje de fuente']]){
        const v=general[key]||[];if(v.some(Boolean))measureRows.push(`<tr><td>${e(label)}</td>${[0,1,2].map(i=>`<td>${clear(v[i])}</td>`).join('')}</tr>`);
      }
    }
    const parts=(record.repuestos||[]).map(x=>`<tr><td>${clear(x.codigo)}</td><td>${clear(x.repuesto)}</td><td>${clear(x.cantidad)}</td></tr>`).join('')||'<tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>';
    const technicianName=record.tecnico||'';
    const clientName=record.clienteNombre||cn.nombre||'';
    const notes=[record.diagnostico?`Diagnóstico: ${record.diagnostico}`:'',record.trabajo?`Actividad realizada: ${record.trabajo}`:'',record.observaciones||''].filter(Boolean).join('\n');
    const actualPhotos=(photos||[]).filter(p=>typeof p==='string'&&p.startsWith('data:image/'));
    const inlinePossible=false; // Evidencias siempre en anexo independiente.
    const gallery=inlinePossible?`<div class="bm-mb-inline-gallery" data-count="${actualPhotos.length}"><div class="bm-mb-inline-gallery-title">EVIDENCIA FOTOGRÁFICA</div><div class="bm-mb-inline-gallery-grid">${actualPhotos.map((p,i)=>`<figure class="bm-mb-inline-item"><img src="${p}" alt="Evidencia ${i+1}"><figcaption>Fotografía ${i+1}</figcaption></figure>`).join('')}</div></div>`:'';
    const safeText='Antes de realizar cualquier tipo de intervención desconecte el cable de alimentación del equipo y asegúrese de que el dispositivo no se encuentre conectado a una toma de corriente alterna o con batería.';
    let report=`<section class="bm-mb-page bm-mb-report"><div class="bm-mb-section">
      <table class="bm-mb-table bm-mb-head"><tr><td class="bm-mb-logo">${docLogo?`<img src="${docLogo}" alt="MB Equipos Biomédicos">`:'MB Equipos Biomédicos'}</td><td class="bm-mb-title">LISTA DE CHEQUEO<br>MANTENIMIENTO PREVENTIVO</td><td class="bm-mb-code"><b>CÓD.</b> ${e(cl.formCode||'GT-FO-008 V00')}<br>Página 1 de ${inlinePossible?1:(actualPhotos.length?1+Math.ceil(actualPhotos.length/6):1)}</td></tr></table>
      <table class="bm-mb-table bm-mb-metadata"><colgroup><col style="width:14%"><col style="width:18%"><col style="width:17%"><col style="width:18%"><col style="width:16%"><col style="width:17%"></colgroup><tr><td class="bm-mb-k">FECHA</td><td>${date}</td><td class="bm-mb-k">HORA ENTRADA</td><td>${clear(record.horaEntrada)}</td><td class="bm-mb-k">HORA SALIDA</td><td>${clear((record.fechaSalida&&record.fechaSalida!==record.fecha?record.fechaSalida+' ':'')+(record.horaSalida||''))}</td></tr><tr><td class="bm-mb-k">N.º SERVICIO</td><td>${clear(record.numero)}</td><td class="bm-mb-k">ENTIDAD</td><td colspan="3">${clear(clientName)}</td></tr><tr><td class="bm-mb-k">CIUDAD</td><td>${clear(cn.ciudad)}</td><td class="bm-mb-k">EQUIPO</td><td>${clear(record.nombreEquipo)}</td><td class="bm-mb-k">MARCA</td><td>${clear(record.marca)}</td></tr><tr><td class="bm-mb-k">MODELO</td><td colspan="2">${clear(record.modelo)}</td><td class="bm-mb-k">SERIE</td><td colspan="2">${clear(record.serie||'N/A')}</td></tr></table>
      <div class="bm-mb-safety">${e(safeText)}</div>
      <table class="bm-mb-table bm-mb-checktable"><colgroup><col style="width:12%"><col style="width:17%"><col style="width:50%"><col style="width:7%"><col style="width:7%"><col style="width:7%"></colgroup><thead><tr><th>PARTE DEL EQUIPO</th><th>ACTIVIDAD</th><th>COMPONENTE / VERIFICACIÓN</th><th>PASÓ</th><th>FALLÓ</th><th>N/A</th></tr></thead><tbody>${rowChecks||'<tr><td colspan="6">Formato sin actividades predefinidas. Consulte el trabajo y las observaciones registrados.</td></tr>'}</tbody></table>
      <div class="bm-mb-band">MEDICIONES</div><table class="bm-mb-table bm-mb-measures"><tr><th style="width:40%;text-align:left">Elemento</th><th>1er valor</th><th>2do valor</th><th>3er valor</th></tr>${measureRows.join('')||'<tr><td colspan="4">Sin mediciones especificadas en la plantilla original</td></tr>'}</table>
      </div>
      <div class="bm-mb-notes-grow"><div class="bm-mb-band">OBSERVACIONES Y ACTIVIDAD REALIZADA</div><div class="bm-mb-note${inlinePossible?' with-photos':''}"><div class="bm-mb-note-text">${e(notes)||'&nbsp;'}</div>${gallery}</div></div>
      <div class="bm-mb-section"><div class="bm-mb-band">REPUESTOS O MATERIALES UTILIZADOS</div><table class="bm-mb-table bm-mb-parts"><tr><th style="width:22%">CÓDIGO</th><th>REPUESTO</th><th style="width:15%">CANT.</th></tr>${parts}</table>
      <table class="bm-mb-table bm-mb-sign"><tr><td style="width:18%"><b>NOMBRE TÉCNICO</b></td><td style="width:32%">${clear(technicianName)}</td><td style="width:18%"><b>NOMBRE CLIENTE</b></td><td style="width:32%">${clear(clientName)}</td></tr><tr><td><b>FIRMA</b></td><td class="bm-mb-signature">${record.firmaTecnico?`<img src="${record.firmaTecnico}" alt="Firma del técnico">`:'&nbsp;'}</td><td><b>FIRMA</b></td><td class="bm-mb-signature">${record.firmaCliente?`<img src="${record.firmaCliente}" alt="Firma del cliente">`:'&nbsp;'}</td></tr></table>${atlasOrderFooter(record)}</div>
    </section>`;
    if(!inlinePossible && actualPhotos.length){
      for(let offset=0;offset<actualPhotos.length;offset+=6){
        const group=actualPhotos.slice(offset,offset+6);
        report+=`<section class="bm-mb-page bm-mb-photos" data-count="${group.length}"><div class="bm-mb-photohead">REGISTRO FOTOGRÁFICO · MB EQUIPOS BIOMÉDICOS</div><div class="bm-mb-photosub">${clear(clientName)} · ${clear(record.nombreEquipo)} · ${clear(record.numero)}</div><div class="bm-mb-photo-grid">${group.map((p,i)=>`<figure class="bm-mb-photo-item"><img src="${p}" alt="Evidencia ${offset+i+1}"><figcaption>Fotografía ${offset+i+1}</figcaption></figure>`).join('')}</div></section>`;
      }
    }
    return report;
  }
  // Los checklists de unidad odontológica pueden superar 60 actividades.
  // División explícita para impedir primera hoja en blanco, firmas huérfanas o celdas cortadas.
  function bmMBLongPreventivePages(record, client, photos){
    const original=bmMBPreventivePages(record,client,[],{});
    const holder=document.createElement('div');holder.innerHTML=original;
    const page=holder.querySelector('.bm-mb-report');
    if(!page)return original;
    const table=page.querySelector('.bm-mb-checktable');
    const rows=[...table.querySelectorAll('tbody tr')].map(r=>r.outerHTML);
    const chunks=[];
    if(rows.length>55){let cursor=0;while(rows.length-cursor>14){const take=Math.min(26,rows.length-cursor-14);chunks.push(rows.slice(cursor,cursor+take));cursor+=take;}if(cursor<rows.length)chunks.push(rows.slice(cursor));}
    else{const size=Math.ceil(rows.length/2);for(let i=0;i<rows.length;i+=size)chunks.push(rows.slice(i,i+size));}
    const originalHead=page.querySelector('.bm-mb-head');
    const metadata=page.querySelector('.bm-mb-metadata')?.outerHTML||'';
    const safety=page.querySelector('.bm-mb-safety')?.outerHTML||'';
    const measures=page.querySelector('.bm-mb-measures');
    const measuresBand=measures?.previousElementSibling;
    const measurements=(measuresBand?.outerHTML||'')+(measures?.outerHTML||'');
    const notes=page.querySelector('.bm-mb-notes-grow')?.outerHTML||'';
    const sections=page.querySelectorAll('.bm-mb-section');
    const signatures=sections.length>1?sections[sections.length-1].outerHTML:'';
    const tableStart=table.outerHTML.split('<tbody>')[0]+'<tbody>';
    const count=chunks.length+Math.ceil((photos||[]).filter(p=>typeof p==='string'&&p.startsWith('data:image/')).length/6);
    let result=chunks.map((chunk,i)=>{
      let header=originalHead.outerHTML;
      header=header.replace(/Página 1 de \d+/,'Página '+(i+1)+' de '+count);
      const continuation=i?`<div class="bm-mb-long-ref">${bmMBPrintEsc(record.nombreEquipo||'Equipo')} · ${bmMBPrintEsc(record.numero||'Pendiente')} · CONTINUACIÓN DE LISTA DE CHEQUEO · ${i+1}/${count}</div>`:'';
      const tableMarkup=tableStart+chunk.join('')+'</tbody></table>';
      const final=i===chunks.length-1;
      return `<section class="bm-mb-page bm-mb-report bm-mb-long"><div class="bm-mb-section">${header}${i===0?metadata+safety:continuation}${tableMarkup}${final?measurements:''}</div>${final?notes+signatures:''}</section>`;
    }).join('');
    if(photos&&photos.length){
      const gallery=document.createElement('div');gallery.innerHTML=bmMBPreventivePages(record,client,photos,{});
      result+=[...gallery.querySelectorAll('.bm-mb-photos')].map(el=>el.outerHTML).join('');
    }
    return result;
  }

  function atlasFileName(...parts){return parts.map(v=>String(v||'').normalize('NFC').replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').trim().toUpperCase()).filter(Boolean).join(' - ');}
  function atlasReportName(r,c){const d=String(r?.fecha||'').slice(0,10);return atlasFileName(c?.nombre||r?.clienteNombre||'CLIENTE',r?.tipoMantenimiento==='diagnostico'?'REPORTE DE DIAGNÓSTICO':r?.tipoMantenimiento==='instalacion'?'INSTALACIÓN':r?.tipoMantenimiento==='preventivo'?'REPORTE PREVENTIVO':'REPORTE CORRECTIVO',/^\d{4}-\d{2}-\d{2}$/.test(d)?d.split('-').reverse().join('-'):d);}
  function atlasShareControls(win,name,selector,landscape=''){
    if(!win)return;
    const install=()=>{
      const doc=win.document;if(doc.querySelector('.atlas-pdf-controls'))return;doc.title=name;const bar=doc.createElement('div');bar.className='atlas-pdf-controls';bar.style.cssText='display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:center;padding:12px;background:#e9f5f5;font:14px Arial;color:#174774';
      const status=doc.createElement('span');status.textContent='';
      const make=doc.createElement('button');make.textContent='Preparar PDF';const send=doc.createElement('button');send.textContent='Compartir por WhatsApp';send.disabled=true;const down=doc.createElement('button');down.textContent='Descargar PDF';down.disabled=true;
      for(const b of [make,send,down])b.style.cssText='border:1px solid #087e89;border-radius:6px;background:white;color:#174774;padding:9px 12px;font-weight:bold';
      const print=doc.createElement('button');print.textContent='Abrir PDF para imprimir';print.style.cssText=make.style.cssText;print.disabled=true;print.onclick=()=>{if(!pdfBlob)return;const url=win.URL.createObjectURL(pdfBlob);const a=doc.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';doc.body.append(a);a.click();a.remove();setTimeout(()=>win.URL.revokeObjectURL(url),120000);};bar.append(print,down,send,status,make);for(const old of doc.querySelectorAll('.bm-mb-print-controls,.print-actions,.atlas-print-fallback,.actions'))old.style.display='none';doc.body.prepend(bar);const style=doc.createElement('style');style.textContent='@media print{.atlas-pdf-controls{display:none!important}}';doc.head.append(style);
      let file=null, pdfBlob=null;
      function load(src){return new Promise((resolve,reject)=>{const el=doc.createElement('script');let timer=setTimeout(()=>{el.remove();reject(new Error('Tiempo agotado al cargar la herramienta PDF'));},25000);el.src=src;el.onload=()=>{clearTimeout(timer);resolve()};el.onerror=()=>{clearTimeout(timer);reject(new Error('No se pudo cargar la herramienta PDF'))};doc.head.append(el);});}
      async function library(urls,ready){if(ready())return;let error;for(const url of urls){try{await load(url);if(ready())return;}catch(e){error=e;}}throw error||new Error('Biblioteca PDF no disponible');}
      function download(){if(!pdfBlob)return;const a=doc.createElement('a');const url=win.URL.createObjectURL(pdfBlob);a.href=url;a.download=name+'.pdf';doc.body.append(a);a.click();a.remove();setTimeout(()=>win.URL.revokeObjectURL(url),60000);}
      make.onclick=async()=>{make.disabled=true;status.textContent='Generando PDF…';try{
        await library(['https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js','https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'],()=>typeof win.html2canvas==='function');
        await library(['https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js','https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.2/jspdf.umd.min.js'],()=>typeof win.jspdf?.jsPDF==='function');
        const pages=[...doc.querySelectorAll(selector)];if(!pages.length)throw new Error('No hay páginas para exportar');
        await Promise.all([...doc.images].map(im=>im.decode?im.decode().catch(()=>{}):Promise.resolve()));
        const format=landscape==='a3'?'a3':'a4';const pdf=new win.jspdf.jsPDF({orientation:landscape?'landscape':'portrait',unit:'mm',format,compress:true});
        const pw=pdf.internal.pageSize.getWidth(),ph=pdf.internal.pageSize.getHeight(),margin=landscape?8:8;
        for(let i=0;i<pages.length;i++){
          const el=pages[i], old=el.getAttribute('style');
          const widthMm=landscape==='a3'?404:landscape?(el.classList.contains('sheet')?287:280):(el.classList.contains('portrait')?192:194);
          const widthPx=Math.round(widthMm*96/25.4);
          const oldRoot=doc.documentElement.getAttribute('style'),oldBody=doc.body.getAttribute('style');
          let canvas;
          try{
            doc.documentElement.style.setProperty('min-width',widthPx+'px','important');
            doc.body.style.setProperty('min-width',widthPx+'px','important');
            el.style.setProperty('width',widthPx+'px','important');
            el.style.setProperty('max-width','none','important');
            el.style.setProperty('box-shadow','none','important');
            el.style.setProperty('overflow','visible','important');
            el.style.setProperty('margin','0','important');
            if(el.classList.contains('bm-corrective-document')){el.style.setProperty('min-height','272mm','important');el.style.setProperty('display','flex','important');el.style.setProperty('flex-direction','column','important');}
            if(el.classList.contains('bm-mb-page'))el.style.setProperty('height','auto','important');
            const height=Math.ceil(Math.max(el.scrollHeight,el.offsetHeight));
            canvas=await win.html2canvas(el,{scale:Math.min(1.6,Math.sqrt(3000000/(widthPx*height))),backgroundColor:'#ffffff',useCORS:true,windowWidth:Math.max(1200,widthPx+40),windowHeight:Math.max(1200,height+40),height,width:widthPx,scrollX:0,scrollY:0,onclone(cloned){cloned.documentElement.style.setProperty('min-width',widthPx+'px','important');cloned.body.style.setProperty('min-width',widthPx+'px','important');}});
          }finally{
            for(const [node,value] of [[el,old],[doc.documentElement,oldRoot],[doc.body,oldBody]]){if(value===null)node.removeAttribute('style');else node.setAttribute('style',value);}
          }
          if(!canvas.width||!canvas.height)throw new Error('Página PDF vacía');
          if(i)pdf.addPage(format,landscape?'landscape':'portrait');
          const ratio=Math.min((pw-margin*2)/canvas.width,(ph-margin*2)/canvas.height);
          const w=canvas.width*ratio,h=canvas.height*ratio;
          const jpeg=canvas.toDataURL('image/jpeg',0.92);if(!jpeg.startsWith('data:image/jpeg'))throw new Error('No se pudo convertir la página en imagen');pdf.addImage(jpeg,'JPEG',(pw-w)/2,margin,w,h);canvas.width=1;canvas.height=1;

        }
        pdfBlob=pdf.output('blob');if(!pdfBlob.size)throw new Error('PDF vacío');try{file=new win.File([pdfBlob],name+'.pdf',{type:'application/pdf'});}catch(e){file=null;}send.disabled=false;down.disabled=false;print.disabled=false;status.textContent='PDF listo. Selecciona WhatsApp en el menú de compartir.';
      }catch(e){status.textContent='No se pudo generar el PDF automáticamente. Usa Imprimir / Guardar PDF. '+e.message;}finally{make.disabled=false;}};
      down.onclick=download;
      send.onclick=async()=>{if(!pdfBlob)return;try{if(file&&win.navigator.canShare?.({files:[file]})){await win.navigator.share({files:[file],title:name});}else{download();status.textContent='PDF descargado. Adjúntalo en Gmail, WhatsApp u otra aplicación.';}}catch(e){if(e.name!=='AbortError'){download();status.textContent='PDF descargado. Adjúntalo en WhatsApp.';}}};
      make.click();
    };if(win.document.readyState==='complete')install();else{win.addEventListener('load',install,{once:true});setTimeout(()=>{if(!win.closed)install();},2500);}
  }

  function bmMBPrintPreventive(records,shareOnly=false){
    const name=atlasReportName(records[0]?.record,records[0]?.client);
    const body=records.map(x=>(x.record?.checklistMB?.checks?.length||0)>30?bmMBLongPreventivePages(x.record,x.client,x.photos||[]):bmMBPreventivePages(x.record,x.client,x.photos||[])).join('');
    // Conservar los campos de GT-FO-008; nunca recortar firmas ni resultados para meter las fotos.
    const fitScript=`<script>
    window.addEventListener('load',async()=>{
      await Promise.all([...document.images].map(i=>i.complete?Promise.resolve():new Promise(r=>{i.onload=r;i.onerror=r;})));
      // Comprobar el espacio real, considerando texto, tabla, firmas y fotografías.
      document.querySelectorAll('.bm-mb-report').forEach(page=>{
        const gallery=page.querySelector('.bm-mb-inline-gallery');
        if(!gallery)return;
        const note=page.querySelector('.bm-mb-note');
        const signature=page.querySelector('.bm-mb-sign');
        const pageBottom=page.getBoundingClientRect().bottom;
        const noteOverflow=note && note.scrollHeight>note.clientHeight+2;
        const contentsOverflow=page.scrollHeight>page.clientHeight+2;
        const sigOverflow=signature && signature.getBoundingClientRect().bottom>pageBottom+2;
        if(noteOverflow||contentsOverflow||sigOverflow){
          const photos=[...gallery.querySelectorAll('img')].map(im=>im.src);
          const annex=document.createElement('section');annex.className='bm-mb-page bm-mb-photos';
          annex.dataset.count=String(photos.length);
          const h=document.createElement('div');h.className='bm-mb-photohead';h.textContent='REGISTRO FOTOGRÁFICO · MB EQUIPOS BIOMÉDICOS';annex.appendChild(h);
          const sub=document.createElement('div');sub.className='bm-mb-photosub';sub.textContent='Evidencias del mantenimiento preventivo';annex.appendChild(sub);
          const grid=document.createElement('div');grid.className='bm-mb-photo-grid';
          photos.forEach((src,i)=>{const fig=document.createElement('figure');fig.className='bm-mb-photo-item';const im=document.createElement('img');im.src=src;im.alt='Evidencia '+(i+1);const cap=document.createElement('figcaption');cap.textContent='Fotografía '+(i+1);fig.append(im,cap);grid.appendChild(fig);});
          annex.appendChild(grid);page.after(annex);gallery.remove();note.classList.remove('with-photos');
          const code=page.querySelector('.bm-mb-code');if(code){code.innerHTML=code.innerHTML.replace(/Página 1 de \d+/, 'Página 1 de 2');}
        }
      });
      // Reducir espacios únicamente en la impresión y verificar que las imágenes estén cargadas.
      /* impresión manual desde la barra */
    });
    <\/script>`;
    const html=`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${bmE(name)}</title>${bmMBPrintCss()}</head><body class="bm-mb-print-document"><div class="bm-mb-print-controls"><button onclick="window.print()">Imprimir / Guardar PDF</button><button onclick="window.close()">Cerrar</button> Formato GT-FO-008 V00 · ${records.length} equipo(s)</div>${body}${fitScript}</body></html>`;
    const win=window.open('','_blank');
    if(win){win.document.open();win.document.write(html);win.document.close();win.focus();atlasShareControls(win,name,'.bm-mb-page');}
    else{const a=document.createElement('a');const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));a.href=url;a.download=name+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);toast('Se descargó la vista de impresión; ábrela y guarda el PDF');}
  }

  async function bmPrintChecklistReport(r){
    if(!r?.checklistMB)return;
    const photos=(await loadPhotosForReport(r.id)).filter(x=>typeof x==='string'&&x.startsWith('data:image/'));
    bmMBPrintPreventive([{record:r,client:getClientForReport(r),photos}]);return;
    const c=getClientForReport(r);const cl=r.checklistMB;const esc=escapeHtml;
    const logo=BM_PRINT_LOGO||document.querySelector('.login-mobile-logo img')?.src||'';
    const fmtDate=String(r.fecha||'').split('-').reverse().join('/');
    const line=(key,v)=>`<div><b>${key}:</b> ${esc(v||'')}</div>`;
    const checks=(cl.checks||[]).map(x=>`<tr><td>${esc(x.section||'')}</td><td>${esc(x.action||'')}</td><td>${esc(x.text||'')}</td><td class="center">${x.result==='PASÓ'?'X':''}</td><td class="center">${x.result==='FALLÓ'?'X':''}</td><td class="center">${x.result==='N/A'?'X':''}</td></tr>`).join('');
    const readings=(cl.measurements||[]).map(x=>`<tr><td colspan="3">${esc(x.label||'')}</td><td colspan="3">${esc(x.value||'')}</td></tr>`).join('');
    const spare=(r.repuestos||[]).map(x=>`<tr><td colspan="2">${esc(x.codigo||'')}</td><td colspan="3">${esc(x.repuesto||'')}</td><td>${esc(x.cantidad||'')}</td></tr>`).join('');
    const doc=`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Lista de chequeo MB ${esc(r.numero)}</title><style>
      @page{size:A4 portrait;margin:10mm}*{box-sizing:border-box}body{font:9px Arial,sans-serif;color:#111;margin:0}.page{width:190mm;margin:auto}.mbtable{width:100%;border-collapse:collapse;table-layout:fixed}.mbtable th,.mbtable td{border:1px solid #222;padding:2px 3px;line-height:1.14;vertical-align:middle;overflow-wrap:anywhere}.mbtable th{font-weight:700;text-align:center}.heading{height:20mm}.logo{padding:2mm 3mm!important;text-align:left;vertical-align:middle}.logo img{display:block;width:auto;max-width:47mm;max-height:17mm;object-fit:contain;object-position:left center}.title{font-size:12px;font-weight:bold;text-align:center}.center{text-align:center}.bar{background:#d9d9d9;font-weight:bold;text-align:center;padding:5px;border:1px solid #222}.info{display:grid;grid-template-columns:1fr 1fr;gap:4px 9px;padding:6px;border:1px solid #222}.signatures{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:9mm}.signature{border-top:1px solid #222;padding:3px;text-align:center}.signature img{height:13mm;max-width:68mm;object-fit:contain}.actions{margin-bottom:8px}.actions button{padding:9px 14px;cursor:pointer}@media print{.actions{display:none}body{margin:0}.mbtable tr{break-inside:avoid}}
      </style></head><body><div class="actions"><button onclick="window.print()">Imprimir / Guardar PDF</button></div><main class="page"><table class="mbtable"><tr class="heading"><td style="width:30%" class="logo">${logo?`<img src="${logo}" alt="MB">`:'MB EQUIPOS BIOMÉDICOS'}</td><td class="title">LISTA DE CHEQUEO MANTENIMIENTO PREVENTIVO</td><td style="width:22%;font-size:8px">CÓD. ${esc(cl.formCode||'GT-FO-008 V00')}<hr>Vigencia de referencia: 2027<hr>Página 1</td></tr></table>
    <div class="info">${line('Fecha',fmtDate)}${line('N.º servicio',r.numero)}${line('Nombre entidad',r.clienteNombre||c?.nombre)}${line('Ciudad',c?.ciudad)}${line('Equipo',r.nombreEquipo)}${line('Marca',r.marca)}${line('Modelo',r.modelo)}${line('Serie',r.serie||'N/A')}</div>
    <table class="mbtable"><thead><tr><th style="width:14%">PARTE DEL EQUIPO</th><th style="width:14%">ACTIVIDAD</th><th>COMPONENTE</th><th style="width:6%">PASÓ</th><th style="width:6%">FALLÓ</th><th style="width:6%">N/A</th></tr></thead><tbody>${checks||'<tr><td colspan="6">Formato original sin actividades detalladas.</td></tr>'}${readings?`<tr><th colspan="6">MEDICIONES / VALOR MEDIDO</th></tr>${readings}`:''}</tbody></table>
    <div class="bar">OBSERVACIONES</div><div style="border:1px solid #222;min-height:13mm;padding:4px">${esc(r.observaciones||'')}</div><div class="bar">REPUESTOS O MATERIALES UTILIZADOS</div><table class="mbtable"><thead><tr><th colspan="2">CÓDIGO</th><th colspan="3">REPUESTO</th><th>CANT.</th></tr></thead><tbody>${spare||'<tr><td colspan="6" style="height:9mm">&nbsp;</td></tr>'}</tbody></table>
    <div class="info">${line('Técnico',r.tecnico)}${line('Teléfono',r.tecnicoTelefono)}</div><div class="signatures"><div class="signature">${r.firmaTecnico?`<img src="${r.firmaTecnico}">`:''}<div>FIRMA TÉCNICO</div></div><div class="signature">${r.firmaCliente?`<img src="${r.firmaCliente}">`:''}<div>FIRMA CLIENTE</div></div></div></main></body></html>`;
    const win=window.open('','_blank');if(win){win.document.open();win.document.write(doc);win.document.close();win.focus();}
    else{const url=URL.createObjectURL(new Blob([doc],{type:'text/html;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='Checklist-MB-'+(r.numero||'')+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),20000);toast('Abre el archivo descargado para imprimir');}
  }

  function hasMediciones(r){
    if(!r.mediciones) return false;
    const all = [...(r.mediciones.voltajeEntrada||[]), ...(r.mediciones.poloATierra||[]), ...(r.mediciones.voltajeFuente||[])];
    return all.some(v=>v && v.trim());
  }

  function reportToText(r){
    const client = getClientForReport(r);
    const rep = (r.repuestos||[]).map(x=>`- ${x.codigo?x.codigo+' · ':''}${x.repuesto} (${x.cantidad||'1'})`).join('\n') || '—';
    return `REPORTE ${atlasServiceLabel(r.tipoMantenimiento).toUpperCase()} — MB Equipos Biomédicos
N.º de reporte: ${r.numero||'—'}
Cliente: ${getClientName(r)}
Dirección: ${client? (client.direccion||'—'):'—'}   Ciudad: ${client? (client.ciudad||'—'):'—'}
Fecha: ${r.fecha? formatDate(r.fecha):'—'}
Sede / ubicación: ${r.sede||'—'}
Estado del equipo: ${(r.estadoEquipo||'—').replaceAll('_',' ')}
Equipo: ${r.nombreEquipo||'—'} — ${r.marca||''} ${r.modelo||''} · Serie ${r.serie||'—'}

Diagnóstico inicial:
${r.diagnostico||'—'}

Actividad realizada:
${r.trabajo||'—'}

Repuestos o materiales utilizados:
${rep}

Observaciones:
${r.observaciones||'—'}

Técnico: ${r.tecnico||'—'} ${r.tecnicoTelefono? '· '+r.tecnicoTelefono:''}`;
  }




  // R15.4: optional local PDF folder; no changes to the application data stores.
  let atlasPdfDirectory=null;
  function atlasPdfFolderSupported(){
    return window.isSecureContext&&typeof window.showDirectoryPicker==='function'&&!/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)&&!(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  }
  async function atlasPdfFolderDb(mode,operation){
    const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('atlas-pdf-destination-v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('settings');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Preferencia bloqueada'));});
    try{return await new Promise((resolve,reject)=>{const tx=db.transaction('settings',mode);const req=operation(tx.objectStore('settings'));tx.oncomplete=()=>resolve(req.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}finally{db.close();}
  }
  function atlasPdfFolderControls(overlay,status){
    if(/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))return null;
    const supportsFolder=atlasPdfFolderSupported();
    const supportsSave=window.isSecureContext&&typeof window.showSaveFilePicker==='function';
    const box=document.createElement('div');box.style.cssText='display:grid;gap:8px;margin:10px 0 14px';
    const label=document.createElement('div');label.style.cssText='font-size:13px;overflow-wrap:anywhere';
    const choose=document.createElement('button');choose.type='button';choose.className='btn btn-secondary';choose.textContent='Elegir carpeta';
    box.append(label,choose);status.after(box);
    let revision=0,busy=false,ready=null,forcePicker=false;
    const saveButton=overlay.querySelector('#atlasPdfSave,[data-save]');
    function paint(){label.textContent=atlasPdfDirectory&&!forcePicker?'Carpeta de destino: '+atlasPdfDirectory.name:'Carpeta de destino: sin seleccionar';}
    function setBusy(v){busy=v;choose.disabled=v;if(saveButton)saveButton.disabled=v||!ready;}
    async function saveAs(blob,name,fallback){
      if(!supportsSave){fallback();status.textContent='Descarga solicitada. Opera controla la ubicación de guardado.';return;}
      const h=await window.showSaveFilePicker({suggestedName:name+'.pdf',types:[{description:'Documento PDF',accept:{'application/pdf':['.pdf']}}]});
      const w=await h.createWritable();try{await w.write(blob);await w.close();}catch(e){try{await w.abort();}catch{}throw e;}
      status.textContent='PDF guardado: '+h.name;
    }
    paint();
    if(supportsFolder&&!atlasPdfDirectory){const version=revision;atlasPdfFolderDb('readonly',st=>st.get('directory')).then(h=>{if(version===revision&&h?.kind==='directory'&&!atlasPdfDirectory){atlasPdfDirectory=h;paint();}}).catch(()=>{});}
    choose.onclick=async()=>{if(busy)return;revision++;
      if(!supportsFolder){forcePicker=true;paint();label.textContent=supportsSave?'Selecciona la ubicación al pulsar Guardar PDF.':'El navegador no admite elegir carpetas desde ATLAS. Guardar PDF utilizará su descarga habitual.';return;}
      setBusy(true);try{const h=await window.showDirectoryPicker({mode:'readwrite',id:'atlas-pdf-destination'});atlasPdfDirectory=h;forcePicker=false;paint();try{await atlasPdfFolderDb('readwrite',st=>st.put(h,'directory'));}catch{label.textContent+=' (solo esta sesión)';}}
      catch(e){if(e.name!=='AbortError'){forcePicker=true;paint();label.textContent='No se pudo acceder a la carpeta. Usa Guardar PDF para seleccionar un archivo o descargarlo.';}}finally{setBusy(false);}};
    return {bind(blob,name,url){ready={blob,name,url};},async save(blob,name,fallback){
      if(busy)return;
      setBusy(true);
      try{
        const directory=supportsFolder&&!forcePicker?atlasPdfDirectory:null;
        if(!directory){await saveAs(blob,name,fallback);return;}
        let permission=await directory.queryPermission({mode:'readwrite'});
        if(permission!=='granted')permission=await directory.requestPermission({mode:'readwrite'});
        if(permission!=='granted'){forcePicker=true;paint();status.textContent='Permiso no concedido. Pulsa Guardar PDF otra vez para usar el selector de archivo.';return;}
        const base=(String(name).replace(/[. ]+$/g,'')||'DOCUMENTO').slice(0,160);
        let filename=base+'.pdf';
        for(let i=1;;i++){try{await directory.getFileHandle(filename);filename=base+' ('+i+').pdf';}catch(e){if(e.name==='NotFoundError')break;throw e;}}
        const handle=await directory.getFileHandle(filename,{create:true});
        const writer=await handle.createWritable();try{await writer.write(blob);await writer.close();}catch(e){try{await writer.abort();}catch{}throw e;}
        status.textContent='PDF guardado en '+directory.name+' / '+filename;
      }catch(e){if(e.name!=='AbortError'){if(!supportsFolder||forcePicker||!atlasPdfDirectory){fallback();status.textContent='No se pudo usar el selector. Descarga solicitada; verifica la ubicación.';}else{forcePicker=true;paint();status.textContent='No se pudo escribir en la carpeta. Pulsa Guardar PDF nuevamente o elige otra carpeta.';}}}finally{setBusy(false);}
    }};
  }

  function atlasPlainPdfMarkup(markup){
    const meta='<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">';
    const css='<style>a,a:link,a:visited,a:hover,a:active,a[x-apple-data-detectors], [x-apple-data-detectors]{color:inherit!important;text-decoration:none!important;border-bottom:0!important;font-family:inherit!important;font-size:inherit!important;font-weight:inherit!important;line-height:inherit!important}</style>';
    return markup.replace(/<head(?:\s[^>]*)?>/i,m=>m+meta).replace(/<\/head>/i,css+'</head>');
  }
  async function atlasShareReport(){
    const r=state.reports.find(x=>x.id===state.currentDetailId);if(!r)return;
    const client=state.clients.find(c=>c.id===r.clienteId),name=atlasReportName(r,client);
    if(document.getElementById('atlasPdfDialog'))return;
    const overlay=document.createElement('div');overlay.id='atlasPdfDialog';overlay.style.cssText='position:fixed;inset:0;z-index:9999;background:#152d40aa;display:flex;align-items:center;justify-content:center;padding:16px';
    overlay.innerHTML='<div style="background:white;color:#18394d;border-radius:12px;padding:20px;width:min(100%,420px);max-height:90vh;overflow:auto"><h3>Generar PDF</h3><p id="atlasPdfStatus" role="status">Preparando documento…</p><div style="display:grid;gap:10px"><button class="btn btn-primary" id="atlasPdfSave" disabled>Guardar PDF</button><button class="btn btn-secondary" id="atlasPdfClose">Cerrar</button></div></div>';
    document.body.append(overlay);const q=id=>overlay.querySelector('#'+id),status=q('atlasPdfStatus');const folder=atlasPdfFolderControls(overlay,status);let url=null,frame=null;
    q('atlasPdfClose').onclick=()=>{overlay.remove();if(url)setTimeout(()=>URL.revokeObjectURL(url),120000);};
    try{
      const photos=await loadPhotosForReport(r.id);if(photos.length<(r.photoCount||0))throw Error('No se recuperaron todas las fotografías guardadas');
      await atlasLoadScript('https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js',()=>typeof window.html2canvas==='function').catch(()=>atlasLoadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',()=>typeof window.html2canvas==='function'));
      await atlasLoadScript('https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js',()=>typeof window.jspdf?.jsPDF==='function').catch(()=>atlasLoadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.2/jspdf.umd.min.js',()=>typeof window.jspdf?.jsPDF==='function'));
      const preventive=r.tipoMantenimiento==='preventivo';
      const css=preventive?bmMBPrintCss():[...document.querySelectorAll('style,link[rel="stylesheet"]')].map(x=>{if(x.tagName!=='LINK')return x.outerHTML;try{return '<style>'+[...x.sheet.cssRules].map(r=>r.cssText).join('\n')+'</style>';}catch(e){return '<link rel="stylesheet" href="'+escapeHtml(x.href)+'">';}}).join('');
      const body=preventive?((r.checklistMB?.checks?.length||0)>30?bmMBLongPreventivePages(r,client,[]):bmMBPreventivePages(r,client,[])):'<div id="printArea">'+buildOfficialDocHtml(r,client,[])+'</div>';
      frame=document.createElement('iframe');frame.setAttribute('aria-hidden','true');frame.style.cssText='position:fixed;left:-2000px;top:0;width:1000px;height:1400px;border:0;pointer-events:none';document.body.append(frame);
      const doc=frame.contentDocument;doc.open();doc.write(atlasPlainPdfMarkup('<!doctype html><html><head><meta charset="utf-8">'+css+'<style>html,body{width:1000px!important;min-width:1000px!important;margin:0!important;background:white!important;display:block!important;overflow:visible!important;-webkit-text-size-adjust:100%}#printArea{display:block!important;position:static!important;width:194mm!important;margin:0!important;visibility:visible!important}#printArea *{visibility:visible!important}.officialdoc,.photo-sheet,.bm-mb-page{width:194mm!important;max-width:none!important;box-sizing:border-box;overflow:visible!important;box-shadow:none!important;margin:0!important}.bm-mb-page{height:auto!important;min-height:270mm}.officialdoc{display:flex!important;flex-direction:column!important;min-height:274mm}.officialdoc>table{flex-shrink:0}.officialdoc>table:has(.section-body){flex:1 0 auto}.officialdoc>table:has(.section-body) .section-body{height:16mm;vertical-align:top}.officialdoc>table:has(.sig-img),.officialdoc>table:has(td.lbl:last-of-type){flex-shrink:0}.officialdoc .atlas-order-footer{margin-top:2mm!important}.officialdoc .atlas-order-footer table{margin:0!important}.officialdoc .atlas-order-footer td{font-size:10px!important}.officialdoc table{table-layout:fixed;width:100%}.officialdoc td,.officialdoc th{font-size:10.5px!important;line-height:1.22!important;padding:1.5mm 1.4mm!important;overflow-wrap:anywhere}.officialdoc .section-body{white-space:pre-wrap;text-align:left!important;padding:2mm!important}.officialdoc .sig-img{max-height:19mm!important;max-width:100%!important;object-fit:contain}.officialdoc .atlas-signature-row td{height:19mm;vertical-align:middle}.officialdoc .brand-cell img{display:block!important;margin:auto!important;max-height:22mm!important;max-width:100%!important;object-fit:contain!important;object-position:center!important}.photo-sheet{display:flex!important;flex-direction:column}</style></head><body>'+body+'</body></html>'));doc.close();
      await Promise.all([...doc.images].map(im=>new Promise(resolve=>{if(im.complete)return resolve();const timer=setTimeout(resolve,10000);im.addEventListener('load',()=>{clearTimeout(timer);resolve();},{once:true});im.addEventListener('error',()=>{clearTimeout(timer);resolve();},{once:true});})));
      await new Promise(resolve=>setTimeout(resolve,200));
      // Use fixed PDF coordinates for evidence pages, not responsive HTML or CSS grid.
      // The same PDF layout is used on phones, tablets and desktop.
      const pages=[...doc.querySelectorAll(preventive?'.bm-mb-page:not(.bm-mb-photos)':'.bm-corrective-document')];
      if(!pages.length)throw Error('No hay páginas de reporte');
      const pdf=new window.jspdf.jsPDF({orientation:'portrait',unit:'mm',format:'a4',compress:true});
      const photoPages=Math.ceil(photos.length/6),totalPages=pages.length+photoPages;
      for(let i=0;i<pages.length;i++){
        status.textContent='Generando página '+(i+1)+' de '+totalPages+'…';
        const el=pages[i];
        if(el.classList.contains('bm-corrective-document')){
          el.style.setProperty('display','block','important');
          el.style.setProperty('min-height','0','important');
          const fields=[...el.querySelectorAll('.section-body')];
          const target=274*96/25.4;
          const available=target-el.offsetHeight;
          if(available>0&&fields.length){
            for(const field of fields){const base=field.getBoundingClientRect().height;field.style.setProperty('height',Math.floor(base+available/fields.length)+'px','important');}
          }
        }
        const width=Math.ceil(el.offsetWidth),height=Math.ceil(Math.max(el.offsetHeight,el.scrollHeight));
        if(!width||!height)throw Error('Página sin dimensiones');
        const canvas=await window.html2canvas(el,{scale:Math.min(1.5,Math.sqrt(2500000/(width*height))),width,height,windowWidth:1000,windowHeight:Math.max(1400,height+20),backgroundColor:'#fff',useCORS:true,scrollX:0,scrollY:0});
        const jpeg=canvas.toDataURL('image/jpeg',.92);if(!jpeg.startsWith('data:image/jpeg'))throw Error('Página vacía');
        if(i)pdf.addPage();const ratio=Math.min(194/canvas.width,274/canvas.height);
        pdf.addImage(jpeg,'JPEG',(210-canvas.width*ratio)/2,8,canvas.width*ratio,canvas.height*ratio);canvas.width=1;canvas.height=1;
      }
      // Preventive templates may contain inline evidence; remove those from the main
      // document before capture (handled above when assembling its HTML).
      for(let p=0;p<photoPages;p++){
        status.textContent='Generando evidencias '+(p+1)+' de '+photoPages+'…';
        pdf.addPage();const group=photos.slice(p*6,p*6+6);
        pdf.setFont('helvetica','bold');pdf.setFontSize(12);pdf.setTextColor(33,70,94);
        pdf.text('REGISTRO FOTOGRÁFICO',105,14,{align:'center'});
        pdf.setFontSize(9);pdf.text('MB EQUIPOS BIOMÉDICOS',105,19,{align:'center'});
        pdf.setFont('helvetica','normal');pdf.setFontSize(8);
        const metadata=[client?.nombre||r.clienteNombre||'',r.nombreEquipo||'',r.numero||''].filter(Boolean).join(' · ');
        const metaLines=pdf.splitTextToSize(metadata,188).slice(0,3);pdf.text(metaLines,105,25,{align:'center'});
        pdf.setDrawColor(155,175,189);pdf.setLineWidth(.35);pdf.line(8,37,202,37);
        const cols=group.length===1?1:group.length>=5?3:2,rows=Math.ceil(group.length/cols);
        const gap=4,usableWidth=194,cellW=(usableWidth-(cols-1)*gap)/cols,cellH=Math.min(210,(237-(rows-1)*gap)/rows);
        for(let k=0;k<group.length;k++){
          const row=Math.floor(k/cols),col=k%cols,itemsInRow=Math.min(cols,group.length-row*cols),rowWidth=itemsInRow*cellW+(itemsInRow-1)*gap;
          const x=(210-rowWidth)/2+col*(cellW+gap),y=40+row*(cellH+gap);
          pdf.setDrawColor(185,198,207);pdf.setLineWidth(.25);pdf.rect(x,y,cellW,cellH);
          pdf.setFontSize(8);pdf.setFont('helvetica','bold');pdf.setTextColor(33,70,94);
          pdf.text('Evidencia '+(p*6+k+1)+' de '+photos.length,x+cellW/2,y+5,{align:'center'});
          const src=group[k],info=pdf.getImageProperties(src),w=info.width,h=info.height;
          if(!w||!h)throw Error('Fotografía '+(p*6+k+1)+' inválida');
          const scale=Math.min((cellW-4)/w,(cellH-10)/h),iw=w*scale,ih=h*scale;
          pdf.addImage(src,info.fileType||'JPEG',x+(cellW-iw)/2,y+8+(cellH-10-ih)/2,iw,ih);
        }
        pdf.setFont('helvetica','normal');pdf.setFontSize(8);pdf.setTextColor(82,98,114);
        pdf.text('Registro fotográfico · '+(p+1)+' de '+photoPages,202,287,{align:'right'});
      }
      for(let n=1;n<=totalPages;n++){pdf.setPage(n);pdf.setFont('helvetica','normal');pdf.setFontSize(8);pdf.setTextColor(82,98,114);pdf.text('Página '+n+' de '+totalPages,105,291,{align:'center'});}
      const blob=pdf.output('blob');if(!blob.size)throw Error('PDF vacío');url=URL.createObjectURL(blob);let file;try{file=new File([blob],name+'.pdf',{type:'application/pdf'});}catch(e){}
      const download=()=>{const link=document.createElement('a');link.href=url;link.download=name+'.pdf';document.body.append(link);link.click();link.remove();};
      const save=async()=>{try{if(file&&navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:name});}else{download();}}catch(e){if(e.name!=='AbortError')download();}};
      if(!overlay.isConnected){URL.revokeObjectURL(url);return;}
      folder?.bind(blob,name,url);q('atlasPdfSave').onclick=async()=>{const button=q('atlasPdfSave');if(button.disabled)return;button.disabled=true;try{if(folder)await folder.save(blob,name,download);else await save();}finally{button.disabled=false;}};q('atlasPdfSave').disabled=false;
      status.textContent='PDF listo · '+totalPages+' página(s).';
      // El archivo solo se guarda o comparte por acción explícita del usuario.
    }catch(e){status.textContent='No se pudo generar el PDF: '+e.message;}finally{frame?.remove();}
  }



  function buildOfficialDocHtml(r, client, photos){
    const client_ = client || {};
    const med = r.mediciones || {voltajeEntrada:[],poloATierra:[],voltajeFuente:[]};
    const repRows = (r.repuestos && r.repuestos.length ? r.repuestos : [{codigo:'',repuesto:'',cantidad:''}])
      .map(rp=>`<tr><td class="center">${escapeHtml(rp.codigo)}</td><td>${escapeHtml(rp.repuesto)}</td><td class="center">${escapeHtml(rp.cantidad)}</td></tr>`).join('');
    const checklist=r.checklistMB;
    const photoInline = false; // Evidencias siempre en anexo independiente.
    const correctivePhotos=photoInline ? `<div class="bm-corrective-photo-box"><div class="bm-corrective-photo-grid">${photos.map((p,i)=>`<figure><img src="${p}" alt="Evidencia ${i+1}"><figcaption>Evidencia ${i+1}</figcaption></figure>`).join('')}</div></div>` : '';

    const checklistRows=(checklist?.checks||[]).map(x=>`<tr><td>${escapeHtml(x.section||'')}</td><td>${escapeHtml(x.action||'')}</td><td>${escapeHtml(x.text||'')}</td><td class="center">${x.result==='PASÓ'?'X':''}</td><td class="center">${x.result==='FALLÓ'?'X':''}</td><td class="center">${x.result==='N/A'?'X':''}</td></tr>`).join('');
    const measureRows=(checklist?.measurements||[]).map(x=>`<tr><td colspan="3">${escapeHtml(x.label||'')}</td><td colspan="3">${escapeHtml(x.value||'')}</td></tr>`).join('');
    const checklistPrint=r.tipoMantenimiento==='preventivo'?`<div class="bm-preventive-checklist"><table class="bm-checklist-print"><thead><tr><th colspan="6" class="bm-checklist-heading">LISTA DE CHEQUEO PREVENTIVO · ${escapeHtml(checklist?.formCode||'GT-FO-008 V00')}</th></tr><tr><th style="width:16%">PARTE</th><th style="width:15%">ACTIVIDAD</th><th>COMPONENTE / VERIFICACIÓN</th><th style="width:6%">PASÓ</th><th style="width:6%">FALLÓ</th><th style="width:6%">N/A</th></tr></thead><tbody>${checklistRows||'<tr><td colspan="6">Este servicio anterior no tiene resultados de checklist registrados. Debe completarse en BIO-MIND.</td></tr>'}${measureRows?'<tr><th colspan="6">MEDICIONES</th></tr>'+measureRows:''}</tbody></table></div>`:'';
    return `
    <div class="officialdoc bm-corrective-document">
      <table>
        <tr>
          <td class="brand-cell" style="width:32%;text-align:center;vertical-align:middle;padding:3mm 2mm">
            <img src="${BM_PRINT_LOGO}" alt="MB Equipos Biomédicos"
                 style="display:block;margin:auto;width:42mm;height:auto;max-width:100%;max-height:22mm;object-fit:contain;object-position:center;"
                 onerror="this.style.display='none'; this.nextElementSibling.style.display='block';">
            <div class="mb-logo" style="display:none;">M | B</div>
          </td>
          <td class="info-cell" colspan="3" style="text-align:center;vertical-align:middle;font-weight:600;line-height:1.35;padding:2mm">
            Mantenimiento preventivo y correctivo de equipos biomédicos.<br>
            MB EQUIPOS BIOMEDICOS SAS<br>
            NIT 901557882-9<br>
            Bogotá-Colombia<br>
            mb.equiposbiomedicos@gmail.com<br>
            CEL 320 4802115 - 315 2756547
          </td>
        </tr>
      </table>
      <table>
        <tr>
          <td class="lbl">FECHA</td><td>${r.fecha? formatDate(r.fecha):'—'}</td>
          <td class="lbl">NOMBRE ENTIDAD</td><td>${escapeHtml(client_.nombre)||'—'}</td>
        </tr>
        <tr>
          <td class="lbl">NIT</td><td>${escapeHtml(client_.nit)||'—'}</td>
          <td class="lbl">TELÉFONO</td><td>${escapeHtml(client_.telefono)||'—'}</td>
        </tr>
        <tr>
          <td class="lbl">DIRECCIÓN</td><td>${escapeHtml(client_.direccion)||'—'}</td>
          <td class="lbl">CIUDAD</td><td>${escapeHtml(client_.ciudad)||'—'}</td>
        </tr>
        <tr>
          <td class="lbl">NOMBRE EQUIPO</td><td>${escapeHtml(r.nombreEquipo)||'—'}</td>
          <td class="lbl">MARCA</td><td>${escapeHtml(r.marca)||'—'}</td>
        </tr>
        <tr>
          <td class="lbl">MODELO</td><td>${escapeHtml(r.modelo)||'—'}</td>
          <td class="lbl">SERIE</td><td>${escapeHtml(r.serie)||'—'}</td>
        </tr>
        <tr>
          <td class="lbl">SEDE / UBICACIÓN</td><td>${escapeHtml(r.sede)||'—'}</td>
          <td class="lbl">ESTADO EQUIPO</td><td>${escapeHtml((r.estadoEquipo||'').replaceAll('_',' '))||'—'}</td>
        </tr>
        <tr>
          <td class="lbl">N.º DE REPORTE</td><td>${escapeHtml(r.numero)||'—'}</td>
          <td class="lbl">TIPO DE SERVICIO</td><td style="font-weight:700;text-align:left">${escapeHtml(({correctivo:'CORRECTIVO',preventivo:'PREVENTIVO',instalacion:'INSTALACIÓN',diagnostico:'DIAGNÓSTICO'})[r.tipoMantenimiento]||atlasServiceLabel(r.tipoMantenimiento).toUpperCase())}</td>
        </tr>
      </table>
      <table>
        <tr><td class="safety" colspan="4">Antes de realizar cualquier tipo de intervención desconecte el cable de alimentación del equipo, además de asegurarse que el dispositivo no se encuentre conectado a una toma de corriente alterna o con batería.</td></tr>
        <tr><td class="section-title" colspan="4">DIAGNÓSTICO INICIAL</td></tr>
        <tr><td class="section-body" colspan="4">${escapeHtml(r.diagnostico)||'—'}</td></tr>
        <tr><td class="section-title" colspan="4">ACTIVIDAD REALIZADA</td></tr>
        <tr><td class="section-body" colspan="4">${escapeHtml(r.trabajo)||'—'}</td></tr>
      </table>
      ${checklistPrint}
      <table>
        <tr><th colspan="4">MEDICIONES</th></tr>
        <tr><th style="width:34%; text-align:left;">Elemento</th><th>1er valor</th><th>2do valor</th><th>3er valor</th></tr>
        <tr><td>Voltaje entrada</td><td class="center">${escapeHtml((med.voltajeEntrada||[])[0])}</td><td class="center">${escapeHtml((med.voltajeEntrada||[])[1])}</td><td class="center">${escapeHtml((med.voltajeEntrada||[])[2])}</td></tr>
        <tr><td>Polo a tierra</td><td class="center">${escapeHtml((med.poloATierra||[])[0])}</td><td class="center">${escapeHtml((med.poloATierra||[])[1])}</td><td class="center">${escapeHtml((med.poloATierra||[])[2])}</td></tr>
        <tr><td>Voltaje de fuente</td><td class="center">${escapeHtml((med.voltajeFuente||[])[0])}</td><td class="center">${escapeHtml((med.voltajeFuente||[])[1])}</td><td class="center">${escapeHtml((med.voltajeFuente||[])[2])}</td></tr>
      </table>
      <table>
        <tr><td class="section-title" colspan="4">OBSERVACIONES</td></tr>
        <tr><td class="section-body bm-corrective-observations" colspan="4">${escapeHtml(r.observaciones)||'—'}${correctivePhotos}</td></tr>
      </table>
      <table>
        <tr><th colspan="3">REPUESTOS O MATERIALES UTILIZADOS</th></tr>
        <tr><th style="width:20%;">CÓDIGO</th><th>REPUESTO</th><th style="width:15%;">CANT.</th></tr>
        ${repRows}
      </table>
      <table>
        <tr>
          <td class="lbl">NOMBRE TÉCNICO</td>
          <td>${escapeHtml(r.tecnico)||'—'}${r.tecnicoTelefono? '<br>'+escapeHtml(r.tecnicoTelefono):''}</td>
          <td class="lbl">NOMBRE CLIENTE</td>
          <td>${escapeHtml(client_.nombre)||'—'}</td>
        </tr>
        <tr class="atlas-signature-row">
          <td class="lbl">FIRMA</td>
          <td>${r.firmaTecnico? `<img class="sig-img" src="${r.firmaTecnico}">` : ''}</td>
          <td class="lbl">FIRMA</td>
          <td>${r.firmaCliente? `<img class="sig-img" src="${r.firmaCliente}">` : ''}</td>
        </tr>
      </table>
      ${atlasOrderFooter(r)}
    </div>
    ${photos.length && !photoInline ? `<div class="photo-annex">${Array.from({length:Math.ceil(photos.length/6)},(_,page)=>{
      const group=photos.slice(page*6,page*6+6);
      return `<section class="photo-sheet" data-count="${group.length}">
        <div class="photo-sheet-head"><strong>REGISTRO FOTOGRÁFICO</strong><span>MB EQUIPOS BIOMÉDICOS · ${escapeHtml(r.numero||'—')}</span></div>
        <div class="photo-sheet-sub">${escapeHtml(client_.nombre||'Cliente')} · ${escapeHtml(r.nombreEquipo||'Equipo')} · ${r.fecha?formatDate(r.fecha):''}</div>
        <div class="photo-sheet-grid">${group.map((p,i)=>`
          <div class="photo-sheet-item"><span>Evidencia ${page*6+i+1} de ${photos.length}</span><img src="${p}" alt="Evidencia fotográfica ${page*6+i+1}"></div>
        `).join('')}</div>
        <div class="photo-sheet-footer">Registro fotográfico · ${page+1} de ${Math.ceil(photos.length/6)}</div>
      </section>`;}).join('')}</div>` : ''}`;
  }


  function bmFitPreventivePrint(){
    const doc=document.querySelector('#printArea .officialdoc');
    if(!doc)return;
    if(doc.classList.contains('bm-corrective-document'))return;
    doc.style.setProperty('--bm-doc-scale','1');
    // Printable A4 is ~281 mm tall with 8 mm vertical margins.
    const usablePx=281*96/25.4-8;
    const h=doc.getBoundingClientRect().height;
    if(h>usablePx){
      const scale=Math.max(0.68,Math.min(1,(usablePx/h)*0.985));
      doc.style.setProperty('--bm-doc-scale',String(scale));
    }
  }
  window.addEventListener('beforeprint',bmFitPreventivePrint);




  // ------------------ FICHA INTEGRAL POR CLIENTE (BIO-MIND) ------------------
  const BM_HOJAS_ORIGINALES = [{"sheet":"AUTOCLAVE (2)","nombre":"AUTOCLAVE","marca":"MELAG","modelo":"MELAtronic 23","serie":"1123-E1012","invima":"2022DM-0025470","descripcion":"Permite la esterilización de material con altas temperaturas y presiones","representante":"Representaciones A y D Ltda","pais":"Colombia","telefonoRep":"601 9156636","correoRep":"gestion@ayd.com","voltaje":"127","corriente":"15","potencia":"1600","frecuencia":"60","presion":"","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"26","recomendaciones":"Verificar que el voltaje sea el correcto al momento de conectar el equipo a la toma eléctrica Instale el equipo en un lugar protegido de los rayos solares y humedad","accesorios":"(1) Manguera salida externa de vapor · (1) Vaso graduador\n(2) Bandejas · (1) Retira bandejas\n(1) Porta bandejas · (1) Cable de poder","noRequiere":"No aplica","permisoComercializacion":"","riesgo":"II A","usoMedico":"Apoyo","tecnologia":"Eléctrico - Electrónico","alimentacion":"Electricidad","manuales":"Usuario","tipoManual":"Usuario","calibracion":"Anual","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-001"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-039"}]},{"sheet":"INCUBADORA","nombre":"INCUBADORA","marca":"STAR CLAVE","modelo":"ESTANDAR","serie":"1148","invima":"2011DM-0007383","descripcion":"CONTROL DE ESTERILIZACIÓN","representante":"Star Clave","pais":"COLOMBIA","telefonoRep":"3214682472","correoRep":"info@AutoClaveStarClave.com","voltaje":"127","corriente":"1","potencia":"450","frecuencia":"60","presion":"","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.98","recomendaciones":"Verificar que el voltaje sea el correcto al momento de conectar el equipo a la toma eléctrica Instale el equipo en un lugar protegido de los rayos solares y humedad","accesorios":"Cable de Poder · (1) Base","noRequiere":"NR","permisoComercializacion":"","riesgo":"I","usoMedico":"Apoyo","tecnologia":"Eléctrico - Electrónico","alimentacion":"Electricidad","manuales":"","tipoManual":"","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-002"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-040"}]},{"sheet":"SELLADORA","nombre":"SELLADORA","marca":"GLOBALDENTT","modelo":"SEAL 320","serie":"3003211","invima":"NO REQUIERE","descripcion":"Permite el sellado hermético de papeles grado quirúrgicos","representante":"GLOBAL DENTT","pais":"Colombia","telefonoRep":"601 466 1086","correoRep":"direccioncomercial@globaldent.com.co","voltaje":"127","corriente":"1","potencia":"570","frecuencia":"60","presion":"","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"3.98","recomendaciones":"Verificar que el voltaje sea el correcto al momento de conectar el equipo a la toma eléctrica Instale el equipo en un lugar protegido de los rayos solares y humedad","accesorios":"Cable de Poder · Rodillos apoyo","noRequiere":"","permisoComercializacion":"","riesgo":"I","usoMedico":"Apoyo","tecnologia":"Eléctrico - Electrónico","alimentacion":"Electricidad","manuales":"Guía Descarga online","tipoManual":"Guía Descarga online","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2025-06-16","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO DWM-600"},{"fecha":"2025-12-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO DWM-636"},{"fecha":"2026-06-14","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO DWM-672"},{"fecha":"2026-12-18","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO DWM-708"}]},{"sheet":"LAVADORA","nombre":"LAVADORA ULTRASONICA","marca":"BIOSONIC","modelo":"UC50DB","serie":"1100925024","invima":"2015DM-0012776","descripcion":"Permite el lavado de instrumental, elimina totalmente los sólidos disueltos totales (minerales, toxinas )","representante":"ULTRADENTAL","pais":"COLOMBIA","telefonoRep":"3187077294","correoRep":"ventasonline@ultradental.com.co","voltaje":"127","corriente":"15","potencia":"750","frecuencia":"60","presion":"","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"10","recomendaciones":"Verificar que el voltaje sea el correcto al momento de conectar el equipo a la toma eléctrica Instale el equipo en un lugar protegido de los rayos solares y humedad","accesorios":"(1) cable de poder","noRequiere":"No aplica","permisoComercializacion":"","riesgo":"II A","usoMedico":"Apoyo","tecnologia":"Eléctrico - Electrónico","alimentacion":"Electricidad","manuales":"Guía Descarga online","tipoManual":"Guía Descarga online","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2025-06-16","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO DWM-601"},{"fecha":"2025-12-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO DWM-637"},{"fecha":"2026-06-14","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO DWM-673"},{"fecha":"2026-12-18","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO DWM-709"}]},{"sheet":"DESTILADORA","nombre":"DESTILADORA","marca":"CRISTOFOLI","modelo":"WS-303A","serie":"M2OBW00451","invima":"NO REQUIERE","descripcion":"elimina totalmente los sólidos disueltos totales (minerales, metales pesados, toxinas o cualquier otro contaminante).","representante":"CRISTOFOLI","pais":"COLOMBIA","telefonoRep":"(44) 3518-3499","correoRep":"crc@cristofoli.com","voltaje":"127","corriente":"15","potencia":"750","frecuencia":"60","presion":"","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"10","recomendaciones":"Verificar que el voltaje sea el correcto al momento de conectar el equipo a la toma eléctrica Instale el equipo en un lugar protegido de los rayos solares y humedad","accesorios":"(1) deposito de agua · (1) cable de poder","noRequiere":"No aplica","permisoComercializacion":"","riesgo":"I","usoMedico":"Apoyo","tecnologia":"Eléctrico - Electrónico","alimentacion":"Electricidad","manuales":"Guía Descarga online","tipoManual":"Guía Descarga online","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2025-06-16","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO DWM-603"},{"fecha":"2025-12-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO DWM-639"},{"fecha":"2026-06-14","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO DWM-675"},{"fecha":"2026-12-18","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO DWM-711"}]},{"sheet":"CONTRA  ANGULO (4)","nombre":"CONTRA ANGULO","marca":"MEGAGEN","modelo":"1:1","serie":"HC3000295","invima":"2013DM-0010613","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","representante":"MegaGen Colombia SAS","pais":"Colombia","telefonoRep":"323 222 7464","correoRep":"ceomegagencol@gmail.com","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"40","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.1","recomendaciones":"LUBRICAR A DIARIO","accesorios":"acople para lubricación","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"II A","usoMedico":"Tratamiento y Mantenimiento Vida","tecnologia":"Neumático","alimentacion":"Agua, Aire","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-003"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-041"}]},{"sheet":"CONTRA  ANGULO (7)","nombre":"CONTRA ANGULO","marca":"BIEN AIR","modelo":"CA 20:1 L","serie":"22A0155","invima":"2019EBC-0020415","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","representante":"Representaciones A y D Ltda","pais":"Colombia","telefonoRep":"601 9156636","correoRep":"gestion@ayd.com","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"40","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.1","recomendaciones":"LUBRICAR A DIARIO","accesorios":"acople para lubricación","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"II A","usoMedico":"Tratamiento y Mantenimiento Vida","tecnologia":"Neumático","alimentacion":"Agua, Aire","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-004"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-042"}]},{"sheet":"CONTRA  ANGULO (8)","nombre":"CONTRA ANGULO","marca":"COXO","modelo":"CX 234","serie":"IB03-0015","invima":"2022DM-0025705","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","representante":"Intrumentalia","pais":"Colombia","telefonoRep":"654 0088","correoRep":"pedidos@instrumentalia.com.co","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"40","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.1","recomendaciones":"LUBRICAR A DIARIO","accesorios":"acople para lubricación","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"II A","usoMedico":"Tratamiento y Mantenimiento Vida","tecnologia":"Neumático","alimentacion":"Agua, Aire","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-005"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-043"}]},{"sheet":"CONTRA  ANGULO (10)","nombre":"CONTRA ANGULO","marca":"BIEN AIR","modelo":"CA 20:1 L","serie":"22K0041","invima":"2019EBC-0020415","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","representante":"Representaciones A y D Ltda","pais":"Colombia","telefonoRep":"601 9156636","correoRep":"gestion@ayd.com","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"40","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.1","recomendaciones":"LUBRICAR A DIARIO","accesorios":"acople para lubricación","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"II A","usoMedico":"Tratamiento y Mantenimiento Vida","tecnologia":"Neumático","alimentacion":"Agua, Aire","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-006"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-044"}]},{"sheet":"CONTRA  ANGULO (11)","nombre":"CONTRA ANGULO","marca":"BIEN AIR","modelo":"CA 20:1 L","serie":"22A0156","invima":"2019EBC-0020415","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","representante":"Representaciones A y D Ltda","pais":"Colombia","telefonoRep":"601 9156636","correoRep":"gestion@ayd.com","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"40","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.1","recomendaciones":"LUBRICAR A DIARIO","accesorios":"acople para lubricación","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"II A","usoMedico":"Tratamiento y Mantenimiento Vida","tecnologia":"Neumático","alimentacion":"Agua, Aire","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-007"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-045"}]},{"sheet":"CONTRA  ANGULO (12)","nombre":"CONTRA ANGULO","marca":"PRODENTAL","modelo":"L GREEN","serie":"CA2207010082","invima":"2021DM-0023875","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","representante":"tecnidental","pais":"colombia","telefonoRep":"2112028","correoRep":"N/R","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"40","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.1","recomendaciones":"LUBRICAR A DIARIO","accesorios":"acople para lubricación","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"II A","usoMedico":"Tratamiento y Mantenimiento Vida","tecnologia":"Neumático","alimentacion":"Agua, Aire","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-008"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-046"}]},{"sheet":"CONTRA  ANGULO (13)","nombre":"CONTRA ANGULO","marca":"MEGAGEN","modelo":"0.042361111111111106","serie":"HU2300302","invima":"2013DM-0010613","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","representante":"MegaGen Colombia SAS","pais":"Colombia","telefonoRep":"323 222 7464","correoRep":"ceomegagencol@gmail.com","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"40","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.1","recomendaciones":"LUBRICAR A DIARIO","accesorios":"acople para lubricación","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"II A","usoMedico":"Tratamiento y Mantenimiento Vida","tecnologia":"Neumático","alimentacion":"Agua, Aire","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-009"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-047"}]},{"sheet":"CONTRA  ANGULO (14)","nombre":"CONTRA ANGULO","marca":"ANTHOGYR","modelo":"20:1","serie":"16-S84874","invima":"2007DM-0001318","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","representante":"Manohay Colombia S.A.S.","pais":"Colombia","telefonoRep":"(601) 756 29 62","correoRep":"Carrera 9 # 115-06, Oficina 1806, Bogotá, Colombia","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"40","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.1","recomendaciones":"LUBRICAR A DIARIO","accesorios":"acople para lubricación","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"II A","usoMedico":"Tratamiento y Mantenimiento Vida","tecnologia":"Neumático","alimentacion":"Agua, Aire","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-010"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-048"}]},{"sheet":"MICROMOTOR","nombre":"MICROMOTOR","marca":"NSK","modelo":"EX-203C","serie":"A0Z00897","invima":"2015DM-0013299","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","representante":"La Muela SAS","pais":"Colombia","telefonoRep":"607 6917480","correoRep":"servicioalcliente@lamuela.com.co","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"40","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.1","recomendaciones":"LUBRICAR A DIARIO","accesorios":"acople para lubricación","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"II A","usoMedico":"Tratamiento y Mantenimiento Vida","tecnologia":"Neumático","alimentacion":"Agua, Aire","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-011"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-049"}]},{"sheet":"MICROMOTOR (2)","nombre":"MICROMOTOR","marca":"NSK","modelo":"EX-203C","serie":"N/A","invima":"2015DM-0013299","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","representante":"La Muela SAS","pais":"Colombia","telefonoRep":"607 6917480","correoRep":"servicioalcliente@lamuela.com.co","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"40","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.1","recomendaciones":"LUBRICAR A DIARIO","accesorios":"acople para lubricación","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"II A","usoMedico":"Tratamiento y Mantenimiento Vida","tecnologia":"Neumático","alimentacion":"Agua, Aire","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-012"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-050"}]},{"sheet":"MICROMOTOR ELECTRICO","nombre":"MOTOR ELECTRICO","marca":"MICRO-NX","modelo":"ELM-B40S","serie":"HK2002326","invima":"2013DM-0010613","descripcion":"Usado para tratamiento odontologico","representante":"MegaGen Colombia SAS","pais":"Colombia","telefonoRep":"323 222 7464","correoRep":"ceomegagencol@gmail.com","voltaje":"127","corriente":"1","potencia":"450","frecuencia":"60","presion":"","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.98","recomendaciones":"LIMPIAR A DIARIO","accesorios":"Cable de Poder · 1(base)\nMotor\nPedal","noRequiere":"","permisoComercializacion":"","riesgo":"I","usoMedico":"Apoyo","tecnologia":"Eléctrico - Electrónico","alimentacion":"Electricidad","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-013"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-051"}]},{"sheet":"MICROMOTOR ELECTRICO (4)","nombre":"MOTOR ELECTRICO","marca":"MICRO-NX","modelo":"ELM-B40S","serie":"HK2002322","invima":"2013DM-0010613","descripcion":"Usado para tratamiento odontologico","representante":"MegaGen Colombia SAS","pais":"Colombia","telefonoRep":"323 222 7464","correoRep":"ceomegagencol@gmail.com","voltaje":"127","corriente":"1","potencia":"450","frecuencia":"60","presion":"","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.98","recomendaciones":"LIMPIAR A DIARIO","accesorios":"Cable de Poder · 1(base)\nMotor\nPedal","noRequiere":"","permisoComercializacion":"","riesgo":"I","usoMedico":"Apoyo","tecnologia":"Eléctrico - Electrónico","alimentacion":"Electricidad","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-014"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-052"}]},{"sheet":"MICRO DE IMPLANTES ","nombre":"MICROMOTOR  DE IMPLANTES","marca":"BIEN AIR","modelo":"SWITZERLAN","serie":"22H0025","invima":"2019EBC-0020415","descripcion":"Usado para tratamiento odontologico","representante":"Representaciones A y D Ltda","pais":"Colombia","telefonoRep":"601 9156636","correoRep":"gestion@ayd.com","voltaje":"127","corriente":"1","potencia":"450","frecuencia":"60","presion":"","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.98","recomendaciones":"LIMPIAR A DIARIO Verificar que el voltaje sea el correcto al momento de conectar el equipo a la toma eléctrica","accesorios":"Cable de Poder · 1(base)\nMotor\nPedal","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"I","usoMedico":"Apoyo","tecnologia":"Eléctrico - Electrónico","alimentacion":"Electricidad","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-015"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-053"}]},{"sheet":"MICRO DE IMPLANTES. ","nombre":"MICROMOTOR  DE IMPLANTES","marca":"BIEN AIR","modelo":"SWITZERLAN","serie":"21E0013","invima":"2019EBC-0020415","descripcion":"Usado para tratamiento odontologico","representante":"Representaciones A y D Ltda","pais":"Colombia","telefonoRep":"601 9156636","correoRep":"gestion@ayd.com","voltaje":"127","corriente":"1","potencia":"450","frecuencia":"60","presion":"","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.98","recomendaciones":"LIMPIAR A DIARIO Verificar que el voltaje sea el correcto al momento de conectar el equipo a la toma eléctrica","accesorios":"Cable de Poder · 1(base)\nMotor\nPedal","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"I","usoMedico":"Apoyo","tecnologia":"Eléctrico - Electrónico","alimentacion":"Electricidad","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-016"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-054"}]},{"sheet":"PIEZA DE MANO ","nombre":"PIEZA DE ALTA","marca":"PRODENTAL","modelo":"TU","serie":"K2601121866","invima":"2021DM-0023875","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","representante":"tecnidental","pais":"colombia","telefonoRep":"2112028","correoRep":"N/R","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"35","temperatura":"10ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.1","recomendaciones":"LUBRICAR A DIARIO","accesorios":"acople para lubricación","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"II A","usoMedico":"Tratamiento y Mantenimiento Vida","tecnologia":"Neumático","alimentacion":"Agua, Aire","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-017"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-055"}]},{"sheet":"PIEZA DE MANO  (5)","nombre":"PIEZA DE ALTA","marca":"PRODENTAL","modelo":"TU","serie":"K2601121865","invima":"2021DM-0023875","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","representante":"tecnidental","pais":"colombia","telefonoRep":"2112028","correoRep":"N/R","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"35","temperatura":"10ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.1","recomendaciones":"LUBRICAR A DIARIO","accesorios":"acople para lubricación","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"II A","usoMedico":"Tratamiento y Mantenimiento Vida","tecnologia":"Neumático","alimentacion":"Agua, Aire","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-018"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-056"}]},{"sheet":"PIEZA DE MANO  (4)","nombre":"PIEZA DE ALTA","marca":"PRODENTAL","modelo":"TUP","serie":"H2409290010","invima":"2021DM-0023875","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","representante":"tecnidental","pais":"colombia","telefonoRep":"2112028","correoRep":"N/R","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"35","temperatura":"10ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.1","recomendaciones":"LUBRICAR A DIARIO","accesorios":"acople para lubricación","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"II A","usoMedico":"Tratamiento y Mantenimiento Vida","tecnologia":"Neumático","alimentacion":"Agua, Aire","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-019"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-057"}]},{"sheet":"PIEZA DE MANO  (6)","nombre":"PIEZA DE ALTA","marca":"PRODENTAL","modelo":"TUP","serie":"H2409290037","invima":"2021DM-0023875","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","representante":"tecnidental","pais":"colombia","telefonoRep":"2112028","correoRep":"N/R","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"35","temperatura":"10ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.1","recomendaciones":"LUBRICAR A DIARIO","accesorios":"acople para lubricación","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"II A","usoMedico":"Tratamiento y Mantenimiento Vida","tecnologia":"Neumático","alimentacion":"Agua, Aire","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-020"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-058"}]},{"sheet":"PIEZA DE MANO  (7)","nombre":"PIEZA DE ALTA","marca":"NSK","modelo":"PAX-SU B2","serie":"A7YO1575","invima":"2019DM-0004814-R1","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","representante":"La Muela SAS","pais":"Colombia","telefonoRep":"607 6917480","correoRep":"servicioalcliente@lamuela.com.co","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"35","temperatura":"10ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.1","recomendaciones":"LUBRICAR A DIARIO","accesorios":"acople para lubricación","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"II A","usoMedico":"Tratamiento y Mantenimiento Vida","tecnologia":"Neumático","alimentacion":"Agua, Aire","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-021"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-059"}]},{"sheet":"PUNTA RECTA  (2)","nombre":"PUNTA RECTA","marca":"MEGAGEN","modelo":"1:1","serie":"HJ1300280","invima":"2025DM-0031673","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","representante":"MegaGen Colombia SAS","pais":"Colombia","telefonoRep":"323 222 7464","correoRep":"ceomegagencol@gmail.com","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"40","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.1","recomendaciones":"LUBRICAR A DIARIO","accesorios":"acople para lubricación","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"II A","usoMedico":"Tratamiento y Mantenimiento Vida","tecnologia":"Neumático","alimentacion":"Agua, Aire","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-022"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-060"}]},{"sheet":"PUNTA RECTA  (3)","nombre":"PUNTA RECTA","marca":"NSK","modelo":"EX-6","serie":"FHZ00682","invima":"2011DM-0008355","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","representante":"La Muela SAS","pais":"Colombia","telefonoRep":"607 6917480","correoRep":"servicioalcliente@lamuela.com.co","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"40","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.1","recomendaciones":"LUBRICAR A DIARIO","accesorios":"acople para lubricación","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"II A","usoMedico":"Tratamiento y Mantenimiento Vida","tecnologia":"Neumático","alimentacion":"Agua, Aire","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-023"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-061"}]},{"sheet":"PUNTA RECTA  (4)","nombre":"PUNTA RECTA","marca":"NSK","modelo":"EX-6","serie":"N/A","invima":"2011DM-0008355","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","representante":"La Muela SAS","pais":"Colombia","telefonoRep":"607 6917480","correoRep":"servicioalcliente@lamuela.com.co","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"40","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.1","recomendaciones":"LUBRICAR A DIARIO","accesorios":"acople para lubricación","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"II A","usoMedico":"Tratamiento y Mantenimiento Vida","tecnologia":"Neumático","alimentacion":"Agua, Aire","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-024"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-062"}]},{"sheet":"PUNTA RECTA  (5)","nombre":"PUNTA RECTA","marca":"SAESHIN","modelo":"AT-II","serie":"R3BDGH006","invima":"2018DM-0018092","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","representante":"Gama Alta Dental S.A.S (GAAD)","pais":"Colombia","telefonoRep":"+57 333 2616854","correoRep":"pqrsd@gaad.com.co","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"40","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.1","recomendaciones":"LUBRICAR A DIARIO","accesorios":"acople para lubricación","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"II A","usoMedico":"Tratamiento y Mantenimiento Vida","tecnologia":"Neumático","alimentacion":"Agua, Aire","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-025"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-063"}]},{"sheet":"PUNTA RECTA  (6)","nombre":"PUNTA RECTA","marca":"MEGAGEN","modelo":"1:1","serie":"HJ1300276","invima":"2025DM-0031673","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","representante":"MegaGen Colombia SAS","pais":"Colombia","telefonoRep":"323 222 7464","correoRep":"ceomegagencol@gmail.com","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"40","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.1","recomendaciones":"LUBRICAR A DIARIO","accesorios":"acople para lubricación","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"II A","usoMedico":"Tratamiento y Mantenimiento Vida","tecnologia":"Neumático","alimentacion":"Agua, Aire","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-026"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-064"}]},{"sheet":"SCALER (2)","nombre":"SCALER","marca":"BAOLAI MEDICAL","modelo":"MEGAGEN DMETC","serie":"23F516","invima":"2023DM-0026534","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO (PERIODONCIA)","representante":"MegaGen Colombia SAS","pais":"Colombia","telefonoRep":"323 222 7464","correoRep":"ceomegagencol@gmail.com","voltaje":"110","corriente":"0.43","potencia":"60","frecuencia":"50-60","presion":"80","temperatura":"16ºC - 26ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"4.4","recomendaciones":"","accesorios":"RECOMENDACIONES FABRICANTE\nVerificar que la presion sea la correcta al momento de conectar el equipo","noRequiere":"","permisoComercializacion":"","riesgo":"III","usoMedico":"Rehabilitación","tecnologia":"Electromecánico","alimentacion":"Agua, Aire, Electricidad","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-027"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-065"}]},{"sheet":"SCALER (4)","nombre":"SCALER","marca":"BAOLAI MEDICAL","modelo":"MEGAGEN DMETC","serie":"23F517","invima":"2023DM-0026534","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO (PERIODONCIA)","representante":"MegaGen Colombia SAS","pais":"Colombia","telefonoRep":"323 222 7464","correoRep":"ceomegagencol@gmail.com","voltaje":"110","corriente":"0.43","potencia":"60","frecuencia":"50-60","presion":"80","temperatura":"16ºC - 26ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"4.4","recomendaciones":"","accesorios":"RECOMENDACIONES FABRICANTE\nVerificar que la presion sea la correcta al momento de conectar el equipo","noRequiere":"","permisoComercializacion":"","riesgo":"III","usoMedico":"Rehabilitación","tecnologia":"Electromecánico","alimentacion":"Agua, Aire, Electricidad","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-028"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-066"}]},{"sheet":"LAMPARA FOTOCURADO","nombre":"Lámpara fotocurado","marca":"RISINGMED","modelo":"CURING LIGHT","serie":"120320140","invima":"2018DM-0018582","descripcion":"Permite en emitir una luz fría, con una longitud de onda  precisa para la activación de los diversos","representante":"Rising Technologies S.A.S","pais":"Colombia","telefonoRep":"+57 320 237 6441","correoRep":"risingmed.co@gmail.com","voltaje":"127","corriente":"1.5","potencia":"8","frecuencia":"60","presion":"","temperatura":"16ºC - 26ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.98","recomendaciones":"Verificar que el voltaje sea el correcto al momento de conectar el equipo Instale el equipo en un lugar protegido de los rayos solares y humedad","accesorios":"(1) Filtro · (1) Cargador\n(1) Punta · (1) Base de descanso","noRequiere":"","permisoComercializacion":"","riesgo":"II A","usoMedico":"Apoyo","tecnologia":"Eléctrico - Electrónico","alimentacion":"Electricidad","manuales":"Guía Descarga online","tipoManual":"Guía Descarga online","calibracion":"Anual","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-029"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-067"}]},{"sheet":"CONSOLA DE IMPLANTES","nombre":"CONSOLA DE IMPLANTES","marca":"BIEN AIR","modelo":"MEG-ENGINE II","serie":"22JOO97","invima":"2021DM-0023461","descripcion":"Usado para tratamiento odontologico","representante":"Representaciones A y D Ltda","pais":"Colombia","telefonoRep":"601 9156636","correoRep":"gestion@ayd.com","voltaje":"127","corriente":"1","potencia":"450","frecuencia":"60","presion":"","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.98","recomendaciones":"LIMPIAR A DIARIO Verificar que el voltaje sea el correcto al momento de conectar el equipo a la toma eléctrica","accesorios":"Cable de Poder · 1(base)\nMotor\nPedal","noRequiere":"NO APLICA","permisoComercializacion":"","riesgo":"I","usoMedico":"Apoyo","tecnologia":"Eléctrico - Electrónico","alimentacion":"Electricidad","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-030"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-068"}]},{"sheet":"LASER DE DIODO","nombre":"LASER  DE DIODO","marca":"BIOLASE","modelo":"EZLASE 940","serie":"7822521","invima":"2016EBC-0015706","descripcion":"utilizado en la cirugía de los tejidos blandos, y está indicado para el corte de la encía y de la mucosa bucal","representante":"CASA DENTAL","pais":"Carrera 14 A No. 61 – 28","telefonoRep":"601 2 100 100","correoRep":"N/R","voltaje":"127","corriente":"15","potencia":"750","frecuencia":"60","presion":"","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"10","recomendaciones":"Verificar que el voltaje sea el correcto al momento de conectar el equipo a la toma eléctrica Instale el equipo en un lugar protegido de los rayos solares y humedad","accesorios":"(1) cable de poder","noRequiere":"No aplica","permisoComercializacion":"","riesgo":"II B","usoMedico":"Apoyo","tecnologia":"Eléctrico - Electrónico","alimentacion":"Electricidad","manuales":"Guía Descarga online","tipoManual":"Guía Descarga online","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-031"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-069"}]},{"sheet":"MEGA ISQ LL","nombre":"MEDIDOR  DE ESTABILIDAD DE IMPLANTES DENTALES","marca":"MEGAGEN","modelo":"MEGA ISQ II","serie":"017546","invima":"2025DM-0031464","descripcion":"EQUIPO BIOMEDICO PORTATIL PARA LA MEDICION NO INVASIVA DE LA ESTABILIDAD PRIMARIA Y SECUNDARIA  DE IMPLANTES","representante":"MegaGen Colombia SAS","pais":"Colombia","telefonoRep":"323 222 7464","correoRep":"ceomegagencol@gmail.com","voltaje":"110","corriente":"0,2-0,5 A","potencia":"5 -10 W","frecuencia":"60","presion":"N/A","temperatura":"10ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 -900","peso":"40","recomendaciones":"","accesorios":"","noRequiere":"","permisoComercializacion":"","riesgo":"II A","usoMedico":"Apoyo","tecnologia":"Eléctrico - Electrónico","alimentacion":"Electricidad","manuales":"Guía Descarga online","tipoManual":"Guía Descarga online","calibracion":"Anual","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-032"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-070"}]},{"sheet":"Unidad Odontologica #1","nombre":"Unidad odontológica","marca":"MEGAGEN","modelo":"ESTANDAR","serie":"007","invima":"N/A","descripcion":"Permite la ubicación de los pacientes con el fin de poder realizar las intervenciones odontológicas pertinentes.","representante":"MegaGen Colombia SAS","pais":"Colombia","telefonoRep":"323 222 7464","correoRep":"ceomegagencol@gmail.com","voltaje":"127","corriente":"","potencia":"","frecuencia":"60","presion":"N/A","temperatura":"16ºC - 26ºC","humedad":"30 % - 60%","presionAtmos":"500 -900","peso":"180","recomendaciones":"Verificar que el voltaje sea el correcto al momento de conectar el equipo a la toma eléctrica Instale el equipo en un lugar protegido de los rayos solares y humedad Las parte plásticas del equipo no deben tener contacto con sustancias químicas (Ácidos, mercurio, amalgamas)","accesorios":"(1) Tapizado · (1) Butaco\n(1) Reflector · (1) Modulo\n(1) Unidad de Agua","noRequiere":"","permisoComercializacion":"","riesgo":"I","usoMedico":"Diagnostico","tecnologia":"Eléctrico - Electrónico","alimentacion":"Agua, Aire, Electricidad","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-033"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-071"}]},{"sheet":"Unidad Odontologica #2","nombre":"Unidad odontológica","marca":"MEGAGEN","modelo":"N2 CART NB TYPE","serie":"007","invima":"N/A","descripcion":"Permite la ubicación de los pacientes con el fin de poder realizar las intervenciones odontológicas pertinentes.","representante":"MegaGen Colombia SAS","pais":"Colombia","telefonoRep":"323 222 7464","correoRep":"ceomegagencol@gmail.com","voltaje":"127","corriente":"","potencia":"","frecuencia":"60","presion":"N/A","temperatura":"16ºC - 26ºC","humedad":"30 % - 60%","presionAtmos":"500 -900","peso":"180","recomendaciones":"Verificar que el voltaje sea el correcto al momento de conectar el equipo a la toma eléctrica Instale el equipo en un lugar protegido de los rayos solares y humedad Las parte plásticas del equipo no deben tener contacto con sustancias químicas (Ácidos, mercurio, amalgamas)","accesorios":"(1) Tapizado · (1) Butaco\n(1) Reflector · (1) Modulo\n(1) Unidad de Agua","noRequiere":"","permisoComercializacion":"","riesgo":"I","usoMedico":"Diagnostico","tecnologia":"Eléctrico - Electrónico","alimentacion":"Agua, Aire, Electricidad","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-034"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-072"}]},{"sheet":"Unidad Odontologica #3","nombre":"Unidad odontológica","marca":"MEGAGEN","modelo":"N2 CART NB TYPE","serie":"004","invima":"N/A","descripcion":"Permite la ubicación de los pacientes con el fin de poder realizar las intervenciones odontológicas pertinentes.","representante":"MegaGen Colombia SAS","pais":"Colombia","telefonoRep":"323 222 7464","correoRep":"ceomegagencol@gmail.com","voltaje":"127","corriente":"","potencia":"","frecuencia":"60","presion":"N/A","temperatura":"16ºC - 26ºC","humedad":"30 % - 60%","presionAtmos":"500 -900","peso":"180","recomendaciones":"Verificar que el voltaje sea el correcto al momento de conectar el equipo a la toma eléctrica Instale el equipo en un lugar protegido de los rayos solares y humedad Las parte plásticas del equipo no deben tener contacto con sustancias químicas (Ácidos, mercurio, amalgamas)","accesorios":"(1) Tapizado · (1) Butaco\n(1) Reflector · (1) Modulo\n(1) Unidad de Agua","noRequiere":"","permisoComercializacion":"","riesgo":"I","usoMedico":"Diagnostico","tecnologia":"Eléctrico - Electrónico","alimentacion":"Agua, Aire, Electricidad","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-035"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-073"}]},{"sheet":"COMPRESOR","nombre":"COMPRESOR","marca":"DENTAL","modelo":"3HP","serie":"N/A","invima":"NO REQUIERE","descripcion":"Permite el aumento de la presión de aire con el fin de poder operar la unidad odontológica","representante":"N/A","pais":"COLOMBIA","telefonoRep":"N/A","correoRep":"N/A","voltaje":"220","corriente":"7,3 - 6,7","potencia":"1,45 - 1,70","frecuencia":"60","presion":"N/A","temperatura":"10ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 -900","peso":"40","recomendaciones":"No permita el contacto del compresor con sustancia inflamables. Nunca a punte directamente un chorro de aire en alta presión hacia otra persona o la propia piel No utilice el equipo en ambientes explosivo (Gas, liquido o particulas).","accesorios":"(1) Manguera de conexión · (1) Cable de poder","noRequiere":"","permisoComercializacion":"","riesgo":"I","usoMedico":"Apoyo","tecnologia":"Eléctrico - Electrónico","alimentacion":"Electricidad","manuales":"Usuario","tipoManual":"Usuario","calibracion":"No Aplica","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-036"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-074"}]},{"sheet":"TERMOHIGOMETRO","nombre":"TERMOHIGOMETRO","marca":"TEMICA 300","modelo":"HTC-300","serie":"A4799","invima":"N/R","descripcion":"Permite monitoreo de temperatura y humedad","representante":"Equipos y mediciones tecnicas sas","pais":"colombia","telefonoRep":"601 743 1150","correoRep":"contacto@equiposymediciones .com","voltaje":"3VDC","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"0 +50","humedad":"","presionAtmos":"","peso":"0.25","recomendaciones":"Limpie periodicamente, no exponga a la luz directa cambie constantemente baterias","accesorios":"","noRequiere":"","permisoComercializacion":"","riesgo":"I","usoMedico":"Apoyo","tecnologia":"Eléctrico - Electrónico","alimentacion":"Electricidad","manuales":"Usuario","tipoManual":"Usuario","calibracion":"Anual","periodo":6,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-037"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-075"}]},{"sheet":"GRAMERA","nombre":"GRAMERA","marca":"JAZ","modelo":"A02","serie":"BAL-01","invima":"","descripcion":"es una herramienta electrónica o analógica que tiene la capacidad","representante":"Balanzas ureta sas","pais":"Colombia","telefonoRep":"312 694 7608","correoRep":"ventas@basculasureta.com","voltaje":"127","corriente":"1","potencia":"450","frecuencia":"60","presion":"","temperatura":"16ºC - 40ºC","humedad":"30 % - 60%","presionAtmos":"500 - 900","peso":"0.98","recomendaciones":"Verificar que el voltaje sea el correcto al momento de conectar el equipo a la toma eléctrica Instale el equipo en un lugar protegido de los rayos solares y humedad","accesorios":"Cable de Poder · (1) Base","noRequiere":"NR","permisoComercializacion":"","riesgo":"I","usoMedico":"Apoyo","tecnologia":"Eléctrico - Electrónico","alimentacion":"Electricidad","manuales":"","tipoManual":"","calibracion":"No Aplica","periodo":12,"historialOriginal":[{"fecha":"2026-04-17","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-038"},{"fecha":"2026-10-12","tipo":"PREVENTIVO","descripcion":"MANTENIMIENTO PREVENTIVO SPS-076"}]}];

  let bmServiceEquipmentRefreshSeq=0;
  async function bmRefreshNewServiceEquipment(){
    const select=document.getElementById('bmPickEquipment');
    if(!select)return;
    const cid=state.selectedClientId,request=++bmServiceEquipmentRefreshSeq;
    if(!cid){select.replaceChildren(new Option('Primero selecciona un cliente',''));select.dataset.client='';return;}
    const sameClient=select.dataset.client===String(cid);
    if(!sameClient){select.replaceChildren(new Option('Cargando equipos…',''));select.dataset.client='';}
    try{
      const list=await bmEquipments(cid);
      if(request!==bmServiceEquipmentRefreshSeq||state.selectedClientId!==cid||document.getElementById('bmPickEquipment')!==select)return;
      const selected=sameClient?select.value:'';
      select.replaceChildren(new Option('— Ingresar equipo manualmente —',''));
      for(const x of list)select.add(new Option([x.codigo,x.nombre,x.marca,x.modelo,'Serie: '+(x.serie||'N/A')].filter(Boolean).join(' · '),x.id));
      select.dataset.client=String(cid);
      if(selected&&list.some(x=>String(x.id)===selected))select.value=selected;
      else if(selected&&state.editingReport?.equipoId===selected){select.add(new Option('Equipo original',selected));select.value=selected;}
    }catch(e){if(request===bmServiceEquipmentRefreshSeq)toast('No se pudo cargar el inventario del cliente. Vuelve a abrir Nuevo servicio.');}
  }
  document.getElementById('bmPickEquipment')?.addEventListener('change',async (ev)=>{
    const select=ev.target,id=select.value,cid=state.selectedClientId;if(!id||!cid)return;
    const eq=(await bmEquipments(cid)).find(x=>String(x.id)===id);
    if(!eq||state.selectedClientId!==cid||select.value!==id)return;
    for(const [key,value] of [['f_nombreEquipo',eq.nombre],['f_marca',eq.marca],['f_modelo',eq.modelo],['f_serie',eq.serie],['f_sede',eq.ubicacion]]){
      const inp=document.getElementById(key);if(inp)inp.value=value||'';
    }
    bmRefreshChecklist();
  });
  const SPARZA_EQUIPOS = [{"id":"SPZ-EQ-001","codigo":"SPZ-EQ-001","nombre":"AUTOCLAVE","marca":"MELAG","modelo":"MELAtronic 23","serie":"1123-E1012","invima":"2022DM-0025470","riesgo":"IIA","ubicacion":"EQUIPOS DE ESTERILIZACION","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-002","codigo":"SPZ-EQ-002","nombre":"INCUBADORA","marca":"STAR CLAVE","modelo":"ESTANDAR","serie":"IN-035","invima":"N/R","riesgo":"I","ubicacion":"EQUIPOS DE ESTERILIZACION","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-003","codigo":"SPZ-EQ-003","nombre":"CONTRAANGULO","marca":"MEGAGEN","modelo":"1:1","serie":"HC3000295","invima":"2013DM-0010613","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-004","codigo":"SPZ-EQ-004","nombre":"CONTRAANGULO","marca":"BIEN AIR","modelo":"CA 20:1 L","serie":"22A0155","invima":"2019EBC-0020415","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-005","codigo":"SPZ-EQ-005","nombre":"CONTRAANGULO","marca":"COXO","modelo":"CX 234","serie":"IB03-0015","invima":"2022DM-0025705","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-006","codigo":"SPZ-EQ-006","nombre":"CONTRAANGULO","marca":"BIEN AIR","modelo":"CA 20:1 L","serie":"22K0041","invima":"2019EBC-0020415","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-007","codigo":"SPZ-EQ-007","nombre":"CONTRAANGULO","marca":"BIEN AIR","modelo":"CA 20:1 L","serie":"22A0156","invima":"2019EBC-0020415","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-008","codigo":"SPZ-EQ-008","nombre":"CONTRAANGULO","marca":"PRODENTAL","modelo":"L GREEN","serie":"CA2207010082","invima":"2021DM-0023888","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-009","codigo":"SPZ-EQ-009","nombre":"CONTRAANGULO","marca":"MEGAGEN","modelo":"1:1","serie":"HU2300302","invima":"2013DM-0010613","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-010","codigo":"SPZ-EQ-010","nombre":"CONTRAANGULO","marca":"ANTHOGYR","modelo":"20:1","serie":"16-S84874","invima":"2007DM-0001318","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-011","codigo":"SPZ-EQ-011","nombre":"MICROMOTOR","marca":"NSK","modelo":"EX-203C","serie":"A0Z00897","invima":"2015DM-0013299","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-012","codigo":"SPZ-EQ-012","nombre":"MICROMOTOR","marca":"NSK","modelo":"EX-203C","serie":"N/A","invima":"2015DM-0013299","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-013","codigo":"SPZ-EQ-013","nombre":"MICROMOT ELECTRICO","marca":"MICRO-NX","modelo":"ELM-B40S","serie":"HK2002326","invima":"2013DM-0010613","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-014","codigo":"SPZ-EQ-014","nombre":"MICROMOT ELECTRICO","marca":"MICRO-NX","modelo":"ELM-B40S","serie":"HK2002322","invima":"2013DM-0010613","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-015","codigo":"SPZ-EQ-015","nombre":"MICROMOTOR  DE IMPLANTES","marca":"BIEN AIR","modelo":"SWITZERLAN","serie":"22H0025","invima":"2019EBC-0020415","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-016","codigo":"SPZ-EQ-016","nombre":"MICROMOTOR  DE IMPLANTES","marca":"BIEN AIR","modelo":"SWITZERLAN","serie":"21E0013","invima":"2019EBC-0020415","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-017","codigo":"SPZ-EQ-017","nombre":"PIEZA DE ALTA","marca":"PRODENTAL","modelo":"TU","serie":"K2601121866","invima":"2021DM-0023875","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-018","codigo":"SPZ-EQ-018","nombre":"PIEZA DE ALTA","marca":"PRODENTAL","modelo":"TU","serie":"K2601121865","invima":"2021DM-0023875","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-019","codigo":"SPZ-EQ-019","nombre":"PIEZA DE ALTA","marca":"PRODENTAL","modelo":"TUP","serie":"H2409290010","invima":"2021DM-0023875","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-020","codigo":"SPZ-EQ-020","nombre":"PIEZA DE ALTA","marca":"PRODENTAL","modelo":"TUP","serie":"H2409290037","invima":"2021DM-0023875","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-021","codigo":"SPZ-EQ-021","nombre":"PIEZA DE ALTA","marca":"NSK","modelo":"PAX-SU B2","serie":"A7YO1575","invima":"2019DM-0004814-R1","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-022","codigo":"SPZ-EQ-022","nombre":"PUNTA RECTA","marca":"MEGAGEN","modelo":"1:1","serie":"HJ1300280","invima":"2025DM-0031673","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-023","codigo":"SPZ-EQ-023","nombre":"PUNTA RECTA","marca":"NSK","modelo":"EX-6","serie":"FHZ00682","invima":"2011DM-0008355","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-024","codigo":"SPZ-EQ-024","nombre":"PUNTA RECTA","marca":"NSK","modelo":"EX-6","serie":"N/A","invima":"2011DM-0008355","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-025","codigo":"SPZ-EQ-025","nombre":"PUNTA RECTA","marca":"SAESHIN","modelo":"AT-II","serie":"R3BDGH006","invima":"2018DM-0018092","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-026","codigo":"SPZ-EQ-026","nombre":"PUNTA RECTA","marca":"MEGAGEN","modelo":"1:1","serie":"HJ1300276","invima":"2025DM-0031673","riesgo":"IIA","ubicacion":"PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-027","codigo":"SPZ-EQ-027","nombre":"SCALER","marca":"BAOLAI MEDICAL","modelo":"MEGAGEN DMETC","serie":"23F516","invima":"2023DM-0026534","riesgo":"IIA","ubicacion":"EQUIPOS DE PROFILAXIS Y LIMPIEZA ORAL","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-028","codigo":"SPZ-EQ-028","nombre":"SCALER","marca":"BAOLAI MEDICAL","modelo":"MEGAGEN DMETC","serie":"23F517","invima":"2023DM-0026534","riesgo":"IIA","ubicacion":"EQUIPOS DE PROFILAXIS Y LIMPIEZA ORAL","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-029","codigo":"SPZ-EQ-029","nombre":"LAMPARA FOTOCURADO","marca":"RISINGMED","modelo":"CURING LIGHT","serie":"120320140","invima":"2018DM-0018582","riesgo":"IIA","ubicacion":"EQUIPOS DE RESTAURACION ESTETICA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-030","codigo":"SPZ-EQ-030","nombre":"CONSOLA DE IMPLANTES","marca":"BIEN AIR","modelo":"MEG-ENGINE II","serie":"22JOO97","invima":"2021DM-0023461","riesgo":"IIA","ubicacion":"EQUIPOS DE CIRUGIA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-031","codigo":"SPZ-EQ-031","nombre":"LASER ODONTOLOGICO","marca":"BIO LASE","modelo":"EZLASE 940","serie":"7822521","invima":"2016EBC-0015706","riesgo":"IIB","ubicacion":"EQUIPOS DE CIRUGIA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-032","codigo":"SPZ-EQ-032","nombre":"MEDIDOR DE ESTABILIDAD  DE IMPLANTES","marca":"MEGAGEN","modelo":"MEGA ISQ II","serie":"017546","invima":"2025DM-0031464","riesgo":"IIA","ubicacion":"EQUIPOS DE CIRUGIA","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-033","codigo":"SPZ-EQ-033","nombre":"UNIDAD ODONTOLOGICA 1","marca":"MEGAEN","modelo":"ESTANDAR","serie":"007","invima":"N/R","riesgo":"I","ubicacion":"EQUIPOS DE APOYO","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-034","codigo":"SPZ-EQ-034","nombre":"UNIDAD ODONTOLOGICA 2","marca":"MEGAEN","modelo":"N2 CART NB TYPE","serie":"007","invima":"N/R","riesgo":"I","ubicacion":"EQUIPOS DE APOYO","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-035","codigo":"SPZ-EQ-035","nombre":"UNIDAD ODONTOLOGICA 3","marca":"MEGAEN","modelo":"N2 CART NB TYPE","serie":"004","invima":"N/R","riesgo":"I","ubicacion":"EQUIPOS DE APOYO","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-036","codigo":"SPZ-EQ-036","nombre":"COMPRESOR","marca":"DENTAL","modelo":"3HP","serie":"N/A","invima":"N/R","riesgo":"I","ubicacion":"EQUIPOS DE APOYO","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-037","codigo":"SPZ-EQ-037","nombre":"TERMOHIGOMETRO","marca":"TEMICA 300","modelo":"HTC 300","serie":"A4799","invima":"N/A","riesgo":"I","ubicacion":"EQUIPOS DE APOYO","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""},{"id":"SPZ-EQ-038","codigo":"SPZ-EQ-038","nombre":"GRAMERA","marca":"JAZ","modelo":"A02","serie":"BAL-01","invima":"N/R","riesgo":"I","ubicacion":"EQUIPOS DE APOYO","periodo":6,"estado":"Operativo","observaciones":"","foto":"","voltaje":"","corriente":"","potencia":"","frecuencia":"","presion":"","temperatura":"","humedad":"","alimentacion":"","representante":"","manuales":"","recomendaciones":"","calibracion":"No especificada","ultimo":"","proximo":"","accesorios":""}];
  let bmCurrentClient=null,bmTab='resumen',bmSelectedEquipment=null,bmPhotoDraft='',bmEquipmentTab='historial';
  const bmE=(s)=>escapeHtml(s==null?'':String(s));
  const bmIsNA=(s)=>!s || /^(N\/?A|N\/?R|SIN SERIE)$/i.test(String(s).trim());
  const bmCode=(n)=>String(n||'').trim().replace(/[^a-zA-Z0-9-]/g,'-');
  function bmPhotoMarkup(eq){return eq.foto?`<img class="bm-eq-photo" src="${eq.foto}" alt="Foto del equipo">`:'<div class="bm-photo-empty">📷 Sin fotografía — se puede agregar</div>';}
  // Clasificación automática MB: grupo del inventario + subtipo dentro del grupo.
  const BM_GROUPS = [
    'EQUIPOS DE ESTERILIZACION',
    'PIEZAS DE ALTA,MICROMOTORES,CONTRAANGULOS Y PUNTA RECTA',
    'EQUIPOS DE PROFILAXIS Y LIMPIEZA ORAL',
    'EQUIPOS DE RESTAURACION ESTETICA',
    'EQUIPOS DE CIRUGIA',
    'EQUIPOS DE APOYO'
  ];
  const bmNormal=(v)=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
  function bmInferLocation(e){
    const t=bmNormal([e.nombre,e.tipoEquipo,e.tipo,e.modelo].filter(Boolean).join(' '));
    if(/AUTOCLAVE|INCUBADORA|ESTERILIZADOR|SELLADORA|TERMOSELLADORA|LAVADORA|DESTILADOR/.test(t))return BM_GROUPS[0];
    if(/CONTRA ?ANGULO|MICROMOTOR|PIEZA DE (ALTA|BAJA)|PIEZA DE MANO|TURBINA|PUNTA RECTA|MOTOR NEUMATICO|MOTOR ELECTRICO/.test(t))return BM_GROUPS[1];
    if(/SCALER|DETARTRA|PROFILAX|ULTRASONIDO|CAVITRON/.test(t))return BM_GROUPS[2];
    if(/FOTOCUR|LAMPARA LED|LAMPARA DE CURADO/.test(t))return BM_GROUPS[3];
    if(/IMPLANTE|LASER|QUIRURG|MOTOR DE ENDODONCIA|ENDODONCIA/.test(t))return BM_GROUPS[4];
    if(/UNIDAD ODONTOLOG|COMPRESOR|TERMOHIGROM|GRAMERA|BASCULA|MANOMETRO/.test(t))return BM_GROUPS[5];
    return '';
  }
  function bmCategoryForEquipment(e){
    const raw=bmNormal(e.ubicacion);
    const existing=BM_GROUPS.find(x=>bmNormal(x)===raw);
    if(existing)return existing;
    if(/ESTERILIZ/.test(raw))return BM_GROUPS[0];
    if(/PIEZA|MICROMOTOR|CONTRA ?ANGULO|PUNTA RECTA/.test(raw))return BM_GROUPS[1];
    if(/PROFILAX|LIMPIEZA ORAL/.test(raw))return BM_GROUPS[2];
    if(/RESTAURACION/.test(raw))return BM_GROUPS[3];
    if(/CIRUGIA/.test(raw))return BM_GROUPS[4];
    if(/APOYO/.test(raw))return BM_GROUPS[5];
    // Al agregar, si no hay ubicación reconocible, utilizar el tipo de equipo.
    return bmInferLocation(e)||String(e.ubicacion||'SIN CLASIFICAR').trim();
  }
  function bmGroupSubtype(e){
    const t=bmNormal(e.nombre);
    if(/AUTOCLAVE/.test(t))return 1;if(/INCUBADORA/.test(t))return 2;
    if(/CONTRA ?ANGULO/.test(t))return 10;
    if(/MICROMOTOR|MOTOR ELECTRICO|MICROMOT/.test(t))return 20;
    if(/PIEZA DE ALTA|TURBINA|PIEZA DE MANO/.test(t))return 30;
    if(/PUNTA RECTA/.test(t))return 40;
    if(/SCALER/.test(t))return 50;
    return 60;
  }
  function bmOrderedEquipments(items){
    return items.map((e,i)=>({e,i})).sort((a,b)=>{
      const la=bmCategoryForEquipment(a.e),lb=bmCategoryForEquipment(b.e);
      const ga=BM_GROUPS.indexOf(la),gb=BM_GROUPS.indexOf(lb);
      const pa=ga<0?100:ga,pb=gb<0?100:gb;
      if(pa!==pb)return pa-pb;
      if(pa===100&&la!==lb)return la.localeCompare(lb,'es');
      const ta=bmGroupSubtype(a.e),tb=bmGroupSubtype(b.e);
      return ta-tb || a.i-b.i;
    }).map(x=>x.e);
  }
  const BM_PRINT_LOGO = 'data:image/png;base64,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EREREdE0SKJRkv2pABE4h7biG09631+8711//qZXM22KiBKMTxERERHRlLDpn3JApakKM+yIZupeUwJjYKMv/L8vff7kU1YsXsCzQkQ1jE8RERER0eTZbH5f0hHlTGqiZ6T68lKNFMRAFPzcm97zri+e/BeveumJPFVENATjU0RERERERDQ50vSn76FShlGILOAMYF7ytg++711vO+Xtf5IPA54tIhqO8SkiIiKi2WUP0mwjplARPcNI/b/VKjwfVfFgQzjvb//x7z/7sQ8eumIJTxIRjYTxKSIiIiKapMbJfe7Ai0w1bjHGtaiIJswh2b5TwVkt1apA59/xmS/93V+8/WXPO46nh4hGx/gUEU0W91whIqI0RFVPBGPyFNEztoNpYhE487aPnfyR97zjLa99qdGa54WIxlJ9EBFNkGSDzNz7iIiIiOgZyPf9SqWilHLOOaehfcT6xA989MPvOOkjJ70yF/g8RUQ0RoxPEdHUkKZ9m4iIiIjoYG/+iVSrVc/zIjHOKujc//f2d737nSe9582vLeZzPD9ENC6MTxEREREREdFEJCEqKHXi+z727rec9BdvelVnMc/TQkQTwPgUERERERERJVTz/xiaHG9rHUkxTrQTvPNDH3z72056+xteV2xjzhQRTRzjU0RERET0DMYFFOmZKglE2exrm/5X1f5GpZtbWgMl4mLnGoJVAdD2tr/5wrv+9BXvfPWLuM4UEU0e41NERERERETPdFmIqhaDUhZINt4rw8LBiB+7CnIFlKIvfOkrb3nL6//4pc/Xijs5E9HUYHyKiIiIiIjoGcc2f62y2XwC6wALH1AxLKCCsFAuVSNnXv6OD7/2da9+z5++4oQjV/EEEtHUYnyKiIiIiIjomUoABwgs0i+US8NUEAPxAVV2/rtPPuXP3vy617/mFR3tBZ4zIpoOjE8RERER0X66r06yTiwRHUS3NpDd11qgDcpVKG2dhTKIBWHhJe/44Otf9bKTTnz2i044QkR4zoho+jA+RURTw2HY/i5ERHQQVO/skBId3HxB1UErVGOYEJ6PcvzyN73ppc89/jWvevUrT3xJMc9d+YhoJjA+RURT0GnhgDoRER2onrF5YcJHOFtygAAVBw2UY/gh/OJ7P/GZP33liW888Y+WLJzPM0REM4nxKSKaLJvtQkxERAcfcYCDwLoRAhkq/VNZADb9L58Mc/uijngd52Abg5LroxrOR7o41Dhiiwqw6fZ8YiCAU+nyUgoQgVGnfOpTrzzxpa94yYsPXbGcp5uIZgXjU0REREQ0oiSUIQ4y2s+oWh9YnDjH4NTcvqJDVhNzUMCo8zhn7YK2PPD0BK3sVLy1sf228c6ZdUpB6fSiWdt4cJfErWCRfVtgHbTWsUOyC5/neVEsvqcr5UHPBFXlIQaUQYznv/sDf/ScZ73yeSf8yR8dv2wRs6WIaJYxPkVEREREY+i+SxrIaN2Drn0hY+zA0+yRMU3um5sz/+xc+a2jpI/v77eN+8wqC+js0tV/SXo/2tpfJDepNhJHToLQOTGIrShXrZarCrpQhYEO3nryR1/xnGNf/Lxnv+DZx3FtKSKaOxifIqKJc7X2EM8FEdFBW9UL4FuxkAhJQsZIffVa11kABzmAFjaSycQODiiNYan0T4VWsRY7yv+aCx9B9ttAmQF2HEWr+S0pN95jqBg2S1S0yiaXTAHWytCcuNgqCQJXBQSRFYgC/D9514ef/4IXPP9ZR7/o2UcduWIJd+IjojmI8SkimoqWIldXJSI6SDkIoCDJ2jUjdciTHwCggBgOcErx0TC3r+uQh3h2aW3TZQUgds69Z4yh4TGHi9/Ybw1JJs3Coh5DrAUSlYVCEjhO41MKOg9nYOEkgFFvfv97/ujYQ55/wnHHHXfsEYcdohVTGoloTmN8ioiIiIhG7iELoBxEoJTE0rKDG0NQW3PKWW38uGID7fPszTlDIiMCiJXAd6UKjFK2Hvyw9cGn4ddcAXDOOeeaA13TK80dcmP9yfGwk3hHo/421+IvRj9Y4z2WrPumncSwCkrSk+ylP2cMtIYSDOwFgCB42Yc/deiqw56zcsWzjzzkOUcesmLRPBZ5IjqAMD5FRERERCNyoiABlEKl6kwQN+WwZPPEVNYRjx1cFAdFiBcZrmszZy8qgCygpMRFVYQaUNap2i6NToDW69yrYQUAcBbWwblpfc9jjyFNKNo0feuj22GnfvjXqF0S1/DjMQAoP9ceD1as5yGK4XnpdRHvJW9/54qFXccun3fsYSsOW7XikENWrVi2lBP3iOjAxfgUERERjd4t5DStZ7T5CxZ87+zzxInWWloWBnGx2GRZdOWgnHVOYviecHHCOaeeHtX0XUE1BiwQ1lfAr8WnRrmOSaqPCERDS/07M1EvjfA1xvD9ET/OmEvsWHaobPxtta+T4JMboWpteX85vxKFJ779PZ1LFyxdtmTRgq4VixcctnTRkcuXHLK4K/Q9lmoiOmgwPkVEk2gcikAXIFlD16pWw4n1bWVGaCRPtB158IshEhvDE0Ozy4qGzgMSO8T1jhbXMZnCmEEYydw9n0sXdP31u99w8BZvBV0Y9Xk0iTWY0iiG3f8TcGIpL27cxcbW34CCA1CB7YeN3/jWt0L5kfKdeErS57pSIqIAKOVECQAlKvlCK6VEiUBEaZ1O9xMRJQqAJH8HiIhSKvsi+Y5SWYJPw4+p7G9H/A1wUCK1t6GTvx3lN6Rf135s6NvIfpVkCUdOKZV8rUREqca/rZ0Kqf+8KJV+3Xx0af3+G/6tkuS3udqBkn/o0lWk0p9XIkqpjo6ORQsXLJg/zzPsuBHRQU4cB0WJaKK27+3Z3dMvSJefENeyie3QOvQkrf53638+rmptvK37ufr7nRMHwFp3zCFLjdYsbzRbNu3s7ukfkFarzHAayZRwgNL6mJWLeSpm3u7unt+tvl8pqUcrlEgtFOKUUkqJOLgsSCG1wMGQ+EVDPEKy+EISi3HDAyWqHiiRhnhNGrtp/rWq9sbSfzgsvjP8b4f/lUDSzwSo+oGguGY2ERHNDYxPERERERERERHRbOKACRERERERERERzSbGp4iIiIiIiIiIaDYxPkVERERERERERLOJ8SkiIiIiIiIiIppNjE8REREREREREdFsYnyKiIiIiIiIiIhmE+NTREREREREREQ0mxifIiIiIiIiIiKi2cT4FBERERERERERzSbGp4iIiIiIiIiIaDYxPkVERERERERERLOJ8SkiIiIiIiIiIppNjE8REREREREREdFsYnyKiIiIiIiIiIhmE+NTREREREREREQ0mxifIiIiIiIiIiKi2cT4FBERERERERERzSbGp4iIiIiIiIiIaDYxPkVERERERERERLOJ8SkiIiIiIiIiIppNjE8REREREREREdFsYnyKiIiIiIiIiIhmE+NTREREREREREQ0mxifIiIiIiIiIiKi2cT4FBERERERERERzSbGp4iIiIiIiIiIaDYxPkVERERERERERLOJ8SkiIiIiIiIiIppNjE8REREREREREdFsYnyKiIiIiIiIiIhmE+NTREREREREREQ0mxifIiIiIiIiIiKi2cT4FBERERERERERzSbGp4iIiIiIiIiIaDYxPkVERERERERERLOJ8SkiIiIiIiIiIppNjE8REREREREREdFsYnyKiIiIiIiIiIhmE+NTREREREREREQ0mxifIiIiIiIiIiKi2cT4FBERERERERERzSbGp4iIiIiIiIiIaDYxPkVERERERERERLOJ8SkiIiIiIiIiIppNjE8REREREREREdFsYnyKiIiIiIiIiIhmE+NTREREREREREQ0mxifIiIiIiIiIiKi2cT4FBERERERERERzSbGp4iIiIiIiIiIaDYxPkVERERERERERLOJ8SkiIiIiIiIiIppNjE8REREREREREdFsYnyKiIiIiIiIiIhmE+NTREREREREREQ0mxifIiIiIiIiIiKi2cT4FBERERERERERzSbGp4iIiIiIiIiIaDYxPkVERERERERERLOJ8SkiIiIiIiIiIppNjE8REREREREREdFsYnyKiIiIiIiIiIhmE+NTREREREREREQ0mxifIiIiIiIiIiKi2cT4FBERERERERERzSbGp4iIiIiIiIiIaDYxPkVERERERERERLOJ8SkiIiIiIiIiIppNjE8REREREREREdFsYnyKiIiIiIiIiIhmE+NTREREREREREQ0mxifIiIiIiIiIiKi2cT4FBERERERERERzSbGp4iIiIiIiIiIaDYxPkVERERERERERLOJ8SkiIiIiIiIiIppNjE8REREREREREdFsYnyKiIiIiIiIiIhmE+NTREREREREREQ0mxifIiIiIiIiIiKi2cT4FBERERERERERzSbGp4iIiIiIiIiIaDYxPkVERERERERERLOJ8SkiIiIiIiIiIppNjE8REREREREREdFsYnyKiIiIiIiIiIhmE+NTREREREREREQ0mxifIiIiIiIiIiKi2cT4FBERERERERERzSbGp4iIiIiIiIiIaDYxPkVERERERERERLOJ8SkiIiIiIiIiIppNjE8REREREREREdFsYnyKiIiIiIiIiIhmE+NTREREREREREQ0mxifIiIiIiIiIiKi2cT4FBERERERERERzSbGp4iIiIiIiIiIaDYxPkVERERERERERLOJ8SkiIiIiIiIiIppNjE8REREREREREdFsYnyKiIiIiIiIiIhmE+NTREREREREREQ0mxifIiIiIiIiIiKi2cT4FBERERERERERzSbGp4iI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';
  async function bmEquipments(cid){const a=await storeGet('equipos:'+cid);return bmOrderedEquipments(Array.isArray(a)?a:[]);}
  async function bmSaveEquipments(cid,a){const ok=await storeSet('equipos:'+cid,bmOrderedEquipments(a));if(ok&&state.selectedClientId===cid)await bmRefreshNewServiceEquipment();return ok;}
  async function bmRemoveEquipment(eid){
    const list=await bmEquipments(bmCurrentClient),eq=list.find(x=>x.id===eid);
    if(!eq)return;
    const history=bmEquipmentReports(eq);
    const detail=history.length?`\n\nTiene ${history.length} reporte(s) histórico(s). Se conservarán como evidencia y NO se borrarán.`:'';
    if(!confirm(`¿Eliminar \"${eq.nombre}\" (${eq.marca||''} ${eq.modelo||''})?\n\nDesaparecerá del inventario, las hojas de vida y el cronograma del cliente.${detail}\n\nEsta acción no se puede deshacer desde BIO-MIND.`))return;
    const saved=await bmSaveEquipments(bmCurrentClient,list.filter(x=>x.id!==eid));
    if(!saved){toast('No se pudo eliminar el equipo. Verifica el almacenamiento.');return;}
    bmSelectedEquipment=null;bmEquipmentTab='general';
    toast('Equipo retirado del inventario, hojas de vida y cronograma. Reportes históricos conservados.');
    await bmRenderFicha();
  }
  function bmGetClient(){return state.clients.find(c=>c.id===bmCurrentClient);}
  function bmGetReports(){return state.reports.filter(r=>r.clienteId===bmCurrentClient);}
  function bmEquipmentReports(eq){return bmGetReports().filter(r=>r.equipoId===eq.id||(!bmIsNA(eq.serie)&&String(r.serie||'').trim().toUpperCase()===String(eq.serie).trim().toUpperCase()));}
  async function bmOpenClient(id){bmCurrentClient=id;bmTab='resumen';bmSelectedEquipment=null;document.getElementById('clientesList').style.display='none';document.querySelector('.biomod-head').style.display='none';document.getElementById('btnAbrirNuevoCliente').style.display='none';document.getElementById('bmFicha').hidden=false;await bmRenderFicha();document.getElementById('bmFicha').scrollIntoView({behavior:'smooth',block:'start'});}
  function bmCloseClient(){bmCurrentClient=null;bmSelectedEquipment=null;document.getElementById('bmFicha').hidden=true;document.getElementById('clientesList').style.display='';document.querySelector('.biomod-head').style.display='';document.getElementById('btnAbrirNuevoCliente').style.display='';}
  function bmNorm(v){let x=String(v??'').trim().toUpperCase().replace(/\s+/g,' ');if(x==='MEGAEN')return 'MEGAGEN';if(x==='BIO LASE')return 'BIOLASE';return x;}
  function bmFindMatchingFicha(eq,used){
    // Serial N/A no identifica un equipo: se usa marca+modelo y se evita asignar una ficha dos veces.
    const serial=bmNorm(eq.serie);const sane=serial&&!['N/A','N/R','NA','NR'].includes(serial);
    let at=-1;
    if(sane){at=BM_HOJAS_ORIGINALES.findIndex((f,i)=>!used.has(i)&&bmNorm(f.serie)===serial&&bmNorm(f.marca)===bmNorm(eq.marca));}
    if(at<0){at=BM_HOJAS_ORIGINALES.findIndex((f,i)=>!used.has(i)&&bmNorm(f.marca)===bmNorm(eq.marca)&&bmNorm(f.modelo)===bmNorm(eq.modelo)&&(!sane||bmNorm(f.serie)===serial));}
    if(at>=0){used.add(at);return BM_HOJAS_ORIGINALES[at];}
    return null;
  }
  async function bmImportTechnicalSheets(cid){
    const original=await bmEquipments(cid);
    const used=new Set(); let changed=0;
    const updated=original.map(eq=>{
      const ficha=bmFindMatchingFicha(eq,used);if(!ficha)return eq;
      if(eq.fuenteHojaOriginal===ficha.sheet)return eq;
      const copied={...eq};
      for(const [k,value] of Object.entries(ficha)){
        if(['sheet','historialOriginal','nombre','serie','marca','modelo'].includes(k))continue;
        if(value!=='' && value!==null && value!==undefined && (copied[k]==null||copied[k]===''))copied[k]=value;
      }
      copied.fuenteHojaOriginal=ficha.sheet;
      copied.historialOriginal=ficha.historialOriginal;
      changed++;return copied;
    });
    if(changed){const ok=await bmSaveEquipments(cid,updated);if(!ok)return -1;}
    return changed;
  }
  const bmDocKey=(cid,eid)=>'original-form:'+cid+':'+(eid||'cliente');
  function bmDownloadBlob(blob,name){
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),8000);
  }
  async function bmStoreOriginal(file,eid){
    if(!file)return;
    const suffix=file.name.toLowerCase();
    if(!/\.(pdf|xlsx|xls)$/.test(suffix)){toast('Selecciona PDF o Excel original');return;}
    if(file.size>25*1024*1024){toast('El archivo excede 25 MB');return;}
    const ok=await photoSet(bmDocKey(bmCurrentClient,eid),{blob:file,name:file.name,type:file.type||'application/octet-stream'});
    if(ok){toast('Formato original guardado sin modificaciones');await bmRenderFicha(); if(eid)await bmShowEquipment(eid);}
    else toast('No se pudo guardar el original. Verifica el almacenamiento del navegador.');
  }
  async function bmOpenOriginal(eid){
    const doc=await photoGet(bmDocKey(bmCurrentClient,eid));
    if(!doc||!doc.blob){toast('Primero adjunta el formato original');return;}
    if(/\.pdf$/i.test(doc.name)){
      const url=URL.createObjectURL(doc.blob);
      const w=window.open(url,'_blank');
      if(!w)bmDownloadBlob(doc.blob,doc.name);
      setTimeout(()=>URL.revokeObjectURL(url),120000);
    }else{
      bmDownloadBlob(doc.blob,doc.name);
      toast('Reporte guardado. Historial y cronograma del equipo actualizados.');
    }
  }

  const bmTabs=[['resumen','Resumen'],['inventario','Inventario de equipos'],['hojas','Hojas de vida'],['cronograma','Cronograma'],['reportes','Reportes']];
  async function bmRenderFicha(){
    const c=bmGetClient();if(!c){bmCloseClient();return;}
    const equipments=await bmEquipments(c.id),reports=bmGetReports();
    document.getElementById('bmFicha').dataset.clientId=c.id;
    document.getElementById('bmFicha').dataset.clientName=c.nombre||'';
    document.getElementById('bmFicha').innerHTML=`<header class="bm-header"><div><button type="button" data-bm-action="back">← Volver a clientes</button><h2>${bmE(c.nombre)}</h2><small>${bmE(c.ciudad||'')} ${c.nit?' · NIT '+bmE(c.nit):''} · ${equipments.length} equipos registrados</small></div><div style="font-size:30px;font-weight:900;letter-spacing:-1px">MB<span style="font-size:11px;font-weight:600;display:block;letter-spacing:1px">EQUIPOS BIOMÉDICOS</span></div></header>
    <nav class="bm-tabs" aria-label="Secciones del cliente">${bmTabs.map(([key,label])=>`<button type="button" class="bm-tab ${bmTab===key?'active':''}" data-bm-tab="${key}">${label}</button>`).join('')}</nav><div id="bmSection"></div>`;
    await bmRenderSection(equipments,reports,c);
  }
  async function bmRenderSection(equipments,reports,c){
    const section=document.getElementById('bmSection');if(!section)return;
    if(bmTab==='resumen'){
      section.innerHTML=`<div class="bm-kpis"><div class="bm-kpi"><strong>${equipments.length}</strong><span>Equipos en inventario</span></div><div class="bm-kpi"><strong>${equipments.filter(x=>x.fuenteHojaOriginal).length}</strong><span>Equipos con ficha técnica</span></div><div class="bm-kpi"><strong>${reports.length}</strong><span>Reportes de servicio</span></div><div class="bm-kpi"><strong>${equipments.filter(x=>x.periodo).length}</strong><span>Equipos con periodicidad</span></div></div><div class="bm-panel" style="margin-top:16px"><h3>Expediente del cliente</h3><div class="bm-overview-list"><div class="bm-overview-card"><h4>🗂️ Inventario</h4><p>Marca, modelo, serie (incluye N/A), INVIMA y clasificación de cada equipo.</p><button class="bm-btn secondary" data-bm-goto="inventario">Consultar equipos</button></div><div class="bm-overview-card"><h4>📄 Hojas de vida</h4><p>Datos técnicos, fotografía, observaciones opcionales e historial vinculado.</p><button class="bm-btn secondary" data-bm-goto="hojas">Abrir hojas de vida</button></div><div class="bm-overview-card"><h4>📅 Cronograma</h4><p>Periodicidad registrada y fechas individuales para realizar mantenimientos.</p><button class="bm-btn secondary" data-bm-goto="cronograma">Consultar cronograma</button></div><div class="bm-overview-card"><h4>🛠️ Reportes</h4><p>Historial de preventivos y correctivos asociados al cliente.</p><button class="bm-btn secondary" data-bm-goto="reportes">Consultar reportes</button></div></div></div>`;
      return;
    }
    if(bmTab==='inventario'||bmTab==='hojas'){
      const hojas=bmTab==='hojas';
      section.innerHTML=`<div class="bm-panel"><h3>${hojas?'Hojas de vida':'Inventario de equipos'} · ${bmE(c.nombre)}</h3>${!hojas?'<p style="font-size:12px;color:#4a6875">Modifica los equipos desde el listado. El PDF toma los datos guardados y respeta la tabla original en una sola página horizontal.</p>':''}<div class="bm-actions"><button class="bm-btn" data-erp-action="new-sheet">${hojas?'+ Nueva hoja de vida':'+ Registrar equipo'}</button>${!hojas?'<button class="bm-btn secondary" data-bm-print="inventario">Imprimir inventario</button>':''}</div><input class="bm-search" id="bmSearchEquip" placeholder="Buscar equipo, marca, modelo, serie o código" autocomplete="off"><div id="bmEquipmentList"></div></div>`;
      const input=document.getElementById('bmSearchEquip');input.addEventListener('input',()=>bmRenderEquipTable(equipments,input.value,hojas));bmRenderEquipTable(equipments,'',hojas);return;
    }
    if(bmTab==='cronograma'){await bmRenderERPPlanning('2026');return;}
    if(bmTab==='reportes'){
      section.innerHTML=`<div class="bm-panel"><h3>Reportes técnicos · ${bmE(c.nombre)}</h3><div class="bm-actions"><button class="bm-btn" data-bm-action="new-service">+ Nuevo servicio</button></div>${reports.length?`<div class="bm-tablewrap"><table class="bm-table"><thead><tr><th>Fecha</th><th>Reporte</th><th>Tipo</th><th>Equipo</th><th>Marca / Modelo</th><th>Serie</th><th>Creado por</th><th>Acción</th></tr></thead><tbody>${reports.map(r=>`<tr><td>${bmE(r.fecha)}</td><td>${bmE(r.numero||'—')}</td><td>${bmE(atlasServiceLabel(r.tipoMantenimiento))}</td><td>${bmE(r.nombreEquipo)}</td><td>${bmE(r.marca)} ${bmE(r.modelo)}</td><td>${bmE(r.serie||'N/A')}</td><td>${bmE(atlasAuditName(r))}</td><td><button type="button" class="bm-btn secondary" data-bm-open-report="${bmE(r.id)}" style="white-space:nowrap">Ver reporte</button></td></tr>`).join('')}</tbody></table></div>`:'<div class="bm-empty">Aún no hay reportes guardados para este cliente. Los archivos de Excel de Sparza no se han convertido en reportes internos.</div>'}</div>`;return;
    }
  }
  function bmRenderEquipTable(equipments,q,hojas){equipments=bmOrderedEquipments(equipments);const holder=document.getElementById('bmEquipmentList');if(!holder)return;const filtered=equipments.filter(e=>[e.nombre,e.marca,e.modelo,e.serie,e.codigo].join(' ').toLowerCase().includes(q.toLowerCase()));holder.innerHTML=filtered.length?`<div class="bm-tablewrap"><table class="bm-table"><thead><tr><th>Código</th><th>Equipo</th><th>Marca</th><th>Modelo</th><th>Serie</th><th>INVIMA</th><th>Riesgo</th><th>Acción</th></tr></thead><tbody>${filtered.map(x=>`<tr><td><b>${bmE(x.codigo)}</b></td><td>${bmE(x.nombre)}</td><td>${bmE(x.marca)}</td><td>${bmE(x.modelo)}</td><td>${bmE(x.serie)}</td><td>${bmE(x.invima||'N/R')}</td><td>${bmE(x.riesgo||'—')}</td><td><button class="bm-btn secondary" data-bm-equipment="${bmE(x.id)}">${hojas?'Ver hoja de vida':'Ver / Editar'}</button> <button class="bm-btn secondary" style="color:#a52e35;border-color:#edbfc3" data-bm-delete="${bmE(x.id)}">Eliminar</button></td></tr>`).join('')}</tbody></table></div>`:'<div class="bm-empty">Sin equipos para mostrar. Puedes registrar un equipo o importar Sparza.</div>';}
  function bmDateView(iso){
    if(!iso)return 'Sin registrar';
    const m=String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m?`${m[3]}/${m[2]}/${m[1]}`:bmE(iso);
  }
  function bmEquipmentPlan(eq){
    const year=String(new Date().getFullYear());
    const entries=[];
    const monthNames=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
    for(const [yearKey,months] of Object.entries(eq.programacion||{})){
      for(const [key,value] of Object.entries(months||{})){
        const found=/^(\d{1,2})-(P|C)$/.exec(key);
        if(!found||!value)continue;
        const [_,m,type]=found;
        if(Number(m)<1||Number(m)>12)continue;
        entries.push({year:yearKey,month:Number(m),type,state:value});
      }
    }
    entries.sort((x,y)=>Number(y.year)-Number(x.year)||y.month-x.month);
    return {year,entries,monthNames};
  }
  // Fecha del PRÓXIMO PREVENTIVO: procede únicamente del cronograma del equipo.
  // El cronograma se programa por MES: no se inventa un día del mes ni se usa
  // la última intervención correctiva o una estimación por periodicidad.
  function bmNextScheduledPreventive(eq){
    const now=new Date();
    const currentYear=now.getFullYear(),currentMonth=now.getMonth()+1;
    const candidates=[];
    for(const [year,months] of Object.entries(eq.programacion||{})){
      if(!/^\d{4}$/.test(year))continue;
      for(const [key,value] of Object.entries(months||{})){
        const match=/^(\d{1,2})-P$/.exec(key);
        if(!match||String(value).toUpperCase()!=='P')continue;
        const month=Number(match[1]),y=Number(year);
        if(month<1||month>12||y<currentYear||(y===currentYear&&month<currentMonth))continue;
        candidates.push({year:y,month});
      }
    }
    candidates.sort((a,b)=>a.year-b.year||a.month-b.month);
    if(!candidates.length)return 'Sin programar';
    const x=candidates[0];
    const names=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
    return names[x.month-1]+' '+x.year;
  }
  async function bmShowEquipment(id){
    const equipments=await bmEquipments(bmCurrentClient),eq=equipments.find(x=>x.id===id);
    if(!eq)return;
    bmSelectedEquipment=id;
    const reports=[...bmEquipmentReports(eq)].sort((a,b)=>String(b.fecha||'').localeCompare(String(a.fecha||'')));
    const planning=bmEquipmentPlan(eq);
    const recordCount=reports.length;
    const active=(tab)=>bmEquipmentTab===tab?'active':'';
    const tabButton=(tab,label)=>`<button type="button" role="tab" aria-selected="${bmEquipmentTab===tab}" class="bm-tab ${active(tab)}" data-bm-equipment-tab="${tab}">${label}</button>`;
    const details=([['Código interno',eq.codigo],['Nombre del equipo',eq.nombre],['Marca',eq.marca],['Modelo',eq.modelo],['Número de serie',eq.serie||'N/A'],['Registro INVIMA',eq.invima],['Nivel de riesgo',eq.riesgo],['Ubicación',eq.ubicacion],['Estado',eq.estado],['Periodicidad',eq.periodo?eq.periodo+' meses':'No definida'],['Último mantenimiento',eq.ultimo?bmDateView(eq.ultimo):'No registrado'],['Próximo preventivo',bmNextScheduledPreventive(eq)]]);
    let content='';
    if(bmEquipmentTab==='general'){
      content=`<div class="bm-fields">${details.map(([k,v])=>`<div class="bm-field"><b>${bmE(k)}</b>${bmE(v||'—')}</div>`).join('')}</div><h4>Especificaciones y documentación</h4><div class="bm-fields">${[['Voltaje',eq.voltaje],['Corriente',eq.corriente],['Potencia',eq.potencia],['Frecuencia',eq.frecuencia],['Presión',eq.presion],['Temperatura',eq.temperatura],['Humedad',eq.humedad],['Alimentación',eq.alimentacion],['Representante',eq.representante],['Manuales',eq.manuales],['Calibración',eq.calibracion],['Accesorios',eq.accesorios],['Recomendaciones',eq.recomendaciones]].map(([k,v])=>`<div class="bm-field"><b>${bmE(k)}</b>${bmE(v||'No registrado')}</div>`).join('')}</div>`;
    }else if(bmEquipmentTab==='historial'){
      content=`<div class="bm-actions"><button type="button" class="bm-btn" data-bm-action="new-service-equipment" data-eqid="${bmE(eq.id)}">+ Registrar mantenimiento</button></div>${reports.length?`<div class="bm-tablewrap"><table class="bm-table"><thead><tr><th>Fecha</th><th>Tipo</th><th>N.º reporte</th><th>Técnico</th><th>Checklist</th><th>Acción</th></tr></thead><tbody>${reports.map(r=>`<tr><td>${bmDateView(r.fecha)}</td><td>${bmE(atlasServiceLabel(r.tipoMantenimiento))}</td><td><b>${bmE(r.numero||'—')}</b></td><td>${bmE(r.tecnico||'—')}</td><td>${r.checklistMB?.checks?.length?`${r.checklistMB.checks.length} actividades`:'—'}</td><td><button type="button" class="bm-btn secondary" data-bm-open-report="${bmE(r.id)}">Ver reporte / PDF</button></td></tr>`).join('')}</tbody></table></div>`:'<p class="bm-empty">Aún no se han creado reportes desde BIO-MIND para este equipo. El historial importado del Excel se conserva por separado.</p>'}${eq.historialOriginal?.length?`<details class="bm-import-history"><summary>Ver registros históricos importados del Excel (${eq.historialOriginal.length})</summary><div class="bm-tablewrap"><table class="bm-table"><thead><tr><th>Fecha</th><th>Tipo</th><th>Descripción / reporte</th></tr></thead><tbody>${eq.historialOriginal.map(h=>`<tr><td>${bmE(h.fecha||h.date||'—')}</td><td>${bmE(h.tipo||'—')}</td><td>${bmE(h.descripcion||h.actividad||h.numero||'—')}</td></tr>`).join('')}</tbody></table></div></details>`:''}`;
    }else if(bmEquipmentTab==='hoja'){
      content=`<p class="bm-erp-note">La hoja de vida utiliza los datos actuales de este equipo y el historial de reportes asociados. Los documentos PDF mantienen el formato MB acordado.</p><div class="bm-actions"><button type="button" class="bm-btn" data-bm-print="hoja" data-eqid="${bmE(eq.id)}">Imprimir / Guardar PDF MB</button><button type="button" class="bm-btn secondary" data-bm-edit="${bmE(eq.id)}">Editar datos técnicos</button></div>`;
    }else if(bmEquipmentTab==='cronograma'){
      content=`<div class="bm-kpis"><div class="bm-kpi"><strong>${bmE(eq.periodo||'—')}</strong><span>Periodicidad (meses)</span></div><div class="bm-kpi"><strong>${bmDateView(eq.ultimo)}</strong><span>Último mantenimiento</span></div><div class="bm-kpi"><strong>${bmE(bmNextScheduledPreventive(eq))}</strong><span>Próximo preventivo (cronograma)</span></div></div><div class="bm-actions"><button type="button" class="bm-btn secondary" data-bm-action="equipment-planning">Abrir cronograma completo</button></div>${planning.entries.length?`<div class="bm-tablewrap"><table class="bm-table"><thead><tr><th>Año</th><th>Mes</th><th>Tipo</th><th>Estado</th></tr></thead><tbody>${planning.entries.map(e=>`<tr><td>${bmE(e.year)}</td><td>${planning.monthNames[e.month-1]}</td><td>${e.type==='P'?'Preventivo':'Correctivo'}</td><td>${{P:'Programado',R:'Realizado',X:'Pendiente'}[e.state]||bmE(e.state)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="bm-empty">Todavía no hay meses marcados en el cronograma. Puedes programarlos desde el cronograma del cliente.</p>'}<p class="bm-erp-note">Se muestra únicamente el próximo preventivo programado en el cronograma. La programación mensual no incluye un día específico.</p>`;
    }else if(bmEquipmentTab==='documentos'){
      content=`<p class="bm-erp-note">Documentos asociados a este equipo y sus reportes, sin crear archivos duplicados.</p><div class="bm-actions"><button type="button" class="bm-btn" data-bm-print="hoja" data-eqid="${bmE(eq.id)}">Imprimir hoja de vida MB</button><button type="button" class="bm-btn secondary" data-bm-action="upload-original-equipment" data-eqid="${bmE(eq.id)}">Adjuntar documento original</button><button type="button" class="bm-btn secondary" data-bm-action="open-original-equipment" data-eqid="${bmE(eq.id)}">Abrir original adjunto</button></div><h4>Reportes del equipo</h4>${reports.length?`<div class="bm-tablewrap"><table class="bm-table"><thead><tr><th>Fecha</th><th>Reporte</th><th>Documento</th></tr></thead><tbody>${reports.map(r=>`<tr><td>${bmDateView(r.fecha)}</td><td>${bmE(r.numero||'—')}</td><td><button class="bm-btn secondary" data-bm-open-report="${bmE(r.id)}">Ver / imprimir PDF</button></td></tr>`).join('')}</tbody></table></div>`:'<p class="bm-empty">No hay reportes asociados todavía.</p>'}`;
    }
    document.getElementById('bmSection').innerHTML=`<div class="bm-panel bm-asset-card"><button type="button" class="bm-backlink" data-bm-action="equip-list">← Volver al inventario</button><div class="bm-asset-hero"><div class="bm-asset-photo">${bmPhotoMarkup(eq)}</div><div><span class="bm-asset-kicker">FICHA ÚNICA DEL EQUIPO · ${bmE(eq.codigo||'')}</span><h3>${bmE(eq.nombre)}</h3><p><b>${bmE(eq.marca||'Sin marca')}</b> · ${bmE(eq.modelo||'Sin modelo')}</p><p>Serie: <b>${bmE(eq.serie||'N/A')}</b> &nbsp; | &nbsp; INVIMA: <b>${bmE(eq.invima||'N/R')}</b></p><p>Ubicación: ${bmE(eq.ubicacion||'No registrada')} &nbsp; | &nbsp; Riesgo: ${bmE(eq.riesgo||'—')}</p></div><div class="bm-asset-status"><b>${bmE(eq.estado||'Registrado')}</b><small>${recordCount} reporte(s) en BIO-MIND</small><small>Próximo preventivo: ${bmE(bmNextScheduledPreventive(eq))}</small></div></div><div class="bm-actions"><button class="bm-btn" data-bm-action="new-service-equipment" data-eqid="${bmE(eq.id)}">+ Nuevo mantenimiento</button><button class="bm-btn secondary" data-bm-edit="${bmE(eq.id)}">Editar equipo</button><button class="bm-btn secondary" data-erp-action="save-model" data-eqid="${bmE(eq.id)}">Guardar modelo en biblioteca</button><button class="bm-btn secondary" style="color:#a52e35;border-color:#edbfc3" data-bm-delete="${bmE(eq.id)}">Eliminar equipo</button></div></div><div class="bm-panel bm-asset-panel"><nav class="bm-tabs bm-asset-tabs" role="tablist" aria-label="Información del equipo">${tabButton('general','Información general')}${tabButton('hoja','Hoja de vida')}${tabButton('historial','Historial')}${tabButton('cronograma','Cronograma')}${tabButton('documentos','Documentos')}</nav><div class="bm-asset-tabbody">${content}</div></div>`;
  }

  const bmFields=[['nombre','Nombre del equipo *'],['marca','Marca'],['modelo','Modelo'],['serie','Serie (N/A si no existe o está borrada)'],['ubicacion','Ubicación'],['invima','Registro INVIMA actual / N/R'],['invimaAnterior','Registro INVIMA anterior'],['riesgo','Nivel de riesgo'],['estado','Estado'],['periodo','Periodicidad en meses'],['ultimo','Último mantenimiento (fecha)'],['voltaje','Voltaje'],['corriente','Corriente'],['potencia','Potencia'],['frecuencia','Frecuencia'],['presion','Presión'],['temperatura','Temperatura de trabajo'],['humedad','Humedad'],['alimentacion','Fuentes de alimentación'],['representante','Fabricante / Representante'],['manuales','Manuales disponibles'],['calibracion','Frecuencia de calibración'],['accesorios','Accesorios'],['recomendaciones','Recomendaciones del fabricante'],['descripcion','Descripción del equipo'],['manifiesto','Manifiesto importación'],['noRequiere','No requiere registro sanitario'],['permisoComercializacion','Permiso comercialización'],['pais','País del representante'],['telefonoRep','Teléfono del representante'],['correoRep','Correo del representante'],['usoMedico','Uso médico'],['tecnologia','Tecnología predominante'],['presionAtmos','Presión atmosférica (mmHg)'],['peso','Peso neto (kg)'],['observaciones','Observaciones opcionales'],['producto','Producto / familia'],['fabricante','Fabricante'],['referencia','Número de referencia'],['anioFabricacion','Año de fabricación'],['marcaTubo','Marca del tubo RX'],['modeloTubo','Modelo del tubo RX'],['serieTubo','Serie del tubo / ánodo RX'],['modeloCabezal','Modelo del cabezal RX'],['serieCabezal','Serie del cabezal RX'],['anioTubo','Año de fabricación del tubo RX'],['kvTubo','Voltaje del tubo RX (kV)'],['maTubo','Corriente del tubo RX (mA)'],['chasisModelo','Modelo chasis del tubo'],['chasisSerie','Serie chasis del tubo']];
  /* ERP: catálogo de modelos construido a partir de las fichas técnicas de Sparza.
     La serie, foto, ubicación, código y fechas son datos del activo, nunca del modelo. */
  const bmModelFields=['nombre','marca','modelo','producto','fabricante','invima','invimaAnterior','marcaTubo','modeloTubo','modeloCabezal','kvTubo','maTubo','chasisModelo','riesgo','voltaje','corriente','potencia','frecuencia','presion','temperatura','humedad','alimentacion','representante','manuales','calibracion','accesorios','recomendaciones','descripcion','manifiesto','noRequiere','permisoComercializacion','pais','telefonoRep','correoRep','usoMedico','tecnologia','presionAtmos','peso','periodo'];
  const bmModelKey=x=>bmNorm(x.marca)+'|'+bmNorm(x.modelo)+'|'+bmNorm(x.nombre);
  const BM_SEPTEMBER_LIBRARY=[{"nombre":"AUTOCLAVE","marca":"MINIKLAV-GV","modelo":"12 LITROS","invima":"","riesgo":"","periodo":"","_source":"Excel de septiembre de 2026 — modelo de referencia"},{"nombre":"COMPRESOR","marca":"SCHULZ","modelo":"CSD 18","invima":"","riesgo":"","periodo":"","_source":"Excel de septiembre de 2026 — modelo de referencia"},{"nombre":"BOMBA","marca":"EVOTECH","modelo":"E-VAC 1HP PREMIUM","invima":"","riesgo":"","periodo":"","_source":"Excel de septiembre de 2026 — modelo de referencia"},{"nombre":"SELLADORA","marca":"BIO ART","modelo":"BIOPACK","invima":"","riesgo":"","periodo":"","_source":"Excel de septiembre de 2026 — modelo de referencia"},{"nombre":"LAMPARA DE FOTOCURADO","marca":"VALO","modelo":"CORDELESS","invima":"","riesgo":"","periodo":"","_source":"Excel de septiembre de 2026 — modelo de referencia"},{"nombre":"CONTRAANGULO","marca":"NSK","modelo":"FX23 1:1","invima":"","riesgo":"","periodo":"","_source":"Excel de septiembre de 2026 — modelo de referencia"},{"nombre":"CONTRAANGULO","marca":"WOODPECKER","modelo":"BR-422","invima":"","riesgo":"","periodo":"","_source":"Excel de septiembre de 2026 — modelo de referencia"},{"nombre":"CONTRAANGULO","marca":"WOODPECKER","modelo":"WJ-45TL","invima":"","riesgo":"","periodo":"","_source":"Excel de septiembre de 2026 — modelo de referencia"},{"nombre":"MICROMOTOR","marca":"NSK","modelo":"FX205 B2","invima":"","riesgo":"","periodo":"","_source":"Excel de septiembre de 2026 — modelo de referencia"},{"nombre":"MICROMOTOR","marca":"WOODPECKER","modelo":"E-MT","invima":"","riesgo":"","periodo":"","_source":"Excel de septiembre de 2026 — modelo de referencia"},{"nombre":"PUNTA RECTA","marca":"NSK","modelo":"EX6C","invima":"","riesgo":"","periodo":"","_source":"Excel de septiembre de 2026 — modelo de referencia"},{"nombre":"PIEZA DE ALTA","marca":"NSK","modelo":"PANA MAX","invima":"","riesgo":"","periodo":"","_source":"Excel de septiembre de 2026 — modelo de referencia"},{"nombre":"ELECTROBISTURI","marca":"BONART","modelo":"ART","invima":"","riesgo":"","periodo":"","_source":"Excel de septiembre de 2026 — modelo de referencia"},{"nombre":"TERMOHIGROMETRO","marca":"KEX GERMANY","modelo":"THERMO-HYGOMETER","invima":"","riesgo":"","periodo":"","_source":"Excel de septiembre de 2026 — modelo de referencia"},{"nombre":"DINAMETRO","marca":"WEIHENG","modelo":"PORTABLE","invima":"","riesgo":"","periodo":"","_source":"Excel de septiembre de 2026 — modelo de referencia"},{"nombre":"IMPRESORA 3D","marca":"ANYCUBIC","modelo":"PHOTON MONO","invima":"","riesgo":"","periodo":"","_source":"Excel de septiembre de 2026 — modelo de referencia"},{"nombre":"MAQUINA DE LAVADO Y CURADO","marca":"ANYCUBIC","modelo":"WASH&CURE 3.0","invima":"","riesgo":"","periodo":"","_source":"Excel de septiembre de 2026 — modelo de referencia"}];
  function bmModelLibrary(){
    const catalog=new Map();
    for(const f of BM_HOJAS_ORIGINALES){if(!f.marca||!f.modelo)continue;const key=bmModelKey(f);if(!catalog.has(key))catalog.set(key,{...f,_key:key,_source:'Hoja de vida Sparza'});}
    for(const f of [{"nombre":"CENTRIFUGA","marca":"UNICO","modelo":"C806","_source":"Inventario toma de muestras 2026 · identificación documental"},{"nombre":"GLUCOMETRO","marca":"ACCU-CHECK","modelo":"963","_source":"Inventario toma de muestras 2026 · identificación documental"}]){const key=bmModelKey(f);if(!catalog.has(key))catalog.set(key,{...f,_key:key});}
    for(const f of [{"nombre":"RAYOS X PANORAMICO","marca":"CARESTREAM","modelo":"CS8100 3D","descripcion":"Equipo de diagnóstico por imágenes odontológicas.","representante":"LA MUELA SAS","pais":"Colombia","riesgo":"II B","usoMedico":"Diagnostico","tecnologia":"Eléctrico - Electrónico","alimentacion":"Electricidad","manuales":"Usuario","_source":"Hoja de vida panorámico aportada · verificar datos técnicos"},{"nombre":"RAYOS X PANORAMICO","marca":"J MORITA","modelo":"VERAVIEWEPOCS X-550","descripcion":"Equipo de diagnóstico por imágenes odontológicas.","_source":"Referencia documental panorámico · verificar datos técnicos"},{"nombre":"TOMOGRAFO","marca":"J MORITA","modelo":"VERAVIEWEPOCS 3D R100","descripcion":"Equipo de diagnóstico por imágenes odontológicas.","representante":"Representaciones A y D Ltda","pais":"Colombia","riesgo":"II B","usoMedico":"Diagnostico","tecnologia":"Eléctrico - Electrónico","alimentacion":"Electricidad","manuales":"Usuario","_source":"Hoja de vida tomógrafo aportada · verificar datos técnicos"}]){const key=bmModelKey(f);if(!catalog.has(key))catalog.set(key,{...f,_key:key});}
    // Referencias extraídas de hojas de vida aportadas; no constituyen verificación de vigencia.
    for(const f of [{"nombre":"Unidad odontológica","marca":"GNATUS","modelo":"GL","_source":"Hoja de vida Robótica Dental, p. 1 · referencia documental","riesgo":"I","descripcion":"Permite la ubicación de los pacientes con el fin de poder realizar las intervenciones odontológicas pertinentes."},{"nombre":"Unidad odontológica","marca":"GNATUS","modelo":"G8","_source":"Hoja de vida Robótica Dental, p. 5 · referencia documental","riesgo":"I","descripcion":"Permite la ubicación de los pacientes con el fin de poder realizar las intervenciones odontológicas pertinentes."},{"nombre":"Unidad odontológica","marca":"EVOTECH","modelo":"SPITLESS","_source":"Hoja de vida Robótica Dental, p. 11 · referencia documental","riesgo":"I","descripcion":"Permite la ubicación de los pacientes con el fin de poder realizar las intervenciones odontológicas pertinentes."},{"nombre":"Unidad odontológica","marca":"FONA","modelo":"FONA 100S","_source":"Hoja de vida Robótica Dental, p. 13 · referencia documental","riesgo":"I","descripcion":"Permite la ubicación de los pacientes con el fin de poder realizar las intervenciones odontológicas pertinentes."},{"nombre":"Lámpara fotocurado","marca":"VALO","modelo":"CORDLESS","_source":"Hoja de vida Robótica Dental, p. 15 · referencia documental","invima":"2014DM-00011463","descripcion":"Permite en emitir una luz fría, con una longitud de onda precisa para la activación de los diversos productos odontológicos donde son aplicados"},{"nombre":"Lámpara fotocurado","marca":"ONE CURE","modelo":"O-STAR","_source":"Hoja de vida Robótica Dental, p. 17 · referencia documental","invima":"2018DM-0018582","descripcion":"Permite en emitir una luz fría, con una longitud de onda precisa para la activación de los diversos productos odontológicos donde son aplicados"},{"nombre":"Lámpara fotocurado","marca":"X CURE","modelo":"CURING LIGHT","_source":"Hoja de vida Robótica Dental, p. 21 · referencia documental","invima":"2018DM-0018582","descripcion":"Permite en emitir una luz fría, con una longitud de onda precisa para la activación de los diversos productos odontológicos donde son aplicados"},{"nombre":"Lámpara fotocurado","marca":"WOODPECKER","modelo":"I LED","_source":"Hoja de vida Robótica Dental, p. 23 · referencia documental","invima":"2018DM-0018582","descripcion":"Permite en emitir una luz fría, con una longitud de onda precisa para la activación de los diversos productos odontológicos donde son aplicados"},{"nombre":"SCALER","marca":"DBA-D5","modelo":"D5","_source":"Hoja de vida Robótica Dental, p. 25 · referencia documental","invima":"2018DM-0018677","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO (PERIODONCIA)"},{"nombre":"SCALER","marca":"DBA-D5","modelo":"DTE D5","_source":"Hoja de vida Robótica Dental, p. 27 · referencia documental","invima":"2018DM-0018677","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO (PERIODONCIA)"},{"nombre":"PROFIJET","marca":"NSK","modelo":"PMNG-B2","_source":"Hoja de vida Robótica Dental, p. 29 · referencia documental","riesgo":"III"},{"nombre":"AUTOCLAVE","marca":"GNATUS","modelo":"12 LITROS","_source":"Hoja de vida Robótica Dental, p. 33 · referencia documental","invima":"2019DM-0019892","descripcion":"Permite la esterilización de material con altas temperaturas y presiones"},{"nombre":"LAVADORA ULTRASONICA","marca":"BIO SONIC UC50D","modelo":"UC50D","_source":"Hoja de vida Robótica Dental, p. 35 · referencia documental","invima":"2015DM-0012776","descripcion":"Permite el lavado de instrumental, elimina totalmente los sólidos disueltos totales (minerales, toxinas )"},{"nombre":"SELLADORA","marca":"BIOSTAMP","modelo":"BIO-ART","_source":"Hoja de vida Robótica Dental, p. 37 · referencia documental","riesgo":"I","descripcion":"Permite el sellado hermético de papeles grado quirúrgicos"},{"nombre":"PUNTA RECTA","marca":"DELMA","modelo":"PM-LOW01S","_source":"Hoja de vida Robótica Dental, p. 39 · referencia documental","invima":"2021DM-0023875","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"PIEZA DE MANO","marca":"W&H","modelo":"30066000","_source":"Hoja de vida Robótica Dental, p. 41 · referencia documental","invima":"2015DM-0013414","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"PIEZA DE MANO","marca":"KAVO","modelo":"634A","_source":"Hoja de vida Robótica Dental, p. 43 · referencia documental","invima":"2014DM-0011155","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"PIEZA DE MANO","marca":"KAVO","modelo":"506","_source":"Hoja de vida Robótica Dental, p. 45 · referencia documental","invima":"2014DM-0011155","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"PUNTA RECTA","marca":"NSK","modelo":"FX65","_source":"Hoja de vida Robótica Dental, p. 47 · referencia documental","invima":"2019DM-0004814","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"MICROMOTOR","marca":"BIENAIR","modelo":"1600677","_source":"Hoja de vida Robótica Dental, p. 49 · referencia documental","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"PIEZA DE ALTA","marca":"NSK","modelo":"PANA MAX 2","_source":"Hoja de vida Robótica Dental, p. 51 · referencia documental","invima":"2019DM-0004814","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"PIEZA DE ALTA","marca":"NSK","modelo":"PANA MAX","_source":"Hoja de vida Robótica Dental, p. 53 · referencia documental","invima":"2019DM-0004814","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"MICROMOTOR","marca":"NSK","modelo":"TN203","_source":"Hoja de vida Robótica Dental, p. 55 · referencia documental","invima":"2015DM-0013299","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"MICROMOTOR","marca":"NSK","modelo":"EX203C","_source":"Hoja de vida Robótica Dental, p. 57 · referencia documental","invima":"","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","_conflict_invima":true},{"nombre":"LOCALIZADOR APICAL","marca":"J MORITA","modelo":"ROOT ZX","_source":"Hoja de vida Robótica Dental, p. 59 · referencia documental","invima":"2020DM-0021415","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"MICROMOTOR","marca":"BIENAIR","modelo":"FX205B2","_source":"Hoja de vida Robótica Dental, p. 61 · referencia documental","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"CONTRA ANGULO","marca":"NSK","modelo":"197","_source":"Hoja de vida Robótica Dental, p. 65 · referencia documental","invima":"2019DM-0004814","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"PUNTA RECTA","marca":"NSK","modelo":"EX6","_source":"Hoja de vida Robótica Dental, p. 67 · referencia documental","invima":"2019DM-0004814","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"PUNTA RECTA","marca":"NSK","modelo":"EX 6B","_source":"Hoja de vida Robótica Dental, p. 69 · referencia documental","invima":"2019DM-0004814","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"MICROSCOPIO","marca":"LABOMED","modelo":"PRIMA","_source":"Hoja de vida Robótica Dental, p. 71 · referencia documental","descripcion":"permite visualizar todos los detalles de los dientes y las arcadas dentarias"},{"nombre":"ELECTRO BISTURI","marca":"BONART","modelo":"ART E1","_source":"Hoja de vida Robótica Dental, p. 73 · referencia documental","invima":"2020EBC-0021343","riesgo":"III","descripcion":"Equipo electroquirurgico avanzado para contorneado preciso y eficiente de tejidos"},{"nombre":"CONSOLA DE IMPLANTES","marca":"NSK","modelo":"NE 189","_source":"Hoja de vida Robótica Dental, p. 75 · referencia documental","invima":"2019DM-0004814","riesgo":"I","descripcion":"Usado para tratamiento odontologico"},{"nombre":"MOTOR ENDODONCIA","marca":"DENSTPLY MAILEFER","modelo":"X SMART PLUS","_source":"Hoja de vida Robótica Dental, p. 77 · referencia documental","invima":"2019DM-0004814","descripcion":"Usado para tratamiento odontologico"},{"nombre":"MOTOR IMPLANTES","marca":"NSK","modelo":"SURGIC SG 50 MS","_source":"Hoja de vida Robótica Dental, p. 79 · referencia documental","invima":"2019DM-0004814","descripcion":"Usado para tratamiento odontologico"},{"nombre":"INCUBADORA","marca":"BIOTEST-CCB","modelo":"STAR- CLAVE","_source":"Hoja de vida Robótica Dental, p. 81 · referencia documental","invima":"2011DM-007393","descripcion":"CONTROL DE ESTERILIZACIÓN"},{"nombre":"Rayos X Periapical Portatil","marca":"ARIBEX","modelo":"NOMAD DENTAL","_source":"Hoja de vida Robótica Dental, p. 83 · referencia documental","invima":"2019EBC-0003907","riesgo":"II B","descripcion":"Permite la toma de imágenes en el área cervical, con el fin de poder realizar un diagnostico del mismo."},{"nombre":"Rayos X Panorámico","marca":"J MORITA","modelo":"VERAVIEWEPOCS","_source":"Hoja de vida Robótica Dental, p. 85 · referencia documental","invima":"2020EBC-0021516","riesgo":"II B","descripcion":"Permite la toma de imágenes en el área cervical, con el fin de poder realizar un diagnostico del mismo."},{"nombre":"DIGITALIZADOR","marca":"FONA","modelo":"SCANEO","_source":"Hoja de vida Robótica Dental, p. 87 · referencia documental","descripcion":"convierte tu placa analógica a un formato digital"},{"nombre":"COMPRESOR","marca":"ATLAS COPCO","modelo":"N/R","_source":"Hoja de vida Robótica Dental, p. 89 · referencia documental","riesgo":"I","descripcion":"Permite el aumento de la presión de aire con el fin de poder operar la unidad odontológica"},{"nombre":"LASER DE DIODE","marca":"ODONTOLOGIA LASSER","modelo":"P1G10","_source":"Hoja de vida Robótica Dental, p. 91 · referencia documental","descripcion":"utilizado en la cirugía de los tejidos blandos, y está indicado para el corte de la encía y de la mucosa bucal"},{"nombre":"PRIME SCANER","marca":"DENTSPLY SIRONA","modelo":"DAMI TS 60601-1","_source":"Hoja de vida Robótica Dental, p. 93 · referencia documental","descripcion":"captura las superficies dentales directamente en la resolución requerida, en muy poco tiempo, con alta nitidez"},{"nombre":"LASER DENTAL","marca":"FOTONA","modelo":"M002-6A/2","_source":"Hoja de vida Robótica Dental, p. 95 · referencia documental","descripcion":"permiten realizar tratamientos en tejidos blandos sin necesidad de bisturí o suturas"},{"nombre":"SISTEMA LASER DE MULTIPLE USO EN ESTETICA","marca":"DMC IMP E EXP","modelo":"THERAPY EC","_source":"Hoja de vida Robótica Dental, p. 97 · referencia documental","invima":"","descripcion":"permiten realizar tratamientos en tejidos blandos sin necesidad de bisturí o suturas","_conflict_invima":true},{"nombre":"PIEZA DE ALTA","marca":"DTM","modelo":"197","_source":"Hoja de vida Robótica Dental, p. 101 · referencia documental","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"PIEZA DE MANO","marca":"NSK","modelo":"DYNALED M600LG-B2","_source":"Hoja de vida Robótica Dental, p. 103 · referencia documental","invima":"2019DM-0019892","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"PIEZA DE MANO","marca":"NSK","modelo":"PANA MAX","_source":"Hoja de vida Robótica Dental, p. 105 · referencia documental","invima":"2011DM-0008357","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"PIEZA DE MANO","marca":"NSK","modelo":"PANA MAX 2","_source":"Hoja de vida Robótica Dental, p. 107 · referencia documental","invima":"2019DM-0019892","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"MICROMOTOR","marca":"NSK","modelo":"EX203","_source":"Hoja de vida Robótica Dental, p. 109 · referencia documental","invima":"2019DM-0004814","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"MICROMOTOR","marca":"APPLE DENTAL","modelo":"GOLD-AM","_source":"Hoja de vida Robótica Dental, p. 111 · referencia documental","invima":"2019DM-0004814","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"MICROMOTOR","marca":"NSK","modelo":"FX205B2","_source":"Hoja de vida Robótica Dental, p. 113 · referencia documental","invima":"","riesgo":"","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","_conflict_invima":true,"_conflict_riesgo":true},{"nombre":"CONTRA ANGULO","marca":"APPLE DENTAL","modelo":"LN","_source":"Hoja de vida Robótica Dental, p. 115 · referencia documental","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","invima":"2013DM-0010820"},{"nombre":"CONTRA ANGULO","marca":"START DENTAL","modelo":"N/R","_source":"Hoja de vida Robótica Dental, p. 117 · referencia documental","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"MICROMOTOR","marca":"APPLE DENTAL","modelo":"n/r","_source":"Hoja de vida Robótica Dental, p. 121 · referencia documental","invima":"2013DM-0010820","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"PIEZA DE MANO","marca":"APPLE DENTAL","modelo":"TU","_source":"Hoja de vida Robótica Dental, p. 123 · referencia documental","invima":"2013DM-0010820","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"PIEZA DE ALTA","marca":"GNATUS","modelo":"SL30LEDPBPM","_source":"Hoja de vida Robótica Dental, p. 127 · referencia documental","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"CONTRA ANGULO","marca":"APPLE DENTAL","modelo":"L","_source":"Hoja de vida Robótica Dental, p. 129 · referencia documental","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"CONTRA ANGULO","marca":"APPLE DENTAL","modelo":"GOLD-U-CA","_source":"Hoja de vida Robótica Dental, p. 131 · referencia documental","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"CONTRA ANGULO","marca":"NSK","modelo":"EC","_source":"Hoja de vida Robótica Dental, p. 135 · referencia documental","invima":"","riesgo":"","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO","_conflict_invima":true,"_conflict_riesgo":true},{"nombre":"CONTRA ANGULO","marca":"NSK","modelo":"FX23","_source":"Hoja de vida Robótica Dental, p. 139 · referencia documental","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"CRONTRAANGULO DE IMPLANTES","marca":"NSK","modelo":"S-MAX SG20","_source":"Hoja de vida Robótica Dental, p. 141 · referencia documental","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"PUNTA RECTA","marca":"GNATUS","modelo":"PRFL30","_source":"Hoja de vida Robótica Dental, p. 143 · referencia documental","invima":"2015DM-0013289","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"TENSIOMETRO DIGITAL","marca":"OMRON","modelo":"HEM-7120","_source":"Hoja de vida Robótica Dental, p. 145 · referencia documental","invima":"2020DM-0021211","descripcion":"Medicina general, se usa para medir la presion arteria"},{"nombre":"TERMOHIGROMETRO","marca":"HYGRO","modelo":"TH-399","_source":"Hoja de vida Robótica Dental, p. 149 · referencia documental","riesgo":"I","descripcion":"Permite monitoreo de temperatura y humedad"},{"nombre":"TERMOHIGROMETRO","marca":"HYGRO","modelo":"TH0064","_source":"Hoja de vida Robótica Dental, p. 151 · referencia documental","riesgo":"I","descripcion":"Permite monitoreo de temperatura y humedad"},{"nombre":"TERMOHIGOMETRO","marca":"ETI","modelo":"N/R","_source":"Hoja de vida Robótica Dental, p. 153 · referencia documental","riesgo":"I","descripcion":"Permite monitoreo de temperatura y humedad"},{"nombre":"BOMBA DE SUCCION DENTAL PORTATIL","marca":"EVOTECH","modelo":"AEOLUS-370X","_source":"Hoja de vida Robótica Dental, p. 155 · referencia documental","riesgo":"I","descripcion":"Permite la succión de volúmenes constantes de agua residual, sangre, saliva, dentina y materiales de empaste."},{"nombre":"TERMOHIGROMETRO","marca":"HERALD&BARNES","modelo":"TEMP","_source":"Hoja de vida Robótica Dental, p. 157 · referencia documental","riesgo":"I","descripcion":"Permite monitoreo de temperatura y humedad"},{"nombre":"PIEZA DE ALTA","marca":"NSK","modelo":"DYNA LED","_source":"Hoja de vida Diana Tibaduiza, p. 1 · referencia documental","invima":"2019DM-0004814","riesgo":"II A","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"PIEZA DE ALTA","marca":"NSK","modelo":"PANA AIR","_source":"Hoja de vida Diana Tibaduiza, p. 3 · referencia documental","invima":"2019DM-0004814","riesgo":"III","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"CONTRAANGULO","marca":"DENSTPLY MAILEFER","modelo":"6:1","_source":"Hoja de vida Diana Tibaduiza, p. 9 · referencia documental","invima":"2011DM-0008020","riesgo":"II A","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"Lámpara fotocurado","marca":"3M ESPE","modelo":"ELIPAR DEEPCURE-L","_source":"Hoja de vida Diana Tibaduiza, p. 11 · referencia documental","invima":"2015DM-0014062","riesgo":"II A","descripcion":"Permite en emitir una luz fría, con una longitud de onda precisa para la activación de los diversos productos odontológicos donde son aplicados"},{"nombre":"SCALER","marca":"COLTENE WHALEDENT","modelo":"BIOSONIC","_source":"Hoja de vida Diana Tibaduiza, p. 13 · referencia documental","invima":"2019DM-0004988","riesgo":"II A","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO (PERIODONCIA)"},{"nombre":"MOTOR ENDODONCIA","marca":"DENSTPLY MAILEFER","modelo":"WAVE ON","_source":"Hoja de vida Diana Tibaduiza, p. 15 · referencia documental","invima":"2011DM-0008020","riesgo":"II A","descripcion":"Usado para tratamiento odontologico"},{"nombre":"LOCALIZADOR APICAL","marca":"DENSTPLY MAILEFER","modelo":"PROPEX II","_source":"Hoja de vida Diana Tibaduiza, p. 17 · referencia documental","invima":"2018DM-0018943","riesgo":"II A","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"PIEZA DE ALTA","marca":"NSK","modelo":"MAX PLUS 2","_source":"Hoja de vida Juan Gaviria, p. 1 · referencia documental","riesgo":"II A","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"CONTRA ANGULO","marca":"NSK","modelo":"FX23 1:1","_source":"Hoja de vida Juan Gaviria, p. 5 · referencia documental","invima":"2021DM-0024671","riesgo":"II A","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"PUNTA RECTA","marca":"NSK","modelo":"FX 65 1:1","_source":"Hoja de vida Juan Gaviria, p. 7 · referencia documental","invima":"2011DM-0008355","riesgo":"II A","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"SCANER INTRAORAL","marca":"PROTECTION TIP","modelo":"IOS-11","_source":"Hoja de vida Juan Gaviria, p. 9 · referencia documental","invima":"2019DM-0020762","riesgo":"II A","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"ARENADOR","marca":"BIO ART","modelo":"BASICO","_source":"Hoja de vida Juan Gaviria, p. 11 · referencia documental","riesgo":"I","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"MOTOR ELECTRICO","marca":"MARATHON","modelo":"MARATHON III","_source":"Hoja de vida Juan Gaviria, p. 13 · referencia documental","riesgo":"I","descripcion":"Permite en emitir una luz fría, con una longitud de onda precisa para la activación de los diversos productos odontológicos donde son aplicado"},{"nombre":"Lámpara fotocurado","marca":"3M ESPE","modelo":"DEEPCURE-L","_source":"Hoja de vida Juan Gaviria, p. 15 · referencia documental","invima":"2018DM-0018582","riesgo":"II A","descripcion":"Permite en emitir una luz fría, con una longitud de onda precisa para la activación de los diversos productos odontológicos donde son aplicado"},{"nombre":"PIEZO SCALER","marca":"NEWTRON P5","modelo":"ACTEON","_source":"Hoja de vida Juan Gaviria, p. 17 · referencia documental","invima":"2019DM-0020454","riesgo":"II A","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO (PERIODONCIA)"},{"nombre":"COMPRESOR","marca":"ROYAL","modelo":"2 HP","_source":"Hoja de vida Juan Gaviria, p. 19 · referencia documental","riesgo":"I"},{"nombre":"TERMOHIGOMETRO","marca":"HTC","modelo":"HTC-2","_source":"Hoja de vida Juan Gaviria, p. 21 · referencia documental","riesgo":"I","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"UNIDAD ODONTOLOGICA","marca":"DRACO","modelo":"ESTÁNDAR","_source":"Hoja de vida Juan Gaviria, p. 23 · referencia documental","riesgo":"I","descripcion":"Permite la ubicación de los pacientes con el fin de poder realizar las intervenciones odontológicas pertinentes."},{"nombre":"CURADORA","marca":"ANYCUBIC","modelo":"WASH & CURE 3","_source":"Hoja de vida Juan Gaviria, p. 25 · referencia documental","riesgo":"I","descripcion":"EQUIPO PARA TRATAMIENTO ODONTOLOGICO"},{"nombre":"IMPRESORA 3D","marca":"ELEGOO","modelo":"MARS 5 ULTRA","_source":"Hoja de vida Juan Gaviria, p. 27 · referencia documental","riesgo":"I","descripcion":"Motor utilizado para pulir"},{"nombre":"STAR VAC","marca":"JT-18","modelo":"800W","_source":"Hoja de vida Juan Gaviria, p. 29 · referencia documental","riesgo":"I","descripcion":"Usado para aplicación en superficies, principalmente en trabajos odontológicos."},{"nombre":"INCUBADORA","marca":"STAR CLAVE","modelo":"5 VIALES","_source":"Hoja de vida Juan Gaviria, p. 31 · referencia documental","riesgo":"I","descripcion":"Permite en emitir una luz fría, con una longitud de onda precisa para la activación de los diversos productos odontológicos donde son aplicado"},{"nombre":"AUTOCLAVE","marca":"MINIKLAV GV","modelo":"12 LITROS","_source":"Hoja de vida Juan Gaviria, p. 33 · referencia documental","invima":"2021DM-0024502","riesgo":"II A","descripcion":"Permite en emitir una luz fría, con una longitud de onda precisa para la activación de los diversos productos odontológicos donde son aplicado"}]){const key=bmModelKey(f),old=catalog.get(key);if(!old){catalog.set(key,{...f,_key:key});continue;}for(const k of bmModelFields){if(['invima','riesgo'].includes(k)&&((f['_conflict_'+k])||(old[k]&&f[k]&&bmNorm(old[k])!==bmNorm(f[k])))){old[k]='';old._conflicts=[...new Set([...(old._conflicts||[]),k])];continue;}if(!String(old[k]??'').trim()&&f[k]&&!(old._conflicts||[]).includes(k))old[k]=f[k];}}
    for(const f of BM_SEPTEMBER_LIBRARY){const key=bmModelKey(f);if(!catalog.has(key))catalog.set(key,{...f,_key:key,_source:f._source});}
    try{for(const f of JSON.parse(localStorage.getItem('bm-catalog-models-v1')||'[]')){if(f&&f.marca&&f.modelo){const key=bmModelKey(f);catalog.set(key,{...f,_key:key,_source:'Modelo guardado'});}}}catch(e){}
    return (window.AtlasR17?AtlasR17.mergeCatalog([...catalog.values()],bmCanonicalEquipmentType):[...catalog.values()]).sort((a,b)=>(a.marca+' '+a.modelo).localeCompare(b.marca+' '+b.modelo));
  }
  function bmCatalogSaveModel(eq){
    if(!eq.marca||!eq.modelo){toast('Indica marca y modelo para guardar en el catálogo');return;}
    let custom=[];try{custom=JSON.parse(localStorage.getItem('bm-catalog-models-v1')||'[]')}catch(e){}
    const entry={};bmModelFields.forEach(k=>entry[k]=eq[k]??'');
    const key=bmModelKey(entry);custom=custom.filter(x=>bmModelKey(x)!==key);custom.push(entry);
    try{localStorage.setItem('bm-catalog-models-v1',JSON.stringify(custom));toast('Modelo guardado para futuros equipos');}
    catch(e){toast('No se pudo guardar en la biblioteca local');}
  }
  function bmApplyCatalogToForm(form,modelKey,library=bmModelLibrary()){
    const model=library.find(x=>x._key===modelKey);if(!model)return;
    let filled=0;for(const k of bmModelFields){const input=form.elements.namedItem(k);if(!input)continue;const v=model[k];if(v!==undefined&&v!==null&&String(v).trim()!==''){input.value=String(v);filled++;}}
    const note=document.getElementById('bmCatalogInfo');if(note)note.textContent=`${filled} datos de referencia completados desde ${model._source}. Verifica INVIMA y datos técnicos antes de emitir la hoja de vida; su vigencia no se comprueba automáticamente.`;
  }
  async function bmCreateSheet(){bmTab='hojas';await bmRenderFicha();await bmEditEquipment(null);}
  async function bmNewSchedule(){
    const list=await bmEquipments(bmCurrentClient);
    if(!list.length){toast('Primero registra al menos un equipo');return;}
    bmTab='cronograma';await bmRenderFicha();
    document.getElementById('bmSection')?.scrollIntoView({block:'start',behavior:'smooth'});
  }
  async function bmSaveScheduleCell(equipmentId,month,kind,value){
    const list=await bmEquipments(bmCurrentClient),eq=list.find(x=>x.id===equipmentId);if(!eq)return;
    const year=document.getElementById('bmScheduleYear')?.value||String(new Date().getFullYear());
    eq.programacion=eq.programacion||{};eq.programacion[year]=eq.programacion[year]||{};
    const key=month+'-'+kind;
    if(eq.programacion[year][key]==='R' && value!=='R' && !confirm('¿Corregir el estado realizado? Los informes e historial técnico se conservan.'))return false;
    if(value)eq.programacion[year][key]=value;else delete eq.programacion[year][key];
    const ok=await bmSaveEquipments(bmCurrentClient,list);if(!ok)toast('No se pudo guardar la programación');return ok;
  }
  function bmScheduleTable(equipments,year){equipments=bmOrderedEquipments(equipments);
    const months=['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'];
    return `<div class="bm-tablewrap" style="max-height:62vh;overflow:auto"><table class="bm-table bm-schedule-table"><thead><tr><th rowspan="2" style="min-width:42px"><input type="checkbox" id="bmSelectAllEquip" aria-label="Seleccionar todos los equipos"></th><th rowspan="2">Equipo</th><th rowspan="2">Serie</th><th rowspan="2">Periodicidad</th>${months.map(m=>`<th colspan="2">${m}</th>`).join('')}</tr><tr>${months.map(()=>'<th>P</th><th>C</th>').join('')}</tr></thead><tbody>${equipments.map(x=>`<tr><td><input type="checkbox" class="bm-asset-choice" value="${bmE(x.id)}" aria-label="Seleccionar ${bmE(x.nombre)} ${bmE(x.serie||'N/A')}"></td><td><b>${bmE(x.nombre)}</b><br><small>${bmE(x.marca)} · ${bmE(x.modelo)}</small></td><td>${bmE(x.serie||'N/A')}</td><td>${bmE(x.periodo||'—')}${/^\d+$/.test(String(x.periodo||''))?' meses':''}</td>${months.map((_,i)=>['P','C'].map(kind=>`<td class="${x.programacion?.[year]?.[(i+1)+'-'+kind]==='P'?'atlas-scheduled':''}"><select aria-label="${kind==='P'?'Preventivo':'Correctivo'} ${i+1} de ${bmE(x.nombre)}" data-erp-plan="${bmE(x.id)}" data-month="${i+1}" data-kind="${kind}"><option value="">—</option>${[['P','Programado'],['R','Realizado'],...(x.programacion?.[year]?.[(i+1)+'-'+kind]==='X'?[['X','Pendiente (anterior)']]:[])].map(([v,label])=>`<option value="${v}" ${x.programacion?.[year]?.[(i+1)+'-'+kind]===v?'selected':''}>${label}</option>`).join('')}</select></td>`).join('')).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  async function bmRenderERPPlanning(year){
    const equipments=await bmEquipments(bmCurrentClient),section=document.getElementById('bmSection');if(!section)return;
    const current=String(year||new Date().getFullYear());
    section.innerHTML=`<div class="bm-panel"><h3>Cronograma de mantenimiento · ${bmE(bmGetClient()?.nombre)}</h3><p class="bm-erp-note">Planifica usando los equipos registrados. P = preventivo, C = correctivo. Las fechas y estados que no estén en el Excel original se dejan sin programar.</p><div class="bm-actions"><label>Año <input id="bmScheduleYear" type="number" min="2020" max="2100" value="${bmE(current)}" style="width:100px"></label><button class="bm-btn secondary" type="button" data-erp-action="print-schedule">Imprimir cronograma</button><button class="bm-btn secondary" type="button" data-erp-action="go-inventory">Agregar equipo al cronograma</button></div><div class="bm-bulk-panel" style="margin:16px 0;padding:14px;border:1px solid #d2e2e4;background:#f3f9f9;border-radius:10px"><b style="display:block;margin-bottom:8px">Programación rápida de varios equipos</b><div class="bm-actions" style="align-items:end;gap:9px;flex-wrap:wrap"><label>Mes<select id="bmBulkMonth" style="display:block;min-width:124px;padding:9px"><option value="1">Enero</option><option value="2">Febrero</option><option value="3">Marzo</option><option value="4">Abril</option><option value="5">Mayo</option><option value="6">Junio</option><option value="7">Julio</option><option value="8">Agosto</option><option value="9">Septiembre</option><option value="10">Octubre</option><option value="11">Noviembre</option><option value="12">Diciembre</option></select></label><label>Tipo<select id="bmBulkKind" style="display:block;min-width:120px;padding:9px"><option value="P">Preventivo</option><option value="C">Correctivo</option></select></label><label>Estado<select id="bmBulkState" style="display:block;min-width:120px;padding:9px"><option value="P">Programado</option><option value="R">Realizado</option><option value="X">Pendiente</option><option value="">Sin marcar</option></select></label><button type="button" class="bm-btn" id="bmBulkApply">Aplicar a seleccionados</button><button type="button" class="bm-btn secondary" id="bmBulkAll">Seleccionar todos</button><button type="button" class="bm-btn secondary" id="bmBulkNone">Quitar selección</button></div><p id="bmBulkCount" style="margin:10px 0 0;color:#496774;font-size:12px">0 equipos seleccionados</p><p class="bm-erp-note" style="margin:5px 0 0">Marcar Realizado solo actualiza el cronograma. Para un reporte firmado con checklist, registra el mantenimiento por separado.</p></div><div class="bm-batch-launch"><button type="button" class="bm-btn" data-bm-batch-open="1">📋 Preparar preventivos por lote</button><span>Todos · Solo programados · Selección manual · PDF consolidado</span></div><div id="bmScheduleTable">${bmScheduleTable(equipments,current)}</div><p class="bm-erp-note">Los cambios se guardan automáticamente en este navegador.</p></div>`;
    section.querySelector('#bmScheduleYear').addEventListener('change',e=>bmRenderERPPlanning(e.target.value));
    section.querySelectorAll('[data-erp-plan]').forEach(sel=>{const paint=()=>{sel.closest('td').classList.toggle('atlas-scheduled',sel.value==='P');sel.closest('td').classList.toggle('atlas-realized',sel.value==='R');};paint();let before=sel.value;sel.addEventListener('change',async()=>{sel.disabled=true;try{if(await bmSaveScheduleCell(sel.dataset.erpPlan,sel.dataset.month,sel.dataset.kind,sel.value)){before=sel.value;toast('Cronograma actualizado');}else sel.value=before;}finally{sel.disabled=false;paint();}});});
    if(isTech()){
      section.querySelectorAll('[data-erp-plan],.bm-asset-choice,#bmSelectAllEquip').forEach(e=>e.disabled=true);
      section.querySelector('.bm-bulk-panel')?.remove();
      return;
    }
    const choices=()=>[...section.querySelectorAll('.bm-asset-choice')];
    const updateCount=()=>{const selected=choices().filter(x=>x.checked).length;const el=section.querySelector('#bmBulkCount');if(el)el.textContent=`${selected} de ${choices().length} equipos seleccionados`;const all=section.querySelector('#bmSelectAllEquip');if(all){all.checked=selected>0&&selected===choices().length;all.indeterminate=selected>0&&selected<choices().length;}};
    const setAll=(checked)=>{choices().forEach(x=>x.checked=checked);updateCount();};
    section.querySelector('#bmSelectAllEquip')?.addEventListener('change',ev=>setAll(ev.target.checked));
    section.querySelector('#bmBulkAll')?.addEventListener('click',()=>setAll(true));
    section.querySelector('#bmBulkNone')?.addEventListener('click',()=>setAll(false));
    choices().forEach(x=>x.addEventListener('change',updateCount));
    section.querySelector('#bmBulkApply')?.addEventListener('click',async()=>{
      const ids=new Set(choices().filter(x=>x.checked).map(x=>x.value));
      if(!ids.size){toast('Selecciona al menos un equipo en la tabla');return;}
      const yr=section.querySelector('#bmScheduleYear')?.value||current;
      const month=Number(section.querySelector('#bmBulkMonth').value);
      const kind=section.querySelector('#bmBulkKind').value;
      const val=section.querySelector('#bmBulkState').value;
      const caption=val==='R'?'Realizado':val==='P'?'Programado':val==='X'?'Pendiente':'Sin marcar';
      if(!confirm(`Aplicar ${caption} (${kind==='P'?'preventivo':'correctivo'}) en ${month}/${yr} a ${ids.size} equipo(s)?\n\nEsto no crea reportes técnicos.`))return;
      const updated=await bmEquipments(bmCurrentClient);
      updated.forEach(eq=>{if(!ids.has(eq.id))return;eq.programacion=eq.programacion||{};eq.programacion[yr]=eq.programacion[yr]||{};const key=`${month}-${kind}`;if(val)eq.programacion[yr][key]=val;else delete eq.programacion[yr][key];});
      const success=await bmSaveEquipments(bmCurrentClient,updated);
      if(!success){toast('No fue posible guardar la programación');return;}
      await bmRenderERPPlanning(yr);
      toast(`${ids.size} equipo(s) actualizados en ${month}/${yr}`);
    });
    const extra=document.createElement('div');extra.style.cssText='margin-top:12px;border-top:1px solid #d2e2e4;padding-top:12px';
    const opts=(a,b)=>['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'].map((m,i)=>i+1>=a&&i+1<=b?`<option value="${i+1}">${m}</option>`:'').join('');
    extra.innerHTML=`<div style="font-size:17px;font-weight:700;margin-bottom:12px">Programar mantenimiento</div><div class="bm-actions" style="flex-wrap:wrap;align-items:end;gap:14px"><label>1. Equipos<select id="atlasScope"><option value="all">Todos los equipos</option><option value="selected">Solo seleccionados</option></select></label><label>2. Periodicidad<select id="atlasPeriod"><option value="6">Semestral (6 meses)</option><option value="12">Anual (12 meses)</option><option value="3">Trimestral (3 meses)</option><option value="1">Mensual</option><option value="2">Bimestral</option><option value="4">Cuatrimestral</option><option value="custom">Personalizada</option></select></label><label id="atlasFirstLabel">3. Mes de inicio<select id="atlasFirst"><option value="">Elegir mes</option>${opts(1,12)}</select></label><label id="atlasCustomPeriodLabel" style="display:none">Periodicidad en meses<input id="atlasCustomPeriod" type="number" min="1" max="120" placeholder="Opcional"></label></div><div style="margin:12px 0;font-size:13px">Vista previa · pulsa un mes para agregarlo o quitarlo</div><div id="atlasMonths" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(64px,1fr));gap:6px"></div><p id="atlasPreview" style="font-size:13px;font-weight:600"></p><div class="bm-actions"><button class="bm-btn" id="atlasApplyPlan" type="button">Generar cronograma</button><button type="button" class="bm-btn secondary" id="atlasClearPlan">Limpiar cronograma</button></div><small>Generar programa preventivos. Limpiar borra los pendientes del año, sin borrar realizados ni informes.</small>`;
    const panel=section.querySelector('.bm-bulk-panel');const advanced=document.createElement('details');advanced.style.marginTop='12px';const summary=document.createElement('summary');summary.textContent='Opciones avanzadas: correctivos y estados';summary.style.cursor='pointer';advanced.append(summary);while(panel.firstChild)advanced.append(panel.firstChild);panel.append(extra,advanced);extra.style.cssText='';
    const g=id=>extra.querySelector('#'+id);const names=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];let ms=[];
    function paint(){const custom=g('atlasPeriod').value==='custom';g('atlasFirstLabel').style.display=custom?'none':'';g('atlasCustomPeriodLabel').style.display=custom?'':'none';g('atlasMonths').innerHTML=names.map((name,i)=>`<button type="button" data-atlas-month="${i+1}" aria-pressed="${ms.includes(i+1)}" style="border:1px solid #ccd9dc;border-radius:7px;padding:12px 3px;background:${ms.includes(i+1)?'#ffeb00':'#fff'};color:#183b45;cursor:pointer;font-weight:600">${name.slice(0,3).toUpperCase()}</button>`).join('');g('atlasPreview').textContent=ms.length+' mantenimiento(s) al año · '+(ms.slice().sort((a,b)=>a-b).map(m=>names[m-1]).join(', ')||'Sin programación');g('atlasApplyPlan').disabled=!ms.length;}
    function auto(){const p=g('atlasPeriod').value,a=Number(g('atlasFirst').value);if(p!=='custom')ms=a?Array.from({length:12},(_,i)=>i+1).filter(m=>m>=a&&(m-a)%Number(p)===0):[];paint();}g('atlasPeriod').onchange=auto;g('atlasFirst').onchange=auto;g('atlasMonths').onclick=e=>{const m=Number(e.target.closest('[data-atlas-month]')?.dataset.atlasMonth);if(!m)return;ms=ms.includes(m)?ms.filter(x=>x!==m):[...ms,m];g('atlasPeriod').value='custom';paint();};paint();
    async function changePlan(clear){const ids=new Set(choices().filter(c=>c.checked).map(c=>c.value));const all=g('atlasScope').value==='all';if(!all&&!ids.size){toast('Selecciona equipos en la tabla');return;}const yr=section.querySelector('#bmScheduleYear').value;const cid=bmCurrentClient;const p=g('atlasPeriod').value;const interval=p==='custom'?g('atlasCustomPeriod').value:p;if(!clear&&(!ms.length||(interval&&(!Number.isInteger(Number(interval))||Number(interval)<1||Number(interval)>120)))){toast('Selecciona meses e intervalo válido');return;}if(!confirm((clear?'¿Limpiar todos los estados preventivos del año?':'¿Guardar y reemplazar la programación preventiva?')+' Año '+yr+' · '+(all?'Todos los equipos':ids.size+' equipos seleccionados')+'. Los correctivos e informes se conservan.'))return;const list=await bmEquipments(cid);let n=0;for(const eq of list){if(!all&&!ids.has(eq.id))continue;eq.programacion??={};eq.programacion[yr]??={};eq.planManual??={};eq.planManual[yr]=clear||p==="custom";const plan=eq.programacion[yr];for(let m=1;m<=12;m++){{const key=m+'-P';if(clear||plan[key]!=='R')delete plan[key];}}if(!clear){eq.periodo=interval?String(interval):'Personalizada';for(const m of ms)if(plan[m+'-P']!=='R')plan[m+'-P']='P';}n++;}if(!await bmSaveEquipments(cid,list)){toast('No se pudo guardar');return;}await bmRenderERPPlanning(yr);toast(n+' equipos actualizados');}
    g('atlasApplyPlan').onclick=()=>changePlan(false);g('atlasClearPlan').onclick=()=>changePlan(true);
    updateCount();
  }
  async function bmPrintERPSchedule(){
    const year=document.getElementById('bmScheduleYear')?.value||String(new Date().getFullYear());
    const equipments=bmOrderedEquipments(await bmEquipments(bmCurrentClient)),client=bmGetClient();
    const months=['ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO','JULIO','AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE'];
    const sparza=String(client?.nombre||'').toUpperCase().includes('SPARZA');
    const head='<tr class="monthrow"><th colspan="9" style="background:#707070"></th>'+months.map(m=>`<th colspan="2">${m}</th>`).join('')+'</tr>'+
      '<tr class="headrow"><th style="width:2.3%">No</th><th>NOMBRE DEL EQUIPO</th><th>MARCA</th><th>MODELO</th><th>SERIE</th><th>INVIMA</th><th>RIESGO</th><th colspan="2">PERIODICIDAD</th>'+
      months.map(()=>'<th class="monthkind">PREVENTIVO</th><th class="monthkind">CORRECTIVO</th>').join('')+'</tr>';
    const rows=equipments.map((x,i)=>{
      const raw=String(x.periodo||'').trim();
      const found=raw.match(/(\d+(?:[.,]\d+)?)/);
      const qty=found?found[1]:'';
      const unit=/AÑO|ANUAL/i.test(raw)?'AÑOS':/D[IÍ]A/i.test(raw)?'DÍAS':'MESES';
      const values=months.map((_,m)=>['P','C'].map(t=>{
        const val=x.programacion?.[year]?.[(m+1)+'-'+t]||'';
        const highlighted=val==='P';
        return `<td class="${highlighted?'plan-original':val==='R'?'plan-realized':''}">${bmE(val)}</td>`;
      }).join('')).join('');
      return `<tr><td>${i+1}</td><td>${bmE(x.nombre)}</td><td>${bmE(x.marca)}</td><td>${bmE(x.modelo)}</td><td>${bmE(x.serie||'N/A')}</td><td>${bmE(x.invima||'N/R')}</td><td>${bmE(x.riesgo)}</td><td>${bmE(qty||(/personalizada/i.test(raw)?'PERSONALIZADA':''))}</td><td>${bmE(qty?unit:'')}</td>${values}</tr>`;
    }).join('');
    const clientText=[client?.nombre||'CLIENTE',client?.direccion?'DIRECCIÓN: '+client.direccion:'',client?.telefono?'TEL: '+client.telefono:'',client?.nit?'NIT: '+client.nit:''].filter(Boolean).join('\n');
    const cols=[2.1,10.9,10.7,10.8,10.7,11,5.8,2.5,4.1,...Array(24).fill(1.3)];
    const colgroup='<colgroup>'+cols.map(w=>`<col style="width:${w}%">`).join('')+'</colgroup>';
    const markup=`<section class="printpage landscape mb-schedule-page"><div class="mb-schedule-title"><img class="mb-schedule-logo" src="${BM_PRINT_LOGO}" alt="MB Equipos Biomédicos"><span>CRONOGRAMA DE MANTENIMIENTO PREVENTIVO ${bmE(year)}</span></div><div class="mb-schedule-client">${bmE(clientText).replace(/\n/g,'<br>')}</div><table class="mb-schedule">${colgroup}<thead>${head}</thead><tbody>${rows}</tbody></table></section>`;
    bmOfficialPrint(atlasFileName('CRONOGRAMA',client?.nombre||'CLIENTE',year),markup,'a3');
  }
  async function bmEditEquipment(id){if(isTech())return;const list=await bmEquipments(bmCurrentClient),eq=id?list.find(x=>x.id===id):null;bmSelectedEquipment=id||null;bmPhotoDraft=eq?.foto||'';
    document.getElementById('bmSection').innerHTML=`<div class="bm-panel"><button class="bm-backlink" data-bm-action="equip-list">← Volver</button><h3>${eq?'Editar':'Registrar'} equipo · Hoja de vida</h3><p style="font-size:12px;color:#78919c">La serie N/A es válida. El código interno es independiente, así que dos equipos pueden tener serie N/A.</p><div class="bm-erp-catalog"><label><b>Usar datos de un modelo existente</b><select id="bmCatalogSelect"><option value="">Seleccionar marca y modelo…</option>${bmModelLibrary().map(m=>`<option value="${bmE(m._key)}">${bmE(m.marca)} · ${bmE(m.modelo)} — ${bmE(m.nombre||'Equipo')}</option>`).join('')}</select></label><small id="bmCatalogInfo">Completa los datos comunes del modelo; después agrega serie, fotografía y ubicación del equipo. Los datos importados son referencia, no validación INVIMA.</small></div><form id="bmEquipoForm"><div class="bm-fields-form">${bmFields.map(([key,label])=>`<label class="${['observaciones','recomendaciones','accesorios'].includes(key)?'bm-wide':''}">${label}${['observaciones','recomendaciones','accesorios'].includes(key)?`<textarea name="${key}">${bmE(eq?.[key]||'')}</textarea>`:`<input name="${key}" ${key==='nombre'?'required':''} ${key==='ultimo'||key==='proximo'?'type="date"':''} value="${bmE(eq?.[key]??(key==='serie'?'N/A':''))}">`}</label>`).join('')}<label class="bm-wide">Fotografía del equipo (opcional)<input id="bmPhotoInput" type="file" accept="image/*" capture="environment"></label></div><img id="bmPhotoPreview" class="bm-photo-preview" style="${bmPhotoDraft?'':'display:none'}" src="${bmPhotoDraft}" alt="Vista previa de fotografía"><div class="bm-actions"><button type="submit" class="bm-btn">Guardar equipo</button><button type="button" class="bm-btn ghost" data-bm-action="equip-list">Cancelar</button></div><p id="bmFormStatus" style="font-size:12px;color:#177a80"></p></form></div>`;
    // El usuario puede escoger su ubicación; al cambiar el tipo se propone el grupo correcto.
    const locInput=document.querySelector('#bmEquipoForm [name="ubicacion"]');
    const nameInput=document.querySelector('#bmEquipoForm [name="nombre"]');
    // R16.6: selección por tipo, independiente de la marca y del cliente.
    const equipForm=document.getElementById('bmEquipoForm');
    const modelSelect=document.getElementById('bmCatalogSelect');
    const typeLabel=document.createElement('label');
    typeLabel.innerHTML='<b>Elegir tipo de equipo</b><select id="bmEquipmentTypeSelect"><option value="">Seleccionar equipo…</option></select><small>Elige el equipo; la marca, modelo y demás campos se pueden editar.</small>';
    modelSelect.closest('label').before(typeLabel);
    const typeSelect=typeLabel.querySelector('select');
    const library=bmModelLibrary().map(m=>({...m}));
    const allowedModelFields=bmModelFields.filter(k=>!['manifiesto','noRequiere','permisoComercializacion','periodo'].includes(k));
    const identityKey=m=>window.AtlasR17?AtlasR17.modelKey(m,bmCanonicalEquipmentType):[bmCanonicalEquipmentType(m.nombre),bmNorm(m.marca),bmNorm(m.modelo)].join('|');
    const mergeReference=(target,source)=>{
      for(const k of allowedModelFields){
        const incoming=String(source[k]??'').trim(),old=String(target[k]??'').trim();
        if(!incoming)continue;
        if(['invima','invimaAnterior','riesgo','voltaje','corriente','potencia','frecuencia','presion','kvTubo','maTubo','modeloTubo','marcaTubo','modeloCabezal'].includes(k)&&old&&bmNorm(old)!==bmNorm(incoming)){
          target[k]='';target._conflicts=[...new Set([...(target._conflicts||[]),k])];
        }else if(!old&&!(target._conflicts||[]).includes(k))target[k]=incoming;
      }
    };
    const known=new Map(library.map(m=>[identityKey(m),m]));
    const existingSheets=[];
    const availableTypes=new Set(BM_CHECKLIST_TEMPLATES.map(t=>bmCanonicalEquipmentType(t.categoryType||t.equipment)));
    // Los modelos guardados en los clientes se reutilizan como referencia; nunca se copian
    // series, códigos internos, fotografías, firmas, historial ni identificación del cliente.
    const currentEquipmentSets=await Promise.all(state.clients.map(client=>bmEquipments(client.id).catch(()=>[])));
    if(document.getElementById('bmEquipoForm')!==equipForm)return;
    for(const items of currentEquipmentSets)for(const item of items){
      if(!item.nombre)continue;
      availableTypes.add(bmCanonicalEquipmentType(item.nombre));
      if(!item.marca||!item.modelo)continue;
      const entry=Object.fromEntries(allowedModelFields.map(k=>[k,item[k]??'']));
      const key=bmModelKey(entry);
      existingSheets.push({...entry,_key:'sheet:'+existingSheets.length,_source:'Hoja de vida registrada · verificar datos'});
      const identity=identityKey(entry),previous=known.get(identity);
      if(previous)mergeReference(previous,entry);
      else{const added={...entry,_key:key,_source:'Modelo de equipo registrado · verificar datos'};known.set(identity,added);library.push(added);}

    }
    for(const m of library)if(m.nombre)availableTypes.add(bmCanonicalEquipmentType(m.nombre));
    for(const type of [...availableTypes].filter(Boolean).sort((a,b)=>a.localeCompare(b,'es')))typeSelect.add(new Option(type,type));
    const existingType=bmCanonicalEquipmentType(nameInput?.value||'');
    if(existingType&&!availableTypes.has(existingType))typeSelect.add(new Option(existingType,existingType));
    typeSelect.value=existingType;
    const reuseLabel=document.createElement('label');
    reuseLabel.innerHTML='<b>Usar hoja de vida existente</b><select id="bmReuseLifeSheet"><option value="">Seleccionar hoja de vida…</option></select><small>Copia los datos técnicos del equipo, no la serie, foto ni historial.</small>';
    modelSelect.closest('label').after(reuseLabel);
    const reuseSelect=reuseLabel.querySelector('select');
    const safeFields=bmModelFields.filter(k=>!['manifiesto','periodo'].includes(k));
    const originalRefs=(window.AtlasR17?.models||[]).map((m,i)=>({...m,_key:'original:'+i,_source:m._source||'Hoja de vida original'}));
    const referenceSheets=[...library,...existingSheets,...originalRefs];
    const commonLabel=document.createElement('label');
    commonLabel.innerHTML='<b>Aprovechar información común del equipo</b><button type="button" class="bm-btn ghost" id="bmUseCommonType">Cargar descripción base del tipo</button><small>Para marcas o modelos nuevos. No asigna valores técnicos, riesgo ni INVIMA de otros modelos.</small>';
    reuseLabel.after(commonLabel);
    commonLabel.querySelector('button').addEventListener('click',()=>{
      const type=typeSelect.value||bmCanonicalEquipmentType(nameInput?.value||'');
      if(!type){toast('Selecciona primero el tipo de equipo');return;}
      const candidates=library.filter(m=>bmCanonicalEquipmentType(m.nombre)===type&&String(m.descripcion||'').trim());
      if(!candidates.length){toast('No hay descripción documental para este tipo');return;}
      const field=equipForm.elements.namedItem('descripcion');
      if(field&&!String(field.value||'').trim()){
        const descriptions=candidates.map(m=>String(m.descripcion).trim());
        const first=descriptions[0];
        if(descriptions.every(v=>bmNorm(v)===bmNorm(first)))field.value=first;
        else{field.value='Equipo biomédico: '+type+'.';}
      }
      document.getElementById('bmCatalogInfo').textContent='Base del tipo aplicada. Completa o confirma los datos específicos del nuevo modelo.';
    });
    function loadReference(source){
      importedModel=source;
      for(const k of allowedModelFields){
        const field=equipForm.elements.namedItem(k);
        if(field)field.value=String(source[k]??'');
      }
      const type=bmCanonicalEquipmentType(source.nombre);
      if(nameInput)nameInput.value=type;
      typeSelect.value=type;
      const missing=['invima','riesgo'].filter(k=>!String(source[k]??'').trim());
      const conflicts=(source._conflicts||[]);
      document.getElementById('bmCatalogInfo').textContent='Modelo cargado desde '+(source._source||'referencia')+'. '+(missing.length?'Pendiente de verificar: '+missing.map(k=>k==='invima'?'INVIMA':'riesgo').join(', ')+'. ':'INVIMA y riesgo documentados; verificar cobertura y vigencia. ')+(conflicts.length?'Conflictos entre referencias, no se completan: '+conflicts.join(', ')+'. ':'')+'No se copian series, fechas, códigos, fotos ni historial.';
      renderInvimaR17();
    }
    function refreshReuseSheets(){
      const type=typeSelect.value;
      reuseSelect.replaceChildren(new Option('Seleccionar hoja de vida…',''));
      const matches=referenceSheets.filter(m=>m.nombre&&(!type||bmCanonicalEquipmentType(m.nombre)===type));
      matches.sort((a,b)=>(a.marca+' '+a.modelo).localeCompare(b.marca+' '+b.modelo,'es'));
      for(const m of matches)reuseSelect.add(new Option([m.nombre,m.marca,m.modelo].filter(Boolean).join(' · ')+' — '+(m._key.startsWith('sheet:')?'Hoja registrada':m._key.startsWith('original:')?'Referencia documental '+(Number(m._key.split(':')[1])+1):'Modelo consolidado'),m._key));
    }
    function refreshTypeModels(){
      const type=typeSelect.value;
      const models=library.filter(m=>!type||bmCanonicalEquipmentType(m.nombre)===type).sort((a,b)=>(a.marca+' '+a.modelo).localeCompare(b.marca+' '+b.modelo,'es'));
      modelSelect.replaceChildren(new Option('Seleccionar marca y modelo (opcional)…',''));
      for(const m of models)modelSelect.add(new Option(m.marca+' · '+m.modelo+' — '+(m.nombre||'Equipo'),m._key));
      refreshReuseSheets();
    }
    refreshTypeModels();
    typeSelect.addEventListener('change',()=>{
      const type=typeSelect.value;
      if(type&&nameInput){nameInput.value=type;nameInput.dispatchEvent(new Event('input',{bubbles:true}));}
      refreshTypeModels();
      document.getElementById('bmCatalogInfo').textContent='Tipo seleccionado. Puedes escoger un modelo de referencia o diligenciar tu propia marca y modelo.';
    });
    nameInput?.addEventListener('change',()=>{
      const type=bmCanonicalEquipmentType(nameInput.value);
      if(type&&!Array.from(typeSelect.options).some(o=>o.value===type))typeSelect.add(new Option(type,type));
      typeSelect.value=type;refreshTypeModels();
    });
    let importedModel=null;
    const invimaPanel=document.createElement('div');invimaPanel.className='iv-card';invimaPanel.style.marginTop='10px';invimaPanel.setAttribute('aria-live','polite');
    const invimaTitle=document.createElement('b');invimaTitle.textContent='Comprobación INVIMA';invimaPanel.append(invimaTitle);
    const invimaCurrent=document.createElement('div'),invimaPrevious=document.createElement('div');invimaPanel.append(invimaCurrent,invimaPrevious);
    equipForm.querySelector('.bm-actions').before(invimaPanel);
    function renderInvimaR17(){
      if(!window.AtlasR17)return;
      AtlasR17.renderLookup(invimaCurrent,equipForm.elements.namedItem('invima')?.value||'');
      const prior=equipForm.elements.namedItem('invimaAnterior')?.value||'';
      if(prior.trim()){const label=document.createElement('b');label.textContent='Registro anterior (histórico, no usar como vigente)';invimaPrevious.replaceChildren(label);const rows=document.createElement('div');invimaPrevious.append(rows);AtlasR17.renderLookup(rows,prior);}
      else invimaPrevious.replaceChildren();
    }
    for(const key of ['invima','invimaAnterior'])equipForm.elements.namedItem(key)?.addEventListener('change',renderInvimaR17);
    renderInvimaR17();
    // Global model search by type, brand, family or exact model, independent of the type dropdown.
    const searchBox=document.createElement('label');searchBox.innerHTML='<b>Buscar equipo, marca o modelo</b><input type="search" id="atlasR17ModelSearch" autocomplete="off" placeholder="Ej.: RX Morita, NSK Profijet, Carestream CS8100"><small>Selecciona un resultado para cargar sus datos comunes.</small>';
    typeLabel.before(searchBox);
    const queryField=searchBox.querySelector('input'),searchResults=document.createElement('div');searchResults.style.cssText='max-height:240px;overflow:auto;margin:5px 0';searchBox.append(searchResults);
    const aliasSearch={'RAYOS X PERIAPICAL':'RX NORMAL PERIAPICAL','RAYOS X PANORAMICO':'RX PANORAMICO PANORAMICA','RAYOS X PORTATIL':'RX PORTATIL','TOMOGRAFO':'RX CBCT 3D','AEROPULIDOR':'PROFIJET PROFY JET','SENSOR RADIOGRAFICO DIGITAL':'RADIOVISIOGRAFO RX'};
    queryField.addEventListener('input',()=>{
      searchResults.replaceChildren();if(!queryField.value.trim()||!window.AtlasR17)return;
      const hits=AtlasR17.searchModels(library,queryField.value,bmCanonicalEquipmentType,aliasSearch);
      if(!hits.length){const p=document.createElement('small');p.textContent='No hay coincidencias. Registra el modelo manualmente o selecciona una referencia.';searchResults.append(p);return;}
      for(const match of hits){
        const b=document.createElement('button');b.type='button';b.className='bm-btn ghost';b.style.cssText='display:block;width:100%;margin:4px 0;text-align:left;white-space:normal';
        b.textContent=[bmCanonicalEquipmentType(match.nombre),match.marca,match.modelo].join(' · ')+(match._conflicts?.length?' · verificar datos':'');
        b.onclick=()=>{if(eq&&!window.confirm('¿Actualizar los datos comunes desde este modelo?'))return;loadReference(match);refreshTypeModels();modelSelect.value=match._key;reuseSelect.value=match._key;searchResults.replaceChildren();queryField.value='';};
        searchResults.append(b);
      }
    });
    reuseSelect.addEventListener('change',()=>{
      const source=referenceSheets.find(m=>m._key===reuseSelect.value);
      if(!source)return;
      const chosenType=bmCanonicalEquipmentType(source.nombre);
      if(!chosenType)return;
      if(eq&&!window.confirm('¿Usar esta referencia para actualizar los datos técnicos del equipo actual?')){reuseSelect.value='';return;}
      loadReference(source);
      refreshTypeModels();modelSelect.value=source._key;reuseSelect.value=source._key;
    });

    modelSelect.addEventListener('change',()=>{
      const source=library.find(m=>m._key===modelSelect.value);
      if(!source)return;
      if(eq&&!window.confirm('¿Actualizar los datos técnicos de este equipo con el modelo seleccionado?')){modelSelect.value='';return;}
      loadReference(source);reuseSelect.value=source._key;
    });
    for(const key of ['marca','modelo'])equipForm.elements.namedItem(key)?.addEventListener('change',()=>{
      if(!importedModel)return;
      const brand=equipForm.elements.namedItem('marca')?.value;
      const model=equipForm.elements.namedItem('modelo')?.value;
      if(bmNorm(brand)===bmNorm(importedModel.marca)&&bmNorm(model)===bmNorm(importedModel.modelo))return;
      for(const k of bmModelFields){
        if(['nombre','marca','modelo','descripcion'].includes(k))continue;
        const el=equipForm.elements.namedItem(k);
        if(el&&String(el.value)===String(importedModel[k]??''))el.value='';
      }
      importedModel=null;modelSelect.value='';reuseSelect.value='';
      document.getElementById('bmCatalogInfo').textContent='Marca o modelo modificado. Los datos específicos heredados se han retirado; verifica y completa los datos del equipo.';renderInvimaR17();
    });

    for(const key of ['marca','modelo'])equipForm.elements.namedItem(key)?.addEventListener('change',()=>{
      if(eq||importedModel||!window.AtlasR17)return;
      const brand=equipForm.elements.namedItem('marca')?.value,model=equipForm.elements.namedItem('modelo')?.value,type=typeSelect.value||bmCanonicalEquipmentType(nameInput?.value||'');
      if(!brand||!model)return;
      const matches=library.filter(m=>AtlasR17.norm(m.marca)===AtlasR17.norm(brand)&&AtlasR17.norm(m.modelo)===AtlasR17.norm(model)&&(!type||bmCanonicalEquipmentType(m.nombre)===type));
      if(matches.length!==1)return;
      const ref=matches[0];for(const k of allowedModelFields){const field=equipForm.elements.namedItem(k);if(field&&!field.value.trim()&&String(ref[k]??'').trim())field.value=String(ref[k]);}
      importedModel=ref;if(!type&&nameInput)nameInput.value=bmCanonicalEquipmentType(ref.nombre);typeSelect.value=bmCanonicalEquipmentType(ref.nombre);refreshTypeModels();modelSelect.value=ref._key;reuseSelect.value=ref._key;
      document.getElementById('bmCatalogInfo').textContent='Coincidencia exacta de marca y modelo: datos vacíos completados. Confirma INVIMA, riesgo y especificaciones. '+(ref._conflicts?.length?'Revisar campos en conflicto: '+ref._conflicts.join(', '):'');
      renderInvimaR17();
    });
    // Autocompletado propio: compatible con Safari móvil, sin depender de datalist.
    if(nameInput){
      nameInput.removeAttribute('list');nameInput.setAttribute('autocomplete','off');
      nameInput.setAttribute('aria-autocomplete','list');nameInput.setAttribute('aria-controls','atlasEquipmentMatches');
      nameInput.setAttribute('aria-expanded','false');
      const suggestions=document.createElement('div');
      suggestions.id='atlasEquipmentMatches';suggestions.hidden=true;
      suggestions.style.cssText='margin-top:5px;border:1px solid #b7cfd3;border-radius:9px;background:#fff;max-height:240px;overflow-y:auto;position:relative;z-index:2;';
      nameInput.insertAdjacentElement('afterend',suggestions);
      const searchNorm=v=>bmCheckNorm(v).replace(/\b(?:RAYOS?\s*X|RX|RADIOGRAFIA)\b/g,'RX');
      const searchAliases={
        'RAYOS X PERIAPICAL':'RX NORMAL FIJO INTRAORAL PERIAPICAL',
        'RAYOS X PORTATIL':'RX PORTATIL MOVIL',
        'RAYOS X PANORAMICO':'RX PANORAMICO PANORAMICA',
        'TOMOGRAFO':'RX TOMOGRAFIA CBCT 3D',
        'SENSOR RADIOGRAFICO DIGITAL':'RADIOVISIOGRAFO SENSOR RX DIGITAL',
        'DIGITALIZADOR RX':'ESCANER PLACAS DIGITALIZADOR RX',
        'BOMBA DE SUCCION PORTATIL':'SUCCION PORTATIL',
        'TERMOFORMADORA':'STAR VAC',
        'AEROPULIDOR':'PROFIJET PROFY JET'
      };
      const labelFor=t=>({'RAYOS X PERIAPICAL':'RX periapical (fijo / normal)','RAYOS X PORTATIL':'RX portátil','RAYOS X PANORAMICO':'RX panorámico'})[t]||t;
      function closeMatches(){suggestions.hidden=true;nameInput.setAttribute('aria-expanded','false');}
      function chooseEquipment(t){
        nameInput.value=t;typeSelect.value=t;refreshTypeModels();
        closeMatches();nameInput.dispatchEvent(new Event('input',{bubbles:true}));closeMatches();
        document.getElementById('bmCatalogInfo').textContent='Equipo seleccionado. Elige un modelo de referencia o diligencia marca y modelo.';
      }
      function showMatches(){
        const query=searchNorm(nameInput.value);
        suggestions.replaceChildren();
        if(!query){closeMatches();return;}
        const tokens=query.split(' ').filter(Boolean);
        const matches=[...availableTypes].filter(t=>t&&tokens.every(word=>searchNorm(t+' '+(searchAliases[t]||'')).includes(word))).sort((a,b)=>{
          const score=t=>searchNorm(t).startsWith(query)?0:1;
          return score(a)-score(b)||a.localeCompare(b,'es');
        }).slice(0,12);
        if(!matches.length){closeMatches();return;}
        for(const t of matches){
          const button=document.createElement('button');button.type='button';button.textContent=labelFor(t);
          button.style.cssText='display:block;width:100%;text-align:left;padding:12px;border:0;border-bottom:1px solid #e1ecee;background:white;color:#18394d;font:inherit;cursor:pointer;';
          button.addEventListener('pointerdown',e=>e.preventDefault());
          button.addEventListener('click',()=>chooseEquipment(t));
          suggestions.appendChild(button);
        }
        suggestions.hidden=false;nameInput.setAttribute('aria-expanded','true');
      }
      nameInput.addEventListener('input',showMatches);
      nameInput.addEventListener('focus',showMatches);
      nameInput.addEventListener('keydown',e=>{if(e.key==='Escape')closeMatches();if(e.key==='ArrowDown'&&!suggestions.hidden){e.preventDefault();suggestions.querySelector('button')?.focus();}});
      equipForm.addEventListener('focusout',e=>{if(e.target===nameInput||suggestions.contains(e.target)){if(e.relatedTarget!==nameInput&&!suggestions.contains(e.relatedTarget))closeMatches();}});
      typeSelect.addEventListener('change',closeMatches);
      modelSelect.addEventListener('change',closeMatches);
    }
    if(locInput){
      const choices=document.createElement('datalist');choices.id='bmCategorySuggestions';
      choices.innerHTML=BM_GROUPS.map(x=>`<option value="${bmE(x)}"></option>`).join('');
      document.getElementById('bmEquipoForm').appendChild(choices);locInput.setAttribute('list',choices.id);
      locInput.insertAdjacentHTML('afterend','<small style="display:block;color:#466b76;font-size:11px;margin-top:3px">Se sugiere según el tipo de equipo; puedes cambiarla.</small>');
      let manualLocation=Boolean(eq?.ubicacion);
      locInput.addEventListener('input',()=>{manualLocation=true;});
      if(nameInput)nameInput.addEventListener('input',()=>{
        const guess=bmInferLocation({nombre:nameInput.value});
        if(guess&&!manualLocation)locInput.value=guess;
      });
      document.getElementById('bmCatalogSelect').addEventListener('change',()=>{
        if(!manualLocation)setTimeout(()=>{locInput.value=bmInferLocation({nombre:nameInput?.value||''})||locInput.value;},0);
      });
    }
    // Reúne campos técnicos en sección expandible, sin ocultar foto ni campos esenciales.
    const form=document.getElementById('bmEquipoForm');
    const radiologyFields=['marcaTubo','modeloTubo','serieTubo','modeloCabezal','serieCabezal','anioTubo','kvTubo','maTubo','chasisModelo','chasisSerie'];
    const showRadiologyFields=()=>{const type=bmCanonicalEquipmentType(typeSelect.value||nameInput?.value||'');const isRX=/RAYOS X|TOMOGRAFO/.test(type);for(const k of radiologyFields){const field=form.elements.namedItem(k);if(field)field.closest('label').hidden=!isRX&&!field.value.trim();}};
    typeSelect.addEventListener('change',showRadiologyFields);nameInput?.addEventListener('input',showRadiologyFields);
    modelSelect.addEventListener('change',showRadiologyFields);reuseSelect.addEventListener('change',showRadiologyFields);queryField.addEventListener('input',showRadiologyFields);
    searchResults.addEventListener('click',showRadiologyFields);
    for(const k of ['marca','modelo'])form.elements.namedItem(k)?.addEventListener('change',showRadiologyFields);
    showRadiologyFields();
    const grid=form.querySelector('.bm-fields-form');
    const labels=[...grid.children];
    if(labels.length>13){
      const advanced=document.createElement('details');advanced.className='bm-erp-advanced';
      advanced.innerHTML='<summary>Datos técnicos y documentación (editar cuando lo necesites)</summary><div class="bm-fields-form"></div>';
      labels.slice(11,-1).forEach(el=>advanced.querySelector('.bm-fields-form').appendChild(el));
      grid.insertAdjacentElement('afterend',advanced);
    }
    const actions=form.querySelector('.bm-actions');
    actions.insertAdjacentHTML('beforebegin','<label class="bm-erp-check"><input id="bmSaveModelTemplate" type="checkbox"> Guardar también los datos comunes de marca y modelo en la biblioteca para próximos registros</label>');
    // El selector por tipo gestiona los modelos de referencia.
    document.getElementById('bmPhotoInput').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;if(!file.type.startsWith('image/')){toast('Selecciona una imagen');return;}try{bmPhotoDraft=await compressImage(file,720,.63);const img=document.getElementById('bmPhotoPreview');img.src=bmPhotoDraft;img.style.display='block';}catch(err){toast('Error al procesar fotografía');}});
    document.getElementById('bmEquipoForm').addEventListener('submit',async e=>{e.preventDefault();const form=new FormData(e.currentTarget);const data={};bmFields.forEach(([k])=>data[k]=String(form.get(k)||'').trim());if(!data.nombre){toast('El nombre del equipo es obligatorio');return;}const array=await bmEquipments(bmCurrentClient);let old=array.find(x=>x.id===bmSelectedEquipment);const identity=old?{id:old.id,codigo:old.codigo}:{id:uid(),codigo:'EQ-'+String(Date.now()).slice(-7)};const updated={...old,...identity,...data,serie:bmIsNA(data.serie)?'N/A':data.serie,periodo:Number(data.periodo)||0,foto:bmPhotoDraft};if(!data.ubicacion||bmNormal(data.ubicacion)==='SIN CLASIFICAR')updated.ubicacion=bmInferLocation(updated)||data.ubicacion||'SIN CLASIFICAR';if(old){array.splice(array.findIndex(x=>x.id===old.id),1,updated);}else array.push(updated);const ok=await bmSaveEquipments(bmCurrentClient,array);if(!ok){document.getElementById('bmFormStatus').textContent='No se pudo guardar. Verifica espacio/almacenamiento local.';return;}if(document.getElementById('bmSaveModelTemplate')?.checked)bmCatalogSaveModel(updated);toast('Equipo guardado');await bmShowEquipment(updated.id);});
  }
  function bmPrintable(title,content){
    const c=bmGetClient();const logo=document.querySelector('.hero-brandmark img')?.src||'';
    const css=`<style>@page{size:A4;margin:12mm}*{box-sizing:border-box}body{margin:0;color:#1a3240;font:11px Arial,sans-serif}h1{font-size:19px;margin:0;color:#073e54}h2{font-size:13px;color:#115c69;background:#eaf5f6;padding:8px;margin:15px 0 7px}header{display:flex;justify-content:space-between;border-bottom:3px solid #0c7b84;padding-bottom:12px;align-items:center}header img{max-width:125px;max-height:48px;object-fit:contain}p{line-height:1.5}table{border-collapse:collapse;width:100%;margin:8px 0 15px;font-size:10px}td,th{border:1px solid #bdd4dc;padding:6px 7px;vertical-align:top;text-align:left;overflow-wrap:anywhere}th{background:#e4f1f3;color:#164455}.meta{color:#597581;font-size:10px;margin-top:4px}.sign{margin-top:26px;display:flex;justify-content:space-between;gap:30px}.sign span{display:block;border-top:1px solid #7798a4;padding-top:8px;flex:1}.keep{break-inside:avoid}.eqphoto{display:block;max-height:95px;max-width:130px;object-fit:contain;border:1px solid #d7e3e7;padding:5px}.note{background:#f6fafb;padding:10px;border:1px solid #d9e7ec;min-height:35px}.watermark{font-size:9px;color:#7c939a;text-align:center;margin-top:20px}@media print{button{display:none}}</style>`;
    const head=`<header><div><h1>MB EQUIPOS BIOMÉDICOS</h1><div class="meta">BIO-MIND · ${bmE(title)}</div></div>${logo?`<img src="${logo}">`:''}</header><p><b>Cliente:</b> ${bmE(c?.nombre)} &nbsp; <b>NIT:</b> ${bmE(c?.nit||'—')}<br><b>Dirección:</b> ${bmE(c?.direccion||'—')} &nbsp; <b>Ciudad:</b> ${bmE(c?.ciudad||'—')}</p>`;
    const html=`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${bmE(title)}</title>${css}</head><body>${head}${content}<p class="watermark">Documento emitido desde BIO-MIND · Datos registrados por el usuario</p><script>window.addEventListener('load',()=>setTimeout(()=>window.print(),400));<\/script></body></html>`;
    const win=window.open('','_blank');if(win){win.document.open();win.document.write(html);win.document.close();}else{const blob=new Blob([html],{type:'text/html'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=title+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);toast('Ventana de impresión bloqueada: descarga el documento para imprimir');}
  }
  function bmCells(arr){return `<table>${arr.map(([k,v])=>`<tr><th style="width:35%">${bmE(k)}</th><td>${bmE(v||'—')}</td></tr>`).join('')}</table>`;}
  /* FORMULARIOS DE IMPRESIÓN: GA-FO-011 (hoja de vida), inventario y cronograma de Sparza. */

  async function atlasSaveOfficialPdf(name,markup,selector,landscape=''){
    if(document.getElementById('atlasPdfDialog'))return;
    const overlay=document.createElement('div');overlay.id='atlasPdfDialog';overlay.style.cssText='position:fixed;inset:0;z-index:9999;background:#152d40aa;display:flex;align-items:center;justify-content:center;padding:16px';
    overlay.innerHTML='<div style="background:white;color:#18394d;border-radius:12px;padding:20px;width:min(100%,420px);max-height:90vh;overflow:auto"><h3>Generar PDF</h3><p role="status">Preparando documento…</p><div style="display:grid;gap:10px"><button class="btn btn-primary" data-save disabled>Guardar PDF</button><button class="btn btn-secondary" data-close>Cerrar</button></div></div>';
    document.body.append(overlay);const status=overlay.querySelector('[role=status]'),save=overlay.querySelector('[data-save]');const folder=atlasPdfFolderControls(overlay,status);let url,frame;
    overlay.querySelector('[data-close]').onclick=()=>{overlay.remove();if(url)setTimeout(()=>URL.revokeObjectURL(url),120000);};
    try{
      await atlasLoadScript('https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js',()=>typeof window.html2canvas==='function').catch(()=>atlasLoadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',()=>typeof window.html2canvas==='function'));
      await atlasLoadScript('https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js',()=>typeof window.jspdf?.jsPDF==='function').catch(()=>atlasLoadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.2/jspdf.umd.min.js',()=>typeof window.jspdf?.jsPDF==='function'));
      if(!overlay.isConnected)return;
      const viewport=landscape==='a3'?1700:1200;
      frame=document.createElement('iframe');frame.setAttribute('aria-hidden','true');frame.style.cssText='position:fixed;left:-4000px;top:0;width:'+viewport+'px;height:1600px;border:0;pointer-events:none';document.body.append(frame);
      const doc=frame.contentDocument;doc.open();doc.write(atlasPlainPdfMarkup(markup));doc.close();
      const style=doc.createElement('style');style.textContent='html,body{margin:0!important;min-width:'+viewport+'px!important;background:#fff!important;-webkit-text-size-adjust:100%;text-size-adjust:100%}.actions,.print-actions{display:none!important}.printpage,.sheet{margin:0!important;box-shadow:none!important;overflow:visible!important}.portrait{height:auto!important;min-height:278mm!important} .portrait>.historytable{height:246mm!important} .historytable tbody tr{height:12mm}';doc.head.append(style);
      await Promise.all([...doc.images].map(im=>new Promise(resolve=>{if(im.complete)return resolve();const t=setTimeout(resolve,10000);im.addEventListener('load',()=>{clearTimeout(t);resolve();},{once:true});im.addEventListener('error',()=>{clearTimeout(t);resolve();},{once:true});})));
      if(doc.fonts)await doc.fonts.ready;
      if([...doc.images].some(im=>!im.naturalWidth))throw Error('No se cargaron todas las imágenes del documento');
      const pages=[...doc.querySelectorAll(selector)];if(!pages.length)throw Error('Documento sin páginas');
      const pdf=new window.jspdf.jsPDF({orientation:landscape?'landscape':'portrait',unit:'mm',format:landscape==='a3'?'a3':'a4',compress:true});
      const pw=pdf.internal.pageSize.getWidth(),ph=pdf.internal.pageSize.getHeight(),margin=selector==='.sheet'?5:landscape?8:9;
      for(let i=0;i<pages.length;i++){
        if(!overlay.isConnected)return;
        status.textContent='Generando página '+(i+1)+' de '+pages.length+'…';
        const el=pages[i],width=Math.ceil(Math.max(el.offsetWidth,el.scrollWidth)),height=Math.ceil(Math.max(el.offsetHeight,el.scrollHeight));if(!width||!height)throw Error('Página sin dimensiones');
        const canvas=await window.html2canvas(el,{scale:Math.min(1.5,Math.sqrt(2500000/(width*height))),width,height,windowWidth:viewport,windowHeight:Math.max(1600,height+20),backgroundColor:'#fff',useCORS:true,scrollX:0,scrollY:0});
        if(i)pdf.addPage();const ratio=Math.min((pw-2*margin)/canvas.width,(ph-2*margin)/canvas.height);pdf.addImage(canvas.toDataURL('image/jpeg',.94),'JPEG',(pw-canvas.width*ratio)/2,margin,canvas.width*ratio,canvas.height*ratio);canvas.width=canvas.height=1;
      }
      if(!overlay.isConnected)return;
      const blob=pdf.output('blob');if(!blob.size)throw Error('PDF vacío');url=URL.createObjectURL(blob);let file;try{file=new File([blob],name+'.pdf',{type:'application/pdf'});}catch(e){}
      const download=()=>{const a=document.createElement('a');a.href=url;a.download=name+'.pdf';document.body.append(a);a.click();a.remove();};
      folder?.bind(blob,name,url);save.onclick=async()=>{if(save.disabled)return;save.disabled=true;try{if(folder){await folder.save(blob,name,download);return;}try{if(file&&navigator.canShare?.({files:[file]}))await navigator.share({files:[file],title:name});else download();}catch(e){if(e.name!=='AbortError')download();}}finally{save.disabled=false;}};
      save.disabled=false;status.textContent='PDF listo · '+pages.length+' página(s).';
    }catch(e){status.textContent='No se pudo generar el PDF: '+e.message;}finally{frame?.remove();}
  }
  function bmOfficialPrint(title,html,landscape){
    const css=`<style>
    @page{size:${landscape==='a3'?'A3 landscape':landscape==='a4'?'A4 landscape':'A4 portrait'};margin:${landscape? '8mm':'9mm'}}
    *{box-sizing:border-box}html,body{padding:0;margin:0;font-family:Arial,Helvetica,sans-serif;color:#111}
    body{background:#e8eef0;font-size:9px}.printpage{background:#fff;margin:12px auto;padding:0;box-shadow:0 2px 10px #0002;break-after:page;page-break-after:always;overflow:hidden}
    .printpage:last-child{break-after:auto;page-break-after:auto}
    .portrait{width:192mm;height:278mm;min-height:278mm}.landscape{width:${landscape==='a3'?'404mm':'280mm'};min-height:${landscape==='a3'?'277mm':'190mm'}}
    .formtable{width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 3px 0}
    .formtable th,.formtable td{border:1px solid #111;padding:2px 3px;vertical-align:middle;overflow-wrap:anywhere}
    .formtable th{background:#eee;text-align:center;font-weight:700}
    .formtable .title{font-size:11px;font-weight:700;text-align:center;letter-spacing:.01em}
    .formtable .section{background:#eee;font-size:9px;text-align:center;font-weight:700;padding:4px}
    .formtable .label{font-weight:600}.formtable .centre{text-align:center}
    .printhead>tbody>tr>td{height:24mm}.printhead .logobox{padding:2.6mm 3mm;text-align:left;vertical-align:middle}.printhead .logobox .mb-print-logo{display:block;max-width:45mm;max-height:14mm;object-fit:contain;margin:0 0 1.5mm 0}.printhead .logobox .mb-client{font-size:8px;line-height:1.18;text-align:left}.printhead img{max-width:100%;max-height:13mm;object-fit:contain}
    .printhead .mb-hv-issuer{font-size:8px;letter-spacing:.02em;line-height:1.5;margin-bottom:2mm;padding-bottom:1.5mm;border-bottom:1px solid #555}
    .printhead .mb-hv-issuer strong{font-size:9.3px}
    .photo-cell{height:31mm;text-align:center;font-size:8px}.photo-cell img{max-width:100%;max-height:29mm;object-fit:contain}
    /* Hoja de vida MB: distribuir el contenido en el alto útil del papel A4. */
    .portrait{display:flex;flex-direction:column;justify-content:space-between}
    .portrait>.formtable{margin:0;flex-shrink:0}
    .portrait>.formtable:nth-of-type(2){height:45mm}
    .portrait>.formtable:nth-of-type(3){height:21mm}
    .portrait>.formtable:nth-of-type(4){height:20mm}
    .portrait>.formtable:nth-of-type(5){height:39mm}
    .portrait>.formtable:nth-of-type(6){height:39mm}
    .portrait>.formtable:nth-of-type(7){height:40mm}
    .portrait>.formtable:nth-of-type(8){height:20mm}
    .portrait>.formtable:nth-of-type(9){height:20mm}
    .portrait>.printhead{height:26mm;min-height:26mm}
    .portrait>.formtable:not(.printhead) td{line-height:1.25}
    .portrait>.formtable:not(.printhead) .section{padding:5px 3px}
    .portrait>.historytable{height:246mm}.hv-history{justify-content:flex-start;gap:3mm}.hv-history>.historytable{height:246mm!important}.hv-history .historytable td{white-space:pre-wrap;overflow-wrap:anywhere}
    .historytable{height:248mm;table-layout:fixed}.historytable tbody tr{height:12mm}.historytable td{font-size:8px}
    .value{font-weight:500}.formfoot{padding:2mm 0;font-size:8px;color:#555}
    .print-actions{max-width:192mm;margin:10px auto;padding:6px 0;display:flex;gap:8px}
    .print-actions button{font:600 12px Arial;padding:9px 13px;border:1px solid #196e76;border-radius:6px;color:#0b505c;background:white;cursor:pointer}
    .inventorytitle{font:bold 17px Arial;text-align:center;letter-spacing:.06em;padding:8px;border:1px solid #111;position:relative;display:flex;align-items:center;justify-content:center;min-height:12mm}.inventorytitle .title-logo{position:absolute;left:8px;top:50%;transform:translateY(-50%);max-height:10mm;max-width:31mm;object-fit:contain}.inventorytitle .title-text{display:block;width:100%;text-align:center}
    .inventoryclient{font-size:10px;white-space:pre-wrap;line-height:1.5;padding:8px;border:1px solid #111}
    /* Inventario fiel al Excel: tabla austera y compacta para una sola A4 apaisada. */
    .inventory-page{font-family:Arial,Helvetica,sans-serif}
    .inventory-page .inventorytitle{min-height:12mm;font:bold 13px Arial;text-align:center;letter-spacing:0;padding:3px 8px;line-height:1.2;display:flex;align-items:center;justify-content:center;position:relative}
    .inventory-page .inventorytitle .title-logo{max-height:10mm!important;max-width:31mm!important}
    .inventory-page .inventoryclient{font-size:8px;line-height:1.2;padding:3px 6px;white-space:normal}
    .inventory-page .formtable{margin:0}
    .inventory-page .inventorytable{width:100%;border-collapse:collapse;table-layout:fixed}
    .inventory-page .inventorytable thead th{background:#ededed;font-weight:bold;text-align:center;font-size:7.5px;height:6mm;padding:1px 2px;white-space:nowrap}
    .inventory-page .inventorytable tbody tr{height:var(--bm-row-height,3.55mm);max-height:var(--bm-row-height,3.55mm);break-inside:avoid;page-break-inside:avoid}
    .inventory-page .inventorytable tbody td{height:3.55mm;max-height:3.55mm;font-size:7.2px;line-height:1.06;padding:1px 2px;overflow:hidden;text-overflow:clip;white-space:nowrap;vertical-align:middle}
    .inventory-page .inventorytable tbody td:nth-child(2){white-space:normal;overflow-wrap:break-word;font-size:6.4px;line-height:1.03}
    .inventory-page .inventorytable th,.inventory-page .inventorytable td{border:1px solid #222}
    .inventory-page .inventorytable td.centre{text-align:center}
    @media print{.inventory-page{page-break-after:auto;break-after:auto}.inventory-page .inventorytable tbody tr{break-inside:avoid}}
    /* Cronograma MB: columnas idénticas al orden A:AG de la hoja original. */
    .mb-schedule-page{font:8px Arial,sans-serif}
    .mb-schedule-title{position:relative;text-align:center;font-size:12px;font-weight:700;height:20mm;border:1px solid #111;display:flex;align-items:center;justify-content:center}
    .mb-schedule-title .mb-schedule-logo{position:absolute;left:3mm;top:50%;transform:translateY(-50%);max-width:50mm;max-height:17mm;object-fit:contain;object-position:left center}
    .mb-schedule-client{text-align:center;font-size:10px;font-weight:bold;border:1px solid #111;border-top:0;white-space:pre-line;height:24mm;padding:3mm 0;line-height:1.25}
    .mb-schedule{width:100%;border-collapse:collapse;table-layout:fixed;margin:0;border:1px solid #111}
    .mb-schedule th,.mb-schedule td{border:1px solid #111;text-align:center;vertical-align:middle;overflow:hidden;padding:1px 1px;overflow-wrap:anywhere}
    .mb-schedule .monthrow th{background:#707070;color:white;font-size:6px;height:5mm;padding:0}
    .mb-schedule .headrow th{font-weight:bold;background:#fff;font-size:7px;height:13mm}
    .mb-schedule .headrow th.monthkind{background:#707070;color:#fff;font-size:5.7px;word-break:break-all;line-height:1.12}
    .mb-schedule tbody tr{height:5.55mm;break-inside:avoid}
    .mb-schedule tbody td{font-size:7px;line-height:1.05}
    .mb-schedule td.plan-original{background:#fff600!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}.mb-schedule td.plan-realized{background:#b6e5bd!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}
    .schedule th,.schedule td{font-size:7px;padding:3px 2px;text-align:center}.schedule .left{text-align:left}
    @media print{html,body{background:#fff}.printpage{box-shadow:none;margin:0;width:100%;min-height:0}.print-actions{display:none}thead{display:table-header-group}tr{break-inside:avoid}}
    </style>`;
    const js='<script>window.addEventListener("load",()=>{const imgs=[...document.images];Promise.all(imgs.map(i=>i.complete?Promise.resolve():new Promise(r=>{i.onload=r;i.onerror=r}))).then(()=>{});});<\/script>';
    const doc=`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${bmE(title)}</title>${css}</head><body><div class="print-actions"><button onclick="window.print()">Imprimir / Guardar PDF</button><button onclick="window.close()">Cerrar vista</button></div>${html}${js}</body></html>`;
    return atlasSaveOfficialPdf(title,doc,'.printpage',landscape);
  }
  function bmPrintLogoSrc(){
    return BM_PRINT_LOGO||document.querySelector('.login-mobile-logo img')?.src||document.querySelector('header.topbar .brand .logo-wrap img')?.src||document.querySelector('.hero-brandmark img')?.src||'';
  }
  function bmOfficialHeader(title,page,total){
    const c=bmGetClient();
    const client=[c?.nombre||'Cliente',c?.direccion||'',c?.nit?'NIT / CC: '+c.nit:''].filter(Boolean).map(bmE).join('<br>');
    return `<table class="formtable printhead"><tr><td style="width:31%" class="logobox"><div class="mb-hv-issuer">ELABORADO POR<br><strong>MB EQUIPOS BIOMÉDICOS S.A.S.</strong></div><div class="mb-client">${client}</div></td><td style="width:43%" class="title">${title}</td><td style="width:26%;padding:0"><table style="width:100%;height:100%;border-collapse:collapse;font-size:9px"><tr><td style="border:0;border-bottom:1px solid #111">CÓD. GA-FO-011 V00</td></tr><tr><td style="border:0;border-bottom:1px solid #111">Vigencia: Ene2024 - Dic2028</td></tr><tr><td style="border:0">Página ${page} de ${total}</td></tr></table></td></tr></table>`;
  }
  const bmHeaderSection=(label)=>`<tr><th class="section" colspan="6">${label}</th></tr>`;
  const bmSafe=(v)=>bmE(v==null||String(v).trim()===''?'':v);
  const bmVal=(v)=>bmSafe(v)||'&nbsp;';
  function bmOfficialVida(eq,reports){
    const chk=(test)=>test?'X':'&nbsp;';
    const risk=String(eq.riesgo||'').toUpperCase().replace(/\s/g,'');
    const use=String(eq.usoMedico||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const tech=String(eq.tecnologia||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const aliment=String(eq.alimentacion||'').toLowerCase();
    const rows=(options,value)=>options.map(opt=>`<tr><td>${bmE(opt)}</td><td class="centre" style="width:12%">${chk(String(value||'').toLowerCase().includes(opt.toLowerCase()))}</td></tr>`).join('');
    const char=(v)=>String(v||'').trim();
    const type=(val)=>String(eq.tipoManual||eq.manuales||'').toLowerCase().includes(val.toLowerCase());
    const when=Number(eq.periodo)||0;
    const calibr=String(eq.calibracion||'').toLowerCase();
    const mcycle=(val,n)=>`<tr><td>${val}</td><td class="centre">${when===n?'X':''}</td><td>${val}</td><td class="centre">${calibr.includes(val.toLowerCase())?'X':''}</td></tr>`;
    const records=[...(eq.historialOriginal||[]).map(r=>({date:r.fecha||'',tipo:r.tipo||'',descripcion:r.descripcion||'',numero:'',firma:''})),...reports.map(r=>({date:r.fecha||'',tipo:r.tipoMantenimiento||r.tipo||'',descripcion:r.trabajo||r.actividadRealizada||r.trabajoRealizado||r.observaciones||r.diagnostico||'',numero:r.numero||'',firma:r.firmaTecnico||''}))];
    const photo=eq.foto?`<img src="${eq.foto}" alt="Foto del equipo">`:'Fotografía no registrada';
    const p1=`<section class="printpage portrait">${bmOfficialHeader('HOJA DE VIDA EQUIPO BIOMÉDICO',1,1+Math.max(1,Math.ceil(records.length/19)))}
    <table class="formtable"><tbody>${bmHeaderSection('DATOS BÁSICOS DEL EQUIPO')}
    <tr><td class="label">Nombre del equipo</td><td colspan="3" class="centre">${bmVal(eq.nombre)}</td><td rowspan="6" colspan="2" class="photo-cell">${photo}</td></tr>
    <tr><td class="label">Marca</td><td>${bmVal(eq.marca)}</td><td class="label">Modelo</td><td>${bmVal(eq.modelo)}</td></tr>
    <tr><td class="label">Serie</td><td>${bmVal(eq.serie||'N/A')}</td><td class="label">Manifiesto Importación</td><td>${bmVal(eq.manifiesto)}</td></tr>
    <tr><th colspan="4">Registro INVIMA</th></tr>
    <tr><td class="label">Registro Sanitario actual</td><td colspan="3">${bmVal(eq.invima)}</td></tr>
    <tr><td class="label">No Requiere Registro Sanitario / Permiso</td><td colspan="3">${bmVal(eq.noRequiere||eq.permisoComercializacion)}</td></tr>
    </tbody></table>
    ${eq.invimaAnterior?'<table class="formtable"><tr><td class="label">Registro sanitario anterior (histórico)</td><td>'+bmVal(eq.invimaAnterior)+'</td></tr></table>':''}
    ${[eq.producto,eq.fabricante,eq.referencia,eq.anioFabricacion].some(Boolean)?'<table class="formtable"><tr><td>Producto / familia</td><td>'+bmVal(eq.producto)+'</td><td>Fabricante</td><td>'+bmVal(eq.fabricante)+'</td></tr><tr><td>Referencia</td><td>'+bmVal(eq.referencia)+'</td><td>Año fabricación</td><td>'+bmVal(eq.anioFabricacion)+'</td></tr></table>':''}
    ${[eq.marcaTubo,eq.modeloTubo,eq.serieTubo,eq.modeloCabezal,eq.serieCabezal,eq.anioTubo,eq.kvTubo,eq.maTubo,eq.chasisModelo,eq.chasisSerie].some(Boolean)?'<table class="formtable"><tr><th colspan="4" class="section">DATOS DEL TUBO Y GENERADOR RX</th></tr><tr><td>Marca del tubo</td><td>'+bmVal(eq.marcaTubo)+'</td><td>Modelo del tubo</td><td>'+bmVal(eq.modeloTubo)+'</td></tr><tr><td>Serie del tubo</td><td>'+bmVal(eq.serieTubo)+'</td><td>Año tubo</td><td>'+bmVal(eq.anioTubo)+'</td></tr><tr><td>Modelo cabezal</td><td>'+bmVal(eq.modeloCabezal)+'</td><td>Serie cabezal</td><td>'+bmVal(eq.serieCabezal)+'</td></tr><tr><td>Voltaje tubo (kV)</td><td>'+bmVal(eq.kvTubo)+'</td><td>Corriente tubo (mA)</td><td>'+bmVal(eq.maTubo)+'</td></tr><tr><td>Modelo chasis</td><td>'+bmVal(eq.chasisModelo)+'</td><td>Serie chasis</td><td>'+bmVal(eq.chasisSerie)+'</td></tr></table>':''}
    <table class="formtable"><tr><th class="section">DESCRIPCIÓN DEL EQUIPO</th></tr><tr><td style="height:10mm;text-align:center">${bmVal(eq.descripcion)}</td></tr></table>
    <table class="formtable"><tr><th colspan="4" class="section">DATOS FABRICANTE - REPRESENTANTE</th></tr><tr><th>Representante</th><th>País</th><th>Teléfono</th><th>Correo electrónico</th></tr><tr><td class="centre">${bmVal(eq.representante)}</td><td class="centre">${bmVal(eq.pais)}</td><td class="centre">${bmVal(eq.telefonoRep)}</td><td class="centre">${bmVal(eq.correoRep)}</td></tr></table>
    <table class="formtable"><tr><th class="section" colspan="6">CLASIFICACIÓN EQUIPO BIOMÉDICO</th></tr><tr><th colspan="2">Nivel de Riesgo</th><th colspan="2">Uso Médico</th><th colspan="2">Tecnología Predominante</th></tr>
    ${[['I','Diagnóstico','Eléctrico - Electrónico'],['II A','Prevención','Mecánico'],['II B','Rehabilitación','Electromecánico'],['III','Tratamiento y Mantenimiento Vida','Neumático']].map(([a,b,d])=>`<tr><td>${a}</td><td class="centre">${risk===a.replace(/\s/g,'')?'X':''}</td><td>${b}</td><td class="centre">${use.includes(b.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase())?'X':''}</td><td>${d}</td><td class="centre">${tech.includes(d.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase())?'X':''}</td></tr>`).join('')}
    </table>
    <table class="formtable"><tr><th colspan="2">ESPECIFICACIONES TÉCNICAS</th><th colspan="2">ESPECIFICACIONES AMBIENTALES</th><th colspan="2">FUENTES DE ALIMENTACIÓN</th></tr>
    ${[['Voltaje Operación (V)',eq.voltaje,'Temp. Trabajo (°C)',eq.temperatura,'Agua'],['Corriente Operación (A)',eq.corriente,'Humedad Trabajo (%)',eq.humedad,'Aire'],['Potencia Consumida (VA)',eq.potencia,'Presión atmosf. (mmHg)',eq.presionAtmos,'Gases Medicinales'],['Frecuencia (Hz)',eq.frecuencia,'Peso Neto (Kg)',eq.peso,'Vapor'],['Presión (PSI)',eq.presion,'No Aplica','','Electricidad']].map(([a,b,c,d,e])=>`<tr><td>${a}</td><td>${bmVal(b)}</td><td>${c}</td><td>${bmVal(d)}</td><td>${e}</td><td class="centre">${aliment.includes(e.toLowerCase())?'X':''}</td></tr>`).join('')}
    </table>
    <table class="formtable"><tr><th colspan="2">MANUALES</th><th colspan="2">FRECUENCIA MANTENIMIENTO</th><th colspan="2">FRECUENCIA CALIBRACIÓN</th></tr>
    ${[['Usuario','Bimensual',2],['Instalación','Trimestral',3],['Mantenimiento','Cuatrimestral',4],['Guía Descarga online','Semestral',6],['Guía rápida de manejo','Anual',12],['No Aplica','No Aplica',0]].map(([a,b,n])=>`<tr><td>${a}</td><td class="centre">${type(a)?'X':''}</td><td>${b}</td><td class="centre">${n===when?'X':''}</td><td>${b}</td><td class="centre">${calibr.includes(b.toLowerCase())?'X':''}</td></tr>`).join('')}
    </table>
    ${eq.calibracion?'<table class="formtable"><tr><td>Calibración / control de calidad:</td><td>'+bmVal(eq.calibracion)+'</td></tr></table>':''}
    <table class="formtable"><tr><th class="section">ACCESORIOS</th></tr><tr><td style="height:13mm">${bmVal(eq.accesorios)}</td></tr></table>
    <table class="formtable"><tr><th class="section">RECOMENDACIONES FABRICANTE</th></tr><tr><td style="height:11mm;text-align:center">${bmVal(eq.recomendaciones)}</td></tr></table>
    ${eq.observaciones?`<div class="formfoot"><b>Observaciones:</b> ${bmSafe(eq.observaciones)}</div>`:''}
    </section>`;
    const maxrows=19;const total=1+Math.max(1,Math.ceil(records.length/maxrows));const histories=Array.from({length:total-1},(_,i)=>{const batch=records.slice(i*maxrows,(i+1)*maxrows);return [...batch,...Array(maxrows-batch.length).fill(null)];});
    const p2=histories.map((history,i)=>`<section class="printpage portrait hv-history">${bmOfficialHeader('HOJA DE VIDA EQUIPO BIOMÉDICO',i+2,total)}<table class="formtable historytable"><thead><tr><th colspan="5" class="section">DESCRIPCIÓN DE ACTIVIDADES</th></tr><tr><th style="width:13%">Fecha<br>dd/mm/aaaa</th><th style="width:16%">Tipo<br>Mantenimiento</th><th style="width:55%">Descripción actividad realizada</th><th style="width:16%" colspan="2">Firma</th></tr></thead><tbody>
    ${history.map(r=>`<tr><td class="centre">${r?bmVal(r.date):'&nbsp;'}</td><td class="centre">${r?bmVal(r.tipo):'&nbsp;'}</td><td>${r?bmVal(r.descripcion)+(r.numero?`<br><b>REPORTE: ${bmSafe(r.numero)}</b>`:''):'&nbsp;'}</td><td colspan="2" class="centre">${r&&r.firma?`<img style="max-width:26mm;max-height:10mm" src="${r.firma}">`:'&nbsp;'}</td></tr>`).join('')}
    </tbody></table></section>`).join('');
    bmOfficialPrint(atlasFileName('HOJA DE VIDA',eq.nombre,eq.marca),p1+p2,'');
  }
  function bmPrintInventoryExact(equipments,c){
    const year=String(new Date().getFullYear()),name=atlasFileName('INVENTARIO',c?.nombre||'CLIENTE',year);
    // One editable dataset powers both on-screen inventory and original-style print.
    const img=BM_PRINT_LOGO;
    equipments=bmOrderedEquipments(equipments);
    const originalHeader=[c?.nombre||'SPARZA INSTITUTE SAS',
      c?.direccion?'DIRECCIÓN: '+c.direccion:'',
      c?.telefono?'TEL: '+c.telefono:'',
      c?.nit?'NIT: '+c.nit:''].filter(Boolean).join('\n');
    const body=[];
    const groups=[];
    for(let i=0;i<equipments.length;){
      let end=i+1;
      const loc=bmCategoryForEquipment(equipments[i]);
      while(end<equipments.length && bmCategoryForEquipment(equipments[end])===loc)end++;
      groups[i]={span:end-i,loc};i=end;
    }
    equipments.forEach((x,i)=>{
      const group=groups[i];
      const cell=(v)=>`<td>${bmE(v??'')}</td>`;
      const cols=[x.nombre,x.marca,x.modelo,x.serie||'N/A',x.invima,x.riesgo];
      body.push(`<tr><td class="n">${i+1}</td>${group?`<td class="loc" rowspan="${group.span}">${bmE(group.loc)}</td>`:''}${cols.map(cell).join('')}</tr>`);
    });
    // Excel has separate colored bounds on the source sheet; print uses thin black grid.
    const markup=`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${bmE(name)}</title>
    <style>
    @page{size:A4 landscape;margin:6mm 5mm}
    *{box-sizing:border-box}html,body{margin:0;padding:0;font-family:Arial,Helvetica,sans-serif;color:#080808}
    body{background:#f0f0f0} .sheet{width:287mm;margin:12px auto;background:#fff;padding:0;box-shadow:0 1px 7px #0002}
    .head{height:12.5mm;border:1px solid #18592b;display:grid;grid-template-columns:32mm minmax(0,1fr) 32mm;align-items:center;text-align:center;font-weight:bold;font-size:10.3px;overflow:hidden}
    .head .logo-area{height:100%;display:flex;align-items:center;justify-content:flex-start;padding:0.6mm 1mm;min-width:0}
    .head img{display:block;max-width:100%;width:29mm;height:10.5mm;object-fit:contain;object-position:left center}
    .head .heading-title{line-height:1.15;min-width:0}
    .client{height:17.4mm;border:1px solid #18592b;border-top:0;white-space:pre-line;font-size:8.2px;font-weight:700;line-height:1.13;text-align:center;padding-top:1.2mm}
    .bar{background:#666;height:2.55mm;border:1px solid #111;border-bottom:0}
    table{border-collapse:collapse;width:100%;table-layout:fixed;border:1.3px solid #111;border-bottom:1.3px solid #111;font-size:7px}
    col.c1{width:3.35%}col.c2{width:12.55%}col.c3{width:14.7%}col.c4{width:14.65%}col.c5{width:14.6%}col.c6{width:14.65%}col.c7{width:14.55%}col.c8{width:10.95%}
    th{background:#eeeeee;font-size:7.3px;font-weight:800;height:4mm;text-align:center;border:0.75px solid #111;padding:0 .5mm}
    tbody tr{height:var(--bm-row-height,3.55mm);max-height:var(--bm-row-height,3.55mm);break-inside:avoid;page-break-inside:avoid}
    td{height:var(--bm-row-height,3.55mm);max-height:var(--bm-row-height,3.55mm);border:.6px solid #111;text-align:center;vertical-align:middle;padding:0 .3mm;overflow:hidden;white-space:nowrap;font-size:7.1px;line-height:1.03}
    td.loc{white-space:normal;overflow-wrap:anywhere;font-size:6.5px;line-height:1.18;padding:0 1mm}
    td.n{font-size:7.2px}
    .actions{max-width:287mm;margin:12px auto;display:flex;gap:10px}
    button{border:1px solid #0b5961;background:white;border-radius:5px;padding:10px 14px;cursor:pointer;font-weight:bold}
    @media print{body{background:white}.sheet{width:100%;margin:0;box-shadow:none}.actions{display:none}table{page-break-inside:avoid}}
    </style></head><body><div class="actions"><button onclick="window.print()">Imprimir / Guardar PDF</button><button onclick="window.close()">Cerrar</button></div>
    <main class="sheet" style="--bm-row-height:${equipments.length>42?Math.max(2.45,145/equipments.length).toFixed(2):3.55}mm"><div class="head"><div class="logo-area"><img src="${img}" alt="MB Equipos Biomédicos"></div><div class="heading-title">INVENTARIO DE EQUIPOS ODONTOLÓGICOS ${year}</div><div aria-hidden="true"></div></div>
    <div class="client">${bmE(originalHeader)}</div><div class="bar"></div><table><colgroup><col class="c1"><col class="c2"><col class="c3"><col class="c4"><col class="c5"><col class="c6"><col class="c7"><col class="c8"></colgroup>
    <thead><tr><th>No</th><th>UBICACION</th><th>NOMBRE DEL EQUIPO</th><th>MARCA</th><th>MODELO</th><th>SERIE</th><th>INVIMA</th><th>RIESGO</th></tr></thead><tbody>${body.join('')}</tbody></table></main></body></html>`;
    return atlasSaveOfficialPdf(name,markup,'.sheet','a4');
  }

  async function bmPrint(kind,id){
    const equipments=await bmEquipments(bmCurrentClient);const c=bmGetClient();const logo=bmPrintLogoSrc();
    const title=(t)=>`<div class="inventorytitle">${logo?`<img class="title-logo" src="${logo}" alt="MB">`:''}<span class="title-text">${t}</span></div><div class="inventoryclient">${bmE(c?.nombre||'Cliente')}<br>Dirección: ${bmE(c?.direccion||'')} · Tel: ${bmE(c?.telefono||'')} · NIT / CC: ${bmE(c?.nit||'')}</div>`;
    if(kind==='inventario'){
      bmPrintInventoryExact(equipments,c);return;
      const rows=equipments.map((x,i)=>`<tr><td class="centre">${i+1}</td><td>${bmVal(x.ubicacion)}</td><td>${bmVal(x.nombre)}</td><td>${bmVal(x.marca)}</td><td>${bmVal(x.modelo)}</td><td>${bmVal(x.serie||'N/A')}</td><td>${bmVal(x.invima)}</td><td class="centre">${bmVal(x.riesgo)}</td></tr>`).join('');
      const widths=['5%','17%','21%','10%','14%','14%','14%','5%'];
      const labels=['No','UBICACIÓN','NOMBRE DEL EQUIPO','MARCA','MODELO','SERIE','INVIMA','RIESGO'];
      const content=`<section class="printpage landscape inventory-page">${title('INVENTARIO DE EQUIPOS ODONTOLÓGICOS 2026')}<table class="formtable inventorytable"><colgroup>${widths.map(w=>`<col style="width:${w}">`).join('')}</colgroup><thead><tr>${labels.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></section>`;
      bmOfficialPrint('Inventario de equipos',content,'a4');return;
    }
    if(kind==='cronograma'){
      toast('El cronograma original está en la pestaña 2026 del Excel de inventario.');return;
      const months=['ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO','JULIO','AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE'];
      const head=`<tr><th rowspan="2">No</th><th rowspan="2">NOMBRE DEL EQUIPO</th><th rowspan="2">MARCA</th><th rowspan="2">MODELO</th><th rowspan="2">SERIE</th><th rowspan="2">INVIMA</th><th rowspan="2">RIESGO</th><th rowspan="2">PERIODICIDAD</th>${months.map(m=>`<th colspan="2">${m}</th>`).join('')}</tr><tr>${months.map(()=>'<th>PREVENTIVO</th><th>CORRECTIVO</th>').join('')}</tr>`;
      const rows=equipments.map((x,i)=>`<tr><td>${i+1}</td><td class="left">${bmVal(x.nombre)}</td><td class="left">${bmVal(x.marca)}</td><td>${bmVal(x.modelo)}</td><td>${bmVal(x.serie||'N/A')}</td><td>${bmVal(x.invima)}</td><td>${bmVal(x.riesgo)}</td><td>${x.periodo?bmSafe(x.periodo)+' MESES':''}</td>${months.map(()=>'<td>&nbsp;</td><td>&nbsp;</td>').join('')}</tr>`).join('');
      const content=`<section class="printpage landscape">${title('CRONOGRAMA DE MANTENIMIENTO PREVENTIVO 2026')}<table class="formtable schedule"><thead>${head}</thead><tbody>${rows}</tbody></table><div class="formfoot">Las casillas mensuales se dejan en blanco cuando no existe una programación o ejecución confirmada en BIO-MIND.</div></section>`;
      bmOfficialPrint('Cronograma 2026',content,'a3');return;
    }
    const eq=equipments.find(x=>x.id===id||x.id===bmSelectedEquipment);if(!eq)return;
    // Generación ERP: siempre toma la ficha VIGENTE registrada dentro de BIO-MIND.
    // El archivo original adjuntado sigue disponible en su botón independiente.
    const history=bmEquipmentReports(eq);
    bmOfficialVida(eq,history);
  }
  document.getElementById('bmFicha').addEventListener('click',async ev=>{const btn=ev.target.closest('button');if(!btn)return;
    if(isTech()&&(btn.dataset.bmDelete||btn.dataset.bmEdit||['upload-original-client','upload-original-equipment','import-original-values','new-equipment'].includes(btn.dataset.bmAction)))return;
    if(btn.dataset.bmAction==='upload-original-client'||btn.dataset.bmAction==='upload-original-equipment'){
      const eid=btn.dataset.bmAction==='upload-original-equipment'?btn.dataset.eqid:null;
      const inp=document.createElement('input');inp.type='file';inp.accept='.pdf,.xlsx,.xls';
      inp.onchange=async()=>{await bmStoreOriginal(inp.files?.[0],eid);};inp.click();return;
    }
    if(btn.dataset.bmAction==='open-original-client'||btn.dataset.bmAction==='open-original-equipment'){
      await bmOpenOriginal(btn.dataset.bmAction==='open-original-equipment'?btn.dataset.eqid:null);return;
    }
    if(btn.dataset.bmAction==='import-original-values'){
      if(!(bmGetClient()?.nombre||'').toUpperCase().includes('SPARZA')){toast('La importación técnica de ejemplo corresponde solo a Sparza');return;}
      const total=await bmImportTechnicalSheets(bmCurrentClient);
      toast(total<0?'Error al guardar fichas':total+' fichas técnicas originales incorporadas');
      await bmRenderFicha();return;
    }
    if(btn.dataset.bmDelete){await bmRemoveEquipment(btn.dataset.bmDelete);return;}
    if(btn.dataset.bmEquipmentTab){bmEquipmentTab=btn.dataset.bmEquipmentTab;await bmShowEquipment(bmSelectedEquipment);return;}
    if(btn.dataset.bmOpenReport){await openDetalle(btn.dataset.bmOpenReport);return;}
    if(btn.dataset.bmAction==='equipment-planning'){bmTab='cronograma';await bmRenderFicha();return;}
    if(btn.dataset.bmAction==='new-service-equipment'){
      const eq=(await bmEquipments(bmCurrentClient)).find(x=>x.id===btn.dataset.eqid);
      if(!eq)return;
      state.selectedClientId=bmCurrentClient;
      bmCloseClient();
      document.querySelector('.side-nav [data-view="nuevo"]')?.click();
      renderClientPicker();
      const pick=document.getElementById('bmPickEquipment');
      if(pick){pick.value=eq.id;pick.dispatchEvent(new Event('change',{bubbles:true}));}
      for(const [name,value] of [['f_nombreEquipo',eq.nombre],['f_marca',eq.marca],['f_modelo',eq.modelo],['f_serie',eq.serie]]){
        const field=document.getElementById(name);if(field&&value)field.value=value;
      }
      bmRefreshChecklist();
      document.getElementById('f_nombreEquipo')?.scrollIntoView({behavior:'smooth',block:'center'});
      return;
    }
    if(btn.dataset.bmAction==='back')bmCloseClient();
    if(btn.dataset.bmTab||btn.dataset.bmGoto){bmTab=btn.dataset.bmTab||btn.dataset.bmGoto;await bmRenderFicha();}
    if(btn.dataset.bmEquipment){bmEquipmentTab='historial';await bmShowEquipment(btn.dataset.bmEquipment);}
    if(btn.dataset.bmEdit)await bmEditEquipment(btn.dataset.bmEdit);
    if(btn.dataset.bmAction==='new-equipment')await bmEditEquipment(null);
    if(btn.dataset.bmAction==='equip-list')await bmRenderFicha();
    if(btn.dataset.bmPrint)await bmPrint(btn.dataset.bmPrint,btn.dataset.eqid);
    if(btn.dataset.bmAction==='new-service'){state.selectedClientId=bmCurrentClient;renderClientPicker();bmCloseClient();document.querySelector('.side-nav [data-view="nuevo"]')?.click();}
  });
  document.getElementById('bmImportSparza').addEventListener('click',async()=>{if(!managers())return;
    const existing=state.clients.find(c=>(c.nombre||'').toUpperCase().includes('SPARZA INSTITUTE'));
    let c=existing;
    if(!existing){c={id:uid(),nombre:'SPARZA INSTITUTE SAS',nit:'901261010-1',telefono:'3133963987',direccion:'CARRERA 9 # 113-52, TORRES UNIDAS II, OFICINA 1205',ciudad:'Bogotá',contacto:''};const ok=await storeSet('client:'+c.id,c);if(!ok){toast('No fue posible guardar el cliente');return;}state.clients.push(c);state.clients.sort((a,b)=>a.nombre.localeCompare(b.nombre));}
    const old=await bmEquipments(c.id);const seen=new Set(old.map(x=>x.codigo));const toAdd=SPARZA_EQUIPOS.filter(x=>!seen.has(x.codigo));
    if(toAdd.length && !confirm(`Importar ${toAdd.length} equipos del inventario 2026 de Sparza? Los existentes no se eliminarán. La hoja de vida técnica y las fechas se completan después.`))return;
    if(toAdd.length){const ok=await bmSaveEquipments(c.id,[...old,...toAdd]);if(!ok){toast('No se pudieron guardar equipos');return;}}
    await bmImportTechnicalSheets(c.id);
    renderClientesList();await bmOpenClient(c.id);bmTab='inventario';await bmRenderFicha();toast(toAdd.length?`${toAdd.length} equipos importados`:'Inventario Sparza ya estaba cargado');
  });

  document.getElementById('bmFicha').addEventListener('click',async ev=>{
    const b=ev.target.closest('[data-erp-action]');if(!b)return;
    ev.preventDefault();ev.stopPropagation();
    const action=b.dataset.erpAction;
    if(isTech()&&['new-sheet','save-model'].includes(action))return;
    if(action==='new-sheet')await bmCreateSheet();
    if(action==='go-inventory'){bmTab='inventario';await bmRenderFicha();}
    if(action==='print-schedule')await bmPrintERPSchedule();
    if(action==='save-model'){
      const all=await bmEquipments(bmCurrentClient),eq=all.find(x=>x.id===b.dataset.eqid);
      if(eq)bmCatalogSaveModel(eq);
    }
  },true);

  // ---------- Preventivos por lote (borradores, ejecución individual y PDF consolidado) ----------
  const lotClock=(now=new Date())=>({day:[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-'),time:now.toTimeString().slice(0,5),stamp:now.getTime()});
  function lotNext(eq,year,month){
    const n=Number(eq.periodo);
    if(!Number.isInteger(n)||n<1||n>120)return null;
    const i=Number(month)-1+n;
    return {year:String(Number(year)+Math.floor(i/12)),month:i%12+1};
  }
  function lotDue(eq,year,month){
    const direct=eq.programacion?.[year]?.[month+'-P'];
    if(direct)return direct==='P'||direct==='X';
    if(eq.planManual?.[year])return false;
    const n=Number(eq.periodo);
    if(!Number.isInteger(n)||n<1||n>120)return false;
    const idx=Number(year)*12+Number(month)-1-n;
    return ['R','P'].includes(eq.programacion?.[Math.floor(idx/12)]?.[idx%12+1+'-P']);
  }
  function lotMark(eq,year,month){
    eq.programacion??={};eq.programacion[year]??={};
    eq.programacion[year][month+'-P']='R';
    const next=lotNext(eq,year,month);
    if(next&&!eq.planManual?.[next.year]){
      const plan=eq.programacion[next.year]??={};
      plan[next.month+'-P']??='P';
    }
  }
  function lotSummary(eq){
    const next=lotNext(eq,bmBatch.year,bmBatch.month);
    return bmBatchMonths[bmBatch.month-1]+' '+bmBatch.year+(next&&!eq.planManual?.[next.year]?' · Cada '+Number(eq.periodo)+' meses · Próximo ciclo '+bmBatchMonths[next.month-1]+' '+next.year:' · Según cronograma');
  }
  let lotFocus=false,lotBusy=false;
  function lotView(open){
    lotFocus=open;
    bmBatchUi.classList.toggle('lotFocus',open);
    bmBatchUi.querySelector('.bm-batch-body').scrollTop=0;
    bmBatchUi.querySelector('#lotReturn').hidden=!open;
    bmBatchUi.querySelector('.bm-batch-head h2').textContent=open?'Equipo '+(bmBatch.entries.findIndex(x=>x.equipmentId===bmBatchSelected)+1)+' de '+bmBatch.entries.length:'Preventivos por lote';
  }
  async function lotChoose(id){
    if(lotBusy)return;
    if(await bmBatchSyncEditor()===false)return toast('No se pudo guardar el borrador');
    bmBatchSelected=id;lotFocus=true;bmBatchRender();
  }
  function confirmMB(text){
    return new Promise(resolve=>{
      const dialog=document.createElement('dialog');
      dialog.style.cssText='width:min(92vw,430px);margin:auto;padding:22px;border:0;border-radius:14px;color:#123950';
      dialog.innerHTML='<p style="margin:0 0 20px;line-height:1.5"></p><form method="dialog" style="display:flex;gap:10px;flex-wrap:wrap"><button value="no" class="btn btn-secondary">Cancelar</button><button value="yes" class="btn btn-primary">Confirmar</button></form>';
      dialog.querySelector('p').textContent=text;
      dialog.onclose=()=>{resolve(dialog.returnValue==='yes');dialog.remove()};
      document.body.append(dialog);dialog.showModal()
    })
  }
  function lotSignature(entries,role){
    const batch=bmBatch,host=bmBatchUi;
    const sel=new Set([...host.querySelectorAll('.lotPick:checked')].map(x=>x.value));
    const reports=entries.filter(d=>sel.has(d.equipmentId)&&d.status==='realizado').map(d=>state.reports.find(r=>r.id===d.reportId&&r.batchId===batch.id&&r.clienteId===batch.clientId)).filter(r=>r&&!r[role]);
    if(!reports.length)return toast('Selecciona reportes realizados sin esta firma');
    const dialog=document.createElement('dialog');
    dialog.className='lotDialog';
    const who=role==='firmaTecnico'?'del técnico':'del cliente';
    dialog.innerHTML='<h3>Firma '+who+' · '+reports.length+' reportes</h3><p>Solo se firmarán los siguientes servicios realizados. Se conservan las firmas existentes.</p><div class="lotReview"></div><canvas width="720" height="260" aria-label="Firma '+who+'"></canvas><p role="status"></p><button type="button">Limpiar</button> <button type="button">Cancelar</button> <button type="button">Firmar '+reports.length+' reportes</button>';
    document.body.append(dialog);
    const review=dialog.querySelector('.lotReview');
    for(const r of reports){
      const line=document.createElement('details'),head=document.createElement('summary'),body=document.createElement('p');
      head.textContent=[r.numero,r.nombreEquipo,r.serie,r.tecnico,r.fecha].join(' · ');
      body.textContent=[r.trabajo,r.observaciones,...(r.checklistMB?.checks||[]).map(c=>c.text+' — '+c.result)].join('\n');
      line.append(head,body);review.append(line);
    }
    const canvas=dialog.querySelector('canvas'),ctx=canvas.getContext('2d'),[clear,cancel,apply]=dialog.querySelectorAll('button'),msg=dialog.querySelector('[role=status]');
    ctx.strokeStyle='#102639';ctx.lineWidth=4;ctx.lineCap='round';
    let pointer=null,ink=false;
    function pt(e){const rect=canvas.getBoundingClientRect();return [(e.clientX-rect.left)*720/rect.width,(e.clientY-rect.top)*260/rect.height];}
    canvas.onpointerdown=e=>{if(pointer!==null)return;pointer=e.pointerId;canvas.setPointerCapture(pointer);ctx.beginPath();ctx.moveTo(...pt(e));};
    canvas.onpointermove=e=>{if(pointer===e.pointerId){ctx.lineTo(...pt(e));ctx.stroke();ink=true;}};
    canvas.onlostpointercapture=()=>pointer=null;
    clear.onclick=()=>{ctx.clearRect(0,0,720,260);ink=false;};
    cancel.onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();
    apply.onclick=async()=>{
      if(!ink){msg.textContent='Firma en el recuadro antes de continuar.';return;}
      if(!await confirmMB('¿Autorizas aplicar tu firma a los '+reports.length+' reportes indicados?'))return;
      apply.disabled=cancel.disabled=clear.disabled=true;dialog.oncancel=e=>e.preventDefault();
      const png=canvas.toDataURL(),at=Date.now();let saved=0;
      try{
        for(const r of reports){
          const original=await storeGet('report:'+r.id);
          if(!original||original[role]||JSON.stringify(original)!==JSON.stringify(r))continue;
          const change={...r,[role]:png,[role+'Fecha']:at};
          if(!await storeSet('report:'+r.id,change))break;
          Object.assign(r,change);saved++;
        }
      }finally{
        dialog.close();renderReportesList();bmBatchRender();
        const note='Firmados '+saved+' de '+reports.length;
        if(saved!==reports.length)alert(note+'. Revisa almacenamiento y cambios antes de reintentar.');else toast(note);
      }
    };
    dialog.showModal();
  }
  const bmBatchMonths=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  let bmBatch=null,bmBatchSelected='',bmBatchUi=null,bmBatchSourceEquipments=[];
  const bmBatchKey=(cid,year,month)=>`preventivos-lote:${cid}:${year}:${month}`;
  function bmBatchEqTemplate(eq){
    const type=bmCanonicalEquipmentType(eq.nombre||'');
    return BM_CHECKLIST_TEMPLATES.find(t=>bmCanonicalEquipmentType(t.equipment)===type)||null;
  }
  function bmBatchDraft(eq){const t=bmBatchEqTemplate(eq);return {
    equipmentId:eq.id,template:t?.sheet||'',checks:(t?.checks||[]).map(x=>({...x,result:''})),
    measurements:(t?.measurements||[]).map(label=>({label,value:''})),
    date:'',technician:atlasActor()?.name||'',observations:'',work:'',photoKeys:[],status:'pendiente',reportId:'',reportNumber:''
  };}
  function bmBatchReTemplate(d,template){
    const t=BM_CHECKLIST_TEMPLATES.find(x=>x.sheet===template);
    d.template=t?.sheet||'';d.checks=(t?.checks||[]).map(x=>({...x,result:''}));
    d.measurements=(t?.measurements||[]).map(label=>({label,value:''}));
    d.status='pendiente';return d;
  }
  async function bmBatchOpen(){
    if(bmBatchUi)return;lotFocus=false;bmBatch=null;
    if(!bmCurrentClient){toast('Abre primero un cliente');return;}
    bmBatchSourceEquipments=await bmEquipments(bmCurrentClient);
    if(!bmBatchSourceEquipments.length){toast('Este cliente no tiene equipos');return;}
    bmBatchUi=document.createElement('div');bmBatchUi.className='bm-batch-backdrop';
    bmBatchUi.innerHTML=`<div class="bm-batch-modal" role="dialog" aria-modal="true" aria-label="Preventivos por lote"><div class="bm-batch-head"><button type="button" hidden id="lotReturn">‹ Lote</button><div><h2>Preventivos por lote</h2><small>${bmE(bmGetClient()?.nombre||'Cliente')} · Formularios MB GT-FO-008 V00</small></div><button type="button" data-batch-close="1">✕ Cerrar</button></div><div class="bm-batch-body"><div class="bm-batch-controls"><label>Año<input id="batchYear" type="number" value="${new Date().getFullYear()}" min="2020" max="2100"></label><label>Mes<select id="batchMonth">${bmBatchMonths.map((m,i)=>`<option value="${i+1}" ${i===new Date().getMonth()?'selected':''}>${m}</option>`).join('')}</select></label><label>Equipos<select id="batchMode"><option value="all">Todos los equipos</option><option value="scheduled" selected>Según cronograma</option><option value="manual">Selección manual</option></select></label><button type="button" id="batchPrepare">Preparar formularios</button><button type="button" class="secondary" id="batchResume">Abrir lote guardado</button></div><div id="batchManual" hidden><div class="bm-batch-toolbar"><button type="button" class="secondary" id="batchSelectAll">Seleccionar todos</button><button type="button" class="secondary" id="batchSelectNone">Deseleccionar</button></div><div class="bm-batch-list" id="batchManualList"></div></div><div class="bm-batch-hint" id="batchHint">Selecciona el mes y qué equipos deseas revisar. Preparar formularios no marca mantenimientos como realizados.</div><div id="batchContent"></div></div></div>`;
    document.body.appendChild(bmBatchUi);
    const m=bmBatchUi;
    m.querySelector('[data-batch-close]').onclick=async()=>{if(lotBusy||await bmBatchSyncEditor()===false)return toast('Espera al guardado o revisa el almacenamiento');m.remove();bmBatchUi=null;if(bmBatch&&bmTab==='cronograma')await bmRenderERPPlanning(bmBatch.year);};
    m.querySelector('#lotReturn').onclick=async()=>{if(lotBusy||await bmBatchSyncEditor()===false)return;lotFocus=false;bmBatchRender();};

    m.querySelector('#batchMode').onchange=()=>{m.querySelector('#batchManual').hidden=m.querySelector('#batchMode').value!=='manual';bmBatchRenderManual();};
    m.querySelector('#batchSelectAll').onclick=()=>m.querySelectorAll('.batch-choice').forEach(x=>x.checked=true);
    m.querySelector('#batchSelectNone').onclick=()=>m.querySelectorAll('.batch-choice').forEach(x=>x.checked=false);
    m.querySelector('#batchYear').value=document.getElementById('bmScheduleYear')?.value||new Date().getFullYear();
    const chosen=new Set([...document.querySelectorAll('.bm-asset-choice:checked')].map(x=>x.value));
    const nextMonth=()=>{const year=m.querySelector('#batchYear').value;const pool=bmBatchSourceEquipments.filter(e=>!chosen.size||chosen.has(e.id));const months=bmBatchMonths.map((_,i)=>i+1).filter(n=>pool.some(eq=>lotDue(eq,year,n)));const today=new Date();m.querySelector('#batchMonth').value=String(months.find(n=>Number(year)!==today.getFullYear()||n>=today.getMonth()+1)||months[0]||today.getMonth()+1);};
    nextMonth();m.querySelector('#batchYear').onchange=nextMonth;
    if(chosen.size){m.querySelector('#batchMode').value='manual';m.querySelector('#batchManual').hidden=false;}
    m.querySelector('#batchPrepare').onclick=bmBatchPrepare;
    m.querySelector('#batchResume').onclick=bmBatchResume;
    bmBatchRenderManual();m.querySelectorAll('.batch-choice').forEach(x=>x.checked=chosen.has(x.value));
  }
  function bmBatchRenderManual(){
    if(!bmBatchUi)return;
    bmBatchUi.querySelector('#batchManualList').innerHTML=bmBatchSourceEquipments.map(e=>`<label><input type="checkbox" class="batch-choice" value="${bmE(e.id)}"><strong>${bmE(e.nombre)}</strong> · ${bmE(e.marca)} ${bmE(e.modelo)} · ${bmE(e.serie||'N/A')}</label>`).join('');
  }
  async function bmBatchResume(){
    const year=String(bmBatchUi.querySelector('#batchYear').value),month=Number(bmBatchUi.querySelector('#batchMonth').value);
    const stored=await storeGet(bmBatchKey(bmCurrentClient,year,month));
    if(!stored){toast('No hay un lote guardado para ese mes');return;}
    bmBatch=stored;bmBatchSelected=bmBatch.entries?.[0]?.equipmentId||'';bmBatchRender();
  }
  async function bmBatchPrepare(){
    const m=bmBatchUi,year=String(m.querySelector('#batchYear').value),month=Number(m.querySelector('#batchMonth').value),mode=m.querySelector('#batchMode').value;
    if(!/^20\d{2}$/.test(year)||month<1||month>12){toast('Comprueba el año y mes');return;}
    const selected=mode==='all'?bmBatchSourceEquipments:mode==='scheduled'?bmBatchSourceEquipments.filter(eq=>lotDue(eq,year,month)):bmBatchSourceEquipments.filter(eq=>[...m.querySelectorAll('.batch-choice:checked')].some(x=>x.value===eq.id));
    if(!selected.length){toast(mode==='scheduled'?'No hay preventivos programados en el mes seleccionado':'Selecciona al menos un equipo');return;}
    if(selected.some(eq=>eq.programacion?.[year]?.[month+'-P']==='R')&&!await confirmMB('Hay equipos ya realizados este mes. ¿Preparar otra visita?'))return;
    if(selected.some(eq=>!lotDue(eq,year,month))&&!await confirmMB('Hay equipos fuera de programación. ¿Usar el mes elegido como referencia del ciclo para estos equipos?'))return;
    const key=bmBatchKey(bmCurrentClient,year,month),existing=await storeGet(key);
    if(existing?.entries?.length){
      if(!await confirmMB(`Ya existe un lote de ${existing.entries.length} equipos para ${bmBatchMonths[month-1]} ${year}. ¿Reemplazarlo? Los resultados no registrados como reportes se perderán.`))return;
      const completed=existing.entries.filter(x=>x.status==='realizado');
      if(completed.length){toast('El lote contiene mantenimientos realizados. Abre el lote guardado para conservarlos.');return;}
    }
    bmBatch={id:uid(),clientId:bmCurrentClient,year,month,mode,entries:selected.map(bmBatchDraft),createdAt:Date.now()};
    if(!await bmBatchSave()){toast('No se pudo guardar el lote; revisa el almacenamiento');return;}
    bmBatchSelected=bmBatch.entries[0].equipmentId;bmBatchRender();
  }
  let lotQueue=Promise.resolve();
  function bmBatchSave(){
    if(!bmBatch)return false;
    const copy=JSON.parse(JSON.stringify(bmBatch));
    return lotQueue=lotQueue.catch(()=>false).then(()=>storeSet(bmBatchKey(copy.clientId,copy.year,copy.month),copy)).catch(()=>false);
  }
  function bmBatchStatus(d){return d.status==='realizado'?'✓ Realizado':d.checks?.length&&d.checks.every(x=>x.result)?'● Revisado':'○ Pendiente';}
  function bmBatchRender(){
    if(!bmBatchUi||!bmBatch)return;
    const entries=bmBatch.entries.filter(x=>bmBatchSourceEquipments.some(e=>e.id===x.equipmentId));
    bmBatch.entries=entries;
    const completed=entries.filter(x=>x.status==='realizado').length;
    bmBatchUi.querySelector('#batchHint').textContent=`Lote de ${bmBatchMonths[bmBatch.month-1]} de ${bmBatch.year} · ${entries.length} equipos · ${completed} realizados. Los formularios son independientes.`;
    const content=bmBatchUi.querySelector('#batchContent');
    content.innerHTML=`<div class="bm-batch-toolbar"><label><input id="lotAll" type="checkbox"> Todo el lote</label><b id="lotCount"></b><button type="button" id="signTech">Firma técnico</button><button type="button" id="signClient">Firma cliente</button><button type="button" id="batchPrintAll">Imprimir selección (incluye borradores)</button><button type="button" id="batchPrintDone" class="secondary">PDF de realizados seleccionados (${completed})</button><span style="color:#536f79;font-size:12px">Cada reporte tiene su propio checklist</span></div><div class="bm-batch-layout"><div class="bm-batch-side">${entries.map(d=>{const eq=bmBatchSourceEquipments.find(e=>e.id===d.equipmentId),r=state.reports.find(x=>x.id===d.reportId);return `<div class="lotRow"><input class="lotPick" type="checkbox" aria-label="Seleccionar ${bmE(eq.nombre)} ${bmE(eq.serie)}" value="${bmE(d.equipmentId)}" ${d.picked!==false?'checked':''}><button class="bm-batch-item ${bmBatchSelected===d.equipmentId?'active':''}" data-batch-choose="${bmE(d.equipmentId)}"><strong>${bmE(eq?.nombre||'Equipo')}</strong><small>${bmE(eq?.serie||'N/A')} · ${bmBatchStatus(d)} ${r?.firmaTecnico?' · Firma técnica ✓':''}${r?.firmaCliente?' · Firma cliente ✓':''}</small><small>${lotSummary(eq)}</small></button></div>`;}).join('')}</div><div class="bm-batch-editor" id="batchEditor"></div></div>`;
    const all=content.querySelector('#lotAll'),picks=[...content.querySelectorAll('.lotPick')];
    const count=()=>{const n=picks.filter(x=>x.checked).length;all.checked=n===entries.length&&n>0;all.indeterminate=n>0&&n<entries.length;content.querySelector('#lotCount').textContent=n+' de '+entries.length+' seleccionados';content.querySelector('#batchPrintDone').textContent='PDF realizados ('+entries.filter((d,i)=>picks[i].checked&&d.status==='realizado').length+')';};
    const change=()=>{picks.forEach((x,i)=>entries[i].picked=x.checked);count();bmBatchSave();};
    all.onchange=()=>{picks.forEach(x=>x.checked=all.checked);change();};picks.forEach(x=>x.onchange=change);count();
    content.querySelector('#signTech').onclick=()=>lotSignature(entries,'firmaTecnico');
    content.querySelector('#signClient').onclick=()=>lotSignature(entries,'firmaCliente');
    content.querySelectorAll('[data-batch-choose]').forEach(b=>b.onclick=()=>lotChoose(b.dataset.batchChoose));
    content.querySelector('#batchPrintAll').onclick=async()=>{await bmBatchSyncEditor();await bmBatchPrint(false);};
    content.querySelector('#batchPrintDone').onclick=async()=>{await bmBatchSyncEditor();await bmBatchPrint(true);};
    lotView(lotFocus);if(lotFocus)bmBatchRenderEditor();
    else if(bmBatchSelected)content.querySelector('.bm-batch-item.active')?.scrollIntoView({block:'nearest'});
  }
  function bmBatchRenderEditor(){
    const d=bmBatch.entries.find(x=>x.equipmentId===bmBatchSelected),eq=bmBatchSourceEquipments.find(x=>x.id===bmBatchSelected),box=bmBatchUi?.querySelector('#batchEditor');
    if(!box)return;if(!d||!eq){box.innerHTML='Selecciona un equipo';return;}
    const locked=d.status==='realizado';
    const expectedTemplate=bmBatchEqTemplate(eq);
    if(!locked&&expectedTemplate&&d.template==='R16.6 · '+expectedTemplate.equipment&&expectedTemplate.sheet!==d.template&&d.checks.every(x=>x.section==='CONTROL DOCUMENTAL'&&!x.result))bmBatchReTemplate(d,expectedTemplate.sheet);
    const choices=BM_CHECKLIST_TEMPLATES.filter(t=>(t.checks?.length||t.observationsOnly)&&(!t.draftReference||t.sheet===d.template)).map(t=>`<option value="${bmE(t.sheet)}" ${d.template===t.sheet?'selected':''}>${bmE(t.equipment)}${t.draftReference?' · Pendiente':''}</option>`).join('');
    box.innerHTML=`<h3 style="margin:0 0 8px">${bmE(eq.nombre)} · ${bmE(eq.modelo)}</h3><p style="font-size:12px;color:#597782">Serie ${bmE(eq.serie||'N/A')} · INVIMA ${bmE(eq.invima||'No registrado')} · ${bmBatchStatus(d)}</p>${locked?`<p class="bm-batch-hint">Reporte guardado: ${bmE(d.reportNumber)}. Los datos del servicio ya están archivados; para correcciones, utiliza el módulo de Reportes.</p>`:''}<p>${lotSummary(eq)}</p><div class="bm-batch-toolbar"><button type="button" id="lotStart" ${locked||d.startedAt?'disabled':''}>${d.startedAt?'Iniciado · '+bmE(d.startTime):'Iniciar mantenimiento'}</button><button type="button" id="lotNext">Siguiente equipo ›</button></div><div class="bm-batch-fields"><label>Fecha real de inspección<input id="batchDate" type="date" value="${bmE(d.date)}" ${locked?'disabled':''}></label><label>Entrada<input id="batchStartTime" type="time" value="${bmE(d.startTime||'')}" ${locked?'disabled':''}></label><label>Salida automática ${bmE(d.endDate||"")}<input id="batchEndTime" readonly type="time" value="${bmE(d.endTime||'')}" ${locked?'disabled':''}></label><label>Técnico responsable<input id="batchTech" value="${bmE(d.technician)}" placeholder="Nombre del técnico" ${locked?'disabled':''}></label><label>Plantilla checklist<select id="batchTemplate" ${locked?'disabled':''}><option value="">Seleccionar plantilla</option>${choices}</select></label></div><div class="bm-batch-panel-heading">Lista de chequeo MB · GT-FO-008 V00</div>${d.checks.length&&!locked?`<div class="bm-passall-toolbar"><button type="button" class="bm-passall-btn" id="batchMarkAllPassed">✓ Pasó a todo</button><span class="bm-passall-note">Revisa y corrige las excepciones antes de registrar el preventivo.</span></div>`:''}${d.checks.length?`<table class="bm-batch-check-table"><thead><tr><th>Actividad original</th><th>Resultado</th></tr></thead><tbody>${d.checks.map((x,i)=>`<tr><td>${bmE(x.section?x.section+' · ':'')}${bmE(x.text)}</td><td><select class="batch-result" data-index="${i}" ${locked?'disabled':''}><option value="">Sin evaluar</option>${['PASÓ','FALLÓ','N/A'].map(v=>`<option ${x.result===v?'selected':''} value="${v}">${v}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table>`:'<p class="bm-batch-error">Este equipo necesita una plantilla MB con actividades; no se inventan verificaciones.</p>'}${d.measurements.length?`<div class="bm-batch-panel-heading">Mediciones</div>${d.measurements.map((x,i)=>`<label style="margin-bottom:6px">${bmE(x.label)}<input class="batch-measure" data-index="${i}" value="${bmE(x.value)}" ${locked?'disabled':''}></label>`).join('')}`:''}<label style="margin:9px 0">Trabajo realizado<textarea id="batchWork" rows="2" ${locked?'disabled':''}>${bmE(d.work)}</textarea></label><label style="margin:9px 0">Repuestos o materiales utilizados (opcional)<input id="batchSpareNote" value="${bmE(d.spareNote||'')}" ${locked?'disabled':''}></label><label style="margin:9px 0">Observaciones (opcional)<textarea id="batchObs" rows="2" ${locked?'disabled':''}>${bmE(d.observations)}</textarea></label><div class="bm-batch-panel-heading">Fotografías del equipo (máximo 6, distribución compacta)</div><input type="file" accept="image/*" multiple id="batchPhotos" ${locked?'disabled':''}><div id="batchPhotoList" class="bm-batch-photos"></div><div class="bm-batch-toolbar"><button type="button" id="batchSaveDraft" ${locked?'disabled':''}>Guardar borrador</button><button type="button" id="batchMarkDone" ${locked?'disabled':''}>Finalizar y guardar</button></div><p class="bm-batch-error" id="batchError"></p>`;
    attachWriting();
    box.querySelector('#batchMarkAllPassed')?.addEventListener('click',async()=>{
      const selects=[...box.querySelectorAll('.batch-result')];
      if(!selects.length)return;
      const exceptions=selects.filter(x=>x.value==='FALLÓ'||x.value==='N/A');
      if(exceptions.length&&!await confirmMB(`Hay ${exceptions.length} actividades marcadas como FALLÓ o N/A. ¿Cambiar también esas respuestas a PASÓ?`))return;
      selects.forEach(x=>x.value='PASÓ');
      await bmBatchSyncEditor();
      toast(`${selects.length} actividades marcadas como PASÓ. Revisa los resultados antes de guardar.`);
    });
    box.querySelector('#batchTemplate').onchange=async e=>{bmBatchSyncEditor();bmBatchReTemplate(d,e.target.value);await bmBatchSave();bmBatchRender();};
    box.querySelector('#batchSaveDraft').onclick=async()=>{await bmBatchSyncEditor();const ok=await bmBatchSave();toast(ok?'Formulario guardado':'Error al guardar');bmBatchRender();};
    box.querySelector('#lotStart').onclick=async()=>{
      if(d.startedAt||locked)return;
      const t=lotClock();d.startedAt=t.stamp;
      box.querySelector('#batchDate').value=t.day;box.querySelector('#batchStartTime').value=t.time;
      if(!await bmBatchSyncEditor()){delete d.startedAt;return toast('Error al guardar el inicio');}
      bmBatchRender();
    };
    const idx=bmBatch.entries.indexOf(d),next=bmBatch.entries.slice(idx+1).concat(bmBatch.entries.slice(0,idx)).find(x=>x.picked!==false&&x.status!=='realizado');
    box.querySelector('#lotNext').disabled=!next;box.querySelector('#lotNext').onclick=()=>lotChoose(next.equipmentId);
    box.querySelector('#batchMarkDone').onclick=async e=>{if(lotBusy)return;lotBusy=true;const btn=e.currentTarget;btn.disabled=true;box.inert=true;try{await bmBatchComplete();}finally{lotBusy=false;box.inert=false;btn.disabled=false;}};
    box.querySelector('#batchPhotos').onchange=async e=>{
      const files=[...e.target.files];if(files.length+d.photoKeys.length>6){toast('Máximo seis fotografías por equipo');return;}
      for(const file of files){if(!file.type.startsWith('image/'))continue;try{
        const data=await compressImage(file,880,.72),key='bm-batch-photo:'+bmBatch.id+':'+d.equipmentId+':'+uid();
        if(await photoSet(key,data))d.photoKeys.push(key);else toast('No se pudo guardar una fotografía');
      }catch(err){toast('No se pudo leer una fotografía');}}
      await bmBatchSave();await bmBatchRenderPhotos(d);
    };
    bmBatchRenderPhotos(d);
  }
  async function bmBatchRenderPhotos(d){
    const box=bmBatchUi?.querySelector('#batchPhotoList');if(!box)return;
    const items=await Promise.all(d.photoKeys.map(async key=>({key,src:await photoGet(key)})));
    box.innerHTML=items.filter(x=>x.src).map((x,i)=>`<div><img src="${x.src}" alt="Foto ${i+1}">${d.status==='realizado'?'':`<button type="button" class="secondary" data-batch-remove-photo="${bmE(x.key)}" style="font-size:11px;margin-top:3px">Quitar</button>`}</div>`).join('');
    box.querySelectorAll('[data-batch-remove-photo]').forEach(b=>b.onclick=async()=>{await photoDelete(b.dataset.batchRemovePhoto);d.photoKeys=d.photoKeys.filter(x=>x!==b.dataset.batchRemovePhoto);await bmBatchSave();await bmBatchRenderPhotos(d);});
  }
  function bmBatchSyncEditor(){
    const d=bmBatch?.entries.find(x=>x.equipmentId===bmBatchSelected),box=bmBatchUi?.querySelector('#batchEditor');
    if(!d||!box||d.status==='realizado'||!box.querySelector('#batchDate'))return;
    d.date=box.querySelector('#batchDate').value;d.startTime=box.querySelector('#batchStartTime')?.value||'';d.endTime=box.querySelector('#batchEndTime')?.value||'';d.spareNote=box.querySelector('#batchSpareNote')?.value.trim()||'';d.technician=box.querySelector('#batchTech').value.trim();
    d.work=box.querySelector('#batchWork').value.trim();d.observations=box.querySelector('#batchObs').value.trim();
    box.querySelectorAll('.batch-result').forEach(x=>{d.checks[Number(x.dataset.index)].result=x.value;});
    box.querySelectorAll('.batch-measure').forEach(x=>{d.measurements[Number(x.dataset.index)].value=x.value.trim();});
    return bmBatchSave();
  }
  async function bmBatchComplete(){
    if(!await bmBatchSyncEditor())return toast('No se pudo guardar el borrador');
    const d=bmBatch.entries.find(x=>x.equipmentId===bmBatchSelected),eq=bmBatchSourceEquipments.find(x=>x.id===bmBatchSelected);
    const error=bmBatchUi.querySelector('#batchError');
    const fail=(msg)=>{error.textContent=msg;toast(msg);};
    if(!eq)return fail('Equipo no encontrado');
    if(d.status==='realizado')return;
    if(!d.startedAt&&!(d.date&&d.startTime))return fail('Pulsa Iniciar mantenimiento para registrar la entrada');
    if(!d.date||!d.startTime)return fail('Revisa fecha y hora de entrada');
    const template=BM_CHECKLIST_TEMPLATES.find(t=>t.sheet===d.template),expected=bmBatchEqTemplate(eq);
    if(!template||template.draftReference)return fail('Plantilla pendiente de aprobación técnica');
    if((expected&&template.sheet!==expected.sheet)||(template.observationsOnly&&!expected))return fail('El formato no corresponde al equipo');
    if(template.checks.length!==d.checks.length||template.checks.some((x,i)=>x.text!==d.checks[i]?.text))return fail('Selecciona de nuevo el formato actualizado y revisa las actividades');
    if(isTech())d.technician=atlasActor().name;
    if(!d.technician)return fail('Registra el técnico responsable');
    if(!d.work)return fail('Describe el mantenimiento realizado');
    if(template.observationsOnly&&!d.observations)return fail('Faltan las observaciones de la incubadora.');
    if(!d.checks.length&&!template.observationsOnly)return fail('Selecciona una plantilla MB con checklist');
    if(d.checks.some(c=>!['PASÓ','FALLÓ','N/A'].includes(c.result)))return fail('Evalúa todas las actividades: Pasó, Falló o N/A');
    if(!await confirmMB(`¿Guardar mantenimiento preventivo REALIZADO de ${eq.nombre}, serie ${eq.serie||'N/A'}? Se creará un reporte técnico y se actualizará el cronograma.`))return;

    const finish=lotClock();
    if(d.date+'T'+d.startTime>finish.day+'T'+finish.time)return fail('La entrada no puede ser posterior a la salida');
    d.endDate=finish.day;d.endTime=finish.time;d.finishedAt=finish.stamp;
    const client=bmGetClient();const numero=await nextReportNumber(client,d.date);
    if(!numero)return fail('No fue posible generar el número de reporte');
    const report={id:uid(),clienteId:bmBatch.clientId,equipoId:eq.id,clienteNombre:client?.nombre||'',tipoMantenimiento:'preventivo',fecha:d.date,numero,
      sede:eq.ubicacion||'',estadoEquipo:'operativo',nombreEquipo:eq.nombre,marca:eq.marca||'',modelo:eq.modelo||'',serie:eq.serie||'N/A',
      diagnostico:'',trabajo:d.work,mediciones:{voltajeEntrada:['','',''],poloATierra:['','',''],voltajeFuente:['','','']},
      repuestos:d.spareNote?[{codigo:'',repuesto:d.spareNote,cantidad:''}]:[],observaciones:d.observations,tecnico:d.technician,
      horaEntrada:d.startTime||'',horaSalida:d.endTime||'',tecnicoTelefono:'',fechaSalida:d.endDate,inicioReal:d.startedAt,finReal:d.finishedAt,mesProgramado:bmBatch.month,anioProgramado:bmBatch.year,
      checklistMB:{template:d.template,checks:d.checks,measurements:d.measurements,formCode:bmFormCode(template)},
      firmaTecnico:'',firmaCliente:'',estado:'guardado',photoCount:d.photoKeys.length,createdAt:Date.now(),batchId:bmBatch.id};
    // Save photos under the same storage convention as individual reports.
    const copied=[];
    for(const key of d.photoKeys){const data=await photoGet(key);if(data){const dest='photo:'+report.id+':'+copied.length;if(!await photoSet(dest,data)){for(const k of copied)await photoDelete(k);return fail('No se pudieron archivar las fotos del reporte');}copied.push(dest);}}
    report.photoCount=copied.length;
    const prefix=reportPrefix(client,d.date);const okCounter=await storeSet('consecutivo:'+prefix,Number(numero.slice(prefix.length)));
    if(!okCounter){for(const key of copied)await photoDelete(key);return fail('No se pudo reservar el consecutivo');}
    const ok=await storeSet('report:'+report.id,report);
    if(!ok){for(const key of copied)await photoDelete(key);return fail('No se pudo guardar el reporte');}
    state.reports.unshift(report);renderReportesList();
    const list=await bmEquipments(bmBatch.clientId),linked=list.find(x=>x.id===eq.id);
    let updated=false;
    if(linked){linked.ultimo=(!linked.ultimo||d.date>=linked.ultimo)?d.date:linked.ultimo;lotMark(linked,bmBatch.year,bmBatch.month);updated=await bmSaveEquipments(bmBatch.clientId,list);if(updated)Object.assign(eq,linked);}
    d.reportId=report.id;d.reportNumber=report.numero;d.status='realizado';const batchSaved=await bmBatchSave();lotFocus=false;bmBatchRender();if(!updated||!batchSaved)alert('Reporte guardado. Revisa '+(!updated?'el cronograma ':'')+(!batchSaved?'el lote':'')+' antes de continuar.');else toast('Preventivo guardado · '+d.endTime);
  }
  async function bmBatchPrint(onlyDone){
    if(!bmBatch)return;
    const entries=bmBatch.entries.filter(x=>x.picked!==false&&(!onlyDone||x.status==='realizado'));
    if(!entries.length){toast('Revisa la selección de equipos para imprimir');return;}
    const client=bmGetClient();
    const docs=[];
    for(const d of entries){
      const eq=bmBatchSourceEquipments.find(x=>x.id===d.equipmentId);if(!eq)continue;
      const photos=(await Promise.all((d.photoKeys||[]).map(key=>photoGet(key)))).filter(Boolean);
      const saved=d.reportId?state.reports.find(x=>x.id===d.reportId):null;
      if(!saved&&!BM_CHECKLIST_TEMPLATES.some(t=>t.sheet===d.template&&!t.draftReference&&t.checks.length===d.checks.length&&t.checks.every((x,i)=>x.text===d.checks[i]?.text)))return toast('Hay un formato pendiente o desactualizado. Revisa la selección antes de imprimir.');
      const record=saved||{
        clienteNombre:client?.nombre||'',fecha:d.date||'',numero:d.reportNumber||'BORRADOR - SIN REALIZAR',
        nombreEquipo:eq.nombre,marca:eq.marca,modelo:eq.modelo,serie:eq.serie||'N/A',
        horaEntrada:d.startTime||'',horaSalida:d.endTime||'',
        checklistMB:{checks:d.checks,measurements:d.measurements,formCode:bmFormCode(BM_CHECKLIST_TEMPLATES.find(t=>t.sheet===d.template))},
        trabajo:d.work,observaciones:d.observations,tecnico:d.technician,
        repuestos:d.spareNote?[{codigo:'',repuesto:d.spareNote,cantidad:''}]:[],
        firmaTecnico:'',firmaCliente:''
      };
      docs.push({record,client,photos});
    }
    if(docs.length)bmMBPrintPreventive(docs);
    return;
    const c=bmGetClient(),logo=BM_PRINT_LOGO;
    const parts=[];
    for(const [index,d] of entries.entries()){
      const eq=bmBatchSourceEquipments.find(e=>e.id===d.equipmentId);if(!eq)continue;
      const photos=await Promise.all(d.photoKeys.map(key=>photoGet(key)));
      const checks=d.checks.map(x=>`<tr><td>${bmE(x.section||'')}</td><td>${bmE(x.action||'')}</td><td>${bmE(x.text||'')}</td><td class="center">${x.result==='PASÓ'?'X':''}</td><td class="center">${x.result==='FALLÓ'?'X':''}</td><td class="center">${x.result==='N/A'?'X':''}</td></tr>`).join('');
      const measures=d.measurements.map(x=>`<tr><td colspan="3"><b>${bmE(x.label)}</b></td><td colspan="3">${bmE(x.value||'')}</td></tr>`).join('');
      const usablePhotos=photos.filter(Boolean);
      const pphotos=usablePhotos.map((src,i)=>`<figure><img src="${src}" alt="Evidencia ${i+1}"><figcaption>Fotografía ${i+1}</figcaption></figure>`).join('');
      parts.push(`<section class="report"><table class="doc"><tr><td class="logo" style="width:29%">${logo?`<img src="${logo}" alt="MB Equipos Biomédicos">`:'MB EQUIPOS BIOMÉDICOS'}</td><td style="width:48%;text-align:center;font-weight:700;font-size:12px">REPORTE DE MANTENIMIENTO PREVENTIVO</td><td style="width:23%;font-size:8px">GT-FO-008 V00<br>Equipo ${index+1} de ${entries.length}<br>${d.status==='realizado'?'REALIZADO':'BORRADOR · SIN REALIZAR'}</td></tr></table><div class="info"><div><b>Cliente:</b> ${bmE(c?.nombre)}</div><div><b>Fecha de inspección:</b> ${bmE(d.date||'Sin realizar')}</div><div><b>Equipo:</b> ${bmE(eq.nombre)}</div><div><b>N.º reporte:</b> ${bmE(d.reportNumber||'Pendiente')}</div><div><b>Marca / modelo:</b> ${bmE(eq.marca)} ${bmE(eq.modelo)}</div><div><b>Serie:</b> ${bmE(eq.serie||'N/A')}</div><div><b>Registro INVIMA:</b> ${bmE(eq.invima||'')}</div><div><b>Ubicación:</b> ${bmE(eq.ubicacion||'')}</div></div><table class="doc batch-checklist"><thead><tr><th style="width:16%">Parte</th><th style="width:15%">Actividad</th><th>Componente / verificación</th><th style="width:6%">Pasó</th><th style="width:6%">Falló</th><th style="width:6%">N/A</th></tr></thead><tbody>${checks||'<tr><td colspan="6">Plantilla de actividades pendiente de asignar</td></tr>'}${measures?`<tr><th colspan="6">MEDICIONES</th></tr>${measures}`:''}</tbody></table><div class="bar">TRABAJO REALIZADO</div><div class="note">${bmE(d.work||'')}</div><div class="bar">OBSERVACIONES</div><div class="note">${bmE(d.observations||'')}</div><div class="info"><div><b>Técnico:</b> ${bmE(d.technician)}</div><div><b>Estado:</b> ${d.status==='realizado'?'Realizado':'Pendiente de ejecutar'}</div></div></section>${pphotos?`<section class="batch-photo-page" data-count="${usablePhotos.length}"><div class="batch-photo-title">REGISTRO FOTOGRÁFICO · ${bmE(eq.nombre)} · ${bmE(d.reportNumber||'Borrador')}</div><div class="batch-photo-sub">${bmE(c?.nombre||'Cliente')} · ${bmE(eq.marca)} ${bmE(eq.modelo)} · ${bmE(eq.serie||'N/A')}</div><div class="photos">${pphotos}</div></section>`:''}`);
    }
    const css=`<style>@page{size:A4 portrait;margin:8mm}*{box-sizing:border-box}html,body{margin:0;color:#111;font:9px Arial,sans-serif}.actions{position:sticky;top:0;background:#e9f2f4;padding:12px;z-index:2}.actions button{padding:9px 13px}.report,.batch-photo-page{width:100%;break-after:page;page-break-after:always;overflow-wrap:anywhere;break-inside:avoid;page-break-inside:avoid}.report:last-child,.batch-photo-page:last-child{break-after:auto;page-break-after:auto}.doc{width:100%;border-collapse:collapse;table-layout:fixed}.doc td,.doc th{border:1px solid #333;padding:1.5px 2.5px;line-height:1.1;overflow-wrap:anywhere;vertical-align:middle}.doc th{background:#ebebeb}.doc tr{break-inside:avoid;page-break-inside:avoid}.batch-checklist{font-size:7.4px;line-height:1.08;margin:1px 0 2px}.batch-checklist td,.batch-checklist th{padding:1px 2px;border-color:#666}.batch-checklist th{font-size:7.4px}.batch-checklist .center{width:6%;font-weight:700;padding:1px}.logo{height:15mm}.logo img{max-height:12mm;max-width:41mm;width:auto;object-fit:contain}.info{display:grid;grid-template-columns:1fr 1fr;border:1px solid #333;gap:2px 5px;padding:3px;font-size:8px}.bar{background:#e1e1e1;text-align:center;border:1px solid #333;font-weight:700;padding:2px;font-size:8px}.note{border:1px solid #333;min-height:4mm;padding:3px;white-space:pre-wrap;font-size:8px;line-height:1.15}.center{text-align:center}.batch-photo-page{padding-top:1mm}.batch-photo-title{font-size:13px;font-weight:bold;text-align:center;border-bottom:2px solid #276a78;padding:3mm 0}.batch-photo-sub{font-size:9px;color:#50606a;padding:3mm 0}.photos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3mm;align-content:start}.photos figure{margin:0;break-inside:avoid;page-break-inside:avoid;border:1px solid #c6cdd1}.photos img{display:block;width:100%;height:102mm;object-fit:contain}.photos figcaption{text-align:center;font-size:8px;padding:2mm;background:#f1f4f4}.batch-photo-page[data-count="1"] .photos{grid-template-columns:1fr;max-width:158mm;margin:auto}.batch-photo-page[data-count="1"] .photos img{height:150mm}.batch-photo-page[data-count="2"] .photos img{height:115mm}.batch-photo-page[data-count="3"] .photos figure:last-child{grid-column:1/-1;justify-self:center;width:calc(50% - 1.5mm)}.batch-photo-page[data-count="5"] .photos,.batch-photo-page[data-count="6"] .photos{grid-template-columns:repeat(3,minmax(0,1fr))}.batch-photo-page[data-count="5"] .photos img,.batch-photo-page[data-count="6"] .photos img{height:98mm}@media print{.actions{display:none}}@media screen{body{max-width:900px;margin:auto}.report,.batch-photo-page{margin:10px auto;padding:8px;border:1px solid #ddd}}</style>`;
    const html=`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Preventivos MB · ${bmE(c?.nombre)} · ${bmBatchMonths[bmBatch.month-1]} ${bmBatch.year}</title>${css}</head><body><div class="actions"><button onclick="window.print()">Imprimir / Guardar PDF</button> · ${parts.length} reportes</div>${parts.join('')}</body></html>`;
    const win=window.open('','_blank');if(win){win.document.open();win.document.write(html);win.document.close();win.focus();}
    else{const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=`Preventivos-Lote-${bmBatch.year}-${bmBatch.month}.html`;a.click();setTimeout(()=>URL.revokeObjectURL(url),20000);toast('Abre el archivo descargado para imprimir a PDF');}
  }
  document.getElementById('bmFicha').addEventListener('click',ev=>{
    if(ev.target.closest('[data-bm-batch-open]')){ev.preventDefault();ev.stopPropagation();bmBatchOpen();}
  },true);

  // ---------- init ----------
  document.getElementById('f_fecha').value = getLocalToday();
  renderPhotoGrid();
  Promise.all([loadClients(),loadReports()]).then(atlasDraftInit).then(setup174).then(enter173).catch(e=>console.warn('No se pudo iniciar el autoguardado',e));
})();
