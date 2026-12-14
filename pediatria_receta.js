/* ============================================================
   IASYN 2 · pediatria_receta.js · 1.0.0 (14/12/2026) · versión del sistema 2.30.0
   AYUDA DE DOSIS PARA RECETAS DE MENORES DE 18 AÑOS.
   - Solo trabaja si el paciente activo es menor de 18 y el interruptor
     «Recetas de menores» (Configuración) está encendido. Adultos: no hace nada.
   - SOLO SUGIERE. Nunca escribe en el medicamento, la cantidad ni las
     indicaciones: el médico decide y edita todo.
   - Avisos suaves: NUNCA bloquean guardar ni imprimir.
   - El peso NO se imprime: queda solo en pantalla.
   - Registro: si el médico lo pide, se guarda dentro del medicamento de la
     receta (campo «ped»), sin cambiar el script de Google.
   - Usa la tabla pediatria_dosis.js (POR VALIDAR POR LA DOCTORA).
   - Datos solo del paciente abierto: al cambiar de paciente se limpia todo.
   Para quitarlo: borrar su <script>. La receta sigue funcionando igual.
============================================================ */
(function(){
'use strict';
if(window.IasynPedReceta)return;
const VERSION='1.0.0';
const txt=v=>String(v??'').trim();
const esc=v=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;');
const num=v=>{const n=Number(String(v??'').replace(',','.'));return Number.isFinite(n)?n:NaN};
const f1=n=>Number.isFinite(n)?(Math.round(n*10)/10).toLocaleString('es-EC',{maximumFractionDigits:1}):'—';
let estado={id_paciente:'',peso:'',pesoOrigen:'',filaAbierta:-1};

function moduloActivo(){try{if(window.AuroModulos&&typeof window.AuroModulos.activo==='function')return window.AuroModulos.activo('recetas_menores')!==false}catch(_){}return true}
function paciente(){try{if(typeof window.getPacienteActivo==='function')return window.getPacienteActivo()||null}catch(_){}return null}
function fechaPartes(v){const r=txt(v);let m=r.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return{y:+m[1],m:+m[2],d:+m[3]};m=r.match(/^(\d{2})\/(\d{2})\/(\d{4})/);if(m)return{y:+m[3],m:+m[2],d:+m[1]};return null}
function hoy(){const x=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Guayaquil',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).reduce((a,p)=>{a[p.type]=p.value;return a},{});return{y:+x.year,m:+x.month,d:+x.day}}
function edad(fn,ref){
  const n=fechaPartes(fn),f=fechaPartes(ref)||hoy();if(!n)return null;
  let a=f.y-n.y,m=f.m-n.m,d=f.d-n.d;if(d<0){m--;d+=new Date(Date.UTC(f.y,f.m-1,0)).getUTCDate()}if(m<0){a--;m+=12}
  if(a<0||a>130)return null;const pl=(k,u,v)=>k+' '+(k===1?u:v);
  const texto=a===0?(m===0?pl(d,'día','días'):pl(m,'mes','meses')):a<5?pl(a,'año','años')+(m?' '+pl(m,'mes','meses'):''):a+' años';
  return{anios:a,meses:m,dias:d,mesesTotales:a*12+m,texto}
}
function contexto(){
  if(!moduloActivo())return null;
  const p=paciente();if(!p)return null;
  const id=txt(p.id_paciente||p.id);if(!id)return null;
  const fecha=txt(document.getElementById('recFecha')?.value);
  const e=edad(p.fecha_nacimiento||p.fechaNacimiento||p.nacimiento,fecha);
  if(!e||e.anios>=18)return null;
  const rep=[p.representante_nombres,p.representante_apellidos].map(txt).filter(Boolean).join(' ');
  return{p,id,edad:e,representante:rep?rep+(txt(p.representante_parentesco)?` (${txt(p.representante_parentesco)})`:''):''}
}
function pesoPediatria(id){
  try{const d=window.AurosanaxPediatria&&typeof window.AurosanaxPediatria.datosReceta==='function'?window.AurosanaxPediatria.datosReceta({id_paciente:id}):null;const k=num(d&&d.peso_kg);return k>0?String(k):''}catch(_){return ''}
}
function editable(){const s=document.getElementById('auroRecetaEditorTratamiento');return !!s&&txt(s.getAttribute('data-mode'))!=='lectura'}
function filaActual(i){try{return typeof window.auroRecetaEditorObtenerFila==='function'?window.auroRecetaEditorObtenerFila(i):null}catch(_){return null}}
function regDe(fila){if(!fila||!fila.ped)return null;try{return typeof fila.ped==='string'?JSON.parse(fila.ped):fila.ped}catch(_){return null}}
function tabla(){const t=window.AURO_PED_DOSIS;return t&&Array.isArray(t.lista)?t:null}
function norm(v){return txt(v).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase()}

function css(){
  if(document.getElementById('iasynPedRxCSS'))return;
  const st=document.createElement('style');st.id='iasynPedRxCSS';
  st.textContent='#iasynPedRxCard{border:1px solid #fbcfe8;background:#fff7fb;border-radius:14px;padding:10px 12px;margin:0 0 10px}#iasynPedRxCard .ipr-fila{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;font-size:13px}#iasynPedRxCard .ipr-tit{font-weight:800;color:var(--iasyn-c1,#8b1e5a)}#iasynPedRxCard input{width:80px;padding:3px 6px;border:1px solid #e5e7eb;border-radius:8px}#iasynPedRxCard .ipr-nota{font-size:11.5px;color:#64748b;margin-top:4px}.ipr-aviso{font-size:12px;color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:4px 8px;margin-top:6px}.ipr-btn-dosis{font-size:12px;border:1px solid #fbcfe8;background:#fff;color:var(--iasyn-c1,#8b1e5a);border-radius:999px;padding:3px 10px;margin-top:6px}.ipr-estado{font-size:11.5px;color:#15803d;margin-left:8px}#iasynPedRxPanel{border:1px solid #e5e7eb;border-radius:12px;background:#fff;padding:10px 12px;margin-top:8px;font-size:13px}#iasynPedRxPanel select,#iasynPedRxPanel input[type=text]{padding:3px 6px;border:1px solid #e5e7eb;border-radius:8px;max-width:100%}#iasynPedRxPanel .ipr-calc div{margin:2px 0}#iasynPedRxPanel .ipr-fuente{font-size:11px;color:#64748b}#iasynPedRxPanel .ipr-acciones{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}';
  document.head.appendChild(st)
}
function quitar(){
  document.getElementById('iasynPedRxCard')?.remove();
  document.querySelectorAll('.ipr-fila-dosis').forEach(x=>x.remove());
}

/* Cálculo de la tabla: devuelve textos y rango diario en mg (si aplica). */
function calcular(d,kg,e){
  const out={lineas:[],diaMin:NaN,diaMax:NaN,tomaMax:NaN,avisos:[]};
  if(d.edadMinMeses&&e&&e.mesesTotales<d.edadMinMeses)out.avisos.push(`Según la tabla, ${d.med} no se usa en menores de ${d.edadMinMeses} meses.`);
  if(d.tipo==='fijo'){out.lineas.push(esc(d.texto));return out}
  if(d.tipo==='edad'){const b=(d.bandas||[]).find(x=>e&&e.mesesTotales>=x[0]&&e.mesesTotales<x[1]);out.lineas.push(b?`<b>Para su edad:</b> ${esc(b[2])}`:'La tabla no tiene dosis para esta edad.');if(!b)out.avisos.push('La tabla no tiene dosis para esta edad.');return out}
  if(!(kg>0)){out.lineas.push('Escriba el peso para ver la dosis.');return out}
  const u=d.unidad||'mg';
  if(d.tipo==='kg_dosis'){
    let a=d.min*kg,b=d.max*kg;if(d.maxDosisMg){a=Math.min(a,d.maxDosisMg);b=Math.min(b,d.maxDosisMg)}
    out.tomaMax=b;
    out.lineas.push(`<b>Por toma:</b> ${f1(a)}${a!==b?' a '+f1(b):''} ${u} ${esc(d.cada||'')}`);
    if(d.maxTomasDia){out.diaMin=a;out.diaMax=b*d.maxTomasDia;if(!/tomas al d/i.test(d.nota||''))out.lineas.push(`Máximo ${d.maxTomasDia} tomas al día.`)}
    if(d.maxDiaKg){out.diaMax=d.maxDiaKg*kg;out.lineas.push(`Máximo al día: ${f1(d.maxDiaKg*kg)} mg.`)}
    if(d.maxDosisMg)out.lineas.push(`Máximo por toma: ${f1(d.maxDosisMg)} mg.`);
    (d.ml||[]).forEach(([n,c])=>out.lineas.push(`· ${esc(n)}: ${f1(a/c)}${a!==b?' a '+f1(b/c):''} mL por toma`));
  }else if(d.tipo==='kg_dia'){
    let a=d.min*kg,b=d.max*kg;if(d.maxDiaMg){a=Math.min(a,d.maxDiaMg);b=Math.min(b,d.maxDiaMg)}
    const t=d.tomas||1;out.diaMin=a;out.diaMax=b;out.tomaMax=b/t;
    out.lineas.push(`<b>Al día:</b> ${f1(a)}${a!==b?' a '+f1(b):''} mg`);
    out.lineas.push(t>1?`<b>Por toma:</b> ${f1(a/t)}${a!==b?' a '+f1(b/t):''} mg ${esc(d.cada||'')}`:`Una sola toma ${esc(d.cada||'')}.`);
    if(d.maxDiaMg)out.lineas.push(`Máximo al día: ${f1(d.maxDiaMg)} mg.`);
    (d.ml||[]).forEach(([n,c])=>out.lineas.push(`· ${esc(n)}: ${f1(a/t/c)}${a!==b?' a '+f1(b/t/c):''} mL por toma`));
  }
  if(d.nota)out.lineas.push(esc(d.nota));
  return out
}

function pintarPanel(i){
  const host=document.querySelector(`.ipr-fila-dosis[data-fila="${i}"]`);if(!host)return;
  document.getElementById('iasynPedRxPanel')?.remove();
  const c=contexto(),t=tabla(),fila=filaActual(i);if(!c||!fila)return;
  const reg=regDe(fila)||{};
  const pan=document.createElement('div');pan.id='iasynPedRxPanel';
  if(!t){pan.innerHTML='<div class="ipr-aviso">La tabla de dosis no está disponible. Puede escribir la receta normalmente.</div>';host.appendChild(pan);return}
  const sugerido=reg.tabla_id||(t.lista.find(d=>norm(fila.med)&&norm(fila.med).includes(norm(d.med).split(' ')[0]))||{}).id||'';
  pan.innerHTML=`<div class="ipr-fila"><b>Dosis sugerida para la fila ${i+1}</b><span class="ipr-fuente">(${esc(fila.med||'sin nombre')})</span></div>
    <div class="mt-1"><select id="iprMed"><option value="">— Elija de la tabla —</option>${t.lista.map(d=>`<option value="${esc(d.id)}" ${d.id===sugerido?'selected':''}>${esc(d.med)} · ${esc(d.uso)}</option>`).join('')}</select></div>
    <div class="ipr-calc mt-1" id="iprCalc"></div>
    <div class="ipr-acciones"><label>Lo que usted escribió: <input type="text" id="iprMgToma" placeholder="mg por toma" value="${esc(reg.escrito_mg_toma||'')}" style="width:110px"></label><label><input type="text" id="iprTomas" placeholder="tomas/día" value="${esc(reg.escrito_tomas_dia||'')}" style="width:90px"></label></div>
    <div id="iprAvisos"></div>
    <div class="ipr-acciones"><label><input type="checkbox" id="iprConfirmo" ${reg.confirmado?'checked':''}> Revisé y confirmo la dosis</label>
      <button type="button" class="ipr-btn-dosis" id="iprGuardar" ${editable()?'':'disabled title="La receta está en modo lectura"'}>Guardar registro en esta fila</button>
      <button type="button" class="ipr-btn-dosis" id="iprCerrar">Cerrar</button></div>
    <div class="ipr-fuente mt-1">El sistema solo sugiere. La receta es decisión del médico. No se copia nada al medicamento. Tabla ${esc(t.version)} · ${esc(t.estado)}.</div>`;
  host.appendChild(pan);
  const recalcular=()=>{
    const d=t.lista.find(x=>x.id===pan.querySelector('#iprMed').value);const kg=num(estado.peso);
    const calc=d?calcular(d,kg,c.edad):{lineas:['Elija un medicamento de la tabla, o escriba la receta sin la tabla.'],avisos:[]};
    const av=[...calc.avisos];
    if(d&&d.tipo!=='fijo'&&d.tipo!=='edad'&&!(kg>0))av.push('Falta el peso: la dosis por kilo no se puede calcular.');
    const mg=num(pan.querySelector('#iprMgToma').value),tomas=num(pan.querySelector('#iprTomas').value);
    if(d&&mg>0&&Number.isFinite(calc.tomaMax)&&mg>calc.tomaMax*1.0001)av.push(`Lo escrito por toma (${f1(mg)} mg) pasa lo que sugiere la tabla (${f1(calc.tomaMax)} mg).`);
    if(d&&mg>0&&tomas>0&&Number.isFinite(calc.diaMax)&&mg*tomas>calc.diaMax*1.0001)av.push(`Al día suma ${f1(mg*tomas)} mg: pasa el máximo de la tabla (${f1(calc.diaMax)} mg).`);
    if(d&&d.maxTomasDia&&tomas>d.maxTomasDia)av.push(`La tabla indica máximo ${d.maxTomasDia} tomas al día.`);
    pan.querySelector('#iprCalc').innerHTML=calc.lineas.map(x=>`<div>${x}</div>`).join('')+(d?`<div class="ipr-fuente">Fuente: ${esc(d.fuente||'')}</div>`:'');
    pan.querySelector('#iprAvisos').innerHTML=av.map(x=>`<div class="ipr-aviso">⚠️ ${esc(x)}</div>`).join('');
    return{d,calc,av,mg,tomas,kg}
  };
  pan.querySelector('#iprMed').addEventListener('change',recalcular);
  pan.querySelector('#iprMgToma').addEventListener('input',recalcular);
  pan.querySelector('#iprTomas').addEventListener('input',recalcular);
  pan.querySelector('#iprCerrar').addEventListener('click',()=>{pan.remove();estado.filaAbierta=-1});
  pan.querySelector('#iprGuardar').addEventListener('click',()=>{
    if(!editable())return;
    const c2=contexto();if(!c2||c2.id!==c.id){pan.remove();return}
    const r=recalcular();
    const usuario=(()=>{for(const k of ['iasyn_seguridad_sesion','iasyn_seguridad_usuario']){try{const o=JSON.parse(sessionStorage.getItem(k)||'null');const n=txt(o?.nombre_completo||o?.nombre||o?.usuario||o?.usuario?.nombre);if(n)return n}catch(_){}}return ''})();
    const registro={v:VERSION,tabla_id:r.d?r.d.id:'',tabla_version:t.version,tabla_estado:t.estado,fuente:r.d?txt(r.d.fuente):'',
      peso_kg:r.kg>0?String(r.kg):'',peso_origen:estado.pesoOrigen,edad:c2.edad.texto,
      sugerido:r.d?r.calc.lineas.map(x=>x.replace(/<[^>]*>/g,'')).join(' | '):'',
      escrito_mg_toma:Number.isFinite(r.mg)&&r.mg>0?String(r.mg):'',escrito_tomas_dia:Number.isFinite(r.tomas)&&r.tomas>0?String(r.tomas):'',
      medicamento_escrito:txt(filaActual(i)?.med),avisos:r.av,confirmado:!!pan.querySelector('#iprConfirmo').checked,
      quien:usuario,cuando:new Date().toISOString(),id_paciente:c2.id};
    try{window.auroRecetaEditorSetDato(i,'ped',JSON.stringify(registro))}catch(_){}
    const est=host.querySelector('.ipr-estado');if(est)est.textContent=registro.confirmado?'✓ Dosis revisada y registrada':'Registro guardado (sin confirmar)';
    if(typeof window.auroAvisoPremiumV1==='function')window.auroAvisoPremiumV1('Registro de dosis guardado en la fila '+(i+1)+'. Se conserva al guardar la receta.');
  });
  recalcular();
}

function alRenderizar(){
  try{
    const c=contexto();
    if(!c){quitar();estado={id_paciente:'',peso:'',pesoOrigen:'',filaAbierta:-1};return}
    if(estado.id_paciente!==c.id){estado={id_paciente:c.id,peso:'',pesoOrigen:'',filaAbierta:-1};const pk=pesoPediatria(c.id);if(pk){estado.peso=pk;estado.pesoOrigen='pediatria'}}
    if(estado.peso&&!estado.pesoOrigen)estado.pesoOrigen='pediatria';
    css();
    const shell=document.getElementById('auroRecetaEditorTratamiento');if(!shell)return;
    let card=document.getElementById('iasynPedRxCard');
    if(!card){card=document.createElement('div');card.id='iasynPedRxCard';shell.parentNode.insertBefore(card,shell)}
    card.dataset.paciente=c.id;
    card.innerHTML=`<div class="ipr-fila"><span class="ipr-tit"><i class="bi bi-balloon-heart me-1"></i>Receta de menor</span><span>Edad: <b>${esc(c.edad.texto)}</b></span><span>Representante: <b>${esc(c.representante||'no registrado')}</b></span><label>Peso de hoy: <input type="text" id="iprPeso" inputmode="decimal" value="${esc(estado.peso)}"> kg</label></div>
      <div class="ipr-nota">El peso es solo para calcular la dosis: <b>no se imprime</b>. El sistema solo sugiere; la receta es decisión del médico.</div>
      ${estado.peso?'':'<div class="ipr-aviso">⚠️ Sin peso: la ayuda de dosis por kilo no puede calcular. Puede guardar e imprimir igual.</div>'}
      ${c.representante?'':'<div class="ipr-aviso">⚠️ Sin representante registrado en la ficha (se registra en Pediatría). Puede guardar e imprimir igual.</div>'}`;
    card.querySelector('#iprPeso').addEventListener('change',e=>{estado.peso=txt(e.target.value).replace(',','.');estado.pesoOrigen=estado.peso?'escrito_en_receta':'';alRenderizar()});
    document.querySelectorAll('#auroRecetaEditorBody tr.auro-rx-editor-detail').forEach((tr,i)=>{
      const td=tr.querySelector('td');if(!td||td.querySelector('.ipr-fila-dosis'))return;
      const reg=regDe(filaActual(i));
      const box=document.createElement('div');box.className='ipr-fila-dosis';box.dataset.fila=String(i);
      box.innerHTML=`<button type="button" class="ipr-btn-dosis"><i class="bi bi-calculator me-1"></i>Ver dosis sugerida</button><span class="ipr-estado">${reg?(reg.confirmado?'✓ Dosis revisada y registrada':'Registro guardado (sin confirmar)'):''}</span>`;
      box.querySelector('button').addEventListener('click',()=>{estado.filaAbierta=i;pintarPanel(i)});
      td.appendChild(box);
    });
    if(estado.filaAbierta>=0&&document.querySelector(`.ipr-fila-dosis[data-fila="${estado.filaAbierta}"]`))pintarPanel(estado.filaAbierta);
  }catch(e){console.warn('IASYN receta de menores:',e)}
}

window.IasynPedReceta={version:VERSION,alRenderizar,edad,contexto};
window.addEventListener('aurosanax:modulos-cambiados',()=>{try{alRenderizar()}catch(_){}});
})();
