/* ============================================================
   AUROSANAX · aura_erp_base.js · 1.1.0 (04/12/2026) · BORRADOR
   PIEZAS COMUNES del asistente de voz del ERP, COPIADAS (no enlazadas) de:
     · iasynplataform asistente/js/motor.js 1.0  (commit 0883932) → AsisMotor  · sin cambios
     · iasynplataform asistente/js/voz.js   1.0  (commit 0883932) → AsisVoz    · + mejoras Aura web b35:
         esSi/esNo («sí» de muchas formas) y aviso de silencio en Android (cb.nada('silencio'))
       1.1.0: + escucharSeguido() = escucharAuto de Aura web 1.3.2 (conversación corrida; en iPhone sin repetir «Te escucho»)
       La RECETA DE iPHONE (escucharIOS/arrancarIOS) queda EXACTAMENTE igual.
     · iasynplataform asistente/js/fechas.js 1.0 (commit 0883932) → AsisFechas · sin cambios
   No llama al script. No guarda nada. Para quitarlo: borrar su <script>.
============================================================ */
/* IASYN · Asistente Personal · MOTOR DE ENTENDIMIENTO 1.0 (04/12/2026) · basado en el motor 0.3 de Aura (sin IA)
   Entiende la pregunta aunque falten letras o tildes: normaliza, usa sinónimos,
   compara palabras parecidas (distancia de edición) y da más peso a las palabras raras. */
