// ═══════════════════════════════════════════════════════════════
// PORTAL DOCENTE
// ═══════════════════════════════════════════════════════════════
function renderDocente(sec){
  currentSection=sec;
  academicoBannerHTML=''; // se reestablece si corresponde, más abajo

  const misInsts=docenteInstituciones(currentUser);
  const homeInstId=misInsts[0].institucionId;
  const homeDocId=misInsts[0].docenteId;
  if(!INST_DATA[homeInstId]) INST_DATA[homeInstId]=createEmptyInstData();
  const homeDB=INST_DATA[homeInstId];

  const doc=homeDB.docentes.find(d=>d.id===homeDocId);
  const desigActivasSB=homeDB.designaciones.filter(d=>d.docenteId===doc?.id&&d.estado==='activa');
  // Si tiene cargo activo en CUALQUIERA de sus instituciones, puede usar Académico
  const puedeGestionarSB = misInsts.some(v=>{
    const idb=INST_DATA[v.institucionId];
    return idb && idb.designaciones.some(d=>d.docenteId===v.docenteId&&d.estado==='activa');
  });

  const items=[
    {id:'inicio',       icon:'🏠', label:'Inicio',           grupo:'personal'},
    {id:'notificaciones',icon:'🔔',label:'Notificaciones',   grupo:'personal'},
    {id:'mi-legajo',    icon:'📋', label:'Mi Legajo',         grupo:'personal'},
    {id:'mi-credencial',icon:'🪪', label:'Mi credencial',     grupo:'personal'},
    {id:'mis-licencias',icon:'📋', label:'Mis Licencias',     grupo:'personal'},
    {id:'mis-desig',    icon:'📌', label:'Mis Designaciones', grupo:'personal'},
    {id:'asistencia',   icon: puedeGestionarSB?'✅':'🔒', label:`Tomar Asistencia${puedeGestionarSB?'':' <span style="font-size:10px;opacity:0.6">(sin cargo)</span>'}`, grupo:'academico'},
    {id:'notas',        icon: puedeGestionarSB?'📝':'🔒', label:`Cargar Notas${puedeGestionarSB?'':' <span style="font-size:10px;opacity:0.6">(sin cargo)</span>'}`,        grupo:'academico'},
  ];
  // Badge de no leídas en el menú
  const sinLeer=homeDB.notificaciones.filter(n=>n.docenteId===doc?.id&&!n.leida).length;
  if(sinLeer){
    const notifItem=items.find(i=>i.id==='notificaciones');
    if(notifItem) notifItem.label=`Notificaciones <span style="background:#ef4444;color:#fff;font-size:10px;font-weight:800;padding:1px 6px;border-radius:10px;vertical-align:middle">${sinLeer}</span>`;
  }
  const estadoDocBadge = doc?.estado==='licencia'
    ? '<span style="background:#fef9c3;color:#854d0e;font-size:10px;font-weight:700;padding:1px 6px;border-radius:8px;margin-top:4px;display:inline-block">EN LICENCIA</span>'
    : doc?.estado==='activo' ? '' : '';
  const multiInstBadge = misInsts.length>1
    ? `<span style="background:rgba(255,255,255,0.2);color:#fff;font-size:10px;font-weight:700;padding:1px 6px;border-radius:8px;margin-top:4px;display:inline-block">🏫 ${misInsts.length} instituciones</span>`
    : '';
  const top=`<div class="sidebar-label">Portal Docente</div>
    <div class="sidebar-title">${doc?.nombre||''}</div>
    <div class="sidebar-sub">${doc?.materia||''}</div>
    ${estadoDocBadge}${multiInstBadge}
    ${instChip(INSTITUCIONES.find(i=>i.id===homeInstId))}`;
  const sidebar=buildSidebar('#1a5c3a',top,items,sec);
  let content='';

  if(sec==='asistencia'||sec==='notas'){
    if(misInsts.length>1){
      // Elegir/recordar institución para esta carga
      if(!docAcademicoInstId || !misInsts.some(v=>v.institucionId===docAcademicoInstId)) docAcademicoInstId=homeInstId;
      const vinculo=misInsts.find(v=>v.institucionId===docAcademicoInstId)||misInsts[0];
      if(!INST_DATA[vinculo.institucionId]) INST_DATA[vinculo.institucionId]=createEmptyInstData();
      DB=INST_DATA[vinculo.institucionId];
      const docLocal=DB.docentes.find(d=>d.id===vinculo.docenteId);
      const puedeGestionarLocal=DB.designaciones.some(d=>d.docenteId===docLocal?.id&&d.estado==='activa');
      academicoBannerHTML=renderSelectorInstAcademico(misInsts,vinculo.institucionId,sec);
      if(sec==='asistencia'){
        content = academicoBannerHTML + (puedeGestionarLocal ? renderDocAsistencia() : renderSinDesignacion('asistencia'));
      } else {
        content = academicoBannerHTML + (puedeGestionarLocal ? renderDocNotas() : renderSinDesignacion('notas'));
      }
    } else {
      DB=homeDB;
      if(sec==='asistencia') content = puedeGestionarSB ? renderDocAsistencia() : renderSinDesignacion('asistencia');
      else                   content = puedeGestionarSB ? renderDocNotas()            : renderSinDesignacion('notas');
    }
  } else {
    DB=homeDB;
    if(sec==='inicio')               content=renderDocenteInicio(doc);
    else if(sec==='notificaciones')  content=renderNotificaciones();
    else if(sec==='mis-licencias')   content=renderMisLicencias();
    else if(sec==='mis-desig')       content=renderMisDesig();
    else if(sec==='mi-credencial')   content=renderMiCredencial();
  }
  buildLayout(sidebar,content);
  // Mi Legajo se renderiza después del layout (necesita que .main-content exista)
  if(sec==='mi-legajo') setTimeout(()=>abrirLegajoPropio(doc.id,'personal'),0);
}
function renderSinDesignacion(tipo){
  const tipoLabel = tipo==='asistencia'?'tomar asistencia':'cargar notas';
  const icon = tipo==='asistencia'?'✅':'📝';
  return `
    <div style="max-width:520px;margin:40px auto;text-align:center">
      <div style="font-size:52px;margin-bottom:16px;opacity:0.35">${icon}</div>
      <h3 style="font-size:18px;color:#1a3a5c;font-weight:800;margin:0 0 10px">Sin designaciones activas</h3>
      <p style="font-size:14px;color:#64748b;line-height:1.6;margin-bottom:20px">
        No podés ${tipoLabel} porque no tenés designaciones activas en este momento.
        Esto puede deberse a que tu suplencia finalizó, estás de licencia o tu cargo fue inactivado.
      </p>
      <div style="background:#fef9c3;border:1px solid #fde047;border-radius:10px;padding:14px 18px;font-size:13px;color:#854d0e;margin-bottom:20px;text-align:left">
        <strong>¿Qué podés hacer?</strong>
        <ul style="margin:6px 0 0 18px;line-height:1.8">
          <li>Consultá <strong>Mis Designaciones</strong> para ver el estado de tus cargos.</li>
          <li>Si creés que es un error, contactá a la administración.</li>
          <li>Si tenés una designación reciente, pedí a administración que la registre en el sistema.</li>
        </ul>
      </div>
      <button class="btn btn-primary" onclick="navigate('mis-desig')">📌 Ver Mis Designaciones</button>
    </div>`;
}

