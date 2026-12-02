/* IASYN 2.7.0 · Panel «Firma en esta computadora» (Configuración, solo administrador)
 * - Prueba si el motor IASYN Firma responde en ESTA computadora (aviso sin datos).
 * - Lista las computadoras con motor y los médicos que todavía no tienen una lista.
 * - Guía corta para instalar el motor y el certificado (.p12/.pfx).
 * - Solo lee. No firma, no toca certificados, QR ni el motor.
 * Para deshacer: quitar la pestaña «Firma» y la línea de este archivo en configuracion.html.
 */
(function (w, d) {
  'use strict';
  if (w.iasynPanelFirma) return;

  function txt(v) { return String(v == null ? '' : v).trim(); }
  function esc(v) { return txt(v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function api() { return txt(w.API_URL || (w.IASYN_CONFIG && w.IASYN_CONFIG.apiUrl) || ''); }
  var MOTOR = 'http://127.0.0.1:48761/iasyn/v3/despertar';

  function html() {
    return '' +
      '<div class="cardx p-4">' +
      '<h5 class="mb-1"><i class="bi bi-pen me-1"></i> Firma en esta computadora</h5>' +
      '<p class="text-muted small mb-3">Revise si el motor IASYN Firma está listo aquí y en las demás computadoras de la clínica. Solo lectura: no cambia nada.</p>' +
      '<div class="d-flex gap-2 flex-wrap mb-2">' +
      '<button type="button" class="btn-auro" id="ifpProbar"><i class="bi bi-plug me-1"></i> Probar motor en esta computadora</button>' +
      '<button type="button" class="btn-soft" id="ifpActualizar"><i class="bi bi-arrow-clockwise me-1"></i> Actualizar lista</button>' +
      '</div>' +
      '<div id="ifpEstado" class="small mb-3" aria-live="polite">Toque «Probar motor» para revisar esta computadora.</div>' +
      '<h6 class="mt-2">Computadoras con motor</h6><div id="ifpEquipos" class="small text-muted">Cargando…</div>' +
      '<h6 class="mt-3">Médicos</h6><div id="ifpMedicos" class="small text-muted">Cargando…</div>' +
      '<details class="mt-3"><summary class="fw-bold">Cómo instalar la firma en una computadora nueva</summary>' +
      '<ol class="small mt-2 mb-0">' +
      '<li>Pida a su proveedor el instalador <b>IASYN Firma</b> (archivo .exe) y ábralo en la computadora del médico.</li>' +
      '<li>Al terminar, el motor queda encendido solo cada vez que se prende la computadora.</li>' +
      '<li>Abra <b>IASYN Firma Configuración</b> y cargue el certificado del médico (archivo <b>.p12</b> o <b>.pfx</b>). La clave del certificado la escribe el médico; IASYN no la guarda.</li>' +
      '<li>Elija <b>firma automática</b> (no pregunta cada vez) o <b>manual</b> (pide la clave al firmar).</li>' +
      '<li>Vuelva aquí y toque «Probar motor». Después, en la lista, esa computadora debe salir «En línea».</li>' +
      '</ol></details>' +
      '</div>';
  }

  async function probarMotor() {
    var el = d.getElementById('ifpEstado');
    el.textContent = 'Probando…';
    var c = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var t = c ? setTimeout(function () { c.abort(); }, 2500) : null;
    try {
      var r = await fetch(MOTOR, { method: 'POST', mode: 'cors', cache: 'no-store', signal: c ? c.signal : undefined });
      /* 200 = motor nuevo; 404 = motor anterior que igual responde. */
      el.innerHTML = (r.ok || r.status === 404)
        ? '<span class="text-success fw-bold"><i class="bi bi-check-circle me-1"></i>El motor responde en esta computadora.</span>' + (r.status === 404 ? ' <span class="text-muted">(versión anterior: conviene actualizarlo)</span>' : '')
        : '<span class="text-warning fw-bold">El motor respondió con un aviso (' + r.status + '). Reinicie IASYN Firma.</span>';
    } catch (_e) {
      el.innerHTML = '<span class="text-danger fw-bold"><i class="bi bi-x-circle me-1"></i>El motor no responde en esta computadora.</span> Si aquí se firma, instálelo o enciéndalo (vea la guía de abajo).';
    } finally { if (t) clearTimeout(t); }
  }

  async function cargarLista() {
    var eqEl = d.getElementById('ifpEquipos'), mEl = d.getElementById('ifpMedicos');
    eqEl.textContent = 'Cargando…'; mEl.textContent = 'Cargando…';
    try {
      var r = await fetch(api() + '?accion=iasynPanelFirma&t=' + Date.now());
      var j = await r.json();
      if (!j || j.success === false) throw new Error((j && j.message) || 'No se pudo leer.');
      var eqs = Array.isArray(j.equipos) ? j.equipos : [];
      eqEl.innerHTML = eqs.length
        ? '<ul class="list-unstyled mb-0">' + eqs.map(function (e) {
            return '<li class="mb-1">' + (e.en_linea ? '<span class="badge bg-success">En línea</span>' : '<span class="badge bg-secondary">Apagada</span>') +
              ' <b>' + esc(e.equipo) + '</b> · motor ' + esc(e.version || '—') + ' · ' + esc(e.medicos) + ' médico(s) · último aviso: ' + esc(e.ultimo_aviso || '—') + '</li>';
          }).join('') + '</ul>'
        : 'Todavía ninguna computadora tiene el motor. Use la guía de abajo.';
      var meds = Array.isArray(j.medicos) ? j.medicos : [];
      var sin = meds.filter(function (m) { return !m.tiene_pc; });
      mEl.innerHTML = !meds.length ? 'No hay médicos registrados.'
        : (sin.length
          ? '<span class="text-warning fw-bold">Sin computadora lista para firmar:</span> ' + sin.map(function (m) { return esc(m.nombre); }).join(', ') +
            '. <span class="text-muted">Cargue su certificado en el motor de su computadora.</span>'
          : '<span class="text-success fw-bold">Todos los médicos tienen al menos una computadora lista.</span>');
    } catch (err) {
      var m = txt(err && err.message);
      eqEl.textContent = /acci[oó]n|reconoc|no v[aá]lida/i.test(m) ? 'Falta pegar el SCRIB 26 en el script para ver la lista.' : (m || 'No se pudo leer la lista.');
      mEl.textContent = '';
    }
  }

  w.iasynPanelFirma = function (contenedor) {
    if (!contenedor) return;
    if (!contenedor.dataset.iasynFirma) {
      contenedor.dataset.iasynFirma = '1';
      contenedor.innerHTML = html();
      d.getElementById('ifpProbar').onclick = probarMotor;
      d.getElementById('ifpActualizar').onclick = cargarLista;
    }
    cargarLista();
  };
})(window, document);
