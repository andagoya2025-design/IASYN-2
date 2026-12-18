/* ============================================================
   IASYN 2 · receta_especial.js · 1.0.0 (18/12/2026)
   Aviso SUAVE de «receta especial» (psicotrópicos y estupefacientes, AM 00025-2020).
   - Si en Receta o en el Plan se escribe un medicamento de la lista, sale una franja amarilla debajo del campo.
   - Solo pantalla: NO se imprime, NO bloquea, NO cambia la receta ni el PDF, NO toca firma, NO envuelve funciones de guardar.
   - Lista editable en Configuración (clave receta_especial_lista; «NINGUNO» la apaga). La lista por defecto es BASE POR VALIDAR por la médica.
   - Adaptado de AUROSANAX receta_premium.js (solo la parte del aviso; sin tarjetas nuevas en la receta).
   Interruptor: Configuración → «Módulos y avisos» (clave modulo_aviso_receta_especial).
   Freno: localStorage iasyn_sin_receta_especial = 1. Para quitarlo: borrar su línea en index.html.
   ============================================================ */
(function () {
  'use strict';
  if (window.iasynRecetaEspecial) return;

  function arrancar() {
    var LISTA_DEFECTO = ['alprazolam', 'bromazepam', 'clobazam', 'clonazepam', 'diazepam', 'lorazepam', 'midazolam', 'fenobarbital',
      'zolpidem', 'metilfenidato', 'morfina', 'fentanilo', 'oxicodona', 'metadona', 'codeína', 'petidina', 'meperidina',
      'buprenorfina', 'hidromorfona', 'tapentadol', 'ketamina'];
    function txt(v) { return String(v == null ? '' : v).trim(); }
    function plano(v) { return txt(v).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
    function esc(v) { return txt(v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function cfg() { var c = window.auroConfiguracionCentro; return (c && typeof c === 'object' && !Array.isArray(c)) ? c : {}; }
    function lista() {
      var raw = txt(cfg().receta_especial_lista);
      if (!raw) return LISTA_DEFECTO.slice();
      if (raw.toUpperCase() === 'NINGUNO') return [];
      return raw.split(/[\n,;]+/).map(txt).filter(Boolean);
    }
    function encontrados(texto) {
      var t = ' ' + plano(texto).replace(/[^a-z0-9]+/g, ' ') + ' ';
      return lista().filter(function (n) {
        var p = plano(n).replace(/[^a-z0-9]+/g, ' ').trim();
        return p && t.indexOf(' ' + p + ' ') >= 0;
      });
    }

    var css = document.createElement('style');
    css.id = 'iasyn-receta-especial-css';
    css.textContent =
      '.iasyn-esp-receta{margin:8px 0 2px;padding:9px 12px;border-radius:12px;background:#fff7ed;border:1px solid #fdba74;color:#9a3412;font-size:12.8px;line-height:1.45;display:flex;gap:9px;align-items:flex-start}' +
      '.iasyn-esp-receta i{color:#ea580c;font-size:15px;line-height:1.2}' +
      '.iasyn-esp-receta b{color:#7c2d12}' +
      '.iasyn-esp-receta[hidden]{display:none!important}' +
      '@media print{.iasyn-esp-receta{display:none!important}}';
    (document.head || document.documentElement).appendChild(css);

    function caja(id, ancla) {
      var b = document.getElementById(id);
      if (b) return b;
      if (!ancla || !ancla.parentNode) return null;
      b = document.createElement('div');
      b.id = id; b.className = 'iasyn-esp-receta'; b.hidden = true; b.setAttribute('role', 'status');
      ancla.insertAdjacentElement('afterend', b);
      return b;
    }
    function pintar(b, nombres) {
      if (!b) return;
      var f = nombres.join('|');
      if (b.getAttribute('data-f') === f) return;
      b.setAttribute('data-f', f);
      if (!nombres.length) { b.hidden = true; b.innerHTML = ''; return; }
      b.innerHTML = '<i class="bi bi-shield-exclamation"></i><div><b>Requiere receta especial (ACESS):</b> ' + nombres.map(esc).join(', ') +
        '. Es solo un aviso: no se imprime ni impide guardar.</div>';
      b.hidden = false;
    }
    function revisar() {
      var campo = document.getElementById('recMedicamento');
      if (campo) {
        var ancla = document.getElementById('iasynAvisoPresNinoReceta') || document.getElementById('iasynAvisosRecetaMed') ||
          (campo.parentNode && campo.parentNode.querySelector && campo.parentNode.querySelector('.form-text')) || campo;
        pintar(caja('iasynAvisoEspecialReceta', ancla), encontrados(campo.value));
      }
      var tabla = document.getElementById('hcMedicamentosTableBody');
      var env = tabla && tabla.closest ? tabla.closest('.table-responsive') : null;
      if (env) {
        var meds = Array.isArray(window.medicamentosPlanSeleccionados) ? window.medicamentosPlanSeleccionados : [];
        var texto = meds.map(function (m) { return txt(m && m.med); }).join('\n');
        var anc2 = document.getElementById('iasynAvisoPresNinoPlan') || document.getElementById('iasynAvisosPlanMed') || env;
        pintar(caja('iasynAvisoEspecialPlan', anc2), encontrados(texto));
      }
    }
    document.addEventListener('input', function (ev) { if (ev.target && ev.target.id === 'recMedicamento') { try { revisar(); } catch (_) {} } }, true);
    setInterval(function () { try { revisar(); } catch (_) {} }, 2500);
    window.iasynRecetaEspecial = { version: '1.0.0', encontrados: encontrados, lista: lista };
  }

  if (window.iasynInterruptor) window.iasynInterruptor.cuando('modulo_aviso_receta_especial', 'iasyn_sin_receta_especial', arrancar);
  else { try { if (localStorage.getItem('iasyn_sin_receta_especial') !== '1') arrancar(); } catch (_) {} }
})();
