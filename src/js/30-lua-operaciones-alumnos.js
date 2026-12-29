// ═════════════════════════════════════════════════════════════════════
// L.U.A. — OPERACIONES CON ALUMNOS (según el instructivo SAGE, págs. 84-113)
// Pre-inscripciones · Armado de cursos · Cambio de división · Finalización de
// cursado · Pases · Egresados · Historial · Herramientas correctivas ·
// Boletines · Inasistencias · Servicios escolares · Consultas · Certificados
// ═════════════════════════════════════════════════════════════════════
const LUA_MOTIVOS=['Abandono','Aprobacion de año','Baja por fallecimiento','Cursando - Libre','Desaprobacion de año','Egreso','En suspenso (adeuda mas de 2 materias)','En suspenso, en espera de pedido de pase','Libre por inasistencias','Pase a otra jurisdicción'];
const LUA_TABS=[
  ['preinsc','Pre-inscripciones'],['armado','Armado de cursos'],['division','Cambio de división'],
  ['final','Finalización de cursado'],['pases','Pases'],['egresados','Egresados'],
  ['historial','Historial del alumnado'],['correctivas','Herramientas correctivas'],
  ['boletines','Boletines'],['inasist','Inasistencias'],['servicios','Servicios escolares'],
  ['consultas','Consultas'],['certificados','Certificados']];
