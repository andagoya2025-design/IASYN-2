/* ============================================================
   IASYN 2 · modulos.js · 1.5.0 (18/12/2026) · adaptado del interruptor de módulos de AUROSANAX 1.2.0
   Encender / suspender módulos de la historia clínica desde Configuración.
   - Vale para toda la clínica. Por defecto TODOS encendidos.
   - Apagado: el módulo desaparece del menú «Atención activa» y de las pestañas de la historia.
     NO se borra ningún dato.
   - Solo el administrador ve y usa los interruptores.
   - Se guarda en la pestaña «configuracion» (clave modulo_<nombre>_activo = SI/NO).
   - Convive con iasyn-modulos.js (no lo reemplaza).
   - 1.5.0 (IASYN 2.39.0): LA LICENCIA MANDA. Si la licencia trae «modulos_control» = true, solo se ven los módulos incluidos
     (base = Obstetricia siempre; pediatria también manda sobre Recetas de menores y Cédula del representante; mastologia; estetica).
     Un interruptor de la clínica solo puede APAGAR, nunca encender un módulo no pagado. Sin control, sin dato o con error = como antes.
     Solo oculta menú/pestaña: no borra datos. FRENO: localStorage iasyn_sin_control_modulos = 1.
   - 1.4.0 (IASYN 2.38.0): (a) los interruptores se mueven a Configuración › Seguridad › Módulos (modulos_panel.js);
     aquí queda el contenedor oculto (ancla de otras tarjetas). FRENO: localStorage iasyn_sin_modulos_en_config = 1 → vuelve la tarjeta de antes.
     (b) las 4 pestañas (Obstetricia, Pediatría, Mastología, Estética) también respetan el permiso del USUARIO
     (Seguridad › Usuarios › Permisos «Módulo: …»). Sin sesión, sin rol o con error = se ve. Los permisos nacen encendidos.
     FRENO: localStorage iasyn_sin_modulos_permisos = 1, o el interruptor «modulo_permisos_usuario» = NO en «Módulos y avisos».
   - 1.3.0 (IASYN 2.30.0): interruptores «Recetas de menores» y «Cédula del representante en la receta»
     (sin pestaña: solo los leen recetas.js y pediatria_receta.js). Por defecto encendidos.
   - El evento aurosanax:modulos-cambiados se conserva como contrato interno heredado entre módulos.
   Para quitarlo: borrar su <script>. Todo vuelve a verse como antes.
============================================================ */
(function(){
'use strict';
if(window.AuroModulos)return;
const MODULOS=[
  {id:'obstetricia',panel:'hc_obstetricia',nombre:'Obstetricia',icono:'bi-person-hearts',desc:'Control prenatal por atención.'},
  {id:'pediatria',panel:'hc_pediatria',nombre:'Pediatría',icono:'bi-balloon-heart',desc:'Niños y adolescentes: crecimiento, desarrollo, vacunas.'},
  {id:'mastologia',panel:'hc_mastologia',nombre:'Mastología',icono:'bi-gender-female',desc:'Mapa de mamas, BI-RADS, biopsia y tamizaje.'},
  {id:'estetica',panel:'hc_estetica',nombre:'Estética',icono:'bi-stars',desc:'Evaluación estética funcional por atención.'},
  /* IASYN 2.30.0: interruptores de la receta (no son pestañas de la historia). */
  {id:'recetas_menores',panel:'',nombre:'Recetas de menores',icono:'bi-capsule',desc:'Menores de 18: edad en años y meses, representante y ayuda de dosis (solo sugiere).',
    msgOn:'¿Encender Recetas de menores? Las recetas de menores de 18 mostrarán edad en años y meses, representante y la ayuda de dosis.',
    msgOff:'¿Apagar Recetas de menores? Las recetas volverán a verse como antes. No se borra ningún dato.'},
  {id:'receta_rep_cedula',panel:'',nombre:'Cédula del representante en la receta',icono:'bi-person-vcard',desc:'Imprime «C.I.» del representante junto a su nombre en la receta del menor.',
    msgOn:'¿Imprimir la cédula del representante en la receta del menor?',
    msgOff:'¿Dejar de imprimir la cédula del representante? Solo saldrá su nombre y parentesco. No se borra ningún dato.'}
];
const txt=v=>String(v??'').trim();
let config=null;
const clave=id=>`modulo_${id}_activo`;
function activoClinica(id){const c=config||window.auroConfiguracionCentro||{};const v=txt(c[clave(id)]).toUpperCase();return v!=='NO'}
/* Permiso del usuario conectado (solo las 4 pestañas). Sin sesión, sin rol o con error: se permite. */
const CON_PERMISO=['obstetricia','pediatria','mastologia','estetica'];
function permitido(id){
  try{
    if(CON_PERMISO.indexOf(id)<0)return true;
    if(localStorage.getItem('iasyn_sin_modulos_permisos')==='1')return true;
    const sw=window.iasynInterruptor;
    if(sw&&typeof sw.activo==='function'&&!sw.activo('modulo_permisos_usuario','iasyn_sin_modulos_permisos'))return true;
    const sg=window.IASYN_SEGURIDAD;
    if(!sg||typeof sg.obtenerUsuario!=='function'||typeof sg.tienePermiso!=='function')return true;
    const u=sg.obtenerUsuario();
    if(!u||!txt(u.rol))return true;
    return sg.tienePermiso('modulo_'+id,u)!==false
  }catch(_){return true}
}
/* Licencia: quién manda sobre los módulos pagados. Sin licencia conocida o sin control = todo incluido (como antes). */
const MOD_LICENCIA={obstetricia:'base',pediatria:'pediatria',recetas_menores:'pediatria',receta_rep_cedula:'pediatria',mastologia:'mastologia',estetica:'estetica'};
function licenciaIncluye(id){
  try{
    const lic=window.iasynLicencia;if(!lic||typeof lic.modulos!=='function')return true;
    const L=lic.modulos();if(!L||L.control!==true)return true;
    const k=MOD_LICENCIA[id];if(!k||k==='base')return true;
    return (L.modulos||[]).indexOf(k)>=0
  }catch(_){return true}
}
function activo(id){return licenciaIncluye(id)&&activoClinica(id)&&permitido(id)}
function api(){try{return txt((typeof API_URL!=='undefined'&&API_URL)||window.API_URL||'')}catch(_){return txt(window.API_URL||'')}}
function rol(){
  for(const k of ['iasyn_seguridad_sesion','iasyn_seguridad_usuario','aurosanax_seguridad_sesion','aurosanax_seguridad_usuario']){
    try{const o=JSON.parse(sessionStorage.getItem(k)||'null');const r=txt(o?.rol||o?.usuario?.rol).toUpperCase();if(r)return r}catch(_){}
  }
  return ''
}
function aplicar(){
  MODULOS.forEach(m=>{
    if(!m.panel)return;
    const on=activo(m.id);
    document.querySelectorAll(`.menu-attention button[onclick*="'${m.panel}'"],.clinical-tabs button[onclick*="'${m.panel}'"]`).forEach(b=>{
      b.style.display=on?'':'none';b.setAttribute('aria-hidden',on?'false':'true')
    });
    const panel=document.getElementById(m.panel);
    if(panel&&!on&&panel.classList.contains('active')){
      try{const b=[...document.querySelectorAll('.clinical-tabs button')].find(x=>(x.getAttribute('onclick')||'').includes("'hc_datos'"));if(typeof window.showClinicalTab==='function')window.showClinicalTab('hc_datos',b)}catch(_){}
    }
  });
  pintarTarjeta()
}
async function cargar(){
  try{
    if(window.auroConfiguracionCentro&&typeof window.auroConfiguracionCentro==='object'){config=Object.assign({},window.auroConfiguracionCentro)}
    else if(api()){const r=await fetch(`${api()}?accion=obtenerConfiguracion&t=${Date.now()}`);const j=await r.json();if(j&&typeof j==='object'&&!Array.isArray(j))config=j}
  }catch(e){console.warn('IASYN MÓDULOS:',e)}
  aplicar()
}
async function cambiar(id,encender){
  const m=MODULOS.find(x=>x.id===id);if(!m)return;
  const texto=(encender?m.msgOn:m.msgOff)||(encender?`¿Encender ${m.nombre}? Volverá a aparecer en la historia clínica con todos sus datos.`:`¿Suspender ${m.nombre}? Desaparecerá del menú y de la historia clínica. Sus datos NO se borran y puede encenderlo cuando quiera.`);
  const ok=await (typeof window.auroConfirmarPremiumV1==='function'?window.auroConfirmarPremiumV1(texto,{textoSi:encender?'Encender':'Suspender',textoNo:'Cancelar'}):Promise.resolve(confirm(texto)));
  if(!ok){pintarTarjeta();return}
  try{
    const r=await fetch(api(),{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({accion:'guardarConfiguracion',data:{clave:clave(id),valor:encender?'SI':'NO',descripcion:m.panel?`Módulo ${m.nombre} visible en la historia clínica (SI/NO)`:`${m.nombre} (SI/NO)`,modulo:'modulos',tipo_dato:'texto',estado:'Activo'}})});
    let j=null;try{j=await r.json()}catch(_){}
    if(!j||j.success===false)throw new Error((j&&j.message)||'El servidor no confirmó el cambio.');
    config=Object.assign({},config||{},{[clave(id)]:encender?'SI':'NO'});
    if(window.auroConfiguracionCentro&&typeof window.auroConfiguracionCentro==='object')window.auroConfiguracionCentro[clave(id)]=encender?'SI':'NO';
    aplicar();
    try{window.dispatchEvent(new CustomEvent('aurosanax:modulos-cambiados',{detail:{id,activo:encender}}))}catch(_){}
    if(typeof window.auroAvisoPremiumV1==='function')window.auroAvisoPremiumV1(`${m.nombre} ${encender?'encendido':'suspendido'} correctamente.`);
  }catch(e){
    pintarTarjeta();
    if(typeof window.auroAvisoPremiumV1==='function')window.auroAvisoPremiumV1('No se guardó el cambio: '+e.message,{titulo:'Módulos',icono:'❌',color:'#b91c1c'});
  }
}
function pintarTarjeta(){
  const pantalla=document.getElementById('configuracion');if(!pantalla)return;
  let box=document.getElementById('auroModulosCard');
  if(rol()!=='ADMINISTRADOR'){if(box)box.remove();return}
  if(!box){
    if(!document.getElementById('auroModulosCSS')){const st=document.createElement('style');st.id='auroModulosCSS';st.textContent='#auroModulosCard{margin-top:16px}#auroModulosCard .aum-lista{display:grid;gap:10px}#auroModulosCard .aum-item{display:flex;align-items:center;justify-content:space-between;gap:12px;border:1px solid #e5e7eb;border-radius:16px;padding:12px 14px;background:#fff}#auroModulosCard .aum-item b{display:block}#auroModulosCard .aum-item small{color:#64748b}#auroModulosCard .aum-item.off{background:#f8fafc;opacity:.85}#auroModulosCard .aum-switch{position:relative;width:52px;height:30px;flex:0 0 auto}#auroModulosCard .aum-switch input{opacity:0;width:0;height:0}#auroModulosCard .aum-slider{position:absolute;inset:0;border-radius:999px;background:#cbd5e1;transition:.2s;cursor:pointer}#auroModulosCard .aum-slider:before{content:"";position:absolute;width:24px;height:24px;left:3px;top:3px;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.2);transition:.2s}#auroModulosCard input:checked+.aum-slider{background:#15803d}#auroModulosCard input:checked+.aum-slider:before{transform:translateX(22px)}';document.head.appendChild(st)}
    box=document.createElement('div');box.id='auroModulosCard';box.className='cardx p-4';
    (pantalla.querySelector('.cardx')||pantalla).insertAdjacentElement('afterend',box);
  }
  let enConfig=true;try{enConfig=localStorage.getItem('iasyn_sin_modulos_en_config')!=='1'}catch(_){}
  if(enConfig){
    /* 1.4.0: los interruptores viven en Configuración › Seguridad › Módulos. Se conserva el contenedor oculto como ancla de las tarjetas siguientes. */
    box.innerHTML='';box.style.display='none';box.setAttribute('aria-hidden','true');return
  }
  box.style.display='';box.removeAttribute('aria-hidden');
  box.innerHTML=`<h5 class="fw-bold mb-1"><i class="bi bi-toggles me-2"></i>Módulos de la historia clínica</h5><p class="text-muted mb-3">Encienda o suspenda módulos para toda la clínica. Suspender solo los oculta: <b>no se borra ningún dato</b>.</p><div class="aum-lista">${MODULOS.map(m=>{const on=activo(m.id);return `<div class="aum-item ${on?'':'off'}"><div><b><i class="bi ${m.icono} me-1"></i>${m.nombre}</b><small>${on?'Encendido':(m.panel?'Suspendido':'Apagado')} · ${m.desc}</small></div><label class="aum-switch" title="${on?'Suspender':'Encender'} ${m.nombre}"><input type="checkbox" data-modulo="${m.id}" ${on?'checked':''}><span class="aum-slider"></span></label></div>`}).join('')}</div>`;
  box.querySelectorAll('input[data-modulo]').forEach(i=>i.addEventListener('change',()=>cambiar(i.dataset.modulo,i.checked)));
}
window.AuroModulos={version:'1.5.0',activo,activoClinica,permitido,licenciaIncluye,aplicar,cargar,lista:()=>MODULOS.map(m=>({id:m.id,nombre:m.nombre,activo:activo(m.id),clinica:activoClinica(m.id),licencia:licenciaIncluye(m.id)}))};
function iniciar(){
  window.addEventListener('iasyn:licencia-modulos',aplicar);
  aplicar();setTimeout(aplicar,1500);setTimeout(aplicar,4000);
  /* VELOCIDAD: usa la configuración que la página ya carga; solo la pide si a los 10 s no llegó. */
  let n=0;const t=setInterval(()=>{n++;if(window.auroConfiguracionCentro&&!config){config=Object.assign({},window.auroConfiguracionCentro);aplicar();clearInterval(t);return}if(n>=20){clearInterval(t);if(!config)cargar()}},500);
  const o=window.showScreen;if(typeof o==='function'&&!o.__auroModulos){const w=function(id){const r=o.apply(this,arguments);if(id==='configuracion'||id==='historia')setTimeout(aplicar,50);return r};w.__auroModulos=true;window.showScreen=w}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciar);else iniciar();
})();
