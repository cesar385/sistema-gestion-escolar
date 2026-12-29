// ══════════════════════════════════════════════════════════════
// CARGAR TRÁMITE — wizard unificado (Designaciones/Licencias/
// Traslados/Permutas/Bajas), al estilo del "Cargar Trámite" de SAGE:
// un encabezado común (docente, DNI, Sexo, Desde) y una serie de
// Rubros tildables (4.1 a 4.5) que se despliegan al marcarlos.
// ══════════════════════════════════════════════════════════════

const MOTIVOS_BAJA = [
  'Renuncia','Fallecimiento','Jubilación','Presentación del Titular',
  'Cese de un Doc. sin fecha límite','Cese Art. 80','Cese por exceso de faltas',
  'Cese por Reubicación','Baja por Incompatibilidad','Baja por Designación indebida',
  'Baja por Cambio de Plan','Baja Hs. no presupuestadas','Baja por Cierre de División o Sección',
  'Cambio Situación de Revista','Finalización de Traslado Transitorio','Finalización de Afectación',
  'Finalización del Ciclo Lectivo','Baja por Autodesplazamiento','Cese por Traslado Definitivo',
  'Despido','Cesantía','Otro Caso',
];

// Genera un N° de trámite genérico [CÓDIGO]-06-[CUE]-[N° ascendente propio de ese código]-[AÑO]
// (misma convención que generarNroExpLicencia, pero reutilizable para Traslados/Permutas/Bajas).
function generarNroTramiteGenerico(codigo, arr, fechaDesde){
  const inst=getInstUser()||instActual()||_instPorData(DB);
  const dto='06';
  const cue=inst?.cue||'0000000';
  const year=fechaDesde?fechaDesde.split('-')[0]:new Date().getFullYear();
  let maxNro=0;
  (arr||[]).forEach(x=>{
    const r=leerNroExp(x.nroExp);
    if(r && r.cod===codigo && r.n>maxNro) maxNro=r.n;
  });
  return `${codigo}${cue4(inst)}-${String(maxNro+1).padStart(5,'0')}-${year}`;
}

// Plazas donde el docente tiene una designación ACTIVA en la institución actual
// (sirve para elegir "plaza a liberar/trasladar" en Traslados/Permutas/Bajas).
function plazasActivasDeDocente(docenteId){
  if(!docenteId) return [];
  return DB.designaciones.filter(d=>d.docenteId===docenteId&&d.estado==='activa');
}

function toggleRubroCargarTramite(n){
  const chk=document.getElementById('f-rubro-'+n);
  const box=document.getElementById('rubro-box-'+n);
  if(box) box.style.display = chk&&chk.checked ? 'block' : 'none';
}

// ── Asociar N° Certificado Médico (Rubro 4.2 — Licencias, Paso 1) ──
// Igual que "🔗 Asociar Plazas" del Paso 2, pero para vincular la licencia
// que se está cargando con una Certificación Médica (Salud Laboral) ya
// existente y todavía sin licencia asociada. Se resuelve con un overlay
// liviano (no reemplaza el Paso 1) para no perder los datos ya tipeados.
function renderCertMedicoBoxWizardHTML(nroCert){
  if(nroCert){
    const cert=(DB.certificacionesMedicas||[]).find(c=>c.nroCertificadoMedico===nroCert);
    return `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;background:#f0fdf4;border:1px solid #86efac;border-radius:8px;padding:10px 12px">
        <div style="font-size:12.5px;color:#166534">
          🩺 <strong>${nroCert}</strong>${cert?` — ${cert.tipoSolicitud||''}${cert.fechaPedido?' ('+fmtDate(cert.fechaPedido)+')':''}`:' — (no se encontró el detalle)'}
        </div>
        <button class="btn btn-ghost btn-sm" onclick="quitarCertMedicoWizard()" style="border:1px solid #dc2626;color:#dc2626;white-space:nowrap">✕ Quitar</button>
      </div>`;
  }
  return `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px">
      <div style="font-size:12.5px;color:#94a3b8">Ninguna certificación médica asociada.</div>
      <button class="btn btn-ghost btn-sm" onclick="abrirPickerCertMedicoWizard()" style="border:1px solid #c4b5fd;color:#6d28d9;white-space:nowrap">🔗 Asociar</button>
    </div>`;
}
function quitarCertMedicoWizard(){
  const h=document.getElementById('f-l-certmedico'); if(h) h.value='';
  const box=document.getElementById('certmedico-box-wiz'); if(box) box.innerHTML=renderCertMedicoBoxWizardHTML('');
}
function abrirPickerCertMedicoWizard(){
  const docId=parseInt(v('f-ct-doc'))||null;
  if(!docId){ alert('Primero elegí el Docente / Agente del trámite, arriba.'); return; }
  const mc=document.getElementById('modal-container');
  if(!mc) return;
  const disponibles=(DB.certificacionesMedicas||[]).filter(c=>c.docenteId===docId && !c.licenciaId);
  const estadoColorPicker = e => e==='Aprobado'?'#166534':e==='Rechazado'?'#991b1b':'#854d0e';
  const filas = disponibles.length ? disponibles.map(c=>`
    <label style="display:flex;align-items:center;gap:10px;padding:9px 6px;border-bottom:1px solid #f1f5f9;font-size:12.5px;cursor:pointer">
      <input type="radio" name="wiz-certmedico-radio" value="${c.nroCertificadoMedico}">
      <span>🩺 <strong>${c.nroCertificadoMedico}</strong> — ${c.tipoSolicitud||'—'} — ${fmtDate(c.fechaPedido)} — <span style="color:${estadoColorPicker(c.estadoAuditoria)}">${c.estadoAuditoria||'Pendiente'}</span></span>
    </label>`).join('') : `<div style="padding:12px 4px;color:#94a3b8;font-size:12.5px">El/la docente seleccionado/a no tiene certificaciones médicas pendientes de asociar (Salud Laboral).</div>`;
  mc.innerHTML = `
    <div class="modal-overlay" onclick="if(event.target===this) cerrarPickerCertMedicoWizard()">
      <div class="modal-box" style="width:520px">
        <div class="modal-header">
          <div class="modal-title">Asociar Certificación Médica</div>
          <button class="modal-close" onclick="cerrarPickerCertMedicoWizard()">×</button>
        </div>
        <div style="font-size:11.5px;color:#64748b;margin-bottom:8px">Certificaciones médicas de Salud Laboral cargadas por el/la agente y todavía sin licencia asociada:</div>
        <div style="max-height:260px;overflow-y:auto;border:1px solid #e2e8f0;border-radius:8px;padding:2px 10px">${filas}</div>
        <div class="form-actions">
          <button class="btn btn-ghost" onclick="cerrarPickerCertMedicoWizard()">Cancelar</button>
          <button class="btn btn-primary" onclick="confirmarAsociarCertMedicoWizard()">🔗 Asociar</button>
        </div>
      </div>
    </div>`;
}
function cerrarPickerCertMedicoWizard(){
  const mc=document.getElementById('modal-container'); if(mc) mc.innerHTML='';
}
function confirmarAsociarCertMedicoWizard(){
  const sel=document.querySelector('input[name="wiz-certmedico-radio"]:checked');
  if(!sel){ alert('Seleccioná una certificación médica para asociar.'); return; }
  const h=document.getElementById('f-l-certmedico'); if(h) h.value=sel.value;
  const box=document.getElementById('certmedico-box-wiz'); if(box) box.innerHTML=renderCertMedicoBoxWizardHTML(sel.value);
  cerrarPickerCertMedicoWizard();
}

// Lleva a la sección unificada CARGAR TRAMITE y deja tildado (y desplegado)
// de entrada el Rubro indicado. Usado por los botones "+ Nueva Designación"
// y "+ Nueva Licencia", que ahora redirigen acá en vez de abrir su propio modal.
function irACargarTramite(rubro){
  // Si ya había un trámite en curso con datos cargados, preguntar antes de
  // descartarlo; si no, arrancar un trámite nuevo en blanco en el Paso 1.
  if(wizTramite && (wizTramite.docenteId||wizTramite.rubros.length)){
    if(!confirm('Tenés un trámite en curso sin enviar. ¿Descartarlo y empezar uno nuevo?')) { navigate('cargar-tramite'); return; }
  }
  wizTramite=nuevoWizTramite();
  cargarTramiteTabActivo='nuevo';
  navigate('cargar-tramite');
  setTimeout(()=>{
    const chk=document.getElementById('f-rubro-'+rubro);
    if(chk){ chk.checked=true; toggleRubroCargarTramite(rubro); }
  },0);
}

// ── Cargar trámite: traer datos por DNI desde todo el sistema ──────────────
// Busca primero en los legajos de esta institución; si no está, en los
// legajos docentes y de preceptores/as de las demás instituciones y en las
// cuentas de usuario. Si lo encuentra afuera, crea su legajo acá con esos
// datos (vinculado al de origen y a su cuenta) y lo deja elegido.
function ctHallazgosDni(dni){
  const out=[];
  (INSTITUCIONES||[]).forEach(inst=>{ if(String(inst.id)===String(currentInstitucionId)) return; const D=INST_DATA[inst.id]; if(!D) return;
    (D.docentes||[]).forEach(d=>{ if(_normDni(d.dni)===dni) out.push({tipo:'docente',instId:inst.id,inst:inst.nombre,obj:d}); });
    (D.preceptores||[]).forEach(d=>{ if(_normDni(d.dni)===dni) out.push({tipo:'preceptor',instId:inst.id,inst:inst.nombre,obj:d}); });
  });
  if(!out.length) (USUARIOS||[]).forEach(u=>{ const dp=u.datosPersonales||{}; if(_normDni(dp.dni||u.dni)===dni) out.push({tipo:'usuario',inst:'Cuenta de usuario',obj:u,dp}); });
  return out;
}
function ctBuscarPorDni(){
  const el=document.getElementById('f-ct-dni'); const dni=_normDni(el&&el.value);
  if(dni.length<7){ showToast('⚠️ Escribí un DNI válido (7 u 8 números).'); return; }
  const loc=(DB.docentes||[]).find(d=>_normDni(d.dni)===dni);
  if(loc){
    if(loc.estado==='baja'){ showToast('⚠️ Ese DNI tiene legajo en esta institución pero está dado de baja.'); return; }
    ctElegirDocente(loc.id); showToast('✅ '+loc.nombre+' — legajo de esta institución'); return;
  }
  const H=ctHallazgosDni(dni);
  if(!H.length){ showToast('🔎 No hay ningún agente con DNI '+formatoDNI(dni)+' en el sistema.'); return; }
  window._ctHallazgos=H;
  const nom=h=>h.tipo==='usuario'?((h.dp.apellido&&h.dp.nombres)?h.dp.apellido+', '+h.dp.nombres:h.obj.nombre):h.obj.nombre;
  const fila=(h,i)=>`<div style="display:flex;align-items:center;gap:10px;border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;margin-bottom:8px">
     <div style="flex:1;font-size:13px"><div style="font-weight:800;color:#1e293b">${crdEsc(nom(h))}</div>
     <div style="color:#64748b;font-size:12px">DNI ${crdEsc(formatoDNI(dni))} · ${h.tipo==='preceptor'?'Preceptor/a':h.tipo==='usuario'?'Sin legajo':'Docente'} · ${crdEsc(h.inst)}${h.obj.cuil?' · CUIL '+crdEsc(h.obj.cuil||''):''}</div></div>
     <button class="btn btn-primary btn-sm" onclick="ctTraerHallazgo(${i})">Traer datos</button></div>`;
  const mc=document.getElementById('modal-container'); if(!mc) return;
  mc.innerHTML=`<div class="modal-overlay" onclick="if(event.target===this) ctCerrarDni()"><div class="modal-box" style="width:560px">
    <div class="modal-header"><div class="modal-title">Agente encontrado en el sistema</div><button class="modal-close" onclick="ctCerrarDni()">×</button></div>
    <div style="font-size:12.5px;color:#475569;margin-bottom:12px">El DNI no tiene legajo en esta institución. Al traer los datos se crea su legajo acá con la información cargada en el sistema, vinculado a su cuenta.</div>${H.map(fila).join('')}
    <div class="form-actions"><button class="btn btn-ghost" onclick="ctCerrarDni()">Cancelar</button></div></div></div>`;
}
function ctTraerHallazgo(i){
  const h=(window._ctHallazgos||[])[i]; if(!h) return;
  const mat=(document.getElementById('f-d-materia')||{}).value||'';
  let id=null;
  if(h.tipo==='docente') id=crearDocenteDesdeOtraInstitucion(h.obj.id,h.instId,mat);
  else {
    const src=h.tipo==='preceptor'?h.obj:Object.assign({},h.dp,{nombre:h.obj.nombre});
    const nombre=(src.apellido&&src.nombres)?src.apellido+', '+src.nombres:(src.nombre||'');
    id=uid();
    const campos=['apellido','nombres','dni','cuil','fechaNac','lugarNac','nacionalidad','estadoCivil','domicilio','telefono','email','sexo','tituloHab','institucionTit','añoEgreso','otrosTitulos','cursos','cbu','banco','grupoSang','obraSocial','medico','alergias','medicamentos','discapacidad','obs'];
    const nuevo={id,nombre,materia:mat,estado:'activo',cargo:'',horas:0,fechaIngreso:new Date().toISOString().split('T')[0]};
    campos.forEach(c=>{ if(src[c]!=null&&src[c]!=='') nuevo[c]=src[c]; });
    if(h.tipo==='preceptor') nuevo.otrasInstituciones=[{nombre:h.inst,cargo:'Preceptor/a',materia:'',horas:0,desde:h.obj.fechaIngreso||'',hasta:'',estado:'activa'}];
    DB.docentes.push(nuevo); try{ normalizarDocente(nuevo); }catch(e){}
    const u=h.tipo==='usuario'?h.obj:(USUARIOS||[]).find(x=>_normDni((x.datosPersonales||{}).dni||x.dni)===_normDni(nuevo.dni));
    if(u&&['docente','director','secretario','vicedirector'].includes(u.rol)){
      if(u.institucionId==null){ u.institucionId=currentInstitucionId; u.docenteId=id; }
      else { if(!Array.isArray(u.instituciones)||!u.instituciones.length) u.instituciones=[{institucionId:u.institucionId,docenteId:u.docenteId}];
        if(!u.instituciones.some(v=>v.institucionId===currentInstitucionId&&v.docenteId===id)) u.instituciones.push({institucionId:currentInstitucionId,docenteId:id}); }
    }
  }
  if(!id){ showToast('⚠️ No se pudo traer el legajo.'); return; }
  ctCerrarDni();
  guardarEstado();
  const d=DB.docentes.find(x=>x.id===id);
  ctElegirDocente(id);
  showToast('✅ Datos traídos: '+(d?d.nombre:'')+' — se creó su legajo en esta institución');
}
function ctCerrarDni(){ const mc=document.getElementById('modal-container'); if(mc) mc.innerHTML=''; }
function ctElegirDocente(id){
  const sel=document.getElementById('f-ct-doc'); if(!sel) return;
  const d=DB.docentes.find(x=>x.id===id); if(!d) return;
  if(![...sel.options].some(o=>o.value===String(id))){ const o=document.createElement('option'); o.value=id; o.textContent=d.nombre+(d.dni?' — DNI '+d.dni:''); sel.appendChild(o); }
  sel.value=String(id); if(wizTramite) wizTramite.docenteId=id;
  actualizarDatosDocCargarTramite();
}

function actualizarDatosDocCargarTramite(){
  const docId=parseInt(v('f-ct-doc'))||null;
  const doc=docId?DB.docentes.find(d=>d.id===docId):null;
  const dni=document.getElementById('f-ct-dni');
  const sexo=document.getElementById('f-ct-sexo');
  if(dni) dni.value = doc?.dni||'';
  if(sexo) sexo.value = doc?.sexo==='F'?'Femenino':(doc?.sexo==='M'?'Masculino':'—');
  // Refrescar el select de "plaza a liberar" según el docente elegido
  const plazasDoc = plazasActivasDeDocente(docId);
  const optsPlazaDoc = plazasDoc.length
    ? plazasDoc.map(d=>`<option value="${d.nroPlaza}">[${d.nroPlaza}] ${d.materia} — ${d.curso||'s/curso'}</option>`).join('')
    : `<option value="">— Sin cargos activos —</option>`;
  ['f-trasl-origen','f-perm-origen','f-baja-plaza'].forEach(id=>{
    const el=document.getElementById(id);
    if(el) el.innerHTML = optsPlazaDoc;
  });
}

// Recuerda en qué pestaña de CARGAR TRAMITE estaba el usuario, para que las
// acciones de Asociar Plazas / Aprobar / Rechazar (que recargan la sección
// con navigate()) lo devuelvan siempre a la MISMA pestaña, sin saltar a
// Gestión de Licencias ni a Designaciones.
let cargarTramiteTabActivo = 'nuevo';

