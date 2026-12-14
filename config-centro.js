/* ==========================================================
   IASYN ERP - CONFIG CENTRO JS
   Versión: 2026-07-06
   Objetivo:
   - Mantener carga y guardado actual de datos del centro.
   - Conectar archivo de logo seleccionado con Apps Script.
   - Subir logo a Google Drive mediante endpoint del scrib.gs.
   - Guardar logo_url en configuracion.
   - No toca pacientes, agenda, historia clínica, recetas ni módulos clínicos.
   ========================================================== */

  let logoCentroArchivoSeleccionado = null;

  function valorConfigCentro(clave, valorDefault){
    const v = configuracionCentro && configuracionCentro[clave] !== undefined ? configuracionCentro[clave] : '';
    return v !== '' && v !== null && v !== undefined ? v : (valorDefault || '');
  }

  function textoSeguroCentro(valor){
    try{
      if(typeof safeText === 'function') return safeText(valor);
    }catch(e){}
    return String(valor === null || valor === undefined ? '' : valor)
      .replace(/[&<>"']/g, function(c){
        return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'})[c];
      });
  }

  function extraerDriveFileIdCentro(url){
    const raw = String(url || '').trim();
    if(!raw) return '';

    let m = raw.match(/\/file\/d\/([^/]+)/);
    if(m && m[1]) return decodeURIComponent(m[1]);

    m = raw.match(/[?&]id=([^&]+)/);
    if(m && m[1]) return decodeURIComponent(m[1]);

    if(/^[a-zA-Z0-9_-]{20,}$/.test(raw)) return raw;

    return '';
  }

  function normalizarDriveImageUrl(url){
    const raw = String(url || '').trim();
    if(!raw) return '';

    const id = extraerDriveFileIdCentro(raw);
    if(id) return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w400';

    return raw;
  }

  function obtenerUrlsPreviewLogoCentro(url){
    const raw = String(url || '').trim();
    if(!raw) return [];

    const id = extraerDriveFileIdCentro(raw);
    if(id){
      return [
        'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w400',
        'https://drive.google.com/uc?export=view&id=' + encodeURIComponent(id),
        raw
      ];
    }

    return [raw];
  }

  function obtenerInputLogoArchivoCentro(){
    const ids = [
      'cfgLogoFile',
      'cfgLogoArchivo',
      'cfgLogoInput',
      'logoCentroFile',
      'logoFile',
      'inputLogoCentro'
    ];

    for(const id of ids){
      const el = document.getElementById(id);
      if(el && el.type === 'file') return el;
    }

    const inputs = Array.from(document.querySelectorAll('input[type="file"]'));
    return inputs.find(el => {
      const txt = String((el.id || '') + ' ' + (el.name || '') + ' ' + (el.getAttribute('aria-label') || '')).toLowerCase();
      return txt.includes('logo');
    }) || inputs[0] || null;
  }

  function setEstadoArchivoLogoCentro(html){
    const ids = [
      'cfgLogoFileStatus',
      'cfgLogoArchivoEstado',
      'cfgLogoEstado',
      'logoCentroEstado',
      'logoFileStatus',
      'estadoLogoCentro'
    ];

    for(const id of ids){
      const el = document.getElementById(id);
      if(el){ el.innerHTML = html || ''; return; }
    }
  }

  function actualizarPreviewLogoCentro(){
    const input = document.getElementById('cfgLogoUrl');
    const img = document.getElementById('cfgLogoPreview');
    const fallback = document.getElementById('cfgLogoFallback');
    if(!input || !img || !fallback) return;

    const urls = obtenerUrlsPreviewLogoCentro(input.value);
    if(!urls.length){
      img.style.display = 'none';
      fallback.style.display = 'grid';
      img.removeAttribute('src');
      return;
    }

    let intento = 0;
    const cargar = () => {
      const url = urls[intento];
      img.onload = () => { img.style.display = 'block'; fallback.style.display = 'none'; };
      img.onerror = () => {
        intento++;
        if(intento < urls.length){
          cargar();
          return;
        }
        img.style.display = 'none';
        fallback.style.display = 'grid';
      };
      img.src = url + (url.includes('?') ? '&' : '?') + 't=' + Date.now();
    };

    cargar();
  }

  function previsualizarArchivoLogoCentro(file){
    const img = document.getElementById('cfgLogoPreview');
    const fallback = document.getElementById('cfgLogoFallback');
    if(!file || !img || !fallback) return;

    const urlLocal = URL.createObjectURL(file);
    img.onload = () => {
      img.style.display = 'block';
      fallback.style.display = 'none';
      try{ URL.revokeObjectURL(urlLocal); }catch(e){}
    };
    img.onerror = () => {
      img.style.display = 'none';
      fallback.style.display = 'grid';
      try{ URL.revokeObjectURL(urlLocal); }catch(e){}
    };
    img.src = urlLocal;
  }

  function validarArchivoLogoCentro(file){
    if(!file) return {success:false, message:'No se seleccionó archivo.'};

    const tipo = String(file.type || '').toLowerCase();
    const nombre = String(file.name || '').toLowerCase();
    const esImagen = tipo.startsWith('image/') || /\.(png|jpg|jpeg|webp)$/i.test(nombre);

    if(!esImagen){
      return {success:false, message:'Seleccione una imagen válida: PNG, JPG, JPEG o WEBP.'};
    }

    const maxBytes = 2 * 1024 * 1024;
    if(file.size > maxBytes){
      return {success:false, message:'El logo es demasiado pesado. Use una imagen menor a 2 MB.'};
    }

    return {success:true};
  }

  function leerArchivoComoDataUrlCentro(file){
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
      reader.readAsDataURL(file);
    });
  }

  function extraerBase64Centro(dataUrl){
    const txt = String(dataUrl || '');
    const idx = txt.indexOf(',');
    return idx >= 0 ? txt.substring(idx + 1) : txt;
  }

  function obtenerUrlLogoDesdeRespuestaCentro(r){
    r = r || {};
    return r.logo_url || r.url_publica || r.url_visual || r.url || r.webViewLink || r.webContentLink || '';
  }

  async function subirLogoCentroSiExiste(){
    const inputUrl = document.getElementById('cfgLogoUrl');
    const file = logoCentroArchivoSeleccionado;

    if(!file) return '';

    const validacion = validarArchivoLogoCentro(file);
    if(!validacion.success) throw new Error(validacion.message);

    setEstadoArchivoLogoCentro('<i class="bi bi-arrow-clockwise me-1"></i> Subiendo logo a Google Drive...');

    const dataUrl = await leerArchivoComoDataUrlCentro(file);
    const base64 = extraerBase64Centro(dataUrl);

    const r = await apiPost('subirLogoCentroDriveERP', {
      nombre_archivo: file.name || 'logo-centro.png',
      mime_type: file.type || 'image/png',
      base64: base64,
      tipo_archivo: 'logo_centro'
    });

    if(!r || !r.success){
      throw new Error((r && r.message) || 'No se pudo subir el logo a Google Drive.');
    }

    const urlLogo = obtenerUrlLogoDesdeRespuestaCentro(r);
    if(!urlLogo){
      throw new Error('El servidor subió el logo, pero no devolvió una URL válida.');
    }

    if(inputUrl){
      inputUrl.value = urlLogo;
      actualizarPreviewLogoCentro();
    }

    setEstadoArchivoLogoCentro('<i class="bi bi-check2-circle me-1"></i> Logo subido correctamente a Google Drive.');

    logoCentroArchivoSeleccionado = null;
    const inputFile = obtenerInputLogoArchivoCentro();
    if(inputFile) inputFile.value = '';

    return urlLogo;
  }

  function inicializarLogoUploaderCentro(){
    const inputFile = obtenerInputLogoArchivoCentro();
    if(!inputFile || inputFile.dataset.iasynLogoInit === '1') return;

    inputFile.dataset.iasynLogoInit = '1';
    inputFile.addEventListener('change', function(){
      const file = this.files && this.files.length ? this.files[0] : null;
      logoCentroArchivoSeleccionado = file || null;

      if(!file){
        setEstadoArchivoLogoCentro('Sin archivo seleccionado.');
        return;
      }

      const validacion = validarArchivoLogoCentro(file);
      if(!validacion.success){
        logoCentroArchivoSeleccionado = null;
        setEstadoArchivoLogoCentro('<span class="text-danger fw-bold">' + textoSeguroCentro(validacion.message) + '</span>');
        alert(validacion.message);
        this.value = '';
        return;
      }

      const kb = Math.round((file.size || 0) / 1024);
      setEstadoArchivoLogoCentro('<i class="bi bi-image me-1"></i> Archivo listo: <b>' + textoSeguroCentro(file.name || 'logo') + '</b> (' + kb + ' KB). Se subirá al guardar.');
      previsualizarArchivoLogoCentro(file);
      /* IASYN 2.3.0: colores automáticos desde el logo (lista 3). */
      mostrarPanelColoresLogo(file);
    });
    const btnDetectar = document.getElementById('iasynDetectarColores');
    if(btnDetectar && !btnDetectar.dataset.iasynInit){
      btnDetectar.dataset.iasynInit = '1';
      btnDetectar.addEventListener('click', function(){
        const img = document.getElementById('cfgLogoPreview');
        const fuente = logoCentroArchivoSeleccionado || (img && img.src) || document.getElementById('cfgLogoUrl').value.trim();
        if(!fuente){ alert('Primero suba o pegue el logo del centro.'); return; }
        mostrarPanelColoresLogo(fuente);
      });
    }
  }

  /* IASYN 2.3.0 · Paleta desde el logo: «Usar estos colores» guarda en la hoja
     configuracion (color_principal, color_secundario, color_suave, color_fondo,
     color_texto, paleta_origen) y se aplica al momento en todas las pantallas. */
  /* IASYN 2.5.0: un logo guardado en Google Drive no se puede leer desde el navegador
     (Google lo impide). Se pide al servidor como imagen (la misma ruta que usa la
     firma: obtenerLogoInstitucionalFirma) y así sí se detectan sus colores. */
  async function fuenteLegibleLogo(fuente){
    if(typeof fuente !== 'string') return fuente;
    if(/^(data:|blob:)/i.test(fuente)) return fuente;
    if(!/drive\.google\.com|docs\.google\.com|googleusercontent\.com/i.test(fuente)) return fuente;
    try{
      /* 2.5.3: esta ruta del servidor exige la sesión DENTRO de los datos (como en la firma). */
      let token = '';
      try{ token = String(sessionStorage.getItem('iasyn_seguridad_token') || sessionStorage.getItem('aurosanax_seguridad_token') || '').trim(); }catch(_e){}
      const r = await apiPost('obtenerLogoInstitucionalFirma', token ? {token} : {});
      if(r && r.success !== false && r.disponible && r.data_url) return r.data_url;
    }catch(_e){}
    return fuente;
  }
  async function mostrarPanelColoresLogo(fuente){
    const caja = document.getElementById('iasynPanelColores');
    if(!caja || typeof window.iasynPanelColores !== 'function') return;
    if(typeof fuente === 'string' && !/^(data:|blob:)/i.test(fuente)){
      caja.innerHTML = '<div class="iasyn-colores-panel"><span class="iasyn-giro"></span> Leyendo el logo guardado…</div>';
      fuente = await fuenteLegibleLogo(fuente);
    }
    window.iasynPanelColores(caja, fuente, async function(paleta){
      try{
        await guardarPaletaCentro(paleta);   /* 2.6.0: antes guarda la paleta actual como tema anterior */
        alert('Colores guardados. Se verán en todas las pantallas e informes.');
      }catch(e){
        alert('No se pudieron guardar los colores: ' + (e.message || e));
      }
    });
  }

  /* ==========================================================
     IASYN 2.6.0 · TEMAS DE COLOR
     - Antes de cambiar los colores, la paleta ACTUAL se guarda como tema
       (hasta 3 anteriores) en la hoja configuracion, clave «temas_marca» (JSON),
       para que sirvan en todas las computadoras.
     - Siempre disponibles: «Predeterminado IASYN» y «Colores del logo».
     - Cada tema: «Vista previa» (solo en esta pantalla) y «Usar».
     No toca el script: editarConfiguracion ya crea claves nuevas.
     ========================================================== */
  const CLAVES_PALETA = ['color_principal','color_secundario','color_suave','color_fondo','color_texto'];
  const TEMA_PREDETERMINADO = {nombre:'Predeterminado IASYN', color_principal:'#8b1e5a', color_secundario:'#c23b83', color_suave:'#fdf2f8', color_fondo:'#f8fafc', color_texto:'#1f2937', paleta_origen:'predeterminado'};
  let vistaPreviaTema = null;

  function hexTema(v){ v = String(v || '').trim(); return /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : ''; }
  function paletaActualCentro(){
    const p = {};
    CLAVES_PALETA.forEach(k => { p[k] = hexTema(valorConfigCentro(k, '')); });
    p.paleta_origen = String(valorConfigCentro('paleta_origen', '') || '');
    return p;
  }
  function temasGuardadosCentro(){
    try{
      const v = valorConfigCentro('temas_marca', '');
      const lista = typeof v === 'string' ? JSON.parse(v || '[]') : v;
      return (Array.isArray(lista) ? lista : []).filter(t => t && hexTema(t.color_principal)).slice(0, 3);
    }catch(_e){ return []; }
  }
  function mismaPaleta(a, b){ return CLAVES_PALETA.every(k => hexTema(a && a[k]) === hexTema(b && b[k])); }
  function fechaTema(){
    try{ return new Intl.DateTimeFormat('es-EC',{timeZone:'America/Guayaquil',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date()); }
    catch(_e){ return new Date().toLocaleString(); }
  }

  async function guardarPaletaCentro(paleta){
    /* 1) La paleta que se usaba hasta ahora pasa a «temas anteriores» (máx. 3). */
    const actual = paletaActualCentro();
    let temas = temasGuardadosCentro();
    if(actual.color_principal && !mismaPaleta(actual, paleta) && !mismaPaleta(actual, TEMA_PREDETERMINADO)){
      temas = [Object.assign({nombre:'Usado hasta ' + fechaTema()}, actual)].concat(temas.filter(t => !mismaPaleta(t, actual))).slice(0, 3);
      const rt = await apiPost('editarConfiguracion', {clave:'temas_marca', valor:JSON.stringify(temas), descripcion:'Temas de color anteriores (IASYN)', modulo:'centro_medico', tipo_dato:'json'});
      if(!rt || !rt.success) throw new Error((rt && rt.message) || 'No se pudo guardar el tema anterior.');
      configuracionCentro.temas_marca = JSON.stringify(temas);
    }
    /* 2) Los colores nuevos (igual que antes). */
    for(const clave of ['color_principal','color_secundario','color_suave','color_fondo','color_texto','paleta_origen']){
      if(paleta[clave] === undefined) continue;
      const r = await apiPost('editarConfiguracion', {clave: clave, valor: paleta[clave]});
      if(!r || !r.success) throw new Error((r && r.message) || ('No se pudo guardar ' + clave));
      if(configuracionCentro && typeof configuracionCentro === 'object') configuracionCentro[clave] = paleta[clave];
    }
    const p1 = document.getElementById('cfgColorPrincipal');
    const p2 = document.getElementById('cfgColorSecundario');
    if(p1) p1.value = paleta.color_principal;
    if(p2) p2.value = paleta.color_secundario;
    vistaPreviaTema = null;
    if(typeof window.iasynAplicarMarca === 'function'){
      window.iasynAplicarMarca(Object.assign({nombre_clinica: document.getElementById('cfgNombreClinica').value.trim()}, paleta));
    }
    pintarTemasMarca();
  }

  function muestrasTema(t){
    return '<span class="iasyn-tema-muestras">' + CLAVES_PALETA.map(k =>
      '<i style="background:' + (hexTema(t[k]) || '#e2e8f0') + '"></i>').join('') + '</span>';
  }
  function pintarTemasMarca(){
    const panel = document.getElementById('iasynPanelColores');
    if(!panel || !panel.parentNode) return;
    let caja = document.getElementById('iasynTemasMarca');
    if(!caja){
      caja = document.createElement('div'); caja.id = 'iasynTemasMarca';
      panel.parentNode.insertBefore(caja, panel.nextSibling);
    }
    if(!document.getElementById('iasynTemasMarcaCSS')){
      const st = document.createElement('style'); st.id = 'iasynTemasMarcaCSS';
      st.textContent = '#iasynTemasMarca{margin-top:12px}.iasyn-temas{border:1px solid #e2e8f0;border-radius:14px;padding:12px;background:#fff}' +
        '.iasyn-temas h6{margin:0 0 8px;font-weight:800;font-size:14px;color:var(--iasyn-c1,#8b1e5a)}' +
        '.iasyn-temas-lista{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}' +
        '.iasyn-tema{border:1px solid #e2e8f0;border-radius:12px;padding:9px;display:flex;flex-direction:column;gap:7px}' +
        '.iasyn-tema.es-actual{border-color:var(--iasyn-c1,#8b1e5a);box-shadow:0 0 0 2px rgba(var(--iasyn-c1-rgb,139,30,90),.15)}' +
        '.iasyn-tema b{font-size:13px}.iasyn-tema small{color:#64748b;font-size:11.5px}' +
        '.iasyn-tema-muestras{display:flex;border-radius:8px;overflow:hidden;height:22px;border:1px solid #e2e8f0}.iasyn-tema-muestras i{flex:1}' +
        '.iasyn-tema-botones{display:flex;gap:6px;flex-wrap:wrap}.iasyn-tema-botones button{min-height:34px}' +
        '.iasyn-tema-aviso{margin-top:9px;padding:9px 11px;border-radius:10px;background:#fffbeb;border:1px solid #fde68a;display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:13px}';
      document.head.appendChild(st);
    }
    const actual = paletaActualCentro();
    const lista = [Object.assign({id:'pred'}, TEMA_PREDETERMINADO), {id:'logo', nombre:'Colores del logo', logo:true}]
      .concat(temasGuardadosCentro().map((t, i) => Object.assign({id:'ant' + i}, t, {nombre:t.nombre || ('Tema anterior ' + (i + 1))})));
    caja.innerHTML = '<div class="iasyn-temas"><h6><i class="bi bi-palette"></i> Temas de color</h6>' +
      '<div class="text-muted small mb-2">Vuelva a cualquiera con un clic. Al cambiar los colores, los actuales se guardan aquí (los 3 últimos).</div>' +
      '<div class="iasyn-temas-lista">' + lista.map(t => {
        const esActual = !t.logo && mismaPaleta(t, actual);
        return '<div class="iasyn-tema' + (esActual ? ' es-actual' : '') + '" data-tema="' + t.id + '"><b>' + textoSeguroCentro(t.nombre) + '</b>' +
          (t.logo ? '<small>Detecta los colores de su logo actual.</small>' : muestrasTema(t)) +
          (esActual ? '<small>En uso ahora</small>' : '') +
          '<div class="iasyn-tema-botones">' + (t.logo
            ? '<button type="button" class="btn-line btn-sm" data-tema-accion="logo"><i class="bi bi-magic"></i> Detectar</button>'
            : '<button type="button" class="btn-line btn-sm" data-tema-accion="ver">Vista previa</button>' +
              (esActual ? '' : '<button type="button" class="btn-auro btn-sm" data-tema-accion="usar">Usar</button>') +
              (/^ant\d+$/.test(t.id) ? '<button type="button" class="btn-line btn-sm" data-tema-accion="quitar" title="Borrar este tema guardado"><i class="bi bi-trash"></i> Quitar</button>' : '')) +
          '</div></div>';
      }).join('') + '</div>' +
      (vistaPreviaTema ? '<div class="iasyn-tema-aviso"><i class="bi bi-eye"></i> Viendo «' + textoSeguroCentro(vistaPreviaTema.nombre) + '» (todavía no se guarda).' +
        ' <button type="button" class="btn-auro btn-sm" data-tema-accion="usar-vista">Usar este</button>' +
        ' <button type="button" class="btn-line btn-sm" data-tema-accion="volver">Volver a mis colores</button></div>' : '') +
      '</div>';
    caja.querySelectorAll('[data-tema-accion]').forEach(b => {
      b.addEventListener('click', async function(){
        const accion = this.getAttribute('data-tema-accion');
        const id = this.closest('[data-tema]') ? this.closest('[data-tema]').getAttribute('data-tema') : '';
        const tema = lista.find(t => t.id === id) || vistaPreviaTema;
        const nombre = document.getElementById('cfgNombreClinica') ? document.getElementById('cfgNombreClinica').value.trim() : '';
        if(accion === 'logo'){ const bd = document.getElementById('iasynDetectarColores'); if(bd) bd.click(); return; }
        /* IASYN: borrar un tema guardado que no gustó (no cambia los colores en uso). */
        if(accion === 'quitar'){
          const n = Number(String(id).replace('ant',''));
          const ok = await (window.iasynSiNo || window.confirm)('¿Quitar el tema «' + (tema && tema.nombre || '') + '»? Los colores que usa ahora no cambian.');
          if(!ok) return;
          const temas = temasGuardadosCentro().filter((_t, i) => i !== n);
          this.disabled = true;
          try{
            const rt = await apiPost('editarConfiguracion', {clave:'temas_marca', valor:JSON.stringify(temas), descripcion:'Temas de color anteriores (IASYN)', modulo:'centro_medico', tipo_dato:'json'});
            if(!rt || !rt.success) throw new Error((rt && rt.message) || 'No se pudo quitar el tema.');
            configuracionCentro.temas_marca = JSON.stringify(temas);
            if(vistaPreviaTema && vistaPreviaTema.id === id){ vistaPreviaTema = null; aplicarOQuitar(Object.assign({nombre_clinica:nombre}, paletaActualCentro())); }
            pintarTemasMarca();
          }catch(e){ this.disabled = false; alert('No se pudo quitar el tema: ' + (e.message || e)); }
          return;
        }
        if(accion === 'ver'){
          vistaPreviaTema = tema;
          if(typeof window.iasynAplicarMarca === 'function') window.iasynAplicarMarca(Object.assign({nombre_clinica:nombre}, tema));
          pintarTemasMarca(); return;
        }
        if(accion === 'volver'){
          vistaPreviaTema = null;
          if(typeof window.iasynAplicarMarca === 'function') window.iasynAplicarMarca(Object.assign({nombre_clinica:nombre}, paletaActualCentro()));
          pintarTemasMarca(); return;
        }
        if(accion === 'usar' || accion === 'usar-vista'){
          const elegido = accion === 'usar-vista' ? vistaPreviaTema : tema;
          if(!elegido) return;
          const paleta = {}; CLAVES_PALETA.forEach(k => { paleta[k] = hexTema(elegido[k]); });
          paleta.paleta_origen = elegido.paleta_origen || 'tema';
          this.disabled = true;
          try{ await guardarPaletaCentro(paleta); alert('Colores guardados: «' + elegido.nombre + '».'); }
          catch(e){ this.disabled = false; alert('No se pudieron guardar los colores: ' + (e.message || e)); }
        }
      });
    });
  }


  /* ==========================================================
     IASYN 2026-08-21 · IDENTIDAD VISUAL DE CONFIGURACIÓN
     QUIRÚRGICO / ANTIRREGRESIVO
     - Sin crear botones ni navegación.
     - Sin tocar seguridad, sesión, permisos ni backend.
     - Solo sincroniza textos visibles con obtenerConfiguracion().
     ========================================================== */
  function aplicarIdentidadVisualConfiguracionCentro(){
    const nombre = String(valorConfigCentro('nombre_clinica', 'IASYN') || 'IASYN').trim();
    const modo = String(valorConfigCentro('modo_sistema', '') || '').trim();

    try{
      document.title = nombre + ' - Configuración';
    }catch(e){}

    const brandTitulo = document.querySelector('#sidebar .brand h1');
    const brandSubtitulo = document.querySelector('#sidebar .brand small');

    if(brandTitulo) brandTitulo.textContent = nombre;
    if(brandSubtitulo) brandSubtitulo.textContent = 'Configuración';

    const banner = document.querySelector('.iasyn-banner');
    if(banner){
      banner.innerHTML =
        '<div><b>CONFIGURACIÓN INSTITUCIONAL</b> — Administración segura del centro médico.</div>' +
        '<small>Centro: ' + textoSeguroCentro(nombre) +
        (modo && !/^demo$/i.test(modo) ? ' · Modo ' + textoSeguroCentro(modo) : '') +
        '</small>';
    }

    const subtitulo = document.querySelector('.topbar > div:first-child p');
    if(subtitulo){
      subtitulo.textContent =
        'Parámetros institucionales, agenda, seguridad y administración del centro.';
    }

    const tarjetas = Array.from(document.querySelectorAll('.stat'));
    const tarjetaCentro = tarjetas.find(function(card){
      const label = card.querySelector('small');
      return label &&
        String(label.textContent || '').trim().toLowerCase() === 'centro';
    });

    if(tarjetaCentro){
      const valor = tarjetaCentro.querySelector('h3');
      if(valor){
        valor.textContent = nombre;
        valor.title = nombre;
        valor.style.fontSize = '20px';
        valor.style.lineHeight = '1.15';
        valor.style.wordBreak = 'break-word';
      }
    }
  }

  async function cargarConfiguracionCentro(){
    const msg = document.getElementById('centroMsg');
    const requeridos = [
      'cfgNombreClinica','cfgWhatsappClinica','cfgEmailClinica','cfgDireccionClinica',
      'cfgCiudadClinica',
      'cfgLogoUrl','cfgColorPrincipal','cfgColorSecundario','cfgModoSistema'
    ];
    const faltantes = requeridos.filter(id => !document.getElementById(id));
    if(faltantes.length){
      const detalle = 'Faltan campos de Datos del centro: ' + faltantes.join(', ');
      console.error('IASYN Config Centro:', detalle);
      if(msg) msg.innerHTML = '<span class="text-danger fw-bold">' + textoSeguroCentro(detalle) + '</span>';
      return {success:false, message:detalle};
    }

    try{
      configuracionCentro = await apiGet('obtenerConfiguracion');
      /* IASYN 2.3.0: marca blanca también en Configuración. */
      try{ if(typeof window.iasynAplicarMarca === 'function') window.iasynAplicarMarca(configuracionCentro || {}); }catch(_e){}
      if(!configuracionCentro || typeof configuracionCentro !== 'object' || Array.isArray(configuracionCentro)) configuracionCentro = {};

      document.getElementById('cfgNombreClinica').value = valorConfigCentro('nombre_clinica', '');
      try { const st = document.getElementById('iasynStatCentro'); if (st) st.textContent = valorConfigCentro('nombre_clinica', '') || '—'; } catch (_e) {} /* IASYN 2.1.0: nombre real del centro */
      document.getElementById('cfgWhatsappClinica').value = valorConfigCentro('whatsapp_clinica', '');
      document.getElementById('cfgEmailClinica').value = valorConfigCentro('email_clinica', '');
      document.getElementById('cfgDireccionClinica').value = valorConfigCentro('direccion_clinica', '');
      document.getElementById('cfgCiudadClinica').value = valorConfigCentro('ciudad_clinica', '');
      document.getElementById('cfgCiudadClinica').disabled = false;
      const campoPaisCentro = document.getElementById('cfgPaisClinica');
      if(campoPaisCentro){ campoPaisCentro.value = valorConfigCentro('pais_clinica', ''); campoPaisCentro.disabled = false; }
      const logoUrlGuardado = valorConfigCentro('logo_url', '');
      const logoFileIdGuardado = valorConfigCentro('logo_file_id', '');
      document.getElementById('cfgLogoUrl').value = logoUrlGuardado || (logoFileIdGuardado ? 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(logoFileIdGuardado) + '&sz=w400' : '');
      document.getElementById('cfgColorPrincipal').value = valorConfigCentro('color_principal', '#8b1e5a');
      document.getElementById('cfgColorSecundario').value = valorConfigCentro('color_secundario', '#c23b83');
      document.getElementById('cfgModoSistema').value = valorConfigCentro('modo_sistema', 'PRODUCCION');
      actualizarPreviewLogoCentro();
      inicializarLogoUploaderCentro();
      aplicarIdentidadVisualConfiguracionCentro();
      try{ pintarTemasMarca(); }catch(_eT){ console.warn('IASYN temas de color:', _eT); }   /* 2.6.0 */

      if(msg) msg.innerHTML = '<i class="bi bi-check2-circle me-1"></i> Datos institucionales cargados desde la hoja <b>configuracion</b>. Colores y modo sistema están bloqueados por seguridad.';
      return {success:true, data:configuracionCentro};
    }catch(e){
      console.error(e);
      if(msg) msg.innerHTML = '<span class="text-danger fw-bold">Error cargando datos del centro. Revise conexión o Apps Script.</span>';
      return {success:false, message:String(e && e.message || e || 'Error cargando datos del centro.')};
    }
  }

  async function guardarConfiguracionCentro(){
    const msg = document.getElementById('centroMsg');
    const btn = document.getElementById('btnGuardarCentro');

    if(!document.getElementById('cfgNombreClinica').value.trim()){
      alert('Ingrese el nombre del centro médico.');
      return;
    }

    const old = btn ? btn.innerHTML : '';
    if(btn){
      btn.disabled = true;
      btn.innerHTML = '<i class="bi bi-arrow-clockwise"></i> Guardando...';
    }
    if(msg) msg.innerHTML = '<i class="bi bi-arrow-clockwise me-1"></i> Guardando datos institucionales...';

    try{
      if(logoCentroArchivoSeleccionado){
        await subirLogoCentroSiExiste();
      }

      const datosSeguros = {
        nombre_clinica: document.getElementById('cfgNombreClinica').value.trim(),
        whatsapp_clinica: document.getElementById('cfgWhatsappClinica').value.trim(),
        email_clinica: document.getElementById('cfgEmailClinica').value.trim(),
        direccion_clinica: document.getElementById('cfgDireccionClinica').value.trim(),
        ciudad_clinica: document.getElementById('cfgCiudadClinica').value.trim(),
        logo_url: document.getElementById('cfgLogoUrl').value.trim()
      };
      if(document.getElementById('cfgPaisClinica')) datosSeguros.pais_clinica = document.getElementById('cfgPaisClinica').value.trim();

      for(const [clave, valor] of Object.entries(datosSeguros)){
        const r = await apiPost('editarConfiguracion', {clave, valor});
        if(!r.success) throw new Error(r.message || 'No se pudo guardar ' + clave);
      }

      await cargarConfiguracionCentro();
      if(msg) msg.innerHTML = '<i class="bi bi-check2-circle me-1"></i> Configuración institucional guardada correctamente.';
      alert('Datos del centro guardados correctamente.');
    }catch(e){
      console.error(e);
      if(msg) msg.innerHTML = '<span class="text-danger fw-bold">Error: ' + textoSeguroCentro(e.message || e) + '</span>';
      alert('Error al guardar configuración: ' + (e.message || e));
    }finally{
      if(btn){
        btn.disabled = false;
        btn.innerHTML = old;
      }
    }
  }

  window.IASYN_CONFIG_CENTRO = Object.freeze({
    cargar: cargarConfiguracionCentro,
    guardar: guardarConfiguracionCentro,
    actualizarPreviewLogo: actualizarPreviewLogoCentro
  });

  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', inicializarLogoUploaderCentro);
  }else{
    inicializarLogoUploaderCentro();
  }