let luaTab='preinsc';
let luaSub={pases:'solicitud',boletines:'notas',inasist:'carga',consultas:'activos',certificados:'constancia'};
let luaF={};          // estado de los formularios de varios pasos
let _luaSeq=0;
function luaId(){ return Date.now()*1000+(++_luaSeq%1000); }
function luaAnio(){ return new Date().getFullYear(); }
function luaHoy(){ return new Date().toISOString().split('T')[0]; }
function luaEsc(t){ return String(t==null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;'); }
function luaNorm(v){ return String(v||'').replace(/\D/g,''); }
function luaAnioCurso(nombre){ const m=String(nombre||'').match(/\d+/); return m?parseInt(m[0]):0; }

function luaEnsure(data){
  data=data||DB;
  ['preinscripciones','movimientosAlumnos','pases','materiasAdeudadas','diasClase','cierreNotas','serviciosAlumno','configBoletin','calificacionesAdultos']
    .forEach(k=>{ if(!Array.isArray(data[k])) data[k]=[]; });
  if(!data.configBoletin.length) data.configBoletin.push({id:1,conceptos:false,observaciones:false,extras:[]});
  (data.alumnos||[]).forEach(a=>{
    if(!data.movimientosAlumnos.some(m=>m.alumnoId===a.id)){
      const eg=a.estado==='egresado', tr=a.estado==='trasladado', ina=a.estado==='inactivo';
      data.movimientosAlumnos.push({id:luaId(),alumnoId:a.id,anio:luaAnio(),fecha:luaHoy(),curso:a.curso||'',
        estado:(eg||tr||ina)?'En transición':'Cursando',
        motivo:eg?'Egreso':tr?'Pase a otra jurisdicción':ina?'Abandono':''});
    }
  });
  return data;
}
function luaMovs(a,data){ return (data||DB).movimientosAlumnos.filter(m=>m.alumnoId===a.id).sort((x,y)=>(x.anio-y.anio)||(x.fecha||'').localeCompare(y.fecha||'')||(x.id-y.id)); }
function luaMovActual(a,data){ const m=luaMovs(a,data); return m[m.length-1]||null; }
function luaCursando(a){ const m=luaMovActual(a); return a.estado==='activo' && m && m.estado==='Cursando'; }
function luaEnTransicion(a){ const m=luaMovActual(a); return a.estado==='activo' && m && m.estado==='En transición'; }
function luaCursoOpts(sel,placeholder){
  return `<option value="">${placeholder||'— Seleccioná —'}</option>`+DB.cursos.filter(c=>c.estado!=='baja'||c.nombre===sel).map(c=>`<option value="${luaEsc(c.nombre)}"${c.nombre===sel?' selected':''}>${luaEsc(c.nombre)}${c.turno&&!c.nombre.includes(c.turno)?' ('+luaEsc(c.turno)+')':''}</option>`).join('');
}
function luaSel(id,opts,sel,onch){ return `<select class="form-input" id="${id}" ${onch?`onchange="${onch}"`:''}>${opts}</select>`; }
function luaOpts(list,sel,ph){ return (ph!==undefined?`<option value="">${ph}</option>`:'')+list.map(o=>`<option value="${luaEsc(o)}"${o===sel?' selected':''}>${luaEsc(o)}</option>`).join(''); }
function luaGet(id){ const e=document.getElementById(id); return e?e.value:''; }
function luaChecked(cls){ return [...document.querySelectorAll('.'+cls+':checked')].map(e=>e.value); }
function luaSet(k,v){ luaF[k]=v; luaRefresh(); }
function luaRefresh(){ const mc=document.querySelector('.main-content'); if(mc){ const y=mc.scrollTop; mc.innerHTML=renderLUA(); mc.scrollTop=y; } }
function luaGo(tab){ luaTab=tab; luaF={}; luaRefresh(); }
function luaSubGo(tab,sub){ luaSub[tab]=sub; luaF={}; luaRefresh(); }
function luaSubTabs(tab,items){
  const rc=ROL_COLOR[currentUser&&currentUser.rol]||'#1a3a5c';
  return `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px">${items.map(([id,l])=>`<button onclick="luaSubGo('${tab}','${id}')" style="border:1px solid ${luaSub[tab]===id?rc:'#cbd5e1'};background:${luaSub[tab]===id?rc:'#f8fafc'};color:${luaSub[tab]===id?'#fff':'#475569'};border-radius:18px;padding:6px 14px;font-size:12.5px;font-weight:700;cursor:pointer">${l}</button>`).join('')}</div>`;
}
function luaGuardar(msg){ guardarEstado(); if(msg) showToast(msg); luaRefresh(); }
function luaNota(txt,tipo){ const c=tipo==='warn'?['#fffbeb','#92400e','#fde68a']:tipo==='err'?['#fef2f2','#991b1b','#fecaca']:['#eff6ff','#1e40af','#bfdbfe']; return `<div style="background:${c[0]};color:${c[1]};border:1px solid ${c[2]};border-radius:8px;padding:10px 14px;font-size:12.5px;margin-bottom:14px">${txt}</div>`; }
function luaCard(title,body){ return `<div style="background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:16px 18px;margin-bottom:16px">${title?`<div style="font-weight:800;color:#1a3a5c;font-size:14px;margin-bottom:12px">${title}</div>`:''}${body}</div>`; }
// Documento HTML independiente (se imprime solo al abrirlo)
const LUA_DOC_BASE_CSS='body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:0;padding:18px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #555;padding:4px 7px;font-size:12px;text-align:center}td:first-child,th:first-child{text-align:left}h2,h3{margin:6px 0}.bar{background:#1a3a5c;color:#fff;padding:10px 16px;margin:-18px -18px 16px;display:flex;gap:10px;align-items:center;font-size:13px}.bar button{padding:7px 14px;font-weight:700;cursor:pointer;border:0;border-radius:6px}@media print{.bar{display:none}}';
let _luaDocActual=null;
function luaDocStandalone(){
  const d=_luaDocActual; if(!d) return '';
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${luaEsc(d.titulo)}</title><style>${LUA_DOC_BASE_CSS}${d.opts.css||''}@page{size:A4 ${d.opts.orient||'portrait'};margin:${d.opts.margin||(d.opts.orient?'10mm':'14mm')}}</style></head><body><div class="bar"><button onclick="window.print()">🖨️ Imprimir</button><span>Si no se abre el cuadro de impresión, usá Ctrl + P.</span></div>${d.html}<script>window.addEventListener('load',function(){setTimeout(function(){try{window.print()}catch(e){}},500)})<\/script></body></html>`;
}
function luaAbrirParaImprimir(){
  const blob=new Blob([luaDocStandalone()],{type:'text/html;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url; a.target='_blank'; a.rel='noopener'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function luaDescargarDoc(){
  const blob=new Blob([luaDocStandalone()],{type:'text/html;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url; a.download=((_luaDocActual&&_luaDocActual.titulo)||'documento').replace(/[^\wáéíóúñÁÉÍÓÚÑ ()-]+/g,'').trim().replace(/\s+/g,'_')+'.html';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),60000);
  showToast('Archivo descargado: abrilo y se imprime automáticamente (o usá Ctrl + P).');
}
function luaPrintDirecto(){
  try{ window.print(); }catch(e){ showToast('Tu navegador bloqueó la impresión directa: usá «Abrir para imprimir» o «Descargar».','#991b1b'); return; }
  const h=document.getElementById('lua-print-hint'); if(h) h.style.display='block';
}
function luaImprimir(titulo,html,opts){
  opts=opts||{};
  _luaDocActual={titulo,html,opts};
  // Vista previa dentro del sistema + impresión de esa sola hoja
  showModal(titulo,`
    <style>
      .lua-doc table{border-collapse:collapse;width:100%}
      .lua-doc td,.lua-doc th{border:1px solid #555;padding:4px 7px;font-size:12px;text-align:center}
      .lua-doc td:first-child,.lua-doc th:first-child{text-align:left}
      ${opts.css||''}
      @media print{
        ${opts.orient?`@page{size:A4 ${opts.orient};margin:${opts.margin||'10mm'}}`:`@page{size:A4;margin:${opts.margin||'14mm'}}`}
        body *{visibility:hidden!important}
        #lua-print-area,#lua-print-area *{visibility:visible!important}
        #lua-print-area{position:absolute;left:0;top:0;width:100%;padding:0!important;box-shadow:none!important;border:none!important}
        .lua-nopr{display:none!important}
      }
    </style>
    <div class="lua-nopr" style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap;align-items:center">
      <button class="btn btn-primary" onclick="luaPrintDirecto()">🖨️ Imprimir</button>
      <button class="btn btn-success" onclick="luaAbrirParaImprimir()">↗️ Abrir para imprimir</button>
      <button class="btn btn-ghost" onclick="luaDescargarDoc()">⬇️ Descargar</button>
      <button class="btn btn-ghost" onclick="closeModal()">← Volver</button>
    </div>
    <div class="lua-nopr" id="lua-print-hint" style="display:none;font-size:12px;color:#64748b;margin-bottom:10px">Si no apareció el cuadro de impresión, tu navegador lo bloqueó dentro de esta pantalla: usá <strong>«Abrir para imprimir»</strong> (se abre el documento en otra pestaña listo para imprimir) o <strong>«Descargar»</strong> y abrí el archivo.${opts.orient?' Formato: A4 '+(opts.orient==='landscape'?'horizontal':'vertical')+'.':''}</div>
    <div id="lua-print-area" class="lua-doc" style="border:1px solid #e2e8f0;border-radius:8px;padding:22px;background:#fff;color:#111;overflow-x:auto">${html}</div>`);
}
function luaInstNombre(){ const i=(typeof instActual==='function'&&instActual())||INSTITUCIONES.find(x=>String(x.id)===String(luaInstId()))||null; return i?{nombre:i.nombre,cue:i.cue,localidad:i.localidad||'Federal'}:{nombre:'Establecimiento',cue:'',localidad:'Federal'}; }

// ─────────────────────────────────────────────────────────────────────
function renderLUA(){
  luaEnsure(DB);
  const rc=ROL_COLOR[currentUser&&currentUser.rol]||'#1a3a5c';
  const tabs=`<div style="background:${rc};padding:6px 8px 0;display:flex;gap:3px;flex-wrap:wrap">${LUA_TABS.map(([id,l])=>`<button onclick="luaGo('${id}')" style="background:${luaTab===id?'#fff':'transparent'};color:${luaTab===id?rc:'rgba(255,255,255,.78)'};border:none;border-radius:6px 6px 0 0;padding:8px 14px;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap">${l}</button>`).join('')}</div>`;
  const fn={preinsc:luaPreinsc,armado:luaArmado,division:luaDivision,final:luaFinal,pases:luaPases,egresados:luaEgresados,historial:luaHistorial,correctivas:luaCorrectivas,boletines:luaBoletines,inasist:luaInasist,servicios:luaServicios,consultas:luaConsultas,certificados:luaCertificados}[luaTab];
  const pend=DB.pases.filter(p=>p.rol==='origen'&&p.estado==='Pendiente origen').length;
  const porAceptar=DB.pases.filter(p=>p.rol==='destino'&&p.estado==='Pendiente destino').length;
  const aviso=pend?luaNota(`🔔 <strong>Pases de Alumnos:</strong> Ud. tiene ${pend} pedido${pend>1?'s':''} de pase de alumno pendiente${pend>1?'s':''} de aprobación. <a href="#" onclick="luaGo('pases');luaSubGo('pases','autorizacion');return false">Click aquí para verlos</a>`,'warn'):'';
  const avisoEnt=porAceptar?luaNota(`📥 <strong>Pases de Alumnos:</strong> otro establecimiento habilitó ${porAceptar} pase${porAceptar>1?'s':''} hacia esta institución. <a href="#" onclick="luaGo('pases');luaSubGo('pases','solicitud');return false">Aceptar o rechazar</a>`,'warn'):'';
  const _in=(typeof luaInstNombre==='function'?luaInstNombre():null)||{}; const ins=(typeof _in==='string'?_in:_in.nombre)||'';
  const act=DB.alumnos.filter(a=>a.estado==='activo').length;
  const topInfo=`<div style="display:flex;align-items:center;gap:14px;padding:16px 20px;flex-wrap:wrap">
      <div style="width:46px;height:46px;border-radius:12px;background:${rc};display:flex;align-items:center;justify-content:center;color:#fff;font-size:22px;flex-shrink:0">🎓</div>
      <div style="flex:1;min-width:200px">
        <div style="font-size:17px;font-weight:900;color:${rc}">${luaEsc(ins)||'Establecimiento'} - OPERACIONES CON ALUMNOS</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px"><span class="badge badge-blue">L.U.A.</span><span class="badge badge-green">${act} alumnos activos</span><span class="badge badge-gray">Ciclo ${luaAnio()}</span></div>
      </div>
      <span style="background:#dcfce7;border:1px solid #86efac;border-radius:8px;padding:5px 12px;font-size:11px;color:#166534;font-weight:700;white-space:nowrap">✅ Legajo Único de Alumnos</span>
    </div>`;
  return `<div style="width:100%"><h2 style="font-size:19px;color:${rc};font-weight:800;margin:0 0 14px">🎓 Operaciones con Alumnos</h2>
    <div style="background:#fff;border-radius:14px 14px 0 0;overflow:hidden;box-shadow:0 1px 6px rgba(0,0,0,0.07)">${topInfo}${tabs}</div>
    <div style="background:#fff;border-radius:0 0 12px 12px;padding:24px;box-shadow:0 1px 6px rgba(0,0,0,0.07);border-top:1px solid #e2e8f0">${aviso}${avisoEnt}${fn()}</div></div>`;
}

// ── 1. PRE-INSCRIPCIONES ─────────────────────────────────────────────
// Alumnos ya cargados en el sistema que no tienen pre-inscripción: se muestran
// en la lista como "Aceptado" (sólo consulta; no se guardan como pre-inscripción).
function luaAlumnosSinPreinsc(){
  const conPre=new Set(DB.preinscripciones.filter(p=>p.estado!=='Cancelado').flatMap(p=>[p.alumnoId?'id:'+p.alumnoId:null,p.alumnoSistemaId?'id:'+p.alumnoSistemaId:null,'dni:'+luaNorm(p.dni)]).filter(Boolean));
  return (DB.alumnos||[]).filter(a=>!['baja','inactivo','egresado'].includes(String(a.estado||'').toLowerCase())
    && !conPre.has('id:'+a.id) && !(a.dni && conPre.has('dni:'+luaNorm(a.dni))));
}
// Pre-inscripciones: buscador, filtros por curso y estado, y paginación
// (10 por página). Las casillas tildadas se recuerdan al cambiar de página.
const LUA_PI_POR_PAGINA=10;
let _luaPiSel=new Set(), _luaPiF={q:'',curso:'',estado:'',pag:1};
function luaPiFilas(){
  const filas=DB.preinscripciones.map(p=>{ const an=luaApeNom(p);
    return {key:String(p.id), id:p.id%100000, dni:p.dni, ape:an.ape, nom:an.nom, curso:p.curso, anio:p.anio, estado:p.estado,
      editar:p.alumnoId?'':`luaPiNueva(${p.id})`, asignado:!!p.alumnoId, sistema:false}; });
  luaAlumnosSinPreinsc().forEach(a=>{ const an=luaApeNom(a); let anio=luaAnio(); try{ anio=luaMovActual(a).anio||anio; }catch(e){}
    filas.push({key:'A'+a.id, id:a.id%100000, dni:a.dni||'—', ape:an.ape, nom:an.nom, curso:a.curso||'—', anio, estado:'Aceptado',
      editar:`luaPiNueva(luaPiMaterializar(${a.id}))`, asignado:false, sistema:true}); });
  return filas.sort((x,y)=>(String(x.ape)+' '+x.nom).localeCompare(String(y.ape)+' '+y.nom,'es'));
}
function luaPiFiltradas(){
  const q=String(_luaPiF.q||'').toLowerCase().trim(), qn=q.replace(/\D/g,'');
  return luaPiFilas().filter(f=>{
    if(_luaPiF.curso&&f.curso!==_luaPiF.curso) return false;
    if(_luaPiF.estado&&f.estado!==_luaPiF.estado) return false;
    if(q){ const t=(f.ape+' '+f.nom).toLowerCase(); if(!t.includes(q)&&!(qn&&String(f.dni||'').replace(/\D/g,'').includes(qn))) return false; }
    return true;
  });
}
function luaPiListaHTML(){
  const col={'En espera':'#92400e','Aceptado':'#166534','Cancelado':'#991b1b'};
  const data=luaPiFiltradas(), total=data.length, paginas=Math.max(1,Math.ceil(total/LUA_PI_POR_PAGINA));
  if(_luaPiF.pag>paginas) _luaPiF.pag=paginas; if(_luaPiF.pag<1) _luaPiF.pag=1;
  const ini=(_luaPiF.pag-1)*LUA_PI_POR_PAGINA, pag=data.slice(ini,ini+LUA_PI_POR_PAGINA);
  if(!total) return `<div class="empty-msg">${_luaPiF.q||_luaPiF.curso||_luaPiF.estado?'Ninguna pre-inscripción coincide con el filtro':'Sin pre-inscripciones'}</div>`;
  const todasPag=pag.length&&pag.every(f=>_luaPiSel.has(f.key));
  const rows=pag.map(f=>`<tr${f.sistema?' title="Alumno/a ya cargado/a en el sistema"':''}>
    <td><input type="checkbox" class="lua-pi" value="${f.key}"${_luaPiSel.has(f.key)?' checked':''} onchange="luaPiTildar(this)"></td>
    <td>${f.id}</td><td style="white-space:nowrap">${luaEsc(f.dni)}</td><td style="white-space:nowrap">${luaEsc(f.ape)}</td><td style="white-space:nowrap">${luaEsc(f.nom)}</td>
    <td style="white-space:nowrap;font-size:12.5px">${luaEsc(f.curso)}</td><td>${f.anio}</td>
    <td style="font-weight:700;color:${col[f.estado]||'#334155'};white-space:nowrap">${f.estado}</td>
    <td>${f.asignado?'<span style="font-size:11px;color:#94a3b8" title="Ya asignado a un curso">—</span>':`<button class="btn btn-ghost btn-sm" onclick="${f.editar}" title="Editar pre-inscripción">✏️</button>`}</td></tr>`).join('');
  const btn=(l,n,d)=>`<button class="btn btn-ghost btn-sm" ${d?'disabled':''} onclick="luaPiPagina(${n})">${l}</button>`;
  const pager=paginas>1?`<div style="display:flex;gap:6px;align-items:center">${btn('« Primera',1,_luaPiF.pag===1)}${btn('‹ Anterior',_luaPiF.pag-1,_luaPiF.pag===1)}
      <span style="font-size:12.5px;font-weight:700;color:#334155;padding:0 6px">Página ${_luaPiF.pag} de ${paginas}</span>
      ${btn('Siguiente ›',_luaPiF.pag+1,_luaPiF.pag===paginas)}${btn('Última »',paginas,_luaPiF.pag===paginas)}</div>`:'';
  return `<div style="overflow-x:auto"><table><thead><tr><th><input type="checkbox" title="Tildar todos los de esta página"${todasPag?' checked':''} onchange="luaPiTildarPagina(this.checked)"></th><th>Id</th><th>Documento</th><th>Apellido</th><th>Nombre</th><th>Curso</th><th>Año</th><th>Estado actual</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px">
      <span style="font-size:12px;color:#64748b">Mostrando ${ini+1}–${Math.min(ini+LUA_PI_POR_PAGINA,total)} de ${total}${_luaPiSel.size?` · <strong style="color:#1e40af">${_luaPiSel.size} tildado${_luaPiSel.size>1?'s':''}</strong> <a href="#" onclick="_luaPiSel.clear();luaPiRefrescarLista();return false" style="color:#64748b">(quitar)</a>`:''}</span>${pager}</div>`;
}
function luaPiRefrescarLista(){ const el=document.getElementById('lua-pi-lista'); if(el) el.innerHTML=luaPiListaHTML(); else luaRefresh(); }
function luaPiTildar(cb){ if(cb.checked) _luaPiSel.add(cb.value); else _luaPiSel.delete(cb.value); luaPiRefrescarLista(); }
function luaPiTildarPagina(on){ const d=luaPiFiltradas(), ini=(_luaPiF.pag-1)*LUA_PI_POR_PAGINA;
  d.slice(ini,ini+LUA_PI_POR_PAGINA).forEach(f=>on?_luaPiSel.add(f.key):_luaPiSel.delete(f.key)); luaPiRefrescarLista(); }
function luaPiPagina(n){ _luaPiF.pag=n; luaPiRefrescarLista(); }
function luaPiFiltro(k,v){ _luaPiF[k]=v; _luaPiF.pag=1; luaPiRefrescarLista(); }
function luaPreinsc(){
  const filas=luaPiFilas(), cursos=[...new Set(filas.map(f=>f.curso).filter(c=>c&&c!=='—'))].sort((x,y)=>x.localeCompare(y,'es'));
  const esc=t=>String(t||'').replace(/"/g,'&quot;');
  const filtros=filas.length?`<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px">
      <input class="form-input" style="flex:1;min-width:200px" placeholder="🔍 Buscar por apellido, nombre o DNI…" value="${esc(_luaPiF.q)}" oninput="luaPiFiltro('q',this.value)">
      <select class="form-input" style="width:auto;min-width:190px" onchange="luaPiFiltro('curso',this.value)"><option value="">Todos los cursos</option>${cursos.map(c=>`<option value="${esc(c)}"${c===_luaPiF.curso?' selected':''}>${luaEsc(c)}</option>`).join('')}</select>
      <select class="form-input" style="width:auto" onchange="luaPiFiltro('estado',this.value)"><option value="">Todos los estados</option>${['En espera','Aceptado','Cancelado'].map(e=>`<option${e===_luaPiF.estado?' selected':''}>${e}</option>`).join('')}</select>
    </div>`:'';
  return luaNota('Sólo se deben pre-inscribir los alumnos que ingresan por primera vez al sistema. Una vez aceptada la pre-inscripción, asignalo a su curso desde <strong>Armado de cursos</strong>.')
   +luaCard('Alumnos con pre-inscripción en el establecimiento',
     filtros+`<div id="lua-pi-lista">${luaPiListaHTML()}</div>`
     +`<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
        <button class="btn btn-success btn-sm" onclick="luaPiNueva()">➕ Nueva Pre-Inscripción</button>
        <select class="form-input" id="lua-pi-estado" style="max-width:170px">${luaOpts(['En espera','Aceptado','Cancelado'],'','Cambia estado a…')}</select>
        <button class="btn btn-primary btn-sm" onclick="luaPiEstado()">Grabar estado</button>
        <button class="btn btn-danger btn-sm" onclick="luaPiEliminar()">Eliminar Pre-Inscripción</button></div>`);
}
function luaApeNom(a){
  if(a.apellido||a.nombres) return {ape:a.apellido||'',nom:a.nombres||''};
  const n=String(a.nombre||''); if(n.includes(',')){ const p=n.split(','); return {ape:p[0].trim(),nom:p.slice(1).join(',').trim()}; }
  const p=n.trim().split(/\s+/); return {ape:p.length>1?p[p.length-1]:n,nom:p.length>1?p.slice(0,-1).join(' '):''};
}
// Alta (sin id) o edición (con id) de una pre-inscripción.
function luaPiNueva(editId){
  const p=editId?DB.preinscripciones.find(x=>x.id===editId):null;
  if(editId&&!p) return;
  const an=p?luaApeNom(p):{ape:'',nom:''};
  const body=`<div class="form-grid-2">
    ${formGroup('Documento del alumno a pre-inscribir',`<input class="form-input" id="lua-pi-dni" value="${luaEsc(p?p.dni:'')}" onchange="luaPiBuscar()">`,true)}
    ${formGroup('Apellido del alumno',`<input class="form-input" id="lua-pi-ape" value="${luaEsc(an.ape)}">`,true)}
    ${formGroup('Nombre del alumno',`<input class="form-input" id="lua-pi-nom" value="${luaEsc(an.nom)}">`,true)}
    ${formGroup('Curso para la pre-inscripción',`<select class="form-input" id="lua-pi-curso">${luaCursoOpts(p?p.curso:'')}</select>`,true)}
    ${formGroup('Año de la pre-inscripción',`<input class="form-input" type="number" id="lua-pi-anio" value="${p?p.anio:luaAnio()}">`,true)}
    ${p?formGroup('Estado',`<select class="form-input" id="lua-pi-est">${luaOpts(['En espera','Aceptado','Cancelado'],p.estado)}</select>`):''}</div>
    <div style="display:flex;gap:8px;margin-top:10px"><button class="btn btn-success" onclick="luaPiGuardar(${p?p.id:''})">${p?'Guardar cambios':'Grabar'}</button><button class="btn btn-ghost" onclick="closeModal()">Cancelar</button></div>`;
  showModal(p?'Editar pre-inscripción':'Nueva pre-inscripción',body);
}
function luaPiBuscar(){
  const d=luaNorm(luaGet('lua-pi-dni')); if(!d) return;
  for(const k of Object.keys(INST_DATA)){ const a=(INST_DATA[k].alumnos||[]).find(x=>luaNorm(x.dni)===d); if(a){ const x=luaApeNom(a); document.getElementById('lua-pi-ape').value=x.ape; document.getElementById('lua-pi-nom').value=x.nom; return; } }
}
function luaPiGuardar(editId){
  const dni=luaGet('lua-pi-dni').trim(), ape=luaGet('lua-pi-ape').trim(), nom=luaGet('lua-pi-nom').trim(), curso=luaGet('lua-pi-curso'), anio=parseInt(luaGet('lua-pi-anio'));
  if(!dni||!ape||!nom||!curso||!anio){ alert('Completá todos los datos requeridos.'); return; }
  if(DB.preinscripciones.some(p=>p.id!==editId&&luaNorm(p.dni)===luaNorm(dni)&&p.anio===anio&&p.estado!=='Cancelado')){ alert('Ya existe una pre-inscripción de ese documento para ese año.'); return; }
  if(editId){
    const p=DB.preinscripciones.find(x=>x.id===editId); if(!p) return;
    if(p.alumnoId){ alert('Esta pre-inscripción ya fue asignada a un curso y no se puede editar.'); return; }
    Object.assign(p,{dni,apellido:ape,nombres:nom,nombre:ape+', '+nom,curso,anio});
    const est=luaGet('lua-pi-est'); if(est) p.estado=est;
    guardarEstado(); showToast('Pre-inscripción actualizada.'); closeModal(); luaTab='preinsc'; navigate('lua');
    return;
  }
  DB.preinscripciones.push({id:luaId(),dni,apellido:ape,nombres:nom,nombre:ape+', '+nom,curso,anio,estado:'En espera',alumnoId:null});
  guardarEstado(); showToast('Pre-Inscripción realizada correctamente.'); closeModal(); luaTab='preinsc'; navigate('lua');
}
// Un alumno del sistema que se muestra como "Aceptado" pasa a ser una
// pre-inscripción real cuando se lo tilda o edita (así se puede cambiar su
// estado o asignarlo a un curso desde Armado de cursos).
function luaPiMaterializar(alumnoId, estado){
  const a=DB.alumnos.find(x=>x.id===alumnoId); if(!a) return null;
  const ya=DB.preinscripciones.find(p=>p.estado!=='Cancelado'&&luaNorm(p.dni)&&luaNorm(p.dni)===luaNorm(a.dni));
  if(ya) return ya.id;
  const an=luaApeNom(a); let anio=luaAnio(); try{ anio=luaMovActual(a).anio||anio; }catch(e){}
  const p={id:luaId(),dni:a.dni||'',apellido:an.ape,nombres:an.nom,nombre:an.ape+(an.nom?', '+an.nom:''),curso:a.curso||'',anio,estado:estado||'Aceptado',alumnoId:null,alumnoSistemaId:a.id};
  DB.preinscripciones.push(p);
  return p.id;
}
function luaPiIds(){
  const marcados=new Set([..._luaPiSel, ...luaChecked('lua-pi')]);
  return [...marcados].map(v=>String(v).startsWith('A')?{alumnoId:Number(String(v).slice(1))}:{id:Number(v)});
}
function luaPiEstado(){
  const sel=luaPiIds(), est=luaGet('lua-pi-estado');
  if(!sel.length||!est){ alert('Tildá al menos una pre-inscripción y elegí el nuevo estado.'); return; }
  sel.forEach(x=>{
    if(x.alumnoId){ const id=luaPiMaterializar(x.alumnoId,est); const p=DB.preinscripciones.find(q=>q.id===id); if(p&&!p.alumnoId) p.estado=est; return; }
    const p=DB.preinscripciones.find(q=>q.id===x.id); if(p&&!p.alumnoId) p.estado=est;
  });
  _luaPiSel.clear();
  luaGuardar('Estado actualizado.');
}
function luaPiEliminar(){
  const sel=luaPiIds(); if(!sel.length){ alert('Tildá al menos una pre-inscripción.'); return; }
  const ids=sel.filter(x=>x.id).map(x=>x.id), sist=sel.filter(x=>x.alumnoId).length;
  if(!ids.length){ alert('Los alumnos del sistema no tienen pre-inscripción para eliminar.'); return; }
  if(!confirm(`¿Eliminar ${ids.length} pre-inscripción(es)?${sist?`\n(${sist} alumno(s) del sistema seleccionado(s) no se modifican.)`:''}`)) return;
  DB.preinscripciones=DB.preinscripciones.filter(p=>!ids.includes(p.id)||p.alumnoId);
  _luaPiSel.clear();
  luaGuardar('Pre-inscripciones eliminadas.');
}

// ── 2. ARMADO DE NUEVOS CURSOS ──────────────────────────────────────
function luaArmado(){
  const curso=luaF.armCurso||'';
  let html=luaNota('Seleccioná el curso a preparar. Se listan los alumnos habilitados: pre-inscripciones aceptadas y alumnos que finalizaron el cursado anterior (en transición).');
  html+=luaCard('Armado de nuevos cursos',formGroup('Indique el curso a preparar',luaSel('lua-arm-curso',luaCursoOpts(curso),curso,"luaSet('armCurso',this.value)")));
  if(!curso) return html;
  const anterior=DB.alumnos.filter(a=>a.curso===curso&&luaCursando(a)&&(luaMovActual(a).anio<luaAnio()));
  if(anterior.length) html+=luaNota(`⚠️ <strong>TIENE ALUMNOS CURSANDO UN CICLO LECTIVO ANTERIOR</strong> (${anterior.length}). No se realizó la finalización de cursado de todos los alumnos: revisalo desde el Historial del alumnado.`,'err');
  // Sólo los que corresponden al curso elegido: pre-inscriptos a ese curso y alumnos
  // en transición cuyo próximo año coincide (aprobó → año siguiente; si no, repite el año).
  const anioCurso=luaAnioCurso(curso), todos=!!luaF.armTodos;
  const anioDestino=a=>{ const n=luaAnioCurso(a.curso); return luaMovActual(a).motivo==='Aprobacion de año'?n+1:n; };
  const preTodos=DB.preinscripciones.filter(p=>p.estado==='Aceptado'&&!p.alumnoId);
  const transTodos=DB.alumnos.filter(a=>luaEnTransicion(a)&&['Aprobacion de año','Desaprobacion de año','En suspenso (adeuda mas de 2 materias)','En suspenso, en espera de pedido de pase'].includes(luaMovActual(a).motivo));
  const pre=todos?preTodos:preTodos.filter(p=>p.curso===curso || (!DB.cursos.some(c=>c.nombre===p.curso) && luaAnioCurso(p.curso)===anioCurso));
  const trans=todos||!anioCurso?transTodos:transTodos.filter(a=>anioDestino(a)===anioCurso);
  const ocultos=(preTodos.length+transTodos.length)-(pre.length+trans.length);
  const filas=[...pre.map(p=>`<tr><td><input type="checkbox" class="lua-arm" value="P${p.id}"></td><td>${luaEsc(p.dni)}</td><td>${luaEsc(p.nombre)}</td><td>Pre-inscripción ${p.anio} (curso ${luaEsc(p.curso)})</td></tr>`),
    ...trans.map(a=>`<tr><td><input type="checkbox" class="lua-arm" value="A${a.id}"></td><td>${luaEsc(a.dni)}</td><td>${luaEsc(a.nombre)}</td><td>${luaEsc(luaMovActual(a).motivo)} (${luaEsc(a.curso||'—')})</td></tr>`)];
  const toggleTodos=`<label style="display:flex;gap:6px;align-items:center;font-size:12.5px;color:#475569;margin-bottom:10px"><input type="checkbox" ${todos?'checked':''} onchange="luaF.armTodos=this.checked;luaRefresh()"> Mostrar también los habilitados para otros cursos${!todos&&ocultos?` (${ocultos})`:''}</label>`;
  html+=luaCard(`Alumnos habilitados para ${luaEsc(curso)}`,toggleTodos+(filas.length?`<div style="overflow-x:auto"><table><thead><tr><th></th><th>Documento</th><th>Alumno</th><th>Procedencia</th></tr></thead><tbody>${filas.join('')}</tbody></table></div><button class="btn btn-success" style="margin-top:12px" onclick="luaArmadoGrabar()">Grabar</button>`:'<div class="empty-msg">No hay alumnos habilitados para este curso.</div>'));
  return html;
}
function luaArmadoGrabar(){
  const curso=luaF.armCurso, sel=luaChecked('lua-arm'); if(!sel.length){ alert('Tildá los alumnos.'); return; }
  const names=[];
  sel.forEach(v=>{
    let a;
    if(v[0]==='P'){
      const p=DB.preinscripciones.find(x=>x.id===Number(v.slice(1))); if(!p) return;
      a=DB.alumnos.find(x=>(p.alumnoSistemaId&&x.id===p.alumnoSistemaId)||(luaNorm(p.dni)&&luaNorm(x.dni)===luaNorm(p.dni)));
      if(!a){ a={id:luaId(),nombre:luaApeNom(p).ape+', '+luaApeNom(p).nom,apellido:luaApeNom(p).ape,nombres:luaApeNom(p).nom,dni:p.dni,curso:curso,estado:'activo'}; DB.alumnos.push(a); }
      p.alumnoId=a.id;
    } else a=DB.alumnos.find(x=>x.id===Number(v.slice(1)));
    if(!a) return;
    a.curso=curso; a.estado='activo';
    DB.movimientosAlumnos.push({id:luaId(),alumnoId:a.id,anio:luaAnio(),fecha:luaHoy(),curso,estado:'Cursando',motivo:''});
    names.push(a.nombre);
  });
  luaF={}; guardarEstado(); luaRefresh(); alert('Solicitud generada correctamente. Informe de creación de curso:\n'+names.join('\n'));
}

// ── 3. CAMBIO DE DIVISIÓN ───────────────────────────────────────────
function luaDivision(){
  const o=luaF.divO||'', d=luaF.divD||'';
  let html=luaCard('Cambio de división (en caso de haber ingresado al alumno de manera incorrecta)',
    `<div class="form-grid-2">${formGroup('Curso donde se encuentra el estudiante',luaSel('lua-div-o',luaCursoOpts(o),o,"luaSet('divO',this.value)"))}
      ${formGroup('Indique el curso destino',luaSel('lua-div-d',luaCursoOpts(d),d,"luaSet('divD',this.value)"))}</div>`);
  if(o&&d&&o===d) return html+luaNota('El curso destino debe ser distinto al de origen.','err');
  if(o&&d){
    const al=DB.alumnos.filter(a=>a.curso===o&&luaCursando(a));
    html+=luaCard(`Alumnos de ${luaEsc(o)}`,al.length?`<table><thead><tr><th></th><th>Documento</th><th>Alumno</th></tr></thead><tbody>${al.map(a=>`<tr><td><input type="checkbox" class="lua-div" value="${a.id}"></td><td>${luaEsc(a.dni)}</td><td>${luaEsc(a.nombre)}</td></tr>`).join('')}</tbody></table><button class="btn btn-success" style="margin-top:12px" onclick="luaDivisionGrabar()">Grabar</button>`:'<div class="empty-msg">No hay alumnos cursando en ese curso.</div>');
  }
  return html;
}
function luaDivisionGrabar(){
  const ids=luaChecked('lua-div').map(Number); if(!ids.length){ alert('Tildá los alumnos.'); return; }
  ids.forEach(id=>{ const a=DB.alumnos.find(x=>x.id===id); if(!a) return; const m=luaMovActual(a);
    a.curso=luaF.divD; if(m){ m.curso=luaF.divD; (m.cambios=m.cambios||[]).push({fecha:luaHoy(),de:luaF.divO,a:luaF.divD}); } });
  luaF={}; luaGuardar('Cambio de división realizado correctamente.');
}

// ── 4. FINALIZACIÓN DE CURSADO ──────────────────────────────────────
function luaAplicarMotivo(a,motivo){
  const m=luaMovActual(a); if(!m) return;
  if(motivo==='Cursando - Libre'){ m.estado='Cursando'; m.motivo=motivo; return; }
  m.estado='En transición'; m.motivo=motivo;
  if(motivo==='Egreso') a.estado='egresado';
  else if(motivo==='Pase a otra jurisdicción') a.estado='trasladado';
  else if(['Abandono','Baja por fallecimiento','Libre por inasistencias'].includes(motivo)) a.estado='inactivo';
  else a.estado='activo';
}
// Condición final de cada alumno según el Cuadro de Calificación del curso
// (del año en curso): {alumnoId: {estado, obs, asistencia}}.
function luaCondicionCuadro(curso){
  aduEnsure(); const y=luaAnio(), res={};
  DB.calificacionesAdultos.filter(r=>r.curso===curso&&Number(r.anio)===Number(y)&&r.alumnoId!=null).forEach(r=>{
    const prev=res[r.alumnoId]; if(!prev||(r.estado&&!prev.estado)) res[r.alumnoId]={estado:r.estado||'',obs:r.obs||'',asistencia:r.asistencia||''};
  });
  return res;
}
// Qué motivo de finalización corresponde a la condición del cuadro.
function luaMotivoDesdeCuadro(r){
  if(!r) return '';
  const o=String(r.obs||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
  if(/fallec/.test(o)) return 'Baja por fallecimiento';
  if(/pase|traslad/.test(o)&&!/abandon/.test(o)) return 'Pase a otra jurisdiccion'.replace('jurisdiccion','jurisdicción');
  if(/abandon/.test(o)) return 'Abandono';
  if(/libre|nunca asist|inasist/.test(o)) return 'Libre por inasistencias';
  if(/egres/.test(o)||r.estado==='Aprobado') return 'Egreso';
  if(r.estado==='No Aprobado') return 'Desaprobacion de año';
  return '';
}
function luaFinal(){
  const c=luaF.finC||'', mo=luaF.finM||'';
  let html=luaCard('Finalización de cursado — actualizá el estado de los estudiantes al finalizar el ciclo escolar',
    `<div class="form-grid-2">${formGroup('Curso / división',luaSel('lua-fin-c',luaCursoOpts(c),c,"luaSet('finC',this.value)"))}
     ${formGroup('Indique cómo ha concluido el cursado',luaSel('lua-fin-m',luaOpts(LUA_MOTIVOS,mo,'— Seleccioná —'),mo,"luaSet('finM',this.value)"))}</div>`);
  if(c&&mo){
    // Cursos de adultos / capacitación: se trae la condición final del Cuadro
    // de Calificación y se tildan solos los que corresponden al motivo elegido.
    const adultos=esCursoAdultos(c);
    const al=adultos?aduAlumnosCurso(c):DB.alumnos.filter(a=>a.curso===c&&luaCursando(a));
    const cond=adultos?luaCondicionCuadro(c):{};
    const sugerido=a=>adultos&&luaMotivoDesdeCuadro(cond[a.id])===mo;
    const marcados=al.filter(sugerido).length;
    const sit=a=>{ const m=luaMovActual(a); return m&&m.estado==='En transición'?`<span style="font-size:11.5px;color:#64748b">Finalizado: ${luaEsc(m.motivo||'—')}</span>`:'<span style="font-size:11.5px;color:#166534">Cursando</span>'; };
    const condTxt=a=>{ const r=cond[a.id]; if(!r) return '<span style="color:#94a3b8;font-size:12px">Sin cargar</span>';
      const col={'Aprobado':'#166534','No Aprobado':'#991b1b','En Proceso':'#92400e'}[r.estado]||'#334155';
      return `<strong style="color:${col}">${luaEsc(r.estado||'—')}</strong>${r.obs?` <span style="font-size:11.5px;color:#475569">· ${luaEsc(r.obs)}</span>`:''}${r.asistencia?` <span style="font-size:11.5px;color:#94a3b8">· Asist. ${luaEsc(aduPct(r.asistencia))}</span>`:''}`; };
    const verTodos=!!luaF.finTodos;
    const lista=adultos&&!verTodos?al.filter(sugerido):al;
    const filas=lista.map(a=>`<tr><td><input type="checkbox" class="lua-fin" value="${a.id}"${sugerido(a)?' checked':''}></td><td>${luaEsc(a.dni)}</td><td>${luaEsc(a.nombre)}</td>${adultos?`<td>${condTxt(a)}</td><td>${sit(a)}</td>`:''}</tr>`).join('');
    const ayuda=adultos?luaNota(`Condición traída del <strong>Cuadro de Calificación ${luaAnio()}</strong>. ${marcados?`Se muestran los <strong>${marcados}</strong> estudiante(s) cuya condición corresponde a «${luaEsc(mo)}»; revisá antes de grabar.`:`Ningún estudiante tiene en el cuadro una condición que corresponda a «${luaEsc(mo)}».`}
      <label style="display:inline-flex;gap:6px;align-items:center;margin-left:8px;font-size:12.5px"><input type="checkbox" ${verTodos?'checked':''} onchange="luaF.finTodos=this.checked;luaRefresh()"> Mostrar también los demás estudiantes del curso</label>`):'';
    html+=ayuda+luaCard(`Estudiantes ${adultos?'del curso':'cursando en'} ${luaEsc(c)} → «${luaEsc(mo)}»`,lista.length?`<div style="overflow-x:auto"><table><thead><tr><th><input type="checkbox" title="Tildar todos" onchange="document.querySelectorAll('.lua-fin').forEach(x=>x.checked=this.checked)"></th><th>Documento</th><th>Alumno</th>${adultos?'<th>Cuadro de Calificación</th><th>Situación actual</th>':''}</tr></thead><tbody>${filas}</tbody></table></div><button class="btn btn-success" style="margin-top:12px" onclick="luaFinalGrabar()">Grabar</button>`:`<div class="empty-msg">${adultos&&al.length?'Ningún estudiante con esa condición en el Cuadro de Calificación.':'No hay estudiantes en este curso.'}</div>`);
  }
  return html;
}
function luaFinalGrabar(){
  const ids=luaChecked('lua-fin').map(Number); if(!ids.length){ alert('Tildá los alumnos.'); return; }
  ids.forEach(id=>{ const a=DB.alumnos.find(x=>x.id===id); if(a) luaAplicarMotivo(a,luaF.finM); });
  luaF={}; luaGuardar('Finalización de cursado registrada.');
}

// ── 5. PASES ────────────────────────────────────────────────────────
function luaBuscarAlumnoGlobal(dni){
  const d=luaNorm(dni), res=[];
  Object.keys(INST_DATA).forEach(k=>{ const data=INST_DATA[k]; (data.alumnos||[]).forEach(a=>{
    if(luaNorm(a.dni)===d && a.estado==='activo' && data!==DB){ const inst=INSTITUCIONES.find(i=>String(i.id)===String(k)); res.push({instId:isNaN(Number(k))?k:Number(k),instNombre:inst?inst.nombre:('Institución '+k),alumno:a}); } }); });
  return res;
}
function luaInstId(){ return (typeof _instIdActual==='function'&&_instIdActual()!=null)?_instIdActual():currentInstitucionId; }
const luaInstN=id=>{ const i=INSTITUCIONES.find(x=>String(x.id)===String(id)); return i?i.nombre:'—'; };
const luaPaseOrigen=p=>p.origenExterno?`${luaEsc(p.origenExterno)} <span class="badge badge-gray">fuera del sistema</span>`:luaEsc(luaInstN(p.origenInstId));
const luaPaseDestino=p=>p.destinoExterno?`${luaEsc(p.destinoExterno)} <span class="badge badge-gray">fuera del sistema</span>`:luaEsc(luaInstN(p.destinoInstId));
function luaPases(){
  const sub=luaSub.pases;
  const entrantes=DB.pases.filter(p=>p.rol==='destino'&&p.estado==='Pendiente destino').length;
  const tabs=luaSubTabs('pases',[['solicitud',`Pases hacia este establecimiento${entrantes?` (${entrantes})`:''}`],['autorizacion','Pases desde este establecimiento'],['otorgados','Pases Otorgados'],['rechazados','Pases rechazados']]);
  if(sub==='solicitud'){
    const porAceptar=DB.pases.filter(p=>p.rol==='destino'&&p.estado==='Pendiente destino');
    const mis=DB.pases.filter(p=>p.rol==='destino'&&p.estado!=='Pendiente destino').sort((a,b)=>b.fecha.localeCompare(a.fecha));
    const habilitados=porAceptar.length?luaCard('📥 Pases habilitados por otros establecimientos hacia este (pendientes de su aceptación)',
      `<table><thead><tr><th>Fecha</th><th>Documento</th><th>Alumno</th><th>Curso de origen</th><th>Curso propuesto</th><th>Origen</th><th>Motivo</th><th></th></tr></thead><tbody>${porAceptar.map(p=>`<tr><td>${p.fecha}</td><td>${luaEsc(p.alumnoDni)}</td><td>${luaEsc(p.alumnoNombre)}</td><td>${luaEsc(p.cursoOrigen||'—')}</td><td>${luaEsc(p.curso||'A definir')}</td><td>${luaPaseOrigen(p)}</td><td>${luaEsc(p.motivo||'')}</td>
        <td style="white-space:nowrap"><button class="btn btn-success btn-sm" onclick="luaPaseAceptarDestino(${p.pedidoId})">✅ Aceptar</button> <button class="btn btn-danger btn-sm" onclick="luaPaseRechazarDestino(${p.pedidoId})">✗</button></td></tr>`).join('')}</tbody></table>`):'';
    return tabs+habilitados+luaCard('Solicitudes de pase de este establecimiento',
      (mis.length?`<table><thead><tr><th>Fecha</th><th>Documento</th><th>Alumno</th><th>Curso</th><th>Año lectivo</th><th>Origen</th><th>Estado del pase</th><th></th></tr></thead><tbody>${mis.map(p=>`<tr><td>${p.fecha}</td><td>${luaEsc(p.alumnoDni)}</td><td>${luaEsc(p.alumnoNombre)}</td><td>${luaEsc(p.curso)}</td><td>${p.anio}</td><td>${luaPaseOrigen(p)}</td><td style="font-weight:700">${p.estado==='Rechazado'?'Rechazado origen':p.estado}</td>
        <td style="white-space:nowrap">${p.estado==='Pendiente documentación'?`<button class="btn btn-success btn-sm" onclick="luaPaseConfirmarExterno(${p.pedidoId})" title="Ya se recibió la documentación del establecimiento de origen">✅ Confirmar ingreso</button> <button class="btn btn-danger btn-sm" onclick="luaPaseCancelarExterno(${p.pedidoId})" title="Cancelar el pedido">✗</button>`:''}</td></tr>`).join('')}</tbody></table>`:'<div class="empty-msg">Sin registros que mostrar</div>')
      +`<button class="btn btn-success btn-sm" style="margin-top:12px" onclick="luaPaseNuevo()">📥 Solicitar pase de un alumno de otra institución</button>`);
  }
  if(sub==='autorizacion'){
    const pend=DB.pases.filter(p=>p.rol==='origen'&&p.estado==='Pendiente origen');
    const enviados=DB.pases.filter(p=>p.rol==='origen'&&p.estado==='Pendiente destino');
    const btnHabilitar=`<button class="btn btn-primary btn-sm" onclick="luaPaseHabilitar()">📤 Habilitar pase de un alumno hacia otra institución</button>`;
    return tabs+luaCard('Pedidos de pase hacia otros establecimientos (pendientes de su autorización)',
      pend.length?`<table><thead><tr><th></th><th>Pedido</th><th>Documento</th><th>Alumno</th><th>Fecha de solicitud</th><th>Curso</th><th>Año</th><th>Destino</th><th>Estado</th></tr></thead><tbody>${pend.map(p=>`<tr><td><input type="checkbox" class="lua-pase" value="${p.pedidoId}"></td><td>${p.pedidoId%100000}</td><td>${luaEsc(p.alumnoDni)}</td><td>${luaEsc(p.alumnoNombre)}</td><td>${p.fecha}</td><td>${luaEsc(p.curso)}</td><td>${p.anio}</td><td>${luaPaseDestino(p)}</td><td>${p.estado}</td></tr>`).join('')}</tbody></table>
        <div class="form-grid-2" style="margin-top:14px">${formGroup('Indique la acción que desea realizar',`<select class="form-input" id="lua-pase-acc">${luaOpts(['Autorizar Pases','Rechazar Pases'],'')}</select>`)}
        ${formGroup('En caso de RECHAZO, indique el motivo',`<input class="form-input" id="lua-pase-mot">`)}</div>
        <button class="btn btn-success" onclick="luaPaseResolver()">Grabar</button>`:'<div class="empty-msg">No hay pedidos de pase pendientes.</div>')
      +luaCard('Pases habilitados por este establecimiento',
        (enviados.length?`<table><thead><tr><th>Fecha</th><th>Documento</th><th>Alumno</th><th>Curso</th><th>Destino</th><th>Estado</th></tr></thead><tbody>${enviados.map(p=>`<tr><td>${p.fecha}</td><td>${luaEsc(p.alumnoDni)}</td><td>${luaEsc(p.alumnoNombre)}</td><td>${luaEsc(p.cursoOrigen||p.curso||'')}</td><td>${luaPaseDestino(p)}</td><td style="font-weight:700;color:#92400e">Esperando aceptación del destino</td></tr>`).join('')}</tbody></table>`:'<div class="empty-msg" style="margin-bottom:10px">No hay pases habilitados pendientes.</div>')
        +btnHabilitar);
  }
  if(sub==='otorgados'){
    const l=DB.pases.filter(p=>p.rol==='origen'&&p.estado==='Autorizado');
    return tabs+luaCard('Detalle de pases otorgados',l.length?`<table><thead><tr><th>Pedido</th><th>Documento</th><th>Alumno</th><th>Fecha</th><th>Curso</th><th>Año</th><th>Establecimiento destino</th><th>Estado</th></tr></thead><tbody>${l.map(p=>`<tr><td>${p.pedidoId%100000}</td><td>${luaEsc(p.alumnoDni)}</td><td>${luaEsc(p.alumnoNombre)}</td><td>${p.fecha}</td><td>${luaEsc(p.curso||p.cursoOrigen||'')}</td><td>${p.anio}</td><td>${luaPaseDestino(p)}</td><td>${p.estado}</td></tr>`).join('')}</tbody></table>`:'<div class="empty-msg">Sin pases otorgados.</div>');
  }
  const l=DB.pases.filter(p=>p.estado==='Rechazado');
  return tabs+luaCard('Detalle de pases rechazados',l.length?`<table><thead><tr><th>Documento</th><th>Alumno</th><th>Fecha</th><th>Curso</th><th>Año</th><th>Origen</th><th>Destino</th><th>Motivo del rechazo</th></tr></thead><tbody>${l.map(p=>`<tr><td>${luaEsc(p.alumnoDni)}</td><td>${luaEsc(p.alumnoNombre)}</td><td>${p.fecha}</td><td>${luaEsc(p.curso||'')}</td><td>${p.anio}</td><td>${luaPaseOrigen(p)}</td><td>${luaPaseDestino(p)}</td><td>${luaEsc(p.motivoRechazo||'')}</td></tr>`).join('')}</tbody></table>`:'<div class="empty-msg">Sin pases rechazados.</div>');
}

// ── Pase ENTRANTE: este establecimiento pide un alumno de otro ──
function luaPaseNuevo(){
  showModal('Solicitar pase de un alumno de otra institución',`<div class="form-grid-2">
    ${formGroup('Documento del alumno',`<input class="form-input" id="lua-ps-dni" onchange="luaPaseBuscar()">`,true)}
    ${formGroup('Institución de origen',`<select class="form-input" id="lua-ps-org" onchange="luaPaseOrgCambio()"><option value="">Ingresá el documento…</option><option value="ext">Otra institución (fuera del sistema)</option></select>`,true)}
    ${formGroup('Apellido del alumno',`<input class="form-input" id="lua-ps-ape" readonly style="background:#f1f5f9">`)}
    ${formGroup('Nombre del alumno',`<input class="form-input" id="lua-ps-nom" readonly style="background:#f1f5f9">`)}
    <div id="lua-ps-ext-wrap" style="display:none;grid-column:1/-1">${formGroup('Nombre del establecimiento de origen',`<input class="form-input" id="lua-ps-ext" placeholder="Ej.: Escuela Secundaria N° 12 — Concordia">`,true)}</div>
    ${formGroup('Indique el curso para el pase',`<select class="form-input" id="lua-ps-curso">${luaCursoOpts('')}</select>`,true)}
    ${formGroup('Indique el año para el pase',`<input class="form-input" type="number" id="lua-ps-anio" value="${luaAnio()}">`)}
    ${formGroup('Indique el motivo del pase',`<input class="form-input" id="lua-ps-mot">`)}</div>
    <div id="lua-ps-msg" style="font-size:12px;color:#64748b;margin-top:6px"></div>
    <div style="display:flex;gap:8px;margin-top:10px"><button class="btn btn-success" onclick="luaPaseGuardar()">Grabar</button><button class="btn btn-ghost" onclick="closeModal()">Cancelar</button></div>`);
}
function luaPaseBuscar(){
  const res=luaBuscarAlumnoGlobal(luaGet('lua-ps-dni')); window._luaPaseRes=res;
  const sel=document.getElementById('lua-ps-org');
  sel.innerHTML='<option value="">Seleccione</option>'+res.map((r,i)=>`<option value="${i}">${luaEsc(r.instNombre)}</option>`).join('')+'<option value="ext">Otra institución (fuera del sistema)</option>';
  const x=res.length?luaApeNom(res[0].alumno):null;
  document.getElementById('lua-ps-ape').value=x?x.ape:''; document.getElementById('lua-ps-nom').value=x?x.nom:'';
  document.getElementById('lua-ps-msg').textContent=res.length?'':'No se encontró un alumno activo con ese documento en otra institución del sistema: elegí "Otra institución (fuera del sistema)" y completá sus datos.';
  sel.value=res.length===1?'0':(res.length?'':'ext');
  luaPaseOrgCambio();
}
function luaPaseOrgCambio(){
  const ext=luaGet('lua-ps-org')==='ext';
  document.getElementById('lua-ps-ext-wrap').style.display=ext?'':'none';
  ['lua-ps-ape','lua-ps-nom'].forEach(id=>{ const el=document.getElementById(id); el.readOnly=!ext; el.style.background=ext?'':'#f1f5f9'; });
}
function luaPaseGuardar(){
  const res=window._luaPaseRes||[], i=luaGet('lua-ps-org'), curso=luaGet('lua-ps-curso'), anio=parseInt(luaGet('lua-ps-anio')), miId=luaInstId();
  if(i==='ext'){
    const dni=luaGet('lua-ps-dni').trim(), ape=luaGet('lua-ps-ape').trim(), nom=luaGet('lua-ps-nom').trim(), ext=luaGet('lua-ps-ext').trim();
    if(!dni||!ape||!nom||!ext||!curso){ alert('Completá documento, apellido, nombre, establecimiento de origen y curso.'); return; }
    DB.pases.push({id:luaId(),rol:'destino',pedidoId:luaId(),fecha:luaHoy(),alumnoDni:dni,alumnoNombre:ape+', '+nom,alumnoApellido:ape,alumnoNombres:nom,
      origenExterno:ext,origenInstId:null,destinoInstId:miId,curso,anio,motivo:luaGet('lua-ps-mot'),estado:'Pendiente documentación',motivoRechazo:''});
    guardarEstado(); showToast('Pedido de pase registrado. Confirmá el ingreso cuando recibas la documentación.'); closeModal(); luaTab='pases'; luaSub.pases='solicitud'; navigate('lua');
    return;
  }
  if(i===''||!res[i]||!curso){ alert('Completá documento, institución de origen y curso.'); return; }
  const r=res[i], al=r.alumno;
  const ao=luaAnioCurso(al.curso), ad=luaAnioCurso(curso);
  if(ao&&ad&&(ad<ao||ad>ao+1)&&!confirm(`El curso solicitado (${curso}) no es correlativo al que cursa el alumno (${al.curso}). ¿Solicitar el pase igualmente?`)) return;
  const base={pedidoId:luaId(),fecha:luaHoy(),alumnoDni:al.dni,alumnoNombre:al.nombre,alumnoId:al.id,origenInstId:r.instId,destinoInstId:miId,curso,cursoOrigen:al.curso,anio,motivo:luaGet('lua-ps-mot'),estado:'Pendiente origen',motivoRechazo:''};
  luaEnsure(INST_DATA[r.instId]);
  DB.pases.push({...base,id:luaId(),rol:'destino'});
  INST_DATA[r.instId].pases.push({...base,id:luaId(),rol:'origen'});
  guardarEstado(); showToast('Solicitud de pase realizada correctamente.'); closeModal(); luaTab='pases'; luaSub.pases='solicitud'; navigate('lua');
}
// Pedido a una escuela fuera del sistema: al recibir la documentación se da el alta.
function luaPaseConfirmarExterno(pid){
  const p=DB.pases.find(x=>x.pedidoId===pid&&x.rol==='destino'); if(!p) return;
  if(!confirm(`¿Confirmar el ingreso de ${p.alumnoNombre} al curso ${p.curso}?`)) return;
  let a=DB.alumnos.find(x=>luaNorm(x.dni)===luaNorm(p.alumnoDni));
  if(!a){ a={id:luaId(),nombre:p.alumnoNombre,apellido:p.alumnoApellido||luaApeNom(p.alumnoNombre?{nombre:p.alumnoNombre}:{}).ape,nombres:p.alumnoNombres||'',dni:p.alumnoDni,curso:p.curso,estado:'activo'}; DB.alumnos.push(a); }
  a.curso=p.curso; a.estado='activo';
  DB.movimientosAlumnos.push({id:luaId(),alumnoId:a.id,anio:p.anio||luaAnio(),fecha:luaHoy(),curso:p.curso,estado:'Cursando',motivo:`Pase desde ${p.origenExterno}`});
  p.estado='Autorizado'; p.alumnoId=a.id;
  luaGuardar('Ingreso por pase confirmado.');
}
function luaPaseCancelarExterno(pid){
  const p=DB.pases.find(x=>x.pedidoId===pid&&x.rol==='destino'); if(!p) return;
  const mot=prompt('Motivo de la cancelación del pedido:'); if(mot===null) return;
  p.estado='Rechazado'; p.motivoRechazo=mot||'Cancelado por el establecimiento';
  luaGuardar('Pedido cancelado.');
}

// ── Pase SALIENTE: este establecimiento habilita el pase de su alumno a otro ──
function luaPaseHabilitar(){
  const miId=luaInstId();
  const alumnos=DB.alumnos.filter(a=>a.estado==='activo').sort((a,b)=>String(a.nombre).localeCompare(String(b.nombre),'es'));
  const otras=INSTITUCIONES.filter(i=>String(i.id)!==String(miId)&&i.estado!=='suspendida');
  showModal('Habilitar pase hacia otra institución',`<div class="form-grid-2">
    ${formGroup('Alumno',`<select class="form-input" id="lua-ph-al"><option value="">— Seleccioná —</option>${alumnos.map(a=>`<option value="${a.id}">${luaEsc(a.nombre)} · ${luaEsc(a.dni||'')} · ${luaEsc(a.curso||'')}</option>`).join('')}</select>`,true)}
    ${formGroup('Institución de destino',`<select class="form-input" id="lua-ph-dest" onchange="luaPaseHabDestino()"><option value="">— Seleccioná —</option>${otras.map(i=>`<option value="${i.id}">${luaEsc(i.nombre)}</option>`).join('')}<option value="ext">Otra institución (fuera del sistema)</option></select>`,true)}
    <div id="lua-ph-ext-wrap" style="display:none;grid-column:1/-1">${formGroup('Nombre del establecimiento de destino',`<input class="form-input" id="lua-ph-ext">`,true)}</div>
    <div id="lua-ph-curso-wrap">${formGroup('Curso propuesto en el destino',`<select class="form-input" id="lua-ph-curso"><option value="">A definir por el destino</option></select>`)}</div>
    ${formGroup('Año lectivo',`<input class="form-input" type="number" id="lua-ph-anio" value="${luaAnio()}">`)}
    ${formGroup('Motivo del pase',`<input class="form-input" id="lua-ph-mot">`)}</div>
    <div style="font-size:12px;color:#64748b;margin-top:6px">Si el destino está en el sistema, el pase queda pendiente hasta que esa institución lo acepte. Si está fuera del sistema, el pase se otorga en el momento y el alumno pasa a "trasladado".</div>
    <div style="display:flex;gap:8px;margin-top:10px"><button class="btn btn-success" onclick="luaPaseHabGuardar()">Habilitar pase</button><button class="btn btn-ghost" onclick="closeModal()">Cancelar</button></div>`);
}
function luaPaseHabDestino(){
  const d=luaGet('lua-ph-dest'), ext=d==='ext';
  document.getElementById('lua-ph-ext-wrap').style.display=ext?'':'none';
  document.getElementById('lua-ph-curso-wrap').style.display=ext?'none':'';
  const data=!ext&&d?INST_DATA[d]:null;
  document.getElementById('lua-ph-curso').innerHTML='<option value="">A definir por el destino</option>'+((data&&data.cursos)||[]).filter(c=>c.estado!=='baja').map(c=>`<option value="${luaEsc(c.nombre)}">${luaEsc(c.nombre)}</option>`).join('');
}
function luaMarcarTrasladado(a, destinoTxt){
  const m=luaMovActual(a); if(m){ m.estado='En transición'; m.motivo='Pase a otro establecimiento'+(destinoTxt?` (${destinoTxt})`:''); }
  a.estado='trasladado';
}
function luaPaseHabGuardar(){
  const alId=Number(luaGet('lua-ph-al')), d=luaGet('lua-ph-dest'), anio=parseInt(luaGet('lua-ph-anio'))||luaAnio(), mot=luaGet('lua-ph-mot');
  const a=DB.alumnos.find(x=>x.id===alId);
  if(!a||!d){ alert('Elegí el alumno y la institución de destino.'); return; }
  const miId=luaInstId();
  const base={pedidoId:luaId(),fecha:luaHoy(),alumnoDni:a.dni,alumnoNombre:a.nombre,alumnoId:a.id,origenInstId:miId,cursoOrigen:a.curso,anio,motivo:mot,motivoRechazo:'',iniciadoPor:'origen'};
  if(DB.pases.some(p=>p.alumnoId===a.id&&p.rol==='origen'&&['Pendiente origen','Pendiente destino'].includes(p.estado))){ alert('Ese alumno ya tiene un pase en trámite.'); return; }
  if(d==='ext'){
    const ext=luaGet('lua-ph-ext').trim(); if(!ext){ alert('Indicá el establecimiento de destino.'); return; }
    if(!confirm(`¿Otorgar el pase de ${a.nombre} a ${ext}? El alumno quedará como trasladado.`)) return;
    DB.pases.push({...base,id:luaId(),rol:'origen',destinoInstId:null,destinoExterno:ext,curso:'',estado:'Autorizado'});
    luaMarcarTrasladado(a, ext);
    guardarEstado(); showToast('Pase otorgado.'); closeModal(); luaTab='pases'; luaSub.pases='otorgados'; navigate('lua');
    return;
  }
  const dest=isNaN(Number(d))?d:Number(d), dData=luaEnsure(INST_DATA[dest]);
  const full={...base,destinoInstId:dest,curso:luaGet('lua-ph-curso'),estado:'Pendiente destino'};
  DB.pases.push({...full,id:luaId(),rol:'origen'});
  dData.pases.push({...full,id:luaId(),rol:'destino'});
  guardarEstado(); showToast('Pase habilitado: queda pendiente de aceptación por la institución de destino.'); closeModal(); luaTab='pases'; luaSub.pases='autorizacion'; navigate('lua');
}
// El destino acepta un pase habilitado por el origen: se copia el alumno con su curso.
function luaPaseAceptarDestino(pid){
  const pd=DB.pases.find(p=>p.pedidoId===pid&&p.rol==='destino'); if(!pd) return;
  showModal('Aceptar pase',`<p style="font-size:14px">Aceptar el pase de <strong>${luaEsc(pd.alumnoNombre)}</strong> desde ${luaPaseOrigen(pd)}.</p>
    ${formGroup('Curso en este establecimiento',`<select class="form-input" id="lua-pa-curso">${luaCursoOpts(pd.curso)}</select>`,true)}
    <div style="display:flex;gap:8px;margin-top:10px"><button class="btn btn-success" onclick="luaPaseAceptarOk(${pid})">Aceptar pase</button><button class="btn btn-ghost" onclick="closeModal()">Cancelar</button></div>`);
}
function luaPaseAceptarOk(pid){
  const curso=luaGet('lua-pa-curso'); if(!curso){ alert('Elegí el curso.'); return; }
  const pd=DB.pases.find(p=>p.pedidoId===pid&&p.rol==='destino'); if(!pd) return;
  const oData=luaEnsure(INST_DATA[pd.origenInstId]||{}); const po=(oData.pases||[]).find(p=>p.pedidoId===pid&&p.rol==='origen');
  const ao=(oData.alumnos||[]).find(x=>x.id===pd.alumnoId);
  let a=DB.alumnos.find(x=>luaNorm(x.dni)===luaNorm(pd.alumnoDni));
  if(!a){ a=ao?{...ao,id:luaId()}:{id:luaId(),nombre:pd.alumnoNombre,dni:pd.alumnoDni}; DB.alumnos.push(a); }
  a.curso=curso; a.estado='activo';
  DB.movimientosAlumnos.push({id:luaId(),alumnoId:a.id,anio:pd.anio||luaAnio(),fecha:luaHoy(),curso,estado:'Cursando',motivo:'Pase desde otro establecimiento'});
  if(ao) luaMarcarTrasladado(ao, luaInstN(luaInstId()));
  pd.estado='Autorizado'; pd.curso=curso;
  if(po){ po.estado='Autorizado'; po.curso=curso; }
  closeModal(); luaGuardar('Pase aceptado: el alumno quedó inscripto en '+curso+'.');
}
function luaPaseRechazarDestino(pid){
  const pd=DB.pases.find(p=>p.pedidoId===pid&&p.rol==='destino'); if(!pd) return;
  const mot=prompt('Motivo del rechazo del pase:'); if(mot===null) return;
  if(!mot.trim()){ alert('Indicá el motivo.'); return; }
  const oData=INST_DATA[pd.origenInstId]; const po=oData&&(oData.pases||[]).find(p=>p.pedidoId===pid&&p.rol==='origen');
  pd.estado='Rechazado'; pd.motivoRechazo=mot; if(po){ po.estado='Rechazado'; po.motivoRechazo=mot; }
  luaGuardar('Pase rechazado.');
}
function luaPaseResolver(){
  const ids=luaChecked('lua-pase').map(Number), acc=luaGet('lua-pase-acc'), mot=luaGet('lua-pase-mot').trim();
  if(!ids.length||!acc){ alert('Tildá los pedidos y elegí la acción.'); return; }
  if(acc==='Rechazar Pases'&&!mot){ alert('Indicá el motivo del rechazo.'); return; }
  ids.forEach(pid=>{
    const po=DB.pases.find(p=>p.pedidoId===pid&&p.rol==='origen'); if(!po) return;
    const dData=luaEnsure(INST_DATA[po.destinoInstId]); const pd=dData.pases.find(p=>p.pedidoId===pid&&p.rol==='destino');
    if(acc==='Rechazar Pases'){ po.estado='Rechazado'; po.motivoRechazo=mot; if(pd){ pd.estado='Rechazado'; pd.motivoRechazo=mot; } return; }
    po.estado='Autorizado'; if(pd) pd.estado='Autorizado';
    const a=DB.alumnos.find(x=>x.id===po.alumnoId);
    if(a){
      luaMarcarTrasladado(a, luaInstN(po.destinoInstId));
      const copia={...a,id:luaId(),curso:po.curso,estado:'activo'};
      dData.alumnos.push(copia);
      dData.movimientosAlumnos.push({id:luaId(),alumnoId:copia.id,anio:po.anio||luaAnio(),fecha:luaHoy(),curso:po.curso,estado:'Cursando',motivo:'Pase desde otro establecimiento'});
    }
  });
  guardarEstado(); showToast(acc==='Autorizar Pases'?'Pases autorizados.':'Pases rechazados.'); luaRefresh();
}

// ── 6. EGRESADOS ────────────────────────────────────────────────────
function luaEgresados(){
  const l=DB.alumnos.filter(a=>a.estado==='egresado');
  return luaCard('Estudiantes egresados de la institución',l.length?`<table><thead><tr><th>Documento</th><th>Alumno</th><th>Último curso</th><th>Año de egreso</th><th></th></tr></thead><tbody>${l.map(a=>{const m=luaMovActual(a);return `<tr><td>${luaEsc(a.dni)}</td><td>${luaEsc(a.nombre)}</td><td>${luaEsc(a.curso||'')}</td><td>${m?m.anio:''}</td><td><button class="btn btn-ghost btn-sm" onclick="luaCertificado(${a.id},'egreso')">📄 Certificado</button></td></tr>`;}).join('')}</tbody></table>`:'<div class="empty-msg">No hay estudiantes egresados.</div>');
}

// ── 7. HISTORIAL DEL ALUMNADO ───────────────────────────────────────
function luaHistorial(){
  const q=(luaF.hq||'').toLowerCase();
  const l=DB.alumnos.filter(a=>!q||a.nombre.toLowerCase().includes(q)||luaNorm(a.dni).includes(luaNorm(q))&&luaNorm(q));
  return luaCard('Historial del alumnado — estado y movimientos escolares',
    `<input class="search-input" placeholder="🔍 Buscar por nombre o documento..." value="${luaEsc(luaF.hq||'')}" onchange="luaSet('hq',this.value)" style="margin-bottom:12px">`
    +(l.length?l.map(a=>{const m=luaMovActual(a);const movs=luaMovs(a);
      return `<details style="border-bottom:1px solid #f1f5f9;padding:8px 0"><summary style="cursor:pointer;font-size:13px"><strong>${luaEsc(a.nombre)}</strong> · ${luaEsc(a.dni||'')} · ${luaEsc(a.curso||'—')} · <span style="font-weight:700">${m?m.estado:'—'}</span>${m&&m.motivo?' ('+luaEsc(m.motivo)+')':''}</summary>
        <table style="margin:8px 0 4px"><thead><tr><th>Año lectivo</th><th>Fecha</th><th>Curso</th><th>Estado</th><th>Motivo de transición</th></tr></thead><tbody>${movs.map(x=>`<tr><td>${x.anio}</td><td>${fmtDate(x.fecha)}</td><td>${luaEsc(x.curso)}</td><td>${x.estado}</td><td>${luaEsc(x.motivo||'---')}</td></tr>`).join('')}</tbody></table></details>`;}).join(''):'<div class="empty-msg">Sin alumnos.</div>'));
}

// ── 8. HERRAMIENTAS CORRECTIVAS ─────────────────────────────────────
function luaCorrectivas(){
  const trans=DB.alumnos.filter(a=>luaMovActual(a)&&luaMovActual(a).estado==='En transición'&&a.estado==='activo'||['egresado','inactivo','trasladado'].includes(a.estado));
  const alOpts=l=>'<option value="">— Seleccioná alumno —</option>'+l.map(a=>`<option value="${a.id}">${luaEsc(a.nombre)} — ${luaEsc(a.curso||'')}</option>`).join('');
  return luaNota('Estas herramientas corrigen movimientos cargados por error. Quedan registradas en el historial del alumno.','warn')
   +luaCard('Cambio de motivo de transición',`<div class="form-grid-2">${formGroup('Alumno en transición',`<select class="form-input" id="lua-ct-al">${alOpts(trans)}</select>`)}
     ${formGroup('Nuevo motivo de transición',`<select class="form-input" id="lua-ct-mo">${luaOpts(LUA_MOTIVOS,'','— Seleccioná —')}</select>`)}</div><button class="btn btn-success btn-sm" onclick="luaCorrMotivo()">Grabar</button>`)
   +luaCard('En transición por error / Reasignación por error',`<div style="font-size:12.5px;color:#64748b;margin-bottom:10px">Ubica al estudiante en el curso que cursa en el presente ciclo lectivo (incluso si no es correlativo al anterior).</div>
     <div class="form-grid-2">${formGroup('Alumno',`<select class="form-input" id="lua-cr-al">${alOpts(DB.alumnos)}</select>`)}
     ${formGroup('Curso al cual va a reasignar',`<select class="form-input" id="lua-cr-cu">${luaCursoOpts('')}</select>`)}</div><button class="btn btn-success btn-sm" onclick="luaCorrReasignar()">Grabar</button>`)
   +luaCard('Elimina último movimiento',`<div style="font-size:12.5px;color:#64748b;margin-bottom:10px">Elimina el último movimiento escolar del alumno (sólo si tiene más de uno).</div>
     <div class="form-grid-2">${formGroup('Alumno',`<select class="form-input" id="lua-ce-al">${alOpts(DB.alumnos.filter(a=>luaMovs(a).length>1))}</select>`)}</div><button class="btn btn-danger btn-sm" onclick="luaCorrEliminar()">Eliminar último movimiento</button>`);
}
function luaCorrMotivo(){
  const a=DB.alumnos.find(x=>x.id===Number(luaGet('lua-ct-al'))), mo=luaGet('lua-ct-mo'); if(!a||!mo){ alert('Elegí alumno y motivo.'); return; }
  if(a.estado!=='activo') a.estado='activo';
  luaAplicarMotivo(a,mo); luaGuardar('Motivo de transición actualizado.');
}
function luaCorrReasignar(){
  const a=DB.alumnos.find(x=>x.id===Number(luaGet('lua-cr-al'))), c=luaGet('lua-cr-cu'); if(!a||!c){ alert('Elegí alumno y curso.'); return; }
  a.curso=c; a.estado='activo';
  DB.movimientosAlumnos.push({id:luaId(),alumnoId:a.id,anio:luaAnio(),fecha:luaHoy(),curso:c,estado:'Cursando',motivo:'Reasignación por error'});
  luaGuardar('Alumno reasignado: '+a.nombre+' → '+c);
}
function luaCorrEliminar(){
  const a=DB.alumnos.find(x=>x.id===Number(luaGet('lua-ce-al'))); if(!a){ alert('Elegí un alumno.'); return; }
  if(!confirm('¿Eliminar el último movimiento de '+a.nombre+'?')) return;
  const ms=luaMovs(a); const ult=ms[ms.length-1]; const prev=ms[ms.length-2];
  DB.movimientosAlumnos=DB.movimientosAlumnos.filter(m=>m.id!==ult.id);
  if(prev){ a.curso=prev.curso; a.estado=prev.estado==='Cursando'?'activo':a.estado; }
  luaGuardar('Último movimiento eliminado.');
}

// ── 9. BOLETINES ────────────────────────────────────────────────────
function luaCerrada(curso,periodo,anio){ return DB.cierreNotas.some(c=>c.curso===curso&&c.periodo===periodo&&c.anio===anio&&c.cerrada); }
// Materias de un curso de adultos: en Capacitación laboral / Formación
// profesional es la propia denominación; además las de designaciones,
// plazas y cuadros ya cargados para ese curso.
function luaMateriasAdultos(curso){
  const c=(DB.cursos||[]).find(x=>x.nombre===curso)||{}, s=new Set();
  if(c.denominacion) s.add(c.denominacion);
  (DB.designaciones||[]).forEach(d=>{ if(d.curso===curso&&d.materia) s.add(d.materia); });
  (DB.plazas||[]).forEach(p=>{ if(p.curso===curso&&p.materia) s.add(p.materia); });
  (DB.calificacionesAdultos||[]).forEach(r=>{ if(r.curso===curso&&r.materia) s.add(r.materia); });
  return s.size?[...s]:luaMateriasCurso();
}
function luaMateriasCurso(){
  const s=new Set(DB.notas.map(n=>n.materia)); ['Matemática','Lengua','Historia','Geografía','Biología','Física','Química','Inglés','Educación Física'].forEach(m=>s.add(m));
  DB.configBoletin[0].extras.forEach(e=>s.add(e.materia)); return [...s].sort();
}