// ══════════════════════════════════════════════════════════════
// CONSULTA DE TRÁMITES — buscador unificado sobre Designaciones,
// Licencias, Traslados, Permutas y Bajas de la institución activa.
// ══════════════════════════════════════════════════════════════
let consultaAccOpen = {agente:false, estab:false, tramite:false, otros:false};
let consultaFiltros = {
  agenteDni:'', agenteApellido:'', agenteNombrePila:'',
  estabCue:'', estabNombre:'',
  nroExp:'', finalizado:'', estado:'', tipo:'', normaLegal:'',
  dniCargador:'', dniValidador:'',
  cargaDesde:'', cargaHasta:'', validacionDesde:'', validacionHasta:'', desde:'', hasta:'',
  diferenciaDesdeCarga:'', diferenciaCargaValidacion:'', diferenciaDesdeValidacion:'', anio:'',
  departamento:'', nivel:'', situacionRevista:'', plaza:'', servicio:'', subservicio:'',
};
let consultaResultados = null; // null = todavía no se ejecutó ninguna consulta

function toggleConsultaAcc(key){
  consultaAccOpen[key] = !consultaAccOpen[key];
  document.querySelector('.main-content').innerHTML = renderConsultaTramites();
}

function leerFiltrosConsultaDesdeForm(){
  consultaFiltros = {
    agenteDni: v('cf-agente-dni'),
    agenteApellido: v('cf-agente-apellido'),
    agenteNombrePila: v('cf-agente-nombre'),
    estabCue: v('cf-estab-cue'),
    estabNombre: v('cf-estab-nombre'),
    nroExp: v('cf-nroexp'),
    finalizado: v('cf-finalizado'),
    estado: v('cf-estado'),
    tipo: v('cf-tipo'),
    normaLegal: v('cf-norma'),
    dniCargador: v('cf-dni-cargador'),
    dniValidador: v('cf-dni-validador'),
    cargaDesde: v('cf-carga-desde'),
    cargaHasta: v('cf-carga-hasta'),
    validacionDesde: v('cf-valid-desde'),
    validacionHasta: v('cf-valid-hasta'),
    desde: v('cf-periodo-desde'),
    hasta: v('cf-periodo-hasta'),
    diferenciaDesdeCarga: v('cf-dif-desde-carga'),
    diferenciaCargaValidacion: v('cf-dif-carga-valid'),
    diferenciaDesdeValidacion: v('cf-dif-desde-valid'),
    anio: v('cf-anio'),
    departamento: v('cf-departamento'),
    nivel: v('cf-nivel'),
    situacionRevista: v('cf-situacion-revista'),
    plaza: v('cf-plaza'),
    servicio: v('cf-servicio'),
    subservicio: v('cf-subservicio'),
  };
}

// "DD/MM/AAAA HH:MM:SS" (formato de fechaHoraStr) → "AAAA-MM-DD", para poder
// comparar con los <input type="date"> y hacer diferencias de días.
function fechaHistALocal(str){
  if(!str) return '';
  const [fecha]=str.split(' ');
  const p=fecha.split('/');
  return p.length===3 ? `${p[2]}-${p[1]}-${p[0]}` : '';
}
function diasEntre(aISO,bISO){
  if(!aISO||!bISO) return null;
  const a=new Date(aISO+'T00:00:00'), b=new Date(bISO+'T00:00:00');
  if(isNaN(a)||isNaN(b)) return null;
  return Math.round((b-a)/86400000);
}
// Primera entrada de historial que matchea el predicado (orden cronológico de carga).
function buscarHistorial(obj, pred){
  return (obj?.historial||[]).find(pred) || null;
}

// La consulta recorre todas las instituciones a las que el usuario tiene
// acceso (el Administrador: todas) y cualquier campo sirve solo para filtrar.
function calcularResultadosConsultaTramites(){
  // Admin: todas. Resto: su institución completa y, en las otras donde trabaja
  // (mismo DNI/CUIL), solo sus propios trámites.
  const esAdmin=currentUser&&currentUser.rol==='admin';
  const ids=esAdmin?Object.keys(INST_DATA||{}):[currentInstitucionId];
  const propios={};
  if(!esAdmin){
    let vinc=[];
    try{ const docRef=(DB.docentes||[]).find(d=>d.id===currentUser.docenteId); vinc=agenteVinculosTodasInst(currentUser, docRef)||[]; }catch(e){ try{ vinc=docenteInstituciones(currentUser); }catch(_){} }
    vinc.forEach(v=>{ if(String(v.institucionId)!==String(currentInstitucionId)){ ids.push(v.institucionId); (propios[v.institucionId]=propios[v.institucionId]||[]).push(v.docenteId); } });
  }
  const res=[]; const vistos=new Set();
  ids.forEach(k=>{ const data=INST_DATA[k]||(String(k)===String(currentInstitucionId)?DB:null); if(!data||vistos.has(data)) return; vistos.add(data);
    const id=isNaN(+k)?k:+k, soloDe=propios[k]||propios[id];
    sgeEnInstitucion(id,()=>_consultaTramitesInst(id).forEach(r=>{ if(!soloDe||soloDe.includes(r.docenteId)) res.push(r); })); });
  return res.sort((a,b)=>(b.desde||'').localeCompare(a.desde||''));
}
function _consultaTramitesInst(instIdActual){
  const f=consultaFiltros;
  const todos=[];
  const addRows=(tipoLabel,tipoIcon,arr,map)=>{
    arr.forEach(r=>{
      const hCarga=buscarHistorial(r,h=>(h.operacion||'').toUpperCase().includes('INGRESO')) || (r.historial||[])[0] || null;
      const hValid=buscarHistorial(r,h=>{ const op=(h.operacion||'').toUpperCase(); return op.includes('APROB')||op.includes('RECHAZ'); });
      const fechaCarga=hCarga?fechaHistALocal(hCarga.fecha):'';
      const fechaValid=hValid?fechaHistALocal(hValid.fecha):'';
      const mapped=map(r);
      todos.push({
        tipoLabel, tipoIcon,
        fechaCarga, fechaValid,
        responsableCargador: hCarga?.responsable||'',
        responsableValidador: hValid?.responsable||'',
        diffDesdeCarga: diasEntre(mapped.desde, fechaCarga),
        diffCargaValidacion: diasEntre(fechaCarga, fechaValid),
        diffDesdeValidacion: diasEntre(mapped.desde, fechaValid),
        ...mapped,
      });
    });
  };
  asegurarNroExpDesignaciones();
  addRows('Designación','📌',DB.designaciones,d=>({id:d.id,nroExp:d.nroExp||`DE-${d.id}`,docenteId:d.docenteId,estado:d.estado,desde:d.desde,hasta:d.hasta||'',plaza:d.nroPlaza||'',normaLegal:'',caracter:d.caracter||'',materia:d.materia||DB.plazas.find(p=>p.nroPlaza===d.nroPlaza)?.materia||'',curso:d.curso||DB.plazas.find(p=>p.nroPlaza===d.nroPlaza)?.curso||''}));
  addRows('Licencia','📋',DB.licencias,l=>{ const pz=getPlazaIds(l).map(pid=>resolverPlaza(pid)).filter(Boolean); return {id:l.id,nroExp:l.nroExp||`LC-${l.id}`,docenteId:l.docenteId,estado:l.estado,desde:l.desde,hasta:l.hasta||'',plaza:pz.map(p=>p.nroPlaza).join(', '),normaLegal:l.normaLegal||'',caracter:'',materia:pz.map(p=>p.materia).filter(Boolean).join(', '),curso:pz.map(p=>p.curso).filter(Boolean).join(', ')}; });
  addRows('Traslado','🔁',DB.traslados,t=>({id:t.id,nroExp:t.nroExp,docenteId:t.docenteId,estado:t.estado,desde:t.desde,hasta:t.hasta||'',plaza:`${t.nroPlazaOrigen||'—'} → ${t.nroPlazaDestino||'—'}`,normaLegal:'',caracter:'',materia:DB.plazas.find(p=>p.nroPlaza===t.nroPlazaOrigen)?.materia||'',curso:DB.plazas.find(p=>p.nroPlaza===t.nroPlazaOrigen)?.curso||''}));
  addRows('Permuta','🔀',DB.permutas,p=>({id:p.id,nroExp:p.nroExp,docenteId:p.docenteId,estado:p.estado,desde:p.desde,hasta:p.hasta||'',plaza:p.nroPlazaOrigen||'',normaLegal:'',caracter:'',materia:DB.plazas.find(x=>x.nroPlaza===p.nroPlazaOrigen)?.materia||'',curso:DB.plazas.find(x=>x.nroPlaza===p.nroPlazaOrigen)?.curso||''}));
  addRows('Baja','⛔',DB.bajasTramite,b=>({id:b.id,nroExp:b.nroExp,docenteId:b.docenteId,estado:b.estado,desde:b.desde,hasta:b.hasta||'',plaza:b.nroPlaza||'',normaLegal:'',caracter:'',materia:DB.plazas.find(p=>p.nroPlaza===b.nroPlaza)?.materia||'',curso:DB.plazas.find(p=>p.nroPlaza===b.nroPlaza)?.curso||''}));

  const inst=(INSTITUCIONES||[]).find(i=>String(i.id)===String(instIdActual))||instActual()||{};
  const sinAc=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const tiene=(campo,buscado)=>sinAc(campo).includes(sinAc(String(buscado).trim()));

  return todos.filter(r=>{
    const doc=DB.docentes.find(d=>d.id===r.docenteId);
    // Datos para mostrar la fila aunque se consulte desde otra institución.
    r._instId=instIdActual; r._instNombre=inst.nombre||''; r._agente=doc?(doc.nombre||`${doc.apellido||''}, ${doc.nombres||''}`):'—'; r._dni=doc?doc.dni:'';
    const nomCompleto=doc?`${doc.apellido||''} ${doc.nombres||''} ${doc.nombre||''}`:'';
    // Datos del Agente — cada campo es independiente, no hace falta llenarlos todos
    if(f.agenteDni){
      const buscado=f.agenteDni.replace(/\D/g,'');
      const real=(doc?.dni||'').replace(/\D/g,'');
      if(!buscado || !real.includes(buscado)) return false;
    }
    if(f.agenteApellido && !tiene(doc?.apellido||nomCompleto, f.agenteApellido)) return false;
    if(f.agenteNombrePila && !tiene(doc?.nombres||nomCompleto, f.agenteNombrePila)) return false;
    // Datos del Establecimiento (de la institución del trámite)
    if(f.estabCue && !String(inst?.cue||'').replace(/\D/g,'').includes(String(f.estabCue).replace(/\D/g,''))) return false;
    if(f.estabNombre && !tiene(inst?.nombre, f.estabNombre)) return false;
    // Datos del Trámite
    if(f.nroExp && !(r.nroExp||'').toLowerCase().includes(f.nroExp.toLowerCase())) return false;
    if(f.finalizado==='si' && r.estado==='pendiente') return false;
    if(f.finalizado==='no' && r.estado!=='pendiente') return false;
    if(f.estado && r.estado!==f.estado) return false;
    if(f.tipo && r.tipoLabel!==f.tipo) return false;
    if(f.normaLegal && !(r.normaLegal||'').toLowerCase().includes(f.normaLegal.toLowerCase())) return false;
    if(f.dniCargador && !(r.responsableCargador||'').toLowerCase().includes(f.dniCargador.toLowerCase())) return false;
    if(f.dniValidador && !(r.responsableValidador||'').toLowerCase().includes(f.dniValidador.toLowerCase())) return false;
    if(f.cargaDesde && (!r.fechaCarga || r.fechaCarga<f.cargaDesde)) return false;
    if(f.cargaHasta && (!r.fechaCarga || r.fechaCarga>f.cargaHasta)) return false;
    if(f.validacionDesde && (!r.fechaValid || r.fechaValid<f.validacionDesde)) return false;
    if(f.validacionHasta && (!r.fechaValid || r.fechaValid>f.validacionHasta)) return false;
    if(f.desde && r.desde && r.desde<f.desde) return false;
    if(f.hasta && r.desde && r.desde>f.hasta) return false;
    if(f.diferenciaDesdeCarga!=='' && (r.diffDesdeCarga===null || r.diffDesdeCarga<Number(f.diferenciaDesdeCarga))) return false;
    if(f.diferenciaCargaValidacion!=='' && (r.diffCargaValidacion===null || r.diffCargaValidacion<Number(f.diferenciaCargaValidacion))) return false;
    if(f.diferenciaDesdeValidacion!=='' && (r.diffDesdeValidacion===null || r.diffDesdeValidacion<Number(f.diferenciaDesdeValidacion))) return false;
    if(f.anio && String(r.desde||'').slice(0,4)!==f.anio) return false;
    // Otros Datos
    if(f.departamento && !tiene(`${ciudadInst(inst)} ${inst?.departamento||''}`, f.departamento)) return false;
    if(f.nivel && !tiene(`${inst?.nivel||''} ${typeof nivelDeInstitucion==='function'?nivelDeInstitucion(instIdActual):''} ${inst?.nombre||''}`, f.nivel)) return false;
    if(f.situacionRevista && !(r.caracter===f.situacionRevista||(f.situacionRevista==='Sup. Término Fijo'&&r.caracter==='STF'))) return false;
    if(f.plaza && !String(r.plaza||'').toLowerCase().includes(f.plaza.toLowerCase())) return false;
    if(f.servicio && !String(r.materia||'').toLowerCase().includes(f.servicio.toLowerCase())) return false;
    if(f.subservicio && !String(r.curso||'').toLowerCase().includes(f.subservicio.toLowerCase())) return false;
    return true;
  });
}

function ejecutarConsultaTramites(){
  leerFiltrosConsultaDesdeForm();
  consultaResultados = calcularResultadosConsultaTramites();
  document.querySelector('.main-content').innerHTML = renderConsultaTramites();
}

function vaciarFiltrosConsultaTramites(){
  consultaFiltros = {
    agenteDni:'', agenteApellido:'', agenteNombrePila:'',
    estabCue:'', estabNombre:'',
    nroExp:'', finalizado:'', estado:'', tipo:'', normaLegal:'',
    dniCargador:'', dniValidador:'',
    cargaDesde:'', cargaHasta:'', validacionDesde:'', validacionHasta:'', desde:'', hasta:'',
    diferenciaDesdeCarga:'', diferenciaCargaValidacion:'', diferenciaDesdeValidacion:'', anio:'',
    departamento:'', nivel:'', situacionRevista:'', plaza:'', servicio:'', subservicio:'',
  };
  consultaResultados = null;
  document.querySelector('.main-content').innerHTML = renderConsultaTramites();
}

function accItemConsulta(key, icon, label, bodyHTML){
  const open = consultaAccOpen[key];
  return `<div style="border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;margin-bottom:10px">
    <div onclick="toggleConsultaAcc('${key}')" style="display:flex;align-items:center;justify-content:space-between;padding:13px 18px;background:#ecfeff;cursor:pointer;border-left:4px solid #0891b2">
      <div style="display:flex;align-items:center;gap:10px;font-weight:700;color:#0e7490;font-size:13.5px">
        <span>${icon}</span><span>${label}</span>
        <span style="font-weight:400;font-style:italic;color:#64748b;font-size:12px">Haga click para ${open?'contraer':'desplegar'} los filtros</span>
      </div>
      <span style="color:#0e7490;display:inline-block;transition:transform .15s;${open?'transform:rotate(90deg)':''}">▶</span>
    </div>
    ${open?`<div style="padding:16px 18px;border-top:1px solid #e2e8f0">${bodyHTML}</div>`:''}
  </div>`;
}

