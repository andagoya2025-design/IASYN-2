/* ============================================================
 * IASYN 2 · iasyn-modulos.js · versión 2.3.0 (01/12/2026)
 * MÓDULOS QUE ANTES ABRÍAN VACÍOS (lista 31, 34–38). Solo index.html.
 * Regla para vender: ningún botón del menú abre una pantalla vacía.
 *  - Procedimientos: registro, historial y «Generar consentimiento».
 *  - Consentimientos: plantillas, firma del paciente en pantalla, guardado y PDF.
 *  - Seguimiento: controles pendientes con WhatsApp listo y «enviado».
 *  - Médicos: resumen del equipo + botones a configuracion.html#medicos.
 *  - Configuración: accesos directos + Respaldo (solo administrador).
 *  - Estética y Bioimpedancia: guardan de verdad y muestran su historial.
 * 2.4.0 (segunda tanda): Respaldo con «Activar / Apagar» y estado; Excel con
 * descarga directa; fotos antes/después opcionales en Procedimientos; vista
 * integral con «Imprimir con membrete» y documentos firmados en 1 solo pedido.
 * Usa las rutas que ya existen en el servidor. No toca firma_electronica.js,
 * QR, paginación ni el certificado PDF. Para desactivar: quitar su <script>.
 * ============================================================ */
