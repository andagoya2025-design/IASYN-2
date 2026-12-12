/* ============================================================================
   IASYN 2 · 2.28.1 · INFORME IMPRESO (A4 / Carta) · mejoras de AUROSANAX 1.13.1-1.13.3
   Hoja profesional para «Informe de la consulta» e «Informe clínico histórico».
   - Mismo método de paginación que recomendaciones.js V1.5: las hojas se arman
     midiendo lo que cabe (alto fijo), las tablas se parten por filas con su
     cabecera, los títulos nunca quedan solos al pie y la firma va al pie de la
     última hoja (como certificados).
   - Encabezado, pie y «Página X de Y» van DENTRO de cada hoja (Safari/iPhone no
     imprime las cajas de margen de @page).
   - Alto de hoja 252 mm: cabe en A4 (273 mm útiles) y en Carta (255 mm útiles).
   - Solo arma la hoja impresa. No lee ni guarda nada en el servidor.
   - Si algo falla, quien lo llama usa la impresión de antes.
============================================================================ */
(function () {
  'use strict';
  var VERSION = '2.25.4';

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function txt(v) { return v == null ? '' : String(v).trim(); }

  var ICONOS = {
    dir: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>',
    tel: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11 11 0 0 0 3.5.56 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.2.2 2.4.56 3.5a1 1 0 0 1-.25 1z"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 5h18v14H3V5zm2 2v.5l7 5 7-5V7H5zm14 3-7 5-7-5v7h14v-7z"/></svg>'
  };

  function css(color) {
    var c = /^#[0-9a-f]{3,8}$/i.test(txt(color)) ? txt(color) : '#8b1e5a';
    return '' +
      '@page{size:A4;margin:12mm 15mm}' +
      ':root{--c:' + c + '}*{box-sizing:border-box}html,body{margin:0;padding:0}' +
      'body{font:10pt/1.45 Arial,Helvetica,sans-serif;color:#1f2937;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
      '#src,#out{width:180mm}' +
      '.hoja{height:252mm;display:flex;flex-direction:column;break-after:page;page-break-after:always;overflow:hidden;box-sizing:content-box}' +
      '.hoja:last-child{break-after:auto;page-break-after:auto}' +
      '.hoja-main{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;overflow:hidden}.hoja-main>*{flex:0 0 auto}' +
      
      '.rh{display:flex;justify-content:space-between;gap:4mm;font-size:7.5pt;color:#667085;border-bottom:.6pt solid #d0d5dd;padding-bottom:1.5mm;margin-bottom:4mm;flex:0 0 auto}.rh b{color:var(--c)}' +
      '.rf{display:flex;justify-content:space-between;gap:4mm;font-size:7.5pt;color:#667085;border-top:.6pt solid #e4e7ec;padding-top:1.5mm;margin-top:2mm;flex:0 0 auto}' +
      '.sigue{margin-top:0!important;border-top:0!important;padding-top:0!important}' +
      '.ip3-barra{display:none}' +
      '@media screen{html{background:#e5e7eb}#marco{margin:0 auto;overflow:hidden}#out{padding:12px 0;width:210mm}' +
      '.hoja{background:#fff;padding:12mm 15mm;width:180mm;margin:0 auto 12px;box-shadow:0 4px 18px rgba(0,0,0,.18)}' +
      '.ip3-barra{display:flex;position:sticky;top:0;z-index:5;justify-content:center;gap:8px;padding:8px;background:#fff;border-bottom:1px solid #d0d5dd}' +
      '.ip3-barra button{font:600 14px Arial,sans-serif;padding:9px 16px;border-radius:9px;border:1px solid var(--c);background:var(--c);color:#fff}' +
      '.ip3-barra button.sec{background:#fff;color:var(--c)}}' +
      '@media print{.ip3-barra{display:none!important}#marco{width:auto!important;height:auto!important;overflow:visible!important}#out{transform:none!important;padding:0!important;width:180mm!important}.hoja{padding:0;box-shadow:none}}' +
      /* encabezado */
      '.ip3-head{display:grid;grid-template-columns:auto 1fr auto;gap:4mm;align-items:center;border-bottom:1.6pt solid var(--c);padding-bottom:3mm}' +
      '.ip3-logo{width:16mm;height:16mm;border-radius:3mm;display:flex;align-items:center;justify-content:center;overflow:hidden}' +
      '.ip3-logo img{max-width:100%;max-height:100%;object-fit:contain}.ip3-logo.ini{background:var(--c);color:#fff;font-weight:700;font-size:13pt}' +
      '.ip3-brand{font-size:14pt;font-weight:700;color:var(--c);line-height:1.15}.ip3-brand small{display:block;font-size:8pt;font-weight:400;color:#667085;margin-top:1mm}' +
      '.ip3-meta{text-align:right;font-size:8.5pt;line-height:1.5}.ip3-meta .cod{color:#667085;font-size:7.5pt;letter-spacing:.3pt}' +
      '.ip3-h1{text-align:center;font-size:12pt;letter-spacing:.6pt;margin:5mm 0 .8mm;font-weight:700}' +
      '.ip3-sub{text-align:center;font-size:8.5pt;color:#667085;margin-bottom:3.5mm}' +
      '.ip3-pac{display:grid;border:.6pt solid #d0d5dd;border-radius:1.5mm;overflow:hidden}' +
      '.ip3-pac>div{padding:1.6mm 2.5mm;border-right:.6pt solid #e4e7ec;font-size:9pt;line-height:1.3}.ip3-pac>div:last-child{border-right:0}' +
      '.ip3-pac span{display:block;font-size:6.8pt;font-weight:700;color:var(--c);text-transform:uppercase;letter-spacing:.4pt;margin-bottom:.5mm}' +
      '.ip3-pac.r1{border-radius:1.5mm 1.5mm 0 0}.ip3-pac.r2{border-top:0;border-radius:0 0 1.5mm 1.5mm}' +
      /* secciones */
      '.sec{margin-top:4.2mm}.sec>h3{font-size:8.8pt;font-weight:700;color:var(--c);text-transform:uppercase;letter-spacing:.6pt;margin:0 0 1.6mm;padding-bottom:1mm;border-bottom:.6pt solid var(--c)}' +
      '.kv{display:grid;grid-template-columns:42mm 1fr;border-bottom:.5pt dotted #d0d5dd;break-inside:avoid}.kv:last-child{border-bottom:0}' +
      '.kv>div{padding:1.2mm .5mm}.kv>div:first-child{font-size:8pt;color:#475467;font-weight:700}' +
      'table{width:100%;border-collapse:collapse;font-size:9pt;line-height:1.45}thead{display:table-header-group}tr{break-inside:avoid}' +
      'th{text-align:left;font-size:7pt;font-weight:700;text-transform:uppercase;letter-spacing:.4pt;color:#475467;background:#f9fafb;padding:1.4mm 2mm;border:.5pt solid #e4e7ec}' +
      'td{padding:1.4mm 2mm;border:.5pt solid #e4e7ec;vertical-align:top}.c{text-align:center}' +
      '.tag{display:inline-block;font-size:7pt;font-weight:700;padding:.2mm 1.6mm;border-radius:2mm;border:.5pt solid}' +
      '.tdef{color:#166534;border-color:#86efac}.tpre{color:#92400e;border-color:#fcd34d}.ok{color:#166534;font-weight:700}.bor{color:#92400e;font-weight:700}' +
      '.note{font-size:8pt;color:#667085;margin-top:1.5mm}' +
      '.cons{margin-top:9mm;padding-top:3mm;border-top:.5pt solid #d0d5dd}.cons.primera{border-top:0;margin-top:5mm;padding-top:0}' +
      '.ch{display:flex;align-items:baseline;gap:3mm;border-bottom:1.1pt solid var(--c);padding-bottom:1.2mm}' +
      '.ch .num{font-size:13pt;font-weight:700;color:var(--c);white-space:nowrap}.ch .det{font-size:8.8pt;color:#344054;flex:1}' +
      '.ch .est{font-size:7.5pt;font-weight:700;color:#475467;border:.5pt solid #d0d5dd;border-radius:2mm;padding:.2mm 2mm;white-space:nowrap}.ch .est.ab{color:#92400e;border-color:#fcd34d}' +
      '.cb{padding-top:1.2mm}.cb .kv{grid-template-columns:34mm 1fr}' +
      '.blk{margin-top:4.6mm}.bk{font-size:8.6pt;color:var(--c);font-weight:700;text-transform:uppercase;letter-spacing:.5pt;margin:0 0 1.4mm;padding:0 0 .8mm 2mm;border-left:2.2pt solid var(--c);border-bottom:.5pt solid #e4e7ec;line-height:1.25}' +
      '.dl{font-size:9.2pt;padding:1mm .5mm;border-bottom:.5pt dotted #d0d5dd;break-inside:avoid}.dl b{color:#344054}' +
      '.vacia{font-size:9pt;color:#667085;font-style:italic;padding:2mm .5mm}' +
      /* contenido de los módulos del sistema (anamnesis, examen, obstetricia, plan…) */
      '.aih-module{margin:0}.aih-module-title,.sec .aih-major>h2,.aih-major-heading{display:none}.aih-major{margin:0}' +
      '.aih-block{margin:0 0 2.6mm;break-inside:auto}.aih-block>h3{font-size:8.4pt;color:#344054;font-weight:700;margin:1.6mm 0 .7mm .5mm;text-transform:none;letter-spacing:0;border:0;padding:0}' +
      '.aih-block-body{font-size:9.5pt;padding:0 .5mm;line-height:1.55}' +
      '.aih-mini-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0 4mm}.aih-mini{padding:.8mm 0;border-bottom:.5pt dotted #d0d5dd;break-inside:avoid}' +
      '.aih-mini span{display:block;font-size:6.8pt;color:#667085;text-transform:uppercase;letter-spacing:.3pt}.aih-mini b{font-size:9pt}' +
      '.aih-pairs,.aih-list{margin:0;padding:0;list-style:none}.aih-pairs li,.aih-list li{padding:.6mm 0;border-bottom:.5pt dotted #e4e7ec;break-inside:avoid}' +
      '.aih-table{width:100%}.aih-sello,.iasyn-sello,button,.no-print{display:none!important}' +
      /* 2.25.1: marcado real del sistema (antecedentes, pares, tablas) */
      '.cb h3,.cb h4,.sec h4{font-size:8pt;line-height:1.3}' +
      '.aih-ant-group{padding:1mm 0 1.3mm;border-bottom:.5pt dotted #e4e7ec;break-inside:avoid}.aih-ant-group:last-child{border-bottom:0}' +
      '.aih-ant-group>h3{font-size:8pt;color:#475467;font-weight:700;margin:0 0 .6mm .5mm;text-transform:none;letter-spacing:0;border:0;padding:0}' +
      '.aih-ant-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.6mm 5mm}' +
      '.aih-ant-item{padding:0 .5mm;font-size:9.2pt;line-height:1.35;break-inside:avoid}.aih-ant-item-wide{grid-column:1/-1}' +
      '.aih-ant-item b{font-weight:600;color:#1f2937}.aih-ant-item b+span::before{content:": "}.aih-ant-item span{color:#344054}' +
      '.aih-ant-alert>h3{color:#b42318}.aih-ant-alert .aih-ant-item b{color:#b42318}' +
      '.aih-lines{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 5mm}' +
      '.aih-line{display:grid;grid-template-columns:minmax(0,44%) 1fr;gap:2mm;padding:.8mm .5mm;border-bottom:.5pt dotted #e4e7ec;break-inside:avoid}' +
      '.aih-line>span{font-size:8.2pt;color:#667085}.aih-line>div{font-size:9.2pt;font-weight:600;color:#1f2937}' +
      '.aih-kv-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0 4mm}.aih-kv{padding:.8mm 0;border-bottom:.5pt dotted #e4e7ec;break-inside:avoid}' +
      '.aih-kv span{display:block;font-size:6.8pt;color:#667085;text-transform:uppercase;letter-spacing:.3pt}.aih-kv b{font-size:9pt;font-weight:600}.aih-kv-block{grid-column:1/-1}' +
      '.aih-table-wrap{border:0;overflow:visible}.aih-table{font-size:8.4pt}.aih-table th,.aih-table td{padding:1.1mm 1.4mm}' +
      '.aih-med-table td:first-child{font-weight:600}.aih-med-table td:nth-child(3),.aih-med-table td:nth-child(4){white-space:nowrap}' +
      '.aih-doc-list b,.aih-dx b,.aih-med b{display:block;font-weight:600}.aih-doc-list small,.aih-dx small,.aih-med small{display:block;color:#667085;font-size:8pt}' +
      '.aih-dx,.aih-med{padding:.8mm .5mm;border-bottom:.5pt dotted #e4e7ec;break-inside:avoid}.aih-recipe h4{color:#475467;margin:1mm 0 .5mm}' +
      '.aih-record{padding:.6mm 0}.aih-record-title{color:#475467;margin:.6mm 0}.ok{white-space:nowrap}' +
      /* cierre y firma (mismo bloque que certificados) */
      '.ip3-cierre{break-inside:avoid;margin-top:6mm}' +
      '.hoja.ultima .ip3-cierre{margin-top:auto;padding-top:6mm}' +   /* 1.13.3: la firma va al pie de la última hoja (documento formal) */
      '.ip3-firma{display:grid;grid-template-columns:1fr 1fr;gap:15mm;align-items:end;padding-top:4mm}' +
      '.ip3-ctc{font-size:8pt;color:#475467;line-height:1.6}.ip3-ctc .ic{display:grid;grid-template-columns:4mm 1fr;gap:1.5mm;align-items:start}' +
      '.ip3-ctc svg{width:3.2mm;height:3.2mm;color:var(--c);margin-top:.4mm}' +
      '.ip3-sign{text-align:center;font-size:8.8pt;line-height:1.45}.ip3-sign b{font-size:9.5pt}' +
      '.ip3-sello{height:24mm;margin-bottom:2mm}' +   /* espacio real para firmar y sellar a mano */
      '.ip3-sign .ln{border-top:.8pt solid #111;margin-bottom:1.5mm}' +
      '.ip3-ley{font-size:7.4pt;color:#667085;margin-top:4mm;line-height:1.45;border-top:.5pt solid #e4e7ec;padding-top:2mm;letter-spacing:0;word-spacing:0;text-align:left;font-kerning:normal;text-rendering:geometricPrecision}' +
      /* 1.13.1 · hoja premium (AUROSANAX) */
      '.ip3-hc{white-space:nowrap;font-size:8.4pt}' +
      '.ip3-vit{display:flex;flex-wrap:wrap;border:.6pt solid #e4e7ec;border-radius:1.5mm;background:#fafbfc;margin:.4mm 0 .6mm;break-inside:avoid}' +
      '.ip3-vit>div{flex:1 1 0;min-width:24mm;padding:1.4mm 2.4mm;border-right:.5pt solid #e4e7ec}.ip3-vit>div:last-child{border-right:0}' +
      '.ip3-vit span{display:block;font-size:6.6pt;color:#667085;text-transform:uppercase;letter-spacing:.3pt;white-space:nowrap}.ip3-vit b{font-size:9.6pt;white-space:nowrap;color:#1f2937}' +
      '.ip3-exr>div{display:grid;grid-template-columns:30mm 1fr;gap:3mm;padding:1.8mm .5mm;border-bottom:.5pt dotted #e4e7ec;break-inside:avoid}.ip3-exr>div:last-child{border-bottom:0}' +
      '.ip3-exr b{font-size:8.6pt;color:#344054}.ip3-exr span{font-size:9.4pt;line-height:1.55}' +
      '.ip3-tab{font-size:8.4pt;margin:.4mm 0}.ip3-tab th,.ip3-tab td{padding:1.1mm 1.4mm}.ip3-tab td small{display:block;color:#667085;font-size:8pt;font-weight:400}.ip3-tab td b{font-weight:600}' +
      '.ip3-ind{columns:2;column-gap:8mm;margin:.4mm 0 0;padding:0 0 0 4.5mm;font-size:9.2pt;line-height:1.5}.ip3-ind li{break-inside:avoid;padding:.5mm 0}.ip3-ind li::marker{color:var(--c)}.ip3-ind.una{columns:1}' +
      '.ip3-antr{display:grid;grid-template-columns:34mm 1fr;gap:3mm;padding:2.2mm .5mm;border-bottom:.5pt dotted #e4e7ec}.ip3-antv{grid-column:2;min-width:0}.ip3-antv>div{break-inside:avoid}.ip3-antr:last-child{border-bottom:0}' +
      '.ip3-antt{font-size:8.4pt;font-weight:700;color:#344054;padding-top:.2mm}' +
      '.ip3-antv>div{font-size:9.3pt;line-height:1.55;padding:.55mm 0}.ip3-antv>div.larga{padding:.9mm 0}.ip3-antv>div.larga b{display:block}.ip3-antv>div.larga b+span::before{content:none}.ip3-antv>div.larga span{display:block;padding-left:3mm;margin-top:.3mm;color:#475467}.ip3-antv>div.txt-sigue{padding-top:0}.ip3-antv>div.txt-sigue span{margin-top:0}.ip3-antv b{font-weight:600;color:#1f2937}.ip3-antv b+span::before{content:" · ";color:#98a2b3}.ip3-antv span{color:#344054}.ip3-antv .solo{color:#1f2937;font-weight:600}' +
      '.ip3-antr.aih-ant-alert .ip3-antt,.ip3-antr.aih-ant-alert .solo,.ip3-antr.aih-ant-alert b{color:#b42318}' +
      '.ip3-exr>div{grid-template-columns:34mm 1fr!important}' +
      '.ip3-anexo{break-before:page;page-break-before:always}';
  }

  /* Paginación (corre dentro de la ventana de impresión). */
  var PAGINADOR = '(' + function () {
    var src = document.getElementById('src'); if (!src) return;
    var out = document.createElement('div'); out.id = 'out'; src.parentNode.insertBefore(out, src);
    var mm = document.createElement('div'); mm.style.cssText = 'height:100mm;position:absolute;visibility:hidden'; document.body.appendChild(mm);
    var PX = mm.getBoundingClientRect().height / 100; mm.remove();
    var page = null, main = null, n = 0;
    function esc(t) { var d = document.createElement('div'); d.textContent = t || ''; return d.innerHTML; }
    function nueva() {
      n++; page = document.createElement('section'); page.className = 'hoja';
      if (n > 1) { var rh = document.createElement('div'); rh.className = 'rh'; rh.innerHTML = '<span><b>' + esc(src.getAttribute('data-rl')) + '</b></span><span>' + esc(src.getAttribute('data-rr')) + '</span>'; page.appendChild(rh); }
      main = document.createElement('div'); main.className = 'hoja-main'; page.appendChild(main);
      var rf = document.createElement('div'); rf.className = 'rf'; rf.innerHTML = '<span>' + esc(src.getAttribute('data-pie')) + '</span><span class="pg"></span>'; page.appendChild(rf);
      out.appendChild(page); return main;
    }
    function cabe() { var r = main.getBoundingClientRect(), b = r.top; for (var i = 0; i < main.children.length; i++) { var q = main.children[i].getBoundingClientRect().bottom; if (q > b) b = q; } return (b - r.top) <= main.clientHeight - 2 * PX; }
    function titulo(el) { return el && el.nodeType === 1 && (el.tagName === 'H3' || el.classList.contains('ch') || el.classList.contains('bk')); }
    function partible(x) { return x.nodeType === 1 && (x.tagName === 'TABLE' || x.tagName === 'TBODY' || /\b(sec|cons|cb|blk|aih-module|aih-block|aih-block-body|aih-table-wrap|aih-mini-grid|aih-pairs|aih-list|aih-lines|aih-ant-group|aih-ant-grid|aih-kv-grid|aih-vista-docs|aih-major|ip3-exr|ip3-ind|ip3-antr|ip3-antv)\b/.test(x.className)); }
    function cadena(p) { var c = []; while (p && p !== main) { c.unshift(p); p = p.parentNode; } return c; }
    function vacio(el) {
      if (el.nodeType !== 1) return !(el.textContent || '').trim();
      if (!el.children.length) return !el.textContent.trim();
      for (var i = 0; i < el.childNodes.length; i++) {
        var c = el.childNodes[i];
        if (c.nodeType === 3) { if (c.textContent.trim()) return false; continue; }
        if (c.nodeType !== 1) continue;
        if (titulo(c) || c.tagName === 'THEAD') continue;
        if (!vacio(c)) return false;
      }
      return true;
    }
    function saltar(parent) {
      var anc = cadena(parent), arrastre = [], top = null, i;
      for (i = anc.length - 1; i >= 0; i--) { if (vacio(anc[i])) top = i; else break; }
      if (top === null) { while (parent.lastElementChild && titulo(parent.lastElementChild) && parent.childElementCount > 1) { arrastre.unshift(parent.lastElementChild); parent.lastElementChild.remove(); } }
      var mover = anc.map(function (a, k) { return (top !== null && k >= top) ? [].filter.call(a.children, titulo) : []; });
      if (top !== null) anc[top].remove();
      var p = nueva();
      anc.forEach(function (a, k) {
        var c = a.cloneNode(false);
        if (a.tagName === 'TABLE') { var th = a.querySelector('thead'); if (th) c.appendChild(th.cloneNode(true)); }
        if (c.classList && !(top !== null && k >= top)) c.classList.add('sigue');
        mover[k].forEach(function (t) { c.appendChild(t); });
        p.appendChild(c); p = c;
      });
      arrastre.forEach(function (x) { p.appendChild(x); });
      return p;
    }
    /* 1.13.3: un texto muy largo (un dato, un párrafo con renglones) se reparte en trozos para que no salte entero de hoja */
    function partirTexto(x) {
      if (x.nodeType !== 1 || x.querySelector('div,p,table,ul,ol,section,h2,h3,h4,li,tr')) return null;
      var br = x.querySelectorAll('br');
      if (br.length >= 5) {
        var grupos = [[]], n = 0;
        [].slice.call(x.childNodes).forEach(function (c) { grupos[grupos.length - 1].push(c); if (c.nodeName === 'BR' && ++n % 6 === 0) grupos.push([]); });
        grupos = grupos.filter(function (g) { return g.some(function (c) { return (c.textContent || '').trim(); }); });
        if (grupos.length < 2) return null;
        return grupos.map(function (g, i) { var cl = x.cloneNode(false); if (i) cl.classList.add('txt-sigue'); g.forEach(function (c) { cl.appendChild(c.cloneNode(true)); }); while (cl.lastChild && cl.lastChild.nodeName === 'BR') cl.removeChild(cl.lastChild); return cl; });
      }
      var w = document.createTreeWalker(x, NodeFilter.SHOW_TEXT), t, largo = null;
      while ((t = w.nextNode())) if (!largo || t.nodeValue.length > largo.nodeValue.length) largo = t;
      if (!largo || largo.nodeValue.length < 300) return null;
      var frases = largo.nodeValue.match(/[^.;]+[.;]*\s*/g) || [largo.nodeValue], trozos = [''];
      frases.forEach(function (f) { if (trozos[trozos.length - 1].length + f.length > 380 && trozos[trozos.length - 1]) trozos.push(''); trozos[trozos.length - 1] += f; });
      if (trozos.length < 2) return null;
      var ruta = []; for (var e = largo; e !== x; e = e.parentNode) ruta.unshift([].indexOf.call(e.parentNode.childNodes, e));
      return trozos.map(function (tx, i) {
        var cl = x.cloneNode(true), nodo = cl; ruta.forEach(function (k) { nodo = nodo.childNodes[k]; });
        nodo.nodeValue = i ? tx.replace(/^\s+/, '') : tx.replace(/\s+$/, '');
        if (i) { cl.classList.add('txt-sigue'); [].slice.call(cl.childNodes).forEach(function (c) { if (c !== nodo && !(c.contains && c.contains(nodo))) cl.removeChild(c); }); }
        return cl;
      });
    }
    function cortarExacto(x, parent) {
      if (x.nodeType !== 1 || x.querySelector('div,p,table,ul,ol,section,h2,h3,h4,li,tr')) return null;
      var w = document.createTreeWalker(x, NodeFilter.SHOW_TEXT), t, largo = null;
      while ((t = w.nextNode())) if (!largo || t.nodeValue.length > largo.nodeValue.length) largo = t;
      var conBr = x.querySelectorAll('br').length >= 2;
      if (conBr) {   /* párrafo con renglones: se corta entre renglones */
        var hijos = [].slice.call(x.childNodes), cortes = [];
        hijos.forEach(function (c, i) { if (c.nodeName === 'BR') cortes.push(i); });
        var mejorBr = -1, lo = 0, hi = cortes.length - 1;
        while (lo <= hi) {
          var mid = (lo + hi) >> 1, cand = x.cloneNode(false);
          hijos.slice(0, cortes[mid]).forEach(function (c) { cand.appendChild(c.cloneNode(true)); });
          parent.appendChild(cand); var ok = cabe(); cand.remove();
          if (ok) { mejorBr = mid; lo = mid + 1; } else hi = mid - 1;
        }
        if (mejorBr < 1 || cortes.length - mejorBr < 3) return null;   /* al menos 2 renglones en cada hoja */
        var a1 = x.cloneNode(false), a2 = x.cloneNode(false); a2.classList.add('txt-sigue');
        hijos.forEach(function (c, i) { (i < cortes[mejorBr] ? a1 : (i > cortes[mejorBr] ? a2 : null)) && (i < cortes[mejorBr] ? a1 : a2).appendChild(c.cloneNode(true)); });
        parent.appendChild(a1); var p2 = saltar(parent); return add(a2, p2);
      }
      if (!largo || largo.nodeValue.length < 260) return null;
      var ruta = []; for (var e = largo; e !== x; e = e.parentNode) ruta.unshift([].indexOf.call(e.parentNode.childNodes, e));
      var nodoDe = function (cl) { var n = cl; ruta.forEach(function (k) { n = n.childNodes[k]; }); return n; };
      var partes = largo.nodeValue.split(/(\s+)/).filter(function (z) { return z !== ''; });
      var probar = function (k) { var cl = x.cloneNode(true); nodoDe(cl).nodeValue = partes.slice(0, k).join(''); parent.appendChild(cl); var ok = cabe(); cl.remove(); return ok; };
      var lo2 = 1, hi2 = partes.length, mejor = 0;
      while (lo2 <= hi2) { var m2 = (lo2 + hi2) >> 1; if (probar(m2)) { mejor = m2; lo2 = m2 + 1; } else hi2 = m2 - 1; }
      var MIN = 170, resto = function (k) { return partes.slice(k).join('').trim().length; }, antes = function (k) { return partes.slice(0, k).join('').trim().length; };
      while (mejor > 0 && resto(mejor) > 0 && resto(mejor) < MIN) mejor--;
      if (!mejor || antes(mejor) < MIN || !resto(mejor)) return null;
      /* cortar tras un punto si está cerca (sin perder más del 40 % de lo que cabe) */
      for (var k = mejor; k > 1 && antes(k) > antes(mejor) * 0.6; k--) { if (/^\s+$/.test(partes[k - 1]) && /[.:;]$/.test(partes[k - 2] || '') && resto(k) >= MIN) { mejor = k; break; } }
      var p1 = x.cloneNode(true); nodoDe(p1).nodeValue = partes.slice(0, mejor).join('').replace(/\s+$/, '');
      var p2x = x.cloneNode(true), n2 = nodoDe(p2x); n2.nodeValue = partes.slice(mejor).join('').replace(/^\s+/, ''); p2x.classList.add('txt-sigue');
      [].slice.call(p2x.childNodes).forEach(function (c) { if (c !== n2 && !(c.contains && c.contains(n2))) p2x.removeChild(c); });
      parent.appendChild(p1); var dest = saltar(parent); return add(p2x, dest);
    }
    function add(x, parent) {
      parent.appendChild(x); if (cabe()) return parent;
      var altoX = x.getBoundingClientRect ? x.getBoundingClientRect().height : 0;
      x.remove();
      if (!partible(x) && altoX > 14 * PX) {
        /* 1.13.3 (como Recomendaciones): llenar la hoja palabra por palabra, sin renglones sueltos, cortando tras un punto si se puede */
        var r = null; try { r = cortarExacto(x, parent); } catch (_eC) { r = null; }
        if (r) return r;
        if (altoX > 30 * PX) {
          var piezas = null; try { piezas = partirTexto(x); } catch (_eT) { piezas = null; }
          if (piezas && piezas.length > 1) { piezas.forEach(function (pz) { parent = add(pz, parent); }); return parent; }
        }
      }
      if (partible(x) && x.childNodes.length > 0 && x.querySelector && x.querySelector("*")) {
        var shell = x.cloneNode(false); parent.appendChild(shell);
        if (!cabe()) { shell.remove(); parent = saltar(parent); shell = x.cloneNode(false); parent.appendChild(shell); }
        var kids = [].slice.call(x.childNodes);
        for (var i = 0; i < kids.length; i++) { if (x.tagName === 'TABLE' && kids[i].tagName === 'THEAD') { shell.appendChild(kids[i]); continue; } shell = add(kids[i], shell); }
        return shell.parentNode;
      }
      if (main.childNodes.length === 0) { parent.appendChild(x); return parent; }
      parent = saltar(parent); parent.appendChild(x); return parent;
    }
    try {
      nueva();
      var cierre = src.querySelector('.ip3-cierre'); if (cierre) cierre.remove();
      [].slice.call(src.childNodes).forEach(function (x) { add(x, main); });
      /* 1.13.2: el bloque de firma nunca se achica (espacio completo para firma y sello) y nunca queda solo en una hoja. */
      if (cierre) { main.appendChild(cierre); if (!cabe()) { {
          cierre.remove();
          /* que la firma no quede sola: los últimos bloques de la hoja (al menos ~3 cm de contenido) la acompañan a la siguiente */
          var bls = [].filter.call(main.querySelectorAll('.aih-block,.blk'), function (b) { return !b.querySelector('.aih-block,.blk'); });
          /* 1.13.3: solo sirve si después de ese bloque no hay nada más en la hoja (si no, se cambiaría el orden) */
          var alFinal = function (el) { for (var e = el; e && e !== main; e = e.parentNode) { for (var n = e.nextSibling; n; n = n.nextSibling) { if ((n.textContent || '').trim()) return false; } } return true; };
          var ult = bls.length ? bls[bls.length - 1] : null, llevar = [];
          if (ult && !alFinal(ult)) ult = null;
          if (ult) {
            var par = ult.parentNode, alto = 0;
            for (var k = bls.length - 1; k >= 0 && llevar.length < 3; k--) {
              var b = bls[k]; if (b.parentNode !== par) break;
              var hb = b.getBoundingClientRect().height;
              if (llevar.length && alto + hb > 90 * PX) break;
              llevar.unshift(b); alto += hb; if (alto >= 30 * PX) break;
            }
            /* si el único bloque es grande, solo se lleva su última parte (una fila, un párrafo) */
            if (llevar.length === 1 && alto > 70 * PX) {
              var u = llevar[0];
              while (u.getBoundingClientRect().height > 70 * PX && u.lastElementChild && !titulo(u.lastElementChild)) { var h = u.lastElementChild; if (h.tagName === 'TBODY' && h.lastElementChild) h = h.lastElementChild; u = h; }
              llevar = [u]; par = u.parentNode;
            }
            if (!llevar.length) ult = null;
          }
          if (!llevar.length) {
            /* 1.13.3: respaldo para cualquier contenido (adjuntos, notas, tablas): el último elemento real de la hoja */
            var u2 = main.lastElementChild;
            while (u2 && u2.lastElementChild && !titulo(u2.lastElementChild) && (u2.getBoundingClientRect().height > 45 * PX || /^(SECTION|TBODY)$/.test(u2.tagName) || /\b(cons|sec|aih-module|aih-major)\b/.test(u2.className))) {
              var h2 = u2.lastElementChild; if (h2.tagName === 'TBODY' && h2.lastElementChild) h2 = h2.lastElementChild; u2 = h2;
            }
            /* que lleve al menos ~2 cm: si es muy corto, también el anterior (mismo padre) */
            if (u2 && u2 !== main) {
              llevar = [u2]; par = u2.parentNode;
              var prev = u2.previousElementSibling;
              if (prev && !titulo(prev) && u2.getBoundingClientRect().height < 20 * PX && prev.getBoundingClientRect().height < 60 * PX) llevar.unshift(prev);
            }
          }
          if (llevar.length) {
            var quedan = main.textContent.replace(/\s+/g, '').length - llevar.reduce(function (t, b) { return t + b.textContent.replace(/\s+/g, '').length; }, 0);
            if (quedan < 40) llevar = [];
          }
          if (llevar.length) { llevar.forEach(function (b) { b.remove(); }); var dest = saltar(par); llevar.forEach(function (b) { dest.appendChild(b); }); }
          else nueva();
          main.appendChild(cierre);
        } } page.classList.add('ultima'); }
      src.remove();
    } catch (e) {
      /* Respaldo seguro (como recPaginarRespaldoSeguro): flujo normal sin hojas medidas. */
      try { out.remove(); src.style.width = '180mm'; } catch (_e) {}
      window.__ip3Error = String(e && e.message || e);
      return;
    }
    var hs = out.querySelectorAll('.hoja');
    [].forEach.call(hs, function (h, i) { h.querySelector('.pg').textContent = 'Página ' + (i + 1) + ' de ' + hs.length; });
    var anexos = document.getElementById('ip3-anexos'); if (anexos) out.parentNode.insertBefore(anexos, out.nextSibling);
    var marco = document.createElement('div'); marco.id = 'marco'; out.parentNode.insertBefore(marco, out); marco.appendChild(out);
    function ajustar() {
      out.style.transform = ''; var w = document.documentElement.clientWidth - 16, ow = out.offsetWidth, s = Math.min(1, w / ow);
      out.style.transformOrigin = 'top left'; out.style.transform = s < 1 ? 'scale(' + s + ')' : '';
      marco.style.width = (ow * s) + 'px'; marco.style.height = (out.offsetHeight * s) + 'px';
    }
    ajustar(); window.addEventListener('resize', ajustar);
    window.__ip3Hojas = hs.length;
  } + ')();';

  function encabezado(o) {
    var c = o.centro || {};
    var nombre = txt(c.nombre) || 'Centro médico';
    var ini = nombre.split(/\s+/).filter(Boolean).slice(0, 2).map(function (p) { return p[0]; }).join('').toUpperCase();
    var logo = txt(c.logo)
      ? '<div class="ip3-logo"><img src="' + esc(c.logo) + '" alt="" onerror="this.parentNode.className=\'ip3-logo ini\';this.parentNode.textContent=\'' + esc(ini) + '\'"></div>'
      : '<div class="ip3-logo ini">' + esc(ini) + '</div>';
    var sub = [c.subtitulo, c.ruc ? 'RUC ' + c.ruc : ''].filter(function (x) { return txt(x); }).join(' · ');
    return '<div class="ip3-head">' + logo + '<div class="ip3-brand">' + esc(nombre) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>' +
      '<div class="ip3-meta">' + (o.metaHTML || '') + '</div></div>';
  }

  function firma(o) {
    var c = o.centro || {}, m = o.medico || {};
    var dir = txt(c.direccion).replace(/[\s.,;]+$/, ''), ciu = txt(c.ciudad).replace(/[\s.,;]+$/, '');
    if (ciu && dir.toLowerCase().indexOf(ciu.toLowerCase()) < 0) dir = dir ? dir + ', ' + ciu : ciu;
    var ctc = [['dir', dir], ['tel', c.telefono], ['mail', c.correo]]
      .filter(function (x) { return txt(x[1]); })
      .map(function (x) { return '<div class="ic">' + ICONOS[x[0]] + '<span>' + esc(x[1]) + '</span></div>'; }).join('');
    var lineas = [
      '<b>' + esc(m.nombre || 'Profesional tratante') + '</b>',
      [o.rol, m.especialidad].filter(function (x) { return txt(x); }).map(esc).join(' · '),
      m.registro ? 'Reg. MSP/ACESS ' + esc(m.registro) : '',
      'Firma y sello'
    ].filter(Boolean).join('<br>');
    return '<div class="ip3-cierre">' + (o.antes || '') + '<div class="ip3-firma"><div class="ip3-ctc">' + ctc +
      '<div style="margin-top:1.5mm">' + (o.codigo ? 'Código de control: <b>' + esc(o.codigo) + '</b> · ' : '') + 'Emisión: ' + esc(o.emision || '') + '</div></div>' +
      '<div class="ip3-sign"><div class="ip3-sello"></div><div class="ln"></div>' + lineas + '</div></div>' +
      '<div class="ip3-ley">Contiene datos personales de salud. Uso exclusivo del paciente y de los profesionales autorizados ' +
      '(Ley Orgánica de Salud, art. 7; Ley Orgánica de Protección de Datos Personales). Prohibida su reproducción o entrega a terceros sin consentimiento del titular.</div></div>';
  }

  /* Escribe la hoja en la ventana (ya abierta por quien llama) y la deja lista para imprimir. */
  function escribir(v, o) {
    var html = '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<meta name="robots" content="noindex,nofollow"><title>' + esc(o.tituloVentana || o.titulo || 'Informe') + '</title><style>' + css(o.color) + '</style></head><body>' +
      '<div class="ip3-barra"><button type="button" onclick="window.print()">Imprimir / Guardar PDF</button><button type="button" class="sec" onclick="window.close()">Cerrar</button></div>' +
      '<div id="src" data-rl="' + esc(o.run || '') + '" data-rr="' + esc(o.runDerecha || '') + '" data-pie="' + esc(o.pie || '') + '">' +
      encabezado(o) + (o.cuerpo || '') + firma(o) + '</div>' +
      (o.anexos ? '<div id="ip3-anexos">' + o.anexos + '</div>' : '') +
      '<script>' +
      'function ip3Listo(){try{' + PAGINADOR + '}catch(e){window.__ip3Error=String(e)}' +
      (o.autoImprimir === false ? '' : 'setTimeout(function(){try{window.focus();window.print()}catch(_e){}},350);') + '}' +
      'var ip3Imgs=[].slice.call(document.images),ip3P=ip3Imgs.map(function(i){return i.complete?0:new Promise(function(r){i.onload=i.onerror=r;setTimeout(r,1500)})});' +
      'Promise.all(ip3P).then(function(){(document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(ip3Listo)});' +
      '<\/script></body></html>';
    v.document.open(); v.document.write(html); v.document.close();
  }

  window.iasynImpreso = Object.freeze({ version: VERSION, css: css, escribir: escribir, firma: firma, encabezado: encabezado, esc: esc });
})();
