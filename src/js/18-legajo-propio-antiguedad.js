// ══════════════════════════════════════════════════════════════
// VISTA DOCENTE: edita sus propios datos personales
//               ve sus conceptos en solo lectura
// ══════════════════════════════════════════════════════════════
function abrirLegajoPropio(docId, tab='personal'){
  const doc=DB.docentes.find(d=>d.id===docId);
  if(!doc) return;
  normalizarDocente(doc);

  const TABS_DOC=[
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
  const docOk=docsObl.filter(k=>doc[k]).length;
  const completos=camposObl.filter(c=>doc[c]&&String(doc[c]).trim()).length + docOk;
  const pct=Math.round(completos/(camposObl.length+docsObl.length)*100);
  const pctColor=pct<60?'#991b1b':pct<85?'#854d0e':'#166534';

  const tabsHTML=`<div style="background:#1a3a5c;border-radius:8px 8px 0 0;padding:6px 8px 0;display:flex;gap:3px;flex-wrap:wrap">${TABS_DOC.map(t=>`
    <button onclick="abrirLegajoPropio(${docId},'${t.id}')" style="background:${tab===t.id?'#fff':'transparent'};color:${tab===t.id?'#1a3a5c':'#cbd5e1'};border:none;border-radius:6px 6px 0 0;padding:8px 14px;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap">
      ${t.label}
    </button>`).join('')}</div>`;

  let bodyHTML='';

  try{

  if(tab==='servicios'){
    const desigActivas=DB.designaciones.filter(d=>d.docenteId===docId&&d.estado==='activa');
    const desigHistArr=DB.designaciones.filter(d=>d.docenteId===docId&&d.estado!=='activa'&&d.estado!=='pendiente');
    const otrasFinalArr=(doc.otrasInstituciones||[]).filter(oi=>oi.estado==='finalizada');
    bodyHTML = renderServiciosSageLegajo(docId, doc, desigActivas, desigHistArr, otrasFinalArr, 'propio',
      bloquesServiciosActualesAgente(currentUser, doc));
  }
  else if(tab==='personal'){
    bodyHTML=`
      <div class="alert-info" style="margin-bottom:14px;font-size:12px">
        ✏️ Podés actualizar tus datos personales. Los cambios quedan registrados en tu legajo institucional.
      </div>
      <div class="form-grid-2">
        ${fg('Apellido/s','fd-apellido',doc.apellido)}
        ${fg('Nombre/s','fd-nombres',doc.nombres)}
      </div>
      <div class="form-grid-3">
        ${fg('DNI','fd-dni',doc.dni)}
        ${fg('CUIL','fd-cuil',doc.cuil)}
        ${fg('Fecha de nacimiento','fd-fechaNac',doc.fechaNac,'date')}
      </div>
      <div class="form-grid-2">
        ${fg('Lugar de nacimiento','fd-lugarNac',doc.lugarNac)}
        ${fg('Nacionalidad','fd-nacionalidad',doc.nacionalidad)}
      </div>
      ${estadoCivilSelect('fd-estadoCivil',doc.estadoCivil||'')}
      ${formGroup('Sexo',`<select id="fd-sexo" class="form-input"><option value=""${!doc.sexo?' selected':''}>— Seleccionar —</option><option value="M"${doc.sexo==='M'?' selected':''}>Masculino</option><option value="F"${doc.sexo==='F'?' selected':''}>Femenino</option></select>`)}
      ${fg('Domicilio actual','fd-domicilio',doc.domicilio)}
      <div class="form-grid-2">
        ${fg('Teléfono / Celular','fd-telefono',doc.telefono)}
        ${fg('Email institucional','fd-email',doc.email,'email')}
      </div>

      <div style="font-weight:800;color:#1a3a5c;font-size:13px;margin:20px 0 10px">🏦 Datos Bancarios</div>
      <div style="background:#fff7ed;border-radius:8px;padding:10px 14px;margin-bottom:14px;font-size:12px;color:#92400e">
        🔒 Información estrictamente confidencial. Solo vos y la administración pueden verla.
      </div>
      ${fg('Banco','fd-banco',doc.banco)}
      ${fg('CBU (22 dígitos)','fd-cbu',doc.cbu)}
      <div style="font-size:11px;color:#94a3b8;margin-top:-10px;margin-bottom:14px">Ingresá tu CBU completo para la liquidación de haberes.</div>
      ${fg('CUIL','fd-cuil2',doc.cuil)}

      <div style="font-weight:800;color:#1a3a5c;font-size:13px;margin:20px 0 10px">📝 Observaciones</div>
      ${fgArea('Observaciones / Comentarios personales','fd-obs',doc.obs,'120px')}
      <div style="font-size:11px;color:#94a3b8;margin-top:-10px;margin-bottom:16px">
        Podés agregar notas personales o aclaraciones sobre tu situación.
      </div>`;
  }
  else if(tab==='liquidaciones'){
    bodyHTML = renderLiquidacionesLegajoHTML('docente', docId, 'ver', 'propio', docId);
  }
  else if(tab==='antecedentes'){
    bodyHTML=`
      <div>
        ${bannerTitulosValidadosHTML(doc,'docenteId')}
        <div id="antecedentes-estructurado-box">
          ${renderAntecedentesEstructuradosHTML(docId, 'docenteId', false)}
        </div>
      </div>

      <div style="margin-top:26px;padding-top:22px;border-top:1px solid #e2e8f0">
        ${renderAntecedentesSageHTML(doc,'docenteId')}
      </div>

      ${renderDocumentacionAdminHTML(doc,'docente')?`<div style="margin-top:26px;padding-top:22px;border-top:1px solid #e2e8f0">${renderDocumentacionAdminHTML(doc,'docente')}</div>`:''}`;
  }
  else if(tab==='salud'){
    bodyHTML = renderPedidoLicenciaMedicaHTML(doc) + renderMisCertificacionesHTML(docId) + `
      <div style="background:#fff7ed;border-radius:8px;padding:10px 14px;margin:24px 0 14px;font-size:12px;color:#92400e">
        ⚠️ Información confidencial. Solo accesible por vos y la administración.
      </div>
      <div class="form-grid-3">
        ${fgSel('Grupo sanguíneo','fd-grupoSang',['','A+','A-','B+','B-','AB+','AB-','O+','O-'],doc.grupoSang)}
        ${fg('Obra social / Prepaga','fd-obraSocial',doc.obraSocial)}
        ${fg('Médico de cabecera','fd-medico',doc.medico)}
      </div>
      <div class="form-grid-2">
        ${fg('Alergias conocidas','fd-alergias',doc.alergias)}
        ${fg('Medicamentos habituales','fd-medicamentos',doc.medicamentos)}
      </div>
      ${fgArea('Discapacidad / condición especial certificada','fd-discapacidad',doc.discapacidad)}`;
  }
  else if(tab==='tramites'){
    bodyHTML = renderTramitesSageHTML(docId, 'docenteId', 'propio');
  }
  else if(tab==='evaluacion'){
    bodyHTML=`<div style="padding:28px;text-align:center;color:#94a3b8;font-size:13px">Sin evaluaciones cargadas.</div>`;
  }
  else if(tab==='antiguedad'){
    bodyHTML=renderTabAntiguedad(doc, false);
  }
  else if(tab==='licencias'){
    bodyHTML = renderLicenciasDetalleSageHTML(docId, 'docenteId', 'Solo lectura. Las licencias las gestiona la dirección de cada establecimiento. Se muestran las de todas las instituciones en las que trabajás.', 'propio');
  }
  else if(tab==='conceptos'){
    // Docente ve sus conceptos en solo lectura
    const conceptos=DB.conceptosPeriodo
      .filter(c=>c.docenteId===docId)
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
    console.error('Error renderizando Mi Legajo (tab='+tab+'):', err);
    bodyHTML = `<div class="alert-warning" style="margin:0">⚠️ Ocurrió un error al mostrar esta sección (${tab}). Probá con otra pestaña o recargá la página. <span style="opacity:0.7">(${(err&&err.message)||err})</span></div>`;
  }

  // Encabezado compacto estilo SAGE: "DNI - APELLIDO , NOMBRE" + badge de edición habilitada
  const topInfo=`
    <div style="display:flex;align-items:center;gap:14px;padding:16px 20px;flex-wrap:wrap">
      <div style="width:46px;height:46px;border-radius:12px;background:#1a5c3a;display:flex;align-items:center;justify-content:center;color:#fff;font-size:18px;font-weight:900;flex-shrink:0">${(doc.apellido||doc.nombre)[0]}</div>
      <div style="flex:1;min-width:200px">
        <div style="font-size:17px;font-weight:900;color:#1a3a5c">${doc.dni||'—'} - ${(doc.apellido||'').toUpperCase()} , ${(doc.nombres||doc.nombre||'').toUpperCase()}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">
          <span class="badge badge-blue">${doc.cargo||'Docente'}</span>
          ${badge(doc.estado)}
        </div>
      </div>
      <div style="text-align:right;min-width:110px">
        <div class="progress-bar-bg" style="margin-bottom:4px"><div class="progress-bar" style="width:${pct}%;background:${pctColor}"></div></div>
        <div style="font-size:12px;font-weight:700;color:${pctColor}">${pct}% · Docs: ${docOk}/4</div>
      </div>
      <span style="background:#dcfce7;border:1px solid #86efac;border-radius:8px;padding:5px 12px;font-size:11px;color:#166534;font-weight:700;white-space:nowrap">✏️ Mi Legajo — edición habilitada</span>
    </div>`;

  const TABS_EDITABLES_DOC=['personal','salud'];
  const mostrarGuardar = TABS_EDITABLES_DOC.includes(tab);
  const btnGuardar = mostrarGuardar
    ? `<div style="display:flex;justify-content:flex-end;margin-top:20px;padding-top:16px;border-top:1px solid #e2e8f0">
         <button class="btn btn-success" onclick="guardarLegajoDocente(${docId},'${tab}')">💾 Guardar cambios</button>
       </div>`
    : '';

  // Render inline en el contenido principal (sin modal)
  const mc = document.querySelector('.main-content');
  if(mc){
    mc.scrollTop = 0;
    mc.innerHTML = `
      <div style="width:100%">
        <h2 style="font-size:19px;color:#1a3a5c;font-weight:800;margin:0 0 14px">📋 Mi Legajo</h2>
        <div style="background:#fff;border-radius:14px 14px 0 0;overflow:hidden;box-shadow:0 1px 6px rgba(0,0,0,0.07)">
          ${topInfo}
          ${tabsHTML}
        </div>
        <div id="legajo-doc-body" style="background:#fff;border-radius:0 0 12px 12px;padding:${tab==='servicios'?'0':'24px'};box-shadow:0 1px 6px rgba(0,0,0,0.07);border-top:1px solid #e2e8f0">
          ${bodyHTML}
          ${btnGuardar}
        </div>
      </div>`;
  }
}


function guardarLegajoDocente(docId, tab){
  const idx=DB.docentes.findIndex(d=>d.id===docId);
  if(idx<0) return;
  const g=id=>{ const el=document.getElementById(id); return el?el.value.trim():undefined; };
  const gc=id=>{ const el=document.getElementById(id); return el?el.checked:undefined; };

  if(tab==='personal'){
    const ap=g('fd-apellido'), nom=g('fd-nombres');
    const nombreNuevo = ap&&nom ? `${ap}, ${nom}` : DB.docentes[idx].nombre;
    const dupL=buscarDocenteDuplicado(nombreNuevo, g('fd-dni'), docId);
    if(dupL){ alert(`No se guardó: ya existe otro docente con el mismo nombre y DNI (${dupL.nombre}, DNI ${dupL.dni}).`); return; }
    Object.assign(DB.docentes[idx],{
      apellido:ap, nombres:nom,
      nombre: ap&&nom ? `${ap}, ${nom}` : DB.docentes[idx].nombre,
      dni:g('fd-dni'), cuil:g('fd-cuil2')||g('fd-cuil'),
      fechaNac:g('fd-fechaNac'), lugarNac:g('fd-lugarNac'),
      nacionalidad:g('fd-nacionalidad'), domicilio:g('fd-domicilio'), estadoCivil:g('fd-estadoCivil'),
      telefono:g('fd-telefono'), email:g('fd-email'), sexo:g('fd-sexo'),
      banco:g('fd-banco'), cbu:g('fd-cbu'), obs:g('fd-obs'),
    });
    try{ sgePropagarDatosPersonales(DB.docentes[idx]); }catch(e){}
  } else if(tab==='antecedentes'){
    Object.assign(DB.docentes[idx],{
      tituloHab:g('fd-tituloHab'), institucionTit:g('fd-institucionTit'), añoEgreso:g('fd-añoEgreso'),
      
    });
  } else if(tab==='salud'){
    Object.assign(DB.docentes[idx],{grupoSang:g('fd-grupoSang'),obraSocial:g('fd-obraSocial'),medico:g('fd-medico'),alergias:g('fd-alergias'),medicamentos:g('fd-medicamentos'),discapacidad:g('fd-discapacidad')});
  } else if(tab==='antiguedad'){
    const gn=id=>{ const el=document.getElementById(id); return parseInt(el?.value)||0; };
    if(!DB.docentes[idx].antiguedad) DB.docentes[idx].antiguedad={};
    const ant=DB.docentes[idx].antiguedad;
    ant.noDocente={
      años:gn('ant-nd-a'), meses:gn('ant-nd-m'), dias:gn('ant-nd-d'),
      obs:g('ant-nd-obs')||''
    };
    ant.certServicio={
      años:gn('ant-cs-a'), meses:gn('ant-cs-m'), dias:gn('ant-cs-d'),
      obs:g('ant-cs-obs')||'',
      desde:g('ant-cs-desde')||'', hasta:g('ant-cs-hasta')||'',
    };
    sgeCompartirAntiguedad(DB.docentes[idx]);
  }

  const toast=document.createElement('div');
  toast.innerHTML='✅ Legajo actualizado correctamente';
  toast.style.cssText='position:fixed;bottom:24px;right:24px;background:#1a5c3a;color:#fff;padding:12px 20px;border-radius:10px;font-size:14px;font-weight:600;z-index:9999;box-shadow:0 4px 20px rgba(0,0,0,0.2)';
  document.body.appendChild(toast);
  setTimeout(()=>toast.remove(),2500);

  abrirLegajoPropio(docId, tab);
}

// ══════════════════════════════════════════════════════════════
// TABLA DE ANTIGÜEDAD (shared admin + docente)
// ══════════════════════════════════════════════════════════════
