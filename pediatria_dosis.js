/* ============================================================
   IASYN 2 · pediatria_dosis.js (adaptado de AUROSANAX) · 1.0.0 (03/12/2026)
   TABLA INICIAL DE DOSIS PEDIÁTRICAS DE REFERENCIA — POR VALIDAR POR LA DOCTORA.
   - Solo consulta: el sistema la muestra como sugerencia en Pediatría.
     NUNCA se copia sola a la receta.
   - Fuente principal: MSP Ecuador, AIEPI Clínico · Cuadros de Procedimientos
     (niños de 2 meses a menores de 5 años), actualización 2017.
   - Ibuprofeno: MSF, Essential drugs (no consta en AIEPI; AIEPI indica no usarlo
     si se sospecha dengue).
   Campos:
     tipo 'kg_dosis'  → mg por kg en cada toma (min–max), cada X horas.
     tipo 'kg_dia'    → mg por kg al día, dividido en N tomas.
     tipo 'edad'      → dosis fija por edad (bandas en meses).
     tipo 'fijo'      → dosis fija para todos (texto).
     ml: presentaciones líquidas [nombre, mg por mL] para calcular mililitros.
============================================================ */
(function(){
'use strict';
if(window.AURO_PED_DOSIS)return;
const AIEPI='MSP Ecuador · AIEPI Cuadros de Procedimientos 2017';
window.AURO_PED_DOSIS={
  version:'1.0.0',
  estado:'POR VALIDAR POR LA DOCTORA',
  lista:[
    {id:'paracetamol',med:'Paracetamol',uso:'Fiebre o dolor',tipo:'kg_dosis',min:10,max:15,cada:'cada 4 a 6 horas',maxTomasDia:4,
      ml:[['gotas 100 mg/mL',100],['jarabe 160 mg/5 mL',32],['jarabe 120 mg/5 mL',24]],fuente:AIEPI+' (p. 22)',nota:'Máximo 4 tomas al día.'},
    {id:'ibuprofeno',med:'Ibuprofeno',uso:'Fiebre o dolor (mayores de 3 meses)',tipo:'kg_dosis',min:5,max:10,cada:'3 a 4 veces al día',maxDiaKg:30,edadMinMeses:3,
      ml:[['suspensión 100 mg/5 mL',20]],fuente:'MSF Essential drugs · ibuprofeno oral',nota:'No dar en menores de 3 meses. AIEPI: no usar si se sospecha dengue.'},
    {id:'amoxicilina_neumonia',med:'Amoxicilina',uso:'Neumonía u otitis media aguda',tipo:'kg_dia',min:80,max:90,tomas:2,cada:'cada 12 horas',
      ml:[['suspensión 250 mg/5 mL',50],['suspensión 500 mg/5 mL',100]],fuente:AIEPI+' (p. 21)',nota:'Neumonía: 3 a 5 días · otitis: 5 a 10 días.'},
    {id:'amoxicilina_faringitis',med:'Amoxicilina',uso:'Faringoamigdalitis estreptocócica',tipo:'kg_dia',min:50,max:50,tomas:2,cada:'cada 12 horas',
      ml:[['suspensión 250 mg/5 mL',50],['suspensión 500 mg/5 mL',100]],fuente:AIEPI+' (p. 23)',nota:'Durante 6 días.'},
    {id:'azitromicina_alergia',med:'Azitromicina',uso:'Neumonía u otitis en alérgicos a amoxicilina',tipo:'kg_dia',min:10,max:10,tomas:1,cada:'una vez al día',
      ml:[['suspensión 200 mg/5 mL',40]],fuente:AIEPI+' (p. 21)',nota:'Durante 3 días.'},
    {id:'azitromicina_20',med:'Azitromicina',uso:'Disentería · faringitis en alérgicos',tipo:'kg_dia',min:20,max:20,tomas:1,cada:'una vez al día',
      ml:[['suspensión 200 mg/5 mL',40]],fuente:AIEPI+' (p. 21 y 23)',nota:'Durante 3 días.'},
    {id:'ciprofloxacina',med:'Ciprofloxacina',uso:'Disentería',tipo:'kg_dia',min:30,max:30,tomas:2,cada:'cada 12 horas',
      ml:[],fuente:AIEPI+' (p. 21)',nota:'Durante 3 días. Tabletas de 250 o 500 mg trituradas.'},
    {id:'metronidazol_giardia',med:'Metronidazol',uso:'Giardiasis confirmada (diarrea persistente)',tipo:'kg_dosis',min:5,max:5,cada:'cada 8 horas',
      ml:[],fuente:AIEPI+' (p. 30)',nota:'Durante 5 días, solo si se vieron quistes o trofozoítos.'},
    {id:'metronidazol_ameba',med:'Metronidazol',uso:'Disentería por amebas',tipo:'kg_dosis',min:10,max:15,cada:'cada 8 horas',
      ml:[],fuente:AIEPI+' (p. 30)',nota:'Durante 7 días.'},
    {id:'prednisolona_sibilancias',med:'Prednisolona / prednisona',uso:'Sibilancias recurrentes',tipo:'kg_dosis',min:1,max:2,cada:'una vez al día',
      ml:[],fuente:AIEPI+' (p. 18)',nota:'Durante 3 días. Tabletas de 5 mg.'},
    {id:'prednisolona_crup',med:'Prednisolona / prednisona',uso:'Crup (laringotraqueítis)',tipo:'kg_dosis',min:1,max:1,cada:'dosis única al día',maxDosisMg:50,
      ml:[],fuente:AIEPI+' (p. 20)',nota:'Crup leve: 1 dosis al día por 2 días.'},
    {id:'dexametasona_crup',med:'Dexametasona',uso:'Crup (laringotraqueítis)',tipo:'kg_dosis',min:0.15,max:0.6,cada:'dosis única',
      ml:[],fuente:AIEPI+' (p. 20)',nota:'Vía oral, intramuscular o intravenosa.'},
    {id:'salbutamol',med:'Salbutamol inhalador 100 mcg',uso:'Sibilancias',tipo:'fijo',
      texto:'Crisis: 2 inhalaciones con espaciador cada 15 a 20 minutos, hasta 3 veces en 1 hora. En casa: 2 inhalaciones cada 6 horas, máximo 5 días.',
      fuente:AIEPI+' (p. 18-19)'},
    {id:'zinc',med:'Zinc',uso:'Diarrea',tipo:'edad',bandas:[[2,6,'10 mg una vez al día por 14 días'],[6,600,'20 mg una vez al día por 14 días']],
      fuente:AIEPI+' (p. 22)',nota:'Darlo lejos de las comidas (por ejemplo, en la noche).'},
    {id:'sro',med:'Sales de rehidratación oral',uso:'Diarrea (planes A y B)',tipo:'kg_dosis',min:50,max:100,unidad:'mL',cada:'en 4 horas (plan B)',
      ml:[],fuente:AIEPI+' (p. 24)',nota:'Plan A en casa: menores de 2 años 50 a 100 mL después de cada deposición; mayores de 2 años 100 a 200 mL.'},
    {id:'albendazol',med:'Albendazol',uso:'Desparasitación',tipo:'edad',bandas:[[12,24,'200 mg dosis única'],[24,600,'400 mg dosis única']],
      fuente:AIEPI+' (p. 22)',nota:'Mayores de 1 año, si no recibió dosis en los últimos 12 meses.'},
    {id:'hierro',med:'Hierro elemental (sulfato ferroso)',uso:'Tratamiento de anemia',tipo:'kg_dia',min:3,max:3,tomas:1,cada:'al día',maxDiaMg:50,
      ml:[],fuente:AIEPI+' (p. 28)',nota:'Durante 3 meses. 30 minutos antes de comer; no con leche.'},
    {id:'vitamina_a',med:'Vitamina A (megadosis)',uso:'Suplementación',tipo:'edad',bandas:[[2,6,'50 000 UI dosis única (solo si no recibe leche materna ni fórmula con vitamina A)'],[6,12,'100 000 UI'],[12,60,'200 000 UI cada 6 meses']],
      fuente:AIEPI+' (p. 28)',nota:'No repetir si recibió megadosis en el último mes.'}
  ]
};
})();