(function(g){
  const VACIAS = new Set(('el la los las un una unos unas de del al a y o u e que en mi mis me te se es son por para con como cual cuales '+
    'cuanto cuanta cuantos cuantas cuando quiero quisiera tengo tiene hay le les lo su sus yo tu ti mas muy pero si no ya hola buenas buenos dias tardes noches '+
    'favor puedo puede debo hago hacer ser estar soy esta estoy ustedes usted saber decir dime digame oye oiga disculpa disculpe porfa porfavor gracias '+
    'necesito ayuda ayudame algo alguna algun sobre acerca este esta eso esa ese ahi aqui donde que').split(' '));
  const CLAVE = new Set(['donde','cuanto','cuando','no','gracias','hola','adios','chao']);
  function norm(t){ return String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim(); }
  function fon(w){ return w.replace(/ll/g,'y').replace(/v/g,'b').replace(/z/g,'s').replace(/c([ei])/g,'s$1').replace(/(^|[^c])h/g,'$1').replace(/([a-z])\1+/g,'$1'); }
  const CORTESIA = new Set(['gracias','grasias','chao','adios','porfa','porfavor','bendiciones','saludos','hey','oye','muchas','mucha','mil','informacion','info','todo','bien','ok','listo','perfecto','excelente','super','hasta','luego','pronto','vemos','nos','amable','muy','bueno','buenisimo','vale','dale','okey','oki'].map(fon));
  function lev(a,b){ if(a===b) return 0; const m=a.length,n=b.length; if(!m) return n; if(!n) return m;
    const d=[]; for(let i=0;i<=m;i++){ d[i]=[i]; } for(let j=0;j<=n;j++) d[0][j]=j;
    for(let i=1;i<=m;i++) for(let j=1;j<=n;j++){ const c=a[i-1]===b[j-1]?0:1;
      d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+c);
      if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1]) d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1); }
    return d[m][n]; }
  function raiz(w){ if(w.length>5) w=w.replace(/(ciones|cion|mente|es|s)$/,''); return w; }
  g.AsisMotor = function(BASE, URG, SIN){
    SIN = SIN || {};
    const SINF = {}; Object.keys(SIN).forEach(k=>SINF[fon(k)]=fon(SIN[k]));
    const VACF = new Set([...VACIAS].map(fon)), CLAF = new Set([...CLAVE].map(fon));
    const canon = w => SINF[w] || w;
    function toks(t, conClave){ return norm(t).split(' ').map(fon).filter(w=>w && (!VACF.has(w) || (conClave && CLAF.has(w)))).map(w=>raiz(canon(w))); }
    const URGF = (URG||[]).map(u=>norm(u).split(' ').map(fon));
    const VOCU = [...new Set(URGF.flat())];
    function cerca(w,v){ const d0 = w.length<=3?0:(w.length<=6?1:2); return Math.abs(w.length-v.length)<=d0 && lev(w,v)<=d0; }
    function esUrgente(n){
      const ws = n.split(' ').map(fon).map(w=>{ if(VOCU.includes(w)) return w; const v=VOCU.find(v=>cerca(w,v)); return v||w; });
      const t = ' '+ws.join(' ')+' ';
      if (URGF.some(u=>t.includes(' '+u.join(' ')+' '))) return true;
      return false;
    }
    // índice y pesos (palabras raras pesan más)
    const IDX = BASE.map(b=>({b, fr:b.p.map(x=>toks(x,true)).filter(f=>f.length)}));
    const df = {}; let N=0; IDX.forEach(it=>{ const vistos=new Set(); it.fr.forEach(f=>f.forEach(w=>vistos.add(w))); vistos.forEach(w=>df[w]=(df[w]||0)+1); N++; });
    const VOC = Object.keys(df);
    const peso = w => Math.log(1 + N/((df[w]||0)+0.5));
    // corrige cada palabra de la pregunta hacia el vocabulario conocido
    const cacheC = {};
    function corregir(w){
      if (df[w] || w.length<4) return w;
      if (cacheC[w]!==undefined) return cacheC[w];
      let mejor=w, d0 = w.length<=5 ? 1 : (w.length<=8 ? 2 : 3);
      for (const v of VOC){ if (Math.abs(v.length-w.length)>d0) continue; if (v[0]!==w[0] && lev(w,v)>1) continue;
        const d=lev(w,v); if (d<d0 || (d===d0 && mejor===w)){ if(d<=d0){ mejor=v; d0=d; } } }
      // también prefijo común (conjugaciones: agendar/agendo)
      if (mejor===w){ for (const v of VOC){ if (v.length>=6 && w.length>=6 && v.slice(0,6)===w.slice(0,6)){ mejor=v; break; } } }
      return (cacheC[w]=mejor);
    }
    function buscar(q){
      const n = norm(q).replace(/^(oye |hola |disculpa |una pregunta )+/,'').trim() || norm(q);
      if (!n) return null;
      if (esUrgente(n)) return {urgente:true};
      const palabras = n.split(' ');
      if (palabras.length<=3 && /^(hola|holi|buenas|buenos dias|buenas tardes|buenas noches|hey|ola)\b/.test(n)) return {saludo:true};
      const esCort = x=>CORTESIA.has(x)||CORTESIA.has(x+'s')||CORTESIA.has(x+'es');
      const crudos = toks(n,true);
      const contenido = [...new Set(crudos.filter(x=>!esCort(x)).map(corregir))].filter(x=>!esCort(x));
      const soloCortesia = !contenido.length;
      let w = soloCortesia ? [...new Set(crudos)] : contenido;
      if (!w.length) return null;
      let mejor=null, pts=0; const porTema={};
      for (const it of IDX){
        if ((it.b.s==='-') !== soloCortesia) continue;   // gracias/adiós solo si no hay otra pregunta
        for (const f of it.fr){
          let tot=0, hit=0, nhit=0;
          for (const x of f){ const p=peso(x); tot+=p; if (w.includes(x)){ hit+=p; nhit++; } }
          if (!nhit) continue;
          const cobertura = hit/tot;                         // cuánto de la frase está en la pregunta
          const precision = nhit/Math.max(w.length,1);        // cuánto de la pregunta explica la frase
          const s = cobertura*0.75 + precision*0.25 + (nhit>=2?0.05:0);
          if (s>pts){ pts=s; mejor=it.b; }
          if (!porTema[it.b.id] || s>porTema[it.b.id].s) porTema[it.b.id]={s, b:it.b};
        }
      }
      if (pts>=0.55) return Object.assign({puntaje:+pts.toFixed(2)}, mejor);
      const cand = Object.values(porTema).filter(x=>x.s>=0.38 && x.b.s!=='-').sort((a,b)=>b.s-a.s).slice(0,3).map(x=>x.b);
      if (cand.length) return {dudas:cand};
      return null;
    }
    return {buscar, norm, _toks:toks, _corregir:corregir};
  };
})(typeof window!=='undefined'?window:globalThis);

