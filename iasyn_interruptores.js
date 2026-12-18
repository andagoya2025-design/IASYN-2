/* ============================================================
   IASYN 2 · iasyn_interruptores.js · 1.0.0 (18/12/2026)
   Interruptores de módulos y avisos (Configuración → «Módulos y avisos»).
   - Cada módulo nuevo tiene su clave en Configuración (SI / NO). Sin dato = SI.
   - Los módulos preguntan aquí con window.iasynInterruptor.cuando(clave, freno, funcion).
   - Más adelante el panel central podrá escribir estas mismas claves.
   - No toca firma, recetas ni datos de pacientes. Solo guarda claves de configuración.
   Freno general: localStorage iasyn_sin_interruptores = 1 (la tarjeta no aparece; todo queda encendido).
   Para deshacer: quitar la línea de este archivo en index.html.
   ============================================================ */
(function () {
  'use strict';
  if (window.iasynInterruptor) return;

  var MODULOS = [
    { clave: 'modulo_aspecto_premium', freno: 'iasyn_sin_premium', icono: 'bi-stars', titulo: 'Aspecto premium (Pediatría, Crecimiento, avisos)',
      desc: 'Avisos con color, casillas tipo cápsula, gráfico de crecimiento con franjas y carnet impreso. Solo cambia el aspecto: no guarda ni cambia datos.' },
    { clave: 'modulo_consentimientos_adultos', freno: 'iasyn_sin_consentimientos_historia', icono: 'bi-pen', titulo: 'Consentimientos informados de adultos (pestaña en la Historia)',
      desc: 'Formulario 024 con textos del AM 5316, plantillas, Aceptó / Negó / Revocó, papel con foto o firma con el dedo. Pertenece al paquete Ginecología.' },
    { clave: 'modulo_aviso_consulta_otro_dia', freno: 'iasyn_sin_aviso_consulta_otro_dia', icono: 'bi-calendar-event', titulo: 'Aviso de consulta abierta de otro día',
      desc: 'Franja suave en la Historia: «Esta consulta es del lunes 15/12 y sigue abierta». No bloquea ni pide clic.' },
    { clave: 'modulo_zonas_examen', freno: 'iasyn_sin_zonas_examen', icono: 'bi-activity', titulo: 'Zonas con hallazgos en el Examen físico',
      desc: 'Marca con un número las zonas que tienen datos y agrega accesos directos. Solo muestra: no cambia casillas ni textos.' },
    { clave: 'modulo_aviso_receta_especial', freno: 'iasyn_sin_receta_especial', icono: 'bi-shield-exclamation', titulo: 'Aviso de receta especial (psicotrópicos)',
      desc: 'Aviso suave al escribir un psicotrópico o estupefaciente en Receta o Plan. Nunca bloquea y no cambia la receta impresa.' },
    { clave: 'modulo_permisos_usuario', freno: 'iasyn_sin_modulos_permisos', icono: 'bi-person-lock', titulo: 'Módulos por usuario (Seguridad › Usuarios › Permisos)',
      desc: 'Cada usuario ve solo los módulos (Obstetricia, Pediatría, Mastología, Estética) que usted le marque. Apagado: manda solo el interruptor de la clínica.' }
  ];

  function txt(v) { return String(v == null ? '' : v).trim(); }
  function cfg() { var c = window.auroConfiguracionCentro; return (c && typeof c === 'object' && !Array.isArray(c)) ? c : {}; }
  function freno(f) { try { return localStorage.getItem(f) === '1'; } catch (_) { return false; } }

  /* ¿Está encendido? Frenos de localStorage primero; luego la clave de Configuración (sin dato = SI). */
  function activo(clave, f) {
    if (f && freno(f)) return false;
    return txt(cfg()[clave]).toUpperCase() !== 'NO';
  }

  /* Espera a que la configuración llegue (máx. 6 s) y recién entonces decide. */
  function cuando(clave, f, fn) {
    if (f && freno(f)) return;
    var n = 0;
    (function intento() {
      var listo = Object.keys(cfg()).length > 0;
      if (listo || n++ > 20) { if (activo(clave, f)) { try { fn(); } catch (e) { try { console.warn('[iasyn ' + clave + ']', e); } catch (_) {} } } return; }
      setTimeout(intento, 300);
    })();
  }

  window.iasynInterruptor = { version: '1.0.0', modulos: MODULOS, activo: activo, cuando: cuando };

  /* ---------- Tarjeta en Configuración (solo ADMINISTRADOR) ---------- */
  if (freno('iasyn_sin_interruptores')) return;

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
      window.auroAvisoPremiumV1(t, error ? { titulo: 'Módulos y avisos', icono: '❌', color: '#b91c1c' } : undefined);
    }
  }

  var css = document.createElement('style');
  css.id = 'iasyn-interruptores-css';
  css.textContent =
    '#iasynInterruptoresCfg .imi-fila{display:grid;grid-template-columns:minmax(0,1fr) 190px;gap:14px 22px;align-items:center;padding:14px 0;border-top:1px solid #f1e4ec}' +
    '#iasynInterruptoresCfg .imi-fila:first-of-type{border-top:0}' +
    '#iasynInterruptoresCfg .imi-tit{font-weight:800;color:#1f2937;display:flex;gap:8px;align-items:center}' +
    '#iasynInterruptoresCfg .imi-tit i{color:#8b1e5a}' +
    '#iasynInterruptoresCfg small{display:block;color:#6b7280;font-weight:500;margin-top:3px;line-height:1.45}' +
    '#iasynInterruptoresCfg .imi-ok{display:inline-block;margin-left:6px;padding:1px 9px;border-radius:999px;background:#ecfdf5;border:1px solid #a7f3d0;color:#047857;font-weight:700;font-size:11.5px}' +
    '#iasynInterruptoresCfg .imi-nota{margin-top:10px;padding:8px 12px;border-radius:12px;background:#f8f4f7;border:1px solid #efe3ec;color:#4b5563;font-size:12.5px;line-height:1.5}' +
    '@media (max-width:760px){#iasynInterruptoresCfg .imi-fila{grid-template-columns:minmax(0,1fr)}}';
  (document.head || document.documentElement).appendChild(css);

  async function guardar(m, v, sel, fila) {
    var antes = activo(m.clave) ? 'SI' : 'NO', ok = false;
    sel.disabled = true;
    try {
      var r = await fetch(api(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ accion: 'guardarConfiguracion', data: { clave: m.clave, valor: v, descripcion: m.titulo, modulo: 'modulos', tipo_dato: 'texto', estado: 'Activo' } })
      });
      var j = null; try { j = await r.json(); } catch (_) {}
      if (!j || j.success === false) throw new Error((j && j.message) || 'El servidor no confirmó el cambio.');
      if (!window.auroConfiguracionCentro || typeof window.auroConfiguracionCentro !== 'object') window.auroConfiguracionCentro = {};
      window.auroConfiguracionCentro[m.clave] = v;
      ok = true;
    } catch (e) {
      sel.value = antes;
      aviso('No se guardó el cambio: ' + e.message, true);
    } finally {
      sel.disabled = false;
      var mark = fila.querySelector('.imi-ok'); if (mark) mark.remove();
      if (ok) { var s = document.createElement('span'); s.className = 'imi-ok'; s.textContent = '✓ Guardado · recargue con Ctrl+F5 para verlo'; sel.parentNode.appendChild(s); }
    }
  }

  var pintado = false;
  function pintar() {
    var pantalla = document.getElementById('configuracion');
    if (!pantalla) return;
    var box = document.getElementById('iasynInterruptoresCfg');
    if (rol() !== 'ADMINISTRADOR') { if (box) box.remove(); pintado = false; return; }
    if (box && pintado) return;
    if (!box) {
      box = document.createElement('div');
      box.id = 'iasynInterruptoresCfg';
      box.className = 'cardx p-4';
      box.style.marginTop = '16px';
      var ancla = document.getElementById('iasynRecetaDocsCfg') || document.getElementById('iasynRecetaAvisosCfg');
      if (ancla) ancla.insertAdjacentElement('beforebegin', box);
      else {
        var otra = document.getElementById('iasynAjustesPantallaCfg') || document.getElementById('auroModulosCard') || pantalla.querySelector('.cardx');
        if (otra) otra.insertAdjacentElement('afterend', box); else pantalla.appendChild(box);
      }
    }
    pintado = true;
    box.innerHTML =
      '<h5 class="fw-bold mb-1"><i class="bi bi-toggles me-2"></i>Módulos y avisos</h5>' +
      '<p class="text-muted mb-2">Encienda o apague cada módulo nuevo. El cambio se ve al recargar la página (Ctrl+F5).</p>' +
      MODULOS.map(function (m, i) {
        var on = activo(m.clave);
        return '<div class="imi-fila"><div><div class="imi-tit"><i class="bi ' + m.icono + '"></i>' + m.titulo + '</div><small>' + m.desc + '</small></div>' +
          '<div><select class="form-select" data-imi="' + i + '"><option value="SI"' + (on ? ' selected' : '') + '>Encendido</option><option value="NO"' + (on ? '' : ' selected') + '>Apagado</option></select></div></div>';
      }).join('') +
      '<div class="imi-nota">Apagar un módulo no borra datos: solo lo oculta. El bloqueo real de módulos no comprados lo hará el panel central más adelante.</div>';
    box.querySelectorAll('select[data-imi]').forEach(function (sel) {
      var m = MODULOS[Number(sel.getAttribute('data-imi'))];
      sel.addEventListener('change', function () { guardar(m, sel.value, sel, sel.closest('.imi-fila')); });
    });
  }
  setInterval(pintar, 2500);
})();
