// ═════════════════════════════════════════════════════════════════════
// CURSOS DE ADULTOS — Cuadro de Calificación (formato Coordinación
// Departamental de Educación de Jóvenes y Adultos): Módulos I…IV,
// Asistencia, Estado (Aprobado / No Aprobado / En Proceso) y Observaciones.
// ═════════════════════════════════════════════════════════════════════
const ADU_ESTADOS=['Aprobado','No Aprobado','En Proceso'];
const ADU_MOD=[['A','Aprobado'],['NA','No Aprobado'],['EP','En Proceso']];
const ADU_ROMANOS=['I','II','III','IV','V','VI','VII','VIII'];
function esCursoAdultos(nombre){
  const c=(DB.cursos||[]).find(x=>x.nombre===nombre);
  if(c&&(c.adultos||['adultos','capacitacion','formacion'].includes(c.tipoCurso))) return true;
  if(/^\s*(CL|FP)\s*-\s/.test(String(nombre||''))) return true;
  if(/^\s*A\s*-\s/.test(String(nombre||''))) return true;
  // Institución cargada con tipo "Adultos" (Configuración › Instituciones).
  const inst=typeof instActual==='function'?instActual():null;
  return !!(inst&&inst.tipo==='Adultos');
}
function aduEnsure(){ if(!Array.isArray(DB.calificacionesAdultos)) DB.calificacionesAdultos=[]; }
// Alumnos del cuadro: los que cursan y también los que ya terminaron el
// cursado en este curso (egreso, abandono, libre…), para poder cargar las
// notas finales después de la Finalización de cursado. No los que se
// fueron con pase.
function aduAlumnosCurso(curso){
  return DB.alumnos.filter(a=>{
    if(a.curso!==curso||a.estado==='trasladado') return false;
    const m=luaMovActual(a);
    return a.estado==='activo'&&m&&m.estado==='Cursando' || !!m&&m.estado==='En transición'&&m.motivo!=='Pase a otra jurisdicción';
  }).sort((a,b)=>aduNombreLista(a).localeCompare(aduNombreLista(b),'es'));
}
// Asistencia siempre con el signo %: «0» → «0%», «95,5» → «95,5%».
function aduPct(v){ v=String(v==null?'':v).trim().replace(/\s*%$/,''); return v===''?'':(/^\d+([.,]\d+)?$/.test(v)?v+'%':v); }
function aduRegistros(curso,materia,anio){
  aduEnsure();
  return DB.calificacionesAdultos.filter(r=>r.curso===curso&&r.materia===materia&&Number(r.anio)===Number(anio));
}
// Datos de cabecera del cuadro (se guardan en cada fila del cuadro).
function aduCabecera(curso,materia,anio){
  const r=aduRegistros(curso,materia,anio).find(x=>x.cabecera)||{};
  const c=(DB.cursos||[]).find(x=>x.nombre===curso)||{};
  return Object.assign({comision:c.comision||String(curso||'').replace(/^\s*A\s*-\s*/,''), nivel:c.nivelAdultos||'', modulos:4,
    coordinacion:'Coordinación Departamental de Educación de Jóvenes y Adultos', denominacion:c.denominacion||materia}, r.cabecera||{});
}
function aduNombreLista(a){ const x=luaApeNom(a); return `${x.ape} ${x.nom}`.trim().toUpperCase(); }
function aduDni(d){ return String(d||'').replace(/\D/g,''); }
function aduEstadoSugerido(mods){
  const v=mods.filter(Boolean);
  if(!v.length) return '';
  if(v.includes('NA')) return 'No Aprobado';
  if(v.length===mods.length&&v.every(x=>x==='A')) return 'Aprobado';
  return 'En Proceso';
}
// Editor del cuadro. ctx = 'doc' (docente) o 'lua' (administración).
function aduEditorHTML(curso,materia,ctx){
  const y=luaAnio(), cab=aduCabecera(curso,materia,y), nMod=Math.min(8,Math.max(1,Number(cab.modulos)||4));
  const regs=aduRegistros(curso,materia,y);
  const al=aduAlumnosCurso(curso);
  const optMod=v=>'<option value=""></option>'+ADU_MOD.map(([k,l])=>`<option value="${k}"${v===k?' selected':''}>${l}</option>`).join('');
  const filas=al.map((a,i)=>{ const r=regs.find(x=>x.alumnoId===a.id)||{}; const mods=r.modulos||[];
    return `<tr data-al="${a.id}"><td style="text-align:center">${i+1}</td><td style="white-space:nowrap">${luaEsc(aduNombreLista(a))}</td><td>${luaEsc(aduDni(a.dni))}</td>
      ${Array.from({length:nMod},(_,k)=>`<td><select class="form-input adu-m" data-k="${k}" style="width:128px;padding:4px" onchange="aduSugerir(this)">${optMod(mods[k]||'')}</select></td>`).join('')}
      <td><input class="form-input adu-as" style="width:70px;padding:4px" value="${luaEsc(aduPct(r.asistencia))}" placeholder="0%" onblur="this.value=aduPct(this.value)"></td>
      <td><select class="form-input adu-e" style="width:130px;padding:4px">${luaOpts(['',...ADU_ESTADOS],r.estado||'')}</select></td>
      <td><input class="form-input adu-o" style="min-width:160px;padding:4px" value="${luaEsc(r.obs||'')}"></td></tr>`; }).join('');
  const k=`'${luaEsc(curso).replace(/'/g,"\\'")}','${luaEsc(materia).replace(/'/g,"\\'")}','${ctx}'`;
  return luaNota('📋 Curso de <strong>adultos</strong>: se califica por módulos con la escala <strong>Aprobado (A) – No Aprobado (NA) – En Proceso (EP)</strong>, más asistencia, estado final y observaciones. El estado se sugiere solo a partir de los módulos y lo podés cambiar.')
   +luaCard('Datos del cuadro',`<div class="form-grid-2">
      ${formGroup('Denominación de la capacitación / espacio',`<input class="form-input" id="adu-den" value="${luaEsc(cab.denominacion)}">`)}
      ${formGroup('Comisión',`<input class="form-input" id="adu-com" value="${luaEsc(cab.comision)}">`)}
      ${formGroup('Nivel',`<input class="form-input" id="adu-niv" value="${luaEsc(cab.nivel)}" placeholder="Ej.: Nivel II">`)}
      ${formGroup('Módulos',`<div style="display:flex;gap:8px;align-items:center"><input type="hidden" id="adu-nmod" value="${nMod}">
        <button type="button" class="btn btn-ghost btn-sm" onclick="aduModulos(${k},-1)"${nMod<=1?' disabled':''} title="Quitar el último módulo">➖ Quitar</button>
        <strong style="min-width:90px;text-align:center">${nMod} módulo${nMod!==1?'s':''}</strong>
        <button type="button" class="btn btn-ghost btn-sm" onclick="aduModulos(${k},1)"${nMod>=8?' disabled':''} title="Agregar un módulo">➕ Agregar</button></div>`)}
      ${formGroup('Coordinación',`<input class="form-input" id="adu-coord" value="${luaEsc(cab.coordinacion)}">`)}
      ${formGroup('Capacitador/a Laboral',`<input class="form-input" id="adu-cap" value="${luaEsc(cab.capacitador||aduCapacitador(curso,materia,ctx))}" placeholder="Apellido, Nombres.">`)}</div>`)
   +luaCard(`Cuadro de Calificación ${y} — ${luaEsc(curso)} — ${luaEsc(materia)}`, al.length?`<div style="overflow-x:auto"><table><thead><tr><th>Nº</th><th>Nombre y Apellido</th><th>D.N.I. Nº</th>${Array.from({length:nMod},(_,i)=>`<th style="text-align:center">Módulo ${ADU_ROMANOS[i]}</th>`).join('')}<th>Asistencia</th><th>Estado</th><th>Observaciones</th></tr></thead><tbody>${filas}</tbody></table></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn btn-success" onclick="aduGrabar(${k})">💾 Guardar cuadro</button>
      <button class="btn btn-primary" onclick="aduGrabar(${k},true)">🖨️ Guardar e imprimir Cuadro de Calificación</button></div>`
      :'<div class="empty-msg">No hay alumnos cursando en este curso.</div>');
}
function aduSugerir(sel){
  const tr=sel.closest('tr'), mods=[...tr.querySelectorAll('.adu-m')].map(s=>s.value), e=tr.querySelector('.adu-e');
  const sug=aduEstadoSugerido(mods); if(sug) e.value=sug;
}
// Capacitador/a Laboral del cuadro: el docente que carga o el designado
// (designación vigente) en ese curso y espacio. Compara sin mayúsculas ni
// acentos, y acepta la denominación del curso como materia.
function aduNormTxt(t){ return String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,''); }
function aduNombreDocente(doc){ if(!doc) return ''; return doc.apellido&&doc.nombres?`${doc.apellido}, ${doc.nombres}.`:(doc.nombre||''); }
function aduCapacitador(curso,materia,ctx){
  if(ctx==='doc'){ const d=acDocenteActual(); if(d) return aduNombreDocente(d); }
  const c=(DB.cursos||[]).find(x=>x.nombre===curso)||{};
  const nc=aduNormTxt(curso), mats=[materia,c.denominacion].filter(Boolean).map(aduNormTxt);
  const vig=(DB.designaciones||[]).filter(x=>x.estado==='activa'||x.estado==='licencia');
  const plazaDe=x=>(DB.plazas||[]).find(p=>p.nroPlaza===x.nroPlaza)||{};
  const cursoOk=x=>[x.curso,plazaDe(x).curso].some(v=>v&&(aduNormTxt(v)===nc||nc.includes(aduNormTxt(v))));
  const matOk=x=>[x.materia,plazaDe(x).materia].some(v=>v&&mats.includes(aduNormTxt(v)));
  const d=vig.find(x=>cursoOk(x)&&matOk(x))||vig.find(cursoOk)||vig.find(matOk);
  return d?aduNombreDocente((DB.docentes||[]).find(x=>x.id===d.docenteId)):'';
}
function aduLeerCabecera(){
  const g=id=>(document.getElementById(id)||{}).value||'';
  return {denominacion:g('adu-den').trim(), comision:g('adu-com').trim(), nivel:g('adu-niv').trim(), modulos:Number(g('adu-nmod'))||4, coordinacion:g('adu-coord').trim(), capacitador:g('adu-cap').trim()};
}
// Suma o quita un módulo (de 1 a 8). Lo cargado se guarda antes de redibujar.
function aduModulos(curso,materia,ctx,delta){
  const inp=document.getElementById('adu-nmod'); if(!inp) return;
  const actual=Number(inp.value)||4, nuevo=Math.min(8,Math.max(1,actual+delta));
  if(nuevo===actual) return;
  if(delta<0){
    const conDatos=[...document.querySelectorAll(`.adu-m[data-k="${actual-1}"]`)].some(s=>s.value);
    if(conDatos&&!confirm(`El Módulo ${ADU_ROMANOS[actual-1]} tiene calificaciones cargadas. ¿Quitarlo igualmente? Se borran esas calificaciones.`)) return;
  }
  inp.value=nuevo;
  aduGrabar(curso,materia,ctx,false,true);
  showToast(delta>0?`➕ Se agregó el Módulo ${ADU_ROMANOS[nuevo-1]}.`:`➖ Se quitó el Módulo ${ADU_ROMANOS[actual-1]}.`);
}
function aduGrabar(curso,materia,ctx,imprimir,silencioso){
  aduEnsure();
  const y=luaAnio(), cab=aduLeerCabecera(), docId=ctx==='doc'?(acDocenteActual()||{}).id:null;
  let n=0;
  document.querySelectorAll('tr[data-al]').forEach(tr=>{
    const id=Number(tr.dataset.al);
    const mods=[...tr.querySelectorAll('.adu-m')].map(s=>s.value);
    const asis=aduPct(tr.querySelector('.adu-as').value), est=tr.querySelector('.adu-e').value, obs=tr.querySelector('.adu-o').value.trim();
    let r=DB.calificacionesAdultos.find(x=>x.alumnoId===id&&x.curso===curso&&x.materia===materia&&Number(x.anio)===y);
    if(!r){ r={id:luaId(),alumnoId:id,curso,materia,anio:y}; DB.calificacionesAdultos.push(r); }
    Object.assign(r,{modulos:mods,asistencia:asis,estado:est,obs,cabecera:cab}); if(docId) r.docenteId=docId;
    n++;
  });
  guardarEstado();
  if(!silencioso) showToast(`✅ Cuadro guardado (${n} alumno${n!==1?'s':''}).`);
  if(imprimir) aduImprimir(curso,materia,ctx);
  else if(ctx==='doc') acRefresh(); else luaRefresh();
}
// Documento con el formato del "Cuadro de Calificación" de la Coordinación de J. y A.
// Logo del Consejo General de Educación de Entre Ríos (también en img/logo-cge-er.png).
const LOGO_CGE_ER='data:image/png;base64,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';
const ADU_ALTO_UTIL_CM=19.8, ADU_ALTO_FIJO_CM=8.4, ADU_ALTO_FILA_CM=0.56;
function aduImprimir(curso,materia,ctx){
  const y=luaAnio(), cab=aduCabecera(curso,materia,y), nMod=Math.min(8,Math.max(1,Number(cab.modulos)||4));
  const regs=aduRegistros(curso,materia,y), inst=instActual()||{};
  const al=aduAlumnosCurso(curso);
  // Capacitador/a: el docente que carga o el designado en esa materia y curso.
  const nomDoc=cab.capacitador||aduCapacitador(curso,materia,ctx);
  const etq=v=>({A:'Aprobado',NA:'No Aprobado',EP:'En Proceso'}[v]||'');
  const minFilas=Math.max(al.length,15);
  const filas=Array.from({length:minFilas},(_,i)=>{ const a=al[i]; const r=a?(regs.find(x=>x.alumnoId===a.id)||{}):{}; const m=r.modulos||[];
    return `<tr><td class="c"><strong>${a?i+1:''}</strong></td><td class="l nom"${a&&aduNombreLista(a).length>30?` style="font-size:${aduNombreLista(a).length>36?'8.5':'9.5'}pt!important"`:''}>${a?luaEsc(aduNombreLista(a)):''}</td><td class="l">${a?luaEsc(aduDni(a.dni)):''}</td>${Array.from({length:nMod},(_,k)=>`<td class="c">${etq(m[k])}</td>`).join('')}<td class="c"><em>${luaEsc(aduPct(r.asistencia))}</em></td><td class="c">${luaEsc(r.estado||'')}</td><td class="c obs"${String(r.obs||'').length>20?' style="font-size:9.5pt!important"':''}>${/egres/i.test(r.obs||'')?`<strong>${luaEsc(r.obs)}</strong>`:luaEsc(r.obs||'')}</td></tr>`; }).join('');
  const html=`<div class="cc">
    <div class="cc-h"><div class="cc-logo"><img src="${LOGO_CGE_ER}" alt="Consejo General de Educación - Gobierno de Entre Ríos"></div><div class="cc-t">Cuadro de Calificación ${y}</div><div></div></div>
    <div class="cc-l"><span>${luaEsc(cab.coordinacion)}</span><span>CUE: ${luaEsc(inst.cue||'')}</span></div>
    <div class="cc-l"><span><u>Capacitador/a Laboral:</u> ${luaEsc(nomDoc)}</span></div>
    <div class="cc-l"><span><u>Denominación de la Capacitación:</u> “${luaEsc(cab.denominacion||materia)}”</span><span>Comisión: ${luaEsc(cab.comision)}</span><span>${luaEsc(cab.nivel)}</span></div>
    <table><thead><tr><th style="width:4.5%">Nº de Orden</th><th>Nombre y Apellido</th><th style="width:8%">D.N.I. Nº</th>${Array.from({length:nMod},(_,i)=>`<th style="width:${(30/nMod).toFixed(1)}%">Módulo ${ADU_ROMANOS[i]}</th>`).join('')}<th style="width:7.5%">Asistencia</th><th style="width:10%">Estado<br><span style="font-size:11pt;line-height:1.15;display:block">(Aprobado/<br>No Aprobado/<br>En Proceso)</span></th><th style="width:13%">Observaciones</th></tr></thead><tbody>${filas}</tbody></table>
    <div class="cc-esc"><span>Escala de calificación: Aprobado - No Aprobado – En Proceso</span></div>
    <div class="cc-f"><div>Firma y Aclaración del Instructor</div><div>Firma y Aclaración del Coordinador Departamental de J. y A.</div></div>
  </div>`;
  // Todo en una carilla A4 apaisada: alto útil 21 − 1,27 − 0,5 cm. Si hay
  // muchos alumnos, el cuadro se achica proporcionalmente para que entre.
  const zoom=Math.min(1,ADU_ALTO_UTIL_CM/(ADU_ALTO_FIJO_CM+minFilas*ADU_ALTO_FILA_CM)).toFixed(3);
  // Tipografía del formato oficial: Calibri (cuerpo). Carlito es la equivalente métrica libre.
  const css=`.cc,.cc *{font-family:Calibri,Carlito,'Segoe UI',Arial,sans-serif!important;color:#000}
    .cc{zoom:${zoom}}
    .cc-h{display:grid;grid-template-columns:9.8cm 1fr 5cm;align-items:center;margin:0 0 10px}
    .cc-t{text-align:center;white-space:nowrap;font-weight:bold;font-size:26pt;line-height:1.1;margin:0;text-decoration:underline}
    .cc-l{display:flex;gap:40px;flex-wrap:wrap;font-size:14pt;font-weight:bold;margin:3px 0 3px 0.4cm}.cc-l span:first-child{min-width:13cm}
    .cc table{margin-top:8px;table-layout:fixed;width:100%}
    .cc th{background:#fff;font-size:12pt!important;vertical-align:middle;text-transform:none!important;letter-spacing:0!important;color:#000!important;font-weight:bold;padding:3px 3px!important;white-space:normal!important}
    .cc td{font-size:11pt!important;height:0.48cm;line-height:1.05;padding:0 3px!important;overflow:hidden}.cc td.nom{white-space:nowrap}.cc td.c{white-space:nowrap}.cc td.obs{white-space:nowrap}
    .cc-logo img{height:2.1cm;max-width:100%;object-fit:contain;object-position:left;display:block;-webkit-print-color-adjust:exact;print-color-adjust:exact}.cc td.l{text-align:left!important}.cc td.c{text-align:center!important}
    .cc-esc{margin-top:0}.cc-esc span{display:inline-block;border:1px solid #000;border-top:none;padding:1px 6px;font-size:10pt;font-weight:bold}
    .cc-f{display:flex;justify-content:space-around;margin-top:34px;font-size:13pt;text-align:center;break-inside:avoid;page-break-inside:avoid}
    .cc-f div{border-top:1px dotted #000;padding-top:4px;min-width:340px}
    @media print{body{padding:0!important}.bar{display:none!important}}`;
  luaImprimir(`Cuadro de Calificación ${y} — ${curso} — ${materia}`,html,{css,orient:'landscape',margin:'0.6cm 0.7cm 0.5cm 0.7cm'});
}

