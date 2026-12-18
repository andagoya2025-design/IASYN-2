/* ==========================================================================
 * IASYN 2 · CONSENTIMIENTOS INFORMADOS DE ADULTOS EN LA HISTORIA · 1.0.0 (18/12/2026)
 * Adaptado de AUROSANAX consentimientos_historia.js 1.24.0 (textos oficiales del AM 5316, formulario 024).
 * Pestaña «Consentimientos» dentro de la Historia clínica, junto a Certificados, por atención:
 *   plantilla → datos automáticos → campos del formulario 024 → vista previa → imprimir para firmar →
 *   Aceptó (A) / Negó (B) / Revocó (C) → «papel + foto» o «con el dedo» → guardar → lista de la atención.
 * - Archivo APARTE. No cambia consentimientos.js, iasyn-modulos.js, Pediatría, la pantalla lateral «Consentimientos»
 *   ni el motor de firma.
 * - Guarda con acciones que YA existen: guardarConsentimiento y subirDocumentoClinico (foto del papel firmado).
 *   Las columnas nuevas (numero_consulta, nombre_paciente, nombre_medico, fecha_emision, diagnostico_cie10, motivo,
 *   detalle_json) se llenan solo si el script del servidor las tiene; si no, se escriben las que existen.
 * - Solo personas ADULTAS (Ginecología). Menores → Pediatría.
 * - Los textos clínicos y la cláusula 8 son base POR VALIDAR por la médica tratante / abogado; no es asesoría legal.
 * Interruptor: Configuración → «Módulos y avisos» (clave modulo_consentimientos_adultos).
 * Freno sin publicar: localStorage iasyn_sin_consentimientos_historia = 1 (la pestaña no aparece).
 * Para deshacer: quitar la línea de este archivo en index.html.
 * ========================================================================== */
