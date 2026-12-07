(()=>{'use strict';
// R16.4: load the original same-origin library without rewriting its embedded PDFs.
if(document.getElementById('atlas-invima-script'))return;
const source=new URL('invima.js?v=16.4',document.currentScript.src);
const output=document.getElementById('ivResults');
const patchedPDF=`function pdf(r,download){
  try{
    const bytes=Uint8Array.from(atob(r.data),c=>c.charCodeAt(0));
    const blob=new Blob([bytes],{type:'application/pdf'});
    const name=r.name||('INVIMA - '+r.num+'.pdf');
    const url=URL.createObjectURL(blob);
    const save=()=>{const a=document.createElement('a');a.href=url;if(download){a.download=name;}else{a.target='_blank';a.rel='noopener';}document.body.append(a);a.click();a.remove();};
    setTimeout(()=>URL.revokeObjectURL(url),120000);
    const ios=/iPad|iPhone|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    if(download&&ios&&typeof navigator.share==='function'&&typeof navigator.canShare==='function'){
      const file=new File([blob],name,{type:'application/pdf'});
      let shareable=false;try{shareable=navigator.canShare({files:[file]});}catch(e){}
      if(shareable){try{navigator.share({files:[file]}).catch(e=>{if(e.name!=='AbortError')save();});return;}catch(e){}}
    }
    save();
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
  script.textContent=original.slice(0,start)+patchedPDF+original.slice(end);
  document.body.append(script);
}).catch(error=>{
  if(output)output.textContent='No se pudo cargar la biblioteca INVIMA. Recarga la página para intentar nuevamente.';
  console.error('ATLAS INVIMA R16.4:',error);
});
})();