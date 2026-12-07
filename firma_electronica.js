/* ============================================================
   AUROSANAX ERP - FIRMA ELECTRÓNICA
   Archivo destino: firma_electronica.js
   Versión: 2.1
   Alcance inicial: RECETA
   ------------------------------------------------------------
   CONTRATO ANTIRREGRESIVO:
   - Mantiene window.auroFirmaElectronica.firmarDocumento(data).
   - No contiene certificado .p12, clave privada ni contraseña.
   - No declara una firma válida sin confirmación positiva del backend.
   - Falla cerrado ante configuración incompleta, sesión inválida o error.
   - Conserva aislamiento por id_atencion + id_receta.
   - Evita doble POST/doble firma de la misma receta y mismo contenido.
   - NO descarga ni abre automáticamente el PDF al terminar la firma.
   - Conserva funciones explícitas para VER o DESCARGAR el PDF firmado.
============================================================ */
(function(){
  'use strict';

  const MODULO = 'AUROSANAX FIRMA ELECTRÓNICA';
  const VERSION = '2.1';
  const INTERVALO_CONSULTA_MS = 2500;
  const TIEMPO_MAXIMO_MS = 10 * 60 * 1000;

  /* Una sola operación activa por receta+contenido. */
  const firmasEnCurso = new Map();

  /* Resultado confirmado en esta sesión del navegador.
     La clave incluye la huella del HTML: si la receta cambia, puede firmarse
     nuevamente; si no cambia, no se genera una firma duplicada. */
  const firmasConfirmadas = new Map();
  let ultimoResultadoFirmado = null;

  function texto(valor){
    return String(valor === null || valor === undefined ? '' : valor).trim();
  }

  function apiUrl(){
    try{
      if(typeof API_URL !== 'undefined' && API_URL) return texto(API_URL);
    }catch(e){}
    if(window.API_URL) return texto(window.API_URL);
    const input = document.getElementById('appsScriptUrl');
    return input ? texto(input.value) : '';
  }

  function tokenSesion(){
    try{
      return texto(sessionStorage.getItem('aurosanax_seguridad_token'));
    }catch(e){
      return '';
    }
  }

  function mensajeProfesional(mensaje, tipo){
    const txt = texto(mensaje) || 'No fue posible completar la operación de firma electrónica.';
    const clase = tipo === 'ok' ? 'success' : (tipo === 'warn' ? 'warning' : 'danger');

    try{
      if(typeof window.mostrarToast === 'function'){
        window.mostrarToast(txt, clase);
        return;
      }
    }catch(e){}

    alert(txt);
  }

  async function post(accion, data){
    if(!window.iasynFirmaLocalV3) throw new Error('Falta el módulo de vinculación local de IASYN.');
    data=await window.iasynFirmaLocalV3.preparar(accion,data);
    const url = apiUrl();
    if(!url) throw new Error('No se encontró la conexión segura con el servidor del ERP.');

    const payload = Object.assign({}, data || {}, {
      token: tokenSesion()
    });

    const res = await fetch(url, {
      method:'POST',
      headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({accion:accion, data:payload}),
      cache:'no-store'
    });

    if(!res.ok) throw new Error('El servidor de firma respondió HTTP ' + res.status + '.');

    const json = await res.json();
    if(!json || json.success !== true){
      throw new Error(texto(json && json.message) || 'El servidor no confirmó la firma electrónica.');
    }
    return json;
  }

  function esperar(ms){
    return new Promise(function(resolve){ setTimeout(resolve, ms); });
  }

  function base64ABlob(base64, mime){
    const limpio = texto(base64).replace(/^data:[^;]+;base64,/, '');
    const bin = atob(limpio);
    const bytes = new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], {type:mime || 'application/pdf'});
  }

  function obtenerBase64Firmado(resultado){
    return texto(resultado && (resultado.pdf_firmado_base64 || resultado.archivo_base64));
  }

  /* Acción EXPLÍCITA: ver. Nunca se llama automáticamente al firmar. */
  function abrirPdfFirmado(resultado, nombrePreferido){
    const r = resultado || ultimoResultadoFirmado;
    const base64 = obtenerBase64Firmado(r);
    if(!base64) return false;

    const blob = base64ABlob(base64, 'application/pdf');
    const url = URL.createObjectURL(blob);
    const ventana = window.open(url, '_blank', 'noopener');
    if(!ventana){
      URL.revokeObjectURL(url);
      return false;
    }
    setTimeout(function(){ URL.revokeObjectURL(url); }, 5 * 60 * 1000);
    return true;
  }

  /* Acción EXPLÍCITA: descargar. Nunca se llama automáticamente al firmar. */
  function descargarPdfFirmado(resultado, nombrePreferido){
    const r = resultado || ultimoResultadoFirmado;
    const base64 = obtenerBase64Firmado(r);
    if(!base64) return false;

    const blob = base64ABlob(base64, 'application/pdf');
    const url = URL.createObjectURL(blob);
    const nombre = texto((r && r.nombre_archivo) || nombrePreferido || 'documento_firmado.pdf');

    const a = document.createElement('a');
    a.href = url;
    a.download = nombre.toLowerCase().endsWith('.pdf') ? nombre : nombre + '.pdf';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function(){ URL.revokeObjectURL(url); }, 60000);
    return true;
  }

  function validarSolicitud(data){
    const d = Object.assign({}, data || {});
    d.tipo_documento = texto(d.tipo_documento).toUpperCase();
    d.id_atencion = texto(d.id_atencion);
    d.id_receta = texto(d.id_receta || d.id_documento_clinico);
    d.html_documento = texto(d.html_documento);

    if(d.tipo_documento !== 'RECETA'){
      throw new Error('Esta integración de firma está habilitada únicamente para Recetas.');
    }
    if(!d.id_atencion) throw new Error('No existe una atención clínica activa para firmar.');
    if(!d.id_receta) throw new Error('Guarde la receta antes de firmarla electrónicamente.');
    if(!d.html_documento) throw new Error('No fue posible preparar el documento oficial de la receta.');
    return d;
  }

  async function sha256Texto(valor){
    const datos = new TextEncoder().encode(String(valor || ''));
    const hash = await crypto.subtle.digest('SHA-256', datos);
    return Array.from(new Uint8Array(hash))
      .map(function(b){ return b.toString(16).padStart(2, '0'); })
      .join('');
  }

  async function claveFirma(solicitud){
    const huella = await sha256Texto(solicitud.html_documento);
    return solicitud.id_atencion + '|' + solicitud.id_receta + '|' + huella;
  }

  async function esperarFirma(idSolicitud, solicitud){
    const inicio = Date.now();

    while((Date.now() - inicio) < TIEMPO_MAXIMO_MS){
      const estado = await post('obtenerEstadoFirmaElectronica', {
        id_solicitud:idSolicitud,
        id_atencion:solicitud.id_atencion,
        id_receta:solicitud.id_receta
      });

      const valor = texto(estado.estado_firma).toUpperCase();

      if(valor === 'FIRMADO') return estado;
      if(valor === 'ERROR'){
        throw new Error(texto(estado.error) || 'El motor local informó un error al firmar el documento.');
      }
      if(valor === 'EXPIRADA'){
        throw new Error(texto(estado.error) || 'La solicitud de firma expiró. Vuelva a intentarlo.');
      }
      if(valor !== 'PENDIENTE' && valor !== 'TOMADA'){
        throw new Error('El servidor devolvió un estado de firma no reconocido.');
      }

      await esperar(INTERVALO_CONSULTA_MS);
    }

    throw new Error('La firma no se completó dentro del tiempo permitido. Verifique que el motor de firma esté iniciado.');
  }

  async function ejecutarFirma(solicitud, clave){
    const estadoMotor = await post('obtenerEstadoFirmaElectronica', {});
    if(estadoMotor.disponible !== true){
      throw new Error(
        estadoMotor.agente_online === false
          ? 'El motor de firma de Windows no está conectado. Inícielo y vuelva a intentar.'
          : 'La firma electrónica no está disponible en este momento.'
      );
    }

    const creada = await post('firmarDocumento', solicitud);
    const estadoInicial = texto(creada.estado_firma).toUpperCase();

    let resultado;
    if(estadoInicial === 'FIRMADO'){
      resultado = creada;
    }else{
      if(estadoInicial !== 'PENDIENTE' || !texto(creada.id_solicitud)){
        throw new Error('El servidor no creó correctamente la solicitud de firma.');
      }
      resultado = await esperarFirma(texto(creada.id_solicitud), solicitud);
    }

    if(texto(resultado.estado_firma).toUpperCase() !== 'FIRMADO'){
      throw new Error('El servidor no confirmó un estado de firma válido.');
    }

    if(!obtenerBase64Firmado(resultado)){
      throw new Error('La firma fue procesada, pero el servidor no devolvió el PDF firmado.');
    }

    /* Se conserva el PDF firmado en memoria para acciones explícitas posteriores.
       NO se abre y NO se descarga aquí. */
    ultimoResultadoFirmado = resultado;
    firmasConfirmadas.set(clave, resultado);

    window.dispatchEvent(new CustomEvent('aurosanax:firma-electronica-completada', {
      detail:{
        tipo_documento:solicitud.tipo_documento,
        id_atencion:solicitud.id_atencion,
        id_receta:solicitud.id_receta,
        id_solicitud:texto(resultado.id_solicitud),
        estado_firma:'FIRMADO',
        nombre_archivo:texto(resultado.nombre_archivo || solicitud.nombre_archivo),
        sha256_pdf_firmado:texto(resultado.sha256_pdf_firmado),
        firmado_en:texto(resultado.firmado_en),
        pdf_disponible:true
      }
    }));

    setEstadoBotonesFirma('normal');
    pintarEstadoFirmaInline('Firma completada correctamente.', 'ok');
    mensajeProfesional(
      'Documento firmado electrónicamente. El PDF firmado está listo para ver o descargar.',
      'ok'
    );

    return resultado;
  }

  async function firmarDocumento(data){
    let clave = '';
    try{
      const solicitud = validarSolicitud(data);
      setEstadoBotonesFirma('preparando');
      pintarEstadoFirmaInline('Preparando firma electrónica…', 'info');
      clave = await claveFirma(solicitud);

      /* Si el mismo documento ya fue confirmado en esta sesión, no se vuelve
         a firmar ni se genera otro POST. */
      if(firmasConfirmadas.has(clave)){
        const existente = firmasConfirmadas.get(clave);
        ultimoResultadoFirmado = existente;
        setEstadoBotonesFirma('normal');
        pintarEstadoFirmaInline('Esta receta ya está firmada.', 'ok');
        mensajeProfesional(
          'Esta misma versión de la receta ya fue firmada. No se generó una firma duplicada.',
          'warn'
        );
        return existente;
      }

      /* Si hay una firma en curso, todos los clics posteriores reutilizan la
         misma promesa. Así se evita doble POST incluso con doble clic. */
      if(firmasEnCurso.has(clave)){
        mensajeProfesional('La receta ya se está firmando. Espere la confirmación.', 'warn');
        return firmasEnCurso.get(clave);
      }

      const operacion = ejecutarFirma(solicitud, clave);
      firmasEnCurso.set(clave, operacion);

      try{
        return await operacion;
      }finally{
        firmasEnCurso.delete(clave);
      }
    }catch(error){
      if(clave) firmasEnCurso.delete(clave);
      console.error(MODULO, error);
      const amable = mensajeErrorAmigable(error);
      pintarEstadoFirmaInline(amable, 'error');
      mensajeProfesional(amable, 'error');
      throw error;
    }
  }

  async function obtenerEstado(data){
    return post('obtenerEstadoFirmaElectronica', data || {});
  }

  function obtenerUltimoFirmado(){
    return ultimoResultadoFirmado;
  }

  window.auroFirmaElectronica = Object.freeze({
    version:VERSION,
    firmarDocumento:firmarDocumento,
    obtenerEstado:obtenerEstado,
    abrirPdfFirmado:abrirPdfFirmado,
    descargarPdfFirmado:descargarPdfFirmado,
    obtenerUltimoFirmado:obtenerUltimoFirmado
  });
})();

/* ============================================================
   AUROSANAX - OVERRIDE ANTIRREGRESIVO ESTRICTO APPEND-ONLY
   Fecha: 2026-09-14
   - Todo el baseline anterior permanece arriba, byte por byte.
   - El módulo que sigue se carga al final y reemplaza solo la API pública
     window.auroFirmaElectronica para quitar el timeout artificial.
   - No elimina funciones ni líneas del baseline.
============================================================ */

/* ============================================================
   AUROSANAX ERP - FIRMA ELECTRÓNICA
   Archivo destino: firma_electronica.js
   Versión: 2.1
   Alcance inicial: RECETA
   ------------------------------------------------------------
   CONTRATO ANTIRREGRESIVO:
   - Mantiene window.auroFirmaElectronica.firmarDocumento(data).
   - No contiene certificado .p12, clave privada ni contraseña.
   - No declara una firma válida sin confirmación positiva del backend.
   - Falla cerrado ante configuración incompleta, sesión inválida o error.
   - Conserva aislamiento por id_atencion + id_receta.
   - Evita doble POST/doble firma de la misma receta y mismo contenido.
   - NO descarga ni abre automáticamente el PDF al terminar la firma.
   - Conserva funciones explícitas para VER o DESCARGAR el PDF firmado.
============================================================ */
(function(){
  'use strict';

  const MODULO = 'AUROSANAX FIRMA ELECTRÓNICA';
  const VERSION = '2.2-sin-tiempo';
  const INTERVALO_CONSULTA_MS = 2500;

  /* Una sola operación activa por receta+contenido. */
  const firmasEnCurso = new Map();

  /* Resultado confirmado en esta sesión del navegador.
     La clave incluye la huella del HTML: si la receta cambia, puede firmarse
     nuevamente; si no cambia, no se genera una firma duplicada. */
  const firmasConfirmadas = new Map();
  let ultimoResultadoFirmado = null;

  function texto(valor){
    return String(valor === null || valor === undefined ? '' : valor).trim();
  }

  function apiUrl(){
    try{
      if(typeof API_URL !== 'undefined' && API_URL) return texto(API_URL);
    }catch(e){}
    if(window.API_URL) return texto(window.API_URL);
    const input = document.getElementById('appsScriptUrl');
    return input ? texto(input.value) : '';
  }

  function tokenSesion(){
    try{
      return texto(sessionStorage.getItem('aurosanax_seguridad_token'));
    }catch(e){
      return '';
    }
  }

  function mensajeProfesional(mensaje, tipo){
    const txt = texto(mensaje) || 'No fue posible completar la operación de firma electrónica.';
    const clase = tipo === 'ok' ? 'success' : (tipo === 'warn' ? 'warning' : 'danger');

    try{
      if(typeof window.mostrarToast === 'function'){
        window.mostrarToast(txt, clase);
        return;
      }
    }catch(e){}

    alert(txt);
  }

  async function post(accion, data){
    if(!window.iasynFirmaLocalV3) throw new Error('Falta el módulo de vinculación local de IASYN.');
    data=await window.iasynFirmaLocalV3.preparar(accion,data);
    const url = apiUrl();
    if(!url) throw new Error('No se encontró la conexión segura con el servidor del ERP.');

    const payload = Object.assign({}, data || {}, {
      token: tokenSesion()
    });

    const res = await fetch(url, {
      method:'POST',
      headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({accion:accion, data:payload}),
      cache:'no-store'
    });

    if(!res.ok) throw new Error('El servidor de firma respondió HTTP ' + res.status + '.');

    const json = await res.json();
    if(!json || json.success !== true){
      throw new Error(texto(json && json.message) || 'El servidor no confirmó la firma electrónica.');
    }
    return json;
  }

  function esperar(ms){
    return new Promise(function(resolve){ setTimeout(resolve, ms); });
  }

  function base64ABlob(base64, mime){
    const limpio = texto(base64).replace(/^data:[^;]+;base64,/, '');
    const bin = atob(limpio);
    const bytes = new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], {type:mime || 'application/pdf'});
  }

  function obtenerBase64Firmado(resultado){
    return texto(resultado && (resultado.pdf_firmado_base64 || resultado.archivo_base64));
  }

  /* Acción EXPLÍCITA: ver. Nunca se llama automáticamente al firmar. */
  function abrirPdfFirmado(resultado, nombrePreferido){
    const r = resultado || ultimoResultadoFirmado;
    const base64 = obtenerBase64Firmado(r);
    if(!base64) return false;

    const blob = base64ABlob(base64, 'application/pdf');
    const url = URL.createObjectURL(blob);
    const ventana = window.open(url, '_blank', 'noopener');
    if(!ventana){
      URL.revokeObjectURL(url);
      return false;
    }
    setTimeout(function(){ URL.revokeObjectURL(url); }, 5 * 60 * 1000);
    return true;
  }

  /* Acción EXPLÍCITA: descargar. Nunca se llama automáticamente al firmar. */
  function descargarPdfFirmado(resultado, nombrePreferido){
    const r = resultado || ultimoResultadoFirmado;
    const base64 = obtenerBase64Firmado(r);
    if(!base64) return false;

    const blob = base64ABlob(base64, 'application/pdf');
    const url = URL.createObjectURL(blob);
    const nombre = texto((r && r.nombre_archivo) || nombrePreferido || 'documento_firmado.pdf');

    const a = document.createElement('a');
    a.href = url;
    a.download = nombre.toLowerCase().endsWith('.pdf') ? nombre : nombre + '.pdf';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function(){ URL.revokeObjectURL(url); }, 60000);
    return true;
  }

  function validarSolicitud(data){
    const d = Object.assign({}, data || {});
    d.tipo_documento = texto(d.tipo_documento).toUpperCase();
    d.id_atencion = texto(d.id_atencion);
    d.id_receta = texto(d.id_receta || d.id_documento_clinico);
    d.html_documento = texto(d.html_documento);

    if(d.tipo_documento !== 'RECETA'){
      throw new Error('Esta integración de firma está habilitada únicamente para Recetas.');
    }
    if(!d.id_atencion) throw new Error('No existe una atención clínica activa para firmar.');
    if(!d.id_receta) throw new Error('Guarde la receta antes de firmarla electrónicamente.');
    if(!d.html_documento) throw new Error('No fue posible preparar el documento oficial de la receta.');
    return d;
  }

  async function sha256Texto(valor){
    const datos = new TextEncoder().encode(String(valor || ''));
    const hash = await crypto.subtle.digest('SHA-256', datos);
    return Array.from(new Uint8Array(hash))
      .map(function(b){ return b.toString(16).padStart(2, '0'); })
      .join('');
  }

  async function claveFirma(solicitud){
    const huella = await sha256Texto(solicitud.html_documento);
    return solicitud.id_atencion + '|' + solicitud.id_receta + '|' + huella;
  }

  async function esperarFirma(idSolicitud, solicitud){
    /* Sin vencimiento artificial: la espera termina solo por FIRMADO, ERROR
       o por un estado terminal informado explícitamente por el backend. */
    while(true){
      const estado = await post('obtenerEstadoFirmaElectronica', {
        id_solicitud:idSolicitud,
        id_atencion:solicitud.id_atencion,
        id_receta:solicitud.id_receta
      });

      const valor = texto(estado.estado_firma).toUpperCase();

      if(valor === 'FIRMADO') return estado;
      if(valor === 'ERROR'){
        throw new Error(texto(estado.error) || 'El motor local informó un error al firmar el documento.');
      }
      if(valor === 'EXPIRADA'){
        throw new Error(texto(estado.error) || 'La solicitud de firma expiró. Vuelva a intentarlo.');
      }
      if(valor !== 'PENDIENTE' && valor !== 'TOMADA'){
        throw new Error('El servidor devolvió un estado de firma no reconocido.');
      }

      await esperar(INTERVALO_CONSULTA_MS);
    }
  }

  async function ejecutarFirma(solicitud, clave){
    const estadoMotor = await post('obtenerEstadoFirmaElectronica', {});
    if(estadoMotor.disponible !== true){
      throw new Error(
        estadoMotor.agente_online === false
          ? 'El motor de firma de Windows no está conectado. Inícielo y vuelva a intentar.'
          : 'La firma electrónica no está disponible en este momento.'
      );
    }

    const creada = await post('firmarDocumento', solicitud);
    const estadoInicial = texto(creada.estado_firma).toUpperCase();

    let resultado;
    if(estadoInicial === 'FIRMADO'){
      resultado = creada;
    }else{
      if(estadoInicial !== 'PENDIENTE' || !texto(creada.id_solicitud)){
        throw new Error('El servidor no creó correctamente la solicitud de firma.');
      }
      resultado = await esperarFirma(texto(creada.id_solicitud), solicitud);
    }

    if(texto(resultado.estado_firma).toUpperCase() !== 'FIRMADO'){
      throw new Error('El servidor no confirmó un estado de firma válido.');
    }

    if(!obtenerBase64Firmado(resultado)){
      throw new Error('La firma fue procesada, pero el servidor no devolvió el PDF firmado.');
    }

    /* Se conserva el PDF firmado en memoria para acciones explícitas posteriores.
       NO se abre y NO se descarga aquí. */
    ultimoResultadoFirmado = resultado;
    firmasConfirmadas.set(clave, resultado);

    window.dispatchEvent(new CustomEvent('aurosanax:firma-electronica-completada', {
      detail:{
        tipo_documento:solicitud.tipo_documento,
        id_atencion:solicitud.id_atencion,
        id_receta:solicitud.id_receta,
        id_solicitud:texto(resultado.id_solicitud),
        estado_firma:'FIRMADO',
        nombre_archivo:texto(resultado.nombre_archivo || solicitud.nombre_archivo),
        sha256_pdf_firmado:texto(resultado.sha256_pdf_firmado),
        firmado_en:texto(resultado.firmado_en),
        pdf_disponible:true
      }
    }));

    mensajeProfesional(
      'Documento firmado electrónicamente. El PDF firmado está listo para ver o descargar.',
      'ok'
    );

    return resultado;
  }

  async function firmarDocumento(data){
    let clave = '';
    try{
      const solicitud = validarSolicitud(data);
      clave = await claveFirma(solicitud);

      /* Si el mismo documento ya fue confirmado en esta sesión, no se vuelve
         a firmar ni se genera otro POST. */
      if(firmasConfirmadas.has(clave)){
        const existente = firmasConfirmadas.get(clave);
        ultimoResultadoFirmado = existente;
        mensajeProfesional(
          'Esta misma versión de la receta ya fue firmada. No se generó una firma duplicada.',
          'warn'
        );
        return existente;
      }

      /* Si hay una firma en curso, todos los clics posteriores reutilizan la
         misma promesa. Así se evita doble POST incluso con doble clic. */
      if(firmasEnCurso.has(clave)){
        mensajeProfesional('La receta ya se está firmando. Espere la confirmación.', 'warn');
        return firmasEnCurso.get(clave);
      }

      const operacion = ejecutarFirma(solicitud, clave);
      firmasEnCurso.set(clave, operacion);

      try{
        return await operacion;
      }finally{
        firmasEnCurso.delete(clave);
      }
    }catch(error){
      if(clave) firmasEnCurso.delete(clave);
      console.error(MODULO, error);
      mensajeProfesional(error && error.message ? error.message : String(error || ''), 'error');
      throw error;
    }
  }

  async function obtenerEstado(data){
    return post('obtenerEstadoFirmaElectronica', data || {});
  }

  function obtenerUltimoFirmado(){
    return ultimoResultadoFirmado;
  }

  window.auroFirmaElectronica = Object.freeze({
    version:VERSION,
    firmarDocumento:firmarDocumento,
    obtenerEstado:obtenerEstado,
    abrirPdfFirmado:abrirPdfFirmado,
    descargarPdfFirmado:descargarPdfFirmado,
    obtenerUltimoFirmado:obtenerUltimoFirmado
  });
})();

