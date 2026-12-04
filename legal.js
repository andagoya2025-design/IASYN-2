/* IASYN 2.9.4 · Páginas legales (privacidad.html y terminos.html).
 * Completa los datos del centro desde Configuración (lectura pública, sin sesión) y,
 * si existen, los del proveedor del sistema (claves proveedor_sistema_nombre,
 * proveedor_sistema_ruc, proveedor_sistema_correo). Solo lee: no guarda nada.
 * Si no hay conexión, la página se ve igual con textos generales.
 */
(function (w, d) {
  'use strict';
  function txt(v) { return String(v == null ? '' : v).trim(); }
  function poner(sel, valor, oculto) {
    d.querySelectorAll(sel).forEach(function (el) {
      if (valor) { el.textContent = valor; el.style.display = ''; }
      else if (oculto) el.style.display = 'none';
    });
  }
  function colorValido(c) { return /^#[0-9a-f]{3,8}$/i.test(txt(c)) ? txt(c) : ''; }

  d.querySelectorAll('[data-anio]').forEach(function (el) { el.textContent = String(new Date().getFullYear()); });
  poner('[data-centro="direccion"]', '', true);
  poner('[data-centro="correo"]', '', true);
  poner('[data-centro="whatsapp"]', '', true);

  function aplicar(c) {
    c = c && typeof c === 'object' ? c : {};
    var nombre = txt(c.nombre_clinica);
    if (nombre) { poner('[data-centro="nombre"]', nombre); d.title = d.title + ' · ' + nombre; }
    var ciudad = txt(c.ciudad_clinica);
    poner('[data-centro="ciudad-sep"]', ciudad ? ' · ' + ciudad : '', true);
    var dir = txt(c.direccion_clinica);
    poner('[data-centro="direccion"]', dir ? 'Dirección: ' + dir : '', true);
    var correo = txt(c.email_clinica);
    poner('[data-centro="correo"]', correo ? 'Correo: ' + correo : '', true);
    var wa = txt(c.whatsapp_clinica).replace(/\.0$/, '');
    if (wa && /^9\d{8}$/.test(wa)) wa = '0' + wa;
    poner('[data-centro="whatsapp"]', wa ? 'WhatsApp: ' + wa : '', true);

    var pNombre = txt(c.proveedor_sistema_nombre), pRuc = txt(c.proveedor_sistema_ruc), pCorreo = txt(c.proveedor_sistema_correo);
    if (pNombre) poner('[data-proveedor="nombre"]', 'IASYN (' + pNombre + ')');
    var linea = 'Sistema IASYN' + (pNombre ? ' · ' + pNombre : '') + (pRuc ? ' · RUC ' + pRuc : '') + (pCorreo ? ' · ' + pCorreo : '');
    poner('[data-proveedor="linea"]', linea);

    var c1 = colorValido(c.color_principal), c2 = colorValido(c.color_secundario);
    if (c1) d.documentElement.style.setProperty('--p', c1);
    if (c2) d.documentElement.style.setProperty('--p2', c2);
  }

  var api = txt((w.IASYN_CONFIG && (w.IASYN_CONFIG.publicApiUrl || w.IASYN_CONFIG.apiUrl)) || '');
  if (!/^https:\/\//.test(api)) return;
  var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  var reloj = ctl ? setTimeout(function () { ctl.abort(); }, 20000) : null;
  fetch(api + '?accion=obtenerConfiguracion&t=' + Date.now(), ctl ? { signal: ctl.signal } : undefined)
    .then(function (r) { return r.json(); })
    .then(function (j) { aplicar(j && j.data && !j.nombre_clinica ? j.data : j); })
    .catch(function () { /* sin conexión: textos generales */ })
    .then(function () { if (reloj) clearTimeout(reloj); });
})(window, document);
