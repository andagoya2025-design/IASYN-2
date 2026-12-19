/* ============================================================
 * IASYN 2 · iasyn-capa.js · versión 2.3.0 (01/12/2026)
 * CAPA COMÚN NUEVA, AISLADA Y ANTIRREGRESIVA. Se carga en todas las páginas.
 * No cambia la lógica clínica ni los guardados: solo los rodea.
 *
 *  1) Sesión en TODO pedido al servidor (iasyn_token)      → lista 14
 *  2) Mensajes elegantes en lugar de la ventanita gris       → lista 7
 *  3) «Guardando… / Guardado», sin doble clic                → lista 11
 *  4) Bloqueo suave por inactividad (no cierra sesión)       → lista 15
 *  5) Datos de pacientes fuera del navegador permanente      → lista 16
 *  6) Marca blanca: logo, nombre y colores de cada clínica   → lista 2 y 4
 *  7) Colores automáticos desde el logo (configuracion)      → lista 3
 *  8) Casilla LOPDP al registrar paciente                    → lista 22
 *  9) Teléfono, cédula, duplicados y edad al escribir        → lista 26–29
 * 10) Aviso de choque de horario con «Guardar igual»         → lista 32
 * 11) 2.4.0: iasynSiNo / iasynTextoSN (preguntas elegantes con respaldo
 *     nativo) e iasynLeerEnLote (varias lecturas en 1 pedido, SCRIB 24)
 * 12) 2.5.0: lecturas que salen a la vez viajan juntas en 1 pedido
 * Para desactivar todo: quitar el <script src="iasyn-capa.js"> de la página.
 * ============================================================ */
