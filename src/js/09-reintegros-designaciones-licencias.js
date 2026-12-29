// ══════════════════════════════════════════════════════════════
// REINTEGROS
// ══════════════════════════════════════════════════════════════
function renderReintegros(){
  const pendientes=getReintegrosPendientes();
  const historial=[...DB.reintegros].sort((a,b)=>b.fecha.localeCompare(a.fecha));
  const hoy=new Date().toISOString().split('T')[0];

  let pendHTML='';
  if(!pendientes.length){
    pendHTML=`<div style="background:#f0fdf4;border-radius:12px;padding:28px;text-align:center;color:#166534;font-weight:600;font-size:15px;margin-bottom:20px">
      ✅ No hay reintegros pendientes. Todas las suplencias están vigentes o ya fueron ejecutadas.
    </div>`;
  } else {
    pendHTML=pendientes.map(r=>{
      const suplente=DB.docentes.find(d=>d.id===r.docenteId)||{};
      const titular=r.docenteTitularId?DB.docentes.find(d=>d.id===r.docenteTitularId):null;
      const desigTitular=r.desigTitularId?DB.designaciones.find(d=>d.id===r.desigTitularId):null;
      const dias=Math.floor((new Date()-new Date(r.hasta))/(1000*60*60*24));
      // Licencia relacionada
      const licRel=DB.licencias.find(l=>l.docenteId===r.docenteTitularId&&l.estado==='aprobada'&&l.hasta===r.hasta);
      return `<div style="background:#fff;border-radius:14px;box-shadow:0 2px 12px rgba(0,0,0,0.08);border-left:5px solid #f97316;padding:20px 22px;margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px">
          <div>
            <div style="font-size:11px;color:#94a3b8;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:4px">
              REINTEGRO PENDIENTE — Plaza ${r.nroPlaza}
            </div>
            <div style="font-size:16px;font-weight:800;color:#1a3a5c;margin-bottom:10px">${r.materia} — ${r.curso}</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px 24px;font-size:13px">
              <div>
                <div style="color:#94a3b8;font-size:11px;font-weight:600;margin-bottom:2px">SUPLENTE ACTUAL (${r.caracter})</div>
                <div style="font-weight:700;color:#334155">${suplente.nombre||'—'}</div>
                <div style="color:#64748b;font-size:11px">${suplente.cargo||''}</div>
              </div>
              ${titular?`<div>
                <div style="color:#94a3b8;font-size:11px;font-weight:600;margin-bottom:2px">DOCENTE QUE REGRESA</div>
                <div style="font-weight:700;color:#166534">${titular.nombre}</div>
                <div style="color:#64748b;font-size:11px">${desigTitular?.cargo||'Titular de plaza'}</div>
              </div>`:`<div style="color:#94a3b8;font-size:13px;font-style:italic">Sin titular registrado</div>`}
              <div>
                <div style="color:#94a3b8;font-size:11px;font-weight:600;margin-bottom:2px">PERÍODO SUPLENCIA</div>
                <div style="font-weight:600;color:#334155">${fmtDate(r.desde)} → ${fmtDate(r.hasta)}</div>
              </div>
              <div>
                <div style="color:#94a3b8;font-size:11px;font-weight:600;margin-bottom:2px">VENCIMIENTO</div>
                <div style="font-weight:700;color:#dc2626">${fmtDate(r.hasta)} — <span style="color:#ef4444">hace ${dias} día${dias!==1?'s':''}</span></div>
              </div>
            </div>
            ${licRel?`<div style="margin-top:10px;background:#fef3c7;border-radius:6px;padding:7px 10px;font-size:12px;color:#92400e">
              📋 Licencia relacionada: <strong>${licRel.tipo}</strong> (${licRel.nroExp||'sin exp.'}) — ${fmtDate(licRel.desde)} al ${fmtDate(licRel.hasta)}
            </div>`:''}
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;min-width:140px">
            <button class="btn btn-warning" onclick="confirmarReintegro(${r.id})" style="white-space:nowrap">
              🔄 Ejecutar Reintegro
            </button>
            <button class="btn btn-ghost btn-sm" onclick="verHistorialPlaza('${r.nroPlaza}')">🕓 Ver historial</button>
          </div>
        </div>
      </div>`;
    }).join('');
  }

  // Historial de reintegros ejecutados
  const histHTML=historial.length?`
    <h3 style="font-size:15px;font-weight:700;color:#1a3a5c;margin:0 0 14px">Historial de Reintegros</h3>
    <div class="table-wrap">${tableHTML([
      {key:'nroPlaza',label:'Plaza',render:r=>`<code style="background:#f1f5f9;padding:2px 6px;border-radius:4px;font-size:12px">${r.nroPlaza}</code>`},
      {key:'doc',     label:'Docente reintegrado',render:r=>DB.docentes.find(d=>d.id===r.docenteId)?.nombre||'—'},
      {key:'fecha',   label:'Fecha reintegro',render:r=>fmtDate(r.fecha)},
      {key:'obs',     label:'Observación'},
      {key:'ejec',    label:'Ejecutado por',render:r=>r.ejecutadoPor||'—'},
    ],historial,'Sin reintegros ejecutados')}</div>`:'';

  const pendCount=pendientes.length;
  return `${sectionHeader('Reintegros Docentes')}
    <div class="cards-grid" style="margin-bottom:20px">
      ${cardHTML('Pendientes',pendCount,'🔄','#c2410c',pendCount?'requieren acción':'al día')}
      ${cardHTML('Ejecutados',historial.length,'✅','#1a5c3a','total histórico')}
    </div>
    ${pendHTML}
    ${histHTML}`;
}

function confirmarReintegro(desigSTFId){
  const desig=DB.designaciones.find(d=>d.id===desigSTFId);
  if(!desig) return;
  const suplente=DB.docentes.find(d=>d.id===desig.docenteId)||{};
  const titular=desig.docenteTitularId?DB.docentes.find(d=>d.id===desig.docenteTitularId):null;
  const diasVencido=Math.floor((new Date()-new Date(desig.hasta))/(1000*60*60*24));

  showModal('Confirmar Reintegro',`
    <div style="background:#fff7ed;border:1.5px solid #f97316;border-radius:10px;padding:16px;margin-bottom:18px">
      <div style="font-weight:800;color:#c2410c;font-size:15px;margin-bottom:8px">🔄 Resumen del reintegro</div>
      <div style="font-size:13px;color:#9a3412;display:flex;flex-direction:column;gap:6px">
        <div>📌 <strong>Plaza:</strong> ${desig.nroPlaza} — ${desig.materia} (${desig.curso})</div>
        <div>🚪 <strong>Sale:</strong> ${suplente.nombre||'—'} (${desig.caracter}) — venció el ${fmtDate(desig.hasta)}, hace <strong>${diasVencido} días</strong></div>
        ${titular?`<div>✅ <strong>Regresa:</strong> ${titular.nombre} (Titular de plaza)</div>`:'<div style="color:#854d0e">⚠️  No hay titular registrado — solo se cerrará la suplencia.</div>'}
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">Observaciones del reintegro</label>
      <textarea id="f-obs-reint" class="form-input" style="min-height:70px"
        placeholder="Ej: Reintegro por fin de licencia médica. Acta N°..."></textarea>
    </div>
    ${formGroup('Fecha de reintegro efectivo',inputH('f-fecha-reint','date',new Date().toISOString().split('T')[0]))}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-warning" onclick="ejecutarReintegro(${desigSTFId})">🔄 Confirmar y Ejecutar</button>
    </div>`);
}

function ejecutarReintegro(desigSTFId){
  const desig=DB.designaciones.find(d=>d.id===desigSTFId);
  if(!desig){closeModal();return;}
  const fechaReint=document.getElementById('f-fecha-reint')?.value||new Date().toISOString().split('T')[0];
  const obs=document.getElementById('f-obs-reint')?.value||'Reintegro ejecutado por fin de suplencia.';

  // 1. Cerrar designación del suplente
  desig.estado='inactiva';
  desig.hasta=fechaReint;

  // 2. Si hay designación del titular en estado "licencia", reactivarla
  if(desig.desigTitularId){
    const desigTit=DB.designaciones.find(d=>d.id===desig.desigTitularId);
    if(desigTit){
      desigTit.estado='activa';
      desigTit.hasta=''; // sin vencimiento, cargo titular indefinido
    }
  } else if(desig.docenteTitularId){
    // Buscar cualquier desig del titular en esa plaza en estado licencia
    const desigTit=DB.designaciones.find(d=>
      d.docenteId===desig.docenteTitularId &&
      d.nroPlaza===desig.nroPlaza &&
      d.estado==='licencia'
    );
    if(desigTit){ desigTit.estado='activa'; desigTit.hasta=''; }
  }

  // 3. Si había licencia aprobada del titular, cerrarla
  if(desig.docenteTitularId){
    const licTit=DB.licencias.find(l=>
      l.docenteId===desig.docenteTitularId && l.estado==='aprobada'
    );
    if(licTit) licTit.estado='reintegrado';

    // Actualizar estado del docente titular a activo
    const docTit=DB.docentes.find(d=>d.id===desig.docenteTitularId);
    if(docTit) docTit.estado='activo';
  }

  // 4. Registrar en historial
  DB.reintegros.push({
    id:uid(),
    docenteId:desig.docenteTitularId||desig.docenteId,
    nroPlaza:desig.nroPlaza,
    desigSTFId,
    fecha:fechaReint,
    obs,
    ejecutadoPor:currentUser.usuario,
  });

  // 5. Notificaciones
  const suplente=DB.docentes.find(d=>d.id===desig.docenteId);
  const titular=desig.docenteTitularId?DB.docentes.find(d=>d.id===desig.docenteTitularId):null;
  // Avisar al suplente que su designación terminó
  crearNotificacion(desig.docenteId,'inact_desig',
    'Tu período de suplencia finalizó',
    `Tu designación como ${desig.caracter} en ${desig.materia} — ${desig.curso} (Plaza ${desig.nroPlaza}) finalizó el ${fmtDate(fechaReint)}. ${obs||''}`
  );
  // Avisar al titular que regresa
  if(desig.docenteTitularId){
    crearNotificacion(desig.docenteTitularId,'reintegro',
      '¡Tu reintegro fue procesado! 🔄',
      `Se procesó tu reintegro en ${desig.materia} — ${desig.curso} (Plaza ${desig.nroPlaza}) a partir del ${fmtDate(fechaReint)}. Tu designación titular fue reactivada. ${obs||''}`
    );
  }

  closeModal();

  // Toast
  const toast=document.createElement('div');
  toast.innerHTML=`✅ Reintegro ejecutado correctamente`;
  toast.style.cssText='position:fixed;bottom:24px;right:24px;background:#166534;color:#fff;padding:12px 20px;border-radius:10px;font-size:14px;font-weight:600;z-index:9999;box-shadow:0 4px 20px rgba(0,0,0,0.2)';
  document.body.appendChild(toast);
  setTimeout(()=>toast.remove(),3000);

  navigate('reintegros');
}

