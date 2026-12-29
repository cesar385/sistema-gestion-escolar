// ═══════════════════════════════════════════════════════════════
// PORTAL PRECEPTOR
// ═══════════════════════════════════════════════════════════════
function renderPreceptor(sec){
  currentSection=sec;
  const prec=DB.preceptores.find(p=>p.id===currentUser.preceptorId);
  if(!prec){document.getElementById('app-body').innerHTML='<div style="padding:40px;text-align:center;color:#ef4444">Preceptor no encontrado</div>';return;}

  const items=[
    {id:'inicio',       icon:'🏠', label:'Inicio',           grupo:'general'},
    {id:'mi-legajo',    icon:'📋', label:'Mi Legajo',        grupo:'personal'},
    {id:'mi-credencial',icon:'🪪', label:'Mi credencial',    grupo:'personal'},
    {id:'mis-desig',    icon:'📌', label:'Mis Designaciones',grupo:'personal'},
    {id:'mis-licencias',icon:'📋', label:'Mis Licencias',    grupo:'personal'},
    {id:'confirmar-asist', icon:'☑️', label:'Confirmar Asistencia'+(acPendientesPrec(prec)?' <span style="background:#dc2626;color:#fff;border-radius:10px;padding:0 6px;font-size:11px">'+acPendientesPrec(prec)+'</span>':''), grupo:'alumnos'},
    {id:'mis-alumnos',  icon:'🎓', label:'Mis alumnos/as',   grupo:'alumnos'},
    {id:'asistencias',  icon:'✅', label:'Tomar Asistencia', grupo:'alumnos'},
    {id:'alertas',      icon:'🚨', label:'Alertas de Faltas', grupo:'alumnos'},
    {id:'justificaciones',icon:'📄',label:'Justificaciones',  grupo:'alumnos'},
    {id:'comunicados',  icon:'📢', label:'Comunicados',       grupo:'alumnos'},
  ];
  const cursosLabel = prec.cursos.join(' · ');
  const top=`<div class="sidebar-label">Portal Preceptor/a</div>
    <div class="sidebar-title">${prec.nombre}</div>
    <div class="sidebar-sub">📚 ${cursosLabel}</div>
    ${instChip(getInstUser())}`;
  const sidebar=buildSidebar('#0f766e',top,items,sec);
  let content='';
  if(sec==='inicio')          content=renderPrecInicio(prec);
  else if(sec==='mi-legajo')       content=renderPrecMiLegajo(prec);
  else if(sec==='mi-credencial')   content=renderMiCredencial();
  else if(sec==='mis-desig')       content=renderPrecMisDesig(prec);
  else if(sec==='mis-licencias')   content=renderPrecMisLicencias(prec);
  else if(sec==='confirmar-asist') content=renderPrecConfirmar(prec);
  else if(sec==='asistencias')     content=renderPrecAsistencias(prec);
  else if(sec==='mis-alumnos')     content=renderPrecMisAlumnos(prec);
  else if(sec==='alertas')         content=renderPrecAlertas(prec);
  else if(sec==='justificaciones') content=renderPrecJustificaciones(prec);
  else if(sec==='comunicados')     content=renderPrecComunicados(prec);
  buildLayout(sidebar,content);
}

function renderPrecInicio(prec){
  const inst = getInstUser();
  const instBanner = inst ? `
    <div style="background:linear-gradient(135deg,#0e7490,#0891b2);border-radius:12px;padding:14px 18px;margin-bottom:20px;display:flex;align-items:center;gap:14px;color:#fff">
      <span style="font-size:28px">🏫</span>
      <div>
        <div style="font-size:11px;opacity:0.7;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:2px">Institución</div>
        <div style="font-size:15px;font-weight:800">${inst.nombre}</div>
        <div style="font-size:11px;opacity:0.75;margin-top:2px">CUE: ${inst.cue} · ${inst.tipo} · Turno ${prec.turno}</div>
      </div>
    </div>` : '';
  const plazaAsignada = prec.nroPlaza ? DB.plazas.find(pl=>pl.nroPlaza===prec.nroPlaza) : null;
  const plazaBanner = plazaAsignada ? `
    <div style="background:#f0fdfa;border:1px solid #5eead4;border-radius:12px;padding:14px 18px;margin-bottom:20px;display:flex;align-items:center;gap:14px">
      <span style="font-size:26px">🏛️</span>
      <div style="flex:1">
        <div style="font-size:11px;color:#0f766e;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:2px">Plaza asignada</div>
        <div style="font-size:14px;font-weight:800;color:#134e4a">[${plazaAsignada.nroPlaza}] ${plazaAsignada.materia}</div>
      </div>
      ${plazaAsignada.habilitada===false?'<span class="badge badge-red">🚫 Deshabilitada</span>':'<span class="badge badge-green">✅ Habilitada</span>'}
      <button class="btn btn-ghost btn-sm" onclick="navigate('mi-legajo')">📋 Ver Mi Legajo</button>
    </div>` : `
    <div style="background:#fff7ed;border:1px solid #fdba74;border-radius:12px;padding:14px 18px;margin-bottom:20px;display:flex;align-items:center;gap:14px">
      <span style="font-size:26px">⚠️</span>
      <div style="flex:1">
        <div style="font-size:13px;font-weight:700;color:#9a3412">Todavía no tenés una plaza asignada</div>
        <div style="font-size:12px;color:#c2410c;margin-top:2px">Consultá con la Dirección/Secretaría o el Administrador para regularizar tu situación de revista.</div>
      </div>
    </div>`;
  const alus=DB.alumnos.filter(a=>prec.cursos.includes(a.curso));
  const hoy=new Date().toISOString().split('T')[0];
  const asistHoy=DB.asistencias.filter(a=>a.fecha===hoy&&alus.some(al=>al.id===a.alumnoId));
  const presHoy=asistHoy.filter(a=>a.estado==='presente').length;
  const ausHoy=asistHoy.filter(a=>a.estado==='ausente').length;
  // Alumnos con >25% faltas
  const alertas=alus.filter(al=>{
    const tots=DB.asistencias.filter(a=>a.alumnoId===al.id);
    const pct=tots.length?Math.round(tots.filter(a=>a.estado==='ausente').length/tots.length*100):0;
    return pct>=25;
  });
  const justPend=DB.justificaciones.filter(j=>j.estado==='pendiente'&&alus.some(al=>al.id===j.alumnoId));
  const comEnv=DB.comunicados.filter(c=>c.preceptorId===prec.id);

  let cursosHTML='';
  prec.cursos.forEach(cur=>{
    const alumsCur=DB.alumnos.filter(a=>a.curso===cur);
    const asistCur=DB.asistencias.filter(a=>alumsCur.some(al=>al.id===a.alumnoId));
    const prom=asistCur.length?Math.round(asistCur.filter(a=>a.estado==='presente').length/asistCur.length*100):100;
    cursosHTML+=`<div style="background:#fff;border-radius:10px;padding:16px;box-shadow:0 1px 4px rgba(0,0,0,0.06);border-top:3px solid #0f766e">
      <div style="font-size:18px;font-weight:800;color:#0f766e">${cur}</div>
      <div style="font-size:13px;color:#64748b;margin:4px 0 10px">Turno ${prec.turno} · ${alumsCur.length} alumnos</div>
      <div class="progress-bar-bg"><div class="progress-bar" style="width:${prom}%;background:${prom<75?'#991b1b':'#166534'}"></div></div>
      <div style="font-size:12px;color:${prom<75?'#991b1b':'#166534'};font-weight:700;margin-top:4px">${prom}% asistencia general</div>
    </div>`;
  });

  return `${sectionHeader(`Bienvenido/a, ${prec.nombre}`)}
    ${instBanner}
    ${plazaBanner}
    <div class="cards-grid">
      ${cardHTML('Alumnos a cargo',alus.length,'👨‍🎓','#0f766e')}
      ${cardHTML('Presentes hoy',presHoy,'✅','#166534')}
      ${cardHTML('Ausentes hoy',ausHoy,'❌','#991b1b')}
      ${cardHTML('Alertas activas',alertas.length,'🚨','#991b1b','≥25% faltas')}
      ${cardHTML('Justif. pendientes',justPend.length,'📄','#854d0e')}
      ${cardHTML('Comunicados enviados',comEnv.length,'📢','#1a3a5c')}
    </div>
    <h3 style="margin:0 0 14px;font-size:15px;color:#0f766e">Mis Cursos</h3>
    <div class="curso-grid" style="margin-bottom:24px">${cursosHTML}</div>
    <div style="background:#eff6ff;border:1px solid #93c5fd;border-radius:10px;padding:14px 16px;font-size:13px;color:#1e40af">
      💡 <strong>Tip:</strong> Usá <strong>Tomar Asistencia</strong> para registrar las faltas del día y <strong>Alertas</strong> para ver alumnos en riesgo de perder la regularidad.
    </div>`;
}

