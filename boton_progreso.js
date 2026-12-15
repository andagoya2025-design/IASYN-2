/* ==========================================================================
 * IASYN 2 · 2.33.0 · BOTÓN QUE SE VUELVE BARRITA AL GUARDAR (15/12/2026)
 * Idea de AUROSANAX 1.14.9 → 1.14.14 (adaptada, no copiada a ciegas).
 * --------------------------------------------------------------------------
 * Al tocar un botón «Guardar…» o «Actualizar…», el MISMO botón se vuelve
 * barrita: «Guardando… 35 %», sube sola hasta 92 % mientras se espera a Google,
 * nunca retrocede, sigue hasta el ÚLTIMO envío del mismo guardado (Examen
 * físico manda varios) y termina en «✓ Guardado 100 %» (verde) cuando el
 * sistema responde que guardó. Si el servidor dice que NO: «⚠ No se guardó».
 * Anamnesis (envío sin respuesta legible) sigue SUS avisos: verde cuando
 * Anamnesis confirma en Google.
 * - UN SOLO AVISO: en esos guardados no sale además la pastilla azul
 *   «Guardando…/Guardado» de abajo (la barrita ya lo dice). Los demás
 *   guardados (sin botón) siguen con la pastilla como siempre.
 * - SOLO VISUAL: no cambia el texto real del botón, no lo bloquea, no envía
 *   nada, no lee nada extra, no cambia lo que se guarda.
 * - Fuera: firmar, QR, PDF, imprimir, descargar, motor, sesión, claves.
 * - Si algo falla aquí, el guardado sigue igual (todo va en try/catch).
 * Freno sin publicar: localStorage iasyn_sin_boton_progreso = 1
 * Para deshacer: quitar la línea <script src="boton_progreso.js"> de index.html.
 * ========================================================================== */
