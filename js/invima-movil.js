(()=>{'use strict';
// R16.5: load the original same-origin library without rewriting its embedded PDFs.
if(document.getElementById('atlas-invima-script'))return;
const source=new URL('invima.js?v=16.5',document.currentScript.src);
const output=document.getElementById('ivResults');
const patchedPDF=`function pdf(r,download){
  try{
    const bytes=Uint8Array.from(atob(r.data),c=>c.charCodeAt(0));
    const blob=new Blob([bytes],{type:'application/pdf'});
    const name=r.name||('INVIMA - '+r.num+'.pdf');
    const url=URL.createObjectURL(blob);
    const save=()=>{const a=document.createElement('a');a.href=url;if(download){a.download=name;}else{a.target='_blank';a.rel='noopener';}document.body.append(a);a.click();a.remove();};
    const manual=()=>{const old=document.getElementById('ivSaveFallback');if(old)old.remove();const panel=document.createElement('div');panel.id='ivSaveFallback';panel.className='iv-card';const msg=document.createElement('p');msg.textContent='Si la descarga no inicia, abre el PDF y usa Compartir → Guardar en Archivos.';const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener';link.textContent='Abrir PDF original';const dl=document.createElement('a');dl.href=url;dl.download=name;dl.textContent='Descargar archivo';dl.style.marginLeft='16px';panel.append(msg,link,dl);document.getElementById('ivResults').before(panel);panel.scrollIntoView({block:'nearest'});};
    setTimeout(()=>URL.revokeObjectURL(url),600000);
    const ios=/iPad|iPhone|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    if(download&&ios&&typeof navigator.share==='function'&&typeof navigator.canShare==='function'){
      const file=new File([blob],name,{type:'application/pdf'});
      let shareable=false;try{shareable=navigator.canShare({files:[file]});}catch(e){}
      if(shareable){try{navigator.share({files:[file]}).catch(e=>{if(e.name!=='AbortError')manual();});return;}catch(e){}}
    }
    if(download){manual();}save();
  }catch(e){alert('No se pudo abrir o descargar el PDF. Intenta nuevamente o utiliza Ver PDF / Imprimir.');}
}`;
if(output)output.textContent='Cargando biblioteca INVIMA…';
fetch(source,{credentials:'same-origin'}).then(response=>{
  if(!response.ok)throw new Error('HTTP '+response.status);
  return response.text();
}).then(original=>{
  const start=original.indexOf('function pdf(r,download)');
  const end=original.indexOf('function render()',start);
  if(start<0||end<=start)throw new Error('Formato de biblioteca inesperado');
  const script=document.createElement('script');
  script.id='atlas-invima-script';
  let code=original.slice(0,start)+patchedPDF+original.slice(end);
  // Retains the original PDF collection. Enhance metadata review and exact-number links
  // without re-embedding or publishing the user's private PDF files.
  const enhancements=` 
    const atlasR17Queue=new Set();
    async function atlasR17Guess(f){
      const candidates=new Set(),collect=value=>{
        if(window.AtlasR17)for(const key of AtlasR17.splitRegs(value))candidates.add(AtlasR17.formatReg(key));
      };
      collect(f.name);
      try{
        const buffer=await f.arrayBuffer(),bytes=new Uint8Array(buffer);
        // Read text layer only when decoder support is already available. No upload to external services.
        if(window.pdfjsLib?.getDocument){
          const doc=await window.pdfjsLib.getDocument({data:bytes.slice()}).promise;
          try{for(let page=1;page<=Math.min(doc.numPages,8);page++){const pg=await doc.getPage(page);const t=await pg.getTextContent();collect(t.items.map(it=>it.str||'').join(' '));}}finally{await doc.destroy();}
        }else{
          const raw=new TextDecoder('latin1').decode(bytes);collect(raw);
          if(typeof DecompressionStream==='function'&&bytes.length<12000000){
            const re=/<<[^>]{0,1200}\\/FlateDecode[^>]{0,1200}>>\\s*stream\\r?\\n/g;let match,count=0;
            while((match=re.exec(raw))&&count++<24){
              const end=raw.indexOf('endstream',re.lastIndex);if(end<0)break;
              let stop=end;while(stop>re.lastIndex&&(bytes[stop-1]===10||bytes[stop-1]===13))stop--;
              const part=bytes.slice(re.lastIndex,stop);if(part.length<1||part.length>1500000)continue;
              try{
                const reader=new Blob([part]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();let length=0,decoded='';
                while(true){const chunk=await reader.read();if(chunk.done)break;length+=chunk.value.length;if(length>1200000){await reader.cancel();break;}decoded+=new TextDecoder('latin1').decode(chunk.value);}
                collect(decoded);
              }catch(e){}
            }
          }
        }
      }catch(e){}
      return [...candidates];
    }
    async function atlasR17Review(form,f){
      const guide=document.createElement('p');guide.textContent='Revisar el PDF antes de guardar. Buscando candidatos de registro…';form.prepend(guide);
      const link=document.createElement('a');link.textContent='Ver PDF seleccionado';link.href=URL.createObjectURL(f);link.target='_blank';link.rel='noopener noreferrer';form.prepend(link);setTimeout(()=>URL.revokeObjectURL(link.href),600000);
      const guesses=await atlasR17Guess(f);
      if(!form.isConnected)return;
      if(guesses.length===1&&!form.elements.num.value)form.elements.num.value=guesses[0];
      if(guesses.length>1){const row=document.createElement('div');row.textContent='Números detectados: ';for(const n of guesses){const button=document.createElement('button');button.type='button';button.textContent=n;button.onclick=()=>{form.elements.num.value=n};row.append(button);}form.insertBefore(row,guide);}
      guide.textContent=guesses.length?'Candidatos detectados: confirma número, marca, equipo y referencias exactas.':'No se identificó un número con certeza; consulta el PDF y completa manualmente (escaneos pueden necesitar OCR).';
    }
  `;
  const marker="const builtIn=new Set(records);";
  if(code.includes(marker)){
    code=code.replace(marker,enhancements+marker);
    code=code.replace("const canonical=t=>norm(String(t)).replace(/[^a-z0-9]/g,'');","const canonical=t=>window.AtlasR17?AtlasR17.numberKey(t):norm(String(t)).replace(/[^a-z0-9]/g,'');");
    code=code.replace("if(records.some(r=>r.data===data)){status('PDF duplicado: '+f.name);continue;}","if(records.some(r=>r.data===data)||atlasR17Queue.has(data)){status('PDF duplicado: '+f.name);continue;}atlasR17Queue.add(data);");
    code=code.replace("form.querySelector('.ivCancel').onclick=()=>form.remove();$('ivQueue').append(form);","form.querySelector('.ivCancel').onclick=()=>{atlasR17Queue.delete(data);form.remove();};$('ivQueue').append(form);atlasR17Review(form,f);");
    code=code.replace("try{await txn('readwrite',s=>s.add(r));records.push(r);form.remove();refresh();status","try{const btn=form.querySelector('[type=submit]');if(btn.disabled)return;btn.disabled=true;await txn('readwrite',s=>s.add(r));records.push(r);atlasR17Queue.delete(data);form.remove();refresh();window.AtlasR17?.attachDocuments(()=>records,(d,download)=>pdf(d,download));status");
    code=code.replace("catch(err){status('No se pudo guardar el PDF: '+err.message);}","catch(err){form.querySelector('[type=submit]').disabled=false;status('No se pudo guardar el PDF: '+err.message);}");
    const tail=code.lastIndexOf('})();');if(tail>=0)code=code.slice(0,tail)+"\nready.then(()=>window.AtlasR17?.attachDocuments(()=>records,(d,download)=>pdf(d,download)));\n"+code.slice(tail);
  }
  script.textContent=code;
  document.body.append(script);
}).catch(error=>{
  if(output)output.textContent='No se pudo cargar la biblioteca INVIMA. Recarga la página para intentar nuevamente.';
  console.error('ATLAS INVIMA R16.5:',error);
});
})();