(function (w, d) {
  'use strict';
  if (w.__iasynCapa) return;
  w.__iasynCapa = '2.3.0'; /* 2.13.0: + aviso de licencia (iasynLicencia, iasynPanelLicencia) */

  var PAGINA = (location.pathname.split('/').pop() || 'index.html').toLowerCase().replace(/^([^.]+)$/, '$1.html'); /* 2.9.3: también sin «.html» (Cloudflare) */
  var PUBLICA = /formulariocitas|resultados|login|instalacion/.test(PAGINA);
  var API = String((w.IASYN_CONFIG && w.IASYN_CONFIG.apiUrl) || '').trim();
  var CLAVE_MARCA = 'iasyn_marca_v1';            /* solo colores/logo/nombre: no hay datos de pacientes */

  function txt(v) { return String(v == null ? '' : v).trim(); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  w.iasynEsc = w.iasynEsc || esc;
  /* 2.5.0: hora sola guardada por Google como «1899-12-30 HH:mm:ss» o «1899-12-30THH:mm» → «HH:mm». */
  w.iasynHoraCorta = function (v) {
    var s = txt(v);
    var m = s.match(/^1899-12-3[01][T ](\d{2}):(\d{2})/);
    return m ? m[1] + ':' + m[2] : s;
  };   /* 2.4.0: escape común para textos de pacientes en pantalla */
  function token() {
    try {
      return txt(sessionStorage.getItem('iasyn_seguridad_token') || sessionStorage.getItem('aurosanax_seguridad_token') || '');
    } catch (_e) { return ''; }
  }
  function listo(fn) { if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', fn); else fn(); }

  /* ============ 2) MENSAJES ELEGANTES ============ */
  var alertNativo = w.alert ? w.alert.bind(w) : null;
  w.__iasynAlertNativo = alertNativo;
  var confirmNativo = w.confirm ? w.confirm.bind(w) : function () { return false; };
  var promptNativo = w.prompt ? w.prompt.bind(w) : function () { return null; };
  function asegurarCapaMensajes() {
    var c = d.getElementById('iasynMsgRaiz');
    if (c) return c;
    c = d.createElement('div');
    c.id = 'iasynMsgRaiz';
    (d.body || d.documentElement).appendChild(c);
    return c;
  }
  function tipoDe(msg) {
    var m = String(msg).toLowerCase();
    if (/error|no se pudo|falló|fallo|inválid|invalido|incorrect|bloquead|no tiene permiso|denegad/.test(m)) return 'error';
    if (/correctamente|guardad|listo|exitos|actualizad|creado|firmad/.test(m)) return 'ok';
    if (/atención|atencion|advert|revise|seleccione|debe|falta|complete|ingrese/.test(m)) return 'aviso';
    return 'info';
  }
  var ICONOS = { ok: 'bi-check-circle-fill', error: 'bi-x-octagon-fill', aviso: 'bi-exclamation-triangle-fill', info: 'bi-info-circle-fill', pregunta: 'bi-question-circle-fill' };
  function dialogo(opciones) {
    return new Promise(function (resolver) {
      var raiz = asegurarCapaMensajes();
      var tipo = opciones.tipo || 'info';
      var fondo = d.createElement('div');
      fondo.className = 'iasyn-msg-fondo';
      fondo.setAttribute('role', 'dialog');
      fondo.setAttribute('aria-modal', 'true');
      var campo = opciones.campo ? '<input class="iasyn-msg-campo" type="text" value="' + esc(opciones.valor || '') + '">' : '';
      var botones = (opciones.botones || [{ texto: 'Entendido', valor: true, principal: true }]).map(function (b, i) {
        return '<button type="button" data-i="' + i + '" class="iasyn-msg-btn' + (b.principal ? ' es-principal' : '') + '">' + esc(b.texto) + '</button>';
      }).join('');
      fondo.innerHTML =
        '<div class="iasyn-msg-caja tipo-' + tipo + '">' +
          '<div class="iasyn-msg-icono"><i class="bi ' + (ICONOS[tipo] || ICONOS.info) + '"></i></div>' +
          (opciones.titulo ? '<div class="iasyn-msg-titulo">' + esc(opciones.titulo) + '</div>' : '') +
          '<div class="iasyn-msg-texto">' + esc(opciones.texto).replace(/\n/g, '<br>') + '</div>' +
          campo +
          '<div class="iasyn-msg-botones">' + botones + '</div>' +
        '</div>';
      function cerrar(valor) {
        fondo.classList.add('saliendo');
        setTimeout(function () { try { fondo.remove(); } catch (_e) {} }, 160);
        d.removeEventListener('keydown', tecla, true);
        resolver(valor);
      }
      function tecla(e) {
        if (e.key === 'Escape') { e.stopPropagation(); cerrar(opciones.campo ? null : (opciones.valorEscape !== undefined ? opciones.valorEscape : false)); }
        if (e.key === 'Enter') {
          e.stopPropagation(); e.preventDefault();
          var inp = fondo.querySelector('.iasyn-msg-campo');
          var p = (opciones.botones || []).filter(function (b) { return b.principal; })[0];
          cerrar(opciones.campo ? (inp ? inp.value : '') : (p ? p.valor : true));
        }
      }
      fondo.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('.iasyn-msg-btn');
        if (!b) return;
        var def = (opciones.botones || [{ valor: true }])[Number(b.getAttribute('data-i'))] || {};
        var inp = fondo.querySelector('.iasyn-msg-campo');
        cerrar(opciones.campo ? (def.valor === false ? null : (inp ? inp.value : '')) : def.valor);
      });
      d.addEventListener('keydown', tecla, true);
      raiz.appendChild(fondo);
      setTimeout(function () {
        var foco = fondo.querySelector('.iasyn-msg-campo') || fondo.querySelector('.iasyn-msg-btn.es-principal');
        if (foco) foco.focus();
      }, 30);
    });
  }
  /* API pública para los módulos (asíncrona). */
  w.iasynAviso = function (texto, tipo, titulo) {
    return dialogo({ texto: texto, tipo: tipo || tipoDe(texto), titulo: titulo || '' });
  };
  w.iasynConfirmar = function (texto, opciones) {
    opciones = opciones || {};
    return dialogo({
      texto: texto, tipo: opciones.tipo || 'pregunta', titulo: opciones.titulo || '',
      botones: [{ texto: opciones.no || 'Cancelar', valor: false }, { texto: opciones.si || 'Aceptar', valor: true, principal: true }]
    });
  };
  w.iasynPedirTexto = function (texto, valor, opciones) {
    opciones = opciones || {};
    return dialogo({
      texto: texto, tipo: 'pregunta', campo: true, valor: valor || '', titulo: opciones.titulo || '',
      botones: [{ texto: 'Cancelar', valor: false }, { texto: opciones.si || 'Aceptar', valor: true, principal: true }]
    });
  };
  /* IASYN 2.4.0 · Reemplazo directo de confirm()/prompt() en los módulos:
     devuelven una promesa (usar con await). Si la capa de mensajes no puede
     mostrarse, se usa la ventanita del navegador: nunca se pierde la pregunta. */
  w.iasynSiNo = function (texto, opciones) {
    try { return w.iasynConfirmar(String(texto == null ? '' : texto), opciones).catch(function () { return confirmNativo(texto); }); }
    catch (_e) { return Promise.resolve(confirmNativo(texto)); }
  };
  w.iasynTextoSN = function (texto, valor, opciones) {
    try { return w.iasynPedirTexto(String(texto == null ? '' : texto), valor, opciones).catch(function () { return promptNativo(texto, valor); }); }
    catch (_e) { return Promise.resolve(promptNativo(texto, valor)); }
  };
  /* Pastilla corta (no interrumpe). */
  w.iasynNotificar = function (texto, tipo, ms) {
    var raiz = asegurarCapaMensajes();
    var p = d.createElement('div');
    p.className = 'iasyn-pastilla tipo-' + (tipo || tipoDe(texto));
    p.innerHTML = '<i class="bi ' + (ICONOS[tipo || tipoDe(texto)] || ICONOS.info) + '"></i><span>' + esc(texto) + '</span>';
    raiz.appendChild(p);
    setTimeout(function () { p.classList.add('saliendo'); setTimeout(function () { try { p.remove(); } catch (_e) {} }, 300); }, ms || 2600);
    return p;
  };
  /* window.alert → mensaje elegante (alert no devuelve valor: el cambio es seguro).
     confirm/prompt se conservan nativos porque los módulos esperan respuesta inmediata. */
  if (alertNativo) {
    w.alert = function (msg) {
      try {
        if (!d.body) { alertNativo(msg); return; }
        w.iasynAviso(String(msg == null ? '' : msg));
      } catch (_e) { alertNativo(msg); }
    };
  }

  /* ============ 5) DATOS DE PACIENTES FUERA DEL NAVEGADOR PERMANENTE ============ */
  var CLAVES_CLINICAS = {
    aurosanax_atenciones_local_v1: 1,
    aurosanax_recetas_emitidas_v1: 1,
    iasyn_ginecologia_local_v1: 1,
    iasyn_obstetricia_local_v1: 1,
    iasyn_anamnesis_por_atencion_v1: 1
  };
  try {
    var SP = Storage.prototype;
    var setN = SP.setItem, getN = SP.getItem, remN = SP.removeItem;
    /* 2.9.2 · MEMORIA PROPIA DE IASYN: en el mismo sitio (github.io) también vive
       AUROSANAX y usa los MISMOS nombres («aurosanax_…», «auro_…»). IASYN ahora los
       guarda y los lee con nombre propio («iasyn2__aurosanax_…»): no ve los datos de
       AUROSANAX ni le borra los suyos. La sesión (aurosanax_seguridad_…) queda igual.
       Freno: localStorage iasyn_claves_propias = 'no' → como antes. */
    var PROPIO = 'iasyn2__';
    var propioApagado = false;
    try { propioApagado = String(getN.call(w.localStorage, 'iasyn_claves_propias') || '').toLowerCase() === 'no'; } catch (_eP) {}
    /* 2.12.0 · SISTEMA DE PRUEBA (?prueba): TODA la memoria del navegador con nombre
       aparte («iasynprueba__…», también la sesión). Lo del visitante nunca se mezcla
       con el sistema de trabajo ni al revés. Sin ?prueba: exactamente igual que antes. */
    var PRUEBA_MEM = !!(w.IASYN_CONFIG && w.IASYN_CONFIG.modoPrueba);
    var PREF_PRUEBA = 'iasynprueba__';
    function nombrePropio(k) {
      var t = String(k);
      if (PRUEBA_MEM) return (t === 'iasyn_modo_sistema' || t.indexOf(PREF_PRUEBA) === 0) ? t : PREF_PRUEBA + t;
      if (propioApagado || t.indexOf(PROPIO) === 0) return t;
      return (/^(aurosanax|auro)_/.test(t) && !/^aurosanax_seguridad_/.test(t)) ? PROPIO + t : t;
    }
    w.iasynNombreMemoria = nombrePropio;
    function conNombre(args) { var a = Array.prototype.slice.call(args); if (a.length) a[0] = nombrePropio(a[0]); return a; }
    /* Copias antiguas en el navegador: se borran (la fuente real es la hoja del centro). */
    Object.keys(CLAVES_CLINICAS).forEach(function (k) { try { remN.call(w.localStorage, nombrePropio(k)); } catch (_e) {} });
    SP.setItem = function (k, v) {
      if (this === w.localStorage && CLAVES_CLINICAS[k]) return setN.call(w.sessionStorage, nombrePropio(k), v);
      return setN.apply(this, conNombre(arguments));
    };
    SP.getItem = function (k) {
      if (this === w.localStorage && CLAVES_CLINICAS[k]) return getN.call(w.sessionStorage, nombrePropio(k));
      return getN.apply(this, conNombre(arguments));
    };
    SP.removeItem = function (k) {
      if (this === w.localStorage && CLAVES_CLINICAS[k]) return remN.call(w.sessionStorage, nombrePropio(k));
      return remN.apply(this, conNombre(arguments));
    };
    w.iasynBorrarDatosLocales = function () {
      Object.keys(CLAVES_CLINICAS).forEach(function (k) { try { remN.call(w.sessionStorage, nombrePropio(k)); remN.call(w.localStorage, nombrePropio(k)); } catch (_e) {} });
      try { remN.call(w.localStorage, nombrePropio('aurosanax_apoyoIA_contexto')); } catch (_e2) {}
    };
    d.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('#auroBtnCerrarSesion,#auroBtnCerrarSesionMobile,#cfgCerrarSesion,#secCerrarSesion,.auro-logout-btn,.auro-session-logout,[data-cerrar-sesion]')) {
        w.iasynBorrarDatosLocales();
      }
    }, true);
  } catch (_eS) {}

  /* ============ 2.14.2 · SELLO «PRUEBA» (solo en «Pruébalo», ?prueba) ============
     Pastilla elegante abajo, en todas las pantallas: «Prueba · datos inventados» y el botón
     «✨ Quiero IASYN Médico» (lleva a la tienda). Se puede achicar con «–» y queda recordado
     en esa pestaña. Colores del ERP (blanco + color de la clínica). Sin ?prueba: no aparece. */
  try {
    if (w.IASYN_CONFIG && w.IASYN_CONFIG.modoPrueba && !/(?:^|\/)(login|instalacion)(?:\.html)?$/i.test(w.location.pathname || '')) {
      var pintarSello = function () {
        if (d.getElementById('iasynSelloPrueba') || !d.body) return;
        var css = d.createElement('style');
        css.textContent =
          '#iasynSelloPrueba{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147483000;' +
          'display:flex;align-items:center;gap:10px;max-width:calc(100vw - 24px);padding:7px 7px 7px 8px;border-radius:999px;' +
          'background:rgba(255,255,255,.92);-webkit-backdrop-filter:saturate(160%) blur(12px);backdrop-filter:saturate(160%) blur(12px);' +
          'border:1px solid rgba(var(--iasyn-c1-rgb,139,30,90),.18);box-shadow:0 14px 40px rgba(17,24,39,.16),0 2px 6px rgba(17,24,39,.06);' +
          'font-family:var(--iasyn-letra,Inter,system-ui,sans-serif);animation:iasynSelloEntra .45s cubic-bezier(.2,.8,.2,1)}' +
          '@keyframes iasynSelloEntra{from{opacity:0;transform:translate(-50%,12px)}to{opacity:1;transform:translate(-50%,0)}}' +
          '#iasynSelloPrueba .is-sello{flex:0 0 auto;padding:6px 12px;border-radius:999px;color:#fff;font:700 11.5px/1 var(--iasyn-letra,Inter,system-ui,sans-serif);letter-spacing:.08em;text-transform:uppercase;' +
          'background:var(--iasyn-degradado,linear-gradient(135deg,#8b1e5a,#c23b83));box-shadow:inset 0 0 0 1px rgba(255,255,255,.25)}' +
          '#iasynSelloPrueba .is-txt{min-width:0;font:500 12.5px/1.25 var(--iasyn-letra,Inter,system-ui,sans-serif);color:#475569;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
          '#iasynSelloPrueba .is-quiero{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:999px;text-decoration:none;' +
          'font:600 12.5px/1 var(--iasyn-letra,Inter,system-ui,sans-serif);color:var(--iasyn-c1,#8b1e5a);background:var(--iasyn-suave,#fdf2f8);border:1px solid rgba(var(--iasyn-c1-rgb,139,30,90),.22);transition:transform .18s ease,box-shadow .18s ease}' +
          '#iasynSelloPrueba .is-quiero:hover{transform:translateY(-1px);box-shadow:0 6px 16px rgba(var(--iasyn-c1-rgb,139,30,90),.18)}' +
          '#iasynSelloPrueba .is-min{flex:0 0 auto;width:30px;height:30px;border-radius:50%;border:0;background:transparent;color:#94a3b8;font:600 16px/1 system-ui;cursor:pointer}' +
          '#iasynSelloPrueba.chico .is-txt,#iasynSelloPrueba.chico .is-quiero{display:none}#iasynSelloPrueba.chico{left:auto;right:14px;transform:none;animation:none}' +
          '#iasynSelloPrueba .is-c{display:none}' +
          '@media (max-width:520px){#iasynSelloPrueba .is-txt{display:none}}' +
          '@media (max-width:400px){#iasynSelloPrueba{gap:6px}#iasynSelloPrueba .is-l{display:none}#iasynSelloPrueba .is-c{display:inline}}' +
          '@media print{#iasynSelloPrueba{display:none!important}}';
        d.head.appendChild(css);
        var s = d.createElement('div');
        s.id = 'iasynSelloPrueba'; s.setAttribute('role', 'note'); s.setAttribute('aria-label', 'Sistema de prueba');
        s.innerHTML = '<span class="is-sello">Prueba</span><span class="is-txt">Datos inventados · toque todo con confianza</span>' +
          '<a class="is-quiero" href="https://iasyndigital.fyi/iasyn-medico" target="_blank" rel="noopener">✨ <span class="is-l">Quiero IASYN Médico</span><span class="is-c">Lo quiero</span></a>' +
          '<button class="is-min" type="button" aria-label="Achicar o agrandar el sello" title="Achicar">–</button>';
        var chico = false;
        try { chico = w.sessionStorage.getItem('iasynprueba__sello_chico') === '1'; } catch (_e1) {}
        if (chico) s.classList.add('chico');
        s.querySelector('.is-min').addEventListener('click', function () {
          var c = s.classList.toggle('chico');
          this.textContent = c ? '+' : '–';
          try { w.sessionStorage.setItem('iasynprueba__sello_chico', c ? '1' : '0'); } catch (_e2) {}
        });
        if (chico) s.querySelector('.is-min').textContent = '+';
        d.body.appendChild(s);
      };
      if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', pintarSello); else pintarSello();
    }
  } catch (_eSello) {}

  /* ============ 1) 3) 8) 10) PEDIDOS AL SERVIDOR ============ */
  function esApi(url) {
    var u = String(url || '');
    return (API && u.indexOf(API) === 0) || /^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec/.test(u);
  }
  var enCurso = {};
  var fetchNativo = w.fetch ? w.fetch.bind(w) : null;

  /* ============ 12) 2.5.0 · LECTURAS QUE SALEN JUNTAS → 1 PEDIDO ============
     Al abrir una atención, los módulos piden decenas de lecturas casi a la vez.
     Las que salen dentro de la misma ventana corta (25 ms) se mandan juntas en
     UN pedido (iasynLoteLecturas, SCRIB 24). Cada módulo recibe EXACTAMENTE la
     misma respuesta que antes. Si el lote falla o falta una respuesta, esa
     lectura sale sola como siempre. Solo lecturas (listar/buscar/obtener),
     nunca firma, sesión ni guardados. Freno: localStorage iasyn_juntar_lecturas = 'no'. */
  var LOTE_LECTURA = /^(listar|buscar|obtener)[A-Za-z0-9_]*$/;
  var LOTE_NUNCA = /firma|firmad|token|sesion|usuario|clave|bootstrap|instal|respaldo|lote|logo/i;
  var LOTE_VENTANA_MS = 25, LOTE_MAX = 60;
  var loteCola = [], loteReloj = null, loteApagado = false;
  try { loteApagado = String(localStorage.getItem('iasyn_juntar_lecturas') || '').toLowerCase() === 'no'; } catch (_eL) {}
  function juntarLectura(url, opciones) {
    if (loteApagado || PUBLICA || !fetchNativo || !token()) return null;
    if (opciones && (opciones.body || (opciones.signal && opciones.signal.aborted))) return null;
    var q;
    try { q = new URL(url, location.href).searchParams; } catch (_e) { return null; }
    var accion = txt(q.get('accion'));
    if (!LOTE_LECTURA.test(accion) || LOTE_NUNCA.test(accion)) return null;
    var params = {};
    q.forEach(function (v, k) {
      if (k === 'accion' || k === 'iasyn_token' || k === 'token' || k === '_') return;
      if (k === 't' && /^\d{12,14}$/.test(v)) return;   /* marca de tiempo anticaché */
      params[k] = v;
    });
    return new Promise(function (resolver, rechazar) {
      var item = { url: url, opciones: opciones, accion: accion, params: params, resolver: resolver, rechazar: rechazar, listo: false };
      if (opciones && opciones.signal) {
        opciones.signal.addEventListener('abort', function () {
          if (item.listo) return; item.listo = true;
          rechazar(typeof DOMException === 'function' ? new DOMException('Lectura cancelada.', 'AbortError') : new Error('AbortError'));
        });
      }
      loteCola.push(item);
      if (loteCola.length >= LOTE_MAX) { clearTimeout(loteReloj); loteReloj = null; despacharLote(); }
      else if (!loteReloj) loteReloj = setTimeout(function () { loteReloj = null; despacharLote(); }, LOTE_VENTANA_MS);
    });
  }
  function lecturaSola(item) {
    if (item.listo) return;
    fetchNativo(item.url, item.opciones).then(function (r) { if (!item.listo) { item.listo = true; item.resolver(r); } },
      function (e) { if (!item.listo) { item.listo = true; item.rechazar(e); } });
  }
  async function despacharLote() {
    var grupo = loteCola.splice(0, loteCola.length).filter(function (x) { return !x.listo; });
    if (!grupo.length) return;
    if (grupo.length === 1 || loteApagado) { grupo.forEach(lecturaSola); return; }
    /* Lecturas repetidas (misma acción y mismos datos) viajan una sola vez. */
    var unicos = new Map();
    grupo.forEach(function (x) { var k = w.iasynClaveLote(x.accion, x.params); if (!unicos.has(k)) unicos.set(k, { accion: x.accion, params: x.params }); });
    var inicio = Date.now(), mapa = null;
    try { mapa = await w.iasynLeerEnLote(Array.from(unicos.values())); } catch (_e) { mapa = null; }
    if (!mapa) { loteApagado = true; grupo.forEach(lecturaSola); return; }   /* sin SCRIB 24: como antes */
    var juntas = 0;
    grupo.forEach(function (x) {
      if (x.listo) return;
      var k = w.iasynClaveLote(x.accion, x.params);
      if (!mapa.has(k)) { lecturaSola(x); return; }
      x.listo = true; juntas++;
      x.resolver(new Response(JSON.stringify(mapa.get(k)), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }));
    });
    try { console.info('[IASYN2 tiempos]', { lectura: 'lecturas juntas', pedidas: grupo.length, en_un_pedido: juntas, ms: Date.now() - inicio }); } catch (_e2) {}
  }
  var ACCIONES_GUARDAR = /^(guardar|editar|registrar|crear|actualizar|anular|finalizar|cerrar)/i;
  var ACCIONES_SILENCIO = /Firma|firmar|Voz|latido|heartbeat|despertar|Bitacora|bitacora|cerrarSesion|validarLogin/i;
  var pastillaGuardando = null, guardandoN = 0;
  function mostrarGuardando() {
    guardandoN++;
    if (pastillaGuardando || PUBLICA) return;
    var raiz = asegurarCapaMensajes();
    pastillaGuardando = d.createElement('div');
    pastillaGuardando.className = 'iasyn-pastilla tipo-info es-guardando';
    pastillaGuardando.innerHTML = '<span class="iasyn-giro"></span><span>Guardando…</span>';
    raiz.appendChild(pastillaGuardando);
  }
  function finGuardando(ok) {
    guardandoN = Math.max(0, guardandoN - 1);
    if (guardandoN > 0 || !pastillaGuardando) return;
    var p = pastillaGuardando; pastillaGuardando = null;
    p.classList.remove('es-guardando', 'tipo-info');
    p.classList.add(ok ? 'tipo-ok' : 'tipo-error');
    p.innerHTML = ok ? '<i class="bi bi-check-circle-fill"></i><span>Guardado</span>'
                     : '<i class="bi bi-wifi-off"></i><span>No se pudo guardar. Sus datos siguen en pantalla: intente otra vez.</span>';
    setTimeout(function () { p.classList.add('saliendo'); setTimeout(function () { try { p.remove(); } catch (_e) {} }, 300); }, ok ? 1400 : 4200);
  }
  function valorCasilla(id) { var el = d.getElementById(id); return el ? !!el.checked : null; }

  async function prepararPost(cuerpo) {
    var b = cuerpo;
    var accion = txt(b.accion);
    var data = b.data && typeof b.data === 'object' ? b.data : null;
    /* 1) sesión */
    var t = token();
    if (t && !b.iasyn_token) b.iasyn_token = t;
    /* 8) LOPDP: obligatoria solo al REGISTRAR un paciente nuevo desde las pantallas con casilla */
    if (accion === 'guardarPaciente' && data) {
      var c = valorCasilla('iasynLopdp_pModal');
      if (c === null) c = valorCasilla('iasynLopdp_secPac');
      if (c === false) {
        w.iasynAviso('Para registrar al paciente marque la casilla de autorización de datos personales (LOPDP).', 'aviso');
        throw new Error('Falta la autorización de datos personales (LOPDP).');
      }
      if (c === true) { data.consentimiento_datos = 'SI'; }
    }
    /* 10) choque de horario de citas (solo cuando la cita trae médico, fecha y hora) */
    if ((accion === 'guardarCita' || accion === 'editarCita') && data && data.id_medico && data.fecha_cita && data.hora_inicio && !data.sobrecupo && t) {
      try {
        var r = await fetchNativo(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ accion: 'iasynVerificarChoqueCita', iasyn_token: t, data: data }) });
        var j = await r.json();
        if (j && j.success && j.citas_en_choque && j.citas_en_choque.length) {
          var lista = j.citas_en_choque.map(function (c) { return '• ' + (c.hora_inicio || '') + ' ' + (c.nombre_paciente || ''); }).join('\n');
          var seguir = await w.iasynConfirmar('Ese horario ya tiene cita con este médico:\n' + lista + '\n\n¿Desea guardarla igual como sobrecupo?', { si: 'Guardar igual', no: 'Elegir otra hora', tipo: 'aviso', titulo: 'Horario ocupado' });
          if (!seguir) throw new Error('Horario ocupado: elija otra hora.');
          data.sobrecupo = 'SI';
        }
      } catch (e) { if (/Horario ocupado/.test(e.message)) throw e; }
    }
    return { cuerpo: b, accion: accion };
  }

  if (fetchNativo) {
    w.fetch = async function (recurso, opciones) {
      var url = typeof recurso === 'string' ? recurso : (recurso && recurso.url) || '';
      if (!esApi(url)) return fetchNativo(recurso, opciones);
      /* 2.33.0: si la barrita del botón ya muestra este guardado, no sale además la pastilla (un solo aviso). */
      var conBarrita = !!(opciones && opciones.__iasynBarrita233);
      opciones = Object.assign({}, opciones || {});
      delete opciones.__iasynBarrita233;
      var metodo = String(opciones.method || 'GET').toUpperCase();
      try {
        if (metodo === 'GET' && typeof recurso === 'string') {
          var t = token();
          if (t && !/[?&](iasyn_token|token)=/.test(recurso)) recurso += (recurso.indexOf('?') === -1 ? '?' : '&') + 'iasyn_token=' + encodeURIComponent(t);
          var juntada = juntarLectura(recurso, opciones);
          if (juntada) return juntada;
          return fetchNativo(recurso, opciones);
        }
        if (metodo === 'POST' && typeof opciones.body === 'string' && opciones.body.charAt(0) === '{') {
          var cuerpo = JSON.parse(opciones.body);
          var prep = await prepararPost(cuerpo);
          opciones.body = JSON.stringify(prep.cuerpo);
          var accion = prep.accion;
          var mostrar = ACCIONES_GUARDAR.test(accion) && !ACCIONES_SILENCIO.test(accion);
          /* 3) sin doble clic: el mismo pedido en curso se reutiliza */
          var clave = mostrar ? accion + '|' + opciones.body.length + '|' + opciones.body.slice(0, 400) + opciones.body.slice(-400) : '';
          if (clave && enCurso[clave]) return enCurso[clave].then(function (r) { return r.clone(); });
          var pastilla = mostrar && !conBarrita;
          if (pastilla) mostrarGuardando();
          var promesa = fetchNativo(recurso, opciones);
          if (clave) enCurso[clave] = promesa;
          promesa.then(function (r) {
            if (pastilla) finGuardando(r.ok || r.type === 'opaque');
          }, function () {
            if (pastilla) finGuardando(false);
          }).finally(function () { if (clave) setTimeout(function () { delete enCurso[clave]; }, 800); });
          return clave ? promesa.then(function (r) { return r.clone(); }) : promesa;
        }
      } catch (e) {
        if (/LOPDP|Horario ocupado/.test(e.message)) throw e;
        /* Cualquier problema de la capa: el pedido sale igual que antes. */
      }
      return fetchNativo(recurso, opciones);
    };
  }
  w.addEventListener('offline', function () { w.iasynNotificar('Sin conexión a internet. No cierre la página: sus datos siguen en pantalla.', 'error', 6000); });
  w.addEventListener('online', function () { w.iasynNotificar('Conexión recuperada.', 'ok'); });

  /* ============ 11) VARIAS LECTURAS EN 1 PEDIDO (SCRIB 24) ============
     Devuelve un Map «clave → respuesta» con EXACTAMENTE la misma respuesta que
     daría cada lectura por separado. Si el servidor aún no tiene SCRIB 24, o
     algo falla, devuelve null y el módulo lee como siempre (sin cambios). */
  w.iasynClaveLote = function (accion, params) {
    var p = params || {};
    return txt(accion) + '|' + Object.keys(p).filter(function (k) {
      return k !== '_' && k !== 'iasyn_token' && k !== 'token' && p[k] !== undefined && p[k] !== null && txt(p[k]) !== '';
    }).sort().map(function (k) { return k + '=' + txt(p[k]); }).join('&');
  };
  w.iasynLeerEnLote = async function (pedidos, extra) {
    if (!API || !token()) return null;
    try {
      var cuerpo = Object.assign({ pedidos: pedidos || [] }, extra || {});
      var control = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var reloj = control ? setTimeout(function () { control.abort(); }, 90000) : null;
      var r = await w.fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, cache: 'no-store', body: JSON.stringify({ accion: 'iasynLoteLecturas', data: cuerpo }), signal: control ? control.signal : undefined });
      if (reloj) clearTimeout(reloj);
      var j = await r.json();
      if (!j || j.success !== true || !Array.isArray(j.resultados)) return null;
      var mapa = new Map();
      j.resultados.forEach(function (x) { if (x && x.ok) mapa.set(w.iasynClaveLote(x.accion, x.params), x.data); });
      return mapa;
    } catch (_e) { return null; }
  };

  /* ============ 4) BLOQUEO SUAVE POR INACTIVIDAD ============ */
  function iniciarInactividad() {
    if (PUBLICA) return;
    var minutos = 15;
    try { var m = Number((w.auroConfiguracionCentro || {}).inactividad_minutos); if (m >= 2 && m <= 120) minutos = m; } catch (_e) {}
    var ultimo = Date.now(), velo = null;
    function actividad() { ultimo = Date.now(); }
    ['mousemove', 'keydown', 'pointerdown', 'touchstart', 'wheel', 'scroll'].forEach(function (ev) { d.addEventListener(ev, actividad, { passive: true, capture: true }); });
    function cubrir() {
      if (velo || !token()) return;
      velo = d.createElement('div');
      velo.id = 'iasynVeloInactividad';
      velo.innerHTML = '<div class="iasyn-velo-caja"><i class="bi bi-shield-lock-fill"></i><b>Pantalla protegida</b><span>Por privacidad se cubrió la pantalla. Lo escrito sigue aquí.</span><button type="button" class="iasyn-msg-btn es-principal">Continuar</button></div>';
      velo.addEventListener('click', function () { try { velo.remove(); } catch (_e) {} velo = null; ultimo = Date.now(); });
      d.body.appendChild(velo);
    }
    setInterval(function () { if (Date.now() - ultimo > minutos * 60000) cubrir(); }, 20000);
  }

  /* ============ 6) MARCA BLANCA ============ */
  function hexValido(h) { return /^#[0-9a-f]{6}$/i.test(txt(h)); }
  function hexARgb(h) { h = txt(h).replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function rgbAHex(r) { return '#' + r.map(function (x) { x = Math.max(0, Math.min(255, Math.round(x))); return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function luz(rgb) {
    var a = rgb.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  }
  function contraste(a, b) { var l1 = luz(a), l2 = luz(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }
  function mezclar(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  /* Oscurece hasta que el texto blanco se lea bien sobre el color (mínimo 4,5). */
  function legible(rgb) {
    var c = rgb.slice(), n = 0;
    while (contraste(c, [255, 255, 255]) < 4.5 && n < 20) { c = mezclar(c, [0, 0, 0], 0.08); n++; }
    return c;
  }
  function armarPaleta(c1, c2) {
    var p = legible(hexARgb(c1));
    var s = hexValido(c2) ? hexARgb(c2) : mezclar(p, [255, 255, 255], 0.35);
    return {
      color_principal: rgbAHex(p),
      color_secundario: rgbAHex(s),
      color_suave: rgbAHex(mezclar(p, [255, 255, 255], 0.92)),
      color_fondo: rgbAHex(mezclar(p, [255, 255, 255], 0.97)),
      color_texto: rgbAHex(mezclar(p, [0, 0, 0], 0.78))
    };
  }
  w.iasynArmarPaleta = armarPaleta;
  function aplicarMarca(m) {
    if (!m) return;
    var r = d.documentElement.style;
    var c1 = hexValido(m.color_principal) ? m.color_principal : '', c2 = hexValido(m.color_secundario) ? m.color_secundario : '';
    if (c1) {
      var pal = armarPaleta(c1, c2);
      ['suave', 'fondo', 'texto'].forEach(function (k) { if (hexValido(m['color_' + k])) pal['color_' + k] = m['color_' + k]; });
      var mapa = {
        '--iasyn-c1': pal.color_principal, '--iasyn-c2': pal.color_secundario, '--iasyn-suave': pal.color_suave,
        '--iasyn-fondo': pal.color_fondo, '--iasyn-texto': pal.color_texto,
        '--iasyn-c1-rgb': hexARgb(pal.color_principal).join(','),
        '--primary': pal.color_principal, '--primary-2': pal.color_secundario, '--primary2': pal.color_secundario,
        '--primary-3': pal.color_secundario, '--soft': pal.color_suave,
        '--au-primary': pal.color_principal, '--au-primary-dark': pal.color_texto, '--au-primary-soft': pal.color_suave, '--au-secondary': pal.color_secundario
      };
      Object.keys(mapa).forEach(function (k) { r.setProperty(k, mapa[k]); });
      d.documentElement.classList.add('iasyn-con-marca');
      var meta = d.querySelector('meta[name="theme-color"]');
      if (!meta) { meta = d.createElement('meta'); meta.name = 'theme-color'; d.head.appendChild(meta); }
      meta.content = pal.color_principal;
    }
    if (m.nombre_clinica) w.__iasynNombreMarca = m.nombre_clinica;
  }
  function leerMarcaGuardada() { try { return JSON.parse(localStorage.getItem(CLAVE_MARCA) || 'null'); } catch (_e) { return null; } }
  function guardarMarca(cfg) {
    var m = {
      nombre_clinica: txt(cfg.nombre_clinica), logo_url: txt(cfg.logo_url),
      color_principal: txt(cfg.color_principal), color_secundario: txt(cfg.color_secundario),
      color_suave: txt(cfg.color_suave), color_fondo: txt(cfg.color_fondo), color_texto: txt(cfg.color_texto)
    };
    try { localStorage.setItem(CLAVE_MARCA, JSON.stringify(m)); } catch (_e) {}
    return m;
  }
  w.iasynAplicarMarca = function (cfg) { aplicarMarca(guardarMarca(cfg || {})); reemplazarTextosVisibles(d.body); };
  aplicarMarca(leerMarcaGuardada());          /* sin parpadeo: lo último conocido */

  function nombreMarca() {
    var cfg = w.auroConfiguracionCentro || w.auroConfiguracionCentroSecretaria || {};
    var n = txt(cfg.nombre_clinica || (cfg.datos && cfg.datos.nombre_clinica) || w.__iasynNombreMarca || '');
    if (!n || /^aurosanax$/i.test(n)) n = 'IASYN ERP';
    return n;
  }
  /* 4) AUROSANAX visible → nombre de la clínica (los nombres internos del código no se tocan). */
  var RX_MARCA = /AUROSANAX/g;
  var RX_DEMO = /\b(modo\s+)?demo\b/gi;
  function reemplazarTextosVisibles(raiz) {
    if (!raiz) return;
    var n = nombreMarca();
    try {
      var walker = d.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
        acceptNode: function (nodo) {
          var p = nodo.parentNode;
          if (!p || /^(SCRIPT|STYLE|TEXTAREA|CODE|PRE)$/.test(p.nodeName) || (p.isContentEditable)) return NodeFilter.FILTER_REJECT;
          return /AUROSANAX/.test(nodo.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
        }
      });
      var lista = [];
      while (walker.nextNode()) lista.push(walker.currentNode);
      lista.forEach(function (t) { t.nodeValue = t.nodeValue.replace(RX_MARCA, n); });
      if (raiz.querySelectorAll) {
        raiz.querySelectorAll('[title*="AUROSANAX"],[placeholder*="AUROSANAX"],[aria-label*="AUROSANAX"]').forEach(function (el) {
          ['title', 'placeholder', 'aria-label'].forEach(function (a) { var v = el.getAttribute(a); if (v && RX_MARCA.test(v)) el.setAttribute(a, v.replace(RX_MARCA, n)); RX_MARCA.lastIndex = 0; });
        });
      }
      if (/AUROSANAX/.test(d.title)) d.title = d.title.replace(RX_MARCA, n);
    } catch (_e) {}
  }
  function pieTecnologia() {
    if (d.getElementById('iasynPieTecnologia') || PAGINA === 'resultados.html') return;
    var p = d.createElement('div');
    p.id = 'iasynPieTecnologia';
    /* 2.9.4: enlaces a las páginas legales y derechos (los enlaces sí se pueden tocar). */
    var en = 'style="pointer-events:auto;color:inherit;font-weight:700;text-decoration:none"';
    p.innerHTML = 'Con tecnología <b>IASYN ERP</b> · <a href="privacidad.html" ' + en + '>Privacidad</a> · <a href="terminos.html" ' + en + '>Términos</a> · © ' + new Date().getFullYear() + ' IASYN';
    d.body.appendChild(p);
  }
  function vigilarTextos() {
    reemplazarTextosVisibles(d.body);
    var pendiente = false;
    var obs = new MutationObserver(function (muts) {
      if (pendiente) return;
      var hay = muts.some(function (m) {
        if (m.type === 'characterData') return /AUROSANAX/.test(m.target.nodeValue || '');
        for (var i = 0; i < m.addedNodes.length; i++) { var a = m.addedNodes[i]; if ((a.textContent || '').indexOf('AUROSANAX') !== -1) return true; }
        return false;
      });
      if (!hay) return;
      pendiente = true;
      requestAnimationFrame(function () { pendiente = false; reemplazarTextosVisibles(d.body); });
    });
    obs.observe(d.body, { childList: true, subtree: true, characterData: true });
  }
  function esperarConfiguracion() {
    var intentos = 0;
    var t = setInterval(function () {
      intentos++;
      var cfg = w.auroConfiguracionCentro || w.auroConfiguracionCentroSecretaria;
      if (cfg && typeof cfg === 'object') {
        var datos = cfg.datos && typeof cfg.datos === 'object' ? cfg.datos : cfg;
        if (datos.color_principal || datos.nombre_clinica) { w.iasynAplicarMarca(datos); clearInterval(t); return; }
      }
      if (intentos > 40) clearInterval(t);
    }, 500);
  }

  /* ============ 7) COLORES AUTOMÁTICOS DESDE EL LOGO ============ */
  /* Devuelve los colores más representativos (ignora blanco, negro y grises). */
  w.iasynColoresDeImagen = function (fuente) {
    return new Promise(function (resolver, rechazar) {
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () {
        try {
          var lado = 80, cv = d.createElement('canvas');
          var esc_ = Math.min(1, lado / Math.max(img.naturalWidth || lado, img.naturalHeight || lado));
          cv.width = Math.max(1, Math.round((img.naturalWidth || lado) * esc_));
          cv.height = Math.max(1, Math.round((img.naturalHeight || lado) * esc_));
          var ctx = cv.getContext('2d');
          ctx.drawImage(img, 0, 0, cv.width, cv.height);
          var px = ctx.getImageData(0, 0, cv.width, cv.height).data, cubos = {};
          for (var i = 0; i < px.length; i += 4) {
            var r = px[i], g = px[i + 1], b = px[i + 2], a = px[i + 3];
            if (a < 200) continue;
            var max = Math.max(r, g, b), min = Math.min(r, g, b);
            if (max - min < 28 || max < 35 || min > 235) continue;          /* gris, negro o blanco */
            var k = (r >> 4) + ',' + (g >> 4) + ',' + (b >> 4);
            var c = cubos[k] || (cubos[k] = { n: 0, r: 0, g: 0, b: 0 });
            c.n++; c.r += r; c.g += g; c.b += b;
          }
          var lista = Object.keys(cubos).map(function (k) { var c = cubos[k]; return { n: c.n, rgb: [c.r / c.n, c.g / c.n, c.b / c.n] }; })
            .sort(function (a, b) { return b.n - a.n; });
          if (!lista.length) { resolver([]); return; }
          var elegidos = [lista[0].rgb];
          for (var j = 1; j < lista.length && elegidos.length < 3; j++) {
            var dist = elegidos.every(function (e) { return Math.abs(e[0] - lista[j].rgb[0]) + Math.abs(e[1] - lista[j].rgb[1]) + Math.abs(e[2] - lista[j].rgb[2]) > 90; });
            if (dist) elegidos.push(lista[j].rgb);
          }
          resolver(elegidos.map(rgbAHex));
        } catch (e) { rechazar(e); }
      };
      img.onerror = function () { rechazar(new Error('No se pudo leer la imagen del logo.')); };
      if (fuente instanceof Blob) {
        var lector = new FileReader();
        lector.onload = function () { img.src = lector.result; };
        lector.onerror = function () { rechazar(new Error('No se pudo leer el archivo.')); };
        lector.readAsDataURL(fuente);
      } else img.src = String(fuente || '');
    });
  };
  /* Panel «Usar estos colores / Ajustar a mano» (configuracion.html). */
  w.iasynPanelColores = function (contenedor, fuente, alGuardar) {
    if (!contenedor) return;
    contenedor.innerHTML = '<div class="iasyn-colores-panel"><span class="iasyn-giro"></span> Detectando colores del logo…</div>';
    /* 2.5.0: si no se pueden leer los colores, se avisa claro y se parte de los colores
       ACTUALES de la marca (no de una paleta morada que parecía venir del logo). */
    function paletaActual() {
      var cs = getComputedStyle(d.documentElement);
      var c1 = txt(cs.getPropertyValue('--iasyn-c1')), c2 = txt(cs.getPropertyValue('--iasyn-c2'));
      return armarPaleta(hexValido(c1) ? c1 : '#8b1e5a', hexValido(c2) ? c2 : '');
    }
    var aviso = '';
    w.iasynColoresDeImagen(fuente).then(function (cols) {
      if (!cols.length) {
        aviso = 'El logo no tiene colores claros para detectar (es blanco, negro o gris). Elija los colores a mano.';
        dibujar(paletaActual(), true);
        return;
      }
      dibujar(armarPaleta(cols[0], cols[1]), false);
    }).catch(function () {
      aviso = 'No se pudieron leer los colores de esta imagen. Suba el logo desde su computadora o elija los colores a mano (abajo están sus colores actuales).';
      dibujar(paletaActual(), true);
    });
    function dibujar(pal, soloMano) {
      var nombres = { color_principal: 'Principal', color_secundario: 'Secundario', color_suave: 'Suave', color_fondo: 'Fondo', color_texto: 'Texto' };
      var html = (aviso ? '<div class="iasyn-colores-panel iasyn-colores-aviso" role="status"><i class="bi bi-info-circle"></i> ' + esc(aviso) + '</div>' : '') +
        '<div class="iasyn-colores-panel"><div class="iasyn-colores-titulo"><i class="bi bi-palette2"></i> ' + (soloMano ? 'Elija los colores de su marca' : 'Colores detectados en su logo') + '</div><div class="iasyn-colores-fila">';
      Object.keys(nombres).forEach(function (k) {
        html += '<label class="iasyn-color-muestra"><input type="color" data-k="' + k + '" value="' + pal[k] + '" ' + (soloMano ? '' : 'disabled') + '><span>' + nombres[k] + '</span></label>';
      });
      html += '</div><div class="iasyn-colores-vista" style="background:linear-gradient(135deg,' + pal.color_principal + ',' + pal.color_secundario + ')">Así se verán sus botones y encabezados</div>' +
        '<div class="iasyn-colores-botones"><button type="button" class="iasyn-msg-btn es-principal" data-accion="usar">Usar estos colores</button>' +
        '<button type="button" class="iasyn-msg-btn" data-accion="mano">Ajustar a mano</button></div></div>';
      contenedor.innerHTML = html;
      contenedor.querySelector('[data-accion="mano"]').onclick = function () {
        contenedor.querySelectorAll('input[type=color]').forEach(function (i) { i.disabled = false; });
      };
      contenedor.querySelectorAll('input[type=color]').forEach(function (i) {
        i.oninput = function () {
          var v = {}; contenedor.querySelectorAll('input[type=color]').forEach(function (x) { v[x.getAttribute('data-k')] = x.value; });
          var p2 = armarPaleta(v.color_principal, v.color_secundario);
          var vista = contenedor.querySelector('.iasyn-colores-vista');
          if (vista) vista.style.background = 'linear-gradient(135deg,' + p2.color_principal + ',' + v.color_secundario + ')';
        };
      });
      contenedor.querySelector('[data-accion="usar"]').onclick = function () {
        var v = { paleta_origen: soloMano ? 'manual' : 'logo' };
        contenedor.querySelectorAll('input[type=color]').forEach(function (x) { v[x.getAttribute('data-k')] = x.value; });
        var fin = armarPaleta(v.color_principal, v.color_secundario);
        ['color_suave', 'color_fondo', 'color_texto'].forEach(function (k) { fin[k] = v[k] || fin[k]; });
        fin.paleta_origen = v.paleta_origen;
        aplicarMarca(fin);
        if (typeof alGuardar === 'function') alGuardar(fin);
      };
    }
  };

  /* ============ 9) PACIENTES: TELÉFONO, CÉDULA, DUPLICADOS, EDAD ============ */
  function normalizarTelefono(v) {
    var t = txt(v); if (!t) return '';
    var dg = t.replace(/\D/g, '');
    if (/^\+/.test(t)) return /^593\d{9}$/.test(dg) ? '0' + dg.slice(3) : '+' + dg;
    if (/^593\d{9}$/.test(dg)) return '0' + dg.slice(3);
    if (/^9\d{8}$/.test(dg)) return '0' + dg;
    if (/^0\d{8,9}$/.test(dg)) return dg;
    return t;
  }
  function telefonoOk(t) { return !t || /^09\d{8}$/.test(t) || /^0[2-7]\d{7}$/.test(t) || /^\+\d{8,15}$/.test(t); }
  function cedulaOk(c) {
    if (!/^\d{10}$/.test(c)) return false;
    var p = Number(c.slice(0, 2)); if (!((p >= 1 && p <= 24) || p === 30) || Number(c[2]) >= 6) return false;
    var s = 0; for (var i = 0; i < 9; i++) { var n = Number(c[i]) * (i % 2 ? 1 : 2); s += n > 9 ? n - 9 : n; }
    return (10 - s % 10) % 10 === Number(c[9]);
  }
  function documentoAviso(v) {
    var t = txt(v).replace(/\s+/g, ''); if (!t) return '';
    if (/^\d{10}$/.test(t)) return cedulaOk(t) ? '' : 'La cédula no parece válida. Revise los números.';
    if (/^\d{13}$/.test(t)) return (t.slice(10) !== '000' && (Number(t[2]) >= 6 || cedulaOk(t.slice(0, 10)))) ? '' : 'El RUC no parece válido.';
    if (/^\d+$/.test(t)) return 'Una cédula tiene 10 números y un RUC 13.';
    return /^[A-Za-z0-9]{5,20}$/.test(t) ? '' : 'Revise el número de documento.';
  }
  w.iasynValidarDocumento = documentoAviso;
  w.iasynNormalizarTelefono = normalizarTelefono;
  function pista(el, texto, tipo) {
    var id = el.id + '__pista', p = d.getElementById(id);
    if (!texto) { if (p) p.remove(); el.classList.remove('iasyn-campo-aviso'); return; }
    if (!p) { p = d.createElement('div'); p.id = id; p.className = 'iasyn-pista'; el.insertAdjacentElement('afterend', p); }
    p.className = 'iasyn-pista tipo-' + (tipo || 'aviso');
    p.textContent = texto;
    el.classList.toggle('iasyn-campo-aviso', tipo !== 'ok');
  }
  function listaPacientes() {
    try { if (Array.isArray(w.patients)) return w.patients; } catch (_e) {}
    try { if (typeof patients !== 'undefined' && Array.isArray(patients)) return patients; } catch (_e2) {}  // eslint-disable-line no-undef
    try { if (Array.isArray(w.secPacientes)) return w.secPacientes; } catch (_e3) {}
    return [];
  }
  function sinTildes(s) { return txt(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' '); }
  /* 2.30.3: «editingPatientId» es un let de index.html (no cuelga de window): se lee directo.
     Sin esto, al editar un paciente el aviso lo comparaba consigo mismo («posible paciente repetido»). */
  function idPacienteEnEdicion() {
    try { if (typeof editingPatientId !== 'undefined' && editingPatientId) return txt(editingPatientId); } catch (_e) {}  // eslint-disable-line no-undef
    return txt(w.editingPatientId || '');
  }
  function buscarDuplicado(ids) {
    var doc = txt((d.getElementById(ids.doc) || {}).value).replace(/\D/g, '');
    var tel = normalizarTelefono((d.getElementById(ids.tel) || {}).value);
    var nom = sinTildes(((d.getElementById(ids.nom) || {}).value || '') + ' ' + ((d.getElementById(ids.ape) || {}).value || ''));
    var editando = txt((d.getElementById(ids.id) || {}).value) || idPacienteEnEdicion();
    var ya = listaPacientes().filter(function (p) {
      var pid = txt(p.id_paciente || p.id);
      if (editando && pid === editando) return false;
      var pdoc = txt(p.numero_documento || p.cedula).replace(/\D/g, '');
      var ptel = normalizarTelefono(p.telefono || p.whatsapp);
      var pnom = sinTildes((p.nombres || '') + ' ' + (p.apellidos || '') || p.nombre);
      return (doc && pdoc && doc === pdoc) || (tel && ptel && tel === ptel && tel.length >= 9) || (nom.length > 8 && pnom === nom);
    });
    var caja = d.getElementById(ids.doc);
    if (!caja) return;
    if (ya.length) {
      var p = ya[0];
      pista(caja, 'Posible paciente repetido: ' + txt((p.nombres || '') + ' ' + (p.apellidos || '') || p.nombre) + (p.numero_documento ? ' · ' + p.numero_documento : '') + '. Revise antes de guardar (solo es un aviso).', 'aviso');
    } else {
      var msg = documentoAviso(caja.value);
      pista(caja, msg, 'aviso');
    }
  }
  function edadDesde(v) {
    var m = txt(v).match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return '';
    var n = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])), h = new Date();
    var e = h.getFullYear() - n.getFullYear();
    if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) e--;
    return e >= 0 && e < 130 ? e : '';
  }
  function engancharPaciente(ids, casillaId, antesDe) {
    var doc = d.getElementById(ids.doc);
    if (!doc || doc.__iasynCapa) return;
    doc.__iasynCapa = true;
    [ids.tel, ids.telEm].forEach(function (id) {
      var el = d.getElementById(id); if (!el) return;
      el.setAttribute('inputmode', 'tel');
      el.addEventListener('blur', function () {
        var n = normalizarTelefono(el.value);
        if (n !== el.value) el.value = n;
        pista(el, telefonoOk(n) ? '' : 'Use 09XXXXXXXX (celular) o +código del país.', 'aviso');
      });
    });
    [ids.doc, ids.tel, ids.nom, ids.ape].forEach(function (id) {
      var el = d.getElementById(id); if (el) el.addEventListener('blur', function () { buscarDuplicado(ids); });
    });
    var nac = d.getElementById(ids.nac);
    if (nac) {
      var mostrarEdad = function () {
        var e = edadDesde(nac.value);
        pista(nac, e === '' ? '' : 'Edad: ' + e + (e === 1 ? ' año' : ' años'), 'ok');
      };
      nac.addEventListener('change', mostrarEdad);
      nac.addEventListener('input', mostrarEdad);
    }
    /* Casilla LOPDP */
    var ancla = d.getElementById(antesDe);
    if (ancla && !d.getElementById(casillaId)) {
      var envoltura = ancla.closest('.col-12,.col-md-12,.col-md-6,.col-md-4,.col-md-8') || ancla.parentNode;
      var cont = d.createElement('div');
      cont.className = 'col-12';
      cont.innerHTML = '<label class="iasyn-lopdp"><input type="checkbox" id="' + casillaId + '"> <span>El paciente autoriza el uso de sus datos personales y de salud para su atención médica, según la Ley Orgánica de Protección de Datos Personales (LOPDP). <small>Obligatorio al registrar un paciente nuevo.</small></span></label>';
      envoltura.parentNode.insertBefore(cont, envoltura.nextSibling);
    }
  }
  w.iasynEdadDesde = edadDesde;

  /* ============ INSTALADOR PROTEGIDO DESPUÉS DE INSTALAR (lista 20) ============ */
  function protegerInstalador() {
    if (PAGINA !== 'instalacion.html' || !fetchNativo || !API || token()) return;
    fetchNativo(API + '?accion=iasynInstaladorEstado&t=' + Date.now()).then(function (r) { return r.json(); }).then(function (e) {
      if (!e || e.completo !== true) return;
      var c = d.createElement('div');
      c.id = 'iasynVeloInactividad';
      c.style.cursor = 'default';
      c.innerHTML = '<div class="iasyn-velo-caja"><i class="bi bi-shield-check"></i><b>Instalación completa</b><span>Este sistema ya está instalado. Por seguridad, esta pantalla solo la ve el administrador con su sesión abierta.</span><a class="iasyn-msg-btn es-principal" href="login.html" style="text-decoration:none">Ingresar</a></div>';
      d.body.appendChild(c);
    }).catch(function () {});
  }

  /* ============ 2.13.0 · LICENCIA: aviso premium con los colores de la clínica ============
     El ERP pregunta a SU script (accion iasynLicenciaEstado); el script pregunta a la tienda IASYN.
     Sin código de licencia, o con un script que todavía no lo sabe responder: NO se muestra nada
     y todo sigue igual. Solo AVISA: nunca bloquea desde la pantalla. Verde = sin aviso. */
  var LIC_CACHE = 'iasyn_licencia_estado_v1';
  var LIC_CERRADO = 'iasyn_licencia_aviso_cerrado_v1';
  var LIC_PUNTO = { verde: '#16a34a', amarillo: '#d97706', naranja: '#ea580c', rojo: '#dc2626' };
  var LIC_BORDE = { verde: '#bbf7d0', amarillo: '#f6d48a', naranja: '#f8c29c', rojo: '#f5b5b5' };
  var LIC_CODIGO = /^IAS-\d{6}-[A-Z0-9]{5}$/;
  function licRol() {
    var leer = function (k) { try { return JSON.parse(sessionStorage.getItem(k) || '{}') || {}; } catch (_e) { return {}; } };
    var s = leer('iasyn_seguridad_sesion'), u = leer('iasyn_seguridad_usuario');
    return txt((s.usuario && s.usuario.rol) || s.rol || u.rol || '');
  }
  function licValida(r) { return !!(r && !r.sin_soporte && LIC_PUNTO[txt(r.color)]); }
  function licFecha(v) {
    var s = txt(v), m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[3] + '/' + m[2] + '/' + m[1] : (s || '—');
  }
  function licTexto(r) {
    if (txt(r.mensaje)) return txt(r.mensaje);
    var n = Math.max(0, parseInt(r.dias, 10) || 0);
    switch (txt(r.color)) {
      case 'verde': return 'Licencia vigente' + (/^\d{4}-/.test(txt(r.vence)) ? ' hasta el ' + licFecha(r.vence) : '');
      case 'amarillo': return 'Su licencia vence en ' + n + (n === 1 ? ' día' : ' días');
      case 'naranja': return 'Licencia vencida · le ' + (n === 1 ? 'queda 1 día' : 'quedan ' + n + ' días') + ' de gracia';
      default: return 'Modo consulta: puede ver y descargar. Renueve para seguir registrando.';
    }
  }
  function licEnlace(r) {
    var w2 = txt(r && r.whatsapp);
    if (/^https?:\/\//i.test(w2)) return w2;
    var num = w2.replace(/\D/g, '');
    if (!num) return '';
    var msj = 'Hola, quiero renovar mi licencia de IASYN Médico' + (txt(r.codigo) ? ' (' + txt(r.codigo) + ')' : '') + '.';
    return 'https://wa.me/' + num + '?text=' + encodeURIComponent(msj);
  }
  function licEstilos() {
    if (d.getElementById('iasynLicEstilos')) return;
    var s = d.createElement('style');
    s.id = 'iasynLicEstilos';
    s.textContent =
      '.iasyn-lic{display:flex;align-items:center;gap:12px;margin:0 0 16px;padding:12px 16px;background:#fff;border:1px solid #e5e7eb;border-radius:18px;' +
      'box-shadow:0 1px 2px rgba(15,23,42,.04),0 8px 24px rgba(var(--iasyn-c1-rgb,139,30,90),.08);font-family:var(--iasyn-letra,Inter,system-ui,sans-serif);color:#1f2937;animation:iasynLicEntra .35s ease both}' +
      '.iasyn-lic-punto{flex:0 0 10px;width:10px;height:10px;border-radius:50%;box-shadow:0 0 0 4px rgba(0,0,0,.04)}' +
      '.iasyn-lic-texto{flex:1 1 auto;min-width:0;font-size:14.5px;line-height:1.45;font-weight:500;letter-spacing:-.005em}' +
      '.iasyn-lic-texto small{display:block;font-weight:400;font-size:12.5px;color:#6b7280}' +
      '.iasyn-lic-btn{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;border:0;border-radius:999px;padding:8px 16px;font:600 13px/1 var(--iasyn-letra,Inter,system-ui,sans-serif);color:#fff;text-decoration:none;cursor:pointer;' +
      'background:var(--iasyn-degradado,linear-gradient(135deg,#8b1e5a,#c23b83));box-shadow:0 6px 16px rgba(var(--iasyn-c1-rgb,139,30,90),.22);transition:filter .18s ease,transform .18s ease}' +
      '.iasyn-lic-btn:hover{filter:brightness(1.06);transform:translateY(-1px);color:#fff}' +
      '.iasyn-lic-btn.es-suave{background:#fff;color:var(--iasyn-c1,#8b1e5a);border:1px solid rgba(var(--iasyn-c1-rgb,139,30,90),.25);box-shadow:none}' +
      '.iasyn-lic-cerrar{flex:0 0 auto;border:0;background:none;color:#9ca3af;font-size:20px;line-height:1;width:32px;height:32px;border-radius:50%;cursor:pointer}' +
      '.iasyn-lic-cerrar:hover{background:#f3f4f6;color:#4b5563}' +
      '.iasyn-lic-panel{background:#fff;border:1px solid #e5e7eb;border-radius:18px;padding:22px;box-shadow:0 1px 2px rgba(15,23,42,.04),0 8px 24px rgba(var(--iasyn-c1-rgb,139,30,90),.08);font-family:var(--iasyn-letra,Inter,system-ui,sans-serif);color:#1f2937}' +
      '.iasyn-lic-panel h5{font-size:19px !important;font-family:var(--iasyn-letra-titulo,"Space Grotesk",Inter,sans-serif);font-weight:600;letter-spacing:-.01em;color:var(--iasyn-c1,#8b1e5a);margin:0 0 14px}' +
      '.iasyn-lic-datos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:14px 0}' +
      '.iasyn-lic-dato{background:var(--iasyn-suave,#fdf2f8);border-radius:14px;padding:10px 14px}' +
      '.iasyn-lic-dato span{display:block;font-size:11.5px;color:#6b7280;text-transform:uppercase;letter-spacing:.06em}' +
      '.iasyn-lic-dato b{display:block;font-weight:600;font-size:15px;margin-top:2px;word-break:break-all}' +
      '.iasyn-lic-fila{display:flex;gap:10px;flex-wrap:wrap;align-items:center}' +
      '.iasyn-lic-campo{flex:1 1 220px;min-height:44px;border:1px solid #e5e7eb;border-radius:12px;padding:10px 14px;font:500 15px/1.2 var(--iasyn-letra,Inter,system-ui,sans-serif);letter-spacing:.04em;text-transform:uppercase}' +
      '.iasyn-lic-campo:focus{outline:none;border-color:var(--iasyn-c1,#8b1e5a);box-shadow:0 0 0 4px rgba(var(--iasyn-c1-rgb,139,30,90),.12)}' +
      '.iasyn-lic-nota{font-size:13px;color:#6b7280;margin-top:10px;line-height:1.5}' +
      '.iasyn-lic-nota.bien{color:#15803d}.iasyn-lic-nota.mal{color:#b45309}' +
      '.iasyn-mod-tit{font-size:11.5px;color:#6b7280;text-transform:uppercase;letter-spacing:.06em;margin:18px 0 10px}' +
      '.iasyn-mod-lista{display:grid;gap:10px;margin:0 0 14px}' +
      '.iasyn-mod{display:flex;align-items:center;gap:14px;padding:14px 16px;background:#fff;border:1px solid #e5e7eb;border-radius:18px;box-shadow:0 1px 2px rgba(15,23,42,.04)}' +
      '.iasyn-mod.on{border-color:rgba(var(--iasyn-c1-rgb,139,30,90),.22);background:linear-gradient(135deg,#fff 55%,var(--iasyn-suave,#fdf2f8))}' +
      '.iasyn-mod-ico{flex:0 0 44px;width:44px;height:44px;border-radius:14px;display:grid;place-items:center;font-size:20px;color:#fff;background:var(--iasyn-degradado,linear-gradient(135deg,#8b1e5a,#c23b83));box-shadow:0 7px 16px rgba(var(--iasyn-c1-rgb,139,30,90),.22)}' +
      '.iasyn-mod.off .iasyn-mod-ico{background:#eef0f3;color:#9ca3af;box-shadow:none}' +
      '.iasyn-mod-txt{flex:1 1 auto;min-width:0}' +
      '.iasyn-mod-txt b{display:block;font-size:15px;font-weight:600;color:#1f2937;line-height:1.3;letter-spacing:-.005em}' +
      '.iasyn-mod-txt small{display:block;font-size:13px;color:#64748b;line-height:1.45;margin-top:3px}' +
      '.iasyn-mod.off .iasyn-mod-txt b{color:#6b7280}' +
      '.iasyn-mod-pill{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:38px;border-radius:999px;padding:0 16px;font:600 13px/1 var(--iasyn-letra,Inter,system-ui,sans-serif);text-decoration:none;white-space:nowrap}' +
      '.iasyn-mod-pill.si{background:#ecfdf3;color:#15803d;border:1px solid #bbf7d0}' +
      '.iasyn-mod-pill.no{background:#fff;color:var(--iasyn-c1,#8b1e5a);border:1px solid rgba(var(--iasyn-c1-rgb,139,30,90),.28)}' +
      'a.iasyn-mod-pill.no:hover{background:var(--iasyn-suave,#fdf2f8);color:var(--iasyn-c1,#8b1e5a)}' +
      '@media (max-width:640px){.iasyn-mod{flex-wrap:wrap;padding:14px}.iasyn-mod-txt{flex-basis:calc(100% - 60px)}.iasyn-mod-pill{margin-left:58px}}' +
      '@keyframes iasynLicEntra{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}' +
      '@media (prefers-reduced-motion:reduce){.iasyn-lic{animation:none}}' +
      '@media (max-width:640px){.iasyn-lic{flex-wrap:wrap;padding:12px 14px}.iasyn-lic-texto{flex-basis:calc(100% - 64px)}.iasyn-lic-btn{margin-left:22px}.iasyn-lic-datos{grid-template-columns:1fr}}';
    (d.head || d.documentElement).appendChild(s);
  }
  /* ============ 2.39.0 · MÓDULOS POR LICENCIA ============
     La licencia (SCRIB 31) trae «modulos» y «modulos_control». Se guarda la ÚLTIMA licencia conocida en este navegador:
     sin internet o con error se queda lo último que se supo. control = false (licencia sin módulos anotados) = todo como antes.
     Solo se pregunta la licencia: nunca se envía nada de pacientes. FRENO: localStorage iasyn_sin_control_modulos = 1. */
  var LIC_MODULOS = 'iasyn_licencia_modulos_v1';
  var LIC_NOMBRES_MOD = { base: 'Ginecología y Obstetricia (paquete base)', pediatria: 'Pediatría', mastologia: 'Mastología', estetica: 'Estética' };
  function licModulosLista(v) {
    var a = Array.isArray(v) ? v : String(v == null ? '' : v).split(/[;,\s]+/), o = [];
    a.forEach(function (x) { x = txt(x).toLowerCase(); if (x && o.indexOf(x) < 0) o.push(x); });
    return o;
  }
  function licControl(r) { return !!r && (r.modulos_control === true || String(r.modulos_control).toLowerCase() === 'true'); }
  function licModulos() {
    var vacio = { control: false, modulos: [] };
    try {
      if (localStorage.getItem('iasyn_sin_control_modulos') === '1') return vacio;
      var o = JSON.parse(localStorage.getItem(LIC_MODULOS) || 'null');
      if (!o || typeof o !== 'object' || o.control !== true) return vacio;
      return { control: true, modulos: licModulosLista(o.modulos) };
    } catch (_e) { return vacio; }
  }
  function licGuardarModulos(r) {
    try {
      if (!licValida(r)) return;
      var c = licControl(r), nuevo = { control: c, modulos: c ? licModulosLista(r.modulos) : [] };
      var antes = localStorage.getItem(LIC_MODULOS), ahora = JSON.stringify(nuevo);
      if (antes === ahora) return;
      localStorage.setItem(LIC_MODULOS, ahora);
      if (w.AuroModulos && typeof w.AuroModulos.aplicar === 'function') w.AuroModulos.aplicar();
      w.dispatchEvent(new CustomEvent('iasyn:licencia-modulos'));
    } catch (_e) {}
  }
  function licEnlaceModulo(r, nombre) {
    var w2 = txt(r && r.whatsapp), num = w2.replace(/\D/g, '');
    if (/^https?:\/\//i.test(w2)) return w2;
    if (!num) return '';
    return 'https://wa.me/' + num + '?text=' + encodeURIComponent('Hola, quiero agregar el módulo ' + nombre + ' a mi licencia de IASYN Médico' + (txt(r.codigo) ? ' (' + txt(r.codigo) + ')' : '') + '.');
  }
  var LIC_DATOS_MOD = {
    base: { ico: 'bi-heart-pulse', desc: 'Consulta, historia clínica, recetas, certificados y consentimientos.' },
    pediatria: { ico: 'bi-balloon-heart', desc: 'Crecimiento, desarrollo, vacunas y recetas de menores.' },
    mastologia: { ico: 'bi-gender-female', desc: 'Mapa de mamas, BI-RADS, biopsia y tamizaje.' },
    estetica: { ico: 'bi-stars', desc: 'Evaluación estética funcional por atención.' }
  };
  function licModulosHTML(r) {
    if (!licValida(r) || !licControl(r)) return '';
    var inc = licModulosLista(r.modulos);
    if (inc.indexOf('base') < 0) inc.unshift('base');
    return '<div class="iasyn-mod-tit">Módulos de su licencia</div><div class="iasyn-mod-lista">' +
      Object.keys(LIC_NOMBRES_MOD).map(function (id) {
        var n = LIC_NOMBRES_MOD[id], dd = LIC_DATOS_MOD[id], on = inc.indexOf(id) >= 0, e = on ? '' : licEnlaceModulo(r, n);
        return '<div class="iasyn-mod ' + (on ? 'on' : 'off') + '"><span class="iasyn-mod-ico"><i class="bi ' + dd.ico + '"></i></span>' +
          '<div class="iasyn-mod-txt"><b>' + esc(n) + '</b><small>' + esc(dd.desc) + '</small></div>' +
          (on ? '<span class="iasyn-mod-pill si"><i class="bi bi-check-circle-fill"></i> Incluido</span>'
              : (e ? '<a class="iasyn-mod-pill no" href="' + esc(e) + '" target="_blank" rel="noopener"><i class="bi bi-whatsapp"></i> Pedir módulo</a>'
                   : '<span class="iasyn-mod-pill no">No incluido</span>')) + '</div>';
      }).join('') + '</div>';
  }
  function licHoy() { var f = new Date(); return f.getFullYear() + '-' + (f.getMonth() + 1) + '-' + f.getDate(); }
  function licPintar(r) {
    var viejo = d.getElementById('iasynLicFranja');
    if (viejo) viejo.remove();
    if (!licValida(r) || r.color === 'verde') return null;
    if (r.color === 'amarillo') { try { if (localStorage.getItem(LIC_CERRADO) === licHoy()) return null; } catch (_e) {} }
    licEstilos();
    var c = d.createElement('div');
    c.id = 'iasynLicFranja';
    c.className = 'iasyn-lic';
    c.setAttribute('role', r.color === 'rojo' ? 'alert' : 'status');
    c.style.borderColor = LIC_BORDE[r.color];
    var enlace = licEnlace(r);
    c.innerHTML = '<span class="iasyn-lic-punto" style="background:' + LIC_PUNTO[r.color] + '"></span>' +
      '<div class="iasyn-lic-texto">' + esc(licTexto(r)) + '</div>' +
      (enlace ? '<a class="iasyn-lic-btn" href="' + esc(enlace) + '" target="_blank" rel="noopener">Renovar</a>' : '') +
      (r.color === 'amarillo' ? '<button type="button" class="iasyn-lic-cerrar" aria-label="Ocultar por hoy">×</button>' : '');
    var x = c.querySelector('.iasyn-lic-cerrar');
    if (x) x.onclick = function () { try { localStorage.setItem(LIC_CERRADO, licHoy()); } catch (_e) {} c.remove(); };
    var dentro = d.querySelector('.main') || d.querySelector('main') || d.body;
    dentro.insertBefore(c, dentro.firstChild);
    return c;
  }
  async function licConsultar(forzar) {
    if (!API || !token()) return null;
    var guardada = null;
    try { guardada = JSON.parse(sessionStorage.getItem(LIC_CACHE) || 'null'); } catch (_e) {}
    if (!forzar && guardada && (Date.now() - guardada.t) < 6 * 3600 * 1000) { licGuardarModulos(guardada.r); return guardada.r; }
    var pedir = fetchNativo || w.fetch;
    var res = await pedir(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, cache: 'no-store',
      body: JSON.stringify({ accion: 'iasynLicenciaEstado', iasyn_token: token(), data: { forzar: !!forzar } }) });
    var j = await res.json();
    var r = (j && j.success === false) ? { sin_soporte: true } : ((j && j.licencia) || j);
    try { sessionStorage.setItem(LIC_CACHE, JSON.stringify({ t: Date.now(), r: r })); } catch (_e2) {}
    licGuardarModulos(r);
    return r;
  }
  w.iasynLicencia = { consultar: licConsultar, pintar: licPintar, texto: licTexto, modulos: licModulos };
  w.iasynPanelLicencia = function (contenedor) {
    if (!contenedor) return;
    licEstilos();
    if (!/ADMIN/i.test(licRol())) {
      contenedor.innerHTML = '<div class="iasyn-lic-panel"><h5>Licencia</h5><div class="iasyn-lic-nota">La licencia la maneja el administrador del centro.</div></div>';
      return;
    }
    contenedor.innerHTML = '<div class="iasyn-lic-panel"><h5><i class="bi bi-patch-check me-1"></i> Licencia de IASYN Médico</h5>' +
      '<div id="ilEstado" class="iasyn-lic" style="margin:0;box-shadow:none"><span class="iasyn-lic-punto" style="background:#d1d5db"></span><div class="iasyn-lic-texto">Consultando su licencia…</div></div>' +
      '<div id="ilDatos" class="iasyn-lic-datos"></div>' +
      '<div id="ilModulos"></div>' +
      '<div class="iasyn-lic-fila"><button type="button" class="iasyn-lic-btn" id="ilRevisar"><i class="bi bi-arrow-repeat"></i> Revisar ahora</button><span id="ilRenovar"></span></div>' +
      '<hr style="border:0;border-top:1px solid #f1f5f9;margin:20px 0 16px">' +
      '<label for="ilCodigo" style="font-weight:600;font-size:14px;display:block;margin-bottom:8px">Código de licencia</label>' +
      '<div class="iasyn-lic-fila"><input id="ilCodigo" class="iasyn-lic-campo" autocomplete="off" spellcheck="false" autocapitalize="characters" placeholder="IAS-261205-K7M2Q">' +
      '<button type="button" class="iasyn-lic-btn es-suave" id="ilGuardar">Guardar código</button></div>' +
      '<div id="ilNota" class="iasyn-lic-nota">Lo recibe al comprar en la tienda IASYN. Sin internet, el sistema sigue trabajando con lo último que supo.</div></div>';
    var est = d.getElementById('ilEstado'), datos = d.getElementById('ilDatos'), mods = d.getElementById('ilModulos'), nota = d.getElementById('ilNota'), ren = d.getElementById('ilRenovar');
    function pintarPanel(r) {
      if (!licValida(r)) {
        est.style.borderColor = '#e5e7eb';
        est.innerHTML = '<span class="iasyn-lic-punto" style="background:#d1d5db"></span><div class="iasyn-lic-texto">' +
          (r && r.sin_soporte ? 'El control de licencia se activa con la próxima actualización del sistema.<small>Todo funciona con normalidad.</small>'
            : (r && r.estado === 'no_existe' ? 'Este código no está registrado.<small>Revíselo o escríbanos por WhatsApp.</small>' : 'Todavía no hay un código de licencia guardado.<small>Todo funciona con normalidad.</small>')) + '</div>';
        datos.innerHTML = ''; ren.innerHTML = ''; mods.innerHTML = '';
        return;
      }
      est.style.borderColor = LIC_BORDE[r.color];
      est.innerHTML = '<span class="iasyn-lic-punto" style="background:' + LIC_PUNTO[r.color] + '"></span><div class="iasyn-lic-texto">' + esc(licTexto(r)) + '</div>';
      var celda = function (t, v) { return '<div class="iasyn-lic-dato"><span>' + t + '</span><b>' + esc(v) + '</b></div>'; };
      datos.innerHTML = celda('Código', txt(r.codigo) || '—') + celda('Vence', /^\d{4}-/.test(txt(r.vence)) ? licFecha(r.vence) : (txt(r.vence) || '—')) +
        celda('Computadoras que firman', (!txt(r.usuarios) || txt(r.usuarios) === '0') ? 'Ilimitadas' : txt(r.usuarios)) + celda('Plan', txt(r.nivel) || txt(r.producto) || '—') +
        /* 2.40.0 · dice con qué control de módulos trabaja esta clínica (para no confundir licencias): */
        '<div class="iasyn-lic-dato" style="grid-column:1/-1"><span>Control de módulos</span><b>' +
        (licControl(r) ? 'Activo · solo los módulos de su licencia' : 'Sin control · se ven todos los módulos') + '</b></div>';
      mods.innerHTML = licModulosHTML(r);
      var enlace = licEnlace(r);
      ren.innerHTML = enlace ? '<a class="iasyn-lic-btn es-suave" href="' + esc(enlace) + '" target="_blank" rel="noopener"><i class="bi bi-whatsapp"></i> Renovar</a>' : '';
      if (txt(r.codigo) && !txt(d.getElementById('ilCodigo').value)) d.getElementById('ilCodigo').value = txt(r.codigo);
    }
    async function revisar(forzar) {
      try { var r = await licConsultar(forzar); pintarPanel(r); licPintar(r); }
      catch (_e) { pintarPanel(null); nota.className = 'iasyn-lic-nota mal'; nota.textContent = 'Sin conexión por ahora. El sistema sigue trabajando con normalidad.'; }
    }
    d.getElementById('ilRevisar').onclick = function () { revisar(true); };
    d.getElementById('ilCodigo').addEventListener('input', function (e) { e.target.value = e.target.value.toUpperCase().replace(/\s+/g, ''); });
    d.getElementById('ilGuardar').onclick = async function (e) {
      var b = e.currentTarget, cod = txt(d.getElementById('ilCodigo').value).toUpperCase();
      if (!LIC_CODIGO.test(cod)) { nota.className = 'iasyn-lic-nota mal'; nota.textContent = 'El código tiene esta forma: IAS-261205-K7M2Q.'; return; }
      b.disabled = true;
      try {
        var res = await (fetchNativo || w.fetch)(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, cache: 'no-store',
          body: JSON.stringify({ accion: 'iasynLicenciaGuardar', iasyn_token: token(), data: { codigo: cod } }) });
        var j = await res.json();
        if (j && j.success === false) {
          nota.className = 'iasyn-lic-nota mal';
          nota.textContent = /acci|reconoc/i.test(txt(j.message)) ? 'Se podrá guardar con la próxima actualización del sistema.' : (txt(j.message) || 'No se pudo guardar.');
        } else {
          nota.className = 'iasyn-lic-nota bien'; nota.textContent = '✓ Código guardado.';
          try { sessionStorage.removeItem(LIC_CACHE); } catch (_e) {}
          revisar(true);
        }
      } catch (_e2) { nota.className = 'iasyn-lic-nota mal'; nota.textContent = 'Sin conexión. Intente de nuevo en un momento.'; }
      finally { b.disabled = false; }
    };
    revisar(false);
  };
  function iniciarLicencia() {
    if (PUBLICA || !API) return;
    licConsultar(false).then(licPintar).catch(function () {});
  }

  /* ============ INICIO ============ */
  listo(function () {
    protegerInstalador();
    iniciarLicencia();
    asegurarCapaMensajes();
    pieTecnologia();
    vigilarTextos();
    esperarConfiguracion();
    iniciarInactividad();
    var engancharTodos = function () {
      engancharPaciente({ doc: 'pCedula', tel: 'pTelefono', telEm: 'pTelefonoEmergencia', nom: 'pNombres', ape: 'pApellidos', nac: 'pNacimiento', id: '' }, 'iasynLopdp_pModal', 'pNotas');
      engancharPaciente({ doc: 'secPacDocumento', tel: 'secPacTelefono', telEm: 'secPacTelefonoEmergencia', nom: 'secPacNombres', ape: 'secPacApellidos', nac: 'secPacNacimiento', id: 'secPacId' }, 'iasynLopdp_secPac', 'secPacNotas');
    };
    engancharTodos();
    setTimeout(engancharTodos, 2500);
    /* La casilla LOPDP solo es obligatoria al crear: al editar se marca sola. */
    d.addEventListener('click', function (e) {
      var b = e.target && e.target.closest && e.target.closest('[onclick*="openPatientModal"],[onclick*="editarPaciente"],[onclick*="abrirModalPaciente"],[onclick*="secPacNuevo"],[onclick*="secPacEditar"]');
      if (!b) return;
      setTimeout(function () {
        ['iasynLopdp_pModal', 'iasynLopdp_secPac'].forEach(function (id) {
          var c = d.getElementById(id); if (!c) return;
          var editando = (id === 'iasynLopdp_pModal') ? !!idPacienteEnEdicion() : !!txt((d.getElementById('secPacId') || {}).value);
          c.checked = editando;
        });
      }, 120);
    }, true);
  });
})(window, document);

