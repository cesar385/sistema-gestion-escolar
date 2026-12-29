// ══════════════════════════════════════════════════════════════
// CERTIFICACIONES MÉDICAS — Historial de pedidos de Salud Laboral
// ══════════════════════════════════════════════════════════════
// El pedido que carga el/la docente/preceptor/a NO genera una licencia: queda
// como Certificación Médica "Pendiente" en este historial. Un directivo la
// revisa (Junta Médica / Reconocimiento / Visita Domiciliaria, días
// otorgados, médico interviniente) y recién si corresponde carga la licencia,
// asociándola al N° de Certificado generado al momento del pedido.
function renderCertificacionesMedicas(){
  const puedeGestionar = puedeGestionarPersonal();
  const certs = (DB.certificacionesMedicas||[]).slice()
    .sort((a,b)=>(b.fechaPedido||'').localeCompare(a.fechaPedido||'')||(b.nroTramite-a.nroTramite));

  const headCols=['','Nro Tramite','Tipo de Solicitud','MotivoLic','LugarConvalecencia','FechaPedido','CantDias','Médico','EstadoAudi','EstadoCerti','JuntaMedic','ReconocMed','VisitaDom','DiasOtorga','CargadoPor','FechaVisita'];
  const theadHTML=`<tr>${headCols.map(c=>`<th style="padding:8px 10px;background:#e2e8f0;color:#334155;font-weight:800;font-size:11.5px;text-align:left;white-space:nowrap;border-bottom:2px solid #cbd5e1">${c}</th>`).join('')}</tr>`;
  const filterRowHTML=`<tr style="background:#fff">${headCols.map(c=>`<td style="padding:4px 6px;border-bottom:1px solid #e2e8f0">${c?'<input class="form-input" style="padding:5px 7px;font-size:11px;width:100%">':''}</td>`).join('')}</tr>`;

  const estadoColor = e => e==='Aprobado'?'#166534':e==='Rechazado'?'#991b1b':'#854d0e';
  const siNo = val => val===true?'Sí':val===false?'No':'—';

  const rowsHTML = certs.map(c=>`
    <tr style="border-bottom:1px solid #f1f5f9">
      <td style="padding:6px 10px;white-space:nowrap">
        ${puedeGestionar?`<span onclick="verValidarCertificacionMedica(${c.id})" title="Validar / Ver detalle" style="cursor:pointer;margin-right:8px">🔍</span>`:''}
        ${puedeGestionar && c.estadoAuditoria==='Aprobado' && !c.licenciaId?`<span onclick="cargarLicenciaDesdeCertificacion(${c.id})" title="Cargar la licencia correspondiente" style="cursor:pointer">📋</span>`:''}
        ${c.licenciaId?`<span title="Ya tiene una licencia asociada" style="color:#166534">✔️</span>`:''}
      </td>
      <td style="padding:6px 10px;font-weight:700;color:#1e40af">${c.nroTramite}</td>
      <td style="padding:6px 10px">${c.tipoSolicitud||'—'}</td>
      <td style="padding:6px 10px">${c.motivoLic||'—'}</td>
      <td style="padding:6px 10px">${c.lugarConvalecencia||'—'}</td>
      <td style="padding:6px 10px;white-space:nowrap">${fmtDate(c.fechaPedido)}</td>
      <td style="padding:6px 10px;text-align:center">${c.cantDias||0}</td>
      <td style="padding:6px 10px">${c.medico||'—'}</td>
      <td style="padding:6px 10px;font-weight:700;color:${estadoColor(c.estadoAuditoria)}">${c.estadoAuditoria||'Pendiente'}</td>
      <td style="padding:6px 10px">${c.estadoCerti||'—'}</td>
      <td style="padding:6px 10px;text-align:center">${siNo(c.juntaMedica)}</td>
      <td style="padding:6px 10px;text-align:center">${siNo(c.reconocMed)}</td>
      <td style="padding:6px 10px;text-align:center">${siNo(c.visitaDom)}</td>
      <td style="padding:6px 10px;text-align:center">${c.diasOtorgados??'—'}</td>
      <td style="padding:6px 10px">${c.cargadoPor||'—'}</td>
      <td style="padding:6px 10px;white-space:nowrap">${c.fechaVisita?fmtDate(c.fechaVisita):'—'}</td>
    </tr>`).join('');

  return `
    <div class="section-header"><h2 class="section-title">🩺 Certificaciones Médicas</h2></div>
    <div style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 1px 6px rgba(0,0,0,0.06)">
      <div style="font-weight:800;color:#fff;background:#1a5276;padding:8px 14px;font-size:13px">Consultar Modificar Certificaciones Medicas Personal</div>
      <div style="overflow-x:auto">
        <table style="width:100%;border-collapse:collapse;font-size:12px">
          <thead>${theadHTML}${filterRowHTML}</thead>
          <tbody>${certs.length?rowsHTML:`<tr><td colspan="16" style="padding:20px;text-align:center;color:#94a3b8">Sin certificaciones médicas registradas</td></tr>`}</tbody>
        </table>
      </div>
    </div>
    <div style="font-size:11px;color:#94a3b8;margin-top:10px">🔍 Validar el trámite (auditoría, médico, Junta/Reconocimiento/Visita y días otorgados) · 📋 Cargar la licencia correspondiente una vez aprobado, vinculándola al N° de Certificado · ✔️ Ya tiene licencia asociada.</div>`;
}

