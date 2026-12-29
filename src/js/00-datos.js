// ═══════════════════════════════════════════════════════════════
// DATOS
// ═══════════════════════════════════════════════════════════════
let USUARIOS = [
  {id:1,  usuario:"admin",      claveHash:"240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9", rol:"admin",      nombre:"Administrador Sistema",   estado:"activo"},
  {id:2,  usuario:"mgarcia",    claveHash:"9b8769a4a742959a2d0298c36fb70623f2dfacda8436237df08d8dfd5b37374c",  rol:"docente",    nombre:"María García",            estado:"activo", docenteId:1,    institucionId:1,
   instituciones:[{institucionId:1,docenteId:1},{institucionId:2,docenteId:501}]},
  {id:3,  usuario:"jpascual",   claveHash:"9b8769a4a742959a2d0298c36fb70623f2dfacda8436237df08d8dfd5b37374c",  rol:"docente",    nombre:"Jorge Pascual",           estado:"activo", docenteId:2,    institucionId:1},
  {id:4,  usuario:"jperez",     claveHash:"9b8769a4a742959a2d0298c36fb70623f2dfacda8436237df08d8dfd5b37374c",  rol:"alumno",     nombre:"Juan Pérez",              estado:"activo", alumnoId:1,     institucionId:1},
  {id:5,  usuario:"llopez",     claveHash:"9b8769a4a742959a2d0298c36fb70623f2dfacda8436237df08d8dfd5b37374c",  rol:"alumno",     nombre:"Laura López",             estado:"activo", alumnoId:2,     institucionId:1},
  {id:6,  usuario:"rperez",     claveHash:"9b8769a4a742959a2d0298c36fb70623f2dfacda8436237df08d8dfd5b37374c",  rol:"padre",      nombre:"Roberto Pérez",           estado:"activo", hijoIds:[1],    institucionId:1},
  {id:7,  usuario:"slopez",     claveHash:"9b8769a4a742959a2d0298c36fb70623f2dfacda8436237df08d8dfd5b37374c",  rol:"padre",      nombre:"Silvia López",            estado:"activo", hijoIds:[2],    institucionId:1},
  {id:8,  usuario:"precep1",    claveHash:"9b8769a4a742959a2d0298c36fb70623f2dfacda8436237df08d8dfd5b37374c",  rol:"preceptor",  nombre:"Daniela Suárez",          estado:"activo", preceptorId:1,  institucionId:1},
  {id:9,  usuario:"precep2",    claveHash:"9b8769a4a742959a2d0298c36fb70623f2dfacda8436237df08d8dfd5b37374c",  rol:"preceptor",  nombre:"Esteban Mora",            estado:"activo", preceptorId:2,  institucionId:1},
  {id:10, usuario:"director1",  claveHash:"9b8769a4a742959a2d0298c36fb70623f2dfacda8436237df08d8dfd5b37374c",  rol:"director",   nombre:"Marcelo Ibarra",          estado:"activo",                 institucionId:1},
  {id:11, usuario:"secretaria1",claveHash:"9b8769a4a742959a2d0298c36fb70623f2dfacda8436237df08d8dfd5b37374c",  rol:"secretario", nombre:"Patricia Núñez",          estado:"activo",                 institucionId:1},
];
// IDs de los usuarios de demostración originales. Se usa para que la lista de
// "usuarios de prueba" del login sólo muestre estos accesos precargados y
// nunca los usuarios reales que se vayan creando desde el panel de Admin
// (evita exponer sus contraseñas en la pantalla de login).
const USUARIOS_DEMO_IDS = new Set(USUARIOS.map(u=>u.id));
const ROL_COLOR  = {admin:"#1a3a5c",docente:"#1a5c3a",alumno:"#3a1a5c",padre:"#5c3a1a",preceptor:"#0f766e",director:"#4c1d95",secretario:"#b45309",institucion:"#0e7490"};
const ROL_LABEL  = {admin:"Administrador",docente:"Docente",alumno:"Alumno/a",padre:"Padre / Tutor",preceptor:"Preceptor/a",director:"Director/a",secretario:"Secretario/a",institucion:"Institución"};
const SIDEBAR_COLOR = {admin:"#1a3a5c",docente:"#1a5c3a",alumno:"#3a1a5c",padre:"#5c3a1a",preceptor:"#0f766e",director:"#4c1d95",secretario:"#b45309",institucion:"#0e7490"};

// ═══ MULTI-INSTITUCIÓN ═══════════════════════════════════════
let INSTITUCIONES = [
  {id:1, nombre:"Escuela Secundaria N°1", cue:"300103456",
   tipo:"Secundaria", nivel:"Secundario",
   turnos:["Mañana","Tarde"],
   direccion:"Av. San Martín 200, Federal, Entre Ríos",
   telefono:"3456-420100", email:"sec1.federal@cge.edu.ar",
   director:"Marcelo Ibarra", estado:"activa",
   usuario:"sec1federal", claveHash:"ee63c6506c68d4613b9553820393f22db66a1dbc9ba6dc5640df9fce741e6258",
   obs:"Institución sede — datos de prueba"},
  {id:2, nombre:"Escuela Secundaria N°3 de Federal", cue:"300100300",
   tipo:"Secundaria", nivel:"Secundario",
   turnos:["Tarde"],
   direccion:"Urquiza 480, Federal, Entre Ríos",
   telefono:"3456-420300", email:"sec3.federal@cge.edu.ar",
   director:"Cecilia Bianchi", estado:"activa",
   usuario:"sec3federal", claveHash:"ee63c6506c68d4613b9553820393f22db66a1dbc9ba6dc5640df9fce741e6258",
   obs:"Segunda institución — para probar docentes con más de un cargo"},
];
let INST_DATA = {};
let currentInstitucionId = 1;   // null = vista global sin institución

function createEmptyInstData(){
  return {
    docentes:[], alumnos:[], cursos:[], notas:[], asistencias:[],
    licencias:[], designaciones:[], plazas:[], solicitudesPlaza:[], preceptores:[],
    notificaciones:[], reintegros:[], conceptosPeriodo:[],
    justificaciones:[], comunicados:[],
    traslados:[], permutas:[], bajasTramite:[], certificacionesMedicas:[], antecedentesAgente:[],
    liquidaciones:[], liqExcluidas:[], credenciales:[], competenciasExtra:[], puntajesCap:[],
    asistenciasMateria:[], preinscripciones:[], movimientosAlumnos:[], pases:[], materiasAdeudadas:[],
    diasClase:[], cierreNotas:[], serviciosAlumno:[], calificacionesAdultos:[], credencialesSage:[],
  };
}

/** Retorna el objeto institución del usuario actual, o null si no aplica */
function getInstUser(){
  if(!currentUser) return null;
  const instId = currentUser.institucionId || (currentUser.rol==='institucion'?currentUser.institucionId:null);
  if(!instId) return null;
  return INSTITUCIONES.find(i=>i.id===instId)||null;
}

/** Chip HTML que muestra la institución en sidebars */
function instChip(inst, color='rgba(255,255,255,0.15)'){
  if(!inst) return '';
  return `<div style="margin-top:10px;background:${color};border:1px solid rgba(255,255,255,0.2);border-radius:8px;padding:8px 10px">
    <div style="font-size:9px;color:rgba(255,255,255,0.55);font-weight:700;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:3px">Institución</div>
    <div style="font-size:11px;color:#fff;font-weight:700;line-height:1.3">🏫 ${inst.nombre}</div>
    <div style="font-size:10px;color:rgba(255,255,255,0.6);margin-top:2px">CUE: ${inst.cue}</div>
  </div>`;
}

