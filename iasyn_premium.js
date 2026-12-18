/* IASYN 2 · iasyn_premium.js 1.0.0 (18/12/2026) · adaptado de AUROSANAX auro_premium.js 1.1.0
 * Aspecto premium para Pediatría (avisos, casillas tipo cápsula, vacunas, dosis), Crecimiento (gráfico con franjas y
 * «Sin dato»), avisos de Ginecología y Mastología, y carnet de salud infantil impreso.
 * ANTIRREGRESIVO: no guarda, no lee el servidor, no cambia IDs ni la lógica de los módulos. No toca firma, receta ni certificado.
 * Solo agrega estilos, botones que llaman a funciones que ya existen y adornos visuales.
 * Interruptor: Configuración → «Módulos y avisos» (clave modulo_aspecto_premium).
 * FRENO: localStorage.setItem('iasyn_sin_premium','1') y recargar → todo queda como antes.
 */
(function(){
  'use strict';
  var VERSION = '1.0.0';
  if(window.IasynPremium) return;
  function arrancar(){
  var d = document;
  function $(id){ return d.getElementById(id); }
  function esc(v){ return String(v == null ? '' : v).replace(/[&<>"]/g, function(m){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]; }); }

  /* ---------- Estilos ---------- */
  var CSS = [
    /* Aviso premium común */
    '.aup-av{display:flex!important;align-items:center;gap:14px;border-radius:16px!important;padding:13px 15px!important;position:relative;overflow:hidden;border:1px solid;flex-wrap:wrap;font-weight:400!important}',
    '.aup-av:not(.show){display:none!important}',
    '.aup-av:before{content:"";position:absolute;left:0;top:0;bottom:0;width:5px}',
    '.aup-i{flex:0 0 40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:18px;color:#fff}',
    '.aup-t{flex:1 1 220px;min-width:0}.aup-t b{display:block;font-size:14px;margin-bottom:2px}.aup-t span{color:#6b7280;font-size:12.5px;line-height:1.4;display:block}',
    '.aup-b{margin-left:auto;height:34px;padding:0 14px;border-radius:11px;font-weight:700;font-size:12.5px;border:0;color:#fff;cursor:pointer;white-space:nowrap}',
    '.aup-vino{background:linear-gradient(135deg,#fdf4f9,#fff 60%)!important;border-color:#f1d5e5!important}.aup-vino:before,.aup-vino .aup-i,.aup-vino .aup-b{background:linear-gradient(135deg,#8b1e5a,#c23b83)}.aup-vino b{color:#3b0a26}',
    '.aup-azul{background:linear-gradient(135deg,#eff6ff,#fff 60%)!important;border-color:#bfdbfe!important}.aup-azul:before,.aup-azul .aup-i,.aup-azul .aup-b{background:linear-gradient(135deg,#1d4ed8,#60a5fa)}.aup-azul b{color:#1e3a8a}',
    '.aup-nar{background:linear-gradient(135deg,#fff7ed,#fff 60%)!important;border-color:#fed7aa!important}.aup-nar:before,.aup-nar .aup-i,.aup-nar .aup-b{background:linear-gradient(135deg,#ea580c,#fb923c)}.aup-nar b{color:#7c2d12}',
    '@media(max-width:560px){.aup-b{width:100%;margin-left:0}}',
    '#btnIniciarAtencion.auro-resalta{animation:aupResalta 1.2s ease 2;box-shadow:0 0 0 4px rgba(194,59,131,.35)}@keyframes aupResalta{50%{box-shadow:0 0 0 9px rgba(194,59,131,.15)}}',
    /* Pediatría: espacio para la barra de abajo */
    '#pediatria .ped-shell{padding-bottom:26px!important}#pediatria .ped-barra{margin-top:6px}',
    /* Rejilla de 2 columnas simétrica (representante, alimentación) */
    '#pediatria .aup-g2{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 14px;margin:0!important}',
    '#pediatria .aup-g2>[class*="col-"]{width:auto!important;max-width:none!important;padding:0!important;margin:0!important;flex:none!important}',
    '#pediatria .aup-g2>.aup-ancho{grid-column:1/-1}',
    '@media(max-width:560px){#pediatria .aup-g2{grid-template-columns:1fr}}',
    /* Casillas tipo cápsula (desarrollo, AIEPI) */
    '#pediatria .ped-check{min-height:44px;transition:background .18s,border-color .18s;cursor:pointer}',
    '#pediatria .ped-check:has(input:checked){background:#f0fdfa;border-color:#5eead4;color:#134e4a;font-weight:650}',
    '#pediatria .aup-aiepi .ped-check:has(input:checked){background:#fef2f2;border-color:#fca5a5;color:#991b1b}',
    '#pediatria .aup-aiepi .ped-check:has(input:checked) input{accent-color:#dc2626}',
    '#pediatria .aup-aiepi.aup-roja{border-color:#fca5a5;box-shadow:0 0 0 3px rgba(220,38,38,.08)}',
    '#pediatria #pedAlertaPeligro.show{display:flex!important;align-items:center;gap:8px;background:linear-gradient(135deg,#fef2f2,#fff);border-left:5px solid #dc2626}',
    /* ¿Vacunas al día? en botones */
    '#pediatria .aup-seg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}',
    '#pediatria .aup-seg button{height:34px;border-radius:11px;border:1px solid #cbd5e1;background:#fff;font-weight:700;font-size:12.5px;color:#334155;padding:0 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#pediatria .aup-seg button.on{color:#fff;border-color:transparent}',
    '#pediatria .aup-seg button.on[data-v="Sí, completas para la edad"]{background:#15803d}#pediatria .aup-seg button.on[data-v="Incompletas"]{background:#ea580c}#pediatria .aup-seg button.on[data-v="No trae carné"]{background:#64748b}#pediatria .aup-seg button.on[data-v=""]{background:#94a3b8}',
    '#pediatria .aup-oculto{position:absolute!important;width:1px!important;height:1px!important;opacity:0!important;pointer-events:none!important}',
    '@media(max-width:560px){#pediatria .aup-seg{grid-template-columns:repeat(2,minmax(0,1fr))}}',
    /* Tabla de vacunas vacía y botones 2×2 */
    '#pediatria .aup-vacia{border:1px dashed #cbd5e1;border-radius:14px;padding:14px;text-align:center;color:#64748b;font-size:13px;background:#f8fafc;margin-top:6px}',
    '#pediatria .aup-vacbtns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}',
    '#pediatria .aup-vacbtns .ped-soft{height:34px;padding:0 10px!important;margin:0!important;width:100%;display:flex;align-items:center;justify-content:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '@media(max-width:420px){#pediatria .aup-vacbtns{grid-template-columns:1fr}}',
    /* Esquema MSP y controles */
    '#pediatria .aup-pill{display:inline-block;border-radius:99px;padding:2px 10px;font-size:11.5px;font-weight:700}',
    '#pediatria .aup-ok{background:#dcfce7;color:#166534}#pediatria .aup-no{background:#fee2e2;color:#991b1b}#pediatria .aup-prox{background:#e0f2fe;color:#075985}',
    '#pediatria .aup-resumen{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}',
    '#pediatria .aup-linea{list-style:none;padding:0 0 0 18px;margin:8px 0;border-left:2px solid #a5f3fc}',
    '#pediatria .aup-linea li{position:relative;padding:4px 0 8px 6px;font-size:13px}',
    '#pediatria .aup-linea li:before{content:"";position:absolute;left:-25px;top:8px;width:12px;height:12px;border-radius:50%;background:#0e7490;box-shadow:0 0 0 3px #ecfeff}',
    /* Dosis: buscador y falta el peso */
    '#pediatria .aup-busca{height:34px;border:1px solid #cbd5e1;border-radius:11px;padding:0 12px;width:100%;margin-bottom:6px;font-size:13px}',
    '#pediatria .aup-falta{display:none;margin-top:8px}#pediatria .aup-falta.show{display:flex!important}',
    /* Consentimientos del niño alineados */
    '#pediatria .pdoc-fila{display:grid!important;grid-template-columns:minmax(0,1fr) auto auto;align-items:center}',
    '#pediatria .pdoc-fila .pdoc-btn{height:34px;min-width:132px}',
    '@media(max-width:560px){#pediatria .pdoc-fila{grid-template-columns:1fr}#pediatria .pdoc-fila .pdoc-btn{width:100%}}',
    /* 1.1.0 · Paneles élite */
    '#pediatria .ped-panel{background:linear-gradient(160deg,#fff,#fbfdff 60%,#fdf8fc);border-color:#e6e9f2;box-shadow:0 10px 26px rgba(15,23,42,.05),inset 0 1px 0 #fff;transition:box-shadow .2s}',
    '#pediatria .ped-panel:focus-within{box-shadow:0 14px 34px rgba(14,116,144,.12);border-color:#a5f3fc}',
    '#pediatria .ped-title{font-size:15px}',
    '#pediatria .ped-title>i:first-child{width:30px;height:30px;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#ecfeff,#cffafe);color:#0e7490;box-shadow:0 4px 10px rgba(14,116,144,.12)}',
    '#pediatria .aup-aiepi .ped-title>i:first-child{background:linear-gradient(135deg,#fef2f2,#fee2e2);color:#dc2626}',
    '#pediatria .form-control,#pediatria .form-select{border-radius:12px;border-color:#dbe1ea}',
    '#pediatria .form-control:focus,#pediatria .form-select:focus{border-color:#22d3ee;box-shadow:0 0 0 3px rgba(34,211,238,.18)}',
    '#pediatria textarea.form-control{min-height:84px}',
    '#pediatria .ped-z .ped-item{text-align:center;border-radius:16px;background:#f8fafc;box-shadow:inset 0 1px 0 #fff;transition:background .2s}',
    '#pediatria .ped-z .ped-item b{display:block;margin-top:4px}',
    '#pediatria .ped-z .ped-item.aup-sin b{font-size:0!important}',
    '#pediatria .ped-z .ped-item.aup-sin b:after{content:"Sin dato";display:inline-block;font-size:11.5px;font-weight:700;color:#64748b;background:#e2e8f0;border-radius:99px;padding:3px 12px}',
    '#pediatria .ped-z .ped-item.normal{background:#f0fdf4;border-color:#bbf7d0}#pediatria .ped-z .ped-item.alto{background:#fff7ed;border-color:#fed7aa}#pediatria .ped-z .ped-item.bajo{background:#fef2f2;border-color:#fecaca}',
    '#pediatria .aup-graf{position:relative;background:linear-gradient(160deg,#fff,#f5fbff 55%,#fdf4fb);border:1px solid #e0e7ff;border-radius:20px;padding:12px 14px 8px;box-shadow:0 16px 36px rgba(14,116,144,.10),inset 0 1px 0 #fff}',
    '#pediatria .aup-graf .ped-chart{border:0!important;background:transparent!important;border-radius:0}',
    '#pediatria .aup-graf-hd{display:flex;align-items:center;gap:8px;font-weight:800;font-size:13.5px;color:#0f172a;margin-bottom:4px;flex-wrap:wrap}',
    '#pediatria .aup-graf-hd .aup-leg{margin-left:auto;display:flex;gap:6px;flex-wrap:wrap}',
    '#pediatria .aup-leg span{border-radius:99px;padding:3px 10px;font-size:11px;font-weight:700;background:#fff;border:1px solid #e5e7eb;display:inline-flex;align-items:center;gap:5px}',
    '#pediatria .aup-leg i{width:9px;height:9px;border-radius:50%;display:inline-block}',
    '#pediatria .aup-vacio{position:absolute;left:50%;top:54%;transform:translate(-50%,-50%);background:rgba(255,255,255,.94);border:1px solid #e2e8f0;border-radius:16px;padding:12px 18px;text-align:center;box-shadow:0 10px 24px rgba(15,23,42,.08);max-width:86%}',
    '#pediatria .aup-vacio b{display:block;color:#334155;font-size:13.5px}#pediatria .aup-vacio span{font-size:12px;color:#64748b}',
    '#pediatria .aup-graf.aup-graf-vacio .ped-chart{opacity:.55}',
    '#pediatria .aup-graf .ped-muted{display:none}',
    '#pediatria .aup-graf-pie{display:flex;gap:12px;flex-wrap:wrap;font-size:11px;color:#64748b;margin-top:2px}',
    '#pediatria .aup-graf-pie span:before{content:"";display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px;background:var(--c)}',
    /* Examen físico: nota en tarjeta gris */
    '#hc_examen .alert.alert-info[role="note"]{background:#f8fafc!important;border:1px solid #e2e8f0!important;border-left:4px solid #94a3b8!important;color:#475569!important;border-radius:12px!important}'
  ].join('\n');

  function estilos(){
    if($('iasynPremiumCSS')) return;
    var s = d.createElement('style'); s.id = 'iasynPremiumCSS'; s.textContent = CSS; d.head.appendChild(s);
  }

  /* ---------- Acciones (usan funciones que ya existen) ---------- */
  function irIniciarAtencion(){
    try{
      var b = d.querySelector('[onclick^="showScreen(\'historia\', this)"]');
      if(typeof window.showScreen === 'function') window.showScreen('historia', b || null);
      setTimeout(function(){
        var box = $('auroAtencionesBox'), bt = $('btnIniciarAtencion');
        if(box) box.scrollIntoView({behavior:'smooth', block:'center'});
        if(bt){ bt.classList.add('auro-resalta'); setTimeout(function(){ bt.classList.remove('auro-resalta'); }, 2600); }
      }, 350);
    }catch(_e){}
  }
  function irFicha(){
    try{ var b = d.querySelector('[onclick^="showScreen(\'pacientes\', this)"]'); if(typeof window.showScreen === 'function') window.showScreen('pacientes', b || null); }catch(_e){}
  }
  function nombrePaciente(){
    try{ var p = typeof window.getPacienteActivo === 'function' ? window.getPacienteActivo() : null;
      if(p) return String(p.nombre_completo || [p.nombres, p.apellidos].filter(Boolean).join(' ') || '').trim(); }catch(_e){}
    return '';
  }

  function hacerAviso(el, tono, ico, titulo, texto, boton, accion){
    if(!el) return;
    var firma = tono + '|' + titulo + '|' + texto;
    if(el.getAttribute('data-aup') === firma && el.querySelector('.aup-t')) return;
    el.classList.add('aup-av', 'aup-' + tono);
    el.innerHTML = '<div class="aup-i">' + ico + '</div><div class="aup-t"><b>' + esc(titulo) + '</b><span>' + esc(texto) + '</span></div>' +
      (boton ? '<button type="button" class="aup-b">' + esc(boton) + '</button>' : '');
    el.setAttribute('data-aup', firma);
    var b = el.querySelector('.aup-b'); if(b) b.addEventListener('click', accion);
  }

  /* ---------- Pediatría ---------- */
  function panelCon(id){ var e = $(id); return e ? e.closest('.ped-panel') : null; }

  function pediatria(){
    var sec = $('pediatria'); if(!sec || !sec.querySelector('.ped-shell')) return;
    var nom = nombrePaciente();
    hacerAviso($('pedAlertaAtencion'), 'vino', '▶', nom ? 'Inicie una atención para ' + nom : 'Seleccione un paciente e inicie una atención',
      'Pediatría se registra por atención. Pulse «Iniciar» en el historial de atenciones.', 'Iniciar atención', irIniciarAtencion);
    hacerAviso($('pedAlertaAdulto'), 'azul', 'ℹ', 'Este paciente es adulto (18 años o más)',
      'Pediatría no aplica. Registre la consulta en los demás módulos; lo ya guardado no cambia.', '', null);
    var nui = $('pedAlertaDocumento');
    if(nui && !nui.querySelector('.aup-t')){
      var original = (nui.textContent || '').trim();
      var plazo = (original.match(/\(([^)]*)\)\.?$/) || [])[1] || '';
      nui.removeAttribute('data-aup');
      hacerAviso(nui, 'nar', '🪪', 'Falta el número de identidad (NUI)', 'Complételo en la ficha del paciente' + (plazo ? ' · ' + plazo : '') + '.', 'Ir a la ficha', irFicha);
    }

    // Representante y alimentación en 2 columnas simétricas
    [['pedRepNombres', ['pedAcompNombre', 'pedAcompParentesco']], ['pedLactancia', ['pedAlimentacionNota']]].forEach(function(par){
      var p = panelCon(par[0]); if(!p) return; var row = p.querySelector('.row.g-3'); if(!row || row.classList.contains('aup-g2')) return;
      row.classList.add('aup-g2');
      par[1].forEach(function(id){ var c = $(id); c = c && c.closest('[class*="col-"]'); if(c && par[0] === 'pedLactancia') c.classList.add('aup-ancho'); });
    });

    // AIEPI en rojo cuando hay signos
    var aiepi = panelCon('pedAlertaPeligro');
    if(aiepi){ aiepi.classList.add('aup-aiepi'); aiepi.classList.toggle('aup-roja', !!aiepi.querySelector('input[type=checkbox]:checked')); }

    // ¿Vacunas al día? con 4 botones (el select original sigue siendo el que guarda)
    var s = $('pedVacunasAlDia');
    if(s && !$('aupSegVac')){
      var seg = d.createElement('div'); seg.className = 'aup-seg'; seg.id = 'aupSegVac';
      [['Sí, completas para la edad', 'Completas'], ['Incompletas', 'Incompletas'], ['No trae carné', 'No trae carné'], ['', 'Sin dato']].forEach(function(o){
        var b = d.createElement('button'); b.type = 'button'; b.setAttribute('data-v', o[0]); b.textContent = o[1];
        b.addEventListener('click', function(){ if(s.disabled) return; s.value = o[0]; s.dispatchEvent(new Event('change', {bubbles:true})); sincronizarSeg(); });
        seg.appendChild(b);
      });
      s.classList.add('aup-oculto'); s.setAttribute('tabindex', '-1');
      s.insertAdjacentElement('afterend', seg);
      var col = s.closest('[class*="col-"]'); if(col){ col.className = col.className.replace(/col-md-\d+/, 'col-md-12'); }
    }
    sincronizarSeg();

    // Tabla de vacunas vacía
    var tb = $('pedVacunasBody');
    if(tb){
      var scroll = tb.closest('.ped-tabla-scroll'), vac = $('aupVacVacia');
      if(!vac && scroll){ vac = d.createElement('div'); vac.id = 'aupVacVacia'; vac.className = 'aup-vacia'; vac.textContent = 'Sin vacunas registradas en esta atención. Use «Agregar vacuna» si se aplicó o registró una hoy.'; scroll.insertAdjacentElement('afterend', vac); }
      var vacia = !tb.querySelector('tr');
      if(scroll) scroll.style.display = vacia ? 'none' : '';
      if(vac) vac.style.display = vacia ? '' : 'none';
    }

    // Botones de vacunas en 2×2
    var bAg = $('pedBtnAgregarVacuna'), bCa = $('pedBtnCarnet'), bIm = $('pedBtnCarnetImprimir'), bWa = $('pedBtnCarnetWa');
    if(bAg && bCa && bIm && bWa && !$('aupVacBtns')){
      var g = d.createElement('div'); g.id = 'aupVacBtns'; g.className = 'aup-vacbtns';
      bAg.insertAdjacentElement('beforebegin', g);
      var vieja = bIm.parentElement;
      [bAg, bCa, bIm, bWa].forEach(function(b){ g.appendChild(b); });
      bAg.innerHTML = '<i class="bi bi-plus-lg me-1"></i>Agregar vacuna';
      bCa.innerHTML = '<i class="bi bi-card-checklist me-1"></i>Ver carnet';
      if(vieja && vieja.classList.contains('pdoc-acc') && !vieja.children.length) vieja.style.display = 'none';
      var caja = $('pedCarnet'); if(caja && caja.parentElement && caja.parentElement.contains(g) === false) caja.parentElement.style.marginTop = '0';
    }

    // Esquema MSP con colores y controles como línea de tiempo
    var car = $('pedCarnet');
    if(car && car.firstChild && !car.querySelector('[data-aup-car]')){
      var n = {ok:0, no:0, prox:0};
      car.querySelectorAll('td').forEach(function(td){
        var t = td.textContent;
        if(/^✅/.test(t)){ td.innerHTML = '<span class="aup-pill aup-ok">Registrada</span>'; n.ok++; }
        else if(/^⚠️/.test(t)){ td.innerHTML = '<span class="aup-pill aup-no">No registrada</span>'; n.no++; }
        else if(/^⏳/.test(t)){ td.innerHTML = '<span class="aup-pill aup-prox">Próxima</span>'; n.prox++; }
      });
      if(n.ok + n.no + n.prox){
        var tabla = Array.prototype.slice.call(car.querySelectorAll('table')).filter(function(t){ return t.querySelector('.aup-pill'); })[0];
        if(tabla){ var r = d.createElement('div'); r.className = 'aup-resumen';
          r.innerHTML = '<span class="aup-pill aup-ok">' + n.ok + ' registradas</span><span class="aup-pill aup-no">' + n.no + ' no registradas</span><span class="aup-pill aup-prox">' + n.prox + ' próximas</span>';
          tabla.insertAdjacentElement('beforebegin', r); }
      }
      car.querySelectorAll('ul').forEach(function(ul){ ul.classList.add('aup-linea'); });
      car.querySelectorAll('li, td').forEach(function(el){
        if(el.children.length && el.tagName === 'TD') return;
        var h = el.innerHTML, h2 = h.replace(/(\d{4})-(\d{2})-(\d{2})/g, '$3/$2/$1'); if(h !== h2) el.innerHTML = h2;
      });
      var marca = d.createElement('i'); marca.setAttribute('data-aup-car', '1'); marca.style.display = 'none'; car.appendChild(marca);
    }

    // Dosis: buscador y «Falta el peso»
    var sm = $('pedDosisMed');
    if(sm && !$('aupBuscaDosis')){
      var inp = d.createElement('input'); inp.id = 'aupBuscaDosis'; inp.className = 'aup-busca'; inp.type = 'search'; inp.placeholder = 'Buscar medicamento…';
      inp.addEventListener('input', function(){
        var q = inp.value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        Array.prototype.forEach.call(sm.options, function(o, i){ if(!i) return; var t = o.textContent.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); o.hidden = !!q && t.indexOf(q) < 0; });
        var vis = Array.prototype.filter.call(sm.options, function(o, i){ return i && !o.hidden; });
        if(q && vis.length === 1 && sm.value !== vis[0].value){ sm.value = vis[0].value; sm.dispatchEvent(new Event('change', {bubbles:true})); }
      });
      sm.insertAdjacentElement('beforebegin', inp);
    }
    var base = $('pedDosisBase');
    if(base){
      var f = $('aupFaltaPeso');
      if(!f){ f = d.createElement('div'); f.id = 'aupFaltaPeso'; f.className = 'aup-falta'; base.insertAdjacentElement('afterend', f);
        hacerAviso(f, 'nar', '⚖', 'Falta el peso', 'Regístrelo en Examen físico para calcular la dosis.', 'Ir a Examen físico', function(){ var b = $('pedBtnIrExamen'); if(b) b.click(); }); }
      f.classList.toggle('show', /^Sin peso/.test((base.textContent || '').trim()));
    }

    // Carnet impreso premium
    var bi = $('pedBtnCarnetImprimir');
    if(bi && !bi.getAttribute('data-aup')){ var orig = bi.onclick; bi.setAttribute('data-aup', '1');
      bi.onclick = function(ev){ try{ if(imprimirCarnetPremium()) return; }catch(e){ console.warn('[IasynPremium]', e); } if(typeof orig === 'function') return orig.call(bi, ev); }; }
  }

  /* ---------- 1.1.0 · Crecimiento ---------- */
  var SVGNS = 'http://www.w3.org/2000/svg';
  function crecimiento(){
    var av = $('pedAvisoMedidas'), bIr = $('pedBtnIrExamen');
    if(av && bIr && !av.querySelector('.aup-t')){
      av.classList.add('aup-av', 'aup-nar');
      var ico = d.createElement('div'); ico.className = 'aup-i'; ico.textContent = '⚖';
      var tx = d.createElement('div'); tx.className = 'aup-t'; tx.innerHTML = '<b>Faltan peso y talla</b><span>Regístrelos en Examen físico; el crecimiento se calcula solo.</span>';
      Array.prototype.slice.call(av.childNodes).forEach(function(n){ if(n !== bIr) av.removeChild(n); });
      av.insertBefore(tx, bIr); av.insertBefore(ico, tx);
      bIr.className = 'aup-b'; bIr.innerHTML = 'Ir a Examen físico';
    }
    d.querySelectorAll('#pediatria .ped-z .ped-item').forEach(function(it){
      var b = it.querySelector('b'); var t = b ? (b.textContent || '').trim() : '';
      var sin = !t || t === '—' || t === '-';
      if(it.classList.contains('aup-sin') !== sin) it.classList.toggle('aup-sin', sin);
    });
    var svg = $('pedGrafico'); if(!svg) return;
    var caja = svg.parentElement;
    if(caja && !caja.classList.contains('aup-graf')){
      caja.classList.add('aup-graf');
      var hd = d.createElement('div'); hd.className = 'aup-graf-hd';
      hd.innerHTML = '📈 Evolución del crecimiento<span class="aup-leg"><span><i style="background:#0e7490"></i>Peso/edad</span><span><i style="background:#a855f7"></i>Talla/edad</span></span>';
      caja.insertBefore(hd, svg);
      var pie = d.createElement('div'); pie.className = 'aup-graf-pie';
      pie.innerHTML = '<span style="--c:#bbf7d0">Normal (−2 a +2)</span><span style="--c:#fed7aa">Vigilar</span><span style="--c:#fecaca">Alerta</span><span style="--c:transparent;margin-left:auto">Puntuación z por consulta · decide el médico</span>';
      caja.appendChild(pie);
    }
    if(svg.querySelector('g.aup-franjas')) return;
    var y = function(z){ return 12 + (4 - z) / 8 * 180; };
    var g = d.createElementNS(SVGNS, 'g'); g.setAttribute('class', 'aup-franjas');
    g.innerHTML = '<defs><linearGradient id="aupV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dcfce7"/><stop offset=".5" stop-color="#f0fdf4"/><stop offset="1" stop-color="#dcfce7"/></linearGradient>' +
      '<filter id="aupSombra" x="-10%" y="-40%" width="120%" height="180%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-opacity=".25"/></filter></defs>' +
      '<rect x="40" y="' + y(4) + '" width="588" height="' + (y(3) - y(4)) + '" fill="#fee2e2"/>' +
      '<rect x="40" y="' + y(3) + '" width="588" height="' + (y(2) - y(3)) + '" fill="#fff7ed"/>' +
      '<rect x="40" y="' + y(2) + '" width="588" height="' + (y(-2) - y(2)) + '" fill="url(#aupV)"/>' +
      '<rect x="40" y="' + y(-2) + '" width="588" height="' + (y(-3) - y(-2)) + '" fill="#fff7ed"/>' +
      '<rect x="40" y="' + y(-3) + '" width="588" height="' + (y(-4) - y(-3)) + '" fill="#fee2e2"/>';
    var vieja = svg.querySelector('rect'); if(vieja && vieja.getAttribute('fill') === '#ecfeff') vieja.setAttribute('fill', 'transparent');
    svg.insertBefore(g, svg.firstChild);
    svg.querySelectorAll('polyline').forEach(function(pl){ pl.setAttribute('stroke-width', '3'); pl.setAttribute('stroke-linecap', 'round'); pl.setAttribute('stroke-linejoin', 'round'); pl.setAttribute('filter', 'url(#aupSombra)'); });
    svg.querySelectorAll(':scope > circle').forEach(function(c){
      var cy = parseFloat(c.getAttribute('cy'));
      if(cy > 200){ c.setAttribute('opacity', '0'); return; }
      var col = c.getAttribute('fill'), r = parseFloat(c.getAttribute('r'));
      if(r >= 5){ c.setAttribute('r', '6.5'); c.setAttribute('stroke', '#fff'); c.setAttribute('stroke-width', '3'); }
      else { c.setAttribute('fill', '#fff'); c.setAttribute('stroke', col); c.setAttribute('stroke-width', '2.5'); c.setAttribute('r', '4.2'); }
      c.setAttribute('filter', 'url(#aupSombra)');
    });
    var vacio = false;
    svg.querySelectorAll(':scope > text').forEach(function(t){
      var s = (t.textContent || '').trim();
      if(s === 'Peso/edad' || s === 'Talla/edad') t.setAttribute('opacity', '0');
      if(s === 'Sin mediciones todavía'){ t.setAttribute('opacity', '0'); vacio = true; }
    });
    if(caja){
      caja.classList.toggle('aup-graf-vacio', vacio);
      var tar = caja.querySelector('.aup-vacio');
      if(vacio && !tar){ tar = d.createElement('div'); tar.className = 'aup-vacio'; tar.innerHTML = '📏<b>Sin mediciones todavía</b><span>Se dibuja solo cuando registre peso y talla en Examen físico.</span>'; caja.appendChild(tar); }
      if(!vacio && tar) tar.remove();
    }
  }

  function sincronizarSeg(){
    var s = $('pedVacunasAlDia'), seg = $('aupSegVac'); if(!s || !seg) return;
    Array.prototype.forEach.call(seg.children, function(b){ b.classList.toggle('on', b.getAttribute('data-v') === s.value); b.disabled = s.disabled; });
  }

  /* ---------- Carnet impreso ---------- */
  function fechaCorta(v){ var m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(v || ''); }
  function imprimirCarnetPremium(){
    var P = window.AurosanaxPediatria; if(!P || typeof P.datosCarnet !== 'function') return false;
    var x = P.datosCarnet(); if(!x || typeof x.anios !== 'number' || x.anios >= 18) return false;
    var cfgO = window.auroConfiguracionCentro || {}, cfg = cfgO.datos && typeof cfgO.datos === 'object' ? cfgO.datos : cfgO;
    var c1 = (getComputedStyle(d.documentElement).getPropertyValue('--iasyn-c1') || '').trim() || '#8b1e5a';
    var vac = x.vacunas || [], ctr = x.controles || [], rep = x.representante || {};
    var v = window.open('', '_blank'); if(!v) return false;
    var filasV = vac.length ? vac.map(function(a){ return '<tr><td><b>' + esc(a.vacuna) + '</b></td><td>' + esc(a.dosis) + '</td><td>' + esc(fechaCorta(a.fecha)) + '</td><td>' + esc(a.lote) + '</td><td>' + esc(a.lugar) + '</td></tr>'; }).join('') : '<tr><td colspan="5" class="vacio">Sin vacunas registradas</td></tr>';
    var linea = ctr.length ? ctr.map(function(k){ return '<li><b>' + esc(fechaCorta(k.fecha)) + '</b> · consulta ' + esc(k.consulta || '—') + (k.edad ? ' · ' + esc(k.edad) : '') + (k.estado_nutricional ? '<br><small>' + esc(k.estado_nutricional) + (k.perimetro_cefalico_cm ? ' · PC ' + esc(k.perimetro_cefalico_cm) + ' cm' : '') + '</small>' : '') + '</li>'; }).join('') : '<li>Sin controles registrados</li>';
    v.document.write('<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>Carnet de salud infantil</title><style>' +
      '@page{size:A4;margin:14mm}body{font-family:Inter,Arial,sans-serif;color:#1f2937;margin:0;padding:24px 30px}' +
      '.cab{display:flex;align-items:center;gap:14px;padding-bottom:12px;border-bottom:3px solid ' + c1 + '}.cab img{max-height:54px;max-width:150px;object-fit:contain}.cab b{font-size:16px;display:block}.cab small{color:#64748b}' +
      'h1{font-size:18px;letter-spacing:.5px;color:' + c1 + ';text-align:center;margin:16px 0 12px}' +
      '.datos{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px}.datos div{border:1px solid #e5e7eb;border-radius:12px;padding:8px 10px}.datos small{display:block;color:#64748b;font-size:9.5px;text-transform:uppercase;font-weight:800;letter-spacing:.4px}.datos b{font-size:12.5px}' +
      'h2{font-size:13px;margin:16px 0 6px;color:' + c1 + ';text-transform:uppercase;letter-spacing:.4px}' +
      'table{width:100%;border-collapse:separate;border-spacing:0;font-size:12px;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden}th{background:#f8fafc;text-align:left;font-size:10px;text-transform:uppercase;color:#64748b;padding:7px 9px}td{padding:7px 9px;border-top:1px solid #f1f5f9}td.vacio{text-align:center;color:#94a3b8}' +
      'ul{list-style:none;padding:0 0 0 18px;margin:6px 0;border-left:2px solid ' + c1 + '}li{position:relative;padding:3px 0 9px 8px;font-size:12px}li:before{content:"";position:absolute;left:-25px;top:6px;width:11px;height:11px;border-radius:50%;background:' + c1 + '}li small{color:#64748b}' +
      '.chip{display:inline-block;border-radius:99px;padding:3px 12px;font-size:11.5px;font-weight:700;background:#f1f5f9}' +
      '.firma{margin-top:40px;display:flex;justify-content:flex-end}.firma div{width:260px;text-align:center;border-top:1px solid #334155;padding-top:5px;font-size:11.5px}' +
      '.pie{margin-top:22px;text-align:center;color:#94a3b8;font-size:10px}@media print{.noimp{display:none}}' +
      '</style></head><body>' +
      '<div class="cab">' + (cfg.logo_url ? '<img src="' + esc(cfg.logo_url) + '" alt="">' : '') + '<div><b>' + esc(cfg.nombre_clinica || '') + '</b><small>' + esc([cfg.direccion_clinica, (cfg.ciudad_clinica && cfg.direccion_clinica && String(cfg.direccion_clinica).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').indexOf(String(cfg.ciudad_clinica).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')) !== -1) ? '' : cfg.ciudad_clinica, cfg.telefono_clinica].filter(Boolean).join(' · ')) + '</small></div></div>' +
      '<h1>CARNET DE SALUD INFANTIL</h1>' +
      '<div class="datos"><div><small>Paciente</small><b>' + esc(x.paciente.nombre) + '</b></div><div><small>Cédula / NUI</small><b>' + esc(x.paciente.documento || 'En trámite') + '</b></div><div><small>Nacimiento</small><b>' + esc(fechaCorta(x.paciente.fecha_nacimiento)) + '</b></div>' +
      '<div><small>Edad</small><b>' + esc(x.edad) + '</b></div><div><small>Etapa</small><b>' + esc(x.etapa) + '</b></div><div><small>Representante</small><b>' + esc(rep.nombre || '—') + (rep.parentesco ? ' (' + esc(rep.parentesco) + ')' : '') + '</b></div></div>' +
      '<h2>Vacunas</h2><table><thead><tr><th>Vacuna</th><th>Dosis</th><th>Fecha</th><th>Lote</th><th>Dónde</th></tr></thead><tbody>' + filasV + '</tbody></table>' +
      (x.vacunas_al_dia ? '<p><span class="chip">¿Vacunas al día? ' + esc(x.vacunas_al_dia) + '</span></p>' : '') +
      '<h2>Controles</h2><ul>' + linea + '</ul>' +
      (x.proximo_control ? '<p><span class="chip">Próximo control: ' + esc(fechaCorta(x.proximo_control)) + '</span></p>' : '') +
      '<div class="firma"><div>' + esc((x.atencion && x.atencion.medico) || 'Médico tratante') + '<br>Firma y sello</div></div>' +
      '<div class="pie">Documento clínico confidencial · ' + esc(cfg.nombre_clinica || '') + '</div>' +
      '<p class="noimp" style="text-align:center"><button onclick="print()" style="height:34px;padding:0 18px;border-radius:11px;border:0;background:' + c1 + ';color:#fff;font-weight:700">Imprimir / Guardar PDF</button></p>' +
      '</body></html>');
    v.document.close();
    return true;
  }

  /* ---------- Ginecología, Mastología y nota antigua de Consentimientos ---------- */
  function otros(){
    var nom = nombrePaciente();
    hacerAviso($('ginAlertaAtencion'), 'vino', '▶', nom ? 'Inicie una atención para ' + nom : 'Seleccione una paciente e inicie una atención',
      'Ginecología se registra por atención. Pulse «Iniciar» en el historial de atenciones.', 'Iniciar atención', irIniciarAtencion);
    hacerAviso($('masAlertaAtencion'), 'vino', '▶', nom ? 'Inicie una atención para ' + nom : 'Seleccione una paciente e inicie una atención',
      'Mastología se registra por atención. Pulse «Iniciar» en el historial de atenciones.', 'Iniciar atención', irIniciarAtencion);
    var notas = d.querySelectorAll('.sheet-note');
    for(var i = 0; i < notas.length; i++){ if(/Apps Script/.test(notas[i].textContent) && notas[i].style.display !== 'none') notas[i].style.display = 'none'; }
  }

  /* ---------- Arranque ---------- */
  var pendiente = false;
  function refrescar(){
    if(pendiente) return; pendiente = true;
    setTimeout(function(){ pendiente = false;
      try{ obs.disconnect(); pediatria(); try{ crecimiento(); }catch(e2){ console.warn('[IasynPremium]', e2); } otros(); }catch(e){ console.warn('[IasynPremium]', e); }
      finally{ try{ obs.observe(d.body, {childList:true, subtree:true}); }catch(_e){} }
    }, 120);
  }
  var obs = new MutationObserver(refrescar);
  function iniciar(){
    estilos();
    obs.observe(d.body, {childList:true, subtree:true});
    d.addEventListener('change', function(ev){ var t = ev.target; if(t && t.closest && t.closest('#pediatria')){ sincronizarSeg(); var a = d.querySelector('#pediatria .aup-aiepi'); if(a) a.classList.toggle('aup-roja', !!a.querySelector('input[type=checkbox]:checked')); } }, true);
    setInterval(function(){ if($('aupSegVac')) sincronizarSeg(); }, 800);
    refrescar();
  }
  if(d.readyState === 'loading') d.addEventListener('DOMContentLoaded', iniciar); else iniciar();
  window.IasynPremium = {version: VERSION};
  }
  if(window.iasynInterruptor) window.iasynInterruptor.cuando('modulo_aspecto_premium','iasyn_sin_premium',arrancar);
  else { try{ if(localStorage.getItem('iasyn_sin_premium')!=='1') arrancar(); }catch(_e){} }
})();