// Doble click en el N° de Trámite de un resultado → detalle, según el tipo.
function verDetalleConsultaTramite(tipoLabel, id, instId){
  if(instId!=null&&INST_DATA[instId]&&INST_DATA[instId]!==DB){ sgeEnInstitucion(instId,()=>verDetalleConsultaTramite(tipoLabel,id,null)); return; }
  if(tipoLabel==='Designación') verDetalleDesig(id);
  else if(tipoLabel==='Licencia') verDetalleLic(id);
  else if(tipoLabel==='Traslado') verDetalleTraslado(id);
  else if(tipoLabel==='Permuta') verDetallePermuta(id);
  else if(tipoLabel==='Baja') verDetalleBajaTramite(id);
}
// Ícono de "papel" de un resultado → comprobante imprimible del trámite.
function verComprobanteTramite(tipoLabel, id, origen='admin'){
  let rec=null, extraHTML='';
  if(tipoLabel==='Designación'){
    rec=DB.designaciones.find(x=>x.id===id);
    extraHTML = rec?`<div><strong>Plaza:</strong> ${rec.nroPlaza||'—'}</div><div><strong>Cargo:</strong> ${rec.cargo||'—'}</div><div><strong>Asignatura:</strong> ${rec.materia||'—'}</div><div><strong>Situación de Revista:</strong> ${rec.caracter||'—'}</div>`:'';
  } else if(tipoLabel==='Licencia'){
    rec=DB.licencias.find(x=>x.id===id);
    extraHTML = rec?`<div><strong>Tipo de Licencia:</strong> ${rec.tipo||'—'}</div><div><strong>Motivo:</strong> ${rec.motivo||'—'}</div>`:'';
  } else if(tipoLabel==='Traslado'){
    rec=DB.traslados.find(x=>x.id===id);
    extraHTML = rec?`<div><strong>Plaza de Origen:</strong> ${rec.nroPlazaOrigen||'—'}</div><div><strong>Plaza de Destino:</strong> ${rec.nroPlazaDestino||'—'}</div><div><strong>Causa:</strong> ${rec.causa||'—'}</div>`:'';
  } else if(tipoLabel==='Permuta'){
    rec=DB.permutas.find(x=>x.id===id);
    extraHTML = rec?`<div><strong>Plaza Propia (Origen):</strong> ${rec.nroPlazaOrigen||'—'}</div><div><strong>DNI del Otro Agente:</strong> ${rec.dniOtroAgente||'—'}</div><div><strong>Causa:</strong> ${rec.causa||'—'}</div>`:'';
  } else if(tipoLabel==='Baja'){
    rec=DB.bajasTramite.find(x=>x.id===id);
    extraHTML = rec?`<div><strong>Plaza:</strong> ${rec.nroPlaza||'—'}</div><div><strong>Motivo de la Baja:</strong> ${rec.motivo||'—'}</div>`:'';
  }
  if(!rec) return;
  const doc = rec.docenteId ? DB.docentes.find(d=>d.id===rec.docenteId) : (rec.preceptorId?DB.preceptores.find(p=>p.id===rec.preceptorId):null);
  const est=estiloEstadoHist(rec.estado);
  const inst=getInstUser()||instActual()||_instPorData(DB);
  const bodyHTML=`
    <div id="comprobante-print" style="border:1px solid #e2e8f0;border-radius:8px;overflow:hidden">
      <div style="text-align:center;padding:16px;border-bottom:2px solid #1a3a5c">
        <div style="font-weight:800;font-size:15px;color:#1a3a5c">CONSEJO GENERAL DE EDUCACIÓN</div>
        <div style="font-size:12px;color:#64748b">Comprobante de Trámite — ${tipoLabel}</div>
      </div>
      <div style="padding:18px;font-size:12.5px;color:#1e293b">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
          <div><strong>N° Trámite:</strong> ${rec.nroExp||'—'}</div>
          <div style="color:${est.txt};font-weight:800">ESTADO: ${(rec.estado||'—').toUpperCase()}</div>
        </div>
        <div style="margin-bottom:6px"><strong>Agente:</strong> ${doc?(doc.nombre||`${doc.apellido||''}, ${doc.nombres||''}`):'—'}${doc&&doc.dni?' (DNI '+doc.dni+')':''}</div>
        <div style="margin-bottom:6px"><strong>Institución:</strong> ${inst?inst.nombre:'—'}</div>
        <div style="margin-bottom:6px"><strong>Fecha Desde:</strong> ${fmtDate(rec.desde)} &nbsp;&nbsp; <strong>Fecha Hasta:</strong> ${rec.hasta?fmtDate(rec.hasta):'Abierto'}</div>
        <div style="margin:12px 0;border-top:1px dashed #cbd5e1"></div>
        <div style="line-height:1.9">${extraHTML}</div>
        <div style="margin-top:24px;padding-top:14px;border-top:1px solid #e2e8f0;font-size:11px;color:#94a3b8;text-align:center">
          Emitido el ${fmtDate(new Date().toISOString().split('T')[0])} — Documento generado por el sistema SGE
        </div>
      </div>
    </div>`;
  const acciones=`<div class="form-actions" style="margin-top:16px">
    <button class="btn btn-ghost" onclick="closeModal()">Cerrar</button>
    <button class="btn btn-primary" onclick="window.print()">🖨️ Imprimir</button>
  </div>`;
  showModal('Comprobante de Trámite', bodyHTML+acciones);
  if(rec.docenteId) _modalReturnFn = ()=>_volverATramitesLegajo(rec.docenteId, origen);
  else if(rec.preceptorId) _modalReturnFn = ()=>_volverATramitesLegajo(rec.preceptorId, origen);
}
function verDetalleTraslado(id){
  const t=DB.traslados.find(x=>x.id===id);
  if(!t) return;
  const doc=DB.docentes.find(d=>d.id===t.docenteId);
  const campos=[
    {label:'Agente', value: doc?`${doc.nombre}${doc.dni?' (DNI '+doc.dni+')':''}`:'—'},
    {label:'Plaza de Origen', value: t.nroPlazaOrigen||'—'},
    {label:'Plaza de Destino', value: t.nroPlazaDestino||'—'},
    {label:'Causa del Traslado', value: t.causa||'—'},
  ];
  const bodyHTML=modalDetalleTramite({codigo:t.nroExp, estado:t.estado, fechaDesde:fmtDate(t.desde), fechaHasta:fmtDate(t.desde), campos, plazas:[], historial:t.historial||[]});
  const acciones=`<div class="form-actions" style="margin-top:16px">
    <button class="btn btn-ghost" onclick="closeModal()">Cerrar</button>
    ${puedeGestionarPersonal()&&t.estado==='pendiente'?`
      <button class="btn btn-danger" onclick="closeModal();cambiarTraslado(${t.id},'rechazada')">✗ Rechazar</button>
      <button class="btn btn-success" onclick="closeModal();cambiarTraslado(${t.id},'aprobada')">✓ Aprobar</button>`:''}
  </div>`;
  showModal('Detalle de Traslado', bodyHTML+acciones);
}
function verDetallePermuta(id){
  const p=DB.permutas.find(x=>x.id===id);
  if(!p) return;
  const doc=DB.docentes.find(d=>d.id===p.docenteId);
  const campos=[
    {label:'Agente', value: doc?`${doc.nombre}${doc.dni?' (DNI '+doc.dni+')':''}`:'—'},
    {label:'Plaza Propia (Origen)', value: p.nroPlazaOrigen||'—'},
    {label:'DNI del Otro Agente', value: p.dniOtroAgente||'—'},
    {label:'Causa de la Permuta', value: p.causa||'—'},
  ];
  const bodyHTML=modalDetalleTramite({codigo:p.nroExp, estado:p.estado, fechaDesde:fmtDate(p.desde), fechaHasta:fmtDate(p.desde), campos, plazas:[], historial:p.historial||[]});
  const acciones=`<div class="form-actions" style="margin-top:16px">
    <button class="btn btn-ghost" onclick="closeModal()">Cerrar</button>
    ${puedeGestionarPersonal()&&p.estado==='pendiente'?`
      <button class="btn btn-danger" onclick="closeModal();cambiarPermuta(${p.id},'rechazada')">✗ Rechazar</button>
      <button class="btn btn-success" onclick="closeModal();cambiarPermuta(${p.id},'aprobada')">✓ Aprobar</button>`:''}
  </div>`;
  showModal('Detalle de Permuta', bodyHTML+acciones);
}
function verDetalleBajaTramite(id){
  const b=DB.bajasTramite.find(x=>x.id===id);
  if(!b) return;
  const doc=DB.docentes.find(d=>d.id===b.docenteId);
  const campos=[
    {label:'Agente', value: doc?`${doc.nombre}${doc.dni?' (DNI '+doc.dni+')':''}`:'—'},
    {label:'Plaza', value: b.nroPlaza||'—'},
    {label:'Motivo de la Baja', value: b.motivo||'—'},
  ];
  const bodyHTML=modalDetalleTramite({codigo:b.nroExp, estado:b.estado, fechaDesde:fmtDate(b.desde), fechaHasta:fmtDate(b.desde), campos, plazas:[], historial:b.historial||[]});
  const acciones=`<div class="form-actions" style="margin-top:16px">
    <button class="btn btn-ghost" onclick="closeModal()">Cerrar</button>
    ${puedeGestionarPersonal()&&b.estado==='pendiente'?`
      <button class="btn btn-danger" onclick="closeModal();cambiarBajaTramite(${b.id},'rechazada')">✗ Rechazar</button>
      <button class="btn btn-success" onclick="closeModal();cambiarBajaTramite(${b.id},'aprobada')">✓ Aprobar</button>`:''}
  </div>`;
  showModal('Detalle de Baja', bodyHTML+acciones);
}

function renderConsultaTramites(){
  const inst=instActual();
  const f=consultaFiltros;

  const tipoOpts=`<option value="">Seleccione Tipo de Trámite</option>`+['Designación','Licencia','Traslado','Permuta','Baja'].map(t=>`<option value="${t}"${f.tipo===t?' selected':''}>${t}</option>`).join('');
  const estadoOpts=`<option value="">Seleccione Estado</option>`+['pendiente','aprobada','rechazada','activa','inactiva'].map(e=>`<option value="${e}"${f.estado===e?' selected':''}>${e.charAt(0).toUpperCase()+e.slice(1)}</option>`).join('');
  const finalizadoOpts=`<option value="">Seleccione Estado</option><option value="si"${f.finalizado==='si'?' selected':''}>Sí</option><option value="no"${f.finalizado==='no'?' selected':''}>No</option>`;
  const normasUsadas=[...new Set(DB.licencias.map(l=>l.normaLegal).filter(Boolean))];
  const normaOpts=`<option value="">Seleccione una Norma Legal</option>`+normasUsadas.map(n=>`<option value="${n}"${f.normaLegal===n?' selected':''}>${n}</option>`).join('');

  const bodyAgente=`
    <div class="form-grid-3">
      <div>${formGroup('D.N.I',inputH('cf-agente-dni','text',f.agenteDni,'Ingrese DNI'))}</div>
      <div>${formGroup('Apellido',inputH('cf-agente-apellido','text',f.agenteApellido,'Apellido'))}</div>
      <div>${formGroup('Nombre',inputH('cf-agente-nombre','text',f.agenteNombrePila,'Nombre'))}</div>
    </div>
    <div style="font-size:11px;color:#94a3b8">Completá el que te resulte más cómodo — no hace falta llenar los tres.</div>`;

  const bodyEstab=`
    <div class="form-grid-2">
      <div>${formGroup('CUE',inputH('cf-estab-cue','text',f.estabCue,'Ingrese CUE'))}</div>
      <div>${formGroup('Nombre',inputH('cf-estab-nombre','text',f.estabNombre,'Nombre del establecimiento'))}</div>
    </div>
    <div style="font-size:11px;color:#94a3b8">${currentUser&&currentUser.rol==='admin'?'Se buscan los trámites de todas las instituciones.':`Se buscan los trámites de ${inst?.nombre||'la institución activa'} y tus propios trámites en las otras instituciones donde trabajás.`} Cualquier campo sirve solo.</div>`;

  const bodyTramite=`
    <div class="form-grid-3">
      <div>${formGroup('Nro de Trámite',inputH('cf-nroexp','text',f.nroExp,'Ingrese Nro de Trámite'))}</div>
      <div>${formGroup('Finalizado',selectH('cf-finalizado',finalizadoOpts))}</div>
      <div>${formGroup('Estado',selectH('cf-estado',estadoOpts))}</div>
    </div>
    <div class="form-grid-2">
      <div>${formGroup('Tipo de Trámite',selectH('cf-tipo',tipoOpts))}</div>
      <div>${formGroup('Norma Legal',selectH('cf-norma',normaOpts))}</div>
    </div>
    <div class="form-grid-2">
      <div>${formGroup('D.N.I Responsable (Cargador)',inputH('cf-dni-cargador','text',f.dniCargador,'Ingrese DNI del responsable'))}</div>
      <div>${formGroup('D.N.I Responsable (Validador)',inputH('cf-dni-validador','text',f.dniValidador,'Ingrese DNI del validador'))}</div>
    </div>
    <div style="font-size:11px;color:#94a3b8;margin:-4px 0 10px">El sistema no tiene un padrón de DNI por usuario — este filtro busca por el nombre del responsable que figura en el historial del trámite.</div>
    <div class="form-grid-3">
      <div>${formGroup('Carga Desde',inputH('cf-carga-desde','date',f.cargaDesde))}</div>
      <div>${formGroup('Carga Hasta',inputH('cf-carga-hasta','date',f.cargaHasta))}</div>
      <div>${formGroup('Validación Desde',inputH('cf-valid-desde','date',f.validacionDesde))}</div>
    </div>
    <div class="form-grid-3">
      <div>${formGroup('Validación Hasta',inputH('cf-valid-hasta','date',f.validacionHasta))}</div>
      <div>${formGroup('Período Trámite Desde',inputH('cf-periodo-desde','date',f.desde))}</div>
      <div>${formGroup('Período Trámite Hasta',inputH('cf-periodo-hasta','date',f.hasta))}</div>
    </div>
    <div class="form-grid-3">
      <div>${formGroup('Diferencia Desde y Carga (días, mín.)',inputH('cf-dif-desde-carga','number',f.diferenciaDesdeCarga,'Ingrese cantidad de días'))}</div>
      <div>${formGroup('Diferencia Carga y Validación (días, mín.)',inputH('cf-dif-carga-valid','number',f.diferenciaCargaValidacion,'Ingrese cantidad de días'))}</div>
      <div>${formGroup('Diferencia Desde y Validación (días, mín.)',inputH('cf-dif-desde-valid','number',f.diferenciaDesdeValidacion,'Ingrese cantidad de días'))}</div>
    </div>
    <div class="form-grid-3">
      <div>${formGroup('Año del Trámite',inputH('cf-anio','number',f.anio,'Ej: 2026'))}</div>
      <div></div>
      <div></div>
    </div>`;

  const situRevOpts=`<option value="">Seleccione Situación Revista</option>`+CARACTERES.map(c=>`<option value="${c}"${f.situacionRevista===c?' selected':''}>${c}</option>`).join('');

  const bodyOtros=`
    <div class="form-grid-3">
      <div>${formGroup('Departamento',inputH('cf-departamento','text',f.departamento,'Seleccione Departamento'))}</div>
      <div>${formGroup('Nivel',inputH('cf-nivel','text',f.nivel,'Seleccione Nivel'))}</div>
      <div>${formGroup('Situación Revista',selectH('cf-situacion-revista',situRevOpts))}</div>
    </div>
    <div class="form-grid-3">
      <div>${formGroup('Plaza',inputH('cf-plaza','text',f.plaza,'Nro de Plaza'))}</div>
      <div>${formGroup('Servicio',inputH('cf-servicio','text',f.servicio,'Servicio'))}</div>
      <div>${formGroup('Subservicio',inputH('cf-subservicio','text',f.subservicio,'Subservicio'))}</div>
    </div>
    <div style="font-size:11px;color:#94a3b8">Situación Revista sólo aplica a Designaciones. Servicio/Subservicio buscan por la materia y el curso de la plaza.</div>`;

  const chipAgente = (f.agenteDni||f.agenteApellido||f.agenteNombrePila) ? [f.agenteDni,f.agenteApellido,f.agenteNombrePila].filter(Boolean).join(' — ') : 'Sin filtros registrados';
  const chipEstab = (f.estabCue||f.estabNombre) ? [f.estabCue,f.estabNombre].filter(Boolean).join(' — ') : (inst?.nombre||'Sin filtros registrados');
  const resumenCount = consultaResultados ? consultaResultados.length : null;

  const colsRes=[
    {key:'tipo',label:'Tipo',render:r=>`<span style="white-space:nowrap">${r.tipoIcon} ${r.tipoLabel}</span>`},
    {key:'nroExp',label:'N° Trámite',render:r=>`<span ondblclick="verDetalleConsultaTramite('${r.tipoLabel}',${r.id},${JSON.stringify(r._instId)})" title="Doble click para ver el detalle" style="background:#ede9fe;color:#6d28d9;padding:2px 7px;border-radius:5px;font-size:11px;font-weight:700;cursor:pointer">${r.nroExp||'—'}</span>`},
    {key:'inst',label:'Institución',render:r=>`<span style="font-size:12px">${r._instNombre||'—'}</span>`},
    {key:'doc',label:'Agente',render:r=>r._agente||'—'},
    {key:'dni',label:'DNI',render:r=>r._dni||'—'},
    {key:'plaza',label:'Plaza',render:r=>r.plaza||'—'},
    {key:'desde',label:'Desde',render:r=>fmtDate(r.desde)},
    {key:'hasta',label:'Hasta',render:r=>r.hasta?fmtDate(r.hasta):'—'},
    {key:'carga',label:'Carga',render:r=>r.fechaCarga?fmtDate(r.fechaCarga):'—'},
    {key:'validacion',label:'Validación',render:r=>r.fechaValid?fmtDate(r.fechaValid):'—'},
    {key:'estado',label:'Estado',render:r=>badge(r.estado)},
  ];

  return `
  <div class="section-header"><h2 class="section-title">🔎 Consulta de Trámites</h2></div>
  <div style="display:grid;grid-template-columns:1fr 320px;gap:20px;align-items:start">
    <div style="background:#fff;border-radius:12px;padding:20px;box-shadow:0 1px 6px rgba(0,0,0,0.06)">
      ${accItemConsulta('agente','👤','Datos del Agente',bodyAgente)}
      ${accItemConsulta('estab','🏛️','Datos del Establecimiento',bodyEstab)}
      ${accItemConsulta('tramite','📄','Datos del Trámite',bodyTramite)}
      ${accItemConsulta('otros','📋','Otros Datos',bodyOtros)}
    </div>
    <div style="background:#fff;border-radius:12px;padding:20px;box-shadow:0 1px 6px rgba(0,0,0,0.06)">
      <div style="display:flex;gap:10px;align-items:flex-start;margin-bottom:16px">
        <div style="font-size:20px">👤</div>
        <div>
          <div style="font-weight:700;font-size:13px;color:#1a3a5c">Filtro por Agente</div>
          <div style="font-size:12px;color:#94a3b8;font-style:italic">${chipAgente}</div>
        </div>
      </div>
      <div style="display:flex;gap:10px;align-items:flex-start;margin-bottom:18px">
        <div style="font-size:20px">🏛️</div>
        <div>
          <div style="font-weight:700;font-size:13px;color:#1a3a5c">Filtro por Establecimiento</div>
          <div style="font-size:12px;color:#94a3b8;font-style:italic">${chipEstab}</div>
        </div>
      </div>
      <button class="btn btn-primary" style="width:100%;margin-bottom:8px" onclick="ejecutarConsultaTramites()">🔎 Consultar Trámites</button>
      <div style="text-align:center">
        <a href="#" onclick="vaciarFiltrosConsultaTramites();return false" style="color:#dc2626;font-size:12px;text-decoration:underline">Vaciar Filtros</a>
      </div>
    </div>
  </div>

  <div style="background:#fff;border-radius:12px;padding:20px;margin-top:20px;box-shadow:0 1px 6px rgba(0,0,0,0.06)">
    <div style="font-size:12px;font-weight:800;color:#1a3a5c;margin-bottom:12px;text-transform:uppercase">Resultados${resumenCount!==null?` (${resumenCount})`:''}</div>
    ${consultaResultados===null
      ? `<div class="empty-msg">Definí los filtros que necesites y presioná "Consultar Trámites".</div>`
      : `<div class="table-wrap">${tableHTML(colsRes,consultaResultados,'No se encontraron trámites con esos filtros.')}</div>`
    }
  </div>`;
}