/* IASYN · Asistente Personal · VOZ 1.0 (04/12/2026)
   Habla (speechSynthesis) y escucha (SpeechRecognition) en iPhone, Android, tableta y computadora.
   iPhone: RECETA probada en Aura 1.3.2 (WebKit bug 321436):
     · reconocedor NUEVO en cada intento, continuous=false, interimResults=true, maxAlternatives=3
     · antes de escuchar dice «Te escucho» y abre el micrófono 0,4 s DESPUÉS de que termina la voz
     · NUNCA corta la sesión con stop()/abort() (deja sordo al iPhone hasta cerrar Safari)
     · un intento nuevo solo empieza cuando el anterior terminó solo («end»)
     · si el texto no cambia en 1,2 s, da la frase por terminada
     · si falla 2 veces seguidas, deja de escuchar solo y vuelve al botón
   Si no hay micrófono de página (Facebook, Instagram, WhatsApp, Firefox): se usa el dictado del teclado. */
(function (g) {
  'use strict';
  var UA = navigator.userAgent || '';
  var IOS = /iP(hone|ad|od)/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var DENTRO_APP = /FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Line\/|Twitter|TikTok|musical_ly|Snapchat/i.test(UA);
  var RS = DENTRO_APP ? null : (g.SpeechRecognition || g.webkitSpeechRecognition || null);
  var synth = g.speechSynthesis || null;
  var DEP = /depurar=1/.test(location.search), registro = [];
  function dep(m) { registro.push(new Date().toTimeString().slice(0, 8) + ' ' + m); if (registro.length > 80) registro.shift(); if (DEP && g.console) console.log('[voz] ' + m); if (V.onDep) V.onDep(m); }

  var voces = [], genero = 'hombre';
  function cargarVoces() { voces = synth ? synth.getVoices().filter(function (v) { return /^es/i.test(v.lang); }) : []; }
  if (synth) { cargarVoces(); try { synth.addEventListener('voiceschanged', cargarVoces); } catch (e) { synth.onvoiceschanged = cargarVoces; } }
  var RE_H = /male|hombre|jorge|diego|juan|carlos|pablo|jose|miguel|andres|enrique|alvaro|raul|google espa.ol$/i;
  var RE_M = /female|mujer|paulina|helena|sabina|monica|laura|lucia|elena|marisol|conchita|penelope|isabela|google espa.ol de estados/i;
  function voz() {
    if (!voces.length) cargarVoces();
    var pref = voces.filter(function (v) { return /es[-_](EC|US|MX|419|CO)/i.test(v.lang); });
    var lista = pref.length ? pref : voces, re = genero === 'mujer' ? RE_M : RE_H;
    return lista.find(function (v) { return re.test(v.name); }) || lista[0] || null;
  }

  var V = { IOS: IOS, DENTRO_APP: DENTRO_APP, puedeHablar: !!synth, puedeOir: !!RS, hablando: false, oyendo: false, ocupado: false, fallosSeguidos: 0, registro: registro, onDep: null, onHabla: null };

  /* AUROSANAX (de Aura web b35): «sí» y «no» como los dice la gente (c, ci, así, chi, ajá…); «sí pero está mal» NO es sí */
  function limpiaSN(t){ return String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim(); }
  var RE_SI=/^(s+i+|c+i*|sip|sipi|chi|asi|asi es|aja+|claro|correct[oa]|exact[oa]|dale|ok|okey|okay|oki|okis|vale|de una|por supuesto|afirmativo|perfecto|bueno|listo|eso|eso es|esa|ese|me sirve|esta bien|esa esta bien|asi esta bien|si señora|si senora|si doctora)( |$)/;
  V.esNo=function(t){ var n=limpiaSN(t); return /^(no|nop|nope|nel|nada|negativo)( |$)/.test(n)||/(esta mal|incorrect|equivoc|corrig|cambi|error)/.test(n); };
  V.esSi=function(t){ var n=limpiaSN(t); if(!n||V.esNo(n)||/\b(no|otr[oa]s?|pero|mejor)\b/.test(n)) return false; return RE_SI.test(n); };
  V.genero = function (x) { genero = x === 'mujer' ? 'mujer' : 'hombre'; };
  V.silencio = false;

  var pendiente = null, vig = null;
  V.hablar = function (texto, luego) {
    texto = String(texto || '').replace(/[\u{1F300}-\u{1FAFF}☀-➿️]/gu, '').replace(/\s+/g, ' ').trim();
    var fin = function () { V.hablando = false; if (V.onHabla) V.onHabla(false); if (luego) luego(); };
    if (V.silencio || !synth || !texto) { fin(); return; }
    if (IOS && V.ocupado) { dep('voz en espera (el micrófono sigue abierto)'); pendiente = [texto, luego]; return; }
    try {
      synth.cancel();
      var u = new SpeechSynthesisUtterance(texto), vv = voz();
      u.lang = vv ? vv.lang : 'es-MX'; if (vv) u.voice = vv; u.rate = 1; u.pitch = genero === 'mujer' ? 1.08 : 0.95;
      var hecho = false, terminar = function () { if (hecho) return; hecho = true; clearInterval(vig); fin(); };
      u.onstart = function () { V.hablando = true; if (V.onHabla) V.onHabla(true); };
      u.onend = terminar; u.onerror = terminar;
      synth.speak(u);
      /* respaldo: algunos teléfonos no avisan cuando termina */
      setTimeout(function () { clearInterval(vig); var q = 0; vig = setInterval(function () { if (!synth.speaking) { if (++q >= 2) terminar(); } else q = 0; }, 300); }, 800);
    } catch (e) { fin(); }
  };
  V.callar = function () { if (synth && !V.ocupado) { try { synth.cancel(); } catch (e) {} } V.hablando = false; if (V.onHabla) V.onHabla(false); };

  /* escuchar UNA frase. cb.estado(tipo, texto) · cb.final(texto, alternativas) · cb.nada(motivo) */
  V.escuchar = function (cb) {
    cb = cb || {};
    var est = cb.estado || function () {};
    if (!RS) { est('teclado', DENTRO_APP ? 'Aquí no hay micrófono: ábreme en Chrome o Safari, o usa el 🎙️ del teclado' : 'Usa el 🎙️ de tu teclado para dictarme'); if (cb.nada) cb.nada('sin-microfono'); return; }
    if (IOS) return escucharIOS(cb);
    /* Android y computadora */
    if (V.oyendo) return;
    if (synth && synth.speaking) { try { synth.cancel(); } catch (e) {} }
    var r; try { r = new RS(); } catch (e) { est('error', 'No pude abrir el micrófono'); return; }
    r.lang = 'es-EC'; r.continuous = false; r.interimResults = true; r.maxAlternatives = 3;
    var listo = false;
    r.onstart = function () { V.oyendo = true; est('oye', 'Te escucho… habla'); dep('▶ escuchando'); };
    r.onresult = function (e) { var res = e.results[e.results.length - 1], alts = []; for (var i = 0; i < res.length; i++) alts.push(res[i].transcript);
      est('parcial', alts[0]); if (res.isFinal && !listo) { listo = true; V.fallosSeguidos = 0; dep('✔ ' + alts[0]); if (cb.final) cb.final(alts[0], alts); } };
    var silencio = false;
    r.onerror = function (e) { dep('✖ ' + e.error); if (e.error === 'no-speech') silencio = true; if (e.error === 'language-not-supported') { r.lang = 'es-MX'; }
      if (/not-allowed|service-not-allowed/.test(e.error)) est('error', 'Necesito permiso del micrófono, o escríbeme'); };
    r.onend = function () { V.oyendo = false; dep('■ fin'); if (!listo) { V.fallosSeguidos++; if (cb.nada) cb.nada(silencio ? 'silencio' : 'no-oyo'); } };
    try { r.start(); } catch (e) { V.oyendo = false; est('error', 'No pude abrir el micrófono. Toca 🎤 otra vez'); }
    V._rec = r;
  };
  V.parar = function () { if (!IOS && V._rec && V.oyendo) { try { V._rec.stop(); } catch (e) {} } /* en iPhone NUNCA se corta */ };

  var esperando = null, sesion = 0;
  function escucharIOS(cb) {
    var est = cb.estado || function () {};
    if (V.ocupado) { esperando = cb; est('espera', 'Un segundo… termino de escucharte'); return; }
    est('prepara', 'Preparándome para escucharte…');
    var ya = false, empezar = function () { if (ya) return; ya = true; setTimeout(function () { arrancarIOS(cb); }, 400); };
    if (synth && !V.silencio) {
      try { synth.cancel(); var u = new SpeechSynthesisUtterance('Te escucho'), vv = voz(); u.lang = vv ? vv.lang : 'es-MX'; if (vv) u.voice = vv; u.rate = 1.05;
        u.onend = empezar; u.onerror = empezar; synth.speak(u); dep('voz: «Te escucho»'); setTimeout(empezar, 2500); } catch (e) { empezar(); }
    } else empezar();
  }
  /* AUROSANAX (de Aura web 1.3.2, escucharAuto): CONVERSACIÓN CORRIDA. Después de que Aura habla vuelve a escuchar
     sola. En iPhone NO repite «Te escucho»: abre un reconocedor NUEVO 0,4 s después (misma receta: sin stop/abort);
     si falló 2 veces seguidas o el micrófono sigue ocupado, avisa cb.nada('pausa-ios') para que se toque «Hablar». */
  V.escucharSeguido = function (cb) {
    cb = cb || {};
    if (!RS || !IOS) return V.escuchar(cb);
    if (V.ocupado || V.fallosSeguidos >= 2) { if (cb.nada) cb.nada('pausa-ios'); return; }
    (cb.estado || function () {})('prepara', 'Preparándome para escucharte…');
    setTimeout(function () { arrancarIOS(cb); }, 400);
  };
  function arrancarIOS(cb) {
    var est = cb.estado || function () {}, mia = ++sesion, r, ult = '', alts = [], tCambio = 0, procesado = false, oyoAlgo = false, vigila = null;
    try { r = new RS(); } catch (e) { est('teclado', 'Usa el 🎙️ de tu teclado para dictarme'); return; }
    r.lang = 'es-MX'; r.continuous = false; r.interimResults = true; r.maxAlternatives = 3;
    function procesar() { if (procesado || !ult) return; procesado = true; V.fallosSeguidos = 0; clearInterval(vigila); dep('✔ ' + ult); if (cb.final) cb.final(ult, alts.length ? alts : [ult]); }
    r.onstart = function () { V.ocupado = true; V.oyendo = true; dep('▶ escuchando (iPhone)'); est('oye', 'Te escucho… habla');
      vigila = setInterval(function () { if (!procesado && ult && Date.now() - tCambio > 1200) procesar(); }, 250); };
    r.onresult = function (e) { if (mia !== sesion || procesado) return; oyoAlgo = true; var res = e.results[e.results.length - 1], a = [];
      for (var i = 0; i < res.length; i++) a.push(res[i].transcript);
      if (a[0] !== ult) { ult = a[0]; alts = a; tCambio = Date.now(); } est('parcial', ult); if (res.isFinal) procesar(); };
    r.onerror = function (e) { dep('✖ ' + e.error); if (/not-allowed|service-not-allowed/.test(e.error)) { procesado = true; est('error', 'Permite el micrófono y activa Siri (Configuración › Siri), o escríbeme'); } };
    r.onend = function () { clearInterval(vigila); dep('■ terminó solo'); V.ocupado = false; V.oyendo = false;
      if (!procesado && ult) procesar();
      else if (!procesado && !oyoAlgo) { V.fallosSeguidos++; if (cb.nada) cb.nada('no-oyo'); }
      if (pendiente) { var p = pendiente; pendiente = null; setTimeout(function () { V.hablar(p[0], p[1]); }, 150); }
      if (esperando) { var c = esperando; esperando = null; setTimeout(function () { escucharIOS(c); }, 300); } };
    try { r.start(); dep('pidiendo micrófono (iPhone)'); } catch (e) { V.ocupado = false; est('error', 'No pude abrir el micrófono. Toca 🎤 otra vez o escríbeme'); }
  }
  g.AsisVoz = V;
})(window);

