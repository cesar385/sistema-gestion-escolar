// ═════════════════════════════════════════════════════════════════════
// ACADÉMICO POR MATERIA: notas y asistencia que carga cada docente en SU materia
// · Las notas van a la libreta (DB.notas, por materia y período).
// · La asistencia del docente por materia (DB.asistenciasMateria) la CONFIRMA el
//   preceptor, y recién ahí pasa a la asistencia oficial (DB.asistencias).
// ═════════════════════════════════════════════════════════════════════
let acF={};
function acEnsure(){ if(!Array.isArray(DB.asistenciasMateria)) DB.asistenciasMateria=[]; luaEnsure(DB); }
function acSet(k,v){ acF[k]=v; acRefresh(); }
function acRefresh(){ const mc=document.querySelector('.main-content'); if(!mc) return; const y=mc.scrollTop; const sec=currentSection; navigate(sec); const m2=document.querySelector('.main-content'); if(m2) m2.scrollTop=y; }
function acNorm(t){ return String(t||'').toLowerCase().replace(/\s+/g,''); }
function acDocenteActual(){
  const v=(typeof docenteInstituciones==='function'?docenteInstituciones(currentUser):[]).find(x=>INST_DATA[x.institucionId]===DB);
  return v?DB.docentes.find(d=>d.id===v.docenteId)||null:null;
}
// Combinaciones curso + materia en las que el docente tiene designación activa
function acMisMaterias(doc){
  const out=[], vistos=new Set();
  DB.designaciones.filter(d=>d.docenteId===doc.id&&['activa','licencia'].includes(d.estado)&&d.estado==='activa'&&d.materia&&d.curso&&d.curso!=='—').forEach(d=>{
    const cs=DB.cursos.filter(c=>c.estado!=='baja'&&(c.nombre===d.curso||acNorm(c.nombre).includes(acNorm(d.curso))));
    cs.forEach(c=>{ const k=c.nombre+'||'+d.materia; if(!vistos.has(k)){ vistos.add(k); out.push({curso:c.nombre,materia:d.materia,k}); } });
  });
  return out;
}
function acSelectorMaterias(mis,sel,fn){
  return `<select class="form-input" onchange="${fn}(this.value)"><option value="">— Seleccioná curso y materia —</option>${mis.map(m=>`<option value="${luaEsc(m.k)}"${m.k===sel?' selected':''}>${luaEsc(m.curso)} — ${luaEsc(m.materia)}</option>`).join('')}</select>`;
}
function acSinMaterias(){
  return `<div style="max-width:520px;margin:40px auto;text-align:center"><div style="font-size:48px;opacity:.35">📚</div><h3 style="color:#1a3a5c">No tenés cursos y materias para cargar</h3><p style="font-size:14px;color:#64748b;line-height:1.6">Para cargar notas o asistencia necesitás una designación activa con materia y curso. Consultá <strong>Mis Designaciones</strong> o pedí a la administración que la registre.</p></div>`;
}

