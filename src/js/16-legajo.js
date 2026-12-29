// ══════════════════════════════════════════════════════════════
// LEGAJO DOCENTE
// ══════════════════════════════════════════════════════════════
const LEGAJO_DOC_TABS=[
  {id:'personal',  icon:'👤', label:'Datos Personales'},
  {id:'laboral',   icon:'💼', label:'Datos Laborales'},
  {id:'formacion', icon:'🎓', label:'Formación / Títulos'},
  {id:'bancarios', icon:'🏦', label:'Datos Bancarios'},
  {id:'salud',     icon:'🏥', label:'Salud'},
  {id:'docs',      icon:'📎', label:'Documentación'},
  {id:'obs',       icon:'📝', label:'Observaciones'},
  {id:'conceptos', icon:'🎯', label:'Conceptos del Período'},
];

// ─── Helper: campo solo lectura ───
function fgRO(label, val){
  return `<div class="form-group"><label class="form-label" style="color:#64748b">${label}</label>
    <div style="padding:9px 12px;background:#f8fafc;border:1.5px solid #e2e8f0;border-radius:8px;font-size:14px;color:#334155;font-weight:600;min-height:38px">${val||'<span style="color:#94a3b8;font-weight:400">—</span>'}</div>
  </div>`;
}
function fgROArea(label, val){
  return `<div class="form-group"><label class="form-label" style="color:#64748b">${label}</label>
    <div style="padding:9px 12px;background:#f8fafc;border:1.5px solid #e2e8f0;border-radius:8px;font-size:13px;color:#334155;line-height:1.6;min-height:60px;white-space:pre-wrap">${val||'<span style="color:#94a3b8;font-weight:400">—</span>'}</div>
  </div>`;
}

function abrirLegajoDocente(docId, tab='conceptos'){
  const doc=DB.docentes.find(d=>d.id===docId);
  if(!doc) return;

  const esAdmin  = currentUser.rol==='admin' || currentUser.rol==='director' || currentUser.rol==='secretario';
  const esPropio = ['docente','director','secretario'].includes(currentUser.rol) && currentUser.docenteId===docId;

  if(esAdmin){
    legajoAdminOrigen = currentSection||'docentes';
    abrirLegajoAdmin(docId, tab==='personal'?'situacion':tab);
  } else if(esPropio){
    abrirLegajoPropio(docId, tab==='conceptos'?'conceptos':tab);
  }
}

