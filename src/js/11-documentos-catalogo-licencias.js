// ══════════════════════════════════════════════════════════════
// DOCUMENTOS IMPRIMIBLES
// ══════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════
// Helper: mostrar documento imprimible en modal (evita window.open,
// que puede fallar/bloquearse según el entorno del navegador)
// ══════════════════════════════════════════════════════════════
function mostrarDocumentoImprimible(html, titulo){
  showModal(titulo, `
    <div style="margin:-4px 0 14px;display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap">
      <button class="btn btn-primary btn-sm" onclick="imprimirDocFrame()">🖨️ Imprimir / Guardar PDF</button>
      <button class="btn btn-ghost btn-sm" onclick="closeModal()">Cerrar</button>
    </div>
    <iframe id="doc-print-frame" style="width:100%;height:70vh;border:1px solid #e2e8f0;border-radius:10px;background:#fff"></iframe>
  `);
  setTimeout(()=>{
    const f=document.getElementById('doc-print-frame');
    if(!f) return;
    const d=f.contentDocument||f.contentWindow.document;
    d.open(); d.write(html); d.close();
  },30);
}
function imprimirDocFrame(){
  const f=document.getElementById('doc-print-frame');
  if(!f) return;
  try{ f.contentWindow.focus(); f.contentWindow.print(); }
  catch(e){ alert('No se pudo abrir el diálogo de impresión. Probá con el botón "🖨️ Imprimir / Guardar PDF" dentro del documento.'); }
}

// ══════════════════════════════════════════════════════════════
// ESTILO "FORMULARIO UNIFICADO [FU-01]" — Consejo General de Educación
// Helpers compartidos por Solicitud de Licencia y Notificación de Designación
// ══════════════════════════════════════════════════════════════
// ══════════════════════════════════════════════════════════════
// CATÁLOGO DE LICENCIAS — según Decreto N° 5923/00 M.G.J.E. (Régimen
// Unificado de Licencias e Inasistencias para el Personal Docente de
// Entre Ríos), Capítulo III (Art. 12 a 14, Atención de la Salud) y
// Capítulo IV (Art. 16, Licencias Especiales).
//
// A diferencia del sistema oficial SAGE (sage.entrerios.gov.ar), acá se
// separan dos cosas distintas:
//  - "normaCodigo"/"tipo": el MOTIVO puntual de la licencia (qué artículo
//    e inciso del decreto la ampara), tal cual aparece en el buscador de
//    "Norma Legal" de SAGE (ej. "D CS 5923 16I - Razones Personales").
//  - "codigoPago" (CODIGOS_PAGO_LICENCIA, más abajo): el código de
//    TRÁMITE (LA/LB/LC/LG), que en SAGE no identifica el motivo sino la
//    SITUACIÓN DE PAGO (con sueldo 100%, 50%, sin sueldo, o gremial) y es
//    el que arma el N° de expediente. Por eso el mismo motivo puede
//    tramitarse con distinto código según corresponda pagarlo o no.
// ══════════════════════════════════════════════════════════════
const CATALOGO_LICENCIAS = [
  // Capítulo III — Atención de la Salud (Art. 12)
  {normaCodigo:'12A', tipo:'Afecciones o lesiones de corto tratamiento (Art. 12 a)', remunerada:true},
  {normaCodigo:'12B', tipo:'Afecciones o lesiones de largo tratamiento (Art. 12 b)', remunerada:true},
  {normaCodigo:'12C', tipo:'Accidente de trabajo (Art. 12 c)', remunerada:true},
  {normaCodigo:'12D', tipo:'Incapacidad (Art. 12 d)', remunerada:true},
  // Maternidad (Art. 13)
  {normaCodigo:'13A', tipo:'Maternidad — Pre y post parto (Art. 13 a)', remunerada:true},
  {normaCodigo:'13B', tipo:'Paternidad — Nacimiento de hijo/a (Art. 13 b)', remunerada:true},
  {normaCodigo:'13C', tipo:'Lactancia (Art. 13 c)', remunerada:true},
  {normaCodigo:'13D', tipo:'Tenencia con fines de adopción (Art. 13 d)', remunerada:true},
  {normaCodigo:'13E', tipo:'Atención de hijos menores por fallecimiento del cónyuge (Art. 13 e)', remunerada:true},
  // Atención del grupo familiar (Art. 14)
  {normaCodigo:'14',  tipo:'Atención del grupo familiar (Art. 14)', remunerada:true},
  // Capítulo IV — Licencias Especiales (Art. 16) — Con goce de haberes
  {normaCodigo:'16A', tipo:'Matrimonio del agente (Art. 16 a)', remunerada:true},
  {normaCodigo:'16B', tipo:'Matrimonio de los hijos (Art. 16 b)', remunerada:true},
  {normaCodigo:'16C', tipo:'Examen prenupcial (Art. 16 c)', remunerada:true},
  {normaCodigo:'16D', tipo:'Duelo (Art. 16 d)', remunerada:true},
  {normaCodigo:'16E', tipo:'Donación de sangre (Art. 16 e)', remunerada:true},
  {normaCodigo:'16F', tipo:'Donación de órganos (Art. 16 f)', remunerada:true},
  {normaCodigo:'16G', tipo:'Mesas examinadoras (Art. 16 g)', remunerada:true},
  {normaCodigo:'16H', tipo:'Mudanza (Art. 16 h)', remunerada:true},
  {normaCodigo:'16I', tipo:'Razones personales (Art. 16 i)', remunerada:true},
  {normaCodigo:'16J', tipo:'Para rendir exámenes (Art. 16 j)', remunerada:true},
  {normaCodigo:'16K', tipo:'Perfeccionamiento docente (Art. 16 k)', remunerada:true},
  {normaCodigo:'16L', tipo:'Actividades de interés público (Art. 16 l)', remunerada:true},
  {normaCodigo:'16M', tipo:'Licencia deportiva (Art. 16 m)', remunerada:true},
  {normaCodigo:'16N', tipo:'Acompañar delegaciones escolares (Art. 16 n)', remunerada:true},
  {normaCodigo:'16Ñ', tipo:'Intervención en concursos (Art. 16 ñ)', remunerada:true},
  {normaCodigo:'16O', tipo:'Razones gremiales (Art. 16 o)', remunerada:true},
  {normaCodigo:'16P', tipo:'Postulación para cargos electivos (Art. 16 p)', remunerada:true},
  // Art. 16 — Sin goce de haberes
  {normaCodigo:'16Q', tipo:'Razones particulares (Art. 16 q)', remunerada:false},
  {normaCodigo:'16R', tipo:'Acompañar al cónyuge (Art. 16 r)', remunerada:false},
  {normaCodigo:'16S', tipo:'Desempeño en cargos políticos (Art. 16 s)', remunerada:false},
  {normaCodigo:'16T', tipo:'Razones de interés pedagógico (Art. 16 t)', remunerada:false},
  {normaCodigo:'16U', tipo:'Mayor jerarquía (Art. 16 u)', remunerada:false},
];
const LICENCIA_TIPO_REMUNERADA = Object.fromEntries(CATALOGO_LICENCIAS.map(c=>[c.tipo,c.remunerada]));
// Nombre corto (sin el "(Art. ...)" final) para mostrar junto al código de norma, estilo SAGE.
function nombreCortoLicencia(tipo){ return (tipo||'').replace(/\s*\(Art\..*?\)\s*$/,''); }
// Texto de "Norma Legal" estilo SAGE (ej. "D CS 5923 16I - Razones personales") según el Tipo elegido.
const NORMA_LEGAL_POR_TIPO = Object.fromEntries(CATALOGO_LICENCIAS.map(c=>[c.tipo, `D CS 5923 ${c.normaCodigo} - ${nombreCortoLicencia(c.tipo)}`]));
const OPCIONES_TIPO_LICENCIA_HTML = CATALOGO_LICENCIAS.map(c=>
  `<option value="${c.tipo}">D CS 5923 ${c.normaCodigo} - ${nombreCortoLicencia(c.tipo)}</option>`).join('');