function luaBoletines(){
  const sub=luaSub.boletines;
  const tabs=luaSubTabs('boletines',[['notas','Carga de notas finales'],['cierre','Cierre de notas por división'],['libreta','Libreta de calificaciones'],['consulta','Consulta de notas'],['adeudadas','Materias adeudadas'],['herr','Herramientas']]);
  return tabs+({notas:luaBolNotas,cierre:luaBolCierre,libreta:luaBolLibreta,consulta:luaBolConsulta,adeudadas:luaBolAdeudadas,herr:luaBolHerr}[sub])();
}
function luaBolNotas(){
  const c=luaF.bnC||'', m=luaF.bnM||'', p=luaF.bnP||'', y=luaAnio();
  if(c&&esCursoAdultos(c)){
    const lista=luaMateriasAdultos(c);
    let mm=lista.includes(m)?m:''; if(!mm&&lista.length===1){ mm=lista[0]; luaF.bnM=mm; }
    return luaCard('Carga de notas — curso de adultos',`<div class="form-grid-2">
      ${formGroup('División',luaSel('lua-bn-c',luaCursoOpts(c),c,"luaF.bnM='';luaSet('bnC',this.value)"),true)}
      ${formGroup('Capacitación / asignatura',luaSel('lua-bn-m',luaOpts(lista,mm,'Seleccione'),mm,"luaSet('bnM',this.value)"),true)}</div>`)
      +(mm?aduEditorHTML(c,mm,'lua'):'');
  }
  let html=luaCard('Carga de notas finales',`<div class="form-grid-2">
    ${formGroup('División',luaSel('lua-bn-c',luaCursoOpts(c),c,"luaSet('bnC',this.value)"),true)}
    ${formGroup('Asignatura',luaSel('lua-bn-m',luaOpts(luaMateriasCurso(),m,'Seleccione'),m,"luaSet('bnM',this.value)"),true)}
    ${formGroup('Período evaluatorio',luaSel('lua-bn-p','<option value="">Seleccione</option>'+LUA_PERIODOS.map(([n,l])=>`<option value="${n}"${n===p?' selected':''}>${l}</option>`).join(''),p,"luaSet('bnP',this.value)"),true)}
    ${formGroup('Año lectivo',`<input class="form-input" value="${y}" readonly>`)}</div>`);
  if(!(c&&m&&p)) return html;
  if(luaCerrada(c,p,y)) return html+luaNota('🔒 Las notas de esta división y período están <strong>cerradas</strong>. Los docentes no pueden modificarlas; reabrilas desde «Cierre de notas por división».','warn');
  const al=DB.alumnos.filter(a=>a.curso===c&&luaCursando(a));
  const filas=al.map(a=>{ const n=DB.notas.find(x=>x.alumnoId===a.id&&x.materia===m&&String(x.bimestre)===p);
    return `<tr><td>${a.id%100000}</td><td>${luaEsc(a.dni)}</td><td>${luaEsc(a.nombre)}</td>
    <td><select class="form-input lua-bn-n" data-al="${a.id}" style="width:90px">${'<option value=""></option>'+[1,2,3,4,5,6,7,8,9,10].map(v=>`<option value="${v}"${n&&n.nota===v?' selected':''}>${v}</option>`).join('')+'<option value="X">ELIMINAR</option>'}</select></td>
    <td style="text-align:center"><input type="checkbox" class="lua-bn-a" data-al="${a.id}"${n&&n.ausente?' checked':''}></td>
    <td><select class="form-input lua-bn-o" data-al="${a.id}" style="width:130px">${luaOpts(['','PPI','N/C','EX'],(n&&n.obs)||'')}</select></td></tr>`; }).join('');
  return html+luaCard(`Carga de notas finales. ${luaEsc(c)} — ${(LUA_PERIODOS.find(x=>x[0]===p)||[0,p])[1]} — ${luaEsc(m)} — ${y}`,al.length?`<div style="overflow-x:auto"><table><thead><tr><th>Id</th><th>Documento</th><th>Nombre</th><th>Carga de nota</th><th>Ausente</th><th>Observación</th></tr></thead><tbody>${filas}</tbody></table></div><button class="btn btn-success" style="margin-top:12px" onclick="luaBolNotasGrabar()">Grabar</button>`:'<div class="empty-msg">No hay alumnos cursando en la división.</div>');
}
function luaBolNotasGrabar(){
  const c=luaF.bnC, m=luaF.bnM, p=parseInt(luaF.bnP), y=luaAnio(); if(luaCerrada(c,String(p),y)){ alert('Notas cerradas.'); return; }
  document.querySelectorAll('.lua-bn-n').forEach(sel=>{
    const id=Number(sel.dataset.al), v=sel.value, aus=document.querySelector(`.lua-bn-a[data-al="${id}"]`).checked, obs=document.querySelector(`.lua-bn-o[data-al="${id}"]`).value;
    const ex=DB.notas.find(x=>x.alumnoId===id&&x.materia===m&&x.bimestre===p);
    if(v==='X'){ if(ex) DB.notas=DB.notas.filter(x=>x!==ex); return; }
    if(v===''&&!aus&&!obs){ return; }
    if(ex){ if(v!=='') ex.nota=parseInt(v); ex.ausente=aus; ex.obs=obs; ex.anio=y; }
    else DB.notas.push({id:luaId(),alumnoId:id,materia:m,bimestre:p,nota:v===''?0:parseInt(v),ausente:aus,obs,anio:y});
  });
  luaGuardar('Notas grabadas correctamente.');
}
function luaBolCierre(){
  const y=luaAnio();
  const rows=DB.cursos.flatMap(c=>[1,2,3].map(p=>{ const cerr=luaCerrada(c.nombre,String(p),y); const n=DB.alumnos.filter(a=>a.curso===c.nombre&&luaCursando(a)).length;
    return `<tr><td>${luaEsc(c.nombre)}</td><td>${p}° Trimestre</td><td>${n}</td><td style="font-weight:700;color:${cerr?'#166534':'#991b1b'}">${cerr?'Sí':'No'}</td><td><button class="btn btn-ghost btn-sm" onclick="luaCerrarNotas('${luaEsc(c.nombre)}','${p}')">${cerr?'🔓 Abrir':'🔒 Cerrar'} notas de la división</button></td></tr>`; }));
  return luaNota('Una vez cerradas las notas, los docentes no podrán modificar las ya cargadas y los tutores podrán visualizarlas.')
   +luaCard(`Cierre de notas por divisiones correspondiente al año ${y}`,`<table><thead><tr><th>División</th><th>Período</th><th>Cant. alumnos</th><th>Están cerradas las notas?</th><th></th></tr></thead><tbody>${rows.join('')}</tbody></table>`);
}
function luaCerrarNotas(curso,p){
  const y=luaAnio(); let r=DB.cierreNotas.find(c=>c.curso===curso&&c.periodo===p&&c.anio===y);
  if(!r){ r={id:luaId(),curso,periodo:p,anio:y,cerrada:false}; DB.cierreNotas.push(r); }
  r.cerrada=!r.cerrada; luaGuardar(r.cerrada?'Notas cerradas correctamente.':'Notas reabiertas.');
}
// Períodos evaluatorios: 1-3 = trimestres, 11 = Diciembre, 12 = Marzo (recuperatorios)
const LUA_PERIODOS=[['1','1° Trimestre'],['2','2° Trimestre'],['3','3° Trimestre'],['11','Diciembre'],['12','Marzo']];
function luaPromedio(a,materia){
  const get=p=>DB.notas.find(n=>n.alumnoId===a.id&&n.materia===materia&&n.bimestre===p);
  const ns=[1,2,3].map(get), dic=get(11), mar=get(12);
  const v=ns.filter(n=>n&&n.nota).map(n=>n.nota);
  const finalN=v.length?v.reduce((x,y)=>x+y,0)/v.length:null;
  const completo=v.length===3;
  let defin=null;
  if(completo){
    if(finalN>=6) defin=finalN;
    else if(dic&&dic.nota>=6) defin=dic.nota;
    else if(mar&&mar.nota>=6) defin=mar.nota;
  }
  return {ns,dic,mar,final:finalN==null?'':finalN.toFixed(2),finalN,completo,defin,definTxt:defin==null?'':(Number.isInteger(defin)?String(defin):defin.toFixed(2))};
}
function luaTrimestreDeFecha(f){ const m=parseInt(String(f).slice(5,7)); return m>=9?3:m>=6?2:1; }
function luaLibretaHTML(a){
  const inst=luaInstNombre(), cfg=DB.configBoletin[0], y=luaAnio();
  const c=DB.cursos.find(x=>x.nombre===a.curso)||{};
  const ap=luaApeNom(a);
  const mats=[...new Set(DB.notas.filter(n=>n.alumnoId===a.id&&!n.cicloAnterior).map(n=>n.materia))].sort((p,q)=>p.localeCompare(q));
  const col=n=>n!=null&&n!==''&&Number(n)<6?'color:#b91c1c;font-weight:700':'font-weight:600';
  const cel=n=>n?(n.nota?`<span style="${col(n.nota)}">${n.nota}</span>`:(n.ausente?'Aus.':'')):'';
  const obs=n=>n&&n.obs?luaEsc(n.obs):'';
  let aprob=0, desap=0, incompl=0;
  const filas=mats.map(m=>{ const r=luaPromedio(a,m);
    if(!r.completo) incompl++; else if(r.defin!=null) aprob++; else desap++;
    return `<tr><td class="l">${luaEsc(m)}</td>${r.ns.map(n=>`<td>${cel(n)}</td><td class="o">${obs(n)}</td>`).join('')}
      <td style="${col(r.final)}">${r.final}</td><td>${cel(r.dic)}</td><td>${cel(r.mar)}</td>
      <td class="d" style="${col(r.definTxt||r.final)}">${r.definTxt}</td></tr>`; }).join('');
  const dias=DB.diasClase.find(d=>d.anio===y)||{};
  const faltas=[0,0,0,0]; DB.asistencias.filter(x=>x.alumnoId===a.id&&x.estado==='ausente'&&x.estadoInasistencia!=='Anulada'&&String(x.fecha).startsWith(String(y))).forEach(x=>{ const q=x.cantidad==null?1:x.cantidad; faltas[luaTrimestreDeFecha(x.fecha)-1]+=q; });
  const adeu=DB.materiasAdeudadas.filter(x=>x.alumnoId===a.id&&!x.aprobada);
  const extras=cfg.extras.filter(e=>e.curso===a.curso);
  const condicion=!mats.length?'Sin calificaciones cargadas':incompl?'En curso (faltan calificaciones)':desap?`Con ${desap} asignatura${desap>1?'s':''} a recuperar`:'Aprobó todas las asignaturas';
  const condColor=!mats.length||incompl?'#475569':desap?'#b91c1c':'#166534';
  const meses=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre']; const hoy=new Date();
  return `<div class="lib">
   <div class="lib-head">
     <div class="lib-escudo">ER</div>
     <div style="flex:1;text-align:center"><div style="font-size:11px;letter-spacing:1px">PROVINCIA DE ENTRE RÍOS</div><div style="font-size:11px">CONSEJO GENERAL DE EDUCACIÓN</div><div style="font-size:19px;font-weight:800;margin-top:4px;letter-spacing:.5px">LIBRETA DE CALIFICACIONES</div><div style="font-size:11px">Nivel Secundario · Ciclo lectivo ${y}</div></div>
     <div style="width:60px"></div>
   </div>
   <table class="lib-datos"><tr>
     <td><span>Establecimiento</span><strong>${luaEsc(inst.nombre)}</strong></td><td><span>CUE</span><strong>${luaEsc(inst.cue||'—')}</strong></td><td><span>Localidad</span><strong>${luaEsc(inst.localidad||'')}</strong></td></tr><tr>
     <td><span>Apellido y nombre</span><strong>${luaEsc(ap.ape)}${ap.nom?', '+luaEsc(ap.nom):''}</strong></td><td><span>Documento</span><strong>${luaEsc(a.dni||'—')}</strong></td><td><span>Curso / turno</span><strong>${luaEsc(a.curso||'—')}${c.turno&&!(a.curso||'').includes(c.turno)?' · '+luaEsc(c.turno):''}</strong></td></tr></table>
   <table class="lib-notas"><thead>
     <tr><th rowspan="2" class="l">Asignatura</th><th colspan="2">1er. Trimestre</th><th colspan="2">2do. Trimestre</th><th colspan="2">3er. Trimestre</th><th rowspan="2">Calif.<br>final</th><th colspan="2">Evaluación</th><th rowspan="2">Calif.<br>definitiva</th></tr>
     <tr><th>Nota</th><th>Obs.</th><th>Nota</th><th>Obs.</th><th>Nota</th><th>Obs.</th><th>Diciembre</th><th>Marzo</th></tr></thead>
     <tbody>${filas||'<tr><td colspan="11" style="padding:18px;color:#64748b">Sin calificaciones cargadas</td></tr>'}</tbody></table>
   ${extras.length?`<div class="lib-nota">Espacios extracurriculares: ${extras.map(e=>luaEsc(e.materia)).join(', ')}</div>`:''}
   <div class="lib-pie">
     <table class="lib-asis"><thead><tr><th class="l">Asistencia</th><th>1er. Trim.</th><th>2do. Trim.</th><th>3er. Trim.</th><th>Total</th></tr></thead><tbody>
       <tr><td class="l">Días de clase</td><td>${dias.p1||'—'}</td><td>${dias.p2||'—'}</td><td>${dias.p3||'—'}</td><td>${(dias.p1||0)+(dias.p2||0)+(dias.p3||0)||'—'}</td></tr>
       <tr><td class="l">Inasistencias</td><td>${faltas[0]}</td><td>${faltas[1]}</td><td>${faltas[2]}</td><td>${faltas[0]+faltas[1]+faltas[2]}</td></tr></tbody></table>
     <div class="lib-cond"><div><span>Condición</span><strong style="color:${condColor}">${condicion}</strong></div>
       ${adeu.length?`<div><span>Materias adeudadas</span><strong>${adeu.map(x=>luaEsc(x.materia)+' ('+x.anio+')').join(', ')}</strong></div>`:''}
       ${cfg.conceptos?`<div><span>Concepto</span><strong>______________________________</strong></div>`:''}</div>
   </div>
   ${cfg.observaciones?`<div class="lib-obs"><span>Observaciones</span><div></div><div></div></div>`:''}
   <div class="lib-firmas"><div>Director/a</div><div>Docente a cargo</div><div>Padre / madre / tutor</div></div>
   <div class="lib-fecha">${luaEsc(inst.localidad||'')}, ${hoy.getDate()} de ${meses[hoy.getMonth()]} de ${hoy.getFullYear()}</div>
  </div>`;
}
const LUA_LIB_CSS=`
.lib{font-family:Arial,Helvetica,sans-serif;color:#111;max-width:900px;margin:0 auto 24px;padding:6px 4px;page-break-after:always;break-after:page}
.lib:last-child{page-break-after:auto;break-after:auto}
.lib-head{display:flex;align-items:center;gap:12px;border-bottom:3px double #1a3a5c;padding-bottom:10px;margin-bottom:12px}
.lib-escudo{width:56px;height:56px;border-radius:50%;background:#111;color:#fff;font-weight:900;font-size:20px;display:flex;align-items:center;justify-content:center}
.lib table{border-collapse:collapse;width:100%}
.lib th,.lib td{border:1px solid #6b7280;padding:5px 6px;font-size:12px;text-align:center}
.lib th{background:#e8eef5;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.lib .l{text-align:left}
.lib td.o{font-size:10px;color:#475569;min-width:34px}
.lib td.d{background:#f1f5f9;font-weight:800;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.lib-datos{margin-bottom:12px}
.lib-datos td{text-align:left;background:#f8fafc;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.lib-datos span{display:block;font-size:9.5px;color:#64748b;text-transform:uppercase;letter-spacing:.4px}
.lib-datos strong{font-size:13px}
.lib-nota{font-size:11px;color:#475569;margin:6px 0 0}
.lib-pie{display:flex;gap:14px;margin-top:14px;align-items:flex-start}
.lib-asis{width:52%!important}
.lib-cond{flex:1;border:1px solid #6b7280;padding:8px 10px;font-size:12px}
.lib-cond div{margin-bottom:6px}.lib-cond span{display:block;font-size:9.5px;color:#64748b;text-transform:uppercase}
.lib-obs{margin-top:12px;border:1px solid #6b7280;padding:6px 10px;font-size:10px;color:#64748b;text-transform:uppercase}
.lib-obs div{border-bottom:1px solid #cbd5e1;height:22px}
.lib-firmas{display:flex;justify-content:space-around;margin-top:52px}
.lib-firmas div{border-top:1px solid #111;padding-top:5px;width:28%;text-align:center;font-size:11px}
.lib-fecha{text-align:right;font-size:11px;color:#475569;margin-top:16px}
`;
function luaBolLibreta(){
  const c=luaF.lbC||'';
  let html=luaCard('Libreta de calificaciones',formGroup('División',luaSel('lua-lb-c',luaCursoOpts(c),c,"luaSet('lbC',this.value)")));
  if(!c) return html;
  const al=DB.alumnos.filter(a=>a.curso===c&&luaCursando(a));
  return html+luaCard(`Boletines — ${luaEsc(c)} — ${luaAnio()}`,al.length?`<table><thead><tr><th><input type="checkbox" title="Seleccionar todos" onchange="document.querySelectorAll('.lua-lb').forEach(x=>x.checked=this.checked)"></th><th>Id</th><th>Documento</th><th>Alumno</th><th></th></tr></thead><tbody>${al.map(a=>`<tr><td><input type="checkbox" class="lua-lb" value="${a.id}"></td><td>${a.id%100000}</td><td>${luaEsc(a.dni)}</td><td>${luaEsc(a.nombre)}</td><td><button class="btn btn-ghost btn-sm" onclick="luaLibretaVer([${a.id}])">👁️ Ver / imprimir</button></td></tr>`).join('')}</tbody></table><button class="btn btn-primary" style="margin-top:12px" onclick="luaImprimeBoletines()">🖨️ Imprimir seleccionados</button>`:'<div class="empty-msg">Sin alumnos.</div>');
}
function luaLibretaVer(ids){
  const html=ids.map(id=>luaLibretaHTML(DB.alumnos.find(a=>a.id===id))).join('');
  luaImprimir('Libreta de calificaciones'+(ids.length>1?' ('+ids.length+' alumnos)':''),html,{css:LUA_LIB_CSS,orient:'landscape'});
}
function luaImprimeBoletines(){
  const ids=luaChecked('lua-lb').map(Number); if(!ids.length){ alert('Tildá al menos un alumno (o usá «Ver / imprimir» en la fila).'); return; }
  luaLibretaVer(ids);
}
function luaBolConsulta(){
  const fc=luaF.qc||'', fd=luaF.qd||'', fa=(luaF.qa||'').toLowerCase();
  const filas=[];
  DB.alumnos.forEach(a=>{ if(fc&&a.curso!==fc) return; if(fd&&!luaNorm(a.dni).includes(luaNorm(fd))) return; if(fa&&!a.nombre.toLowerCase().includes(fa)) return;
    [...new Set(DB.notas.filter(n=>n.alumnoId===a.id).map(n=>n.materia))].forEach(m=>{ const r=luaPromedio(a,m);
      filas.push(`<tr><td>${luaEsc(a.curso||'')}</td><td>${luaEsc(a.dni||'')}</td><td>${luaEsc(a.nombre)}</td><td>${luaAnio()}</td><td>${luaEsc(m)}</td>${r.ns.map(n=>`<td>${n?(n.nota||(n.ausente?'Aus.':'')):''}</td>`).join('')}</tr>`); }); });
  return luaCard('Consulta de notas',`<div class="form-grid-3" style="margin-bottom:12px">
    ${luaSel('lua-qc',luaCursoOpts(fc,'Todos los cursos'),fc,"luaSet('qc',this.value)")}
    <input class="form-input" placeholder="DNI" value="${luaEsc(luaF.qd||'')}" onchange="luaSet('qd',this.value)">
    <input class="form-input" placeholder="Alumno" value="${luaEsc(luaF.qa||'')}" onchange="luaSet('qa',this.value)"></div>`
    +(filas.length?`<div style="overflow-x:auto"><table><thead><tr><th>Curso</th><th>Documento</th><th>Alumno</th><th>Año</th><th>Asignatura</th><th>Nota 1er Trim.</th><th>2do Trim.</th><th>3er Trim.</th></tr></thead><tbody>${filas.join('')}</tbody></table></div>`:'<div class="empty-msg">Sin notas para mostrar.</div>'));
}
function luaBolAdeudadas(){
  const sub=luaF.adSub||'nueva';
  const tabs=`<div class="tabs" style="margin-bottom:14px">${[['nueva','Nuevas Materias Adeudadas'],['act','Actualización de Materias Adeudadas'],['cons','Consulta de Materias Adeudadas']].map(([i,l])=>`<button class="tab-btn${sub===i?' active':''}" onclick="luaSet('adSub','${i}')">${l}</button>`).join('')}</div>`;
  if(sub==='nueva'){
    const c=luaF.adC||'', m=luaF.adM||'';
    let h=luaCard('Carga de materias adeudadas',`<div class="form-grid-3">${formGroup('División',luaSel('lua-ad-c',luaCursoOpts(c),c,"luaSet('adC',this.value)"))}${formGroup('Asignatura',luaSel('lua-ad-m',luaOpts(luaMateriasCurso(),m,'Seleccione'),m,"luaSet('adM',this.value)"))}${formGroup('Año lectivo',`<input class="form-input" value="${luaAnio()-1}" id="lua-ad-y">`)}</div>`);
    if(c&&m){ const al=DB.alumnos.filter(a=>a.curso===c); h+=luaCard(`Marque los alumnos que ADEUDAN: ${luaEsc(m)} de ${luaEsc(c)}`,al.length?`<table><thead><tr><th></th><th>Id</th><th>Documento</th><th>Nombre</th></tr></thead><tbody>${al.map(a=>`<tr><td><input type="checkbox" class="lua-ad" value="${a.id}"${DB.materiasAdeudadas.some(x=>x.alumnoId===a.id&&x.materia===m&&!x.aprobada)?' checked disabled':''}></td><td>${a.id%100000}</td><td>${luaEsc(a.dni)}</td><td>${luaEsc(a.nombre)}</td></tr>`).join('')}</tbody></table><button class="btn btn-success" style="margin-top:12px" onclick="luaAdGrabar()">Grabar</button>`:'<div class="empty-msg">Sin alumnos.</div>'); }
    return tabs+h;
  }
  if(sub==='act'){
    const l=DB.materiasAdeudadas;
    return tabs+luaCard('Actualización de materias adeudadas (cuando el estudiante aprueba la materia)',l.length?`<table><thead><tr><th>Alumno</th><th>Curso</th><th>Año</th><th>Asignatura</th><th>Fecha de aprobación</th><th>Nota</th><th></th></tr></thead><tbody>${l.map(x=>{const a=DB.alumnos.find(y=>y.id===x.alumnoId)||{nombre:'—'};return `<tr><td>${luaEsc(a.nombre)}</td><td>${luaEsc(x.curso)}</td><td>${x.anio}</td><td>${luaEsc(x.materia)}</td><td><input type="date" class="form-input" id="lua-ad-f-${x.id}" value="${x.fechaAprob||''}"></td><td><input type="number" min="1" max="10" class="form-input" style="width:80px" id="lua-ad-n-${x.id}" value="${x.nota||''}"></td><td style="white-space:nowrap"><button class="btn btn-success btn-sm" onclick="luaAdActualizar(${x.id})">Grabar</button> <button class="btn btn-danger btn-sm" onclick="luaAdEliminar(${x.id})">Eliminar</button></td></tr>`;}).join('')}</tbody></table>`:'<div class="empty-msg">No hay materias adeudadas cargadas.</div>');
  }
  const l=DB.materiasAdeudadas;
  return tabs+luaCard('Consulta de materias adeudadas',l.length?`<table><thead><tr><th>Alumno</th><th>Curso</th><th>Asignatura</th><th>Año</th><th>Estado</th></tr></thead><tbody>${l.map(x=>{const a=DB.alumnos.find(y=>y.id===x.alumnoId)||{nombre:'—'};return `<tr><td>${luaEsc(a.nombre)}</td><td>${luaEsc(x.curso)}</td><td>${luaEsc(x.materia)}</td><td>${x.anio}</td><td style="font-weight:700;color:${x.aprobada?'#166534':'#991b1b'}">${x.aprobada?'Aprobada '+fmtDate(x.fechaAprob)+(x.nota?' ('+x.nota+')':''):'Adeuda'}</td></tr>`;}).join('')}</tbody></table>`:'<div class="empty-msg">Sin materias adeudadas.</div>');
}
function luaAdGrabar(){
  const ids=luaChecked('lua-ad').map(Number); if(!ids.length){ alert('Tildá los alumnos.'); return; }
  const y=parseInt(luaGet('lua-ad-y'))||luaAnio()-1;
  ids.forEach(id=>DB.materiasAdeudadas.push({id:luaId(),alumnoId:id,curso:luaF.adC,materia:luaF.adM,anio:y,aprobada:false,fechaAprob:'',nota:''}));
  luaGuardar('Materias adeudadas registradas. Quedarán visibles en la libreta.');
}
function luaAdActualizar(id){
  const x=DB.materiasAdeudadas.find(m=>m.id===id), f=luaGet('lua-ad-f-'+id), n=luaGet('lua-ad-n-'+id);
  if(!f||!n){ alert('Indicá la fecha en que aprobó la asignatura y la nota.'); return; }
  x.aprobada=true; x.fechaAprob=f; x.nota=parseInt(n); luaGuardar('Materia adeudada actualizada.');
}
function luaAdEliminar(id){ if(!confirm('¿Eliminar este registro?')) return; DB.materiasAdeudadas=DB.materiasAdeudadas.filter(m=>m.id!==id); luaGuardar('Registro eliminado.'); }