// ══════════════════════════════════════════════════════════════
// VISTA ADMIN: solo ve datos laborales/institucionales (solo lectura)
//              y puede cargar conceptos del período
// ══════════════════════════════════════════════════════════════
let legajoServSubtab = 'actuales';
let legajoAdminOrigen = 'docentes';
// Callback para volver desde "Historial de Plaza" al lugar exacto desde donde
// se abrió (ej: Servicios Actuales del legajo), seteado por el "+" al abrirlo.
let _histPlazaReturnFn = null;
function _volverDeHistorialPlaza(){
  if(typeof _histPlazaReturnFn === 'function'){
    const fn=_histPlazaReturnFn;
    _histPlazaReturnFn=null;
    fn();
  } else {
    navigate(currentSection||'designaciones');
  }
}
// Ruteo genérico de las sub-pestañas de Servicios (Servicios Actuales /
// Servicios históricos / Antiguedades / DDJJ / Sit. Revista): según el
// "origen" desde el que se abrió el legajo, vuelve a abrir la pantalla
// correcta (admin viendo a un/a docente, o el propio docente/preceptor
// viendo su "Mi Legajo") en la misma sub-pestaña elegida.
function cambiarSubtabServiciosLegajo(personaId, subtabId, origen='admin'){
  legajoServSubtab = subtabId;
  if(origen==='propio') abrirLegajoPropio(personaId, 'servicios');
  else if(origen==='prec-propio') abrirLegajoPropioPrec(personaId, 'servicios', 'propio');
  else if(origen==='prec-admin') abrirLegajoPropioPrec(personaId, 'servicios', 'admin');
  else abrirLegajoAdmin(personaId, 'situacion');
}
// Bloque compartido "Servicios" al estilo SAGE (sub-pestañas Servicios
// Actuales / Servicios históricos / Antiguedades / DDJJ / Sit. Revista),
// reutilizado tanto por el legajo que ve la administración como por "Mi
// Legajo" del propio docente/preceptor. Los datos ya vienen resueltos por
// quien llama (designaciones activas/históricas, otras instituciones
// finalizadas) para no acoplar esta función a un modelo de datos puntual.
// Servicios finalizados: designaciones que ya terminaron (finalizada, baja,
// cesada…). No cuentan las vigentes ni las pendientes, anuladas o rechazadas.
const SGE_DESIG_NO_HISTORICAS=['activa','licencia','pendiente','anulada','rechazada'];
// También las que siguen «activas» pero cuya fecha de baja ya pasó.
function sgeEsServicioFinalizado(d){
  if(!d||['pendiente','anulada','rechazada'].includes(d.estado)) return false;
  return !sgeDesigVigente(d);
}
function sgeServiciosFinalizadosLegajo(personaId, persona, origen, fallback){
  let vinc=[{institucionId:currentInstitucionId, docenteId:personaId}];
  try{
    if(origen==='propio') vinc=sgeVinculosLegajo(personaId,'docenteId','propio');
    else if(typeof agenteVinculosTodasInst==='function'){
      const v=agenteVinculosTodasInst({institucionId:currentInstitucionId, docenteId:personaId, instituciones:[{institucionId:currentInstitucionId, docenteId:personaId}]}, persona);
      if(v&&v.length) vinc=v;
      if(!vinc.some(x=>x.institucionId===currentInstitucionId&&x.docenteId===personaId)) vinc.unshift({institucionId:currentInstitucionId, docenteId:personaId});
    }
  }catch(e){ console.warn('Servicios históricos de otras instituciones:', e); }
  const bloques=[];
  vinc.forEach(v=>{
    const data=INST_DATA[v.institucionId]||(v.institucionId===currentInstitucionId?DB:null); if(!data) return;
    const items=(data.designaciones||[]).filter(d=>d.docenteId===v.docenteId&&sgeEsServicioFinalizado(d))
      .sort((a,b)=>(b.hasta||b.desde||'').localeCompare(a.hasta||a.desde||''));
    if(!items.length) return;
    const inst=(INSTITUCIONES||[]).find(i=>String(i.id)===String(v.institucionId))||{};
    const prev=bloques.find(b=>b.instId===v.institucionId);
    if(prev) prev.items.push(...items.filter(x=>!prev.items.includes(x)));
    else bloques.push({instId:v.institucionId, inst, data, items});
  });
  return bloques;
}
// Servicios Históricos en formato compacto (como SAGE), igual para el legajo
// (Administración / propio) y para Mis Designaciones, en todas las instituciones.
function tablaServiciosHistoricosSage(personaId, persona, origen, desigHist, otrasFinal, volverExpr){
    // Períodos consecutivos de la misma plaza (mismo cargo, situación y horas)
    // se muestran como un solo servicio continuo, sin repetir la plaza.
    const unirContinuos=items=>{
      const sig=f=>{ const x=new Date(String(f).slice(0,10)+'T00:00:00'); x.setDate(x.getDate()+1); return x.toISOString().slice(0,10); };
      const orden=items.slice().sort((a,b)=>String(a.desde||'').localeCompare(String(b.desde||''))), res=[];
      orden.forEach(d=>{
        const u=res.find(r=>r.nroPlaza===d.nroPlaza&&r.cargo===d.cargo&&r.caracter===d.caracter&&Number(r.horas||0)===Number(d.horas||0)&&r.hasta&&d.desde&&d.desde<=sig(r.hasta));
        if(u){ if(!d.hasta||(u.hasta&&d.hasta>u.hasta)) u.hasta=d.hasta; u._periodos=(u._periodos||1)+1; }
        else res.push({...d});
      });
      return res.sort((a,b)=>String(b.desde||'').localeCompare(String(a.desde||'')));
    };
    const bloquesH=sgeServiciosFinalizadosLegajo(personaId, persona, origen, desigHist||[]).map(blq=>({
      titulo:`${blq.inst&&blq.inst.nombre?blq.inst.nombre:'—'}${blq.inst&&blq.inst.tipo?' ('+blq.inst.tipo+')':''}`,
      items:unirContinuos(blq.items).map(d=>{ const pl=(blq.data.plazas||[]).find(p=>p.nroPlaza===d.nroPlaza);
        return {...d,_institucionId:blq.instId,nivel:(blq.inst&&blq.inst.nivel?blq.inst.nivel:'Secundario'),programa:`${String(blq.instId||1).padStart(2,'0')}-3`,turno:pl?pl.turno:(d.turno||'')}; })
    }));
    (otrasFinal||[]).forEach(oi=>bloquesH.push({titulo:oi.nombre||'—',items:[{id:0,nroPlaza:'—',cargo:oi.cargo,horas:oi.horas,materia:oi.materia,desde:oi.desde,hasta:oi.hasta,caracter:oi.caracter||'',nivel:'',programa:'',turno:''}]}));
    const totalFilas=bloquesH.reduce((a,b)=>a+b.items.length,0);
    // Formato compacto, como SAGE: una fila por servicio bajo el nombre de la
    // institución (sin subgrupos ni totales).
    const thH=['','Encabezado','Hs','Asignatura','S.R.','PP','Nivel','Programa','Div','Turno','F Desig','F Baja'];
    const td='padding:3px 6px;border-bottom:1px solid #eef2f7;font-size:11.5px;white-space:nowrap';
    let filasH='';
    bloquesH.forEach(b=>{
      filasH+=`<tr><td colspan="12" style="padding:5px 8px;font-weight:800;color:#1e293b;font-size:12px;background:#eef2f7;border-top:1px solid #cbd5e1">${String(b.titulo||'—').toUpperCase()}</td></tr>`;
      b.items.forEach(d=>{
        const codS=`5${String(d.id).padStart(6,'0')}`;
        filasH+=`<tr>
          <td style="${td};text-align:center;cursor:pointer;color:#0e7490;font-weight:800" onclick="_histPlazaReturnFn=()=>{${volverExpr||"navigate(currentSection||'designaciones')"}};verHistorialPlaza('${d.nroPlaza}'${d._institucionId!=null?`,${JSON.stringify(d._institucionId)}`:''})" title="Historial de la plaza">+</td>
          <td style="${td};color:#1e40af;font-weight:700;line-height:1.3">P: ${d.nroPlaza||'—'}<br>S: ${codS}</td>
          <td style="${td};text-align:center;font-weight:700">${d.horas||0}</td>
          <td style="${td};max-width:300px;overflow:hidden;text-overflow:ellipsis" title="${String(d.materia||'').replace(/"/g,'&quot;')}">${String(d.materia||'S/D').toUpperCase()}</td>
          <td style="${td}">${abrevSR(d.caracter)}</td>
          <td style="${td}">ED</td>
          <td style="${td}">${String(d.nivel||'Secundario').toUpperCase()}</td>
          <td style="${td}">${d.programa||'—'}</td>
          <td style="${td};max-width:110px;overflow:hidden;text-overflow:ellipsis" title="${String(d.curso||'').replace(/"/g,'&quot;')}">${d.curso||'—'}</td>
          <td style="${td};text-align:center">${abrevTurno(d.turno||'')}</td>
          <td style="${td}">${fmtDate(d.desde)}</td>
          <td style="${td}">${d.hasta?fmtDate(d.hasta):'—'}</td></tr>`;
      });
    });
    return `<div style="font-weight:800;color:#fff;background:#1a3a5c;padding:8px 14px;font-size:13px">Servicios Históricos</div>
      <div style="overflow-x:auto"><table class="no-pag" style="width:100%;border-collapse:collapse">
        <thead><tr>${thH.map(c=>`<th style="padding:6px 6px;background:#e2e8f0;color:#334155;font-weight:800;font-size:11px;text-align:left;white-space:nowrap;border-bottom:2px solid #cbd5e1">${c}</th>`).join('')}</tr></thead>
        <tbody>${totalFilas?filasH:`<tr><td colspan="12" style="padding:14px;text-align:center;color:#94a3b8">Sin servicios históricos registrados</td></tr>`}</tbody>
      </table></div>`;
}
function renderServiciosSageLegajo(personaId, persona, desigActivas, desigHistArr, otrasFinalArr, origen='admin', bloquesActuales=null){
  if(typeof legajoServSubtab==='undefined' || !legajoServSubtab) legajoServSubtab='actuales';
  const inst = getInstUser()||instActual();

  const SUBTABS=[
    {id:'actuales',label:'Servicios Actuales'},
    {id:'historicos',label:'Servicios históricos'},
    {id:'antiguedades',label:'Antiguedades'},
    {id:'ddjj',label:'DDJJ'},
    {id:'sit-revista',label:'Sit. Revista'},
  ];
  const subtabsHTML = `<div style="background:#0e7490;padding:5px 8px;display:flex;gap:3px;flex-wrap:wrap">${SUBTABS.map(s=>`
    <button onclick="cambiarSubtabServiciosLegajo(${personaId},'${s.id}','${origen}')" style="background:${legajoServSubtab===s.id?'#fff':'transparent'};color:${legajoServSubtab===s.id?'#0e7490':'#bae6fd'};border:none;border-radius:5px;padding:5px 10px;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap">${s.label}</button>`).join('')}</div>`;

  // Al volver desde "Historial de Plaza" (botón "+"), reabrir esta misma
  // pestaña de Servicios (Actuales o Históricos, según cuál estaba activa).
  const volverExprMap = {
    admin: `abrirLegajoAdmin(${personaId},'situacion')`,
    propio: `abrirLegajoPropio(${personaId},'servicios')`,
    'prec-propio': `abrirLegajoPropioPrec(${personaId},'servicios','propio')`,
    'prec-admin': `abrirLegajoPropioPrec(${personaId},'servicios','admin')`,
  };
  const volverExpr = volverExprMap[origen] || volverExprMap.admin;

  let tablaHTML='';
  if(legajoServSubtab==='actuales' && Array.isArray(bloquesActuales) && bloquesActuales.length){
    tablaHTML = tablaServiciosActualesSage(bloquesActuales, volverExpr);
  } else if(legajoServSubtab==='actuales'){
    const itemsSage = desigActivas.filter(sgeDesigVigente).map(d=>{
      const pl=DB.plazas.find(p=>p.nroPlaza===d.nroPlaza);
      return {...d, nivel:(inst&&inst.nivel?inst.nivel:'Secundario'), programa:`${String(inst&&inst.id||1).padStart(2,'0')}-3`, turno: pl?pl.turno:(d.turno||'')};
    });
    tablaHTML = tablaServiciosActualesSage([{titulo:`${(inst&&inst.nombre?inst.nombre:'—')}${inst&&inst.tipo?' ('+inst.tipo+')':''}`, items:itemsSage}], volverExpr);
  } else if(legajoServSubtab==='historicos'){
    const desigHist=[...(desigHistArr||[])].sort((a,b)=>(b.desde||'').localeCompare(a.desde||''));
    const otrasFinal=otrasFinalArr||[];

    const headCols=['','Encabezado','Funcion','Nivel','Plaza','S.R.','Tur','Div','Hs','Asignatura','S A Fecha Alta','S A Fecha Baja'];
    const theadHTML=`<tr>${headCols.map(c=>`<th style="padding:8px 10px;background:#e2e8f0;color:#334155;font-weight:800;font-size:11.5px;text-align:${c===''||c==='Hs'?'center':'left'};white-space:nowrap;border-bottom:2px solid #cbd5e1">${c}</th>`).join('')}</tr>`;
    const filterRowHTML=`<tr style="background:#fff">${headCols.map(c=>`<td style="padding:4px 6px;border-bottom:1px solid #e2e8f0">${c?'<input class="form-input" style="padding:5px 7px;font-size:11px;width:100%">':''}</td>`).join('')}</tr>`;

    // Todos los servicios finalizados del agente (en todas las instituciones),
    // con el mismo formato agrupado que Servicios Actuales.
    const tablaH=tablaServiciosHistoricosSage(personaId, persona, origen, desigHist, otrasFinal, volverExpr);
    const totalFilas=(tablaH.match(/>P: /g)||[]).length;
    tablaHTML=tablaH+`
      <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 14px;border-top:1px solid #e2e8f0;font-size:11.5px;color:#64748b">
        <div style="display:flex;gap:14px">
          <span style="cursor:pointer" onclick="sgeImprimirSeccion(this)">🖨️ Imprimir</span>
          <span style="color:#cbd5e1">📊 Excel</span>
        </div>
        <div>Página 1 de 1</div>
        <div>Mostrando 1 - ${totalFilas}</div>
      </div>`;
  } else if(legajoServSubtab==='antiguedades'){
    const da=persona.antiguedad||{};
    const antigDocAg=antigDocente(persona);
    const antigNoDoc=da.noDocente||{años:0,meses:0,dias:0};
    const antigCert=da.certServicio||{años:0,meses:0,dias:0};
    const antigTotalCGE=sumarAntig(antigDocAg,antigNoDoc);
    const antigLiqDoc=sumarAntig(antigDocAg,antigCert);
    const nivelInst=(inst&&inst.nivel)||'Secundario';
    const esFuncionario=['Director/a','Vice Director/a','Secretario/a'].includes(persona.cargo);
    const cero={años:0,meses:0,dias:0};

    const filas=[
      {tipo:'Ant. CGE para antecedentes : Docente', r:antigDocAg},
      {tipo:'Ant. CGE para antecedentes : No Docente', r:antigNoDoc},
      {tipo:'Ant. Concurso Nivel Inicial', r: antigPorNivel(persona,'Inicial')},
      {tipo:'Ant. Concurso Nivel Medio', r: antigPorNivel(persona,'Secundario')},
      {tipo:'Ant. Concurso Nivel Primario', r: antigPorNivel(persona,'Primario')},
      {tipo:'Ant. Concurso Nivel Superior', r: antigPorNivel(persona,'Superior')},
      {tipo:'Ant. para Liquidaciones : Complementaria', r:antigCert},
      {tipo:'Ant. para Liquidaciones : Total CGE', r:antigTotalCGE},
      {tipo:'Ant. Pura : Complementaria', r:antigCert},
      {tipo:'Ant. Pura : Docente', r:antigDocAg},
      {tipo:'Ant. Pura : Funcionario', r: esFuncionario?antigDocAg:cero},
      {tipo:'Ant. Pura : No Docente dependiente del CGE', r:antigNoDoc},
      {tipo:'Certificación Servicio', r:antigCert},
      {tipo:'Liq_Doc + Ant. Complementaria', r:antigLiqDoc},
    ];
    const hoy=fmtDate(new Date().toISOString().split('T')[0]);

    const headCols=['Tipo','Año','Mes','Dia','Al Dia'];
    const theadHTML=`<tr>${headCols.map(c=>`<th style="padding:8px 10px;background:#e2e8f0;color:#334155;font-weight:800;font-size:11.5px;text-align:left;white-space:nowrap;border-bottom:2px solid #cbd5e1">${c}</th>`).join('')}</tr>`;
    const filterRowHTML=`<tr style="background:#fff">${headCols.map(()=>`<td style="padding:4px 6px;border-bottom:1px solid #e2e8f0"><input class="form-input" style="padding:5px 7px;font-size:11px;width:100%"></td>`).join('')}</tr>`;
    const rowsHTML=filas.map((f,i)=>`
      <tr style="border-bottom:1px solid #f1f5f9;background:${i%2===0?'#fff':'#fafbfc'}">
        <td style="padding:6px 10px;color:#1e293b">${f.tipo}</td>
        <td style="padding:6px 10px;color:#1e40af;font-weight:700">${f.r.años||0}</td>
        <td style="padding:6px 10px;color:#1e40af;font-weight:700">${f.r.meses||0}</td>
        <td style="padding:6px 10px;color:#334155">${f.r.dias||0}</td>
        <td style="padding:6px 10px;color:#334155;white-space:nowrap">${hoy}</td>
      </tr>`).join('');

    tablaHTML=`
      <div style="font-weight:800;color:#fff;background:#1a3a5c;padding:8px 14px;font-size:13px">Antiguedad</div>
      <div style="overflow-x:auto">
        <table class="no-pag" style="width:100%;border-collapse:collapse;font-size:12px">
          <thead>${theadHTML}${filterRowHTML}</thead>
          <tbody>${rowsHTML}</tbody>
        </table>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 14px;border-top:1px solid #e2e8f0;font-size:11.5px;color:#64748b">
        <div style="display:flex;gap:14px">
          <span style="cursor:pointer" onclick="sgeImprimirSeccion(this)">🖨️ Imprimir</span>
          <span style="color:#cbd5e1">📊 Excel</span>
        </div>
        <div>Página 1 de 1</div>
        <div>Mostrando 1 - ${filas.length} de ${filas.length}</div>
      </div>`;
  } else if(legajoServSubtab==='sit-revista'){
    const nombreInst=(inst&&inst.nombre?inst.nombre:'—').toUpperCase()+(inst&&inst.tipo?' ('+inst.tipo+')':'')+(inst&&inst.id?' ('+String(1000000+Number(inst.id)).slice(1)+')':'');
    const headColsSR=['Plaza','Servicio','Cargo Salarial','Asignatura','S.R.','Nivel','Division','Turno','F.Alta','F.Baja'];
    const theadSR=`<tr>${headColsSR.map(c=>`<th style="padding:8px 10px;background:#e2e8f0;color:#334155;font-weight:800;font-size:11.5px;text-align:left;white-space:nowrap;border-bottom:2px solid #cbd5e1">${c}</th>`).join('')}</tr>`;
    const filterSR=`<tr style="background:#fff">${headColsSR.map(()=>`<td style="padding:4px 6px;border-bottom:1px solid #e2e8f0"><input class="form-input" style="padding:5px 7px;font-size:11px;width:100%"></td>`).join('')}</tr>`;
    const rowsSR=desigActivas.map((d,i)=>{
      const codSrv=`5${String(d.id).padStart(6,'0')}`;
      return `<tr style="border-bottom:1px solid #f1f5f9;background:${i%2===0?'#fff':'#fafbfc'}">
        <td style="padding:6px 10px;color:#1e40af;font-weight:700">${d.nroPlaza||'—'}</td>
        <td style="padding:6px 10px;color:#1e40af;font-weight:700">${codSrv}</td>
        <td style="padding:6px 10px;color:#1e293b">${d.cargo||'—'}</td>
        <td style="padding:6px 10px;color:#1e293b">${d.materia||'S/D'}</td>
        <td style="padding:6px 10px">${abrevSR(d.caracter)}</td>
        <td style="padding:6px 10px">${(inst&&inst.nivel?inst.nivel:'Secundario').toUpperCase()}</td>
        <td style="padding:6px 10px">${d.curso||'—'}</td>
        <td style="padding:6px 10px;text-align:center">${abrevTurno((DB.plazas.find(p=>p.nroPlaza===d.nroPlaza)||{}).turno)}</td>
        <td style="padding:6px 10px;white-space:nowrap">${fmtDate(d.desde)}</td>
        <td style="padding:6px 10px;white-space:nowrap">${d.hasta?fmtDate(d.hasta):''}</td>
      </tr>`;
    }).join('');

    tablaHTML=`
      <div style="font-weight:800;color:#fff;background:#1a3a5c;padding:8px 14px;font-size:13px">Situacion de Revista</div>
      <div style="padding:10px 14px;font-weight:700;font-size:12.5px;color:#1a3a5c">${(persona.dni||'—')} - ${(persona.apellido||'').toUpperCase()}, ${(persona.nombres||persona.nombre||'').toUpperCase()}</div>
      <div style="overflow-x:auto">
        <table class="no-pag" style="width:100%;border-collapse:collapse;font-size:12px">
          <thead>${theadSR}${filterSR}</thead>
          <tbody>
            <tr><td colspan="10" style="padding:7px 10px;font-weight:800;color:#fff;background:#64748b">${nombreInst}</td></tr>
            ${desigActivas.length?rowsSR:`<tr><td colspan="10" style="padding:16px;text-align:center;color:#94a3b8">Sin designaciones activas</td></tr>`}
          </tbody>
        </table>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 14px;border-top:1px solid #e2e8f0;font-size:11.5px;color:#64748b">
        <div style="display:flex;gap:14px">
          <span style="cursor:pointer" onclick="sgeImprimirSeccion(this)">🖨️ Imprimir</span>
          <span style="color:#cbd5e1">📊 Excel</span>
        </div>
        <div>Página 1 de 1</div>
        <div>Mostrando 1 - ${desigActivas.length} de ${desigActivas.length}</div>
      </div>`;
  } else {
    const lbl=(SUBTABS.find(s=>s.id===legajoServSubtab)||{}).label||legajoServSubtab;
    tablaHTML=`<div style="padding:28px;text-align:center;color:#94a3b8;font-size:13px">Vista "${lbl}" no implementada en esta simulación.</div>`;
  }

  window._agenteImpresion={persona, inst};
  const tituloSel=(SUBTABS.find(x=>x.id===legajoServSubtab)||{}).label||'Servicios';
  const barraImp=legajoServSubtab==='actuales'?`<div style="display:flex;justify-content:flex-end;margin:0 0 6px"><button class="btn btn-ghost btn-sm" onclick="sgeImprimirSeccion(this)">🖨️ Imprimir</button></div>`:'';
  return `${subtabsHTML}<div class="sge-imprimible" data-titulo="${tituloSel}">${barraImp}${tablaHTML}</div>`;
}
// Imprime solo la sección elegida del legajo (Servicios actuales, históricos,
// Antigüedades, DDJJ, Situación de revista) con el encabezado del agente.
function sgeImprimirSeccion(el){
  const box=el&&el.closest('.sge-imprimible'); if(!box) return;
  const titulo=box.dataset.titulo||'Legajo';
  const c=box.cloneNode(true);
  // Fuera: botones, barras de impresión/paginación y filas de filtros.
  c.querySelectorAll('button,.sge-pager,script').forEach(x=>x.remove());
  [...c.querySelectorAll('span')].filter(x=>/Imprimir|Excel/.test(x.textContent)&&x.children.length===0).forEach(x=>{ const pie=x.closest('div[style*="border-top"]'); (pie||x).remove(); });
  c.querySelectorAll('tr').forEach(tr=>{ if(tr.querySelector('input,select')) tr.remove(); });
  c.querySelectorAll('.pg-oculta').forEach(x=>x.classList.remove('pg-oculta'));
  c.querySelectorAll('[onclick]').forEach(x=>x.removeAttribute('onclick'));
  const a=(window._agenteImpresion||{}), per=a.persona||{}, inst=a.inst||{};
  const esc=t=>String(t==null?'':t).replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));
  const ape=(per.apellido||'').toUpperCase(), nom=(per.nombres||'').toUpperCase();
  const nombre=ape||nom?`${ape}${ape&&nom?', ':''}${nom}`:String(per.nombre||'—').toUpperCase();
  const dato=(k,v)=>`<div><span>${k}</span><strong>${esc(v||'—')}</strong></div>`;
  const hoy=new Date();
  const html=`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(titulo)} — ${esc(nombre)}</title><style>
    @page{size:A4 landscape;margin:12mm}
    body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;margin:0;padding:18px;font-size:12px}
    .enc{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #1a3a5c;padding-bottom:8px;margin-bottom:10px}
    .enc h1{margin:0;font-size:17px;color:#1a3a5c}.enc .sub{font-size:11px;color:#475569;margin-top:2px}
    .ag{display:grid;grid-template-columns:3fr 1fr;gap:6px 14px;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px;padding:9px 12px;margin-bottom:12px}
    .ag div span{display:block;font-size:9.5px;color:#64748b;text-transform:uppercase;letter-spacing:.4px}.ag div strong{font-size:12.5px}
    table{width:100%;border-collapse:collapse;font-size:11px}th,td{border:1px solid #cbd5e1;padding:4px 6px!important}
    thead th{background:#e2e8f0!important;color:#0f172a!important}
    details>summary{display:none}details{display:block}
    .pie{margin-top:14px;padding-top:6px;border-top:1px solid #cbd5e1;font-size:9.5px;color:#64748b;display:flex;justify-content:space-between}
    *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  </style></head><body>
    <div class="enc"><div><h1>${esc(titulo)}</h1></div>
      <div class="sub" style="text-align:right">Emitido el ${hoy.toLocaleDateString('es-AR')} ${hoy.toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'})}</div></div>
    <div class="ag">${dato('Apellido y nombres',nombre)}${dato('D.N.I.',per.dni)}</div>
    ${c.innerHTML}
    <div class="pie"><span>SGE — Sistema de Gestión Escolar</span><span>Powered by Cesar Danderfert</span></div>
  </body></html>`;
  mostrarDocumentoImprimible(html, `${titulo} — ${nombre}`);
}

