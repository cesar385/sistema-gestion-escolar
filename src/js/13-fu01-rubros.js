// ══════════════════════════════════════════════════════════════
// FU-01 — RUBROS 4.3 (TRASLADOS), 4.4 (PERMUTAS) y 4.5 (BAJA O CESE)
// ══════════════════════════════════════════════════════════════

// Arma el bloque común de Rubros 1/2/3/4/6/7/8 del FU-01, dejando el Rubro 4.x
// específico (Traslado/Permuta/Baja) y la tabla del Rubro 5 como parámetros.
function _fu01Comun({tramiteLabel, tipoSegmento, persona, inst, rubro4xTitulo, rubro4xHTML, filasPlazas5, autorizado, nroRes, fechaAut, funcionario, observaciones, tituloDoc}){
  const seg = { tipo:tipoSegmento, dto:'06', cue:inst?.cue||'', nro:String(persona.id||uid()).slice(-4), anio:new Date().getFullYear() };
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>${tituloDoc}</title>
<style>${estilosFU01()}</style>
</head>
<body>
<div class="page">

  <div class="fu-header">
    <div class="escudo">🎓</div>
    <div class="titulo">
      <h1>FORMULARIO UNIFICADO [FU-01]</h1>
      <div class="sub">Gobierno de Entre Ríos<br>Consejo General de Educación</div>
    </div>
    <div style="width:50px"></div>
  </div>

  <div class="fu-cols2">
    <div>
      <!-- RUBRO 1 -->
      <div class="rubro">
        <div class="rubro-title">Rubro 1: Carátula del trámite</div>
        <div class="rubro-body">
          ${fuField('Trámite', tramiteLabel)}
          <div style="margin-top:6px">
            <label style="font-size:8pt;font-weight:bold">N° del Trámite</label>
            <div class="fu-tramite-nro">
              <div class="seg"><label>Tipo</label><div class="box">${seg.tipo}</div></div>
              <div class="seg"><label>Dto</label><div class="box">${seg.dto}</div></div>
              <div class="seg"><label>CUE</label><div class="box">${seg.cue}</div></div>
              <div class="seg"><label>N°</label><div class="box">${seg.nro}</div></div>
              <div class="seg"><label>Año</label><div class="box">${seg.anio}</div></div>
            </div>
          </div>
        </div>
      </div>

      <!-- RUBRO 2 -->
      <div class="rubro">
        <div class="rubro-title">Rubro 2: Datos del solicitante</div>
        <div class="rubro-body">
          ${fuField('Apellidos', persona.apellido||(persona.nombre||'').split(',')[0])}
          ${fuField('Nombres', persona.nombres||(persona.nombre||'').split(',')[1])}
          ${fuField('N° Doc.', persona.dni)}
          <div class="fu-row" style="margin-top:4px">
            <div><label style="font-size:8pt;font-weight:bold">Tipo Doc.:</label>
              <div class="fu-chk-row">${fuChk('DNI',true)}${fuChk('LE',false)}${fuChk('LC',false)}</div></div>
          </div>
          <div class="fu-row">
            <div><label style="font-size:8pt;font-weight:bold">Sexo:</label>
              <div class="fu-chk-row">${fuChk('Masculino', persona.sexo==='M')}${fuChk('Femenino', persona.sexo==='F')}</div></div>
          </div>
        </div>
      </div>

      <!-- RUBRO 3 -->
      <div class="rubro">
        <div class="rubro-title">Rubro 3: Datos del establecimiento iniciador</div>
        <div class="rubro-body">
          ${fuField('Nombre y Número', inst?inst.nombre:'')}
          ${fuField('CUE', inst?.cue||'')}
        </div>
      </div>
    </div>

    <div>
      <!-- RUBRO 4.X -->
      <div class="rubro">
        <div class="rubro-title">${rubro4xTitulo}</div>
        <div class="rubro-body">${rubro4xHTML}</div>
      </div>

      <!-- RUBRO 8 -->
      <div class="rubro">
        <div class="rubro-title">Rubro 8: Listado de documentación adosada al trámite</div>
        <div class="rubro-body">
          <div class="fu-chk-row" style="flex-direction:column;align-items:flex-start;gap:6px">
            ${fuChk('Copia de DNI', !!persona.docDNI)}
            ${fuChk('Nota de solicitud', true)}
            ${fuChk('Otra documentación', false)}
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- RUBRO 5 -->
  <div class="rubro">
    <div class="rubro-title">Rubro 5: Descripción del cargo u horas afectados al trámite</div>
    <div class="rubro-body">
      <div class="fu-row">
        ${fuField('Nombre y N°', inst?inst.nombre:'')}
        ${fuField('CUE', inst?.cue||'')}
        ${fuField('Nivel', 'Secundario')}
      </div>
      <table class="fu-tabla5">
        <thead><tr>
          <th>Cargo y materia</th><th>Turno</th><th>Año/Curso</th><th>Sec./Div.</th>
          <th>Hs. Cátedra</th><th>Sit. Revista</th><th>Antigüedad</th><th>Frente a alumnos</th>
          <th>Día</th><th>Horario</th>
        </tr></thead>
        <tbody>${filasPlazas5 || '<tr><td colspan="10">—</td></tr>'}</tbody>
      </table>
    </div>
  </div>

  <!-- RUBRO 6 -->
  <div class="rubro">
    <div class="rubro-title">Rubro 6: Firma de los responsables del trámite</div>
    <div class="rubro-body">
      <div class="fu-decl">
        LOS ABAJO FIRMANTES HEMOS CONFECCIONADO ESTE FORMULARIO CON CARÁCTER DE DECLARACIÓN JURADA SIN OMITIR NI FALSEAR
        DATO ALGUNO QUE DEBE CONTENER, SIENDO FIEL EXPRESIÓN DE LA VERDAD. ESTE TRÁMITE TIENE CARÁCTER DE CONDICIONAL HASTA
        QUE SEAN VERIFICADOS TODOS LOS DATOS EN LA SUBDIRECCIÓN DE RECURSOS HUMANOS DEL CGE.
      </div>
      <div class="fu-firma3">
        <div class="cel"><div class="lbl">Firma y Aclaración del Solicitante<br>${persona.apellido||''}, ${persona.nombres||persona.nombre}</div></div>
        <div class="cel"><div class="lbl">Firma, Aclaración y Sello del Director/a del Establecimiento Iniciador</div></div>
        <div class="cel"><div class="lbl">Firma, Aclaración y Sello del Responsable</div></div>
      </div>
      <div class="fu-row" style="margin-top:6px">
        ${fuField('Fecha')}${fuField('Fecha')}${fuField('Fecha')}
      </div>
    </div>
  </div>

  <!-- RUBRO 7 -->
  <div class="rubro">
    <div class="rubro-title">Rubro 7: Autorización del trámite</div>
    <div class="rubro-body">
      <div class="fu-row">
        <div><label style="font-size:8pt;font-weight:bold">¿Se autoriza el trámite? (SI/NO):</label>
          <div class="fu-chk-row">${fuChk('SI', autorizado)}${fuChk('NO', !autorizado)}</div></div>
        ${fuField('N° Res.', nroRes||'')}
        ${fuField('Fecha', fechaAut?fmtDate(fechaAut):'')}
      </div>
      ${fuField('Observaciones', observaciones||'')}
      <div class="fu-row" style="margin-top:6px">
        ${fuField('Código del Funcionario Autorizante', funcionario||'')}
      </div>
      <div class="fu-firma3" style="grid-template-columns:1fr">
        <div class="cel"><div class="lbl">Firma, Aclaración y Sello del Funcionario Autorizante${funcionario?'<br>'+funcionario:''}</div></div>
      </div>
    </div>
  </div>

</div>
</body>
</html>`;
}

// Rubro 4.5: Baja o Cese — para docentes y preceptores/as ya dados de baja o renunciados
function generarFU01BajaCese(tipo, id){
  const persona = tipo==='preceptor' ? DB.preceptores.find(p=>p.id===id) : DB.docentes.find(d=>d.id===id);
  if(!persona) return;
  const inst = getInstUser()||instActual();
  const hist = (persona.historial||[]).slice().reverse().find(h=>['BAJA','RENUNCIA'].includes(h.operacion));
  const esRenuncia = persona.estado==='renuncia';

  const rubro4xHTML = `
    ${fuField('Motivo', hist?.comentario||persona.obs||'—')}
    <div style="font-size:11px;color:#64748b;margin-top:6px">
      Tipo de cese: <strong>${esRenuncia?'Renuncia':'Baja / Cesantía'}</strong>
    </div>`;

  const html = _fu01Comun({
    tramiteLabel: `${esRenuncia?'RENUNCIA':'BAJA / CESE'} — ${tipo==='preceptor'?'Preceptor/a':'Docente'}`,
    tipoSegmento: '--',
    persona, inst,
    rubro4xTitulo: 'Rubro 4.5: Baja o Cese',
    rubro4xHTML,
    filasPlazas5: '',
    autorizado: true,
    nroRes: '',
    fechaAut: hist?.fecha ? hist.fecha.split(' ')[0].split('/').reverse().join('-') : new Date().toISOString().split('T')[0],
    funcionario: hist?.responsable || nombreActor(),
    observaciones: '',
    tituloDoc: `${esRenuncia?'Renuncia':'Baja'} — ${persona.apellido||persona.nombre}`,
  });

  mostrarDocumentoImprimible(html, `${esRenuncia?'Renuncia':'Baja'} — ${persona.apellido||''}, ${persona.nombres||persona.nombre}`);
}

// Rubro 4.3: Traslados — pide Causa y Destino y genera el FU-01
function openGenerarFU01Traslado(tipo, id){
  showModal('Generar FU-01 — Traslado',`
    <div class="alert-info" style="margin-bottom:14px;font-size:12px">
      Este documento se genera como constancia puntual; no crea un registro de traslado en el sistema.
    </div>
    ${formGroup('Causa del traslado',inputH('f-causa-traslado','text','','ej: Acercamiento familiar'),true)}
    ${formGroup('Destino',inputH('f-destino-traslado','text','','ej: Escuela Secundaria N°5 — Concordia'),true)}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-success" onclick="generarFU01Traslado('${tipo}',${id})">🖨️ Generar FU-01</button>
    </div>`);
}
function generarFU01Traslado(tipo, id){
  if(!v('f-causa-traslado')||!v('f-destino-traslado')){alert('Complete Causa y Destino');return;}
  const persona = tipo==='preceptor' ? DB.preceptores.find(p=>p.id===id) : DB.docentes.find(d=>d.id===id);
  if(!persona) return;
  const inst = getInstUser()||instActual();
  const causa=v('f-causa-traslado'), destino=v('f-destino-traslado');

  const rubro4xHTML = `${fuField('Causa', causa)}${fuField('Destino', destino)}`;

  const html = _fu01Comun({
    tramiteLabel: `TRASLADO — ${tipo==='preceptor'?'Preceptor/a':'Docente'}`,
    tipoSegmento: '--',
    persona, inst,
    rubro4xTitulo: 'Rubro 4.3: Traslados',
    rubro4xHTML,
    filasPlazas5: '',
    autorizado: false,
    nroRes: '', fechaAut: '', funcionario: nombreActor(),
    observaciones: '',
    tituloDoc: `Traslado — ${persona.apellido||persona.nombre}`,
  });

  closeModal();
  mostrarDocumentoImprimible(html, `Traslado — ${persona.apellido||''}, ${persona.nombres||persona.nombre}`);
}

// Rubro 4.4: Permutas — pide datos del agente permutante y genera el FU-01
function openGenerarFU01Permuta(tipo, id){
  showModal('Generar FU-01 — Permuta',`
    <div class="alert-info" style="margin-bottom:14px;font-size:12px">
      Este documento se genera como constancia puntual; no crea un registro de permuta en el sistema.
    </div>
    ${formGroup('Apellido y Nombre del Agente Permutante',inputH('f-nombre-permutante','text',''),true)}
    ${formGroup('N° Documento del Agente Permutante',inputH('f-dni-permutante','text',''),true)}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-success" onclick="generarFU01Permuta('${tipo}',${id})">🖨️ Generar FU-01</button>
    </div>`);
}
function generarFU01Permuta(tipo, id){
  if(!v('f-nombre-permutante')||!v('f-dni-permutante')){alert('Complete los datos del agente permutante');return;}
  const persona = tipo==='preceptor' ? DB.preceptores.find(p=>p.id===id) : DB.docentes.find(d=>d.id===id);
  if(!persona) return;
  const inst = getInstUser()||instActual();
  const nombrePerm=v('f-nombre-permutante'), dniPerm=v('f-dni-permutante');

  const rubro4xHTML = `${fuField('Apellido y Nombre del Agente Permutante', nombrePerm)}${fuField('N° Documento', dniPerm)}`;

  const html = _fu01Comun({
    tramiteLabel: `PERMUTA — ${tipo==='preceptor'?'Preceptor/a':'Docente'}`,
    tipoSegmento: '--',
    persona, inst,
    rubro4xTitulo: 'Rubro 4.4: Permutas',
    rubro4xHTML,
    filasPlazas5: '',
    autorizado: false,
    nroRes: '', fechaAut: '', funcionario: nombreActor(),
    observaciones: '',
    tituloDoc: `Permuta — ${persona.apellido||persona.nombre}`,
  });

  closeModal();
  mostrarDocumentoImprimible(html, `Permuta — ${persona.apellido||''}, ${persona.nombres||persona.nombre}`);
}

// Otras instituciones donde figura el/la agente (mismo DNI/CUIL), con su legajo en cada una.
function sgeOtrasInstitucionesAgente(){
  if(!currentUser || typeof agenteVinculosTodasInst!=='function') return [];
  const ref=(DB.docentes||[]).find(d=>d.id===currentUser.docenteId);
  const vistos=new Set([currentInstitucionId]);
  return agenteVinculosTodasInst(currentUser, ref||identidadDeUsuario(currentUser))
    .filter(v=>!vistos.has(v.institucionId) && vistos.add(v.institucionId) && INST_DATA[v.institucionId])
    .map(v=>({...v, nombre:(INSTITUCIONES.find(i=>i.id===v.institucionId)||{}).nombre||`Institución ${v.institucionId}`}));
}
// Plazas (designaciones vigentes) del/de la agente en una institución.
function sgePlazasAgenteEn(instId, docenteId){
  const D=(instId===currentInstitucionId?DB:INST_DATA[instId])||{};
  const vistos=new Set();
  return (D.designaciones||[])
    .filter(d=>d.docenteId===docenteId && (d.estado==='activa'||d.estado==='licencia') && d.nroPlaza && !vistos.has(d.nroPlaza) && vistos.add(d.nroPlaza))
    .map(d=>({nroPlaza:d.nroPlaza, txt:[d.cargo, d.materia, d.curso].filter(x=>x&&x!=='—').join(' · '), horas:d.horas||0, turno:(D.plazas||[]).find(p=>p.nroPlaza===d.nroPlaza)?.turno||''}));
}
// Bloque del formulario: la licencia se puede presentar a la vez en cada
// institución del agente, dejando asociadas las plazas afectadas en cada una.
function sgeBloqueOtrasInstLicHTML(){
  const otras=sgeOtrasInstitucionesAgente();
  const propias=sgePlazasAgenteEn(currentInstitucionId, currentUser&&currentUser.docenteId);
  if(!otras.length && propias.length<2) return '';
  const instNombre=(INSTITUCIONES.find(i=>i.id===currentInstitucionId)||{}).nombre||'Esta institución';
  const listaPlazas=(instId, plazas)=> plazas.length
    ? plazas.map(p=>`<label style="display:flex;gap:8px;align-items:center;font-size:12.5px;margin:3px 0 3px 22px"><input type="checkbox" class="sge-lic-plaza" data-inst="${instId}" value="${p.nroPlaza}"> <code style="background:#e0e7ff;padding:1px 6px;border-radius:4px">${p.nroPlaza}</code> ${p.txt}${p.horas?` · ${p.horas} hs`:''}${p.turno?` · ${p.turno}`:''}</label>`).join('')
    : `<div style="font-size:12px;color:#64748b;margin:2px 0 4px 22px">Sin plazas vigentes cargadas: las asocia la dirección.</div>`;
  return `<div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:12px 14px;margin:6px 0 12px">
    <div style="font-weight:700;color:#1e3a8a;font-size:13px;margin-bottom:4px">🏫 Instituciones y plazas afectadas</div>
    <div style="font-size:12px;color:#1e40af;margin-bottom:8px">Marcá las plazas afectadas en cada institución. Se presenta una solicitud en cada una y cada dirección la revisa y aprueba por separado.</div>
    <div style="font-weight:700;font-size:13px;margin:6px 0 2px">🏫 ${instNombre} <span style="font-weight:400;color:#64748b">(esta solicitud)</span></div>
    ${listaPlazas(currentInstitucionId, propias)}
    ${otras.map(o=>`<label style="display:flex;gap:8px;align-items:center;font-size:13px;font-weight:700;margin:8px 0 2px"><input type="checkbox" class="sge-lic-otra" value="${o.institucionId}" onchange="document.querySelectorAll('.sge-lic-plaza[data-inst=&quot;${o.institucionId}&quot;]').forEach(c=>c.checked=this.checked)"> 🏛️ Presentar también en ${o.nombre}</label>
      ${listaPlazas(o.institucionId, sgePlazasAgenteEn(o.institucionId, o.docenteId))}`).join('')}
  </div>`;
}
// Plazas marcadas en el formulario para una institución (N° de plaza → id de plaza de esa institución).
function sgePlazasMarcadas(instId){
  const nros=[...document.querySelectorAll('.sge-lic-plaza:checked')].filter(c=>Number(c.dataset.inst)===Number(instId)).map(c=>c.value);
  let ids=[]; sgeEnInstitucion(instId,()=>{ ids=idsDePlazasPorNro(nros); });
  return {nros, ids};
}
// Crea la misma licencia (pendiente) en las instituciones marcadas, con sus plazas.
function sgeReplicarLicenciaEnOtras(base){
  // Plazas de esta institución
  const aqui=sgePlazasMarcadas(currentInstitucionId);
  if(aqui.ids.length){
    base.plazaIds=aqui.ids;
    registrarHistorial(base,'PLAZAS ASOCIADAS',`Plazas afectadas indicadas por el/la agente: ${aqui.nros.join(', ')}.`);
  }
  // Una plaza marcada en otra institución también la incluye aunque no se haya tildado la institución.
  const conPlazas=[...document.querySelectorAll('.sge-lic-plaza:checked')].map(c=>Number(c.dataset.inst)).filter(i=>i!==currentInstitucionId);
  const marcadas=[...new Set([...document.querySelectorAll('.sge-lic-otra:checked')].map(c=>Number(c.value)).concat(conPlazas))];
  if(!marcadas.length) return [];
  const otras=sgeOtrasInstitucionesAgente().filter(o=>marcadas.includes(o.institucionId));
  const nombres=otras.map(o=>o.nombre);
  const origen=(INSTITUCIONES.find(i=>i.id===currentInstitucionId)||{}).nombre||'';
  base.grupoLicencia=base.grupoLicencia||base.id;
  base.institucionesAsociadas=nombres;
  registrarHistorial(base,'OTRAS INSTITUCIONES',`Licencia presentada también en: ${nombres.join(', ')}.`);
  otras.forEach(o=>{
    const pl=sgePlazasMarcadas(o.institucionId);
    sgeEnInstitucion(o.institucionId,()=>{
      const inst=INSTITUCIONES.find(i=>i.id===o.institucionId);
      const copia={...base, id:uid(), docenteId:o.docenteId, plazaIds:pl.ids, historial:[], estado:'pendiente',
        nroExp:generarNroExpLicencia(base.tipo, base.desde, (leerNroExp(base.nroExp)||{}).cod, inst),
        institucionesAsociadas:[origen, ...nombres.filter(n=>n!==o.nombre)]};
      registrarHistorial(copia,'INGRESO FORMULARIO',`Licencia presentada por el/la agente desde ${origen} (expediente ${base.nroExp}). ${pl.nros.length?`Plazas afectadas: ${pl.nros.join(', ')}. Pendiente de aprobación.`:'Pendiente: asociar plazas y aprobar.'}`);
      DB.licencias.push(copia);
    });
  });
  return nombres;
}
function openSolLic(){
  showModal('Solicitar Licencia',`
    ${formGroup('Tipo de Licencia (Norma Legal)',`<select id="f-tipo" class="form-input" onchange="actualizarCodigoLicSugerido()">${OPCIONES_TIPO_LICENCIA_HTML}</select>`,true)}
    ${formGroup('Código de Licencia (situación de pago)',`<select id="f-codigoLic" class="form-input">${OPCIONES_CODIGO_LICENCIA_HTML}</select>`)}
    ${formGroup('Desde',inputH('f-desde','date',''),true)}
    ${formGroup('Hasta',inputH('f-hasta','date',''))}
    ${formGroup('Motivo / Observaciones (opcional)',inputH('f-motivo','text',''))}
    ${formGroup('N° Certificado Médico (si corresponde)',inputH('f-certMedico','text',''))}
    ${sgeBloqueOtrasInstLicHTML()}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-success" onclick="saveSolLic()">Enviar Solicitud</button>
    </div>`);
}
function saveSolLic(){
  if(!v('f-tipo')||!v('f-desde')){alert('Complete los campos obligatorios');return;}
  const nuevaLicDoc={id:uid(),docenteId:currentUser.docenteId,tipo:v('f-tipo'),desde:v('f-desde'),hasta:v('f-hasta'),motivo:v('f-motivo'),normaLegal:NORMA_LEGAL_POR_TIPO[v('f-tipo')]||'',nroCertificadoMedico:v('f-certMedico'),nroExp:generarNroExpLicencia(v('f-tipo'),v('f-desde'),v('f-codigoLic')),estado:'pendiente'};
  registrarHistorial(nuevaLicDoc,'INGRESO FORMULARIO','Solicitud generada por el/la docente.');
  DB.licencias.push(nuevaLicDoc);
  const enOtras=sgeReplicarLicenciaEnOtras(nuevaLicDoc);
  // Confirmar al docente que la solicitud fue enviada
  crearNotificacion(currentUser.docenteId,'solic_licencia',
    'Solicitud de licencia enviada',
    `Tu solicitud de Licencia ${v('f-tipo')} (del ${fmtDate(v('f-desde'))}${v('f-hasta')?' al '+fmtDate(v('f-hasta')):''}) fue enviada correctamente y queda pendiente de aprobación por la dirección.${enOtras.length?' También se presentó en: '+enOtras.join(', ')+'.':''}`
  );
  guardarEstado();
  closeModal();
  if(enOtras.length) showToast(`📅 Licencia presentada también en ${enOtras.join(', ')}`,'#1e40af');
  navigate('mis-licencias');
}