// Código de TRÁMITE de la licencia (Rubro 1, N° de expediente) — por situación de
// pago, no por motivo. El/la directivo/a puede elegirlo manualmente al cargar la
// licencia o al aprobarla.
const CODIGOS_PAGO_LICENCIA = [
  {codigo:'LA', label:'Con sueldo 100%', remunerada:true,  porcentaje:'100%'},
  {codigo:'LB', label:'Con sueldo 50%',  remunerada:true,  porcentaje:'50%'},
  {codigo:'LC', label:'Sin sueldo',      remunerada:false, porcentaje:'0%'},
  {codigo:'LG', label:'Gremial (con sueldo)', remunerada:true, porcentaje:'100%'},
];
const CODIGO_PAGO_INFO = Object.fromEntries(CODIGOS_PAGO_LICENCIA.map(c=>[c.codigo,c]));
const OPCIONES_CODIGO_LICENCIA_HTML = CODIGOS_PAGO_LICENCIA.map(c=>`<option value="${c.codigo}">${c.codigo} — ${c.label}</option>`).join('');
// Devuelve la situación de pago (código LA/LB/LC/LG) ya elegida para una licencia,
// leyéndola del N° de expediente si ya se generó.
function codigoPagoDeLicencia(lic){
  if(lic?.nroExp) return parsearNroTramite(lic.nroExp).tipo;
  return LICENCIA_TIPO_REMUNERADA[lic?.tipo]===false ? 'LC' : 'LA';
}
// Según el motivo (Tipo) elegido: sugiere el Código de pago (LA/LB/LC/LG) y
// completa la Norma Legal con el texto estilo SAGE; ambos quedan editables.
function actualizarCodigoLicSugerido(){
  const tipo=document.getElementById('f-tipo')?.value;
  const selCod=document.getElementById('f-codigoLic');
  if(selCod&&tipo) selCod.value = LICENCIA_TIPO_REMUNERADA[tipo]===false ? 'LC' : 'LA';
  const inpNorma=document.getElementById('f-normaLegal');
  if(inpNorma&&tipo&&NORMA_LEGAL_POR_TIPO[tipo]) inpNorma.value = NORMA_LEGAL_POR_TIPO[tipo];
}
// ── Numeración de trámites: [CÓDIGO][últimos 4 dígitos del CUE]-[N° de 5 dígitos]-[AÑO]
// Licencias: LA3456-00001-2025 · Designaciones: DL3456-00001-2026 (DL/DC/DP/A40 según el tipo).
function cue4(inst){ const n=String((inst&&inst.cue)||'').replace(/\D/g,''); return (n.slice(-4)||'0000').padStart(4,'0'); }
function _instPorData(data){ const k=Object.keys(INST_DATA||{}).find(k=>INST_DATA[k]===data); return k?INSTITUCIONES.find(i=>i.id===parseInt(k)):null; }
// Devuelve {cod, n, anio} de un N° de trámite nuevo, o null si es de formato anterior
function leerNroExp(nroExp){
  const m=/^([A-Z]{2}|A40)(\d{4})-(\d{5})-(\d{4})$/.exec(nroExp||''); return m?{cod:m[1],cue:m[2],n:parseInt(m[3]),anio:m[4]}:null;
}
function codigoTipoDesignacion(d){ return MODALIDAD_DESIG_CODIGO[d&&d.modalidad]||'DL'; }
function asegurarNroExpDesignaciones(data){
  const D=data||DB; const lista=(D||{}).designaciones; if(!Array.isArray(lista)) return;
  const c4=cue4(_instPorData(D)||instActual());
  const max={};   // una secuencia propia por tipo de designación (DL/DC/DP/A40)
  lista.forEach(d=>{ const r=leerNroExp(d.nroExp); if(r && r.cod===codigoTipoDesignacion(d) && r.cue===c4) max[r.cod]=Math.max(max[r.cod]||0,r.n); });
  lista.forEach(d=>{
    const cod=codigoTipoDesignacion(d), r=leerNroExp(d.nroExp);
    if(r && r.cod===cod && r.cue===c4) return;             // ya tiene un N° vigente para su tipo
    const anio=(d.desde||'').split('-')[0] || new Date().getFullYear();
    max[cod]=(max[cod]||0)+1;
    d.nroExp=`${cod}${c4}-${String(max[cod]).padStart(5,'0')}-${anio}`;
  });
}
function asegurarNroExpDesignacionesTodas(){ Object.keys(INST_DATA||{}).forEach(k=>asegurarNroExpDesignaciones(INST_DATA[k])); }
function generarNroExpLicencia(tipo, fechaDesde, codigoManual, instObj){
  const inst=instObj||getInstUser()||instActual()||_instPorData(DB);
  const codigo=codigoManual||(LICENCIA_TIPO_REMUNERADA[tipo]===false?'LC':'LA');
  const dto='06';
  const cue=inst?.cue||'0000000';
  const year=fechaDesde?fechaDesde.split('-')[0]:new Date().getFullYear();
  // Numeración ascendente: una secuencia propia por código de pago (LA/LB/LC/LG),
  // no compartida entre códigos. Se toma el N° más alto ya usado para ESTE código y se suma 1.
  let maxNro=0;
  DB.licencias.forEach(l=>{
    const r=leerNroExp(l.nroExp);
    if(r && r.cod===codigo && r.n>maxNro) maxNro=r.n;
  });
  return `${codigo}${cue4(inst)}-${String(maxNro+1).padStart(5,'0')}-${year}`;
}
// Descompone un N° de expediente ya generado en sus segmentos Tipo/Dto/CUE/N°/Año
// (para mostrarlos en los casilleros del Rubro 1 del formulario impreso).
function parsearNroTramite(nroExp){
  if(!nroExp) return {tipo:'--',dto:'--',cue:'--',nro:'--',anio:'--'};
  const nuevo=leerNroExp(nroExp);
  if(nuevo) return {tipo:nuevo.cod,dto:'06',cue:nuevo.cue,nro:String(nuevo.n).padStart(5,'0'),anio:nuevo.anio};
  const partes=nroExp.split('-');
  return {
    tipo:partes[0]||'--',
    dto:partes[1]||'--',
    cue:partes[2]||'--',
    nro:partes[3]||'--',
    anio:partes[4]||'--',
  };
}

