/* ============================================================
   IASYN 2 · adaptado de AUROSANAX CLINICAL ERP (11/12/2026)
   MÓDULO: PEDIATRÍA · DOCUMENTOS DEL NIÑO
   Archivo: pediatria_documentos.js · Versión 1.0.0 · 03/12/2026
   Qué agrega (solo cuando el paciente es MENOR de 18 años y el
   módulo Pediatría está encendido; con adultos no hace nada):
   1) Consentimientos del niño (PED-DATOS, PED-ATENCION, PED-PROC,
      PED-NEG): se llenan solos con los datos del niño y del
      representante, firma en pantalla (opcional) o en papel, y se
      guardan en la pestaña «consentimientos» que ya existe (SCRIB 83).
   2) Carnet de vacunas y controles: imprimir y enviar por WhatsApp
      al representante registrado.
   3) Certificados: 3 tipos más (salud escolar, vacunación, asistencia
      del representante) con un texto base que la doctora corrige.
   4) Recomendaciones para los padres: 4 textos base (fiebre,
      alimentación por edad, lactancia, signos de alarma).
   No modifica pediatria.js, certificado.js, recomendaciones.js ni la
   receta: solo agrega opciones y botones. Todos los textos son una
   BASE POR VALIDAR por la doctora; nada se aplica solo.
============================================================ */
(function(){
'use strict';
if(window.AurosanaxPediatriaDocumentos)return;
const VERSION='20261203_pediatria_documentos_v1_0_0';
const w=window,d=document;
const txt=v=>String(v??'').trim();
/* 2.37.0: la ciudad no se repite si la dirección ya la trae («Guayaquil, Ecuador.» + «Guayaquil»). Freno: localStorage iasyn_sin_direccion_unica = 1 */
const sinTilde=v=>txt(v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function ciudadSinRepetir(cfg){const d=txt(cfg.direccion_clinica),c=txt(cfg.ciudad_clinica);let frena=false;try{frena=localStorage.getItem('iasyn_sin_direccion_unica')==='1'}catch(_){}
 return(!frena&&c&&d&&sinTilde(d).indexOf(sinTilde(c))!==-1)?'':c}
const esc=v=>txt(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=id=>d.getElementById(id);

/* ---------------- Utilidades ---------------- */
function api(){let u='';try{u=(typeof API_URL!=='undefined'&&API_URL)||''}catch(_){}if(!u)u=w.API_URL||'';return txt(u)}
function centro(){const c=w.auroConfiguracionCentro||{};return c.datos&&typeof c.datos==='object'?c.datos:c}
function moduloActivo(){try{return !w.AuroModulos||w.AuroModulos.activo('pediatria')}catch(_){return true}}
function ped(){return w.AurosanaxPediatria||null}
function datos(){try{const p=ped();return p&&typeof p.datosCarnet==='function'?p.datosCarnet():null}catch(_){return null}}
function esMenor(x){x=x||datos();return !!(x&&typeof x.anios==='number'&&x.anios<18)}
function aplica(){return moduloActivo()&&esMenor()}
function fechaCorta(v){const m=txt(v).match(/^(\d{4})-(\d{2})-(\d{2})/);return m?`${m[3]}/${m[2]}/${m[1]}`:txt(v)}
function hoyISO(){const n=new Date();return `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`}
function horaAhora(){const n=new Date();return `${String(n.getHours()).padStart(2,'0')}:${String(n.getMinutes()).padStart(2,'0')}`}
function telefonoWa(t){const dg=txt(t).replace(/\D/g,'');if(/^09\d{8}$/.test(dg))return '593'+dg.slice(1);if(/^9\d{8}$/.test(dg))return '593'+dg;return dg}
function avisar(m,t){try{if(typeof w.mostrarToast==='function'){w.mostrarToast(m,t||'info');return}}catch(_){}try{if(w.iasynNotificar){w.iasynNotificar(m,t);return}}catch(_){}}
async function get(accion,params){const url=api();if(!url)throw new Error('No está configurada la dirección del servidor.');const q=Object.keys(params||{}).map(k=>`&${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`).join('');const r=await fetch(`${url}?accion=${encodeURIComponent(accion)}${q}&_=${Date.now()}`);const j=await r.json();if(j&&j.success===false)throw new Error(j.message||'No se pudo leer.');return j}
async function post(accion,data){
  const url=api();if(!url)throw new Error('No está configurada la dirección del servidor.');
  let ctrl=null,reloj=null;try{ctrl=new AbortController();reloj=setTimeout(()=>ctrl.abort(),30000)}catch(_){}
  try{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({accion,data}),signal:ctrl?ctrl.signal:undefined});
    let j=null;try{j=await r.json()}catch(_){}if(!j||j.success===false)throw new Error((j&&j.message)||'El servidor no confirmó el guardado.');return j}
  catch(e){if(e&&e.name==='AbortError')throw new Error('El servidor no confirmó en 30 segundos. Revise la lista antes de volver a intentar.');throw e}
  finally{if(reloj)clearTimeout(reloj)}
}
function filas(j){if(Array.isArray(j))return j;if(j&&Array.isArray(j.data))return j.data;if(j&&Array.isArray(j.registros))return j.registros;return []}

/* ---------------- Estilos ---------------- */
function estilos(){if($('auroPedDocsCSS'))return;const s=d.createElement('style');s.id='auroPedDocsCSS';s.textContent=`
.pdoc-lista{display:grid;gap:10px}
.pdoc-fila{display:flex;flex-wrap:wrap;align-items:center;gap:10px;justify-content:space-between;border:1px solid #eee3ea;border-radius:14px;padding:10px 12px;background:#fff}
.pdoc-fila b{display:block;font-size:14.5px}.pdoc-fila small{color:#64748b}
.pdoc-cod{font-weight:800;color:var(--iasyn-c1,var(--iasyn-c1,#8b1e5a));font-size:12px;letter-spacing:.02em}
.pdoc-est{display:inline-block;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:800;background:#f1f5f9;color:#475569}
.pdoc-est.ok{background:#dcfce7;color:#166534}.pdoc-est.pend{background:#fef3c7;color:#92400e}.pdoc-est.neg{background:#fee2e2;color:#991b1b}
.pdoc-acc{display:flex;gap:8px;flex-wrap:wrap}
.pdoc-btn{min-height:40px;border-radius:12px;border:1px solid rgba(var(--iasyn-c1-rgb,139,30,90),.25);background:#fff;color:var(--iasyn-c1,var(--iasyn-c1,#8b1e5a));font-weight:700;padding:6px 12px;cursor:pointer}
.pdoc-btn.pri{background:linear-gradient(135deg,var(--iasyn-c1,var(--iasyn-c1,#8b1e5a)),var(--iasyn-c2,#c23b83));color:#fff;border:0}
.pdoc-btn:disabled{opacity:.55;cursor:not-allowed}
.pdoc-velo{position:fixed;inset:0;z-index:3100;background:rgba(15,23,42,.45);display:flex;align-items:center;justify-content:center;padding:14px}
.pdoc-caja{background:#fff;border-radius:22px;width:min(760px,100%);max-height:92vh;overflow:auto;padding:18px 20px 20px;box-shadow:0 24px 60px rgba(15,23,42,.25)}
.pdoc-cab{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:6px}
.pdoc-cab h4{margin:0;font-size:18px;font-weight:800}
.pdoc-x{width:42px;height:42px;border-radius:50%;border:1px solid #e5e7eb;background:#fff;cursor:pointer}
.pdoc-caja textarea{width:100%;min-height:260px;border:1px solid #e2e8f0;border-radius:12px;padding:10px;font-size:13.5px;line-height:1.5}
.pdoc-firma{width:100%;height:150px;border:1.5px dashed #cbd5e1;border-radius:14px;background:#fafafa;touch-action:none;display:block}
.pdoc-op{display:flex;flex-wrap:wrap;gap:14px;margin:10px 0}
.pdoc-op label{display:flex;gap:6px;align-items:center;font-weight:600}
.pdoc-nota{font-size:12.5px;color:#64748b;margin-top:6px}
.pdoc-alerta{border-radius:12px;padding:10px 12px;background:#fffbeb;color:#92400e;font-size:13.5px;margin:8px 0}
.pdoc-rec{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
@media(max-width:700px){.pdoc-rec{grid-template-columns:1fr}.pdoc-velo{align-items:flex-end;padding:0}.pdoc-caja{border-radius:22px 22px 0 0;max-height:94vh}}
`;d.head.appendChild(s)}

/* ======================= 1) CONSENTIMIENTOS ======================= */
/* Textos del documento «Pediatría: identificación del recién nacido y
   consentimientos» (versión 1.0). POR VALIDAR por la doctora. */
const CONSENTIMIENTOS=[
{codigo:'PED-DATOS',version:'PED-DATOS-1.0',nombre:'Datos personales del menor (LOPDP)',cuando:'Una sola vez (se repite si cambia el texto o el representante)',decision:'autoriza',texto:
`AUTORIZACIÓN PARA EL TRATAMIENTO DE DATOS PERSONALES DE UN NIÑO, NIÑA O ADOLESCENTE

Yo, {representante_nombre}, con documento {representante_documento}, en calidad de {parentesco} y representante legal de {nombre_paciente}, con NUI/cédula {documento_paciente}, nacido/a el {fecha_nacimiento}, declaro:

1. Responsable: {nombre_establecimiento}, {direccion}, {telefono}, {correo}.
2. Datos que se tratan: identificación, contacto del representante, datos de nacimiento, datos de salud (historia clínica, exámenes, vacunas, imágenes, recetas y certificados). Los datos de salud y de niños son categorías especiales protegidas por la Ley Orgánica de Protección de Datos Personales.
3. Para qué: atención médica, seguimiento del crecimiento y vacunas, emisión de documentos médicos, recordatorios de citas y obligaciones legales del establecimiento. No se usan para publicidad ni se venden.
4. Recordatorios: {recordatorios} que me escriban por WhatsApp o correo para citas, controles y vacunas.
5. Dónde se guardan: en el sistema del establecimiento, alojado en servicios en la nube de Google, cuyos servidores pueden estar fuera del Ecuador, con las garantías que exige la normativa de transferencia internacional de datos.
6. Quién los ve: solo el personal de salud del establecimiento que atiende al niño. Se entregan a terceros solo con mi autorización o por orden de autoridad competente.
7. Decisiones automáticas: el sistema puede sugerir cálculos (por ejemplo, dosis por peso), pero toda decisión la toma el médico. Ninguna decisión sobre el niño se basa solo en un cálculo automático.
8. Tiempo de conservación: el que exige la normativa sanitaria para la historia clínica; no se borra antes.
9. Mis derechos y los del niño: acceso, rectificación, actualización, eliminación cuando proceda, oposición y portabilidad. Se ejercen escribiendo a {correo}. Si no me responden, puedo acudir a la Superintendencia de Protección de Datos Personales.
10. Cuando el niño cumpla 18 años, podrá ejercer estos derechos por sí mismo.

Decisión: {decision} el tratamiento de los datos descritos. (Si no autorizo, la atención de emergencia se presta igual.)

Fecha y hora: {fecha} {hora}`},
{codigo:'PED-ATENCION',version:'PED-ATENCION-1.0',nombre:'Atención pediátrica (formulario 024)',cuando:'En la primera consulta; vale para los controles siguientes',decision:'autoriza',texto:
`CONSENTIMIENTO INFORMADO · ATENCIÓN PEDIÁTRICA (Formulario 024)

Establecimiento: {nombre_establecimiento}   Servicio: Pediatría
Paciente: {nombre_paciente}   NUI/cédula: {documento_paciente}   Historia clínica: {id_historia}
Edad: {edad_texto}   Fecha: {fecha}   Hora: {hora}

1. Qué se va a hacer: consulta pediátrica que incluye entrevista, examen físico completo (con el niño desvestido parcialmente y siempre en presencia del representante o acompañante), medición de peso, talla y perímetro cefálico, evaluación del desarrollo y la alimentación, y, si es necesario, toma de signos vitales.
2. Para qué: valorar la salud, el crecimiento y el desarrollo del niño, detectar problemas a tiempo e indicar tratamiento.
3. Riesgos: el examen es no invasivo; puede causar incomodidad o llanto pasajero. No tiene riesgos graves conocidos.
4. Alternativas: no realizar la consulta o realizar solo parte del examen; en ese caso el médico puede no detectar a tiempo algún problema.
5. Si se necesita algo más (vacuna, procedimiento, examen invasivo), se pedirá un consentimiento aparte.
6. Puedo hacer todas las preguntas que quiera y retirar este consentimiento en cualquier momento, sin que el niño pierda el derecho a ser atendido.
7. Información al menor: el médico explicó al niño, con palabras adecuadas a su edad, lo que se le iba a hacer.

Declaro que recibí la información en forma clara, la entendí y {decision} la atención.`},
{codigo:'PED-PROC',version:'PED-PROC-1.0',nombre:'Procedimiento o vacuna',cuando:'Cada vez que se hace un procedimiento o se aplica una vacuna',decision:'autoriza',pideProcedimiento:true,texto:
`CONSENTIMIENTO INFORMADO · PROCEDIMIENTO / VACUNACIÓN PEDIÁTRICA (Formulario 024)

Paciente: {nombre_paciente}   NUI/cédula: {documento_paciente}   Edad: {edad_texto}   Peso: {peso_kg} kg
Atención: {numero_consulta}   Fecha: {fecha}   Hora: {hora}

Procedimiento o vacuna: {procedimiento}
Dosis / lote / vía / sitio (vacunas): ________ / ________ / ________ / ________

1. En qué consiste: ________________________________
2. Beneficios: ________________________________
3. Riesgos frecuentes: ________________________________
4. Riesgos poco frecuentes pero graves: ________________________________
5. Alternativas: ________________________________
6. Qué pasa si no se hace: ________________________________
7. Cuidados después: ________________________________
8. Signos de alarma por los que debo volver o ir a emergencia: ________________________________

Antes de aplicar, el profesional preguntó por alergias, fiebre, enfermedades actuales y reacciones a dosis anteriores. Respuestas: ________________________________

Decisión: {decision}.`},
{codigo:'PED-NEG',version:'PED-NEG-1.0',nombre:'Negativa o revocatoria',cuando:'Si el representante no acepta o retira un permiso',decision:'niega',pideProcedimiento:true,texto:
`NEGATIVA / REVOCATORIA DEL CONSENTIMIENTO

Paciente: {nombre_paciente}   NUI/cédula: {documento_paciente}   Fecha: {fecha}   Hora: {hora}
Consentimiento o procedimiento al que se refiere: {procedimiento}

[ ] No autorizo (negativa)   [ ] Retiro la autorización que di (revocatoria)

El profesional me explicó las consecuencias para la salud del niño: ________________________________
Motivo (opcional): ________________________________

Entiendo que el niño sigue teniendo derecho a ser atendido y que puedo cambiar de decisión.

Si el representante se niega a firmar: testigo ________________________, firma ______________`}
];
const CODIGOS=CONSENTIMIENTOS.map(c=>c.codigo);
let consentimientosPaciente=[],consentimientosDe='',leyendo=false;

function variables(x,extra){
  const cfg=centro(),hoy=hoyISO();
  const dir=[cfg.direccion_clinica,ciudadSinRepetir(cfg)].map(txt).filter(Boolean).join(', ');
  return{
    representante_nombre:x.representante.nombre||'________________',representante_documento:x.representante.documento||'__________',parentesco:x.representante.parentesco||'__________',
    nombre_paciente:x.paciente.nombre||'________________',documento_paciente:x.paciente.documento||'sin documento aún',fecha_nacimiento:fechaCorta(x.paciente.fecha_nacimiento)||'__________',
    nombre_establecimiento:txt(cfg.nombre_clinica)||'________________',direccion:dir||'__________',telefono:txt(cfg.telefono_clinica||cfg.whatsapp_clinica)||'__________',correo:txt(cfg.email_clinica)||'__________',
    id_historia:x.atencion.id_historia||'__________',edad_texto:x.edad||'__________',fecha:fechaCorta(hoy),hora:horaAhora(),
    numero_consulta:x.atencion.numero?('N.º '+x.atencion.numero):'__________',peso_kg:txt(($('hcPeso')||{}).value)||'____',
    procedimiento:txt(extra.procedimiento)||'________________',recordatorios:extra.recordatorios===false?'NO autorizo':'SÍ autorizo',
    decision:extra.decision==='no'?'NO AUTORIZO':'AUTORIZO'
  };
}
function rellenar(texto,vars){return String(texto).replace(/\{(\w+)\}/g,(_,k)=>vars[k]!==undefined?vars[k]:'________')}

async function leerConsentimientos(forzar){
  const x=datos();if(!x||!esMenor(x)||!moduloActivo()){consentimientosPaciente=[];consentimientosDe='';return []}
  if(!forzar&&consentimientosDe===x.paciente.id)return consentimientosPaciente;
  if(leyendo)return consentimientosPaciente;leyendo=true;const idp=x.paciente.id;
  try{const lista=filas(await get('listarConsentimientos',{}));
    const ahora=datos();if(!ahora||ahora.paciente.id!==idp)return [];
    consentimientosPaciente=lista.filter(r=>txt(r.id_paciente)===idp&&CODIGOS.includes(txt(r.id_plantilla).replace(/-\d.*$/,'')));consentimientosDe=idp;
  }catch(e){console.warn('IASYN PEDIATRÍA DOCUMENTOS:',e);}
  finally{leyendo=false}
  return consentimientosPaciente
}
function ultimoDe(codigo){return consentimientosPaciente.filter(r=>txt(r.id_plantilla).replace(/-\d.*$/,'')===codigo).sort((a,b)=>txt(a.fecha_consentimiento||a.creado_en).localeCompare(txt(b.fecha_consentimiento||b.creado_en))).pop()||null}
function estadoHTML(c){
  const r=ultimoDe(c.codigo);
  if(!r)return '<span class="pdoc-est pend">Pendiente</span>';
  const est=txt(r.estado),f=fechaCorta(r.fecha_consentimiento||r.creado_en);
  if(/anul/i.test(est))return `<span class="pdoc-est">Anulado · ${esc(f)}</span>`;
  if(c.codigo==='PED-NEG'||/neg|revoc/i.test(est)||txt(r.aceptado).toUpperCase()==='NO')return `<span class="pdoc-est neg">${esc(est||'Negativa')} · ${esc(f)}</span>`;
  if(/papel/i.test(est))return `<span class="pdoc-est pend">Firma en papel · ${esc(f)}</span>`;
  return `<span class="pdoc-est ok">${esc(est||'Firmado')} · ${esc(f)}</span>`;
}
function pintarTarjeta(){
  const caja=$('pedDocsConsentimientos');if(!caja)return;
  const x=datos();
  if(!x||!esMenor(x)){caja.innerHTML='<div class="ped-muted">Se usa solo con pacientes menores de 18 años.</div>';return}
  const sinRep=!x.representante.nombre;
  caja.innerHTML=(sinRep?'<div class="pdoc-alerta"><i class="bi bi-person-exclamation me-1"></i>Registre y guarde primero al representante (arriba): los consentimientos los firma él o ella.</div>':'')+
    '<div class="pdoc-lista">'+CONSENTIMIENTOS.map(c=>`<div class="pdoc-fila"><div><span class="pdoc-cod">${esc(c.codigo)}</span><b>${esc(c.nombre)}</b><small>${esc(c.cuando)}</small></div>${estadoHTML(c)}<div class="pdoc-acc"><button type="button" class="pdoc-btn pri" data-pdoc-cons="${esc(c.codigo)}" ${sinRep?'disabled':''}>Llenar y firmar</button></div></div>`).join('')+'</div>'+
    '<div class="pdoc-nota">Textos versión 1.0 · por validar por la doctora. La lista completa está también en el módulo Consentimientos.</div>';
}
async function refrescarTarjeta(forzar){pintarTarjeta();await leerConsentimientos(forzar);pintarTarjeta()}

let lienzo=null,hayTrazo=false;
function prepararLienzo(cv){
  lienzo=cv;hayTrazo=false;const ctx=cv.getContext('2d');let dib=false;
  const ajustar=()=>{const e=w.devicePixelRatio||1;cv.width=cv.offsetWidth*e;cv.height=cv.offsetHeight*e;ctx.setTransform(e,0,0,e,0,0);ctx.lineWidth=2.2;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#0f172a';hayTrazo=false};
  const p=ev=>{const r=cv.getBoundingClientRect();return{x:ev.clientX-r.left,y:ev.clientY-r.top}};
  cv.addEventListener('pointerdown',ev=>{dib=true;hayTrazo=true;const q=p(ev);ctx.beginPath();ctx.moveTo(q.x,q.y);try{cv.setPointerCapture(ev.pointerId)}catch(_){}});
  cv.addEventListener('pointermove',ev=>{if(!dib)return;const q=p(ev);ctx.lineTo(q.x,q.y);ctx.stroke()});
  ['pointerup','pointercancel','pointerleave'].forEach(n=>cv.addEventListener(n,()=>{dib=false}));
  setTimeout(ajustar,30);return ajustar;
}
function cerrarVentana(){const v=$('pdocVelo');if(v)v.remove();d.removeEventListener('keydown',teclaVentana)}
function teclaVentana(e){if(e.key==='Escape')cerrarVentana()}
function abrirConsentimiento(codigo){
  const c=CONSENTIMIENTOS.find(k=>k.codigo===codigo);const x=datos();if(!c||!x)return;
  if(!esMenor(x)){avisar('Este paciente no es menor de edad.','info');return}
  if(!x.atencion.id){avisar('Inicie o abra una atención para guardar el consentimiento.','error');return}
  cerrarVentana();estilos();
  const adolescente=x.anios>=12;
  const velo=d.createElement('div');velo.id='pdocVelo';velo.className='pdoc-velo';
  velo.innerHTML=`<div class="pdoc-caja" role="dialog" aria-modal="true" aria-labelledby="pdocTit">
<div class="pdoc-cab"><h4 id="pdocTit">${esc(c.codigo)} · ${esc(c.nombre)}</h4><button type="button" class="pdoc-x" data-cerrar="1" aria-label="Cerrar">✕</button></div>
<div class="pdoc-nota">Paciente: <b>${esc(x.paciente.nombre)}</b> · Representante: <b>${esc(x.representante.nombre)}</b>${x.representante.parentesco?' ('+esc(x.representante.parentesco)+')':''}</div>
${c.pideProcedimiento?`<label class="form-label fw-bold mt-2" for="pdocProc">${c.codigo==='PED-NEG'?'¿A qué se niega o qué permiso retira?':'Procedimiento o vacuna'}</label><input id="pdocProc" class="form-control" placeholder="${c.codigo==='PED-NEG'?'Ej.: vacuna SRP / PED-ATENCION':'Ej.: Vacuna SRP, 1.ª dosis'}">`:''}
<div class="pdoc-op">${c.codigo==='PED-NEG'?'':`<label><input type="radio" name="pdocDec" value="si" checked> Autoriza</label><label><input type="radio" name="pdocDec" value="no"> No autoriza</label>`}${c.codigo==='PED-DATOS'?'<label><input type="checkbox" id="pdocRecord" checked> Acepta recordatorios por WhatsApp o correo</label>':''}</div>
<label class="form-label fw-bold" for="pdocTexto">Texto (puede corregirlo antes de guardar)</label><textarea id="pdocTexto"></textarea>
<label class="form-label fw-bold mt-2">Firma del representante en pantalla (opcional)</label><canvas id="pdocFirma" class="pdoc-firma"></canvas>
<div class="d-flex justify-content-between"><small class="pdoc-nota">Si firma en papel, deje este recuadro vacío y suba luego la foto del papel firmado en Documentos.</small><button type="button" class="btn btn-sm btn-link" id="pdocBorrar">Borrar firma</button></div>
${adolescente?'<div class="pdoc-alerta"><i class="bi bi-person-check me-1"></i>Adolescente (12 a 17 años): en la hoja impresa sale una línea para que también firme su asentimiento.</div>':''}
<label class="pdoc-op"><input type="checkbox" id="pdocLeyo"> <span>El representante leyó (o se le leyó) este documento y lo entendió.</span></label>
<div class="pdoc-acc mt-2"><button type="button" class="pdoc-btn pri" id="pdocGuardar">Guardar e imprimir</button><button type="button" class="pdoc-btn" data-cerrar="1">Cancelar</button></div>
<div class="pdoc-nota" id="pdocMsg" aria-live="polite"></div></div>`;
  d.body.appendChild(velo);d.addEventListener('keydown',teclaVentana);
  const actualizar=()=>{const dec=(velo.querySelector('input[name="pdocDec"]:checked')||{}).value||'si';$('pdocTexto').value=rellenar(c.texto,variables(x,{procedimiento:($('pdocProc')||{}).value,decision:c.codigo==='PED-NEG'?'no':dec,recordatorios:$('pdocRecord')?$('pdocRecord').checked:true}))};
  actualizar();
  velo.addEventListener('input',ev=>{if(ev.target&&(ev.target.id==='pdocProc'||ev.target.name==='pdocDec'||ev.target.id==='pdocRecord'))actualizar()});
  velo.addEventListener('change',ev=>{if(ev.target&&(ev.target.name==='pdocDec'||ev.target.id==='pdocRecord'))actualizar()});
  velo.addEventListener('click',ev=>{if(ev.target===velo||ev.target.closest('[data-cerrar]'))cerrarVentana()});
  const reajustar=prepararLienzo($('pdocFirma'));$('pdocBorrar').onclick=reajustar;
  $('pdocGuardar').onclick=()=>guardarConsentimiento(c,x);
}
async function guardarConsentimiento(c,x){
  const btn=$('pdocGuardar'),msg=$('pdocMsg');if(!btn||btn.disabled)return;
  if(!$('pdocLeyo').checked){msg.textContent='Marque que el representante leyó y entendió el documento.';return}
  if(c.pideProcedimiento&&!txt(($('pdocProc')||{}).value)){msg.textContent=c.codigo==='PED-NEG'?'Escriba a qué se niega o qué permiso retira.':'Escriba el procedimiento o la vacuna.';return}
  /* Candado: el paciente y la atención no deben haber cambiado mientras se llenaba. */
  const ahora=datos();if(!ahora||ahora.paciente.id!==x.paciente.id||ahora.atencion.id!==x.atencion.id){msg.textContent='Por seguridad no se guardó: cambió el paciente o la consulta. Cierre y vuelva a abrir.';return}
  const dec=c.codigo==='PED-NEG'?'no':((d.querySelector('input[name="pdocDec"]:checked')||{}).value||'si');
  const firma=hayTrazo&&lienzo?lienzo.toDataURL('image/png'):'';
  const texto=$('pdocTexto').value;
  const estado=c.codigo==='PED-NEG'?'Negativa':(dec==='no'?'No autorizado':(firma?'Firmado':'Firma en papel'));
  btn.disabled=true;btn.textContent='Guardando…';msg.textContent='';
  try{
    const datosEnvio={id_paciente:x.paciente.id,id_historia:x.atencion.id_historia,id_medico:x.atencion.id_medico,id_atencion:x.atencion.id,
      fecha_consentimiento:hoyISO(),tipo_consentimiento:c.nombre,nombre_documento:'Consentimiento pediátrico · '+c.nombre,id_plantilla:c.version,version:c.version,
      texto_consentimiento:texto,aceptado:dec==='si'?'SI':'NO',nombre_firmante:x.representante.nombre+(x.representante.parentesco?' ('+x.representante.parentesco+')':''),
      estado,observaciones:txt(($('pdocProc')||{}).value)};
    if(firma)datosEnvio.firma_paciente_base64=firma;
    await post('guardarConsentimiento',datosEnvio);
    imprimirConsentimiento(c,x,texto,firma);
    cerrarVentana();avisar('Consentimiento guardado: '+c.codigo+'.','success');
    refrescarTarjeta(true);
  }catch(e){msg.textContent='No se guardó: '+e.message;btn.disabled=false;btn.textContent='Guardar e imprimir'}
}
function cabeceraImpresion(titulo){
  const cfg=centro();const c1=(getComputedStyle(d.documentElement).getPropertyValue('--iasyn-c1')||'#8b1e5a').trim()||'#8b1e5a';
  return{c1,html:`<div class="cab">${txt(cfg.logo_url)?`<img src="${esc(cfg.logo_url)}" alt="">`:''}<div><b>${esc(cfg.nombre_clinica||'')}</b><small>${esc([cfg.direccion_clinica,ciudadSinRepetir(cfg),cfg.telefono_clinica].map(txt).filter(Boolean).join(' · '))}</small></div></div><h1>${esc(titulo)}</h1>`};
}
const CSS_HOJA=c1=>`body{font-family:Inter,Arial,sans-serif;color:#1f2937;margin:0;padding:28px 36px}.cab{display:flex;align-items:center;gap:14px;border-bottom:3px solid ${c1};padding-bottom:10px;margin-bottom:16px}.cab img{max-height:56px;max-width:160px;object-fit:contain}.cab b{font-size:17px;display:block}.cab small{color:#64748b}h1{font-size:17px;text-align:center;color:${c1};margin:0 0 14px}p{line-height:1.55;text-align:justify;font-size:13px;margin:0 0 7px;white-space:pre-wrap}table{width:100%;border-collapse:collapse;font-size:12.5px;margin:6px 0 12px}th,td{border:1px solid #e2e8f0;padding:5px 7px;text-align:left}th{background:#f8fafc}.firmas{display:flex;gap:28px;margin-top:34px;flex-wrap:wrap}.firmas>div{flex:1;min-width:180px;text-align:center;font-size:12px}.firmas img{height:80px;display:block;margin:0 auto}.linea{border-top:1px solid #334155;margin-top:6px;padding-top:4px}.vacio{height:80px}.pie{margin-top:22px;font-size:10.5px;color:#94a3b8;text-align:center;border-top:1px solid #e2e8f0;padding-top:6px}.dato{font-size:13px;margin:2px 0}@media print{.noimp{display:none}}`;
function abrirHoja(titulo,cuerpo){
  const v=w.open('','_blank');if(!v){avisar('Permita las ventanas emergentes para imprimir.','error');return null}
  const cab=cabeceraImpresion(titulo);
  v.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>${esc(titulo)}</title><style>${CSS_HOJA(cab.c1)}</style></head><body>${cab.html}${cuerpo}<div class="pie">Documento clínico confidencial · ${esc(centro().nombre_clinica||'')}</div><p class="noimp" style="text-align:center"><button onclick="print()">Imprimir / Guardar PDF</button></p></body></html>`);
  v.document.close();return v
}
function imprimirConsentimiento(c,x,texto,firma){
  const adolescente=x.anios>=12;
  const rep=`${esc(x.representante.nombre)}<br>C.I. ${esc(x.representante.documento||'—')}${x.representante.parentesco?' · '+esc(x.representante.parentesco):''}<br>Representante legal`;
  abrirHoja('CONSENTIMIENTO · '+c.nombre.toUpperCase(),
    String(texto).split(/\n{2,}/).map(pp=>`<p>${esc(pp)}</p>`).join('')+
    `<div class="firmas"><div>${firma?`<img src="${firma}" alt="Firma">`:'<div class="vacio"></div>'}<div class="linea">${rep}</div></div>`+
    (adolescente?`<div><div class="vacio"></div><div class="linea">${esc(x.paciente.nombre)}<br>Asentimiento del adolescente</div></div>`:'')+
    `<div><div class="vacio"></div><div class="linea">${esc(x.atencion.medico||'Médico tratante')}<br>Firma y sello del profesional</div></div></div>`+
    `<p style="font-size:11px;color:#64748b;margin-top:14px">Versión del texto: ${esc(c.version)}</p>`);
}

/* ======================= 2) CARNET ======================= */
function carnetHTML(x){
  const vac=x.vacunas.length?`<table><thead><tr><th>Vacuna</th><th>Dosis</th><th>Fecha</th><th>Lote</th><th>Dónde</th></tr></thead><tbody>${x.vacunas.map(v=>`<tr><td>${esc(v.vacuna)}</td><td>${esc(v.dosis)}</td><td>${esc(fechaCorta(v.fecha))}</td><td>${esc(v.lote)}</td><td>${esc(v.lugar)}</td></tr>`).join('')}</tbody></table>`:'<p>Sin vacunas registradas en Pediatría.</p>';
  const ctr=x.controles.length?`<table><thead><tr><th>Fecha</th><th>Consulta</th><th>Edad</th><th>Estado nutricional</th><th>Perímetro cefálico</th></tr></thead><tbody>${x.controles.map(k=>`<tr><td>${esc(fechaCorta(k.fecha))}</td><td>${esc(k.consulta)}</td><td>${esc(k.edad)}</td><td>${esc(k.estado_nutricional)}</td><td>${k.perimetro_cefalico_cm?esc(k.perimetro_cefalico_cm)+' cm':''}</td></tr>`).join('')}</tbody></table>`:'<p>Sin controles registrados.</p>';
  return `<p class="dato"><b>Paciente:</b> ${esc(x.paciente.nombre)} · <b>Cédula / NUI:</b> ${esc(x.paciente.documento||'En trámite')}</p>
<p class="dato"><b>Nacimiento:</b> ${esc(fechaCorta(x.paciente.fecha_nacimiento))} · <b>Edad:</b> ${esc(x.edad)} · <b>Etapa:</b> ${esc(x.etapa)}</p>
${x.representante.nombre?`<p class="dato"><b>Representante:</b> ${esc(x.representante.nombre)}${x.representante.parentesco?' ('+esc(x.representante.parentesco)+')':''}</p>`:''}
<h3 style="font-size:14px;margin:14px 0 4px">Vacunas</h3>${vac}
${x.vacunas_al_dia?`<p class="dato"><b>¿Vacunas al día?</b> ${esc(x.vacunas_al_dia)}</p>`:''}
<h3 style="font-size:14px;margin:14px 0 4px">Controles</h3>${ctr}
${x.proximo_control?`<p class="dato"><b>Próximo control:</b> ${esc(fechaCorta(x.proximo_control))}</p>`:''}
<div class="firmas"><div><div class="vacio"></div><div class="linea">${esc(x.atencion.medico||'Médico tratante')}<br>Firma y sello</div></div></div>`;
}
function imprimirCarnet(){const x=datos();if(!x||!esMenor(x)){avisar('El carnet se usa con pacientes menores de 18 años.','info');return}abrirHoja('CARNET DE SALUD INFANTIL · VACUNAS Y CONTROLES',carnetHTML(x))}
function enviarCarnetWhatsApp(){
  const x=datos();if(!x||!esMenor(x)){avisar('El carnet se usa con pacientes menores de 18 años.','info');return}
  const tel=telefonoWa(x.representante.telefono);
  if(!tel){avisar('Registre el teléfono o WhatsApp del representante para enviar el carnet.','error');return}
  const cfg=centro();
  const lineas=[`*Carnet de salud de ${x.paciente.nombre}*`,cfg.nombre_clinica?txt(cfg.nombre_clinica):'',`Edad: ${x.edad}`,'',
    '*Vacunas registradas:*',...(x.vacunas.length?x.vacunas.map(v=>`• ${[v.vacuna,v.dosis,fechaCorta(v.fecha)].filter(Boolean).join(' · ')}`):['• Sin vacunas registradas']),
    x.vacunas_al_dia?`¿Al día?: ${x.vacunas_al_dia}`:'','',
    '*Controles:*',...(x.controles.length?x.controles.map(k=>`• ${fechaCorta(k.fecha)}${k.estado_nutricional?' · '+k.estado_nutricional:''}`):['• —']),
    x.proximo_control?`\nPróximo control: ${fechaCorta(x.proximo_control)}`:''].filter((l,i,a)=>l!==''||a[i-1]!=='');
  w.open('https://wa.me/'+tel+'?text='+encodeURIComponent(lineas.join('\n')),'_blank','noopener');
}
function asegurarBotonesCarnet(){
  const b=$('pedBtnCarnet');if(!b||$('pedBtnCarnetImprimir'))return;
  const caja=d.createElement('span');caja.className='pdoc-acc';caja.style.display='inline-flex';caja.style.marginLeft='8px';
  caja.innerHTML='<button type="button" class="ped-soft" id="pedBtnCarnetImprimir"><i class="bi bi-printer me-1"></i>Imprimir carnet</button><button type="button" class="ped-soft" id="pedBtnCarnetWa"><i class="bi bi-whatsapp me-1"></i>Enviar al representante</button>';
  b.insertAdjacentElement('afterend',caja);
  $('pedBtnCarnetImprimir').onclick=imprimirCarnet;$('pedBtnCarnetWa').onclick=enviarCarnetWhatsApp;
}
function asegurarTarjetaConsentimientos(){
  const sec=$('pediatria');if(!sec||$('pedDocsPanel'))return;
  const shell=sec.querySelector('.ped-shell');const rep=shell&&shell.querySelector('.ped-panel');if(!rep)return;
  estilos();
  const panel=d.createElement('div');panel.className='ped-panel';panel.id='pedDocsPanel';
  panel.innerHTML='<div class="ped-title"><i class="bi bi-pen"></i>Consentimientos del niño<span class="ped-note">Los firma el representante · se guardan por atención</span></div><div id="pedDocsConsentimientos"></div>';
  rep.insertAdjacentElement('afterend',panel);
  panel.addEventListener('click',ev=>{const b=ev.target.closest('[data-pdoc-cons]');if(b&&!b.disabled)abrirConsentimiento(b.getAttribute('data-pdoc-cons'))});
}

/* ======================= 3) CERTIFICADOS ======================= */
const CERT_PED=[
{tipo:'Certificado de salud escolar',texto:x=>`Certifico que ${x.paciente.nombre}, de ${x.edad}, con cédula / NUI ${x.paciente.documento||'en trámite'}, fue valorado(a) en consulta pediátrica el ${fechaCorta(hoyISO())}. Al examen físico no se encontraron alteraciones que contraindiquen su asistencia a clases ni la práctica de educación física y actividades deportivas propias de su edad.`},
{tipo:'Certificado de vacunación',texto:x=>`Certifico que ${x.paciente.nombre}, de ${x.edad}, con cédula / NUI ${x.paciente.documento||'en trámite'}, según el carné presentado y los registros de este establecimiento, tiene aplicadas las siguientes vacunas: ${x.vacunas.length?x.vacunas.map(v=>[v.vacuna,v.dosis,fechaCorta(v.fecha)].filter(Boolean).join(' ')).join('; '):'(escriba las vacunas)'}.${x.vacunas_al_dia?' Estado del esquema según registro: '+x.vacunas_al_dia+'.':''}`},
{tipo:'Certificado de asistencia del representante',texto:x=>`Certifico que ${x.representante.nombre||'(nombre del representante)'}, con cédula ${x.representante.documento||'__________'}, en calidad de ${x.representante.parentesco||'representante'}, acompañó a su representado(a) ${x.paciente.nombre} a consulta pediátrica el ${fechaCorta(hoyISO())}, desde las ____ hasta las ____.`}
];
let ultimoTextoCert='';
function sincronizarCertificados(){
  const sel=$('acTipo');if(!sel)return;
  const poner=aplica(),tiene=!!sel.querySelector('option[data-ped-cert]');
  if(poner&&!tiene){const g=d.createElement('optgroup');g.label='Pediatría';g.setAttribute('data-ped-cert','1');CERT_PED.forEach(c=>{const o=d.createElement('option');o.textContent=c.tipo;o.setAttribute('data-ped-cert','1');g.appendChild(o)});sel.appendChild(g)}
  else if(!poner&&tiene){const actual=CERT_PED.some(c=>c.tipo===sel.value);sel.querySelectorAll('[data-ped-cert]').forEach(n=>{if(n.tagName==='OPTGROUP')n.remove()});if(actual)sel.value='Certificado médico'}
  if(!sel.__pedCert){sel.__pedCert=true;sel.addEventListener('change',()=>{const c=CERT_PED.find(k=>k.tipo===sel.value);const ta=$('acResumen');if(!c||!ta)return;const x=datos();if(!x)return;
    if(!txt(ta.value)||ta.value===ultimoTextoCert){ultimoTextoCert=c.texto(x);ta.value=ultimoTextoCert;ta.dispatchEvent(new Event('input',{bubbles:true}))}
    if(c.tipo==='Certificado de asistencia del representante'){const em=$('acEmpresa');if(em&&!txt(em.value))em.placeholder='Empresa o institución del representante'}})}
}

/* ======================= 4) RECOMENDACIONES PARA LOS PADRES ======================= */
function textoAlimentacion(x){
  const m=typeof x.anios==='number'?x.anios*12:null;
  if(m===null)return '';
  if(m<6)return 'ALIMENTACIÓN (menor de 6 meses): solo leche materna, a libre demanda, de día y de noche (8 a 12 veces al día). No dar agua, aguas aromáticas, jugos, otras leches ni comida, salvo indicación médica.';
  if(m<9)return 'ALIMENTACIÓN (6 a 8 meses): continuar la leche materna y empezar alimentos en puré espeso (cereales, verduras, frutas, carnes, huevo, granos), 2 a 3 veces al día, poco a poco. Sin sal, sin azúcar y sin miel. Lavarse las manos y lavar los utensilios.';
  if(m<12)return 'ALIMENTACIÓN (9 a 11 meses): continuar la leche materna; comida picada o en trocitos suaves, 3 a 4 veces al día, más 1 a 2 refrigerios. Incluir carnes, huevo y granos. Sin sal añadida, sin azúcar y sin miel.';
  if(m<24)return 'ALIMENTACIÓN (1 a 2 años): comida de la familia en trozos pequeños, 3 comidas y 2 refrigerios. Continuar la leche materna hasta los 2 años o más. Evitar gaseosas, jugos de caja, golosinas y comida chatarra.';
  if(m<60)return 'ALIMENTACIÓN (2 a 5 años): 3 comidas y 2 refrigerios, con frutas y verduras todos los días, agua segura en vez de bebidas azucaradas, y comida casera. Comer en familia, sin pantallas.';
  return 'ALIMENTACIÓN: desayuno todos los días, frutas y verduras, agua en vez de bebidas azucaradas, limitar golosinas y comida rápida. Actividad física al menos 60 minutos al día.';
}
const REC_PED=[
{id:'fiebre',nombre:'Fiebre: qué hacer en casa',texto:()=>'FIEBRE: es una temperatura de 38 °C o más. Dé el medicamento para la fiebre SOLO en la dosis que indicó la doctora según el peso. Ofrezca líquidos o pecho con frecuencia, ropa ligera y ambiente fresco. No use alcohol ni baños con agua fría. Acuda de inmediato si: es menor de 3 meses con fiebre, la fiebre dura más de 2 días, tiene convulsiones, está muy decaído o somnoliento, no quiere beber, respira rápido o con dificultad, o aparecen manchas en la piel.'},
{id:'alimentacion',nombre:'Alimentación según la edad',texto:x=>textoAlimentacion(x)},
{id:'lactancia',nombre:'Lactancia materna',texto:()=>'LACTANCIA MATERNA: leche materna sola hasta los 6 meses y, desde entonces, junto con otros alimentos hasta los 2 años o más. Dar el pecho a libre demanda, con buena posición (barriga con barriga, boca bien abierta tomando la areola). La leche extraída se puede guardar hasta 4 horas a temperatura ambiente y hasta 4 días en la refrigeradora, en recipiente limpio y tapado.'},
{id:'alarma',nombre:'Signos de alarma: volver de inmediato',texto:()=>'SIGNOS DE ALARMA (acudir de inmediato a emergencia): no puede beber ni tomar el pecho, vomita todo lo que toma, convulsiones, está muy decaído o no despierta bien, respira rápido o se le hunde el pecho al respirar, ruido al respirar estando tranquilo, fiebre en un bebé menor de 2 meses, ojos hundidos o no orina, sangre en las heces.'}
];
function sincronizarRecomendaciones(){
  const app=$('auroRecomendacionesApp');if(!app)return;
  const existe=$('pedRecPadres');const poner=aplica();
  if(!poner){if(existe)existe.remove();return}
  if(existe)return;
  const ta=$('auroRecGenerales');const tarjeta=ta&&ta.closest('section');if(!tarjeta)return;
  estilos();
  const sec=d.createElement('section');sec.className='auro-rec-card';sec.id='pedRecPadres';
  sec.innerHTML='<div class="auro-rec-card-head"><div><b>Para los padres (Pediatría)</b><small>Textos base por validar por la doctora. Un toque los agrega a «Recomendaciones para el paciente»; puede corregirlos.</small></div></div><div class="auro-rec-card-body"><div class="pdoc-rec">'+REC_PED.map(r=>`<button type="button" class="pdoc-btn" data-pdoc-rec="${esc(r.id)}"><i class="bi bi-plus-circle me-1"></i>${esc(r.nombre)}</button>`).join('')+'</div></div>';
  tarjeta.insertAdjacentElement('beforebegin',sec);
  sec.addEventListener('click',ev=>{const b=ev.target.closest('[data-pdoc-rec]');if(!b)return;const r=REC_PED.find(k=>k.id===b.getAttribute('data-pdoc-rec'));const area=$('auroRecGenerales');const x=datos();if(!r||!area||!x)return;
    if(area.readOnly||area.disabled){avisar('Las recomendaciones están en solo lectura (firmadas o sin atención).','info');return}
    const t=r.texto(x);if(!t)return;if(area.value.includes(t)){avisar('Ese texto ya está agregado.','info');return}
    area.value=(txt(area.value)?area.value.replace(/\s+$/,'')+'\n\n':'')+t;area.dispatchEvent(new Event('input',{bubbles:true}));area.dispatchEvent(new Event('change',{bubbles:true}))});
}

/* ---------------- Ciclo ---------------- */
let ultimoPaciente='',ultimoRep='';
function revisar(){
  try{
    if($('pediatria')){asegurarTarjetaConsentimientos();asegurarBotonesCarnet()}
    sincronizarCertificados();sincronizarRecomendaciones();
    const x=datos();const id=x&&esMenor(x)&&moduloActivo()?x.paciente.id:'';
    /* Si se registró o cambió el representante, la tarjeta se vuelve a pintar (sin leer nada). */
    const rep=id?x.representante.nombre:'';if(id&&id===ultimoPaciente&&rep!==ultimoRep){ultimoRep=rep;pintarTarjeta()}
    if(id!==ultimoPaciente){ultimoPaciente=id;ultimoRep=rep;consentimientosPaciente=[];consentimientosDe='';pintarTarjeta();
      /* Lectura solo con un niño y la pestaña Pediatría abierta (adultos: cero lecturas). */
      if(id&&$('hc_pediatria')&&$('hc_pediatria').classList.contains('active'))refrescarTarjeta(true)}
  }catch(e){console.warn('IASYN PEDIATRÍA DOCUMENTOS:',e)}
}
function interceptarPestana(){const o=w.showClinicalTab;if(typeof o!=='function'||o.__pedDocs)return;const f=function(id){const r=o.apply(this,arguments);if(id==='hc_pediatria')setTimeout(()=>{revisar();if(ultimoPaciente&&consentimientosDe!==ultimoPaciente)refrescarTarjeta(true)},120);return r};f.__pedDocs=true;Object.keys(o).forEach(k=>{try{f[k]=o[k]}catch(_){}});w.showClinicalTab=f}
function inicializar(){
  interceptarPestana();revisar();
  ['aurosanax:atencion-activa','aurosanax:atencion-seleccionada','aurosanax:atencion-iniciada','aurosanax:paciente-seleccionado','aurosanax:historia-cargada','aurosanax:atencion-limpiada','aurosanax:paciente-limpiado','aurosanax:pediatria-guardada'].forEach(n=>w.addEventListener(n,()=>{cerrarVentana();setTimeout(revisar,200)}));
  /* Revisión liviana de la pantalla (sin pedidos al servidor). */
  setInterval(()=>{interceptarPestana();revisar()},1500);
  console.info('IASYN PEDIATRÍA DOCUMENTOS cargado. '+VERSION);
}
w.AurosanaxPediatriaDocumentos={version:VERSION,consentimientos:CONSENTIMIENTOS.map(c=>({codigo:c.codigo,version:c.version,nombre:c.nombre})),abrirConsentimiento,imprimirCarnet,enviarCarnetWhatsApp,refrescar:()=>refrescarTarjeta(true)};
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',inicializar);else inicializar();
})();
