// ═══════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════
function uid(){ return Date.now() + Math.floor(Math.random()*1000); }

// ══════════════════════════════════════════════════════════════
// VINCULACIÓN DE USUARIOS NUEVOS DESDE DESIGNACIONES / LICENCIAS
// Un usuario recién creado (rol docente/preceptor) que todavía no tiene
// institución sólo cargó currentUser.datosPersonales en su legajo pendiente.
// Al designarlo a una plaza (o generarle una licencia) por primera vez, se le
// crea su registro real de docente/preceptor a partir de esos datos.
// ══════════════════════════════════════════════════════════════
function usuariosPendientesVinculacion(rol){
  const campoId = rol==='docente' ? 'docenteId' : 'preceptorId';
  return USUARIOS.filter(u=>u.rol===rol && u.estado!=='inactivo' && !u[campoId] &&
    u.datosPersonales && (u.datosPersonales.apellido||u.datosPersonales.nombres||u.datosPersonales.dni));
}
// ── Unicidad de docentes: no puede haber 2 docentes con igual nombre y DNI en la
// misma institución. Se normaliza (sin tildes/mayúsculas/puntos) y el nombre se
// compara sin importar el orden ("García, María" == "María García").
function _normNombrePersona(n){
  return String(n||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[^a-z0-9\s]/g,' ').split(/\s+/).filter(Boolean).sort().join(' ');
}
function _normDni(d){ return String(d||'').replace(/\D/g,''); }
function buscarDocenteDuplicado(nombre, dni, excluirId, data){
  const base = data || DB;
  const nd=_normDni(dni), nn=_normNombrePersona(nombre);
  if(!nd || !nn) return null;
  return (base.docentes||[]).find(d=>d.id!==excluirId && _normDni(d.dni)===nd && _normNombrePersona(d.nombre)===nn) || null;
}
// Completa un legajo docente con la misma estructura que los ya registrados
// (apellido/nombres, datos personales, antigüedad, otras instituciones, documentación).
// Formato uniforme de documentos: DNI 28.456.789 · CUIL 27-28456789-4
const ESTADOS_CIVILES=['Soltero/a','Casado/a','Unión convivencial','Divorciado/a','Separado/a','Viudo/a'];
function estadoCivilSelect(id,val){ return formGroup('Estado civil',`<select id="${id}" class="form-input"><option value="">— Seleccionar —</option>${ESTADOS_CIVILES.map(e=>`<option value="${e}"${val===e?' selected':''}>${e}</option>`).join('')}</select>`); }
function formatoDNI(v){ const n=String(v||'').replace(/\D/g,''); return (n.length>=7&&n.length<=8)?n.replace(/\B(?=(\d{3})+(?!\d))/g,'.'):String(v||''); }
function formatoCUIL(v){ const n=String(v||'').replace(/\D/g,''); return n.length===11?`${n.slice(0,2)}-${n.slice(2,10)}-${n.slice(10)}`:String(v||''); }
function normalizarDocente(d){
  if(!d) return d;
  if(d.dni) d.dni=formatoDNI(d.dni);
  if(d.cuil) d.cuil=formatoCUIL(d.cuil);
  const S=['apellido','nombres','dni','sexo','cuil','fechaNac','lugarNac','domicilio','telefono','email','materia','cargo','fechaIngreso','tituloHab','institucionTit','añoEgreso','otrosTitulos','cursos','escalafon','cbu','banco','sindicato','nroAfiliacion','grupoSang','obraSocial','medico','alergias','medicamentos','discapacidad','obs'];
  S.forEach(k=>{ if(d[k]==null) d[k]=''; });
  if(!d.nacionalidad) d.nacionalidad='Argentina';
  if(!d.estado) d.estado='activo';
  if(d.horas==null) d.horas=0;
  ['docTitulo','docDNI','docFoto','docAntecedentes'].forEach(k=>{ d[k]=!!d[k]; });
  // Apellido / nombres a partir de "Apellido, Nombres" o "Nombres Apellido"
  if((!d.apellido || !d.nombres) && d.nombre){
    const n=String(d.nombre).trim();
    if(n.includes(',')){ const [a,...r]=n.split(','); if(!d.apellido) d.apellido=a.trim(); if(!d.nombres) d.nombres=r.join(',').trim(); }
    else { const w=n.split(/\s+/); if(w.length>1){ if(!d.apellido) d.apellido=w[w.length-1]; if(!d.nombres) d.nombres=w.slice(0,-1).join(' '); } else if(!d.apellido) d.apellido=n; }
  }
  if(!d.nombre) d.nombre=`${d.nombres||''} ${d.apellido||''}`.trim();
  if(!Array.isArray(d.otrasInstituciones)) d.otrasInstituciones=[];
  const a=d.antiguedad=(d.antiguedad&&typeof d.antiguedad==='object')?d.antiguedad:{};
  if(!a.docente) a.docente={desde:d.fechaIngreso||''};
  if(!a.noDocente) a.noDocente={años:0,meses:0,dias:0,obs:''};
  if(!a.certServicio) a.certServicio={años:0,meses:0,dias:0,obs:'',desde:'',hasta:''};
  return d;
}
function normalizarTodosLosDocentes(){
  Object.keys(INST_DATA||{}).forEach(k=>{ const dd=INST_DATA[k]; if(!dd) return;
    if(Array.isArray(dd.docentes)) dd.docentes.forEach(normalizarDocente);
    if(Array.isArray(dd.preceptores)) dd.preceptores.forEach(p=>{ if(p.dni) p.dni=formatoDNI(p.dni); if(p.cuil) p.cuil=formatoCUIL(p.cuil); }); });
}
function crearDocenteDesdeUsuarioPendiente(usuarioId, materiaInicial=''){
  const u=USUARIOS.find(x=>x.id===usuarioId);
  if(!u) return null;
  const dp=u.datosPersonales||{};
  const nombreNuevo=(dp.apellido&&dp.nombres)?`${dp.apellido}, ${dp.nombres}`:u.nombre;
  const dup=buscarDocenteDuplicado(nombreNuevo, dp.dni, null) || buscarLegajoExistenteDeUsuario(u, DB, currentInstitucionId);
  if(dup){ u.docenteId=dup.id; return dup.id; }   // ya existe ese docente: se vincula, no se duplica
  const nuevoId=uid();
  DB.docentes.push({
    id:nuevoId, apellido:dp.apellido||'', nombres:dp.nombres||'',
    nombre:nombreNuevo,
    dni:dp.dni||'', cuil:dp.cuil||'', fechaNac:dp.fechaNac||'', lugarNac:dp.lugarNac||'',
    nacionalidad:dp.nacionalidad||'', estadoCivil:dp.estadoCivil||'', domicilio:dp.domicilio||'', telefono:dp.telefono||'', email:dp.email||'',
    materia:materiaInicial||'', estado:'activo', cargo:'', horas:0,
    fechaIngreso:new Date().toISOString().split('T')[0],
    tituloHab:dp.tituloHab||'', institucionTit:dp.institucionTit||'', añoEgreso:dp.añoEgreso||'',
    otrosTitulos:dp.otrosTitulos||'', cursos:dp.cursos||'',
    escalafon:'', cbu:dp.cbu||'', banco:dp.banco||'', sindicato:'', nroAfiliacion:'',
    grupoSang:dp.grupoSang||'', obraSocial:dp.obraSocial||'', medico:dp.medico||'',
    alergias:dp.alergias||'', medicamentos:dp.medicamentos||'', discapacidad:dp.discapacidad||'',
    docTitulo:!!dp.docTitulo, docDNI:!!dp.docDNI, docFoto:!!dp.docFoto, docAntecedentes:!!dp.docAntecedentes,
    obs:dp.obs||'',
  });
  u.docenteId=nuevoId;
  return nuevoId;
}
// Encuentra el usuario del sistema vinculado a un legajo docente puntual
// (de una institución determinada), ya sea por el vínculo simple (docenteId +
// institucionId) o por el array de multi-institución.
function usuarioVinculadoADocente(docenteId, institucionId){
  return USUARIOS.find(u=>{
    if(u.docenteId===docenteId && u.institucionId===institucionId) return true;
    if(Array.isArray(u.instituciones)) return u.instituciones.some(v=>v.institucionId===institucionId && v.docenteId===docenteId);
    return false;
  }) || null;
}
// Crea, en la institución actual, un nuevo legajo docente a partir del legajo
// que ya existe en OTRA institución (mismo DNI), y vincula la cuenta de
// usuario existente a este nuevo legajo también (multi-institución), sin
// tocar su institución "de base". Se usa cuando se lo encuentra por DNI al
// designar y ese docente ya tiene una cuenta de usuario creada.
function crearDocenteDesdeOtraInstitucion(docenteOrigenId, institucionOrigenId, materiaInicial=''){
  const origenData = INST_DATA[institucionOrigenId];
  const docOrigen = origenData && origenData.docentes.find(d=>d.id===docenteOrigenId);
  if(!docOrigen) return null;

  const nuevoId = uid();
  const nuevo = JSON.parse(JSON.stringify(docOrigen));
  nuevo.id = nuevoId;
  nuevo.materia = materiaInicial || nuevo.materia || '';
  nuevo.cargo = '';
  nuevo.horas = 0;
  nuevo.fechaIngreso = new Date().toISOString().split('T')[0];

  const instOrigenObj = INSTITUCIONES.find(i=>i.id===institucionOrigenId);
  const instActualObj = INSTITUCIONES.find(i=>i.id===currentInstitucionId);
  nuevo.otrasInstituciones = Array.isArray(nuevo.otrasInstituciones) ? nuevo.otrasInstituciones.slice() : [];
  nuevo.otrasInstituciones.push({nombre:instOrigenObj?instOrigenObj.nombre:'Otra institución', cargo:docOrigen.cargo||'', materia:docOrigen.materia||'', horas:docOrigen.horas||0, desde:docOrigen.fechaIngreso||'', hasta:'', estado:'activa'});
  DB.docentes.push(nuevo);

  // Reflejar también en el legajo de origen, para que se vea el vínculo cruzado
  if(!Array.isArray(docOrigen.otrasInstituciones)) docOrigen.otrasInstituciones=[];
  docOrigen.otrasInstituciones.push({nombre:instActualObj?instActualObj.nombre:'Esta institución', cargo:'', materia:materiaInicial||'', horas:0, desde:nuevo.fechaIngreso, hasta:'', estado:'activa'});

  // Vincular la cuenta de usuario existente a este nuevo legajo también
  const usuario = usuarioVinculadoADocente(docenteOrigenId, institucionOrigenId);
  if(usuario){
    if(!Array.isArray(usuario.instituciones) || !usuario.instituciones.length){
      usuario.instituciones = [{institucionId:institucionOrigenId, docenteId:docenteOrigenId}];
    }
    if(!usuario.instituciones.some(v=>v.institucionId===currentInstitucionId && v.docenteId===nuevoId)){
      usuario.instituciones.push({institucionId:currentInstitucionId, docenteId:nuevoId});
    }
  }
  return nuevoId;
}
function crearPreceptorDesdeUsuarioPendiente(usuarioId, turnoInicial='Mañana'){
  const u=USUARIOS.find(x=>x.id===usuarioId);
  if(!u) return null;
  const dp=u.datosPersonales||{};
  const nuevoId=uid();
  DB.preceptores.push({
    id:nuevoId, nombre:(dp.apellido&&dp.nombres)?`${dp.apellido}, ${dp.nombres}`:u.nombre,
    apellido:dp.apellido||'', nombres:dp.nombres||'',
    dni:dp.dni||'', cuil:dp.cuil||'', fechaNac:dp.fechaNac||'', lugarNac:dp.lugarNac||'', nacionalidad:dp.nacionalidad||'', estadoCivil:dp.estadoCivil||'',
    domicilio:dp.domicilio||'', telefono:dp.telefono||'', email:dp.email||'',
    cursos:[], turno:turnoInicial, estado:'activo', nroPlaza:null, docenteId:null,
    fechaIngreso:new Date().toISOString().split('T')[0],
    tituloHab:dp.tituloHab||'', institucionTit:dp.institucionTit||'', añoEgreso:dp.añoEgreso||'',
    otrosTitulos:dp.otrosTitulos||'', capacitaciones:dp.cursos||'',
    escalafon:'', cbu:dp.cbu||'', banco:dp.banco||'', sindicato:'', nroAfiliacion:'',
    grupoSang:dp.grupoSang||'', obraSocial:dp.obraSocial||'', medico:dp.medico||'',
    alergias:dp.alergias||'', medicamentos:dp.medicamentos||'', discapacidad:dp.discapacidad||'',
    docTitulo:!!dp.docTitulo, docDNI:!!dp.docDNI, docFoto:!!dp.docFoto, docAntecedentes:!!dp.docAntecedentes,
    obs:dp.obs||'',
  });
  u.preceptorId=nuevoId;
  return nuevoId;
}