/* AUROSANAX V2.3 - OVERRIDE FINAL REABRIR PDF PENDIENTE */
/* ============================================================
   AUROSANAX ERP - FIRMA ELECTRÓNICA
   Archivo destino: firma_electronica.js
   Versión: 2.1
   Alcance inicial: RECETA
   ------------------------------------------------------------
   CONTRATO ANTIRREGRESIVO:
   - Mantiene window.auroFirmaElectronica.firmarDocumento(data).
   - No contiene certificado .p12, clave privada ni contraseña.
   - No declara una firma válida sin confirmación positiva del backend.
   - Falla cerrado ante configuración incompleta, sesión inválida o error.
   - Conserva aislamiento por id_atencion + id_receta.
   - Evita doble POST/doble firma de la misma receta y mismo contenido.
   - NO descarga ni abre automáticamente el PDF al terminar la firma.
   - Conserva funciones explícitas para VER o DESCARGAR el PDF firmado.
============================================================ */
(function(){
  'use strict';

  const MODULO = 'AUROSANAX FIRMA ELECTRÓNICA';
  const VERSION = '2.3-sin-tiempo-reabrir';
  const INTERVALO_CONSULTA_MS = 2500;

  /* Una sola operación activa por receta+contenido.
     V2.3: conserva también id_solicitud para REABRIR sin duplicar. */
  const firmasEnCurso = new Map();

  /* Resultado confirmado en esta sesión del navegador.
     La clave incluye la huella del HTML: si la receta cambia, puede firmarse
     nuevamente; si no cambia, no se genera una firma duplicada. */
  const firmasConfirmadas = new Map();
  let ultimoResultadoFirmado = null;

  function texto(valor){
    return String(valor === null || valor === undefined ? '' : valor).trim();
  }

  function apiUrl(){
    try{
      if(typeof API_URL !== 'undefined' && API_URL) return texto(API_URL);
    }catch(e){}
    if(window.API_URL) return texto(window.API_URL);
    const input = document.getElementById('appsScriptUrl');
    return input ? texto(input.value) : '';
  }

  function tokenSesion(){
    try{
      return texto(sessionStorage.getItem('aurosanax_seguridad_token'));
    }catch(e){
      return '';
    }
  }

  function mensajeProfesional(mensaje, tipo){
    const txt = texto(mensaje) || 'No fue posible completar la operación de firma electrónica.';
    const clase = tipo === 'ok' ? 'success' : (tipo === 'warn' ? 'warning' : 'danger');

    try{
      if(typeof window.mostrarToast === 'function'){
        window.mostrarToast(txt, clase);
        return;
      }
    }catch(e){}

    alert(txt);
  }

  async function post(accion, data){
    if(!window.iasynFirmaLocalV3) throw new Error('Falta el módulo de vinculación local de IASYN.');
    data=await window.iasynFirmaLocalV3.preparar(accion,data);
    const url = apiUrl();
    if(!url) throw new Error('No se encontró la conexión segura con el servidor del ERP.');

    const payload = Object.assign({}, data || {}, {
      token: tokenSesion()
    });

    const res = await fetch(url, {
      method:'POST',
      headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({accion:accion, data:payload}),
      cache:'no-store'
    });

    if(!res.ok) throw new Error('El servidor de firma respondió HTTP ' + res.status + '.');

    const json = await res.json();
    if(!json || json.success !== true){
      throw new Error(texto(json && json.message) || 'El servidor no confirmó la firma electrónica.');
    }
    return json;
  }

  function esperar(ms){
    return new Promise(function(resolve){ setTimeout(resolve, ms); });
  }

  function base64ABlob(base64, mime){
    const limpio = texto(base64).replace(/^data:[^;]+;base64,/, '');
    const bin = atob(limpio);
    const bytes = new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], {type:mime || 'application/pdf'});
  }

  function obtenerBase64Firmado(resultado){
    return texto(resultado && (resultado.pdf_firmado_base64 || resultado.archivo_base64));
  }

  /* Acción EXPLÍCITA: ver. Nunca se llama automáticamente al firmar. */
  function abrirPdfFirmado(resultado, nombrePreferido){
    const r = resultado || ultimoResultadoFirmado;
    const base64 = obtenerBase64Firmado(r);
    if(!base64) return false;

    const blob = base64ABlob(base64, 'application/pdf');
    const url = URL.createObjectURL(blob);
    const ventana = window.open(url, '_blank', 'noopener');
    if(!ventana){
      URL.revokeObjectURL(url);
      return false;
    }
    setTimeout(function(){ URL.revokeObjectURL(url); }, 5 * 60 * 1000);
    return true;
  }

  /* Acción EXPLÍCITA: descargar. Nunca se llama automáticamente al firmar. */
  function descargarPdfFirmado(resultado, nombrePreferido){
    const r = resultado || ultimoResultadoFirmado;
    const base64 = obtenerBase64Firmado(r);
    if(!base64) return false;

    const blob = base64ABlob(base64, 'application/pdf');
    const url = URL.createObjectURL(blob);
    const nombre = texto((r && r.nombre_archivo) || nombrePreferido || 'documento_firmado.pdf');

    const a = document.createElement('a');
    a.href = url;
    a.download = nombre.toLowerCase().endsWith('.pdf') ? nombre : nombre + '.pdf';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function(){ URL.revokeObjectURL(url); }, 60000);
    return true;
  }

  function validarSolicitud(data){
    const d = Object.assign({}, data || {});
    d.tipo_documento = texto(d.tipo_documento).toUpperCase();
    d.id_atencion = texto(d.id_atencion);
    d.id_receta = texto(d.id_receta || d.id_documento_clinico);
    d.html_documento = texto(d.html_documento);

    if(d.tipo_documento !== 'RECETA'){
      throw new Error('Esta integración de firma está habilitada únicamente para Recetas.');
    }
    if(!d.id_atencion) throw new Error('No existe una atención clínica activa para firmar.');
    if(!d.id_receta) throw new Error('Guarde la receta antes de firmarla electrónicamente.');
    if(!d.html_documento) throw new Error('No fue posible preparar el documento oficial de la receta.');
    return d;
  }

  async function sha256Texto(valor){
    const datos = new TextEncoder().encode(String(valor || ''));
    const hash = await crypto.subtle.digest('SHA-256', datos);
    return Array.from(new Uint8Array(hash))
      .map(function(b){ return b.toString(16).padStart(2, '0'); })
      .join('');
  }

  async function claveFirma(solicitud){
    const huella = await sha256Texto(solicitud.html_documento);
    return solicitud.id_atencion + '|' + solicitud.id_receta + '|' + huella;
  }

  async function esperarFirma(idSolicitud, solicitud){
    /* Sin vencimiento artificial: la espera termina solo por FIRMADO, ERROR
       o por un estado terminal informado explícitamente por el backend. */
    while(true){
      const estado = await post('obtenerEstadoFirmaElectronica', {
        id_solicitud:idSolicitud,
        id_atencion:solicitud.id_atencion,
        id_receta:solicitud.id_receta
      });

      const valor = texto(estado.estado_firma).toUpperCase();

      if(valor === 'FIRMADO') return estado;
      if(valor === 'ERROR'){
        throw new Error(texto(estado.error) || 'El motor local informó un error al firmar el documento.');
      }
      if(valor === 'EXPIRADA'){
        throw new Error(texto(estado.error) || 'La solicitud de firma expiró. Vuelva a intentarlo.');
      }
      if(valor !== 'PENDIENTE' && valor !== 'TOMADA'){
        throw new Error('El servidor devolvió un estado de firma no reconocido.');
      }

      await esperar(INTERVALO_CONSULTA_MS);
    }
  }

  async function ejecutarFirma(solicitud, clave){
    const estadoMotor = await post('obtenerEstadoFirmaElectronica', {});
    if(estadoMotor.disponible !== true){
      throw new Error(
        estadoMotor.agente_online === false
          ? 'El motor de firma de Windows no está conectado. Inícielo y vuelva a intentar.'
          : 'La firma electrónica no está disponible en este momento.'
      );
    }

    const creada = await post('firmarDocumento', solicitud);
    const estadoInicial = texto(creada.estado_firma).toUpperCase();

    let resultado;
    if(estadoInicial === 'FIRMADO'){
      resultado = creada;
    }else{
      if(estadoInicial !== 'PENDIENTE' || !texto(creada.id_solicitud)){
        throw new Error('El servidor no creó correctamente la solicitud de firma.');
      }
      const activa = firmasEnCurso.get(clave);
      if(activa) activa.id_solicitud = texto(creada.id_solicitud);
      resultado = await esperarFirma(texto(creada.id_solicitud), solicitud);
    }

    if(texto(resultado.estado_firma).toUpperCase() !== 'FIRMADO'){
      throw new Error('El servidor no confirmó un estado de firma válido.');
    }

    if(!obtenerBase64Firmado(resultado)){
      throw new Error('La firma fue procesada, pero el servidor no devolvió el PDF firmado.');
    }

    /* Se conserva el PDF firmado en memoria para acciones explícitas posteriores.
       NO se abre y NO se descarga aquí. */
    ultimoResultadoFirmado = resultado;
    firmasConfirmadas.set(clave, resultado);

    window.dispatchEvent(new CustomEvent('aurosanax:firma-electronica-completada', {
      detail:{
        tipo_documento:solicitud.tipo_documento,
        id_atencion:solicitud.id_atencion,
        id_receta:solicitud.id_receta,
        id_solicitud:texto(resultado.id_solicitud),
        estado_firma:'FIRMADO',
        nombre_archivo:texto(resultado.nombre_archivo || solicitud.nombre_archivo),
        sha256_pdf_firmado:texto(resultado.sha256_pdf_firmado),
        firmado_en:texto(resultado.firmado_en),
        pdf_disponible:true
      }
    }));

    mensajeProfesional(
      'Documento firmado electrónicamente. El PDF firmado está listo para ver o descargar.',
      'ok'
    );

    return resultado;
  }

  async function firmarDocumento(data){
    let clave = '';
    try{
      const solicitud = validarSolicitud(data);
      clave = await claveFirma(solicitud);

      /* Si el mismo documento ya fue confirmado en esta sesión, no se vuelve
         a firmar ni se genera otro POST. */
      if(firmasConfirmadas.has(clave)){
        const existente = firmasConfirmadas.get(clave);
        ultimoResultadoFirmado = existente;
        mensajeProfesional(
          'Esta misma versión de la receta ya fue firmada. No se generó una firma duplicada.',
          'warn'
        );
        return existente;
      }

      /* Si hay una firma en curso, todos los clics posteriores reutilizan la
         misma promesa. Así se evita doble POST incluso con doble clic. */
      if(firmasEnCurso.has(clave)){
        const activa = firmasEnCurso.get(clave);
        setEstadoBotonesFirma(texto(activa && activa.id_solicitud) ? 'proceso' : 'preparando');
        pintarEstadoFirmaInline(
          texto(activa && activa.id_solicitud)
            ? 'La firma ya está en proceso. No necesita volver a presionar.'
            : 'La solicitud se está preparando. Espere un momento.',
          'info'
        );
        return activa && activa.promesa ? activa.promesa : activa;
      }

      const activa = {promesa:null, id_solicitud:''};
      const operacion = ejecutarFirma(solicitud, clave);
      activa.promesa = operacion;
      firmasEnCurso.set(clave, activa);

      try{
        return await operacion;
      }finally{
        firmasEnCurso.delete(clave);
      }
    }catch(error){
      if(clave) firmasEnCurso.delete(clave);
      console.error(MODULO, error);
      mensajeProfesional(error && error.message ? error.message : String(error || ''), 'error');
      throw error;
    }
  }

  async function obtenerEstado(data){
    return post('obtenerEstadoFirmaElectronica', data || {});
  }

  function obtenerUltimoFirmado(){
    return ultimoResultadoFirmado;
  }

  window.auroFirmaElectronica = Object.freeze({
    version:VERSION,
    firmarDocumento:firmarDocumento,
    obtenerEstado:obtenerEstado,
    abrirPdfFirmado:abrirPdfFirmado,
    descargarPdfFirmado:descargarPdfFirmado,
    obtenerUltimoFirmado:obtenerUltimoFirmado
  });
})();