function luaBolHerr(){
  const cfg=DB.configBoletin[0], y=luaAnio();
  const dc=DB.diasClase.find(d=>d.anio===y)||{p1:'',p2:'',p3:''};
  return luaCard('Asignaturas extracurriculares (fuera del plan de estudio)',`<div class="form-grid-3">${formGroup('Curso / división',`<select class="form-input" id="lua-ex-c">${luaCursoOpts('')}</select>`)}${formGroup('Asignatura',`<input class="form-input" id="lua-ex-m">`)}<div style="align-self:end"><button class="btn btn-success btn-sm" onclick="luaExtraAdd()">➕ Agregar</button></div></div>`
      +(cfg.extras.length?`<table style="margin-top:10px"><thead><tr><th>Curso</th><th>Asignatura</th><th>Vigente</th><th></th></tr></thead><tbody>${cfg.extras.map((e,i)=>`<tr><td>${luaEsc(e.curso)}</td><td>${luaEsc(e.materia)}</td><td>S</td><td><button class="btn btn-danger btn-sm" onclick="luaExtraDel(${i})">Quitar</button></td></tr>`).join('')}</tbody></table>`:''))
   +luaCard('Definiciones generales (impresión del boletín)',`<label style="display:block;margin-bottom:8px"><input type="checkbox" id="lua-df-o"${cfg.observaciones?' checked':''}> Incluir observaciones al final del boletín</label><label style="display:block;margin-bottom:10px"><input type="checkbox" id="lua-df-c"${cfg.conceptos?' checked':''}> Incluir conceptos en el boletín</label><button class="btn btn-success btn-sm" onclick="luaDefGuardar()">Guardar</button>`)
   +luaCard('Días de clase por cada año lectivo',`<div class="form-grid-3">${formGroup('Año lectivo',`<input class="form-input" id="lua-dc-y" value="${y}">`)}${formGroup('Días de clase (período 1)',`<input class="form-input" type="number" id="lua-dc-1" value="${dc.p1}">`)}${formGroup('Días de clase (período 2)',`<input class="form-input" type="number" id="lua-dc-2" value="${dc.p2}">`)}${formGroup('Días de clase (período 3)',`<input class="form-input" type="number" id="lua-dc-3" value="${dc.p3}">`)}</div><button class="btn btn-success btn-sm" onclick="luaDiasGuardar()">Guardar</button>`)
   +luaCard('Autorización a docentes para boletines (carga de notas finales)',DB.docentes.length?`<table><thead><tr><th>Agente</th><th>Autorizado</th><th></th></tr></thead><tbody>${DB.docentes.map(d=>`<tr><td>${luaEsc(d.nombre)}</td><td style="font-weight:700;color:${d.autorizaBoletin!==false?'#166534':'#991b1b'}">${d.autorizaBoletin!==false?'SÍ':'NO'}</td><td><button class="btn btn-ghost btn-sm" onclick="luaAutorizar(${d.id})">${d.autorizaBoletin!==false?'Quitar autorización':'Autorizar'}</button></td></tr>`).join('')}</tbody></table>`:'<div class="empty-msg">Sin docentes.</div>')
   +luaCard('Carga de notas del ciclo anterior (años anteriores no ingresados en tiempo y forma)',`<div class="form-grid-3">${formGroup('Nro. de documento del alumno',`<input class="form-input" id="lua-ca-d">`)}${formGroup('División',`<input class="form-input" id="lua-ca-c" placeholder="ej. 2°A">`)}${formGroup('Asignatura',`<input class="form-input" id="lua-ca-m">`)}${formGroup('Período evaluatorio',`<select class="form-input" id="lua-ca-p">${luaOpts(['1','2','3'],'')}</select>`)}${formGroup('Año lectivo',`<input class="form-input" type="number" id="lua-ca-y" value="${y-1}">`)}${formGroup('Nota',`<input class="form-input" type="number" min="1" max="10" id="lua-ca-n">`)}</div><button class="btn btn-success btn-sm" onclick="luaCicloAnterior()">Grabar</button>`);
}
function luaExtraAdd(){ const c=luaGet('lua-ex-c'), m=luaGet('lua-ex-m').trim(); if(!c||!m){ alert('Elegí curso e ingresá la asignatura.'); return; } DB.configBoletin[0].extras.push({curso:c,materia:m}); luaGuardar('Asignatura extracurricular agregada.'); }
function luaExtraDel(i){ DB.configBoletin[0].extras.splice(i,1); luaGuardar(); }
function luaDefGuardar(){ const c=DB.configBoletin[0]; c.observaciones=document.getElementById('lua-df-o').checked; c.conceptos=document.getElementById('lua-df-c').checked; luaGuardar('Definiciones guardadas.'); }
function luaDiasGuardar(){ const y=parseInt(luaGet('lua-dc-y')); if(!y){ alert('Año lectivo requerido.'); return; } let r=DB.diasClase.find(d=>d.anio===y); if(!r){ r={id:luaId(),anio:y}; DB.diasClase.push(r); } r.p1=parseInt(luaGet('lua-dc-1'))||0; r.p2=parseInt(luaGet('lua-dc-2'))||0; r.p3=parseInt(luaGet('lua-dc-3'))||0; luaGuardar('Días de clase guardados.'); }
function luaAutorizar(id){ const d=DB.docentes.find(x=>x.id===id); d.autorizaBoletin=(d.autorizaBoletin===false); luaGuardar(d.autorizaBoletin?'Se le AGREGÓ al AGENTE el permiso de cargar Notas en el Boletín':'Se le QUITÓ al AGENTE el permiso de cargar Notas en el Boletín'); }
function luaCicloAnterior(){
  const a=DB.alumnos.find(x=>luaNorm(x.dni)===luaNorm(luaGet('lua-ca-d'))), m=luaGet('lua-ca-m').trim(), p=parseInt(luaGet('lua-ca-p')), y=parseInt(luaGet('lua-ca-y')), n=parseInt(luaGet('lua-ca-n'));
  if(!a){ alert('No se encontró un alumno con ese documento.'); return; } if(!m||!p||!y||!(n>=1&&n<=10)){ alert('Completá todos los datos (nota de 1 a 10).'); return; }
  const ex=DB.notas.find(x=>x.alumnoId===a.id&&x.materia===m&&x.bimestre===p&&x.anio===y);
  if(ex) ex.nota=n; else DB.notas.push({id:luaId(),alumnoId:a.id,materia:m,bimestre:p,nota:n,anio:y,cicloAnterior:true});
  luaGuardar('Nota del ciclo anterior grabada para '+a.nombre+'.');
}

