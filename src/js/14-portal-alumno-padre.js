// ═══════════════════════════════════════════════════════════════
// PORTAL ALUMNO
// ═══════════════════════════════════════════════════════════════
function renderLibreta(al){
  const notasAl=DB.notas.filter(n=>n.alumnoId===al.id);
  const asistAl=DB.asistencias.filter(a=>a.alumnoId===al.id);
  const mats=[...new Set(notasAl.map(n=>n.materia))];
  const prs=asistAl.filter(a=>a.estado==='presente').length;
  const aus=asistAl.filter(a=>a.estado==='ausente').length;
  const pct=asistAl.length?Math.round((prs+asistAl.filter(a=>a.estado==='tardanza').length)/asistAl.length*100):100;
  let rows='';
  mats.forEach((m,i)=>{
    const getN=b=>notasAl.find(n=>n.materia===m&&n.bimestre===b)?.nota;
    const vals=[1,2,3,4].map(b=>getN(b)).filter(Boolean);
    const prom=vals.length?(vals.reduce((a,b)=>a+b,0)/vals.length):null;
    const promF=prom?prom.toFixed(1):'—';
    const pc=parseFloat(promF);
    const cond=prom?(prom>=7?'Regular':prom>=4?'Previas':'Libre'):'—';
    const condB=cond==='Regular'?'badge-green':cond==='Previas'?'badge-yellow':'badge-red';
    rows+=`<tr style="background:${i%2===0?'#fff':'#f8fafc'};border-bottom:1px solid #e2e8f0">
      <td style="font-weight:600;padding:10px 14px">${m}</td>
      ${[1,2,3,4].map(b=>{const n=getN(b);return`<td style="text-align:center;padding:10px;font-weight:700;color:${n?n>=7?'#166534':n>=6?'#854d0e':'#991b1b':'#cbd5e1'}">${n||'—'}</td>`;}).join('')}
      <td style="text-align:center;padding:10px;font-weight:800;color:${pc>=7?'#166534':pc>=6?'#854d0e':'#991b1b'}">${promF}</td>
      <td style="text-align:center;padding:10px"><span class="badge ${condB}">${cond}</span></td>
    </tr>`;
  });
  return `<div class="libreta-wrap">
    <div class="libreta-head">
      <div style="font-size:13px;color:#94a3b8;font-weight:700;text-transform:uppercase;letter-spacing:1px">${getInstUser()?.nombre||'Escuela Secundaria'}</div>
      <div style="font-size:26px;font-weight:900;color:#1a3a5c;margin-top:4px">LIBRETA DE CALIFICACIONES</div>
      <div style="font-size:15px;color:#475569;margin-top:4px">Ciclo Lectivo 2025</div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:24px;background:#f8fafc;border-radius:12px;padding:16px">
      <div><div style="font-size:11px;color:#94a3b8;font-weight:600">ALUMNO/A</div><div style="font-size:15px;font-weight:700;color:#334155">${al.nombre}</div></div>
      <div><div style="font-size:11px;color:#94a3b8;font-weight:600">CURSO</div><div style="font-size:15px;font-weight:700;color:#334155">${al.curso}</div></div>
      <div><div style="font-size:11px;color:#94a3b8;font-weight:600">DNI</div><div style="font-size:15px;font-weight:700;color:#334155">${al.dni}</div></div>
      <div><div style="font-size:11px;color:#94a3b8;font-weight:600">ASISTENCIA</div><div style="font-size:15px;font-weight:700;color:${pct<75?'#991b1b':'#166534'}">${pct}% (${aus} ausencias)</div></div>
    </div>
    <div style="overflow-x:auto"><table class="libreta-table" style="width:100%;border-collapse:collapse">
      <thead><tr style="background:#1a3a5c"><th style="padding:10px 14px;color:#fff;text-align:left;font-size:13px">Materia</th>
        ${[1,2,3,4].map(b=>`<th style="padding:10px;color:#fff;text-align:center;font-size:13px">${b}° Bim.</th>`).join('')}
        <th style="padding:10px;color:#fff;text-align:center;font-size:13px">Final</th>
        <th style="padding:10px;color:#fff;text-align:center;font-size:13px">Cond.</th></tr></thead>
      <tbody>${rows||`<tr><td colspan="7" class="empty-msg">Sin calificaciones</td></tr>`}</tbody>
    </table></div>
    <div style="margin-top:24px;padding-top:20px;border-top:2px solid #f1f5f9;display:flex;justify-content:space-between;align-items:flex-end">
      <div style="font-size:12px;color:#94a3b8"><div>Regular: promedio ≥ 7</div><div>Previas: promedio 4–6</div><div>Libre: promedio &lt; 4</div></div>
      <div style="text-align:center"><div style="height:40px;border-bottom:1px solid #94a3b8;width:180px;margin-bottom:4px"></div><div style="font-size:12px;color:#64748b">Firma y sello directivo</div></div>
    </div>
  </div>`;
}
function renderMisNotas(al){
  const notasAl=DB.notas.filter(n=>n.alumnoId===al.id);
  const mats=[...new Set(notasAl.map(n=>n.materia))];
  let html=mats.map(m=>{
    const ns=notasAl.filter(n=>n.materia===m);
    return `<div style="background:#fff;border-radius:12px;padding:18px;box-shadow:0 1px 4px rgba(0,0,0,0.06);margin-bottom:12px">
      <div style="font-weight:800;color:#3a1a5c;margin-bottom:10px;font-size:15px">${m}</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        ${ns.map(n=>`<div style="background:#f8fafc;border-radius:10px;padding:10px 16px;text-align:center;min-width:80px">
          <div style="font-size:11px;color:#94a3b8;font-weight:600">${n.bimestre}° Bim.</div>
          <div style="font-size:28px;font-weight:900;color:${n.nota>=7?'#166534':n.nota>=6?'#854d0e':'#991b1b'}">${n.nota}</div>
        </div>`).join('')}
      </div>
    </div>`;
  }).join('');
  return `${sectionHeader('Mis Notas')}${html||'<div class="table-wrap"><div class="empty-msg">Sin notas registradas</div></div>'}`;
}
function renderMiAsist(al){
  const asist=DB.asistencias.filter(a=>a.alumnoId===al.id).sort((a,b)=>b.fecha.localeCompare(a.fecha));
  const p=asist.filter(a=>a.estado==='presente').length;
  const au=asist.filter(a=>a.estado==='ausente').length;
  const t=asist.filter(a=>a.estado==='tardanza').length;
  return `${sectionHeader('Mi Asistencia')}
    <div class="cards-grid" style="grid-template-columns:repeat(3,1fr)">
      ${cardHTML('Presentes',p,'✅','#166534')}
      ${cardHTML('Ausentes',au,'❌','#991b1b')}
      ${cardHTML('Tardanzas',t,'⏰','#854d0e')}
    </div>
    <div class="table-wrap">${tableHTML([{key:'fecha',label:'Fecha'},{key:'estado',label:'Estado',render:r=>badge(r.estado)}],asist)}</div>`;
}
function renderMisDatos(al){
  const rows=[
    ['Apellido y nombre', `${al.apellido||''}, ${al.nombres||al.nombre}`],
    ['DNI', al.dni],
    ['CUIL', al.cuil||'—'],
    ['Fecha de nacimiento', fmtDate(al.fechaNac)],
    ['Lugar de nacimiento', al.lugarNac||'—'],
    ['Domicilio', al.domicilio||'—'],
    ['Teléfono', al.telefono||'—'],
    ['Curso', al.curso],
    ['Email', al.email||'—'],
    ['Padre/Tutor', al.tutor||al.padre||'—'],
    ['Tel. tutor', al.telTutor||'—'],
  ];
  return `${sectionHeader('Mis Datos')}
    <div style="background:#fff;border-radius:12px;padding:24px;max-width:520px;box-shadow:0 1px 4px rgba(0,0,0,0.06);margin-bottom:16px">
      ${rows.map(([k,vl])=>`
        <div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #f1f5f9;font-size:14px;gap:8px">
          <span style="color:#94a3b8;font-weight:600;font-size:12px;white-space:nowrap">${k}</span>
          <span style="color:#334155;font-weight:600;text-align:right">${vl||'—'}</span>
        </div>`).join('')}
    </div>
    <button class="btn btn-primary" onclick="navigate('mi-legajo')">📋 Ver mi legajo completo</button>`;
}

