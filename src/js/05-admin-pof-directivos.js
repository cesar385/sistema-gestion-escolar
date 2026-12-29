// ═══════════════════════════════════════════════════════════════
// ADMIN
// ═══════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════
// NAVEGACIÓN DE INSTITUCIONES
// ══════════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════════
// POF / PON — Planta Orgánica Funcional por institución (Administrador)
// Pestañas como en SAGE: Directivos · Administrativos · Docentes ·
// Profesores · Hora por Año y Div. · Plazas Vacías · Divisiones Activas ·
// POF Completa · POI Pdf · Estructura Organización.
// Clic en el cargo → designación y licencias de ese cargo.
// Clic en el DNI   → legajo del agente.
// ═══════════════════════════════════════════════════════════════
let _pofTab='directivos', _pofQ='';
const POF_TABS=[['directivos','Directivos'],['administrativos','Administrativos'],['docentes','Docentes'],['profesores','Profesores'],
  ['horas','Hora por Año y Div.'],['vacias','Plazas Vacías'],['divisiones','Divisiones Activas'],['completa','POF Completa'],['poi','POI Pdf'],['estructura','Estructura Organización']];
const POF_SITREV={'Titular':'TIT','Suplente':'SUP','Interino':'INT','Transitorio':'TRA','Contratado/a':'CON','Sup. Término Fijo':'STF','STF':'STF',
  'Cargo Vacante':'SCV','Sup. Ter. F. Art. 169':'S169','Idóneo (Art. 146 Res. 1000/13)':'IDO','Cargo Político':'POL','Tit. Condicional R500':'TCO','Estabilidad Laboral':'EST'};
const pofHoy=()=>new Date().toISOString().split('T')[0];
function pofCategoria(cargo, horas, esPrec){
  const c=String(cargo||'').toLowerCase();
  if(/director|vicedirector|rector|regente|supervisor|coordinador|jefe/.test(c)) return 'directivos';
  if(esPrec || /secretari|administrativ|preceptor|bibliotec|auxiliar|ordenanza|maestranza|mayordomo|asesor|celador/.test(c)) return 'administrativos';
  if(Number(horas)>0) return 'profesores';
  return 'docentes';
}
function pofCodigo(txt){ const m=String(txt||'').match(/^\s*([0-9A-Za-z]{1,4})\s*-\s*/); return m?m[1]:''; }
// Licencia vigente hoy que afecta a esta designación/plaza (estado del agente en el cargo).
function pofLicenciaHoy(plaza, docenteId, preceptorId){
  const h=pofHoy();
  const vig=l=>l.estado==='aprobada'&&l.desde&&l.desde<=h&&(l.hasta||l.desde)>=h;
  const deLaPlaza=l=>plaza&&getPlazaIds(l).includes(plaza.id);
  const propia=(DB.licencias||[]).find(l=>vig(l)&&(deLaPlaza(l)||(!getPlazaIds(l).length&&((docenteId&&l.docenteId===docenteId)||(preceptorId&&l.preceptorId===preceptorId)))));
  if(propia) return propia;
  return (typeof sgeLicenciasExternasQueAfectan==='function'?sgeLicenciasExternasQueAfectan():[]).find(l=>vig(l)&&plaza&&l._plazasAca.includes(plaza.id))||null;
}
// Filas de la POF: una por cada agente designado en cada plaza (titular y suplentes).
function pofFilas(){
  const filas=[];
  const plazaDe=nro=>(DB.plazas||[]).find(p=>p.nroPlaza===nro);
  (DB.designaciones||[]).filter(d=>d.estado==='activa'||d.estado==='licencia').forEach(d=>{
    const p=plazaDe(d.nroPlaza)||null, doc=(DB.docentes||[]).find(x=>x.id===d.docenteId)||{};
    const horas=Number(d.horas)||Number(p&&p.horasCatedra)||0;
    const lic=pofLicenciaHoy(p,d.docenteId,null);
    filas.push({tipo:'docente', plaza:p, nroPlaza:d.nroPlaza||'—', desig:d, agente:doc, agenteId:d.docenteId,
      cargo:d.cargo||(p&&p.materia)||'—', asignatura:d.materia||(p&&p.materia)||'', codigo:pofCodigo(d.materia||(p&&p.materia)),
      nivel:(p&&p.nivel)||'', turno:(p&&p.turno)||d.turno||'', division:d.curso||(p&&p.curso)||'', horas,
      plazaBaja:p&&p.estado==='cerrada'?(p.fechaCierre||'Cerrada'):'',
      dni:doc.dni||'', nombre:doc.apellido&&doc.nombres?`${doc.apellido}, ${doc.nombres}`:(doc.nombre||'—'), sexo:doc.sexo||'',
      sitRev:POF_SITREV[d.caracter]||d.caracter||'', estado:lic?(lic.motivo||lic.tipo):'Normal', lic,
      categoria:pofCategoria(d.cargo||(p&&p.materia), horas, false)});
  });
  (DB.preceptores||[]).filter(x=>x.estado==='activo').forEach(pr=>{
    const p=plazaDe(pr.nroPlaza)||null, lic=pofLicenciaHoy(p,null,pr.id);
    filas.push({tipo:'preceptor', plaza:p, nroPlaza:pr.nroPlaza||'—', prec:pr, agente:pr, agenteId:pr.id, cargo:'Preceptor/a',
      asignatura:'', codigo:'', nivel:(p&&p.nivel)||'', turno:pr.turno||(p&&p.turno)||'', division:(p&&p.curso)||'', horas:0,
      plazaBaja:p&&p.estado==='cerrada'?(p.fechaCierre||'Cerrada'):'', dni:pr.dni||'', nombre:pr.nombre||'—', sexo:pr.sexo||'',
      sitRev:POF_SITREV[pr.caracter]||pr.caracter||'', estado:lic?(lic.motivo||lic.tipo):'Normal', lic, categoria:'administrativos'});
  });
  // Orden: por plaza; dentro de la plaza, el titular primero y los reemplazos debajo.
  return filas.sort((a,b)=>String(a.nroPlaza).localeCompare(String(b.nroPlaza),'es',{numeric:true})
    || ((a.desig&&a.desig.docenteTitularId)?1:0)-((b.desig&&b.desig.docenteTitularId)?1:0));
}
function pofPlazasVacias(){
  return (DB.plazas||[]).filter(p=>p.estado!=='cerrada'&&p.habilitada!==false&&!plazaOcupante(p.nroPlaza))
    .sort((a,b)=>String(a.nroPlaza).localeCompare(String(b.nroPlaza),'es',{numeric:true}));
}
function pofFiltrar(lista, campos){
  const q=String(_pofQ||'').toLowerCase().trim(); if(!q) return lista;
  return lista.filter(r=>campos.some(c=>String(typeof c==='function'?c(r):r[c]||'').toLowerCase().includes(q)));
}
const pofEsc=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function pofLinkCargo(r,txt){
  const pid=r.plaza?r.plaza.id:'null', did=r.desig?r.desig.id:'null', prid=r.prec?r.prec.id:'null';
  return `<a href="#" onclick="pofVerCargo(${pid},${did},${prid});return false" style="color:#1e3a8a;font-weight:700;text-decoration:none">${pofEsc(txt)}</a>`;
}
function pofLinkDni(r){
  if(!r.dni) return '—';
  const fn=r.tipo==='preceptor'?`verLegajoPreceptor(${r.agenteId})`:`verLegajoDocente(${r.agenteId})`;
  return `<a href="#" onclick="${fn};return false" title="Ver legajo del agente" style="color:#1e3a8a;font-weight:700;text-decoration:none">${pofEsc(String(r.dni).replace(/\D/g,''))}</a>`;
}
function pofEstadoHTML(r){
  return r.estado==='Normal'?'<span style="color:#2563eb">Normal</span>':`<span style="color:#15803d;font-weight:600" title="Licencia vigente">${pofEsc(r.estado)}</span>`;
}
function pofSexo(s){ const x=String(s||'').toUpperCase(); return x.startsWith('F')?'Femenino':x.startsWith('M')?'Masculino':(s||'—'); }
// Tabla con el mismo formato que las del legajo: encabezado gris, una fila de
// filtros por columna y el contador de registros al pie.
function pofTabla(cabeceras, filasHTML, vacio){
  const filtros=cabeceras.map(h=>`<td style="padding:4px 6px;border-bottom:1px solid #e2e8f0">${h?'<input class="form-input pof-f" style="padding:5px 7px;font-size:11px;width:100%" oninput="pofFiltrarColumnas(this)">':''}</td>`).join('');
  return `<div style="overflow-x:auto"><table class="pof-tabla" style="width:100%;border-collapse:collapse;font-size:12px">
      <thead><tr>${cabeceras.map(h=>`<th style="padding:8px 10px;background:#e2e8f0;color:#334155;font-weight:800;font-size:11.5px;text-align:left;white-space:nowrap;border-bottom:2px solid #cbd5e1">${h}</th>`).join('')}</tr>
      <tr style="background:#fff">${filtros}</tr></thead>
      <tbody>${filasHTML.length?filasHTML.join(''):`<tr class="pof-vacio"><td colspan="${cabeceras.length}" style="text-align:center;color:#94a3b8;padding:18px">${vacio||'Sin registros'}</td></tr>`}</tbody></table></div>
    <div class="pof-pie" data-total="${filasHTML.length}" style="font-size:11.5px;color:#64748b;padding:8px 10px;text-align:right;border-top:1px solid #e2e8f0">Mostrando ${filasHTML.length} de ${filasHTML.length}</div>`;
}
function pofFiltrarColumnas(inp){
  const tabla=inp.closest('table'), filtros=[...tabla.querySelectorAll('thead tr:nth-child(2) td')].map(td=>{ const i=td.querySelector('input'); return i?i.value.toLowerCase().trim():''; });
  let vis=0, total=0;
  tabla.querySelectorAll('tbody tr:not(.pof-vacio)').forEach(tr=>{
    total++;
    const celdas=[...tr.children];
    const ok=filtros.every((f,i)=>!f||(celdas[i]&&celdas[i].textContent.toLowerCase().includes(f)));
    tr.style.display=ok?'':'none'; if(ok) vis++;
  });
  const pie=tabla.closest('.pof-panel')?.querySelector('.pof-pie'); if(pie) pie.textContent=`Mostrando ${vis} de ${total}`;
}
function pofFilaCargo(r){
  const reemplazo=r.desig&&r.desig.docenteTitularId;
  return `<tr${reemplazo?' style="background:#fafafa"':''}><td>${pofEsc(reemplazo?'':r.nroPlaza)}</td><td>${reemplazo?'<span style="color:#94a3b8">↳ </span>':''}${pofLinkCargo(r,r.cargo)}</td><td>${pofEsc(r.codigo)}</td><td>${pofEsc(r.nivel)}</td><td>${pofEsc(String(r.turno).charAt(0))}</td>
    <td>${pofEsc(r.plazaBaja?fmtDate(r.plazaBaja):'')}</td><td>${pofLinkDni(r)}</td><td>${pofEsc(r.nombre)}</td><td>${pofSexo(r.sexo)}</td><td>${pofEsc(r.sitRev)}</td><td>${pofEstadoHTML(r)}</td></tr>`;
}
const POF_CAB_CARGO=['Plaza','Cargo','Cód.','Nivel','Turno','Plaza baja','DNI','Agente','Sexo','Sit. rev.','Estado'];
const POF_CAMPOS=['nroPlaza','cargo','asignatura','nivel','turno','division','dni','nombre','sitRev','estado'];