// ── 10. INASISTENCIAS ───────────────────────────────────────────────
function luaFaltas(a){ return DB.asistencias.filter(x=>x.alumnoId===a.id&&x.estado==='ausente'&&x.estadoInasistencia!=='Anulada').reduce((s,x)=>s+(x.cantidad==null?1:x.cantidad),0); }
function luaInasist(){
  const sub=luaSub.inasist;
  const tabs=luaSubTabs('inasist',[['carga','Carga de inasistencias'],['modif','Modificación de inasistencias'],['consulta','Consulta de inasistencias']]);
  if(sub==='carga'){
    const c=luaF.iaC||'', f=luaF.iaF||luaHoy();
    let h=luaCard('Carga de inasistencias',`<div class="form-grid-3">${formGroup('División',luaSel('lua-ia-c',luaCursoOpts(c),c,"luaSet('iaC',this.value)"),true)}${formGroup('Fecha de la inasistencia',`<input type="date" class="form-input" id="lua-ia-f" value="${f}" onchange="luaSet('iaF',this.value)">`,true)}${formGroup('Año lectivo',`<input class="form-input" readonly value="${luaAnio()}">`)}</div>`);
    if(!c) return tabs+h;
    const al=DB.alumnos.filter(a=>a.curso===c&&luaCursando(a));
    return tabs+h+luaCard(`Alumnos de ${luaEsc(c)} — ${fmtDate(f)}`,al.length?`<table><thead><tr><th>Alumno</th><th>Tipo de inasistencia</th><th>Cantidad de faltas</th></tr></thead><tbody>${al.map(a=>{const ya=DB.asistencias.find(x=>x.alumnoId===a.id&&x.fecha===f&&x.estado==='ausente');return `<tr><td>${luaEsc(a.nombre)}</td><td><select class="form-input lua-ia-t" data-al="${a.id}">${luaOpts(['','Falta','Llegada tarde','Retiro anticipado'],ya?(ya.tipo||'Falta'):'')}</select></td><td><select class="form-input lua-ia-q" data-al="${a.id}" style="width:90px">${[1,0.5,0.25,2].map(q=>`<option value="${q}"${ya&&ya.cantidad===q?' selected':''}>${q}</option>`).join('')}</select></td></tr>`;}).join('')}</tbody></table><button class="btn btn-success" style="margin-top:12px" onclick="luaIaGrabar()">Grabar</button>`:'<div class="empty-msg">Sin alumnos.</div>');
  }
  if(sub==='modif'){
    const id=Number(luaF.imA)||0, a=DB.alumnos.find(x=>x.id===id);
    let h=luaCard('Modificación de inasistencias',formGroup('Alumno',luaSel('lua-im-a',`<option value="">— Seleccioná —</option>`+DB.alumnos.map(x=>`<option value="${x.id}"${x.id===id?' selected':''}>${luaEsc(x.nombre)} — ${luaEsc(x.curso||'')}</option>`).join(''),'',"luaSet('imA',this.value)")));
    if(!a) return tabs+h;
    const l=DB.asistencias.filter(x=>x.alumnoId===id&&x.estado==='ausente').sort((x,y)=>y.fecha.localeCompare(x.fecha));
    return tabs+h+luaCard(`Inasistencias de ${luaEsc(a.nombre)}`,l.length?l.map(x=>`<div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px;margin-bottom:8px"><div class="form-grid-3">
      ${formGroup('Fecha',`<input type="date" class="form-input" id="lua-im-f-${x.id}" value="${x.fecha}">`)}
      ${formGroup('Tipo',`<select class="form-input" id="lua-im-t-${x.id}">${luaOpts(['Falta','Llegada tarde','Retiro anticipado'],x.tipo||'Falta')}</select>`)}
      ${formGroup('Cantidad de falta',`<select class="form-input" id="lua-im-q-${x.id}">${[1,0.5,0.25,2].map(q=>`<option value="${q}"${(x.cantidad==null?1:x.cantidad)===q?' selected':''}>${q}</option>`).join('')}<option value="ELIMINAR">ELIMINAR la Falta</option></select>`)}
      ${formGroup('Estado',`<select class="form-input" id="lua-im-e-${x.id}">${luaOpts(['Efectiva','Anulada'],x.estadoInasistencia||'Efectiva')}</select>`)}
      ${formGroup('¿Está justificada?',`<select class="form-input" id="lua-im-j-${x.id}">${luaOpts(['NO','SI'],x.justificada?'SI':'NO')}</select>`)}
      ${formGroup('Justificación',`<input class="form-input" id="lua-im-m-${x.id}" value="${luaEsc(x.justificacion||'')}">`)}</div>
      <button class="btn btn-success btn-sm" onclick="luaImGrabar(${x.id})">Grabar</button></div>`).join(''):'<div class="empty-msg">El alumno no tiene inasistencias.</div>');
  }
  const l=DB.alumnos.map(a=>({a,n:luaFaltas(a)})).filter(x=>x.n>0).sort((x,y)=>y.n-x.n);
  return tabs+luaCard('Consulta de inasistencias — cantidad de faltas por estudiante',l.length?l.map(({a,n})=>{const det=DB.asistencias.filter(x=>x.alumnoId===a.id&&x.estado==='ausente').sort((x,y)=>y.fecha.localeCompare(x.fecha));
    return `<details style="border-bottom:1px solid #f1f5f9;padding:7px 0"><summary style="cursor:pointer;font-size:13px"><strong>${luaEsc(a.nombre)}</strong> · ${luaEsc(a.curso||'')} · <span style="font-weight:800;color:#991b1b">${n} falta${n!==1?'s':''}</span></summary><table style="margin-top:6px"><thead><tr><th>Fecha</th><th>Tipo</th><th>Cantidad</th><th>Justificada</th><th>Estado</th></tr></thead><tbody>${det.map(x=>`<tr><td>${fmtDate(x.fecha)}</td><td>${luaEsc(x.tipo||'Falta')}</td><td>${x.cantidad==null?1:x.cantidad}</td><td>${x.justificada?'SI':'NO'}</td><td>${luaEsc(x.estadoInasistencia||'Efectiva')}</td></tr>`).join('')}</tbody></table></details>`;}).join(''):'<div class="empty-msg">No hay inasistencias cargadas.</div>');
}
function luaIaGrabar(){
  const f=luaF.iaF||luaHoy(); let n=0;
  document.querySelectorAll('.lua-ia-t').forEach(s=>{ const id=Number(s.dataset.al), t=s.value; const q=parseFloat(document.querySelector(`.lua-ia-q[data-al="${id}"]`).value);
    const ex=DB.asistencias.find(x=>x.alumnoId===id&&x.fecha===f);
    if(!t){ if(ex&&ex.origen==='LUA'){ DB.asistencias=DB.asistencias.filter(x=>x!==ex); } return; }
    if(ex){ ex.estado='ausente'; ex.tipo=t; ex.cantidad=q; ex.origen='LUA'; ex.estadoInasistencia=ex.estadoInasistencia||'Efectiva'; }
    else DB.asistencias.push({id:luaId(),alumnoId:id,fecha:f,estado:'ausente',tipo:t,cantidad:q,justificada:false,justificacion:'',estadoInasistencia:'Efectiva',origen:'LUA'});
    n++; });
  luaGuardar(n+' inasistencia(s) grabadas.');
}
function luaImGrabar(id){
  const x=DB.asistencias.find(a=>a.id===id); if(!x) return;
  const q=luaGet('lua-im-q-'+id);
  if(q==='ELIMINAR'){ if(!confirm('¿Eliminar la falta?')) return; DB.asistencias=DB.asistencias.filter(a=>a.id!==id); luaGuardar('Falta eliminada.'); return; }
  x.fecha=luaGet('lua-im-f-'+id)||x.fecha; x.tipo=luaGet('lua-im-t-'+id); x.cantidad=parseFloat(q); x.estadoInasistencia=luaGet('lua-im-e-'+id); x.justificada=luaGet('lua-im-j-'+id)==='SI'; x.justificacion=luaGet('lua-im-m-'+id);
  luaGuardar('Inasistencia modificada.');
}