// ─── Docentes que trabajan en más de una institución ─────────
// Lista de vínculos {institucionId, docenteId} del usuario docente logueado.
// El primero de la lista es su institución "de base" (Mi Legajo, Licencias, Designaciones, etc.)
function docenteInstituciones(user){
  if(user && Array.isArray(user.instituciones) && user.instituciones.length) return user.instituciones;
  return [{institucionId:(user&&user.institucionId)||1, docenteId:user&&user.docenteId}];
}

// Todas las instituciones en las que figura el agente: las vinculadas a su
// usuario + cualquier otra institución donde exista un/a docente con el mismo
// DNI o CUIL (así aparecen servicios aunque el vínculo no se haya cargado).
function agenteVinculosTodasInst(user, docRef){
  const _norm = v => String(v||'').replace(/\D/g,'');
  const vinculos = [];
  const vistos = new Set();
  const agregar = (instId, docId)=>{
    const k = instId+'|'+docId;
    if(instId==null || docId==null || vistos.has(k)) return;
    vistos.add(k); vinculos.push({institucionId:instId, docenteId:docId});
  };
  docenteInstituciones(user).forEach(v=>agregar(v.institucionId, v.docenteId));
  // Datos de identidad del agente (del registro de referencia o de cualquier vínculo)
  let dni=_norm(docRef&&docRef.dni), cuil=_norm(docRef&&docRef.cuil);
  if(!dni && !cuil){
    vinculos.some(v=>{
      const d=(INST_DATA[v.institucionId]&&INST_DATA[v.institucionId].docentes||[]).find(x=>x.id===v.docenteId);
      if(d){ dni=_norm(d.dni); cuil=_norm(d.cuil); }
      return dni||cuil;
    });
  }
  if(dni || cuil){
    Object.keys(INST_DATA).forEach(k=>{
      const data=INST_DATA[k]; if(!data||!data.docentes) return;
      const instId = isNaN(Number(k)) ? k : Number(k);
      data.docentes.forEach(d=>{
        if((dni && _norm(d.dni)===dni) || (cuil && _norm(d.cuil)===cuil)) agregar(instId, d.id);
      });
    });
  }
  return vinculos;
}

// Bloques para la tabla "Servicios Actuales" estilo SAGE con TODOS los
// servicios activos (activos o en licencia) del agente, en todas las instituciones.
function bloquesServiciosActualesAgente(user, docRef){
  const porInst = {};
  const orden = [];
  agenteVinculosTodasInst(user, docRef).forEach(v=>{
    const data = INST_DATA[v.institucionId];
    if(!data) return;
    const instObj = INSTITUCIONES.find(i=>i.id===v.institucionId);
    if(instObj && instObj.estado && instObj.estado!=='activa') return;
    if(!porInst[v.institucionId]){
      porInst[v.institucionId] = {titulo:`${instObj?instObj.nombre:`Institución ${v.institucionId}`}${instObj&&instObj.tipo?' ('+instObj.tipo+')':''}`, items:[]};
      orden.push(v.institucionId);
    }
    (data.designaciones||[])
      .filter(d=>d.docenteId===v.docenteId && sgeDesigVigente(d))
      .sort((a,b)=>(b.desde||'').localeCompare(a.desde||''))
      .forEach(d=>{
        const pl=(data.plazas||[]).find(p=>p.nroPlaza===d.nroPlaza);
        porInst[v.institucionId].items.push({...d, _institucionId:v.institucionId,
          nivel:(instObj&&instObj.nivel?instObj.nivel:'Secundario'),
          programa:`${String(v.institucionId||1).padStart(2,'0')}-3`,
          turno: pl?pl.turno:(d.turno||'')});
      });
  });
  // Institución actual primero
  orden.sort((a,b)=>(b===currentInstitucionId)-(a===currentInstitucionId));
  return orden.map(id=>porInst[id]);
}
// Igual que bloquesServiciosActualesAgente, pero partiendo de un legajo
// (docente) abierto desde la administración: usa la cuenta de usuario
// vinculada a ese legajo si existe (con todas sus instituciones) y además
// busca por DNI/CUIL en todas las instituciones cargadas.
function bloquesServiciosActualesDeLegajo(docId, doc){
  const instId = currentInstitucionId!=null ? currentInstitucionId : ((getInstUser()||instActual()||{}).id);
  const usr = (typeof USUARIOS!=='undefined'?USUARIOS:[]).find(u=>u &&
    ((u.docenteId===docId && u.institucionId===instId) ||
     (Array.isArray(u.instituciones) && u.instituciones.some(v=>v.institucionId===instId && v.docenteId===docId))));
  const base = {institucionId:instId, docenteId:docId,
    instituciones:[{institucionId:instId, docenteId:docId},
      ...((usr&&Array.isArray(usr.instituciones))?usr.instituciones.filter(v=>!(v.institucionId===instId&&v.docenteId===docId)):[])]};
  return bloquesServiciosActualesAgente(base, doc);
}
// Identidad (DNI / CUIL / nombre) de un usuario: de sus datos personales o,
// si no los tiene, de cualquier legajo vinculado en cualquier institución.
function identidadDeUsuario(u){
  const dp=(u&&u.datosPersonales)||{};
  let dni=_normDni(dp.dni), cuil=_normDni(dp.cuil);
  if(!dni && !cuil && u){
    const vinc=[...docenteInstituciones(u)];
    if(u.docenteId) vinc.push({institucionId:u.institucionId, docenteId:u.docenteId});
    vinc.some(v=>{
      const d=((INST_DATA[v.institucionId]||{}).docentes||[]).find(x=>x.id===v.docenteId);
      if(d){ dni=_normDni(d.dni); cuil=_normDni(d.cuil); }
      return dni||cuil;
    });
  }
  return {dni, cuil, nombre:(dp.apellido&&dp.nombres)?`${dp.apellido}, ${dp.nombres}`:((u&&u.nombre)||'')};
}
// Busca el legajo que un usuario ya tiene en una institución (data = INST_DATA[instId]):
// 1) vínculo explícito (user.instituciones), 2) mismo DNI o CUIL,
// 3) mismo nombre (sin importar comas, orden ni acentos) si hay UNA sola coincidencia.
function buscarLegajoExistenteDeUsuario(u, data, instId){
  if(!u || !data || !Array.isArray(data.docentes)) return null;
  const docs=data.docentes;
  const v=(Array.isArray(u.instituciones)?u.instituciones:[]).find(x=>x.institucionId===instId);
  if(v){ const d=docs.find(x=>x.id===v.docenteId); if(d) return d; }
  const id=identidadDeUsuario(u);
  if(id.dni||id.cuil){
    const d=docs.find(x=>(id.dni&&_normDni(x.dni)===id.dni)||(id.cuil&&_normDni(x.cuil)===id.cuil));
    if(d) return d;
  }
  const nn=_normNombrePersona(id.nombre);
  if(nn){
    const m=docs.filter(x=>_normNombrePersona(x.nombre)===nn);
    if(m.length===1) return m[0];
  }
  return null;
}
// Director/a y Secretario/a también son agentes con legajo, designación y licencias:
// se les asegura un registro en DB.docentes (vinculado por user.docenteId) para que
// "Mi Espacio" (Mi Legajo / Mis Designaciones / Mis Licencias) funcione igual que
// en los perfiles de docente y preceptor.
function asegurarRegistroDirectivo(){
  const u=currentUser;
  if(!u || !['director','secretario'].includes(u.rol) || !DB) return null;
  let doc = u.docenteId ? DB.docentes.find(d=>d.id===u.docenteId) : null;
  if(doc) return doc;
  // Antes de crear un legajo nuevo, buscar si el agente YA tiene uno en esta
  // institución (por vínculo, DNI/CUIL o nombre). Si no se hace, aparece un
  // legajo duplicado (sin CUIL) y sus designaciones no se ven en "Mi Legajo".
  const existente = buscarLegajoExistenteDeUsuario(u, DB, currentInstitucionId);
  if(existente){
    u.docenteId = existente.id;
    if(!existente.rolInstitucional) existente.rolInstitucional = u.rol;
    if(typeof guardarEstado==='function') guardarEstado();
    return existente;
  }
  const _nom=(u.nombre||'').trim();
  let apellido, nombres;
  if(_nom.includes(',')){ const [a,...r]=_nom.split(','); apellido=a.trim(); nombres=r.join(',').trim(); }
  else { const partes=_nom.split(/\s+/); apellido=partes[0]||''; nombres=partes.slice(1).join(' '); }
  const esDir = u.rol==='director';
  const cargo = esDir ? 'Director/a' : 'Secretario/a';
  const hoy = new Date().toISOString().split('T')[0];
  const dp = u.datosPersonales||{};
  doc = {
    id:uid(), apellido:dp.apellido||apellido, nombres:dp.nombres||nombres, nombre:u.nombre,
    dni:dp.dni||'', sexo:dp.sexo||'', cuil:dp.cuil||'', fechaNac:dp.fechaNac||'', lugarNac:dp.lugarNac||'',
    nacionalidad:dp.nacionalidad||'Argentina', estadoCivil:dp.estadoCivil||'', domicilio:dp.domicilio||'', telefono:dp.telefono||'',
    email:dp.email||u.email||'', materia:esDir?'Dirección':'Secretaría', estado:'activo', cargo, horas:0,
    fechaIngreso:'', tituloHab:'', institucionTit:'', añoEgreso:'', otrosTitulos:'', cursos:'', escalafon:'',
    cbu:'', banco:'', obs:'', rolInstitucional:u.rol,
    otrasInstituciones:[],
    antiguedad:{docente:{desde:''},noDocente:{años:0,meses:0,dias:0,obs:''},certServicio:{años:0,meses:0,dias:0,obs:'',desde:'',hasta:''}}
  };
  DB.docentes.push(doc);
  u.docenteId = doc.id;
  // Demo: los directivos precargados tienen su cargo directivo designado
  if([10,11].includes(u.id) && u.institucionId===1){
    const nroPlaza = esDir ? '00-0001' : '00-0002';
    if(!(DB.plazas||[]).some(p=>p.nroPlaza===nroPlaza)){
      DB.plazas.push({id:uid(), nroPlaza, materia:cargo, turno:'Mañana', nivel:'Secundario', horasCatedra:0, curso:'—', fechaCreacion:'2015-03-01', fechaCierre:'', tipoCierre:'permanente', estado:'activa', habilitada:true, obs:'Cargo directivo.'});
    }
    DB.designaciones.push({id:uid(), docenteId:doc.id, nroPlaza, cargo, caracter:'Titular', materia:cargo, curso:'—', horas:0, desde:'2020-03-01', hasta:'', estado:'activa', docenteTitularId:null, desigTitularId:null, modalidad:'Concurso'});
  }
  if(typeof guardarEstado==='function') guardarEstado();
  return doc;
}
// Institución elegida por el docente para Tomar Asistencia / Cargar Notas (se pide sólo si tiene más de una)
let docAcademicoInstId = null;
// HTML del selector de institución que se antepone al contenido de Asistencia/Notas
// (se re-inyecta en cada re-render parcial de esas pantallas para que no se pierda)
let academicoBannerHTML = '';
function renderSelectorInstAcademico(misInsts, activeId, seccion){
  const opts = misInsts.map(v=>{
    const inst = INSTITUCIONES.find(i=>i.id===v.institucionId);
    return `<option value="${v.institucionId}"${v.institucionId===activeId?' selected':''}>${inst?inst.nombre:'Institución '+v.institucionId}</option>`;
  }).join('');
  return `<div style="background:#ecfdf5;border:1px solid #6ee7b7;border-radius:10px;padding:12px 16px;margin-bottom:20px;display:flex;align-items:center;gap:12px;flex-wrap:wrap">
    <span style="font-size:13px;font-weight:700;color:#065f46">🏫 Institución para esta carga:</span>
    <select class="form-input" style="max-width:300px" onchange="cambiarInstAcademico(this.value,'${seccion}')">${opts}</select>
    <span style="font-size:12px;color:#065f46">Trabajás en ${misInsts.length} instituciones — elegí en cuál vas a cargar.</span>
  </div>`;
}
function cambiarInstAcademico(instId, seccion){
  docAcademicoInstId = parseInt(instId);
  navigate(seccion);
}

