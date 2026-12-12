/* ============================================================
   IASYN 2 · AJUSTES DE PANTALLA 1.0.0 (archivo nuevo, aparte)
   Adaptado de AUROSANAX 1.12.2 (ajustes_pantalla.js).
   Dos opciones, solo para el ADMINISTRADOR, en Configuración:
   1) Avisos en pantalla:
      TODOS (por defecto) = como hasta ahora.
      IMPORTANTES = los avisos de trabajo («Guardando…», «correcto», info)
      no salen; los errores salen y quedan hasta cerrarlos.
   2) Botón flotante «Finalizar»: mostrar (por defecto) u ocultar.
      El Finalizar del Historial de atenciones NO se toca.
   Solo presentación. No guarda datos clínicos, no toca receta, firma, voz ni Aura.
   Guarda la preferencia en la hoja «configuracion» (acción existente
   guardarConfiguracion, la misma que usa el interruptor de módulos).
   Claves: avisos_pantalla = TODOS | IMPORTANTES (por defecto TODOS)
           finalizar_flotante_visible = SI | NO (por defecto SI)
   Sin configuración guardada todo queda EXACTAMENTE como antes.
   Para deshacer todo: quitar la línea de este archivo en index.html.
   ============================================================ */
(function () {
  'use strict';
  if (window.__iasynAjustesPantalla100) return;
  window.__iasynAjustesPantalla100 = true;

  function txt(v) { return String(v == null ? '' : v).trim(); }
  function cfg() { var c = window.auroConfiguracionCentro; return (c && typeof c === 'object' && !Array.isArray(c)) ? c : {}; }
  function soloImportantes() { return txt(cfg().avisos_pantalla).toUpperCase() === 'IMPORTANTES'; }
  function finalizarVisible() { return txt(cfg().finalizar_flotante_visible).toUpperCase() !== 'NO'; }

  window.iasynAjustesPantalla = { version: '1.0.0', soloImportantes: soloImportantes, finalizarVisible: finalizarVisible };

  /* ---------- estilos: ocultar Finalizar flotante + tarjeta ---------- */
  var css = document.createElement('style');
  css.id = 'iasyn-ajustes-pantalla-css';
  css.textContent =
    'body.iasyn-sin-finalizar-flotante #iasynUxFinalizar{display:none!important}' +
    '#iasynAjustesPantallaCfg .aap-fila{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:12px 0;border-top:1px solid #f1e4ec}' +
    '#iasynAjustesPantallaCfg .aap-fila:first-of-type{border-top:0}' +
    '#iasynAjustesPantallaCfg .aap-fila small{display:block;color:#6b7280;font-weight:500}' +
    '#iasynAjustesPantallaCfg select{min-width:170px}';
  (document.head || document.documentElement).appendChild(css);

  /* ---------- aplicar (barato: solo cambia la clase si cambió algo) ---------- */
  var ultimo = '';
  function aplicar() {
    if (!document.body) return;
    var estado = finalizarVisible() ? 'S' : 'N';
    if (estado === ultimo) return;
    ultimo = estado;
    document.body.classList.toggle('iasyn-sin-finalizar-flotante', !finalizarVisible());
  }
  window.addEventListener('DOMContentLoaded', aplicar);
  setInterval(function () { aplicar(); pintarCfg(); }, 2000);

  /* ---------- tarjeta en Configuración (solo administrador) ---------- */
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
      window.auroAvisoPremiumV1(t, error ? { titulo: 'Pantalla', icono: '❌', color: '#b91c1c' } : undefined);
    }
  }
  var pintado = '';
  function pintarCfg() {
    var pantalla = document.getElementById('configuracion');
    if (!pantalla) return;
    var box = document.getElementById('iasynAjustesPantallaCfg');
    if (rol() !== 'ADMINISTRADOR') { if (box) box.remove(); pintado = ''; return; }
    var firma = (soloImportantes() ? 'I' : 'T') + (finalizarVisible() ? 'S' : 'N');
    if (box && firma === pintado) return;
    if (!box) {
      box = document.createElement('div');
      box.id = 'iasynAjustesPantallaCfg';
      box.className = 'cardx p-4';
      box.style.marginTop = '16px';
      var ancla = document.getElementById('auraErpCfg') || document.getElementById('auroModulosCard') || pantalla.querySelector('.cardx');
      if (ancla) ancla.insertAdjacentElement('afterend', box); else pantalla.appendChild(box);
    }
    pintado = firma;
    box.innerHTML =
      '<h5 class="fw-bold mb-1"><i class="bi bi-display me-2"></i>Pantalla de la consulta</h5>' +
      '<p class="text-muted mb-2">Solo cambia lo que se ve. No toca datos clínicos.</p>' +
      '<div class="aap-fila"><div><b>Avisos en pantalla</b><small>«Solo importantes»: los avisos de trabajo no salen; los errores salen y quedan hasta cerrarlos.</small></div>' +
      '<select class="form-select" id="aapAvisos"><option value="TODOS"' + (soloImportantes() ? '' : ' selected') + '>Todos (como hasta ahora)</option><option value="IMPORTANTES"' + (soloImportantes() ? ' selected' : '') + '>Solo importantes</option></select></div>' +
      '<div class="aap-fila"><div><b>Botón flotante «Finalizar»</b><small>El Finalizar del Historial de atenciones sigue siempre disponible.</small></div>' +
      '<select class="form-select" id="aapFinalizar"><option value="SI"' + (finalizarVisible() ? ' selected' : '') + '>Mostrar</option><option value="NO"' + (finalizarVisible() ? '' : ' selected') + '>Ocultar</option></select></div>';
    box.querySelector('#aapAvisos').onchange = function () { guardar('avisos_pantalla', this.value, 'Avisos en pantalla de la consulta (TODOS o IMPORTANTES)', this); };
    box.querySelector('#aapFinalizar').onchange = function () { guardar('finalizar_flotante_visible', this.value, 'Botón flotante Finalizar visible (SI o NO)', this); };
  }
  async function guardar(clave, valor, descripcion, control) {
    control.disabled = true;
    try {
      var r = await fetch(api(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ accion: 'guardarConfiguracion', data: { clave: clave, valor: valor, descripcion: descripcion, modulo: 'pantalla', tipo_dato: 'texto', estado: 'Activo' } })
      });
      var j = null; try { j = await r.json(); } catch (_) {}
      if (!j || j.success === false) throw new Error((j && j.message) || 'El servidor no confirmó el cambio.');
      if (window.auroConfiguracionCentro && typeof window.auroConfiguracionCentro === 'object') window.auroConfiguracionCentro[clave] = valor;
      else { window.auroConfiguracionCentro = {}; window.auroConfiguracionCentro[clave] = valor; }
      aviso('Guardado. Queda así hasta que lo vuelvas a cambiar.');
    } catch (e) {
      aviso('No se guardó el cambio: ' + e.message, true);
    } finally {
      control.disabled = false; pintado = ''; aplicar(); pintarCfg();
    }
  }
})();