function renderPrecMiLegajo(prec){
  // Se renderiza en el DOM directamente (como el legajo del docente), no como string de retorno.
  setTimeout(()=>abrirLegajoPropioPrec(prec.id,'personal'),0);
  return '';
}

function abrirLegajoPropioPrec(precId, tab='personal', origen='propio'){
  const prec=DB.preceptores.find(p=>p.id===precId);
  if(!prec) return;

  const TABS_PREC=[
    {id:'servicios',     label:'Servicios'},
    {id:'personal',      label:'Datos personales', editable:true},
    {id:'liquidaciones', label:'Liquidaciones'},
    {id:'antecedentes',  label:'Antecedentes', editable:true},
    {id:'salud',         label:'Salud Laboral', editable:true},
    {id:'tramites',      label:'Tramites'},
    {id:'evaluacion',    label:'Nueva_Evaluacion'},
    {id:'antiguedad',    label:'Antigüedad'},
    {id:'licencias',     label:'Licencias (detalle)'},
    {id:'conceptos',     label:'Conceptos del Período'},
  ];

  const camposObl=['apellido','nombres','dni','cuil','fechaNac','domicilio','telefono','email','tituloHab','cbu'];
  const docsObl=['docTitulo','docDNI','docFoto','docAntecedentes'];
  const docOk=docsObl.filter(k=>prec[k]).length;
  const completos=camposObl.filter(c=>prec[c]&&String(prec[c]).trim()).length + docOk;
  const pct=Math.round(completos/(camposObl.length+docsObl.length)*100);
  const pctColor=pct<60?'#991b1b':pct<85?'#854d0e':'#166534';

  const tabsHTML=`<div style="background:#1a3a5c;border-radius:8px 8px 0 0;padding:6px 8px 0;display:flex;gap:3px;flex-wrap:wrap">${TABS_PREC.filter(t=>t.id!=='liquidaciones'||origen!=='admin'||puedeLiquidar()).map(t=>`
    <button onclick="abrirLegajoPropioPrec(${precId},'${t.id}','${origen}')" style="background:${tab===t.id?'#fff':'transparent'};color:${tab===t.id?'#1a3a5c':'#cbd5e1'};border:none;border-radius:6px 6px 0 0;padding:8px 14px;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap">
      ${t.label}
    </button>`).join('')}</div>`;

  let bodyHTML='';

  try{

  if(tab==='servicios'){
    const desigActivas = prec.nroPlaza ? [{
      id: prec.id, cargo:'Preceptor/a', caracter:'Titular', nroPlaza: prec.nroPlaza,
      horas: 0, materia:'Preceptoría', curso: (prec.cursos||[]).join(', '),
      turno: prec.turno||'', desde: prec.fechaIngreso||'', hasta:'',
    }] : [];
    // El modelo de datos de preceptores no guarda un historial de designaciones
    // como el de docentes (solo la plaza actual), así que "Servicios históricos"
    // se muestra siempre vacío para este perfil.
    bodyHTML = renderServiciosSageLegajo(precId, prec, desigActivas, [], [], origen==='admin'?'prec-admin':'prec-propio');
  }
  else if(tab==='personal'){
    bodyHTML=`
      <div class="alert-info" style="margin-bottom:14px;font-size:12px">
        ✏️ Podés actualizar tus datos personales. Los cambios quedan registrados en tu legajo institucional.
      </div>
      <div class="form-grid-2">
        ${fg('Apellido/s','fp-apellido',prec.apellido||'')}
        ${fg('Nombre/s','fp-nombres',prec.nombres||'')}
      </div>
      <div class="form-grid-3">
        ${fg('DNI','fp-dni',prec.dni)}
        ${fg('CUIL','fp-cuil',prec.cuil||'')}
        ${fg('Fecha de nacimiento','fp-fechaNac',prec.fechaNac||'','date')}
      </div>
      <div class="form-grid-2">
        ${fg('Lugar de nacimiento','fp-lugarNac',prec.lugarNac||'')}
        ${fg('Nacionalidad','fp-nacionalidad',prec.nacionalidad||'')}
      </div>
      ${estadoCivilSelect('fp-estadoCivil',prec.estadoCivil||'')}
      ${formGroup('Sexo',`<select id="fp-sexo" class="form-input"><option value=""${!prec.sexo?' selected':''}>— Seleccionar —</option><option value="M"${prec.sexo==='M'?' selected':''}>Masculino</option><option value="F"${prec.sexo==='F'?' selected':''}>Femenino</option></select>`)}
      ${fg('Domicilio actual','fp-domicilio',prec.domicilio||'')}
      <div class="form-grid-2">
        ${fg('Teléfono / Celular','fp-telefono',prec.telefono||'')}
        ${fg('Email institucional','fp-email',prec.email,'email')}
      </div>
      <div style="font-size:11px;color:#94a3b8;margin-top:4px;margin-bottom:20px">📌 Turno, cursos a cargo y plaza son datos administrativos: para modificarlos consultá con Dirección/Secretaría.</div>

      <div style="font-weight:800;color:#1a3a5c;font-size:13px;margin:20px 0 10px">🏦 Datos Bancarios</div>
      <div style="background:#fff7ed;border-radius:8px;padding:10px 14px;margin-bottom:14px;font-size:12px;color:#92400e">
        🔒 Información estrictamente confidencial. Solo vos y la administración pueden verla.
      </div>
      ${fg('Banco','fp-banco',prec.banco||'')}
      ${fg('CBU (22 dígitos)','fp-cbu',prec.cbu||'')}
      <div style="font-size:11px;color:#94a3b8;margin-top:-10px;margin-bottom:14px">Ingresá tu CBU completo para la liquidación de haberes.</div>
      ${fg('CUIL','fp-cuil2',prec.cuil||'')}

      <div style="font-weight:800;color:#1a3a5c;font-size:13px;margin:20px 0 10px">📝 Observaciones</div>
      ${fgArea('Observaciones / Comentarios personales','fp-obs',prec.obs||'','120px')}
      <div style="font-size:11px;color:#94a3b8;margin-top:-10px;margin-bottom:16px">
        Podés agregar notas personales o aclaraciones sobre tu situación.
      </div>`;
  }
  else if(tab==='liquidaciones'){
    { const _sujPrec = prec.docenteId && DB.docentes.some(d=>d.id===prec.docenteId) ? {t:'docente',id:prec.docenteId} : {t:'preceptor',id:prec.id};
      bodyHTML = renderLiquidacionesLegajoHTML(_sujPrec.t, _sujPrec.id, (origen==='admin' ? (puedeLiquidar()?'admin':'oculto') : 'ver'), origen==='admin'?'prec-admin':'prec-propio', precId); }
  }
  else if(tab==='antecedentes'){
    bodyHTML=`
      <div>
        ${bannerTitulosValidadosHTML(prec,'preceptorId')}
        <div id="antecedentes-estructurado-box">
          ${renderAntecedentesEstructuradosHTML(precId, 'preceptorId', false)}
        </div>
      </div>

      <div style="margin-top:26px;padding-top:22px;border-top:1px solid #e2e8f0">
        ${renderAntecedentesSageHTML({...prec, cursos: prec.capacitaciones},'preceptorId')}
      </div>

      ${renderDocumentacionAdminHTML(prec,'preceptor')?`<div style="margin-top:26px;padding-top:22px;border-top:1px solid #e2e8f0">${renderDocumentacionAdminHTML(prec,'preceptor')}</div>`:''}`;
  }
  else if(tab==='salud'){
    bodyHTML=`
      <div style="background:#fff7ed;border-radius:8px;padding:10px 14px;margin-bottom:14px;font-size:12px;color:#92400e">
        ⚠️ Información confidencial. Solo accesible por vos y la administración.
      </div>
      <div class="form-grid-3">
        ${fgSel('Grupo sanguíneo','fp-grupoSang',['','A+','A-','B+','B-','AB+','AB-','O+','O-'],prec.grupoSang||'')}
        ${fg('Obra social / Prepaga','fp-obraSocial',prec.obraSocial||'')}
        ${fg('Médico de cabecera','fp-medico',prec.medico||'')}
      </div>
      <div class="form-grid-2">
        ${fg('Alergias conocidas','fp-alergias',prec.alergias||'')}
        ${fg('Medicamentos habituales','fp-medicamentos',prec.medicamentos||'')}
      </div>
      ${fgArea('Discapacidad / condición especial certificada','fp-discapacidad',prec.discapacidad||'')}`;
  }
  else if(tab==='tramites'){
    bodyHTML = renderTramitesSageHTML(precId, 'preceptorId', origen==='admin'?'prec-admin':'prec-propio');
  }
  else if(tab==='evaluacion'){
    bodyHTML=`<div style="padding:28px;text-align:center;color:#94a3b8;font-size:13px">Sin evaluaciones cargadas.</div>`;
  }
  else if(tab==='antiguedad'){
    bodyHTML=renderTabAntiguedad(prec, false);
  }
  else if(tab==='licencias'){
    bodyHTML = renderLicenciasDetalleSageHTML(precId, 'preceptorId', 'Solo lectura. Las licencias las gestiona la dirección del establecimiento.');
  }
  else if(tab==='conceptos'){
    // El/la preceptor/a ve sus conceptos en solo lectura
    const conceptos=DB.conceptosPeriodo
      .filter(c=>c.preceptorId===precId)
      .sort((a,b)=>b.ciclo.localeCompare(a.ciclo)||b.fecha.localeCompare(a.fecha));
    const TIPO_COLOR={'Concepto Anual':'#1a3a5c','Observación':'#854d0e','Distinción':'#166534','Sanción':'#991b1b','Nota administrativa':'#475569'};
    const CALIF_COLOR={'Muy Bueno':'#166534','Bueno':'#1a3a5c','Regular':'#854d0e','Insatisfactorio':'#991b1b'};

    bodyHTML=`
      <div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;padding:12px 14px;margin-bottom:16px;font-size:12px;color:#0369a1">
        📖 Los conceptos del período son cargados por la administración. Esta sección es solo de consulta.
      </div>
      ${conceptos.length?conceptos.map(c=>`
        <div style="background:#fff;border:1.5px solid ${c.firmado?'#bbf7d0':'#fde68a'};border-left:4px solid ${TIPO_COLOR[c.tipo]||'#475569'};border-radius:10px;padding:14px 16px;margin-bottom:10px">
          <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:8px">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <span style="font-weight:800;color:#334155">${c.tipo}</span>
              ${c.calificacion?`<span style="background:${CALIF_COLOR[c.calificacion]||'#475569'}22;color:${CALIF_COLOR[c.calificacion]||'#475569'};border:1px solid ${CALIF_COLOR[c.calificacion]||'#475569'}44;padding:2px 10px;border-radius:12px;font-size:12px;font-weight:700">${c.calificacion}</span>`:''}
              <span class="badge badge-gray">Ciclo ${c.ciclo}</span>
              ${c.firmado?'<span class="badge badge-green" style="font-size:10px">✓ Firmado</span>':'<span class="badge badge-yellow" style="font-size:10px">Borrador</span>'}
            </div>
            <div style="font-size:11px;color:#94a3b8">${fmtDate(c.fecha)}</div>
          </div>
          <div style="font-size:13px;color:#475569;line-height:1.6;padding:8px 10px;background:#f8fafc;border-radius:6px">${c.texto}</div>
        </div>`).join('')
        :'<div style="color:#94a3b8;font-size:13px;padding:32px;text-align:center;background:#f8fafc;border-radius:8px">Aún no tenés conceptos registrados en tu legajo.</div>'}`;
  }

  } catch(err){
    console.error('Error renderizando Mi Legajo preceptor (tab='+tab+'):', err);
    bodyHTML = `<div class="alert-warning" style="margin:0">⚠️ Ocurrió un error al mostrar esta sección (${tab}). Probá con otra pestaña o recargá la página. <span style="opacity:0.7">(${(err&&err.message)||err})</span></div>`;
  }

  // Encabezado compacto estilo SAGE: "DNI - APELLIDO , NOMBRE" + badge de edición habilitada
  const topInfo=`
    <div style="display:flex;align-items:center;gap:14px;padding:16px 20px;flex-wrap:wrap">
      <div style="width:46px;height:46px;border-radius:12px;background:#0f766e;display:flex;align-items:center;justify-content:center;color:#fff;font-size:18px;font-weight:900;flex-shrink:0">${(prec.apellido||prec.nombre)[0]}</div>
      <div style="flex:1;min-width:200px">
        <div style="font-size:17px;font-weight:900;color:#1a3a5c">${prec.dni||'—'} - ${(prec.apellido||'').toUpperCase()}${prec.nombres?' , '+prec.nombres.toUpperCase():''}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">
          <span class="badge badge-teal">🗂️ Preceptor/a — Turno ${prec.turno}</span>
          ${badge(prec.estado)}
        </div>
      </div>
      <div style="text-align:right;min-width:110px">
        <div class="progress-bar-bg" style="margin-bottom:4px"><div class="progress-bar" style="width:${pct}%;background:${pctColor}"></div></div>
        <div style="font-size:12px;font-weight:700;color:${pctColor}">${pct}% · Docs: ${docOk}/4</div>
      </div>
      <span style="background:#dcfce7;border:1px solid #86efac;border-radius:8px;padding:5px 12px;font-size:11px;color:#166534;font-weight:700;white-space:nowrap">✏️ ${origen==='admin'?'Legajo de Preceptor/a':'Mi Legajo'} — edición habilitada</span>
    </div>`;

  const TABS_EDITABLES_PREC=['personal','salud'];
  const mostrarGuardar = TABS_EDITABLES_PREC.includes(tab);
  const btnGuardar = mostrarGuardar
    ? `<div style="display:flex;justify-content:flex-end;margin-top:20px;padding-top:16px;border-top:1px solid #e2e8f0">
         <button class="btn btn-success" onclick="guardarLegajoPreceptor(${precId},'${tab}','${origen}')">💾 Guardar cambios</button>
       </div>`
    : '';

  const volverBtn = origen==='admin'
    ? `<div style="margin-bottom:16px">
         <button class="btn btn-ghost btn-sm" onclick="navigate('preceptores')">← Volver a Preceptores</button>
       </div>`
    : '';

  const mc = document.querySelector('.main-content');
  if(mc){
    mc.scrollTop = 0;
    mc.innerHTML = `
      <div style="width:100%">
        ${volverBtn}
        <h2 style="font-size:19px;color:#1a3a5c;font-weight:800;margin:0 0 14px">📋 ${origen==='admin'?'Legajo de Preceptor/a':'Mi Legajo'}</h2>
        <div style="background:#fff;border-radius:14px 14px 0 0;overflow:hidden;box-shadow:0 1px 6px rgba(0,0,0,0.07)">
          ${topInfo}
          ${tabsHTML}
        </div>
        <div id="legajo-prec-body" style="background:#fff;border-radius:0 0 12px 12px;padding:${tab==='servicios'?'0':'24px'};box-shadow:0 1px 6px rgba(0,0,0,0.07);border-top:1px solid #e2e8f0">
          ${bodyHTML}
          ${btnGuardar}
        </div>
      </div>`;
  }
}