function renderCargarTramite(tab){
  // Resguardo: un estado guardado de una versión anterior (o una institución
  // creada antes de agregar CARGAR TRAMITE) puede no tener estos arrays todavía.
  if(!Array.isArray(DB.traslados)) DB.traslados=[];
  if(!Array.isArray(DB.permutas)) DB.permutas=[];
  if(!Array.isArray(DB.bajasTramite)) DB.bajasTramite=[];
  if(tab) cargarTramiteTabActivo = tab;
  tab = cargarTramiteTabActivo;
  const nPend = DB.licencias.filter(l=>l.estado==='pendiente').length
    + DB.designaciones.filter(d=>d.estado==='pendiente').length
    + DB.traslados.filter(t=>t.estado==='pendiente').length
    + DB.permutas.filter(p=>p.estado==='pendiente').length
    + DB.bajasTramite.filter(b=>b.estado==='pendiente').length;
  const tabs=[
    {id:'nuevo',      label:'🧾 Nuevo Trámite'},
    {id:'pendientes', label:`🕓 Seguimiento${nPend?` (${nPend})`:''}`},
    {id:'traslados',  label:'🔁 Traslados'},
    {id:'permutas',   label:'🔀 Permutas'},
    {id:'bajas',      label:'⛔ Bajas'},
  ];
  const tabsHTML=`<div style="display:flex;gap:8px;margin-bottom:18px;flex-wrap:wrap;border-bottom:2px solid #e2e8f0;padding-bottom:10px">
    ${tabs.map(t=>`<button class="btn btn-sm ${tab===t.id?'btn-primary':'btn-ghost'}" onclick="document.querySelector('.main-content').innerHTML=renderCargarTramite('${t.id}')">${t.label}</button>`).join('')}
  </div>`;

  let body='';
  if(tab==='pendientes')     body=renderSeguimientoTramites();
  else if(tab==='traslados') body=renderGestionTraslados();
  else if(tab==='permutas')  body=renderGestionPermutas();
  else if(tab==='bajas')     body=renderGestionBajas();
  else                       body=renderWizardCargarTramite();

  return `${sectionHeader('🧾 CARGAR TRAMITE', '<span style="font-size:12px;color:#64748b">Trámite unificado — Designaciones · Licencias · Traslados · Permutas · Bajas</span>')}
    ${tabsHTML}
    ${body}`;
}

// ── PESTAÑA "SEGUIMIENTO": todo lo pendiente de Designaciones y Licencias
// (asociar plazas, aprobar, rechazar) en el mismo lugar que el resto del
// trámite, sin saltar a Gestión de Licencias/Designaciones.
function renderSeguimientoTramites(){
  const desigPend = DB.designaciones.filter(d=>d.estado==='pendiente');
  const licPend = DB.licencias.filter(l=>l.estado==='pendiente');

  const colsDesig=[
    {key:'doc',label:'Docente',render:r=>DB.docentes.find(d=>d.id===r.docenteId)?.nombre||'—'},
    {key:'nroPlaza',label:'Plaza',render:r=>`<code style="background:#f1f5f9;padding:2px 7px;border-radius:5px;font-size:12px;font-family:monospace">${r.nroPlaza||'—'}</code>`},
    {key:'caracter',label:'Carácter',render:r=>badgeCaracter(r.caracter)},
    {key:'cargo',label:'Cargo'},
    {key:'materia',label:'Materia'},
    {key:'desde',label:'Desde',render:r=>fmtDate(r.desde)},
    {key:'estado',label:'Estado',render:r=>badge(r.estado)},
    {key:'acc',label:'Acciones',render:r=>`
      <div style="display:flex;gap:5px;flex-wrap:wrap">
        <button class="btn btn-success btn-sm" onclick="cambiarDesigPendiente(${r.id},'aprobada')">✅ Aprobar</button>
        <button class="btn btn-danger btn-sm" onclick="cambiarDesigPendiente(${r.id},'rechazada')">❌ Rechazar</button>
      </div>`},
  ];

  const colsLic=[
    {key:'doc',label:'Solicitante',render:r=>{
      const doc=r.docenteId?DB.docentes.find(d=>d.id===r.docenteId):null;
      const prec=r.preceptorId?DB.preceptores.find(p=>p.id===r.preceptorId):null;
      return doc?.nombre||prec?.nombre||'—';
    }},
    {key:'tipo',label:'Tipo de Licencia',render:r=>r.nroExp?`<span style="background:#ede9fe;color:#6d28d9;padding:2px 7px;border-radius:5px;font-size:11px;font-weight:700;white-space:nowrap">${r.nroExp}</span>`:'—'},
    {key:'desde',label:'Desde',render:r=>fmtDate(r.desde)},
    {key:'hasta',label:'Hasta',render:r=>fmtDate(r.hasta)},
    {key:'plaza',label:'Plaza asociada',render:r=>{
      const ids=getPlazaIds(r);
      if(!ids.length) return '<span style="color:#b91c1c;font-size:12px">⚠️ Sin plaza</span>';
      return ids.map(id=>resolverPlaza(id)?.nroPlaza||'—').join(', ');
    }},
    {key:'estado',label:'Estado',render:r=>badge(r.estado)},
    {key:'acc',label:'Acciones',render:r=>{
      const tienePlaza=getPlazaIds(r).length>0;
      return `<div style="display:flex;gap:5px;flex-wrap:wrap">
        <button class="btn btn-ghost btn-sm" onclick="asociarPlaza(${r.id})" style="border:1px solid #c4b5fd;color:#6d28d9">🔗 ${tienePlaza?'Editar':'Asociar'} Plazas</button>
        <button class="btn btn-success btn-sm" onclick="cambiarLic(${r.id},'aprobada')">✅ Aprobar</button>
        <button class="btn btn-danger btn-sm" onclick="cambiarLic(${r.id},'rechazada')">❌ Rechazar</button>
      </div>`;
    }},
  ];

  return `
    <div style="margin-bottom:26px">
      <div style="font-size:13px;font-weight:800;color:#1a3a5c;margin-bottom:10px">📌 Designaciones pendientes de aprobación</div>
      <div class="table-wrap">${tableHTML(colsDesig,desigPend,'No hay designaciones pendientes')}</div>
    </div>
    <div>
      <div style="font-size:13px;font-weight:800;color:#1a3a5c;margin-bottom:10px">📋 Licencias pendientes (asociar plaza y aprobar)</div>
      <div class="alert-info" style="margin-bottom:10px;font-size:12px">Asociá la(s) plaza(s) afectada(s) antes de aprobar — si falta, el sistema lo va a pedir.</div>
      <div class="table-wrap">${tableHTML(colsLic,licPend,'No hay licencias pendientes')}</div>
    </div>`;
}

// ══════════════════════════════════════════════════════════════
// WIZARD DE 3 PASOS (según el instructivo oficial de "Cargar Trámite"):
//   PASO 1 — Ingresar la carátula (encabezado + rubros 4.1 a 4.5)
//   PASO 2 — Anexar plazas (asociar/desasociar las plazas afectadas,
//            agregar observaciones)
//   PASO 3 — Verificar/Autorizar trámite (controles automáticos y
//            envío a validación, o rechazo)
// Todo el trámite se completa en memoria (wizTramite) hasta el Paso 3,
// recién ahí se vuelca a las tablas reales (Designaciones/Licencias/
// Traslados/Permutas/Bajas) en estado "pendiente" para su aprobación.
// ══════════════════════════════════════════════════════════════
let wizTramite = null;

function nuevoWizTramite(){
  return { paso:1, docenteId:null, desde:'', rubros:[], datos:{}, plazasAsociadas:[], observaciones:[] };
}
function descartarWizTramite(){
  if(wizTramite && !confirm('¿Descartar este trámite en borrador? Se perderán los datos cargados.')) return;
  wizTramite=null;
  document.querySelector('.main-content').innerHTML=renderCargarTramite('nuevo');
}
function idsDePlazasPorNro(nros){
  return (nros||[]).map(n=>DB.plazas.find(p=>p.nroPlaza===n)).filter(Boolean).map(p=>p.id);
}

function renderWizardCargarTramite(){
  if(!wizTramite) wizTramite=nuevoWizTramite();
  if(wizTramite.paso===2) return renderPaso2AsociarPlazas();
  if(wizTramite.paso===3) return renderPaso3Verificar();
  return renderPaso1Caratula();
}

