/* ============================================================
   IASYN 2 · pediatria_arreglos.js · 1.0.0 (18/12/2026)
   Arreglo visual de Pediatría: la barra flotante «Guardar Pediatría» ocupa menos espacio y es un poco transparente
   (antes tapaba el contenido de Crecimiento al desplazarse; en el celular ocupaba mucho alto).
   SOLO ESTILO: no cambia botones, IDs, guardado ni lógica. Al llegar al final de la página la barra queda debajo del último panel.
   Freno: localStorage iasyn_sin_pediatria_arreglos = 1 (vuelve a la barra anterior). Para quitarlo: borrar su línea en index.html.
   ============================================================ */
(function () {
  'use strict';
  try { if (localStorage.getItem('iasyn_sin_pediatria_arreglos') === '1') return; } catch (_) {}
  if (document.getElementById('iasyn-ped-arreglos-css')) return;
  var s = document.createElement('style');
  s.id = 'iasyn-ped-arreglos-css';
  s.textContent =
    '#pediatria .ped-shell .ped-barra{padding:6px 12px;background:rgba(255,255,255,.93);box-shadow:0 8px 22px rgba(14,116,144,.13);gap:10px}' +
    '#pediatria .ped-shell .ped-barra-estado{font-size:12.5px}' +
    '#pediatria .ped-shell .ped-barra-botones button{min-height:36px;padding:6px 13px;font-size:13px;border-radius:12px}' +
    '#pediatria .ped-shell{padding-bottom:20px}' +
    '@media(max-width:760px){' +
      '#pediatria .ped-shell .ped-barra{flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:space-between;padding:6px 10px;bottom:6px;gap:5px}' +
      '#pediatria .ped-shell .ped-barra-estado{flex:1 1 100%;font-size:11.5px;line-height:1.2;text-align:center}' +
      '#pediatria .ped-shell .ped-barra-botones{flex:1 1 100%;flex-wrap:nowrap}' +
      '#pediatria .ped-shell .ped-barra-botones button{flex:1;padding:6px 8px;font-size:12.5px}' +
    '}';
  (document.head || document.documentElement).appendChild(s);
})();
