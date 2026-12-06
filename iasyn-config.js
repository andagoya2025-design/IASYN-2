/**
 * ============================================================
 * IASYN CLINICAL ERP
 * Archivo: iasyn-config.js
 * ETAPA 3B — BLINDAJE DE INSTALACIÓN / ENDPOINT ÚNICO
 * Versión: 1.2.0 (1.2.0: sistema de prueba con ?prueba; trabajo igual)
 * ============================================================
 *
 * OBJETIVO
 * - Mantener UN SOLO punto de configuración del Web App por instalación.
 * - Impedir que un clon sin configurar se conecte por accidente a otra
 *   instalación, a un endpoint histórico o a una URL relativa del hosting.
 * - Mostrar un aviso visible de "instalación no configurada" cuando falte
 *   la URL /exec propia del clon.
 *
 * INSTALACIÓN NUEVA / CLON
 * - Editar SOLAMENTE IASYN_INSTALLATION_WEB_APP_URL.
 * - Pegar la URL /exec del Web App de ESTA instalación.
 * - No añadir endpoints en index.html, seguridad.js, secretaria.html,
 *   configuracion.html, formulariocitas.html, apoyoIA.html ni
 *   asistente_comercial.html.
 *
 * BLINDAJE ANTIRREGRESIVO
 * - NO existe fallback a endpoints de otra instalación.
 * - Si la URL está vacía o no es una URL /exec válida de Apps Script,
 *   apiUrl/publicApiUrl/appScriptUrl reciben un esquema local bloqueado
 *   que fetch() no puede transportar por HTTP(S).
 * - El bloqueo evita caer en rutas relativas del hosting y evita reutilizar
 *   silenciosamente un endpoint previo.
 *
 * NO MODIFICA
 * - Lógica clínica, permisos, sesiones, payloads, acciones, storage keys,
 *   Drive, Sheets, Apps Script, eventos ni módulos clínicos.
 * ============================================================
 */