function renderDocenteInicio(doc){
  if(!doc) return '<div class="empty-msg">Docente no encontrado</div>';
  const mis=DB.designaciones.filter(d=>d.docenteId===doc.id&&d.estado==='activa');
  const lics=DB.licencias.filter(l=>l.docenteId===doc.id);

  const inst = getInstUser();
  const instBanner = inst ? `
    <div style="background:linear-gradient(135deg,#1a5c3a,#166534);border-radius:12px;padding:14px 18px;margin-bottom:18px;display:flex;align-items:center;gap:14px;color:#fff">
      <span style="font-size:28px">🏫</span>
      <div>
        <div style="font-size:11px;opacity:0.7;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:2px">Institución</div>
        <div style="font-size:15px;font-weight:800">${inst.nombre}</div>
        <div style="font-size:11px;opacity:0.75;margin-top:2px">CUE: ${inst.cue} · ${inst.tipo} · Dir.: ${inst.director||'—'}</div>
      </div>
    </div>` : '';

  // Completitud del legajo
  const camposObl=['apellido','nombres','dni','cuil','fechaNac','domicilio','telefono','email','tituloHab','cbu'];
  const docsObl=['docTitulo','docDNI','docFoto','docAntecedentes'];
  const completos=camposObl.filter(c=>doc[c]&&String(doc[c]).trim()!=='').length + docsObl.filter(k=>doc[k]).length;
  const pctLegajo=Math.round(completos/(camposObl.length+docsObl.length)*100);
  const docOk=docsObl.filter(k=>doc[k]).length;
  const legajoColor=pctLegajo<60?'#991b1b':pctLegajo<85?'#854d0e':'#166534';

  let rows='';
  mis.forEach(d=>{ rows+=`<div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #f1f5f9;font-size:14px">
    <span style="font-weight:600;color:#334155">${d.materia} — ${d.curso}</span>
    <span style="color:#64748b">${d.cargo}</span></div>`; });

  return `${sectionHeader(`Bienvenido/a, ${doc.nombres||doc.nombre}`)}
    ${instBanner}
    ${doc.estado==='licencia' ? `
    <div style="background:#fff7ed;border:2px solid #f97316;border-radius:12px;padding:14px 18px;margin-bottom:16px;display:flex;align-items:center;gap:12px">
      <span style="font-size:24px">📋</span>
      <div>
        <div style="font-weight:800;color:#c2410c;font-size:14px">Estás en uso de licencia</div>
        <div style="font-size:12px;color:#9a3412;margin-top:2px">Tu estado actual es <strong>En Licencia</strong>. Tenés acceso de solo lectura. No podés tomar asistencia ni cargar notas hasta que sea restaurado tu estado activo.</div>
      </div>
    </div>` : ''}
    ${doc.estado==='activo' && mis.length===0 ? `
    <div style="background:#fef9c3;border:2px solid #fde047;border-radius:12px;padding:14px 18px;margin-bottom:16px;display:flex;align-items:center;gap:12px">
      <span style="font-size:24px">⚠️</span>
      <div>
        <div style="font-weight:800;color:#854d0e;font-size:14px">Sin designaciones activas</div>
        <div style="font-size:12px;color:#92400e;margin-top:2px">No tenés designaciones activas. No podés tomar asistencia ni cargar notas. Consultá con la administración si esto es un error.</div>
      </div>
    </div>` : ''}
    <div class="cards-grid">
      ${cardHTML('Mis Designaciones',mis.length,'📌','#1a5c3a')}
      ${cardHTML('Horas Semanales',doc.horas,'⏱️','#1a3a5c')}
      ${cardHTML('Licencias',lics.length,'📋','#854d0e')}
      ${cardHTML('Pendientes',lics.filter(l=>l.estado==='pendiente').length,'⏳','#991b1b')}
    </div>

    <div style="background:#fff;border-radius:12px;padding:20px;box-shadow:0 1px 4px rgba(0,0,0,0.06);margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap">
      <div style="flex:1;min-width:200px">
        <div style="font-size:13px;font-weight:700;color:#475569;margin-bottom:8px">📋 Completitud de mi legajo</div>
        <div class="progress-bar-bg"><div class="progress-bar" style="width:${pctLegajo}%;background:${legajoColor}"></div></div>
        <div style="display:flex;justify-content:space-between;margin-top:6px;font-size:12px">
          <span style="color:${legajoColor};font-weight:700">${pctLegajo}% completo</span>
          <span style="color:#94a3b8">Documentación: ${docOk}/4</span>
        </div>
        ${pctLegajo<100?`<div style="font-size:11px;color:#854d0e;margin-top:4px">⚠️ Completá tu legajo para que la administración tenga tus datos actualizados.</div>`:''}
      </div>
      <button class="btn btn-primary" onclick="navigate('mi-legajo')" style="white-space:nowrap">
        📋 Ver y editar mi legajo →
      </button>
    </div>

    <div style="background:#fff;border-radius:12px;padding:20px;box-shadow:0 1px 4px rgba(0,0,0,0.06)">
      <h3 style="margin:0 0 12px;color:#1a5c3a">Mis Cursos Asignados</h3>
      ${rows||'<div style="color:#94a3b8;font-size:14px;padding:20px 0">Sin designaciones activas</div>'}
    </div>`;
}
// Ejecuta una acción sobre un registro de OTRA institución (formulario, detalle)
// usando temporalmente los datos de esa institución.
function sgeEnInstitucion(instId, fn){
  const dbAntes=DB, instAntes=currentInstitucionId;
  if(instId!=null && INST_DATA[instId]){ DB=INST_DATA[instId]; currentInstitucionId=instId; }
  try{ return fn(); } finally { DB=dbAntes; currentInstitucionId=instAntes; }
}
// Licencias cargadas en OTRAS instituciones que tienen asociada alguna plaza
// de la institución actual (p. ej. un/a agente que trabaja en dos escuelas y
// la otra dirección le asoció también la plaza de acá).
function sgeLicenciasExternasQueAfectan(){
  const misPlazas=new Set((DB.plazas||[]).map(p=>p.id));
  if(!misPlazas.size) return [];
  const res=[];
  Object.keys(INST_DATA).forEach(k=>{
    const instId=isNaN(Number(k))?k:Number(k);
    if(instId===currentInstitucionId || INST_DATA[k]===DB) return;
    const inst=INSTITUCIONES.find(i=>i.id===instId);
    (INST_DATA[k].licencias||[]).forEach(l=>{
      const ids=getPlazaIds(l).filter(id=>misPlazas.has(id));
      if(ids.length) res.push({...l, _externa:true, _inst:instId, _instNombre:inst?inst.nombre:`Institución ${instId}`, _plazasAca:ids});
    });
  });
  return res;
}
// Titular (en esta institución) de alguna de las plazas: sirve para mostrar
// quién es el/la agente aunque su legajo de la otra escuela no esté cargado acá.
function sgeAgenteDePlazasAca(plazaIds){
  const nros=plazaIds.map(id=>(DB.plazas||[]).find(p=>p.id===id)).filter(Boolean).map(p=>p.nroPlaza);
  const d=(DB.designaciones||[]).find(x=>nros.includes(x.nroPlaza) && (x.estado==='activa'||x.estado==='licencia'));
  return d ? (DB.docentes||[]).find(x=>x.id===d.docenteId) : null;
}
function renderMisLicencias(){
  // Licencias de TODAS las instituciones donde figura el agente (mismo DNI/CUIL),
  // igual que "Mis Designaciones" y "Mi Legajo".
  const vinc=agenteVinculosTodasInst(currentUser, identidadDeUsuario(currentUser));
  const lics=[];
  vinc.forEach(v=>{
    const data=INST_DATA[v.institucionId]; if(!data||!data.licencias) return;
    const inst=INSTITUCIONES.find(i=>i.id===v.institucionId);
    data.licencias.filter(l=>l.docenteId===v.docenteId).forEach(l=>lics.push({...l,
      _institucionId:v.institucionId, _institucionNombre:inst?inst.nombre:`Institución ${v.institucionId}`}));
  });
  const multiInst=new Set(vinc.map(v=>v.institucionId)).size>1;
  const instArg=r=>JSON.stringify(r._institucionId);
  const cols=[
    ...(multiInst?[{key:'inst', label:'Institución', render:r=>`<span style="font-size:12px;color:#334155">${r._institucionId===currentInstitucionId?'🏫 ':'🏛️ '}${r._institucionNombre}</span>`}]:[]),
    {key:'nroExp',  label:'N° Expediente', render:r=>r.nroExp?`<span style="font-size:11px;color:#6d28d9;font-weight:600">${r.nroExp}</span>`:'—'},
    {key:'tipo',    label:'Tipo'},
    {key:'desde',   label:'Desde',  render:r=>fmtDate(r.desde)},
    {key:'hasta',   label:'Hasta',  render:r=>fmtDate(r.hasta)},
    {key:'motivo',  label:'Motivo'},
    {key:'estado',  label:'Estado', render:r=>badge(r.estado)},
    {key:'doc',     label:'Documento', render:r=>`
      <button class="btn btn-sm" onclick="sgeEnInstitucion(${instArg(r)},()=>generarFormularioLicencia(${r.id}))"
        style="background:#fff;border:1.5px solid #1a3a5c;color:#1a3a5c;font-weight:700;display:flex;align-items:center;gap:5px">
        🖨️ Formulario
      </button>`},
  ];
  return `${sectionHeader('Mis Licencias',`<button class="btn btn-success" onclick="openSolLic()">+ Solicitar</button>`)}
    <div class="alert-info" style="margin-bottom:14px;font-size:12px">
      📄 Podés generar e imprimir el formulario oficial de solicitud para presentar en la institución. Hacé doble clic en una fila para ver el detalle completo.
    </div>
    <div class="table-wrap">${tableHTML(cols,lics,'No tenés licencias registradas',
      r=>`ondblclick="sgeEnInstitucion(${instArg(r)},()=>verDetalleLic(${r.id}))" style="cursor:pointer" title="Doble clic para ver más detalles"`)}</div>`;
}