/* ============================================================
   AUROSANAX V2.4 - OVERRIDE FINAL: REABRIR + CANCELAR
   Adhesión append-only. Baseline anterior intacto arriba.
============================================================ */
/* ============================================================
   AUROSANAX ERP - FIRMA ELECTRÓNICA
   Archivo destino: firma_electronica.js
   Versión: 2.1
   Alcance inicial: RECETA
   ------------------------------------------------------------
   CONTRATO ANTIRREGRESIVO:
   - Mantiene window.auroFirmaElectronica.firmarDocumento(data).
   - No contiene certificado .p12, clave privada ni contraseña.
   - No declara una firma válida sin confirmación positiva del backend.
   - Falla cerrado ante configuración incompleta, sesión inválida o error.
   - Conserva aislamiento por id_atencion + id_receta.
   - Evita doble POST/doble firma de la misma receta y mismo contenido.
   - NO descarga ni abre automáticamente el PDF al terminar la firma.
   - Conserva funciones explícitas para VER o DESCARGAR el PDF firmado.
============================================================ */
(function(){
  'use strict';

  const MODULO = 'AUROSANAX FIRMA ELECTRÓNICA';
  const VERSION = '2.4-sin-tiempo-reabrir-cancelar';
  const INTERVALO_CONSULTA_MS = 2500;

  /* Una sola operación activa por receta+contenido.
     V2.3: conserva también id_solicitud para REABRIR sin duplicar. */
  const firmasEnCurso = new Map();

  /* Resultado confirmado en esta sesión del navegador.
     La clave incluye la huella del HTML: si la receta cambia, puede firmarse
     nuevamente; si no cambia, no se genera una firma duplicada. */
  const firmasConfirmadas = new Map();
  let ultimoResultadoFirmado = null;
  let claveActivaVisible = '';
  let solicitudActivaVisible = null;

  function texto(valor){
    return String(valor === null || valor === undefined ? '' : valor).trim();
  }

  function apiUrl(){
    try{
      if(typeof API_URL !== 'undefined' && API_URL) return texto(API_URL);
    }catch(e){}
    if(window.API_URL) return texto(window.API_URL);
    const input = document.getElementById('appsScriptUrl');
    return input ? texto(input.value) : '';
  }

  function tokenSesion(){
    try{
      return texto(sessionStorage.getItem('aurosanax_seguridad_token'));
    }catch(e){
      return '';
    }
  }

  function mensajeProfesional(mensaje, tipo){
    const txt = texto(mensaje) || 'No fue posible completar la operación de firma electrónica.';
    const clase = tipo === 'ok' ? 'success' : (tipo === 'warn' ? 'warning' : 'danger');

    try{
      if(typeof window.mostrarToast === 'function'){
        window.mostrarToast(txt, clase);
        return;
      }
    }catch(e){}

    alert(txt);
  }

  async function post(accion, data){
    if(!window.iasynFirmaLocalV3) throw new Error('Falta el módulo de vinculación local de IASYN.');
    data=await window.iasynFirmaLocalV3.preparar(accion,data);
    const url = apiUrl();
    if(!url) throw new Error('No se encontró la conexión segura con el servidor del ERP.');

    const payload = Object.assign({}, data || {}, {
      token: tokenSesion()
    });

    const res = await fetch(url, {
      method:'POST',
      headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({accion:accion, data:payload}),
      cache:'no-store'
    });

    if(!res.ok) throw new Error('El servidor de firma respondió HTTP ' + res.status + '.');

    const json = await res.json();
    if(!json || json.success !== true){
      throw new Error(texto(json && json.message) || 'El servidor no confirmó la firma electrónica.');
    }
    return json;
  }

  function esperar(ms){
    return new Promise(function(resolve){ setTimeout(resolve, ms); });
  }

  function base64ABlob(base64, mime){
    const limpio = texto(base64).replace(/^data:[^;]+;base64,/, '');
    const bin = atob(limpio);
    const bytes = new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], {type:mime || 'application/pdf'});
  }

  function obtenerBase64Firmado(resultado){
    return texto(resultado && (resultado.pdf_firmado_base64 || resultado.archivo_base64));
  }

  /* Acción EXPLÍCITA: ver. Nunca se llama automáticamente al firmar. */
  function abrirPdfFirmado(resultado, nombrePreferido){
    const r = resultado || ultimoResultadoFirmado;
    const base64 = obtenerBase64Firmado(r);
    if(!base64) return false;

    const blob = base64ABlob(base64, 'application/pdf');
    const url = URL.createObjectURL(blob);
    const ventana = window.open(url, '_blank', 'noopener');
    if(!ventana){
      URL.revokeObjectURL(url);
      return false;
    }
    setTimeout(function(){ URL.revokeObjectURL(url); }, 5 * 60 * 1000);
    return true;
  }

  /* Acción EXPLÍCITA: descargar. Nunca se llama automáticamente al firmar. */
  function descargarPdfFirmado(resultado, nombrePreferido){
    const r = resultado || ultimoResultadoFirmado;
    const base64 = obtenerBase64Firmado(r);
    if(!base64) return false;

    const blob = base64ABlob(base64, 'application/pdf');
    const url = URL.createObjectURL(blob);
    const nombre = texto((r && r.nombre_archivo) || nombrePreferido || 'documento_firmado.pdf');

    const a = document.createElement('a');
    a.href = url;
    a.download = nombre.toLowerCase().endsWith('.pdf') ? nombre : nombre + '.pdf';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function(){ URL.revokeObjectURL(url); }, 60000);
    return true;
  }


  function pintarEstadoFirmaInline(mensaje, tipo){
    const txt = texto(mensaje);
    botonesFirmaVisibles().forEach(function(firmar){
      if(!firmar || !firmar.parentNode) return;
      const contexto = contextoBotonFirma(firmar);
      let box = firmar.parentNode.querySelector('.auro-firma-estado-inline[data-auro-contexto="' + contexto + '"]');
      if(!box){
        box = document.createElement('span');
        box.className = 'auro-firma-estado-inline';
        box.setAttribute('data-auro-contexto', contexto);
        box.setAttribute('role','status');
        box.setAttribute('aria-live','polite');
        box.style.display = 'inline-block';
        box.style.marginLeft = '10px';
        box.style.padding = '6px 10px';
        box.style.borderRadius = '999px';
        box.style.fontSize = '12px';
        box.style.fontWeight = '700';
        box.style.verticalAlign = 'middle';
        const cancelar = asegurarBotonCancelarJuntoA(firmar);
        (cancelar || firmar).insertAdjacentElement('afterend', box);
      }
      if(!txt){
        box.style.display = 'none';
        box.textContent = '';
        return;
      }
      box.style.display = 'inline-block';
      box.textContent = txt;
      if(tipo === 'ok'){
        box.style.background = '#dcfce7'; box.style.color = '#166534'; box.style.border = '1px solid #bbf7d0';
      }else if(tipo === 'warn'){
        box.style.background = '#fef3c7'; box.style.color = '#92400e'; box.style.border = '1px solid #fde68a';
      }else if(tipo === 'error'){
        box.style.background = '#fee2e2'; box.style.color = '#991b1b'; box.style.border = '1px solid #fecaca';
      }else{
        box.style.background = '#dbeafe'; box.style.color = '#1e40af'; box.style.border = '1px solid #bfdbfe';
      }
    });
  }

  function setEstadoBotonesFirma(modo){
    botonesFirmaVisibles().forEach(function(btn){
      if(!btn) return;
      if(!btn.dataset.auroFirmaHtmlOriginal){
        btn.dataset.auroFirmaHtmlOriginal = btn.innerHTML || '';
        btn.dataset.auroFirmaTitleOriginal = btn.getAttribute('title') || '';
      }
      if(modo === 'preparando'){
        btn.disabled = true;
        btn.setAttribute('aria-busy','true');
        btn.style.cursor = 'wait';
        btn.innerHTML = '<i class="bi bi-hourglass-split"></i> Preparando firma…';
        btn.title = 'Preparando la solicitud de firma. Espere un momento.';
      }else if(modo === 'proceso'){
        btn.disabled = true;
        btn.setAttribute('aria-busy','true');
        btn.style.cursor = 'wait';
        btn.innerHTML = '<i class="bi bi-arrow-repeat"></i> Firma en proceso…';
        btn.title = 'La solicitud ya fue enviada. Adobe se abrirá cuando el motor la tome.';
      }else{
        btn.disabled = false;
        btn.removeAttribute('aria-busy');
        btn.style.cursor = 'pointer';
        if(btn.dataset.auroFirmaHtmlOriginal) btn.innerHTML = btn.dataset.auroFirmaHtmlOriginal;
        if(btn.dataset.auroFirmaTitleOriginal) btn.title = btn.dataset.auroFirmaTitleOriginal;
      }
    });
  }

  function mensajeErrorAmigable(error){
    const raw = texto(error && error.message ? error.message : error);
    const n = normalizarTextoUI(raw);
    if(n.includes('tiempo de espera') && n.includes('bloqueo')){
      return 'La firma está atendiendo otra operación. Espere unos segundos y vuelva a intentarlo.';
    }
    return raw || 'No fue posible completar la operación de firma electrónica.';
  }

  function ocultarBotonCancelar(){
    const btn = document.getElementById('btnCancelarFirmaElectronicaReceta');
    if(btn) btn.style.display = 'none';
    claveActivaVisible = '';
    solicitudActivaVisible = null;
  }

  function mostrarBotonCancelar(solicitud, clave){
    claveActivaVisible = clave || '';
    solicitudActivaVisible = solicitud || null;

    const firmar = document.getElementById('btnFirmaElectronicaReceta');
    if(!firmar) return;

    let btn = document.getElementById('btnCancelarFirmaElectronicaReceta');
    if(!btn){
      btn = document.createElement('button');
      btn.id = 'btnCancelarFirmaElectronicaReceta';
      btn.type = 'button';
      btn.textContent = 'Cancelar firma';
      btn.title = 'Cancelar la solicitud de firma pendiente sin borrar la receta';
      btn.style.marginLeft = '8px';
      btn.style.cursor = 'pointer';
      firmar.insertAdjacentElement('afterend', btn);
    }

    btn.onclick = async function(){
      try{
        if(!solicitudActivaVisible) return;
        const confirmar = window.confirm(
          '¿Cancelar esta solicitud de firma?\n\nLa receta NO se elimina. Solo se cancela la firma pendiente.'
        );
        if(!confirmar) return;
        await cancelarFirmaDocumento(solicitudActivaVisible);
      }catch(_e){}
    };
    btn.style.display = '';
  }

  async function cancelarFirmaDocumento(data){
    let clave = '';
    try{
      const solicitud = validarSolicitud(data);
      clave = await claveFirma(solicitud);
      const activa = firmasEnCurso.get(clave);

      if(!activa || !texto(activa.id_solicitud)){
        mensajeProfesional('No existe una solicitud de firma pendiente para cancelar.', 'warn');
        return {success:true, estado_firma:'SIN_PENDIENTE'};
      }

      const respuesta = await post('firmarDocumento', {
        operacion_frontend:'CANCELAR',
        id_solicitud:texto(activa.id_solicitud),
        id_atencion:solicitud.id_atencion,
        id_receta:solicitud.id_receta
      });

      const estado = texto(respuesta.estado_firma).toUpperCase();
      if(estado !== 'CANCELADA'){
        throw new Error('El servidor no confirmó la cancelación de la firma.');
      }

      activa.cancelada = true;
      firmasEnCurso.delete(clave);
      ocultarBotonCancelar();

      window.dispatchEvent(new CustomEvent('aurosanax:firma-electronica-cancelada', {
        detail:{
          tipo_documento:solicitud.tipo_documento,
          id_atencion:solicitud.id_atencion,
          id_receta:solicitud.id_receta,
          id_solicitud:texto(respuesta.id_solicitud),
          estado_firma:'CANCELADA'
        }
      }));

      pintarEstadoFirmaInline('Firma cancelada. Puede iniciar una nueva firma.', 'ok');
      setEstadoBotonesFirma('normal');
      mensajeProfesional('Firma cancelada. La receta se conserva sin cambios. Puede iniciar una nueva firma.', 'ok');
      return respuesta;
    }catch(error){
      console.error(MODULO, error);
      mensajeProfesional(error && error.message ? error.message : String(error || ''), 'error');
      throw error;
    }
  }

  function validarSolicitud(data){
    const d = Object.assign({}, data || {});
    d.tipo_documento = texto(d.tipo_documento).toUpperCase();
    d.id_atencion = texto(d.id_atencion);
    d.id_receta = texto(d.id_receta || d.id_documento_clinico);
    d.html_documento = texto(d.html_documento);

    if(d.tipo_documento !== 'RECETA'){
      throw new Error('Esta integración de firma está habilitada únicamente para Recetas.');
    }
    if(!d.id_atencion) throw new Error('No existe una atención clínica activa para firmar.');
    if(!d.id_receta) throw new Error('Guarde la receta antes de firmarla electrónicamente.');
    if(!d.html_documento) throw new Error('No fue posible preparar el documento oficial de la receta.');
    return d;
  }

  async function sha256Texto(valor){
    const datos = new TextEncoder().encode(String(valor || ''));
    const hash = await crypto.subtle.digest('SHA-256', datos);
    return Array.from(new Uint8Array(hash))
      .map(function(b){ return b.toString(16).padStart(2, '0'); })
      .join('');
  }

  async function claveFirma(solicitud){
    const huella = await sha256Texto(solicitud.html_documento);
    return solicitud.id_atencion + '|' + solicitud.id_receta + '|' + huella;
  }

  async function esperarFirma(idSolicitud, solicitud){
    /* Sin vencimiento artificial: la espera termina solo por FIRMADO, ERROR
       o por un estado terminal informado explícitamente por el backend. */
    while(true){
      const estado = await post('obtenerEstadoFirmaElectronica', {
        id_solicitud:idSolicitud,
        id_atencion:solicitud.id_atencion,
        id_receta:solicitud.id_receta
      });

      const valor = texto(estado.estado_firma).toUpperCase();

      if(valor === 'FIRMADO') return estado;
      if(valor === 'ERROR'){
        throw new Error(texto(estado.error) || 'El motor local informó un error al firmar el documento.');
      }
      if(valor === 'EXPIRADA'){
        throw new Error(texto(estado.error) || 'La solicitud de firma expiró. Vuelva a intentarlo.');
      }
      if(valor === 'CANCELADA') return estado;
      if(valor !== 'PENDIENTE' && valor !== 'TOMADA'){
        throw new Error('El servidor devolvió un estado de firma no reconocido.');
      }

      await esperar(INTERVALO_CONSULTA_MS);
    }
  }

  async function ejecutarFirma(solicitud, clave){
    const estadoMotor = await post('obtenerEstadoFirmaElectronica', {});
    if(estadoMotor.disponible !== true){
      throw new Error(
        estadoMotor.agente_online === false
          ? 'El motor de firma de Windows no está conectado. Inícielo y vuelva a intentar.'
          : 'La firma electrónica no está disponible en este momento.'
      );
    }

    const creada = await post('firmarDocumento', solicitud);
    const estadoInicial = texto(creada.estado_firma).toUpperCase();

    let resultado;
    if(estadoInicial === 'FIRMADO'){
      resultado = creada;
    }else{
      if(estadoInicial !== 'PENDIENTE' || !texto(creada.id_solicitud)){
        throw new Error('El servidor no creó correctamente la solicitud de firma.');
      }
      const activa = firmasEnCurso.get(clave);
      if(activa){
        activa.id_solicitud = texto(creada.id_solicitud);
        activa.solicitud = solicitud;
      }
      mostrarBotonCancelar(solicitud, clave);
      setEstadoBotonesFirma('proceso');
      pintarEstadoFirmaInline('Solicitud enviada. Abriendo Adobe…', 'info');
      resultado = await esperarFirma(texto(creada.id_solicitud), solicitud);
    }

    if(texto(resultado.estado_firma).toUpperCase() === 'CANCELADA'){
      ocultarBotonCancelar();
      return resultado;
    }

    if(texto(resultado.estado_firma).toUpperCase() !== 'FIRMADO'){
      throw new Error('El servidor no confirmó un estado de firma válido.');
    }

    if(!obtenerBase64Firmado(resultado)){
      throw new Error('La firma fue procesada, pero el servidor no devolvió el PDF firmado.');
    }

    /* Se conserva el PDF firmado en memoria para acciones explícitas posteriores.
       NO se abre y NO se descarga aquí. */
    ultimoResultadoFirmado = resultado;
    firmasConfirmadas.set(clave, resultado);
    ocultarBotonCancelar();

    window.dispatchEvent(new CustomEvent('aurosanax:firma-electronica-completada', {
      detail:{
        tipo_documento:solicitud.tipo_documento,
        id_atencion:solicitud.id_atencion,
        id_receta:solicitud.id_receta,
        id_solicitud:texto(resultado.id_solicitud),
        estado_firma:'FIRMADO',
        nombre_archivo:texto(resultado.nombre_archivo || solicitud.nombre_archivo),
        sha256_pdf_firmado:texto(resultado.sha256_pdf_firmado),
        firmado_en:texto(resultado.firmado_en),
        pdf_disponible:true
      }
    }));

    mensajeProfesional(
      'Documento firmado electrónicamente. El PDF firmado está listo para ver o descargar.',
      'ok'
    );

    return resultado;
  }

  async function firmarDocumento(data){
    let clave = '';
    try{
      const solicitud = validarSolicitud(data);
      clave = await claveFirma(solicitud);

      /* Si el mismo documento ya fue confirmado en esta sesión, no se vuelve
         a firmar ni se genera otro POST. */
      if(firmasConfirmadas.has(clave)){
        const existente = firmasConfirmadas.get(clave);
        ultimoResultadoFirmado = existente;
        mensajeProfesional(
          'Esta misma versión de la receta ya fue firmada. No se generó una firma duplicada.',
          'warn'
        );
        return existente;
      }

      /* Si hay una firma en curso, todos los clics posteriores reutilizan la
         misma promesa. Así se evita doble POST incluso con doble clic. */
      if(firmasEnCurso.has(clave)){
        const activa = firmasEnCurso.get(clave);
        if(activa && texto(activa.id_solicitud)){
          await post('firmarDocumento', {
            operacion_frontend:'REABRIR',
            id_solicitud:texto(activa.id_solicitud),
            id_atencion:solicitud.id_atencion,
            id_receta:solicitud.id_receta
          });
          mensajeProfesional('Se solicitó reabrir el mismo PDF pendiente en Acrobat.', 'warn');
        }else{
          mensajeProfesional('La solicitud todavía se está creando. Intente nuevamente en unos segundos.', 'warn');
        }
        return activa && activa.promesa ? activa.promesa : activa;
      }

      const activa = {promesa:null, id_solicitud:'', solicitud:solicitud, cancelada:false};
      const operacion = ejecutarFirma(solicitud, clave);
      activa.promesa = operacion;
      firmasEnCurso.set(clave, activa);

      try{
        return await operacion;
      }finally{
        firmasEnCurso.delete(clave);
      }
    }catch(error){
      if(clave) firmasEnCurso.delete(clave);
      ocultarBotonCancelar();
      setEstadoBotonesFirma('normal');
      console.error(MODULO, error);
      const amable = mensajeErrorAmigable(error);
      pintarEstadoFirmaInline(amable, 'error');
      mensajeProfesional(amable, 'error');
      throw error;
    }
  }

  async function obtenerEstado(data){
    return post('obtenerEstadoFirmaElectronica', data || {});
  }

  function obtenerUltimoFirmado(){
    return ultimoResultadoFirmado;
  }

  window.auroFirmaElectronica = Object.freeze({
    version:VERSION,
    firmarDocumento:firmarDocumento,
    cancelarFirmaDocumento:cancelarFirmaDocumento,
    obtenerEstado:obtenerEstado,
    abrirPdfFirmado:abrirPdfFirmado,
    descargarPdfFirmado:descargarPdfFirmado,
    obtenerUltimoFirmado:obtenerUltimoFirmado
  });
})();