// ── 11. SERVICIOS ESCOLARES ─────────────────────────────────────────
function luaServicios(){
  const id=Number(luaF.svA)||0, a=DB.alumnos.find(x=>x.id===id), cat=luaF.svC||'Servicio extraordinario';
  let h=luaNota('Servicios extraordinarios (apoyo escolar, asistencia psicopedagógica, copa de leche), entrevistas con tutores, becas y préstamos, y transporte escolar.')
   +luaCard('Servicios escolares del alumno',formGroup('Alumno',luaSel('lua-sv-a',`<option value="">— Seleccioná —</option>`+DB.alumnos.map(x=>`<option value="${x.id}"${x.id===id?' selected':''}>${luaEsc(x.nombre)} — ${luaEsc(x.curso||'')}</option>`).join(''),'',"luaSet('svA',this.value)")));
  if(!a) return h;
  const lst=DB.serviciosAlumno.filter(s=>s.alumnoId===id);
  const lbl={ 'Servicio extraordinario':['Tipo de servicio','Sub-organización / lugar'], 'Entrevista':['Motivo de la entrevista','Con quién / resultado'], 'Beca / Préstamo':['Tipo de beca o préstamo','Monto y cuenta bancaria'], 'Transporte':['Tipo de transporte','Recorrido / empresa'] }[cat];
  h+=luaCard(`Cargados para ${luaEsc(a.nombre)}`,lst.length?`<table><thead><tr><th>Categoría</th><th>Descripción</th><th>Detalle</th><th>Desde</th><th>Hasta</th><th>Observaciones</th><th></th></tr></thead><tbody>${lst.map(s=>`<tr><td>${luaEsc(s.categoria)}</td><td>${luaEsc(s.tipo)}</td><td>${luaEsc(s.detalle||'')}</td><td>${fmtDate(s.desde)}</td><td>${fmtDate(s.hasta)}</td><td>${luaEsc(s.obs||'')}</td><td><button class="btn btn-danger btn-sm" onclick="luaSvDel(${s.id})">Quitar</button></td></tr>`).join('')}</tbody></table>`:'<div class="empty-msg">Sin servicios cargados.</div>');
  h+=luaCard('Agregar',`<div class="form-grid-2">${formGroup('Categoría',luaSel('lua-sv-cat',luaOpts(['Servicio extraordinario','Entrevista','Beca / Préstamo','Transporte'],cat),'',"luaSet('svC',this.value)"))}
    ${formGroup(lbl[0],`<input class="form-input" id="lua-sv-t">`,true)}${formGroup(lbl[1],`<input class="form-input" id="lua-sv-d">`)}
    ${formGroup('Desde',`<input type="date" class="form-input" id="lua-sv-f1">`)}${formGroup('Hasta',`<input type="date" class="form-input" id="lua-sv-f2">`)}
    ${formGroup('Observaciones',`<input class="form-input" id="lua-sv-o">`)}</div><button class="btn btn-success btn-sm" onclick="luaSvAdd()">Guardar</button>`);
  return h;
}
function luaSvAdd(){
  const t=luaGet('lua-sv-t').trim(); if(!t){ alert('Completá el dato requerido.'); return; }
  DB.serviciosAlumno.push({id:luaId(),alumnoId:Number(luaF.svA),categoria:luaF.svC||'Servicio extraordinario',tipo:t,detalle:luaGet('lua-sv-d'),desde:luaGet('lua-sv-f1'),hasta:luaGet('lua-sv-f2'),obs:luaGet('lua-sv-o')});
  luaGuardar('Servicio escolar guardado.');
}
function luaSvDel(id){ if(!confirm('¿Quitar este registro?')) return; DB.serviciosAlumno=DB.serviciosAlumno.filter(s=>s.id!==id); luaGuardar(); }