function guardarLegajoPreceptor(precId, tab, origen='propio'){
  const idx=DB.preceptores.findIndex(p=>p.id===precId);
  if(idx<0) return;
  const g=id=>{ const el=document.getElementById(id); return el?el.value.trim():undefined; };
  const gc=id=>{ const el=document.getElementById(id); return el?el.checked:undefined; };

  if(tab==='personal'){
    const ap=g('fp-apellido'), nom=g('fp-nombres');
    Object.assign(DB.preceptores[idx],{
      apellido:ap, nombres:nom,
      nombre: ap&&nom ? `${ap}, ${nom}` : DB.preceptores[idx].nombre,
      dni:g('fp-dni'), cuil:g('fp-cuil2')||g('fp-cuil'),
      fechaNac:g('fp-fechaNac'), lugarNac:g('fp-lugarNac'),
      nacionalidad:g('fp-nacionalidad'), domicilio:g('fp-domicilio'), estadoCivil:g('fp-estadoCivil'),
      telefono:g('fp-telefono'), email:g('fp-email'), sexo:g('fp-sexo'),
      banco:g('fp-banco'), cbu:g('fp-cbu'), obs:g('fp-obs'),
    });
    try{ sgePropagarDatosPersonales(DB.preceptores[idx]); }catch(e){}
  } else if(tab==='antecedentes'){
    Object.assign(DB.preceptores[idx],{
      tituloHab:g('fp-tituloHab'), institucionTit:g('fp-institucionTit'), añoEgreso:g('fp-añoEgreso'),
      
    });
  } else if(tab==='salud'){
    Object.assign(DB.preceptores[idx],{grupoSang:g('fp-grupoSang'),obraSocial:g('fp-obraSocial'),medico:g('fp-medico'),alergias:g('fp-alergias'),medicamentos:g('fp-medicamentos'),discapacidad:g('fp-discapacidad')});
  } else if(tab==='antiguedad'){
    const gn=id=>{ const el=document.getElementById(id); return parseInt(el?.value)||0; };
    if(!DB.preceptores[idx].antiguedad) DB.preceptores[idx].antiguedad={};
    const ant=DB.preceptores[idx].antiguedad;
    ant.noDocente={
      años:gn('ant-nd-a'), meses:gn('ant-nd-m'), dias:gn('ant-nd-d'),
      obs:g('ant-nd-obs')||''
    };
    ant.certServicio={
      años:gn('ant-cs-a'), meses:gn('ant-cs-m'), dias:gn('ant-cs-d'),
      obs:g('ant-cs-obs')||'',
      desde:g('ant-cs-desde')||'', hasta:g('ant-cs-hasta')||'',
    };
  }

  showToast('✅ Legajo actualizado correctamente','#0f766e');
  abrirLegajoPropioPrec(precId, tab, origen);
}

