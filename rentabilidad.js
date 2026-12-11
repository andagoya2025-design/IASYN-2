/* ============================================================
 * IASYN 2 · 2.23.0 · FINANZAS COMPLETAS (08/12/2026; 2.21.0 primera versión, 2.22.0 élite)
 * 2.23.0: no dice «pérdida» en un periodo que no terminó; ganancia real vs. lo que queda en caja (depreciación = no sale de caja);
 * «aún sin datos para comparar»; equilibrio con precios de lista; costo por hora abierta; 12 meses; gastos por categoría;
 * meta mensual; avisos con botón; pago a médicos con ejemplo en vivo; calculadora de depreciación; resumen viejo escondido;
 * fechas «1 ago 2026» en la tabla de gastos. Lo nuevo usa «iasynFinanzasPanorama» (SCRIB 38); sin él, todo lo de 2.22.0 sigue igual.
 * «💰 Rentabilidad» (Configuración › Finanzas) y «🧾 Cierre de caja» (Finanzas y Secretaría › Caja).
 * Interactivo: periodo con un toque (Hoy · Semana · Mes · Año · Más) y flechas ‹ ›, tarjetas que se abren,
 * pestañas Servicios · Médicos · Caja · Costos, filas que se despliegan, accesos para configurar.
 * Usa SOLO las rutas del SCRIB 37: iasynResumenRango, iasynCajaEsperado, iasynCajaCerrar, iasynCajaCierres.
 * Archivo aparte: no cambia caja.js ni config-finanzas.js. Para deshacer: quitar su <script>.
 * Contabilidad de gestión (rentabilidad): no reemplaza la contabilidad tributaria del contador (SRI).
 * ============================================================ */