(function (global) {
  'use strict';

  /* ==========================================================
   * ÚNICA LÍNEA A CONFIGURAR EN CADA CLON
   * Ejemplo:
   * const IASYN_INSTALLATION_WEB_APP_URL =
   *   'https://script.google.com/macros/s/XXXXXXXX/exec';
   * ========================================================== */
  const IASYN_INSTALLATION_WEB_APP_URL =
    'https://script.google.com/macros/s/AKfycbz-Pc74aqgzRU95wyMzLw3UWj4OJtobRLhVfesWgT-WEbOX-JfLmzNpUPZKdNpVJnx8Ng/exec';

  /* 1.2.0 · SISTEMA DE PRUEBA (botón «Pruébalo» de la tienda IASYN).
   * Misma pantalla, OTRO script y OTRA hoja (pacientes inventados).
   * Se entra con  …/login.html?prueba  (o …/?prueba). La elección se recuerda
   * SOLO en esa pestaña (sessionStorage) mientras pasa de pantalla en pantalla.
   * Salir de la prueba: ?trabajo o cerrar la pestaña.
   * Si esta dirección está vacía, la prueba NO cae al sistema de trabajo:
   * muestra «La prueba no está disponible». */
  const IASYN_PRUEBA_WEB_APP_URL =
    'https://script.google.com/macros/s/AKfycbwxA8rTohoTroxJvGu_FWuj2-FCRWV5ZBEM6TgbAg5Ul5XQJ1aOa_bqaP5bIzv1R-IP/exec'; /* 2.13.2 · «IASYN SISTEMA PRUEBA» (05/12/2026) */
  /* Usuario y clave que se muestran en la pantalla de entrada de la prueba
   * (solo datos inventados). Vacíos = no se muestran. */
  const IASYN_PRUEBA_USUARIO = 'prueba';
  /* 2.16.0 · La clave de prueba YA NO se muestra ni está en este archivo: el interesado la pide
   * por WhatsApp («🔑 Pedir mi clave de prueba») y el dueño se la responde (queda el contacto).
   * La clave real vive solo en la hoja «IASYN SISTEMA PRUEBA» (usuario «prueba»). */
  const IASYN_PRUEBA_CLAVE = '';
  const IASYN_PRUEBA_WHATSAPP = '593986535080'; /* 2.16.0 · WhatsApp del dueño de IASYN que recibe los pedidos de clave */

  const MODO_CLAVE_ = 'iasyn_modo_sistema';
  const modoPrueba = (function () {
    try {
      const q = new URLSearchParams(global.location ? global.location.search : '');
      const ss = global.sessionStorage;
      if (q.has('trabajo')) { ss.removeItem(MODO_CLAVE_); return false; }
      if (q.has('prueba')) { ss.setItem(MODO_CLAVE_, 'prueba'); return true; }
      return ss.getItem(MODO_CLAVE_) === 'prueba';
    } catch (_e) { return false; }
  })();

  /* Sentinel local. No es una URL HTTP(S) y nunca apunta a una base real. */
  const IASYN_ENDPOINT_BLOQUEADO =
    'iasyn-unconfigured://installation-required';

  function normalizarUrl_(valor) {
    return String(valor == null ? '' : valor).trim();
  }

  function esWebAppAppsScriptValida_(valor) {
    const texto = normalizarUrl_(valor);
    if (!texto) return false;

    try {
      const url = new URL(texto);
      if (url.protocol !== 'https:') return false;
      if (url.hostname !== 'script.google.com') return false;
      return /^\/macros\/s\/[^/]+\/exec\/?$/.test(url.pathname);
    } catch (_error) {
      return false;
    }
  }

  const installationUrl = normalizarUrl_(modoPrueba ? IASYN_PRUEBA_WEB_APP_URL : IASYN_INSTALLATION_WEB_APP_URL);
  const installationConfigured = esWebAppAppsScriptValida_(installationUrl);
  const installationStatus = installationConfigured
    ? 'CONFIGURADA'
    : (installationUrl ? 'URL_INVALIDA' : 'NO_CONFIGURADA');

  const connectionUrl = installationConfigured
    ? installationUrl
    : IASYN_ENDPOINT_BLOQUEADO;

  function mensajeInstalacion_() {
    if (modoPrueba && !installationConfigured) {
      return 'La prueba de IASYN Médico no está disponible en este momento. ' +
        'Escríbanos por WhatsApp y se la activamos.';
    }
    if (installationStatus === 'URL_INVALIDA') {
      return 'IASYN no puede iniciar: la URL del Web App configurada no es válida. ' +
        'Revise IASYN_INSTALLATION_WEB_APP_URL en iasyn-config.js y use la URL /exec ' +
        'del Web App propio de esta instalación.';
    }

    return 'IASYN no puede iniciar: esta copia todavía no tiene configurado su Web App. ' +
      'Configure IASYN_INSTALLATION_WEB_APP_URL en iasyn-config.js con la URL /exec ' +
      'propia de esta instalación.';
  }

  function mostrarBloqueoInstalacion_() {
    if (installationConfigured || !global.document) return;

    const document = global.document;
    const id = 'iasyn-installation-blocker';
    if (document.getElementById(id)) return;

    const render = function () {
      if (document.getElementById(id)) return;

      const overlay = document.createElement('div');
      overlay.id = id;
      overlay.setAttribute('role', 'alert');
      overlay.setAttribute('aria-live', 'assertive');
      overlay.style.cssText = [
        'position:fixed',
        'inset:0',
        'z-index:2147483647',
        'display:flex',
        'align-items:center',
        'justify-content:center',
        'padding:24px',
        'background:rgba(248,250,252,.98)',
        'font-family:Arial,sans-serif',
        'color:#111827',
        'text-align:center'
      ].join(';');

      const panel = document.createElement('div');
      panel.style.cssText = [
        'max-width:680px',
        'padding:28px',
        'border:1px solid #cbd5e1',
        'border-radius:14px',
        'background:#ffffff',
        'box-shadow:0 12px 36px rgba(15,23,42,.12)'
      ].join(';');

      const titulo = document.createElement('div');
      titulo.textContent = 'IASYN — Instalación no configurada';
      titulo.style.cssText = 'font-size:22px;font-weight:700;margin-bottom:12px';

      const mensaje = document.createElement('div');
      mensaje.textContent = mensajeInstalacion_();
      mensaje.style.cssText = 'font-size:15px;line-height:1.55';

      panel.appendChild(titulo);
      panel.appendChild(mensaje);
      overlay.appendChild(panel);
      document.body.appendChild(overlay);
    };

    if (document.body) {
      render();
    } else {
      document.addEventListener('DOMContentLoaded', render, { once: true });
    }
  }

  global.IASYN_CONFIG = Object.freeze({
    version: '1.2.0',
    modoPrueba: modoPrueba,
    pruebaUsuario: modoPrueba ? IASYN_PRUEBA_USUARIO : '',
    pruebaClave: modoPrueba ? IASYN_PRUEBA_CLAVE : '',
    pruebaWhatsapp: modoPrueba ? IASYN_PRUEBA_WHATSAPP : '',
    installationConfigured: installationConfigured,
    installationStatus: installationStatus,
    connectionBlocked: !installationConfigured,
    installationWebAppUrl: installationConfigured ? installationUrl : '',
    apiUrl: connectionUrl,
    publicApiUrl: connectionUrl,
    appScriptUrl: connectionUrl,
    blockedEndpoint: IASYN_ENDPOINT_BLOQUEADO,
    installationMessage: mensajeInstalacion_()
  });

  mostrarBloqueoInstalacion_();
})(window);
