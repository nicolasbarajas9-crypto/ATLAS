
/* BIO-MIND: almacena los archivos Excel originales sin alterar ni una celda. */
(()=>{
  'use strict';
  const DOCUMENTS={
    inventario:'INVENTARIO SPARZA.xlsx',
    hojas:'HOJAS DE VIDA EQUIPOS ODONTOLOGICOS DRA SPARZA INS.xlsx',
    preventivo:'Reporte Mantenimiento Peventivo - ABRIL 2026.xlsx'
  };
  const isSparza=()=>/sparza/i.test(document.getElementById('bmFicha')?.dataset.clientName||'');
  const currentClient=()=>document.getElementById('bmFicha')?.dataset.clientId||'';
  const key=(category)=>'client-original:'+currentClient()+':'+category;
  function db(){return new Promise((resolve,reject)=>{
    const r=indexedDB.open('biomind-excel-originales',1);
    r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('files'))r.result.createObjectStore('files');};
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });}
  async function load(category){const database=await db();try{return await new Promise((resolve,reject)=>{const t=database.transaction('files','readonly'),r=t.objectStore('files').get(key(category));r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>reject(r.error);});}finally{database.close();}}
  async function save(category,file){const database=await db();try{await new Promise((resolve,reject)=>{const t=database.transaction('files','readwrite');t.objectStore('files').put({blob:file,name:file.name,updated:new Date().toISOString()},key(category));t.oncomplete=resolve;t.onerror=()=>reject(t.error);});}finally{database.close();}}
  function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
  function status(message){const el=document.getElementById('bmOriginalStatus');if(el)el.textContent=message;}
  document.addEventListener('click',async(e)=>{
    const btn=e.target.closest('[data-original-upload],[data-original-download]');
    if(!btn)return;
    e.preventDefault();e.stopImmediatePropagation();
    const category=btn.dataset.originalUpload||btn.dataset.originalDownload;
    if(!currentClient()){status('Primero abre la ficha de un cliente.');return;}
    if(btn.hasAttribute('data-original-upload')){
      const input=document.createElement('input');input.type='file';input.accept='.xlsx,.xls';
      input.addEventListener('change',async()=>{
        const file=input.files?.[0];if(!file)return;
        if(!/\.(xlsx|xls)$/i.test(file.name)){status('Selecciona un archivo Excel original.');return;}
        if(file.size>35*1024*1024){status('El Excel excede el límite local de 35 MB.');return;}
        try{await save(category,file);status('Guardado sin modificaciones: '+file.name+' — almacenado localmente en este navegador.');}
        catch(err){status('No se pudo guardar: revisa los permisos o espacio de almacenamiento del navegador.');}
      });input.click();return;
    }
    try{
      const stored=await load(category);
      if(stored?.blob){download(stored.blob,stored.name);status('Descargado exactamente como se guardó: '+stored.name);return;}
    }catch(err){/* can still open the bundled file */}
    if(isSparza()){
      const name=DOCUMENTS[category];
      if(!name){status('No se encontró el archivo original.');return;}
      const a=document.createElement('a');a.href='./Originales_Sparza/'+encodeURIComponent(name);a.download=name;document.body.appendChild(a);a.click();a.remove();
      status('Descargando Excel original del ZIP: '+name+'. Si no descarga, extrae todo el ZIP antes de abrir BIO-MIND.');
    }else{status('Este cliente aún no tiene Excel adjunto. Usa «Guardar Excel actualizado» para cargar su documento original.');}
  },true);
})();