// Sección "Mis Designaciones" del portal Preceptor/a: muestra su cargo de
// Preceptor/a (vía la plaza asignada) y, si también es Docente (doble cargo),
// sus designaciones docentes activas e históricas.
function renderPrecMisDesig(prec){
  const plaza = prec.nroPlaza ? DB.plazas.find(pl=>pl.nroPlaza===prec.nroPlaza) : null;

  const cargoPrecHTML = plaza ? `
    <div style="background:#fff;border-radius:12px;padding:18px;box-shadow:0 1px 4px rgba(0,0,0,0.06);border-left:4px solid #0f766e;margin-bottom:14px">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;margin-bottom:10px">
        <div>
          <div style="font-size:11px;color:#94a3b8;font-weight:700;text-transform:uppercase">Cargo — Preceptor/a</div>
          <div style="font-size:16px;font-weight:800;color:#0f766e;margin-top:2px">[${plaza.nroPlaza}] ${plaza.materia}</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">${badgePlazaEstado(plaza)}${badgeHabilitada(plaza)}</div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:12px;font-size:13px">
        <div><div style="font-size:11px;color:#94a3b8;font-weight:700">TURNO</div><div style="font-weight:600;color:#334155">${plaza.turno}</div></div>
        <div><div style="font-size:11px;color:#94a3b8;font-weight:700">CURSO(S) A CARGO</div><div style="font-weight:600;color:#334155">${prec.cursos.join(', ')||'—'}</div></div>
        <div><div style="font-size:11px;color:#94a3b8;font-weight:700">DESDE</div><div style="font-weight:600;color:#334155">${fmtDate(plaza.fechaCreacion)}</div></div>
      </div>
    </div>` : `
    <div style="background:#fff7ed;border:1px solid #fdba74;border-radius:12px;padding:16px;margin-bottom:14px;font-size:13px;color:#c2410c">
      ⚠️ Todavía no tenés una plaza de Preceptor/a asignada. Consultá con Dirección/Secretaría.
    </div>`;

  // Doble cargo: si este preceptor también es docente, mostrar sus designaciones docentes
  // — las activas con el mismo formato "estilo SAGE" del legajo (Institución › Cargo ›
  // Situación de Revista › Servicio), y las finalizadas en una tabla simple debajo.
  let desigDocHTML='';
  if(prec.docenteId){
    const doc=DB.docentes.find(d=>d.id===prec.docenteId);
    const desigs=DB.designaciones.filter(d=>d.docenteId===prec.docenteId).sort((a,b)=>b.desde.localeCompare(a.desde));
    const inst = getInstUser()||instActual();
    const activas = desigs.filter(d=>d.estado==='activa'||d.estado==='licencia');
    const historicas = desigs.filter(d=>d.estado!=='activa'&&d.estado!=='licencia');
    const itemsSage = activas.map(d=>{
      const pl=DB.plazas.find(p=>p.nroPlaza===d.nroPlaza);
      return {...d, nivel:(inst&&inst.nivel?inst.nivel:'Secundario'), programa:`${String(inst&&inst.id||1).padStart(2,'0')}-3`, turno: pl?pl.turno:''};
    });
    const tablaActualesHTML = tablaServiciosActualesSage([{titulo:`${(inst&&inst.nombre?inst.nombre:'—')}${inst&&inst.tipo?' ('+inst.tipo+')':''}`, items:itemsSage}]);

    const colsHist=[
      {key:'nroPlaza', label:'N° Plaza', render:r=>`<code style="background:#f1f5f9;padding:2px 7px;border-radius:5px;font-size:12px;font-family:monospace;color:#334155">${r.nroPlaza||'—'}</code>`},
      {key:'caracter',  label:'Carácter', render:r=>badgeCaracter(r.caracter)},
      {key:'cargo',     label:'Cargo'},
      {key:'materia',   label:'Materia'},
      {key:'curso',     label:'Curso'},
      {key:'horas',     label:'Hs/sem'},
      {key:'desde',     label:'Desde', render:r=>fmtDate(r.desde)},
      {key:'hasta',     label:'Hasta', render:r=>r.hasta?fmtDate(r.hasta):'Sin venc.'},
      {key:'estado',    label:'Estado', render:r=>badge(r.estado)},
    ];
    desigDocHTML=`
      <div style="margin:22px 0 10px;font-size:13px;font-weight:700;color:#6d28d9">👩‍🏫 También sos Docente — Designaciones (${doc?.nombre||'—'})</div>
      <div style="margin-bottom:16px">${tablaActualesHTML}</div>
      ${historicas.length?`
        <div style="font-size:12.5px;font-weight:700;color:#475569;margin-bottom:6px">Designaciones finalizadas</div>
        <div class="table-wrap">${tableHTML(colsHist,historicas,'Sin designaciones docentes finalizadas',
          r=>`ondblclick="verDetalleDesig(${r.id})" style="cursor:pointer" title="Doble clic para ver más detalles"`)}</div>`:''}`;
  }

  return `${sectionHeader('Mis Designaciones')}
    ${cargoPrecHTML}
    ${desigDocHTML}`;
}

