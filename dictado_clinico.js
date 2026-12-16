/*
 IASYN — AISLAMIENTO DICTADO CLÍNICO
 - 2.32.0: lo dictado queda escrito pero no se guarda solo (ver bloque 2.32.0 abajo).
 - Solo actúa sobre textareas permitidos dentro de #hc_anamnesis.
 - No guarda datos, no llama Apps Script, Google Sheets ni Drive.
 - El texto dictado dispara únicamente eventos input/change del campo activo.
 - Se detiene al cambiar paciente, atención, módulo, pestaña o ventana.
*/
/*
IASYN Clinical ERP
Archivo: dictado_clinico.js
DICTADO CLÍNICO CONTROLADO - ANAMNESIS
No guarda datos, no usa Apps Script ni Google Sheets.
*/
(function(){
  'use strict';

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const state = { recognition:null, target:null, button:null, listening:false };

  const normalizar = v => String(v || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .toLowerCase().replace(/\s+/g,' ').trim();

  function esVisible(el){
    if(!el || !el.isConnected) return false;
    const st = getComputedStyle(el);
    if(st.display === 'none' || st.visibility === 'hidden') return false;
    return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  }

  function textoEtiqueta(campo){
    if(campo.id){
      const label = document.querySelector(`label[for="${CSS.escape(campo.id)}"]`);
      if(label) return normalizar(label.textContent);
    }
    const bloque = campo.closest('.col-md-12,.col-12,.form-group,.mb-3,.mb-2,.clinical-panel,.card,.row') || campo.parentElement;
    return normalizar(bloque?.querySelector('label')?.textContent || '');
  }

  function campoPermitido(campo){
    if(!campo || campo.tagName !== 'TEXTAREA' || !campo.closest('#hc_anamnesis')) return false;
    const et = textoEtiqueta(campo);
    const id = normalizar(campo.id).replace(/\s+/g,'_');
    const claves = ['enfermedad actual','descripcion evolucion','evolucion y caracteristicas','caracteristicas'];
    return claves.some(k => et.includes(normalizar(k)) || id.includes(normalizar(k).replace(/\s+/g,'_')));
  }

  function estilos(){
    if(document.getElementById('iasyn-dictado-clinico-style')) return;
    const st = document.createElement('style');
    st.id = 'iasyn-dictado-clinico-style';
    st.textContent = `
      .iasyn-dictado-wrap{display:flex;align-items:center;gap:8px;margin:6px 0 8px;flex-wrap:wrap}
      .iasyn-dictado-btn{border:1px solid #d1d5db;background:#fff;color:#374151;border-radius:10px;padding:6px 10px;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
      .iasyn-dictado-btn.iasyn-escuchando{border-color:#dc2626;color:#b91c1c;background:#fef2f2}
      .iasyn-dictado-status{font-size:12px;color:#6b7280}
      .iasyn-dictado-status.activo{color:#b91c1c;font-weight:700}
      .iasyn-dictado-status.listo{color:#15803d;font-weight:700}
      .iasyn-ampliar-btn{border:1px solid #d1d5db;background:#fff;color:#374151;border-radius:10px;padding:6px 10px;font-size:12px;font-weight:700;cursor:pointer}
      .iasyn-ampliar-btn:hover{background:#f9fafb}
      textarea.iasyn-campo-ampliado{min-height:62vh!important;height:62vh;font-size:16px!important;line-height:1.65!important;resize:vertical}
      @media print{.iasyn-ampliar-btn{display:none!important}}
    `;
    document.head.appendChild(st);
  }

  /* 2.32.0 (idea AUROSANAX 1.14.14 y 1.14.15) · DICTADO QUE NO SE GUARDA SOLO
     Decisión del dueño: lo dictado QUEDA ESCRITO en el campo, pero NO se guarda en Google por sí
     solo (ni con cada frase ni al pulsar Detener). Se guarda cuando el médico pulsa
     «Guardar historia / Actualizar historia», o con su siguiente cambio escrito a mano (como siempre).
     Mientras tanto queda una copia de respaldo SOLO en este equipo; si la página se cierra, al volver
     sale «Recuperar dictado / Descartar» (tampoco guarda solo).
     Si Chrome apaga el micrófono en una pausa, se vuelve a encender solo (máx. 30 seguidos sin voz).
     Freno sin publicar: localStorage iasyn_dictado_guardar_cada_frase = 1 (vuelve a lo anterior). */
  const RESPALDO = 'iasyn_dictado_respaldo_232:';
  function cadaFrase(){ try{ return localStorage.getItem('iasyn_dictado_guardar_cada_frase') === '1'; }catch(_e){ return false; } }
  function idAtencion(){ try{ return String(window.getIdAtencionActiva?.() || '').trim(); }catch(_e){ return ''; } }
  function llaveRespaldo(at, campoId){ return RESPALDO + at + ':' + campoId; }
  function leerRespaldo(llave){ try{ return JSON.parse(localStorage.getItem(llave) || 'null'); }catch(_e){ return null; } }
  function borrarRespaldosDe(at){
    try{
      const quitar = [];
      for(let i = 0; i < localStorage.length; i++){
        const k = localStorage.key(i) || '';
        if(k.indexOf(RESPALDO) === 0 && (!at || k.indexOf(RESPALDO + at + ':') === 0)) quitar.push(k);
      }
      quitar.forEach(k => localStorage.removeItem(k));
    }catch(_e){}
  }
  function guardarRespaldo(campo){
    try{
      const at = idAtencion();
      if(at && campo.id) localStorage.setItem(llaveRespaldo(at, campo.id), JSON.stringify({ at, campo:campo.id, texto:campo.value, t:Date.now() }));
    }catch(_e){}
  }
  /* El respaldo se borra solo cuando Anamnesis confirma que guardó en Google esa atención. */
  window.addEventListener('aurosanax:anamnesis-confirmada', ev => {
    try{ const at = String(ev?.detail?.id_atencion || idAtencion()).trim(); if(at) borrarRespaldosDe(at); }catch(_e){}
  });
  /* Si el médico escribe a mano en ese campo, la copia se pone al día (no es un dictado perdido). */
  document.addEventListener('input', ev => {
    try{
      const c = ev.target;
      if(!c || !c.id || state.listening || c.dataset?.auroAsignandoContexto === 'true') return;
      const at = idAtencion(); if(!at) return;
      const llave = llaveRespaldo(at, c.id);
      const r = leerRespaldo(llave);
      if(r){ r.texto = c.value; r.t = Date.now(); localStorage.setItem(llave, JSON.stringify(r)); }
    }catch(_e){}
  }, true);
  function avisarCambio(campo){
    if(!campo) return;
    campo.__iasynDictadoPend232 = false;
    try{ campo.dispatchEvent(new Event('input',{bubbles:true})); campo.dispatchEvent(new Event('change',{bubbles:true})); }catch(_e){}
  }
  function dejarEscrito(campo, mensaje){
    if(!campo) return;
    campo.__iasynDictadoPend232 = false;
    try{
      campo.dataset.auroAsignandoContexto = 'true';   /* Anamnesis no lo toma como edición para guardar sola */
      campo.dispatchEvent(new Event('input',{bubbles:true}));
      campo.dispatchEvent(new Event('change',{bubbles:true}));
    }catch(_e){}finally{ delete campo.dataset.auroAsignandoContexto; }
    try{ window.auroAnamnesis?.guardarAnamnesisTemporal?.(); }catch(_e){}   /* copia solo en este equipo */
    guardarRespaldo(campo);
    const st = (state.button && state.button.parentElement?.querySelector('.iasyn-dictado-status')) ||
               campo.parentElement?.querySelector('.iasyn-dictado-status');
    setTimeout(() => { try{ if(st){ st.textContent = mensaje || '✓ Dictado listo · aún sin guardar. Pulse «Guardar historia» o «Actualizar historia».'; st.classList.remove('activo'); st.classList.add('listo'); } }catch(_e){} }, 60);
  }

  function limpiarEstado(){
    try{ if(state.target && state.target.__iasynDictadoPend232){ if(cadaFrase()) avisarCambio(state.target); else dejarEscrito(state.target); } }catch(_e){}
    if(state.button){
      state.button.classList.remove('iasyn-escuchando');
      state.button.innerHTML = '<i class="bi bi-mic"></i> Dictar';
      const status = state.button.parentElement?.querySelector('.iasyn-dictado-status');
      if(status){ status.textContent=''; status.classList.remove('activo'); }
    }
    state.recognition = null;
    state.target = null;
    state.button = null;
    state.listening = false;
  }

  function detener(mensaje){
    const btn = state.button;
    state.errorFatal = true;   /* 2.32.0: Detener es Detener (no se vuelve a encender solo) */
    try{ state.recognition?.stop(); }catch(_e){}
    if(btn){
      const status = btn.parentElement?.querySelector('.iasyn-dictado-status');
      if(status) status.textContent = mensaje || '';
    }
    setTimeout(limpiarEstado, 0);
  }

  function insertarTexto(campo, texto){
    if(!campo || !texto) return;
    const ini = typeof campo.selectionStart === 'number' ? campo.selectionStart : campo.value.length;
    const fin = typeof campo.selectionEnd === 'number' ? campo.selectionEnd : campo.value.length;
    const antes = campo.value.slice(0,ini);
    const despues = campo.value.slice(fin);
    const frag = String(texto).trim();
    const espacio = antes && !/\s$/.test(antes) ? ' ' : '';
    campo.value = antes + espacio + frag + despues;
    const pos = (antes + espacio + frag).length;
    try{ campo.selectionStart = pos; campo.selectionEnd = pos; }catch(_e){}
    if(state.listening && state.target === campo && !cadaFrase()){
      campo.__iasynDictadoPend232 = true;   /* 2.32.0: no se avisa a Anamnesis mientras se dicta */
      guardarRespaldo(campo);               /* respaldo solo en este equipo, no se envía */
    }else{
      avisarCambio(campo);
    }
    campo.focus();
  }

  function iniciar(campo, boton, auto){
    if(!SpeechRecognition){
      alert('El dictado por voz no está disponible en este navegador. Puede seguir escribiendo normalmente.');
      return;
    }

    if(state.listening){
      if(state.target === campo){ detener('Dictado detenido.'); return; }
      detener('Dictado detenido al cambiar de campo.');
    }

    const r = new SpeechRecognition();
    const nv = window.AURO_NOTIFICACIONES; /* IASYN2 VOZ V1: la voz de avisos no habla mientras se dicta */
    if(nv?.micBefore){
      let permitido=false;
      try{ permitido=nv.micBefore(r); }catch(_e){}
      if(!permitido){
        const status=boton.parentElement?.querySelector(".iasyn-dictado-status");
        if(status) status.textContent="Audio de avisos detenido. Pulse Dictar nuevamente cuando termine el sonido.";
        return;
      }
    }
    r.lang = 'es-EC';
    r.continuous = true;
    r.interimResults = false;
    r.maxAlternatives = 1;

    state.recognition = r;
    state.errorFatal = false;
    if(!auto) state.reinicios = 0;
    state.target = campo;
    state.button = boton;
    state.listening = true;

    r.onstart = () => {
      boton.classList.add('iasyn-escuchando');
      boton.innerHTML = '<i class="bi bi-stop-circle"></i> Detener';
      const status = boton.parentElement?.querySelector('.iasyn-dictado-status');
      if(status){ status.textContent='Escuchando…'; status.classList.remove('listo'); status.classList.add('activo'); }
    };

    r.onresult = event => {
      if(!state.target || !esVisible(state.target)){ detener('Dictado detenido por seguridad.'); return; }
      let txt = '';
      for(let i=event.resultIndex;i<event.results.length;i++){
        if(event.results[i].isFinal) txt += ' ' + (event.results[i][0]?.transcript || '');
      }
      state.reinicios = 0;
      insertarTexto(state.target, txt);
    };

    r.onerror = event => {
      const err = String(event?.error||'');
      /* 2.32.0: «sin voz» o «abortado» son pausas normales; solo los errores reales apagan el dictado. */
      if(/no-speech|aborted/.test(err) && !cadaFrase()) return;
      state.errorFatal = true;
      const status = boton.parentElement?.querySelector('.iasyn-dictado-status');
      if(status) status.textContent = /not-allowed|service-not-allowed/.test(err) ? 'Permiso de micrófono bloqueado.' : 'Dictado detenido.';
    };

    r.onend = () => {
      try{nv?.micEnd?.(r);}catch(_e){}
      /* 2.32.0: Chrome apaga el micrófono solo cuando uno hace una pausa. Eso no es «Detener»:
         se vuelve a encender en el mismo campo (máx. 30 seguidos sin voz). */
      if(state.recognition === r && state.listening && !state.errorFatal && !cadaFrase() &&
         (state.reinicios || 0) < 30 && state.target && esVisible(state.target) && state.button){
        state.reinicios = (state.reinicios || 0) + 1;
        const c = state.target, b = state.button;
        state.listening = false; state.recognition = null;
        try{ iniciar(c, b, true); }catch(_e){}
        if(!state.listening){ state.target = c; state.button = b; limpiarEstado(); }
        return;
      }
      if(state.recognition === r || !state.recognition) limpiarEstado();
    };

    try{ r.start(); }catch(e){ try{nv?.micEnd?.(r);}catch(_e){} console.warn('IASYN Dictado Clínico:', e); limpiarEstado(); }
  }

  function instalar(campo){
    if(campo.dataset.iasynDictadoClinico === '1' || !campoPermitido(campo)) return; /* 2.31.0: primero la marca (más barato) */
    campo.dataset.iasynDictadoClinico = '1';
    campo.setAttribute('lang','es-EC');

    const wrap = document.createElement('div');
    wrap.className = 'iasyn-dictado-wrap';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'iasyn-dictado-btn';
    btn.innerHTML = '<i class="bi bi-mic"></i> Dictar';
    const status = document.createElement('span');
    status.className = 'iasyn-dictado-status';

    btn.addEventListener('click', ev => {
      ev.preventDefault();
      ev.stopPropagation();
      iniciar(campo, btn);
    });

    /* 2.34.0 (idea AUROSANAX 1.14.15): «Ampliar campo». El mismo campo se agranda ahí mismo
       (se puede seguir dictando o escribiendo dentro). No guarda nada ni cambia el texto;
       solo cambia el tamaño. Freno: localStorage iasyn_sin_ampliar_campo = 1 */
    let sinAmpliar = false;
    try{ sinAmpliar = localStorage.getItem('iasyn_sin_ampliar_campo') === '1'; }catch(_e){}
    if(sinAmpliar){ wrap.append(btn,status); campo.insertAdjacentElement('beforebegin',wrap); return; }
    const amp = document.createElement('button');
    amp.type = 'button';
    amp.className = 'iasyn-ampliar-btn';
    amp.textContent = '⛶ Ampliar campo';
    amp.addEventListener('click', ev => {
      ev.preventDefault(); ev.stopPropagation();
      const grande = !campo.classList.contains('iasyn-campo-ampliado');
      if(grande){ campo.__iasynAltoAntes = campo.style.height || ''; campo.style.height = ''; }
      else { campo.style.height = campo.__iasynAltoAntes || ''; }
      campo.classList.toggle('iasyn-campo-ampliado', grande);
      amp.textContent = grande ? '↙ Reducir campo' : '⛶ Ampliar campo';
      try{ if(grande) wrap.scrollIntoView({block:'start', behavior:'smooth'}); }catch(_e){}
      try{ campo.focus({preventScroll:true}); }catch(_e){}
    });

    wrap.append(btn,amp,status);
    campo.insertAdjacentElement('beforebegin',wrap);
  }

  function escanear(){
    document.querySelectorAll('#hc_anamnesis textarea').forEach(instalar);
  }

  function init(){
    estilos();
    escanear();

    /* 2.31.0 · velocidad (idea AUROSANAX 1.14.6): la revisión de campos se junta en una sola
       vez por cuadro de pantalla (antes corría en cada cambio de la página).
       Mismo resultado. El corte por «salir del módulo» sigue siendo inmediato.
       Freno: localStorage iasyn_dictado_sin_juntar = 1 */
    let revisionPendiente = false;
    let juntar = true;
    try{ juntar = localStorage.getItem('iasyn_dictado_sin_juntar') !== '1'; }catch(_e){}
    const programar = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : (fn => setTimeout(fn, 16));
    const obs = new MutationObserver(() => {
      if(state.listening && state.target && !esVisible(state.target)) detener('Dictado detenido al salir del módulo.');
      if(!juntar){ escanear(); return; }
      if(revisionPendiente) return;
      revisionPendiente = true;
      programar(() => { revisionPendiente = false; try{ escanear(); }catch(_e){} });
    });
    obs.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['class','style','hidden','aria-hidden']});

    document.addEventListener('change', ev => {
      if(!state.listening) return;
      const id = String(ev.target?.id || '');
      if(id === 'hcPacienteSelect' || /atencion/i.test(id) || (/paciente/i.test(id) && ev.target?.tagName === 'SELECT')){
        detener('Dictado detenido al cambiar de paciente/atención.');
      }
    },true);

    document.addEventListener('click', ev => {
      if(!state.listening) return;
      if(state.button && (ev.target === state.button || state.button.contains(ev.target))) return;
      if(ev.target === state.target) return;
      const nav = ev.target.closest?.('[data-screen],[data-bs-toggle="tab"],.nav-link,.sidebar button,.sidebar a');
      if(nav) detener('Dictado detenido al cambiar de módulo.');
    },true);

    document.addEventListener('visibilitychange', () => {
      if(document.hidden && state.listening) detener('Dictado detenido al salir de la pestaña.');
    });

    window.addEventListener('blur', () => {
      if(state.listening) detener('Dictado detenido por seguridad.');
    });

    window.iasynDetenerDictadoClinico = () => detener('Dictado detenido.');

    /* 2.32.0: si quedó un dictado sin guardar (la página se cerró dictando), se ofrece recuperarlo. */
    setInterval(revisarRespaldo, 2500);
    /* Alias temporal de compatibilidad para integraciones heredadas. */
    window.auroDetenerDictadoClinico = window.iasynDetenerDictadoClinico;
  }

  function revisarRespaldo(){
    try{
      if(state.listening || document.hidden) return;
      const at = idAtencion(); if(!at) return;
      const pref = RESPALDO + at + ':';
      for(let i = 0; i < localStorage.length; i++){
        const llave = localStorage.key(i) || '';
        if(llave.indexOf(RESPALDO) !== 0) continue;
        const r = leerRespaldo(llave);
        if(!r || !r.t || Date.now() - r.t > 3*24*3600*1000){ try{ localStorage.removeItem(llave); }catch(_e){} continue; }
        if(llave.indexOf(pref) !== 0) continue;                       /* de otra atención: no se muestra */
        const campo = document.getElementById(r.campo);
        if(!campo || !esVisible(campo)) continue;
        if(String(campo.value || '').trim() === String(r.texto || '').trim()) continue;   /* ya está en el campo */
        const idCaja = 'iasynDictadoRecuperar232_' + r.campo;
        if(document.getElementById(idCaja)) continue;
        const caja = document.createElement('div');
        caja.id = idCaja;
        caja.style.cssText = 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0;padding:7px 12px;border-radius:999px;background:#fff7e6;border:1px solid #f5c26b;font-size:12.5px;color:#7a4b00;font-weight:650';
        const hora = new Date(r.t).toLocaleTimeString('es-EC',{hour:'2-digit',minute:'2-digit'});
        const aviso = document.createElement('span'); aviso.textContent = '⚠ Hay un dictado de las ' + hora + ' que no se guardó.';
        const si = document.createElement('button'); si.type = 'button'; si.textContent = 'Recuperar dictado';
        si.style.cssText = 'border:0;border-radius:999px;padding:4px 12px;background:#0f766e;color:#fff;font-weight:700;cursor:pointer';
        const no = document.createElement('button'); no.type = 'button'; no.textContent = 'Descartar';
        no.style.cssText = 'border:1px solid #d0d5dd;border-radius:999px;padding:4px 12px;background:#fff;color:#344054;cursor:pointer';
        caja.append(aviso, si, no);
        campo.insertAdjacentElement('beforebegin', caja);
        si.onclick = () => {
          campo.value = r.texto; caja.remove();
          dejarEscrito(campo, '✓ Dictado recuperado · aún sin guardar. Pulse «Guardar historia» o «Actualizar historia».');
        };
        no.onclick = () => { try{ localStorage.removeItem(llave); }catch(_e){} caja.remove(); };
      }
    }catch(_e){}
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