// ── PASO 1: Ingresar la carátula ──
function renderPaso1Caratula(){
  const docOpts=`<option value="">— Seleccioná un docente —</option>`+
    DB.docentes.filter(d=>d.estado!=='baja').map(d=>`<option value="${d.id}"${wizTramite.docenteId===d.id?' selected':''}>${d.nombre}${d.dni?' — DNI '+d.dni:''}</option>`).join('');

  const plazasDisp = DB.plazas.filter(p=>p.estado==='activa'&&p.habilitada!==false);
  const plazaOpts = plazasDisp.map(p=>`<option value="${p.nroPlaza}">[${p.nroPlaza}] ${p.materia} — ${p.turno}${p.curso?' — '+p.curso:''}</option>`).join('');
  const plazaLibreOpts = wizPlazasDesigOpts(wizTramite.desde||'', (wizTramite.datos[1]||{}).hasta||'', (wizTramite.datos[1]||{}).plaza||'');
  const cursoOpts=`<option value="">— No aplica —</option>`+DB.cursos.map(c=>`<option value="${c.nombre}">${c.nombre}</option>`).join('');
  const carOpts=CARACTERES.map(c=>`<option value="${c}">${c}</option>`).join('');
  const d1=wizTramite.datos[1]||{}, d2=wizTramite.datos[2]||{}, d3=wizTramite.datos[3]||{}, d4=wizTramite.datos[4]||{}, d5=wizTramite.datos[5]||{};
  const rchk=n=>wizTramite.rubros.includes(n)?' checked':'';
  const rdisp=n=>wizTramite.rubros.includes(n)?'block':'none';

  const avisoBorrador = (wizTramite.docenteId||wizTramite.rubros.length)
    ? `<div class="alert-warning" style="margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <span>📄 Estás editando un trámite en curso (Borrador).</span>
        <button class="btn btn-ghost btn-sm" onclick="descartarWizTramite()" style="border:1px solid #dc2626;color:#dc2626">🗑️ Descartar y empezar de nuevo</button>
      </div>` : '';

  return `
  ${avisoBorrador}
  <div style="background:#fff;border-radius:12px;padding:22px 24px;box-shadow:0 1px 6px rgba(0,0,0,0.06)">
    <div style="font-size:11px;font-weight:800;color:#94a3b8;margin-bottom:14px;letter-spacing:0.5px">PASO 1 DE 3 — INGRESAR LA CARÁTULA</div>

    <!-- ── ENCABEZADO DEL TRÁMITE (común a todos los rubros) ── -->
    <div style="background:#eff6ff;border:1px solid #93c5fd;border-radius:10px;padding:16px;margin-bottom:20px">
      <div style="font-size:12px;font-weight:800;color:#1e40af;margin-bottom:12px;text-transform:uppercase">📋 Encabezado del Trámite</div>
      <div class="form-grid-2">
        <div>${formGroup('Docente / Agente',`<select id="f-ct-doc" class="form-input" onchange="actualizarDatosDocCargarTramite()">${docOpts}</select>`,true)}</div>
        <div>${formGroup('Fecha desde (del trámite)',inputH('f-ct-desde','date',wizTramite.desde||'').replace('<input','<input onchange="wizRefrescarPlazasDesig()"'),true)}</div>
      </div>
      <div class="form-grid-2">
        <div>${formGroup('DNI',`<div style="display:flex;gap:6px"><input id="f-ct-dni" type="text" inputmode="numeric" class="form-input" value="" placeholder="Escribí el DNI y traé los datos" onkeydown="if(event.key==='Enter'){event.preventDefault();ctBuscarPorDni()}" style="flex:1"><button type="button" class="btn btn-primary btn-sm" onclick="ctBuscarPorDni()" style="white-space:nowrap">🔎 Traer datos</button></div><div style="font-size:11px;color:#64748b;margin-top:3px">Busca en todo el sistema, aunque el/la agente no sea de esta institución.</div>`)}</div>
        <div>${formGroup('Sexo',`<input id="f-ct-sexo" type="text" class="form-input" value="" readonly style="background:#f1f5f9">`)}</div>
      </div>
    </div>

    <div style="font-size:12px;font-weight:800;color:#475569;margin-bottom:10px;text-transform:uppercase">Rubros del trámite — marcá los que correspondan</div>

    <!-- 4.1 DESIGNACIONES -->
    <div style="border:1px solid #e2e8f0;border-radius:10px;margin-bottom:10px;overflow:hidden">
      <label style="display:flex;align-items:center;gap:10px;padding:12px 16px;background:#f8fafc;cursor:pointer;font-weight:700;color:#1a3a5c">
        <input type="checkbox" id="f-rubro-1" onchange="toggleRubroCargarTramite(1)"${rchk(1)}> 📌 Rubro 4.1 — Designaciones
      </label>
      <div id="rubro-box-1" style="display:${rdisp(1)};padding:16px;border-top:1px solid #e2e8f0">
        <div class="form-grid-2">
          <div>${formGroup('N° de Plaza',`<select id="f-d-plaza" class="form-input">${plazaLibreOpts}</select><div style="font-size:11px;color:#64748b;margin-top:3px">Se listan las plazas libres en el período (fecha desde del trámite → fecha de término). Para una designación pasada, indicá la fecha de término.</div>`)}</div>
          <div>${formGroup('Situación de Revista',selectH('f-d-caracter',carOpts))}</div>
        </div>
        ${formGroup('Modalidad',selectH('f-d-modalidad',MODALIDADES_DESIG.map(m=>`<option value="${m}">${m}</option>`).join('')))}
        <div class="form-grid-2">
          <div>${formGroup('Cargo',`<select id="f-d-cargo" class="form-input">${['Profesor/a Titular','Profesor/a Adjunto','Profesor/a Suplente','Preceptor/a','Director/a','Vice Director/a','Secretario/a'].map(v=>`<option value="${v}">${v}</option>`).join('')}</select>`)}</div>
          <div>${formGroup('Materia',inputH('f-d-materia','text',d1.materia||''))}</div>
        </div>
        <div class="form-grid-2">
          <div>${formGroup('Curso',selectH('f-d-curso',cursoOpts))}</div>
          <div>${formGroup('Horas semanales',inputH('f-d-horas','number',d1.horas||''))}</div>
        </div>
        <div class="form-grid-2">
          <div>${formGroup('Fecha de término (hasta)',`<input id="f-d-hasta" type="date" class="form-input" value="${d1.hasta||''}" onchange="wizRefrescarPlazasDesig()">`)}</div>
          <div></div>
        </div>
        <div style="font-size:11px;color:#94a3b8;margin-top:-6px;margin-bottom:10px">Campos del instructivo oficial no críticos para la simulación (fecha de toma de posesión, acta de adjudicación, categoría de cargo NO docente) se completan en Observaciones si hacen falta.</div>
      </div>
    </div>

    <!-- 4.2 LICENCIAS -->
    <div style="border:1px solid #e2e8f0;border-radius:10px;margin-bottom:10px;overflow:hidden">
      <label style="display:flex;align-items:center;gap:10px;padding:12px 16px;background:#f8fafc;cursor:pointer;font-weight:700;color:#1a3a5c">
        <input type="checkbox" id="f-rubro-2" onchange="toggleRubroCargarTramite(2)"${rchk(2)}> 📋 Rubro 4.2 — Licencias
      </label>
      <div id="rubro-box-2" style="display:${rdisp(2)};padding:16px;border-top:1px solid #e2e8f0">
        ${formGroup('Tipo de Licencia (Norma Legal)',selectH('f-l-tipo',OPCIONES_TIPO_LICENCIA_HTML))}
        <div class="form-grid-2">
          <div>${formGroup('Código de Licencia (situación de pago)',selectH('f-l-codigo',OPCIONES_CODIGO_LICENCIA_HTML))}</div>
          <div>${formGroup('Fecha hasta',inputH('f-l-hasta','date',d2.hasta||''))}</div>
        </div>
        ${formGroup('Motivo / Observaciones',`<textarea id="f-l-motivo" class="form-input" style="min-height:50px">${d2.motivo||''}</textarea>`)}
        <input type="hidden" id="f-l-certmedico" value="${d2.certMedico||''}">
        <div class="form-group">
          <label class="form-label">N° Certificado Médico (Salud Laboral, opcional)</label>
          <div id="certmedico-box-wiz">${renderCertMedicoBoxWizardHTML(d2.certMedico||'')}</div>
        </div>
        <div style="font-size:11px;color:#94a3b8;margin-top:-6px">Si esta licencia corresponde a una Certificación Médica ya cargada en Salud Laboral, asociala con el botón de arriba. Al enviarse el trámite, la certificación quedará vinculada a esta licencia.</div>
      </div>
    </div>

    <!-- 4.3 TRASLADOS -->
    <div style="border:1px solid #e2e8f0;border-radius:10px;margin-bottom:10px;overflow:hidden">
      <label style="display:flex;align-items:center;gap:10px;padding:12px 16px;background:#f8fafc;cursor:pointer;font-weight:700;color:#1a3a5c">
        <input type="checkbox" id="f-rubro-3" onchange="toggleRubroCargarTramite(3)"${rchk(3)}> 🔁 Rubro 4.3 — Traslados
      </label>
      <div id="rubro-box-3" style="display:${rdisp(3)};padding:16px;border-top:1px solid #e2e8f0">
        <div class="form-grid-2">
          <div>${formGroup('Plaza actual (origen)',selectH('f-trasl-origen','<option value="">— Elegí un docente arriba —</option>'))}</div>
          <div>${formGroup('Plaza destino',selectH('f-trasl-destino',`<option value="">— Elegí una plaza —</option>${plazaOpts}`))}</div>
        </div>
        ${formGroup('Causa del traslado',`<textarea id="f-trasl-causa" class="form-input" style="min-height:50px" placeholder="ej: Traslado por acercamiento al domicilio">${d3.causa||''}</textarea>`)}
        <div style="font-size:11px;color:#94a3b8;margin-top:-6px">⚠️ Al aprobarse, la plaza de origen queda liberada (se inactiva la designación actual) y se registra una nueva designación en la plaza destino.</div>
      </div>
    </div>

    <!-- 4.4 PERMUTAS -->
    <div style="border:1px solid #e2e8f0;border-radius:10px;margin-bottom:10px;overflow:hidden">
      <label style="display:flex;align-items:center;gap:10px;padding:12px 16px;background:#f8fafc;cursor:pointer;font-weight:700;color:#1a3a5c">
        <input type="checkbox" id="f-rubro-4" onchange="toggleRubroCargarTramite(4)"${rchk(4)}> 🔀 Rubro 4.4 — Permutas
      </label>
      <div id="rubro-box-4" style="display:${rdisp(4)};padding:16px;border-top:1px solid #e2e8f0">
        <div class="form-grid-2">
          <div>${formGroup('Plaza propia (origen)',selectH('f-perm-origen','<option value="">— Elegí un docente arriba —</option>'))}</div>
          <div>${formGroup('DNI del otro agente',inputH('f-perm-dni','text',d4.dniOtro||'','sin puntos'))}</div>
        </div>
        ${formGroup('Causa de la permuta',`<textarea id="f-perm-causa" class="form-input" style="min-height:50px">${d4.causa||''}</textarea>`)}
        <div style="font-size:11px;color:#94a3b8;margin-top:-6px">⚠️ Si el DNI corresponde a un/a docente con cargo activo en el sistema, al aprobarse se intercambian ambas plazas. Si no se encuentra, sólo se libera la plaza propia.</div>
      </div>
    </div>

    <!-- 4.5 BAJAS -->
    <div style="border:1px solid #e2e8f0;border-radius:10px;margin-bottom:18px;overflow:hidden">
      <label style="display:flex;align-items:center;gap:10px;padding:12px 16px;background:#f8fafc;cursor:pointer;font-weight:700;color:#1a3a5c">
        <input type="checkbox" id="f-rubro-5" onchange="toggleRubroCargarTramite(5)"${rchk(5)}> ⛔ Rubro 4.5 — Bajas
      </label>
      <div id="rubro-box-5" style="display:${rdisp(5)};padding:16px;border-top:1px solid #e2e8f0">
        <div class="form-grid-2">
          <div>${formGroup('Plaza a dar de baja',selectH('f-baja-plaza','<option value="">— Elegí un docente arriba —</option>'))}</div>
          <div>${formGroup('Motivo de la baja',selectH('f-baja-motivo',MOTIVOS_BAJA.map(m=>`<option value="${m}">${m}</option>`).join('')))}</div>
        </div>
        <div style="font-size:11px;color:#94a3b8;margin-top:-6px">⚠️ Al aprobarse, se inactiva la designación seleccionada y la plaza queda libre.</div>
      </div>
    </div>

    <div class="form-actions">
      <button class="btn btn-success" onclick="avanzarPaso1Wizard()">Siguiente — Anexar Plazas »</button>
    </div>
  </div>`;
}

function avanzarPaso1Wizard(){
  const docenteId=parseInt(v('f-ct-doc'))||null;
  const desde=v('f-ct-desde');
  if(!docenteId||!desde){ alert('Elegí un docente y la fecha desde del trámite.'); return; }
  const rubros=[1,2,3,4,5].filter(n=>document.getElementById('f-rubro-'+n)?.checked);
  if(!rubros.length){ alert('Marcá al menos un Rubro para cargar en este trámite.'); return; }

  const datos={};
  if(rubros.includes(1)){
    if(!v('f-d-plaza')||!v('f-d-caracter')||!v('f-d-modalidad')||!v('f-d-cargo')||!v('f-d-materia')){
      alert('Rubro Designaciones: completá Plaza, Situación de Revista, Modalidad, Cargo y Materia.'); return;
    }
    if(v('f-d-hasta')&&v('f-d-hasta')<desde){ alert('Rubro Designaciones: la fecha de término no puede ser anterior a la fecha desde.'); return; }
    datos[1]={plaza:v('f-d-plaza'),caracter:v('f-d-caracter'),modalidad:v('f-d-modalidad'),cargo:v('f-d-cargo'),materia:v('f-d-materia'),curso:v('f-d-curso')||'',horas:parseInt(v('f-d-horas'))||0,hasta:v('f-d-hasta')||''};
  }
  if(rubros.includes(2)){
    datos[2]={tipo:v('f-l-tipo'),codigo:v('f-l-codigo'),hasta:v('f-l-hasta')||'',motivo:(document.getElementById('f-l-motivo')?.value||'').trim(),certMedico:(v('f-l-certmedico')||'').trim()};
  }
  if(rubros.includes(3)){
    if(!v('f-trasl-origen')||!v('f-trasl-destino')){ alert('Rubro Traslados: elegí plaza de origen y destino.'); return; }
    datos[3]={origen:v('f-trasl-origen'),destino:v('f-trasl-destino'),causa:(document.getElementById('f-trasl-causa')?.value||'').trim()};
  }
  if(rubros.includes(4)){
    if(!v('f-perm-origen')){ alert('Rubro Permutas: elegí la plaza propia de origen.'); return; }
    datos[4]={origen:v('f-perm-origen'),dniOtro:v('f-perm-dni')||'',causa:(document.getElementById('f-perm-causa')?.value||'').trim()};
  }
  if(rubros.includes(5)){
    if(!v('f-baja-plaza')){ alert('Rubro Bajas: elegí la plaza a dar de baja.'); return; }
    datos[5]={plaza:v('f-baja-plaza'),motivo:v('f-baja-motivo')};
  }

  wizTramite.docenteId=docenteId;
  wizTramite.desde=desde;
  wizTramite.rubros=rubros;
  wizTramite.datos=datos;
  wizTramite.paso=2;
  document.querySelector('.main-content').innerHTML=renderCargarTramite('nuevo');
}

// Plazas para el Rubro 4.1: libres en el período pedido (desde → hasta). Una
// plaza ocupada hoy puede estar libre para una designación pasada, y una plaza
// ya cerrada sirve si su cierre es posterior a la fecha desde.
function wizPlazaDisponible(p, desde, hasta){
  if(p.habilitada===false) return {ok:false, motivo:'deshabilitada'};
  if(p.estado==='cerrada'&&!(p.fechaCierre&&desde&&String(p.fechaCierre).slice(0,10)>=desde)) return {ok:false, motivo:'cerrada'};
  const ini=desde||new Date().toISOString().split('T')[0], fin=hasta||'9999-12-31';
  const choca=(DB.designaciones||[]).find(d=>d.nroPlaza===p.nroPlaza&&!['anulada','rechazada'].includes(d.estado)
    &&(d.desde||'0000')<=fin&&(!d.hasta||d.hasta>=ini));
  if(choca){ const dc=(DB.docentes||[]).find(x=>x.id===choca.docenteId); return {ok:false, motivo:`ocupada por ${dc?(dc.apellido?dc.apellido+', '+(dc.nombres||''):dc.nombre):'—'} ${fmtDate(choca.desde)}${choca.hasta?' → '+fmtDate(choca.hasta):' en adelante'}`}; }
  return {ok:true};
}
function wizPlazasDesigOpts(desde, hasta, sel){
  const libres=[], ocupadas=[];
  (DB.plazas||[]).forEach(p=>{ const r=wizPlazaDisponible(p,desde,hasta), txt=`[${p.nroPlaza}] ${p.materia} — ${p.turno}${p.curso?' — '+p.curso:''}`;
    if(r.ok) libres.push(`<option value="${p.nroPlaza}"${p.nroPlaza===sel?' selected':''}>${txt}</option>`);
    else ocupadas.push(`<option value="" disabled>${txt} (${r.motivo})</option>`); });
  return `<option value="">${libres.length?'— Elegí una plaza —':'— No hay plazas libres en ese período —'}</option>${libres.join('')}${ocupadas.length?`<optgroup label="No disponibles en el período">${ocupadas.join('')}</optgroup>`:''}`;
}
function wizRefrescarPlazasDesig(){
  const sel=document.getElementById('f-d-plaza'); if(!sel) return;
  const desde=(document.getElementById('f-ct-desde')||{}).value||'', hasta=(document.getElementById('f-d-hasta')||{}).value||'';
  sel.innerHTML=wizPlazasDesigOpts(desde,hasta,sel.value);
}
// Plazas vinculadas al docente seleccionado en el trámite: las que ocupa
// actualmente (vía designación activa) + las elegidas en los rubros del Paso 1.
// Así "Plazas disponibles" del Paso 2 no mezcla plazas de otros/as docentes.
function plazasRelevantesWizard(){
  const docenteId=wizTramite.docenteId;
  const set=new Set();
  DB.plazas.forEach(p=>{
    const ocup=plazaOcupante(p.nroPlaza);
    if(ocup && ocup.tipo==='docente' && ocup.desig && ocup.desig.docenteId===docenteId) set.add(p.nroPlaza);
  });
  const d=wizTramite.datos||{};
  if(d[1]?.plaza) set.add(d[1].plaza);
  if(d[3]?.origen) set.add(d[3].origen);
  if(d[3]?.destino) set.add(d[3].destino);
  if(d[4]?.origen) set.add(d[4].origen);
  if(d[5]?.plaza) set.add(d[5].plaza);
  return set;
}
// ── PASO 2: Anexar plazas al trámite ──
function renderPaso2AsociarPlazas(){
  const doc=DB.docentes.find(d=>d.id===wizTramite.docenteId);
  const asociadas=wizTramite.plazasAsociadas;
  const relevantes=plazasRelevantesWizard();
  const elegidas=Object.values(wizTramite.datos||{}).map(x=>x&&(x.plaza||x.origen||x.destino)).filter(Boolean);
  const disponibles=DB.plazas.filter(p=>(p.estado==='activa'||elegidas.includes(p.nroPlaza))&&p.habilitada!==false&&!asociadas.includes(p.nroPlaza)&&relevantes.has(p.nroPlaza));

  const colsAsoc=[
    {key:'plaza',label:'Plaza',render:r=>`<code style="background:#f1f5f9;padding:2px 7px;border-radius:5px">${r}</code>`},
    {key:'det',label:'Detalle',render:r=>{ const p=DB.plazas.find(x=>x.nroPlaza===r); return p?`${p.materia} — ${p.turno}${p.curso?' — '+p.curso:''}`:'—'; }},
    {key:'acc',label:'',render:r=>`<button class="btn btn-danger btn-sm" onclick="quitarPlazaWizard('${r}')">✕ Eliminar</button>`},
  ];

  const filasDisp = disponibles.map(p=>`
    <label style="display:flex;align-items:center;gap:8px;padding:7px 4px;border-bottom:1px solid #f1f5f9;font-size:13px;cursor:pointer">
      <input type="checkbox" class="wiz-plaza-chk" value="${p.nroPlaza}">
      <span>[${p.nroPlaza}] ${p.materia} — ${p.turno}${p.curso?' — '+p.curso:''}</span>
    </label>`).join('');

  const obsHTML = wizTramite.observaciones.length
    ? wizTramite.observaciones.map(o=>`<div style="font-size:12px;color:#475569;padding:6px 0;border-bottom:1px solid #f1f5f9">📝 ${o}</div>`).join('')
    : `<div style="font-size:12px;color:#94a3b8">Sin observaciones cargadas.</div>`;

  return `
  <div style="background:#fff;border-radius:12px;padding:22px 24px;box-shadow:0 1px 6px rgba(0,0,0,0.06)">
    <div style="font-size:11px;font-weight:800;color:#94a3b8;margin-bottom:14px;letter-spacing:0.5px">PASO 2 DE 3 — ANEXAR PLAZAS AL TRÁMITE</div>

    <div style="background:#eff6ff;border:1px solid #93c5fd;border-radius:10px;padding:12px 16px;margin-bottom:20px;font-size:13px">
      <strong>${doc?.nombre||'—'}</strong> — Desde ${fmtDate(wizTramite.desde)} —
      Rubros: ${wizTramite.rubros.map(n=>({1:'Designaciones',2:'Licencias',3:'Traslados',4:'Permutas',5:'Bajas'}[n])).join(', ')}
    </div>

    <div style="font-size:12px;font-weight:800;color:#1a3a5c;margin-bottom:8px;text-transform:uppercase">Plazas actualmente asociadas al trámite</div>
    <div class="table-wrap" style="margin-bottom:18px">${tableHTML(colsAsoc,asociadas,'No existen plazas asociadas al trámite todavía.')}</div>

    <div style="font-size:12px;font-weight:800;color:#1a3a5c;margin-bottom:8px;text-transform:uppercase">Plazas disponibles para el trámite</div>
    <div style="max-height:260px;overflow-y:auto;border:1px solid #e2e8f0;border-radius:8px;padding:4px 10px;margin-bottom:10px">
      ${filasDisp||'<div style="padding:10px;color:#94a3b8;font-size:12px">No hay plazas disponibles — sólo se muestran las plazas vinculadas al docente seleccionado (las que ocupa actualmente o las elegidas en los rubros del Paso 1).</div>'}
    </div>
    <div class="form-actions" style="margin-bottom:22px">
      <button class="btn btn-primary" onclick="asociarPlazasWizard()">➕ Asociar plazas seleccionadas al trámite</button>
    </div>

    <div style="font-size:12px;font-weight:800;color:#1a3a5c;margin-bottom:8px;text-transform:uppercase">Observaciones</div>
    <div style="background:#f8fafc;border-radius:8px;padding:12px;margin-bottom:22px">
      ${obsHTML}
      <div style="display:flex;gap:8px;margin-top:10px">
        <textarea id="wiz-obs-nueva" class="form-input" style="min-height:40px;flex:1" placeholder="Agregar una observación..."></textarea>
        <button class="btn btn-ghost" style="border:1px solid #94a3b8;white-space:nowrap" onclick="agregarObservacionWizard()">📝 Agregar</button>
      </div>
    </div>

    <div class="form-actions" style="justify-content:space-between">
      <div style="display:flex;gap:8px">
        <button class="btn btn-ghost" onclick="volverPaso1Wizard()">« Volver a editar carátula</button>
        <button class="btn btn-danger" onclick="eliminarWizTramite()">🗑️ Eliminar Trámite</button>
      </div>
      <div style="display:flex;gap:8px">
        <button class="btn btn-ghost" style="border:1px solid #1a3a5c;color:#1a3a5c" onclick="salirGuardarWizard()">💾 Salir y Guardar</button>
        <button class="btn btn-success" ${asociadas.length?'':'disabled style="opacity:0.5;cursor:not-allowed"'} onclick="irPaso3Wizard()">✅ Verificar Estado del Trámite</button>
      </div>
    </div>
  </div>`;
}