(function (w, d) {
  'use strict';
  if (w.__iasynRentabilidad) return;
  w.__iasynRentabilidad = '2.23.0';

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
  function pctTxt(p) { return num(p).toLocaleString('es-EC', { maximumFractionDigits: 1 }) + ' %'; }
  function dos(n) { return ('0' + n).slice(-2); }
  function iso(f) { return f.getFullYear() + '-' + dos(f.getMonth() + 1) + '-' + dos(f.getDate()); }
  function hoyISO() { return iso(new Date()); }
  function deISO(s) { var p = String(s || hoyISO()).split('-'); return new Date(+p[0], +p[1] - 1, +p[2] || 1, 12); }
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var MES3 = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function cap(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }
  function fechaCorta(s) { s = txt(s); return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : s; }
  function diaBonito(s) { var f = deISO(s); return f.getDate() + ' ' + MES3[f.getMonth()]; }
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
    var c1 = txt(cs && cs.getPropertyValue('--primary')) || '#8b1e5a';
    return { nombre: txt(m.nombre_clinica) || 'Clínica', logo: txt(m.logo_url), c1: c1 };
  }
  function irA(seccion) {
    var b = d.querySelector('.config-tab[onclick*="\'' + seccion + '\'"]');
    if (b) { b.click(); w.scrollTo({ top: 0, behavior: 'smooth' }); return true; }
    return false;
  }

  /* ---------- estilos élite (paleta de cada clínica) ---------- */
  function estilos() {
    if ($('iasynRentCss')) return;
    var s = d.createElement('style'); s.id = 'iasynRentCss';
    var C1 = 'var(--iasyn-c1,var(--primary,#8b1e5a))', C2 = 'var(--iasyn-c2,var(--primary2,#c23b83))', RGB = 'var(--iasyn-c1-rgb,139,30,90)';
    s.textContent = [
      '.irt{font-family:var(--iasyn-letra,inherit);color:#0f172a;-webkit-tap-highlight-color:transparent}',
      '.irt *{box-sizing:border-box}',
      '.irt button{font-family:inherit}',
      '.irt-card{background:#fff;border:1px solid rgba(' + RGB + ',.12);border-radius:26px;padding:22px;margin-bottom:20px;box-shadow:0 1px 2px rgba(15,23,42,.04),0 18px 44px rgba(' + RGB + ',.08)}',
      '.irt-top{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:16px}',
      '.irt-top h4{margin:0;font-weight:900;font-size:21px;letter-spacing:-.02em}.irt-top p{margin:3px 0 0;color:#64748b;font-size:13.5px;font-weight:600}',
      '.irt-ico{width:42px;height:42px;border-radius:14px;border:1px solid #e2e8f0;background:#fff;display:inline-grid;place-items:center;font-size:17px;cursor:pointer;color:#334155;transition:.15s;flex:0 0 auto}',
      '.irt-ico:hover{border-color:' + C1 + ';color:' + C1 + '}.irt-ico:active{transform:scale(.94)}',
      '.irt-ico:disabled{opacity:.4;cursor:default}',
      '.irt-seg{display:flex;background:#f1f5f9;border-radius:16px;padding:4px;gap:2px;position:relative}',
      '.irt-seg button{flex:1;border:0;background:transparent;border-radius:12px;padding:10px 6px;font-weight:800;font-size:13.5px;color:#475569;cursor:pointer;min-height:42px;transition:.15s;white-space:nowrap}',
      '.irt-seg button.on{background:#fff;color:' + C1 + ';box-shadow:0 2px 8px rgba(15,23,42,.10)}',
      '.irt-mas{position:absolute;right:4px;top:52px;z-index:30;background:#fff;border:1px solid #e2e8f0;border-radius:18px;padding:6px;box-shadow:0 18px 40px rgba(15,23,42,.16);min-width:190px}',
      '.irt-mas button{display:block;width:100%;text-align:left;border:0;background:transparent;padding:11px 12px;border-radius:12px;font-weight:750;font-size:14px;color:#1f2937;cursor:pointer;min-height:0;box-shadow:none}',
      '.irt-mas button:hover,.irt-mas button.on{background:rgba(' + RGB + ',.08);color:' + C1 + '}',
      '.irt-nav{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:14px 0 4px}',
      '.irt-nav-t{flex:1;text-align:center;font-weight:850;font-size:16px;position:relative;cursor:pointer;border-radius:12px;padding:6px;margin:0}',
      '.irt-nav-t small{display:block;color:#94a3b8;font-weight:700;font-size:12px}',
      '.irt-nav-t input{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer}',
      '.irt-rango{display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:center;margin:12px 0 4px}',
      '.irt-rango input{border:1px solid #cbd5e1;border-radius:12px;padding:9px 10px;font:inherit;min-height:42px}',
      '.irt-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;border:0;border-radius:14px;padding:11px 16px;font-weight:850;font-size:14px;cursor:pointer;min-height:44px;color:#fff;background:linear-gradient(135deg,' + C1 + ',' + C2 + ');box-shadow:0 10px 22px rgba(' + RGB + ',.25);transition:.15s}',
      '.irt-btn:active{transform:scale(.97)}.irt-btn:disabled{opacity:.5;box-shadow:none;cursor:default}',
      '.irt-btn.ln{background:#fff;color:' + C1 + ';border:1px solid rgba(' + RGB + ',.35);box-shadow:none}',
      '.irt-btn.sm{min-height:34px;padding:6px 12px;font-size:12.5px;border-radius:11px}',
      '.irt-hero{border-radius:24px;padding:22px;margin:16px 0;color:#fff;background:linear-gradient(135deg,' + C1 + ',' + C2 + ');position:relative;overflow:hidden;box-shadow:0 18px 40px rgba(' + RGB + ',.28)}',
      '.irt-hero:after{content:"";position:absolute;right:-60px;top:-60px;width:200px;height:200px;border-radius:50%;background:rgba(255,255,255,.08)}',
      '.irt-hero.mal{background:linear-gradient(135deg,#9f1239,#e11d48);box-shadow:0 18px 40px rgba(190,18,60,.25)}',
      '.irt-hero small{font-weight:700;opacity:.88;font-size:13.5px}',
      '.irt-hero .big{display:block;font-size:40px;font-weight:900;letter-spacing:-.03em;line-height:1.1;margin:4px 0 8px;font-variant-numeric:tabular-nums}',
      '.irt-pill{display:inline-flex;align-items:center;gap:4px;border-radius:999px;padding:4px 10px;font-size:12.5px;font-weight:850;background:rgba(255,255,255,.2);color:#fff}',
      '.irt-meta{margin-top:16px;position:relative;z-index:1}',
      '.irt-meta-t{display:flex;justify-content:space-between;font-size:13px;font-weight:750;opacity:.95;margin-bottom:7px;gap:10px}',
      '.irt-barra{height:10px;border-radius:99px;background:rgba(255,255,255,.25);overflow:hidden}.irt-barra i{display:block;height:100%;border-radius:99px;background:#fff;transition:width .6s ease}',
      '.irt-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}',
      '.irt-kpi{border:1px solid #eef2f7;border-radius:20px;padding:14px;background:#fff;text-align:left;cursor:pointer;transition:.15s;position:relative;min-height:96px}',
      '.irt-kpi:hover{border-color:rgba(' + RGB + ',.35);box-shadow:0 10px 24px rgba(' + RGB + ',.10)}.irt-kpi:active{transform:scale(.98)}',
      '.irt-kpi.on{border-color:' + C1 + ';box-shadow:0 0 0 3px rgba(' + RGB + ',.12)}',
      '.irt-kpi small{display:flex;align-items:center;gap:6px;color:#64748b;font-weight:800;font-size:12.5px;padding-right:14px}',
      '.irt-kpi b{display:block;font-size:23px;letter-spacing:-.02em;margin-top:5px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}',
      '.irt-kpi .irt-mas-i{position:absolute;right:12px;top:12px;color:#cbd5e1;font-size:11px}',
      '.irt-var{display:inline-block;font-size:11.5px;font-weight:850;border-radius:999px;padding:2px 8px;margin-top:6px}',
      '.irt-up{background:#dcfce7;color:#166534}.irt-down{background:#ffe4e6;color:#be123c}.irt-eq{background:#f1f5f9;color:#64748b}',
      '.irt-panel{border:1px solid rgba(' + RGB + ',.18);background:rgba(' + RGB + ',.035);border-radius:20px;padding:16px;margin-top:10px;animation:irtIn .2s ease}',
      '@keyframes irtIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}',
      '.irt-panel h6{margin:0 0 10px;font-weight:900;font-size:14.5px}',
      '.irt-linea{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;align-items:center;padding:7px 0}',
      '.irt-linea span{font-weight:700;font-size:13.5px;color:#334155}.irt-linea b{font-variant-numeric:tabular-nums;font-size:14px}',
      '.irt-linea .bar{grid-column:1/-1;height:7px;border-radius:99px;background:#eef2f7;overflow:hidden}',
      '.irt-linea .bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,' + C1 + ',' + C2 + ')}',
      '.irt-ideas{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:16px 0 4px}',
      '.irt-idea{display:flex;gap:10px;align-items:flex-start;background:#fff;border:1px solid #eef2f7;border-radius:18px;padding:12px 14px;font-size:13.5px;font-weight:650;line-height:1.4}',
      '.irt-idea i{font-style:normal;font-size:18px;line-height:1.2}',
      '.irt-idea.bien{background:#f0fdf4;border-color:#bbf7d0}.irt-idea.mal{background:#fff1f2;border-color:#fecdd3}.irt-idea.ojo{background:#fffbeb;border-color:#fde68a}',
      '.irt-tabs{display:flex;gap:6px;border-bottom:1px solid #eef2f7;margin:22px 0 6px;overflow-x:auto;scrollbar-width:none}.irt-tabs::-webkit-scrollbar{display:none}',
      '.irt-tabs button{border:0;background:transparent;padding:12px 14px;font-weight:850;font-size:14px;color:#64748b;cursor:pointer;border-bottom:3px solid transparent;white-space:nowrap;min-height:46px}',
      '.irt-tabs button.on{color:' + C1 + ';border-bottom-color:' + C1 + '}',
      '.irt-tabs button em{font-style:normal;font-size:11.5px;background:#f1f5f9;color:#64748b;border-radius:99px;padding:1px 7px;margin-left:5px}',
      '.irt-row{border-bottom:1px solid #f1f5f9;cursor:pointer}',
      '.irt-row-h{display:grid;grid-template-columns:minmax(0,1fr) auto 18px;gap:10px;align-items:center;padding:13px 4px}',
      '.irt-row-h strong{display:block;font-size:14.5px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.irt-row-h small{display:block;color:#94a3b8;font-weight:700;font-size:12px;margin-top:1px}',
      '.irt-row-h .val{font-weight:900;font-size:15.5px;font-variant-numeric:tabular-nums;text-align:right}',
      '.irt-row-h .flecha{color:#cbd5e1;transition:.2s;font-size:11px}.irt-row.ab .flecha{transform:rotate(90deg);color:' + C1 + '}',
      '.irt-row-bar{height:6px;border-radius:99px;background:#f1f5f9;margin:6px 0 0;overflow:hidden}.irt-row-bar i{display:block;height:100%;border-radius:99px}',
      '.irt-row-d{display:none;padding:0 4px 14px}.irt-row.ab .irt-row-d{display:block;animation:irtIn .2s ease}',
      '.irt-mini{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}',
      '.irt-mini div{background:#f8fafc;border-radius:14px;padding:10px}.irt-mini small{display:block;color:#64748b;font-weight:750;font-size:11.5px}.irt-mini b{font-size:15px;font-variant-numeric:tabular-nums}',
      '.irt-v{color:#15803d}.irt-r{color:#be123c}',
      '.irt-vacio{padding:26px 12px;text-align:center;color:#94a3b8;font-weight:700}',
      '.irt-nota{margin-top:18px;font-size:12.5px;color:#64748b;background:#f8fafc;border-radius:16px;padding:12px 14px;line-height:1.5}',
      '.irt-cargando{padding:18px 0}',
      '.irt-sk{height:16px;border-radius:10px;background:linear-gradient(90deg,#f1f5f9,#e2e8f0,#f1f5f9);background-size:200% 100%;animation:irtSk 1.2s infinite;margin:10px 0}',
      '@keyframes irtSk{to{background-position:-200% 0}}',
      '.irt-error{padding:16px;border-radius:18px;background:#fff7ed;color:#9a3412;font-weight:750;margin-top:14px}',
      '.irt-estado{display:flex;align-items:center;gap:10px;border-radius:18px;padding:12px 14px;font-weight:800;font-size:14px;margin:4px 0 14px;flex-wrap:wrap}',
      '.irt-estado.pend{background:#fffbeb;color:#92400e;border:1px solid #fde68a}.irt-estado.ok{background:#f0fdf4;color:#166534;border:1px solid #bbf7d0}',
      '.irt-formas{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}',
      '.irt-forma{border:1px solid #eef2f7;border-radius:22px;padding:16px;background:#fff;transition:.15s}',
      '.irt-forma.cuadra{border-color:#bbf7d0;background:#f7fef9}.irt-forma.falta{border-color:#fecdd3;background:#fff8f9}.irt-forma.sobra{border-color:#bfdbfe;background:#f7faff}',
      '.irt-forma-h{display:flex;justify-content:space-between;align-items:center;gap:8px}',
      '.irt-forma-h b{font-size:15px}.irt-forma-h span{font-size:12px;color:#94a3b8;font-weight:700}',
      '.irt-forma .esp{font-size:13px;color:#64748b;font-weight:700;margin:8px 0 6px}.irt-forma .esp b{color:#0f172a;font-size:18px;font-variant-numeric:tabular-nums}',
      '.irt-in{display:flex;gap:8px;align-items:center}',
      '.irt-in label{flex:1;display:flex;align-items:center;border:1.5px solid #cbd5e1;border-radius:14px;padding:0 12px;background:#fff;min-height:50px;margin:0}',
      '.irt-in label:focus-within{border-color:' + C1 + ';box-shadow:0 0 0 3px rgba(' + RGB + ',.12)}',
      '.irt-in label span{color:#94a3b8;font-weight:800;margin-right:4px}',
      '.irt-in input{border:0;outline:0;width:100%;font:inherit;font-size:19px;font-weight:850;text-align:right;background:transparent;font-variant-numeric:tabular-nums}',
      '.irt-in input::placeholder{font-size:14px;font-weight:700;color:#cbd5e1}',
      '.irt-dif{display:inline-block;margin-top:9px;font-size:12.5px;font-weight:850;border-radius:99px;padding:3px 10px;background:#f1f5f9;color:#64748b}',
      '.irt-forma.cuadra .irt-dif{background:#dcfce7;color:#166534}.irt-forma.falta .irt-dif{background:#ffe4e6;color:#be123c}.irt-forma.sobra .irt-dif{background:#dbeafe;color:#1d4ed8}',
      '.irt-total{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:16px 0 12px;background:#0f172a;color:#fff;border-radius:22px;padding:16px}',
      '.irt-total small{display:block;opacity:.7;font-weight:750;font-size:12px}.irt-total b{font-size:19px;font-variant-numeric:tabular-nums}',
      '.irt-obs{width:100%;border:1px solid #cbd5e1;border-radius:16px;padding:12px;font:inherit;resize:vertical;min-height:52px}',
      '.irt-acc{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}.irt-acc .irt-btn{flex:1 1 180px}.irt-row-d .irt-acc .irt-btn,.irt-panel .irt-acc .irt-btn{flex:0 0 auto}',
      '.irt-hist{margin-top:16px}',
      '.irt-hist-f{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 4px;border-bottom:1px solid #f1f5f9;font-size:13.5px}',
      '.irt-modal{position:fixed;inset:0;background:rgba(15,23,42,.5);backdrop-filter:blur(3px);z-index:2000;display:flex;align-items:flex-end;justify-content:center}',
      '.irt-modal>.irt-card{width:100%;max-width:760px;max-height:94vh;overflow:auto;margin:0;border-radius:26px 26px 0 0;padding-bottom:calc(22px + env(safe-area-inset-bottom));animation:irtUp .25s ease}',
      '@keyframes irtUp{from{transform:translateY(40px);opacity:.5}to{transform:none;opacity:1}}',
      '@media (min-width:760px){.irt-modal{align-items:center}.irt-modal>.irt-card{border-radius:26px}}',
      '.irt-hero.falta{background:linear-gradient(135deg,#b45309,#f59e0b);box-shadow:0 18px 40px rgba(217,119,6,.25)}',
      '.irt-hero-sub{position:relative;z-index:1;margin-top:10px;font-size:13.5px;font-weight:650;opacity:.95;line-height:1.45}',
      '.irt-rc{position:relative;z-index:1;margin-top:14px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.25);border-radius:16px;padding:8px 12px}',
      '.irt-rc-f{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.22)}.irt-rc-f:last-of-type{border-bottom:0}',
      '.irt-rc-f span{font-weight:800;font-size:13.5px}.irt-rc-f small{display:block;font-weight:600;font-size:11.5px;opacity:.85}.irt-rc-f b{font-size:18px;font-variant-numeric:tabular-nums;white-space:nowrap}',
      '.irt-rc-n{margin-top:6px;font-size:12.5px;font-weight:650;line-height:1.45;opacity:.95}',
      '.irt-rc-det{margin-top:8px;font-size:12.5px}.irt-rc-det summary{cursor:pointer;font-weight:800}.irt-rc-det ul{margin:6px 0;padding:0;list-style:none}.irt-rc-det li{display:flex;justify-content:space-between;gap:8px;padding:3px 0;border-bottom:1px dashed rgba(255,255,255,.25)}.irt-rc-det small{opacity:.85}',
      '.irt-hero-caja{position:relative;z-index:1;margin-top:14px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.25);border-radius:16px;padding:10px 12px;display:grid;grid-template-columns:1fr auto;gap:2px 10px;align-items:center}',
      '.irt-hero-caja span{font-weight:800;font-size:13.5px}.irt-hero-caja b{font-size:20px;font-variant-numeric:tabular-nums}.irt-hero-caja small{grid-column:1/-1;opacity:.85;font-size:12px}',
      '.irt-hora{display:flex;gap:10px;align-items:flex-start;background:#f8fafc;border:1px solid #eef2f7;border-radius:18px;padding:12px 14px;margin:-4px 0 14px;font-size:13.5px;font-weight:650;line-height:1.45}',
      '.irt-hora i{font-style:normal;font-size:18px}.irt-hora small{color:#94a3b8;font-weight:700}',
      '.irt-avisos{display:grid;gap:8px;margin-top:14px}',
      '.irt-aviso{display:flex;gap:10px;align-items:center;background:#fffbeb;border:1px solid #fde68a;border-radius:18px;padding:10px 12px;font-size:13.5px;font-weight:700;line-height:1.4}',
      '.irt-aviso i{font-style:normal;font-size:18px}.irt-aviso span{flex:1}.irt-aviso .irt-btn{flex:0 0 auto}',
      '.irt-gs{display:grid;grid-template-columns:1.4fr 1fr;gap:12px;margin-top:16px}',
      '.irt-g{border:1px solid #eef2f7;border-radius:22px;padding:14px;background:#fff}',
      '.irt-g-h{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px}.irt-g-h h6{margin:0;font-weight:900;font-size:14.5px}',
      '.irt-g-h span{font-size:12px;color:#64748b;font-weight:750;display:flex;align-items:center;gap:6px}',
      '.irt-g-k1,.irt-g-k2{display:inline-block;width:12px;height:12px;border-radius:4px}.irt-g-k1{background:' + C1 + '}.irt-g-k2{background:#e11d48;height:3px;border-radius:2px;margin-left:8px}',
      '.irt-g svg{width:100%;height:auto;display:block}',
      '.irt-g-bar{fill:' + C1 + ';opacity:.85}.irt-g-ln{fill:none;stroke:#e11d48;stroke-width:2.5;stroke-linejoin:round}.irt-g-pt{fill:#fff;stroke:#e11d48;stroke-width:2}',
      '.irt-g-ax{stroke:#e2e8f0}.irt-g-lb{font-size:11px;fill:#94a3b8;font-weight:700}',
      '.irt-dona{display:flex;gap:14px;align-items:center}.irt-dona svg{width:150px;flex:0 0 150px}',
      '.irt-d-t{font-size:15px;font-weight:900;fill:#0f172a}.irt-d-s{font-size:10px;fill:#94a3b8;font-weight:700}',
      '.irt-leys{flex:1;min-width:0;display:grid;gap:6px}',
      '.irt-ley{display:grid;grid-template-columns:10px minmax(0,1fr) auto auto;gap:8px;align-items:center;font-size:12.5px}',
      '.irt-ley i{width:10px;height:10px;border-radius:3px}.irt-ley span{font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.irt-ley em{font-style:normal;font-size:10.5px;background:#eef2ff;color:#4338ca;border-radius:99px;padding:1px 6px;margin-left:4px}',
      '.irt-ley b{font-variant-numeric:tabular-nums}.irt-ley small{color:#94a3b8;font-weight:750;min-width:34px;text-align:right}',
      '.irt-como{margin-top:12px;border:1px solid #eef2f7;border-radius:16px;padding:10px 14px;background:#fff}',
      '.irt-como summary{cursor:pointer;font-weight:850;color:' + C1 + ';font-size:13.5px}.irt-como ul{margin:10px 0 2px;padding-left:18px;font-size:13px;line-height:1.55;color:#334155}',
      '.irt-meds{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}',
      '.irt-med{border:1px solid #eef2f7;border-radius:20px;padding:14px;background:#fff}.irt-med.sin{border-color:#fde68a;background:#fffdf5}',
      '.irt-med strong{display:block;font-size:15px}.irt-med p{margin:4px 0 10px;color:#64748b;font-weight:700;font-size:13px}',
      '.irt-ej{background:rgba(' + RGB + ',.06);border-radius:14px;padding:10px 12px;font-size:13px;font-weight:700;line-height:1.45;margin-bottom:10px}',
      '.irt-calc{display:grid;grid-template-columns:repeat(2,minmax(0,1fr)) auto;gap:10px;align-items:end}',
      '.irt-calc label{display:block;font-weight:800;font-size:12.5px;color:#64748b;margin:0}',
      '.irt-calc input{width:100%;border:1.5px solid #cbd5e1;border-radius:14px;padding:10px 12px;font:inherit;font-weight:800;min-height:46px}',
      '.irt-calc-r{margin-top:10px;font-size:14px;font-weight:800}',
      '#finanzas td{white-space:nowrap}#finanzas td:nth-child(1),#finanzas td:nth-child(2){white-space:normal}',
      '.irt-clasico{display:flex;justify-content:center;margin:-6px 0 20px}',
      '@media (max-width:767px){.irt-gs,.irt-meds{grid-template-columns:1fr}.irt-dona{flex-direction:column}.irt-calc{grid-template-columns:1fr}.irt-aviso{flex-wrap:wrap}.irt-aviso .irt-btn{width:100%}}',
      '@media (max-width:767px){.irt-card{padding:16px;border-radius:22px}.irt-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.irt-kpi b{font-size:19px}',
      '.irt-hero{padding:18px}.irt-hero .big{font-size:32px}.irt-ideas{grid-template-columns:1fr}.irt-seg button{font-size:12.5px;padding:9px 2px}',
      '.irt-formas{grid-template-columns:1fr}.irt-total b{font-size:16px}.irt-mini{grid-template-columns:repeat(2,minmax(0,1fr))}}'
    ].join('\n');
    d.head.appendChild(s);
  }

  /* ============================================================
   * 1) RENTABILIDAD
   * ============================================================ */
  var MAS = [['dia', 'Un día'], ['trimestre', 'Trimestre'], ['semestre', 'Semestre'], ['rango', 'Desde – hasta']];
  var R = { tipo: 'mes', fecha: hoyISO(), desde: '', hasta: '', datos: null, cargando: false, error: '', tab: 'servicios', kpi: '', abiertos: {}, mas: false };

  function etiqueta(j) {
    var a = txt(j.desde), b = txt(j.hasta), t = txt(j.tipo);
    if (!a) return 'este periodo';
    var y = a.slice(0, 4), m = +a.slice(5, 7);
    if (t === 'dia') return a === hoyISO() ? 'hoy' : 'el ' + diaBonito(a);
    if (t === 'semana') return 'la semana del ' + diaBonito(a) + ' al ' + diaBonito(b);
    if (t === 'mes') return MESES[m - 1] + ' ' + y;
    if (t === 'trimestre') return 'el ' + (Math.floor((m - 1) / 3) + 1) + '.º trimestre ' + y;
    if (t === 'semestre') return 'el ' + (m <= 6 ? '1.er' : '2.º') + ' semestre ' + y;
    if (t === 'anio') return 'el año ' + y;
    return 'del ' + diaBonito(a) + ' al ' + diaBonito(b);
  }
  function tituloNav() {
    var f = deISO(R.tipo === 'hoy' ? hoyISO() : R.fecha), y = f.getFullYear(), m = f.getMonth();
    if (R.tipo === 'hoy') return ['Hoy', diaBonito(hoyISO()) + ' ' + y];
    if (R.tipo === 'dia') return [cap(f.toLocaleDateString('es-EC', { weekday: 'long' })), diaBonito(R.fecha) + ' ' + y];
    if (R.tipo === 'semana') { var dw = (f.getDay() + 6) % 7, a = new Date(f); a.setDate(f.getDate() - dw); var b = new Date(a); b.setDate(a.getDate() + 6); return ['Semana', diaBonito(iso(a)) + ' – ' + diaBonito(iso(b))]; }
    if (R.tipo === 'mes') return [cap(MESES[m]), String(y)];
    if (R.tipo === 'trimestre') return [(Math.floor(m / 3) + 1) + '.º trimestre', String(y)];
    if (R.tipo === 'semestre') return [(m < 6 ? '1.er' : '2.º') + ' semestre', String(y)];
    if (R.tipo === 'anio') return [String(y), 'Año completo'];
    return ['Desde – hasta', ''];
  }
  function mover(paso) {
    var f = deISO(R.tipo === 'hoy' ? hoyISO() : R.fecha);
    if (R.tipo === 'hoy') R.tipo = 'dia';
    if (R.tipo === 'dia') f.setDate(f.getDate() + paso);
    else if (R.tipo === 'semana') f.setDate(f.getDate() + 7 * paso);
    else if (R.tipo === 'mes') f.setMonth(f.getMonth() + paso, 1);
    else if (R.tipo === 'trimestre') f.setMonth(f.getMonth() + 3 * paso, 1);
    else if (R.tipo === 'semestre') f.setMonth(f.getMonth() + 6 * paso, 1);
    else if (R.tipo === 'anio') f.setFullYear(f.getFullYear() + paso, 0, 1);
    R.fecha = iso(f);
    if (R.tipo === 'dia' && R.fecha === hoyISO()) R.tipo = 'hoy';
  }
  function futuro() {
    var h = hoyISO();
    if (R.tipo === 'hoy') return true;
    var f = deISO(R.fecha), sig = new Date(f);
    if (R.tipo === 'dia') sig.setDate(f.getDate() + 1);
    else if (R.tipo === 'semana') sig.setDate(f.getDate() + 7 - ((f.getDay() + 6) % 7));
    else if (R.tipo === 'mes') sig = new Date(f.getFullYear(), f.getMonth() + 1, 1, 12);
    else if (R.tipo === 'trimestre') sig = new Date(f.getFullYear(), Math.floor(f.getMonth() / 3) * 3 + 3, 1, 12);
    else if (R.tipo === 'semestre') sig = new Date(f.getFullYear(), f.getMonth() < 6 ? 6 : 12, 1, 12);
    else if (R.tipo === 'anio') sig = new Date(f.getFullYear() + 1, 0, 1, 12);
    else return true;
    return iso(sig) > h;
  }
  function chipVar(pct, sobreFondo, antes) {
    if (antes !== undefined && !num(antes)) return sobreFondo ? '' : '<span class="irt-var irt-eq">aún sin datos para comparar</span>';
    if (pct === null || pct === undefined || pct === '') return sobreFondo ? '' : '<span class="irt-var irt-eq">aún sin datos para comparar</span>';
    var p = num(pct);
    if (sobreFondo) return '<span class="irt-pill">' + (p > 0 ? '▲ +' : (p < 0 ? '▼ ' : '= ')) + pctTxt(p) + ' vs. periodo anterior</span>';
    if (p === 0) return '<span class="irt-var irt-eq">= igual</span>';
    return '<span class="irt-var ' + (p > 0 ? 'irt-up' : 'irt-down') + '">' + (p > 0 ? '▲ +' : '▼ ') + pctTxt(p) + '</span>';
  }
  function ideas(j) {
    var a = j.actual || {}, c = j.comparacion || {}, out = [];
    var serv = (a.por_servicio || []).filter(function (s) { return num(s.cobras) > 0; });
    if (!num(a.numero_atenciones)) return [['📭', 'No hay atenciones en este periodo. Prueba con otro con las flechas ‹ ›.', '']];
    var antI = j.anterior || {};
    if (c.facturacion_pct !== null && c.facturacion_pct !== undefined && num(antI.facturacion)) {
      var f = num(c.facturacion_pct);
      if (f > 0) out.push(['📈', 'Facturaste ' + pctTxt(f) + ' más que en el periodo anterior.', 'bien']);
      else if (f < 0) out.push(['📉', 'Facturaste ' + pctTxt(Math.abs(f)) + ' menos que en el periodo anterior.', 'mal']);
    }
    if (c.utilidad_pct !== null && c.utilidad_pct !== undefined && num(c.utilidad_pct) !== 0 && num(antI.facturacion)) {
      var u = num(c.utilidad_pct);
      out.push(u > 0 ? ['💚', 'Tu ganancia subió ' + pctTxt(u) + '.', 'bien'] : ['⚠️', 'Tu ganancia bajó ' + pctTxt(Math.abs(u)) + '.', 'mal']);
    }
    if (serv.length) {
      var top = serv.slice().sort(function (x, y) { return num(y.ganas) - num(x.ganas); })[0];
      if (num(top.ganas) > 0) out.push(['⭐', '«' + txt(top.nombre) + '» es el que más te deja: ' + plata(top.ganas) + '.', 'bien']);
      var pierden = serv.filter(function (s) { return num(s.ganas) < 0; });
      if (pierden.length) out.push(['🔴', 'Pierdes en ' + pierden.map(function (s) { return '«' + txt(s.nombre) + '»'; }).join(', ') + '. Revisa precio o costo.', 'mal']);
      var sinCosto = serv.filter(function (s) { return num(s.te_cuesta) === 0; });
      if (sinCosto.length) out.push(['📝', sinCosto.length + (sinCosto.length === 1 ? ' servicio no tiene' : ' servicios no tienen') + ' costo de materiales: la ganancia puede verse más alta.', 'ojo']);
    }
    if (num(a.cuentas_por_cobrar) > 0) out.push(['🧾', 'Te deben ' + plata(a.cuentas_por_cobrar) + ' de lo atendido.', 'ojo']);
    var med = (a.por_medico || []).filter(function (x) { return num(x.cobras) > 0; });
    if (med.length > 1) out.push(['🩺', txt(med[0].nombre) + ' es quien más facturó (' + plata(med[0].cobras) + ').', '']);
    return out.slice(0, 6);
  }
  function abierto(j) { var h = hoyISO(); return txt(j.desde) <= h && h <= txt(j.hasta); }
  /* Equilibrio: con los cobros del periodo (SCRIB 37) o, si no hay, con los precios de lista de Servicios (SCRIB 38). */
  function equilibrio(j) {
    var a = j.actual || {}, need = num(a.consultas_para_cubrir_gastos);
    if (need > 0) return { n: need, base: 'tus cobros' };
    var sv = ((R.pan && R.pan.servicios) || []).filter(function (x) { return num(x.precio) > 0; });
    if (!sv.length) return null;
    var contrib = sv.reduce(function (t, x) { return t + num(x.precio) - num(x.costo); }, 0) / sv.length;
    var precio = sv.reduce(function (t, x) { return t + num(x.precio); }, 0) / sv.length;
    var gf = num(a.gastos_fijos) + num(a.gastos_periodicos);
    if (contrib <= 0 || gf <= 0) return null;
    return { n: Math.ceil(gf / contrib), base: 'consultas de ' + plata(precio) + ' (precio de lista)' };
  }
  function resumenClaro(j, a, u, nc, caja) {
    var gastos = num(a.total_costos), cobros = num(a.facturacion), filas = '';
    var fila = function (t, v, n) { return '<div class="irt-rc-f"><span>' + t + (n ? '<small>' + n + '</small>' : '') + '</span><b>' + v + '</b></div>'; };
    filas += fila('Gastos del periodo', plata(gastos), nc > 0 ? 'incluye ' + plata(nc) + ' de desgaste de equipos' : '');
    filas += fila('Cobros del periodo', plata(cobros), cobros ? '' : 'no hay cobros registrados');
    filas += fila(caja < 0 ? 'Te faltó cubrir en efectivo' : 'Te sobró en efectivo', plata(Math.abs(caja)), nc > 0 ? 'sin el desgaste de equipos' : '');
    var notas = [];
    if (!cobros) notas.push('Este periodo no tiene cobros registrados. Regístralos en Secretaría para ver tu resultado real.');
    if (nc > 0) notas.push('El desgaste de equipos (' + plata(nc) + ') es un costo, pero no sale de tu bolsillo cada mes. Por eso el efectivo que faltó es menor que los gastos.');
    var meses = 0;
    try { var d0 = deISO(j.desde), d1 = deISO(j.hasta); meses = (d1.getFullYear() - d0.getFullYear()) * 12 + d1.getMonth() - d0.getMonth() + 1; } catch (_e) {}
    if (meses > 1) notas.push('Este periodo suma ' + meses + ' meses de gastos fijos.');
    var g = ((R.pan && R.pan.gastos_mes) || []).filter(function (x) { return num(x.mensual) > 0; })
      .sort(function (x, y) { return num(y.mensual) - num(x.mensual); });
    var lista = '';
    if (g.length) {
      lista = '<details class="irt-rc-det"><summary>¿De dónde salen los gastos? (' + g.length + ')</summary><ul>' +
        g.slice(0, 12).map(function (x) { return '<li><span>' + esc(txt(x.nombre || x.concepto || x.descripcion || x.categoria || 'Gasto')) + (x.no_caja ? ' · desgaste' : '') + '</span><b>' + plata(x.mensual) + ' al mes</b></li>'; }).join('') +
        '</ul><small>Son los gastos fijos que cargaste en Configuración. El sistema cuenta que se pagan cada mes.</small> <button type="button" class="irt-btn ln sm" data-ir-gastos="1">Ver gastos fijos</button></details>';
    }
    return '<div class="irt-rc">' + filas + (notas.length ? '<div class="irt-rc-n">' + notas.map(esc).join('<br>') + '</div>' : '') + lista + '</div>';
  }
  function hero(j) {
    var a = j.actual || {}, c = j.comparacion || {}, u = num(a.utilidad), et = etiqueta(j), ab = abierto(j);
    var nc = num(R.pan && R.pan.no_caja_periodo), caja = u + nc;
    var cls = '', titulo, grande, sub = '';
    if (u >= 0) { titulo = (ab ? 'Vas ganando · ' : 'Ganancia de ') + et; grande = plata(u); }
    else if (ab) {
      cls = ' falta'; titulo = 'Te falta cubrir los gastos de ' + et; grande = plata(-u);
      sub = '<div class="irt-hero-sub">' + (num(a.facturacion) ? 'Llevas cobrado ' + plata(a.facturacion) + ' de ' + plata(a.total_costos) + ' que cuestan tus gastos.' : 'Todavía no hay cobros registrados en ' + et + '.') + ' El periodo no ha terminado.</div>';
    } else { cls = ' mal'; titulo = 'Pérdida de ' + et; grande = plata(-u); }
    var ant = j.anterior || {}, pill = chipVar(c.utilidad_pct, true, ant.facturacion);
    /* 2.25.8 · FINANZAS CLARAS: el mismo cálculo, explicado en 3 números simples
       (gastos, cobros, resultado en efectivo) y de dónde sale cada uno. */
    var cajaTxt = resumenClaro(j, a, u, nc, caja);
    var meta = '', eq = equilibrio(j), at = num(a.numero_atenciones);
    if (eq) {
      var pc = Math.max(3, Math.min(100, Math.round(at / eq.n * 100)));
      meta = '<div class="irt-meta"><div class="irt-meta-t"><span>' + at + ' de ' + eq.n + ' ' + (eq.base === 'tus cobros' ? 'consultas' : esc(eq.base)) + ' para cubrir tus gastos fijos</span><span>' + (at >= eq.n ? '✔ Cubiertos' : 'Faltan ' + (eq.n - at)) + '</span></div><div class="irt-barra"><i style="width:' + pc + '%"></i></div></div>';
    }
    var mm = num(R.pan && R.pan.meta_mensual);
    if (mm > 0 && R.tipo === 'mes') {
      var pm = Math.max(3, Math.min(100, Math.round(Math.max(0, u) / mm * 100)));
      meta += '<div class="irt-meta"><div class="irt-meta-t"><span>🎯 Meta del mes ' + plata(mm) + '</span><span>' + (u >= mm ? '✔ Lograda' : pm + ' %') + '</span></div><div class="irt-barra"><i style="width:' + pm + '%"></i></div></div>';
    }
    return '<div class="irt-hero' + cls + '"><small>' + esc(cap(titulo)) + '</small><span class="big">' + grande + '</span>' + pill + sub + cajaTxt + meta + '</div>';
  }
  /* Costo de tener abierto: gastos fijos del mes ÷ horas abiertas del mes. */
  function costoHora() {
    var p = R.pan; if (!p) return '';
    var gf = (p.gastos_mes || []).filter(function (g) { return /fijo|peri/i.test(g.tipo); }).reduce(function (t, g) { return t + num(g.mensual); }, 0);
    var h = num(p.horas_mes);
    if (!gf) return '';
    if (!h) return '<div class="irt-hora"><i>⏱️</i><span>Para saber cuánto te cuesta cada hora abierta, carga tus horarios en <b>Disponibilidad</b> o las «horas al mes» en Parámetros.</span></div>';
    var ch = gf / h, sv = ((p.servicios || []).filter(function (x) { return num(x.minutos) > 0; })[0]) || null;
    return '<div class="irt-hora"><i>⏱️</i><span>Cada hora abierta te cuesta <b>' + plata(ch) + '</b>' + (sv ? ' · una ' + esc(sv.nombre.toLowerCase()) + ' de ' + num(sv.minutos) + ' min, <b>' + plata(ch * num(sv.minutos) / 60) + '</b>' : '') + '. <small>(' + plata(gf) + ' de gastos ÷ ' + num(h).toLocaleString('es-EC') + ' h abiertas en ' + MESES[+p.mes.slice(5, 7) - 1] + ')</small></span></div>';
  }
  function avisos() {
    var p = R.pan; if (!p) return '';
    var out = [];
    var sinCond = (p.medicos || []).filter(function (m) { return !m.condicion; });
    if (sinCond.length) out.push(['👩‍⚕️', 'Falta la forma de pago de ' + sinCond.length + (sinCond.length === 1 ? ' médico' : ' médicos') + ': sin eso la ganancia sale más alta.', 'Ponerla', 'data-ir-medcard="1"']);
    var sinPrecio = (p.servicios || []).filter(function (x) { return !num(x.precio); });
    if (sinPrecio.length) out.push(['🏷️', sinPrecio.length + (sinPrecio.length === 1 ? ' servicio no tiene precio' : ' servicios no tienen precio') + ': ' + sinPrecio.map(function (x) { return x.nombre; }).slice(0, 4).join(', ') + '.', 'Poner precio', 'data-ir="servicios"']);
    var sim = (p.gastos_mes || []).filter(function (g) { return g.simulacro && num(g.mensual); });
    if (sim.length) out.push(['🧪', sim.length + ' gastos dicen «simulacro» o «prueba» y suman ' + plata(sim.reduce(function (t, g) { return t + num(g.mensual); }, 0)) + ' al mes. Si no son reales, pausa (⏸) esos gastos.', 'Ver gastos', 'data-ir-gastos="1"']);
    if (!out.length) return '';
    return '<div class="irt-avisos">' + out.map(function (x) { return '<div class="irt-aviso"><i>' + x[0] + '</i><span>' + esc(x[1]) + '</span><button type="button" class="irt-btn ln sm" ' + x[3] + '>' + x[2] + '</button></div>'; }).join('') + '</div>';
  }
  var MES3U = MES3;
  function grafico12() {
    var p = R.pan; if (!p || !(p.meses || []).length) return '';
    var ms = p.meses, W = 640, H = 200, pad = 26, n = ms.length, bw = (W - pad * 2) / n;
    var max = Math.max.apply(null, ms.map(function (m) { return Math.max(num(m.facturacion), num(m.costos)); }).concat([1]));
    var y = function (v) { return H - 24 - (num(v) / max) * (H - 44); };
    var barras = ms.map(function (m, i) { var x = pad + i * bw + bw * .18, h = H - 24 - y(m.facturacion); return '<rect x="' + x.toFixed(1) + '" y="' + y(m.facturacion).toFixed(1) + '" width="' + (bw * .64).toFixed(1) + '" height="' + Math.max(0, h).toFixed(1) + '" rx="5" class="irt-g-bar"><title>' + esc(MES3U[+m.mes.slice(5, 7) - 1] + ' ' + m.mes.slice(0, 4)) + ': facturado ' + plata(m.facturacion) + ' · gastos ' + plata(m.costos) + '</title></rect>'; }).join('');
    var linea = ms.map(function (m, i) { return (i ? 'L' : 'M') + (pad + i * bw + bw / 2).toFixed(1) + ' ' + y(m.costos).toFixed(1); }).join(' ');
    var puntos = ms.map(function (m, i) { return '<circle cx="' + (pad + i * bw + bw / 2).toFixed(1) + '" cy="' + y(m.costos).toFixed(1) + '" r="3" class="irt-g-pt"/>'; }).join('');
    var labels = ms.map(function (m, i) { return '<text x="' + (pad + i * bw + bw / 2).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" class="irt-g-lb">' + MES3U[+m.mes.slice(5, 7) - 1] + '</text>'; }).join('');
    return '<div class="irt-g"><div class="irt-g-h"><h6>📈 Últimos 12 meses</h6><span><i class="irt-g-k1"></i>Facturado <i class="irt-g-k2"></i>Gastos</span></div><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Facturado y gastos de los últimos 12 meses">' +
      '<line x1="' + pad + '" x2="' + (W - pad) + '" y1="' + (H - 24) + '" y2="' + (H - 24) + '" class="irt-g-ax"/>' + barras + '<path d="' + linea + '" class="irt-g-ln"/>' + puntos + labels + '</svg></div>';
  }
  var PALETA = ['var(--iasyn-c1,var(--primary,#8b1e5a))', '#0ea5e9', '#f59e0b', '#10b981', '#8b5cf6', '#ef4444', '#64748b', '#14b8a6', '#eab308', '#ec4899'];
  function dona() {
    var p = R.pan; if (!p || !(p.gastos_categoria || []).length) return '';
    var cats = p.gastos_categoria, tot = cats.reduce(function (t, c) { return t + num(c.mensual); }, 0); if (!tot) return '';
    var r = 62, C = 2 * Math.PI * r, off = 0;
    var arcos = cats.map(function (c, i) { var l = num(c.mensual) / tot * C, s = '<circle r="' + r + '" cx="80" cy="80" fill="none" stroke="' + PALETA[i % PALETA.length] + '" stroke-width="24" stroke-dasharray="' + l.toFixed(2) + ' ' + (C - l).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 80 80)"><title>' + esc(c.categoria) + ': ' + plata(c.mensual) + '</title></circle>'; off += l; return s; }).join('');
    var nc = {}; (p.gastos_mes || []).forEach(function (g) { if (g.no_caja) nc[g.categoria] = 1; });
    var ley = cats.map(function (c, i) { return '<div class="irt-ley"><i style="background:' + PALETA[i % PALETA.length] + '"></i><span>' + esc(c.categoria) + (nc[c.categoria] ? ' <em>no sale de caja</em>' : '') + '</span><b>' + plata(c.mensual) + '</b><small>' + Math.round(num(c.mensual) / tot * 100) + ' %</small></div>'; }).join('');
    return '<div class="irt-g"><div class="irt-g-h"><h6>🧾 Tus gastos del mes por categoría</h6></div><div class="irt-dona"><svg viewBox="0 0 160 160" role="img" aria-label="Gastos por categoría">' + arcos + '<text x="80" y="76" text-anchor="middle" class="irt-d-t">' + plata(tot) + '</text><text x="80" y="94" text-anchor="middle" class="irt-d-s">al mes</text></svg><div class="irt-leys">' + ley + '</div></div></div>';
  }
  function comoSeCalcula() {
    return '<details class="irt-como"><summary>¿Cómo se calcula?</summary><ul>' +
      '<li><b>Facturado:</b> lo que se cobró por las atenciones del periodo (por fecha de atención), aunque te lo paguen después.</li>' +
      '<li><b>Dinero que entró:</b> lo que de verdad entró a caja en esas fechas (por fecha de pago).</li>' +
      '<li><b>Te costó todo:</b> materiales y otros costos de cada servicio + pago a médicos + comisión a referidos + gastos fijos y periódicos repartidos por día + gastos variables de esas fechas.</li>' +
      '<li><b>Ganancia real:</b> facturado − todo lo que te costó (incluye la depreciación de equipos).</li>' +
      '<li><b>Te faltó cubrir / Te sobró en efectivo:</b> cobros − gastos pagados con plata. El desgaste de equipos (depreciación) no se resta, porque no sale de tu bolsillo cada mes.</li>' +
      '<li><b>Ejemplo:</b> si tus gastos del mes son $1.595 (de eso $350 es desgaste de equipos) y no cobraste nada, te faltó cubrir $1.245 en efectivo. No es un gasto extra: son los mismos gastos sin cobros que los paguen.</li>' +
      '<li><b>Consultas para cubrir gastos:</b> gastos fijos ÷ lo que te deja cada consulta (precio − costo − pago al médico). Sin cobros, usa tus precios de lista.</li>' +
      '<li><b>Costo por hora:</b> gastos fijos del mes ÷ horas abiertas del mes (Disponibilidad).</li>' +
      '<li>Es contabilidad de gestión: no reemplaza la contabilidad tributaria del contador (SRI).</li></ul></details>';
  }
  var KPIS = [
    ['facturado', '🧾', 'Facturado', function (a) { return plata(a.facturacion); }, 'facturacion_pct'],
    ['costo', '📦', 'Te costó todo', function (a) { return plata(a.total_costos); }, ''],
    ['caja', '💵', 'Dinero que entró', function (a) { return plata(a.caja_entro); }, 'caja_pct'],
    ['deben', '⏳', 'Te deben', function (a) { return plata(a.cuentas_por_cobrar); }, ''],
    ['atenciones', '👥', 'Atenciones', function (a) { return String(num(a.numero_atenciones)); }, 'atenciones_pct'],
    ['ticket', '🎯', 'Cobro promedio', function (a) { return plata(a.ticket_promedio); }, '']
  ];
  function kpis(j) {
    var a = j.actual || {}, c = j.comparacion || {};
    return '<div class="irt-kpis">' + KPIS.map(function (k) {
      var ant = j.anterior || {}, campo = { facturacion_pct: 'facturacion', caja_pct: 'caja_entro', atenciones_pct: 'numero_atenciones' }[k[4]];
      return '<button type="button" class="irt-kpi' + (R.kpi === k[0] ? ' on' : '') + '" data-kpi="' + k[0] + '"><span class="irt-mas-i">' + (R.kpi === k[0] ? '▲' : '▼') + '</span><small>' + k[1] + ' ' + k[2] + '</small><b>' + k[3](a) + '</b>' + (k[4] ? chipVar(c[k[4]], false, ant[campo]) : '') + '</button>';
    }).join('') + '</div>' + panelKpi(j);
  }
  function lineas(items, total) {
    var max = Math.max.apply(null, items.map(function (x) { return Math.abs(num(x[1])); }).concat([1]));
    return items.map(function (x) {
      return '<div class="irt-linea"><span>' + esc(x[0]) + '</span><b>' + (x[2] || plata(x[1])) + '</b><div class="bar"><i style="width:' + Math.round(Math.abs(num(x[1])) / max * 100) + '%"></i></div></div>';
    }).join('') + (total !== undefined ? '<div class="irt-linea" style="border-top:1px solid #e2e8f0;margin-top:6px"><span><b>Total</b></span><b>' + plata(total) + '</b></div>' : '');
  }
  function costos(a) {
    return [
      ['Materiales de los servicios', a.costo_insumos], ['Otros costos de los servicios', a.otros_costos], ['Pago a médicos', a.comisiones_medicos],
      ['Comisión a referidos', a.comisiones_referidos], ['Gastos fijos (arriendo, sueldos…)', a.gastos_fijos], ['Gastos periódicos', a.gastos_periodicos],
      ['Gastos variables', a.gastos_variables], ['Gastos extraordinarios', a.gastos_extraordinarios]
    ].filter(function (x) { return num(x[1]) > 0; });
  }
  function panelKpi(j) {
    var a = j.actual || {}, ant = j.anterior || {}, k = R.kpi;
    if (!k) return '';
    var h = '';
    if (k === 'costo') {
      var cs = costos(a);
      h = '<h6>📦 ¿En qué se fue el dinero?</h6>' + (cs.length ? lineas(cs, a.total_costos) : '<div class="irt-vacio">Todavía no hay costos ni gastos cargados.</div>') +
        '<div class="irt-acc"><button type="button" class="irt-btn ln sm" data-ir="servicios">⚙️ Costos de los servicios</button><button type="button" class="irt-btn ln sm" data-ir-gastos="1">⚙️ Gastos fijos</button></div>';
    } else if (k === 'caja') {
      var f = a.caja_por_forma || [];
      h = '<h6>💵 Dinero que entró por forma de pago</h6>' + (f.length ? lineas(f.map(function (x) { return [x.forma_pago, x.valor]; }), a.caja_entro) : '<div class="irt-vacio">Sin cobros en este periodo.</div>') +
        '<div class="irt-nota" style="margin-top:8px">Cuenta lo que se cobró en estas fechas (por fecha de pago), aunque la atención haya sido antes.</div>';
    } else if (k === 'deben') {
      h = '<h6>⏳ Te deben</h6><div class="irt-linea"><span>Atendido y todavía sin cobrar</span><b>' + plata(a.cuentas_por_cobrar) + '</b></div><div class="irt-linea"><span>Ya cobrado de lo atendido</span><b>' + plata(a.cobrado_de_lo_atendido) + '</b></div>' +
        '<div class="irt-nota" style="margin-top:8px">Los cobros pendientes se registran en Secretaría › Caja.</div>';
    } else {
      var lab = { facturado: ['Facturado', 'facturacion'], atenciones: ['Atenciones', 'numero_atenciones'], ticket: ['Cobro promedio', 'ticket_promedio'] }[k] || ['Facturado', 'facturacion'];
      var esNum = lab[1] === 'numero_atenciones';
      h = '<h6>📊 ' + lab[0] + ': ahora vs. antes</h6>' + lineas([
        [cap(etiqueta(j)), a[lab[1]], esNum ? String(num(a[lab[1]])) : ''],
        ['Periodo anterior (' + diaBonito(ant.desde) + ' – ' + diaBonito(ant.hasta) + ')', ant[lab[1]], esNum ? String(num(ant[lab[1]])) : '']
      ]);
    }
    return '<div class="irt-panel">' + h + '</div>';
  }
  function filasServicios(lista) {
    if (!lista.length) return '<div class="irt-vacio">Sin servicios cobrados en este periodo.</div>';
    var max = Math.max.apply(null, lista.map(function (s) { return Math.abs(num(s.ganas)); }).concat([1]));
    return lista.map(function (s, i) {
      var g = num(s.ganas), k = 's' + i, ab = R.abiertos[k], n = num(s.cantidad) || 1, sinC = num(s.te_cuesta) === 0 && num(s.cobras) > 0;
      var margen = num(s.cobras) ? Math.round(g / num(s.cobras) * 1000) / 10 : 0;
      return '<div class="irt-row' + (ab ? ' ab' : '') + '" data-ab="' + k + '"><div class="irt-row-h"><div><strong>' + esc(s.nombre) + '</strong><small>' + n + (n === 1 ? ' vez' : ' veces') + (sinC ? ' · sin costo cargado' : '') + '</small>' +
        '<div class="irt-row-bar"><i style="width:' + Math.round(Math.abs(g) / max * 100) + '%;background:' + (g < 0 ? '#e11d48' : '#16a34a') + '"></i></div></div>' +
        '<div class="val ' + (g < 0 ? 'irt-r' : 'irt-v') + '">' + plata(g) + '</div><span class="flecha">▶</span></div>' +
        '<div class="irt-row-d"><div class="irt-mini"><div><small>Cobras</small><b>' + plata(s.cobras) + '</b></div><div><small>Te cuesta</small><b>' + plata(s.te_cuesta) + '</b></div><div><small>Ganas</small><b class="' + (g < 0 ? 'irt-r' : 'irt-v') + '">' + plata(g) + '</b></div>' +
        '<div><small>Ganas por vez</small><b>' + plata(g / n) + '</b></div><div><small>Margen</small><b>' + pctTxt(margen) + '</b></div><div><small>Cobro por vez</small><b>' + plata(num(s.cobras) / n) + '</b></div></div>' +
        (sinC || g < 0 ? '<div class="irt-acc"><button type="button" class="irt-btn ln sm" data-ir="servicios">⚙️ ' + (sinC ? 'Poner su costo' : 'Revisar precio y costo') + '</button></div>' : '') + '</div></div>';
    }).join('');
  }
  function filasMedicos(lista) {
    if (!lista.length) return '<div class="irt-vacio">Sin atenciones por médico en este periodo.</div>';
    var max = Math.max.apply(null, lista.map(function (x) { return num(x.cobras); }).concat([1]));
    return lista.map(function (x, i) {
      var g = num(x.ganas_clinica), k = 'm' + i, ab = R.abiertos[k];
      return '<div class="irt-row' + (ab ? ' ab' : '') + '" data-ab="' + k + '"><div class="irt-row-h"><div><strong>' + esc(x.nombre) + '</strong><small>' + num(x.atenciones) + ' atenciones</small>' +
        '<div class="irt-row-bar"><i style="width:' + Math.round(num(x.cobras) / max * 100) + '%;background:linear-gradient(90deg,var(--iasyn-c1,var(--primary,#8b1e5a)),var(--iasyn-c2,var(--primary2,#c23b83)))"></i></div></div>' +
        '<div class="val">' + plata(x.cobras) + '</div><span class="flecha">▶</span></div>' +
        '<div class="irt-row-d"><div class="irt-mini"><div><small>Facturó</small><b>' + plata(x.cobras) + '</b></div><div><small>Su pago</small><b>' + plata(x.comision) + '</b></div><div><small>Deja a la clínica</small><b class="' + (g < 0 ? 'irt-r' : 'irt-v') + '">' + plata(g) + '</b></div></div>' +
        (num(x.comision) === 0 && txt(x.id_medico) ? '<div class="irt-acc"><button type="button" class="irt-btn ln sm" data-ir-medico="' + esc(x.id_medico) + '">⚙️ Poner su condición de pago</button></div>' : '') + '</div></div>';
    }).join('');
  }
  function contenidoTab(j) {
    var a = j.actual || {};
    if (R.tab === 'medicos') return filasMedicos(a.por_medico || []);
    if (R.tab === 'caja') { var f = a.caja_por_forma || []; return f.length ? '<div style="padding-top:8px">' + lineas(f.map(function (x) { return [x.forma_pago, x.valor]; }), a.caja_entro) + '</div>' : '<div class="irt-vacio">Sin cobros en este periodo.</div>'; }
    if (R.tab === 'costos') { var cs = costos(a); return cs.length ? '<div style="padding-top:8px">' + lineas(cs, a.total_costos) + '</div>' : '<div class="irt-vacio">Todavía no hay costos ni gastos cargados.</div>'; }
    return filasServicios(a.por_servicio || []);
  }
  function pintarRent(cont) {
    var j = R.datos, tn = tituloNav(), esMas = /^(dia|trimestre|semestre|rango)$/.test(R.tipo);
    var seg = [['hoy', 'Hoy'], ['semana', 'Semana'], ['mes', 'Mes'], ['anio', 'Año']].map(function (p) {
      return '<button type="button" class="' + (R.tipo === p[0] ? 'on' : '') + '" data-rt="' + p[0] + '">' + p[1] + '</button>';
    }).join('') + '<button type="button" class="' + (esMas ? 'on' : '') + '" data-mas="1">' + (esMas ? MAS.filter(function (m) { return m[0] === R.tipo; })[0][1] : 'Más') + ' ▾</button>';
    var menu = R.mas ? '<div class="irt-mas">' + MAS.map(function (m) { return '<button type="button" class="' + (R.tipo === m[0] ? 'on' : '') + '" data-rt="' + m[0] + '">' + m[1] + '</button>'; }).join('') + '</div>' : '';
    var nav = R.tipo === 'rango'
      ? '<div class="irt-rango"><input type="date" id="irtDesde" value="' + esc(R.desde) + '" max="' + hoyISO() + '"><span style="font-weight:800;color:#94a3b8">→</span><input type="date" id="irtHasta" value="' + esc(R.hasta) + '" max="' + hoyISO() + '"><button type="button" class="irt-btn sm" id="irtVerRango">Ver</button></div>'
      : '<div class="irt-nav"><button type="button" class="irt-ico" data-mover="-1" aria-label="Anterior">‹</button><label class="irt-nav-t">' + esc(tn[0]) + '<small>' + esc(tn[1]) + ' · toca para elegir</small><input type="date" id="irtFecha" value="' + esc(R.tipo === 'hoy' ? hoyISO() : R.fecha) + '" max="' + hoyISO() + '"></label><button type="button" class="irt-ico" data-mover="1" aria-label="Siguiente"' + (futuro() ? ' disabled' : '') + '>›</button></div>';
    var cuerpo;
    if (R.cargando) cuerpo = '<div class="irt-cargando"><div class="irt-sk" style="height:120px;border-radius:24px"></div><div class="irt-sk"></div><div class="irt-sk" style="width:70%"></div></div>';
    else if (R.error) cuerpo = '<div class="irt-error">⚠️ ' + esc(R.error) + '</div>';
    else if (!j) cuerpo = R.tipo === 'rango' ? '<div class="irt-vacio">Elige las dos fechas y toca «Ver».</div>' : '';
    else {
      var a = j.actual || {};
      var tabs = [['servicios', '🩺 Servicios', (a.por_servicio || []).length], ['medicos', '👩‍⚕️ Médicos', (a.por_medico || []).length], ['caja', '💵 Caja', ''], ['costos', '📦 Costos', '']];
      cuerpo = hero(j) + costoHora() + kpis(j) + avisos() +
        '<div class="irt-ideas">' + ideas(j).map(function (t) { return '<div class="irt-idea ' + t[2] + '"><i>' + t[0] + '</i><span>' + esc(t[1]) + '</span></div>'; }).join('') + '</div>' +
        (R.pan ? '<div class="irt-gs">' + grafico12() + dona() + '</div>' : (R.panCargando ? '<div class="irt-sk" style="height:150px;border-radius:20px"></div>' : '')) +
        '<div class="irt-tabs">' + tabs.map(function (t) { return '<button type="button" class="' + (R.tab === t[0] ? 'on' : '') + '" data-tab="' + t[0] + '">' + t[1] + (t[2] !== '' ? '<em>' + t[2] + '</em>' : '') + '</button>'; }).join('') + '</div>' +
        '<div>' + contenidoTab(j) + '</div>' +
        '<div class="irt-nota">ℹ️ ' + esc(txt(j.nota) || 'Contabilidad de gestión (rentabilidad). No reemplaza la contabilidad tributaria del contador (SRI).') + ' Todo cuenta por fecha de atención; «Dinero que entró», por fecha de pago.</div>' + comoSeCalcula();
    }
    cont.innerHTML = '<div class="irt-card irt" id="irtRent"><div class="irt-top"><div><h4>💰 Rentabilidad</h4><p>Cuánto cobras, cuánto te cuesta y cuánto ganas</p></div>' +
      '<div style="display:flex;gap:8px"><button type="button" class="irt-ico" id="irtRecargar" title="Actualizar" aria-label="Actualizar">↻</button><button type="button" class="irt-ico" id="irtPdf" title="Descargar PDF" aria-label="PDF"' + (j && !R.cargando ? '' : ' disabled') + '>📄</button></div></div>' +
      '<div class="irt-seg">' + seg + menu + '</div>' + nav + cuerpo + '</div>';
  }
  var pedidoN = 0;
  async function cargarRent(cont) {
    var p;
    if (R.tipo === 'hoy') p = { tipo: 'dia', fecha: hoyISO() };
    else if (R.tipo === 'rango') {
      if (!R.desde || !R.hasta) { R.datos = null; R.error = ''; pintarRent(cont); return; }
      p = { tipo: 'rango', desde: R.desde, hasta: R.hasta };
    } else p = { tipo: R.tipo, fecha: R.fecha || hoyISO() };
    var n = ++pedidoN;
    R.cargando = true; R.error = ''; R.kpi = ''; R.abiertos = {}; pintarRent(cont);
    R.pan = null; R.panCargando = false;
    try { var j = await pedir('iasynResumenRango', p); if (n !== pedidoN) return; R.datos = j; }
    catch (e) { if (n !== pedidoN) return; R.datos = null; R.error = txt(e && e.message) || 'No se pudo calcular.'; }
    R.cargando = false; R.panCargando = !!R.datos; pintarRent(cont);
    if (!R.datos) return;
    /* 2.23.0 · SCRIB 38: 12 meses, gastos por categoría, depreciación, horas, servicios y médicos. Sin SCRIB 38: se queda como 2.22.0. */
    try { var pan = await pedir('iasynFinanzasPanorama', { desde: R.datos.desde, hasta: R.datos.hasta }); if (n !== pedidoN) return; R.pan = pan; }
    catch (_p) { if (n !== pedidoN) return; R.pan = null; }
    R.panCargando = false; pintarRent(cont); pintarMedicos();
  }
  function montarRent(cont) {
    if (!cont || cont.__irt) return; cont.__irt = 1;
    estilos(); pintarRent(cont);
    cont.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('[data-mas]')) { R.mas = !R.mas; pintarRent(cont); return; }
      var b = t.closest('[data-rt]');
      if (b) {
        R.mas = false; R.tipo = b.getAttribute('data-rt');
        if (R.tipo === 'hoy') R.fecha = hoyISO();
        if (R.tipo === 'rango' && !R.desde) { R.hasta = hoyISO(); R.desde = hoyISO().slice(0, 8) + '01'; }
        cargarRent(cont); return;
      }
      if (R.mas && !t.closest('.irt-mas')) { R.mas = false; pintarRent(cont); return; }
      var mv = t.closest('[data-mover]');
      if (mv && !mv.disabled) { mover(+mv.getAttribute('data-mover')); cargarRent(cont); return; }
      if (t.closest('#irtRecargar')) { cargarRent(cont); return; }
      if (t.closest('#irtVerRango')) { R.desde = txt($('irtDesde') && $('irtDesde').value); R.hasta = txt($('irtHasta') && $('irtHasta').value); cargarRent(cont); return; }
      if (t.closest('#irtPdf') && R.datos) { pdfRent(R.datos); return; }
      var k = t.closest('[data-kpi]');
      if (k) { var id = k.getAttribute('data-kpi'); R.kpi = R.kpi === id ? '' : id; pintarRent(cont); return; }
      var tb = t.closest('[data-tab]');
      if (tb) { R.tab = tb.getAttribute('data-tab'); pintarRent(cont); return; }
      if (t.closest('[data-ir]')) { irA(t.closest('[data-ir]').getAttribute('data-ir')); return; }
      if (t.closest('[data-ir-medcard]')) { var mc = $('irtMedCont'); if (mc) mc.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      if (t.closest('[data-ir-gastos]')) { var g = $('finGastoNombre'); if (g) g.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      var im = t.closest('[data-ir-medico]');
      if (im) {
        var sel = $('finMedicoId');
        if (sel) { sel.value = im.getAttribute('data-ir-medico'); sel.dispatchEvent(new Event('change', { bubbles: true })); sel.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        return;
      }
      var fila = t.closest('[data-ab]');
      if (fila && !t.closest('button')) { var ka = fila.getAttribute('data-ab'); R.abiertos[ka] = !R.abiertos[ka]; fila.classList.toggle('ab', !!R.abiertos[ka]); }
    });
    cont.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'irtFecha' && e.target.value) {
        R.fecha = e.target.value > hoyISO() ? hoyISO() : e.target.value;
        if (R.tipo === 'hoy' || R.tipo === 'dia') R.tipo = R.fecha === hoyISO() ? 'hoy' : 'dia';
        cargarRent(cont);
      }
    });
    cargarRent(cont);
  }

  /* ---------- PDF (ventana para imprimir / guardar como PDF, con logo y color de la clínica) ---------- */
  function pdf(titulo, cuerpo) {
    var m = marca();
    var html = '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>' + esc(titulo) + ' · ' + esc(m.nombre) + '</title><style>' +
      '@page{size:A4;margin:14mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#1f2937;font-size:12.5px;margin:0}' +
      '.cab{display:flex;align-items:center;gap:14px;padding-bottom:12px;margin-bottom:16px;border-bottom:3px solid ' + m.c1 + '}.cab img{max-height:58px;max-width:170px;object-fit:contain}' +
      '.cab h1{margin:0;font-size:20px;color:' + m.c1 + '}.cab p{margin:3px 0 0;color:#64748b;font-weight:600}' +
      'h2{font-size:13px;color:' + m.c1 + ';margin:18px 0 6px;text-transform:uppercase;letter-spacing:.04em}table{width:100%;border-collapse:collapse}th,td{padding:7px 8px;border-bottom:1px solid #eef2f7;text-align:left}' +
      'th{font-size:10.5px;color:#64748b;text-transform:uppercase;letter-spacing:.04em}.n{text-align:right;white-space:nowrap}.v{color:#15803d;font-weight:700}.r{color:#be123c;font-weight:700}' +
      '.hero{border-radius:14px;padding:16px 18px;color:#fff;background:' + m.c1 + ';margin:6px 0 12px}.hero.mal{background:#be123c}.hero small{opacity:.9}.hero b{display:block;font-size:28px;margin-top:2px}' +
      '.k{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.k div{border:1px solid #eef2f7;border-radius:12px;padding:9px 10px}.k small{display:block;color:#64748b}.k b{font-size:15px}' +
      'ul{padding-left:18px;margin:4px 0}li{margin:3px 0}.pie{margin-top:22px;font-size:10px;color:#94a3b8;border-top:1px solid #eef2f7;padding-top:8px}' +
      '</style></head><body><div class="cab">' + (m.logo ? '<img src="' + esc(m.logo) + '" alt="">' : '') + '<div><h1>' + esc(m.nombre) + '</h1><p>' + esc(titulo) + '</p></div></div>' + cuerpo +
      '<div class="pie">Generado el ' + esc(new Date().toLocaleString('es-EC')) + ' · IASYN Médico. Contabilidad de gestión: no reemplaza la contabilidad tributaria del contador (SRI).</div>' +
      '<script>window.onload=function(){setTimeout(function(){window.print();},400);};<\/script></body></html>';
    var v = w.open('', '_blank');
    if (v && v.document) { v.document.open(); v.document.write(html); v.document.close(); return; }
    var f = d.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'; d.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(html.replace('window.onload', 'window.__x')); f.contentDocument.close();
    setTimeout(function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (_e) {} setTimeout(function () { f.remove(); }, 3000); }, 800);
  }
  function pdfRent(j) {
    var a = j.actual || {}, u = num(a.utilidad);
    var serv = (a.por_servicio || []).map(function (s) { return '<tr><td>' + esc(s.nombre) + '</td><td class="n">' + num(s.cantidad) + '</td><td class="n">' + plata(s.cobras) + '</td><td class="n">' + plata(s.te_cuesta) + '</td><td class="n ' + (num(s.ganas) < 0 ? 'r' : 'v') + '">' + plata(s.ganas) + '</td></tr>'; }).join('');
    var med = (a.por_medico || []).map(function (x) { return '<tr><td>' + esc(x.nombre) + '</td><td class="n">' + num(x.atenciones) + '</td><td class="n">' + plata(x.cobras) + '</td><td class="n">' + plata(x.comision) + '</td><td class="n">' + plata(x.ganas_clinica) + '</td></tr>'; }).join('');
    var forma = (a.caja_por_forma || []).map(function (x) { return '<tr><td>' + esc(x.forma_pago) + '</td><td class="n">' + plata(x.valor) + '</td></tr>'; }).join('');
    var need = num(a.consultas_para_cubrir_gastos);
    var cs = costos(a).map(function (x) { return '<tr><td>' + esc(x[0]) + '</td><td class="n">' + plata(x[1]) + '</td></tr>'; }).join('');
    var cuerpo = '<div class="hero' + (u < 0 ? ' mal' : '') + '"><small>' + esc(cap((u >= 0 ? 'Ganancia de ' : 'Pérdida de ') + etiqueta(j))) + '</small><b>' + plata(Math.abs(u)) + '</b>' +
      (need ? '<small>' + num(a.numero_atenciones) + ' de ' + need + ' consultas para cubrir los gastos fijos</small>' : '') + '</div>' +
      '<div class="k"><div><small>Facturado</small><b>' + plata(a.facturacion) + '</b></div><div><small>Te costó todo</small><b>' + plata(a.total_costos) + '</b></div><div><small>Dinero que entró</small><b>' + plata(a.caja_entro) + '</b></div>' +
      '<div><small>Te deben</small><b>' + plata(a.cuentas_por_cobrar) + '</b></div><div><small>Atenciones</small><b>' + num(a.numero_atenciones) + '</b></div><div><small>Margen</small><b>' + pctTxt(a.margen_pct) + '</b></div></div>' +
      '<h2>Lo más importante</h2><ul>' + ideas(j).map(function (t) { return '<li>' + t[0] + ' ' + esc(t[1]) + '</li>'; }).join('') + '</ul>' +
      '<h2>Por servicio</h2><table><tr><th>Servicio</th><th class="n">Veces</th><th class="n">Cobras</th><th class="n">Te cuesta</th><th class="n">Ganas</th></tr>' + (serv || '<tr><td colspan="5">Sin datos</td></tr>') + '</table>' +
      '<h2>Por médico</h2><table><tr><th>Médico</th><th class="n">Atenciones</th><th class="n">Facturó</th><th class="n">Su pago</th><th class="n">Deja a la clínica</th></tr>' + (med || '<tr><td colspan="5">Sin datos</td></tr>') + '</table>' +
      (forma ? '<h2>Dinero que entró por forma de pago</h2><table>' + forma + '</table>' : '') +
      '<h2>En qué se fue el dinero</h2><table>' + (cs || '<tr><td colspan="2">Sin costos cargados</td></tr>') + '<tr><td><b>Total</b></td><td class="n"><b>' + plata(a.total_costos) + '</b></td></tr></table>';
    pdf('Rentabilidad · ' + cap(etiqueta(j)) + ' (' + fechaCorta(j.desde) + ' – ' + fechaCorta(j.hasta) + ')', cuerpo);
  }

  /* ============================================================
   * 2) CIERRE DE CAJA DEL DÍA
   * ============================================================ */
  var C = { fecha: hoyISO(), datos: null, cargando: false, error: '', guardando: false, hist: null, verHist: false };
  function icoForma(f) { f = String(f || '').toLowerCase(); return /efectivo/.test(f) ? '💵' : (/transf|dep[oó]sito|banco/.test(f) ? '🏦' : (/tarjeta|cr[eé]dito|d[eé]bito/.test(f) ? '💳' : '🧾')); }
  function historial() {
    if (!C.hist) return '<div class="irt-sk"></div>';
    if (!C.hist.length) return '<div class="irt-vacio">Sin cierres en los últimos 30 días.</div>';
    return '<h6 style="font-weight:900;margin:4px 0 6px">🗂️ Últimos cierres</h6>' + C.hist.map(function (g) {
      return '<div class="irt-hist-f"><div><b>' + diaBonito(g.fecha) + '</b> · ' + esc(g.cerrado_por || '—') + '<br><small style="color:#94a3b8">Contado ' + plata(g.contado) + ' · diferencia <span class="' + (num(g.diferencia) < 0 ? 'irt-r' : 'irt-v') + '">' + plata(g.diferencia) + '</span></small></div><button type="button" class="irt-btn ln sm" data-pdfh="' + esc(g.id_cierre) + '">📄 PDF</button></div>';
    }).join('');
  }
  function pintarCierre(cont) {
    var j = C.datos, cuerpo, f = deISO(C.fecha), esHoy = C.fecha === hoyISO();
    var nav = '<div class="irt-nav" style="margin-top:0"><button type="button" class="irt-ico" data-cdia="-1" aria-label="Día anterior">‹</button><label class="irt-nav-t">' + (esHoy ? 'Caja de hoy' : cap(f.toLocaleDateString('es-EC', { weekday: 'long' }))) + '<small>' + diaBonito(C.fecha) + ' ' + f.getFullYear() + ' · toca para elegir</small><input type="date" id="irtCFecha" value="' + esc(C.fecha) + '" max="' + hoyISO() + '"></label><button type="button" class="irt-ico" data-cdia="1" aria-label="Día siguiente"' + (esHoy ? ' disabled' : '') + '>›</button></div>';
    if (C.cargando) cuerpo = '<div class="irt-cargando"><div class="irt-sk" style="height:56px"></div><div class="irt-sk" style="height:120px;border-radius:22px"></div></div>';
    else if (C.error) cuerpo = '<div class="irt-error">⚠️ ' + esc(C.error) + '</div>';
    else if (!j) cuerpo = '';
    else {
      var cierres = j.cierres || [];
      var est = cierres.length
        ? '<div class="irt-estado ok">✅ <span>Cerrada a las ' + esc(txt(cierres[0].creado_en).slice(11, 16)) + ' por ' + esc(cierres[0].cerrado_por || '—') + ' · diferencia ' + plata(cierres[0].diferencia) + (cierres.length > 1 ? ' · ' + cierres.length + ' cierres' : '') + '</span><button type="button" class="irt-btn ln sm" style="margin-left:auto" data-pdfc="' + esc(cierres[0].id_cierre) + '">📄 PDF</button></div>'
        : '<div class="irt-estado pend">🕓 <span>' + (esHoy ? 'La caja de hoy' : 'La caja de este día') + ' todavía no se cierra.</span></div>';
      var formas = (j.formas || []).slice();
      if (!formas.some(function (x) { return /efectivo/i.test(x.forma_pago); })) formas.push({ forma_pago: 'Efectivo', esperado: 0, pagos: 0 });
      var cards = formas.map(function (x, i) {
        return '<div class="irt-forma" data-fi="' + i + '"><div class="irt-forma-h"><b>' + icoForma(x.forma_pago) + ' ' + esc(x.forma_pago) + '</b><span>' + num(x.pagos) + (num(x.pagos) === 1 ? ' cobro' : ' cobros') + '</span></div>' +
          '<div class="esp">Debería haber <b>' + plata(x.esperado) + '</b></div>' +
          '<div class="irt-in"><label><span>$</span><input type="number" inputmode="decimal" step="0.01" min="0" data-forma="' + esc(x.forma_pago) + '" data-esp="' + num(x.esperado) + '" placeholder="¿Cuánto contaste?" aria-label="Contado en ' + esc(x.forma_pago) + '"></label>' +
          '<button type="button" class="irt-ico" data-igual="' + i + '" title="Igual a lo que debería haber" aria-label="Igual">=</button></div>' +
          '<span class="irt-dif" data-dif="' + i + '">Escribe lo que contaste</span></div>';
      }).join('');
      cuerpo = est + '<div class="irt-formas">' + cards + '</div>' +
        '<div class="irt-total"><div><small>Debería haber</small><b>' + plata(j.total) + '</b></div><div><small>Contaste</small><b id="irtCTot">—</b></div><div><small>Diferencia</small><b id="irtCDif">—</b></div></div>' +
        '<textarea id="irtCObs" class="irt-obs" rows="2" maxlength="300" placeholder="Observaciones (opcional): faltante, vuelto, caja chica…"></textarea>' +
        '<div class="irt-acc"><button type="button" class="irt-btn ln" id="irtCTodo">✓ Todo cuadra</button><button type="button" class="irt-btn" id="irtCerrar"' + (C.guardando ? ' disabled' : '') + '>' + (C.guardando ? 'Guardando…' : '🔒 Cerrar caja') + '</button></div>' +
        '<div class="irt-hist">' + (C.verHist ? historial() : '<button type="button" class="irt-btn ln sm" id="irtCHist">🗂️ Ver cierres de los últimos 30 días</button>') + '</div>';
    }
    cont.innerHTML = '<div class="irt-top"><div><h4>🧾 Cierre de caja</h4><p>Lo que debería haber vs. lo que contaste</p></div><button type="button" class="irt-ico" id="irtCRecargar" title="Actualizar" aria-label="Actualizar">↻</button></div>' + nav + cuerpo;
  }
  function recalcular(cont) {
    var tot = 0, dif = 0, alguno = false;
    cont.querySelectorAll('input[data-forma]').forEach(function (inp, i) {
      var e = num(inp.getAttribute('data-esp')), v = inp.value === '' ? null : num(inp.value);
      var card = cont.querySelector('[data-fi="' + i + '"]'), cel = cont.querySelector('[data-dif="' + i + '"]');
      if (card) card.classList.remove('cuadra', 'falta', 'sobra');
      if (v === null) { if (cel) cel.textContent = 'Escribe lo que contaste'; return; }
      alguno = true; tot += v; dif += v - e;
      var df = Math.round((v - e) * 100) / 100;
      if (card) card.classList.add(df === 0 ? 'cuadra' : (df < 0 ? 'falta' : 'sobra'));
      if (cel) cel.textContent = df === 0 ? '✔ Cuadra' : (df < 0 ? 'Falta ' + plata(-df) : 'Sobra ' + plata(df));
    });
    var t = $('irtCTot'), dd = $('irtCDif');
    if (t) t.textContent = alguno ? plata(tot) : '—';
    if (dd) { var r = Math.round(dif * 100) / 100; dd.textContent = alguno ? (r === 0 ? '✔ $0,00' : plata(r)) : '—'; dd.style.color = !alguno || r === 0 ? '#86efac' : (r < 0 ? '#fda4af' : '#93c5fd'); }
  }
  async function cargarCierre(cont) {
    C.cargando = true; C.error = ''; C.verHist = false; C.hist = null; pintarCierre(cont);
    try { C.datos = await pedir('iasynCajaEsperado', { fecha: C.fecha }); }
    catch (e) { C.datos = null; C.error = txt(e && e.message) || 'No se pudo leer la caja.'; }
    C.cargando = false; pintarCierre(cont);
  }
  async function cargarHist(cont) {
    C.verHist = true; C.hist = null; pintarCierreConservando(cont);
    try { var j = await pedir('iasynCajaCierres', { hasta: hoyISO() }); C.hist = j.cierres || []; }
    catch (e) { C.hist = []; aviso(txt(e && e.message) || 'No se pudo leer el historial.', 'error'); }
    pintarCierreConservando(cont);
  }
  async function cerrar(cont) {
    var contados = {}, vacios = 0;
    cont.querySelectorAll('input[data-forma]').forEach(function (inp) {
      if (inp.value === '') { vacios++; if (num(inp.getAttribute('data-esp')) === 0) return; }
      contados[inp.getAttribute('data-forma')] = inp.value === '' ? 0 : num(inp.value);
    });
    if (!Object.keys(contados).length) { aviso('Escribe lo que contaste en caja.', 'aviso'); return; }
    var msg = (vacios ? 'Hay formas de pago sin contar: se guardan en $0. ' : '') + '¿Cerrar la caja del ' + diaBonito(C.fecha) + '?';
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
      return '<tr><td>' + icoForma(f.forma_pago) + ' ' + esc(f.forma_pago) + '</td><td class="n">' + plata(f.esperado) + '</td><td class="n">' + plata(f.contado) + '</td><td class="n ' + (num(f.diferencia) < 0 ? 'r' : 'v') + '">' + plata(f.diferencia) + '</td></tr>';
    }).join('');
    var df = num(g.diferencia);
    var cuerpo = '<div class="hero' + (df < 0 ? ' mal' : '') + '"><small>' + (df === 0 ? 'La caja cuadra' : (df < 0 ? 'Faltante' : 'Sobrante')) + '</small><b>' + plata(Math.abs(df)) + '</b></div>' +
      '<div class="k"><div><small>Debería haber</small><b>' + plata(g.esperado) + '</b></div><div><small>Contado</small><b>' + plata(g.contado) + '</b></div><div><small>Diferencia</small><b>' + plata(df) + '</b></div></div>' +
      '<h2>Por forma de pago</h2><table><tr><th>Forma de pago</th><th class="n">Debería haber</th><th class="n">Contado</th><th class="n">Diferencia</th></tr>' + filas + '</table>' +
      '<h2>Datos del cierre</h2><table><tr><td>Fecha de la caja</td><td>' + esc(fechaCorta(g.fecha)) + '</td></tr><tr><td>Cerró</td><td>' + esc(g.cerrado_por || '—') + '</td></tr><tr><td>Hora</td><td>' + esc(g.creado_en) + '</td></tr><tr><td>Código</td><td>' + esc(g.id_cierre) + '</td></tr>' + (g.observaciones ? '<tr><td>Observaciones</td><td>' + esc(g.observaciones) + '</td></tr>' : '') + '</table>' +
      '<div style="display:flex;gap:40px;margin-top:54px"><div style="flex:1;border-top:1px solid #94a3b8;padding-top:6px;text-align:center">Entregó</div><div style="flex:1;border-top:1px solid #94a3b8;padding-top:6px;text-align:center">Recibió</div></div>';
    pdf('Cierre de caja · ' + fechaCorta(g.fecha), cuerpo);
  }
  function montarCierre(cont) {
    if (!cont || cont.__irc) return; cont.__irc = 1;
    estilos(); cont.classList.add('irt');
    cont.addEventListener('input', function (e) { if (e.target && e.target.hasAttribute('data-forma')) recalcular(cont); });
    cont.addEventListener('change', function (e) { if (e.target && e.target.id === 'irtCFecha' && e.target.value) { C.fecha = e.target.value > hoyISO() ? hoyISO() : e.target.value; cargarCierre(cont); } });
    cont.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('#irtCRecargar')) { cargarCierre(cont); return; }
      var cd = t.closest('[data-cdia]');
      if (cd && !cd.disabled) { var f = deISO(C.fecha); f.setDate(f.getDate() + (+cd.getAttribute('data-cdia'))); C.fecha = iso(f) > hoyISO() ? hoyISO() : iso(f); cargarCierre(cont); return; }
      if (t.closest('#irtCerrar')) { cerrar(cont); return; }
      if (t.closest('#irtCHist')) { cargarHist(cont); return; }
      if (t.closest('#irtCTodo')) { cont.querySelectorAll('input[data-forma]').forEach(function (i) { i.value = num(i.getAttribute('data-esp')).toFixed(2); }); recalcular(cont); return; }
      var ig = t.closest('[data-igual]');
      if (ig) { var inp = cont.querySelectorAll('input[data-forma]')[+ig.getAttribute('data-igual')]; if (inp) { inp.value = num(inp.getAttribute('data-esp')).toFixed(2); recalcular(cont); } return; }
      var p = t.closest('[data-pdfc]');
      if (p && C.datos) { var g = (C.datos.cierres || []).filter(function (x) { return x.id_cierre === p.getAttribute('data-pdfc'); })[0]; if (g) pdfCierre(g); return; }
      var ph = t.closest('[data-pdfh]');
      if (ph && C.hist) { var h = C.hist.filter(function (x) { return x.id_cierre === ph.getAttribute('data-pdfh'); })[0]; if (h) pdfCierre(h); }
    });
    cargarCierre(cont);
  }
  function abrirCierreModal() {
    estilos();
    var fondo = d.createElement('div'); fondo.className = 'irt-modal'; fondo.setAttribute('role', 'dialog'); fondo.setAttribute('aria-modal', 'true');
    fondo.innerHTML = '<div class="irt-card irt"><div style="display:flex;justify-content:flex-end;margin-bottom:-6px"><button type="button" class="irt-ico" data-cerrar-irt aria-label="Cerrar">✕</button></div><div id="irtCierreModal"></div></div>';
    d.body.appendChild(fondo);
    var tecla = function (e) { if (e.key === 'Escape') salir(); };
    var salir = function () { fondo.remove(); d.removeEventListener('keydown', tecla); };
    d.addEventListener('keydown', tecla);
    fondo.addEventListener('click', function (e) { if (e.target === fondo || e.target.closest('[data-cerrar-irt]')) salir(); });
    C.fecha = hoyISO();
    montarCierre($('irtCierreModal'));
  }
  w.iasynAbrirCierreCaja = abrirCierreModal;

  /* ============================================================
   * 3) PAGO A LOS MÉDICOS (tarjetas) + EJEMPLO EN VIVO
   * ============================================================ */
  function precioRef() {
    var sv = ((R.pan && R.pan.servicios) || []).filter(function (x) { return num(x.precio) > 0; });
    return sv.length ? num(sv[0].precio) : 40;
  }
  function ejemplo(tipo, pct, fijo, hora, precio, minutos) {
    tipo = String(tipo || '').toLowerCase(); precio = num(precio) || 40; minutos = num(minutos) || 30;
    var paga = /porc/.test(tipo) ? precio * num(pct) / 100 : (/fijo/.test(tipo) ? num(fijo) : (/hora/.test(tipo) ? num(hora) * minutos / 60 : 0));
    if (!paga) return '';
    return 'Si cobras ' + plata(precio) + ', el médico recibe ' + plata(paga) + ' y a ti te quedan ' + plata(precio - paga) + '.';
  }
  function textoCond(c) {
    if (!c) return 'Sin forma de pago';
    var t = String(c.tipo || '').toLowerCase();
    if (/porc/.test(t)) return num(c.porcentaje).toLocaleString('es-EC') + ' % de cada cobro';
    if (/fijo/.test(t)) return plata(c.valor_fijo) + ' por cada servicio';
    if (/hora/.test(t)) return plata(c.valor_hora) + ' por hora';
    return c.tipo || 'Configurada';
  }
  function pintarMedicos() {
    var cont = $('irtMedCont'); if (!cont) return;
    var p = R.pan;
    if (!p) { cont.style.display = 'none'; return; }
    cont.style.display = '';
    var meds = p.medicos || [], sv = ((p.servicios || []).filter(function (x) { return num(x.precio) > 0; })[0]) || {};
    var cards = meds.length ? meds.map(function (m) {
      var c = m.condicion, ej = c ? ejemplo(c.tipo, c.porcentaje, c.valor_fijo, c.valor_hora, sv.precio, sv.minutos) : '';
      return '<div class="irt-med' + (c ? '' : ' sin') + '"><strong>' + esc(m.nombre) + '</strong><p>' + (c ? '✅ ' : '⚠️ ') + esc(textoCond(c)) + '</p>' + (ej ? '<div class="irt-ej">💡 ' + esc(ej) + '</div>' : '') +
        '<button type="button" class="irt-btn ' + (c ? 'ln ' : '') + 'sm" data-ir-medico="' + esc(m.id_medico) + '">' + (c ? '✏️ Cambiar' : '➕ Poner su forma de pago') + '</button></div>';
    }).join('') : '<div class="irt-vacio">No hay médicos activos.</div>';
    cont.innerHTML = '<div class="irt-top"><div><h4>👩‍⚕️ Pago a los médicos</h4><p>Cuánto recibe cada médico por lo que atiende</p></div></div><div class="irt-meds">' + cards + '</div>';
  }
  /* Formulario viejo de condición: solo se ve la casilla del tipo elegido + ejemplo en vivo. */
  function mejorarFormMedico() {
    var tipo = $('finMedicoTipoPago'); if (!tipo || tipo.__irt) return; tipo.__irt = 1;
    var cajas = { porcentaje: $('finMedicoPorcentaje'), fijo: $('finMedicoValorFijo'), hora: $('finMedicoValorHora') };
    var ej = d.createElement('div'); ej.className = 'irt-ej irt'; ej.id = 'irtMedEj'; ej.style.marginTop = '12px';
    var ancla = cajas.hora && cajas.hora.closest('[class*="col-"]');
    if (ancla && ancla.parentNode) ancla.parentNode.insertBefore(ej, ancla.nextSibling);
    var col = function (el) { return el && el.closest('[class*="col-"]'); };
    var actualizar = function () {
      var t = String(tipo.value || '').toLowerCase();
      Object.keys(cajas).forEach(function (k) { var c = col(cajas[k]); if (c) c.style.display = t.indexOf(k) >= 0 || (k === 'hora' && /hora/.test(t)) ? '' : 'none'; });
      var sv = ((R.pan && R.pan.servicios) || []).filter(function (x) { return num(x.precio) > 0; })[0] || {};
      var tx = ejemplo(t, cajas.porcentaje && cajas.porcentaje.value, cajas.fijo && cajas.fijo.value, cajas.hora && cajas.hora.value, sv.precio || precioRef(), sv.minutos);
      ej.textContent = tx ? '💡 ' + tx : '💡 Escribe el valor y aquí verás cuánto recibe el médico y cuánto te queda.';
    };
    ['change', 'input'].forEach(function (ev) { d.addEventListener(ev, function (e) { if (e.target && /^finMedico(TipoPago|Porcentaje|ValorFijo|ValorHora)$/.test(e.target.id)) actualizar(); }, true); });
    actualizar();
  }
  /* Calculadora de depreciación (encima del formulario de gastos). */
  function montarCalculadora() {
    var g = $('finGastoNombre'); if (!g || $('irtCalc')) return;
    var card = g.closest('.cardx'); if (!card) return;
    var c = d.createElement('div'); c.id = 'irtCalc'; c.className = 'irt-card irt';
    c.innerHTML = '<div class="irt-top"><div><h4>🧮 Calculadora de depreciación</h4><p>Los equipos pierden valor cada mes. No sale de caja, pero es un costo real.</p></div></div>' +
      '<div class="irt-calc"><div><label for="irtCalcV">Valor de los equipos ($)</label><input id="irtCalcV" type="number" inputmode="decimal" min="0" step="0.01" placeholder="40000"></div>' +
      '<div><label for="irtCalcA">Años que duran</label><input id="irtCalcA" type="number" inputmode="numeric" min="1" step="1" value="10"></div>' +
      '<button type="button" class="irt-btn sm" id="irtCalcUsar" disabled>Usar este valor</button></div><div class="irt-calc-r" id="irtCalcR">Escribe el valor de tus equipos.</div>';
    card.parentNode.insertBefore(c, card);
    var calc = function () {
      var v = num($('irtCalcV').value), a = num($('irtCalcA').value) || 10, m = v / a / 12;
      $('irtCalcR').textContent = v ? 'Cada mes tus equipos pierden ' + plata(m) + ' (' + plata(v / a) + ' al año).' : 'Escribe el valor de tus equipos.';
      $('irtCalcUsar').disabled = !v; return m;
    };
    c.addEventListener('input', calc);
    c.addEventListener('click', function (e) {
      if (!e.target.closest('#irtCalcUsar')) return;
      var m = Math.round(calc() * 100) / 100, val = $('finGastoValor'), per = $('finGastoPeriodicidad');
      if (val) { val.value = m.toFixed(2); val.dispatchEvent(new Event('input', { bubbles: true })); }
      if (per) { var op = [].slice.call(per.options).filter(function (o) { return /mensual/i.test(o.value + o.text); })[0]; if (op) { per.value = op.value; per.dispatchEvent(new Event('change', { bubbles: true })); } }
      if (val) val.scrollIntoView({ behavior: 'smooth', block: 'center' });
      aviso('Valor listo. Ponle de nombre «Depreciación de equipos» y guarda el gasto.', 'info');
    });
  }
  /* Resumen gerencial viejo: escondido detrás de «Ver resumen clásico» (no se borra). */
  function esconderClasico() {
    var per = $('finResumenPeriodo'); if (!per || $('irtBtnClasico')) return;
    var card = per.closest('.cardx'); if (!card) return;
    card.style.display = 'none';
    var b = d.createElement('div'); b.className = 'irt-clasico irt';
    b.innerHTML = '<button type="button" class="irt-btn ln sm" id="irtBtnClasico">📋 Ver resumen clásico</button>';
    card.parentNode.insertBefore(b, card);
    b.addEventListener('click', function () {
      var ver = card.style.display === 'none'; card.style.display = ver ? '' : 'none';
      $('irtBtnClasico').textContent = ver ? '📋 Esconder resumen clásico' : '📋 Ver resumen clásico';
    });
  }
  /* Fechas «2026-08-01» → «1 ago 2026» en la tabla y tarjetas de gastos (solo cómo se ven). */
  function fechasBonitas() {
    var re = /^(\d{4})-(\d{2})-(\d{2})(?:[T ][\d:.]+Z?)?$/;
    var arreglar = function (raiz) {
      if (!raiz) return;
      var w2 = d.createTreeWalker(raiz, NodeFilter.SHOW_TEXT), n, cambios = [];
      while ((n = w2.nextNode())) { var t = n.nodeValue.trim(), m = t.match(re); if (m) cambios.push([n, (+m[3]) + ' ' + MES3[+m[2] - 1] + ' ' + m[1]]); }
      cambios.forEach(function (c) { c[0].nodeValue = c[1]; });
    };
    ['finGastosTbody', 'finGastosMobile', 'finMedicosTbody', 'finMedicosMobile'].forEach(function (id) {
      var el = $(id); if (!el || el.__irtF) return; el.__irtF = 1; arreglar(el);
      if (w.MutationObserver) new MutationObserver(function () { arreglar(el); }).observe(el, { childList: true, subtree: true });
    });
  }

  /* ---------- montaje en cada pantalla ---------- */
  function iniciar() {
    /* Configuración › Finanzas: Rentabilidad + Cierre de caja arriba de todo (se cargan al entrar) */
    var fin = $('finanzas');
    if (fin && !$('irtRaiz')) {
      var raiz = d.createElement('div'); raiz.id = 'irtRaiz';
      raiz.innerHTML = '<div id="irtRentCont"></div><div class="irt-card irt" id="irtMedCont" style="display:none"></div><div class="irt-card irt" id="irtCierreCont"></div>';
      fin.insertBefore(raiz, fin.firstChild);
      var montado = false;
      var montar = function () {
        if (montado || !fin.classList.contains('active')) return; montado = true;
        montarRent($('irtRentCont')); montarCierre($('irtCierreCont'));
        try { esconderClasico(); montarCalculadora(); mejorarFormMedico(); fechasBonitas(); } catch (_m) {}
        $('irtMedCont').addEventListener('click', function (e) {
          var im = e.target.closest('[data-ir-medico]'); if (!im) return;
          var sel = $('finMedicoId');
          if (sel) { sel.value = im.getAttribute('data-ir-medico'); sel.dispatchEvent(new Event('change', { bubbles: true })); sel.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        });
      };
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