function siNoOptsHTML(cur){
  return `<option value=""${cur===null||cur===undefined?' selected':''}>— Sin definir —</option>
    <option value="si"${cur===true?' selected':''}>Sí</option>
    <option value="no"${cur===false?' selected':''}>No</option>`;
}
function roBox(val){
  return `<div style="padding:9px 12px;background:#f8fafc;border:1.5px solid #e2e8f0;border-radius:8px;font-size:13px;color:#334155;min-height:38px">${val||'<span style="color:#94a3b8">—</span>'}</div>`;
}
function verValidarCertificacionMedica(id){
  const c = DB.certificacionesMedicas.find(x=>x.id===id);
  if(!c) return;
  const doc = DB.docentes.find(d=>d.id===c.docenteId);
  const bodyHTML = `
    <div style="font-size:12.5px;color:#64748b;margin-bottom:16px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;padding:10px 14px">
      <strong>Agente:</strong> ${doc?doc.nombre:'—'}${doc&&doc.dni?' (DNI '+doc.dni+')':''} &nbsp;·&nbsp;
      <strong>N° Trámite:</strong> ${c.nroTramite} &nbsp;·&nbsp; <strong>N° Certificado:</strong> ${c.nroCertificadoMedico}
    </div>
    <div class="form-grid-2">
      ${formGroup('Tipo de Solicitud', roBox(c.tipoSolicitud))}
      ${formGroup('Motivo', roBox(c.motivoLic))}
    </div>
    <div class="form-grid-3">
      ${formGroup('Fecha Pedido', roBox(fmtDate(c.fechaPedido)))}
      ${formGroup('Cant. Días Solicitados', roBox(c.cantDias))}
      ${formGroup('Lugar de Convalecencia', roBox(c.lugarConvalecencia))}
    </div>
    <div style="border-top:1px solid #e2e8f0;margin:16px 0 14px"></div>
    <div class="form-grid-2">
      ${formGroup('Médico interviniente',inputH('cm-medico','text',c.medico||''))}
      ${formGroup('Días Otorgados',inputH('cm-dias-otorgados','number', c.diasOtorgados!=null?c.diasOtorgados:c.cantDias))}
    </div>
    <div class="form-grid-2">
      ${formGroup('Fecha de Visita / Consulta',inputH('cm-fecha-visita','date',c.fechaVisita||''))}
      ${formGroup('Estado de Auditoría',selectH('cm-estado-audi',['Pendiente','Aprobado','Rechazado'].map(o=>`<option value="${o}"${(c.estadoAuditoria||'Pendiente')===o?' selected':''}>${o}</option>`).join('')))}
    </div>
    <div class="form-grid-3">
      ${formGroup('Junta Médica',selectH('cm-junta',siNoOptsHTML(c.juntaMedica)))}
      ${formGroup('Reconocimiento Médico',selectH('cm-reconoc',siNoOptsHTML(c.reconocMed)))}
      ${formGroup('Visita Domiciliaria',selectH('cm-visitadom',siNoOptsHTML(c.visitaDom)))}
    </div>
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cerrar</button>
      <button class="btn btn-success" onclick="guardarValidacionCertificacionMedica(${id})">💾 Guardar validación</button>
    </div>`;
  showModal('Validar Certificación Médica', bodyHTML);
}
function guardarValidacionCertificacionMedica(id){
  const c = DB.certificacionesMedicas.find(x=>x.id===id);
  if(!c) return;
  const parseSiNo = val => val==='si'?true:val==='no'?false:null;
  c.medico = v('cm-medico');
  c.diasOtorgados = parseInt(v('cm-dias-otorgados'))||0;
  c.fechaVisita = v('cm-fecha-visita');
  c.estadoAuditoria = v('cm-estado-audi')||'Pendiente';
  c.juntaMedica = parseSiNo(v('cm-junta'));
  c.reconocMed = parseSiNo(v('cm-reconoc'));
  c.visitaDom = parseSiNo(v('cm-visitadom'));
  registrarHistorial(c,'VALIDACIÓN ACTUALIZADA', `Estado: ${c.estadoAuditoria}`);
  showToast('✅ Validación guardada','#166534');
  closeModal();
}
// El/la directivo/a carga la licencia correspondiente a una certificación ya
// Aprobada. Reutiliza el formulario de "Nueva Solicitud de Licencia" existente,
// pre-cargado, y al guardarla queda asociada al N° de Certificado del pedido.
let _certMedicaVinculando = null;
function cargarLicenciaDesdeCertificacion(certId){
  const c = DB.certificacionesMedicas.find(x=>x.id===certId);
  if(!c) return;
  if(c.estadoAuditoria!=='Aprobado'){ showToast('⚠️ Solo se puede cargar la licencia de un trámite Aprobado','#b91c1c'); return; }
  _certMedicaVinculando = certId;
  openNuevaLic();
  setTimeout(()=>{
    const docSel=document.getElementById('f-doc');
    if(docSel) docSel.value=String(c.docenteId);
    const tipoSel=document.getElementById('f-tipo');
    if(tipoSel){ tipoSel.value='Afecciones o lesiones de corto tratamiento (Art. 12 a)'; if(typeof actualizarCodigoLicSugerido==='function') actualizarCodigoLicSugerido(); }
    const desde=document.getElementById('f-desde');
    if(desde) desde.value=c.fechaPedido||'';
    const hasta=document.getElementById('f-hasta');
    if(hasta && c.fechaPedido){
      const dHasta=new Date(c.fechaPedido+'T00:00:00');
      dHasta.setDate(dHasta.getDate()+((c.diasOtorgados||c.cantDias||1)-1));
      hasta.value=dHasta.toISOString().split('T')[0];
    }
    const motivo=document.getElementById('f-motivo');
    if(motivo) motivo.value=`Salud Laboral — ${c.tipoSolicitud} (${c.motivoLic})`;
    const cert=document.getElementById('f-certMedico');
    if(cert) cert.value=c.nroCertificadoMedico||'';
  },0);
}