// ═══════════════════════════════════════════════════════════════
// PORTAL PADRE
// ═══════════════════════════════════════════════════════════════
let padreHijoSel=null;
function renderPadreResumen(al){
  const inst = getInstUser();
  const instBanner = inst ? `
    <div style="background:linear-gradient(135deg,#5c3a1a,#78350f);border-radius:12px;padding:14px 18px;margin-bottom:18px;display:flex;align-items:center;gap:14px;color:#fff">
      <span style="font-size:28px">🏫</span>
      <div>
        <div style="font-size:11px;opacity:0.7;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:2px">Institución de ${al.nombres||al.nombre}</div>
        <div style="font-size:15px;font-weight:800">${inst.nombre}</div>
        <div style="font-size:11px;opacity:0.75;margin-top:2px">CUE: ${inst.cue} · ${inst.tipo}</div>
      </div>
    </div>` : '';
  const asist=DB.asistencias.filter(a=>a.alumnoId===al.id);
  const au=asist.filter(a=>a.estado==='ausente').length;
  const pct=asist.length?Math.round((asist.filter(a=>a.estado!=='ausente').length/asist.length)*100):100;
  const mats=[...new Set(DB.notas.filter(n=>n.alumnoId===al.id).map(n=>n.materia))];
  return `${sectionHeader(`Información de ${al.nombres||al.nombre}`)}
    ${instBanner}
    <div class="cards-grid">
      ${cardHTML('Materias',mats.length,'📚','#5c3a1a')}
      ${cardHTML('Presentes',asist.filter(a=>a.estado==='presente').length,'✅','#166534')}
      ${cardHTML('Ausentes',au,'❌','#991b1b')}
      ${cardHTML('% Asistencia',pct+'%','📈','#1a3a5c')}
    </div>
    <div style="background:#fff;border-radius:12px;padding:20px;box-shadow:0 1px 4px rgba(0,0,0,0.06)">
      <h3 style="margin:0 0 12px;color:#5c3a1a">Datos del alumno/a</h3>
      ${[['Nombre',`${al.apellido||''}, ${al.nombres||al.nombre}`],['DNI',al.dni],['Curso',al.curso],['Fecha de nac.',fmtDate(al.fechaNac)],['Domicilio',al.domicilio||'—'],['Tel. familiar',al.telefono||'—']].map(([k,vl])=>`
        <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:14px;gap:8px">
          <span style="color:#94a3b8;font-weight:600;font-size:12px">${k}</span>
          <span style="color:#334155;font-weight:600;text-align:right">${vl||'—'}</span>
        </div>`).join('')}
    </div>`;
}
function renderPadreNotas(al){
  const notasAl=DB.notas.filter(n=>n.alumnoId===al.id);
  const mats=[...new Set(notasAl.map(n=>n.materia))];
  let html=mats.map(m=>{
    const ns=notasAl.filter(n=>n.materia===m);
    const prom=ns.length?(ns.reduce((a,b)=>a+b.nota,0)/ns.length).toFixed(1):null;
    return `<div style="background:#fff;border-radius:12px;padding:16px;margin-bottom:12px;box-shadow:0 1px 4px rgba(0,0,0,0.06);display:flex;justify-content:space-between;align-items:center">
      <div>
        <div style="font-weight:800;color:#334155;font-size:15px;margin-bottom:8px">${m}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${ns.map(n=>`<span style="background:#f8fafc;border-radius:8px;padding:4px 10px;font-size:13px">
            <span style="color:#94a3b8;font-size:11px">${n.bimestre}°B: </span>
            <span style="font-weight:700;color:${n.nota>=7?'#166534':n.nota>=6?'#854d0e':'#991b1b'}">${n.nota}</span>
          </span>`).join('')}
        </div>
      </div>
      ${prom?`<div style="font-size:30px;font-weight:900;color:${parseFloat(prom)>=7?'#166534':parseFloat(prom)>=6?'#854d0e':'#991b1b'}">${prom}</div>`:''}
    </div>`;
  }).join('');
  return `${sectionHeader(`Notas de ${al.nombre}`)}${html||'<div class="table-wrap"><div class="empty-msg">Sin notas registradas</div></div>'}`;
}
function renderPadreAsist(al){
  const asist=DB.asistencias.filter(a=>a.alumnoId===al.id).sort((a,b)=>b.fecha.localeCompare(a.fecha));
  const p=asist.filter(a=>a.estado==='presente').length;
  const au=asist.filter(a=>a.estado==='ausente').length;
  const t=asist.filter(a=>a.estado==='tardanza').length;
  return `${sectionHeader(`Asistencia de ${al.nombre}`)}
    <div class="cards-grid" style="grid-template-columns:repeat(3,1fr)">
      ${cardHTML('Presentes',p,'✅','#166534')}
      ${cardHTML('Ausentes',au,'❌','#991b1b')}
      ${cardHTML('Tardanzas',t,'⏰','#854d0e')}
    </div>
    <div class="table-wrap">${tableHTML([{key:'fecha',label:'Fecha'},{key:'estado',label:'Estado',render:r=>badge(r.estado)}],asist)}</div>`;
}