/* ============================================================
   AUROSANAX V2.5 - OVERRIDE FINAL ANTIRREGRESIVO
   PLAN + RECETAS / CANCELAR + POLLING 1s
   ------------------------------------------------------------
   - Baseline V2.4 completo permanece intacto arriba.
   - NO modifica Plan, Recetas, Index ni backend.
   - Refleja el mismo botón Cancelar firma junto al botón de firma
     ya existente en Recetas y Plan.
   - CANCELAR activo solo con solicitud pendiente.
   - Tras CANCELADA o FIRMADO queda visible pero INACTIVO.
   - Polling frontend: 2500 ms -> 1000 ms.
   - No elimina preflight, no duplica POST, no cambia contratos.
============================================================ */
/* ============================================================
   AUROSANAX ERP - FIRMA ELECTRÓNICA
   Archivo destino: firma_electronica.js
   Versión: 2.1
   Alcance inicial: RECETA
   ------------------------------------------------------------
   CONTRATO ANTIRREGRESIVO:
   - Mantiene window.auroFirmaElectronica.firmarDocumento(data).
   - No contiene certificado .p12, clave privada ni contraseña.
   - No declara una firma válida sin confirmación positiva del backend.
   - Falla cerrado ante configuración incompleta, sesión inválida o error.
   - Conserva aislamiento por id_atencion + id_receta.
   - Evita doble POST/doble firma de la misma receta y mismo contenido.
   - NO descarga ni abre automáticamente el PDF al terminar la firma.
   - Conserva funciones explícitas para VER o DESCARGAR el PDF firmado.
============================================================ */
(function(){
  'use strict';

  const MODULO = 'AUROSANAX FIRMA ELECTRÓNICA';
  const VERSION = '2.7-ux-inmediata-lock-friendly';
  const INTERVALO_CONSULTA_MS = 1000;

  /* Una sola operación activa por receta+contenido.
     V2.3: conserva también id_solicitud para REABRIR sin duplicar. */
  const firmasEnCurso = new Map();

  /* Resultado confirmado en esta sesión del navegador.
     La clave incluye la huella del HTML: si la receta cambia, puede firmarse
     nuevamente; si no cambia, no se genera una firma duplicada. */
  const firmasConfirmadas = new Map();
  let ultimoResultadoFirmado = null;
  let claveActivaVisible = '';
  let solicitudActivaVisible = null;

  function texto(valor){
    return String(valor === null || valor === undefined ? '' : valor).trim();
  }

  function apiUrl(){
    try{
      if(typeof API_URL !== 'undefined' && API_URL) return texto(API_URL);
    }catch(e){}
    if(window.API_URL) return texto(window.API_URL);
    const input = document.getElementById('appsScriptUrl');
    return input ? texto(input.value) : '';
  }

  function tokenSesion(){
    try{
      return texto(sessionStorage.getItem('aurosanax_seguridad_token'));
    }catch(e){
      return '';
    }
  }

  function mensajeProfesional(mensaje, tipo){
    const txt = texto(mensaje) || 'No fue posible completar la operación de firma electrónica.';
    const clase = tipo === 'ok' ? 'success' : (tipo === 'warn' ? 'warning' : 'danger');

    try{
      if(typeof window.mostrarToast === 'function'){
        window.mostrarToast(txt, clase);
        return;
      }
    }catch(e){}

    alert(txt);
  }

  async function post(accion, data){
    if(!window.iasynFirmaLocalV3) throw new Error('Falta el módulo de vinculación local de IASYN.');
    data=await window.iasynFirmaLocalV3.preparar(accion,data);
    const url = apiUrl();
    if(!url) throw new Error('No se encontró la conexión segura con el servidor del ERP.');

    const payload = Object.assign({}, data || {}, {
      token: tokenSesion()
    });

    const res = await fetch(url, {
      method:'POST',
      headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({accion:accion, data:payload}),
      cache:'no-store'
    });

    if(!res.ok) throw new Error('El servidor de firma respondió HTTP ' + res.status + '.');

    const json = await res.json();
    if(!json || json.success !== true){
      throw new Error(texto(json && json.message) || 'El servidor no confirmó la firma electrónica.');
    }
    return json;
  }

  function esperar(ms){
    return new Promise(function(resolve){ setTimeout(resolve, ms); });
  }

  function base64ABlob(base64, mime){
    const limpio = texto(base64).replace(/^data:[^;]+;base64,/, '');
    const bin = atob(limpio);
    const bytes = new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], {type:mime || 'application/pdf'});
  }

  function obtenerBase64Firmado(resultado){
    return texto(resultado && (resultado.pdf_firmado_base64 || resultado.archivo_base64));
  }

  /* Acción EXPLÍCITA: ver. Nunca se llama automáticamente al firmar. */
  function abrirPdfFirmado(resultado, nombrePreferido){
    const r = resultado || ultimoResultadoFirmado;
    const base64 = obtenerBase64Firmado(r);
    if(!base64) return false;

    const blob = base64ABlob(base64, 'application/pdf');
    const url = URL.createObjectURL(blob);
    const ventana = window.open(url, '_blank', 'noopener');
    if(!ventana){
      URL.revokeObjectURL(url);
      return false;
    }
    setTimeout(function(){ URL.revokeObjectURL(url); }, 5 * 60 * 1000);
    return true;
  }

  /* Acción EXPLÍCITA: descargar. Nunca se llama automáticamente al firmar. */
  function descargarPdfFirmado(resultado, nombrePreferido){
    const r = resultado || ultimoResultadoFirmado;
    const base64 = obtenerBase64Firmado(r);
    if(!base64) return false;

    const blob = base64ABlob(base64, 'application/pdf');
    const url = URL.createObjectURL(blob);
    const nombre = texto((r && r.nombre_archivo) || nombrePreferido || 'documento_firmado.pdf');

    const a = document.createElement('a');
    a.href = url;
    a.download = nombre.toLowerCase().endsWith('.pdf') ? nombre : nombre + '.pdf';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function(){ URL.revokeObjectURL(url); }, 60000);
    return true;
  }


  function normalizarTextoUI(valor){
    return String(valor || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g,'')
      .replace(/\s+/g,' ')
      .trim();
  }

  function botonesFirmaVisibles(){
    const encontrados = [];
    const agregar = function(el){
      if(!el || encontrados.includes(el)) return;
      encontrados.push(el);
    };

    agregar(document.getElementById('btnFirmaElectronicaReceta'));

    document.querySelectorAll(
      '[data-auro-receta-action="firma-electronica"]'
    ).forEach(agregar);

    /*
      PLAN:
      No depende de un ID nuevo ni modifica plan.js/index.
      Solo reconoce el botón de firma que YA exista dentro del módulo Plan.
      Se filtra por texto/title para no tocar otros botones.
    */
    document.querySelectorAll(
      '#hc_plan button, #plan button, [data-auro-modulo="plan"] button'
    ).forEach(function(btn){
      const etiqueta = normalizarTextoUI(
        (btn.textContent || '') + ' ' +
        (btn.getAttribute('title') || '') + ' ' +
        (btn.getAttribute('aria-label') || '')
      );

      if(
        etiqueta.includes('firmar') &&
        (
          etiqueta.includes('receta') ||
          etiqueta.includes('electron')
        )
      ){
        agregar(btn);
      }
    });

    return encontrados;
  }

  function contextoBotonFirma(btn){
    if(!btn) return 'general';
    if(
      btn.closest &&
      btn.closest('#hc_plan, #plan, [data-auro-modulo="plan"]')
    ){
      return 'plan';
    }
    if(
      btn.id === 'btnFirmaElectronicaReceta' ||
      btn.closest?.('#recetas')
    ){
      return 'receta';
    }
    return 'general';
  }

  function asegurarBotonCancelarJuntoA(firmar){
    if(!firmar || !firmar.parentNode) return null;

    const contexto = contextoBotonFirma(firmar);
    const selector = '.auro-cancelar-firma-electronica[data-auro-contexto="' + contexto + '"]';
    let btn = firmar.parentNode.querySelector(selector);

    if(!btn){
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'auro-cancelar-firma-electronica';
      btn.setAttribute('data-auro-contexto', contexto);
      btn.textContent = 'Cancelar firma';
      btn.title = 'Cancelar la solicitud de firma pendiente sin borrar la receta';
      btn.style.marginLeft = '8px';
      btn.style.cursor = 'pointer';

      if(contexto === 'receta' && !document.getElementById('btnCancelarFirmaElectronicaReceta')){
        btn.id = 'btnCancelarFirmaElectronicaReceta';
      }else if(contexto === 'plan' && !document.getElementById('btnCancelarFirmaElectronicaPlan')){
        btn.id = 'btnCancelarFirmaElectronicaPlan';
      }

      firmar.insertAdjacentElement('afterend', btn);
    }

    btn.onclick = async function(){
      if(btn.disabled) return;

      try{
        if(!solicitudActivaVisible) return;

        const confirmar = window.confirm(
          '¿Cancelar esta solicitud de firma?\n\nLa receta NO se elimina. Solo se cancela la firma pendiente.'
        );
        if(!confirmar) return;

        setEstadoBotonesCancelar(false, true);
        await cancelarFirmaDocumento(solicitudActivaVisible);
      }catch(_e){
        if(solicitudActivaVisible){
          setEstadoBotonesCancelar(true, false);
        }
      }
    };

    return btn;
  }

  function setEstadoBotonesCancelar(activos, procesando){
    botonesFirmaVisibles().forEach(function(firmar){
      const btn = asegurarBotonCancelarJuntoA(firmar);
      if(!btn) return;

      btn.style.display = '';
      btn.disabled = !activos;
      btn.setAttribute(
        'aria-disabled',
        activos ? 'false' : 'true'
      );

      if(procesando){
        btn.setAttribute('aria-busy','true');
        btn.textContent = 'Cancelando…';
        btn.title = 'Cancelando la solicitud de firma pendiente';
        btn.style.cursor = 'wait';
      }else{
        btn.removeAttribute('aria-busy');
        btn.textContent = 'Cancelar firma';
        btn.title = activos
          ? 'Cancelar la solicitud de firma pendiente sin borrar la receta'
          : 'No existe una solicitud de firma pendiente';
        btn.style.cursor = activos ? 'pointer' : 'not-allowed';
      }
    });
  }

  function ocultarBotonCancelar(){
    /*
      V2.5:
      No se elimina ni se oculta después de cancelar/firmar.
      Queda INACTIVO, que es el comportamiento solicitado.
    */
    setEstadoBotonesCancelar(false, false);
    claveActivaVisible = '';
    solicitudActivaVisible = null;
  }

  function mostrarBotonCancelar(solicitud, clave){
    claveActivaVisible = clave || '';
    solicitudActivaVisible = solicitud || null;

    /*
      El mismo estado se refleja donde exista el botón de firma:
      Recetas y/o Plan. No crea una segunda solicitud.
    */
    setEstadoBotonesCancelar(true, false);
  }

  async function cancelarFirmaDocumento(data){
    let clave = '';
    try{
      const solicitud = validarSolicitud(data);
      clave = await claveFirma(solicitud);
      const activa = firmasEnCurso.get(clave);

      if(!activa || !texto(activa.id_solicitud)){
        ocultarBotonCancelar();
        mensajeProfesional('No existe una solicitud de firma pendiente para cancelar.', 'warn');
        return {success:true, estado_firma:'SIN_PENDIENTE'};
      }

      const respuesta = await post('firmarDocumento', {
        operacion_frontend:'CANCELAR',
        id_solicitud:texto(activa.id_solicitud),
        id_atencion:solicitud.id_atencion,
        id_receta:solicitud.id_receta
      });

      const estado = texto(respuesta.estado_firma).toUpperCase();
      if(estado !== 'CANCELADA'){
        throw new Error('El servidor no confirmó la cancelación de la firma.');
      }

      activa.cancelada = true;
      firmasEnCurso.delete(clave);
      ocultarBotonCancelar();

      window.dispatchEvent(new CustomEvent('aurosanax:firma-electronica-cancelada', {
        detail:{
          tipo_documento:solicitud.tipo_documento,
          id_atencion:solicitud.id_atencion,
          id_receta:solicitud.id_receta,
          id_solicitud:texto(respuesta.id_solicitud),
          estado_firma:'CANCELADA'
        }
      }));

      mensajeProfesional('Solicitud de firma cancelada. La receta se conserva sin cambios.', 'warn');
      return respuesta;
    }catch(error){
      if(solicitudActivaVisible){
        setEstadoBotonesCancelar(true, false);
      }
      console.error(MODULO, error);
      mensajeProfesional(error && error.message ? error.message : String(error || ''), 'error');
      throw error;
    }
  }

  function validarSolicitud(data){
    const d = Object.assign({}, data || {});
    d.tipo_documento = texto(d.tipo_documento).toUpperCase();
    d.id_atencion = texto(d.id_atencion);
    d.id_receta = texto(d.id_receta || d.id_documento_clinico);
    d.html_documento = texto(d.html_documento);

    if(d.tipo_documento !== 'RECETA'){
      throw new Error('Esta integración de firma está habilitada únicamente para Recetas.');
    }
    if(!d.id_atencion) throw new Error('No existe una atención clínica activa para firmar.');
    if(!d.id_receta) throw new Error('Guarde la receta antes de firmarla electrónicamente.');
    if(!d.html_documento) throw new Error('No fue posible preparar el documento oficial de la receta.');
    return d;
  }

  async function sha256Texto(valor){
    const datos = new TextEncoder().encode(String(valor || ''));
    const hash = await crypto.subtle.digest('SHA-256', datos);
    return Array.from(new Uint8Array(hash))
      .map(function(b){ return b.toString(16).padStart(2, '0'); })
      .join('');
  }

  async function claveFirma(solicitud){
    const huella = await sha256Texto(solicitud.html_documento);
    return solicitud.id_atencion + '|' + solicitud.id_receta + '|' + huella;
  }

  async function esperarFirma(idSolicitud, solicitud){
    /* Sin vencimiento artificial: la espera termina solo por FIRMADO, ERROR
       o por un estado terminal informado explícitamente por el backend. */
    while(true){
      const estado = await post('obtenerEstadoFirmaElectronica', {
        id_solicitud:idSolicitud,
        id_atencion:solicitud.id_atencion,
        id_receta:solicitud.id_receta
      });

      const valor = texto(estado.estado_firma).toUpperCase();

      if(valor === 'FIRMADO') return estado;
      if(valor === 'ERROR'){
        throw new Error(texto(estado.error) || 'El motor local informó un error al firmar el documento.');
      }
      if(valor === 'EXPIRADA'){
        throw new Error(texto(estado.error) || 'La solicitud de firma expiró. Vuelva a intentarlo.');
      }
      if(valor === 'CANCELADA') return estado;
      if(valor !== 'PENDIENTE' && valor !== 'TOMADA'){
        throw new Error('El servidor devolvió un estado de firma no reconocido.');
      }

      await esperar(INTERVALO_CONSULTA_MS);
    }
  }

  async function ejecutarFirma(solicitud, clave){
    // V2.6: se elimina el preflight redundante.
    // El backend valida disponibilidad/heartbeat del motor al crear la solicitud.
    const creada = await post('firmarDocumento', solicitud);
    const estadoInicial = texto(creada.estado_firma).toUpperCase();

    let resultado;
    if(estadoInicial === 'FIRMADO'){
      resultado = creada;
    }else{
      if(estadoInicial !== 'PENDIENTE' || !texto(creada.id_solicitud)){
        throw new Error('El servidor no creó correctamente la solicitud de firma.');
      }
      const activa = firmasEnCurso.get(clave);
      if(activa){
        activa.id_solicitud = texto(creada.id_solicitud);
        activa.solicitud = solicitud;
      }
      mostrarBotonCancelar(solicitud, clave);
      resultado = await esperarFirma(texto(creada.id_solicitud), solicitud);
    }

    if(texto(resultado.estado_firma).toUpperCase() === 'CANCELADA'){
      ocultarBotonCancelar();
      return resultado;
    }

    if(texto(resultado.estado_firma).toUpperCase() !== 'FIRMADO'){
      throw new Error('El servidor no confirmó un estado de firma válido.');
    }

    if(!obtenerBase64Firmado(resultado)){
      throw new Error('La firma fue procesada, pero el servidor no devolvió el PDF firmado.');
    }

    /* Se conserva el PDF firmado en memoria para acciones explícitas posteriores.
       NO se abre y NO se descarga aquí. */
    ultimoResultadoFirmado = resultado;
    firmasConfirmadas.set(clave, resultado);
    ocultarBotonCancelar();

    window.dispatchEvent(new CustomEvent('aurosanax:firma-electronica-completada', {
      detail:{
        tipo_documento:solicitud.tipo_documento,
        id_atencion:solicitud.id_atencion,
        id_receta:solicitud.id_receta,
        id_solicitud:texto(resultado.id_solicitud),
        estado_firma:'FIRMADO',
        nombre_archivo:texto(resultado.nombre_archivo || solicitud.nombre_archivo),
        sha256_pdf_firmado:texto(resultado.sha256_pdf_firmado),
        firmado_en:texto(resultado.firmado_en),
        pdf_disponible:true
      }
    }));

    mensajeProfesional(
      'Documento firmado electrónicamente. El PDF firmado está listo para ver o descargar.',
      'ok'
    );

    return resultado;
  }


  function prepararControlesCancelar(){
    try{
      setEstadoBotonesCancelar(false, false);
    }catch(_e){}
  }

  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', prepararControlesCancelar, {once:true});
  }else{
    prepararControlesCancelar();
  }

  async function firmarDocumento(data){
    let clave = '';
    try{
      const solicitud = validarSolicitud(data);
      clave = await claveFirma(solicitud);

      /* Si el mismo documento ya fue confirmado en esta sesión, no se vuelve
         a firmar ni se genera otro POST. */
      if(firmasConfirmadas.has(clave)){
        const existente = firmasConfirmadas.get(clave);
        ultimoResultadoFirmado = existente;
        mensajeProfesional(
          'Esta misma versión de la receta ya fue firmada. No se generó una firma duplicada.',
          'warn'
        );
        return existente;
      }

      /* Si hay una firma en curso, todos los clics posteriores reutilizan la
         misma promesa. Así se evita doble POST incluso con doble clic. */
      if(firmasEnCurso.has(clave)){
        const activa = firmasEnCurso.get(clave);
        if(activa && texto(activa.id_solicitud)){
          await post('firmarDocumento', {
            operacion_frontend:'REABRIR',
            id_solicitud:texto(activa.id_solicitud),
            id_atencion:solicitud.id_atencion,
            id_receta:solicitud.id_receta
          });
          mensajeProfesional('Se solicitó reabrir el mismo PDF pendiente en Acrobat.', 'warn');
        }else{
          mensajeProfesional('La solicitud todavía se está creando. Intente nuevamente en unos segundos.', 'warn');
        }
        return activa && activa.promesa ? activa.promesa : activa;
      }

      const activa = {promesa:null, id_solicitud:'', solicitud:solicitud, cancelada:false};
      const operacion = ejecutarFirma(solicitud, clave);
      activa.promesa = operacion;
      firmasEnCurso.set(clave, activa);

      try{
        return await operacion;
      }finally{
        firmasEnCurso.delete(clave);
      }
    }catch(error){
      if(clave) firmasEnCurso.delete(clave);
      ocultarBotonCancelar();
      console.error(MODULO, error);
      mensajeProfesional(error && error.message ? error.message : String(error || ''), 'error');
      throw error;
    }
  }

  async function obtenerEstado(data){
    return post('obtenerEstadoFirmaElectronica', data || {});
  }

  function obtenerUltimoFirmado(){
    return ultimoResultadoFirmado;
  }

  window.auroFirmaElectronica = Object.freeze({
    version:VERSION,
    firmarDocumento:firmarDocumento,
    cancelarFirmaDocumento:cancelarFirmaDocumento,
    obtenerEstado:obtenerEstado,
    abrirPdfFirmado:abrirPdfFirmado,
    descargarPdfFirmado:descargarPdfFirmado,
    obtenerUltimoFirmado:obtenerUltimoFirmado
  });
})();

/* ============================================================
   AUROSANAX V2.8 - PUENTE PERSISTENTE DE DOCUMENTOS FIRMADOS
   Adhesión append-only / antirregresiva.
   ------------------------------------------------------------
   - Conserva íntegra la API efectiva V2.7 anterior.
   - NO modifica el flujo Firmar / Reabrir / Cancelar.
   - documentos_firmados pasa a ser la fuente persistente para
     consultar firmas históricas entre sesiones y dispositivos.
   - Consulta por IDs clínicos; no usa localStorage como verdad.
   - Apertura persistente compatible con bloqueo de popups móvil:
     abre la pestaña en el gesto del usuario antes de esperar red.
============================================================ */
(function(){
  'use strict';

  const anterior = window.auroFirmaElectronica;
  if(!anterior || typeof anterior.firmarDocumento !== 'function'){
    console.error('AUROSANAX FIRMA ELECTRÓNICA V2.8: no se encontró la API V2.7 previa.');
    return;
  }

  const VERSION = '2.8-persistente-multidispositivo';

  function texto(valor){
    return String(valor === null || valor === undefined ? '' : valor).trim();
  }

  function apiUrl(){
    try{
      if(typeof API_URL !== 'undefined' && API_URL) return texto(API_URL);
    }catch(_e){}
    if(window.API_URL) return texto(window.API_URL);
    const input = document.getElementById('appsScriptUrl');
    return input ? texto(input.value) : '';
  }

  function tokenSesion(){
    try{
      return texto(sessionStorage.getItem('aurosanax_seguridad_token'));
    }catch(_e){
      return '';
    }
  }

  async function postPersistente(accion, data){
    const url = apiUrl();
    if(!url) throw new Error('No se encontró la conexión segura con el servidor del ERP.');

    const payload = Object.assign({}, data || {}, {
      token:tokenSesion()
    });

    const res = await fetch(url, {
      method:'POST',
      headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({accion:accion, data:payload}),
      cache:'no-store'
    });

    if(!res.ok){
      throw new Error('El servidor respondió HTTP ' + res.status + '.');
    }

    const json = await res.json();
    if(!json || json.success !== true){
      throw new Error(
        texto(json && json.message) ||
        'No fue posible consultar el documento firmado.'
      );
    }
    return json;
  }

  function normalizarFiltro(data){
    const d = Object.assign({}, data || {});
    d.tipo_documento = texto(d.tipo_documento || 'RECETA').toUpperCase();
    d.id_firma_documento = texto(d.id_firma_documento);
    d.id_paciente = texto(d.id_paciente);
    d.id_atencion = texto(d.id_atencion);
    d.id_receta = texto(d.id_receta || d.id_documento_clinico);

    if(
      !d.id_firma_documento &&
      !d.id_paciente &&
      !d.id_atencion &&
      !d.id_receta
    ){
      throw new Error('La consulta de firma requiere un identificador clínico.');
    }
    return d;
  }

  async function consultarDocumentosFirmados(data){
    const d = normalizarFiltro(data);
    const r = await postPersistente('consultarDocumentosFirmados', d);
    const documentos = Array.isArray(r.documentos) ? r.documentos : [];
    return Object.assign({}, r, {
      documentos:documentos,
      total:Number(r.total || documentos.length || 0),
      documento:r.documento || (documentos.length ? documentos[0] : null)
    });
  }

  async function obtenerDocumentoFirmado(data){
    const r = await consultarDocumentosFirmados(data);
    return r.documento || null;
  }

  async function obtenerDocumentoFirmadoPorReceta(idAtencion, idReceta){
    const atencion = texto(idAtencion);
    const receta = texto(idReceta);
    if(!atencion || !receta){
      throw new Error('Se requiere id_atencion + id_receta para consultar la receta firmada.');
    }
    return obtenerDocumentoFirmado({
      tipo_documento:'RECETA',
      id_atencion:atencion,
      id_receta:receta
    });
  }

  async function obtenerPdfFirmadoPersistente(data){
    const d = normalizarFiltro(data);
    if(!d.id_firma_documento && (!d.id_atencion || !d.id_receta)){
      throw new Error(
        'Para obtener el PDF firmado se requiere id_firma_documento o id_atencion + id_receta.'
      );
    }
    return postPersistente('obtenerPdfFirmadoPersistente', d);
  }

  function base64ABlob(base64, mime){
    const limpio = texto(base64).replace(/^data:[^;]+;base64,/, '');
    const bin = atob(limpio);
    const bytes = new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], {type:mime || 'application/pdf'});
  }

  function base64Pdf(resultado){
    return texto(resultado && (
      resultado.pdf_firmado_base64 ||
      resultado.archivo_base64
    ));
  }

  async function abrirPdfFirmadoPersistente(data){
    /*
      La ventana se crea ANTES del await. Esto conserva el gesto directo
      del usuario y reduce bloqueos en Safari/iPhone y navegadores móviles.
    */
    const ventana = window.open('', '_blank');
    if(!ventana){
      throw new Error(
        'El navegador bloqueó la nueva pestaña. Habilite ventanas emergentes para ver el PDF firmado.'
      );
    }

    try{
      ventana.document.title = 'Abriendo su documento firmado…';
      /* IASYN 2.18.0: pantalla de espera clara; a los 30 s avisa que Google tarda. */
      ventana.document.body.innerHTML =
        '<div style="font-family:Inter,Segoe UI,Arial,sans-serif;max-width:420px;margin:18vh auto;padding:28px;text-align:center;border-radius:20px;box-shadow:0 12px 40px rgba(15,23,42,.12)">' +
        '<div style="width:44px;height:44px;margin:0 auto 14px;border:4px solid #f1d4e5;border-top-color:#8b1e5a;border-radius:50%;animation:g 1s linear infinite"></div>' +
        '<div style="font-weight:700;font-size:18px;color:#111827">Abriendo su documento firmado…</div>' +
        '<div id="iasynEspera" style="margin-top:8px;color:#6b7280;font-size:14px">Lo traemos de Google Drive. Tarda unos segundos.</div>' +
        '<style>@keyframes g{to{transform:rotate(360deg)}}</style></div>';
      const avisoLento = setTimeout(function(){
        try{
          const e = ventana.document.getElementById('iasynEspera');
          if(e) e.textContent = 'Google está tardando más de lo normal. Siga esperando, o cierre esta pestaña e intente de nuevo en un momento.';
        }catch(_e){}
      }, 30000);

      const r = await obtenerPdfFirmadoPersistente(data).finally(function(){ clearTimeout(avisoLento); });
      const b64 = base64Pdf(r);
      if(!b64) throw new Error('El servidor no devolvió el PDF firmado.');

      const blob = base64ABlob(b64, 'application/pdf');
      const url = URL.createObjectURL(blob);
      ventana.location.replace(url);
      setTimeout(function(){ URL.revokeObjectURL(url); }, 5 * 60 * 1000);
      return r;
    }catch(error){
      try{ ventana.close(); }catch(_e){}
      throw error;
    }
  }

  async function descargarPdfFirmadoPersistente(data, nombrePreferido){
    const r = await obtenerPdfFirmadoPersistente(data);
    const b64 = base64Pdf(r);
    if(!b64) throw new Error('El servidor no devolvió el PDF firmado.');

    const blob = base64ABlob(b64, 'application/pdf');
    const url = URL.createObjectURL(blob);
    const nombre = texto(
      r.nombre_archivo || nombrePreferido || 'documento_firmado.pdf'
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre.toLowerCase().endsWith('.pdf') ? nombre : nombre + '.pdf';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function(){ URL.revokeObjectURL(url); }, 60000);
    return r;
  }

  const api = Object.assign({}, anterior, {
    version:VERSION,
    consultarDocumentosFirmados:consultarDocumentosFirmados,
    obtenerDocumentoFirmado:obtenerDocumentoFirmado,
    obtenerDocumentoFirmadoPorReceta:obtenerDocumentoFirmadoPorReceta,
    obtenerPdfFirmadoPersistente:obtenerPdfFirmadoPersistente,
    abrirPdfFirmadoPersistente:abrirPdfFirmadoPersistente,
    descargarPdfFirmadoPersistente:descargarPdfFirmadoPersistente
  });

  window.auroFirmaElectronica = Object.freeze(api);

  window.dispatchEvent(new CustomEvent('aurosanax:firma-electronica-persistente-lista', {
    detail:{version:VERSION}
  }));
})();