function renderPrecMisLicencias(prec){
  const lics=DB.licencias.filter(l=>l.preceptorId===prec.id);
  const cols=[
    {key:'nroExp',  label:'N° Expediente', render:r=>r.nroExp?`<span style="font-size:11px;color:#6d28d9;font-weight:600">${r.nroExp}</span>`:'—'},
    {key:'tipo',    label:'Tipo'},
    {key:'desde',   label:'Desde',  render:r=>fmtDate(r.desde)},
    {key:'hasta',   label:'Hasta',  render:r=>fmtDate(r.hasta)},
    {key:'motivo',  label:'Motivo'},
    {key:'estado',  label:'Estado', render:r=>badge(r.estado)},
    {key:'doc',     label:'Documento', render:r=>`
      <button class="btn btn-sm" onclick="generarFormularioLicencia(${r.id})"
        style="background:#fff;border:1.5px solid #1a3a5c;color:#1a3a5c;font-weight:700;display:flex;align-items:center;gap:5px">
        🖨️ Formulario
      </button>`},
  ];
  return `${sectionHeader('Mis Licencias',`<button class="btn btn-success" onclick="openSolLicPrec()">+ Solicitar</button>`)}
    <div class="alert-info" style="margin-bottom:14px;font-size:12px">
      📄 Podés generar e imprimir el formulario oficial de solicitud para presentar en la institución. Hacé doble clic en una fila para ver el detalle completo.
    </div>
    <div class="table-wrap">${tableHTML(cols,lics,'No tenés licencias registradas',
      r=>`ondblclick="verDetalleLic(${r.id})" style="cursor:pointer" title="Doble clic para ver más detalles"`)}</div>`;
}
function openSolLicPrec(){
  showModal('Solicitar Licencia',`
    ${formGroup('Tipo de Licencia (Norma Legal)',`<select id="f-tipo" class="form-input" onchange="actualizarCodigoLicSugerido()">${OPCIONES_TIPO_LICENCIA_HTML}</select>`,true)}
    ${formGroup('Código de Licencia (situación de pago)',`<select id="f-codigoLic" class="form-input">${OPCIONES_CODIGO_LICENCIA_HTML}</select>`)}
    ${formGroup('Desde',inputH('f-desde','date',''),true)}
    ${formGroup('Hasta',inputH('f-hasta','date',''))}
    ${formGroup('Motivo / Observaciones (opcional)',inputH('f-motivo','text',''))}
    ${formGroup('N° Certificado Médico (si corresponde)',inputH('f-certMedico','text',''))}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-success" onclick="saveSolLicPrec()">Enviar Solicitud</button>
    </div>`);
}
function saveSolLicPrec(){
  if(!v('f-tipo')||!v('f-desde')){alert('Complete los campos obligatorios');return;}
  const nuevaLicPrec={id:uid(),preceptorId:currentUser.preceptorId,tipo:v('f-tipo'),desde:v('f-desde'),hasta:v('f-hasta'),motivo:v('f-motivo'),normaLegal:NORMA_LEGAL_POR_TIPO[v('f-tipo')]||'',nroCertificadoMedico:v('f-certMedico'),nroExp:generarNroExpLicencia(v('f-tipo'),v('f-desde'),v('f-codigoLic')),estado:'pendiente'};
  registrarHistorial(nuevaLicPrec,'INGRESO FORMULARIO','Solicitud generada por el/la preceptor/a.');
  DB.licencias.push(nuevaLicPrec);
  closeModal();
  renderPreceptor('mis-licencias');
}