/* IASYN · Asistente Personal · FECHAS 1.0 (04/12/2026)
   Lector de día y hora basado en leerDiaHora() de Aura 1.3.2 («mañana a las 10», «el 15», «el lunes en la tarde»,
   «16 horas», «dieciséis horas», «y media») + repeticiones («todos los días», «cada lunes», «de lunes a viernes»,
   «cada mes») + «en 10 minutos», «en una hora». Recibe texto ya normalizado (minúsculas, sin tildes). */
(function (g) {
  'use strict';
  var NUM = { una: 1, uno: 1, un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, mediodia: 12, quince: 15, veinte: 20, treinta: 30, cuarenta: 40 };
  var NUMH = { trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20 };
  var DSEM = { domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6 };
  var NDIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var DIAW = { primero: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintiun: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, 'treinta y uno': 31, 'treinta y un': 31 };
  var DIAW_RE = new RegExp(' (el dia |el |dia |lunes |martes |miercoles |jueves |viernes |sabado |domingo )(' + Object.keys(DIAW).sort(function (a, b) { return b.length - a.length; }).join('|') + ')(?= )', 'g');
  function pad(n) { return String(n).padStart(2, '0'); }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  /* {fecha?, dsem?, dmes?, mes?, hora?, rep?, enMin?} */
  function leer(n) {
    var t = ' ' + String(n).replace(/\b(\d{1,2}) (\d{2})\b/g, '$1:$2') + ' ', o = {}, hoy = new Date();
    /* repeticiones */
    if (/ (todos los dias|todas las mananas|todas las noches|todas las tardes|cada dia|diario|diariamente|a diario) /.test(t)) o.rep = 'diario';
    else if (/ (de lunes a viernes|entre semana|dias laborables|todos los dias de trabajo) /.test(t)) o.rep = 'lab';
    else { var cs = / (cada|todos los|todas las) (lunes|martes|miercoles|jueves|viernes|sabados?|domingos?) /.exec(t); if (cs) { o.rep = 'semanal'; o.dsem = DSEM[cs[2].replace(/s$/, '')]; }
      else if (/ (cada mes|todos los meses|mensual|mensualmente) /.test(t)) o.rep = 'mensual';
      else if (/ (cada semana|semanal) /.test(t)) o.rep = 'semanal'; }
    /* «en 10 minutos», «en una hora», «dentro de media hora» */
    var en = / (en|dentro de) (\d{1,3}|un|una|dos|tres|cuatro|cinco|diez|quince|veinte|treinta|cuarenta|media) (minutos?|min|horas?) /.exec(t);
    if (en) { var q = en[2] === 'media' ? 0.5 : (+en[2] || NUM[en[2]] || 1); o.enMin = /^h/.test(en[3]) ? q * 60 : q; return o; }
    t = t.replace(DIAW_RE, function (_, pre, w) { var p = pre.trim(); return ' ' + (/^(el|dia|el dia)$/.test(p) ? pre : pre + 'el ') + DIAW[w]; });
    var mm0 = / (en|de|para) (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre) /.exec(t);
    var am = / (de|en|por) la (manana|madrugada) |(levantar|despertar|madrug)/.test(t), pm = / (de|en|por) la (tarde|noche) /.test(t);
    var t2 = t.replace(/ (de|en|por) la manana /g, ' ');
    if (/ pasado manana /.test(t2)) { var d = new Date(); d.setDate(d.getDate() + 2); o.fecha = iso(d); }
    else if (/ manana /.test(t2)) { var d1 = new Date(); d1.setDate(d1.getDate() + 1); o.fecha = iso(d1); }
    else if (/ (hoy|esta tarde|esta noche|esta manana) /.test(t)) o.fecha = iso(hoy);
    else if (o.dsem === undefined) {
      for (var k in DSEM) { if (t2.indexOf(' ' + k + ' ') >= 0) { o.dsem = DSEM[k]; break; } }
      var m = / (el |dia )?(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre) /.exec(t2) || / (el|dia) (\d{1,2}) /.exec(t2) || / (lunes|martes|miercoles|jueves|viernes|sabado|domingo) (\d{1,2}) /.exec(t2);
      if (m) { o.dmes = +m[2]; if (m[3]) o.mes = MESES.indexOf(m[3]); else if (mm0) o.mes = MESES.indexOf(mm0[2]); }
      if (o.dmes && o.rep !== 'semanal') delete o.dsem;
    }
    if (/ esta noche /.test(t)) pm = true;
    t = t.replace(/ (trece|catorce|quince|dieciseis|diecisiete|dieciocho|diecinueve|veinte|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce) (horas|hrs|h) /g, function (_, w, u) { return ' ' + (NUMH[w] || NUM[w]) + ' ' + u + ' '; });
    t = t.replace(/ (\d{1,2}) (y|con) (\d{2}) (horas|hrs|h) /g, ' $1:$3 ').replace(/ (\d{1,2}) (horas|hrs|h) (y|con) (media|cuarto) /g, ' a las $1 y $4 ').replace(/ (\d{1,2})(?::(\d{2}))? (horas|hrs|h) /g, function (_, a, b) { return ' a las ' + a + (b ? ':' + b : '') + ' '; });
    var h = / (a las|a la|las|tipo|como a las|alas|para las|desde las) (\d{1,2})(?::(\d{2}))? /.exec(t) || / (\d{1,2}):(\d{2}) /.exec(t) || / (\d{1,2}) ?(am|pm|a m|p m) /.exec(t);
    var hh = null, mi = 0;
    if (h) { if (h[1] && /^\d/.test(h[1])) { hh = +h[1]; if (/^\d{2}$/.test(h[2] || '')) mi = +h[2]; if (/p/.test(h[2] || '')) pm = true; if (/a/.test(h[2] || '')) am = true; } else { hh = +h[2]; mi = h[3] ? +h[3] : 0; } }
    else { var w = / (a las|a la|las|alas|para las) (una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce) /.exec(t); if (w) hh = NUM[w[2]]; else if (/ mediodia /.test(t)) hh = 12; }
    if (hh !== null && hh <= 24) {
      if (/ y media /.test(t)) mi = 30; else if (/ y cuarto /.test(t)) mi = 15; else if (/ menos cuarto /.test(t)) { hh -= 1; mi = 45; }
      if (pm && hh < 12) hh += 12; else if (!am && !pm && hh >= 1 && hh <= 5) hh += 12; /* «a las 3» = 15:00; «a las 6» = 06:00 */
      o.hora = pad(hh % 24) + ':' + pad(mi);
    } else if (/ (en la manana|por la manana|de manana temprano) /.test(t)) o.hora = '08:00';
    else if (/ (en la tarde|por la tarde|esta tarde) /.test(t)) o.hora = '15:00';
    else if (/ (en la noche|por la noche|esta noche) /.test(t)) o.hora = '20:00';
    return o;
  }
  function tieneFecha(o) { return !!(o.fecha || o.dsem !== undefined || o.dmes || o.rep || o.enMin); }

  /* convierte lo leído en la PRÓXIMA fecha-hora (Date). horaDef si no dijo hora */
  function proxima(o, horaDef) {
    var ahora = new Date();
    if (o.enMin) return new Date(ahora.getTime() + o.enMin * 60000);
    var hm = (o.hora || horaDef || '09:00').split(':'), d = new Date(); d.setHours(+hm[0], +hm[1], 0, 0);
    if (o.fecha) { var p = o.fecha.split('-'); d.setFullYear(+p[0], +p[1] - 1, +p[2]); return d; }
    if (o.dmes) { if (o.mes >= 0 && o.mes !== undefined) { d.setMonth(o.mes, o.dmes); if (d < ahora) d.setFullYear(d.getFullYear() + 1); } else { d.setDate(o.dmes); if (d < ahora) { d.setDate(1); d.setMonth(d.getMonth() + 1); d.setDate(o.dmes); } } return d; }
    if (o.dsem !== undefined) { var dif = (o.dsem - d.getDay() + 7) % 7; d.setDate(d.getDate() + dif); if (d < ahora) d.setDate(d.getDate() + 7); return d; }
    if (o.rep === 'lab') { while (d < ahora || d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1); return d; }
    if (d < ahora) d.setDate(d.getDate() + 1); /* solo hora: hoy si no pasó, si no mañana */
    return d;
  }
  /* ¿el recordatorio ocurre el día «dia» (Date)? devuelve la hora 'HH:MM' o null */
  function ocurreEl(r, dia) {
    var b = new Date(r.cuando); if (isNaN(b)) return null;
    var hora = pad(b.getHours()) + ':' + pad(b.getMinutes()), d0 = new Date(dia); d0.setHours(0, 0, 0, 0);
    var b0 = new Date(b); b0.setHours(0, 0, 0, 0); if (d0 < b0) return null;
    if (!r.rep) return iso(b) === iso(dia) ? hora : null;
    if (r.rep === 'diario') return hora;
    if (r.rep === 'lab') return dia.getDay() >= 1 && dia.getDay() <= 5 ? hora : null;
    if (r.rep === 'semanal') return dia.getDay() === b.getDay() ? hora : null;
    if (r.rep === 'mensual') return dia.getDate() === b.getDate() ? hora : null;
    return null;
  }
  function bonito(d, rep) {
    var hoy = new Date(), man = new Date(); man.setDate(hoy.getDate() + 1);
    var h = pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (rep === 'diario') return 'todos los días a las ' + h;
    if (rep === 'lab') return 'de lunes a viernes a las ' + h;
    if (rep === 'semanal') return 'cada ' + NDIA[d.getDay()] + ' a las ' + h;
    if (rep === 'mensual') return 'cada mes, el ' + d.getDate() + ', a las ' + h;
    var dia = iso(d) === iso(hoy) ? 'hoy' : iso(d) === iso(man) ? 'mañana' : 'el ' + NDIA[d.getDay()] + ' ' + d.getDate() + (d.getMonth() !== hoy.getMonth() ? ' de ' + MESES[d.getMonth()] : '');
    return dia + ' a las ' + h;
  }
  g.AsisFechas = { leer: leer, tieneFecha: tieneFecha, proxima: proxima, ocurreEl: ocurreEl, bonito: bonito, iso: iso, pad: pad, NDIA: NDIA, MESES: MESES };
})(window);