/* ============================================================
   AUROSANAX FIRMA ELECTRÓNICA 3.0
   ESTADOS VISUALES + IDENTIDAD EXACTA DE VERSIÓN FIRMADA
   ------------------------------------------------------------
   CORRECCIÓN ANTIRREGRESIVA SOBRE V2.8:
   - Conserva íntegro todo el baseline V2.1 -> V2.8 anterior.
   - Sustituye únicamente la adhesión V2.9 final.
   - Mantiene Firmar / Reabrir / Cancelar / PDF persistente.
   - Mantiene polling efectivo existente de 1000 ms.
   - NO añade polling, esperas ni consultas periódicas nuevas.
   - Corrige la huella documental usando EXACTAMENTE la misma
     normalización de entrada que usa el motor frontend efectivo:
     String(...).trim() antes de SHA-256.
   - Confirma en memoria la versión que acaba de devolver FIRMADO,
     evitando que una consulta inmediata la reclasifique como nueva.
   - En recarga/otro dispositivo, documentos_firmados sigue siendo
     la fuente persistente de verdad.
============================================================ */
(function auroFirmaEstadosUniversalesV30(){
  'use strict';

  const anterior = window.auroFirmaElectronica;
  if(!anterior || typeof anterior.firmarDocumento !== 'function') return;

  const VERSION = '3.0-estado-version-firmada';
  const versionesFirmadasSesion = new Map();

  function texto(v){
    return String(v === null || v === undefined ? '' : v).trim();
  }

  function emitir(estado, detalle){
    try{
      window.dispatchEvent(new CustomEvent('aurosanax:firma-electronica-estado', {
        detail:Object.assign({estado:estado}, detalle || {})
      }));
    }catch(_e){}
  }

  function botonesFirma(){
    const arr = [];
    const add = function(el){
      if(el && !arr.includes(el)) arr.push(el);
    };
    add(document.getElementById('btnFirmaElectronicaReceta'));
    add(document.getElementById('btnFirmaElectronicaPlanReceta'));
    document.querySelectorAll('[data-auro-receta-action="firma-electronica"]').forEach(add);
    return arr;
  }

  function pintar(modo){
    botonesFirma().forEach(function(btn){
      if(!btn) return;

      if(!btn.dataset.auroV30HtmlReposo){
        btn.dataset.auroV30HtmlReposo = btn.innerHTML || '';
        btn.dataset.auroV30TitleReposo = btn.getAttribute('title') || '';
      }

      if(modo === 'PREPARANDO'){
        btn.disabled = true;
        btn.setAttribute('aria-busy','true');
        btn.setAttribute('data-auro-firma-operativa','PREPARANDO');
        btn.style.cursor = 'wait';
        btn.innerHTML = '<i class="bi bi-hourglass-split"></i> Preparando firma…';
        btn.title = 'Preparando la solicitud de firma. Espere un momento.';
      }else if(modo === 'PROCESO'){
        btn.disabled = true;
        btn.setAttribute('aria-busy','true');
        btn.setAttribute('data-auro-firma-operativa','PROCESO');
        btn.style.cursor = 'wait';
        btn.innerHTML = '<i class="bi bi-arrow-repeat"></i> Firma en proceso…';
        btn.title = 'La solicitud de firma está en proceso.';
      }else{
        btn.disabled = false;
        btn.removeAttribute('aria-busy');
        btn.removeAttribute('data-auro-firma-operativa');
        btn.style.cursor = 'pointer';
        /*
          Recetas/Plan siguen siendo propietarios del estado documental
          de reposo. Este módulo solo publica el estado operativo/documental.
        */
      }
    });
  }

  async function sha256TextoNormalizado(valor){
    /*
      IMPORTANTE:
      validarSolicitud() del flujo efectivo V2.7 normaliza html_documento
      mediante texto(), es decir String(...).trim(), ANTES del POST.
      La identidad documental debe calcularse sobre esa misma cadena.
    */
    const normalizado = texto(valor);
    const datos = new TextEncoder().encode(normalizado);
    const hash = await crypto.subtle.digest('SHA-256', datos);
    return Array.from(new Uint8Array(hash))
      .map(function(b){ return b.toString(16).padStart(2, '0'); })
      .join('');
  }

  async function identidadVersion(data){
    const d = Object.assign({}, data || {});
    const idAtencion = texto(d.id_atencion);
    const idReceta = texto(d.id_receta || d.id_documento_clinico);
    const html = texto(d.html_documento);

    if(!idAtencion || !idReceta || !html) return null;

    const huella = await sha256TextoNormalizado(html);
    return {
      id_atencion:idAtencion,
      id_receta:idReceta,
      huella:huella,
      clave:idAtencion + '|' + idReceta + '|' + huella
    };
  }

  async function obtenerEstadoVersionDocumento(data){
    const identidad = await identidadVersion(data);

    if(!identidad){
      return {success:false, estado:'NO_DISPONIBLE', total_firmas:0};
    }

    /*
      Confirmación inmediata:
      si ESTA MISMA versión acaba de obtener FIRMADO en esta sesión,
      no se contradice con una consulta persistente que todavía esté
      propagándose. No genera red, espera ni polling adicional.
    */
    if(versionesFirmadasSesion.has(identidad.clave)){
      const confirmado = versionesFirmadasSesion.get(identidad.clave);
      return {
        success:true,
        estado:'FIRMADA',
        total_firmas:Number(confirmado.total_firmas || 1),
        documento:confirmado.documento || null,
        confirmacion:'SESION'
      };
    }

    if(typeof anterior.consultarDocumentosFirmados !== 'function'){
      return {success:false, estado:'NO_DISPONIBLE', total_firmas:0};
    }

    const r = await anterior.consultarDocumentosFirmados({
      tipo_documento:'RECETA',
      id_atencion:identidad.id_atencion,
      id_receta:identidad.id_receta
    });

    const docs = Array.isArray(r && r.documentos) ? r.documentos : [];
    const firmada = docs.find(function(doc){
      return texto(doc && doc.sha256_origen).toLowerCase() === identidad.huella;
    }) || null;

    if(firmada){
      versionesFirmadasSesion.set(identidad.clave, {
        documento:firmada,
        total_firmas:docs.length
      });
    }

    return {
      success:true,
      estado:firmada ? 'FIRMADA' : (docs.length ? 'NUEVA_VERSION' : 'SIN_FIRMA'),
      total_firmas:docs.length,
      documento:firmada,
      confirmacion:firmada ? 'PERSISTENTE' : ''
    };
  }

  async function firmarDocumento(data){
    const detalle = {
      tipo_documento:texto(data && data.tipo_documento).toUpperCase(),
      id_atencion:texto(data && data.id_atencion),
      id_receta:texto(data && (data.id_receta || data.id_documento_clinico))
    };

    pintar('PREPARANDO');
    emitir('PREPARANDO', detalle);

    requestAnimationFrame(function(){
      pintar('PROCESO');
      emitir('PROCESO', detalle);
    });

    try{
      const resultado = await anterior.firmarDocumento(data);
      const estado = texto(resultado && resultado.estado_firma).toUpperCase();

      if(estado === 'FIRMADO'){
        /*
          Registrar primero la identidad EXACTA de los datos que entraron al
          flujo de firma. Esto es O(1), local y no añade latencia de red.
        */
        const identidad = await identidadVersion(data);
        if(identidad){
          versionesFirmadasSesion.set(identidad.clave, {
            documento:null,
            total_firmas:1
          });
        }

        emitir('FIRMADO', Object.assign({}, detalle, {
          id_solicitud:texto(resultado && resultado.id_solicitud),
          sha256_origen:identidad ? identidad.huella : ''
        }));
      }else if(estado === 'CANCELADA'){
        emitir('CANCELADA', detalle);
      }else{
        emitir('NORMAL', detalle);
      }

      return resultado;
    }catch(error){
      emitir('ERROR', Object.assign({}, detalle, {
        message:texto(error && error.message)
      }));
      throw error;
    }finally{
      pintar('NORMAL');
      emitir('NORMAL', detalle);
    }
  }

  window.auroFirmaElectronica = Object.freeze(Object.assign({}, anterior, {
    version:VERSION,
    firmarDocumento:firmarDocumento,
    obtenerEstadoVersionDocumento:obtenerEstadoVersionDocumento
  }));
})();
/* ============================================================
   AUROSANAX FIRMA ELECTRÓNICA 3.1
   PUENTE ANTIRREGRESIVO PARA CERTIFICADO - ETAPA 2
   ------------------------------------------------------------
   - Adhesión append-only sobre el baseline estable V3.0.
   - RECETA delega íntegramente al motor estable anterior.
   - CERTIFICADO usa identidad propia:
       tipo_documento = CERTIFICADO
       id_documento_origen = id_certificado
       id_atencion = atención exacta
       id_receta = vacío
   - No modifica backend, Drive, Sheets, Index ni certificado.js.
   - No convierte id_certificado en id_receta.
   - No declara FIRMADO sin confirmación positiva del backend.
============================================================ */
(function auroFirmaCertificadoEtapa2V31(){
  'use strict';

  const anterior = window.auroFirmaElectronica;
  if(!anterior || typeof anterior.firmarDocumento !== 'function'){
    console.error('AUROSANAX FIRMA 3.1: no se encontró el motor estable anterior.');
    return;
  }

  const VERSION = '3.1-certificado-etapa2-antirregresivo';
  const INTERVALO_CONSULTA_MS = 1000;
  const certificadosEnCurso = new Map();
  const certificadosConfirmados = new Map();
  let ultimoCertificadoFirmado = null;

  function texto(v){
    return String(v === null || v === undefined ? '' : v).trim();
  }

  function apiUrl(){
    try{
      if(typeof API_URL !== 'undefined' && API_URL) return texto(API_URL);
    }catch(_e){}
    if(window.API_URL) return texto(window.API_URL);
    const input = document.getElementById('appsScriptUrl');
    return input ? texto(input.value) : '';
  }

  function tokenSesion(){
    try{
      return texto(sessionStorage.getItem('aurosanax_seguridad_token'));
    }catch(_e){
      return '';
    }
  }

  async function post(accion, data){
    if(!window.iasynFirmaLocalV3) throw new Error('Falta el módulo de vinculación local de IASYN.');
    data=await window.iasynFirmaLocalV3.preparar(accion,data);
    const url = apiUrl();
    if(!url) throw new Error('No se encontró la conexión segura con el servidor del ERP.');

    const payload = Object.assign({}, data || {}, {token:tokenSesion()});
    const res = await fetch(url, {
      method:'POST',
      headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({accion:accion, data:payload}),
      cache:'no-store'
    });

    if(!res.ok) throw new Error('El servidor de firma respondió HTTP ' + res.status + '.');
    const json = await res.json();
    if(!json || json.success !== true){
      throw new Error(texto(json && json.message) || 'El servidor no confirmó la operación de firma electrónica.');
    }
    return json;
  }

  function validarCertificado(data){
    const d = Object.assign({}, data || {});
    d.tipo_documento = 'CERTIFICADO';
    d.id_atencion = texto(d.id_atencion);
    d.id_certificado = texto(d.id_certificado || d.id_documento_origen || d.id_documento_clinico);
    d.id_documento_origen = d.id_certificado;
    d.id_receta = '';
    d.html_documento = texto(d.html_documento);

    if(!d.id_atencion) throw new Error('No existe una atención clínica válida para firmar el certificado.');
    if(!d.id_certificado) throw new Error('Guarde el certificado antes de firmarlo electrónicamente.');
    if(!d.html_documento) throw new Error('No fue posible preparar el documento oficial del certificado.');
    return d;
  }

  async function sha256Texto(valor){
    const datos = new TextEncoder().encode(texto(valor));
    const hash = await crypto.subtle.digest('SHA-256', datos);
    return Array.from(new Uint8Array(hash))
      .map(function(b){ return b.toString(16).padStart(2, '0'); })
      .join('');
  }

  async function identidadCertificado(solicitud){
    const huella = await sha256Texto(solicitud.html_documento);
    return {
      huella:huella,
      clave:'CERTIFICADO|' + solicitud.id_atencion + '|' + solicitud.id_documento_origen + '|' + huella
    };
  }

  function esperar(ms){
    return new Promise(function(resolve){ setTimeout(resolve, ms); });
  }

  async function esperarFirmaCertificado(idSolicitud, solicitud){
    while(true){
      const estado = await post('obtenerEstadoFirmaElectronica', {
        id_solicitud:idSolicitud,
        tipo_documento:'CERTIFICADO',
        id_documento_origen:solicitud.id_documento_origen,
        id_certificado:solicitud.id_certificado,
        id_atencion:solicitud.id_atencion,
        id_receta:''
      });

      const valor = texto(estado.estado_firma).toUpperCase();
      if(valor === 'FIRMADO') return estado;
      if(valor === 'CANCELADA') return estado;
      if(valor === 'ERROR') throw new Error(texto(estado.error) || 'El motor local informó un error al firmar el certificado.');
      if(valor === 'EXPIRADA') throw new Error(texto(estado.error) || 'La solicitud de firma expiró. Vuelva a intentarlo.');
      if(valor !== 'PENDIENTE' && valor !== 'TOMADA'){
        throw new Error('El servidor devolvió un estado de firma no reconocido.');
      }
      await esperar(INTERVALO_CONSULTA_MS);
    }
  }

  async function firmarCertificado(data){
    const solicitud = validarCertificado(data);
    const identidad = await identidadCertificado(solicitud);

    if(certificadosConfirmados.has(identidad.clave)){
      ultimoCertificadoFirmado = certificadosConfirmados.get(identidad.clave);
      return ultimoCertificadoFirmado;
    }

    if(certificadosEnCurso.has(identidad.clave)){
      return certificadosEnCurso.get(identidad.clave);
    }

    const operacion = (async function(){
      const creada = await post('firmarDocumento', solicitud);
      const inicial = texto(creada.estado_firma).toUpperCase();
      let resultado = creada;

      if(inicial !== 'FIRMADO'){
        if(inicial !== 'PENDIENTE' || !texto(creada.id_solicitud)){
          throw new Error('El servidor no creó correctamente la solicitud de firma del certificado.');
        }
        resultado = await esperarFirmaCertificado(texto(creada.id_solicitud), solicitud);
      }

      const final = texto(resultado.estado_firma).toUpperCase();
      if(final === 'CANCELADA') return resultado;
      if(final !== 'FIRMADO') throw new Error('El servidor no confirmó un estado de firma válido para el certificado.');

      ultimoCertificadoFirmado = resultado;
      certificadosConfirmados.set(identidad.clave, resultado);

      try{
        window.dispatchEvent(new CustomEvent('aurosanax:firma-electronica-completada', {
          detail:{
            tipo_documento:'CERTIFICADO',
            id_atencion:solicitud.id_atencion,
            id_documento_origen:solicitud.id_documento_origen,
            id_certificado:solicitud.id_certificado,
            id_receta:'',
            id_solicitud:texto(resultado.id_solicitud),
            estado_firma:'FIRMADO',
            nombre_archivo:texto(resultado.nombre_archivo || solicitud.nombre_archivo),
            sha256_origen:identidad.huella,
            sha256_pdf_firmado:texto(resultado.sha256_pdf_firmado),
            firmado_en:texto(resultado.firmado_en),
            pdf_disponible:true
          }
        }));
      }catch(_e){}

      return resultado;
    })();

    certificadosEnCurso.set(identidad.clave, operacion);
    try{
      return await operacion;
    }finally{
      certificadosEnCurso.delete(identidad.clave);
    }
  }

  async function firmarDocumento(data){
    const tipo = texto(data && data.tipo_documento).toUpperCase();

    /* Blindaje principal: RECETA conserva exactamente el flujo V3.0/V2.8. */
    if(tipo === 'RECETA' || !tipo){
      return anterior.firmarDocumento(data);
    }

    if(tipo === 'CERTIFICADO'){
      return firmarCertificado(data);
    }

    throw new Error('Tipo de documento no habilitado para firma electrónica: ' + tipo + '.');
  }

  function obtenerUltimoCertificadoFirmado(){
    return ultimoCertificadoFirmado;
  }

  window.auroFirmaElectronica = Object.freeze(Object.assign({}, anterior, {
    version:VERSION,
    firmarDocumento:firmarDocumento,
    firmarCertificado:firmarCertificado,
    obtenerUltimoCertificadoFirmado:obtenerUltimoCertificadoFirmado
  }));

  try{
    window.dispatchEvent(new CustomEvent('aurosanax:firma-electronica-certificado-lista', {
      detail:{version:VERSION}
    }));
  }catch(_e){}
})();
/* ============================================================
   AUROSANAX FIRMA ELECTRÓNICA 3.2
   CERTIFICADO — CANCELACIÓN POR SOLICITUD EXACTA
   ------------------------------------------------------------
   ADHESIÓN APPEND-ONLY ANTIRREGRESIVA.
   - Conserva íntegro el baseline anterior.
   - RECETA delega sin cambios al motor estable anterior.
   - CERTIFICADO conserva id_solicitud mientras la firma está activa.
   - Expone cancelarFirmaCertificado(data).
   - No modifica PDF, Drive, persistencia ni representación documental.
============================================================ */
(function auroFirmaCertificadoCancelacionV32(){
  'use strict';

  const anterior = window.auroFirmaElectronica;
  if(!anterior || typeof anterior.firmarDocumento !== 'function'){
    console.error('AUROSANAX FIRMA 3.2: no se encontró el motor anterior.');
    return;
  }

  const VERSION = '3.2-certificado-cancelacion-antirregresiva';
  const INTERVALO_CONSULTA_MS = 1000;
  const certificadosEnCurso = new Map();
  const certificadosConfirmados = new Map();
  let ultimoCertificadoFirmado = null;

  function texto(v){
    return String(v === null || v === undefined ? '' : v).trim();
  }

  function apiUrl(){
    try{
      if(typeof API_URL !== 'undefined' && API_URL) return texto(API_URL);
    }catch(_e){}
    if(window.API_URL) return texto(window.API_URL);
    const input = document.getElementById('appsScriptUrl');
    return input ? texto(input.value) : '';
  }

  function tokenSesion(){
    try{
      return texto(sessionStorage.getItem('aurosanax_seguridad_token'));
    }catch(_e){
      return '';
    }
  }

  async function post(accion, data){
    if(!window.iasynFirmaLocalV3) throw new Error('Falta el módulo de vinculación local de IASYN.');
    data=await window.iasynFirmaLocalV3.preparar(accion,data);
    const url = apiUrl();
    if(!url) throw new Error('No se encontró la conexión segura con el servidor del ERP.');

    const payload = Object.assign({}, data || {}, {token:tokenSesion()});
    const res = await fetch(url, {
      method:'POST',
      headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({accion:accion, data:payload}),
      cache:'no-store'
    });

    if(!res.ok) throw new Error('El servidor de firma respondió HTTP ' + res.status + '.');
    const json = await res.json();
    if(!json || json.success !== true){
      throw new Error(texto(json && json.message) || 'El servidor no confirmó la operación de firma electrónica.');
    }
    return json;
  }

  function validarCertificado(data){
    const d = Object.assign({}, data || {});
    d.tipo_documento = 'CERTIFICADO';
    d.id_atencion = texto(d.id_atencion);
    d.id_certificado = texto(d.id_certificado || d.id_documento_origen || d.id_documento_clinico);
    d.id_documento_origen = d.id_certificado;
    d.id_receta = '';
    d.html_documento = texto(d.html_documento);

    if(!d.id_atencion) throw new Error('No existe una atención clínica válida para firmar el certificado.');
    if(!d.id_certificado) throw new Error('Guarde el certificado antes de firmarlo electrónicamente.');
    if(!d.html_documento) throw new Error('No fue posible preparar el documento oficial del certificado.');
    return d;
  }

  async function sha256Texto(valor){
    const datos = new TextEncoder().encode(texto(valor));
    const hash = await crypto.subtle.digest('SHA-256', datos);
    return Array.from(new Uint8Array(hash))
      .map(function(b){ return b.toString(16).padStart(2, '0'); })
      .join('');
  }

  async function identidadCertificado(solicitud){
    const huella = await sha256Texto(solicitud.html_documento);
    return {
      huella:huella,
      clave:'CERTIFICADO|' + solicitud.id_atencion + '|' + solicitud.id_documento_origen + '|' + huella
    };
  }

  function esperar(ms){
    return new Promise(function(resolve){ setTimeout(resolve, ms); });
  }

  async function esperarFirmaCertificado(idSolicitud, solicitud){
    while(true){
      const estado = await post('obtenerEstadoFirmaElectronica', {
        id_solicitud:idSolicitud,
        tipo_documento:'CERTIFICADO',
        id_documento_origen:solicitud.id_documento_origen,
        id_certificado:solicitud.id_certificado,
        id_atencion:solicitud.id_atencion,
        id_receta:''
      });

      const valor = texto(estado.estado_firma).toUpperCase();
      if(valor === 'FIRMADO') return estado;
      if(valor === 'CANCELADA') return estado;
      if(valor === 'ERROR') throw new Error(texto(estado.error) || 'El motor local informó un error al firmar el certificado.');
      if(valor === 'EXPIRADA') throw new Error(texto(estado.error) || 'La solicitud de firma expiró. Vuelva a intentarlo.');
      if(valor !== 'PENDIENTE' && valor !== 'TOMADA'){
        throw new Error('El servidor devolvió un estado de firma no reconocido.');
      }
      await esperar(INTERVALO_CONSULTA_MS);
    }
  }

  async function firmarCertificado(data){
    const solicitud = validarCertificado(data);
    const identidad = await identidadCertificado(solicitud);

    if(certificadosConfirmados.has(identidad.clave)){
      ultimoCertificadoFirmado = certificadosConfirmados.get(identidad.clave);
      return ultimoCertificadoFirmado;
    }

    if(certificadosEnCurso.has(identidad.clave)){
      const activa = certificadosEnCurso.get(identidad.clave);
      return activa && activa.promesa ? activa.promesa : activa;
    }

    const activa = {
      promesa:null,
      id_solicitud:'',
      solicitud:solicitud,
      cancelada:false
    };

    const operacion = (async function(){
      const creada = await post('firmarDocumento', solicitud);
      const inicial = texto(creada.estado_firma).toUpperCase();
      let resultado = creada;

      if(inicial !== 'FIRMADO'){
        if(inicial !== 'PENDIENTE' || !texto(creada.id_solicitud)){
          throw new Error('El servidor no creó correctamente la solicitud de firma del certificado.');
        }
        activa.id_solicitud = texto(creada.id_solicitud);
        resultado = await esperarFirmaCertificado(activa.id_solicitud, solicitud);
      }

      const final = texto(resultado.estado_firma).toUpperCase();
      if(final === 'CANCELADA'){
        activa.cancelada = true;
        return resultado;
      }
      if(final !== 'FIRMADO') throw new Error('El servidor no confirmó un estado de firma válido para el certificado.');

      ultimoCertificadoFirmado = resultado;
      certificadosConfirmados.set(identidad.clave, resultado);

      try{
        window.dispatchEvent(new CustomEvent('aurosanax:firma-electronica-completada', {
          detail:{
            tipo_documento:'CERTIFICADO',
            id_atencion:solicitud.id_atencion,
            id_documento_origen:solicitud.id_documento_origen,
            id_certificado:solicitud.id_certificado,
            id_receta:'',
            id_solicitud:texto(resultado.id_solicitud),
            estado_firma:'FIRMADO',
            nombre_archivo:texto(resultado.nombre_archivo || solicitud.nombre_archivo),
            sha256_origen:identidad.huella,
            sha256_pdf_firmado:texto(resultado.sha256_pdf_firmado),
            firmado_en:texto(resultado.firmado_en),
            pdf_disponible:true
          }
        }));
      }catch(_e){}

      return resultado;
    })();

    activa.promesa = operacion;
    certificadosEnCurso.set(identidad.clave, activa);

    try{
      return await operacion;
    }finally{
      certificadosEnCurso.delete(identidad.clave);
    }
  }

  async function cancelarFirmaCertificado(data){
    const solicitud = validarCertificado(data);
    const identidad = await identidadCertificado(solicitud);
    const activa = certificadosEnCurso.get(identidad.clave);

    if(!activa || !texto(activa.id_solicitud)){
      return {
        success:true,
        estado_firma:'SIN_PENDIENTE',
        tipo_documento:'CERTIFICADO',
        id_certificado:solicitud.id_certificado,
        id_documento_origen:solicitud.id_documento_origen,
        id_atencion:solicitud.id_atencion,
        id_receta:''
      };
    }

    const respuesta = await post('firmarDocumento', {
      operacion_frontend:'CANCELAR',
      tipo_documento:'CERTIFICADO',
      id_solicitud:texto(activa.id_solicitud),
      id_documento_origen:solicitud.id_documento_origen,
      id_certificado:solicitud.id_certificado,
      id_atencion:solicitud.id_atencion,
      id_receta:''
    });

    const estado = texto(respuesta.estado_firma).toUpperCase();
    if(estado !== 'CANCELADA'){
      throw new Error('El servidor no confirmó la cancelación de la firma del certificado.');
    }

    activa.cancelada = true;

    try{
      window.dispatchEvent(new CustomEvent('aurosanax:firma-electronica-cancelada', {
        detail:{
          tipo_documento:'CERTIFICADO',
          id_atencion:solicitud.id_atencion,
          id_documento_origen:solicitud.id_documento_origen,
          id_certificado:solicitud.id_certificado,
          id_receta:'',
          id_solicitud:texto(respuesta.id_solicitud || activa.id_solicitud),
          estado_firma:'CANCELADA'
        }
      }));
    }catch(_e){}

    return respuesta;
  }

  async function firmarDocumento(data){
    const tipo = texto(data && data.tipo_documento).toUpperCase();

    if(tipo === 'CERTIFICADO'){
      return firmarCertificado(data);
    }

    /* Todo documento ajeno a CERTIFICADO conserva exactamente el motor anterior. */
    return anterior.firmarDocumento(data);
  }

  function obtenerUltimoCertificadoFirmado(){
    return ultimoCertificadoFirmado;
  }

  window.auroFirmaElectronica = Object.freeze(Object.assign({}, anterior, {
    version:VERSION,
    firmarDocumento:firmarDocumento,
    firmarCertificado:firmarCertificado,
    cancelarFirmaCertificado:cancelarFirmaCertificado,
    obtenerUltimoCertificadoFirmado:obtenerUltimoCertificadoFirmado
  }));
})();