// ══════════════════════════════════════════════════════════════
// REGISTRO DE TRABAJO SOBRE EL TRÁMITE (historial de licencias y designaciones)
// ══════════════════════════════════════════════════════════════
function fechaHoraStr(){
  const d=new Date();
  const pad=n=>String(n).padStart(2,'0');
  return `${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
// Nombre de la persona que realiza una acción (para el registro de trabajo, firmas, etc.).
// Si actúa la cuenta de la institución, se usa el nombre y apellido del director/a de esa institución.
function nombreActor(){
  const u=currentUser; if(!u) return 'Sistema';
  if(u.rol==='institucion'){
    const d=USUARIOS.find(x=>x.rol==='director'&&x.institucionId===u.institucionId&&x.estado!=='inactivo');
    if(d&&d.nombre) return d.nombre;
    const inst=INSTITUCIONES.find(i=>i.id===u.institucionId);
    if(inst&&inst.director) return inst.director;
  }
  return u.nombre||u.usuario||'Sistema';
}
// Para registros viejos que guardaron el nombre de la institución como responsable:
// se muestra el nombre y apellido del director/a de esa institución.
function responsableVisible(r){
  const inst=INSTITUCIONES.find(i=>i.nombre===r);
  if(!inst) return r;
  const d=USUARIOS.find(x=>x.rol==='director'&&x.institucionId===inst.id&&x.estado!=='inactivo');
  return (d&&d.nombre)||inst.director||r;
}
function registrarHistorial(obj, operacion, comentario=''){
  if(!obj) return;
  if(!Array.isArray(obj.historial)) obj.historial=[];
  obj.historial.push({ operacion, comentario, fecha:fechaHoraStr(), responsable: nombreActor() || 'Sistema' });
}
function colorOperacionHist(op){
  op=(op||'').toUpperCase();
  if(op.includes('APROB')) return '#c2410c';
  if(op.includes('RECHAZ')||op.includes('BAJA')||op.includes('INACTIV')||op.includes('ANUL')) return '#991b1b';
  if(op.includes('AGREGAR')||op.includes('PLAZA')) return '#0f766e';
  return '#78350f';
}
function estiloEstadoHist(estado){
  if(['aprobada','activa'].includes(estado)) return {bg:'#f0fdf4',border:'#86efac',icon:'✅',txt:'#166534'};
  if(['rechazada','inactiva','baja'].includes(estado)) return {bg:'#fef2f2',border:'#fca5a5',icon:'❌',txt:'#991b1b'};
  if(estado==='pendiente') return {bg:'#fffbeb',border:'#fde68a',icon:'🕓',txt:'#92400e'};
  if(estado==='licencia') return {bg:'#eff6ff',border:'#93c5fd',icon:'🔄',txt:'#1e40af'};
  return {bg:'#f8fafc',border:'#e2e8f0',icon:'ℹ️',txt:'#334155'};
}
// Renderiza un panel de detalle de trámite (licencia o designación) al estilo
// "expediente" de un sistema administrativo: cabecera, plazas asociadas y
// registro de trabajo sobre el trámite.
function modalDetalleTramite({codigo,estado,fechaDesde,fechaHasta,campos,plazas,historial}){
  const est=estiloEstadoHist(estado);
  const camposHTML=campos.map(c=>`
    <div style="display:flex;border-bottom:1px solid #e2e8f0">
      <div style="width:40%;background:#f1f5f9;padding:6px 10px;font-size:11px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:0.3px">${c.label}</div>
      <div style="flex:1;padding:6px 10px;font-size:12.5px;color:#1e293b;word-break:break-word">${c.value||'—'}</div>
    </div>`).join('');
  const plazasHead=['PLAZA','CUE','CARGOS','CAMPO DISCIPLINAR','HORAS','DIV.','TURNO','FECHA CREACIÓN','FECHA CIERRE'];
  const totalHoras=plazas.reduce((s,p)=>s+(parseInt(p.horas)||0),0);
  const plazasRows=plazas.length?plazas.map(p=>`<tr>
      <td style="padding:6px 8px;border-bottom:1px solid #f1f5f9"><strong>${p.nroPlaza}</strong></td>
      <td style="padding:6px 8px;border-bottom:1px solid #f1f5f9">${p.cue||'—'}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #f1f5f9">${p.cargo||'—'}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #f1f5f9">${p.campoDisciplinar||'—'}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #f1f5f9">${p.horas||0}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #f1f5f9">${p.div||'—'}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #f1f5f9">${p.turno||'—'}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #f1f5f9">${p.fechaCreacion||'—'}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #f1f5f9">${p.fechaCierre||'—'}</td>
    </tr>`).join(''):`<tr><td colspan="9" style="text-align:center;color:#94a3b8;padding:12px;font-size:12px">Sin plazas asociadas</td></tr>`;
  const histRows=(historial&&historial.length)?historial.map(h=>`<tr>
      <td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;font-weight:700;color:${colorOperacionHist(h.operacion)}">${h.operacion}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;white-space:nowrap;color:#475569">${h.fecha}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;color:#334155">${responsableVisible(h.responsable)}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #f1f5f9;color:#64748b">${h.comentario||''}</td>
    </tr>`).join(''):`<tr><td colspan="4" style="text-align:center;color:#94a3b8;padding:12px;font-size:12px">Sin movimientos registrados</td></tr>`;

  return `
    <div style="border:1px solid #e2e8f0;border-radius:8px;overflow:hidden">
      <div style="background:${est.bg};border-bottom:1px solid ${est.border};padding:10px 14px;display:flex;align-items:center;gap:10px;flex-wrap:wrap">
        <span style="font-size:18px">${est.icon}</span>
        <span style="font-weight:800;font-size:14.5px;color:#334155">${codigo}</span>
        <span style="font-weight:700;font-size:12px;color:${est.txt};text-transform:uppercase">ESTADO: ${estado}</span>
        <span style="font-size:11px;color:#64748b;margin-left:auto">Fechas (${fechaDesde} - ${fechaHasta||fechaDesde})</span>
      </div>
      <div style="padding:16px">
        <div style="font-size:11px;font-weight:800;color:#475569;text-transform:uppercase;letter-spacing:0.4px;margin-bottom:6px">Cabecera</div>
        <div style="border:1px solid #e2e8f0;border-radius:6px;overflow:hidden;margin-bottom:18px">${camposHTML}</div>

        <div style="font-size:11px;font-weight:800;color:#475569;text-transform:uppercase;letter-spacing:0.4px;margin-bottom:6px">Plazas Asociadas</div>
        <div style="overflow-x:auto;border:1px solid #e2e8f0;border-radius:6px;margin-bottom:4px">
          <table style="width:100%;border-collapse:collapse;font-size:11.5px">
            <thead><tr style="background:#f1f5f9">${plazasHead.map(h=>`<th style="padding:6px 8px;text-align:left;font-weight:700;color:#475569;border-bottom:2px solid #e2e8f0;white-space:nowrap">${h}</th>`).join('')}</tr></thead>
            <tbody>${plazasRows}</tbody>
          </table>
        </div>
        <div style="text-align:right;font-size:12px;font-weight:700;color:#334155;margin-bottom:18px">Total horas: ${totalHoras}</div>

        <div style="font-size:11px;font-weight:800;color:#475569;text-transform:uppercase;letter-spacing:0.4px;margin-bottom:6px">Registro de trabajo sobre el trámite</div>
        <div style="overflow-x:auto;border:1px solid #e2e8f0;border-radius:6px">
          <table style="width:100%;border-collapse:collapse;font-size:11.5px">
            <thead><tr style="background:#f1f5f9">
              <th style="padding:6px 8px;text-align:left;font-weight:700;color:#475569;border-bottom:2px solid #e2e8f0">OPERACIÓN REALIZADA</th>
              <th style="padding:6px 8px;text-align:left;font-weight:700;color:#475569;border-bottom:2px solid #e2e8f0">FECHA</th>
              <th style="padding:6px 8px;text-align:left;font-weight:700;color:#475569;border-bottom:2px solid #e2e8f0">RESPONSABLE</th>
              <th style="padding:6px 8px;text-align:left;font-weight:700;color:#475569;border-bottom:2px solid #e2e8f0">COMENTARIO</th>
            </tr></thead>
            <tbody>${histRows}</tbody>
          </table>
        </div>
      </div>
    </div>`;
}
function getPlazaIds(lic){ if(Array.isArray(lic.plazaIds)) return lic.plazaIds; return lic.plazaId?[lic.plazaId]:[]; }
// Una licencia está "lista" para aprobar/rechazar sólo si ya tiene al menos una
// plaza asociada explícitamente, o (para preceptores/as) si ya cuenta con su
// propia plaza asignada. Mientras no la tenga, Aprobar/Rechazar quedan bloqueados.
function licenciaTienePlazaAsociada(lic){
  if(getPlazaIds(lic).length) return true;
  if(lic.preceptorId){
    const prec=DB.preceptores.find(p=>p.id===lic.preceptorId);
    return !!(prec&&prec.nroPlaza);
  }
  return false;
}
// Una licencia impacta ÚNICAMENTE en la(s) plaza(s)/designación(es) que se le
// asociaron: marca como "en licencia" sólo esas designaciones puntuales,
// dejando intactos los demás cargos activos que el/la docente pueda tener.
function marcarDesignacionesEnLicencia(lic, doc){
  if(!doc) return;
  const plazasAsociadas = getPlazaIds(lic).map(id=>resolverPlaza(id)).filter(Boolean).map(p=>p.nroPlaza);
  DB.designaciones
    .filter(d=>d.docenteId===doc.id && d.estado==='activa' && plazasAsociadas.includes(d.nroPlaza))
    .forEach(d=>{ d.estado='licencia'; });
  recalcularEstadoDocentePorLicencias(doc.id);
}
// El estado GENERAL del docente sólo pasa a "licencia" si ya no le queda ningún
// otro cargo activo (todos sus cargos quedaron cubiertos por licencias); si
// todavía tiene otra designación activa en cualquier institución, sigue
// figurando como "activo" en general — la licencia no le impacta ahí.
function recalcularEstadoDocentePorLicencias(docenteId){
  const doc = DB.docentes.find(d=>d.id===docenteId);
  if(!doc || doc.estado==='baja' || doc.estado==='renuncia') return;
  const tieneLicenciaActiva = DB.designaciones.some(d=>d.docenteId===docenteId && d.estado==='licencia');
  const tieneCargoActivo = DB.designaciones.some(d=>d.docenteId===docenteId && d.estado==='activa');
  doc.estado = (tieneLicenciaActiva && !tieneCargoActivo) ? 'licencia' : 'activo';
}
function notaColor(n){ return n>=7?'nota-high':n>=6?'nota-mid':'nota-low'; }
function badge(estado){
  const m={
    activo:'<span class="badge badge-green">Activo</span>',
    baja:'<span class="badge badge-red">Baja</span>',
    licencia:'<span class="badge badge-yellow">En Licencia</span>',
    renuncia:'<span class="badge badge-gray">Renuncia</span>',
    pendiente:'<span class="badge badge-yellow">Pendiente</span>',
    aprobada:'<span class="badge badge-green">Aprobada</span>',
    rechazada:'<span class="badge badge-red">Rechazada</span>',
    finalizada:'<span class="badge badge-gray">Finalizada</span>',
    anulada:'<span class="badge badge-gray" style="text-decoration:line-through">Anulada</span>',
    activa:'<span class="badge badge-blue">Activa</span>',
    inactiva:'<span class="badge badge-gray">Inactiva</span>',
    presente:'<span class="badge badge-green">Presente</span>',
    ausente:'<span class="badge badge-red">Ausente</span>',
    tardanza:'<span class="badge badge-yellow">Tardanza</span>',
    inactivo:'<span class="badge badge-gray">Inactivo</span>',
    reintegrado:'<span class="badge badge-teal">Reintegrado</span>',
    egresado:'<span class="badge badge-purple">Egresado</span>',
    trasladado:'<span class="badge badge-gray">Trasladado</span>',
  };
  // Cualquier otro estado: con la primera letra en mayúscula y «_» como espacio.
  const txt=String(estado==null?'':estado).replace(/_/g,' ');
  return m[estado]||`<span class="badge badge-gray">${txt.charAt(0).toUpperCase()+txt.slice(1)}</span>`;
}

// ─── REINTEGROS: detecta STF/Interino activos con fecha vencida ───
function getReintegrosPendientes(){
  const hoy=new Date().toISOString().split('T')[0]; // 2026-07-10
  return DB.designaciones.filter(d=>
    d.estado==='activa' &&
    ['STF','Sup. Término Fijo','Interino'].includes(d.caracter) &&
    d.hasta && d.hasta < hoy
  );
}
function badgeCaracter(c){
  const m={
    'Titular':'<span class="badge badge-green">Titular</span>',
    'Suplente':'<span class="badge badge-blue">Suplente</span>',
    'Cargo Vacante':'<span class="badge badge-blue">Cargo Vacante</span>',
    'Interino':'<span class="badge badge-yellow">Interino</span>',
    'Transitorio':'<span class="badge badge-orange">Transitorio</span>',
    'Contratado/a':'<span class="badge badge-teal">Contratado/a</span>',
    'Sup. Término Fijo':'<span class="badge badge-blue">Sup. Término Fijo</span>',
    'STF':'<span class="badge badge-blue">Sup. Término Fijo</span>',
    'Sup. Ter. F. Art. 169':'<span class="badge badge-purple">Sup. Ter. F. Art. 169</span>',
    'Idóneo (Art. 146 Res. 1000/13)':'<span class="badge badge-gray">Idóneo</span>',
    'Cargo Político':'<span class="badge badge-red">Cargo Político</span>',
    'Tit. Condicional R500':'<span class="badge badge-orange">Tit. Condicional R500</span>',
    'Estabilidad Laboral':'<span class="badge badge-green">Estabilidad Laboral</span>',
  };
  return m[c]||`<span class="badge badge-gray">${c||'—'}</span>`;
}
function cardHTML(title,value,icon,color,sub=''){
  return `<div class="card" style="border-left-color:${color}">
    <div style="display:flex;justify-content:space-between;align-items:flex-start">
      <div>
        <div class="card-title">${title}</div>
        <div class="card-value" style="color:${color}">${value}</div>
        ${sub?`<div class="card-sub">${sub}</div>`:''}
      </div>
      <div class="card-icon">${icon}</div>
    </div>
  </div>`;
}
function sectionHeader(title,btnHTML=''){
  return `<div class="section-header"><h2 class="section-title">${title}</h2><div>${btnHTML}</div></div>`;
}
function selectOptions(arr,valKey,labelKey,selected=''){
  return `<option value="">— Seleccionar —</option>`+arr.map(o=>`<option value="${o[valKey]}"${o[valKey]==selected?' selected':''}>${o[labelKey]}</option>`).join('');
}
function formGroup(label,inputHTML,required=false){
  return `<div class="form-group"><label class="form-label">${label}${required?'<span style="color:#ef4444"> *</span>':''}</label>${inputHTML}</div>`;
}
function inputH(id,type,val,ph=''){
  return `<input id="${id}" type="${type}" class="form-input" value="${val||''}" placeholder="${ph}">`;
}
function selectH(id,optionsHTML){
  return `<select id="${id}" class="form-input">${optionsHTML}</select>`;
}
function tableHTML(columns,rows,emptyMsg='Sin registros',rowAttrs=null){
  if(!rows.length) return `<div class="empty-msg">${emptyMsg}</div>`;
  return `<div style="overflow-x:auto"><table><thead><tr>${columns.map(c=>`<th>${c.label}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r=>`<tr${rowAttrs?' '+rowAttrs(r):''}>${columns.map(c=>`<td>${c.render?c.render(r):(r[c.key]||'—')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

// ── Paginación automática de TODAS las listas ─────────────────────────────
// Cualquier tabla con más de 10 filas se muestra de a 10 (o de a 5, a
// elección) con botones de página. No se aplica a planillas de carga (con
// campos para completar), a documentos para imprimir ni a tablas marcadas
// con la clase «no-pag». Es compatible con los filtros por columna.
const SGE_PAG_TAMANOS=[5,10];
let _sgePagTam=(()=>{ try{ const v=parseInt(localStorage.getItem('sge_pag_tam')); return SGE_PAG_TAMANOS.includes(v)?v:10; }catch(e){ return 10; } })();
function sgePagEsElegible(t){
  if(!t||t.classList.contains('no-pag')||t.closest('.no-pag,.cc,.doc-print,.lua-doc,#lua-pi-lista,#lista-alumnos,.sidebar')) return false;
  if(!t.closest('.main-content,#modal-container')) return false;
  if(t.closest('iframe,.lua-doc-prev,.doc-preview,[data-documento]')) return false;
  const tb=t.tBodies[0]; if(!tb) return false;
  if(tb.querySelector('input:not([type=checkbox]),select,textarea')) return false;
  // Tablas agrupadas (filas de título con colspan, p. ej. Servicios del legajo):
  // se muestran completas con desplazamiento, para no cortar los grupos.
  if(tb.querySelector('td[colspan],th[colspan]')) return false;
  return true;
}
function sgePagFilas(t){ return [...t.tBodies[0].rows].filter(tr=>tr.style.display!=='none'); }
function sgePagAplicar(t){
  const filas=sgePagFilas(t), total=filas.length, tam=_sgePagTam;
  [...t.tBodies[0].rows].forEach(tr=>tr.classList.remove('pg-oculta'));
  let pager=t._sgePager;
  if(total<=SGE_PAG_TAMANOS[SGE_PAG_TAMANOS.length-1]&&total<=tam){ if(pager) pager.style.display='none'; return; }
  const paginas=Math.max(1,Math.ceil(total/tam));
  let pag=Math.min(Math.max(1,t._sgePag||1),paginas); t._sgePag=pag;
  filas.forEach((tr,i)=>{ if(i<(pag-1)*tam||i>=pag*tam) tr.classList.add('pg-oculta'); });
  if(!pager){
    pager=document.createElement('div'); pager.className='sge-pager';
    const ancla=(t.parentElement&&t.parentElement.children.length===1&&/auto|scroll/.test(getComputedStyle(t.parentElement).overflowX))?t.parentElement:t;
    ancla.insertAdjacentElement('afterend',pager); t._sgePager=pager;
    pager.addEventListener('click',e=>{ const b=e.target.closest('button[data-p]'); if(!b||b.disabled) return; t._sgePag=parseInt(b.dataset.p); sgePagAplicar(t); });
    pager.addEventListener('change',e=>{ if(e.target.matches('select')){ _sgePagTam=parseInt(e.target.value); try{ localStorage.setItem('sge_pag_tam',_sgePagTam); }catch(_){} t._sgePag=1; document.querySelectorAll('table').forEach(x=>{ if(x._sgePager) sgePagAplicar(x); }); } });
  }
  pager.style.display='';
  const ini=(pag-1)*tam+1, fin=Math.min(pag*tam,total);
  const b=(l,n,d)=>`<button type="button" class="btn btn-ghost btn-sm" data-p="${n}"${d?' disabled':''}>${l}</button>`;
  pager.innerHTML=`<span class="sge-pager-info">Mostrando ${ini}–${fin} de ${total}</span>
    <span class="sge-pager-nav">${b('«',1,pag===1)}${b('‹',pag-1,pag===1)}<span class="sge-pager-pag">Página ${pag} de ${paginas}</span>${b('›',pag+1,pag===paginas)}${b('»',paginas,pag===paginas)}
    <select class="form-input" title="Filas por página">${SGE_PAG_TAMANOS.map(n=>`<option value="${n}"${n===tam?' selected':''}>${n} por página</option>`).join('')}</select></span>`;
}
function sgePaginarTablas(raiz){
  (raiz||document).querySelectorAll('table').forEach(t=>{
    if(t._sgePagListo||!sgePagEsElegible(t)) return;
    t._sgePagListo=true; t._sgePag=1;
    // Si la tabla tiene filtros por columna, se vuelve a paginar al filtrar.
    t.addEventListener('input',()=>setTimeout(()=>{ t._sgePag=1; sgePagAplicar(t); },0));
    sgePagAplicar(t);
  });
}
(function(){
  let pendiente=false;
  const correr=()=>{ pendiente=false; try{ sgePaginarTablas(document); }catch(e){ console.warn('Paginación:',e); } };
  const iniciar=()=>{
    new MutationObserver(()=>{ if(!pendiente){ pendiente=true; (window.requestAnimationFrame||setTimeout)(correr); } }).observe(document.body,{childList:true,subtree:true});
    correr();
  };
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',iniciar); else iniciar();
})();

// ── Tabla "Servicios Actuales" estilo SAGE (grupo Institución › Cargo ›
// Situación de Revista › Servicio) — compartida entre el Legajo Admin y las
// vistas de "Mis Designaciones" de Docente y Preceptor/a. ──
function abrevSR(c){
  const m={'Titular':'TIT','Suplente':'SUP','Interino':'INT','Transitorio':'TRANS','Contratado/a':'CONT',
    'Sup. Término Fijo':'STF','Cargo Vacante':'VAC','STF':'STF','Sup. Ter. F. Art. 169':'169',
    'Idóneo (Art. 146 Res. 1000/13)':'IDO','Cargo Político':'POL','Tit. Condicional R500':'R500','Estabilidad Laboral':'EST'};
  return m[c]||(c||'—').slice(0,3).toUpperCase();
}
function abrevTurno(t){
  const m={'Mañana':'M','Tarde':'T','Noche':'N'};
  return m[t]||(t?t[0].toUpperCase():'—');
}
// bloques: [{titulo: 'NOMBRE INSTITUCIÓN', items:[{id,cargo,caracter,nroPlaza,horas,materia,curso,desde,hasta,nivel,programa,turno}]}]
// ¿Designación vigente? Activa o en licencia y sin fecha de baja ya pasada.
function sgeDesigVigente(d){
  if(!d||(d.estado!=='activa'&&d.estado!=='licencia')) return false;
  const hoy=new Date().toISOString().split('T')[0];
  return !d.hasta||String(d.hasta).slice(0,10)>=hoy;
}
function tablaServiciosActualesSage(bloques, volverExpr, opts){
  opts=opts||{};
  const headCols=['','Encabezado','Hs','Asignatura','S.R.','PP','Nivel','Programa','Div','Turno','F Desig','F Baja'];
  const theadHTML=`<tr>${headCols.map(c=>`<th style="padding:8px 10px;background:#e2e8f0;color:#334155;font-weight:800;font-size:11.5px;text-align:${c===''||c==='Hs'?'center':'left'};white-space:nowrap;border-bottom:2px solid #cbd5e1">${c}</th>`).join('')}</tr>`;
  const filterRowHTML=`<tr style="background:#fff">${headCols.map(c=>`<td style="padding:4px 6px;border-bottom:1px solid #e2e8f0">${c?'<input class="form-input" style="padding:5px 7px;font-size:11px;width:100%">':''}</td>`).join('')}</tr>`;
  const coloresCargo=['#166534','#1d4ed8','#854d0e','#6d28d9'];

  let bodyRowsHTML='';
  let granTotalHs=0;
  let hayItems=false;

  bloques.forEach(bloque=>{
    bodyRowsHTML+=`<tr><td colspan="14" style="padding:7px 10px;font-weight:800;color:#0e7490;background:#ecfeff;border-top:2px solid #a5f3fc">${(bloque.titulo||'—').toUpperCase()}</td></tr>`;
    const items=bloque.items||[];
    if(!items.length){
      bodyRowsHTML+=`<tr><td colspan="14" style="padding:16px;text-align:center;color:#94a3b8">${opts.vacio||'Sin designaciones activas'}</td></tr>`;
      return;
    }
    hayItems=true;
    // Un grupo por cargo Y plaza: dos plazas con el mismo cargo se ven separadas.
    const porCargo={}, nombreGrupo={};
    items.forEach(d=>{ const c=d.cargo||'Sin cargo asignado', k=c+'\u0001'+(d.nroPlaza||''); nombreGrupo[k]=c; (porCargo[k]=porCargo[k]||[]).push(d); });
    const cargos=Object.keys(porCargo);
    let subTotalHs=0;
    cargos.forEach((claveGrupo,ci)=>{
      const cargoNombre=nombreGrupo[claveGrupo];
      const citems=porCargo[claveGrupo];
      // Mismo color para todas las horas cátedra; otro color para los cargos (Director/a, Vice, Secretario/a, Preceptor/a).
      const colorCargo=(typeof esCargoJerarquico==='function'&&esCargoJerarquico(cargoNombre))?'#7c2d12':'#1d4ed8';
      bodyRowsHTML+=`<tr><td colspan="12" style="padding:7px 10px;font-weight:800;color:${colorCargo};font-size:12.5px;background:#f8fafc;border-top:2px solid #e2e8f0">${cargoNombre.toUpperCase()}${citems[0]&&citems[0].nroPlaza?' - '+citems[0].nroPlaza:''}</td></tr>`;
      bodyRowsHTML+=`<tr><td colspan="12" style="padding:4px 10px;font-weight:700;color:#334155;font-size:12px">${cargoNombre.toUpperCase()}</td></tr>`;

      const porCaracter={};
      citems.forEach(d=>{ (porCaracter[d.caracter||'—']=porCaracter[d.caracter||'—']||[]).push(d); });

      let totalCargoHs=0;
      Object.keys(porCaracter).forEach(car=>{
        bodyRowsHTML+=`<tr><td colspan="12" style="padding:4px 10px 4px 16px;font-weight:700;color:#166534;font-size:11.5px">${car}</td></tr>`;
        porCaracter[car].forEach(d=>{
          const codS=`5${String(d.id).padStart(6,'0')}`;
          const codSS=`2${String(d.id).padStart(7,'0')}`;
          totalCargoHs+=(d.horas||0);
          bodyRowsHTML+=`<tr style="border-bottom:1px solid #f1f5f9">
            <td style="padding:6px 10px;text-align:center;cursor:pointer;color:#0e7490;font-weight:800" onclick="_histPlazaReturnFn=()=>{${volverExpr||"navigate(currentSection||'designaciones')"}};verHistorialPlaza('${d.nroPlaza}'${d._institucionId!=null?`,${JSON.stringify(d._institucionId)}`:''})" title="Ver historial de la plaza">+</td>
            <td style="padding:6px 10px 6px 24px;font-size:11.5px;color:#1e40af;line-height:1.5">
              <div>P: ${d.nroPlaza||'—'}</div>
              <div>S: ${codS}</div>
              <div>SS: ${codSS}</div>
            </td>
            <td style="padding:6px 10px;text-align:center;font-weight:700">${d.horas||0}</td>
            <td style="padding:6px 10px">${d.materia||'S/D'}</td>
            <td style="padding:6px 10px">${abrevSR(d.caracter)}</td>
            <td style="padding:6px 10px">ED</td>
            <td style="padding:6px 10px">${(d.nivel||'Secundario').toUpperCase()}</td>
            <td style="padding:6px 10px">${d.programa||'01-3'}</td>
            <td style="padding:6px 10px">${d.curso||'—'}</td>
            <td style="padding:6px 10px;text-align:center">${abrevTurno(d.turno)}</td>
            <td style="padding:6px 10px;white-space:nowrap">${fmtDate(d.desde)}</td>
            <td style="padding:6px 10px;white-space:nowrap">${d.hasta?fmtDate(d.hasta):''}</td>
          </tr>`;
        });
      });
      bodyRowsHTML+=`<tr style="background:#f1f5f9;border-top:1px solid #cbd5e1"><td></td><td style="padding:6px 10px;font-weight:800;color:#334155">Total</td><td style="padding:6px 10px;text-align:center;font-weight:800;color:#166534">${totalCargoHs}</td><td colspan="9"></td></tr>`;
      subTotalHs+=totalCargoHs;
    });
    bodyRowsHTML+=`<tr style="background:#e2e8f0;border-top:2px solid #94a3b8"><td></td><td style="padding:7px 10px;font-weight:900;color:#1a3a5c">Sub Total</td><td style="padding:7px 10px;text-align:center;font-weight:900;color:#1a3a5c">${subTotalHs}</td><td colspan="9"></td></tr>`;
    granTotalHs+=subTotalHs;
  });

  if(bloques.length>1 && hayItems){
    bodyRowsHTML+=`<tr style="background:#1a3a5c;color:#fff"><td style="color:#fff"></td><td style="color:#fff!important;padding:8px 10px;font-weight:900">Total general</td><td style="color:#fff!important;padding:8px 10px;text-align:center;font-weight:900">${granTotalHs}</td><td colspan="9" style="color:#fff!important;padding:8px 10px;font-size:11px;font-weight:600">${bloques.length} instituciones</td></tr>`;
  }
  return `
    <div style="font-weight:800;color:#fff;background:#1a3a5c;padding:8px 14px;font-size:13px">${opts.titulo||'Servicios Actuales'}</div>
    <div style="overflow-x:auto">
      <table style="width:100%;border-collapse:collapse;font-size:12px">
        <thead>${theadHTML}${filterRowHTML}</thead>
        <tbody>${bodyRowsHTML}</tbody>
      </table>
    </div>`;
}

