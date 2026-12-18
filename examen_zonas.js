/* ============================================================
   IASYN 2 · examen_zonas.js · 1.0.0 (18/12/2026) · adaptado de AUROSANAX examen_zonas.js 1.0.0
   Examen físico regional: marca las ZONAS QUE TIENEN DATOS.
   - Cada pestaña con hallazgos (casillas marcadas o texto escrito) lleva un número.
   - Arriba de las pestañas: «Zonas con hallazgos: …» con accesos directos.
   - Al abrir una consulta con datos, se muestra primero la primera zona con datos
     (solo si la zona visible está vacía y la médica no ha tocado otra pestaña).
   SOLO MUESTRA: no guarda, no cambia casillas ni textos, no toca examenfisico.js.
   Interruptor: Configuración → «Módulos y avisos» (clave modulo_zonas_examen).
   Freno: localStorage iasyn_sin_zonas_examen = 1. Para quitarlo: borrar su línea en index.html.
   ============================================================ */
(function () {
  'use strict';
  if (window.auroExamenZonas) return;
  function arrancar() {
  if (window.auroExamenZonas) return;

  var CSS =
    '.regional-tab{position:relative}' +
    '.regional-tab .auz-n{position:absolute;top:-7px;right:-6px;min-width:20px;height:20px;padding:0 6px;border-radius:999px;' +
      'background:linear-gradient(135deg,#be185d,#8b1e5a);color:#fff;font:800 11px/20px Inter,system-ui,sans-serif;' +
      'box-shadow:0 3px 10px rgba(139,30,90,.35);border:2px solid #fff;pointer-events:none}' +
    '.regional-tab.auz-con{border-color:#f472b6;background:linear-gradient(180deg,#fff,#fdf2f8)}' +
    '.regional-tab.auz-con.active{background:#2f1f3a;border-color:#2f1f3a}' +
    '#auzResumen{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 0 10px;padding:8px 12px;border-radius:14px;' +
      'background:linear-gradient(135deg,#fdf2f8,#f5f3ff);border:1px solid #fbcfe8;font:600 12.5px/1.35 Inter,system-ui,sans-serif;color:#4a1d3a}' +
    '#auzResumen[hidden]{display:none}' +
    '#auzResumen b{font-weight:800;margin-right:2px}' +
    '#auzResumen button{border:1px solid #f9a8d4;background:#fff;color:#8b1e5a;border-radius:999px;padding:3px 10px;font:700 12px/1.3 Inter,system-ui,sans-serif;cursor:pointer}' +
    '#auzResumen button:hover{background:#8b1e5a;color:#fff;border-color:#8b1e5a}';

  var tocoPestana = false;   // la doctora eligió una pestaña a mano
  var habiaDatos = false;    // para saber cuándo se cargó una consulta con datos
  var ultimaFirma = '';

  function tabs() { return document.getElementById('hcRegionalTabs'); }

  function contar() {
    var out = {};
    var cfg = window.auroExamenFisicoRegionalConfig || {};
    Object.keys(cfg).forEach(function (region) {
      var n = 0;
      document.querySelectorAll('.hcRegionalCheck[data-region="' + region + '"]').forEach(function (c) { if (c.checked) n++; });
      try {
        var id = typeof window.hcRegionalInputId === 'function' ? window.hcRegionalInputId(region) : '';
        var t = id ? document.getElementById(id) : null;
        if (t && String(t.value || '').trim()) n++;
      } catch (_) {}
      out[region] = n;
    });
    return out;
  }

  function resumen(cont) {
    var r = document.getElementById('auzResumen');
    if (!r) {
      r = document.createElement('div'); r.id = 'auzResumen'; r.setAttribute('aria-live', 'polite'); r.hidden = true;
      cont.parentNode.insertBefore(r, cont);
      r.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-auz]'); if (!b) return;
        tocoPestana = true;
        if (typeof window.activarHcRegional === 'function') window.activarHcRegional(b.getAttribute('data-auz'));
        actualizar();
      });
    }
    return r;
  }

  function actualizar() {
    var cont = tabs(); if (!cont) return;
    var n = contar();
    var firma = JSON.stringify(n);
    var conDatos = [];
    cont.querySelectorAll('.regional-tab').forEach(function (b) {
      var k = b.dataset.region, c = n[k] || 0;
      var chip = b.querySelector('.auz-n');
      b.classList.toggle('auz-con', c > 0);
      if (c > 0) {
        conDatos.push({ k: k, t: (b.firstChild && b.firstChild.nodeType === 3 ? b.firstChild.nodeValue : b.textContent).trim() });
        if (!chip) { chip = document.createElement('span'); chip.className = 'auz-n'; b.appendChild(chip); }
        if (chip.textContent !== String(c)) chip.textContent = String(c);
        b.setAttribute('aria-label', b.firstChild && b.firstChild.nodeType === 3 ? b.firstChild.nodeValue.trim() + ' · ' + c + ' hallazgo' + (c === 1 ? '' : 's') : '');
      } else if (chip) { chip.remove(); b.removeAttribute('aria-label'); }
    });
    if (firma === ultimaFirma) return;
    ultimaFirma = firma;
    var r = resumen(cont);
    if (conDatos.length) {
      r.innerHTML = '<b>🩺 Zonas con hallazgos (' + conDatos.length + '):</b>' +
        conDatos.map(function (z) { return '<button type="button" data-auz="' + z.k + '">' + z.t.replace(/[<>&"]/g, '') + '</button>'; }).join('');
      r.hidden = false;
    } else { r.hidden = true; r.innerHTML = ''; }
    // Consulta recién cargada con datos: mostrar la primera zona con datos.
    if (!habiaDatos && conDatos.length && !tocoPestana) {
      var activa = cont.querySelector('.regional-tab.active');
      var k = activa && activa.dataset.region;
      if (!(k && n[k] > 0) && typeof window.activarHcRegional === 'function') window.activarHcRegional(conDatos[0].k);
    }
    if (!conDatos.length) tocoPestana = false;   // consulta nueva o limpiada
    habiaDatos = conDatos.length > 0;
  }

  function iniciar() {
    if (!tabs()) return;
    var st = document.createElement('style'); st.id = 'auzCSS'; st.textContent = CSS; document.head.appendChild(st);
    tabs().addEventListener('click', function (e) { if (e.isTrusted && e.target.closest('.regional-tab')) tocoPestana = true; }, true);
    document.addEventListener('change', function (e) { if (e.target && e.target.classList && e.target.classList.contains('hcRegionalCheck')) actualizar(); });
    document.addEventListener('input', function (e) { if (e.target && e.target.classList && e.target.classList.contains('regional-textarea')) actualizar(); });
    // Al cargar una consulta las casillas se marcan por código (sin aviso): revisar cada 1,2 s solo si se ve.
    setInterval(function () { var c = tabs(); if (c && c.offsetParent !== null) actualizar(); }, 1200);
    actualizar();
  }

  window.auroExamenZonas = { version: '1.0.0', actualizar: actualizar };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
  }
  if (window.iasynInterruptor) window.iasynInterruptor.cuando('modulo_zonas_examen', 'iasyn_sin_zonas_examen', arrancar);
  else { try { if (localStorage.getItem('iasyn_sin_zonas_examen') !== '1') arrancar(); } catch (_) {} }
})();