function quitarPlazaWizard(nroPlaza){
  wizTramite.plazasAsociadas = wizTramite.plazasAsociadas.filter(n=>n!==nroPlaza);
  document.querySelector('.main-content').innerHTML=renderCargarTramite('nuevo');
}
function asociarPlazasWizard(){
  const nuevas=Array.from(document.querySelectorAll('.wiz-plaza-chk:checked')).map(el=>el.value);
  if(!nuevas.length){ alert('Seleccioná al menos una plaza para asociar.'); return; }
  nuevas.forEach(n=>{ if(!wizTramite.plazasAsociadas.includes(n)) wizTramite.plazasAsociadas.push(n); });
  document.querySelector('.main-content').innerHTML=renderCargarTramite('nuevo');
}
function agregarObservacionWizard(){
  const txt=(document.getElementById('wiz-obs-nueva')?.value||'').trim();
  if(!txt) return;
  wizTramite.observaciones.push(txt);
  document.querySelector('.main-content').innerHTML=renderCargarTramite('nuevo');
}
function volverPaso1Wizard(){
  wizTramite.paso=1;
  document.querySelector('.main-content').innerHTML=renderCargarTramite('nuevo');
}
function salirGuardarWizard(){
  showToast('💾 Trámite guardado como borrador — podés continuarlo cuando quieras desde "Nuevo Trámite"','#1e40af');
  navigate(currentSection||'cargar-tramite');
}
function eliminarWizTramite(){
  if(!confirm('¿Eliminar este trámite? Se perderán todos los datos cargados.')) return;
  wizTramite=null;
  showToast('🗑️ Trámite eliminado','#991b1b');
  document.querySelector('.main-content').innerHTML=renderCargarTramite('nuevo');
}
function irPaso3Wizard(){
  if(!wizTramite.plazasAsociadas.length){ alert('Tenés que asociar al menos una plaza antes de verificar el trámite.'); return; }
  wizTramite.paso=3;
  document.querySelector('.main-content').innerHTML=renderCargarTramite('nuevo');
}

// ── PASO 3: Verificar Estado del Trámite ──
function renderPaso3Verificar(){
  const doc=DB.docentes.find(d=>d.id===wizTramite.docenteId);
  const controles=[];
  // Control: plazas asociadas
  controles.push({ok:wizTramite.plazasAsociadas.length>0, txt:`Plazas asociadas al trámite (${wizTramite.plazasAsociadas.length})`});
  // Control: superposición de turno para la nueva designación (rubro 4.1)
  if(wizTramite.rubros.includes(1)){
    const d1=wizTramite.datos[1];
    const plaza=DB.plazas.find(p=>p.nroPlaza===d1.plaza);
    if(plaza&&plaza.turno){
      const chk=chequearCompatibilidadTurno(wizTramite.docenteId, plaza.turno);
      controles.push({ok:chk.ok, txt:chk.ok?'Control de superposición de turno — Superado':`Control de superposición de turno — NO superado (ya tiene cargo en turno "${chk.conflictos[0]}")`});
    }
    controles.push({ok:plaza?plaza.habilitada!==false:false, txt:'Control de plaza habilitada para designar'});
  }
  // Control: licencia con plaza y tipo
  if(wizTramite.rubros.includes(2)){
    controles.push({ok:!!wizTramite.datos[2].tipo, txt:'Tipo de Licencia (Norma Legal) seleccionado'});
  }
  // Control: traslados/permutas/bajas con plaza de origen del docente
  if(wizTramite.rubros.includes(3)){
    const d3=wizTramite.datos[3];
    const tienePlaza=DB.designaciones.some(d=>d.docenteId===wizTramite.docenteId&&d.nroPlaza===d3.origen&&d.estado==='activa');
    controles.push({ok:tienePlaza, txt:tienePlaza?'El/la docente tiene designación activa en la plaza de origen':'⚠️ No se encontró designación activa del docente en la plaza de origen declarada'});
  }
  if(wizTramite.rubros.includes(4)){
    const d4=wizTramite.datos[4];
    const tienePlaza=DB.designaciones.some(d=>d.docenteId===wizTramite.docenteId&&d.nroPlaza===d4.origen&&d.estado==='activa');
    controles.push({ok:tienePlaza, txt:tienePlaza?'El/la docente tiene designación activa en la plaza propia':'⚠️ No se encontró designación activa del docente en la plaza propia declarada'});
  }
  if(wizTramite.rubros.includes(5)){
    const d5=wizTramite.datos[5];
    const tienePlaza=DB.designaciones.some(d=>d.docenteId===wizTramite.docenteId&&d.nroPlaza===d5.plaza&&d.estado==='activa');
    controles.push({ok:tienePlaza, txt:tienePlaza?'El/la docente tiene designación activa en la plaza a dar de baja':'⚠️ No se encontró designación activa del docente en la plaza declarada'});
  }

  const controlesHTML = controles.map(c=>`
    <div style="display:flex;align-items:center;gap:8px;padding:5px 0;font-size:12.5px;color:${c.ok?'#166534':'#92400e'}">
      <span>${c.ok?'✅':'⚠️'}</span><span>${c.txt}</span>
    </div>`).join('');

  return `
  <div style="background:#fff;border-radius:12px;padding:22px 24px;box-shadow:0 1px 6px rgba(0,0,0,0.06)">
    <div style="font-size:11px;font-weight:800;color:#94a3b8;margin-bottom:14px;letter-spacing:0.5px">PASO 3 DE 3 — VERIFICAR / AUTORIZAR TRÁMITE</div>

    <div style="background:#eff6ff;border:1px solid #93c5fd;border-radius:10px;padding:12px 16px;margin-bottom:20px;font-size:13px">
      <strong>${doc?.nombre||'—'}</strong> — Desde ${fmtDate(wizTramite.desde)} —
      Plazas: ${wizTramite.plazasAsociadas.join(', ')||'—'}
    </div>

    <div style="border:1px solid #e2e8f0;border-radius:10px;padding:14px 16px;margin-bottom:22px">
      <div style="font-size:12px;font-weight:800;color:#1a3a5c;margin-bottom:8px;text-transform:uppercase">Resultado de los controles realizados</div>
      ${controlesHTML}
    </div>

    <div class="form-actions" style="justify-content:space-between">
      <div style="display:flex;gap:8px">
        <button class="btn btn-ghost" onclick="volverPaso2Wizard()">« Volver a editar</button>
        <button class="btn btn-danger" onclick="eliminarWizTramite()">🗑️ Eliminar Trámite</button>
      </div>
      <button class="btn btn-success" onclick="enviarTramiteWizard()">📨 Enviar a Validación</button>
    </div>
  </div>`;
}
function volverPaso2Wizard(){
  wizTramite.paso=2;
  document.querySelector('.main-content').innerHTML=renderCargarTramite('nuevo');
}

// Vuelca el wizTramite completo a las tablas reales, en estado "pendiente"
// (equivalente al estado "Enviado" del instructivo), y queda a la espera
// de aprobación/rechazo desde la pestaña Seguimiento (o Traslados/
// Permutas/Bajas, según corresponda).
function enviarTramiteWizard(){
  const { docenteId, desde, rubros, datos, plazasAsociadas, observaciones } = wizTramite;
  const obsTxt = observaciones.length?` Observaciones: ${observaciones.join(' | ')}.`:'';
  const resumen=[];

  if(rubros.includes(1)){
    const d1=datos[1];
    const nueva={
      id:uid(), nroPlaza:d1.plaza, docenteId, caracter:d1.caracter, modalidad:d1.modalidad,
      cargo:d1.cargo, materia:d1.materia, curso:d1.curso, horas:d1.horas, desde, hasta:d1.hasta||'', estado:'pendiente',
      docenteTitularId:null, desigTitularId:null,
      funcionarioAutorizante:nombreActor(), fechaAutorizacion:new Date().toISOString().split('T')[0],
    };
    registrarHistorial(nueva,'INGRESO FORMULARIO',`Cargado desde CARGAR TRAMITE — Paso 3 (Enviado a Validación). Pendiente de aprobación por un superior.${obsTxt}`);
    DB.designaciones.push(nueva);
    resumen.push('Designación (pendiente de aprobación)');
  }

  if(rubros.includes(2)){
    const d2=datos[2];
    const nroExp=generarNroExpLicencia(d2.tipo, desde, d2.codigo);
    const nueva={
      id:uid(), docenteId, tipo:d2.tipo, desde, hasta:d2.hasta,
      motivo:d2.motivo, normaLegal:NORMA_LEGAL_POR_TIPO[d2.tipo]||'', nroExp, estado:'pendiente',
      plazaIds:idsDePlazasPorNro(plazasAsociadas), nroCertificadoMedico:d2.certMedico||'',
    };
    let obsCertTxt=obsTxt;
    if(d2.certMedico){
      const cert=(DB.certificacionesMedicas||[]).find(c=>c.nroCertificadoMedico===d2.certMedico);
      if(cert){
        cert.licenciaId=nueva.id;
        cert.estadoCerti='Cargado';
        registrarHistorial(cert,'LICENCIA ASOCIADA',`Licencia N° ${nroExp} cargada desde CARGAR TRAMITE y asociada a esta certificación.`);
        obsCertTxt+=` Asociada a la Certificación Médica N° ${d2.certMedico}.`;
      } else {
        obsCertTxt+=` ⚠️ N° Certificado Médico ${d2.certMedico} ingresado pero no se encontró una Certificación Médica con ese número.`;
      }
    }
    registrarHistorial(nueva,'INGRESO FORMULARIO',`Cargado desde CARGAR TRAMITE — Paso 3 (Enviado a Validación). Plazas asociadas: ${plazasAsociadas.join(', ')}.${obsCertTxt}`);
    DB.licencias.push(nueva);
    resumen.push('Licencia');
  }

  if(rubros.includes(3)){
    const d3=datos[3];
    const nroExp=generarNroTramiteGenerico('TR', DB.traslados, desde);
    const nueva={ id:uid(), docenteId, nroPlazaOrigen:d3.origen, nroPlazaDestino:d3.destino, causa:d3.causa, desde, estado:'pendiente', nroExp };
    registrarHistorial(nueva,'INGRESO FORMULARIO',`Cargado desde CARGAR TRAMITE — Paso 3 (Enviado a Validación).${obsTxt}`);
    DB.traslados.push(nueva);
    resumen.push('Traslado');
  }

  if(rubros.includes(4)){
    const d4=datos[4];
    const nroExp=generarNroTramiteGenerico('PM', DB.permutas, desde);
    const nueva={ id:uid(), docenteId, nroPlazaOrigen:d4.origen, dniOtroAgente:d4.dniOtro, causa:d4.causa, desde, estado:'pendiente', nroExp };
    registrarHistorial(nueva,'INGRESO FORMULARIO',`Cargado desde CARGAR TRAMITE — Paso 3 (Enviado a Validación).${obsTxt}`);
    DB.permutas.push(nueva);
    resumen.push('Permuta');
  }

  if(rubros.includes(5)){
    const d5=datos[5];
    const nroExp=generarNroTramiteGenerico('BJ', DB.bajasTramite, desde);
    const nueva={ id:uid(), docenteId, nroPlaza:d5.plaza, motivo:d5.motivo, desde, estado:'pendiente', nroExp };
    registrarHistorial(nueva,'INGRESO FORMULARIO',`Cargado desde CARGAR TRAMITE — Paso 3 (Enviado a Validación).${obsTxt}`);
    DB.bajasTramite.push(nueva);
    resumen.push('Baja');
  }

  if(rubros.includes(1)||rubros.includes(2)) cargarTramiteTabActivo='pendientes';
  else if(rubros.includes(3)) cargarTramiteTabActivo='traslados';
  else if(rubros.includes(4)) cargarTramiteTabActivo='permutas';
  else if(rubros.includes(5)) cargarTramiteTabActivo='bajas';

  wizTramite=null;
  showToast(`✅ Trámite enviado a validación (${resumen.join(' + ')})`,'#166534');
  navigate('cargar-tramite');
}

// ── GESTIÓN / APROBACIÓN: TRASLADOS ──
function renderGestionTraslados(){
  const cols=[
    {key:'doc',label:'Docente',render:r=>DB.docentes.find(d=>d.id===r.docenteId)?.nombre||'—'},
    {key:'nroExp',label:'N° Trámite',render:r=>`<span style="background:#ede9fe;color:#6d28d9;padding:2px 7px;border-radius:5px;font-size:11px;font-weight:700">${r.nroExp}</span>`},
    {key:'origen',label:'Plaza Origen',render:r=>r.nroPlazaOrigen},
    {key:'destino',label:'Plaza Destino',render:r=>r.nroPlazaDestino},
    {key:'causa',label:'Causa'},
    {key:'desde',label:'Desde',render:r=>fmtDate(r.desde)},
    {key:'estado',label:'Estado',render:r=>badge(r.estado)},
    {key:'acc',label:'Acciones',render:r=>r.estado==='pendiente'?`
      <div style="display:flex;gap:5px">
        <button class="btn btn-success btn-sm" onclick="cambiarTraslado(${r.id},'aprobada')">✅ Aprobar</button>
        <button class="btn btn-danger btn-sm" onclick="cambiarTraslado(${r.id},'rechazada')">❌ Rechazar</button>
      </div>`:'<span style="color:#94a3b8;font-size:12px">—</span>'},
  ];
  return `<div class="table-wrap">${tableHTML(cols,DB.traslados,'No hay traslados cargados')}</div>`;
}
function cambiarTraslado(id, estado){
  const tr=DB.traslados.find(x=>x.id===id);
  if(!tr) return;
  if(estado==='rechazada'){ abrirModalMotivoRechazo('traslado', id); return; }
  if(!verificarControlesOAvisar('traslado',tr)) return;
  tr.estado='aprobada';
  registrarHistorial(tr,'APROBADO','');
  // Libera la plaza de origen: inactiva la designación activa del docente en esa plaza
  const desigOrigen=DB.designaciones.find(d=>d.docenteId===tr.docenteId&&d.nroPlaza===tr.nroPlazaOrigen&&d.estado==='activa');
  if(desigOrigen){
    desigOrigen.estado='inactiva'; desigOrigen.hasta=tr.desde;
    registrarHistorial(desigOrigen,'INACTIVADA POR TRASLADO',`Traslado ${tr.nroExp} a plaza ${tr.nroPlazaDestino}.`);
    // Registra la nueva designación en la plaza destino, copiando los datos del cargo
    const nueva={
      id:uid(), nroPlaza:tr.nroPlazaDestino, docenteId:tr.docenteId, caracter:desigOrigen.caracter,
      modalidad:'Traslado', cargo:desigOrigen.cargo, materia:desigOrigen.materia, curso:desigOrigen.curso,
      horas:desigOrigen.horas, desde:tr.desde, hasta:'', estado:'activa',
      docenteTitularId:null, desigTitularId:null,
      funcionarioAutorizante:nombreActor(), fechaAutorizacion:new Date().toISOString().split('T')[0],
    };
    registrarHistorial(nueva,'INGRESO FORMULARIO',`Alta por Traslado ${tr.nroExp} desde plaza ${tr.nroPlazaOrigen}.`);
    DB.designaciones.push(nueva);
  }
  showToast('✅ Traslado aprobado — plaza de origen liberada','#166534');
  navigate('cargar-tramite');
}
function finalizarRechazoTraslado(id, motivo){
  const tr=DB.traslados.find(x=>x.id===id);
  if(!tr) return;
  tr.estado='rechazada';
  registrarHistorial(tr,'RECHAZADO',motivo);
  showToast('❌ Traslado rechazado','#991b1b');
  navigate('cargar-tramite');
}