// ── 12. CONSULTAS ───────────────────────────────────────────────────
function luaConsultas(){
  const sub=luaSub.consultas;
  const tabs=luaSubTabs('consultas',[['activos','Alumnos activos en el establecimiento'],['escuela','Alumnos por escuela'],['cursos','Cursos aprobados (histórico)'],['preinsc','Consulta de preinscripciones'],['estructura','Estructura organizacional']]);
  const fila=a=>{const m=luaMovActual(a);const c=DB.cursos.find(x=>x.nombre===a.curso)||{};return `<tr><td>${luaEsc(luaInstNombre().cue)}</td><td>${luaEsc(a.nombre)}</td><td>${luaEsc(a.dni||'')}</td><td>Secundario</td><td>${luaEsc(a.curso||'')}</td><td>${luaEsc(c.turno||'')}</td><td>${luaEsc(c.division||'')}</td><td>${m?m.anio:''}</td><td>${m?m.estado:a.estado}</td></tr>`;};
  const head='<thead><tr><th>CUE</th><th>Nombre</th><th>Documento</th><th>Nivel</th><th>Curso</th><th>Turno</th><th>División</th><th>Año</th><th>Estado actual</th></tr></thead>';
  if(sub==='activos'){ const l=DB.alumnos.filter(luaCursando); return tabs+luaCard('Alumnos activos por establecimiento ('+l.length+')',l.length?`<div style="overflow-x:auto"><table>${head}<tbody>${l.map(fila).join('')}</tbody></table></div>`:'<div class="empty-msg">Sin alumnos cursando.</div>'); }
  if(sub==='escuela'){ return tabs+luaCard('Todos los alumnos de la institución, incluyendo egresados ('+DB.alumnos.length+')',`<div style="overflow-x:auto"><table>${head}<tbody>${DB.alumnos.map(fila).join('')}</tbody></table></div>`); }
  if(sub==='cursos'){ const l=[...new Set(DB.movimientosAlumnos.map(m=>m.anio+'|'+m.curso))].sort().reverse();
    return tabs+luaCard('Cursos que tuvo la institución (actuales e históricos)',`<table><thead><tr><th>Año lectivo</th><th>Curso</th><th>Alumnos registrados</th></tr></thead><tbody>${l.map(k=>{const [y,c]=k.split('|');return `<tr><td>${y}</td><td>${luaEsc(c)}</td><td>${DB.movimientosAlumnos.filter(m=>String(m.anio)===y&&m.curso===c).length}</td></tr>`;}).join('')}</tbody></table>`); }
  if(sub==='preinsc'){ const l=DB.preinscripciones.filter(p=>p.estado==='En espera'); return tabs+luaCard('Pre-inscripciones pendientes',l.length?`<table><thead><tr><th>Documento</th><th>Alumno</th><th>Curso</th><th>Año</th><th>Estado</th></tr></thead><tbody>${l.map(p=>`<tr><td>${luaEsc(p.dni)}</td><td>${luaEsc(p.nombre)}</td><td>${luaEsc(p.curso)}</td><td>${p.anio}</td><td>${p.estado}</td></tr>`).join('')}</tbody></table>`:'<div class="empty-msg">No hay pre-inscripciones pendientes.</div>'); }
  const ag=c=>[...new Set(DB.designaciones.filter(d=>d.curso===c.nombre&&['activa','licencia'].includes(d.estado)).map(d=>{const dc=DB.docentes.find(x=>x.id===d.docenteId);return dc?dc.nombre+' ('+(d.materia||d.cargo||'')+')':null;}).filter(Boolean))];
  return tabs+luaCard('Estructura organizacional — alumnos y agentes por curso',DB.cursos.map(c=>{const al=DB.alumnos.filter(a=>a.curso===c.nombre&&luaCursando(a));const agt=ag(c);
    return `<details style="border-bottom:1px solid #f1f5f9;padding:8px 0"><summary style="cursor:pointer"><strong>${luaEsc(c.nombre)}</strong> · ${luaEsc(c.turno||'')} · ${al.length} alumno(s) · ${agt.length} agente(s)</summary><div style="margin:8px 0 0 14px;font-size:12.5px"><strong>Alumnos:</strong> ${al.map(a=>luaEsc(a.nombre)).join(', ')||'—'}<br><strong>Agentes:</strong> ${agt.map(luaEsc).join(', ')||'—'}</div></details>`;}).join(''));
}

