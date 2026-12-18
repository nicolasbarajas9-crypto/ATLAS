import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const app=fs.readFileSync(new URL('../js/aplicacion.js',import.meta.url),'utf8'), helper=fs.readFileSync(new URL('../js/catalogo-r17.js',import.meta.url),'utf8');
const ctx=vm.createContext({console,Date});
vm.runInContext(helper,ctx);
const api=ctx.AtlasR17;
const canonicalSrc=app.slice(app.indexOf('  function bmCanonicalEquipmentType('),app.indexOf('  function bmFindChecklist('));
vm.runInContext('const bmCheckNorm=v=>String(v||"").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toUpperCase().replace(/[^A-Z0-9]+/g," ").trim();'+canonicalSrc,ctx);
const canon=ctx.bmCanonicalEquipmentType;
const all=api.mergeCatalog([],canon);
const match=api.searchModels(all,'RX Morita',canon,{'RAYOS X PANORAMICO':'RX PANORAMICO'});
const j=match.find(r=>r.modelo.includes('X-550'));
assert(j);assert.equal(j.invima,'2020EBC-0021516');assert.equal(j.invimaAnterior,'2010EBC-0005201');assert.equal(j.modeloTubo,'D-051');assert(!('serie' in j));assert(!('serieTubo' in j));
assert(api.searchModels(all,'NSK Profijet',canon,{'AEROPULIDOR':'PROFIJET PROFY JET'}).some(r=>r.modelo==='PMNG-B2'));
assert(api.searchModels(all,'CS8100',canon).some(r=>r.marca==='CARESTREAM'));
assert(api.searchModels(all,'RX',canon,{'RAYOS X PANORAMICO':'RX','RAYOS X PERIAPICAL':'RX','RAYOS X PORTATIL':'RX'}).length>=3);
const conflict=api.mergeCatalog([{nombre:'EQUIPO TEST',marca:'TEST',modelo:'A',invima:'2020DM-0001234',voltaje:'127'},{nombre:'EQUIPO TEST',marca:'TEST',modelo:'A',invima:'2021DM-0001234',voltaje:'220'}],canon).find(r=>r.marca==='TEST');assert.equal(conflict.invima,'');assert.equal(conflict.voltaje,'');assert(conflict._conflicts.includes('invima'));
const current=api.lookup(j.invima,new Date('2026-12-17T12:00:00'));assert.match(current[0].summary,/2030-04-14/);assert.match(current[0].summary,/no es verificación en tiempo real/);
assert.equal(api.lookup(j.invimaAnterior)[0].rows.length,0);
const unknown=api.lookup('2026DM-9999999');assert.match(unknown[0].summary,/Sin coincidencia exacta/);
assert.equal(api.lookup('NSK').length,0);
// Verify sanitized input contains no source-specific identifiers.
for(const m of api.models){for(const k of ['serie','serieTubo','serieCabezal','chasisSerie','codigo','cliente','nit','manifiesto','referencia','historial','telefonoRep','correoRep','foto'])assert(!(k in m),k);}
const html=app.slice(app.indexOf('  function bmOfficialVida('),app.indexOf('  function bmPrintInventoryExact('));ctx.eq={...j,serie:'PRUEBA-001'};
vm.runInContext(`const bmE=v=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;');const bmSafe=bmE,bmVal=v=>bmE(v)||'&nbsp;',bmHeaderSection=v=>'<th>'+v+'</th>',bmOfficialHeader=(title,pg,total)=>'<header>'+title+' '+pg+'/'+total+'</header>',atlasFileName=()=>'',bmOfficialPrint=(name,html)=>globalThis.printout=html;`+html+'\nbmOfficialVida(eq,[]);',ctx);
assert.match(ctx.printout,/Registro sanitario anterior \(histórico\).*2010EBC-0005201/);
assert.match(ctx.printout,/2020EBC-0021516/);assert.match(ctx.printout,/DATOS DEL TUBO Y GENERADOR RX/);assert.match(ctx.printout,/D-051/);assert.match(ctx.printout,/PRUEBA-001/);
assert.equal((ctx.printout.match(/<section class="printpage/g)||[]).length,2);

console.log(JSON.stringify({sourceRows:api.models.length,consolidatedModels:all.length,snapshotRows:api.registry.length,tests:['exact model','search RX','Profijet NSK','two INVIMA','no copied serials','conflict blocking','exact registry lookup','unknown registry','2-page markup','RX tube fields'],status:'PASS'}));
