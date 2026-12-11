/* =============================================================================
 * IASYN 2 · 2.24.0 · RESUMEN DEL PACIENTE (pantalla y papel)
 * -----------------------------------------------------------------------------
 * Bloque común que va ARRIBA de la vista integral y del informe clínico
 * histórico (como el «Resumen del paciente» de las normas IPS / form. 002 MSP):
 *   · Alergias primero y en rojo. Si no hay: «Sin alergias conocidas» (cuando el
 *     paciente las negó) o «No registrado» (cuando nadie lo anotó). Nunca vacío.
 *   · Diagnósticos, medicación, últimos signos vitales con fecha, embarazo.
 * SOLO PRESENTACIÓN: no lee el servidor, no guarda nada, no cambia datos.
 * Para deshacer: quitar la línea <script src="resumen_paciente.js"> de index.html
 * (la vista y el informe siguen funcionando igual que la 2.23.1).
 * ========================================================================== */
(function (w, d) {
  'use strict';
  if (w.iasynResumenPaciente) return;

  function txt(v) { return String(v == null ? '' : v).trim(); }
  function esc(v) {
    return txt(v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(v) { return txt(v).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  /* Palabras que NO son un dato clínico (casillas sin llenar, ayudas, etc.). */
  var VACIOS = /^(|-|—|0|n\/a|na|ninguno|pendiente|sin dato|sin datos|no registrado|no registrada|no registradas|seleccione|no aplica|no clasificado|null|undefined|\[\]|\{\})$/;
  function util(v) { return !VACIOS.test(norm(v)); }

  /* «Niega alergias conocidas.», «niega», «ninguna», «no refiere», «sin alergias»… */
  var NIEGA = /^(niega|negativo|ninguna|ninguno|no refiere|no conocida|no conocidas|no tiene|sin alergia|no presenta|nkda|no)\b/;

  /* Alergias: acepta el texto guardado por Antecedentes («Penicilinas | Reacción: rash; Lana»),
     el texto libre del paciente o una lista ya armada [{titulo, detalle}]. */
  function alergias(fuentes) {
    var items = [], visto = {}, nego = false, alguno = false;
    (Array.isArray(fuentes) ? fuentes : [fuentes]).forEach(function (f) {
      if (Array.isArray(f)) {
        f.forEach(function (x) {
          var t = txt(x && (x.titulo || x.nombre || x)), de = txt(x && x.detalle);
          if (!t || !util(t)) return;
          alguno = true;
          if (NIEGA.test(norm(t))) { nego = true; return; }
          var k = norm(t); if (visto[k]) return; visto[k] = 1; items.push({ titulo: t, detalle: de });
        });
        return;
      }
      var s = txt(f);
      if (!s || !util(s)) return;
      alguno = true;
      if (NIEGA.test(norm(s))) { nego = true; return; }
      s.split(/[;\n]+/).forEach(function (parte) {
        parte = txt(parte); if (!parte || !util(parte)) return;
        if (NIEGA.test(norm(parte))) { nego = true; return; }
        var p = parte.split('|').map(txt);
        var t = p[0], de = p.slice(1).join(' · ').replace(/^reacci[oó]n\s*:\s*/i, '');
        if (!t) return;
        var k = norm(t); if (visto[k]) return; visto[k] = 1; items.push({ titulo: t, detalle: de });
      });
    });
    return { estado: items.length ? 'si' : (nego ? 'no' : (alguno ? 'no' : 'nr')), items: items };
  }

  /* Unidades solo cuando el valor es un número suelto (no se cambia lo escrito). */
  var UNIDADES = { 'Peso': 'kg', 'Talla': 'cm', 'FC': 'lpm', 'FR': 'rpm', 'Temperatura': '°C', 'SatO₂': '%', 'Presión arterial': 'mmHg' };
  function conUnidad(etq, v) {
    v = txt(v);
    var u = UNIDADES[etq];
    if (!u) return v;
    if (/^\d+([.,]\d+)?$/.test(v) || (etq === 'Presión arterial' && /^\d{2,3}\s*\/\s*\d{2,3}$/.test(v))) return v + ' ' + u;
    return v;
  }

  function tarjeta(clase, icono, titulo, cuerpo, pie) {
    return '<div class="irp-card ' + clase + '"><div class="irp-card-h"><i class="bi ' + icono + '" aria-hidden="true"></i><span>' + esc(titulo) + '</span></div>' +
      '<div class="irp-card-b">' + cuerpo + '</div>' + (pie ? '<div class="irp-card-f">' + pie + '</div>' : '') + '</div>';
  }
  function lista(items, vacio) {
    var ok = (items || []).filter(function (x) { return x && util(x.titulo); });
    if (!ok.length) return '<p class="irp-vacio">' + esc(vacio || 'No registrado') + '</p>';
    return '<ul class="irp-lista">' + ok.map(function (x) {
      return '<li><b>' + esc(x.titulo) + '</b>' + (util(x.detalle) ? '<small>' + esc(x.detalle) + '</small>' : '') + '</li>';
    }).join('') + '</ul>';
  }

  /* r = { alergias:{estado,items}, dx:[{titulo,detalle}], meds:[{titulo,detalle}],
          vitales:{fecha, items:[[etiqueta,valor]]}, embarazo:{fum,fpp,sg,fecha}|null,
          titulo, nota } */
  function html(r) {
    r = r || {};
    instalarCSS();
    var a = r.alergias || { estado: 'nr', items: [] };
    var franja;
    if (a.estado === 'si') {
      franja = '<div class="irp-alergia irp-alergia-si" role="alert"><i class="bi bi-exclamation-octagon-fill" aria-hidden="true"></i><div><b>Alergias</b><span>' +
        a.items.map(function (x) { return '<em>' + esc(x.titulo) + (util(x.detalle) ? ' <small>(' + esc(x.detalle) + ')</small>' : '') + '</em>'; }).join('') + '</span></div></div>';
    } else if (a.estado === 'no') {
      franja = '<div class="irp-alergia irp-alergia-no"><i class="bi bi-shield-check" aria-hidden="true"></i><div><b>Alergias</b><span><em>Sin alergias conocidas</em></span></div></div>';
    } else {
      franja = '<div class="irp-alergia irp-alergia-nr"><i class="bi bi-question-circle" aria-hidden="true"></i><div><b>Alergias</b><span><em>No registrado</em> <small>· preguntar y anotar en Antecedentes</small></span></div></div>';
    }

    var vit = (r.vitales && Array.isArray(r.vitales.items)) ? r.vitales.items.filter(function (p) { return util(p[1]); }) : [];
    var vitHTML = vit.length
      ? '<div class="irp-vitales">' + vit.map(function (p) { return '<div><span>' + esc(p[0]) + '</span><b>' + esc(conUnidad(p[0], p[1])) + '</b></div>'; }).join('') + '</div>'
      : '<p class="irp-vacio">No registrado</p>';

    var tarjetas = [
      tarjeta('irp-dx', 'bi-journal-medical', 'Diagnósticos', lista(r.dx, 'Sin diagnóstico registrado')),
      tarjeta('irp-med', 'bi-capsule', 'Medicación', lista(r.meds, 'Sin medicación registrada')),
      tarjeta('irp-vit', 'bi-heart-pulse', 'Signos vitales', vitHTML, r.vitales && util(r.vitales.fecha) ? esc(r.vitales.fecha) : '')
    ];
    var e = r.embarazo;
    if (e && (util(e.fum) || util(e.fpp) || util(e.sg))) {
      tarjetas.push(tarjeta('irp-emb', 'bi-gender-female', 'Embarazo',
        '<div class="irp-vitales">' +
        (util(e.sg) ? '<div><span>Edad gestacional</span><b>' + esc(e.sg) + '</b></div>' : '') +
        (util(e.fum) ? '<div><span>FUM</span><b>' + esc(e.fum) + '</b></div>' : '') +
        (util(e.fpp) ? '<div><span>FPP</span><b>' + esc(e.fpp) + '</b></div>' : '') +
        '</div>', util(e.fecha) ? esc(e.fecha) : ''));
    }

    return '<section class="irp" data-iasyn-resumen-paciente>' +
      '<div class="irp-titulo"><i class="bi bi-person-badge" aria-hidden="true"></i> ' + esc(r.titulo || 'Resumen del paciente') + '</div>' +
      franja +
      '<div class="irp-grid">' + tarjetas.join('') + '</div>' +
      (r.nota ? '<p class="irp-nota">' + esc(r.nota) + '</p>' : '') +
      '</section>';
  }

  /* Estilos: pantalla (tarjetas que se acomodan solas: 1 columna en teléfono,
     2 en tablet, 4 en computadora) y papel (compacto, 2 columnas, sin sombras). */
  var CSS =
    '.irp{margin:0 0 14px;font-family:inherit;color:#18212f}' +
    '.irp-titulo{font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--iasyn-c1,#7a174f);margin:0 0 8px;display:flex;align-items:center;gap:6px}' +
    '.irp-alergia{display:flex;gap:10px;align-items:flex-start;border-radius:12px;padding:10px 12px;margin:0 0 10px;border:1px solid}' +
    '.irp-alergia>i{font-size:20px;line-height:1;margin-top:1px}' +
    '.irp-alergia b{display:block;font-size:11px;letter-spacing:.06em;text-transform:uppercase}' +
    '.irp-alergia span{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:15px;font-weight:700}' +
    '.irp-alergia em{font-style:normal}.irp-alergia small{font-weight:500;font-size:12.5px}' +
    '.irp-alergia-si{background:#fef2f2;border-color:#fca5a5;color:#991b1b}' +
    '.irp-alergia-no{background:#f0fdf4;border-color:#bbf7d0;color:#166534}' +
    '.irp-alergia-nr{background:#fffbeb;border-color:#fde68a;color:#92400e}' +
    '.irp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:10px}' +
    '.irp-card{background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:10px 12px;min-width:0;display:flex;flex-direction:column}' +
    '.irp-card-h{display:flex;align-items:center;gap:6px;font-size:11px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:#64748b;margin-bottom:6px}' +
    '.irp-card-h i{color:var(--iasyn-c1,#7a174f);font-size:14px}' +
    '.irp-card-b{flex:1 1 auto;font-size:14px;line-height:1.4}' +
    '.irp-card-f{margin-top:6px;font-size:11.5px;color:#64748b}' +
    '.irp-lista{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px}' +
    '.irp-lista li{min-width:0;overflow-wrap:anywhere}.irp-lista b{font-weight:700;display:block}.irp-lista small{display:block;color:#64748b;font-size:12.5px}' +
    '.irp-vacio{margin:0;color:#94a3b8;font-style:italic;font-size:13.5px}' +
    '.irp-vitales{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 10px}' +
    '.irp-vitales span{display:block;font-size:10.5px;color:#64748b;text-transform:uppercase;letter-spacing:.04em}.irp-vitales b{font-size:15px;overflow-wrap:anywhere}' +
    '.irp-nota{margin:8px 0 0;font-size:11.5px;color:#64748b}' +
    /* El código técnico de la atención ya no se muestra (sigue en el sistema para soporte). */
    '#auroVistaIntegralOverlay .avi-technical-id{display:none!important}' +
    /* Dentro de la vista integral: mismo ancho que el resto de la hoja en computadora. */
    '#auroVistaIntegralOverlay .avi-body>.irp{box-sizing:border-box}' +
    '@media(min-width:981px){#auroVistaIntegralOverlay .avi-body>.irp{width:min(1120px,calc(100% - 36px));margin:18px auto 16px}' +
    '#auroVistaIntegralOverlay .avi-body>.irp+.avi-overview-block{border-radius:10px 10px 0 0;padding-top:26px}}' +
    '@media(max-width:980px){#auroVistaIntegralOverlay .avi-body>.irp{margin:4px 0 12px}}' +
    '@media print{' +
      '.irp{margin:0 0 8px;break-inside:avoid;page-break-inside:avoid}' +
      '.irp-titulo{font-size:9.5px;margin:0 0 4px}' +
      '.irp-alergia{border-radius:5px;padding:5px 8px;margin:0 0 6px}.irp-alergia>i{font-size:13px}' +
      '.irp-alergia b{font-size:8px}.irp-alergia span{font-size:11.5px;gap:2px 10px}.irp-alergia small{font-size:9.5px}' +
      '.irp-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:5px}' +
      '.irp-card{border-radius:5px;padding:5px 8px;break-inside:avoid}' +
      '.irp-card-h{font-size:8px;margin-bottom:3px}.irp-card-h i{font-size:10px}' +
      '.irp-card-b{font-size:10.5px}.irp-card-f{font-size:8.5px;margin-top:3px}' +
      '.irp-lista{gap:2px}.irp-lista small{font-size:9px}.irp-vacio{font-size:10px}' +
      '.irp-vitales{grid-template-columns:repeat(3,minmax(0,1fr));gap:2px 8px}.irp-vitales span{font-size:7.5px}.irp-vitales b{font-size:11px}' +
      '.irp-nota{font-size:8.5px}' +
    '}';
  function instalarCSS() {
    if (d.getElementById('iasynResumenPacienteCSS')) return;
    var s = d.createElement('style');
    s.id = 'iasynResumenPacienteCSS';
    s.textContent = CSS;
    (d.head || d.documentElement).appendChild(s);
  }

  /* Código de control del documento: corto, legible y siempre el mismo para el
     mismo contenido (FNV-1a de 32 bits × 2). Sirve para reconocer una copia. */
  function codigo(prefijo, base) {
    var s = txt(base), h1 = 0x811c9dc5, h2 = 0x01000193 ^ s.length;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
      h2 = Math.imul(h2 ^ c, 2246822519) >>> 0;
    }
    var A = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', out = '';
    var n = [h1, h2];
    for (var k = 0; k < 2; k++) { var v = n[k]; for (var j = 0; j < 4; j++) { out += A[v & 31]; v = v >>> 5; } if (k === 0) out += '-'; }
    return (prefijo || 'IASYN') + '-' + out;
  }

  /* Quién emite el documento: sale de la sesión (nombre y rol). */
  function emisor() {
    var leer = function (k) { try { return JSON.parse(sessionStorage.getItem(k) || '{}') || {}; } catch (_e) { return {}; } };
    var s = leer('iasyn_seguridad_sesion'), u = leer('iasyn_seguridad_usuario');
    if (!Object.keys(u).length) u = leer('aurosanax_seguridad_usuario');
    var su = (s && typeof s.usuario === 'object' && s.usuario) ? s.usuario : {};
    var x = Object.assign({}, u, su);
    return {
      nombre: txt(x.nombre_completo || x.nombre || x.nombres || x.usuario || x.correo || ''),
      rol: (function (r) { r = txt(r).toLowerCase(); return r ? r.charAt(0).toUpperCase() + r.slice(1) : ''; })(x.rol),
      id_medico: txt(x.id_medico || '')
    };
  }

  var LEYENDA_LOPDP = 'Documento confidencial con datos personales de salud. Uso exclusivo del paciente y de los profesionales autorizados. ' +
    'Está prohibida su reproducción o entrega a terceros sin consentimiento del titular (Ley Orgánica de Protección de Datos Personales, Ecuador).';

  try { instalarCSS(); } catch (_eC) {}
  w.iasynResumenPaciente = Object.freeze({
    version: '2.24.0',
    html: html,
    alergias: alergias,
    codigo: codigo,
    emisor: emisor,
    instalarCSS: instalarCSS,
    leyenda: LEYENDA_LOPDP,
    util: util
  });
})(window, document);
