/* IASYN 2.11.0 · Panel «Firma en esta computadora» (Configuración, solo administrador)
 * FASE 3 · ETAPA 1 (05/12/2026): botón «Código para conectar computadoras» (SCRIB 30).
 *   Crea un código nuevo, lo muestra UNA sola vez (con Copiar) y el servidor guarda solo su huella.
 *   Las computadoras ya conectadas siguen funcionando. Reemplaza ejecutar funciones en el editor.
 * FASE 2 (04/12/2026): descarga fácil e instalación guiada del motor IASYN Firma.
 * - Estado de ESTA computadora (el motor responde o no) con aviso de versión nueva.
 * - Botón «Descargar»: baja SIEMPRE la última versión publicada (un solo lugar central
 *   para todas las clínicas: carpeta «descargas» del repo IASYN-2). Se puede cambiar sin programar:
 *   window.IASYN_CONFIG.firmaDescargas = '<dirección de firma-ultima.json>'.
 * - Guía interactiva de 4 pasos; al terminar de instalar, la página lo detecta sola.
 * - Lista detallada de computadoras: nombre (o el que usted le ponga), código completo,
 *   estado (en línea / firmando ahora / apagada), versión (al día / actualizar),
 *   médicos que firman en ella y último aviso.
 * - Solo lee, salvo «Poner nombre» a una computadora (lo guarda el SCRIB 29).
 *   No firma, no toca certificados, QR ni el motor. Funciona también con SCRIB 28
 *   (muestra lo que el servidor envía). Para deshacer: volver a la versión 2.7.0.
 */
