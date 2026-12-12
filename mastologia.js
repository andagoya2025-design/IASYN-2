/* ============================================================
   IASYN 2 · adaptado de AUROSANAX CLINICAL ERP (11/12/2026)
   MÓDULO: MASTOLOGÍA
   Archivo: mastologia.js · Versión 1.0.0 · 03/12/2026
   Funciona igual que Obstetricia y Pediatría:
   - Una fila por atención (pestaña «mastologia», se crea sola con el SCRIB 93).
   - Candado: no guarda datos de otra consulta ni de otro paciente.
   - Limpieza al cambiar de paciente o de atención.
   - Guardado real: solo dice «guardado» si el servidor lo confirma.
   - Atención finalizada: corrección con motivo (decide el servidor, igual que Plan).
   - VELOCIDAD: no lee nada hasta que se abre la pestaña Mastología,
     se imprime el informe o se abre la vista integral.
   No repite datos de otros módulos:
   - Menarquia, menopausia, gestas, lactancia, hormonas, mamografías previas:
     Antecedentes gineco-obstétricos (aquí solo se muestran).
   - Cáncer de mama u ovario en la familia y BRCA: Antecedentes familiares.
   - Diagnóstico, plan, receta, órdenes y certificados: sus propios módulos.
   El aviso BI-RADS 4–5 y el recordatorio de tamizaje son SOLO AVISOS:
   la decisión siempre la toma la doctora.
============================================================ */
(function(){
'use strict';
const MODULO='AUROSANAX_MASTOLOGIA_V1';
const VERSION='20261203_mastologia_v1_0_0';
let registroActual=null,cargando=false,guardando=false,ultimoIdAtencion='',idAtencionLeida='',contextoSeleccionado=null;
let cambiosUsuario=false,firmaBase='',cargaSeq=0,errorBoton='',hallazgos=[],estudios=[],lecturaEnCurso=null;
const $=id=>document.getElementById(id),txt=v=>String(v??'').trim();
function esc(v){return txt(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;')}
function fechaHoy(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function horaActual(){const d=new Date();return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`}
function parseJSON(v,d){if(v==null||v==='')return d;if(typeof v==='object')return v;try{return JSON.parse(v)}catch(_){return d}}
function fechaISO(v){const s=txt(v);let m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return `${m[1]}-${m[2]}-${m[3]}`;m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);if(m)return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;return ''}
function fechaVer(v){const f=fechaISO(v);return f?f.split('-').reverse().join('/'):txt(v)}
/* Todos los controles se buscan SOLO dentro de #mastologia: nunca toca otros módulos. */
function ctl(id){const sec=$('mastologia');if(!sec)return null;return sec.querySelector('#'+id)}
function getV(id){const e=ctl(id);if(!e)return '';return e.type==='checkbox'?!!e.checked:txt(e.value)}
function setV(id,v){const e=ctl(id);if(!e)return;if(e.type==='checkbox')e.checked=!!v;else e.value=v==null?'':v}
function setT(id,v,x='—'){const e=ctl(id);if(e)e.textContent=txt(v)||x}
function api(){try{return txt((typeof API_URL!=='undefined'&&API_URL)||window.API_URL||'')}catch(_){return txt(window.API_URL||'')}}
function usuarioActual(){try{const sg=window.AUROSANAX_SEGURIDAD;const u=sg&&typeof sg.obtenerUsuario==='function'?(sg.obtenerUsuario()||{}):{};const n=txt(u.nombre_completo||u.nombre||[u.nombres,u.apellidos].filter(Boolean).join(' ')||u.usuario||u.correo);if(n)return n}catch(_){}return 'AUROSANAX ERP'}
function tokenSesion(){try{const sg=window.AUROSANAX_SEGURIDAD;if(sg&&typeof sg.obtenerToken==='function')return txt(sg.obtenerToken())}catch(_){}try{return txt(sessionStorage.getItem('iasyn_seguridad_token')||sessionStorage.getItem('aurosanax_seguridad_token'))}catch(_){return ''}}
function moduloActivo(){try{return !window.AuroModulos||window.AuroModulos.activo('mastologia')}catch(_){return true}}
function pestanaAbierta(){return !!$('hc_mastologia')?.classList.contains('active')}

/* ---------------- Contexto: paciente y atención activos (igual que Pediatría) ---------------- */
function pacienteMaestroId(){const e=$('hcPacienteSelect');return{disponible:!!e,id:txt(e?.value)}}
function compatible(a){if(!a||typeof a!=='object'||!txt(a.id_atencion||a.id))return null;const m=pacienteMaestroId();if(!m.disponible)return a;if(!m.id)return null;const p=txt(a.id_paciente);if(p&&p!==m.id)return null;return a}
function leerAtencionesLocales(){for(const k of ['aurosanax_atenciones_local_v1','aurosanax_atenciones','atenciones']){try{const a=JSON.parse(localStorage.getItem(k)||'[]');if(Array.isArray(a)&&a.length)return a}catch(_){}}return []}
function resolverAtencion(){
  const m=pacienteMaestroId();if(m.disponible&&!m.id)return null;
  let a=compatible(contextoSeleccionado);if(a)return a;
  for(const o of [window.atencionActiva,window.atencionActual,window.currentAtencion,window.AURO_ATENCION_ACTIVA]){a=compatible(o);if(a)return a}
  try{if(typeof window.getAtencionActiva==='function'){a=compatible(window.getAtencionActiva());if(a)return a}}catch(_){}
  const id=[window.atencionActivaId,window.idAtencionActiva,sessionStorage.getItem('aurosanax_id_atencion_activa'),sessionStorage.getItem('aurosanax_id_atencion_seleccionada'),localStorage.getItem('aurosanax_id_atencion_activa')].map(txt).find(Boolean)||'';
  if(id){a=compatible(leerAtencionesLocales().find(x=>txt(x.id_atencion||x.id)===id));if(a)return a;if(!m.disponible)return{id_atencion:id}}
  return null
}
function resolverPaciente(a){
  const m=pacienteMaestroId();const id=m.disponible?m.id:txt(a?.id_paciente);if(!id)return null;
  try{if(typeof window.getPacienteActivo==='function'){const p=window.getPacienteActivo();if(p&&txt(p.id_paciente||p.id)===id)return p}}catch(_){}
  for(const l of [window.patients,window.pacientes,window.pacientesData,window.listaPacientes]){if(!Array.isArray(l))continue;const p=l.find(x=>txt(x.id_paciente||x.id)===id);if(p)return p}
  try{if(typeof patients!=='undefined'&&Array.isArray(patients)){const p=patients.find(x=>txt(x.id_paciente||x.id)===id);if(p)return p}}catch(_){}
  return{id_paciente:id}
}
function contextoActual(){
  const a=resolverAtencion(),p=resolverPaciente(a);
  return{atencion:a,paciente:p,id_atencion:txt(a?.id_atencion||a?.id),numero_consulta:a?.numero_consulta||'',
    id_paciente:txt(a?.id_paciente||p?.id_paciente||p?.id),
    nombre_paciente:txt(p?.nombre_completo||`${txt(p?.nombres)} ${txt(p?.apellidos)}`.trim()||a?.nombre_paciente),
    id_historia:txt(a?.id_historia||window.idHistoriaActual||window.historiaActual?.id_historia||sessionStorage.getItem('aurosanax_id_historia_activa')),
    id_medico:txt(a?.id_medico),nombre_medico:txt(a?.nombre_medico),estado_atencion:txt(a?.estado_atencion),
    fecha_atencion:txt(a?.fecha_atencion||a?.fecha).slice(0,10)||fechaHoy(),hora_atencion:txt(a?.hora_atencion)||horaActual(),tipo_atencion:txt(a?.tipo_atencion)}
}
function edadAnios(c){
  const n=fechaISO((c.paciente||{}).fecha_nacimiento||$('hcNacimiento')?.value),f=fechaISO(c.fecha_atencion)||fechaHoy();if(!n)return null;
  const a=new Date(n+'T12:00:00'),b=new Date(f+'T12:00:00');if(isNaN(a)||isNaN(b)||b<a)return null;
  let y=b.getFullYear()-a.getFullYear();if(b.getMonth()<a.getMonth()||(b.getMonth()===a.getMonth()&&b.getDate()<a.getDate()))y--;return y
}

/* ---------------- Antecedentes que ya existen (solo se MUESTRAN) ---------------- */
function historiaDe(c){
  const ok=x=>x&&typeof x==='object'&&(!c.id_historia||txt(x.id_historia||x.id)===c.id_historia)&&(!c.id_paciente||!txt(x.id_paciente)||txt(x.id_paciente)===c.id_paciente);
  for(const h of [window.historiaActiva,window.historiaActual,window.currentHistoria])if(ok(h)&&txt(h.id_historia||h.id))return h;
  const listas=[window.historiasClinicas,window.historias];try{if(typeof historiasClinicas!=='undefined')listas.push(historiasClinicas)}catch(_){}
  for(const l of listas){if(!Array.isArray(l))continue;const h=l.find(x=>c.id_historia?txt(x.id_historia||x.id)===c.id_historia:txt(x.id_paciente)===c.id_paciente);if(h)return h}
  return {}
}
const RIESGO_FAMILIAR=/mama|ovario|brca/i;
function antecedentesRiesgo(c){
  const out=[];
  /* 1) Lo que está en pantalla en Antecedentes (si la doctora acaba de escribirlo). */
  try{document.querySelectorAll('#hc_antecedentes .hcFamiliarPatParentesco').forEach(i=>{const k=txt(i.dataset.patologiaFamiliar);const d=document.querySelector(`#hc_antecedentes .hcFamiliarPatDetalle[data-patologia-familiar="${(window.CSS&&CSS.escape)?CSS.escape(k):k}"]`);const pa=txt(i.value),de=txt(d?.value);if((pa||de)&&(RIESGO_FAMILIAR.test(k)||(/oncol/i.test(k)&&RIESGO_FAMILIAR.test(de))))out.push(`${k}: ${[pa,de].filter(Boolean).join(' · ')}`)})}catch(_){}
  /* 2) Lo guardado en la historia clínica. */
  if(!out.length){
    const h=historiaDe(c);const raw=txt(h.antecedentes_familiares).replace(/^AUROSANAX_ANT_FAMILIARES_V1::/,'');const o=parseJSON(raw,null);
    if(o&&Array.isArray(o.patologicos))o.patologicos.forEach(p=>{const k=txt(p.patologia||p.nombre),de=txt(p.detalle);if(RIESGO_FAMILIAR.test(k)||(/oncol/i.test(k)&&RIESGO_FAMILIAR.test(de)))out.push(`${k}: ${[txt(p.parentesco),de].filter(Boolean).join(' · ')}`)});
    else if(raw&&RIESGO_FAMILIAR.test(raw))out.push(raw.slice(0,200));
  }
  return out
}
function antecedentesGineco(c){
  const h=historiaDe(c),out=[];const raw=txt(h.antecedentes_gineco_obstetricos||h.antecedentes_ginecologicos||'');const o=parseJSON(raw.replace(/^[A-Z_0-9]+::/,''),null);
  const pick=(k,l)=>{const v=o&&o[k];if(!v)return;const t=typeof v==='object'?[v.detalle,v.resultado,v.fecha,v.valor].map(txt).filter(Boolean).join(' · '):txt(v);if(t)out.push(`${l}: ${t}`)};
  if(o&&typeof o==='object'){pick('menarquia','Menarquia');pick('menopausia','Menopausia');pick('terapia_hormonal','Terapia hormonal');pick('mamografia','Mamografía previa');pick('eco_mamario','Eco mamario previo')}
  return out
}

/* ---------------- Aviso BI-RADS y tamizaje (solo avisos) ---------------- */
const BIRADS={'0':'Incompleto: necesita estudios adicionales','1':'Negativo','2':'Hallazgo benigno','3':'Probablemente benigno: control corto (alrededor de 6 meses)','4':'Sospechoso: valorar biopsia','4A':'Baja sospecha: valorar biopsia','4B':'Sospecha intermedia: valorar biopsia','4C':'Alta sospecha: valorar biopsia','5':'Muy sugestivo de malignidad: valorar biopsia y referencia','6':'Malignidad confirmada por biopsia'};
function nivelBirads(v){const s=txt(v).toUpperCase();if(!s)return -1;const n=parseInt(s,10);return isNaN(n)?-1:n+(/[ABC]$/.test(s)?({A:.1,B:.2,C:.3})[s.slice(-1)]:0)}
function biradsMayor(){let m='';estudios.forEach(e=>{if(nivelBirads(e.birads)>nivelBirads(m))m=txt(e.birads).toUpperCase()});return m}
function ultimaMamografia(){return estudios.filter(e=>/mamograf/i.test(e.tipo)&&fechaISO(e.fecha)).map(e=>fechaISO(e.fecha)).sort().pop()||''}
function textoAvisoBirads(){const b=biradsMayor(),n=nivelBirads(b);if(n<0)return '';if(n>=4&&n<6)return `BI-RADS ${b}: ${BIRADS[b]||BIRADS[String(Math.floor(n))]}. Es solo un aviso: la conducta la decide la doctora.`;return `BI-RADS ${b}: ${BIRADS[b]||''}`}
function estadoTamizaje(c){
  const e=edadAnios(c);if(e==null)return '';
  if(e<40)return '';
  const u=ultimaMamografia();const ref=fechaISO(c.fecha_atencion)||fechaHoy();
  let meses=null;if(u){const a=new Date(u+'T12:00:00'),b=new Date(ref+'T12:00:00');meses=(b.getFullYear()-a.getFullYear())*12+(b.getMonth()-a.getMonth())}
  const tm=n=>n===1?'1 mes':`${n} meses`;
  if(e>=50&&e<=69){if(meses==null)return 'Tamizaje MSP (50 a 69 años, mamografía cada 2 años): no hay mamografía registrada en esta consulta.';if(meses>24)return `Tamizaje MSP: la última mamografía registrada fue hace ${tm(meses)} (más de 2 años).`;return `Tamizaje MSP al día: mamografía hace ${tm(meses)}.`}
  return e<50?'Fuera del rango de tamizaje del MSP (50 a 69 años): valorar según riesgo.':'Mayor de 69 años: el tamizaje se decide según cada paciente.'
}

/* ---------------- Pantalla ---------------- */
const INSPECCION=['Normal','Asimetría','Retracción de piel','Retracción del pezón','Piel de naranja','Eritema','Ulceración','Cicatriz'];
const CONSISTENCIA=['Blanda','Elástica','Firme','Dura','Quística'];
const SECRECION=['No','Serosa','Láctea','Verdosa','Purulenta','Sanguinolenta','Serosanguinolenta'];
const AXILA=['No palpables','Palpables móviles','Palpables fijos','Conglomerado'];
function sel(id,opts,ph='No registrado'){return `<select id="${id}" class="form-select"><option value="">${esc(ph)}</option>${opts.map(o=>`<option>${esc(o)}</option>`).join('')}</select>`}
function estilos(){if($('auroMastologiaCSS'))return;const s=document.createElement('style');s.id='auroMastologiaCSS';s.textContent=`
#mastologia .mas-shell{display:grid;gap:16px;grid-template-columns:minmax(0,1fr)}
#mastologia .mas-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding-bottom:14px;border-bottom:1px solid #e5e7eb}
#mastologia .mas-head h4{margin:0;font-weight:900}#mastologia .mas-head p{margin:4px 0 0;color:#6b7280}
#mastologia .mas-record{font-size:12px;color:#475569;font-weight:750;max-width:340px;text-align:right}
#mastologia .mas-record.saved{color:#166534;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:8px 10px}
#mastologia .mas-context{border:1px solid #fbcfe8;background:linear-gradient(135deg,#fdf2f8,#fff);border-radius:20px;padding:14px}
#mastologia .mas-grid4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
#mastologia .mas-item{border:1px solid #e5e7eb;background:#fff;border-radius:14px;padding:10px;min-width:0}
#mastologia .mas-item small{display:block;color:#6b7280;text-transform:uppercase;font-size:10px;font-weight:850}#mastologia .mas-item b{font-size:13px;word-break:break-word}
#mastologia .mas-panel{border:1px solid #e5e7eb;border-radius:20px;padding:16px;background:#fff;min-width:0}
#mastologia .mas-title{font-weight:900;margin-bottom:12px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}#mastologia .mas-title i{color:#be185d}
#mastologia .mas-title .mas-note{font-weight:650;font-size:12px;color:#64748b;margin-left:auto}
#mastologia .mas-alert{display:none;border-radius:14px;padding:11px 12px;font-weight:700}
#mastologia .mas-alert.show{display:block}#mastologia .mas-alert.warn{background:#fff7ed;color:#9a3412}#mastologia .mas-alert.danger{background:#fef2f2;color:#991b1b;border:1px solid #fecaca}#mastologia .mas-alert.info{background:#eff6ff;color:#1e40af}#mastologia .mas-alert.ok{background:#f0fdf4;color:#166534}
#mastologia .mas-status{display:none;border-radius:16px;padding:13px 15px;font-weight:700}#mastologia .mas-status.success{display:block;background:#f0fdf4;color:#166534;border:1px solid #bbf7d0}#mastologia .mas-status.error{display:block;background:#fef2f2;color:#991b1b;border:1px solid #fecaca}#mastologia .mas-status.info{display:block;background:#eff6ff;color:#1e40af;border:1px solid #bfdbfe}
#mastologia .mas-leido{border:1px dashed #cbd5e1;background:#f8fafc;border-radius:14px;padding:10px 12px;font-size:13px;color:#334155}
#mastologia .mas-leido ul{margin:4px 0 0;padding-left:18px}
#mastologia .mas-mapa{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
#mastologia .mas-mama{border:1px solid #f1f5f9;border-radius:16px;padding:8px;text-align:center;background:#fff}
#mastologia .mas-mama svg{width:100%;max-width:260px;height:auto;cursor:crosshair;touch-action:manipulation}
#mastologia .mas-mama b{display:block;font-size:13px;margin-bottom:4px}
#mastologia .mas-tabla-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}
#mastologia .mas-tabla{width:100%;font-size:13px;min-width:760px}#mastologia .mas-tabla th{font-size:11px;color:#64748b;text-transform:uppercase}
#mastologia .mas-tabla td,#mastologia .mas-tabla th{padding:6px;border-bottom:1px solid #f1f5f9;vertical-align:middle}
#mastologia .mas-tabla .form-control,#mastologia .mas-tabla .form-select{min-height:38px;font-size:13px}
#mastologia .mas-soft{background:#fff;border:1px solid #cbd5e1;border-radius:11px;padding:8px 12px;font-weight:700;font-size:13px;min-height:40px}
#mastologia .mas-muted{color:#64748b;font-size:12px}
#mastologia .mas-num{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;background:#be185d;color:#fff;font-size:12px;font-weight:800}
#mastologia .module-patient-card:empty{display:none}
#mastologia .mas-barra{position:sticky;bottom:12px;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border-radius:18px;background:rgba(255,255,255,.94);backdrop-filter:blur(8px);border:1px solid #fbcfe8;box-shadow:0 14px 32px rgba(190,24,93,.12)}
#mastologia .mas-barra-estado{font-size:13px;font-weight:750;color:#475569}#mastologia .mas-barra-estado.pendiente{color:#b45309}
#mastologia .mas-barra-botones{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}
#mastologia #masBtnGuardar{min-width:190px}
#mastologia #masBtnGuardar.mas-ok{background:#15803d!important;border-color:#15803d!important;color:#fff!important}
#mastologia #masBtnGuardar.mas-err{background:#b91c1c!important;border-color:#b91c1c!important;color:#fff!important}
@media(min-width:761px){#mastologia .mas-barra{margin-right:150px}}
@media(max-width:760px){#mastologia .mas-head{display:block}#mastologia .mas-record{text-align:left;max-width:none;margin-top:8px}#mastologia .mas-grid4{grid-template-columns:1fr 1fr}#mastologia .mas-mapa{grid-template-columns:1fr}#mastologia .mas-barra{flex-direction:column;align-items:stretch;bottom:8px}#mastologia .mas-barra-botones button{flex:1}}
`;document.head.appendChild(s)}
function ladoHTML(l,L){return `<div class="col-md-6"><div class="mas-panel" style="padding:12px"><div class="mas-title" style="margin-bottom:8px"><i class="bi bi-circle-half"></i>Mama ${L}</div><div class="row g-2">
<div class="col-12"><label class="form-label fw-bold">Inspección</label>${sel('masInsp'+l,INSPECCION)}</div>
<div class="col-6"><label class="form-label fw-bold">Pezón</label>${sel('masPezon'+l,['Normal','Invertido de siempre','Retraído reciente','Eccema / costra','Fisura'])}</div>
<div class="col-6"><label class="form-label fw-bold">Secreción</label>${sel('masSec'+l,SECRECION)}</div>
<div class="col-12"><label class="form-label fw-bold">Axila</label>${sel('masAxila'+l,AXILA)}</div></div></div></div>`}
function renderizar(){
  const sec=$('mastologia');if(!sec)return false;estilos();if(ctl('masBtnGuardar'))return true;
  sec.innerHTML=`<div class="cardx p-4 mas-shell">
<div class="mas-head"><div><h4><i class="bi bi-gender-female me-2"></i>Mastología</h4><p>Registro por atención. Los antecedentes vienen de Antecedentes; diagnóstico, plan, receta y órdenes, de sus módulos.</p></div><div id="masEstadoRegistro" class="mas-record">Consulta — · Sin registro de Mastología</div></div>
<div class="module-patient-card" data-module-patient="Mastología"></div>
<div id="masAlertaAtencion" class="mas-alert warn"><i class="bi bi-exclamation-triangle me-1"></i>Debe seleccionar paciente e iniciar una atención.</div>
<div class="mas-context"><div class="mas-grid4"><div class="mas-item"><small>Paciente</small><b id="masCtxPaciente">—</b></div><div class="mas-item"><small>Edad</small><b id="masCtxEdad">—</b></div><div class="mas-item"><small>Consulta</small><b id="masCtxConsulta">—</b></div><div class="mas-item"><small>BI-RADS mayor</small><b id="masCtxBirads">—</b></div></div></div>
<div id="masEstadoModulo" class="mas-status"></div>
<div id="masAvisoBirads" class="mas-alert danger"></div>
<div id="masAvisoTamizaje" class="mas-alert info"></div>

<div class="mas-panel"><div class="mas-title"><i class="bi bi-clipboard-heart"></i>Motivo y riesgo<span class="mas-note">Los antecedentes se escriben en Antecedentes</span></div><div class="row g-3">
<div class="col-md-4"><label class="form-label fw-bold">Motivo de la consulta mamaria</label>${sel('masMotivo',['Tamizaje / control','Nódulo palpable','Dolor mamario','Secreción por el pezón','Cambios de piel o pezón','Seguimiento de BI-RADS','Seguimiento de cáncer de mama','Otro'],'Seleccionar')}</div>
<div class="col-md-5"><label class="form-label fw-bold">Detalle</label><input id="masMotivoDetalle" class="form-control" placeholder="Ej. nódulo en mama derecha desde hace 2 meses"></div>
<div class="col-md-3"><label class="form-label fw-bold">Radioterapia de tórax previa</label>${sel('masRadioterapia',['No','Sí, antes de los 30 años','Sí, después de los 30 años'])}</div>
<div class="col-12"><div class="mas-leido" id="masRiesgoLeido"></div></div></div></div>

<div class="mas-panel"><div class="mas-title"><i class="bi bi-bullseye"></i>Mapa de las mamas<span class="mas-note">Toque la mama para marcar un hallazgo (posición horaria y distancia al pezón)</span></div>
<div class="mas-mapa"><div class="mas-mama"><b>Mama derecha</b><svg id="masSvgD" data-lado="Derecha" viewBox="0 0 220 220" role="img" aria-label="Mama derecha"></svg></div><div class="mas-mama"><b>Mama izquierda</b><svg id="masSvgI" data-lado="Izquierda" viewBox="0 0 220 220" role="img" aria-label="Mama izquierda"></svg></div></div>
<div class="mas-tabla-scroll mt-3"><table class="mas-tabla"><thead><tr><th>#</th><th>Lado</th><th>Hora</th><th>Al pezón (cm)</th><th>Tamaño (cm)</th><th>Consistencia</th><th>Movilidad</th><th>Dolor</th><th>Nota</th><th></th></tr></thead><tbody id="masHallazgosBody"></tbody></table></div>
<div class="mt-2 d-flex gap-2 flex-wrap"><button type="button" class="mas-soft" id="masAgregarHallazgo"><i class="bi bi-plus-lg me-1"></i>Agregar hallazgo</button><span class="mas-muted align-self-center" id="masHallazgosVacio">Sin hallazgos marcados (examen sin masas palpables si así lo indica la doctora).</span></div></div>

<div class="mas-panel"><div class="mas-title"><i class="bi bi-hand-index"></i>Inspección, pezón y axila</div><div class="row g-3">${ladoHTML('D','derecha')}${ladoHTML('I','izquierda')}
<div class="col-md-6"><label class="form-label fw-bold">Fosa supraclavicular</label>${sel('masSupraclavicular',['Sin adenopatías','Adenopatía derecha','Adenopatía izquierda','Adenopatías bilaterales'])}</div></div></div>

<div class="mas-panel"><div class="mas-title"><i class="bi bi-image"></i>Mamografía y ecografía<span class="mas-note">BI-RADS 0 a 6 · densidad a a d (solo mamografía)</span></div>
<div class="mas-tabla-scroll"><table class="mas-tabla"><thead><tr><th>Estudio</th><th>Fecha</th><th>Lado</th><th>BI-RADS</th><th>Densidad</th><th>Resultado / nota</th><th></th></tr></thead><tbody id="masEstudiosBody"></tbody></table></div>
<div class="mt-2"><button type="button" class="mas-soft" id="masAgregarEstudio"><i class="bi bi-plus-lg me-1"></i>Agregar estudio</button></div></div>

<div class="mas-panel"><div class="mas-title"><i class="bi bi-eyedropper"></i>Biopsia e histopatología<span class="mas-note">Llenar solo si se hizo</span></div><div class="row g-3">
<div class="col-md-3"><label class="form-label fw-bold">Fecha</label><input id="masBiopsiaFecha" type="date" class="form-control"></div>
<div class="col-md-3"><label class="form-label fw-bold">Lado</label>${sel('masBiopsiaLado',['Derecha','Izquierda','Ambas'])}</div>
<div class="col-md-3"><label class="form-label fw-bold">Tipo</label>${sel('masBiopsiaTipo',['Aguja gruesa (BAG / core)','Aguja fina (BAAF)','Estereotáxica','Guiada por ecografía','Escisional','Otra'])}</div>
<div class="col-md-3"><label class="form-label fw-bold">Receptores (RE / RP / HER2 / Ki-67)</label><input id="masReceptores" class="form-control" placeholder="Ej. RE+ RP+ HER2- Ki-67 15%"></div>
<div class="col-12"><label class="form-label fw-bold">Resultado de histopatología</label><textarea id="masBiopsiaResultado" class="form-control" rows="2" placeholder="Tipo histológico, grado, márgenes…"></textarea></div></div></div>

<div class="mas-panel"><div class="mas-title"><i class="bi bi-chat-square-text"></i>Impresión mastológica</div><div class="row g-3">
<div class="col-md-9"><label class="form-label fw-bold">Impresión y observaciones</label><textarea id="masImpresion" class="form-control" rows="3" placeholder="El diagnóstico CIE-10, el plan y las órdenes se registran en sus módulos."></textarea></div>
<div class="col-md-3"><label class="form-label fw-bold">Próximo control mamario</label><input id="masProximoControl" type="date" class="form-control"></div></div></div>

<div class="mas-barra"><div id="masEstadoBarra" class="mas-barra-estado">Sin cambios por guardar</div><div class="mas-barra-botones">
<button type="button" class="mas-soft" id="masBtnDocumentos" title="Fotos y PDF de esta atención"><i class="bi bi-paperclip me-1"></i>Documentos e imágenes</button>
<button type="button" class="mas-soft" id="masBtnWhatsapp"><i class="bi bi-whatsapp me-1"></i>WhatsApp</button>
<button type="button" class="mas-soft" id="masBtnImprimir"><i class="bi bi-printer me-1"></i>Informe de Mastología</button>
<button type="button" class="btn btn-primary" id="masBtnGuardar"><i class="bi bi-save me-1"></i>Guardar Mastología</button></div></div>
</div>`;
  pintarMapa();
  sec.addEventListener('input',marcarCambio);sec.addEventListener('change',marcarCambio);
  ctl('masAgregarHallazgo').addEventListener('click',()=>{hallazgos.push({lado:'Derecha',hora:'',distancia_cm:'',tamano_cm:'',consistencia:'',movilidad:'',dolor:'',nota:''});pintarHallazgos();marcarCambio()});
  ctl('masAgregarEstudio').addEventListener('click',()=>{estudios.push({tipo:'Mamografía',fecha:'',lado:'Bilateral',birads:'',densidad:'',nota:''});pintarEstudios();marcarCambio()});
  ['masSvgD','masSvgI'].forEach(id=>ctl(id).addEventListener('click',clicMapa));
  ctl('masBtnGuardar').addEventListener('click',guardar);
  ctl('masBtnImprimir').addEventListener('click',imprimir);
  ctl('masBtnWhatsapp').addEventListener('click',whatsapp);
  ctl('masBtnDocumentos').addEventListener('click',()=>{try{const b=[...document.querySelectorAll('.clinical-tabs button')].find(x=>(x.getAttribute('onclick')||'').includes("'hc_docs'"));if(typeof window.showClinicalTab==='function')window.showClinicalTab('hc_docs',b)}catch(_){}});
  return true
}

/* ---------------- Mapa (dibujo simple, sin datos de otros módulos) ---------------- */
const R=88,CX=110,CY=110,CM_MAX=8;
function punto(h,d){const ang=(Number(h)%12)*Math.PI/6;const r=Math.min(Math.max(Number(String(d).replace(',','.'))||0,0),CM_MAX)/CM_MAX*R;return{x:CX+r*Math.sin(ang),y:CY-r*Math.cos(ang)}}
function pintarMapa(){
  ['D','I'].forEach(l=>{const svg=ctl('masSvg'+l);if(!svg)return;const lado=l==='D'?'Derecha':'Izquierda';
    let h=`<circle cx="${CX}" cy="${CY}" r="${R}" fill="#fdf2f8" stroke="#f9a8d4" stroke-width="2"/><circle cx="${CX}" cy="${CY}" r="${R/2}" fill="none" stroke="#fbcfe8" stroke-dasharray="4 4"/><circle cx="${CX}" cy="${CY}" r="9" fill="#f472b6"/>`;
    for(let i=1;i<=12;i++){const p=punto(i,CM_MAX+1.4);h+=`<text x="${p.x}" y="${p.y+4}" text-anchor="middle" font-size="11" fill="#64748b">${i}</text>`}
    hallazgos.forEach((f,i)=>{if(f.lado!==lado||!txt(f.hora))return;const p=punto(f.hora,txt(f.distancia_cm)||4);h+=`<circle cx="${p.x}" cy="${p.y}" r="10" fill="#be185d"/><text x="${p.x}" y="${p.y+4}" text-anchor="middle" font-size="11" fill="#fff" font-weight="700">${i+1}</text>`});
    svg.innerHTML=h})
}
function clicMapa(ev){
  const svg=ev.currentTarget,r=svg.getBoundingClientRect();if(!r.width)return;
  const x=(ev.clientX-r.left)/r.width*220-CX,y=(ev.clientY-r.top)/r.height*220-CY;const dist=Math.sqrt(x*x+y*y);if(dist>R+6)return;
  let ang=Math.atan2(x,-y);if(ang<0)ang+=2*Math.PI;let hora=Math.round(ang/(Math.PI/6))%12;if(hora===0)hora=12;
  const cm=dist<14?0:Math.round(dist/R*CM_MAX*2)/2;
  hallazgos.push({lado:svg.dataset.lado,hora:String(hora),distancia_cm:String(cm).replace('.',','),tamano_cm:'',consistencia:'',movilidad:'',dolor:'',nota:''});
  pintarHallazgos();marcarCambio();
  try{const filas=ctl('masHallazgosBody').querySelectorAll('tr');filas[filas.length-1]?.querySelector('[data-k="tamano_cm"]')?.focus()}catch(_){}
}
function opciones(lista,v,ph=''){return `<option value="">${esc(ph)}</option>`+lista.map(o=>`<option ${txt(o)===txt(v)?'selected':''}>${esc(o)}</option>`).join('')}
function pintarHallazgos(){
  const tb=ctl('masHallazgosBody');if(!tb)return;
  tb.innerHTML=hallazgos.map((f,i)=>`<tr data-i="${i}"><td><span class="mas-num">${i+1}</span></td>
<td><select class="form-select" data-k="lado">${opciones(['Derecha','Izquierda'],f.lado)}</select></td>
<td><select class="form-select" data-k="hora">${opciones(['1','2','3','4','5','6','7','8','9','10','11','12','Retroareolar'],f.hora,'—')}</select></td>
<td><input class="form-control" data-k="distancia_cm" inputmode="decimal" value="${esc(f.distancia_cm)}"></td>
<td><input class="form-control" data-k="tamano_cm" inputmode="decimal" value="${esc(f.tamano_cm)}" placeholder="Ej. 1,5 x 1"></td>
<td><select class="form-select" data-k="consistencia">${opciones(CONSISTENCIA,f.consistencia,'—')}</select></td>
<td><select class="form-select" data-k="movilidad">${opciones(['Móvil','Fijo'],f.movilidad,'—')}</select></td>
<td><select class="form-select" data-k="dolor">${opciones(['Sí','No'],f.dolor,'—')}</select></td>
<td><input class="form-control" data-k="nota" value="${esc(f.nota)}"></td>
<td><button type="button" class="mas-soft" data-quitar="${i}" aria-label="Quitar hallazgo ${i+1}"><i class="bi bi-x-lg"></i></button></td></tr>`).join('');
  tb.querySelectorAll('[data-k]').forEach(el=>el.addEventListener('input',()=>{const i=Number(el.closest('tr').dataset.i);hallazgos[i][el.dataset.k]=txt(el.value);pintarMapa()}));
  tb.querySelectorAll('[data-quitar]').forEach(b=>b.addEventListener('click',()=>{hallazgos.splice(Number(b.dataset.quitar),1);pintarHallazgos();marcarCambio()}));
  const v=ctl('masHallazgosVacio');if(v)v.style.display=hallazgos.length?'none':'';
  pintarMapa()
}
function pintarEstudios(){
  const tb=ctl('masEstudiosBody');if(!tb)return;
  tb.innerHTML=estudios.map((e,i)=>`<tr data-i="${i}">
<td><select class="form-select" data-k="tipo">${opciones(['Mamografía','Ecografía mamaria','Resonancia mamaria','Tomosíntesis'],e.tipo)}</select></td>
<td><input type="date" class="form-control" data-k="fecha" value="${esc(fechaISO(e.fecha))}"></td>
<td><select class="form-select" data-k="lado">${opciones(['Bilateral','Derecha','Izquierda'],e.lado)}</select></td>
<td><select class="form-select" data-k="birads">${opciones(['0','1','2','3','4','4A','4B','4C','5','6'],e.birads,'—')}</select></td>
<td><select class="form-select" data-k="densidad">${opciones(['a','b','c','d'],e.densidad,'—')}</select></td>
<td><input class="form-control" data-k="nota" value="${esc(e.nota)}"></td>
<td><button type="button" class="mas-soft" data-quitar="${i}" aria-label="Quitar estudio"><i class="bi bi-x-lg"></i></button></td></tr>`).join('');
  tb.querySelectorAll('[data-k]').forEach(el=>el.addEventListener('input',()=>{const i=Number(el.closest('tr').dataset.i);estudios[i][el.dataset.k]=txt(el.value);pintarAvisos()}));
  tb.querySelectorAll('[data-quitar]').forEach(b=>b.addEventListener('click',()=>{estudios.splice(Number(b.dataset.quitar),1);pintarEstudios();marcarCambio()}));
  pintarAvisos()
}
function pintarAvisos(){
  const c=contextoActual();
  const b=biradsMayor(),n=nivelBirads(b);setT('masCtxBirads',b?`BI-RADS ${b}`:'');
  const ab=ctl('masAvisoBirads');if(ab){const t=n>=4&&n<6?textoAvisoBirads():'';ab.textContent=t;ab.classList.toggle('show',!!t)}
  const at=ctl('masAvisoTamizaje');if(at){const t=c.id_atencion?estadoTamizaje(c):'';at.textContent=t;at.classList.toggle('show',!!t)}
}
function pintarContexto(c){
  setT('masCtxPaciente',c.nombre_paciente||c.id_paciente);const e=edadAnios(c);setT('masCtxEdad',e==null?'':`${e} años`);setT('masCtxConsulta',c.numero_consulta?`N.º ${c.numero_consulta}`:'');
  ctl('masAlertaAtencion')?.classList.toggle('show',!c.id_atencion||!c.id_paciente);
  const box=ctl('masRiesgoLeido');if(box){const f=antecedentesRiesgo(c),g=antecedentesGineco(c);
    box.innerHTML=`<b>De Antecedentes (solo lectura):</b>`+(f.length||g.length?`<ul>${f.concat(g).map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:` <span class="mas-muted">sin antecedentes familiares de cáncer de mama, ovario o BRCA registrados. Si los hay, anótelos en Antecedentes familiares.</span>`)}
  pintarAvisos()
}

/* ---------------- Datos ---------------- */
function resumenHallazgos(){return hallazgos.filter(f=>txt(f.hora)||txt(f.tamano_cm)||txt(f.nota)).map((f,i)=>`${i+1}) ${f.lado}${txt(f.hora)?(f.hora==='Retroareolar'?' retroareolar':` hora ${f.hora}`):''}${txt(f.distancia_cm)?` a ${f.distancia_cm} cm del pezón`:''}${txt(f.tamano_cm)?`, ${f.tamano_cm} cm`:''}${txt(f.consistencia)?`, ${f.consistencia.toLowerCase()}`:''}${txt(f.movilidad)?`, ${f.movilidad.toLowerCase()}`:''}${f.dolor==='Sí'?', doloroso':''}${txt(f.nota)?` (${f.nota})`:''}`).join('; ')}
function construir(){
  const c=contextoActual();const e=edadAnios(c);const ultimaDens=[...estudios].reverse().find(x=>txt(x.densidad));
  return{id_mastologia:txt(registroActual?.id_mastologia),id_atencion:c.id_atencion,numero_consulta:c.numero_consulta,id_paciente:c.id_paciente,nombre_paciente:c.nombre_paciente,id_historia:c.id_historia,id_medico:c.id_medico,nombre_medico:c.nombre_medico,fecha_atencion:c.fecha_atencion,hora_atencion:c.hora_atencion,tipo_atencion:c.tipo_atencion,
    edad_anios:e==null?'':String(e),motivo_mastologia:getV('masMotivo'),motivo_detalle:getV('masMotivoDetalle'),radioterapia_torax:getV('masRadioterapia'),
    inspeccion_derecha:getV('masInspD'),inspeccion_izquierda:getV('masInspI'),pezon_derecho:getV('masPezonD'),pezon_izquierdo:getV('masPezonI'),secrecion_derecha:getV('masSecD'),secrecion_izquierda:getV('masSecI'),axila_derecha:getV('masAxilaD'),axila_izquierda:getV('masAxilaI'),supraclavicular:getV('masSupraclavicular'),
    hallazgos_json:JSON.stringify(hallazgos),hallazgos_resumen:resumenHallazgos(),estudios_json:JSON.stringify(estudios),birads_mayor:biradsMayor(),densidad_mamaria:txt(ultimaDens?.densidad),ultima_mamografia_fecha:ultimaMamografia(),
    biopsia_fecha:getV('masBiopsiaFecha'),biopsia_lado:getV('masBiopsiaLado'),biopsia_tipo:getV('masBiopsiaTipo'),biopsia_resultado:getV('masBiopsiaResultado'),receptores:getV('masReceptores'),
    aviso_birads:nivelBirads(biradsMayor())>=4&&nivelBirads(biradsMayor())<6?textoAvisoBirads():'',tamizaje_estado:estadoTamizaje(c),impresion_mastologica:getV('masImpresion'),proximo_control:getV('masProximoControl'),
    estado_registro:txt(registroActual?.estado_registro)||'Activo',creado_por:txt(registroActual?.creado_por)||usuarioActual()}
}
/* Firma de lo que escribió la doctora (sin datos calculados ni de contexto). */
function firma(){const r=construir();['id_mastologia','numero_consulta','nombre_paciente','id_historia','id_medico','nombre_medico','fecha_atencion','hora_atencion','tipo_atencion','edad_anios','tamizaje_estado','estado_registro','creado_por','aviso_birads'].forEach(k=>delete r[k]);return JSON.stringify(r)}
function tieneDatos(){const r=JSON.parse(firma());delete r.id_atencion;delete r.id_paciente;return Object.keys(r).some(k=>{const v=r[k];return v&&v!=='[]'})}
function marcarCambio(){cambiosUsuario=true;errorBoton='';pintarAvisos();actualizarEstado()}
function cargarRegistro(r){
  registroActual=Object.assign({},r);
  [['masMotivo','motivo_mastologia'],['masMotivoDetalle','motivo_detalle'],['masRadioterapia','radioterapia_torax'],['masInspD','inspeccion_derecha'],['masInspI','inspeccion_izquierda'],['masPezonD','pezon_derecho'],['masPezonI','pezon_izquierdo'],['masSecD','secrecion_derecha'],['masSecI','secrecion_izquierda'],['masAxilaD','axila_derecha'],['masAxilaI','axila_izquierda'],['masSupraclavicular','supraclavicular'],['masBiopsiaLado','biopsia_lado'],['masBiopsiaTipo','biopsia_tipo'],['masBiopsiaResultado','biopsia_resultado'],['masReceptores','receptores'],['masImpresion','impresion_mastologica']].forEach(([i,k])=>setV(i,r[k]));
  setV('masBiopsiaFecha',fechaISO(r.biopsia_fecha));setV('masProximoControl',fechaISO(r.proximo_control));
  hallazgos=parseJSON(r.hallazgos_json,[]).filter(x=>x&&typeof x==='object');estudios=parseJSON(r.estudios_json,[]).filter(x=>x&&typeof x==='object');
  pintarHallazgos();pintarEstudios()
}
function limpiar(){
  errorBoton='';registroActual=null;hallazgos=[];estudios=[];idAtencionLeida='';
  const sec=$('mastologia');if(sec)sec.querySelectorAll('input,select,textarea').forEach(e=>{if(e.type==='checkbox')e.checked=false;else e.value=''});
  pintarHallazgos();pintarEstudios();firmaBase=firma();cambiosUsuario=false;actualizarEstado()
}

/* ---------------- Servidor ---------------- */
const ESPERA_MS=30000;
async function postSimple(accion,data){
  const url=api();if(!url)throw new Error('No está configurada la dirección del servidor.');
  let r,ctrl=null,reloj=null;
  try{ctrl=typeof AbortController==='function'?new AbortController():null;if(ctrl)reloj=setTimeout(()=>ctrl.abort(),ESPERA_MS);
    r=await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({accion,data}),signal:ctrl?ctrl.signal:undefined})}
  catch(e){if(e&&e.name==='AbortError')throw new Error('El servidor no confirmó en 30 segundos. Puede que sí se haya guardado: revise y vuelva a intentar (no se duplica).');throw e}
  finally{if(reloj)clearTimeout(reloj)}
  let j=null;try{j=await r.json()}catch(_){}
  if(!j||j.success===false){const er=new Error((j&&j.message)||'El servidor no confirmó el guardado. Vuelva a intentar.');er.code=txt(j&&j.code);er.sinAccion=!!(j&&/acci[oó]n( post| get)? no (v[aá]lida|reconocida|soportada)|no existe la acci/i.test(txt(j.message)));throw er}
  return j
}
/* Atención finalizada: corrección con motivo, igual que Plan y Pediatría. */
async function post(accion,data){
  const base=Object.assign({},data,{token:tokenSesion()});
  try{return await postSimple(accion,base)}catch(e){
    if(!e||!['AURO_MOTIVO_REQUERIDO','AURO_EXCEPCION_REQUERIDA'].includes(e.code)||typeof window.auroSolicitarMotivoCorreccionClinica!=='function')throw e;
    const m=await window.auroSolicitarMotivoCorreccionClinica({excepcional:e.code==='AURO_EXCEPCION_REQUERIDA'});
    if(!m)throw new Error('La atención está finalizada: la corrección necesita un motivo. No se guardó.');
    return await postSimple(accion,Object.assign(base,m))
  }
}
async function getJSON(accion,params){
  const url=api();if(!url)return null;const q=Object.keys(params||{}).map(k=>`&${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`).join('');
  const r=await fetch(`${url}?accion=${encodeURIComponent(accion)}${q}&_=${Date.now()}`);if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()
}
/* Una lectura por atención (filtrada en el servidor). Si dos partes piden lo mismo a la vez, viaja una sola. */
function leerAtencion(idAtencion){
  if(lecturaEnCurso&&lecturaEnCurso.id===idAtencion)return lecturaEnCurso.p;
  const p=getJSON('obtenerMastologiaAtencion',{id_atencion:idAtencion}).then(j=>j&&j.success!==false?(j.data||null):null).catch(err=>{console.warn(MODULO,err);return undefined}).finally(()=>{if(lecturaEnCurso&&lecturaEnCurso.p===p)lecturaEnCurso=null});
  lecturaEnCurso={id:idAtencion,p};return p
}

/* ---------------- Estado y guardado ---------------- */
function notificar(m,t,silencioso){const b=ctl('masEstadoModulo');try{if(!silencioso&&typeof window.mostrarToast==='function')window.mostrarToast(m,t)}catch(_){}if(!b)return;b.className='mas-status '+t;b.textContent=m;clearTimeout(b._t);b._t=setTimeout(()=>{b.className='mas-status'},5200)}
function botonGuardar(estado,texto){const b=ctl('masBtnGuardar');if(!b)return;b.classList.remove('mas-ok','mas-err');
  if(estado==='guardando'){b.disabled=true;b.innerHTML='<span class="spinner-border spinner-border-sm me-1"></span>Guardando Mastología…'}
  else if(estado==='ok'){b.disabled=true;b.classList.add('mas-ok');b.innerHTML='<i class="bi bi-check-circle-fill me-1"></i>'+texto}
  else if(estado==='error'){b.disabled=false;b.classList.add('mas-err');b.innerHTML='<i class="bi bi-exclamation-triangle-fill me-1"></i>'+texto}
  else{b.disabled=false;const ex=!!txt(registroActual?.id_mastologia);b.innerHTML=`<i class="bi ${ex?'bi-arrow-repeat':'bi-save'} me-1"></i>${ex?'Actualizar Mastología':'Guardar Mastología'}`}}
function actualizarEstado(){
  const c=contextoActual(),ex=!!txt(registroActual?.id_mastologia),q=c.numero_consulta?`Consulta N.º ${c.numero_consulta}`:'Consulta —';
  const e=ctl('masEstadoRegistro');if(e){e.classList.toggle('saved',ex);e.textContent=ex?`${q} · Guardado en base`:`${q} · Sin registro de Mastología`}
  if(!guardando){if(errorBoton)botonGuardar('error',errorBoton);else botonGuardar('normal')}
  const b=ctl('masEstadoBarra');if(b){const p=cambiosUsuario&&firma()!==firmaBase;b.classList.toggle('pendiente',p);b.textContent=!c.id_atencion?'Inicie una atención para guardar':(p?'Hay cambios sin guardar':(ex?'Todo guardado':'Sin cambios por guardar'))}
}
async function guardar(){
  if(guardando)return{success:false};errorBoton='';
  const c=contextoActual(),idP=txt(registroActual?.id_atencion)||idAtencionLeida;
  if(c.id_atencion&&idP&&idP!==c.id_atencion){notificar('Por seguridad no se guardó: lo que está en pantalla es de otra consulta. Se está cargando la consulta correcta; revise y guarde otra vez.','error');ultimoIdAtencion='';setTimeout(()=>cargar(true),60);return{success:false,bloqueado:true}}
  if(!c.id_atencion||!c.id_paciente){notificar('Seleccione paciente e inicie una atención antes de guardar.','error');return{success:false}}
  if(idAtencionLeida!==c.id_atencion){notificar('Espere un momento: se están leyendo los datos de Mastología de esta consulta.','info');cargar(true);return{success:false}}
  if(!cambiosUsuario||firma()===firmaBase){cambiosUsuario=false;notificar('No hay cambios en Mastología. No se realizó ningún guardado.','info');actualizarEstado();return{success:true,sin_cambios:true}}
  if(!txt(registroActual?.id_mastologia)&&!tieneDatos()){notificar('No hay datos de Mastología para guardar.','info');return{success:true,sin_cambios:true}}
  guardando=true;botonGuardar('guardando');
  try{
    const r=construir();const j=await post(r.id_mastologia?'editarMastologia':'guardarMastologia',r);
    const ahora=contextoActual();if(ahora.id_atencion!==c.id_atencion)return{success:true};
    r.id_mastologia=txt(j.id||j.data?.id_mastologia||r.id_mastologia);registroActual=Object.assign({},registroActual||{},r);firmaBase=firma();cambiosUsuario=false;
    notificar('Mastología se guardó correctamente.','success');botonGuardar('ok','Mastología guardada ✓');
    try{window.dispatchEvent(new CustomEvent('aurosanax:mastologia-guardada',{detail:{id_atencion:c.id_atencion,id_mastologia:r.id_mastologia}}))}catch(_){}
    await new Promise(x=>setTimeout(x,1200));return{success:true}
  }catch(e){
    console.error(MODULO,e);
    const texto=e.sinAccion?'No se guardó: el script publicado todavía no tiene Mastología. Publique el SCRIB 93 y vuelva a intentar.':'No se guardó: '+e.message;
    errorBoton='No se guardó · Reintentar';notificar(texto,'error');botonGuardar('error',errorBoton);
    try{if(typeof window.auroAvisoPremiumV1==='function')window.auroAvisoPremiumV1(texto,{titulo:'Mastología no se guardó',icono:'❌',color:'#b91c1c'})}catch(_){}
    await new Promise(x=>setTimeout(x,1500));return{success:false,error:e}
  }finally{guardando=false;actualizarEstado()}
}
async function cargar(forzar=false){
  if(!moduloActivo())return;
  const c=contextoActual();pintarContexto(c);
  if(!c.id_atencion||!c.id_paciente){if(ultimoIdAtencion){limpiar();ultimoIdAtencion=''}return}
  if(c.id_atencion!==ultimoIdAtencion){limpiar();ultimoIdAtencion=c.id_atencion;pintarContexto(c)}
  /* VELOCIDAD: sin la pestaña abierta no se lee nada. */
  if(!pestanaAbierta())return;
  if(!forzar&&idAtencionLeida===c.id_atencion)return;
  if(cargando)return;cargando=true;const seq=++cargaSeq;
  try{
    const reg=await leerAtencion(c.id_atencion);
    const ahora=contextoActual();if(seq!==cargaSeq||ahora.id_atencion!==c.id_atencion||ahora.id_paciente!==c.id_paciente)return;
    if(reg===undefined){notificar('No se pudo leer Mastología de esta consulta. Revise la conexión y vuelva a abrir la pestaña.','error');return}
    if(cambiosUsuario&&idAtencionLeida!==c.id_atencion&&tieneDatos()&&!reg){idAtencionLeida=c.id_atencion;return}
    if(reg&&(txt(reg.id_atencion)!==c.id_atencion||(txt(reg.id_paciente)&&txt(reg.id_paciente)!==c.id_paciente))){idAtencionLeida=c.id_atencion;return}
    if(reg)cargarRegistro(reg);idAtencionLeida=c.id_atencion;
    pintarContexto(c);firmaBase=firma();cambiosUsuario=false;actualizarEstado()
  }finally{cargando=false;const ya=contextoActual();if(seq===cargaSeq&&ya.id_atencion&&ya.id_atencion!==c.id_atencion&&pestanaAbierta())setTimeout(()=>cargar(true),0)}
}
/* Para el Informe de la atención y la Vista integral: una sola lectura y solo si aún no se leyó. */
async function prepararParaInforme(idAtencion){
  try{
    if(!moduloActivo())return false;const c=contextoActual();const id=txt(idAtencion)||c.id_atencion;if(!id||id!==c.id_atencion)return false;
    if(idAtencionLeida===id)return true;
    if(ultimoIdAtencion!==id){limpiar();ultimoIdAtencion=id}
    const reg=await Promise.race([leerAtencion(id),new Promise(r=>setTimeout(()=>r(undefined),12000))]);
    const ahora=contextoActual();if(ahora.id_atencion!==id)return false;
    if(reg===undefined)return false;
    if(idAtencionLeida!==id){if(reg&&txt(reg.id_atencion)===id&&(!txt(reg.id_paciente)||txt(reg.id_paciente)===ahora.id_paciente))cargarRegistro(reg);idAtencionLeida=id;firmaBase=firma();cambiosUsuario=false;actualizarEstado()}
    return true
  }catch(_){return false}
}
/* Resumen limpio para el Informe clínico y la Vista integral (solo datos reales de ESTA atención). */
function resumenPares(){
  if(!moduloActivo())return [];
  const c=contextoActual();if(!c.id_atencion||ultimoIdAtencion!==c.id_atencion)return [];
  if(!txt(registroActual?.id_mastologia)&&!(cambiosUsuario&&tieneDatos()))return [];
  const out=[],add=(e,v)=>{v=txt(v);if(v)out.push({etiqueta:e,valor:v})};
  add('Motivo',[getV('masMotivo'),getV('masMotivoDetalle')].filter(Boolean).join(' · '));
  const f=antecedentesRiesgo(c);if(f.length)add('Antecedente familiar',f.join('; '));
  add('Radioterapia de tórax',getV('masRadioterapia'));
  const lado=(L,l)=>[getV('masInsp'+l)&&`inspección ${getV('masInsp'+l).toLowerCase()}`,getV('masPezon'+l)&&`pezón ${getV('masPezon'+l).toLowerCase()}`,getV('masSec'+l)&&`secreción ${getV('masSec'+l).toLowerCase()}`,getV('masAxila'+l)&&`axila: ${getV('masAxila'+l).toLowerCase()}`].filter(Boolean).join(', ');
  add('Mama derecha',lado('D','D'));add('Mama izquierda',lado('I','I'));add('Supraclavicular',getV('masSupraclavicular'));
  add('Hallazgos',resumenHallazgos());
  const es=estudios.filter(e=>txt(e.tipo)&&(txt(e.fecha)||txt(e.birads)||txt(e.nota))).map(e=>[e.tipo,fechaVer(e.fecha),e.lado,txt(e.birads)&&`BI-RADS ${e.birads}`,txt(e.densidad)&&`densidad ${e.densidad}`,e.nota].map(txt).filter(Boolean).join(' · '));
  if(es.length)add('Estudios de imagen',es.join('; '));
  const b=biradsMayor();if(b)add('BI-RADS mayor',`${b} (${BIRADS[b]||''})`);
  const bio=[fechaVer(getV('masBiopsiaFecha')),getV('masBiopsiaLado'),getV('masBiopsiaTipo'),getV('masBiopsiaResultado'),getV('masReceptores')].filter(Boolean).join(' · ');add('Biopsia',bio);
  add('Tamizaje',estadoTamizaje(c));
  add('Impresión mastológica',getV('masImpresion'));add('Próximo control mamario',fechaVer(getV('masProximoControl')));
  return out
}
function centro(){const c=window.auroConfiguracionCentro||{};return{nombre:txt(c.nombre_clinica||c.nombre_centro||c.nombre_sistema)||'Centro médico',dir:txt(c.direccion||c.direccion_clinica),tel:txt(c.telefono_clinica||c.whatsapp_clinica)}}
function imprimir(){
  const c=contextoActual();if(!c.id_atencion){notificar('Inicie o seleccione una atención para imprimir.','error');return}
  const pares=resumenPares();if(!pares.length){notificar('No hay datos de Mastología para imprimir en esta consulta.','info');return}
  if(cambiosUsuario&&firma()!==firmaBase)notificar('Ojo: hay cambios sin guardar. El informe muestra lo que está en pantalla.','info');
  const ce=centro(),e=edadAnios(c);
  const svg=['D','I'].map(l=>{const s=ctl('masSvg'+l);return `<div style="flex:1;text-align:center"><b>Mama ${l==='D'?'derecha':'izquierda'}</b><br>${s?s.outerHTML.replace(/<svg /,'<svg style="width:180px;height:180px" '):''}</div>`}).join('');
  const html=`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Informe de Mastología</title><style>body{font-family:Arial,sans-serif;color:#0f172a;margin:24px;font-size:13px}h1{font-size:18px;margin:0}h2{font-size:14px;color:#be185d;border-bottom:1px solid #fbcfe8;padding-bottom:4px;margin-top:18px}.c{color:#475569;font-size:12px}table{width:100%;border-collapse:collapse}td{padding:5px 6px;border-bottom:1px solid #f1f5f9;vertical-align:top}td:first-child{width:30%;font-weight:700}.f{margin-top:60px;text-align:center}.f div{border-top:1px solid #334155;width:260px;margin:0 auto;padding-top:4px}@media print{button{display:none}}</style></head><body>
<h1>${esc(ce.nombre)}</h1><div class="c">${esc([ce.dir,ce.tel].filter(Boolean).join(' · '))}</div>
<h2>Informe de Mastología</h2><table><tr><td>Paciente</td><td>${esc(c.nombre_paciente)}</td></tr><tr><td>Edad</td><td>${e==null?'—':e+' años'}</td></tr><tr><td>Consulta</td><td>${esc(c.numero_consulta?'N.º '+c.numero_consulta:'')} · ${esc(fechaVer(c.fecha_atencion))}</td></tr><tr><td>Atención</td><td>${esc(c.id_atencion)}</td></tr></table>
<div style="display:flex;gap:12px;margin-top:12px">${svg}</div>
<h2>Datos registrados</h2><table>${pares.map(p=>`<tr><td>${esc(p.etiqueta)}</td><td>${esc(p.valor)}</td></tr>`).join('')}</table>
<p class="c" style="margin-top:14px">El aviso BI-RADS y el recordatorio de tamizaje son ayudas: la conducta la decide la médica tratante.</p>
<div class="f"><div>${esc(c.nombre_medico||'Médica tratante')}</div></div>
<script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>`;
  const w=window.open('','_blank');if(!w){notificar('El navegador bloqueó la ventana del informe. Permita ventanas emergentes e intente otra vez.','error');return}
  w.document.open();w.document.write(html);w.document.close()
}
function whatsapp(){
  const c=contextoActual();if(!c.id_atencion){notificar('Inicie o seleccione una atención.','error');return}
  const p=c.paciente||{};let tel=txt(p.whatsapp||p.telefono).replace(/\D/g,'');
  if(!tel){notificar('La paciente no tiene WhatsApp o teléfono en su ficha.','error');return}
  if(tel.startsWith('0'))tel='593'+tel.slice(1);else if(tel.length===9)tel='593'+tel;
  const ce=centro(),pc=getV('masProximoControl'),es=estudios.filter(x=>txt(x.tipo)&&txt(x.fecha));
  const l=[`Hola ${txt(p.nombres||c.nombre_paciente)}, le saluda ${ce.nombre}.`,'Resumen de su control mamario:'];
  if(es.length)l.push('Estudios revisados: '+es.map(x=>`${x.tipo} ${fechaVer(x.fecha)}`).join(', ')+'.');
  if(pc)l.push(`Su próximo control mamario: ${fechaVer(pc)}.`);
  const t=estadoTamizaje(c);if(/no hay mamograf|más de 2 años/.test(t))l.push('Le recordamos realizarse su mamografía de control.');
  l.push('Ante cualquier cambio en sus mamas (bulto, secreción, cambios de piel o pezón), comuníquese con nosotros.');
  window.open('https://wa.me/'+tel+'?text='+encodeURIComponent(l.join('\n')),'_blank','noopener')
}

/* ---------------- Arranque ---------------- */
function interceptar(){const o=window.showClinicalTab;if(typeof o!=='function'||o.__masInterceptado)return;function w(id){const r=o.apply(this,arguments);if(id==='hc_mastologia')setTimeout(()=>{renderizar();cargar(false)},60);return r}w.__masInterceptado=true;window.showClinicalTab=w}
function evento(ev){contextoSeleccionado=null;const d=ev?.detail;const esPaciente=ev?.type==='aurosanax:paciente-seleccionado'||ev?.type==='aurosanax:historia-cargada';if(!esPaciente&&d&&typeof d==='object'){const a=d.atencion||d.data||d;if(txt(a?.id_atencion))contextoSeleccionado=compatible(a)}cargaSeq++;ultimoIdAtencion='';limpiar();pintarContexto(contextoActual());setTimeout(()=>cargar(true),80)}
function inicializar(){
  if(!renderizar())return;interceptar();
  ['aurosanax:atencion-activa','aurosanax:atencion-seleccionada','aurosanax:atencion-iniciada','aurosanax:paciente-seleccionado','aurosanax:historia-cargada','aurosanax:atencion-limpiada','aurosanax:paciente-limpiado'].forEach(n=>window.addEventListener(n,evento));
  /* Repaso liviano: solo compara el id de la atención en memoria (no lee al servidor si la pestaña está cerrada). */
  setInterval(()=>{if(!moduloActivo())return;const a=resolverAtencion(),id=txt(a?.id_atencion||a?.id);if(id!==ultimoIdAtencion){contextoSeleccionado=a||null;cargar(true)}},1500);
  cargar(false);console.info(`${MODULO} cargado. ${VERSION}`)
}
window.AurosanaxMastologia={version:VERSION,inicializar,cargar,guardar,limpiar,resumenPares,prepararParaInforme,imprimir,obtenerRegistroActual:()=>registroActual?{...registroActual}:null,obtenerContexto:contextoActual,_prueba:{nivelBirads,biradsMayor:()=>biradsMayor(),estadoTamizaje,punto}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(inicializar,0));else setTimeout(inicializar,0);
})();