// Parsea el texto libre de "cursos" (ej. "Taller de Tecnología Educativa (2022); Capacitación en ABP (2023)")
// en filas de capacitación. Como el legajo no guarda estos campos por separado,
// se completan con valores razonables para que la tabla se vea completa.
// Compartido por el legajo que ve la administración y por "Mi Legajo" del
// propio docente/preceptor (pestaña Antecedentes).
function parseCapacitacionesDoc(txt){
  if(!txt) return [];
  return txt.split(';').map(s=>s.trim()).filter(Boolean).map((frag,i)=>{
    const m = frag.match(/\((\d{4})\)\s*$/);
    const anio = m ? m[1] : '';
    const nombre = (m ? frag.slice(0, m.index) : frag).trim();
    const fecha = anio ? `01-01-${anio}` : '';
    return {
      nombre,
      tematica: nombre.split(' ').slice(0,3).join(' ').toUpperCase(),
      fechaInicio: fecha, fechaFin: fecha,
      cursado: i%2===0 ? 'PRESENCIAL' : 'NO PRESENCIAL/VIRTUAL',
      hCat: (nombre.length*7)%120,
      anio: anio||'—',
      resolucion: anio ? `${1000+(i*317)%9000}/${anio.slice(2)}` : '—',
      caracter: ['Asistente','Docente Asistente','Docente','Docente Asesor'][i%4],
    };
  });
}
// "Mis títulos": título habilitante + otros títulos declarados.
function parseTitulosDoc(doc){
  const lista=[];
  if(doc.tituloHab) lista.push({nombre:doc.tituloHab, fecha: doc.añoEgreso?`01-01-${doc.añoEgreso}`:''});
  (doc.otrosTitulos||'').split(';').map(s=>s.trim()).filter(Boolean).forEach(frag=>{
    const m=frag.match(/\((\d{4})\)\s*$/);
    const anio=m?m[1]:'';
    const nombre=(m?frag.slice(0,m.index):frag).trim();
    lista.push({nombre, fecha: anio?`01-01-${anio}`:''});
  });
  return lista;
}
// Listado "Trámites del agente" al estilo "Consulta de Trámites" de SAGE:
// una fila por trámite, con ícono de estado, código, ESTADO y rango de
// fechas, y los iconos 🔍 (ver detalle) / 📃 (ver e imprimir comprobante).
// Reutilizado por el legajo que ve la administración y por "Mi Legajo" del
// propio docente/preceptor — filterField indica si se filtra por
// docenteId o preceptorId, y origen controla a qué pantalla se vuelve al
// cerrar el detalle o el comprobante.
// Instituciones (y legajo en cada una) a mostrar en el legajo de un agente.
// En "Mi Legajo" del propio docente se juntan TODAS las instituciones donde
// figura (mismo DNI/CUIL); en el legajo que ve la dirección, sólo la actual.
function sgeVinculosLegajo(personaId, filterField, origen){
  if(origen==='propio' && filterField==='docenteId' && typeof agenteVinculosTodasInst==='function'){
    const ref=(DB.docentes||[]).find(d=>d.id===personaId);
    const v=agenteVinculosTodasInst(currentUser, ref||identidadDeUsuario(currentUser));
    if(!v.some(x=>x.institucionId===currentInstitucionId && x.docenteId===personaId)) v.unshift({institucionId:currentInstitucionId, docenteId:personaId});
    return v;
  }
  return [{institucionId:currentInstitucionId, docenteId:personaId}];
}
function renderTramitesSageHTML(personaId, filterField, origen){
  asegurarNroExpDesignaciones();
  const vinc=sgeVinculosLegajo(personaId, filterField, origen);
  const multi=new Set(vinc.map(v=>v.institucionId)).size>1;
  const propios=[];
  vinc.forEach(v=>{
    const D=(v.institucionId===currentInstitucionId?DB:INST_DATA[v.institucionId])||{};
    const inst=INSTITUCIONES.find(i=>i.id===v.institucionId);
    const extra={_inst:v.institucionId, _instNombre:inst?inst.nombre:'', _pid:v.docenteId};
    const id=v.docenteId;
    propios.push(
      ...(D.designaciones||[]).filter(d=>d[filterField]===id).map(d=>({...extra,id:d.id,tipoLabel:'Designación',nroExp:d.nroExp||`DE-${d.id}`,desde:d.desde,hasta:d.hasta,estado:d.estado})),
      ...(D.licencias||[]).filter(l=>l[filterField]===id).map(l=>({...extra,id:l.id,tipoLabel:'Licencia',nroExp:l.nroExp||`LC-${l.id}`,desde:l.desde,hasta:l.hasta,estado:l.estado})),
      ...(D.traslados||[]).filter(t=>t[filterField]===id).map(t=>({...extra,id:t.id,tipoLabel:'Traslado',nroExp:t.nroExp,desde:t.desde,hasta:t.hasta,estado:t.estado})),
      ...(D.permutas||[]).filter(p=>p[filterField]===id).map(p=>({...extra,id:p.id,tipoLabel:'Permuta',nroExp:p.nroExp,desde:p.desde,hasta:p.hasta,estado:p.estado})),
      ...(D.bajasTramite||[]).filter(b=>b[filterField]===id).map(b=>({...extra,id:b.id,tipoLabel:'Baja',nroExp:b.nroExp,desde:b.desde,hasta:b.hasta,estado:b.estado})),
    );
  });
  propios.sort((a,b)=>(b.desde||'').localeCompare(a.desde||''));

  const filasHTML = propios.map(r=>{
    const est=estiloEstadoHist(r.estado);
    return `
    <div style="display:flex;align-items:center;gap:14px;background:${est.bg};border:1px solid ${est.border};border-radius:6px;padding:10px 14px;margin-bottom:8px">
      <span style="font-size:18px">${est.icon}</span>
      <span style="font-weight:800;font-size:13.5px;color:#334155;min-width:170px">${r.nroExp||'—'}</span>
      <span style="font-weight:700;font-size:11.5px;color:${est.txt};text-transform:uppercase;min-width:150px">ESTADO: ${r.estado||'—'}</span>
      <span style="font-size:11px;color:#64748b">Fechas (${fmtDate(r.desde)} - ${r.hasta?fmtDate(r.hasta):fmtDate(r.desde)})</span>
      ${multi?`<span style="font-size:11px;color:#334155;font-weight:600">${r._inst===currentInstitucionId?'🏫':'🏛️'} ${r._instNombre} · ${r.tipoLabel}</span>`:''}
      <span style="margin-left:auto;display:flex;gap:12px;color:#64748b;font-size:14px">
        <span onclick="sgeEnInstitucion(${JSON.stringify(r._inst)},()=>irDetalleTramiteLegajo('${r.tipoLabel}',${r.id},${r._pid},'${origen}'))" title="Ver detalle" style="cursor:pointer">🔍</span>
        <span onclick="sgeEnInstitucion(${JSON.stringify(r._inst)},()=>verComprobanteTramite('${r.tipoLabel}',${r.id},'${origen}'))" title="Ver e imprimir comprobante" style="cursor:pointer">📃</span>
      </span>
    </div>`;
  }).join('');

  return `
    <div class="section-header" style="margin-bottom:10px"><h3 style="margin:0;font-size:13.5px;color:#334155">Trámites del agente</h3></div>
    ${propios.length?filasHTML:`<div style="padding:28px;text-align:center;color:#94a3b8;font-size:13px">Sin trámites registrados para este agente.</div>`}`;
}
// "Licencias (detalle)": listado de solo lectura de las licencias de un
// agente, con totales. Reutilizado por el legajo que ve la administración
// y por "Mi Legajo" del propio docente/preceptor.
function renderLicenciasDetalleSageHTML(personaId, filterField, mensajeSoloLectura, origen){
  const vinc=sgeVinculosLegajo(personaId, filterField, origen);
  const multi=new Set(vinc.map(v=>v.institucionId)).size>1;
  const lics=[];
  vinc.forEach(v=>{
    const D=(v.institucionId===currentInstitucionId?DB:INST_DATA[v.institucionId])||{};
    const inst=INSTITUCIONES.find(i=>i.id===v.institucionId);
    (D.licencias||[]).filter(l=>l[filterField]===v.docenteId).forEach(l=>lics.push({...l,_instNombre:inst?inst.nombre:''}));
  });
  lics.sort((a,b)=>(b.desde||'').localeCompare(a.desde||''));
  const totalDias=lics.reduce((s,l)=>{
    if(l.hasta&&l.desde){ return s+Math.max(0,Math.floor((new Date(l.hasta)-new Date(l.desde))/(1000*60*60*24))+1); }
    return s+1;
  },0);
  return `
    <div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:10px;padding:14px;margin-bottom:16px;font-size:12px;color:#0369a1">
      🔒 ${mensajeSoloLectura}
    </div>
    <div class="cards-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:16px">
      ${cardHTML('Total licencias',lics.length,'📋','#1a3a5c')}
      ${cardHTML('Aprobadas',lics.filter(l=>l.estado==='aprobada').length,'✅','#166534')}
      ${cardHTML('Días totales',totalDias,'📅','#854d0e','estimado')}
    </div>
    ${lics.length?lics.map(l=>`
      <div style="background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:14px 16px;margin-bottom:8px">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;margin-bottom:8px">
          <div>
            <div style="font-weight:700;color:#334155;font-size:14px">${l.tipo}</div>
            ${multi?`<div style="font-size:11.5px;color:#475569;font-weight:600;margin-top:2px">🏫 ${l._instNombre}</div>`:''}
            <div style="font-size:12px;color:#64748b;margin-top:2px">${fmtDate(l.desde)} → ${fmtDate(l.hasta)} ${l.hasta&&l.desde?'('+Math.max(0,Math.floor((new Date(l.hasta)-new Date(l.desde))/(1000*60*60*24))+1)+' días)':''}</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
            ${badge(l.estado)}
            ${l.nroExp?`<span style="font-size:11px;color:#6d28d9;font-weight:600">${l.nroExp}</span>`:''}
          </div>
        </div>
        ${l.motivo?`<div style="font-size:12px;color:#475569;padding:6px 10px;background:#f8fafc;border-radius:6px">${l.motivo}</div>`:''}
      </div>`).join('')
      :'<div style="color:#94a3b8;font-size:13px;padding:20px;text-align:center;background:#f8fafc;border-radius:8px">Sin licencias registradas</div>'}`;
}
// Bloque de "Antecedentes" al estilo SAGE: tarjetas de "Mis títulos" +
// tabla de "Capacitaciones Del Agente". Reutilizado por el legajo que ve la
// administración y por "Mi Legajo" del propio docente/preceptor.
// ── Títulos y Capacitaciones cargados por el propio docente/preceptor,
// sujetos a validación de la dirección (director/a o secretario/a). Una vez
// Validado, el registro queda bloqueado para el/la agente: para modificarlo
// hay que pedirle al director/a o secretario/a que envíe la solicitud de
// modificación al administrador (fuera del alcance de esta simulación).
// Compartido por "Mi Legajo" (puedeValidar=false) y por el legajo que ve la
// administración (puedeValidar=true, habilita Validar/Rechazar).
function estadoBadgeAntecedente(estado){
  const map={Pendiente:{bg:'#fffbeb',bd:'#fde68a',tx:'#92400e'},Validado:{bg:'#f0fdf4',bd:'#86efac',tx:'#166534'},Rechazado:{bg:'#fef2f2',bd:'#fca5a5',tx:'#991b1b'}};
  const s=map[estado]||map.Pendiente;
  return `<span style="background:${s.bg};border:1px solid ${s.bd};color:${s.tx};font-size:10.5px;font-weight:800;padding:2px 9px;border-radius:10px;text-transform:uppercase;white-space:nowrap">${estado}</span>`;
}
function renderAntecedentesEstructuradosHTML(personaId, filterField, puedeValidar){
  const registros=(DB.antecedentesAgente||[]).filter(r=>r[filterField]===personaId).sort((a,b)=>(b.fechaCarga||'').localeCompare(a.fechaCarga||''));
  const titulos=registros.filter(r=>r.tipo==='Titulo');
  const todasCap=registros.filter(r=>r.tipo==='Capacitacion');
  // Las validadas pasan a la tabla "Capacitaciones del agente"; acá quedan sólo las pendientes / rechazadas
  const capacitaciones=todasCap.filter(r=>r.estado!=='Validado');
  const nCapValidadas=todasCap.length-capacitaciones.length;

  function accionesHTML(r){
    if(puedeValidar){
      if(r.estado==='Pendiente'&&!crdEsAdmin()) return `<span style="font-size:11.5px;color:#92400e">⏳ Pendiente de validación del Administrador</span>`;
      if(r.estado==='Pendiente'){
        return `<button class="btn btn-success btn-sm" onclick="validarAntecedenteAgente(${r.id},'Validado')">✔️ Validar</button>
                <button class="btn btn-danger btn-sm" onclick="validarAntecedenteAgente(${r.id},'Rechazado')">✖️ Rechazar</button>`;
      }
      return `<span style="font-size:11px;color:#94a3b8">${r.validadoPor?('Por '+r.validadoPor+(r.fechaValidacion?' — '+fmtDate(r.fechaValidacion):'')):''}</span>`;
    }
    if(r.estado==='Validado'){
      return `<span style="font-size:11.5px;color:#64748b">🔒 Validado — para modificarlo, pedile al director/a o secretario/a que envíe la solicitud de modificación al administrador.</span>`;
    }
    return `<button class="btn btn-ghost btn-sm" onclick="editarAntecedenteAgente(${r.id})">✏️ Editar</button>
            <button class="btn btn-danger btn-sm" onclick="eliminarAntecedenteAgente(${r.id})">🗑️ Eliminar</button>`;
  }

  const filaTitulo = t=>`
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:12px 16px;margin-bottom:8px">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px">
        <div>
          <div style="font-weight:700;color:#1e293b;font-size:13.5px">${t.nombre}</div>
          <div style="font-size:12px;color:#64748b;margin-top:2px">${t.institucion||'—'}${t.anio?' · '+t.anio:''}</div>
        </div>
        ${estadoBadgeAntecedente(t.estado)}
      </div>
      ${t.estado==='Rechazado'&&t.comentarioValidacion?`<div style="font-size:11.5px;color:#991b1b;margin-top:6px">Motivo del rechazo: ${t.comentarioValidacion}</div>`:''}
      <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;align-items:center">${accionesHTML(t)}</div>
    </div>`;

  const filaCap = c=>`
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:12px 16px;margin-bottom:8px">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px">
        <div>
          <div style="font-weight:700;color:#1e293b;font-size:13.5px">${c.nombre}</div>
          <div style="font-size:12px;color:#64748b;margin-top:2px">${c.tematica?'Temática: '+String(c.tematica).replace(/</g,'&lt;')+' · ':''}${fmtDate(c.fechaInicio)} → ${fmtDate(c.fechaFin)} · ${c.cursado||'—'} · ${c.hCat||0} hs cát.${c.resolucion?' · Res. '+c.resolucion:''}${c.caracter?' · '+c.caracter:''}</div>
        </div>
        ${estadoBadgeAntecedente(c.estado)}
      </div>
      ${c.estado==='Rechazado'&&c.comentarioValidacion?`<div style="font-size:11.5px;color:#991b1b;margin-top:6px">Motivo del rechazo: ${c.comentarioValidacion}</div>`:''}
      <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;align-items:center">${accionesHTML(c)}</div>
    </div>`;

  return `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px">
      <div style="font-weight:800;color:#1a3a5c;font-size:13.5px">📘 ${puedeValidar?'Títulos del agente':'Mis títulos'}</div>
      <button class="btn btn-ghost btn-sm" onclick="abrirFormAntecedenteAgente(${personaId},'${filterField}','Titulo')" style="border:1px solid #1d4ed8;color:#1d4ed8">➕ Agregar título</button>
    </div>
    ${titulos.length?titulos.map(filaTitulo).join(''):`<div style="color:#94a3b8;font-size:12.5px;padding:14px;text-align:center;background:#f8fafc;border-radius:8px;margin-bottom:18px">Sin títulos cargados por el/la agente.</div>`}

    <div style="display:flex;justify-content:space-between;align-items:center;margin:22px 0 10px;flex-wrap:wrap;gap:8px">
      <div style="font-weight:800;color:#1a3a5c;font-size:13.5px">🎓 Capacitaciones y cursos</div>
      <button class="btn btn-ghost btn-sm" onclick="abrirFormAntecedenteAgente(${personaId},'${filterField}','Capacitacion')" style="border:1px solid #1d4ed8;color:#1d4ed8">➕ Agregar capacitación o curso</button>
    </div>
    ${capacitaciones.length?capacitaciones.map(filaCap).join(''):`<div style="color:#94a3b8;font-size:12.5px;padding:14px;text-align:center;background:#f8fafc;border-radius:8px">${nCapValidadas?'No hay capacitaciones pendientes de validación.':'Sin capacitaciones cargadas por el/la agente.'}</div>`}
    ${nCapValidadas?`<div style="font-size:12px;color:#166534;margin-top:8px">✅ ${nCapValidadas} capacitación${nCapValidadas>1?'es validadas pasaron':' validada pasó'} a la tabla <strong>Capacitaciones del agente</strong>.</div>`:''}`;
}
// Overlay liviano (no reemplaza la pestaña, así no se pierde lo tipeado en
// el resto del formulario) para agregar o editar un título/capacitación.
function abrirFormAntecedenteAgente(personaId, filterField, tipo, editId){
  const mc=document.getElementById('modal-container');
  if(!mc) return;
  const existing = editId ? (DB.antecedentesAgente||[]).find(r=>r.id===editId) : null;
  const esTitulo = tipo==='Titulo';
  const CARACTERES_CAP=['Asistente','Docente Asistente','Docente','Docente Asesor'];
  const camposHTML = esTitulo ? `
      ${formGroup('Nombre del título',`<input id="aa-nombre" type="text" class="form-input" value="${existing?existing.nombre||'':''}" placeholder="ej: Profesorado en Biología">`,true)}
      <div class="form-grid-2">
        ${formGroup('Institución otorgante',`<input id="aa-institucion" type="text" class="form-input" value="${existing?existing.institucion||'':''}">`)}
        ${formGroup('Año de egreso',`<input id="aa-anio" type="number" class="form-input" value="${existing?existing.anio||'':''}">`)}
      </div>`
    : `
      ${formGroup('Nombre de la capacitación',`<input id="aa-nombre" type="text" class="form-input" value="${existing?existing.nombre||'':''}" placeholder="ej: Taller de Tecnología Educativa">`,true)}
      ${formGroup('Temática',`<input id="aa-tematica" type="text" class="form-input" value="${existing?(existing.tematica||'').replace(/"/g,'&quot;'):''}" placeholder="ej: Tecnología educativa">`)}
      <div class="form-grid-2">
        ${formGroup('Fecha inicio',`<input id="aa-fechaInicio" type="date" class="form-input" value="${existing?existing.fechaInicio||'':''}">`)}
        ${formGroup('Fecha fin',`<input id="aa-fechaFin" type="date" class="form-input" value="${existing?existing.fechaFin||'':''}">`)}
      </div>
      <div class="form-grid-2">
        ${formGroup('Cursado',`<select id="aa-cursado" class="form-input"><option value="PRESENCIAL"${(!existing||existing.cursado==='PRESENCIAL')?' selected':''}>Presencial</option><option value="NO PRESENCIAL/VIRTUAL"${existing&&existing.cursado==='NO PRESENCIAL/VIRTUAL'?' selected':''}>No presencial / Virtual</option></select>`)}
        ${formGroup('Horas cátedra',`<input id="aa-hcat" type="number" class="form-input" value="${existing?existing.hCat||'':''}">`)}
      </div>
      <div class="form-grid-2">
        ${formGroup('N° de Resolución',`<input id="aa-resolucion" type="text" class="form-input" value="${existing?existing.resolucion||'':''}" placeholder="ej: 1234/26">`)}
        ${formGroup('Carácter',`<select id="aa-caracter" class="form-input">${CARACTERES_CAP.map(c=>`<option${existing&&existing.caracter===c?' selected':''}>${c}</option>`).join('')}</select>`)}
      </div>`;

  mc.innerHTML = `
    <div class="modal-overlay" onclick="if(event.target===this) cerrarFormAntecedenteAgente()">
      <div class="modal-box" style="width:520px">
        <div class="modal-header">
          <div class="modal-title">${existing?'Editar':'Agregar'} ${esTitulo?'título':'capacitación'}</div>
          <button class="modal-close" onclick="cerrarFormAntecedenteAgente()">×</button>
        </div>
        ${camposHTML}
        <div style="font-size:11px;color:#94a3b8;margin:-6px 0 10px">Este registro queda <strong>Pendiente</strong> hasta que la dirección lo valide.</div>
        <div class="form-actions">
          <button class="btn btn-ghost" onclick="cerrarFormAntecedenteAgente()">Cancelar</button>
          <button class="btn btn-primary" onclick="guardarAntecedenteAgente(${personaId},'${filterField}','${tipo}',${editId?editId:'null'})">💾 Guardar</button>
        </div>
      </div>
    </div>`;
}
function cerrarFormAntecedenteAgente(){
  const mc=document.getElementById('modal-container'); if(mc) mc.innerHTML='';
}
function _refrescarBoxAntecedentes(personaId, filterField, puedeValidar){
  const box=document.getElementById('antecedentes-estructurado-box');
  if(box) box.innerHTML = renderAntecedentesEstructuradosHTML(personaId, filterField, puedeValidar);
  const sb=document.getElementById('antecedentes-sage-box');
  if(sb){
    const p=(filterField==='preceptorId'?DB.preceptores:DB.docentes).find(x=>x.id===personaId);
    if(p) sb.innerHTML=_renderAntecedentesSageInner(filterField==='preceptorId'?{...p,cursos:p.capacitaciones}:p, filterField);
  }
  const bn=document.getElementById(`banner-validado-${filterField==='preceptorId'?'preceptor':'docente'}-${personaId}`);
  if(bn){ const p=(filterField==='preceptorId'?DB.preceptores:DB.docentes).find(x=>x.id===personaId); if(p) bn.outerHTML=bannerTitulosValidadosHTML(p,filterField); }
}
function guardarAntecedenteAgente(personaId, filterField, tipo, editId){
  const nombre=(document.getElementById('aa-nombre')?.value||'').trim();
  if(!nombre){ alert('Ingresá el nombre.'); return; }
  const esTitulo=tipo==='Titulo';
  const datos = esTitulo ? {
    nombre,
    institucion:(document.getElementById('aa-institucion')?.value||'').trim(),
    anio:(document.getElementById('aa-anio')?.value||'').trim(),
  } : {
    nombre,
    tematica:(document.getElementById('aa-tematica')?.value||'').trim(),
    fechaInicio:document.getElementById('aa-fechaInicio')?.value||'',
    fechaFin:document.getElementById('aa-fechaFin')?.value||'',
    cursado:document.getElementById('aa-cursado')?.value||'PRESENCIAL',
    hCat:parseInt(document.getElementById('aa-hcat')?.value)||0,
    resolucion:(document.getElementById('aa-resolucion')?.value||'').trim(),
    caracter:document.getElementById('aa-caracter')?.value||'',
  };

  if(!DB.antecedentesAgente) DB.antecedentesAgente=[];
  if(editId){
    const rec=DB.antecedentesAgente.find(r=>r.id===editId);
    if(rec){
      Object.assign(rec, datos, {estado:'Pendiente', validadoPor:null, fechaValidacion:null, comentarioValidacion:''});
      registrarHistorial(rec,'MODIFICADO', `${esTitulo?'Título':'Capacitación'} modificado/a por el/la agente — vuelve a quedar Pendiente de validación.`);
    }
  } else {
    const nuevo={ id:uid(), tipo, ...datos, estado:'Pendiente', fechaCarga:new Date().toISOString().split('T')[0], validadoPor:null, fechaValidacion:null, comentarioValidacion:'', historial:[] };
    nuevo.cargadoPorRol=currentUser?currentUser.rol:''; nuevo.cargadoPor=nombreActor();
    nuevo[filterField]=personaId;
    const _quien=!currentUser?'el/la agente':currentUser.rol==='admin'?'el Administrador':(['docente','preceptor'].includes(currentUser.rol)||currentUser[filterField]===personaId)?'el/la agente':'la escuela';
    registrarHistorial(nuevo,'CARGADO', `${esTitulo?'Título':'Capacitación'} cargado/a por ${_quien}.`);
    if(currentUser&&currentUser.rol==='admin'){ Object.assign(nuevo,{estado:'Validado',validadoPor:nombreActor(),fechaValidacion:new Date().toISOString().split('T')[0]}); registrarHistorial(nuevo,'VALIDADO','Cargado y validado por el Administrador.'); }
    DB.antecedentesAgente.push(nuevo);
  }

  cerrarFormAntecedenteAgente();
  guardarEstado();
  const _pv=puedeValidarLegajo()&&!(currentUser&&currentUser[filterField]===personaId);
  _refrescarBoxAntecedentes(personaId, filterField, _pv);
  showToast(currentUser&&currentUser.rol==='admin'?'✅ Cargado y validado':'✅ Cargado — queda pendiente de validación');
  if(window._crdRevVolver){ const v=window._crdRevVolver; window._crdRevVolver=null; crdRevisarModal(v.campo,v.id); }
}
function eliminarAntecedenteAgente(id){
  const rec=(DB.antecedentesAgente||[]).find(r=>r.id===id);
  if(!rec || rec.estado!=='Pendiente') return;
  if(!confirm('¿Eliminar este registro?')) return;
  const filterField = rec.docenteId!=null?'docenteId':'preceptorId';
  const personaId = rec[filterField];
  DB.antecedentesAgente = DB.antecedentesAgente.filter(r=>r.id!==id);
  _refrescarBoxAntecedentes(personaId, filterField, false);
}
function editarAntecedenteAgente(id){
  const rec=(DB.antecedentesAgente||[]).find(r=>r.id===id);
  if(!rec || rec.estado!=='Pendiente') return;
  const filterField = rec.docenteId!=null?'docenteId':'preceptorId';
  abrirFormAntecedenteAgente(rec[filterField], filterField, rec.tipo, id);
}
// Validación (director/a, secretario/a o admin) desde el legajo administrativo.
function validarAntecedenteAgente(id, nuevoEstado){
  if(!crdEsAdmin()){ showToast('Sólo el Administrador puede validar o rechazar títulos y antecedentes','#991b1b'); return; }
  const rec=(DB.antecedentesAgente||[]).find(r=>r.id===id);
  if(!rec) return;
  let comentario='';
  if(nuevoEstado==='Rechazado'){
    comentario = prompt('Motivo del rechazo (se le mostrará al agente):','')||'';
    if(comentario===null) return;
  }
  rec.estado=nuevoEstado;
  rec.validadoPor=nombreActor();
  rec.fechaValidacion=new Date().toISOString().split('T')[0];
  rec.comentarioValidacion = nuevoEstado==='Rechazado'?comentario:'';
  registrarHistorial(rec, nuevoEstado==='Validado'?'VALIDADO':'RECHAZADO', nuevoEstado==='Validado'?`Validado por ${nombreActor()}.`:`Rechazado por ${nombreActor()}. Motivo: ${comentario}`);
  showToast(nuevoEstado==='Validado'?'✅ Antecedente validado':'❌ Antecedente rechazado', nuevoEstado==='Validado'?'#166534':'#991b1b');
  const filterField = rec.docenteId!=null?'docenteId':'preceptorId';
  _refrescarBoxAntecedentes(rec[filterField], filterField, true);
}
// ── Documentación entregada (título, DNI, foto, antecedentes penales) ──
// Sólo la ve quien gestiona el personal (administrador/dirección) al revisar y
// aprobar títulos y datos personales; el/la agente no la ve en su portal.
const DOCS_AGENTE=[
  {key:'docTitulo',      label:'Título habilitante (copia certificada)'},
  {key:'docDNI',         label:'DNI (fotocopia doble faz)'},
  {key:'docFoto',        label:'Foto carnet actualizada (4×4)'},
  {key:'docAntecedentes',label:'Certificado de antecedentes penales'},
];
function renderDocumentacionAdminHTML(persona, tipo){
  if(!puedeValidarLegajo()){
    // El/la agente ve sólo lo que le falta entregar; lo que está OK no se muestra.
    const faltan=DOCS_AGENTE.filter(d=>!persona[d.key]);
    if(!faltan.length) return '';
    return `<div style="margin-bottom:22px">
      <div style="font-weight:800;color:#1a3a5c;font-size:13px;margin-bottom:10px">📎 Documentación pendiente</div>
      <div style="font-size:12.5px;color:#64748b;margin-bottom:14px">Te falta entregar en la administración:</div>
      ${faltan.map(d=>`
        <div style="display:flex;align-items:center;gap:12px;padding:12px 14px;background:#fef2f2;border-radius:8px;border:1.5px solid #fecaca;margin-bottom:8px">
          <div>
            <div style="font-size:14px;font-weight:600;color:#334155">${d.label}</div>
            <div style="font-size:11px;color:#991b1b">✗ Pendiente</div>
          </div>
          <span style="margin-left:auto"><span class="badge badge-red">Falta</span></span>
        </div>`).join('')}
    </div>`;
  }
  const idp = persona.id;
  return `<div id="doc-admin-box-${tipo}-${idp}" style="margin-bottom:22px">
    <div style="font-weight:800;color:#1a3a5c;font-size:13px;margin-bottom:10px">📎 Documentación</div>
    <div style="font-size:12.5px;color:#64748b;margin-bottom:14px">Marcá los documentos que el/la agente entregó en la administración.</div>
    ${DOCS_AGENTE.map(d=>`
      <label style="display:flex;align-items:center;gap:12px;padding:12px 14px;background:#f8fafc;border-radius:8px;border:1.5px solid ${persona[d.key]?'#86efac':'#e2e8f0'};margin-bottom:8px;cursor:pointer">
        <input type="checkbox" ${persona[d.key]?'checked':''} onchange="toggleDocAgente('${tipo}',${idp},'${d.key}',this.checked)" style="width:18px;height:18px;accent-color:#1a5c3a;cursor:pointer">
        <div>
          <div style="font-size:14px;font-weight:600;color:#334155">${d.label}</div>
          <div style="font-size:11px;color:${persona[d.key]?'#166534':'#991b1b'}">${persona[d.key]?'✓ Entregado':'✗ Pendiente'}</div>
        </div>
        <span style="margin-left:auto">${persona[d.key]?'<span class="badge badge-green">OK</span>':'<span class="badge badge-red">Falta</span>'}</span>
      </label>`).join('')}
  </div>`;
}
function toggleDocAgente(tipo, id, key, val){
  if(!puedeValidarLegajo()){ alert('No tenés permisos.'); return; }
  const lista = tipo==='preceptor' ? DB.preceptores : DB.docentes;
  const p = lista.find(x=>x.id===id); if(!p) return;
  p[key] = !!val;
  guardarEstado();
  const box = document.getElementById(`doc-admin-box-${tipo}-${id}`);
  if(box) box.outerHTML = renderDocumentacionAdminHTML(p, tipo);
  const ban = document.getElementById(`banner-validado-${tipo}-${id}`);
  if(ban) ban.outerHTML = bannerTitulosValidadosHTML(p, tipo==='preceptor'?'preceptorId':'docenteId');
}
// Todo validado = los 4 documentos entregados y los títulos cargados validados
// (ninguno pendiente ni rechazado, al menos uno validado).
function agenteTodoValidado(persona, filterField){
  if(!persona || !DOCS_AGENTE.every(d=>persona[d.key])) return false;
  const tit=(DB.antecedentesAgente||[]).filter(r=>r[filterField]===persona.id && r.tipo==='Titulo');
  return tit.length>0 && tit.every(r=>r.estado==='Validado');
}
function bannerTitulosValidadosHTML(persona, filterField){
  const tipo = filterField==='preceptorId'?'preceptor':'docente';
  const ok = agenteTodoValidado(persona, filterField);
  return `<div id="banner-validado-${tipo}-${persona.id}">${ok?'<div style="background:#dcfce7;color:#166534;font-weight:700;font-size:12.5px;padding:10px 14px;border-radius:8px;margin-bottom:14px">Todos los títulos se encuentran digitalizados.</div>':''}</div>`;
}
function renderAntecedentesSageHTML(doc, filterField){
  return `<div id="antecedentes-sage-box">${_renderAntecedentesSageInner(doc, filterField)}</div>`;
}
function capTablaFiltrar(inp){
  const tabla=inp.closest('table'); if(!tabla) return;
  const fs=[...tabla.querySelectorAll('input[data-col]')].map(i=>[+i.dataset.col,crdNorm(i.value.trim())]).filter(x=>x[1]);
  let n=0; tabla.querySelectorAll('tr.cap-fila').forEach(tr=>{ const ok=fs.every(([c,v])=>crdNorm(tr.cells[c]?tr.cells[c].innerText:'').includes(v)); tr.style.display=ok?'':'none'; if(ok) n++; });
  const cont=tabla.parentElement, cab=cont&&cont.previousElementSibling, cn=cab&&cab.querySelector('.cap-n'); if(cn) cn.textContent=n;
}
function _renderAntecedentesSageInner(doc, filterField, conPuntaje){
  const capacitaciones = parseCapacitacionesDoc(doc.cursos);
  // Capacitaciones cargadas por el/la agente (antecedentes estructurados): también van en la tabla
  const esc=t=>String(t==null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;');
  if(filterField){
    (DB.antecedentesAgente||[]).filter(r=>r[filterField]===doc.id && r.tipo==='Capacitacion' && r.estado==='Validado').forEach(r=>{
      const col={Validado:'#166534',Rechazado:'#991b1b'}[r.estado]||'#92400e';
      capacitaciones.push({
        nombre:esc(r.nombre||''),
        tematica:esc(r.tematica||''), fechaInicio:r.fechaInicio||'', fechaFin:r.fechaFin||'', cursado:r.cursado||'',
        hCat:r.hCat||0, anio:(r.fechaInicio||'').slice(0,4), resolucion:esc(r.resolucion||''), caracter:esc(r.caracter||''), rechazada:r.estado==='Rechazado'
      });
    });
  }
  // Antecedentes de la credencial de SAGE del agente (si está cargada)
  try{ const S=crdSageDe({obj:doc}); if(S) S.ant.forEach(a=>capacitaciones.push({nombre:esc(a.n),tematica:'',fechaInicio:'',fechaFin:a.f||'',cursado:'',hCat:'',anio:String(a.f||'').slice(-4),resolucion:esc(a.r||''),caracter:'',ptSage:parseFloat(a.p)||0,sage:true})); }catch(e){}
  const ptCap=c=>c.rechazada?0:(c.ptSage!=null?c.ptSage:crdPuntajeCap(c.hCat));
  const headCols=['Nombre','Temática','Fecha Inicio','Fecha Fin','Cursado','H Cat','Año','Resolución','Carácter'].concat(conPuntaje?['Puntaje']:[]);
  const theadHTML=`<tr>${headCols.map(c=>`<th style="padding:8px 10px;background:#e2e8f0;color:#334155;font-weight:800;font-size:11.5px;text-align:left;white-space:nowrap;border-bottom:2px solid #cbd5e1">${c}</th>`).join('')}</tr>`;
  const filterRowHTML=`<tr style="background:#fff">${headCols.map((_,ci)=>`<td style="padding:4px 6px;border-bottom:1px solid #e2e8f0"><input class="form-input" data-col="${ci}" oninput="capTablaFiltrar(this)" placeholder="Filtrar" style="padding:5px 7px;font-size:11px;width:100%"></td>`).join('')}</tr>`;
  const capRowsHTML = capacitaciones.map((c,i)=>`
    <tr class="cap-fila" style="border-bottom:1px solid #f1f5f9;background:${i%2===0?'#fff':'#fafbfc'}">
      <td style="padding:6px 10px;color:#1e40af;font-weight:600">${c.nombre}</td>
      <td style="padding:6px 10px">${c.tematica}</td>
      <td style="padding:6px 10px;white-space:nowrap">${c.fechaInicio||'—'}</td>
      <td style="padding:6px 10px;white-space:nowrap">${c.fechaFin||'—'}</td>
      <td style="padding:6px 10px">${c.cursado}</td>
      <td style="padding:6px 10px;text-align:center">${c.hCat}</td>
      <td style="padding:6px 10px;text-align:center">${c.anio}</td>
      <td style="padding:6px 10px">${c.resolucion}</td>
      <td style="padding:6px 10px">${c.caracter}</td>
      ${conPuntaje?`<td style="padding:6px 10px;text-align:center;font-weight:800;color:#1a3a5c">${ptCap(c).toFixed(2)}</td>`:''}
    </tr>`).join('');

  const titulos = parseTitulosDoc(doc);
  const titulosCardsHTML = titulos.length ? titulos.map(t=>`
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:14px 16px;margin-bottom:10px">
      <div style="font-weight:800;color:#1e293b;font-size:13px;text-transform:uppercase">${t.nombre}</div>
      <div style="font-size:12px;color:#64748b;margin-top:4px">Fecha Egresado: ${t.fecha||'—'}</div>
    </div>`).join('') : `<div style="color:#94a3b8;font-size:13px;padding:16px;text-align:center;background:#f8fafc;border-radius:8px">Sin títulos cargados</div>`;

  return `
    <div style="font-weight:800;color:#fff;background:#1a3a5c;padding:8px 14px;font-size:13px;border-radius:8px 8px 0 0;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><span>Capacitaciones Del Agente</span><span style="font-weight:600;font-size:12px;opacity:.9"><span class="cap-n">${capacitaciones.length}</span> registradas</span></div>
    <div style="overflow:auto;max-height:min(65vh,600px)">
      <table style="width:100%;border-collapse:collapse;font-size:12px">
        <thead>${theadHTML}${filterRowHTML}</thead>
        <tbody>${capacitaciones.length?capRowsHTML+(conPuntaje?`<tr style="background:#f1f5f9;font-weight:900"><td colspan="${headCols.length-1}" style="padding:8px 10px;text-align:right">Total capacitaciones</td><td style="padding:8px 10px;text-align:center">${capacitaciones.reduce((t,c)=>t+ptCap(c),0).toFixed(2)}</td></tr>`:''):`<tr><td colspan="${headCols.length}" style="padding:16px;text-align:center;color:#94a3b8">Sin capacitaciones registradas</td></tr>`}</tbody>
      </table>
    </div>`;
}
function abrirLegajoAdmin(docId, tab='situacion'){
  const doc=DB.docentes.find(d=>d.id===docId);
  if(!doc) return;
  normalizarDocente(doc);

  const TABS_ADMIN=[
    {id:'situacion',    label:'Servicios'},
    {id:'datos',        label:'Datos personales'},
    {id:'liquidaciones',label:'Liquidaciones'},
    {id:'antecedentes', label:'Antecedentes'},
    {id:'salud',        label:'Salud Laboral'},
    {id:'tramites',     label:'Tramites'},
    {id:'evaluacion',   label:'Nueva_Evaluacion'},
    {id:'antiguedad',   label:'Antigüedad'},
    {id:'licencias',    label:'Licencias (detalle)'},
    {id:'conceptos',    label:'Conceptos del Período', editable:true},
  ];
  const tabsHTML=`<div style="background:#1a3a5c;border-radius:8px 8px 0 0;padding:6px 8px 0;display:flex;gap:3px;flex-wrap:wrap">${TABS_ADMIN.filter(t=>t.id!=='liquidaciones'||puedeLiquidar()).map(t=>`
    <button onclick="abrirLegajoAdmin(${docId},'${t.id}')" style="background:${tab===t.id?'#fff':'transparent'};color:${tab===t.id?'#1a3a5c':'#cbd5e1'};border:none;border-radius:6px 6px 0 0;padding:8px 14px;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap">
      ${t.label}
    </button>`).join('')}</div>`;

  let bodyHTML='';

  try{

  if(tab==='situacion'){
    const desigActivas=DB.designaciones.filter(d=>d.docenteId===docId&&d.estado==='activa');
    const desigHistArr=DB.designaciones.filter(d=>d.docenteId===docId&&d.estado!=='activa'&&d.estado!=='pendiente');
    const otrasFinalArr=(doc.otrasInstituciones||[]).filter(oi=>oi.estado==='finalizada');
    let bloquesTodas=null;
    try{ bloquesTodas = bloquesServiciosActualesDeLegajo(docId, doc); }catch(e){ console.warn('Servicios de otras instituciones:', e); }
    bodyHTML = renderServiciosSageLegajo(docId, doc, desigActivas, desigHistArr, otrasFinalArr, 'admin', bloquesTodas);
  }

  else if(tab==='datos'){
    const sexoLargo = {F:'Femenino',M:'Masculino'}[doc.sexo] || doc.sexo || '—';
    const localidad = (doc.lugarNac||'').split(',')[0].trim() || '—';
    bodyHTML=`
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #94a3b8;border-radius:8px;padding:12px 16px;margin-bottom:18px">
        <div style="font-size:11.5px;font-weight:800;color:#475569;text-transform:uppercase;letter-spacing:0.3px">Última Modificación Registrada</div>
        <div style="font-size:12.5px;color:#64748b;margin-top:4px">Sin solicitudes de modificación de datos personales registradas.</div>
      </div>

      <div class="form-grid-3">
        ${fgRO('Tipo DNI', 'DNI')}
        ${fgRO('Documento', doc.dni)}
        ${fgRO('CUIL', doc.cuil)}
      </div>
      <div class="form-grid-2">
        ${fgRO('Apellido', (doc.apellido||'').toUpperCase())}
        ${fgRO('Nombre', (doc.nombres||doc.nombre||'').toUpperCase())}
      </div>
      <div class="form-grid-3">
        ${fgRO('Nacionalidad', doc.nacionalidad)}
        ${fgRO('Sexo', sexoLargo)}
        ${fgRO('Fecha Nacimiento', fmtDate(doc.fechaNac))}
      </div>
      <div class="form-grid-3">
        ${fgRO('Estado Civil', doc.estadoCivil||'')}
        <div></div><div></div>
      </div>
      <div class="form-grid-2">
        ${fgRO('Localidad DNI', localidad)}
        ${fgRO('Domicilio DNI', doc.domicilio)}
      </div>
      <div class="form-grid-2">
        ${fgRO('Localidad Residencia', localidad)}
        ${fgRO('Domicilio Residencia', doc.domicilio)}
      </div>
      <div class="form-grid-3">
        ${fgRO('Email', doc.email)}
        ${fgRO('Teléfono', '—')}
        ${fgRO('Celular', doc.telefono)}
      </div>`;
  }

  else if(tab==='liquidaciones'){
    bodyHTML = renderLiquidacionesLegajoHTML('docente', docId, puedeLiquidar()?'admin':'oculto', 'admin', docId);
  }

  else if(tab==='antecedentes'){
    bodyHTML = bannerTitulosValidadosHTML(doc,'docenteId') + `
      <div id="antecedentes-estructurado-box" style="margin-bottom:28px">
        ${renderAntecedentesEstructuradosHTML(docId, 'docenteId', puedeValidarLegajo())}
      </div>` + renderAntecedentesSageHTML(doc,'docenteId') + `<div style="margin-top:26px;padding-top:22px;border-top:2px solid #e2e8f0">${renderDocumentacionAdminHTML(doc,'docente')}</div>`;
  }

  else if(tab==='salud'){
    // ── "Salud Laboral": pedido de Licencia Médica para el agente, tal como
    // la pantalla homónima de SAGE (Reconocimiento Médico / a Domicilio / a
    // Consultorio), más los datos de salud ya cargados en el legajo.
    bodyHTML = renderPedidoLicenciaMedicaHTML(doc) + `
      <div style="max-width:980px;margin:20px auto 0;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:16px 20px">
        <div style="font-weight:800;color:#334155;font-size:12.5px;margin-bottom:10px">Datos de salud registrados en el legajo</div>
        <div class="form-grid-3">
          ${fgRO('Grupo sanguíneo', doc.grupoSang)}
          ${fgRO('Obra social', doc.obraSocial)}
          ${fgRO('Médico de cabecera', doc.medico)}
          ${fgRO('Alergias', doc.alergias||'—')}
          ${fgRO('Medicamentos', doc.medicamentos||'—')}
          ${fgRO('Discapacidad', doc.discapacidad||'—')}
        </div>
      </div>`;
  }

  else if(tab==='tramites'){
    bodyHTML = renderTramitesSageHTML(docId, 'docenteId', 'admin');
  }

  else if(tab==='evaluacion'){
    bodyHTML=`<div style="padding:28px;text-align:center;color:#94a3b8;font-size:13px">Sin evaluaciones cargadas.</div>`;
  }

  else if(tab==='antiguedad'){
    bodyHTML=renderTabAntiguedad(doc, true);
  }


  else if(tab==='licencias'){
    bodyHTML = renderLicenciasDetalleSageHTML(docId, 'docenteId', 'Solo lectura. Para aprobar/rechazar licencias usá el módulo <strong>Gestión → Licencias</strong>.');
  }

  else if(tab==='conceptos'){
    bodyHTML=renderConceptosAdmin(docId);
  }

  } catch(err){
    console.error('Error renderizando Legajo (tab='+tab+'):', err);
    bodyHTML = `<div class="alert-warning" style="margin:0">⚠️ Ocurrió un error al mostrar esta sección (${tab}). Probá con otra pestaña o recargá la página. <span style="opacity:0.7">(${(err&&err.message)||err})</span></div>`;
  }

  // Encabezado compacto estilo SAGE: "← DNI - APELLIDO , NOMBRE"
  const breadcrumb=`
    <div style="display:flex;align-items:center;gap:10px;padding:2px 2px 14px;flex-wrap:wrap">
      <button onclick="navigate(legajoAdminOrigen||'docentes')" style="background:none;border:none;cursor:pointer;color:#0e7490;font-size:22px;line-height:1;padding:2px 4px" title="Volver">←</button>
      <div style="font-size:18px;font-weight:800;color:#0e7490">${doc.dni||'—'} - ${(doc.apellido||'').toUpperCase()} , ${(doc.nombres||doc.nombre||'').toUpperCase()}</div>
      <span style="margin-left:auto;background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;padding:5px 12px;font-size:11px;color:#92400e;font-weight:700">👁️ Vista Administrador — solo lectura</span>
    </div>`;

  const header=`
    <div style="background:#fff;border-radius:14px 14px 0 0;overflow:hidden;box-shadow:0 1px 6px rgba(0,0,0,0.07)">
      ${tabsHTML}
    </div>`;

  const mc = document.querySelector('.main-content');
  if(mc){
    mc.scrollTop = 0;
    mc.innerHTML = `
      <div style="width:100%">
        ${breadcrumb}
        ${header}
        <div id="legajo-admin-body" style="background:#fff;border-radius:0 0 12px 12px;padding:${tab==='situacion'?'0':'24px'};box-shadow:0 1px 6px rgba(0,0,0,0.07);border-top:1px solid #e2e8f0">
          ${bodyHTML}
        </div>
      </div>`;
  }
}

// ─── Conceptos del período (editable por admin) ───
function renderConceptosAdmin(docId){
  const conceptos=DB.conceptosPeriodo
    .filter(c=>c.docenteId===docId)
    .sort((a,b)=>b.ciclo.localeCompare(a.ciclo)||b.fecha.localeCompare(a.fecha));
  const cicloActual=new Date().getFullYear().toString();

  const TIPO_COLOR={
    'Concepto Anual':'#1a3a5c','Observación':'#854d0e','Distinción':'#166534',
    'Sanción':'#991b1b','Nota administrativa':'#475569',
  };
  const CALIF_COLOR={
    'Muy Bueno':'#166534','Bueno':'#1a3a5c','Regular':'#854d0e',
    'Insatisfactorio':'#991b1b',
  };

  const lista=conceptos.length?conceptos.map(c=>`
    <div style="background:#fff;border:1.5px solid ${c.firmado?'#bbf7d0':'#e2e8f0'};border-left:4px solid ${TIPO_COLOR[c.tipo]||'#475569'};border-radius:10px;padding:14px 16px;margin-bottom:10px">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;margin-bottom:8px">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <span style="font-weight:800;font-size:14px;color:#334155">${c.tipo}</span>
            ${c.calificacion?`<span style="background:${CALIF_COLOR[c.calificacion]||'#475569'}22;color:${CALIF_COLOR[c.calificacion]||'#475569'};border:1px solid ${CALIF_COLOR[c.calificacion]||'#475569'}44;padding:2px 10px;border-radius:12px;font-size:12px;font-weight:700">${c.calificacion}</span>`:''}
            <span style="background:#f1f5f9;color:#475569;padding:2px 8px;border-radius:8px;font-size:12px;font-weight:600">Ciclo ${c.ciclo}</span>
            ${c.firmado?'<span class="badge badge-green" style="font-size:10px">✓ Firmado</span>':'<span class="badge badge-yellow" style="font-size:10px">Borrador</span>'}
          </div>
          <div style="font-size:11px;color:#94a3b8;margin-top:4px">${fmtDate(c.fecha)} · Registrado por: ${c.registradoPor}</div>
        </div>
        <button class="btn btn-danger btn-sm" onclick="eliminarConcepto(${c.id},${docId})">🗑</button>
      </div>
      <div style="font-size:13px;color:#475569;line-height:1.6;padding:8px 10px;background:#f8fafc;border-radius:6px">${c.texto}</div>
    </div>`).join('')
    :'<div style="color:#94a3b8;font-size:13px;padding:20px;text-align:center;background:#f8fafc;border-radius:8px;margin-bottom:14px">Sin conceptos registrados</div>';

  return `
    <div style="margin-bottom:18px">
      ${lista}
    </div>
    <div style="background:#f0f9ff;border:1.5px solid #7dd3fc;border-radius:12px;padding:18px">
      <div style="font-size:13px;font-weight:800;color:#0369a1;margin-bottom:14px">➕ Agregar concepto del período</div>
      <div class="form-grid-3">
        <div>${formGroup('Ciclo lectivo',selectH('fc-ciclo',[cicloActual,...['2024','2023','2022'].filter(y=>y!==cicloActual)].map(y=>`<option value="${y}">${y}</option>`).join('')))}</div>
        <div>${formGroup('Tipo',selectH('fc-tipo',['Concepto Anual','Observación','Distinción','Sanción','Nota administrativa'].map(t=>`<option value="${t}">${t}</option>`).join('')))}</div>
        <div>${formGroup('Calificación',selectH('fc-calif',['<option value="">— Solo para Concepto Anual —</option>','Muy Bueno','Bueno','Regular','Insatisfactorio'].map(c=>typeof c==='string'&&c.startsWith('<')?c:`<option value="${c}">${c}</option>`).join('')))}</div>
      </div>
      ${formGroup('Descripción / texto del concepto',`<textarea id="fc-texto" class="form-input" style="min-height:90px" placeholder="Describí el concepto, observación o distinción correspondiente al período..."></textarea>`)}
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;font-weight:600;color:#475569">
          <input type="checkbox" id="fc-firmado" style="width:16px;height:16px;accent-color:#1a5c3a">
          Marcar como firmado / definitivo
        </label>
      </div>
      <div class="form-actions" style="margin-top:0">
        <button class="btn btn-ghost" onclick="closeModal()">Cerrar</button>
        <button class="btn btn-primary" onclick="guardarConcepto(${docId})">💾 Guardar concepto</button>
      </div>
    </div>`;
}

function guardarConcepto(docId){
  const texto=document.getElementById('fc-texto')?.value?.trim();
  if(!texto){alert('Ingresá el texto del concepto');return;}
  DB.conceptosPeriodo.push({
    id:uid(), docenteId:docId,
    ciclo:document.getElementById('fc-ciclo')?.value||new Date().getFullYear().toString(),
    tipo:document.getElementById('fc-tipo')?.value||'Nota administrativa',
    calificacion:document.getElementById('fc-calif')?.value||'',
    texto,
    fecha:new Date().toISOString().split('T')[0],
    registradoPor:currentUser.usuario,
    firmado:document.getElementById('fc-firmado')?.checked||false,
  });
  // Toast
  const t=document.createElement('div');
  t.innerHTML='✅ Concepto guardado correctamente';
  t.style.cssText='position:fixed;bottom:24px;right:24px;background:#1a3a5c;color:#fff;padding:12px 20px;border-radius:10px;font-size:14px;font-weight:600;z-index:9999;box-shadow:0 4px 20px rgba(0,0,0,0.2)';
  document.body.appendChild(t);
  setTimeout(()=>t.remove(),2500);
  // Recargar pestaña
  document.getElementById('legajo-admin-body').innerHTML=renderConceptosAdmin(docId);
}

function eliminarConcepto(conceptoId, docId){
  if(!confirm('¿Eliminar este concepto del legajo?')) return;
  DB.conceptosPeriodo=DB.conceptosPeriodo.filter(c=>c.id!==conceptoId);
  document.getElementById('legajo-admin-body').innerHTML=renderConceptosAdmin(docId);
}