// ── DOCENTE: CARGAR NOTAS DE SU MATERIA ─────────────────────────────
function renderDocNotas(){
  acEnsure(); const doc=acDocenteActual(); if(!doc) return acSinMaterias();
  const mis=acMisMaterias(doc); if(!mis.length) return acSinMaterias();
  if(doc.autorizaBoletin===false) return sectionHeader('Cargar Notas')+luaNota('🔒 La administración no te habilitó la carga de notas en el boletín. Consultá en la secretaría de la escuela.','warn');
  const sel=acF.nSel||'', per=acF.nPer||'', y=luaAnio();
  const m=mis.find(x=>x.k===sel);
  // Curso de adultos: cuadro de calificación por módulos (sin períodos).
  if(m&&esCursoAdultos(m.curso)){
    return sectionHeader('Cargar Notas de mi materia')+luaCard('',`<div class="form-grid-2">${formGroup('Curso y materia',acSelectorMaterias(mis,sel,"acSetNSel"))}</div>`)
      +aduEditorHTML(m.curso,m.materia,'doc');
  }
  let html=sectionHeader('Cargar Notas de mi materia')+luaNota('Cargás las notas <strong>de tu materia</strong> en tus cursos. Aparecen automáticamente en la libreta de cada alumno.')
   +luaCard('',`<div class="form-grid-2">${formGroup('Curso y materia',acSelectorMaterias(mis,sel,"acSetNSel"))}
     ${formGroup('Período evaluatorio',`<select class="form-input" onchange="acSet('nPer',this.value)"><option value="">Seleccione</option>${LUA_PERIODOS.map(([n,l])=>`<option value="${n}"${n===per?' selected':''}>${l}</option>`).join('')}</select>`)}</div>`);
  if(!m||!per) return html;
  if(luaCerrada(m.curso,per,y)) return html+luaNota('🔒 Las notas de este curso y período están <strong>cerradas</strong> por la administración.','warn');
  const al=DB.alumnos.filter(a=>a.curso===m.curso&&luaCursando(a));
  const filas=al.map(a=>{ const n=DB.notas.find(x=>x.alumnoId===a.id&&x.materia===m.materia&&String(x.bimestre)===per);
    return `<tr><td>${luaEsc(a.nombre)}</td>
      <td><select class="form-input ac-n" data-al="${a.id}" style="width:100px">${'<option value=""></option>'+[1,2,3,4,5,6,7,8,9,10].map(v=>`<option value="${v}"${n&&n.nota===v?' selected':''}>${v}</option>`).join('')+'<option value="X">ELIMINAR</option>'}</select></td>
      <td style="text-align:center"><input type="checkbox" class="ac-a" data-al="${a.id}"${n&&n.ausente?' checked':''}></td>
      <td><select class="form-input ac-o" data-al="${a.id}" style="width:120px">${luaOpts(['','PPI','N/C','EX'],(n&&n.obs)||'')}</select></td></tr>`; }).join('');
  return html+luaCard(`${luaEsc(m.curso)} — ${luaEsc(m.materia)} — ${(LUA_PERIODOS.find(x=>x[0]===per)||[0,per])[1]} — ${y}`,al.length?`<div style="overflow-x:auto"><table><thead><tr><th>Alumno</th><th>Nota</th><th>Ausente</th><th>Observación</th></tr></thead><tbody>${filas}</tbody></table></div><button class="btn btn-success" style="margin-top:12px" onclick="acNotasGrabar()">💾 Guardar notas</button>`:'<div class="empty-msg">No hay alumnos cursando en este curso.</div>');
}
function acSetNSel(v){ acF.nSel=v; acRefresh(); }
function acNotasGrabar(){
  const doc=acDocenteActual(), m=acMisMaterias(doc).find(x=>x.k===acF.nSel), p=parseInt(acF.nPer), y=luaAnio(); if(!m||!p) return;
  if(luaCerrada(m.curso,String(p),y)){ showToast('Notas cerradas.','#991b1b'); return; }
  let n=0;
  document.querySelectorAll('.ac-n').forEach(sel=>{
    const id=Number(sel.dataset.al), v=sel.value, aus=document.querySelector(`.ac-a[data-al="${id}"]`).checked, obs=document.querySelector(`.ac-o[data-al="${id}"]`).value;
    const ex=DB.notas.find(x=>x.alumnoId===id&&x.materia===m.materia&&x.bimestre===p);
    if(v==='X'){ if(ex) DB.notas=DB.notas.filter(x=>x!==ex); return; }
    if(v===''&&!aus&&!obs) return;
    if(ex){ if(v!=='') ex.nota=parseInt(v); ex.ausente=aus; ex.obs=obs; ex.anio=y; ex.docenteId=doc.id; }
    else DB.notas.push({id:luaId(),alumnoId:id,materia:m.materia,bimestre:p,nota:v===''?0:parseInt(v),ausente:aus,obs,anio:y,docenteId:doc.id});
    n++;
  });
  guardarEstado(); showToast('✅ Notas guardadas ('+n+'). Ya figuran en la libreta.'); acRefresh();
}