// ── "Salud Laboral" — Pedido de Licencia Médica ──
function verTiposSolicitudSaludLaboral(){
  const mc = document.getElementById('modal-container');
  if(!mc) return;
  mc.innerHTML = `
    <div class="modal-overlay" onclick="if(event.target===this) cerrarPopupSaludLaboral()">
      <div class="modal-box" style="width:460px">
        <div class="modal-header">
          <div class="modal-title">Tipos de Solicitud</div>
          <button class="modal-close" onclick="cerrarPopupSaludLaboral()">×</button>
        </div>
        <div style="font-size:12.5px;color:#334155;line-height:1.7">
          <div style="margin-bottom:10px"><strong>Reconocimiento Médico:</strong> el agente debe presentarse ante la Junta Médica de Salud Laboral para su evaluación.</div>
          <div style="margin-bottom:10px"><strong>Médico a Domicilio:</strong> un profesional de Salud Laboral concurre al domicilio declarado del agente.</div>
          <div><strong>Médico a Consultorio:</strong> la evaluación se realiza en el consultorio de Salud Laboral.</div>
        </div>
        <div class="form-actions"><button class="btn btn-primary" onclick="cerrarPopupSaludLaboral()">Entendido</button></div>
      </div>
    </div>`;
}
function cerrarPopupSaludLaboral(){
  const mc = document.getElementById('modal-container');
  if(mc) mc.innerHTML='';
}
function habilitarEdicionDomicilioSaludLaboral(){
  const input = document.getElementById('sl-domicilio');
  if(!input) return;
  input.readOnly = false;
  input.style.background = '#fff';
  input.focus();
}
// Formulario "Pedido de Licencia Medica" (Salud Laboral), reutilizado tanto
// en el legajo visto por la administración como en "Mi Legajo" del propio
// docente/preceptor — misma pantalla, mismos ids de campos y mismo flujo de carga.
function renderPedidoLicenciaMedicaHTML(persona){
  if(!persona) return '';
  const DEPARTAMENTOS_ER=['Colón','Concordia','Diamante','Federal','Feliciano','Gualeguay','Gualeguaychú','Islas del Ibicuy','La Paz','Nogoyá','Paraná','San Salvador','Tala','Uruguay','Victoria','Villaguay'];
  const tipoSolicitudOpts=`<option value="">Seleccione una opción</option>`+['Reconocimiento Médico','Médico a Domicilio','Médico a Consultorio'].map(o=>`<option value="${o}">${o}</option>`).join('');
  const departamentoOpts=`<option value="">Seleccione una opción</option>`+DEPARTAMENTOS_ER.map(d=>`<option value="${d}">${d}</option>`).join('');
  const motivoOpts=`<option value="">Seleccione una opción</option>`+['Personal','Familiar'].map(o=>`<option value="${o}">${o}</option>`).join('');
  const hoyISO=new Date().toISOString().split('T')[0];
  const apellidoMostrar = persona.apellido ? persona.apellido.toUpperCase() : (persona.nombre||'').split(' ')[0]||'—';
  const nombreMostrar = persona.nombres || persona.nombre || '—';

  return `
    <div style="max-width:980px;margin:0 auto">
      <h2 style="text-align:center;font-size:21px;color:#1a3a5c;font-weight:800;margin:4px 0 20px">Pedido de Licencia Medica</h2>

      <div style="background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:18px 20px;margin-bottom:20px;box-shadow:0 1px 6px rgba(0,0,0,0.05)">
        <div style="font-weight:800;color:#334155;font-size:13px;border-bottom:1px solid #e2e8f0;padding-bottom:8px;margin-bottom:12px">Legajo Agente:</div>
        <div style="overflow-x:auto">
          <table style="width:100%;border-collapse:collapse;font-size:12.5px">
            <thead><tr>
              <th style="background:#dbeafe;color:#1e3a8a;font-weight:800;padding:9px 12px;text-align:left;border:1px solid #bfdbfe">Apellido y Nombre</th>
              <th style="background:#dbeafe;color:#1e3a8a;font-weight:800;padding:9px 12px;text-align:left;border:1px solid #bfdbfe">Documento</th>
              <th style="background:#dbeafe;color:#1e3a8a;font-weight:800;padding:9px 12px;text-align:left;border:1px solid #bfdbfe">Domicilio Declarado</th>
            </tr></thead>
            <tbody><tr>
              <td style="padding:9px 12px;border:1px solid #e2e8f0">${apellidoMostrar}, ${nombreMostrar}</td>
              <td style="padding:9px 12px;border:1px solid #e2e8f0">${persona.dni||'—'}</td>
              <td style="padding:9px 12px;border:1px solid #e2e8f0" id="sl-domicilio-view">${persona.domicilio||'—'}</td>
            </tr></tbody>
          </table>
        </div>
      </div>

      <div style="background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:18px 20px;box-shadow:0 1px 6px rgba(0,0,0,0.05)">
        <div style="font-weight:800;color:#334155;font-size:13px;border-bottom:1px solid #e2e8f0;padding-bottom:8px;margin-bottom:16px">Ingrese los siguientes datos:</div>

        <div style="display:grid;grid-template-columns:2fr auto;gap:10px;align-items:end;margin-bottom:14px">
          <div>${formGroup('Tipo de Solicitud:',selectH('sl-tipo',tipoSolicitudOpts))}</div>
          <button type="button" class="btn btn-primary btn-sm" onclick="verTiposSolicitudSaludLaboral()" style="white-space:nowrap;margin-bottom:14px">ℹ️ Tipos de solicitud</button>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr 2fr;gap:14px;margin-bottom:14px">
          <div>${formGroup('Fecha de inicio:',inputH('sl-fecha-inicio','date',hoyISO))}</div>
          <div>${formGroup('Cant. de días:',inputH('sl-cant-dias','number',1))}</div>
          <div>${formGroup('Departamento:',selectH('sl-departamento',departamentoOpts))}</div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:14px">
          <div>${formGroup('Motivo de Licencia:',selectH('sl-motivo',motivoOpts))}</div>
          <div>
            <label class="form-label">Domicilio:</label>
            <div style="display:flex;gap:8px">
              <input id="sl-domicilio" type="text" class="form-input" value="${persona.domicilio||''}" readonly style="background:#f8fafc;flex:1">
              <button type="button" class="btn btn-primary btn-sm" onclick="habilitarEdicionDomicilioSaludLaboral()" style="white-space:nowrap">✏️ Editar</button>
            </div>
          </div>
        </div>

        <div style="margin-bottom:14px">
          ${formGroup('Observaciones:', `<textarea id="sl-observaciones" class="form-input" rows="3" style="resize:vertical"></textarea>`)}
        </div>

        <div style="margin-bottom:20px">
          <label class="form-label">Certificado:</label>
          <input id="sl-certificado" type="file" class="form-input">
        </div>

        <div style="text-align:center">
          <button type="button" class="btn btn-primary" onclick="cargarPedidoSaludLaboral(${persona.id})" style="padding:10px 32px;font-size:14px">📥 Cargar</button>
        </div>
      </div>
    </div>`;
}
// Historial compacto, de solo lectura, para que el propio docente/preceptor/a
// consulte el estado de sus pedidos de Salud Laboral (sin acciones de validación).
function renderMisCertificacionesHTML(docId){
  const certs = (DB.certificacionesMedicas||[]).filter(c=>c.docenteId===docId)
    .sort((a,b)=>(b.fechaPedido||'').localeCompare(a.fechaPedido||''));
  if(!certs.length) return '';
  const estadoColor = e => e==='Aprobado'?'#166534':e==='Rechazado'?'#991b1b':'#854d0e';
  const rows = certs.map(c=>`
    <tr style="border-bottom:1px solid #f1f5f9">
      <td style="padding:6px 10px;font-weight:700;color:#1e40af">${c.nroTramite}</td>
      <td style="padding:6px 10px">${c.tipoSolicitud||'—'}</td>
      <td style="padding:6px 10px;white-space:nowrap">${fmtDate(c.fechaPedido)}</td>
      <td style="padding:6px 10px;text-align:center">${c.cantDias||0}</td>
      <td style="padding:6px 10px;font-weight:700;color:${estadoColor(c.estadoAuditoria)}">${c.estadoAuditoria||'Pendiente'}</td>
      <td style="padding:6px 10px">${c.licenciaId?'✔️ Licencia cargada':'—'}</td>
    </tr>`).join('');
  return `
    <div style="max-width:980px;margin:20px auto 0;background:#fff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden">
      <div style="font-weight:800;color:#fff;background:#1a5276;padding:8px 14px;font-size:13px">Mis Certificaciones Médicas (Historial)</div>
      <div style="overflow-x:auto">
        <table style="width:100%;border-collapse:collapse;font-size:12px">
          <thead><tr>
            ${['Nro Trámite','Tipo de Solicitud','Fecha Pedido','Cant. Días','Estado','Licencia'].map(c=>`<th style="padding:8px 10px;background:#e2e8f0;color:#334155;font-weight:800;font-size:11.5px;text-align:left;white-space:nowrap">${c}</th>`).join('')}
          </tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>`;
}
// El Pedido de Licencia Médica (Salud Laboral) NO genera una licencia por sí
// mismo: crea una Certificación Médica pendiente de validación. Un directivo
// la revisa en "Certificaciones Médicas" (Historial) y, recién si corresponde,
// carga la licencia correspondiente asociándola al N° de Certificado.
function cargarPedidoSaludLaboral(docId){
  const tipo = v('sl-tipo');
  if(!tipo){ showToast('⚠️ Seleccioná el Tipo de Solicitud','#b91c1c'); return; }
  const fechaInicio = v('sl-fecha-inicio');
  if(!fechaInicio){ showToast('⚠️ Ingresá la Fecha de inicio','#b91c1c'); return; }
  const cantDias = parseInt(v('sl-cant-dias'))||1;
  const departamento = v('sl-departamento');
  const motivo = v('sl-motivo');
  if(!motivo){ showToast('⚠️ Seleccioná el Motivo de Licencia','#b91c1c'); return; }
  const domicilio = v('sl-domicilio');
  const observaciones = v('sl-observaciones');
  const doc = DB.docentes.find(d=>d.id===docId);
  if(!doc) return;
  const certArchivo = document.getElementById('sl-certificado');
  const tieneArchivo = !!(certArchivo && certArchivo.files && certArchivo.files.length);
  const anio = fechaInicio.split('-')[0];
  const nroCertificado = generarNroCertificadoSaludLaboral(anio);
  const nroTramite = generarNroTramiteCertMedica();

  const nuevaCert = {
    id: uid(), nroTramite, docenteId: docId,
    tipoSolicitud: tipo, motivoLic: motivo, lugarConvalecencia: domicilio||'—',
    fechaPedido: fechaInicio, cantDias,
    medico: '', estadoAuditoria: 'Pendiente', estadoCerti: tieneArchivo?'Cargado':'Pendiente',
    juntaMedica: null, reconocMed: null, visitaDom: null, diasOtorgados: null,
    cargadoPor: doc.nombre||`${doc.apellido||''}, ${doc.nombres||''}`,
    fechaVisita: '', departamento: departamento||'', observaciones: observaciones||'',
    nroCertificadoMedico: nroCertificado, licenciaId: null, estado: 'pendiente',
    historial: [],
  };
  registrarHistorial(nuevaCert, 'SOLICITUD CARGADA', `Pedido de Licencia Médica (Salud Laboral) — ${tipo} — Certificado N° ${nroCertificado}`);
  DB.certificacionesMedicas.push(nuevaCert);

  mostrarCertificadoSaludLaboral(nroCertificado, docId);
}

