/**
 * IASYN CLINICAL ERP
 * Archivo: instalacion.js
 * Módulo: Instalador técnico independiente
 * Versión: 1.5.0 (IASYN 2.12.0: caso lento sin «Error» falso, /exec sin relleno automático, aviso de clave junto a la casilla)
 * Antes: 1.4.0 (IASYN 2.11.0 · FASE 3: pasos, revisión ✅/❌, «¡Listo!», errores simples,
 *          hoja propia de la plantilla, código temporal en un campo, licencia preparada)
 *
 * REGLAS
 * - NO depende de iasyn-config.js para poder arrancar una copia nueva.
 * - NO modifica identidad del centro, usuarios normales, finanzas ni clínica.
 * - El Web App se pega una sola vez en esta pantalla para bootstrap.
 * - Después de instalar, muestra la línea exacta que debe quedar en iasyn-config.js.
 *
 * BLINDAJE V1.2.0
 * - Confirmación explícita antes de la primera instalación.
 * - Verificación de estado inmediatamente antes del POST de instalación.
 * - Si el backend reporta instalación COMPLETA, NO vuelve a ejecutar instalación.
 * - El botón Instalar queda deshabilitado en modo diagnóstico.
 * - Protección contra doble clic / ejecución concurrente desde esta interfaz.
 * - Una sola verificación de diagnóstico puede estar activa a la vez.
 * - Timeout controlado: una respuesta lenta no deja la interfaz indefinidamente ocupada.
 * - La primera instalación exige un código bootstrap temporal creado en Apps Script.
 *
 * IMPORTANTE
 * - Esta capa protege la interfaz y reduce reinstalaciones accidentales.
 * - 1.3.0: el código bootstrap vive solo en la memoria de esta página (no se guarda) y
 *   nunca se incorpora al repositorio, a iasyn-config.js ni al HTML.
 */