// ── GESTIÓN / APROBACIÓN: PERMUTAS ──
function renderGestionPermutas(){
  const cols=[
    {key:'doc',label:'Docente',render:r=>DB.docentes.find(d=>d.id===r.docenteId)?.nombre||'—'},
    {key:'nroExp',label:'N° Trámite',render:r=>`<span style="background:#ede9fe;color:#6d28d9;padding:2px 7px;border-radius:5px;font-size:11px;font-weight:700">${r.nroExp}</span>`},
    {key:'origen',label:'Plaza Propia',render:r=>r.nroPlazaOrigen},
    {key:'dniOtro',label:'DNI Otro Agente',render:r=>r.dniOtroAgente||'—'},
    {key:'causa',label:'Causa'},
    {key:'desde',label:'Desde',render:r=>fmtDate(r.desde)},
    {key:'estado',label:'Estado',render:r=>badge(r.estado)},
    {key:'acc',label:'Acciones',render:r=>r.estado==='pendiente'?`
      <div style="display:flex;gap:5px">
        <button class="btn btn-success btn-sm" onclick="cambiarPermuta(${r.id},'aprobada')">✅ Aprobar</button>
        <button class="btn btn-danger btn-sm" onclick="cambiarPermuta(${r.id},'rechazada')">❌ Rechazar</button>
      </div>`:'<span style="color:#94a3b8;font-size:12px">—</span>'},
  ];
  return `<div class="table-wrap">${tableHTML(cols,DB.permutas,'No hay permutas cargadas')}</div>`;
}
function cambiarPermuta(id, estado){
  const pm=DB.permutas.find(x=>x.id===id);
  if(!pm) return;
  if(estado==='rechazada'){ abrirModalMotivoRechazo('permuta', id); return; }
  if(!verificarControlesOAvisar('permuta',pm)) return;
  pm.estado='aprobada';
  registrarHistorial(pm,'APROBADO','');
  const desigPropia=DB.designaciones.find(d=>d.docenteId===pm.docenteId&&d.nroPlaza===pm.nroPlazaOrigen&&d.estado==='activa');
  const dniLimpio=(pm.dniOtroAgente||'').replace(/\D/g,'');
  const otroDoc=dniLimpio?DB.docentes.find(d=>(d.dni||'').replace(/\D/g,'')===dniLimpio):null;
  const desigOtro=otroDoc?DB.designaciones.find(d=>d.docenteId===otroDoc.id&&d.estado==='activa'):null;
  if(desigPropia && desigOtro){
    // Intercambio completo: cada docente pasa a ocupar la plaza del otro
    const plazaA=desigPropia.nroPlaza, plazaB=desigOtro.nroPlaza;
    desigPropia.estado='inactiva'; desigPropia.hasta=pm.desde;
    desigOtro.estado='inactiva'; desigOtro.hasta=pm.desde;
    registrarHistorial(desigPropia,'INACTIVADA POR PERMUTA',`Permuta ${pm.nroExp} con DNI ${pm.dniOtroAgente}.`);
    registrarHistorial(desigOtro,'INACTIVADA POR PERMUTA',`Permuta ${pm.nroExp}.`);
    const nuevaA={id:uid(),nroPlaza:plazaB,docenteId:pm.docenteId,caracter:desigPropia.caracter,modalidad:'Permuta',cargo:desigPropia.cargo,materia:desigPropia.materia,curso:desigPropia.curso,horas:desigPropia.horas,desde:pm.desde,hasta:'',estado:'activa',docenteTitularId:null,desigTitularId:null,funcionarioAutorizante:nombreActor(),fechaAutorizacion:new Date().toISOString().split('T')[0]};
    const nuevaB={id:uid(),nroPlaza:plazaA,docenteId:otroDoc.id,caracter:desigOtro.caracter,modalidad:'Permuta',cargo:desigOtro.cargo,materia:desigOtro.materia,curso:desigOtro.curso,horas:desigOtro.horas,desde:pm.desde,hasta:'',estado:'activa',docenteTitularId:null,desigTitularId:null,funcionarioAutorizante:nombreActor(),fechaAutorizacion:new Date().toISOString().split('T')[0]};
    registrarHistorial(nuevaA,'INGRESO FORMULARIO',`Alta por Permuta ${pm.nroExp}.`);
    registrarHistorial(nuevaB,'INGRESO FORMULARIO',`Alta por Permuta ${pm.nroExp}.`);
    DB.designaciones.push(nuevaA, nuevaB);
  } else if(desigPropia){
    // No se encontró al otro agente en el sistema: sólo se libera la plaza propia
    desigPropia.estado='inactiva'; desigPropia.hasta=pm.desde;
    registrarHistorial(desigPropia,'INACTIVADA POR PERMUTA',`Permuta ${pm.nroExp} — otro agente (DNI ${pm.dniOtroAgente}) no encontrado en el sistema; sólo se liberó la plaza propia.`);
  }
  showToast('✅ Permuta aprobada','#166534');
  navigate(currentSection||'cargar-tramite');
}
function finalizarRechazoPermuta(id, motivo){
  const pm=DB.permutas.find(x=>x.id===id);
  if(!pm) return;
  pm.estado='rechazada';
  registrarHistorial(pm,'RECHAZADO',motivo);
  showToast('❌ Permuta rechazada','#991b1b');
  navigate(currentSection||'cargar-tramite');
}

// ── GESTIÓN / APROBACIÓN: BAJAS ──
function renderGestionBajas(){
  const cols=[
    {key:'doc',label:'Docente',render:r=>DB.docentes.find(d=>d.id===r.docenteId)?.nombre||'—'},
    {key:'nroExp',label:'N° Trámite',render:r=>`<span style="background:#ede9fe;color:#6d28d9;padding:2px 7px;border-radius:5px;font-size:11px;font-weight:700">${r.nroExp}</span>`},
    {key:'plaza',label:'Plaza',render:r=>r.nroPlaza},
    {key:'motivo',label:'Motivo'},
    {key:'desde',label:'Desde',render:r=>fmtDate(r.desde)},
    {key:'estado',label:'Estado',render:r=>badge(r.estado)},
    {key:'acc',label:'Acciones',render:r=>r.estado==='pendiente'?`
      <div style="display:flex;gap:5px">
        <button class="btn btn-success btn-sm" onclick="cambiarBajaTramite(${r.id},'aprobada')">✅ Aprobar</button>
        <button class="btn btn-danger btn-sm" onclick="cambiarBajaTramite(${r.id},'rechazada')">❌ Rechazar</button>
      </div>`:'<span style="color:#94a3b8;font-size:12px">—</span>'},
  ];
  return `<div class="table-wrap">${tableHTML(cols,DB.bajasTramite,'No hay bajas cargadas')}</div>`;
}
function cambiarBajaTramite(id, estado){
  const bj=DB.bajasTramite.find(x=>x.id===id);
  if(!bj) return;
  if(estado==='rechazada'){ abrirModalMotivoRechazo('baja', id); return; }
  if(!verificarControlesOAvisar('baja',bj)) return;
  bj.estado='aprobada';
  registrarHistorial(bj,'APROBADO','');
  const desig=DB.designaciones.find(d=>d.docenteId===bj.docenteId&&d.nroPlaza===bj.nroPlaza&&d.estado==='activa');
  if(desig){
    desig.estado='inactiva'; desig.hasta=bj.desde;
    registrarHistorial(desig,'INACTIVADA POR BAJA',`Baja ${bj.nroExp} — Motivo: ${bj.motivo}.`);
  }
  showToast('✅ Baja aprobada — designación inactivada','#166534');
  navigate(currentSection||'cargar-tramite');
}
function finalizarRechazoBaja(id, motivo){
  const bj=DB.bajasTramite.find(x=>x.id===id);
  if(!bj) return;
  bj.estado='rechazada';
  registrarHistorial(bj,'RECHAZADO',motivo);
  showToast('❌ Baja rechazada','#991b1b');
  navigate(currentSection||'cargar-tramite');
}

// Ciudad/localidad de la institución, deducida de la dirección (ej. "Av. San Martín 200, Federal, Entre Ríos" → "Federal")
function ciudadInst(inst){
  if(!inst) return 'Federal';
  const partes=(inst.direccion||'').split(',').map(s=>s.trim()).filter(Boolean);
  return partes.length>=2 ? partes[partes.length-2] : 'Federal';
}
function campoNotif(label, val, full){
  return `<div class="campo${full?' full':''}"><label>${label}</label><div class="val">${val||''}</div></div>`;
}
function estilosNotifSimple(){
  return `
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:Georgia,'Times New Roman',serif;background:#e5e7eb;padding:20px 0;color:#111}
  .page{background:#fff;width:210mm;min-height:297mm;margin:0 auto 20px;padding:18mm 16mm;box-shadow:0 2px 10px rgba(0,0,0,.15);position:relative}
  .header{text-align:center;border-bottom:2px solid #1a3a5c;padding-bottom:10px;margin-bottom:14px}
  .header .inst{font-size:13pt;font-weight:bold;color:#1a3a5c;text-transform:uppercase}
  .header .dep,.header .cge{font-size:9pt;color:#475569}
  .titulo-doc{text-align:center;font-size:15pt;font-weight:bold;margin:14px 0 4px;text-transform:uppercase}
  .subtitulo-doc{text-align:center;font-size:9.5pt;color:#475569;margin-bottom:14px}
  .intro{font-size:10pt;text-align:justify;margin-bottom:16px;line-height:1.5}
  .seccion{margin-bottom:16px}
  .seccion-title{font-size:10.5pt;font-weight:bold;color:#1a3a5c;border-bottom:1px solid #1a3a5c;padding-bottom:3px;margin-bottom:8px;text-transform:uppercase}
  .campo-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:8px 20px}
  .campo{margin-bottom:6px}
  .campo label{display:block;font-size:8pt;font-weight:bold;text-transform:uppercase;color:#475569}
  .campo .val{font-size:10.5pt;border-bottom:1px solid #94a3b8;padding:2px 0;min-height:16px}
  .campo.full{grid-column:1/-1}
  ul.condiciones{font-size:9.5pt;padding-left:18px;line-height:1.6}
  .firma-bloque{display:flex;justify-content:space-between;margin-top:40px;gap:20px}
  .firma-cel{flex:1;text-align:center;border-top:1px solid #000;padding-top:6px;font-size:9pt}
  .fecha-notif{margin-top:24px;font-size:10pt}
  .acuse{page-break-before:always;border-top:2px dashed #94a3b8;padding-top:16px;margin-top:20px}
  .acuse-title{text-align:center;font-size:11pt;font-weight:bold;text-transform:uppercase;margin-bottom:14px}
  .acuse p{font-size:10pt;line-height:1.7;margin-bottom:16px;text-align:justify}
  .footer-legal{font-size:7.5pt;color:#64748b;margin-top:30px;border-top:1px solid #cbd5e1;padding-top:8px;text-align:justify}
  table.tabla-plazas{width:100%;border-collapse:collapse;margin-top:6px;font-size:8.5pt}
  table.tabla-plazas th{background:#f1f5f9;padding:4px 6px;text-align:left;border:1px solid #cbd5e1;font-size:7.5pt;text-transform:uppercase}
  table.tabla-plazas td{padding:4px 6px;border:1px solid #cbd5e1}
  .inst-subtitulo{font-size:8.5pt;font-weight:bold;color:#475569;margin:8px 0 2px}
  .print-btn{position:fixed;top:14px;right:14px;background:#1a3a5c;color:#fff;border:none;padding:10px 22px;border-radius:8px;font-size:13pt;cursor:pointer;font-family:Arial,sans-serif;font-weight:600;box-shadow:0 2px 8px rgba(0,0,0,.25);z-index:999}
  @media print{
    body{background:#fff;padding:0}
    .page{box-shadow:none;margin:0;width:auto;min-height:auto}
    .print-btn{display:none}
  }
  `;
}

function estilosFU01(){
  return `
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:Arial,Helvetica,sans-serif;font-size:10pt;color:#000;background:#e5e5e5}
  .page{width:210mm;min-height:297mm;margin:0 auto;padding:10mm;background:#fff}
  .fu-header{display:flex;align-items:center;gap:14px;border:2px solid #000;padding:8px 14px;margin-bottom:10px}
  .fu-header .escudo{width:50px;height:50px;border-radius:50%;background:#0a5c36;color:#fff;display:flex;align-items:center;justify-content:center;font-size:22px;flex-shrink:0}
  .fu-header .titulo{flex:1;text-align:center}
  .fu-header .titulo h1{font-size:13pt;font-style:italic;font-weight:bold}
  .fu-header .titulo .sub{font-size:9pt;margin-top:2px}
  .rubro{border:1.5px solid #000;margin-bottom:8px}
  .rubro-title{background:repeating-linear-gradient(135deg,#fff,#fff 5px,#ccc 5px,#ccc 6px);border-bottom:1.5px solid #000;padding:3px 10px;font-size:9.5pt;font-style:italic;font-weight:bold}
  .rubro-body{padding:8px 10px}
  .fu-row{display:flex;gap:10px;margin-bottom:6px;flex-wrap:wrap}
  .fu-field{flex:1;min-width:110px}
  .fu-field label{font-size:8pt;font-weight:bold;display:block;text-transform:uppercase}
  .fu-field .box{background:#ececec;border:1px solid #000;min-height:16px;padding:2px 6px;font-size:10pt;font-family:monospace}
  .fu-chk-row{display:flex;gap:16px;flex-wrap:wrap;align-items:center;margin-top:2px}
  .fu-chk{display:flex;align-items:center;gap:5px;font-size:9pt}
  .fu-chk .sq{width:13px;height:13px;border:1px solid #000;display:inline-block;flex-shrink:0;background:#fff}
  .fu-chk .sq.on{background:#000}
  .fu-tramite-nro{display:flex;gap:4px;align-items:flex-end}
  .fu-tramite-nro .seg{text-align:center}
  .fu-tramite-nro .seg label{font-size:7pt;font-weight:bold}
  .fu-tramite-nro .seg .box{width:50px;text-align:center}
  .fu-cols2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .fu-tabla5{width:100%;border-collapse:collapse;font-size:8pt;margin-top:6px}
  .fu-tabla5 th{background:#ddd;border:1px solid #000;padding:3px 4px;font-size:7pt;text-transform:uppercase}
  .fu-tabla5 td{border:1px solid #000;padding:4px;text-align:center;min-height:16px}
  .fu-tabla5 td.left{text-align:left}
  .fu-firma3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-top:10px}
  .fu-firma3 .cel{border:1px solid #000;padding:8px;text-align:center;min-height:70px;display:flex;flex-direction:column;justify-content:flex-end}
  .fu-firma3 .cel .lbl{font-size:7.5pt;font-weight:bold;border-top:1px solid #000;padding-top:4px}
  .fu-decl{font-size:7pt;text-align:justify;margin-top:8px;font-weight:bold;line-height:1.4}
  .print-btn{position:fixed;top:14px;right:14px;background:#1a3a5c;color:#fff;border:none;padding:10px 22px;border-radius:8px;font-size:13pt;cursor:pointer;font-family:Arial,sans-serif;font-weight:600;box-shadow:0 2px 8px rgba(0,0,0,0.25);z-index:999}
  @media print{
    .print-btn{display:none!important}
    body{background:#fff}
    .page{padding:8mm;box-shadow:none}
  }`;
}
function fuChk(label, marcado){
  return `<span class="fu-chk"><span class="sq${marcado?' on':''}"></span> ${label}</span>`;
}
function fuField(label, valor=''){
  return `<div class="fu-field"><label>${label}</label><div class="box">${valor||''}</div></div>`;
}