(function(){
  'use strict';
  if(window.auroConsentimientosHistoria) return;
  function arrancar(){
  if(window.auroConsentimientosHistoria) return;

  var VERSION = '1.24.0';
  var JSON_VERSION = 'IASYN_CONSENTIMIENTO_JSON_V1';
  var PANEL = 'hc_consentimientos';

  /* ------------------------------------------------------------------------
   * UTILIDADES
   * ---------------------------------------------------------------------- */
  function txt(v){ return String(v === null || v === undefined ? '' : v).trim(); }
  function esc(v){ return String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function norm(v){ return txt(v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function partesAhora(){
    try{
      return new Intl.DateTimeFormat('en-CA', {timeZone:'America/Guayaquil', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hour12:false})
        .formatToParts(new Date()).reduce(function(a, x){ a[x.type] = x.value; return a; }, {});
    }catch(_e){
      var d = new Date(), z = function(n){ return ('0' + n).slice(-2); };
      return {year:String(d.getFullYear()), month:z(d.getMonth() + 1), day:z(d.getDate()), hour:z(d.getHours()), minute:z(d.getMinutes())};
    }
  }
  function hoyISO(){ var p = partesAhora(); return p.year + '-' + p.month + '-' + p.day; }
  function horaAhora(){ var p = partesAhora(); return (p.hour === '24' ? '00' : p.hour) + ':' + p.minute; }
  function fechaVisual(v){ var m = txt(v).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : txt(v); }
  function diaNac(v){
    var s = txt(v); if(!s) return '';
    var m = s.match(/^(\d{4}-\d{2}-\d{2})/); if(m) return m[1];
    var m2 = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/); if(m2) return m2[3] + '-' + m2[2] + '-' + m2[1];
    return '';
  }
  function edadAnios(fnac){
    var d = diaNac(fnac); if(!d) return null;
    var a = d.split('-').map(Number), h = hoyISO().split('-').map(Number);
    var e = h[0] - a[0]; if(h[1] < a[1] || (h[1] === a[1] && h[2] < a[2])) e--;
    return (e >= 0 && e < 130) ? e : null;
  }
  var LETRAS = ['CERO','UNA','DOS','TRES','CUATRO','CINCO','SEIS','SIETE','OCHO','NUEVE','DIEZ','ONCE','DOCE','TRECE','CATORCE','QUINCE','DIECISÉIS','DIECISIETE','DIECIOCHO','DIECINUEVE','VEINTE'];
  function letras(n){ return LETRAS[n] || String(n); }
  function cie10Visual(codigo){
    var raw = txt(codigo).toUpperCase();
    if(!raw) return '';
    if(raw === 'N720') return 'N72';
    if(raw.indexOf('.') >= 0) return raw;
    if(/^[A-Z][0-9]{2}$/.test(raw)) return raw;
    if(/^[A-Z][0-9]{3,}$/.test(raw)) return raw.slice(0, 3) + '.' + raw.slice(3);
    return raw;
  }
  function arr(x){
    if(Array.isArray(x)) return x;
    if(x && Array.isArray(x.data)) return x.data;
    if(x && Array.isArray(x.registros)) return x.registros;
    if(x && Array.isArray(x.resultado)) return x.resultado;
    return [];
  }
  function parse(v){ if(v && typeof v === 'object') return v; try{ return JSON.parse(txt(v) || '{}'); }catch(_e){ return {}; } }
  function aviso(texto, tipo){
    try{ if(window.iasynNotificar){ window.iasynNotificar(texto, tipo || 'ok', tipo === 'error' ? 6000 : 3800); return; } }catch(_e){}
    try{ console.log('IASYN Consentimientos:', texto); }catch(_e2){}
  }

  /* ------------------------------------------------------------------------
   * CLOUD (mismas acciones que ya existen; nada nuevo es obligatorio)
   * ---------------------------------------------------------------------- */
  function apiUrl(){
    try{ if(typeof API_URL !== 'undefined' && API_URL) return txt(API_URL); }catch(_e){}   // eslint-disable-line no-undef
    var u = txt(window.API_URL);
    if(!u){ try{ u = txt(localStorage.getItem('IASYN_API_URL')); }catch(_e2){} }
    if(!u){ try{ u = txt(window.IASYN_CONFIG && window.IASYN_CONFIG.API_URL); }catch(_e3){} }
    return u;
  }
  async function get(accion, params){
    var b = apiUrl(); if(!b) throw new Error('Sin conexión configurada con el Cloud.');
    var q = new URLSearchParams({accion: accion, _: String(Date.now())});
    Object.keys(params || {}).forEach(function(k){ if(txt(params[k])) q.append(k, params[k]); });
    var r = await fetch(b + '?' + q.toString(), {cache:'no-store'});
    if(!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }
  async function post(accion, data){
    var r = await fetch(apiUrl(), {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body: JSON.stringify({accion: accion, data: data || {}})});
    if(!r.ok) throw new Error('HTTP ' + r.status);
    var j = await r.json();
    if(!j || j.success === false) throw new Error(txt(j && (j.message || j.error)) || 'El Cloud no pudo guardar.');
    return j;
  }

  /* ------------------------------------------------------------------------
   * TEXTOS (base; Entrega 2 los vuelve editables en Configuración)
   * ---------------------------------------------------------------------- */
  var COMUNES = [
    {t:'1. OBJETIVO', p:'El presente documento tiene como finalidad dejar constancia del consentimiento otorgado por la paciente para la realización de cualquier tratamiento o procedimiento médico, estético, regenerativo o ginecológico en el centro {CENTRO}, bajo la dirección de {PROFESIONAL}.'},
    {t:'2. INFORMACIÓN DEL PROCEDIMIENTO', p:'He sido informada de forma clara, suficiente y comprensible sobre el procedimiento o tratamiento a realizar, incluyendo su naturaleza, objetivos, beneficios esperados, riesgos potenciales, efectos secundarios y alternativas disponibles. En todo momento tengo derecho a hacer preguntas, expresar dudas o rechazar el tratamiento.'},
    {t:'3. RIESGOS Y EFECTOS ADVERSOS', p:'Entiendo que todo procedimiento médico o estético puede implicar riesgos, efectos secundarios leves o graves, así como resultados variables.'},
    {t:'4. COMPROMISO DE LA PACIENTE', p:'Me comprometo a seguir las instrucciones médicas antes, durante y después del procedimiento, y a asistir a los controles indicados para garantizar mi seguridad y los resultados esperados.'},
    {t:'5. CONFIDENCIALIDAD', p:'La información médica y personal proporcionada será tratada bajo estricta confidencialidad conforme a la Ley Orgánica de Protección de Datos Personales vigente en Ecuador.'},
    {t:'6. DERECHO A REVOCAR', p:'Sé que puedo revocar este consentimiento en cualquier momento, sin afectar mi atención.'},
    {t:'7. DECLARACIÓN Y AUTORIZACIÓN', p:'Declaro que he comprendido toda la información proporcionada, he tenido la oportunidad de hacer preguntas, y autorizo voluntariamente la realización del tratamiento o procedimiento indicado.'}
  ];
  var CLAUSULA8 = {
    t:'8. INDICACIONES RECIBIDAS Y RESPONSABILIDAD DE LA PACIENTE',
    antes:'Declaro que, antes del procedimiento o atención, recibí por escrito y entendí las indicaciones que debo cumplir después de él, entre ellas: ',
    despues:'. Entiendo que si no las cumplo puedo sufrir complicaciones que no se deben al procedimiento ni a la atención recibida, y asumo las consecuencias de mi incumplimiento. Me comprometo a avisar de inmediato si presento síntomas de alarma.',
    copia:'Recibí copia impresa de las Recomendaciones N.° '
  };
  var CLAUSULA9 = {
    t:'9. AUTORIZACIÓN DE DATOS Y FOTOGRAFÍAS (LOPDP)',
    p:'Autorizo de forma explícita el tratamiento de mis datos de salud para mi atención, historia clínica, facturación y seguimiento. Mis datos se guardan en servicios de Google (pueden estar fuera del Ecuador) con acceso solo del personal autorizado. Puedo pedir acceso, corrección o eliminación cuando la ley lo permita. Lo que autorizo lo marco a continuación.',
    checks:['Fotografías clínicas solo para mi historia clínica y seguimiento.', 'Uso en docencia o publicaciones, sin mostrar mi rostro ni datos que me identifiquen.', 'Uso en redes sociales y publicidad del centro, sin identificarme (nunca zonas íntimas).']
  };
  var LEGAL = 'Basado en: Acuerdo Ministerial 5316 (MSP, formulario 024) · Ley Orgánica de Salud art. 7 · Ley de Derechos y Amparo del Paciente art. 6 · LOPDP arts. 8 y 26 · AM 00006-2026.';

  /* Campos del formulario 024 que tiene cada plantilla (orden de impresión). */
  var CAMPOS = [
    {k:'consiste', t:'En qué consiste y cómo se realiza'},
    {k:'beneficios', t:'Beneficios'},
    {k:'riesgos_frecuentes', t:'Riesgos frecuentes (poco graves)'},
    {k:'riesgos_graves', t:'Riesgos poco frecuentes (graves)'},
    {k:'riesgos_propios', t:'Riesgos propios de la paciente'},
    {k:'derechos', t:'Mis derechos durante la atención'},
    {k:'alternativas', t:'Alternativas'},
    {k:'manejo_posterior', t:'Manejo posterior al procedimiento'},
    {k:'consecuencias', t:'Consecuencias posibles si no se realiza'}
  ];

  var PLANTILLAS_BASE = [
    {
      id:'gineco_consulta', nombre:'Consulta y examen ginecológico', version:'1', activo:true, servicios:['Ginecología'], cie10:'Z01.4', cie10_desc:'Examen ginecológico de rutina',
      procedimiento:'Consulta y examen ginecológico', tipo:'Diagnóstico', duracion:'20–30 minutos',
      consiste:'Entrevista sobre síntomas y antecedentes; examen físico general y de mamas; examen pélvico con espéculo y tacto vaginal; según el caso, toma de citología (Papanicolaou), prueba de VPH o cultivo y ecografía abdominal o transvaginal. Cada paso se explica antes y puedo pedir que se detenga.',
      beneficios:'Detectar a tiempo infecciones, lesiones precancerosas o cáncer; orientar el diagnóstico y el tratamiento; recibir orientación preventiva y de planificación familiar.',
      riesgos_frecuentes:'Incomodidad o dolor leve durante el examen; manchado escaso después de la toma de muestras; incomodidad emocional.',
      riesgos_graves:'Reacción alérgica al látex, al lubricante o a soluciones usadas; sangrado mayor que requiera control.',
      riesgos_propios:'Ninguno referido.',
      derechos:'Puedo pedir un acompañante de mi confianza o personal de salud presente; puedo aceptar solo una parte del examen; se respeta mi privacidad y pudor.',
      alternativas:'Solo entrevista sin examen pélvico; posponer el examen; acudir a otro profesional.',
      manejo_posterior:'',
      consecuencias:'Que una infección, lesión precancerosa o cáncer no se detecte a tiempo; diagnóstico o tratamiento menos preciso.',
      indicaciones:'si se tomó muestra: no tener relaciones sexuales, no usar duchas vaginales ni tampones por 24–48 horas; acudir a retirar resultados y a control en la fecha indicada'
    },
    {
      id:'laser_co2_vaginal', nombre:'Láser CO₂ vaginal', version:'1', activo:true, servicios:['Ginecología', 'Estética'], cie10:'N95.2', cie10_desc:'Vaginitis atrófica posmenopáusica',
      procedimiento:'Láser CO₂ vaginal', tipo:'Terapéutico', duracion:'15–20 minutos',
      consiste:'Se introduce en la vagina una sonda delgada que aplica disparos de láser fraccionado sobre la pared vaginal; a veces también en la vulva, con crema anestésica. El calor estimula la regeneración del tejido. Suelen indicarse 3 sesiones, separadas entre 4 y 6 semanas.',
      beneficios:'Puede mejorar la sequedad, el ardor, el dolor en las relaciones y la incontinencia leve de esfuerzo. Es una opción sin hormonas.',
      riesgos_frecuentes:'Calor, ardor o molestia durante la sesión; flujo, picazón o manchado leve por 2 a 3 días.',
      riesgos_graves:'Quemadura o cicatriz en la mucosa; infección, incluida la reactivación de herpes; dolor que persiste. El resultado puede ser menor al esperado o no mantenerse en el tiempo.',
      riesgos_propios:'Ninguno referido.',
      derechos:'Puedo pedir un acompañante de mi confianza o personal de salud presente; puedo pedir que se detenga la sesión en cualquier momento; se respeta mi privacidad y pudor.',
      alternativas:'Lubricantes e hidratantes vaginales; estrógenos vaginales si no hay contraindicación; fisioterapia del piso pélvico; no tratarme.',
      manejo_posterior:'', consecuencias:'Los síntomas pueden continuar o aumentar con el tiempo; se pueden tratar con las alternativas.',
      indicaciones:'no tener relaciones sexuales ni usar tampones, duchas vaginales ni piscina por 3 a 7 días; acudir si presento fiebre, dolor intenso, sangrado abundante o flujo con mal olor; asistir a las siguientes sesiones y controles'
    },
    {
      id:'colposcopia_biopsia', nombre:'Colposcopía y biopsia', version:'1', activo:true, servicios:['Ginecología'], cie10:'R87.6', cie10_desc:'Hallazgos anormales en citología cervical',
      procedimiento:'Colposcopía y biopsia de cuello uterino', tipo:'Diagnóstico', duracion:'15–20 minutos',
      consiste:'Con un espéculo en la vagina, se observa el cuello uterino con un lente de aumento (colposcopio). Se aplican líquidos (ácido acético y yodo) que marcan las zonas anormales. Si hay una zona sospechosa, se toma una muestra pequeña de tejido (biopsia) para el laboratorio.',
      beneficios:'Ubicar y confirmar lesiones del cuello uterino, la vagina o la vulva; detectar a tiempo cambios precancerosos o cáncer y decidir el tratamiento.',
      riesgos_frecuentes:'Molestia o cólico leve al tomar la biopsia; sangrado leve o flujo oscuro por 1 a 3 días.',
      riesgos_graves:'Sangrado abundante; infección; dolor pélvico; reacción al yodo o al ácido acético.',
      riesgos_propios:'Ninguno referido.',
      derechos:'Puedo pedir un acompañante de mi confianza o personal de salud presente; puedo pedir que se detenga el procedimiento; se respeta mi privacidad y pudor.',
      alternativas:'Repetir la citología o la prueba de VPH en un tiempo; acudir a otro profesional; no realizarla.',
      manejo_posterior:'', consecuencias:'Una lesión precancerosa o un cáncer puede no detectarse a tiempo y avanzar.',
      indicaciones:'si se tomó biopsia, no tener relaciones sexuales ni usar tampones, duchas u óvulos por 7 días, y usar toalla sanitaria; acudir si presento fiebre, dolor abdominal o sangrado abundante; retirar el resultado en la fecha indicada'
    },
    {
      id:'diu', nombre:'Colocación o retiro de DIU', version:'1', activo:true, servicios:['Ginecología'], cie10:'Z30.1', cie10_desc:'Inserción de dispositivo anticonceptivo intrauterino',
      procedimiento:'Colocación o retiro de DIU', tipo:'Terapéutico', duracion:'10–15 minutos',
      consiste:'Con un espéculo, se limpia el cuello uterino, se mide el útero y se coloca el dispositivo (de cobre u hormonal) dentro del útero con un aplicador delgado. Quedan unos hilos cortos en la vagina. Para retirarlo se toman los hilos con una pinza. Antes se descarta embarazo e infección.',
      beneficios:'Anticoncepción muy eficaz y de larga duración (de 3 a 10 años según el tipo), reversible al retirarlo. El hormonal puede disminuir el sangrado menstrual.',
      riesgos_frecuentes:'Dolor tipo cólico al colocarlo y mareo; sangrado o manchado irregular los primeros meses; con el de cobre, menstruaciones más abundantes.',
      riesgos_graves:'Expulsión del dispositivo (menos de 5 de cada 100 en el primer año); perforación del útero (alrededor de 1 en 1.000 colocaciones); infección pélvica el primer mes; desmayo; embarazo pese al DIU, con mayor riesgo de que sea fuera del útero.',
      riesgos_propios:'Ninguno referido.',
      derechos:'Puedo pedir un acompañante de mi confianza o personal de salud presente; puedo pedir que se detenga el procedimiento; puedo pedir el retiro cuando lo desee; se respeta mi privacidad y pudor.',
      alternativas:'Implante, inyección, pastillas, parche, preservativo o métodos definitivos; no usar método.',
      manejo_posterior:'', consecuencias:'Riesgo de embarazo no planificado si no uso otro método; si el retiro se posterga más de su vida útil, pierde eficacia.',
      indicaciones:'acudir a control en 4 a 6 semanas; revisar los hilos después de la menstruación; acudir si presento fiebre, dolor fuerte, sangrado abundante, no siento los hilos o tengo atraso menstrual; sé que el DIU no protege de infecciones de transmisión sexual'
    },
    {
      id:'implante', nombre:'Colocación o retiro de implante', version:'1', activo:true, servicios:['Ginecología'], cie10:'Z30.0', cie10_desc:'Consejo y asesoramiento general sobre anticoncepción',
      procedimiento:'Colocación o retiro de implante subdérmico', tipo:'Terapéutico', duracion:'5–15 minutos',
      consiste:'Con anestesia local, se coloca bajo la piel de la cara interna del brazo una varilla flexible del tamaño de un fósforo que libera una hormona (progestágeno). Para retirarlo se hace un corte pequeño con anestesia local y se extrae.',
      beneficios:'Anticoncepción de más del 99 % de eficacia por 3 a 5 años, según el modelo; la fertilidad vuelve pronto al retirarlo.',
      riesgos_frecuentes:'Moretón, dolor o sangrado leve en el brazo; cambios en la menstruación (sangrado irregular, manchado o que se detenga); dolor de cabeza, acné, sensibilidad en mamas o cambios de ánimo.',
      riesgos_graves:'Infección en el sitio; implante colocado muy profundo o que se mueve, con retiro difícil que puede requerir ecografía o cirugía menor; lesión de un nervio o vaso del brazo; cicatriz; embarazo, muy raro.',
      riesgos_propios:'Ninguno referido.',
      derechos:'Puedo pedir un acompañante de mi confianza o personal de salud presente; puedo pedir el retiro cuando lo desee; se respeta mi privacidad.',
      alternativas:'DIU, inyección, pastillas, parche, preservativo o métodos definitivos; no usar método.',
      manejo_posterior:'', consecuencias:'Riesgo de embarazo no planificado si no uso otro método; un implante vencido deja de proteger.',
      indicaciones:'mantener el vendaje limpio y seco de 3 a 5 días y no cargar peso con ese brazo el primer día; palpar que el implante esté en su sitio; acudir si hay fiebre, enrojecimiento o pus, o si no lo siento; recordar la fecha de cambio; sé que no protege de infecciones de transmisión sexual'
    },
    {
      id:'eco_transvaginal', nombre:'Ecografía transvaginal', version:'1', activo:true, servicios:['Ginecología', 'Obstetricia'], cie10:'Z01.8', cie10_desc:'Otros exámenes especiales especificados',
      procedimiento:'Ecografía transvaginal', tipo:'Diagnóstico', duracion:'10–20 minutos',
      consiste:'Con la vejiga vacía y en posición de examen ginecológico, se introduce en la vagina un transductor delgado cubierto con un protector descartable y gel. Las ondas de sonido (no usa radiación) muestran en la pantalla el útero, los ovarios y, en el embarazo temprano, el saco y el embrión.',
      beneficios:'Ver con más detalle que la ecografía por el abdomen; diagnosticar quistes, miomas, causas de dolor o sangrado, ubicar un DIU y confirmar un embarazo temprano.',
      riesgos_frecuentes:'Presión o molestia leve durante el examen; manchado escaso, poco común.',
      riesgos_graves:'Reacción alérgica al látex del protector (aviso si soy alérgica). No se conocen daños por las ondas de ultrasonido.',
      riesgos_propios:'Ninguno referido.',
      derechos:'Puedo pedir un acompañante de mi confianza o personal de salud presente; puedo pedir que se detenga el examen; se respeta mi privacidad y pudor.',
      alternativas:'Ecografía por el abdomen (menos detalle); otros estudios de imagen; no realizarla. Si nunca he tenido relaciones, se me ofrece la vía abdominal.',
      manejo_posterior:'', consecuencias:'Un quiste, mioma, embarazo fuera del útero u otra causa de síntomas puede no detectarse a tiempo.',
      indicaciones:'puedo seguir con mis actividades normales; acudir a la cita para conocer el resultado'
    },
    {
      id:'papanicolaou_vph', nombre:'Papanicolaou y prueba de VPH', version:'1', activo:true, servicios:['Ginecología'], cie10:'Z12.4', cie10_desc:'Examen de detección de tumor del cuello uterino',
      procedimiento:'Papanicolaou y prueba de VPH', tipo:'Diagnóstico', duracion:'5–10 minutos',
      consiste:'Con un espéculo en la vagina, se toman células del cuello uterino con un cepillo o espátula suave. La muestra va al laboratorio para revisar las células (Papanicolaou) o buscar el virus del papiloma humano (VPH).',
      beneficios:'Detectar a tiempo cambios precancerosos o cáncer de cuello uterino, cuando el tratamiento es más sencillo y eficaz.',
      riesgos_frecuentes:'Molestia o presión leve al tomar la muestra; manchado escaso por 1 día.',
      riesgos_graves:'Muy raros. Un resultado puede ser falso negativo o falso positivo, por eso se repite según el control indicado.',
      riesgos_propios:'Ninguno referido.',
      derechos:'Puedo pedir un acompañante de mi confianza o personal de salud presente; puedo pedir que se detenga el examen; se respeta mi privacidad y pudor.',
      alternativas:'Solo una de las dos pruebas; autotoma de VPH si está disponible; posponerla; no realizarla.',
      manejo_posterior:'', consecuencias:'Una lesión precancerosa o un cáncer de cuello uterino puede avanzar sin síntomas y detectarse tarde.',
      indicaciones:'no tener relaciones sexuales ni usar duchas vaginales o tampones por 24 horas; acudir a retirar el resultado y al control en la fecha indicada'
    },
    {
      id:'crio_cauterizacion', nombre:'Cauterización o crioterapia de cuello', version:'1', activo:true, servicios:['Ginecología'], cie10:'N86', cie10_desc:'Erosión y ectropión del cuello del útero',
      procedimiento:'Cauterización o crioterapia del cuello uterino', tipo:'Terapéutico', duracion:'10–15 minutos',
      consiste:'Con un espéculo en la vagina, se aplica sobre la zona afectada del cuello uterino frío (crioterapia, con una sonda que congela) o calor (cauterización eléctrica o química). El tejido tratado se cae y se forma tejido sano. Puede requerir un analgésico antes.',
      beneficios:'Tratar el ectropión, la erosión o lesiones leves del cuello uterino; disminuir el flujo, el sangrado al contacto y las infecciones repetidas.',
      riesgos_frecuentes:'Cólico leve durante y después; mareo; flujo acuoso o manchado de 2 a 6 semanas mientras cicatriza.',
      riesgos_graves:'Sangrado abundante; infección; estrechez del canal del cuello uterino; la lesión puede persistir y requerir otro tratamiento.',
      riesgos_propios:'Ninguno referido.',
      derechos:'Puedo pedir un acompañante de mi confianza o personal de salud presente; puedo pedir que se detenga el procedimiento; se respeta mi privacidad y pudor.',
      alternativas:'Control y observación; tratamiento con óvulos o cremas; otras técnicas como el asa (LEEP); no tratarme.',
      manejo_posterior:'', consecuencias:'Pueden continuar el flujo, el sangrado o las infecciones; una lesión puede avanzar si no se controla.',
      indicaciones:'no tener relaciones sexuales ni usar tampones, duchas u óvulos por 4 semanas o el tiempo indicado, y usar toalla sanitaria; acudir si presento fiebre, flujo con mal olor, dolor que aumenta o sangrado abundante; asistir al control en la fecha indicada'
    },
    {
      id:'laser_diodo', nombre:'Depilación con láser diodo', version:'1', activo:true, servicios:['Estética'], cie10:'Z41.1', cie10_desc:'Otros procedimientos estéticos',
      procedimiento:'Depilación con láser diodo', tipo:'Terapéutico', duracion:'15–60 minutos según la zona',
      consiste:'Con la zona rasurada y limpia, se aplica un cabezal que emite pulsos de luz láser; la energía calienta la raíz del vello y la debilita. Se usan gafas de protección y enfriamiento de la piel. Suelen necesitarse de 6 a 10 sesiones, cada 4 a 8 semanas.',
      beneficios:'Reducir el vello de forma duradera; menos foliculitis y vellos encarnados. Funciona mejor en vello oscuro y grueso; en vello claro o canoso el efecto es muy bajo.',
      riesgos_frecuentes:'Ardor o pinchazos durante el pulso; enrojecimiento e hinchazón alrededor del folículo por horas o 1 a 2 días.',
      riesgos_graves:'Quemadura con ampollas o costra; manchas oscuras o claras, sobre todo en piel morena o bronceada; foliculitis; reactivación de herpes; cicatriz; aumento del vello en zonas vecinas (efecto paradójico); lesión ocular si no se usan las gafas.',
      riesgos_propios:'Ninguno referido.',
      derechos:'Puedo pedir que se detenga la sesión en cualquier momento; se respeta mi privacidad y pudor.',
      alternativas:'Rasurado, cera, cremas depilatorias o electrólisis; no tratarme.',
      manejo_posterior:'', consecuencias:'No hay riesgo para la salud; el vello sigue creciendo como antes.',
      indicaciones:'no exponerme al sol ni a cámaras de bronceado y usar protector solar en la zona por 4 semanas antes y después; no usar cera ni pinzas entre sesiones; avisar si tomo medicamentos que sensibilizan al sol o isotretinoína; acudir si aparecen ampollas o manchas'
    },
    {
      id:'acido_hialuronico', nombre:'Relleno con ácido hialurónico', version:'1', activo:true, servicios:['Estética'], cie10:'Z41.1', cie10_desc:'Otros procedimientos estéticos',
      procedimiento:'Relleno con ácido hialurónico', tipo:'Terapéutico', duracion:'20–45 minutos',
      consiste:'Se limpia la piel, se aplica anestésico en crema o el que trae el producto, y se inyecta un gel de ácido hialurónico con aguja fina o cánula en la zona elegida (surcos, labios, pómulos, etc.). El efecto dura de 6 a 18 meses porque el cuerpo lo reabsorbe.',
      beneficios:'Rellenar arrugas o surcos, dar volumen o mejorar el contorno, con resultado inmediato. Si es necesario, el producto se puede disolver con una enzima (hialuronidasa).',
      riesgos_frecuentes:'Dolor, hinchazón, enrojecimiento, moretones o picazón en la zona por 2 a 7 días; pequeñas irregularidades o bultos que suelen mejorar con masaje.',
      riesgos_graves:'Infección; reacción alérgica; nódulos duros; asimetría. Muy raro pero grave: que el producto entre a un vaso sanguíneo y cause muerte de la piel (necrosis), pérdida de la visión o derrame cerebral; es una emergencia que se trata de inmediato con hialuronidasa.',
      riesgos_propios:'Ninguno referido.',
      derechos:'Puedo pedir que se detenga el procedimiento en cualquier momento; se respeta mi privacidad.',
      alternativas:'Otros rellenos, toxina botulínica, tratamientos de piel o cirugía; no tratarme.',
      manejo_posterior:'', consecuencias:'No hay riesgo para la salud; los cambios estéticos siguen su curso natural.',
      indicaciones:'no masajear ni presionar la zona salvo indicación; evitar maquillaje, sol fuerte, sauna y ejercicio intenso por 24 a 48 horas; acudir de inmediato si hay dolor intenso, piel pálida o morada, cambios en la visión, debilidad o dificultad para hablar'
    },
    {
      id:'general', nombre:'General', version:'1', activo:true,
      procedimiento:'', tipo:'Terapéutico', duracion:'',
      consiste:'', beneficios:'', riesgos_frecuentes:'', riesgos_graves:'', riesgos_propios:'Ninguno referido.',
      derechos:'', alternativas:'', manejo_posterior:'', consecuencias:'', indicaciones:''
    }
  ];

  /* Plantillas propias guardadas en Configuración (clave plantillas_consentimiento).
     Solo se usan las que tienen la forma nueva (formato «auro-024»); las plantillas
     simples de «Firmar y guardar consentimiento» siguen funcionando allá, intactas. */
  function configCentro(){
    var c = state.configuracion || window.auroConfiguracionCentro || {};
    if(!c || typeof c !== 'object' || Array.isArray(c)) c = {};
    if(c.datos && typeof c.datos === 'object') c = Object.assign({}, c.datos, c);
    return c;
  }
  function plantillas(){
    var propias = [];
    try{
      var raw = configCentro().plantillas_consentimiento || (window.auroConfiguracionCentro && (window.auroConfiguracionCentro.plantillas_consentimiento || (window.auroConfiguracionCentro.datos || {}).plantillas_consentimiento));
      var l = raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : [];
      propias = (Array.isArray(l) ? l : []).filter(function(p){ return p && p.formato === 'auro-024' && txt(p.nombre) && p.activo !== false; });
    }catch(_e){}
    var lista = PLANTILLAS_BASE.slice();
    propias.forEach(function(p){
      var i = lista.findIndex(function(b){ return txt(b.id) === txt(p.id) || norm(b.nombre) === norm(p.nombre); });
      var limpia = Object.assign({}, i >= 0 ? lista[i] : PLANTILLAS_BASE[1], p);
      if(i >= 0) lista[i] = limpia; else lista.push(limpia);
    });
    return lista.filter(function(p){ return p.activo !== false; });
  }

  /* ------------------------------------------------------------------------
   * ESTADO Y CONTEXTO (solo lectura de lo que la pantalla ya tiene)
   * ---------------------------------------------------------------------- */
  var state = {
    token: 0, idAtencion: '', configuracion: null, configCargada: false, medicos: null,
    diagnosticos: [], recomendacion: '', registros: [], borradores: {}, resultado: '', metodo: 'papel',
    archivo: null, hayTrazo: false, guardando: false, ultimoDoc: null
  };

  function activa(){
    try{ var a = window.getAtencionActiva && window.getAtencionActiva(); if(a && a.id_atencion) return a; }catch(_e){}
    try{ var b = window.obtenerContextoAtencionActual && window.obtenerContextoAtencionActual(); if(b && b.id_atencion) return b; }catch(_e2){}
    return null;
  }
  function paciente(a){
    var id = txt(a && a.id_paciente), p = null;
    try{ p = typeof window.getPacienteActivo === 'function' ? window.getPacienteActivo() : null; }catch(_e){}
    if(p && id && txt(p.id_paciente || p.id) && txt(p.id_paciente || p.id) !== id) p = null;
    if(!p){
      var listas = [window.patients, window.pacientes, window.listaPacientes].filter(Array.isArray);
      try{ if(typeof patients !== 'undefined' && Array.isArray(patients)) listas.unshift(patients); }catch(_e3){}   // eslint-disable-line no-undef
      for(var i = 0; i < listas.length && !p; i++) p = listas[i].find(function(x){ return txt(x.id_paciente || x.id) === id; }) || null;
    }
    p = p || {};
    var edad = edadAnios(p.fecha_nacimiento);
    if(edad === null && /^\d{1,3}$/.test(txt(p.edad))) edad = Number(p.edad);
    return {
      id: txt(p.id_paciente || p.id || id),
      nombre: txt(p.nombre) || txt([p.nombres, p.apellidos].filter(Boolean).join(' ')) || txt(a && (a.nombre_paciente || a.paciente_nombre)),
      documento: txt(p.numero_documento || p.cedula || (a && a.numero_documento)),
      nacimiento: diaNac(p.fecha_nacimiento),
      sexo: txt(p.sexo || p.genero),
      telefono: txt(p.telefono || p.whatsapp || p.celular),
      direccion: [txt(p.direccion), (txt(p.ciudad) && txt(p.direccion) && norm(p.direccion).indexOf(norm(p.ciudad)) !== -1) ? '' : txt(p.ciudad)].filter(Boolean).join(', '),
      contacto: txt(p.contacto_emergencia), telContacto: txt(p.telefono_emergencia),
      edad: edad
    };
  }
  function historia(a){
    var id = txt(a && a.id_historia);
    var listas = [window.historiasClinicas, window.historias, window.listaHistorias].filter(Array.isArray);
    for(var i = 0; i < listas.length; i++){
      var h = listas[i].find(function(x){ return txt(x.id_historia || x.id) === id; });
      if(h) return txt(h.numero_historia || h.historia_clinica || h.numero_hc || h.id_historia || id);
    }
    try{ var ha = window.historiaActual || window.currentHistoria; if(ha && txt(ha.id_historia || ha.id) === id) return txt(ha.numero_historia || ha.id_historia || id); }catch(_e){}
    return id;
  }
  function medico(a){
    a = a || {};
    var id = txt(a.id_medico);
    var listas = [state.medicos];
    try{ var ce = window.auroCertificados && window.auroCertificados.estado; if(ce) listas.push(ce.medicos); }catch(_e){}
    listas.push(window.medicos, window.medicosActivos, window.listaMedicos, window.configuracionMedicos, window.medicosConfiguracion);
    var m = null;
    listas.filter(Array.isArray).some(function(l){ m = l.find(function(x){ return txt(x && (x.id_medico || x.id || x.codigo)) === id; }) || null; return !!m; });
    var nombre = txt(m && (m.nombre_completo || [m.nombres, m.apellidos].filter(Boolean).join(' ') || m.nombre)) || txt(a.nombre_medico || a.medico_nombre);
    return {
      id: id,
      nombre: nombre,
      especialidad: txt((m && (m.especialidad_principal || m.especialidad || m.especialidad_medica)) || a.especialidad || a.medico_especialidad),
      registro: txt(m && (m.registro_msp || m.msp || m.registro_profesional))
    };
  }
  function urlLogo(c){
    try{ var ce = window.auroCertificados && window.auroCertificados.estado; if(ce && txt(ce.logoInstitucionalDataUri)) return txt(ce.logoInstitucionalDataUri); }catch(_e){}
    var v = txt(c.logo_url || c.logo_file_id || c.logo_drive_url || c.logo);
    if(!v) return '';
    if(/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(v)) return v;
    var m = v.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) || v.match(/[?&]id=([a-zA-Z0-9_-]+)/) || v.match(/^([a-zA-Z0-9_-]{20,})$/);
    if(m) return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(m[1]) + '&sz=w400';
    return /^https?:\/\//i.test(v) ? v : '';
  }
  function centro(){
    var c = configCentro();
    var color = txt(c.color_principal);
    return {
      nombre: txt(c.nombre_clinica || c.nombre_centro || c.nombre_comercial || c.razon_social) || '',
      subtitulo: txt(c.subtitulo_clinica || c.descripcion_clinica || c.eslogan_clinica),
      direccion: txt(c.direccion_clinica || c.direccion),
      ciudad: txt(c.ciudad_clinica || c.ciudad),
      provincia: txt(c.provincia_clinica || c.provincia),
      telefono: txt(c.telefono_clinica || c.whatsapp_clinica || c.telefono || c.whatsapp),
      email: txt(c.email_clinica || c.correo_clinica || c.email || c.correo),
      web: txt(c.sitio_web_clinica || c.web_clinica || c.web),
      ruc: txt(c.ruc),
      logo: c.enc_logo === 'no' ? '' : urlLogo(c),
      logoTam: Math.min(80, Math.max(30, Number(c.enc_logo_tamano) || 46)),
      extra: txt(c.enc_linea_extra),
      formulario: txt(c.enc_codigo_formulario) || 'Formulario 024 · AM 5316',
      versionDoc: txt(c.enc_version),
      ocultar: txt(c.enc_ocultar).toLowerCase(),
      pieExtra: txt(c.pie_texto_extra),
      notaLegal: txt(c.consent_nota_legal).toLowerCase() === 'si',
      iniciales: txt(c.consent_iniciales).toLowerCase() === 'si',
      mostrar024: txt(c.consent_formulario_024).toLowerCase() !== 'no',
      color: /^#[0-9a-f]{3,8}$/i.test(color) ? color : '#8b1e5a'
    };
  }

  async function cargarAuxiliares(idAtencion, token){
    var tareas = [];
    if(!state.configCargada){
      tareas.push(get('obtenerConfiguracion').then(function(r){
        var d = r && (r.data || r.datos || r);
        if(d && typeof d === 'object' && !Array.isArray(d)) state.configuracion = Object.assign({}, window.auroConfiguracionCentro && (window.auroConfiguracionCentro.datos || window.auroConfiguracionCentro) || {}, d);
        state.configCargada = true;
      }).catch(function(){}));
    }
    if(!state.medicos){
      var ce = null; try{ ce = window.auroCertificados && window.auroCertificados.estado; }catch(_e){}
      if(ce && Array.isArray(ce.medicos) && ce.medicos.length) state.medicos = ce.medicos;
      else tareas.push(get('listarMedicosActivos').then(function(r){ state.medicos = arr(r); }).catch(function(){ state.medicos = []; }));
    }
    var dx = [], rec = '', regs = [];
    tareas.push(get('listarDiagnosticosPorAtencion', {id_atencion: idAtencion}).then(function(r){ dx = arr(r).filter(function(x){ return !txt(x.id_atencion) || txt(x.id_atencion) === idAtencion; }); }).catch(function(){}));
    tareas.push(get('listarRecomendacionesPorAtencion', {id_atencion: idAtencion}).then(function(r){
      var l = arr(r).filter(function(x){ return !/(anulad|eliminad)/i.test(txt(x.estado)); })
        .sort(function(a, b){ return txt(b.creado_en || b.fecha_emision).localeCompare(txt(a.creado_en || a.fecha_emision)); });
      rec = l.length ? txt(l[0].numero_recomendacion || l[0].id_recomendacion) : '';
    }).catch(function(){}));
    tareas.push(cargarLista(idAtencion).then(function(l){ regs = l; }));
    await Promise.all(tareas);
    if(token !== state.token) return false;
    state.diagnosticos = dx.filter(function(d){ return txt(d.codigo_cie10 || d.codigo) || txt(d.descripcion); });
    state.recomendacion = rec;
    state.registros = regs;
    return true;
  }
  async function cargarLista(idAtencion){
    try{
      var todos = arr(await get('listarConsentimientos')); state.todosCons = todos;
      return todos.filter(function(x){ return txt(x.id_atencion) === idAtencion; }).sort(function(x, y){ return txt(y.creado_en || y.fecha_consentimiento).localeCompare(txt(x.creado_en || x.fecha_consentimiento)); });
    }catch(_e){ return null; }
  }

  /* ------------------------------------------------------------------------
   * DATOS DEL DOCUMENTO (lo de la pantalla + lo automático)
   * ---------------------------------------------------------------------- */
  function plantillaPorId(id){ var l = plantillas(); return l.find(function(p){ return p.id === id; }) || l[0]; }
  function borrador(){
    var id = state.idAtencion;
    if(!state.borradores[id]) state.borradores[id] = nuevoBorrador(plantillas()[0]);
    return state.borradores[id];
  }
  function nuevoBorrador(pl){
    var b = {plantilla: pl.id, procedimiento: txt(pl.procedimiento) || (pl.id === 'general' ? '' : txt(pl.nombre)), tipo: pl.tipo || 'Terapéutico', duracion: txt(pl.duracion), indicaciones: txt(pl.indicaciones), recomendacion: '', testigo: '', motivo: '', fecha: hoyISO(), hora: horaAhora(),
      servicio: '', tipo_atencion: 'Ambulatoria', mostrar: {tipo: true, duracion: true, recomendacion: true, testigo: false, huella: false, representante: false, discapacidad: false, grafico: false}, dxOff: {}, dxOtro: '', esp: {}};
    CAMPOS.forEach(function(c){ b[c.k] = txt(pl[c.k]); });
    return b;
  }
  /* 1.23.1: avisos premium (tarjeta con ícono, título, explicación y botón). */
  function avisoPremium(tono, ico, titulo, texto, boton, idBoton){
    return '<div class="chx-av chx-av-' + tono + '"><div class="chx-av-i">' + ico + '</div><div class="chx-av-t"><b>' + esc(titulo) + '</b><span>' + esc(texto) + '</span></div>' +
      (boton ? '<button type="button" class="chx-av-b" id="' + idBoton + '">' + esc(boton) + '</button>' : '') + '</div>';
  }
  function edadAM(fnac, anios){
    var d = diaNac(fnac); if(!d) return (anios !== null && anios !== undefined) ? anios + (Number(anios) === 1 ? ' año' : ' años') : '';
    var a = d.split('-').map(Number), h = hoyISO().split('-').map(Number);
    var meses = (h[0] - a[0]) * 12 + (h[1] - a[1]) - (h[2] < a[2] ? 1 : 0); if(meses < 0) meses = 0;
    var y = Math.floor(meses / 12), mm = meses % 12;
    var t = []; if(y) t.push(y + (y === 1 ? ' año' : ' años')); if(mm || !y) t.push(mm + (mm === 1 ? ' mes' : ' meses'));
    return t.join(' ');
  }
  function irIniciarAtencion(){
    try{
      var b = document.querySelector('.sidebar button[onclick*="showScreen(\'historia\'"], [onclick^="showScreen(\'historia\', this)"]');
      if(typeof window.showScreen === 'function') window.showScreen('historia', b || null);
      setTimeout(function(){ var box = document.getElementById('auroAtencionesBox'), bt = document.getElementById('btnIniciarAtencion');
        if(box) box.scrollIntoView({behavior:'smooth', block:'center'});
        if(bt){ bt.classList.add('auro-resalta'); setTimeout(function(){ bt.classList.remove('auro-resalta'); }, 2600); } }, 350);
    }catch(_e){}
  }
  function datos(){
    var a = activa() || {};
    var b = borrador();
    var pl = plantillaPorId(b.plantilla);
    var dx = state.diagnosticos.map(function(d){ return {codigo: cie10Visual(d.codigo_cie10 || d.codigo), descripcion: txt(d.descripcion || d.diagnostico || d.nombre), tipo: txt(d.tipo_diagnostico || d.tipo)}; });
    var dxSel = dx.filter(function(x, i){ return !(b.dxOff && b.dxOff[i]); });
    if(txt(b.dxOtro)){ var mo = txt(b.dxOtro).match(/^([A-Za-z]\d{2}(?:\.?\d{1,2})?)\s*[·\-–:]?\s*(.*)$/); dxSel.push(mo ? {codigo: cie10Visual(mo[1]), descripcion: txt(mo[2]), presuntivo: true} : {codigo: '', descripcion: txt(b.dxOtro), presuntivo: true}); }
    if(!dxSel.length && txt(pl.cie10)) dxSel.push({codigo: cie10Visual(pl.cie10), descripcion: txt(pl.cie10_desc), porDefecto: true});
    return {
      dxSel: dxSel,
      atencion: {id: txt(a.id_atencion), numero: txt(a.numero_consulta || a.numero_atencion || a.numero), fecha: txt(a.fecha_atencion || a.fecha_consulta || a.fecha || a.fecha_hora || a.creado_en).slice(0, 10), id_historia: txt(a.id_historia), id_procedimiento: txt(a.id_procedimiento)},
      paciente: paciente(a), hc: historia(a), medico: medico(a), centro: centro(), plantilla: pl, b: b, dx: dx,
      recomendacion: txt(b.recomendacion) || state.recomendacion
    };
  }

  /* ------------------------------------------------------------------------
   * HOJA IMPRESA
   * ---------------------------------------------------------------------- */
  var CSS_DOC = [
    '.chx-doc{--chx:#8b1e5a;font-family:Cambria,Georgia,"Times New Roman",serif;color:#111827;font-size:12px;line-height:1.55;-webkit-print-color-adjust:exact;print-color-adjust:exact}',
    '.chx-doc *{box-sizing:border-box}',
    '.chx-hoja{width:180mm;height:273mm;display:flex;flex-direction:column;background:#fff;overflow:hidden}',
    '.chx-cab{display:flex;align-items:center;gap:12px;padding-bottom:8px;margin-bottom:12px;flex:0 0 auto;position:relative}',
    '.chx-cab:after{content:"";position:absolute;left:0;right:0;bottom:0;height:2.5px;border-radius:2px;background:linear-gradient(90deg,var(--chx),#c23b83 60%,#f3d6e6)}',
    '.chx-logo{width:46px;height:46px;object-fit:contain}',
    '.chx-logo-l{width:44px;height:44px;border-radius:12px;background:var(--chx);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:19px}',
    '.chx-marca{font-size:16px;font-weight:800;color:var(--chx);line-height:1.15;letter-spacing:.2px}.chx-sub{font-size:9.5px;color:#6b7280;line-height:1.3;margin-top:1px}',
    '.chx-ref{margin-left:auto;text-align:right;font-size:8.6px;color:#6b7280;line-height:1.45;letter-spacing:.4px;text-transform:uppercase}.chx-ref b{color:var(--chx);font-size:9.4px;letter-spacing:.6px}',
    '.chx-cuerpo{flex:1 1 auto;overflow:hidden;min-height:0}',
    '.chx-pie{flex:0 0 auto;border-top:1px solid #eadbe3;margin-top:8px;padding-top:5px;font-size:8.4px;color:#6b7280;line-height:1.5}',
    '.chx-pie-1,.chx-pie-2{display:flex;justify-content:space-between;align-items:baseline;gap:10px}.chx-pie-1>*{flex:1 1 0}.chx-pie-1 .chx-ini{text-align:center;white-space:nowrap;color:#6b7280}.chx-pie-1 b{text-align:right}.chx-cto{font-size:8.6px!important;color:#6b7280}.chx-ref1{font-size:8.4px;color:#9ca3af;letter-spacing:.6px;text-transform:uppercase;text-align:center;margin-top:2px}',
    '.chx-pie-1 span:first-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#374151;font-weight:600}',
    '.chx-pie-1 b{color:var(--chx);font-size:9px;white-space:nowrap}.chx-pie-2 span:last-child{text-align:right}',
    '.chx-doc h1{font-size:16px;text-align:center;margin:2px 0 1px;letter-spacing:2px;color:#111827;font-weight:700}',
    '.chx-doc h2{font-size:12px;text-align:center;margin:0 0 12px;color:#111827;letter-spacing:1px;font-weight:700}',
    '.chx-caja{border:1px solid #9ca3af;background:#fff;border-radius:4px;padding:8px 12px 7px;margin-bottom:12px}',
    '.chx-caja h4{margin:0 0 5px;font-size:11px;color:#111827;letter-spacing:1.4px;font-weight:700;text-transform:uppercase}',
    '.chx-g{display:grid;grid-template-columns:1fr 1fr 1fr;gap:3px 16px;font-size:11px}.chx-g .chx-w{grid-column:1/-1}.chx-g .chx-w2{grid-column:span 2}.chx-g span{color:#6b7280}.chx-g .chx-nw{white-space:nowrap}',
    '.chx-h3{font-size:11px;margin:0 0 3px;color:#111827;font-weight:700;text-transform:uppercase}',
    '.chx-p{margin:0 0 9px;text-align:justify;hyphens:auto}',
    '.chx-linea{border-bottom:1px solid #b8bec8;height:20px;margin-bottom:4px}',
    '.chx-chk{list-style:none;padding:0 0 0 12px;margin:0 0 11px}.chx-chk li{margin:0 0 3px}.chx-chk li:before{content:"\\2610  ";font-size:12.5px;color:var(--chx)}',
    '.chx-bl{border:1px solid #111827;border-radius:4px;padding:9px 14px 10px;margin:6px 0 9px}',
    '.chx-bl h3{display:block;margin:0 0 6px;color:#111827;background:none;padding:0;font-size:11.5px;letter-spacing:1.4px;font-weight:700;text-align:center;text-transform:uppercase}',
    '.chx-bl p{margin:0 0 6px;text-align:justify}',
    '.chx-bl.chx-neg,.chx-bl.chx-rev{border-color:#111827}',
    '.chx-opc-t{font-size:8.4px;color:#9ca3af;margin-top:6px;letter-spacing:.3px}',
    '.chx-opc{display:grid;grid-template-columns:1fr 1fr;gap:10px 22mm;margin:6px 0 2px}',
    '.chx-fi{text-align:center;font-size:9.6px;line-height:1.4;color:#374151}.chx-fi .chx-r{border-top:1px solid #111;margin-bottom:3px}.chx-fi b{display:block;font-size:10.4px;color:#111827}',
    '.chx-opc .chx-fi{font-size:8.8px;color:#6b7280}.chx-opc .chx-fi b{font-size:9.4px;color:#4b5563}.chx-opc .chx-fi .chx-r{border-top:1px dashed #c3c8d0}',
    '.chx-prin{display:grid;grid-template-columns:1fr 1fr;gap:22mm;margin-top:4px}',
    '.chx-espacio{height:14mm}',
    '.chx-opc.n3{grid-template-columns:1fr 1fr 1fr;gap:10px 7mm}',
    '.chx-fx{display:flex;align-items:flex-end;gap:6px}.chx-fx .chx-fi{flex:1}',
    '.chx-caj{flex:0 0 18mm;height:19mm;border:1px dashed #9ca3af;border-radius:3px;display:flex;align-items:flex-end;justify-content:center;font-size:7.6px;color:#6b7280;padding-bottom:2px;box-sizing:border-box}',
    '.chx-graf{height:42mm;border:1px dashed #9ca3af;border-radius:3px;display:flex;align-items:center;justify-content:center;font-size:9px;color:#6b7280;margin:2px 0 8px;text-align:center;padding:6px}.chx-graf img{max-height:100%;max-width:100%}',
    '.chx-espd>summary{list-style:none;display:flex;align-items:center;gap:10px;cursor:pointer}.chx-espd>summary::-webkit-details-marker{display:none}',
    '.chx-esp-s{flex:1;min-width:0}.chx-esp-s b{display:block;font-size:15px}.chx-esp-s small{color:#6b7280;font-size:12px}',
    '.chx-esp-n{font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;background:#f3f4f6;color:#6b7280;white-space:nowrap}.chx-esp-n.on{background:#fdf2f8;color:var(--cx,#8b1e5a)}',
    '.chx-esp-fl{font-size:18px;color:#9ca3af;transition:.2s}.chx-espd[open] .chx-esp-fl{transform:rotate(180deg)}.chx-espd[open]>summary{margin-bottom:12px}',
    '.chx-qwrap{grid-column:1/-1}.chx-qwrap .chx-l small{font-weight:500;color:#9ca3af}',
    '.chx-qp,.chx-qd{display:flex;flex-wrap:wrap;gap:7px}.chx-qd{margin-top:8px}',
    '.chx-q{display:inline-flex;align-items:center;gap:6px;border:1.5px solid #c9b3c0;background:#fff;color:#1f2937;border-radius:999px;padding:7px 13px;font:600 13px/1.2 inherit;cursor:pointer;transition:all .15s;box-shadow:0 1px 2px rgba(0,0,0,.04)}',
    '.chx-q:hover{border-color:var(--cx,#8b1e5a);transform:translateY(-1px);box-shadow:0 4px 10px rgba(139,30,90,.12)}',
    '.chx-q i{font-style:normal;display:none;width:16px;height:16px;border-radius:50%;background:#fff;color:var(--cx,#8b1e5a);font-size:11px;font-weight:900;align-items:center;justify-content:center}',
    '.chx-q.on{background:linear-gradient(135deg,var(--cx,#8b1e5a),#b03a7c);border-color:transparent;color:#fff;box-shadow:0 4px 12px rgba(139,30,90,.28)}.chx-q.on i{display:inline-flex}',
    '.chx-q-mas{border-style:dashed;color:var(--cx,#8b1e5a);background:#fff}',
    '.chx-qo{display:none;gap:8px;margin-top:8px}.chx-qo.on{display:flex}.chx-qo input{flex:1}.chx-qo-b{border:0;border-radius:12px;padding:0 16px;font-weight:800;background:var(--cx,#8b1e5a);color:#fff;cursor:pointer}',
    '.chx-suf{position:relative}.chx-suf span{position:absolute;right:14px;top:50%;transform:translateY(-50%);color:#6b7280;font-weight:700}',
    '.chx-err{color:#b45309;font-size:12px;min-height:0;margin-top:3px}.chx-err:empty{display:none}',
    '.chx-ficha{grid-column:1/-1;display:flex;flex-direction:column;align-items:flex-start;gap:2px;border:1.5px dashed var(--cx,#8b1e5a);background:#fdf6fa;color:var(--cx,#8b1e5a);border-radius:12px;padding:9px 12px;font:800 13px inherit;cursor:pointer;text-align:left}.chx-ficha small{color:#6b7280;font-weight:600}',
    '.chx-srvnota{margin-top:8px;font-size:12.5px;color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:7px 11px}.chx-srvnota:empty{display:none}',
    '@media(max-width:560px){.chx-esp-f{grid-template-columns:1fr!important}.chx-q{padding:9px 14px;font-size:13.5px}}',
    '.chx-esp-f{align-items:start;gap:10px 12px!important}.chx-esp-f .chx-l{min-height:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.chx-full{grid-column:1/-1}',
    '.chx-qp,.chx-qd{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:8px!important}',
    '[data-qn="d_apoyos"] .chx-qp{grid-template-columns:repeat(auto-fill,minmax(118px,1fr))}',
    '.chx-qmini{grid-column:auto!important}.chx-qmini .chx-qp{grid-template-columns:1fr 1fr}[data-qn="d_asistido"] .chx-qp{grid-template-columns:1fr 1fr}',
    '.chx-q{justify-content:center;height:34px;width:100%;box-sizing:border-box;padding:0 10px!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px!important}',
    '.chx-qd{grid-template-columns:repeat(5,1fr)}@media(max-width:560px){.chx-qd{grid-template-columns:repeat(3,1fr)}}',
    '.chx-esps{align-items:start}.chx-esp:last-child{grid-column:1/-1}',
    '.chx-esp-c{min-height:48px}.chx-ficha{min-height:56px;justify-content:center}',
    '.chx-esp-t{cursor:pointer;user-select:none}.chx-esp-ch{display:inline-block;color:#9ca3af;font-size:13px;transition:transform .2s;margin-left:4px}.chx-esp.abierta .chx-esp-ch{transform:rotate(180deg)}',
    '.chx-esp:not(.abierta).on .chx-esp-c small{color:var(--cx,#8b1e5a);font-weight:700}',
    '.chx-qay{font-size:11.5px;color:#6b7280;margin:-2px 0 6px}.chx-qay:empty{display:none}',
    '.chx-q.sug:not(.on){border-color:var(--cx,#8b1e5a)}.chx-q.sug:not(.on):before{content:"";width:6px;height:6px;border-radius:50%;background:var(--cx,#8b1e5a);flex:0 0 auto}',
    '.chx-sel{position:relative}.chx-sel select{appearance:none;-webkit-appearance:none;cursor:pointer;padding-right:38px!important;background:#fff}.chx-sel:after{content:"⌄";position:absolute;right:14px;top:50%;transform:translateY(-62%);color:#6b7280;font-size:16px;pointer-events:none}',
    '.chx-durotro{margin-top:8px}',
    '.chx-vertodas{display:block;margin:8px 0 2px;font-size:12.5px}',
    '.chx-esps{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:700px){.chx-esps{grid-template-columns:1fr}}',
    '.chx-esp{border:1px solid #e5e7eb;border-radius:14px;padding:10px 12px;background:#fff;transition:.2s}.chx-esp.on{border-color:var(--cx,#8b1e5a);box-shadow:0 0 0 3px #8b1e5a1a;background:#fffafc}',
    '.chx-esp-c{display:flex;align-items:center;gap:10px}.chx-esp-c>div{flex:1;min-width:0}.chx-esp-c b{display:block;font-size:13.5px}.chx-esp-c small{display:block;color:#6b7280;font-size:11.5px}',
    '.chx-esp-ic{width:34px;height:34px;border-radius:10px;background:#f3e8ee;display:flex;align-items:center;justify-content:center;font-size:17px}',
    '.chx-esp-f{grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}',
    '.chx-fotos{border:1px solid #9ca3af;background:#fff;border-radius:4px;padding:5px 12px;margin:0 0 4px;font-size:10.4px;line-height:1.4}.chx-fotos b{color:#111827;font-size:10px;letter-spacing:.8px;text-transform:uppercase}',
    '.chx-fotos ul{list-style:none;margin:3px 0 0;padding:0;display:grid;grid-template-columns:repeat(3,1fr);gap:4px 12px}.chx-fotos li:before{content:"\\2610  ";font-size:12px;color:var(--chx)}',
    '.chx-leg{font-size:8.4px;color:#9ca3af;text-align:center;margin-top:6px;line-height:1.45}',
    '.chx-pend{color:#9ca3af;font-weight:500}',
    '.chx-banda{color:#111827;border-top:1px solid #111827;border-bottom:1px solid #111827;padding:3px 0;font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;text-align:center;margin:6px 0 10px}',
    '.chx-rt{font-weight:700;color:#111827;letter-spacing:.2px}',
    '.chx-intro{font-style:normal;color:#111827;margin-bottom:12px}',
    '.chx-anula{margin-top:8px}.chx-anula-t{display:flex;align-items:center;gap:10px;color:#9ca3af;font-size:8.6px;letter-spacing:.6px;text-transform:uppercase}.chx-anula-t:before,.chx-anula-t:after{content:"";flex:1;border-top:1px dashed #cbd5e1}.chx-anula-z{margin:6px 6% 0;background:linear-gradient(to top right,transparent calc(50% - .6px),#cbd5e1 50%,transparent calc(50% + .6px))}',
    '.chx-compacto .chx-prin .chx-espacio{height:9mm!important}.chx-compacto .chx-opc .chx-espacio{height:4mm!important}.chx-compacto .chx-bl{padding:6px 12px 7px;margin:4px 0 6px}.chx-compacto .chx-bl p{margin:0 0 4px}.chx-compacto .chx-opc{margin:3px 0 1px}.chx-compacto2 .chx-bl{font-size:10.5px;line-height:1.38;padding:5px 11px 6px;margin:3px 0 5px}.chx-compacto2 .chx-bl h3{font-size:10.5px;margin-bottom:3px}.chx-compacto2 .chx-prin .chx-espacio{height:8mm!important}.chx-compacto2 .chx-opc .chx-espacio{height:3.5mm!important}.chx-compacto2 .chx-opc{gap:4px 14mm}.chx-compacto2 .chx-fotos{padding:4px 10px;margin-bottom:5px}.chx-compacto2 .chx-fi{font-size:9px}'
  ].join('\n');

  function linea(n){ var h = ''; for(var i = 0; i < (n || 2); i++) h += '<div class="chx-blk chx-linea"></div>'; return h; }
  /* Párrafos divisibles: texto plano al final (lo necesita la paginación). */
  function parrafos(texto, vacio){
    var partes = txt(texto).split(/\n+/).map(txt).filter(Boolean);
    if(!partes.length) return vacio === false ? '' : linea(2);
    return partes.map(function(p){ return '<p class="chx-blk chx-p">' + esc(p) + '</p>'; }).join('');
  }
  function seccion(titulo, texto, vacio){
    var cuerpo = parrafos(texto, vacio);
    if(!cuerpo) return '';
    return '<div class="chx-blk chx-h3" data-sigue="1">' + esc(titulo) + '</div>' + cuerpo;
  }
  function firmas(D, testigoNota, esDeclaratoria){
    var p = D.paciente, m = D.medico, b = D.b, e = b.esp || {}, on = function(k){ return encendido(b, k); };
    var linea = function(tit, sub){ return '<div class="chx-fi"><div class="chx-espacio" style="height:7mm"></div><div class="chx-r"></div><b>' + tit + '</b>' + sub + '</div>'; };
    var opc = [];
    if(on('representante')) opc.push(linea('Representante legal', esc([e.r_nombre, e.r_ci ? 'C.I. ' + e.r_ci : 'C.I. ________', e.r_par ? 'Parentesco: ' + e.r_par : 'Parentesco: ______', e.r_tel ? 'Tel. ' + e.r_tel : ''].filter(Boolean).join(' · '))));
    if(on('discapacidad') && (/apoyo/i.test(e.d_asistido || '') || txt(e.d_persona))) opc.push(linea('Persona de apoyo', esc(e.d_persona || 'Nombre y C.I.')));
    if(on('testigo') || testigoNota) opc.push(linea('Testigo' + (testigoNota ? '' : ''), (on('testigo') && txt(b.testigo)) ? esc(b.testigo) : 'Nombre y C.I.' + (testigoNota ? ' · ' + esc(testigoNota) : '')));
    if(esDeclaratoria && on('anestesiologo')) opc.push(linea('Anestesiólogo', 'Firma, sello y código'));
    var huella = on('huella') ? '<div class="chx-caj"><span>Huella</span></div>' : '';
    return (opc.length ? '<div class="chx-opc' + (opc.length > 2 ? ' n3' : '') + '">' + opc.join('') + '</div>' : '') +
      '<div class="chx-prin">' +
        '<div class="chx-fx"><div class="chx-fi"><div class="chx-espacio"></div><div class="chx-r"></div><b>' + esc(p.nombre || 'Paciente') + '</b>Paciente' + (p.documento ? ' · C.I. ' + esc(p.documento) : '') + '</div>' + huella + '</div>' +
        '<div class="chx-fx"><div class="chx-fi chx-fi-med"><div class="chx-espacio"></div><div class="chx-r"></div><b>' + esc(m.nombre || 'Profesional tratante') + '</b>' + esc(m.especialidad || 'Profesional') + (m.registro ? '<br>Reg. MSP/ACESS ' + esc(m.registro) : '') + '<br>Fecha y hora: ___/___/_____ ___:___</div><div class="chx-caj"><span>Sello</span></div></div>' +
      '</div>';
  }
  function bloques(D){
    var p = D.paciente, m = D.medico, c = D.centro, b = D.b, pl = D.plantilla;
    var mostrar = b.mostrar || {};
    var dxSel = D.dxSel;
    var tipo = txt(b.tipo);
    var marca = function(t){ return (tipo === t || tipo === 'Ambos') ? '☒' : '☐'; };
    var proc = txt(b.procedimiento) || txt(pl.procedimiento);
    var rep = function(t){ return t.replace('{CENTRO}', c.nombre).replace('{PROFESIONAL}', m.nombre || 'el profesional tratante'); };
    var n = 0, ORD = ['PRIMERA','SEGUNDA','TERCERA','CUARTA','QUINTA','SEXTA','SÉPTIMA','OCTAVA','NOVENA','DÉCIMA'];
    var modo = 'num';
    /* Estilo legal: el título va en la misma línea del texto («1. DIAGNÓSTICO.— …» / «CLÁUSULA PRIMERA.— …»). */
    var item = function(titulo){ n++; return '\u0001' + (modo === 'num' ? n + '. ' + titulo.toUpperCase() : 'CLÁUSULA ' + (ORD[n - 1] || n) + '.— ' + titulo.toUpperCase()) + (modo === 'num' ? '.— ' : '. ') + '\u0002'; };
    var h = '';
    h += '<div class="chx-blk" data-sigue="1"><h1>CONSENTIMIENTO INFORMADO</h1><h2>PARA: ' + esc((proc || pl.nombre || 'PROCEDIMIENTO').toUpperCase()) + '</h2>' + (c.mostrar024 ? '<div class="chx-ref1">' + esc(c.formulario) + '</div>' : '') + '</div>';
    h += '<p class="chx-blk chx-p chx-intro">' + esc(rep(COMUNES[0].p)) + '</p>';
    h += '<div class="chx-blk chx-caja"><h4>A. Datos generales</h4><div class="chx-g">' +
      '<div class="chx-w2 chx-nw"><span>Establecimiento:</span> <b>' + esc(c.nombre) + '</b></div><div><span>Servicio:</span> <b>' + esc(b.servicio || m.especialidad || '—') + '</b></div>' +
      '<div class="chx-w2 chx-nw"><span>Paciente:</span> <b>' + esc(p.nombre || '—') + '</b></div><div class="chx-nw"><span>C.I.:</span> <b>' + esc(p.documento || '—') + '</b></div>' +
      '<div class="chx-w2 chx-nw"><span>N.° historia clínica:</span> <b>' + esc(D.hc || '—') + '</b></div><div><span>Sexo:</span> <b>' + esc(p.sexo || '—') + '</b></div>' +
      '<div><span>Edad:</span> <b>' + (p.edad !== null ? esc(p.edad) + ' años' : '—') + '</b></div><div><span>Fecha nac.:</span> <b>' + esc(p.nacimiento ? fechaVisual(p.nacimiento) : '—') + '</b></div><div><span>Teléfono:</span> <b>' + esc(p.telefono || '—') + '</b></div>' +
      '<div><span>Fecha de atención:</span> <b>' + esc(fechaVisual(D.atencion.fecha || b.fecha)) + '</b></div><div><span>Emitido:</span> <b>' + esc(fechaVisual(b.fecha)) + ' ' + esc(b.hora) + '</b></div><div><span>Atención:</span> <b>' + esc(b.tipo_atencion || 'Ambulatoria') + '</b></div>' +
      '<div class="chx-w"><span>Profesional:</span> <b>' + esc([m.nombre, m.especialidad].filter(Boolean).join(' · ') || '______________________') + (m.registro ? ' · Reg. MSP/ACESS ' + esc(m.registro) : '') + '</b></div>' +
      '</div></div>';
    if(encendido(b, 'discapacidad')){ var e = b.esp || {};
      h += '<div class="chx-blk chx-caja"><h4>Apoyos por discapacidad (AM 00006-2026)</h4><div class="chx-g">' +
        '<div class="chx-w2"><span>Tipo o presunción:</span> <b>' + esc(e.d_tipo || '________') + '</b></div><div><span>Porcentaje:</span> <b>' + esc(e.d_pct ? (/^\d+$/.test(e.d_pct) ? e.d_pct + ' %' : e.d_pct) : 'No calificada') + '</b></div>' +
        '<div class="chx-w"><span>Apoyos y ajustes utilizados:</span> <b>' + esc(e.d_apoyos || 'No aplica') + '</b></div>' +
        '<div class="chx-w2"><span>Decide:</span> <b>' + esc(e.d_asistido ? (/apoyo/i.test(e.d_asistido) ? 'La paciente, con persona de apoyo (consentimiento asistido)' : 'La paciente, por sí sola') : '☐ Ella sola ☐ Con persona de apoyo') + '</b></div><div><span>Persona de apoyo:</span> <b>' + esc(e.d_persona || 'No aplica') + '</b></div>' +
        '</div></div>'; }
    h += '<div class="chx-blk chx-banda" data-sigue="1">B. Información del procedimiento</div>';
    h += item('Diagnóstico (CIE-10)') + '<p class="chx-blk chx-p">' + (dxSel.length ? dxSel.map(function(x){ return esc([x.codigo, x.descripcion].filter(Boolean).join(' · ')); }).join('; ') : '________________________________') + '</p>';
    h += item('Procedimiento recomendado') + '<p class="chx-blk chx-p chx-np"><b>' + esc(proc || '________________________________') + '</b>' +
      (mostrar.tipo === false ? '' : ' &nbsp;·&nbsp; Tipo: ' + marca('Diagnóstico') + ' Diagnóstico ' + marca('Terapéutico') + ' Terapéutico') + '</p>';
    h += item('En qué consiste y cómo se realiza') + parrafos(b.consiste);
    if(txt(pl.grafico) || pl.usa_grafico) h += item('Gráfico explicativo') + '<div class="chx-blk chx-graf">' + (txt(pl.grafico) ? '<img src="' + esc(pl.grafico) + '" alt="">' : '<span>Espacio para el gráfico del procedimiento (la imagen se sube en la plantilla, en Configuración)</span>') + '</div>';
    if(mostrar.duracion !== false) h += item('Duración estimada') + '<p class="chx-blk chx-p">' + esc(txt(b.duracion) || '__________') + '</p>';
    h += item('Beneficios') + parrafos(b.beneficios);
    h += item('Riesgos frecuentes (poco graves)') + parrafos(b.riesgos_frecuentes);
    h += item('Riesgos poco frecuentes (graves)') + parrafos(b.riesgos_graves);
    h += item('Riesgos propios de la paciente') + parrafos(b.riesgos_propios);
    h += item('Alternativas') + parrafos(b.alternativas);
    var ind = txt(b.indicaciones) || '________________________________________________';
    h += item('Manejo posterior y responsabilidades de la paciente') + parrafos(b.manejo_posterior, false) +
      '<p class="chx-blk chx-p">' + esc(CLAUSULA8.antes + ind.replace(/[.\s]+$/, '') + CLAUSULA8.despues) + '</p>' +
      (mostrar.recomendacion === false ? '' : '<ul class="chx-blk chx-chk"><li>' + esc(CLAUSULA8.copia) + '<b>' + esc(D.recomendacion || '________') + '</b>.</li></ul>');
    h += item('Consecuencias posibles si no se realiza') + parrafos(b.consecuencias);
    h += '<div class="chx-blk chx-banda" data-sigue="1">C. Declaraciones de la paciente</div>';
    n = 0; modo = 'clausula';
    if(txt(b.derechos)) h += item('Mis derechos durante la atención') + parrafos(b.derechos);
    [COMUNES[1], COMUNES[2], COMUNES[3], COMUNES[4], COMUNES[5]].forEach(function(s){
      h += item(s.t.replace(/^\d+\.\s*/, '').replace('INFORMACIÓN DEL PROCEDIMIENTO', 'Información recibida')) + '<p class="chx-blk chx-p">' + esc(rep(s.p)) + '</p>';
    });
    h += item('Datos personales y fotografías (LOPDP)') + '<p class="chx-blk chx-p chx-ancla">' + esc(CLAUSULA9.p) + '</p>';
    if(c.notaLegal) h += '<p class="chx-blk chx-p chx-ancla"><b class="chx-rt">FUNDAMENTO LEGAL.— </b>' + esc(LEGAL.replace(/^Basado en:\s*/i, '')) + '</p>';
    /* HOJA DE FIRMAS (siempre la última): fotos + Declaratoria + Negativa + Revocatoria (orden del formulario 024). */
    h += '<div class="chx-blk chx-firmas" data-firmas="1">';
    h += '<div class="chx-blk chx-fotos"><b>Fotografías · marque lo que autoriza</b><ul>' + CLAUSULA9.checks.map(function(x){ return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
    h += '<div class="chx-blk chx-bl" data-sigue="1" data-firmas="1"><h3>DECLARATORIA DE CONSENTIMIENTO INFORMADO</h3><p>He facilitado la información completa que conozco, y me ha sido solicitada, sobre los antecedentes personales, familiares y de mi estado de salud. Soy consciente de que omitir estos datos puede afectar los resultados del tratamiento. Estoy de acuerdo con el procedimiento que se me ha propuesto; he sido informado de las ventajas e inconvenientes del mismo; se me ha explicado de forma clara en qué consiste, los beneficios y posibles riesgos del procedimiento. He escuchado, leído y comprendido la información recibida y se me ha dado la oportunidad de preguntar sobre el procedimiento. He tomado consciente y libremente la decisión de <b>AUTORIZAR</b> el procedimiento. Consiento que durante la intervención, me realicen otro procedimiento adicional, si es considerado necesario según el juicio del profesional de la salud, para mi beneficio. También conozco que puedo retirar mi consentimiento cuando lo estime oportuno. Este documento consta de <b class="chx-npag">CUATRO (4)</b> páginas numeradas al pie' + (D.centro.iniciales ? ', que rubrico con mis iniciales' : '') + ' y recibí una copia.</p>' + firmas(D, '', true) + '</div>';
    h += '<div class="chx-blk chx-bl chx-neg" data-sigue="1"><h3>NEGATIVA DEL CONSENTIMIENTO INFORMADO</h3><p>Una vez que he entendido claramente el procedimiento propuesto, así como las consecuencias posibles si no se realiza la intervención, <b>no autorizo y me niego</b> a que se me realice el procedimiento propuesto y desvinculo de responsabilidades futuras de cualquier índole al establecimiento de salud y al profesional sanitario que me atiende, por no realizar la intervención sugerida. Se me ofrecieron otras alternativas.</p><p>Motivo (opcional): ____________________________________ &nbsp; Fecha y hora: ___/___/_____ ___:___</p>' + firmas(D, 'obligatorio si la paciente no firma') + '</div>';
    h += '<div class="chx-blk chx-bl chx-rev"><h3>REVOCATORIA DEL CONSENTIMIENTO INFORMADO</h3><p>De forma libre y voluntaria, <b>revoco</b> el consentimiento realizado en fecha ' + esc(fechaVisual(D.b.fecha) || '___/___/_____') + ' y manifiesto expresamente mi deseo de no continuar con el procedimiento médico que doy por finalizado en esta fecha: ___/___/_____. Libero de responsabilidades futuras de cualquier índole al establecimiento de salud y al profesional sanitario que me atiende.</p><p>Motivo (opcional): ____________________________________ &nbsp; Hora: ___:___</p>' + firmas(D) + '</div>';
    h += '</div>';
    /* fusiona cada título con su primer párrafo (o lo deja solo si sigue una lista) */
    h = h.replace(/\u0001([^\u0002]*)\u0002(<p class="chx-blk chx-p[^"]*">)/g, function(_m, t, p){ return p + '<b class="chx-rt">' + t + '</b>'; })
         .replace(/\u0001([^\u0002]*)\u0002/g, function(_m, t){ return '<p class="chx-blk chx-p"><b class="chx-rt">' + t + '</b></p>'; });
    return h;
  }
  function contacto(c){
    var o = c.ocultar || '';
    return [o.indexOf('direccion') < 0 ? [c.direccion, (c.ciudad && c.direccion && norm(c.direccion).indexOf(norm(c.ciudad)) !== -1) ? '' : c.ciudad].filter(Boolean).join(', ') : '', o.indexOf('telefono') < 0 && c.telefono ? 'Tel. ' + c.telefono : '', o.indexOf('correo') < 0 ? c.email : '', o.indexOf('web') < 0 ? c.web : '', c.ruc && o.indexOf('ruc') < 0 ? 'RUC ' + c.ruc : ''].filter(Boolean).join(' · ');
  }
  function cabecera(D){
    var c = D.centro;
    var logo = c.logo ? '<img class="chx-logo" style="width:' + c.logoTam + 'px;height:' + c.logoTam + 'px" src="' + esc(c.logo) + '" alt="" onerror="this.style.display=\'none\'">' : '<div class="chx-logo-l">' + esc(c.nombre.charAt(0) || 'A') + '</div>';
    return '<div class="chx-cab">' + logo + '<div><div class="chx-marca">' + esc(c.nombre) + '</div>' + (c.subtitulo ? '<div class="chx-sub">' + esc(c.subtitulo) + '</div>' : '') + (c.extra ? '<div class="chx-sub">' + esc(c.extra) + '</div>' : '') + (contacto(c) ? '<div class="chx-sub chx-cto">' + esc(contacto(c)) + '</div>' : '') + '</div>' +
      '<div class="chx-ref"><b>Consentimiento informado</b>' + (c.versionDoc ? '<br>' + esc(c.versionDoc) : '') + (D.atencion.numero ? '<br>Consulta #' + esc(D.atencion.numero) : '') + '</div></div>';
  }
  function pie(D){
    var c = D.centro, p = D.paciente;
    return '<div class="chx-pie"><div class="chx-pie-1"><span>' + esc([p.nombre, p.documento ? 'C.I. ' + p.documento : ''].filter(Boolean).join(' · ')) + '</span>' +
      (c.iniciales ? '<span class="chx-ini">Iniciales: paciente ______ · profesional ______</span>' : '') +
      '<b class="chx-npagina">Página 1 de 1</b></div>' + (c.pieExtra ? '<div class="chx-pie-2"><span>' + esc(c.pieExtra) + '</span></div>' : '') + '</div>';
  }

  /* Paginación por medida real (adaptada de CERTIFICADO V3):
     - hojas A4 de verdad (180 × 273 mm útiles), encabezado y pie en cada una;
     - un título nunca queda solo al final de una hoja (viaja con su texto);
     - los párrafos largos se cortan por líneas (mínimo 2 a cada lado);
     - A, B y C no se cortan; B empieza en hoja nueva;
     - el espacio sobrante de una hoja se reparte entre sus párrafos (hojas aireadas).
     Si algo falla, devuelve una sola tira continua (se imprime igual, sin numeración fina). */
  function paginar(D){
    var marco = document.createElement('iframe');
    marco.setAttribute('aria-hidden', 'true');
    marco.style.cssText = 'position:fixed;left:-10000px;top:0;width:200mm;height:300mm;visibility:hidden;pointer-events:none;border:0';
    document.body.appendChild(marco);
    try{
      var doc = marco.contentDocument;
      doc.open();
      doc.write('<!DOCTYPE html><html><head><meta charset="UTF-8"><style>' + CSS_DOC + '</style></head><body style="margin:0"><div class="chx-doc" style="--chx:' + esc(D.centro.color) + '"></div><div id="tmp">' + bloques(D) + '</div></body></html>');
      doc.close();
      var raiz = doc.querySelector('.chx-doc');
      var tmp = doc.getElementById('tmp'), HTMLB = tmp.innerHTML;
      var hojas = [], cuerpo = null, H = 0, F = 1, pobre = false, conTexto = false;
      var nueva = function(){
        var h = doc.createElement('div'); h.className = 'chx-hoja';
        h.innerHTML = cabecera(D) + '<div class="chx-cuerpo"></div>' + pie(D);
        raiz.appendChild(h); hojas.push(h);
        var cu = h.querySelector('.chx-cuerpo');
        if(H && F < 1) cu.style.flex = '0 0 ' + Math.floor(H * F) + 'px';   /* hojas de texto parejas */
        return cu;
      };
      var cabe = function(){ return cuerpo.scrollHeight <= cuerpo.clientHeight + 0.5; };
      var lineas = function(e){ var r = doc.createRange(); r.selectNodeContents(e); var ys = {}; var n = 0; Array.prototype.forEach.call(r.getClientRects(), function(q){ var y = Math.round(q.top); if(q.width > 0 && !ys[y]){ ys[y] = 1; n++; } }); return n; };
      var textoFinal = function(e){ var t = e.lastChild; return (t && t.nodeType === 3 && t.nodeValue.trim()) ? t : null; };
      var ORPH = 2;
      var pasar = function(b){
        if(b.parentNode) b.parentNode.removeChild(b);
        var arrastre = [b];
        while(cuerpo.lastElementChild && cuerpo.lastElementChild.getAttribute('data-sigue') === '1' &&
              (cuerpo.children.length > 1 || cuerpo.lastElementChild.getAttribute('data-firmas') === '1')){
          var ult = cuerpo.lastElementChild; cuerpo.removeChild(ult); arrastre.unshift(ult);
        }
        if(cuerpo.children.length) cuerpo = nueva();
        arrastre.forEach(function(x){ cuerpo.appendChild(x); });
      };
      /* Arma las hojas. F = cuánto se llena cada hoja de TEXTO (1 = llena). La hoja de firmas siempre usa la hoja entera. */
      var componer = function(f){
        F = f; raiz.innerHTML = ''; hojas = []; tmp.innerHTML = HTMLB;
        Array.prototype.forEach.call(tmp.querySelectorAll('.chx-ancla'), function(e){ e.setAttribute('data-sigue', '1'); });
        var lista = Array.prototype.slice.call(tmp.querySelectorAll('#tmp > .chx-blk'));
        cuerpo = nueva();
        if(!H){ H = cuerpo.clientHeight; if(!(H > 400)) throw new Error('medida A4 inválida'); if(F < 1) cuerpo.style.flex = '0 0 ' + Math.floor(H * F) + 'px'; }
        for(var i = 0; i < lista.length; i++){
          var b = lista[i], esBloque = b.classList.contains('chx-firmas');
          if(b.getAttribute('data-salto') === '1' && cuerpo.children.length) cuerpo = nueva();
          if(esBloque) cuerpo.style.flex = '';
          cuerpo.appendChild(b);
          if(cabe()) continue;
          if(esBloque){
            pasar(b); cuerpo.style.flex = '';
            if(cabe()) continue;
            /* 1) misma hoja, firmas un poco más compactas (fotos + A + B + C siguen juntos) */
            b.classList.add('chx-compacto');
            if(cabe()) continue;
            b.classList.add('chx-compacto2');   /* 1b) más compacto: letra 10,5 px en los cuadros */
            if(cabe()) continue;
            /* 2) la cláusula séptima vuelve a la hoja anterior si allí cabe entera */
            var prevH = hojas[hojas.length - 2];
            var anclas = Array.prototype.filter.call(cuerpo.children, function(x){ return x !== b && x.classList.contains('chx-ancla'); });
            if(prevH && anclas.length && anclas.length === cuerpo.children.length - 1){
              var pc = prevH.querySelector('.chx-cuerpo'); pc.style.flex = '';
              anclas.forEach(function(x){ pc.appendChild(x); });
              if(pc.scrollHeight <= pc.clientHeight + 0.5 && cabe()) continue;
              anclas.forEach(function(x){ cuerpo.insertBefore(x, b); });
            }
            /* 3) no cabe ni así (muchas firmas extra): las fotos SIEMPRE pegadas a la Declaratoria;
                  Negativa y Revocatoria juntas en la hoja siguiente. Nunca se corta un cuadro. */
            var hijos = Array.prototype.slice.call(b.children);
            if(hijos.length < 3) continue;
            b.classList.remove('chx-compacto2');
            b.parentNode.removeChild(b);
            var nuevoBloque = function(xs){ var w = doc.createElement('div'); w.className = 'chx-blk chx-firmas chx-compacto'; w.setAttribute('data-firmas', '1'); xs.forEach(function(x){ w.appendChild(x); }); return w; };
            var corte = hijos[0].classList.contains('chx-fotos') ? 2 : 1;
            Array.prototype.splice.apply(lista, [i + 1, 0, nuevoBloque(hijos.slice(0, corte)), nuevoBloque(hijos.slice(corte))]);
            /* si al sacar el bloque solo quedó la cláusula séptima, se queda aquí y el primer bloque se le pega */
            continue;
          }
          var t = textoFinal(b);
          if(!t || !b.classList.contains('chx-p') || b.classList.contains('chx-ancla')){ pasar(b); continue; }
          var resto = b, vueltas = 0;
          while(vueltas++ < 30){
            var tn = textoFinal(resto), tx = tn.nodeValue;
            var cortes = []; for(var k = 1; k < tx.length; k++) if(/\s/.test(tx[k]) && !/\s/.test(tx[k - 1])) cortes.push(k);
            var lo = -1, hi = cortes.length - 1;
            while(lo < hi){ var mid = Math.ceil((lo + hi + 1) / 2); tn.nodeValue = tx.slice(0, cortes[mid]); if(cabe()) lo = mid; else hi = mid - 1; }
            tn.nodeValue = tx;
            var total = lineas(resto), kk = lo;
            if(kk >= 0){ tn.nodeValue = tx.slice(0, cortes[kk]); while(kk >= 0 && total - lineas(resto) < ORPH){ kk--; tn.nodeValue = kk >= 0 ? tx.slice(0, cortes[kk]) : ''; } }
            if(kk < 0 || lineas(resto) < ORPH){ tn.nodeValue = tx; pasar(resto); if(cabe()) break; else continue; }
            var sig = resto.cloneNode(false); sig.appendChild(doc.createTextNode(tx.slice(cortes[kk]).replace(/^\s+/, '')));
            sig.removeAttribute('data-sigue'); sig.style.marginTop = '0';
            resto.style.textAlignLast = 'justify'; resto.style.marginBottom = '0';
            cuerpo = nueva(); cuerpo.appendChild(sig); resto = sig;
            if(cabe()) break;
          }
        }
        hojas.forEach(function(h){ h.querySelector('.chx-cuerpo').style.flex = ''; });
        /* una hoja de texto casi vacía (por ejemplo, una sola cláusula) no se acepta */
        pobre = hojas.some(function(h, j){ var cu = h.querySelector('.chx-cuerpo'); if(cu.querySelector('.chx-firmas') || j === hojas.length - 1) return false; var u = 0; Array.prototype.forEach.call(cu.children, function(c){ u = Math.max(u, c.offsetTop - cu.offsetTop + c.offsetHeight); }); return u < H * 0.33; });
        var bq = raiz.querySelector('.chx-firmas'); conTexto = false; for(var pe = bq && bq.previousElementSibling; pe; pe = pe.previousElementSibling){ if(!pe.classList.contains('chx-ancla')){ conTexto = true; break; } }
        return hojas.length;
      };
      /* Hojas parejas: el menor llenado que NO agrega hojas. Así las hojas de texto quedan
         proporcionales (ninguna llena y la siguiente medio vacía). */
      /* Opción A (elegida por el dueño): hojas de texto LLENAS; el sobrante queda al final de la última hoja de texto.
         Solo si esa hoja queda casi vacía (menos de un tercio), se reparte el texto parejo. */
      var minimo = componer(1), alto = 1, texto1 = conTexto;
      /* malo: agrega hojas, o mete texto en la hoja de firmas que antes no tenía (las fotos van con la cláusula séptima) */
      var malo = function(f){ return componer(f) > minimo || (conTexto && !texto1); };
      if(minimo > 1 && pobre){
        var bajo = 0.55;
        if(malo(bajo)){ for(var it = 0; it < 7; it++){ var m = (bajo + alto) / 2; if(malo(m)) bajo = m; else alto = m; } }
        else alto = bajo;
        componer(alto);
        while(pobre && alto < 1){ alto = Math.min(1, alto + 0.04); if(componer(alto) > minimo){ alto = Math.max(0.55, alto - 0.04); componer(alto); break; } }
      }
      var usadoDe = function(cu){ var u = 0; Array.prototype.forEach.call(cu.children, function(c){ u = Math.max(u, c.offsetTop - cu.offsetTop + c.offsetHeight + (parseFloat(doc.defaultView.getComputedStyle(c).marginBottom) || 0)); }); return u; };
      /* Bloque de firmas simétrico: los tres cuadros del mismo alto, firmas alineadas al pie de cada cuadro. */
      hojas.forEach(function(h){
        var cu = h.querySelector('.chx-cuerpo');
        var cuadros = Array.prototype.slice.call(cu.querySelectorAll('.chx-firmas > .chx-bl'));
        if(cuadros.length < 2) return;
        var maxH = Math.max.apply(null, cuadros.map(function(x){ return x.offsetHeight; }));
        cuadros.forEach(function(x){ x.style.display = 'flex'; x.style.flexDirection = 'column'; x.style.minHeight = maxH + 'px'; var p = x.querySelector('.chx-opc') || x.querySelector('.chx-prin'); if(p) p.style.marginTop = 'auto'; });
        if(cu.scrollHeight > cu.clientHeight + 0.5) cuadros.forEach(function(x){ x.style.minHeight = ''; });
      });
      /* Hoja de firmas: si no cabe por poco (otra letra en otra computadora), se achica el espacio de firma
         de a 1 mm, nunca menos de 10 mm. Así nunca se corta el cuadro C. */
      hojas.forEach(function(h){
        var cu = h.querySelector('.chx-cuerpo');
        if(!cu.querySelector('[data-firmas]')) return;
        var esp = Array.prototype.slice.call(cu.querySelectorAll('.chx-prin .chx-espacio'));
        for(var mm = 13; mm >= 10 && cu.scrollHeight > cu.clientHeight - 6; mm--){ esp.forEach(function(e){ e.style.height = mm + 'mm'; }); }
      });
      var N = hojas.length;
      /* Número de páginas en letras dentro de la declaratoria A (medido con «CUATRO (4)»). */
      Array.prototype.forEach.call(raiz.querySelectorAll('.chx-npag'), function(e){ e.textContent = letras(N) + ' (' + N + ')'; });
      hojas.forEach(function(h, j){
        var e = h.querySelector('.chx-npagina'); if(e) e.textContent = 'Página ' + (j + 1) + ' de ' + N;
        /* Hojas aireadas: el sobrante se reparte SOLO antes de cada título (el título nunca se separa de su texto).
           En la hoja que cierra un tramo (la de la declaratoria A), A queda anclada al pie, como la firma del certificado. */
        var cu = h.querySelector('.chx-cuerpo');
        var libre = cu.clientHeight - usadoDe(cu) - 10;
        var bloque = cu.querySelector('.chx-firmas');
        if(bloque){
          /* espacios iguales: antes del bloque y entre fotos, A, B y C */
          /* primero, más espacio para firmar: los tres cuadros crecen lo mismo (firmas al pie de cada cuadro) */
          var cds = Array.prototype.slice.call(bloque.querySelectorAll('.chx-bl'));
          if(cds.length && libre > 12){
            var mas = Math.min(120, (libre * 0.75) / cds.length);
            cds.forEach(function(x){ x.style.display = 'flex'; x.style.flexDirection = 'column'; x.style.minHeight = (x.offsetHeight + mas) + 'px'; var p = x.querySelector('.chx-opc') || x.querySelector('.chx-prin'); if(p) p.style.marginTop = 'auto'; });
            if(cu.scrollHeight > cu.clientHeight + 0.5) cds.forEach(function(x){ x.style.minHeight = (x.offsetHeight - mas) + 'px'; });
            libre = cu.clientHeight - usadoDe(cu) - 10;
          }
          var huecos = Array.prototype.slice.call(bloque.children, 0, -1);
          if(bloque.previousElementSibling) huecos.unshift(bloque.previousElementSibling);
          var ex = huecos.length ? Math.min(18, Math.max(0, libre / huecos.length)) : 0;
          huecos.forEach(function(c){ var mb = parseFloat(doc.defaultView.getComputedStyle(c).marginBottom) || 0; c.style.marginBottom = (mb + ex) + 'px'; });
        }else if(cu.children.length > 1){
          var antesDe = Array.prototype.filter.call(cu.children, function(c){ var n = c.nextElementSibling; return n && (n.classList.contains('chx-h3') || n.classList.contains('chx-banda') || /chx-rt/.test(n.innerHTML.slice(0, 40)) || n.classList.contains('chx-caja')); });
          var extra = antesDe.length ? Math.min(4, Math.max(0, libre / antesDe.length)) : 0;
          if(extra > 0) antesDe.forEach(function(c){ var mb = parseFloat(doc.defaultView.getComputedStyle(c).marginBottom) || 0; c.style.marginBottom = (mb + extra) + 'px'; });
        }
      });
      /* Espacio en blanco anulado: si sobra espacio al final de una hoja (que no es la última), se marca para que
         nadie pueda escribir ahí después de la firma. */
      hojas.forEach(function(h, j){
        if(j === hojas.length - 1) return;
        var cu = h.querySelector('.chx-cuerpo');
        var libre = cu.clientHeight - usadoDe(cu);
        if(libre < 46) return;
        var m = doc.createElement('div'); m.className = 'chx-anula';
        m.innerHTML = '<div class="chx-anula-t"><span>Espacio sin texto · continúa en la página siguiente</span></div><div class="chx-anula-z"></div>';
        cu.appendChild(m);
        m.querySelector('.chx-anula-z').style.height = Math.max(0, libre - 40) + 'px';
        if(cu.scrollHeight > cu.clientHeight + 0.5) cu.removeChild(m);
      });
      var desborde = hojas.some(function(h){ var cu = h.querySelector('.chx-cuerpo'); return cu.scrollHeight - cu.clientHeight > 40; });
      if(desborde) console.warn('IASYN Consentimientos: una hoja quedó más larga de lo normal.');
      return {hojas: N, html: '<div class="chx-doc" style="--chx:' + esc(D.centro.color) + '">' + raiz.innerHTML + '</div>'};
    }catch(e){
      console.warn('IASYN Consentimientos: paginación no aplicada.', e);
      return {hojas: 0, html: '<div class="chx-doc" style="--chx:' + esc(D.centro.color) + '"><div style="width:180mm">' + cabecera(D) + bloques(D) + pie(D) + '</div></div>'};
    }finally{ marco.remove(); }
  }

  /* Texto plano del documento (se guarda en texto_consentimiento, para la historia). */
  function textoPlano(D){
    var b = D.b, out = [];
    out.push('CONSENTIMIENTO INFORMADO · ' + (txt(b.procedimiento) || D.plantilla.nombre));
    out.push('Paciente: ' + D.paciente.nombre + ' · C.I. ' + D.paciente.documento + ' · HC ' + D.hc + ' · Fecha ' + fechaVisual(b.fecha) + ' ' + b.hora);
    out.push('Profesional: ' + D.medico.nombre + (D.medico.registro ? ' · Reg. ' + D.medico.registro : ''));
    out.push('Diagnóstico: ' + (D.dxSel.map(function(x){ return [x.codigo, x.descripcion].filter(Boolean).join(' '); }).join('; ') || '—'));
    out.push('Tipo: ' + b.tipo + ' · Duración estimada: ' + (b.duracion || '—'));
    out.push('Servicio: ' + (b.servicio || D.medico.especialidad || '—') + ' · Atención: ' + (b.tipo_atencion || 'Ambulatoria'));
    CAMPOS.forEach(function(c){ if(txt(b[c.k])) out.push(c.t + ': ' + txt(b[c.k])); });
    COMUNES.forEach(function(s){ out.push(s.t + ': ' + s.p.replace('{CENTRO}', D.centro.nombre).replace('{PROFESIONAL}', D.medico.nombre || 'el profesional tratante')); });
    out.push(CLAUSULA8.t + ': ' + CLAUSULA8.antes + (txt(b.indicaciones) || '—').replace(/[.\s]+$/, '') + CLAUSULA8.despues + ' ' + CLAUSULA8.copia + (D.recomendacion || '—') + '.');
    out.push(CLAUSULA9.t + ': ' + CLAUSULA9.p + ' ' + CLAUSULA9.checks.map(function(x){ return '☐ ' + x; }).join(' '));
    return out.join('\n\n');
  }

  /* ------------------------------------------------------------------------
   * VENTANA DE IMPRESIÓN (misma técnica que el certificado)
   * ---------------------------------------------------------------------- */
  function abrirImpresion(pag, D, imprimir){
    var v = window.open('', '_blank');
    if(!v){ aviso('El navegador bloqueó la ventana. Permita ventanas emergentes para este sitio.', 'aviso'); return false; }
    var nomP = txt(D.paciente.nombre).toLowerCase().replace(/(^|\s)(\S)/g, function(_m, a, l){ return a + l.toUpperCase(); });
    var titulo = ['Consentimiento', nomP || 'Paciente', D.paciente.documento].filter(Boolean).join(' · ');
    v.document.open();
    v.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>' + esc(titulo) + '</title><style>' + CSS_DOC +
      'html,body{margin:0;background:#dfe3e8}' +
      '.bar{position:sticky;top:0;z-index:9;display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 16px;background:#fff;border-bottom:1px solid #d1d5db;box-shadow:0 3px 14px rgba(15,23,42,.14);font-family:"Segoe UI",Arial,sans-serif}' +
      '.bar strong{color:' + esc(D.centro.color) + ';font-size:15px}.bar div{display:flex;gap:8px}' +
      '.bar button{border:0;border-radius:10px;padding:9px 14px;font-weight:800;cursor:pointer;background:' + esc(D.centro.color) + ';color:#fff;font-size:14px}.bar button.s{background:#fff;color:#374151;border:1px solid #cbd5e1}' +
      '.esc{padding:18px 0;display:flex;flex-direction:column;align-items:center;gap:14px;overflow-x:hidden}' +
      '.esc .chx-hoja{box-sizing:content-box;padding:12mm 15mm;box-shadow:0 10px 30px rgba(15,23,42,.22);transform-origin:top center}' +
      '.zm{display:inline-flex!important;align-items:center;gap:4px;border:1px solid #e5e7eb;border-radius:12px;padding:3px}.zm b{min-width:46px;text-align:center;font-size:13px;color:#374151}.zm button{padding:7px 11px!important}' +
      '@media(max-width:760px){.bar{flex-wrap:wrap}.bar strong{display:none}.bar>div{width:100%;flex-wrap:wrap}.bar>div>button{flex:1}.zm{flex:1 1 100%;justify-content:center}}' +
      '@media print{@page{size:A4 portrait;margin:12mm 15mm}html,body{background:#fff}.bar{display:none}.esc{display:block;padding:0;zoom:1!important}' +
      '.esc .chx-hoja{padding:0;box-shadow:none;transform:none!important;margin:0!important;break-after:page;page-break-after:always}.esc .chx-hoja:last-child{break-after:auto;page-break-after:auto}}' +
      '</style></head><body><div class="bar"><strong>Consentimiento informado · ' + esc(pag.hojas || 1) + ' hojas A4</strong><div><span class="zm"><button type="button" class="s" id="zMenos" aria-label="Reducir">−</button><b id="zVal">100%</b><button type="button" class="s" id="zMas" aria-label="Aumentar">+</button><button type="button" class="s" id="zAj">Ajustar</button></span><button type="button" onclick="window.print()">🖨 Imprimir / Guardar PDF</button><button type="button" class="s" onclick="window.close()">Cerrar</button></div></div>' +
      '<main class="esc">' + pag.html.replace(/^<div class="chx-doc"([^>]*)>/, '<div class="chx-doc"$1 style="display:contents">') + '</main>' +
      '<script>(function(){var z=null,e=document.querySelector(".esc");function auto(){var w=window.innerWidth||document.documentElement.clientWidth||0;if(w<200)return 100;return Math.max(30,Math.min(100,Math.floor((w-24)/(794+0)*100)));}' +
      'function a(){var p=z===null?auto():z;e.style.zoom=p/100;document.getElementById("zVal").textContent=p+"%";}' +
      'document.getElementById("zMenos").onclick=function(){z=Math.max(30,(z===null?auto():z)-10);a();};document.getElementById("zMas").onclick=function(){z=Math.min(200,(z===null?auto():z)+10);a();};document.getElementById("zAj").onclick=function(){z=null;a();};' +
      'window.addEventListener("resize",function(){if(z===null)a();});window.addEventListener("load",a);setTimeout(a,60);setTimeout(a,400);a();' + (imprimir ? 'window.addEventListener("load",function(){setTimeout(function(){window.focus();window.print();},450);});' : '') + '})();<\/script></body></html>');
    v.document.close();
    return true;
  }

  /* ------------------------------------------------------------------------
   * PANTALLA (pestaña)
   * ---------------------------------------------------------------------- */
  var CSS_UI = [
    '#hc_consentimientos{--cx:#8b1e5a;--cx2:#c23b83;--cxs:#fdf2f8;--cxb:#f1e4ec}',
    '#hc_consentimientos .chx-hero{background:linear-gradient(120deg,#6d1547,#8b1e5a 45%,#c23b83);color:#fff;border-radius:20px;padding:16px 20px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;box-shadow:0 14px 34px rgba(139,30,90,.22)}',
    '#hc_consentimientos .chx-hero h3{margin:0;font-size:21px;font-weight:800;color:#fff}',
    '#hc_consentimientos .chx-hero .chx-ctx{opacity:.88;font-size:13px;margin-top:3px;color:#fff}',
    '#hc_consentimientos .chx-pills{display:flex;gap:8px;flex-wrap:wrap}',
    '#hc_consentimientos .chx-pill{background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.3);border-radius:99px;padding:6px 12px;font-size:12.5px;font-weight:700;color:#fff}',
    '#hc_consentimientos .chx-grid{display:grid;grid-template-columns:minmax(0,1fr) 310px;gap:18px;margin-top:16px;align-items:start}',
    '#hc_consentimientos .chx-paso{background:#fff;border:1px solid var(--cxb);border-radius:18px;padding:16px 18px;margin-bottom:14px;box-shadow:0 6px 18px rgba(139,30,90,.05)}',
    '#hc_consentimientos .chx-ph{display:flex;align-items:center;gap:10px;margin-bottom:12px}',
    '#hc_consentimientos .chx-num{width:30px;height:30px;border-radius:50%;background:var(--cx);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;flex:0 0 auto}',
    '#hc_consentimientos .chx-num.ok{background:#16a34a}',
    '#hc_consentimientos .chx-ph h4{margin:0;font-size:16px;color:#3b0d27;font-weight:800}#hc_consentimientos .chx-ph small{color:#6b7280;margin-left:auto;font-size:12px;text-align:right}',
    '#hc_consentimientos .chx-plant{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}',
    '#hc_consentimientos .chx-pc{border:1.5px solid #e9dbe3;border-radius:14px;padding:12px;background:#fff;text-align:left;cursor:pointer;font:inherit;color:inherit}',
    '#hc_consentimientos .chx-pc b{display:block;font-size:14px}#hc_consentimientos .chx-pc span{font-size:12px;color:#6b7280}',
    '#hc_consentimientos .chx-pc.on{border-color:var(--cx);background:var(--cxs);box-shadow:0 0 0 3px rgba(139,30,90,.08)}',
    '#hc_consentimientos .chx-pc .chx-ic{font-size:20px;margin-bottom:4px;display:block}',
    '#hc_consentimientos .chx-fila{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}',
    '#hc_consentimientos label.chx-l{display:block;font-weight:700;font-size:12.5px;margin:0 0 5px;color:#374151}',
    '#hc_consentimientos .chx-in{width:100%;border:1px solid #e2d6dd;border-radius:12px;padding:9px 12px;background:#fff;font:inherit;font-size:14px;min-height:42px;color:#1f2937}',
    '#hc_consentimientos .chx-in:focus,#hc_consentimientos textarea.chx-in:focus{outline:none;border-color:var(--cx);box-shadow:0 0 0 3px rgba(139,30,90,.12)}',
    '#hc_consentimientos textarea.chx-in{min-height:78px;line-height:1.5;resize:vertical}',
    '#hc_consentimientos .chx-chips{display:flex;gap:8px;flex-wrap:wrap}',
    '#hc_consentimientos .chx-chip{border:1.5px solid #e2d6dd;border-radius:99px;padding:7px 13px;font-weight:700;font-size:13px;background:#fff;cursor:pointer;color:#374151;font-family:inherit}',
    '#hc_consentimientos .chx-chip.on{background:var(--cx);border-color:var(--cx);color:#fff}',
    '#hc_consentimientos .chx-dx{display:flex;align-items:center;gap:10px;border:1px solid #eadde5;border-radius:12px;padding:10px 12px;margin-bottom:8px;background:#fff;cursor:pointer;width:100%;text-align:left;font:inherit;color:inherit}',
    '#hc_consentimientos .chx-dx.on{background:var(--cxs);border-color:#e8bfd5}',
    '#hc_consentimientos .chx-ck{width:20px;height:20px;border-radius:6px;border:2px solid #c9b3c0;display:flex;align-items:center;justify-content:center;font-size:13px;color:#fff;flex:0 0 auto}',
    '#hc_consentimientos .chx-dx.on .chx-ck{background:var(--cx);border-color:var(--cx)}',
    '#hc_consentimientos .chx-cod{font-weight:800;color:var(--cx);min-width:56px}',
    '#hc_consentimientos .chx-tg{margin-left:auto;font-size:11px;font-weight:700;border-radius:99px;padding:2px 8px;background:#eef2ff;color:#3730a3;white-space:nowrap}',
    '#hc_consentimientos .chx-nota{font-size:12.5px;color:#6b7280;margin-top:6px;line-height:1.45}',
    '#hc_consentimientos .chx-link{color:var(--cx);font-weight:700;font-size:13px;background:none;border:0;padding:0;cursor:pointer;font-family:inherit}',
    '#hc_consentimientos .chx-sw{display:inline-flex;align-items:center;gap:8px;font-size:12.5px;color:#374151;font-weight:600;margin-top:7px;cursor:pointer;background:none;border:0;padding:0;font-family:inherit}',
    '#hc_consentimientos .chx-tog{width:36px;height:20px;border-radius:99px;background:#16a34a;position:relative;flex:0 0 auto;transition:background .15s}',
    '#hc_consentimientos .chx-tog:after{content:"";position:absolute;right:2px;top:2px;width:16px;height:16px;border-radius:50%;background:#fff;transition:all .15s}',
    '#hc_consentimientos .chx-sw.off .chx-tog{background:#94a3b8;box-shadow:inset 0 0 0 1px #64748b}#hc_consentimientos .chx-sw.off span:last-child{color:#475569}#hc_consentimientos .chx-sw.off .chx-tog:after{right:18px}',
    '#hc_consentimientos .chx-area{position:relative}',
    '#hc_consentimientos .chx-amp{position:absolute;right:8px;bottom:8px;font-size:12px;font-weight:700;color:var(--cx);background:var(--cxs);border-radius:8px;padding:3px 8px;border:0;cursor:pointer;font-family:inherit}',
    '#hc_consentimientos .chx-acord{border:1px dashed #e2c7d6;border-radius:12px;padding:10px 12px;margin-top:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:13px;flex-wrap:wrap}',
    '#hc_consentimientos .chx-editar{display:none;margin-top:4px}',
    '#hc_consentimientos .chx-btns{display:flex;gap:10px;flex-wrap:wrap;margin-top:4px}',
    '#hc_consentimientos .chx-b{border-radius:12px;padding:11px 16px;font-weight:800;font-size:14px;border:0;cursor:pointer;min-height:44px;font-family:inherit}',
    '#hc_consentimientos .chx-b.p{background:linear-gradient(120deg,#8b1e5a,#c23b83);color:#fff;box-shadow:0 8px 18px rgba(139,30,90,.22)}',
    '#hc_consentimientos .chx-b.s{background:var(--cxs);color:var(--cx);border:1px solid #f5c6dd}',
    '#hc_consentimientos .chx-b:disabled{opacity:.6;cursor:wait}',
    '#hc_consentimientos .chx-res{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}',
    '#hc_consentimientos .chx-op{border:1.5px solid #e5e7eb;border-radius:14px;padding:11px 8px;text-align:center;font-weight:800;font-size:13px;background:#fff;cursor:pointer;font-family:inherit;color:#374151}',
    '#hc_consentimientos .chx-op small{display:block;font-weight:600;color:#6b7280;font-size:11px;margin-top:2px}',
    '#hc_consentimientos .chx-op.on[data-r="A"]{border-color:#16a34a;background:#f0fdf4;color:#166534}',
    '#hc_consentimientos .chx-op.on[data-r="B"]{border-color:#d97706;background:#fffbeb;color:#92400e}',
    '#hc_consentimientos .chx-op.on[data-r="C"]{border-color:#475569;background:#f1f5f9;color:#334155}',
    '#hc_consentimientos .chx-op.on[data-r="P"]{border-color:#ca8a04;background:#fefce8;color:#854d0e}',
    '#hc_consentimientos .chx-met{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}',
    '#hc_consentimientos .chx-m{border:1.5px solid #e9dbe3;border-radius:14px;padding:12px;display:flex;gap:10px;align-items:center;background:#fff;cursor:pointer;text-align:left;font-family:inherit;color:inherit}',
    '#hc_consentimientos .chx-m.on{border-color:var(--cx);background:var(--cxs)}#hc_consentimientos .chx-m .chx-ic{font-size:24px}#hc_consentimientos .chx-m b{display:block}#hc_consentimientos .chx-m span{font-size:12px;color:#6b7280}',
    '#hc_consentimientos .chx-drop{display:block;border:2px dashed #e2c7d6;border-radius:14px;padding:14px;text-align:center;color:#6b7280;margin-top:10px;font-size:13px;cursor:pointer}',
    '#hc_consentimientos .chx-drop.listo{border-color:#16a34a;color:#166534;background:#f0fdf4}',
    '#hc_consentimientos .chx-drop input{display:none}',
    '#hc_consentimientos .chx-lienzo{width:100%;height:170px;border:1.5px dashed #cbd5e1;border-radius:12px;background:#fff;touch-action:none;display:block;margin-top:10px}',
    '#hc_consentimientos .chx-lado{position:sticky;top:14px}',
    '#hc_consentimientos .chx-mini{background:#fff;border:1px solid var(--cxb);border-radius:18px;padding:14px;box-shadow:0 6px 18px rgba(139,30,90,.06)}',
    '#hc_consentimientos .chx-mini h4{margin:0 0 10px;font-size:14px;color:#3b0d27;font-weight:800}',
    '#hc_consentimientos .chx-hojas{display:flex;gap:6px}',
    '#hc_consentimientos .chx-hj{flex:1;max-width:84px;aspect-ratio:210/297;border:1px solid #e5e7eb;border-radius:6px;background:#fff;padding:6px;position:relative;overflow:hidden}',
    '#hc_consentimientos .chx-hj i{display:block;height:3px;border-radius:2px;background:#e5e7eb;margin:3px 0}#hc_consentimientos .chx-hj i.c{background:#e8bfd5;width:60%}#hc_consentimientos .chx-hj i.f{height:12px;background:#f3e8ee;margin-top:5px}',
    '#hc_consentimientos .chx-hj em{position:absolute;bottom:3px;left:0;right:0;text-align:center;font-size:9px;color:var(--cx);font-style:normal;font-weight:700}',
    '#hc_consentimientos .chx-chk{margin-top:12px;font-size:12.5px}#hc_consentimientos .chx-chk div{display:flex;gap:7px;align-items:flex-start;padding:3px 0}',
    '#hc_consentimientos .chx-chk .y{color:#16a34a;font-weight:800}#hc_consentimientos .chx-chk .n{color:#d97706;font-weight:800}',
    '#hc_consentimientos .chx-lista{margin-top:6px;display:flex;flex-direction:column;gap:6px}',
    '#hc_consentimientos .chx-item{display:flex;justify-content:space-between;align-items:center;gap:8px;border:1px solid #eee;border-radius:12px;padding:9px 12px;flex-wrap:wrap;font-size:13px}',
    '#hc_consentimientos .chx-item small{color:#6b7280}',
    '#hc_consentimientos .chx-est{border-radius:99px;padding:2px 10px;font-size:11.5px;font-weight:800;white-space:nowrap}',
    '#hc_consentimientos .e-ok{background:#dcfce7;color:#166534}#hc_consentimientos .e-pend{background:#fef3c7;color:#92400e}#hc_consentimientos .e-rev{background:#e2e8f0;color:#334155}#hc_consentimientos .e-neg{background:#ffedd5;color:#9a3412}',
    '#hc_consentimientos .chx-vacio{color:#6b7280;font-size:13px;padding:8px 2px}',
    '#hc_consentimientos .chx-card{background:#fff;border:1px solid var(--cxb);border-radius:18px;padding:16px 18px}',
    '#hc_consentimientos .chx-av{display:flex;align-items:center;gap:14px;border-radius:16px;padding:13px 15px;position:relative;overflow:hidden;border:1px solid;flex-wrap:wrap}',
    '#hc_consentimientos .chx-av:before{content:"";position:absolute;left:0;top:0;bottom:0;width:5px}',
    '#hc_consentimientos .chx-av-i{flex:0 0 40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:18px;color:#fff}',
    '#hc_consentimientos .chx-av-t{flex:1 1 220px;min-width:0}#hc_consentimientos .chx-av-t b{display:block;font-size:14px;margin-bottom:2px}#hc_consentimientos .chx-av-t span{color:#6b7280;font-size:12.5px;line-height:1.4}',
    '#hc_consentimientos .chx-av-b{margin-left:auto;height:34px;padding:0 14px;border-radius:11px;font-weight:700;font-size:12.5px;border:0;color:#fff;cursor:pointer}',
    '#hc_consentimientos .chx-av-vino{background:linear-gradient(135deg,#fdf4f9,#fff 60%);border-color:#f1d5e5}#hc_consentimientos .chx-av-vino:before,#hc_consentimientos .chx-av-vino .chx-av-i,#hc_consentimientos .chx-av-vino .chx-av-b{background:linear-gradient(135deg,#8b1e5a,#c23b83)}#hc_consentimientos .chx-av-vino b{color:#3b0a26}',
    '#hc_consentimientos .chx-av-nar{background:linear-gradient(135deg,#fff7ed,#fff 60%);border-color:#fed7aa}#hc_consentimientos .chx-av-nar:before,#hc_consentimientos .chx-av-nar .chx-av-i,#hc_consentimientos .chx-av-nar .chx-av-b{background:linear-gradient(135deg,#ea580c,#fb923c)}#hc_consentimientos .chx-av-nar b{color:#7c2d12}',
    '@media(max-width:560px){#hc_consentimientos .chx-av-b{width:100%;margin-left:0}}',
    '#btnIniciarAtencion.auro-resalta{animation:auroResalta 1.2s ease 2;box-shadow:0 0 0 4px rgba(194,59,131,.35)}@keyframes auroResalta{50%{box-shadow:0 0 0 9px rgba(194,59,131,.15)}}',
    '#hc_consentimientos .chx-alerta{background:#fff7ed;border:1px solid #fdba74;color:#9a3412;border-radius:12px;padding:10px 12px;font-weight:600}',
    '#hc_consentimientos .chx-prev{min-width:0;max-width:100%;box-sizing:border-box;margin-top:12px;background:#eef0f3;border-radius:14px;padding:12px 0;display:none;flex-direction:column;align-items:center;gap:10px;overflow:hidden}',
    '#hc_consentimientos .chx-prev .chx-hoja{box-sizing:content-box;padding:12mm 15mm;box-shadow:0 6px 20px rgba(15,23,42,.18);transform-origin:top center;flex:0 0 auto}',
    '#hc_consentimientos .chx-a{color:#8b1e5a;font-weight:700;text-decoration:none;font-size:12.5px}',
    '.chx-modal{position:fixed;inset:0;z-index:2147482000;background:rgba(15,23,42,.45);display:flex;align-items:center;justify-content:center;padding:16px}',
    '.chx-modal-c{background:#fff;border-radius:18px;width:min(860px,100%);max-height:92vh;display:flex;flex-direction:column;padding:16px;box-shadow:0 24px 60px rgba(15,23,42,.35);font-family:Inter,"Segoe UI",Arial,sans-serif}',
    '.chx-modal-c h4{margin:0 0 10px;color:#3b0d27;font-size:17px}',
    '.chx-modal-c textarea{flex:1;min-height:50vh;border:1px solid #e2d6dd;border-radius:12px;padding:12px;font:inherit;font-size:15px;line-height:1.6;resize:none}',
    '.chx-modal-c .chx-mb{display:flex;justify-content:flex-end;gap:10px;margin-top:10px}',
    '.chx-modal-c button{border-radius:12px;padding:10px 16px;font-weight:800;border:0;cursor:pointer;font-family:inherit}',
    '@media(max-width:900px){#hc_consentimientos .chx-grid{grid-template-columns:1fr}#hc_consentimientos .chx-lado{position:static;order:-1}}',
    '@media(max-width:760px){#hc_consentimientos .chx-fila,#hc_consentimientos .chx-met{grid-template-columns:1fr}#hc_consentimientos .chx-res{grid-template-columns:1fr 1fr}#hc_consentimientos .chx-b{flex:1 1 100%}#hc_consentimientos .chx-paso{padding:14px 12px}#hc_consentimientos .chx-hero h3{font-size:18px}}'
  ].join('\n');

  /* 1.24.0 · avisos premium del archivo (foto/PDF): estilo aparte, no toca el resto. */
  var CSS_ARCH = '.chx-arch{margin-top:10px;background:#fff;border:1px solid #fed7aa;border-left:5px solid #ea580c;border-radius:16px;padding:14px 16px;box-shadow:0 8px 22px rgba(59,13,39,.08)}' +
    '.chx-arch.f{border-color:#f1d5e5;border-left-color:#8b1e5a}' +
    '.chx-arch-h{display:flex;gap:12px;align-items:center}.chx-arch-i{flex:0 0 40px;height:40px;border-radius:12px;background:#fff1e6;display:flex;align-items:center;justify-content:center;font-size:20px}' +
    '.chx-arch.f .chx-arch-i{background:#fbe7f1}.chx-arch-h b{display:block;font-size:15px;color:#3b0d27}.chx-arch-h small{display:block;font-size:12.5px;font-weight:700;color:#c2410c;margin-top:2px}' +
    '.chx-arch.f .chx-arch-h small{color:#8b1e5a}.chx-arch-w{background:#faf7f9;border-radius:12px;padding:9px 12px;font-size:13px;color:#4b5563;margin:10px 0 6px}' +
    '.chx-arch ul{margin:4px 0 10px;padding-left:18px;font-size:13px;line-height:1.55;color:#1f2937}.chx-arch-b{display:flex;gap:8px;flex-wrap:wrap}' +
    '.chx-arch-b button{height:34px;padding:0 14px;border-radius:10px;border:0;font-weight:700;font-size:13px;cursor:pointer}' +
    '.chx-arch-b .p{background:linear-gradient(135deg,#8b1e5a,#b83280);color:#fff}.chx-arch-b .s{background:#fbe7f1;color:#8b1e5a}' +
    '@media(max-width:520px){.chx-arch-b button{flex:1 1 100%}}';
  function asegurarEstilos(){
    if(!document.getElementById('auro-chx-css-arch')){ var sa = document.createElement('style'); sa.id = 'auro-chx-css-arch'; sa.textContent = CSS_ARCH; document.head.appendChild(sa); }
    if(document.getElementById('auro-chx-css')) return;
    var st = document.createElement('style'); st.id = 'auro-chx-css'; st.textContent = CSS_UI + '\n' + CSS_DOC; document.head.appendChild(st);
  }
  function areaAmpliable(id, etiqueta, valor, ph){
    return '<div><label class="chx-l" for="' + id + '">' + esc(etiqueta) + '</label><div class="chx-area"><textarea id="' + id + '" class="chx-in" rows="3"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '>' + esc(valor) + '</textarea>' +
      '<button type="button" class="chx-amp" data-amp="' + id + '" data-tit="' + esc(etiqueta) + '">⛶ Ampliar editor</button></div></div>';
  }
  var APAGADOS = ['testigo', 'huella', 'representante', 'discapacidad', 'grafico', 'anestesiologo'];
  function encendido(b, k){ var m = b.mostrar || {}; return APAGADOS.indexOf(k) >= 0 ? !!m[k] : m[k] !== false; }

  function campoEsp(id, et, ph){ var b = borrador(); b.esp = b.esp || {}; return '<div><label class="chx-l" for="chxE_' + id + '">' + esc(et) + '</label><input id="chxE_' + id + '" class="chx-in" data-esp="' + id + '" value="' + esc(b.esp[id] || '') + '" placeholder="' + esc(ph || '') + '"></div>'; }
  function resumenEsp(k){
    var e = borrador().esp || {};
    if(k === 'discapacidad') return [e.d_tipo, e.d_pct ? (/^\d+$/.test(e.d_pct) ? e.d_pct + ' %' : e.d_pct) : '', e.d_asistido].filter(Boolean).join(' · ');
    if(k === 'representante') return [e.r_nombre, e.r_par].filter(Boolean).join(' · ');
    return '';
  }
  function abrirEsp(raiz, k){
    state.espAbierta = k || '';
    Array.prototype.forEach.call(raiz.querySelectorAll('[data-esp-k]'), function(t){
      var kk = t.getAttribute('data-esp-k'), f = t.querySelector('[data-para]'), ab = !!f && kk === state.espAbierta && t.classList.contains('on');
      t.classList.toggle('abierta', ab); if(f) f.style.display = ab ? 'grid' : 'none';
      var r = t.querySelector('[data-resumen]'); if(r && f){ var x = resumenEsp(kk); if(t.classList.contains('on') && x) r.textContent = x; }
    });
  }
  function tarjetaEsp(k, ic, tit, desc, campos){
    var b = borrador(), on = encendido(b, k);
    var ab = campos && on && state.espAbierta === k;
    return '<div class="chx-esp' + (on ? ' on' : '') + (ab ? ' abierta' : '') + '" data-esp-k="' + k + '"><div class="chx-esp-c"><span class="chx-esp-ic">' + ic + '</span><div' + (campos ? ' class="chx-esp-t" role="button" tabindex="0"' : '') + '><b>' + esc(tit) + (campos ? ' <span class="chx-esp-ch">⌄</span>' : '') + '</b><small data-resumen="' + k + '">' + esc(on && campos ? (resumenEsp(k) || desc) : desc) + '</small></div>' +
      '<button type="button" class="chx-sw' + (on ? '' : ' off') + '" data-sw="' + k + '" data-t="Aplica|No aplica" aria-pressed="' + on + '"><span class="chx-tog"></span><span>' + (on ? 'Aplica' : 'No aplica') + '</span></button></div>' +
      (campos ? '<div class="chx-esp-f" data-para="' + k + '" style="display:' + (ab ? 'grid' : 'none') + '">' + campos + '</div>' : '') + '</div>';
  }
  /* Si la paciente ya tuvo un consentimiento con discapacidad, se enciende solo (la ficha aún no guarda ese dato). */
  function aplicarPrevio(){
    var b = borrador(); if(b.previoRevisado) return; b.previoRevisado = true;
    var D = datos(), idp = txt(D.paciente.id); if(!idp) return;
    var l = (state.todosCons || []).filter(function(x){ return txt(x.id_paciente) === idp && txt(x.id_atencion) !== txt(D.atencion.id); })
      .sort(function(x, y){ return txt(y.creado_en || y.fecha_consentimiento).localeCompare(txt(x.creado_en || x.fecha_consentimiento)); });
    for(var i = 0; i < l.length; i++){
      var d = parse(l[i].detalle_json) || {};
      if(d.mostrar && d.mostrar.discapacidad){
        b.mostrar = b.mostrar || {}; b.mostrar.discapacidad = true; b.esp = b.esp || {};
        Object.keys(d.especiales || {}).forEach(function(k){ if(/^d_/.test(k) && !b.esp[k]) b.esp[k] = d.especiales[k]; });
        b.discAuto = fechaVisual(txt(l[i].fecha_consentimiento || l[i].creado_en).slice(0, 10)) || 'anterior';
        return;
      }
    }
  }
  var RAPIDAS = {
    d_tipo: {multi: true, otro: true, l: ['Física', 'Auditiva', 'Visual', 'Intelectual', 'Psicosocial', 'Del lenguaje', 'Múltiple']},
    d_apoyos: {multi: true, otro: true, l: ['Acompañante', 'Ayuda al moverse', 'Intérprete de señas', 'Explicación escrita', 'Lectura en voz alta', 'Letra grande', 'Lenguaje sencillo', 'Más tiempo', 'Dibujos']},
    d_asistido: {multi: false, otro: false, l: ['Ella sola', 'Con apoyo']},
    d_pct: {multi: false, otro: true, l: ['30 %', '40 %', '50 %', '65 %', '75 %', '85 %', 'Sin carné']},
    r_par: {multi: false, otro: true, l: ['Madre', 'Padre', 'Esposo/a', 'Hijo/a', 'Hermano/a', 'Curador/a', 'Tutor/a']}
  };
  var SUGERIDOS = {'Física': ['Acompañante', 'Ayuda al moverse'], 'Auditiva': ['Intérprete de señas', 'Explicación escrita'], 'Visual': ['Lectura en voz alta', 'Letra grande'],
    'Intelectual': ['Lenguaje sencillo', 'Más tiempo', 'Dibujos'], 'Psicosocial': ['Lenguaje sencillo', 'Más tiempo'], 'Del lenguaje': ['Explicación escrita', 'Dibujos', 'Más tiempo']};
  var AYUDA = {'Acompañante': 'Una persona de su confianza estuvo presente', 'Ayuda al moverse': 'Se le ayudó a llegar, sentarse o subir a la camilla', 'Intérprete de señas': 'Se explicó con intérprete de lengua de señas', 'Explicación escrita': 'Se le dio la explicación escrita para leer', 'Lectura en voz alta': 'Se le leyó el documento completo', 'Letra grande': 'Documento impreso con letra grande', 'Lenguaje sencillo': 'Se explicó con palabras simples, sin términos médicos', 'Más tiempo': 'Explicación más larga y pausada', 'Dibujos': 'Se usaron dibujos o pictogramas para explicar'};
  function sugeridos(){ var t = valoresEsp('d_tipo'), l = []; t.forEach(function(x){ (SUGERIDOS[x] || []).forEach(function(y){ if(l.indexOf(y) < 0) l.push(y); }); }); return l; }
  function valoresEsp(id){ var b = borrador(); return txt((b.esp || {})[id]).split(/\s*;\s*/).filter(Boolean); }
  function rapidas(id, etiqueta, ayuda){
    var c = RAPIDAS[id], sel = valoresEsp(id), sug = id === 'd_apoyos' ? sugeridos() : [];
    var lista = c.l.slice(); sel.forEach(function(v){ if(lista.indexOf(v) < 0) lista.push(v); });
    if(sug.length) lista = sug.filter(function(v){ return lista.indexOf(v) >= 0; }).concat(lista.filter(function(v){ return sug.indexOf(v) < 0; }));
    return '<div class="chx-qwrap' + (id !== 'd_asistido' && c.l.length <= 2 && c.l.every(function(x){ return x.length < 12; }) ? ' chx-qmini' : '') + '" data-qn="' + id + '"><label class="chx-l">' + esc(etiqueta) + (c.multi ? ' <small>· puede marcar varios</small>' : '') + '</label>' + (ayuda ? '<div class="chx-qay">' + esc(ayuda) + '</div>' : '') + '<div class="chx-qp" data-qp="' + id + '" data-multi="' + (c.multi ? 1 : 0) + '">' +
      lista.map(function(v){ var on = sel.indexOf(v) >= 0, sg = sug.indexOf(v) >= 0; return '<button type="button" class="chx-q' + (on ? ' on' : '') + (sg ? ' sug' : '') + '" data-v="' + esc(v) + '"' + (AYUDA[v] ? ' title="' + esc(AYUDA[v]) + '"' : '') + '><i>' + (on ? '✓' : '') + '</i>' + esc(v) + '</button>'; }).join('') +
      (c.otro ? '<button type="button" class="chx-q chx-q-mas" data-otro="1">+ Otro</button>' : '') + '</div>' +
      (c.otro ? '<div class="chx-qo" data-qo="' + id + '"><input class="chx-in" placeholder="Escriba y presione Agregar" maxlength="80"><button type="button" class="chx-qo-b">Agregar</button></div>' : '') + '</div>';
  }
  function campoNum(id, et, ph, suf, max){ var b = borrador(); b.esp = b.esp || {};
    return '<div><label class="chx-l" for="chxE_' + id + '">' + esc(et) + '</label><div class="chx-suf"><input id="chxE_' + id + '" class="chx-in" data-esp="' + id + '" data-num="1" inputmode="numeric" maxlength="' + (max || 10) + '" value="' + esc(b.esp[id] || '') + '" placeholder="' + esc(ph || '') + '">' + (suf ? '<span>' + suf + '</span>' : '') + '</div><div class="chx-err" data-err="' + id + '"></div></div>'; }
  function seccionEspecial(){
    var b = borrador(), D = datos(), n = ['discapacidad', 'representante', 'huella'].filter(function(k){ return encendido(b, k); }).length;
    var auto = b.discAuto ? 'Activado solo: su consentimiento del ' + b.discAuto + ' lo indicaba. Revise los datos.' : 'Acuerdo 00006-2026: apoyos y ajustes';
    var ficha = D.paciente.contacto ? '<button type="button" class="chx-ficha" id="chxUsarFicha">↧ Usar contacto de la ficha <small>' + esc(D.paciente.contacto) + (D.paciente.telContacto ? ' · ' + esc(D.paciente.telContacto) : '') + '</small></button>' : '<div class="chx-nota" style="margin:0">La ficha no tiene contacto de emergencia.</div>';
    return '<details class="chx-paso chx-espd"' + (n ? ' open' : '') + '><summary><span class="chx-num">★</span><span class="chx-esp-s"><b>¿Caso especial?</b><small>Discapacidad · Representante · No sabe firmar</small></span>' +
      '<span class="chx-esp-n' + (n ? ' on' : '') + '">' + (n ? n + ' activo' + (n > 1 ? 's' : '') : 'Ninguno') + '</span><span class="chx-esp-fl">⌄</span></summary><div class="chx-esps">' +
      tarjetaEsp('discapacidad', '♿', 'Paciente con discapacidad', auto, rapidas('d_tipo', 'Tipo o presunción') + rapidas('d_apoyos', 'Apoyos y ajustes utilizados', 'Lo que se hizo para que entienda · ● sugerido') + rapidas('d_pct', 'Porcentaje (carné)') + rapidas('d_asistido', '¿Quién decide?', '') + '<div class="chx-full chx-dper"' + (/apoyo/i.test((borrador().esp || {}).d_asistido || '') ? '' : ' style="display:none"') + '>' + campoEsp('d_persona', 'Persona de apoyo (nombre y C.I.)', 'Quien le ayuda a entender') + '</div>') +
      tarjetaEsp('representante', '👤', 'Firma un representante', 'Cuando la paciente no puede decidir', ficha + '<div class="chx-full">' + campoEsp('r_nombre', 'Nombre del representante', 'Nombres y apellidos') + '</div>' + campoNum('r_ci', 'C.I.', '10 dígitos', '', 10) + campoNum('r_tel', 'Teléfono', 'Ej.: 0991234567', '', 10) + rapidas('r_par', 'Parentesco')) +
      tarjetaEsp('huella', '☝', 'No sabe firmar', 'Agrega el cuadro de huella digital', '') +
    '</div></details>';
  }
  function ordenarApoyos(raiz){
    var g = raiz.querySelector('[data-qp="d_apoyos"]'); if(!g) return;
    var sug = sugeridos(), mas = g.querySelector('[data-otro]');
    var bts = Array.prototype.slice.call(g.querySelectorAll('.chx-q[data-v]'));
    bts.sort(function(a, b){ var ia = sug.indexOf(a.getAttribute('data-v')), ib = sug.indexOf(b.getAttribute('data-v')); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
    bts.forEach(function(x){ x.classList.toggle('sug', sug.indexOf(x.getAttribute('data-v')) >= 0); g.insertBefore(x, mas); });
  }
  function enlazarRapidas(raiz){
    Array.prototype.forEach.call(raiz.querySelectorAll('.chx-esp-t'), function(t){
      var k = t.closest('[data-esp-k]').getAttribute('data-esp-k');
      var fn = function(){ var c = t.closest('[data-esp-k]'); if(!c.classList.contains('on')) return; abrirEsp(raiz, state.espAbierta === k ? '' : k); };
      t.onclick = fn; t.onkeydown = function(e){ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); fn(); } };
    });
    var b = function(){ var x = borrador(); x.esp = x.esp || {}; return x; };
    Array.prototype.forEach.call(raiz.querySelectorAll('[data-qp]'), function(g){
      var id = g.getAttribute('data-qp'), multi = g.getAttribute('data-multi') === '1';
      var caja = raiz.querySelector('[data-qo="' + id + '"]');
      var pintar = function(){ var sel = valoresEsp(id); Array.prototype.forEach.call(g.querySelectorAll('.chx-q[data-v]'), function(c){ var on = sel.indexOf(c.getAttribute('data-v')) >= 0; c.classList.toggle('on', on); c.firstChild.textContent = on ? '✓' : ''; }); };
      var poner = function(v, forzar){
        var sel = valoresEsp(id), k = sel.indexOf(v);
        if(multi){ if(k >= 0 && !forzar) sel.splice(k, 1); else if(k < 0) sel.push(v); }
        else sel = (k >= 0 && !forzar) ? [] : [v];
        b().esp[id] = sel.join('; '); pintar(); g.dispatchEvent(new Event('chx-cambio', {bubbles: true}));
        if(id === 'd_tipo') ordenarApoyos(raiz);
        if(id === 'd_asistido'){ var dp = raiz.querySelector('.chx-dper'); if(dp) dp.style.display = /apoyo/i.test(b().esp[id]) ? '' : 'none'; }
        var rs = raiz.querySelector('[data-resumen="' + (/^r_/.test(id) ? 'representante' : 'discapacidad') + '"]'); if(rs){ var x = resumenEsp(/^r_/.test(id) ? 'representante' : 'discapacidad'); if(x) rs.textContent = x; }
      };
      g.addEventListener('click', function(e){
        var c = e.target.closest('.chx-q'); if(!c) return;
        if(c.getAttribute('data-otro')){ if(caja){ caja.classList.toggle('on'); if(caja.classList.contains('on')) caja.querySelector('input').focus(); } return; }
        poner(c.getAttribute('data-v'));
      });
      if(caja){
        var agregar = function(){
          var inp = caja.querySelector('input'), v = txt(inp.value).replace(/;/g, ','); if(!v) return;
          if(!g.querySelector('.chx-q[data-v="' + v.replace(/"/g, '') + '"]')){
            var nb = document.createElement('button'); nb.type = 'button'; nb.className = 'chx-q'; nb.setAttribute('data-v', v); nb.innerHTML = '<i></i>' + esc(v);
            g.insertBefore(nb, g.querySelector('[data-otro]'));
          }
          poner(v, true); inp.value = ''; caja.classList.remove('on');
        };
        caja.querySelector('.chx-qo-b').onclick = agregar;
        caja.querySelector('input').addEventListener('keydown', function(e){ if(e.key === 'Enter'){ e.preventDefault(); agregar(); } });
      }
    });
    Array.prototype.forEach.call(raiz.querySelectorAll('input[data-num]'), function(inp){
      inp.addEventListener('input', function(){
        var lim = Number(inp.getAttribute('maxlength')) || 10, v = inp.value.replace(/\D+/g, '').slice(0, lim);
        if(v !== inp.value) inp.value = v;
        var id = inp.getAttribute('data-esp'), er = raiz.querySelector('[data-err="' + id + '"]');
        if(er){ er.textContent = (id === 'r_ci' && v && v.length !== 10) ? 'La cédula tiene 10 dígitos (' + v.length + ' escritos).' : (id === 'r_tel' && v && v.length < 9 ? 'Teléfono incompleto.' : (id === 'd_pct' && Number(v) > 100 ? 'Máximo 100 %.' : '')); }
      });
    });
    Array.prototype.forEach.call(raiz.querySelectorAll('#chxE_r_nombre'), function(x){ x.addEventListener('input', function(){ borrador().esp = borrador().esp || {}; borrador().esp.r_nombre = x.value; var rs = raiz.querySelector('[data-resumen="representante"]'); if(rs) rs.textContent = resumenEsp('representante') || 'Cuando la paciente no puede decidir'; }); });
    var fb = raiz.querySelector('#chxUsarFicha');
    if(fb) fb.onclick = function(){
      var P = datos().paciente, n = raiz.querySelector('#chxE_r_nombre'), t = raiz.querySelector('#chxE_r_tel');
      if(n && P.contacto) n.value = P.contacto;
      if(t && P.telContacto) t.value = P.telContacto.replace(/\D+/g, '').slice(0, 10);
      [n, t].forEach(function(x){ if(x) x.dispatchEvent(new Event('input', {bubbles: true})); });
      aviso('✓ Contacto de la ficha copiado. Falta la C.I. y el parentesco.', 'ok');
    };
  }
  function interruptor(clave, si, no){
    var b = borrador(), on = encendido(b, clave);
    return '<button type="button" class="chx-sw' + (on ? '' : ' off') + '" data-sw="' + clave + '" aria-pressed="' + on + '"><span class="chx-tog"></span><span>' + (on ? (si || 'Sale en la hoja') : (no || 'No sale')) + '</span></button>';
  }
  function chips(grupo, opciones, actual){
    return '<div class="chx-chips" data-grupo="' + grupo + '">' + opciones.map(function(o){ return '<button type="button" class="chx-chip' + (o === actual ? ' on' : '') + '" data-v="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '</div>';
  }
  function estadoEtiqueta(x){
    var e = norm(x.estado);
    if(/revoc/.test(e)) return '<span class="chx-est e-rev">Revocado</span>';
    if(/neg/.test(e)) return '<span class="chx-est e-neg">Negado</span>';
    if(/pend/.test(e) || (!txt(x.aceptado) && !/firm|acept/.test(e))) return '<span class="chx-est e-pend">Pendiente de firma</span>';
    return '<span class="chx-est e-ok">Aceptado</span>';
  }
  function pintarLista(){
    var caja = document.getElementById('chxLista'); if(!caja) return;
    if(state.registros === null){ caja.innerHTML = '<div class="chx-vacio">No se pudo leer la lista. Revise su conexión.</div>'; return; }
    if(!state.registros.length){ caja.innerHTML = '<div class="chx-vacio">Todavía no hay consentimientos guardados en esta consulta.</div>'; return; }
    caja.innerHTML = state.registros.map(function(x){
      var d = parse(x.detalle_json);
      var metodo = txt(d.metodo_firma) === 'dedo' ? 'firma con el dedo' : (txt(x.documento_pdf_url) ? 'papel + foto' : '');
      var fecha = fechaVisual(txt(x.fecha_consentimiento || x.creado_en).slice(0, 10)) + (txt(x.creado_en).length > 15 ? ' ' + txt(x.creado_en).slice(11, 16) : '');
      var enlaces = (txt(x.documento_pdf_url) ? '<a class="chx-a" target="_blank" rel="noopener" href="' + esc(x.documento_pdf_url) + '">Ver foto</a>' : '') +
        (txt(x.firma_paciente_url) ? '<a class="chx-a" target="_blank" rel="noopener" href="' + esc(x.firma_paciente_url) + '">Ver firma</a>' : '');
      return '<div class="chx-item"><div><b>' + esc(x.tipo_consentimiento || x.nombre_documento || 'Consentimiento') + '</b> <small>· ' + esc(fecha) + (metodo ? ' · ' + esc(metodo) : '') + '</small></div>' +
        '<div style="display:flex;gap:10px;align-items:center">' + enlaces + estadoEtiqueta(x) + '</div></div>';
    }).join('');
    var pill = document.getElementById('chxPillGuardados');
    if(pill) pill.textContent = state.registros.length + (state.registros.length === 1 ? ' guardado' : ' guardados') + ' en esta consulta';
  }

  function montar(){
    var panel = document.getElementById(PANEL); if(!panel) return null;
    var m = document.getElementById('auroConsHistMount');
    if(!m){ m = document.createElement('div'); m.id = 'auroConsHistMount'; panel.appendChild(m); }
    return m;
  }

  function leerFormulario(){
    if(!document.getElementById('chxPlantilla')) return;
    var b = borrador();
    var v = function(id){ var e = document.getElementById(id); return e ? e.value : ''; };
    b.procedimiento = v('chxProc'); b.duracion = v('chxDuracion');
    b.riesgos_propios = v('chxRiesgosPropios'); b.indicaciones = v('chxIndicaciones'); b.recomendacion = v('chxRec');
    b.testigo = v('chxTestigo'); b.motivo = v('chxMotivo'); b.dxOtro = v('chxDxOtro');
    CAMPOS.forEach(function(c){ var e = document.getElementById('chxC_' + c.k); if(e) b[c.k] = e.value; });
    b.esp = b.esp || {}; Array.prototype.forEach.call(document.querySelectorAll('[data-esp]'), function(e){ b.esp[e.getAttribute('data-esp')] = e.value; });
  }

  async function render(){
    var m = montar(); if(!m) return;
    asegurarEstilos();
    var token = ++state.token;
    var a = activa();
    if(!a){
      state.idAtencion = '';
      m.innerHTML = '<div class="chx-card">' + avisoPremium('vino', '▶', 'Inicie una atención para emitir consentimientos', 'Elija la paciente en Historia clínica y pulse «Iniciar» en el historial de atenciones.', 'Ir a iniciar atención', 'chxIrIniciar') + '</div>';
      var bI = document.getElementById('chxIrIniciar'); if(bI) bI.onclick = irIniciarAtencion;
      return;
    }
    var cambio = state.idAtencion !== txt(a.id_atencion);
    state.idAtencion = txt(a.id_atencion);
    if(cambio){ state.resultado = ''; state.archivo = null; state.prep = null; state.hayTrazo = false; state.ultimoDoc = null; }
    var p = paciente(a);
    if(p.edad !== null && p.edad < 18){
      m.innerHTML = '<div class="chx-card">' + avisoPremium('nar', '👶', 'Paciente menor de edad · ' + edadAM(p.nacimiento, p.edad), 'Estos consentimientos son para personas adultas. Los del niño están en Pediatría y los firma el representante.', 'Ir a Pediatría', 'chxIrPediatria') + '</div>';
      var bP = document.getElementById('chxIrPediatria'); if(bP) bP.onclick = function(){ try{ var t = document.querySelector('.menu-attention button[onclick*="hc_pediatria"]'); if(typeof window.navegarAtencionActiva === 'function') window.navegarAtencionActiva('hc_pediatria', t || null); }catch(_e){} };
      return;
    }
    if(cambio || !document.getElementById('chxPlantilla')){
      m.innerHTML = '<div class="chx-card"><b>Consentimiento informado</b><div class="chx-vacio">Cargando datos de la consulta…</div></div>';
    }
    var listo = await cargarAuxiliares(state.idAtencion, token);
    if(!listo || token !== state.token) return;
    pintarFormulario();
  }

  var DURS = ['15 minutos', '20–30 minutos', '45 minutos', '1 hora', '2 horas'];
  function notaServicio(srv){
    if(!txt(srv)) return '';
    var hay = plantillas().some(function(p){ return p.id !== 'general' && [].concat(p.servicios || p.servicio || []).some(function(x){ return norm(x) === norm(srv); }); });
    return hay ? '' : 'Aún no hay plantillas de <b>' + esc(srv) + '</b>. Use la <b>General</b> hasta cargar las de la Dra.';
  }
  function serviciosDe(m){
    var l = [];
    txt(m.especialidad).split(/\s+y\s+|\s*[,/·]\s*/).forEach(function(x){ x = txt(x); if(x && l.indexOf(x) < 0) l.push(x); });
    ['Ginecología', 'Obstetricia', 'Estética'].forEach(function(x){ if(!l.some(function(y){ return norm(y) === norm(x); })) l.push(x); });
    return l.slice(0, 5);
  }

  function pintarFormulario(){
    try{ aplicarPrevio(); }catch(_e){}
    var m = montar(); if(!m) return;
    var D = datos(), b = D.b, pl = D.plantilla;
    var servicios = serviciosDe(D.medico);
    if(!txt(b.servicio)) b.servicio = servicios[0] || '';
    var durOps = DURS.slice(); if(txt(pl.duracion) && durOps.indexOf(txt(pl.duracion)) < 0) durOps.unshift(txt(pl.duracion));
    var srvN = norm(b.servicio || '');
    var propiaSrv = function(x){ return [].concat(x.servicios || x.servicio || []).some(function(y){ return norm(y) === srvN; }); };
    var verTodas = !!state.verTodasPlantillas || !srvN;
    var visibles = plantillas().filter(function(x){ return verTodas || x.id === 'general' || x.id === pl.id || propiaSrv(x); });
    var ocultas = plantillas().length - visibles.length;
    var tarjetas = visibles.map(function(x){
      var sub = [x.tipo || '', x.cie10 ? 'CIE-10 por defecto ' + cie10Visual(x.cie10) : (x.id === 'general' ? 'Para cualquier procedimiento' : '')].filter(Boolean).join(' · ');
      return '<button type="button" class="chx-pc' + (x.id === pl.id ? ' on' : '') + '" data-pl="' + esc(x.id) + '"><span class="chx-ic">' + (x.id === 'general' ? '📝' : (/terap/i.test(x.tipo) ? '✳️' : '🩺')) + '</span><b>' + esc(x.nombre) + '</b><span>' + esc(sub) + '</span></button>';
    }).join('');
    var dxHtml = D.dx.length ? D.dx.map(function(x, i){
      var on = !(b.dxOff && b.dxOff[i]);
      return '<button type="button" class="chx-dx' + (on ? ' on' : '') + '" data-dx="' + i + '"><span class="chx-ck">' + (on ? '✓' : '') + '</span><span class="chx-cod">' + esc(x.codigo || '—') + '</span><span>' + esc(x.descripcion) + '</span>' + (x.tipo ? '<span class="chx-tg">' + esc(x.tipo) + '</span>' : '') + '</button>';
    }).join('') : '<div class="chx-vacio" style="padding-top:0">Esta consulta todavía no tiene diagnóstico registrado.</div>';
    var defecto = txt(pl.cie10) ? 'Si no marca ninguno, sale el de la plantilla: <b>' + esc(cie10Visual(pl.cie10)) + (pl.cie10_desc ? ' · ' + esc(pl.cie10_desc) : '') + '</b>.' : 'Esta plantilla no tiene diagnóstico por defecto: marque uno o escriba uno presuntivo.';
    var editar = CAMPOS.filter(function(c){ return c.k !== 'riesgos_propios'; }).map(function(c){ return areaAmpliable('chxC_' + c.k, c.t, b[c.k]); }).join('');
    var ctx = [D.paciente.nombre, D.paciente.documento ? 'C.I. ' + D.paciente.documento : '', D.atencion.numero ? 'Consulta #' + D.atencion.numero : '', D.medico.nombre].filter(Boolean).join(' · ');
    m.innerHTML =
      '<div class="chx-hero"><div><h3>Consentimiento informado</h3><div class="chx-ctx">' + esc(ctx) + '</div></div>' +
        '<div class="chx-pills"><span class="chx-pill">Formulario 024 · AM 5316</span><span class="chx-pill" id="chxPillGuardados">—</span></div></div>' +
      '<div class="chx-grid"><div>' +
        '<input type="hidden" id="chxPlantilla" value="' + esc(pl.id) + '">' +
        '<section class="chx-paso"><div class="chx-ph"><span class="chx-num ok">1</span><h4>Plantilla</h4><small>' + plantillas().length + ' disponibles</small></div>' +
          '<div class="chx-plant">' + tarjetas + '</div>' + (ocultas > 0 ? '<button type="button" class="chx-link chx-vertodas" id="chxVerTodas">Ver las ' + plantillas().length + ' plantillas (' + ocultas + ' de otros servicios)</button>' : (state.verTodasPlantillas && srvN ? '<button type="button" class="chx-link chx-vertodas" id="chxVerTodas">Mostrar solo las de ' + esc(b.servicio) + '</button>' : '')) +
          '<div class="chx-fila"><div><label class="chx-l">Servicio</label>' + chips('servicio', servicios, b.servicio) + '</div>' +
          '<div><label class="chx-l">Tipo de atención</label>' + chips('tipo_atencion', ['Ambulatoria', 'Internación'], b.tipo_atencion || 'Ambulatoria') + '</div></div><div class="chx-srvnota" id="chxSrvNota">' + notaServicio(b.servicio) + '</div></section>' +
        '<section class="chx-paso"><div class="chx-ph"><span class="chx-num">2</span><h4>Diagnóstico (CIE-10)</h4><small>Marque los que salen en la hoja</small></div>' +
          dxHtml + '<div class="chx-nota">' + defecto + '</div>' +
          '<div style="margin-top:10px"><label class="chx-l" for="chxDxOtro">Otro diagnóstico o presuntivo (opcional)</label><input id="chxDxOtro" class="chx-in" value="' + esc(b.dxOtro) + '" placeholder="Ej.: N89.8 · Leucorrea"></div></section>' +
        '<section class="chx-paso"><div class="chx-ph"><span class="chx-num">3</span><h4>Procedimiento</h4></div>' +
          '<div><label class="chx-l" for="chxProc">Procedimiento recomendado</label><input id="chxProc" class="chx-in" value="' + esc(b.procedimiento) + '" placeholder="Ej.: Láser CO₂ vaginal"></div>' +
          '<div class="chx-fila"><div><label class="chx-l">Tipo</label>' + chips('tipo', ['Diagnóstico', 'Terapéutico', 'Ambos'], b.tipo) + interruptor('tipo') + '</div>' +
          '<div><label class="chx-l" for="chxDurSel">Duración estimada</label><div class="chx-sel"><select id="chxDurSel" class="chx-in">' + (txt(b.duracion) ? [] : ['']).concat(durOps, ['Otro…']).map(function(x){ if(x === '') return '<option value="" selected>Elegir duración…</option>'; var c = x === 'Otro…' ? (durOps.indexOf(txt(b.duracion)) < 0 && txt(b.duracion)) : txt(b.duracion) === x; return '<option' + (c ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div><input id="chxDuracion" class="chx-in chx-durotro" value="' + esc(b.duracion) + '" placeholder="Escriba la duración"' + (durOps.indexOf(txt(b.duracion)) >= 0 || !txt(b.duracion) ? ' style="display:none"' : '') + '>' + interruptor('duracion') + '</div></div>' +
          '<div class="chx-fila"><div><label class="chx-l" for="chxRec">Recomendaciones N.° (copia entregada)</label><input id="chxRec" class="chx-in" value="' + esc(txt(b.recomendacion) || D.recomendacion) + '" placeholder="Si se entregó copia">' + interruptor('recomendacion') + '</div>' +
          '<div><label class="chx-l" for="chxTestigo">Testigo (si firma)</label><input id="chxTestigo" class="chx-in" value="' + esc(b.testigo) + '" placeholder="Nombre y C.I.">' + interruptor('testigo', 'Nombre impreso en la hoja', 'Línea en blanco') + '</div></div>' +
          '<div class="chx-fila"><div><label class="chx-l">Anestesiólogo (solo sedación o anestesia general)</label>' + interruptor('anestesiologo', 'Firma en la hoja', 'No aplica') + '</div></div></section>' +
        seccionEspecial() +
        '<section class="chx-paso"><div class="chx-ph"><span class="chx-num">4</span><h4>Textos para esta paciente</h4></div>' +
          '<div class="chx-fila" style="margin-top:0">' + areaAmpliable('chxRiesgosPropios', 'Riesgos propios de la paciente', b.riesgos_propios, 'Ej.: alergia al látex, anticoagulantes') +
          areaAmpliable('chxIndicaciones', 'Manejo posterior · indicaciones', b.indicaciones, 'Ej.: no relaciones por 7 días, no alcohol, control el…') + '</div>' +
          '<div class="chx-acord"><span>📄 Texto de la plantilla: en qué consiste, beneficios, riesgos, alternativas, consecuencias</span><button type="button" class="chx-link" id="chxEdit">✎ Ver y editar</button></div>' +
          '<div id="chxEditar" class="chx-editar"><div class="chx-fila">' + editar + '</div></div></section>' +
        '<section class="chx-paso"><div class="chx-ph"><span class="chx-num">5</span><h4>Imprimir para firmar</h4><small id="chxHojasTxt">La última hoja es la de firmas</small></div>' +
          '<div class="chx-btns"><button type="button" class="chx-b s" id="chxVer">👁 Vista previa</button><button type="button" class="chx-b p" id="chxImprimir">🖨 Imprimir para firmar</button></div>' +
          '<div id="chxPrev" class="chx-prev"></div></section>' +
        '<section class="chx-paso"><div class="chx-ph"><span class="chx-num">6</span><h4>Firmado y guardado</h4></div>' +
          '<label class="chx-l">Resultado</label>' +
          '<div class="chx-res"><button type="button" class="chx-op" data-r="A">✅ Aceptó<small>Declaratoria</small></button><button type="button" class="chx-op" data-r="B">✋ Negó<small>Negativa</small></button><button type="button" class="chx-op" data-r="C">↩ Revocó<small>Revocatoria</small></button><button type="button" class="chx-op" data-r="P">⏳ Pendiente<small>Aún sin firmar</small></button></div>' +
          '<div id="chxMotivoCaja" style="display:none;margin-top:10px"><label class="chx-l" for="chxMotivo">Motivo (opcional)</label><input id="chxMotivo" class="chx-in" value="' + esc(b.motivo) + '"></div>' +
          '<div id="chxEvidencia"><div class="chx-met"><button type="button" class="chx-m" data-met="papel"><span class="chx-ic">📷</span><div><b>En papel</b><span>Foto o escaneo de las hojas firmadas</span></div></button>' +
            '<button type="button" class="chx-m" data-met="dedo"><span class="chx-ic">✍️</span><div><b>Con el dedo</b><span>Firma de la paciente en la pantalla</span></div></button></div>' +
            '<div id="chxPapel"><label class="chx-drop" id="chxDrop"><input id="chxArchivo" type="file" accept="image/*,application/pdf"><span id="chxArchivoInfo">📷 Tomar foto o elegir archivo (JPG, PNG o PDF)</span></label><div id="chxArchAviso"></div></div>' +
            '<div id="chxDedo" style="display:none"><canvas id="chxLienzo" class="chx-lienzo"></canvas><div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px"><small style="color:#6b7280">Firme dentro del recuadro.</small><button type="button" class="chx-link" id="chxBorrar">Borrar firma</button></div></div></div>' +
          '<div class="chx-btns" style="margin-top:12px"><button type="button" class="chx-b p" id="chxGuardar">💾 Guardar en la historia</button></div>' +
          '<h4 style="margin:18px 0 4px;font-size:14px;color:#3b0d27;font-weight:800">Guardados en esta consulta</h4><div id="chxLista" class="chx-lista"></div></section>' +
      '</div>' +
      '<aside class="chx-lado"><div class="chx-mini"><h4>Así va la hoja</h4><div class="chx-hojas" id="chxMiniHojas"></div><div class="chx-chk" id="chxChecklist"></div></div></aside>' +
      '</div>';
    conectar();
    pintarLista();
    marcarResultado();
    marcarMetodo();
    actualizarLado();
    setTimeout(function(){ try{ if(!state.ultimoDoc){ state.ultimoDoc = {hojas: paginar(datos()).hojas}; actualizarLado(); } }catch(_e){} }, 60);
  }

  function actualizarLado(){
    var mh = document.getElementById('chxMiniHojas'), ck = document.getElementById('chxChecklist');
    if(!mh || !ck) return;
    var D = datos(), N = state.ultimoDoc && state.ultimoDoc.hojas || 0;
    var hojas = '';
    if(N){
      for(var i = 1; i <= N; i++){
        var ult = i === N;
        hojas += '<div class="chx-hj">' + (ult ? '<i class="f"></i><i class="f"></i><i class="f"></i>' : '<i class="c"></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>') + '<em>' + i + (ult ? ' · Firmas' : (i === 1 ? ' · Datos' : ' · Texto')) + '</em></div>';
      }
    }else hojas = '<div class="chx-vacio" style="padding:0">Calculando hojas…</div>';
    mh.innerHTML = hojas;
    var t = document.getElementById('chxHojasTxt'); if(t && N) t.textContent = N + (N === 1 ? ' hoja' : ' hojas') + ' · la última es la de firmas';
    var item = function(ok, texto){ return '<div><span class="' + (ok ? 'y' : 'n') + '">' + (ok ? '✓' : '!') + '</span><span>' + texto + '</span></div>'; };
    var dxTxt = D.dxSel.length ? (D.dxSel[0].porDefecto ? 'Diagnóstico de la plantilla (' + esc(D.dxSel[0].codigo) + ')' : 'Diagnóstico ' + esc(D.dxSel.map(function(x){ return x.codigo; }).filter(Boolean).join(', ') || 'escrito')) : 'Falta el diagnóstico';
    var r = state.resultado;
    var evid = r === 'A' || r === 'B' || r === 'C' ? (state.metodo === 'papel' ? !!state.archivo : !!state.hayTrazo) : true;
    ck.innerHTML = item(!!(D.paciente.nombre && D.medico.nombre), 'Paciente y médico') +
      item(!!D.dxSel.length, dxTxt) +
      item(!!txt(D.b.procedimiento || D.plantilla.procedimiento), 'Procedimiento' + (txt(D.b.procedimiento) ? '' : ' (escríbalo)')) +
      item(!!r, r ? ({A: 'Resultado: aceptó', B: 'Resultado: negó', C: 'Resultado: revocó', P: 'Se guarda como pendiente'})[r] : 'Falta marcar el resultado') +
      item(evid, evid ? (r && r !== 'P' ? (state.metodo === 'papel' ? 'Foto lista' : 'Firma lista') : 'Firma: se pide al marcar el resultado') : (state.metodo === 'papel' ? 'Falta la foto firmada' : 'Falta la firma con el dedo'));
  }

  function marcarResultado(){
    Array.prototype.forEach.call(document.querySelectorAll('#hc_consentimientos .chx-op'), function(o){ var on = o.getAttribute('data-r') === state.resultado; o.classList.toggle('on', on); o.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    var mc = document.getElementById('chxMotivoCaja'); if(mc) mc.style.display = (state.resultado === 'B' || state.resultado === 'C') ? '' : 'none';
    var ev = document.getElementById('chxEvidencia'); if(ev) ev.style.display = state.resultado === 'P' ? 'none' : '';
    actualizarLado();
  }
  function marcarMetodo(){
    Array.prototype.forEach.call(document.querySelectorAll('#hc_consentimientos .chx-m'), function(o){ var on = o.getAttribute('data-met') === state.metodo; o.classList.toggle('on', on); o.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    var pa = document.getElementById('chxPapel'), de = document.getElementById('chxDedo');
    if(pa) pa.style.display = state.metodo === 'papel' ? '' : 'none';
    if(de) de.style.display = state.metodo === 'dedo' ? '' : 'none';
    if(state.metodo === 'dedo') setTimeout(ajustarLienzo, 40);
    actualizarLado();
  }

  var lienzo = null;
  function prepararLienzo(){
    lienzo = document.getElementById('chxLienzo'); if(!lienzo) return;
    var dib = false;
    var punto = function(e){ var r = lienzo.getBoundingClientRect(); return {x: e.clientX - r.left, y: e.clientY - r.top}; };
    lienzo.addEventListener('pointerdown', function(e){ dib = true; state.hayTrazo = true; var p = punto(e), c = lienzo.getContext('2d'); c.beginPath(); c.moveTo(p.x, p.y); try{ lienzo.setPointerCapture(e.pointerId); }catch(_e){} e.preventDefault(); });
    lienzo.addEventListener('pointermove', function(e){ if(!dib) return; var p = punto(e), c = lienzo.getContext('2d'); c.lineTo(p.x, p.y); c.stroke(); e.preventDefault(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function(ev){ lienzo.addEventListener(ev, function(){ if(dib){ dib = false; actualizarLado(); } }); });
  }
  function ajustarLienzo(){
    if(!lienzo || !lienzo.offsetWidth) return;
    var s = window.devicePixelRatio || 1;
    lienzo.width = lienzo.offsetWidth * s; lienzo.height = lienzo.offsetHeight * s;
    var c = lienzo.getContext('2d'); c.setTransform(s, 0, 0, s, 0, 0);
    c.lineWidth = 2.2; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#0f172a';
    state.hayTrazo = false;
  }

  /* «⛶ Ampliar editor»: misma idea que el certificado (escribir cómodo en grande). */
  function ampliar(id, titulo){
    var orig = document.getElementById(id); if(!orig) return;
    var fondo = document.createElement('div'); fondo.className = 'chx-modal';
    fondo.innerHTML = '<div class="chx-modal-c" role="dialog" aria-modal="true"><h4>' + esc(titulo) + '</h4><textarea></textarea><div class="chx-mb"><button type="button" data-x="0" style="background:#f3f4f6;color:#374151">Cancelar</button><button type="button" data-x="1" style="background:#8b1e5a;color:#fff">Listo</button></div></div>';
    document.body.appendChild(fondo);
    var ta = fondo.querySelector('textarea'); ta.value = orig.value; ta.focus();
    var cerrar = function(guardar){
      if(guardar){ orig.value = ta.value; orig.dispatchEvent(new Event('input', {bubbles: true})); }
      fondo.remove(); document.removeEventListener('keydown', tecla);
    };
    var tecla = function(e){ if(e.key === 'Escape') cerrar(false); };
    document.addEventListener('keydown', tecla);
    fondo.addEventListener('click', function(e){ if(e.target === fondo) cerrar(false); var x = e.target.getAttribute && e.target.getAttribute('data-x'); if(x !== null && x !== undefined) cerrar(x === '1'); });
  }

  function conectar(){
    var $ = function(id){ return document.getElementById(id); };
    var raiz = document.getElementById('auroConsHistMount');
    var alCambiar = function(){ leerFormulario(); actualizarLado(); state.ultimoDoc = state.ultimoDoc && {hojas: state.ultimoDoc.hojas}; if($('chxPrev') && $('chxPrev').style.display === 'flex'){ clearTimeout(state.__tPrev); state.__tPrev = setTimeout(vistaPrevia, 600); } };
    Array.prototype.forEach.call(raiz.querySelectorAll('[data-pl]'), function(bt){
      bt.onclick = function(){
        var id = bt.getAttribute('data-pl'); if(id === borrador().plantilla) return;
        leerFormulario();
        var viejo = borrador(), nb = nuevoBorrador(plantillaPorId(id));
        ['riesgos_propios', 'recomendacion', 'testigo', 'servicio', 'tipo_atencion', 'dxOff', 'dxOtro', 'mostrar'].forEach(function(k){ if(k === 'riesgos_propios' ? txt(viejo[k]) : viejo[k] !== undefined) nb[k] = viejo[k]; });
        state.borradores[state.idAtencion] = nb; state.ultimoDoc = null;
        pintarFormulario();
      };
    });
    Array.prototype.forEach.call(raiz.querySelectorAll('[data-grupo]'), function(g){
      g.addEventListener('click', function(e){
        var bt = e.target.closest('.chx-chip'); if(!bt) return;
        var gr = g.getAttribute('data-grupo'), val = bt.getAttribute('data-v');
        borrador()[gr] = val;
        Array.prototype.forEach.call(g.children, function(c){ c.classList.toggle('on', c === bt); });
        alCambiar();
        aviso('✓ En la hoja: ' + ({tipo: 'Tipo', tipo_atencion: 'Atención', servicio: 'Servicio'}[gr] || gr) + ' ' + val, 'ok');
        if(gr === 'servicio'){ state.verTodasPlantillas = false; leerFormulario(); pintarFormulario(); return; }
      });
    });
    enlazarRapidas(raiz); raiz.addEventListener('chx-cambio', function(){ alCambiar(); });
    var vt = $('chxVerTodas'); if(vt) vt.onclick = function(){ leerFormulario(); state.verTodasPlantillas = !state.verTodasPlantillas; pintarFormulario(); };
    var ds = $('chxDurSel'); if(ds) ds.onchange = function(){ var inp = $('chxDuracion'); if(ds.value === 'Otro…'){ inp.style.display = ''; inp.value = DURS.indexOf(inp.value) >= 0 ? '' : inp.value; inp.focus(); } else { inp.style.display = 'none'; inp.value = ds.value; } alCambiar(); };
    Array.prototype.forEach.call(raiz.querySelectorAll('[data-qd]'), function(bt){ bt.onclick = function(){ var inp = $('chxDuracion'); if(!inp) return; if(bt.getAttribute('data-qd') === '?'){ inp.focus(); inp.select(); return; } inp.value = bt.getAttribute('data-qd'); Array.prototype.forEach.call(raiz.querySelectorAll('[data-qd]'), function(x){ x.classList.toggle('on', x === bt); }); alCambiar(); }; });
    Array.prototype.forEach.call(raiz.querySelectorAll('[data-dx]'), function(bt){
      bt.onclick = function(){
        var b = borrador(), i = bt.getAttribute('data-dx'); b.dxOff = b.dxOff || {};
        b.dxOff[i] = !b.dxOff[i];
        bt.classList.toggle('on', !b.dxOff[i]); bt.querySelector('.chx-ck').textContent = b.dxOff[i] ? '' : '✓';
        alCambiar();
      };
    });
    Array.prototype.forEach.call(raiz.querySelectorAll('[data-sw]'), function(bt){
      bt.onclick = function(){
        var b = borrador(), k = bt.getAttribute('data-sw'); b.mostrar = b.mostrar || {};
        var on = !encendido(b, k);
        b.mostrar[k] = on;
        bt.classList.toggle('off', !on); bt.setAttribute('aria-pressed', on);
        var t = bt.getAttribute('data-t') ? bt.getAttribute('data-t').split('|') : null;
        bt.lastElementChild.textContent = t ? (on ? t[0] : t[1]) : (k === 'testigo' ? (on ? 'Nombre impreso en la hoja' : 'Línea en blanco') : (on ? 'Sale en la hoja' : 'No sale'));
        var tar0 = bt.closest('.chx-esp'); if(tar0) tar0.classList.toggle('on', on);
        if(raiz.querySelector('[data-para="' + k + '"]')) abrirEsp(raiz, on ? k : (state.espAbierta === k ? '' : state.espAbierta));
        var tar = bt.closest('.chx-esp'); if(tar) tar.classList.toggle('on', on);
        var cnt = raiz.querySelector('.chx-esp-n'); if(cnt){ var nn = ['discapacidad', 'representante', 'huella'].filter(function(x){ return encendido(b, x); }).length; cnt.textContent = nn ? nn + ' activo' + (nn > 1 ? 's' : '') : 'Ninguno'; cnt.classList.toggle('on', !!nn); }
        alCambiar();
      };
    });
    Array.prototype.forEach.call(raiz.querySelectorAll('input:not([type=file]):not([type=hidden]), textarea'), function(e){ e.addEventListener('input', alCambiar); });
    Array.prototype.forEach.call(raiz.querySelectorAll('[data-amp]'), function(bt){ bt.onclick = function(){ ampliar(bt.getAttribute('data-amp'), bt.getAttribute('data-tit')); }; });
    $('chxEdit').onclick = function(){ var c = $('chxEditar'); var ab = c.style.display !== 'block'; c.style.display = ab ? 'block' : 'none'; this.textContent = ab ? '▲ Cerrar' : '✎ Ver y editar'; };
    var cerrarEsp = function(){ var d = raiz.querySelector('.chx-espd'); if(d) d.open = false; abrirEsp(raiz, ''); };
    $('chxVer').onclick = function(){ cerrarEsp(); var p = $('chxPrev'); if(p.style.display === 'flex'){ p.style.display = 'none'; p.innerHTML = ''; this.textContent = '👁 Vista previa'; return; } vistaPrevia(true); this.textContent = '✕ Cerrar vista previa'; };
    $('chxImprimir').onclick = function(){ cerrarEsp(); leerFormulario(); var D = datos(); var pag = paginar(D); state.ultimoDoc = {hojas: pag.hojas}; actualizarLado(); abrirImpresion(pag, D, true); };
    Array.prototype.forEach.call(raiz.querySelectorAll('.chx-op'), function(o){
      o.onclick = function(){ var r = o.getAttribute('data-r'); state.resultado = state.resultado === r ? '' : r; marcarResultado(); };
    });
    Array.prototype.forEach.call(raiz.querySelectorAll('[data-met]'), function(o){ o.onclick = function(){ state.metodo = o.getAttribute('data-met'); marcarMetodo(); }; });
    $('chxArchivo').onchange = function(){
      var inp = this, f = inp.files && inp.files[0];
      if(!f) return;
      elegirArchivo(f).then(function(){ try{ inp.value = ''; }catch(_e){} });
    };
    pintarArchivo();
    $('chxBorrar').onclick = function(){ ajustarLienzo(); actualizarLado(); };
    $('chxGuardar').onclick = guardar;
    prepararLienzo();
  }

  function vistaPrevia(mover){
    leerFormulario();
    var caja = document.getElementById('chxPrev'); if(!caja) return;
    var D = datos(), pag = paginar(D);
    state.ultimoDoc = {hojas: pag.hojas}; actualizarLado();
    caja.innerHTML = pag.html.replace(/^<div class="chx-doc"([^>]*)>/, '<div class="chx-doc"$1 style="display:contents">');
    caja.style.display = 'flex';
    var s = Math.min(1, (caja.clientWidth - 16) / 794);
    Array.prototype.forEach.call(caja.querySelectorAll('.chx-hoja'), function(h){
      h.style.transform = 'none'; h.style.marginBottom = '0'; h.style.zoom = s < 1 ? s : '';
    });
    if(mover) caja.scrollIntoView({behavior:'smooth', block:'start'});
  }

  /* Imagen: se achica en el teléfono antes de subir (misma idea que Documentos).
     1.24.0: topes propios de Consentimientos (la foto de una hoja firmada no necesita más):
     entrada 12 MB (nunca se guarda), guardado máx. 1 MB, PDF máx. 3 MB. Calidad igual: 1800 px, 80 %. */
  var LIM = {entrada: 12 * 1024 * 1024, salida: 1024 * 1024, pdf: 3 * 1024 * 1024, lado: 1800, q0: 0.8, qmin: 0.58};
  function mb(b){ var n = b / (1024 * 1024); return n >= 1 ? n.toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function errArch(tipo, f, extra){ var e = new Error(tipo); e.tipo = tipo; e.nombre = f && f.name || ''; e.bytes = f && f.size || 0; e.extra = extra || 0; return e; }
  function prepararArchivo(f){
    return new Promise(function(resolve, reject){
      var nom = txt(f && f.name), tipo = txt(f && f.type).toLowerCase();
      var esPdf = /pdf$/i.test(tipo) || /\.pdf$/i.test(nom);
      if(esPdf){
        if(f.size > LIM.pdf) return reject(errArch('pdf', f));
        var r0 = new FileReader(); r0.onload = function(){ resolve({base64: String(r0.result).split(',')[1], mime: 'application/pdf', ext: 'pdf', bytes: f.size, original: f.size}); }; r0.onerror = function(){ reject(errArch('leer', f)); }; r0.readAsDataURL(f); return;
      }
      if(tipo && !/^image\//.test(tipo)) return reject(errArch('formato', f));
      if(f.size > LIM.entrada) return reject(errArch('grande', f));
      var url = URL.createObjectURL(f), img = new Image();
      img.onload = function(){
        try{
          var w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, LIM.lado / Math.max(w, h));
          var cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
          var c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(img, 0, 0, cv.width, cv.height);
          var q = LIM.q0, data = cv.toDataURL('image/jpeg', q);
          while(data.length * 0.75 > LIM.salida && q > LIM.qmin){ q = Math.max(LIM.qmin, q - 0.06); data = cv.toDataURL('image/jpeg', q); }
          URL.revokeObjectURL(url);
          var bytes = Math.round((data.length - data.indexOf(',') - 1) * 0.75);
          if(bytes > LIM.salida) return reject(errArch('pesada', f, bytes));
          resolve({base64: data.split(',')[1], mime: 'image/jpeg', ext: 'jpg', bytes: bytes, original: f.size});
        }catch(e){ URL.revokeObjectURL(url); reject(errArch('leer', f)); }
      };
      img.onerror = function(){ URL.revokeObjectURL(url); reject(errArch('formato', f)); };
      img.src = url;
    });
  }
  /* Aviso premium: qué pasó, por qué y cómo arreglarlo. */
  function avisoArchivo(e){
    var nom = esc(e.nombre || 'archivo'), heic = /\.(heic|heif)$/i.test(e.nombre || '');
    var A = {
      pdf: {i: '📄', t: 'El PDF es muy pesado', s: 'Pesa ' + mb(e.bytes) + ' · el máximo es 3 MB',
        w: 'Los PDF no se pueden achicar aquí. Los archivos grandes llenan el espacio de Google de la clínica y hacen lenta la historia.',
        l: ['Mejor <b>tome una foto</b> de cada hoja firmada: el sistema la achica sola.', 'Si escanea, use <b>calidad media (150 ppp)</b> o blanco y negro.', 'Suba solo las <b>hojas firmadas</b>, no todo el documento.'], b: 'Elegir otro archivo'},
      grande: {i: '🖼️', t: 'La foto es demasiado grande', s: 'Pesa ' + mb(e.bytes) + ' · se aceptan hasta 12 MB',
        w: 'Fotos tan grandes (modo 50–200 MP o RAW) se cuelgan en el celular al prepararlas. Ojo: el sistema nunca guarda la foto así de grande.',
        l: ['Use la cámara en <b>modo normal</b> (no 50 MP, no RAW).', 'O haga una <b>captura de pantalla</b> de la foto y suba esa.', 'Encuadre <b>solo la hoja</b>, con buena luz.'], b: 'Elegir otra foto'},
      pesada: {i: '🌫️', t: 'La foto quedó pesada aun achicada', s: 'Quedó en ' + mb(e.extra) + ' · el máximo es 1 MB',
        w: 'Pasa con fotos con sombras, poca luz o mucho fondo: ese «ruido» ocupa espacio.',
        l: ['Tome la foto con <b>buena luz</b>, sin sombra de la mano.', 'Acérquese: que la <b>hoja llene la foto</b>.', 'Ponga la hoja sobre una mesa lisa y clara.'], b: 'Tomar otra foto'},
      formato: {i: '⚠️', f: 1, t: 'Formato no válido', s: '«' + nom + '» · se aceptan JPG, PNG o PDF',
        w: heic ? 'Algunos iPhone guardan las fotos en HEIC, que este navegador no puede abrir.' : 'Este archivo no es una foto ni un PDF que el sistema pueda abrir.',
        l: heic ? ['En el iPhone: <b>Ajustes › Cámara › Formatos › «Más compatible»</b>.', 'O envíese la foto por WhatsApp y súbala desde ahí (llega en JPG).'] : ['Use una <b>foto</b> (JPG o PNG) o un <b>PDF</b> de las hojas firmadas.', 'Si es un documento de Word, guárdelo como PDF primero.'], b: 'Elegir otro archivo'},
      leer: {i: '⚠️', f: 1, t: 'No se pudo abrir el archivo', s: '«' + nom + '»',
        w: 'El archivo puede estar dañado o todavía descargándose.',
        l: ['Vuelva a tomar la foto o a descargar el PDF.', 'Si sigue igual, pruebe con otro archivo.'], b: 'Elegir otro archivo'}
    }[e.tipo] || null;
    if(!A) return '';
    return '<div class="chx-arch' + (A.f ? ' f' : '') + '" role="alert"><div class="chx-arch-h"><div class="chx-arch-i">' + A.i + '</div><div><b>' + esc(A.t) + '</b><small>' + A.s + '</small></div></div>' +
      '<div class="chx-arch-w"><b>¿Por qué?</b> ' + esc(A.w) + '</div><ul>' + A.l.map(function(x){ return '<li>' + x + '</li>'; }).join('') + '</ul>' +
      '<div class="chx-arch-b"><button type="button" class="p" data-arch="otro">📷 ' + esc(A.b) + '</button><button type="button" class="s" data-arch="ok">Entendido</button></div></div>';
  }
  function pintarArchivo(e){
    var info = document.getElementById('chxArchivoInfo'), drop = document.getElementById('chxDrop'), caja = document.getElementById('chxArchAviso');
    if(!info || !drop || !caja) return;
    var p = state.prep;
    if(state.preparando){ info.textContent = '⏳ Preparando el archivo…'; drop.classList.remove('listo'); }
    else if(p && state.archivo){
      info.textContent = '✓ ' + (p.ext === 'pdf' ? 'PDF listo · ' + mb(p.bytes) : 'Foto lista · ' + mb(p.bytes) + (p.original > p.bytes * 1.2 ? ' (achicada de ' + mb(p.original) + ')' : '')) + ' · tocar para cambiar';
      drop.classList.add('listo');
    }else{ info.textContent = '📷 Tomar foto o elegir archivo (JPG, PNG o PDF)'; drop.classList.remove('listo'); }
    caja.innerHTML = e ? avisoArchivo(e) : '';
    Array.prototype.forEach.call(caja.querySelectorAll('[data-arch]'), function(b){
      b.onclick = function(){ caja.innerHTML = ''; if(b.getAttribute('data-arch') === 'otro'){ var i = document.getElementById('chxArchivo'); if(i) i.click(); } };
    });
  }
  async function elegirArchivo(f){
    var tk = (state.archToken = (state.archToken || 0) + 1);
    state.archivo = null; state.prep = null; state.preparando = true; pintarArchivo(); actualizarLado();
    try{
      var p = await prepararArchivo(f);
      if(tk !== state.archToken) return;
      state.archivo = f; state.prep = p; state.preparando = false; pintarArchivo();
    }catch(e){
      if(tk !== state.archToken) return;
      state.preparando = false; pintarArchivo(e && e.tipo ? e : errArch('leer', f));
    }
    actualizarLado();
  }

  async function guardar(ev){
    if(state.guardando) return;
    leerFormulario();
    var a = activa();
    if(!a || txt(a.id_atencion) !== state.idAtencion){ aviso('Cambió la atención seleccionada. Vuelva a abrir la pestaña.', 'aviso'); return; }
    var r = state.resultado === 'P' ? '' : state.resultado;
    if(r && state.metodo === 'papel' && state.preparando){ aviso('Espere: se está preparando la foto.', 'aviso'); return; }
    if(r && state.metodo === 'papel' && !state.archivo){ aviso('Falta la foto o escaneo del documento firmado.', 'aviso'); return; }
    if(r && state.metodo === 'dedo' && !state.hayTrazo){ aviso('Falta la firma de la paciente en el recuadro.', 'aviso'); return; }
    var D = datos(), b = D.b;
    if(!txt(b.procedimiento) && !txt(D.plantilla.procedimiento)){ aviso('Escriba el procedimiento.', 'aviso'); return; }
    var btn = ev && ev.currentTarget; state.guardando = true;
    if(btn){ btn.disabled = true; btn.textContent = 'Guardando…'; }
    try{
      var pag = state.ultimoDoc && state.ultimoDoc.hojas ? state.ultimoDoc : {hojas: paginar(D).hojas};
      var doc = null;
      if(r && state.metodo === 'papel'){
        var prep = state.prep || await prepararArchivo(state.archivo);
        var nombreDoc = 'Consentimiento ' + (txt(b.procedimiento) || D.plantilla.nombre) + ' ' + fechaVisual(b.fecha).replace(/\//g, '-') + '.' + prep.ext;
        doc = await post('subirDocumentoClinico', {
          id_atencion: D.atencion.id, numero_consulta: D.atencion.numero, id_paciente: D.paciente.id, nombre_paciente: D.paciente.nombre,
          id_historia: D.atencion.id_historia, id_medico: D.medico.id, nombre_medico: D.medico.nombre, especialidad: D.medico.especialidad,
          id_procedimiento: D.atencion.id_procedimiento, fecha_documento: new Date().toISOString(),
          categoria_documento: 'CONSENTIMIENTO_FIRMADO', tipo_documento: 'Consentimientos firmados', nombre_documento: nombreDoc,
          descripcion: 'Consentimiento informado firmado · ' + (txt(b.procedimiento) || D.plantilla.nombre), mime_type: prep.mime, extension: prep.ext,
          tamano_bytes: prep.bytes, origen: 'CONSENTIMIENTO_ERP', estado: 'Activo',
          detalle_json: JSON.stringify({version: 'IASYN_DOCUMENTOS_JSON_V1', origen: 'consentimientos_historia ' + VERSION}),
          archivo_base64: prep.base64
        });
      }
      var estado = r === 'A' ? 'Firmado' : r === 'B' ? 'Negado' : r === 'C' ? 'Revocado' : 'Pendiente de firma';
      var ahora = new Date().toISOString();
      var cie = D.dxSel.map(function(x){ return x.codigo; }).filter(Boolean).join(', ');
      var detalle = {
        version: JSON_VERSION, modulo: 'consentimientos_historia ' + VERSION,
        plantilla: {id: D.plantilla.id, nombre: D.plantilla.nombre, version: txt(D.plantilla.version) || '1'},
        campos: Object.assign({procedimiento: b.procedimiento, tipo: b.tipo, duracion: b.duracion, indicaciones: b.indicaciones}, CAMPOS.reduce(function(o, c){ o[c.k] = b[c.k]; return o; }, {})),
        diagnosticos: D.dxSel, servicio: b.servicio || D.medico.especialidad, tipo_atencion: b.tipo_atencion, mostrar: b.mostrar, especiales: b.esp || {}, recomendaciones_numero: txt(b.recomendacion) || D.recomendacion,
        paciente: {nombre: D.paciente.nombre, documento: D.paciente.documento, sexo: D.paciente.sexo, edad: D.paciente.edad, hc: D.hc},
        medico: {id: D.medico.id, nombre: D.medico.nombre, especialidad: D.medico.especialidad, registro: D.medico.registro},
        centro: {nombre: D.centro.nombre, ciudad: D.centro.ciudad},
        emitido: {fecha: b.fecha, hora: b.hora}, hojas: pag.hojas || null,
        resultado: r || '', parte: r ? ({A: 'A. Declaratoria', B: 'B. Negativa', C: 'C. Revocatoria'})[r] : '',
        metodo_firma: r ? state.metodo : '', testigo: b.testigo, motivo: b.motivo,
        documento: doc ? {id_documento: txt(doc.id_documento), url: txt(doc.archivo_url), drive_file_id: txt(doc.drive_file_id)} : null
      };
      var payload = {
        id_paciente: D.paciente.id, id_historia: D.atencion.id_historia, id_medico: D.medico.id, id_atencion: D.atencion.id, id_procedimiento: D.atencion.id_procedimiento,
        fecha_consentimiento: b.fecha, tipo_consentimiento: D.plantilla.nombre === 'General' ? (txt(b.procedimiento) || 'General') : D.plantilla.nombre,
        nombre_documento: 'Consentimiento · ' + (txt(b.procedimiento) || D.plantilla.nombre), version: txt(D.plantilla.version) || '1', id_plantilla: D.plantilla.id,
        texto_consentimiento: textoPlano(D), riesgos_explica: [b.riesgos_frecuentes, b.riesgos_graves, b.riesgos_propios].map(txt).filter(Boolean).join(' | '),
        beneficios_explica: txt(b.beneficios), alternativas_explica: txt(b.alternativas),
        aceptado: r === 'A' ? 'SI' : (r ? 'NO' : ''), aceptado_en: r ? ahora : '', estado: estado,
        documento_pdf_url: doc ? txt(doc.archivo_url) : '', nombre_firmante: r ? D.paciente.nombre : '',
        observaciones: [b.motivo ? 'Motivo: ' + b.motivo : '', b.testigo ? 'Testigo: ' + b.testigo : ''].filter(Boolean).join(' · '),
        /* columnas que asegura el Cloud 99 (antes se ignoran sin error) */
        numero_consulta: D.atencion.numero, nombre_paciente: D.paciente.nombre, nombre_medico: D.medico.nombre, fecha_emision: b.fecha + ' ' + b.hora,
        diagnostico_cie10: cie, motivo: b.motivo, detalle_json: JSON.stringify(detalle)
      };
      if(r && state.metodo === 'dedo' && lienzo) payload.firma_paciente_base64 = lienzo.toDataURL('image/png');
      var a2 = activa();
      if(!a2 || txt(a2.id_atencion) !== D.atencion.id) throw new Error('Cambió la atención mientras se guardaba. No se guardó.');
      await post('guardarConsentimiento', payload);
      aviso(r ? 'Consentimiento guardado (' + estado.toLowerCase() + ').' : 'Consentimiento guardado como pendiente de firma.', 'ok');
      state.resultado = ''; state.archivo = null; state.prep = null; state.hayTrazo = false;
      var b0 = borrador(); b0.motivo = ''; b0.testigo = '';
      var l = await cargarLista(state.idAtencion);
      if(l) state.registros = l;
      pintarFormulario();
    }catch(e){
      if(e && e.tipo){ state.archivo = null; state.prep = null; pintarArchivo(e); aviso('No se guardó: revise el archivo de la foto.', 'aviso'); }
      else aviso('No se guardó: ' + (e && e.message || e), 'error');
    }finally{
      state.guardando = false;
      var bt = document.getElementById('chxGuardar'); if(bt){ bt.disabled = false; bt.textContent = '💾 Guardar en la historia'; }
    }
  }

  /* ------------------------------------------------------------------------
   * PESTAÑA: se agrega junto a Certificados (sin tocar el index por dentro)
   * ---------------------------------------------------------------------- */
  function instalarPestana(){
    var tabs = document.querySelector('#historia .clinical-tabs') || document.querySelector('.clinical-tabs');
    var cert = document.getElementById('hc_certificados');
    if(!tabs || !cert) return false;
    if(!document.getElementById(PANEL)){
      var panel = document.createElement('div');
      panel.className = 'clinical-panel'; panel.id = PANEL;
      panel.innerHTML = '<div id="auroConsHistMount"></div>';
      cert.parentNode.insertBefore(panel, cert.nextSibling);
      new MutationObserver(function(){ if(panel.classList.contains('active')) alAbrir(); }).observe(panel, {attributes: true, attributeFilter: ['class']});
    }
    if(!tabs.querySelector('[data-chx-tab]')){
      var btCert = Array.prototype.find.call(tabs.querySelectorAll('button'), function(x){ return /hc_certificados/.test(x.getAttribute('onclick') || ''); });
      var bt = document.createElement('button');
      bt.type = 'button'; bt.setAttribute('data-chx-tab', '1');
      bt.setAttribute('onclick', "showClinicalTab('" + PANEL + "',this)");
      bt.textContent = 'Consentimientos';
      if(btCert) btCert.insertAdjacentElement('afterend', bt); else tabs.appendChild(bt);
    }
    var menu = document.querySelector('.menu-attention');
    if(menu && !menu.querySelector('[data-chx-menu]')){
      var mc = Array.prototype.find.call(menu.querySelectorAll('button'), function(x){ return /hc_certificados/.test(x.getAttribute('onclick') || ''); });
      var bm = document.createElement('button');
      bm.type = 'button'; bm.setAttribute('data-chx-menu', '1');
      bm.setAttribute('onclick', "navegarAtencionActiva('" + PANEL + "', this)");
      bm.innerHTML = '<i class="bi bi-pen"></i> Consentimientos';
      if(mc) mc.insertAdjacentElement('afterend', bm); else menu.appendChild(bm);
    }
    return true;
  }
  function alAbrir(){
    try{
      var g = document.querySelector('#historia .clinical-actions button[data-auro-historia-global="1"]');
      if(g){ g.hidden = true; g.setAttribute('aria-hidden', 'true'); }   /* tiene su propio Guardar, como Certificados */
      if(document.getElementById('historia') && document.getElementById('historia').classList.contains('active')){
        var st = document.getElementById('screenSubtitle'); if(st) st.textContent = 'Consentimientos';
      }
    }catch(_e){}
    Promise.resolve(render()).catch(function(e){ console.warn('IASYN Consentimientos:', e); });
  }
  window.addEventListener('aurosanax:atencion-seleccionada', function(){
    var p = document.getElementById(PANEL);
    if(p && p.classList.contains('active')) alAbrir();
  });

  function iniciar(){
    if(instalarPestana()) return;
    var n = 0, t = setInterval(function(){ if(instalarPestana() || ++n > 40) clearInterval(t); }, 250);
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar, {once: true});
  else iniciar();

  window.auroConsentimientosHistoria = {
    version: VERSION, estado: state, plantillas: plantillas, abrir: alAbrir,
    datos: datos, paginar: function(){ return paginar(datos()); }, textoPlano: function(){ return textoPlano(datos()); }
  };
  }
  if(window.iasynInterruptor) window.iasynInterruptor.cuando('modulo_consentimientos_adultos','iasyn_sin_consentimientos_historia',arrancar);
  else { try{ if(localStorage.getItem('iasyn_sin_consentimientos_historia')!=='1') arrancar(); }catch(_e){} }
})();