(function(){
  'use strict';
  if(window.__iasynBotonProgreso233) return;
  window.__iasynBotonProgreso233 = true;

  var fetchAnterior = window.fetch;
  if(typeof fetchAnterior !== 'function') return;

  var DESTINO = /^https:\/\/script\.google\.com\/macros\/s\//;
  var ES_GUARDADO = /^(guardar|editar|actualizar|registrar|crear)[A-Za-z0-9_]*$/;
  var NUNCA_ACCION = /firma|firmad|lote|sesion|token|login|clave|motor|qr|pdf|latido|respaldo|voz|bitacora/i;
  var TEXTO_BOTON = /\b(guardar|actualizar|grabar)\b/i;
  var NUNCA_BOTON = /\bfirm|\bqr\b|pdf|imprim|descarg|motor|clave|contrase|ingresar|login|sesi[oó]n|usuario/i;   /* \b: «Confirma» no cuenta como firma */
  var VENTANA_MS = 3000;
  var MOTIVO_ID = 'iasynMotivoReemision';
  var armado = null;
  var ultimoSinConfirmar = null;
  var ultimoClic = null;
  var anaBoton = null;

  function apagado(){ try{ return localStorage.getItem('iasyn_sin_boton_progreso') === '1'; }catch(_e){ return false; } }

  /* ---------- Anamnesis: la barrita sigue SUS avisos ---------- */
  function botonAnamnesis(){
    var u = ultimoClic;
    if(u && (Date.now() - u.t) < 15000 && document.contains(u.boton)) return u.boton;
    var x = ultimoSinConfirmar;
    if(x && (Date.now() - x.t) < 20000 && document.contains(x.boton)) return x.boton;
    return null;
  }
  window.addEventListener('aurosanax:anamnesis-sincronizando', function(){
    try{
      if(apagado()) return;
      var b = botonAnamnesis(); if(!b) return;
      anaBoton = b;
      if(!(b.__iasynBP && b.__iasynBP.activo)){ var st = empezar(b); st.anamnesis = true; }
      else b.__iasynBP.anamnesis = true;
    }catch(_e){}
  });
  window.addEventListener('aurosanax:anamnesis-confirmada', function(){
    try{
      var b = anaBoton; anaBoton = null; ultimoSinConfirmar = null;
      if(!b || !document.contains(b) || apagado()) return;
      var st = b.__iasynBP;
      if(!st) return;
      clearInterval(st.reloj); clearTimeout(st.tope); st.activo = false; st.esperando = false; st.pendientes = 0;
      estilos();
      b.classList.add('iasyn-bp233','iasyn-bp-ok');
      pintar(b, 100, '✓ Guardado 100 %');
      st.limpiar = setTimeout(function(){ if(!(b.__iasynBP && b.__iasynBP.activo)) quitar(b); }, 1800);
    }catch(_e){}
  });
  window.addEventListener('aurosanax:anamnesis-sincronizacion-pendiente', function(){
    try{
      var b = anaBoton; anaBoton = null;
      if(!b) return;
      var st = b.__iasynBP;
      if(st){ clearInterval(st.reloj); clearTimeout(st.tope); st.activo = false; st.esperando = false; st.pendientes = 0; }
      quitar(b);
    }catch(_e){}
  });

  function estilos(){
    if(document.getElementById('iasynBP233Css')) return;
    var st = document.createElement('style');
    st.id = 'iasynBP233Css';
    /* Una capa cubre el botón con su mismo color y el texto «Guardando N %»; encima se va
       llenando de izquierda a derecha. El texto real del botón no se toca. */
    st.textContent =
      '.iasyn-bp233{overflow:hidden}' +
      '.iasyn-bp233::after{content:attr(data-iasyn-bp);position:absolute;inset:0;display:flex;align-items:center;justify-content:center;' +
        'background:inherit;background-color:var(--iasyn-bp-fondo,#fff);color:inherit;font-weight:800;white-space:nowrap;border-radius:inherit;pointer-events:none;z-index:2;font-size:inherit}' +
      '.iasyn-bp233::before{content:"";position:absolute;left:0;top:0;bottom:0;width:var(--iasyn-bp,0%);' +
        'background:rgba(255,255,255,.30);transition:width .35s ease;pointer-events:none;z-index:3}' +
      '.iasyn-bp233.iasyn-bp-ok::after{background:#15803d;color:#fff}' +
      '.iasyn-bp233.iasyn-bp-ok::before{width:0}' +
      '.iasyn-bp233.iasyn-bp-err::after{background:#b42318;color:#fff}' +
      '.iasyn-bp233.iasyn-bp-err::before{width:0}' +
      '@media print{.iasyn-bp233::before,.iasyn-bp233::after{display:none!important}}';
    document.head.appendChild(st);
  }

  function botonDe(el){
    try{
      var b = el && el.closest ? el.closest('button, .btn, [role="button"], input[type="button"], input[type="submit"]') : null;
      if(!b) return null;
      if(b.closest('#' + MOTIVO_ID)) return null;
      var texto = String(b.innerText || b.value || b.textContent || '').trim();
      var marcas = [b.id, b.className, b.getAttribute('data-accion'), b.title].join(' ');
      if(!TEXTO_BOTON.test(texto)) return null;
      if(NUNCA_BOTON.test(texto) || NUNCA_BOTON.test(marcas)) return null;
      return b;
    }catch(_e){ return null; }
  }

  /* En «window» y en captura: llega antes que cualquier otro aviso de clic (Anamnesis corta el clic en document). */
  window.addEventListener('click', function(e){
    try{
      if(apagado()) return;
      var b = botonDe(e.target);
      if(b){ armado = { boton:b, t:Date.now() }; ultimoClic = { boton:b, t:Date.now() }; }
    }catch(_e){}
  }, true);

  /* ---------- barrita en el botón ---------- */
  function empezar(b){
    if(b.__iasynBP && b.__iasynBP.activo){ b.__iasynBP.pendientes++; return b.__iasynBP; }
    /* Otro envío del MISMO guardado (Examen físico: examen → detalle → …): la misma barrita sigue. */
    if(b.__iasynBP && b.__iasynBP.cerrando && b.classList.contains('iasyn-bp233')){
      var sc = b.__iasynBP;
      clearTimeout(sc.limpiar); sc.cerrando = false; sc.activo = true; sc.pendientes = 1;
      b.classList.remove('iasyn-bp-ok','iasyn-bp-err');
      clearInterval(sc.reloj); sc.reloj = setInterval(function(){ tic(b, sc); }, 250);
      return sc;
    }
    estilos();
    if(b.__iasynBP){ clearTimeout(b.__iasynBP.limpiar); clearTimeout(b.__iasynBP.tope); clearInterval(b.__iasynBP.reloj); }
    var st = { activo:true, pendientes:1, ok:true, cancelado:false, sinConfirmar:false, t0:Date.now(), max:0, reloj:null, limpiar:null, tope:null };
    b.__iasynBP = st;
    b.classList.remove('iasyn-bp-ok','iasyn-bp-err');
    try{   /* la capa usa el mismo color del botón; si el botón es transparente, blanco (no se ve el texto de abajo) */
      var fondo = getComputedStyle(b).backgroundColor;
      if(!fondo || /rgba\(\s*0,\s*0,\s*0,\s*0\s*\)|transparent/.test(fondo)) fondo = '#fff';
      b.style.setProperty('--iasyn-bp-fondo', fondo);
      if(getComputedStyle(b).position === 'static'){ b.__iasynBPPosAntes = b.style.position; b.style.position = 'relative'; b.__iasynBPPos = true; }   /* solo si era «static»: no mueve botones fijos */
    }catch(_f){}
    b.classList.add('iasyn-bp233');
    pintar(b, 5, 'Guardando… 5 %');
    /* Tope de seguridad: si nada responde en 40 s, la barrita se quita sola. */
    st.tope = setTimeout(function(){ try{ if(b.__iasynBP === st && (st.activo || st.esperando)){ clearInterval(st.reloj); st.activo = false; st.esperando = false; quitar(b); } }catch(_e){} }, 40000);
    st.reloj = setInterval(function(){ tic(b, st); }, 250);
    return st;
  }
  function tic(b, st){
    /* Mientras la tarjeta pide el motivo, todavía no se guarda nada: no avanza. */
    if(document.getElementById(MOTIVO_ID)){ st.t0 += 250; pintar(b, st.max || 0, 'Esperando el motivo…'); return; }
    var s = (Date.now() - st.t0) / 1000;
    var pct = Math.max(st.max || 0, Math.min(92, Math.round(5 + 87 * (1 - Math.exp(-s / 3.5)))));
    st.max = pct;   /* nunca retrocede */
    pintar(b, pct, 'Guardando… ' + pct + ' %');
  }
  function pintar(b, pct, txt){
    try{ b.style.setProperty('--iasyn-bp', pct + '%'); b.setAttribute('data-iasyn-bp', txt); }catch(_e){}
  }
  function quitar(b){
    try{
      b.classList.remove('iasyn-bp233','iasyn-bp-ok','iasyn-bp-err');
      b.style.removeProperty('--iasyn-bp');
      b.style.removeProperty('--iasyn-bp-fondo');
      if(b.__iasynBPPos){ b.style.position = b.__iasynBPPosAntes || ''; b.__iasynBPPos = false; }
      b.removeAttribute('data-iasyn-bp');
    }catch(_e){}
  }
  function terminar(b, st){
    clearInterval(st.reloj);
    st.activo = false;
    if(st.cancelado){ clearTimeout(st.tope); quitar(b); return; }
    /* Envío «a ciegas» (Anamnesis usa no-cors) o corte de red: el módulo confirma por su cuenta. */
    if(st.sinConfirmar && st.ok){
      ultimoSinConfirmar = { boton:b, t:Date.now() };
      if(st.anamnesis){ st.esperando = true; pintar(b, Math.max(96, st.max || 0), 'Confirmando… 96 %'); return; }
      clearTimeout(st.tope); quitar(b); return;
    }
    if(st.ok){
      /* El módulo sigue trabajando (vuelve a leer, confirma) con el botón apagado:
         «Confirmando… 96 %» hasta que el botón vuelve a estar libre (máx. 25 s). */
      var t0 = Date.now();
      st.cerrando = true;
      var listo = function(){
        if(st.activo) return;   /* empezó otro envío del mismo guardado */
        if((Date.now() - t0) < 1500){ tic(b, st); st.limpiar = setTimeout(listo, 200); return; }   /* 1,5 s de calma por si llega otro envío */
        if(b.disabled && (Date.now() - t0) < 25000){ st.max = Math.max(st.max || 0, 96); pintar(b, 96, 'Confirmando… 96 %'); st.limpiar = setTimeout(listo, 200); return; }
        st.cerrando = false;
        clearTimeout(st.tope);
        b.classList.add('iasyn-bp-ok');
        pintar(b, 100, '✓ Guardado 100 %');
        st.limpiar = setTimeout(function(){ quitar(b); }, 1800);
      };
      listo();
    }else{
      clearTimeout(st.tope);
      b.classList.add('iasyn-bp-err');
      pintar(b, 100, '⚠ No se guardó');
      st.limpiar = setTimeout(function(){ quitar(b); }, 4000);
    }
  }
  function revisarRespuesta(res, st){
    try{
      if(!res){ st.sinConfirmar = true; return Promise.resolve(); }
      if(res.type === 'opaque' || res.status === 0){ st.sinConfirmar = true; return Promise.resolve(); }
      if(!res.ok){ st.ok = false; return Promise.resolve(); }
      return res.clone().json().then(function(j){
        if(j && j.cancelado_por_usuario) st.cancelado = true;
        else if(j && (j.success === false || j.ok === false || j.bloqueado === true)) st.ok = false;
      }, function(){ /* respuesta sin JSON: se toma como guardado si el servidor respondió OK */ });
    }catch(_e){ return Promise.resolve(); }
  }

  window.fetch = function(input, init){
    var b = null;
    try{
      if(armado && !apagado() && (Date.now() - armado.t) < VENTANA_MS){
        var url = typeof input === 'string' ? input : (input && typeof input.url === 'string' ? input.url : '');
        var metodo = String((init && init.method) || 'GET').toUpperCase();
        if(url && DESTINO.test(url) && metodo === 'POST' && init && typeof init.body === 'string' && init.body.charAt(0) === '{'){
          var c = JSON.parse(init.body);
          var accion = String((c && (c.accion || c.action)) || '').trim();
          if(ES_GUARDADO.test(accion) && !NUNCA_ACCION.test(accion) && document.contains(armado.boton)){
            b = armado.boton;
            armado.t = Date.now();   /* un mismo guardado puede enviar 2 o 3 pedidos seguidos */
            try{ init.__iasynBarrita233 = true; }catch(_m){}   /* la capa no muestra además su pastilla */
          }
        }
      }
    }catch(_e){ b = null; }

    var p = fetchAnterior.apply(this, arguments);
    if(!b) return p;

    var st;
    try{ st = empezar(b); }catch(_e){ return p; }
    var fin = function(){
      try{
        if(armado && armado.boton === b) armado.t = Date.now();   /* el siguiente envío del mismo guardado se junta */
        st.pendientes--;
        if(st.pendientes <= 0) terminar(b, st);
      }catch(_e){}
    };
    try{
      Promise.resolve(p).then(function(res){ return revisarRespuesta(res, st).then(fin, fin); },
             function(){ try{ st.sinConfirmar = true; }catch(_e){} fin(); });   /* corte/aborto: el módulo decide, aquí no se pinta rojo */
    }catch(_e){}
    return p;
  };
})();