// ─── HISTORIAL DE PLAZA ───
function verHistorialPlaza(nroPlaza, institucionId){
  try{ checkDesignacionesVencidas(); }catch(e){}
  const data = (institucionId!=null && INST_DATA[institucionId]) ? INST_DATA[institucionId] : DB;
  // Todas las designaciones para esta plaza, orden cronológico (más antigua primero)
  // Las designaciones anuladas o rechazadas no forman parte del historial.
  const hist = data.designaciones
    .filter(d => d.nroPlaza === nroPlaza && !['anulada','rechazada'].includes(d.estado))
    .sort((a,b) => a.desde.localeCompare(b.desde));

  const situacionLabel = {
    'Cargo Vacante':'SUP. CARGO VACANTE',
    'Interino':'INTERINO/A',
    'STF':'SUP. TER. F. ART 80',
  };
  const situacionColor = {
    'Cargo Vacante':'#1e40af',
    'Interino':'#854d0e',
    'STF':'#6d28d9',
  };

  let rows = '';
  let ultimaModif = '';
  // Licencias cargadas en OTRAS instituciones que tienen asociada esta plaza
  // (p. ej. la otra escuela del agente cargó la licencia y le agregó esta plaza).
  const plazaObjH = (data.plazas||[]).find(p=>p.nroPlaza===nroPlaza);
  const licsExternas = [];
  if(plazaObjH){
    Object.keys(INST_DATA).forEach(k=>{
      if(INST_DATA[k]===data) return;
      const instK=INSTITUCIONES.find(i=>String(i.id)===String(k));
      (INST_DATA[k].licencias||[]).forEach(l=>{
        if(l.estado!=='anulada' && getPlazaIds(l).includes(plazaObjH.id))
          licsExternas.push({...l, _instNombre:instK?instK.nombre:`Institución ${k}`});
      });
    });
  }
  const seSolapa=(l,des)=> (l.desde||'') <= (des.hasta||'9999-12-31') && (l.hasta||l.desde||'') >= (des.desde||'');
  hist.forEach((des, idx) => {
    const doc = data.docentes.find(d => d.id === des.docenteId) || {};
    const lics = data.licencias.filter(l => l.estado!=='anulada' && l.docenteId === des.docenteId
      && l.desde >= des.desde
      && (!des.hasta || l.hasta <= des.hasta || l.desde <= des.hasta))
      .concat(licsExternas.filter(l=>seSolapa(l,des)))
      .sort((a,b)=>(a.desde||'').localeCompare(b.desde||''));
    const esActual = des.estado === 'activa';
    // Color de fila según estado: Normal (activa sin licencia)=verde, con licencia=naranja, baja=amarillo
    let rowBg = '#fff', rowLabel='';
    if(esActual && !lics.some(l=>l.estado==='aprobada')){ rowBg='#f0fdf4'; rowLabel='NORMAL'; }
    else if(lics.length){ rowBg='#fff7ed'; rowLabel='LICENCIA'; }
    else { rowBg='#fefce8'; rowLabel='BAJA'; }
    const sitLabel = situacionLabel[des.caracter] || des.caracter;
    const sitColor = situacionColor[des.caracter] || '#475569';

    // Rastreo de la fecha de modificación más reciente relacionada a esta plaza
    [des.desde, des.hasta, ...lics.map(l=>l.desde), ...lics.map(l=>l.hasta)].forEach(f=>{
      if(f && (!ultimaModif || f > ultimaModif)) ultimaModif = f;
    });

    // Fila principal del agente
    rows += `
    <tr style="background:${rowBg};border-bottom:2px solid #e2e8f0">
      <td style="padding:10px 12px;vertical-align:top">
        <div style="font-weight:800;color:#1a3a5c;font-size:13px">${doc.nombre || '—'}</div>
        ${rowLabel ? `<span class="badge" style="margin-top:4px;font-size:10px;background:${esActual?'#16a34a':'#b45309'};color:#fff">${rowLabel}</span>` : ''}
      </td>
      <td style="padding:10px 12px;vertical-align:top;text-align:center">
        <div style="font-size:11px;color:#475569;font-weight:600">${doc.dni || '—'}</div>
        <div style="font-size:10px;color:#94a3b8;margin-top:2px">${doc.sexo==='M'?'Masculino':doc.sexo==='F'?'Femenino':'—'}</div>
      </td>
      <td style="padding:10px 12px;vertical-align:top;text-align:center">
        <span style="display:inline-block;background:${sitColor}22;color:${sitColor};border:1px solid ${sitColor}44;
          border-radius:6px;padding:4px 8px;font-size:11px;font-weight:700;line-height:1.3;text-align:center">
          ${sitLabel}
        </span>
      </td>
      <td style="padding:10px 12px;vertical-align:top;text-align:center">
        <div style="font-size:13px;font-weight:600;color:#334155">${fmtDate(des.desde)}</div>
      </td>
      <td style="padding:10px 12px;vertical-align:top;text-align:center">
        <div style="font-size:13px;font-weight:600;color:${des.hasta?'#991b1b':'#94a3b8'}">${des.hasta ? fmtDate(des.hasta) : 'Sin venc.'}</div>
      </td>
      <td style="padding:10px 12px;vertical-align:top;text-align:center">
        ${badge(des.estado)}
      </td>
      <td style="padding:10px 12px;vertical-align:top;text-align:center">
        ${badgeCaracter(des.caracter)}
      </td>
    </tr>`;

    // Sub-tabla de licencias si las hay
    if(lics.length){
      rows += `
      <tr style="background:${rowBg}">
        <td colspan="7" style="padding:0 12px 12px 32px">
          <div style="border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.05)">
            <div style="background:#f1f5f9;padding:7px 14px;font-size:11px;font-weight:800;color:#475569;text-transform:uppercase;letter-spacing:0.5px;border-bottom:1px solid #e2e8f0">
              📋 Licencias durante esta designación (${lics.length})
            </div>
            <table style="width:100%;border-collapse:collapse;font-size:12px">
              <thead>
                <tr style="background:#f8fafc">
                  <th style="padding:6px 12px;text-align:left;color:#64748b;font-weight:700;font-size:11px;border-bottom:1px solid #e2e8f0">[SS]</th>
                  <th style="padding:6px 12px;text-align:center;color:#64748b;font-weight:700;font-size:11px;border-bottom:1px solid #e2e8f0">Fecha Desde</th>
                  <th style="padding:6px 12px;text-align:center;color:#64748b;font-weight:700;font-size:11px;border-bottom:1px solid #e2e8f0">Fecha Hasta</th>
                  <th style="padding:6px 12px;text-align:left;color:#64748b;font-weight:700;font-size:11px;border-bottom:1px solid #e2e8f0">Tipo</th>
                  <th style="padding:6px 12px;text-align:left;color:#64748b;font-weight:700;font-size:11px;border-bottom:1px solid #e2e8f0">N°</th>
                  <th style="padding:6px 12px;text-align:center;color:#64748b;font-weight:700;font-size:11px;border-bottom:1px solid #e2e8f0">Estado</th>
                  <th style="padding:6px 12px;text-align:center;color:#64748b;font-weight:700;font-size:11px;border-bottom:1px solid #e2e8f0">Fecha Modif.</th>
                </tr>
              </thead>
              <tbody>
                ${lics.map((l,li)=>`
                <tr style="background:${li%2===0?'#fff':'#fafbfc'};border-bottom:1px solid #f1f5f9">
                  <td style="padding:7px 12px;font-family:monospace;font-size:11px;color:#334155;font-weight:600">[SS: ${l.ss||l.id.toString().padStart(8,'0')}]</td>
                  <td style="padding:7px 12px;text-align:center;color:#334155">${fmtDate(l.desde)}</td>
                  <td style="padding:7px 12px;text-align:center;color:#334155">${fmtDate(l.hasta)}</td>
                  <td style="padding:7px 12px;color:#334155">${l.motivo||l.tipo}</td>
                  <td style="padding:7px 12px;font-size:11px;color:#6d28d9;font-weight:600">${l.nroExp||'—'}</td>
                  <td style="padding:7px 12px;text-align:center">${badge(l.estado)}</td>
                  <td style="padding:7px 12px;text-align:center;color:#94a3b8;font-size:11px">${l.fechaModif||fmtDate(l.hasta||l.desde)}</td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </td>
      </tr>`;
    }
  });

  const materia = hist[0]?.materia || '—';
  const curso   = hist[0]?.curso   || '—';
  const plaza = data.plazas?.find(p=>p.nroPlaza===nroPlaza);
  // Establecimiento al que pertenece la plaza (no el que está abierto).
  let instIdPlaza = (institucionId!=null && INST_DATA[institucionId]) ? institucionId : null;
  if(instIdPlaza==null){ const k=Object.keys(INST_DATA).find(k=>INST_DATA[k]===data); if(k!=null) instIdPlaza=k; }
  const inst = (instIdPlaza!=null && (INSTITUCIONES||[]).find(i=>String(i.id)===String(instIdPlaza))) || getInstUser() || instActual();
  if(plaza){
    [plaza.fechaCreacion, plaza.fechaCierre].forEach(f=>{
      if(f && (!ultimaModif || f > ultimaModif)) ultimaModif = f;
    });
  }

  const mc = document.querySelector('.main-content');
  if(!mc) return;
  mc.scrollTop = 0;
  mc.innerHTML = `
    <div style="width:100%">
      <!-- Header -->
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:20px;flex-wrap:wrap">
        <button class="btn btn-ghost btn-sm" onclick="_volverDeHistorialPlaza()">← Volver</button>
        <h2 style="font-size:19px;color:#1a3a5c;font-weight:800;margin:0;flex:1">
          🕓 Historial de Plaza
        </h2>
      </div>

      <!-- Panel de información de la plaza -->
      <div style="background:#fff;border-radius:12px;box-shadow:0 2px 10px rgba(0,0,0,0.07);overflow:hidden;margin-bottom:20px">
        <div style="background:#1a3a5c;color:#fff;padding:10px 16px;font-weight:800;font-size:13px;letter-spacing:0.3px">
          DATOS DE LA PLAZA
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:13px">
          <tbody>
            <tr>
              <td style="padding:9px 16px;width:220px;color:#64748b;font-weight:700;background:#f8fafc;border-bottom:1px solid #f1f5f9">Plaza</td>
              <td style="padding:9px 16px;border-bottom:1px solid #f1f5f9"><code style="background:#dbeafe;color:#1e40af;padding:3px 10px;border-radius:6px;font-weight:700;cursor:pointer" onclick="verHistorialPlaza('${nroPlaza}'${institucionId!=null?`, ${institucionId}`:''})" title="Recargar historial de esta plaza">${nroPlaza}</code></td>
              <td style="padding:9px 16px;width:220px;color:#64748b;font-weight:700;background:#f8fafc;border-bottom:1px solid #f1f5f9">Establecimiento Educativo</td>
              <td style="padding:9px 16px;border-bottom:1px solid #f1f5f9">${inst ? `${inst.nombre}${inst.cue?` (CUE ${inst.cue})`:''}` : '—'}</td>
            </tr>
            <tr>
              <td style="padding:9px 16px;color:#64748b;font-weight:700;background:#f8fafc;border-bottom:1px solid #f1f5f9">Horas</td>
              <td style="padding:9px 16px;border-bottom:1px solid #f1f5f9">${plaza ? plaza.horasCatedra : '—'}</td>
              <td style="padding:9px 16px;color:#64748b;font-weight:700;background:#f8fafc;border-bottom:1px solid #f1f5f9">Materia</td>
              <td style="padding:9px 16px;border-bottom:1px solid #f1f5f9">${materia}</td>
            </tr>
            <tr>
              <td style="padding:9px 16px;color:#64748b;font-weight:700;background:#f8fafc;border-bottom:1px solid #f1f5f9">Fecha de Creación</td>
              <td style="padding:9px 16px;border-bottom:1px solid #f1f5f9">${plaza ? fmtDate(plaza.fechaCreacion) : '—'}</td>
              <td style="padding:9px 16px;color:#64748b;font-weight:700;background:#f8fafc;border-bottom:1px solid #f1f5f9">Fecha de Cierre</td>
              <td style="padding:9px 16px;border-bottom:1px solid #f1f5f9">${plaza && plaza.fechaCierre ? fmtDate(plaza.fechaCierre) : 'Sin cierre'}</td>
            </tr>
            <tr>
              <td style="padding:9px 16px;color:#64748b;font-weight:700;background:#f8fafc;border-bottom:1px solid #f1f5f9">División</td>
              <td style="padding:9px 16px;border-bottom:1px solid #f1f5f9">${curso}</td>
              <td style="padding:9px 16px;color:#64748b;font-weight:700;background:#f8fafc;border-bottom:1px solid #f1f5f9">Turno</td>
              <td style="padding:9px 16px;border-bottom:1px solid #f1f5f9">${plaza ? plaza.turno : '—'}</td>
            </tr>
            <tr>
              <td style="padding:9px 16px;color:#64748b;font-weight:700;background:#f8fafc;border-bottom:1px solid #f1f5f9">Observaciones</td>
              <td style="padding:9px 16px;border-bottom:1px solid #f1f5f9">${plaza && plaza.obs ? plaza.obs : '—'}</td>
              <td style="padding:9px 16px;color:#64748b;font-weight:700;background:#f8fafc;border-bottom:1px solid #f1f5f9">Última Modif. Plaza</td>
              <td style="padding:9px 16px;border-bottom:1px solid #f1f5f9">${ultimaModif ? fmtDate(ultimaModif) : '—'}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Tabla principal — ancho completo sin restricción -->
      <div style="background:#fff;border-radius:12px;box-shadow:0 2px 10px rgba(0,0,0,0.07);overflow:hidden;overflow-x:auto">
        <table style="width:100%;border-collapse:collapse;font-size:13px">
          <thead>
            <tr style="background:#1a3a5c">
              <th style="padding:12px 14px;text-align:left;color:#fff;font-weight:700;white-space:nowrap">Agente</th>
              <th style="padding:12px 14px;text-align:center;color:#fff;font-weight:700;white-space:nowrap">Doc y Sexo</th>
              <th style="padding:12px 14px;text-align:center;color:#fff;font-weight:700;white-space:nowrap">Situación de Revista</th>
              <th style="padding:12px 14px;text-align:center;color:#fff;font-weight:700;white-space:nowrap">Fecha Designación</th>
              <th style="padding:12px 14px;text-align:center;color:#fff;font-weight:700;white-space:nowrap">Fecha Baja / Término</th>
              <th style="padding:12px 14px;text-align:center;color:#fff;font-weight:700;white-space:nowrap">Estado</th>
              <th style="padding:12px 14px;text-align:center;color:#fff;font-weight:700;white-space:nowrap">Carácter</th>
            </tr>
          </thead>
          <tbody>${rows || '<tr><td colspan="7" class="empty-msg">Sin historial registrado para esta plaza</td></tr>'}</tbody>
        </table>
      </div>

      <div style="margin-top:10px;font-size:11px;color:#94a3b8;text-align:right">
        Las licencias mostradas corresponden al período de cada designación
      </div>
    </div>`;
}

function fmtDate(d){ if(!d) return '—'; const p=d.split('-'); return p.length===3?`${p[2]}/${p[1]}/${p[0]}`:d; }

// Fecha de la PRIMERA designación del agente (en cualquier institución, hallado
// por DNI/CUIL). La antigüedad docente se cuenta desde ahí; si no tiene
// designaciones cargadas, se usa la fecha de ingreso registrada.
// Antigüedad docente según las fechas de las designaciones del agente (en
// todas las instituciones, por DNI/CUIL): se suman los períodos designados,
// sin contar dos veces los días en que tuvo más de una designación a la vez.
// «corte» limita el cálculo a una fecha (p. ej. inicio de una licencia).
// Nivel educativo de una institución (para la antigüedad por nivel).
function nivelDeInstitucion(instId){
  const i=(INSTITUCIONES||[]).find(x=>String(x.id)===String(instId))||{};
  const t=((i.nivel||'')+' '+(i.nombre||'')+' '+(i.tipo||'')).toUpperCase();
  if(/INICIAL|JARD[IÍ]N/.test(t)) return 'Inicial';
  if(/PRIMARI/.test(t)) return 'Primario';
  if(/SUPERIOR|TERCIARI|PROFESORADO/.test(t)) return 'Superior';
  return 'Secundario';
}
function periodosDesignacionAgente(persona, corte, opts){
  if(!persona) return [];
  opts=opts||{};
  const nz=v=>String(v||'').replace(/\D/g,'');
  const dni=nz(persona.dni), cuil=nz(persona.cuil);
  const hoy=new Date().toISOString().split('T')[0], tope=(corte&&corte<hoy)?corte:hoy;
  const ok=d=>d&&d.desde&&!['rechazada','anulada','pendiente'].includes(d.estado);
  const per=[];
  const considerar=(data,esMisma)=>{
    (data.designaciones||[]).forEach(d=>{
      if(!ok(d)) return;
      let es=esMisma&&d.docenteId===persona.id;
      if(!es){ const dc=(data.docentes||[]).find(x=>x.id===d.docenteId); es=!!(dc&&((dni&&nz(dc.dni)===dni)||(cuil&&nz(dc.cuil)===cuil))); }
      if(!es) return;
      let ini=String(d.desde).slice(0,10); let fin=String(d.hasta||'').slice(0,10)||tope;
      if(opts.desde&&ini<opts.desde) ini=opts.desde;
      if(fin>tope) fin=tope;
      if(ini<=fin) per.push([ini,fin]);
    });
  };
  try{
    Object.keys(INST_DATA).forEach(k=>{ if(opts.nivel&&nivelDeInstitucion(k)!==opts.nivel) return; considerar(INST_DATA[k],INST_DATA[k]===DB); });
    if(!Object.values(INST_DATA).includes(DB)&&(!opts.nivel||nivelDeInstitucion(currentInstitucionId)===opts.nivel)) considerar(DB,true);
  }catch(e){}
  per.sort((a,b)=>a[0].localeCompare(b[0]));
  const unidos=[];
  const diaSig=f=>{ const x=new Date(f+'T00:00:00'); x.setDate(x.getDate()+1); return x.toISOString().slice(0,10); };
  per.forEach(([a,b])=>{ const u=unidos[unidos.length-1]; if(u&&a<=diaSig(u[1])){ if(b>u[1]) u[1]=b; } else unidos.push([a,b]); });
  return unidos;
}
// Antigüedad para concurso por nivel: la certificada que cargó el
// Administrador («al» una fecha) más los días de designaciones de ese nivel
// posteriores a esa fecha; si no hay certificada, las designaciones del nivel.
// No modifica la antigüedad docente total.
function antigPorNivel(persona, nivel, corte){
  const c=((persona&&persona.antiguedad&&persona.antiguedad.porNivel)||{})[nivel];
  const sumaPer=per=>per.reduce((acc,[a,b])=>sumarAntig(acc,calcAntig(a,b)),{años:0,meses:0,dias:0});
  if(c&&(c.años||c.meses||c.dias)){
    let desde='';
    if(c.al){ const x=new Date(String(c.al).slice(0,10)+'T00:00:00'); x.setDate(x.getDate()+1); desde=x.toISOString().slice(0,10); }
    const extra=desde?sumaPer(periodosDesignacionAgente(persona,corte,{nivel,desde})):{años:0,meses:0,dias:0};
    return sumarAntig({años:c.años||0,meses:c.meses||0,dias:c.dias||0},extra);
  }
  return sumaPer(periodosDesignacionAgente(persona,corte,{nivel}));
}
function antigDocente(persona, corte){
  const per=periodosDesignacionAgente(persona, corte);
  if(!per.length){ const f=fechaPrimeraDesignacion(persona); return f?calcAntig(f,corte):{años:0,meses:0,dias:0}; }
  return per.reduce((acc,[a,b])=>sumarAntig(acc,calcAntig(a,b)),{años:0,meses:0,dias:0});
}
function fechaPrimeraDesignacion(persona){
  if(!persona) return '';
  const nz=v=>String(v||'').replace(/\D/g,'');
  const dni=nz(persona.dni), cuil=nz(persona.cuil);
  let min='';
  const ok=d=>d&&d.desde&&!['rechazada','anulada','pendiente'].includes(d.estado);
  const considerar=(data,esMisma)=>{
    (data.designaciones||[]).forEach(d=>{
      if(!ok(d)) return;
      let es=false;
      if(esMisma && d.docenteId===persona.id) es=true;
      else{
        const dc=(data.docentes||[]).find(x=>x.id===d.docenteId);
        if(dc && ((dni&&nz(dc.dni)===dni)||(cuil&&nz(dc.cuil)===cuil))) es=true;
      }
      if(es && (!min||d.desde<min)) min=d.desde;
    });
  };
  try{
    Object.keys(INST_DATA).forEach(k=>considerar(INST_DATA[k],INST_DATA[k]===DB));
    if(!Object.values(INST_DATA).includes(DB)) considerar(DB,true);
  }catch(e){}
  return min || persona.fechaIngreso || (persona.antiguedad&&persona.antiguedad.docente&&persona.antiguedad.docente.desde) || '';
}

// ─── ANTIGUEDAD helpers ───────────────────────────────────────────────────────
// Calcula años/meses/días entre dos fechas (ISO strings)
// Antigüedad al estilo de la liquidación docente: meses de 30 días (año de
// 360), contando el día de inicio y el de fin. Los días van de 1 a 30, así
// del 11/04/2022 al 10/12/2026 da «4 años 7 meses 30 días».
function antigDias(desde, hasta){
  if(!desde) return 0;
  const p=f=>{ const [y,m,d]=String(f).slice(0,10).split('-').map(Number); return {y,m,d:Math.min(d,30)}; };
  const s=p(desde), e=p(hasta||new Date().toISOString().slice(0,10));
  if(!s.y||!e.y) return 0;
  const t=(e.y-s.y)*360+(e.m-s.m)*30+(e.d-s.d)+1;
  return Math.max(0,t);
}
function diasAAntig(t){
  t=Math.max(0,Math.round(t||0));
  if(!t) return {años:0,meses:0,dias:0};
  let años=Math.floor(t/360), r=t%360, meses=Math.floor(r/30), dias=r%30;
  if(dias===0){ dias=30; meses--; if(meses<0){ meses=11; años--; } }
  return {años,meses,dias};
}
function antigADias(a){ return (a&&((a.años||0)*360+(a.meses||0)*30+(a.dias||0)))||0; }
function calcAntig(desde, hasta){ return diasAAntig(antigDias(desde, hasta)); }
function sumarAntig(a, b){ return diasAAntig(antigADias(a)+antigADias(b)); }
// Formatea un registro como "AA años MM meses DD días"
function fmtAntig(r){ return `${String(r.años||0).padStart(2,'0')}a ${String(r.meses||0).padStart(2,'0')}m ${String(r.dias||0).padStart(2,'0')}d`; }

// Al elegir una plaza en el desplegable de "Nueva Designación", completa
// automáticamente Materia / Espacio curricular, Curso y Horas semanales.
// Busca un/a docente por DNI (en el registro de esta institución, entre los usuarios
// nuevos pendientes de vinculación, o en otra institución) y preselecciona el resultado
// en el desplegable de "Docente designado/a".
function buscarDocentePorDNI(){
  const dniBuscado=(document.getElementById('f-doc-dni-buscar')?.value||'').trim().replace(/\./g,'');
  const resDiv=document.getElementById('f-doc-dni-resultado');
  const selDoc=document.getElementById('f-doc');
  if(!dniBuscado){ if(resDiv) resDiv.innerHTML='<span style="color:#991b1b">Ingresá un DNI para buscar.</span>'; return; }

  const encontrado=DB.docentes.find(d=>(d.dni||'').replace(/\./g,'')===dniBuscado);
  if(encontrado){
    if(selDoc) selDoc.value=String(encontrado.id);
    if(resDiv) resDiv.innerHTML=`<span style="color:#166534">✓ Encontrado en esta institución: <strong>${encontrado.nombre}</strong>.</span>`;
    return;
  }

  // Antes esto sólo buscaba entre usuarios con rol 'docente' pendientes de vinculación.
  // Ahora busca entre TODOS los usuarios del sistema (cualquier rol: preceptor,
  // secretario, director, etc.) que todavía no tengan legajo docente, para poder
  // designar directamente a alguien que ya tiene una cuenta creada por otro motivo,
  // sin perder su rol/acceso actual.
  const pendiente = USUARIOS.find(u=>
    !u.docenteId && u.estado!=='inactivo' &&
    u.datosPersonales && (u.datosPersonales.dni||'').replace(/\./g,'')===dniBuscado
  );
  if(pendiente){
    const valorOpcion = 'nuevo:'+pendiente.id;
    // Si el usuario encontrado no es de rol 'docente', puede que la opción no
    // exista todavía en el desplegable (que sólo listaba pendientes de rol
    // docente) — la agregamos dinámicamente, igual que se hace para el caso
    // de "otra institución" más abajo.
    if(selDoc && !selDoc.querySelector(`option[value="${valorOpcion}"]`)){
      const opt=document.createElement('option');
      opt.value=valorOpcion;
      opt.textContent=`${pendiente.datosPersonales.apellido||''}, ${pendiente.datosPersonales.nombres||pendiente.nombre} — @${pendiente.usuario}${pendiente.rol!=='docente'?` (actualmente ${ROL_LABEL[pendiente.rol]||pendiente.rol})`:''}`;
      selDoc.appendChild(opt);
    }
    if(selDoc) selDoc.value=valorOpcion;
    if(resDiv) resDiv.innerHTML = pendiente.rol==='docente'
      ? `<span style="color:#0369a1">🆕 ${pendiente.datosPersonales.apellido||''}, ${pendiente.datosPersonales.nombres||pendiente.nombre} es un usuario sin institución vinculada todavía. Se preseleccionó automáticamente — al guardar se le crea el legajo docente y su cuenta queda vinculada a esta institución, con todos los módulos del rol Docente habilitados.</span>`
      : `<span style="color:#0369a1">✓ ${pendiente.datosPersonales.apellido||''}, ${pendiente.datosPersonales.nombres||pendiente.nombre} ya tiene una cuenta como <strong>${ROL_LABEL[pendiente.rol]||pendiente.rol}</strong> (@${pendiente.usuario}). Se preseleccionó — al guardar se le crea también el legajo docente y se le habilitan los módulos de Docente, sin perder su rol actual.</span>`;
    return;
  }

  let otraInst=null, otroDoc=null;
  for(const key of Object.keys(INST_DATA)){
    if(parseInt(key)===currentInstitucionId) continue;
    const data=INST_DATA[key];
    if(!data||!data.docentes) continue;
    const d=data.docentes.find(x=>(x.dni||'').replace(/\./g,'')===dniBuscado);
    if(d){ otraInst=parseInt(key); otroDoc=d; break; }
  }
  if(otroDoc){
    const inst=INSTITUCIONES.find(i=>i.id===otraInst);
    const usuarioVinc=usuarioVinculadoADocente(otroDoc.id, otraInst);
    if(usuarioVinc){
      // Ya tiene cuenta de usuario: se puede designar acá también (multi-institución)
      const valorOpcion=`otra:${otraInst}:${otroDoc.id}`;
      if(selDoc && !selDoc.querySelector(`option[value="${valorOpcion}"]`)){
        const opt=document.createElement('option');
        opt.value=valorOpcion;
        opt.textContent=`${otroDoc.nombre} — DNI ${otroDoc.dni} (@${usuarioVinc.usuario}, de ${inst?inst.nombre:'otra institución'})`;
        selDoc.appendChild(opt);
      }
      if(selDoc) selDoc.value=valorOpcion;
      if(resDiv) resDiv.innerHTML=`<span style="color:#0369a1">✓ ${otroDoc.nombre} (DNI ${dniBuscado}) ya tiene cuenta de usuario (@${usuarioVinc.usuario}), vinculada a ${inst?inst.nombre:'otra institución'}. Se preseleccionó — al guardar se le crea el legajo también en esta institución y su cuenta queda vinculada a ambas.</span>`;
      return;
    }
    if(resDiv) resDiv.innerHTML=`<span style="color:#92400e">⚠️ Ese DNI corresponde a <strong>${otroDoc.nombre}</strong>, ya vinculado/a a otra institución (${inst?inst.nombre:'—'}), pero todavía no tiene una cuenta de usuario creada. Pedile al Administrador que le cree un usuario primero, o gestioná la designación manualmente desde esa institución.</span>`;
    return;
  }

  if(resDiv) resDiv.innerHTML=`<span style="color:#991b1b">No se encontró ningún/a docente ni usuario con ese DNI. Verificá el número, o cargalo/a primero desde Usuarios → Nuevo Usuario.</span>`;
}
function actualizarCamposDesigDesdePlaza(){
  const pl=DB.plazas.find(p=>p.nroPlaza===v('f-plaza'));
  if(!pl) return;
  const elMateria=document.getElementById('f-materia');
  const elCurso=document.getElementById('f-curso');
  const elHoras=document.getElementById('f-horas');
  if(elMateria) elMateria.value=pl.materia||'';
  if(elCurso) elCurso.value=pl.curso||'';
  if(elHoras) elHoras.value=pl.horasCatedra||0;
}
// Cargos administrativos (Director/a, Vice Director/a, Secretario/a): no están a cargo
// de un curso/división específico, así que el campo Curso deja de ser obligatorio y
// se preselecciona en "No aplica".
const CARGOS_SIN_CURSO_OBLIGATORIO = ['Director/a','Vice Director/a','Secretario/a'];
function actualizarCursoSegunCargo(){
  const cargo = v('f-cargo');
  const esAdmin = CARGOS_SIN_CURSO_OBLIGATORIO.includes(cargo);
  const selCurso = document.getElementById('f-curso');
  const cont = document.getElementById('fg-curso');
  if(selCurso && esAdmin) selCurso.value='';
  if(cont){
    const label = cont.querySelector('.form-label');
    if(label) label.innerHTML = 'Curso' + (esAdmin ? '' : '<span style="color:#ef4444"> *</span>');
  }
}
function openDesig(plazaId){
  const plazaPref = plazaId ? DB.plazas.find(p=>p.id===plazaId) : null;
  const docOpts=DB.docentes.filter(d=>d.estado==='activo'||d.estado==='licencia').map(d=>`<option value="${d.id}">${d.nombre}${d.dni?' — DNI '+d.dni:''}${d.estado==='licencia'?' (en licencia)':''}</option>`).join('')
    + (usuariosPendientesVinculacion('docente').length
      ? `<optgroup label="🆕 Usuarios nuevos (sin legajo docente todavía)">`+
        usuariosPendientesVinculacion('docente').map(u=>`<option value="nuevo:${u.id}">${u.datosPersonales.apellido||''}, ${u.datosPersonales.nombres||u.nombre} — DNI ${u.datosPersonales.dni||'sin DNI'} (@${u.usuario})</option>`).join('')+
        `</optgroup>`
      : '');
  const cursoOpts=`<option value="">— No aplica (cargo administrativo) —</option>`+DB.cursos.map(c=>`<option value="${c.nombre}"${plazaPref&&c.nombre===plazaPref.curso?' selected':''}>${c.nombre}</option>`).join('');
  const carOpts=CARACTERES.map(c=>`<option value="${c}">${c}</option>`).join('');
  // Para el titular: docentes en estado activo o licencia (titulares de plaza)
  const titularOpts=`<option value="">— No aplica (Cargo Vacante) —</option>`+
    DB.docentes.map(d=>`<option value="${d.id}">${d.nombre}${d.estado==='licencia'?' ↩ en licencia':''}</option>`).join('');
  // Designaciones en estado licencia (para vincular)
  const desigTitOpts=`<option value="">— Sin designación de referencia —</option>`+
    DB.designaciones.filter(d=>d.estado==='licencia').map(d=>{
      const doc=DB.docentes.find(x=>x.id===d.docenteId);
      return `<option value="${d.id}">[${d.nroPlaza}] ${doc?.nombre||'—'} — ${d.materia}</option>`;
    }).join('');
  // Plazas disponibles para designar: activas, habilitadas y sin ocupante actual
  // (acá aparecen automáticamente las plazas recién aprobadas desde Solicitudes de Plaza)
  const plazasDisp = DB.plazas.filter(p=>p.estado==='activa'&&p.habilitada!==false&&!plazaOcupante(p.nroPlaza));
  const plazaOpts = plazasDisp.map(p=>`<option value="${p.nroPlaza}"${plazaPref&&p.id===plazaPref.id?' selected':''}>[${p.nroPlaza}] ${p.materia} — ${p.turno}${p.curso?' — '+p.curso:''}</option>`).join('');
  const campoPlaza = plazaPref
    ? `<div class="form-group"><label class="form-label">N° de Plaza<span style="color:#ef4444"> *</span></label>
        <input id="f-plaza" type="text" class="form-input" value="${plazaPref.nroPlaza}" readonly style="background:#f1f5f9;color:#334155;font-weight:700">
        <div style="font-size:11px;color:#94a3b8;margin-top:3px">Asignación directa desde el registro de Plazas</div>
      </div>`
    : plazasDisp.length
      ? `${formGroup('N° de Plaza',`<select id="f-plaza" class="form-input" onchange="actualizarCamposDesigDesdePlaza()"><option value="">— Seleccioná una plaza —</option>${plazaOpts}</select>`,true)}
         <div style="font-size:11px;color:#94a3b8;margin-top:-10px;margin-bottom:12px">Sólo se listan plazas activas, habilitadas y sin ocupante (incluye las recién aprobadas desde Solicitudes de Plaza). Al elegir una, se completan Materia, Curso y Horas.</div>`
      : `<div class="alert-warning" style="margin-bottom:14px">⚠️ No hay plazas disponibles para designar (activas, habilitadas y libres). Creá o aprobá una plaza primero.</div>
         ${formGroup('N° de Plaza',inputH('f-plaza','text','','ej: 01-0234'),true)}`;
  showModal(plazaPref?`Asignar Docente — Plaza ${plazaPref.nroPlaza}`:'Nueva Designación',`
    <div class="form-grid-2">
      <div>${campoPlaza}</div>
      <div>${formGroup('Situación de Revista',selectH('f-caracter',carOpts),true)}</div>
    </div>
    ${formGroup('Modalidad de la designación',selectH('f-modalidad',MODALIDADES_DESIG.map(m=>`<option value="${m}">${m}</option>`).join('')),true)}
    ${formGroup('Buscar docente por DNI',`
      <div style="display:flex;gap:8px">
        <input id="f-doc-dni-buscar" type="text" class="form-input" placeholder="Ingresá el DNI (sin puntos)" style="flex:1">
        <button type="button" class="btn btn-ghost" style="border:1px solid #c4b5fd;color:#6d28d9;white-space:nowrap" onclick="buscarDocentePorDNI()">🔍 Buscar</button>
      </div>`)}
    <div id="f-doc-dni-resultado" style="margin-top:-8px;margin-bottom:12px;font-size:12px"></div>
    ${formGroup('Docente designado/a',selectH('f-doc',docOpts),true)}
    <div style="font-size:11px;color:#94a3b8;margin-top:-10px;margin-bottom:12px">💡 Si elegís un "usuario nuevo", se crea su legajo docente automáticamente a partir de los datos que ya cargó, y su cuenta queda vinculada a esta institución. Si el/la docente no tiene ninguna institución vinculada todavía, buscalo/a por DNI arriba.</div>
    ${formGroup('Cargo',`<select id="f-cargo" class="form-input" onchange="actualizarCursoSegunCargo()">${['Profesor/a Titular','Profesor/a Adjunto','Profesor/a Suplente','Preceptor/a','Director/a','Vice Director/a','Secretario/a'].map(v=>`<option value="${v}">${v}</option>`).join('')}</select>`)}
    <div style="font-size:11px;color:#94a3b8;margin-top:-10px;margin-bottom:12px">Al elegir Director/a, Vice Director/a o Secretario/a, el campo Curso deja de ser obligatorio.</div>
    <div class="form-grid-2">
      <div>${formGroup('Materia / Espacio curricular',inputH('f-materia','text',plazaPref?plazaPref.materia:''),true)}</div>
      <div id="fg-curso">${formGroup('Curso',selectH('f-curso',cursoOpts),true)}</div>
    </div>
    <div class="form-grid-3">
      <div>${formGroup('Horas semanales',inputH('f-horas','number',plazaPref?plazaPref.horasCatedra:''))}</div>
      <div>${formGroup('Fecha desde',inputH('f-desde','date',''),true)}</div>
      <div>${formGroup('Fecha hasta',inputH('f-hasta','date',''))}<div style="font-size:11px;color:#94a3b8;margin-top:-10px;margin-bottom:12px">Vacío = sin vencimiento</div></div>
    </div>
    <div style="background:#fff7ed;border-radius:8px;padding:14px;margin-bottom:4px">
      <div style="font-size:12px;font-weight:700;color:#92400e;margin-bottom:10px">🔄 Vinculación de reintegro (para STF / Interino)</div>
      ${formGroup('Docente titular que reemplaza (opcional)',selectH('f-titular',titularOpts))}
      ${formGroup('Designación titular suspendida (opcional)',selectH('f-desig-titular',desigTitOpts))}
      <div style="font-size:11px;color:#94a3b8">Al registrar el reintegro, el sistema retornará automáticamente al docente y cargo seleccionados.</div>
    </div>
    <div style="background:#f8fafc;border-radius:8px;padding:14px;margin-bottom:4px;border-left:4px solid #6d28d9">
      <div style="font-size:12px;font-weight:700;color:#6d28d9;margin-bottom:10px">✍️ Autorización del trámite (Rubro 7)</div>
      ${formGroup('N° de Resolución (opcional)',inputH('f-nro-res','text','','ej: 1234/26'))}
      <div style="font-size:11px;color:#94a3b8;margin-top:-8px">Se registra automáticamente con tu nombre (${currentUser.nombre}) como funcionario/a autorizante.</div>
    </div>
    <div style="background:#f8fafc;border-radius:8px;padding:14px;margin-bottom:4px;border-left:4px solid #92400e">
      <div style="font-size:12px;font-weight:700;color:#92400e;margin-bottom:10px">📎 Documentación adosada al trámite (Rubro 8)</div>
      ${formGroup('Documentación presentada',`<textarea id="f-docs-adjuntos" class="form-input" style="min-height:60px" placeholder="ej: Título habilitante, copia de DNI, foto carnet, antecedentes penales"></textarea>`)}
      <div style="font-size:11px;color:#94a3b8;margin-top:-8px">Dejalo vacío si todavía no se presentó nada.</div>
    </div>
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-success" onclick="saveDesig()">Registrar Designación</button>
    </div>`);
}

function openEditDesig(id){
  if(!puedeGestionarPersonal()){alert('No tenés permisos para editar designaciones.');return;}
  const d=DB.designaciones.find(x=>x.id===id);
  const docOpts=DB.docentes.filter(x=>x.estado==='activo').map(x=>`<option value="${x.id}"${x.id===d.docenteId?' selected':''}>${x.nombre}</option>`).join('');
  const cursoOpts=`<option value="">— No aplica (cargo administrativo) —</option>`+DB.cursos.map(c=>`<option value="${c.nombre}"${c.nombre===d.curso?' selected':''}>${c.nombre}</option>`).join('');
  const carOpts=CARACTERES.map(c=>`<option value="${c}"${c===d.caracter?' selected':''}>${c}</option>`).join('');
  showModal('Editar Designación',`
    <div class="form-grid-2">
      <div>${formGroup('N° de Plaza',inputH('f-plaza','text',d.nroPlaza))}</div>
      <div>${formGroup('Situación de Revista',selectH('f-caracter',carOpts))}</div>
    </div>
    ${formGroup('Modalidad de la designación',selectH('f-modalidad',(MODALIDADES_DESIG.includes(d.modalidad)||!d.modalidad?MODALIDADES_DESIG:[d.modalidad,...MODALIDADES_DESIG]).map(m=>`<option value="${m}"${m===d.modalidad?' selected':''}>${m}</option>`).join('')))}
    ${formGroup('Docente',selectH('f-doc',docOpts))}
    ${formGroup('Cargo',`<select id="f-cargo" class="form-input" onchange="actualizarCursoSegunCargo()">${['Profesor/a Titular','Profesor/a Adjunto','Profesor/a Suplente','Preceptor/a','Director/a','Vice Director/a','Secretario/a'].map(v=>`<option value="${v}"${v===d.cargo?' selected':''}>${v}</option>`).join('')}</select>`)}
    <div class="form-grid-2">
      <div>${formGroup('Materia',inputH('f-materia','text',d.materia))}</div>
      <div id="fg-curso">${formGroup('Curso',selectH('f-curso',cursoOpts))}</div>
    </div>
    <div class="form-grid-3">
      <div>${formGroup('Horas/sem',inputH('f-horas','number',d.horas))}</div>
      <div>${formGroup('Desde',inputH('f-desde','date',d.desde))}</div>
      <div>${formGroup('Hasta',inputH('f-hasta','date',d.hasta||''))}</div>
    </div>
    ${formGroup('Documentación adosada al trámite (Rubro 8)',`<textarea id="f-docs-adjuntos" class="form-input" style="min-height:60px">${d.docsAdjuntos||''}</textarea>`)}
    ${formGroup('Motivo de la modificación',`<textarea id="f-md-motivo" class="form-input" style="min-height:70px" placeholder="Por qué se modifica esta designación (queda en el Registro de trabajo del trámite)..."></textarea>`,true)}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-primary" onclick="saveEditDesig(${id})">Guardar Cambios</button>
    </div>`);
}

function saveDesig(){
  const cargoElegido = v('f-cargo');
  const cursoObligatorio = !CARGOS_SIN_CURSO_OBLIGATORIO.includes(cargoElegido);
  if(!v('f-plaza')||!v('f-doc')||!v('f-materia')||(cursoObligatorio&&!v('f-curso'))||!v('f-caracter')||!v('f-modalidad')||!v('f-desde')){
    alert('Complete los campos obligatorios (N° Plaza, Docente, Carácter, Modalidad, Materia'+(cursoObligatorio?', Curso':'')+', Desde)');return;
  }
  const plazaDestino=DB.plazas.find(p=>p.nroPlaza===v('f-plaza'));
  if(plazaDestino&&plazaDestino.habilitada===false){
    alert(`La plaza ${plazaDestino.nroPlaza} está deshabilitada por el Administrador. No se pueden designar docentes en ella hasta que sea habilitada nuevamente.`);
    return;
  }
  // El/la "docente" puede ser un registro ya existente, un usuario nuevo
  // (todavía sin institución) que recién ahora obtiene su registro docente,
  // o un docente que ya existe en OTRA institución y tiene usuario propio
  // (se le crea el legajo también acá y su cuenta queda vinculada a ambas).
  const rawDoc=v('f-doc');
  let docenteDestinoId, usuarioNuevoVinculado=null, vinculacionCruzada=false;
  if(rawDoc.startsWith('nuevo:')){
    const usuarioId=parseInt(rawDoc.split(':')[1]);
    docenteDestinoId=crearDocenteDesdeUsuarioPendiente(usuarioId, v('f-materia'));
    if(!docenteDestinoId){ alert('No se pudo crear el registro docente a partir del usuario seleccionado.'); return; }
    usuarioNuevoVinculado=USUARIOS.find(u=>u.id===usuarioId);
  } else if(rawDoc.startsWith('otra:')){
    const partes=rawDoc.split(':');
    const otraInstId=parseInt(partes[1]), otroDocId=parseInt(partes[2]);
    docenteDestinoId=crearDocenteDesdeOtraInstitucion(otroDocId, otraInstId, v('f-materia'));
    if(!docenteDestinoId){ alert('No se pudo vincular el legajo docente desde la otra institución.'); return; }
    vinculacionCruzada=true;
  } else {
    docenteDestinoId=parseInt(rawDoc);
  }
  if(plazaDestino&&plazaDestino.turno){
    const chk=chequearCompatibilidadTurno(docenteDestinoId, plazaDestino.turno);
    if(!chk.ok){
      alert(`No se puede designar: el/la docente ya tiene un cargo en turno "${chk.conflictos[0]}", que se superpone con el turno de esta plaza (${plazaDestino.turno}). Los cargos deben ser a contraturno.\n\nCargos actuales: ${resumenCargosDocente(docenteDestinoId).join(' · ')}`);
      return;
    }
  }
  if(!confirmarCargaAgente(docenteDestinoId,{cargo:v('f-cargo'),horas:v('f-horas'),desde:v('f-desde'),hasta:v('f-hasta')})) return;
  const titularId=v('f-titular')?parseInt(v('f-titular')):null;
  const desigTitId=v('f-desig-titular')?parseInt(v('f-desig-titular')):null;

  // NOTA: los efectos del reemplazo (titular/designación de referencia → "licencia")
  // y la notificación al/a la docente designado/a se aplican recién cuando un superior
  // APRUEBA el trámite (ver cambiarDesigPendiente) — no al cargarlo.
  const nuevaDesig={
    id:uid(),nroPlaza:v('f-plaza'),docenteId:docenteDestinoId,caracter:v('f-caracter'),
    modalidad:v('f-modalidad'),
    cargo:v('f-cargo'),materia:v('f-materia'),curso:v('f-curso'),
    horas:parseInt(v('f-horas'))||0,desde:v('f-desde'),hasta:v('f-hasta'),
    estado:'pendiente',docenteTitularId:titularId,desigTitularId:desigTitId,
    // Rubro 7: quien autoriza el trámite es siempre quien lo crea (Director/a, Secretario/a o Admin)
    nroResolucion:v('f-nro-res')||'', funcionarioAutorizante:nombreActor(), fechaAutorizacion:new Date().toISOString().split('T')[0],
    // Rubro 8: documentación adosada al trámite (texto libre)
    docsAdjuntos:(document.getElementById('f-docs-adjuntos')?.value||'').trim(),
  };
  const jc=sgeTomarJustifCarga(); if(jc) nuevaDesig.justificacionCarga=jc;
  registrarHistorial(nuevaDesig,'INGRESO FORMULARIO',`Pendiente de aprobación por un superior. Plazas asociadas: ${v('f-plaza')}.`);
  if(jc) registrarHistorial(nuevaDesig,'EXCEPCIÓN DE CARGA HORARIA',`Registrada con justificación: ${jc.texto}. (${jc.control})`);
  DB.designaciones.push(nuevaDesig);
  // Si venía de un usuario nuevo, ya tiene su plaza: vincularlo a esta institución ahora mismo
  if(usuarioNuevoVinculado && !usuarioNuevoVinculado.institucionId){
    usuarioNuevoVinculado.institucionId = currentInstitucionId;
  }
  closeModal();
  showToast('🕓 Designación enviada — pendiente de aprobación por un superior','#92400e');
  navigate(currentSection||'designaciones');
}

function saveEditDesig(id){
  if(!puedeGestionarPersonal()){alert('No tenés permisos para editar designaciones.');return;}
  const idx=DB.designaciones.findIndex(x=>x.id===id);
  const antes=DB.designaciones[idx];
  const motivoMod=(document.getElementById('f-md-motivo')?.value||'').trim();
  if(!motivoMod){ alert('Indicá el motivo de la modificación: queda registrado en el trámite.'); return; }
  if(antes.estado==='activa'||antes.estado==='licencia'||antes.estado==='pendiente'){
    if(!confirmarCargaAgente(parseInt(v('f-doc')),{cargo:v('f-cargo'),horas:v('f-horas'),excludeDesigId:antes.id,desde:v('f-desde'),hasta:v('f-hasta')})) return;
  }
  const jcMod=sgeTomarJustifCarga();
  const horasAntes=antes.horas;
  const cargoAntes=antes.cargo;
  DB.designaciones[idx]={...antes,
    nroPlaza:v('f-plaza'),docenteId:parseInt(v('f-doc')),caracter:v('f-caracter'),
    modalidad:v('f-modalidad')||antes.modalidad,
    cargo:v('f-cargo'),materia:v('f-materia'),curso:v('f-curso'),
    horas:parseInt(v('f-horas'))||0,desde:v('f-desde'),hasta:v('f-hasta'),
    docsAdjuntos:(document.getElementById('f-docs-adjuntos')?.value||'').trim(),
  };
  const nueva=DB.designaciones[idx];
  if(jcMod){ nueva.justificacionCarga=jcMod; registrarHistorial(nueva,'EXCEPCIÓN DE CARGA HORARIA',`Modificación registrada con justificación: ${jcMod.texto}. (${jcMod.control})`); }
  // Notificaciones por cambios relevantes
  if(nueva.horas!==horasAntes){
    const tipo=nueva.horas<horasAntes?'baja_horas':'alta_horas';
    crearNotificacion(nueva.docenteId, tipo,
      nueva.horas<horasAntes?'Reducción de horas cátedra':'Aumento de horas cátedra',
      `Tus horas cátedra en ${nueva.materia} — ${nueva.curso} (Plaza ${nueva.nroPlaza}) fueron actualizadas de ${horasAntes} a ${nueva.horas} hs/sem a partir del ${fmtDate(nueva.desde)}.`
    );
  } else if(nueva.cargo!==cargoAntes){
    crearNotificacion(nueva.docenteId,'mod_desig',
      'Modificación en tu designación',
      `Tu cargo en ${nueva.materia} — ${nueva.curso} (Plaza ${nueva.nroPlaza}) fue actualizado de "${cargoAntes}" a "${nueva.cargo}".`
    );
  } else {
    crearNotificacion(nueva.docenteId,'mod_desig',
      'Modificación en tu designación',
      `Se registró una modificación en tu designación en ${nueva.materia} — ${nueva.curso} (Plaza ${nueva.nroPlaza}). Revisá los detalles en tu portal.`
    );
  }
  const nomDoc=id=>(DB.docentes.find(x=>x.id===id)||{}).nombre||'—';
  const campos=[['nroPlaza','Plaza',x=>x],['docenteId','Docente',nomDoc],['caracter','Situación de revista',x=>x],['modalidad','Modalidad',x=>x],['cargo','Cargo',x=>x],['materia','Materia',x=>x],['curso','Curso',x=>x],['horas','Horas',x=>x],['desde','Desde',x=>x?fmtDate(x):'—'],['hasta','Hasta',x=>x?fmtDate(x):'—']];
  const cambios=campos.filter(([k])=>String(antes[k]??'')!==String(nueva[k]??'')).map(([k,l,f])=>`${l}: ${f(antes[k])||'—'} → ${f(nueva[k])||'—'}`);
  registrarHistorial(nueva,'MODIFICACIÓN',`Motivo: ${motivoMod}.${cambios.length?' Cambios — '+cambios.join('; '):' Sin cambios en los datos.'}`);
  const nLiq=_recalcularLiqPorDesig(nueva);
  guardarEstado();
  if(nLiq) showToast(`✏️ Designación modificada · ${nLiq} liquidación(es) en borrador recalculada(s)`,'#0e7490');
  closeModal();navigate(currentSection||'designaciones');
}

// ─── PRECEPTORES (admin) ───
// Helper: plazas disponibles para asignar a un/a preceptor/a (activas, habilitadas
// y sin otro ocupante — o la propia plaza actual del preceptor que se está editando).
function plazasDisponiblesPrecOptions(nroPlazaActual=''){
  const disponibles = DB.plazas.filter(p=>
    p.estado==='activa' && p.habilitada!==false &&
    (p.nroPlaza===nroPlazaActual || !plazaOcupante(p.nroPlaza))
  );
  return `<option value="">— Sin plaza asignada —</option>` +
    disponibles.map(p=>`<option value="${p.nroPlaza}"${p.nroPlaza===nroPlazaActual?' selected':''}>[${p.nroPlaza}] ${p.materia} — ${p.turno}</option>`).join('');
}
function badgePlazaPrec(r){
  if(!r.nroPlaza) return '<span class="badge badge-gray">Sin plaza asignada</span>';
  const pl=DB.plazas.find(p=>p.nroPlaza===r.nroPlaza);
  if(!pl) return `<span class="badge badge-red">${r.nroPlaza} (no encontrada)</span>`;
  return `<code style="background:#ccfbf1;color:#0f766e;padding:3px 8px;border-radius:6px;font-size:12px;font-weight:800">${r.nroPlaza}</code>${pl.habilitada===false?' <span class="badge badge-red">Deshabilitada</span>':''}`;
}
function badgeDobleCargoPrec(r){
  if(!r.docenteId) return '<span style="color:#94a3b8;font-size:12px">—</span>';
  const doc=DB.docentes.find(d=>d.id===r.docenteId);
  if(!doc) return '<span class="badge badge-red">Docente no encontrado</span>';
  return `<span class="badge badge-purple" title="También es docente">👩‍🏫 ${doc.apellido}, ${doc.nombres}</span>`;
}
function renderPreceptoresAdmin(){
  const cols=[
    {key:'nombre',label:'Preceptor/a', render:r=>`<div class="persona-celda"><div class="nom">${r.nombre||'—'}</div><div class="sub">DNI ${r.dni||'—'}${r.email?` · ${r.email}`:''}</div></div>`},
    {key:'plaza', label:'N° Plaza', render:r=>badgePlazaPrec(r)},
    {key:'dobleCargo', label:'También Docente', render:r=>badgeDobleCargoPrec(r)},
    {key:'cursos',label:'Cursos a cargo',render:r=>r.cursos.map(c=>`<span class="badge badge-teal" style="margin:1px">${c}</span>`).join(' ')},
    {key:'turno', label:'Turno'},
    {key:'estado',label:'Estado',render:r=>badge(r.estado)},
    {key:'acc',   label:'',render:r=>`<div class="acc-fila">
        <button class="btn btn-primary btn-sm" onclick="verLegajoPreceptor(${r.id})">📋 Legajo</button>
        ${currentUser.rol!=='secretario'?`<button class="btn btn-ghost btn-sm" onclick="openEditPrec(${r.id})" title="Editar datos">✏️</button>`:''}
        ${menuAcciones(r.estado==='activo'?[
          {label:'🚶 Traslado (FU-01)', title:'Generar FU-01 — Rubro 4.3 Traslados', onclick:`openGenerarFU01Traslado('preceptor',${r.id})`},
          {label:'🔄 Permuta (FU-01)',  title:'Generar FU-01 — Rubro 4.4 Permutas',  onclick:`openGenerarFU01Permuta('preceptor',${r.id})`},
          '-',
          {label:'📄 Registrar renuncia', onclick:`openRenunciaPrec(${r.id})`},
          {label:'🚫 Dar de baja', peligro:true, onclick:`openBajaPrec(${r.id})`},
        ]:[
          {label:'🖨️ FU-01 Baja/Cese', title:'Generar FU-01 — Rubro 4.5 Baja o Cese', onclick:`generarFU01BajaCese('preceptor',${r.id})`},
        ])}
      </div>`},
  ];
  return `${sectionHeader('Preceptores',`<button class="btn btn-teal" onclick="openAltaPrec()">+ Nuevo Preceptor</button>`)}
    <div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:10px;padding:12px 16px;margin-bottom:16px;font-size:13px;color:#0f766e">
      🗂️ Al igual que los/las docentes, cada preceptor/a puede tener una <strong>plaza asignada</strong> desde el
      <button class="btn btn-ghost btn-sm" onclick="navigate('plazas')">🏛️ Registro de Plazas</button> o directamente desde el alta/edición.
      Un/a docente también puede desempeñarse como Preceptor/a, aunque el turno coincida con otro cargo.
    </div>
    <div class="table-wrap tabla-compacta">${tableHTML(cols,DB.preceptores,'Sin preceptores registrados')}</div>`;
}
function docenteOptsParaCargo(idSeleccionado){
  return `<option value="">— No, es preceptor/a exclusivo/a —</option>` +
    DB.docentes.filter(d=>d.estado!=='baja').map(d=>`<option value="${d.id}"${idSeleccionado===d.id?' selected':''}>${d.apellido}, ${d.nombres} (DNI ${d.dni})</option>`).join('');
}
function openAltaPrec(){
  const cursoOpts=DB.cursos.map(c=>`<option value="${c.nombre}">${c.nombre}</option>`).join('');
  showModal('Nuevo Preceptor/a',`
    ${formGroup('Nombre completo',inputH('f-nombre','text',''),true)}
    ${formGroup('DNI',inputH('f-dni','text',''),true)}
    ${formGroup('Email',inputH('f-email','email',''))}
    ${formGroup('Turno',selectH('f-turno',['Mañana','Tarde','Noche'].map(v=>`<option value="${v}">${v}</option>`).join('')))}
    ${formGroup('Cursos a cargo (Ctrl+clic para varios)',`<select id="f-cursos" class="form-input" multiple size="4">${cursoOpts}</select>`)}
    ${formGroup('Plaza asignada (opcional)',selectH('f-plaza-prec',plazasDisponiblesPrecOptions()))}
    <div style="font-size:11px;color:#94a3b8;margin-top:-10px;margin-bottom:12px">Sólo se listan plazas activas, habilitadas y sin otro/a ocupante.</div>
    <div style="background:#faf5ff;border-radius:8px;padding:14px;margin-bottom:4px">
      <div style="font-size:12px;font-weight:700;color:#6d28d9;margin-bottom:8px">👩‍🏫 ¿Es también Docente?</div>
      ${formGroup('Docente vinculado/a (opcional)',selectH('f-prec-docente',docenteOptsParaCargo(null)))}
      <div style="font-size:11px;color:#94a3b8">Puede coincidir con el turno de otros cargos que ya tenga.</div>
    </div>
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-teal" onclick="saveAltaPrec()">Registrar</button>
    </div>`);
}
function saveAltaPrec(){
  if(!v('f-nombre')||!v('f-dni')){alert('Complete los campos obligatorios');return;}
  const sel=document.getElementById('f-cursos');
  const cursos=sel?[...sel.selectedOptions].map(o=>o.value):[];
  const nroPlaza=v('f-plaza-prec')||null;
  const turno=v('f-turno');
  const docenteId=parseInt(v('f-prec-docente'))||null;
  if(docenteId){
    const chk=chequearCompatibilidadTurno(docenteId,turno);
    if(!chk.ok){
      alert(`No se puede asignar: el/la docente ya tiene un cargo en turno "${chk.conflictos[0]}", que se superpone con el turno de Preceptor/a (${turno}). Los cargos deben ser a contraturno.\n\nCargos actuales: ${resumenCargosDocente(docenteId).join(' · ')}`);
      return;
    }
  }
  DB.preceptores.push({id:uid(),nombre:v('f-nombre'),dni:v('f-dni'),email:v('f-email'),turno,cursos,estado:'activo',nroPlaza,docenteId});
  closeModal();navigate('preceptores');
}
function openEditPrec(id){
  const p=DB.preceptores.find(x=>x.id===id);
  const cursoOpts=DB.cursos.map(c=>`<option value="${c.nombre}"${p.cursos.includes(c.nombre)?' selected':''}>${c.nombre}</option>`).join('');
  showModal('Editar Preceptor/a',`
    ${formGroup('Nombre',inputH('f-nombre','text',p.nombre))}
    ${formGroup('DNI',inputH('f-dni','text',p.dni))}
    ${formGroup('Email',inputH('f-email','email',p.email))}
    ${formGroup('Turno',selectH('f-turno',['Mañana','Tarde','Noche'].map(v=>`<option value="${v}"${v===p.turno?' selected':''}>${v}</option>`).join('')))}
    ${formGroup('Cursos (Ctrl+clic para varios)',`<select id="f-cursos" class="form-input" multiple size="4">${cursoOpts}</select>`)}
    ${formGroup('Plaza asignada (opcional)',selectH('f-plaza-prec',plazasDisponiblesPrecOptions(p.nroPlaza||'')))}
    <div style="font-size:11px;color:#94a3b8;margin-top:-10px;margin-bottom:12px">Sólo se listan plazas activas, habilitadas y sin otro/a ocupante (además de la propia).</div>
    <div style="background:#faf5ff;border-radius:8px;padding:14px;margin-bottom:4px">
      <div style="font-size:12px;font-weight:700;color:#6d28d9;margin-bottom:8px">👩‍🏫 ¿Es también Docente?</div>
      ${formGroup('Docente vinculado/a (opcional)',selectH('f-prec-docente',docenteOptsParaCargo(p.docenteId||null)))}
      <div style="font-size:11px;color:#94a3b8">Puede coincidir con el turno de otros cargos que ya tenga.</div>
    </div>
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-primary" onclick="saveEditPrec(${id})">Guardar</button>
    </div>`);
}
function saveEditPrec(id){
  const idx=DB.preceptores.findIndex(x=>x.id===id);
  const sel=document.getElementById('f-cursos');
  const cursos=sel?[...sel.selectedOptions].map(o=>o.value):[];
  const nroPlaza=v('f-plaza-prec')||null;
  const turno=v('f-turno');
  const docenteId=parseInt(v('f-prec-docente'))||null;
  if(docenteId){
    const chk=chequearCompatibilidadTurno(docenteId,turno,{excludePrecId:id});
    if(!chk.ok){
      alert(`No se puede asignar: el/la docente ya tiene un cargo en turno "${chk.conflictos[0]}", que se superpone con el turno de Preceptor/a (${turno}). Los cargos deben ser a contraturno.\n\nCargos actuales: ${resumenCargosDocente(docenteId,{excludePrecId:id}).join(' · ')}`);
      return;
    }
  }
  DB.preceptores[idx]={...DB.preceptores[idx],nombre:v('f-nombre'),dni:v('f-dni'),email:v('f-email'),turno,cursos,nroPlaza,docenteId};
  closeModal();navigate('preceptores');
}
function verLegajoPreceptor(id){ abrirLegajoPropioPrec(id,'personal','admin'); }

function openBajaPrec(id){
  const p=DB.preceptores.find(x=>x.id===id);
  if(!p) return;
  showModal('Registrar Baja',`
    <div class="alert-danger">⚠️ Se dará de baja a <strong>${p.nombre}</strong>. Esta acción cambiará su estado a BAJA${p.nroPlaza?' y liberará la plaza que ocupa':''}.</div>
    ${formGroup('Motivo de la baja',inputH('f-motivo','text',''),true)}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-danger" onclick="confirmBajaPrec(${id})">Confirmar Baja</button>
    </div>`);
}
function confirmBajaPrec(id){
  if(!v('f-motivo')){alert('Ingrese un motivo');return;}
  const p=DB.preceptores.find(x=>x.id===id);
  if(!p) return;
  p.estado='baja';
  registrarHistorial(p,'BAJA',v('f-motivo'));
  if(p.docenteId){
    crearNotificacion(p.docenteId,'baja_docente',
      'Movimiento de personal — Baja (Preceptoría)',
      `Se registró tu baja del cargo de Preceptor/a${v('f-motivo')?' por: '+v('f-motivo'):''}. Fecha: ${fmtDate(new Date().toISOString().split('T')[0])}. Para consultas contactá a la secretaría.`
    );
  }
  closeModal();navigate('preceptores');
}
function openRenunciaPrec(id){
  const p=DB.preceptores.find(x=>x.id===id);
  if(!p) return;
  showModal('Registrar Renuncia',`
    <div class="alert-warning">Se registrará la renuncia de <strong>${p.nombre}</strong>.</div>
    ${formGroup('Fecha de presentación',inputH('f-fecha','date',''))}
    ${formGroup('Motivo (opcional)',inputH('f-motivo','text',''))}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-warning" onclick="confirmRenunciaPrec(${id})">Registrar Renuncia</button>
    </div>`);
}
function confirmRenunciaPrec(id){
  const p=DB.preceptores.find(x=>x.id===id);
  if(!p) return;
  p.estado='renuncia';
  registrarHistorial(p,'RENUNCIA',`${v('f-fecha')?'Fecha: '+fmtDate(v('f-fecha'))+'. ':''}${v('f-motivo')||''}`);
  if(p.docenteId){
    crearNotificacion(p.docenteId,'baja_docente',
      'Renuncia registrada (Preceptoría)',
      `Tu renuncia al cargo de Preceptor/a fue registrada formalmente${v('f-fecha')?' con fecha '+fmtDate(v('f-fecha')):''}.${v('f-motivo')?' Motivo: '+v('f-motivo'):''} Cualquier consulta dirigite a la secretaría.`
    );
  }
  closeModal();navigate('preceptores');
}

// Asignar una plaza existente a un/a preceptor/a directamente desde el Registro de Plazas
function openAsignarPrecPlaza(plazaId){
  if(!canManagePlazas()) return;
  const pl=DB.plazas.find(x=>x.id===plazaId);
  if(!pl) return;
  const disponibles=DB.preceptores.filter(pr=>pr.estado==='activo'&&!pr.nroPlaza);
  const pendientes=usuariosPendientesVinculacion('preceptor');
  if(!disponibles.length && !pendientes.length){
    showModal(`Asignar Preceptor/a — Plaza ${pl.nroPlaza}`,`
      <div style="font-size:13px;color:#64748b;margin-bottom:14px">
        No hay preceptores/as activos/as sin plaza asignada, ni usuarios nuevos pendientes de vinculación. Podés registrar un/a nuevo/a preceptor/a
        y asignarle esta plaza directamente.
      </div>
      <div class="form-actions">
        <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
        <button class="btn btn-teal" onclick="closeModal();openAltaPrecConPlaza('${pl.nroPlaza}')">+ Nuevo Preceptor/a</button>
      </div>`);
    return;
  }
  const opts=disponibles.map(pr=>`<option value="${pr.id}">${pr.nombre} (${pr.turno})</option>`).join('')
    + (pendientes.length
      ? `<optgroup label="🆕 Usuarios nuevos (sin legajo de preceptor todavía)">`+
        pendientes.map(u=>`<option value="nuevo:${u.id}">${u.datosPersonales.apellido||''}, ${u.datosPersonales.nombres||u.nombre} — @${u.usuario}</option>`).join('')+
        `</optgroup>`
      : '');
  showModal(`Asignar Preceptor/a — Plaza ${pl.nroPlaza}`,`
    <div style="font-size:12px;color:#64748b;margin-bottom:12px">${pl.materia} · Turno ${pl.turno} · Curso ${pl.curso||'—'}</div>
    ${formGroup('Preceptor/a',selectH('f-prec-sel',opts),true)}
    <div style="font-size:11px;color:#94a3b8;margin-top:-10px;margin-bottom:12px">💡 Si elegís un "usuario nuevo", se crea su legajo de preceptor/a automáticamente a partir de los datos que ya cargó, y su cuenta queda vinculada a esta institución.</div>
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-teal" onclick="saveAsignarPrecPlaza('${pl.nroPlaza}')">🗂️ Asignar</button>
      <button class="btn btn-ghost" onclick="closeModal();openAltaPrecConPlaza('${pl.nroPlaza}')">+ Nuevo Preceptor/a</button>
    </div>`);
}
function saveAsignarPrecPlaza(nroPlaza){
  if(!canManagePlazas()) return;
  const raw=v('f-prec-sel');
  if(!raw){alert('Seleccioná un/a preceptor/a');return;}
  let prec, usuarioNuevoVinculado=null;
  if(raw.startsWith('nuevo:')){
    const usuarioId=parseInt(raw.split(':')[1]);
    const nuevoId=crearPreceptorDesdeUsuarioPendiente(usuarioId,'Mañana');
    if(!nuevoId){alert('No se pudo crear el registro de preceptor/a a partir del usuario seleccionado.');return;}
    prec=DB.preceptores.find(pr=>pr.id===nuevoId);
    usuarioNuevoVinculado=USUARIOS.find(u=>u.id===usuarioId);
  } else {
    prec=DB.preceptores.find(pr=>pr.id===parseInt(raw));
  }
  if(!prec){alert('Seleccioná un/a preceptor/a');return;}
  if(prec.docenteId && !prec.nroPlaza && !confirmarCargaAgente(prec.docenteId,{cargo:'Preceptor/a',horas:0})) return;
  prec.nroPlaza=nroPlaza;
  if(usuarioNuevoVinculado && !usuarioNuevoVinculado.institucionId){
    usuarioNuevoVinculado.institucionId=currentInstitucionId;
  }
  closeModal();
  showToast(usuarioNuevoVinculado?'✅ Preceptor/a creado/a y usuario vinculado a la institución':'✅ Plaza asignada','#166534');
  refreshCurrentSection();
}
// Abre el alta de preceptor con una plaza ya preseleccionada (usado desde Plazas)
function openAltaPrecConPlaza(nroPlaza){
  openAltaPrec();
  setTimeout(()=>{
    const sel=document.getElementById('f-plaza-prec');
    if(sel) sel.value=nroPlaza;
  },30);
}

// ─── ALUMNOS / LEGAJO ───────────────────────────────────────────

// Trayectoria educativa del estudiante: cursos por ciclo lectivo, estado y
// motivo de finalización, cambios de división, resultado del Cuadro de
// Calificación (cursos de adultos / capacitación) y pases. Incluye lo
// registrado en otras instituciones del sistema con el mismo DNI.
function alumnoTrayectoriaHTML(al){
  const dni=String(al.dni||'').replace(/\D/g,''), filas=[];
  const instNom=k=>{ const i=(INSTITUCIONES||[]).find(x=>String(x.id)===String(k)); return i?i.nombre:'—'; };
  const fuentes=[];
  Object.keys(INST_DATA||{}).forEach(k=>{ const data=INST_DATA[k]; (data.alumnos||[]).forEach(a=>{
    if(a===al||(dni&&String(a.dni||'').replace(/\D/g,'')===dni)) fuentes.push({k,data,a}); }); });
  if(!fuentes.some(f=>f.a===al)) fuentes.push({k:currentInstitucionId,data:DB,a:al});
  fuentes.forEach(({k,data,a})=>{
    const movs=(data.movimientosAlumnos||[]).filter(m=>m.alumnoId===a.id);
    const cal=(data.calificacionesAdultos||[]).filter(r=>r.alumnoId===a.id&&(r.estado||r.obs));
    movs.forEach(m=>{
      const r=cal.find(x=>x.curso===m.curso&&Number(x.anio)===Number(m.anio));
      filas.push({anio:m.anio, fecha:m.fecha||'', inst:instNom(k), curso:m.curso||'—', estado:m.estado||'—', motivo:m.motivo||'',
        cambios:(m.cambios||[]).map(c=>`${c.de} → ${c.a}`).join('; '), cuadro:r?`${r.estado||''}${r.obs?' · '+r.obs:''}${r.asistencia?' · Asist. '+aduPct(r.asistencia):''}`:''});
    });
    cal.filter(r=>!movs.some(m=>m.curso===r.curso&&Number(m.anio)===Number(r.anio))).forEach(r=>filas.push({anio:r.anio,fecha:'',inst:instNom(k),curso:r.curso,estado:'—',motivo:'',cambios:'',cuadro:`${r.estado||''}${r.obs?' · '+r.obs:''}`}));
    (data.pases||[]).filter(p=>p.alumnoId===a.id||(dni&&String(p.alumnoDni||'').replace(/\D/g,'')===dni)).forEach(p=>filas.push({anio:String(p.fecha||'').slice(0,4), fecha:p.fecha||'', inst:instNom(k), curso:p.curso||p.cursoOrigen||'—',
      estado:'Pase', motivo:`${p.rol==='destino'?'Ingreso desde ':'Salida hacia '}${p.rol==='destino'?(p.origenExterno||instNom(p.origenInstId)):(p.destinoExterno||instNom(p.destinoInstId))} — ${p.estado||''}`, cambios:'', cuadro:''}));
  });
  const vistos=new Set();
  const unicas=filas.filter(f=>{ const key=[f.anio,f.fecha,f.inst,f.curso,f.estado,f.motivo].join('|'); if(vistos.has(key)) return false; vistos.add(key); return true; })
    .sort((x,y)=>String(y.anio).localeCompare(String(x.anio))||String(y.fecha).localeCompare(String(x.fecha)));
  const colEst=e=>e==='Cursando'?'#166534':e==='En transición'?'#1e40af':e==='Pase'?'#6d28d9':'#334155';
  return `<div style="margin-top:16px">
    <div style="font-size:12px;font-weight:700;color:#475569;margin-bottom:8px;text-transform:uppercase">Trayectoria educativa</div>
    ${unicas.length?`<div style="overflow-x:auto"><table class="no-pag"><thead><tr><th>Ciclo</th><th>Institución</th><th>Curso</th><th>Situación</th><th>Motivo / detalle</th><th>Cuadro de Calificación</th></tr></thead><tbody>
      ${unicas.map(f=>`<tr><td style="font-weight:700">${luaEsc(f.anio)}</td><td style="font-size:12px">${luaEsc(f.inst)}</td><td style="font-size:12.5px">${luaEsc(f.curso)}${f.cambios?`<div style="font-size:11px;color:#64748b">Cambio de división: ${luaEsc(f.cambios)}</div>`:''}</td>
        <td style="font-weight:700;color:${colEst(f.estado)}">${f.estado==='En transición'?'Finalizado':luaEsc(f.estado)}</td><td style="font-size:12.5px">${luaEsc(f.motivo||'—')}</td><td style="font-size:12.5px">${luaEsc(f.cuadro||'—')}</td></tr>`).join('')}
    </tbody></table></div>`:'<div style="color:#94a3b8;font-size:13px">Sin movimientos registrados.</div>'}
  </div>`;
}
const LEGAJO_TABS = [
  {id:'personal',  icon:'👤', label:'Datos Personales'},
  {id:'familiar',  icon:'👨‍👩‍👧', label:'Grupo Familiar'},
  {id:'salud',     icon:'🏥', label:'Salud'},
  {id:'trayect',   icon:'📖', label:'Trayectoria Educativa'},
  {id:'docs',      icon:'📎', label:'Documentación'},
  {id:'obs',       icon:'📝', label:'Observaciones'},
];

// ── ALUMNOS: edición / eliminación (gestión) y solicitudes de cambio ───────
// Administrador, Director/a y Secretario/a editan y eliminan alumnos.
// Familias y preceptores/as no modifican: envían una solicitud de cambio que
// la gestión aprueba (se aplica) o rechaza.
function puedeGestionarAlumnos(){ return !!currentUser&&['admin','director','secretario'].includes(currentUser.rol); }
const SOL_CAMPOS=[
  ['apellido','Apellido'],['nombres','Nombres'],['dni','DNI'],['cuil','CUIL'],['fechaNac','Fecha de nacimiento','date'],
  ['lugarNac','Lugar de nacimiento'],['nacionalidad','Nacionalidad'],['domicilio','Domicilio'],['telefono','Teléfono'],['email','Email','email'],
  ['padre','Padre'],['madre','Madre'],['tutor','Tutor/a'],['telTutor','Tel. tutor/a'],['emailTutor','Email tutor/a','email'],
  ['obraSocial','Obra social'],['grupoSang','Grupo sanguíneo'],['alergias','Alergias'],['medicamentos','Medicamentos'],
];
function solLista(){ if(!DB.solicitudesCambio) DB.solicitudesCambio=[]; return DB.solicitudesCambio; }
function solPendientes(){ return solLista().filter(x=>x.estado==='pendiente'); }
function solValorActual(al,k){ if(k==='apellido'||k==='nombres'){ const an=luaApeNom(al); return k==='apellido'?(al.apellido||an.ape):(al.nombres||an.nom); } return al[k]==null?'':String(al[k]); }
function solicitarCambioAlumno(alumnoId){
  const al=DB.alumnos.find(a=>a.id===alumnoId); if(!al) return;
  const esc=t=>String(t==null?'':t).replace(/"/g,'&quot;');
  showModal(`Solicitar cambio de datos — ${luaEsc(al.nombre)}`,`
    <div class="alert-info" style="margin-bottom:12px;font-size:12.5px">Modificá solo los datos que hay que corregir. La solicitud la revisa la dirección / secretaría del establecimiento, que la aprueba o la rechaza.</div>
    <div class="form-grid-2">${SOL_CAMPOS.map(([k,l,t])=>formGroup(l,`<input class="form-input sol-campo" data-k="${k}" type="${t||'text'}" value="${esc(solValorActual(al,k))}" data-orig="${esc(solValorActual(al,k))}">`)).join('')}</div>
    ${formGroup('Motivo / aclaración',`<textarea class="form-input" id="sol-motivo" rows="2" placeholder="Ej.: cambio de domicilio, error en el DNI…"></textarea>`,true)}
    <div class="form-actions"><button class="btn btn-ghost" onclick="closeModal()">Cancelar</button><button class="btn btn-primary" onclick="solEnviar(${alumnoId})">📨 Enviar solicitud</button></div>`);
}
function solEnviar(alumnoId){
  const al=DB.alumnos.find(a=>a.id===alumnoId); if(!al) return;
  const cambios=[...document.querySelectorAll('.sol-campo')].filter(i=>String(i.value).trim()!==String(i.dataset.orig).trim())
    .map(i=>{ const c=SOL_CAMPOS.find(x=>x[0]===i.dataset.k); return {campo:i.dataset.k,label:c?c[1]:i.dataset.k,actual:i.dataset.orig,nuevo:String(i.value).trim()}; });
  const motivo=(document.getElementById('sol-motivo')||{}).value||'';
  if(!cambios.length){ showToast('No modificaste ningún dato.','#991b1b'); return; }
  if(!motivo.trim()){ showToast('Indicá el motivo de la solicitud.','#991b1b'); return; }
  solLista().push({id:uid(),alumnoId,alumnoNombre:al.nombre,curso:al.curso,fecha:new Date().toISOString(),estado:'pendiente',
    solicitante:{id:currentUser.id,nombre:currentUser.nombre,rol:currentUser.rol},cambios,motivo:motivo.trim()});
  guardarEstado(); closeModal(); showToast('✅ Solicitud enviada. Te avisamos cuando se resuelva.'); navigate(currentSection);
}
const SOL_ROL={padre:'Familia',preceptor:'Preceptor/a',alumno:'Alumno/a'};
function solEstadoBadge(e){ return e==='aprobada'?'<span class="badge badge-green">Aprobada</span>':e==='rechazada'?'<span class="badge badge-red">Rechazada</span>':'<span class="badge badge-yellow">Pendiente</span>'; }
function solCambiosHTML(x){ return `<div style="font-size:12px;line-height:1.5">${x.cambios.map(c=>`<div><strong>${luaEsc(c.label)}:</strong> <span style="color:#94a3b8;text-decoration:line-through">${luaEsc(c.actual||'—')}</span> → <span style="color:#166534;font-weight:700">${luaEsc(c.nuevo||'—')}</span></div>`).join('')}${x.motivo?`<div style="color:#64748b;margin-top:2px">Motivo: ${luaEsc(x.motivo)}</div>`:''}${x.respuesta?`<div style="color:#475569;margin-top:2px">Respuesta: ${luaEsc(x.respuesta)}</div>`:''}</div>`; }
// Lista de solicitudes hechas por el usuario actual (familia / preceptor).
function solMisSolicitudesHTML(filtroAlumnoId){
  const mis=solLista().filter(x=>x.solicitante&&x.solicitante.id===currentUser.id&&(!filtroAlumnoId||x.alumnoId===filtroAlumnoId)).sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)));
  if(!mis.length) return '';
  return `<div style="background:#fff;border-radius:12px;padding:16px 18px;box-shadow:0 1px 4px rgba(0,0,0,.06);margin-top:14px">
    <div style="font-weight:800;color:#334155;margin-bottom:8px">📨 Mis solicitudes de cambio</div>
    <div style="overflow-x:auto"><table><thead><tr><th>Fecha</th><th>Alumno/a</th><th>Cambios</th><th>Estado</th></tr></thead><tbody>
    ${mis.map(x=>`<tr><td style="white-space:nowrap">${fmtDate(String(x.fecha).slice(0,10))}</td><td>${luaEsc(x.alumnoNombre||'')}</td><td>${solCambiosHTML(x)}</td><td>${solEstadoBadge(x.estado)}</td></tr>`).join('')}
    </tbody></table></div></div>`;
}
// Bandeja de la gestión (pestaña «Solicitudes de cambio» en Alumnos).
function solBandejaHTML(){
  const l=solLista().slice().sort((a,b)=>(a.estado==='pendiente'?0:1)-(b.estado==='pendiente'?0:1)||String(b.fecha).localeCompare(String(a.fecha)));
  if(!l.length) return '<div class="empty-msg">No hay solicitudes de cambio.</div>';
  return `<div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Alumno/a</th><th>Solicitó</th><th>Cambios pedidos</th><th>Estado</th><th></th></tr></thead><tbody>
    ${l.map(x=>`<tr><td style="white-space:nowrap">${fmtDate(String(x.fecha).slice(0,10))}</td>
      <td><div style="font-weight:700">${luaEsc(x.alumnoNombre||'')}</div><div style="font-size:11px;color:#64748b">${luaEsc(x.curso||'')}</div></td>
      <td><div>${luaEsc(x.solicitante&&x.solicitante.nombre||'—')}</div><div style="font-size:11px;color:#64748b">${SOL_ROL[x.solicitante&&x.solicitante.rol]||''}</div></td>
      <td>${solCambiosHTML(x)}</td><td>${solEstadoBadge(x.estado)}${x.resueltoPor?`<div style="font-size:10.5px;color:#94a3b8">${luaEsc(x.resueltoPor)}</div>`:''}</td>
      <td style="white-space:nowrap">${x.estado==='pendiente'?`<button class="btn btn-success btn-sm" onclick="solResolver(${x.id},true)">✅ Aprobar</button> <button class="btn btn-danger btn-sm" onclick="solResolver(${x.id},false)">✖ Rechazar</button>`:''}</td></tr>`).join('')}
    </tbody></table></div>`;
}
function solResolver(id,aprobar){
  if(!puedeGestionarAlumnos()) return;
  const x=solLista().find(y=>y.id===id); if(!x||x.estado!=='pendiente') return;
  showModal(aprobar?'Aprobar solicitud de cambio':'Rechazar solicitud de cambio',`
    <div style="margin-bottom:10px">${solCambiosHTML(x)}</div>
    ${formGroup(aprobar?'Comentario (opcional)':'Motivo del rechazo',`<textarea class="form-input" id="sol-resp" rows="2"></textarea>`,!aprobar)}
    <div class="form-actions"><button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
    <button class="btn ${aprobar?'btn-success':'btn-danger'}" onclick="solResolverOk(${id},${aprobar})">${aprobar?'Aprobar y aplicar cambios':'Rechazar'}</button></div>`);
}
function solResolverOk(id,aprobar){
  const x=solLista().find(y=>y.id===id); if(!x) return;
  const resp=((document.getElementById('sol-resp')||{}).value||'').trim();
  if(!aprobar&&!resp){ showToast('Indicá el motivo del rechazo.','#991b1b'); return; }
  if(aprobar){
    const al=DB.alumnos.find(a=>a.id===x.alumnoId);
    if(!al){ showToast('El alumno ya no existe.','#991b1b'); return; }
    x.cambios.forEach(c=>{ al[c.campo]=c.nuevo; });
    if(x.cambios.some(c=>c.campo==='apellido'||c.campo==='nombres')){ const an=luaApeNom(al); al.nombre=`${al.apellido||an.ape}, ${al.nombres||an.nom}`; }
  }
  Object.assign(x,{estado:aprobar?'aprobada':'rechazada',respuesta:resp,resueltoPor:currentUser.nombre,fechaResolucion:new Date().toISOString()});
  guardarEstado(); closeModal(); showToast(aprobar?'✅ Cambios aplicados al legajo':'Solicitud rechazada'); _aluF.tab='solicitudes'; navigate('alumnos');
}
function eliminarAlumno(id){
  if(!puedeGestionarAlumnos()) return;
  const al=DB.alumnos.find(a=>a.id===id); if(!al) return;
  showModal('Eliminar alumno/a',`<div style="font-size:14px;color:#334155;margin-bottom:10px">¿Eliminar definitivamente a <strong>${luaEsc(al.nombre)}</strong> (DNI ${luaEsc(al.dni||'—')})?</div>
    <div class="alert-warning" style="margin-bottom:12px">Se borran también sus asistencias, notas, movimientos y calificaciones en este establecimiento. <strong>No se puede deshacer.</strong> Si el alumno/a solo dejó de asistir, usá «Dar de baja».</div>
    ${formGroup('Para confirmar, escribí ELIMINAR',`<input class="form-input" id="elim-conf" autocomplete="off">`,true)}
    <div class="form-actions"><button class="btn btn-ghost" onclick="closeModal()">Cancelar</button><button class="btn btn-danger" onclick="confirmarEliminarAlumno(${id})">🗑️ Eliminar</button></div>`);
}
function confirmarEliminarAlumno(id){
  if(!puedeGestionarAlumnos()) return;
  if(String((document.getElementById('elim-conf')||{}).value||'').trim().toUpperCase()!=='ELIMINAR'){ showToast('Escribí ELIMINAR para confirmar.','#991b1b'); return; }
  const al=DB.alumnos.find(a=>a.id===id); if(!al) return;
  DB.alumnos=DB.alumnos.filter(a=>a.id!==id);
  ['asistencias','asistenciasMateria','notas','movimientosAlumnos','calificacionesAdultos','justificaciones','materiasAdeudadas','serviciosAlumno','solicitudesCambio']
    .forEach(k=>{ if(Array.isArray(DB[k])) DB[k]=DB[k].filter(r=>r.alumnoId!==id); });
  (DB.preinscripciones||[]).forEach(p=>{ if(p.alumnoId===id) delete p.alumnoId; });
  (USUARIOS||[]).forEach(u=>{ if(Array.isArray(u.hijoIds)) u.hijoIds=u.hijoIds.filter(h=>h!==id); });
  (DB.auditoriaAlumnos=DB.auditoriaAlumnos||[]).push({fecha:new Date().toISOString(),accion:'ELIMINACIÓN',alumno:al.nombre,dni:al.dni,usuario:currentUser.nombre});
  guardarEstado(); closeModal(); showToast('Alumno/a eliminado/a'); navigate('alumnos');
}
// Preceptor/a: alumnos de sus cursos, para ver datos y pedir correcciones.
function renderPrecMisAlumnos(prec){
  const al=DB.alumnos.filter(a=>(prec.cursos||[]).includes(a.curso)&&a.estado==='activo').sort((x,y)=>String(x.nombre).localeCompare(String(y.nombre),'es'));
  const cols=[
    {key:'nombre',label:'Alumno/a',render:r=>`<div class="persona-celda"><div class="nom">${luaEsc(r.nombre)}</div><div class="sub">DNI ${luaEsc(r.dni||'—')}</div></div>`},
    {key:'curso',label:'Curso'},
    {key:'tutor',label:'Tutor/a',render:r=>luaEsc(r.tutor||r.madre||r.padre||'—')},
    {key:'tel',label:'Teléfono',render:r=>luaEsc(r.telTutor||r.telefono||'—')},
    {key:'acc',label:'',render:r=>`<button class="btn btn-ghost btn-sm" onclick="solicitarCambioAlumno(${r.id})">✏️ Solicitar cambio</button>`},
  ];
  return sectionHeader('Mis alumnos/as')+`<div class="alert-info" style="margin-bottom:12px;font-size:12.5px">Si encontrás un dato incorrecto, pedí la corrección con «Solicitar cambio»: la dirección o secretaría la revisa y la aplica.</div>
    <div class="table-wrap tabla-compacta">${tableHTML(cols,al,'No hay alumnos en tus cursos')}</div>${solMisSolicitudesHTML()}`;
}

// Lista de alumnos con pestañas por estado, filtro por curso, buscador y
// paginación (para que no crezca indefinidamente hacia abajo).
const ALU_POR_PAGINA=10;
let _aluF={tab:'todos', curso:'', q:'', pag:1};
function _aluDocs(r){ return [r.docDNI,r.docPartida,r.docVacunas,r.docFoto].filter(Boolean).length; }
function _aluFiltrados(){
  const q=String(_aluF.q||'').toLowerCase().trim(), qn=q.replace(/\D/g,'');
  return (DB.alumnos||[]).filter(a=>{
    if(_aluF.tab==='activo'&&a.estado!=='activo') return false;
    if(_aluF.tab==='egresado'&&a.estado!=='egresado') return false;
    if(_aluF.tab==='otros'&&(a.estado==='activo'||a.estado==='egresado')) return false;
    if(_aluF.tab==='sindocs'&&!(a.estado==='activo'&&_aluDocs(a)<4)) return false;
    if(_aluF.curso&&a.curso!==_aluF.curso) return false;
    if(q){ const nom=String(a.nombre||'').toLowerCase(); if(!nom.includes(q)&&!(qn&&String(a.dni||'').replace(/\D/g,'').includes(qn))) return false; }
    return true;
  }).sort((x,y)=>String(x.nombre||'').localeCompare(String(y.nombre||''),'es'));
}
function _tablaAlumnosHTML(){
  const data=_aluFiltrados(), total=data.length;
  const paginas=Math.max(1,Math.ceil(total/ALU_POR_PAGINA));
  if(_aluF.pag>paginas) _aluF.pag=paginas; if(_aluF.pag<1) _aluF.pag=1;
  const ini=(_aluF.pag-1)*ALU_POR_PAGINA, pagina=data.slice(ini,ini+ALU_POR_PAGINA);
  const cols=[
    {key:'nombre', label:'Alumno/a', render:r=>`<div class="persona-celda"><div class="nom">${r.nombre||'—'}</div><div class="sub">DNI ${r.dni||'—'}${r.fechaNac?` · Nac. ${fmtDate(r.fechaNac)}`:''}</div></div>`},
    {key:'curso',  label:'Curso', render:r=>`<span style="font-size:13px;font-weight:600;color:#334155">${r.curso||'—'}</span>`},
    {key:'estado', label:'Estado', render:r=>badge(r.estado)},
    {key:'docs',   label:'Docs.', render:r=>{ const ok=_aluDocs(r); const color=ok===4?'#166534':ok>=2?'#854d0e':'#991b1b';
      return `<span style="font-weight:700;color:${color}" title="DNI, partida, vacunas y foto">${ok}/4</span>`; }},
    {key:'acc', label:'', render:r=>{ const g=puedeGestionarAlumnos(), items=[];
        if(g) items.push({label:'✏️ Editar datos', onclick:`abrirLegajo(${r.id},'personal')`});
        else items.push({label:'✏️ Solicitar cambio', onclick:`solicitarCambioAlumno(${r.id})`});
        if(r.estado==='activo') items.push({label:'🚫 Dar de baja', peligro:true, onclick:`bajaAlumno(${r.id})`});
        if(g) items.push({label:'🗑️ Eliminar', peligro:true, onclick:`eliminarAlumno(${r.id})`});
        return `<div class="acc-fila"><button class="btn btn-primary btn-sm" onclick="abrirLegajo(${r.id})">📋 Legajo</button>${menuAcciones(items)}</div>`; }},
  ];
  const btn=(lbl,pg,dis)=>`<button class="btn btn-ghost btn-sm" ${dis?'disabled':''} onclick="aluIrPagina(${pg})">${lbl}</button>`;
  const pager=paginas>1?`<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:10px">
      <span style="font-size:12px;color:#64748b">Mostrando ${ini+1}–${Math.min(ini+ALU_POR_PAGINA,total)} de ${total}</span>
      <div style="display:flex;gap:6px;align-items:center">${btn('« Primera',1,_aluF.pag===1)}${btn('‹ Anterior',_aluF.pag-1,_aluF.pag===1)}
        <span style="font-size:12.5px;font-weight:700;color:#334155;padding:0 6px">Página ${_aluF.pag} de ${paginas}</span>
        ${btn('Siguiente ›',_aluF.pag+1,_aluF.pag===paginas)}${btn('Última »',paginas,_aluF.pag===paginas)}</div></div>`:'';
  return `<div style="font-size:12px;color:#64748b;margin:0 0 8px">${total} alumno${total!==1?'s':''}${_aluF.curso?` en ${_aluF.curso}`:''}${_aluF.q?` para “${String(_aluF.q).replace(/[<>&"]/g,'')}”`:''}</div>
    <div class="table-wrap tabla-compacta">${tableHTML(cols,pagina,_aluF.q||_aluF.curso?'Ningún alumno coincide con el filtro':'No hay alumnos en esta categoría')}</div>${pager}`;
}
function renderAlumnos(buscar){
  if(typeof buscar==='string') _aluF.q=buscar;
  const A=DB.alumnos||[];
  const conteo={activo:A.filter(a=>a.estado==='activo').length, egresado:A.filter(a=>a.estado==='egresado').length,
    otros:A.filter(a=>a.estado!=='activo'&&a.estado!=='egresado').length, sindocs:A.filter(a=>a.estado==='activo'&&_aluDocs(a)<4).length, todos:A.length};
  const nombres={todos:'Todos',activo:'Activos',egresado:'Egresados',otros:'Bajas / inactivos',sindocs:'Docs. incompletos'};
  if(puedeGestionarAlumnos()){ nombres.solicitudes='📨 Solicitudes de cambio'; conteo.solicitudes=solPendientes().length; }
  const tabsHTML=Object.keys(nombres).map(t=>`<button class="tab-btn${_aluF.tab===t?' active':''}" onclick="aluTab('${t}')">${nombres[t]}<span class="cnt">${conteo[t]}</span></button>`).join('');
  const cursos=[...new Set(A.map(a=>a.curso).filter(Boolean))].sort((x,y)=>x.localeCompare(y,'es'));
  const esc=t=>String(t||'').replace(/"/g,'&quot;');
  return `${sectionHeader('Gestión de Alumnos — Legajos',`<button class="btn btn-success" onclick="openAltaAlumno()">+ Nuevo Alumno</button>`)}
    <div class="tabs">${tabsHTML}</div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:10px">
      <input class="search-input" id="buscar-alumnos" style="flex:1;min-width:220px;margin:0" placeholder="🔍 Buscar por nombre o DNI…" value="${esc(_aluF.q)}" oninput="aluBuscar(this.value)">
      <select class="form-input" style="width:auto;min-width:200px" onchange="aluCurso(this.value)">
        <option value="">Todos los cursos</option>${cursos.map(c=>`<option value="${esc(c)}"${c===_aluF.curso?' selected':''}>${c}</option>`).join('')}
      </select>
    </div>
    <div id="lista-alumnos">${_aluF.tab==='solicitudes'?solBandejaHTML():_tablaAlumnosHTML()}</div>`;
}
function _aluRefrescarTabla(){ const el=document.getElementById('lista-alumnos'); if(el) el.innerHTML=_aluF.tab==='solicitudes'?solBandejaHTML():_tablaAlumnosHTML(); else navigate('alumnos'); }
function aluBuscar(q){ _aluF.q=q; _aluF.pag=1; _aluRefrescarTabla(); }
function aluCurso(c){ _aluF.curso=c; _aluF.pag=1; _aluRefrescarTabla(); }
function aluTab(t){ _aluF.tab=t; _aluF.pag=1; document.querySelector('.main-content').innerHTML=renderAlumnos(); }
function aluIrPagina(n){ _aluF.pag=n; _aluRefrescarTabla(); const el=document.getElementById('lista-alumnos'); if(el) el.scrollIntoView({block:'start',behavior:'smooth'}); }

function bajaAlumno(id){
  if(!confirm('¿Confirmar baja de este alumno?')) return;
  DB.alumnos.find(a=>a.id===id).estado='inactivo';
  guardarEstado();
  navigate('alumnos');
}

/* ── ABRIR LEGAJO ── */
function abrirLegajo(alumnoId, tab='personal'){
  const al=DB.alumnos.find(a=>a.id===alumnoId);
  if(!al) return;

  const tabsHTML=LEGAJO_TABS.map(t=>`
    <button class="tab-btn${tab===t.id?' active':''}" onclick="abrirLegajo(${alumnoId},'${t.id}')">
      ${t.icon} ${t.label}
    </button>`).join('');

  const asistAl=DB.asistencias.filter(a=>a.alumnoId===alumnoId);
  const notasAl=DB.notas.filter(n=>n.alumnoId===alumnoId);
  const aus=asistAl.filter(a=>a.estado==='ausente').length;
  const pctAsist=asistAl.length?Math.round((asistAl.filter(a=>a.estado!=='ausente').length/asistAl.length)*100):100;
  const materias=[...new Set(notasAl.map(n=>n.materia))];

  let bodyHTML='';

  if(tab==='personal'){
    bodyHTML=`
      <div class="form-grid-2">
        ${fg('Apellido/s','f-apellido',al.apellido)}
        ${fg('Nombre/s','f-nombres',al.nombres)}
      </div>
      <div class="form-grid-3">
        ${fg('DNI','f-dni',al.dni)}
        ${fg('CUIL','f-cuil',al.cuil)}
        ${fg('Fecha de nacimiento','f-fechaNac',al.fechaNac,'date')}
      </div>
      <div class="form-grid-2">
        ${fg('Lugar de nacimiento','f-lugarNac',al.lugarNac)}
        ${fg('Nacionalidad','f-nacionalidad',al.nacionalidad)}
      </div>
      ${formGroup('Sexo',`<select id="f-sexo" class="form-input"><option value=""${!al.sexo?' selected':''}>— Seleccionar —</option><option value="M"${al.sexo==='M'?' selected':''}>Masculino</option><option value="F"${al.sexo==='F'?' selected':''}>Femenino</option></select>`)}
      <div class="form-grid-2">
        ${fg('Domicilio','f-domicilio',al.domicilio)}
        ${fg('Teléfono','f-telefono',al.telefono)}
      </div>
      ${fg('Email institucional','f-email',al.email,'email')}
      <div class="form-grid-2">
        ${fgSel('Curso','f-curso',DB.cursos.map(c=>c.nombre),al.curso)}
        ${fgSel('Estado','f-estado',['activo','inactivo','egresado','trasladado'],al.estado)}
      </div>`;
  }
  else if(tab==='familiar'){
    bodyHTML=`
      <div style="background:#f0f9ff;border-radius:8px;padding:14px;margin-bottom:14px">
        <div style="font-size:12px;font-weight:700;color:#0369a1;margin-bottom:10px">👨 PADRE / RESPONSABLE 1</div>
        <div class="form-grid-2">
          ${fg('Apellido y nombre','f-padre',al.padre)}
          ${fg('Vínculo','f-vinculo1','Padre')}
        </div>
        <div class="form-grid-2">
          ${fg('Teléfono','f-telTutor',al.telTutor)}
          ${fg('Email','f-emailTutor',al.emailTutor,'email')}
        </div>
      </div>
      <div style="background:#f0fdf4;border-radius:8px;padding:14px;margin-bottom:14px">
        <div style="font-size:12px;font-weight:700;color:#166534;margin-bottom:10px">👩 MADRE / RESPONSABLE 2</div>
        <div class="form-grid-2">
          ${fg('Apellido y nombre','f-madre',al.madre)}
          ${fg('Vínculo','f-vinculo2','Madre')}
        </div>
      </div>
      <div style="background:#fefce8;border-radius:8px;padding:14px">
        <div style="font-size:12px;font-weight:700;color:#854d0e;margin-bottom:10px">🔑 TUTOR LEGAL / AUTORIZADO A RETIRAR</div>
        ${fg('Nombre del tutor/a','f-tutor',al.tutor)}
      </div>`;
  }
  else if(tab==='salud'){
    bodyHTML=`
      <div class="form-grid-3">
        ${fgSel('Grupo sanguíneo','f-grupoSang',['','A+','A-','B+','B-','AB+','AB-','O+','O-'],al.grupoSang)}
        ${fg('Obra social / Prepaga','f-obraSocial',al.obraSocial)}
        ${fg('Médico de cabecera','f-medico',al.medico)}
      </div>
      <div class="form-grid-2">
        ${fg('Alergias conocidas','f-alergias',al.alergias)}
        ${fg('Medicamentos habituales','f-medicamentos',al.medicamentos)}
      </div>
      ${fgArea('Discapacidad / condición especial','f-discapacidad',al.discapacidad)}
      <div style="background:#fff7ed;border-radius:8px;padding:12px;font-size:12px;color:#92400e;margin-top:8px">
        ⚠️ Esta información es confidencial y solo visible para personal autorizado.
      </div>`;
  }
  else if(tab==='trayect'){
    const notasResumen=materias.map(m=>{
      const ns=notasAl.filter(n=>n.materia===m);
      const prom=ns.length?(ns.reduce((a,b)=>a+b.nota,0)/ns.length).toFixed(1):null;
      return `<div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid #f1f5f9;font-size:13px">
        <span style="font-weight:600;color:#334155">${m}</span>
        ${prom?`<span style="font-weight:800;color:${parseFloat(prom)>=7?'#166534':parseFloat(prom)>=6?'#854d0e':'#991b1b'}">${prom}</span>`:'<span style="color:#94a3b8">Sin notas</span>'}
      </div>`;
    }).join('');
    bodyHTML=`
      <div class="form-grid-3">
        ${fg('Escuela de procedencia','f-escuelaAnterior',al.escuelaAnterior)}
        ${fg('Año de ingreso','f-añoIngreso',al.añoIngreso,'number')}
        ${fg('Veces que repitió','f-repitencias',al.repitencias,'number')}
      </div>
      ${alumnoTrayectoriaHTML(al)}
      <div class="two-col" style="margin-top:16px;gap:16px">
        <div>
          <div style="font-size:12px;font-weight:700;color:#475569;margin-bottom:8px;text-transform:uppercase">Asistencia general</div>
          <div style="display:flex;gap:16px;flex-wrap:wrap">
            <div style="text-align:center"><div style="font-size:28px;font-weight:900;color:${pctAsist<75?'#991b1b':'#166534'}">${pctAsist}%</div><div style="font-size:11px;color:#94a3b8">% asistencia</div></div>
            <div style="text-align:center"><div style="font-size:28px;font-weight:900;color:#991b1b">${aus}</div><div style="font-size:11px;color:#94a3b8">ausencias</div></div>
          </div>
        </div>
        <div>
          <div style="font-size:12px;font-weight:700;color:#475569;margin-bottom:8px;text-transform:uppercase">Promedio por materia</div>
          ${notasResumen||'<div style="color:#94a3b8;font-size:13px">Sin notas cargadas</div>'}
        </div>
      </div>`;
  }
  else if(tab==='docs'){
    const docs=[
      {key:'docDNI',    label:'DNI presentado'},
      {key:'docPartida',label:'Partida de nacimiento'},
      {key:'docVacunas',label:'Libreta de vacunación'},
      {key:'docFoto',   label:'Foto actualizada'},
    ];
    bodyHTML=`
      <div style="margin-bottom:18px">
        <div style="font-size:13px;color:#64748b;margin-bottom:14px">Marcá los documentos que el alumno/a tiene presentados en el establecimiento.</div>
        ${docs.map(d=>`
          <label style="display:flex;align-items:center;gap:12px;padding:12px 14px;background:#f8fafc;border-radius:8px;border:1.5px solid ${al[d.key]?'#86efac':'#e2e8f0'};margin-bottom:8px;cursor:pointer">
            <input type="checkbox" id="f-${d.key}" ${al[d.key]?'checked':''} style="width:18px;height:18px;accent-color:#166534;cursor:pointer">
            <div>
              <div style="font-size:14px;font-weight:600;color:#334155">${d.label}</div>
              <div style="font-size:11px;color:${al[d.key]?'#166534':'#991b1b'}">${al[d.key]?'✓ Entregado':'✗ Pendiente'}</div>
            </div>
            ${al[d.key]?'<span class="badge badge-green" style="margin-left:auto">OK</span>':'<span class="badge badge-red" style="margin-left:auto">Falta</span>'}
          </label>`).join('')}
      </div>`;
  }
  else if(tab==='obs'){
    bodyHTML=`
      ${fgArea('Observaciones generales / Seguimiento pedagógico','f-obs',al.obs,'150px')}
      <div style="margin-top:14px">
        <div style="font-size:12px;color:#94a3b8;margin-bottom:6px">Justificaciones registradas</div>
        ${DB.justificaciones.filter(j=>j.alumnoId===alumnoId).length
          ?DB.justificaciones.filter(j=>j.alumnoId===alumnoId).map(j=>`
            <div style="background:#f8fafc;border-radius:8px;padding:10px 12px;margin-bottom:6px;display:flex;justify-content:space-between;font-size:13px">
              <div><span style="font-weight:600">${fmtDate(j.fecha)}</span> — ${j.tipo} — ${j.motivo}</div>
              ${badge(j.estado)}
            </div>`).join('')
          :'<div style="color:#94a3b8;font-size:13px">Sin justificaciones</div>'}
      </div>`;
  }

  const header=`
    <div style="display:flex;align-items:center;gap:16px;margin-bottom:18px;flex-wrap:wrap">
      <div style="width:52px;height:52px;border-radius:12px;background:${pctAsist<75?'#991b1b':'#3a1a5c'};display:flex;align-items:center;justify-content:center;color:#fff;font-size:22px;font-weight:900;flex-shrink:0">${(al.apellido||al.nombre)[0]}</div>
      <div>
        <div style="font-size:20px;font-weight:900;color:#1a3a5c">${al.apellido||''}, ${al.nombres||al.nombre}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">
          <span class="badge badge-purple">${al.curso}</span>
          ${badge(al.estado)}
          <span style="font-size:12px;color:#64748b">DNI: ${al.dni}</span>
          <span style="font-size:12px;color:${pctAsist<75?'#991b1b':'#166534'}">Asistencia: ${pctAsist}%</span>
        </div>
      </div>
    </div>
    <div class="tabs" style="margin-bottom:20px">${tabsHTML}</div>`;

  // Botones guardar
  const getBtnGuardar=()=>{
    if(tab==='trayect') return ''; // solo lectura para trayectoria
    return `<div class="form-actions" style="margin-top:20px">
      <button class="btn btn-ghost" onclick="closeModal()">Cerrar</button>
      <button class="btn btn-primary" onclick="guardarLegajo(${alumnoId},'${tab}')">💾 Guardar cambios</button>
    </div>`;
  };

  showModal(`Legajo — ${al.apellido||al.nombre}, ${al.nombres||''}`,
    `${header}<div id="legajo-body">${bodyHTML}</div>${getBtnGuardar()}`);
}

/* helpers de formulario para legajo */
function fg(label,id,val,type='text'){
  return `<div class="form-group"><label class="form-label">${label}</label><input id="${id}" type="${type}" class="form-input" value="${val||''}"></div>`;
}
function fgSel(label,id,opts,val){
  return `<div class="form-group"><label class="form-label">${label}</label><select id="${id}" class="form-input">${opts.map(o=>`<option value="${o}"${o===val?' selected':''}>${o||'— Seleccionar —'}</option>`).join('')}</select></div>`;
}
function fgArea(label,id,val,h='80px'){
  return `<div class="form-group"><label class="form-label">${label}</label><textarea id="${id}" class="form-input" style="min-height:${h}">${val||''}</textarea></div>`;
}

function guardarLegajo(alumnoId, tab){
  const idx=DB.alumnos.findIndex(a=>a.id===alumnoId);
  if(idx<0) return;
  const al=DB.alumnos[idx];
  const g=(id)=>{ const el=document.getElementById(id); return el?el.value:undefined; };
  const gc=(id)=>{ const el=document.getElementById(id); return el?el.checked:undefined; };

  if(tab==='personal'){
    Object.assign(DB.alumnos[idx],{
      apellido:g('f-apellido'), nombres:g('f-nombres'),
      nombre:`${g('f-apellido')}, ${g('f-nombres')}`,
      dni:g('f-dni'), cuil:g('f-cuil'), fechaNac:g('f-fechaNac'),
      lugarNac:g('f-lugarNac'), nacionalidad:g('f-nacionalidad'), sexo:g('f-sexo'),
      domicilio:g('f-domicilio'), telefono:g('f-telefono'),
      email:g('f-email'), curso:g('f-curso'), estado:g('f-estado'),
    });
  } else if(tab==='familiar'){
    Object.assign(DB.alumnos[idx],{
      padre:g('f-padre'), madre:g('f-madre'), tutor:g('f-tutor'),
      telTutor:g('f-telTutor'), emailTutor:g('f-emailTutor'),
    });
  } else if(tab==='salud'){
    Object.assign(DB.alumnos[idx],{
      grupoSang:g('f-grupoSang'), obraSocial:g('f-obraSocial'), medico:g('f-medico'),
      alergias:g('f-alergias'), medicamentos:g('f-medicamentos'), discapacidad:g('f-discapacidad'),
    });
  } else if(tab==='docs'){
    Object.assign(DB.alumnos[idx],{
      docDNI:gc('f-docDNI'), docPartida:gc('f-docPartida'),
      docVacunas:gc('f-docVacunas'), docFoto:gc('f-docFoto'),
    });
  } else if(tab==='obs'){
    DB.alumnos[idx].obs=g('f-obs');
  }

  // Toast feedback
  const toast=document.createElement('div');
  toast.innerHTML='✅ Legajo actualizado correctamente';
  toast.style.cssText='position:fixed;bottom:24px;right:24px;background:#166534;color:#fff;padding:12px 20px;border-radius:10px;font-size:14px;font-weight:600;z-index:9999;box-shadow:0 4px 20px rgba(0,0,0,0.2);animation:fadeIn 0.2s';
  document.body.appendChild(toast);
  setTimeout(()=>toast.remove(),2500);

  // Reabrir misma pestaña
  abrirLegajo(alumnoId, tab);
}

function openAltaAlumno(){
  const cursoOpts=DB.cursos.map(c=>`<option value="${c.nombre}">${c.nombre}</option>`).join('');
  showModal('Alta de Alumno/a',`
    <div class="form-grid-2">
      ${fg('Apellido/s','f-apellido','')}
      ${fg('Nombre/s','f-nombres','')}
    </div>
    <div class="form-grid-2">
      ${fg('DNI','f-dni','')}
      ${fg('CUIL','f-cuil','')}
    </div>
    <div class="form-grid-2">
      ${fg('Fecha de nacimiento','f-fechaNac','','date')}
      ${fg('Lugar de nacimiento','f-lugarNac','')}
    </div>
    ${fg('Domicilio','f-domicilio','')}
    ${fg('Email','f-email','','email')}
    <div class="form-grid-2">
      ${fgSel('Curso',   'f-curso',   DB.cursos.map(c=>c.nombre),'')}
      ${fg('Padre/Tutor','f-padre','')}
    </div>
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-success" onclick="saveAltaAlumno()">Registrar y completar legajo →</button>
    </div>`);
}
function saveAltaAlumno(){
  const ap=v('f-apellido'), nom=v('f-nombres'), dni=v('f-dni');
  if(!ap||!nom||!dni){alert('Complete Apellido, Nombre y DNI');return;}
  const newId=uid();
  DB.alumnos.push({
    id:newId, apellido:ap, nombres:nom, nombre:`${ap}, ${nom}`,
    dni, cuil:v('f-cuil'), curso:v('f-curso'), estado:'activo',
    fechaNac:v('f-fechaNac'), lugarNac:v('f-lugarNac'), nacionalidad:'Argentina',
    domicilio:v('f-domicilio'), telefono:'', email:v('f-email'),
    padre:v('f-padre'), madre:'', tutor:v('f-padre'), telTutor:'', emailTutor:'',
    grupoSang:'', obraSocial:'', medico:'', alergias:'', medicamentos:'', discapacidad:'',
    escuelaAnterior:'', añoIngreso:new Date().getFullYear().toString(), repitencias:0,
    docDNI:false, docPartida:false, docVacunas:false, docFoto:false, obs:'',
  });
  closeModal();
  // Abrir legajo directamente para completar
  setTimeout(()=>abrirLegajo(newId,'personal'),50);
}

// ─── CURSOS ───
function renderCursos(){
  // Tarjetas con las acciones arriba (siempre a la vista) y la lista de alumnos
  // resumida para que las tarjetas no se estiren.
  const MAX_TAGS=8;
  const cards=DB.cursos.map(c=>{
    const alus=DB.alumnos.filter(a=>a.curso===c.nombre).sort((x,y)=>String(x.nombre||'').localeCompare(String(y.nombre||''),'es'));
    const abierto=!!(window._cursosAbiertos&&window._cursosAbiertos[c.id]);
    const visibles=abierto?alus:alus.slice(0,MAX_TAGS);
    const tags=visibles.map(a=>`<span class="badge badge-purple" style="margin:2px">${a.nombre}</span>`).join('')
      +(alus.length>MAX_TAGS?`<button class="btn btn-ghost btn-sm" style="margin:2px;padding:2px 8px;font-size:11px" onclick="(window._cursosAbiertos=window._cursosAbiertos||{})[${c.id}]=${!abierto};navigate('cursos')">${abierto?'Ver menos':`+${alus.length-MAX_TAGS} más`}</button>`:'')
      || '<span style="color:#94a3b8;font-size:12px">Sin alumnos</span>';
    const baja=c.estado==='baja';
    return `<div class="curso-card" style="${baja?'opacity:.7;border:1.5px dashed #cbd5e1':''}">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
        <div style="font-size:20px;font-weight:800;color:#3a1a5c;line-height:1.2">${c.nombre}${baja?' <span class="badge badge-red" style="font-size:10px;vertical-align:middle">BAJA</span>':''}</div>
        <div style="display:flex;gap:4px;flex-shrink:0">
          <button class="btn btn-ghost btn-sm" onclick="modificarCurso(${c.id})" title="Modificar">✏️</button>
          <button class="btn btn-ghost btn-sm" onclick="bajaCurso(${c.id})" title="${baja?'Reactivar':'Dar de baja'}">${baja?'↩️':'⏸️'}</button>
          <button class="btn btn-danger btn-sm" onclick="eliminarCurso(${c.id})" title="Eliminar curso">🗑️</button>
        </div>
      </div>
      <div style="font-size:13px;color:#64748b;margin:6px 0 10px">${TIPO_CURSO_ETQ[tipoDeCurso(c)]?`<span class="badge badge-teal" style="margin-right:6px">${TIPO_CURSO_ETQ[tipoDeCurso(c)]}</span>`:''}Turno ${c.turno}${c.nivelAdultos?' · '+c.nivelAdultos:''}${c.anioCohorte?' · Cohorte '+c.anioCohorte:''}</div>
      <div style="font-size:13px;color:#334155;margin-bottom:8px">🎓 <strong>Alumnos:</strong> ${alus.length}</div>
      <div>${tags}</div>
    </div>`;
  }).join('');
  return `${sectionHeader('Armado de Cursos',`<button class="btn btn-success" onclick="openNuevoCurso()">+ Nuevo Curso</button>`)}
    <div class="curso-grid">${cards||'<div class="empty-msg">No hay cursos. Creá uno con «+ Nuevo Curso».</div>'}</div>`;
}
// Tipos de curso. Capacitación laboral y Formación profesional son cursos de
// adultos: se califican con el Cuadro de Calificación por módulos.
const TIPOS_CURSO=[
  ['comun','Curso común (año y división)'],
  ['adultos','Curso de adultos (año y división)'],
  ['capacitacion','Capacitación laboral'],
  ['formacion','Formación profesional'],
];
const TIPO_CURSO_PREFIJO={adultos:'A - ',capacitacion:'CL - ',formacion:'FP - '};
const TIPO_CURSO_ETQ={adultos:'Adultos',capacitacion:'Capacitación laboral',formacion:'Formación profesional'};
function tipoDeCurso(c){ return (c&&c.tipoCurso)||(c&&c.adultos?'adultos':'comun'); }
// El nombre del curso se arma solo: «3°A - Mañana», «A - 1°A - Noche»,
// «CL - Operador Informático Básico - UP Nº 8 - Noche».
function nombreCursoAuto(año,division,turno,adultos){ return `${adultos?'A - ':''}${año}°${division}${turno?' - '+turno:''}`; }
function nombreCursoTipo(d){
  if(d.tipo==='capacitacion'||d.tipo==='formacion')
    return `${TIPO_CURSO_PREFIJO[d.tipo]}${d.denominacion||'(denominación)'}${d.comision?' - '+d.comision:''}${d.turno?' - '+d.turno:''}`;
  return nombreCursoAuto(d.año,d.division,d.turno,d.tipo==='adultos');
}
function leerFormCurso(){
  const g=id=>{ const el=document.getElementById(id); return el?String(el.value||'').trim():''; };
  return {tipo:g('f-tipo-curso')||'comun', año:parseInt(g('f-año'))||null, division:g('f-div'), turno:g('f-turno'),
    denominacion:g('f-denom'), comision:g('f-comision'), nivel:g('f-nivel-ad'), anioCohorte:parseInt(g('f-cohorte'))||null};
}
function actualizarNombreCurso(){
  const d=leerFormCurso(), esCap=d.tipo==='capacitacion'||d.tipo==='formacion';
  const show=(id,on)=>{ const el=document.getElementById(id); if(el) el.style.display=on?'':'none'; };
  show('f-bloque-anio',!esCap); show('f-bloque-cap',esCap);
  const lbl=document.getElementById('f-denom-lbl'); if(lbl) lbl.textContent=d.tipo==='formacion'?'Denominación del curso de formación profesional':'Denominación de la capacitación';
  const el=document.getElementById('f-nombre-prev'); if(el) el.textContent=nombreCursoTipo(d);
}
function formCursoHTML(c){
  c=c||{}; const tipo=tipoDeCurso(c);
  const o=(l,sel)=>l.map(x=>`<option value="${x}"${String(x)===String(sel)?' selected':''}>${x}</option>`).join('');
  const esc=t=>String(t==null?'':t).replace(/"/g,'&quot;');
  return `
    ${formGroup('Tipo de curso',`<select class="form-input" id="f-tipo-curso" onchange="actualizarNombreCurso()">${TIPOS_CURSO.map(([k,l])=>`<option value="${k}"${k===tipo?' selected':''}>${l}</option>`).join('')}</select>`,true)}
    <div id="f-bloque-anio" class="form-grid-2">
      ${formGroup('Año',`<select class="form-input" id="f-año" onchange="actualizarNombreCurso()">${[1,2,3,4,5,6].map(n=>`<option value="${n}"${n===c.año?' selected':''}>${n}° año</option>`).join('')}</select>`,true)}
      ${formGroup('División',`<select class="form-input" id="f-div" onchange="actualizarNombreCurso()">${o(['A','B','C','D','E','F'],c.division||'A')}</select>`,true)}
    </div>
    <div id="f-bloque-cap" style="display:none">
      ${formGroup('<span id="f-denom-lbl">Denominación de la capacitación</span>',`<input class="form-input" id="f-denom" value="${esc(c.denominacion)}" placeholder="Ej.: Operador Informático Básico" oninput="actualizarNombreCurso()">`,true)}
      <div class="form-grid-3">
        ${formGroup('Comisión',`<input class="form-input" id="f-comision" value="${esc(c.comision)}" placeholder="Ej.: UP Nº 8" oninput="actualizarNombreCurso()">`)}
        ${formGroup('Nivel',`<select class="form-input" id="f-nivel-ad">${o(['','Nivel I','Nivel II','Nivel III'],c.nivelAdultos||'')}</select>`)}
        ${formGroup('Año (cohorte)',`<input class="form-input" type="number" id="f-cohorte" value="${c.anioCohorte||new Date().getFullYear()}">`)}
      </div>
    </div>
    ${formGroup('Turno',`<select class="form-input" id="f-turno" onchange="actualizarNombreCurso()">${o(['Mañana','Tarde','Noche'],c.turno||'Mañana')}</select>`,true)}
    <div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;padding:10px 14px;margin:6px 0 4px;font-size:13px;color:#075985">
      Nombre del curso (se arma automáticamente): <strong id="f-nombre-prev" style="font-size:15px"></strong>
    </div>
    <div style="font-size:12px;color:#64748b;margin-top:6px">Los cursos de adultos, de capacitación laboral y de formación profesional se califican con el <strong>Cuadro de Calificación</strong> por módulos (Aprobado / No Aprobado / En Proceso).</div>`;
}
function datosCursoValidos(d){
  if(d.tipo==='capacitacion'||d.tipo==='formacion'){
    if(!d.denominacion){ alert('Indicá la denominación.'); return false; }
  } else if(!d.año||!d.division){ alert('Completá año y división.'); return false; }
  if(!d.turno){ alert('Indicá el turno.'); return false; }
  return true;
}
function camposCurso(d){
  const esCap=d.tipo==='capacitacion'||d.tipo==='formacion';
  return {nombre:nombreCursoTipo(d), tipoCurso:d.tipo, adultos:d.tipo!=='comun', turno:d.turno,
    año:esCap?null:d.año, division:esCap?'':d.division,
    denominacion:esCap?d.denominacion:'', comision:esCap?d.comision:'', nivelAdultos:esCap?d.nivel:'', anioCohorte:esCap?d.anioCohorte:null};
}
function openNuevoCurso(){
  showModal('Nuevo Curso',`${formCursoHTML({})}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-success" onclick="saveNuevoCurso()">Crear Curso</button>
    </div>`);
  actualizarNombreCurso();
}
function modificarCurso(id){
  const c=DB.cursos.find(x=>x.id===id); if(!c) return;
  showModal('Modificar curso',`${formCursoHTML(c)}
    <div style="font-size:12px;color:#64748b;margin:8px 0">Actual: <strong>${c.nombre}</strong>. Si cambia el nombre, se actualiza también en los alumnos, designaciones y movimientos del curso.</div>
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-success" onclick="guardarModificacionCurso(${id})">Guardar cambios</button>
    </div>`);
  actualizarNombreCurso();
}
function guardarModificacionCurso(id){
  const c=DB.cursos.find(x=>x.id===id); if(!c) return;
  const d=leerFormCurso(); if(!datosCursoValidos(d)) return;
  const campos=camposCurso(d), nombre=campos.nombre;
  if(DB.cursos.some(x=>x.id!==id&&x.nombre===nombre)){ showToast('Ya existe el curso '+nombre+'.','#991b1b'); return; }
  const viejo=c.nombre;
  if(nombre!==viejo){
    DB.alumnos.forEach(a=>{ if(a.curso===viejo) a.curso=nombre; });
    (DB.designaciones||[]).forEach(x=>{ if(x.curso===viejo) x.curso=nombre; });
    (DB.plazas||[]).forEach(p=>{ if(p.curso===viejo) p.curso=nombre; });
    (DB.movimientosAlumnos||[]).forEach(m=>{ if(m.curso===viejo) m.curso=nombre; });
    (DB.cierreNotas||[]).forEach(m=>{ if(m.curso===viejo) m.curso=nombre; });
    (DB.materiasAdeudadas||[]).forEach(m=>{ if(m.curso===viejo) m.curso=nombre; });
    (DB.calificacionesAdultos||[]).forEach(m=>{ if(m.curso===viejo) m.curso=nombre; });
    (DB.preinscripciones||[]).forEach(m=>{ if(m.curso===viejo) m.curso=nombre; });
  }
  Object.assign(c,campos);
  guardarEstado(); closeModal(); navigate('cursos'); showToast('✅ Curso modificado');
}
// Confirmaciones dentro de la propia pantalla (no dependen de confirm()/alert() del navegador)
function bajaCurso(id){
  const c=DB.cursos.find(x=>x.id===id); if(!c) return;
  if(c.estado==='baja'){ c.estado='activo'; delete c.fechaBaja; guardarEstado(); navigate('cursos'); showToast('Curso reactivado'); return; }
  const n=DB.alumnos.filter(a=>a.curso===c.nombre&&a.estado==='activo').length;
  showModal('Dar de baja el curso',`
    <div style="font-size:14px;color:#334155;margin-bottom:12px">¿Confirmás la baja del curso <strong>${c.nombre}</strong>?</div>
    ${n?`<div class="alert-warning" style="margin-bottom:14px">Tiene ${n} alumno(s) activo(s): no se modifican, pero el curso deja de ofrecerse en las operaciones nuevas.</div>`:''}
    <div class="form-actions"><button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
    <button class="btn btn-danger" onclick="confirmarBajaCurso(${id})">Dar de baja</button></div>`);
}
function confirmarBajaCurso(id){
  const c=DB.cursos.find(x=>x.id===id); if(!c) return;
  c.estado='baja'; c.fechaBaja=new Date().toISOString().split('T')[0];
  guardarEstado(); closeModal(); navigate('cursos'); showToast('Curso dado de baja');
}
function eliminarCurso(id){
  const c=DB.cursos.find(x=>x.id===id); if(!c) return;
  const n=DB.alumnos.filter(a=>a.curso===c.nombre).length;
  const activos=DB.alumnos.filter(a=>a.curso===c.nombre&&a.estado==='activo').length;
  if(n&&!activos){
    showModal('Eliminar curso',`<div style="font-size:14px;color:#334155;margin-bottom:10px">¿Eliminar definitivamente el curso <strong>${c.nombre}</strong>?</div>
      <div class="alert-warning" style="margin-bottom:14px">Tiene ${n} alumno(s) que ya no están activos (egresados, bajas o inactivos). Sus legajos, notas y cuadros de calificación se conservan con el nombre del curso.</div>
      <div class="form-actions"><button class="btn btn-ghost" onclick="closeModal()">Cancelar</button><button class="btn btn-danger" onclick="confirmarEliminarCurso(${id})">Eliminar curso</button></div>`);
    return;
  }
  if(n){
    showModal('No se puede eliminar',`<div class="alert-warning" style="margin-bottom:14px">El curso <strong>${c.nombre}</strong> tiene ${activos} alumno(s) activo(s). Pasalos a otro curso (Operaciones con Alumnos → Cambio de división) o dá de baja el curso.</div>
      <div class="form-actions"><button class="btn btn-ghost" onclick="closeModal()">Cerrar</button><button class="btn btn-primary" onclick="closeModal();bajaCurso(${id})">Dar de baja el curso</button></div>`);
    return;
  }
  showModal('Eliminar curso',`<div style="font-size:14px;color:#334155;margin-bottom:14px">¿Eliminar definitivamente el curso <strong>${c.nombre}</strong>? No se puede deshacer.</div>
    <div class="form-actions"><button class="btn btn-ghost" onclick="closeModal()">Cancelar</button><button class="btn btn-danger" onclick="confirmarEliminarCurso(${id})">Eliminar</button></div>`);
}
function confirmarEliminarCurso(id){
  DB.cursos=DB.cursos.filter(x=>x.id!==id);
  guardarEstado(); closeModal(); navigate('cursos'); showToast('Curso eliminado');
}
function saveNuevoCurso(){
  const d=leerFormCurso(); if(!datosCursoValidos(d)) return;
  const campos=camposCurso(d);
  if(DB.cursos.some(c=>c.nombre===campos.nombre)){showToast('Ya existe el curso '+campos.nombre+'.','#991b1b');return;}
  DB.cursos.push({id:uid(),...campos});
  guardarEstado();
  closeModal();navigate('cursos');
}

// ─── ASISTENCIAS (admin) ───
function renderAsistencias(cursoSel, fecha){
  cursoSel = cursoSel || DB.cursos[0]?.nombre || '';
  fecha = fecha || new Date().toISOString().split('T')[0];
  const cursoOpts=DB.cursos.map(c=>`<option value="${c.nombre}"${c.nombre===cursoSel?' selected':''}>${c.nombre}</option>`).join('');
  const alus=DB.alumnos.filter(a=>a.curso===cursoSel);
  const asistDia=DB.asistencias.filter(a=>a.fecha===fecha && alus.some(al=>al.id===a.alumnoId));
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
      <td style="color:#166534;font-weight:700">${p}</td>
      <td style="color:#991b1b;font-weight:700">${au}</td>
      <td style="color:#854d0e;font-weight:700">${t}</td>
      <td style="color:${pct<75?'#991b1b':'#166534'};font-weight:700">${pct}%</td></tr>`;
  });

  if(asistEditing){
    let rows='';
    alus.forEach(a=>{
      const cur=asistTemp[a.id]||'presente';
      ['presente','ausente','tardanza'].forEach(e=>{
        const sel=cur===e;
        const clr=e==='presente'?'#dcfce7':e==='ausente'?'#fee2e2':'#fef9c3';
        const tc=e==='presente'?'#166534':e==='ausente'?'#991b1b':'#854d0e';
        const bc=e==='presente'?'#86efac':e==='ausente'?'#fca5a5':'#fde047';
        asistTemp[a.id]=asistTemp[a.id]||'presente';
      });
      rows+=`<div class="asist-row">
        <span style="font-size:14px;font-weight:600;color:#334155">${a.nombre}</span>
        <div style="display:flex;gap:8px">
          ${['presente','ausente','tardanza'].map(e=>{
            const sel=(asistTemp[a.id]||'presente')===e;
            const clr=e==='presente'?'#dcfce7':e==='ausente'?'#fee2e2':'#fef9c3';
            const tc=e==='presente'?'#166534':e==='ausente'?'#991b1b':'#854d0e';
            const bc=e==='presente'?'#86efac':e==='ausente'?'#fca5a5':'#fde047';
            return `<button class="asist-estado-btn" onclick="setAsistTemp(${a.id},'${e}','${cursoSel}','${fecha}')"
              style="background:${sel?clr:'#fff'};color:${tc};border-color:${bc}">${e}</button>`;
          }).join('')}
        </div>
      </div>`;
    });
    return `${sectionHeader('Asistencias')}
      <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;margin-bottom:20px">
        <div><label class="form-label">Curso</label><select class="form-input" style="width:auto" onchange="initAsistEdit(this.value,'${fecha}')">${cursoOpts}</select></div>
        <div><label class="form-label">Fecha</label><input type="date" class="form-input" style="width:auto" value="${fecha}" onchange="initAsistEdit('${cursoSel}',this.value)"></div>
        <button class="btn btn-success" onclick="saveAsistencias('${cursoSel}','${fecha}')">💾 Guardar</button>
        <button class="btn btn-ghost" onclick="cancelAsistEdit('${cursoSel}','${fecha}')">Cancelar</button>
      </div>
      <div style="background:#fff;border-radius:12px;padding:20px;box-shadow:0 1px 4px rgba(0,0,0,0.06)">
        <h4 style="margin:0 0 16px;color:#1a3a5c">Asistencia — ${cursoSel} — ${fecha}</h4>
        ${rows||'<div class="empty-msg">No hay alumnos en este curso</div>'}
      </div>`;
  }

  return `${sectionHeader('Asistencias')}
    <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;margin-bottom:20px">
      <div><label class="form-label">Curso</label><select class="form-input" style="width:auto" onchange="reRenderAsist(this.value,'${fecha}')">${cursoOpts}</select></div>
      <div><label class="form-label">Fecha</label><input type="date" class="form-input" style="width:auto" value="${fecha}" onchange="reRenderAsist('${cursoSel}',this.value)"></div>
      <button class="btn btn-primary" onclick="initAsistEdit('${cursoSel}','${fecha}')">📝 Tomar/Editar Asistencia</button>
    </div>
    <h4 style="margin:0 0 12px;color:#1a3a5c;font-size:15px">Asistencia del ${fecha} — ${cursoSel}</h4>
    <div class="table-wrap" style="margin-bottom:20px">
      ${tableHTML([
        {key:'nombre',label:'Alumno'},
        {key:'est',label:'Estado',render:r=>{ const e=estadoAl(r.id); return e?badge(e):'<span class="badge badge-gray">Sin registrar</span>'; }},
      ],alus,'No hay alumnos en este curso')}
    </div>
    <h4 style="margin:0 0 12px;color:#1a3a5c;font-size:15px">Resumen anual — ${cursoSel}</h4>
    <div class="table-wrap">
      <table><thead><tr><th>Alumno</th><th>Presentes</th><th>Ausentes</th><th>Tardanzas</th><th>% Asist.</th></tr></thead>
      <tbody>${resumen||'<tr><td colspan="5" class="empty-msg">Sin datos</td></tr>'}</tbody></table>
    </div>`;
}
function reRenderAsist(curso,fecha){ document.querySelector('.main-content').innerHTML=academicoBannerHTML+renderAsistencias(curso,fecha); }
function initAsistEdit(curso,fecha){
  asistEditing=true; asistTemp={};
  const alus=DB.alumnos.filter(a=>a.curso===curso);
  const asistDia=DB.asistencias.filter(a=>a.fecha===fecha&&alus.some(al=>al.id===a.alumnoId));
  alus.forEach(a=>{ asistTemp[a.id]=asistDia.find(x=>x.alumnoId===a.id)?.estado||'presente'; });
  document.querySelector('.main-content').innerHTML=academicoBannerHTML+renderAsistencias(curso,fecha);
}
function setAsistTemp(alumnoId,estado,curso,fecha){
  asistTemp[alumnoId]=estado;
  document.querySelector('.main-content').innerHTML=academicoBannerHTML+renderAsistencias(curso,fecha);
}
function saveAsistencias(curso,fecha){
  const alus=DB.alumnos.filter(a=>a.curso===curso);
  DB.asistencias=DB.asistencias.filter(a=>!(a.fecha===fecha&&alus.some(al=>al.id===a.alumnoId)));
  alus.forEach(a=>{ if(asistTemp[a.id]) DB.asistencias.push({id:uid(),alumnoId:a.id,fecha,estado:asistTemp[a.id]}); });
  asistEditing=false; asistTemp={};
  document.querySelector('.main-content').innerHTML=academicoBannerHTML+renderAsistencias(curso,fecha);
}
function cancelAsistEdit(curso,fecha){ asistEditing=false; asistTemp={}; document.querySelector('.main-content').innerHTML=academicoBannerHTML+renderAsistencias(curso,fecha); }

// ─── NOTAS (admin) ───
function renderNotas(cursoSel){
  cursoSel=cursoSel||DB.cursos[0]?.nombre||'';
  const cursoOpts=DB.cursos.map(c=>`<option value="${c.nombre}"${c.nombre===cursoSel?' selected':''}>${c.nombre}</option>`).join('');
  const alus=DB.alumnos.filter(a=>a.curso===cursoSel);
  const MATS=['Matemática','Lengua','Historia','Física','Química','Geografía','Biología','Ed. Física','Inglés'];
  let tables='';
  alus.forEach(al=>{
    const notasAl=DB.notas.filter(n=>n.alumnoId===al.id);
    const mats=[...new Set(notasAl.map(n=>n.materia))];
    if(!mats.length) return;
    let rows='';
    mats.forEach(m=>{
      const getN=b=>notasAl.find(n=>n.materia===m&&n.bimestre===b)?.nota;
      const vals=[1,2,3,4].map(b=>getN(b)).filter(Boolean);
      const prom=vals.length?(vals.reduce((a,b)=>a+b,0)/vals.length).toFixed(1):'—';
      const pc=parseFloat(prom);
      rows+=`<tr>
        <td style="font-weight:600">${m}</td>
        ${[1,2,3,4].map(b=>{const n=getN(b);return`<td style="text-align:center;font-weight:700;color:${n?pc>=7?'#166534':pc>=6?'#854d0e':'#991b1b':'#cbd5e1'}">${n||'—'}</td>`;}).join('')}
        <td style="text-align:center;font-weight:800;color:${pc>=7?'#166534':pc>=6?'#854d0e':'#991b1b'}">${prom}</td>
      </tr>`;
    });
    tables+=`<div style="background:#fff;border-radius:12px;padding:18px;box-shadow:0 1px 4px rgba(0,0,0,0.06);margin-bottom:14px">
      <div style="font-weight:800;color:#3a1a5c;margin-bottom:12px;font-size:15px">🎓 ${al.nombre}</div>
      <div style="overflow-x:auto"><table>
        <thead><tr style="background:#f8fafc"><th>Materia</th><th style="text-align:center">1°B</th><th style="text-align:center">2°B</th><th style="text-align:center">3°B</th><th style="text-align:center">4°B</th><th style="text-align:center">Prom.</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div></div>`;
  });
  return `${sectionHeader('Gestión de Notas',`<button class="btn btn-success" onclick="openCargarNota()">+ Cargar Nota</button>`)}
    <select class="form-input" style="max-width:180px;margin-bottom:20px" onchange="document.querySelector('.main-content').innerHTML=academicoBannerHTML+renderNotas(this.value)">${cursoOpts}</select>
    ${tables||'<div class="table-wrap"><div class="empty-msg">Sin notas para este curso</div></div>'}`;
}
function openCargarNota(){
  const aluOpts=DB.alumnos.map(a=>`<option value="${a.id}">${a.nombre} (${a.curso})</option>`).join('');
  const matOpts=['Matemática','Lengua','Historia','Física','Química','Geografía','Biología','Ed. Física','Inglés'].map(m=>`<option value="${m}">${m}</option>`).join('');
  showModal('Cargar Nota',`
    ${formGroup('Alumno',selectH('f-alu',aluOpts),true)}
    ${formGroup('Materia',selectH('f-materia',matOpts),true)}
    ${formGroup('Bimestre',selectH('f-bim',[1,2,3,4].map(b=>`<option value="${b}">${b}° Bimestre</option>`).join('')),true)}
    ${formGroup('Nota (1-10)',inputH('f-nota','number',''),true)}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-success" onclick="saveNota()">Guardar Nota</button>
    </div>`);
}
function saveNota(){
  if(!v('f-alu')||!v('f-nota')){alert('Complete todos los campos');return;}
  DB.notas.push({id:uid(),alumnoId:parseInt(v('f-alu')),materia:v('f-materia'),bimestre:parseInt(v('f-bim')),nota:parseFloat(v('f-nota'))});
  closeModal();navigate('notas');
}