function renderMisDesig(){
  // El docente puede trabajar (o haber trabajado) en más de una institución:
  // se agregan las designaciones de TODAS las instituciones vinculadas a su usuario
  // y de cualquier otra donde figure con el mismo DNI/CUIL (igual que "Mi Legajo").
  const misInsts = agenteVinculosTodasInst(currentUser, identidadDeUsuario(currentUser));
  let des = [];
  misInsts.forEach(v=>{
    const data = INST_DATA[v.institucionId];
    if(!data || !data.designaciones) return;
    const inst = INSTITUCIONES.find(i=>i.id===v.institucionId);
    data.designaciones.filter(d=>d.docenteId===v.docenteId).forEach(d=>{
      des.push({...d, _institucionId:v.institucionId, _institucionNombre: inst?inst.nombre:`Institución ${v.institucionId}`});
    });
  });

  const multiInst = new Set(misInsts.map(v=>v.institucionId)).size>1;
  const cols=[
    ...(multiInst?[{key:'inst', label:'Institución', render:r=>`<span style="font-size:12px;color:#334155">${r._institucionId===currentInstitucionId?'🏫 ':'🏛️ '}${r._institucionNombre}</span>`}]:[]),
    {key:'nroPlaza', label:'N° Plaza',  render:r=>`<code style="background:#f1f5f9;padding:2px 7px;border-radius:5px;font-size:12px;font-family:monospace">${r.nroPlaza||'—'}</code>`},
    {key:'caracter', label:'Carácter',  render:r=>badgeCaracter(r.caracter)},
    {key:'modalidad',label:'Modalidad', render:r=>r.modalidad?`<span class="badge badge-purple">${r.modalidad}</span>`:'<span style="color:#94a3b8;font-size:12px">—</span>'},
    {key:'cargo',    label:'Cargo'},
    {key:'materia',  label:'Materia'},
    {key:'curso',    label:'Curso'},
    {key:'horas',    label:'Hs/sem'},
    {key:'desde',    label:'Desde',   render:r=>fmtDate(r.desde)},
    {key:'hasta',    label:'Hasta',   render:r=>r.hasta?fmtDate(r.hasta):'<span style="color:#94a3b8;font-size:12px">Sin venc.</span>'},
    {key:'estado',   label:'Estado',  render:r=>badge(r.estado)},
    {key:'ant',      label:'Antecedentes', render:r=>`
      <button class="btn btn-sm" onclick="verHistorialPlaza('${r.nroPlaza}', ${r._institucionId})"
        style="border:1px solid #c4b5fd;color:#6d28d9;background:#ede9fe;font-size:12px">
        🕓 Historial
      </button>`},
    {key:'doc',      label:'Documento', render:r=>`
      <button class="btn btn-sm" onclick="generarNotifDesignacion(${r.id})"
        style="background:#fff;border:1.5px solid #1a3a5c;color:#1a3a5c;font-weight:700;display:flex;align-items:center;gap:5px">
        🖨️ Notificación
      </button>`},
  ];
  const rowAttrsDesig = r=>`ondblclick="verDetalleDesig(${r.id})" style="cursor:pointer" title="Doble clic para ver más detalles"`;

  // Servicios Actuales: designaciones vigentes (activas o en licencia)
  const actuales   = des.filter(sgeDesigVigente).sort((a,b)=>b.desde.localeCompare(a.desde));
  // Servicios Históricos: designaciones finalizadas/dadas de baja
  const historicos = des.filter(sgeEsServicioFinalizado).sort((a,b)=>b.desde.localeCompare(a.desde));

  const infoBox = `
    <div style="background:#ede9fe;border:1px solid #c4b5fd;border-radius:10px;padding:14px 18px;margin-bottom:18px;display:flex;align-items:flex-start;gap:12px">
      <span style="font-size:22px">💡</span>
      <div>
        <div style="font-weight:700;color:#6d28d9;font-size:13px;margin-bottom:4px">Documentos disponibles</div>
        <div style="font-size:12px;color:#7c3aed">
          Podés imprimir la <strong>Notificación de Designación</strong> para presentar en la institución.
          También podés ver el historial de quién ocupó tu plaza antes. Hacé doble clic en una fila para ver el detalle completo.
          ${multiInst?' Se muestran las designaciones de todas las instituciones en las que trabajás o trabajaste.':''}
        </div>
      </div>
    </div>`;

  const seccionHeader = (titulo, cantidad, color) => `
    <div style="background:${color};color:#fff;font-weight:700;font-size:13px;padding:10px 16px;border-radius:8px 8px 0 0;display:flex;justify-content:space-between;align-items:center">
      <span>${titulo}</span>
      <span style="background:rgba(255,255,255,0.25);padding:2px 10px;border-radius:10px;font-size:12px">${cantidad}</span>
    </div>`;

  // Servicios Actuales con el mismo formato "estilo SAGE" (Institución › Cargo
  // › Situación de Revista › Servicio) que usa el legajo del agente en Administración,
  // agrupando por cada institución en la que el docente trabaja.
  const _docRefActual = (DB.docentes||[]).find(d=>d.id===currentUser.docenteId);
  const bloquesPorInst = bloquesServiciosActualesAgente(currentUser, _docRefActual);
  const tablaActualesHTML = bloquesPorInst.length ? tablaServiciosActualesSage(bloquesPorInst)
    : tablaServiciosActualesSage([{titulo:'—', items:[]}]);

  return `${sectionHeader('Mis Designaciones')}
    ${infoBox}

    <div style="margin-bottom:24px">${tablaActualesHTML}</div>

    <div style="margin-bottom:24px">${tablaServiciosHistoricosSage(currentUser.docenteId, _docRefActual||{id:currentUser.docenteId}, 'propio', historicos, [], "navigate('mis-desig')")}</div>`;
}

