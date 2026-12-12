/* ============================================================================
   IASYN CLINICAL ERP
   Archivo de reemplazo propuesto: informe_historico.js
   Entrega externa: TXT completo para revisión manual
   Versión propuesta: 2.5.3-CABECERA-LOGO-SCROLLBAR-ANTIRREGRESIVO
   Fecha: 2026-08-31
   Baseline leído en GitHub (SOLO LECTURA):
   informe_historico.js v2.3.0-RENDIMIENTO-LECTURA-CONTROLADA-ANTIRREGRESIVO
   SHA: f8229f1d30d3247743bd0528e44d48d32efe87e5
   ---------------------------------------------------------------------------
   OBJETIVO QUIRÚRGICO
   - Corregir exclusivamente lectura, asociación, validación y presentación del
     Informe Clínico Histórico.
   - NO modificar ningún guardado clínico propietario.
   - NO modificar Apps Script, Google Sheets, Atenciones, Anamnesis, Examen,
     Obstetricia, Ginecología, Diagnóstico, Plan, Recetas ni documentos.
   - Mantener el contrato público histórico:
       window.auroInformeHistorico.abrir()
       window.auroInformeHistorico.imprimir()
       window.auroInformeHistorico.cerrar()
       window.auroInformeHistorico.diagnostico()
   - Se agrega de forma aditiva:
       window.auroInformeHistorico.actualizar()

   IASYN 2.4.0 (01/12/2026) · INFORME EN 1 SOLO PEDIDO
   - Antes de leer, se piden TODAS las lecturas del informe juntas
     (iasynLoteLecturas, SCRIB 24). Es un pedido de SOLO LECTURA: por dentro
     el servidor llama a las mismas lecturas GET de siempre y devuelve la misma
     respuesta. Cada lector toma su respuesta de ahí; lo que falte se lee por
     separado como antes. Sin SCRIB 24 el informe funciona igual que antes.

   PRINCIPIOS GOLD STANDARD / ANTIRREGRESIÓN
   1. SOLO LECTURA: exclusivamente GET. Nunca POST/PUT/PATCH/DELETE.
   2. BACKEND PERSISTENTE COMO AUTORIDAD. RAM solo como respaldo marcado.
   3. UNA ATENCIÓN, UN CONTEXTO; UN PACIENTE, UNA IDENTIDAD.
   4. id_atencion es frontera de datos por consulta.
   5. No se cambia la atención activa, no se navega y no se disparan autosaves.
   6. Un dato vacío, placeholder o estado interno NO se convierte en dato clínico.
   7. Un módulo sin contenido clínico real NO se imprime ni reserva espacio.
   8. No se infiere pertenencia por fecha.
   9. Fallo de una fuente clínica != fuente vacía.
  10. Si una fuente clínica crítica no pudo verificarse, la vista previa puede
      mostrarse como INCOMPLETA, pero el PDF definitivo queda bloqueado.
  11. Vista previa y PDF usan el MISMO HTML documental validado.
  12. El informe ordena y presenta; NO corrige ni reescribe el registro clínico.
  13. VISOR PREMIUM: zoom y ajuste al ancho afectan SOLO la vista previa.
      El HTML documental y la impresión/PDF A4 permanecen sin modificación.
  14. DOCUMENTO CLÍNICO PROFESIONAL: dato ausente = espacio ausente. La
      maquetación documental se redistribuye sin fabricar información ni dejar
      tarjetas/celdas vacías. Los textos clínicos extensos aprovechan el ancho.

   OPTIMIZACIÓN QUIRÚRGICA V2.3 — SOLO MOTOR PRIVADO DE LECTURA
   - Mantiene exactamente los mismos endpoints GET y el mismo filtrado clínico.
   - No modifica Apps Script, Sheets, módulos propietarios ni estado global ERP.
   - Limita únicamente las solicitudes iniciadas por este Informe Histórico.
   - Inicia el detalle por atención apenas está disponible listarAtenciones,
     sin esperar innecesariamente las demás fuentes maestras/globales.
   - Añade métricas privadas de rendimiento para diagnóstico; no persisten datos.
   - No introduce caché clínica persistente ni cambia la frescura de las lecturas.

   DEPURACIÓN DOCUMENTAL QUIRÚRGICA V2.4 — SOLO PRESENTACIÓN / VALIDACIÓN
   - El Informe Histórico deja de exigir un "profesional responsable de emisión"
     fijo en Configuración; cada atención conserva su profesional real.
   - Los contadores técnicos de pertenencia permanecen en diagnóstico interno,
     pero dejan de mostrarse como alertas clínicas al usuario.
   - Las atenciones vacías no se imprimen y se resumen de forma clínica, no técnica.
   - Estética se presenta una sola vez por registro con contenido real; se elimina
     la segunda representación duplicada en la sección evolutiva.
   - Los registros sin id_atencion se muestran agrupados como "Otros registros
     clínicos del paciente" sin atribuirlos artificialmente a una consulta.
   - No se implementan cambios de permisos en esta fase; seguridad queda intacta.

   CORRECCIÓN QUIRÚRGICA V2.5.1 — SOBRE BASELINE VISUAL BUENO
   - Conserva estructura visual/documental V2.4 como base.
   - PA sistólica/diastólica se desglosa solo en presentación cuando el valor
     persistido tiene formato inequívoco sistólica/diastólica.
   - Fechas y horas mixtas se normalizan solo para lectura/orden.
   - Se conservan todos los GET y el límite de 8 solicitudes simultáneas.
   - Se mejora legibilidad de subtítulos y barra del visor sin tocar PDF.

   CORRECCIÓN QUIRÚRGICA V2.5.2 — SOLO VISOR RESPONSIVE MÓVIL
   - Conserva íntegro el documento clínico, escritorio, impresión y PDF.
   - En pantallas de hasta 760 px permite que "Ajustar ancho" reduzca la hoja
     por debajo del antiguo límite visual de 75%, hasta el ancho real del móvil.
   - En escritorio el zoom mínimo continúa siendo 75%; no cambia su conducta.
   - No modifica lecturas GET, asociaciones, validación, contenido ni backend.

   CORRECCIÓN QUIRÚRGICA V2.5.3 — CABECERA / LOGO / SCROLLBAR
   - El logo institucional falla de forma limpia si la imagen no está disponible.
   - La barra del visor es más visible en escritorio y compacta en móvil.
   - SOLO presentación; no modifica impresión/PDF, backend ni persistencia.
============================================================================ */
(function(){
  'use strict';

  if(window.auroInformeHistorico?.version){
    console.warn('IASYN INFORME HISTÓRICO: el módulo ya estaba cargado.');
    return;
  }

  const VERSION = '2.25.7-SIN-LECTURA-DOBLE';
  const MODULO = 'IASYN INFORME HISTÓRICO';

  /*
    IASYN - AISLAMIENTO / COMPATIBILIDAD INTERNA TEMPORAL
    -----------------------------------------------------
    Este módulo es SOLO LECTURA: realiza exclusivamente GET y no contiene
    URLs directas de Apps Script, Google Drive, Google Sheets ni AUROSANAX.

    API_URL sigue siendo la autoridad del index de IASYN. Los prefijos
    históricos AUROSANAX_ANT_* se conservan porque identifican serializaciones
    clínicas ya persistidas y no representan una conexión activa externa.
    AUROSANAX_SEGURIDAD permanece únicamente como fallback temporal de
    compatibilidad mientras la migración coordinada de Seguridad finaliza.
  */
  const MAX_GET_CONCURRENCIA = 8;

  const INVALIDOS_BASE = new Set([
    '', '-', '—', 'undefined', 'null', '[object object]',
    'no registrado', 'no registrada', 'sin registrar',
    'no registrado en esta atencion', 'no registrada en esta atencion',
    'sin información', 'sin informacion', 'sin información registrada',
    'sin informacion registrada', 'sin dato', 'sin datos', 'no valorado',
    'no disponible', 'n/a', 'na', 'seleccione', 'seleccione...',
    'seleccionar', 'elegir indicacion rapida...', 'pendiente', '[]', '{}'
  ]);

  const INVALIDOS_OBSTETRICIA = new Set([
    ...INVALIDOS_BASE,
    '0', '0.0', '00', 'no clasificado', 'no clasificada',
    'no aplica', 'ninguno', 'ninguna', 'sin clasificar'
  ]);

  const state = {
    token: 0,
    cargando: false,
    idPaciente: '',
    datos: null,
    htmlDocumento: '',
    validacion: null,
    fuentes: {},
    advertencias: [],
    errores: [],
    excluidos: {
      sinPertenencia: 0,
      sinAtencion: 0,
      atencionesSinContenido: 0
    },
    /*
      V2.3: diagnóstico de rendimiento SOLO EN RAM PRIVADA DEL INFORME.
      No participa en el modelo clínico, no se persiste y no modifica otros módulos.
    */
    rendimiento: {
      inicio_ms: 0,
      fin_ms: 0,
      total_ms: 0,
      solicitudes: 0,
      pico_concurrencia: 0,
      endpoints: {}
    },
    /* Solo presentación. No participa en lectura, validación ni PDF. */
    visor: {
      zoom: 1.25,
      ajusteAncho: false
    }
  };

  /* ========================================================================
     UTILIDADES BÁSICAS
  ======================================================================== */
  const txt = v => String(v === null || v === undefined ? '' : v).trim();

  function norm(v){
    return txt(v)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g,'')
      .toLowerCase()
      .replace(/\s+/g,' ')
      .trim();
  }

  function esc(v){
    return String(v ?? '')
      .replace(/&/g,'&amp;')
      .replace(/</g,'&lt;')
      .replace(/>/g,'&gt;')
      .replace(/"/g,'&quot;')
      .replace(/'/g,'&#039;');
  }

  function arr(v){
    if(Array.isArray(v)) return v;
    if(!v || typeof v !== 'object') return [];
    const candidatos = [v.data, v.datos, v.registros, v.resultado, v.result, v.items, v.lista];
    return candidatos.find(Array.isArray) || [];
  }

  function obj(v){
    if(!v) return null;
    if(Array.isArray(v)) return v[0] || null;
    if(typeof v !== 'object') return null;
    if(v.data && !Array.isArray(v.data) && typeof v.data === 'object') return v.data;
    if(v.datos && !Array.isArray(v.datos) && typeof v.datos === 'object') return v.datos;
    if(v.registro && typeof v.registro === 'object') return v.registro;
    if(v.resultado && !Array.isArray(v.resultado) && typeof v.resultado === 'object') return v.resultado;
    return v;
  }

  function parseJSON(v, fallback=null){
    if(v && typeof v === 'object') return v;
    const raw = txt(v);
    if(!raw) return fallback;

    const candidatos = [raw];
    const idxObj = raw.indexOf('{');
    const idxArr = raw.indexOf('[');
    const idx = [idxObj, idxArr].filter(x=>x>=0).sort((a,b)=>a-b)[0];
    if(Number.isInteger(idx) && idx > 0) candidatos.push(raw.slice(idx));

    for(const c of candidatos){
      try{ return JSON.parse(c); }catch(_e){}
    }
    return fallback;
  }

  function esClaveTecnica(k){
    const n = norm(k).replace(/\s+/g,'_');
    if(!n) return true;
    if(/^id($|_)/.test(n)) return true;
    if(/(^|_)(creado|actualizado|modificado|eliminado)(_en|_por)?$/.test(n)) return true;
    if(/^(creado_en|actualizado_en|creado_por|actualizado_por|modulo_version|version|timestamp)$/.test(n)) return true;
    if(/^(estado_registro|estado_examen|estado_documento|estado_historia)$/.test(n)) return true;
    if(/^_/.test(n)) return true;
    if(/cabecera_contexto|valor_confirmado|interno|tecnico|debug/.test(n)) return true;
    return false;
  }

  function esPlaceholder(v, opciones={}){
    if(v === null || v === undefined) return true;
    if(typeof v === 'boolean') return v === false;
    if(typeof v === 'number'){
      if(!Number.isFinite(v)) return true;
      return opciones.ceroVacio === true && v === 0;
    }
    if(typeof v === 'object') return false;

    const n = norm(v);
    if(!n) return true;
    const invalidos = opciones.obstetricia ? INVALIDOS_OBSTETRICIA : INVALIDOS_BASE;
    if(invalidos.has(n)) return true;
    if(opciones.ceroVacio === true && /^0(?:[.,]0+)?$/.test(n)) return true;
    if(/^(cargando|seleccione primero|sin consulta activa|sin atencion activa)/.test(n)) return true;
    return false;
  }

  function valorClinico(v, opciones={}){
    if(esPlaceholder(v,opciones)) return false;
    if(typeof v === 'boolean') return v === true;
    if(typeof v === 'number') return Number.isFinite(v) && !(opciones.ceroVacio === true && v === 0);
    if(Array.isArray(v)) return v.some(x=>valorClinico(x,opciones));
    if(v && typeof v === 'object'){
      return Object.entries(v).some(([k,x])=>!esClaveTecnica(k) && valorClinico(x,opciones));
    }
    return true;
  }

  function primer(){
    for(const v of arguments){
      if(valorClinico(v)) return v;
    }
    return '';
  }

  function nombreCompleto(o){
    o = o || {};
    return txt(
      o.nombre_completo || o.nombre_paciente || o.paciente_nombre || o.nombre ||
      [o.nombres || o.nombre1, o.apellidos || [o.apellido_paterno,o.apellido_materno].filter(Boolean).join(' ')]
        .filter(Boolean).join(' ')
    ).replace(/\s+/g,' ').trim();
  }

  function humanizar(k){
    const original = txt(k)
      .replace(/^(id|question|name):/i,'')
      .replace(/^hc/i,'')
      .replace(/^auroDyn_/i,'')
      .replace(/^ginSint/i,'')
      .replace(/^obsSint/i,'');

    const mapa = {
      fum:'FUM', fur:'FUM', fpp:'FPP', fcf:'FCF', imc:'IMC', cie10:'CIE-10',
      pa:'Presión arterial', fc:'Frecuencia cardíaca', fr:'Frecuencia respiratoria', spo2:'Saturación',
      presion_arterial:'Presión arterial', frecuencia_cardiaca:'Frecuencia cardíaca',
      frecuencia_respiratoria:'Frecuencia respiratoria', saturacion:'Saturación',
      temperatura:'Temperatura', peso_kg:'Peso', talla_cm:'Talla',
      edad_gestacional_semanas:'Edad gestacional (semanas)',
      edad_gestacional_dias:'Edad gestacional (días)',
      frecuencia_cardiaca_fetal:'Frecuencia cardíaca fetal',
      altura_uterina:'Altura uterina', riesgo_obstetrico:'Riesgo obstétrico',
      movimientos_fetales:'Movimientos fetales', actividad_uterina:'Actividad uterina',
      estado_membranas:'Estado de membranas', hallazgos_relevantes:'Hallazgos relevantes',
      tipo_embarazo:'Tipo de embarazo', numero_fetos:'Número de fetos',
      situacion_fetal:'Situación fetal', presentacion_fetal:'Presentación fetal', posicion_fetal:'Posición fetal',
      motivo_consulta:'Motivo de consulta', enfermedad_actual:'Enfermedad actual',
      plan_tratamiento:'Plan terapéutico', indicaciones_paciente:'Indicaciones',
      proximo_control:'Próximo control', observaciones:'Observaciones',
      medicamento:'Medicamento', presentacion:'Presentación', via:'Vía', cantidad:'Cantidad',
      frecuencia:'Frecuencia', duracion:'Duración', indicaciones:'Indicaciones',
      dolor_pelvico:'Dolor pélvico', sangrado:'Sangrado', leucorrea:'Leucorrea', prurito:'Prurito',
      disuria:'Disuria', dispareunia:'Dispareunia', amenorrea:'Amenorrea', dismenorrea:'Dismenorrea',
      masa:'Sensación de masa', sequedad:'Sequedad vaginal', incontinencia:'Incontinencia',
      menopausia:'Síntomas menopáusicos', perdida_liquido:'Pérdida de líquido',
      contracciones:'Contracciones', cefalea:'Cefalea', fosfenos:'Fosfenos', tinnitus:'Tinnitus',
      epigastralgia:'Epigastralgia', otros:'Otros síntomas', descripcion:'Descripción'
    };

    const clave = norm(original).replace(/\s+/g,'_');
    if(mapa[clave]) return mapa[clave];

    return original
      .replace(/([a-záéíóúñ])([A-ZÁÉÍÓÚÑ])/g,'$1 $2')
      .replace(/[_-]+/g,' ')
      .replace(/\s+/g,' ')
      .trim()
      .replace(/\b\w/g,m=>m.toUpperCase()) || 'Dato clínico';
  }

  function fechaISO(v){
    /* 2.25.0 · fecha guardada sin hora (medianoche UTC): se toma tal cual, sin restar la zona horaria
       (antes 28/09/2026 salía 27/09/2026). */
    if(v instanceof Date && Number.isFinite(v.getTime()) && v.getUTCHours()===0 && v.getUTCMinutes()===0 && v.getUTCSeconds()===0){
      return `${v.getUTCFullYear()}-${String(v.getUTCMonth()+1).padStart(2,'0')}-${String(v.getUTCDate()).padStart(2,'0')}`;
    }
    if(v instanceof Date && Number.isFinite(v.getTime())){
      const y = v.getFullYear();
      const m = String(v.getMonth()+1).padStart(2,'0');
      const d = String(v.getDate()).padStart(2,'0');
      return `${y}-${m}-${d}`;
    }

    if(typeof v === 'number' && Number.isFinite(v) && v >= 1 && v < 100000){
      const ms = Math.round((v - 25569) * 86400000);
      const d = new Date(ms);
      if(Number.isFinite(d.getTime())){
        return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}-${String(d.getUTCDate()).padStart(2,'0')}`;
      }
    }

    const raw = txt(v);
    if(!raw) return '';
    let m = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if(m) return `${m[1]}-${m[2]}-${m[3]}`;
    m = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if(m) return `${m[3]}-${String(m[2]).padStart(2,'0')}-${String(m[1]).padStart(2,'0')}`;
    return '';
  }

  function fechaVista(v){
    const iso = fechaISO(v);
    if(!iso) return valorClinico(v) ? txt(v) : '';
    const [y,m,d] = iso.split('-');
    return `${d}/${m}/${y}`;
  }

  function horaVista(v){
    /* 2.25.0 · hora guardada como «1899-12-30T13:49Z» (celda de solo hora): se toma HH:MM en UTC
       (antes salía 08:35 por el huso horario antiguo de 1899). */
    if(v instanceof Date && Number.isFinite(v.getTime())){
      const u = v.getUTCFullYear() <= 1900;
      const hh = u ? v.getUTCHours() : v.getHours(), mi = u ? v.getUTCMinutes() : v.getMinutes();
      return `${String(hh).padStart(2,'0')}:${String(mi).padStart(2,'0')}`;
    }
    if(typeof v === 'string' && /^1899-12-3[01]T\d{2}:\d{2}/.test(v.trim())) return v.trim().slice(11,16);
    if(typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1){
      const minutos = Math.round(v * 24 * 60) % (24 * 60);
      return `${String(Math.floor(minutos/60)).padStart(2,'0')}:${String(minutos%60).padStart(2,'0')}`;
    }
    const raw = txt(v);
    if(!raw) return '';
    const m = raw.match(/(?:T|\s|^)(\d{1,2}):(\d{2})(?::\d{2})?/);
    return m ? `${String(m[1]).padStart(2,'0')}:${m[2]}` : raw;
  }

  function timestampClinico(fechaValor, horaValor=''){
    const f = fechaISO(fechaValor);
    if(!f) return 0;

    let h = horaVista(horaValor);
    if(!h){
      const raw = txt(fechaValor);
      const m = raw.match(/(?:T|\s)(\d{1,2}):(\d{2})(?::(\d{2}))?/);
      h = m ? `${String(m[1]).padStart(2,'0')}:${m[2]}:${String(m[3] || '00').padStart(2,'0')}` : '00:00:00';
    }

    const hm = txt(h).match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
    const hora = hm ? Number(hm[1]) : 0;
    const minuto = hm ? Number(hm[2]) : 0;
    const segundo = hm ? Number(hm[3] || 0) : 0;
    const [y,m,d] = f.split('-').map(Number);
    const n = Date.UTC(y,m-1,d,hora,minuto,segundo);
    return Number.isFinite(n) ? n : 0;
  }

  function timestampRegistro(r){
    if(!r || typeof r !== 'object') return 0;
    return timestampClinico(r.actualizado_en) || timestampClinico(r.creado_en) || 0;
  }

  function timestampAtencion(a){
    return timestampClinico(
      a?.fecha_atencion || a?.fecha_consulta || a?.fecha || a?.creado_en,
      a?.hora_atencion || a?.hora_consulta || a?.hora || ''
    );
  }

  function esAtencionClinicaValida(a){
    const e = norm(a?.estado_atencion || a?.estado || a?.estado_consulta);
    return !/(anulad|cancelad|archivad|eliminad)/.test(e);
  }

  function idPacienteSeleccionado(){
    const select = document.getElementById('hcPacienteSelect');
    const idSelect = txt(select?.value);
    if(idSelect) return idSelect;

    try{
      const p = window.getPacienteActivo?.();
      const id = txt(p?.id_paciente || p?.id);
      if(id) return id;
    }catch(_e){}

    return txt(window.activePatientId || window.historiaActual?.id_paciente || window.currentHistoria?.id_paciente);
  }

  function apiUrl(){
    try{
      if(typeof API_URL !== 'undefined' && API_URL) return txt(API_URL);
    }catch(_e){}

    return txt(
      window.API_URL ||
      window.APP_SCRIPT_URL ||
      document.getElementById('appsScriptUrl')?.value ||
      window.IASYN_SEGURIDAD?.configuracion?.apiUrl ||
      window.IASYN_SEGURIDAD?.config?.apiUrl ||
      window.AUROSANAX_SEGURIDAD?.configuracion?.apiUrl ||
      window.AUROSANAX_SEGURIDAD?.config?.apiUrl
    );
  }

  function registrarFuente(clave, datos){
    state.fuentes[clave] = {
      ...(state.fuentes[clave] || {}),
      ...datos
    };
  }

  /* ========================================================================
     API: EXCLUSIVAMENTE GET
     V2.3 — COLA PRIVADA DE LECTURA CONTROLADA
     ------------------------------------------------------------------------
     Esta cola SOLO administra fetch() iniciados por informe_historico.js.
     No intercepta window.fetch, no modifica API_URL, no cambia endpoints,
     no toca eventos/estado de otros módulos y no persiste caché clínica.
  ======================================================================== */
  const colaGet = {
    activos: 0,
    espera: [],
    pico: 0
  };

  function relojMs(){
    try{
      if(typeof performance !== 'undefined' && typeof performance.now === 'function'){
        return performance.now();
      }
    }catch(_e){}
    return Date.now();
  }

  function reiniciarRendimiento(){
    state.rendimiento = {
      inicio_ms: relojMs(),
      fin_ms: 0,
      total_ms: 0,
      solicitudes: 0,
      pico_concurrencia: 0,
      endpoints: {}
    };
    colaGet.pico = colaGet.activos;
  }

  function registrarMetricaGet(accion, datos={}){
    const r = state.rendimiento || (state.rendimiento = {endpoints:{}});
    r.endpoints = r.endpoints || {};
    const clave = txt(accion) || 'GET';
    const item = r.endpoints[clave] || {
      solicitudes: 0,
      exitos: 0,
      errores: 0,
      total_ms: 0,
      red_ms: 0,
      cola_ms: 0,
      max_ms: 0
    };

    const total = Number(datos.total_ms || 0);
    const red = Number(datos.red_ms || 0);
    const cola = Number(datos.cola_ms || 0);

    item.solicitudes += 1;
    if(datos.ok === true) item.exitos += 1;
    else item.errores += 1;
    item.total_ms += total;
    item.red_ms += red;
    item.cola_ms += cola;
    item.max_ms = Math.max(item.max_ms, total);
    r.endpoints[clave] = item;
    r.solicitudes = Number(r.solicitudes || 0) + 1;
    r.pico_concurrencia = Math.max(Number(r.pico_concurrencia || 0), colaGet.pico);
  }

  function drenarColaGet(){
    while(colaGet.activos < MAX_GET_CONCURRENCIA && colaGet.espera.length){
      const item = colaGet.espera.shift();
      colaGet.activos += 1;
      colaGet.pico = Math.max(colaGet.pico, colaGet.activos);
      if(state.rendimiento){
        state.rendimiento.pico_concurrencia = Math.max(
          Number(state.rendimiento.pico_concurrencia || 0),
          colaGet.pico
        );
      }

      Promise.resolve()
        .then(item.tarea)
        .then(item.resolve,item.reject)
        .finally(()=>{
          colaGet.activos = Math.max(0,colaGet.activos-1);
          drenarColaGet();
        });
    }
  }

  function ejecutarGetControlado(tarea){
    return new Promise((resolve,reject)=>{
      colaGet.espera.push({tarea,resolve,reject});
      drenarColaGet();
    });
  }

  /* IASYN 2.4.0 · Respuestas del pedido único (Map clave → respuesta). */
  let loteInforme = null;
  const ACCIONES_POR_ATENCION_LOTE = [
    'buscarAnamnesisPorAtencion','buscarExamenFisicoPorAtencion','listarDiagnosticosPorAtencion',
    'buscarPlanPorAtencion','buscarRecomendacionPorAtencion','listarCertificadosPorAtencion','listarDocumentosPorAtencion',
    /* 2.6.0: para dibujar los documentos igual que la vista integral (todas las recomendaciones y las órdenes). */
    'listarRecomendacionesPorAtencion','listarOrdenesMedicasPorAtencion'
  ];
  /* 2.6.0: configuración del centro de esta generación (para el formato de las recomendaciones). */
  let configuracionInforme = null;
  /* 2.5.0: documentos firmados del paciente (SCRIB 25). null = no se sabe (no se marca nada). */
  let firmadosInforme = null;
  function selloFirma(tipo, id, version){
    if(!Array.isArray(firmadosInforme) || !txt(id)) return '';
    const T = txt(tipo).toUpperCase(), I = txt(id);
    const hallado = firmadosInforme.filter(x=>
      txt(x.tipo_documento).toUpperCase() === T &&
      [x.id_documento_origen,x.id_receta,x.id_certificado,x.id_recomendacion].map(txt).includes(I) &&
      (T !== 'ORDEN_MEDICA' || !version || !txt(x.version_documento) || txt(x.version_documento) === txt(version))
    ).pop();
    if(!hallado) return '<span class="aih-sello aih-sello-pend">Pendiente de firma</span>';
    const f = fechaVista(hallado.firmado_en || hallado.fecha_firma);
    return `<span class="aih-sello aih-sello-ok">Firmado electrónicamente ✓${f?` · ${esc(f)}`:''}</span>`;
  }
  async function prepararLoteInforme(idPaciente, soloAtencion){
    loteInforme = null;
    firmadosInforme = null;
    if(typeof window.iasynLeerEnLote !== 'function' || typeof window.iasynClaveLote !== 'function') return;
    const generales = [
      'listarPacientes','listarHistoriasClinicas','listarAtenciones','listarMedicosActivos','obtenerConfiguracion',
      'listarRecetas','listarObstetricia','listarGinecologia','listarEstetica','listarPreatenciones',
      'listarBioimpedancia','listarProcedimientos','listarConsentimientos','listarSeguimientos'
    ].map(accion=>({accion}));
    generales.push({accion:'iasynFirmadosPaciente',params:{id_paciente:txt(idPaciente)}});
    const inicio = relojMs();
    /* 2.28.2: el informe de UNA consulta pide solo esa atención (antes: todas las del paciente). */
    const idSolo = txt(soloAtencion);
    if(idSolo) ACCIONES_POR_ATENCION_LOTE.forEach(accion=>generales.push({accion, params:{id_atencion:idSolo}}));
    const mapa = await window.iasynLeerEnLote(generales, idSolo ? {} : {
      por_atencion:{id_paciente:txt(idPaciente),acciones:ACCIONES_POR_ATENCION_LOTE}
    });
    loteInforme = mapa && mapa.size ? mapa : null;
    try{
      const rf = loteInforme ? loteInforme.get(window.iasynClaveLote('iasynFirmadosPaciente',{id_paciente:txt(idPaciente)})) : null;
      firmadosInforme = rf && rf.success !== false && Array.isArray(rf.firmados) ? rf.firmados : null;
    }catch(_e){ firmadosInforme = null; }
    try{
      if(state.rendimiento) state.rendimiento.lote = {
        usado:!!loteInforme, respuestas:loteInforme ? loteInforme.size : 0, ms:Math.round(relojMs()-inicio)
      };
    }catch(_e){}
  }
  function respuestaDeLote(accion, params){
    if(!loteInforme || typeof window.iasynClaveLote !== 'function') return null;
    const clave = window.iasynClaveLote(accion, params || {});
    return loteInforme.has(clave) ? {payload:loteInforme.get(clave)} : null;
  }

  async function get(accion, params={}, opciones={}){
    const base = apiUrl();
    const clave = txt(opciones.clave || accion);
    const critica = opciones.critica === true;

    if(!base){
      const error = new Error('API_URL no está definida.');
      registrarFuente(clave,{accion,ok:false,critica,error:error.message});
      if(opciones.fatal) throw error;
      return opciones.defecto ?? null;
    }

    const q = new URLSearchParams({accion, _:String(Date.now())});
    Object.entries(params || {}).forEach(([k,v])=>{
      if(v !== undefined && v !== null && txt(v)) q.append(k, String(v));
    });

    const programadoEn = relojMs();
    let inicioRed = programadoEn;

    try{
      const delLote = respuestaDeLote(accion, params);
      const data = delLote ? (function(payload){
        /* Misma validación que la lectura por separado. */
        if(payload && typeof payload === 'object' && !Array.isArray(payload) && payload.success === false){
          throw new Error(txt(payload.message || payload.error || `Apps Script reportó error en ${accion}`));
        }
        return payload;
      })(delLote.payload) : await ejecutarGetControlado(async()=>{
        inicioRed = relojMs();
        const r = await fetch(base + '?' + q.toString(), {
          method:'GET',
          cache:'no-store',
          redirect:'follow'
        });
        if(!r.ok) throw new Error(`HTTP ${r.status} en ${accion}`);
        const payload = await r.json();
        if(payload && typeof payload === 'object' && !Array.isArray(payload) && payload.success === false){
          throw new Error(txt(payload.message || payload.error || `Apps Script reportó error en ${accion}`));
        }
        return payload;
      });

      const fin = relojMs();
      registrarMetricaGet(accion,{
        ok:true,
        cola_ms:Math.max(0,inicioRed-programadoEn),
        red_ms:Math.max(0,fin-inicioRed),
        total_ms:Math.max(0,fin-programadoEn)
      });
      registrarFuente(clave,{accion,ok:true,critica,error:'',respaldo_local:false});
      return data;
    }catch(error){
      const fin = relojMs();
      registrarMetricaGet(accion,{
        ok:false,
        cola_ms:Math.max(0,inicioRed-programadoEn),
        red_ms:Math.max(0,fin-inicioRed),
        total_ms:Math.max(0,fin-programadoEn)
      });
      registrarFuente(clave,{accion,ok:false,critica,error:error?.message || String(error),respaldo_local:false});
      state.advertencias.push(`${accion}: ${error?.message || error}`);
      if(opciones.fatal) throw error;
      return opciones.defecto ?? null;
    }
  }

  /* ========================================================================
     FUENTES MAESTRAS: BACKEND PRIMERO, RAM SOLO RESPALDO MARCADO
  ======================================================================== */
  function pacienteLocal(idPaciente){
    const listas = [window.patients, window.pacientes, window.listaPacientes, window.pacientesData].filter(Array.isArray);
    for(const lista of listas){
      const p = lista.find(x=>txt(x?.id_paciente || x?.id) === idPaciente);
      if(p) return p;
    }
    try{
      const p = window.getPacienteActivo?.();
      if(txt(p?.id_paciente || p?.id) === idPaciente) return p;
    }catch(_e){}
    return null;
  }

  async function cargarPaciente(idPaciente){
    const remoto = await get('listarPacientes',{}, {
      clave:'maestro:pacientes',
      critica:true,
      defecto:[]
    });

    const encontrado = arr(remoto).find(x=>txt(x?.id_paciente || x?.id) === idPaciente) || null;
    if(encontrado) return encontrado;

    const local = pacienteLocal(idPaciente);
    if(local){
      registrarFuente('maestro:pacientes',{
        accion:'listarPacientes',
        ok:state.fuentes['maestro:pacientes']?.ok === true,
        critica:true,
        respaldo_local:true,
        observacion:'Paciente resuelto desde memoria local.'
      });
      state.advertencias.push('Paciente resuelto desde memoria local; el documento requiere verificación persistente.');
      return local;
    }
    return null;
  }

  function historiasLocales(idPaciente){
    const listas = [window.historiasClinicas, window.historias, window.listaHistorias].filter(Array.isArray);
    for(const lista of listas){
      const encontradas = lista.filter(x=>txt(x?.id_paciente) === idPaciente);
      if(encontradas.length) return encontradas;
    }
    return [];
  }

  async function cargarHistoriasPaciente(idPaciente){
    const remoto = await get('listarHistoriasClinicas',{}, {
      clave:'maestro:historias',
      critica:true,
      defecto:[]
    });

    const remotas = arr(remoto).filter(x=>txt(x?.id_paciente) === idPaciente);
    if(remotas.length) return remotas;

    const locales = historiasLocales(idPaciente);
    if(locales.length){
      registrarFuente('maestro:historias',{
        accion:'listarHistoriasClinicas',
        ok:state.fuentes['maestro:historias']?.ok === true,
        critica:true,
        respaldo_local:true,
        observacion:'Historia resuelta desde memoria local.'
      });
      state.advertencias.push('Historia clínica resuelta desde memoria local; requiere verificación persistente.');
      return locales;
    }
    return [];
  }

  async function cargarAtencionesPaciente(idPaciente){
    const remoto = await get('listarAtenciones',{}, {
      clave:'maestro:atenciones',
      critica:true,
      fatal:true,
      defecto:[]
    });

    return arr(remoto)
      .filter(a=>txt(a?.id_paciente) === idPaciente)
      .filter(esAtencionClinicaValida)
      .sort((a,b)=>timestampAtencion(a)-timestampAtencion(b));
  }

  async function cargarMedicos(){
    const remoto = await get('listarMedicosActivos',{}, {
      clave:'maestro:medicos',
      critica:false,
      defecto:[]
    });
    const remotos = arr(remoto);
    if(remotos.length) return remotos;
    return [window.medicos, window.medicosActivos, window.listaMedicos].find(Array.isArray) || [];
  }

  async function cargarConfiguracion(){
    const remoto = await get('obtenerConfiguracion',{}, {
      clave:'maestro:configuracion',
      critica:false,
      defecto:{}
    });
    return obj(remoto) || window.auroConfiguracionCentro || window.configuracionCentro || window.configuracionInstitucional || {};
  }

  function historiaConAntecedentes(historias){
    const tiene = h => [
      h?.antecedentes_personales,
      h?.antecedentes_quirurgicos,
      h?.antecedentes_gineco_obstetricos,
      h?.antecedentes_familiares,
      h?.medicacion_actual,
      h?.alergias
    ].some(v=>valorClinico(v));

    return (historias || [])
      .filter(tiene)
      .sort((a,b)=>{
        const ta = timestampClinico(a?.actualizado_en || a?.fecha_apertura || a?.creado_en);
        const tb = timestampClinico(b?.actualizado_en || b?.fecha_apertura || b?.creado_en);
        return tb-ta;
      })[0] || historias?.[0] || null;
  }

  /* ========================================================================
     CARGADORES CLÍNICOS POR ATENCIÓN
     Un fallo queda registrado como FUENTE NO VERIFICADA; no se finge vacío.
  ======================================================================== */
  async function cargarModuloAtencion(a){
    const id = txt(a?.id_atencion);
    if(!id){
      return {
        atencion:a,
        anamnesis:null,
        examen:null,
        diagnosticos:[],
        plan:null,
        recomendaciones:null,
        certificados:[],
        documentos:[],
        recomendacionesLista:[],
        ordenes:[],
        _sinIdAtencion:true
      };
    }

    const [anamnesisR, examenR, diagnosticosR, planR, recomendacionesR, certificadosR, documentosR] = await Promise.all([
      get('buscarAnamnesisPorAtencion',{id_atencion:id},{clave:`anamnesis:${id}`,critica:true,defecto:null}),
      get('buscarExamenFisicoPorAtencion',{id_atencion:id},{clave:`examen:${id}`,critica:true,defecto:null}),
      get('listarDiagnosticosPorAtencion',{id_atencion:id},{clave:`diagnosticos:${id}`,critica:true,defecto:[]}),
      get('buscarPlanPorAtencion',{id_atencion:id},{clave:`plan:${id}`,critica:true,defecto:null}),
      get('buscarRecomendacionPorAtencion',{id_atencion:id},{clave:`recomendaciones:${id}`,critica:true,defecto:null}),
      get('listarCertificadosPorAtencion',{id_atencion:id},{clave:`certificados:${id}`,critica:true,defecto:[]}),
      get('listarDocumentosPorAtencion',{id_atencion:id},{clave:`documentos:${id}`,critica:true,defecto:[]})
    ]);
    /* 2.6.0: lecturas extra, NO críticas: si fallan, el informe se dibuja como antes. */
    const [recomendacionesListaR, ordenesR] = await Promise.all([
      get('listarRecomendacionesPorAtencion',{id_atencion:id},{clave:`recomendaciones_lista:${id}`,critica:false,defecto:[]}),
      get('listarOrdenesMedicasPorAtencion',{id_atencion:id},{clave:`ordenes:${id}`,critica:false,defecto:[]})
    ]);

    return {
      atencion:a,
      anamnesis:obj(anamnesisR),
      examen:obj(examenR),
      diagnosticos:arr(diagnosticosR),
      plan:obj(planR),
      recomendaciones:obj(recomendacionesR),
      certificados:arr(certificadosR),
      documentos:arr(documentosR),
      recomendacionesLista:arr(recomendacionesListaR),
      ordenes:arr(ordenesR)
    };
  }

  async function cargarColeccionesGlobales(){
    const definiciones = [
      ['recetas','listarRecetas'],
      ['obstetricia','listarObstetricia'],
      ['ginecologia','listarGinecologia'],
      ['estetica','listarEstetica'],
      ['preatenciones','listarPreatenciones'],
      ['bioimpedancia','listarBioimpedancia'],
      ['procedimientos','listarProcedimientos'],
      ['consentimientos','listarConsentimientos'],
      ['seguimientos','listarSeguimientos']
    ];

    const resultados = await Promise.all(definiciones.map(([clave,accion])=>
      get(accion,{}, {clave:`global:${clave}`,critica:true,defecto:[]})
    ));

    return Object.fromEntries(definiciones.map(([clave],i)=>[clave,arr(resultados[i])]));
  }

  /* ========================================================================
     RELACIÓN CLÍNICA ESTRICTA
  ======================================================================== */
  function construirRelacion(idPaciente, historias, atenciones){
    return {
      idPaciente:txt(idPaciente),
      idsHistoria:new Set((historias || []).map(h=>txt(h?.id_historia || h?.id)).filter(Boolean)),
      idsAtencion:new Set((atenciones || []).map(a=>txt(a?.id_atencion)).filter(Boolean))
    };
  }

  function pertenecePaciente(registro, relacion){
    if(!registro || typeof registro !== 'object') return false;

    const idP = txt(registro.id_paciente || registro.paciente_id);
    const idA = txt(registro.id_atencion || registro.atencion_id);
    const idH = txt(registro.id_historia || registro.historia_id);

    if(idP) return idP === relacion.idPaciente;
    if(idA) return relacion.idsAtencion.has(idA);
    if(idH) return relacion.idsHistoria.has(idH);
    return false;
  }

  function filtrarPorPertenencia(lista, relacion){
    const salida = [];
    (lista || []).forEach(r=>{
      if(pertenecePaciente(r,relacion)) salida.push(r);
      else state.excluidos.sinPertenencia += 1;
    });
    return salida;
  }

  function indexarPorAtencion(lista, relacion){
    const m = new Map();
    (lista || []).forEach(x=>{
      const id = txt(x?.id_atencion || x?.atencion_id);
      if(!id || !relacion.idsAtencion.has(id)) return;
      if(!m.has(id)) m.set(id,[]);
      m.get(id).push(x);
    });
    return m;
  }

  function asociarColecciones(detalleAtenciones, globalesBase, relacion){
    const globales = {};
    Object.entries(globalesBase || {}).forEach(([k,lista])=>{
      globales[k] = filtrarPorPertenencia(lista,relacion);
    });

    const mapas = {
      recetas:indexarPorAtencion(globales.recetas,relacion),
      obstetricia:indexarPorAtencion(globales.obstetricia,relacion),
      ginecologia:indexarPorAtencion(globales.ginecologia,relacion),
      estetica:indexarPorAtencion(globales.estetica,relacion),
      preatenciones:indexarPorAtencion(globales.preatenciones,relacion)
    };

    detalleAtenciones.forEach(d=>{
      const id = txt(d.atencion?.id_atencion);
      d.recetas = mapas.recetas.get(id) || [];
      d.obstetricia = mapas.obstetricia.get(id) || [];
      d.ginecologia = mapas.ginecologia.get(id) || [];
      d.estetica = mapas.estetica.get(id) || [];
      d.preatencion = mapas.preatenciones.get(id) || [];
    });

    const sinAtencion = {};
    ['recetas','obstetricia','ginecologia','estetica','preatenciones','bioimpedancia','procedimientos','consentimientos','seguimientos']
      .forEach(k=>{
        sinAtencion[k] = (globales[k] || []).filter(r=>!txt(r?.id_atencion || r?.atencion_id));
      });

    state.excluidos.sinAtencion = Object.values(sinAtencion).reduce((n,l)=>n+(l?.length||0),0);

    return {...globales, sinAtencion};
  }

  /* ========================================================================
     NORMALIZACIÓN DOCUMENTAL
  ======================================================================== */
  function medicoDeAtencion(a, medicos){
    const id = txt(a?.id_medico);
    const m = (medicos || []).find(x=>txt(x?.id_medico || x?.id || x?.codigo) === id) || {};
    return {
      id,
      nombre:nombreCompleto(m) || txt(a?.nombre_medico || a?.medico_nombre),
      especialidad:txt(
        m?.especialidad_principal || m?.especialidad || m?.especialidad_medica ||
        a?.especialidad || a?.especialidad_atencion || a?.medico_especialidad
      ),
      registro_msp:txt(m?.registro_msp || m?.msp || m?.registro_profesional),
      registro_senescyt:txt(m?.registro_senescyt || m?.senescyt)
    };
  }

  function normalizarInstitucion(c){
    c = c || {};
    if(c.datos && typeof c.datos === 'object') c = c.datos;

    const nombreComercial = txt(c.nombre_comercial || c.nombre_clinica || c.nombre_centro) || 'IASYN';
    const profesional = txt(
      c.nombre_profesional || c.profesional_responsable || c.titular_profesional || c.medico_responsable
    );

    return {
      nombre_comercial:nombreComercial,
      subtitulo:txt(c.subtitulo_clinica || c.descripcion_clinica || c.eslogan_clinica),
      razon_social:txt(c.razon_social),
      ruc:txt(c.ruc),
      direccion:txt(c.direccion_clinica || c.direccion),
      ciudad:txt(c.ciudad_clinica || c.ciudad) || '',
      pais:txt(c.pais_clinica || c.pais) || 'Ecuador',
      telefono:txt(c.telefono_clinica || c.whatsapp_clinica || c.telefono || c.whatsapp),
      email:txt(c.email_clinica || c.correo_clinica || c.email || c.correo),
      web:txt(c.sitio_web_clinica || c.web_clinica || c.web),
      logo:txt(c.logo_url || c.logo_drive_url || c.logo),
      color:txt(c.color_principal) || '#8b1e5a',
      emisor:{
        nombre:profesional,
        especialidad:txt(c.especialidad_profesional || c.especialidad_medica || c.especialidad),
        registro:txt(c.registro_profesional || c.registro_msp || c.msp),
        ruc:txt(c.ruc)
      }
    };
  }

  function normalizarPaciente(p, historia){
    p = p || {};
    historia = historia || {};
    return {
      id_paciente:txt(p.id_paciente || p.id),
      nombre:nombreCompleto(p) || nombreCompleto(historia),
      documento:txt(p.numero_documento || p.cedula || p.documento || p.identificacion),
      fecha_nacimiento:txt(p.fecha_nacimiento || p.nacimiento),
      edad:txt(p.edad),
      sexo:txt(p.sexo),
      estado_civil:txt(p.estado_civil),
      ocupacion:txt(p.ocupacion),
      telefono:txt(p.telefono || p.whatsapp || p.celular),
      correo:txt(p.correo || p.email),
      direccion:txt(p.direccion),
      seguro:txt(p.seguro_medico || p.seguro),
      tipo_sangre:txt(p.tipo_sangre || p.grupo_sanguineo),
      alergias:txt(p.alergias),   /* 2.24.0: para el resumen del paciente */
      contacto_emergencia:txt(p.contacto_emergencia),
      telefono_emergencia:txt(p.telefono_emergencia),
      id_historia:txt(historia.id_historia || historia.id),
      fecha_apertura:txt(historia.fecha_apertura || historia.creado_en)
    };
  }

  /* ========================================================================
     LIMPIEZA CLÍNICA ESTRUCTURADA
  ======================================================================== */
  function limpiarObjetoClinico(valor, opciones={}, profundidad=0){
    if(profundidad > 6) return null;

    if(Array.isArray(valor)){
      const a = valor
        .map(x=>limpiarObjetoClinico(x,opciones,profundidad+1))
        .filter(x=>x !== null && x !== undefined && x !== '' && !(Array.isArray(x) && !x.length));
      return a.length ? a : null;
    }

    if(valor && typeof valor === 'object'){
      const salida = {};
      Object.entries(valor).forEach(([k,v])=>{
        if(esClaveTecnica(k)) return;
        if(opciones.excluirClaves && opciones.excluirClaves.some(rx=>rx.test(norm(k)))) return;
        const limpio = limpiarObjetoClinico(v,opciones,profundidad+1);
        if(limpio === null || limpio === undefined || limpio === '') return;
        if(Array.isArray(limpio) && !limpio.length) return;
        if(limpio && typeof limpio === 'object' && !Array.isArray(limpio) && !Object.keys(limpio).length) return;
        salida[k] = limpio;
      });
      return Object.keys(salida).length ? salida : null;
    }

    if(!valorClinico(valor,opciones)) return null;
    if(typeof valor === 'boolean') return valor === true ? 'Sí' : null;
    return valor;
  }

  function contenidoEstructurado(valor, opciones={}, profundidad=0){
    if(profundidad > 6) return '';

    const base = typeof valor === 'string' ? (()=>{
      const raw = txt(valor);
      const prefijo = raw.match(/^[A-Z0-9_\-]+::/);
      const limpio = prefijo ? raw.slice(prefijo[0].length) : raw;
      const p = parseJSON(limpio,null);
      return p === null ? limpio : p;
    })() : valor;

    const limpio = limpiarObjetoClinico(base,opciones,0);
    if(limpio === null || limpio === undefined || limpio === '') return '';

    if(Array.isArray(limpio)){
      const items = limpio.map(v=>contenidoEstructurado(v,opciones,profundidad+1)).filter(Boolean);
      return items.length ? `<ul class="aih-list">${items.map(x=>`<li>${x}</li>`).join('')}</ul>` : '';
    }

    if(limpio && typeof limpio === 'object'){
      const filas = Object.entries(limpio).map(([k,v])=>{
        if(v && typeof v === 'object'){
          const interno = contenidoEstructurado(v,opciones,profundidad+1);
          return interno ? `<div class="aih-kv aih-kv-block"><span>${esc(humanizar(k))}</span><div>${interno}</div></div>` : '';
        }
        return `<div class="aih-kv"><span>${esc(humanizar(k))}</span><b>${esc(v)}</b></div>`;
      }).filter(Boolean);
      return filas.length ? `<div class="aih-kv-grid">${filas.join('')}</div>` : '';
    }

    return esc(limpio).replace(/\n/g,'<br>');
  }

  function bloque(titulo, contenido, clase=''){
    const c = txt(contenido);
    if(!c) return '';
    return `<section class="aih-block ${clase}"><h3>${esc(titulo)}</h3><div class="aih-block-body">${c}</div></section>`;
  }

  function miniDatos(pares, opciones={}){
    const utiles = (pares || []).filter(item=>{
      const v = Array.isArray(item) ? item[1] : item?.valor;
      const o = Array.isArray(item) ? opciones : {...opciones,...(item?.opciones || {})};
      return valorClinico(v,o);
    });
    if(!utiles.length) return '';

    return `<div class="aih-mini-grid">${utiles.map(item=>{
      const l = Array.isArray(item) ? item[0] : item.label;
      const v = Array.isArray(item) ? item[1] : item.valor;
      return `<div class="aih-mini"><span>${esc(l)}</span><b>${esc(v)}</b></div>`;
    }).join('')}</div>`;
  }

  function ultimoRegistro(lista){
    return (lista || []).slice().sort((a,b)=>{
      const tb = timestampRegistro(b);
      const ta = timestampRegistro(a);
      if(tb !== ta) return tb-ta;
      return txt(b?.actualizado_en || b?.creado_en).localeCompare(txt(a?.actualizado_en || a?.creado_en));
    })[0] || null;
  }

  function contenidoEquivalente(a,b){
    const na = norm(a).replace(/[.;:,]+$/,'');
    const nb = norm(b).replace(/[.;:,]+$/,'');
    return !!na && !!nb && (na === nb || (na.length > 20 && nb.includes(na)) || (nb.length > 20 && na.includes(nb)));
  }

  /* ========================================================================
     ANTECEDENTES LONGITUDINALES
     Se intenta aprovechar los helpers premium ya existentes en antecedentes.js
     sin escribir en dicho módulo. Si no están disponibles, fallback local seguro.
  ======================================================================== */
  function itemsAntecedenteHTML(titulo, items, clase=''){
    const lista = Array.isArray(items) ? items : [];
    const normalizados = lista.map(item=>{
      if(typeof item === 'string') return {titulo:item,detalle:''};
      if(!item || typeof item !== 'object') return null;
      return {
        titulo:txt(item.titulo || item.nombre || item.label || item.patologia || item.alergia || item.medicamento || item.texto),
        detalle:txt(item.detalle || item.descripcion || item.valor || item.parentesco)
      };
    }).filter(x=>x && valorClinico(x.titulo));

    if(!normalizados.length) return '';
    /* 1.13.1 · solo en la hoja impresa: textos más limpios (la pantalla no cambia). */
    if(IP3_ACTIVO){
      try{ const pul = ip3PulirAntecedentes(titulo, normalizados); if(pul && pul.length) return ip3AntecedenteHTML(titulo, pul, clase); }
      catch(_eP){ console.warn(MODULO,'pulido de antecedentes no disponible',_eP); }
    }

    /*
      V2.2 — MAQUETACIÓN DOCUMENTAL ADAPTATIVA / SOLO PRESENTACIÓN.
      No crea, elimina ni modifica antecedentes. La clase ancha solo permite
      que un antecedente narrativo use todo el renglón y evita huecos visuales.
    */
    return `<div class="aih-ant-group ${clase}"><h3>${esc(titulo)}</h3><div class="aih-ant-grid">${normalizados.map(x=>{
      const largo = `${txt(x.titulo)} ${txt(x.detalle)}`.length;
      const ancha = largo > 135 ? ' aih-ant-item-wide' : '';
      return `<div class="aih-ant-item${ancha}"><b>${esc(x.titulo)}</b>${valorClinico(x.detalle)?`<span>${esc(x.detalle)}</span>`:''}</div>`;
    }).join('')}</div></div>`;
  }

  function helperAntecedente(nombre){
    return typeof window[nombre] === 'function' ? window[nombre] : null;
  }

  function renderAntecedentes(historia){
    if(!historia) return '';
    const bloques = [];

    try{
      const extraer = helperAntecedente('auroExtraerItemsAntecedentePremium');
      if(extraer){
        const personales = txt(historia.antecedentes_personales);
        const gineco = txt(historia.antecedentes_gineco_obstetricos);
        const jsonPersonales = parseJSON(personales.replace(/^AUROSANAX_ANT_PERSONALES_V1::/i,''),null);
        const jsonGineco = parseJSON(gineco.replace(/^AUROSANAX_ANT_GINECO_OBS_V1::/i,''),null);

        const fuentePat = jsonPersonales?.patologicos ?? personales;
        bloques.push(itemsAntecedenteHTML('Patológicos personales', extraer(fuentePat,'patologia')));
        bloques.push(itemsAntecedenteHTML('Quirúrgicos', extraer(historia.antecedentes_quirurgicos || '','quirurgico')));
        bloques.push(itemsAntecedenteHTML('Alergias', extraer(historia.alergias || '','alergia'),'aih-ant-alert'));
        bloques.push(itemsAntecedenteHTML('Medicación actual', extraer(historia.medicacion_actual || '','medicacion')));
        bloques.push(itemsAntecedenteHTML('Familiares', extraer(historia.antecedentes_familiares || '','familiares')));

        if(jsonPersonales){
          const grupos = [
            ['COVID-19','auroResumenCovidItemsDesdeJson'],
            ['Vacunas registradas','auroResumenVacunasItemsDesdeJson'],
            ['Hábitos registrados','auroResumenHabitosItemsDesdeJson'],
            ['Actividad física registrada','auroResumenEstiloVidaItemsDesdeJson'],
            ['Alimentación','auroResumenAlimentacionItemsDesdeJson']
          ];
          grupos.forEach(([titulo,fn])=>{
            const h = helperAntecedente(fn);
            if(h) bloques.push(itemsAntecedenteHTML(titulo,h(jsonPersonales)));
          });
        }

        if(jsonGineco){
          const hObs = helperAntecedente('auroResumenObstetricosItemsDesdeJson');
          const hGin = helperAntecedente('auroResumenGinecologicosItemsDesdeJson');
          if(hObs) bloques.push(itemsAntecedenteHTML('Obstétricos',hObs(jsonGineco)));
          if(hGin) bloques.push(itemsAntecedenteHTML('Ginecológicos',hGin(jsonGineco)));
        }else{
          bloques.push(itemsAntecedenteHTML('Gineco-obstétricos',extraer(gineco,'gineco')));
        }
      }
    }catch(error){
      console.warn(MODULO,'No se pudieron usar helpers premium de Antecedentes; se usa fallback seguro.',error);
    }

    if(!bloques.filter(Boolean).length){
      const pares = [
        ['Antecedentes personales',historia.antecedentes_personales],
        ['Antecedentes quirúrgicos',historia.antecedentes_quirurgicos],
        ['Alergias',historia.alergias],
        ['Antecedentes gineco-obstétricos',historia.antecedentes_gineco_obstetricos],
        ['Medicación actual',historia.medicacion_actual],
        ['Antecedentes familiares',historia.antecedentes_familiares]
      ];
      pares.forEach(([titulo,v])=>{
        const c = contenidoEstructurado(v,{});
        if(c) bloques.push(bloque(titulo,c,norm(titulo).includes('alerg')?'aih-danger':''));
      });
    }

    const html = bloques.filter(Boolean).join('');
    return html ? `<section class="aih-major"><h2>Antecedentes clínicos longitudinales</h2>${html}</section>` : '';
  }

  /* ========================================================================
     ANAMNESIS - solo contenido clínico persistido
  ======================================================================== */
  function controlesAnamnesisPares(controles){
    const salida = [];
    Object.entries(controles || {}).forEach(([clave,dato])=>{
      if(!dato || typeof dato !== 'object') return;
      if(dato.cabecera_contexto === true) return;
      const tipo = norm(dato.tipo);
      if((tipo === 'checkbox' || tipo === 'radio') && dato.checked !== true) return;

      let valor = txt(dato.valor);
      if((tipo === 'checkbox' || tipo === 'radio') && (!valor || norm(valor) === 'on')) valor = 'Sí';
      if(!valorClinico(valor)) return;

      salida.push([humanizar(clave),valor]);
    });
    return salida;
  }

  function respuestasAnamnesisPares(respuestas, motivo, enfermedad){
    const limpio = limpiarObjetoClinico(respuestas,{
      excluirClaves:[/^_modo_captura$/, /motivo/, /enfermedad/, /plantilla/]
    });
    if(!limpio || typeof limpio !== 'object' || Array.isArray(limpio)) return [];

    return Object.entries(limpio).flatMap(([k,v])=>{
      if(v && typeof v === 'object') return [];
      const valor = txt(v);
      if(!valorClinico(valor)) return [];
      if(contenidoEquivalente(valor,motivo) || contenidoEquivalente(valor,enfermedad)) return [];
      if(norm(enfermedad).includes(norm(valor)) && norm(valor).length > 3) return [];
      return [[humanizar(k),valor]];
    });
  }

  function paresClinicosHTML(pares){
    const vistos = new Set();
    const utiles = [];
    (pares || []).forEach(([label,v])=>{
      if(!valorClinico(v)) return;
      const clave = `${norm(label)}||${norm(v)}`;
      if(vistos.has(clave)) return;
      vistos.add(clave);
      utiles.push([label,v]);
    });
    if(!utiles.length) return '';
    return `<div class="aih-lines">${utiles.map(([l,v])=>
      `<div class="aih-line"><span>${esc(l)}</span><div>${esc(v).replace(/\n/g,'<br>')}</div></div>`
    ).join('')}</div>`;
  }

  function renderAnamnesis(r){
    if(!r) return '';
    const partes = [];
    const motivo = txt(r.motivo_consulta);
    const enfermedad = txt(r.enfermedad_actual);
    const narrativa = txt(r.narrativa_generada);

    if(valorClinico(motivo)) partes.push(bloque('Motivo de consulta',esc(motivo).replace(/\n/g,'<br>')));
    if(valorClinico(enfermedad)) partes.push(bloque('Enfermedad actual',esc(IP3_ACTIVO ? ip3LimpiarNarrativa(enfermedad) : enfermedad).replace(/\n/g,'<br>')));
    else if(valorClinico(narrativa)) partes.push(bloque('Enfermedad actual',esc(narrativa).replace(/\n/g,'<br>')));

    const respuestas = respuestasAnamnesisPares(parseJSON(r.respuestas_json,{}) || {},motivo,enfermedad || narrativa);
    const controles = controlesAnamnesisPares(parseJSON(r.controles_json,{}) || {});
    const extras = [...respuestas,...controles].filter(([,v])=>{
      if(contenidoEquivalente(v,motivo) || contenidoEquivalente(v,enfermedad) || contenidoEquivalente(v,narrativa)) return false;
      return true;
    });
    const extraHtml = paresClinicosHTML(extras);
    if(extraHtml) partes.push(bloque('Datos complementarios de anamnesis',extraHtml));

    return partes.length ? `<section class="aih-module"><h3 class="aih-module-title">Anamnesis</h3>${partes.join('')}</section>` : '';
  }

  /* ========================================================================
     SIGNOS VITALES - fusión campo por campo Examen > Preatención
  ======================================================================== */
  function vital(r, claves, opciones={}){
    for(const k of claves){
      const v = r?.[k];
      if(valorClinico(v,opciones)) return txt(v);
    }
    return '';
  }

  function signosVitales(examen, preatencionLista){
    const pre = ultimoRegistro(preatencionLista) || {};
    const ex = examen || {};
    const elegir = (claves,o={}) => vital(ex,claves,o) || vital(pre,claves,o);

    /*
      Espejo de examenfisico.js: el dato persistido sigue siendo
      presion_arterial = "sistólica/diastólica". Solo se desglosa en presentación
      cuando el formato es inequívoco.
    */
    const paRegistrada = elegir(['presion_arterial','pa']);
    const paMatch = txt(paRegistrada).match(/^\s*(\d{2,3})\s*\/\s*(\d{2,3})\s*(?:mmHg)?\s*$/i);
    const presion = paMatch
      ? [
          ['Presión arterial sistólica',`${paMatch[1]} mmHg`],
          ['Presión arterial diastólica',`${paMatch[2]} mmHg`]
        ]
      : (valorClinico(paRegistrada) ? [['Presión arterial',paRegistrada]] : []);

    return [
      ['Peso',elegir(['peso_kg','peso'])],
      ['Talla',elegir(['talla_cm','talla'])],
      ['IMC',elegir(['imc'])],
      ...presion,
      ['Frecuencia cardíaca',elegir(['frecuencia_cardiaca','fc'])],
      ['Frecuencia respiratoria',elegir(['frecuencia_respiratoria','fr'])],
      ['Temperatura',elegir(['temperatura'])],
      ['Saturación',elegir(['saturacion','spo2'])]
    ].filter(([,v])=>valorClinico(v));
  }

  function renderExamen(examen, preatencionLista){
    if(IP3_ACTIVO){
      try{ const h = ip3Examen(examen, preatencionLista); if(h !== null) return h; }
      catch(_eX){ console.warn(MODULO,'examen impreso: se usa el de antes',_eX); }
    }
    const partes = [];
    const vitales = signosVitales(examen,preatencionLista);
    if(vitales.length) partes.push(bloque('Signos vitales',miniDatos(vitales)));

    if(examen){
      const general = primer(examen.examen_fisico, examen.examen_general, examen.hallazgos_generales, examen.observaciones_examen);
      const sistemas = primer(examen.examenes_sistemas, examen.sistemas, examen.sistemas_json, examen.revision_sistemas_json, examen.revision_sistemas);
      const regional = primer(examen.examenes_regionales, examen.regionales, examen.regional_json, examen.examen_regional);

      const cGeneral = contenidoEstructurado(general,{});
      const cSistemas = contenidoEstructurado(sistemas,{excluirClaves:[/no_valorado/,/estado/]});
      const cRegional = contenidoEstructurado(regional,{excluirClaves:[/no_valorado/,/estado/]});

      if(cGeneral) partes.push(bloque('Examen físico',cGeneral));
      if(cSistemas && !contenidoEquivalente(txt(sistemas),txt(general))) partes.push(bloque('Examen por sistemas',cSistemas));
      if(cRegional && !contenidoEquivalente(txt(regional),txt(general))) partes.push(bloque('Examen regional',cRegional));
    }

    return partes.length ? `<section class="aih-module"><h3 class="aih-module-title">Examen físico</h3>${partes.join('')}</section>` : '';
  }

  /* ========================================================================
     OBSTETRICIA - política estricta anti-placeholder
  ======================================================================== */
  function renderObstetricia(lista){
    const r = ultimoRegistro(lista);
    if(!r) return '';

    const o = {obstetricia:true,ceroVacio:true};
    const cab = miniDatos([
      {label:'FUM',valor:fechaVista(r.fum || r.fur),opciones:o},
      {label:'FPP',valor:fechaVista(r.fpp),opciones:o},
      {label:'Edad gestacional',valor:[
        valorClinico(r.edad_gestacional_semanas,o) ? `${txt(r.edad_gestacional_semanas)} sem` : '',
        valorClinico(r.edad_gestacional_dias,o) ? `${txt(r.edad_gestacional_dias)} días` : ''
      ].filter(Boolean).join(' + '),opciones:o},
      {label:'Peso materno',valor:r.peso_materno,opciones:o},
      {label:'Presión arterial',valor:r.presion_arterial,opciones:o},
      {label:'Altura uterina',valor:r.altura_uterina,opciones:o},
      {label:'FCF',valor:r.frecuencia_cardiaca_fetal,opciones:o},
      {label:'Riesgo obstétrico',valor:r.riesgo_obstetrico,opciones:o},
      {label:'Próximo control',valor:fechaVista(r.proximo_control),opciones:o}
    ],o);

    const extras = [
      ['Embarazo actual',r.embarazo_actual_json],
      ['Síntomas obstétricos',r.sintomas_obstetricos_json],
      ['Evaluación obstétrica',r.evaluacion_obstetrica_json],
      ['Impresión obstétrica',r.impresion_obstetrica],
      ['Observaciones',r.observaciones]
    ].map(([titulo,v])=>{
      const c = contenidoEstructurado(v,{obstetricia:true,ceroVacio:true,excluirClaves:[/estado/,/clasific/]});
      return c ? bloque(titulo,c) : '';
    }).filter(Boolean).join('');

    if(!cab && !extras) return '';
    return `<section class="aih-module aih-special"><h3 class="aih-module-title">Obstetricia</h3>${cab}${extras}</section>`;
  }

  function renderGinecologia(lista){
    const r = ultimoRegistro(lista);
    if(!r) return '';
    const partes = [];

    if(valorClinico(r.fum_actual)) partes.push(miniDatos([['FUM actual',fechaVista(r.fum_actual)]]));
    [
      ['Motivo ginecológico',r.motivo_ginecologico],
      ['Síntomas ginecológicos',r.sintomas_json],
      ['Examen ginecológico',r.examen_ginecologico_json],
      ['Estudios ginecológicos',r.estudios_ginecologicos_json],
      ['Impresión ginecológica',r.impresion_ginecologica],
      ['Observaciones ginecológicas',r.observaciones]
    ].forEach(([titulo,v])=>{
      const c = contenidoEstructurado(v,{excluirClaves:[/estado/,/interno/]});
      if(c) partes.push(bloque(titulo,c));
    });

    return partes.length ? `<section class="aih-module aih-special"><h3 class="aih-module-title">Ginecología</h3>${partes.join('')}</section>` : '';
  }

  function renderEstetica(lista, opciones={}){
    const registros = (lista || []).filter(r=>{
      if(!r || typeof r !== 'object') return false;
      const e = norm(r?.estado || r?.estado_registro);
      if(/(anulad|cancelad|eliminad|inactiv)/.test(e)) return false;

      const cab = [r.zona_tratamiento,r.procedimiento_sugerido,r.plan_sesiones]
        .some(v=>valorClinico(v));
      const evalClinica = contenidoEstructurado(r.evaluacion_clinica,{excluirClaves:[/estado/,/interno/]});
      return cab || !!evalClinica;
    }).slice().sort((a,b)=>{
      const fa = fechaISO(a?.fecha || a?.fecha_atencion || a?.fecha_registro || a?.creado_en);
      const fb = fechaISO(b?.fecha || b?.fecha_atencion || b?.fecha_registro || b?.creado_en);
      if(fa && fb && fa !== fb) return fa.localeCompare(fb);
      const ta = timestampRegistro(a);
      const tb = timestampRegistro(b);
      if(ta !== tb) return ta-tb;
      return txt(a?.creado_en || a?.actualizado_en).localeCompare(txt(b?.creado_en || b?.actualizado_en));
    });

    if(!registros.length) return '';

    const items = registros.map((r,idx)=>{
      const fecha = opciones.mostrarFecha === true
        ? fechaVista(r.fecha || r.fecha_atencion || r.fecha_registro || r.creado_en)
        : '';
      const cab = miniDatos([
        ['Fecha',fecha],
        ['Área',r.zona_tratamiento],
        ['Procedimiento sugerido',r.procedimiento_sugerido],
        ['Plan de sesiones',r.plan_sesiones]
      ]);
      const evalClinica = contenidoEstructurado(r.evaluacion_clinica,{excluirClaves:[/estado/,/interno/]});
      if(!cab && !evalClinica) return '';

      const tituloRegistro = registros.length > 1
        ? `<h4 class="aih-record-title">Registro ${idx+1}</h4>`
        : '';

      return `<div class="aih-record">${tituloRegistro}${cab}${evalClinica?bloque('Evaluación clínica',evalClinica):''}</div>`;
    }).filter(Boolean).join('');

    return items
      ? `<section class="aih-module aih-special"><h3 class="aih-module-title">Evaluación estética funcional</h3>${items}</section>`
      : '';
  }

  function renderDiagnosticos(lista){
    const validos = (lista || []).filter(d=>{
      const e = norm(d?.estado || d?.estado_registro);
      if(/(anulad|eliminad|inactiv|cancelad)/.test(e)) return false;
      return [d?.codigo_cie10,d?.cie10,d?.codigo,d?.diagnostico,d?.descripcion,d?.nombre,d?.nombre_diagnostico]
        .some(v=>valorClinico(v));
    });
    if(!validos.length) return '';

    const html = validos.map(d=>{
      const codigo = cieConPunto(d.codigo_cie10 || d.cie10 || d.codigo);
      const descripcion = txt(d.diagnostico || d.descripcion || d.nombre || d.nombre_diagnostico);
      const principalRaw = d.principal !== undefined ? d.principal : d.es_principal;
      const principal = principalRaw === true || ['si','sí','true','1'].includes(norm(principalRaw)) ? 'Principal' : '';
      const tipo = valorClinico(d.tipo_diagnostico || d.tipo || d.clasificacion)
        ? txt(d.tipo_diagnostico || d.tipo || d.clasificacion)
        : '';
      const titulo = [codigo,descripcion].filter(valorClinico).join(' — ');
      if(!titulo) return '';
      const meta = [principal,tipo].filter(valorClinico);
      return `<div class="aih-dx"><b>${esc(titulo)}</b>${meta.length?`<small>${esc(meta.join(' · '))}</small>`:''}</div>`;
    }).filter(Boolean).join('');

    return html ? `<section class="aih-module"><h3 class="aih-module-title">Diagnósticos</h3><div class="aih-dx-list">${html}</div></section>` : '';
  }

  /* 2.5.0: CIE-10 con punto (N760 → N76.0). Solo cambia cómo se ve. */
  function cieConPunto(v){
    const s=txt(v);
    const m=s.toUpperCase().match(/^([A-Z]\d{2})(\d{1,2}|X)$/);
    return m ? m[1]+'.'+m[2] : s;
  }

  /* 2.5.0: medicamentos del plan como tabla limpia (como la receta), en vez de una
     línea larga con «|». Frases por defecto del catálogo, cortas y sin repetir.
     Si el formato no se reconoce, se muestra como antes. */
  const MED_VIAS = /^(vo|vaginal|t[oó]pica|im|iv|sc|sublingual|oft[aá]lmica|[oó]tica|inhalatoria|oral|rectal|intramuscular|intravenosa|subcut[aá]nea)$/i;
  function medTextoCorto(campo, v){
    let s = txt(v).replace(/^por\s+/i,'').replace(/^durante\s+/i,'');
    if(/seg[uú]n diagn[oó]stico\s*\/\s*protocolo cl[ií]nico/i.test(s)) s = 'Según protocolo';
    else if(/seg[uú]n diagn[oó]stico y evoluci[oó]n/i.test(s)) s = 'Según evolución';
    if(campo === 'ind' && /^seg[uú]n (protocolo|evoluci[oó]n)$/i.test(s)) return '';
    return s;
  }
  function medDesdeObjeto(o){
    const k = {};
    Object.keys(o || {}).forEach(x=>{ k[norm(x).replace(/[^a-z]/g,'')] = o[x]; });
    const tomar = (...n)=>{ for(const x of n){ if(valorClinico(k[x])) return txt(k[x]); } return ''; };
    return {
      med: tomar('med','medicamento','nombre','nombremedicamento','farmaco','principioactivo'),
      pres: tomar('pres','presentacion','concentracion'),
      via: tomar('via','viaadministracion'),
      cant: tomar('cantidad','cant','unidades'),
      frec: tomar('frec','frecuencia','posologia','dosis'),
      dur: tomar('dur','duracion','tiempo'),
      ind: tomar('ind','indicaciones','indicacion','observaciones')
    };
  }
  function medDesdeLinea(linea){
    const limpia = txt(linea).replace(/^\d+[.)]\s*/,'');
    if(!limpia) return null;
    const partes = limpia.split(/\s+\|\s+|\s+-\s+/).map(txt).filter(Boolean);
    if(!partes.length) return null;
    const m = {med:'',pres:'',via:'',cant:'',frec:'',dur:'',ind:''};
    const resto = [];
    partes.forEach((p,i)=>{
      const kv = p.match(/^([A-Za-zÁÉÍÓÚáéíóúñÑ .]{3,22}):\s*(.+)$/);
      if(kv){
        const o = medDesdeObjeto({[kv[1]]:kv[2]});
        const campo = Object.keys(o).find(c=>o[c]);
        if(campo && !m[campo]){ m[campo] = o[campo]; return; }
      }
      if(i === 0){ m.med = p; return; }
      if(!m.via && MED_VIAS.test(p)){ m.via = p; return; }
      if(!m.dur && /^(por|durante)\s/i.test(p)){ m.dur = p; return; }
      if(!m.frec && /(cada|veces?|horas?|diari|al d[ií]a|noche|ma[nñ]ana|seg[uú]n diagn[oó]stico\s*\/)/i.test(p)){ m.frec = p; return; }
      if(!m.pres && /(\d\s*(mg|g|ml|mcg|ui|%)\b|tableta|c[aá]psula|[oó]vulo|crema|gel|jarabe|ampolla|suspensi[oó]n)/i.test(p)){ m.pres = p; return; }
      if(!m.dur && /(d[ií]as?|semanas?|meses?|evoluci[oó]n)/i.test(p)){ m.dur = p; return; }
      resto.push(p);
    });
    if(resto.length) m.ind = [m.ind].concat(resto).filter(Boolean).join(' · ');
    return m.med ? m : null;
  }
  function tablaMedicamentosPlan(valor){
    let lista = null;
    const base = typeof valor === 'string' ? parseJSON(txt(valor).replace(/^[A-Z0-9_\-]+::/,''),null) : valor;
    if(Array.isArray(base)) lista = base.map(x=>x && typeof x === 'object' ? medDesdeObjeto(x) : medDesdeLinea(x));
    else if(typeof valor === 'string' && txt(valor)) lista = txt(valor).split(/\n+/).map(medDesdeLinea);
    lista = (lista || []).filter(m=>m && m.med);
    if(!lista.length) return '';
    const cols = [['med','Medicamento'],['pres','Presentación'],['via','Vía'],['cant','Cantidad'],['frec','Frecuencia'],['dur','Duración'],['ind','Indicaciones']]
      .filter(([c])=>c === 'med' || lista.some(m=>medTextoCorto(c,m[c])));
    return `<table class="aih-table aih-med-table"><thead><tr>${cols.map(([,t])=>`<th>${esc(t)}</th>`).join('')}</tr></thead><tbody>${
      lista.map(m=>`<tr>${cols.map(([c])=>`<td>${c==='med'?'<b>'+esc(m.med)+'</b>':esc(medTextoCorto(c,m[c]) || '—')}</td>`).join('')}</tr>`).join('')
    }</tbody></table>`;
  }

  function renderPlan(p){
    if(!p) return '';
    const partes = [];
    const opcionesPlan = {
      excluirClaves:[/en_plan/,/en plan/,/flag/,/estado/,/aplicado/,/seleccionado/,/interno/]
    };

    const campos = [
      ['Plan terapéutico',primer(p.plan_tratamiento,p.plan_terapeutico)],
      ['Medicamentos indicados en Plan',primer(p.medicamentos_json,p.medicamentos,p.receta_medica,p.receta_medicamentos)],
      ['Exámenes / órdenes solicitadas',primer(p.ordenes_json,p.ordenes_medicas,p.examenes_solicitados)],
      ['Interconsultas',primer(p.interconsulta_json,p.interconsulta,p.interconsultas_json)],
      ['Evaluaciones',primer(p.evaluaciones_json,p.evaluaciones)],
      ['Indicaciones',primer(p.indicaciones_paciente,p.indicaciones)]
    ];

    const vistos = [];
    campos.forEach(([titulo,v])=>{
      let cImp = '';
      if(IP3_ACTIVO){ try{ cImp = ip3PlanCampo(titulo, v); }catch(_eI){ cImp = ''; } }
      const c = cImp || (titulo === 'Medicamentos indicados en Plan' ? tablaMedicamentosPlan(v) : '') || contenidoEstructurado(v,opcionesPlan);
      if(!c) return;
      const comparable = norm(txt(v));
      if(comparable && vistos.some(x=>x === comparable)) return;
      if(comparable) vistos.push(comparable);
      partes.push(bloque(titulo,c));
    });

    if(valorClinico(p.proximo_control || p.control)){
      partes.push(bloque('Próximo control',esc(fechaVista(p.proximo_control || p.control))));
    }

    return partes.length ? `<section class="aih-module"><h3 class="aih-module-title">Plan terapéutico</h3>${partes.join('')}</section>` : '';
  }

  function parseMedicamentos(v){
    const parsed = parseJSON(v,null);
    if(Array.isArray(parsed)) return parsed;
    if(parsed && typeof parsed === 'object') return [parsed];
    const raw = txt(v);
    if(!valorClinico(raw)) return [];
    return raw.split(/\n+/)
      .map(x=>txt(x).replace(/^\s*\d+\.\s*/,''))
      .filter(valorClinico)
      .map(texto=>({texto}));
  }

  function renderRecetas(lista){
    const validas = (lista || []).filter(r=>{
      const e = norm(r?.estado || r?.estado_receta);
      if(/(anulad|cancelad|eliminad)/.test(e)) return false;
      const meds = parseMedicamentos(r?.medicamento || r?.medicamentos || r?.receta_medica);
      return meds.length > 0;
    });
    if(!validas.length) return '';

    const recetasHtml = validas.map((r,idx)=>{
      const meds = parseMedicamentos(r.medicamento || r.medicamentos || r.receta_medica);
      const cuerpo = meds.map((m,i)=>{
        if(typeof m === 'string') return `<div class="aih-med"><b>${i+1}. ${esc(m)}</b></div>`;
        if(m.texto) return `<div class="aih-med"><b>${i+1}. ${esc(m.texto)}</b></div>`;

        const nombre = txt(m.med || m.medicamento || m.nombre);
        const presentacion = txt(m.pres || m.presentacion);
        if(!valorClinico(nombre) && !valorClinico(presentacion)) return '';

        const detalle = [
          valorClinico(m.via) ? `Vía: ${txt(m.via)}` : '',
          valorClinico(m.cantidad) ? `Cantidad: ${txt(m.cantidad)}` : '',
          valorClinico(m.frec || m.frecuencia) ? `Frecuencia: ${txt(m.frec || m.frecuencia)}` : '',
          valorClinico(m.dur || m.duracion) ? `Duración: ${txt(m.dur || m.duracion)}` : '',
          valorClinico(m.ind || m.indicaciones) ? `Indicaciones: ${txt(m.ind || m.indicaciones)}` : '',
          ['si','sí','true','1'].includes(norm(m.continuo)) ? 'Tratamiento continuo' : ''
        ].filter(Boolean).join(' · ');

        return `<div class="aih-med"><b>${i+1}. ${esc([nombre,presentacion].filter(valorClinico).join(' '))}</b>${detalle?`<small>${esc(detalle)}</small>`:''}</div>`;
      }).filter(Boolean).join('');

      if(!cuerpo) return '';
      const extra = miniDatos([
        ['Fecha de emisión',fechaVista(r.fecha_receta || r.fecha_emision || r.creado_en)],
        ['Profesional',r.nombre_medico || r.medico_nombre]
      ]);
      return `<div class="aih-recipe"><h4>${esc(validas.length>1 ? `Receta ${idx+1}` : 'Receta médica')} ${selloFirma('RECETA',r.id_receta)}</h4>${extra}<div class="aih-med-list">${cuerpo}</div></div>`;
    }).filter(Boolean).join('');

    return recetasHtml ? `<section class="aih-module"><h3 class="aih-module-title">Recetas asociadas</h3>${recetasHtml}</section>` : '';
  }

  function renderRecomendaciones(r){
    if(!r) return '';
    const detalle = parseJSON(r.detalle_json,{}) || {};
    const partes = [];

    const campos = [
      ['Recomendaciones',primer(detalle.recomendaciones_generales,detalle.recomendaciones,r.recomendaciones_generales,r.recomendaciones,r.detalle)],
      ['Cuidados',primer(detalle.cuidados,detalle.cuidados_generales,detalle.dieta,r.cuidados)],
      ['Signos de alarma',primer(detalle.signos_alarma,detalle.alertas,r.signos_alarma),'aih-danger'],
      ['Signos de posible infección',primer(detalle.signos_infeccion,detalle.infeccion,r.signos_infeccion),'aih-danger'],
      ['Seguimiento recomendado',primer(detalle.seguimiento,r.seguimiento,r.proximo_control)]
    ];

    campos.forEach(([titulo,v,clase])=>{
      const c = contenidoEstructurado(v,{excluirClaves:[/estado/,/interno/]});
      if(c) partes.push(bloque(titulo,c,clase || ''));
    });

    return partes.length ? `<section class="aih-module"><h3 class="aih-module-title">Recomendaciones ${selloFirma('RECOMENDACION',r.id_recomendacion)}</h3>${partes.join('')}</section>` : '';
  }

  function renderCertificados(lista){
    const validos = (lista || []).filter(r=>{
      if(/(anulad|cancelad|eliminad)/.test(norm(r?.estado))) return false;
      const d = parseJSON(r?.detalle_json,{}) || {};
      return [r?.tipo_certificado,d?.tipo_certificado,r?.motivo,d?.dias_reposo,r?.dias_reposo]
        .some(v=>valorClinico(v));
    });
    if(!validos.length) return '';

    const items = validos.map(r=>{
      const d = parseJSON(r.detalle_json,{}) || {};
      const titulo = primer(r.tipo_certificado,d.tipo_certificado,r.motivo);
      if(!valorClinico(titulo)) return '';
      const meta = [
        fechaVista(r.fecha_emision || r.fecha_certificado || r.creado_en),
        valorClinico(d.dias_reposo || r.dias_reposo) ? `${txt(d.dias_reposo || r.dias_reposo)} día(s) de reposo` : ''
      ].filter(valorClinico).join(' · ');
      /* 2.5.0: resumen corto del certificado (diagnóstico y fechas de reposo) y su estado de firma. */
      const dxs = (Array.isArray(d.diagnosticos) ? d.diagnosticos : [])
        .map(x=>[cieConPunto(x && (x.codigo_cie10 || x.codigo)), txt(x && (x.descripcion || x.diagnostico))].filter(valorClinico).join(' — '))
        .filter(valorClinico);
      const resumen = [
        dxs.length ? `Diagnóstico: ${dxs.join('; ')}` : '',
        valorClinico(d.reposo_desde) ? `Desde ${fechaVista(d.reposo_desde)}${valorClinico(d.reposo_hasta)?` hasta ${fechaVista(d.reposo_hasta)}`:''}` : '',
        valorClinico(d.observaciones || r.observaciones) ? txt(d.observaciones || r.observaciones) : ''
      ].filter(valorClinico).join(' · ');
      /* 2.5.3: resumen corto; el texto completo está en el certificado. */
      const resumenCorto = resumen.length > 240 ? resumen.slice(0, 237).replace(/\s+\S*$/,'') + '…' : resumen;
      return `<li><b>${esc(titulo)} ${selloFirma('CERTIFICADO',r.id_certificado)}</b>${meta?`<small>${esc(meta)}</small>`:''}${resumenCorto?`<small>${esc(resumenCorto)}</small>`:''}</li>`;
    }).filter(Boolean).join('');

    return items ? `<section class="aih-module"><h3 class="aih-module-title">Certificados emitidos</h3><ul class="aih-list aih-doc-list">${items}</ul></section>` : '';
  }

  function renderDocumentos(lista){
    const validos = (lista || []).filter(r=>
      !/(anulad|cancelad|eliminad)/.test(norm(r?.estado || r?.estado_documento)) &&
      [r?.nombre_documento,r?.archivo_nombre,r?.nombre_archivo,r?.titulo,r?.categoria,r?.tipo_documento].some(v=>valorClinico(v))
    );
    if(!validos.length) return '';

    const items = validos.map(r=>{
      const nombre = primer(r.nombre_documento,r.archivo_nombre,r.nombre_archivo,r.titulo,r.categoria);
      if(!valorClinico(nombre)) return '';
      const meta = [
        primer(r.categoria,r.tipo_documento),
        fechaVista(r.fecha_documento || r.fecha_atencion || r.creado_en)
      ].filter(valorClinico).join(' · ');
      return `<li><b>${esc(nombre)}</b>${meta?`<small>${esc(meta)}</small>`:''}</li>`;
    }).filter(Boolean).join('');

    return items ? `<section class="aih-module"><h3 class="aih-module-title">Documentos clínicos asociados</h3><ul class="aih-list aih-doc-list">${items}</ul></section>` : '';
  }

  /* 2.6.0 · RECETA, ÓRDENES, RECOMENDACIONES Y CERTIFICADOS IGUAL QUE EN LA VISTA
     INTEGRAL (mismo dibujo, vista_integral.js). Los firmados se ven firmados después
     de dibujar (marcarFirmadosEnInforme). Si la vista no está cargada o falla,
     devuelve '' y el informe usa su dibujo de antes. */
  function documentosComoVista(d){
    const api = window.AurosanaxVistaIntegral;
    const a = d?.atencion || {};
    const id = txt(a.id_atencion);
    if(!id || !api || typeof api.documentosAtencionHTML !== 'function') return '';
    try{
      const recetas = (d.recetas || []).filter(r=>{
        if(/(anulad|cancelad|eliminad)/.test(norm(r?.estado || r?.estado_receta))) return false;
        return parseMedicamentos(r?.medicamento || r?.medicamentos || r?.receta_medica).length > 0;
      });
      let recomendaciones = arr(d.recomendacionesLista);
      if(!recomendaciones.length && d.recomendaciones && txt(d.recomendaciones.id_recomendacion)) recomendaciones = [d.recomendaciones];
      const html = api.documentosAtencionHTML({
        atencion:a, recetas, recomendaciones, ordenes:arr(d.ordenes),
        certificados:(d.certificados || []).filter(r=>!/(anulad|cancelad|eliminad)/.test(norm(r?.estado))),
        configuracion:configuracionInforme || {}
      });
      return html ? `<section class="aih-module aih-vista-docs" data-iasyn-atencion="${esc(id)}">${html}</section>` : '';
    }catch(e){
      console.warn(MODULO,'Documentos en formato de la vista no disponibles; se usa el formato anterior.',e);
      return '';
    }
  }
  /* Después de dibujar: órdenes con su documento oficial y sellos «Firmado ✓ / Pendiente»
     con el PDF firmado visible (mismo visor que la vista integral). Solo pantalla. */
  function marcarFirmadosEnInforme(){
    const raiz = document.getElementById('aihPreviewDocument');
    if(!raiz) return;
    try{
      const api = window.AurosanaxVistaIntegral;
      if(api && typeof api.embeberOrdenesOficiales === 'function'){
        const ordenes = [];
        (state.datos?.atenciones || []).forEach(d=>arr(d.ordenes).forEach(o=>ordenes.push(o)));
        api.embeberOrdenesOficiales(raiz, ordenes);
      }
    }catch(e){ console.warn(MODULO,'Órdenes oficiales en el informe:',e); }
    try{
      if(Array.isArray(firmadosInforme) && typeof window.iasynSellarDocumentos === 'function'){
        window.iasynSellarDocumentos(raiz, firmadosInforme);
      }
    }catch(e){ console.warn(MODULO,'Sellos de firma en el informe:',e); }
  }

  /* ========================================================================
     ATENCIÓN - no se inventa texto cuando no existe contenido clínico
  ======================================================================== */
  function renderAtencion(d, numero, medicos){
    const a = d.atencion || {};
    const medico = medicoDeAtencion(a,medicos);
    const fecha = fechaVista(a.fecha_atencion || a.fecha_consulta || a.fecha);
    const hora = horaVista(a.hora_atencion || a.hora_consulta || a.hora);

    const contenido = [
      renderAnamnesis(d.anamnesis),
      renderExamen(d.examen,d.preatencion),
      renderObstetricia(d.obstetricia),
      renderGinecologia(d.ginecologia),
      renderEstetica(d.estetica),
      renderDiagnosticos(d.diagnosticos),
      renderPlan(d.plan),
      documentosComoVista(d) || [
        renderRecetas(d.recetas),
        renderRecomendaciones(d.recomendaciones),
        renderCertificados(d.certificados)
      ].filter(Boolean).join(''),
      renderDocumentos(d.documentos)
    ].filter(Boolean).join('');

    if(!contenido){
      state.excluidos.atencionesSinContenido += 1;
      return '';
    }

    /* Fecha y hora permanecen en la cabecera documental; no se duplican abajo. */
    const cabecera = miniDatos([
      ['Tipo de atención',a.tipo_atencion || a.tipo],
      ['Especialidad',medico.especialidad],
      ['Profesional',medico.nombre],
      ['Estado',a.estado_atencion || a.estado]
    ]);

    return `<article class="aih-attention">
      <div class="aih-attention-head">
        <div class="aih-attention-index">${esc(a.numero_consulta || a.consulta || numero)}</div>
        <div class="aih-attention-title">
          <span class="aih-attention-kicker">Atención clínica · Consulta N.º ${esc(a.numero_consulta || a.consulta || numero)}</span>
          <h2>${esc(fecha || 'Atención clínica')}${hora?` <small>· ${esc(hora)}</small>`:''}</h2>
        </div>
      </div>
      ${cabecera}
      ${contenido}
    </article>`;
  }

  /* ========================================================================
     EVOLUTIVOS / ASOCIADOS
  ======================================================================== */
  function renderBioimpedancia(lista){
    const registros = (lista || []).filter(r=>{
      return [r?.peso_kg,r?.peso,r?.imc,r?.porcentaje_grasa,r?.grasa_corporal,r?.masa_muscular,r?.musculo,r?.porcentaje_agua,r?.agua_corporal]
        .some(v=>valorClinico(v));
    }).sort((a,b)=>{
      const ta = timestampClinico(a?.fecha || a?.fecha_registro || a?.creado_en);
      const tb = timestampClinico(b?.fecha || b?.fecha_registro || b?.creado_en);
      if(ta !== tb) return ta-tb;
      return txt(a?.fecha || a?.fecha_registro || a?.creado_en).localeCompare(txt(b?.fecha || b?.fecha_registro || b?.creado_en));
    });

    if(!registros.length) return '';

    const columnas = [
      ['Peso',r=>primer(r.peso_kg,r.peso)],
      ['IMC',r=>r.imc],
      ['Grasa corporal',r=>primer(r.porcentaje_grasa,r.grasa_corporal)],
      ['Masa muscular',r=>primer(r.masa_muscular,r.musculo)],
      ['Agua',r=>primer(r.porcentaje_agua,r.agua_corporal)]
    ].filter(([,fn])=>registros.some(r=>valorClinico(fn(r))));

    const filas = registros.map(r=>{
      const f = fechaVista(r.fecha || r.fecha_registro || r.creado_en);
      return `<tr><td>${esc(f)}</td>${columnas.map(([,fn])=>`<td>${esc(valorClinico(fn(r))?fn(r):'')}</td>`).join('')}</tr>`;
    }).join('');

    return `<section class="aih-major"><h2>Evolución corporal / Bioimpedancia</h2><div class="aih-table-wrap"><table class="aih-table"><thead><tr><th>Fecha</th>${columnas.map(([t])=>`<th>${esc(t)}</th>`).join('')}</tr></thead><tbody>${filas}</tbody></table></div></section>`;
  }

  function resumenAsociados(titulo, lista, campos){
    const items = (lista || []).map(r=>{
      const nombre = primer(...campos.map(k=>r?.[k]));
      if(!valorClinico(nombre)) return '';
      const meta = [
        fechaVista(r.fecha || r.fecha_atencion || r.fecha_procedimiento || r.creado_en),
        valorClinico(r.estado) && !/^(activo|registrado)$/i.test(txt(r.estado)) ? r.estado : ''
      ].filter(valorClinico).join(' · ');
      return `<li><b>${esc(nombre)}</b>${meta?`<small>${esc(meta)}</small>`:''}</li>`;
    }).filter(Boolean).join('');

    return items ? `<section class="aih-major"><h2>${esc(titulo)}</h2><ul class="aih-list aih-doc-list">${items}</ul></section>` : '';
  }

  function renderRegistrosSinAtencion(globales){
    const s = globales?.sinAtencion || {};
    const partes = [];

    const vitales = signosVitales(null,s.preatenciones || []);
    const pre = vitales.length
      ? `<section class="aih-module"><h3 class="aih-module-title">Signos vitales no vinculados a una atención</h3>${miniDatos(vitales)}</section>`
      : '';
    const obs = renderObstetricia(s.obstetricia || []);
    const gin = renderGinecologia(s.ginecologia || []);
    const est = renderEstetica(s.estetica || [],{mostrarFecha:true});
    const rec = renderRecetas(s.recetas || []);

    [pre,obs,gin,est,rec].filter(Boolean).forEach(x=>partes.push(x));
    if(!partes.length) return '';

    return `<section class="aih-major aih-associated"><h2>Otros registros clínicos del paciente</h2><p class="aih-associated-note">Registros clínicos del expediente que pertenecen al paciente, pero no están vinculados a una atención específica. Se presentan por separado y no se atribuyen a ninguna consulta.</p>${partes.join('')}</section>`;
  }

  function renderEvolutivos(globales){
    const secciones = [];
    const bio = renderBioimpedancia(globales.bioimpedancia);
    if(bio) secciones.push(bio);

    const proc = resumenAsociados('Procedimientos asociados',globales.procedimientos,['nombre_procedimiento','procedimiento','tipo_procedimiento']);
    const seg = resumenAsociados('Seguimientos asociados',globales.seguimientos,['tipo_seguimiento','motivo','mensaje']);
    const cons = resumenAsociados('Consentimientos asociados',globales.consentimientos,['tipo_consentimiento','nombre_consentimiento','procedimiento']);
    [proc,seg,cons].filter(Boolean).forEach(x=>secciones.push(x));

    return secciones.join('');
  }

  /* ========================================================================
     VALIDACIÓN GOLD STANDARD
  ======================================================================== */
  function validarModelo(modelo){
    const idsCrudos = modelo.atenciones.map(x=>txt(x.atencion?.id_atencion));
    const idsPresentes = idsCrudos.filter(Boolean);
    const unicos = new Set(idsPresentes);
    const problemas = [];
    const advertencias = [];
    /*
      V2.4: se conserva el campo por compatibilidad del diagnóstico público,
      pero ya no se exige un profesional institucional fijo para emitir el
      resumen histórico. El profesional clínico sigue perteneciendo a cada
      atención mediante su id_medico.
    */
    const faltantesDocumentales = [];

    if(!modelo.paciente?.id_paciente) problemas.push('Falta id_paciente del paciente.');
    if(idsCrudos.some(x=>!x)) problemas.push('Existe una atención sin id_atencion.');
    if(idsPresentes.length !== unicos.size) problemas.push('Existen id_atencion duplicados.');

    const fallosCriticos = Object.entries(state.fuentes)
      .filter(([,f])=>f?.critica === true && f?.ok !== true)
      .map(([clave,f])=>`${clave}: ${f?.error || 'fuente no verificada'}`);

    const respaldosLocales = Object.entries(state.fuentes)
      .filter(([,f])=>f?.respaldo_local === true)
      .map(([clave])=>clave);

    /*
      Los contadores técnicos permanecen disponibles en diagnostico().
      No se convierten en alertas clínicas visibles porque "sin pertenencia"
      puede corresponder legítimamente a filas de otros pacientes recibidas en
      colecciones globales, y "sin atención" puede ser un registro histórico
      válido que no debe atribuirse artificialmente a una consulta.
    */

    let estado = 'VALIDADO';
    if(problemas.length) estado = 'ERROR_INTEGRIDAD';
    else if(fallosCriticos.length || respaldosLocales.length) estado = 'INCOMPLETO';

    return {
      estado,
      valido:estado === 'VALIDADO',
      pdfPermitido:estado === 'VALIDADO',
      problemas,
      advertencias,
      fallosCriticos,
      respaldosLocales,
      faltantesDocumentales,
      resumen:{
        atenciones:modelo.atenciones.length,
        ids_unicos:unicos.size,
        diagnosticos:modelo.atenciones.reduce((n,x)=>n+(x.diagnosticos?.length||0),0),
        recetas:modelo.atenciones.reduce((n,x)=>n+(x.recetas?.length||0),0),
        documentos:modelo.atenciones.reduce((n,x)=>n+(x.documentos?.length||0),0),
        obstetricia:modelo.atenciones.reduce((n,x)=>n+(x.obstetricia?.length||0),0),
        fuentes_no_verificadas:fallosCriticos.length,
        respaldos_locales:respaldosLocales.length,
        faltantes_documentales:0
      }
    };
  }

  /* ========================================================================
     CONSTRUCCIÓN DOCUMENTAL PREMIUM / PERFIL LEGAL BAJO
  ======================================================================== */
  function ahoraGuayaquil(){
    return new Intl.DateTimeFormat('es-EC',{
      timeZone:'America/Guayaquil',
      year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false
    }).format(new Date());
  }

  /* ========================================================================
     2.24.0 · RESUMEN DEL PACIENTE (arriba del informe, como el resumen IPS):
     alergias primero (o «Sin alergias conocidas» / «No registrado»), diagnósticos
     recientes, medicación, último control de signos vitales con su fecha y
     embarazo actual. Sale de los MISMOS datos ya leídos para el informe.
  ======================================================================== */
  function atencionesRecientes(modelo){
    return (modelo?.atenciones || []).slice().sort((x,y)=>timestampAtencion(y?.atencion) - timestampAtencion(x?.atencion));
  }
  function fechaDe(d){
    const a = d?.atencion || {};
    return fechaVista(a.fecha_atencion || a.fecha_consulta || a.fecha);
  }
  function resumenPacienteInformeHTML(modelo){
    try{
      const R = window.iasynResumenPaciente;
      if(!R || typeof R.html !== 'function') return '';
      const historia = modelo?.historia || {};
      const recientes = atencionesRecientes(modelo);

      const alergias = R.alergias([historia.alergias, modelo?.paciente?.alergias]);

      /* Diagnósticos: los de las 3 consultas más recientes que tengan, sin repetir. */
      const dx = []; const vistosDx = new Set(); let consultasDx = 0;
      for(const d of recientes){
        const validos = (d.diagnosticos || []).filter(x=>{
          if(/(anulad|eliminad|inactiv|cancelad)/.test(norm(x?.estado || x?.estado_registro))) return false;
          return [x?.codigo_cie10,x?.cie10,x?.codigo,x?.diagnostico,x?.descripcion,x?.nombre,x?.nombre_diagnostico].some(v=>valorClinico(v));
        });
        if(!validos.length) continue;
        consultasDx++;
        validos.forEach(x=>{
          const codigo = cieConPunto(x.codigo_cie10 || x.cie10 || x.codigo);
          const desc = txt(x.diagnostico || x.descripcion || x.nombre || x.nombre_diagnostico);
          const titulo = [codigo,desc].filter(valorClinico).join(' — ');
          const k = norm(codigo || desc);
          if(!titulo || vistosDx.has(k)) return;
          vistosDx.add(k);
          const tipo = valorClinico(x.tipo_diagnostico || x.tipo || x.clasificacion) ? txt(x.tipo_diagnostico || x.tipo || x.clasificacion) : '';
          dx.push({titulo, detalle:[tipo, fechaDe(d)].filter(Boolean).join(' · ')});
        });
        if(consultasDx >= 3 || dx.length >= 6) break;
      }

      /* Medicación: la receta más reciente + la medicación habitual de Antecedentes. */
      const meds = []; const vistosM = new Set();
      for(const d of recientes){
        const recetas = (d.recetas || []).filter(r=>!/(anulad|cancelad|eliminad)/.test(norm(r?.estado || r?.estado_receta)));
        let alguno = false;
        recetas.forEach(r=>{
          parseMedicamentos(r.medicamento || r.medicamentos || r.receta_medica).forEach(m=>{
            const titulo = typeof m === 'string' ? txt(m) : (m.texto ? txt(m.texto) : [txt(m.med || m.medicamento || m.nombre), txt(m.pres || m.presentacion)].filter(valorClinico).join(' '));
            const k = norm(titulo);
            if(!valorClinico(titulo) || vistosM.has(k)) return;
            vistosM.add(k); alguno = true;
            const det = typeof m === 'object' ? [txt(m.frec || m.frecuencia), txt(m.dur || m.duracion)].filter(valorClinico).join(' · ') : '';
            meds.push({titulo, detalle:[det, 'receta del '+fechaDe(d)].filter(Boolean).join(' · ')});
          });
        });
        if(alguno) break;
      }
      const extraer = helperAntecedente('auroExtraerItemsAntecedentePremium');
      if(extraer && valorClinico(historia.medicacion_actual)){
        try{
          (extraer(historia.medicacion_actual,'medicacion') || []).forEach(x=>{
            const titulo = txt(x?.titulo); const k = norm(titulo);
            if(!titulo || vistosM.has(k)) return;
            vistosM.add(k);
            meds.push({titulo, detalle:[txt(x?.detalle),'habitual'].filter(Boolean).join(' · ')});
          });
        }catch(_e){}
      }

      /* Último control con signos vitales. */
      let vitales = null;
      for(const d of recientes){
        const ex = d.examen || {}; const pre = ultimoRegistro(d.preatencion) || {};
        const el = (claves)=> vital(ex,claves) || vital(pre,claves);
        const items = [
          ['Presión arterial', el(['presion_arterial','pa'])],
          ['FC', el(['frecuencia_cardiaca','fc'])],
          ['Peso', el(['peso_kg','peso'])],
          ['Talla', el(['talla_cm','talla'])],
          ['IMC', el(['imc'])],
          ['Temperatura', el(['temperatura'])],
          ['SatO₂', el(['saturacion','spo2'])],
          ['FR', el(['frecuencia_respiratoria','fr'])]
        ].filter(([,v])=>valorClinico(v));
        if(items.length){
          const hora = horaVista(d?.atencion?.hora_atencion || d?.atencion?.hora_consulta || d?.atencion?.hora);
          vitales = {fecha:'Control del '+[fechaDe(d),hora].filter(Boolean).join(' · '), items};
          break;
        }
      }

      /* Embarazo actual: último registro obstétrico con FPP no vencida hace más de 3 semanas. */
      let embarazo = null;
      for(const d of recientes){
        const r = ultimoRegistro(d.obstetricia);
        if(!r) continue;
        const o = {obstetricia:true,ceroVacio:true};
        const fppIso = fechaISO(r.fpp);
        if(fppIso){
          const limite = new Date(Date.now() - 21*86400000).toISOString().slice(0,10);
          if(fppIso < limite) break;
        }
        const sg = [
          valorClinico(r.edad_gestacional_semanas,o) ? `${txt(r.edad_gestacional_semanas)} sem` : '',
          valorClinico(r.edad_gestacional_dias,o) ? `${txt(r.edad_gestacional_dias)} d` : ''
        ].filter(Boolean).join(' + ');
        const fum = valorClinico(r.fum || r.fur,o) ? fechaVista(r.fum || r.fur) : '';
        const fpp = valorClinico(r.fpp,o) ? fechaVista(r.fpp) : '';
        if(sg || fum || fpp) embarazo = {sg, fum, fpp, fecha:'Control del '+fechaDe(d)};
        break;
      }

      return R.html({
        alergias, dx, meds, vitales, embarazo,
        titulo:'Resumen del paciente',
        nota:'Resumen a la fecha de emisión, armado con los registros del expediente. El detalle de cada consulta está más abajo.'
      });
    }catch(error){
      console.warn(MODULO,'No se pudo armar el resumen del paciente.',error);
      return '';
    }
  }

  /* 2.24.0 · Quién emite el informe (sesión + datos del médico si coincide) y código de control. */
  function emisorInforme(modelo){
    const R = window.iasynResumenPaciente;
    const e = R && typeof R.emisor === 'function' ? R.emisor() : {nombre:'',rol:'',id_medico:''};
    const m = (modelo?.medicos || []).find(x=>e.id_medico && txt(x?.id_medico || x?.id || x?.codigo) === e.id_medico)
      || (modelo?.medicos || []).find(x=>e.nombre && norm(nombreCompleto(x)) === norm(e.nombre)) || null;
    const especialidad = m ? txt(m.especialidad_principal || m.especialidad || m.especialidad_medica) : '';
    const registro = m ? [txt(m.registro_msp || m.msp || m.registro_profesional) ? 'Reg. MSP '+txt(m.registro_msp || m.msp || m.registro_profesional) : '',
      txt(m.registro_senescyt || m.senescyt) ? 'SENESCYT '+txt(m.registro_senescyt || m.senescyt) : ''].filter(Boolean).join(' · ') : '';
    return {
      nombre:(m && nombreCompleto(m)) || e.nombre,
      cargo:especialidad || (e.rol ? e.rol.charAt(0) + e.rol.slice(1).toLowerCase() : ''),
      registro
    };
  }
  function codigoInforme(modelo, numeroVisible){
    const R = window.iasynResumenPaciente;
    if(!R || typeof R.codigo !== 'function') return '';
    const ids = (modelo?.atenciones || []).map(d=>txt(d?.atencion?.id_atencion)).join(',');
    return R.codigo('HIS',[modelo?.paciente?.id_paciente, modelo?.paciente?.id_historia, ids, numeroVisible, ahoraGuayaquil().slice(0,10)].join('|'));
  }

  function construirDocumento(modelo){
    const inst = modelo.institucion;
    const p = modelo.paciente;
    const generado = ahoraGuayaquil();

    state.excluidos.atencionesSinContenido = 0;
    let numeroVisible = 0;
    const fechasVisibles = [];
    const atencionesHtml = modelo.atenciones.map(d=>{
      const html = renderAtencion(d,numeroVisible+1,modelo.medicos);
      if(html){
        numeroVisible += 1;
        const rawFecha = d?.atencion?.fecha_atencion || d?.atencion?.fecha_consulta || d?.atencion?.fecha;
        const iso = fechaISO(rawFecha);
        const vista = fechaVista(rawFecha);
        if(iso && vista) fechasVisibles.push({iso,vista});
      }
      return html;
    }).filter(Boolean).join('');

    const fechasOrdenadas = fechasVisibles.slice().sort((a,b)=>a.iso.localeCompare(b.iso));
    const periodo = !fechasOrdenadas.length
      ? ''
      : fechasOrdenadas.length === 1
        ? fechasOrdenadas[0].vista
        : `${fechasOrdenadas[0].vista} – ${fechasOrdenadas[fechasOrdenadas.length-1].vista}`;

    const cabPaciente = miniDatos([
      ['Documento',p.documento],
      ['Fecha de nacimiento',fechaVista(p.fecha_nacimiento)],
      ['Edad',p.edad],
      ['Sexo',p.sexo],
      ['Historia clínica',p.id_historia],
      ['Teléfono',p.telefono],
      ['Correo',p.correo]
    ]);

    const resumenDocumento = miniDatos([
      ['Periodo documentado',periodo],
      ['Atenciones incluidas',numeroVisible ? String(numeroVisible) : ''],
      ['Fecha de emisión',generado]
    ]);

    const codigoDoc = codigoInforme(modelo,numeroVisible);
    const emisorDoc = emisorInforme(modelo);
    const leyendaLopdp = window.iasynResumenPaciente?.leyenda || '';
    state.codigoDocumento = codigoDoc;

    const nota = `El presente Informe Clínico Histórico constituye un resumen longitudinal generado a partir de los registros clínicos persistidos disponibles en el expediente electrónico al momento de su emisión. La información se presenta respetando su asociación con las atenciones y documentos clínicos fuente correspondientes. Este resumen no sustituye los registros originales que integran la Historia Clínica.`;

    return `<div class="aih-doc">
      <div class="aih-topline">
        <div class="aih-confidential">CONFIDENCIAL</div>
        <div class="aih-doc-code">${codigoDoc ? `Código ${esc(codigoDoc)}` : 'Documento clínico'}</div>
      </div>

      <header class="aih-header">
        <div class="aih-legal">
          <h1>Informe clínico histórico</h1>
          <p>Resumen longitudinal del expediente clínico</p>
          ${valorClinico(inst.razon_social)?`<small>${esc(inst.razon_social)}${valorClinico(inst.ruc)?` · RUC ${esc(inst.ruc)}`:''}</small>`:(valorClinico(inst.ruc)?`<small>RUC ${esc(inst.ruc)}</small>`:'')}
        </div>
        <div class="aih-brand">
          ${inst.logo ? `<img src="${esc(inst.logo)}" alt="" onerror="this.hidden=true;this.removeAttribute('src')">` : ''}
          <div><b>${esc(inst.nombre_comercial)}</b>${valorClinico(inst.subtitulo)?`<span>${esc(inst.subtitulo)}</span>`:''}</div>
        </div>
      </header>

      <section class="aih-patient">
        <div class="aih-patient-name"><span>Paciente</span><h2>${esc(p.nombre || 'Paciente')}</h2></div>
        ${cabPaciente}
      </section>

      ${resumenDocumento ? `<section class="aih-document-summary">${resumenDocumento}</section>` : ''}

      ${/* 2.24.0: resumen arriba retirado por pedido del dueño (11/12): se conserva el orden original. */''}

      ${renderAntecedentes(modelo.historia)}

      ${atencionesHtml ? `<section class="aih-major aih-timeline"><div class="aih-major-heading"><span>Curso clínico</span><h2>Historial cronológico de atenciones</h2></div>${atencionesHtml}</section>` : ''}
      ${renderRegistrosSinAtencion(modelo.globales)}
      ${renderEvolutivos(modelo.globales)}

      <section class="aih-note"><b>Nota documental</b><p>${esc(nota)}</p></section>

      <section class="aih-emision">
        <div class="aih-emision-firma">
          <div class="aih-emision-linea"></div>
          <b>${esc(emisorDoc.nombre || 'Profesional responsable')}</b>
          ${emisorDoc.cargo ? `<span>${esc(emisorDoc.cargo)}</span>` : ''}
          ${emisorDoc.registro ? `<span>${esc(emisorDoc.registro)}</span>` : ''}
          <small>Emite el informe · firma y sello</small>
        </div>
        <div class="aih-emision-datos">
          <div><span>Fecha de emisión</span><b>${esc(generado)}</b></div>
          ${codigoDoc ? `<div><span>Código de control</span><b class="aih-cod">${esc(codigoDoc)}</b></div>` : ''}
          ${leyendaLopdp ? `<p>${esc(leyendaLopdp)}</p>` : ''}
        </div>
      </section>

      <footer class="aih-footer-doc">
        <div>
          <b>${esc(inst.nombre_comercial)}</b>
          ${valorClinico(inst.direccion)?`<span>${esc(inst.direccion)}</span>`:''}
          ${valorClinico(inst.telefono)?`<span>${esc(inst.telefono)}</span>`:''}
        </div>
        <div>
          <span>Emitido: ${esc(generado)}</span>
          <span>Atenciones con contenido clínico incluidas: ${numeroVisible}</span>
          ${codigoDoc ? `<span>Código de control: ${esc(codigoDoc)}</span>` : ''}
        </div>
      </footer>

      <div class="aih-running-footer">${esc(p.nombre || '')}${valorClinico(p.id_historia)?` · HC ${esc(p.id_historia)}`:''} · Documento clínico confidencial</div>
    </div>`;
  }

  /* ========================================================================
     CSS DOCUMENTAL PREMIUM, LIMPIO Y A4
  ======================================================================== */
  function cssDocumento(){
    return `
      :root{--aih-primary:#7a174f;--aih-primary-2:#a52a6a;--aih-primary-soft:#fbf6f9;--aih-text:#18212f;--aih-muted:#687386;--aih-line:#dfe4ea;--aih-line-soft:#edf0f3;--aih-danger:#9f1239;--aih-paper:#fff}
      *{box-sizing:border-box}
      html{background:#e9edf2}
      body{margin:0;background:#e9edf2;color:var(--aih-text);font-family:Arial,Helvetica,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      .aih-doc{width:210mm;min-height:297mm;margin:18px auto;background:var(--aih-paper);padding:10mm 12mm 15mm;box-shadow:0 12px 38px rgba(15,23,42,.13);position:relative;font-size:10px;line-height:1.42}

      .aih-topline{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:7px}
      .aih-confidential{display:inline-flex;align-items:center;border:1px solid #b4233c;color:#9f1239;font-size:7.5px;font-weight:900;letter-spacing:.16em;padding:3px 7px;border-radius:4px}
      .aih-doc-code{font-size:7.4px;color:#94a3b8;text-transform:uppercase;letter-spacing:.08em;font-weight:800;text-align:right}

      .aih-header{display:flex;justify-content:space-between;gap:20px;align-items:flex-start;border-top:2px solid var(--aih-primary);border-bottom:1px solid var(--aih-line);padding:9px 0 8px}
      .aih-legal{min-width:0;flex:1 1 auto}.aih-legal h1{font-size:15.5px;margin:0;color:#111827;line-height:1.15}.aih-legal p{font-size:9.5px;margin:3px 0 0;color:#475569}.aih-legal small{display:block;font-size:8px;color:#7b8798;margin-top:2px}
      .aih-brand{display:flex;gap:8px;align-items:center;text-align:right;justify-content:flex-end;max-width:47%;min-width:0}.aih-brand img{width:38px;height:38px;object-fit:contain}.aih-brand b{display:block;font-size:12.2px;color:var(--aih-primary);line-height:1.15}.aih-brand span{display:block;font-size:8px;color:#7b8798;margin-top:2px;line-height:1.25}

      .aih-document-title{text-align:left;padding:13px 0 10px;border-bottom:1px solid var(--aih-line-soft)}
      .aih-document-title>span{font-size:7.6px;color:#8a516f;text-transform:uppercase;letter-spacing:.11em;font-weight:900}
      .aih-document-title h2{font-size:18px;margin:3px 0 1px;color:#111827;letter-spacing:.012em;line-height:1.14}
      .aih-document-title p{font-size:9.5px;color:#6b7280;margin:0}

      .aih-patient{padding:10px 0 8px;margin:0;border-bottom:1px solid var(--aih-line)}
      .aih-patient-name{display:flex;align-items:baseline;gap:9px;margin-bottom:5px}.aih-patient-name span{font-size:7.5px;text-transform:uppercase;color:#8a516f;font-weight:900;letter-spacing:.09em}.aih-patient-name h2{font-size:15px;margin:0;color:#111827;line-height:1.25}
      .aih-document-summary{margin:0;padding:6px 0 8px;border-bottom:1px solid var(--aih-line);background:linear-gradient(90deg,#fff,var(--aih-primary-soft),#fff)}

      /* Distribución fluida: el último dato crece y no deja celdas vacías. */
      .aih-mini-grid{display:flex;flex-wrap:wrap;gap:0 12px;align-items:stretch}
      .aih-mini{flex:1 1 145px;min-width:0;border-bottom:1px solid var(--aih-line-soft);padding:4px 1px 5px}
      .aih-mini span{display:block;font-size:8.2px;text-transform:uppercase;color:#7a174f;font-weight:900;letter-spacing:.035em;margin-bottom:2px}
      .aih-mini b{display:block;font-size:9.5px;line-height:1.35;overflow-wrap:anywhere;color:#222b38}
      .aih-document-summary .aih-mini{border-bottom:0;padding-top:3px;padding-bottom:3px}

      .aih-major{margin:13px 0 0}
      .aih-major>h2,.aih-signature>h2{font-size:12.7px;color:#1f2937;margin:0 0 7px;border-bottom:1px solid #d8c3cf;padding:0 0 5px;font-weight:900}
      .aih-major-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:10px;border-bottom:1px solid #d8c3cf;padding-bottom:5px;margin-bottom:8px}
      .aih-major-heading span{font-size:8.2px;color:var(--aih-primary);text-transform:uppercase;letter-spacing:.075em;font-weight:900;white-space:nowrap}
      .aih-major-heading h2{font-size:12.8px;color:#1f2937;margin:0;font-weight:900;text-align:right}

      /* Antecedentes: grupos sin reserva de espacio y tarjetas fluidas. */
      .aih-ant-group{margin:0;padding:7px 0;border-bottom:1px solid var(--aih-line-soft)}
      .aih-ant-group:last-child{border-bottom:0}
      .aih-ant-group>h3{font-size:9.3px;margin:0 0 5px;color:#4a3240;text-transform:uppercase;letter-spacing:.035em;font-weight:900}
      .aih-ant-grid{display:flex;flex-wrap:wrap;gap:5px}
      .aih-ant-item{flex:1 1 180px;min-width:0;border-left:2px solid #d9b5c9;background:#fcfbfc;padding:5px 7px;break-inside:avoid;page-break-inside:avoid}
      .aih-ant-item-wide{flex-basis:100%}
      .aih-ant-item b{display:block;font-size:9.4px;line-height:1.3;color:#1f2937;overflow-wrap:anywhere}
      .aih-ant-item span{display:block;font-size:8.5px;line-height:1.38;color:#5f6b7b;margin-top:2px;white-space:normal;overflow-wrap:anywhere}
      .aih-ant-alert>h3{color:var(--aih-danger)}.aih-ant-alert .aih-ant-item{border-left-color:#e11d48;background:#fffafa}

      .aih-attention{margin:0 0 11px;border-top:1px solid #cfd6df;border-bottom:1px solid #e6eaf0;padding:0 0 10px;break-inside:auto;page-break-inside:auto}
      .aih-attention:first-of-type{border-top:0}
      .aih-attention-head{display:flex;align-items:center;gap:9px;background:linear-gradient(90deg,var(--aih-primary-soft),#fff 72%);border-left:3px solid var(--aih-primary);padding:7px 8px;margin-bottom:5px}
      .aih-attention-index{width:25px;height:25px;flex:0 0 25px;border-radius:50%;display:grid;place-items:center;background:#fff;border:1px solid #d8c3cf;color:var(--aih-primary);font-size:9px;font-weight:900}
      .aih-attention-title{min-width:0}.aih-attention-kicker{display:block;font-size:8.1px;text-transform:uppercase;letter-spacing:.06em;color:var(--aih-primary);font-weight:900;margin-bottom:2px}
      .aih-attention-head h2{font-size:11.7px;margin:0;color:#111827;line-height:1.2}.aih-attention-head h2 small{font-size:9.2px;color:#64748b;font-weight:700}
      .aih-attention>.aih-mini-grid{padding:0 4px 3px}

      .aih-module{margin:8px 4px 0;padding-top:7px;border-top:1px solid var(--aih-line-soft)}
      .aih-module-title{font-size:10.3px;color:#2d3748;margin:0 0 5px;font-weight:900;text-transform:uppercase;letter-spacing:.025em}
      .aih-special{background:#fff;border-left:2px solid #dfc4d3;padding-left:8px}
      .aih-record{padding:3px 0 5px;border-bottom:1px solid var(--aih-line-soft)}.aih-record:last-child{border-bottom:0}.aih-record-title{font-size:8.6px;color:#6d3655;margin:1px 0 3px;font-weight:900}
      .aih-block{margin:5px 0 7px;break-inside:auto;page-break-inside:auto}
      .aih-block h3{font-size:9.4px;margin:0 0 3px;color:#6d3655;font-weight:900}
      .aih-block-body{font-size:9.5px;line-height:1.48;color:#273244;overflow-wrap:anywhere}
      .aih-danger h3{color:var(--aih-danger)}.aih-danger .aih-block-body{color:#7f1d1d}

      .aih-kv-grid{display:flex;flex-wrap:wrap;gap:4px 12px}.aih-kv{flex:1 1 175px;min-width:0;border-bottom:1px solid var(--aih-line-soft);padding:4px 1px}.aih-kv span{display:block;font-size:7.7px;color:#7b8798;font-weight:800;margin-bottom:1px}.aih-kv b{font-size:9.3px;font-weight:700;line-height:1.35}.aih-kv-block{flex-basis:100%}.aih-kv-block>div{margin-top:3px}
      .aih-lines{display:grid;gap:0}.aih-line{display:grid;grid-template-columns:minmax(112px,29%) 1fr;gap:8px;border-bottom:1px solid var(--aih-line-soft);padding:4px 0}.aih-line:last-child{border-bottom:0}.aih-line span{font-size:8.1px;color:#697586;font-weight:900}.aih-line div{font-size:9.5px;line-height:1.43;overflow-wrap:anywhere}

      .aih-list{margin:2px 0;padding-left:17px}.aih-list li{font-size:9.3px;margin:3px 0;line-height:1.4}.aih-doc-list{list-style:none;padding-left:0}.aih-doc-list li{padding:4px 0;border-bottom:1px solid var(--aih-line-soft)}.aih-doc-list li:last-child{border-bottom:0}.aih-doc-list b{display:block}.aih-doc-list small{display:block;color:#697586;margin-top:1px}
      .aih-dx-list,.aih-med-list{display:grid;gap:0}.aih-dx,.aih-med{padding:5px 3px;border-bottom:1px solid var(--aih-line-soft);break-inside:avoid;page-break-inside:avoid}.aih-dx:last-child,.aih-med:last-child{border-bottom:0}.aih-dx b,.aih-med b{display:block;font-size:9.5px;line-height:1.35}.aih-dx small,.aih-med small{display:block;font-size:8.3px;color:#697586;margin-top:2px;line-height:1.35}.aih-recipe{margin-top:4px}.aih-recipe h4{font-size:9px;margin:0 0 3px;color:#6d3655;font-weight:900}

      .aih-sello{display:inline-block;vertical-align:middle;margin-left:6px;padding:1px 6px;border-radius:9px;font-size:7.6px;font-weight:800;letter-spacing:.02em;white-space:nowrap}
      .aih-sello-ok{background:#ecfdf5;color:#047857;border:1px solid #a7f3d0}
      .aih-sello-pend{background:#fffbeb;color:#92400e;border:1px solid #fde68a}
      .aih-doc-list .aih-sello{display:inline-block}
      .aih-med-table td:first-child{white-space:nowrap}
      .aih-table-wrap{overflow:hidden;border:1px solid var(--aih-line);border-radius:4px}.aih-table{width:100%;border-collapse:collapse;font-size:8.6px}.aih-table th{background:#f7f8fa;text-align:left;color:#475569;font-weight:900}.aih-table td,.aih-table th{padding:4px 5px;border-bottom:1px solid var(--aih-line-soft);vertical-align:top}
      .aih-associated{border-left:3px solid #94a3b8;padding-left:9px}.aih-associated-note{font-size:8.2px;line-height:1.42;color:#697586;margin:-1px 0 7px}

      .aih-signature{margin:17px 0 11px;break-inside:avoid;page-break-inside:avoid}.aih-signature-grid{display:grid;grid-template-columns:1fr 1fr;gap:22px;align-items:end}.aih-signature-grid>div:first-child{display:grid;gap:2px;font-size:8.6px}.aih-signature-grid b{font-size:10px}.aih-signature-grid span{color:#697586}.aih-sign-line{border-top:1px solid #8f99a8;padding-top:4px;text-align:center;font-size:7.7px;color:#64748b}
      .aih-note{border-top:1px solid var(--aih-line);padding-top:7px;margin-top:12px}.aih-note b{font-size:7.8px;text-transform:uppercase;color:#475569;letter-spacing:.04em}.aih-note p{font-size:8px;line-height:1.4;color:#697586;margin:3px 0 0}
      .aih-footer-doc{margin-top:11px;padding-top:7px;border-top:1px solid #cfd6df;display:grid;grid-template-columns:1fr 1fr;gap:12px;font-size:7.6px;color:#697586}.aih-footer-doc div{display:grid;gap:1px}.aih-footer-doc div:last-child{text-align:right}.aih-footer-doc b{color:#394454}
      .aih-running-footer{display:none}

      @page{size:A4;margin:11mm 10mm 14mm}
      @media print{
        html,body{background:#fff}
        .aih-doc{width:auto;min-height:auto;margin:0;padding:0;box-shadow:none}
        .aih-header,.aih-patient,.aih-document-summary,.aih-attention-head,.aih-mini,.aih-dx,.aih-med,.aih-doc-list li,.aih-ant-item,.aih-table tr{break-inside:avoid;page-break-inside:avoid}
        .aih-module-title,.aih-block h3,.aih-ant-group>h3{break-after:avoid;page-break-after:avoid}
        .aih-running-footer{display:block;position:fixed;left:0;right:0;bottom:-7.5mm;border-top:1px solid #dfe4ea;padding-top:1.8mm;text-align:center;font-size:7px;color:#94a3b8;background:#fff}
      }

      @media(max-width:760px){
        .aih-doc{width:210mm;min-height:297mm}
        .aih-mini{flex-basis:135px}
        .aih-ant-item{flex-basis:165px}
      }

      /* 2.6.0 · Documentos con el mismo formato de la vista integral dentro del informe. */
      .aih-vista-docs{margin-top:8px}
      .aih-vista-docs .avi-section{margin:0 0 9px;border-radius:10px;overflow:visible}
      .aih-vista-docs .avi-section>summary{pointer-events:none;list-style:none}
      .aih-vista-docs .avi-section>summary::-webkit-details-marker{display:none}
      .aih-vista-docs .avi-chevron,.aih-vista-docs [data-avi-rx],.aih-vista-docs .avi-orden-acciones{display:none!important}
      .aih-vista-docs .avi-rx-documento,.aih-vista-docs .avi-rec-page,.aih-vista-docs .avi-cert-page,.aih-vista-docs .aom-paper{
        width:auto!important;max-width:100%!important;min-height:0!important;height:auto!important;max-height:none!important;box-sizing:border-box;overflow:visible!important}
      .aih-vista-docs .avi-section-body{max-height:none!important;overflow:visible!important}
      /* 2.6.2: la tabla de la receta pedía 760 px y se salía de la hoja del informe. */
      .aih-vista-docs .avi-rx-table-wrap{overflow:visible!important;max-width:100%!important}
      .aih-vista-docs .avi-rx-table{min-width:0!important;width:100%!important}
      .aih-vista-docs .avi-rx-table td,.aih-vista-docs .avi-rx-table th{font-size:9.5px!important;padding:6px 7px!important;overflow-wrap:anywhere}
      .aih-vista-docs .avi-rx-card{max-width:100%!important;box-sizing:border-box;overflow:hidden}
      .aih-vista-docs .avi-rx-table th:nth-child(1),.aih-vista-docs .avi-rx-table td:nth-child(1){width:6%!important}
      .aih-vista-docs .avi-rx-table th:nth-child(4),.aih-vista-docs .avi-rx-table td:nth-child(4){width:12%!important}
      .aih-vista-docs .avi-rx-table th:nth-child(5),.aih-vista-docs .avi-rx-table td:nth-child(5){width:36%!important}
      /* 2.6.1: la orden no ocupa una hoja entera de alto fijo (dejaba títulos sueltos). */
      .aih-vista-docs .avi-orden-documento{min-height:0!important;height:auto!important;margin:8px auto!important}
      .aih-vista-docs .avi-orden-oficial-embebida>.aom-paper{min-height:0!important;height:auto!important;padding:10mm 12mm 12mm!important}
      @media print{
        .aih-vista-docs .avi-section{box-shadow:none!important}
        .aih-vista-docs .avi-section>summary{break-after:avoid;page-break-after:avoid}
        .aih-vista-docs article[data-iasyn-doc]{break-inside:avoid-page;box-shadow:none!important}
        .aih-vista-docs .iasyn-sello button,.aih-vista-docs .iasyn-visor-firmado{display:none!important}
      }

      /* 2.24.0 · letra un poco más grande, resumen del paciente, emisión y modo lectura en teléfono */
      .aih-doc{font-size:10.8px}
      .aih-mini b{font-size:10.3px}
      .aih-resumen-ips{padding:9px 0 4px;border-bottom:1px solid var(--aih-line)}
      .aih-doc .irp{margin:0 0 6px}
      .aih-doc .irp-titulo{font-size:9.5px;margin:0 0 5px;color:var(--aih-primary)}
      .aih-doc .irp-alergia{border-radius:6px;padding:6px 9px;margin:0 0 6px}.aih-doc .irp-alergia>i{font-size:14px}
      .aih-doc .irp-alergia b{font-size:8px}.aih-doc .irp-alergia span{font-size:12px}.aih-doc .irp-alergia small{font-size:9.5px}
      .aih-doc .irp-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
      .aih-doc .irp-card{border-radius:6px;padding:6px 9px}
      .aih-doc .irp-card-h{font-size:8px;margin-bottom:3px}.aih-doc .irp-card-h i{font-size:10px;color:var(--aih-primary)}
      .aih-doc .irp-card-b{font-size:10.5px}.aih-doc .irp-card-f{font-size:8.5px;margin-top:3px}
      .aih-doc .irp-lista{gap:2px}.aih-doc .irp-lista small{font-size:9px}.aih-doc .irp-vacio{font-size:10px}
      .aih-doc .irp-vitales{grid-template-columns:repeat(3,minmax(0,1fr));gap:2px 8px}.aih-doc .irp-vitales span{font-size:7.5px}.aih-doc .irp-vitales b{font-size:11px}
      .aih-doc .irp-nota{font-size:8.5px;margin-top:5px}
      .aih-emision{display:grid;grid-template-columns:62mm minmax(0,1fr);gap:14px;align-items:end;margin:16px 0 8px;break-inside:avoid;page-break-inside:avoid}
      .aih-emision-firma{text-align:center;display:flex;flex-direction:column;gap:1px;padding-top:26px}
      .aih-emision-linea{border-top:1px solid #64748b;margin-bottom:4px}
      .aih-emision-firma b{font-size:10.5px}.aih-emision-firma span{font-size:9px;color:#475569}.aih-emision-firma small{font-size:8px;color:#94a3b8}
      .aih-emision-datos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 12px;border-top:1px solid var(--aih-line);padding-top:6px}
      .aih-emision-datos span{display:block;font-size:7.6px;color:var(--aih-muted);text-transform:uppercase;letter-spacing:.06em;font-weight:800}
      .aih-emision-datos b{font-size:10px}.aih-emision-datos .aih-cod{font-family:"Courier New",monospace;letter-spacing:.08em}
      .aih-emision-datos p{grid-column:1/-1;margin:3px 0 0;font-size:8px;color:#64748b;line-height:1.35;text-align:justify}
      /* Teléfono: el informe se LEE como página (letra normal, una columna), no como hoja A4 achicada. */
      .aih-lectura .aih-doc{width:auto!important;min-height:0!important;margin:0 auto 24px!important;padding:14px 14px 20px!important;font-size:14px!important;zoom:1!important;border-radius:12px}
      .aih-lectura .aih-header{flex-direction:column;gap:8px}.aih-lectura .aih-brand{max-width:none;justify-content:flex-start;text-align:left}
      .aih-lectura .aih-mini{flex-basis:100%}.aih-lectura .aih-mini span{font-size:10.5px}.aih-lectura .aih-mini b{font-size:13.5px}
      .aih-lectura .aih-legal h1{font-size:18px}.aih-lectura .aih-patient-name h2{font-size:18px}
      .aih-lectura .irp-grid{grid-template-columns:1fr}.aih-lectura .irp-alergia span{font-size:15px}.aih-lectura .irp-card-b{font-size:14px}
      .aih-lectura .irp-vitales{grid-template-columns:repeat(2,minmax(0,1fr))}.aih-lectura .irp-vitales b{font-size:15px}.aih-lectura .irp-vitales span{font-size:10.5px}
      .aih-lectura .irp-card-h,.aih-lectura .irp-titulo{font-size:11px}.aih-lectura .irp-lista small{font-size:12.5px}
      .aih-lectura .aih-emision{grid-template-columns:1fr}.aih-lectura .aih-emision-datos{grid-template-columns:1fr}
      .aih-lectura .aih-emision-datos span{font-size:10px}.aih-lectura .aih-emision-datos b{font-size:13px}.aih-lectura .aih-emision-datos p{font-size:11.5px}
      .aih-lectura .aih-attention-head h2{font-size:16px}.aih-lectura .aih-module-title{font-size:13px}
      .aih-lectura table{display:block;max-width:100%;overflow-x:auto}
      .aih-lectura img{max-width:100%;height:auto}
      @media print{.aih-resumen-ips{break-inside:avoid;page-break-inside:avoid}}
    `;
  }

  /* ========================================================================
     VISOR PREMIUM V2.1 - SOLO PRESENTACIÓN / ANTIRREGRESIVO
     ------------------------------------------------------------------------
     - Pantalla casi completa.
     - Zoom independiente del documento.
     - Ajuste al ancho del área visible.
     - NO modifica state.htmlDocumento.
     - NO modifica cssDocumento() ni imprimir().
     - NO consulta backend ni dispara eventos clínicos.
  ======================================================================== */
  const VISOR_ZOOM_MIN = 0.75;
  const VISOR_ZOOM_MIN_MOVIL = 0.30;
  const VISOR_ZOOM_MAX = 2.00;
  const VISOR_ZOOM_STEP = 0.10;

  function visorDocumento(){
    return document.querySelector('#aihPreviewDocument .aih-doc');
  }

  /*
    V2.5.2 — BLINDAJE RESPONSIVE:
    escritorio conserva exactamente el mínimo histórico de 75%.
    Solo móvil (<=760 px) puede bajar más para que una hoja A4 entre completa
    en el ancho físico disponible, siguiendo el principio ya probado del visor
    de Certificados. Esto afecta únicamente la vista previa.
  */
  function visorEsMovil(){
    try{
      return window.matchMedia?.('(max-width:760px)')?.matches === true;
    }catch(_e){
      return Number(window.innerWidth || 0) <= 760;
    }
  }

  function visorZoomMinimo(){
    return visorEsMovil() ? VISOR_ZOOM_MIN_MOVIL : VISOR_ZOOM_MIN;
  }

  function visorZoomNormalizado(valor){
    const n = Number(valor);
    if(!Number.isFinite(n)) return 1.25;
    return Math.min(VISOR_ZOOM_MAX, Math.max(visorZoomMinimo(), n));
  }

  function actualizarControlesVisor(){
    const etiqueta = document.getElementById('aihZoomLabel');
    const btnMenos = document.getElementById('aihBtnZoomMenos');
    const btnMas = document.getElementById('aihBtnZoomMas');
    const btnAjustar = document.getElementById('aihBtnAjustarAncho');
    const zoom = visorZoomNormalizado(state.visor?.zoom);

    if(etiqueta) etiqueta.textContent = `${Math.round(zoom * 100)}%`;
    if(btnMenos) btnMenos.disabled = zoom <= visorZoomMinimo() + 0.001;
    if(btnMas) btnMas.disabled = zoom >= VISOR_ZOOM_MAX - 0.001;
    if(btnAjustar){
      btnAjustar.classList.toggle('active', state.visor?.ajusteAncho === true);
      btnAjustar.setAttribute('aria-pressed', state.visor?.ajusteAncho === true ? 'true' : 'false');
    }
  }

  function aplicarZoomVisor(valor, opciones={}){
    /* 2.24.0: si la persona usa el zoom o «Ajustar ancho», vuelve a ver la hoja A4. */
    document.getElementById('aihPreviewDocument')?.classList.remove('aih-lectura');
    const doc = visorDocumento();
    const zoom = visorZoomNormalizado(valor);

    state.visor = state.visor || {zoom:1.25,ajusteAncho:false};
    state.visor.zoom = zoom;
    state.visor.ajusteAncho = opciones.ajusteAncho === true;

    if(doc){
      /* CSS zoom solo afecta el visor. La impresión usa otra ventana/HTML. */
      doc.style.zoom = String(zoom);
      doc.style.margin = '0 auto 42px';
    }

    actualizarControlesVisor();
  }

  function cambiarZoomVisor(delta){
    const actual = visorZoomNormalizado(state.visor?.zoom);
    aplicarZoomVisor(actual + Number(delta || 0), {ajusteAncho:false});
  }

  function ajustarVisorAlAncho(){
    const body = document.getElementById('aihPreviewBody');
    const doc = visorDocumento();
    if(!body || !doc) return;

    /* Medición neutral: se calcula el ancho A4 sin zoom previo. */
    const scrollIzq = body.scrollLeft;
    doc.style.zoom = '1';

    requestAnimationFrame(()=>{
      const anchoDocumento = doc.getBoundingClientRect().width || doc.offsetWidth || 1;
      const margenSeguro = window.innerWidth <= 760 ? 16 : 44;
      const anchoDisponible = Math.max(1, body.clientWidth - margenSeguro);
      /*
        En móvil visorZoomNormalizado admite escala < 75%, necesaria para que
        210 mm A4 entren realmente en iPhone/Android. En escritorio no cambia.
      */
      const zoom = visorZoomNormalizado(anchoDisponible / anchoDocumento);
      aplicarZoomVisor(zoom,{ajusteAncho:true});
      body.scrollLeft = Math.max(0, scrollIzq);
    });
  }

  function instalarPreviewCSS(){
    if(document.getElementById('auroInformeHistoricoPreviewCSS')) return;
    const s = document.createElement('style');
    s.id = 'auroInformeHistoricoPreviewCSS';
    s.textContent = `
      .aih-overlay{position:fixed;inset:0;z-index:2147482000;background:rgba(15,23,42,.66);display:flex;flex-direction:column;padding:6px;backdrop-filter:blur(5px)}
      .aih-preview-shell{width:calc(100vw - 12px);max-width:none;height:calc(100vh - 12px);margin:auto;background:#eef1f5;border-radius:16px;overflow:hidden;display:grid;grid-template-rows:auto auto minmax(0,1fr);box-shadow:0 30px 90px rgba(15,23,42,.38)}
      .aih-preview-head{display:flex;justify-content:space-between;gap:12px;align-items:center;padding:10px 13px;background:#fff;border-bottom:1px solid #e5e7eb;min-height:58px}.aih-preview-head h3{margin:0;font-size:16px;color:#111827}.aih-preview-head small{display:block;color:#64748b;margin-top:2px}.aih-preview-actions{display:flex;align-items:center;justify-content:flex-end;gap:7px;flex-wrap:wrap}.aih-preview-actions button{border-radius:9px;padding:8px 11px;font-weight:800;border:1px solid #d8dee6;background:#fff;color:#344054;cursor:pointer;white-space:nowrap}.aih-preview-actions .primary{background:#8b1e5a;color:#fff;border-color:#8b1e5a}.aih-preview-actions button:disabled{opacity:.45;cursor:not-allowed}.aih-preview-actions button.active{background:#fff7fb;color:#8b1e5a;border-color:#d9a5c2}
      .aih-modo{display:inline-flex;align-items:center;gap:5px;border:1px solid #d8dee6;border-radius:9px;padding:0 4px 0 9px;background:#fff;height:36px;font-size:11px;font-weight:800;color:#475569;margin:0}.aih-modo select{border:0;background:transparent;font-weight:800;color:#8b1e5a;font-size:12px;height:32px;max-width:190px;cursor:pointer}
      .aih-zoom-group{display:inline-flex;align-items:center;gap:0;border:1px solid #d8dee6;border-radius:10px;overflow:hidden;background:#fff;height:36px}.aih-zoom-group button{height:34px;min-width:36px;padding:0 10px;border:0;border-radius:0;border-right:1px solid #e5e7eb;font-size:16px;line-height:1}.aih-zoom-group button:last-child{border-right:0}.aih-zoom-label{min-width:58px;text-align:center;font-size:11px;font-weight:900;color:#475569;padding:0 8px;user-select:none}
      .aih-validation{padding:7px 13px;background:#fff;border-bottom:1px solid #e5e7eb;display:flex;gap:6px;flex-wrap:wrap}.aih-validation span{font-size:10px;border:1px solid #e5e7eb;background:#f8fafc;border-radius:999px;padding:5px 8px;font-weight:750;color:#475569}.aih-validation .ok{background:#f0fdf4;border-color:#bbf7d0;color:#166534}.aih-validation .warn{background:#fff7ed;border-color:#fed7aa;color:#9a3412}.aih-validation .bad{background:#fff1f2;border-color:#fecdd3;color:#9f1239}
      .aih-preview-body{overflow:auto;padding:0;background:#dde3ea;overscroll-behavior:contain;scrollbar-gutter:stable}
      /* 2.5.3: en Chrome, «scrollbar-width/scrollbar-color» anulaban la barra gruesa de 24 px (salía delgadita). Solo Firefox las usa ahora. */
      @supports (-moz-appearance:none){.aih-preview-body{scrollbar-width:auto;scrollbar-color:#526174 #e7ebf0}}
      /* V2.5.3: scrollbar SOLO del visor. Más visible/manipulable en escritorio; no toca la barra del navegador. */
      #aihPreviewBody::-webkit-scrollbar,.aih-preview-body::-webkit-scrollbar{width:24px;height:24px}
      #aihPreviewBody::-webkit-scrollbar-track,.aih-preview-body::-webkit-scrollbar-track{background:#e7ebf0;border-radius:14px}
      #aihPreviewBody::-webkit-scrollbar-thumb,.aih-preview-body::-webkit-scrollbar-thumb{background:#526174;border:4px solid #e7ebf0;border-radius:14px;min-height:72px;min-width:72px}
      #aihPreviewBody::-webkit-scrollbar-thumb:hover,.aih-preview-body::-webkit-scrollbar-thumb:hover{background:#334155}
      #aihPreviewBody::-webkit-scrollbar-corner,.aih-preview-body::-webkit-scrollbar-corner{background:#e7ebf0}
      .aih-preview-stage{min-width:100%;width:max-content;min-height:100%;padding:18px 22px 46px}.aih-preview-stage .aih-doc{margin:0 auto 42px;transform-origin:top center}.aih-loading{display:grid;place-items:center;height:100%;min-height:320px;color:#64748b}.aih-loading-card{background:#fff;padding:22px 26px;border-radius:16px;box-shadow:0 12px 35px rgba(15,23,42,.12);text-align:center;max-width:580px}.aih-spinner{width:32px;height:32px;border:4px solid #f1d9e7;border-top-color:#8b1e5a;border-radius:50%;margin:0 auto 11px;animation:aihspin .75s linear infinite}@keyframes aihspin{to{transform:rotate(360deg)}}
      @media(max-width:980px){.aih-preview-head{align-items:flex-start}.aih-preview-actions{max-width:70%}.aih-preview-actions button{padding:7px 9px;font-size:11px}.aih-zoom-group{height:34px}.aih-zoom-group button{height:32px}.aih-validation{max-height:70px;overflow:auto}}
      @media(max-width:760px){.aih-overlay{padding:0}.aih-preview-shell{width:100vw;height:100vh;border-radius:0}.aih-preview-head{align-items:flex-start;flex-direction:column;padding:9px 10px}.aih-preview-actions{width:100%;max-width:none;justify-content:flex-start}.aih-preview-actions>button{flex:1 1 auto}.aih-zoom-group{flex:0 0 auto}.aih-preview-body{padding:0}.aih-preview-stage{padding:8px 8px 34px;width:100%!important;min-width:0!important}.aih-preview-stage .aih-doc{margin:0 auto 30px}.aih-validation{padding:6px 8px;max-height:64px}.aih-mini-grid,.aih-kv-grid,.aih-ant-grid{grid-template-columns:1fr}.aih-line{grid-template-columns:1fr;gap:2px}#aihPreviewBody::-webkit-scrollbar,.aih-preview-body::-webkit-scrollbar{width:12px;height:12px}#aihPreviewBody::-webkit-scrollbar-thumb,.aih-preview-body::-webkit-scrollbar-thumb{border-width:3px;min-height:44px;min-width:44px}}
      @media(max-width:460px){.aih-preview-actions{gap:5px}.aih-preview-actions button{font-size:10.5px;padding:7px 8px}.aih-zoom-label{min-width:50px;padding:0 5px}.aih-zoom-group button{min-width:32px;padding:0 8px}.aih-preview-head small{font-size:10px}}
    `;
    document.head.appendChild(s);
  }

  function asegurarModal(){
    instalarPreviewCSS();
    let overlay = document.getElementById('auroInformeHistoricoOverlay');
    if(overlay) return overlay;

    overlay = document.createElement('div');
    overlay.id = 'auroInformeHistoricoOverlay';
    overlay.className = 'aih-overlay';
    overlay.style.display = 'none';
    overlay.innerHTML = `
      <div class="aih-preview-shell" role="dialog" aria-modal="true" aria-label="Vista previa del Informe Clínico Histórico">
        <div class="aih-preview-head">
          <div><h3>Informe Clínico Histórico</h3><small>Vista previa · solo lectura · datos persistidos</small></div>
          <div class="aih-preview-actions">
            <button type="button" id="aihBtnActualizar">Actualizar información</button>
            <button type="button" id="aihBtnAjustarAncho" aria-pressed="false" title="Ajustar el documento al ancho disponible">Ajustar ancho</button>
            <div class="aih-zoom-group" role="group" aria-label="Zoom de vista previa">
              <button type="button" id="aihBtnZoomMenos" aria-label="Reducir zoom" title="Reducir zoom">−</button>
              <span class="aih-zoom-label" id="aihZoomLabel">125%</span>
              <button type="button" id="aihBtnZoomMas" aria-label="Aumentar zoom" title="Aumentar zoom">+</button>
            </div>
            <button type="button" id="aihBtnCerrar">Cerrar</button>
            <label class="aih-modo" title="Qué se imprime">
              <span>Imprimir:</span>
              <select id="aihModoImpresion" aria-label="Qué se imprime">
                <option value="completo">Completo</option>
                <option value="resumido">Resumido (sin documentos)</option>
                <option value="firmados">Completo + PDF firmados</option>
              </select>
            </label>
            <label class="aih-modo" title="Los documentos sin firmar no se imprimen salvo que marque esta casilla"><input type="checkbox" id="aihIncluirBorradores"> <span>Incluir borradores</span></label>
            <button type="button" class="primary" id="aihBtnImprimir">Imprimir / PDF</button>
          </div>
        </div>
        <div class="aih-validation" id="aihValidation"></div>
        <div class="aih-preview-body" id="aihPreviewBody"></div>
      </div>`;
    document.body.appendChild(overlay);

    overlay.querySelector('#aihBtnActualizar')?.addEventListener('click',actualizar);
    overlay.querySelector('#aihBtnAjustarAncho')?.addEventListener('click',ajustarVisorAlAncho);
    overlay.querySelector('#aihBtnZoomMenos')?.addEventListener('click',()=>cambiarZoomVisor(-VISOR_ZOOM_STEP));
    overlay.querySelector('#aihBtnZoomMas')?.addEventListener('click',()=>cambiarZoomVisor(VISOR_ZOOM_STEP));
    overlay.querySelector('#aihBtnCerrar')?.addEventListener('click',cerrar);
    overlay.querySelector('#aihBtnImprimir')?.addEventListener('click',imprimir);
    overlay.addEventListener('click',e=>{ if(e.target===overlay) cerrar(); });
    document.addEventListener('keydown',e=>{ if(e.key==='Escape' && overlay.style.display!=='none') cerrar(); });
    actualizarControlesVisor();
    return overlay;
  }

  function mostrarCargando(texto='Construyendo informe clínico histórico...'){
    const overlay = asegurarModal();
    overlay.style.display = 'flex';
    bloquearFondoInforme(true);
    const body = document.getElementById('aihPreviewBody');
    const val = document.getElementById('aihValidation');
    const btn = document.getElementById('aihBtnImprimir');
    if(btn) btn.disabled = true;
    if(val) val.innerHTML = '';
    if(body) body.innerHTML = `<div class="aih-loading"><div class="aih-loading-card"><div class="aih-spinner"></div><b>${esc(texto)}</b>`+
      /* 2.6.2: avance visible (paso y porcentaje). */
      `<div class="aih-carga" style="margin:10px auto 2px;width:260px;max-width:100%;height:8px;border-radius:99px;background:#f1e4ec;overflow:hidden"><div id="aihCargaBarra" style="height:100%;width:5%;background:#8b1e5a;border-radius:99px;transition:width .3s ease"></div></div>`+
      `<div id="aihCargaPaso" style="font-size:12.5px;color:#334155;font-weight:700">Iniciando… 5 %</div>`+
      `<div style="margin-top:5px;font-size:12px">Lectura fresca del expediente persistido. No se modifica la historia clínica.</div></div></div>`;
  }
  /* 2.6.2 · Avance de la carga del informe (solo pantalla). */
  function avanceCarga(paso, porcentaje){
    try{
      const pct = Math.max(0,Math.min(100,Math.round(Number(porcentaje)||0)));
      state.ultimoAvance = {paso, pct};
      const barra = document.getElementById('aihCargaBarra');
      const txtP = document.getElementById('aihCargaPaso');
      if(barra) barra.style.width = pct + '%';
      if(txtP) txtP.textContent = paso + ' ' + pct + ' %';
    }catch(_e){}
  }

  function renderValidacion(v){
    const el = document.getElementById('aihValidation');
    if(!el) return;

    const r = v.resumen;
    const total = Number(r.atenciones || 0);
    const vacias = Number(state.excluidos.atencionesSinContenido || 0);
    const incluidas = Math.max(0,total-vacias);
    const pills = [
      [v.estado === 'VALIDADO' ? 'VALIDADO' : v.estado === 'INCOMPLETO' ? 'VERIFICACIÓN PENDIENTE' : 'ERROR DE INTEGRIDAD · PDF BLOQUEADO', v.estado === 'VALIDADO'?'ok':v.estado === 'INCOMPLETO'?'warn':'bad'],
      [`${total} atención${total===1?'':'es'} registrada${total===1?'':'s'}`,''],
      [`${incluidas} con contenido clínico`,''],
      [r.diagnosticos ? `${r.diagnosticos} diagnóstico${r.diagnosticos===1?'':'s'}` : '',''],
      [r.recetas ? `${r.recetas} receta${r.recetas===1?'':'s'}` : '',''],
      [r.fuentes_no_verificadas ? `${r.fuentes_no_verificadas} fuente(s) clínica(s) pendiente(s) de verificación` : '', r.fuentes_no_verificadas?'bad':''],
      [r.respaldos_locales ? `${r.respaldos_locales} fuente(s) usando respaldo local` : '', r.respaldos_locales?'warn':'']
    ].filter(([t])=>t);

    if(v.problemas.length) pills.push([v.problemas.join(' · '),'bad']);
    el.innerHTML = pills.map(([t,c])=>`<span class="${c||''}">${esc(t)}</span>`).join('');

    const btn = document.getElementById('aihBtnImprimir');
    if(btn) btn.disabled = !v.pdfPermitido;
  }

  function renderPreview(validacion){
    const body = document.getElementById('aihPreviewBody');
    if(!body) return;
    renderValidacion(validacion);
    body.innerHTML = `<style>${cssDocumento()}</style><div class="aih-preview-stage"><div id="aihPreviewDocument">${state.htmlDocumento}</div></div>`;
    marcarFirmadosEnInforme();   /* 2.6.0 */
    /* 2.6.2: aviso «Informe listo» con los firmados que se están mostrando. */
    try{
      const val = document.getElementById('aihValidation');
      if(val && !val.querySelector('.aih-listo')){
        const n = document.querySelectorAll('#aihPreviewDocument .iasyn-sello-ok').length;
        const sp = document.createElement('span');
        sp.className = 'ok aih-listo';
        sp.textContent = '✓ Informe listo · 100 %' + (n ? ` · ${n} documento${n===1?'':'s'} firmado${n===1?'':'s'}` : '');
        val.insertBefore(sp,val.firstChild);
      }
    }catch(_e){}

    requestAnimationFrame(()=>{
      /* 2.24.0 · Teléfono: el informe se LEE como página (letra normal), no como A4 achicada.
         La impresión no cambia (usa su propia hoja). */
      if(visorEsMovil()){
        const stage = document.getElementById('aihPreviewDocument');
        const doc = visorDocumento();
        if(stage && doc){
          stage.classList.add('aih-lectura');
          doc.style.zoom = '1';
          doc.style.margin = '';
          state.visor = state.visor || {zoom:1,ajusteAncho:false};
          state.visor.zoom = 1; state.visor.ajusteAncho = false;
          actualizarControlesVisor();
          return;
        }
      }
      /* En teléfono el ancho manda; en escritorio se conserva 125% inicial.
         2.24.0: en tablet (hasta 1100 px) la hoja se ajusta al ancho (antes quedaba cortada). */
      if(window.matchMedia?.('(max-width:1100px)')?.matches || state.visor?.ajusteAncho === true){
        ajustarVisorAlAncho();
      }else{
        aplicarZoomVisor(state.visor?.zoom || 1.25,{ajusteAncho:false});
      }
    });
  }

  function mostrarError(error){
    const overlay = asegurarModal();
    overlay.style.display = 'flex';
    bloquearFondoInforme(true);
    const body = document.getElementById('aihPreviewBody');
    const val = document.getElementById('aihValidation');
    const btn = document.getElementById('aihBtnImprimir');
    if(btn) btn.disabled = true;
    if(val) val.innerHTML = '<span class="bad">No se pudo construir el informe</span>';
    if(body) body.innerHTML = `<div class="aih-loading"><div class="aih-loading-card"><b style="color:#9f1239">${esc(error?.message || error || 'Error desconocido')}</b><div style="margin-top:8px;font-size:12px;color:#64748b">No se realizó ninguna escritura en la historia clínica.</div></div></div>`;
  }

  /* 2.5.3: una sola barra de desplazamiento (la del informe, gruesa). La página de
     atrás no se desplaza mientras el informe está abierto. */
  let fondoAnterior = null;
  function bloquearFondoInforme(si){
    try{
      const raiz = document.documentElement;
      if(si){
        if(fondoAnterior === null) fondoAnterior = {html:raiz.style.overflow, body:document.body.style.overflow};
        raiz.style.overflow = 'hidden'; document.body.style.overflow = 'hidden';
      }else if(fondoAnterior){
        raiz.style.overflow = fondoAnterior.html; document.body.style.overflow = fondoAnterior.body;
        fondoAnterior = null;
      }
    }catch(_e){}
  }
  function cerrar(){
    bloquearFondoInforme(false);
    const overlay = document.getElementById('auroInformeHistoricoOverlay');
    if(overlay) overlay.style.display = 'none';
  }

  async function imprimir(){
    if(!state.htmlDocumento || !state.validacion){
      alert('Genere primero la vista previa del Informe Clínico Histórico.');
      return;
    }
    if(!state.validacion.pdfPermitido){
      alert('El Informe Histórico no está completamente validado. Corrija o vuelva a verificar las fuentes antes de generar el PDF definitivo.');
      return;
    }

    /* IASYN 2.5.0: con 'noopener' el navegador devuelve null; se abre normal y luego se corta el vínculo. */
    const w = window.open('','_blank');
    try{ if(w) w.opener = null; }catch(_e){}
    if(!w){
      alert('El navegador bloqueó la ventana de impresión. Habilite las ventanas emergentes para este sitio.');
      return;
    }

    /* 2.25.0 · formato impreso profesional (informe_impreso.js). Si falla, sigue como antes. */
    if(window.iasynImpreso && state.datos){
      try{
        const modo = document.getElementById('aihModoImpresion')?.value || 'completo';
        const borr = document.getElementById('aihIncluirBorradores')?.checked === true;
        await ip3Imprimir(state.datos, {modo, borradores:borr}, w);
        return;
      }catch(e){ console.warn(MODULO,'Formato 2.25.0 no disponible; se imprime como antes.',e); }
    }
    /* 2.5.0: misma plantilla de impresión que la vista integral (iasyn-modulos.js).
       El informe conserva su cabecera y su pie propios; si la plantilla no está, se imprime como antes. */
    if(typeof window.iasynPlantillaImpresion === 'function'){
      /* 2.6.1: los documentos firmados se imprimen como el PDF real (hoja con QR y firma). */
      /* 2.24.0 · Completo (como se ve) · Resumido (sin recetas ni documentos anexos) ·
         Completo + PDF firmados (la hoja real con QR de cada firmado, como antes). */
      const modo = document.getElementById('aihModoImpresion')?.value || 'completo';
      let cuerpo = cuerpoParaImprimir(modo);
      if(typeof window.iasynFirmadosComoPaginas === 'function'){
        try{
          /* 2.6.2: con avance, botón «Imprimir sin esperar» y límite de 15 s por documento. */
          const hayFirmados = modo === 'firmados' && Array.isArray(firmadosInforme) && firmadosInforme.length > 0;
          const espera = hayFirmados && typeof window.iasynPantallaEsperaImpresion === 'function'
            ? window.iasynPantallaEsperaImpresion(w,'Informe clínico histórico con documentos firmados') : null;
          const caja = document.createElement('div');
          caja.innerHTML = cuerpo;
          await window.iasynFirmadosComoPaginas(caja, hayFirmados ? firmadosInforme : [], '',
            espera ? {limiteMs:15000, alAvanzar:espera.alAvanzar, sinEsperar:espera.sinEsperar, reloj:espera.reloj} : {limiteMs:15000});
          /* 2.6.4 · C y B: hojas firmadas sin franjas en blanco y títulos que no quedan solos. */
          try{ await compactarHojasFirmadas(caja, w); }catch(_eC){}
          guardarTitulos(caja);
          cuerpo = caja.innerHTML;
        }catch(e){ console.warn(MODULO,'Firmados como texto en la impresión.',e); }
        if(w.closed) return;
      }
      try{
        window.iasynPlantillaImpresion({
          ventana:w, cabecera:false, pie:false,
          tituloVentana:'Informe Clínico Histórico',
          cuerpo:cuerpo,
          /* 2.6.0: mismos estilos de la vista integral, de las órdenes y de los sellos, e íconos. */
          estilosIds:['auroVistaIntegralCSS','iasynOrdenMedicaCSS','iasynSellosCSS','iasynResumenPacienteCSS'], iconos:true,
          css:cssDocumento() + '.ip-hoja{width:auto!important;max-width:none!important;background:none!important;box-shadow:none!important;padding:0!important;margin:0!important}body{font-size:inherit}' +
            (window.iasynCssPdfImpreso || '') +
            /* 2.6.1: tablas al ancho de la hoja (sin cortes a la derecha). */
            '.aih-vista-docs .avi-rx-table-wrap,.aih-vista-docs .avi-orden-tabla-wrap{overflow:visible!important}.aih-vista-docs .avi-rx-table,.aih-vista-docs .avi-orden-tabla{width:100%!important;min-width:0!important}.aih-vista-docs .avi-rx-table td,.aih-vista-docs .avi-rx-table th{white-space:normal!important;overflow-wrap:anywhere;font-size:9px!important}' +
            cssImpresionProfesional()
        });
        return;
      }catch(_e){ /* como antes */ }
    }
    w.document.open();
    w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Informe Clínico Histórico</title><style>${cssDocumento()}</style></head><body>${state.htmlDocumento}<script>window.addEventListener('load',()=>setTimeout(()=>window.print(),300));<\/script></body></html>`);
    w.document.close();
  }

  /* ========================================================================
     2.6.4 · INFORME IMPRESO MÁS PROFESIONAL (solo la hoja impresa del informe;
     no toca firma, QR, receta, certificado ni el PDF guardado en Drive).
  ======================================================================== */
  /* A: la franja del paciente va en el margen de arriba de cada hoja (fuera del
     contenido, nunca encima). La portada no la lleva. */
  function cssImpresionProfesional(){
    const p = state.datos?.paciente || {};
    const franja = [txt(p.nombre), valorClinico(p.id_historia) ? 'HC ' + txt(p.id_historia) : '', 'Documento clínico confidencial']
      .filter(Boolean).join(' · ').replace(/[\\"]/g,'').replace(/[\r\n]+/g,' ');
    return '@page{margin-top:14mm;@top-center{content:"' + franja + '";font:7px Arial,Helvetica,sans-serif;color:#94a3b8;vertical-align:bottom;padding-bottom:2mm;border-bottom:1px solid #dfe4ea}}' +
      '@page:first{@top-center{content:none;border:0}}' +
      '@media print{.aih-running-footer{display:none!important}}' +
      /* B: reserva invisible antes de cada título: si no cabe con algo de texto, pasa a la hoja siguiente. */
      '.aih-guarda{display:block;height:45mm;margin:0 0 -45mm;break-inside:avoid;page-break-inside:avoid;pointer-events:none}' +
      '.aih-attention-head,.aih-module-title,.aih-major-heading,.aih-block h3,.aih-ant-group>h3,.ip-pdf-sello{break-after:avoid;page-break-after:avoid}' +
      /* C: los documentos van seguidos, separados por una línea. */
      '.aih-vista-docs .avi-section+.avi-section,.ip-pdf-firmado+.ip-pdf-firmado{border-top:1px dashed #cbd5e1;padding-top:6px}' +
      /* D: borradores sin firmar, pequeños y marcados. */
      '.aih-vista-docs article.aih-borrador{zoom:.78;border:1px dashed #cbd5e1!important;border-radius:6px;padding:4px 8px!important;margin:6px 0!important;break-inside:auto!important;page-break-inside:auto!important;box-shadow:none!important}' +
      '.aih-vista-docs article.aih-borrador>.iasyn-sello{display:none!important}' +
      /* 2.6.4 · Texto justificado (documento clínico legal); títulos, firmas y pies quedan como están. */
      '.aih-doc p,.aih-doc li,.aih-doc .aih-text,.aih-vista-docs p{text-align:justify!important;text-justify:inter-word;hyphens:manual}' +
      '.aih-doc [class*="sign"] p,.aih-doc [class*="firma"] p,.aih-doc [class*="footer"] p,.aih-doc [class*="pie"] p,.aih-doc [class*="sign"] li,.aih-doc [class*="title"] p,.aih-doc [class*="heading"] p,.aih-doc header p{text-align:inherit!important}' +
      '.aih-vista-docs article.aih-borrador::before{content:"Borrador – no firmado";display:block;font:700 11px Arial,Helvetica,sans-serif;color:#92400e;letter-spacing:.06em;text-transform:uppercase;margin:0 0 4px}';
  }
  /* B: pone la reserva antes de cada título (en la COPIA que se imprime). */
  function guardarTitulos(raiz){
    try{
      const sel = '.aih-attention-head,.aih-module-title,.aih-major-heading,.aih-block>h3,.aih-ant-group>h3,.aih-vista-docs .avi-section,.ip-pdf-sello';
      raiz.querySelectorAll(sel).forEach(t=>{
        const prev = t.previousElementSibling;
        if(prev && prev.classList.contains('aih-guarda')) return;
        if(t.parentNode && !(t.tagName === 'SUMMARY')){
          const g = document.createElement('div'); g.className = 'aih-guarda'; g.setAttribute('aria-hidden','true');
          t.parentNode.insertBefore(g,t);
        }
      });
    }catch(_e){}
  }
  /* C: en la imagen de cada hoja firmada se acortan las franjas en blanco largas
     (el texto, el QR y la firma quedan iguales, píxel por píxel). Con límite de
     tiempo; si algo falla, queda la imagen original. */
  async function compactarHojasFirmadas(raiz, ventana){
    const imgs = Array.from(raiz.querySelectorAll('img.ip-pdf-pagina'));
    if(!imgs.length) return;
    const reloj = (ventana && !ventana.closed && typeof ventana.setTimeout === 'function') ? ventana : window;
    const tope = new Promise(res=>{ try{ reloj.setTimeout(res,8000); }catch(_e){ setTimeout(res,8000); } });
    const trabajo = Promise.all(imgs.map(img=>compactarImagen(img).catch(()=>{})));
    await Promise.race([trabajo,tope]);
  }
  async function compactarImagen(img){
    const src = img.getAttribute('src') || '';
    if(!/^data:image\//.test(src)) return;
    const im = new Image();
    await new Promise((res,rej)=>{ im.onload = res; im.onerror = rej; im.src = src; });
    const W = im.naturalWidth, H = im.naturalHeight;
    if(!W || !H || H < W) return;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d'); ctx.drawImage(im,0,0);
    const px = ctx.getImageData(0,0,W,H).data;
    const maxOscuros = Math.max(4, Math.round(W*0.006));   /* tolera líneas de marco a los lados */
    const blanca = new Uint8Array(H);
    for(let y=0;y<H;y++){
      let oscuros = 0, i = y*W*4;
      for(let x=0;x<W;x+=2, i+=8){
        if(px[i] < 235 || px[i+1] < 235 || px[i+2] < 235){ if(++oscuros > maxOscuros) break; }
      }
      blanca[y] = oscuros <= maxOscuros ? 1 : 0;
    }
    const maxHueco = Math.round(H*0.045), dejar = Math.round(H*0.02);
    const tramos = [];   /* tramos que se conservan [desde,hasta) */
    let y = 0, desde = 0;
    while(y < H){
      if(!blanca[y]){ y++; continue; }
      let fin = y; while(fin < H && blanca[fin]) fin++;
      const largo = fin - y;
      if(fin === H){ tramos.push([desde, Math.min(H, y + dejar)]); desde = H; break; }
      if(largo > maxHueco){ tramos.push([desde, y + dejar]); desde = fin - dejar; }
      y = fin;
    }
    if(desde < H) tramos.push([desde,H]);
    const nuevoH = tramos.reduce((s,t)=>s + (t[1]-t[0]),0);
    if(nuevoH > H*0.92) return;   /* casi sin blanco: se deja igual */
    const out = document.createElement('canvas'); out.width = W; out.height = nuevoH;
    const oc = out.getContext('2d'); oc.fillStyle = '#fff'; oc.fillRect(0,0,W,nuevoH);
    let dy = 0;
    tramos.forEach(t=>{ const h = t[1]-t[0]; if(h > 0){ oc.drawImage(cv,0,t[0],W,h,0,dy,W,h); dy += h; } });
    img.setAttribute('src', out.toDataURL('image/jpeg',0.88));
    img.classList.add('aih-hoja-compacta');
  }

  /* 2.6.0 · Lo que se imprime es lo que se ve (documentos con su sello «Firmado ✓» o
     «Pendiente de firma»), sin botones ni visores de pantalla. */
  function cuerpoParaImprimir(modo){
    try{
      const vivo = document.getElementById('aihPreviewDocument');
      if(!vivo || !vivo.querySelector('.aih-doc')) return state.htmlDocumento;
      const copia = vivo.cloneNode(true);
      /* 2.24.0 · la hoja impresa nunca lleva el modo lectura del teléfono. */
      copia.classList.remove('aih-lectura');
      /* 2.24.0 · Resumido: quita recetas, recomendaciones, certificados y documentos anexos. */
      if(modo === 'resumido'){
        copia.querySelectorAll('.aih-vista-docs').forEach(x=>x.remove());
        copia.querySelectorAll('section.aih-module').forEach(sec=>{
          const t = norm(sec.querySelector(':scope > .aih-module-title')?.textContent || '');
          if(/^(recetas asociadas|documentos clinicos asociados|certificados emitidos|recomendaciones)/.test(t)) sec.remove();
        });
      }
      copia.querySelectorAll('button,script,.iasyn-visor-firmado,.no-print').forEach(x=>x.remove());
      copia.querySelectorAll('.iasyn-con-firmado').forEach(x=>x.classList.remove('iasyn-con-firmado'));
      copia.querySelectorAll('details').forEach(x=>x.setAttribute('open',''));
      /* 2.6.4 · E: el logo que no cargó en pantalla no se imprime (ni su recuadro ni su texto). */
      try{
        const vivas = vivo.querySelectorAll('img'), copias = copia.querySelectorAll('img');
        copias.forEach((img,i)=>{
          const v = vivas[i];
          img.setAttribute('alt','');
          if(!img.getAttribute('src') || (v && v.complete && !v.naturalWidth)){
            const marco = img.closest('.ac-logo-wrap');
            (marco || img).remove();
          }
        });
      }catch(_eL){}
      /* 2.6.4 · D: los documentos sin firmar salen pequeños, marcados «Borrador – no firmado». */
      copia.querySelectorAll('article[data-iasyn-doc]').forEach(art=>{
        const sello = art.querySelector(':scope > .iasyn-sello');
        if(sello && sello.querySelector('.iasyn-sello-pend')) art.classList.add('aih-borrador');
      });
      const doc = copia.querySelector('.aih-doc');
      if(doc){ doc.style.transform=''; doc.style.zoom=''; doc.style.margin=''; }
      return copia.innerHTML;
    }catch(_e){ return state.htmlDocumento; }
  }

  /* ========================================================================
     ORQUESTADOR PRINCIPAL
  ======================================================================== */
  async function construirModelo(idPaciente, token, soloAtencion){
    /*
      V2.3 — SOLAPAMIENTO SEGURO DE LECTURAS
      Todas las fuentes conservan sus mismos GET. La única diferencia es temporal:
      en cuanto listarAtenciones termina, se encola el detalle por id_atencion sin
      esperar a que concluyan médicos/configuración/colecciones globales.
      MAX_GET_CONCURRENCIA limita globalmente SOLO las lecturas de este informe.
    */
    /* IASYN 2.4.0: primero el pedido único; si no está disponible, nada cambia. */
    avanceCarga('Leyendo el expediente del paciente…',10);
    try{ await prepararLoteInforme(idPaciente, soloAtencion); }catch(_e){ loteInforme = null; }
    avanceCarga('Expediente leído. Ordenando atenciones…',55);
    if(token !== state.token) throw new Error('La generación anterior fue cancelada por un nuevo contexto.');

    const pacienteP = cargarPaciente(idPaciente);
    const historiasP = cargarHistoriasPaciente(idPaciente);
    const atencionesP = cargarAtencionesPaciente(idPaciente);
    const medicosP = cargarMedicos();
    const configuracionP = cargarConfiguracion();

    const atenciones = await atencionesP;

    if(token !== state.token) throw new Error('La generación anterior fue cancelada por un nuevo contexto.');

    /*
      V2.5.1 — optimización conservadora:
      se conservan todos los GET y MAX_GET_CONCURRENCIA = 8. Las colecciones
      globales arrancan después de conocer las atenciones, evitando ocupar antes
      la cola con lecturas globales que todavía no pueden asociarse.
    */
    /* 2.28.2: con soloAtencion se lee el detalle solo de esa consulta (si no aparece, todas, como antes). */
    let paraDetalle = atenciones || [];
    if(txt(soloAtencion)){
      const una = paraDetalle.filter(a=>txt(a?.id_atencion) === txt(soloAtencion));
      if(una.length) paraDetalle = una;
    }
    const totalAt = paraDetalle.length;
    let listasAt = 0;
    const detalleAtencionesP = Promise.all(
      paraDetalle.map(a=>cargarModuloAtencion(a).then(r=>{
        listasAt++;
        avanceCarga(`Atención ${listasAt} de ${totalAt}…`,55 + Math.round(35*listasAt/Math.max(1,totalAt)));
        return r;
      }))
    );
    const globalesP = cargarColeccionesGlobales();

    const [paciente, historias, medicos, configuracion, globalesBase, detalleAtenciones] = await Promise.all([
      pacienteP,
      historiasP,
      medicosP,
      configuracionP,
      globalesP,
      detalleAtencionesP
    ]);

    if(token !== state.token) throw new Error('El paciente cambió durante la generación del informe.');
    if(idPacienteSeleccionado() && idPacienteSeleccionado() !== idPaciente){
      throw new Error('El paciente seleccionado cambió durante la generación. Vuelva a abrir el informe.');
    }

    loteInforme = null;   /* IASYN 2.4.0: el pedido único solo sirve para esta generación */
    configuracionInforme = configuracion || null;   /* 2.6.0 */
    const historia = historiaConAntecedentes(historias || []);
    const relacion = construirRelacion(idPaciente,historias,atenciones);
    const globales = asociarColecciones(detalleAtenciones,globalesBase,relacion);

    return {
      institucion:normalizarInstitucion(configuracion),
      paciente:normalizarPaciente(paciente,historia),
      historia,
      medicos,
      atenciones:detalleAtenciones,
      globales,
      relacion
    };
  }

  function reiniciarEstadoGeneracion(idPaciente){
    state.idPaciente = idPaciente;
    state.datos = null;
    state.htmlDocumento = '';
    state.validacion = null;
    state.fuentes = {};
    state.advertencias = [];
    state.errores = [];
    state.excluidos = {sinPertenencia:0,sinAtencion:0,atencionesSinContenido:0};
    reiniciarRendimiento();
  }

  async function abrir(){
    if(state.cargando) return;

    const idPaciente = idPacienteSeleccionado();
    if(!idPaciente){
      alert('Seleccione primero un paciente en Historia Clínica para generar el Informe Histórico.');
      return;
    }

    /* 2.25.4: si el expediente ya se está leyendo en segundo plano, se espera esa misma lectura
       ANTES de tomar turno (así no se cancela). «Actualizar información» no espera: lee de nuevo. */
    if(state.forzarFresco !== true && ip3Precarga && ip3Precarga.idPaciente === idPaciente){
      state.cargando = true;
      try{
        mostrarCargando('Preparando el informe clínico histórico…');
        const u = state.ultimoAvance; if(u) avanceCarga(u.paso, u.pct);
      }catch(_e){}
      try{ await ip3Precarga.promesa; }catch(_e){}
      state.cargando = false;
    }
    const token = ++state.token;
    state.cargando = true;
    /* 2.6.0 · Memoria corta: si el informe de ESTE paciente se armó hace menos de
       90 s, se muestra al instante. «Actualizar información» siempre lee de nuevo. */
    const forzar = state.forzarFresco === true;
    state.forzarFresco = false;
    const memo = state.memoInforme;
    const usarMemo = !forzar && memo && memo.idPaciente === idPaciente && (Date.now()-memo.t) < 300000;
    reiniciarEstadoGeneracion(idPaciente);
    mostrarCargando(usarMemo ? 'Abriendo el informe…' : undefined);

    try{
      let modelo;
      if(usarMemo){
        modelo = memo.modelo;
        firmadosInforme = memo.firmados;
        configuracionInforme = memo.configuracion;
        state.fuentes = Object.assign({},memo.fuentes || {});
        state.advertencias = (memo.advertencias || []).slice();
      }else{
        modelo = await construirModelo(idPaciente,token);
      }
      if(token !== state.token) return;
      if(!usarMemo){
        state.memoInforme = {idPaciente, t:Date.now(), modelo, firmados:firmadosInforme, configuracion:configuracionInforme, fuentes:Object.assign({},state.fuentes || {}), advertencias:(state.advertencias || []).slice()};
      }

      avanceCarga('Armando el informe…',95);
      state.datos = modelo;
      state.htmlDocumento = construirDocumento(modelo);
      state.validacion = validarModelo(modelo);
      renderPreview(state.validacion);
    }catch(error){
      console.error(MODULO,error);
      state.errores.push(error?.message || String(error));
      mostrarError(error);
    }finally{
      if(token === state.token){
        state.cargando = false;
        const fin = relojMs();
        state.rendimiento.fin_ms = fin;
        state.rendimiento.total_ms = Math.max(0,fin-Number(state.rendimiento.inicio_ms || fin));

        try{
          console.info(`${MODULO} V2.3 rendimiento`, {
            total_ms:Math.round(state.rendimiento.total_ms),
            solicitudes:state.rendimiento.solicitudes,
            pico_concurrencia:state.rendimiento.pico_concurrencia,
            endpoints:Object.fromEntries(
              Object.entries(state.rendimiento.endpoints || {}).map(([accion,m])=>[
                accion,
                {
                  solicitudes:m.solicitudes,
                  exitos:m.exitos,
                  errores:m.errores,
                  total_ms:Math.round(m.total_ms),
                  red_ms:Math.round(m.red_ms),
                  cola_ms:Math.round(m.cola_ms),
                  max_ms:Math.round(m.max_ms)
                }
              ])
            )
          });
        }catch(_e){}
      }
    }
  }

  async function actualizar(){
    if(state.cargando) return;
    state.forzarFresco = true;   /* 2.6.0: nunca usa la memoria corta */
    return abrir();
  }

  /* ========================================================================
     2.25.0 · INFORME IMPRESO PROFESIONAL (A4 / Carta) — orden del dueño 11/12
     Hoja limpia como la simulación aprobada: encabezado del centro (Configuración),
     módulos con datos (los vacíos no salen), diagnósticos en tabla CIE-10,
     prescripción en tabla, cada documento en UNA línea dentro de su módulo
     (solo firmados; borradores con la opción), consulta sin registros nombrada,
     firma del médico al pie (bloque de certificados), paginación medida
     (informe_impreso.js). La vista en pantalla NO cambia.
     Si informe_impreso.js no está cargado, se imprime como antes.
  ======================================================================== */
  /* ========================================================================
     1.13.1 · HOJA IMPRESA PREMIUM (pedido del dueño 11/12 20:31): solo cambia
     CÓMO se escribe en el papel. No cambia datos, ni la vista en pantalla.
     Si algo falla, cada parte vuelve sola a la forma anterior.
  ======================================================================== */
  var IP3_ACTIVO = false;
  function ip3Fechas(t){
    return txt(t).replace(/\b(\d{4})-(\d{2})-(\d{2})(?:T[\d:.]+Z?)?\b/g,(m,y,mo,d)=>`${d}/${mo}/${y}`);
  }
  /* 1.13.3 · inteligente: un dato sin llenar (número o palabra) no se imprime */
  const IP3_SIN_DATO = /^(0+([.,]0+)?|[-–—_.?]+|n\/?a|s\/?d|no aplica|sin datos?|sin dato registrado|no registra(do|da)?|no especificad[oa]|no consignad[oa]|pendiente|seleccione.*|--+.*--+|null|undefined|vac[ií]o)$/i;
  function ip3Vacio(v){ const t = txt(v).replace(/[.:;,\s]+$/,''); return !t || IP3_SIN_DATO.test(t) || esPlaceholder(t,{ceroVacio:true}); }
  function ip3LimpiarDetalle(t){
    let x = ip3Fechas(t);
    x = x.split(/\s*·\s*/).filter(seg=>{ const m = seg.match(/^([^:]{1,45}):\s*([\s\S]*)$/); return m ? !ip3Vacio(m[2]) : !ip3Vacio(seg); }).join(' · ');
    x = x.replace(/(^|·\s*)Detalle:\s*/gi,'$1');
    x = x.replace(/\s*:\s*(?=\S)/g,': ').replace(/\s+·\s+/g,' · ').replace(/\s{2,}/g,' ').trim();
    return x;
  }
  function ip3LimpiarNarrativa(t){
    return String(t || '').split(/\r?\n/).map(l=>l.replace(/\s+$/,'')).filter(l=>!/^\s*[-–—•·*]?\s*$/.test(l)).join('\n');
  }
  function ip3Cap(t){ t = txt(t); return t ? t.charAt(0).toUpperCase() + t.slice(1) : ''; }
  /* Vacunas: «Dosis 1: Aplicada / Obs.: Al día…» ×4 → «4 dosis aplicadas · Al día según refiere». */
  function ip3Vacuna(detalle){
    const d = txt(detalle);
    const marca = (d.match(/Marca:\s*([^·]+)/i) || [])[1];
    const dosis = d.split(/·\s*(?=Dosis\b)/i).filter(x=>/^\s*Dosis\b/i.test(x));
    if(!dosis.length) return ip3LimpiarDetalle(d);
    let aplicadas = 0; const otras = [], obs = [], fechas = [];
    dosis.forEach(x=>{
      const num = txt((x.match(/^\s*Dosis\s*([^:]*):/i) || [])[1]);
      if(/Aplicada/i.test(x)) aplicadas++;
      const o = txt((x.match(/Obs\.?:\s*([^/·]+)/i) || [])[1]); if(o && !obs.some(y=>norm(y)===norm(o))) obs.push(o);
      const ad = txt((x.match(/Administrada:\s*([^/·]+)/i) || [])[1]); if(ad) fechas.push(`${num || 'dosis'}: ${ip3Fechas(ad)}`);
      const pr = txt((x.match(/Programada:\s*([^/·]+)/i) || [])[1]); if(pr && !/Aplicada/i.test(x)) otras.push(`${num ? 'dosis '+num : 'dosis'} programada ${ip3Fechas(pr)}`);
    });
    const partes = [];
    if(aplicadas) partes.push(`${aplicadas} dosis aplicada${aplicadas===1?'':'s'}`);
    if(fechas.length) partes.push(fechas.join(', '));
    partes.push(...otras);
    if(obs.length) partes.push(obs.join('; '));
    if(marca && !/no recuerd|desconoc|no sabe/i.test(marca)) partes.push('Marca: ' + txt(marca).replace(/^[A-Z]{2,5}\s*\/\s*/,''));
    return partes.join(' · ');
  }
  function ip3PulirAntecedentes(titulo, items){
    const t = norm(titulo);
    let lista = items.map(x=>({titulo:txt(x.titulo), detalle:txt(x.detalle)}));
    if(/vacuna/.test(t)) lista = lista.map(x=>({titulo:x.titulo, detalle:ip3Vacuna(x.detalle)}));
    else lista = lista.map(x=>{
      const det0 = txt(x.detalle).replace(/^\s*detalle\s*:\s*/i,'');
      const esCont = /^(gesta|gestas|partos?|ces[aá]reas?|abortos?|hijos? vivos?|hijos? muertos?|ect[oó]picos?|molas?)\s*#?\s*$/i.test(txt(x.titulo)) && /^\d+$/.test(det0);
      return {titulo:x.titulo, detalle:esCont ? det0 : ip3LimpiarDetalle(x.detalle), _hubo:!esCont && valorClinico(x.detalle)};
    });
    /* si el dato venía con algo pero era todo vacío (0, -, «sin datos»…), la línea entera no sale */
    lista = lista.filter(x=>!(x._hubo && !valorClinico(x.detalle)) && !ip3Vacio(x.titulo));
    if(/habito/.test(t)){
      /* mismos datos en varios hábitos → una sola línea («Tabaco, alcohol y café: …») */
      const grupos = [];
      lista.forEach(x=>{ const g = grupos.find(y=>norm(y.detalle) === norm(x.detalle)); if(g) g.nombres.push(x.titulo); else grupos.push({nombres:[x.titulo], detalle:x.detalle}); });
      lista = grupos.map(g=>{
        const n = g.nombres.map((y,i)=>i ? y.toLowerCase() : y);
        return {titulo: n.length > 1 ? n.slice(0,-1).join(', ') + ' y ' + n[n.length-1] : n[0], detalle:g.detalle};
      });
    }
    /* 1.13.3 · inteligente: lo que no tiene dato (0, -, N/A) no se imprime.
       Contadores obstétricos: una sola línea (G·P·C·A·HV); si todos son 0 → «Nuligesta». */
    const VACIO = /^(0+([.,]0+)?|-+|—|n\/?a|s\/?d|no aplica)$/i;
    const CONT = /^(gesta|gestas|partos?|ces[aá]reas?|abortos?|hijos? vivos?|hijos? muertos?|ect[oó]picos?|molas?)\s*#?\s*$/i;
    const SIGLA = t=>{ t = norm(t); return /gesta/.test(t)?'G':/parto/.test(t)?'P':/cesarea/.test(t)?'C':/aborto/.test(t)?'A':/vivo/.test(t)?'HV':/muerto/.test(t)?'HM':/ectopico/.test(t)?'E':/mola/.test(t)?'M':''; };
    const contadores = lista.filter(x=>CONT.test(txt(x.titulo)) && /^\d+$/.test(txt(x.detalle)));
    let resto = lista.filter(x=>contadores.indexOf(x) < 0 && !(valorClinico(x.detalle) && ip3Vacio(x.detalle)));
    if(contadores.length){
      const conValor = contadores.filter(x=>Number(x.detalle) > 0);
      const linea = conValor.length
        ? {titulo:'Fórmula obstétrica', detalle:contadores.map(x=>SIGLA(x.titulo) + txt(x.detalle)).join(' · ')}
        : (contadores.some(x=>/gesta/i.test(x.titulo)) ? {titulo:'Nuligesta', detalle:''} : null);
      if(linea){ const i = lista.indexOf(contadores[0]); const antes = resto.filter(x=>lista.indexOf(x) < i); resto = antes.concat([linea], resto.filter(x=>lista.indexOf(x) > i)); }
    }
    return resto.filter(x=>valorClinico(x.titulo));
  }
  function ip3AntecedenteHTML(titulo, items, clase){
    /* 1.13.1 · simétrico: título del grupo a la izquierda, una línea por dato a la derecha (como el examen físico). */
    return `<div class="ip3-antr ${clase || ''}"><div class="ip3-antt">${esc(titulo)}</div><div class="ip3-antv">${items.map(x=>
      `<div${valorClinico(x.detalle) && (txt(x.titulo).length + txt(x.detalle).length) > 70 ? ' class="larga"' : ''}>${valorClinico(x.detalle) ? `<b>${esc(x.titulo)}</b><span>${esc(x.detalle)}</span>` : `<span class="solo">${esc(x.titulo)}</span>`}</div>`).join('')}</div></div>`;
  }
  /* Signos vitales en una sola franja, con unidades. */
  function ip3ConUnidad(v, u){ v = txt(v); return /^[\d.,]+$/.test(v) && u ? `${v} ${u}` : v; }
  function ip3Vitales(examen, preatencionLista, extra){
    const pre = ultimoRegistro(preatencionLista) || {}, ex = examen || {};
    const el = (claves,o={}) => vital(ex,claves,o) || vital(pre,claves,o);
    const pa = el(['presion_arterial','pa']);
    const pares = [
      ['Presión arterial', pa ? (/mm\s*hg/i.test(pa) ? pa : `${txt(pa).replace(/\s+/g,'')} mmHg`) : ''],
      ['Frec. cardíaca', ip3ConUnidad(el(['frecuencia_cardiaca','fc']),'lpm')],
      ['Frec. respiratoria', ip3ConUnidad(el(['frecuencia_respiratoria','fr']) || (extra && extra.fr) || '','rpm')],
      ['Temperatura', ip3ConUnidad(el(['temperatura']),'°C')],
      ['Saturación O₂', ip3ConUnidad(el(['saturacion','spo2']),'%')],
      ['Peso', ip3ConUnidad(el(['peso_kg','peso']),'kg')],
      ['Talla', ip3ConUnidad(el(['talla_cm','talla']),'cm')],
      ['IMC', ip3ConUnidad(el(['imc']),'kg/m²')]
    ].filter(([,v])=>valorClinico(v));
    return pares.length ? `<div class="ip3-vit">${pares.map(([l,v])=>`<div><span>${esc(l)}</span><b>${esc(v)}</b></div>`).join('')}</div>` : '';
  }
  /* «Frecuencia respiratoria: 18 | Examen físico regional: Abdomen: … || Genitales: Observación: …»
     → una línea por zona, sin repetir. Devuelve null si el texto no tiene esa forma. */
  const IP3_ETIQ = /^(observaci[oó]n(es)?|hallazgos?( regionales| generales)?|detalle|descripci[oó]n|resultado)$/i;
  const IP3_VITAL = /^(frecuencia respiratoria|fr|frecuencia card[ií]aca|fc|temperatura|saturaci[oó]n|presi[oó]n arterial|pa|peso|talla|imc)$/i;
  function ip3ParsearExamen(texto){
    const t = txt(texto);
    if(!t || !/[|]/.test(t) || !/:/.test(t)) return null;
    const zonas = [], vitales = {};
    let actual = null;
    const zona = n=>{ n = ip3Cap(txt(n).replace(/\s+/g,' ')); let z = zonas.find(x=>norm(x.n) === norm(n)); if(!z){ z = {n, f:[]}; zonas.push(z); } return z; };
    t.split(/\|+/).map(x=>txt(x)).filter(Boolean).forEach(tok=>{
      tok = tok.replace(/^examen f[ií]sico( regional| por sistemas| general)?\s*:\s*/i,'');
      let m = tok.match(/^([^:]{2,40}):\s*([\s\S]*)$/);
      if(m && IP3_VITAL.test(txt(m[1]))){ if(/respir|^fr$/i.test(txt(m[1]))) vitales.fr = txt(m[2]); return; }
      if(m && !IP3_ETIQ.test(txt(m[1]))){ actual = zona(m[1]); tok = m[2]; }
      if(!actual) actual = zona('General');
      let resto = tok, antes;
      do{ antes = resto; resto = txt(resto.replace(/^(observaci[oó]n(es)?|hallazgos?( regionales| generales)?|detalle)\s*:\s*/i,'').replace(new RegExp('^' + actual.n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&') + '\\s*:\\s*','i'),'')); }while(resto !== antes);
      if(valorClinico(resto)) actual.f.push(resto);
    });
    /* sin repetir: ni dentro de una zona ni entre zonas */
    const vistos = [];
    zonas.forEach(z=>{
      z.f = z.f.filter(f=>{ const k = norm(f).replace(/[.;,\s]+$/,''); if(!k || vistos.some(v=>v === k || (k.length > 20 && v.includes(k)))) return false; vistos.push(k); return true; });
    });
    const ok = zonas.filter(z=>z.f.length);
    return ok.length || vitales.fr ? {zonas:ok, vitales} : null;
  }
  function ip3Examen(examen, preatencionLista){
    const general = examen ? primer(examen.examen_fisico, examen.examen_general, examen.hallazgos_generales, examen.observaciones_examen) : '';
    const parseado = typeof general === 'string' ? ip3ParsearExamen(general) : null;
    const partes = [];
    const vit = ip3Vitales(examen, preatencionLista, parseado && parseado.vitales);
    if(vit) partes.push(bloque('Signos vitales', vit));
    if(parseado){
      if(parseado.zonas.length) partes.push(bloque('Hallazgos por zona', `<div class="ip3-exr">${parseado.zonas.map(z=>
        `<div><b>${esc(z.n)}</b><span>${esc(z.f.map(f=>ip3Cap(f).replace(/[.\s]+$/,'')).join('. ') + '.')}</span></div>`).join('')}</div>`));
    }else if(examen){
      const cGeneral = contenidoEstructurado(general,{});
      if(cGeneral) partes.push(bloque('Hallazgos', cGeneral));
    }
    if(examen){
      const sistemas = primer(examen.examenes_sistemas, examen.sistemas, examen.sistemas_json, examen.revision_sistemas_json, examen.revision_sistemas);
      const regional = primer(examen.examenes_regionales, examen.regionales, examen.regional_json, examen.examen_regional);
      const cS = contenidoEstructurado(sistemas,{excluirClaves:[/no_valorado/,/estado/]});
      const cR = contenidoEstructurado(regional,{excluirClaves:[/no_valorado/,/estado/]});
      if(cS && !contenidoEquivalente(txt(sistemas),txt(general))) partes.push(bloque('Examen por sistemas',cS));
      if(cR && !contenidoEquivalente(txt(regional),txt(general)) && !parseado) partes.push(bloque('Examen regional',cR));
    }
    return partes.length ? `<section class="aih-module"><h3 class="aih-module-title">Examen físico</h3>${partes.join('')}</section>` : '';
  }
  /* Plan: órdenes e interconsultas en tabla (sin repetir) e indicaciones en viñetas a dos columnas. */
  function ip3Lista(v){
    const p = parseJSON(v,null);
    if(Array.isArray(p)) return p;
    if(p && typeof p === 'object') return Array.isArray(p.items) ? p.items : [p];
    return txt(v) ? txt(v).split(/\r?\n+/).map(x=>txt(x).replace(/^\s*(\d+[.)]|[-–•·*])\s*/,'')).filter(Boolean) : [];
  }
  function ip3PlanCampo(titulo, v){
    const t = norm(titulo);
    if(/orden/.test(t)){
      const filas = []; const vistos = new Set();
      ip3Lista(v).forEach(o=>{
        const n = typeof o === 'string' ? o : txt(o && (o.orden || o.nombre || o.examen || o.descripcion));
        if(!valorClinico(n)) return;
        const cat = typeof o === 'object' ? txt(o.cat || o.categoria) : '';
        const obs = typeof o === 'object' ? txt(o.obs || o.observacion) : '';
        const k = norm(n + '|' + cat); if(vistos.has(k)) return; vistos.add(k);
        filas.push({n, obs, cat:ip3Cap(cat.toLowerCase())});
      });
      if(!filas.length) return '';
      const conArea = filas.some(f=>valorClinico(f.cat));   /* sin áreas: una sola columna (no queda una columna vacía) */
      return `<table class="ip3-tab"><thead><tr><th>Examen / procedimiento</th>${conArea?'<th style="width:38mm">Área</th>':''}</tr></thead><tbody>${filas.map(f=>
        `<tr><td><b>${esc(f.n)}</b>${valorClinico(f.obs)?`<small>${esc(f.obs)}</small>`:''}</td>${conArea?`<td>${esc(f.cat)}</td>`:''}</tr>`).join('')}</tbody></table>`;
    }
    if(/interconsult/.test(t)){
      const lista = [];
      ip3Lista(v).forEach(o=>{
        if(!o || typeof o !== 'object'){ if(valorClinico(o)) lista.push({especialidad:txt(o)}); return; }
        const x = {tipo:txt(o.tipo), especialidad:txt(o.especialidad), prioridad:txt(o.prioridad), profesional:txt(o.profesional), motivo:txt(o.motivo), observaciones:txt(o.observaciones || o.observacion)};
        if(![x.tipo,x.especialidad,x.motivo,x.observaciones].some(y=>valorClinico(y))) return;
        const igual = lista.find(y=>norm(y.especialidad) === norm(x.especialidad) && norm(y.tipo) === norm(x.tipo) && (!y.profesional || !x.profesional || norm(y.profesional) === norm(x.profesional)));
        if(igual){ ['prioridad','profesional','motivo','observaciones'].forEach(k=>{ if(!valorClinico(igual[k]) && valorClinico(x[k])) igual[k] = x[k]; }); return; }
        lista.push(x);
      });
      if(!lista.length) return '';
      return `<table class="ip3-tab"><thead><tr><th>Especialidad</th><th style="width:22mm">Tipo</th><th style="width:22mm">Prioridad</th><th>Motivo</th></tr></thead><tbody>${lista.map(x=>
        `<tr><td><b>${esc(x.especialidad || '—')}</b>${valorClinico(x.profesional)?`<small>${esc(x.profesional)}</small>`:''}</td><td>${esc(x.tipo)}</td><td>${esc(x.prioridad)}</td><td>${esc([x.motivo,x.observaciones].filter(y=>valorClinico(y)).join(' · '))}</td></tr>`).join('')}</tbody></table>`;
    }
    if(/indicacion/.test(t)){
      const items = ip3Lista(v).map(x=>typeof x === 'string' ? x : txt(x && (x.texto || x.indicacion || x.descripcion || x.nombre))).map(x=>txt(x)).filter(x=>valorClinico(x));
      const unicos = items.filter((x,i)=>items.findIndex(y=>norm(y)===norm(x)) === i);
      return unicos.length ? `<ul class="ip3-ind${unicos.length < 6 ? ' una' : ''}">${unicos.map(x=>`<li>${esc(ip3Cap(x))}</li>`).join('')}</ul>` : '';
    }
    return '';
  }
  function ip3Edad(nacimiento, ref){
    const n = fechaISO(nacimiento), r = fechaISO(ref) || ahoraGuayaquil().slice(0,10);
    if(!n || !r) return '';
    const [ny,nm,nd] = n.split('-').map(Number), [ry,rm,rd] = r.split('-').map(Number);
    let a = ry - ny; if(rm < nm || (rm === nm && rd < nd)) a--;
    return a >= 0 && a < 130 ? `${a} año${a===1?'':'s'}` : '';
  }
  function firmadoDe(tipo, id, version){
    if(!Array.isArray(firmadosInforme) || !txt(id)) return null;
    const T = txt(tipo).toUpperCase(), I = txt(id);
    return firmadosInforme.filter(x=>
      txt(x.tipo_documento).toUpperCase() === T &&
      [x.id_documento_origen,x.id_receta,x.id_certificado,x.id_recomendacion].map(txt).includes(I) &&
      (T !== 'ORDEN_MEDICA' || !version || !txt(x.version_documento) || txt(x.version_documento) === txt(version))
    ).pop() || null;
  }
  function ip3Estado(f){
    if(!f) return '<span class="bor">Borrador – no firmado</span>';
    const fe = fechaVista(f.firmado_en || f.fecha_firma);
    const h = horaVista(f.firmado_en || f.fecha_firma);
    return `<span class="ok">✓ Firmado electrónicamente${fe?` el ${esc(fe)}`:''}${h && h !== txt(f.firmado_en || f.fecha_firma)?` ${esc(h)}`:''}</span>`;
  }
  /* Documentos de una atención, cada uno en una línea. Devuelve {html, borradores:{modulo:n}, anexos:[data-iasyn-doc]}. */
  function ip3Documentos(d, conBorradores){
    const out = {bloques:[], borradores:{}, anexos:[]};
    const linea = (titulo, fecha, contenido, f)=>`<div class="dl"><b>${esc(titulo)}</b>${fecha?` · ${esc(fecha)}`:''}${contenido?` · ${esc(contenido)}`:''} · ${ip3Estado(f)}</div>`;
    const modulo = (nombre, items)=>{
      const filas = [];
      items.forEach(it=>{
        if(it.f){ filas.push(linea(it.t,it.fe,it.c,it.f)); out.anexos.push(it.doc); }
        else{
          out.borradores[nombre] = (out.borradores[nombre] || 0) + 1;
          if(conBorradores) filas.push(linea(it.t,it.fe,it.c,null));
        }
      });
      if(filas.length) out.bloques.push(`<div class="blk"><div class="bk">${esc(nombre)}</div>${filas.join('')}</div>`);
    };
    const recetas = (d.recetas || []).filter(r=>!/(anulad|cancelad|eliminad)/.test(norm(r?.estado || r?.estado_receta)) && parseMedicamentos(r?.medicamento || r?.medicamentos || r?.receta_medica).length > 0);
    modulo('Recetas', recetas.map(r=>{
      const n = parseMedicamentos(r.medicamento || r.medicamentos || r.receta_medica).length;
      return {t:'Receta médica', fe:fechaVista(r.fecha_receta || r.fecha_emision || r.creado_en), c:`${n} medicamento${n===1?'':'s'}${txt(r.id_receta)?` · ${txt(r.id_receta)}`:''}`, f:firmadoDe('RECETA',r.id_receta), doc:'RECETA|'+txt(r.id_receta)};
    }));
    const ordenes = arr(d.ordenes).filter(o=>txt(o?.id_orden) && !/anulad|reemplaz|eliminad/.test(norm(o?.estado)));
    modulo('Órdenes médicas', ordenes.map(o=>{
      const det = parseJSON(o.detalle_json,{}) || {};
      const items = (Array.isArray(det.items)?det.items:[]).map(x=>typeof x === 'string' ? x : txt(x && (x.orden || x.nombre || x.examen || x.procedimiento || x.descripcion || x.texto || x.nombre_examen))).filter(valorClinico);
      return {t:'Orden médica', fe:fechaVista(o.fecha_emision || det.fecha_emision || o.creado_en), c:items.slice(0,6).join(', ') + (items.length>6?` y ${items.length-6} más`:''), f:firmadoDe('ORDEN_MEDICA',o.id_orden,o.version), doc:'ORDEN_MEDICA|'+txt(o.id_orden)+'|'+txt(o.version || '1')};
    }));
    let recos = arr(d.recomendacionesLista);
    if(!recos.length && d.recomendaciones && txt(d.recomendaciones.id_recomendacion)) recos = [d.recomendaciones];
    modulo('Recomendaciones', recos.filter(r=>txt(r?.id_recomendacion) && !/(anulad|cancelad|eliminad)/.test(norm(r?.estado))).map(r=>{
      const det = parseJSON(r.detalle_json,{}) || {};
      const temas = [['Recomendaciones generales',primer(det.recomendaciones_generales,det.recomendaciones,r.recomendaciones_generales,r.recomendaciones)],['Dieta y cuidados',primer(det.cuidados,det.cuidados_generales,det.dieta,r.cuidados)],['Signos de alarma',primer(det.signos_alarma,det.alertas,r.signos_alarma)],['Signos de infección',primer(det.signos_infeccion,det.infeccion,r.signos_infeccion)],['Seguimiento',primer(det.seguimiento,r.seguimiento,r.proximo_control)]]
        .filter(([,v])=>valorClinico(v)).map(([t])=>t);
      return {t:'Recomendaciones médicas', fe:fechaVista(r.fecha_recomendacion || r.fecha_emision || r.creado_en), c:temas.join(', '), f:firmadoDe('RECOMENDACION',r.id_recomendacion), doc:'RECOMENDACION|'+txt(r.id_recomendacion)};
    }));
    const certs = (d.certificados || []).filter(r=>txt(r?.id_certificado) && !/(anulad|cancelad|eliminad)/.test(norm(r?.estado)));
    modulo('Certificados', certs.map(r=>{
      const det = parseJSON(r.detalle_json,{}) || {};
      const dias = txt(det.dias_reposo || r.dias_reposo);
      const dx = (Array.isArray(det.diagnosticos)?det.diagnosticos:[]).map(x=>cieConPunto(x && (x.codigo_cie10 || x.codigo))).filter(valorClinico);
      const c = [
        valorClinico(dias) && Number(dias) > 0 ? `Reposo ${dias} día${Number(dias)===1?'':'s'}${valorClinico(det.reposo_desde)?` (${fechaVista(det.reposo_desde)}${valorClinico(det.reposo_hasta)?` – ${fechaVista(det.reposo_hasta)}`:''})`:''}` : '',
        dx.length ? `Dx ${dx.join(', ')}` : ''
      ].filter(Boolean).join(' · ');
      return {t:txt(primer(r.tipo_certificado,det.tipo_certificado)) || 'Certificado médico', fe:fechaVista(r.fecha_emision || r.fecha_certificado || r.creado_en), c, f:firmadoDe('CERTIFICADO',r.id_certificado), doc:'CERTIFICADO|'+txt(r.id_certificado)};
    }));
    const adj = (d.documentos || []).filter(r=>!/(anulad|cancelad|eliminad)/.test(norm(r?.estado || r?.estado_documento)));
    const adjF = adj.map(r=>{
      const nombre = primer(r.nombre_documento,r.archivo_nombre,r.nombre_archivo,r.titulo);
      if(!valorClinico(nombre)) return '';
      return `<div class="dl"><b>${esc(primer(r.categoria,r.tipo_documento) || 'Documento')}</b> · ${esc(fechaVista(r.fecha_documento || r.fecha_atencion || r.creado_en))} · ${esc(nombre)}</div>`;
    }).filter(Boolean);
    if(adjF.length) out.bloques.push(`<div class="blk"><div class="bk">Exámenes y documentos adjuntos</div>${adjF.join('')}</div>`);
    return out;
  }
  function ip3TablaDx(lista){
    const v = (lista || []).filter(d=>{
      if(/(anulad|eliminad|inactiv|cancelad)/.test(norm(d?.estado || d?.estado_registro))) return false;
      return [d?.codigo_cie10,d?.cie10,d?.codigo,d?.diagnostico,d?.descripcion,d?.nombre,d?.nombre_diagnostico].some(x=>valorClinico(x));
    });
    if(!v.length) return '';
    return `<table><thead><tr><th style="width:17mm">CIE-10</th><th>Descripción</th><th style="width:22mm" class="c">Tipo</th><th style="width:18mm" class="c">Principal</th></tr></thead><tbody>${v.map(d=>{
      const pr = d.principal !== undefined ? d.principal : d.es_principal;
      const esP = pr === true || ['si','sí','true','1','principal'].includes(norm(pr));
      const tipo = norm(d.tipo_diagnostico || d.tipo || d.clasificacion);
      const def = /defin/.test(tipo);
      return `<tr><td><b>${esc(cieConPunto(d.codigo_cie10 || d.cie10 || d.codigo))}</b></td><td>${esc(d.diagnostico || d.descripcion || d.nombre || d.nombre_diagnostico)}</td><td class="c"><span class="tag ${def?'tdef':'tpre'}">${def?'Definitivo':'Presuntivo'}</span></td><td class="c">${esP?'Sí':''}</td></tr>`;
    }).join('')}</tbody></table>`;
  }
  function ip3Atencion(d, numero, medicos, opciones){
    const a = d.atencion || {};
    const medico = medicoDeAtencion(a,medicos);
    const n = a.numero_consulta || a.consulta || numero;
    const fecha = fechaVista(a.fecha_atencion || a.fecha_consulta || a.fecha);
    const hora = horaVista(a.hora_atencion || a.hora_consulta || a.hora);
    const estado = txt(a.estado_atencion || a.estado);
    const det = [fecha, hora, txt(a.tipo_atencion || a.tipo), medico.especialidad, medico.nombre].filter(valorClinico).map(esc).join(' · ');
    const B = (t,c)=>{
      if(!c) return '';
      /* 2.25.1: sin título repetido («Examen físico / Examen físico»). */
      const h = `<h3>${esc(t)}</h3>`;
      const i = c.indexOf(h);
      if(i >= 0 && i < 160 && /<section class="aih-block[^"]*">$/.test(c.slice(0,i))) c = c.slice(0,i) + c.slice(i+h.length);
      return `<div class="blk"><div class="bk">${esc(t)}</div>${c}</div>`;
    };
    const partes = [
      B('Anamnesis', renderAnamnesis(d.anamnesis)),
      B('Examen físico', renderExamen(d.examen,d.preatencion)),
      B('Obstetricia', renderObstetricia(d.obstetricia)),
      B('Ginecología', renderGinecologia(d.ginecologia)),
      B('Estética', renderEstetica(d.estetica)),
      B('Diagnósticos (CIE-10)', ip3TablaDx(d.diagnosticos)),
      B('Plan de tratamiento · prescripción', renderPlan(d.plan))
    ].filter(Boolean);
    const docs = opciones.modo === 'resumido' ? {bloques:[],borradores:{},anexos:[]} : ip3Documentos(d, opciones.borradores);
    Object.keys(docs.borradores).forEach(k=>{ opciones.borr[k] = (opciones.borr[k] || 0) + docs.borradores[k]; });
    docs.anexos.forEach(x=>opciones.anexos.push({doc:x, id:txt(a.id_atencion)}));
    const cuerpo = partes.concat(docs.bloques).join('');
    const cab = `<div class="ch"><span class="num">Consulta ${esc(n)}</span><span class="det">${det}</span>${estado?`<span class="est${/abiert/.test(norm(estado))?' ab':''}">${esc(estado)}</span>`:''}</div>`;
    return `<div class="cons${opciones.primera?' primera':''}">${cab}${cuerpo ? `<div class="cb">${cuerpo}</div>` : '<div class="vacia">Sin registros clínicos en esta atención.</div>'}</div>`;
  }
  function ip3Centro(inst){
    return {nombre:inst.nombre_comercial === 'IASYN' ? '' : inst.nombre_comercial, subtitulo:inst.subtitulo, ruc:inst.ruc, logo:inst.logo,
      direccion:inst.direccion, ciudad:inst.ciudad, telefono:inst.telefono, correo:inst.email};
  }
  function ip3Codigo(pre, base){
    let x = 0x811c9dc5; const s = txt(base);
    for(let i=0;i<s.length;i++){ x ^= s.charCodeAt(i); x = Math.imul(x,0x01000193) >>> 0; }
    const t = x.toString(36).toUpperCase().padStart(8,'0').slice(-8);
    return `${pre}-${t.slice(0,4)}-${t.slice(4)}`;
  }
  function ip3NotaBorradores(borr){
    const k = Object.keys(borr); if(!k.length) return '';
    const t = k.reduce((s,x)=>s+borr[x],0);
    return `<div class="note">No se ${t===1?'incluye':'incluyen'} ${t} documento${t===1?'':'s'} sin firmar (${k.map(x=>`${borr[x]} de ${x.toLowerCase()}`).join(', ')}). Se pueden incluir con la opción «Incluir borradores».</div>`;
  }
  /* opciones: {idAtencion?, modo:'completo'|'resumido'|'firmados', borradores:bool} → {o (para iasynImpreso.escribir), anexos} */
  function ip3Construir(modelo, opciones){
    IP3_ACTIVO = true;
    try{ return ip3ConstruirBase(modelo, opciones); }
    finally{ IP3_ACTIVO = false; }
  }
  function ip3ConstruirBase(modelo, opciones){
    const inst = modelo.institucion, p = modelo.paciente;
    const centro = ip3Centro(inst);
    const emision = ahoraGuayaquil();
    const op = {modo:opciones.modo || 'completo', borradores:opciones.borradores === true, borr:{}, anexos:[], primera:true};
    const lista = opciones.idAtencion ? modelo.atenciones.filter(d=>txt(d?.atencion?.id_atencion) === txt(opciones.idAtencion)) : modelo.atenciones;
    if(!lista.length) throw new Error('No se encontró la consulta para imprimir.');
    const pacienteNac = fechaVista(p.fecha_nacimiento);
    const cuentaMed = {};
    lista.forEach(d=>{ const m = medicoDeAtencion(d.atencion || {},modelo.medicos); if(m.nombre){ cuentaMed[m.nombre] = cuentaMed[m.nombre] || {m,n:0,u:0}; cuentaMed[m.nombre].n++; cuentaMed[m.nombre].u = timestampClinico(d?.atencion?.fecha_atencion,d?.atencion?.hora_atencion); } });
    const medicos = Object.values(cuentaMed).sort((x,y)=>y.n-x.n || y.u-x.u);
    let principal = medicos[0] ? medicos[0].m : {};
    /* 2.25.5: el histórico lo firma quien lo emite (médico con sesión abierta); cada consulta
       conserva el nombre de su médico tratante (Reglamento HCU, A.M. 00115-2021). */
    if(!opciones.idAtencion){
      try{
        const u = JSON.parse(sessionStorage.getItem('iasyn_seguridad_usuario') || sessionStorage.getItem('aurosanax_seguridad_usuario') || 'null') || {};
        const idU = txt(u.id_medico || u.medico_id || u.idMedico);
        const nomU = norm(txt(u.nombre_completo || u.nombre || [u.nombres,u.apellidos].filter(Boolean).join(' ')));
        const lista2 = Array.isArray(modelo.medicos) ? modelo.medicos : [];
        const m = lista2.find(x=>idU && txt(x.id_medico) === idU) || lista2.find(x=>nomU && nomU.length > 5 && norm(nombreCompleto(x)) === nomU);
        if(m) principal = {nombre:nombreCompleto(m), especialidad:txt(m.especialidad), registro_msp:txt(m.registro_msp || m.msp || m.registro_profesional)};
      }catch(_e){}
    }
    const firmaMed = {nombre:principal.nombre, especialidad:principal.especialidad, registro:principal.registro_msp};
    if(opciones.idAtencion){
      const d = lista[0], a = d.atencion || {};
      const n = a.numero_consulta || a.consulta || '';
      const fecha = fechaVista(a.fecha_atencion || a.fecha_consulta || a.fecha), hora = horaVista(a.hora_atencion || a.hora_consulta || a.hora);
      const codigo = ip3Codigo('CON',[p.id_paciente,p.id_historia,a.id_atencion,ahoraGuayaquil().slice(0,10)].join('|'));
      const cuerpoCons = ip3Atencion(d, n, modelo.medicos, op).replace(/^<div class="cons primera">/,'<div class="cons primera ip3-una">');
      const sexo = valorClinico(p.sexo) ? `<div><span>Sexo</span>${esc(p.sexo)}</div>` : '';
      const edadTxt = valorClinico(p.edad) ? txt(p.edad) : ip3Edad(p.fecha_nacimiento, a.fecha_atencion || a.fecha_consulta || a.fecha);
      const edad = edadTxt ? `<div><span>Edad</span>${esc(edadTxt)}</div>` : '';
      const cols = ['1.9fr','1fr'].concat(edad?['.75fr']:[]).concat(sexo?['.8fr']:[]).concat(pacienteNac?['.95fr']:[]).concat(['2fr']).join(' ');
      const cuerpo = `<div class="ip3-h1">CONSULTA EXTERNA · ANAMNESIS Y EXAMEN FÍSICO</div><div class="ip3-sub">${[txt(a.tipo_atencion || a.tipo), firmaMed.nombre, firmaMed.especialidad, txt(a.estado_atencion || a.estado)].filter(valorClinico).map(esc).join(' · ')}</div>` +
        `<div class="ip3-pac" style="grid-template-columns:${cols}"><div><span>Paciente</span><b>${esc(p.nombre)}</b></div><div><span>Cédula</span>${esc(p.documento)}</div>${edad}${sexo}${pacienteNac?`<div><span>Nacimiento</span>${esc(pacienteNac)}</div>`:''}<div class="ip3-hc"><span>Historia clínica</span>${esc(p.id_historia)}</div></div>` +
        `<div class="sec"><h3>Antecedentes</h3>${renderAntecedentes(modelo.historia) || ''}</div>` + cuerpoCons;
      return {anexos:op.anexos, o:{
        titulo:'Informe de la consulta', tituloVentana:`Informe de la consulta N.º ${n} · ${p.nombre}`, color:inst.color, centro,
        metaHTML:`<b>${esc([fecha,hora].filter(Boolean).join(' · '))}</b><br>HC ${esc(p.id_historia)}<br>Consulta N.º ${esc(n)}<br><span class="cod">${esc(codigo)}</span>`,
        run:`${centro.nombre || 'Centro médico'} · Informe de la consulta N.º ${n} · ${fecha}`, runDerecha:`${p.nombre} · HC ${p.id_historia}`,
        pie:`${centro.nombre || 'Centro médico'} · Documento clínico confidencial`, cuerpo,
        medico:firmaMed, rol:'Médico tratante', codigo, emision, antes:ip3NotaBorradores(op.borr)
      }};
    }
    const fechas = lista.map(d=>fechaISO(d?.atencion?.fecha_atencion || d?.atencion?.fecha_consulta || d?.atencion?.fecha)).filter(Boolean).sort();
    const periodo = fechas.length ? (fechas.length===1 ? fechaVista(fechas[0]) : `${fechaVista(fechas[0])} – ${fechaVista(fechas[fechas.length-1])}`) : '';
    const cons = lista.map((d,i)=>{ const h = ip3Atencion(d,i+1,modelo.medicos,op); op.primera = false; return h; });
    const conDatos = cons.filter(h=>!/class="vacia"/.test(h)).length;
    const codigo = codigoInforme(modelo,conDatos) || ip3Codigo('HIS',[p.id_paciente,p.id_historia,lista.map(d=>txt(d?.atencion?.id_atencion)).join(','),conDatos,ahoraGuayaquil().slice(0,10)].join('|'));
    const profesionales = medicos.map(x=>`${x.m.nombre} (${x.n})`).join(' · ');
    const cuerpo = `<div class="ip3-h1">INFORME CLÍNICO HISTÓRICO</div><div class="ip3-sub">Resumen longitudinal del expediente clínico · todas las atenciones en orden${op.modo==='resumido'?' · versión resumida':''}</div>` +
      `<div class="ip3-pac r1" style="grid-template-columns:2.1fr 1fr 1fr 1.7fr"><div><span>Paciente</span><b>${esc(p.nombre)}</b></div><div><span>Documento</span>${esc(p.documento)}</div><div><span>Nacimiento</span>${esc(pacienteNac)}</div><div><span>Historia clínica</span>${esc(p.id_historia)}</div></div>` +
      `<div class="ip3-pac r2" style="grid-template-columns:1.6fr 1fr 2.2fr"><div><span>Periodo documentado</span>${esc(periodo)}</div><div><span>Atenciones</span>${lista.length}${conDatos!==lista.length?` (${conDatos} con datos clínicos)`:''}</div><div><span>Profesionales</span>${esc(profesionales)}</div></div>` +
      `<div class="sec"><h3>Antecedentes</h3>${renderAntecedentes(modelo.historia) || ''}</div>` +
      `<div class="sec"><h3>Curso clínico · atenciones en orden</h3></div>` + cons.join('') +
      [renderRegistrosSinAtencion(modelo.globales), renderEvolutivos(modelo.globales)].filter(Boolean).map(h=>`<div class="sec ip3-otros">${h}</div>`).join('');
    const antes = ip3NotaBorradores(op.borr) + '<div class="note">Nota documental: resumen generado a partir de los registros guardados en el expediente electrónico al momento de la emisión. No sustituye los registros originales de la historia clínica.</div>';
    return {anexos:op.anexos, o:{
      titulo:'Informe clínico histórico', tituloVentana:`Informe clínico histórico · ${p.nombre}`, color:inst.color, centro,
      metaHTML:`<b>Emisión ${esc(emision)}</b><br>HC ${esc(p.id_historia)}<br><span class="cod">${esc(codigo)}</span>`,
      run:`${centro.nombre || 'Centro médico'} · Informe clínico histórico`, runDerecha:`${p.nombre} · HC ${p.id_historia}`,
      pie:`${centro.nombre || 'Centro médico'} · Documento clínico confidencial`, cuerpo,
      medico:firmaMed, rol:medicos.length>1 ? 'Médico tratante principal' : 'Médico tratante', codigo, emision, antes
    }};
  }
  /* «Completo + PDF firmados»: hojas reales de los firmados, al final, cada una en su hoja. */
  async function ip3Anexos(anexos, v){
    if(!anexos.length || typeof window.iasynFirmadosComoPaginas !== 'function') return '';
    const caja = document.createElement('div');
    caja.innerHTML = anexos.map(x=>`<section class="ip3-anexo" data-iasyn-atencion="${esc(x.id)}"><article data-iasyn-doc="${esc(x.doc)}"></article></section>`).join('');
    const espera = typeof window.iasynPantallaEsperaImpresion === 'function' ? window.iasynPantallaEsperaImpresion(v,'Documentos firmados') : null;
    await window.iasynFirmadosComoPaginas(caja, firmadosInforme || [], '', espera ? {limiteMs:15000, alAvanzar:espera.alAvanzar, sinEsperar:espera.sinEsperar, reloj:espera.reloj} : {limiteMs:15000});
    caja.querySelectorAll('section.ip3-anexo').forEach(s=>{ if(!s.querySelector('img,canvas,iframe,embed,object,.iasyn-pdf-hoja')) s.remove(); });
    return caja.innerHTML;
  }
  /* 2.25.1: logo igual que certificados, recetas y recomendaciones (obtenerLogoInstitucionalFirma,
     llega listo como data:image). Guardado 10 min. Si no se puede, sigue sin logo (iniciales). */
  let ip3LogoCache = null;
  function ip3Token(){
    try{
      const s = window.IASYN_SEGURIDAD || window.AUROSANAX_SEGURIDAD;
      if(s && typeof s.obtenerToken === 'function') return txt(s.obtenerToken());
      if(s && typeof s.obtenerTokenSesion === 'function') return txt(s.obtenerTokenSesion());
    }catch(_e){}
    try{ return txt(sessionStorage.getItem('iasyn_seguridad_token') || sessionStorage.getItem('aurosanax_seguridad_token') || ''); }catch(_e){ return ''; }
  }
  async function ip3Logo(actual){
    const a = txt(actual);
    if(/^data:image\//i.test(a)) return a;
    if(ip3LogoCache && ip3LogoCache.clave === a && Date.now()-ip3LogoCache.en < 600000) return ip3LogoCache.valor;
    let valor = '';
    try{
      const token = ip3Token(); const url = apiUrl();
      if(token && url){
        const ctl = typeof AbortController === 'function' ? new AbortController() : null;
        const t = setTimeout(()=>{ try{ ctl && ctl.abort(); }catch(_e){} }, 5000);
        const res = await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({accion:'obtenerLogoInstitucionalFirma',data:{token}}),signal:ctl?ctl.signal:undefined});
        clearTimeout(t);
        const r = res.ok ? await res.json() : null;
        const img = txt(r && r.data_url);
        if(r && r.disponible && /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,/i.test(img)) valor = img;
      }
    }catch(e){ console.warn(MODULO,'Logo para el informe impreso no disponible.',e); }
    if(!valor && /^https?:\/\//i.test(a) && !/drive\.google|docs\.google/i.test(a)) valor = a;
    ip3LogoCache = {clave:a, en:Date.now(), valor};
    return valor;
  }
  async function ip3Imprimir(modelo, opciones, v){
    const r = ip3Construir(modelo, opciones);
    if(r.o && r.o.centro) r.o.centro.logo = await ip3Logo(r.o.centro.logo);
    const anexos = opciones.modo === 'firmados' ? await ip3Anexos(r.anexos, v) : '';
    if(v.closed) return;
    window.iasynImpreso.escribir(v, Object.assign(r.o, {anexos}));
  }
  /* 2.25.3 · VELOCIDAD: al abrir la vista integral se deja listo el expediente en segundo plano
     (solo lectura). Así «Informe de la consulta» abre casi al instante, como antes. */
  let ip3Precarga = null;
  /* 2.28.2: precarga corta de UNA consulta (la abierta en la vista integral). */
  let ip3PrecargaC = null;
  function memoConsultaVale(idPaciente, idAtencion){
    const m = state.memoConsulta;
    return !!(m && m.idPaciente === idPaciente && m.idAtencion === idAtencion && (Date.now()-m.t) < 300000);
  }
  function guardarMemoConsulta(idPaciente, idAtencion, modelo){
    state.memoConsulta = {idPaciente, idAtencion, t:Date.now(), modelo, firmados:firmadosInforme, configuracion:configuracionInforme};
  }
  function precargarConsulta(idPacienteDado){
    try{
      const idPaciente = txt(idPacienteDado) || idPacienteSeleccionado();
      if(!idPaciente) return;
      /* 2.28.2: si viene de la vista integral, primero se deja lista SOLO esa consulta (rápido)
         y después, como antes, el expediente completo para el informe histórico. */
      let idAtVista = '';
      try{ const ov = document.getElementById('auroVistaIntegralOverlay'); if(ov && txt(ov.dataset.aviPaciente) === idPaciente) idAtVista = txt(ov.dataset.aviAtencion); }catch(_eV){}
      if(idAtVista && !memoConsultaVale(idPaciente, idAtVista) && !(ip3PrecargaC && ip3PrecargaC.idPaciente === idPaciente && ip3PrecargaC.idAtencion === idAtVista) && !state.cargando){
        const promC = (async ()=>{
          const modeloC = await construirModelo(idPaciente, state.token, idAtVista);
          guardarMemoConsulta(idPaciente, idAtVista, modeloC);
          try{ ip3Logo(modeloC && modeloC.institucion && modeloC.institucion.logo); }catch(_e){}
        })();
        ip3PrecargaC = {idPaciente, idAtencion:idAtVista, t:Date.now(), promesa:promC};
        promC.catch(()=>{}).then(()=>{ if(ip3PrecargaC && ip3PrecargaC.promesa === promC) ip3PrecargaC = null; setTimeout(()=>{ try{ precargarCompleta(idPaciente); }catch(_e){} }, 300); });
        return;
      }
      precargarCompleta(idPaciente);
    }catch(_e){}
  }
  function precargarCompleta(idPaciente){
    try{
      const memo = state.memoInforme;
      if(memo && memo.idPaciente === idPaciente && (Date.now()-memo.t) < 300000) return;
      if(ip3Precarga && ip3Precarga.idPaciente === idPaciente && (Date.now()-ip3Precarga.t) < 300000) return;
      if(state.cargando) return;
      const promesa = (async ()=>{
        const modelo = await construirModelo(idPaciente, state.token);
        state.memoInforme = {idPaciente, t:Date.now(), modelo, firmados:firmadosInforme, configuracion:configuracionInforme, fuentes:Object.assign({},state.fuentes || {}), advertencias:(state.advertencias || []).slice()};
        try{ ip3Logo(modelo && modelo.institucion && modelo.institucion.logo); }catch(_e){}
      })();
      ip3Precarga = {idPaciente, t:Date.now(), promesa};
      promesa.catch(()=>{ if(ip3Precarga && ip3Precarga.promesa === promesa) ip3Precarga = null; });
    }catch(_e){}
  }
  /* 2.25.4 · botones de afuera (Historia clínica): al elegir paciente, se deja listo su expediente
     en segundo plano (solo lectura, una vez cada 5 min por paciente). */
  (function vigilarPaciente(){
    let ultimo = '', visto = '', veces = 0;
    function revisar(){
      try{
        if(document.hidden) return;
        const sel = document.getElementById('hcPacienteSelect');
        const visible = sel && sel.offsetParent !== null;
        const id = visible ? idPacienteSeleccionado() : '';
        if(!id){ visto = ''; veces = 0; return; }
        if(id !== visto){ visto = id; veces = 1; return; }
        if(++veces >= 2 && id !== ultimo){ ultimo = id; precargarConsulta(id); }
      }catch(_e){}
    }
    /* 2.25.5: ya no se precarga solo por elegir paciente (competía con la primera carga de la vista
       integral). Se precarga al acercar el mouse o el dedo a los botones de afuera. */
    void revisar;
    try{ document.addEventListener('touchstart', e=>{
      const b = e.target && e.target.closest && e.target.closest('#auroBtnInformeHistorico');
      if(b){ const id = idPacienteSeleccionado(); if(id) precargarConsulta(id); }
    }, {passive:true}); }catch(_e){}
    try{ document.addEventListener('pointerover', e=>{
      const b = e.target && e.target.closest && e.target.closest('#auroBtnInformeHistorico');
      if(b){ const id = idPacienteSeleccionado(); if(id) precargarConsulta(id); }
    }, {passive:true}); }catch(_e){}
  })();
  /* «Informe de la consulta» (vista integral): mismo motor, solo la consulta elegida. */
  async function imprimirConsulta(idAtencion, opciones){
    opciones = opciones || {};
    if(!window.iasynImpreso) return false;
    let idPacVista = '';
    try{ const ov = document.getElementById('auroVistaIntegralOverlay'); if(ov && txt(ov.dataset.aviAtencion) === txt(idAtencion)) idPacVista = txt(ov.dataset.aviPaciente); }catch(_eV){}
    /* 1.13.1: primero el paciente de la consulta abierta en la vista integral (antes solo el elegido en Historia clínica). */
    const idPaciente = txt(opciones.idPaciente) || idPacVista || idPacienteSeleccionado();
    if(!txt(idAtencion) || !idPaciente) return false;
    const v = window.open('','_blank');
    try{ if(v) v.opener = null; }catch(_e){}
    if(!v){ alert('El navegador bloqueó la ventana de impresión. Habilite las ventanas emergentes para este sitio.'); return true; }
    let ip3Reloj = null;
    try{
      v.document.write('<!DOCTYPE html><meta charset="utf-8"><title>Informe de la consulta</title><body style="font:16px Arial,sans-serif;padding:24px;color:#475467">Preparando el informe de la consulta…<div id="ip3Esp" style="margin-top:10px;font-size:14px;color:#667085"></div></body>');
      /* 2.28.2: avance visible mientras se lee el expediente (antes solo «Preparando…»). Solo muestra; no cambia la lectura. */
      const idAtTxt = txt(idAtencion);
      if(!((ip3PrecargaC && ip3PrecargaC.idPaciente === idPaciente) || (ip3Precarga && ip3Precarga.idPaciente === idPaciente))) state.ultimoAvance = null;
      const ip3T0 = Date.now();
      ip3Reloj = setInterval(()=>{ try{ if(v.closed){ clearInterval(ip3Reloj); return; } const el = v.document.getElementById('ip3Esp'); if(!el) return; const av = state.ultimoAvance || {}; const seg = Math.round((Date.now()-ip3T0)/1000); el.textContent = (av.paso ? av.paso + ' ' + av.pct + ' %' : 'Leyendo el expediente…') + ' · ' + seg + ' s'; }catch(_e){} }, 500);
      /* 2.28.2: primero la precarga corta de ESTA consulta; la del expediente completo solo se espera si ya corría. */
      if(ip3PrecargaC && ip3PrecargaC.idPaciente === idPaciente && ip3PrecargaC.idAtencion === idAtTxt){ try{ await ip3PrecargaC.promesa; }catch(_e){} }
      else if(!memoConsultaVale(idPaciente, idAtTxt) && ip3Precarga && ip3Precarga.idPaciente === idPaciente){ try{ await ip3Precarga.promesa; }catch(_e){} }
      const memo = state.memoInforme;
      let modelo;
      if(memo && memo.idPaciente === idPaciente && (Date.now()-memo.t) < 300000){
        modelo = memo.modelo; firmadosInforme = memo.firmados; configuracionInforme = memo.configuracion;
      }else if(memoConsultaVale(idPaciente, idAtTxt)){
        const mc = state.memoConsulta;
        modelo = mc.modelo; firmadosInforme = mc.firmados; configuracionInforme = mc.configuracion;
      }else{
        const token = ++state.token;
        modelo = await construirModelo(idPaciente, token, idAtTxt);
        guardarMemoConsulta(idPaciente, idAtTxt, modelo);
        /* 2.28.2: NO se guarda como expediente completo (solo trae esta consulta). */
      }
      try{ const el = v.document.getElementById('ip3Esp'); if(el) el.textContent = 'Armando la hoja…'; }catch(_e){}
      await ip3Imprimir(modelo, {idAtencion, modo:opciones.modo || 'completo', borradores:opciones.borradores === true}, v);
      return true;
    }catch(e){
      console.warn(MODULO,'Informe de la consulta (2.25.0) no disponible; se usa el de antes.',e);
      try{ v.close(); }catch(_e){}
      return false;
    }finally{
      try{ clearInterval(ip3Reloj); }catch(_e){}
    }
  }

  /* 2.25.0 · solo para pruebas automáticas (nunca se activa en uso normal). */
  if(window.__IASYN_PRUEBA_IMPRESO === true){
    window.__iasynIp3 = {construir:ip3Construir, firmados:function(l){ firmadosInforme = l; }, fecha:fechaVista, hora:horaVista};
  }

  /* ========================================================================
     INTERFAZ PÚBLICA - COMPATIBLE + ADITIVA
  ======================================================================== */
  window.auroInformeHistorico = Object.freeze({
    version:VERSION,
    abrir,
    actualizar,
    imprimir,
    imprimirConsulta,
    precargarConsulta,
    cerrar,
    diagnostico:function(){
      return {
        version:VERSION,
        cargando:state.cargando,
        id_paciente:state.idPaciente,
        tiene_modelo:!!state.datos,
        estado_validacion:state.validacion?.estado || '',
        pdf_permitido:state.validacion?.pdfPermitido === true,
        atenciones:state.datos?.atenciones?.length || 0,
        fuentes:{...state.fuentes},
        excluidos:{...state.excluidos},
        rendimiento:{
          total_ms:Math.round(Number(state.rendimiento?.total_ms || 0)),
          solicitudes:Number(state.rendimiento?.solicitudes || 0),
          pico_concurrencia:Number(state.rendimiento?.pico_concurrencia || 0),
          limite_concurrencia:MAX_GET_CONCURRENCIA,
          endpoints:Object.fromEntries(
            Object.entries(state.rendimiento?.endpoints || {}).map(([accion,m])=>[
              accion,
              {
                solicitudes:m.solicitudes,
                exitos:m.exitos,
                errores:m.errores,
                total_ms:Math.round(m.total_ms),
                red_ms:Math.round(m.red_ms),
                cola_ms:Math.round(m.cola_ms),
                max_ms:Math.round(m.max_ms)
              }
            ])
          )
        },
        advertencias:[...state.advertencias],
        errores:[...state.errores]
      };
    }
  });

  /* Alias IASYN aditivo; se conserva window.auroInformeHistorico por compatibilidad. */
  window.iasynInformeHistorico = window.auroInformeHistorico;

  console.info(`${MODULO} v${VERSION}: cargado en modo SOLO LECTURA / GOLD STANDARD.`);
})();
