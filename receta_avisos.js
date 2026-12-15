/* ============================================================
   IASYN 2 · AVISOS SUAVES DE RECETA 1.0.0 (archivo nuevo, aparte) · 2.31.0
   Adaptado de AUROSANAX 1.14.5 (receta_premium.js, solo la parte A2).
   Solo AVISOS en la pantalla del médico. NO guarda datos, NO cambia la receta
   impresa ni el PDF, NO toca firma, voz ni Aura. Nunca bloquea nada.
   1) «Requiere receta especial» (psicotrópicos y estupefacientes, AM 00025-2020):
      lista editable en Configuración (clave receta_especial_lista; NINGUNO = apagado).
      La lista inicial DEBE validarla la doctora.
   2) «Escriba el nombre completo»: siglas conocidas en el nombre del medicamento
      (clave receta_abrev_lista, formato SIGLA=nombre completo, separadas por coma).
   Dónde sale: una línea pequeña bajo la tabla de medicamentos del Plan y bajo el
   campo «Medicamentos / receta» del módulo Recetas. Si no hay nada que avisar,
   no ocupa espacio. NO abre ventanas ni mensajes emergentes.
   El aviso «falta la vía» está en la misma tabla del Plan (plan.js).
   Interruptor general en Configuración (clave receta_avisos = SI | NO, por defecto SI).
   Freno sin publicar: localStorage iasyn_sin_receta_avisos = 1
   Para deshacer todo: quitar la línea de este archivo en index.html.
   ============================================================ */