/* ============================================================
   AUROSANAX FIRMA ELECTRÓNICA 3.3
   PUENTE PERSISTENTE ANTIRREGRESIVO - VER CERTIFICADO FIRMADO
   ------------------------------------------------------------
   - Adhesión append-only sobre el archivo estable actual.
   - NO modifica Firmar ni Cancelar CERTIFICADO.
   - NO modifica el flujo persistente de RECETA.
   - CERTIFICADO se localiza por:
       tipo_documento = CERTIFICADO
       id_documento_origen / id_certificado
       id_atencion exacta
   - Una vez localizado, reutiliza el lector persistente V2.8 por
     id_firma_documento; no crea un segundo contrato con Drive/backend.
============================================================ */
(function auroFirmaVerCertificadoPersistenteV33(){
  'use strict';

  const anterior = window.auroFirmaElectronica;
  if(
    !anterior ||
    typeof anterior.consultarDocumentosFirmados !== 'function' ||
    typeof anterior.obtenerPdfFirmadoPersistente !== 'function'
  ){
    console.error('AUROSANAX FIRMA 3.3: no se encontró el puente persistente estable anterior.');
    return;
  }

  const VERSION = '3.3-ver-certificado-firmado-persistente';

  function texto(v){
    return String(v === null || v === undefined ? '' : v).trim();
  }

  function esCertificado(data){
    return texto(data && data.tipo_documento).toUpperCase() === 'CERTIFICADO';
  }

  function identidadCertificado(data){
    const d = Object.assign({}, data || {});
    const idCertificado = texto(d.id_certificado || d.id_documento_origen || d.id_documento_clinico);
    const idAtencion = texto(d.id_atencion);
    if(!idCertificado) throw new Error('No se encontró el identificador del certificado firmado.');
    if(!idAtencion) throw new Error('No se encontró la atención del certificado firmado.');
    return {id_certificado:idCertificado, id_atencion:idAtencion};
  }

  async function localizarCertificadoFirmado(data){
    const id = identidadCertificado(data);
    const r = await anterior.consultarDocumentosFirmados({
      tipo_documento:'CERTIFICADO',
      id_documento_origen:id.id_certificado,
      id_certificado:id.id_certificado,
      id_atencion:id.id_atencion,
      id_receta:''
    });

    const docs = Array.isArray(r && r.documentos) ? r.documentos : [];
    const doc = docs.find(function(x){
      const tipo = texto(x && x.tipo_documento).toUpperCase();
      const origen = texto(x && (x.id_documento_origen || x.id_certificado || x.id_documento_clinico));
      const atencion = texto(x && x.id_atencion);
      const estado = texto(x && (x.estado_firma || x.estado)).toUpperCase();
      return tipo === 'CERTIFICADO' &&
             origen === id.id_certificado &&
             atencion === id.id_atencion &&
             (!estado || estado === 'FIRMADO');
    }) || null;

    if(!doc) throw new Error('No se encontró el certificado firmado persistido para esta atención.');
    if(!texto(doc.id_firma_documento)){
      throw new Error('El registro del certificado firmado no contiene id_firma_documento.');
    }
    return doc;
  }

  async function obtenerPdfFirmadoPersistente(data){
    if(!esCertificado(data)){
      return anterior.obtenerPdfFirmadoPersistente(data);
    }
    const doc = await localizarCertificadoFirmado(data);
    return anterior.obtenerPdfFirmadoPersistente({
      id_firma_documento:texto(doc.id_firma_documento),
      tipo_documento:'CERTIFICADO'
    });
  }

  function base64ABlob(base64, mime){
    const limpio = texto(base64).replace(/^data:[^;]+;base64,/, '');
    const bin = atob(limpio);
    const bytes = new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], {type:mime || 'application/pdf'});
  }

  function base64Pdf(resultado){
    return texto(resultado && (resultado.pdf_firmado_base64 || resultado.archivo_base64));
  }

  async function abrirPdfFirmadoPersistente(data){
    if(!esCertificado(data)){
      return anterior.abrirPdfFirmadoPersistente(data);
    }

    /* Abrir dentro del gesto del usuario para conservar compatibilidad con popups. */
    const ventana = window.open('', '_blank');
    if(!ventana){
      throw new Error('El navegador bloqueó la nueva pestaña. Habilite ventanas emergentes para ver el PDF firmado.');
    }

    try{
      ventana.document.title = 'Cargando certificado firmado…';
      ventana.document.body.innerHTML =
        '<p style="font-family:Arial,sans-serif;padding:20px">Cargando certificado firmado…</p>';

      const r = await obtenerPdfFirmadoPersistente(data);
      const b64 = base64Pdf(r);
      if(!b64) throw new Error('El servidor no devolvió el PDF firmado del certificado.');

      const blob = base64ABlob(b64, 'application/pdf');
      const url = URL.createObjectURL(blob);
      ventana.location.replace(url);
      setTimeout(function(){ URL.revokeObjectURL(url); }, 5 * 60 * 1000);
      return r;
    }catch(error){
      try{ ventana.close(); }catch(_e){}
      throw error;
    }
  }

  async function descargarPdfFirmadoPersistente(data, nombrePreferido){
    if(!esCertificado(data)){
      return anterior.descargarPdfFirmadoPersistente(data, nombrePreferido);
    }

    const r = await obtenerPdfFirmadoPersistente(data);
    const b64 = base64Pdf(r);
    if(!b64) throw new Error('El servidor no devolvió el PDF firmado del certificado.');

    const blob = base64ABlob(b64, 'application/pdf');
    const url = URL.createObjectURL(blob);
    const nombre = texto(r.nombre_archivo || nombrePreferido || 'certificado_firmado.pdf');
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre.toLowerCase().endsWith('.pdf') ? nombre : nombre + '.pdf';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function(){ URL.revokeObjectURL(url); }, 60000);
    return r;
  }

  window.auroFirmaElectronica = Object.freeze(Object.assign({}, anterior, {
    version:VERSION,
    obtenerPdfFirmadoPersistente:obtenerPdfFirmadoPersistente,
    abrirPdfFirmadoPersistente:abrirPdfFirmadoPersistente,
    descargarPdfFirmadoPersistente:descargarPdfFirmadoPersistente
  }));
})();
/* ============================================================
   AUROSANAX FIRMA ELECTRÓNICA 3.4
   PUENTE QUIRÚRGICO — CANCELAR FIRMA DE CERTIFICADO
   ------------------------------------------------------------
   ADHESIÓN APPEND-ONLY ANTIRREGRESIVA.
   - Conserva íntegro TODO el baseline V2.1 -> V3.3 anterior.
   - NO modifica RECETA, PLAN, PDF persistente, Drive ni backend.
   - Conserva el payload completo del CERTIFICADO mientras la
     operación está activa para que CANCELAR reutilice EXACTAMENTE
     la misma identidad documental, aunque certificado.js envíe
     al cancelar solamente IDs clínicos.
   - Mantiene cancelarFirmaCertificado(data) como contrato oficial.
   - Añade aliases de compatibilidad SOLO para CERTIFICADO:
       cancelarFirmaElectronica(data)
       cancelarFirma(data)
       cancelarDocumento(data)
     sin reemplazar contratos previos para otros documentos.
   - No declara CANCELADA sin confirmación positiva del backend.
============================================================ */
(function auroFirmaCancelarCertificadoV34(){
  'use strict';

  const anterior = window.auroFirmaElectronica;
  if(
    !anterior ||
    typeof anterior.firmarDocumento !== 'function' ||
    typeof anterior.cancelarFirmaCertificado !== 'function'
  ){
    console.error('AUROSANAX FIRMA 3.4: no se encontró el contrato estable de certificado V3.2/V3.3.');
    return;
  }

  const VERSION = '3.4-cancelar-certificado-puente-quirurgico';
  const certificadosActivos = new Map();

  function texto(v){
    return String(v === null || v === undefined ? '' : v).trim();
  }

  function esCertificado(data){
    const d = data || {};
    const tipo = texto(d.tipo_documento).toUpperCase();
    return tipo === 'CERTIFICADO' || !!texto(d.id_certificado || d.id_documento_origen);
  }

  function normalizarCertificado(data){
    const d = Object.assign({}, data || {});
    d.tipo_documento = 'CERTIFICADO';
    d.id_atencion = texto(d.id_atencion);
    d.id_certificado = texto(d.id_certificado || d.id_documento_origen || d.id_documento_clinico);
    d.id_documento_origen = d.id_certificado;
    d.id_receta = '';
    if(Object.prototype.hasOwnProperty.call(d, 'html_documento')){
      d.html_documento = texto(d.html_documento);
    }
    return d;
  }

  function claveCertificado(data){
    const d = normalizarCertificado(data);
    if(!d.id_atencion || !d.id_certificado) return '';
    return d.id_atencion + '|' + d.id_certificado;
  }

  function combinarConActivo(data){
    const recibido = normalizarCertificado(data);
    const clave = claveCertificado(recibido);
    const activo = clave ? certificadosActivos.get(clave) : null;

    /*
      El payload activo contiene html_documento y la identidad exacta usada
      al iniciar la firma. Los valores recibidos al cancelar tienen prioridad
      para IDs explícitos, pero nunca se pierde el HTML activo requerido por
      el contrato V3.2 para localizar la solicitud exacta.
    */
    return normalizarCertificado(Object.assign({}, activo || {}, recibido, {
      html_documento:texto(recibido.html_documento || (activo && activo.html_documento))
    }));
  }

  async function firmarDocumento(data){
    if(!esCertificado(data)){
      return anterior.firmarDocumento(data);
    }

    const solicitud = normalizarCertificado(data);
    const clave = claveCertificado(solicitud);

    if(clave){
      certificadosActivos.set(clave, Object.assign({}, solicitud));
    }

    try{
      return await anterior.firmarDocumento(solicitud);
    }finally{
      /*
        El motor V3.2 es la autoridad de estado y conserva internamente la
        solicitud durante PENDIENTE/TOMADA. Este mapa es solo un puente de
        parámetros para la llamada de cancelación y no sustituye al backend.
      */
      if(clave) certificadosActivos.delete(clave);
    }
  }

  async function cancelarFirmaCertificado(data){
    const solicitud = combinarConActivo(data);

    if(!solicitud.id_atencion){
      throw new Error('No existe una atención clínica válida para cancelar la firma del certificado.');
    }
    if(!solicitud.id_certificado){
      throw new Error('No se encontró el certificado cuya firma se desea cancelar.');
    }
    if(!solicitud.html_documento){
      throw new Error('No se pudo recuperar la solicitud activa del certificado. Vuelva a iniciar la firma y cancele desde la misma operación.');
    }

    const respuesta = await anterior.cancelarFirmaCertificado(solicitud);
    const estado = texto(respuesta && respuesta.estado_firma).toUpperCase();

    if(estado !== 'CANCELADA' && estado !== 'SIN_PENDIENTE'){
      throw new Error('El servidor no confirmó la cancelación de la firma del certificado.');
    }

    if(estado === 'CANCELADA'){
      const clave = claveCertificado(solicitud);
      if(clave) certificadosActivos.delete(clave);
    }

    return respuesta;
  }

  function delegarCancelacionPrevia(nombre, data){
    const fn = anterior && anterior[nombre];
    if(typeof fn === 'function') return fn.call(anterior, data);
    throw new Error('La cancelación solicitada no está disponible para este tipo de documento.');
  }

  async function cancelarFirmaElectronica(data){
    if(esCertificado(data)) return cancelarFirmaCertificado(data);
    return delegarCancelacionPrevia('cancelarFirmaElectronica', data);
  }

  async function cancelarFirma(data){
    if(esCertificado(data)) return cancelarFirmaCertificado(data);
    return delegarCancelacionPrevia('cancelarFirma', data);
  }

  async function cancelarDocumento(data){
    if(esCertificado(data)) return cancelarFirmaCertificado(data);
    return delegarCancelacionPrevia('cancelarDocumento', data);
  }

  window.auroFirmaElectronica = Object.freeze(Object.assign({}, anterior, {
    version:VERSION,
    firmarDocumento:firmarDocumento,
    cancelarFirmaCertificado:cancelarFirmaCertificado,
    cancelarFirmaElectronica:cancelarFirmaElectronica,
    cancelarFirma:cancelarFirma,
    cancelarDocumento:cancelarDocumento
  }));

  try{
    window.dispatchEvent(new CustomEvent('aurosanax:firma-electronica-certificado-cancelacion-lista', {
      detail:{version:VERSION}
    }));
  }catch(_e){}
})();