// ── DOCENTE: ASISTENCIA DE SU MATERIA ───────────────────────────────
function renderDocAsistencia(){
  acEnsure(); const doc=acDocenteActual(); if(!doc) return acSinMaterias();
  const mis=acMisMaterias(doc); if(!mis.length) return acSinMaterias();
  const sel=acF.aSel||'', hoy=luaHoy(), fecha=acF.aFecha||hoy;
  const m=mis.find(x=>x.k===sel);
  let html=sectionHeader('Asistencia de mi materia')+luaNota('Cargás la asistencia <strong>de tu materia</strong>. El/la preceptor/a la revisa y <strong>confirma</strong> la asistencia oficial del día.')
   +luaCard('',`<div class="form-grid-2">${formGroup('Curso y materia',acSelectorMaterias(mis,sel,"acSetASel"))}
     ${formGroup('Fecha',`<input type="date" class="form-input" max="${hoy}" value="${fecha}" onchange="acSet('aFecha',this.value)">`)}</div>`);
  if(!m) return html;
  const al=DB.alumnos.filter(a=>a.curso===m.curso&&luaCursando(a));
  const reg=a=>DB.asistenciasMateria.find(r=>r.alumnoId===a.id&&r.curso===m.curso&&r.materia===m.materia&&r.fecha===fecha);
  const conf=al.some(a=>{const r=reg(a);return r&&r.confirmada;});
  if(conf) html+=luaNota('✔ El/la preceptor/a ya confirmó la asistencia de esta fecha. Si necesitás corregir algo, pedíselo a él/ella.','warn');
  const filas=al.map(a=>{ const r=reg(a), cur=r?r.estado:'presente';
    return `<div class="asist-row"><span style="font-size:14px;font-weight:600;color:#334155">${luaEsc(a.nombre)}</span><div style="display:flex;gap:6px">${['presente','ausente','tardanza'].map(e=>{
      const clr=e==='presente'?['#dcfce7','#166534','#86efac']:e==='ausente'?['#fee2e2','#991b1b','#fca5a5']:['#fef9c3','#854d0e','#fde047'];
      return `<label style="cursor:pointer;padding:6px 11px;border-radius:8px;border:1.5px solid ${clr[2]};background:${cur===e?clr[0]:'#fff'};color:${clr[1]};font-size:12px;font-weight:700"><input type="radio" class="ac-as" name="as${a.id}" data-al="${a.id}" value="${e}"${cur===e?' checked':''} style="display:none" onchange="this.closest('div').querySelectorAll('label').forEach(l=>l.style.background='#fff');this.closest('label').style.background='${clr[0]}'">${e}</label>`; }).join('')}</div></div>`; }).join('');
  return html+luaCard(`${luaEsc(m.curso)} — ${luaEsc(m.materia)} — ${fmtDate(fecha)}`,al.length?`${filas}<button class="btn btn-success" style="margin-top:14px"${conf?' disabled':''} onclick="acAsistGrabar()">💾 Guardar asistencia de mi materia</button>`:'<div class="empty-msg">No hay alumnos cursando en este curso.</div>');
}
function acSetASel(v){ acF.aSel=v; acRefresh(); }
function acAsistGrabar(){
  const doc=acDocenteActual(), m=acMisMaterias(doc).find(x=>x.k===acF.aSel), fecha=acF.aFecha||luaHoy(); if(!m) return;
  if(fecha>luaHoy()){ showToast('No se puede cargar asistencia de una fecha futura.','#991b1b'); return; }
  document.querySelectorAll('.ac-as:checked').forEach(r=>{
    const id=Number(r.dataset.al); const ex=DB.asistenciasMateria.find(x=>x.alumnoId===id&&x.curso===m.curso&&x.materia===m.materia&&x.fecha===fecha);
    if(ex){ if(ex.confirmada) return; ex.estado=r.value; ex.docenteId=doc.id; }
    else DB.asistenciasMateria.push({id:luaId(),alumnoId:id,curso:m.curso,materia:m.materia,docenteId:doc.id,fecha,estado:r.value,confirmada:false});
  });
  guardarEstado(); showToast('✅ Asistencia guardada. Queda pendiente de confirmación del preceptor.'); acRefresh();
}