(function (w, d) {
  'use strict';
  if (w.iasynPanelFirma && w.iasynPanelFirma.__v === '2.11.0') return;

  var VERSION_PANEL = '2.18.0'; /* 2.18.0 · motor 4.1.8.23: marca «Esta computadora». 2.17.0 · SCRIB 34: firmas usadas + «Quitar» */
  var MOTOR = 'http://127.0.0.1:48761/iasyn/v3/despertar';
  var ESTADO = 'http://127.0.0.1:48761/iasyn/v3/estado'; /* 2.18.0 · motor 4.1.8.23+: código de esta computadora */
  var miPc = '';
  var MANIFIESTO = 'https://raw.githubusercontent.com/andagoya2025-design/IASYN-2/main/firma-ultima.json';
  var DESCARGA = 'https://raw.githubusercontent.com/andagoya2025-design/IASYN-2/main/descargas/IASYN_Firma_Setup.exe';
  var ultima = null;          /* { version, url, tamano_mb, notas[], publicado } */
  var estadoPc = 'probando';  /* probando | ok | antiguo | no */
  var vigia = null;           /* espera a que el motor responda después de instalar */
  var pasoHecho = {};

  function txt(v) { return String(v == null ? '' : v).trim(); }
  function esc(v) { return txt(v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function api() { return txt(w.API_URL || (w.IASYN_CONFIG && w.IASYN_CONFIG.apiUrl) || ''); }
  function cfg(k) { return w.IASYN_CONFIG && txt(w.IASYN_CONFIG[k]); }
  function $(id) { return d.getElementById(id); }

  /* «4.1.8.22-motor-v3-premium» → [4,1,8,22] */
  function numeros(v) { return (txt(v).match(/\d+(?:\.\d+)*/) || [''])[0].split('.').filter(Boolean).map(Number); }
  function comparar(a, b) {
    var x = numeros(a), y = numeros(b);
    for (var i = 0; i < Math.max(x.length, y.length); i++) {
      var p = x[i] || 0, q = y[i] || 0;
      if (p !== q) return p < q ? -1 : 1;
    }
    return 0;
  }
  function corta(v) { var n = numeros(v); return n.length ? n.join('.') : (txt(v) || '—'); }
  /* «IASYN-DESKTOP-JPCPDG9-9aa0» → «DESKTOP-JPCPDG9» */
  function nombreDeId(id) {
    var s = txt(id).replace(/^IASYN-/i, '');
    var m = s.match(/^(.*)-[0-9a-f]{4,}$/i);
    return (m ? m[1] : s) || txt(id);
  }
  function hace(ms) {
    var n = Number(ms || 0);
    if (!n) return '';
    var s = Math.max(0, Math.round((Date.now() - n) / 1000));
    if (s < 60) return 'hace un momento';
    var m = Math.round(s / 60);
    if (m < 60) return 'hace ' + m + ' min';
    var h = Math.round(m / 60);
    if (h < 48) return 'hace ' + h + ' h';
    return 'hace ' + Math.round(h / 24) + ' días';
  }

  /* ---------------------------------------------------------------- estilo */
  function estilos() {
    if ($('ifpEstilos')) return;
    var st = d.createElement('style');
    st.id = 'ifpEstilos';
    st.textContent = '' +
      '.ifp-card,.ifp-hero,.ifp-cuerpo,.ifp-cuerpo li{min-width:0;max-width:100%;overflow-wrap:anywhere}' +
      '.ifp{--c1:var(--iasyn-c1,#7a174f);--c2:var(--iasyn-c2,#c23b83);--rgb:var(--iasyn-c1-rgb,139,30,90);display:grid;gap:16px}' +
      '.ifp-hero{position:relative;overflow:hidden;border-radius:24px;padding:22px;color:#fff;background:linear-gradient(135deg,var(--c1),var(--c2) 70%,#d94695);box-shadow:0 22px 50px rgba(var(--rgb),.28),inset 0 1px 0 rgba(255,255,255,.25)}' +
      '.ifp-hero:before{content:"";position:absolute;right:-60px;top:-80px;width:240px;height:240px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.28),transparent 65%)}' +
      '.ifp-hero:after{content:"";position:absolute;left:-40px;bottom:-90px;width:220px;height:220px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.14),transparent 65%)}' +
      '.ifp-top{position:relative;display:flex;gap:16px;align-items:center}' +
      '.ifp-anillo{flex:0 0 64px;width:64px;height:64px;border-radius:50%;display:grid;place-items:center;font-size:30px;background:rgba(255,255,255,.16);box-shadow:inset 0 0 0 3px rgba(255,255,255,.85),0 10px 24px rgba(0,0,0,.18)}' +
      '.ifp-anillo.giro{animation:ifpGiro 1.1s linear infinite;box-shadow:inset 0 0 0 3px rgba(255,255,255,.25)}.ifp-anillo.giro i{animation:ifpGiro 1.1s linear infinite reverse}' +
      '.ifp-anillo.ok{animation:ifpLatido 2.4s ease-in-out infinite}' +
      '@keyframes ifpGiro{to{transform:rotate(360deg)}}@keyframes ifpLatido{0%,100%{box-shadow:inset 0 0 0 3px #fff,0 0 0 0 rgba(255,255,255,.45)}50%{box-shadow:inset 0 0 0 3px #fff,0 0 0 12px rgba(255,255,255,0)}}' +
      '.ifp-titulo{font-weight:900;font-size:20px;line-height:1.2;margin:0}.ifp-sub{opacity:.9;font-size:14px;margin-top:4px}' +
      '.ifp-acciones{position:relative;display:flex;gap:10px;flex-wrap:wrap;margin-top:18px}' +
      '.ifp-bajar{flex:1 1 260px;display:flex;align-items:center;justify-content:center;gap:10px;min-height:54px;border:0;border-radius:16px;background:#fff;color:var(--c1);font-weight:900;font-size:16px;text-decoration:none;box-shadow:0 12px 26px rgba(0,0,0,.18);transition:transform .18s,box-shadow .18s}' +
      '.ifp-bajar:hover{transform:translateY(-2px);box-shadow:0 18px 34px rgba(0,0,0,.24);color:var(--c1)}' +
      '.ifp-vidrio{display:inline-flex;align-items:center;gap:8px;min-height:54px;padding:0 18px;border:1px solid rgba(255,255,255,.5);border-radius:16px;background:rgba(255,255,255,.14);color:#fff;font-weight:800}' +
      '.ifp-vidrio:hover{background:rgba(255,255,255,.24)}' +
      '.ifp-nota{position:relative;margin-top:10px;font-size:13px;opacity:.92;text-align:center}' +
      '.ifp-nueva{position:relative;margin-top:14px;padding:10px 14px;border-radius:14px;background:rgba(255,255,255,.18);font-weight:700;font-size:14px}' +
      '.ifp-card{background:#fff;border:1px solid #f1d4e5;border-radius:22px;padding:18px;box-shadow:0 14px 34px rgba(var(--rgb),.07)}' +
      '.ifp-card h6{font-weight:900;margin:0 0 4px;font-size:16px}.ifp-card .ifp-ayuda{color:#6b7280;font-size:13px;margin:0 0 12px}' +
      '.ifp-pasos{display:grid;gap:10px}' +
      '.ifp-paso{border:1px solid #f3dbe8;border-radius:16px;background:linear-gradient(180deg,#fff,#fffafd);transition:box-shadow .18s,border-color .18s}' +
      '.ifp-paso.abierto{border-color:rgba(var(--rgb),.45);box-shadow:0 10px 24px rgba(var(--rgb),.1)}' +
      '.ifp-paso>button{all:unset;box-sizing:border-box;display:flex;gap:12px;align-items:center;width:100%;padding:12px 14px;cursor:pointer;font-weight:800;color:#1f2937}' +
      '.ifp-paso>button:focus-visible{outline:2px solid var(--c2);outline-offset:2px;border-radius:14px}' +
      '.ifp-num{flex:0 0 34px;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-weight:900;background:#fdf2f8;color:var(--c1);box-shadow:inset 0 0 0 1px #f1d4e5}' +
      '.ifp-paso.hecho .ifp-num{background:linear-gradient(135deg,var(--c1),var(--c2));color:#fff;box-shadow:0 6px 14px rgba(var(--rgb),.3)}' +
      '.ifp-paso .ifp-flecha{margin-left:auto;color:#9ca3af;transition:transform .2s}.ifp-paso.abierto .ifp-flecha{transform:rotate(180deg)}' +
      '.ifp-cuerpo{display:none;padding:0 14px 14px 60px;color:#374151;font-size:14px}.ifp-paso.abierto .ifp-cuerpo{display:block}' +
      '.ifp-win{margin:10px 0;border-radius:12px;overflow:hidden;box-shadow:0 8px 20px rgba(15,23,42,.12);font-size:13px}' +
      '.ifp-win .w1{background:#0067b8;color:#fff;padding:10px 12px;font-weight:700}.ifp-win .w2{background:#0067b8;color:#e0f0ff;padding:0 12px 10px}' +
      '.ifp-win .w3{background:#f3f3f3;padding:8px 12px;display:flex;gap:8px;justify-content:flex-end}.ifp-win .w3 span{border:1px solid #c7c7c7;background:#fff;border-radius:4px;padding:3px 10px}.ifp-win .w3 span.dest{border:2px solid #0067b8}' +
      '.ifp-copia{display:flex;gap:8px;align-items:center;margin-top:6px;max-width:100%;min-width:0}.ifp-copia code{flex:1 1 0;width:0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:#fdf2f8;border:1px solid #f1d4e5;border-radius:10px;padding:8px 10px;color:#7a174f;font-size:12px}' +
      '.ifp-mini{border:1px solid #f1d4e5;background:#fff;color:var(--c1);border-radius:12px;padding:7px 12px;font-weight:800;font-size:13px;white-space:nowrap}.ifp-mini:hover{background:#fdf2f8}' +
      '.ifp-espera{margin-top:12px;display:flex;gap:10px;align-items:center;padding:10px 12px;border-radius:14px;background:#fdf2f8;color:#7a174f;font-weight:700;font-size:14px}' +
      '.ifp-espera.ok{background:#e9f7ef;color:#166534}' +
      '.ifp-punto{width:10px;height:10px;border-radius:50%;background:var(--c2);animation:ifpPulso 1.2s ease-in-out infinite}@keyframes ifpPulso{50%{transform:scale(1.6);opacity:.4}}' +
      '.ifp-resumen{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}.ifp-chip{border-radius:999px;padding:5px 12px;font-size:12px;font-weight:800;background:#f8fafc;color:#334155;border:1px solid #e2e8f0}' +
      '.ifp-pcs{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(min(260px,100%),1fr))}' +
      '.ifp-pc{position:relative;border:1px solid #eef0f4;border-radius:18px;padding:14px;background:linear-gradient(180deg,#fff,#fbfcfe);box-shadow:0 8px 20px rgba(15,23,42,.05);transition:transform .18s,box-shadow .18s}' +
      '.ifp-pc:hover{transform:translateY(-2px);box-shadow:0 14px 30px rgba(var(--rgb),.12)}' +
      '.ifp-pc.firmando{border-color:rgba(var(--rgb),.5);box-shadow:0 0 0 3px rgba(var(--rgb),.12)}' +
      '.ifp-pc-cab{display:flex;gap:10px;align-items:center}.ifp-pc-ico{flex:0 0 42px;width:42px;height:42px;border-radius:14px;display:grid;place-items:center;font-size:20px;color:#fff;background:linear-gradient(135deg,#94a3b8,#64748b)}' +
      '.ifp-pc.linea .ifp-pc-ico{background:linear-gradient(135deg,#16a34a,#15803d)}.ifp-pc.firmando .ifp-pc-ico{background:linear-gradient(135deg,var(--c1),var(--c2))}' +
      '.ifp-pc-nom{font-weight:900;color:#111827;line-height:1.2;word-break:break-word}.ifp-pc-cod{font-size:11px;color:#6b7280;word-break:break-all}' +
      '.ifp-pills{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0 6px}.ifp-pill{border-radius:999px;padding:3px 10px;font-size:12px;font-weight:800}' +
      '.p-linea{background:#e7f6ec;color:#166534}.p-apagada{background:#f1f5f9;color:#475569}.p-firma{background:#fdf2f8;color:#9d174d}.p-aldia{background:#eef6ff;color:#1e40af}.p-actual{background:#fff4e5;color:#92400e}' +
      '.ifp-pc-dato{font-size:13px;color:#374151;margin-top:2px}.ifp-pc-dato i{color:#9ca3af;margin-right:4px}' +
      '.ifp-pc .ifp-mini{position:absolute;top:12px;right:12px;padding:4px 9px;font-size:12px}' +
      '.ifp-pill.p-esta{background:var(--c1);color:#fff;border-color:transparent}.ifp-pc.esta{box-shadow:0 0 0 2px var(--c1),0 10px 26px rgba(var(--iasyn-c1-rgb,139,30,90),.14)}' +
      '.ifp-quitar{margin-top:10px;border:0;background:transparent;color:#94a3b8;font-weight:700;font-size:12.5px;padding:4px 0;cursor:pointer}.ifp-quitar:hover{color:#b91c1c}' +
      '.ifp-cupo{display:flex;align-items:center;gap:12px;margin:0 0 12px;padding:12px 14px;border-radius:16px;background:#fff;border:1px solid #f1d4e5;box-shadow:0 6px 18px rgba(var(--iasyn-c1-rgb,139,30,90),.07)}' +
      '.ifp-cupo b{font-size:20px;color:var(--c1);letter-spacing:-.02em}.ifp-cupo small{display:block;color:#64748b;font-size:12.5px;line-height:1.4}.ifp-cupo.lleno{border-color:#fecaca;background:#fff7f7}.ifp-cupo.lleno b{color:#b91c1c}' +
      '.ifp-cupo .ifp-wa{margin-left:auto;flex:0 0 auto;border:0;border-radius:12px;padding:9px 14px;font-weight:800;font-size:13px;color:#fff;background:#16a34a;text-decoration:none;white-space:nowrap}' +
      '.ifp-meds{display:flex;gap:8px;flex-wrap:wrap}.ifp-med{border-radius:999px;padding:6px 12px;font-size:13px;font-weight:700}.ifp-med.si{background:#e9f7ef;color:#166534}.ifp-med.no{background:#fff4e5;color:#92400e}' +
      '.ifp-pie{font-size:12px;color:#9ca3af;text-align:right}' +
      /* 2.11.0 · código para conectar */
      '.ifp-codigo{display:flex;gap:14px;align-items:center;flex-wrap:wrap}.ifp-codigo p{flex:1 1 260px;margin:0}' +
      '.ifp-llave{display:inline-flex;align-items:center;gap:10px;min-height:52px;padding:0 20px;border:0;border-radius:16px;color:#fff;font-weight:900;font-size:15px;background:linear-gradient(135deg,var(--c1),var(--c2));box-shadow:0 12px 26px rgba(var(--rgb),.28);transition:transform .15s}' +
      '.ifp-llave:hover{transform:translateY(-2px)}.ifp-llave:disabled{opacity:.6;transform:none}' +
      '.ifp-fondo{position:fixed;inset:0;z-index:3000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(15,23,42,.55);backdrop-filter:blur(4px)}' +
      '.ifp-ventana{width:min(560px,100%);max-height:92vh;overflow:auto;background:#fff;border-radius:24px;padding:22px;box-shadow:0 30px 80px rgba(15,23,42,.35);border:2px solid rgba(var(--rgb),.35);animation:ifpEntra .35s ease}' +
      '@keyframes ifpEntra{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}' +
      '.ifp-ventana h5{font-weight:900;margin:0 0 4px}.ifp-ventana .ifp-ayuda{color:#6b7280;font-size:13px;margin:0 0 12px}' +
      '.ifp-dato{margin-top:12px}.ifp-dato b{display:block;font-size:13px;margin-bottom:5px}' +
      '.ifp-caja{display:flex;gap:8px;align-items:center}.ifp-caja code{flex:1 1 0;min-width:0;display:block;padding:12px;border-radius:14px;border:2px dashed var(--c2);background:#fff7fb;color:#111827;font-size:13.5px;word-break:break-all;white-space:normal}' +
      '.ifp-alerta{margin-top:14px;padding:12px 14px;border-radius:14px;background:#fffbeb;border:1px solid #fde68a;color:#92400e;font-size:13.5px}' +
      '.ifp-cerrar{margin-top:16px;width:100%;min-height:48px;border:0;border-radius:14px;background:#111827;color:#fff;font-weight:900}' +
      '@media(max-width:576px){.ifp-hero{padding:18px;border-radius:20px}.ifp-titulo{font-size:18px}.ifp-cuerpo{padding-left:14px}.ifp-vidrio{flex:1 1 100%;justify-content:center}}' +
      '@media(prefers-reduced-motion:reduce){.ifp *{animation:none!important;transition:none!important}}';
    d.head.appendChild(st);
  }

  /* ---------------------------------------------------------------- vista */
  /* 2.11.0 · «Código para conectar computadoras» (SCRIB 30). El código se ve UNA sola vez. */
  function copiarDe(id, boton) {
    var el = $(id); var t = el ? txt(el.textContent) : '';
    if (!t) return;
    var ok = function () { boton.innerHTML = '<i class="bi bi-check2"></i> Copiado'; setTimeout(function () { boton.innerHTML = '<i class="bi bi-clipboard"></i> Copiar'; }, 1800); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, function () { w.prompt('Copie:', t); });
    else w.prompt('Copie:', t);
  }
  function ventanaCodigo(r) {
    var viejo = $('ifpFondo'); if (viejo) viejo.remove();
    var f = d.createElement('div');
    f.className = 'ifp ifp-fondo'; f.id = 'ifpFondo';
    f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true'); f.setAttribute('aria-label', 'Código para conectar');
    var dir = txt(r.direccion) || api();
    f.innerHTML = '<div class="ifp-ventana">' +
      '<h5><i class="bi bi-key-fill me-1"></i> Código para conectar</h5>' +
      '<p class="ifp-ayuda">En la computadora nueva abra <b>IASYN Firma Configuración</b> y pegue estos dos datos.</p>' +
      '<div class="ifp-dato"><b>1. Dirección de su sistema</b><div class="ifp-caja"><code id="ifpCodDir">' + esc(dir) + '</code>' +
        '<button type="button" class="ifp-mini" data-copiar="ifpCodDir"><i class="bi bi-clipboard"></i> Copiar</button></div></div>' +
      '<div class="ifp-dato"><b>2. Código del motor</b><div class="ifp-caja"><code id="ifpCodTok">' + esc(r.token_motor) + '</code>' +
        '<button type="button" class="ifp-mini" data-copiar="ifpCodTok"><i class="bi bi-clipboard"></i> Copiar</button></div></div>' +
      (r.codigo_unico ? '<details class="ifp-dato"><summary style="cursor:pointer;font-size:13px;font-weight:800;color:#6b7280">Código único (para la próxima versión de IASYN Firma)</summary>' +
        '<div class="ifp-caja" style="margin-top:6px"><code id="ifpCodUni">' + esc(r.codigo_unico) + '</code>' +
        '<button type="button" class="ifp-mini" data-copiar="ifpCodUni"><i class="bi bi-clipboard"></i> Copiar</button></div></details>' : '') +
      '<div class="ifp-alerta"><i class="bi bi-exclamation-triangle-fill me-1"></i> Se muestra <b>una sola vez</b>. Cópielo ahora. ' +
        'Las computadoras ya conectadas <b>siguen funcionando</b>. Si lo pierde, cree otro.</div>' +
      '<button type="button" class="ifp-cerrar" id="ifpCodCerrar">Ya lo copié · Cerrar</button></div>';
    d.body.appendChild(f);
    var cerrar = function () { f.remove(); d.removeEventListener('keydown', tecla); };
    var tecla = function (ev) { if (ev.key === 'Escape') cerrar(); };
    d.addEventListener('keydown', tecla);
    f.addEventListener('click', function (ev) {
      var b = ev.target.closest('button[data-copiar]');
      if (b) { copiarDe(b.getAttribute('data-copiar'), b); return; }
      if (ev.target === f || ev.target.id === 'ifpCodCerrar') cerrar();
    });
    setTimeout(function () { var b = f.querySelector('[data-copiar="ifpCodTok"]'); if (b) b.focus(); }, 0);
  }
  async function crearCodigo() {
    var boton = $('ifpCodigo');
    var pedir = w.iasynSiNo
      ? w.iasynSiNo('¿Crear un código nuevo para conectar computadoras?\n\nSe mostrará una sola vez. Las computadoras ya conectadas siguen funcionando.')
      : Promise.resolve(w.confirm('¿Crear un código nuevo para conectar computadoras?'));
    var si = await pedir;
    if (!si) return;
    var antes = boton ? boton.innerHTML : '';
    if (boton) { boton.disabled = true; boton.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Creando código…'; }
    try {
      var r = await fetch(api(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ accion: 'iasynFirmaCodigoConectar', data: {} }) });
      var j = await r.json();
      if (j && j.limite_firmas) { avisoLleno(j); return; } /* 2.17.0 · SCRIB 34 */
      if (!j || j.success === false || !j.token_motor) throw new Error((j && j.message) || 'No se pudo crear el código.');
      ventanaCodigo(j);
    } catch (e) {
      var m = txt(e && e.message);
      var falta = /acci[oó]n|reconoc|no v[aá]lida/i.test(m);
      var red = /failed to fetch|networkerror|load failed/i.test(m);
      var texto = falta ? 'Para crear el código hay que pegar el SCRIB 30 en el script y publicar «Nueva versión».'
        : red ? 'No hubo respuesta del sistema. Revise su internet e intente otra vez.'
        : (m || 'No se pudo crear el código.');
      if (w.iasynAviso) w.iasynAviso(texto, 'aviso'); else w.alert(texto);
    } finally {
      if (boton) { boton.disabled = false; boton.innerHTML = antes; }
    }
  }

  /* 2.17.0 · SCRIB 34: cupo de firmas de la licencia */
  function enlaceWa(num, n) {
    var t = txt(num);
    if (/^https?:\/\//i.test(t)) return t;
    var d = t.replace(/\D/g, '');
    if (!d) return '';
    if (d.length === 10 && d.charAt(0) === '0') d = '593' + d.slice(1);
    var centro = txt((w.IASYN_CENTRO && w.IASYN_CENTRO.nombre_clinica) || '');
    return 'https://wa.me/' + d + '?text=' + encodeURIComponent('Hola IASYN 👋 Quiero agregar una firma más' + (n ? ' (hoy tengo ' + n + ')' : '') + (centro ? ' para ' + centro : '') + '.');
  }
  async function avisoLleno(j) {
    var wa = enlaceWa(j.whatsapp, j.limite);
    var texto = txt(j.message) || 'Su licencia ya usó todas sus firmas.';
    if (!wa) { if (w.iasynAviso) w.iasynAviso(texto, 'aviso'); else w.alert(texto); return; }
    var si = w.iasynConfirmar ? await w.iasynConfirmar(texto, { si: 'Pedir otra firma por WhatsApp', no: 'Cerrar' })
      : w.confirm(texto + '\n\n¿Pedir otra firma por WhatsApp?');
    if (si) w.open(wa, '_blank', 'noopener');
    cargarLista();
  }
  function pintarCupo(f) {
    var el = $('ifpCupo');
    if (!el) return;
    var lim = f && Number(f.limite) || 0;
    if (!lim) { el.innerHTML = ''; return; }
    var usadas = Number(f.usadas) || 0, lleno = usadas >= lim, wa = lleno ? enlaceWa(f.whatsapp, lim) : '';
    el.innerHTML = '<div class="ifp-cupo' + (lleno ? ' lleno' : '') + '"><i class="bi bi-pen" style="font-size:22px;color:var(--c1)"></i><div><b>' + usadas + ' de ' + lim + '</b>' +
      '<small>' + (lleno ? 'Firmas usadas. Para otra computadora, quite una que ya no use o pida otra firma.' : (lim - usadas) + (lim - usadas === 1 ? ' firma libre' : ' firmas libres') + ' en su licencia.') + '</small></div>' +
      (wa ? '<a class="ifp-wa" href="' + esc(wa) + '" target="_blank" rel="noopener"><i class="bi bi-whatsapp"></i> Pedir otra</a>' : '') + '</div>';
  }
  async function quitarPc(id, nombre) {
    var texto = '¿Quitar «' + nombre + '» de la firma?\n\nLibera su lugar para otra computadora. Si esa computadora sigue encendida con IASYN Firma, vuelve a aparecer sola: desinstale la firma de ella primero.';
    var si = w.iasynConfirmar ? await w.iasynConfirmar(texto, { si: 'Sí, quitar', no: 'Cancelar' }) : w.confirm(texto);
    if (!si) return;
    try {
      var r = await fetch(api(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ accion: 'iasynFirmaQuitarPc', data: { id_equipo: id } }) });
      var j = await r.json();
      if (!j || j.success === false) throw new Error((j && j.message) || 'No se pudo quitar.');
      if (w.iasynNotificar) w.iasynNotificar('Computadora quitada', 'ok');
      cargarLista();
    } catch (e) {
      var m = txt(e && e.message);
      var falta = /acci[oó]n|reconoc|no v[aá]lida/i.test(m);
      if (w.iasynAviso) w.iasynAviso(falta ? 'Para quitar computadoras hay que pegar el SCRIB 34 en el script.' : (m || 'No se pudo quitar.'), 'aviso');
    }
  }

  function paso(n, titulo, cuerpo) {
    return '<div class="ifp-paso" id="ifpPaso' + n + '"><button type="button" aria-expanded="false" data-paso="' + n + '">' +
      '<span class="ifp-num">' + n + '</span><span>' + titulo + '</span><i class="bi bi-chevron-down ifp-flecha"></i></button>' +
      '<div class="ifp-cuerpo">' + cuerpo + '</div></div>';
  }

  function html() {
    var dir = esc(api());
    return '<div class="ifp">' +
      '<div class="ifp-hero" aria-live="polite">' +
        '<div class="ifp-top"><div class="ifp-anillo giro" id="ifpAnillo"><i class="bi bi-arrow-repeat"></i></div>' +
        '<div><p class="ifp-titulo" id="ifpTitulo">Revisando esta computadora…</p><div class="ifp-sub" id="ifpSub">Un momento, estamos buscando el motor IASYN Firma.</div></div></div>' +
        '<div class="ifp-acciones"><a class="ifp-bajar" id="ifpBajar" href="' + esc(cfg('firmaDescargaDirecta') || DESCARGA) + '" rel="noopener">' +
          '<i class="bi bi-download"></i><span id="ifpBajarTxt">Descargar IASYN Firma</span></a>' +
          '<button type="button" class="ifp-vidrio" id="ifpProbar"><i class="bi bi-arrow-repeat"></i> Probar de nuevo</button></div>' +
        '<div class="ifp-nota" id="ifpNota">Para Windows 10 y 11 · el mismo instalador sirve para instalar y para actualizar.</div>' +
        '<div class="ifp-nueva" id="ifpNueva" hidden></div>' +
      '</div>' +

      '<div class="ifp-card ifp-codigo"><p><b style="font-size:16px"><i class="bi bi-key me-1"></i> Conectar computadoras</b><br>' +
        '<span class="ifp-ayuda" style="margin:0">Cree un código y péguelo en <b>IASYN Firma Configuración</b> de cada computadora nueva. Las que ya están conectadas siguen funcionando.</span></p>' +
        '<button type="button" class="ifp-llave" id="ifpCodigo"><i class="bi bi-key-fill"></i> Código para conectar computadoras</button></div>' +

      '<div class="ifp-card"><h6><i class="bi bi-magic me-1"></i> Instalar en 4 pasos</h6>' +
        '<p class="ifp-ayuda">Toque cada paso para ver cómo se hace. Se van marcando solos.</p><div class="ifp-pasos">' +
        paso(1, 'Descargue el instalador',
          'Toque el botón blanco <b>«Descargar IASYN Firma»</b> de arriba. Se guarda en su carpeta <b>Descargas</b>.' +
          '<div class="mt-2 small text-muted">Si el navegador pregunta, elija <b>Conservar</b> o <b>Mantener</b>: el instalador es de IASYN y no lleva datos de nadie.</div>') +
        paso(2, 'Ábralo (y qué hacer si Windows avisa)',
          'Abra <b>IASYN_Firma_Setup.exe</b> desde Descargas. Si Windows muestra esta pantalla azul:' +
          '<div class="ifp-win" aria-hidden="true"><div class="w1">Windows protegió su PC</div><div class="w2">Microsoft Defender SmartScreen impidió el inicio… <u><b>Más información</b></u></div>' +
          '<div class="w3"><span class="dest">Ejecutar de todas formas</span><span>No ejecutar</span></div></div>' +
          'toque <b>Más información</b> y luego <b>Ejecutar de todas formas</b>.' +
          '<div class="mt-2 small text-muted">Si en cambio dice «No se pueden abrir estos archivos»: clic derecho en el archivo → <b>Propiedades</b> → marque <b>Desbloquear</b> → <b>Aceptar</b>, y ábralo otra vez.</div>') +
        paso(3, 'Pulse «Verificar» y luego «Instalar»',
          'En el instalador toque <b>1. Verificar</b> y después <b>2. Instalar / actualizar</b>. Debe decir <b>«ACTUALIZACIÓN VERIFICADA… Motor encendido»</b> o <b>«Instalación verificada»</b>.' +
          '<div class="mt-2 small text-muted">¿Dice «Motor/configurador activo»? Abra el configurador (ícono azul con la «L» junto al reloj), pulse <b>Detener motor</b> y <b>Cerrar</b>; vuelva a pulsar Instalar. Nunca cierre nada que diga AURO.</div>' +
          '<div class="ifp-espera" id="ifpEspera"><span class="ifp-punto"></span><span>Esperando que el motor responda en esta computadora…</span></div>') +
        paso(4, 'Conecte la computadora con su clínica',
          'Abra <b>IASYN Firma Configuración</b> y complete:' +
          '<ol class="mt-2 mb-2"><li><b>Dirección de su sistema</b> (cópiela de aquí):' +
          '<div class="ifp-copia"><code id="ifpDir">' + (dir || 'No disponible en esta pantalla') + '</code>' +
          (dir ? '<button type="button" class="ifp-mini" id="ifpCopiar"><i class="bi bi-clipboard"></i> Copiar</button>' : '') + '</div></li>' +
          '<li class="mt-2"><b>Código del motor</b>: tóquelo en <b>«Código para conectar computadoras»</b> (arriba) y péguelo. Es privado: no lo comparta.</li>' +
          '<li class="mt-1"><b>Certificado del médico</b> (archivo <b>.p12</b> o <b>.pfx</b>). La clave la escribe el médico al firmar: IASYN no la guarda.</li></ol>' +
          'Listo: en la lista de abajo la computadora aparecerá <b>«En línea»</b>.') +
      '</div></div>' +

      '<div class="ifp-card"><div class="d-flex justify-content-between align-items-start gap-2 flex-wrap">' +
        '<div><h6><i class="bi bi-pc-display me-1"></i> Computadoras de la clínica</h6><p class="ifp-ayuda">Cada computadora firma solo lo suyo. Toque <b>Nombre</b> para llamarla, por ejemplo, «Consultorio 1».</p></div>' +
        '<button type="button" class="ifp-mini" id="ifpActualizar"><i class="bi bi-arrow-clockwise"></i> Actualizar lista</button></div>' +
        '<div id="ifpCupo"></div><div class="ifp-resumen" id="ifpResumen"></div><div class="ifp-pcs" id="ifpEquipos"><div class="text-muted small">Cargando…</div></div></div>' +

      '<div class="ifp-card"><h6><i class="bi bi-person-badge me-1"></i> Médicos</h6><p class="ifp-ayuda">Verde: ya tiene una computadora lista para firmar. Naranja: falta cargar su certificado.</p>' +
        '<div class="ifp-meds" id="ifpMedicos"><span class="text-muted small">Cargando…</span></div></div>' +
      '<div class="ifp-pie" id="ifpPie">Panel ' + VERSION_PANEL + '</div>' +
    '</div>';
  }

  /* ---------------------------------------------------------------- estado */
  function pintarHero() {
    var a = $('ifpAnillo'), t = $('ifpTitulo'), s = $('ifpSub'), nueva = $('ifpNueva');
    if (!a) return;
    var v = ultima && ultima.version ? ultima.version : '';
    a.className = 'ifp-anillo' + (estadoPc === 'probando' ? ' giro' : estadoPc === 'ok' ? ' ok' : '');
    var icono = { probando: 'bi-arrow-repeat', ok: 'bi-check-lg', antiguo: 'bi-arrow-up-circle', no: 'bi-download' }[estadoPc];
    a.innerHTML = '<i class="bi ' + icono + '"></i>';
    if (estadoPc === 'probando') { t.textContent = 'Revisando esta computadora…'; s.textContent = 'Un momento, estamos buscando el motor IASYN Firma.'; }
    if (estadoPc === 'ok') { t.textContent = 'Esta computadora está lista para firmar'; s.textContent = 'El motor IASYN Firma responde aquí.' + (v ? ' Última versión disponible: ' + v + '.' : ''); }
    if (estadoPc === 'antiguo') { t.textContent = 'El motor de esta computadora es antiguo'; s.textContent = 'Responde, pero conviene actualizarlo: descargue e instale la versión nueva.'; }
    if (estadoPc === 'no') { t.textContent = 'Esta computadora todavía no tiene el motor'; s.textContent = 'Si aquí se firma, descárguelo e instálelo siguiendo los 4 pasos.'; }
    $('ifpBajarTxt').textContent = 'Descargar IASYN Firma' + (v ? ' ' + v : '');
    if (ultima) {
      var partes = ['Para Windows 10 y 11'];
      if (ultima.tamano_mb) partes.push(ultima.tamano_mb + ' MB');
      if (ultima.publicado) partes.push('publicado ' + ultima.publicado);
      $('ifpNota').textContent = partes.join(' · ') + ' · sirve para instalar y para actualizar.';
      if (ultima.notas && ultima.notas.length) {
        nueva.hidden = false;
        nueva.innerHTML = '<i class="bi bi-stars me-1"></i> Novedades: ' + ultima.notas.map(esc).join(' · ');
      }
    }
  }

  async function probarMotor(silencio) {
    if (!silencio) { estadoPc = 'probando'; pintarHero(); }
    var c = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var t = c ? setTimeout(function () { c.abort(); }, 2500) : null;
    var antes = estadoPc;
    try {
      var r = await fetch(MOTOR, { method: 'POST', mode: 'cors', cache: 'no-store', signal: c ? c.signal : undefined });
      /* 200 = motor actual; 404 = motor anterior que igual responde. */
      estadoPc = r.ok ? 'ok' : (r.status === 404 ? 'antiguo' : 'no');
    } catch (_e) {
      estadoPc = 'no';
    } finally { if (t) clearTimeout(t); }
    pintarHero();
    if (estadoPc === 'ok' || estadoPc === 'antiguo') {
      marcar(3);
      var e = $('ifpEspera');
      if (e) { e.className = 'ifp-espera ok'; e.innerHTML = '<i class="bi bi-check-circle-fill"></i><span>¡Listo! El motor responde en esta computadora.</span>'; }
      if (antes !== 'ok' && silencio && w.iasynNotificar) w.iasynNotificar('¡El motor IASYN Firma ya responde en esta computadora!', 'ok', 3200);
      parar();
      cualEsEsta(); /* 2.18.0 */
    }
    return estadoPc;
  }

  /* 2.18.0 · pregunta al motor local (4.1.8.23+) cuál es esta computadora. Un motor anterior
     responde 404 y todo queda como antes. No despierta al motor ni toca firmas. */
  async function cualEsEsta() {
    try {
      var r = await fetch(ESTADO, { method: 'POST', mode: 'cors', cache: 'no-store' });
      if (!r.ok) return;
      var j = await r.json();
      var id = txt(j && j.id_equipo);
      if (id && id !== miPc) { miPc = id; cargarLista(); }
    } catch (_e) {}
  }

  function marcar(n) {
    for (var i = 1; i <= n; i++) {
      pasoHecho[i] = true;
      var p = $('ifpPaso' + i);
      if (p) { p.classList.add('hecho'); var num = p.querySelector('.ifp-num'); if (num) num.innerHTML = '<i class="bi bi-check-lg"></i>'; }
    }
  }
  function abrir(n) {
    for (var i = 1; i <= 4; i++) {
      var p = $('ifpPaso' + i);
      if (!p) continue;
      var si = i === n && !p.classList.contains('abierto');
      p.classList.toggle('abierto', si);
      var b = p.querySelector('button[data-paso]');
      if (b) b.setAttribute('aria-expanded', si ? 'true' : 'false');
    }
  }
  /* Después de descargar: se pregunta al motor cada 4 s (máximo 10 min). */
  function vigilar() {
    if (vigia) return;
    var inicio = Date.now();
    vigia = setInterval(function () {
      if (!$('ifpEspera') || Date.now() - inicio > 600000) { parar(); return; }
      probarMotor(true);
    }, 4000);
  }
  function parar() { if (vigia) { clearInterval(vigia); vigia = null; } }

  async function cargarUltima() {
    var url = cfg('firmaDescargas') || MANIFIESTO;
    try {
      var r = await fetch(url + (url.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now(), { cache: 'no-store' });
      var j = await r.json();
      if (!j || !j.version) throw new Error('sin versión');
      ultima = { version: corta(j.version), url: txt(j.url), tamano_mb: j.tamano_mb, publicado: txt(j.publicado), notas: Array.isArray(j.notas) ? j.notas.slice(0, 4) : [] };
      if (ultima.url && /^https:\/\//i.test(ultima.url) && !cfg('firmaDescargaDirecta')) $('ifpBajar').href = ultima.url;
    } catch (_e) { ultima = null; }
    pintarHero();
  }

  /* ---------------------------------------------------------------- lista */
  function tarjetaPc(e) {
    var id = txt(e.id_equipo);
    var nombre = txt(e.alias) || txt(e.nombre_pc) || (id ? nombreDeId(id) : txt(e.equipo));
    var codigo = id || txt(e.equipo);
    var clase = (e.firmando ? 'firmando' : e.en_linea ? 'linea' : '') + (miPc && id === miPc ? ' esta' : '');
    var pills = e.firmando ? '<span class="ifp-pill p-firma"><i class="bi bi-pen"></i> Firmando ahora</span>'
      : e.en_linea ? '<span class="ifp-pill p-linea"><i class="bi bi-circle-fill" style="font-size:8px"></i> En línea</span>'
      : '<span class="ifp-pill p-apagada">Apagada</span>';
    if (miPc && id === miPc) pills = '<span class="ifp-pill p-esta"><i class="bi bi-laptop"></i> Esta computadora</span>' + pills;
    var v = corta(e.version);
    if (ultima && ultima.version && e.version) {
      pills += comparar(e.version, ultima.version) >= 0 ? '<span class="ifp-pill p-aldia">Al día</span>' : '<span class="ifp-pill p-actual"><i class="bi bi-arrow-up-circle"></i> Actualizar a ' + esc(ultima.version) + '</span>';
    }
    var meds = Array.isArray(e.medicos_nombres) && e.medicos_nombres.length ? e.medicos_nombres.map(esc).join(', ')
      : (Number(e.medicos) ? esc(e.medicos) + ' médico(s)' : 'Sin médicos cargados');
    var cuando = e.ultimo_heartbeat_ms ? hace(e.ultimo_heartbeat_ms) : txt(e.ultimo_aviso);
    return '<div class="ifp-pc ' + clase + '">' +
      (id ? '<button type="button" class="ifp-mini" data-alias="' + esc(id) + '" data-nombre="' + esc(txt(e.alias)) + '"><i class="bi bi-pencil"></i> Nombre</button>' : '') +
      '<div class="ifp-pc-cab"><div class="ifp-pc-ico"><i class="bi bi-pc-display"></i></div><div style="min-width:0;padding-right:70px">' +
      '<div class="ifp-pc-nom">' + esc(nombre) + '</div>' +
      (txt(e.alias) && txt(e.nombre_pc) ? '<div class="ifp-pc-cod">' + esc(e.nombre_pc) + '</div>' : '') +
      '<div class="ifp-pc-cod">' + esc(codigo) + '</div></div></div>' +
      '<div class="ifp-pills">' + pills + '</div>' +
      '<div class="ifp-pc-dato"><i class="bi bi-cpu"></i>Motor ' + esc(v) + '</div>' +
      '<div class="ifp-pc-dato"><i class="bi bi-person-badge"></i>' + meds + '</div>' +
      '<div class="ifp-pc-dato"><i class="bi bi-clock-history"></i>Último aviso: ' + esc(cuando || '—') + '</div>' +
      (id && conQuitar ? '<button type="button" class="ifp-quitar" data-quitar="' + esc(id) + '" data-nombre="' + esc(nombre) + '"><i class="bi bi-x-circle"></i> Quitar esta computadora</button>' : '') +
    '</div>';
  }

  var conQuitar = false; /* 2.17.0: solo con SCRIB 34 (el panel lo dice) */
  async function cargarLista() {
    var eqEl = $('ifpEquipos'), mEl = $('ifpMedicos'), res = $('ifpResumen');
    if (!eqEl) return;
    eqEl.innerHTML = '<div class="text-muted small">Cargando…</div>'; mEl.innerHTML = '<span class="text-muted small">Cargando…</span>';
    try {
      var r = await fetch(api() + '?accion=iasynPanelFirma&t=' + Date.now());
      var j = await r.json();
      if (!j || j.success === false) throw new Error((j && j.message) || 'No se pudo leer.');
      var eqs = Array.isArray(j.equipos) ? j.equipos : [];
      conQuitar = Number(j.scrib) >= 34;
      pintarCupo(j.firmas);
      var enLinea = eqs.filter(function (e) { return e.en_linea; }).length;
      var firmando = eqs.filter(function (e) { return e.firmando; }).length;
      var porActualizar = ultima ? eqs.filter(function (e) { return e.version && comparar(e.version, ultima.version) < 0; }).length : 0;
      res.innerHTML = eqs.length ? '<span class="ifp-chip">' + eqs.length + ' computadora(s)</span><span class="ifp-chip">' + enLinea + ' en línea</span>' +
        (firmando ? '<span class="ifp-chip">' + firmando + ' firmando ahora</span>' : '') +
        (porActualizar ? '<span class="ifp-chip" style="background:#fff4e5;color:#92400e;border-color:#fde7c2">' + porActualizar + ' por actualizar</span>' : '') : '';
      eqEl.innerHTML = eqs.length ? eqs.map(tarjetaPc).join('') : '<div class="text-muted small">Todavía ninguna computadora tiene el motor. Use los 4 pasos de arriba.</div>';
      var meds = Array.isArray(j.medicos) ? j.medicos : [];
      mEl.innerHTML = !meds.length ? '<span class="text-muted small">No hay médicos registrados.</span>'
        : meds.map(function (m) {
            var pcs = Array.isArray(m.computadoras) && m.computadoras.length ? ' · ' + m.computadoras.map(esc).join(', ') : '';
            return '<span class="ifp-med ' + (m.tiene_pc ? 'si' : 'no') + '"><i class="bi ' + (m.tiene_pc ? 'bi-check-circle' : 'bi-exclamation-circle') + ' me-1"></i>' + esc(m.nombre) + pcs + '</span>';
          }).join('');
      $('ifpPie').textContent = 'Panel ' + VERSION_PANEL + (j.version_servidor ? ' · servidor ' + j.version_servidor : '') + (j.version_panel_servidor ? ' · ' + j.version_panel_servidor : '') + (j.scrib ? ' · Script: SCRIB ' + j.scrib : '');
    } catch (err) {
      var m = txt(err && err.message);
      res.innerHTML = '';
      eqEl.innerHTML = '<div class="text-muted small">' + esc(/acci[oó]n|reconoc|no v[aá]lida/i.test(m) ? 'Falta pegar el SCRIB 29 en el script para ver la lista.' : (m || 'No se pudo leer la lista.')) + '</div>';
      mEl.innerHTML = '';
    }
  }

  async function ponerNombre(id, actual) {
    var pedir = w.iasynPedirTexto
      ? w.iasynPedirTexto('Nombre para esta computadora (por ejemplo «Consultorio 1» o «Recepción»). Déjelo vacío para quitarlo.', actual, { titulo: 'Nombre de la computadora', si: 'Guardar' })
      : Promise.resolve(w.prompt('Nombre para esta computadora', actual || ''));
    var v = await pedir;
    if (v === false || v === null || v === undefined) return;
    var nombre = txt(typeof v === 'object' && v ? v.valor : v).replace(/[<>]/g, '').slice(0, 40);
    try {
      var r = await fetch(api(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ accion: 'iasynFirmaAliasPc', data: { id_equipo: id, alias: nombre } }) });
      var j = await r.json();
      if (!j || j.success === false) throw new Error((j && j.message) || 'No se pudo guardar.');
      if (w.iasynNotificar) w.iasynNotificar(nombre ? 'Nombre guardado: ' + nombre : 'Nombre quitado', 'ok');
      cargarLista();
    } catch (e) {
      var m = txt(e && e.message);
      var falta = /acci[oó]n|reconoc|no v[aá]lida/i.test(m);
      if (w.iasynAviso) w.iasynAviso(falta ? 'Para poner nombres a las computadoras hay que pegar el SCRIB 29 en el script.' : (m || 'No se pudo guardar el nombre.'), 'aviso');
    }
  }

  function enlazar(c) {
    $('ifpProbar').onclick = function () { probarMotor(false); };
    $('ifpActualizar').onclick = cargarLista;
    if ($('ifpCodigo')) $('ifpCodigo').onclick = crearCodigo;
    $('ifpBajar').addEventListener('click', function () { marcar(1); abrir(2); vigilar(); });
    var copiar = $('ifpCopiar');
    if (copiar) copiar.onclick = function () {
      var t = api();
      var ok = function () { copiar.innerHTML = '<i class="bi bi-check2"></i> Copiada'; setTimeout(function () { copiar.innerHTML = '<i class="bi bi-clipboard"></i> Copiar'; }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, function () { w.prompt('Copie la dirección:', t); });
      else w.prompt('Copie la dirección:', t);
      marcar(3);
    };
    c.addEventListener('click', function (ev) {
      var b = ev.target.closest('button[data-paso]');
      if (b) { abrir(Number(b.getAttribute('data-paso'))); if (b.getAttribute('data-paso') === '3') vigilar(); return; }
      var a = ev.target.closest('button[data-alias]');
      if (a) { ponerNombre(a.getAttribute('data-alias'), a.getAttribute('data-nombre') || ''); return; }
      var q = ev.target.closest('button[data-quitar]');
      if (q) quitarPc(q.getAttribute('data-quitar'), q.getAttribute('data-nombre') || 'esta computadora');
    });
  }

  w.iasynPanelFirma = function (contenedor) {
    if (!contenedor) return;
    if (!contenedor.dataset.iasynFirma) {
      contenedor.dataset.iasynFirma = VERSION_PANEL;
      estilos();
      contenedor.innerHTML = html();
      enlazar(contenedor);
      cargarUltima().then(cargarLista);
    } else {
      cargarLista();
    }
    probarMotor(false);
  };
  w.iasynPanelFirma.__v = VERSION_PANEL;
  /* Solo para pruebas automáticas (no cambia nada). */
  w.iasynPanelFirma.__prueba = { miPc: function () { return miPc; }, comparar: comparar, nombreDeId: nombreDeId, hace: hace, corta: corta, ventanaCodigo: ventanaCodigo };
})(window, document);