function generarFormularioLicencia(licId){
  const lic  = DB.licencias.find(l=>l.id===licId);
  if(!lic) return;
  let doc, prec=null;
  if(lic.docenteId){
    doc  = DB.docentes.find(d=>d.id===lic.docenteId);
  } else if(lic.preceptorId){
    prec = DB.preceptores.find(p=>p.id===lic.preceptorId);
    doc = prec ? {apellido:prec.apellido||'', nombres:prec.nombres||prec.nombre, nombre:prec.nombre, dni:prec.dni, cuil:prec.cuil, sexo:prec.sexo, docDNI:prec.docDNI, docTitulo:prec.docTitulo} : null;
  }
  if(!doc) return;
  const inst = getInstUser()||instActual();
  const ciudad = ciudadInst(inst);
  const dias = lic.hasta ? Math.max(1,Math.round((new Date(lic.hasta)-new Date(lic.desde))/(1000*60*60*24))+1) : (lic.cantidadDias||'');
  const esRemunerada = typeof lic.remunerada === 'boolean' ? lic.remunerada : LICENCIA_TIPO_REMUNERADA[lic.tipo]!==false;
  const porcentajeTexto = lic.porcentaje || (esRemunerada?'100%':'0%');
  const matchArt = (lic.normaLegal||'').match(/art[íi]?c?u?l?o?\.?\s*(\d+)/i);
  const matchInc = (lic.normaLegal||'').match(/inc\.?\s*([a-záéíóú0-9]+)/i);
  const artNorma = matchArt ? matchArt[1] : '';
  const incNorma = matchInc ? matchInc[1].toUpperCase() : '';
  const OBLIGACIONES_POR_TIPO = {
    'Médica':'Presentar certificado médico dentro de las 48 hs.',
    'Particular':'Reintegrarse en la fecha establecida.',
    'Maternidad/Paternidad':'Presentar partida de nacimiento al reintegrarse.',
    'Capacitación':'Presentar certificado de asistencia/aprobación al finalizar.',
    'Gremial':'Presentar constancia de la actividad gremial realizada.',
  };
  const obligacionesTexto = OBLIGACIONES_POR_TIPO[lic.tipo] || '—';

  const ids = getPlazaIds(lic);
  let plazasObjs=[];
  if(ids.length){
    plazasObjs = ids.map(id=>{
      const enPropia = DB.plazas.find(p=>p.id===id);
      if(enPropia) return {...enPropia, _institucionId:currentInstitucionId, _inst:inst};
      const hallado = buscarPlazaGlobal(id);
      if(!hallado) return null;
      return {...hallado.plaza, _institucionId:hallado.institucionId, _inst:hallado.inst};
    }).filter(Boolean);
  } else if(prec&&prec.nroPlaza){
    const pl=DB.plazas.find(p=>p.nroPlaza===prec.nroPlaza);
    if(pl) plazasObjs=[{...pl, _institucionId:currentInstitucionId, _inst:inst}];
  }

  const SIT_REVISTA_DESC = {
    'Titular':'Titular','Interino':'Interino/a','Suplente':'Suplente',
    'Cargo Vacante':'Sup. Cargo Vacante','STF':'Sup. Ter. F. Art. 80',
    'Transitorio':'Transitorio','Contratado/a':'Contratado/a',
    'Sup. Término Fijo':'Sup. Término Fijo','Sup. Ter. F. Art. 169':'Sup. Ter. F. Art. 169',
    'Idóneo (Art. 146 Res. 1000/13)':'Idóneo (Art. 146 Res. 1000/13)',
    'Cargo Político':'Cargo Político','Tit. Condicional R500':'Tit. Condicional R500',
    'Estabilidad Laboral':'Estabilidad Laboral',
  };
  const _fpd = fechaPrimeraDesignacion(doc); const antigDoc = _fpd ? antigDocente(doc, lic.desde) : null;
  const antigTexto = antigDoc ? `${antigDoc.años}a ${antigDoc.meses}m` : '—';

  // Plaza(s) afectada(s) por la licencia (equivalente al Rubro 5), agrupadas por institución
  const filaPlaza = (pl) => {
    const dataInst = INST_DATA[pl._institucionId];
    const desigPlaza = (!prec && dataInst) ? dataInst.designaciones.find(d=>d.nroPlaza===pl.nroPlaza && d.docenteId===lic.docenteId) : null;
    const sitRevista = desigPlaza ? (SIT_REVISTA_DESC[desigPlaza.caracter]||desigPlaza.caracter) : (prec?'Preceptor/a':'—');
    const anioCurso = (pl.curso||'').match(/^\d+°?/)?.[0] || '—';
    return `<tr>
      <td>${pl.materia}</td><td>${pl.turno}</td><td>${anioCurso}</td><td>${pl.curso||'—'}</td>
      <td>${pl.horasCatedra||0}</td><td>${sitRevista}</td><td>${antigTexto}</td>
    </tr>`;
  };
  const gruposPorInst = {};
  plazasObjs.forEach(pl=>{
    const key = pl._institucionId;
    if(!gruposPorInst[key]) gruposPorInst[key] = {inst: pl._inst, plazas: []};
    gruposPorInst[key].plazas.push(pl);
  });
  const bloquesPlazas = Object.values(gruposPorInst).map(grupo=>`
      <div class="inst-subtitulo">${grupo.inst?grupo.inst.nombre:''}${grupo.inst?.cue?' — CUE '+grupo.inst.cue:''}</div>
      <table class="tabla-plazas">
        <thead><tr><th>Materia</th><th>Turno</th><th>Año</th><th>Curso</th><th>Hs. Cátedra</th><th>Sit. Revista</th><th>Antigüedad</th></tr></thead>
        <tbody>${grupo.plazas.map(filaPlaza).join('')}</tbody>
      </table>`).join('') || '<div style="font-size:9.5pt;color:#94a3b8">Sin plaza asociada todavía.</div>';

  const hoy = new Date().toLocaleDateString('es-AR');
  const tituloDoc = lic.estado==='pendiente' ? 'Solicitud de Licencia' : 'Notificación de Licencia';

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>${tituloDoc} — ${doc.apellido}, ${doc.nombres||doc.nombre}</title>
<style>${estilosNotifSimple()}</style>
</head>
<body>
<div class="page">
  <div class="header">
    <div class="inst">${(inst?.nombre||'').toUpperCase()}${ciudad?' — '+ciudad.toUpperCase():''}</div>
    <div class="dep">Dirección Departamental de Escuelas · Departamento ${ciudad||'—'} — Entre Ríos</div>
    <div class="cge">Consejo General de Educación de Entre Ríos</div>
  </div>
  <div class="titulo-doc">${tituloDoc}</div>
  <div class="subtitulo-doc">Estatuto del Docente — Decreto N° 2547/87 · Ciclo Lectivo ${(lic.desde?new Date(lic.desde).getFullYear():new Date().getFullYear())}</div>
  <div class="intro">
    Por medio del presente, la Dirección de ${inst?.nombre||'la institución'}${ciudad?' de la ciudad de '+ciudad:''}, Provincia de Entre Ríos,
    ${lic.estado==='pendiente'?'eleva la siguiente solicitud de licencia':'notifica a quien corresponde la siguiente licencia'}, conforme la normativa vigente del Estatuto del Docente de la Provincia de Entre Ríos.
  </div>

  <div class="seccion">
    <div class="seccion-title">I. Datos del Agente Solicitante</div>
    <div class="campo-grid">
      ${campoNotif('Apellido y Nombre', `${doc.apellido||''}, ${doc.nombres||doc.nombre}`, true)}
      ${campoNotif('DNI', doc.dni)}
      ${campoNotif('Sexo', doc.sexo==='M'?'Masculino':doc.sexo==='F'?'Femenino':'')}
    </div>
  </div>

  <div class="seccion">
    <div class="seccion-title">II. Datos de la Licencia</div>
    <div class="campo-grid">
      ${campoNotif('Tipo de licencia', lic.tipo)}
      ${campoNotif('Norma legal', lic.normaLegal||(artNorma?`Art. ${artNorma}${incNorma?' Inc. '+incNorma:''}`:''))}
      ${campoNotif('Desde', fmtDate(lic.desde))}
      ${campoNotif('Hasta', lic.hasta?fmtDate(lic.hasta):'')}
      ${campoNotif('Cantidad de días', dias)}
      ${campoNotif('Remunerada', esRemunerada?`Sí — ${porcentajeTexto}`:'No')}
      ${lic.nroCertificadoMedico?campoNotif('N° Certificado médico', lic.nroCertificadoMedico):''}
      ${campoNotif('N° de Resolución', lic.nroResolucion||'')}
      ${campoNotif('Obligaciones', obligacionesTexto, true)}
      ${campoNotif('Documentación adosada', lic.docsAdjuntos||'', true)}
    </div>
    <div style="font-size:8pt;font-weight:bold;text-transform:uppercase;color:#475569;margin-top:6px">Plaza(s) afectada(s)</div>
    ${bloquesPlazas}
  </div>

  <div class="firma-bloque">
    <div class="firma-cel">Firma y sello Director/a<br>${ciudad||'Federal'}, ${hoy}</div>
    <div class="firma-cel">Firma del/la agente<br>${doc.apellido||''}, ${doc.nombres||doc.nombre}</div>
  </div>
  <div class="fecha-notif">Fecha de notificación: _____ / _____ / _______</div>

  <div class="acuse">
    <div class="acuse-title">Acuse de Recibo — Copia para la Institución</div>
    <p>
      Yo, ${doc.apellido||''}, ${doc.nombres||doc.nombre}, DNI ${doc.dni||'____________'}, me doy por notificado/a de mi licencia de tipo
      ${lic.tipo}, con vigencia desde el ${fmtDate(lic.desde)}${lic.hasta?' hasta el '+fmtDate(lic.hasta):''}${dias?' ('+dias+' días)':''}.
    </p>
    <div class="firma-bloque" style="margin-top:50px">
      <div class="firma-cel">Firma del/la agente</div>
      <div class="firma-cel">Fecha: _____ / _____ / _______</div>
    </div>
    <div style="margin-top:16px;font-size:9.5pt">Aclaración: ______________________________</div>
  </div>

  <div class="footer-legal">
    * Este documento tiene carácter oficial. Deberá ser firmado por el/la agente como constancia de haber tomado conocimiento de la presente licencia.
    Una copia queda en poder del/la agente y otra en el legajo institucional. Estatuto del Docente — Decreto N° 2547/87 — Provincia de Entre Ríos.
  </div>
</div>
</body>
</html>`;

  mostrarDocumentoImprimible(html, `${tituloDoc} — ${doc.apellido}, ${doc.nombres||doc.nombre}`);
}

function generarNotifDesignacion(desigId){
  let desig = DB.designaciones.find(d=>d.id===desigId);
  let data = DB;
  if(!desig){
    const hallado = buscarRegistroGlobal('designaciones', desigId);
    if(!hallado) return;
    desig = hallado.item; data = hallado.data;
  }
  const doc = data.docentes.find(d=>d.id===desig.docenteId);
  if(!doc) return;
  const inst = getInstUser()||instActual();
  const plaza = data.plazas.find(p=>p.nroPlaza===desig.nroPlaza);
  const ciudad = ciudadInst(inst);

  const CARACTER_DESC = {
    'Cargo Vacante': 'Suplente — Cargo Vacante',
    'Interino':      'Interino/a',
    'STF':           'Suplente por Titular con Funciones (STF) — Art. 80',
  };
  const carDesc = CARACTER_DESC[desig.caracter] || desig.caracter;
  const _fpd2 = fechaPrimeraDesignacion(doc); const antig = _fpd2 ? (a=>`${a.años}a ${a.meses}m`)(antigDocente(doc,desig.desde)) : '—';
  const hoy = new Date().toLocaleDateString('es-AR');

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Notificación de Designación — ${doc.apellido}, ${doc.nombres||doc.nombre}</title>
<style>${estilosNotifSimple()}</style>
</head>
<body>
<div class="page">
  <div class="header">
    <div class="inst">${(inst?.nombre||'').toUpperCase()}${ciudad?' — '+ciudad.toUpperCase():''}</div>
    <div class="dep">Dirección Departamental de Escuelas · Departamento ${ciudad||'—'} — Entre Ríos</div>
    <div class="cge">Consejo General de Educación de Entre Ríos</div>
  </div>
  <div class="titulo-doc">Notificación de Designación</div>
  <div class="subtitulo-doc">Estatuto del Docente — Decreto N° 2547/87 · Ciclo Lectivo ${(desig.desde?new Date(desig.desde).getFullYear():new Date().getFullYear())}</div>
  <div class="intro">
    Por medio del presente, la Dirección de ${inst?.nombre||'la institución'}${ciudad?' de la ciudad de '+ciudad:''}, Provincia de Entre Ríos,
    notifica a quien corresponde la siguiente designación docente, conforme la normativa vigente del Estatuto del Docente de la Provincia de Entre Ríos.
  </div>

  <div class="seccion">
    <div class="seccion-title">I. Datos del Agente Designado/a</div>
    <div class="campo-grid">
      ${campoNotif('Apellido y Nombre', `${doc.apellido||''}, ${doc.nombres||doc.nombre}`, true)}
      ${campoNotif('DNI', doc.dni)}
      ${campoNotif('Título habilitante', doc.tituloHab)}
      ${campoNotif('Escalafón', doc.categoria?`Categoría ${doc.categoria}`:'')}
    </div>
  </div>

  <div class="seccion">
    <div class="seccion-title">II. Datos de la Designación</div>
    <div class="campo-grid">
      ${campoNotif('Plaza N°', desig.nroPlaza)}
      ${campoNotif('Carácter', carDesc)}
      ${campoNotif('Nivel', plaza?.nivel||'Secundario')}
      ${campoNotif('Modalidad de la designación', desig.modalidad)}
      ${campoNotif('Espacio Curricular / Materia', desig.materia)}
      ${campoNotif('Curso / División', desig.curso||'—')}
      ${campoNotif('Cargo', desig.cargo)}
      ${campoNotif('Horas cátedra semanales', desig.horas?`${desig.horas} hs/sem`:'')}
      ${campoNotif('Turno', plaza?.turno||'—')}
      ${campoNotif('Antigüedad', antig)}
      ${campoNotif('Fecha de inicio (Alta)', fmtDate(desig.desde))}
      ${campoNotif('Fecha de término (Baja)', desig.hasta?fmtDate(desig.hasta):'Abierto')}
      ${campoNotif('N° de Resolución', desig.nroResolucion||'')}
      ${campoNotif('Documentación adosada', desig.docsAdjuntos||'', true)}
    </div>
  </div>

  <div class="seccion">
    <div class="seccion-title">III. Condiciones de la Designación</div>
    <div style="font-size:9.5pt;margin-bottom:6px">El/la docente designado/a queda obligado/a a:</div>
    <ul class="condiciones">
      <li>Cumplir el horario y la carga horaria asignada según el turno establecido.</li>
      <li>Presentar la documentación requerida (título certificado, DNI, antecedentes) en Secretaría dentro de los 5 días hábiles.</li>
      <li>Notificar fehacientemente cualquier inasistencia con la anticipación establecida en el Estatuto.</li>
      <li>Dar cumplimiento a todas las obligaciones previstas en el Estatuto del Docente y la normativa vigente.</li>
    </ul>
  </div>

  <div class="firma-bloque">
    <div class="firma-cel">Firma y sello Director/a<br>${ciudad||'Federal'}, ${hoy}</div>
    <div class="firma-cel">Firma del/la docente designado/a<br>${doc.apellido||''}, ${doc.nombres||doc.nombre}</div>
  </div>
  <div class="fecha-notif">Fecha de notificación: _____ / _____ / _______</div>

  <div class="acuse">
    <div class="acuse-title">Acuse de Recibo — Copia para la Institución</div>
    <p>
      Yo, ${doc.apellido||''}, ${doc.nombres||doc.nombre}, DNI ${doc.dni||'____________'}, me doy por notificado/a de mi designación como
      ${carDesc} en el espacio curricular ${desig.materia}${desig.curso?', curso '+desig.curso:''} (Plaza N° ${desig.nroPlaza}),
      ${desig.horas||0} hs/sem, con vigencia desde el ${fmtDate(desig.desde)}.
    </p>
    <div class="firma-bloque" style="margin-top:50px">
      <div class="firma-cel">Firma del/la docente</div>
      <div class="firma-cel">Fecha: _____ / _____ / _______</div>
    </div>
    <div style="margin-top:16px;font-size:9.5pt">Aclaración: ______________________________</div>
  </div>

  <div class="footer-legal">
    * Este documento tiene carácter oficial. Deberá ser firmado por el/la docente como constancia de haber tomado conocimiento de la presente designación.
    Una copia queda en poder del/la docente y otra en el legajo institucional. Estatuto del Docente — Decreto N° 2547/87 — Provincia de Entre Ríos.
  </div>
</div>
</body>
</html>`;

  mostrarDocumentoImprimible(html, `Notificación de Designación — ${doc.apellido}, ${doc.nombres||doc.nombre}`);
}

