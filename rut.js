
/* El RUT se usa solo en memoria para extracción y NO se almacena.
   PDF.js y Tesseract.js se descargan bajo demanda.
   Los datos extraídos requieren revisión antes de guardarlos en la ficha del cliente. */
(function(){
  'use strict';
  let stagedFile=null, analysisToken=0, proposedNit='', rutBusy=false;
  const get=id=>document.getElementById(id);
  const $=id=>get(id);
  const urls={
    pdf:'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
    worker:'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
    ocr:'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'
  };
  const scriptPromises={};
  function loadScript(src){
    if(scriptPromises[src])return scriptPromises[src];
    return scriptPromises[src]=new Promise((resolve,reject)=>{
      const tag=document.createElement('script');tag.src=src;tag.async=true;
      tag.onload=resolve;tag.onerror=()=>reject(new Error('No se pudo descargar el lector. Conéctate a Internet para la primera lectura.'));
      document.head.appendChild(tag);
    });
  }
  function status(msg){$('c_rut_estado').textContent=msg;}
  function readStatus(msg){$('c_rut_lectura').textContent=msg;}
  function onOpen(){
    stagedFile=null;proposedNit='';rutBusy=false;analysisToken++;
    $('c_rut_archivo').value='';$('c_rut_texto').value='';
    $('c_rut_sugerencias').replaceChildren();$('c_rut_reintentar').style.display='none';
    readStatus('Selecciona un RUT para analizarlo.');
    status('El archivo se lee temporalmente; NO se guardará con el cliente.');
  }
  function onClose(){
    stagedFile=null;proposedNit='';rutBusy=false;analysisToken++;
    $('c_rut_archivo').value='';$('c_rut_texto').value='';
    $('c_rut_sugerencias').replaceChildren();
  }
  // Compatibilidad con el flujo existente de Guardar cliente: no se conserva archivo alguno.
  async function savePending(){stagedFile=null;proposedNit='';$('c_rut_archivo').value='';$('c_rut_texto').value='';}
  Object.assign(window,{bmRutOnOpen:onOpen,bmRutOnClose:onClose,bmRutSavePending:savePending});

  function normalize(value){return String(value||'').replace(/\s+/g,' ').trim();}
  function cleanCandidate(s){return normalize(s).replace(/^[\s:;|.-]+/,'').replace(/\s*(?:\d{1,2}\.?\s*(?:Direcci[oó]n|Correo|Tel[eé]fono|Actividad econ[oó]mica|Responsabilidades)\b).*$/i,'').slice(0,140);}
  // Algoritmo NIT DIAN: número (campo 5) y DV (campo 6), en línea o casillas.
  const NIT_DV_WEIGHTS=[71,67,59,53,47,43,41,37,29,23,19,17,13,7,3];
  function expectedNitDv(nit){
    const digits=String(nit||'').replace(/\D/g,'');
    if(!/^\d{7,11}$/.test(digits))return null;
    const padded=digits.padStart(15,'0');
    const sum=[...padded].reduce((t,d,i)=>t+Number(d)*NIT_DV_WEIGHTS[i],0);
    const r=sum%11;return String(r>1?11-r:r);
  }
  // NIT SOLO en campo 5, con DV en campo 6; nunca buscar candidatos
  // más allá de ese bloque (como las fechas del campo 73).
  function extractNitFromRut(lines){
    const rows=(lines||[]).map(t=>String(t||'').trim()).filter(Boolean);
    const out=[];
    const add=(nit,dv)=>{
      const n=String(nit||'').replace(/\D/g,''), d=String(dv||'').replace(/\D/g,'');
      if(/^\d{7,11}$/.test(n) && /^\d$/.test(d) && expectedNitDv(n)===d)out.push(n+'-'+d);
    };
    // Solo primera cabecera DIAN. Un RUT puede repetir NIT en otras páginas.
    const start=rows.findIndex(r=>/^\s*5\s*\.\s*N[uú]mero\s+de\s+Identificaci[oó]n\s+Tributaria/i.test(r));
    if(start<0)return null;
    const group=[];
    for(let i=start;i<Math.min(rows.length,start+5);i++){
      if(i>start && /^(?:IDENTIFICACI[ÓO]N|24\.|Caracter[ií]sticas|31\.)/i.test(rows[i]))break;
      group.push(rows[i]);
    }
    // Formatos explícitos (incluye NIT con el DV en otra línea).
    const text=group.join('\n');
    for(const m of text.matchAll(/(?<!\d)(\d{7,11})\s*[-–]\s*(\d)(?!\d)/g))add(m[1],m[2]);
    for(const m of text.matchAll(/(?<!\d)(\d{7,11})\s*(?:6\s*\.\s*)?D\s*\.?\s*V\s*\.?\s*[:\-]?\s*(\d)(?!\d)/gi))add(m[1],m[2]);
    // La DIAN dibuja el NIT como 9 casillas y una décima casilla para DV.
    // Cuando el texto incluye también los códigos de otra columna, SOLO se
    // evalúa el comienzo de esa fila (9 dígitos + 1 DV).
    for(const raw of group.slice(1)){
      if(!/^\s*\d\s+\d\s+\d\s+\d\s+\d\s+\d\s+\d\s+\d/.test(raw))continue;
      const tokens=(raw.match(/\d+/g)||[]);
      if(tokens.length>=10 && tokens.slice(0,10).every(v=>/^\d$/.test(v)))
        add(tokens.slice(0,9).join(''),tokens[9]);
    }
    const uniq=[...new Set(out)];
    return uniq.length===1?{value:uniq[0]}:null;
  }

  // Los números telefónicos solo se toman completos de campos etiquetados
  // 44 (Teléfono 1), 45 (Teléfono 2) o 168 (establecimiento).
  function extractTelephoneFromRut(lines){
    const rows=(lines||[]).map(t=>String(t||'').trim()).filter(Boolean), found=[];
    function read(s){
      const t=String(s||'').trim();
      if(!t||/[A-Za-zÁÉÍÓÚÑ]/.test(t))return '';
      let digits=t.replace(/\D/g,'');
      if(digits.startsWith('57')&&digits.length===12)digits=digits.slice(2);
      if(!/^(?:\d{7}|\d{8}|\d{10})$/.test(digits))return '';
      if(digits.startsWith('3')&&digits.length!==10)return '';
      return digits;
    }
    const re=/(?:^|\b)(?:(44|45|168)\s*[.:-]?\s*)?Tel[eé]fono\s*(1|2)?\s*[:\-]?/gi;
    for(let i=0;i<rows.length;i++){
      const hits=[...rows[i].matchAll(re)];
      for(let k=0;k<hits.length;k++){
        const h=hits[k], next=hits[k+1];
        let tail=rows[i].slice(h.index+h[0].length,next?next.index:undefined).trim();
        if(!tail && !next && i+1<rows.length && /^\d(?:\s*\d)+$/.test(rows[i+1]))tail=rows[i+1];
        let tel=read(tail);
        if(tel)found.push({tel,type:h[1]==='45'||h[2]==='2'?2:1});
      }
    }
    const mobiles=[...new Set(found.map(x=>x.tel).filter(x=>/^3\d{9}$/.test(x)))];
    if(mobiles.length===1)return {value:mobiles[0]};
    const primary=[...new Set(found.filter(x=>x.type===1).map(x=>x.tel))];
    return primary.length===1?{value:primary[0]}:null;
  }

  // Lectura de PDF con coordenadas: campo NIT/DV y teléfono pueden estar en
  // la misma línea visual que otras columnas. No concatenar esas columnas.
  function spatialDataFromPdfPage(page,content){
    const items=(content.items||[]).filter(i=>String(i.str||'').trim()).map(i=>({
      str:String(i.str).trim(),x:Number(i.transform?.[4]||0),y:Number(i.transform?.[5]||0),w:Number(i.width||0)
    }));
    const anchor=pattern=>items.find(t=>pattern.test(t.str));
    const isDigits=t=>/^\s*\d(?:[\d\s.\-]*\d)?\s*$/.test(t.str);
    const result={};
    const nitLabel=anchor(/^5\s*\.\s*N[uú]mero\s+de\s+Identificaci[oó]n\s+Tributaria/i);
    const dvLabel=anchor(/^6\s*\.\s*D\.?V\.?$/i);
    const nextLabel=anchor(/^12\s*\.\s*Direcci[oó]n/i);
    if(nitLabel&&dvLabel&&nextLabel&&Math.abs(nitLabel.y-dvLabel.y)<5){
      const inRow=t=>t.y < nitLabel.y-4 && t.y > nitLabel.y-28 && isDigits(t);
      const n=items.filter(t=>inRow(t)&&t.x>=nitLabel.x&&t.x<dvLabel.x)
        .sort((a,b)=>a.x-b.x).map(t=>t.str.replace(/\D/g,'')).join('');
      const d=items.filter(t=>inRow(t)&&t.x>=dvLabel.x&&t.x<nextLabel.x)
        .sort((a,b)=>a.x-b.x).map(t=>t.str.replace(/\D/g,'')).join('');
      if(/^\d{7,11}$/.test(n)&&/^\d$/.test(d)&&expectedNitDv(n)===d)result.nit=n+'-'+d;
    }
    const t44=anchor(/^44\s*\.\s*Tel[eé]fono\s*1/i);
    const t45=anchor(/^45\s*\.\s*Tel[eé]fono\s*2/i);
    if(t44&&t45&&Math.abs(t44.y-t45.y)<6){
      const start=t44.x + Math.max(5,t44.w), end=t45.x;
      let digits=items.filter(t=>Math.abs(t.y-t44.y)<9&&t.x>=start&&t.x<end&&isDigits(t))
        .sort((a,b)=>a.x-b.x).map(t=>t.str.replace(/\D/g,'')).join('');
      if(digits.startsWith('57')&&digits.length===12)digits=digits.slice(2);
      if(/^(?:\d{7}|\d{8}|\d{10})$/.test(digits)&&(!digits.startsWith('3')||digits.length===10))result.phone=digits;
    }
    const loc=anchor(/^40\s*\.\s*Ciudad\/Municipio/i);
    if(loc){
      const city=items.filter(t=>t.y<loc.y-4&&t.y>loc.y-27&&t.x>=loc.x&&t.x<loc.x+155)
        .sort((a,b)=>a.x-b.x).map(t=>t.str).filter(t=>/[A-Za-zÁÉÍÓÚÑ]/.test(t));
      if(city.length && city.length<=5)result.city=normalize(city.join(' '));
    }
    return result;
  }

  // Prefer labeled fields in the DIAN RUT. Never infer a missing value.
  function parseRut(raw){
    const text=String(raw||'').replace(/\r/g,'');
    const lines=text.split(/\n+/).map(x=>normalize(x)).filter(Boolean);
    const joined=lines.join('\n');
    const values={};
    function lineAfter(re, max=120){
      for(let i=0;i<lines.length;i++){
        if(!re.test(lines[i]))continue;
        let m=lines[i].match(re);
        let v=cleanCandidate(lines[i].slice(m.index+m[0].length));
        if(v&&v.length<=max&&!/^\d{1,2}$/.test(v))return v;
        if(i+1<lines.length && !/^\d{1,2}\./.test(lines[i+1]))return cleanCandidate(lines[i+1]).slice(0,max);
      }
      return '';
    }
    // RUT DIAN: campo 5 (NIT) y campo 6 (dígito de verificación).
    // A menudo se representan como casillas: «9 0 1 2 6 1 0 1 0» y «1».
    // Nunca se completa automáticamente un número ambiguo o con DV inválido.
    const trustedNit=text.match(/^BM_RUT_CAMPO_5_6:\s*(\d{7,11}-\d)\s*$/m);
    const foundNit=trustedNit?{value:trustedNit[1]}:extractNitFromRut(lines);
    if(foundNit && foundNit.value && nitWithDvIsValid(foundNit.value)===true)values.c_nit=foundNit.value;
    const social=lineAfter(/(?:\b35\.?\s*)?Raz[oó]n social\s*[:\-]?\s*/i,140);
    const business=lineAfter(/(?:\b36\.?\s*)?Nombre comercial\s*[:\-]?\s*/i,140);
    if(social && !/^(?:nombre comercial|\d{1,2}\.|\d{1,2}$)/i.test(social))values.c_nombre=social;
    else if(business && !/^\d{1,2}\./.test(business))values.c_nombre=business;
    const addr=lineAfter(/(?:\b41\.?\s*)?Direcci[oó]n principal\s*[:\-]?\s*/i,140)||lineAfter(/\bDirecci[oó]n\s*[:\-]\s*/i,140);
    if(addr&&!/^(?:\d{1,2}\.|correo electr[oó]nico)/i.test(addr))values.c_direccion=addr;
    const trustedCity=text.match(/^BM_RUT_CAMPO_40:\s*([^\n]+)$/m);
    if(trustedCity && /[a-záéíóúñ]/i.test(trustedCity[1]))values.c_ciudad=normalize(trustedCity[1]);
    const trustedPhone=text.match(/^BM_RUT_CAMPO_44:\s*(\d{7,10})\s*$/m);
    const phoneDetected=trustedPhone?{value:trustedPhone[1]}:extractTelephoneFromRut(lines);
    if(phoneDetected)values.c_telefono=phoneDetected.value;
    // RUT of a natural person: names from labeled fields, only if all required parts exist.
    if(!values.c_nombre){const first=lineAfter(/(?:\b31\.?\s*)?Primer apellido\s*[:\-]?\s*/i,50);
      const second=lineAfter(/(?:\b32\.?\s*)?Segundo apellido\s*[:\-]?\s*/i,50);
      const given=lineAfter(/(?:\b33\.?\s*)?Primer nombre\s*[:\-]?\s*/i,50);
      const other=lineAfter(/(?:\b34\.?\s*)?Otros nombres\s*[:\-]?\s*/i,50);
      if(first&&given)values.c_nombre=normalize([given,other,first,second].filter(Boolean).join(' '));
    }
    for(const [key,value] of Object.entries(values)){
      if(!value||value.length<3||/^\d{1,2}\.?$/.test(value)||/^(?:NIT|raz[oó]n social|municipio|direcci[oó]n)$/i.test(value))delete values[key];
    }
    return values;
  }
  const labels={c_nombre:'Razón social / nombre',c_nit:'NIT',c_direccion:'Dirección',c_ciudad:'Ciudad',c_telefono:'Teléfono'};
  function nitWithDvIsValid(value){
    const matched=String(value||'').replace(/[.\s]/g,'').match(/^(\d{7,11})-(\d)$/);
    if(!matched)return null;
    return expectedNitDv(matched[1])===matched[2];
  }
  function displayProposals(values){
    const target=$('c_rut_sugerencias');target.replaceChildren();
    if(!Object.keys(values).length){readStatus('No se encontraron datos claros. Revisa el documento o usa la lectura manual.');return;}
    const nitCheck=nitWithDvIsValid(values.c_nit);
    const previousNit=$('c_nit').value.trim();
    const detectedNit=String(values.c_nit||'').trim();
    proposedNit=detectedNit;
    const autoNit=nitCheck===true && detectedNit && (!previousNit || previousNit===detectedNit);
    if(autoNit){
      $('c_nit').value=detectedNit;
      $('c_nit').dispatchEvent(new Event('input',{bubbles:true}));
    }
    const detail=autoNit?' NIT completado automáticamente y DV validado. ':detectedNit?(nitCheck===false?' ATENCIÓN: NIT con DV inconsistente, no autocompletado. ':' NIT sin DV verificable: confirma el dato antes de aplicarlo. '):' No se detectó un NIT verificable; revisa ese campo. ';
    readStatus('Encontré '+Object.keys(values).length+' datos posibles.'+detail+(values.c_telefono?' Teléfono detectado completo ('+values.c_telefono.length+' dígitos).':' Teléfono no confiable o ausente: ingrésalo manualmente.')+' Revisa los valores antes de guardar.');
    const title=document.createElement('p');title.textContent='Datos detectados (editables):';title.style.fontWeight='700';target.appendChild(title);
    const edits=[];
    for(const [id,val] of Object.entries(values)){
      if(!labels[id])continue;
      const row=document.createElement('div');row.className='rut-field';row.style.margin='8px 0';
      const label=document.createElement('label');label.textContent=labels[id];label.style.display='block';
      const input=document.createElement('input');input.value=val;input.style.width='100%';input.setAttribute('aria-label',labels[id]+' detectado');
      row.append(label,input);target.append(row);edits.push({id,input});
    }
    const apply=document.createElement('button');apply.type='button';apply.className='btn btn-primary';apply.textContent='Completar ficha con estos datos';apply.style.marginTop='8px';
    apply.onclick=()=>{
      const nitItem=edits.find(e=>e.id==='c_nit');
      if(nitItem && nitWithDvIsValid(nitItem.input.value)===false){alert('El NIT y su dígito de verificación no coinciden. Revisa el RUT y corrige ese campo antes de continuar.');return;}
      if(!confirm('¿Ya comparaste los datos detectados con el RUT original? Solo se copiarán a la ficha, sin guardar el PDF o imagen.'))return;
      const conflicts=edits.filter(({id,input})=>$(id).value.trim() && $(id).value.trim()!==input.value.trim());
      if(conflicts.length && !confirm('Algunos campos ya tienen información. ¿Quieres reemplazarlos con los datos revisados del RUT?'))return;
      for(const {id,input} of edits)$(id).value=input.value.trim();
      readStatus('Ficha completada. Revisa todos los datos y pulsa «Guardar cliente».');
    };
    target.appendChild(apply);
  }
  async function ocrImage(source, token){
    readStatus('Reconociendo texto de la imagen… Necesita Internet para cargar el lector OCR.');
    await loadScript(urls.ocr);
    if(!window.Tesseract)throw new Error('No se cargó OCR');
    const worker=await window.Tesseract.createWorker('spa',1,{logger:m=>{if(token===analysisToken&&m.status==='recognizing text')readStatus('Leyendo imagen… '+Math.round((m.progress||0)*100)+'%');}});
    try{const result=await worker.recognize(source);return result.data.text||'';}finally{await worker.terminate();}
  }
  async function extractPdf(file, token){
    readStatus('Cargando lector PDF… Necesita Internet la primera vez.');
    await loadScript(urls.pdf);
    if(!window.pdfjsLib)throw new Error('No se cargó el lector PDF');
    window.pdfjsLib.GlobalWorkerOptions.workerSrc=urls.worker;
    const bytes=new Uint8Array(await file.arrayBuffer());
    const pdf=await window.pdfjsLib.getDocument({data:bytes}).promise;
    try{
      const parts=[];
      let trustedFields={};
      for(let i=1;i<=Math.min(pdf.numPages,3);i++){
        const page=await pdf.getPage(i), content=await page.getTextContent();
        if(i===1)trustedFields=spatialDataFromPdfPage(page,content);
        const byLine=new Map();
        for(const item of content.items){if(!item.str)continue;
          const y=Math.round((item.transform?.[5]||0)/4)*4;
          if(!byLine.has(y))byLine.set(y,[]);
          byLine.get(y).push({x:item.transform?.[4]||0,str:item.str});
        }
        const text=[...byLine.entries()].sort((a,b)=>b[0]-a[0]).map(([_,v])=>v.sort((a,b)=>a.x-b.x).map(i=>i.str).join(' ')).join('\n');
        parts.push(text);
      }
      const spatialMarkers=[
        trustedFields.nit?'BM_RUT_CAMPO_5_6:'+trustedFields.nit:'',
        trustedFields.phone?'BM_RUT_CAMPO_44:'+trustedFields.phone:'',
        trustedFields.city?'BM_RUT_CAMPO_40:'+trustedFields.city:''
      ].filter(Boolean).join('\n');
      const parsed=parts.join('\n')+'\n'+spatialMarkers;
      const initial=parseRut(parsed);
      if(initial.c_nit && nitWithDvIsValid(initial.c_nit)===true && initial.c_telefono && initial.c_nombre)return parsed;
      // Si falta el NIT validado, intentar OCR aunque se hayan leído otros campos.
      // Conservamos el texto original para no perder otros datos.
      // PDF sin texto legible también pasa por OCR de la primera página.
      const page=await pdf.getPage(1), viewport=page.getViewport({scale:1.75});
      const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
      await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
      const ocr=await ocrImage(canvas,token);
      return parsed+'\n'+ocr;
    }finally{if(pdf.destroy)await pdf.destroy();}
  }
  async function analyzeFile(file){
    const token=++analysisToken;
    rutBusy=true;
    $('c_rut_sugerencias').replaceChildren();$('c_rut_reintentar').style.display='none';
    try{
      let raw;
      if(/\.pdf$/i.test(file.name)||file.type==='application/pdf')raw=await extractPdf(file,token);
      else raw=await ocrImage(file,token);
      if(token!==analysisToken)return;
      $('c_rut_texto').value=raw;
      displayProposals(parseRut(raw));
      if(!Object.keys(parseRut(raw)).length)$('c_rut_reintentar').style.display='inline-flex';
    }catch(e){if(token!==analysisToken)return;
      readStatus('No se pudo leer el RUT automáticamente: '+(e.message||'error desconocido')+'. Puedes completar la ficha manualmente.');
      $('c_rut_reintentar').style.display='inline-flex';console.warn('Lectura RUT:',e);
    }finally{if(token===analysisToken)rutBusy=false;}
  }
  $('c_rut_archivo').addEventListener('change',function(){const file=this.files?.[0];if(!file)return;
    if(!(/\.pdf$/i.test(file.name)||/\.(png|jpe?g)$/i.test(file.name))){this.value='';stagedFile=null;status('Formato no admitido. Usa PDF, JPG o PNG.');return;}
    if(file.size>12*1024*1024){this.value='';stagedFile=null;status('El RUT no puede superar 12 MB.');return;}
    stagedFile=file;status('Leyendo temporalmente: '+file.name+'. El archivo no se almacenará.');
    analyzeFile(file);
  });
  $('c_rut_reintentar').addEventListener('click',()=>{if(stagedFile)analyzeFile(stagedFile);});
  $('c_rut_analizar').addEventListener('click',()=>displayProposals(parseRut($('c_rut_texto').value)));
  // No bloquear NIT ya existentes ni NIT escritos manualmente antes de importar.
  // Si el RUT ha detectado un DV incorrecto, impedir guardar ese NIT sin corrección.
  window.bmRutValidateCurrentNit=()=>{
    if(rutBusy){alert('La lectura del RUT todavía está en proceso. Revisa los datos cuando termine antes de guardar.');return false;}
    const current=$('c_nit').value.trim();
    if(proposedNit && current===proposedNit && nitWithDvIsValid(current)===false){
      alert('El NIT extraído tiene un dígito de verificación inconsistente. Compruébalo con el RUT antes de guardar.');
      return false;
    }
    return true;
  };
  // Funciones de prueba locales, no escriben en el almacenamiento de clientes.
  window.bmRutParseText=parseRut;
  window.bmRutParsePdfCoordinates=spatialDataFromPdfPage;
  window.bmRutValidateNit=nitWithDvIsValid;
})();