(function () {
  'use strict';
  if (window.__iasynRecetaAvisos100) return;
  window.__iasynRecetaAvisos100 = true;
  try { if (localStorage.getItem('iasyn_sin_receta_avisos') === '1') return; } catch (_) {}

  var LISTA_ESPECIAL = [
    'alprazolam', 'bromazepam', 'clobazam', 'clonazepam', 'diazepam', 'lorazepam', 'midazolam', 'fenobarbital',
    'zolpidem', 'metilfenidato', 'morfina', 'fentanilo', 'oxicodona', 'metadona', 'codeína', 'petidina', 'meperidina',
    'buprenorfina', 'hidromorfona', 'tapentadol', 'ketamina'
  ];
  var ABREV_DEFECTO = 'AAS=ácido acetilsalicílico, ASA=ácido acetilsalicílico, HCTZ=hidroclorotiazida, MTX=metotrexato, TMP-SMX=trimetoprima/sulfametoxazol';

  function txt(v) { return String(v == null ? '' : v).trim(); }
  function plano(v) { return txt(v).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function esc(v) { return txt(v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function cfg() { var c = window.auroConfiguracionCentro; return (c && typeof c === 'object' && !Array.isArray(c)) ? c : {}; }
  function activo() { return txt(cfg().receta_avisos).toUpperCase() !== 'NO'; }

  function listaEspecial() {
    var raw = txt(cfg().receta_especial_lista);
    if (!raw) return LISTA_ESPECIAL.slice();
    if (raw.toUpperCase() === 'NINGUNO') return [];
    return raw.split(/[\n,;]+/).map(txt).filter(Boolean);
  }
  function listaAbrev() {
    var raw = txt(cfg().receta_abrev_lista) || ABREV_DEFECTO;
    if (raw.toUpperCase() === 'NINGUNO') return [];
    return raw.split(/[\n,;]+/).map(function (x) {
      var i = x.indexOf('=');
      return i > 0 ? { sigla: txt(x.slice(0, i)), nombre: txt(x.slice(i + 1)) } : null;
    }).filter(function (x) { return x && x.sigla && x.nombre; });
  }

  /* ---------- análisis (puro: solo lee texto) ---------- */
  function especialesEn(texto) {
    var t = ' ' + plano(texto).replace(/[^a-z0-9]+/g, ' ') + ' ';
    return listaEspecial().filter(function (n) {
      var p = plano(n).replace(/[^a-z0-9]+/g, ' ').trim();
      return p && t.indexOf(' ' + p + ' ') >= 0;
    });
  }
  function abreviaturasEn(texto) {
    var s = ' ' + txt(texto).replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9\-]+/g, ' ') + ' ';
    return listaAbrev().filter(function (a) {
      return s.indexOf(' ' + a.sigla + ' ') >= 0;
    });
  }
  function mensajes(texto) {
    var m = [];
    var esp = especialesEn(texto);
    if (esp.length) m.push('Requiere receta especial (ACESS): ' + esp.join(', ') + '. Solo aviso.');
    abreviaturasEn(texto).forEach(function (a) { m.push('Escriba el nombre completo: ' + a.sigla + ' → ' + a.nombre + '.'); });
    return { lineas: m, especiales: esp };
  }

  /* ---------- estilos: una línea suave, sin sombras ni animación ---------- */
  var css = document.createElement('style');
  css.id = 'iasyn-receta-avisos-css';
  css.textContent =
    '.iasyn-av{margin-top:8px;padding:7px 11px;border-radius:11px;border:1px solid #efe2bd;background:#fffaf0;color:#74561a;font-size:12.5px;line-height:1.4;font-weight:600}' +
    '.iasyn-av div+div{margin-top:3px}' +
    '.iasyn-av[hidden]{display:none!important}' +
    '#iasynRecetaAvisosCfg .raf-fila{padding:12px 0;border-top:1px solid #f1e4ec}' +
    '#iasynRecetaAvisosCfg .raf-fila:first-of-type{border-top:0}' +
    '#iasynRecetaAvisosCfg small{display:block;color:#6b7280;font-weight:500}';
  (document.head || document.documentElement).appendChild(css);

  function caja(id, ancla) {
    var b = document.getElementById(id);
    if (b) return b;
    if (!ancla || !ancla.parentNode) return null;
    b = document.createElement('div');
    b.id = id;
    b.className = 'iasyn-av';
    b.hidden = true;
    b.setAttribute('role', 'status');
    ancla.insertAdjacentElement('afterend', b);
    return b;
  }
  function pintar(b, lineas) {
    if (!b) return;
    var firma = lineas.join('|');
    if (b.getAttribute('data-f') === firma) return;
    b.setAttribute('data-f', firma);
    if (!lineas.length) { b.hidden = true; b.innerHTML = ''; return; }
    b.innerHTML = lineas.map(function (l) { return '<div>ⓘ ' + esc(l) + '</div>'; }).join('');
    b.hidden = false;
  }

  /* ---------- revisar ---------- */
  function textoPlan() {
    var meds = window.medicamentosPlanSeleccionados;
    if (!Array.isArray(meds)) return '';
    return meds.map(function (m) { return txt(m && m.med); }).filter(Boolean).join('\n');
  }
  function revisarPlan() {
    var tabla = document.getElementById('hcMedicamentosTableBody');
    var envoltura = tabla && tabla.closest ? tabla.closest('.table-responsive') : null;
    if (!envoltura) return;
    var b = caja('iasynAvisosPlanMed', envoltura);
    if (!activo()) { pintar(b, []); return; }
    var r = mensajes(textoPlan());
    pintar(b, r.lineas);
  }
  function revisarReceta() {
    var campo = document.getElementById('recMedicamento');
    if (!campo) return;
    var ancla = campo.parentNode && campo.parentNode.querySelector ? (campo.parentNode.querySelector('.form-text') || campo) : campo;
    var b = caja('iasynAvisosRecetaMed', ancla);
    if (!activo()) { pintar(b, []); return; }
    var r = mensajes(campo.value);
    pintar(b, r.lineas);
  }
  function revisar() { try { revisarPlan(); } catch (_) {} try { revisarReceta(); } catch (_) {} }

  /* Al repintar la tabla del Plan (lo que ya hace plan.js), se revisa una vez. */
  function envolverTabla() {
    var o = window.renderMedicamentosPlanTabla;
    if (typeof o !== 'function' || o.__iasynAvisos) return false;
    var w = function () {
      var r = o.apply(this, arguments);
      try { revisarPlan(); } catch (_) {}
      return r;
    };
    w.__iasynAvisos = true;
    window.renderMedicamentosPlanTabla = w;
    return true;
  }

  document.addEventListener('input', function (ev) {
    var t = ev.target;
    if (t && t.id === 'recMedicamento') revisarReceta();
  }, true);

  window.addEventListener('load', function () { envolverTabla(); revisar(); });
  /* Revisión liviana (compara firmas, no repinta si nada cambió): cubre cambios hechos por código. */
  var ultimaFirma = '';
  setInterval(function () {
    var c = document.getElementById('recMedicamento');
    var f = textoPlan() + '§' + (c ? c.value : '') + '§' + (activo() ? 'S' : 'N') + '§' + txt(cfg().receta_especial_lista) + txt(cfg().receta_abrev_lista);
    if (f === ultimaFirma) return;
    ultimaFirma = f;
    envolverTabla();
    revisar();
  }, 2500);

  window.iasynRecetaAvisos = { version: '1.0.0', mensajes: mensajes, activo: activo };

  /* ---------- tarjeta en Configuración (solo administrador) ---------- */
  function rol() {
    var claves = ['iasyn_seguridad_sesion', 'iasyn_seguridad_usuario', 'aurosanax_seguridad_sesion', 'aurosanax_seguridad_usuario'];
    for (var i = 0; i < claves.length; i++) {
      try {
        var o = JSON.parse(sessionStorage.getItem(claves[i]) || 'null');
        var r = txt(o && (o.rol || (o.usuario && o.usuario.rol))).toUpperCase();
        if (r) return r;
      } catch (_) {}
    }
    return '';
  }
  function api() { try { return txt((typeof API_URL !== 'undefined' && API_URL) || window.API_URL || ''); } catch (_) { return txt(window.API_URL || ''); } }
  function aviso(t, error) {
    if (typeof window.auroAvisoPremiumV1 === 'function') {
      window.auroAvisoPremiumV1(t, error ? { titulo: 'Receta', icono: '❌', color: '#b91c1c' } : undefined);
    }
  }
  async function guardar(clave, valor, descripcion, control) {
    control.disabled = true;
    try {
      var r = await fetch(api(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ accion: 'guardarConfiguracion', data: { clave: clave, valor: valor, descripcion: descripcion, modulo: 'recetas', tipo_dato: 'texto', estado: 'Activo' } })
      });
      var j = null; try { j = await r.json(); } catch (_) {}
      if (!j || j.success === false) throw new Error((j && j.message) || 'El servidor no confirmó el cambio.');
      if (!window.auroConfiguracionCentro || typeof window.auroConfiguracionCentro !== 'object') window.auroConfiguracionCentro = {};
      window.auroConfiguracionCentro[clave] = valor;
      aviso('Guardado. Queda así hasta que lo vuelvas a cambiar.');
    } catch (e) {
      aviso('No se guardó el cambio: ' + e.message, true);
    } finally {
      control.disabled = false;
      ultimaFirma = '';
    }
  }
  var pintadoCfg = false;
  function pintarCfg() {
    var pantalla = document.getElementById('configuracion');
    if (!pantalla) return;
    var box = document.getElementById('iasynRecetaAvisosCfg');
    if (rol() !== 'ADMINISTRADOR') { if (box) box.remove(); pintadoCfg = false; return; }
    if (box && pintadoCfg) return;
    if (!box) {
      box = document.createElement('div');
      box.id = 'iasynRecetaAvisosCfg';
      box.className = 'cardx p-4';
      box.style.marginTop = '16px';
      var ancla = document.getElementById('iasynAjustesPantallaCfg') || document.getElementById('auraErpCfg') || document.getElementById('auroModulosCard') || pantalla.querySelector('.cardx');
      if (ancla) ancla.insertAdjacentElement('afterend', box); else pantalla.appendChild(box);
    }
    pintadoCfg = true;
    box.innerHTML =
      '<h5 class="fw-bold mb-1"><i class="bi bi-prescription2 me-2"></i>Avisos de la receta</h5>' +
      '<p class="text-muted mb-2">Solo avisos en la pantalla del médico. No cambian la receta impresa ni bloquean nada.</p>' +
      '<div class="raf-fila"><b>Avisos de receta</b><small>Falta la vía, receta especial y nombres completos.</small>' +
      '<select class="form-select mt-2" id="rafSwitch" style="max-width:220px"><option value="SI"' + (activo() ? ' selected' : '') + '>Activados</option><option value="NO"' + (activo() ? '' : ' selected') + '>Apagados</option></select></div>' +
      '<div class="raf-fila"><b>Medicamentos de receta especial</b><small>Psicotrópicos y estupefacientes (AM 00025-2020). Uno por línea o separados por coma. Escriba NINGUNO para apagar este aviso. La lista inicial debe validarla la doctora.</small>' +
      '<textarea class="form-control mt-2" rows="4" id="rafEsp"></textarea><button type="button" class="btn-soft mt-2" id="rafEspBtn">Guardar lista</button></div>' +
      '<div class="raf-fila"><b>Siglas que piden nombre completo</b><small>Formato SIGLA=nombre completo, separadas por coma. Escriba NINGUNO para apagar este aviso.</small>' +
      '<textarea class="form-control mt-2" rows="3" id="rafAbr"></textarea><button type="button" class="btn-soft mt-2" id="rafAbrBtn">Guardar siglas</button></div>';
    box.querySelector('#rafEsp').value = txt(cfg().receta_especial_lista) || LISTA_ESPECIAL.join(', ');
    box.querySelector('#rafAbr').value = txt(cfg().receta_abrev_lista) || ABREV_DEFECTO;
    box.querySelector('#rafSwitch').onchange = function () { guardar('receta_avisos', this.value, 'Avisos suaves de receta (SI o NO)', this); };
    box.querySelector('#rafEspBtn').onclick = function () { guardar('receta_especial_lista', txt(box.querySelector('#rafEsp').value), 'Medicamentos de receta especial', this); };
    box.querySelector('#rafAbrBtn').onclick = function () { guardar('receta_abrev_lista', txt(box.querySelector('#rafAbr').value), 'Siglas que piden nombre completo', this); };
  }
  setInterval(pintarCfg, 2500);
})();
