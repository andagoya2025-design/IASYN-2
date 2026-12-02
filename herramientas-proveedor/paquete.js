/**
 * ============================================================
 * IASYN 2 · PAQUETE DE INSTALACIÓN — funciones puras (sin pantalla)
 * Las usa el generador del proveedor (generador-paquete.html) y las pruebas.
 * No guardan ni envían nada: todo ocurre en el navegador del proveedor.
 *
 *  - validarExec: acepta solo una dirección /exec de Apps Script.
 *  - prepararConfig: cambia SOLO la línea IASYN_INSTALLATION_WEB_APP_URL de iasyn-config.js.
 *  - limpiarScript: deja vacío SPREADSHEET_ID (cada clínica registra su hoja al instalar).
 *  - buscarFuga: si queda un dato de la clínica de origen en el paquete → no se genera.
 *  - crearZip: .zip simple (sin compresión) con CRC32.
 * Adaptado del generador de MiPedido. Sin datos ni claves adentro.
 * ============================================================
 */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.PAQUETE_IASYN = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var PATRON_EXEC = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,}\/exec$/;
  var LINEA_URL = /(const\s+IASYN_INSTALLATION_WEB_APP_URL\s*=\s*)(['"])([^'"]*)\2(\s*;)/;
  var LINEA_SHEET = /^const\s+SPREADSHEET_ID\s*=\s*'([^']*)'\s*;.*$/m;
  var SCRIB_MINIMO = 26;

  function validarExec(texto) {
    var t = String(texto || '').trim();
    try {
      var u = new URL(t);
      if (u.protocol === 'https:' && u.hostname === 'script.google.com' && !u.search && !u.hash && PATRON_EXEC.test(t)) return t;
    } catch (e) { /* no es una dirección */ }
    return '';
  }

  function validarDominio(texto) {
    var t = String(texto || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '');
    if (!t) return '';
    return /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(t) ? t : null;
  }

  function prepararConfig(textoConfig, exec) {
    var url = validarExec(exec);
    if (!url) throw new Error('La dirección debe ser la /exec de Apps Script (https://script.google.com/macros/s/…/exec).');
    var texto = String(textoConfig || '');
    var cuantas = (texto.match(new RegExp(LINEA_URL.source, 'g')) || []).length;
    if (cuantas !== 1) throw new Error('iasyn-config.js no tiene exactamente una línea IASYN_INSTALLATION_WEB_APP_URL. No se genera el paquete.');
    var original = (LINEA_URL.exec(texto) || [])[3] || '';
    var nuevo = texto.replace(LINEA_URL, function (_t, antes, _c, _v, despues) { return antes + "'" + url + "'" + despues; });
    return { texto: nuevo, original: original, url: url };
  }

  function versionScrib(textoGs) {
    var nums = [];
    String(textoGs || '').replace(/FIN IASYN SCRIB (\d+)/g, function (_t, n) { nums.push(Number(n)); return _t; });
    return nums.length ? Math.max.apply(null, nums) : 0;
  }

  /* Solo cambia la línea SPREADSHEET_ID. Lo demás del script queda idéntico. */
  function limpiarScript(textoGs) {
    var texto = String(textoGs || '');
    var v = versionScrib(texto);
    if (v < SCRIB_MINIMO) throw new Error('Ese script es el SCRIB ' + (v || '?') + '. Elija el SCRIB ' + SCRIB_MINIMO + ' o más nuevo (trae el instalador que crea las pestañas).');
    if (texto.indexOf('iasynInstaladorEjecutarV1') < 0) throw new Error('Ese archivo no parece el script de IASYN 2 (falta el instalador).');
    var cuantas = (texto.match(new RegExp(LINEA_SHEET.source, 'gm')) || []).length;
    if (cuantas !== 1) throw new Error('El script no tiene exactamente una línea SPREADSHEET_ID. Pida actualizar el generador.');
    var idOrigen = (LINEA_SHEET.exec(texto) || [])[1] || '';
    var limpio = texto.replace(LINEA_SHEET, "const SPREADSHEET_ID = ''; // Cada clínica registra su propia hoja con el instalador.");
    return { texto: limpio, idOrigen: idOrigen, version: v };
  }

  function aBytes(texto) {
    return typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(texto) : Buffer.from(texto, 'utf8');
  }
  function aTexto(bytes) {
    return typeof TextDecoder !== 'undefined' ? new TextDecoder('utf-8').decode(bytes) : Buffer.from(bytes).toString('utf8');
  }

  /* Busca en los archivos de texto los datos de la clínica de origen. */
  function buscarFuga(entradas, datosOrigen) {
    var buscar = (datosOrigen || []).map(function (x) { return String(x || '').trim(); }).filter(function (x) { return x.length >= 12; });
    if (!buscar.length) return [];
    var fugas = [];
    entradas.forEach(function (e) {
      if (!/\.(html|js|json|css|svg|txt|md|gs)$/i.test(e.ruta)) return;
      var t = aTexto(e.bytes);
      buscar.forEach(function (b) { if (t.indexOf(b) >= 0) fugas.push(e.ruta); });
    });
    return fugas.filter(function (x, i, a) { return a.indexOf(x) === i; });
  }

  var TABLA = null;
  function crc32(bytes) {
    if (!TABLA) {
      TABLA = new Uint32Array(256);
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
        TABLA[n] = c >>> 0;
      }
    }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) crc = TABLA[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function fechaDos(fecha) {
    var d = fecha || new Date();
    var hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    var dia = (Math.max(d.getFullYear() - 1980, 0) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    return { hora: hora & 0xFFFF, dia: dia & 0xFFFF };
  }
  function crearZip(entradas, fecha) {
    var f = fechaDos(fecha), trozos = [], central = [], desplazamiento = 0;
    function u16(n) { return [n & 0xFF, (n >>> 8) & 0xFF]; }
    function u32(n) { return [n & 0xFF, (n >>> 8) & 0xFF, (n >>> 16) & 0xFF, (n >>> 24) & 0xFF]; }
    entradas.forEach(function (e) {
      var nombre = aBytes(e.ruta), datos = e.bytes, crc = crc32(datos);
      var local = [0x50, 0x4B, 0x03, 0x04].concat(u16(20), u16(0x0800), u16(0), u16(f.hora), u16(f.dia), u32(crc), u32(datos.length), u32(datos.length), u16(nombre.length), u16(0));
      trozos.push(Uint8Array.from(local), nombre, datos);
      var ficha = [0x50, 0x4B, 0x01, 0x02].concat(u16(20), u16(20), u16(0x0800), u16(0), u16(f.hora), u16(f.dia), u32(crc), u32(datos.length), u32(datos.length), u16(nombre.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(desplazamiento));
      central.push(Uint8Array.from(ficha), nombre);
      desplazamiento += local.length + nombre.length + datos.length;
    });
    var tamCentral = central.reduce(function (s, p) { return s + p.length; }, 0);
    var fin = [0x50, 0x4B, 0x05, 0x06].concat(u16(0), u16(0), u16(entradas.length), u16(entradas.length), u32(tamCentral), u32(desplazamiento), u16(0));
    var todo = trozos.concat(central, [Uint8Array.from(fin)]);
    var total = todo.reduce(function (s, p) { return s + p.length; }, 0), salida = new Uint8Array(total), pos = 0;
    todo.forEach(function (p) { salida.set(p, pos); pos += p.length; });
    return salida;
  }

  function carpetasDe(archivos) {
    var vistas = {};
    (archivos || []).forEach(function (a) { var i = a.indexOf('/'); if (i > 0) vistas[a.slice(0, i)] = true; });
    return Object.keys(vistas).sort();
  }

  /* Interpreta la respuesta de /exec?accion=iasynInstaladorEstado. */
  function revisarServidor(r) {
    if (!r || typeof r !== 'object' || (r.success !== true && !r.estado_setup && !r.instalacion_base)) {
      return { estado: 'mal', texto: 'Esa dirección responde, pero NO es el script de IASYN 2 (¿se pegó el de otro proyecto?). Pegue el script del paquete y publique otra vez.' };
    }
    if (!(Number(r.scrib) >= SCRIB_MINIMO)) {
      return { estado: 'mal', texto: 'El script publicado es anterior al SCRIB ' + SCRIB_MINIMO + '. Pegue el script de la carpeta «script» del paquete y publique «Nueva versión».' };
    }
    if (r.completo === true) {
      return { estado: 'aviso', instalado: true, texto: 'El script responde, pero YA está instalado (es una clínica en uso).' };
    }
    return { estado: 'ok', instalado: false, texto: 'Script IASYN 2 (SCRIB ' + r.scrib + ') sin instalar: listo para una clínica nueva.' };
  }

  function leemeInstalacion(clinica, dominio, archivos, version) {
    var lista = archivos || [];
    var carpetas = carpetasDe(lista);
    return [
      'IASYN 2 — paquete de instalación' + (clinica ? ' · ' + clinica : ''),
      'Script incluido: SCRIB ' + (version || ''),
      '',
      'ESTE PAQUETE YA TRAE LA DIRECCIÓN DE LA CLÍNICA. No hay que editar ningún archivo.',
      '',
      'A) SCRIPT (carpeta «script»)',
      '  1. En la hoja de Google NUEVA de la clínica: Extensiones > Apps Script.',
      '  2. Borre lo que haya, pegue TODO el archivo de la carpeta «script» y guarde.',
      '  3. Implementar > Gestionar implementaciones > Nueva versión (o Nueva implementación, la primera vez):',
      '     Ejecutar como «Yo» y acceso «Cualquiera». Acepte los permisos de Google.',
      '  4. Ejecute una vez iasynInstaladorCrearBootstrapManual y copie el código temporal (vale 30 minutos).',
      '',
      'B) PÁGINA (carpeta «pagina»)',
      '  1. Cree el repositorio de GitHub de la clínica.',
      '  2. Add file > Upload files y ARRASTRE el CONTENIDO de la carpeta «pagina» (también las carpetas ' + carpetas.join(', ') + ').',
      '     No use «choose your files»: se pierden las carpetas.',
      '  3. Settings > Pages: rama main, carpeta raíz.' + (dominio ? ' Dominio propio: ' + dominio + ' (ya va el archivo CNAME).' : ''),
      '',
      'C) INSTALAR',
      '  Abra <sitio>/instalacion.html (o use «Abrir-Instalador-IASYN»), pegue la /exec y la hoja,',
      '  elija la contraseña del administrador y pegue el código temporal. Al final debe decir «Todo funciona ✓».',
      '  El respaldo diario viene APAGADO; se enciende en Configuración > Respaldo si la clínica lo quiere.',
      '',
      'D) FIRMA ELECTRÓNICA',
      '  En la computadora de cada médico: instale IASYN Firma y cargue su certificado (.p12/.pfx).',
      '  Revise en Configuración > Firma que la computadora salga «En línea».',
      '',
      lista.length ? 'ARCHIVOS DE LA CARPETA «pagina» (' + lista.length + '):' : '',
      lista.map(function (a) { return '  - ' + a; }).join('\n')
    ].join('\n').replace(/\n+$/, '') + '\n';
  }

  return {
    validarExec: validarExec, validarDominio: validarDominio, prepararConfig: prepararConfig,
    versionScrib: versionScrib, limpiarScript: limpiarScript, buscarFuga: buscarFuga,
    crearZip: crearZip, crc32: crc32, aBytes: aBytes, aTexto: aTexto, carpetasDe: carpetasDe,
    revisarServidor: revisarServidor, leemeInstalacion: leemeInstalacion, SCRIB_MINIMO: SCRIB_MINIMO
  };
});