// Genera un N° de certificado médico único (secuencia por año) para los pedidos
// cargados desde Salud Laboral, y lo deja ya vinculado a la certificación creada.
function generarNroCertificadoSaludLaboral(anio){
  let maxNro=0;
  (DB.certificacionesMedicas||[]).forEach(c=>{
    const m=(c.nroCertificadoMedico||'').match(new RegExp(`^CM-${anio}-(\\d+)$`));
    if(m){ const n=parseInt(m[1]); if(!isNaN(n)&&n>maxNro) maxNro=n; }
  });
  return `CM-${anio}-${String(maxNro+1).padStart(5,'0')}`;
}
// N° de Trámite de la certificación — numérico, estilo SAGE (no lleva prefijo).
function generarNroTramiteCertMedica(){
  let maxNro=600000;
  (DB.certificacionesMedicas||[]).forEach(c=>{ if(c.nroTramite>maxNro) maxNro=c.nroTramite; });
  return maxNro+1+Math.floor(Math.random()*9);
}
// Popup de confirmación tras cargar el pedido: muestra el N° de certificado
// generado (ya vinculado a la certificación médica creada) y, al cerrarlo,
// vuelve a Salud Laboral. El pedido queda pendiente de validación por un
// directivo — todavía no genera ninguna licencia.
function mostrarCertificadoSaludLaboral(nroCertificado, docId){
  const mc = document.getElementById('modal-container');
  if(mc){
    mc.innerHTML = `
      <div class="modal-overlay">
        <div class="modal-box" style="width:440px;text-align:center">
          <div style="font-size:40px;margin-bottom:8px">✅</div>
          <div style="font-weight:800;color:#1a3a5c;font-size:16px;margin-bottom:6px">Pedido cargado correctamente</div>
          <div style="font-size:12.5px;color:#64748b;margin-bottom:16px">Se generó el siguiente número de certificado, vinculado a la certificación médica creada. Queda pendiente de validación por la dirección:</div>
          <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:8px;padding:14px;font-weight:800;font-size:18px;color:#166534;letter-spacing:0.5px;margin-bottom:18px">${nroCertificado}</div>
          <button class="btn btn-primary" onclick="cerrarPopupSaludLaboral();volverASaludLaboral(${docId})" style="width:100%">Aceptar</button>
        </div>
      </div>`;
  } else {
    showToast(`✅ Pedido cargado — N° Certificado: ${nroCertificado}`,'#166534');
    volverASaludLaboral(docId);
  }
}
// Decide a qué vista volver tras cargar un pedido de Salud Laboral: el propio
// legajo del docente (si lo está cargando él/ella mismo/a) o el legajo del
// agente visto por la administración.
function volverASaludLaboral(docId){
  if(currentUser && ['docente','director','secretario'].includes(currentUser.rol) && currentUser.docenteId===docId){
    abrirLegajoPropio(docId, 'salud');
  } else {
    abrirLegajoAdmin(docId, 'salud');
  }
}