function renderPrecAsistencias(prec){
  const cursoPref=prec.cursos[0]||'';
  return renderAsistenciasPreceptor(cursoPref, new Date().toISOString().split('T')[0], prec);
}

function renderAsistenciasPreceptor(cursoSel, fecha, prec){
  const cursoPref=prec||DB.preceptores.find(p=>p.id===currentUser.preceptorId);
  const cursoOpts=cursoPref.cursos.map(c=>`<option value="${c}"${c===cursoSel?' selected':''}>${c}</option>`).join('');
  const alus=DB.alumnos.filter(a=>a.curso===cursoSel);
  const asistDia=DB.asistencias.filter(a=>a.fecha===fecha&&alus.some(al=>al.id===a.alumnoId));
  const estadoAl=id=>asistDia.find(a=>a.alumnoId===id)?.estado||null;

  let resumen='';
  alus.forEach(a=>{
    const tots=DB.asistencias.filter(as=>as.alumnoId===a.id);
    const p=tots.filter(x=>x.estado==='presente').length;
    const au=tots.filter(x=>x.estado==='ausente').length;
    const t=tots.filter(x=>x.estado==='tardanza').length;
    const tot=p+au+t;
    const pct=tot?Math.round((p+t)/tot*100):100;
    resumen+=`<tr><td>${a.nombre}</td>
      <td style="color:#166534;font-weight:700;text-align:center">${p}</td>
      <td style="color:#991b1b;font-weight:700;text-align:center">${au}</td>
      <td style="color:#854d0e;font-weight:700;text-align:center">${t}</td>
      <td style="color:${pct<75?'#991b1b':'#166534'};font-weight:700;text-align:center">${pct}%</td>
      <td style="text-align:center">${badge(estadoAl(a.id)||'')}</td></tr>`;
  });

  if(asistEditing){
    let rows='';
    alus.forEach(a=>{
      const cur=asistTemp[a.id]||'presente';
      rows+=`<div class="asist-row">
        <span style="font-size:14px;font-weight:600;color:#334155">${a.nombre}</span>
        <div class="asist-estados">
          ${['presente','ausente','tardanza'].map(e=>{
            const sel=asistTemp[a.id]===e;
            const clr=e==='presente'?'#dcfce7':e==='ausente'?'#fee2e2':'#fef9c3';
            const tc=e==='presente'?'#166534':e==='ausente'?'#991b1b':'#854d0e';
            const bc=e==='presente'?'#86efac':e==='ausente'?'#fca5a5':'#fde047';
            return `<button class="asist-estado-btn" onclick="setPrecAsistTemp(${a.id},'${e}','${cursoSel}','${fecha}')"
              style="background:${sel?clr:'#fff'};color:${tc};border-color:${bc}">${e}</button>`;
          }).join('')}
        </div>
      </div>`;
    });
    return `${sectionHeader('Tomar Asistencia')}
      <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;margin-bottom:18px">
        <div><label class="form-label">Curso</label><select class="form-input" style="width:auto" onchange="initPrecAsistEdit(this.value,'${fecha}')">${cursoOpts}</select></div>
        <div><label class="form-label">Fecha</label><input type="date" class="form-input" style="width:auto" value="${fecha}" onchange="initPrecAsistEdit('${cursoSel}',this.value)"></div>
        <button class="btn btn-teal" onclick="savePrecAsistencias('${cursoSel}','${fecha}')">💾 Guardar</button>
        <button class="btn btn-ghost" onclick="cancelPrecAsist('${cursoSel}','${fecha}')">Cancelar</button>
      </div>
      <div style="background:#fff;border-radius:12px;padding:20px;box-shadow:0 1px 4px rgba(0,0,0,0.06)">
        <h4 style="margin:0 0 14px;color:#0f766e">Asistencia — ${cursoSel} — ${fecha}</h4>
        ${rows||'<div class="empty-msg">No hay alumnos</div>'}
      </div>`;
  }

  return `${sectionHeader('Tomar Asistencia')}
    <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;margin-bottom:18px">
      <div><label class="form-label">Curso</label><select class="form-input" style="width:auto" onchange="reRenderPrecAsist(this.value,'${fecha}')">${cursoOpts}</select></div>
      <div><label class="form-label">Fecha</label><input type="date" class="form-input" style="width:auto" value="${fecha}" onchange="reRenderPrecAsist('${cursoSel}',this.value)"></div>
      <button class="btn btn-teal" onclick="initPrecAsistEdit('${cursoSel}','${fecha}')">📝 Tomar / Editar</button>
    </div>
    <h4 style="margin:0 0 12px;color:#0f766e;font-size:15px">Registro del día — ${fmtDate(fecha)}</h4>
    <div class="table-wrap" style="margin-bottom:20px">
      <table><thead><tr><th>Alumno</th><th>Presentes</th><th>Ausentes</th><th>Tardanzas</th><th>% Asist.</th><th>Hoy</th></tr></thead>
      <tbody>${resumen||'<tr><td colspan="6" class="empty-msg">Sin alumnos</td></tr>'}</tbody></table>
    </div>`;
}
function reRenderPrecAsist(c,f){ document.querySelector('.main-content').innerHTML=renderAsistenciasPreceptor(c,f); }
function initPrecAsistEdit(c,f){
  asistEditing=true; asistTemp={};
  const prec=DB.preceptores.find(p=>p.id===currentUser.preceptorId);
  const alus=DB.alumnos.filter(a=>a.curso===c);
  const asistDia=DB.asistencias.filter(a=>a.fecha===f&&alus.some(al=>al.id===a.alumnoId));
  alus.forEach(a=>{ asistTemp[a.id]=asistDia.find(x=>x.alumnoId===a.id)?.estado||'presente'; });
  document.querySelector('.main-content').innerHTML=renderAsistenciasPreceptor(c,f,prec);
}
function setPrecAsistTemp(id,est,c,f){
  asistTemp[id]=est;
  const prec=DB.preceptores.find(p=>p.id===currentUser.preceptorId);
  document.querySelector('.main-content').innerHTML=renderAsistenciasPreceptor(c,f,prec);
}
function savePrecAsistencias(c,f){
  const alus=DB.alumnos.filter(a=>a.curso===c);
  DB.asistencias=DB.asistencias.filter(a=>!(a.fecha===f&&alus.some(al=>al.id===a.alumnoId)));
  alus.forEach(a=>{ if(asistTemp[a.id]) DB.asistencias.push({id:uid(),alumnoId:a.id,fecha:f,estado:asistTemp[a.id]}); });
  asistEditing=false; asistTemp={};
  const prec=DB.preceptores.find(p=>p.id===currentUser.preceptorId);
  document.querySelector('.main-content').innerHTML=renderAsistenciasPreceptor(c,f,prec);
}
function cancelPrecAsist(c,f){ asistEditing=false; asistTemp={}; reRenderPrecAsist(c,f); }

