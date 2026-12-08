/* ============================================================
 * IASYN 2 · 2.21.0 · FINANZAS PARTE 2 (08/12/2026)
 * «💰 Rentabilidad» (Configuración › Finanzas) y «🧾 Cierre de caja» (Secretaría › Caja).
 * Usa SOLO las rutas del SCRIB 37: iasynResumenRango, iasynCajaEsperado, iasynCajaCerrar, iasynCajaCierres.
 * Archivo aparte: no cambia caja.js ni config-finanzas.js. Con un script anterior muestra
 * «Falta el SCRIB 37» y todo lo demás sigue igual. Para deshacer: quitar su <script>.
 * Es contabilidad de gestión (rentabilidad): no reemplaza la contabilidad tributaria (SRI).
 * ============================================================ */
(function (w, d) {
  'use strict';
  if (w.__iasynRentabilidad) return;
  w.__iasynRentabilidad = '2.21.0';

  /* ---------- utilidades ---------- */
  function $(id) { return d.getElementById(id); }
  function txt(v) { return String(v == null ? '' : v).trim(); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(v) { var n = Number(String(v == null ? 0 : v).replace(',', '.')); return isFinite(n) ? n : 0; }
  function plata(v) { var n = num(v); return (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('es-EC', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function dos(n) { return ('0' + n).slice(-2); }
  function hoyISO() { var f = new Date(); return f.getFullYear() + '-' + dos(f.getMonth() + 1) + '-' + dos(f.getDate()); }
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  function fechaCorta(iso) { var s = txt(iso); return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : s; }
  function api() { return txt(w.API_URL || w.APP_SCRIPT_URL || (w.IASYN_CONFIG && w.IASYN_CONFIG.apiUrl) || ''); }
  function token() {
    try { return txt(sessionStorage.getItem('iasyn_seguridad_token') || sessionStorage.getItem('aurosanax_seguridad_token') || ''); } catch (_e) { return ''; }
  }
  function aviso(t, tipo) { if (w.iasynNotificar) w.iasynNotificar(t, tipo || 'ok'); }
  async function pedir(accion, data) {
    var url = api();
    if (!url) throw new Error('No hay conexión con el servidor de la clínica.');
    var r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, cache: 'no-store',
      body: JSON.stringify({ accion: accion, iasyn_token: token(), data: data || {} }) });
    if (!r.ok) throw new Error('El servidor no respondió (' + r.status + ').');
    var j = await r.json();
    if (!j || j.success === false) {
      var m = txt(j && (j.message || j.error));
      if (/acci[oó]n|no v[aá]lid|reconoc|desconoc/i.test(m)) m = 'Falta pegar el SCRIB 37 en el script de la clínica.';
      throw new Error(m || 'No se pudo leer.');
    }
    return j;
  }
  function marca() {
    var m = {};
    try { m = JSON.parse(localStorage.getItem('iasyn_marca_v1') || '{}') || {}; } catch (_e) {}
    var cs = w.getComputedStyle ? w.getComputedStyle(d.documentElement) : null;
    var c1 = txt(cs && cs.getPropertyValue('--iasyn-c1')) || txt(cs && cs.getPropertyValue('--primary')) || '#8b1e5a';
    if (/var\(/.test(c1)) c1 = txt(cs && cs.getPropertyValue('--primary')) || '#8b1e5a';
    return { nombre: txt(m.nombre_clinica) || txt(d.title).split('|')[0] || 'Clínica', logo: txt(m.logo_url), c1: c1 };
  }

  /* ---------- estilos (paleta de cada clínica) ---------- */
  function estilos() {
    if ($('iasynRentCss')) return;
    var s = d.createElement('style'); s.id = 'iasynRentCss';
    s.textContent = [
      '.irt{font-family:inherit;color:var(--iasyn-texto,#1f2937)}',
      '.irt *{box-sizing:border-box}',
      '.irt-card{background:#fff;border:1px solid #e2e8f0;border-radius:22px;padding:20px;margin-bottom:18px;box-shadow:var(--iasyn-sombra,0 8px 24px rgba(15,23,42,.06))}',
      '.irt-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:14px}',
      '.irt-head h4{margin:0;font-weight:850;font-size:20px}.irt-head p{margin:4px 0 0;color:#64748b;font-size:13.5px}',
      '.irt-chips{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;-webkit-overflow-scrolling:touch;scrollbar-width:none}',
      '.irt-chips::-webkit-scrollbar{display:none}',
      '.irt-chip{flex:0 0 auto;border:1px solid #e2e8f0;background:#f8fafc;color:#334155;border-radius:999px;padding:8px 14px;font-weight:800;font-size:13px;cursor:pointer;min-height:38px}',
      '.irt-chip.on{background:var(--iasyn-c1,#8b1e5a);border-color:var(--iasyn-c1,#8b1e5a);color:#fff}',
      '.irt-fechas{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0 4px}',
      '.irt-fechas input{border:1px solid #cbd5e1;border-radius:12px;padding:8px 10px;font:inherit;min-height:40px;max-width:180px}',
      '.irt-btn{display:inline-flex;align-items:center;gap:6px;border:0;border-radius:12px;padding:9px 14px;font-weight:800;font-size:13.5px;cursor:pointer;min-height:40px;background:var(--iasyn-c1,#8b1e5a);color:#fff}',
      '.irt-btn.ln{background:#fff;color:var(--iasyn-c1,#8b1e5a);border:1px solid var(--iasyn-c1,#8b1e5a)}',
      '.irt-btn:disabled{opacity:.55;cursor:default}',
      '.irt-frase{border-radius:20px;padding:18px 20px;margin:14px 0;font-size:19px;font-weight:850;line-height:1.35}',
      '.irt-frase small{display:block;font-size:13.5px;font-weight:700;opacity:.85;margin-top:4px}',
      '.irt-ok{background:#f0fdf4;color:#166534;border:1px solid #bbf7d0}.irt-mal{background:#fff1f2;color:#be123c;border:1px solid #fecdd3}.irt-neu{background:#f8fafc;color:#334155;border:1px solid #e2e8f0}',
      '.irt-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}',
      '.irt-kpi{border:1px solid #e2e8f0;border-radius:18px;padding:13px 14px;background:#fff}',
      '.irt-kpi small{display:block;color:#64748b;font-weight:800;font-size:12.5px}',
      '.irt-kpi b{display:block;font-size:22px;letter-spacing:-.02em;margin-top:3px;overflow-wrap:anywhere}',
      '.irt-var{display:inline-block;font-size:11.5px;font-weight:850;border-radius:999px;padding:2px 8px;margin-top:5px}',
      '.irt-up{background:#dcfce7;color:#166534}.irt-down{background:#ffe4e6;color:#be123c}.irt-eq{background:#f1f5f9;color:#475569}',
      '.irt-ideas{list-style:none;padding:0;margin:14px 0 0;display:grid;gap:8px}',
      '.irt-ideas li{background:var(--iasyn-suave,#fdf2f8);border-radius:14px;padding:10px 12px;font-size:14px;font-weight:650;line-height:1.4}',
      '.irt h5{font-weight:850;font-size:16px;margin:20px 0 10px}',
      '.irt-tabla{width:100%;border-collapse:separate;border-spacing:0;font-size:14px}',
      '.irt-tabla th{text-align:left;color:#64748b;font-size:12px;font-weight:850;padding:8px 10px;border-bottom:1px solid #e2e8f0;white-space:nowrap}',
      '.irt-tabla td{padding:10px;border-bottom:1px solid #f1f5f9;vertical-align:top}',
      '.irt-tabla td.n,.irt-tabla th.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}',
      '.irt-v{color:#166534;font-weight:850}.irt-r{color:#be123c;font-weight:850}',
      '.irt-lista{display:none}',
      '.irt-fila{border:1px solid #e2e8f0;border-radius:16px;padding:12px;margin-bottom:8px}',
      '.irt-fila strong{display:block;font-size:14.5px;margin-bottom:6px}',
      '.irt-fila div{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;font-size:12.5px;color:#64748b}',
      '.irt-fila div b{display:block;font-size:14px;color:#0f172a}',
      '.irt-nota{margin-top:16px;font-size:12.5px;color:#64748b;background:#f8fafc;border-radius:14px;padding:10px 12px;line-height:1.45}',
      '.irt-cargando{padding:26px;text-align:center;color:#64748b;font-weight:700}',
      '.irt-error{padding:14px;border-radius:14px;background:#fff7ed;color:#9a3412;font-weight:700}',
      '.irt-caja-f{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;gap:8px;align-items:center;padding:10px 0;border-bottom:1px solid #f1f5f9}',
      '.irt-caja-f input{width:100%;border:1px solid #cbd5e1;border-radius:12px;padding:8px 10px;font:inherit;text-align:right;min-height:40px}',
      '.irt-caja-f .n{text-align:right;font-variant-numeric:tabular-nums}',
      '.irt-caja-h{font-size:12px;color:#64748b;font-weight:850}',
      '.irt-tot{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:12px;font-weight:850;font-size:15px}',
      '.irt-hecho{border:1px solid #bbf7d0;background:#f0fdf4;border-radius:16px;padding:12px;margin:10px 0;font-size:14px}',
      '.irt-modal{position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:2000;display:flex;align-items:flex-end;justify-content:center}',
      '.irt-modal>.irt-card{width:100%;max-width:720px;max-height:92vh;overflow:auto;margin:0;border-radius:24px 24px 0 0;padding-bottom:calc(20px + env(safe-area-inset-bottom))}',
      '@media (min-width:700px){.irt-modal{align-items:center}.irt-modal>.irt-card{border-radius:24px}}',
      '@media (max-width:767px){.irt-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.irt-tabla-w{display:none}.irt-lista{display:block}.irt-frase{font-size:17px}.irt-kpi b{font-size:19px}',
      '.irt-caja-f{grid-template-columns:1fr 1fr}.irt-caja-f .irt-caja-h:nth-child(n+3){display:none}.irt-caja-h{display:none}}'
    ].join('\n');
    d.head.appendChild(s);
  }

  /* ============================================================
   * 1) RENTABILIDAD
   * ============================================================ */
  var PERIODOS = [['hoy', 'Hoy'], ['dia', 'Un día'], ['semana', 'Semana'], ['mes', 'Mes'], ['trimestre', 'Trimestre'], ['semestre', 'Semestre'], ['anio', 'Año'], ['rango', 'Desde–hasta']];
  var R = { tipo: 'mes', fecha: hoyISO(), desde: '', hasta: '', datos: null, cargando: false };

  function etiqueta(j) {
    var a = txt(j.desde), b = txt(j.hasta), t = txt(j.tipo);
    if (!a) return 'este periodo';
    var y = a.slice(0, 4), m = +a.slice(5, 7);
    if (t === 'dia') return a === hoyISO() ? 'hoy' : 'el ' + fechaCorta(a);
    if (t === 'semana') return 'la semana del ' + fechaCorta(a) + ' al ' + fechaCorta(b);
    if (t === 'mes') return MESES[m - 1] + ' ' + y;
    if (t === 'trimestre') return 'el ' + (Math.floor((m - 1) / 3) + 1) + '.º trimestre de ' + y;
    if (t === 'semestre') return 'el ' + (m <= 6 ? '1.er' : '2.º') + ' semestre de ' + y;
    if (t === 'anio') return 'el año ' + y;
    return 'del ' + fechaCorta(a) + ' al ' + fechaCorta(b);
  }
  function chipVar(pct, alReves) {
    if (pct === null || pct === undefined || pct === '') return '<span class="irt-var irt-eq">sin dato anterior</span>';
    var p = num(pct), bueno = alReves ? p < 0 : p > 0;
    if (p === 0) return '<span class="irt-var irt-eq">= igual que antes</span>';
    return '<span class="irt-var ' + (bueno ? 'irt-up' : 'irt-down') + '">' + (p > 0 ? '▲ +' : '▼ ') + p.toLocaleString('es-EC') + ' % vs. anterior</span>';
  }
  function ideas(j) {
    var a = j.actual || {}, c = j.comparacion || {}, out = [];
    var serv = (a.por_servicio || []).filter(function (s) { return num(s.cobras) > 0; });
    if (!num(a.numero_atenciones)) { out.push('📭 No hay atenciones en este periodo.'); return out; }
    if (c.facturacion_pct !== null && c.facturacion_pct !== undefined) {
      var f = num(c.facturacion_pct);
      out.push(f > 0 ? '📈 Facturaste ' + f.toLocaleString('es-EC') + ' % más que en el periodo anterior.' : (f < 0 ? '📉 Facturaste ' + Math.abs(f).toLocaleString('es-EC') + ' % menos que en el periodo anterior.' : '➖ Facturaste lo mismo que en el periodo anterior.'));
    }
    if (c.utilidad_pct !== null && c.utilidad_pct !== undefined && num(c.utilidad_pct) !== 0) {
      var u = num(c.utilidad_pct);
      out.push(u > 0 ? '💚 Tu ganancia subió ' + u.toLocaleString('es-EC') + ' %.' : '⚠️ Tu ganancia bajó ' + Math.abs(u).toLocaleString('es-EC') + ' %.');
    }
    if (serv.length) {
      var top = serv.slice().sort(function (x, y) { return num(y.ganas) - num(x.ganas); })[0];
      if (num(top.ganas) > 0) out.push('⭐ El servicio que más te deja es «' + txt(top.nombre) + '»: ' + plata(top.ganas) + '.');
      var pierden = serv.filter(function (s) { return num(s.ganas) < 0; });
      if (pierden.length) out.push('🔴 Pierdes dinero en: ' + pierden.map(function (s) { return '«' + txt(s.nombre) + '»'; }).join(', ') + '. Revisa su precio o su costo.');
      var sinCosto = serv.filter(function (s) { return num(s.te_cuesta) === 0; });
      if (sinCosto.length) out.push('📝 ' + sinCosto.length + (sinCosto.length === 1 ? ' servicio no tiene' : ' servicios no tienen') + ' costo de materiales: la ganancia puede verse más alta de lo real (Configuración › Servicios).');
    }
    var med = (a.por_medico || []).filter(function (x) { return num(x.cobras) > 0; });
    if (med.length > 1) out.push('🩺 Quien más facturó: ' + txt(med[0].nombre) + ' (' + plata(med[0].cobras) + ').');
    if (num(a.cuentas_por_cobrar) > 0) out.push('🧾 Te deben ' + plata(a.cuentas_por_cobrar) + ' de lo atendido en este periodo.');
    return out;
  }
  function tablaServicios(lista) {
    if (!lista.length) return '<div class="irt-nota">Sin servicios cobrados en este periodo.</div>';
    var filas = lista.map(function (s) {
      var g = num(s.ganas);
      return '<tr><td>' + esc(s.nombre) + '</td><td class="n">' + num(s.cantidad) + '</td><td class="n">' + plata(s.cobras) + '</td><td class="n">' + plata(s.te_cuesta) + '</td><td class="n ' + (g < 0 ? 'irt-r' : 'irt-v') + '">' + plata(g) + '</td></tr>';
    }).join('');
    var tarjetas = lista.map(function (s) {
      var g = num(s.ganas);
      return '<div class="irt-fila"><strong>' + esc(s.nombre) + ' <span style="color:#64748b;font-weight:700">× ' + num(s.cantidad) + '</span></strong><div><span>Cobras<b>' + plata(s.cobras) + '</b></span><span>Te cuesta<b>' + plata(s.te_cuesta) + '</b></span><span>Ganas<b class="' + (g < 0 ? 'irt-r' : 'irt-v') + '">' + plata(g) + '</b></span></div></div>';
    }).join('');
    return '<div class="irt-tabla-w" style="overflow-x:auto"><table class="irt-tabla"><thead><tr><th>Servicio</th><th class="n">Veces</th><th class="n">Cobras</th><th class="n">Te cuesta</th><th class="n">Ganas</th></tr></thead><tbody>' + filas + '</tbody></table></div><div class="irt-lista">' + tarjetas + '</div>';
  }
  function tablaMedicos(lista) {
    if (!lista.length) return '<div class="irt-nota">Sin atenciones por médico en este periodo.</div>';
    var filas = lista.map(function (x) {
      var g = num(x.ganas_clinica);
      return '<tr><td>' + esc(x.nombre) + '</td><td class="n">' + num(x.atenciones) + '</td><td class="n">' + plata(x.cobras) + '</td><td class="n">' + plata(x.comision) + '</td><td class="n ' + (g < 0 ? 'irt-r' : 'irt-v') + '">' + plata(g) + '</td></tr>';
    }).join('');
    var tarjetas = lista.map(function (x) {
      var g = num(x.ganas_clinica);
      return '<div class="irt-fila"><strong>' + esc(x.nombre) + ' <span style="color:#64748b;font-weight:700">· ' + num(x.atenciones) + ' atenciones</span></strong><div><span>Cobró<b>' + plata(x.cobras) + '</b></span><span>Su pago<b>' + plata(x.comision) + '</b></span><span>Deja<b class="' + (g < 0 ? 'irt-r' : 'irt-v') + '">' + plata(g) + '</b></span></div></div>';
    }).join('');
    return '<div class="irt-tabla-w" style="overflow-x:auto"><table class="irt-tabla"><thead><tr><th>Médico</th><th class="n">Atenciones</th><th class="n">Cobró</th><th class="n">Su pago</th><th class="n">Deja a la clínica</th></tr></thead><tbody>' + filas + '</tbody></table></div><div class="irt-lista">' + tarjetas + '</div>';
  }
  function frase(j) {
    var a = j.actual || {}, u = num(a.utilidad), et = etiqueta(j);
    var cls = u > 0 ? 'irt-ok' : (u < 0 ? 'irt-mal' : 'irt-neu');
    var t = u > 0 ? 'En ' + et + ' ganaste ' + plata(u) : (u < 0 ? 'En ' + et + ' perdiste ' + plata(Math.abs(u)) : 'En ' + et + ' quedaste en cero');
    var sub = [];
    if (a.consultas_para_cubrir_gastos) sub.push('Necesitas ' + a.consultas_para_cubrir_gastos + ' consultas para cubrir los gastos fijos');
    if (num(a.numero_atenciones)) sub.push(num(a.numero_atenciones) + ' atenciones · margen ' + num(a.margen_pct).toLocaleString('es-EC') + ' %');
    return { cls: cls, texto: t + (sub.length ? ' · ' + sub.join(' · ') : ''), html: '<div class="irt-frase ' + cls + '">' + esc(t) + (sub.length ? '<small>' + esc(sub.join(' · ')) + '</small>' : '') + '</div>' };
  }
  function kpis(j) {
    var a = j.actual || {}, c = j.comparacion || {};
    function k(t, v, extra) { return '<div class="irt-kpi"><small>' + t + '</small><b>' + v + '</b>' + (extra || '') + '</div>'; }
    return '<div class="irt-kpis">' +
      k('Facturado', plata(a.facturacion), chipVar(c.facturacion_pct)) +
      k('Te costó todo', plata(a.total_costos)) +
      k('Ganancia', '<span class="' + (num(a.utilidad) < 0 ? 'irt-r' : 'irt-v') + '">' + plata(a.utilidad) + '</span>', chipVar(c.utilidad_pct)) +
      k('Dinero que entró', plata(a.caja_entro), chipVar(c.caja_pct)) +
      k('Atenciones', String(num(a.numero_atenciones)), chipVar(c.atenciones_pct)) +
      k('Te deben', plata(a.cuentas_por_cobrar)) +
      '</div>';
  }
  function cajaFormas(a) {
    var f = a.caja_por_forma || [];
    if (!f.length) return '';
    return '<h5>💵 Dinero que entró, por forma de pago</h5><div class="irt-kpis">' + f.map(function (x) {
      return '<div class="irt-kpi"><small>' + esc(x.forma_pago) + '</small><b>' + plata(x.valor) + '</b></div>';
    }).join('') + '</div>';
  }
  function pintarRent(cont) {
    var j = R.datos;
    var chips = PERIODOS.map(function (p) { return '<button type="button" class="irt-chip' + (R.tipo === p[0] ? ' on' : '') + '" data-rt="' + p[0] + '">' + p[1] + '</button>'; }).join('');
    var fechas = '';
    if (R.tipo === 'dia' || R.tipo === 'semana' || R.tipo === 'mes' || R.tipo === 'trimestre' || R.tipo === 'semestre' || R.tipo === 'anio') {
      fechas = '<div class="irt-fechas"><label style="font-weight:700;font-size:13px;color:#64748b">' + (R.tipo === 'dia' ? 'Día' : 'Que incluya el día') + '</label><input type="date" id="irtFecha" value="' + esc(R.fecha) + '"></div>';
    } else if (R.tipo === 'rango') {
      fechas = '<div class="irt-fechas"><input type="date" id="irtDesde" value="' + esc(R.desde) + '"> <span>a</span> <input type="date" id="irtHasta" value="' + esc(R.hasta) + '"><button type="button" class="irt-btn" id="irtVerRango">Ver</button></div>';
    }
    var cuerpo;
    if (R.cargando) cuerpo = '<div class="irt-cargando">Calculando…</div>';
    else if (R.error) cuerpo = '<div class="irt-error">' + esc(R.error) + '</div>';
    else if (!j) cuerpo = '';
    else {
      var a = j.actual || {}, fr = frase(j);
      cuerpo = fr.html + kpis(j) +
        '<ul class="irt-ideas">' + ideas(j).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' +
        '<h5>🩺 Por servicio · ¿cuánto te deja cada uno?</h5>' + tablaServicios(a.por_servicio || []) +
        '<h5>👩‍⚕️ Por médico</h5>' + tablaMedicos(a.por_medico || []) +
        cajaFormas(a) +
        '<div class="irt-nota">ℹ️ ' + esc(txt(j.nota) || 'Contabilidad de gestión (rentabilidad). No reemplaza la contabilidad tributaria del contador (SRI).') + ' ' + esc(txt(j.criterio)) + ' Periodo anterior: ' + esc(fechaCorta(j.anterior && j.anterior.desde)) + ' al ' + esc(fechaCorta(j.anterior && j.anterior.hasta)) + '.</div>';
    }
    cont.innerHTML = '<div class="irt-card irt" id="irtRent"><div class="irt-head"><div><h4>💰 Rentabilidad</h4><p>Cuánto cobras, cuánto te cuesta y cuánto ganas.</p></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="irt-btn ln" id="irtRecargar">↻ Actualizar</button><button type="button" class="irt-btn" id="irtPdf"' + (j && !R.cargando ? '' : ' disabled') + '>📄 PDF</button></div></div>' +
      '<div class="irt-chips">' + chips + '</div>' + fechas + cuerpo + '</div>';
  }
  async function cargarRent(cont) {
    var p;
    if (R.tipo === 'hoy') p = { tipo: 'dia', fecha: hoyISO() };
    else if (R.tipo === 'rango') {
      if (!R.desde || !R.hasta) { R.datos = null; R.error = ''; pintarRent(cont); return; }
      p = { tipo: 'rango', desde: R.desde, hasta: R.hasta };
    } else p = { tipo: R.tipo, fecha: R.fecha || hoyISO() };
    R.cargando = true; R.error = ''; pintarRent(cont);
    try { R.datos = await pedir('iasynResumenRango', p); }
    catch (e) { R.datos = null; R.error = txt(e && e.message) || 'No se pudo calcular.'; }
    R.cargando = false; pintarRent(cont);
  }
  function montarRent(cont) {
    if (!cont || cont.__irt) return; cont.__irt = 1;
    estilos(); pintarRent(cont);
    cont.addEventListener('click', function (e) {
      var b = e.target.closest('[data-rt]');
      if (b) { R.tipo = b.getAttribute('data-rt'); if (R.tipo === 'rango' && !R.desde) { R.hasta = hoyISO(); R.desde = hoyISO().slice(0, 8) + '01'; } cargarRent(cont); return; }
      if (e.target.closest('#irtRecargar')) { cargarRent(cont); return; }
      if (e.target.closest('#irtVerRango')) { R.desde = txt($('irtDesde') && $('irtDesde').value); R.hasta = txt($('irtHasta') && $('irtHasta').value); cargarRent(cont); return; }
      if (e.target.closest('#irtPdf') && R.datos) pdfRent(R.datos);
    });
    cont.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'irtFecha' && e.target.value) { R.fecha = e.target.value; cargarRent(cont); }
    });
    cargarRent(cont);
  }

  /* ---------- PDF (ventana para imprimir / guardar como PDF, con logo y colores de la clínica) ---------- */
  function pdf(titulo, cuerpo) {
    var m = marca();
    var html = '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>' + esc(titulo) + ' · ' + esc(m.nombre) + '</title><style>' +
      '@page{size:A4;margin:14mm}body{font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#1f2937;font-size:12.5px;margin:0}' +
      '.cab{display:flex;align-items:center;gap:14px;border-bottom:3px solid ' + m.c1 + ';padding-bottom:10px;margin-bottom:14px}.cab img{max-height:56px;max-width:160px}' +
      '.cab h1{margin:0;font-size:19px;color:' + m.c1 + '}.cab p{margin:2px 0 0;color:#64748b}' +
      'h2{font-size:14px;color:' + m.c1 + ';margin:16px 0 6px}table{width:100%;border-collapse:collapse}th,td{padding:6px 8px;border-bottom:1px solid #e5e7eb;text-align:left}' +
      'th{font-size:11px;color:#64748b}.n{text-align:right;white-space:nowrap}.v{color:#166534;font-weight:700}.r{color:#be123c;font-weight:700}' +
      '.frase{font-size:16px;font-weight:800;padding:10px 12px;border-radius:10px;background:#f8fafc;margin:8px 0}' +
      '.k{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.k div{border:1px solid #e5e7eb;border-radius:10px;padding:8px}.k small{display:block;color:#64748b}.k b{font-size:15px}' +
      '.pie{margin-top:18px;font-size:10.5px;color:#64748b;border-top:1px solid #e5e7eb;padding-top:8px}ul{padding-left:18px}' +
      '</style></head><body><div class="cab">' + (m.logo ? '<img src="' + esc(m.logo) + '" alt="">' : '') + '<div><h1>' + esc(m.nombre) + '</h1><p>' + esc(titulo) + '</p></div></div>' + cuerpo +
      '<div class="pie">Generado el ' + esc(new Date().toLocaleString('es-EC')) + ' · IASYN Médico. Contabilidad de gestión: no reemplaza la contabilidad tributaria del contador (SRI).</div>' +
      '<script>window.onload=function(){setTimeout(function(){window.print();},350);};<\/script></body></html>';
    var v = w.open('', '_blank');
    if (v && v.document) { v.document.open(); v.document.write(html); v.document.close(); return; }
    var f = d.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'; d.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(html.replace('window.onload', 'window.__x')); f.contentDocument.close();
    setTimeout(function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (_e) {} setTimeout(function () { f.remove(); }, 3000); }, 700);
  }
  function pdfRent(j) {
    var a = j.actual || {}, u = num(a.utilidad);
    var serv = (a.por_servicio || []).map(function (s) { return '<tr><td>' + esc(s.nombre) + '</td><td class="n">' + num(s.cantidad) + '</td><td class="n">' + plata(s.cobras) + '</td><td class="n">' + plata(s.te_cuesta) + '</td><td class="n ' + (num(s.ganas) < 0 ? 'r' : 'v') + '">' + plata(s.ganas) + '</td></tr>'; }).join('');
    var med = (a.por_medico || []).map(function (x) { return '<tr><td>' + esc(x.nombre) + '</td><td class="n">' + num(x.atenciones) + '</td><td class="n">' + plata(x.cobras) + '</td><td class="n">' + plata(x.comision) + '</td><td class="n">' + plata(x.ganas_clinica) + '</td></tr>'; }).join('');
    var forma = (a.caja_por_forma || []).map(function (x) { return '<tr><td>' + esc(x.forma_pago) + '</td><td class="n">' + plata(x.valor) + '</td></tr>'; }).join('');
    var cuerpo = '<div class="frase" style="color:' + (u < 0 ? '#be123c' : '#166534') + '">' + esc(frase(j).texto) + '</div>' +
      '<div class="k"><div><small>Facturado</small><b>' + plata(a.facturacion) + '</b></div><div><small>Te costó todo</small><b>' + plata(a.total_costos) + '</b></div><div><small>Ganancia</small><b>' + plata(a.utilidad) + '</b></div>' +
      '<div><small>Dinero que entró</small><b>' + plata(a.caja_entro) + '</b></div><div><small>Atenciones</small><b>' + num(a.numero_atenciones) + '</b></div><div><small>Te deben</small><b>' + plata(a.cuentas_por_cobrar) + '</b></div></div>' +
      '<h2>Lo más importante</h2><ul>' + ideas(j).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' +
      '<h2>Por servicio</h2><table><tr><th>Servicio</th><th class="n">Veces</th><th class="n">Cobras</th><th class="n">Te cuesta</th><th class="n">Ganas</th></tr>' + (serv || '<tr><td colspan="5">Sin datos</td></tr>') + '</table>' +
      '<h2>Por médico</h2><table><tr><th>Médico</th><th class="n">Atenciones</th><th class="n">Cobró</th><th class="n">Su pago</th><th class="n">Deja a la clínica</th></tr>' + (med || '<tr><td colspan="5">Sin datos</td></tr>') + '</table>' +
      (forma ? '<h2>Dinero que entró por forma de pago</h2><table>' + forma + '</table>' : '') +
      '<h2>Detalle de costos</h2><table><tr><td>Materiales</td><td class="n">' + plata(a.costo_insumos) + '</td></tr><tr><td>Otros costos</td><td class="n">' + plata(a.otros_costos) + '</td></tr><tr><td>Pago a médicos</td><td class="n">' + plata(a.comisiones_medicos) + '</td></tr><tr><td>Comisión a referidos</td><td class="n">' + plata(a.comisiones_referidos) + '</td></tr><tr><td>Gastos fijos y periódicos</td><td class="n">' + plata(num(a.gastos_fijos) + num(a.gastos_periodicos)) + '</td></tr><tr><td>Gastos variables y extraordinarios</td><td class="n">' + plata(num(a.gastos_variables) + num(a.gastos_extraordinarios)) + '</td></tr></table>';
    pdf('Rentabilidad · ' + etiqueta(j) + ' (' + fechaCorta(j.desde) + ' – ' + fechaCorta(j.hasta) + ')', cuerpo);
  }

  /* ============================================================
   * 2) CIERRE DE CAJA DEL DÍA
   * ============================================================ */
  var C = { fecha: hoyISO(), datos: null, cargando: false, error: '', guardando: false };
  function pintarCierre(cont) {
    var j = C.datos, cuerpo;
    if (C.cargando) cuerpo = '<div class="irt-cargando">Leyendo los cobros del día…</div>';
    else if (C.error) cuerpo = '<div class="irt-error">' + esc(C.error) + '</div>';
    else if (!j) cuerpo = '';
    else {
      var hechos = (j.cierres || []).map(function (g) {
        return '<div class="irt-hecho">✅ <b>Caja cerrada</b> por ' + esc(g.cerrado_por || '—') + ' · ' + esc(txt(g.creado_en).slice(11, 16)) +
          ' · contado ' + plata(g.contado) + ' · diferencia <b class="' + (num(g.diferencia) < 0 ? 'irt-r' : 'irt-v') + '">' + plata(g.diferencia) + '</b>' +
          ' <button type="button" class="irt-btn ln" style="min-height:32px;padding:5px 10px;margin-left:6px" data-pdfc="' + esc(g.id_cierre) + '">📄 PDF</button></div>';
      }).join('');
      var formas = (j.formas || []).slice();
      if (!formas.some(function (f) { return /efectivo/i.test(f.forma_pago); })) formas.push({ forma_pago: 'Efectivo', esperado: 0, pagos: 0 });
      var filas = formas.map(function (f, i) {
        return '<div class="irt-caja-f"><div><b>' + esc(f.forma_pago) + '</b><div style="font-size:12px;color:#64748b">' + num(f.pagos) + ' cobro(s)</div></div>' +
          '<div class="n">' + plata(f.esperado) + '</div><div><input type="number" inputmode="decimal" step="0.01" min="0" data-forma="' + esc(f.forma_pago) + '" data-esp="' + num(f.esperado) + '" id="irtC' + i + '" placeholder="' + num(f.esperado).toFixed(2) + '"></div>' +
          '<div class="n" data-dif="' + i + '">—</div></div>';
      }).join('');
      cuerpo = hechos +
        '<div class="irt-caja-f"><span class="irt-caja-h">Forma de pago</span><span class="irt-caja-h n">Esperado</span><span class="irt-caja-h n">Contado</span><span class="irt-caja-h n">Diferencia</span></div>' + filas +
        '<div class="irt-tot"><span>Esperado: ' + plata(j.total) + '</span><span id="irtCTot">Contado: —</span><span id="irtCDif">Diferencia: —</span></div>' +
        '<textarea id="irtCObs" rows="2" maxlength="300" placeholder="Observaciones (opcional)" style="width:100%;margin-top:12px;border:1px solid #cbd5e1;border-radius:12px;padding:10px;font:inherit"></textarea>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button type="button" class="irt-btn" id="irtCerrar"' + (C.guardando ? ' disabled' : '') + '>' + (C.guardando ? 'Guardando…' : '🔒 Cerrar caja') + '</button>' +
        '<button type="button" class="irt-btn ln" id="irtCTodo">= Contado igual al esperado</button></div>' +
        '<div class="irt-nota">El esperado lo calcula el sistema con los cobros de ese día (por fecha de pago). Quién cierra queda guardado con su sesión. Se puede cerrar más de una vez (queda el historial).</div>';
    }
    cont.innerHTML = '<div class="irt-head"><div><h4>🧾 Cierre de caja</h4><p>Esperado vs. contado, por forma de pago.</p></div>' +
      '<div class="irt-fechas" style="margin:0"><input type="date" id="irtCFecha" value="' + esc(C.fecha) + '" max="' + hoyISO() + '"><button type="button" class="irt-btn ln" id="irtCRecargar">↻</button></div></div>' + cuerpo;
  }
  function recalcular(cont) {
    var tot = 0, dif = 0, alguno = false;
    cont.querySelectorAll('input[data-forma]').forEach(function (inp, i) {
      var e = num(inp.getAttribute('data-esp')), v = inp.value === '' ? null : num(inp.value), cel = cont.querySelector('[data-dif="' + i + '"]');
      if (v === null) { if (cel) { cel.textContent = '—'; cel.className = 'n'; } return; }
      alguno = true; tot += v; dif += v - e;
      if (cel) { cel.textContent = plata(v - e); cel.className = 'n ' + (Math.abs(v - e) < 0.005 ? '' : (v - e < 0 ? 'irt-r' : 'irt-v')); }
    });
    var t = $('irtCTot'), df = $('irtCDif');
    if (t) t.textContent = 'Contado: ' + (alguno ? plata(tot) : '—');
    if (df) { df.innerHTML = 'Diferencia: ' + (alguno ? '<span class="' + (dif < -0.004 ? 'irt-r' : 'irt-v') + '">' + plata(dif) + '</span>' : '—'); }
  }
  async function cargarCierre(cont) {
    C.cargando = true; C.error = ''; pintarCierre(cont);
    try { C.datos = await pedir('iasynCajaEsperado', { fecha: C.fecha }); }
    catch (e) { C.datos = null; C.error = txt(e && e.message) || 'No se pudo leer la caja.'; }
    C.cargando = false; pintarCierre(cont);
  }
  async function cerrar(cont) {
    var contados = {}, vacios = 0;
    cont.querySelectorAll('input[data-forma]').forEach(function (inp) {
      if (inp.value === '') { vacios++; if (num(inp.getAttribute('data-esp')) === 0) return; }
      contados[inp.getAttribute('data-forma')] = inp.value === '' ? 0 : num(inp.value);
    });
    if (!Object.keys(contados).length) { aviso('Escribe lo que contaste en caja.', 'aviso'); return; }
    var msg = vacios ? 'Hay formas de pago sin contar: se guardarán en $0. ¿Cerrar la caja del ' + fechaCorta(C.fecha) + '?' : '¿Cerrar la caja del ' + fechaCorta(C.fecha) + '?';
    var ok = w.iasynConfirmar ? await w.iasynConfirmar(msg) : w.confirm(msg);
    if (!ok) return;
    C.guardando = true; pintarCierreConservando(cont);
    try {
      var r = await pedir('iasynCajaCerrar', { fecha: C.fecha, contados: contados, observaciones: txt($('irtCObs') && $('irtCObs').value) });
      aviso('Caja cerrada ✅', 'ok');
      C.guardando = false;
      await cargarCierre(cont);
      if (r && r.cierre) pdfCierre(r.cierre);
    } catch (e) { C.guardando = false; pintarCierreConservando(cont); aviso(txt(e && e.message) || 'No se pudo cerrar la caja.', 'error'); }
  }
  function pintarCierreConservando(cont) {
    var vals = {}, obs = txt($('irtCObs') && $('irtCObs').value);
    cont.querySelectorAll('input[data-forma]').forEach(function (i) { vals[i.getAttribute('data-forma')] = i.value; });
    pintarCierre(cont);
    cont.querySelectorAll('input[data-forma]').forEach(function (i) { var k = i.getAttribute('data-forma'); if (vals[k] !== undefined) i.value = vals[k]; });
    if ($('irtCObs')) $('irtCObs').value = obs;
    recalcular(cont);
  }
  function pdfCierre(g) {
    var filas = (g.formas || []).map(function (f) {
      return '<tr><td>' + esc(f.forma_pago) + '</td><td class="n">' + plata(f.esperado) + '</td><td class="n">' + plata(f.contado) + '</td><td class="n ' + (num(f.diferencia) < 0 ? 'r' : 'v') + '">' + plata(f.diferencia) + '</td></tr>';
    }).join('');
    var cuerpo = '<div class="k"><div><small>Esperado</small><b>' + plata(g.esperado) + '</b></div><div><small>Contado</small><b>' + plata(g.contado) + '</b></div><div><small>Diferencia</small><b style="color:' + (num(g.diferencia) < 0 ? '#be123c' : '#166534') + '">' + plata(g.diferencia) + '</b></div></div>' +
      '<h2>Por forma de pago</h2><table><tr><th>Forma de pago</th><th class="n">Esperado</th><th class="n">Contado</th><th class="n">Diferencia</th></tr>' + filas + '</table>' +
      '<h2>Datos del cierre</h2><table><tr><td>Fecha de la caja</td><td>' + esc(fechaCorta(g.fecha)) + '</td></tr><tr><td>Cerró</td><td>' + esc(g.cerrado_por || '—') + '</td></tr><tr><td>Hora</td><td>' + esc(g.creado_en) + '</td></tr><tr><td>Código</td><td>' + esc(g.id_cierre) + '</td></tr>' + (g.observaciones ? '<tr><td>Observaciones</td><td>' + esc(g.observaciones) + '</td></tr>' : '') + '</table>' +
      '<div style="display:flex;gap:40px;margin-top:46px"><div style="flex:1;border-top:1px solid #94a3b8;padding-top:6px;text-align:center">Entregó</div><div style="flex:1;border-top:1px solid #94a3b8;padding-top:6px;text-align:center">Recibió</div></div>';
    pdf('Cierre de caja · ' + fechaCorta(g.fecha), cuerpo);
  }
  function montarCierre(cont) {
    if (!cont || cont.__irc) return; cont.__irc = 1;
    estilos(); cont.classList.add('irt');
    cont.addEventListener('input', function (e) { if (e.target && e.target.hasAttribute('data-forma')) recalcular(cont); });
    cont.addEventListener('change', function (e) { if (e.target && e.target.id === 'irtCFecha' && e.target.value) { C.fecha = e.target.value; cargarCierre(cont); } });
    cont.addEventListener('click', function (e) {
      if (e.target.closest('#irtCRecargar')) { cargarCierre(cont); return; }
      if (e.target.closest('#irtCerrar')) { cerrar(cont); return; }
      if (e.target.closest('#irtCTodo')) { cont.querySelectorAll('input[data-forma]').forEach(function (i) { i.value = num(i.getAttribute('data-esp')).toFixed(2); }); recalcular(cont); return; }
      var p = e.target.closest('[data-pdfc]');
      if (p && C.datos) { var g = (C.datos.cierres || []).filter(function (x) { return x.id_cierre === p.getAttribute('data-pdfc'); })[0]; if (g) pdfCierre(g); }
    });
    cargarCierre(cont);
  }
  function abrirCierreModal() {
    estilos();
    var fondo = d.createElement('div'); fondo.className = 'irt-modal'; fondo.setAttribute('role', 'dialog'); fondo.setAttribute('aria-modal', 'true');
    fondo.innerHTML = '<div class="irt-card irt"><div style="display:flex;justify-content:flex-end"><button type="button" class="irt-btn ln" data-cerrar-irt style="min-height:34px;padding:5px 12px">✕ Cerrar</button></div><div id="irtCierreModal"></div></div>';
    d.body.appendChild(fondo);
    fondo.addEventListener('click', function (e) { if (e.target === fondo || e.target.closest('[data-cerrar-irt]')) fondo.remove(); });
    C.fecha = hoyISO();
    montarCierre($('irtCierreModal'));
  }
  w.iasynAbrirCierreCaja = abrirCierreModal;

  /* ---------- montaje en cada pantalla ---------- */
  function iniciar() {
    /* Configuración › Finanzas: Rentabilidad + Cierre de caja arriba de todo */
    var fin = $('finanzas');
    if (fin && !$('irtRaiz')) {
      var raiz = d.createElement('div'); raiz.id = 'irtRaiz';
      raiz.innerHTML = '<div id="irtRentCont"></div><div class="irt-card irt" id="irtCierreCont"></div>';
      fin.insertBefore(raiz, fin.firstChild);
      var montado = false;
      var montar = function () { if (montado || !fin.classList.contains('active')) return; montado = true; montarRent($('irtRentCont')); montarCierre($('irtCierreCont')); };
      montar();
      if (!montado && w.MutationObserver) new MutationObserver(montar).observe(fin, { attributes: true, attributeFilter: ['class'] });
    }
    /* Secretaría › Caja: botón «🧾 Cierre de caja» junto a «Actualizar caja» */
    var caja = $('caja');
    if (caja && !$('irtBtnCierre')) {
      var hero = caja.querySelector('.caja-hero');
      if (hero) {
        var act = hero.querySelector('button');
        var b = d.createElement('button'); b.type = 'button'; b.id = 'irtBtnCierre'; b.className = 'btn-auro';
        b.innerHTML = '<i class="bi bi-safe2 me-1"></i> Cierre de caja';
        b.addEventListener('click', abrirCierreModal);
        if (act && act.parentNode === hero) {
          var grupo = d.createElement('div'); grupo.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap';
          hero.insertBefore(grupo, act); grupo.appendChild(b); grupo.appendChild(act);
        } else hero.appendChild(b);
      }
    }
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})(window, document);
