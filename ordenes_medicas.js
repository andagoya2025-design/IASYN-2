/***********************************************************************
 IASYN ERP
 Archivo: ordenes_medicas.js
 Módulo: Órdenes médicas formales por atención
 Versión: 1.3.0 - editor premium + justificativo global + documento A4 certificado
 Fecha: 2026-09-11
 -----------------------------------------------------------------------
 ALCANCE QUIRÚRGICO / ANTIRREGRESIÓN
 - NO reemplaza Plan: Plan prepara las indicaciones clínicas.
 - Lee las órdenes visibles del Plan únicamente si pertenecen a la atención exacta.
 - Una emisión formal = una fila en ordenes_medicas.
 - Una fila puede contener múltiples ítems dentro de detalle_json.items.
 - Conserva snapshot documental de paciente, historia, médico, centro e ítems.
 - PDF no se almacena: se reconstruye bajo demanda.
 - V1.4.0: firma directa por backend, aislada del motor exclusivo de Recetas.
 - Bloquea emisión si falla verificación del historial remoto.
 - No modifica Diagnóstico, Atenciones, Recetas, Certificados ni Documentos.
 - Polling solo para estado de firma; no usa MutationObserver.
 - Falla cerrado si el contexto clínico es ambiguo o no coincide con Plan.
 - Atención finalizada/cerrada puede abrir/imprimir/corregir documento formal;
   anulada/cancelada/archivada queda bloqueada.
 - Fecha clínica: YYYY-MM-DD en America/Guayaquil.
 - creado_en / actualizado_en son responsabilidad del backend.
 - IASYN 2.4.0 (01/12/2026): preguntas con mensaje elegante (iasynSiNo /
   iasynTextoSN) en lugar de la ventanita gris; firma con menos mensajes y con
   consulta de firmado + vínculo al motor + logo leídos A LA VEZ.
 - IASYN 2.29.0 (12/12/2026): adaptado de AUROSANAX 1.4.9, sin bloqueos nuevos:
   lecturas de la carga a la vez; carga tardía de otra atención descartada en
   silencio; aviso suave si el paciente visible parece otro; logo con el mismo
   interruptor que las recetas (y código de Drive); reparto de hojas por medida
   real con firma al pie; vista previa del borrador antes de emitir.
************************************************************************/
(function(){
'use strict';

if(window.IASYN_ORDENES_MEDICAS?.version) return;

const VERSION='1.5.0-IASYN-2.29.0-MEDIDA-LOGO-VISTA-PREVIA';
const JSON_VERSION='IASYN_ORDEN_MEDICA_JSON_V1';

const state={
  idAtencion:'',
  contexto:null,
  ordenesEmitidas:[],
  editandoId:'',
  guardando:false,
  token:0,
  configuracion:{},
  medicos:[],
  paciente:null,
  historia:null,
  montado:false,
  cargaFallida:true,
  firmasPorDocumento:{},
  firmaProcesos:new Map(),
  firmaConsultaToken:0,
  ultimoAviso:null,
  diagnosticos:[],
  diagnosticosAtencion:'',
  diagnosticosCargando:false,
  diagnosticosVerificados:false,
  diagnosticosError:'',
  diagnosticosToken:0,
  diagnosticosSeleccionados:new Set(),
  diagnosticosExcluidos:new Set(),
  diagnosticosSeleccionAtencion:''
};

const txt=v=>String(v??'').trim();
const esc=v=>String(v??'')
  .replace(/&/g,'&amp;')
  .replace(/</g,'&lt;')
  .replace(/>/g,'&gt;')
  .replace(/"/g,'&quot;')
  .replace(/'/g,'&#039;');

const norm=v=>txt(v)
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g,'')
  .toLowerCase()
  .replace(/\s+/g,' ')
  .trim();

function apiUrl(){
  try{
    if(typeof API_URL!=='undefined'&&API_URL) return txt(API_URL);
  }catch(e){}
  return txt(window.API_URL||document.getElementById('appsScriptUrl')?.value);
}

function tokenSesionIASYN(){
  try{
    const seguridad=window.IASYN_SEGURIDAD||window.AUROSANAX_SEGURIDAD;
    if(seguridad&&typeof seguridad.obtenerToken==='function'){
      const t=txt(seguridad.obtenerToken());
      if(t) return t;
    }
  }catch(e){}
  try{
    return txt(sessionStorage.getItem('iasyn_seguridad_token')||'');
  }catch(e){
    return '';
  }
}

async function get(accion,p={}){
  const b=apiUrl();
  if(!b) throw Error('API_URL no está definida.');
  const q=new URLSearchParams({accion,_:Date.now()});
  Object.entries(p).forEach(([k,v])=>{ if(txt(v)) q.append(k,txt(v)); });
  const token=tokenSesionIASYN();
  if(token&&!q.has('token')) q.append('token',token);
  const r=await fetch(b+'?'+q.toString(),{cache:'no-store'});
  if(!r.ok) throw Error('HTTP '+r.status);
  return r.json();
}

async function post(accion,data){
  const b=apiUrl();
  if(!b) throw Error('API_URL no está definida.');
  const payload=Object.assign({},data||{});
  const token=tokenSesionIASYN();
  if(token&&!txt(payload.token)&&!txt(payload.session_token)) payload.token=token;
  const r=await fetch(b,{
    method:'POST',
    headers:{'Content-Type':'text/plain;charset=utf-8'},
    body:JSON.stringify({accion,data:payload})
  });
  if(!r.ok) throw Error('HTTP '+r.status);
  return r.json();
}

function arr(x){
  return Array.isArray(x)?x:
    Array.isArray(x?.registros)?x.registros:
    Array.isArray(x?.data)?x.data:[];
}

function parse(v){
  if(v&&typeof v==='object') return v;
  try{return JSON.parse(txt(v)||'{}');}catch(e){return {};}
}

function respuestaOk(r){
  if(r===true) return true;
  if(!r||typeof r!=='object') return false;
  if(r.ok===true||r.success===true||r.exito===true) return true;
  if(txt(r.status).toLowerCase()==='ok') return true;
  return false;
}

function activa(){
  try{
    const a=window.getAtencionActiva?.();
    if(a?.id_atencion) return a;
  }catch(e){}
  try{
    const a=window.obtenerContextoAtencionActual?.();
    if(a?.id_atencion) return a;
  }catch(e){}
  return window.atencionesState?.atencionActual||window.currentAttention||window.atencionActual||null;
}

function idActiva(){
  try{
    const x=txt(window.getIdAtencionActiva?.());
    if(x) return x;
  }catch(e){}
  const a=activa();
  return txt(
    a?.id_atencion||
    window.planState?.atencionActual||
    window.examenFisicoState?.atencionActual||
    window.auroDiagnosticosState?.atencionActual
  );
}

function contexto(){
  const a=activa()||{};
  const id=txt(a.id_atencion||idActiva());
  const estado=norm(a.estado_atencion||a.estado||a.estado_consulta);
  const bloqueada=/(anulad|cancelad|archivad)/.test(estado);

  return {
    id,
    atencion:a,
    estado,
    bloqueada,
    editable:!!id&&!bloqueada,
    numeroConsulta:txt(a.numero_consulta||a.numero_atencion||a.numero),
    idPaciente:txt(a.id_paciente),
    idHistoria:txt(a.id_historia),
    idMedico:txt(a.id_medico),
    fechaAtencion:txt(a.fecha_atencion||a.fecha_consulta),
    horaAtencion:txt(a.hora_atencion||a.hora_consulta)
  };
}

function fechaEcuadorISO(){
  const p=new Intl.DateTimeFormat('en-CA',{
    timeZone:'America/Guayaquil',
    year:'numeric',month:'2-digit',day:'2-digit'
  }).formatToParts(new Date()).reduce((a,x)=>{a[x.type]=x.value;return a;},{});
  return `${p.year}-${p.month}-${p.day}`;
}

function fechaVisual(v){
  const m=txt(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m?`${m[3]}/${m[2]}/${m[1]}`:(txt(v)||'—');
}

function nombreCompleto(obj){
  obj=obj||{};
  return txt(
    obj.nombre_completo||obj.nombre||
    [obj.nombres,obj.apellidos].filter(Boolean).join(' ')
  ).replace(/\s+/g,' ').trim();
}

function resolverPaciente(ctx){
  const a=ctx?.atencion||{};
  const id=txt(ctx?.idPaciente||a.id_paciente);
  try{
    if(typeof window.getPacienteActivo==='function'){
      const p=window.getPacienteActivo();
      if(p){
        const pid=txt(p.id_paciente||p.id);
        if(!id||!pid||pid===id) return p;
      }
    }
  }catch(e){}
  const listas=[window.patients,window.pacientes,window.listaPacientes].filter(Array.isArray);
  for(const lista of listas){
    const p=lista.find(x=>txt(x.id_paciente||x.id)===id);
    if(p) return p;
  }
  return {
    id_paciente:id,
    nombre:a.nombre_paciente||a.paciente_nombre||'',
    numero_documento:a.numero_documento||a.cedula||a.identificacion||'',
    telefono:a.telefono||a.whatsapp||'',
    direccion:a.direccion||''
  };
}

function resolverHistoria(ctx){
  const id=txt(ctx?.idHistoria);
  const listas=[window.historiasClinicas,window.historias,window.listaHistorias].filter(Array.isArray);
  for(const lista of listas){
    const h=lista.find(x=>txt(x.id_historia||x.id)===id);
    if(h) return h;
  }
  try{
    if(window.historiaActual&&txt(window.historiaActual.id_historia||window.historiaActual.id)===id) return window.historiaActual;
  }catch(e){}
  try{
    if(window.currentHistoria&&txt(window.currentHistoria.id_historia||window.currentHistoria.id)===id) return window.currentHistoria;
  }catch(e){}
  return {id_historia:id};
}

function resolverMedico(ctx){
  const a=ctx?.atencion||{};
  const id=txt(ctx?.idMedico||a.id_medico);
  const listas=[state.medicos,window.medicos,window.medicosActivos,window.listaMedicos,window.configuracionMedicos,window.medicosConfiguracion].filter(Array.isArray);
  let m=null;
  for(const lista of listas){
    m=lista.find(x=>txt(x.id_medico||x.id||x.codigo)===id)||null;
    if(m) break;
  }
  return {
    id_medico:id,
    nombre:nombreCompleto(m)||txt(a.nombre_medico||a.medico_nombre)||'Profesional tratante',
    especialidad:txt(m?.especialidad_principal||m?.especialidad||m?.especialidad_medica||a.especialidad||a.medico_especialidad),
    registro_msp:txt(m?.registro_msp||m?.msp||m?.registro_profesional),
    registro_senescyt:txt(m?.registro_senescyt||m?.senescyt),
    email:txt(m?.email||m?.correo),
    telefono:txt(m?.telefono||m?.whatsapp)
  };
}

function configGlobal(){
  const candidatos=[window.auroConfiguracionCentro,window.configuracionCentro,window.configCentro,window.CONFIG_CENTRO,window.configuracionInstitucional];
  let c=candidatos.find(x=>x&&typeof x==='object'&&!Array.isArray(x))||{};
  if(c.datos&&typeof c.datos==='object') c=c.datos;
  return c;
}

function normalizarConfig(c){
  c=c||{};
  if(c.datos&&typeof c.datos==='object') c=c.datos;
  return {
    nombre:txt(c.nombre_clinica||c.nombre_centro||c.nombre_comercial||c.razon_social)||'',
    subtitulo:txt(c.subtitulo_clinica||c.descripcion_clinica||c.eslogan_clinica),
    razon_social:txt(c.razon_social),
    ruc:txt(c.ruc),
    direccion:txt(c.direccion_clinica||c.direccion),
    ciudad:txt(c.ciudad_clinica||c.ciudad),
    provincia:txt(c.provincia_clinica||c.provincia),
    pais:txt(c.pais_clinica||c.pais),
    telefono:txt(c.telefono_clinica||c.whatsapp_clinica||c.telefono||c.whatsapp),
    email:txt(c.email_clinica||c.correo_clinica||c.email||c.correo),
    web:txt(c.sitio_web_clinica||c.web_clinica||c.web),
    logo:txt(c.logo_url||c.logo_drive_url||c.logo)||logoDesdeIdDriveOrden(c.logo_file_id),
    logoFileId:txt(c.logo_file_id),
    /* IASYN 2.29.0: mismo interruptor que las recetas (Configuración). Por defecto se muestra. */
    mostrarLogo:String(c.mostrar_logo_receta??c.mostrar_logo??'SI').trim().toUpperCase()!=='NO',
    colorPrincipal:txt(c.color_principal)||'#8b1e5a'
  };
}

/* IASYN 2.29.0: si Configuración solo guardó el código de Drive del logo
   (logo_file_id, como ya entienden los certificados), se arma el enlace de imagen. */
function logoDesdeIdDriveOrden(id){
  const v=txt(id);
  return /^[A-Za-z0-9_-]{20,}$/.test(v)?'https://drive.google.com/thumbnail?id='+encodeURIComponent(v)+'&sz=w400':'';
}
/* El interruptor es la preferencia ACTUAL del centro (también para documentos viejos). */
function logoPermitidoOrden(){
  const actual=Object.assign({},normalizarConfig(configGlobal()),state.configuracion||{});
  return actual.mostrarLogo!==false;
}

/* IASYN 2.29.0 (adaptado de AUROSANAX 1.4.9, SIN bloqueos):
   - Configuración y médicos se leen A LA VEZ (antes uno tras otro).
   - Se arma todo en variables locales y solo se guarda en state si esta carga
     sigue siendo la vigente: una respuesta tardía de otra atención se descarta
     en silencio, sin avisos ni bloqueos. */
async function cargarAuxiliares(ctx,tokenCarga){
  state.paciente=resolverPaciente(ctx);
  state.historia=resolverHistoria(ctx);
  const [lecturaConfig,lecturaMedicos]=await Promise.all([
    get('obtenerConfiguracion').then(r=>({ok:true,r}),()=>({ok:false})),
    get('listarMedicosActivos').then(r=>({ok:true,r}),()=>({ok:false}))
  ]);
  let cfg=normalizarConfig(configGlobal());
  if(lecturaConfig.ok){
    try{
      const remoto=lecturaConfig.r;
      const respuesta=remoto?.configuracion||remoto?.datos||remoto?.data||remoto||{};
      const remota=respuesta&&typeof respuesta==='object'&&!Array.isArray(respuesta)?respuesta:{};
      cfg=normalizarConfig(Object.assign({},configGlobal(),remota));
    }catch(e){}
  }
  let medicos=[];
  if(lecturaMedicos.ok){
    try{ medicos=arr(lecturaMedicos.r); }catch(e){ medicos=[]; }
  }
  // Carga reemplazada por otra más nueva: no pisar lo que ya muestra la vigente.
  if(tokenCarga!==undefined && tokenCarga!==state.token) return false;
  state.configuracion=cfg;
  state.medicos=medicos;
  return true;
}

function itemOrdenNormalizado(o){
  o=o||{};
  return {
    orden:txt(o.orden||o.nombre||o.examen||o.procedimiento),
    cat:txt(o.cat||o.categoria||o.tipo)||'OTROS',
    obs:txt(o.obs||o.observacion||o.observaciones),
    codigo_cie10:txt(o.codigo_cie10||o.cie10||o.codigo),
    diagnostico:txt(o.diagnostico||o.descripcion_diagnostico),
    id_diagnostico:txt(o.id_diagnostico),
    id_protocolo:txt(o.id_protocolo),
    origen:txt(o.origen)
  };
}

function claveItem(o){
  const x=itemOrdenNormalizado(o);
  return [norm(x.orden),norm(x.cat),norm(x.obs),norm(x.codigo_cie10)].join('|');
}

function itemsUnicos(lista){
  const vistos=new Set();
  const out=[];
  (Array.isArray(lista)?lista:[]).forEach(o=>{
    const x=itemOrdenNormalizado(o);
    if(!x.orden) return;
    const k=claveItem(x);
    if(vistos.has(k)) return;
    vistos.add(k);
    out.push(x);
  });
  return out;
}

/* Formato exclusivamente visual: nunca reescribe el código persistido. */
function cie10VisualOrden(valor){
  const codigo=txt(valor).toUpperCase().replace(/\s+/g,'');
  if(/^[A-Z][0-9]{2}[0-9A-Z]{1,4}$/.test(codigo)) return codigo.slice(0,3)+'.'+codigo.slice(3);
  return codigo;
}
function cie10ClaveOrden(valor){
  return cie10VisualOrden(valor).replace(/\./g,'');
}
/* CIE-10: solo registros persistidos y activos de la atención exacta. */
function normalizarDiagnosticoOrden(d){
  d=d||{};
  const estado=norm(d.estado||'Activo');
  if(['inactivo','inactiva','anulado','anulada','eliminado','eliminada'].includes(estado)) return null;
  const codigo=txt(d.codigo_cie10||d.diagnostico_cie10||d.cie10||d.codigo).toUpperCase();
  const descripcion=txt(d.descripcion||d.diagnostico||d.nombre||d.detalle);
  if(!codigo&&!descripcion) return null;
  return {
    id_diagnostico:txt(d.id_diagnostico),
    codigo_cie10:codigo,
    descripcion,
    principal:d.principal===true||d.principal===1||['si','sí','true','1'].includes(norm(d.principal)),
    tipo_diagnostico:txt(d.tipo_diagnostico||d.tipo)
  };
}
function diagnosticosUnicosOrden(lista){
  const vistos=new Set();
  const salida=[];
  (Array.isArray(lista)?lista:[]).forEach(d=>{
    const x=normalizarDiagnosticoOrden(d);
    if(!x) return;
    const k=norm(cie10ClaveOrden(x.codigo_cie10))+'|'+norm(x.descripcion);
    if(vistos.has(k)) return;
    vistos.add(k);salida.push(x);
  });
  if(salida.length&&!salida.some(x=>x.principal)) salida[0].principal=true;
  return salida.sort((a,b)=>Number(b.principal)-Number(a.principal));
}
async function consultarDiagnosticosPersistidos(id){
  id=txt(id);
  if(!id) throw Error('No existe una atención para consultar los diagnósticos.');
  const r=await get('listarDiagnosticosPorAtencion',{id_atencion:id});
  if(r?.success===false||r?.ok===false) throw Error(txt(r.message||r.error)||'La consulta de diagnósticos fue rechazada.');
  if(!Array.isArray(r)&&!Array.isArray(r?.data)&&!Array.isArray(r?.registros)) throw Error('Respuesta inválida al consultar diagnósticos CIE-10.');
  const lista=arr(r);
  if(lista.some(d=>txt(d.id_atencion)&&txt(d.id_atencion)!==id)) throw Error('La respuesta contiene diagnósticos de otra atención.');
  return diagnosticosUnicosOrden(lista);
}
function claveDiagnosticoOrden(d){
  return norm(cie10ClaveOrden(d.codigo_cie10))+'|'+norm(d.descripcion);
}
function reconciliarSeleccionDiagnosticos(lista,id){
  if(state.diagnosticosSeleccionAtencion!==id){
    state.diagnosticosSeleccionAtencion=id;
    state.diagnosticosSeleccionados=new Set();
    state.diagnosticosExcluidos=new Set();
  }
  const vigentes=new Set(lista.map(claveDiagnosticoOrden));
  for(const k of Array.from(state.diagnosticosSeleccionados)) if(!vigentes.has(k)) state.diagnosticosSeleccionados.delete(k);
  for(const k of Array.from(state.diagnosticosExcluidos)) if(!vigentes.has(k)) state.diagnosticosExcluidos.delete(k);
  // Solo seleccionar automáticamente diagnósticos nuevos; respetar siempre las exclusiones manuales.
  for(const d of lista){
    const k=claveDiagnosticoOrden(d);
    if(!state.diagnosticosSeleccionados.has(k)&&!state.diagnosticosExcluidos.has(k)){
      state.diagnosticosSeleccionados.add(k);
    }
  }
}
function diagnosticosElegidosOrden(lista){
  return diagnosticosUnicosOrden(lista).filter(d=>state.diagnosticosSeleccionados.has(claveDiagnosticoOrden(d))&&!state.diagnosticosExcluidos.has(claveDiagnosticoOrden(d)));
}
function bloqueSeleccionDiagnosticosOrden(lista){
  if(!lista.length) return '<div>Sin diagnósticos CIE-10 registrados.</div>';
  return lista.map((d,i)=>{
    const k=claveDiagnosticoOrden(d);
    const marcado=state.diagnosticosSeleccionados.has(k)&&!state.diagnosticosExcluidos.has(k);
    return `<label class="aom-dx-choice"><input type="checkbox" data-aom-dx-key="${esc(k)}" ${marcado?'checked':''}><span><strong>${esc(cie10VisualOrden(d.codigo_cie10)||'Sin código')}</strong> — ${esc(d.descripcion||'')}${d.principal?' (Principal)':''}</span></label>`;
  }).join('');
}
async function cargarDiagnosticosOrden(id){
  id=txt(id);
  const token=++state.diagnosticosToken;
  state.diagnosticos=[];
  state.diagnosticosAtencion=id;
  state.diagnosticosVerificados=false;
  state.diagnosticosCargando=!!id;
  state.diagnosticosError='';
  render();
  if(!id){state.diagnosticosCargando=false;return [];}
  try{
    const lista=await consultarDiagnosticosPersistidos(id);
    if(token!==state.diagnosticosToken||id!==txt(contexto().id)) return [];
    reconciliarSeleccionDiagnosticos(lista,id);
    state.diagnosticos=lista;
    state.diagnosticosVerificados=true;
    return lista;
  }catch(e){
    if(token===state.diagnosticosToken){state.diagnosticosError=txt(e.message||e);}
    return [];
  }finally{
    if(token===state.diagnosticosToken){state.diagnosticosCargando=false;render();}
  }
}
function bloqueDiagnosticosOrden(lista){
  const dx=diagnosticosUnicosOrden(lista);
  return `<section class="aom-diagnosticos"><div class="aom-diagnosticos-title">DIAGNÓSTICOS CIE-10</div>${dx.length?`<ol>${dx.map(x=>`<li><strong>${esc(cie10VisualOrden(x.codigo_cie10)||'Sin código')}</strong>${x.descripcion?' — '+esc(x.descripcion):''}${x.principal?' <span>(Principal)</span>':''}${x.tipo_diagnostico?' · '+esc(x.tipo_diagnostico):''}</li>`).join('')}</ol>`:'<div>Sin diagnósticos CIE-10 registrados en esta atención.</div>'}</section>`;
}

function contextoPlanSeguro(ctx){
  const id=txt(ctx?.id);
  const idPlan=txt(window.planState?.atencionActual);
  const idRender=txt(window.__auroPlanAtencionRenderizada);

  if(!id) return {ok:false,motivo:'No existe una atención clínica seleccionada.'};
  if(idPlan&&idPlan!==id) return {ok:false,motivo:'El Plan visible pertenece a otra atención.'};
  if(idRender&&idRender!==id) return {ok:false,motivo:'La consulta dibujada en Plan no coincide con la atención seleccionada.'};

  return {ok:true,id};
}

function itemsPlanActual(){
  const ctx=contexto();
  const ver=contextoPlanSeguro(ctx);
  if(!ver.ok) return {ok:false,motivo:ver.motivo,items:[]};
  const lista=Array.isArray(window.ordenesMedicasPlanSeleccionadas)?window.ordenesMedicasPlanSeleccionadas:[];
  return {ok:true,items:itemsUnicos(lista)};
}

function datosDocumentoDesdePlan(diagnosticosAtencion=[]){
  const ctx=contexto();
  const ver=contextoPlanSeguro(ctx);
  if(!ver.ok) throw Error(ver.motivo);
  if(ctx.bloqueada) throw Error('La atención está anulada, cancelada o archivada.');

  const plan=itemsPlanActual();
  if(!plan.ok) throw Error(plan.motivo);
  if(!plan.items.length) throw Error('No hay órdenes médicas agregadas en el Plan para esta atención.');

  const paciente=resolverPaciente(ctx);
  const historia=resolverHistoria(ctx);
  const medico=resolverMedico(ctx);
  const centro=state.configuracion?.nombre?state.configuracion:normalizarConfig(configGlobal());

  const nombrePaciente=nombreCompleto(paciente)||txt(ctx.atencion?.nombre_paciente||ctx.atencion?.paciente_nombre);
  const numeroDocumento=txt(paciente?.numero_documento||paciente?.cedula||paciente?.identificacion||ctx.atencion?.numero_documento);

  return {
    id_atencion:ctx.id,
    numero_consulta:ctx.numeroConsulta,
    id_paciente:txt(ctx.idPaciente||paciente?.id_paciente||paciente?.id),
    nombre_paciente:nombrePaciente,
    numero_documento:numeroDocumento,
    id_historia:txt(ctx.idHistoria||historia?.id_historia||historia?.id),
    id_medico:txt(ctx.idMedico||medico.id_medico),
    nombre_medico:medico.nombre,
    especialidad:medico.especialidad,
    fecha_emision:fechaEcuadorISO(),
    detalle_json:{
      version:JSON_VERSION,
      fecha_emision:fechaEcuadorISO(),
      id_atencion:ctx.id,
      numero_consulta:ctx.numeroConsulta,
      items:plan.items,
      diagnosticos:diagnosticosUnicosOrden(diagnosticosAtencion),
      observaciones_generales:'',
      paciente:{
        id_paciente:txt(ctx.idPaciente||paciente?.id_paciente||paciente?.id),
        nombre:nombrePaciente,
        numero_documento:numeroDocumento,
        telefono:txt(paciente?.telefono||paciente?.whatsapp),
        direccion:txt(paciente?.direccion)
      },
      historia:{
        id_historia:txt(ctx.idHistoria||historia?.id_historia||historia?.id)
      },
      medico:{
        id_medico:txt(ctx.idMedico||medico.id_medico),
        nombre:medico.nombre,
        especialidad:medico.especialidad,
        registro_msp:medico.registro_msp,
        registro_senescyt:medico.registro_senescyt,
        email:medico.email,
        telefono:medico.telefono
      },
      centro:centro,
      origen:'PLAN_CLINICO'
    },
    estado:'Emitida',
    version:1
  };
}

function datosDocumentoEmitido(reg){
  const d=parse(reg?.detalle_json);
  const items=itemsUnicos(d.items||reg?.items||[]);
  return {
    id_orden:txt(reg?.id_orden),
    id_atencion:txt(reg?.id_atencion||d.id_atencion),
    numero_consulta:txt(reg?.numero_consulta||d.numero_consulta),
    id_paciente:txt(reg?.id_paciente||d.paciente?.id_paciente),
    nombre_paciente:txt(reg?.nombre_paciente||d.paciente?.nombre),
    numero_documento:txt(reg?.numero_documento||d.paciente?.numero_documento),
    id_historia:txt(reg?.id_historia||d.historia?.id_historia),
    id_medico:txt(reg?.id_medico||d.medico?.id_medico),
    nombre_medico:txt(reg?.nombre_medico||d.medico?.nombre),
    especialidad:txt(reg?.especialidad||d.medico?.especialidad),
    fecha_emision:txt(reg?.fecha_emision||d.fecha_emision),
    estado:txt(reg?.estado)||'Emitida',
    version:Number(reg?.version||d.version_documento||1)||1,
    detalle_json:Object.assign({},d,{items,diagnosticos:diagnosticosUnicosOrden(d.diagnosticos||[])})
  };
}

function estadoOrdenEsAnulada(r){
  return /anulad/.test(norm(r?.estado));
}

function estadoOrdenEsReemplazada(r){
  return /reemplaz/.test(norm(r?.estado));
}

function ordenesActivasFormales(){
  return state.ordenesEmitidas
    .filter(r=>!estadoOrdenEsAnulada(r)&&!estadoOrdenEsReemplazada(r))
    .sort((a,b)=>{
      const va=Number(a?.version||0), vb=Number(b?.version||0);
      if(vb!==va) return vb-va;
      return txt(b?.actualizado_en||b?.creado_en||b?.fecha_emision)
        .localeCompare(txt(a?.actualizado_en||a?.creado_en||a?.fecha_emision));
    });
}

function ordenActivaFormal(){
  return ordenesActivasFormales()[0]||null;
}

async function solicitarJustificacionGlobal(opciones={}){
  if(typeof window.auroSolicitarMotivoCorreccionClinica==='function'){
    const r=await window.auroSolicitarMotivoCorreccionClinica({excepcional:!!opciones.excepcional});
    if(!r) return null;
    const motivo=txt(r.motivo_correccion||r.motivo_correccion_detalle||r.motivo_correccion_tipo);
    if(motivo.length<3 && !txt(r.motivo_correccion_tipo)) return null;
    return {
      motivo_correccion:motivo||txt(r.motivo_correccion_tipo),
      motivo_correccion_tipo:txt(r.motivo_correccion_tipo),
      motivo_correccion_detalle:txt(r.motivo_correccion_detalle),
      correccion_excepcional:txt(r.correccion_excepcional)||'NO'
    };
  }
  const entrada=await (window.iasynTextoSN||window.prompt)('CORRECCIÓN CLÍNICA - JUSTIFICATIVO OBLIGATORIO\n\nEscriba un motivo breve:');
  if(entrada===null) return null;
  const motivo=txt(entrada);
  if(motivo.length<3){ window.alert('La justificación es obligatoria.'); return null; }
  return {motivo_correccion:motivo,motivo_correccion_tipo:'Corrección clínica',motivo_correccion_detalle:motivo,correccion_excepcional:'NO'};
}

async function solicitarJustificacion(titulo){
  const motivo=await (window.iasynTextoSN||window.prompt)(String(titulo||'Justificación obligatoria')+'\n\nEscriba el motivo clínico o administrativo de esta acción:');
  if(motivo===null) return null;
  const limpio=txt(motivo);
  if(limpio.length<3){ window.alert('La justificación es obligatoria y debe tener al menos 3 caracteres.'); return null; }
  return limpio;
}

function catalogoOrdenesFormal(){
  return Array.isArray(window.ORDENES_MEDICAS_IASYN_BASE)
    ? window.ORDENES_MEDICAS_IASYN_BASE.map(itemOrdenNormalizado).filter(x=>x.orden)
    : [];
}
function categoriasOrdenesFormal(extra=''){
  const set=new Set(catalogoOrdenesFormal().map(x=>txt(x.cat)).filter(Boolean));
  if(txt(extra)) set.add(txt(extra));
  set.add('OTROS');
  return Array.from(set).sort((a,b)=>a.localeCompare(b,'es'));
}
function justificacionTexto(j){
  return txt(j?.motivo_correccion||j?.motivo_correccion_detalle||j?.motivo_correccion_tipo);
}

function clonarDocumentoEmitido(reg){
  const base=datosDocumentoEmitido(reg);
  const d=parse(base.detalle_json);
  return Object.assign({},base,{
    detalle_json:Object.assign({},d,{
      items:itemsUnicos(d.items||[]),
      diagnosticos:diagnosticosUnicosOrden(d.diagnosticos||[])
    })
  });
}

function datosCorreccionDesdeDocumento(reg,items,justificacion){
  const base=clonarDocumentoEmitido(reg);
  const versionNueva=(Number(base.version)||1)+1;
  const ahora=new Date().toLocaleString('es-EC',{timeZone:'America/Guayaquil',hour12:false});
  const motivo=justificacionTexto(justificacion);
  const detalle=Object.assign({},base.detalle_json,{
    version:JSON_VERSION,version_documento:versionNueva,correccion_de:txt(reg.id_orden),items:itemsUnicos(items),
    auditoria_correccion:{
      motivo,
      tipo_justificativo:txt(justificacion?.motivo_correccion_tipo),
      detalle_justificativo:txt(justificacion?.motivo_correccion_detalle),
      correccion_excepcional:txt(justificacion?.correccion_excepcional)||'NO',
      id_orden_origen:txt(reg.id_orden),version_origen:Number(reg.version||1)||1,fecha_visual_ecuador:ahora
    }
  });
  return Object.assign({},base,{
    id_orden:txt(reg.id_orden),version:versionNueva,estado:'Emitida',detalle_json:detalle,
    motivo_correccion:motivo,
    motivo_correccion_tipo:txt(justificacion?.motivo_correccion_tipo),
    motivo_correccion_detalle:txt(justificacion?.motivo_correccion_detalle),
    correccion_excepcional:txt(justificacion?.correccion_excepcional)||'NO'
  });
}

function instalarCSS(){
  if(document.getElementById('iasynOrdenMedicaCSS')) return;
  const s=document.createElement('style');
  s.id='iasynOrdenMedicaCSS';
  s.textContent=`
#iasynOrdenMedicaFormalApp{margin-top:14px;font-family:inherit;color:#1f2937}
#iasynOrdenMedicaFormalApp *{box-sizing:border-box}
.aom-dx-live{border:1px solid #ead7e2;border-radius:12px;background:#fffafd;padding:10px 12px;margin-bottom:12px;font-size:12px}
.aom-dx-live>strong{color:#8b1e5a}.aom-dx-choice{display:flex;align-items:flex-start;gap:9px;padding:5px 0;cursor:pointer}.aom-dx-choice input{width:17px;height:17px;flex:0 0 17px;accent-color:#8b1e5a;pointer-events:auto!important;opacity:1!important}
.aom-dx-error{color:#991b1b;margin-top:5px}
.aom-diagnosticos{margin:8px 0 14px;padding:9px 12px;border:1px solid #ead7e2;border-radius:8px;font-size:11.5px;break-inside:avoid}
.aom-diagnosticos-title{font-weight:800;color:#8b1e5a;margin-bottom:6px}
.aom-diagnosticos ol{margin:0;padding-left:18px}.aom-diagnosticos li{margin:3px 0}

.aom-shell{border:1px solid #ead7e2;border-radius:16px;background:#fff;padding:14px}
.aom-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.aom-title{font-weight:850;color:#111827;display:flex;align-items:center;gap:8px}
.aom-meta{font-size:12px;color:#6b7280;margin-top:3px}
.aom-primary{border:0;border-radius:12px;background:linear-gradient(135deg,#8b1e5a,#c23b83);color:white;padding:10px 14px;font-weight:800;display:inline-flex;align-items:center;gap:7px}
.aom-primary:disabled{opacity:.55;cursor:not-allowed}
.aom-primary.firma-ok{background:linear-gradient(135deg,#15803d,#16a34a);color:#fff;border:1px solid #15803d}
.aom-primary.firma-ok:hover{background:linear-gradient(135deg,#166534,#15803d)}
.aom-primary.firma-pendiente{background:linear-gradient(135deg,#b45309,#d97706);color:#fff;border:1px solid #b45309}
.aom-notice{margin-top:10px;padding:9px 11px;border-radius:11px;font-size:12.5px;background:#f8fafc;border:1px solid #e5e7eb;color:#475569}
.aom-notice.ok{background:#f0fdf4;border-color:#bbf7d0;color:#166534}
.aom-notice.warn{background:#fffbeb;border-color:#fde68a;color:#92400e}
.aom-notice.err{background:#fef2f2;border-color:#fecaca;color:#991b1b}
.aom-history{margin-top:12px;border-top:1px solid #f1f5f9;padding-top:12px}
.aom-history-title{font-size:12px;font-weight:850;text-transform:uppercase;letter-spacing:.04em;color:#64748b;margin-bottom:8px}
.aom-row{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid #f1f5f9}
.aom-row:last-child{border-bottom:0}
.aom-row-main{min-width:0}
.aom-row-main strong{display:block;font-size:13px;overflow-wrap:anywhere}
.aom-row-main small{display:block;color:#6b7280;margin-top:2px}
.aom-actions{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.aom-btn{border:1px solid #d1d5db;background:#fff;color:#374151;border-radius:10px;padding:6px 9px;font-size:12px;font-weight:750}
.aom-btn:hover{background:#f9fafb}
.aom-btn.danger{border-color:#fecaca;color:#991b1b;background:#fff7f7}
.aom-btn.firma-ok{border-color:#86efac;color:#166534;background:#f0fdf4}
.aom-btn.firma-cancelar{border-color:#fcd34d;color:#92400e;background:#fffbeb}
.aom-btn.firma-pendiente{background:#fff7ed;border-color:#fdba74;color:#9a3412;cursor:progress}
.aom-empty{font-size:12.5px;color:#6b7280;padding:4px 0}
.aom-modal{position:fixed;inset:0;z-index:2147482000;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(15,23,42,.55)}
.aom-modal-panel{width:min(920px,96vw);max-height:90vh;overflow:auto;background:#fff;border-radius:18px;border:1px solid #e5e7eb;box-shadow:0 28px 80px rgba(15,23,42,.28);padding:18px}
.aom-modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:12px}
.aom-modal-title{font-size:16px;font-weight:900;color:#111827}
.aom-modal-close{border:1px solid #d1d5db;background:#fff;border-radius:9px;width:34px;height:34px;font-size:20px;line-height:1}
.aom-editor-list{display:grid;gap:10px}
.aom-editor-item{display:grid;grid-template-columns:minmax(0,2fr) minmax(155px,.9fr) minmax(0,1.4fr);gap:9px;padding:12px;border:1px solid #ead7e2;border-radius:15px;background:linear-gradient(135deg,#fff,#fffafd)}
.aom-editor-item input,.aom-editor-item select,.aom-editor-item textarea{width:100%;border:1px solid #d1d5db;border-radius:10px;padding:9px;font:inherit;background:#fff}
.aom-editor-item textarea{min-height:42px;resize:vertical}
.aom-editor-remove{grid-column:1/-1;justify-self:end}
.aom-editor-toolbar{display:flex;justify-content:space-between;gap:10px;align-items:center;margin:12px 0 4px;padding:11px 12px;border:1px solid #f0d9e6;border-radius:13px;background:#fff8fc}.aom-editor-toolbar span{font-size:12px;color:#6b7280}.aom-editor-field label{display:block;font-size:10px;text-transform:uppercase;letter-spacing:.04em;color:#7a174f;font-weight:900;margin-bottom:4px}.aom-editor-custom{grid-column:2/3}.aom-editor-hint{grid-column:1/-1;font-size:11px;color:#64748b;margin-top:-2px}.aom-editor-add{border:1px solid #f3c8df;background:#fdf2f8;color:#8b1e5a}
.aom-modal-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:14px;flex-wrap:wrap}
.aom-paper{width:210mm;min-height:297mm;background:#fff;color:#111827;padding:15mm 17mm 15mm;margin:0 auto;font-family:Arial,sans-serif;position:relative;display:flex;flex-direction:column}
.aom-doc-head{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;border-bottom:2.5px solid var(--aom-color,#8b1e5a);padding-bottom:10px;margin-bottom:18px}.aom-doc-head.no-logo{grid-template-columns:minmax(0,1fr) auto}.aom-logo-wrap{width:60px;height:60px;display:grid;place-items:center;overflow:hidden}.aom-logo{max-width:100%;max-height:100%;object-fit:contain}.aom-doc-date{text-align:right;font-size:11.5px;font-weight:750}
.aom-doc-brand{font-size:20px;font-weight:950;color:var(--aom-color,#8b1e5a);letter-spacing:.035em}
.aom-doc-sub{font-size:10.5px;color:#4b5563;line-height:1.45;margin-top:4px}
.aom-doc-title{text-align:center;font-size:20px;font-weight:900;letter-spacing:.06em;margin:13px 0 18px}
.aom-doc-grid{display:grid;grid-template-columns:1fr 1fr;gap:7px 20px;font-size:12px;margin-bottom:18px}
.aom-doc-label{color:#6b7280;font-weight:700}
.aom-doc-table{width:100%;border-collapse:collapse;font-size:11.5px;margin-top:9px}
.aom-doc-table th,.aom-doc-table td{border:1px solid #d1d5db;padding:7px 8px;vertical-align:top}
.aom-doc-table th{background:#f8fafc;text-align:left}.aom-doc-table thead{display:table-header-group}.aom-doc-table tr{break-inside:avoid;page-break-inside:avoid}.aom-doc-head,.aom-doc-grid,.aom-doc-sign{break-inside:avoid;page-break-inside:avoid}
.aom-doc-bottom{position:static;margin-top:auto;padding-top:15mm;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:22mm;align-items:end;page-break-inside:avoid}.aom-doc-center-contact{font-size:10.2px;color:#475569;line-height:1.45;overflow-wrap:anywhere}.aom-doc-sign{text-align:center;font-size:11.2px;page-break-inside:avoid}.aom-doc-line{border-top:1px solid #111827;margin:0 0 6px}.aom-doc-sign strong{font-size:12.4px} .aom-contact-row{display:flex;align-items:flex-start;gap:7px;margin:4px 0;min-width:0}.aom-contact-row span{min-width:0;overflow-wrap:anywhere}.aom-contact-icon{display:block;flex:0 0 13px;width:13px;height:13px;color:var(--aom-color,#8b1e5a);margin-top:1px}.aom-contact-legal{margin-top:6px;font-size:9px}
@media(max-width:760px){
  .aom-shell{padding:12px}
  .aom-head{align-items:stretch}
  .aom-primary{width:100%;justify-content:center}
  .aom-head-acciones{width:100%}.aom-head-acciones .aom-primary{flex:1 1 100%}.aom-head-acciones .aom-btn{flex:1 1 100%;justify-content:center}
  .aom-row{grid-template-columns:1fr}
  .aom-actions{justify-content:flex-start}
  .aom-editor-item{grid-template-columns:1fr}
  .aom-editor-custom{grid-column:auto}
}
@media print{.aom-print-toolbar{display:none!important}.aom-paper{box-shadow:none!important;margin:0!important}}
`;
  document.head.appendChild(s);
}

function mountTarget(){
  const body=document.getElementById('hcOrdenesTableBody');
  if(!body) return null;
  return body.closest('.ordenes-medicas-box')||body.parentElement?.parentElement||null;
}

function montar(){
  instalarCSS();
  const target=mountTarget();
  if(!target) return false;
  let app=document.getElementById('iasynOrdenMedicaFormalApp');
  if(!app){
    app=document.createElement('div');
    app.id='iasynOrdenMedicaFormalApp';
    target.appendChild(app);
  }
  state.montado=true;
  render();
  return true;
}

function estadoPrimario(){
  const ctx=contexto();
  const plan=itemsPlanActual();
  const activas=ordenesActivasFormales();
  const activaFormal=activas[0]||null;

  if(!ctx.id) return {disabled:true,texto:'Emitir Orden Médica',icono:'bi-file-earmark-medical',nota:'Seleccione una atención clínica.'};
  if(ctx.bloqueada) return {disabled:true,texto:'Orden médica bloqueada',icono:'bi-lock',nota:'La atención está anulada, cancelada o archivada.'};
  if(state.cargaFallida) return {disabled:true,texto:'Verificando órdenes médicas',icono:'bi-lock',nota:'No se pudo confirmar el historial de órdenes. La emisión permanece bloqueada para evitar duplicados.'};
  if(!plan.ok) return {disabled:true,texto:'Emitir Orden Médica',icono:'bi-exclamation-triangle',nota:plan.motivo};

  if(activas.length>1){
    return {
      disabled:true,
      texto:'Revisar órdenes activas',
      icono:'bi-exclamation-triangle',
      nota:`Se detectaron ${activas.length} órdenes formales activas para esta misma atención. No se permitirá otra emisión hasta resolver la duplicidad.`
    };
  }

  if(activaFormal){
    const idActiva=txt(activaFormal.id_orden);
    const firmaConfirmada=state.firmasPorDocumento[idActiva];
    const versionActual=datosDocumentoEmitido(activaFormal).version;
    const firmado=!!firmaConfirmada && firmaOrdenExacta(firmaConfirmada,idActiva,versionActual);
    const enProceso=!firmado && state.firmaProcesos.has(idActiva);
    return {
      disabled:false,
      texto:firmado?'Ver orden firmada':enProceso?'Ver orden emitida · Firmando…':'Ver orden emitida',
      icono:firmado?'bi-shield-check':enProceso?'bi-hourglass-split':'bi-eye',
      firmado,enProceso,
      nota:firmado
        ?`Orden médica firmada y archivada (${idActiva} · v${versionActual}). Abra el PDF firmado desde este botón.`
        :enProceso?'La firma está en proceso. El botón sigue mostrando la vista previa de la orden emitida hasta confirmar el PDF firmado.'
        :`Ya existe una orden formal activa (${idActiva} · v${Number(activaFormal.version||1)}). El botón no emitirá otra v1 accidentalmente.`
    };
  }

  if(!plan.items.length) return {disabled:true,texto:'Emitir Orden Médica',icono:'bi-file-earmark-medical',nota:'Agregue al menos una orden en el Plan.'};
  return {disabled:false,texto:'Emitir Orden Médica',icono:'bi-file-earmark-medical-fill',nota:`Se emitirán ${plan.items.length} ${plan.items.length===1?'orden':'órdenes'} de esta atención.`};
}

function render(){
  const app=document.getElementById('iasynOrdenMedicaFormalApp');
  if(!app) return;
  const e=estadoPrimario();
  const emitidas=state.ordenesEmitidas.slice().sort((a,b)=>{
    const fecha=txt(b.actualizado_en||b.creado_en||b.fecha_emision).localeCompare(txt(a.actualizado_en||a.creado_en||a.fecha_emision));
    if(fecha!==0) return fecha;
    return (Number(b.version)||0)-(Number(a.version)||0);
  });
  app.innerHTML=`
    <div class="aom-shell">
      <div class="aom-dx-live"><strong>Diagnósticos de esta atención</strong>${state.diagnosticosCargando?'<div>Consultando diagnósticos CIE-10 guardados…</div>':state.diagnosticosVerificados&&state.diagnosticosAtencion===txt(contexto().id)?bloqueSeleccionDiagnosticosOrden(state.diagnosticos):`<div class="aom-dx-error">${esc(state.diagnosticosError||'Diagnósticos pendientes de verificación.')}</div>`}</div>
      <div class="aom-head">
        <div>
          <div class="aom-title"><i class="bi bi-file-earmark-medical"></i> Documento formal de orden médica</div>
          <div class="aom-meta">Una emisión puede contener varias órdenes. Vinculada a la atención exacta.</div>
        </div>
        <div class="aom-head-acciones" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        ${(!e.disabled&&!e.firmado&&!e.enProceso&&e.texto==='Emitir Orden Médica')?'<button type="button" class="aom-btn" id="iasynOrdenMedicaVistaBorrador" style="text-transform:none;letter-spacing:0" title="Ver cómo quedará la orden, sin emitirla"><i class="bi bi-eye"></i> Vista previa</button>':''}
        <button type="button" id="iasynOrdenMedicaBtnPrincipal" class="aom-primary${e.firmado?' firma-ok':(e.enProceso?' firma-pendiente':'')}" ${e.disabled?'disabled':''}>
          <i class="bi ${esc(e.icono)}"></i> ${esc(e.texto)}
        </button>
        </div>
      </div>
      <div id="iasynOrdenMedicaAviso" class="aom-notice ${e.disabled?'warn':''}">${esc(e.nota)}</div>
      <div class="aom-history">
        <div class="aom-history-title" style="display:flex;align-items:center;justify-content:space-between;gap:8px">Órdenes emitidas en esta atención <button type="button" class="aom-btn" id="iasynOrdenMedicaBtnActualizar" style="text-transform:none;letter-spacing:0" title="Trae órdenes y firmas hechas en otra computadora"><i class="bi bi-arrow-repeat"></i> Actualizar</button></div>
        ${emitidas.length?emitidas.map(r=>filaHistorial(r)).join(''):'<div class="aom-empty">Todavía no hay órdenes formales emitidas para esta atención.</div>'}
      </div>
    </div>`;

  app.querySelectorAll('[data-aom-dx-key]').forEach(input=>{
    // Impedir que un manejador externo de Plan reconstruya este bloque
    // mientras se procesa el clic sobre el diagnóstico.
    input.addEventListener('click',e=>e.stopPropagation());
    input.addEventListener('change',()=>{
    const k=input.getAttribute('data-aom-dx-key');
    // No bloquear silenciosamente el clic: revertir la casilla si la atención cambió.
    if(!state.diagnosticosVerificados||state.diagnosticosSeleccionAtencion!==txt(contexto().id)){
      input.checked=state.diagnosticosSeleccionados.has(k)&&!state.diagnosticosExcluidos.has(k);
      return;
    }
    if(input.checked){state.diagnosticosExcluidos.delete(k);state.diagnosticosSeleccionados.add(k);}
    else{state.diagnosticosSeleccionados.delete(k);state.diagnosticosExcluidos.add(k);}
    input.checked=state.diagnosticosSeleccionados.has(k)&&!state.diagnosticosExcluidos.has(k);
    });
  });
  document.getElementById('iasynOrdenMedicaBtnPrincipal')?.addEventListener('click',accionPrincipal);
  document.getElementById('iasynOrdenMedicaVistaBorrador')?.addEventListener('click',vistaPreviaBorrador);
  document.getElementById('iasynOrdenMedicaBtnActualizar')?.addEventListener('click',actualizarOrdenesSeguro);
  if(state.ultimoAviso){
    const a=document.getElementById('iasynOrdenMedicaAviso');
    if(a){a.className='aom-notice '+state.ultimoAviso.tipo;a.textContent=state.ultimoAviso.mensaje;}
  }
  app.querySelectorAll('[data-aom-preview]').forEach(b=>b.addEventListener('click',()=>vistaPreviaPorId(b.dataset.aomPreview)));
  app.querySelectorAll('[data-aom-editar]').forEach(b=>b.addEventListener('click',()=>editarFormal(b.dataset.aomEditar)));
  app.querySelectorAll('[data-aom-imprimir]').forEach(b=>b.addEventListener('click',()=>imprimirPorId(b.dataset.aomImprimir)));
  app.querySelectorAll('[data-aom-anular]').forEach(b=>b.addEventListener('click',()=>anular(b.dataset.aomAnular)));
  app.querySelectorAll('[data-aom-firmar]').forEach(b=>b.addEventListener('click',()=>solicitarFirmaOrden(b.dataset.aomFirmar)));
  app.querySelectorAll('[data-aom-cancelar-firma]').forEach(b=>b.addEventListener('click',()=>cancelarFirmaOrden(b.dataset.aomCancelarFirma)));
  app.querySelectorAll('[data-aom-ver-firmado]').forEach(b=>b.addEventListener('click',()=>verOrdenFirmada(b.dataset.aomVerFirmado)));
}

function filaHistorial(r){
  const id=txt(r.id_orden);
  const d=parse(r.detalle_json);
  const n=itemsUnicos(d.items||r.items||[]).length;
  const anulada=estadoOrdenEsAnulada(r);
  const reemplazada=estadoOrdenEsReemplazada(r);
  const noEditable=anulada||reemplazada;
  const firmado=!!state.firmasPorDocumento[id];
  const proceso=state.firmaProcesos.get(id);
  const firmando=!!proceso;

  return `<div class="aom-row">
    <div class="aom-row-main">
      <strong>${esc(id||'Orden médica')}</strong>
      <small>${esc(fechaVisual(r.fecha_emision))} · ${n} ${n===1?'ítem':'ítems'} · ${esc(r.estado||'Emitida')}${r.version?` · v${esc(r.version)}`:''}</small>
    </div>
    <div class="aom-actions">
      <button type="button" class="aom-btn" data-aom-preview="${esc(id)}"><i class="bi bi-eye"></i> Vista previa</button>
      ${noEditable?'':`<button type="button" class="aom-btn" data-aom-editar="${esc(id)}"><i class="bi bi-pencil-square"></i> Editar</button>`}
      <button type="button" class="aom-btn" data-aom-imprimir="${esc(id)}"><i class="bi bi-printer"></i> Imprimir</button>
      ${firmado?`<button type="button" class="aom-btn firma-ok" data-aom-ver-firmado="${esc(id)}"><i class="bi bi-shield-check"></i> Firmado · Ver PDF</button>`:''}
      ${!noEditable&&!firmado?`<button type="button" class="aom-btn${firmando?' firma-pendiente':''}" data-aom-firmar="${esc(id)}" ${firmando?'disabled aria-busy="true"':''}>${firmando?'<span class="spinner-border spinner-border-sm" aria-hidden="true"></span>':'<i class="bi bi-pen"></i>'} ${firmando?'Firma en proceso…':'Firmar'}</button>`:''}
      ${!noEditable&&!firmado&&firmando?`<button type="button" class="aom-btn firma-cancelar" data-aom-cancelar-firma="${esc(id)}" ${proceso.cancelando?'disabled':''}><i class="bi bi-x-circle"></i> ${proceso.cancelando?'Cancelando firma…':'Cancelar firma'}</button>`:''}
      ${noEditable?'':`<button type="button" class="aom-btn danger" data-aom-anular="${esc(id)}"><i class="bi bi-slash-circle"></i> Anular</button>`}
    </div>
  </div>`;
}

function aviso(msg,tipo=''){
  state.ultimoAviso={mensaje:txt(msg),tipo:txt(tipo)};
  const el=document.getElementById('iasynOrdenMedicaAviso');
  if(!el) return;
  el.className='aom-notice'+(tipo?' '+tipo:'');
  el.textContent=msg;
}

/* FASE 2 · ACTUALIZAR SEGURO (manual, adaptado de AUROSANAX PRUEBA 7928323):
   recarga órdenes y firmas de la atención abierta sin recargar la página.
   No corre durante un guardado ni con una firma en curso; si el editor de la
   orden está abierto, pregunta antes porque sus cambios sin guardar se perderían. */
async function actualizarOrdenesSeguro(){
  if(state.guardando){ aviso('Espere: se está guardando la orden.','warn'); return null; }
  if(state.firmaProcesos && state.firmaProcesos.size){ aviso('Hay una firma en proceso. Espere a que termine antes de actualizar.','warn'); return null; }
  if(document.getElementById('iasynOrdenMedicaEditorModal')){
    if(!(await (window.iasynSiNo||window.confirm)('Tiene el editor de la orden abierto.\n\n¿Actualizar de todas formas? Se perderán los cambios sin guardar del editor.'))) return null;
    cerrarEditorFormal();
  }
  const btn=document.getElementById('iasynOrdenMedicaBtnActualizar');
  if(btn) btn.disabled=true;
  state.ultimoAviso=null;
  let r=null;
  try{
    r=await cargar();
    if(!state.cargaFallida && !state.ultimoAviso) aviso('Órdenes y firmas actualizadas.','ok');
  }finally{
    if(btn && btn.isConnected) btn.disabled=false;
  }
  return r;
}

function setGuardando(v){
  state.guardando=!!v;
  const b=document.getElementById('iasynOrdenMedicaBtnPrincipal');
  if(b){
    b.disabled=!!v;
    if(v) b.innerHTML='<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Guardando...';
  }
}

async function accionPrincipal(){
  if(state.guardando) return;
  const activas=ordenesActivasFormales();
  if(activas.length>1){
    aviso(`Se detectaron ${activas.length} órdenes formales activas para esta atención. No se emitirá otra hasta resolver la duplicidad.`,'err');
    return;
  }
  const activaFormal=activas[0]||null;
  if(activaFormal){
    const id=txt(activaFormal.id_orden);
    const registroFirma=state.firmasPorDocumento[id];
    if(registroFirma && firmaOrdenExacta(registroFirma,id,datosDocumentoEmitido(activaFormal).version)){
      return verOrdenFirmada(id);
    }
    return vistaPreviaPorId(id);
  }
  return emitir();
}

/* IASYN 2.29.0 (adaptado de AUROSANAX): vista previa del BORRADOR antes de emitir.
   Solo muestra; no guarda nada, no consulta firma y no cambia el Plan.
   Se abre sin esperas previas para que el navegador no bloquee la ventana. */
function vistaPreviaBorrador(){
  if(state.cargaFallida) return aviso('No se ha confirmado el historial de esta atención.','warn');
  const id=txt(contexto().id);
  if(!id||txt(state.idAtencion)!==id) return aviso('Cambió la atención. Pulse Actualizar.','warn');
  if(state.diagnosticosCargando) return aviso('Espere a que termine la verificación de diagnósticos.','warn');
  if(!state.diagnosticosVerificados||state.diagnosticosAtencion!==id) return aviso('Los diagnósticos aún no están verificados. Pulse Actualizar.','warn');
  try{
    const datos=datosDocumentoDesdePlan(diagnosticosElegidosOrden(state.diagnosticos));
    datos.id_orden='BORRADOR — NO EMITIDA';
    imprimirDocumento(datos,false);
  }catch(e){ aviso('Vista previa: '+txt(e.message||e),'err'); }
}

async function emitir(){
  if(state.cargaFallida){
    aviso('No se confirmó el historial remoto de órdenes. Emisión bloqueada para evitar duplicados.','err');
    return;
  }
  const activas=ordenesActivasFormales();
  if(activas.length>1){
    aviso(`Se detectaron ${activas.length} órdenes formales activas para esta atención. Emisión bloqueada para evitar otra duplicidad.`,'err');
    return;
  }

  const existente=activas[0]||null;
  if(existente){
    aviso('Ya existe una orden formal activa para esta atención. Ábrala o edítela; no se emitió otra v1.','warn');
    vistaPreviaPorId(existente.id_orden);
    return;
  }

  const idEmision=txt(contexto().id);
  if(!idEmision) return aviso('No existe una atención activa.','err');
  if(state.diagnosticosCargando) return aviso('Espere a que termine la verificación de diagnósticos.','warn');
  let data;
  try{
    // Refrescar desde la fuente oficial al emitir; no usar un caché potencialmente obsoleto.
    const diagnosticos=await consultarDiagnosticosPersistidos(idEmision);
    if(txt(contexto().id)!==idEmision||txt(state.idAtencion)!==idEmision) throw Error('Cambió la atención durante la consulta de diagnósticos.');
    reconciliarSeleccionDiagnosticos(diagnosticos,idEmision);
    state.diagnosticos=diagnosticos;
    state.diagnosticosAtencion=idEmision;
    state.diagnosticosVerificados=true;
    state.diagnosticosError='';
    data=datosDocumentoDesdePlan(diagnosticosElegidosOrden(diagnosticos));
  }catch(e){aviso('No se pudo verificar CIE-10: '+(e.message||e),'err');return;}

  /* IASYN 2.29.0: aviso suave (NO bloquea). Si el paciente que se ve en pantalla
     parece distinto al de la atención, se avisa en la misma pregunta de siempre
     y el médico decide. Si no hay selector o no hay dato, no se dice nada. */
  let avisoPaciente='';
  try{
    const visible=txt(document.getElementById('hcPacienteSelect')?.value);
    const deAtencion=txt(contexto().idPaciente);
    if(visible&&deAtencion&&visible!==deAtencion){
      const nombre=txt(data.nombre_paciente);
      avisoPaciente=`\n\n⚠ El paciente que se ve en pantalla parece distinto al de esta atención${nombre?' ('+nombre+')':''}. Revise antes de continuar.`;
    }
  }catch(_e){}
  if(!(await (window.iasynSiNo||window.confirm)(`Se emitirá una orden médica formal con ${data.detalle_json.items.length} ítem(s). ¿Continuar?${avisoPaciente}`))) return;

  if(txt(contexto().id)!==idEmision) return aviso('Cambió la atención. Emisión cancelada.','err');
  setGuardando(true);
  aviso('Emitiendo orden médica...');
  try{
    const r=await post('guardarOrdenMedica',data);
    if(!respuestaOk(r)) throw Error(txt(r?.error||r?.mensaje||r?.message)||'No se pudo guardar la orden.');
    state.editandoId='';
    await cargar();
    aviso('Orden médica emitida correctamente.','ok');
    try{ if(txt(window.getIdAtencionActiva?.())===idEmision) document.dispatchEvent(new CustomEvent('aurosanax:orden-medica-guardada',{detail:{id_atencion:idEmision,contexto_epoch:window.getContextoAtencionEpoch?.(),confirmado:true}})); }catch(_e){} /* IASYN2 VOZ V1: solo aviso, tras respuesta OK */
  }catch(e){
    aviso('No se pudo emitir la orden: '+(e.message||e),'err');
  }finally{
    setGuardando(false);
    render();
  }
}

function cerrarEditorFormal(){
  document.getElementById('iasynOrdenMedicaEditorModal')?.remove();
  state.editandoId='';
}

function recogerItemsEditorFormal(modal){
  return Array.from(modal.querySelectorAll('[data-aom-editor-item]')).map(fila=>{
    const tipo=txt(fila.querySelector('[data-campo="cat"]')?.value)||'OTROS';
    const libre=txt(fila.querySelector('[data-campo="cat-libre"]')?.value);
    return {
      orden:txt(fila.querySelector('[data-campo="orden"]')?.value),
      cat:norm(tipo)==='otros'?(libre||'OTROS'):tipo,
      obs:txt(fila.querySelector('[data-campo="obs"]')?.value),
      codigo_cie10:txt(fila.dataset.cie10),
      diagnostico:txt(fila.dataset.diagnostico),
      id_diagnostico:txt(fila.dataset.idDiagnostico),
      id_protocolo:txt(fila.dataset.idProtocolo),
      origen:txt(fila.dataset.origen)
    };
  }).filter(x=>x.orden);
}

function opcionesCategoriaEditor(actual=''){
  const cats=categoriasOrdenesFormal(actual);
  const catalogCats=new Set(catalogoOrdenesFormal().map(x=>norm(x.cat)));
  const valorSelect=actual&&catalogCats.has(norm(actual))?actual:'OTROS';
  return {valorSelect,html:cats.map(c=>`<option value="${esc(c)}" ${norm(c)===norm(valorSelect)?'selected':''}>${esc(c)}</option>`).join('')};
}

function renderItemEditorFormal(item,index){
  const x=itemOrdenNormalizado(item);
  const cats=opcionesCategoriaEditor(x.cat);
  const catLibre=norm(cats.valorSelect)==='otros'&&norm(x.cat)!=='otros'?x.cat:'';
  return `<div class="aom-editor-item" data-aom-editor-item="1" data-cie10="${esc(x.codigo_cie10||'')}" data-diagnostico="${esc(x.diagnostico||'')}" data-id-diagnostico="${esc(x.id_diagnostico||'')}" data-id-protocolo="${esc(x.id_protocolo||'')}" data-origen="${esc(x.origen||'')}">
    <div class="aom-editor-field"><label>Examen / procedimiento</label><input data-campo="orden" list="aomCatalogoOrdenes" value="${esc(x.orden||'')}" autocomplete="off"></div>
    <div class="aom-editor-field"><label>Tipo de orden</label><select data-campo="cat">${cats.html}</select></div>
    <div class="aom-editor-field"><label>Observación</label><textarea data-campo="obs">${esc(x.obs||'')}</textarea></div>
    <div class="aom-editor-field aom-editor-custom" ${norm(cats.valorSelect)==='otros'?'':'style="display:none"'}><label>Otro tipo de orden</label><input data-campo="cat-libre" value="${esc(catLibre)}" placeholder="Escriba otro tipo de orden" autocomplete="off"></div>
    <div class="aom-editor-hint">Usa el mismo catálogo maestro del Plan. Esta corrección modifica solo el documento formal emitido.</div>
    <button type="button" class="aom-btn danger aom-editor-remove" data-aom-quitar-item="1"><i class="bi bi-trash"></i> Quitar ítem</button>
  </div>`;
}

function sincronizarFilaEditorCatalogo(fila){
  const orden=fila?.querySelector('[data-campo="orden"]');
  const tipo=fila?.querySelector('[data-campo="cat"]');
  const libre=fila?.querySelector('[data-campo="cat-libre"]');
  const custom=fila?.querySelector('.aom-editor-custom');
  if(!orden||!tipo) return;
  const exacta=catalogoOrdenesFormal().find(x=>norm(x.orden)===norm(orden.value));
  if(exacta){ const op=Array.from(tipo.options).find(o=>norm(o.value)===norm(exacta.cat)); if(op) tipo.value=op.value; }
  const otros=norm(tipo.value)==='otros';
  if(custom) custom.style.display=otros?'':'none';
  if(!otros&&libre) libre.value='';
}

function conectarFilaEditorFormal(fila){
  if(!fila) return;
  fila.querySelector('[data-campo="orden"]')?.addEventListener('input',()=>sincronizarFilaEditorCatalogo(fila));
  fila.querySelector('[data-campo="orden"]')?.addEventListener('change',()=>sincronizarFilaEditorCatalogo(fila));
  fila.querySelector('[data-campo="cat"]')?.addEventListener('change',()=>sincronizarFilaEditorCatalogo(fila));
  fila.querySelector('[data-aom-quitar-item]')?.addEventListener('click',()=>{
    const modal=fila.closest('#iasynOrdenMedicaEditorModal');
    if((modal?.querySelectorAll('[data-aom-editor-item]').length||0)<=1){ alert('La orden formal debe conservar al menos un ítem.'); return; }
    fila.remove();
  });
  sincronizarFilaEditorCatalogo(fila);
}

function agregarFilaEditorFormal(modal){
  const lista=modal?.querySelector('#aomEditorLista'); if(!lista) return;
  const tmp=document.createElement('div'); tmp.innerHTML=renderItemEditorFormal({orden:'',cat:'OTROS',obs:''},lista.querySelectorAll('[data-aom-editor-item]').length);
  const fila=tmp.firstElementChild; if(!fila) return; lista.appendChild(fila); conectarFilaEditorFormal(fila); fila.querySelector('[data-campo="orden"]')?.focus();
}

function editarFormal(id){
  const reg=state.ordenesEmitidas.find(x=>txt(x.id_orden)===txt(id)); if(!reg) return;
  const ctx=contexto();
  if(txt(reg.id_atencion)!==txt(ctx.id)){ aviso('La orden solicitada no pertenece a la atención seleccionada.','err'); return; }
  if(ctx.bloqueada){ aviso('La atención está anulada, cancelada o archivada. No se permite editar la orden.','err'); return; }
  if(estadoOrdenEsAnulada(reg)||estadoOrdenEsReemplazada(reg)){ aviso('Esta versión es histórica y no puede editarse.','warn'); return; }
  cerrarEditorFormal(); state.editandoId=txt(reg.id_orden);
  const data=datosDocumentoEmitido(reg); const items=itemsUnicos(data.detalle_json.items||[]); const catalogo=catalogoOrdenesFormal();
  const modal=document.createElement('div'); modal.id='iasynOrdenMedicaEditorModal'; modal.className='aom-modal';
  modal.innerHTML=`<div class="aom-modal-panel" role="dialog" aria-modal="true" aria-labelledby="aomEditorTitulo">
    <div class="aom-modal-head"><div><div id="aomEditorTitulo" class="aom-modal-title">Editar orden médica emitida</div><div class="aom-meta">${esc(data.id_orden)} · v${esc(data.version)}. La corrección crea una nueva versión y conserva la anterior.</div></div><button type="button" class="aom-modal-close" data-aom-cerrar-editor="1">×</button></div>
    <datalist id="aomCatalogoOrdenes">${catalogo.map(x=>`<option value="${esc(x.orden)}">${esc(x.cat)}</option>`).join('')}</datalist>
    <div class="aom-editor-toolbar"><span><strong>Editor formal premium.</strong> Mismo catálogo maestro del Plan, sin modificar el Plan.</span><button type="button" class="aom-btn aom-editor-add" data-aom-agregar-item="1"><i class="bi bi-plus-circle"></i> Agregar ítem</button></div>
    <div class="aom-editor-list" id="aomEditorLista">${items.map(renderItemEditorFormal).join('')}</div>
    <div class="aom-modal-actions"><button type="button" class="aom-btn" data-aom-cancelar-editor="1">Cancelar</button><button type="button" class="aom-primary" data-aom-guardar-editor="1"><i class="bi bi-shield-check"></i> Guardar corrección</button></div>
  </div>`;
  document.body.appendChild(modal);
  modal.querySelectorAll('[data-aom-editor-item]').forEach(conectarFilaEditorFormal);
  modal.querySelector('[data-aom-agregar-item]')?.addEventListener('click',()=>agregarFilaEditorFormal(modal));
  modal.querySelector('[data-aom-cerrar-editor]')?.addEventListener('click',cerrarEditorFormal);
  modal.querySelector('[data-aom-cancelar-editor]')?.addEventListener('click',cerrarEditorFormal);
  modal.addEventListener('click',e=>{if(e.target===modal) cerrarEditorFormal();});
  modal.querySelector('[data-aom-guardar-editor]')?.addEventListener('click',async()=>{
    const filas=Array.from(modal.querySelectorAll('[data-aom-editor-item]'));
    const invalida=filas.find(f=>norm(f.querySelector('[data-campo="cat"]')?.value)==='otros'&&!txt(f.querySelector('[data-campo="cat-libre"]')?.value));
    if(invalida){ alert('Cuando seleccione OTROS debe escribir el tipo de orden médica.'); invalida.querySelector('[data-campo="cat-libre"]')?.focus(); return; }
    const itemsNuevos=recogerItemsEditorFormal(modal); if(!itemsNuevos.length){alert('La orden formal debe contener al menos un ítem.');return;}
    const ctxAhora=contexto(); if(txt(ctxAhora.id)!==txt(reg.id_atencion)){alert('La atención seleccionada cambió. No se guardó la corrección.');return;}
    const justificacion=await solicitarJustificacionGlobal({excepcional:false}); if(!justificacion) return;
    if(!(await (window.iasynSiNo||window.confirm)('Se creará una nueva versión de esta orden y la versión anterior quedará como reemplazada. ¿Continuar?'))) return;
    const dataCorreccion=datosCorreccionDesdeDocumento(reg,itemsNuevos,justificacion); const guardarBtn=modal.querySelector('[data-aom-guardar-editor]'); if(guardarBtn) guardarBtn.disabled=true;
    try{ const r=await post('editarOrdenMedica',dataCorreccion); if(!respuestaOk(r)) throw Error(txt(r?.error||r?.mensaje||r?.message)||'No se pudo editar la orden.'); cerrarEditorFormal(); await cargar(); aviso('Corrección guardada. Se creó una nueva versión y se conservó la anterior.','ok');
      try{ if(txt(window.getIdAtencionActiva?.())===txt(reg.id_atencion)) document.dispatchEvent(new CustomEvent('aurosanax:orden-medica-guardada',{detail:{id_atencion:txt(reg.id_atencion),contexto_epoch:window.getContextoAtencionEpoch?.(),confirmado:true,correccion:true}})); }catch(_e){} /* IASYN2 VOZ V1.3: aviso de corrección, tras respuesta OK */ }
    catch(e){ if(guardarBtn) guardarBtn.disabled=false; aviso('No se pudo guardar la corrección: '+(e.message||e),'err'); }
  });
}

function vistaPreviaPorId(id){
  const reg=state.ordenesEmitidas.find(x=>txt(x.id_orden)===txt(id));
  if(!reg) return;

  const ctx=contexto();
  if(txt(reg.id_atencion)!==txt(ctx.id)){
    aviso('La orden solicitada no pertenece a la atención seleccionada.','err');
    return;
  }

  imprimirDocumento(datosDocumentoEmitido(reg),false);
}

/*
  Compatibilidad antirregresiva:
  - Se conservan los nombres históricos.
  - abrir() ahora SOLO muestra vista previa y nunca modifica Plan.
  - guardarCorreccion() ya no usa el Plan; abre el editor formal controlado.
*/
function abrir(id){
  return vistaPreviaPorId(id);
}

function guardarCorreccion(){
  if(!state.editandoId){
    aviso('Seleccione una orden emitida y use Editar para iniciar una corrección.','warn');
    return;
  }
  return editarFormal(state.editandoId);
}

async function anular(id){
  const reg=state.ordenesEmitidas.find(x=>txt(x.id_orden)===txt(id));
  if(!reg) return;

  const ctx=contexto();
  if(txt(reg.id_atencion)!==txt(ctx.id)){
    aviso('La orden no pertenece a la atención seleccionada.','err');
    return;
  }
  if(ctx.bloqueada){
    aviso('La atención está anulada, cancelada o archivada. No se permite modificar la orden.','err');
    return;
  }
  if(estadoOrdenEsAnulada(reg)||estadoOrdenEsReemplazada(reg)) return;

  const justificacion=await solicitarJustificacionGlobal({excepcional:false});
  if(!justificacion) return;
  const motivo=justificacionTexto(justificacion);

  if(!(await (window.iasynSiNo||window.confirm)(`La orden ${id} no se borrará físicamente. Quedará ANULADA y conservará su trazabilidad. ¿Continuar?`))) return;

  const detalle=parse(reg.detalle_json);
  const detalleActualizado=Object.assign({},detalle,{
    auditoria_anulacion:{
      motivo,
      tipo_justificativo:txt(justificacion.motivo_correccion_tipo),
      detalle_justificativo:txt(justificacion.motivo_correccion_detalle),
      id_orden:txt(reg.id_orden),
      version:Number(reg.version||1)||1,
      fecha_visual_ecuador:new Date().toLocaleString('es-EC',{timeZone:'America/Guayaquil',hour12:false})
    }
  });

  try{
    const r=await post('anularOrdenMedica',{
      id_orden:id,
      id_atencion:ctx.id,
      motivo_anulacion:motivo,
      motivo_correccion_tipo:txt(justificacion.motivo_correccion_tipo),
      motivo_correccion_detalle:txt(justificacion.motivo_correccion_detalle),
      correccion_excepcional:txt(justificacion.correccion_excepcional)||'NO',
      detalle_json:detalleActualizado
    });
    if(!respuestaOk(r)) throw Error(txt(r?.error||r?.mensaje||r?.message)||'No se pudo anular.');
    if(state.editandoId===id) state.editandoId='';
    await cargar();
    aviso('Orden anulada. El registro histórico y la justificación se conservaron.','ok');
  }catch(e){
    aviso('No se pudo anular la orden: '+(e.message||e),'err');
  }
}

function imprimirPorId(id){
  const reg=state.ordenesEmitidas.find(x=>txt(x.id_orden)===txt(id));
  if(!reg) return;
  imprimirDocumento(datosDocumentoEmitido(reg),true);
}


 function iconoInstitucional(tipo){
   const trazos={
     ubicacion:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
     correo:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
     telefono:'<path d="M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.5 3a2 2 0 0 1-.6 1.7L7.1 10a16 16 0 0 0 6.9 6.9l1.6-1.9a2 2 0 0 1 1.7-.6l3 .5a2 2 0 0 1 1.7 2Z"/>',
     web:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/>'
   };
   return '<svg class="aom-contact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(trazos[tipo]||'')+'</svg>';
 }
 function filaContactoInstitucional(tipo,valor){
   return txt(valor)?'<div class="aom-contact-row">'+iconoInstitucional(tipo)+'<span>'+esc(valor)+'</span></div>':'';
 }

function docHTMLBase06(data){
  const d=data.detalle_json||{};
  // Documento emitido: preservar la instantánea institucional original.
  // No sustituir datos históricos con cambios posteriores de Configuración del Centro.
  const centro=Object.assign({},normalizarConfig(configGlobal()),state.configuracion||{},d.centro||{});
  const medico=d.medico||{}; const items=itemsUnicos(d.items||[]);
  const ciudad=txt(centro.ciudad||state.configuracion?.ciudad); const color=txt(centro.colorPrincipal)||'#8b1e5a'; const logo=logoPermitidoOrden()?txt(centro.logo):'';
  const ubicacion=[centro.direccion,centro.ciudad,centro.provincia,centro.pais].map(txt).filter(Boolean).join(' · ');
  const contactoInstitucional=filaContactoInstitucional('ubicacion',ubicacion)+filaContactoInstitucional('correo',centro.email)+filaContactoInstitucional('telefono',centro.telefono)+filaContactoInstitucional('web',centro.web);
  const registros=[medico.registro_msp?`Registro MSP/ACESS: ${medico.registro_msp}`:'',medico.registro_senescyt?`Registro SENESCYT: ${medico.registro_senescyt}`:''].filter(Boolean);
  const logoSeguro=/^https?:\/\//i.test(logo)||/^data:image\/(?:png|jpeg|jpg|gif|webp|svg\+xml);base64,/i.test(logo);
  const logoHtml=logoSeguro?`<div class="aom-logo-wrap"><img class="aom-logo" src="${esc(logo)}" alt=""></div>`:'';
  return `<article class="aom-paper" style="--aom-color:${esc(color)}">
    <header class="aom-doc-head${logoSeguro?'':' no-logo'}">${logoHtml}<div><div class="aom-doc-brand">${esc(centro.nombre||'Centro médico')}</div>${(medico.especialidad||centro.subtitulo)?`<div class="aom-doc-sub">${esc(medico.especialidad||centro.subtitulo)}</div>`:''}</div><div class="aom-doc-date">${ciudad ? esc(ciudad) + ', ' : ''}${esc(fechaVisual(data.fecha_emision||d.fecha_emision))}</div></header>
    <div class="aom-doc-title">ORDEN MÉDICA</div>
    <section class="aom-doc-grid"><div><span class="aom-doc-label">Paciente:</span> ${esc(data.nombre_paciente||d.paciente?.nombre||'—')}</div><div><span class="aom-doc-label">Identificación:</span> ${esc(data.numero_documento||d.paciente?.numero_documento||'—')}</div><div><span class="aom-doc-label">Historia clínica:</span> ${esc(data.id_historia||d.historia?.numero_historia||d.historia?.id_historia||'—')}</div><div><span class="aom-doc-label">Consulta:</span> #${esc(data.numero_consulta||d.numero_consulta||'—')}</div><div><span class="aom-doc-label">ID orden:</span> ${esc(data.id_orden||'—')}</div><div><span class="aom-doc-label">Versión:</span> ${esc(data.version||1)}</div></section>
    ${bloqueDiagnosticosOrden(d.diagnosticos||[])}
    <table class="aom-doc-table"><thead><tr><th style="width:40px">#</th><th>Examen / procedimiento</th><th style="width:34mm">Categoría</th><th>Observación</th></tr></thead><tbody>${items.map((o,i)=>`<tr><td>${i+1}</td><td><strong>${esc(o.orden)}</strong>${o.codigo_cie10?`<br><small>CIE-10: ${esc(cie10VisualOrden(o.codigo_cie10))}${o.diagnostico?` · ${esc(o.diagnostico)}`:''}</small>`:''}</td><td>${esc(o.cat||'OTROS')}</td><td>${esc(o.obs||'')}</td></tr>`).join('')}</tbody></table>
    ${txt(d.observaciones_generales)?`<div style="margin-top:15px;font-size:11.5px"><strong>Observaciones:</strong><br>${esc(d.observaciones_generales)}</div>`:''}
    <section class="aom-doc-bottom"><div class="aom-doc-center-contact">${contactoInstitucional}${centro.razon_social?`<div class="aom-contact-legal">${esc(centro.razon_social)}${centro.ruc?' · RUC '+esc(centro.ruc):''}</div>`:''}</div><div class="aom-doc-sign"><div class="aom-doc-line"></div><strong>${esc(data.nombre_medico||medico.nombre||'Profesional tratante')}</strong>${(data.especialidad||medico.especialidad)?`<br><span>${esc(data.especialidad||medico.especialidad)}</span>`:''}${registros.map(x=>`<br><span>${esc(x)}</span>`).join('')}${medico.email?`<br><span>${esc(medico.email)}</span>`:''}<br><span>Firma y sello</span></div></section>
  </article>`;
}

/* Páginas explícitas para vista previa, impresión y HTML estático de firma.
 * Reservar espacio para firma; la última página siempre contiene órdenes si las hay.
 * El tamaño de cada fila se estima conservadoramente por longitud y se valida en Chromium.
 */
function docHTML(data){
  const d=data.detalle_json||{};
  const items=itemsUnicos(d.items||[]);
  const base=docHTMLBase06(data);
  if(!items.length) return base;
  const doc=new DOMParser().parseFromString(base,'text/html');
  const paper=doc.querySelector('.aom-paper');
  const table=paper.querySelector('.aom-doc-table');
  const rows=Array.from(table.querySelectorAll('tbody tr'));
  const bottom=paper.querySelector('.aom-doc-bottom');
  const head=paper.querySelector('.aom-doc-head');
  const title=paper.querySelector('.aom-doc-title');
  const grid=paper.querySelector('.aom-doc-grid');
  const dx=paper.querySelector('.aom-diagnosticos');
  const obs=table.nextElementSibling&&table.nextElementSibling!==bottom?table.nextElementSibling:null;
  const estimated=items.map(o=>{
    const longest=Math.max((o.orden||'').length,0);
    const lines=Math.max(1,Math.ceil(longest/42),Math.ceil((o.obs||'').length/23));
    return Math.max(10,7+lines*4.6+(o.codigo_cie10?4:0));
  });
  // 267mm printable height: first-page heading ~65-90mm, footer ~35mm.
  const dxExtra=(d.diagnosticos||[]).length*5;
  const firstBudget=Math.max(82,162-dxExtra);
  const laterBudget=217;
  const finalReserve=51;
  const chunks=[];let cur=[],used=0,budget=firstBudget;
  for(let i=0;i<items.length;i++){
    const h=estimated[i];
    if(cur.length&&used+h>budget){chunks.push(cur);cur=[];used=0;budget=laterBudget;}
    cur.push(i);used+=h;
  }
  if(cur.length)chunks.push(cur);
  // Ensure footer fits on last page, moving rows to another page as needed.
  function sum(ids){return ids.reduce((a,i)=>a+estimated[i],0);}
  while(chunks.length){
    const last=chunks[chunks.length-1];
    const cap=(chunks.length===1?firstBudget:laterBudget)-finalReserve;
    if(sum(last)<=cap||last.length===1) break;
    if(chunks.length===1){
      const moving=[];
      while(last.length>1&&sum(last)>cap) moving.unshift(last.pop());
      chunks.push(moving);
    }else{
      const moving=[];
      while(last.length>1&&sum(last)>cap) moving.unshift(last.pop());
      if(!moving.length)break;
      chunks.push(moving);
    }
  }
  /* IASYN 2.29.0: reparto por MEDIDA REAL (adaptado de AUROSANAX 1.4.x). Las hojas se
     arman en una ventana oculta y se mide cuánto ocupa cada fila; así la firma no
     se corta ni queda una hoja con una sola fila suelta. Si algo falla, se usa
     el reparto por estimación de siempre (el que está arriba). */
  let medidos=null;
  try{
    medidos=chunksMedidosOrden({head,title,grid,dx,table,rows,obs,bottom,paper,total:items.length});
  }catch(e){
    console.warn('IASYN Órdenes: medición real no disponible; se usa el reparto estimado.',e);
    medidos=null;
  }
  const chunksUsar=medidos||chunks;
  return chunksUsar.map((indices,p)=>{
    const last=p===chunksUsar.length-1;
    const continuation=p>0;
    const hdr=continuation?`<div class="aom-page-continued">ORDEN MÉDICA · Continuación · Página ${p+1} de ${chunksUsar.length}</div>`:
      head.outerHTML+title.outerHTML+grid.outerHTML+(dx?dx.outerHTML:'');
    const tbl=`<table class="aom-doc-table">${table.querySelector('thead').outerHTML}<tbody>${indices.map(i=>rows[i].outerHTML).join('')}</tbody></table>`;
    return `<article class="aom-paper aom-page" style="${paper.getAttribute('style')||''}">${hdr}${tbl}${last&&obs?obs.outerHTML:''}${last?bottom.outerHTML:''}</article>`;
  }).join('');
}

/* IASYN 2.29.0 · Reparto de hojas con medidas reales.
   Devuelve una lista de hojas (cada una, la lista de posiciones de fila) o null
   si no se puede medir con seguridad. No toca datos ni guarda nada. */
function chunksMedidosOrden(p){
  const total=p.total;
  if(!total||typeof document==='undefined'||!document.body) return null;
  let marco=null;
  try{
    marco=document.createElement('iframe');
    marco.setAttribute('aria-hidden','true');
    marco.style.cssText='position:fixed;left:-10000px;top:0;width:210mm;height:297mm;visibility:hidden;pointer-events:none;border:0';
    document.body.appendChild(marco);
    const d=marco.contentDocument;
    if(!d) return null;
    d.open();
    d.write('<!doctype html><html><head><meta charset="utf-8"><style>'+estilosImpresion()+
      '.aom-paper{height:auto!important;min-height:0!important;max-height:none!important;overflow:visible!important;margin:0!important}'+
      '</style></head><body></body></html>');
    d.close();
    const regla=d.createElement('div');
    regla.style.cssText='height:100mm;width:1mm;position:absolute;visibility:hidden';
    d.body.appendChild(regla);
    const pxmm=(regla.getBoundingClientRect().height||377.95)/100;
    regla.remove();
    const limite=265*pxmm-1;
    const estiloPapel=p.paper.getAttribute('style')||'';
    function alturaHoja(idx,primera,ultima,numero,de){
      const art=d.createElement('article');
      art.className='aom-paper aom-page';
      art.setAttribute('style',estiloPapel);
      let html='';
      if(primera){
        html+=p.head.outerHTML+p.title.outerHTML+p.grid.outerHTML+(p.dx?p.dx.outerHTML:'');
      }else{
        html+='<div class="aom-page-continued">ORDEN MÉDICA · Continuación · Página '+numero+' de '+de+'</div>';
      }
      html+='<table class="aom-doc-table">'+p.table.querySelector('thead').outerHTML+'<tbody>'+idx.map(i=>p.rows[i].outerHTML).join('')+'</tbody></table>';
      if(ultima){
        html+=(p.obs?p.obs.outerHTML:'')+p.bottom.outerHTML;
      }
      art.innerHTML=html;
      d.body.appendChild(art);
      const alto=art.getBoundingClientRect().height;
      art.remove();
      return alto;
    }
    const chunks=[[]];
    for(let i=0;i<total;i++){
      const actual=chunks[chunks.length-1];
      const prueba=actual.concat(i);
      const esPrimera=chunks.length===1;
      if(actual.length && alturaHoja(prueba,esPrimera,false,chunks.length,9)>limite){
        chunks.push([i]);
      }else{
        actual.push(i);
      }
    }
    // La última hoja debe llevar también observaciones y firma.
    let vueltas=0;
    while(vueltas++<total+2){
      const k=chunks.length-1;
      const ult=chunks[k];
      if(alturaHoja(ult,k===0,true,k+1,k+1)<=limite) break;
      if(ult.length<=1) return null;          // no cabe ni una fila con firma: se usa el reparto anterior
      chunks.push([ult.pop()]);                // la fila sobrante pasa a una hoja nueva
    }
    // La última hoja nunca queda con una sola fila suelta si la anterior puede cederle una.
    vueltas=0;
    while(chunks.length>1&&vueltas++<total+2){
      const k=chunks.length-1;
      const ult=chunks[k], ant=chunks[k-1];
      if(ult.length>=2||ant.length<2) break;
      const candidata=[ant[ant.length-1]].concat(ult);
      if(alturaHoja(candidata,false,true,k+1,k+1)>limite) break;
      ant.pop(); chunks[k]=candidata;
    }
    // Comprobaciones: cada fila una sola vez y en orden; ninguna hoja vacía.
    const plano=[].concat(...chunks);
    if(plano.length!==total||plano.some((v,i)=>v!==i)) return null;
    if(chunks.some(c=>!c.length)) return null;
    return chunks;
  }finally{
    if(marco) marco.remove();
  }
}

function estilosImpresion(){
  /* HTML autocontenido y estático: sin scripts, fuentes externas ni CSS de la interfaz ERP. */
  return `
  @page{size:A4 portrait;margin:12mm 15mm}
  *{box-sizing:border-box}
  html,body{margin:0;padding:0;background:#fff;font-family:Arial,Helvetica,sans-serif;color:#111827}
  .aom-paper{width:180mm;height:265mm;min-height:265mm;max-height:265mm;margin:0;padding:0 0 8mm;position:relative;display:flex;flex-direction:column;overflow:hidden;background:#fff;color:#111827;font-family:Arial,Helvetica,sans-serif}
  .aom-doc-head{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;border-bottom:2.5px solid #8b1e5a;padding-bottom:10px;margin-bottom:18px;break-inside:avoid}
  .aom-doc-head.no-logo{grid-template-columns:minmax(0,1fr) auto}
  .aom-logo-wrap{width:60px;height:60px;display:block;overflow:hidden}
  .aom-logo{max-width:60px;max-height:60px;object-fit:contain}
  .aom-doc-brand{font-size:19px;font-weight:900;color:#8b1e5a;overflow-wrap:anywhere}
  .aom-doc-sub{font-size:10.5px;color:#4b5563;margin-top:4px}
  .aom-doc-date{text-align:right;font-size:11px;font-weight:700}
  .aom-doc-title{text-align:center;font-size:19px;font-weight:900;letter-spacing:.04em;margin:13px 0 18px}
  .aom-doc-grid{display:grid;grid-template-columns:1fr 1fr;gap:7px 20px;font-size:12px;margin-bottom:18px;break-inside:avoid}
  .aom-doc-label{color:#6b7280;font-weight:700}
  .aom-diagnosticos{margin:7px 0 12px;padding:7px 9px;border:1px solid #ead7e2;border-radius:7px;font-size:9.5px;line-height:1.4;break-inside:avoid}
  .aom-diagnosticos-title{font-size:9.5px;font-weight:800;color:#8b1e5a;margin-bottom:4px}
  .aom-diagnosticos ol{margin:0;padding-left:17px}
  .aom-diagnosticos li{font-size:9.5px;line-height:1.4;margin:2px 0}
  .aom-doc-table{width:100%;border-collapse:collapse;font-size:11.5px;margin-top:9px}
  .aom-doc-table th,.aom-doc-table td{border:1px solid #d1d5db;padding:7px 8px;vertical-align:top;overflow-wrap:anywhere}
  .aom-doc-table th{background:#f8fafc;text-align:left}
  .aom-doc-table thead{display:table-header-group}
  .aom-doc-table tr{break-inside:avoid;page-break-inside:avoid}
  .aom-page-continued{font-size:12px;font-weight:800;color:#8b1e5a;border-bottom:2px solid #8b1e5a;padding:8px 0 10px;margin-bottom:12px}
  .aom-doc-bottom{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:15mm;align-items:end;margin-top:auto;padding-top:18mm;break-inside:avoid;page-break-inside:avoid}
  .aom-doc-center-contact{font-size:10.2px;color:#475569;line-height:1.55;overflow-wrap:anywhere}
  .aom-doc-center-contact>div{margin-top:3px}
  .aom-doc-sign{text-align:center;font-size:11.2px;line-height:1.3;break-inside:avoid}
  .aom-doc-line{border-top:1px solid #111827;margin:0 0 6px}
  .aom-doc-sign strong{font-size:12.2px}
     .aom-contact-row{display:flex;align-items:flex-start;gap:7px;margin:4px 0;min-width:0}.aom-contact-row span{min-width:0;overflow-wrap:anywhere}.aom-contact-icon{display:block;flex:0 0 13px;width:13px;height:13px;color:var(--aom-color,#8b1e5a);margin-top:1px}.aom-contact-legal{margin-top:6px;font-size:9px}
  .aom-print-toolbar{position:sticky;top:0;z-index:10;display:flex;justify-content:center;gap:8px;padding:10px;background:#fff;border-bottom:1px solid #e5e7eb}
  .aom-print-toolbar button{border:0;border-radius:10px;padding:9px 13px;font-weight:700;cursor:pointer}
  .aom-print-toolbar .primary{background:#8b1e5a;color:#fff}
  .aom-print-toolbar .secondary{background:#f3f4f6;color:#111827}
  .aom-view{padding:18px;overflow:auto;background:#eef2f7;min-height:calc(100vh - 60px)}
  .aom-stage{margin:0 auto;width:210mm;min-height:297mm;background:#fff;padding:12mm 15mm;box-shadow:0 6px 24px #0002}
  .aom-stage .aom-paper{width:180mm;min-height:265mm;margin-bottom:12mm}
  @media print{
    html,body{background:#fff!important;overflow:visible!important}
    .aom-print-toolbar{display:none!important}
    .aom-view{padding:0!important;overflow:visible!important;background:#fff!important}
    .aom-stage{zoom:1!important;transform:none!important;width:auto!important;min-height:0!important;height:auto!important;margin:0!important;padding:0!important;box-shadow:none!important}
    .aom-paper{height:265mm!important;min-height:265mm!important;max-height:265mm!important;width:180mm!important;padding:0 0 8mm!important;display:flex!important;flex-direction:column!important;break-after:page;page-break-after:always}
    .aom-paper:last-child{break-after:auto;page-break-after:auto}
    .aom-doc-bottom{margin-top:auto!important;break-inside:avoid!important}
  }`;
}

/* Firma IASYN: solo HTML estático, sin scripts ni atributos de eventos. */
/* IASYN 2.4.0 VELOCIDAD: logo institucional para firma pedido una vez y reutilizado
   10 minutos (misma respuesta). Si cambia el logo configurado, se vuelve a pedir. */
let logoFirmaOrdenCache=null;
function logoFirmaOrdenCacheado(){
  const clave=txt(state.configuracion?.logo);
  if(logoFirmaOrdenCache && logoFirmaOrdenCache.clave===clave && Date.now()-logoFirmaOrdenCache.en<600000) return logoFirmaOrdenCache.promesa;
  const promesa=postFirmaOrden('obtenerLogoInstitucionalFirma',{});
  logoFirmaOrdenCache={en:Date.now(),clave,promesa};
  promesa.then(r=>{ if(!r||!r.disponible) logoFirmaOrdenCache=null; },()=>{ logoFirmaOrdenCache=null; });
  return promesa;
}
async function resolverLogoFirmaOrden(data){
  if(!logoPermitidoOrden()) return '';
  const cfg=data?.detalle_json?.centro||{};
  const fuente=txt(cfg.logo||state.configuracion?.logo);
  if(/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,/i.test(fuente)) return fuente;
  try{
    const r=await logoFirmaOrdenCacheado();
    const imagen=txt(r?.data_url);
    if(r?.disponible && /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,/i.test(imagen)) return imagen;
  }catch(e){console.warn('IASYN Órdenes: logo no incrustado',e);}
  if(fuente) throw Error('No se pudo incrustar el logotipo institucional para firma. Verifique Configuración del Centro.');
  return '';
}

async function htmlFirmaOrden(data){
  const logo=await resolverLogoFirmaOrden(data);
  const detalle=Object.assign({},data.detalle_json||{});
  detalle.centro=Object.assign({},detalle.centro||{}, {logo});
  const copia=Object.assign({},data,{detalle_json:detalle});
  const cuerpo=docHTML(copia).replace(/\son[a-z]+=(?:"[^"]*"|'[^']*')/gi,'');
  return '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Orden médica</title><style>'+estilosImpresion()+'</style></head><body>'+cuerpo+'</body></html>';
}

function imprimirDocumento(data,autoPrint=false){
  if(!data) return;
  const w=window.open('','_blank');
  if(!w){alert('El navegador bloqueó la ventana de impresión.');return;}
  // Apertura inmediata: no esperar al backend para mostrar el visor.
  const html=`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Orden Médica</title><style>${estilosImpresion()}</style></head><body>
    <div class="aom-print-toolbar"><button class="primary" onclick="window.print()">Imprimir / Guardar PDF</button><button class="secondary" onclick="window.close()">Cerrar</button></div>
    <div class="aom-view" id="aomView"><div class="aom-stage" id="aomStage">${docHTML(data)}</div></div>
    <script>(function(){function fit(){var v=document.getElementById('aomView'),s=document.getElementById('aomStage');if(!v||!s)return;var natural=s.offsetWidth||794;var available=Math.max(1,v.clientWidth-2);var scale=Math.min(1,available/natural);s.style.zoom=String(scale);s.style.transform='none';s.style.height='auto';}window.addEventListener('load',fit);window.addEventListener('resize',fit);setTimeout(fit,50);})();<\/script>
  </body></html>`;
  w.document.open();w.document.write(html);w.document.close();
  // El PDF firmado ya obtiene el logo como data URL del backend. Reutilizar
  // esa misma fuente solo en el visor, sin modificar htmlFirmaOrden ni su motor.
  const cargarLogo=async()=>{
    try{
      const logo=await resolverLogoFirmaOrden(data);
      if(!logo||w.closed) return;
      const doc=w.document;
      const header=doc.querySelector('.aom-doc-head');
      if(!header) return;
      let wrap=header.querySelector('.aom-logo-wrap');
      if(!wrap){
        wrap=doc.createElement('div');wrap.className='aom-logo-wrap';
        wrap.appendChild(doc.createElement('img'));
        header.insertBefore(wrap,header.firstChild);
      }
      const img=wrap.querySelector('img');
      img.className='aom-logo';img.alt='Logotipo institucional';img.src=logo;
      header.classList.remove('no-logo');
    }catch(e){console.warn('IASYN Órdenes: no se pudo cargar el logo del visor',e);}
  };
  const logoListo=cargarLogo();
  if(autoPrint){
    w.addEventListener('load',()=>{
      void Promise.race([logoListo,new Promise(resolve=>setTimeout(resolve,1800))])
        .then(()=>{if(!w.closed) w.print();});
    },{once:true});
  }
}

async function cargar(){
  const ctx=contexto();
  state.contexto=ctx;
  state.idAtencion=ctx.id;
  void cargarDiagnosticosOrden(ctx.id);
  state.editandoId='';

  if(!state.montado) montar();
  if(!ctx.id){
    state.ordenesEmitidas=[];
    state.firmasPorDocumento={};
    state.cargaFallida=true;
    render();
    return [];
  }

  const token=++state.token;
  try{
    // IASYN 2.29.0: las tres lecturas salen a la vez (antes en fila).
    const [,r]=await Promise.all([
      cargarAuxiliares(ctx,token),
      get('listarOrdenesMedicasPorAtencion',{id_atencion:ctx.id})
    ]);
    if(token!==state.token) return [];
    if(!Array.isArray(r)&&!Array.isArray(r?.registros)&&!Array.isArray(r?.data)) throw Error('Respuesta del historial inválida o incompleta.');
    state.ordenesEmitidas=arr(r).filter(x=>txt(x.id_atencion)===ctx.id);
    state.cargaFallida=false;
    await sincronizarFirmasOrdenes(ctx.id,token);
    const activas=ordenesActivasFormales();
    if(activas.length>1){
      render();
      aviso(`ALERTA: existen ${activas.length} órdenes formales activas en esta atención. Se bloqueó una nueva emisión para proteger la trazabilidad.`,'err');
      return state.ordenesEmitidas;
    }
  }catch(e){
    if(token!==state.token) return [];
    state.ordenesEmitidas=[];
    state.cargaFallida=true;
    render();
    aviso('El módulo está listo, pero el backend de órdenes médicas aún no respondió: '+(e.message||e),'warn');
    return [];
  }
  render();
  return state.ordenesEmitidas;
}

function refrescarEstadoLocal(){
  if(!state.montado) montar();
  render();
}

function instalarEventos(){
  if(window.__iasynOrdenesMedicasEventos) return;
  window.__iasynOrdenesMedicasEventos=true;

  window.addEventListener('aurosanax:plan-cargado',()=>{
    state.editandoId='';
    cargar();
  });
  window.addEventListener('aurosanax:atencion-seleccionada',cargar);
  window.addEventListener('aurosanax:atencion-cambiada',cargar);
  window.addEventListener('aurosanax:consulta-seleccionada',cargar);

  document.addEventListener('click',e=>{
    // Las casillas y botones de Órdenes viven dentro de Plan: no destruir
    // sus nodos mediante render() durante el mismo clic del usuario.
    if(e.target?.closest?.('#iasynOrdenMedicaFormalApp')) return;
    if(e.target?.closest?.('#hc_plan')){
      queueMicrotask(refrescarEstadoLocal);
    }
  });
}

async function inicializar(){
  montar();
  instalarEventos();
  await cargar();
  return true;
}

/* Firma de órdenes: ruta independiente de la validación exclusiva de RECETA.
 * Candidato sujeto a verificación del contrato Apps Script ORDEN_MEDICA.
 * Nunca se informa éxito sin confirmación remota FIRMADO.
 */
async function postFirmaOrden(accion,data){
  const r=await post(accion,data);
  if(!r||r.success===false||r.ok===false) throw Error(txt(r?.message||r?.error)||'El servidor rechazó '+accion+'.');
  return r;
}
function firmaOrdenExacta(doc,id,version){
  const origen=txt(doc?.id_documento_origen||doc?.id_orden||doc?.id_orden_medica);
  const tipo=txt(doc?.tipo_documento).toUpperCase();
  const estado=txt(doc?.estado_firma||doc?.estado).toUpperCase();
  let detalle={};
  try{detalle=JSON.parse(txt(doc?.detalle_json)||'{}');}catch(_e){}
  const v=Number(doc?.version_documento||detalle.version_documento||doc?.version||0);
  return tipo==='ORDEN_MEDICA' && origen===txt(id) && estado==='FIRMADO' && v===Number(version);
}
async function consultarFirmaOrden(reg){
  const id=txt(reg.id_orden);
  const version=datosDocumentoEmitido(reg).version;
  const r=await postFirmaOrden('consultarDocumentosFirmados',{
    tipo_documento:'ORDEN_MEDICA',id_documento_origen:id,id_orden:id,
    id_atencion:txt(reg.id_atencion),version_documento:version
  });
  const docs=Array.isArray(r.documentos)?r.documentos:[];
  return docs.find(x=>firmaOrdenExacta(x,id,version))||null;
}
async function esperarArchivoFirmadoOrden(reg,proceso){
  const atencionEsperada=txt(reg.id_atencion);
  for(let intento=0;intento<5;intento++){
    if(proceso?.cancelado || proceso?.cancelacionSolicitada) return null;
    if(txt(contexto().id)!==atencionEsperada || txt(state.idAtencion)!==atencionEsperada){
      throw Error('Cambió la atención durante la confirmación de la firma.');
    }
    try{
      const confirmada=await consultarFirmaOrden(reg);
      if(confirmada) return confirmada;
    }catch(error){
      if(intento===4) throw error;
    }
    if(intento<4) await new Promise(resolve=>setTimeout(resolve,400));
  }
  return null;
}
/* IASYN 2.5.0: una sola consulta por atención (antes, una por orden y en fila).
   Mismo criterio exacto (firmaOrdenExacta: tipo, id, versión y FIRMADO) y el
   servidor devuelve las filas de la más nueva a la más vieja, igual que antes.
   Si la consulta única falla, se usa el recorrido de siempre. */
async function consultarFirmasOrdenesPorAtencion(regs){
  const porAtencion=new Map();
  for(const reg of regs){
    const idA=txt(reg.id_atencion);
    if(!idA) return null;
    if(!porAtencion.has(idA)) porAtencion.set(idA,[]);
    porAtencion.get(idA).push(reg);
  }
  const nuevas={};
  const respuestas=await Promise.all([...porAtencion.keys()].map(idA=>
    postFirmaOrden('consultarDocumentosFirmados',{tipo_documento:'ORDEN_MEDICA',id_atencion:idA})
  ));
  [...porAtencion.values()].forEach((lista,i)=>{
    const docs=Array.isArray(respuestas[i]?.documentos)?respuestas[i].documentos:[];
    for(const reg of lista){
      const id=txt(reg.id_orden);
      const firmada=docs.find(x=>firmaOrdenExacta(x,id,datosDocumentoEmitido(reg).version));
      if(firmada) nuevas[id]=firmada;
    }
  });
  return nuevas;
}
async function sincronizarFirmasOrdenes(idAtencion,tokenCarga){
  const t=++state.firmaConsultaToken;
  if(state.ordenesEmitidas.length){
    try{
      const inicio=Date.now();
      const rapidas=await consultarFirmasOrdenesPorAtencion(state.ordenesEmitidas);
      if(rapidas){
        try{console.info('[IASYN2 tiempos]',{lectura:'firmas de órdenes',ordenes:state.ordenesEmitidas.length,ms:Date.now()-inicio});}catch(_e){}
        if(tokenCarga===state.token&&t===state.firmaConsultaToken&&txt(idAtencion)===txt(state.idAtencion)){
          state.firmasPorDocumento=rapidas;
        }
        return;
      }
    }catch(e){
      console.warn('IASYN Órdenes: consulta única no disponible; se consulta orden por orden.',e);
    }
  }
  if(tokenCarga!==state.token||t!==state.firmaConsultaToken) return;
  const nuevas={};
  for(const reg of state.ordenesEmitidas){
    if(tokenCarga!==state.token||t!==state.firmaConsultaToken) return;
    try{
      const firmada=await consultarFirmaOrden(reg);
      if(firmada) nuevas[txt(reg.id_orden)]=firmada;
    }catch(e){
      // No inventar estado FIRMADO ante fallo de red/servidor.
      console.warn('IASYN Órdenes: no se pudo consultar la firma.',e);
    }
  }
  if(tokenCarga===state.token&&t===state.firmaConsultaToken&&txt(idAtencion)===txt(state.idAtencion)){
    state.firmasPorDocumento=nuevas;
  }
}
/* La cancelación afecta exclusivamente la solicitud de firma, nunca la orden médica. */
async function cancelarFirmaOrden(id){
  id=txt(id);
  const proceso=state.firmaProcesos.get(id);
  const reg=state.ordenesEmitidas.find(x=>txt(x.id_orden)===id);
  if(!proceso||!reg||proceso.cancelando) return;
  if(txt(contexto().id)!==txt(proceso.id_atencion)||txt(reg.id_atencion)!==txt(proceso.id_atencion)){
    return aviso('Cambió la atención: no se cancelará una firma de otra atención.','err');
  }
  if(!(await (window.iasynSiNo||window.confirm)('¿Cancelar únicamente la solicitud de firma electrónica? La orden médica NO será anulada.'))) return;
  proceso.cancelando=true;
  proceso.cancelacionSolicitada=true;
  render();
  try{
    // La creación puede estar en tránsito. Esperar a disponer de un ID persistido.
    if(!proceso.id_solicitud){
      aviso('Cancelación solicitada. Esperando el identificador del servidor…','warn');
      return;
    }
    await ejecutarCancelacionFirmaOrden(id,proceso);
  }catch(e){
    proceso.cancelando=false;
    proceso.cancelacionSolicitada=false;
    aviso('No se pudo cancelar la firma: '+txt(e?.message||e),'err');
    render();
  }
}

async function ejecutarCancelacionFirmaOrden(id,proceso){
  if(!proceso.id_solicitud) throw Error('La solicitud aún no tiene identificador remoto.');
  const reg=state.ordenesEmitidas.find(x=>txt(x.id_orden)===id);
  if(!reg||txt(reg.id_atencion)!==txt(proceso.id_atencion)) throw Error('La identidad de la orden cambió.');
  const version=datosDocumentoEmitido(reg).version;
  const r=await postFirmaOrden('firmarDocumento',{
    operacion_frontend:'CANCELAR',
    id_solicitud:proceso.id_solicitud,
    id_atencion:proceso.id_atencion,
    tipo_documento:'ORDEN_MEDICA',
    id_documento_origen:id,
    id_orden:id,
    id_orden_medica:id,
    version_documento:version
  });
  if(txt(r.estado_firma||r.estado).toUpperCase()!=='CANCELADA'){
    throw Error('El servidor no confirmó el estado CANCELADA.');
  }
  proceso.cancelado=true;
  aviso('Solicitud de firma cancelada. La orden médica permanece intacta.','ok');
}

async function solicitarFirmaOrden(id){
  id=txt(id);
  if(state.firmaProcesos.has(id)) return aviso('Ya existe una solicitud de firma en curso.','warn');
  let proceso=null;
  try{
    /* IASYN 2.4.0 VELOCIDAD (igual que Recomendaciones 2.3.1): el vínculo con el motor
       de esta computadora, la consulta «¿ya está firmada?» y la preparación del
       documento arrancan A LA VEZ. Mismos controles y mismo orden de decisión. */
    try{
      const v3=window.iasynFirmaLocalV3;
      if(v3 && typeof v3.precalentar==='function') v3.precalentar();
    }catch(_e){}
    const regPrevio=state.ordenesEmitidas.find(x=>txt(x.id_orden)===id);
    const consultaPrevia=regPrevio ? consultarFirmaOrden(regPrevio).then(r=>({r}),e=>({e})) : null;
    aviso('Preparando la firma de la orden…');
    const solicitud=await prepararSolicitudFirmaOrden(id);
    if(state.firmasPorDocumento[id]) return verOrdenFirmada(id);
    const reg=state.ordenesEmitidas.find(x=>txt(x.id_orden)===id);
    let existente;
    if(consultaPrevia && reg===regPrevio){
      const q=await consultaPrevia;
      if(q.e) throw q.e;
      existente=q.r;
    }else{
      existente=await consultarFirmaOrden(reg);
    }
    if(existente){
      state.firmasPorDocumento[id]=existente;
      render();
      return aviso('Esta versión ya está firmada. Use Ver firmado.','ok');
    }
    if(!(await (window.iasynSiNo||window.confirm)('¿Firmar electrónicamente esta versión de la orden médica?'))){ aviso(''); return; }
    proceso={id_atencion:solicitud.id_atencion,id_solicitud:'',cancelado:false,cancelando:false,cancelacionSolicitada:false};
    state.firmaProcesos.set(id,proceso);
    render();
    const r=await postFirmaOrden('firmarDocumento',solicitud);
    if(txt(r.estado_firma).toUpperCase()==='FIRMADO'){
      const firmada=await esperarArchivoFirmadoOrden(reg,proceso);
      if(!firmada) throw Error('El servidor indicó FIRMADO, pero no se confirmó el documento archivado.');
      state.firmasPorDocumento[id]=firmada;
      render(); // Actualiza botones al confirmar el PDF archivado.
      aviso('Orden médica firmada y archivada.','ok');
      return;
    }
    proceso.id_solicitud=txt(r.id_solicitud);
    if(!proceso.id_solicitud) throw Error('El servidor no devolvió id_solicitud.');
    if(proceso.cancelacionSolicitada){
      await ejecutarCancelacionFirmaOrden(id,proceso);
      return;
    }
    render();
    aviso('Firmando… elija Automática o Manual en la ventana del motor.');
    let avisoTomada=false;   /* IASYN 2.4.0: el aviso de «motor abierto» sale una sola vez */
    const inicio=Date.now();
    while(Date.now()-inicio<35*60*1000){
      if(proceso.cancelado) return;
      if(proceso.cancelacionSolicitada){
        // Si la cancelación está en curso, no consultar ni iniciar otra firma.
        await new Promise(resolve=>setTimeout(resolve,400));
        continue;
      }
      await new Promise(resolve=>setTimeout(resolve,1000));
      if(proceso.cancelado||proceso.cancelacionSolicitada) continue;
      const estado=await postFirmaOrden('obtenerEstadoFirmaElectronica',{id_solicitud:proceso.id_solicitud});
      if(proceso.cancelado||proceso.cancelacionSolicitada) continue;
      const valor=txt(estado.estado_firma||estado.estado).toUpperCase();
      if(valor==='FIRMADO'){
        const firmada=await esperarArchivoFirmadoOrden(reg,proceso);
        if(!firmada) throw Error('La firma fue reportada, pero aún no se pudo confirmar su archivo para esta versión.');
        state.firmasPorDocumento[id]=firmada;
        render(); // Actualizacion visual sin recargar la pagina.
        aviso('Orden médica firmada electrónicamente y archivada.','ok');
        try{ window.dispatchEvent(new CustomEvent('aurosanax:iasyn-firma-documento-confirmada',{detail:{tipo_documento:'ORDEN_MEDICA',id_atencion:txt(proceso.id_atencion),id_solicitud:txt(proceso.id_solicitud)}})); }catch(_e){} /* IASYN2 VOZ FIRMA V1.5: solo aviso de voz */
        return;
      }
      if(valor==='CANCELADA'){
        proceso.cancelado=true;
        aviso('La solicitud de firma fue cancelada. La orden médica permanece intacta.','ok');
        return;
      }
      if(['ERROR','EXPIRADA'].includes(valor)) throw Error(txt(estado.error)||'La firma terminó en estado '+valor+'.');
      if(valor==='TOMADA' && !avisoTomada){ avisoTomada=true; aviso('El motor abrió la orden. Siga los pasos en su ventana.'); }
    }
    throw Error('La firma sigue pendiente. Consulte nuevamente el estado antes de intentar otra firma.');
  }catch(e){
    aviso('No se completó la firma: '+txt(e?.message||e),'err');
  }finally{
    // Evita que un proceso antiguo borre el estado de uno nuevo.
    if(proceso&&state.firmaProcesos.get(id)===proceso) state.firmaProcesos.delete(id);
    render();
  }
}
async function verOrdenFirmada(id){
  const reg=state.ordenesEmitidas.find(x=>txt(x.id_orden)===txt(id));
  if(!reg||txt(reg.id_atencion)!==txt(contexto().id)) return aviso('Orden no válida para la atención actual.','err');
  const ventana=window.open('','_blank');
  try{
    const r=await postFirmaOrden('obtenerDocumentoFirmado',{
      tipo_documento:'ORDEN_MEDICA',id_documento_origen:txt(id),id_orden:txt(id),
      id_atencion:txt(reg.id_atencion),version_documento:datosDocumentoEmitido(reg).version
    });
    if(!txt(r.pdf_firmado_base64)) throw Error('No se recibió el PDF firmado.');
    const bin=atob(r.pdf_firmado_base64);
    const bytes=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
    const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
    if(ventana) ventana.location.href=url; else window.open(url,'_blank');
    setTimeout(()=>URL.revokeObjectURL(url),120000);
  }catch(e){
    if(ventana) ventana.close();
    aviso('No se pudo abrir el PDF firmado: '+txt(e?.message||e),'err');
  }
}

async function prepararSolicitudFirmaOrden(id){
  if(state.cargaFallida) throw Error('No se ha verificado el historial remoto de órdenes.');
  const ctx=contexto();
  if(!ctx.id || ctx.bloqueada) throw Error('No hay una atención válida para firmar.');
  const reg=state.ordenesEmitidas.find(x=>txt(x.id_orden)===txt(id));
  if(!reg) throw Error('La orden no existe en el historial cargado.');
  if(txt(reg.id_atencion)!==ctx.id) throw Error('La orden pertenece a otra atención.');
  if(estadoOrdenEsAnulada(reg)||estadoOrdenEsReemplazada(reg)) throw Error('No se puede firmar una versión anulada o reemplazada.');
  const d=datosDocumentoEmitido(reg);
  if(!d.id_orden||!d.id_paciente||!d.id_historia||!d.id_medico||!Number.isSafeInteger(d.version)||d.version<1){
    throw Error('La orden no tiene identidad clínica y versión completas.');
  }
  if(ctx.idPaciente&&ctx.idPaciente!==d.id_paciente) throw Error('La identidad del paciente no coincide con la atención.');
  if(ctx.idHistoria&&ctx.idHistoria!==d.id_historia) throw Error('La historia clínica no coincide con la atención.');
  if(ctx.idMedico&&ctx.idMedico!==d.id_medico) throw Error('El médico no coincide con la atención.');
  if(!itemsUnicos(d.detalle_json.items||[]).length) throw Error('La orden no contiene indicaciones.');
  const html=await htmlFirmaOrden(d);
  return Object.freeze({
    tipo_documento:'ORDEN_MEDICA',
    id_documento_origen:d.id_orden,
    id_orden:d.id_orden,
    id_orden_medica:d.id_orden,
    id_receta:'',
    id_atencion:d.id_atencion,
    id_paciente:d.id_paciente,
    nombre_paciente:d.nombre_paciente,
    id_historia:d.id_historia,
    id_medico:d.id_medico,
    nombre_medico:d.nombre_medico,
    numero_consulta:d.numero_consulta,
    nombre_archivo:`ORDEN_MEDICA_${d.numero_consulta||'CONSULTA'}_${d.id_orden}_V${d.version}.pdf`,
    version_documento:d.version,
    firmas_requeridas:1,
    html_documento:html
  });
}

window.IASYN_ORDENES_MEDICAS={
  version:VERSION,
  jsonVersion:JSON_VERSION,
  firmaElectronicaHabilitada:true,
  firmar:solicitarFirmaOrden,
  cancelarFirma:cancelarFirmaOrden,
  verFirmado:verOrdenFirmada,
  prepararSolicitudFirma:prepararSolicitudFirmaOrden,
  estado:state,
  inicializar,
  cargar,
    refrescar:refrescarEstadoLocal,
    cargarDiagnosticos:()=>cargarDiagnosticosOrden(contexto().id),
    obtenerDiagnosticos:()=>state.diagnosticosVerificados&&state.diagnosticosAtencion===txt(contexto().id)?diagnosticosElegidosOrden(state.diagnosticos):[],
  obtenerContexto:contexto,
  obtenerItemsPlan:()=>itemsPlanActual(),
  obtenerDatosEmision:()=>datosDocumentoDesdePlan(state.diagnosticosVerificados&&state.diagnosticosAtencion===txt(contexto().id)?diagnosticosElegidosOrden(state.diagnosticos):[]),
  construirDocumento:docHTML,
  imprimir:data=>imprimirDocumento(data||datosDocumentoDesdePlan(state.diagnosticosVerificados&&state.diagnosticosAtencion===txt(contexto().id)?diagnosticosElegidosOrden(state.diagnosticos):[]),false)
};

if(document.readyState==='loading'){
  document.addEventListener('DOMContentLoaded',()=>inicializar().catch(()=>{}),{once:true});
}else{
  inicializar().catch(()=>{});
}

})();