(function (w, d) {
  'use strict';
  if (w.__iasynModulos) return;
  w.__iasynModulos = '2.5.1';

  function txt(v) { return String(v == null ? '' : v).trim(); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function api() { return txt(w.API_URL || (w.IASYN_CONFIG && w.IASYN_CONFIG.apiUrl) || ''); }
  function aviso(m, t) { return w.iasynAviso ? w.iasynAviso(m, t) : Promise.resolve(alert(m)); }
  function notificar(m, t) { if (w.iasynNotificar) w.iasynNotificar(m, t); }
  async function get(accion, params) {
    var q = Object.keys(params || {}).map(function (k) { return '&' + encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }).join('');
    var r = await fetch(api() + '?accion=' + encodeURIComponent(accion) + q + '&t=' + Date.now());
    var j = await r.json();
    if (j && j.success === false) throw new Error(j.message || 'No se pudo leer la información.');
    return j;
  }
  async function post(accion, data) {
    var r = await fetch(api(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ accion: accion, data: data || {} }) });
    var j = await r.json();
    if (!j || j.success === false) throw new Error((j && j.message) || 'No se pudo guardar.');
    return j;
  }
  function filas(j) {
    if (Array.isArray(j)) return j;
    if (j && Array.isArray(j.data)) return j.data;
    if (j && Array.isArray(j.registros)) return j.registros;
    if (j && Array.isArray(j.resultado)) return j.resultado;
    return [];
  }
  function hoy() { var n = new Date(); return n.getFullYear() + '-' + ('0' + (n.getMonth() + 1)).slice(-2) + '-' + ('0' + n.getDate()).slice(-2); }
  function fechaCorta(v) {
    var t = txt(v); var m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[3] + '/' + m[2] + '/' + m[1] : t;
  }
  function paciente() { try { return (typeof w.getPacienteActivo === 'function' ? w.getPacienteActivo() : null) || null; } catch (_e) { return null; } }
  function atencion() { try { return (typeof w.getAtencionActiva === 'function' ? w.getAtencionActiva() : null) || null; } catch (_e) { return null; } }
  /* 2.4.1: la sesión guarda el rol dentro de «usuario» (iasyn_seguridad_sesion.usuario
     e iasyn_seguridad_usuario). Antes solo se leía arriba y el administrador no veía
     el panel de Respaldo. Se juntan las tres fuentes; lo de arriba manda si existe. */
  function sesion() {
    var leer = function (k) { try { return JSON.parse(sessionStorage.getItem(k) || '{}') || {}; } catch (_e) { return {}; } };
    var s = leer('iasyn_seguridad_sesion');
    var u = leer('iasyn_seguridad_usuario');
    if (!Object.keys(u).length) u = leer('aurosanax_seguridad_usuario');
    var su = (s && typeof s.usuario === 'object' && s.usuario) ? s.usuario : {};
    return Object.assign({}, u, su, s);
  }
  function contexto() {
    var p = paciente() || {}, a = atencion() || {};
    return {
      id_paciente: txt(p.id_paciente || p.id || a.id_paciente),
      id_historia: txt(a.id_historia || p.id_historia),
      id_atencion: txt(a.id_atencion || a.id),
      id_medico: txt(a.id_medico || sesion().id_medico),
      nombre: txt(p.nombre || ((p.nombres || '') + ' ' + (p.apellidos || ''))),
      documento: txt(p.numero_documento || p.cedula),
      telefono: txt(p.whatsapp || p.telefono)
    };
  }
  function exigirPaciente() {
    var c = contexto();
    if (!c.id_paciente) { aviso('Primero seleccione un paciente en «Pacientes» o abra una atención.', 'aviso'); return null; }
    return c;
  }
  function centro() { var c = w.auroConfiguracionCentro || {}; return c.datos && typeof c.datos === 'object' ? c.datos : c; }
  function telefonoWa(t) {
    var dg = txt(t).replace(/\D/g, '');
    if (/^09\d{8}$/.test(dg)) return '593' + dg.slice(1);
    if (/^9\d{8}$/.test(dg)) return '593' + dg;
    return dg;
  }
  function seccion(id) { return d.getElementById(id); }
  function montaje(id, clase) {
    var s = seccion(id); if (!s) return null;
    var m = s.querySelector('.' + clase);
    if (!m) { m = d.createElement('div'); m.className = clase + ' mt-3'; (s.querySelector('.cardx') || s).appendChild(m); }
    return m;
  }
  function campo(id, etiqueta, tipo, extra, col) {
    return '<div class="' + (col || 'col-md-4') + '"><label class="form-label fw-bold" for="' + id + '">' + etiqueta + '</label>' +
      (tipo === 'area' ? '<textarea id="' + id + '" class="form-control" rows="3" ' + (extra || '') + '></textarea>'
        : '<input id="' + id + '" type="' + (tipo || 'text') + '" class="form-control" ' + (extra || '') + '>') + '</div>';
  }
  function val(id) { var el = d.getElementById(id); return el ? txt(el.value) : ''; }
  function limpiar(ids) { ids.forEach(function (id) { var el = d.getElementById(id); if (el) el.value = ''; }); }
  function deshabilitar(btn, si, texto) {
    if (!btn) return;
    if (si) { btn.dataset.txt = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>' + (texto || 'Guardando…'); }
    else { btn.disabled = false; if (btn.dataset.txt) btn.innerHTML = btn.dataset.txt; }
  }

  /* ======================= PROCEDIMIENTOS ======================= */
  function pintarProcedimientos() {
    var m = montaje('procedimientos', 'iasyn-proc'); if (!m || m.dataset.listo) { cargarProcedimientos(); return; }
    m.dataset.listo = '1';
    m.innerHTML =
      '<div class="row g-3">' +
        campo('ipTipo', 'Tipo de procedimiento', 'text', 'list="ipTipos" placeholder="Ej. Toxina botulínica"') +
        campo('ipZona', 'Zona', 'text', 'placeholder="Ej. Tercio superior"') +
        campo('ipFecha', 'Fecha', 'date') +
        campo('ipProducto', 'Producto / insumo', 'text', 'placeholder="Marca o insumo"') +
        campo('ipLote', 'Lote', 'text') +
        campo('ipDosis', 'Dosis / cantidad', 'text', 'placeholder="Ej. 20 U · 1 ml"') +
        campo('ipCuidados', 'Cuidados posteriores', 'area', '', 'col-md-6') +
        campo('ipObs', 'Observaciones', 'area', '', 'col-md-6') +
        fotoCampo('ipFotoAntes', 'Foto antes (opcional)') + fotoCampo('ipFotoDespues', 'Foto después (opcional)') +
      '</div>' +
      '<datalist id="ipTipos"><option>Toxina botulínica</option><option>Ácido hialurónico</option><option>PRP (plasma rico en plaquetas)</option><option>Láser CO₂</option><option>HIFU</option><option>Escleroterapia</option><option>Bioestimulador</option><option>Mesoterapia</option><option>Peeling químico</option><option>Colocación de DIU</option><option>Colposcopía</option><option>Biopsia</option></datalist>' +
      '<div class="d-flex gap-2 flex-wrap mt-3"><button type="button" class="btn-auro" id="ipGuardar"><i class="bi bi-save me-1"></i> Guardar procedimiento</button>' +
      '<button type="button" class="btn-soft" id="ipConsent"><i class="bi bi-pen me-1"></i> Generar consentimiento</button></div>' +
      '<h6 class="fw-bold mt-4 mb-2">Historial de procedimientos del paciente</h6><div id="ipLista" class="iasyn-lista"></div>';
    d.getElementById('ipFecha').value = hoy();
    prepararFoto('ipFotoAntes'); prepararFoto('ipFotoDespues');
    d.getElementById('ipGuardar').onclick = guardarProcedimiento;
    d.getElementById('ipConsent').onclick = function () {
      w.__iasynConsentPara = { tipo: val('ipTipo'), zona: val('ipZona') };
      if (typeof w.showScreen === 'function') w.showScreen('consentimientos');
    };
    cargarProcedimientos();
  }
  /* 2.4.0 · Fotos antes/después: opcionales. Se achican en el navegador (máx. 1600 px,
     JPEG) y el servidor (SCRIB 24) las guarda en Drive; en la hoja queda el enlace. */
  var fotos = {};
  function fotoCampo(id, etiqueta) {
    return '<div class="col-md-6"><label class="form-label fw-bold" for="' + id + '">' + etiqueta + '</label>' +
      '<input id="' + id + '" type="file" accept="image/*" capture="environment" class="form-control">' +
      '<div class="d-flex align-items-center gap-2 mt-2"><img id="' + id + 'Vista" alt="" style="display:none;max-height:90px;max-width:140px;border-radius:10px;object-fit:cover;border:1px solid #e2e8f0">' +
      '<button type="button" class="btn btn-sm btn-link" id="' + id + 'Quitar" style="display:none">Quitar foto</button></div></div>';
  }
  function achicarFoto(archivo) {
    return new Promise(function (resolver, rechazar) {
      if (!archivo || !/^image\//.test(archivo.type || '')) { rechazar(new Error('El archivo elegido no es una imagen.')); return; }
      var lector = new FileReader();
      lector.onerror = function () { rechazar(new Error('No se pudo leer la foto.')); };
      lector.onload = function () {
        var img = new Image();
        img.onerror = function () { rechazar(new Error('No se pudo abrir la foto.')); };
        img.onload = function () {
          var max = 1600, w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
          var esc2 = Math.min(1, max / Math.max(w0, h0));
          var lz = d.createElement('canvas'); lz.width = Math.round(w0 * esc2); lz.height = Math.round(h0 * esc2);
          lz.getContext('2d').drawImage(img, 0, 0, lz.width, lz.height);
          resolver(lz.toDataURL('image/jpeg', 0.82));
        };
        img.src = lector.result;
      };
      lector.readAsDataURL(archivo);
    });
  }
  function prepararFoto(id) {
    var inp = d.getElementById(id), vista = d.getElementById(id + 'Vista'), quitar = d.getElementById(id + 'Quitar');
    if (!inp) return;
    function limpiarFoto() { delete fotos[id]; inp.value = ''; vista.style.display = 'none'; vista.removeAttribute('src'); quitar.style.display = 'none'; }
    inp.addEventListener('change', async function () {
      var f = inp.files && inp.files[0];
      if (!f) { limpiarFoto(); return; }
      try { fotos[id] = await achicarFoto(f); vista.src = fotos[id]; vista.style.display = ''; quitar.style.display = ''; }
      catch (e) { limpiarFoto(); aviso(e.message, 'aviso'); }
    });
    quitar.onclick = limpiarFoto;
    inp.__iasynLimpiarFoto = limpiarFoto;
  }
  function limpiarFotos() { ['ipFotoAntes', 'ipFotoDespues'].forEach(function (id) { var el = d.getElementById(id); if (el && el.__iasynLimpiarFoto) el.__iasynLimpiarFoto(); }); }
  async function guardarProcedimiento(ev) {
    var c = exigirPaciente(); if (!c) return;
    if (!val('ipTipo')) { aviso('Escriba el tipo de procedimiento.', 'aviso'); return; }
    var btn = ev && ev.currentTarget; deshabilitar(btn, true);
    try {
      var datosProc = {
        id_paciente: c.id_paciente, id_historia: c.id_historia, id_medico: c.id_medico, id_atencion: c.id_atencion,
        fecha_procedimiento: val('ipFecha') || hoy(), tipo_procedimiento: val('ipTipo'), nombre_procedimiento: val('ipTipo'),
        zona_anatomica: val('ipZona'), insumos_utilizados: val('ipProducto'), lote_insumo: val('ipLote'),
        dosis_cantidad: val('ipDosis'), cuidados_post: val('ipCuidados'), observaciones: val('ipObs'), estado: 'Realizado'
      };
      if (fotos.ipFotoAntes) datosProc.foto_antes_base64 = fotos.ipFotoAntes;
      if (fotos.ipFotoDespues) datosProc.foto_despues_base64 = fotos.ipFotoDespues;
      await post('guardarProcedimiento', datosProc);
      notificar('Procedimiento guardado.', 'ok');
      limpiar(['ipZona', 'ipProducto', 'ipLote', 'ipDosis', 'ipCuidados', 'ipObs']);
      limpiarFotos();
      cargarProcedimientos();
    } catch (e) { aviso(e.message, 'error'); }
    finally { deshabilitar(btn, false); }
  }
  async function cargarProcedimientos() {
    var caja = d.getElementById('ipLista'); if (!caja) return;
    var c = contexto();
    if (!c.id_paciente) { caja.innerHTML = '<div class="iasyn-vacio">Seleccione un paciente para ver su historial.</div>'; return; }
    caja.innerHTML = '<div class="iasyn-vacio">Cargando…</div>';
    try {
      var lista = filas(await get('listarProcedimientos')).filter(function (p) { return txt(p.id_paciente) === c.id_paciente; })
        .sort(function (a, b) { return txt(b.fecha_procedimiento || b.creado_en).localeCompare(txt(a.fecha_procedimiento || a.creado_en)); });
      caja.innerHTML = lista.length ? lista.map(function (p) {
        return '<div class="iasyn-fila"><div class="iasyn-fila-texto"><b>' + esc(p.nombre_procedimiento || p.tipo_procedimiento) + '</b>' +
          '<small>' + esc(fechaCorta(p.fecha_procedimiento)) + (p.zona_anatomica ? ' · ' + esc(p.zona_anatomica) : '') + (p.dosis_cantidad ? ' · ' + esc(p.dosis_cantidad) : '') + (p.lote_insumo ? ' · Lote ' + esc(p.lote_insumo) : '') + '</small></div>' +
          enlaceFoto(p.foto_antes_url, 'Foto antes') + enlaceFoto(p.foto_despues_url, 'Foto después') +
          '<span class="iasyn-etiqueta ' + (p.id_consentimiento ? 'ok' : 'pend') + '">' + (p.id_consentimiento ? 'Con consentimiento' : 'Sin consentimiento') + '</span></div>';
      }).join('') : '<div class="iasyn-vacio">Este paciente aún no tiene procedimientos registrados.</div>';
    } catch (e) { caja.innerHTML = '<div class="iasyn-vacio">No se pudo cargar el historial. Revise su conexión.</div>'; }
  }

  function enlaceFoto(url, texto) {
    url = txt(url);
    return /^https:\/\//.test(url) ? '<a class="btn-soft btn-sm" target="_blank" rel="noopener" href="' + esc(url) + '"><i class="bi bi-image me-1"></i>' + esc(texto) + '</a>' : '';
  }

  /* ======================= CONSENTIMIENTOS ======================= */
  var PLANTILLAS_BASE = [
    { id: 'general', nombre: 'Consulta y examen médico', texto: 'Yo, {paciente}, con documento {documento}, autorizo a {medico} de {centro} a realizar la consulta, el examen físico y los exámenes necesarios para mi atención. Se me explicó en palabras claras el propósito, los beneficios, los riesgos y las alternativas. Pude hacer preguntas y fueron respondidas. Sé que puedo retirar este consentimiento en cualquier momento.' },
    { id: 'procedimiento', nombre: 'Procedimiento médico o estético', texto: 'Yo, {paciente}, con documento {documento}, autorizo la realización de: {procedimiento} en {zona}. Se me explicaron los beneficios esperados, los riesgos frecuentes y poco frecuentes, las alternativas y los cuidados posteriores. Entiendo que los resultados pueden variar entre personas. Declaro haber informado mis alergias, medicamentos y enfermedades. Pude hacer preguntas y fueron respondidas.' },
    /* 2.5.0 · Plantillas listas para que el médico las REVISE y AJUSTE a su práctica
       (Administrar plantillas → «Ajustar»). Lenguaje claro; no reemplazan su criterio. */
    { id: 'toxina', clave: /toxina|botul|botox/, nombre: 'Toxina botulínica', texto: 'Yo, {paciente}, con documento {documento}, autorizo a {medico} de {centro} a aplicarme toxina botulínica en {zona}. Se me explicó que su efecto es temporal (aproximadamente 3 a 6 meses) y que el resultado se ve entre 3 y 14 días. Riesgos frecuentes: dolor, enrojecimiento o pequeños moretones en los sitios de aplicación, dolor de cabeza leve. Riesgos poco frecuentes: caída del párpado o de la ceja, asimetría, sensación de pesadez, reacción alérgica. No debo aplicarme si estoy embarazada o dando de lactar, o si tengo enfermedades neuromusculares. Cuidados: no masajear ni acostarme en las 4 horas siguientes y evitar ejercicio intenso ese día. Pude hacer preguntas y fueron respondidas. Fecha: {fecha}.' },
    { id: 'hialuronico', clave: /hialur|relleno|filler/, nombre: 'Ácido hialurónico (relleno)', texto: 'Yo, {paciente}, con documento {documento}, autorizo a {medico} de {centro} a aplicarme ácido hialurónico en {zona}. Se me explicó que el resultado es temporal y depende del producto y de cada persona. Riesgos frecuentes: hinchazón, enrojecimiento, dolor y moretones por algunos días, pequeñas irregularidades. Riesgos poco frecuentes: infección, nódulos, reacción alérgica, y de forma rara, obstrucción de un vaso sanguíneo que puede causar daño de la piel o, muy raramente, alteración de la visión; si noto dolor intenso, piel pálida o morada, o cambios en la vista, debo avisar de inmediato. Cuidados: no masajear salvo indicación, evitar calor intenso y maquillaje por 24 horas. Pude hacer preguntas y fueron respondidas. Fecha: {fecha}.' },
    { id: 'prp', clave: /\bprp\b|plasma rico|plaquetas/, nombre: 'PRP (plasma rico en plaquetas)', texto: 'Yo, {paciente}, con documento {documento}, autorizo a {medico} de {centro} a realizarme un tratamiento con plasma rico en plaquetas (PRP) en {zona}, obtenido de mi propia sangre. Se me explicó que pueden necesitarse varias sesiones y que los resultados varían entre personas. Riesgos frecuentes: dolor, hinchazón, enrojecimiento o moretones en la zona y en el sitio de la toma de sangre. Riesgos poco frecuentes: infección, mareo durante la extracción. Declaro haber informado si tomo anticoagulantes o antiinflamatorios. Pude hacer preguntas y fueron respondidas. Fecha: {fecha}.' },
    { id: 'laser', clave: /l[aá]ser|\bipl\b|luz pulsada|co2|co₂/, nombre: 'Láser', texto: 'Yo, {paciente}, con documento {documento}, autorizo a {medico} de {centro} a realizarme un tratamiento con láser ({procedimiento}) en {zona}. Se me explicó que pueden requerirse varias sesiones. Riesgos frecuentes: enrojecimiento, ardor, hinchazón, costras pequeñas. Riesgos poco frecuentes: ampollas, quemadura, manchas oscuras o claras en la piel, cicatriz, infección. Debo usar los lentes de protección durante el procedimiento. Cuidados: protector solar todos los días, evitar el sol y no retirar las costras. Declaro haber informado si estoy embarazada, si tomo medicamentos que causan sensibilidad a la luz o si tengo tendencia a manchas o queloides. Pude hacer preguntas y fueron respondidas. Fecha: {fecha}.' },
    { id: 'diu', clave: /\bdiu\b|dispositivo intrauterino|t de cobre|mirena/, nombre: 'Colocación de DIU', texto: 'Yo, {paciente}, con documento {documento}, autorizo a {medico} de {centro} a colocarme un dispositivo intrauterino (DIU). Se me explicó cómo funciona, su eficacia, cuánto tiempo dura y las otras opciones de anticoncepción. Riesgos frecuentes: dolor tipo cólico, sangrado o manchado, cambios en la menstruación. Riesgos poco frecuentes: expulsión del DIU, infección pélvica, y de forma rara, perforación del útero. Debo acudir al control indicado y consultar de inmediato si tengo dolor intenso, fiebre, flujo con mal olor o sangrado abundante. Declaro que no estoy embarazada según mi conocimiento. Pude hacer preguntas y fueron respondidas. Fecha: {fecha}.' },
    { id: 'colposcopia', clave: /colpos/, nombre: 'Colposcopía', texto: 'Yo, {paciente}, con documento {documento}, autorizo a {medico} de {centro} a realizarme una colposcopía, que es la revisión del cuello del útero con un equipo de aumento, y si es necesario la toma de una muestra (biopsia). Se me explicó su propósito y cómo se realiza. Molestias frecuentes: incomodidad similar al examen ginecológico, ardor leve por las soluciones usadas, manchado leve si se toma una muestra. Riesgos poco frecuentes: sangrado mayor o infección. Debo consultar si tengo sangrado abundante, fiebre o dolor intenso. Pude hacer preguntas y fueron respondidas. Fecha: {fecha}.' },
    { id: 'biopsia', clave: /biops/, nombre: 'Biopsia', texto: 'Yo, {paciente}, con documento {documento}, autorizo a {medico} de {centro} a tomarme una biopsia de {zona}, para su estudio en laboratorio. Se me explicó por qué se necesita, cómo se hace y que puede usarse anestesia local. Riesgos frecuentes: dolor leve, sangrado pequeño, moretón. Riesgos poco frecuentes: infección, sangrado mayor, cicatriz, reacción a la anestesia. El resultado se entregará en la fecha indicada y puede requerir otros estudios. Pude hacer preguntas y fueron respondidas. Fecha: {fecha}.' }
  ];
  function normaliza(v) { return txt(v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function plantillas() {
    var extra = [];
    try { var raw = centro().plantillas_consentimiento; if (raw) extra = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (_e) {}
    extra = Array.isArray(extra) ? extra.filter(function (p) { return p && p.nombre && p.texto; }) : [];
    /* 2.5.0: una plantilla propia con el MISMO nombre que una lista reemplaza a la lista
       (así el médico «ajusta» la plantilla). Las demás propias se suman al final. */
    var usadas = {};
    var base = PLANTILLAS_BASE.map(function (b) {
      var propia = extra.filter(function (p) { return normaliza(p.nombre) === normaliza(b.nombre); }).pop();
      if (propia) { usadas[normaliza(propia.nombre)] = 1; return Object.assign({}, b, { texto: propia.texto, ajustada: true }); }
      return b;
    });
    return base.concat(extra.filter(function (p) { return !usadas[normaliza(p.nombre)]; }));
  }
  /* 2.5.0: plantilla que corresponde a un procedimiento (por nombre). Si ninguna, la general de procedimiento. */
  function plantillaParaProcedimiento(tipo) {
    var t = normaliza(tipo), lista = plantillas();
    if (t) {
      for (var i = 0; i < lista.length; i++) {
        var p = lista[i];
        if ((p.clave && p.clave.test(t)) || (p.id !== 'general' && p.id !== 'procedimiento' && normaliza(p.nombre) === t)) return i;
      }
    }
    for (var j = 0; j < lista.length; j++) if (lista[j].id === 'procedimiento') return j;
    return 0;
  }
  function rellenar(texto, extra) {
    var c = contexto(), cfg = centro(), a = atencion() || {};
    var datos = {
      paciente: c.nombre || '__________', documento: c.documento || '__________',
      medico: txt(a.nombre_medico || sesion().nombre_completo || 'el médico tratante'),
      centro: txt(cfg.nombre_clinica || w.auroNombreCentro || 'el centro médico'),
      procedimiento: txt(extra.procedimiento || '__________'), zona: txt(extra.zona || 'la zona indicada'), fecha: fechaCorta(hoy())
    };
    return String(texto).replace(/\{(\w+)\}/g, function (_, k) { return datos[k] !== undefined ? datos[k] : '{' + k + '}'; }).replace(/\ba el (m[eé]dico|centro)/g, 'al $1');   /* 2.5.0: «a el médico» → «al médico» */
  }
  var lienzo = null, hayTrazo = false;
  function pintarConsentimientos() {
    var m = montaje('consentimientos', 'iasyn-cons');
    if (!m) return;
    if (!m.dataset.listo) {
      m.dataset.listo = '1';
      m.innerHTML =
        '<div class="cardx p-4 mt-3"><div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3"><h5 class="fw-bold mb-0"><i class="bi bi-pen me-1"></i> Firmar y guardar consentimiento</h5>' +
        (esAdmin() ? '<button type="button" class="btn-soft btn-sm" id="icAdministrar"><i class="bi bi-sliders me-1"></i> Administrar plantillas</button>' : '') + '</div>' +
        (esAdmin() ? '<div id="icAdmin" class="iasyn-cons-admin" style="display:none">' +
          '<p class="text-muted small mb-2">Las plantillas listas (toxina, ácido hialurónico, PRP, láser, DIU, colposcopía, biopsia) son una base: revíselas y ajústelas a su práctica. ' +
          'Puede usar {paciente}, {documento}, {medico}, {centro}, {procedimiento}, {zona} y {fecha}.</p>' +
          '<div id="icaBase" class="iasyn-lista mb-3"></div>' +
          '<div class="row g-2">' + campo('icaNombre', 'Nombre de la plantilla', 'text', 'placeholder="Ej. Toxina botulínica"', 'col-md-4') + campo('icaTexto', 'Texto', 'area', 'rows="6"', 'col-md-8') + '</div>' +
          '<div class="d-flex gap-2 mt-2"><button type="button" class="btn-auro" id="icaGuardar">Guardar plantilla</button></div>' +
          '<h6 class="fw-bold mt-3 mb-2">Mis plantillas</h6><div id="icaLista" class="iasyn-lista"></div><hr></div>' : '') +
        '<div class="row g-3">' +
          '<div class="col-md-4"><label class="form-label fw-bold" for="icPlantilla">Plantilla</label><select id="icPlantilla" class="form-select"></select></div>' +
          campo('icProc', 'Procedimiento', 'text', 'placeholder="Si aplica"') +
          campo('icZona', 'Zona', 'text', 'placeholder="Si aplica"') +
          '<div class="col-12"><label class="form-label fw-bold" for="icTexto">Texto (puede ajustarlo)</label><textarea id="icTexto" class="form-control" rows="7"></textarea></div>' +
          '<div class="col-12"><label class="form-label fw-bold">Firma del paciente (con el dedo o el mouse)</label><canvas id="icFirma" class="iasyn-firma-lienzo"></canvas>' +
          '<div class="d-flex justify-content-between mt-1"><small class="text-muted">Firme dentro del recuadro.</small><button type="button" class="btn btn-sm btn-link" id="icBorrar">Borrar firma</button></div></div>' +
          '<div class="col-12"><label class="iasyn-lopdp"><input type="checkbox" id="icAcepta"> <span>El paciente leyó (o se le leyó) este consentimiento, entendió y acepta.</span></label></div>' +
        '</div>' +
        '<div class="d-flex gap-2 flex-wrap mt-3"><button type="button" class="btn-auro" id="icGuardar"><i class="bi bi-check2-circle me-1"></i> Generar y guardar</button></div>' +
        '<h6 class="fw-bold mt-4 mb-2">Consentimientos del paciente</h6><div id="icLista" class="iasyn-lista"></div></div>';
      var sel = d.getElementById('icPlantilla');
      sel.onchange = actualizarTexto;
      ['icProc', 'icZona'].forEach(function (id) { d.getElementById(id).addEventListener('input', actualizarTexto); });
      d.getElementById('icBorrar').onclick = borrarFirma;
      d.getElementById('icGuardar').onclick = guardarConsentimiento;
      if (esAdmin()) {
        d.getElementById('icAdministrar').onclick = function () {
          var caja = d.getElementById('icAdmin'), abrir = caja.style.display === 'none';
          caja.style.display = abrir ? '' : 'none';
          if (abrir) { listarPlantillasBase('ica'); listarPlantillas('ica'); }
        };
        d.getElementById('icaGuardar').onclick = function () { guardarPlantilla('ica'); };
      }
      prepararLienzo();
    }
    var sel2 = d.getElementById('icPlantilla');
    sel2.innerHTML = plantillas().map(function (p, i) { return '<option value="' + i + '">' + esc(p.nombre) + '</option>'; }).join('');
    if (w.__iasynConsentPara) {
      d.getElementById('icProc').value = w.__iasynConsentPara.tipo || '';
      d.getElementById('icZona').value = w.__iasynConsentPara.zona || '';
      sel2.value = String(plantillaParaProcedimiento(w.__iasynConsentPara.tipo));
      w.__iasynConsentPara = null;
    }
    actualizarTexto();
    setTimeout(ajustarLienzo, 60);
    cargarConsentimientos();
  }
  function actualizarTexto() {
    var p = plantillas()[Number(val('icPlantilla')) || 0] || PLANTILLAS_BASE[0];
    var t = d.getElementById('icTexto');
    if (t) t.value = rellenar(p.texto, { procedimiento: val('icProc'), zona: val('icZona') });
  }
  function prepararLienzo() {
    lienzo = d.getElementById('icFirma'); if (!lienzo) return;
    var ctx = lienzo.getContext('2d'), dibujando = false;
    function punto(e) { var r = lienzo.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    lienzo.addEventListener('pointerdown', function (e) { dibujando = true; hayTrazo = true; var p = punto(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); lienzo.setPointerCapture(e.pointerId); });
    lienzo.addEventListener('pointermove', function (e) { if (!dibujando) return; var p = punto(e); ctx.lineTo(p.x, p.y); ctx.stroke(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { lienzo.addEventListener(ev, function () { dibujando = false; }); });
    w.addEventListener('resize', ajustarLienzo);
  }
  function ajustarLienzo() {
    if (!lienzo || !lienzo.offsetWidth) return;
    var escala = w.devicePixelRatio || 1;
    lienzo.width = lienzo.offsetWidth * escala; lienzo.height = lienzo.offsetHeight * escala;
    var ctx = lienzo.getContext('2d'); ctx.setTransform(escala, 0, 0, escala, 0, 0);
    ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0f172a';
    hayTrazo = false;
  }
  function borrarFirma() { ajustarLienzo(); }
  async function guardarConsentimiento(ev) {
    var c = exigirPaciente(); if (!c) return;
    if (!d.getElementById('icAcepta').checked) { aviso('Marque que el paciente leyó y acepta el consentimiento.', 'aviso'); return; }
    if (!hayTrazo) { aviso('Falta la firma del paciente en el recuadro.', 'aviso'); return; }
    var p = plantillas()[Number(val('icPlantilla')) || 0] || PLANTILLAS_BASE[0];
    var firma = lienzo.toDataURL('image/png');
    var btn = ev && ev.currentTarget; deshabilitar(btn, true);
    try {
      var r = await post('guardarConsentimiento', {
        id_paciente: c.id_paciente, id_historia: c.id_historia, id_medico: c.id_medico, id_atencion: c.id_atencion,
        tipo_consentimiento: p.nombre, nombre_documento: 'Consentimiento · ' + p.nombre, id_plantilla: p.id || p.nombre,
        texto_consentimiento: val('icTexto'), version: '1', aceptado: 'SI', nombre_firmante: c.nombre,
        firma_paciente_base64: firma, estado: 'Firmado'
      });
      notificar('Consentimiento firmado y guardado.', 'ok');
      imprimirConsentimiento(val('icTexto'), p.nombre, firma, c);
      ajustarLienzo(); d.getElementById('icAcepta').checked = false;
      cargarConsentimientos();
      return r;
    } catch (e) { aviso(e.message, 'error'); }
    finally { deshabilitar(btn, false); }
  }
  function imprimirConsentimiento(texto, titulo, firma, c) {
    var cfg = centro();
    var v = w.open('', '_blank');
    if (!v) { notificar('Permita las ventanas emergentes para ver el PDF.', 'aviso'); return; }
    var c1 = getComputedStyle(d.documentElement).getPropertyValue('--iasyn-c1') || '#8b1e5a';
    var c2 = getComputedStyle(d.documentElement).getPropertyValue('--iasyn-c2') || '#c23b83';
    v.document.write('<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>' + esc(titulo) + '</title>' +
      '<style>body{font-family:Inter,Arial,sans-serif;color:#1f2937;margin:0;padding:34px 42px;}' +
      '.cab{display:flex;align-items:center;gap:14px;border-bottom:3px solid ' + c1 + ';padding-bottom:12px;margin-bottom:22px;}' +
      '.cab img{max-height:58px;max-width:160px;object-fit:contain}.cab b{font-size:18px;display:block}.cab small{color:#64748b}' +
      'h1{font-size:19px;text-align:center;color:' + c1 + ';margin:0 0 18px}p{line-height:1.65;text-align:justify;font-size:14px}' +
      '.firmas{display:flex;gap:40px;margin-top:40px}.firmas div{flex:1;text-align:center;font-size:13px}.firmas img{height:90px;display:block;margin:0 auto}' +
      '.linea{border-top:1px solid #334155;margin-top:6px;padding-top:4px}.pie{margin-top:30px;font-size:11px;color:#94a3b8;text-align:center;border-top:1px solid #e2e8f0;padding-top:8px}' +
      '.barra{height:6px;background:linear-gradient(90deg,' + c1 + ',' + c2 + ');position:fixed;top:0;left:0;right:0}@media print{.noimp{display:none}}</style></head><body><div class="barra"></div>' +
      '<div class="cab">' + (cfg.logo_url ? '<img src="' + esc(cfg.logo_url) + '" alt="">' : '') + '<div><b>' + esc(cfg.nombre_clinica || w.auroNombreCentro || '') + '</b><small>' + esc([cfg.direccion_clinica, cfg.ciudad_clinica, cfg.telefono_clinica].filter(Boolean).join(' · ')) + '</small></div></div>' +
      '<h1>CONSENTIMIENTO INFORMADO · ' + esc(String(titulo).toUpperCase()) + '</h1>' +
      String(texto).split(/\n+/).map(function (pp) { return '<p>' + esc(pp) + '</p>'; }).join('') +
      '<p><b>Fecha:</b> ' + esc(fechaCorta(hoy())) + '</p>' +
      '<div class="firmas"><div><img src="' + firma + '" alt="Firma"><div class="linea">' + esc(c.nombre) + '<br>' + esc(c.documento) + '<br>Paciente</div></div>' +
      '<div><div style="height:90px"></div><div class="linea">Médico tratante</div></div></div>' +
      '<div class="pie">Documento generado con IASYN ERP</div><p class="noimp" style="text-align:center"><button onclick="print()">Imprimir / Guardar PDF</button></p></body></html>');
    v.document.close();
  }
  async function cargarConsentimientos() {
    var caja = d.getElementById('icLista'); if (!caja) return;
    var c = contexto();
    if (!c.id_paciente) { caja.innerHTML = '<div class="iasyn-vacio">Seleccione un paciente para ver sus consentimientos.</div>'; return; }
    caja.innerHTML = '<div class="iasyn-vacio">Cargando…</div>';
    try {
      var lista = filas(await get('listarConsentimientos')).filter(function (x) { return txt(x.id_paciente) === c.id_paciente; })
        .sort(function (a, b) { return txt(b.fecha_consentimiento || b.creado_en).localeCompare(txt(a.fecha_consentimiento || a.creado_en)); });
      caja.innerHTML = lista.length ? lista.map(function (x) {
        var firmado = /firm/i.test(txt(x.estado)) || txt(x.firma_paciente_url);
        return '<div class="iasyn-fila"><div class="iasyn-fila-texto"><b>' + esc(x.tipo_consentimiento || x.nombre_documento || 'Consentimiento') + '</b><small>' + esc(fechaCorta(x.fecha_consentimiento || x.creado_en)) + '</small></div>' +
          '<span class="iasyn-etiqueta ' + (firmado ? 'ok' : 'pend') + '">' + (firmado ? 'Firmado' : esc(x.estado || 'Pendiente')) + '</span>' +
          (x.firma_paciente_url ? '<a class="btn-soft btn-sm" target="_blank" rel="noopener" href="' + esc(x.firma_paciente_url) + '">Ver firma</a>' : '') + '</div>';
      }).join('') : '<div class="iasyn-vacio">Sin consentimientos registrados.</div>';
    } catch (e) { caja.innerHTML = '<div class="iasyn-vacio">No se pudo cargar la lista. Revise su conexión.</div>'; }
  }

  /* ======================= SEGUIMIENTO ======================= */
  function pintarSeguimiento() {
    var m = montaje('seguimiento', 'iasyn-seg'); if (!m) return;
    if (!m.dataset.listo) {
      m.dataset.listo = '1';
      m.innerHTML = '<div class="iasyn-tabs"><button type="button" data-f="todos" class="activo">Todos</button><button type="button" data-f="cita">Citas próximas</button><button type="button" data-f="control">Controles</button><button type="button" data-f="post">Post-procedimiento</button></div><div id="isLista" class="iasyn-lista"></div>';
      m.querySelectorAll('.iasyn-tabs button').forEach(function (b) {
        b.onclick = function () { m.querySelectorAll('.iasyn-tabs button').forEach(function (x) { x.classList.remove('activo'); }); b.classList.add('activo'); filtrarSeg(b.getAttribute('data-f')); };
      });
    }
    cargarSeguimiento();
  }
  var pendientesSeg = [];
  function filtrarSeg(f) {
    var caja = d.getElementById('isLista'); if (!caja) return;
    var lista = pendientesSeg.filter(function (x) { return f === 'todos' || !f || x.tipo === f; });
    caja.innerHTML = lista.length ? lista.map(function (x, i) {
      return '<div class="iasyn-fila"><div class="iasyn-fila-texto"><b>' + esc(x.nombre) + '</b><small>' + esc(x.detalle) + '</small></div>' +
        '<span class="iasyn-etiqueta ' + (x.enviado ? 'ok' : 'pend') + '">' + (x.enviado ? 'Enviado' : esc(x.etiqueta)) + '</span>' +
        '<button type="button" class="btn-auro btn-sm" data-i="' + pendientesSeg.indexOf(x) + '"' + (x.telefono ? '' : ' disabled title="Sin teléfono"') + '><i class="bi bi-whatsapp me-1"></i> Enviar</button></div>';
    }).join('') : '<div class="iasyn-vacio">No hay seguimientos pendientes. ¡Todo al día!</div>';
    caja.querySelectorAll('button[data-i]').forEach(function (b) { b.onclick = function () { enviarSeg(pendientesSeg[Number(b.getAttribute('data-i'))], b); }; });
  }
  async function cargarSeguimiento() {
    var caja = d.getElementById('isLista'); if (!caja) return;
    caja.innerHTML = '<div class="iasyn-vacio">Buscando pendientes…</div>';
    try {
      var res = await Promise.all([get('listarCitas').catch(function () { return []; }), get('listarSeguimientos').catch(function () { return []; }), get('listarProcedimientos').catch(function () { return []; })]);
      var pacientes = []; try { pacientes = (typeof patients !== 'undefined' && Array.isArray(patients)) ? patients : []; } catch (_e) {} // eslint-disable-line no-undef
      var porId = {}; pacientes.forEach(function (p) { porId[txt(p.id_paciente || p.id)] = p; });
      var h = hoy(), limite = new Date(); limite.setDate(limite.getDate() + 3);
      var lim = limite.getFullYear() + '-' + ('0' + (limite.getMonth() + 1)).slice(-2) + '-' + ('0' + limite.getDate()).slice(-2);
      var enviados = {};
      filas(res[1]).forEach(function (s) { if (/enviad/i.test(txt(s.estado)) && txt(s.id_cita)) enviados['c' + txt(s.id_cita)] = 1; if (/enviad/i.test(txt(s.estado)) && txt(s.id_procedimiento)) enviados['p' + txt(s.id_procedimiento)] = 1; });
      var lista = [];
      filas(res[0]).forEach(function (c) {
        var f = txt(c.fecha_cita).slice(0, 10);
        if (!f || f < h || f > lim || /cancel|anulad|atendid|cerrad/i.test(txt(c.estado_cita))) return;
        var p = porId[txt(c.id_paciente)] || {};
        lista.push({ tipo: 'cita', etiqueta: 'Por confirmar', id_cita: c.id_cita, id_paciente: c.id_paciente, id_medico: c.id_medico, nombre: txt(c.nombre_paciente || ((p.nombres || '') + ' ' + (p.apellidos || ''))),
          telefono: txt(c.whatsapp || c.telefono || p.whatsapp || p.telefono), enviado: !!enviados['c' + txt(c.id_cita)],
          detalle: 'Cita ' + fechaCorta(f) + ' ' + txt(c.hora_inicio).slice(-8, -3).replace(/^\s+/, '') + ' · ' + txt(c.nombre_medico),
          mensaje: 'Hola {n}, le recordamos su cita el ' + fechaCorta(f) + ' en ' + (centro().nombre_clinica || 'nuestro consultorio') + '. ¿Nos confirma su asistencia? Gracias.' });
      });
      filas(res[1]).forEach(function (s) {
        var f = txt(s.fecha_proximo_contacto).slice(0, 10);
        if (!f || f > lim || /enviad|cerrad|complet/i.test(txt(s.estado))) return;
        var p = porId[txt(s.id_paciente)] || {};
        lista.push({ tipo: 'control', etiqueta: f < h ? 'Atrasado' : 'Próximo', id_seguimiento: s.id_seguimiento, id_paciente: s.id_paciente, id_medico: s.id_medico,
          nombre: txt((p.nombres || '') + ' ' + (p.apellidos || '')) || 'Paciente', telefono: txt(p.whatsapp || p.telefono),
          detalle: 'Control ' + fechaCorta(f) + (s.tipo_seguimiento ? ' · ' + txt(s.tipo_seguimiento) : ''),
          mensaje: 'Hola {n}, le escribimos de ' + (centro().nombre_clinica || 'su consultorio') + ' para su control. ¿Cómo se ha sentido? Podemos agendar su cita.' });
      });
      filas(res[2]).forEach(function (pr) {
        var f = txt(pr.fecha_procedimiento).slice(0, 10); if (!f) return;
        var dia = new Date(f + 'T12:00:00'); dia.setDate(dia.getDate() + 7);
        var c7 = dia.getFullYear() + '-' + ('0' + (dia.getMonth() + 1)).slice(-2) + '-' + ('0' + dia.getDate()).slice(-2);
        if (c7 < h || c7 > lim || enviados['p' + txt(pr.id_procedimiento)]) return;
        var p = porId[txt(pr.id_paciente)] || {};
        lista.push({ tipo: 'post', etiqueta: 'Control 7 días', id_procedimiento: pr.id_procedimiento, id_paciente: pr.id_paciente, id_medico: pr.id_medico,
          nombre: txt((p.nombres || '') + ' ' + (p.apellidos || '')) || 'Paciente', telefono: txt(p.whatsapp || p.telefono),
          detalle: txt(pr.nombre_procedimiento || pr.tipo_procedimiento) + ' del ' + fechaCorta(f),
          mensaje: 'Hola {n}, ya pasó una semana de su ' + txt(pr.nombre_procedimiento || 'procedimiento') + '. ¿Cómo va su recuperación? Si tiene alguna molestia, escríbanos.' });
      });
      pendientesSeg = lista;
      filtrarSeg((d.querySelector('#seguimiento .iasyn-tabs button.activo') || {}).getAttribute ? d.querySelector('#seguimiento .iasyn-tabs button.activo').getAttribute('data-f') : 'todos');
    } catch (e) { caja.innerHTML = '<div class="iasyn-vacio">No se pudo cargar. Revise su conexión.</div>'; }
  }
  async function enviarSeg(x, btn) {
    if (!x || !x.telefono) return;
    var nombre = txt(x.nombre).split(' ')[0] || '';
    var texto = x.mensaje.replace('{n}', nombre);
    w.open('https://wa.me/' + telefonoWa(x.telefono) + '?text=' + encodeURIComponent(texto), '_blank', 'noopener');
    var ok = await (w.iasynConfirmar ? w.iasynConfirmar('¿Se envió el mensaje por WhatsApp?', { si: 'Sí, marcar enviado', no: 'Todavía no' }) : Promise.resolve(confirm('¿Se envió el mensaje?')));
    if (!ok) return;
    deshabilitar(btn, true, 'Marcando…');
    try {
      var ahora = new Date();
      var datos = { id_paciente: x.id_paciente, id_medico: x.id_medico || '', id_cita: x.id_cita || '', id_procedimiento: x.id_procedimiento || '',
        fecha_seguimiento: hoy(), tipo_seguimiento: x.tipo === 'cita' ? 'Recordatorio de cita' : (x.tipo === 'post' ? 'Post-procedimiento' : 'Control'),
        canal_contacto: 'WhatsApp', estado: 'Enviado', enviado_en: hoy() + ' ' + ('0' + ahora.getHours()).slice(-2) + ':' + ('0' + ahora.getMinutes()).slice(-2), observaciones: texto };
      if (x.id_seguimiento) await post('editarSeguimiento', Object.assign({ id_seguimiento: x.id_seguimiento }, datos));
      else await post('guardarSeguimiento', datos);
      x.enviado = true; notificar('Marcado como enviado.', 'ok');
      filtrarSeg(d.querySelector('#seguimiento .iasyn-tabs button.activo').getAttribute('data-f'));
    } catch (e) { aviso(e.message, 'error'); deshabilitar(btn, false); }
  }

  /* ======================= MÉDICOS ======================= */
  async function pintarMedicos() {
    var m = montaje('medicos', 'iasyn-med'); if (!m) return;
    m.innerHTML = '<div class="d-flex gap-2 flex-wrap mb-3"><a class="btn-auro" href="configuracion.html#medicos"><i class="bi bi-person-plus me-1"></i> Agregar o editar médicos</a>' +
      '<a class="btn-soft" href="configuracion.html#horarios"><i class="bi bi-calendar-week me-1"></i> Horarios</a><a class="btn-soft" href="configuracion.html#servicios"><i class="bi bi-list-check me-1"></i> Servicios</a></div><div id="imLista" class="iasyn-modulo-grid"><div class="iasyn-vacio">Cargando equipo…</div></div>';
    try {
      var lista = filas(await get('listarMedicos'));
      var caja = d.getElementById('imLista');
      caja.innerHTML = lista.length ? lista.map(function (x) {
        var activo = !/inact|baja/i.test(txt(x.estado));
        return '<div class="iasyn-tarjeta-acceso"><i class="bi bi-person-badge"></i><div><b>' + esc(((x.nombres || '') + ' ' + (x.apellidos || '')).trim() || x.nombre || 'Médico') + '</b>' +
          '<small>' + esc(x.especialidad_principal || x.especialidad || '') + '</small><br><span class="iasyn-etiqueta ' + (activo ? 'ok' : 'pend') + '">' + (activo ? 'Activo' : 'Inactivo') + '</span></div></div>';
      }).join('') : '<div class="iasyn-vacio">Aún no hay médicos registrados. Use «Agregar o editar médicos».</div>';
    } catch (e) { d.getElementById('imLista').innerHTML = '<div class="iasyn-vacio">No se pudo cargar el equipo. Revise su conexión.</div>'; }
  }

  /* ======================= CONFIGURACIÓN + RESPALDO ======================= */
  function esAdmin() { return /ADMIN/i.test(txt(sesion().rol)); }
  function pintarConfiguracion() {
    var m = montaje('configuracion', 'iasyn-cfg'); if (!m || m.dataset.listo) return;
    m.dataset.listo = '1';
    var accesos = [
      ['centro', 'bi-hospital', 'Centro médico', 'Nombre, logo, colores y datos'], ['medicos', 'bi-person-badge', 'Médicos', 'Equipo y firmas'],
      ['servicios', 'bi-list-check', 'Servicios', 'Consultas y precios'], ['horarios', 'bi-calendar-week', 'Horarios', 'Disponibilidad de agenda'],
      ['finanzas', 'bi-cash-coin', 'Finanzas', 'Caja y reportes'], ['usuarios', 'bi-people', 'Usuarios', 'Accesos y permisos'],
      ['bitacora', 'bi-journal-text', 'Bitácora', 'Quién hizo qué'], ['auditoria', 'bi-shield-check', 'Auditoría clínica', 'Correcciones registradas']
    ];
    m.innerHTML = '<div class="iasyn-modulo-grid">' + accesos.map(function (a) {
      return '<a class="iasyn-tarjeta-acceso" href="configuracion.html#' + a[0] + '"><i class="bi ' + a[1] + '"></i><div><b>' + a[2] + '</b><small>' + a[3] + '</small></div></a>';
    }).join('') + '</div>' +
    htmlRespaldo() +
    (esAdmin() ? '<div class="cardx p-4 mt-3"><h5 class="fw-bold"><i class="bi bi-file-earmark-text me-1"></i> Plantillas de consentimiento</h5>' +
      '<p class="text-muted mb-2">Agregue sus propios textos. Puede usar {paciente}, {documento}, {medico}, {centro}, {procedimiento}, {zona} y {fecha}.</p>' +
      '<div class="row g-2">' + campo('ipcNombre', 'Nombre de la plantilla', 'text', 'placeholder="Ej. Toxina botulínica"', 'col-md-4') + campo('ipcTexto', 'Texto', 'area', 'rows="5"', 'col-md-8') + '</div>' +
      '<div class="d-flex gap-2 mt-2"><button type="button" class="btn-auro" id="ipcGuardar">Guardar plantilla</button></div><div id="ipcLista" class="iasyn-lista mt-3"></div></div>' : '');
    if (!esAdmin()) return;
    conectarRespaldo();
    d.getElementById('ipcGuardar').onclick = guardarPlantilla;
    listarPlantillas();
  }
  /* 2.5.0 · El panel de Respaldo es uno solo: sale en la Configuración del ERP y en
     configuracion.html (la configuración completa), siempre solo para el administrador. */
  function htmlRespaldo() {
    return '<div class="cardx p-4 mt-3"><h5 class="fw-bold"><i class="bi bi-cloud-arrow-down me-1"></i> Respaldo</h5>' +
    (esAdmin()
      ? '<p class="text-muted mb-2">Cada día se guarda una copia automática en la carpeta «Respaldos IASYN» de su Google Drive (se conservan las últimas 30).</p>' +
        '<div id="irAviso"></div>' +
        '<div id="irEstado" class="iasyn-fila mb-2"><div class="iasyn-fila-texto"><b>Respaldo automático</b><small>Consultando estado…</small></div></div>' +
        '<div class="d-flex gap-2 flex-wrap mb-2"><button type="button" class="btn-auro" id="irActivar"><i class="bi bi-shield-check me-1"></i> Activar respaldo automático</button>' +
        '<button type="button" class="btn-soft" id="irApagar"><i class="bi bi-pause-circle me-1"></i> Apagar respaldo</button></div>' +
        '<div class="d-flex gap-2 flex-wrap"><button type="button" class="btn-auro" id="irExcel"><i class="bi bi-file-earmark-excel me-1"></i> Descargar respaldo en Excel</button>' +
        '<button type="button" class="btn-soft" id="irAhora"><i class="bi bi-arrow-repeat me-1"></i> Hacer respaldo ahora</button>' +
        '<button type="button" class="btn-soft" id="irVer"><i class="bi bi-list-ul me-1"></i> Ver respaldos</button></div><div id="irLista" class="iasyn-lista mt-3"></div>' +
        '<details class="iasyn-recuperar mt-3"><summary><i class="bi bi-life-preserver me-1"></i> ¿Cómo recuperar un respaldo?</summary><ol>' +
        '<li>Pulse «Ver respaldos» y abra la copia de la fecha que necesita (se abre en Google Drive).</li>' +
        '<li>Busque en esa copia la pestaña y los datos que se perdieron (por ejemplo «pacientes» o «recetas»).</li>' +
        '<li>Cópielos a mano a la hoja de trabajo del sistema, o pida ayuda a soporte antes de tocar nada.</li>' +
        '<li>El sistema <b>nunca</b> restaura solo: así no se pisa información nueva por error.</li></ol></details>'
      : (esPruebaRespaldo() ? muestraRespaldo() : '<div class="iasyn-vacio">El respaldo solo lo maneja el administrador del centro.</div>')) +
    '</div>';
  }
  /* 2.24.0 · En la PRUEBA (?prueba) quien mira el sistema ve cómo es el respaldo,
     con botones de muestra que no hacen nada. En una clínica real nada cambia. */
  function esPruebaRespaldo() { try { return !!(w.IASYN_CONFIG && w.IASYN_CONFIG.modoPrueba); } catch (_e) { return false; } }
  function muestraRespaldo() {
    var b = function (cls, ico, t) { return '<button type="button" class="' + cls + '" disabled aria-disabled="true" style="opacity:.75;cursor:not-allowed"><i class="bi ' + ico + ' me-1"></i> ' + t + '</button>'; };
    return '<p class="mb-2"><span style="display:inline-block;background:#fef3c7;color:#92400e;border:1px solid #fde68a;border-radius:999px;padding:2px 10px;font-size:12.5px;font-weight:700">Vista de muestra · en su clínica lo maneja el administrador</span></p>' +
      '<p class="text-muted mb-2">Cada día se guarda una copia automática en la carpeta «Respaldos IASYN» de su Google Drive (se conservan las últimas 30).</p>' +
      '<div class="iasyn-fila mb-2"><div class="iasyn-fila-texto"><b>Respaldo automático</b><small>Activo · última copia hoy 03:00 (ejemplo)</small></div></div>' +
      '<div class="d-flex gap-2 flex-wrap mb-2">' + b('btn-auro', 'bi-shield-check', 'Activar respaldo automático') + b('btn-soft', 'bi-pause-circle', 'Apagar respaldo') + '</div>' +
      '<div class="d-flex gap-2 flex-wrap">' + b('btn-auro', 'bi-file-earmark-excel', 'Descargar respaldo en Excel') + b('btn-soft', 'bi-arrow-repeat', 'Hacer respaldo ahora') + b('btn-soft', 'bi-list-ul', 'Ver respaldos') + '</div>';
  }
  w.iasynPanelRespaldo = function (contenedor) {
    if (!contenedor || contenedor.dataset.iasynRespaldo) return;
    contenedor.dataset.iasynRespaldo = '1';
    contenedor.innerHTML = htmlRespaldo();
    if (esAdmin()) conectarRespaldo();
  };
  function conectarRespaldo() {
    d.getElementById('irExcel').onclick = async function (e) {
      var b = e.currentTarget; deshabilitar(b, true, 'Preparando…');
      try {
        var r = await post('iasynRespaldoExcel', {});
        /* 2.4.0: con SCRIB 24 el archivo llega directo (la ventana nueva tras esperar
           la podía bloquear el navegador). Con SCRIB 23 se abre el enlace como antes. */
        if (r.base64) { bajarBase64(r); notificar('Respaldo en Excel descargado.', 'ok'); }
        else {
          var v = w.open(r.descarga || r.url, '_blank', 'noopener');
          if (v) notificar('Respaldo listo.', 'ok');
          else aviso('El Excel está listo en su Drive, carpeta «Respaldos IASYN». Permita ventanas emergentes para abrirlo directo.', 'aviso');
        }
        estadoRespaldo();
      }
      catch (err) { aviso(err.message, 'error'); } finally { deshabilitar(b, false); }
    };
    d.getElementById('irAhora').onclick = async function (e) {
      var b = e.currentTarget; deshabilitar(b, true, 'Copiando…');
      try { await post('iasynRespaldoAhora', {}); notificar('Respaldo creado.', 'ok'); verRespaldos(); estadoRespaldo(); }
      catch (err) { aviso(err.message, 'error'); } finally { deshabilitar(b, false); }
    };
    d.getElementById('irVer').onclick = verRespaldos;
    d.getElementById('irActivar').onclick = async function (e) {
      var b = e.currentTarget; deshabilitar(b, true, 'Activando…');
      try { var r = await post('iasynActivarRespaldo', {}); pintarEstadoRespaldo(r); notificar(r.activo ? 'Respaldo automático activado.' : r.message, r.activo ? 'ok' : 'aviso'); }
      catch (err) { aviso(/acción|accion|reconoc/i.test(err.message) ? 'Falta pegar el SCRIB 24 en el script para usar este botón.' : err.message, 'error'); }
      finally { deshabilitar(b, false); }
    };
    d.getElementById('irApagar').onclick = async function (e) {
      var ok = await w.iasynSiNo('¿Apagar el respaldo automático?\n\nLos respaldos ya hechos se conservan en su Drive.', { si: 'Apagar', no: 'Dejar encendido', tipo: 'aviso' });
      if (!ok) return;
      var b = e.currentTarget; deshabilitar(b, true, 'Apagando…');
      try { var r = await post('iasynApagarRespaldo', {}); pintarEstadoRespaldo(r); notificar('Respaldo automático apagado.', 'aviso'); }
      catch (err) { aviso(err.message, 'error'); } finally { deshabilitar(b, false); }
    };
    estadoRespaldo();
  }
  function pintarEstadoRespaldo(r) {
    var caja = d.getElementById('irEstado'); if (!caja || !r) return;
    var activo = !!r.activo;
    var partes = [activo ? 'Encendido · todos los días a las ' + (r.hora || '2 a. m.') : 'Apagado'];
    partes.push(r.ultimo_respaldo ? 'Último respaldo: ' + r.ultimo_respaldo : 'Aún no hay respaldo automático');
    if (r.ultimo_excel) partes.push('Último Excel: ' + r.ultimo_excel);
    caja.innerHTML = '<div class="iasyn-fila-texto"><b>Respaldo automático</b><small>' + esc(partes.join(' · ')) + '</small></div>' +
      '<span class="iasyn-etiqueta ' + (activo ? 'ok' : 'pend') + '">' + (activo ? 'Activo' : 'Apagado') + '</span>' +
      (r.carpeta_url ? '<a class="btn-soft btn-sm" target="_blank" rel="noopener" href="' + esc(r.carpeta_url) + '">Abrir carpeta</a>' : '');
    /* 2.5.0 · Avisos: último respaldo con más de 2 días, o falló, y cuántas copias hay. */
    var cajaAviso = d.getElementById('irAviso');
    if (cajaAviso) {
      var avisos = [], m = txt(r.ultimo_respaldo).match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
      if (r.ultimo_error) avisos.push(['error', 'El último respaldo automático FALLÓ' + (r.ultimo_error_fecha ? ' (' + r.ultimo_error_fecha + ')' : '') + ': ' + r.ultimo_error + '. Pulse «Hacer respaldo ahora».']);
      if (activo && m) {
        var dias = Math.floor((Date.now() - new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)).getTime()) / 86400000);
        if (dias > 2) avisos.push(['aviso', 'El último respaldo tiene ' + dias + ' días. Revise que el respaldo automático siga funcionando o pulse «Hacer respaldo ahora».']);
      }
      if (!activo) avisos.push(['aviso', 'El respaldo automático está apagado: sus datos no se copian solos.']);
      if (typeof r.total === 'number') avisos.push(['info', 'Copias guardadas en su Drive: ' + r.total + '.']);
      cajaAviso.innerHTML = avisos.map(function (a) { return '<div class="iasyn-respaldo-aviso es-' + a[0] + '">' + esc(a[1]) + '</div>'; }).join('');
    }
    var bA = d.getElementById('irActivar'), bP = d.getElementById('irApagar');
    if (bA) bA.style.display = activo ? 'none' : '';
    if (bP) bP.style.display = activo ? '' : 'none';
  }
  async function estadoRespaldo() {
    var caja = d.getElementById('irEstado'); if (!caja) return;
    try { pintarEstadoRespaldo(await post('iasynEstadoRespaldo', {})); }
    catch (e) {
      caja.innerHTML = '<div class="iasyn-fila-texto"><b>Respaldo automático</b><small>' +
        esc(/acción|accion|reconoc/i.test(e.message) ? 'Para ver el estado falta pegar el SCRIB 24 en el script.' : 'No se pudo consultar: ' + e.message) + '</small></div>';
    }
  }
  async function verRespaldos() {
    var caja = d.getElementById('irLista'); if (!caja) return;
    caja.innerHTML = '<div class="iasyn-vacio">Cargando…</div>';
    try {
      var r = await post('iasynListarRespaldos', {});
      var l = r.respaldos || [];
      caja.innerHTML = l.length ? l.map(function (x) { return '<div class="iasyn-fila"><div class="iasyn-fila-texto"><b>' + esc(x.nombre) + '</b><small>' + esc(x.fecha) + ' · ' + esc(x.tipo) + '</small></div><a class="btn-soft btn-sm" target="_blank" rel="noopener" href="' + esc(x.url) + '">Abrir</a></div>'; }).join('')
        : '<div class="iasyn-vacio">Todavía no hay respaldos. El primero se hará esta noche.</div>';
    } catch (e) { caja.innerHTML = '<div class="iasyn-vacio">' + esc(e.message) + '</div>'; }
  }
  function plantillasPropias() {
    try { var raw = centro().plantillas_consentimiento; var l = raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : []; return Array.isArray(l) ? l : []; } catch (_e) { return []; }
  }
  /* 2.5.0: también se usa dentro de Consentimientos (prefijo «ica»); en Configuración, «ipc». */
  function listarPlantillasBase(pref) {
    var caja = d.getElementById(pref + 'Base'); if (!caja) return;
    var lista = plantillas().filter(function (p) { return p.clave; });
    caja.innerHTML = lista.map(function (p) {
      return '<div class="iasyn-fila"><div class="iasyn-fila-texto"><b>' + esc(p.nombre) + '</b><small>' + (p.ajustada ? 'Ajustada por usted' : 'Plantilla lista · revísela') + '</small></div>' +
        '<button type="button" class="btn-soft btn-sm" data-ajustar="' + esc(p.nombre) + '">Ajustar</button></div>';
    }).join('');
    caja.querySelectorAll('button[data-ajustar]').forEach(function (b) {
      b.onclick = function () {
        var p = plantillas().filter(function (x) { return x.nombre === b.getAttribute('data-ajustar'); })[0]; if (!p) return;
        var n = d.getElementById(pref + 'Nombre'), t = d.getElementById(pref + 'Texto');
        if (n) n.value = p.nombre; if (t) { t.value = p.texto; t.focus(); }
      };
    });
  }
  function listarPlantillas(pref) {
    pref = typeof pref === 'string' ? pref : 'ipc';
    var caja = d.getElementById(pref + 'Lista'); if (!caja) return;
    var l = plantillasPropias();
    caja.innerHTML = l.length ? l.map(function (p, i) { return '<div class="iasyn-fila"><div class="iasyn-fila-texto"><b>' + esc(p.nombre) + '</b><small>' + esc(String(p.texto).slice(0, 90)) + '…</small></div><button type="button" class="btn-soft btn-sm" data-q="' + i + '">Quitar</button></div>'; }).join('')
      : '<div class="iasyn-vacio">Aún no tiene plantillas propias (se usan las plantillas listas).</div>';
    caja.querySelectorAll('button[data-q]').forEach(function (b) {
      b.onclick = async function () {
        if (!(await w.iasynConfirmar('¿Quitar esta plantilla?', { si: 'Quitar' }))) return;
        var l2 = plantillasPropias(); l2.splice(Number(b.getAttribute('data-q')), 1); await grabarPlantillas(l2, pref);
      };
    });
  }
  async function grabarPlantillas(lista, pref) {
    var valor = JSON.stringify(lista);
    await post('editarConfiguracion', { clave: 'plantillas_consentimiento', valor: valor, descripcion: 'Plantillas de consentimiento (IASYN)', modulo: 'centro_medico', tipo_dato: 'json' });
    try { var c = w.auroConfiguracionCentro || {}; if (c.datos) c.datos.plantillas_consentimiento = valor; else c.plantillas_consentimiento = valor; } catch (_e) {}
    notificar('Plantillas guardadas.', 'ok');
    listarPlantillas('ipc'); listarPlantillas('ica'); listarPlantillasBase('ica');
    /* La lista de la pantalla de firma se actualiza al momento. */
    var sel = d.getElementById('icPlantilla');
    if (sel) { var actual = sel.value; sel.innerHTML = plantillas().map(function (p, i) { return '<option value="' + i + '">' + esc(p.nombre) + '</option>'; }).join(''); sel.value = actual; }
  }
  async function guardarPlantilla(pref) {
    pref = typeof pref === 'string' ? pref : 'ipc';
    var n = val(pref + 'Nombre'), t = val(pref + 'Texto');
    if (!n || t.length < 20) { aviso('Escriba el nombre y un texto de al menos 20 letras.', 'aviso'); return; }
    /* Mismo nombre que una propia: se reemplaza (no se duplica). */
    var l = plantillasPropias().filter(function (p) { return normaliza(p.nombre) !== normaliza(n); });
    l.push({ id: 'p' + Date.now(), nombre: n, texto: t });
    try { await grabarPlantillas(l, pref); limpiar([pref + 'Nombre', pref + 'Texto']); } catch (e) { aviso(e.message, 'error'); }
  }

  /* ======================= ESTÉTICA Y BIOIMPEDANCIA ======================= */
  function reemplazarFormulario(idSec, html) {
    var s = seccion(idSec); if (!s) return null;
    var card = s.querySelector('.cardx'); if (!card) return null;
    if (card.dataset.iasynListo) return card;
    card.dataset.iasynListo = '1';
    var viejo = card.querySelector('.row.g-3');
    var cont = d.createElement('div'); cont.innerHTML = html;
    if (viejo) { viejo.style.display = 'none'; viejo.setAttribute('aria-hidden', 'true'); viejo.parentNode.insertBefore(cont, viejo.nextSibling); }
    else card.appendChild(cont);
    var btn = card.querySelector('.section-head .btn-auro');
    if (btn) btn.style.display = 'none';
    return card;
  }
  function pintarEstetica() {
    var card = reemplazarFormulario('estetica',
      '<div class="row g-3">' +
        '<div class="col-md-4"><label class="form-label fw-bold" for="ieTipo">Tipo de evaluación</label><select id="ieTipo" class="form-select"><option>Facial</option><option>Corporal</option><option>Íntima</option><option>Capilar</option></select></div>' +
        campo('ieZona', 'Zona de tratamiento') + campo('ieFototipo', 'Fototipo de piel', 'text', 'placeholder="I a VI"') +
        campo('ieMotivo', 'Motivo estético', 'area', '', 'col-md-6') + campo('ieEval', 'Evaluación clínica', 'area', '', 'col-md-6') +
        campo('ieContra', 'Contraindicaciones', 'area', '', 'col-md-6') + campo('ieProc', 'Procedimiento sugerido', 'area', '', 'col-md-6') +
        campo('ieSesiones', 'Plan de sesiones', 'text', 'placeholder="Ej. 3 sesiones cada 4 semanas"') + campo('ieControl', 'Próximo control', 'date') +
        campo('ieRec', 'Recomendaciones', 'area', '', 'col-md-12') +
      '</div><div class="d-flex gap-2 mt-3"><button type="button" class="btn-auro" id="ieGuardar"><i class="bi bi-save me-1"></i> Guardar evaluación</button></div>' +
      '<h6 class="fw-bold mt-4 mb-2">Evaluaciones anteriores</h6><div id="ieLista" class="iasyn-lista"></div>');
    if (!card) return;
    var b = d.getElementById('ieGuardar');
    if (b && !b.onclick) b.onclick = async function (e) {
      var c = exigirPaciente(); if (!c) return;
      var bt = e.currentTarget; deshabilitar(bt, true);
      try {
        await post('guardarEstetica', { id_paciente: c.id_paciente, id_historia: c.id_historia, id_medico: c.id_medico, fecha_atencion: hoy(),
          motivo_estetico: val('ieTipo') + (val('ieMotivo') ? ' · ' + val('ieMotivo') : ''), zona_tratamiento: val('ieZona'), fototipo_piel: val('ieFototipo'),
          evaluacion_clinica: val('ieEval'), contraindicaciones: val('ieContra'), procedimiento_sugerido: val('ieProc'), plan_sesiones: val('ieSesiones'),
          recomendaciones: val('ieRec'), proximo_control: val('ieControl'), estado: 'Activo' });
        notificar('Evaluación guardada.', 'ok');
        limpiar(['ieMotivo', 'ieEval', 'ieContra', 'ieProc', 'ieSesiones', 'ieRec', 'ieControl']);
        listarModulo('listarEstetica', 'ieLista', function (x) { return [fechaCorta(x.fecha_atencion), x.zona_tratamiento, x.procedimiento_sugerido].filter(Boolean).join(' · '); }, 'motivo_estetico', 'fecha_atencion');
      } catch (err) { aviso(err.message, 'error'); } finally { deshabilitar(bt, false); }
    };
    listarModulo('listarEstetica', 'ieLista', function (x) { return [fechaCorta(x.fecha_atencion), x.zona_tratamiento, x.procedimiento_sugerido].filter(Boolean).join(' · '); }, 'motivo_estetico', 'fecha_atencion');
  }
  function pintarBio() {
    var card = reemplazarFormulario('bioimpedancia',
      '<div class="row g-3">' +
        campo('ibPeso', 'Peso (kg)', 'number', 'step="0.1" inputmode="decimal"', 'col-md-2') + campo('ibTalla', 'Talla (cm)', 'number', 'step="0.1" inputmode="decimal"', 'col-md-2') +
        campo('ibImc', 'IMC', 'text', 'readonly', 'col-md-2') + campo('ibGrasa', '% grasa', 'number', 'step="0.1"', 'col-md-2') +
        campo('ibMusculo', 'Masa muscular (kg)', 'number', 'step="0.1"', 'col-md-2') + campo('ibAgua', '% agua', 'number', 'step="0.1"', 'col-md-2') +
        campo('ibVisceral', 'Grasa visceral', 'number', 'step="1"', 'col-md-2') + campo('ibCintura', 'Cintura (cm)', 'number', 'step="0.1"', 'col-md-2') +
        campo('ibCadera', 'Cadera (cm)', 'number', 'step="0.1"', 'col-md-2') + campo('ibIcc', 'Cintura/cadera', 'text', 'readonly', 'col-md-2') +
        campo('ibMetab', 'Metabolismo basal', 'number', 'step="1"', 'col-md-2') + campo('ibEquipo', 'Equipo', 'text', '', 'col-md-2') +
        campo('ibObj', 'Objetivo', 'area', 'rows="2"', 'col-md-6') + campo('ibObs', 'Interpretación / observaciones', 'area', 'rows="2"', 'col-md-6') +
      '</div><div class="d-flex gap-2 mt-3"><button type="button" class="btn-auro" id="ibGuardar"><i class="bi bi-save me-1"></i> Guardar medición</button></div>' +
      '<h6 class="fw-bold mt-4 mb-2">Evolución</h6><div id="ibLista" class="iasyn-lista"></div>');
    if (!card) return;
    var calc = function () {
      var p = parseFloat(val('ibPeso')), t = parseFloat(val('ibTalla')) / 100, ci = parseFloat(val('ibCintura')), ca = parseFloat(val('ibCadera'));
      d.getElementById('ibImc').value = (p > 0 && t > 0) ? (p / (t * t)).toFixed(1) : '';
      d.getElementById('ibIcc').value = (ci > 0 && ca > 0) ? (ci / ca).toFixed(2) : '';
    };
    ['ibPeso', 'ibTalla', 'ibCintura', 'ibCadera'].forEach(function (id) { d.getElementById(id).addEventListener('input', calc); });
    var b = d.getElementById('ibGuardar');
    if (b && !b.onclick) b.onclick = async function (e) {
      var c = exigirPaciente(); if (!c) return;
      if (!val('ibPeso')) { aviso('Escriba al menos el peso.', 'aviso'); return; }
      var bt = e.currentTarget; deshabilitar(bt, true);
      try {
        await post('guardarBioimpedancia', { id_paciente: c.id_paciente, id_historia: c.id_historia, id_medico: c.id_medico, fecha_medicion: hoy(),
          peso_kg: val('ibPeso'), talla_cm: val('ibTalla'), imc: val('ibImc'), porcentaje_grasa: val('ibGrasa'), masa_muscular_kg: val('ibMusculo'),
          agua_corporal_porcentaje: val('ibAgua'), grasa_visceral: val('ibVisceral'), metabolismo_basal: val('ibMetab'),
          circunferencia_abdominal_cm: val('ibCintura'), circunferencia_cadera_cm: val('ibCadera'), indice_cintura_cadera: val('ibIcc'),
          equipo_utilizado: val('ibEquipo'), objetivo: val('ibObj'), interpretacion: val('ibObs') });
        notificar('Medición guardada.', 'ok');
        listarBio();
      } catch (err) { aviso(err.message, 'error'); } finally { deshabilitar(bt, false); }
    };
    listarBio();
  }
  function listarBio() {
    listarModulo('listarBioimpedancia', 'ibLista', function (x, ant) {
      var dif = ant && txt(ant.peso_kg) && txt(x.peso_kg) ? (parseFloat(x.peso_kg) - parseFloat(ant.peso_kg)) : null;
      return [fechaCorta(x.fecha_medicion), x.peso_kg ? x.peso_kg + ' kg' + (dif !== null && !isNaN(dif) ? ' (' + (dif > 0 ? '+' : '') + dif.toFixed(1) + ')' : '') : '', x.imc ? 'IMC ' + x.imc : '', x.porcentaje_grasa ? x.porcentaje_grasa + '% grasa' : '', x.circunferencia_abdominal_cm ? 'Cintura ' + x.circunferencia_abdominal_cm + ' cm' : ''].filter(Boolean).join(' · ');
    }, null, 'fecha_medicion');
  }
  async function listarModulo(accion, idCaja, linea, campoTitulo, campoFecha) {
    var caja = d.getElementById(idCaja); if (!caja) return;
    var c = contexto();
    if (!c.id_paciente) { caja.innerHTML = '<div class="iasyn-vacio">Seleccione un paciente para ver su historial.</div>'; return; }
    caja.innerHTML = '<div class="iasyn-vacio">Cargando…</div>';
    try {
      var l = filas(await get(accion)).filter(function (x) { return txt(x.id_paciente) === c.id_paciente; })
        .sort(function (a, b) { return txt(b[campoFecha] || b.creado_en).localeCompare(txt(a[campoFecha] || a.creado_en)); });
      caja.innerHTML = l.length ? l.map(function (x, i) {
        return '<div class="iasyn-fila"><div class="iasyn-fila-texto"><b>' + esc(campoTitulo ? (x[campoTitulo] || 'Registro') : fechaCorta(x[campoFecha])) + '</b><small>' + esc(linea(x, l[i + 1])) + '</small></div></div>';
      }).join('') : '<div class="iasyn-vacio">Sin registros anteriores para este paciente.</div>';
    } catch (e) { caja.innerHTML = '<div class="iasyn-vacio">No se pudo cargar. Revise su conexión.</div>'; }
  }

  /* ======================= VISTA INTEGRAL: DESCARGAR FIRMADOS (lista 24) ======================= */
  function idAtencionActiva() {
    try { if (typeof w.getIdAtencionActiva === 'function') return txt(w.getIdAtencionActiva()); } catch (_e) {}
    return contexto().id_atencion;
  }
  function bajarBase64(r) {
    var bin = atob(r.base64), arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    var url = URL.createObjectURL(new Blob([arr], { type: r.mime || 'application/octet-stream' }));
    var a = d.createElement('a'); a.href = url; a.download = r.nombre || 'documento.pdf';
    d.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  async function descargar(ids, btn, idAt) {
    deshabilitar(btn, true, 'Descargando…');
    try { bajarBase64(await post('iasynDescargarFirmados', { ids: ids, id_atencion: idAt })); notificar('Descarga lista.', 'ok'); }
    catch (e) { aviso(e.message, 'error'); } finally { deshabilitar(btn, false); }
  }
  /* 2.5.0 · Documentos firmados: barra discreta «Documentos firmados (N)» que se abre,
     con «Ver» (PDF en pantalla) y «Descargar». Además, cada documento de la vista
     (receta, recomendación, certificado, orden) lleva su sello: «Firmado ✓» con
     Ver/Descargar, o «Pendiente de firma». Solo cambia lo que se ve. */
  var NOMBRES_DOC = { RECETA: 'Receta', CERTIFICADO: 'Certificado', RECOMENDACION: 'Recomendaciones', ORDEN_MEDICA: 'Orden médica' };
  function nombreDoc(t) { t = txt(t).toUpperCase(); return NOMBRES_DOC[t] || txt(t).replace(/_/g, ' ').toLowerCase(); }
  function fechaFirma(x) {
    var f = txt(x.firmado_en || x.fecha_firma || x.actualizado_en || x.creado_en);
    var m = f.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
    return m ? m[3] + '/' + m[2] + '/' + m[1] + (m[4] ? ' ' + m[4] + ':' + m[5] : '') : f;
  }
  function firmadoPara(lista, marca) {
    var p = txt(marca).split('|'), tipo = txt(p[0]).toUpperCase(), id = txt(p[1]), version = txt(p[2]);
    if (!tipo || !id) return null;
    var hall = (lista || []).filter(function (x) {
      if (txt(x.tipo_documento).toUpperCase() !== tipo) return false;
      if ([x.id_documento_origen, x.id_receta, x.id_certificado, x.id_recomendacion].map(txt).indexOf(id) === -1) return false;
      if (tipo === 'ORDEN_MEDICA' && version) {
        var v = txt(x.version_documento);
        if (!v) { try { v = txt((JSON.parse(txt(x.detalle_json) || '{}') || {}).version_documento); } catch (_e) { v = ''; } }
        if (v && Number(v) !== Number(version)) return false;
      }
      return true;
    });
    return hall.length ? hall[hall.length - 1] : null;   /* la firma más reciente */
  }
  async function verFirmado(x, btn, idAt) {
    var v = w.open('', '_blank');   /* se abre ya, para que el navegador no la bloquee */
    if (v) { try { v.opener = null; v.document.write('<p style="font-family:Arial;padding:24px;color:#475569">Abriendo el documento firmado…</p>'); } catch (_e) {} }
    deshabilitar(btn, true, 'Abriendo…');
    try {
      var r = await post('iasynDescargarFirmados', { ids: [x.drive_file_id], id_atencion: idAt });
      var bin = atob(r.base64), arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      var url = URL.createObjectURL(new Blob([arr], { type: 'application/pdf' }));
      if (v && !v.closed) v.location.href = url; else w.open(url, '_blank');
      setTimeout(function () { URL.revokeObjectURL(url); }, 120000);
    } catch (e) { try { if (v) v.close(); } catch (_e2) {} aviso(e.message, 'error'); } finally { deshabilitar(btn, false); }
  }
  function cssSellos() {
    if (d.getElementById('iasynSellosCSS')) return;
    var st = d.createElement('style'); st.id = 'iasynSellosCSS';
    st.textContent =
      '.iasyn-sello{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0 0 8px;font-size:12.5px}' +
      '.iasyn-sello-ok{display:inline-flex;align-items:center;gap:4px;background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;border-radius:999px;padding:2px 9px;font-weight:700}' +
      '.iasyn-sello-pend{display:inline-flex;align-items:center;gap:4px;background:#fffbeb;color:#92400e;border:1px solid #fde68a;border-radius:999px;padding:2px 9px;font-weight:700}' +
      '.iasyn-sello .btn-sm{padding:2px 9px;font-size:12px}' +
      '.iasyn-firmados-barra details{flex:1 1 auto;min-width:0}.iasyn-firmados-barra summary{cursor:pointer;list-style:none;display:inline-flex;align-items:center;gap:6px;color:#334155}' +
      '.iasyn-firmados-barra summary::-webkit-details-marker{display:none}' +
      '.iasyn-firmados-lista{display:flex;flex-direction:column;gap:4px;margin-top:6px}' +
      '.iasyn-firmados-fila{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:4px 0;border-top:1px solid #f1f5f9}.iasyn-firmados-fila span{flex:1 1 180px;min-width:0}' +
      '.iasyn-visor-firmado{display:none;margin:6px 0 4px}.iasyn-con-firmado>.iasyn-visor-firmado{display:block}' +
      '.iasyn-con-firmado>:not(.iasyn-sello):not(.iasyn-visor-firmado){display:none!important}' +
      '.iasyn-visor-firmado iframe{width:100%;height:min(1100px,140vw);border:1px solid #e2e8f0;border-radius:8px;background:#fff}' +
      '.iasyn-visor-medido .iasyn-visor-hoja{background:#fff;border:1px solid #e2e8f0;border-radius:8px;box-shadow:0 6px 18px rgba(15,23,42,.08);overflow:hidden;line-height:0}' +
      '.iasyn-visor-paginas{display:flex;flex-direction:column;gap:6px;background:#f1f5f9}.iasyn-visor-paginas canvas{display:block;width:100%;height:auto;background:#fff}' +
      '.iasyn-visor-mas{display:block;padding:6px 10px;color:#64748b;font-size:12px;line-height:1.3;background:#fff}' +
      '.iasyn-visor-medido iframe{display:block;width:100%;border:0;border-radius:0;background:#fff;max-height:none}' +
      '.iasyn-visor-cargando{padding:14px;color:#64748b;font-size:13px;border:1px dashed #cbd5e1;border-radius:8px;text-align:center}' +
      '@media print{.iasyn-sello button,.iasyn-firmados-barra{display:none!important}}';
    d.head.appendChild(st);
  }
  /* 2.5.3 · El documento FIRMADO se ve dentro de la vista integral (el PDF real con su
     QR y la firma), en lugar del borrador con la firma vacía. Se carga solo cuando el
     documento aparece en pantalla y se guarda mientras la página esté abierta.
     Botón «Ver borrador» para volver al texto. No cambia ningún dato ni el PDF. */
  var PDF_FIRMADOS = new Map();
  /* 2.6.0 · Tamaño real de la primera hoja del PDF (ancho/alto), para que el visor
     tome el alto del documento (la receta horizontal ya no deja espacio oscuro). */
  var PDF_MEDIDAS = new Map();
  var PDF_BYTES = new Map();
  /* 2.6.0 · pdf.js (Mozilla, en vendor/pdfjs) dibuja el PDF firmado como una hoja
     blanca del tamaño real. Se carga SOLO cuando aparece un firmado en pantalla.
     Si no carga, se usa el visor del navegador como antes. */
  var PDFJS = null;
  var BASE_MODULOS = (d.currentScript && d.currentScript.src) || d.baseURI;   /* carpeta de este archivo */
  function cargarPdfJs() {
    if (!PDFJS) {
      var base = function (f) { return new URL('vendor/pdfjs/' + f, BASE_MODULOS).href; };
      PDFJS = import(base('pdf.min.mjs')).then(function (lib) {
        lib.GlobalWorkerOptions.workerSrc = base('pdf.worker.min.mjs');
        return { lib: lib, fuentes: base('standard_fonts/') };
      }).catch(function (e) { PDFJS = null; throw e; });
    }
    return PDFJS;
  }
  async function dibujarPdfBlanco(caja, bytes) {
    var pj = await cargarPdfJs(), lib = pj.lib;
    var doc = await lib.getDocument({ data: bytes.slice(), standardFontDataUrl: pj.fuentes, isEvalSupported: false }).promise;
    var paginas = Math.min(doc.numPages, 6);
    var ancho = Math.max(caja.clientWidth || 600, 320);
    var dpr = Math.min(w.devicePixelRatio || 1, 2.5);
    var hojas = d.createElement('div'); hojas.className = 'iasyn-visor-paginas';
    for (var n = 1; n <= paginas; n++) {
      var pag = await doc.getPage(n);
      var v1 = pag.getViewport({ scale: 1 });
      var vp = pag.getViewport({ scale: (ancho * dpr) / v1.width });
      var lienzo = d.createElement('canvas');
      lienzo.width = Math.round(vp.width); lienzo.height = Math.round(vp.height);
      lienzo.setAttribute('aria-label', 'Documento firmado, página ' + n);
      var ctx = lienzo.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, lienzo.width, lienzo.height);
      await pag.render({ canvasContext: ctx, canvas: lienzo, viewport: vp, background: '#ffffff' }).promise;
      hojas.appendChild(lienzo);
    }
    if (doc.numPages > paginas) {
      var mas = d.createElement('small'); mas.className = 'iasyn-visor-mas';
      mas.textContent = 'El documento tiene ' + doc.numPages + ' páginas; use «Ver firmado» para verlo completo.';
      hojas.appendChild(mas);
    }
    try { doc.destroy(); } catch (_e) {}
    return hojas;
  }
  /* 2.6.1 · Páginas del PDF firmado como imágenes (para IMPRIMIR el documento real,
     con su QR y su firma, en la hoja oficial). Hasta 6 páginas por documento. */
  async function paginasPdfImagenes(bytes, anchoPx) {
    var pj = await cargarPdfJs(), lib = pj.lib;
    var doc = await lib.getDocument({ data: bytes.slice(), standardFontDataUrl: pj.fuentes, isEvalSupported: false }).promise;
    var salida = [];
    for (var n = 1; n <= Math.min(doc.numPages, 6); n++) {
      var pag = await doc.getPage(n);
      var v1 = pag.getViewport({ scale: 1 });
      var vp = pag.getViewport({ scale: anchoPx / v1.width });
      var cv = d.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
      var ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
      /* 2.6.3: intent «print» = no espera al ritmo de la pantalla. Con la ventana de
         impresión al frente, la pestaña de la vista queda oculta y Chrome pausaba el dibujo. */
      await pag.render({ canvasContext: ctx, canvas: cv, viewport: vp, background: '#ffffff', intent: 'print' }).promise;
      salida.push({ src: cv.toDataURL('image/jpeg', 0.85), horizontal: v1.width > v1.height });
    }
    try { doc.destroy(); } catch (_e) {}
    return salida;
  }
  /* En una COPIA del contenido: cada documento firmado se cambia por las páginas del
     PDF firmado real. Si algo falla, queda el texto con su sello (como antes). */
  /* 2.6.2 · Nunca se queda colgado: cada documento tiene un límite de tiempo
     (opciones.limiteMs, 20 s por defecto); si no llega, se imprime su texto con el
     sello. opciones.alAvanzar(listos, total) y opciones.sinEsperar() (true = imprimir ya). */
  async function firmadosComoPaginas(copia, lista, idAtGeneral, opciones) {
    opciones = opciones || {};
    var limite = Number(opciones.limiteMs) > 0 ? Number(opciones.limiteMs) : 20000;
    /* 2.6.3: los relojes los lleva la ventana de impresión (visible); los de la pestaña
       oculta Chrome los frena. */
    var rel = (opciones.reloj && !opciones.reloj.closed && typeof opciones.reloj.setTimeout === 'function') ? opciones.reloj : w;
    function enRato(fn, ms) { try { return rel.setTimeout(fn, ms); } catch (_e) { return setTimeout(fn, ms); } }
    var arts = Array.prototype.slice.call(copia.querySelectorAll('article[data-iasyn-doc]')).filter(function (art) {
      var x = firmadoPara(lista || [], art.getAttribute('data-iasyn-doc'));
      return x && txt(x.drive_file_id);
    });
    var total = arts.length, listos = 0;
    function avanzar() { try { if (typeof opciones.alAvanzar === 'function') opciones.alAvanzar(listos, total); } catch (_e) {} }
    avanzar();
    var corte = new Promise(function (res) {
      var t0 = Date.now();
      (function vigilar() {
        var parar = false;
        try { parar = typeof opciones.sinEsperar === 'function' && opciones.sinEsperar(); } catch (_e) {}
        if (parar || Date.now() - t0 > limite + 2000 * total || listos >= total) { res(); return; }
        enRato(vigilar, 250);
      })();
    });
    var trabajo = Promise.all(arts.map(async function (art) {
      var x = firmadoPara(lista || [], art.getAttribute('data-iasyn-doc'));
      var hecho = false;
      var tope = new Promise(function (res) { enRato(res, limite); });
      await Promise.race([tope, (async function () { await convertirFirmado(art, x, idAtGeneral); hecho = true; })().catch(function () {})]);
      listos++; avanzar();
      return hecho;
    }));
    await Promise.race([trabajo, corte]);
    marcarSeccionesJuntas(copia);
  }
  async function convertirFirmado(art, x, idAtGeneral) {
      if (!x || !txt(x.drive_file_id) || !art.isConnected && !art.parentNode) return;
      var marcaAt = art.closest ? art.closest('[data-iasyn-atencion]') : null;
      var idAt = (marcaAt && txt(marcaAt.getAttribute('data-iasyn-atencion'))) || idAtGeneral || idAtencionActiva();
      try {
        await pdfFirmadoUrl(x, idAt);
        var bytes = PDF_BYTES.get(txt(x.drive_file_id)); if (!bytes) return;
        var pags = await paginasPdfImagenes(bytes, 1240);
        if (!pags.length) return;
        var caja = d.createElement('div'); caja.className = 'ip-pdf-firmado';
        caja.innerHTML = '<div class="ip-pdf-sello">' + esc(nombreDoc(x.tipo_documento)) + ' · Firmado electrónicamente ✓ · ' + esc(fechaFirma(x)) + '</div>' +
          pags.map(function (p) { return '<img class="ip-pdf-pagina' + (p.horizontal ? ' es-horizontal' : '') + '" src="' + p.src + '" alt="Documento firmado">'; }).join('');
        if (art.parentNode) art.replaceWith(caja);
      } catch (e) { console.warn('IASYN: se imprime el texto del documento firmado.', e); }
  }
  /* 2.6.1 · Un título nunca queda solo al final de la hoja: si una sección tiene un
     solo documento, la sección completa (título + documento) va junta. */
  function marcarSeccionesJuntas(copia) {
    copia.querySelectorAll('.avi-section').forEach(function (sec) {
      var n = sec.querySelectorAll('article[data-iasyn-doc],.ip-pdf-firmado').length;
      if (n === 1) sec.classList.add('ip-junto');
    });
  }
  /* Pantalla de espera en la ventana de impresión: avance y botón «Imprimir sin esperar». */
  function pantallaEspera(v, titulo) {
    try {
      v.document.open();
      v.document.write('<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Preparando…</title></head><body style="font-family:Arial;padding:28px;color:#334155">' +
        '<h3 style="margin:0 0 8px">' + esc(titulo) + '</h3><p id="ipAvance">Preparando los documentos firmados…</p>' +
        '<button type="button" onclick="window.__iasynSinEsperar=true;this.disabled=true;this.textContent=\'Preparando la hoja…\'" style="padding:9px 16px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;font-weight:700">Imprimir sin esperar</button>' +
        '<p style="font-size:12px;color:#64748b;margin-top:14px">Los documentos que no alcancen a llegar se imprimen con su texto y el sello «Firmado ✓».</p></body></html>');
    } catch (_e) {}
    return {
      alAvanzar: function (n, t) { try { var el = v.document.getElementById('ipAvance'); if (el) el.textContent = t ? ('Preparando documento firmado ' + Math.min(n + 1, t) + ' de ' + t + '…') : 'Preparando la hoja…'; } catch (_e) {} },
      sinEsperar: function () { try { return v.closed || v.__iasynSinEsperar === true; } catch (_e) { return true; } },
      reloj: v
    };
  }
  w.iasynPantallaEsperaImpresion = pantallaEspera;
  var CSS_PDF_IMPRESO = '.ip-junto{break-inside:avoid;page-break-inside:avoid}' + '.ip-pdf-firmado{break-inside:avoid;page-break-inside:avoid;margin:4px 0 8px}' +
    '.ip-pdf-sello{font-size:8.5px;color:#047857;font-weight:700;margin:0 0 4px;break-after:avoid;page-break-after:avoid}' +
    '.ip-cuerpo img.ip-pdf-pagina,img.ip-pdf-pagina{display:block;width:auto!important;max-width:100%!important;height:auto!important;max-height:228mm!important;object-fit:contain;margin:0 auto 6px;border:1px solid #e2e8f0}' +
    '.ip-cuerpo img.ip-pdf-pagina.es-horizontal,img.ip-pdf-pagina.es-horizontal{width:100%!important}' +
    '.ip-pdf-pagina+.ip-pdf-pagina{break-before:page;page-break-before:always}';
  /* 2.6.1 · VELOCIDAD: apenas se conoce la lista de firmados, se piden sus PDF (hasta 6
     a la vez) y se prepara el visor, en lugar de esperar a que cada uno aparezca en
     pantalla. Así, al bajar, ya están listos. Solo lectura. */
  function precargarFirmados(lista, idAtGeneral) {
    try {
      var l = (lista || []).filter(function (x) { return txt(x && x.drive_file_id); }).slice(0, 6);
      if (!l.length) return [];
      cargarPdfJs().catch(function () {});
      return l.map(function (x) { return pdfFirmadoUrl(x, txt(x.id_atencion) || idAtGeneral).catch(function () {}); });
    } catch (_e) { return []; }
  }
  w.iasynFirmadosComoPaginas = function (copia, lista, idAt, opciones) { return firmadosComoPaginas(copia, Array.isArray(lista) ? lista : [], idAt || '', opciones); };
  w.iasynCssPdfImpreso = CSS_PDF_IMPRESO;

  function medidaPdf(bin) {
    try {
      var m = /\/MediaBox\s*\[\s*(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s*\]/.exec(bin);
      if (!m) return null;
      var an = Math.abs(parseFloat(m[3]) - parseFloat(m[1])), al = Math.abs(parseFloat(m[4]) - parseFloat(m[2]));
      if (/\/Rotate\s+(90|270)\b/.test(bin)) { var t = an; an = al; al = t; }
      return an > 0 && al > 0 ? { ancho: an, alto: al } : null;
    } catch (_e) { return null; }
  }
  function pdfFirmadoUrl(x, idAt) {
    var id = txt(x.drive_file_id);
    if (!PDF_FIRMADOS.has(id)) {
      PDF_FIRMADOS.set(id, post('iasynDescargarFirmados', { ids: [id], id_atencion: idAt }).then(function (r) {
        var bin = atob(r.base64), arr = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        var med = medidaPdf(bin); if (med) PDF_MEDIDAS.set(id, med);
        PDF_BYTES.set(id, arr);
        return URL.createObjectURL(new Blob([arr], { type: 'application/pdf' }));
      }).catch(function (e) { PDF_FIRMADOS.delete(id); throw e; }));
    }
    return PDF_FIRMADOS.get(id);
  }
  function mostrarFirmadoEnVista(art, x, idAt) {
    if (!txt(x.drive_file_id) || art.querySelector(':scope > .iasyn-visor-firmado')) return;
    var visor = d.createElement('div'); visor.className = 'iasyn-visor-firmado';
    visor.innerHTML = '<div class="iasyn-visor-cargando"><i class="bi bi-hourglass-split"></i> Cargando el documento firmado…</div>';
    var sello = art.querySelector(':scope > .iasyn-sello');
    art.insertBefore(visor, sello ? sello.nextSibling : art.firstChild);
    art.classList.add('iasyn-con-firmado');
    var cargado = false;
    function cargar() {
      if (cargado) return; cargado = true;
      pdfFirmadoUrl(x, idAt).then(async function (url) {
        var bytes = PDF_BYTES.get(txt(x.drive_file_id));
        if (bytes) {
          try {
            visor.classList.add('iasyn-visor-medido');
            /* 2.6.2: si el dibujo no termina en 15 s, se usa el visor del navegador. */
            var hojasPdf = await Promise.race([dibujarPdfBlanco(visor, bytes), new Promise(function (_r, rej) { setTimeout(function () { rej(new Error('El visor tardó demasiado')); }, 15000); })]);
            var marcoBlanco = d.createElement('div'); marcoBlanco.className = 'iasyn-visor-hoja';
            marcoBlanco.appendChild(hojasPdf);
            visor.innerHTML = ''; visor.appendChild(marcoBlanco);
            return;
          } catch (ePdf) { console.warn('IASYN: pdf.js no disponible, se usa el visor del navegador.', ePdf); }
        }
        var med = PDF_MEDIDAS.get(txt(x.drive_file_id));
        if (!med) {
          visor.innerHTML = '<iframe title="Documento firmado" src="' + url + '#toolbar=0&navpanes=0&view=FitH" loading="lazy"></iframe>';
          return;
        }
        /* 2.6.0 · Hoja completa sobre fondo blanco y con el alto del documento. */
        visor.classList.add('iasyn-visor-medido');
        visor.innerHTML = '<div class="iasyn-visor-hoja"><iframe title="Documento firmado" src="' + url + '#toolbar=0&navpanes=0&view=Fit" loading="lazy"></iframe></div>';
        var hoja = visor.firstChild, marco = hoja.firstChild;
        function ajustar() {
          var an = hoja.clientWidth; if (!an) return;
          var nuevo = Math.round(an * med.alto / med.ancho) + 6;
          if (Math.abs((parseFloat(marco.style.height) || 0) - nuevo) > 1) marco.style.height = nuevo + 'px';
        }
        ajustar();
        try { new ResizeObserver(function () { ajustar(); }).observe(hoja); } catch (_eR) { w.addEventListener('resize', ajustar); }
      }, function (e) {
        art.classList.remove('iasyn-con-firmado');
        visor.innerHTML = '<div class="iasyn-visor-cargando">No se pudo mostrar el PDF firmado (' + esc(e.message) + '). Se muestra el borrador.</div>';
      });
    }
    if (typeof IntersectionObserver === 'function') {
      var io = new IntersectionObserver(function (ents) { if (ents.some(function (e2) { return e2.isIntersecting; })) { io.disconnect(); cargar(); } }, { rootMargin: '300px' });
      io.observe(visor);
    } else cargar();
  }
  function sellarDocumentos(overlay, lista, idAtGeneral) {
    cssSellos();
    overlay.querySelectorAll('[data-iasyn-doc]').forEach(function (art) {
      if (art.querySelector(':scope > .iasyn-sello')) return;
      /* 2.6.0: en el informe histórico cada documento dice a qué atención pertenece. */
      var marcaAt = art.closest ? art.closest('[data-iasyn-atencion]') : null;
      var idAt = (marcaAt && txt(marcaAt.getAttribute('data-iasyn-atencion'))) || idAtGeneral;
      var x = firmadoPara(lista, art.getAttribute('data-iasyn-doc'));
      var caja = d.createElement('div'); caja.className = 'iasyn-sello';
      if (x) {
        caja.innerHTML = '<span class="iasyn-sello-ok"><i class="bi bi-patch-check-fill"></i> Firmado electrónicamente ✓</span><small class="text-muted">' + esc(fechaFirma(x)) + '</small>';
        if (txt(x.drive_file_id)) {
          var bv = d.createElement('button'); bv.type = 'button'; bv.className = 'btn-soft btn-sm'; bv.innerHTML = '<i class="bi bi-eye me-1"></i>Ver firmado';
          bv.onclick = function () { verFirmado(x, bv, idAt); };
          var bd = d.createElement('button'); bd.type = 'button'; bd.className = 'btn-soft btn-sm'; bd.innerHTML = '<i class="bi bi-download me-1"></i>Descargar';
          bd.onclick = function () { descargar([x.drive_file_id], bd, idAt); };
          var bb = d.createElement('button'); bb.type = 'button'; bb.className = 'btn-soft btn-sm'; bb.innerHTML = '<i class="bi bi-file-text me-1"></i>Ver borrador';
          bb.onclick = function () {
            var con = art.classList.toggle('iasyn-con-firmado');
            bb.innerHTML = con ? '<i class="bi bi-file-text me-1"></i>Ver borrador' : '<i class="bi bi-patch-check me-1"></i>Ver firmado aquí';
          };
          caja.appendChild(bv); caja.appendChild(bd); caja.appendChild(bb);
        }
      } else {
        caja.innerHTML = '<span class="iasyn-sello-pend"><i class="bi bi-hourglass-split"></i> Pendiente de firma</span>';
      }
      art.insertBefore(caja, art.firstChild);
      if (x) mostrarFirmadoEnVista(art, x, idAt);
    });
  }
  async function panelFirmados(overlay) {
    if (!overlay || overlay.querySelector('.iasyn-firmados-barra')) return;
    var idAt = idAtencionActiva(); if (!idAt) return;
    cssSellos();
    var barra = d.createElement('div');
    barra.className = 'iasyn-firmados-barra no-print';
    barra.style.cssText = 'position:sticky;top:0;z-index:5;background:#fff;border-bottom:1px solid #eef2f7;padding:6px 12px;display:flex;gap:8px;align-items:flex-start;flex-wrap:wrap;font-size:13.5px';
    barra.innerHTML = '<details><summary><i class="bi bi-patch-check-fill" style="color:var(--iasyn-c1)"></i> <b>Documentos firmados</b> <span class="text-muted" data-r>(buscando…)</span> <i class="bi bi-chevron-down small"></i></summary><div class="iasyn-firmados-lista" data-l></div></details>';
    overlay.insertBefore(barra, overlay.firstChild);
    /* 2.6.2 · Aviso de carga con porcentaje hasta «✓ Todo cargado». */
    var carga = d.createElement('span');
    carga.className = 'iasyn-carga-vista';
    carga.style.cssText = 'display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;background:#fffbeb;border:1px solid #fde68a;color:#92400e;font-weight:700;font-size:12.5px;align-self:center';
    barra.insertBefore(carga, barra.firstChild);
    function avance(texto, pct, listo) {
      var t = (listo ? '✓ ' : '') + texto + ' · ' + Math.round(pct) + ' %';
      if (carga.textContent !== t) carga.textContent = t;
      if (listo) { try { if (barra.__alListo) barra.__alListo(); } catch (_eL) {} carga.style.background = '#ecfdf5'; carga.style.borderColor = '#a7f3d0'; carga.style.color = '#047857'; }
    }
    avance('Cargando la vista integral…', 15);
    try {
      var lt = w.__iasynVistaLote;
      if (lt && lt.promesa) lt.promesa.then(function () { avance('Datos leídos. Cargando documentos…', 55); }, function () {});
    } catch (_eL0) {}
    /* Imprimir con membrete (misma plantilla que el informe histórico). */
    var imp = d.createElement('button'); imp.type = 'button'; imp.className = 'btn-auro btn-sm';
    /* 2.24.0: nombre claro (antes «Imprimir resumen oficial»). Misma función. */
    imp.innerHTML = '<i class="bi bi-printer me-1"></i> Informe de la consulta';
    imp.title = 'Imprime esta consulta en hoja A4 (estilo formulario 002 del MSP), con los documentos firmados';
    /* 2.6.2: un solo botón: imprime los firmados REALES (ya precargados), con avance y límite. */
    imp.onclick = async function () {
      /* 2.25.0 · hoja impresa profesional (A4/Carta, firma al pie). Si no se puede, la de antes. */
      try {
        var oVi = d.getElementById('auroVistaIntegralOverlay') || overlay;
        var idAtVi = txt(oVi && oVi.dataset && oVi.dataset.aviAtencion);
        var hisApi = w.iasynInformeHistorico;
        if (idAtVi && hisApi && typeof hisApi.imprimirConsulta === 'function' && w.iasynImpreso) {
          imp.disabled = true;
          var hecho = await hisApi.imprimirConsulta(idAtVi);
          imp.disabled = false;
          if (hecho) return;
        }
      } catch (_e25) { imp.disabled = false; }
      imprimirMembrete(overlay, barra.__firmados || [], (barra.__firmados || []).length > 0);
    };
    barra.appendChild(imp);
    /* 2.25.3 · deja listo el informe de la consulta en segundo plano (después de que la vista termine de leer). */
    try {
      var preApi = w.iasynInformeHistorico;
      if (preApi && typeof preApi.precargarConsulta === 'function') {
        var lt2 = w.__iasynVistaLote, idPre = '';
        try { idPre = txt(overlay && overlay.dataset && overlay.dataset.aviPaciente); } catch (_eP) {}
        /* 2.25.4: arranca SOLO cuando la vista terminó de cargar (no le quita velocidad). Respaldo: 20 s. */
        var lanzado = false;
        var lanzar = function () { if (lanzado) return; lanzado = true; setTimeout(function () { try { preApi.precargarConsulta(idPre); } catch (_eP2) {} }, 400); };
        barra.__alListo = lanzar;
        /* 2.25.6: arranca apenas llegan los datos de la vista (60 %), mientras cargan los firmados. */
        if (lt2 && lt2.promesa) lt2.promesa.then(lanzar, lanzar);
        setTimeout(lanzar, 20000);
      }
    } catch (_ePre) {}
    /* 2.24.0 · Segundo botón claro: el informe histórico del mismo paciente. */
    if (typeof w.auroAbrirInformeHistoricoContextual === 'function' || (w.iasynInformeHistorico && w.iasynInformeHistorico.abrir)) {
      var his = d.createElement('button'); his.type = 'button'; his.className = 'btn-soft btn-sm';
      his.innerHTML = '<i class="bi bi-journal-medical me-1"></i> Informe histórico';
      his.title = 'Todas las atenciones del paciente en un solo informe';
      his.onclick = function () {
        try { if (typeof w.auroAbrirInformeHistoricoContextual === 'function') w.auroAbrirInformeHistoricoContextual(); else w.iasynInformeHistorico.abrir(); }
        catch (_eH) { aviso('No se pudo abrir el informe histórico.', 'aviso'); }
      };
      barra.appendChild(his);
    }
    try {
      /* 2.4.0 · Si la vista integral ya pidió todo en 1 solo pedido, se reutiliza. */
      var r = null;
      try {
        var lote = w.__iasynVistaLote;
        if (lote && lote.id === idAt && lote.promesa) { var mapa = await lote.promesa; r = mapa ? mapa.get(w.iasynClaveLote('iasynDetalleAtencion', { id_atencion: idAt })) : null; }
      } catch (_eL) { r = null; }
      if (!r || r.success === false) r = await post('iasynDetalleAtencion', { id_atencion: idAt });
      var lista = (r.firmados || []).filter(function (x) { return txt(x.drive_file_id); });
      barra.__firmados = lista;
      var info = barra.querySelector('[data-r]'), caja = barra.querySelector('[data-l]');
      info.textContent = '(' + lista.length + ')';
      /* Sellos en cada documento, también en los que la vista dibuja después. */
      var raiz = d.getElementById('auroVistaIntegralOverlay') || overlay;
      var cargas = precargarFirmados(lista, idAt) || [];   /* 2.6.1 */
      if (!cargas.length) avance('Todo cargado', 100, true);
      else {
        var hechos = 0;
        avance('Cargando documentos firmados 0 de ' + cargas.length + '…', 60);
        cargas.forEach(function (pr) {
          Promise.resolve(pr).then(function () {
            hechos++;
            if (hechos >= cargas.length) avance('Todo cargado (' + cargas.length + ' firmado' + (cargas.length === 1 ? '' : 's') + ')', 100, true);
            else avance('Cargando documentos firmados ' + hechos + ' de ' + cargas.length + '…', 60 + 40 * hechos / cargas.length);
          });
        });
      }
      sellarDocumentos(raiz, lista, idAt);
      try {
        var obs = new MutationObserver(function () {
          if (!raiz.isConnected) { obs.disconnect(); return; }
          sellarDocumentos(raiz, lista, idAt);
        });
        obs.observe(raiz, { childList: true, subtree: true });
      } catch (_eO) {}
      if (!lista.length) { caja.innerHTML = '<small class="text-muted">Ningún documento firmado en esta atención.</small>'; return; }
      /* 2.6.0 · Resumen oficial + los PDF firmados reales (se descargan para imprimirlos juntos). */
      var impF = d.createElement('button'); impF.type = 'button'; impF.className = 'btn-soft btn-sm';
      impF.innerHTML = '<i class="bi bi-files me-1"></i> Resumen + firmados (' + lista.length + ')';
      impF.title = 'Imprime el resumen oficial con los documentos firmados reales (PDF con QR y firma)';
      impF.onclick = function () { imprimirMembrete(overlay, lista, true); };
      /* 2.6.2: botón único; «Resumen + firmados» ya no se muestra (no se borra, por compatibilidad). */
      impF.style.display = 'none';
      barra.insertBefore(impF, imp.nextSibling);
      lista.forEach(function (x) {
        var fila = d.createElement('div'); fila.className = 'iasyn-firmados-fila';
        fila.innerHTML = '<span><b>' + esc(nombreDoc(x.tipo_documento)) + '</b> <small class="text-muted">' + esc(fechaFirma(x)) + '</small></span>';
        var bv = d.createElement('button'); bv.type = 'button'; bv.className = 'btn-soft btn-sm'; bv.innerHTML = '<i class="bi bi-eye me-1"></i>Ver';
        bv.onclick = function () { verFirmado(x, bv, idAt); };
        var b = d.createElement('button'); b.type = 'button'; b.className = 'btn-soft btn-sm'; b.innerHTML = '<i class="bi bi-download me-1"></i>Descargar';
        b.onclick = function () { descargar([x.drive_file_id], b, idAt); };
        fila.appendChild(bv); fila.appendChild(b);
        caja.appendChild(fila);
      });
      if (lista.length > 1) {
        var t = d.createElement('button'); t.type = 'button'; t.className = 'btn-auro btn-sm'; t.style.alignSelf = 'flex-start';
        t.innerHTML = '<i class="bi bi-file-zip me-1"></i> Descargar todos';
        t.onclick = function () { descargar(lista.map(function (x) { return x.drive_file_id; }), t, idAt); };
        caja.appendChild(t);
      }
    } catch (e) { barra.querySelector('[data-r]').textContent = '(no se pudo consultar: ' + e.message + ')'; try { avance('Vista cargada (firmados sin consultar)', 100, true); } catch (_eA) {} }
  }
  /* 2.4.0 · Hoja membretada: se imprime lo que muestra la vista integral (todas las
     secciones abiertas), con el membrete de la clínica arriba y, al final, la lista de
     documentos firmados de la atención. No cambia ningún dato ni el PDF firmado. */
  function fechaHoraQuito() {
    try {
      return new Intl.DateTimeFormat('es-EC', { timeZone: 'America/Guayaquil', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
    } catch (_e) { return new Date().toLocaleString(); }
  }
  /* 2.5.0 · PLANTILLA COMÚN DE IMPRESIÓN A4 (vista integral e informe histórico).
     Misma hoja: márgenes, letra, cabecera con logo y datos del centro, pie en cada
     página. Copia TODOS los estilos de la página (así la orden, la receta, la
     recomendación y el certificado conservan su formato) y limita íconos e imágenes
     para que ninguno ocupe una hoja entera. */
  function datosCentroImpresion() {
    var cfg = centro();
    var cs = getComputedStyle(d.documentElement);
    var dir = txt(cfg.direccion_clinica || cfg.direccion), ciudad = txt(cfg.ciudad_clinica || cfg.ciudad);
    var sinTilde = function (x) { return txt(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
    /* La dirección ya trae la ciudad: no repetirla. */
    if (ciudad && dir && sinTilde(dir).indexOf(sinTilde(ciudad)) !== -1) ciudad = '';
    return {
      nombre: txt(cfg.nombre_clinica || cfg.nombre_comercial || w.auroNombreCentro || ''),
      subtitulo: txt(cfg.especialidad_clinica || cfg.subtitulo || cfg.eslogan || ''),
      logo: txt(cfg.logo_url || cfg.logo || ''),
      lineas: [[dir, ciudad].filter(Boolean).join(', '), [txt(cfg.telefono_clinica || cfg.telefono), txt(cfg.email_clinica || cfg.correo_clinica || cfg.email)].filter(Boolean).join(' · ')].filter(Boolean),
      ruc: txt(cfg.ruc_clinica || cfg.ruc),
      c1: txt(cs.getPropertyValue('--iasyn-c1')) || '#7a174f',
      c2: txt(cs.getPropertyValue('--iasyn-c2')) || '#a52a6a'
    };
  }
  function estilosDeLaPagina() {
    var partes = [];
    Array.prototype.forEach.call(d.querySelectorAll('link[rel="stylesheet"][href]'), function (l) { partes.push('<link rel="stylesheet" href="' + esc(l.href) + '">'); });
    Array.prototype.forEach.call(d.querySelectorAll('style'), function (st) { partes.push('<style>' + st.textContent.replace(/<\/style/gi, '<\\/style') + '</style>'); });
    return partes.join('');
  }
  w.iasynPlantillaImpresion = function (o) {
    o = o || {};
    var v = o.ventana || w.open('', '_blank');
    if (!v) { aviso('Permita las ventanas emergentes para imprimir.', 'aviso'); return null; }
    try { v.opener = null; } catch (_e) {}
    var c = datosCentroImpresion();
    var cab = o.cabecera === false ? '' :
      '<div class="ip-topline"><span class="ip-confidencial">CONFIDENCIAL</span><span class="ip-codigo">' + esc(o.codigo || 'Documento clínico') + '</span></div>' +
      '<header class="ip-cab"><div class="ip-titulo"><h1>' + esc(o.titulo || 'Documento clínico') + '</h1>' + (o.subtitulo ? '<p>' + esc(o.subtitulo) + '</p>' : '') +
      (c.ruc ? '<small>RUC ' + esc(c.ruc) + '</small>' : '') + '</div>' +
      '<div class="ip-marca">' + (c.logo ? '<img src="' + esc(c.logo) + '" alt="" onerror="this.remove()">' : '') +
      '<div><b>' + esc(c.nombre) + '</b>' + (c.subtitulo ? '<span>' + esc(c.subtitulo) + '</span>' : '') +
      c.lineas.map(function (l) { return '<small>' + esc(l) + '</small>'; }).join('') + '</div></div></header>' +
      (o.paciente && o.paciente.length ? '<section class="ip-pac">' + o.paciente.filter(function (p) { return txt(p[1]); }).map(function (p) {
        return '<div><span>' + esc(p[0]) + '</span><b>' + esc(p[1]) + '</b></div>';
      }).join('') + '</section>' : '');
    /* 2.6.0 · Hoja oficial: firma del médico al final y número de página. */
    var fir = o.firma || null;
    var firmaHTML = (fir && (txt(fir.nombre) || txt(fir.especialidad))) ?
      '<section class="ip-firma"><div class="ip-firma-linea"></div><b>' + esc(txt(fir.nombre) || 'Profesional tratante') + '</b>' +
      (txt(fir.especialidad) ? '<span>' + esc(fir.especialidad) + '</span>' : '') +
      (txt(fir.registro) ? '<span>' + esc(fir.registro) + '</span>' : '') +
      '<small>' + esc(txt(fir.nota) || 'Firma y sello del profesional') + '</small></section>' : '';
    var estilosIds = (Array.isArray(o.estilosIds) ? o.estilosIds : []).map(function (id) {
      var st = d.getElementById(id); return st && st.tagName === 'STYLE' ? '<style>' + st.textContent.replace(/<\/style/gi, '<\\/style') + '</style>' : '';
    }).join('');
    var pie = o.pie === false ? '' : '<footer class="ip-pie">' + esc([c.nombre].concat(c.lineas).filter(Boolean).join(' · ')) + ' · Impreso: ' + esc(fechaHoraQuito()) + ' · Con tecnología IASYN ERP</footer>';
    /* 2.24.0 · Quién emite, código de control y leyenda de datos personales (LOPDP). */
    var emi = o.emisor || null;
    var cierre = (emi || o.verificacion || o.leyenda) ?
      '<section class="ip-cierre">' +
      (emi && txt(emi.nombre) ? '<div><span>Emitido por</span><b>' + esc(emi.nombre) + '</b>' + (txt(emi.rol) ? '<small>' + esc(emi.rol) + '</small>' : '') + '</div>' : '') +
      '<div><span>Fecha de emisión</span><b>' + esc(fechaHoraQuito()) + '</b></div>' +
      (o.verificacion ? '<div><span>Código de control</span><b class="ip-cod">' + esc(o.verificacion) + '</b></div>' : '') +
      (o.leyenda ? '<p>' + esc(o.leyenda) + '</p>' : '') +
      '</section>' : '';
    var css =
      '@page{size:A4;margin:11mm 11mm 15mm}' +
      'html,body{background:#fff!important;margin:0!important;padding:0!important;height:auto!important;min-height:0!important;overflow:visible!important}' +
      'body{font-family:Arial,Helvetica,sans-serif!important;color:#18212f;font-size:10.5px;line-height:1.42;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
      '.ip-hoja{width:188mm;max-width:100%;margin:0 auto}' +
      '.ip-topline{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}' +
      '.ip-confidencial{border:1px solid #b4233c;color:#9f1239;font-size:7.5px;font-weight:900;letter-spacing:.16em;padding:2px 7px;border-radius:4px}' +
      '.ip-codigo{font-size:7.4px;color:#94a3b8;text-transform:uppercase;letter-spacing:.08em;font-weight:800}' +
      '.ip-cab{display:flex;justify-content:space-between;gap:18px;align-items:flex-start;border-top:2px solid ' + c.c1 + ';border-bottom:1px solid #dfe4ea;padding:8px 0 7px;margin-bottom:8px}' +
      '.ip-titulo h1{margin:0;font-size:15px;color:' + c.c1 + ';letter-spacing:.01em}.ip-titulo p{margin:2px 0 0;color:#475569;font-size:10px}.ip-titulo small{display:block;color:#94a3b8;font-size:8.5px;margin-top:3px}' +
      '.ip-marca{display:flex;gap:9px;align-items:center;text-align:right}.ip-marca img{max-height:46px;max-width:120px;object-fit:contain}' +
      '.ip-marca b{display:block;font-size:12.5px;color:#18212f}.ip-marca span{display:block;color:' + c.c1 + ';font-size:9px;font-weight:700}.ip-marca small{display:block;color:#64748b;font-size:8.5px;line-height:1.35}' +
      '.ip-pac{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px 12px;background:#fbf6f9;border:1px solid #edf0f3;border-radius:5px;padding:6px 9px;margin-bottom:10px}' +
      '.ip-pac span{display:block;font-size:7.6px;color:#687386;text-transform:uppercase;letter-spacing:.06em;font-weight:800}.ip-pac b{font-size:10.5px}' +
      '.ip-pie{margin-top:14px;border-top:1px solid #e2e8f0;padding-top:4px;font-size:8px;color:#94a3b8;text-align:center}' +
      '@media print{.ip-pie{position:fixed;left:0;right:0;bottom:0;background:#fff}.ip-hoja{padding-bottom:8mm}}' +
      '.ip-cuerpo svg:not([width]):not([height]){width:1.1em;height:1.1em}.ip-cuerpo svg{max-width:100%;max-height:28mm}' +
      '.ip-cuerpo img{max-width:100%;height:auto;max-height:55mm;object-fit:contain}.ip-cuerpo .bi::before{font-size:1em}' +
      '.ip-bar{position:sticky;top:0;z-index:9;background:#fff;border-bottom:1px solid #e2e8f0;text-align:center;padding:8px}' +
      '.ip-bar button{background:' + c.c1 + ';color:#fff;border:0;border-radius:8px;padding:8px 16px;font-weight:700;cursor:pointer}' +
      '@media screen{body{background:#e9edf2!important}.ip-hoja{background:#fff;margin:14px auto;padding:10mm 11mm 12mm;box-shadow:0 12px 38px rgba(15,23,42,.13)}}' +
      '@media print{.ip-bar{display:none!important}}' +
      '.ip-firma{break-inside:avoid;page-break-inside:avoid;margin:26px 0 6px auto;width:62mm;text-align:center;display:flex;flex-direction:column;gap:1px;font-size:10px}' +
      '.ip-firma-linea{border-top:1px solid #64748b;margin-bottom:4px}.ip-firma b{font-size:10.5px}.ip-firma span{color:#475569;font-size:9px}.ip-firma small{color:#94a3b8;font-size:8px}' +
      (o.numerarPaginas === false ? '' : '@page{@bottom-right{content:"Página " counter(page) " de " counter(pages);font:8px Arial,Helvetica,sans-serif;color:#64748b}}') +
      '.ip-cierre{break-inside:avoid;page-break-inside:avoid;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px 12px;border-top:1px solid #dfe4ea;margin-top:12px;padding-top:6px;font-size:9.5px}' +
      '.ip-cierre span{display:block;font-size:7.6px;color:#687386;text-transform:uppercase;letter-spacing:.06em;font-weight:800}.ip-cierre b{font-size:10px}.ip-cierre small{display:block;color:#64748b;font-size:8.5px}' +
      '.ip-cierre .ip-cod{font-family:"Courier New",monospace;letter-spacing:.08em}' +
      '.ip-cierre p{grid-column:1/-1;margin:4px 0 0;font-size:8px;color:#64748b;line-height:1.35;text-align:justify}' +
      (o.letraGrande ? 'body{font-size:11.5px!important}.ip-pac b{font-size:11.5px!important}.ip-pac span{font-size:8.4px!important}' : '') +
      (o.css || '');
    v.document.open();
    v.document.write('<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>' + esc(o.tituloVentana || o.titulo || 'Documento') + '</title>' +
      (o.estilosPagina ? estilosDeLaPagina() : '') + (o.iconos ? '<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.css" integrity="sha384-tViUnnbYAV00FLIhhi3v/dWt3Jxw4gZQcNoSCxCIFNJVCx7/D55/wXsrNIRANwdD" crossorigin="anonymous">' : '') +
      estilosIds + '<style>' + css + '</style></head><body>' +
      '<div class="ip-bar"><button type="button" onclick="print()">Imprimir / Guardar PDF</button></div>' +
      '<div class="ip-hoja">' + cab + '<div class="ip-cuerpo">' + (o.cuerpo || '') + '</div>' + firmaHTML + cierre + pie + '</div></body></html>');
    v.document.close();
    if (o.imprimir !== false) setTimeout(function () { try { v.focus(); v.print(); } catch (_e) {} }, 800);
    return v;
  };

  /* Vista integral con membrete: usa la plantilla común. Hoja compacta: los datos
     van en 3 columnas (antes, una tarjeta grande por renglón) y cada documento
     conserva su formato. Los documentos llevan su sello «Firmado ✓» o «Pendiente». */
  async function imprimirMembrete(overlay, firmados, conPdfReal) {
    var raiz = d.getElementById('auroVistaIntegralOverlay') || overlay;
    var cuerpo = raiz && raiz.querySelector('.avi-body');
    if (!cuerpo) { aviso('Espere a que cargue la vista integral.', 'aviso'); return; }
    var v = w.open('', '_blank');
    if (!v) { aviso('Permita las ventanas emergentes para imprimir.', 'aviso'); return; }
    /* 2.6.2: «Imprimir resumen oficial» sale al instante (texto con sello); el PDF real
       de cada firmado solo con «Resumen + firmados», con avance y límite de tiempo. */
    var espera = conPdfReal ? pantallaEspera(v, 'Resumen oficial con documentos firmados') : null;
    var c = datosCentroImpresion();
    var copia = cuerpo.cloneNode(true);
    copia.querySelectorAll('details').forEach(function (x) { x.open = true; x.setAttribute('open', ''); });
    copia.querySelectorAll('button,.avi-orden-acciones,.no-print,script,.iasyn-firmados-barra,.iasyn-visor-firmado').forEach(function (x) { x.remove(); });
    copia.querySelectorAll('.iasyn-con-firmado').forEach(function (x) { x.classList.remove('iasyn-con-firmado'); });
    /* 2.24.0 · Sin códigos técnicos en el papel: fuera «ID atención» e «ID cita»;
       «ID historia» se imprime como «Historia clínica». La pantalla no cambia. */
    copia.querySelectorAll('.avi-data').forEach(function (x) {
      var et = x.querySelector('span'); var t = txt(et && et.textContent).toLowerCase();
      if (t === 'id atención' || t === 'id atencion' || t === 'id cita') x.remove();
      else if (t === 'id historia' && et) et.textContent = 'Historia clínica';
    });
    /* 2.6.1: los firmados se imprimen como el PDF real (hoja con QR y firma). */
    if (conPdfReal) {
      try { await firmadosComoPaginas(copia, firmados || [], idAtencionActiva(), { limiteMs: 20000, alAvanzar: espera.alAvanzar, sinEsperar: espera.sinEsperar, reloj: espera.reloj }); } catch (_eF) {}
    } else marcarSeccionesJuntas(copia);
    if (v.closed) return;
    var cab = raiz.querySelector('.avi-head-copy');
    var titulo = cab ? txt((cab.querySelector('[data-avi-paciente]') || {}).textContent) : '';
    var sub = cab ? txt((cab.querySelector('[data-avi-subcontexto]') || {}).textContent) : '';
    var num = cab ? txt((cab.querySelector('[data-avi-numero-consulta]') || {}).textContent) : '';
    var listaFirmados = (firmados || []).map(function (x) {
      return '<tr><td>' + esc(nombreDoc(x.tipo_documento)) + '</td><td>' + esc(txt(x.nombre_archivo)) + '</td><td>' + esc(fechaFirma(x)) + '</td><td>Firmado electrónicamente ✓</td></tr>';
    }).join('');
    var cssVista =
      '.avi-body{max-height:none!important;overflow:visible!important;padding:0!important;display:block!important;background:none!important}' +
      '.avi-section{border:0!important;box-shadow:none!important;background:none!important;margin:0 0 9px!important;padding:0!important;break-inside:auto;page-break-inside:auto}' +
      '.avi-section>summary{list-style:none;display:block!important;font-size:11.5px!important;font-weight:900!important;color:' + c.c1 + '!important;text-transform:uppercase;letter-spacing:.04em;border-bottom:1px solid #dfe4ea!important;padding:3px 0!important;margin:0 0 5px!important;background:none!important;break-after:avoid}' +
      '.avi-section>summary::-webkit-details-marker{display:none}.avi-section-label i{display:none}' +
      '.avi-section-body{padding:0!important;background:none!important}.avi-chevron,.avi-section-count{display:none!important}' +
      '.avi-lines{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:3px 14px!important}' +
      '.avi-line{border:0!important;box-shadow:none!important;background:none!important;padding:2px 0!important;margin:0!important;min-height:0!important;break-inside:avoid}' +
      '.avi-line b{display:block;font-size:7.8px!important;color:#687386!important;text-transform:uppercase;letter-spacing:.05em}.avi-line p{margin:0!important;font-size:10px!important}' +
      '.avi-span-full{grid-column:1/-1!important}' +
      '[class*="avi-"][class*="-card"]{box-shadow:none!important;break-inside:avoid}' +
      'article[data-iasyn-doc]{box-shadow:none!important;border:1px solid #dfe4ea!important;border-radius:6px!important;padding:9px 11px!important;margin:7px 0!important;max-width:100%!important;break-inside:avoid-page;background:#fff!important}' +
      '.iasyn-sello{margin:0 0 6px!important}.iasyn-sello small{display:none}' +
      '.ip-firmados{width:100%;border-collapse:collapse;font-size:9.5px;margin-top:4px}.ip-firmados th,.ip-firmados td{border-bottom:1px solid #edf0f3;padding:4px 5px;text-align:left}.ip-firmados th{background:#f7f8fa;color:#475569}' +
      '.ip-h2{font-size:11.5px;font-weight:900;color:' + c.c1 + ';text-transform:uppercase;letter-spacing:.04em;border-bottom:1px solid #dfe4ea;padding:3px 0;margin:12px 0 5px}' +
      /* 2.6.1 · La hoja A4 es angosta y activaba el diseño de CELULAR de la vista (todo en
         una columna y tablas cortadas). Aquí se fuerza el diseño de hoja: compacto. */
      '.avi-data-grid{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:0 12px!important}' +
      '.avi-data{border:0!important;border-bottom:1px solid #edf0f3!important;border-radius:0!important;box-shadow:none!important;background:none!important;padding:3px 0!important;min-height:0!important;margin:0!important;break-inside:avoid}' +
      '.avi-data span{display:block;font-size:7.6px!important;color:#687386!important;text-transform:uppercase;letter-spacing:.05em}.avi-data b{font-size:10px!important}' +
      '.avi-ant-grid{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:3px 14px!important}' +
      '.avi-ant-card,.avi-med-card,.avi-overview-block,.avi-note{border:0!important;border-bottom:1px solid #edf0f3!important;border-radius:0!important;box-shadow:none!important;background:none!important;padding:3px 0!important;margin:0!important;min-height:0!important;break-inside:avoid}' +
      '.avi-ant-title,.avi-group-title,.avi-subgroup>h5{font-size:9.5px!important;margin:6px 0 2px!important;break-after:avoid;page-break-after:avoid}' +
      '.avi-section-body h4,.avi-section-body h5,.avi-section-body h6{break-after:avoid;page-break-after:avoid}' +
      '.avi-med-grid,.avi-rx-meta{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:2px 12px!important}' +
      '.avi-rx-table-wrap,.avi-orden-tabla-wrap{overflow:visible!important;max-width:100%!important}' +
      '.avi-rx-table,.avi-orden-tabla{width:100%!important;min-width:0!important;table-layout:auto!important}' +
      '.avi-rx-table th,.avi-rx-table td,.avi-orden-tabla th,.avi-orden-tabla td{white-space:normal!important;overflow-wrap:anywhere;word-break:normal;font-size:9px!important;padding:4px 5px!important}' +
      '.avi-rx-documento,.avi-rec-page,.avi-cert-page,.aom-paper{width:auto!important;max-width:100%!important;min-height:0!important;height:auto!important;max-height:none!important;overflow:visible!important;box-sizing:border-box}' +
      '.avi-section{overflow:visible!important}.avi-section>summary{padding-left:2px!important;overflow:visible!important}.avi-section-label{overflow:visible!important;padding-left:1px}' +
      '.avi-rx-head{display:none!important}' +
      '.avi-orden-documento{min-height:0!important;height:auto!important;margin:8px auto!important}' +
      '.avi-orden-oficial-embebida>.aom-paper{min-height:0!important;height:auto!important;padding:10mm 12mm 12mm!important}' +
      '.avi-rx-identificacion{grid-template-columns:1fr 1fr!important}' +
      CSS_PDF_IMPRESO;
    /* 2.6.0 · Resumen oficial: firma del médico al final y número de página. */
    var medicoV = txt(raiz.getAttribute('data-avi-medico')), espV = txt(raiz.getAttribute('data-avi-especialidad'));
    /* 2.24.0 · «Informe de la consulta»: sin textos internos (versión, ID técnico),
       con N.º de historia clínica, quién lo emite, código de control y leyenda LOPDP. */
    var RP = w.iasynResumenPaciente || null;
    var hcV = txt(raiz.getAttribute('data-avi-historia'));
    var idAtV = txt(raiz.getAttribute('data-avi-atencion') || (raiz.dataset && raiz.dataset.aviAtencion));
    var cuerpoTexto = txt(copia.textContent).replace(/\s+/g, ' ');
    var codV = RP ? RP.codigo('CON', [idAtV, titulo, num, cuerpoTexto.length, cuerpoTexto.slice(0, 400)].join('|')) : '';
    w.iasynPlantillaImpresion({
      ventana: v,
      titulo: 'Informe de la consulta',
      subtitulo: 'Consulta externa · registro clínico de la atención',
      codigo: codV ? 'Código ' + codV : 'Documento clínico',
      firma: (medicoV || espV) ? { nombre: medicoV, especialidad: espV } : null,
      tituloVentana: 'Informe de la consulta ' + num + ' · ' + titulo,
      paciente: [['Paciente', titulo], ['Historia clínica', hcV], ['Consulta', num], ['Profesional', sub]],
      emisor: RP ? RP.emisor() : null,
      verificacion: codV,
      leyenda: RP ? RP.leyenda : '',
      letraGrande: true,
      estilosPagina: true,
      css: cssVista +
        '.avi-line p,.avi-data b{font-size:11px!important}.avi-line b,.avi-data span{font-size:8.4px!important}' +
        '.avi-section>summary{font-size:12px!important}',
      cuerpo: copia.outerHTML +
        '<h2 class="ip-h2">Documentos firmados de esta atención</h2>' +
        (listaFirmados ? '<table class="ip-firmados"><thead><tr><th>Documento</th><th>Archivo</th><th>Fecha</th><th>Estado</th></tr></thead><tbody>' + listaFirmados + '</tbody></table>'
          : '<p style="font-size:10px;color:#64748b">No hay documentos firmados en esta atención.</p>')
    });
  }
  /* 2.24.0 · «Informe de la consulta» desde Historia clínica: abre la vista integral de la
     consulta seleccionada (ahí están los 2 botones de impresión). Sin consulta elegida,
     usa el informe de atención de siempre (queda de respaldo, no se borró). */
  w.iasynInformeConsulta = function () {
    var id = '';
    try { id = txt(typeof w.getIdAtencionActiva === 'function' ? w.getIdAtencionActiva() : ''); } catch (_e) {}
    var api = w.AurosanaxVistaIntegral;
    if (id && api && typeof api.abrir === 'function') { try { return api.abrir(id); } catch (_e2) {} }
    if (typeof w.imprimirHistoriaClinica === 'function') return w.imprimirHistoriaClinica();
    aviso('Elija primero una consulta.', 'aviso');
  };
  /* 2.6.0 · El informe histórico usa los mismos sellos y el mismo visor de firmados. */
  w.iasynSellarDocumentos = function (raiz, lista) { if (raiz) sellarDocumentos(raiz, Array.isArray(lista) ? lista.filter(function (x) { return txt(x && x.drive_file_id); }) : [], ''); };
  w.iasynImprimirVistaMembrete = function (conPdfReal) { var o = d.getElementById('auroVistaIntegralOverlay'); var b = o && o.querySelector('.iasyn-firmados-barra'); return imprimirMembrete(o, b ? b.__firmados : [], conPdfReal === true); };

  /* 2.6.0 · BARRA PARA EL DEDO (celular y tableta). En el teléfono la barra del
     navegador es delgada y no se puede arrastrar; aquí aparece una manija gruesa a la
     derecha de la vista integral y del informe que se arrastra con el dedo. Solo en
     pantallas táctiles; en computadora no cambia nada. No toca el contenido. */
  function barraTactil(el) {
    if (!el || el.__iasynBarra) return;
    try { if (!(w.matchMedia && w.matchMedia('(pointer:coarse)').matches)) return; } catch (_e) { return; }
    el.__iasynBarra = true;
    if (!d.getElementById('iasynBarraTactilCSS')) {
      var st = d.createElement('style'); st.id = 'iasynBarraTactilCSS';
      st.textContent = '.iasyn-barra-tactil{position:fixed;z-index:2147481000;width:30px;display:none;touch-action:none;cursor:grab;padding:0 3px}' +
        '.iasyn-barra-tactil span{display:block;height:100%;border-radius:999px;background:rgba(51,65,85,.55);border:2px solid rgba(255,255,255,.85);box-shadow:0 2px 10px rgba(15,23,42,.25)}' +
        '.iasyn-barra-tactil.activa span{background:var(--iasyn-c1,#7a174f)}';
      d.head.appendChild(st);
    }
    var b = d.createElement('div'); b.className = 'iasyn-barra-tactil'; b.setAttribute('aria-hidden', 'true'); b.innerHTML = '<span></span>';
    d.body.appendChild(b);
    var pend = false, alto = 0;
    function medir() {
      pend = false;
      if (!el.isConnected) { b.remove(); return; }
      var r = el.getBoundingClientRect(), total = el.scrollHeight - el.clientHeight;
      if (total < 60 || r.height < 140 || getComputedStyle(el).visibility === 'hidden' || !el.offsetParent) { b.style.display = 'none'; return; }
      alto = Math.max(64, Math.min(r.height * 0.5, r.height * el.clientHeight / el.scrollHeight));
      b.style.display = 'block';
      b.style.height = alto + 'px';
      b.style.left = (r.right - 34) + 'px';
      b.style.top = (r.top + (r.height - alto) * (el.scrollTop / total)) + 'px';
    }
    function pedir() { if (!pend) { pend = true; w.requestAnimationFrame(medir); } }
    el.addEventListener('scroll', pedir, { passive: true });
    w.addEventListener('resize', pedir, { passive: true });
    var y0 = 0, s0 = 0;
    b.addEventListener('pointerdown', function (e) {
      e.preventDefault(); y0 = e.clientY; s0 = el.scrollTop; b.classList.add('activa');
      try { b.setPointerCapture(e.pointerId); } catch (_e) {}
    });
    b.addEventListener('pointermove', function (e) {
      if (!b.classList.contains('activa')) return;
      var r = el.getBoundingClientRect(), total = el.scrollHeight - el.clientHeight, recorrido = Math.max(1, r.height - alto);
      el.scrollTop = s0 + (e.clientY - y0) * (total / recorrido);
    });
    ['pointerup', 'pointercancel'].forEach(function (ev) { b.addEventListener(ev, function () { b.classList.remove('activa'); }); });
    var reloj = setInterval(function () { if (!el.isConnected) { clearInterval(reloj); b.remove(); } else pedir(); }, 1000);
    pedir();
  }
  w.iasynBarraTactil = barraTactil;

  try {
    new MutationObserver(function () {
      var o = d.getElementById('auroVistaIntegralOverlay');
      if (o && !o.__iasynFirmados) { o.__iasynFirmados = true; panelFirmados(o.querySelector('.avi-shell,.avi-modal,.avi-contenido') || o); }
      /* 2.6.0: manija para el dedo en la vista integral y en el informe (solo táctil). */
      if (o) { var cu = o.querySelector('.avi-body'); if (cu && !cu.__iasynBarra) barraTactil(cu); }
      var ib = d.getElementById('aihPreviewBody');
      if (ib && !ib.__iasynBarra) barraTactil(ib);
    }).observe(d.documentElement, { childList: true, subtree: true });
  } catch (_eMo) {}

  /* ======================= ENGANCHE CON EL MENÚ ======================= */
  var PINTORES = { procedimientos: pintarProcedimientos, consentimientos: pintarConsentimientos, seguimiento: pintarSeguimiento, medicos: pintarMedicos, configuracion: pintarConfiguracion, estetica: pintarEstetica, bioimpedancia: pintarBio };
  function pintar(id) { try { if (PINTORES[id]) PINTORES[id](); } catch (e) { console.warn('IASYN módulos:', id, e); } }
  function enganchar() {
    if (typeof w.showScreen !== 'function' || w.showScreen.__iasynModulos) return;
    var base = w.showScreen;
    var nueva = function (id) { var r = base.apply(this, arguments); pintar(id); return r; };
    nueva.__iasynModulos = true;
    w.showScreen = nueva;
    try { showScreen = nueva; } catch (_e) {} // eslint-disable-line no-global-assign
    var activa = d.querySelector('.screen.active'); if (activa) pintar(activa.id);
  }
  w.iasynModulosPintar = pintar;
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', function () { setTimeout(enganchar, 0); });
  else setTimeout(enganchar, 0);
  w.addEventListener('load', enganchar);
})(window, document);