function renderPrecAlertas(prec){
  const alus=DB.alumnos.filter(a=>prec.cursos.includes(a.curso));
  const alertas=alus.map(al=>{
    const tots=DB.asistencias.filter(a=>a.alumnoId===al.id);
    const aus=tots.filter(a=>a.estado==='ausente').length;
    const pct=tots.length?Math.round(aus/tots.length*100):0;
    return {...al, ausentes:aus, total:tots.length, pct};
  }).filter(a=>a.pct>=15).sort((a,b)=>b.pct-a.pct);

  const criticas=alertas.filter(a=>a.pct>=25);
  const advertencias=alertas.filter(a=>a.pct<25);

  let criHTML=criticas.map(a=>`
    <div class="alerta-card">
      <div>
        <div style="font-weight:800;color:#334155;font-size:14px">${a.nombre}</div>
        <div style="font-size:12px;color:#64748b;margin-top:2px">Curso: ${a.curso} · ${a.ausentes} ausencias / ${a.total} días</div>
      </div>
      <div style="text-align:right">
        <div style="font-size:24px;font-weight:900;color:#991b1b">${a.pct}%</div>
        <div style="font-size:10px;color:#991b1b;font-weight:600">EN RIESGO</div>
      </div>
    </div>`).join('');
  let advHTML=advertencias.map(a=>`
    <div class="alerta-card" style="border-left-color:#854d0e">
      <div>
        <div style="font-weight:800;color:#334155;font-size:14px">${a.nombre}</div>
        <div style="font-size:12px;color:#64748b;margin-top:2px">Curso: ${a.curso} · ${a.ausentes} ausencias / ${a.total} días</div>
      </div>
      <div style="text-align:right">
        <div style="font-size:24px;font-weight:900;color:#854d0e">${a.pct}%</div>
        <div style="font-size:10px;color:#854d0e;font-weight:600">ADVERTENCIA</div>
      </div>
    </div>`).join('');

  return `${sectionHeader('Alertas de Inasistencias')}
    <div class="cards-grid" style="margin-bottom:20px">
      ${cardHTML('En riesgo',criticas.length,'🚨','#991b1b','≥25% faltas')}
      ${cardHTML('Advertencia',advertencias.length,'⚠️','#854d0e','15-24% faltas')}
      ${cardHTML('Sin alertas',alus.length-alertas.length,'✅','#166534','<15% faltas')}
    </div>
    ${criticas.length?`<h4 style="margin:0 0 10px;font-size:14px;color:#991b1b;font-weight:800">🚨 En riesgo de perder regularidad (≥25%)</h4>${criHTML}`:''}
    ${advertencias.length?`<h4 style="margin:${criticas.length?'16px':0} 0 10px;font-size:14px;color:#854d0e;font-weight:800">⚠️ Advertencia (15-24%)</h4>${advHTML}`:''}
    ${!alertas.length?'<div style="background:#f0fdf4;border-radius:12px;padding:32px;text-align:center;color:#166534;font-weight:600;font-size:15px">✅ Ningún alumno supera el 15% de inasistencias</div>':''}`;
}

