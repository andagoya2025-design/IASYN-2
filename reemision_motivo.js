/* ============================================================
   IASYN 2 · MOTIVO AL REEMITIR CERTIFICADO O RECOMENDACIÓN 1.0.0 · 2.31.0
   (archivo nuevo, aparte) Adaptado de AUROSANAX 1.14.6 (reemision_motivo.js).
   Si se vuelve a guardar un CERTIFICADO o una RECOMENDACIÓN que se emitió
   OTRO DÍA (sale con la fecha de hoy), se pide el motivo. Sin motivo no se
   reemite y lo escrito sigue en pantalla.
   - Mismo día, documento nuevo o «Nueva recomendación»: no pregunta nada.
   - El motivo queda DENTRO del documento (detalle_json → reemisiones: motivo,
     fecha anterior, fecha nueva, hora y usuario). No se agregan campos nuevos
     al pedido: el script de Google actual lo guarda tal cual.
   - No cambia lo que se imprime ni la firma. No toca firma, motor, voz ni Aura.
   - A diferencia de AUROSANAX NO intercepta fetch: la pregunta la hace la
     función de guardar de cada módulo (certificado.js y recomendaciones.js).
   - Si algo falla al revisar, el guardado sigue como antes (nunca bloquea por error).
   Freno sin publicar: localStorage iasyn_sin_motivo_reemision = 1
   Para deshacer: quitar la línea de este archivo en index.html.
   ============================================================ */