// Datos de la institución 1 (los existentes)
INST_DATA[1] = {
  docentes:[
    {id:1,apellido:"García",   nombres:"María",   nombre:"María García",   dni:"28.456.789",sexo:"F",cuil:"27-28456789-4",fechaNac:"1982-06-14",lugarNac:"Paraná, Entre Ríos",   nacionalidad:"Argentina",domicilio:"Belgrano 321, Federal",      telefono:"3456-111222",email:"mgarcia@escuela.edu.ar",  materia:"Matemática",estado:"activo",  cargo:"Profesor/a Titular",horas:20,fechaIngreso:"2015-03-01",tituloHab:"Prof. en Matemática — UNER",institucionTit:"UNER — Facultad de Ciencias de la Educación",añoEgreso:"2009",otrosTitulos:"Especialización en Educación Matemática (2018)",cursos:"Taller de Tecnología Educativa (2022); Capacitación en ABP (2023)",escalafon:"Categoría 7",cbu:"0720123400001234567890",banco:"Banco Entre Ríos",sindicato:"AGMER",nroAfiliacion:"AG-12345",grupoSang:"A+",obraSocial:"IOSPER",medico:"Dr. Fernández",alergias:"",medicamentos:"",discapacidad:"",docTitulo:true,docDNI:true,docFoto:true,docAntecedentes:true,obs:"Docente referente de matemática. A cargo del proyecto STEAM 2025.",
      otrasInstituciones:[
        {nombre:"Escuela Secundaria N°3 de Federal",cargo:"Profesor/a Adjunto",materia:"Matemática",horas:6,desde:"2022-03-01",hasta:"",estado:"activa"},
      ],
      antiguedad:{docente:{desde:"2015-03-01"},noDocente:{años:0,meses:0,dias:0,obs:""},certServicio:{años:1,meses:6,dias:0,obs:"ISFD Arienti — Cert. 2014",desde:"2013-03-01",hasta:"2014-08-31"}}},
    {id:2,apellido:"Pascual",  nombres:"Jorge",   nombre:"Jorge Pascual",  dni:"30.123.456",sexo:"M",cuil:"20-30123456-2",fechaNac:"1985-11-03",lugarNac:"Federal, Entre Ríos",   nacionalidad:"Argentina",domicilio:"Rivadavia 890, Federal",      telefono:"3456-222333",email:"jpascual@escuela.edu.ar", materia:"Lengua",    estado:"activo",  cargo:"Profesor/a Adjunto", horas:16,fechaIngreso:"2018-08-01",tituloHab:"Prof. en Lengua y Literatura — UNER",institucionTit:"UNER",añoEgreso:"2012",otrosTitulos:"",cursos:"Diplomatura en Escritura Académica (2021)",escalafon:"Categoría 6",cbu:"0720123400009876543210",banco:"Banco Nación",sindicato:"AGMER",nroAfiliacion:"AG-23456",grupoSang:"O+",obraSocial:"IOSPER",medico:"Dra. Ruiz",alergias:"Penicilina",medicamentos:"",discapacidad:"",docTitulo:true,docDNI:true,docFoto:false,docAntecedentes:true,obs:"",
      otrasInstituciones:[],
      antiguedad:{docente:{desde:"2018-08-01"},noDocente:{años:0,meses:0,dias:0,obs:""},certServicio:{años:0,meses:0,dias:0,obs:"",desde:"",hasta:""}}},
    {id:3,apellido:"Rodríguez",nombres:"Ana",     nombre:"Ana Rodríguez",  dni:"25.789.012",sexo:"F",cuil:"27-25789012-7",fechaNac:"1978-03-22",lugarNac:"Concordia, Entre Ríos",nacionalidad:"Argentina",domicilio:"San Martín 456, Federal",    telefono:"3456-333444",email:"arodriguez@escuela.edu.ar",materia:"Historia",  estado:"activo",  cargo:"Profesor/a Titular",horas:18,fechaIngreso:"2012-03-01",tituloHab:"Prof. en Historia — UNER",institucionTit:"UNER",añoEgreso:"2004",otrosTitulos:"Lic. en Historia (2006)",cursos:"Jornadas de Historia Regional (2022); Seminario en Historiografía (2020)",escalafon:"Categoría 9",cbu:"0720123400005555555555",banco:"Banco Galicia",sindicato:"",nroAfiliacion:"",grupoSang:"B+",obraSocial:"OSDE",medico:"Dr. Vega",alergias:"Aspirina",medicamentos:"",discapacidad:"",docTitulo:true,docDNI:true,docFoto:true,docAntecedentes:true,obs:"Coordinadora del área de Ciencias Sociales.",
      otrasInstituciones:[
        {nombre:"ISFD Dr. Luis Arienti — Federal",cargo:"Profesor/a Titular",materia:"Historia Social de la Educación",horas:8,desde:"2019-08-01",hasta:"",estado:"activa"},
        {nombre:"Escuela Secundaria N°5 de Federal",cargo:"Profesor/a Adjunto",materia:"Formación Ética",horas:4,desde:"2021-03-01",hasta:"2023-12-31",estado:"finalizada"},
      ],
      antiguedad:{docente:{desde:"2012-03-01"},noDocente:{años:2,meses:0,dias:0,obs:"Aux. administrativo — DDE Federal (2009-2011)"},certServicio:{años:3,meses:0,dias:0,obs:"Esc. Sec. N°2 Concordia — Cert. 2011",desde:"2009-03-01",hasta:"2011-12-31"}}},
    {id:4,apellido:"Méndez",   nombres:"Carlos",  nombre:"Carlos Méndez",  dni:"33.456.123",sexo:"M",cuil:"20-33456123-9",fechaNac:"1990-09-17",lugarNac:"Paraná, Entre Ríos",   nacionalidad:"Argentina",domicilio:"Mitre 234, Federal",          telefono:"3456-444555",email:"cmendez@escuela.edu.ar",  materia:"Física",    estado:"baja",    cargo:"Profesor/a Adjunto", horas:0, fechaIngreso:"2020-03-01",tituloHab:"Prof. en Física — UTN",institucionTit:"UTN Paraná",añoEgreso:"2015",otrosTitulos:"",cursos:"",escalafon:"Categoría 5",cbu:"",banco:"",sindicato:"",nroAfiliacion:"",grupoSang:"AB-",obraSocial:"",medico:"",alergias:"",medicamentos:"",discapacidad:"",docTitulo:true,docDNI:true,docFoto:false,docAntecedentes:false,obs:"Baja definitiva desde 2024-03-01.",
      otrasInstituciones:[],
      antiguedad:{docente:{desde:"2020-03-01"},noDocente:{años:0,meses:0,dias:0,obs:""},certServicio:{años:0,meses:0,dias:0,obs:"",desde:"",hasta:""}}},
    {id:5,apellido:"Fernández",nombres:"Lucía",   nombre:"Lucía Fernández",dni:"27.890.345",cuil:"27-27890345-1",fechaNac:"1983-12-05",lugarNac:"Federal, Entre Ríos",   nacionalidad:"Argentina",domicilio:"Córdoba 678, Federal",        telefono:"3456-555666",email:"lfernandez@escuela.edu.ar",materia:"Química",   estado:"licencia",cargo:"Profesor/a Titular",horas:14,fechaIngreso:"2016-08-01",tituloHab:"Prof. en Química — UNER",institucionTit:"UNER",añoEgreso:"2008",otrosTitulos:"Lic. en Bioquímica (UADER, 2010)",cursos:"Curso de Seguridad en Laboratorio (2021)",escalafon:"Categoría 7",cbu:"0720123400007777777777",banco:"Banco Entre Ríos",sindicato:"AGMER",nroAfiliacion:"AG-34567",grupoSang:"O-",obraSocial:"IOSPER",medico:"Dra. López",alergias:"",medicamentos:"",discapacidad:"",docTitulo:true,docDNI:true,docFoto:true,docAntecedentes:true,obs:"En licencia médica desde 01/07/2025. Cubierta por Jorge Pascual (STF).",
      otrasInstituciones:[],
      antiguedad:{docente:{desde:"2016-08-01"},noDocente:{años:0,meses:0,dias:0,obs:""},certServicio:{años:2,meses:3,dias:0,obs:"Escuela Sec. N°4 Federal — Cert. 2016",desde:"2014-05-01",hasta:"2016-07-31"}}},
  ],
  alumnos:[
    {id:1,nombre:"Juan Pérez",      apellido:"Pérez",    nombres:"Juan",         dni:"45.123.456",cuil:"20-45123456-3",curso:"3°A",estado:"activo",fechaNac:"2008-05-15",lugarNac:"Paraná, Entre Ríos",nacionalidad:"Argentina",domicilio:"Av. Rivadavia 450, Federal",telefono:"3456-123456",email:"jperez@alumno.edu.ar",  padre:"Roberto Pérez",madre:"Marta Suárez",tutor:"Roberto Pérez",telTutor:"3456-654321",emailTutor:"rperez@gmail.com",grupoSang:"A+",obraSocial:"IOMA",medico:"Dr. López",alergias:"Penicilina",medicamentos:"",discapacidad:"",escuelaAnterior:"Escuela Primaria N°5",añoIngreso:"2022",repitencias:0,docDNI:true,docPartida:true,docVacunas:true,docFoto:true,obs:"Buen rendimiento general. Requiere apoyo en Física."},
    {id:2,nombre:"Laura López",     apellido:"López",    nombres:"Laura",        dni:"45.234.567",cuil:"27-45234567-1",curso:"3°A",estado:"activo",fechaNac:"2008-09-22",lugarNac:"Federal, Entre Ríos",  nacionalidad:"Argentina",domicilio:"San Martín 123, Federal",          telefono:"3456-234567",email:"llopez@alumno.edu.ar",   padre:"Pedro López",madre:"Silvia Romero",tutor:"Silvia López",telTutor:"3456-345678",emailTutor:"slopez@gmail.com",grupoSang:"O+",obraSocial:"OSDE",medico:"Dra. Martínez",alergias:"",medicamentos:"",discapacidad:"",escuelaAnterior:"Escuela Primaria N°3",añoIngreso:"2022",repitencias:0,docDNI:true,docPartida:true,docVacunas:false,docFoto:true,obs:"Alumna destacada. Representante de curso."},
    {id:3,nombre:"Tomás Gómez",     apellido:"Gómez",   nombres:"Tomás",        dni:"45.345.678",cuil:"20-45345678-9",curso:"3°A",estado:"activo",fechaNac:"2009-01-10",lugarNac:"Concordia, Entre Ríos", nacionalidad:"Argentina",domicilio:"Entre Ríos 789, Federal",          telefono:"3456-345678",email:"tgomez@alumno.edu.ar",   padre:"Pedro Gómez",madre:"Rosa Acuña",   tutor:"Pedro Gómez",   telTutor:"3456-456789",emailTutor:"pgomez@gmail.com",grupoSang:"B+",obraSocial:"",medico:"",alergias:"Polen",medicamentos:"Antihistamínico (primavera)",discapacidad:"",escuelaAnterior:"Escuela Primaria N°1",añoIngreso:"2022",repitencias:1,docDNI:true,docPartida:false,docVacunas:true,docFoto:false,obs:"Repitió 2° año en 2023. En seguimiento pedagógico."},
    {id:4,nombre:"Sofía Martínez",  apellido:"Martínez",nombres:"Sofía",        dni:"45.456.789",cuil:"27-45456789-4",curso:"4°B",estado:"activo",fechaNac:"2007-11-03",lugarNac:"Federal, Entre Ríos",  nacionalidad:"Argentina",domicilio:"Córdoba 234, Federal",            telefono:"3456-456789",email:"smartinez@alumno.edu.ar",padre:"Hugo Martínez",madre:"Elena Ruiz",  tutor:"Elena Martínez",telTutor:"3456-567890",emailTutor:"emartinez@gmail.com",grupoSang:"AB+",obraSocial:"Swiss Medical",medico:"Dr. Vega",alergias:"",medicamentos:"",discapacidad:"",escuelaAnterior:"Escuela Primaria N°7",añoIngreso:"2021",repitencias:0,docDNI:true,docPartida:true,docVacunas:true,docFoto:true,obs:""},
    {id:5,nombre:"Facundo Torres",  apellido:"Torres",  nombres:"Facundo",      dni:"46.567.890",cuil:"20-46567890-7",curso:"4°B",estado:"activo",fechaNac:"2007-07-19",lugarNac:"Chajarí, Entre Ríos",  nacionalidad:"Argentina",domicilio:"Belgrano 567, Federal",            telefono:"3456-567890",email:"ftorres@alumno.edu.ar",  padre:"Mario Torres",madre:"Claudia Paz",  tutor:"Mario Torres",  telTutor:"3456-678901",emailTutor:"mtorres@gmail.com",grupoSang:"O-",obraSocial:"PAMI",medico:"Dr. Ramírez",alergias:"",medicamentos:"Broncodilatador (asma leve)",discapacidad:"Asma leve certificada",escuelaAnterior:"Escuela Primaria N°4",añoIngreso:"2021",repitencias:0,docDNI:true,docPartida:true,docVacunas:true,docFoto:false,obs:"Presenta certificado médico por asma. Exento de Educación Física intensa."},
    {id:6,nombre:"Valentina Cruz",  apellido:"Cruz",    nombres:"Valentina",    dni:"46.678.901",cuil:"27-46678901-2",curso:"5°A",estado:"activo",fechaNac:"2006-03-28",lugarNac:"Paraná, Entre Ríos",  nacionalidad:"Argentina",domicilio:"Mitre 890, Federal",               telefono:"3456-678901",email:"vcruz@alumno.edu.ar",    padre:"Gustavo Cruz",madre:"Nora Acosta", tutor:"Nora Cruz",     telTutor:"3456-789012",emailTutor:"ncruz@gmail.com",grupoSang:"A-",obraSocial:"OSDE",medico:"Dra. Fernández",alergias:"Látex",medicamentos:"",discapacidad:"",escuelaAnterior:"Escuela Primaria N°2",añoIngreso:"2020",repitencias:0,docDNI:true,docPartida:true,docVacunas:true,docFoto:true,obs:"Postulante a abanderada 2026. Sin novedades."},
  ],
  cursos:[
    {id:1,nombre:"3°A",año:3,division:"A",turno:"Mañana",docenteJefeId:1},
    {id:2,nombre:"4°B",año:4,division:"B",turno:"Tarde", docenteJefeId:2},
    {id:3,nombre:"5°A",año:5,division:"A",turno:"Mañana",docenteJefeId:3},
  ],
  notas:[
    {id:1, alumnoId:1,materia:"Matemática",bimestre:1,nota:7},
    {id:2, alumnoId:1,materia:"Matemática",bimestre:2,nota:8},
    {id:3, alumnoId:1,materia:"Lengua",    bimestre:1,nota:9},
    {id:4, alumnoId:1,materia:"Lengua",    bimestre:2,nota:8},
    {id:5, alumnoId:1,materia:"Historia",  bimestre:1,nota:6},
    {id:6, alumnoId:1,materia:"Historia",  bimestre:2,nota:7},
    {id:7, alumnoId:1,materia:"Física",    bimestre:1,nota:5},
    {id:8, alumnoId:1,materia:"Química",   bimestre:1,nota:8},
    {id:9, alumnoId:2,materia:"Matemática",bimestre:1,nota:10},
    {id:10,alumnoId:2,materia:"Matemática",bimestre:2,nota:9},
    {id:11,alumnoId:2,materia:"Lengua",    bimestre:1,nota:8},
    {id:12,alumnoId:2,materia:"Historia",  bimestre:1,nota:9},
  ],
  asistencias:[
    {id:1, alumnoId:1,fecha:"2025-08-04",estado:"presente"},
    {id:2, alumnoId:1,fecha:"2025-08-05",estado:"presente"},
    {id:3, alumnoId:1,fecha:"2025-08-06",estado:"ausente"},
    {id:4, alumnoId:1,fecha:"2025-08-07",estado:"presente"},
    {id:5, alumnoId:1,fecha:"2025-08-08",estado:"tardanza"},
    {id:6, alumnoId:1,fecha:"2025-08-11",estado:"presente"},
    {id:7, alumnoId:1,fecha:"2025-08-12",estado:"presente"},
    {id:8, alumnoId:1,fecha:"2025-08-13",estado:"ausente"},
    {id:9, alumnoId:2,fecha:"2025-08-04",estado:"presente"},
    {id:10,alumnoId:2,fecha:"2025-08-05",estado:"presente"},
    {id:11,alumnoId:2,fecha:"2025-08-06",estado:"presente"},
    {id:12,alumnoId:2,fecha:"2025-08-07",estado:"presente"},
    {id:13,alumnoId:2,fecha:"2025-08-08",estado:"presente"},
  ],
  licencias:[
    {id:1, docenteId:5,tipo:"Médica",                    desde:"2025-07-01",hasta:"2025-08-31",motivo:"Cirugía programada",                        nroExp:"LA3456-00001-2025",estado:"aprobada",  plazaId:3},
    {id:2, docenteId:2,tipo:"Particular",                desde:"2025-08-15",hasta:"2025-08-17",motivo:"Trámite personal",                          nroExp:"LA3456-00002-2025",estado:"pendiente", plazaId:null},
    {id:3, docenteId:1,tipo:"Capacitación",              desde:"2025-09-10",hasta:"2025-09-12",motivo:"Curso actualización",                       nroExp:"LA3456-00003-2025",estado:"aprobada",  plazaId:null},
    {id:4, docenteId:4,tipo:"Enf. Corto Tratamiento",    desde:"2023-04-08",hasta:"2023-04-08",motivo:"D CS 5923 12A - Enf. Corto Tratamiento",   nroExp:"LA3456-00006-2023",estado:"aprobada",  plazaId:null},
    {id:5, docenteId:4,tipo:"Atención Grupo Familiar",   desde:"2023-07-29",hasta:"2023-07-29",motivo:"D CS 5923 14 - Atención del grupo Familiar",nroExp:"LA3456-00008-2023",estado:"aprobada",  plazaId:null},
    {id:6, docenteId:4,tipo:"Razones Personales c/sueldo",desde:"2023-10-19",hasta:"2023-10-19",motivo:"D CS 5923 16I - Razones Personales",      nroExp:"LA3456-00011-2023",estado:"aprobada",  plazaId:null},
    {id:7, docenteId:5,tipo:"Enf. Corto Tratamiento",    desde:"2022-05-10",hasta:"2022-05-12",motivo:"D CS 5923 12A - Enf. Corto Tratamiento",   nroExp:"LA3456-00004-2022",estado:"aprobada",  plazaId:null},
    {id:8, docenteId:3,tipo:"Médica",                    desde:"2023-03-15",hasta:"2023-06-30",motivo:"Reposo por intervención quirúrgica",         nroExp:"LA3456-00005-2023",estado:"aprobada",  plazaId:2},
    {id:9, preceptorId:2,tipo:"Particular",               desde:"2025-12-01",hasta:"2025-12-03",motivo:"Trámite personal",                          nroExp:"LA3456-00009-2025",estado:"pendiente"},
  ],
  plazas:[
    {id:1, nroPlaza:"01-0234", materia:"Matemática",          turno:"Mañana",   nivel:"Secundario", horasCatedra:5, curso:"3°A", fechaCreacion:"2015-03-01", fechaCierre:"",           tipoCierre:"permanente",   estado:"activa",  habilitada:true, obs:"Plaza Titular. Ocupada actualmente."},
    {id:2, nroPlaza:"01-0235", materia:"Matemática",          turno:"Tarde",    nivel:"Secundario", horasCatedra:5, curso:"4°B", fechaCreacion:"2019-03-01", fechaCierre:"2025-12-31", tipoCierre:"fecha_limite", estado:"activa",  habilitada:true, obs:"Plaza interina. Vence fin del ciclo lectivo 2025."},
    {id:3, nroPlaza:"02-0118", materia:"Lengua y Literatura", turno:"Mañana",   nivel:"Secundario", horasCatedra:4, curso:"3°A", fechaCreacion:"2020-03-01", fechaCierre:"",           tipoCierre:"permanente",   estado:"activa",  habilitada:true, obs:"Titular en licencia médica. Cubierta por STF."},
    {id:4, nroPlaza:"03-0056", materia:"Historia",            turno:"Mañana",   nivel:"Secundario", horasCatedra:4, curso:"5°A", fechaCreacion:"2012-03-01", fechaCierre:"",           tipoCierre:"permanente",   estado:"activa",  habilitada:true, obs:""},
    {id:5, nroPlaza:"04-0022", materia:"Educación Física",    turno:"Rotativo", nivel:"Secundario", horasCatedra:3, curso:"3°A", fechaCreacion:"2018-08-01", fechaCierre:"2024-12-31", tipoCierre:"fecha_limite", estado:"cerrada", habilitada:false,obs:"Cerrada por reestructuración de horas en 2024."},
    {id:6, nroPlaza:"05-0091", materia:"Inglés",              turno:"Tarde",    nivel:"Secundario", horasCatedra:3, curso:"4°B", fechaCreacion:"2021-03-01", fechaCierre:"",           tipoCierre:"sin_cierre",   estado:"activa",  habilitada:true, obs:"Plaza sin fecha de cierre definida."},
    {id:7, nroPlaza:"06-0100", materia:"Preceptoría",         turno:"Mañana",   nivel:"Secundario", horasCatedra:0, curso:"3°A / 4°B", fechaCreacion:"2019-03-01", fechaCierre:"",         tipoCierre:"permanente",   estado:"activa",  habilitada:true, obs:"Plaza de Preceptoría — Turno Mañana."},
  ],
  solicitudesPlaza:[
    {id:1, materia:"Química", turno:"Mañana", nivel:"Secundario", horasCatedra:4, curso:"4°A", motivo:"Se necesita cubrir el espacio curricular de Química en 4°A, actualmente sin docente asignado.", solicitadoPor:"Marcelo Ibarra", solicitadoPorRol:"director", fecha:"2025-11-10", estado:"pendiente", respuesta:"", fechaRespuesta:"", plazaCreadaId:null},
  ],
  traslados:[], permutas:[], bajasTramite:[], certificacionesMedicas:[], antecedentesAgente:[],
  designaciones:[
    // ── ACTIVAS ──
    {id:1,  docenteId:1,nroPlaza:"01-0234",cargo:"Profesor/a Titular",caracter:"Cargo Vacante",materia:"Matemática",curso:"3°A",horas:5,desde:"2025-03-01",hasta:"",           estado:"activa",    docenteTitularId:null, desigTitularId:null, modalidad:"Concurso"},
    // Interino en 01-0235: vence 2025-12-31 → pendiente reintegro (hoy es 2026)
    {id:2,  docenteId:1,nroPlaza:"01-0235",cargo:"Profesor/a Titular",caracter:"Interino",     materia:"Matemática",curso:"4°B",horas:5,desde:"2025-03-01",hasta:"2025-12-31", estado:"activa",    docenteTitularId:null, desigTitularId:null, modalidad:"Listado"},
    // STF de Jorge Pascual reemplazando a Lucía Fernández (plaza 02-0118) — vence 2025-08-31 → pendiente reintegro
    {id:3,  docenteId:2,nroPlaza:"02-0118",cargo:"Profesor/a Adjunto", caracter:"STF",          materia:"Lengua",    curso:"3°A",horas:4,desde:"2025-03-01",hasta:"2025-08-31", estado:"activa",    docenteTitularId:5,    desigTitularId:10, modalidad:"Listado"},
    {id:4,  docenteId:3,nroPlaza:"03-0056",cargo:"Profesor/a Titular",caracter:"Cargo Vacante",materia:"Historia",  curso:"5°A",horas:4,desde:"2025-03-01",hasta:"",           estado:"activa",    docenteTitularId:null, desigTitularId:null, modalidad:"Concurso"},
    // ── HISTÓRICAS plaza 01-0234 ──
    {id:5,  docenteId:4,nroPlaza:"01-0234",cargo:"Profesor/a Suplente",caracter:"STF",          materia:"Matemática",curso:"3°A",horas:5,desde:"2023-03-01",hasta:"2024-02-28", estado:"inactiva",  docenteTitularId:null, desigTitularId:null, modalidad:"Listado"},
    {id:6,  docenteId:5,nroPlaza:"01-0234",cargo:"Profesor/a Suplente",caracter:"Interino",     materia:"Matemática",curso:"3°A",horas:5,desde:"2022-04-01",hasta:"2023-02-28", estado:"inactiva",  docenteTitularId:null, desigTitularId:null, modalidad:"Listado"},
    // ── HISTÓRICAS plaza 02-0118 ──
    {id:7,  docenteId:5,nroPlaza:"02-0118",cargo:"Profesor/a Adjunto", caracter:"Interino",     materia:"Lengua",    curso:"3°A",horas:4,desde:"2024-03-01",hasta:"2025-02-28", estado:"inactiva",  docenteTitularId:null, desigTitularId:null, modalidad:"Listado"},
    {id:8,  docenteId:3,nroPlaza:"02-0118",cargo:"Profesor/a Adjunto", caracter:"STF",          materia:"Lengua",    curso:"3°A",horas:4,desde:"2022-08-01",hasta:"2024-02-29", estado:"inactiva",  docenteTitularId:null, desigTitularId:null, modalidad:"Listado"},
    // ── HISTÓRICAS plaza 03-0056 ──
    {id:9,  docenteId:1,nroPlaza:"03-0056",cargo:"Profesor/a Titular",caracter:"Interino",     materia:"Historia",  curso:"5°A",horas:4,desde:"2023-03-01",hasta:"2024-12-31", estado:"inactiva",  docenteTitularId:null, desigTitularId:null, modalidad:"Listado"},
    // ── Designación TITULAR suspendida de Lucía Fernández (02-0118) — en licencia ──
    {id:10, docenteId:5,nroPlaza:"02-0118",cargo:"Profesor/a Titular",caracter:"Cargo Vacante",materia:"Lengua",    curso:"3°A",horas:4,desde:"2020-03-01",hasta:"",           estado:"licencia",  docenteTitularId:null, desigTitularId:null, modalidad:"Concurso"},
  ],
  reintegros:[
    // historial de reintegros ejecutados (ejemplo)
    {id:1, docenteId:5, nroPlaza:"01-0234", desigSTFId:6, fecha:"2023-02-28", obs:"Fin de período interino. Retorno automático.", ejecutadoPor:"admin"},
  ],
  conceptosPeriodo:[
    // María García (docenteId:1)
    {id:1, docenteId:1, ciclo:"2025", tipo:"Concepto Anual",  calificacion:"Muy Bueno", texto:"Desempeño sobresaliente. Cumplimiento estricto de horarios, excelente relación con alumnos y colegas. Participación activa en proyectos institucionales (STEAM).", fecha:"2025-11-30", registradoPor:"admin", firmado:true},
    {id:2, docenteId:1, ciclo:"2024", tipo:"Concepto Anual",  calificacion:"Muy Bueno", texto:"Muy buen desempeño en el ciclo lectivo 2024. Actualizó sus prácticas pedagógicas e incorporó tecnología al aula.",                                              fecha:"2024-11-28", registradoPor:"admin", firmado:true},
    {id:3, docenteId:1, ciclo:"2025", tipo:"Distinción",      calificacion:"",           texto:"Se le otorga reconocimiento por su participación como tutora del proyecto de robótica escolar, obteniendo el primer puesto en el torneo provincial.",             fecha:"2025-09-15", registradoPor:"admin", firmado:false},
    // Jorge Pascual (docenteId:2)
    {id:4, docenteId:2, ciclo:"2025", tipo:"Concepto Anual",  calificacion:"Bueno",      texto:"Buen desempeño general. Se recomienda reforzar puntualidad en la entrega de planificaciones. Buena relación con el alumnado.",                                   fecha:"2025-11-30", registradoPor:"admin", firmado:true},
    {id:5, docenteId:2, ciclo:"2024", tipo:"Observación",     calificacion:"",           texto:"Observación de clase realizada el 12/08/2024. Se observó una dinámica áulica adecuada. Se sugiere variar las estrategias de evaluación.",                        fecha:"2024-08-12", registradoPor:"admin", firmado:true},
    // Ana Rodríguez (docenteId:3)
    {id:6, docenteId:3, ciclo:"2025", tipo:"Concepto Anual",  calificacion:"Muy Bueno", texto:"Coordinadora del área de Ciencias Sociales con excelente desempeño. Formó e implementó el proyecto de historia local con muy buenos resultados.",                 fecha:"2025-11-30", registradoPor:"admin", firmado:true},
    // Lucía Fernández (docenteId:5)
    {id:7, docenteId:5, ciclo:"2024", tipo:"Concepto Anual",  calificacion:"Bueno",      texto:"Buen desempeño durante el ciclo lectivo 2024. En el presente ciclo 2025 se encuentra en uso de licencia médica (desde 01/07/2025).",                            fecha:"2024-11-29", registradoPor:"admin", firmado:true},
  ],
  preceptores:[
    {id:1, nombre:"Daniela Suárez", apellido:"Suárez", nombres:"Daniela", dni:"31.234.567", cuil:"27-31234567-5", sexo:"F",
     fechaNac:"1988-04-12", lugarNac:"Federal, Entre Ríos", nacionalidad:"Argentina",
     domicilio:"Urquiza 210, Federal", telefono:"3456-777888", email:"dsuarez@escuela.edu.ar",
     cursos:["3°A","4°B"], turno:"Mañana", estado:"activo", nroPlaza:"06-0100", docenteId:null,
     fechaIngreso:"2016-03-01", tituloHab:"Bachiller con orientación en Gestión — perfeccionamiento en Preceptoría",
     institucionTit:"ISFD Dr. Luis Arienti", añoEgreso:"2015", otrosTitulos:"Curso de Mediación Escolar (2019)",
     capacitaciones:"Jornadas de Convivencia Escolar (2022); Curso de Primeros Auxilios (2023)",
     escalafon:"Categoría 4", cbu:"0720123400001112223334", banco:"Banco Entre Ríos", sindicato:"AGMER", nroAfiliacion:"AG-45678",
     grupoSang:"A+", obraSocial:"IOSPER", medico:"Dra. Ibarra", alergias:"", medicamentos:"", discapacidad:"",
     docTitulo:true, docDNI:true, docFoto:true, docAntecedentes:true, obs:"Referente de convivencia del turno mañana."},
    {id:2, nombre:"Esteban Mora", apellido:"Mora", nombres:"Esteban", dni:"29.876.543", cuil:"20-29876543-8", sexo:"M",
     fechaNac:"1984-09-05", lugarNac:"Federal, Entre Ríos", nacionalidad:"Argentina",
     domicilio:"Sarmiento 455, Federal", telefono:"3456-888999", email:"emora@escuela.edu.ar",
     cursos:["5°A"], turno:"Tarde", estado:"activo", nroPlaza:null, docenteId:null,
     fechaIngreso:"2019-08-01", tituloHab:"Técnico en Administración", institucionTit:"UTN Paraná", añoEgreso:"2013",
     otrosTitulos:"", capacitaciones:"Operador Informático Avanzado (2021)",
     escalafon:"Categoría 3", cbu:"", banco:"", sindicato:"AGMER", nroAfiliacion:"AG-56789",
     grupoSang:"O+", obraSocial:"IOSPER", medico:"", alergias:"", medicamentos:"", discapacidad:"",
     docTitulo:true, docDNI:true, docFoto:false, docAntecedentes:false, obs:""},
  ],
  justificaciones:[
    {id:1, alumnoId:1, fecha:"2025-08-06", motivo:"Turno médico — certificado adjunto", tipo:"Médica", estado:"aprobada", obs:"Presentó certificado médico"},
    {id:2, alumnoId:1, fecha:"2025-08-13", motivo:"Viaje familiar", tipo:"Particular", estado:"pendiente", obs:""},
  ],
  comunicados:[
    {id:1, preceptorId:1, curso:"3°A", asunto:"Reunión de padres", texto:"Se convoca a reunión el viernes 15/08 a las 17:00 hs.", fecha:"2025-08-01", estado:"enviado"},
    {id:2, preceptorId:1, curso:"4°B", asunto:"Alerta de inasistencias", texto:"Recordamos que el 25% de faltas implica pérdida de regularidad.", fecha:"2025-08-05", estado:"enviado"},
  ],
  notificaciones:[
    // María García (docenteId:1)
    {id:1, docenteId:1, tipo:"alta_desig",    icono:"📌", prioridad:"alta",  titulo:"Nueva designación asignada",         mensaje:"Fuiste designada como Profesor/a Titular en Matemática — 3°A (Plaza 01-0234, Cargo Vacante) a partir del 01/03/2025.",                     fecha:"2025-03-01",hora:"08:00",leida:true},
    {id:2, docenteId:1, tipo:"alta_desig",    icono:"📌", prioridad:"alta",  titulo:"Nueva designación asignada",         mensaje:"Fuiste designada como Profesor/a Titular en Matemática — 4°B (Plaza 01-0235, Interino) a partir del 01/03/2025 hasta el 31/12/2025.", fecha:"2025-03-01",hora:"08:05",leida:true},
    {id:3, docenteId:1, tipo:"lic_aprobada",  icono:"✅", prioridad:"alta",  titulo:"Licencia aprobada",                  mensaje:"Tu solicitud de Licencia por Capacitación fue aprobada. Período: del 10/09/2025 al 12/09/2025. Exp.: LA3456-00003-2025.",                fecha:"2025-09-08",hora:"14:22",leida:false},
    // Jorge Pascual (docenteId:2)
    {id:4, docenteId:2, tipo:"alta_desig",    icono:"📌", prioridad:"alta",  titulo:"Nueva designación — STF",            mensaje:"Fuiste designado/a como STF (Suplente por Titular con Funciones) en Lengua — 3°A (Plaza 02-0118) desde el 01/03/2025 hasta el 31/08/2025, reemplazando a Lucía Fernández.", fecha:"2025-03-01",hora:"08:10",leida:true},
    {id:5, docenteId:2, tipo:"lic_rechazada", icono:"❌", prioridad:"alta",  titulo:"Licencia rechazada",                 mensaje:"Tu solicitud de Licencia Particular (del 15/08 al 17/08/2025) fue rechazada por la dirección. Motivo: sin cobertura disponible.",          fecha:"2025-08-12",hora:"10:45",leida:false},
    {id:6, docenteId:2, tipo:"mod_desig",     icono:"✏️", prioridad:"media", titulo:"Modificación en tu designación",    mensaje:"Se registró una modificación en tu designación en Plaza 02-0118: la fecha de finalización se actualizó al 31/08/2025.",                    fecha:"2025-07-15",hora:"11:30",leida:true},
    // Lucía Fernández (docenteId:5)
    {id:7, docenteId:5, tipo:"lic_aprobada",  icono:"✅", prioridad:"alta",  titulo:"Licencia aprobada",                  mensaje:"Tu solicitud de Licencia Médica fue aprobada. Período: del 01/07/2025 al 31/08/2025. Exp.: LA3456-00001-2025. Tu plaza queda cubierta por Jorge Pascual (STF).", fecha:"2025-06-28",hora:"09:15",leida:true},
    {id:8, docenteId:5, tipo:"baja_horas",    icono:"⏱️", prioridad:"media", titulo:"Modificación de horas cátedra",     mensaje:"Tus horas cátedra en Plaza 02-0118 fueron actualizadas a 14 hs/sem. Si tenés alguna consulta, contactá a la secretaría.",                   fecha:"2025-02-20",hora:"16:00",leida:true},
  ],
};