(function () {
  'use strict';

  const VERSION = '1.6.0'; /* 2.14.0: licencia de la tienda (antes 1.4.0/1.5.0, 2.11.0: instalador fácil SCRIB 30) */
  /* 1.6.0 · tienda IASYN Digital (panel de licencias). Si algún día cambia, se puede poner window.IASYN_TIENDA_EXEC_URL antes de este archivo. */
  const S32_TIENDA = 'https://script.google.com/macros/s/AKfycbyUnx0LfnjCrKE5ZJH-EY4_0lsUz__mHtYXLu8nA_-n249VPKFT8SEH6HFQ3inPbtSfHg/exec';
  const S32_VERSION_ERP = '2.14.0';
  const S32_FORMATO = /^IAS-\d{6}-[A-Z0-9]{5}$/;
  const STORAGE_WEBAPP = 'iasyn_setup_webapp_url_v1';
  const STORAGE_BOOTSTRAP = 'iasyn_setup_bootstrap_session_v1';
  const TIEMPO_ESPERA_MS = 60000;
  const S31_ESPERA_MS = 6000;
  let s31UrlTrabajo = ''; /* 1.5.0: cada cuánto se revisa sola si la instalación tarda */

  const $ = (id) => document.getElementById(id);
  const refs = {
    webAppUrl: $('webAppUrl'),
    spreadsheetRef: $('spreadsheetRef'),
    driveRootRef: $('driveRootRef'),
    btnVerificar: $('btnVerificar'),
    btnInstalar: $('btnInstalar'),
    mensaje: $('mensaje'),
    credenciales: $('credenciales'),
    credUsuario: $('credUsuario'),
    credClave: $('credClave'),
    frontendPaso: $('frontendPaso'),
    lineaConfig: $('lineaConfig'),
    btnCopiarConfig: $('btnCopiarConfig'),
    btnIrLogin: $('btnIrLogin'),

    proteccionInstalacion: $('proteccionInstalacion'),
    modoInstalacion: $('modoInstalacion'),

    modalConfirmacion: $('modalConfirmacion'),
    confirmSheet: $('confirmSheet'),
    confirmWebApp: $('confirmWebApp'),
    btnCancelarInstalacion: $('btnCancelarInstalacion'),
    btnConfirmarInstalacion: $('btnConfirmarInstalacion'),
    claveAdmin: $('claveAdmin'),
    claveAdmin2: $('claveAdmin2'),
    chkRespaldo: $('chkRespaldo'),
    s26Barra: $('s26Barra'),
    s26Relleno: $('s26Relleno'),
    s26Paso: $('s26Paso'),
    s26Prueba: $('s26Prueba'),
    credClaveTitulo: $('credClaveTitulo'),
    btnDescargarConfig: $('btnDescargarConfig'),
    btnMiArchivo: $('btnMiArchivo'),
    inpMiArchivo: $('inpMiArchivo'),
    btnResumen: $('btnResumen'),
    btnLogoColores: $('btnLogoColores'),
    codigoTemporal: $('codigoTemporal'),
    codigoLicencia: $('codigoLicencia'),
    s30AyudaWebApp: $('s30AyudaWebApp'),
    s30AyudaHoja: $('s30AyudaHoja'),
    s30HojaOpc: $('s30HojaOpc'),
    s30Revision: $('s30Revision'),
    s30Listo: $('s30Listo'),
    s30Direccion: $('s30Direccion')
  };

  const statusIds = [
    'stWebApp','stSheet','stConexion','stDrive',
    'stDocumentos','stSeguridad','stFinal'
  ];

  let instalacionCompleta = false;
  let operacionEnCurso = false;
  let verificacionEnCurso = false;
  let promesaVerificacion = null;
  let resolverConfirmacion = null;
  let bootstrapMemoria = ''; /* 1.3.0: el código temporal no se guarda en el navegador */
  let ultimoResultado = null;
  let s26Timer = null;
  let hojaPropia = false; /* 1.4.0: la copia de la plantilla trae su propia hoja */
  let ultimoEstado = null;

  function texto(v) {
    return String(v === null || v === undefined ? '' : v).trim();
  }

  function webAppValida(url) {
    try {
      const u = new URL(texto(url));
      return u.protocol === 'https:' &&
        u.hostname === 'script.google.com' &&
        /^\/macros\/s\/[^/]+\/exec\/?$/.test(u.pathname);
    } catch (_e) {
      return false;
    }
  }

  function spreadsheetRefPareceValida(valor) {
    const ref = texto(valor);
    if (!ref) return false;

    if (/^[a-zA-Z0-9_-]{20,}$/.test(ref)) return true;

    try {
      const u = new URL(ref);
      if (u.protocol !== 'https:') return false;
      if (!['docs.google.com', 'drive.google.com'].includes(u.hostname)) return false;
      return /\/spreadsheets\/d\/[a-zA-Z0-9_-]{20,}/.test(u.pathname) ||
        /[?&]id=[a-zA-Z0-9_-]{20,}/.test(u.search);
    } catch (_e) {
      return false;
    }
  }

  function endpoint() {
    const url = texto(refs.webAppUrl.value);
    if (!webAppValida(url)) {
      throw new Error('Pegue una URL válida /exec del Web App de esta instalación.');
    }
    return url.replace(/\/+$/, '');
  }

  function setMensaje(msg, tipo) {
    refs.mensaje.className = 'notice' + (tipo ? ' ' + tipo : '');
    refs.mensaje.textContent = tipo === 'bad' ? s30Simple(msg) : (msg || '');
  }

  /* 1.4.0: errores técnicos → palabras simples (el mensaje original queda al final, entre paréntesis). */
  function s30Simple(msg) {
    const m = texto(msg);
    const reglas = [
      [/failed to fetch|networkerror|load failed|network request failed/i,
        'No hubo respuesta del sistema. Revise: 1) que en «Implementar» eligió «Cualquier usuario»; 2) que la dirección termine en /exec; 3) su internet.'],
      [/HTTP 404/i, 'Esa dirección no existe. Copie otra vez la dirección /exec desde «Implementar → Gestionar implementaciones».'],
      [/HTTP (401|403)/i, 'Google no dejó entrar. En «Implementar» ponga «Quién tiene acceso: Cualquier usuario» y cree una «Nueva versión».'],
      [/no devolvi[oó] JSON/i, 'Google respondió con una página en vez del sistema. Casi siempre falta autorizar: en Apps Script toque «Implementar → Nueva implementación», acepte los permisos y copie la dirección /exec nueva.'],
      [/bootstrap de instalaci[oó]n no preparado/i, 'Falta el código temporal. En Apps Script elija la función iasynPaso2CodigoInstalacion, toque «Ejecutar» y pegue aquí el código que aparece.'],
      [/expir[oó]/i, 'El código temporal ya venció (dura 30 minutos). Genere otro con iasynPaso2CodigoInstalacion y péguelo.'],
      [/c[oó]digo temporal.*no es v[aá]lido/i, 'El código temporal no coincide. Cópielo otra vez completo (empieza con IASYN-).'],
      [/web app no es v[aá]lida|URL v[aá]lida \/exec/i, 'La dirección debe terminar en /exec. Cópiela desde «Implementar».'],
      [/openById|No se encontr[oó].*hoja|spreadsheet/i, 'No se pudo abrir la hoja. Si usó la plantilla, deje vacío el campo de la hoja; si no, pegue la dirección completa de la hoja.']
    ];
    for (let i = 0; i < reglas.length; i++) {
      if (reglas[i][0].test(m)) return reglas[i][1] + (m && reglas[i][1] !== m ? ' (Detalle: ' + m + ')' : '');
    }
    return m;
  }

  /* 1.4.0: revisa la dirección mientras se escribe y explica qué está mal. */
  function s30RevisarDireccion(valor) {
    const v = texto(valor);
    if (!v) return { ok: false, msg: 'Es la dirección que Google muestra al tocar «Implementar». Debe terminar en /exec.', tipo: '' };
    if (webAppValida(v)) return { ok: true, msg: '✅ Dirección correcta.', tipo: 'ok' };
    if (/\/dev\/?$/.test(v)) return { ok: false, msg: 'Esa termina en /dev (es la de prueba de Google). Use la que termina en /exec.', tipo: 'bad' };
    if (/docs\.google\.com\/spreadsheets/.test(v)) return { ok: false, msg: 'Esa es la dirección de la HOJA. Péguela abajo; aquí va la del sistema (/exec).', tipo: 'bad' };
    if (/script\.google\.com\/(home|d\/)/.test(v)) return { ok: false, msg: 'Esa es la dirección del editor. Toque «Implementar → Gestionar implementaciones» y copie la que termina en /exec.', tipo: 'bad' };
    if (/googleusercontent\.com/.test(v)) return { ok: false, msg: 'Esa dirección es temporal de Google. Copie la que empieza con https://script.google.com/macros/s/ y termina en /exec.', tipo: 'bad' };
    if (/^http:\/\//i.test(v)) return { ok: false, msg: 'Debe empezar con https://', tipo: 'bad' };
    return { ok: false, msg: 'No parece la dirección del sistema. Debe ser https://script.google.com/macros/s/…/exec', tipo: 'bad' };
  }
  function s30PintarDireccion() {
    const r = s30RevisarDireccion(refs.webAppUrl.value);
    if (refs.s30AyudaWebApp) {
      refs.s30AyudaWebApp.className = 's30-ayuda' + (r.tipo ? ' ' + r.tipo : '');
      refs.s30AyudaWebApp.textContent = r.msg;
    }
    return r.ok;
  }

  /* 1.4.0: pasos de arriba (1 Dirección · 2 Datos · 3 Instalar · 4 ¡Listo!) */
  function s30Paso(n) {
    for (let i = 1; i <= 4; i++) {
      const el = $('s30Paso' + i);
      if (!el) continue;
      el.classList.toggle('hecho', i < n || (n === 4 && i === 4));
      el.classList.toggle('activo', i === n && n !== 4);
    }
  }
  function s30PasoSegunCampos() {
    if (instalacionCompleta) return;
    s30Paso(webAppValida(refs.webAppUrl.value) ? 2 : 1);
  }

  function s30PintarHoja() {
    if (refs.s30HojaOpc) refs.s30HojaOpc.textContent = hojaPropia ? '(no hace falta)' : '*';
    if (refs.s30AyudaHoja) {
      refs.s30AyudaHoja.className = 's30-ayuda' + (hojaPropia ? ' ok' : '');
      refs.s30AyudaHoja.innerHTML = hojaPropia
        ? '✅ Esta copia trae su propia hoja (plantilla). Puede dejar este campo vacío.'
        : 'Si usó la <b>plantilla maestra</b> no hace falta: IASYN usa la hoja de esa copia.';
    }
  }

  function s30DireccionSistema() {
    return location.origin + location.pathname.replace(/[^/]*$/, '') + 'login.html';
  }

  /* 1.4.0: revisión final ✅/❌ en palabras simples */
  function s30PintarRevision(r, estado) {
    const el = refs.s30Revision;
    if (!el) return;
    r = r || {};
    estado = estado || r.estado || ultimoEstado || {};
    const p = r.prueba_final || null;
    const drive = estado.drive || {};
    const seg = estado.seguridad || {};
    const firma = (r.firma_con_codigo !== undefined) ? r.firma_con_codigo : estado.firma_con_codigo;
    const items = [];
    if (p) {
      items.push([p.pestanas >= 52 && !(p.faltan && p.faltan.length), 'Hoja con ' + (p.pestanas || 0) + ' de 52 pestañas', p.faltan && p.faltan.length ? 'Faltan: ' + p.faltan.join(', ') : '']);
    } else if (estado.instalacion_base) {
      items.push([estado.instalacion_base.instalado === true, 'Hoja de la clínica registrada', '']);
    }
    items.push([!!(drive.root && drive.root.ok) && !!(drive.documentos_clinicos ? drive.documentos_clinicos.ok : true), 'Carpetas en Google Drive', '']);
    items.push([p ? p.admin_listo === true : seg.usuarios_configurados === true, 'El administrador puede entrar', '']);
    if (p) items.push([p.lee_pacientes === true, 'Se leen los pacientes', '']);
    if (firma !== undefined) {
      items.push([firma === true, firma === true ? 'Firma: ya tiene código para conectar computadoras' : 'Firma: falta conectar computadoras',
        firma === true ? '' : 'Entre como administrador → Configuración → Firma → «Código para conectar computadoras».', firma === true ? '' : 'configuracion.html#firma']);
    }
    el.innerHTML = items.map(function (it) {
      return '<div class="s30-item"><span class="ic">' + (it[0] ? '✅' : '❌') + '</span><div>' + s26Esc(it[1]) +
        (it[2] ? '<small>' + s26Esc(it[2]) + '</small>' : '') + '</div>' +
        (it[3] ? '<a href="' + s26Esc(it[3]) + '">Cómo</a>' : '') + '</div>';
    }).join('');
    el.style.display = items.length ? 'block' : 'none';
  }

  function s30MostrarListo(mostrar) {
    if (!refs.s30Listo) return;
    if (refs.s30Direccion) refs.s30Direccion.textContent = s30DireccionSistema();
    refs.s30Listo.style.display = mostrar ? 'block' : 'none';
    if (mostrar) { s30Paso(4); try { refs.s30Listo.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_e) {} }
  }

  function setStatus(id, estado, detalle) {
    const el = $(id);
    if (!el) return;
    const pill = el.querySelector('.pill');
    const small = el.querySelector('small');

    el.classList.remove('ok','warn','bad');
    pill.classList.remove('ok','warn','bad');

    const mapa = {
      ok: ['ok','Correcto'],
      warn: ['warn','Atención'],
      bad: ['bad','Error'],
      pending: ['', 'Pendiente']
    };
    const cfg = mapa[estado] || mapa.pending;
    if (cfg[0]) {
      el.classList.add(cfg[0]);
      pill.classList.add(cfg[0]);
    }
    pill.textContent = cfg[1];
    if (detalle) small.textContent = detalle;
  }

  function resetStatus() {
    statusIds.forEach(id => setStatus(id, 'pending'));
  }

  function setModoInstalacion(completo) {
    instalacionCompleta = completo === true;

    if (refs.modoInstalacion) {
      refs.modoInstalacion.textContent = instalacionCompleta
        ? 'Modo diagnóstico · instalación completa'
        : 'Modo instalación · pendiente de completar';

      refs.modoInstalacion.classList.toggle('ok', instalacionCompleta);
      refs.modoInstalacion.classList.toggle('warn', !instalacionCompleta);
    }

    if (refs.proteccionInstalacion) {
      refs.proteccionInstalacion.classList.toggle('ok', instalacionCompleta);
      refs.proteccionInstalacion.classList.toggle('warn', !instalacionCompleta);
      refs.proteccionInstalacion.textContent = instalacionCompleta
        ? 'La instalación ya está completa. El botón de instalación queda bloqueado; utilice “Verificar conexión” para diagnóstico.'
        : 'Antes de instalar, IASYN verificará nuevamente el estado y pedirá confirmación explícita. Una instalación ya completa no se volverá a ejecutar desde esta pantalla.';
    }

    if (
      instalacionCompleta &&
      refs.modalConfirmacion &&
      refs.modalConfirmacion.classList.contains('show')
    ) {
      cerrarConfirmacion(false);
    }

    const t = refs.btnInstalar.querySelector('.btn-text');
    if (t && !operacionEnCurso) {
      t.textContent = instalacionCompleta ? 'Instalación completa' : 'Instalar IASYN';
    }

    refs.btnInstalar.disabled =
      operacionEnCurso || verificacionEnCurso || instalacionCompleta;
  }

  function setLoading(cargando) {
    operacionEnCurso = Boolean(cargando);
    refs.btnInstalar.disabled =
      operacionEnCurso || verificacionEnCurso || instalacionCompleta;
    refs.btnVerificar.disabled = operacionEnCurso || verificacionEnCurso;
    refs.btnInstalar.classList.toggle('loading', operacionEnCurso);

    const t = refs.btnInstalar.querySelector('.btn-text');
    if (t) {
      t.textContent = operacionEnCurso
        ? 'Instalando…'
        : (instalacionCompleta ? 'Instalación completa' : 'Instalar IASYN');
    }
  }

  function setVerificando(cargando) {
    verificacionEnCurso = Boolean(cargando);
    refs.btnVerificar.disabled = verificacionEnCurso || operacionEnCurso;
    refs.btnInstalar.disabled =
      verificacionEnCurso || operacionEnCurso || instalacionCompleta;

    refs.btnVerificar.textContent = verificacionEnCurso
      ? 'Verificando…'
      : 'Verificar conexión';
  }


  async function leerJson(res) {
    const txt = await res.text();
    try {
      return JSON.parse(txt);
    } catch (_e) {
      throw new Error('El Web App respondió, pero no devolvió JSON válido.');
    }
  }

  async function apiGet(accion) {
    const base = endpoint();
    const url = base + '?accion=' + encodeURIComponent(accion) + '&t=' + Date.now();
    const res = await fetchConTiempoLimite(url, { method: 'GET', cache: 'no-store' });
    if (!res.ok) throw new Error('Error HTTP ' + res.status + '.');
    return leerJson(res);
  }

  async function apiPost(accion, data) {
    const base = endpoint();
    const res = await fetchConTiempoLimite(base, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ accion: accion, data: data || {} })
    });
    if (!res.ok) throw new Error('Error HTTP ' + res.status + '.');
    return leerJson(res);
  }

  async function fetchConTiempoLimite(url, opciones) {
    const controlador = new AbortController();
    const temporizador = window.setTimeout(function () {
      controlador.abort();
    }, TIEMPO_ESPERA_MS);

    try {
      return await fetch(
        url,
        Object.assign({}, opciones || {}, { signal: controlador.signal })
      );
    } catch (error) {
      if (error && error.name === 'AbortError') {
        throw new Error(
          'La verificación tardó demasiado. Puede intentar “Verificar conexión” nuevamente.'
        );
      }
      throw error;
    } finally {
      window.clearTimeout(temporizador);
    }
  }

  async function obtenerBootstrapInstalacion_() {
    let codigo = texto(refs.codigoTemporal ? refs.codigoTemporal.value : '') || texto(bootstrapMemoria);
    if (codigo) return codigo;

    codigo = texto(await (window.iasynTextoSN||window.prompt)(
      'Código temporal de instalación IASYN\n\n' +
      'En el Apps Script de ESTA copia elija la función\n' +
      'iasynPaso2CodigoInstalacion y toque «Ejecutar».\n\n' +
      'Luego copie aquí el código temporal mostrado.\n' +
      'El código no se guarda en GitHub y caduca automáticamente.'
    ));

    if (codigo) {
      bootstrapMemoria = codigo;
    }

    return codigo;
  }


  function pintarEstado(data) {
    data = data || {};
    ultimoEstado = data;
    if (data.hoja_propia !== undefined) { hojaPropia = data.hoja_propia === true; s30PintarHoja(); }
    const base = data.instalacion_base || {};
    const conn = data.conexion || {};
    const drive = data.drive || {};
    const seguridad = data.seguridad || {};

    setStatus(
      'stWebApp',
      webAppValida(texto(refs.webAppUrl.value)) ? 'ok' : 'bad',
      webAppValida(texto(refs.webAppUrl.value)) ? 'Endpoint /exec válido' : 'Falta URL /exec válida'
    );

    setStatus(
      'stSheet',
      base.instalado && base.spreadsheet_id_guardado ? 'ok' : 'warn',
      base.spreadsheet_nombre_guardado || 'Aún no registrado'
    );

    setStatus(
      'stConexion',
      conn.success && conn.coincide_con_registro_instalacion !== false
        ? 'ok'
        : (base.instalado ? 'warn' : 'pending'),
      conn.success
        ? ('Fuente: ' + (conn.fuente || 'IASYN_SPREADSHEET_ID'))
        : 'Pendiente de instalación'
    );

    setStatus(
      'stDrive',
      drive.root && drive.root.ok ? 'ok' : (base.instalado ? 'warn' : 'pending'),
      drive.root && drive.root.nombre ? drive.root.nombre : 'Raíz no verificada'
    );

    setStatus(
      'stDocumentos',
      drive.documentos_clinicos && drive.documentos_clinicos.ok
        ? 'ok'
        : (base.instalado ? 'warn' : 'pending'),
      drive.documentos_clinicos && drive.documentos_clinicos.nombre
        ? drive.documentos_clinicos.nombre
        : 'Carpeta no verificada'
    );

    setStatus(
      'stSeguridad',
      seguridad.hoja_usuarios_existe === true ? 'ok' : (base.instalado ? 'warn' : 'pending'),
      seguridad.usuarios_configurados === true
        ? 'Seguridad configurada'
        : (seguridad.total_usuarios !== undefined
            ? (seguridad.total_usuarios + ' usuario(s) registrado(s)')
            : 'Pendiente')
    );

    setStatus(
      'stFinal',
      data.completo === true ? 'ok' : (data.estado_setup === 'ERROR' ? 'bad' : 'warn'),
      data.completo === true
        ? 'Instalación técnica completa'
        : (data.estado_setup || 'Pendiente')
    );

    setModoInstalacion(data.completo === true);
    if (data.completo === true) { s30Paso(4); s30PintarRevision({}, data); }

  }

  /* 1.3.0: aviso si el script pegado es anterior al SCRIB 26 (solo avisa, no bloquea). */
  function s26AvisoScriptViejo(data) {
    data = data || {};
    if (data.completo !== true && !(Number(data.scrib) >= 26)) {
      setMensaje(
        'Aviso: el script pegado en Apps Script parece de una versión anterior (antes del SCRIB 26). ' +
        'Pegue el script nuevo y publique «Nueva versión» antes de instalar; si no, no se crearán las pestañas.',
        'warn'
      );
    }
  }

  function mostrarResultadoInstalacion(r) {
    ultimoResultado = r || null;
    s26PintarPrueba(r);
    const estado = (r && r.estado) || {};
    pintarEstado(estado);
    s30PintarRevision(r, estado);
    s30MostrarListo(!!(r && r.success === true && r.sin_cambios !== true));
    if (r && r.success === true && r.sin_cambios !== true) s32Amarrar(r); /* 1.6.0 */

    if (r && r.administrador_inicial && r.administrador_inicial.creado === true) {
      refs.credUsuario.textContent = r.administrador_inicial.usuario || 'admin';
      if (r.administrador_inicial.clave_elegida === true) {
        if (refs.credClaveTitulo) refs.credClaveTitulo.textContent = 'Contraseña';
        refs.credClave.textContent = 'La que usted eligió (no se muestra)';
      } else {
        if (refs.credClaveTitulo) refs.credClaveTitulo.textContent = 'Clave temporal';
        refs.credClave.textContent = r.administrador_inicial.clave_temporal || '';
      }
      refs.credenciales.style.display = 'block';
    } else {
      refs.credenciales.style.display = 'none';
    }

    const url = texto(refs.webAppUrl.value);
    if (webAppValida(url) && r && r.success === true && r.sin_cambios !== true) {
      refs.lineaConfig.textContent =
        "const IASYN_INSTALLATION_WEB_APP_URL = '" +
        url.replace(/'/g, "\\'") +
        "';";
      refs.frontendPaso.style.display = 'block';
    }
  }

  function cerrarConfirmacion(valor) {
    if (!refs.modalConfirmacion) return;

    refs.modalConfirmacion.classList.remove('show');
    refs.modalConfirmacion.setAttribute('aria-hidden', 'true');

    const resolver = resolverConfirmacion;
    resolverConfirmacion = null;

    if (resolver) resolver(Boolean(valor));
  }

  function solicitarConfirmacionInstalacion() {
    if (!refs.modalConfirmacion) {
      return Promise.resolve(
        (window.iasynSiNo||window.confirm)(
          '¿Desea instalar IASYN en esta base?\n\n' +
          'Esta operación preparará la infraestructura.\n' +
          'No elimina datos clínicos.'
        )
      );
    }

    refs.confirmSheet.textContent = texto(refs.spreadsheetRef.value) || (hojaPropia ? 'La hoja de esta copia (plantilla)' : '—');
    refs.confirmWebApp.textContent = texto(refs.webAppUrl.value) || '—';

    refs.modalConfirmacion.classList.add('show');
    refs.modalConfirmacion.setAttribute('aria-hidden', 'false');

    return new Promise(resolve => {
      resolverConfirmacion = resolve;
      setTimeout(() => refs.btnConfirmarInstalacion.focus(), 0);
    });
  }

  async function verificarEstadoActual() {
    const estado = await apiGet('iasynInstaladorEstado');

    if (!estado || estado.success !== true) {
      throw new Error(
        estado && estado.message
          ? estado.message
          : 'No se pudo leer el estado del instalador.'
      );
    }

    pintarEstado(estado);
    return estado;
  }

  async function verificar() {
    if (operacionEnCurso) return null;

    /*
     * Una verificación ya activa se reutiliza. Esto conserva el botón y su
     * función, pero evita dos diagnósticos simultáneos contra Apps Script.
     */
    if (promesaVerificacion) return promesaVerificacion;

    const completoConocidoAntes = instalacionCompleta;

    promesaVerificacion = (async function () {
      setVerificando(true);
      resetStatus();
      refs.credenciales.style.display = 'none';
      refs.frontendPaso.style.display = 'none';
      if (refs.s30Revision) refs.s30Revision.style.display = 'none';
      s30MostrarListo(false);

      try {
        const url = endpoint();
        localStorage.setItem(STORAGE_WEBAPP, url);
        setStatus('stWebApp','ok','Endpoint /exec válido');
        setMensaje('Conectando con el Web App…');

        const estado = await verificarEstadoActual();

        const esTrabajo = !!(s31UrlTrabajo && s31UrlTrabajo === url);
        setMensaje(
          estado.completo
            ? (esTrabajo
              ? '⚠ Esta dirección es la de su sistema de TRABAJO (ya instalado). Para una clínica nueva pegue la /exec de SU copia.'
              : '⚠ Este sistema ya está instalado. Si es una clínica nueva, revise la dirección /exec: no es la de su copia. (Modo diagnóstico, no se cambia nada.)')
            : 'Conexión correcta. Puede ejecutar la instalación cuando haya confirmado que este Sheet y este Web App pertenecen a la misma copia.',
          estado.completo ? 'warn' : ''
        );
        s26AvisoScriptViejo(estado);

        return estado;
      } catch (error) {
        /*
         * Un fallo temporal de red no debe convertir una instalación que ya
         * conocíamos como COMPLETA en una pantalla instalable. Se conserva
         * el bloqueo previo hasta una verificación válida posterior.
         */
        setModoInstalacion(completoConocidoAntes === true);
        setStatus('stWebApp','bad','No se pudo validar el endpoint');
        if (completoConocidoAntes === true) {
          setStatus('stFinal','warn','Instalación completa conocida · diagnóstico no disponible temporalmente');
        }
        setMensaje(error.message || String(error), 'bad');
        return null;
      } finally {
        setVerificando(false);
        promesaVerificacion = null;
      }
    })();

    return promesaVerificacion;
  }

  async function instalar() {
    if (operacionEnCurso) return;

    if (verificacionEnCurso) {
      setMensaje('Espere a que termine la verificación actual antes de instalar.');
      return;
    }

    if (instalacionCompleta) {
      setMensaje(
        'IASYN ya está instalado. Utilice “Verificar conexión” para diagnóstico; no se ejecutó ninguna reinstalación.',
        'ok'
      );
      return;
    }

    resetStatus();
    refs.credenciales.style.display = 'none';
    refs.frontendPaso.style.display = 'none';

    const webApp = texto(refs.webAppUrl.value);
    const sheet = texto(refs.spreadsheetRef.value);
    const root = texto(refs.driveRootRef.value);

    if (!webAppValida(webApp)) {
      setStatus('stWebApp','bad','URL /exec inválida');
      setMensaje('Pegue la URL /exec del Web App propio de esta copia.', 'bad');
      refs.webAppUrl.focus();
      return;
    }

    if (!sheet && !hojaPropia) {
      setStatus('stSheet','bad','Falta la hoja');
      setMensaje('Pegue la dirección de la hoja de Google de esta clínica. (Si usó la plantilla maestra, toque antes «Verificar conexión».)', 'bad');
      refs.spreadsheetRef.focus();
      return;
    }

    if (sheet && !spreadsheetRefPareceValida(sheet)) {
      setStatus('stSheet','bad','Referencia del Sheet inválida');
      setMensaje(
        'La referencia del Google Sheet no parece válida. Pegue la URL completa de Sheets o su ID.',
        'bad'
      );
      refs.spreadsheetRef.focus();
      return;
    }

    const claveAdmin = refs.claveAdmin ? String(refs.claveAdmin.value || '') : '';
    const claveAdmin2 = refs.claveAdmin2 ? String(refs.claveAdmin2.value || '') : '';
    if (claveAdmin || claveAdmin2) {
      if (claveAdmin.length < 8 || !/[A-Za-z]/.test(claveAdmin) || !/[0-9]/.test(claveAdmin)) {
        s31AvisoClave(true);
        setMensaje('La contraseña del administrador debe tener al menos 8 caracteres, con letras y números.', 'bad');
        refs.claveAdmin.focus();
        return;
      }
      if (claveAdmin !== claveAdmin2) {
        s31AvisoClave2(true);
        setMensaje('Las dos contraseñas no son iguales. Escríbalas otra vez.', 'bad');
        refs.claveAdmin2.focus();
        return;
      }
    }

    /* 1.6.0 · licencia: si la tienda dijo que el código no sirve, se corrige antes (o se deja vacío).
       Si la tienda no responde, se instala igual que antes. */
    const s32Cod = s32CodigoCampo();
    if (s32Cod) {
      if (!S32_FORMATO.test(s32Cod)) {
        s32Pintar('mal', 'El código de licencia no tiene la forma correcta', 'Debe ser así: IAS-261206-K7M2Q. Corríjalo o deje la casilla vacía.');
        setMensaje('Revise el código de licencia (o deje la casilla vacía).', 'bad');
        refs.codigoLicencia.focus();
        return;
      }
      if (s32Lic.codigo !== s32Cod) await s32Validar();
      if (s32Lic.codigo === s32Cod && s32Lic.resultado === 'mal') {
        setMensaje('La licencia no sirve para instalar: ' + (s32Lic.mensaje || 'revise el código') + ' Corríjala o deje la casilla vacía.', 'bad');
        refs.codigoLicencia.focus();
        return;
      }
    }

    let confirmado = false;
    try {
      confirmado = await solicitarConfirmacionInstalacion();
    } catch (_e) {
      confirmado = false;
    }

    if (!confirmado) {
      setMensaje('Instalación cancelada. No se realizaron cambios.');
      return;
    }

    setLoading(true);
    s30Paso(3);
    if (refs.s30Revision) refs.s30Revision.style.display = 'none';
    s30MostrarListo(false);

    try {
      localStorage.setItem(STORAGE_WEBAPP, webApp);
      setStatus('stWebApp','ok','Endpoint /exec válido');

      /*
       * BLINDAJE ANTIRREINSTALACIÓN:
       * antes de cualquier POST se vuelve a consultar el backend.
       * Si ya está COMPLETO, la interfaz se detiene sin ejecutar instalación.
       */
      setMensaje('Verificando que esta instalación no esté ya completa…');
      const preflight = await verificarEstadoActual();

      if (preflight.completo === true) {
        refs.frontendPaso.style.display = 'none';
        refs.credenciales.style.display = 'none';
        setMensaje(
          'IASYN ya estaba instalado. No se envió ninguna orden de reinstalación.',
          'ok'
        );
        return;
      }

      const bootstrap = await obtenerBootstrapInstalacion_();
      if (!bootstrap) {
        setMensaje('Instalación cancelada: no se ingresó el código temporal de instalación.');
        return;
      }

      setMensaje('IASYN está preparando la instalación. No cierre esta página…');
      s26IniciarBarra();

      let r;
      try {
      r = await apiPost('iasynInstaladorEjecutar', {
        version_cliente: VERSION,
        web_app_url: webApp,
        spreadsheet_ref: sheet,
        drive_root_ref: root,
        crear_drive_si_falta: true,
        crear_administrador_si_vacio: true,
        bootstrap_token: bootstrap,
        clave_admin: claveAdmin,
        activar_respaldo: !!(refs.chkRespaldo && refs.chkRespaldo.checked),
        licencia_codigo: texto(refs.codigoLicencia ? refs.codigoLicencia.value : '').toUpperCase() /* 1.4.0 · 1.6.0: el SCRIB 32 lo guarda en la clínica (IASYN_LICENCIA_CODIGO) */
      });
      } catch (errLento) {
        /* 1.5.0 · CASO LENTO: Google puede tardar más de 1 minuto en crear todo. Antes salía «Error»
           aunque el servidor terminaba bien. Ahora: «sigue trabajando» y se revisa sola (solo lectura). */
        if (!s31EsLento(errLento)) throw errLento;
        if (refs.claveAdmin) refs.claveAdmin.value = '';
        if (refs.claveAdmin2) refs.claveAdmin2.value = '';
        bootstrapMemoria = '';
        if (refs.codigoTemporal) refs.codigoTemporal.value = '';
        const terminado = await s31EsperarInstalacion();
        if (terminado) return;
        const e2 = new Error('La instalación sigue trabajando en Google. Espere 1 o 2 minutos y toque «Verificar conexión»: se mostrará completa. No vuelva a instalar.');
        e2.sigue = true;
        throw e2;
      }
      if (refs.claveAdmin) refs.claveAdmin.value = '';
      if (refs.claveAdmin2) refs.claveAdmin2.value = '';
      s26TerminarBarra(r && r.success === true);

      if (!r || r.success !== true) {
        throw new Error(
          r && r.message
            ? r.message
            : 'La instalación no pudo completarse.'
        );
      }

      bootstrapMemoria = '';
      if (refs.codigoTemporal) refs.codigoTemporal.value = '';
      mostrarResultadoInstalacion(r);

      setMensaje(
        r.sin_cambios
          ? 'IASYN ya estaba instalado. El backend confirmó que no se realizaron cambios destructivos.'
          : 'IASYN quedó instalado correctamente. Revise la lista de abajo.',
        'ok'
      );

    } catch (error) {
      const msg = error && error.message ? error.message : String(error);
      if (/bootstrap|código temporal|codigo temporal/i.test(msg)) {
        bootstrapMemoria = '';
        if (refs.codigoTemporal) refs.codigoTemporal.value = '';
      }
      s30PasoSegunCampos();
      if (error && error.sigue) {
        setStatus('stFinal','warn','Sigue trabajando · revise en un momento');
        setMensaje(msg, 'warn');
      } else {
        s26TerminarBarra(false);
        setStatus('stFinal','bad','Instalación no completada');
        setMensaje(msg, 'bad');
      }
    } finally {
      setLoading(false);
    }
  }

  /* ===== 1.5.0 · aviso de contraseña JUNTO a la casilla (letra grande) ===== */
  function s31Falta(c) {
    const f = [];
    if (c.length < 8) f.push('mínimo 8 caracteres (lleva ' + c.length + ')');
    if (!/[A-Za-z]/.test(c)) f.push('al menos una letra');
    if (!/[0-9]/.test(c)) f.push('al menos un número');
    return f;
  }
  function s31Caja(id) {
    const inp = $(id); if (!inp) return null;
    let d = document.getElementById(id + 'Aviso');
    if (!d) { d = document.createElement('div'); d.id = id + 'Aviso'; d.className = 's31-aviso'; d.setAttribute('role', 'alert'); inp.parentNode.parentNode.insertBefore(d, inp.parentNode.nextSibling); }
    return d;
  }
  function s31AvisoClave(forzar) {
    const c = refs.claveAdmin ? String(refs.claveAdmin.value || '') : '', d = s31Caja('claveAdmin'); if (!d) return;
    const f = c ? s31Falta(c) : [];
    if (!c && !forzar) { d.textContent = ''; d.className = 's31-aviso'; return; }
    d.textContent = f.length ? '⚠ Falta: ' + f.join(', ') + '.' : '✓ Contraseña válida';
    d.className = 's31-aviso ' + (f.length ? 'mal' : 'bien');
    if (refs.claveAdmin) refs.claveAdmin.setAttribute('aria-invalid', f.length ? 'true' : 'false');
  }
  function s31AvisoClave2(forzar) {
    const a = refs.claveAdmin ? String(refs.claveAdmin.value || '') : '', b2 = refs.claveAdmin2 ? String(refs.claveAdmin2.value || '') : '', d = s31Caja('claveAdmin2'); if (!d) return;
    if (!b2 && !forzar) { d.textContent = ''; d.className = 's31-aviso'; return; }
    const igual = a === b2 && !!b2;
    d.textContent = igual ? '✓ Coinciden' : '⚠ Las dos contraseñas no son iguales.';
    d.className = 's31-aviso ' + (igual ? 'bien' : 'mal');
  }
  if (refs.claveAdmin) refs.claveAdmin.addEventListener('input', function () { s31AvisoClave(false); if (refs.claveAdmin2 && refs.claveAdmin2.value) s31AvisoClave2(false); });
  if (refs.claveAdmin2) refs.claveAdmin2.addEventListener('input', function () { s31AvisoClave2(false); });

  /* ===== 1.5.0 · caso lento: esperar y revisar sola ===== */
  function s31EsLento(e) {
    const m = String(e && e.message || e || '');
    return /tardó demasiado|Failed to fetch|NetworkError|Load failed|network/i.test(m);
  }
  async function s31EsperarInstalacion() {
    const inicio = Date.now(), LIMITE = 4 * 60 * 1000;
    setStatus('stFinal','warn','Sigue trabajando…');
    while (Date.now() - inicio < LIMITE) {
      const seg = Math.round((Date.now() - inicio) / 1000);
      setMensaje('⏳ Google sigue creando su sistema (' + seg + ' s). No cierre esta página: se revisa sola cada pocos segundos.', 'warn');
      await new Promise(function (ok) { setTimeout(ok, S31_ESPERA_MS); });
      try {
        const estado = await verificarEstadoActual();
        if (estado && estado.completo === true) {
          s26TerminarBarra(true);
          mostrarResultadoInstalacion({ success: true, estado: estado, verificado_despues: true });
          setStatus('stFinal','ok','Instalación completa');
          setMensaje('IASYN quedó instalado correctamente (Google tardó un poco más de lo normal). Revise la lista de abajo.', 'ok');
          return true;
        }
      } catch (_e) { /* sin respuesta todavía: se sigue esperando */ }
    }
    return false;
  }

  /* ===== 1.3.0 · barra de avance ===== */
  const S26_PASOS = [
    'Revisando el código temporal…',
    'Creando las pestañas de la hoja (52)…',
    'Poniendo la hora de Ecuador…',
    'Preparando carpetas en Google Drive…',
    'Creando el administrador…',
    'Haciendo la prueba final…'
  ];
  function s26IniciarBarra() {
    if (!refs.s26Barra) return;
    let i = 0;
    refs.s26Barra.style.display = 'block';
    refs.s26Relleno.style.width = '6%';
    refs.s26Paso.textContent = S26_PASOS[0];
    clearInterval(s26Timer);
    s26Timer = setInterval(() => {
      i = Math.min(i + 1, S26_PASOS.length - 1);
      refs.s26Relleno.style.width = Math.round(((i + 1) / (S26_PASOS.length + 1)) * 100) + '%';
      refs.s26Paso.textContent = 'Paso ' + (i + 1) + ' de ' + S26_PASOS.length + ' · ' + S26_PASOS[i];
    }, 2500);
  }
  function s26TerminarBarra(ok) {
    clearInterval(s26Timer);
    if (!refs.s26Barra) return;
    refs.s26Relleno.style.width = ok ? '100%' : refs.s26Relleno.style.width;
    refs.s26Paso.textContent = ok ? 'Listo.' : 'Se detuvo. Revise el mensaje.';
  }

  /* ===== 1.3.0 · prueba final ===== */
  function s26PintarPrueba(r) {
    const el = refs.s26Prueba;
    if (!el) return;
    const p = r && r.prueba_final;
    if (!p) { el.style.display = 'none'; return; }
    el.classList.toggle('mal', p.ok !== true);
    el.textContent = p.ok === true
      ? 'Todo funciona ✓ · ' + p.pestanas + ' pestañas listas · el administrador puede entrar · se leen los pacientes. Respaldo diario: ' + (r.respaldo_diario === 'ACTIVADO' ? 'encendido' : 'apagado') + '.'
      : 'La prueba final encontró algo: ' + (p.faltan && p.faltan.length ? 'faltan ' + p.faltan.join(', ') : (p.error || 'revise el diagnóstico')) + '.';
    el.style.display = 'block';
  }

  /* ===== 1.3.0 · iasyn-config.js cambiando SOLO la línea de la dirección ===== */
  function s26CambiarSoloLinea(js, url) {
    const re = /(const\s+IASYN_INSTALLATION_WEB_APP_URL\s*=\s*)(['"])[^'"]*\2(\s*;)/;
    if (!re.test(js)) return '';
    return js.replace(re, "$1'" + url.replace(/'/g, "\\'") + "'$3");
  }
  function s26Descargar(contenido) {
    const blob = new Blob([contenido], { type: 'text/javascript' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'iasyn-config.js';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  async function s26DescargarConfig() {
    const url = texto(refs.webAppUrl.value);
    if (!webAppValida(url)) { setMensaje('Falta la URL /exec válida.', 'bad'); return; }
    try {
      const js = await fetch('iasyn-config.js?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.text() : '');
      const nuevo = s26CambiarSoloLinea(js, url);
      if (!nuevo) throw new Error('sin línea');
      s26Descargar(nuevo);
      setMensaje('Se descargó iasyn-config.js con SOLO la dirección cambiada. Súbalo al sitio de la clínica.', 'ok');
    } catch (_e) {
      setMensaje('No se pudo leer iasyn-config.js de este sitio. Use «Usar mi archivo» y elija su copia.', 'warn');
    }
  }
  function s26UsarMiArchivo(file) {
    const url = texto(refs.webAppUrl.value);
    if (!file || !webAppValida(url)) return;
    const fr = new FileReader();
    fr.onload = () => {
      const nuevo = s26CambiarSoloLinea(String(fr.result || ''), url);
      if (!nuevo) { setMensaje('Ese archivo no tiene la línea IASYN_INSTALLATION_WEB_APP_URL. Elija el iasyn-config.js correcto.', 'bad'); return; }
      s26Descargar(nuevo);
      setMensaje('Listo: su archivo se descargó con SOLO la dirección cambiada.', 'ok');
    };
    fr.readAsText(file);
  }

  /* ===== 1.3.0 · resumen imprimible (sin contraseña) ===== */
  function s26Esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  function s26Resumen() {
    const r = ultimoResultado || {};
    const p = r.prueba_final || {};
    const filas = [
      ['Fecha', new Date().toLocaleString('es-EC')],
      ['Dirección para entrar', s30DireccionSistema()],
      ['Dirección del script (/exec)', texto(refs.webAppUrl.value)],
      ['Hoja de Google', texto(refs.spreadsheetRef.value) || (hojaPropia ? 'La de esta copia (plantilla)' : '—')],
      ['Pestañas', (p.pestanas || '—') + ' de 52'],
      ['Usuario administrador', (r.administrador_inicial && r.administrador_inicial.usuario) || 'admin'],
      ['Contraseña', 'No se imprime (la guarda la clínica)'],
      ['Licencia', s32Lic.codigo ? s32Lic.codigo + (s32Lic.amarrada ? ' · amarrada a esta clínica' : ' · falta amarrar') : 'Sin licencia'],
      ['Respaldo diario', r.respaldo_diario === 'ACTIVADO' ? 'Encendido' : 'Apagado'],
      ['Prueba final', p.ok === true ? 'Todo funciona ✓' : 'Revisar']
    ];
    const w = window.open('', '_blank');
    if (!w) { setMensaje('El navegador bloqueó la ventana del resumen. Permita ventanas emergentes.', 'warn'); return; }
    w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Resumen de instalación IASYN</title>' +
      '<style>body{font-family:Arial,sans-serif;margin:32px;color:#172033}h1{font-size:20px}td{padding:8px 10px;border-bottom:1px solid #ddd;font-size:14px;vertical-align:top}td:first-child{font-weight:bold;width:38%}</style></head><body>' +
      '<h1>Resumen de instalación IASYN</h1><table>' +
      filas.map(f => '<tr><td>' + s26Esc(f[0]) + '</td><td>' + s26Esc(f[1]) + '</td></tr>').join('') +
      '</table><script>window.print()<\/script></body></html>');
    w.document.close();
  }

  async function copiarTexto(textoCopiar) {
    const txt = texto(textoCopiar);
    if (!txt) return;
    try {
      await navigator.clipboard.writeText(txt);
      setMensaje('Texto copiado al portapapeles.', 'ok');
    } catch (_e) {
      setMensaje(
        'No fue posible copiar automáticamente. Seleccione y copie el texto manualmente.'
      );
    }
  }

  refs.btnVerificar.addEventListener('click', verificar);
  refs.btnInstalar.addEventListener('click', instalar);
  refs.btnCopiarConfig.addEventListener(
    'click',
    () => copiarTexto(refs.lineaConfig.textContent)
  );

  document.querySelectorAll('[data-copy-target]').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = $(btn.getAttribute('data-copy-target'));
      copiarTexto(target ? target.textContent : '');
    });
  });

  /* ===== 1.6.0 · LICENCIA DE LA TIENDA (revisar al escribir · amarrar al terminar) =====
     Contrato: POST validarLicencia {codigo} y amarrarLicencia {codigo, url_exec, gmail, version}.
     Nunca traba: si la tienda no responde, se instala como antes y se avisa. */
  const s32Lic = { codigo: '', resultado: '', mensaje: '', datos: null, amarrada: false };
  let s32Timer = null;
  let s32Turno = 0;
  function s32CodigoCampo() {
    return texto(refs.codigoLicencia ? refs.codigoLicencia.value : '').toUpperCase().replace(/\s+/g, '');
  }
  function s32Url() {
    const u = texto(window.IASYN_TIENDA_EXEC_URL || '');
    return webAppValida(u) ? u : S32_TIENDA;
  }
  async function s32Tienda(datos) {
    const ctrl = window.AbortController ? new AbortController() : null;
    const t = setTimeout(function () { if (ctrl) ctrl.abort(); }, 15000);
    try {
      /* texto plano: Google lo acepta sin «preflight» (igual que el panel de la tienda) */
      const res = await fetch(s32Url(), { method: 'POST', body: JSON.stringify(datos), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined });
      const j = await res.json();
      return j && typeof j === 'object' ? j : null;
    } catch (_e) {
      return null;
    } finally {
      clearTimeout(t);
    }
  }
  function s32Pintar(tipo, titulo, cuerpoHtml, filas) {
    const c = $('s32LicCaja');
    if (!c) return;
    if (!tipo) { c.className = 's32-caja'; c.innerHTML = ''; return; }
    c.className = 's32-caja ver ' + tipo;
    c.innerHTML = '<b class="t">' + s26Esc(titulo) + '</b>' +
      (filas || []).map(function (f) { return '<div class="s32-fila"><span>' + s26Esc(f[0]) + '</span><strong>' + s26Esc(f[1]) + '</strong></div>'; }).join('') +
      (cuerpoHtml ? '<div>' + cuerpoHtml + '</div>' : '');
  }
  async function s32Validar() {
    const cod = s32CodigoCampo();
    const turno = ++s32Turno;
    s32Lic.codigo = cod; s32Lic.resultado = ''; s32Lic.mensaje = ''; s32Lic.datos = null; s32Lic.amarrada = false;
    if (!cod) { s32Pintar(''); return; }
    if (!S32_FORMATO.test(cod)) {
      s32Pintar('aviso', 'Revise el código', 'Debe ser así: <b>IAS-261206-K7M2Q</b>.');
      s32Lic.resultado = 'formato';
      return;
    }
    s32Pintar('espera', '⏳ Revisando la licencia en IASYN…', '');
    const r = await s32Tienda({ accion: 'validarLicencia', codigo: cod });
    if (turno !== s32Turno) return; /* el usuario cambió el código mientras tanto */
    if (!r) {
      s32Lic.resultado = 'sin_tienda';
      s32Pintar('aviso', 'No se pudo revisar la licencia ahora', 'Puede instalar igual. Al terminar se intentará amarrarla otra vez.');
      return;
    }
    if (r.ok !== true) {
      s32Lic.resultado = 'mal'; s32Lic.mensaje = String(r.mensaje || 'Licencia no válida.');
      s32Pintar('mal', '❌ ' + s32Lic.mensaje, 'Revise el código en su panel › 🔑 Licencias, o deje la casilla vacía.');
      return;
    }
    s32Lic.resultado = 'bien'; s32Lic.datos = r;
    const filas = [
      ['Clínica', r.cliente || '—'],
      ['Producto', r.producto || '—'],
      ['Usuarios', r.usuarios ? String(r.usuarios) : 'Sin límite'],
      ['Vence', r.vence || '—']
    ];
    if (r.instalada === true) {
      s32Pintar('aviso', '⚠ Licencia válida, pero ya está instalada', 'Si es <b>esta misma</b> clínica, siga. Si es otra, primero toque «♻ Liberar instalación» en su panel.', filas);
    } else if (r.color === 'amarillo' || r.color === 'naranja') {
      s32Pintar('aviso', '✅ Licencia válida · ' + (r.color === 'naranja' ? 'vencida, en días de gracia' : 'vence pronto'), '', filas);
    } else {
      s32Pintar('bien', '✅ Licencia válida', '', filas);
    }
  }
  function s32Listo(tipo, txt) {
    const el = $('s32LicListo');
    if (!el) return;
    el.className = 's32-listo-lic' + (tipo ? ' ' + tipo : '');
    el.textContent = txt || '';
  }
  async function s32Amarrar(r) {
    const cod = s32CodigoCampo();
    if (!cod || !S32_FORMATO.test(cod)) { s32Listo('aviso', 'ℹ Instalada sin licencia. Puede ponerla después en Configuración › Licencia.'); return; }
    if (s32Lic.amarrada && s32Lic.codigo === cod) { s32Listo('bien', '🔑 Licencia ' + cod + ' amarrada a esta clínica.'); return; }
    s32Listo('', '⏳ Amarrando la licencia a esta clínica…');
    const info = (r && (r.propietario || r.gmail || (r.estado && r.estado.propietario))) || '';
    const j = await s32Tienda({ accion: 'amarrarLicencia', codigo: cod, url_exec: texto(refs.webAppUrl.value).replace(/\/+$/, ''), gmail: typeof info === 'string' ? info : '', version: S32_VERSION_ERP });
    if (j && j.ok === true) {
      s32Lic.codigo = cod; s32Lic.amarrada = true;
      s32Listo('bien', '🔑 Licencia ' + cod + ' amarrada a esta clínica.');
    } else if (j) {
      s32Listo('aviso', '⚠ La licencia no se amarró: ' + String(j.mensaje || 'revise el panel') + '. El sistema sí quedó instalado.');
    } else {
      s32Listo('aviso', '⚠ La tienda no respondió. El sistema sí quedó instalado; vuelva a abrir este instalador con el código para amarrarla.');
    }
  }
  if (refs.codigoLicencia) {
    refs.codigoLicencia.addEventListener('input', function () {
      const v = s32CodigoCampo();
      if (refs.codigoLicencia.value !== v) refs.codigoLicencia.value = v;
      clearTimeout(s32Timer);
      if (!v) { s32Turno++; s32Lic.codigo = ''; s32Lic.resultado = ''; s32Pintar(''); return; }
      if (S32_FORMATO.test(v)) s32Timer = setTimeout(s32Validar, 450);
      else if (v.length >= 16) s32Pintar('aviso', 'Revise el código', 'Debe ser así: <b>IAS-261206-K7M2Q</b>.');
      else s32Pintar('');
    });
    /* El enlace del panel trae ?lic=IAS-… : se pone solo y se revisa. */
    try {
      const deEnlace = texto(new URLSearchParams(location.search).get('lic')).toUpperCase();
      if (deEnlace) {
        refs.codigoLicencia.value = deEnlace.replace(/\s+/g, '');
        if (refs.codigoLicencia.value) s32Validar();
      }
    } catch (_e) {}
  }

  /* 1.3.0: ojito para ver / ocultar la contraseña */
  document.querySelectorAll('[data-ojo]').forEach(function (b) {
    b.addEventListener('click', function () {
      const inp = $(b.getAttribute('data-ojo'));
      if (!inp) return;
      const ver = inp.type === 'password';
      inp.type = ver ? 'text' : 'password';
      b.textContent = ver ? '🙈' : '👁';
    });
  });
  if (refs.btnDescargarConfig) refs.btnDescargarConfig.addEventListener('click', s26DescargarConfig);
  if (refs.btnMiArchivo) refs.btnMiArchivo.addEventListener('click', () => refs.inpMiArchivo && refs.inpMiArchivo.click());
  if (refs.inpMiArchivo) refs.inpMiArchivo.addEventListener('change', () => { s26UsarMiArchivo(refs.inpMiArchivo.files[0]); refs.inpMiArchivo.value = ''; });
  if (refs.btnResumen) refs.btnResumen.addEventListener('click', s26Resumen);
  if (refs.btnLogoColores) refs.btnLogoColores.addEventListener('click', () => { window.location.href = 'configuracion.html'; });

  refs.btnIrLogin.addEventListener('click', function () {
    window.location.href = 'login.html';
  });

  refs.webAppUrl.addEventListener('input', function () {
    if (instalacionCompleta) {
      setModoInstalacion(false);
      setStatus(
        'stFinal',
        'warn',
        'Endpoint cambiado localmente: vuelva a verificar antes de cualquier instalación.'
      );
    }

    const ok = webAppValida(refs.webAppUrl.value);
    setStatus(
      'stWebApp',
      ok ? 'ok' : 'pending',
      ok ? 'Endpoint /exec válido' : 'Endpoint propio /exec'
    );
    s30PintarDireccion();
    s30PasoSegunCampos();
    /* 1.4.0: al pegar una dirección correcta se revisa sola (solo lectura). */
    clearTimeout(s30AutoTimer);
    if (ok) s30AutoTimer = setTimeout(function () { if (!operacionEnCurso) verificar(); }, 700);
  });
  let s30AutoTimer = null;
  const s30Btn = (id, fn) => { const b = $(id); if (b) b.addEventListener('click', fn); };
  s30Btn('s30Copiar', () => copiarTexto(s30DireccionSistema()));
  s30Btn('s30Resumen', s26Resumen);
  s30Btn('s30Login', () => { window.location.href = 'login.html'; });

  refs.spreadsheetRef.addEventListener('input', function () {
    if (instalacionCompleta) {
      setModoInstalacion(false);
      setStatus(
        'stFinal',
        'warn',
        'Sheet cambiado localmente: vuelva a verificar antes de cualquier instalación.'
      );
    }
  });

  if (refs.btnCancelarInstalacion) {
    refs.btnCancelarInstalacion.addEventListener(
      'click',
      () => cerrarConfirmacion(false)
    );
  }

  if (refs.btnConfirmarInstalacion) {
    refs.btnConfirmarInstalacion.addEventListener(
      'click',
      () => cerrarConfirmacion(true)
    );
  }

  if (refs.modalConfirmacion) {
    refs.modalConfirmacion.addEventListener('click', function (event) {
      if (event.target === refs.modalConfirmacion) {
        cerrarConfirmacion(false);
      }
    });
  }

  document.addEventListener('keydown', function (event) {
    if (
      event.key === 'Escape' &&
      refs.modalConfirmacion &&
      refs.modalConfirmacion.classList.contains('show')
    ) {
      cerrarConfirmacion(false);
    }
  });

  setModoInstalacion(false);
  s30PintarHoja();
  /* 1.4.0: si este sitio tiene la guía, se abre la de aquí; si no, la central (iasyndigital.fyi). */
  (function () {
    const a = $('s30Guia');
    if (!a) return;
    fetch('herramientas-proveedor/guia-nueva-clinica.html', { method: 'HEAD', cache: 'no-store' })
      .then(r => { if (r && r.ok) a.href = 'herramientas-proveedor/guia-nueva-clinica.html#implementar'; })
      .catch(() => {});
  })();

  /* 1.5.0 · LA DIRECCIÓN /exec YA NO SE RELLENA SOLA. Antes se copiaba la de iasyn-config.js (= su sistema de
     TRABAJO, porque la pantalla es la misma para todas las clínicas) o la última usada: riesgo de instalar en el
     sistema equivocado. Ahora el campo empieza vacío; la última usada se ofrece en un botón, y se revisa al pegarla. */
  /* Dirección del sistema de TRABAJO (la de iasyn-config.js): solo para AVISAR si alguien la pega aquí. */
  fetch('iasyn-config.js?t=' + Date.now(), { cache: 'no-store' })
    .then(r => (r && r.ok ? r.text() : ''))
    .then(js => { const m = /IASYN_INSTALLATION_WEB_APP_URL\s*=\s*['"]([^'"]+)['"]/.exec(String(js || '')); s31UrlTrabajo = m ? texto(m[1]) : ''; })
    .catch(() => {});
  const guardado = texto(localStorage.getItem(STORAGE_WEBAPP));
  if (webAppValida(guardado) && refs.webAppUrl && refs.webAppUrl.parentNode) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 's31-ultima';
    b.textContent = 'Usar la última dirección (…' + guardado.replace(/\/exec\/?$/, '').slice(-6) + ')';
    b.addEventListener('click', function () { refs.webAppUrl.value = guardado; refs.webAppUrl.dispatchEvent(new Event('input')); b.remove(); });
    refs.webAppUrl.parentNode.insertBefore(b, refs.webAppUrl.nextSibling);
  }
})();
