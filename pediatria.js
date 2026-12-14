/* ============================================================
   IASYN 2 · adaptado de AUROSANAX CLINICAL ERP (11/12/2026)
   MÓDULO: PEDIATRÍA
   Archivo: pediatria.js · Versión 1.0.0 · 03/12/2026
   Mismo funcionamiento que Obstetricia:
   - Un registro por atención (pestaña «pediatria», SCRIB 92).
   - Candado: no guarda datos de otra consulta ni de otro paciente.
   - Limpieza al cambiar de paciente o de atención.
   - Guardado real: solo dice «guardado» si el servidor lo confirma.
   - Sin cambios reales, no envía nada.
   No repite datos de otros módulos:
   - Peso, talla, IMC y signos vitales: se LEEN de Examen físico.
   - 1.5.0 (08/12/2026): perímetro cefálico también se LEE de Examen físico;
     carnet único (suma las vacunas de Antecedentes); esquema MSP de referencia (la doctora
     lo valida); edad_meses entera; aviso por voz al guardar (si notificaciones lo permite).
   - Nacimiento: se guarda UNA vez en la historia clínica.
   - Representante: se guarda en la ficha del paciente.
   Las puntuaciones z (OMS) y la clasificación son SUGERENCIAS:
   la decisión siempre la toma el médico.
============================================================ */
(function(){
'use strict';
const MODULO='AUROSANAX_PEDIATRIA_V1';
const VERSION='20261208_pediatria_v1_5_0';
let registroActual=null,cargando=false,guardando=false,ultimoIdAtencion='',contextoSeleccionado=null;
let fichaServidor={paciente:null,historia:null},cambiosUsuario=false,firmaBase='',firmaBaseNacimiento='',firmaBaseRepresentante='',historialPaciente=[],cargaSeq=0,cargaPendiente=false,errorBoton='';
const $=id=>document.getElementById(id), txt=v=>String(v??'').trim();
function esc(v){return txt(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;')}
function fechaHoy(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function horaActual(){const d=new Date();return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`}
function parseJSON(v,d){if(v==null||v==='')return d;if(typeof v==='object')return v;try{return JSON.parse(v)}catch(_){return d}}
/* Todos los controles se buscan SOLO dentro de #pediatria: nunca toca otros módulos. */
function ctl(id){const sec=$('pediatria');if(!sec)return null;return sec.querySelector('#'+id)}
function getV(id){const e=ctl(id);if(!e)return '';return e.type==='checkbox'?!!e.checked:txt(e.value)}
function setV(id,v){const e=ctl(id);if(!e)return;if(e.type==='checkbox')e.checked=!!v;else e.value=v==null?'':v}
function setT(id,v,x='—'){const e=ctl(id);if(e)e.textContent=txt(v)||x}
function api(){try{return txt((typeof API_URL!=='undefined'&&API_URL)||window.API_URL||'')}catch(_){return txt(window.API_URL||'')}}
function usuarioActual(){try{/* 1.4.0: primero quien inició sesión */const sg=window.AUROSANAX_SEGURIDAD;const us=sg&&typeof sg.obtenerUsuario==='function'?(sg.obtenerUsuario()||{}):{};const nm=txt(us.nombre_completo||us.nombre||[us.nombres,us.apellidos].filter(Boolean).join(' ')||us.usuario||us.correo);if(nm)return nm}catch(_){}try{if(typeof window.obtenerUsuarioActual==='function'){const u=window.obtenerUsuarioActual();return txt(u?.nombre||u?.nombre_completo||u?.usuario||u)}const u=window.usuarioActualERP||window.usuarioActual||{};return txt(u.nombre||u.nombre_completo||u.usuario)||'Usuario del sistema'}catch(_){return 'Usuario del sistema'}}

/* ---------------- Contexto: paciente y atención activos ---------------- */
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
  const m=pacienteMaestroId();const id=m.disponible?m.id:txt(a?.id_paciente);
  if(!id)return null;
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
    id_medico:txt(a?.id_medico),nombre_medico:txt(a?.nombre_medico),
    fecha_atencion:txt(a?.fecha_atencion||a?.fecha).slice(0,10)||fechaHoy(),hora_atencion:txt(a?.hora_atencion)||horaActual(),tipo_atencion:txt(a?.tipo_atencion)}
}

/* ---------------- Edad exacta ---------------- */
function fechaISO(v){const s=txt(v);let m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return `${m[1]}-${m[2]}-${m[3]}`;m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);if(m)return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;return ''}
function edadDesde(nacimiento,fecha){
  const n=fechaISO(nacimiento),f=fechaISO(fecha)||fechaHoy();if(!n)return null;
  const a=new Date(n+'T12:00:00'),b=new Date(f+'T12:00:00');if(isNaN(a)||isNaN(b)||b<a)return null;
  const dias=Math.round((b-a)/86400000);
  let anios=b.getFullYear()-a.getFullYear(),meses=b.getMonth()-a.getMonth(),d=b.getDate()-a.getDate();
  if(d<0){meses--;d+=new Date(b.getFullYear(),b.getMonth(),0).getDate()}
  if(meses<0){anios--;meses+=12}
  const totalMeses=dias/30.4375;
  const pl=(n,u,v)=>`${n} ${n===1?u:v}`;const texto=anios>0?[pl(anios,'año','años'),meses?pl(meses,'mes','meses'):''].filter(Boolean).join(' '):(meses>0?[pl(meses,'mes','meses'),d?pl(d,'día','días'):''].filter(Boolean).join(' '):pl(dias,'día','días'));
  return{dias,meses:Math.round(totalMeses*100)/100,mesesCal:anios*12+meses+d/31,texto,anios}
}
function etapaPorEdad(e){if(!e)return '';if(e.dias<=28)return 'Recién nacido';if(e.anios<1)return 'Lactante menor';if(e.anios<2)return 'Lactante mayor';if(e.anios<5)return 'Preescolar';if(e.anios<10)return 'Escolar';if(e.anios<18)return 'Adolescente';return 'Adulto'}

/* ---------------- Puntuaciones z (OMS) ---------------- */
function lmsEn(tabla,x){
  if(!Array.isArray(tabla)||!tabla.length||x==null||isNaN(x))return null;
  if(x<tabla[0][0]||x>tabla[tabla.length-1][0])return null;
  let i=0;while(i<tabla.length-1&&tabla[i+1][0]<x)i++;
  const a=tabla[i],b=tabla[Math.min(i+1,tabla.length-1)];
  if(b[0]===a[0])return a;const t=(x-a[0])/(b[0]-a[0]);
  return [x,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,a[3]+(b[3]-a[3])*t]
}
function zLMS(v,lms,ajustar){
  if(!lms||!(v>0))return null;const[,L,M,S]=lms;
  let z=L===0?Math.log(v/M)/S:(Math.pow(v/M,L)-1)/(L*S);
  if(ajustar&&Math.abs(z)>3){
    const sd=k=>L===0?M*Math.exp(S*k):M*Math.pow(1+L*S*k,1/L);
    if(z>3)z=3+(v-sd(3))/(sd(3)-sd(2));else z=-3+(v-sd(-3))/(sd(-2)-sd(-3));
  }
  return Math.round(z*100)/100
}
function sexoTabla(s){const t=txt(s).toLowerCase();if(/^(m|masculino|hombre|niño|varon|varón)/.test(t))return 'M';if(/^(f|femenino|mujer|niña)/.test(t))return 'F';return ''}
function calcularZ(datos){
  const T=window.AURO_OMS_LMS;const sx=sexoTabla(datos.sexo);const r={};
  if(!T||!sx||datos.meses==null)return r;const t=T[sx],m=datos.meses;
  const peso=parseFloat(datos.peso),talla=parseFloat(datos.talla),pc=parseFloat(datos.pc);
  if(peso>0)r.z_peso_edad=zLMS(peso,lmsEn(t.wfa,m),true);
  if(talla>0)r.z_talla_edad=zLMS(talla,lmsEn(t.hfa,m),false);
  if(peso>0&&talla>0){
    r.z_imc_edad=zLMS(peso/Math.pow(talla/100,2),lmsEn(t.bfa,m),true);
    if(m<24)r.z_peso_talla=zLMS(peso,lmsEn(t.wfl,Math.round(talla*2)/2),true);
    else if(m<=60)r.z_peso_talla=zLMS(peso,lmsEn(t.wfh,Math.round(talla*2)/2),true);
  }
  if(pc>0)r.z_pc_edad=zLMS(pc,lmsEn(t.hcfa,m),false);
  Object.keys(r).forEach(k=>{if(r[k]==null)delete r[k]});
  return r
}
/* Clasificación OMS sugerida (el médico confirma o cambia). */
function clasificar(z,meses){
  const s=[];const n=v=>typeof v==='number';
  const pt=n(z.z_peso_talla)?z.z_peso_talla:z.z_imc_edad;
  if(n(pt)){
    if(pt<-3)s.push('Desnutrición aguda severa');else if(pt<-2)s.push('Desnutrición aguda moderada');
    else if(meses<=60){if(pt>3)s.push('Obesidad');else if(pt>2)s.push('Sobrepeso');else if(pt>1)s.push('Riesgo de sobrepeso')}
    else{if(pt>2)s.push('Obesidad');else if(pt>1)s.push('Sobrepeso')}
  }
  if(n(z.z_talla_edad)){if(z.z_talla_edad<-3)s.push('Talla baja severa');else if(z.z_talla_edad<-2)s.push('Talla baja')}
  if(n(z.z_peso_edad)&&meses<=120){if(z.z_peso_edad<-3)s.push('Bajo peso severo');else if(z.z_peso_edad<-2)s.push('Bajo peso')}
  if(n(z.z_pc_edad)){if(z.z_pc_edad<-2)s.push('Perímetro cefálico bajo (valorar)');else if(z.z_pc_edad>2)s.push('Perímetro cefálico alto (valorar)')}
  return s.length?s.join(' · '):(Object.keys(z).length?'Normal':'')
}

/* ---------------- Contenidos clínicos (editables por la doctora) ---------------- */
const HITOS=[
  {hasta:2,titulo:'0 a 2 meses',items:['Fija la mirada en la cara','Reacciona al sonido','Movimientos simétricos de brazos y piernas','Sonrisa social (hacia los 2 meses)']},
  {hasta:4,titulo:'2 a 4 meses',items:['Sostiene la cabeza','Sigue objetos con la mirada','Emite sonidos (gorjeos)','Lleva las manos a la boca']},
  {hasta:6,titulo:'4 a 6 meses',items:['Se voltea','Agarra objetos','Responde a su nombre','Ríe a carcajadas']},
  {hasta:9,titulo:'6 a 9 meses',items:['Se sienta sin apoyo','Pasa objetos de una mano a otra','Balbucea sílabas (ma, pa)','Reconoce a familiares']},
  {hasta:12,titulo:'9 a 12 meses',items:['Gatea o se desplaza','Se pone de pie con apoyo','Pinza fina (índice y pulgar)','Dice papá o mamá con sentido']},
  {hasta:18,titulo:'12 a 18 meses',items:['Camina solo','Dice 3 o más palabras','Señala lo que quiere','Imita gestos']},
  {hasta:24,titulo:'18 a 24 meses',items:['Corre','Une dos palabras','Sigue órdenes sencillas','Juega a imitar']},
  {hasta:36,titulo:'2 a 3 años',items:['Sube escaleras','Frases de 3 palabras','Juega con otros niños','Control de esfínteres en proceso']},
  {hasta:60,titulo:'3 a 5 años',items:['Salta en un pie','Cuenta una historia corta','Dibuja una persona','Se viste con ayuda mínima']},
  {hasta:216,titulo:'5 años o más',items:['Rendimiento escolar adecuado','Socializa con sus pares','Sin problemas de conducta referidos','Actividad física regular']}
];
const SIGNOS_PELIGRO=[['no_bebe','No puede beber ni tomar el pecho'],['vomita_todo','Vomita todo'],['convulsiones','Convulsiones'],['letargico','Letárgico o inconsciente'],['tiraje','Tiraje subcostal'],['estridor','Estridor en reposo'],['deshidratacion','Signos de deshidratación'],['fiebre_rn','Fiebre o hipotermia en menor de 2 meses']];
const VACUNAS=['BCG','Hepatitis B (recién nacido)','Rotavirus','Neumococo conjugada','Hexavalente','Pentavalente','Polio (IPV / bOPV)','SRP (sarampión, rubéola, paperas)','Varicela','Fiebre amarilla','DPT (refuerzo)','Influenza','Hepatitis A','HPV','dT','Otra'];

/* ---------------- Pantalla ---------------- */
function estilos(){if($('auroPediatriaCSS'))return;const s=document.createElement('style');s.id='auroPediatriaCSS';s.textContent=`
#pediatria .ped-shell{display:grid;gap:16px;grid-template-columns:minmax(0,1fr)}#pediatria .ped-panel,#pediatria .ped-context{min-width:0}
#pediatria .ped-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding-bottom:14px;border-bottom:1px solid #e5e7eb}
#pediatria .ped-head h4{margin:0;font-weight:900}#pediatria .ped-head p{margin:4px 0 0;color:#6b7280}
#pediatria .ped-actions-block{display:grid;gap:7px;justify-items:end;min-width:300px;background:linear-gradient(135deg,#fff,#f0fdfa);border:1px solid #99f6e4;border-radius:20px;padding:12px 14px;box-shadow:0 12px 26px rgba(14,116,144,.07)}
#pediatria .ped-actions{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}
#pediatria .ped-btn-restore{background:#fff;color:#0e7490;border:1px solid #a5f3fc;border-radius:13px;padding:9px 13px;font-weight:800}
#pediatria #pedBtnGuardar{min-width:190px;transition:background-color .24s,transform .18s}
#pediatria #pedBtnGuardar.ped-ok{background:#15803d!important;border-color:#15803d!important;color:#fff!important}
#pediatria #pedBtnGuardar.ped-err{background:#b91c1c!important;border-color:#b91c1c!important;color:#fff!important}
#pediatria .ped-record{font-size:12px;color:#475569;font-weight:750;width:100%}
#pediatria .ped-record.saved{color:#166534;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:8px 10px}
#pediatria .ped-context{border:1px solid #a5f3fc;background:linear-gradient(135deg,#ecfeff,#fff);border-radius:20px;padding:14px}
#pediatria .ped-grid4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
#pediatria .ped-item{border:1px solid #e5e7eb;background:#fff;border-radius:14px;padding:10px;min-width:0}
#pediatria .ped-item small{display:block;color:#6b7280;text-transform:uppercase;font-size:10px;font-weight:850}#pediatria .ped-item b{font-size:13px;word-break:break-word}
#pediatria .ped-panel{border:1px solid #e5e7eb;border-radius:20px;padding:16px;background:#fff}#pediatria .ped-dosis-base{padding:8px 12px;border:1px dashed #cbd5e1;border-radius:12px;color:#334155;background:#f8fafc;font-size:14px}#pediatria .ped-dosis-resultado:empty{display:none}#pediatria .ped-dosis-resultado{margin-top:12px;border:1px solid #fde68a;background:#fffbeb;border-radius:14px;padding:12px 14px;color:#1f2937;font-size:14px;line-height:1.45}#pediatria .ped-dosis-resultado b{color:#7a174f}#pediatria .ped-dosis-resultado .ped-dosis-aviso{display:block;margin-top:8px;font-size:12px;color:#92400e}#pediatria .ped-dosis-resultado ul{margin:6px 0 0;padding-left:18px}
#pediatria .ped-title{font-weight:900;margin-bottom:12px;display:flex;align-items:center;gap:8px}#pediatria .ped-title i{color:#0e7490}
#pediatria .ped-title .ped-note{font-weight:650;font-size:12px;color:#64748b;margin-left:auto}
#pediatria .ped-checks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#pediatria .ped-check{border:1px solid #e5e7eb;border-radius:14px;padding:9px 10px;display:flex;align-items:center;gap:8px;background:#fff;margin:0}
#pediatria .ped-check input{width:17px;height:17px;accent-color:#0e7490;flex:0 0 auto}
#pediatria .ped-alert{display:none;border-radius:14px;padding:11px 12px;font-weight:700}
#pediatria .ped-alert.show{display:block}#pediatria .ped-alert.warn{background:#fff7ed;color:#9a3412}#pediatria .ped-alert.danger{background:#fef2f2;color:#991b1b;border:1px solid #fecaca}#pediatria .ped-alert.info{background:#eff6ff;color:#1e40af}
#pediatria .ped-status{display:none;border-radius:16px;padding:13px 15px;font-weight:700}#pediatria .ped-status.success{display:block;background:#f0fdf4;color:#166534;border:1px solid #bbf7d0}#pediatria .ped-status.error{display:block;background:#fef2f2;color:#991b1b;border:1px solid #fecaca}#pediatria .ped-status.info{display:block;background:#eff6ff;color:#1e40af;border:1px solid #bfdbfe}
#pediatria .ped-z{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}
#pediatria .ped-z .ped-item b{font-size:18px}#pediatria .ped-z .ped-item.bajo b{color:#b91c1c}#pediatria .ped-z .ped-item.alto b{color:#b45309}#pediatria .ped-z .ped-item.normal b{color:#15803d}
#pediatria .ped-chart{width:100%;height:auto;border:1px solid #e5e7eb;border-radius:14px;background:#fff}
#pediatria .ped-vac-table{width:100%;font-size:13px}#pediatria .ped-vac-table th{font-size:11px;color:#64748b;text-transform:uppercase}
#pediatria .ped-vac-table td,#pediatria .ped-vac-table th{padding:6px;border-bottom:1px solid #f1f5f9;vertical-align:middle}
#pediatria .ped-tabla-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}#pediatria .ped-vac-table{min-width:620px}
#pediatria .ped-soft{background:#fff;border:1px solid #cbd5e1;border-radius:11px;padding:7px 11px;font-weight:700;font-size:13px}
#pediatria .ped-muted{color:#64748b;font-size:12px}
#pediatria .module-patient-card:empty{display:none}
#pediatria .ped-shell.ped-adulto .ped-panel,#pediatria .ped-shell.ped-adulto .ped-barra,#pediatria .ped-shell.ped-adulto #pedAlertaDocumento{display:none!important}
@media(min-width:761px){#pediatria .ped-barra{margin-right:150px}}
#pediatria .ped-head .ped-record{width:auto;max-width:340px;text-align:right}
#pediatria .ped-barra{position:sticky;bottom:12px;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 14px;border-radius:18px;background:#fff;backdrop-filter:blur(8px);border:1px solid #a5f3fc;box-shadow:0 14px 32px rgba(14,116,144,.14)}
#pediatria .ped-barra-estado{font-size:13px;font-weight:750;color:#475569}
#pediatria .ped-barra-estado.pendiente{color:#b45309}
#pediatria .ped-barra-botones{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}
@media(max-width:760px){#pediatria .ped-barra{flex-direction:column;align-items:stretch;bottom:8px}#pediatria .ped-barra-botones button{flex:1}#pediatria .ped-head .ped-record{text-align:left;max-width:none;margin-top:8px}}
/* IASYN 2.30.1 · aspecto: casillas de una fila a la misma altura aunque el título use 2 líneas; espacio para la mascota; volver desde Examen físico. */
#pediatria .row.g-3>[class*="col-"]{display:flex;flex-direction:column}
#pediatria .row.g-3>[class*="col-"]>.form-control,#pediatria .row.g-3>[class*="col-"]>.form-select{margin-top:auto}
#pediatria .ped-alert .ped-ir-examen{margin-left:10px;background:#fff;color:#0e7490;border:1px solid #a5f3fc;border-radius:11px;padding:4px 10px;font-weight:800;font-size:13px}
@media(min-width:761px){#pediatria .pdoc-acc{margin-right:70px}}
#pedVolverChip{display:inline-flex;align-items:center;margin:0 0 10px;background:#ecfeff;color:#0e7490;border:1px solid #a5f3fc;border-radius:999px;padding:6px 14px;font-weight:800;font-size:13px}
@media(max-width:760px){#pediatria .ped-head{display:block}#pediatria .ped-actions-block{margin-top:12px;min-width:0;justify-items:stretch}#pediatria .ped-actions button{flex:1}#pediatria .ped-grid4,#pediatria .ped-checks{grid-template-columns:1fr}#pediatria .ped-z{grid-template-columns:repeat(2,1fr)}}
`;document.head.appendChild(s)}
function chk(id,l){return `<label class="ped-check"><input id="${id}" type="checkbox"><span>${esc(l)}</span></label>`}
function sel(id,opts,ph='No registrado'){return `<select id="${id}" class="form-select"><option value="">${esc(ph)}</option>${opts.map(o=>`<option>${esc(o)}</option>`).join('')}</select>`}
function renderizar(){
  const sec=$('pediatria');if(!sec)return false;estilos();
  const TAM=['Normal','Alterado','Pendiente','No realizado'];
  sec.innerHTML=`<div class="cardx p-4 ped-shell">
<div class="ped-head"><div><h4><i class="bi bi-balloon-heart me-2"></i>Pediatría</h4><p>Registro por atención. Peso y talla vienen de Examen físico; diagnóstico, próximo control y documentos, de sus módulos.</p></div><div id="pedEstadoRegistro" class="ped-record">Consulta — · Sin registro de Pediatría</div></div>
<div class="module-patient-card" data-module-patient="Pediatría"></div>
<div id="pedAlertaAtencion" class="ped-alert warn"><i class="bi bi-exclamation-triangle me-1"></i>Debe seleccionar paciente e iniciar una atención.</div>
<div id="pedAlertaAdulto" class="ped-alert info"><i class="bi bi-person-check me-1"></i><b>Este paciente es adulto (18 años o más): Pediatría no aplica.</b> Registre la consulta en los demás módulos. Lo que ya está guardado no se modifica.</div>
<div id="pedAlertaDocumento" class="ped-alert warn"><i class="bi bi-person-vcard me-1"></i>El niño aún no tiene número de identidad (NUI) registrado. Complételo en la ficha del paciente cuando lo inscriban (inscripción ordinaria: hasta los 90 días).</div>
<div class="ped-context"><div class="ped-grid4"><div class="ped-item"><small>Paciente</small><b id="pedCtxPaciente">—</b></div><div class="ped-item"><small>Edad</small><b id="pedCtxEdad">—</b></div><div class="ped-item"><small>Etapa</small><b id="pedCtxEtapa">—</b></div><div class="ped-item"><small>Consulta</small><b id="pedCtxConsulta">—</b></div></div></div>
<div id="pedEstadoModulo" class="ped-status"></div>

<div class="ped-panel"><div class="ped-title"><i class="bi bi-people"></i>Representante y acompañante<span class="ped-note">El representante se guarda en la ficha del paciente</span></div><div class="row g-3">
<div class="col-md-3"><label class="form-label fw-bold">Nombres del representante</label><input id="pedRepNombres" class="form-control"></div>
<div class="col-md-3"><label class="form-label fw-bold">Apellidos del representante</label><input id="pedRepApellidos" class="form-control"></div>
<div class="col-md-2"><label class="form-label fw-bold">Parentesco</label>${sel('pedRepParentesco',['Madre','Padre','Tutor legal','Abuela','Abuelo','Otro'],'Seleccionar')}</div>
<div class="col-md-2"><label class="form-label fw-bold">Cédula del representante</label><input id="pedRepDocumento" class="form-control" inputmode="numeric"></div>
<div class="col-md-2"><label class="form-label fw-bold">Teléfono / WhatsApp</label><input id="pedRepTelefono" class="form-control" inputmode="tel"></div>
<div class="col-md-6"><label class="form-label fw-bold">Hoy lo acompaña</label><input id="pedAcompNombre" class="form-control" placeholder="Vacío si vino solo"></div>
<div class="col-md-6"><label class="form-label fw-bold">Parentesco del acompañante</label><input id="pedAcompParentesco" class="form-control"></div></div></div>

<div class="ped-panel"><div class="ped-title"><i class="bi bi-stars"></i>Nacimiento<span class="ped-note">Se llena una vez; se guarda en la historia clínica</span></div><div class="row g-3">
<div class="col-md-2"><label class="form-label fw-bold">Semanas al nacer</label><input id="pedNacSemanas" type="number" min="20" max="45" class="form-control"></div>
<div class="col-md-2"><label class="form-label fw-bold">Peso al nacer (g)</label><input id="pedNacPeso" type="number" min="300" max="7000" class="form-control"></div>
<div class="col-md-2"><label class="form-label fw-bold">Talla al nacer (cm)</label><input id="pedNacTalla" type="number" step="0.1" class="form-control"></div>
<div class="col-md-2"><label class="form-label fw-bold">PC al nacer (cm)</label><input id="pedNacPc" type="number" step="0.1" class="form-control"></div>
<div class="col-md-2"><label class="form-label fw-bold">Apgar 1 min</label><input id="pedApgar1" type="number" min="0" max="10" class="form-control"></div>
<div class="col-md-2"><label class="form-label fw-bold">Apgar 5 min</label><input id="pedApgar5" type="number" min="0" max="10" class="form-control"></div>
<div class="col-md-4"><label class="form-label fw-bold">Tipo de parto</label>${sel('pedTipoParto',['Vaginal','Cesárea','Instrumentado'])}</div>
<div class="col-md-4"><label class="form-label fw-bold">Tamizaje metabólico</label>${sel('pedTamMetabolico',TAM)}</div>
<div class="col-md-4"><label class="form-label fw-bold">Lactancia al nacer</label>${sel('pedLactanciaInicial',['Primera hora','Después de la primera hora','No recibió'])}</div>
<div class="col-md-4"><label class="form-label fw-bold">Tamizaje auditivo</label>${sel('pedTamAuditivo',TAM)}</div>
<div class="col-md-4"><label class="form-label fw-bold">Reflejo rojo (visual)</label>${sel('pedTamVisual',TAM)}</div>
<div class="col-md-4"><label class="form-label fw-bold">Tamizaje cardiaco</label>${sel('pedTamCardiaco',TAM)}</div></div></div>

<div class="ped-panel"><div class="ped-title"><i class="bi bi-graph-up"></i>Crecimiento<span class="ped-note">Tablas OMS · sugerencia, decide el médico</span></div>
<div class="row g-3 mb-2"><div class="col-md-3"><label class="form-label fw-bold">Peso (kg)</label><input id="pedPesoLectura" class="form-control" readonly placeholder="De Examen físico"></div>
<div class="col-md-3"><label class="form-label fw-bold">Talla (cm)</label><input id="pedTallaLectura" class="form-control" readonly placeholder="De Examen físico"></div>
<div class="col-md-3"><label class="form-label fw-bold">Perímetro cefálico (cm)</label><input id="pedPc" type="number" step="0.1" min="20" max="65" class="form-control" readonly placeholder="De Examen físico"></div>
<div class="col-md-3 d-flex align-items-end"><button type="button" class="ped-soft w-100" id="pedBtnCalcular"><i class="bi bi-calculator me-1"></i>Calcular</button></div></div>
<div id="pedAvisoMedidas" class="ped-alert warn"><i class="bi bi-info-circle me-1"></i>Registre peso y talla en Examen físico para calcular el crecimiento.<button type="button" id="pedBtnIrExamen" class="ped-ir-examen"><i class="bi bi-arrow-right-circle me-1"></i>Ir a Examen físico</button></div>
<div class="ped-z"><div class="ped-item" id="pedZBoxPE"><small>Peso / edad</small><b id="pedZPE">—</b></div><div class="ped-item" id="pedZBoxTE"><small>Talla / edad</small><b id="pedZTE">—</b></div><div class="ped-item" id="pedZBoxPT"><small>Peso / talla</small><b id="pedZPT">—</b></div><div class="ped-item" id="pedZBoxIMC"><small>IMC / edad</small><b id="pedZIMC">—</b></div><div class="ped-item" id="pedZBoxPC"><small>PC / edad</small><b id="pedZPC">—</b></div></div>
<div class="row g-3 mt-1"><div class="col-md-12"><label class="form-label fw-bold">Estado nutricional</label><input id="pedEstadoNutricional" class="form-control" placeholder="Se sugiere al calcular; puede corregirlo"></div></div>
<div class="mt-3"><svg id="pedGrafico" class="ped-chart" viewBox="0 0 640 220" role="img" aria-label="Evolución de la puntuación z"></svg><div class="ped-muted mt-1">Evolución en puntuación z por consulta (línea verde: 0; zona sombreada: −2 a +2).</div></div></div>

<div class="ped-panel"><div class="ped-title"><i class="bi bi-puzzle"></i>Desarrollo<span class="ped-note" id="pedHitosRango">—</span></div><div class="ped-checks" id="pedHitos"></div>
<div class="row g-3 mt-1"><div class="col-md-4"><label class="form-label fw-bold">Valoración del desarrollo</label>${sel('pedDesarrolloValor',['Adecuado para la edad','Vigilar','Posible retraso: referir'])}</div><div class="col-md-8"><label class="form-label fw-bold">Notas del desarrollo</label><input id="pedDesarrolloNota" class="form-control"></div></div></div>

<div class="ped-panel"><div class="ped-title"><i class="bi bi-cup-hot"></i>Alimentación</div><div class="row g-3">
<div class="col-md-4"><label class="form-label fw-bold">Lactancia</label>${sel('pedLactancia',['Materna exclusiva','Materna + fórmula','Solo fórmula','Ya no lacta'])}</div>
<div class="col-md-4"><label class="form-label fw-bold">Alimentación complementaria</label>${sel('pedComplementaria',['Aún no inicia','Inició','Dieta familiar'])}</div>
<div class="col-md-4"><label class="form-label fw-bold">Suplementos</label><input id="pedSuplementos" class="form-control" placeholder="Hierro, vitamina A, micronutrientes…"></div>
<div class="col-md-12"><label class="form-label fw-bold">Notas de alimentación</label><input id="pedAlimentacionNota" class="form-control"></div></div></div>

<div class="ped-panel"><div class="ped-title"><i class="bi bi-exclamation-octagon"></i>Signos de peligro (AIEPI)</div><div class="ped-checks">${SIGNOS_PELIGRO.map(([k,l])=>chk('pedSigno_'+k,l)).join('')}</div>
<div id="pedAlertaPeligro" class="ped-alert danger mt-2"><i class="bi bi-hospital me-1"></i>Hay signos de peligro: valorar referencia urgente.</div></div>

<div class="ped-panel"><div class="ped-title"><i class="bi bi-shield-plus"></i>Vacunas de la infancia<span class="ped-note">COVID-19, HPV y Hepatitis B de adulto siguen en Antecedentes</span></div>
<div class="row g-3 mb-2"><div class="col-md-4"><label class="form-label fw-bold">¿Vacunas al día?</label>${sel('pedVacunasAlDia',['Sí, completas para la edad','Incompletas','No trae carné'])}</div></div>
<div class="ped-tabla-scroll"><table class="ped-vac-table"><thead><tr><th>Vacuna</th><th>Dosis</th><th>Fecha</th><th>Lote</th><th>Dónde</th><th></th></tr></thead><tbody id="pedVacunasBody"></tbody></table></div>
<button type="button" class="ped-soft mt-2" id="pedBtnAgregarVacuna"><i class="bi bi-plus-lg me-1"></i>Agregar vacuna aplicada o registrada hoy</button>
<div class="mt-3"><button type="button" class="ped-soft" id="pedBtnCarnet"><i class="bi bi-card-checklist me-1"></i>Ver carnet de vacunas y controles</button><div id="pedCarnet" class="mt-2"></div></div></div>

<div class="ped-panel ped-dosis"><div class="ped-title"><i class="bi bi-capsule"></i>Dosis de referencia por peso<span class="ped-note">Por validar por la doctora · no se copia a la receta</span></div>
<div class="row g-3"><div class="col-md-6"><label class="form-label fw-bold">Medicamento</label><select id="pedDosisMed" class="form-select"><option value="">Seleccione…</option></select></div>
<div class="col-md-6"><label class="form-label fw-bold">Peso y edad que se usan</label><div id="pedDosisBase" class="ped-dosis-base">—</div></div></div>
<div id="pedDosisResultado" class="ped-dosis-resultado" aria-live="polite"></div></div>
<div class="ped-panel"><div class="ped-title"><i class="bi bi-shield-exclamation"></i>Protección</div>
${chk('pedSospechaMaltrato','Sospecha de violencia o maltrato')}
<div id="pedAvisoMaltrato" class="ped-alert danger mt-2">Llene el Formulario 094 del MSP y notifique a la Fiscalía o a la Junta Cantonal de Protección de Derechos.</div>
<div class="row g-3 mt-1" id="pedFila094"><div class="col-md-6"><label class="form-label fw-bold">Formulario 094</label>${sel('pedForm094',['Llenado y notificado','Pendiente'],'Sin registro')}</div></div></div>

<div class="ped-panel"><div class="ped-title"><i class="bi bi-journal-text"></i>Observaciones pediátricas<span class="ped-note">El diagnóstico y el próximo control se registran en Diagnóstico y Plan</span></div>
<textarea id="pedObservaciones" rows="3" class="form-control" placeholder="Notas propias de esta consulta pediátrica"></textarea></div>
<div class="ped-barra"><div class="ped-barra-estado" id="pedEstadoBarra">Sin cambios por guardar</div><div class="ped-barra-botones"><button type="button" class="ped-btn-restore" id="pedBtnRecargar"><i class="bi bi-arrow-counterclockwise me-1"></i>Restablecer</button><button type="button" class="btn-auro" id="pedBtnGuardar"><i class="bi bi-save me-1"></i>Guardar Pediatría</button></div></div>
</div>`;
  $('pedBtnGuardar')?.addEventListener('click',guardar);
  $('pedBtnRecargar')?.addEventListener('click',async()=>{const m='¿Descartar cambios no guardados y recuperar la última versión guardada?';const ok=await (typeof window.auroConfirmarPremiumV1==='function'?window.auroConfirmarPremiumV1(m,{textoSi:'Descartar y recuperar',textoNo:'Seguir editando'}):Promise.resolve(confirm(m)));if(ok)cargar(true)});
  $('pedBtnCalcular')?.addEventListener('click',()=>{calcularCrecimiento(true);cambiosUsuario=true});
  $('pedBtnAgregarVacuna')?.addEventListener('click',()=>{agregarFilaVacuna({fecha:fechaHoy(),lugar:'Este establecimiento'});cambiosUsuario=true});
  $('pedBtnCarnet')?.addEventListener('click',mostrarCarnet);
  $('pedBtnIrExamen')?.addEventListener('click',irExamen);
  llenarDosis();$('pedDosisMed')?.addEventListener('change',pintarDosis);$('hcPeso')?.addEventListener('input',pintarDosis);$('hcPerimetroCefalico')?.addEventListener('change',()=>{try{if($('pediatria')&&contextoActual().id_atencion)calcularCrecimiento(false)}catch(_){}});
  sec.addEventListener('change',ev=>{const id=ev.target?.id||'';if(id.startsWith('pedSigno_'))pintarAlertas();if(id==='pedSospechaMaltrato')pintarAlertas();if(id==='pedPc')calcularCrecimiento(false)});
  sec.addEventListener('input',ev=>{const e=ev.target;if(e&&e.matches('input,select,textarea')&&!e.readOnly&&!e.disabled&&!e.closest('.ped-dosis')){cambiosUsuario=true;pintarBarra()}});
  sec.addEventListener('change',ev=>{const e=ev.target;if(e&&e.matches('input,select,textarea')&&!e.readOnly&&!e.disabled&&!e.closest('.ped-dosis')){cambiosUsuario=true;pintarBarra()}});
  pintarAlertas();return true
}
function agregarFilaVacuna(v){
  const tb=ctl('pedVacunasBody');if(!tb)return;const tr=document.createElement('tr');
  tr.innerHTML=`<td><select class="form-select form-select-sm ped-vac-nombre"><option value="">Seleccionar</option>${VACUNAS.map(n=>`<option${n===v.vacuna?' selected':''}>${esc(n)}</option>`).join('')}</select></td><td><input class="form-control form-control-sm ped-vac-dosis" value="${esc(v.dosis)}" placeholder="1.ª, 2.ª, refuerzo"></td><td><input type="date" class="form-control form-control-sm ped-vac-fecha" value="${esc(fechaISO(v.fecha))}"></td><td><input class="form-control form-control-sm ped-vac-lote" value="${esc(v.lote)}"></td><td><input class="form-control form-control-sm ped-vac-lugar" value="${esc(v.lugar)}"></td><td><button type="button" class="ped-soft ped-vac-quitar" title="Quitar"><i class="bi bi-x-lg"></i></button></td>`;
  if(v.vacuna&&!VACUNAS.includes(v.vacuna)){const s=tr.querySelector('.ped-vac-nombre');const o=document.createElement('option');o.textContent=v.vacuna;o.selected=true;s.appendChild(o)}
  tr.querySelector('.ped-vac-quitar').addEventListener('click',()=>{tr.remove();cambiosUsuario=true});tb.appendChild(tr)
}
function vacunasPantalla(){return [...(ctl('pedVacunasBody')?.querySelectorAll('tr')||[])].map(tr=>({vacuna:txt(tr.querySelector('.ped-vac-nombre')?.value),dosis:txt(tr.querySelector('.ped-vac-dosis')?.value),fecha:txt(tr.querySelector('.ped-vac-fecha')?.value),lote:txt(tr.querySelector('.ped-vac-lote')?.value),lugar:txt(tr.querySelector('.ped-vac-lugar')?.value)})).filter(v=>v.vacuna)}
function pintarAlertas(){
  const peligro=SIGNOS_PELIGRO.some(([k])=>getV('pedSigno_'+k));ctl('pedAlertaPeligro')?.classList.toggle('show',peligro);
  const m=!!getV('pedSospechaMaltrato');ctl('pedAvisoMaltrato')?.classList.toggle('show',m);const f=ctl('pedFila094');if(f)f.style.display=m?'':'none'
}
function pintarHitos(meses,guardados){
  const box=ctl('pedHitos');if(!box)return;const g=guardados||{};
  const r=HITOS.find(h=>meses!=null&&meses<h.hasta)||HITOS[HITOS.length-1];
  const titulo=g.rango||(meses==null?'':r.titulo);const lista=Array.isArray(g.items)&&g.items.length?g.items:(meses==null?[]:r.items);
  setT('pedHitosRango',titulo?`Hitos esperados: ${titulo}`:'Registre la fecha de nacimiento');
  box.dataset.rango=titulo;box.innerHTML=lista.map((it,i)=>chk('pedHito_'+i,typeof it==='string'?it:it.texto)).join('');
  lista.forEach((it,i)=>{const e=ctl('pedHito_'+i);if(e)e.checked=!!(typeof it==='object'?it.logrado:(g.logrados||[]).includes(it))})
}
function hitosPantalla(){const box=ctl('pedHitos');const items=[...(box?.querySelectorAll('label.ped-check')||[])].map((l,i)=>({texto:txt(l.textContent),logrado:!!ctl('pedHito_'+i)?.checked}));return{rango:box?.dataset.rango||'',items,valoracion:getV('pedDesarrolloValor'),nota:getV('pedDesarrolloNota')}}

/* 2.30.1: ir a Examen físico para registrar peso y talla, con botón para volver a Pediatría. No guarda nada. */
function botonAtencion(panel){return [...document.querySelectorAll('.menu-attention button')].find(x=>(x.getAttribute('onclick')||'').includes("'"+panel+"'"))||null}
function irPanel(panel){
  if(typeof window.navegarAtencionActiva==='function'){window.navegarAtencionActiva(panel,botonAtencion(panel));return}
  const t=[...document.querySelectorAll('.clinical-tabs button')].find(x=>(x.getAttribute('onclick')||'').includes("'"+panel+"'"));
  if(typeof window.showClinicalTab==='function')window.showClinicalTab(panel,t||null)
}
function chipVolver(mostrar){
  const viejo=$('pedVolverChip');if(!mostrar){if(viejo)viejo.remove();return}
  const panel=$('hc_examen');if(!panel||viejo)return;
  const c=document.createElement('button');c.type='button';c.id='pedVolverChip';c.innerHTML='<i class="bi bi-arrow-left me-1"></i>Volver a Pediatría';
  c.addEventListener('click',()=>{c.remove();irPanel('hc_pediatria');setTimeout(()=>{try{calcularCrecimiento(false);pintarDosis()}catch(_){}},350)});
  panel.insertBefore(c,panel.firstChild)
}
function irExamen(){
  try{irPanel('hc_examen');chipVolver(true);setTimeout(()=>{try{const p=$('hcPeso');if(p){p.scrollIntoView({block:'center',behavior:'smooth'});p.focus({preventScroll:true})}}catch(_){}},400)}catch(e){console.warn(MODULO,e)}
}

/* ---------------- Crecimiento ---------------- */
function medidasExamen(){return{peso:txt($('hcPeso')?.value).replace(',','.'),talla:txt($('hcTalla')?.value).replace(',','.'),pc:txt($('hcPerimetroCefalico')?.value).replace(',','.')}}
function claseZ(z){if(typeof z!=='number')return '';if(z<-2)return 'bajo';if(z>2)return 'alto';return 'normal'}
function pintarZ(z){
  const m=[['pedZPE','pedZBoxPE','z_peso_edad'],['pedZTE','pedZBoxTE','z_talla_edad'],['pedZPT','pedZBoxPT','z_peso_talla'],['pedZIMC','pedZBoxIMC','z_imc_edad'],['pedZPC','pedZBoxPC','z_pc_edad']];
  m.forEach(([t,b,k])=>{const v=z?.[k];setT(t,typeof v==='number'||txt(v)?(Number(v)>0?'+':'')+Number(v).toFixed(2):'—');const e=ctl(b);if(e){e.classList.remove('bajo','alto','normal');const c=claseZ(Number(v));if(txt(v)&&c)e.classList.add(c)}})
}
let zActual={};
function calcularCrecimiento(forzarSugerencia){
  const c=contextoActual(),p=c.paciente||{};const e=edadDesde(p.fecha_nacimiento||$('hcNacimiento')?.value,c.fecha_atencion);
  const med=medidasExamen();setV('pedPesoLectura',med.peso);setV('pedTallaLectura',med.talla);if(med.pc)setV('pedPc',med.pc);
  ctl('pedAvisoMedidas')?.classList.toggle('show',!(parseFloat(med.peso)>0&&parseFloat(med.talla)>0));
  if(!e){pintarZ({});return {}}
  const z=calcularZ({sexo:p.sexo||$('hcSexo')?.value,meses:e.meses,peso:med.peso,talla:med.talla,pc:getV('pedPc')});
  zActual=z;pintarZ(z);
  const sug=clasificar(z,e.meses);if(sug&&(forzarSugerencia||!getV('pedEstadoNutricional')))setV('pedEstadoNutricional',sug);
  pintarGrafico();return z
}
function pintarGrafico(){
  const svg=ctl('pedGrafico');if(!svg)return;
  const puntos=historialPaciente.filter(r=>txt(r.id_atencion)!==contextoActual().id_atencion).map(r=>({m:parseFloat(r.edad_meses),pe:parseFloat(r.z_peso_edad),te:parseFloat(r.z_talla_edad)}));
  const c=contextoActual(),e=edadDesde((c.paciente||{}).fecha_nacimiento||$('hcNacimiento')?.value,c.fecha_atencion);
  if(e)puntos.push({m:e.meses,pe:zActual.z_peso_edad,te:zActual.z_talla_edad,hoy:true});
  const ok=puntos.filter(p=>!isNaN(p.m)&&(typeof p.pe==='number'&&!isNaN(p.pe)||typeof p.te==='number'&&!isNaN(p.te)));
  const W=640,H=220,L=40,R=12,T=12,B=28;const maxM=Math.max(12,...ok.map(p=>p.m))*1.05,minM=Math.max(0,Math.min(...ok.map(p=>p.m),0));
  const x=m=>L+(m-minM)/(maxM-minM||1)*(W-L-R),y=z=>T+(4-Math.max(-4,Math.min(4,z)))/8*(H-T-B);
  let s=`<rect x="${L}" y="${y(2)}" width="${W-L-R}" height="${y(-2)-y(2)}" fill="#ecfeff"/>`;
  [-3,-2,0,2,3].forEach(z=>{s+=`<line x1="${L}" x2="${W-R}" y1="${y(z)}" y2="${y(z)}" stroke="${z===0?'#16a34a':'#cbd5e1'}" stroke-dasharray="${z===0?'':'4 4'}"/><text x="${L-6}" y="${y(z)+4}" font-size="10" text-anchor="end" fill="#64748b">${z>0?'+':''}${z}</text>`});
  const linea=(k,col)=>{const ps=ok.filter(p=>typeof p[k]==='number'&&!isNaN(p[k])).sort((a,b)=>a.m-b.m);if(!ps.length)return '';return `<polyline fill="none" stroke="${col}" stroke-width="2.5" points="${ps.map(p=>`${x(p.m).toFixed(1)},${y(p[k]).toFixed(1)}`).join(' ')}"/>`+ps.map(p=>`<circle cx="${x(p.m).toFixed(1)}" cy="${y(p[k]).toFixed(1)}" r="${p.hoy?5:3.5}" fill="${col}"/>`).join('')};
  s+=linea('pe','#0e7490')+linea('te','#a855f7');
  s+=`<text x="${L}" y="${H-8}" font-size="11" fill="#64748b">Edad (meses)</text><circle cx="${W-210}" cy="${H-12}" r="4" fill="#0e7490"/><text x="${W-202}" y="${H-8}" font-size="11" fill="#334155">Peso/edad</text><circle cx="${W-120}" cy="${H-12}" r="4" fill="#a855f7"/><text x="${W-112}" y="${H-8}" font-size="11" fill="#334155">Talla/edad</text>`;
  if(!ok.length)s+=`<text x="${W/2}" y="${H/2}" font-size="13" text-anchor="middle" fill="#94a3b8">Sin mediciones todavía</text>`;
  svg.innerHTML=s
}

/* ---------------- Carnet ---------------- */
function mostrarCarnet(){
  const box=ctl('pedCarnet');if(!box)return;
  const c=contextoActual();const filas=[];
  const todos=historialPaciente.filter(r=>txt(r.id_atencion)!==c.id_atencion).concat([{fecha_atencion:c.fecha_atencion,numero_consulta:c.numero_consulta,vacunas_aplicadas_json:vacunasPantalla(),proximo_control:txt(window.historiaActual?.proximo_control)}]);
  todos.forEach(r=>parseJSON(r.vacunas_aplicadas_json,[]).forEach(v=>filas.push(v)));
  unirVacunasAntecedentes(filas);
  filas.sort((a,b)=>txt(a.fecha).localeCompare(txt(b.fecha)));
  const controles=todos.filter(r=>txt(r.fecha_atencion)).map(r=>`<li>${esc(fechaISO(r.fecha_atencion))} · consulta ${esc(r.numero_consulta||'—')}${txt(r.proximo_control)?` · próximo control ${esc(fechaISO(r.proximo_control))}`:''}</li>`).join('');
  box.innerHTML=`<div class="ped-item"><small>Vacunas registradas</small>${filas.length?`<table class="ped-vac-table"><tbody>${filas.map(v=>`<tr><td>${esc(v.vacuna)}</td><td>${esc(v.dosis)}</td><td>${esc(fechaISO(v.fecha))}</td><td>${esc(v.lote)}</td><td>${esc(v.lugar)}</td></tr>`).join('')}</tbody></table>`:'<div class="ped-muted">Sin vacunas registradas (Pediatría ni Antecedentes).</div>'}${filas.some(v=>v.origen==='Antecedentes')?'<div class="ped-muted">Las marcadas «Antecedentes» vienen de Antecedentes personales: se muestran aquí, no se copian.</div>':''}${htmlEsquema(filas)}<small class="mt-2">Controles</small><ul class="mb-0">${controles||'<li>—</li>'}</ul></div>`
}

/* 1.5.0: CARNET ÚNICO. Las vacunas de Antecedentes personales (mismo paciente, ya cargadas en pantalla)
   se MUESTRAN junto a las de Pediatría. Solo lectura: no se copian ni se guardan otra vez. */
const VAC_ANTECEDENTES=[['Covid','COVID-19',4],['Hpv','HPV',3],['HepB','Hepatitis B',3],['Influenza','Influenza',2],['Tdpa','dT / Tdap',2],['Neumococo','Neumococo',2],['Srp','SRP (sarampión, rubéola, paperas)',2],['Varicela','Varicela',2],['FiebreAmarilla','Fiebre amarilla',1]];
function vacunasAntecedentes(){
  const out=[];if(!$('hcVacSrpAdm1')&&!$('hcVacCovidAdm1'))return out;
  VAC_ANTECEDENTES.forEach(([k,nombre,n])=>{for(let i=1;i<=n;i++){
    const f=txt($('hcVac'+k+'Adm'+i)?.value),ap=!!$('hcVac'+k+'Apl'+i)?.checked;
    if(f||ap)out.push({vacuna:nombre,dosis:i+'.ª',fecha:fechaISO(f)||f,lote:'',lugar:'Antecedentes',origen:'Antecedentes'})}});
  return out
}
function claveVac(v){return [txt(v.vacuna).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\(.*\)/,'').trim().slice(0,6),fechaISO(v.fecha)||txt(v.fecha)].join('|')}
function unirVacunasAntecedentes(lista){
  try{const ya=new Set(lista.map(claveVac));vacunasAntecedentes().forEach(v=>{const k=claveVac(v);if(!ya.has(k)){ya.add(k);lista.push(v)}})}catch(_){}
  return lista
}
/* 1.5.0: ESQUEMA MSP Ecuador (roll-up oct. 2025) como REFERENCIA. BORRADOR: la doctora lo valida.
   Solo muestra qué dosis se ven registradas; no marca «vacunas al día» ni decide nada. */
const ESQUEMA_MSP=[
  [0,'BCG',/bcg/,1],[0,'Hepatitis B (hasta 7.º día)',/hepatitis b/,1],
  [2,'Rotavirus',/rota/,1],[2,'Hexavalente',/hexa|penta/,1],[2,'Neumococo PCV13',/neumoc/,1],
  [4,'Rotavirus',/rota/,2],[4,'Hexavalente',/hexa|penta/,2],[4,'Neumococo PCV13',/neumoc/,2],
  [6,'Hexavalente',/hexa|penta/,3],[6,'Neumococo PCV13',/neumoc/,3],[6,'Influenza pediátrica',/influenza/,1],[7,'Influenza pediátrica (7–11 meses)',/influenza/,2],
  [12,'SRP',/srp|sarampi/,1],[12,'Fiebre amarilla',/amarilla/,1],[15,'Varicela',/varicela/,1],
  [18,'Hexavalente / DPT (4.ª)',/hexa|penta|dpt/,4],[18,'SRP',/srp|sarampi/,2],
  [60,'DPT (refuerzo)',/dpt|hexa|penta/,5],[108,'HPV',/hpv|papiloma/,1],[180,'dT',/\bdt\b|dt \/|tdap/,1]];
function htmlEsquema(filas){
  try{
    const c=contextoActual(),e=edadDesde((c.paciente||{}).fecha_nacimiento||$('hcNacimiento')?.value,c.fecha_atencion||fechaHoy());if(!e||e.anios>=18)return '';
    const m=Math.floor(e.mesesCal),nom=v=>txt(v.vacuna).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
    const items=ESQUEMA_MSP.filter(x=>x[0]<=m+6).map(([edad,vac,re,dosis])=>{const n=filas.filter(v=>re.test(nom(v))).length;const est=n>=dosis?'✅ registrada':(edad<=m?'⚠️ no registrada':'⏳ próxima');return `<tr><td>${edad<24?edad+' m':Math.round(edad/12)+' a'}</td><td>${esc(vac)}${dosis>1?' · '+dosis+'.ª':''}</td><td>${est}</td></tr>`}).join('');
    return items?`<small class="mt-2">Esquema MSP (referencia · borrador, lo valida la doctora)</small><table class="ped-vac-table"><tbody>${items}</tbody></table><div class="ped-muted">Solo compara con lo registrado. La decisión es de la doctora.</div>`:''
  }catch(_){return ''}
}

/* ---------------- Datos y guardado ---------------- */
function firma(){return JSON.stringify({a:getV('pedAcompNombre'),ap:getV('pedAcompParentesco'),pc:getV('pedPc'),en:getV('pedEstadoNutricional'),d:hitosPantalla(),al:alimentacion(),s:signos(),v:vacunasPantalla(),vd:getV('pedVacunasAlDia'),m:getV('pedSospechaMaltrato'),f:getV('pedForm094'),o:getV('pedObservaciones')})}
function nacimiento(){return{nacimiento_semanas:getV('pedNacSemanas'),nacimiento_peso_g:getV('pedNacPeso'),nacimiento_talla_cm:getV('pedNacTalla'),nacimiento_perimetro_cefalico_cm:getV('pedNacPc'),apgar_1min:getV('pedApgar1'),apgar_5min:getV('pedApgar5'),tipo_parto:getV('pedTipoParto'),tamizaje_metabolico:getV('pedTamMetabolico'),tamizaje_auditivo:getV('pedTamAuditivo'),tamizaje_visual:getV('pedTamVisual'),tamizaje_cardiaco:getV('pedTamCardiaco'),lactancia_inicial:getV('pedLactanciaInicial')}}
/* 1.3.0: el WhatsApp del representante solo se copia del teléfono si no tenía uno propio
   (antes se sobrescribía siempre, aunque fuera un número distinto). */
function whatsappRepresentante(tel){const c=contextoActual();const p=Object.assign({},c.paciente||{},fichaServidor.paciente||{});const wa=txt(p.representante_whatsapp),t0=txt(p.representante_telefono);if(wa&&wa!==t0)return wa;return tel}
function representante(){const tel=getV('pedRepTelefono');return{representante_nombres:getV('pedRepNombres'),representante_apellidos:getV('pedRepApellidos'),representante_parentesco:getV('pedRepParentesco'),representante_numero_documento:getV('pedRepDocumento'),representante_telefono:tel,representante_whatsapp:whatsappRepresentante(tel)}}
function alimentacion(){return{lactancia:getV('pedLactancia'),complementaria:getV('pedComplementaria'),suplementos:getV('pedSuplementos'),nota:getV('pedAlimentacionNota')}}
function signos(){const o={};SIGNOS_PELIGRO.forEach(([k])=>{o[k]=!!getV('pedSigno_'+k)});return o}
function construir(){
  const c=contextoActual(),e=edadDesde((c.paciente||{}).fecha_nacimiento||$('hcNacimiento')?.value,c.fecha_atencion);const z=calcularCrecimiento(false);
  return{id_pediatria:txt(registroActual?.id_pediatria),id_atencion:c.id_atencion,numero_consulta:c.numero_consulta,id_paciente:c.id_paciente,nombre_paciente:c.nombre_paciente,id_historia:c.id_historia,id_medico:c.id_medico,nombre_medico:c.nombre_medico,fecha_atencion:c.fecha_atencion,hora_atencion:c.hora_atencion,tipo_atencion:c.tipo_atencion,
    edad_texto:e?.texto||'',edad_meses:e?Math.floor(e.mesesCal):'',etapa:etapaPorEdad(e),acompanante_nombre:getV('pedAcompNombre'),acompanante_parentesco:getV('pedAcompParentesco'),perimetro_cefalico_cm:getV('pedPc'),
    z_peso_edad:z.z_peso_edad??'',z_talla_edad:z.z_talla_edad??'',z_peso_talla:z.z_peso_talla??'',z_imc_edad:z.z_imc_edad??'',z_pc_edad:z.z_pc_edad??'',estado_nutricional:getV('pedEstadoNutricional'),
    desarrollo_json:JSON.stringify(hitosPantalla()),alimentacion_json:JSON.stringify(alimentacion()),signos_alarma_json:JSON.stringify(signos()),vacunas_aplicadas_json:JSON.stringify(vacunasPantalla()),vacunas_al_dia:getV('pedVacunasAlDia'),
    sospecha_maltrato:getV('pedSospechaMaltrato')?'Sí':'No',form094_generado:getV('pedForm094'),observaciones:getV('pedObservaciones'),
    estado_registro:txt(registroActual?.estado_registro)||'Activo',creado_por:txt(registroActual?.creado_por)||usuarioActual()}
}
/* 1.3.0: si el servidor no responde en 30 s, se avisa en vez de quedar «Guardando…» sin fin.
   Reintentar es seguro: el servidor guarda UNA sola fila por atención. */
const ESPERA_GUARDADO_MS=30000;
function tokenSesion(){try{const sg=window.AUROSANAX_SEGURIDAD;if(sg&&typeof sg.obtenerToken==='function')return txt(sg.obtenerToken())}catch(_){}try{return txt(sessionStorage.getItem('iasyn_seguridad_token')||sessionStorage.getItem('aurosanax_seguridad_token'))}catch(_){return ''}}
/* 1.4.0: Pediatría en atención finalizada = corrección con motivo, igual que los demás módulos.
   El servidor decide (SCRIB 93); con el SCRIB 92 todo sigue igual que antes. */
async function post(accion,data){
  if(accion==='guardarPediatria'||accion==='editarPediatria'){
    const base=Object.assign({},data,{token:tokenSesion()});
    try{return await postSimple(accion,base)}catch(e){
      if(!e||!['AURO_MOTIVO_REQUERIDO','AURO_EXCEPCION_REQUERIDA'].includes(e.code)||typeof window.auroSolicitarMotivoCorreccionClinica!=='function')throw e;
      const m=await window.auroSolicitarMotivoCorreccionClinica({excepcional:e.code==='AURO_EXCEPCION_REQUERIDA'});
      if(!m)throw new Error('La atención está finalizada: la corrección necesita un motivo. No se guardó.');
      return await postSimple(accion,Object.assign(base,m))
    }
  }
  return postSimple(accion,data)
}
async function postSimple(accion,data){
  const url=api();if(!url)throw new Error('No está configurada la dirección del servidor.');
  let r,ctrl=null,reloj=null;
  try{ctrl=typeof AbortController==='function'?new AbortController():null;if(ctrl)reloj=setTimeout(()=>ctrl.abort(),ESPERA_GUARDADO_MS);
    r=await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({accion,data}),signal:ctrl?ctrl.signal:undefined})}
  catch(e){if(e&&e.name==='AbortError')throw new Error('El servidor no confirmó en 30 segundos. Puede que sí se haya guardado: revise y vuelva a intentar (no se duplica).');throw e}
  finally{if(reloj)clearTimeout(reloj)}
  let j=null;try{j=await r.json()}catch(_){}
  if(!j||j.success===false){const er=new Error((j&&j.message)||'El servidor no confirmó el guardado. Vuelva a intentar.');er.code=txt(j&&j.code);throw er}
  return j
}
async function getJSON(accion,params){
  const url=api();if(!url)return null;const q=Object.keys(params||{}).map(k=>`&${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`).join('');
  const r=await fetch(`${url}?accion=${encodeURIComponent(accion)}${q}&_=${Date.now()}`);if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()
}
function notificar(m,t,silencioso){const b=ctl('pedEstadoModulo');try{if(!silencioso&&typeof window.mostrarToast==='function')window.mostrarToast(m,t)}catch(_){}if(!b)return;b.className='ped-status '+t;b.textContent=m;clearTimeout(b._t);b._t=setTimeout(()=>{b.className='ped-status'},5200)}
function botonGuardar(estado,texto){const b=ctl('pedBtnGuardar');if(!b)return;b.classList.remove('ped-ok','ped-err');
  if(estado==='guardando'){b.disabled=true;b.innerHTML='<span class="spinner-border spinner-border-sm me-1"></span>Guardando Pediatría…'}
  else if(estado==='ok'){b.disabled=true;b.classList.add('ped-ok');b.innerHTML='<i class="bi bi-check-circle-fill me-1"></i>'+texto}
  else if(estado==='error'){b.disabled=false;b.classList.add('ped-err');b.innerHTML='<i class="bi bi-exclamation-triangle-fill me-1"></i>'+texto}
  else{b.disabled=false;const ex=!!txt(registroActual?.id_pediatria);b.innerHTML=`<i class="bi ${ex?'bi-arrow-repeat':'bi-save'} me-1"></i>${ex?'Actualizar Pediatría':'Guardar Pediatría'}`}}
function pintarBarra(){const b=ctl('pedEstadoBarra');if(!b)return;const c=contextoActual();const p=!!cambiosUsuario&&(firma()!==firmaBase||JSON.stringify(nacimiento())!==firmaBaseNacimiento||JSON.stringify(representante())!==firmaBaseRepresentante);b.classList.toggle('pendiente',p);b.textContent=!c.id_atencion?'Inicie una atención para guardar':(p?'Hay cambios sin guardar':(txt(registroActual?.id_pediatria)?'Todo guardado':'Sin cambios por guardar'))}
function actualizarEstado(){
  const c=contextoActual(),ex=!!txt(registroActual?.id_pediatria),q=c.numero_consulta?`Consulta N.º ${c.numero_consulta}`:'Consulta —';
  const e=ctl('pedEstadoRegistro');if(e){e.classList.toggle('saved',ex);e.textContent=ex?`${q} · Guardado en base`:`${q} · Sin registro de Pediatría`}
  if(!guardando){if(errorBoton)botonGuardar('error',errorBoton);else botonGuardar('normal')}pintarBarra()
}
async function guardar(){
  if(guardando)return;errorBoton='';
  const cA=contextoActual(),idP=txt(registroActual?.id_atencion)||ultimoIdAtencion;
  if(cA.id_atencion&&idP&&idP!==cA.id_atencion){notificar('Por seguridad no se guardó: lo que está en pantalla es de otra consulta. Se está cargando la consulta correcta; revise y guarde otra vez.','error');ultimoIdAtencion='';setTimeout(()=>cargar(true),60);return{success:false,bloqueado:true}}
  if(!cA.id_atencion||!cA.id_paciente){notificar('Seleccione paciente e inicie una atención antes de guardar.','error');return{success:false}}
  {const eA=edadDesde((cA.paciente||{}).fecha_nacimiento||$('hcNacimiento')?.value,cA.fecha_atencion);if(eA&&eA.anios>=18){notificar('Este paciente es adulto: Pediatría no aplica. No se guardó nada.','info');return{success:false,adulto:true}}}
  const fN=JSON.stringify(nacimiento()),fR=JSON.stringify(representante()),fP=firma();
  const cambiaNac=fN!==firmaBaseNacimiento,cambiaRep=fR!==firmaBaseRepresentante,cambiaPed=fP!==firmaBase;
  if(!cambiosUsuario||(!cambiaNac&&!cambiaRep&&!cambiaPed)){cambiosUsuario=false;notificar('No hay cambios en Pediatría. No se realizó ningún guardado.','info');return{success:true,sin_cambios:true}}
  guardando=true;botonGuardar('guardando');const hechos=[];
  try{
    if(cambiaPed){const r=construir();const nvAccion=r.id_pediatria?'edicion':'alta';let nv=null;try{nv=window.AURO_NOTIFICACIONES?.nvBegin?.('pediatria',nvAccion,txt(r.id_pediatria))}catch(_){}
      const j=await post(r.id_pediatria?'editarPediatria':'guardarPediatria',r);r.id_pediatria=txt(j.id||r.id_pediatria);registroActual=Object.assign({},registroActual||{},r);firmaBase=firma();hechos.push('Pediatría');
      /* 1.5.0: aviso por voz SOLO si el servidor confirmó (mismo camino que Obstetricia). */
      try{if(nv)window.AURO_NOTIFICACIONES?.nvConfirm?.(nv,{kind:'pediatria',action:nvAccion,success:j?.success!==false,confirmed:!!txt(j?.id||j?.id_pediatria||r.id_pediatria),id:txt(j?.id||j?.id_pediatria||r.id_pediatria),attention:txt(r.id_atencion)})}catch(_){}}
    if(cambiaRep){await post('editarPaciente',Object.assign({id_paciente:cA.id_paciente},representante()));firmaBaseRepresentante=fR;hechos.push('representante');try{const p=cA.paciente;if(p&&typeof p==='object')Object.assign(p,representante());if(fichaServidor.paciente)Object.assign(fichaServidor.paciente,representante())}catch(_){}}
    if(cambiaNac){if(!cA.id_historia)throw new Error('No se encontró la historia clínica del paciente para guardar los datos del nacimiento.');await post('editarHistoriaClinica',Object.assign({id_historia:cA.id_historia,id_paciente:cA.id_paciente},nacimiento()));firmaBaseNacimiento=fN;actualizarHistoriaLocal(cA.id_historia,nacimiento());hechos.push('nacimiento')}
    /* 2.30.1: el servidor puede responder «guardado» sin guardar (columna inexistente en un script viejo).
       Se comprueba con UNA lectura, solo si se envió representante o nacimiento. Si la lectura falla, no se avisa nada. */
    if(cambiaRep||cambiaNac){
      const perdidos=await comprobarGuardado(cA,cambiaRep,cambiaNac);
      if(perdidos.length){
        if(perdidos.includes('representante'))firmaBaseRepresentante='__sin_guardar__';
        if(perdidos.includes('nacimiento'))firmaBaseNacimiento='__sin_guardar__';
        cambiosUsuario=true;
        const texto='El servidor respondió, pero NO quedó guardado: '+perdidos.join(' y ')+'. Lo escrito sigue en pantalla. Avise al administrador: hay que actualizar el script del servidor (SCRIB 40 o posterior).';
        notificar(texto,'error');errorBoton='No quedó guardado · Reintentar';botonGuardar('error',errorBoton);
        try{if(typeof window.auroAvisoPremiumV1==='function')window.auroAvisoPremiumV1(texto,{titulo:'Pediatría no se guardó completa',icono:'⚠️',color:'#b45309'})}catch(_){}
        await new Promise(r=>setTimeout(r,1500));return{success:false,no_guardado:perdidos}
      }
    }
    cambiosUsuario=false;notificar('Se guardó correctamente: '+hechos.join(', ')+'.','success');botonGuardar('ok','Pediatría guardada ✓');
    try{window.dispatchEvent(new CustomEvent('aurosanax:pediatria-guardada',{detail:{id_atencion:cA.id_atencion,id_pediatria:txt(registroActual?.id_pediatria)}}))}catch(_){}
    await new Promise(r=>setTimeout(r,1200));return{success:true}
  }catch(e){
    console.error(MODULO,e);
    /* 1.3.0: si una parte sí se guardó, se dice cuál; «Reintentar» envía solo lo que falta. */
    const faltan=[cambiaPed&&!hechos.includes('Pediatría')&&'Pediatría',cambiaRep&&!hechos.includes('representante')&&'representante',cambiaNac&&!hechos.includes('nacimiento')&&'nacimiento'].filter(Boolean);
    const texto=hechos.length?`Se guardó: ${hechos.join(', ')}. Falta: ${faltan.join(', ')||'—'} (${e.message})`:'No se guardó: '+e.message;
    errorBoton=hechos.length?'Falta guardar · Reintentar':'No se guardó · Reintentar';notificar(texto,'error');botonGuardar('error',errorBoton);
    try{if(typeof window.auroAvisoPremiumV1==='function')window.auroAvisoPremiumV1(texto,{titulo:hechos.length?'Pediatría se guardó en parte':'Pediatría no se guardó',icono:hechos.length?'⚠️':'❌',color:hechos.length?'#b45309':'#b91c1c'})}catch(_){}
    await new Promise(r=>setTimeout(r,1500));return{success:false,error:e}
  }finally{guardando=false;actualizarEstado()}
}
async function comprobarGuardado(c,rep,nac){
  try{
    const j=await getJSON('iasynHistorialPaciente',{id_paciente:c.id_paciente});
    if(!j||!j.success)return [];
    const out=[],norm=v=>txt(v).replace(/\.0+$/,'');
    if(rep){const p=j.paciente;if(p&&txt(p.id_paciente)===c.id_paciente){const r=representante();
      const campos=['representante_nombres','representante_apellidos','representante_parentesco','representante_numero_documento'];
      const igual=(k,a,b)=>k==='representante_numero_documento'?txt(a).replace(/\D/g,'').replace(/^0+/,'')===txt(b).replace(/\D/g,'').replace(/^0+/,''):norm(a).toLowerCase()===norm(b).toLowerCase();
      if(campos.some(k=>txt(r[k])&&!igual(k,p[k],r[k])))out.push('representante')}}
    if(nac&&c.id_historia){const h=(j.datos&&j.datos.historias_clinicas||[]).find(x=>txt(x.id_historia)===c.id_historia);if(h){const n=nacimiento();
      if(Object.keys(n).some(k=>txt(n[k])&&norm(h[k])!==norm(n[k])))out.push('nacimiento')}}
    return out
  }catch(_){return []}
}
function limpiar(){
  errorBoton='';try{chipVolver(false)}catch(_){}registroActual=null;zActual={};historialPaciente=[];fichaServidor={paciente:null,historia:null};
  const sec=$('pediatria');if(sec)sec.querySelectorAll('input,select,textarea').forEach(e=>{if(e.type==='checkbox')e.checked=false;else e.value=''});
  const tb=ctl('pedVacunasBody');if(tb)tb.innerHTML='';const cn=ctl('pedCarnet');if(cn)cn.innerHTML='';
  pintarZ({});pintarHitos(null,null);pintarAlertas();pintarGrafico();
  firmaBase=firma();firmaBaseNacimiento=JSON.stringify(nacimiento());firmaBaseRepresentante=JSON.stringify(representante());cambiosUsuario=false;actualizarEstado()
}
function cargarRegistro(r){
  registroActual=Object.assign({},r);
  setV('pedAcompNombre',r.acompanante_nombre);setV('pedAcompParentesco',r.acompanante_parentesco);setV('pedPc',r.perimetro_cefalico_cm);setV('pedEstadoNutricional',r.estado_nutricional);
  const d=parseJSON(r.desarrollo_json,{});const c=contextoActual(),e=edadDesde((c.paciente||{}).fecha_nacimiento||$('hcNacimiento')?.value,c.fecha_atencion);pintarHitos(e?e.mesesCal:null,d);setV('pedDesarrolloValor',d.valoracion);setV('pedDesarrolloNota',d.nota);
  const a=parseJSON(r.alimentacion_json,{});setV('pedLactancia',a.lactancia);setV('pedComplementaria',a.complementaria);setV('pedSuplementos',a.suplementos);setV('pedAlimentacionNota',a.nota);
  const s=parseJSON(r.signos_alarma_json,{});SIGNOS_PELIGRO.forEach(([k])=>setV('pedSigno_'+k,s[k]));
  const tb=ctl('pedVacunasBody');if(tb)tb.innerHTML='';parseJSON(r.vacunas_aplicadas_json,[]).forEach(agregarFilaVacuna);setV('pedVacunasAlDia',r.vacunas_al_dia);
  setV('pedSospechaMaltrato',txt(r.sospecha_maltrato)==='Sí');setV('pedForm094',r.form094_generado);setV('pedObservaciones',[txt(r.observaciones),txt(r.impresion_pediatrica)&&txt(r.impresion_pediatrica)!==txt(r.observaciones)?'Impresión anterior: '+txt(r.impresion_pediatrica):''].filter(Boolean).join('\n'));
  pintarAlertas()
}
function actualizarHistoriaLocal(idH,datos){
  const id=txt(idH);if(!id)return;const vistos=new Set();
  const tocar=h=>{if(h&&typeof h==='object'&&!vistos.has(h)&&txt(h.id_historia||h.id)===id){vistos.add(h);Object.assign(h,datos)}};
  [window.historiaActiva,window.historiaActual,window.currentHistoria,window.AURO_HISTORIA_ACTIVA].forEach(tocar);
  [window.historiasClinicas,window.historias,window.listaHistoriasClinicas].forEach(l=>{if(Array.isArray(l))l.forEach(tocar)});
  try{if(typeof historiasClinicas!=='undefined'&&Array.isArray(historiasClinicas))historiasClinicas.forEach(tocar)}catch(_){}
}
function historiaDe(c){
  const ok=x=>x&&typeof x==='object'&&(!c.id_historia||txt(x.id_historia||x.id)===c.id_historia)&&(!c.id_paciente||!txt(x.id_paciente)||txt(x.id_paciente)===c.id_paciente);
  for(const h of [window.historiaActiva,window.historiaActual,window.currentHistoria])if(ok(h)&&txt(h.id_historia||h.id))return h;
  const listas=[window.historiasClinicas,window.historias];try{if(typeof historiasClinicas!=='undefined')listas.push(historiasClinicas)}catch(_){}
  for(const l of listas){if(!Array.isArray(l))continue;const h=l.find(x=>c.id_historia?txt(x.id_historia||x.id)===c.id_historia:txt(x.id_paciente)===c.id_paciente);if(h)return h}
  return {}
}
function cargarFichas(c){
  const p=Object.assign({},c.paciente||{},fichaServidor.paciente||{});const h=Object.assign({},historiaDe(c),fichaServidor.historia||{});
  setV('pedRepNombres',p.representante_nombres);setV('pedRepApellidos',p.representante_apellidos);setV('pedRepParentesco',p.representante_parentesco);setV('pedRepDocumento',p.representante_numero_documento);setV('pedRepTelefono',p.representante_telefono||p.representante_whatsapp);
  setV('pedNacSemanas',h.nacimiento_semanas);setV('pedNacPeso',h.nacimiento_peso_g);setV('pedNacTalla',h.nacimiento_talla_cm);setV('pedNacPc',h.nacimiento_perimetro_cefalico_cm);setV('pedApgar1',h.apgar_1min);setV('pedApgar5',h.apgar_5min);setV('pedTipoParto',h.tipo_parto);
  setV('pedTamMetabolico',h.tamizaje_metabolico);setV('pedTamAuditivo',h.tamizaje_auditivo);setV('pedTamVisual',h.tamizaje_visual);setV('pedTamCardiaco',h.tamizaje_cardiaco);setV('pedLactanciaInicial',h.lactancia_inicial)
}
function pintarContexto(c){
  const p=c.paciente||{},e=edadDesde(p.fecha_nacimiento||$('hcNacimiento')?.value,c.fecha_atencion);
  setT('pedCtxPaciente',c.nombre_paciente||c.id_paciente);setT('pedCtxEdad',e?.texto);setT('pedCtxEtapa',etapaPorEdad(e));setT('pedCtxConsulta',c.numero_consulta?`N.º ${c.numero_consulta}`:'');
  ctl('pedAlertaAtencion')?.classList.toggle('show',!c.id_atencion||!c.id_paciente);
  const adulto=!!e&&e.anios>=18;ctl('pedAlertaAdulto')?.classList.toggle('show',adulto);$('pediatria')?.querySelector('.ped-shell')?.classList.toggle('ped-adulto',adulto);
  const pf=Object.assign({},p,fichaServidor.paciente||{});const doc=txt(pf.numero_documento||pf.cedula||pf.documento);const avD=ctl('pedAlertaDocumento');if(avD){avD.classList.toggle('show',!!c.id_paciente&&!!txt(pf.nombres||pf.nombre||pf.nombre_completo)&&!doc);
    /* 1.4.0: el plazo de 90 días solo se menciona si el bebé aún está dentro de él. */
    const plazo=e&&e.dias<90?`inscripción ordinaria: quedan ${90-e.dias} ${90-e.dias===1?'día':'días'} del plazo de 90 días`:(e?'ya pasó el plazo ordinario de 90 días: corresponde inscripción extraordinaria':'inscripción ordinaria: hasta los 90 días de nacido');
    avD.innerHTML='<i class="bi bi-person-vcard me-1"></i>El niño aún no tiene número de identidad (NUI) registrado. Complételo en la ficha del paciente cuando lo inscriban ('+plazo+').'}
  return e
}
function moduloActivo(){try{return !window.AuroModulos||window.AuroModulos.activo('pediatria')}catch(_){return true}}
async function cargar(forzar=false){
  if(cargando){cargaPendiente=true;return}
  if(!moduloActivo())return;cargando=true;const seq=++cargaSeq;
  try{
    const c=contextoActual();const e=pintarContexto(c);
    if(!c.id_atencion||!c.id_paciente){limpiar();ultimoIdAtencion='';return}
    if(!forzar&&ultimoIdAtencion===c.id_atencion&&registroActual)return;
    /* VELOCIDAD: en adultos no se consulta nada al servidor, salvo que la doctora abra la pestaña Pediatría. */
    const pestanaAbierta=$('hc_pediatria')?.classList.contains('active');
    if(e&&e.anios>=18){limpiar();ultimoIdAtencion=c.id_atencion;pintarContexto(c);return}
    limpiar();ultimoIdAtencion=c.id_atencion;pintarContexto(c);cargarFichas(c);pintarHitos(e?e.mesesCal:null,null);
    let reg=null,hist=[],pacSrv=null,hcSrv=null,ok=false;
    /* Una sola lectura con todo el paciente (ficha completa, historia y pediatría), filtrada en el servidor. */
    try{const j=await getJSON('iasynHistorialPaciente',{id_paciente:c.id_paciente});if(j&&j.success&&j.datos){ok=true;pacSrv=j.paciente||null;hist=Array.isArray(j.datos.pediatria)?j.datos.pediatria:[];
      hcSrv=(j.datos.historias_clinicas||[]).find(h=>c.id_historia?txt(h.id_historia)===c.id_historia:true)||null;reg=hist.find(r=>txt(r.id_atencion)===c.id_atencion)||null}}catch(err){console.warn(MODULO,err)}
    if(!ok){
      try{const j=await getJSON('obtenerPediatriaAtencion',{id_atencion:c.id_atencion});reg=j&&j.data||null}catch(err){console.warn(MODULO,err)}
      try{const j=await getJSON('listarPediatriaPaciente',{id_paciente:c.id_paciente});hist=Array.isArray(j)?j:(Array.isArray(j?.data)?j.data:[])}catch(err){console.warn(MODULO,err)}
      /* Respaldo 1.3.0: ficha del paciente desde la lista que la página YA cargó (sin leer toda la hoja). */
      try{let l=[];try{if(typeof patients!=='undefined'&&Array.isArray(patients))l=patients}catch(_){}if(!l.length&&Array.isArray(window.patients))l=window.patients;pacSrv=l.find(x=>txt(x.id_paciente||x.id)===c.id_paciente)||null}catch(err){console.warn(MODULO,err)}
    }
    /* Anti-carrera: si cambió la atención o el paciente mientras se leía, se descarta. */
    const ahora=contextoActual();if(seq!==cargaSeq||ahora.id_atencion!==c.id_atencion||ahora.id_paciente!==c.id_paciente)return;
    if(reg&&(txt(reg.id_atencion)!==c.id_atencion||txt(reg.id_paciente)!==c.id_paciente))reg=null;
    historialPaciente=hist.filter(r=>txt(r.id_paciente)===c.id_paciente);
    if(pacSrv&&txt(pacSrv.id_paciente)===c.id_paciente){fichaServidor.paciente=pacSrv}
    if(hcSrv&&(!txt(hcSrv.id_paciente)||txt(hcSrv.id_paciente)===c.id_paciente)){fichaServidor.historia=hcSrv}
    cargarFichas(c);pintarContexto(c);
    if(reg){cargarRegistro(reg);notificar('Registro de Pediatría cargado.','info',true)}
    calcularCrecimiento(false);pintarDosis();
    firmaBase=firma();firmaBaseNacimiento=JSON.stringify(nacimiento());firmaBaseRepresentante=JSON.stringify(representante());cambiosUsuario=false;actualizarEstado()
  }finally{cargando=false;
    /* 1.3.0: si mientras se leía cambió el paciente o la atención, se carga la nueva de inmediato
       (antes había que esperar el siguiente repaso de 1,5 s). Si es la misma, no se lee otra vez. */
    if(cargaPendiente){cargaPendiente=false;const ya=contextoActual();if(ya.id_atencion!==ultimoIdAtencion||!registroActual&&ya.id_atencion&&ultimoIdAtencion!==ya.id_atencion)setTimeout(()=>cargar(true),0)}}
}
function interceptar(){const o=window.showClinicalTab;if(typeof o!=='function'||o.__pedInterceptado)return;function w(id){const r=o.apply(this,arguments);if(id==='hc_pediatria')setTimeout(()=>{calcularCrecimiento(false);if(contextoActual().id_atencion!==ultimoIdAtencion)cargar(true)},80);return r}w.__pedInterceptado=true;window.showClinicalTab=w}
function evento(ev){contextoSeleccionado=null;const d=ev?.detail;const esPaciente=ev?.type==='aurosanax:paciente-seleccionado'||ev?.type==='aurosanax:historia-cargada';if(!esPaciente&&d&&typeof d==='object'){const a=d.atencion||d.data||d;if(txt(a?.id_atencion))contextoSeleccionado=compatible(a)}cargaSeq++;ultimoIdAtencion='';limpiar();pintarContexto(contextoActual());setTimeout(()=>cargar(true),80)}
function inicializar(){
  if(!renderizar())return;interceptar();
  ['aurosanax:atencion-activa','aurosanax:atencion-seleccionada','aurosanax:atencion-iniciada','aurosanax:paciente-seleccionado','aurosanax:historia-cargada','aurosanax:atencion-limpiada','aurosanax:paciente-limpiado'].forEach(n=>window.addEventListener(n,evento));
  setInterval(()=>{if(!moduloActivo())return;const a=resolverAtencion(),id=txt(a?.id_atencion||a?.id);if(id!==ultimoIdAtencion){contextoSeleccionado=a||null;cargar(true)}},1500);
  cargar(true);console.info(`${MODULO} cargado. ${VERSION}`)
}
/* ---------------- Dosis de referencia (solo consulta; por validar) ---------------- */
function nfmt(v,dec){if(!isFinite(v))return '';const f=Math.pow(10,dec);return String(Math.round(v*f)/f).replace('.',',')}
function nmg(v){return nfmt(v,v<10?1:0)}
function llenarDosis(){const s=ctl('pedDosisMed');const L=window.AURO_PED_DOSIS?.lista||[];if(!s||s.options.length>1)return;L.forEach(d=>{const o=document.createElement('option');o.value=d.id;o.textContent=`${d.med} — ${d.uso}`;s.appendChild(o)})}
function pintarDosis(){
  const out=ctl('pedDosisResultado'),base=ctl('pedDosisBase');if(!out||!base)return;
  const c=contextoActual(),p=c.paciente||{},e=edadDesde(p.fecha_nacimiento||$('hcNacimiento')?.value,c.fecha_atencion);
  const kg=Number(String($('hcPeso')?.value||'').replace(',','.'));const hayKg=isFinite(kg)&&kg>0;
  base.textContent=[hayKg?`${nfmt(kg,2)} kg`:'Sin peso (regístrelo en Examen físico)',e?.texto||''].filter(Boolean).join(' · ');
  const d=(window.AURO_PED_DOSIS?.lista||[]).find(x=>x.id===getV('pedDosisMed'));if(!d){out.innerHTML='';return}
  const meses=e?e.mesesCal:null,h=[],esc=v=>String(v).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
  const rango=(a,b,u)=>a===b?`${nmg(a)} ${u}`:`${nmg(a)} a ${nmg(b)} ${u}`;
  if(d.edadMinMeses&&meses!=null&&meses<d.edadMinMeses)h.push(`<b>No indicado:</b> el niño tiene menos de ${d.edadMinMeses} meses.`);
  else if(d.tipo==='fijo')h.push(esc(d.texto));
  else if(d.tipo==='edad'){const b=meses==null?null:(d.bandas||[]).find(x=>meses>=x[0]&&meses<x[1]);h.push(b?`<b>Para su edad:</b> ${esc(b[2])}`:'<b>No indicado para esta edad</b> según la tabla.')}
  else if(!hayKg)h.push('Registre el peso en <b>Examen físico</b> para calcular la dosis.');
  else if(d.tipo==='kg_dosis'){
    const u=d.unidad||'mg';let a=d.min*kg,b=d.max*kg;if(d.maxDosisMg){a=Math.min(a,d.maxDosisMg);b=Math.min(b,d.maxDosisMg)}
    h.push(`<b>Por toma:</b> ${rango(a,b,u)} ${esc(d.cada)} <span class="text-muted">(${nfmt(d.min,2)}${d.min!==d.max?' a '+nfmt(d.max,2):''} ${u}/kg)</span>`);
    if(d.maxDosisMg)h.push(`Máximo por toma: ${nmg(d.maxDosisMg)} mg.`);
    if(d.maxDiaKg)h.push(`Máximo al día: ${nmg(d.maxDiaKg*kg)} mg (${d.maxDiaKg} mg/kg/día).`);
    if(d.ml&&d.ml.length)h.push('<ul>'+d.ml.map(([n,c])=>`<li>${esc(n)}: ${a===b?nfmt(a/c,1):nfmt(a/c,1)+' a '+nfmt(b/c,1)} mL por toma</li>`).join('')+'</ul>');
  }else if(d.tipo==='kg_dia'){
    let a=d.min*kg,b=d.max*kg;if(d.maxDiaMg){a=Math.min(a,d.maxDiaMg);b=Math.min(b,d.maxDiaMg)}
    const t=d.tomas||1;h.push(`<b>Al día:</b> ${rango(a,b,'mg')} <span class="text-muted">(${nfmt(d.min,2)}${d.min!==d.max?' a '+nfmt(d.max,2):''} mg/kg/día)</span>`);
    if(t>1)h.push(`<b>Por toma:</b> ${rango(a/t,b/t,'mg')} ${esc(d.cada)}`);else h.push(`Una sola toma ${esc(d.cada)}.`);
    if(d.maxDiaMg)h.push(`Máximo al día: ${nmg(d.maxDiaMg)} mg.`);
    if(d.ml&&d.ml.length)h.push('<ul>'+d.ml.map(([n,c])=>`<li>${esc(n)}: ${a===b?nfmt(a/t/c,1):nfmt(a/t/c,1)+' a '+nfmt(b/t/c,1)} mL por toma</li>`).join('')+'</ul>');
  }
  if(d.nota)h.push(esc(d.nota));
  h.push(`<span class="ped-dosis-aviso">Fuente: ${esc(d.fuente)}. Tabla inicial POR VALIDAR POR LA DOCTORA. Es una sugerencia: no se copia a la receta; verifique dosis, alergias e interacciones.</span>`);
  out.innerHTML=h.map(x=>x.startsWith('<ul>')||x.startsWith('<span')?x:`<div>${x}</div>`).join('')
}
/* Datos para la receta de un menor (solo del paciente y la atención que se están viendo).
   Usa lo GUARDADO (ficha y registro de Pediatría) para que lo impreso y lo firmado coincidan. */
function datosReceta(r){
  try{
    const c=contextoActual();const idp=txt(r?.id_paciente||r?.paciente?.id_paciente||r?.paciente?.id);
    if(!c.id_paciente||(idp&&idp!==c.id_paciente))return null;
    const p=Object.assign({},c.paciente||{},fichaServidor.paciente||{});
    const misma=!txt(r?.id_atencion)||txt(r.id_atencion)===c.id_atencion;
    const reg=misma&&registroActual&&txt(registroActual.id_atencion)===c.id_atencion?registroActual:null;
    return{
      representante:{nombre:[p.representante_nombres,p.representante_apellidos].map(txt).filter(Boolean).join(' '),parentesco:txt(p.representante_parentesco),documento:txt(p.representante_numero_documento)},
      acompanante:reg?{nombre:txt(reg.acompanante_nombre),parentesco:txt(reg.acompanante_parentesco)}:{nombre:'',parentesco:''},
      peso_kg:misma?txt($('hcPeso')?.value):''
    }
  }catch(_){return null}
}
/* Resumen limpio para el Informe clínico y la Vista integral (solo datos reales de ESTA atención). */
function resumenPares(){
  if(!moduloActivo())return [];
  const c=contextoActual();if(!c.id_atencion||ultimoIdAtencion!==c.id_atencion)return [];
  const out=[],add=(e,v)=>{v=txt(v);if(v)out.push({etiqueta:e,valor:v})};
  const p=c.paciente||{},e=edadDesde(p.fecha_nacimiento||$('hcNacimiento')?.value,c.fecha_atencion);
  const tieneDatos=!!txt(registroActual?.id_pediatria)||cambiosUsuario;if(!tieneDatos)return [];
  add('Edad',e?.texto);add('Etapa',etapaPorEdad(e));
  const rep=[getV('pedRepNombres'),getV('pedRepApellidos')].filter(Boolean).join(' ');if(rep)add('Representante',rep+(getV('pedRepParentesco')?` (${getV('pedRepParentesco')})`:''));
  if(getV('pedAcompNombre'))add('Acompañante',getV('pedAcompNombre')+(getV('pedAcompParentesco')?` (${getV('pedAcompParentesco')})`:''));
  const n=nacimiento();const nac=[n.nacimiento_semanas&&`${n.nacimiento_semanas} semanas`,n.nacimiento_peso_g&&`${n.nacimiento_peso_g} g`,n.nacimiento_talla_cm&&`${n.nacimiento_talla_cm} cm`,(n.apgar_1min||n.apgar_5min)&&`Apgar ${n.apgar_1min||'—'}/${n.apgar_5min||'—'}`,n.tipo_parto].filter(Boolean).join(' · ');add('Nacimiento',nac);
  add('Perímetro cefálico',getV('pedPc')&&getV('pedPc')+' cm');
  const z=zActual||{},f=v=>typeof v==='number'?(v>0?'+':'')+v.toFixed(2):'';
  const zs=[['Peso/edad',z.z_peso_edad],['Talla/edad',z.z_talla_edad],['Peso/talla',z.z_peso_talla],['IMC/edad',z.z_imc_edad],['PC/edad',z.z_pc_edad]].filter(x=>typeof x[1]==='number').map(x=>`${x[0]} ${f(x[1])}`).join(' · ');
  add('Crecimiento (puntuación z OMS)',zs);add('Estado nutricional',getV('pedEstadoNutricional'));
  const h=hitosPantalla();if(h.items.length){const l=h.items.filter(i=>i.logrado).length;add('Desarrollo',`${h.rango}: ${l} de ${h.items.length} hitos logrados`+(h.valoracion?` · ${h.valoracion}`:'')+(h.nota?` · ${h.nota}`:''))}
  const a=alimentacion();add('Alimentación',[a.lactancia,a.complementaria,a.suplementos,a.nota].filter(Boolean).join(' · '));
  const s=SIGNOS_PELIGRO.filter(([k])=>getV('pedSigno_'+k)).map(x=>x[1]);if(s.length)add('Signos de peligro',s.join(', '));
  const v=vacunasPantalla();if(v.length)add('Vacunas de esta consulta',v.map(x=>[x.vacuna,x.dosis,fechaISO(x.fecha)].filter(Boolean).join(' ')).join('; '));
  add('Vacunas al día',getV('pedVacunasAlDia'));
  add('Observaciones pediátricas',getV('pedObservaciones'));
  return out
}
/* 1.3.0: datos para el carnet y los documentos del niño (solo del paciente que se está viendo). */
function datosCarnet(){
  const c=contextoActual();if(!c.id_paciente)return null;
  const p=Object.assign({},c.paciente||{},fichaServidor.paciente||{});
  const e=edadDesde(p.fecha_nacimiento||$('hcNacimiento')?.value,c.fecha_atencion||fechaHoy());
  const todos=historialPaciente.filter(r=>txt(r.id_atencion)!==c.id_atencion).concat(c.id_atencion&&ultimoIdAtencion===c.id_atencion?[Object.assign({},registroActual||{},{id_atencion:c.id_atencion,fecha_atencion:c.fecha_atencion,numero_consulta:c.numero_consulta,vacunas_aplicadas_json:vacunasPantalla(),estado_nutricional:getV('pedEstadoNutricional'),perimetro_cefalico_cm:getV('pedPc'),vacunas_al_dia:getV('pedVacunasAlDia')})]:[]);
  const vacunas=[];todos.forEach(r=>parseJSON(r.vacunas_aplicadas_json,[]).forEach(v=>{if(txt(v.vacuna))vacunas.push(v)}));unirVacunasAntecedentes(vacunas);
  vacunas.sort((a,b)=>txt(a.fecha).localeCompare(txt(b.fecha)));
  const controles=todos.filter(r=>txt(r.fecha_atencion)).map(r=>({fecha:fechaISO(r.fecha_atencion),consulta:txt(r.numero_consulta),estado_nutricional:txt(r.estado_nutricional),perimetro_cefalico_cm:txt(r.perimetro_cefalico_cm),edad:txt(r.edad_texto)})).sort((a,b)=>a.fecha.localeCompare(b.fecha));
  const ultimo=todos.filter(r=>txt(r.vacunas_al_dia)).sort((a,b)=>fechaISO(a.fecha_atencion).localeCompare(fechaISO(b.fecha_atencion))).pop();
  return{paciente:{id:c.id_paciente,nombre:txt(c.nombre_paciente||[p.nombres,p.apellidos].filter(Boolean).join(' ')),documento:txt(p.numero_documento||p.cedula||p.documento),fecha_nacimiento:fechaISO(p.fecha_nacimiento),sexo:txt(p.sexo)},
    edad:e?e.texto:'',anios:e?e.anios:null,etapa:etapaPorEdad(e),
    representante:{nombre:[p.representante_nombres,p.representante_apellidos].map(txt).filter(Boolean).join(' '),parentesco:txt(p.representante_parentesco),documento:txt(p.representante_numero_documento),telefono:txt(p.representante_whatsapp||p.representante_telefono)},
    acompanante:{nombre:getV('pedAcompNombre'),parentesco:getV('pedAcompParentesco')},
    vacunas,controles,vacunas_al_dia:txt(ultimo?.vacunas_al_dia),proximo_control:fechaISO(window.historiaActual?.proximo_control||''),
    atencion:{id:c.id_atencion,numero:txt(c.numero_consulta),fecha:fechaISO(c.fecha_atencion),medico:txt(c.nombre_medico),id_medico:txt(c.id_medico),id_historia:txt(c.id_historia)}}
}
window.AurosanaxPediatria={version:VERSION,datosCarnet,resumenPares,inicializar,cargar,guardar,limpiar,calcularZ,clasificar,edadDesde,obtenerRegistroActual:()=>registroActual?{...registroActual}:null,datosReceta,obtenerContexto:contextoActual};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',inicializar);else inicializar();
})();