// Datos de la institución 2 — Escuela Secundaria N°3 de Federal
// (mismo docente, María García, con un cargo adicional acá)
INST_DATA[2] = {
  docentes:[
    {id:501,apellido:"García",nombres:"María",nombre:"María García",dni:"28.456.789",cuil:"27-28456789-4",fechaNac:"1982-06-14",lugarNac:"Paraná, Entre Ríos",nacionalidad:"Argentina",domicilio:"Belgrano 321, Federal",telefono:"3456-111222",email:"mgarcia@escuela.edu.ar",materia:"Matemática",estado:"activo",cargo:"Profesor/a Adjunto",horas:6,fechaIngreso:"2022-03-01",tituloHab:"Prof. en Matemática — UNER",institucionTit:"UNER — Facultad de Ciencias de la Educación",añoEgreso:"2009",otrosTitulos:"",cursos:"",escalafon:"Categoría 6",cbu:"",banco:"",sindicato:"AGMER",nroAfiliacion:"AG-12345",grupoSang:"A+",obraSocial:"IOSPER",medico:"",alergias:"",medicamentos:"",discapacidad:"",docTitulo:true,docDNI:true,docFoto:true,docAntecedentes:true,obs:"Cargo adicional en esta institución.",
      otrasInstituciones:[],
      antiguedad:{docente:{desde:"2022-03-01"},noDocente:{años:0,meses:0,dias:0,obs:""},certServicio:{años:0,meses:0,dias:0,obs:"",desde:"",hasta:""}}},
  ],
  alumnos:[
    {id:501,nombre:"Ignacio Ledesma",apellido:"Ledesma",nombres:"Ignacio",dni:"46.789.012",cuil:"20-46789012-3",curso:"1°A",estado:"activo",fechaNac:"2010-04-12",lugarNac:"Federal, Entre Ríos",nacionalidad:"Argentina",domicilio:"Urquiza 300, Federal",telefono:"",email:"iledesma@alumno.edu.ar",padre:"Marcos Ledesma",madre:"Julia Paz",tutor:"Marcos Ledesma",telTutor:"3456-777888",emailTutor:"mledesma@gmail.com",grupoSang:"",obraSocial:"",medico:"",alergias:"",medicamentos:"",discapacidad:"",escuelaAnterior:"",añoIngreso:"2024",repitencias:0,docDNI:true,docPartida:true,docVacunas:true,docFoto:false,obs:""},
    {id:502,nombre:"Camila Rojas",apellido:"Rojas",nombres:"Camila",dni:"46.890.123",cuil:"27-46890123-5",curso:"1°A",estado:"activo",fechaNac:"2010-08-30",lugarNac:"Federal, Entre Ríos",nacionalidad:"Argentina",domicilio:"Urquiza 410, Federal",telefono:"",email:"crojas@alumno.edu.ar",padre:"Diego Rojas",madre:"Paula Núñez",tutor:"Paula Rojas",telTutor:"3456-888999",emailTutor:"projas@gmail.com",grupoSang:"",obraSocial:"",medico:"",alergias:"",medicamentos:"",discapacidad:"",escuelaAnterior:"",añoIngreso:"2024",repitencias:0,docDNI:true,docPartida:true,docVacunas:true,docFoto:false,obs:""},
  ],
  cursos:[
    {id:501,nombre:"1°A",año:1,division:"A",turno:"Tarde",docenteJefeId:501},
  ],
  notas:[],
  asistencias:[],
  licencias:[],
  designaciones:[
    {id:501,docenteId:501,nroPlaza:"09-0011",cargo:"Profesor/a Adjunto",caracter:"Interino",materia:"Matemática",curso:"1°A",horas:6,desde:"2022-03-01",hasta:"",estado:"activa",docenteTitularId:null,desigTitularId:null,modalidad:"Listado"},
  ],
  plazas:[
    {id:501,nroPlaza:"09-0011",materia:"Matemática",turno:"Tarde",nivel:"Secundario",horasCatedra:6,curso:"1°A",fechaCreacion:"2022-03-01",fechaCierre:"",tipoCierre:"permanente",estado:"activa",habilitada:true,obs:""},
  ],
  solicitudesPlaza:[],
  preceptores:[],
  notificaciones:[],
  reintegros:[],
  conceptosPeriodo:[],
  justificaciones:[],
  comunicados:[],
  traslados:[], permutas:[], bajasTramite:[], certificacionesMedicas:[], antecedentesAgente:[],
};

// DB always points to the active institution's data
let DB = INST_DATA[1];

// ─── Snapshot para reinicio del sistema ─────────────────────
// Se captura una sola vez al cargar la página
const RESET_SNAPSHOT = {
  INST_DATA_1:   JSON.parse(JSON.stringify(INST_DATA[1])),
  USUARIOS:      JSON.parse(JSON.stringify(USUARIOS)),
  INSTITUCIONES: JSON.parse(JSON.stringify(INSTITUCIONES)),
};

let currentUser = null;
let currentSection = "";
let asistEditing = false;
let asistTemp = {};

