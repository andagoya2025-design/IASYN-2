/* ============================================================
   IASYN 2 · consulta_otro_dia.js · 1.0.0 (18/12/2026)
   Aviso SUAVE en la Historia clínica: «Esta consulta es del lunes 15/12 y sigue abierta».
   - Solo muestra una franja amarilla. NO bloquea, NO pide clic, NO intercepta guardados, NO se imprime.
   - Aparece cuando la atención activa está «Abierta» y su fecha es anterior a hoy (hora de Ecuador).
   - Idea tomada de AUROSANAX fechas_auditoria.js, pero sin ventana ni bloqueo y sin tocar la fecha de emisión de receta/certificado.
   - No guarda nada, no lee el servidor, no toca firma.
   Interruptor: Configuración → «Módulos y avisos» (clave modulo_aviso_consulta_otro_dia).
   Freno: localStorage iasyn_sin_aviso_consulta_otro_dia = 1. Para quitarlo: borrar su línea en index.html.
   ============================================================ */
(function () {
  'use strict';
  if (window.iasynConsultaOtroDia) return;

  function arrancar() {
    function txt(v) { return String(v == null ? '' : v).trim(); }
    function esc(v) { return txt(v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

    /* Día en Ecuador (AAAA-MM-DD). Google a veces guarda «AAAA-MM-DDT00:00:00Z» para una fecha sin hora: se toma el día tal cual. */
    function dia(v) {
      var s = txt(v);
      if (!s) return '';
      if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
      if (/^\d{4}-\d{2}-\d{2}T00:00(?::00(?:\.0+)?)?Z$/.test(s)) return s.slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}T/.test(s) && /(Z|[+-]\d{2}:?\d{2})$/.test(s)) {
        var d = new Date(s);
        if (!isNaN(d)) { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); } catch (_) {} }
      }
      var m = s.match(/^(\d{4}-\d{2}-\d{2})/); if (m) return m[1];
      var m2 = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/); if (m2) return m2[3] + '-' + m2[2] + '-' + m2[1];
      return '';
    }
    function hoy() {
      try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
      catch (_) { return new Date().toISOString().slice(0, 10); }
    }
    function bonito(d) {
      var p = d.split('-'); if (p.length !== 3) return d;
      var nombres = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
      var f = new Date(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2]), 12));
      return nombres[f.getUTCDay()] + ' ' + p[2] + '/' + p[1];
    }
    function activa() { try { return typeof window.getAtencionActiva === 'function' ? window.getAtencionActiva() : null; } catch (_) { return null; } }

    var css = document.createElement('style');
    css.id = 'iasyn-otro-dia-css';
    css.textContent =
      '#iasynAvisoOtroDia{margin:10px 0;padding:10px 14px;border-radius:14px;background:linear-gradient(135deg,#fffbeb,#fff 70%);border:1px solid #fde68a;color:#92400e;font-size:13.2px;line-height:1.45;display:flex;gap:10px;align-items:flex-start;position:relative;overflow:hidden}' +
      '#iasynAvisoOtroDia:before{content:"";position:absolute;left:0;top:0;bottom:0;width:5px;background:linear-gradient(180deg,#f59e0b,#d97706)}' +
      '#iasynAvisoOtroDia i{color:#d97706;font-size:16px;line-height:1.2;margin-left:4px}' +
      '#iasynAvisoOtroDia b{color:#78350f}' +
      '#iasynAvisoOtroDia[hidden]{display:none!important}' +
      '@media print{#iasynAvisoOtroDia{display:none!important}}';
    (document.head || document.documentElement).appendChild(css);

    function caja() {
      var b = document.getElementById('iasynAvisoOtroDia');
      if (b) return b;
      var ancla = document.getElementById('auroAtencionesBox');
      if (!ancla || !ancla.parentNode) return null;
      b = document.createElement('div');
      b.id = 'iasynAvisoOtroDia'; b.hidden = true; b.setAttribute('role', 'status');
      ancla.insertAdjacentElement('beforebegin', b);
      return b;
    }
    var ultimo = '';
    function revisar() {
      var b = caja(); if (!b) return;
      var a = activa(), estado = txt(a && (a.estado_atencion || a.estado)).toLowerCase();
      var d = dia(a && (a.fecha_atencion || a.fecha_consulta));
      var mostrar = !!(a && estado === 'abierta' && d && d < hoy());
      var firma = mostrar ? d + '|' + txt(a.numero_consulta) : '';
      if (firma === ultimo) return;
      ultimo = firma;
      if (!mostrar) { b.hidden = true; b.innerHTML = ''; return; }
      var n = txt(a.numero_consulta);
      b.innerHTML = '<i class="bi bi-calendar-event"></i><div><b>Esta consulta' + (n ? ' (#' + esc(n) + ')' : '') + ' es del ' + esc(bonito(d)) + ' y sigue abierta.</b> ' +
        'Puede seguir trabajando en ella. Si ya terminó, use «Finalizar» e inicie la de hoy. Es solo un aviso: no impide guardar.</div>';
      b.hidden = false;
    }
    window.addEventListener('aurosanax:atencion-seleccionada', function () { try { revisar(); } catch (_) {} });
    setInterval(function () { try { revisar(); } catch (_) {} }, 2000);
    window.iasynConsultaOtroDia = { version: '1.0.0', revisar: revisar };
  }

  if (window.iasynInterruptor) window.iasynInterruptor.cuando('modulo_aviso_consulta_otro_dia', 'iasyn_sin_aviso_consulta_otro_dia', arrancar);
  else { try { if (localStorage.getItem('iasyn_sin_aviso_consulta_otro_dia') !== '1') arrancar(); } catch (_) {} }
})();