function renderPrecJustificaciones(prec){
  const alus=DB.alumnos.filter(a=>prec.cursos.includes(a.curso));
  const justifs=DB.justificaciones.filter(j=>alus.some(al=>al.id===j.alumnoId));

  const cols=[
    {key:'alumno', label:'Alumno',   render:r=>DB.alumnos.find(a=>a.id===r.alumnoId)?.nombre||'—'},
    {key:'fecha',  label:'Fecha',    render:r=>fmtDate(r.fecha)},
    {key:'tipo',   label:'Tipo'},
    {key:'motivo', label:'Motivo'},
    {key:'estado', label:'Estado',   render:r=>badge(r.estado)},
    {key:'obs',    label:'Obs.',     render:r=>r.obs||'—'},
    {key:'acc',    label:'Acciones', render:r=>r.estado==='pendiente'?`
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="btn btn-success btn-sm" onclick="cambiarJustif(${r.id},'aprobada')">✓ Aprobar</button>
        <button class="btn btn-danger btn-sm"  onclick="cambiarJustif(${r.id},'rechazada')">✗ Rechazar</button>
      </div>`:''},
  ];
  return `${sectionHeader('Justificaciones',`<button class="btn btn-teal" onclick="openNuevaJustif('${JSON.stringify(alus.map(a=>a.id)).replace(/"/g,"'")}')">+ Registrar</button>`)}
    <div class="table-wrap">${tableHTML(cols,justifs,'Sin justificaciones registradas')}</div>`;
}
function cambiarJustif(id,est){
  DB.justificaciones.find(j=>j.id===id).estado=est;
  const prec=DB.preceptores.find(p=>p.id===currentUser.preceptorId);
  document.querySelector('.main-content').innerHTML=renderPrecJustificaciones(prec);
}
function openNuevaJustif(){
  const prec=DB.preceptores.find(p=>p.id===currentUser.preceptorId);
  const alus=DB.alumnos.filter(a=>prec.cursos.includes(a.curso));
  const aluOpts=alus.map(a=>`<option value="${a.id}">${a.nombre} (${a.curso})</option>`).join('');
  showModal('Nueva Justificación',`
    ${formGroup('Alumno',selectH('f-alu',aluOpts),true)}
    ${formGroup('Fecha de la ausencia',inputH('f-fecha','date',''),true)}
    ${formGroup('Tipo',selectH('f-tipo',['Médica','Particular','Familiar','Deportiva','Institucional'].map(v=>`<option value="${v}">${v}</option>`).join('')),true)}
    ${formGroup('Motivo / Detalle',`<textarea id="f-motivo" class="form-input"></textarea>`)}
    ${formGroup('Observación interna',inputH('f-obs','text',''))}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-teal" onclick="saveJustif()">Registrar</button>
    </div>`);
}
function saveJustif(){
  if(!v('f-alu')||!v('f-fecha')||!v('f-tipo')){alert('Complete los campos obligatorios');return;}
  DB.justificaciones.push({id:uid(),alumnoId:parseInt(v('f-alu')),fecha:v('f-fecha'),tipo:v('f-tipo'),motivo:v('f-motivo'),obs:v('f-obs'),estado:'pendiente'});
  closeModal();
  const prec=DB.preceptores.find(p=>p.id===currentUser.preceptorId);
  document.querySelector('.main-content').innerHTML=renderPrecJustificaciones(prec);
}

function renderPrecComunicados(prec){
  const propios=DB.comunicados.filter(c=>c.preceptorId===prec.id);
  const cols=[
    {key:'curso',  label:'Curso'},
    {key:'asunto', label:'Asunto'},
    {key:'fecha',  label:'Fecha',  render:r=>fmtDate(r.fecha)},
    {key:'estado', label:'Estado', render:r=>`<span class="badge badge-green">${r.estado}</span>`},
    {key:'texto',  label:'Mensaje',render:r=>`<span style="font-size:12px;color:#64748b;max-width:200px;display:inline-block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${r.texto}</span>`},
  ];
  return `${sectionHeader('Comunicados a Padres',`<button class="btn btn-teal" onclick="openNuevoComunicado()">+ Nuevo Comunicado</button>`)}
    <div class="table-wrap">${tableHTML(cols,propios,'Sin comunicados')}</div>`;
}
function openNuevoComunicado(){
  const prec=DB.preceptores.find(p=>p.id===currentUser.preceptorId);
  const cursoOpts=prec.cursos.map(c=>`<option value="${c}">${c}</option>`).join('');
  showModal('Nuevo Comunicado',`
    ${formGroup('Curso destinatario',selectH('f-curso',cursoOpts),true)}
    ${formGroup('Asunto',inputH('f-asunto','text',''),true)}
    ${formGroup('Mensaje',`<textarea id="f-texto" class="form-input" style="min-height:100px"></textarea>`,true)}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-teal" onclick="saveComunicado()">Enviar</button>
    </div>`);
}
function saveComunicado(){
  if(!v('f-curso')||!v('f-asunto')||!v('f-texto')){alert('Complete todos los campos');return;}
  DB.comunicados.push({id:uid(),preceptorId:currentUser.preceptorId,curso:v('f-curso'),asunto:v('f-asunto'),texto:v('f-texto'),fecha:new Date().toISOString().split('T')[0],estado:'enviado'});
  closeModal();
  const prec=DB.preceptores.find(p=>p.id===currentUser.preceptorId);
  document.querySelector('.main-content').innerHTML=renderPrecComunicados(prec);
}

