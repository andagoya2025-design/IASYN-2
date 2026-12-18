/* ============================================================
   IASYN 2 · modulos_panel.js · 1.1.0 (18/12/2026)
   Panel «Módulos» dentro de Configuración › Seguridad (solo Administrador).
   - Reúne los interruptores de módulos: Obstetricia, Pediatría, Mastología, Estética,
     Recetas de menores y Cédula del representante. Valen para toda la clínica.
   - Usa las MISMAS claves y la MISMA acción de guardado que modulos.js
     (modulo_<nombre>_activo = SI/NO en la pestaña «configuracion»). No cambia ningún dato ni acción del Cloud.
   - Apagado: el módulo desaparece del menú y de la historia. NO se borra ningún dato.
   - Quién usa cada módulo se marca en Usuarios › Editar › Permisos («Módulo: …»).
   - 1.1.0: un módulo que la LICENCIA no incluye aparece apagado y bloqueado («No incluido en su licencia»). Sin control de licencia = como antes.
   FRENO: localStorage iasyn_sin_modulos_en_config = 1 → este panel no aparece y el ERP vuelve a mostrar la tarjeta de antes.
   Para quitarlo: borrar su <script> de configuracion.html.
============================================================ */
(function(){
'use strict';
if(window.AuroModulosPanel)return;
try{if(localStorage.getItem('iasyn_sin_modulos_en_config')==='1')return}catch(_){}
const MODULOS=[
  {id:'obstetricia',nombre:'Obstetricia',icono:'bi-person-hearts',desc:'Control prenatal por atención.'},
  {id:'pediatria',nombre:'Pediatría',icono:'bi-balloon-heart',desc:'Niños y adolescentes: crecimiento, desarrollo, vacunas.'},
  {id:'mastologia',nombre:'Mastología',icono:'bi-gender-female',desc:'Mapa de mamas, BI-RADS, biopsia y tamizaje.'},
  {id:'estetica',nombre:'Estética',icono:'bi-stars',desc:'Evaluación estética funcional por atención.'},
  {id:'recetas_menores',nombre:'Recetas de menores',icono:'bi-capsule',desc:'Menores de 18: edad en años y meses, representante y ayuda de dosis (solo sugiere).',
    msgOn:'¿Encender Recetas de menores? Las recetas de menores de 18 mostrarán edad en años y meses, representante y la ayuda de dosis.',
    msgOff:'¿Apagar Recetas de menores? Las recetas volverán a verse como antes. No se borra ningún dato.'},
  {id:'receta_rep_cedula',nombre:'Cédula del representante en la receta',icono:'bi-person-vcard',desc:'Imprime «C.I.» del representante junto a su nombre en la receta del menor.',
    msgOn:'¿Imprimir la cédula del representante en la receta del menor?',
    msgOff:'¿Dejar de imprimir la cédula del representante? Solo saldrá su nombre y parentesco. No se borra ningún dato.'}
];
const txt=v=>String(v??'').trim();
const clave=id=>`modulo_${id}_activo`;
let config=null;
function api(){try{return txt((window.IASYN_CONFIG&&window.IASYN_CONFIG.apiUrl)||window.API_URL||'')}catch(_){return ''}}
function rol(){
  const leer=k=>{try{return JSON.parse(sessionStorage.getItem(k)||'{}')||{}}catch(_){return {}}};
  const s=leer('iasyn_seguridad_sesion'),u=leer('iasyn_seguridad_usuario');
  return txt((s.usuario&&s.usuario.rol)||s.rol||u.rol).toUpperCase();
}
function activo(id){const v=txt((config||{})[clave(id)]).toUpperCase();return v!=='NO'}
const MOD_LICENCIA={obstetricia:'base',pediatria:'pediatria',recetas_menores:'pediatria',receta_rep_cedula:'pediatria',mastologia:'mastologia',estetica:'estetica'};
function incluido(id){
  try{
    const lic=window.iasynLicencia;if(!lic||typeof lic.modulos!=='function')return true;
    const L=lic.modulos();if(!L||L.control!==true)return true;
    const k=MOD_LICENCIA[id];if(!k||k==='base')return true;
    return (L.modulos||[]).indexOf(k)>=0
  }catch(_){return true}
}
function aviso(m,o){try{if(typeof window.auroAvisoPremiumV1==='function')window.auroAvisoPremiumV1(m,o)}catch(_){}}
function css(){
  if(document.getElementById('iasynModulosPanelCSS'))return;
  const st=document.createElement('style');st.id='iasynModulosPanelCSS';
  st.textContent=[
'#securityModulos .amp-lista{display:grid;gap:12px;margin-top:14px}',
'#securityModulos .amp-item{display:flex;align-items:center;gap:14px;border:1px solid #e5e7eb;border-radius:18px;padding:14px 16px;background:#fff;min-height:72px;box-shadow:0 1px 2px rgba(15,23,42,.04)}',
'#securityModulos .amp-item:not(.off){border-color:rgba(var(--iasyn-c1-rgb,139,30,90),.2);background:linear-gradient(135deg,#fff 60%,var(--iasyn-suave,#fdf2f8))}',
'#securityModulos .amp-ico{flex:0 0 44px;width:44px;height:44px;border-radius:14px;display:grid;place-items:center;font-size:20px;color:#fff;background:var(--iasyn-degradado,linear-gradient(135deg,#8b1e5a,#c23b83));box-shadow:0 7px 16px rgba(var(--iasyn-c1-rgb,139,30,90),.22)}',
'#securityModulos .amp-item.off .amp-ico{background:#eef0f3;color:#9ca3af;box-shadow:none}',
'#securityModulos .amp-txt{flex:1 1 auto;min-width:0}',
'#securityModulos .amp-txt b{display:block;font-size:15.5px;font-weight:600;color:#1f2937;line-height:1.3}',
'#securityModulos .amp-item.off .amp-txt b{color:#6b7280}',
'#securityModulos .amp-txt small{display:block;font-size:13.5px;color:#64748b;line-height:1.45;margin-top:3px}',
'#securityModulos .amp-estado{display:inline-flex;align-items:center;gap:6px;margin-top:8px;padding:4px 12px;border-radius:999px;font-size:12.5px;font-weight:600;background:#ecfdf3;color:#15803d;border:1px solid #bbf7d0}',
'#securityModulos .amp-item.off .amp-estado{background:#f3f4f6;color:#6b7280;border-color:#e5e7eb}',
'#securityModulos .amp-item.nolic .amp-estado{background:#fff;color:var(--iasyn-c1,#8b1e5a);border-color:rgba(var(--iasyn-c1-rgb,139,30,90),.28)}',
'#securityModulos .amp-switch{position:relative;width:56px;height:32px;flex:0 0 auto}',
'#securityModulos .amp-switch input{opacity:0;width:100%;height:100%;position:absolute;inset:0;margin:0;cursor:pointer;z-index:2}',
'#securityModulos .amp-switch input:disabled{cursor:not-allowed}',
'#securityModulos .amp-slider{position:absolute;inset:0;border-radius:999px;background:#cbd5e1;transition:.2s}',
'#securityModulos .amp-slider:before{content:"";position:absolute;width:26px;height:26px;left:3px;top:3px;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.2);transition:.2s}',
'#securityModulos input:checked+.amp-slider{background:#15803d}#securityModulos input:checked+.amp-slider:before{transform:translateX(24px)}',
'@media(max-width:640px){#securityModulos .amp-item{padding:14px;gap:12px}#securityModulos .amp-ico{flex-basis:40px;width:40px;height:40px;font-size:18px}}'
].join('');
  document.head.appendChild(st);
}
function pintar(){
  const panel=document.getElementById('securityModulos');if(!panel)return;
  panel.innerHTML='<div class="section-head"><div><h4 style="font-size:22px!important">Módulos de la historia clínica</h4>'
   +'<p>Encienda o suspenda módulos para toda la clínica. Suspender solo los oculta: <b>no se borra ningún dato</b>.</p>'
   +'<p>Quién usa cada módulo se marca en <b>Usuarios › Editar › Permisos de acceso</b>.</p></div></div>'
   +'<div class="amp-lista">'+MODULOS.map(m=>{const inc=incluido(m.id),on=inc&&activo(m.id);
     return `<div class="amp-item${on?'':' off'}${inc?'':' nolic'}"><span class="amp-ico"><i class="bi ${m.icono}"></i></span><div class="amp-txt"><b>${m.nombre}</b><small>${m.desc}</small><span class="amp-estado"><i class="bi ${inc?(on?'bi-check-circle-fill':'bi-pause-circle'):'bi-lock'}"></i>${inc?(on?'Encendido':'Apagado'):'No incluido en su licencia · pregúntenos en la pestaña Licencia'}</span></div>`
      +`<label class="amp-switch" title="${inc?(on?'Suspender':'Encender')+' '+m.nombre:'No incluido en su licencia'}"><input type="checkbox" data-modulo="${m.id}" ${on?'checked':''} ${inc?'':'disabled'} aria-label="${m.nombre}"><span class="amp-slider"></span></label></div>`
   }).join('')+'</div>';
  panel.querySelectorAll('input[data-modulo]').forEach(i=>i.addEventListener('change',()=>cambiar(i.dataset.modulo,i.checked)));
}
async function cargar(){
  try{
    const u=api();if(!u)return;
    const r=await fetch(`${u}?accion=obtenerConfiguracion&t=${Date.now()}`);
    const j=await r.json();
    if(j&&typeof j==='object'&&!Array.isArray(j))config=j;
  }catch(e){console.warn('IASYN MÓDULOS (panel):',e)}
  pintar();
}
async function cambiar(id,encender){
  const m=MODULOS.find(x=>x.id===id);if(!m)return;
  const texto=(encender?m.msgOn:m.msgOff)||(encender?`¿Encender ${m.nombre}? Volverá a aparecer en la historia clínica con todos sus datos.`:`¿Suspender ${m.nombre}? Desaparecerá del menú y de la historia clínica. Sus datos NO se borran y puede encenderlo cuando quiera.`);
  const ok=await (typeof window.auroConfirmarPremiumV1==='function'?window.auroConfirmarPremiumV1(texto,{textoSi:encender?'Encender':'Suspender',textoNo:'Cancelar'}):Promise.resolve(confirm(texto)));
  if(!ok){pintar();return}
  try{
    const r=await fetch(api(),{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({accion:'guardarConfiguracion',data:{clave:clave(id),valor:encender?'SI':'NO',descripcion:m.msgOn?`${m.nombre} (SI/NO)`:`Módulo ${m.nombre} visible en la historia clínica (SI/NO)`,modulo:'modulos',tipo_dato:'texto',estado:'Activo'}})});
    let j=null;try{j=await r.json()}catch(_){}
    if(!j||j.success===false)throw new Error((j&&j.message)||'La base de datos no confirmó el cambio.');
    config=Object.assign({},config||{},{[clave(id)]:encender?'SI':'NO'});
    pintar();
    aviso(`${m.nombre} ${encender?'encendido':'suspendido'} correctamente.`);
  }catch(e){
    pintar();
    aviso('No se guardó el cambio: '+e.message,{titulo:'Módulos',icono:'❌',color:'#b91c1c'});
  }
}
function montar(){
  if(rol()!=='ADMINISTRADOR')return false;
  const barra=document.querySelector('#seguridadAccesos .security-subtabs');
  if(!barra)return false;
  if(document.getElementById('securityModulos'))return true;
  css();
  const b=document.createElement('button');
  b.className='security-subtab';b.type='button';b.id='tabModulosClinica';b.setAttribute('data-security-target','securityModulos');
  b.innerHTML='<i class="bi bi-toggles me-1"></i> Módulos';
  b.addEventListener('click',function(){
    if(typeof window.showSecurityPanel==='function')window.showSecurityPanel('securityModulos',b);
    if(!config)cargar();else pintar();
  });
  barra.appendChild(b);
  const panel=document.createElement('div');
  panel.id='securityModulos';panel.className='security-panel';
  const ultimo=Array.from(document.querySelectorAll('#seguridadAccesos .security-panel')).pop();
  if(ultimo)ultimo.insertAdjacentElement('afterend',panel);else barra.insertAdjacentElement('afterend',panel);
  panel.innerHTML='<p class="text-muted">Cargando…</p>';
  return true;
}
window.AuroModulosPanel={version:'1.1.0',activo,cargar};
function iniciar(){
  window.addEventListener('iasyn:licencia-modulos',()=>{if(document.getElementById('securityModulos')&&config)pintar()});
  let n=0;
  const t=setInterval(()=>{n++;if(montar()){clearInterval(t);return}if(n>=40)clearInterval(t)},500);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciar);else iniciar();
})();