/* ============================================================
   IASYN 2 — FIRMA ELECTRÓNICA 4.0
   PUENTE ÚNICO RECETA → SCRIB → MOTOR WINDOWS
   ------------------------------------------------------------
   ACTIVACIÓN ARQUITECTÓNICA ANTIRREGRESIVA
   - Este bloque es la API EFECTIVA FINAL para RECETA.
   - Conserva todo el baseline histórico anterior para Certificado
     y compatibilidad persistente, pero RECETA ya no usa sus flujos
     antiguos de polling/UI.
   - Un solo propietario del transporte/polling: firma_electronica.js.
   - Recetas prepara el documento y refleja estado; no vuelve a
     crear ni a consultar una segunda solicitud por su cuenta.
   - Compatible con IASYN Firma V4.x, id_equipo y P12/PFX local.
   - Acepta token IASYN actual y fallback AUROSANAX histórico.
   - No contiene ni recibe contraseña del certificado.
============================================================ */
(function iasynFirmaElectronicaUnificadaV40(){
  'use strict';

  const anterior = window.auroFirmaElectronica || null;
  const VERSION = '4.0-IASYN2-RECETA-UNIFICADA';
  const INTERVALO_CONSULTA_MS = 1000;
  const operaciones = new Map();

  /* IASYN2 DIAGNÓSTICO DE LATENCIA (solo metadatos técnicos).
     No guardar ni emitir ID, paciente, token, nonce, contraseñas ni contenido PDF. */
  const tiemposFirma = [];
  function registrarTiempoFirma(etapa,inicio,resultado){
    const dato=Object.freeze({
      etapa:etapa,
      duracion_ms:Math.max(0,Date.now()-inicio),
      resultado:resultado
    });
    tiemposFirma.push(dato);
    if(tiemposFirma.length>20) tiemposFirma.shift();
    try{ console.info('[IASYN2 tiempos firma]',dato); }catch(_e){}
  }
  function diagnosticoRendimiento(){
    return tiemposFirma.map(d=>Object.assign({},d));
  }

  function texto(v){
    return String(v === null || v === undefined ? '' : v).trim();
  }

  function tipo(data){
    return texto(data && data.tipo_documento).toUpperCase();
  }

  function esReceta(data){
    const d=data||{};
    return tipo(d)==='RECETA' || (!!texto(d.id_receta) && !texto(d.id_certificado));
  }

  function apiUrl(){
    try{
      if(typeof API_URL !== 'undefined' && API_URL) return texto(API_URL);
    }catch(_e){}
    if(window.API_URL) return texto(window.API_URL);
    if(window.IASYN_CONFIG && window.IASYN_CONFIG.apiUrl) return texto(window.IASYN_CONFIG.apiUrl);
    const input=document.getElementById('appsScriptUrl');
    return input ? texto(input.value) : '';
  }

  function tokenSesion(){
    try{
      const s=window.IASYN_SEGURIDAD||window.AUROSANAX_SEGURIDAD;
      if(s){
        if(typeof s.obtenerToken==='function'){
          const t=texto(s.obtenerToken());
          if(t) return t;
        }
        if(typeof s.obtenerTokenSesion==='function'){
          const t=texto(s.obtenerTokenSesion());
          if(t) return t;
        }
      }
    }catch(_e){}
    try{
      return texto(
        sessionStorage.getItem('iasyn_seguridad_token') ||
        sessionStorage.getItem('aurosanax_seguridad_token') || ''
      );
    }catch(_e){ return ''; }
  }

  async function post(accion,data){
    if(!window.iasynFirmaLocalV3) throw new Error('Falta el módulo de vinculación local de IASYN.');
    const medirCreacion=accion==='firmarDocumento' && tipo(data)==='RECETA' &&
      !texto(data&&data.operacion_frontend);
    const inicioVinculo=Date.now();
    try{
      data=await window.iasynFirmaLocalV3.preparar(accion,data);
    }catch(error){
      if(medirCreacion) registrarTiempoFirma('VINCULO_LOCAL_TOTAL',inicioVinculo,'ERROR');
      throw error;
    }
    if(medirCreacion) registrarTiempoFirma('VINCULO_LOCAL_TOTAL',inicioVinculo,'OK');
    const url=apiUrl();
    if(!url) throw new Error('IASYN no encontró la conexión del ERP.');
    const token=tokenSesion();
    if(!token) throw new Error('No existe una sesión IASYN activa para firmar.');

    const inicioServidor=Date.now();
    let res;
    try{
      res=await fetch(url,{
        method:'POST',
        headers:{'Content-Type':'text/plain;charset=utf-8'},
        body:JSON.stringify({accion:accion,data:Object.assign({},data||{},{token:token})}),
        cache:'no-store'
      });
    }catch(error){
      if(medirCreacion) registrarTiempoFirma('CREAR_SOLICITUD_ERP',inicioServidor,'ERROR_RED');
      throw error;
    }
    if(!res.ok){
      if(medirCreacion) registrarTiempoFirma('CREAR_SOLICITUD_ERP',inicioServidor,'HTTP_ERROR');
      throw new Error('El servidor de firma respondió HTTP '+res.status+'.');
    }
    let json;
    try{json=await res.json();}catch(error){
      if(medirCreacion) registrarTiempoFirma('CREAR_SOLICITUD_ERP',inicioServidor,'RESPUESTA_INVALIDA');
      throw error;
    }
    if(!json || json.success===false){
      if(medirCreacion) registrarTiempoFirma('CREAR_SOLICITUD_ERP',inicioServidor,'RECHAZADA');
      throw new Error(texto(json && json.message) || 'IASYN no confirmó la operación de firma.');
    }
    if(medirCreacion) registrarTiempoFirma('CREAR_SOLICITUD_ERP',inicioServidor,'OK');
    return json;
  }

  function normalizarReceta(data){
    const d=Object.assign({},data||{});
    d.tipo_documento='RECETA';
    d.id_receta=texto(d.id_receta||d.id_documento_origen||d.id_documento_clinico);
    d.id_documento_origen=d.id_receta;
    d.id_atencion=texto(d.id_atencion);
    d.id_paciente=texto(d.id_paciente);
    d.id_historia=texto(d.id_historia);
    d.id_medico=texto(d.id_medico);
    d.nombre_medico=texto(d.nombre_medico);
    d.nombre_paciente=texto(d.nombre_paciente);
    d.numero_consulta=texto(d.numero_consulta);
    d.version_documento=texto(d.version_documento);
    d.nombre_archivo=texto(d.nombre_archivo);
    d.html_documento=texto(d.html_documento);
    d.firmas_requeridas=Number(d.firmas_requeridas||2);
    if(!d.id_receta) throw new Error('Guarde la receta antes de firmarla electrónicamente.');
    if(!d.id_atencion) throw new Error('No existe una atención clínica válida para firmar.');
    if(!d.html_documento) throw new Error('No fue posible preparar el documento oficial de la receta.');
    return d;
  }

  async function sha256Texto(valor){
    if(!window.crypto || !window.crypto.subtle) return '';
    const datos=new TextEncoder().encode(texto(valor));
    const hash=await crypto.subtle.digest('SHA-256',datos);
    return Array.from(new Uint8Array(hash)).map(b=>b.toString(16).padStart(2,'0')).join('');
  }

  async function claveReceta(d){
    const sha=await sha256Texto(d.html_documento);
    return d.id_atencion+'|'+d.id_receta+'|'+sha;
  }

  function detalleBase(solicitud,estado,idSolicitud,extra){
    return Object.assign({
      tipo_documento:'RECETA',
      id_documento_origen:solicitud.id_receta,
      id_receta:solicitud.id_receta,
      id_atencion:solicitud.id_atencion,
      id_solicitud:texto(idSolicitud),
      estado:estado,
      estado_firma:estado
    },extra||{});
  }

  function emitirEstado(estado,solicitud,idSolicitud,extra){
    const d=detalleBase(solicitud,estado,idSolicitud,extra);
    try{
      window.dispatchEvent(new CustomEvent('aurosanax:firma-electronica-estado',{detail:d}));
    }catch(_e){}
    return d;
  }

  function emitirTerminal(resultado,solicitud){
    const estado=texto(resultado && (resultado.estado_firma||resultado.estado)).toUpperCase();
    const idSolicitud=texto(resultado && resultado.id_solicitud);
    emitirEstado(estado||'NORMAL',solicitud,idSolicitud,{
      error:texto(resultado && resultado.error),
      id_firma_documento:texto(resultado && resultado.id_firma_documento)
    });

    if(estado==='FIRMADO'){
      try{
        window.dispatchEvent(new CustomEvent('aurosanax:firma-electronica-completada',{
          detail:detalleBase(solicitud,'FIRMADO',idSolicitud,{
            id_firma_documento:texto(resultado && resultado.id_firma_documento),
            sha256_pdf_firmado:texto(resultado && resultado.sha256_pdf_firmado),
            firmado_en:texto(resultado && resultado.firmado_en)
          })
        }));
      }catch(_e){}
    }else if(estado==='CANCELADA'){
      try{
        window.dispatchEvent(new CustomEvent('aurosanax:firma-electronica-cancelada',{
          detail:detalleBase(solicitud,'CANCELADA',idSolicitud,{})
        }));
      }catch(_e){}
    }
    return resultado;
  }

  function esperar(ms){ return new Promise(resolve=>setTimeout(resolve,ms)); }

  async function esperarSolicitudInterna(solicitud,idSolicitud,inicioCola){
    let ultimo='';
    let tomaRegistrada=false;
    while(true){
      let r;
      try{
        r=await post('obtenerEstadoFirmaElectronica',{
          id_solicitud:idSolicitud,
          id_atencion:solicitud.id_atencion,
          id_receta:solicitud.id_receta
        });
      }catch(error){
        emitirEstado('DEGRADADO',solicitud,idSolicitud,{error:texto(error&&error.message)});
        await esperar(1500);
        continue;
      }

      const estado=texto(r.estado_firma||r.estado).toUpperCase();
      if(estado==='TOMADA' && !tomaRegistrada && inicioCola){
        registrarTiempoFirma('COLA_HASTA_TOMADA',inicioCola,'OK');
        tomaRegistrada=true;
      }
      if(estado && estado!==ultimo){
        ultimo=estado;
        emitirEstado(estado,solicitud,idSolicitud,{error:texto(r.error)});
      }

      if(['FIRMADO','CANCELADA','ERROR','EXPIRADA'].includes(estado)){
        return emitirTerminal(r,solicitud);
      }
      if(estado && !['PENDIENTE','TOMADA'].includes(estado)){
        throw new Error('IASYN devolvió un estado de firma no reconocido: '+estado+'.');
      }
      await esperar(INTERVALO_CONSULTA_MS);
    }
  }

  async function esperarSolicitud(data){
    const d=normalizarReceta(data);
    const id=texto(data && data.id_solicitud);
    if(!id) throw new Error('No existe id_solicitud para continuar la firma.');
    return esperarSolicitudInterna(d,id);
  }

  async function firmarReceta(data){
    const solicitud=normalizarReceta(data);
    const clave=await claveReceta(solicitud);
    const activa=operaciones.get(clave);
    if(activa && activa.promesa){
      emitirEstado(activa.id_solicitud?'PENDIENTE':'PREPARANDO',solicitud,activa.id_solicitud,{
        reutilizada:true
      });
      return activa.promesa;
    }

    const op={id_solicitud:'',promesa:null,solicitud:solicitud};
    const promesa=(async function(){
      emitirEstado('PREPARANDO',solicitud,'',{});
      const creada=await post('firmarDocumento',solicitud);
      const estadoInicial=texto(creada.estado_firma||creada.estado).toUpperCase();

      if(estadoInicial==='FIRMADO') return emitirTerminal(creada,solicitud);
      if(estadoInicial==='CANCELADA') return emitirTerminal(creada,solicitud);
      if(!['PENDIENTE','TOMADA'].includes(estadoInicial)){
        throw new Error('IASYN no creó correctamente la solicitud de firma.');
      }
      if(estadoInicial==='TOMADA') registrarTiempoFirma('COLA_HASTA_TOMADA',Date.now(),'YA_TOMADA');

      const idSolicitud=texto(creada.id_solicitud);
      if(!idSolicitud) throw new Error('IASYN no devolvió id_solicitud.');
      op.id_solicitud=idSolicitud;
      emitirEstado(estadoInicial,solicitud,idSolicitud,{
        reutilizada:!!creada.reutilizada,
        id_equipo_destino:texto(creada.id_equipo_destino),
        agente_online:creada.agente_online
      });
      return esperarSolicitudInterna(solicitud,idSolicitud,estadoInicial==='PENDIENTE'?Date.now():0);
    })();

    op.promesa=promesa;
    operaciones.set(clave,op);
    try{
      return await promesa;
    }catch(error){
      emitirEstado('ERROR',solicitud,op.id_solicitud,{error:texto(error&&error.message)});
      throw error;
    }finally{
      if(operaciones.get(clave)===op) operaciones.delete(clave);
    }
  }

  async function firmarDocumento(data){
    if(!esReceta(data)){
      if(!anterior || typeof anterior.firmarDocumento!=='function'){
        throw new Error('El módulo de firma no está disponible para este documento.');
      }
      return anterior.firmarDocumento(data);
    }
    return firmarReceta(data);
  }

  async function cancelarFirmaDocumento(data){
    if(!esReceta(data)){
      if(anterior && typeof anterior.cancelarFirmaDocumento==='function') return anterior.cancelarFirmaDocumento(data);
      if(anterior && typeof anterior.cancelarFirmaElectronica==='function') return anterior.cancelarFirmaElectronica(data);
      throw new Error('La cancelación no está disponible para este documento.');
    }

    const d=Object.assign({},data||{});
    const idSolicitud=texto(d.id_solicitud);
    const idReceta=texto(d.id_receta||d.id_documento_origen);
    const idAtencion=texto(d.id_atencion);
    if(!idSolicitud) throw new Error('No existe una solicitud activa para cancelar.');

    const r=await post('firmarDocumento',{
      operacion_frontend:'CANCELAR',
      id_solicitud:idSolicitud,
      tipo_documento:'RECETA',
      id_documento_origen:idReceta,
      id_receta:idReceta,
      id_atencion:idAtencion
    });

    const estado=texto(r.estado_firma||r.estado).toUpperCase();
    if(estado!=='CANCELADA' && estado!=='FIRMADO'){
      throw new Error('IASYN no confirmó la cancelación de la solicitud.');
    }
    const s={tipo_documento:'RECETA',id_receta:idReceta,id_atencion:idAtencion,html_documento:'_cancelacion_'};
    return emitirTerminal(r,s);
  }

  async function reabrirFirmaDocumento(data){
    if(!esReceta(data)) throw new Error('Reabrir está habilitado aquí únicamente para Receta.');
    const idSolicitud=texto(data && data.id_solicitud);
    const idReceta=texto(data && (data.id_receta||data.id_documento_origen));
    const idAtencion=texto(data && data.id_atencion);
    if(!idSolicitud) throw new Error('No existe una solicitud para reabrir.');
    if(!idReceta || !idAtencion) throw new Error('Falta identidad clínica para reabrir la firma.');

    const solicitud=Object.assign({},data||{}, {
      tipo_documento:'RECETA',
      id_receta:idReceta,
      id_documento_origen:idReceta,
      id_atencion:idAtencion,
      html_documento:texto((data&&data.html_documento)||'_reabrir_')
    });

    const r=await post('firmarDocumento',{
      operacion_frontend:'REABRIR',
      id_solicitud:idSolicitud,
      tipo_documento:'RECETA',
      id_documento_origen:idReceta,
      id_receta:idReceta,
      id_atencion:idAtencion
    });
    const estado=texto(r.estado_firma||r.estado).toUpperCase();
    if(estado==='FIRMADO' || estado==='CANCELADA') return emitirTerminal(r,solicitud);
    if(estado!=='PENDIENTE') throw new Error('IASYN no confirmó la reapertura de la solicitud.');
    emitirEstado('PENDIENTE',solicitud,idSolicitud,{reabierta:true});
    return esperarSolicitudInterna(solicitud,idSolicitud);
  }

  async function obtenerEstado(data){
    if(esReceta(data)) return post('obtenerEstadoFirmaElectronica',data||{});
    if(anterior && typeof anterior.obtenerEstado==='function') return anterior.obtenerEstado(data||{});
    return post('obtenerEstadoFirmaElectronica',data||{});
  }

  async function consultarDocumentosFirmados(data){
    if(esReceta(data) || tipo(data)==='RECETA') return post('consultarDocumentosFirmados',data||{});
    if(anterior && typeof anterior.consultarDocumentosFirmados==='function') return anterior.consultarDocumentosFirmados(data||{});
    return post('consultarDocumentosFirmados',data||{});
  }

  async function cancelarFirmaElectronica(data){
    if(esReceta(data)) return cancelarFirmaDocumento(data);
    if(anterior && typeof anterior.cancelarFirmaElectronica==='function') return anterior.cancelarFirmaElectronica(data);
    if(anterior && typeof anterior.cancelarFirma==='function') return anterior.cancelarFirma(data);
    throw new Error('La cancelación no está disponible para este documento.');
  }

  async function cancelarFirma(data){ return cancelarFirmaElectronica(data); }
  async function cancelarDocumento(data){ return cancelarFirmaElectronica(data); }

  const api=Object.assign({},anterior||{}, {
    version:VERSION,
    firmarDocumento:firmarDocumento,
    esperarSolicitud:esperarSolicitud,
    reabrirFirmaDocumento:reabrirFirmaDocumento,
    cancelarFirmaDocumento:cancelarFirmaDocumento,
    cancelarFirmaElectronica:cancelarFirmaElectronica,
    cancelarFirma:cancelarFirma,
    cancelarDocumento:cancelarDocumento,
    obtenerEstado:obtenerEstado,
    consultarDocumentosFirmados:consultarDocumentosFirmados,
    diagnosticoRendimiento:diagnosticoRendimiento
  });

  window.auroFirmaElectronica=Object.freeze(api);
  try{
    window.dispatchEvent(new CustomEvent('iasyn:firma-electronica-lista',{
      detail:{version:VERSION,propietario_flujo:'firma_electronica.js'}
    }));
  }catch(_e){}
})();