/* ============ 2.19.0 · SESIÓN SIN PERDER NADA + MEDIDOR DE VELOCIDAD (módulo aparte) ============
 * A) Si la sesión termina mientras se trabaja:
 *    - Nada sale de la pantalla: lo que se estaba guardando o leyendo ESPERA (no se pierde).
 *    - Sale «Su sesión terminó» con usuario y clave AQUÍ MISMO. Al volver a entrar, lo pendiente
 *      se envía solo con la sesión nueva y el médico sigue donde estaba.
 *    - Copia de respaldo de lo escrito (sessionStorage de ESTA pestaña; se borra al cerrarla
 *      y al «Cerrar sesión»). Si igual hubo que ir al inicio de sesión, al volver se ofrece
 *      «Restaurar lo que escribía» (mismo usuario, misma pantalla, misma atención).
 *    - En login.html: tras entrar, vuelve sola a la pantalla donde estaba (mismo usuario).
 *    Reemplaza la ventana «Su sesión venció» V1 de seguridad.js (que mandaba al inicio y se perdía lo escrito).
 *    No cambia el servidor, ni el inicio de sesión normal, ni permisos, ni datos clínicos.
 * B) Medidor de velocidad SOLO para el dueño de IASYN (el cliente no lo ve):
 *    se enciende en esa computadora abriendo cualquier pantalla con «?medidor» (o tocando 5 veces
 *    seguidas el pie «Con tecnología IASYN ERP»); se apaga con «?medidor=no» o el botón «Apagar».
 *    Guarda solo el NOMBRE de cada pedido y cuánto tardó (nunca datos de pacientes).
 * Freno: localStorage iasyn_sesion_segura = 'no' apaga la parte A en esa computadora. */
