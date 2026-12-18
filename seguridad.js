/* ==========================================================
   IASYN CLINICAL ERP
   MÓDULO: SEGURIDAD / LOGIN
   Archivo: seguridad.js
   Versión: 1.3.2
   Fecha base: 2026-07-29 · Fase permisos Preconsulta: 2026-08-18

   OBJETIVO
   - Mantener toda la lógica fuera de login.html.
   - Cargar identidad visual desde la hoja configuracion.
   - Autenticar mediante validarLoginSeguro del Apps Script.
   - Conservar y validar la sesión.
   - Redirigir al ERP después del acceso autorizado.
   - Administrar usuarios desde Configuración.
   - Preparar la consulta de bitácora en modo solo lectura.

   NO MODIFICA
   - Base de datos.
   - Apps Script.
   - Index.
   - Módulos clínicos.
   ========================================================== */

(function () {
  'use strict';

  // IASYN: identificador técnico de build para verificar caché del navegador.
  window.IASYN_SEGURIDAD_BUILD = '2026-09-04-R5-AUTONOMO';

  /* ========================================================
     CONFIGURACIÓN TÉCNICA CENTRALIZADA
     El endpoint pertenece a iasyn-config.js.
     Para un clon nuevo, NO editar seguridad.js.
     ======================================================== */

  const IASYN_SEGURIDAD_ENDPOINT_PROTEGIDO = String(
    (window.IASYN_CONFIG && window.IASYN_CONFIG.apiUrl) || ''
  ).trim();

  const SEGURIDAD_CONFIG = Object.freeze({
    apiUrl: IASYN_SEGURIDAD_ENDPOINT_PROTEGIDO,
    paginaErp: 'index.html',
    paginaLogin: (window.IASYN_CONFIG && window.IASYN_CONFIG.modoPrueba) ? 'login.html?prueba' : 'login.html', /* 2.14.2: en «Pruébalo», Salir vuelve a la entrada de prueba */
    claveToken: 'iasyn_seguridad_token',
    claveSesion: 'iasyn_seguridad_sesion',
    claveUsuario: 'iasyn_seguridad_usuario',
    claveExpiracion: 'iasyn_seguridad_expira_en',
    claveUltimaValidacion: 'iasyn_seguridad_ultima_validacion',
    intervaloRevalidacionMs: 300000,
    tiempoEsperaMs: 60000
  });

  /* Compatibilidad de transición.
     Solo permite recuperar una sesión ya abierta en versiones anteriores.
     NO modifica usuarios, contraseñas, hash ni permisos en la base. */
  const SEGURIDAD_CONFIG_LEGACY = Object.freeze({
    claveToken: 'aurosanax_seguridad_token',
    claveSesion: 'aurosanax_seguridad_sesion',
    claveUsuario: 'aurosanax_seguridad_usuario',
    claveExpiracion: 'aurosanax_seguridad_expira_en',
    claveUltimaValidacion: 'aurosanax_seguridad_ultima_validacion'
  });

  const IASYN_RECURSOS_LEGACY_BLOQUEADOS = Object.freeze([
    '1SkTFM2SDl0G0z4pe-JFWFGE3TykoNI3v',
    '1-4DR5Z8BndQrILMlsE8QA7khhUFyvUGV',
    '1z5qIQuEEWW5A73uMAEDlGPHeu7EVE3Uj'
  ]);

  function contieneRecursoLegacyIASYN_(valor) {
    const txt = String(valor == null ? '' : valor).trim();
    if (!txt) return false;
    return IASYN_RECURSOS_LEGACY_BLOQUEADOS.some(function (id) {
      return txt.indexOf(id) !== -1;
    });
  }

  function leerSesionStorageCompat_(claveNueva, claveLegacy) {
    const actual = sessionStorage.getItem(claveNueva);
    if (actual !== null && actual !== '') return actual;

    const legacy = sessionStorage.getItem(claveLegacy);
    if (legacy === null || legacy === '') return '';

    // Migración local, no toca backend ni credenciales.
    sessionStorage.setItem(claveNueva, legacy);
    return legacy;
  }

  function limpiarClavesLegacySesion_() {
    Object.keys(SEGURIDAD_CONFIG_LEGACY).forEach(function (k) {
      sessionStorage.removeItem(SEGURIDAD_CONFIG_LEGACY[k]);
    });
  }

  const CATALOGO_PERMISOS = Object.freeze([
    { clave: 'dashboard', etiqueta: 'Inicio' }, /* 2.14.0: antes «Inicio / Dashboard» (la clave no cambia) */
    { clave: 'secretaria', etiqueta: 'Secretaría' },
    { clave: 'formulario', etiqueta: 'Formulario interno' },
    { clave: 'agenda', etiqueta: 'Agenda' },
    { clave: 'disponibilidad', etiqueta: 'Disponibilidad' },
    { clave: 'pacientes', etiqueta: 'Pacientes · datos generales' },
    { clave: 'pacientes_edicion', etiqueta: 'Pacientes: edición general' },
    { clave: 'pacientes_edicion_administrativa', etiqueta: 'Pacientes: corregir datos administrativos' },

    /* IASYN PRECONSULTA - permisos configurables por usuario.
       Fase 1: solo catálogo/plantillas de permisos; no abre módulos clínicos. */
    { clave: 'preconsulta', etiqueta: 'Preatención' },
    { clave: 'preconsulta_datos_administrativos', etiqueta: 'Preatención: datos administrativos' },
    { clave: 'preconsulta_signos_vitales', etiqueta: 'Preatención: signos vitales' },
    { clave: 'preconsulta_antecedentes_referidos', etiqueta: 'Preatención: antecedentes referidos' },

    { clave: 'historia_clinica', etiqueta: 'Historia clínica' },
    { clave: 'recetas', etiqueta: 'Recetas y órdenes' },
    { clave: 'apoyo_ia', etiqueta: 'Apoyo con IA' },
    { clave: 'reportes', etiqueta: 'Reportes' },
    { clave: 'configuracion', etiqueta: 'Configuración' },
    { clave: 'configuracion_medicos', etiqueta: 'Config.: Médicos' },
    { clave: 'configuracion_servicios', etiqueta: 'Config.: Servicios' },
    { clave: 'configuracion_horarios', etiqueta: 'Config.: Horarios rápidos' },
    { clave: 'configuracion_centro', etiqueta: 'Config.: Datos del centro' },
    { clave: 'configuracion_finanzas', etiqueta: 'Config.: Finanzas' },
    { clave: 'configuracion_seguridad', etiqueta: 'Config.: Seguridad' },
    { clave: 'usuarios', etiqueta: 'Gestión de usuarios' },
    { clave: 'bitacora', etiqueta: 'Bitácora' },
    /* IASYN 2.38.0: quién usa cada módulo de la historia. Nacen ENCENDIDOS para todos los roles (nadie pierde acceso).
       Freno: localStorage iasyn_sin_modulos_permisos = 1. */
    { clave: 'modulo_obstetricia', etiqueta: 'Módulo: Obstetricia' },
    { clave: 'modulo_pediatria', etiqueta: 'Módulo: Pediatría' },
    { clave: 'modulo_mastologia', etiqueta: 'Módulo: Mastología' },
    { clave: 'modulo_estetica', etiqueta: 'Módulo: Estética' }
  ]);

  const PERMISOS_POR_ROL = Object.freeze({
    ADMINISTRADOR: CATALOGO_PERMISOS.reduce(function (salida, permiso) {
      salida[permiso.clave] = true;
      return salida;
    }, {}),
    MEDICO_PRINCIPAL: {
      dashboard: true, secretaria: true, formulario: true, agenda: true,
      disponibilidad: true, pacientes: true,
      pacientes_edicion: false,
      pacientes_edicion_administrativa: false,
      preconsulta: false, preconsulta_datos_administrativos: false,
      preconsulta_signos_vitales: false, preconsulta_antecedentes_referidos: false,
      historia_clinica: true, recetas: true, apoyo_ia: true, reportes: true, configuracion: true,
      configuracion_medicos: true, configuracion_servicios: true,
      configuracion_horarios: true, configuracion_centro: false,
      configuracion_finanzas: false,
      configuracion_seguridad: false, usuarios: false, bitacora: false,
      modulo_obstetricia: true, modulo_pediatria: true, modulo_mastologia: true, modulo_estetica: true
    },
    MEDICO_COLABORADOR: {
      dashboard: true, secretaria: false, formulario: false, agenda: true,
      disponibilidad: false, pacientes: true,
      pacientes_edicion: false,
      pacientes_edicion_administrativa: false,
      preconsulta: false, preconsulta_datos_administrativos: false,
      preconsulta_signos_vitales: false, preconsulta_antecedentes_referidos: false,
      historia_clinica: true, recetas: true, apoyo_ia: true, reportes: false, configuracion: false,
      configuracion_medicos: false, configuracion_servicios: false,
      configuracion_horarios: false, configuracion_centro: false,
      configuracion_finanzas: false,
      configuracion_seguridad: false, usuarios: false, bitacora: false,
      modulo_obstetricia: true, modulo_pediatria: true, modulo_mastologia: true, modulo_estetica: true
    },
    SECRETARIA: {
      dashboard: true, secretaria: true, formulario: true, agenda: true,
      disponibilidad: true, pacientes: true,
      pacientes_edicion: false,
      pacientes_edicion_administrativa: true,
      preconsulta: false, preconsulta_datos_administrativos: false,
      preconsulta_signos_vitales: false, preconsulta_antecedentes_referidos: false,
      historia_clinica: false, recetas: false, apoyo_ia: false, reportes: false, configuracion: false,
      configuracion_medicos: false, configuracion_servicios: false,
      configuracion_horarios: false, configuracion_centro: false,
      configuracion_finanzas: false,
      configuracion_seguridad: false, usuarios: false, bitacora: false,
      modulo_obstetricia: true, modulo_pediatria: true, modulo_mastologia: true, modulo_estetica: true
    }
  });

  let enviandoLogin = false;

  /* ========================================================
     INICIALIZACIÓN
     ======================================================== */

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inicializarSeguridadLogin, { once: true });
  } else {
    window.setTimeout(inicializarSeguridadLogin, 0);
  }

  async function inicializarSeguridadLogin() {
    const esPaginaLogin = Boolean(document.getElementById('formLogin'));
    const esModuloAdministracion = Boolean(document.getElementById('seguridadAccesos'));

    if (esPaginaLogin) {
      enlazarEventosLogin();
      ocultarMensajes();
      enfocarUsuario();

      await cargarIdentidadCentro();

      const token = obtenerTokenSesion();
      if (token) {
        await validarSesionExistenteYRedirigir(token);
      }
    }

    if (esModuloAdministracion) {
      await inicializarAdministracionSeguridad();
    }
  }

  function enlazarEventosLogin() {
    const form = document.getElementById('formLogin');
    const btnMostrarClave = document.getElementById('btnMostrarClave');
    const usuario = document.getElementById('txtUsuario');
    const clave = document.getElementById('txtClave');

    if (form && form.dataset.iasynSeguridadInit !== '1') {
      form.dataset.iasynSeguridadInit = '1';
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        iniciarSesion();
      });
    }

    if (btnMostrarClave && btnMostrarClave.dataset.iasynSeguridadInit !== '1') {
      btnMostrarClave.dataset.iasynSeguridadInit = '1';
      btnMostrarClave.addEventListener('click', alternarVisibilidadClave);
    }

    [usuario, clave].forEach(function (campo) {
      if (!campo || campo.dataset.iasynSeguridadInit === '1') return;

      campo.dataset.iasynSeguridadInit = '1';
      campo.addEventListener('input', ocultarMensajes);
    });
  }

  /* ========================================================
     IDENTIDAD DEL CENTRO
     ======================================================== */

  async function cargarIdentidadCentro() {
    try {
      const configuracion = await apiGet('obtenerConfiguracion');

      if (!configuracion || typeof configuracion !== 'object' || Array.isArray(configuracion)) {
        aplicarIdentidadPredeterminada();
        return;
      }

      const nombreConfig = textoSeguro(configuracion.nombre_clinica);
      const nombre = /^(aurosanax|aurosanaxmedic|aurosanax medic)$/i.test(nombreConfig)
        ? 'IASYN'
        : (nombreConfig || 'IASYN');
      const subtitulo =
        textoSeguro(configuracion.subtitulo_login) ||
        textoSeguro(configuracion.nombre_sistema) ||
        'Clinical ERP · Inicio de sesión';

      const colorPrincipal =
        normalizarColor(configuracion.color_principal) || '#7a174f';

      const colorSecundario =
        normalizarColor(configuracion.color_secundario) || '#c23b83';

      establecerTexto('nombreCentro', nombre);
      establecerTexto('subtituloCentro', subtitulo);
      aplicarColoresInstitucionales(colorPrincipal, colorSecundario);
      const logoConfigurado = configuracion.logo_url || configuracion.logo_file_id || '';
      aplicarLogoCentro(contieneRecursoLegacyIASYN_(logoConfigurado) ? '' : logoConfigurado);

      document.title = nombre + ' - Inicio de sesión';
    } catch (error) {
      console.warn('No se pudo cargar la identidad del centro:', error);
      aplicarIdentidadPredeterminada();
    }
  }

  function aplicarIdentidadPredeterminada() {
    establecerTexto('nombreCentro', 'IASYN');
    establecerTexto('subtituloCentro', 'Clinical ERP · Inicio de sesión');
    aplicarColoresInstitucionales('#7a174f', '#c23b83');
    mostrarLogoFallback();
  }

  function aplicarColoresInstitucionales(principal, secundario) {
    const root = document.documentElement;
    if (!root) return;

    root.style.setProperty('--primary', principal);
    root.style.setProperty('--primary-2', principal);
    root.style.setProperty('--primary-3', secundario);
  }

  function aplicarLogoCentro(valorLogo) {
    const img = document.getElementById('logoCentro');
    const fallback = document.getElementById('logoFallback');

    if (!img || !fallback) return;

    const urls = construirUrlsLogo(valorLogo);

    if (!urls.length) {
      mostrarLogoFallback();
      return;
    }

    let indice = 0;

    function probarSiguienteUrl() {
      if (indice >= urls.length) {
        mostrarLogoFallback();
        return;
      }

      const url = urls[indice++];
      img.onload = function () {
        img.style.display = 'block';
        fallback.style.display = 'none';
      };

      img.onerror = probarSiguienteUrl;
      img.src = agregarMarcaTiempo(url);
    }

    probarSiguienteUrl();
  }

  function construirUrlsLogo(valor) {
    const raw = textoSeguro(valor);
    if (!raw) return [];

    const id = extraerDriveFileId(raw);

    if (id) {
      return [
        'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w400',
        'https://drive.google.com/uc?export=view&id=' + encodeURIComponent(id),
        raw
      ];
    }

    return [raw];
  }

  function extraerDriveFileId(valor) {
    const raw = textoSeguro(valor);
    if (!raw) return '';

    let match = raw.match(/\/file\/d\/([^/]+)/);
    if (match && match[1]) return decodeURIComponent(match[1]);

    match = raw.match(/[?&]id=([^&]+)/);
    if (match && match[1]) return decodeURIComponent(match[1]);

    if (/^[a-zA-Z0-9_-]{20,}$/.test(raw)) return raw;

    return '';
  }

  function mostrarLogoFallback() {
    const img = document.getElementById('logoCentro');
    const fallback = document.getElementById('logoFallback');

    if (img) {
      img.style.display = 'none';
      img.removeAttribute('src');
    }

    if (fallback) fallback.style.display = 'grid';
  }

  function agregarMarcaTiempo(url) {
    if (!url) return '';
    return url + (url.includes('?') ? '&' : '?') + 't=' + Date.now();
  }

  /* ========================================================
     AUTENTICACIÓN
     ======================================================== */

  function resolverPaginaAutorizada_(usuario) {
    const actual = usuario || obtenerUsuarioActual() || {};
    const rol = textoSeguro(actual.rol).toUpperCase();

    /* IASYN 2026-08-18 · ACCESO MODULAR QUIRÚRGICO
       - Secretaría no depende de un único permiso contenedor.
       - Un usuario puede ingresar si posee al menos un módulo administrativo.
       - MEDICO/ADMINISTRADOR conservan prioridad por el ERP clínico cuando
         tienen dashboard autorizado.
       - No modifica login, token, sesión ni administración de usuarios. */
    const permisosPortalSecretaria = [
      'secretaria',
      'agenda',
      'disponibilidad',
      'pacientes',
      'pacientes_edicion',
      'preconsulta',
      'preconsulta_datos_administrativos',
      'preconsulta_signos_vitales',
      'preconsulta_antecedentes_referidos'
    ];

    const tieneModuloSecretaria = permisosPortalSecretaria.some(function (clave) {
      return tienePermiso(clave, actual);
    });

    if (rol === 'SECRETARIA' && tieneModuloSecretaria) {
      return 'secretaria.html';
    }

    if (tienePermiso('dashboard', actual)) {
      return SEGURIDAD_CONFIG.paginaErp;
    }

    if (tieneModuloSecretaria) {
      return 'secretaria.html';
    }

    return '';
  }

  async function iniciarSesion() {
    if (enviandoLogin) return;

    const usuarioInput = document.getElementById('txtUsuario');
    const claveInput = document.getElementById('txtClave');

    const usuario = textoSeguro(usuarioInput ? usuarioInput.value : '').toLowerCase();
    const clave = claveInput ? String(claveInput.value || '') : '';

    ocultarMensajes();

    if (!usuario || !clave) {
      mostrarError('Ingrese usuario y contraseña.');
      if (!usuario && usuarioInput) usuarioInput.focus();
      else if (claveInput) claveInput.focus();
      return;
    }

    enviandoLogin = true;
    establecerEstadoBoton(true, 'Verificando acceso...');

    try {
      const respuesta = await apiPost('validarLoginSeguro', {
        usuario: usuario,
        clave: clave,
        dispositivo: obtenerDescripcionDispositivo()
      });

      if (!respuesta || respuesta.success !== true || !respuesta.token) {
        throw new Error(
          respuesta && respuesta.message
            ? respuesta.message
            : 'No fue posible validar las credenciales.'
        );
      }

      guardarSesionSegura(respuesta);

      const paginaAutorizada = resolverPaginaAutorizada_(
        respuesta.usuario || {}
      );

      if (!paginaAutorizada) {
        limpiarSesionLocal();
        throw new Error(
          'Usuario válido, pero no tiene autorización para ingresar a ningún módulo disponible.'
        );
      }

      mostrarEstado('Acceso autorizado. Ingresando al sistema...');
      limpiarClave();

      window.setTimeout(function () {
        window.location.replace(paginaAutorizada);
      }, 450);
    } catch (error) {
      console.error('Error de inicio de sesión:', error);
      mostrarError(
        error && error.message
          ? error.message
          : 'No se pudo iniciar sesión. Verifique la conexión.'
      );
      limpiarClave();
      enfocarClave();
    } finally {
      enviandoLogin = false;
      establecerEstadoBoton(false, 'Iniciar sesión');
    }
  }

  /* ========================================================
     SESIÓN
     ======================================================== */

  async function validarSesionExistenteYRedirigir(token) {
    const sesionLocal = obtenerSesionLocalVigente_();

    if (sesionLocal) {
      const paginaAutorizada = resolverPaginaAutorizada_(
        sesionLocal.usuario
      );

      if (paginaAutorizada) {
        window.location.replace(paginaAutorizada);

        if (requiereRevalidacionServidor_()) {
          revalidarSesionEnSegundoPlano_();
        }

        return;
      }
    }

    establecerEstadoBoton(true, 'Validando sesión...');

    try {
      const respuesta = await apiGet('validarSesion', { token: token });

      if (respuesta && respuesta.success === true) {
        actualizarSesionValidada(respuesta);

        const usuarioValidado =
          respuesta.usuario ||
          (respuesta.sesion && respuesta.sesion.usuario_publico) ||
          obtenerUsuarioActual() ||
          {};

        const paginaAutorizada = resolverPaginaAutorizada_(usuarioValidado);

        if (!paginaAutorizada) {
          limpiarSesionLocal();
          mostrarError(
            'Usuario válido, pero no tiene autorización para ingresar a ningún módulo disponible.'
          );
          return;
        }

        mostrarEstado('Sesión activa. Ingresando al sistema...');

        window.setTimeout(function () {
          window.location.replace(paginaAutorizada);
        }, 250);

        return;
      }

      limpiarSesionLocal();
    } catch (error) {
      console.warn('No se pudo validar la sesión existente:', error);
      limpiarSesionLocal();
    } finally {
      establecerEstadoBoton(false, 'Iniciar sesión');
    }
  }

  async function cerrarSesion() {
    const token = obtenerTokenSesion();

    try {
      if (token) {
        await apiPost('cerrarSesion', { token: token });
      }
    } catch (error) {
      console.warn('El servidor no confirmó el cierre de sesión:', error);
    } finally {
      limpiarSesionLocal();
      window.location.replace(SEGURIDAD_CONFIG.paginaLogin);
    }
  }

  function guardarSesionSegura(respuesta) {
    const segundos = Number(respuesta.expira_en_segundos || 0);
    const expiraEn = segundos > 0
      ? Date.now() + segundos * 1000
      : 0;

    const sesion = {
      token: respuesta.token,
      id_sesion: respuesta.id_sesion || '',
      usuario: respuesta.usuario || {},
      requiere_cambio_clave: respuesta.requiere_cambio_clave === true,
      expira_en: expiraEn
    };

    sessionStorage.setItem(SEGURIDAD_CONFIG.claveToken, respuesta.token);
    sessionStorage.setItem(SEGURIDAD_CONFIG.claveSesion, JSON.stringify(sesion));
    sessionStorage.setItem(
      SEGURIDAD_CONFIG.claveUsuario,
      JSON.stringify(respuesta.usuario || {})
    );

    if (expiraEn) {
      sessionStorage.setItem(
        SEGURIDAD_CONFIG.claveExpiracion,
        String(expiraEn)
      );
    } else {
      sessionStorage.removeItem(SEGURIDAD_CONFIG.claveExpiracion);
    }

    sessionStorage.setItem(
      SEGURIDAD_CONFIG.claveUltimaValidacion,
      String(Date.now())
    );
  }

  function actualizarSesionValidada(respuesta) {
    const sesionActual = obtenerSesionLocal() || {};

    const usuario =
      respuesta.usuario ||
      (respuesta.sesion && respuesta.sesion.usuario_publico) ||
      sesionActual.usuario ||
      {};

    const sesion = Object.assign({}, sesionActual, {
      token: obtenerTokenSesion(),
      usuario: usuario
    });

    sessionStorage.setItem(
      SEGURIDAD_CONFIG.claveSesion,
      JSON.stringify(sesion)
    );

    sessionStorage.setItem(
      SEGURIDAD_CONFIG.claveUsuario,
      JSON.stringify(usuario)
    );

    sessionStorage.setItem(
      SEGURIDAD_CONFIG.claveUltimaValidacion,
      String(Date.now())
    );
  }

  function obtenerTokenSesion() {
    const token = leerSesionStorageCompat_(
      SEGURIDAD_CONFIG.claveToken,
      SEGURIDAD_CONFIG_LEGACY.claveToken
    ) || '';

    const expiraEn = Number(
      leerSesionStorageCompat_(
        SEGURIDAD_CONFIG.claveExpiracion,
        SEGURIDAD_CONFIG_LEGACY.claveExpiracion
      ) || 0
    );

    if (expiraEn && Date.now() >= expiraEn) {
      limpiarSesionLocal();
      return '';
    }

    return token;
  }

  function obtenerSesionLocal() {
    try {
      const raw = leerSesionStorageCompat_(
        SEGURIDAD_CONFIG.claveSesion,
        SEGURIDAD_CONFIG_LEGACY.claveSesion
      );
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  function obtenerUsuarioActual() {
    try {
      const raw = leerSesionStorageCompat_(
        SEGURIDAD_CONFIG.claveUsuario,
        SEGURIDAD_CONFIG_LEGACY.claveUsuario
      );
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  function limpiarSesionLocal() {
    sessionStorage.removeItem(SEGURIDAD_CONFIG.claveToken);
    sessionStorage.removeItem(SEGURIDAD_CONFIG.claveSesion);
    sessionStorage.removeItem(SEGURIDAD_CONFIG.claveUsuario);
    sessionStorage.removeItem(SEGURIDAD_CONFIG.claveExpiracion);
    sessionStorage.removeItem(SEGURIDAD_CONFIG.claveUltimaValidacion);
    limpiarClavesLegacySesion_();
  }

  function obtenerSesionLocalVigente_() {
    const token = obtenerTokenSesion();
    const sesion = obtenerSesionLocal();
    const usuario = obtenerUsuarioActual();

    if (!token || !sesion || !usuario) return null;

    return {
      success: true,
      local: true,
      token: token,
      usuario: usuario,
      sesion: sesion
    };
  }

  function requiereRevalidacionServidor_() {
    const ultima = Number(
      leerSesionStorageCompat_(
        SEGURIDAD_CONFIG.claveUltimaValidacion,
        SEGURIDAD_CONFIG_LEGACY.claveUltimaValidacion
      ) || 0
    );

    if (!ultima) return true;

    return (
      Date.now() - ultima >=
      SEGURIDAD_CONFIG.intervaloRevalidacionMs
    );
  }

  async function revalidarSesionEnSegundoPlano_() {
    const token = obtenerTokenSesion();
    if (!token) return;

    try {
      const respuesta = await apiGet('validarSesion', { token: token });

      if (respuesta && respuesta.success === true) {
        actualizarSesionValidada(respuesta);
        return;
      }

      limpiarSesionLocal();
      window.location.replace(SEGURIDAD_CONFIG.paginaLogin);
    } catch (error) {
      console.warn(
        'No se pudo revalidar la sesión en segundo plano:',
        error
      );
    }
  }

  /* ========================================================
     API
     ======================================================== */

  async function apiGet(accion, parametros) {
    const query = new URLSearchParams({
      accion: accion,
      t: String(Date.now())
    });

    Object.entries(parametros || {}).forEach(function (entrada) {
      const clave = entrada[0];
      const valor = entrada[1];

      if (valor !== undefined && valor !== null) {
        query.append(clave, String(valor));
      }
    });

    const respuesta = await fetchConTiempoLimite(
      SEGURIDAD_CONFIG.apiUrl + '?' + query.toString(),
      { method: 'GET', cache: 'no-store' }
    );

    if (!respuesta.ok) {
      throw new Error('Error de conexión HTTP ' + respuesta.status + '.');
    }

    return await respuesta.json();
  }

  async function apiPost(accion, data) {
    const respuesta = await fetchConTiempoLimite(
      SEGURIDAD_CONFIG.apiUrl,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify({
          accion: accion,
          data: data || {}
        })
      }
    );

    if (!respuesta.ok) {
      throw new Error('Error de conexión HTTP ' + respuesta.status + '.');
    }

    return await respuesta.json();
  }

  async function fetchConTiempoLimite(url, opciones) {
    const controlador = new AbortController();
    const temporizador = window.setTimeout(function () {
      controlador.abort();
    }, SEGURIDAD_CONFIG.tiempoEsperaMs);

    try {
      return await fetch(
        url,
        Object.assign({}, opciones || {}, {
          signal: controlador.signal
        })
      );
    } catch (error) {
      if (error && error.name === 'AbortError') {
        throw new Error('La conexión tardó demasiado. Intente nuevamente.');
      }
      throw error;
    } finally {
      window.clearTimeout(temporizador);
    }
  }

  /* ========================================================
     INTERFAZ
     ======================================================== */

  function alternarVisibilidadClave() {
    const claveInput = document.getElementById('txtClave');
    const boton = document.getElementById('btnMostrarClave');

    if (!claveInput || !boton) return;

    const mostrar = claveInput.type === 'password';
    claveInput.type = mostrar ? 'text' : 'password';
    boton.setAttribute('aria-pressed', mostrar ? 'true' : 'false');
    boton.setAttribute(
      'aria-label',
      mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña'
    );

    claveInput.focus();
  }

  function establecerEstadoBoton(cargando, texto) {
    const boton = document.getElementById('btnLogin');
    const textoBoton = document.getElementById('btnLoginTexto');

    if (!boton) return;

    boton.disabled = Boolean(cargando);
    boton.classList.toggle('loading', Boolean(cargando));

    if (textoBoton) {
      textoBoton.textContent = texto || (
        cargando ? 'Verificando...' : 'Iniciar sesión'
      );
    }
  }

  function mostrarError(mensaje) {
    const error = document.getElementById('lblError');
    const estado = document.getElementById('lblEstado');

    if (estado) {
      estado.style.display = 'none';
      estado.textContent = '';
    }

    if (error) {
      error.textContent = mensaje || 'Ocurrió un error.';
      error.style.display = 'block';
    }
  }

  function mostrarEstado(mensaje) {
    const error = document.getElementById('lblError');
    const estado = document.getElementById('lblEstado');

    if (error) {
      error.style.display = 'none';
      error.textContent = '';
    }

    if (estado) {
      estado.textContent = mensaje || '';
      estado.style.display = mensaje ? 'block' : 'none';
    }
  }

  function ocultarMensajes() {
    const error = document.getElementById('lblError');
    const estado = document.getElementById('lblEstado');

    if (error) {
      error.style.display = 'none';
      error.textContent = '';
    }

    if (estado) {
      estado.style.display = 'none';
      estado.textContent = '';
    }
  }

  function establecerTexto(id, valor) {
    const elemento = document.getElementById(id);
    if (elemento) elemento.textContent = valor || '';
  }

  function limpiarClave() {
    const clave = document.getElementById('txtClave');
    if (clave) clave.value = '';
  }

  function enfocarUsuario() {
    const usuario = document.getElementById('txtUsuario');
    if (usuario) usuario.focus();
  }

  function enfocarClave() {
    const clave = document.getElementById('txtClave');
    if (clave) clave.focus();
  }

  /* ========================================================
     UTILIDADES
     ======================================================== */

  function textoSeguro(valor) {
    return String(
      valor === undefined || valor === null ? '' : valor
    ).trim();
  }

  function normalizarColor(valor) {
    const color = textoSeguro(valor);
    return /^#[0-9a-fA-F]{6}$/.test(color) ? color : '';
  }

  function obtenerDescripcionDispositivo() {
    const partes = [
      navigator.platform || '',
      navigator.userAgent || ''
    ].filter(Boolean);

    return partes.join(' | ').substring(0, 500);
  }



  function normalizarPermisos(permisos, rol) {
    const rolNormalizado = textoSeguro(rol).toUpperCase();
    const base = Object.assign({}, PERMISOS_POR_ROL[rolNormalizado] || {});
    let personalizados = permisos;

    if (typeof personalizados === 'string' && personalizados.trim()) {
      try { personalizados = JSON.parse(personalizados); }
      catch (error) { personalizados = {}; }
    }

    if (personalizados && typeof personalizados === 'object' && !Array.isArray(personalizados)) {
      Object.keys(personalizados).forEach(function (clave) {
        const valor = personalizados[clave];
        base[clave] =
          valor === true ||
          String(valor).toUpperCase() === 'TRUE' ||
          String(valor).toUpperCase() === 'SI';
      });
    }
    return base;
  }

  function obtenerPermisosFormulario() {
    const permisos = {};
    document.querySelectorAll('.seg-permiso-check').forEach(function (check) {
      permisos[check.value] = check.checked === true;
    });
    return permisos;
  }

  function renderPermisosFormulario(permisos, rol) {
    const seleccionados = normalizarPermisos(permisos, rol);
    return (
      '<div class="col-12">' +
        '<div class="auro-permissions">' +
          '<div class="mb-3">' +
            '<div class="mb-3">' +
              '<label class="form-label fw-bold mb-1">Permisos de acceso</label>' +
              '<div class="text-muted small">Seleccione las páginas y secciones autorizadas.</div>' +
            '</div>' +
            '<div class="d-flex justify-content-end gap-2 flex-wrap">' +
              '<button id="btnAplicarPermisosRol" class="btn-soft btn-sm" type="button" style="min-width:130px">' +
                '<i class="bi bi-magic me-1"></i> Aplicar rol</button>' +
              '<button id="btnSeleccionarTodosPermisos" class="btn-soft btn-sm" type="button" style="min-width:145px">' +
                '<i class="bi bi-check2-square me-1"></i> Seleccionar todos</button>' +
              '<button id="btnQuitarTodosPermisos" class="btn-line btn-sm" type="button" style="min-width:125px">' +
                '<i class="bi bi-square me-1"></i> Quitar todos</button>' +
            '</div>' +
          '</div>' +
          '<div class="auro-permissions-grid">' +
            CATALOGO_PERMISOS.map(function (permiso) {
              return (
                '<label class="auro-permission-item">' +
                  '<input class="form-check-input seg-permiso-check" type="checkbox" value="' +
                    escaparHtml(permiso.clave) + '"' +
                    (seleccionados[permiso.clave] === true ? ' checked' : '') + '>' +
                  '<span><strong>' + escaparHtml(permiso.etiqueta) + '</strong></span>' +
                '</label>'
              );
            }).join('') +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function aplicarPermisosDelRolSeleccionado() {
    const rol = valorElemento('segRol') || 'SECRETARIA';
    const permisos = normalizarPermisos({}, rol);
    document.querySelectorAll('.seg-permiso-check').forEach(function (check) {
      check.checked = permisos[check.value] === true;
    });
  }

  function seleccionarTodosPermisos() {
    document.querySelectorAll('.seg-permiso-check').forEach(function (check) {
      check.checked = true;
    });
  }

  function quitarTodosPermisos() {
    document.querySelectorAll('.seg-permiso-check').forEach(function (check) {
      check.checked = false;
    });
  }

  function alternarClaveCampo(idCampo, boton) {
    const campo = document.getElementById(idCampo);
    if (!campo) return;
    const mostrar = campo.type === 'password';
    campo.type = mostrar ? 'text' : 'password';
    if (boton) {
      const icono = boton.querySelector('i');
      if (icono) icono.className = mostrar ? 'bi bi-eye-slash' : 'bi bi-eye';
      boton.setAttribute('aria-label', mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña');
    }
    campo.focus();
  }

  /* 2.14.0 · «Pruébalo»: el usuario de prueba (IASYN_PRUEBA_USUARIO, hoy «prueba») nunca entra a
     Configuración (Firma, Licencia, Respaldo van dentro), Usuarios ni Bitácora, aunque en la hoja tenga
     otro rol. Solo en el sistema de PRUEBA (?prueba); el sistema de trabajo queda exactamente igual. */
  const PRUEBA_SIN_ACCESO_ = /^(configuracion(_.*)?|usuarios|bitacora)$/;
  function esUsuarioDePrueba_(actual) {
    try {
      const C = window.IASYN_CONFIG || {};
      const nombre = textoSeguro(C.pruebaUsuario).toLowerCase();
      return !!(C.modoPrueba && nombre && textoSeguro(actual && actual.usuario).toLowerCase() === nombre);
    } catch (_e) { return false; }
  }

  function tienePermiso(clave, usuario) {
    const actual = usuario || obtenerUsuarioActual() || {};
    const rol = textoSeguro(actual.rol).toUpperCase();
    if (esUsuarioDePrueba_(actual) && PRUEBA_SIN_ACCESO_.test(textoSeguro(clave))) return false;
    if (rol === 'ADMINISTRADOR') return true;
    const permisos = normalizarPermisos(actual.permisos, rol);
    return permisos[textoSeguro(clave)] === true;
  }

  function aplicarVisibilidadPorPermisos(contenedor) {
    const raiz = contenedor || document;
    raiz.querySelectorAll('[data-permiso]').forEach(function (elemento) {
      const clave = elemento.getAttribute('data-permiso') || '';
      elemento.style.display = tienePermiso(clave) ? '' : 'none';
    });
  }

  /* ========================================================
     ADMINISTRACIÓN DE SEGURIDAD
     Usuarios, roles y bitácora dentro de configuracion.html
     Toda la lógica permanece en este mismo seguridad.js.
     ======================================================== */

  let usuariosSeguridad = [];
  let usuarioEditandoId = '';
  let bitacoraSeguridad = [];
  let sesionAdministrativaValidada = false;
  let inicializacionAdministrativaEnCurso = false;
  let bitacoraInicializada = false;

  async function inicializarAdministracionSeguridad() {
    if (inicializacionAdministrativaEnCurso) return;
    inicializacionAdministrativaEnCurso = true;

    const botonCrear = document.getElementById('btnNuevoUsuario');

    if (botonCrear && botonCrear.dataset.iasynSeguridadInit !== '1') {
      botonCrear.dataset.iasynSeguridadInit = '1';
      botonCrear.disabled = false;
      botonCrear.addEventListener('click', manejarClickNuevoUsuario);
    }

    mostrarEstadoAdministracion('Validando sesión administrativa…', false);

    const token = obtenerTokenSesion();
    if (!token) {
      sesionAdministrativaValidada = false;
      bloquearAdministracionSeguridad(
        'No existe una sesión activa. Inicie sesión como Administrador.'
      );
      inicializacionAdministrativaEnCurso = false;
      return;
    }

    try {
      const validacion = await apiGet('validarSesion', { token: token });

      if (!validacion || validacion.success !== true) {
        limpiarSesionLocal();
        sesionAdministrativaValidada = false;
        bloquearAdministracionSeguridad(
          'La sesión expiró o no es válida. Inicie sesión nuevamente.'
        );
        return;
      }

      actualizarSesionValidada(validacion);

      const usuarioActual =
        validacion.usuario ||
        (validacion.sesion && validacion.sesion.usuario_publico) ||
        obtenerUsuarioActual() ||
        {};

      if (!esAdministrador(usuarioActual)) {
        sesionAdministrativaValidada = false;
        bloquearAdministracionSeguridad(
          'Esta sección está disponible únicamente para el Administrador.'
        );
        return;
      }

      sesionAdministrativaValidada = true;
      habilitarAdministracionSeguridad();
      mostrarEstadoAdministracion(
        'Sesión administrativa validada. Ya puede crear y administrar usuarios.',
        false
      );

      await cargarUsuariosSeguridad();
      await cargarBitacoraSeguridad();
    } catch (error) {
      console.error('Error inicializando administración de seguridad:', error);
      sesionAdministrativaValidada = false;
      bloquearAdministracionSeguridad(
        error && error.message
          ? error.message
          : 'No se pudo inicializar la administración de seguridad.'
      );
    } finally {
      inicializacionAdministrativaEnCurso = false;
    }
  }

  async function manejarClickNuevoUsuario() {
    if (sesionAdministrativaValidada) {
      abrirFormularioUsuario('');
      return;
    }

    const token = obtenerTokenSesion();

    if (!token) {
      mostrarEstadoAdministracion(
        'Debe iniciar sesión como Administrador antes de crear usuarios.',
        true
      );

      window.setTimeout(function () {
        window.location.href = SEGURIDAD_CONFIG.paginaLogin;
      }, 700);
      return;
    }

    await inicializarAdministracionSeguridad();

    if (sesionAdministrativaValidada) {
      abrirFormularioUsuario('');
    }
  }

  function mostrarEstadoAdministracion(mensaje, esError) {
    const elemento = document.getElementById('secEstadoConexion');
    if (!elemento) return;

    elemento.style.display = 'block';
    elemento.className = esError
      ? 'notice mb-3 text-danger'
      : 'notice mb-3';

    elemento.innerHTML =
      '<i class="bi ' +
      (esError ? 'bi-exclamation-triangle' : 'bi-shield-check') +
      ' me-1"></i>' +
      escaparHtml(mensaje || '');
  }

  function esAdministrador(usuario) {
    const rol = textoSeguro(usuario && usuario.rol).toUpperCase();
    const permisos = usuario && usuario.permisos && typeof usuario.permisos === 'object'
      ? usuario.permisos
      : {};

    return rol === 'ADMINISTRADOR' || permisos.usuarios === true;
  }

  function bloquearAdministracionSeguridad(mensaje) {
    const boton = document.getElementById('btnNuevoUsuario');
    if (boton) {
      boton.disabled = false;
      boton.setAttribute('aria-disabled', 'true');
      boton.title = mensaje || 'Sesión administrativa no disponible';
    }

    mostrarEstadoAdministracion(mensaje || 'Acceso no disponible.', true);

    usuariosSeguridad = [];
    renderUsuariosSeguridad();

    const body = document.getElementById('usuariosSeguridadBody');
    if (body) {
      body.innerHTML =
        '<tr><td colspan="6" class="security-empty">' +
        '<i class="bi bi-shield-exclamation"></i>' +
        escaparHtml(mensaje || 'Acceso no disponible.') +
        '</td></tr>';
    }

    const mobile = document.getElementById('usuariosSeguridadMobile');
    if (mobile) {
      mobile.innerHTML =
        '<div class="mobile-card security-empty">' +
        '<i class="bi bi-shield-exclamation"></i>' +
        escaparHtml(mensaje || 'Acceso no disponible.') +
        '</div>';
    }
  }

  function habilitarAdministracionSeguridad() {
    const boton = document.getElementById('btnNuevoUsuario');
    if (boton) {
      boton.disabled = false;
      boton.removeAttribute('aria-disabled');
      boton.title = 'Crear un nuevo usuario autorizado';
    }
  }

  async function cargarUsuariosSeguridad() {
    const token = exigirTokenAdministrativo();

    try {
      const respuesta = await apiGet('listarUsuariosSeguros', { token: token });
      usuariosSeguridad = Array.isArray(respuesta) ? respuesta : [];
      renderUsuariosSeguridad();
    } catch (error) {
      console.error('Error cargando usuarios:', error);
      usuariosSeguridad = [];
      renderUsuariosSeguridad();

      const body = document.getElementById('usuariosSeguridadBody');
      if (body) {
        body.innerHTML =
          '<tr><td colspan="6" class="security-empty">' +
          '<i class="bi bi-exclamation-triangle"></i>' +
          escaparHtml(error.message || 'No se pudieron cargar los usuarios.') +
          '</td></tr>';
      }
    }
  }

  function renderUsuariosSeguridad() {
    actualizarResumenUsuarios();

    const body = document.getElementById('usuariosSeguridadBody');
    const mobile = document.getElementById('usuariosSeguridadMobile');

    if (!body && !mobile) return;

    if (!usuariosSeguridad.length) {
      const vacio =
        '<i class="bi bi-person-lock"></i>' +
        '<b>Todavía no existen usuarios registrados.</b><br>' +
        '<span>Presione Crear usuario para agregar la primera cuenta autorizada.</span>';

      if (body) {
        body.innerHTML =
          '<tr><td colspan="6" class="security-empty">' + vacio + '</td></tr>';
      }
      if (mobile) {
        mobile.innerHTML =
          '<div class="mobile-card security-empty">' + vacio + '</div>';
      }
      return;
    }

    if (body) {
      body.innerHTML = usuariosSeguridad.map(function (u) {
        return (
          '<tr>' +
            '<td><b>' + escaparHtml(u.usuario || '—') + '</b></td>' +
            '<td>' + escaparHtml(u.nombre_completo || '—') + '</td>' +
            '<td>' + etiquetaRol(u.rol) + '</td>' +
            '<td>' + etiquetaEstadoUsuario(u.estado) + '</td>' +
            '<td>' + escaparHtml(formatearFechaHoraEcuador(u.ultimo_acceso)) + '</td>' +
            '<td>' +
              '<div class="d-flex flex-wrap gap-2">' +
                '<button class="btn-soft btn-sm" type="button" onclick="IASYN_SEGURIDAD.abrirUsuario(\'' +
                  escaparAtributoJs(u.id_usuario || '') + '\')">Editar</button>' +
                '<button class="btn-line btn-sm" type="button" onclick="IASYN_SEGURIDAD.restablecerClave(\'' +
                  escaparAtributoJs(u.id_usuario || '') + '\')" title="Poner una clave nueva a este usuario">🔑 Cambiar clave</button>' /* 2.14.2: antes «Restablecer clave» */ +
              '</div>' +
            '</td>' +
          '</tr>'
        );
      }).join('');
    }

    if (mobile) {
      mobile.innerHTML = usuariosSeguridad.map(function (u) {
        return (
          '<div class="mobile-card">' +
            '<b>' + escaparHtml(u.nombre_completo || u.usuario || 'Usuario') + '</b>' +
            '<div class="line"><span>Usuario</span><span>' + escaparHtml(u.usuario || '—') + '</span></div>' +
            '<div class="line"><span>Rol</span><span>' + etiquetaRol(u.rol) + '</span></div>' +
            '<div class="line"><span>Estado</span><span>' + etiquetaEstadoUsuario(u.estado) + '</span></div>' +
            '<div class="line"><span>Último acceso</span><span>' +
              escaparHtml(formatearFechaHoraEcuador(u.ultimo_acceso)) +
            '</span></div>' +
            '<div class="d-grid gap-2 mt-3">' +
              '<button class="btn-soft" type="button" onclick="IASYN_SEGURIDAD.abrirUsuario(\'' +
                escaparAtributoJs(u.id_usuario || '') + '\')">Editar usuario</button>' +
              '<button class="btn-line" type="button" onclick="IASYN_SEGURIDAD.restablecerClave(\'' +
                escaparAtributoJs(u.id_usuario || '') + '\')" title="Poner una clave nueva a este usuario">🔑 Cambiar clave</button>' /* 2.14.2: antes «Restablecer clave» */ +
            '</div>' +
          '</div>'
        );
      }).join('');
    }
  }

  function actualizarResumenUsuarios() {
    const total = usuariosSeguridad.length;
    const administradores = contarRol('ADMINISTRADOR');
    const medicos =
      contarRol('MEDICO_PRINCIPAL') +
      contarRol('MEDICO_COLABORADOR') +
      contarRol('MEDICO');
    const secretaria = contarRol('SECRETARIA');

    establecerTexto('secTotalUsuarios', String(total));
    establecerTexto('secTotalAdministradores', String(administradores));
    establecerTexto('secTotalMedicos', String(medicos));
    establecerTexto('secTotalSecretaria', String(secretaria));
  }

  function contarRol(rol) {
    return usuariosSeguridad.filter(function (u) {
      return textoSeguro(u.rol).toUpperCase() === rol;
    }).length;
  }

  function abrirFormularioUsuario(idUsuario) {
    usuarioEditandoId = textoSeguro(idUsuario);

    const usuario = usuariosSeguridad.find(function (item) {
      return textoSeguro(item.id_usuario) === usuarioEditandoId;
    }) || {};

    const modal = document.getElementById('modalConfig');
    const titulo = document.getElementById('modalTitle');
    const cuerpo = document.getElementById('modalBody');

    if (!modal || !titulo || !cuerpo) {
      alert('No se encontró el modal de Configuración.');
      return;
    }

    titulo.textContent = usuarioEditandoId ? 'Editar usuario' : 'Crear usuario';

    const bloqueClave = !usuarioEditandoId
      ? (
          '<div class="col-md-6">' +
            '<label class="form-label fw-bold">Contraseña temporal</label>' +
            '<div class="auro-password-wrap">' +
              '<input id="segClaveTemporal" type="password" class="form-control" autocomplete="new-password" placeholder="Mínimo 8 caracteres">' +
              '<button id="btnVerClaveTemporal" class="auro-password-eye" type="button" aria-label="Mostrar contraseña">' +
                '<i class="bi bi-eye"></i>' +
              '</button>' +
            '</div>' +
          '</div>' +
          '<div class="col-md-6">' +
            '<label class="form-label fw-bold">Cambio obligatorio</label>' +
            '<select id="segCambioClave" class="form-select">' +
              '<option value="SI" selected>Sí</option>' +
              '<option value="NO">No</option>' +
            '</select>' +
          '</div>'
        )
      : (
          /* 2.14.2: aviso claro: aquí no se cambia la clave */
          '<div class="col-12"><div class="small text-muted" style="padding:10px 12px;border-radius:12px;background:var(--iasyn-suave,#fdf2f8);border:1px solid rgba(var(--iasyn-c1-rgb,139,30,90),.15)">🔑 La <b>clave</b> de este usuario se cambia con el botón <b>«🔑 Cambiar clave»</b> de su fila. Aquí solo se editan sus datos, su rol y sus permisos.</div></div>' +
          '<div class="col-md-6">' +
            '<label class="form-label fw-bold">Cambio obligatorio de clave</label>' +
            '<select id="segCambioClave" class="form-select">' +
              opcionSeleccionada('SI', usuario.requiere_cambio_clave || 'SI', 'Sí') +
              opcionSeleccionada('NO', usuario.requiere_cambio_clave, 'No') +
            '</select>' +
          '</div>'
        );

    cuerpo.innerHTML =
      '<div class="row g-3">' +
        '<div class="col-md-6"><label class="form-label fw-bold">Usuario</label>' +
          '<input id="segUsuario" class="form-control" autocomplete="off" value="' +
            escaparHtml(usuario.usuario || '') + '" placeholder="Ej. secretaria01"></div>' +
        '<div class="col-md-6"><label class="form-label fw-bold">Nombre completo</label>' +
          '<input id="segNombreCompleto" class="form-control" value="' +
            escaparHtml(usuario.nombre_completo || '') + '" placeholder="Nombre y apellidos"></div>' +
        '<div class="col-md-6"><label class="form-label fw-bold">Rol</label>' +
          '<select id="segRol" class="form-select">' +
            opcionSeleccionada('ADMINISTRADOR', usuario.rol, 'Administrador') +
            opcionSeleccionada('MEDICO_PRINCIPAL', usuario.rol, 'Médico principal') +
            opcionSeleccionada(
              'MEDICO_COLABORADOR',
              textoSeguro(usuario.rol).toUpperCase() === 'MEDICO'
                ? 'MEDICO_COLABORADOR'
                : usuario.rol,
              'Médico colaborador'
            ) +
            opcionSeleccionada('SECRETARIA', usuario.rol || 'SECRETARIA', 'Secretaría') +
          '</select></div>' +
        /* IASYN 02/12/2026 · Vincular el usuario con su ficha de médico (columna id_medico,
           que el servidor ya guarda). Así cada cambio clínico queda a nombre del médico real. */
        '<div class="col-md-6"><label class="form-label fw-bold">Ficha de médico</label>' +
          '<select id="segIdMedico" class="form-select" data-actual="' + escaparHtml(usuario.id_medico || '') + '">' +
            '<option value="">Sin vincular (secretaría o administración)</option>' +
            (usuario.id_medico
              ? '<option value="' + escaparHtml(usuario.id_medico) + '" selected>' + escaparHtml(usuario.id_medico) + '</option>'
              : '') +
          '</select>' +
          '<div class="small text-muted mt-1">Para usuarios médicos: elija su ficha.</div></div>' +
        '<div class="col-md-6"><label class="form-label fw-bold">Estado</label>' +
          '<select id="segEstado" class="form-select">' +
            opcionSeleccionada('Activo', usuario.estado || 'Activo', 'Activo') +
            opcionSeleccionada('Inactivo', usuario.estado, 'Inactivo') +
          '</select></div>' +
        '<div class="col-md-6"><label class="form-label fw-bold">Correo</label>' +
          '<input id="segEmail" type="email" class="form-control" value="' +
            escaparHtml(usuario.email || '') + '" placeholder="correo@centro.com"></div>' +
        '<div class="col-md-6"><label class="form-label fw-bold">Teléfono</label>' +
          '<input id="segTelefono" class="form-control" value="' +
            escaparHtml(usuario.telefono || '') + '" placeholder="0999999999"></div>' +
        bloqueClave +
        renderPermisosFormulario(usuario.permisos, usuario.rol || 'SECRETARIA') +
      '</div>' +
      '<div id="segUsuarioMsg" class="notice mt-3">' +
        'Las fechas y horas se generan en Apps Script con zona horaria America/Guayaquil.' +
      '</div>' +
      '<div class="d-flex justify-content-end gap-2 mt-3">' +
        '<button class="btn-line" type="button" onclick="cerrarModal()">Cancelar</button>' +
        '<button id="btnGuardarUsuarioSeguro" class="btn-auro" type="button">' +
          '<i class="bi bi-save me-1"></i> Guardar usuario' +
        '</button>' +
      '</div>';

    modal.classList.add('show');

    const botonGuardar = document.getElementById('btnGuardarUsuarioSeguro');
    const botonAplicar = document.getElementById('btnAplicarPermisosRol');
    const botonSeleccionarTodos = document.getElementById('btnSeleccionarTodosPermisos');
    const botonQuitarTodos = document.getElementById('btnQuitarTodosPermisos');
    const botonVerClave = document.getElementById('btnVerClaveTemporal');
    const selectorRol = document.getElementById('segRol');

    if (botonGuardar) {
      botonGuardar.addEventListener('click', guardarUsuarioDesdeConfiguracion);
    }
    if (botonAplicar) {
      botonAplicar.addEventListener('click', aplicarPermisosDelRolSeleccionado);
    }
    if (botonSeleccionarTodos) {
      botonSeleccionarTodos.addEventListener('click', seleccionarTodosPermisos);
    }
    if (botonQuitarTodos) {
      botonQuitarTodos.addEventListener('click', quitarTodosPermisos);
    }
    if (botonVerClave) {
      botonVerClave.addEventListener('click', function () {
        alternarClaveCampo('segClaveTemporal', botonVerClave);
      });
    }
    if (selectorRol && !usuarioEditandoId) {
      selectorRol.addEventListener('change', aplicarPermisosDelRolSeleccionado);
    }
    cargarOpcionesMedicoUsuario_();
  }

  /* IASYN 02/12/2026 · Llena «Ficha de médico» con los médicos registrados.
     Si la lista no carga, el valor actual se conserva tal cual. */
  let medicosParaUsuarios_ = null;
  async function cargarOpcionesMedicoUsuario_() {
    const selector = document.getElementById('segIdMedico');
    if (!selector) return;
    const actual = textoSeguro(selector.getAttribute('data-actual'));
    try {
      if (!Array.isArray(medicosParaUsuarios_)) {
        const lista = await apiGet('listarMedicos', {});
        medicosParaUsuarios_ = Array.isArray(lista) ? lista : (lista && Array.isArray(lista.data) ? lista.data : []);
      }
      if (!document.body.contains(selector)) return;
      let html = '<option value="">Sin vincular (secretaría o administración)</option>';
      let encontrado = !actual;
      medicosParaUsuarios_.forEach(function (m) {
        const id = textoSeguro(m.id_medico);
        if (!id) return;
        const nombre = [textoSeguro(m.nombres), textoSeguro(m.apellidos)].filter(Boolean).join(' ') || id;
        const extra = textoSeguro(m.estado) && textoSeguro(m.estado) !== 'Activo' ? ' (' + textoSeguro(m.estado) + ')' : '';
        if (id === actual) encontrado = true;
        html += '<option value="' + escaparHtml(id) + '"' + (id === actual ? ' selected' : '') + '>' +
          escaparHtml(nombre + extra) + '</option>';
      });
      if (!encontrado) {
        html += '<option value="' + escaparHtml(actual) + '" selected>' + escaparHtml(actual) + '</option>';
      }
      selector.innerHTML = html;
    } catch (error) {
      console.warn('IASYN Usuarios: no se pudo cargar la lista de médicos.', error);
    }
  }


  async function guardarUsuarioDesdeConfiguracion() {
    const datos = {
      usuario: valorElemento('segUsuario').toLowerCase(),
      nombre_completo: valorElemento('segNombreCompleto'),
      rol: valorElemento('segRol') || 'SECRETARIA',
      estado: valorElemento('segEstado') || 'Activo',
      email: valorElemento('segEmail'),
      telefono: valorElemento('segTelefono'),
      requiere_cambio_clave: valorElemento('segCambioClave') || 'SI',
      id_medico: document.getElementById('segIdMedico') ? valorElemento('segIdMedico') : undefined,
      permisos: obtenerPermisosFormulario(),
      token: exigirTokenAdministrativo()
    };

    if (!usuarioEditandoId) {
      datos.clave_temporal = valorElemento('segClaveTemporal');
    } else {
      datos.id_usuario = usuarioEditandoId;
    }

    if (!datos.usuario || !datos.nombre_completo) {
      mostrarMensajeUsuario('Ingrese usuario y nombre completo.', true);
      return;
    }

    if (!usuarioEditandoId && datos.clave_temporal.length < 8) {
      mostrarMensajeUsuario('La contraseña temporal debe tener al menos 8 caracteres.', true);
      return;
    }

    const boton = document.getElementById('btnGuardarUsuarioSeguro');
    const original = boton ? boton.innerHTML : '';

    if (boton) {
      boton.disabled = true;
      boton.innerHTML = '<i class="bi bi-arrow-clockwise me-1"></i> Guardando...';
    }

    try {
      const accion = usuarioEditandoId
        ? 'editarUsuarioSeguro'
        : 'crearUsuarioSeguro';

      const respuesta = await apiPost(accion, datos);

      if (!respuesta || respuesta.success !== true) {
        throw new Error(
          respuesta && respuesta.message
            ? respuesta.message
            : 'No se pudo guardar el usuario.'
        );
      }

      mostrarMensajeUsuario(respuesta.message || 'Usuario guardado correctamente.', false);
      await cargarUsuariosSeguridad();

      window.setTimeout(function () {
        if (typeof window.cerrarModal === 'function') window.cerrarModal();
        else {
          const modal = document.getElementById('modalConfig');
          if (modal) modal.classList.remove('show');
        }
      }, 550);
    } catch (error) {
      console.error('Error guardando usuario:', error);
      mostrarMensajeUsuario(error.message || 'No se pudo guardar el usuario.', true);
    } finally {
      if (boton) {
        boton.disabled = false;
        boton.innerHTML = original;
      }
    }
  }

  async function restablecerClaveUsuarioDesdeConfiguracion(idUsuario) {
    const usuario = usuariosSeguridad.find(function (item) {
      return textoSeguro(item.id_usuario) === textoSeguro(idUsuario);
    });

    if (!usuario) {
      alert('No se encontró el usuario.');
      return;
    }

    const clave = await (window.iasynTextoSN||window.prompt)(
      'Ingrese una contraseña temporal para ' +
      (usuario.nombre_completo || usuario.usuario) +
      '. Debe tener al menos 8 caracteres.'
    );

    if (clave === null) return;
    if (String(clave).length < 8) {
      alert('La contraseña temporal debe tener al menos 8 caracteres.');
      return;
    }

    try {
      const respuesta = await apiPost('restablecerClaveUsuario', {
        id_usuario: usuario.id_usuario,
        clave_temporal: String(clave),
        requiere_cambio_clave: 'SI',
        token: exigirTokenAdministrativo()
      });

      if (!respuesta || respuesta.success !== true) {
        throw new Error(
          respuesta && respuesta.message
            ? respuesta.message
            : 'No se pudo restablecer la contraseña.'
        );
      }

      alert(respuesta.message || 'Contraseña restablecida correctamente.');
      await cargarUsuariosSeguridad();
    } catch (error) {
      console.error('Error restableciendo contraseña:', error);
      alert(error.message || 'No se pudo restablecer la contraseña.');
    }
  }

  async function cargarBitacoraSeguridad() {
    const token = exigirTokenAdministrativo();
    mostrarEstadoBitacora('Cargando eventos de seguridad…', false);

    try {
      const respuesta = await apiGet('listarBitacoraSegura', { token: token });

      if (respuesta && respuesta.success === false) {
        throw new Error(respuesta.message || 'No se pudo consultar la bitácora.');
      }

      bitacoraSeguridad = Array.isArray(respuesta) ? respuesta : [];
      prepararFiltrosBitacora();
      aplicarFiltrosBitacora();
      bitacoraInicializada = true;
    } catch (error) {
      console.error('Error cargando bitácora:', error);
      bitacoraSeguridad = [];
      actualizarResumenBitacora([]);
      renderBitacoraSeguridad([], error.message || 'No se pudo cargar la bitácora.');
      mostrarEstadoBitacora(error.message || 'No se pudo cargar la bitácora.', true);
    }
  }

  function mostrarEstadoBitacora(mensaje, esError) {
    let estado = document.getElementById('secEstadoBitacora');

    if (!estado) {
      const panel = document.getElementById('securityBitacora');
      const resumen = panel ? panel.querySelector('.security-summary') : null;

      if (panel && resumen) {
        estado = document.createElement('div');
        estado.id = 'secEstadoBitacora';
        resumen.insertAdjacentElement('afterend', estado);
      }
    }

    if (!estado) return;

    estado.className = esError
      ? 'notice mb-3 text-danger'
      : 'notice mb-3';

    estado.innerHTML =
      '<i class="bi ' +
      (esError ? 'bi-exclamation-triangle' : 'bi-journal-check') +
      ' me-1"></i>' +
      escaparHtml(mensaje || '');

    estado.style.display = mensaje ? 'block' : 'none';
  }

  function prepararFiltrosBitacora() {
    const desde = document.getElementById('bitacoraDesde');
    const hasta = document.getElementById('bitacoraHasta');
    const usuario = document.getElementById('bitacoraUsuario');
    const accion = document.getElementById('bitacoraAccion');

    [desde, hasta, usuario, accion].forEach(function (campo) {
      if (!campo) return;
      campo.disabled = false;

      if (campo.dataset.auroBitacoraInit !== '1') {
        campo.dataset.auroBitacoraInit = '1';
        campo.addEventListener('change', aplicarFiltrosBitacora);
        campo.addEventListener('input', aplicarFiltrosBitacora);
      }
    });

    if (usuario) {
      const usuarios = valoresUnicosBitacora('usuario');
      const actual = usuario.value || '';

      usuario.innerHTML =
        '<option value="">Todos los usuarios</option>' +
        usuarios.map(function (valor) {
          return '<option value="' + escaparHtml(valor) + '">' +
            escaparHtml(valor) +
          '</option>';
        }).join('');

      if (usuarios.indexOf(actual) !== -1) usuario.value = actual;
    }

    if (accion) {
      const acciones = valoresUnicosBitacora('accion');
      const actual = accion.value || '';

      accion.innerHTML =
        '<option value="">Todas las acciones</option>' +
        acciones.map(function (valor) {
          return '<option value="' + escaparHtml(valor) + '">' +
            escaparHtml(valor) +
          '</option>';
        }).join('');

      if (acciones.indexOf(actual) !== -1) accion.value = actual;
    }
  }

  function valoresUnicosBitacora(campo) {
    const vistos = {};
    const salida = [];

    bitacoraSeguridad.forEach(function (evento) {
      const valor = textoSeguro(evento && evento[campo]);
      if (!valor) return;

      const llave = valor.toLowerCase();
      if (vistos[llave]) return;

      vistos[llave] = true;
      salida.push(valor);
    });

    return salida.sort(function (a, b) {
      return a.localeCompare(b, 'es');
    });
  }

  function aplicarFiltrosBitacora() {
    const desde = valorElemento('bitacoraDesde');
    const hasta = valorElemento('bitacoraHasta');
    const usuario = valorElemento('bitacoraUsuario').toLowerCase();
    const accion = valorElemento('bitacoraAccion').toLowerCase();

    const filtrados = bitacoraSeguridad.filter(function (evento) {
      const fechaEvento = fechaBitacoraISO(evento.fecha_hora);
      const usuarioEvento = textoSeguro(evento.usuario).toLowerCase();
      const accionEvento = textoSeguro(evento.accion).toLowerCase();

      if (desde && fechaEvento && fechaEvento < desde) return false;
      if (hasta && fechaEvento && fechaEvento > hasta) return false;
      if (usuario && usuarioEvento !== usuario) return false;
      if (accion && accionEvento !== accion) return false;

      return true;
    });

    actualizarResumenBitacora(filtrados);
    renderBitacoraSeguridad(filtrados);

    mostrarEstadoBitacora(
      filtrados.length
        ? 'Bitácora actualizada: ' + filtrados.length + ' evento(s) visible(s).'
        : 'No existen eventos que coincidan con los filtros seleccionados.',
      false
    );
  }

  function fechaBitacoraISO(valor) {
    const raw = textoSeguro(valor);
    if (!raw) return '';

    const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) return match[1] + '-' + match[2] + '-' + match[3];

    const fecha = convertirFechaSegura(valor);
    if (!fecha) return '';

    const y = fecha.getFullYear();
    const m = String(fecha.getMonth() + 1).padStart(2, '0');
    const d = String(fecha.getDate()).padStart(2, '0');

    return y + '-' + m + '-' + d;
  }

  function actualizarResumenBitacora(eventos) {
    eventos = Array.isArray(eventos) ? eventos : [];

    const hoy = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Guayaquil',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());

    const eventosHoy = eventos.filter(function (evento) {
      return fechaBitacoraISO(evento.fecha_hora) === hoy;
    }).length;

    const exitosos = eventos.filter(function (evento) {
      const resultado = textoSeguro(evento.resultado).toUpperCase();
      const accion = textoSeguro(evento.accion).toUpperCase();
      return resultado === 'EXITOSO' && accion === 'LOGIN_EXITOSO';
    }).length;

    const alertas = eventos.filter(function (evento) {
      const resultado = textoSeguro(evento.resultado).toUpperCase();
      const accion = textoSeguro(evento.accion).toUpperCase();
      return resultado === 'RECHAZADO' ||
        resultado === 'ERROR' ||
        accion === 'LOGIN_FALLIDO';
    }).length;

    establecerTexto('secEventosHoy', String(eventosHoy));
    establecerTexto('secAccesosExitosos', String(exitosos));
    establecerTexto('secAlertasSeguridad', String(alertas));
    establecerTexto(
      'secUltimoEvento',
      eventos.length
        ? formatearFechaHoraEcuador(eventos[0].fecha_hora)
        : '—'
    );
  }

  function renderBitacoraSeguridad(eventos, mensajeError) {
    eventos = Array.isArray(eventos) ? eventos : [];

    const body = document.getElementById('bitacoraSeguridadBody');
    const mobile = document.getElementById('bitacoraSeguridadMobile');

    if (!eventos.length) {
      const mensaje = mensajeError ||
        'Aún no existen eventos registrados para los filtros seleccionados.';

      const vacio =
        '<i class="bi bi-journal-check"></i>' +
        escaparHtml(mensaje);

      if (body) {
        body.innerHTML =
          '<tr><td colspan="7" class="security-empty">' +
          vacio +
          '</td></tr>';
      }

      if (mobile) {
        mobile.innerHTML =
          '<div class="mobile-card security-empty">' +
          vacio +
          '</div>';
      }

      return;
    }

    if (body) {
      body.innerHTML = eventos.map(function (evento) {
        return (
          '<tr>' +
            '<td>' + escaparHtml(formatearFechaHoraEcuador(evento.fecha_hora)) + '</td>' +
            '<td><b>' + escaparHtml(evento.usuario || 'Sistema') + '</b></td>' +
            '<td>' + escaparHtml(evento.modulo || '—') + '</td>' +
            '<td>' + escaparHtml(evento.accion || '—') + '</td>' +
            '<td>' + escaparHtml(evento.id_paciente || '—') + '</td>' +
            '<td title="' + escaparHtml(evento.dispositivo || '') + '">' +
              escaparHtml(resumirDispositivoBitacora(evento.dispositivo)) +
            '</td>' +
            '<td>' + etiquetaResultadoBitacora(evento.resultado) + '</td>' +
          '</tr>'
        );
      }).join('');
    }

    if (mobile) {
      mobile.innerHTML = eventos.map(function (evento) {
        return (
          '<div class="mobile-card">' +
            '<b>' + escaparHtml(evento.accion || 'Evento') + '</b>' +
            '<div class="line"><span>Fecha</span><span>' +
              escaparHtml(formatearFechaHoraEcuador(evento.fecha_hora)) +
            '</span></div>' +
            '<div class="line"><span>Usuario</span><span>' +
              escaparHtml(evento.usuario || 'Sistema') +
            '</span></div>' +
            '<div class="line"><span>Módulo</span><span>' +
              escaparHtml(evento.modulo || '—') +
            '</span></div>' +
            '<div class="line"><span>Resultado</span><span>' +
              etiquetaResultadoBitacora(evento.resultado) +
            '</span></div>' +
            '<div class="line"><span>Equipo</span><span>' +
              escaparHtml(resumirDispositivoBitacora(evento.dispositivo)) +
            '</span></div>' +
          '</div>'
        );
      }).join('');
    }
  }

  function resumirDispositivoBitacora(valor) {
    const raw = textoSeguro(valor);
    if (!raw) return 'No registrado';
    return raw.length > 42 ? raw.substring(0, 39) + '…' : raw;
  }

  function etiquetaResultadoBitacora(resultado) {
    const valor = textoSeguro(resultado).toUpperCase();

    if (valor === 'EXITOSO') {
      return '<span class="badgex badge-ok">Exitoso</span>';
    }

    if (valor === 'RECHAZADO') {
      return '<span class="badgex badge-danger">Rechazado</span>';
    }

    if (valor === 'ERROR') {
      return '<span class="badgex badge-danger">Error</span>';
    }

    return '<span class="badgex badge-warn">' +
      escaparHtml(resultado || 'Sin resultado') +
    '</span>';
  }


  function exigirTokenAdministrativo() {
    const token = obtenerTokenSesion();
    if (!token) {
      throw new Error('No existe una sesión administrativa activa.');
    }
    return token;
  }

  function formatearFechaHoraEcuador(valor) {
    if (!valor) return 'Sin acceso registrado';

    const fecha = convertirFechaSegura(valor);
    if (!fecha) return textoSeguro(valor);

    try {
      return new Intl.DateTimeFormat('es-EC', {
        timeZone: 'America/Guayaquil',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      }).format(fecha);
    } catch (error) {
      return textoSeguro(valor);
    }
  }

  function convertirFechaSegura(valor) {
    if (valor instanceof Date && !Number.isNaN(valor.getTime())) return valor;

    const raw = textoSeguro(valor);
    if (!raw) return null;

    const ecu = raw.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
    if (ecu) {
      return new Date(
        Number(ecu[1]),
        Number(ecu[2]) - 1,
        Number(ecu[3]),
        Number(ecu[4]),
        Number(ecu[5]),
        Number(ecu[6] || 0)
      );
    }

    const fecha = new Date(raw);
    return Number.isNaN(fecha.getTime()) ? null : fecha;
  }

  function etiquetaRol(rol) {
    const valor = textoSeguro(rol).toUpperCase();
    const texto =
      valor === 'ADMINISTRADOR' ? 'Administrador' :
      valor === 'MEDICO_PRINCIPAL' ? 'Médico principal' :
      (valor === 'MEDICO_COLABORADOR' || valor === 'MEDICO') ? 'Médico colaborador' :
      valor === 'SECRETARIA' ? 'Secretaría' :
      valor || 'Sin rol';

    return '<span class="badgex badge-blue">' + escaparHtml(texto) + '</span>';
  }

  function etiquetaEstadoUsuario(estado) {
    const activo = textoSeguro(estado || 'Activo').toLowerCase() === 'activo';
    return '<span class="badgex ' + (activo ? 'badge-ok' : 'badge-warn') + '">' +
      (activo ? 'Activo' : 'Inactivo') +
    '</span>';
  }

  function opcionSeleccionada(valor, actual, etiqueta) {
    return '<option value="' + escaparHtml(valor) + '"' +
      (textoSeguro(valor).toUpperCase() === textoSeguro(actual).toUpperCase()
        ? ' selected'
        : '') +
      '>' + escaparHtml(etiqueta || valor) + '</option>';
  }

  function valorElemento(id) {
    const elemento = document.getElementById(id);
    return textoSeguro(elemento ? elemento.value : '');
  }

  function mostrarMensajeUsuario(mensaje, esError) {
    const elemento = document.getElementById('segUsuarioMsg');
    if (!elemento) return;

    elemento.innerHTML =
      '<span class="' + (esError ? 'text-danger' : 'text-success') + ' fw-bold">' +
      escaparHtml(mensaje || '') +
      '</span>';
  }

  function escaparHtml(valor) {
    return textoSeguro(valor)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function escaparAtributoJs(valor) {
    return textoSeguro(valor)
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'");
  }



  async function validarSesionActual(opciones) {
    const configuracion =
      opciones === true
        ? { forzarServidor: true }
        : (opciones || {});
    const forzarServidor = configuracion.forzarServidor === true;
    const sesionLocal = obtenerSesionLocalVigente_();

    if (!sesionLocal) {
      return {
        success: false,
        message: 'No existe una sesión activa.'
      };
    }

    if (!forzarServidor) {
      if (requiereRevalidacionServidor_()) {
        revalidarSesionEnSegundoPlano_();
      }

      return Object.assign({}, sesionLocal, { valida: true });
    }

    try {
      const respuesta = await apiGet(
        'validarSesion',
        { token: sesionLocal.token }
      );

      if (respuesta && respuesta.success === true) {
        actualizarSesionValidada(respuesta);
        return Object.assign({}, respuesta, { valida: true });
      }

      limpiarSesionLocal();

      return respuesta || {
        success: false,
        message: 'Sesión inválida o expirada.'
      };
    } catch (error) {
      return {
        success: false,
        message: error && error.message
          ? error.message
          : 'No fue posible validar la sesión.'
      };
    }
  }


  /* ========================================================
     IASYN R4 - PUENTE DE COMPATIBILIDAD CONFIGURACIÓN / SEGURIDAD
     --------------------------------------------------------
     Objetivo:
     - Unificar la API pública que consume configuracion.html.
     - Mantener intactos login, hash, sesión y endpoints del backend.
     - Todas las operaciones usan exclusivamente SEGURIDAD_CONFIG.apiUrl,
       actualmente desplegado para IASYN.
     ======================================================== */

  function obtenerPermisosEfectivosPublicos_(usuario) {
    const actual = usuario || obtenerUsuarioActual() || {};
    return normalizarPermisos(actual.permisos, actual.rol);
  }

  function obtenerPermisosRolPublicos_(rol) {
    return normalizarPermisos({}, rol || 'SECRETARIA');
  }

  function normalizarUsuarioPublicoFrontend_(u) {
    u = u || {};
    return Object.assign({}, u, {
      nombre: u.nombre || u.nombre_completo || u.usuario || '',
      nombre_completo: u.nombre_completo || u.nombre || u.usuario || '',
      permisos: obtenerPermisosEfectivosPublicos_(u)
    });
  }

  async function listarUsuariosPublicos_() {
    const token = exigirTokenAdministrativo();
    const respuesta = await apiGet('listarUsuariosSeguros', { token: token });
    const lista = Array.isArray(respuesta)
      ? respuesta
      : (respuesta && Array.isArray(respuesta.data) ? respuesta.data : []);
    return lista.map(normalizarUsuarioPublicoFrontend_);
  }

  async function crearUsuarioPublico_(data) {
    data = data || {};
    const token = exigirTokenAdministrativo();

    return await apiPost('crearUsuarioSeguro', {
      usuario: textoSeguro(data.usuario).toLowerCase(),
      nombre_completo: textoSeguro(data.nombre_completo || data.nombre),
      rol: data.rol || 'SECRETARIA',
      estado: data.estado || 'Activo',
      email: data.email || '',
      telefono: data.telefono || '',
      id_medico: data.id_medico || '',
      permisos: data.permisos || {},
      clave_temporal: data.clave_temporal || data.clave || '',
      requiere_cambio_clave:
        data.requiere_cambio_clave === undefined
          ? 'SI'
          : data.requiere_cambio_clave,
      token: token
    });
  }

  async function actualizarUsuarioPublico_(data) {
    data = data || {};
    const token = exigirTokenAdministrativo();

    return await apiPost('editarUsuarioSeguro', {
      id_usuario: data.id_usuario || '',
      usuario: textoSeguro(data.usuario).toLowerCase(),
      nombre_completo: textoSeguro(data.nombre_completo || data.nombre),
      rol: data.rol || 'SECRETARIA',
      estado: data.estado || 'Activo',
      email: data.email || '',
      telefono: data.telefono || '',
      id_medico: data.id_medico || '',
      permisos: data.permisos || {},
      requiere_cambio_clave:
        data.requiere_cambio_clave === undefined
          ? ''
          : data.requiere_cambio_clave,
      token: token
    });
  }

  async function restablecerClavePublico_(idUsuario, clave) {
    const token = exigirTokenAdministrativo();

    return await apiPost('restablecerClaveUsuario', {
      id_usuario: textoSeguro(idUsuario),
      clave_temporal: String(clave || ''),
      requiere_cambio_clave: 'SI',
      token: token
    });
  }

  async function cambiarClavePublico_(claveActual, claveNueva) {
    const token = obtenerTokenSesion();
    if (!token) throw new Error('No existe una sesión activa.');

    return await apiPost('cambiarClaveUsuario', {
      clave_actual: String(claveActual || ''),
      clave_nueva: String(claveNueva || ''),
      token: token
    });
  }

  async function listarBitacoraPublica_(filtros) {
    const token = exigirTokenAdministrativo();
    const respuesta = await apiGet('listarBitacoraSegura', { token: token });
    const lista = Array.isArray(respuesta)
      ? respuesta
      : (respuesta && Array.isArray(respuesta.data) ? respuesta.data : []);

    const limite = Math.max(1, Math.min(Number((filtros || {}).limite || 500), 500));
    return lista.slice(0, limite);
  }

  /*
   * El backend actual no expone inventario global de tokens activos.
   * Se devuelve la sesión local autenticada como vista segura y real,
   * sin inventar sesiones de otros dispositivos.
   */
  async function listarSesionesPublicas_() {
    const sesion = obtenerSesionLocal();
    const usuario = obtenerUsuarioActual();
    const token = obtenerTokenSesion();

    if (!token || !sesion || !usuario) return [];

    return [{
      token: token,
      id_sesion: sesion.id_sesion || '',
      usuario: usuario.usuario || '',
      rol: usuario.rol || '',
      inicio: sesion.inicio || '',
      ultima_actividad: '',
      expira_en: sesion.expira_en || '',
      estado: 'Activo',
      local: true
    }];
  }

  async function revocarSesionPublica_(token) {
    const actual = obtenerTokenSesion();
    if (!token || token !== actual) {
      return {
        success: false,
        message: 'El backend actual solo permite cerrar la sesión local desde esta pantalla.'
      };
    }

    await cerrarSesion();
    return { success: true, message: 'Sesión cerrada.' };
  }

  /* ========================================================
     API PÚBLICA DEL MÓDULO
     Permite que index.html use estas funciones después.
     ======================================================== */

  const IASYN_SEGURIDAD_API_PUBLICA = Object.freeze({
    iniciarSesion: iniciarSesion,
    validarSesion: validarSesionExistenteYRedirigir,
    validarSesionActual: validarSesionActual,
    inicializarAdministracion: inicializarAdministracionSeguridad,
    cargarBitacora: cargarBitacoraSeguridad,
    cerrarSesion: cerrarSesion,

    // Nombres históricos conservados por compatibilidad
    obtenerToken: obtenerTokenSesion,
    obtenerSesion: obtenerSesionLocal,
    obtenerUsuario: obtenerUsuarioActual,
    limpiarSesion: limpiarSesionLocal,
    cargarUsuarios: cargarUsuariosSeguridad,
    abrirUsuario: abrirFormularioUsuario,
    guardarUsuario: guardarUsuarioDesdeConfiguracion,
    alternarClave: alternarClaveCampo,
    aplicarPermisos: aplicarVisibilidadPorPermisos,
    catalogoPermisos: CATALOGO_PERMISOS,

    // API unificada que consume configuracion.html
    obtenerTokenSesion: obtenerTokenSesion,
    obtenerSesionLocal: obtenerSesionLocal,
    obtenerUsuarioActual: obtenerUsuarioActual,
    aplicarPermisosDOM: aplicarVisibilidadPorPermisos,
    CATALOGO_PERMISOS: CATALOGO_PERMISOS,
    obtenerPermisosEfectivos: obtenerPermisosEfectivosPublicos_,
    obtenerPermisosRol: obtenerPermisosRolPublicos_,
    listarUsuarios: listarUsuariosPublicos_,
    crearUsuario: crearUsuarioPublico_,
    actualizarUsuario: actualizarUsuarioPublico_,
    restablecerClave: restablecerClavePublico_,
    cambiarClave: cambiarClavePublico_,
    listarBitacora: listarBitacoraPublica_,
    listarSesiones: listarSesionesPublicas_,
    revocarSesion: revocarSesionPublica_,

    tienePermiso: tienePermiso,
    formatearFechaHoraEcuador: formatearFechaHoraEcuador,
    configuracion: SEGURIDAD_CONFIG
  });

  // API canónica IASYN.
  window.IASYN_SEGURIDAD = IASYN_SEGURIDAD_API_PUBLICA;

  // Alias temporal de compatibilidad para HTML antiguos.
  // No contiene endpoint AUROSANAX ni acceso a su base.
  window.AUROSANAX_SEGURIDAD = IASYN_SEGURIDAD_API_PUBLICA;

})();

/* ============================================================
   IASYN2 | LIMPIEZA AL CERRAR SESION V1 (adaptado de AUROSANAX, 27/11/2026) — BLOQUE AGREGADO
   Al presionar «Cerrar sesión», antes de salir, se borran del navegador
   las marcas de «paciente / historia / atención activa», para que el
   siguiente usuario de la misma computadora no abra el paciente anterior.
   A PROPÓSITO NO se borran las copias locales de Atenciones, Obstetricia,
   Anamnesis ni Recetas: pueden tener datos aún no sincronizados. Eso se
   revisa en la entrega de Recetas.
   NO TOCA: inicio de sesión, token, validación, permisos, servidor.
============================================================ */
(function(){
  'use strict';
  /* IASYN 2: el index usa primero window.IASYN_SEGURIDAD; se envuelven ambos nombres. */
  var seguridad = window.IASYN_SEGURIDAD || window.AUROSANAX_SEGURIDAD;
  if(!seguridad || typeof seguridad.cerrarSesion !== 'function' || seguridad.__auroLimpiezaCierreV1) return;

  var MARCAS_ACTIVAS = [
    'aurosanax_id_paciente_activo',
    'aurosanax_id_historia_activa',
    'aurosanax_id_atencion_activa',
    'aurosanax_id_atencion_seleccionada',
    'id_atencion_activa',
    'selectedPatientId'
  ];

  function limpiarMarcasActivas(){
    MARCAS_ACTIVAS.forEach(function(clave){
      try{ localStorage.removeItem(clave); }catch(e){}
      try{ sessionStorage.removeItem(clave); }catch(e){}
    });
  }

  var cerrarOriginal = seguridad.cerrarSesion;
  var nueva = Object.assign({}, seguridad, {
    cerrarSesion: async function(){
      limpiarMarcasActivas();
      return cerrarOriginal.apply(this, arguments);
    },
    __auroLimpiezaCierreV1: true
  });
  var congelada = Object.freeze(nueva);
  window.IASYN_SEGURIDAD = congelada;
  window.AUROSANAX_SEGURIDAD = congelada;
})();
/* FIN LIMPIEZA AL CERRAR SESION V1 */

/* ============================================================
   IASYN2 | AVISO DE SESIÓN VENCIDA V1 (27/11/2026) — BLOQUE AGREGADO
   Antes: al vencer la sesión no se avisaba nada; los guardados y la
   firma fallaban o se detenían en silencio (p. ej. «Firma no verificada»).
   Ahora: si esta pestaña TENÍA sesión y deja de tenerla (vencida o
   cerrada en otra pestaña), sale UNA ventana clara para volver a entrar.
   Solo lee el token con la función de siempre (obtenerToken). No cambia
   la sesión, el inicio de sesión, permisos, datos ni Apps Script.
   No aparece al cerrar sesión con el botón, ni en la página de login.
   ============================================================ */
(function(){
  'use strict';
  if(window.__iasynSesionVencidaV1) return;
  window.__iasynSesionVencidaV1 = true;

  var api = window.IASYN_SEGURIDAD || window.AUROSANAX_SEGURIDAD;
  if(!api || typeof api.obtenerToken !== 'function') return;

  var tuvoSesion = false, avisado = false, cerrandoManual = false;

  document.addEventListener('click', function(e){
    try{
      if(e.target && e.target.closest && e.target.closest('#auroBtnCerrarSesion,#auroBtnCerrarSesionMobile,#cfgCerrarSesion,#secCerrarSesion,.auro-logout-btn,.auro-session-logout,[data-cerrar-sesion]')){
        cerrandoManual = true;
      }
    }catch(_e){}
  }, true);

  function paginaLogin(){
    try{ return (api.configuracion && api.configuracion.paginaLogin) || 'login.html'; }catch(_e){ return 'login.html'; }
  }

  function mostrar(){
    try{
      if(document.getElementById('iasynSesionVencidaV1')) return;
      var fondo = document.createElement('div');
      fondo.id = 'iasynSesionVencidaV1';
      fondo.setAttribute('role', 'alertdialog');
      fondo.setAttribute('aria-modal', 'true');
      fondo.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(48,36,48,.45);display:flex;align-items:center;justify-content:center;padding:16px;';
      var caja = document.createElement('div');
      caja.style.cssText = 'background:#fff;max-width:420px;width:100%;border-radius:16px;padding:22px 20px;box-shadow:0 14px 48px rgba(51,32,49,.25);font-family:inherit;color:#312632;';
      var titulo = document.createElement('div');
      titulo.textContent = 'Su sesión venció';
      titulo.style.cssText = 'font-size:18px;font-weight:700;color:#87365f;margin-bottom:8px;';
      var texto = document.createElement('div');
      texto.textContent = 'Por seguridad, vuelva a iniciar sesión para seguir guardando y firmando. Mientras tanto, lo que guarde o firme en esta pantalla no se registrará.';
      texto.style.cssText = 'font-size:14px;line-height:1.5;margin-bottom:16px;';
      var fila = document.createElement('div');
      fila.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;';
      var quedarse = document.createElement('button');
      quedarse.type = 'button';
      quedarse.textContent = 'Quedarme aquí';
      quedarse.style.cssText = 'border:1px solid #eadde5;background:#fff;color:#87365f;border-radius:10px;padding:9px 14px;cursor:pointer;font:inherit;';
      var entrar = document.createElement('button');
      entrar.type = 'button';
      entrar.textContent = 'Iniciar sesión';
      entrar.style.cssText = 'border:1px solid #87365f;background:#87365f;color:#fff;border-radius:10px;padding:9px 14px;cursor:pointer;font:inherit;font-weight:600;';
      quedarse.addEventListener('click', function(){ try{ fondo.remove(); }catch(_e){} });
      entrar.addEventListener('click', function(){ try{ window.location.replace(paginaLogin()); }catch(_e){} });
      fila.appendChild(quedarse); fila.appendChild(entrar);
      caja.appendChild(titulo); caja.appendChild(texto); caja.appendChild(fila);
      fondo.appendChild(caja);
      (document.body || document.documentElement).appendChild(fondo);
      try{ entrar.focus(); }catch(_e){}
    }catch(_e){}
  }

  function revisar(){
    if(avisado || cerrandoManual) return;
    var token = '';
    try{ token = String(api.obtenerToken() || ''); }catch(_e){ return; }
    if(token){ tuvoSesion = true; return; }
    if(!tuvoSesion) return;
    avisado = true;
    mostrar();
  }

  setTimeout(revisar, 3000);
  setInterval(revisar, 30000);
  window.addEventListener('focus', revisar);
  document.addEventListener('visibilitychange', function(){ if(!document.hidden) revisar(); });
})();
/* FIN AVISO DE SESIÓN VENCIDA V1 */