// ── 13. CERTIFICADOS ────────────────────────────────────────────────
function luaCertificados(){
  const sub=luaSub.certificados;
  const tabs=luaSubTabs('certificados',[['constancia','Constancia de Alumno Regular'],['egreso','Certificado de Egreso']]);
  const l=sub==='constancia'?DB.alumnos.filter(luaCursando):DB.alumnos.filter(a=>a.estado==='egresado');
  return tabs+luaNota(sub==='constancia'?'Alumnos regulares: CURSANDO el actual ciclo lectivo en el establecimiento.':'Alumnos en estado EGRESADO: certificado de finalización de cursado.')
   +luaCard(sub==='constancia'?'Constancia de alumno regular':'Certificado de egreso',l.length?`<table><thead><tr><th>Documento</th><th>Alumno</th><th>Curso</th><th></th></tr></thead><tbody>${l.map(a=>`<tr><td>${luaEsc(a.dni||'')}</td><td>${luaEsc(a.nombre)}</td><td>${luaEsc(a.curso||'')}</td><td><button class="btn btn-primary btn-sm" onclick="luaCertificado(${a.id},'${sub==='constancia'?'constancia':'egreso'}')">🖨️ ${sub==='constancia'?'Constancia':'Certificado'}</button></td></tr>`).join('')}</tbody></table>`:'<div class="empty-msg">No hay alumnos para este certificado.</div>');
}
// Qué terminó el/la egresado/a, según el tipo de curso: capacitación laboral,
// formación profesional (con denominación, nivel y comisión) o nivel secundario.
function luaTextoCursoEgreso(a,c){
  c=c||{}; const nom=String(a.curso||c.nombre||'');
  let tipo=c.tipoCurso||(/^\s*CL\s*-/.test(nom)?'capacitacion':/^\s*FP\s*-/.test(nom)?'formacion':(c.adultos||/^\s*A\s*-/.test(nom)?'adultos':'comun'));
  const den=c.denominacion||(tipo==='capacitacion'||tipo==='formacion'?nom.replace(/^\s*(CL|FP)\s*-\s*/,'').split(' - ')[0]:'');
  const extra=[c.nivelAdultos, c.comision?'Comisión '+c.comision:''].filter(Boolean).join(', ');
  if(tipo==='capacitacion') return `y aprobado el <strong>Curso de Capacitación Laboral «${luaEsc(den)}»</strong>${extra?' ('+luaEsc(extra)+')':''}`;
  if(tipo==='formacion') return `y aprobado el <strong>Curso de Formación Profesional «${luaEsc(den)}»</strong>${extra?' ('+luaEsc(extra)+')':''}`;
  if(tipo==='adultos') return `el cursado del <strong>nivel secundario — modalidad Educación de Jóvenes y Adultos</strong>${nom?' ('+luaEsc(nom)+')':''}`;
  return `el cursado del <strong>nivel secundario</strong>${nom?' ('+luaEsc(nom)+')':''}`;
}
function luaCertificado(id,tipo){
  const a=DB.alumnos.find(x=>x.id===id); if(!a) return; const inst=luaInstNombre(), m=luaMovActual(a); const c=DB.cursos.find(x=>x.nombre===a.curso)||{};
  const meses=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre']; const d=new Date();
  const fecha=`${inst.localidad}, ${d.getDate()} de ${meses[d.getMonth()]} de ${d.getFullYear()}`;
  const txt=tipo==='egreso'
   ?`Se deja constancia que <strong>${luaEsc(a.nombre)}</strong>, DNI ${luaEsc(a.dni||'—')}, ha finalizado ${luaTextoCursoEgreso(a,c)} en el establecimiento <strong>${luaEsc(inst.nombre)}</strong> (CUE ${luaEsc(inst.cue)}), en el ciclo lectivo ${m?m.anio:d.getFullYear()}, con estado de <strong>EGRESADO/A</strong>.`
   :`Se deja constancia que <strong>${luaEsc(a.nombre)}</strong>, DNI ${luaEsc(a.dni||'—')}, es <strong>alumno/a regular</strong> de ${luaEsc(a.curso||'—')}${c.turno?', turno '+luaEsc(c.turno):''}, del establecimiento <strong>${luaEsc(inst.nombre)}</strong> (CUE ${luaEsc(inst.cue)}), en el ciclo lectivo ${d.getFullYear()}.`;
  luaImprimir(tipo==='egreso'?'Certificado de egreso':'Constancia de alumno regular',`<div style="max-width:700px;margin:40px auto;font-size:15px;line-height:1.8"><div style="text-align:center"><h2>PROVINCIA DE ENTRE RÍOS</h2><h3>CONSEJO GENERAL DE EDUCACIÓN</h3><h2 style="margin-top:30px;text-decoration:underline">${tipo==='egreso'?'CERTIFICADO DE EGRESO':'CONSTANCIA DE ALUMNO REGULAR'}</h2></div><p style="margin-top:40px;text-align:justify">${txt}</p><p>Se extiende la presente a pedido del/la interesado/a, para ser presentada ante quien corresponda.</p><p style="margin-top:30px">${fecha}</p><div style="margin-top:80px;display:flex;justify-content:space-around"><div style="border-top:1px solid #000;padding-top:6px;width:200px;text-align:center">Secretario/a</div><div style="border-top:1px solid #000;padding-top:6px;width:200px;text-align:center">Director/a</div></div></div>`);
}