(function (w, d) {
  'use strict';
  if (w.__iasynSesion219 || !w.fetch) return; w.__iasynSesion219 = true;

  var PAGINA = (location.pathname.split('/').pop() || 'index.html').toLowerCase().replace(/^([^.]+)$/, '$1.html');
  var PUBLICA = /formulariocitas|resultados|login|instalacion/.test(PAGINA);
  var ES_LOGIN = /^login/.test(PAGINA);
  var API = String((w.IASYN_CONFIG && w.IASYN_CONFIG.apiUrl) || '').trim();
  var K = { token: 'iasyn_seguridad_token', sesion: 'iasyn_seguridad_sesion', usuario: 'iasyn_seguridad_usuario',
            expira: 'iasyn_seguridad_expira_en', ultima: 'iasyn_seguridad_ultima_validacion' };
  var K_PERDIDA = 'iasyn_sesion_perdida_v1', K_BORR = 'iasyn_borrador_v1:';
  var APAGADO = false;
  try { APAGADO = String(localStorage.getItem('iasyn_sesion_segura') || '').toLowerCase() === 'no'; } catch (_e) {}

  function txt(v) { return String(v == null ? '' : v).trim(); }
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (_e) {} return null; }
  function json(s) { try { return JSON.parse(s || 'null'); } catch (_e) { return null; } }
  function token() { return txt(ss(K.token) || ss('aurosanax_seguridad_token') || ''); }
  function usuarioActual() { var u = json(ss(K.usuario) || ss('aurosanax_seguridad_usuario')); return u && typeof u === 'object' ? u : null; }
  function nombreUsuario(u) { return txt(u && (u.usuario || u.username || u.login || '')).toLowerCase(); }
  function atencionActiva() {
    var ks = ['aurosanax_id_atencion_activa', 'id_atencion_activa', 'aurosanax_id_paciente_activo'];
    for (var i = 0; i < ks.length; i++) { var v = ''; try { v = sessionStorage.getItem(ks[i]) || localStorage.getItem(ks[i]) || ''; } catch (_e) {} if (v) return txt(v); }
    return '';
  }
  function esApi(url) {
    var u = String(url || '');
    return (API && u.indexOf(API) === 0) || /^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec/.test(u);
  }
  function accionDe(url, body) {
    try { if (typeof body === 'string' && body.charAt(0) === '{') { var b = JSON.parse(body); if (b && b.accion) return txt(b.accion); } } catch (_e) {}
    try { return txt(new URL(url, location.href).searchParams.get('accion')) || '(sin nombre)'; } catch (_e2) { return '(sin nombre)'; }
  }
  function listo(fn) { if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', fn); else fn(); }

  /* ---------- estilos (color de la clínica) ---------- */
  function estilos() {
    if (d.getElementById('iasyn219css')) return;
    var s = d.createElement('style'); s.id = 'iasyn219css';
    s.textContent =
      '#iasynSesionVencidaV1{display:none!important}' +
      '.ias219-fondo{position:fixed;inset:0;z-index:2147483200;background:rgba(17,24,39,.48);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:16px;font-family:var(--iasyn-letra,Inter,system-ui,sans-serif)}' +
      '.ias219-caja{background:#fff;width:100%;max-width:400px;border-radius:20px;padding:24px 22px 20px;box-shadow:0 24px 60px rgba(17,24,39,.28);color:#1f2937;animation:ias219in .22s ease-out}' +
      '@keyframes ias219in{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}' +
      '.ias219-sello{width:48px;height:48px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:22px;color:#fff;background:var(--iasyn-c1,#8b1e5a);box-shadow:0 8px 20px rgba(var(--iasyn-c1-rgb,139,30,90),.3);margin-bottom:12px}' +
      '.ias219-tit{font-size:19px;font-weight:800;margin:0 0 6px;color:var(--iasyn-texto,#1f2937)}' +
      '.ias219-txt{font-size:14px;line-height:1.5;color:#4b5563;margin:0 0 14px}' +
      '.ias219-ok{display:flex;gap:8px;align-items:flex-start;background:#ecfdf5;color:#065f46;border-radius:12px;padding:10px 12px;font-size:13px;font-weight:600;margin-bottom:14px}' +
      '.ias219-caja label{display:block;font-size:12px;font-weight:700;color:#6b7280;margin:0 0 4px}' +
      '.ias219-caja input{width:100%;box-sizing:border-box;border:1.5px solid #e5e7eb;border-radius:12px;padding:11px 12px;font:inherit;font-size:15px;margin-bottom:10px;outline:none;background:#fff;color:#111827}' +
      '.ias219-caja input:focus{border-color:var(--iasyn-c1,#8b1e5a);box-shadow:0 0 0 3px rgba(var(--iasyn-c1-rgb,139,30,90),.15)}' +
      '.ias219-clave{position:relative}.ias219-ojo{position:absolute;right:8px;top:7px;border:0;background:transparent;font-size:17px;cursor:pointer;padding:4px 6px;color:#6b7280}' +
      '.ias219-err{display:none;background:#fef2f2;color:#991b1b;border-radius:10px;padding:9px 11px;font-size:13px;margin-bottom:10px}' +
      '.ias219-btn{width:100%;border:0;border-radius:12px;padding:13px;font:inherit;font-size:15px;font-weight:800;color:#fff;cursor:pointer;background:var(--iasyn-c1,#8b1e5a);box-shadow:0 10px 24px rgba(var(--iasyn-c1-rgb,139,30,90),.28)}' +
      '.ias219-btn[disabled]{opacity:.7;cursor:wait}' +
      '.ias219-pie{display:flex;justify-content:space-between;margin-top:12px;font-size:13px}' +
      '.ias219-pie button{border:0;background:transparent;color:var(--iasyn-c1,#8b1e5a);font:inherit;font-weight:700;cursor:pointer;padding:4px 2px}' +
      '.ias219-pie button.gris{color:#6b7280}' +
      '.ias219-pastilla{position:fixed;left:0;right:0;margin:0 auto;bottom:calc(18px + env(safe-area-inset-bottom));width:max-content;max-width:94vw;z-index:2147483100;display:flex;gap:10px;align-items:center;border-radius:999px;padding:9px 10px 9px 16px;background:#111827;color:#fff;font:600 14px/1.25 var(--iasyn-letra,Inter,system-ui,sans-serif);box-shadow:0 14px 34px rgba(17,24,39,.3)}' +
      '.ias219-pastilla button{border:0;border-radius:999px;padding:8px 14px;font:inherit;font-weight:800;cursor:pointer;background:var(--iasyn-c1,#8b1e5a);color:#fff}' +
      '.ias219-pastilla button.gris{background:rgba(255,255,255,.14)}' +
      '.ias219-med-btn{position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:2147483050;border:0;border-radius:999px;padding:8px 12px;font:800 13px/1 var(--iasyn-letra,Inter,system-ui,sans-serif);background:#111827;color:#fbbf24;box-shadow:0 8px 20px rgba(17,24,39,.3);cursor:pointer}' +
      '.ias219-med{position:fixed;left:12px;right:12px;bottom:calc(56px + env(safe-area-inset-bottom));max-width:460px;max-height:72vh;overflow:auto;z-index:2147483050;background:#111827;color:#f9fafb;border-radius:18px;padding:16px;box-shadow:0 24px 60px rgba(0,0,0,.4);font:13px/1.4 var(--iasyn-letra,Inter,system-ui,sans-serif)}' +
      '.ias219-med h4{margin:0 0 2px;font-size:15px;color:#fbbf24}.ias219-med .sub{color:#9ca3af;font-size:12px;margin-bottom:10px}' +
      '.ias219-med .res{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:10px}' +
      '.ias219-med .res div{background:#1f2937;border-radius:10px;padding:8px;text-align:center}.ias219-med .res b{display:block;font-size:16px}' +
      '.ias219-med table{width:100%;border-collapse:collapse}.ias219-med td{padding:5px 4px;border-top:1px solid #1f2937;vertical-align:top}' +
      '.ias219-med td.n{text-align:right;white-space:nowrap}.ias219-med .p{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px}' +
      '.ias219-med .acc{word-break:break-all}.ias219-med .bts{display:flex;gap:6px;margin-top:12px;flex-wrap:wrap}' +
      '.ias219-med .bts button{flex:1;border:0;border-radius:10px;padding:9px;font:inherit;font-weight:700;cursor:pointer;background:#1f2937;color:#f9fafb}' +
      '.ias219-med .bts button.oro{background:#fbbf24;color:#111827}';
    (d.head || d.documentElement).appendChild(s);
  }

  /* ================= B) MEDIDOR (solo el dueño) ================= */
  var MED = false, registros = [], K_MED = 'iasyn_medidor_v1';
  try {
    var qs = location.search + location.hash;
    if (/[?&#]medidor=no\b/i.test(qs)) localStorage.removeItem('iasyn_medidor');
    else if (/[?&#]medidor\b/i.test(qs)) localStorage.setItem('iasyn_medidor', 'si');
    MED = localStorage.getItem('iasyn_medidor') === 'si';
  } catch (_e) {}
  try { registros = json(ss(K_MED)) || []; } catch (_e) { registros = []; }
  function anotar(accion, metodo, ms, ok) {
    if (!MED) return;
    registros.push({ a: accion, m: metodo, ms: Math.round(ms), ok: ok ? 1 : 0, p: PAGINA, h: Date.now() });
    if (registros.length > 150) registros = registros.slice(-150);
    ss(K_MED, JSON.stringify(registros));
    if (panelMed && panelMed.parentNode) pintarMed();
  }
  var panelMed = null, botonMed = null;
  function color(ms) { return ms < 1500 ? '#34d399' : ms < 4000 ? '#fbbf24' : '#f87171'; }
  function seg(ms) { return (ms / 1000).toFixed(ms < 10000 ? 1 : 0) + ' s'; }
  function resumenMed() {
    var g = {}, propios = registros.filter(function (r) { return r.p === PAGINA; });
    propios.forEach(function (r) { var x = g[r.a] || (g[r.a] = { a: r.a, n: 0, t: 0, max: 0, mal: 0 }); x.n++; x.t += r.ms; x.max = Math.max(x.max, r.ms); if (!r.ok) x.mal++; });
    var filas = Object.keys(g).map(function (k) { var x = g[k]; x.prom = x.t / x.n; return x; }).sort(function (a, b) { return b.prom - a.prom; });
    var total = propios.reduce(function (s, r) { return s + r.ms; }, 0);
    var abrir = 0;
    try { var nav = performance.getEntriesByType('navigation')[0]; abrir = nav ? nav.loadEventEnd || nav.domContentLoadedEventEnd : 0; } catch (_e) {}
    return { filas: filas, n: propios.length, prom: propios.length ? total / propios.length : 0, abrir: abrir };
  }
  function pintarMed() {
    var r = resumenMed();
    var h = '<h4>⏱ Medidor de velocidad</h4><div class="sub">' + PAGINA + ' · IASYN ' + (w.IASYN_VERSION || '') + ' · solo en esta computadora</div>' +
      '<div class="res"><div><b>' + (r.abrir ? seg(r.abrir) : '—') + '</b>abrir pantalla</div><div><b>' + r.n + '</b>pedidos</div><div><b style="color:' + color(r.prom) + '">' + (r.n ? seg(r.prom) : '—') + '</b>promedio</div></div>';
    if (!r.filas.length) h += '<div class="sub">Todavía no hay pedidos al servidor en esta pantalla. Úsela normal y vuelva a abrir aquí.</div>';
    else {
      h += '<table><tr><td><b>Pedido</b> (más lento arriba)</td><td class="n"><b>Veces</b></td><td class="n"><b>Prom.</b></td><td class="n"><b>Máx.</b></td></tr>';
      r.filas.slice(0, 25).forEach(function (x) {
        h += '<tr><td class="acc"><span class="p" style="background:' + color(x.prom) + '"></span>' + String(x.a).replace(/[<>&"]/g, '') + (x.mal ? ' <span style="color:#f87171">(' + x.mal + ' con error)</span>' : '') + '</td><td class="n">' + x.n + '</td><td class="n">' + seg(x.prom) + '</td><td class="n">' + seg(x.max) + '</td></tr>';
      });
      h += '</table>';
    }
    h += '<div class="sub" style="margin-top:8px">🟢 menos de 1,5 s · 🟡 hasta 4 s · 🔴 más de 4 s. Tómele foto y envíela.</div>' +
      '<div class="bts"><button type="button" data-m="copiar" class="oro">Copiar</button><button type="button" data-m="borrar">Borrar</button><button type="button" data-m="apagar">Apagar</button><button type="button" data-m="cerrar">Cerrar</button></div>';
    panelMed.innerHTML = h;
  }
  function textoMed() {
    var r = resumenMed(), t = 'IASYN ' + (w.IASYN_VERSION || '') + ' · ' + PAGINA + ' · abrir ' + (r.abrir ? seg(r.abrir) : '—') + ' · ' + r.n + ' pedidos · prom ' + seg(r.prom) + '\n';
    r.filas.forEach(function (x) { t += x.a + ' · ' + x.n + '× · prom ' + seg(x.prom) + ' · máx ' + seg(x.max) + (x.mal ? ' · ' + x.mal + ' error' : '') + '\n'; });
    return t;
  }
  function abrirMed() {
    estilos();
    if (panelMed && panelMed.parentNode) { panelMed.remove(); return; }
    panelMed = d.createElement('div'); panelMed.className = 'ias219-med'; panelMed.setAttribute('role', 'dialog');
    panelMed.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-m]'); if (!b) return;
      var m = b.getAttribute('data-m');
      if (m === 'cerrar') panelMed.remove();
      else if (m === 'borrar') { registros = []; ss(K_MED, null); pintarMed(); }
      else if (m === 'apagar') { try { localStorage.removeItem('iasyn_medidor'); } catch (_e) {} MED = false; panelMed.remove(); if (botonMed) botonMed.remove(); botonMed = null; }
      else if (m === 'copiar') { try { navigator.clipboard.writeText(textoMed()); b.textContent = '✓ Copiado'; } catch (_e) {} }
    });
    pintarMed(); (d.body || d.documentElement).appendChild(panelMed);
  }
  function ponerBotonMed() {
    if (!MED || botonMed || !d.body) return;
    estilos();
    botonMed = d.createElement('button'); botonMed.type = 'button'; botonMed.className = 'ias219-med-btn'; botonMed.textContent = '⏱ Velocidad';
    botonMed.addEventListener('click', abrirMed); d.body.appendChild(botonMed);
  }
  /* 5 toques seguidos en el pie «Con tecnología IASYN ERP» → enciende/apaga en esta computadora */
  var toques = [];
  d.addEventListener('click', function (e) {
    var pie = e.target && e.target.closest && e.target.closest('#iasynPieTecnologia');
    if (!pie || (e.target.closest && e.target.closest('a'))) return;
    var ahora = Date.now(); toques = toques.filter(function (t) { return ahora - t < 3000; }); toques.push(ahora);
    if (toques.length < 5) return; toques = [];
    MED = !MED;
    try { if (MED) localStorage.setItem('iasyn_medidor', 'si'); else localStorage.removeItem('iasyn_medidor'); } catch (_e) {}
    if (MED) { ponerBotonMed(); abrirMed(); } else { if (botonMed) botonMed.remove(); botonMed = null; if (panelMed) panelMed.remove(); }
  }, true);
  listo(function () { setTimeout(ponerBotonMed, 800); });

  /* ================= A) SESIÓN SIN PERDER NADA ================= */
  var proteger = !APAGADO && !PUBLICA;
  if (proteger) w.__iasynSesionVencidaV1 = true;   /* la ventana V1 de seguridad.js ya no sale: esta la reemplaza */
  var tuvoSesion = false, ultimoToken = '', ultimoUsuario = null, cerrandoManual = false, enPausa = false, pospuesto = false, cola = [], CARGA = Date.now();
  function recordar() {
    var t = token();
    if (t) { tuvoSesion = true; ultimoToken = t; var u = usuarioActual(); if (u) ultimoUsuario = u; }
    return t;
  }
  recordar();
  d.addEventListener('click', function (e) {
    try {
      if (e.target && e.target.closest && e.target.closest('#auroBtnCerrarSesion,#auroBtnCerrarSesionMobile,#cfgCerrarSesion,#secCerrarSesion,.auro-logout-btn,.auro-session-logout,[data-cerrar-sesion]')) {
        cerrandoManual = true; borrarBorradores(); ss(K_PERDIDA, null);
      }
    } catch (_e) {}
  }, true);

  var NO_ESPERAR = /^(validarLoginSeguro|cerrarSesion)$|firma|Firma|firmar|instal|Instal/;
  var RX_SESION = /sesi[oó]n/i, RX_FIN = /(termin|venci|venc[ií]|expir|inv[aá]lid|no es v[aá]lid|no existe|vuelva a (ingresar|iniciar|entrar)|inicie sesi)/i;
  function esFinDeSesion(j) {
    return !!(j && typeof j === 'object' && j.success === false && RX_SESION.test(String(j.message || j.error || '')) && RX_FIN.test(String(j.message || j.error || '')));
  }
  function cambiarToken(s, viejo, nuevo) { s = String(s); return viejo && nuevo && viejo !== nuevo ? s.split(viejo).join(nuevo).split(encodeURIComponent(viejo)).join(encodeURIComponent(nuevo)) : s; }

  var fetchAntes = w.fetch;   /* = la capa de arriba (sesión, guardando, lecturas juntas) */
  function esperar(recurso, opciones, viejo) {
    return new Promise(function (resolver, rechazar) {
      var item = { recurso: recurso, opciones: opciones || {}, viejo: viejo, resolver: resolver, rechazar: rechazar, hecho: false };
      var sen = item.opciones.signal;
      if (sen) sen.addEventListener('abort', function () {
        if (item.hecho) return; item.hecho = true;
        rechazar(typeof DOMException === 'function' ? new DOMException('Pedido cancelado.', 'AbortError') : new Error('AbortError'));
      });
      cola.push(item);
      perderSesion();
    });
  }
  function reenviarCola() {
    var nuevo = token(), lista = cola.splice(0, cola.length);
    lista.forEach(function (it) {
      if (it.hecho) return;
      var rec = it.recurso, op = Object.assign({}, it.opciones);
      if (typeof rec === 'string') rec = cambiarToken(rec, it.viejo, nuevo);
      if (typeof op.body === 'string') op.body = cambiarToken(op.body, it.viejo, nuevo);
      llamar(rec, op, true).then(function (r) { if (!it.hecho) { it.hecho = true; it.resolver(r); } },
        function (e) { if (!it.hecho) { it.hecho = true; it.rechazar(e); } });
    });
  }
  async function llamar(recurso, opciones, reintento) {
    var url = typeof recurso === 'string' ? recurso : (recurso && recurso.url) || '';
    if (!esApi(url)) return fetchAntes(recurso, opciones);
    var op = opciones || {}, metodo = String(op.method || 'GET').toUpperCase();
    var accion = accionDe(url, op.body);
    var vigilar = proteger && !NO_ESPERAR.test(accion);
    var t = recordar();
    /* sin sesión en una pantalla que SÍ la tenía: el pedido espera a que vuelva a entrar */
    if (vigilar && !t && tuvoSesion && !cerrandoManual) return esperar(recurso, op, ultimoToken);
    if (vigilar && enPausa && !reintento) return esperar(recurso, op, ultimoToken || t);
    var inicio = (w.performance && performance.now) ? performance.now() : Date.now();
    var r;
    try { r = await fetchAntes(recurso, opciones); }
    catch (e) { anotar(accion, metodo, ((w.performance && performance.now) ? performance.now() : Date.now()) - inicio, false); throw e; }
    var ms = ((w.performance && performance.now) ? performance.now() : Date.now()) - inicio;
    if (!vigilar || !r || r.type === 'opaque') { anotar(accion, metodo, ms, r && (r.ok || r.type === 'opaque')); return r; }
    var j = null;
    try { var s = await r.clone().text(); if (s && s.length < 4000 && s.charAt(0) === '{') j = JSON.parse(s); } catch (_e) {}
    anotar(accion, metodo, ms, r.ok && !(j && j.success === false));
    if (esFinDeSesion(j) && !cerrandoManual && (tuvoSesion || t)) return esperar(recurso, op, t || ultimoToken);
    return r;
  }
  w.fetch = function (recurso, opciones) { return llamar(recurso, opciones, false); };

  /* ---------- copia de respaldo de lo escrito (solo esta pestaña) ---------- */
  function borrarBorradores() {
    try { Object.keys(sessionStorage).forEach(function (k) { if (k.indexOf(K_BORR) === 0) sessionStorage.removeItem(k); }); } catch (_e) {}
  }
  function campoValido(el) {
    if (!el || !el.id || el.disabled || el.readOnly) return false;
    if (el.closest && el.closest('.ias219-fondo,.ias219-med')) return false;
    var tag = el.tagName, tipo = String(el.type || '').toLowerCase();
    if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
    return tag === 'INPUT' && !/^(password|hidden|file|checkbox|radio|button|submit|reset|image)$/.test(tipo);
  }
  var relojBorr = null;
  function guardarBorrador() {
    if (!proteger || !tuvoSesion) return;
    var campos = {}, n = 0;
    d.querySelectorAll('input[id],textarea[id],select[id]').forEach(function (el) {
      if (!campoValido(el)) return;
      var v = String(el.value || ''); if (!v || v === el.defaultValue) return;
      if (el.tagName === 'SELECT' && el.selectedIndex <= 0) return;
      campos[el.id] = v.slice(0, 20000); n++;
    });
    if (!n) return;
    var b = { u: nombreUsuario(ultimoUsuario), a: atencionActiva(), h: Date.now(), c: campos };
    var s = JSON.stringify(b); if (s.length > 300000) return;
    ss(K_BORR + PAGINA, s);
  }
  if (proteger) {
    d.addEventListener('input', function (e) { if (!e || !campoValido(e.target)) return; clearTimeout(relojBorr); relojBorr = setTimeout(guardarBorrador, 1200); }, true);
    w.addEventListener('pagehide', function () { if (cerrandoManual) return; guardarBorrador(); if (tuvoSesion && !token() && !ss(K_PERDIDA)) marcarPerdida(); });
  }

  /* ---------- ventana «Su sesión terminó» con entrada aquí mismo ---------- */
  var fondo = null, pastilla = null;
  function marcarPerdida() {
    guardarBorrador();
    ss(K_PERDIDA, JSON.stringify({ url: (location.pathname.split('/').pop() || 'index.html') + location.search + location.hash, p: PAGINA, u: nombreUsuario(ultimoUsuario), h: Date.now() }));
  }
  function perderSesion() {
    if (!proteger || cerrandoManual) return;
    if (!enPausa) { enPausa = true; marcarPerdida(); }
    listo(function () { if (!pospuesto) mostrarVentana(); });
  }
  function quitarPastilla() { if (pastilla) { try { pastilla.remove(); } catch (_e) {} pastilla = null; } }
  function mostrarVentana() {
    estilos(); quitarPastilla();
    if (fondo && fondo.parentNode) { var c = fondo.querySelector('#ias219Clave'); if (c) c.focus(); return; }
    var usu = nombreUsuario(ultimoUsuario);
    var pend = cola.filter(function (x) { return !x.hecho; }).length;
    fondo = d.createElement('div'); fondo.className = 'ias219-fondo'; fondo.setAttribute('role', 'alertdialog'); fondo.setAttribute('aria-modal', 'true');
    fondo.innerHTML =
      '<form class="ias219-caja" autocomplete="on" novalidate>' +
      '<div class="ias219-sello">🔒</div>' +
      '<h3 class="ias219-tit">Su sesión terminó</h3>' +
      '<p class="ias219-txt">Por seguridad, vuelva a entrar. No salga de esta pantalla.</p>' +
      '<div class="ias219-ok">✅ <span>Lo que escribió está a salvo' + (pend ? ' y lo pendiente se guardará solo al entrar' : '') + '.</span></div>' +
      '<label for="ias219Usu">Usuario</label><input id="ias219Usu" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" value="' + usu.replace(/"/g, '') + '">' +
      '<label for="ias219Clave">Contraseña</label><div class="ias219-clave"><input id="ias219Clave" name="password" type="password" autocomplete="current-password"><button type="button" class="ias219-ojo" aria-label="Ver contraseña">👁</button></div>' +
      '<div class="ias219-err" role="alert"></div>' +
      '<button type="submit" class="ias219-btn">Volver a entrar</button>' +
      '<div class="ias219-pie"><button type="button" class="gris" data-x="luego">Ahora no</button><button type="button" data-x="salir">Ir al inicio de sesión</button></div>' +
      '</form>';
    var form = fondo.querySelector('form'), err = fondo.querySelector('.ias219-err'), btn = fondo.querySelector('.ias219-btn');
    var iu = fondo.querySelector('#ias219Usu'), ic = fondo.querySelector('#ias219Clave');
    fondo.querySelector('.ias219-ojo').addEventListener('click', function () { ic.type = ic.type === 'password' ? 'text' : 'password'; ic.focus(); });
    fondo.addEventListener('click', function (e) {
      var x = e.target && e.target.getAttribute && e.target.getAttribute('data-x');
      if (x === 'luego') { pospuesto = true; fondo.remove(); fondo = null; mostrarPastilla(); }
      if (x === 'salir') { marcarPerdida(); try { location.replace((w.IASYN_CONFIG && w.IASYN_CONFIG.modoPrueba) ? 'login.html?prueba' : 'login.html'); } catch (_e) {} }
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var u = txt(iu.value).toLowerCase(), c = String(ic.value || '');
      if (!u || !c) { err.textContent = 'Escriba su usuario y contraseña.'; err.style.display = 'block'; (u ? ic : iu).focus(); return; }
      err.style.display = 'none'; btn.disabled = true; btn.textContent = 'Verificando…';
      entrar(u, c).then(function (res) {
        if (!res.ok) { err.textContent = res.msg; err.style.display = 'block'; btn.disabled = false; btn.textContent = 'Volver a entrar'; ic.value = ''; ic.focus(); return; }
        btn.textContent = '✓ Listo';
        setTimeout(function () { if (fondo) { fondo.remove(); fondo = null; } }, 350);
      });
    });
    (d.body || d.documentElement).appendChild(fondo);
    setTimeout(function () { try { (usu ? ic : iu).focus(); } catch (_e) {} }, 60);
  }
  function mostrarPastilla() {
    estilos(); quitarPastilla();
    pastilla = d.createElement('div'); pastilla.className = 'ias219-pastilla'; pastilla.setAttribute('role', 'status');
    pastilla.innerHTML = '<span>🔒 Sesión terminada · lo escrito está a salvo</span><button type="button">Volver a entrar</button>';
    pastilla.querySelector('button').addEventListener('click', function () { pospuesto = false; mostrarVentana(); });
    (d.body || d.documentElement).appendChild(pastilla);
  }
  function aviso(t) { try { if (w.iasynNotificar) w.iasynNotificar(t, 'ok', 3500); } catch (_e) {} }
  async function entrar(usuario, clave) {
    var j = null;
    try {
      var disp = 'IASYN · ' + (navigator.platform || '') + ' · ' + String(navigator.userAgent || '').slice(0, 80);
      var r = await fetchAntes(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, cache: 'no-store',
        body: JSON.stringify({ accion: 'validarLoginSeguro', data: { usuario: usuario, clave: clave, dispositivo: disp } }) });
      j = await r.json();
    } catch (_e) { return { ok: false, msg: 'Sin conexión. Revise el internet e intente otra vez.' }; }
    if (!j || j.success !== true || !j.token) return { ok: false, msg: (j && j.message) || 'Usuario o contraseña incorrectos.' };
    /* misma forma de guardar la sesión que seguridad.js (guardarSesionSegura) */
    var seg2 = Number(j.expira_en_segundos || 0), exp = seg2 > 0 ? Date.now() + seg2 * 1000 : 0;
    ss(K.token, j.token);
    ss(K.sesion, JSON.stringify({ token: j.token, id_sesion: j.id_sesion || '', usuario: j.usuario || {}, requiere_cambio_clave: j.requiere_cambio_clave === true, expira_en: exp }));
    ss(K.usuario, JSON.stringify(j.usuario || {}));
    if (exp) ss(K.expira, String(exp)); else ss(K.expira, null);
    ss(K.ultima, String(Date.now()));
    var antes = nombreUsuario(ultimoUsuario), ahora = nombreUsuario(j.usuario || {}) || usuario;
    enPausa = false; pospuesto = false; ss(K_PERDIDA, null);
    if (antes && ahora && antes !== ahora) {
      /* entró OTRA persona: lo pendiente era del usuario anterior → no se envía; la pantalla se abre para el nuevo */
      cola.splice(0, cola.length).forEach(function (it) { if (!it.hecho) { it.hecho = true; it.rechazar(new Error('La sesión cambió de usuario.')); } });
      borrarBorradores(); ultimoUsuario = j.usuario || null; recordar();
      setTimeout(function () { location.reload(); }, 300);
      return { ok: true };
    }
    var pend = cola.filter(function (x) { return !x.hecho; }).length;
    recordar(); reenviarCola();
    aviso(pend ? '✅ Sesión renovada. Lo pendiente se está guardando.' : '✅ Sesión renovada. Siga donde estaba.');
    return { ok: true };
  }

  /* vigilancia: la sesión venció por tiempo o se cerró en otra pestaña */
  function revisar() {
    if (!proteger || cerrandoManual || enPausa) return;
    if (recordar()) return;
    if (tuvoSesion) perderSesion();
  }
  if (proteger) {
    setTimeout(revisar, 3000); setInterval(revisar, 15000);
    w.addEventListener('focus', revisar);
    d.addEventListener('visibilitychange', function () { if (!d.hidden) revisar(); });
  }

  /* ---------- al volver a la pantalla tras entrar: ofrecer lo escrito ---------- */
  function ofrecerRestaurar() {
    var perd = json(ss(K_PERDIDA)), b = json(ss(K_BORR + PAGINA));
    if (!perd || !b || perd.p !== PAGINA || perd.h >= CARGA || enPausa) return;   /* solo lo perdido ANTES de abrir esta pantalla */
    ss(K_PERDIDA, null);
    var u = nombreUsuario(usuarioActual());
    if (!u || (b.u && b.u !== u) || (b.a && atencionActiva() && b.a !== atencionActiva()) || Date.now() - b.h > 12 * 3600000) return;
    var ids = Object.keys(b.c || {}); if (!ids.length) return;
    estilos(); quitarPastilla();
    pastilla = d.createElement('div'); pastilla.className = 'ias219-pastilla'; pastilla.setAttribute('role', 'status');
    pastilla.innerHTML = '<span>📝 Recuperamos lo que estaba escribiendo</span><button type="button" data-r="si">Restaurar</button><button type="button" class="gris" data-r="no">Descartar</button>';
    pastilla.addEventListener('click', function (e) {
      var r = e.target && e.target.getAttribute && e.target.getAttribute('data-r'); if (!r) return;
      quitarPastilla();
      if (r === 'no') { ss(K_BORR + PAGINA, null); return; }
      var puestos = 0;
      ids.forEach(function (id) {
        var el = d.getElementById(id); if (!campoValido(el)) return;
        if (String(el.value || '') && el.value !== el.defaultValue) return;   /* nunca pisa lo que ya hay */
        el.value = b.c[id]; puestos++;
        try { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } catch (_e) {}
      });
      try { if (w.iasynNotificar) w.iasynNotificar(puestos ? '✅ Se restauró lo escrito (' + puestos + (puestos === 1 ? ' campo' : ' campos') + '). Revíselo y guarde.' : 'Lo escrito era de una ventana que no está abierta ahora.', puestos ? 'ok' : 'aviso', 5000); } catch (_e) {}
    });
    (d.body || d.documentElement).appendChild(pastilla);
  }
  if (proteger) listo(function () { setTimeout(ofrecerRestaurar, 2500); });

  /* ---------- login.html: después de entrar, volver a donde estaba (mismo usuario) ---------- */
  if (ES_LOGIN && !APAGADO) {
    var perd = json(ss(K_PERDIDA));
    if (perd && perd.url && Date.now() - perd.h < 12 * 3600000 && /^[a-z0-9_-]+(\.html)?([?#].*)?$/i.test(perd.url) && !/^(login|instalacion)/i.test(perd.url)) {
      var vueltas = 0, reloj = setInterval(function () {
        if (++vueltas > 6000) { clearInterval(reloj); return; }
        if (!token()) return;
        clearInterval(reloj);
        var u = nombreUsuario(usuarioActual());
        if (perd.u && u && perd.u !== u) { ss(K_PERDIDA, null); borrarBorradores(); return; }   /* otra persona: va a su inicio normal */
        try { location.replace(perd.url); } catch (_e) {}
      }, 100);
    }
  }
})(window, document);

/* ============ 2.15.0 · ACTUALIZACIÓN AUTOMÁTICA (módulo aparte) ============
 * Al abrir, al volver a la pestaña y cada 15 min mira version.json (sin caché).
 * Si hay una versión más nueva: si en esta pantalla NO se escribió nada → «✨ Actualizando…» y recarga sola (una vez por versión);
 * si se escribió algo → aviso «Actualizar ahora» (nunca se pierde lo escrito). Color de la clínica (--iasyn-c1).
 * REGLA al subir cualquier versión: cambiar version.json + IASYN_VERSION (aquí abajo) + ?v= de iasyn-capa.js en las pantallas. */
(function (w, d) {
  'use strict';
  var IASYN_VERSION = '2.40.0';
  w.IASYN_VERSION = IASYN_VERSION;
  if (!w.fetch || w.__iasynActualizador) return; w.__iasynActualizador = true;
  function mayor(a, b) {
    var x = String(a).split('.'), y = String(b).split('.');
    for (var i = 0; i < Math.max(x.length, y.length); i++) { var n = (parseInt(x[i], 10) || 0) - (parseInt(y[i], 10) || 0); if (n) return n > 0; }
    return false;
  }
  var escribio = false;
  d.addEventListener('input', function (e) { if (e && e.isTrusted !== false) escribio = true; }, true);
  function irA(v) { try { var u = new URL(w.location.href); u.searchParams.set('v', v); w.location.replace(u.toString()); } catch (e) { w.location.reload(); } }
  function cinta(txt, boton, v) {
    var id = 'iasynVerNueva', b = d.getElementById(id);
    if (!b) {
      b = d.createElement(boton ? 'button' : 'div'); b.id = id; if (boton) b.type = 'button';
      b.setAttribute('role', 'status');
      b.style.cssText = 'position:fixed;left:0;right:0;bottom:calc(16px + env(safe-area-inset-bottom));margin:0 auto;width:max-content;max-width:94vw;z-index:2147483000;' +
        'border:0;border-radius:999px;padding:12px 20px;cursor:' + (boton ? 'pointer' : 'default') + ';color:#fff;' +
        'font:700 14px/1.2 var(--iasyn-letra,Inter,system-ui,sans-serif);background:var(--iasyn-c1,#8b1e5a);' +
        'box-shadow:0 12px 30px rgba(var(--iasyn-c1-rgb,139,30,90),.35),0 2px 6px rgba(17,24,39,.12)';
      (d.body || d.documentElement).appendChild(b);
    }
    b.textContent = txt;
    if (boton) b.onclick = function () { b.textContent = '✨ Actualizando…'; irA(v); };
  }
  function revisar() {
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var v = j && String(j.version || ''); if (!v || !mayor(v, IASYN_VERSION)) return;
      var clave = 'iasyn_recargado', ya = '';
      try { ya = sessionStorage.getItem(clave) || ''; } catch (e) {}
      if (ya === v || escribio) { cinta('✨ Hay una versión nueva · Actualizar ahora', true, v); return; }
      try { sessionStorage.setItem(clave, v); } catch (e) {}
      cinta('✨ Actualizando…', false, v);
      setTimeout(function () { irA(v); }, 700);
    }).catch(function () {});
  }
  setTimeout(revisar, 3000); setInterval(revisar, 15 * 60000);
  d.addEventListener('visibilitychange', function () { if (!d.hidden) revisar(); });

  /* 2.22.0 · Versión visible arriba, junto al nombre (como AUROSANAX): «v2.22.0»; el ADMINISTRADOR ve además
     «· Cloud 37» (número del script, pregunta pública iasynInstaladorEstado, 1 vez por pestaña). Nunca la palabra «script».
     Solo texto: no cambia nada más. Si el script no responde, queda solo la versión. */
  function ponerVersion() {
    try {
      var marca = d.querySelector('.sidebar .brand, .brand'); if (!marca || d.getElementById('iasynVersionMarca')) return;
      if (/formulariocitas|resultados/i.test(location.pathname)) return;
      var caja = marca.querySelector(':scope > div:not(.brand-logo)') || marca;
      var v = d.createElement('span'); v.id = 'iasynVersionMarca'; v.textContent = 'v' + IASYN_VERSION;
      v.title = 'Versión del sistema IASYN';
      v.style.cssText = 'display:inline-block;margin-top:4px;padding:2px 8px;border-radius:999px;font:700 10.5px/1.4 var(--iasyn-letra,Inter,system-ui,sans-serif);' +
        'letter-spacing:.03em;color:#fff;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.32);white-space:nowrap';
      caja.appendChild(d.createElement('br')); caja.appendChild(v);
      ponerCloud(v);
    } catch (_e) {}
  }
  function ponerCloud(v) {
    var rol = '';
    ['iasyn_seguridad_usuario', 'iasyn_seguridad_sesion'].forEach(function (k) {
      if (rol) return;
      try { var u = JSON.parse(sessionStorage.getItem(k) || '{}') || {}; rol = String(u.rol || (u.usuario && u.usuario.rol) || '').toUpperCase(); } catch (_e) {}
    });
    if (rol !== 'ADMINISTRADOR') return;
    var clave = 'iasyn_scrib_numero';
    function pintar(n) { if (n) { v.textContent = 'v' + IASYN_VERSION + ' · Cloud ' + n; v.title = 'Versión del sistema IASYN · Cloud ' + n; } }
    /* 2.23.1 · muestra al instante el último número conocido y SIEMPRE vuelve a preguntar (al abrir, al recargar
       y al volver a la pestaña, máx. 1 vez por minuto): al pegar un SCRIB nuevo el número cambia solo. */
    try { var g = sessionStorage.getItem(clave); if (g) pintar(g); } catch (_e) {}
    var ultima = 0;
    function preguntar() {
      if (Date.now() - ultima < 60000) return; ultima = Date.now();
      var api = String((w.IASYN_CONFIG && w.IASYN_CONFIG.apiUrl) || w.API_URL || '').trim();
      if (!api) return;
      fetch(api + (api.indexOf('?') === -1 ? '?' : '&') + 'accion=iasynInstaladorEstado&t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        var n = j && parseInt(j.scrib, 10);
        if (!n) return;
        try { sessionStorage.setItem(clave, String(n)); } catch (_e) {}
        pintar(String(n));
      }).catch(function () {});
    }
    setTimeout(preguntar, 2500);
    d.addEventListener('visibilitychange', function () { if (!d.hidden) preguntar(); });
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', ponerVersion); else ponerVersion();
})(window, document);