function pofContenido(tab){
  const filas=pofFilas();
  if(['directivos','administrativos','docentes'].includes(tab)){
    const l=pofFiltrar(filas.filter(r=>r.categoria===tab),POF_CAMPOS);
    return pofTabla(POF_CAB_CARGO,l.map(pofFilaCargo),'No hay agentes en esta categoría');
  }
  if(tab==='profesores'){
    const l=pofFiltrar(filas.filter(r=>r.categoria==='profesores'),POF_CAMPOS);
    return pofTabla(['Plaza','Asignatura','Nivel','Horas','Turno','División','DNI','Agente','Sexo','Sit. rev.','Estado'],
      l.map(r=>`<tr><td>${pofEsc(r.desig&&r.desig.docenteTitularId?'':r.nroPlaza)}</td><td>${pofLinkCargo(r,r.asignatura||r.cargo)}</td><td>${pofEsc(r.nivel)}</td><td>${r.horas||''}</td><td>${pofEsc(String(r.turno).charAt(0))}</td><td>${pofEsc(r.division)}</td>
        <td>${pofLinkDni(r)}</td><td>${pofEsc(r.nombre)}</td><td>${pofSexo(r.sexo)}</td><td>${pofEsc(r.sitRev)}</td><td>${pofEstadoHTML(r)}</td></tr>`),'No hay profesores con horas cátedra');
  }
  if(tab==='horas'){
    const grupos={};
    // Horas de cada plaza: las de la plaza o, si no están cargadas, las de su designación vigente.
    (DB.plazas||[]).filter(p=>p.estado!=='cerrada').forEach(p=>{
      const oc=plazaOcupante(p.nroPlaza), d=oc&&oc.desig;
      const hs=Number(p.horasCatedra)||Number(d&&d.horas)||0; if(!hs) return;
      const cur=(p.curso&&p.curso!=='—')?p.curso:((d&&d.curso)||'Sin división');
      const k=cur+'|'+(p.turno||'');
      const g=grupos[k]||(grupos[k]={curso:cur,turno:p.turno||'',espacios:0,horas:0,cubiertas:0});
      g.espacios++; g.horas+=hs; if(oc) g.cubiertas+=hs;
    });
    let l=Object.values(grupos).sort((a,b)=>(luaAnioCurso(a.curso)-luaAnioCurso(b.curso))||a.curso.localeCompare(b.curso,'es'));
    l=pofFiltrar(l,['curso','turno']);
    const tot=l.reduce((t,g)=>({e:t.e+g.espacios,h:t.h+g.horas,c:t.c+g.cubiertas}),{e:0,h:0,c:0});
    return pofTabla(['Año / División','Turno','Espacios curriculares','Horas cátedra','Horas cubiertas','Horas vacantes'],
      l.map(g=>`<tr><td><strong>${pofEsc(g.curso)}</strong></td><td>${pofEsc(g.turno)}</td><td>${g.espacios}</td><td>${g.horas}</td><td style="color:#166534">${g.cubiertas}</td><td style="color:${g.horas-g.cubiertas?'#b91c1c':'#64748b'};font-weight:${g.horas-g.cubiertas?700:400}">${g.horas-g.cubiertas}</td></tr>`)
      .concat(l.length?[`<tr style="background:#f1f5f9;font-weight:800"><td>Total</td><td></td><td>${tot.e}</td><td>${tot.h}</td><td>${tot.c}</td><td>${tot.h-tot.c}</td></tr>`]:[]),
      'No hay plazas con horas cátedra cargadas');
  }
  if(tab==='vacias'){
    const l=pofFiltrar(pofPlazasVacias(),['nroPlaza','materia','curso','turno','nivel']);
    return pofTabla(['Plaza','Cargo / Asignatura','Cód.','Nivel','Turno','División','Horas','Creación','Cierre',''],
      l.map(p=>`<tr><td>${pofEsc(p.nroPlaza)}</td><td><a href="#" onclick="pofVerCargo(${p.id},null,null);return false" style="color:#1e3a8a;font-weight:700;text-decoration:none">${pofEsc(p.materia)}</a></td><td>${pofEsc(pofCodigo(p.materia))}</td><td>${pofEsc(p.nivel||'')}</td><td>${pofEsc(String(p.turno||'').charAt(0))}</td><td>${pofEsc(p.curso&&p.curso!=='—'?p.curso:'')}</td><td>${p.horasCatedra||''}</td><td>${fmtDate(p.fechaCreacion)}</td><td>${p.fechaCierre?fmtDate(p.fechaCierre):''}</td>
        <td style="white-space:nowrap">${canManagePlazas()?`<button class="btn btn-primary btn-sm" onclick="openDesig(${p.id})">🧑‍🏫 Asignar</button>`:''}</td></tr>`),'No hay plazas vacías');
  }
  if(tab==='divisiones'){
    let l=(DB.cursos||[]).filter(c=>c.estado!=='baja').map(c=>{
      const dsg=p=>{ const o=plazaOcupante(p.nroPlaza); return o&&o.desig; };
      const pl=(DB.plazas||[]).filter(p=>p.estado!=='cerrada'&&(p.curso===c.nombre||(dsg(p)&&dsg(p).curso===c.nombre)));
      return {c, alumnos:(DB.alumnos||[]).filter(a=>a.curso===c.nombre&&a.estado==='activo').length, espacios:pl.length,
        horas:pl.reduce((t,p)=>t+(Number(p.horasCatedra)||Number(dsg(p)&&dsg(p).horas)||0),0), vacantes:pl.filter(p=>!plazaOcupante(p.nroPlaza)).length};
    }).sort((a,b)=>(luaAnioCurso(a.c.nombre)-luaAnioCurso(b.c.nombre))||String(a.c.nombre).localeCompare(String(b.c.nombre),'es'));
    l=pofFiltrar(l,[r=>r.c.nombre,r=>r.c.turno]);
    return pofTabla(['División','Turno','Alumnos activos','Espacios curriculares','Horas cátedra','Plazas vacantes'],
      l.map(r=>`<tr><td><strong>${pofEsc(r.c.nombre)}</strong></td><td>${pofEsc(r.c.turno||'')}</td><td>${r.alumnos}</td><td>${r.espacios}</td><td>${r.horas}</td><td style="color:${r.vacantes?'#b91c1c':'#64748b'};font-weight:${r.vacantes?700:400}">${r.vacantes}</td></tr>`),'No hay divisiones activas');
  }
  if(tab==='completa'){
    const nombres={directivos:'Directivo',administrativos:'Administrativo',docentes:'Docente',profesores:'Profesor'};
    const vac=pofPlazasVacias().map(p=>({vacia:true,plaza:p,nroPlaza:p.nroPlaza,cargo:p.materia,nivel:p.nivel||'',turno:p.turno||'',division:p.curso&&p.curso!=='—'?p.curso:'',horas:p.horasCatedra||0,categoria:pofCategoria(p.materia,p.horasCatedra,false),dni:'',nombre:'VACANTE',sitRev:'',estado:''}));
    const l=pofFiltrar([...filas,...vac].sort((a,b)=>String(a.nroPlaza).localeCompare(String(b.nroPlaza),'es',{numeric:true})),POF_CAMPOS);
    return pofTabla(['Plaza','Tipo','Cargo / Asignatura','Nivel','Turno','División','Horas','DNI','Agente','Sit. rev.','Estado'],
      l.map(r=>`<tr${r.vacia?' style="background:#fff7ed"':''}><td>${pofEsc(r.nroPlaza)}</td><td>${nombres[r.categoria]||''}</td><td>${r.vacia?`<a href="#" onclick="pofVerCargo(${r.plaza.id},null,null);return false" style="color:#1e3a8a;font-weight:700;text-decoration:none">${pofEsc(r.cargo)}</a>`:pofLinkCargo(r,r.asignatura&&r.categoria==='profesores'?r.asignatura:r.cargo)}</td><td>${pofEsc(r.nivel)}</td><td>${pofEsc(String(r.turno).charAt(0))}</td><td>${pofEsc(r.division)}</td><td>${r.horas||''}</td>
        <td>${r.vacia?'':pofLinkDni(r)}</td><td>${r.vacia?'<span style="color:#c2410c;font-weight:700">VACANTE</span>':pofEsc(r.nombre)}</td><td>${pofEsc(r.sitRev)}</td><td>${r.vacia?'':pofEstadoHTML(r)}</td></tr>`));
  }
  if(tab==='poi'){
    return `<div class="alert-info" style="margin-bottom:12px">📄 Genera la <strong>Planta Orgánica Institucional</strong> en un documento listo para imprimir o guardar como PDF (POF completa, agrupada por tipo de cargo, con horas por división).</div>
      <button class="btn btn-primary" onclick="pofImprimirPOI()">🖨️ Generar POI (PDF)</button>`;
  }
  // Estructura organizacional
  const inst=instActual()||{};
  const cnt=k=>filas.filter(r=>r.categoria===k).length;
  const dir=filas.filter(r=>r.categoria==='directivos');
  const adm=filas.filter(r=>r.categoria==='administrativos');
  const divs=(DB.cursos||[]).filter(c=>c.estado!=='baja');
  const nodo=(t,items,color)=>`<div style="border:1px solid #e2e8f0;border-left:4px solid ${color};border-radius:10px;padding:10px 14px;background:#fff;margin-bottom:10px">
      <div style="font-weight:800;color:${color};margin-bottom:6px">${t}</div>${items.length?items.map(x=>`<div style="font-size:12.5px;padding:2px 0">${x}</div>`).join(''):'<div style="font-size:12px;color:#94a3b8">Sin cargos</div>'}</div>`;
  return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px">
    <div>${nodo('🏫 '+pofEsc(inst.nombre||'Institución'),[`CUE: ${pofEsc(inst.cue||'—')}`,`Nivel: ${pofEsc(inst.nivel||'—')}`,`Turnos: ${pofEsc(Array.isArray(inst.turnos)?inst.turnos.join(', '):(inst.turnos||'—'))}`,`Domicilio: ${pofEsc(inst.direccion||'—')}`],'#1a3a5c')}
      ${nodo(`🎓 Dirección (${dir.length})`,dir.map(r=>`${pofLinkCargo(r,r.cargo)} — ${pofEsc(r.nombre)}`),'#6d28d9')}
      ${nodo(`🗂️ Secretaría y administración (${adm.length})`,adm.map(r=>`${pofLinkCargo(r,r.cargo)} — ${pofEsc(r.nombre)}`),'#0f766e')}</div>
    <div>${nodo('👩‍🏫 Cuerpo docente',[`Docentes en cargo: <strong>${cnt('docentes')}</strong>`,`Profesores (horas cátedra): <strong>${cnt('profesores')}</strong>`,`Plazas vacías: <strong>${pofPlazasVacias().length}</strong>`],'#1d4ed8')}
      ${nodo(`📚 Divisiones activas (${divs.length})`,divs.map(c=>`${pofEsc(c.nombre)}${c.turno?` · ${pofEsc(c.turno)}`:''} — ${(DB.alumnos||[]).filter(a=>a.curso===c.nombre&&a.estado==='activo').length} alumnos`),'#b45309')}</div>
  </div>`;
}

function renderPOF(tab){
  if(tab) _pofTab=tab;
  const rol=currentUser.rol, esAdmin=rol==='admin';
  if(!['admin','institucion','director'].includes(rol)) return `${sectionHeader('POF / PON')}<div class="alert-info">Disponible para el equipo directivo y el Administrador.</div>`;
  const inst=instActual()||INSTITUCIONES.find(i=>i.id===currentInstitucionId)||null;
  const selector=!esAdmin?'':`<select class="form-input" style="max-width:340px" onchange="pofCambiarInstitucion(this.value)">
      ${inst?'':'<option value="">— Elegí una institución —</option>'}${INSTITUCIONES.map(i=>`<option value="${i.id}"${inst&&i.id===inst.id?' selected':''}>${pofEsc((i.cue?i.cue+' - ':'')+i.nombre)}</option>`).join('')}</select>`;
  if(!inst) return `${sectionHeader('POF / PON')}<div class="alert-info" style="margin-bottom:12px">Ingresá a una institución para ver su planta orgánica funcional.</div>`;
  const filas=pofFilas();
  const n=k=>filas.filter(r=>r.categoria===k).length;
  const cont={directivos:n('directivos'),administrativos:n('administrativos'),docentes:n('docentes'),profesores:n('profesores'),vacias:pofPlazasVacias().length,divisiones:(DB.cursos||[]).filter(c=>c.estado!=='baja').length};
  const titulo=(POF_TABS.find(t=>t[0]===_pofTab)||[,''])[1];
  // Pestañas con el mismo estilo que las del legajo del agente.
  const tabs=`<div style="background:#1a3a5c;border-radius:8px 8px 0 0;padding:6px 8px 0;display:flex;gap:3px;flex-wrap:wrap">${POF_TABS.map(([id,l])=>`
    <button onclick="pofIrTab('${id}')" style="background:${_pofTab===id?'#fff':'transparent'};color:${_pofTab===id?'#1a3a5c':'#cbd5e1'};border:none;border-radius:6px 6px 0 0;padding:8px 14px;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap">
      ${l}${cont[id]!=null?` <span style="opacity:.75;font-weight:600">(${cont[id]})</span>`:''}
    </button>`).join('')}</div>`;
  return `${sectionHeader(`POF / PON — ${pofEsc((inst.cue?inst.cue+' - ':'')+inst.nombre)}`, selector)}
    <style>.pof-tabla td{font-size:12px;vertical-align:middle;padding:7px 10px;border-bottom:1px solid #f1f5f9}.pof-tabla tbody tr:hover{background:#f8fafc}</style>
    <div class="card pof-panel" style="padding:0;overflow:hidden">
      ${tabs}
      <div style="font-weight:800;color:#fff;background:#0e7490;padding:8px 14px;font-size:13px">${titulo}
        <span style="float:right;font-weight:500;font-size:11.5px;opacity:.9">Clic en el cargo: designación y licencias · clic en el DNI: legajo</span></div>
      <div id="pof-cuerpo" style="padding:${['poi','estructura'].includes(_pofTab)?'14px':'0'}">${pofContenido(_pofTab)}</div>
    </div>`;
}
function pofIrTab(t){ _pofTab=t; document.querySelector('.main-content').innerHTML=renderPOF(t); }
function pofCambiarInstitucion(id){
  if(!id || currentUser.rol!=='admin') return;
  const n=isNaN(Number(id))?id:Number(id);
  if(!INST_DATA[n]) INST_DATA[n]=createEmptyInstData();
  currentInstitucionId=n; DB=INST_DATA[n]; _pofQ='';
  renderTopbar(); renderAdmin('pof');
}

// Detalle de un cargo: plaza, designación(es) y licencias de ese cargo.
function pofVerCargo(plazaId, desigId, precId){
  const p=plazaId!=null?(DB.plazas||[]).find(x=>x.id===plazaId):null;
  const d=desigId!=null?(DB.designaciones||[]).find(x=>x.id===desigId):null;
  const pr=precId!=null?(DB.preceptores||[]).find(x=>x.id===precId):null;
  const doc=d?(DB.docentes||[]).find(x=>x.id===d.docenteId):null;
  const nro=(p&&p.nroPlaza)||(d&&d.nroPlaza)||(pr&&pr.nroPlaza)||'';
  // Licencias del cargo: asociadas a la plaza, o del agente sin plaza asociada.
  const lics=(DB.licencias||[]).filter(l=>l.estado!=='anulada'&&((p&&getPlazaIds(l).includes(p.id))
      ||(!getPlazaIds(l).length&&((d&&l.docenteId===d.docenteId)||(pr&&l.preceptorId===pr.id)))))
    .concat(p&&typeof sgeLicenciasExternasQueAfectan==='function'?sgeLicenciasExternasQueAfectan().filter(l=>l.estado!=='anulada'&&l._plazasAca.includes(p.id)):[])
    .sort((a,b)=>(b.desde||'').localeCompare(a.desde||''));
  const otras=nro?(DB.designaciones||[]).filter(x=>x.nroPlaza===nro&&(!d||x.id!==d.id)).sort((a,b)=>(b.desde||'').localeCompare(a.desde||'')):[];
  const fila=(k,v)=>`<div><div style="font-size:10.5px;color:#64748b;font-weight:700;text-transform:uppercase">${k}</div><div style="font-size:13.5px;color:#1e293b">${v||'—'}</div></div>`;
  const nombreDoc=x=>{ const dd=(DB.docentes||[]).find(y=>y.id===x.docenteId); return dd?(dd.apellido&&dd.nombres?`${dd.apellido}, ${dd.nombres}`:dd.nombre):'—'; };
  const body=`
    ${p?`<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px;margin-bottom:12px;display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px">
      ${fila('Plaza',`<code style="background:#dbeafe;color:#1e40af;padding:2px 7px;border-radius:5px;font-weight:800">${pofEsc(p.nroPlaza)}</code>`)}${fila('Cargo / Asignatura',pofEsc(p.materia))}${fila('Nivel',pofEsc(p.nivel))}${fila('Turno',pofEsc(p.turno))}${fila('División',pofEsc(p.curso&&p.curso!=='—'?p.curso:''))}${fila('Horas cátedra',p.horasCatedra||'—')}${fila('Estado',badgePlazaEstado(p))}</div>`:''}
    <div style="font-weight:800;color:#1a3a5c;margin:4px 0 8px">📌 Designación</div>
    ${d?`<div style="border:1px solid #bbf7d0;background:#f0fdf4;border-radius:10px;padding:12px;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:6px">
        ${fila('Agente',`${pofEsc(nombreDoc(d))}${doc&&doc.dni?` · <a href="#" onclick="closeModal();verLegajoDocente(${doc.id});return false">DNI ${pofEsc(doc.dni)}</a>`:''}`)}
        ${fila('Cargo',pofEsc(d.cargo))}${fila('Situación de revista',badgeCaracter(d.caracter))}${fila('Modalidad',pofEsc(d.modalidad))}
        ${fila('Horas',d.horas||'—')}${fila('Desde',fmtDate(d.desde))}${fila('Hasta',d.hasta?fmtDate(d.hasta):'Sin vencimiento')}${fila('N° expediente',pofEsc(d.nroExp))}${fila('Estado',badge(d.estado))}
        ${d.docenteTitularId?fila('Reemplaza a',pofEsc(nombreDoc({docenteId:d.docenteTitularId}))):''}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px"><button class="btn btn-ghost btn-sm" onclick="closeModal();verDetalleDesig(${d.id})">🔍 Ver designación completa</button>
        <button class="btn btn-ghost btn-sm" onclick="generarNotifDesignacion(${d.id})">🖨️ Notificación</button>
        ${nro?`<button class="btn btn-ghost btn-sm" onclick="closeModal();verHistorialPlaza('${pofEsc(nro)}')">🕓 Historial de la plaza</button>`:''}</div>`
      :pr?`<div style="border:1px solid #99f6e4;background:#f0fdfa;border-radius:10px;padding:12px;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:12px">
        ${fila('Agente',`${pofEsc(pr.nombre)}${pr.dni?` · <a href="#" onclick="closeModal();verLegajoPreceptor(${pr.id});return false">DNI ${pofEsc(pr.dni)}</a>`:''}`)}${fila('Cargo','Preceptor/a')}${fila('Turno',pofEsc(pr.turno))}${fila('Estado',badge(pr.estado))}</div>`
      :`<div style="color:#c2410c;font-weight:700;margin-bottom:12px">Plaza vacante: sin designación vigente.${p&&canManagePlazas()?` <button class="btn btn-primary btn-sm" style="margin-left:8px" onclick="closeModal();openDesig(${p.id})">🧑‍🏫 Asignar</button>`:''}</div>`}
    <div style="font-weight:800;color:#1a3a5c;margin:4px 0 8px">📋 Licencias del cargo (${lics.length})</div>
    ${lics.length?`<div class="table-wrap"><table><thead><tr><th>Agente</th><th>Tipo</th><th>Desde</th><th>Hasta</th><th>Estado</th><th>N° exp.</th><th></th></tr></thead><tbody>${lics.map(l=>{
        const s=l._externa?null:solicitanteLicencia(l);
        const ver=l._externa?`sgeEnInstitucion(${JSON.stringify(l._inst)},()=>verDetalleLic(${l.id}))`:`verDetalleLic(${l.id})`;
        return `<tr><td>${pofEsc(s?s.nombre:(l._externa?'('+l._instNombre+')':'—'))}</td><td>${pofEsc(l.motivo||l.tipo)}</td><td>${fmtDate(l.desde)}</td><td>${fmtDate(l.hasta||l.desde)}</td><td>${badge(l.estado)}</td><td style="font-size:11px;color:#6d28d9;font-weight:700">${pofEsc(l.nroExp||'')}</td><td><button class="btn btn-ghost btn-sm" onclick="closeModal();${ver}">🔍</button></td></tr>`;
      }).join('')}</tbody></table></div>`:'<div style="font-size:13px;color:#94a3b8;margin-bottom:10px">Sin licencias registradas para este cargo.</div>'}
    ${otras.length?`<div style="font-weight:800;color:#1a3a5c;margin:14px 0 8px">🕓 Otras designaciones en la plaza</div>
      <div class="table-wrap"><table><thead><tr><th>Agente</th><th>Situación</th><th>Desde</th><th>Hasta</th><th>Estado</th></tr></thead><tbody>${otras.map(x=>`<tr><td>${pofEsc(nombreDoc(x))}</td><td>${badgeCaracter(x.caracter)}</td><td>${fmtDate(x.desde)}</td><td>${x.hasta?fmtDate(x.hasta):'—'}</td><td>${badge(x.estado)}</td></tr>`).join('')}</tbody></table></div>`:''}
    <div class="form-actions"><button class="btn btn-ghost" onclick="closeModal()">Cerrar</button></div>`;
  showModal(`${pofEsc(d?d.cargo:pr?'Preceptor/a':(p?p.materia:'Cargo'))}${nro?` — Plaza ${pofEsc(nro)}`:''}`, body);
}

// POI: Planta Orgánica Institucional para imprimir / guardar como PDF.
// Documento A4 apaisado con encabezado institucional, datos del
// establecimiento, resumen, planta por tipo de cargo (profesores agrupados
// por división), plazas vacías, horas por año/división, agentes con licencia
// vigente y bloque de firmas.
function pofImprimirPOI(){
  const inst=instActual()||{}, filas=pofFilas(), vac=pofPlazasVacias();
  const ciudad=typeof ciudadInst==='function'?(ciudadInst(inst)||''):'';
  const hoy=new Date(), anio=hoy.getFullYear();
  const E=pofEsc, F=d=>d?fmtDate(d):'';
  const por=k=>filas.filter(r=>r.categoria===k);
  const dir=por('directivos'), adm=por('administrativos'), doc=por('docentes'), prof=por('profesores');
  const enLic=filas.filter(r=>r.lic);
  const director=dir.find(r=>/director|rector/i.test(r.cargo)&&!/vice/i.test(r.cargo)&&!(r.desig&&r.desig.docenteTitularId))||dir[0];
  const secretario=adm.find(r=>/secretari/i.test(r.cargo));
  // Horas por año y división
  const grupos={};
  (DB.plazas||[]).filter(p=>p.estado!=='cerrada').forEach(p=>{
    const oc=plazaOcupante(p.nroPlaza), d=oc&&oc.desig, hs=Number(p.horasCatedra)||Number(d&&d.horas)||0; if(!hs) return;
    const cur=(p.curso&&p.curso!=='—')?p.curso:((d&&d.curso)||'Sin división'), k=cur+'|'+(p.turno||'');
    const g=grupos[k]||(grupos[k]={curso:cur,turno:p.turno||'',espacios:0,horas:0,cubiertas:0});
    g.espacios++; g.horas+=hs; if(oc) g.cubiertas+=hs;
  });
  const horas=Object.values(grupos).sort((a,b)=>(luaAnioCurso(a.curso)-luaAnioCurso(b.curso))||a.curso.localeCompare(b.curso,'es'));
  const totH=horas.reduce((t,g)=>({h:t.h+g.horas,c:t.c+g.cubiertas}),{h:0,c:0});
  const divisiones=(DB.cursos||[]).filter(c=>c.estado!=='baja');
  const alumnos=(DB.alumnos||[]).filter(a=>a.estado==='activo').length;

  const sit=r=>r.sitRev?`<span class="sr">${E(r.sitRev)}</span>`:'';
  const est=r=>r.lic?`<span class="lic">${E(r.estado)}</span>`:'Normal';
  const nomb=r=>`${E(r.nombre)}${r.desig&&r.desig.docenteTitularId?' <span class="mini">(reemplazo)</span>':''}`;
  const tablaCargos=(l,conHoras)=>`<table><thead><tr><th style="width:8%">Plaza</th><th>Cargo</th><th style="width:9%">Nivel</th><th style="width:7%">Turno</th>${conHoras?'<th style="width:5%">Hs</th>':''}<th style="width:10%">DNI</th><th style="width:22%">Agente</th><th style="width:6%">Sit. rev.</th><th style="width:12%">Estado</th></tr></thead>
    <tbody>${l.map(r=>`<tr${r.desig&&r.desig.docenteTitularId?' class="reemp"':''}><td>${E(r.nroPlaza)}</td><td>${E(r.cargo)}</td><td>${E(r.nivel)}</td><td>${E(r.turno)}</td>${conHoras?`<td class="num">${r.horas||''}</td>`:''}<td>${E(r.dni)}</td><td>${nomb(r)}</td><td>${sit(r)}</td><td>${est(r)}</td></tr>`).join('')}</tbody></table>`;
  // Profesores agrupados por división, con subtotal de horas
  const porDiv={};
  prof.forEach(r=>{ const k=r.division||'Sin división'; (porDiv[k]=porDiv[k]||[]).push(r); });
  const divKeys=Object.keys(porDiv).sort((a,b)=>(luaAnioCurso(a)-luaAnioCurso(b))||a.localeCompare(b,'es'));
  const tablaProf=divKeys.length?`<table><thead><tr><th style="width:8%">Plaza</th><th>Espacio curricular</th><th style="width:7%">Turno</th><th style="width:5%">Hs</th><th style="width:10%">DNI</th><th style="width:22%">Agente</th><th style="width:6%">Sit. rev.</th><th style="width:12%">Estado</th></tr></thead><tbody>${
    divKeys.map(k=>{ const l=porDiv[k], hs=l.filter(r=>!(r.desig&&r.desig.docenteTitularId)).reduce((t,r)=>t+(Number(r.horas)||0),0);
      return `<tr class="grupo"><td colspan="8">${E(k)} <span class="mini">· ${l.length} agente${l.length!==1?'s':''} · ${hs} hs cátedra</span></td></tr>`
        +l.map(r=>`<tr${r.desig&&r.desig.docenteTitularId?' class="reemp"':''}><td>${E(r.nroPlaza)}</td><td>${E(r.asignatura||r.cargo)}</td><td>${E(r.turno)}</td><td class="num">${r.horas||''}</td><td>${E(r.dni)}</td><td>${nomb(r)}</td><td>${sit(r)}</td><td>${est(r)}</td></tr>`).join(''); }).join('')
  }</tbody></table>`:'';
  let nSec=0; const sec=(t,cont)=>cont?`<section><h3><span>${['I','II','III','IV','V','VI','VII','VIII'][nSec++]}.</span> ${t}</h3>${cont}</section>`:'';
  const dato=(k,v)=>`<div class="dato"><label>${k}</label><div>${v||'—'}</div></div>`;
  const tarjeta=(n,t,c)=>`<div class="kpi" style="border-top-color:${c}"><b>${n}</b><span>${t}</span></div>`;
  const turnos=Array.isArray(inst.turnos)?inst.turnos.join(', '):(inst.turnos||'');

  const html=`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>POI ${anio} — ${E(inst.nombre||'')}</title>
<style>
  @page{size:A4 landscape;margin:12mm 12mm 14mm}
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:Arial,Helvetica,sans-serif;font-size:9pt;color:#111;background:#e5e7eb}
  .hoja{background:#fff;max-width:297mm;margin:16px auto;padding:12mm;box-shadow:0 2px 10px rgba(0,0,0,.15)}
  .enc{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2.5px solid #1a3a5c;padding-bottom:8px;margin-bottom:10px}
  .enc .inst{font-size:13pt;font-weight:bold;color:#1a3a5c;text-transform:uppercase}
  .enc .dep{font-size:8.5pt;color:#475569;margin-top:2px}
  .enc .doc{text-align:right}
  .enc .doc .t{font-size:14pt;font-weight:bold;text-transform:uppercase;letter-spacing:.5px}
  .enc .doc .s{font-size:8.5pt;color:#475569}
  .datos{display:grid;grid-template-columns:repeat(4,1fr);gap:6px 18px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:8px 10px;margin-bottom:10px}
  .dato label{display:block;font-size:7pt;font-weight:bold;text-transform:uppercase;color:#64748b}
  .dato div{font-size:9pt;font-weight:600}
  .kpis{display:grid;grid-template-columns:repeat(8,1fr);gap:6px;margin-bottom:12px}
  .kpi{border:1px solid #e2e8f0;border-top:3px solid #1a3a5c;border-radius:5px;padding:5px 6px;text-align:center}
  .kpi b{display:block;font-size:14pt;color:#0f172a}.kpi span{font-size:7pt;color:#475569;text-transform:uppercase;font-weight:bold}
  section{margin-bottom:12px}
  h3{font-size:10pt;color:#fff;background:#1a3a5c;padding:4px 8px;border-radius:4px 4px 0 0;text-transform:uppercase;letter-spacing:.3px;break-after:avoid}
  h3 span{opacity:.75;margin-right:4px}
  table{width:100%;border-collapse:collapse}
  thead{display:table-header-group}
  th{background:#e2e8f0;color:#1e293b;font-size:7.5pt;text-transform:uppercase;text-align:left;padding:4px 5px;border:1px solid #cbd5e1}
  td{padding:3.5px 5px;border:1px solid #e2e8f0;vertical-align:top}
  tbody tr:nth-child(even){background:#fafafa}
  tr{break-inside:avoid}
  tr.reemp td{color:#475569}tr.reemp td:nth-child(2)::before{content:"↳ ";color:#94a3b8}
  tr.grupo td{background:#eef2ff;font-weight:bold;color:#1e3a8a;border-top:1.5px solid #c7d2fe}
  td.num{text-align:right}
  .sr{font-weight:bold;font-size:8pt}.lic{color:#15803d;font-weight:bold}.mini{font-size:7.5pt;color:#64748b;font-weight:normal}
  tr.total td{background:#f1f5f9;font-weight:bold}
  .vac td{color:#9a3412}
  .firmas{display:grid;grid-template-columns:repeat(3,1fr);gap:28px;margin-top:34px;break-inside:avoid}
  .firma{border-top:1px solid #111;padding-top:5px;text-align:center;font-size:8.5pt}
  .firma small{display:block;color:#475569}
  .pie{margin-top:14px;padding-top:6px;border-top:1px solid #cbd5e1;font-size:7pt;color:#64748b;display:flex;justify-content:space-between}
  .print-btn{position:fixed;top:14px;right:14px;background:#1a3a5c;color:#fff;border:none;padding:10px 22px;border-radius:8px;font-size:12pt;cursor:pointer;font-weight:600;box-shadow:0 2px 8px rgba(0,0,0,.25)}
  @media print{body{background:#fff}.hoja{box-shadow:none;margin:0;padding:0;max-width:none}.print-btn{display:none}}
</style></head><body>
<button class="print-btn" onclick="window.print()">🖨️ Imprimir / Guardar PDF</button>
<div class="hoja">
  <div class="enc">
    <div><div class="inst">${E(inst.nombre||'Institución')}</div>
      <div class="dep">Dirección Departamental de Escuelas${ciudad?' · '+E(ciudad):''} — Consejo General de Educación de Entre Ríos</div></div>
    <div class="doc"><div class="t">Planta Orgánica Institucional</div><div class="s">Ciclo lectivo ${anio} · Emitida el ${hoy.toLocaleDateString('es-AR')}</div></div>
  </div>
  <div class="datos">
    ${dato('CUE',E(inst.cue))}${dato('Nivel',E(inst.nivel))}${dato('Turnos',E(turnos))}${dato('Localidad',E(ciudad))}
    ${dato('Domicilio',E(inst.direccion))}${dato('Teléfono',E(inst.telefono))}${dato('Correo',E(inst.email))}${dato('Director/a',E(director?director.nombre:(inst.director||'')))}
  </div>
  <div class="kpis">
    ${tarjeta(filas.length,'Agentes','#1a3a5c')}${tarjeta(dir.length,'Directivos','#6d28d9')}${tarjeta(adm.length,'Administrativos','#0f766e')}${tarjeta(doc.length,'Docentes','#1d4ed8')}
    ${tarjeta(prof.length,'Profesores','#2563eb')}${tarjeta(vac.length,'Plazas vacías','#c2410c')}${tarjeta(divisiones.length,'Divisiones','#b45309')}${tarjeta(`${totH.c}/${totH.h}`,'Hs cubiertas','#15803d')}
  </div>
  ${sec('Personal directivo',dir.length?tablaCargos(dir,false):'')}
  ${sec('Personal administrativo y preceptores',adm.length?tablaCargos(adm,false):'')}
  ${sec('Personal docente en cargos',doc.length?tablaCargos(doc,true):'')}
  ${sec('Profesores por división',tablaProf)}
  ${sec('Plazas vacías',vac.length?`<table><thead><tr><th style="width:8%">Plaza</th><th>Cargo / Espacio curricular</th><th style="width:9%">Nivel</th><th style="width:8%">Turno</th><th style="width:10%">División</th><th style="width:5%">Hs</th><th style="width:10%">Creación</th><th style="width:10%">Cierre</th></tr></thead><tbody>${vac.map(p=>`<tr class="vac"><td>${E(p.nroPlaza)}</td><td>${E(p.materia)}</td><td>${E(p.nivel||'')}</td><td>${E(p.turno||'')}</td><td>${E(p.curso&&p.curso!=='—'?p.curso:'')}</td><td class="num">${p.horasCatedra||''}</td><td>${F(p.fechaCreacion)}</td><td>${F(p.fechaCierre)}</td></tr>`).join('')}</tbody></table>`:'')}
  ${sec('Horas cátedra por año y división',horas.length?`<table><thead><tr><th>Año / División</th><th style="width:12%">Turno</th><th style="width:14%">Espacios curriculares</th><th style="width:12%">Horas cátedra</th><th style="width:12%">Cubiertas</th><th style="width:12%">Vacantes</th></tr></thead><tbody>${horas.map(g=>`<tr><td>${E(g.curso)}</td><td>${E(g.turno)}</td><td class="num">${g.espacios}</td><td class="num">${g.horas}</td><td class="num">${g.cubiertas}</td><td class="num">${g.horas-g.cubiertas}</td></tr>`).join('')}<tr class="total"><td colspan="2">Total</td><td class="num">${horas.reduce((t,g)=>t+g.espacios,0)}</td><td class="num">${totH.h}</td><td class="num">${totH.c}</td><td class="num">${totH.h-totH.c}</td></tr></tbody></table>`:'')}
  ${sec('Agentes con licencia vigente',enLic.length?`<table><thead><tr><th style="width:8%">Plaza</th><th>Cargo</th><th style="width:22%">Agente</th><th>Licencia</th><th style="width:10%">Desde</th><th style="width:10%">Hasta</th><th style="width:14%">N° expediente</th></tr></thead><tbody>${enLic.map(r=>`<tr><td>${E(r.nroPlaza)}</td><td>${E(r.cargo)}</td><td>${E(r.nombre)}</td><td>${E(r.lic.motivo||r.lic.tipo)}</td><td>${F(r.lic.desde)}</td><td>${F(r.lic.hasta||r.lic.desde)}</td><td>${E(r.lic.nroExp||'')}</td></tr>`).join('')}</tbody></table>`:'')}
  <div class="firmas">
    <div class="firma">${E(secretario?secretario.nombre:'')}<small>Secretario/a</small></div>
    <div class="firma">&nbsp;<small>Sello del establecimiento</small></div>
    <div class="firma">${E(director?director.nombre:'')}<small>Director/a</small></div>
  </div>
  <div class="pie"><span>${E(inst.nombre||'')}${inst.cue?' · CUE '+E(inst.cue):''} · ${alumnos} alumnos activos · ${divisiones.length} divisiones</span><span>SGE · Powered by Cesar Danderfert</span></div>
</div></body></html>`;
  const w=window.open('','_blank');
  if(!w){ alert('El navegador bloqueó la ventana. Permití las ventanas emergentes para este sitio.'); return; }
  w.document.open(); w.document.write(html); w.document.close();
}

function enterInstitucion(id){
  if(!INST_DATA[id]) INST_DATA[id] = createEmptyInstData();
  currentInstitucionId = id;
  DB = INST_DATA[id];
  renderTopbar();
  renderAdmin('dashboard');
}

function exitInstitucion(){
  currentInstitucionId = null;
  // keep DB pointing to inst 1 as default; no institution data is "global"
  DB = INST_DATA[1];
  renderTopbar();
  renderAdmin('instituciones');
}

function instActual(){
  return INSTITUCIONES.find(i=>i.id===currentInstitucionId)||null;
}

function renderAdmin(sec){
  currentSection=sec;
  const inst = instActual();

  const isInstUser = currentUser?.rol === 'institucion';

  // ── Items que dependen de si hay institución activa ──
  const itemsGlobal = isInstUser ? [] : [
    {id:'instituciones', icon:'🏫', label:'Instituciones',   grupo:'general'},
    {id:'usuarios',      icon:'👥', label:'Usuarios',         grupo:'general'},
    ...(currentUser&&currentUser.rol==='admin'?[{id:'credenciales-todas', icon:'🪪', label:'Credenciales', grupo:'general'}]:[]),
    {id:'mi-legajo',     icon:'📋', label:'Mi Legajo',        grupo:'personal'},
    {id:'configuracion', icon:'⚙️', label:'Configuración',    grupo:'general'},
  ];
  const itemsInst=[
    {id:'dashboard',    icon:'🏠', label:'Dashboard',      grupo:'gestion'},
    {id:'cargar-tramite',icon:'🧾', label:'CARGAR TRAMITE', grupo:'gestion'},
    {id:'consulta-tramites',icon:'🔎', label:'CONSULTA DE TRAMITES', grupo:'gestion'},
    {id:'pof',          icon:'📊', label:'POF / PON',       grupo:'gestion'},
    {id:'plazas',       icon:'🏛️', label:'Plazas',          grupo:'docentes'},
    {id:'solicitudes-plaza', icon:'📝', label:'Solicitudes de Plaza', grupo:'docentes'},
    {id:'docentes',     icon:'👩‍🏫', label:'Docentes',        grupo:'docentes'},
    {id:'licencias',    icon:'📋', label:'Licencias',       grupo:'docentes'},
    {id:'designaciones',icon:'📌', label:'Designaciones',   grupo:'docentes'},
    {id:'reintegros',   icon:'🔄', label:'Reintegros',      grupo:'docentes'},
    {id:'preceptores',  icon:'🗂️', label:'Preceptores',     grupo:'docentes'},
    ...(isInstUser?[]:[{id:'credenciales', icon:'🪪', label:'Credenciales'+(crdCantPendientes()?' <span style="background:#dc2626;color:#fff;border-radius:10px;padding:0 6px;font-size:11px">'+crdCantPendientes()+'</span>':''), grupo:'docentes'}]),
    {id:'cert-medicas', icon:'🩺', label:'Certificaciones Médicas', grupo:'docentes'},
    ...(puedeLiquidar()?[{id:'liquidaciones',icon:'💰', label:'Liquidaciones',   grupo:'docentes'}]:[]),
    {id:'alumnos',      icon:'🎓', label:'Alumnos',         grupo:'alumnos'},
    {id:'lua',          icon:'🧑‍🎓',label:'Operaciones con Alumnos', grupo:'alumnos'},
    {id:'cursos',       icon:'📚', label:'Cursos',          grupo:'alumnos'},
    {id:'asistencias',  icon:'✅', label:'Asistencias',     grupo:'alumnos'},
    {id:'notas',        icon:'📝', label:'Notas',           grupo:'alumnos'},
  ];

  // El administrador, al gestionar una institución, no ve su propio legajo.
  const items = inst ? [...itemsGlobal.filter(i=>i.id!=='mi-legajo'), ...itemsInst] : itemsGlobal;

  // ── Cabecera del sidebar ──
  const topInst = inst ? `
    <div class="sidebar-label">${isInstUser?'SGE · Mi Institución':'SGE · Institución Activa'}</div>
    <div class="sidebar-title" style="font-size:12px;line-height:1.3">${inst.nombre}</div>
    <div class="sidebar-sub">CUE: ${inst.cue}</div>
    ${isInstUser
      ? `<button onclick="doLogout()" style="margin-top:10px;width:100%;background:rgba(255,255,255,0.12);border:1px solid rgba(255,255,255,0.25);color:#fff;border-radius:7px;padding:6px;cursor:pointer;font-size:11px;font-family:inherit;font-weight:600">
          ⏻ Cerrar sesión
         </button>`
      : `<button onclick="exitInstitucion()" style="margin-top:10px;width:100%;background:rgba(255,255,255,0.12);border:1px solid rgba(255,255,255,0.25);color:#fff;border-radius:7px;padding:6px;cursor:pointer;font-size:11px;font-family:inherit;font-weight:600">
          ← Salir de institución
         </button>`
    }` : `
    <div class="sidebar-label">SGE</div>
    <div class="sidebar-title">Sistema de Gestión</div>
    <div class="sidebar-sub">Vista Global — Admin</div>`;

  const sidebar=buildSidebar('#1a3a5c', topInst, items, sec);

  let content='';
  if(sec==='instituciones')  content=renderInstituciones();
  else if(sec==='usuarios')       content=renderUsuarios();
  else if(sec==='mi-legajo')      { content=''; setTimeout(()=>abrirMiLegajoPendiente('personal'),0); }
  else if(sec==='configuracion')  content=renderConfiguracion();
  else if(sec==='pof')            content=renderPOF();
  else if(sec==='dashboard')      content=renderDashboard();
  else if(sec==='cargar-tramite') content=renderCargarTramite();
  else if(sec==='consulta-tramites') content=renderConsultaTramites();
  else if(sec==='plazas')         content=renderPlazas();
  else if(sec==='solicitudes-plaza') content=renderSolicitudesPlaza();
  else if(sec==='docentes')       content=renderDocentes();
  else if(sec==='licencias')      content=renderLicencias();
  else if(sec==='designaciones')  content=renderDesignaciones();
  else if(sec==='reintegros')     content=renderReintegros();
  else if(sec==='preceptores')    content=renderPreceptoresAdmin();
  else if(sec==='cert-medicas')   content=renderCertificacionesMedicas();
  else if(sec==='credenciales')   content=isInstUser?renderDashboard():renderCredencialesAdmin();
  else if(sec==='credenciales-todas') content=renderCredencialesGlobal();
  else if(sec==='liquidaciones')  content=puedeLiquidar()?renderLiquidaciones():`${sectionHeader('Liquidaciones')}<div class="alert-info">Las liquidaciones las gestiona el Administrador.</div>`;
  else if(sec==='alumnos')        content=renderAlumnos();
  else if(sec==='lua')            content=renderLUA();
  else if(sec==='cursos')         content=renderCursos();
  else if(sec==='asistencias')    content=renderAsistencias();
  else if(sec==='notas')          content=renderNotas();
  buildLayout(sidebar,content);
}

// ═══════════════════════════════════════════════════════════════
// DIRECTOR/A — acceso total de supervisión institucional
// ═══════════════════════════════════════════════════════════════
function renderDirector(sec){
  currentSection=sec;
  asegurarRegistroDirectivo();
  const items=[
    {id:'dashboard',    icon:'🏠',label:'Panel General',   grupo:'general'},
    {id:'cargar-tramite',icon:'🧾',label:'CARGAR TRAMITE', grupo:'general'},
    {id:'consulta-tramites',icon:'🔎',label:'CONSULTA DE TRAMITES', grupo:'general'},
    {id:'pof',          icon:'📊',label:'POF / PON',       grupo:'general'},
    {id:'mi-legajo',    icon:'📋',label:'Mi Legajo',       grupo:'personal'},
    {id:'mi-credencial',icon:'🪪',label:'Mi credencial',grupo:'personal'},
    {id:'mis-desig',    icon:'📌',label:'Mis Designaciones',grupo:'personal'},
    {id:'mis-licencias',icon:'📋',label:'Mis Licencias',   grupo:'personal'},
    {id:'plazas',       icon:'🏛️',label:'Plazas',          grupo:'docentes'},
    {id:'solicitudes-plaza', icon:'📝',label:'Solicitudes de Plaza', grupo:'docentes'},
    {id:'docentes',     icon:'👩‍🏫',label:'Docentes',        grupo:'docentes'},
    {id:'licencias',    icon:'📋',label:'Licencias',       grupo:'docentes'},
    {id:'designaciones',icon:'📌',label:'Designaciones',   grupo:'docentes'},
    {id:'reintegros',   icon:'🔄',label:'Reintegros',      grupo:'docentes'},
    {id:'preceptores',  icon:'🗂️',label:'Preceptores',     grupo:'docentes'},
    {id:'cert-medicas', icon:'🩺',label:'Certificaciones Médicas', grupo:'docentes'},
    {id:'alumnos',      icon:'🎓',label:'Alumnos',         grupo:'alumnos'},
    {id:'lua',          icon:'🧑‍🎓',label:'Operaciones con Alumnos', grupo:'alumnos'},
    {id:'cursos',       icon:'📚',label:'Cursos',          grupo:'alumnos'},
    {id:'asistencias',  icon:'✅',label:'Asistencias',     grupo:'alumnos'},
    {id:'notas',        icon:'📝',label:'Notas',           grupo:'alumnos'},
  ];
  const top=`<div class="sidebar-label">Portal Dirección</div>
    <div class="sidebar-title">${currentUser.nombre}</div>
    <div class="sidebar-sub">Ciclo Lectivo ${new Date().getFullYear()}</div>
    ${instChip(getInstUser())}`;
  const sidebar=buildSidebar('#4c1d95',top,items,sec);
  let content='';
  if(sec==='dashboard')     content=renderDashboard();
  else if(sec==='cargar-tramite') content=renderCargarTramite();
  else if(sec==='consulta-tramites') content=renderConsultaTramites();
  else if(sec==='pof')           content=renderPOF();
  else if(sec==='mi-legajo')     { content=''; setTimeout(()=>abrirLegajoPropio(currentUser.docenteId,'personal'),0); }
  else if(sec==='mi-credencial') content=renderMiCredencial();
  else if(sec==='mis-desig')     content=renderMisDesig();
  else if(sec==='mis-licencias') content=renderMisLicencias();
  else if(sec==='plazas')        content=renderPlazas();
  else if(sec==='solicitudes-plaza') content=renderSolicitudesPlaza();
  else if(sec==='docentes')      content=renderDocentes();
  else if(sec==='licencias')     content=renderLicencias();
  else if(sec==='designaciones') content=renderDesignaciones();
  else if(sec==='reintegros')    content=renderReintegros();
  else if(sec==='preceptores')   content=renderPreceptoresAdmin();
  else if(sec==='cert-medicas')  content=renderCertificacionesMedicas();
  else if(sec==='alumnos')       content=renderAlumnos();
  else if(sec==='lua')           content=renderLUA();
  else if(sec==='cursos')        content=renderCursos();
  else if(sec==='asistencias')   content=renderAsistencias();
  else if(sec==='notas')         content=renderNotas();
  buildLayout(sidebar,content);
}

// ═══════════════════════════════════════════════════════════════
// SECRETARIO/A — gestión administrativa y de documentación
// ═══════════════════════════════════════════════════════════════
function renderSecretario(sec){
  currentSection=sec;
  asegurarRegistroDirectivo();
  const items=[
    {id:'dashboard',    icon:'🏠',label:'Panel General',   grupo:'general'},
    {id:'cargar-tramite',icon:'🧾',label:'CARGAR TRAMITE', grupo:'general'},
    {id:'consulta-tramites',icon:'🔎',label:'CONSULTA DE TRAMITES', grupo:'general'},
    {id:'mi-legajo',    icon:'📋',label:'Mi Legajo',       grupo:'personal'},
    {id:'mi-credencial',icon:'🪪',label:'Mi credencial',grupo:'personal'},
    {id:'mis-desig',    icon:'📌',label:'Mis Designaciones',grupo:'personal'},
    {id:'mis-licencias',icon:'📋',label:'Mis Licencias',   grupo:'personal'},
    {id:'plazas',       icon:'🏛️',label:'Plazas',          grupo:'docentes'},
    {id:'solicitudes-plaza', icon:'📝',label:'Solicitudes de Plaza', grupo:'docentes'},
    {id:'docentes',     icon:'👩‍🏫',label:'Docentes',        grupo:'docentes'},
    {id:'licencias',    icon:'📋',label:'Licencias',       grupo:'docentes'},
    {id:'designaciones',icon:'📌',label:'Designaciones',   grupo:'docentes'},
    {id:'reintegros',   icon:'🔄',label:'Reintegros',      grupo:'docentes'},
    {id:'preceptores',  icon:'🗂️',label:'Preceptores',     grupo:'docentes'},
    {id:'cert-medicas', icon:'🩺',label:'Certificaciones Médicas', grupo:'docentes'},
    {id:'alumnos',      icon:'🎓',label:'Alumnos',         grupo:'alumnos'},
    {id:'lua',          icon:'🧑‍🎓',label:'Operaciones con Alumnos', grupo:'alumnos'},
    {id:'cursos',       icon:'📚',label:'Cursos',          grupo:'alumnos'},
    {id:'asistencias',  icon:'✅',label:'Asistencias',     grupo:'alumnos'},
    {id:'notas',        icon:'📝',label:'Notas',           grupo:'alumnos'},
  ];
  const top=`<div class="sidebar-label">Portal Secretaría</div>
    <div class="sidebar-title">${currentUser.nombre}</div>
    <div class="sidebar-sub">Ciclo Lectivo ${new Date().getFullYear()}</div>
    ${instChip(getInstUser())}`;
  const sidebar=buildSidebar('#b45309',top,items,sec);
  let content='';
  if(sec==='dashboard')     content=renderDashboard();
  else if(sec==='cargar-tramite') content=renderCargarTramite();
  else if(sec==='consulta-tramites') content=renderConsultaTramites();
  else if(sec==='mi-legajo')     { content=''; setTimeout(()=>abrirLegajoPropio(currentUser.docenteId,'personal'),0); }
  else if(sec==='mi-credencial') content=renderMiCredencial();
  else if(sec==='mis-desig')     content=renderMisDesig();
  else if(sec==='mis-licencias') content=renderMisLicencias();
  else if(sec==='plazas')        content=renderPlazas();
  else if(sec==='solicitudes-plaza') content=renderSolicitudesPlaza();
  else if(sec==='docentes')      content=renderDocentes();
  else if(sec==='licencias')     content=renderLicencias();
  else if(sec==='designaciones') content=renderDesignaciones();
  else if(sec==='reintegros')    content=renderReintegros();
  else if(sec==='preceptores')   content=renderPreceptoresAdmin();
  else if(sec==='cert-medicas')  content=renderCertificacionesMedicas();
  else if(sec==='alumnos')       content=renderAlumnos();
  else if(sec==='lua')           content=renderLUA();
  else if(sec==='cursos')        content=renderCursos();
  else if(sec==='asistencias')   content=renderAsistencias();
  else if(sec==='notas')         content=renderNotas();
  buildLayout(sidebar,content);
}



// ══════════════════════════════════════════════════════════════
// GESTIÓN DE INSTITUCIONES
// ══════════════════════════════════════════════════════════════

const TIPOS_INST = ['Secundaria','Primaria','Inicial','Especial','Técnica','Adultos','Superior'];
const TURNOS_INST = ['Mañana','Tarde','Noche','Vespertino','Rotativo'];
const NIVELES_INST = ['Secundario','Primario','Inicial','Superior'];


// ══════════════════════════════════════════════════════════════
// CONFIGURACIÓN Y REINICIO DEL SISTEMA
// ══════════════════════════════════════════════════════════════

function renderConfiguracion(){
  const nInst     = INSTITUCIONES.length;
  const nUsers    = USUARIOS.length;
  const nDoc      = INST_DATA[1]?.docentes?.length||0;
  const nAlum     = INST_DATA[1]?.alumnos?.length||0;
  const nLic      = INST_DATA[1]?.licencias?.length||0;
  const nDesig    = INST_DATA[1]?.designaciones?.length||0;
  const buildDate = new Date().toLocaleDateString('es-AR');

  return `${sectionHeader('⚙️ Configuración del Sistema')}

    <!-- ── INFO GENERAL ── -->
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:14px;margin-bottom:28px">
      ${cardHTML('Instituciones',nInst,'🏫','#1a3a5c')}
      ${cardHTML('Usuarios',nUsers,'👥','#1a5c3a')}
      ${cardHTML('Docentes (inst. 1)',nDoc,'👩‍🏫','#3a1a5c')}
      ${cardHTML('Alumnos (inst. 1)',nAlum,'🎓','#5c3a1a')}
      ${cardHTML('Licencias',nLic,'📋','#854d0e')}
      ${cardHTML('Designaciones',nDesig,'📌','#0f766e')}
    </div>

    <!-- ── INFORMACIÓN DEL SISTEMA ── -->
    <div style="background:#fff;border-radius:12px;padding:20px 24px;box-shadow:0 1px 6px rgba(0,0,0,0.06);margin-bottom:24px">
      <h3 style="font-size:15px;font-weight:800;color:#1a3a5c;margin:0 0 14px">ℹ️ Información del sistema</h3>
      ${[
        ['Sistema',      'SGE — Sistema de Gestión Escolar'],
        ['Versión',      '2025.1 (vanilla HTML/JS, sin dependencias)'],
        ['Modo',         'Single-file — persistencia local en este navegador'],
        ['Fecha sesión', buildDate],
        ['Usuario actual', currentUser.nombre + ' (' + (ROL_LABEL[currentUser.rol]||currentUser.rol) + ')'],
        ['Instituciones activas', INSTITUCIONES.filter(i=>i.estado==='activa').length + ' / ' + INSTITUCIONES.length],
      ].map(([k,v])=>`
        <div style="display:flex;padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:13px;gap:16px">
          <span style="color:#94a3b8;font-weight:600;min-width:160px">${k}</span>
          <span style="color:#334155">${v}</span>
        </div>`).join('')}
      <div style="margin-top:12px;font-size:11px;color:#94a3b8;line-height:1.6">
        💾 Los datos se guardan automáticamente en el almacenamiento local de <strong>este navegador y este equipo</strong>
        (no hay servidor ni base de datos compartida). Si abrís el sistema desde otra computadora o navegador, no vas a ver
        estos mismos datos. Borrar el historial/caché del navegador también borra la información guardada.
      </div>
    </div>

    <!-- ── PERSISTENCIA DE DATOS ── -->
    <div style="background:#fff;border-radius:12px;padding:20px 24px;box-shadow:0 1px 6px rgba(0,0,0,0.06);margin-bottom:24px;border-left:4px solid #0f766e">
      <h3 style="font-size:15px;font-weight:800;color:#0f766e;margin:0 0 6px">💾 Persistencia de datos (local)</h3>
      <div style="font-size:12px;color:#64748b;margin-bottom:14px;line-height:1.6">
        El sistema guarda automáticamente cada 5 segundos y al cerrar la pestaña. También podés forzar un guardado
        o volver a cargar los datos de fábrica manualmente.
      </div>
      <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;margin-bottom:14px">
        <div style="font-size:13px;color:#334155">
          <strong>Estado:</strong> ${hayEstadoGuardado()?'<span style="color:#166534">✅ Hay datos guardados en este navegador</span>':'<span style="color:#854d0e">⚠️ Todavía no se guardó nada en este navegador</span>'}
        </div>
        ${fechaUltimoGuardado()?`<div style="font-size:12px;color:#94a3b8">Último guardado: ${new Date(fechaUltimoGuardado()).toLocaleString('es-AR')}</div>`:''}
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn btn-success btn-sm" onclick="guardarEstadoInmediato();navigate('configuracion');showToast('✅ Datos guardados en este navegador','#166534')">💾 Guardar ahora</button>
        <button class="btn btn-danger btn-sm" onclick="if(confirm('¿Borrar los datos guardados en este navegador? La próxima vez que se recargue la página se usarán los datos de demostración originales. Esto NO afecta lo que ves ahora mismo en pantalla.')){borrarEstadoGuardado();showToast('🗑️ Datos guardados eliminados de este navegador','#991b1b');navigate('configuracion');}">🗑️ Borrar datos guardados</button>
      </div>
    </div>

    <!-- ── GOOGLE SHEETS ── -->
    <div style="background:#fff;border-radius:12px;padding:20px 24px;box-shadow:0 1px 6px rgba(0,0,0,0.06);margin-bottom:24px;border-left:4px solid #1a73e8">
      <h3 style="font-size:15px;font-weight:800;color:#1a73e8;margin:0 0 6px">☁️ Sincronización con Google Sheets (siempre activada)</h3>
      <div style="font-size:12px;color:#64748b;margin-bottom:14px;line-height:1.6">
        Todo el sistema se guarda en la <a href="https://docs.google.com/spreadsheets/d/${sheetsCfg.spreadsheetId}/edit" target="_blank" rel="noopener">planilla de Google Sheets</a>
        y se comparte entre todos los dispositivos (computadoras, celulares, tablets). No hace falta iniciar sesión con Google:
        cada dispositivo queda conectado con el usuario y contraseña del SGE. Los cambios se suben solos a los pocos segundos
        y las novedades de otros dispositivos aparecen solas cada ~10 segundos.
      </div>
      <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;margin-bottom:14px;font-size:13px;color:#334155">
        <div><strong>Estado:</strong> ${!sheetsConfigurado()
          ? '<span style="color:#b91c1c">⚠️ Falta configurar el servidor de sincronización (ver abajo)</span>'
          : !sheetsToken
            ? '<span style="color:#854d0e">⚠️ Este dispositivo no tiene llave: cerrá sesión y volvé a ingresar</span>'
            : _sheetsOnline===false
              ? '<span style="color:#854d0e">📴 Sin conexión — se sube solo al volver</span>'
              : '<span style="color:#166534">✅ Sincronizando</span>'}</div>
        ${sheetsVersionConocida!=null?`<div style="font-size:12px;color:#94a3b8">Versión de la planilla: ${sheetsVersionConocida}</div>`:''}
        ${sheetsUltimoSync?`<div style="font-size:12px;color:#94a3b8">Último envío desde este dispositivo: ${new Date(sheetsUltimoSync).toLocaleString('es-AR')}</div>`:''}
        ${sheetsUltimoError?`<div style="font-size:12px;color:#b91c1c">⚠️ ${sheetsUltimoError}</div>`:''}
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px">
        <button class="btn btn-success btn-sm" onclick="sincronizarSheets().then(ok=>{navigate('configuracion');showToast(ok?'✅ Sincronizado':'⚠️ No se pudo sincronizar',ok?'#166534':'#b91c1c')})">🔄 Sincronizar ahora</button>
        <button class="btn btn-warning btn-sm" onclick="if(confirm('Esto reemplaza lo que hay en ESTE dispositivo por lo que está guardado en la planilla. ¿Continuar?')){cargarEstadoDesdeSheets().then(()=>navigate('configuracion'))}">⬇️ Volver a bajar todo desde Sheets</button>
        ${currentUser&&currentUser.rol==='admin'?`<button class="btn btn-danger btn-sm" onclick="if(confirm('Esto reemplaza TODA la planilla por lo que hay en este dispositivo (se pierden cambios de otros dispositivos que no estén acá). ¿Continuar?')){forzarSubidaSheets().then(ok=>{navigate('configuracion');showToast(ok?'✅ Planilla reemplazada':'⚠️ No se pudo subir',ok?'#166534':'#b91c1c')})}">⬆️ Reemplazar la planilla con este dispositivo</button>`:''}
      </div>
      ${currentUser&&currentUser.rol==='admin'?`
      <details ${sheetsConfigurado()?'':'open'} style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;font-size:12px;color:#475569;line-height:1.7">
        <summary style="cursor:pointer;font-weight:700;color:#1a73e8">⚙️ Servidor de sincronización (Apps Script) — sólo administrador</summary>
        <div style="margin-top:8px">
          <strong>Instalación (una sola vez):</strong><br>
          1) Abrí la planilla → <em>Extensiones → Apps Script</em>.<br>
          2) Borrá lo que haya y pegá el contenido de <code>apps-script/Code.gs</code> del repositorio. Guardá.<br>
          3) Elegí la función <code>probarAcceso</code> y tocá <em>Ejecutar</em> (aceptá los permisos con tu cuenta).<br>
          4) <em>Implementar → Nueva implementación → Aplicación web</em>. Ejecutar como: <strong>Yo</strong>. Quién tiene acceso: <strong>Cualquier usuario</strong>. Copiá la URL que termina en <code>/exec</code>.<br>
          5) Pegala acá abajo (para este dispositivo) y, para que funcione en TODOS los dispositivos sin configurar nada, dejala escrita en
          <code>SHEETS_WEBAPP_URL_PREDETERMINADA</code> dentro del index.html.
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:10px">
          <div class="form-group" style="margin:0;flex:1;min-width:240px">
            <label class="form-label">URL de la aplicación web</label>
            <input id="sheets-webapp-url" type="text" class="form-input" placeholder="https://script.google.com/macros/s/…/exec" value="${sheetsCfg.webAppUrl||SHEETS_WEBAPP_URL_PREDETERMINADA||''}">
          </div>
          <button class="btn btn-primary btn-sm" onclick="conectarGoogleSheets()">💾 Guardar URL</button>
        </div>
      </details>`:''}
    </div>

    <!-- ── RESPALDO LOCAL ── -->
    <div style="background:#fff;border-radius:12px;padding:20px 24px;box-shadow:0 1px 6px rgba(0,0,0,0.06);margin-bottom:24px;border-left:4px solid #0f766e">
      <h3 style="font-size:15px;font-weight:800;color:#0f766e;margin:0 0 6px">📥 Respaldo local (JSON)</h3>
      <div style="font-size:12px;color:#64748b;margin-bottom:14px;line-height:1.6">
        Descarga un archivo con una copia completa de todo el sistema tal como está ahora mismo (independiente de Google Sheets).
        Sirve como resguardo extra antes de hacer cambios grandes, o para guardar en tu computadora.
        ${sheetsConfigurado()?'Recordá también que Google Sheets guarda un historial de versiones propio: <strong>Archivo → Historial de versiones</strong> en la planilla te deja volver a un estado anterior.':''}
      </div>
      <button class="btn btn-primary btn-sm" onclick="descargarBackupJSON()">📥 Descargar backup ahora</button>
    </div>

    <!-- ── ZONA DE PELIGRO ── -->
    <div style="border:2px solid #dc2626;border-radius:14px;overflow:hidden">
      <div style="background:#fef2f2;padding:16px 22px;border-bottom:2px solid #dc2626;display:flex;align-items:center;gap:12px">
        <span style="font-size:24px">⚠️</span>
        <div>
          <div style="font-weight:800;color:#991b1b;font-size:16px">Zona de peligro</div>
          <div style="font-size:12px;color:#b91c1c;margin-top:2px">Las siguientes acciones no se pueden deshacer. Procedé con precaución.</div>
        </div>
      </div>
      <div style="background:#fff;padding:20px 22px;display:flex;flex-direction:column;gap:14px">

        <!-- Opción 1: Restablecer demo -->
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;padding:16px;background:#fafbfc;border-radius:10px;border:1px solid #e2e8f0;flex-wrap:wrap">
          <div style="flex:1;min-width:200px">
            <div style="font-weight:800;color:#334155;font-size:14px;margin-bottom:4px">🔄 Restaurar datos de demostración</div>
            <div style="font-size:12px;color:#64748b;line-height:1.5">
              Restaura todos los datos a los valores originales de carga (docentes, alumnos, notas, licencias, designaciones, usuarios e instituciones demo).
              Los datos que hayas agregado en esta sesión se perderán.
            </div>
          </div>
          <button class="btn btn-warning" onclick="confirmarReset('demo')" style="white-space:nowrap;flex-shrink:0">
            🔄 Restaurar Demo
          </button>
        </div>

        <!-- Opción 2: Vaciar institución activa -->
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;padding:16px;background:#fafbfc;border-radius:10px;border:1px solid #e2e8f0;flex-wrap:wrap">
          <div style="flex:1;min-width:200px">
            <div style="font-weight:800;color:#334155;font-size:14px;margin-bottom:4px">🗑️ Vaciar institución activa</div>
            <div style="font-size:12px;color:#64748b;line-height:1.5">
              Elimina todos los datos de la institución actualmente seleccionada (docentes, alumnos, licencias, designaciones, plazas, etc.).
              La institución seguirá existiendo pero sin datos.
            </div>
          </div>
          <button class="btn btn-danger" onclick="confirmarReset('institucion')" style="white-space:nowrap;flex-shrink:0">
            🗑️ Vaciar institución
          </button>
        </div>

        <!-- Opción 3: Reinicio total -->
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;padding:16px;background:#fef2f2;border-radius:10px;border:1px solid #fca5a5;flex-wrap:wrap">
          <div style="flex:1;min-width:200px">
            <div style="font-weight:800;color:#991b1b;font-size:14px;margin-bottom:4px">💣 Reinicio total del sistema</div>
            <div style="font-size:12px;color:#b91c1c;line-height:1.5">
              Elimina <strong>absolutamente todo</strong>: instituciones, usuarios (excepto admin), datos de todas las instituciones.
              El sistema queda como si fuera la primera vez que se abre.
            </div>
          </div>
          <button class="btn btn-danger" onclick="confirmarReset('total')"
            style="white-space:nowrap;flex-shrink:0;background:#7f1d1d;border:2px solid #991b1b">
            💣 Reinicio Total
          </button>
        </div>

      </div>
    </div>`;
}

function confirmarReset(tipo){
  const TIPOS = {
    demo:        {titulo:'Restaurar datos de demostración',    color:'#854d0e', icon:'🔄', frase:'RESTAURAR DEMO'},
    institucion: {titulo:'Vaciar institución activa',          color:'#991b1b', icon:'🗑️', frase:'VACIAR INSTITUCION'},
    total:       {titulo:'Reinicio total del sistema',         color:'#7f1d1d', icon:'💣', frase:'REINICIO TOTAL'},
  };
  const t = TIPOS[tipo];
  if(!t) return;

  const inst = instActual();
  const instNombre = inst?.nombre || 'ninguna institución seleccionada';

  const descMap = {
    demo: `Se restaurarán los datos de demostración originales en la institución 1, 
            incluyendo docentes, alumnos, notas, licencias, designaciones, plazas y todos los usuarios de prueba.
            <br><br>Los datos agregados en esta sesión se perderán.`,
    institucion: `Se eliminarán TODOS los datos de <strong>${instNombre}</strong>:
            docentes, alumnos, cursos, notas, asistencias, licencias, designaciones, plazas y preceptores.
            <br><br>La institución seguirá activa pero completamente vacía.`,
    total: `Se eliminarán <strong>TODOS los datos del sistema</strong>:
            todas las instituciones (excepto sus registros base), todos los usuarios (excepto admin),
            y todos los datos de todas las instituciones.
            <br><br>Sólo quedará el usuario <strong>admin</strong> y el sistema completamente vacío.`,
  };

  const mc = document.querySelector('.main-content');
  if(!mc) return;
  mc.scrollTop = 0;
  mc.innerHTML = `
    <div style="max-width:600px;margin:0 auto">
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:20px">
        <button class="btn btn-ghost btn-sm" onclick="navigate('configuracion')">← Cancelar</button>
        <h2 style="font-size:18px;color:#991b1b;font-weight:800;margin:0">${t.icon} ${t.titulo}</h2>
      </div>

      <div style="background:#fef2f2;border:2px solid #fca5a5;border-radius:14px;padding:22px 24px;margin-bottom:20px">
        <div style="font-size:14px;color:#991b1b;margin-bottom:14px;line-height:1.6">${descMap[tipo]}</div>
        <div style="background:#fee2e2;border-radius:8px;padding:12px;font-size:12px;color:#7f1d1d;font-weight:600">
          ⚠️ Esta acción es <strong>irreversible</strong>. No hay forma de deshacer este cambio.
        </div>
      </div>

      <div style="background:#fff;border-radius:12px;padding:22px 24px;box-shadow:0 2px 8px rgba(0,0,0,0.07)">
        <div style="font-size:13px;font-weight:700;color:#334155;margin-bottom:8px">
          Para confirmar, escribí exactamente: <code style="background:#f1f5f9;padding:2px 8px;border-radius:4px;color:#991b1b;font-size:13px">${t.frase}</code>
        </div>
        <input id="reset-confirm-input" type="text" class="form-input" placeholder="Escribí la frase de confirmación..."
          style="border-color:#fca5a5;margin-bottom:14px"
          oninput="document.getElementById('btn-reset-exec').disabled=this.value!=='${t.frase}'">
        <div style="display:flex;gap:10px">
          <button class="btn btn-ghost" onclick="navigate('configuracion')" style="flex:1">Cancelar</button>
          <button id="btn-reset-exec" class="btn btn-danger" disabled onclick="ejecutarReset('${tipo}')"
            style="flex:2;background:#7f1d1d">
            ${t.icon} Confirmar ${t.titulo}
          </button>
        </div>
      </div>
    </div>`;
}

function ejecutarReset(tipo){
  if(tipo==='demo'){
    // Restaurar INST_DATA[1] desde snapshot
    INST_DATA[1] = JSON.parse(JSON.stringify(RESET_SNAPSHOT.INST_DATA_1));
    // Restaurar USUARIOS
    USUARIOS.length = 0;
    RESET_SNAPSHOT.USUARIOS.forEach(u=>USUARIOS.push(JSON.parse(JSON.stringify(u))));
    // Restaurar INSTITUCIONES
    INSTITUCIONES.length = 0;
    RESET_SNAPSHOT.INSTITUCIONES.forEach(i=>INSTITUCIONES.push(JSON.parse(JSON.stringify(i))));
    // Volver a la institución 1
    currentInstitucionId = 1;
    DB = INST_DATA[1];
    showToast('✅ Datos de demostración restaurados exitosamente','#166534');
    renderAdmin('dashboard');
  }
  else if(tipo==='institucion'){
    const id = currentInstitucionId||1;
    INST_DATA[id] = createEmptyInstData();
    DB = INST_DATA[id];
    showToast('🗑️ Institución vaciada correctamente','#854d0e');
    renderAdmin('dashboard');
  }
  else if(tipo==='total'){
    // Vaciar todas las instituciones
    INSTITUCIONES.forEach(i=>{ INST_DATA[i.id] = createEmptyInstData(); });
    // Dejar solo el admin en USUARIOS
    USUARIOS.length = 0;
    const adminOrig = RESET_SNAPSHOT.USUARIOS.find(u=>u.rol==='admin');
    if(adminOrig) USUARIOS.push(JSON.parse(JSON.stringify(adminOrig)));
    // Restaurar solo la institución 1 como base pero vacía
    INSTITUCIONES.length = 0;
    const inst1 = JSON.parse(JSON.stringify(RESET_SNAPSHOT.INSTITUCIONES[0]));
    INSTITUCIONES.push(inst1);
    INST_DATA[inst1.id] = createEmptyInstData();
    currentInstitucionId = null;
    DB = INST_DATA[inst1.id];
    showToast('💣 Sistema reiniciado. Solo queda el usuario admin.','#7f1d1d');
    doLogout();
  }
  guardarEstadoInmediato();
}

function renderInstituciones(){
  const col = {
    activa: {bg:'#f0fdf4', border:'#86efac', badge:'badge-green'},
    inactiva:{bg:'#fef2f2', border:'#fca5a5', badge:'badge-red'},
    suspendida:{bg:'#fef9c3', border:'#fde047', badge:'badge-yellow'},
  };

  const cards = INSTITUCIONES.map(inst=>{
    const c = col[inst.estado]||col.activa;
    const d = INST_DATA[inst.id] || createEmptyInstData();
    const nDoc  = d.docentes?.length||0;
    const nAlum = d.alumnos?.length||0;
    const nPlaz = d.plazas?.length||0;
    const esActual = currentInstitucionId===inst.id;
    return `
    <div style="background:#fff;border-radius:14px;box-shadow:0 2px 10px rgba(0,0,0,0.07);overflow:hidden;
      border:2px solid ${esActual?'#1a3a5c':'#e2e8f0'};transition:border 0.2s">
      <!-- Header color bar -->
      <div style="background:${esActual?'#1a3a5c':'#f8fafc'};padding:14px 18px 12px;border-bottom:1px solid #e2e8f0">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
          <div>
            <div style="font-size:15px;font-weight:800;color:${esActual?'#fff':'#1a3a5c'};line-height:1.3">${inst.nombre}</div>
            <div style="font-size:11px;color:${esActual?'rgba(255,255,255,0.7)':'#94a3b8'};margin-top:3px">CUE: ${inst.cue} · ${inst.tipo}</div>
          </div>
          <span class="badge ${c.badge}" style="flex-shrink:0">${inst.estado.charAt(0).toUpperCase()+inst.estado.slice(1)}</span>
        </div>
      </div>
      <!-- Body -->
      <div style="padding:14px 18px 16px">
        <div style="font-size:12px;color:#64748b;margin-bottom:10px;display:flex;flex-direction:column;gap:3px">
          <div>📍 ${inst.direccion||'—'}</div>
          <div>📞 ${inst.telefono||'—'} · ✉️ ${inst.email||'—'}</div>
          <div>👤 Director/a: <strong>${inst.director||'Sin asignar'}</strong></div>
          ${inst.turnos?.length?`<div>⏰ Turnos: ${inst.turnos.join(' · ')}</div>`:''}
          ${inst.usuario
            ? `<div style="background:#e0f2fe;border-radius:6px;padding:4px 8px;margin-top:4px;display:flex;align-items:center;gap:6px">
                🔐 <span style="font-family:monospace;font-size:11px;color:#0369a1;font-weight:700">${inst.usuario}</span>
                <span style="color:#64748b;font-size:11px">/ ••••••</span>
               </div>`
            : `<div style="background:#fef9c3;border-radius:6px;padding:4px 8px;margin-top:4px;font-size:11px;color:#854d0e">
                ⚠️ Sin credenciales — la institución no puede ingresar al sistema aún
               </div>`
          }
        </div>
        <!-- Métricas rápidas -->
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:14px">
          ${[['Docentes',nDoc,'👩‍🏫','#1a5c3a'],['Alumnos',nAlum,'🎓','#3a1a5c'],['Plazas',nPlaz,'🏛️','#1a3a5c']].map(([l,v,ic,cl])=>`
          <div style="background:#f8fafc;border-radius:8px;padding:8px;text-align:center">
            <div style="font-size:18px;font-weight:900;color:${cl}">${v}</div>
            <div style="font-size:10px;color:#94a3b8;font-weight:600">${l}</div>
          </div>`).join('')}
        </div>
        <!-- Acciones -->
        <div style="display:flex;gap:7px;flex-wrap:wrap">
          <button class="btn btn-primary" style="flex:1;min-width:120px;font-size:13px" onclick="enterInstitucion(${inst.id})">
            ${esActual?'🔄 Gestionar':'🏫 Ingresar al Sistema →'}
          </button>
          <button class="btn btn-ghost btn-sm" onclick="openEditInst(${inst.id})">✏️</button>
          ${inst.estado==='activa'?`<button class="btn btn-sm" style="background:#fff7ed;border:1px solid #fed7aa;color:#92400e" onclick="toggleEstadoInst(${inst.id})">Suspender</button>`:''}
          ${inst.estado!=='activa'?`<button class="btn btn-success btn-sm" onclick="toggleEstadoInst(${inst.id})">Activar</button>`:''}
        </div>
      </div>
    </div>`;
  }).join('');

  const sinInst = `
    <div style="background:#f8fafc;border:2px dashed #e2e8f0;border-radius:14px;padding:48px 24px;text-align:center">
      <div style="font-size:40px;margin-bottom:12px">🏫</div>
      <div style="font-size:15px;font-weight:700;color:#334155;margin-bottom:6px">No hay instituciones registradas</div>
      <div style="font-size:13px;color:#94a3b8;margin-bottom:18px">Creá la primera institución para comenzar a usar el sistema</div>
      <button class="btn btn-success" onclick="openNuevaInst()">+ Crear primera institución</button>
    </div>`;

  return `
    ${sectionHeader('Instituciones registradas', `<button class="btn btn-success" onclick="openNuevaInst()">+ Nueva Institución</button>`)}
    <div class="alert-info" style="margin-bottom:18px;font-size:13px">
      🏫 Seleccioná una institución para acceder a su sistema de gestión completo (docentes, alumnos, licencias, plazas, etc.) de forma independiente.
    </div>
    ${INSTITUCIONES.length
      ? `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:18px">${cards}</div>`
      : sinInst}`;
}

function openNuevaInst(){
  showModal('Nueva Institución', buildFormInst(null));
}
function openEditInst(id){
  const inst = INSTITUCIONES.find(i=>i.id===id);
  if(!inst) return;
  showModal(`Editar — ${inst.nombre}`, buildFormInst(inst));
}

function buildFormInst(inst){
  const esNueva = !inst;
  const turnoChecks = TURNOS_INST.map(t=>`
    <label style="display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer">
      <input type="checkbox" value="${t}" class="fi-turno" ${inst&&inst.turnos?.includes(t)?'checked':''}
        style="accent-color:#1a3a5c;width:15px;height:15px">
      ${t}
    </label>`).join('');

  return `
    <div class="form-grid-2">
      ${formGroup('Nombre de la institución <span style="color:#ef4444">*</span>', inputH('fi-nombre','text',inst?.nombre||''))}
      ${formGroup('CUE / Código establecimiento <span style="color:#ef4444">*</span>', inputH('fi-cue','text',inst?.cue||''))}
    </div>
    <div class="form-grid-3">
      ${formGroup('Tipo', `<select id="fi-tipo" class="form-input">${TIPOS_INST.map(t=>`<option value="${t}"${inst?.tipo===t?' selected':''}>${t}</option>`).join('')}</select>`)}
      ${formGroup('Nivel', `<select id="fi-nivel" class="form-input">${NIVELES_INST.map(n=>`<option value="${n}"${inst?.nivel===n?' selected':''}>${n}</option>`).join('')}</select>`)}
      ${formGroup('Estado', `<select id="fi-estado" class="form-input"><option value="activa"${!inst||inst.estado==='activa'?' selected':''}>Activa</option><option value="suspendida"${inst?.estado==='suspendida'?' selected':''}>Suspendida</option><option value="inactiva"${inst?.estado==='inactiva'?' selected':''}>Inactiva</option></select>`)}
    </div>
    ${formGroup('Dirección', inputH('fi-dir','text',inst?.direccion||''))}
    <div class="form-grid-2">
      ${formGroup('Teléfono', inputH('fi-tel','text',inst?.telefono||''))}
      ${formGroup('Email institucional', inputH('fi-email','email',inst?.email||''))}
    </div>
    <div class="form-grid-2">
      ${formGroup('Director/a', inputH('fi-dir2','text',inst?.director||''))}
      ${formGroup('CUE del Supervisor de área', inputH('fi-sup','text',inst?.supervisor||''))}
    </div>
    <div class="form-group">
      <label class="form-label">Turnos habilitados</label>
      <div style="display:flex;gap:14px;flex-wrap:wrap;padding:10px;background:#f8fafc;border-radius:8px;border:1.5px solid #e2e8f0">${turnoChecks}</div>
    </div>

    <div style="background:#e0f2fe;border:1px solid #7dd3fc;border-radius:10px;padding:16px;margin-bottom:4px">
      <div style="font-size:12px;font-weight:800;color:#0369a1;text-transform:uppercase;margin-bottom:12px;letter-spacing:0.3px">
        🔐 Credenciales de acceso al sistema
      </div>
      <div style="font-size:12px;color:#0369a1;margin-bottom:12px">
        Con estas credenciales, la institución puede ingresar directamente a su propio sistema de gestión.
      </div>
      <div class="form-grid-2">
        ${formGroup('Nombre de usuario',inputH('fi-usr','text',inst?.usuario||''))}
        ${formGroup('Contraseña',`
          <div style="position:relative">
            <input id="fi-pw" type="password" class="form-input" placeholder="${inst?.claveHash?'Dejar en blanco para no cambiarla':''}">
            <button type="button" onclick="const i=document.getElementById('fi-pw');i.type=i.type==='password'?'text':'password'"
              style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;font-size:14px;color:#94a3b8">👁</button>
          </div>`)}
      </div>
      <div style="font-size:11px;color:#0369a1;margin-top:-8px">
        El usuario debe ser único. Dejá en blanco si la institución no tiene acceso directo todavía${inst?.claveHash?' (o si no querés cambiar la contraseña actual)':''}.
      </div>
    </div>

    ${formGroup('Observaciones', `<textarea id="fi-obs" class="form-input" style="min-height:60px">${inst?.obs||''}</textarea>`)}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-success" onclick="${esNueva?'saveNuevaInst()':'saveEditInst('+inst.id+')'}">
        ${esNueva?'Crear institución':'Guardar cambios'}
      </button>
    </div>`;
}

function getInstFormData(){
  const turnos = [...document.querySelectorAll('.fi-turno:checked')].map(c=>c.value);
  const usr = v('fi-usr').trim().toLowerCase().replace(/\s+/g,'');
  const pw  = v('fi-pw').trim();
  return {
    nombre:   v('fi-nombre').trim(),
    cue:      v('fi-cue').trim(),
    tipo:     v('fi-tipo'),
    nivel:    v('fi-nivel'),
    estado:   v('fi-estado'),
    direccion:v('fi-dir').trim(),
    telefono: v('fi-tel').trim(),
    email:    v('fi-email').trim(),
    director: v('fi-dir2').trim(),
    supervisor:v('fi-sup').trim(),
    turnos,
    obs:      v('fi-obs').trim(),
    // Credenciales: sólo actualizar si se completaron. La contraseña en texto
    // plano queda sólo un instante en memoria: saveNuevaInst/saveEditInst la
    // hashean antes de guardar el objeto definitivo.
    ...(usr ? {usuario: usr} : {}),
    ...(pw  ? {_pwPendiente: pw} : {}),
  };
}

async function saveNuevaInst(){
  const d = getInstFormData();
  if(!d.nombre||!d.cue){ alert('Nombre y CUE son obligatorios'); return; }
  if(INSTITUCIONES.find(i=>i.cue===d.cue)){ alert('Ya existe una institución con ese CUE'); return; }
  if(d.usuario && INSTITUCIONES.find(i=>i.usuario===d.usuario)){ alert('Ese nombre de usuario ya está en uso por otra institución'); return; }
  if(d.usuario && USUARIOS.find(u=>u.usuario===d.usuario)){ alert('Ese nombre de usuario ya está en uso en el sistema'); return; }
  const id = uid();
  const pwPendiente = d._pwPendiente; delete d._pwPendiente;
  const nueva = { id, ...d };
  if(pwPendiente){ if(window.SGE_SUPABASE_ACTIVO) sgeRegistrarClavePendiente(nueva, pwPendiente); else nueva.claveHash = await sha256(pwPendiente); }
  INSTITUCIONES.push(nueva);
  INST_DATA[id] = createEmptyInstData();
  closeModal();
  showToast(`✅ Institución <strong>${d.nombre}</strong> creada${d.usuario?` · Usuario: <strong>${d.usuario}</strong>`:''}`, '#166534');
  renderAdmin('instituciones');
}

async function saveEditInst(id){
  const d = getInstFormData();
  if(!d.nombre||!d.cue){ alert('Nombre y CUE son obligatorios'); return; }
  const dup = INSTITUCIONES.find(i=>i.cue===d.cue&&i.id!==id);
  if(dup){ alert('Ya existe otra institución con ese CUE'); return; }
  const idx = INSTITUCIONES.findIndex(i=>i.id===id);
  const pwPendiente = d._pwPendiente; delete d._pwPendiente;
  INSTITUCIONES[idx] = { ...INSTITUCIONES[idx], ...d };
  if(pwPendiente){ if(window.SGE_SUPABASE_ACTIVO) sgeRegistrarClavePendiente(INSTITUCIONES[idx], pwPendiente); else INSTITUCIONES[idx].claveHash = await sha256(pwPendiente); }
  closeModal();
  showToast(`✅ Institución actualizada`,'#1a3a5c');
  renderAdmin('instituciones');
}

function toggleEstadoInst(id){
  const inst = INSTITUCIONES.find(i=>i.id===id);
  if(!inst) return;
  inst.estado = inst.estado==='activa' ? 'suspendida' : 'activa';
  renderAdmin('instituciones');
}