/* ============================================================
   IASYN 2 — FIRMA ELECTRÓNICA 4.1
   CORRECCIÓN QUIRÚRGICA — VER / DESCARGAR RECETA FIRMADA
   Fecha: 2026-09-24
   ------------------------------------------------------------
   ANTIRREGRESIVO:
   - Conserva íntegro todo el baseline anterior.
   - NO altera Firmar, Cancelar, Reabrir, polling ni estados.
   - NO altera Certificados ni otros documentos.
   - Para RECETA usa el contrato REAL del SCRIB actual:
       accion = obtenerDocumentoFirmado
     El backend devuelve pdf_firmado_base64 tras validar Drive + SHA.
   - Evita llamar a obtenerPdfFirmadoPersistente, acción que no existe
     en el SCRIB actual de IASYN 2.
============================================================ */
(function iasynFirmaRecetaVerFirmadaV41(){
  'use strict';

  const anterior=window.auroFirmaElectronica;
  if(!anterior || typeof anterior.firmarDocumento!=='function') return;

  const VERSION='4.1-IASYN2-RECETA-VER-FIRMADA';

  function texto(v){
    return String(v===null || v===undefined ? '' : v).trim();
  }

  function tipo(data){
    return texto(data && data.tipo_documento).toUpperCase();
  }

  function esReceta(data){
    const d=data||{};
    return tipo(d)==='RECETA' || (!!texto(d.id_receta || d.id_documento_origen) && !texto(d.id_certificado));
  }

  function apiUrl(){
    try{
      if(typeof API_URL!=='undefined' && API_URL) return texto(API_URL);
    }catch(_e){}
    if(window.API_URL) return texto(window.API_URL);
    if(window.IASYN_CONFIG && window.IASYN_CONFIG.apiUrl) return texto(window.IASYN_CONFIG.apiUrl);
    const input=document.getElementById('appsScriptUrl');
    return input ? texto(input.value) : '';
  }

  function tokenSesion(){
    try{
      const s=window.IASYN_SEGURIDAD||window.AUROSANAX_SEGURIDAD;
      if(s){
        if(typeof s.obtenerToken==='function'){
          const t=texto(s.obtenerToken());
          if(t) return t;
        }
        if(typeof s.obtenerTokenSesion==='function'){
          const t=texto(s.obtenerTokenSesion());
          if(t) return t;
        }
      }
    }catch(_e){}
    try{
      return texto(
        sessionStorage.getItem('iasyn_seguridad_token') ||
        sessionStorage.getItem('aurosanax_seguridad_token') || ''
      );
    }catch(_e){ return ''; }
  }

  async function postObtenerDocumentoFirmado(data){
    const url=apiUrl();
    if(!url) throw new Error('IASYN no encontró la conexión del ERP.');
    const token=tokenSesion();
    if(!token) throw new Error('No existe una sesión IASYN activa.');

    const d=Object.assign({},data||{});
    d.tipo_documento='RECETA';
    d.id_receta=texto(d.id_receta||d.id_documento_origen||d.id_documento_clinico);
    d.id_documento_origen=d.id_receta;
    d.id_atencion=texto(d.id_atencion);
    d.id_firma_documento=texto(d.id_firma_documento);

    if(!d.id_firma_documento && (!d.id_atencion || !d.id_receta)){
      throw new Error('Para ver la receta firmada se requiere id_firma_documento o id_atencion + id_receta.');
    }

    const res=await fetch(url,{
      method:'POST',
      headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({
        accion:'obtenerDocumentoFirmado',
        data:Object.assign({},d,{token:token})
      }),
      cache:'no-store'
    });

    if(!res.ok) throw new Error('El servidor respondió HTTP '+res.status+'.');
    const json=await res.json();
    if(!json || json.success!==true){
      throw new Error(texto(json && json.message) || 'No fue posible recuperar la receta firmada.');
    }
    return json;
  }

  function base64PDF(resultado){
    return texto(resultado && (resultado.pdf_firmado_base64 || resultado.archivo_base64));
  }

  function base64ABlob(base64){
    const limpio=texto(base64).replace(/^data:[^;]+;base64,/, '');
    const bin=atob(limpio);
    const bytes=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
    return new Blob([bytes],{type:'application/pdf'});
  }

  async function obtenerPdfFirmadoPersistente(data){
    if(!esReceta(data)){
      if(typeof anterior.obtenerPdfFirmadoPersistente==='function'){
        return anterior.obtenerPdfFirmadoPersistente(data);
      }
      throw new Error('La recuperación persistente no está disponible para este documento.');
    }
    return postObtenerDocumentoFirmado(data);
  }

  async function abrirPdfFirmadoPersistente(data){
    if(!esReceta(data)){
      if(typeof anterior.abrirPdfFirmadoPersistente==='function'){
        return anterior.abrirPdfFirmadoPersistente(data);
      }
      throw new Error('La visualización persistente no está disponible para este documento.');
    }

    // Abrir la pestaña dentro del gesto del clic evita que el navegador la bloquee
    // mientras se espera la lectura segura del PDF desde Drive.
    const ventana=window.open('', '_blank');
    if(!ventana){
      throw new Error('El navegador bloqueó la nueva pestaña. Habilite ventanas emergentes para ver el PDF firmado.');
    }

    try{
      ventana.document.title='Cargando receta firmada…';
      ventana.document.body.innerHTML='<p style="font-family:Arial,sans-serif;padding:20px">Cargando receta firmada…</p>';

      const r=await postObtenerDocumentoFirmado(data);
      const b64=base64PDF(r);
      if(!b64) throw new Error('El servidor no devolvió el PDF firmado.');

      const blob=base64ABlob(b64);
      const url=URL.createObjectURL(blob);
      ventana.location.replace(url);
      setTimeout(function(){ URL.revokeObjectURL(url); },5*60*1000);
      return r;
    }catch(error){
      try{
        ventana.document.body.innerHTML='<p style="font-family:Arial,sans-serif;padding:20px;color:#991b1b">No fue posible abrir la receta firmada.</p>';
        setTimeout(function(){ try{ventana.close();}catch(_e){} },800);
      }catch(_e){}
      throw error;
    }
  }

  async function descargarPdfFirmadoPersistente(data,nombrePreferido){
    if(!esReceta(data)){
      if(typeof anterior.descargarPdfFirmadoPersistente==='function'){
        return anterior.descargarPdfFirmadoPersistente(data,nombrePreferido);
      }
      throw new Error('La descarga persistente no está disponible para este documento.');
    }

    const r=await postObtenerDocumentoFirmado(data);
    const b64=base64PDF(r);
    if(!b64) throw new Error('El servidor no devolvió el PDF firmado.');

    const blob=base64ABlob(b64);
    const url=URL.createObjectURL(blob);
    const nombre=texto(r.nombre_archivo||nombrePreferido||'receta_firmada.pdf');
    const a=document.createElement('a');
    a.href=url;
    a.download=nombre.toLowerCase().endsWith('.pdf')?nombre:nombre+'.pdf';
    a.rel='noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function(){ URL.revokeObjectURL(url); },60000);
    return r;
  }

  window.auroFirmaElectronica=Object.freeze(Object.assign({},anterior,{
    version:VERSION,
    obtenerPdfFirmadoPersistente:obtenerPdfFirmadoPersistente,
    abrirPdfFirmadoPersistente:abrirPdfFirmadoPersistente,
    descargarPdfFirmadoPersistente:descargarPdfFirmadoPersistente
  }));

  try{
    window.dispatchEvent(new CustomEvent('iasyn:firma-receta-ver-firmada-lista',{
      detail:{version:VERSION,accion_backend:'obtenerDocumentoFirmado'}
    }));
  }catch(_e){}
})();

/* IASYN 2 MULTIEQUIPO V3: SOLO identidad del motor LOCAL en el clic Firmar.
 * No modifica la firma P12, el PDF ni la lógica de los documentos.
 * Cada operación CREAR/REABRIR recibe una prueba nueva de un solo uso.
 */
(function iasynFirmaV3MotorLocal(){
  'use strict';
  function texto(x){return String(x==null?'':x).trim();}
  function apiUrl(){
    try{if(typeof API_URL!=='undefined'&&API_URL)return texto(API_URL);}catch(_e){}
    if(window.API_URL)return texto(window.API_URL);
    if(window.IASYN_CONFIG&&window.IASYN_CONFIG.apiUrl)return texto(window.IASYN_CONFIG.apiUrl);
    const input=document.getElementById('appsScriptUrl');
    return input?texto(input.value):'';
  }
  function tokenSesion(){
    try{
      const s=window.IASYN_SEGURIDAD||window.AUROSANAX_SEGURIDAD;
      if(s){
        if(typeof s.obtenerToken==='function'){const t=texto(s.obtenerToken());if(t)return t;}
        if(typeof s.obtenerTokenSesion==='function'){const t=texto(s.obtenerTokenSesion());if(t)return t;}
      }
    }catch(_e){}
    try{
      return texto(sessionStorage.getItem('iasyn_seguridad_token')||
        sessionStorage.getItem('aurosanax_seguridad_token')||'');
    }catch(_e){return '';}
  }
  /* Recuperación controlada: SOLO en el pre-vínculo. No reenvía CREAR/REABRIR.
   * Dos intentos máximo (inicial + 1), con un nonce NUEVO en cada intento.
   * Si no se confirma ESTE equipo, no se genera solicitud de firma.
   * Diagnóstico en memoria: solo etapa, duración, intento y resultado; sin IDs,
   * token, nonce, P12, contraseñas ni datos de pacientes.
   */
  const MAX_INTENTOS_VINCULO=2;
  const PAUSA_REINTENTO_MS=300;
  let ultimoDiagnosticoV3=Object.freeze({etapa:'SIN_PRUEBAS',duracion_ms:0,intento:0,resultado:'SIN_PRUEBAS'});
  let etapasDiagnosticoV3=[];
  function registrarV3(etapa,inicio,intento,resultado){
    ultimoDiagnosticoV3=Object.freeze({
      etapa:etapa,duracion_ms:Math.max(0,Date.now()-inicio),
      intento:intento,resultado:resultado
    });
    etapasDiagnosticoV3.push(ultimoDiagnosticoV3);
    if(etapasDiagnosticoV3.length>12) etapasDiagnosticoV3.shift();
    try{console.info('[IASYN2 tiempos vinculo]',ultimoDiagnosticoV3);}catch(_e){}
  }
  function diagnosticoV3(){
    return Object.assign({},ultimoDiagnosticoV3,{
      etapas:etapasDiagnosticoV3.map(d=>Object.assign({},d))
    });
  }
  function errorTransitorioV3(mensaje){
    const error=new Error(mensaje);
    error.iasynV3Transitorio=true;
    return error;
  }
  async function vincularUnaVezV3(intento){
    const url=apiUrl(),token=tokenSesion();
    if(!url||!token)throw new Error('No hay conexión o sesión IASYN activa para firmar.');

    // Fase 1: crear un reto NUEVO en el mismo servidor ERP configurado.
    const inicioReto=Date.now();
    let c;
    try{
      c=await fetch(url,{
        method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},cache:'no-store',
        body:JSON.stringify({accion:'obtenerEstadoFirmaElectronica',data:{
          operacion_frontend:'INICIAR_VINCULO_LOCAL_V3',token:token
        }})
      });
    }catch(_e){
      registrarV3('RETO_ERP',inicioReto,intento,'RED');
      throw errorTransitorioV3('No se pudo comunicar con IASYN ERP para iniciar la vinculación local.');
    }
    if(!c.ok){
      registrarV3('RETO_ERP',inicioReto,intento,'HTTP_'+c.status);
      const mensaje='El ERP no pudo iniciar la vinculación local (HTTP '+c.status+').';
      if(c.status===429 || c.status>=500) throw errorTransitorioV3(mensaje);
      throw new Error(mensaje);
    }
    let challenge;
    try{challenge=await c.json();}catch(_e){
      registrarV3('RETO_ERP',inicioReto,intento,'RESPUESTA_INVALIDA');
      throw errorTransitorioV3('El ERP devolvió una respuesta ilegible al iniciar la vinculación.');
    }
    if(!challenge||challenge.success!==true||!/^[a-f0-9]{64}$/i.test(texto(challenge.nonce_vinculo_local_v3))){
      registrarV3('RETO_ERP',inicioReto,intento,'RECHAZADO');
      throw new Error(texto(challenge&&challenge.message)||'ERP sin contrato de firma local V3.');
    }
    registrarV3('RETO_ERP',inicioReto,intento,'OK');

    // Fase 2: solo localhost. El motor confirma ESTE nonce al servidor ERP.
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),13000);
    const inicioLocal=Date.now();
    let respuesta;
    try{
      respuesta=await fetch('http://127.0.0.1:48761/iasyn/v3/vincular',{
        method:'POST',mode:'cors',cache:'no-store',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({nonce:challenge.nonce_vinculo_local_v3}),
        signal:controller.signal
      });
    }catch(_e){
      registrarV3('PUENTE_LOCAL',inicioLocal,intento,'RED_O_TIMEOUT');
      throw errorTransitorioV3('No se pudo comunicar con el puente IASYN Firma de ESTA computadora.');
    }finally{clearTimeout(timer);}
    if(!respuesta.ok){
      registrarV3('PUENTE_LOCAL',inicioLocal,intento,'HTTP_'+respuesta.status);
      if(respuesta.status===409 || respuesta.status===429 || respuesta.status>=500){
        throw errorTransitorioV3('El motor local no confirmó el vínculo con el ERP (HTTP '+respuesta.status+').');
      }
      if(respuesta.status===403){
        throw new Error('El motor local rechazó el origen del navegador. Verifique el enlace oficial del ERP.');
      }
      throw new Error('El puente local rechazó la vinculación (HTTP '+respuesta.status+').');
    }
    let ok;
    try{ok=await respuesta.json();}catch(_e){
      registrarV3('PUENTE_LOCAL',inicioLocal,intento,'RESPUESTA_INVALIDA');
      throw new Error('El puente local devolvió una respuesta inválida; no se enviará la firma.');
    }
    if(!ok||ok.success!==true||!ok.vinculado_local_v3||!texto(ok.id_equipo)){
      registrarV3('PUENTE_LOCAL',inicioLocal,intento,'IDENTIDAD_RECHAZADA');
      throw new Error('La identificación del motor local fue rechazada. No se enviará la firma a otro equipo.');
    }
    registrarV3('VINCULO_CONFIRMADO',inicioLocal,intento,'OK');
    // La identidad NO sale del navegador: el backend ya la verificó usando
    // el agente. Solo retornamos el nonce nuevo confirmado y de UN SOLO USO.
    return {nonce_vinculo_local_v3:challenge.nonce_vinculo_local_v3};
  }
  async function vincular(){
    etapasDiagnosticoV3=[];
    for(let intento=1;intento<=MAX_INTENTOS_VINCULO;intento++){
      try{
        return await vincularUnaVezV3(intento);
      }catch(error){
        // Reintentar únicamente errores de transporte/temporales y ANTES
        // de crear la solicitud. No insistir ante autenticación o identidad.
        if(!error||error.iasynV3Transitorio!==true||intento===MAX_INTENTOS_VINCULO) throw error;
        await new Promise(resolve=>setTimeout(resolve,PAUSA_REINTENTO_MS));
      }
    }
    throw new Error('No se confirmó el motor local.');
  }
  /* IASYN2 FASE 1 VELOCIDAD (15/11/2026) — PRE-VÍNCULO SEGURO
   * El vínculo con el motor de ESTA computadora (reto ERP + confirmación local)
   * puede prepararse unos segundos ANTES del clic, mientras el médico se acerca
   * al botón Firmar o mientras Recetas prepara el documento.
   * - Es el MISMO vincular(): nonce nuevo, de un solo uso, confirmado por el
   *   motor local y consumido por el servidor al crear la solicitud.
   * - Solo se usa si pertenece a la MISMA sesión y tiene menos de 40 s
   *   (el servidor lo invalida a los 60 s). Si no, se vincula como antes.
   * - Si el pre-vínculo falla, no muestra nada: el clic hace el vínculo normal
   *   y presenta su error habitual. Nunca se reutiliza un nonce dos veces.
   */
  const VIGENCIA_PREVINCULO_MS=40000;
  let previnculo=null;
  let previnculoPromesa=null;
  function previnculoVigente(margenMs){
    return !!(previnculo && previnculo.token===tokenSesion() &&
      Date.now()-previnculo.en < VIGENCIA_PREVINCULO_MS-(margenMs||0));
  }
  function precalentar(){
    if(previnculoPromesa) return previnculoPromesa;
    if(previnculoVigente(10000)) return Promise.resolve(true);
    const token=tokenSesion();
    if(!token||!apiUrl()) return Promise.resolve(false);
    const inicio=Date.now();
    previnculoPromesa=vincular().then(function(r){
      previnculo={nonce:r.nonce_vinculo_local_v3,token:token,en:inicio};
      return true;
    }).catch(function(){ return false; }).finally(function(){ previnculoPromesa=null; });
    return previnculoPromesa;
  }
  function tomarPrevinculo(){
    const vigente=previnculoVigente(0);
    const p=previnculo;
    previnculo=null; // un solo uso, también si estaba vencido
    return vigente&&p ? {nonce_vinculo_local_v3:p.nonce} : null;
  }
  async function obtenerVinculo(){
    if(previnculoPromesa){ try{ await previnculoPromesa; }catch(_e){} }
    const listo=tomarPrevinculo();
    if(listo){
      registrarV3('PREVINCULO_USADO',Date.now(),0,'OK');
      return listo;
    }
    return vincular();
  }
  /* Aviso "hay trabajo" al motor 4.1.8.18+ de ESTA PC, justo después de crear
   * la solicitud. Sin datos. Un motor anterior responde 404 y se ignora. */
  let ultimoDespertarV3=0;
  function despertarMotorLocal(){
    const ahora=Date.now();
    if(ahora-ultimoDespertarV3<400) return;
    ultimoDespertarV3=ahora;
    try{
      const c=typeof AbortController!=='undefined'?new AbortController():null;
      const t=c?setTimeout(function(){ c.abort(); },1500):null;
      fetch('http://127.0.0.1:48761/iasyn/v3/despertar',{
        method:'POST',mode:'cors',cache:'no-store',signal:c?c.signal:undefined
      }).catch(function(){}).finally(function(){ if(t) clearTimeout(t); });
    }catch(_e){}
  }
  /* Disparadores del pre-vínculo: acercarse o enfocar un botón "Firmar"
   * (cualquier módulo). Máximo un intento cada 3 s; nunca en bucle. */
  let ultimoAcercamiento=0;
  function esBotonFirmar(objetivo){
    const b=objetivo&&objetivo.closest?objetivo.closest('button,[role="button"]'):null;
    if(!b||b.disabled) return false;
    const t=String(b.textContent||'').toLowerCase();
    return /\bfirmar\b/.test(t) && !/cancelar|ver |descargar|imprimir/.test(t);
  }
  function alAcercarseAFirmar(ev){
    if(!esBotonFirmar(ev&&ev.target)) return;
    const ahora=Date.now();
    if(ahora-ultimoAcercamiento<3000) return;
    ultimoAcercamiento=ahora;
    precalentar();
  }
  try{
    document.addEventListener('pointerover',alAcercarseAFirmar,{passive:true,capture:true});
    document.addEventListener('touchstart',alAcercarseAFirmar,{passive:true,capture:true});
    document.addEventListener('focusin',alAcercarseAFirmar,true);
  }catch(_e){}

  async function preparar(accion,data){
    if(texto(accion)!=='firmarDocumento')return data;
    const op=texto(data&&data.operacion_frontend).toUpperCase();
    if(data&&data.operacion_agente)return data;
    if(op&&op!=='REABRIR')return data;
    if(!data||(!data.tipo_documento&&!data.id_solicitud))return data;
    return Object.assign({},data||{},await obtenerVinculo());
  }
  window.iasynFirmaLocalV3=Object.freeze({vincular,preparar,diagnostico:diagnosticoV3,
    precalentar:precalentar,despertar:despertarMotorLocal});
})();

/* ============================================================================
 * IASYN2 — V3.1 MULTIEQUIPO: CADA COMPUTADORA FIRMA SOLA
 * Fecha: 14/11/2026 · Bloque ADITIVO (append-only). No modifica bloques previos.
 *
 * Problema: Certificados, Órdenes médicas y Recomendaciones crean la firma con
 * su propio fetch, sin el nonce V3 de un solo uso. El servidor, sin nonce,
 * asigna la solicitud al primer equipo en línea con ese médico, y la ventana
 * Automática/Manual se abre en OTRA computadora.
 *
 * Solución: antes de enviar 'firmarDocumento' sin nonce, confirmar el motor de
 * ESTA computadora con window.iasynFirmaLocalV3.preparar() (el mismo mecanismo
 * que ya usa Receta). Si el motor local no confirma, NO se crea la solicitud.
 *
 * No toca: contenido del documento, HTML, SHA, versión, firmas_requeridas,
 * multifirma, Cancelar, consultas de estado, Ver firmado, QR ni el motor.
 * Solo actúa sobre POST con accion='firmarDocumento' y cuerpo JSON en texto.
 * Las solicitudes que ya traen nonce (Receta) pasan sin cambios.
 * ========================================================================== */
(function iasynFirmaV31Multiequipo(){
  'use strict';
  if(window.__IASYN_FIRMA_V31_MULTIEQUIPO__) return;
  if(typeof window.fetch!=='function') return;
  const fetchOriginal=window.fetch;
  function texto(x){return String(x==null?'':x).trim();}
  function cuerpoFirma(init){
    // Solo cuerpos JSON en texto con accion firmarDocumento.
    if(!init||typeof init.body!=='string') return null;
    if(texto(init.method||'GET').toUpperCase()!=='POST') return null;
    if(init.body.indexOf('firmarDocumento')===-1) return null;
    let p;
    try{p=JSON.parse(init.body);}catch(_e){return null;}
    if(!p||texto(p.accion)!=='firmarDocumento'||!p.data||typeof p.data!=='object') return null;
    if(texto(p.data.nonce_vinculo_local_v3)) return null; // ya vinculada (Receta)
    return p;
  }
  /* FASE 1 VELOCIDAD: tras crear/reabrir una solicitud ya vinculada (4 tipos
   * documentales), avisar al motor local para que la tome sin esperar su ciclo.
   * Solo lectura del cuerpo; no cambia la solicitud ni la respuesta. */
  function cuerpoYaVinculado(init){
    return !!(init && typeof init.body==='string' &&
      init.body.indexOf('firmarDocumento')!==-1 &&
      init.body.indexOf('nonce_vinculo_local_v3')!==-1);
  }
  function despertarTrasRespuesta(promesa){
    return promesa.then(function(resp){
      try{
        const v3=window.iasynFirmaLocalV3;
        if(resp && resp.ok && v3 && typeof v3.despertar==='function') v3.despertar();
      }catch(_e){}
      return resp;
    });
  }
  async function fetchMultiequipo(input,init){
    const p=cuerpoFirma(init);
    if(!p){
      if(cuerpoYaVinculado(init)) return despertarTrasRespuesta(fetchOriginal.apply(window,arguments));
      return fetchOriginal.apply(window,arguments);
    }
    const v3=window.iasynFirmaLocalV3;
    if(!v3||typeof v3.preparar!=='function'){
      throw new Error('Falta el módulo de vinculación local de IASYN. No se enviará la firma a otro equipo.');
    }
    // preparar() decide: CREAR/REABRIR se vinculan; CANCELAR y demás pasan igual.
    const data=await v3.preparar('firmarDocumento',p.data);
    if(data===p.data) return fetchOriginal.apply(window,arguments);
    const nuevoInit=Object.assign({},init,{body:JSON.stringify(Object.assign({},p,{data:data}))});
    return despertarTrasRespuesta(fetchOriginal.call(window,input,nuevoInit));
  }
  window.fetch=fetchMultiequipo;
  window.__IASYN_FIRMA_V31_MULTIEQUIPO__=Object.freeze({version:'3.1.0',activo:true});
})();