// ── PRECEPTOR: CONFIRMA LA ASISTENCIA SEGÚN LO CARGADO POR CADA DOCENTE ─
function acPendientesPrec(prec){
  acEnsure(); const cursos=(prec&&prec.cursos)||[];
  const s=new Set(DB.asistenciasMateria.filter(r=>!r.confirmada&&cursos.includes(r.curso)).map(r=>r.curso+'|'+r.fecha)); return s.size;
}
function renderPrecConfirmar(prec){
  acEnsure(); const cursos=prec.cursos||[];
  const curso=acF.pCurso||cursos[0]||'', fecha=acF.pFecha||luaHoy();
  const regs=DB.asistenciasMateria.filter(r=>r.curso===curso&&r.fecha===fecha);
  const mats=[...new Set(regs.map(r=>r.materia))].sort();
  const al=DB.alumnos.filter(a=>a.curso===curso&&luaCursando(a));
  const pend=DB.asistenciasMateria.filter(r=>!r.confirmada&&cursos.includes(r.curso));
  const pendTxt=[...new Set(pend.map(r=>r.curso+' · '+fmtDate(r.fecha)))];
  let html=sectionHeader('Confirmar Asistencia')
   +luaNota('Cada docente carga la asistencia de su materia. Acá la revisás y <strong>confirmás la asistencia oficial del día</strong> de cada alumno. Sugerencia: ausente en todas las materias = 1 falta; ausente en alguna = ½ falta.')
   +(pendTxt.length?luaNota('🔔 Pendientes de confirmar: '+pendTxt.map(luaEsc).join(' · '),'warn'):'')
   +luaCard('',`<div class="form-grid-2">${formGroup('Curso',`<select class="form-input" onchange="acSet('pCurso',this.value)">${cursos.map(c=>`<option value="${luaEsc(c)}"${c===curso?' selected':''}>${luaEsc(c)}</option>`).join('')}</select>`)}
     ${formGroup('Fecha',`<input type="date" class="form-input" max="${luaHoy()}" value="${fecha}" onchange="acSet('pFecha',this.value)">`)}</div>`);
  if(!mats.length) return html+luaCard('','<div class="empty-msg">Ningún docente cargó asistencia de este curso en esa fecha.</div>');
  const docDe=mat=>{ const r=regs.find(x=>x.materia===mat); const d=r&&DB.docentes.find(x=>x.id===r.docenteId); return d?d.nombre:''; };
  const conf=regs.some(r=>r.confirmada);
  const ico={presente:'<span style="color:#166534;font-weight:800">P</span>',ausente:'<span style="color:#991b1b;font-weight:800">A</span>',tardanza:'<span style="color:#854d0e;font-weight:800">T</span>'};
  const filas=al.map(a=>{
    const celdas=mats.map(mat=>{ const r=regs.find(x=>x.alumnoId===a.id&&x.materia===mat); return `<td style="text-align:center">${r?ico[r.estado]:'<span style="color:#cbd5e1">—</span>'}</td>`; }).join('');
    const rs=regs.filter(x=>x.alumnoId===a.id); const aus=rs.filter(x=>x.estado==='ausente').length, tar=rs.filter(x=>x.estado==='tardanza').length;
    const sug=!rs.length?'presente':aus===rs.length?'ausente':aus>0?'media':tar>0?'tardanza':'presente';
    const of=DB.asistencias.find(x=>x.alumnoId===a.id&&x.fecha===fecha&&x.origen==='preceptor');
    const cur=of?(of.estado==='ausente'?(of.cantidad===0.5?'media':'ausente'):of.estado):sug;
    return `<tr><td>${luaEsc(a.nombre)}</td>${celdas}<td><select class="form-input ac-pc" data-al="${a.id}" style="width:150px">${[['presente','Presente'],['ausente','Ausente (1 falta)'],['media','Ausente (½ falta)'],['tardanza','Tardanza']].map(([v,l])=>`<option value="${v}"${cur===v?' selected':''}>${l}</option>`).join('')}</select></td></tr>`; }).join('');
  return html+luaCard(`${luaEsc(curso)} — ${fmtDate(fecha)} ${conf?'<span class="badge badge-green" style="margin-left:8px">Confirmada</span>':'<span class="badge badge-red" style="margin-left:8px">Sin confirmar</span>'}`,
    `<div style="overflow-x:auto"><table><thead><tr><th>Alumno</th>${mats.map(mat=>`<th style="text-align:center">${luaEsc(mat)}<div style="font-size:10px;font-weight:500;color:#64748b">${luaEsc(docDe(mat))}</div></th>`).join('')}<th>Asistencia del día</th></tr></thead><tbody>${filas}</tbody></table></div>
     <button class="btn btn-teal" style="margin-top:12px" onclick="acConfirmarAsist()">✅ ${conf?'Volver a confirmar':'Confirmar asistencia del día'}</button>`);
}
function acConfirmarAsist(){
  const prec=DB.preceptores.find(p=>p.id===currentUser.preceptorId); if(!prec) return;
  const curso=acF.pCurso||prec.cursos[0], fecha=acF.pFecha||luaHoy(); let n=0;
  document.querySelectorAll('.ac-pc').forEach(sel=>{
    const id=Number(sel.dataset.al), v=sel.value;
    DB.asistencias=DB.asistencias.filter(x=>!(x.alumnoId===id&&x.fecha===fecha));
    const base={id:luaId(),alumnoId:id,fecha,origen:'preceptor',confirmadoPor:prec.nombre,estadoInasistencia:'Efectiva',justificada:false,justificacion:''};
    if(v==='ausente') DB.asistencias.push({...base,estado:'ausente',tipo:'Falta',cantidad:1});
    else if(v==='media') DB.asistencias.push({...base,estado:'ausente',tipo:'Falta',cantidad:0.5});
    else DB.asistencias.push({...base,estado:v});
    n++;
  });
  DB.asistenciasMateria.filter(r=>r.curso===curso&&r.fecha===fecha).forEach(r=>{ r.confirmada=true; r.confirmadaPor=prec.nombre; });
  guardarEstado(); showToast('✅ Asistencia confirmada ('+n+' alumnos).'); acRefresh();
}