(function () {
  'use strict';
  if (window.__iasynReemisionMotivo100) return;
  window.__iasynReemisionMotivo100 = true;

  var MOTIVOS = [
    'El paciente perdió el documento',
    'Corrección de datos',
    'Solicitud del paciente o de su empresa',
    'Error de digitación',
    'Otro'
  ];

  function txt(v) { return String(v === null || v === undefined ? '' : v).trim(); }
  function esc(v) { return txt(v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function parse(v) { if (v && typeof v === 'object') return v; try { return JSON.parse(txt(v) || '{}') || {}; } catch (_e) { return {}; } }

  function diaEcuador(v) {
    var s = txt(v);
    if (!s) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    if(/^\d{4}-\d{2}-\d{2}T00:00(?::00(?:\.0+)?)?Z$/.test(s) && (function(){ try{ return localStorage.getItem('iasyn_fecha_como_antes')!=='1'; }catch(_f){ return true; } })()) return s.slice(0,10);   /* 2.34.0 (idea AUROSANAX 1.14.10): «AAAA-MM-DDT00:00:00Z» es una fecha SIN hora (medianoche de Greenwich): se toma el día tal cual. Antes restaba 5 h y salía un día antes. Freno: iasyn_fecha_como_antes=1 */
    if (/^\d{4}-\d{2}-\d{2}T/.test(s) && /(Z|[+-]\d{2}:?\d{2})$/.test(s)) {
      var d = new Date(s);
      if (!isNaN(d)) { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); } catch (_e) {} }
    }
    var m = s.match(/^(\d{4}-\d{2}-\d{2})/); if (m) return m[1];
    var m2 = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/); if (m2) return m2[3] + '-' + m2[2] + '-' + m2[1];
    return '';
  }
  function hoyEcuador() {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
    catch (_e) { return new Date().toISOString().slice(0, 10); }
  }
  function visual(dia) { var p = txt(dia).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : dia; }
  function ahoraEcuador() {
    try {
      var p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date())
        .reduce(function (a, x) { a[x.type] = x.value; return a; }, {});
      return p.year + '-' + p.month + '-' + p.day + ' ' + (p.hour === '24' ? '00' : p.hour) + ':' + p.minute;
    } catch (_e) { return new Date().toISOString().slice(0, 16).replace('T', ' '); }
  }
  function usuarioActual() {
    var claves = ['iasyn_seguridad_usuario', 'aurosanax_seguridad_usuario'];
    for (var i = 0; i < claves.length; i++) {
      try { var u = JSON.parse(sessionStorage.getItem(claves[i]) || '{}') || {}; var n = txt(u.nombre_completo || u.usuario); if (n) return n; } catch (_e) {}
    }
    return '';
  }

  /* ---------- tarjeta del motivo (abajo, no oscurece toda la pantalla) ---------- */
  function pedirMotivo(info) {
    return new Promise(function (resolve) {
      var previo = document.getElementById('iasynMotivoReemision');
      if (previo) previo.remove();
      var o = document.createElement('div');
      o.id = 'iasynMotivoReemision';
      o.setAttribute('role', 'dialog');
      o.setAttribute('aria-modal', 'true');
      o.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147483000;display:flex;justify-content:center;padding:12px;pointer-events:none';
      var opciones = MOTIVOS.map(function (m) { return '<option value="' + esc(m) + '">' + esc(m) + '</option>'; }).join('');
      o.innerHTML =
        '<div style="pointer-events:auto;width:min(520px,100%);background:#fff;border:1px solid #f3c58a;border-radius:18px;box-shadow:0 18px 50px rgba(15,23,42,.22);font-family:inherit;color:#172033;overflow:hidden">' +
          '<div style="padding:14px 18px 10px;background:#fff8ef;border-bottom:1px solid #f6e2c6">' +
            '<div style="font-size:15px;font-weight:800;color:#8a4b00">⚠ ' + esc(info.este) + ' ' + esc(info.tipo) + ' es del ' + esc(visual(info.dia)) + '</div>' +
            '<div style="font-size:13px;color:#5b4630;margin-top:3px">Se volverá a emitir con la fecha de hoy. ¿Por qué?</div>' +
          '</div>' +
          '<div style="padding:12px 18px 6px">' +
            '<select data-m="sel" style="width:100%;height:42px;border:1px solid #d0d5dd;border-radius:11px;padding:0 10px;font:inherit;font-size:14px;background:#fff">' +
              '<option value="">Elija el motivo…</option>' + opciones +
            '</select>' +
            '<input data-m="otro" type="text" maxlength="200" placeholder="Escriba el motivo" style="display:none;width:100%;box-sizing:border-box;margin-top:8px;height:40px;border:1px solid #d0d5dd;border-radius:11px;padding:0 10px;font:inherit;font-size:14px">' +
            '<div data-m="err" style="display:none;margin-top:6px;font-size:12px;color:#b42318;font-weight:650">Elija el motivo para continuar.</div>' +
          '</div>' +
          '<div style="display:flex;gap:8px;justify-content:flex-end;padding:8px 18px 14px">' +
            '<button type="button" data-r="no" style="border:1px solid #d0d5dd;border-radius:11px;padding:9px 14px;font-weight:700;font-size:14px;background:#fff;color:#344054;cursor:pointer">Cancelar</button>' +
            '<button type="button" data-r="si" style="border:0;border-radius:11px;padding:9px 16px;font-weight:750;font-size:14px;background:#8b1e5a;color:#fff;cursor:pointer">Reemitir</button>' +
          '</div>' +
          '<div style="padding:0 18px 12px;font-size:11.5px;color:#667085">El motivo queda guardado con el documento.</div>' +
        '</div>';
      var sel = o.querySelector('[data-m="sel"]'), otro = o.querySelector('[data-m="otro"]'), err = o.querySelector('[data-m="err"]');
      sel.addEventListener('change', function () {
        otro.style.display = sel.value === 'Otro' ? 'block' : 'none';
        err.style.display = 'none';
        if (sel.value === 'Otro') { try { otro.focus(); } catch (_e) {} }
      });
      function cerrar(r) { try { o.remove(); } catch (_e) {} resolve(r); }
      o.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('[data-r]') : null;
        if (!b) return;
        if (b.getAttribute('data-r') === 'no') return cerrar(null);
        var m = sel.value;
        if (m === 'Otro') {
          var t = txt(otro.value);
          if (t.length < 3) { err.textContent = 'Escriba el motivo (mínimo 3 letras).'; err.style.display = 'block'; return; }
          m = 'Otro: ' + t;
        }
        if (!m) { err.textContent = 'Elija el motivo para continuar.'; err.style.display = 'block'; return; }
        cerrar(m);
      });
      document.body.appendChild(o);
      try { sel.focus(); } catch (_e) {}
    });
  }

  /* info = { tipo:'certificado'|'recomendación', art:'el'|'la', este:'Este'|'Esta',
              diaCrudo: fecha con que se emitió antes, detallePrevio: objeto, detalleNuevo: texto JSON }
     Devuelve: null  → no aplica (mismo día, sin fecha, freno o error): guardar como siempre
               false → el médico canceló: NO guardar
               texto → detalle_json nuevo (con «reemisiones») para guardar */
  window.iasynMotivoReemision = async function (info) {
    try {
      try { if (localStorage.getItem('iasyn_sin_motivo_reemision') === '1') return null; } catch (_f) {}
      var dia = diaEcuador(info && info.diaCrudo);
      if (!dia || dia >= hoyEcuador()) return null;
      var motivo = await pedirMotivo({ tipo: info.tipo, este: info.este, dia: dia });
      if (!motivo) return false;
      var nuevo = parse(info.detalleNuevo);
      var previas = Array.isArray(info.detallePrevio && info.detallePrevio.reemisiones) ? info.detallePrevio.reemisiones.slice(-20) : [];
      previas.push({ motivo: motivo, emitido_antes: dia, emitido_ahora: hoyEcuador(), en: ahoraEcuador(), usuario: usuarioActual() });
      nuevo.reemisiones = previas;
      return JSON.stringify(nuevo);
    } catch (_e) {
      return null;
    }
  };
})();
