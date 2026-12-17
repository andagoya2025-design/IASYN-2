/* ============================================================
   IASYN 2 · 2.35.0 · CONFIGURACIÓN «RECETAS Y DOCUMENTOS» (archivo nuevo, aparte)
   Idea de AUROSANAX (modulos.js 1.14.x), adaptada a IASYN 2.
   Solo una tarjeta en Configuración (administrador) con 3 opciones:
     1) documentos_edad_formato       ANIOS | ANIOS_MESES | COMPLETA       (por defecto ANIOS)
     2) receta_menores_representante  TODOS_MENORES | MENORES_12 | NUNCA   (por defecto TODOS_MENORES = como siempre)
     3) receta_menores_peso           MENORES_12 | TODOS_MENORES | NUNCA   (por defecto MENORES_12)
   recetas.js lee estas claves al armar la receta. Con los valores por defecto,
   la receta de un adulto sale IDÉNTICA. No toca firma, PDF firmado, voz ni Aura.
   Guarda con «guardarConfiguracion» (igual que «Avisos de la receta»).
   Freno sin publicar: localStorage iasyn_sin_receta_documentos = 1
   Para deshacer: quitar la línea de este archivo en index.html.
   ============================================================ */
(function () {
  'use strict';
  if (window.__iasynRecetaDocs235) return;
  window.__iasynRecetaDocs235 = true;

  function apagado() { try { return localStorage.getItem('iasyn_sin_receta_documentos') === '1'; } catch (_) { return false; } }
  function txt(v) { return String(v == null ? '' : v).trim(); }
  function cfg() { var c = window.auroConfiguracionCentro; return (c && typeof c === 'object' && !Array.isArray(c)) ? c : {}; }

  var OPC = [
    { clave: 'documentos_edad_formato', icono: 'bi-calendar3', titulo: 'Edad en recetas y documentos', def: 'ANIOS',
      desc: 'Menores de 5 años: siempre años y meses. Menores de 1 año: meses (con «días», meses y días).',
      ops: [['ANIOS', 'Solo años'], ['ANIOS_MESES', 'Años y meses'], ['COMPLETA', 'Años, meses y días']] },
    { clave: 'receta_menores_representante', icono: 'bi-people', titulo: 'Representante en la receta de un menor', def: 'TODOS_MENORES',
      desc: 'De 12 a 17 años cuenta si en Pediatría se anotó quién lo acompaña hoy.',
      ops: [['TODOS_MENORES', 'En todos los menores de 18 (como hasta ahora)'], ['MENORES_12', 'Menores de 12 siempre · de 12 a 17 solo si vino acompañado'], ['NUNCA', 'Nunca']] },
    { clave: 'receta_menores_peso', icono: 'bi-speedometer2', titulo: 'Peso en la receta de un menor', def: 'MENORES_12',
      desc: 'Se toma del Examen físico de la misma atención.',
      ops: [['MENORES_12', 'Menores de 12 años'], ['TODOS_MENORES', 'En todos los menores de 18'], ['NUNCA', 'Nunca']] }
  ];

  function valor(o) {
    var v = txt(cfg()[o.clave]).toUpperCase();
    return o.ops.some(function (x) { return x[0] === v; }) ? v : o.def;
  }

  /* Ejemplo en vivo (mismas reglas que la receta). */
  function ejemplo(o, v) {
    var f = window.iasynRecetaEdadTexto;
    if (o.clave === 'documentos_edad_formato') {
      if (typeof f !== 'function') return '';
      return 'Adulto: <b>' + f({ anios: 45, meses: 3, dias: 12 }, v) + '</b> · Niño: <b>' + f({ anios: 1, meses: 3, dias: 16 }, v) + '</b> · Bebé: <b>' + f({ anios: 0, meses: 4, dias: 9 }, v) + '</b>';
    }
    if (o.clave === 'receta_menores_representante') {
      if (v === 'NUNCA') return 'No sale en ninguna receta.';
      if (v === 'MENORES_12') return 'Niño de 8 años: <b>sale</b> · Adolescente de 15: <b>solo si vino acompañado</b>';
      return 'Niño de 8 años: <b>sale</b> · Adolescente de 15: <b>sale</b>';
    }
    if (v === 'NUNCA') return 'No sale en ninguna receta.';
    if (v === 'TODOS_MENORES') return 'Niño de 8 años: <b>Peso 24,5 kg</b> · Adolescente de 15: <b>Peso 52 kg</b>';
    return 'Niño de 8 años: <b>Peso 24,5 kg</b> · Adolescente de 15: no sale';
  }

  var css = document.createElement('style');
  css.id = 'iasyn-receta-docs-css';
  css.textContent =
    '#iasynRecetaDocsCfg .rdc-fila{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:14px 22px;align-items:center;padding:14px 0;border-top:1px solid #f1e4ec}' +
    '#iasynRecetaDocsCfg .rdc-fila:first-of-type{border-top:0}' +
    '#iasynRecetaDocsCfg .rdc-tit{font-weight:800;color:#1f2937;display:flex;gap:8px;align-items:center}' +
    '#iasynRecetaDocsCfg .rdc-tit i{color:#8b1e5a}' +
    '#iasynRecetaDocsCfg small{display:block;color:#6b7280;font-weight:500;margin-top:3px;line-height:1.45}' +
    '#iasynRecetaDocsCfg .rdc-ej{margin-top:8px;padding:7px 11px;border-radius:11px;background:#f8f4f7;border:1px solid #efe3ec;color:#4b5563;font-size:12.5px;line-height:1.5}' +
    '#iasynRecetaDocsCfg .rdc-ej b{color:#6b1747}' +
    '#iasynRecetaDocsCfg select:disabled{opacity:.6}' +
    '#iasynRecetaDocsCfg .rdc-fila>div{min-width:0}' +
    '#iasynRecetaDocsCfg select{max-width:100%}' +
    '#iasynRecetaDocsCfg .rdc-ok{display:inline-block;margin-left:6px;padding:1px 9px;border-radius:999px;background:#ecfdf5;border:1px solid #a7f3d0;color:#047857;font-weight:700;font-size:11.5px}' +
    '@media (max-width:760px){#iasynRecetaDocsCfg .rdc-fila{grid-template-columns:minmax(0,1fr)}}';
  (document.head || document.documentElement).appendChild(css);

  function rol() {
    var claves = ['iasyn_seguridad_sesion', 'iasyn_seguridad_usuario', 'aurosanax_seguridad_sesion', 'aurosanax_seguridad_usuario'];
    for (var i = 0; i < claves.length; i++) {
      try {
        var o = JSON.parse(sessionStorage.getItem(claves[i]) || 'null');
        var r = txt(o && (o.rol || (o.usuario && o.usuario.rol))).toUpperCase();
        if (r) return r;
      } catch (_) {}
    }
    return '';
  }
  function api() { try { return txt((typeof API_URL !== 'undefined' && API_URL) || window.API_URL || ''); } catch (_) { return txt(window.API_URL || ''); } }
  function aviso(t, error) {
    if (typeof window.auroAvisoPremiumV1 === 'function') {
      window.auroAvisoPremiumV1(t, error ? { titulo: 'Recetas y documentos', icono: '❌', color: '#b91c1c' } : undefined);
    }
  }
  async function guardar(o, v, sel, ej) {
    var antes = valor(o), ok = false;
    sel.disabled = true;
    try {
      var r = await fetch(api(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ accion: 'guardarConfiguracion', data: { clave: o.clave, valor: v, descripcion: o.titulo, modulo: 'recetas', tipo_dato: 'texto', estado: 'Activo' } })
      });
      var j = null; try { j = await r.json(); } catch (_) {}
      if (!j || j.success === false) throw new Error((j && j.message) || 'El servidor no confirmó el cambio.');
      if (!window.auroConfiguracionCentro || typeof window.auroConfiguracionCentro !== 'object') window.auroConfiguracionCentro = {};
      window.auroConfiguracionCentro[o.clave] = v;
      ok = true;
    } catch (e) {
      sel.value = antes;
      aviso('No se guardó el cambio: ' + e.message, true);
    } finally {
      sel.disabled = false;
      ej.innerHTML = ejemplo(o, sel.value) + (ok ? '<span class="rdc-ok">✓ Guardado</span>' : '');
    }
  }

  var pintado = false;
  function pintar() {
    if (apagado()) return;
    var pantalla = document.getElementById('configuracion');
    if (!pantalla) return;
    var box = document.getElementById('iasynRecetaDocsCfg');
    if (rol() !== 'ADMINISTRADOR') { if (box) box.remove(); pintado = false; return; }
    if (box && pintado) return;
    var ancla = document.getElementById('iasynRecetaAvisosCfg');
    if (!box) {
      box = document.createElement('div');
      box.id = 'iasynRecetaDocsCfg';
      box.className = 'cardx p-4';
      box.style.marginTop = '16px';
      if (ancla) ancla.insertAdjacentElement('beforebegin', box);
      else {
        var otra = document.getElementById('iasynAjustesPantallaCfg') || document.getElementById('auroModulosCard') || pantalla.querySelector('.cardx');
        if (otra) otra.insertAdjacentElement('afterend', box); else pantalla.appendChild(box);
      }
    }
    pintado = true;
    box.innerHTML =
      '<h5 class="fw-bold mb-1"><i class="bi bi-file-earmark-medical me-2"></i>Recetas y documentos</h5>' +
      '<p class="text-muted mb-2">Cómo sale la edad y qué datos se agregan en la receta de un menor. A los adultos solo les afecta el formato de la edad.</p>' +
      OPC.map(function (o, i) {
        var v = valor(o);
        return '<div class="rdc-fila"><div><div class="rdc-tit"><i class="bi ' + o.icono + '"></i>' + o.titulo + '</div><small>' + o.desc + '</small></div>' +
          '<div><select class="form-select" data-rdc="' + i + '">' +
          o.ops.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === v ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') +
          '</select><div class="rdc-ej" data-rdc-ej="' + i + '">' + ejemplo(o, v) + '</div></div></div>';
      }).join('');
    box.querySelectorAll('select[data-rdc]').forEach(function (sel) {
      var o = OPC[Number(sel.getAttribute('data-rdc'))];
      var ej = box.querySelector('[data-rdc-ej="' + sel.getAttribute('data-rdc') + '"]');
      sel.addEventListener('change', function () { ej.innerHTML = ejemplo(o, sel.value); guardar(o, sel.value, sel, ej); });
    });
  }
  setInterval(pintar, 2500);

  /* ---------- Aviso suave: presentación de adulto en un niño (solo pantalla; no se imprime, no bloquea) ----------
     Niño menor de 12 años + «tableta/comprimido/cápsula» de 300 mg o más (ej. paracetamol 500 mg tableta).
     Freno: localStorage iasyn_sin_aviso_presentacion_adulto = 1 */
  function avisoApagado() { try { return apagado() || localStorage.getItem('iasyn_sin_aviso_presentacion_adulto') === '1'; } catch (_) { return false; } }
  var css2 = document.createElement('style');
  css2.textContent =
    '.iasyn-pres-nino{margin:8px 0 2px;padding:9px 12px;border-radius:12px;background:#fffbeb;border:1px solid #fde68a;color:#92400e;font-size:12.8px;line-height:1.45;display:flex;gap:9px;align-items:flex-start}' +
    '.iasyn-pres-nino i{color:#d97706;font-size:15px;line-height:1.2}' +
    '.iasyn-pres-nino b{color:#78350f}' +
    '.iasyn-pres-nino[hidden]{display:none!important}' +
    '@media print{.iasyn-pres-nino{display:none!important}}';
  (document.head || document.documentElement).appendChild(css2);
  var RE_SOLIDO = /(tableta|tabletas|comprimido|comprimidos|c[aá]psula|c[aá]psulas|\btab\b|\bcomp\b|\bcaps?\b)/i;
  function lineasAdulto(texto) {
    return String(texto || '').split(/\n|;/).map(function (l) { return l.trim(); }).filter(function (l) {
      if (!l || !RE_SOLIDO.test(l)) return false;
      var m = l.match(/(\d+(?:[.,]\d+)?)\s*(mg|g)\b/i);
      if (!m) return false;
      var n = Number(m[1].replace(',', '.')) * (/^g$/i.test(m[2]) ? 1000 : 1);
      return n >= 300;
    });
  }
  function edadTexto(det) { var f = window.iasynRecetaEdadTexto; return typeof f === 'function' ? f(det, 'ANIOS') : det.anios + ' años'; }
  function cajaAviso(id, ancla) {
    var b = document.getElementById(id);
    if (b) return b;
    if (!ancla || !ancla.parentNode) return null;
    b = document.createElement('div');
    b.id = id; b.className = 'iasyn-pres-nino'; b.hidden = true; b.setAttribute('role', 'status');
    ancla.insertAdjacentElement('afterend', b);
    return b;
  }
  function pintarAviso(b, lineas, det) {
    if (!b) return;
    var f = lineas.length ? lineas.join('|') + '§' + det.anios + '/' + det.meses : '';
    if (b.getAttribute('data-f') === f) return;
    b.setAttribute('data-f', f);
    if (!lineas.length) { b.hidden = true; b.innerHTML = ''; return; }
    var esc = function (v) { return String(v).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); };
    var cuales = lineas.slice(0, 2).map(function (l) { return '«' + esc(l.length > 60 ? l.slice(0, 60) + '…' : l) + '»'; }).join(', ') + (lineas.length > 2 ? ' y ' + (lineas.length - 2) + ' más' : '');
    b.innerHTML = '<i class="bi bi-info-circle"></i><div><b>Revise la presentación:</b> ' + cuales +
      ' parece de adulto y el paciente tiene <b>' + esc(edadTexto(det)) + '</b>. Si corresponde, use jarabe, gotas o la dosis por peso. Es solo un aviso: no se imprime ni impide guardar.</div>';
    b.hidden = false;
  }
  function revisarNino() {
    var det = null;
    try { det = typeof window.iasynRecetaEdadPacienteActivo === 'function' ? window.iasynRecetaEdadPacienteActivo() : null; } catch (_) { det = null; }
    var nino = !avisoApagado() && det && det.anios < 12;
    var campo = document.getElementById('recMedicamento');
    if (campo) {
      var ancla = document.getElementById('iasynAvisosRecetaMed') || (campo.parentNode && campo.parentNode.querySelector && campo.parentNode.querySelector('.form-text')) || campo;
      pintarAviso(cajaAviso('iasynAvisoPresNinoReceta', ancla), nino ? lineasAdulto(campo.value) : [], det);
    }
    var tabla = document.getElementById('hcMedicamentosTableBody');
    var env = tabla && tabla.closest ? tabla.closest('.table-responsive') : null;
    if (env) {
      var meds = Array.isArray(window.medicamentosPlanSeleccionados) ? window.medicamentosPlanSeleccionados : [];
      var texto = meds.map(function (m) { return txt(m && m.med); }).join('\n');
      var anc2 = document.getElementById('iasynAvisosPlanMed') || env;
      pintarAviso(cajaAviso('iasynAvisoPresNinoPlan', anc2), nino ? lineasAdulto(texto) : [], det);
    }
  }
  document.addEventListener('input', function (ev) { if (ev.target && ev.target.id === 'recMedicamento') { try { revisarNino(); } catch (_) {} } }, true);
  setInterval(function () { try { revisarNino(); } catch (_) {} }, 2500);

  window.iasynRecetaDocumentos = { version: '1.0.0', opciones: OPC, lineasAdulto: lineasAdulto };
})();
