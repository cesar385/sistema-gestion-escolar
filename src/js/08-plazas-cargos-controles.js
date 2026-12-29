// ══════════════════════════════════════════════════════════════
// PLAZAS
// ══════════════════════════════════════════════════════════════
const TIPO_CIERRE_LABEL = { permanente:'Permanente', fecha_limite:'Fecha límite', sin_cierre:'Sin cierre' };
const TIPO_CIERRE_COLOR = { permanente:'#166534', fecha_limite:'#854d0e', sin_cierre:'#1e40af' };
const TIPO_CIERRE_BADGE = {
  permanente: '<span class="badge badge-green">Permanente</span>',
  fecha_limite:'<span class="badge badge-yellow">Fecha límite</span>',
  sin_cierre:  '<span class="badge badge-blue">Sin cierre</span>',
};
const TURNOS = ['Mañana','Tarde','Noche','Rotativo'];

function badgePlazaEstado(p){
  if(p.estado==='cerrada') return `<span class="badge badge-red">${p.bajaAutomatica||(p.tipoCierre==='fecha_limite'&&p.fechaCierre)?'Baja':'Cerrada'}</span>`;
  const hoy=new Date().toISOString().split('T')[0];
  if(p.tipoCierre==='fecha_limite'&&p.fechaCierre&&p.fechaCierre<hoy)
    return '<span class="badge badge-red">Baja</span>';
  if(p.tipoCierre==='fecha_limite'&&p.fechaCierre){
    const dias=Math.ceil((new Date(p.fechaCierre)-new Date())/(1000*60*60*24));
    if(dias<=30) return `<span class="badge badge-yellow">Vence en ${dias}d</span>`;
  }
  return '<span class="badge badge-green">Activa</span>';
}

// ── Permisos: sólo el Administrador del sistema (o la cuenta de institución)
//    puede crear, editar, cerrar o habilitar/deshabilitar plazas directamente.
//    Director/a y Secretario/a sólo pueden SOLICITAR el alta al admin.
function canManagePlazas(){
  return currentUser && ['admin','institucion','director'].includes(currentUser.rol);
}
// Dar de alta (crear) o eliminar plazas y resolver las solicitudes de alta:
// sólo el Administrador. Director/a y Secretario/a solicitan el alta.
function canAltaPlazas(){ return !!currentUser && currentUser.rol==='admin'; }
// Roles con permiso para gestionar (crear/editar/aprobar/inactivar) designaciones y
// licencias de docentes y preceptores. Docentes y Preceptores sólo pueden VER las
// propias (Mis Designaciones / Mis Licencias), nunca gestionarlas.
function puedeGestionarPersonal(){
  return currentUser && ['admin','institucion','director','secretario'].includes(currentUser.rol);
}
// Validar títulos/capacitaciones/datos y tildar documentación: sólo el administrador.
function puedeValidarLegajo(){
  return currentUser && ['admin','institucion','director'].includes(currentUser.rol);
}
function badgeHabilitada(p){
  return p.habilitada===false
    ? '<span class="badge badge-red">🚫 Deshabilitada</span>'
    : '<span class="badge badge-green">✅ Habilitada</span>';
}
// Devuelve quién ocupa una plaza: un/a docente (vía designación activa) o un/a preceptor/a.
function plazaOcupante(nroPlaza){
  const desig=DB.designaciones.find(d=>d.nroPlaza===nroPlaza&&d.estado==='activa');
  if(desig){
    const doc=DB.docentes.find(d=>d.id===desig.docenteId);
    return {tipo:'docente', nombre:doc?`${doc.apellido}, ${doc.nombres}`:'—', detalle:desig.caracter, desig};
  }
  const prec=DB.preceptores.find(p=>p.nroPlaza===nroPlaza&&p.estado==='activo');
  if(prec) return {tipo:'preceptor', nombre:prec.nombre, detalle:'Preceptor/a', prec};
  return null;
}

// ══════════════════════════════════════════════════════════════
// COMPATIBILIDAD DE CARGOS (DOBLE ROL A CONTRATURNO)
// Un/a mismo/a docente puede ser también Preceptor/a y/o Secretario/a
// (o Director/a), y viceversa. Son compatibles siempre que los turnos
// de cada cargo NO se superpongan (deben ser a contraturno).
// ══════════════════════════════════════════════════════════════

// Turnos que un/a docente ya tiene comprometidos en la institución activa,
// contemplando sus 3 posibles frentes: designaciones docentes, cargo de
// Preceptor/a y cargo de Secretario/a o Director/a.
function turnosOcupadosDocente(docenteId, opts={}){
  const turnos=new Set();
  DB.designaciones.filter(d=>d.docenteId===docenteId&&d.estado==='activa'&&d.id!==opts.excludeDesigId).forEach(d=>{
    const pl=DB.plazas.find(p=>p.nroPlaza===d.nroPlaza);
    if(pl&&pl.turno) turnos.add(pl.turno);
  });
  DB.preceptores.filter(p=>p.docenteId===docenteId&&p.estado==='activo'&&p.id!==opts.excludePrecId).forEach(p=>{
    if(p.turno) turnos.add(p.turno);
  });
  USUARIOS.filter(u=>u.docenteId===docenteId&&(u.rol==='secretario'||u.rol==='director')&&u.estado!=='inactivo'&&u.id!==opts.excludeUserId&&u.institucionId===currentInstitucionId).forEach(u=>{
    if(u.turnoCargo) turnos.add(u.turnoCargo);
  });
  return [...turnos];
}
// Verifica si un turno nuevo es compatible (a contraturno) con los que ya tiene el docente.
// NOTA: la restricción de contraturno fue anulada a pedido — ya no bloquea la asignación
// de cargos aunque los turnos se superpongan. Se deja la función (y turnosOcupadosDocente/
// resumenCargosDocente) por si se usan en otros lados para mostrar información, pero
// siempre devuelve "ok".
function chequearCompatibilidadTurno(docenteId, turnoNuevo, opts={}){
  return {ok:true, conflictos:[]};
}
// Etiqueta legible de los cargos que ya tiene un/a docente, para mostrar en formularios.
function resumenCargosDocente(docenteId, opts={}){
  const partes=[];
  const desigs=DB.designaciones.filter(d=>d.docenteId===docenteId&&d.estado==='activa'&&d.id!==opts.excludeDesigId);
  desigs.forEach(d=>{
    const pl=DB.plazas.find(p=>p.nroPlaza===d.nroPlaza);
    partes.push(`Docente (${pl?.turno||'—'}) — ${d.materia}`);
  });
  DB.preceptores.filter(p=>p.docenteId===docenteId&&p.estado==='activo'&&p.id!==opts.excludePrecId).forEach(p=>{
    partes.push(`Preceptor/a (${p.turno})`);
  });
  USUARIOS.filter(u=>u.docenteId===docenteId&&(u.rol==='secretario'||u.rol==='director')&&u.estado!=='inactivo'&&u.id!==opts.excludeUserId&&u.institucionId===currentInstitucionId).forEach(u=>{
    partes.push(`${ROL_LABEL[u.rol]} (${u.turnoCargo||'sin turno'})`);
  });
  return partes;
}
// Vuelve a renderizar la sección actual respetando el rol activo
function refreshCurrentSection(){
  const r=currentUser.rol;
  if(r==='admin'||r==='institucion') renderAdmin(currentSection);
  else if(r==='director')   renderDirector(currentSection);
  else if(r==='secretario') renderSecretario(currentSection);
}
function toggleHabilitarPlaza(id){
  if(!canManagePlazas()) return;
  const p=DB.plazas.find(x=>x.id===id);
  if(!p) return;
  const activar = p.habilitada===false;
  if(!confirm(`¿${activar?'Habilitar':'Deshabilitar'} la plaza ${p.nroPlaza}? ${activar?'Podrá volver a utilizarse para designar docentes.':'No podrá utilizarse para designar docentes hasta que sea habilitada nuevamente.'}`)) return;
  p.habilitada = activar;
  refreshCurrentSection();
}

let _plazasFiltro='activas';
function _filtrarPlazas(filtro,q){
  const todas=DB.plazas;
  let data = filtro==='activas'  ? todas.filter(p=>p.estado!=='cerrada') :
             filtro==='cerradas' ? todas.filter(p=>p.estado==='cerrada') : todas;
  q=String(q||'').toLowerCase().trim();
  if(q) data=data.filter(p=>{ const oc=plazaOcupante(p.nroPlaza);
    return [p.nroPlaza,p.materia,p.curso,p.turno,p.nivel,oc&&oc.nombre].some(x=>String(x||'').toLowerCase().includes(q)); });
  return data.slice().sort((a,b)=>String(a.nroPlaza).localeCompare(String(b.nroPlaza),'es',{numeric:true}));
}
function _tablaPlazasHTML(filtro,q){
  const hoy=new Date().toISOString().split('T')[0];
  const data=_filtrarPlazas(filtro,q);
  const puedeGestionar=canManagePlazas();
  const cols=[
    {key:'nroPlaza', label:'Plaza', render:r=>`
      <code style="background:#dbeafe;color:#1e40af;padding:3px 8px;border-radius:6px;font-size:12px;font-weight:800;white-space:nowrap">${r.nroPlaza}</code>
      ${r.obs?`<div title="${r.obs}" style="font-size:10px;color:#94a3b8;margin-top:3px;max-width:110px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${r.obs}</div>`:''}`},
    {key:'materia', label:'Materia / Espacio', render:r=>`<div style="font-weight:600;color:#334155">${r.materia}</div>
      <div style="font-size:11px;color:#64748b">${[r.nivel, r.curso&&r.curso!=='—'?r.curso:'', r.horasCatedra?`${r.horasCatedra} hs`:''].filter(Boolean).join(' · ')}</div>`},
    {key:'turno',   label:'Turno',    render:r=>`<span class="badge ${r.turno==='Mañana'?'badge-blue':r.turno==='Tarde'?'badge-yellow':r.turno==='Noche'?'badge-purple':'badge-teal'}">${r.turno}</span>`},
    {key:'desig',   label:'Ocupación',render:r=>{
      const oc=plazaOcupante(r.nroPlaza);
      if(!oc) return '<span class="badge badge-gray">Vacante</span>';
      return `<div style="font-size:12px"><div style="font-weight:600;color:#334155">${oc.nombre}</div>
        <div style="margin-top:2px">${oc.tipo==='docente'?badgeCaracter(oc.detalle):'<span class="badge badge-teal">🗂️ Preceptor/a</span>'}</div></div>`;
    }},
    {key:'vig',     label:'Vigencia', render:r=>{
      const tc=TIPO_CIERRE_BADGE[r.tipoCierre]||'—';
      const f=r.tipoCierre==='fecha_limite'&&r.fechaCierre
        ?`<div style="font-size:11px;color:${r.fechaCierre<hoy?'#991b1b':'#854d0e'};font-weight:600;margin-top:3px">hasta ${fmtDate(r.fechaCierre)}</div>`:'';
      return `<div style="font-size:11px;color:#64748b;margin-bottom:3px">desde ${fmtDate(r.fechaCreacion)}</div>${tc}${f}`;
    }},
    {key:'estPl',   label:'Estado',   render:r=>`<div style="display:flex;flex-direction:column;gap:3px;align-items:flex-start">${badgePlazaEstado(r)}${r.habilitada===false?badgeHabilitada(r):''}</div>`},
    {key:'acc',     label:'', render:r=>{
      const ocupante=plazaOcupante(r.nroPlaza);
      const puedeAsignar=puedeGestionar&&r.estado==='activa'&&r.habilitada!==false&&!ocupante;
      return `<div class="acc-fila">
        <button class="btn btn-ghost btn-sm" onclick="openVerPlaza(${r.id})">👁 Ver</button>
        ${puedeAsignar?`<button class="btn btn-primary btn-sm" onclick="openDesig(${r.id})" title="Asignar docente">🧑‍🏫 Asignar</button>`:''}
        ${menuAcciones([
          {label:'🕓 Historial de la plaza', onclick:`verHistorialPlaza('${r.nroPlaza}')`},
          puedeGestionar&&{label:'✏️ Editar plaza', onclick:`openEditPlaza(${r.id})`},
          puedeAsignar&&{label:'🗂️ Asignar preceptor/a', onclick:`openAsignarPrecPlaza(${r.id})`},
          puedeGestionar&&'-',
          puedeGestionar&&{label:r.habilitada===false?'✅ Habilitar':'🚫 Deshabilitar', onclick:`toggleHabilitarPlaza(${r.id})`},
          puedeGestionar&&r.estado==='activa'&&{label:'🔒 Cerrar plaza', onclick:`cerrarPlaza(${r.id})`},
          puedeGestionar&&{label:'🗑️ Eliminar', peligro:true, onclick:`eliminarPlaza(${r.id})`},
        ])}
      </div>`;}},
  ];
  return `<div style="font-size:12px;color:#64748b;margin:0 0 8px">${data.length} plaza${data.length!==1?'s':''}</div>
    <div class="table-wrap tabla-compacta">${tableHTML(cols,data,q?'Ninguna plaza coincide con la búsqueda':'Sin plazas registradas',
      r=>`ondblclick="openVerPlaza(${r.id})" style="cursor:pointer" title="Doble clic para ver la plaza"`)}</div>`;
}
function renderPlazas(filtro='activas'){
  _plazasFiltro=filtro;
  const hoy=new Date().toISOString().split('T')[0];
  const todas=DB.plazas;
  const activas=todas.filter(p=>p.estado==='activa').length;
  const cerradas=todas.filter(p=>p.estado==='cerrada').length;
  const proxVencer=todas.filter(p=>p.tipoCierre==='fecha_limite'&&p.fechaCierre&&
    p.fechaCierre>hoy&&Math.ceil((new Date(p.fechaCierre)-new Date())/(1000*60*60*24))<=30).length;
  const vencidas=todas.filter(p=>p.tipoCierre==='fecha_limite'&&p.fechaCierre&&p.fechaCierre<hoy&&p.estado!=='cerrada').length;
  const conteo={activas:todas.filter(p=>p.estado!=='cerrada').length, cerradas, todas:todas.length};
  const tabLabels={activas:'Activas',cerradas:'Cerradas',todas:'Todas'};
  const tabsHTML=Object.keys(tabLabels).map(t=>`<button class="tab-btn${filtro===t?' active':''}" onclick="renderPlazasFiltro('${t}')">${tabLabels[t]}<span class="cnt">${conteo[t]}</span></button>`).join('');
  const alertaVencidas=vencidas?`<div class="alert-warning" style="margin-bottom:14px">
    ⚠️ <strong>${vencidas} plaza${vencidas>1?'s':''} en Baja</strong> (fecha límite cumplida) y estado activo. Revisalas y cerrá las que correspondan.</div>`:'';
  const puedeGestionar=canAltaPlazas();
  const btnHeader = puedeGestionar
    ? `<button class="btn btn-success" onclick="openNuevaPlaza()">+ Nueva Plaza</button>`
    : `<button class="btn btn-success" onclick="openSolicitarPlaza()">📝 Solicitar Alta de Plaza</button>`;
  const avisoSolicitud = !puedeGestionar
    ? `<div class="alert-warning" style="margin-bottom:14px">
        ℹ️ Sólo el Administrador puede crear, editar, asignar, cerrar, eliminar o habilitar/deshabilitar plazas.
        Si necesitás una plaza nueva, usá <strong>"Solicitar Alta de Plaza"</strong> o la sección
        <button class="btn btn-ghost btn-sm" style="margin-left:4px" onclick="navigate('solicitudes-plaza')">📝 Solicitudes de Plaza →</button>
      </div>` : '';
  return `${sectionHeader('Registro de Plazas',btnHeader)}
    <div class="cards-grid" style="margin-bottom:16px">
      ${cardHTML('Plazas Activas',activas,'🏛️','#1a3a5c')}
      ${cardHTML('Cerradas',cerradas,'🔒','#475569')}
      ${proxVencer?cardHTML('Próximas a vencer',proxVencer,'⚠️','#854d0e','en 30 días'):''}
      ${vencidas?cardHTML('Baja',vencidas,'🔴','#991b1b','revisar'):''}
    </div>
    ${avisoSolicitud}${alertaVencidas}
    <div class="tabs" style="margin-bottom:14px">${tabsHTML}</div>
    <input class="search-input" placeholder="🔍 Buscar por N° de plaza, materia, curso, turno u ocupante…" oninput="document.getElementById('lista-plazas').innerHTML=_tablaPlazasHTML(_plazasFiltro,this.value)">
    <div id="lista-plazas">${_tablaPlazasHTML(filtro,'')}</div>`;
}

function renderPlazasFiltro(f){ document.querySelector('.main-content').innerHTML=renderPlazas(f); }

function openNuevaPlaza(){
  showModal('Nueva Plaza',`
    <div class="form-grid-2">
      ${formGroup('N° de Plaza <span style="color:#ef4444">*</span> <span style="font-weight:400;color:#94a3b8;font-size:11px">(generado automáticamente, editable)</span>',inputH('fp-nro','text',sugerirNroPlaza()))}
      ${formGroup('Materia / Espacio Curricular <span style="color:#ef4444">*</span>',inputH('fp-materia','text',''))}
    </div>
    <div class="form-grid-3">
      ${formGroup('Turno',selectH('fp-turno',TURNOS.map(t=>`<option value="${t}">${t}</option>`).join('')))}
      ${formGroup('Horas cátedra',inputH('fp-horas','number',''))}
      ${formGroup('Curso',inputH('fp-curso','text','','ej: 3°A'))}
    </div>
    <div class="form-grid-2">
      ${formGroup('Nivel',selectH('fp-nivel',NIVELES_INST.map(n=>`<option value="${n}"${n===((instActual()||{}).nivel||'Secundario')?' selected':''}>${n}</option>`).join('')))}
      ${formGroup('Fecha de creación',inputH('fp-creacion','date',new Date().toISOString().split('T')[0]))}
    </div>
    <div style="background:#f8fafc;border-radius:8px;padding:14px;margin-bottom:12px">
      <div style="font-size:12px;font-weight:700;color:#475569;margin-bottom:10px;text-transform:uppercase">Tipo de cierre</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
        ${['permanente','fecha_limite','sin_cierre'].map(t=>`
          <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:13px;font-weight:600;color:#334155">
            <input type="radio" name="fp-tipoCierre" value="${t}" ${t==='permanente'?'checked':''} onchange="toggleFechaCierre()" style="accent-color:#1a3a5c">
            ${TIPO_CIERRE_LABEL[t]}
          </label>`).join('')}
      </div>
      <div id="fp-fecha-cierre-wrap" style="display:none">
        ${formGroup('Fecha de cierre / vencimiento',inputH('fp-cierre','date',''))}
      </div>
    </div>
    ${formGroup('Observaciones',`<textarea id="fp-obs" class="form-input" style="min-height:60px"></textarea>`)}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-success" onclick="saveNuevaPlaza()">Registrar Plaza</button>
    </div>`);
}

function toggleFechaCierre(){
  const sel=document.querySelector('input[name="fp-tipoCierre"]:checked')?.value;
  const wrap=document.getElementById('fp-fecha-cierre-wrap');
  if(wrap) wrap.style.display=sel==='fecha_limite'?'block':'none';
}
// Sugiere el próximo N° de Plaza en formato "NN-NNNN", continuando la
// numeración correlativa del mismo prefijo usado más recientemente. Sigue
// siendo un campo editable por si hace falta corregirlo a mano.
function sugerirNroPlaza(){
  const parseado = DB.plazas.map(p=>p.nroPlaza).filter(Boolean).map(n=>{
    const m=n.match(/^(\d+)-(\d+)$/);
    return m?{prefijo:m[1], num:parseInt(m[2],10)}:null;
  }).filter(Boolean);
  let prefijo='01', siguiente=1;
  if(parseado.length){
    const ultimo = parseado[parseado.length-1];
    prefijo = ultimo.prefijo;
    siguiente = Math.max(...parseado.filter(p=>p.prefijo===prefijo).map(p=>p.num)) + 1;
  }
  let candidato = `${prefijo}-${String(siguiente).padStart(4,'0')}`;
  while(DB.plazas.some(p=>p.nroPlaza===candidato)){
    siguiente++;
    candidato = `${prefijo}-${String(siguiente).padStart(4,'0')}`;
  }
  return candidato;
}
// Si la plaza tiene un Curso que todavía no existe en el listado de Cursos,
// lo crea automáticamente (intentando reconocer "3°A" → año 3, división A),
// para que ya quede disponible en asistencias, notas y designaciones.
function asegurarCursoDesdePlaza(nombreCurso, turno){
  const nombre=(nombreCurso||'').trim();
  if(!nombre) return;
  if(DB.cursos.some(c=>c.nombre===nombre)) return;
  const m=nombre.match(/(\d+)\s*°?\s*([A-Za-z])?/);
  DB.cursos.push({
    id:uid(), nombre,
    año:m?parseInt(m[1]):null,
    division:(m&&m[2])?m[2].toUpperCase():'',
    turno:turno||'', docenteJefeId:null,
  });
}

function saveNuevaPlaza(){
  if(!canAltaPlazas()){alert('Sólo el Administrador puede registrar plazas. Usá «Solicitar Alta de Plaza».');return;}
  const nro=v('fp-nro'), mat=v('fp-materia');
  if(!nro||!mat){alert('N° de Plaza y Materia son obligatorios');return;}
  if(DB.plazas.find(p=>p.nroPlaza===nro)){alert('Ya existe una plaza con ese número');return;}
  const tc=document.querySelector('input[name="fp-tipoCierre"]:checked')?.value||'permanente';
  asegurarCursoDesdePlaza(v('fp-curso'), v('fp-turno'));
  DB.plazas.push({
    id:uid(), nroPlaza:nro, materia:mat, turno:v('fp-turno'), nivel:v('fp-nivel'),
    horasCatedra:parseInt(v('fp-horas'))||0, curso:v('fp-curso'),
    fechaCreacion:v('fp-creacion'), fechaCierre:tc==='fecha_limite'?v('fp-cierre'):'',
    tipoCierre:tc, estado:'activa', habilitada:true, obs:v('fp-obs'),
  });
  closeModal(); renderAdmin('plazas');
}

function openEditPlaza(id){
  const p=DB.plazas.find(x=>x.id===id);
  if(!p) return;
  showModal(`Editar Plaza ${p.nroPlaza}`,`
    <div class="form-grid-2">
      ${formGroup('N° de Plaza',inputH('fp-nro','text',p.nroPlaza))}
      ${formGroup('Materia / Espacio',inputH('fp-materia','text',p.materia))}
    </div>
    <div class="form-grid-3">
      ${formGroup('Turno',selectH('fp-turno',TURNOS.map(t=>`<option value="${t}"${t===p.turno?' selected':''}>${t}</option>`).join('')))}
      ${formGroup('Horas cátedra',inputH('fp-horas','number',p.horasCatedra))}
      ${formGroup('Curso',inputH('fp-curso','text',p.curso))}
    </div>
    <div class="form-grid-2">
      ${formGroup('Nivel',selectH('fp-nivel',NIVELES_INST.map(n=>`<option value="${n}"${n===p.nivel?' selected':''}>${n}</option>`).join('')))}
      ${formGroup('Fecha de creación',inputH('fp-creacion','date',p.fechaCreacion))}
    </div>
    <div style="background:#f8fafc;border-radius:8px;padding:14px;margin-bottom:12px">
      <div style="font-size:12px;font-weight:700;color:#475569;margin-bottom:10px;text-transform:uppercase">Tipo de cierre</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
        ${['permanente','fecha_limite','sin_cierre'].map(t=>`
          <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:13px;font-weight:600;color:#334155">
            <input type="radio" name="fp-tipoCierre" value="${t}" ${t===p.tipoCierre?'checked':''} onchange="toggleFechaCierre()" style="accent-color:#1a3a5c">
            ${TIPO_CIERRE_LABEL[t]}
          </label>`).join('')}
      </div>
      <div id="fp-fecha-cierre-wrap" style="display:${p.tipoCierre==='fecha_limite'?'block':'none'}">
        ${formGroup('Fecha de cierre / vencimiento',inputH('fp-cierre','date',p.fechaCierre||''))}
      </div>
    </div>
    ${formGroup('Observaciones',`<textarea id="fp-obs" class="form-input" style="min-height:60px">${p.obs||''}</textarea>`)}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-primary" onclick="saveEditPlaza(${id})">Guardar cambios</button>
    </div>`);
}

function saveEditPlaza(id){
  if(!canManagePlazas()){alert('Sólo el Administrador puede editar plazas.');return;}
  const idx=DB.plazas.findIndex(x=>x.id===id);
  const tc=document.querySelector('input[name="fp-tipoCierre"]:checked')?.value||'permanente';
  asegurarCursoDesdePlaza(v('fp-curso'), v('fp-turno'));
  Object.assign(DB.plazas[idx],{
    nroPlaza:v('fp-nro'), materia:v('fp-materia'), turno:v('fp-turno'),
    nivel:v('fp-nivel'), horasCatedra:parseInt(v('fp-horas'))||0, curso:v('fp-curso'),
    fechaCreacion:v('fp-creacion'), tipoCierre:tc,
    fechaCierre:tc==='fecha_limite'?v('fp-cierre'):'', obs:v('fp-obs'),
  });
  closeModal(); renderAdmin('plazas');
}

function cerrarPlaza(id){
  if(!canManagePlazas()){alert('Sólo el Administrador puede cerrar plazas.');return;}
  const p=DB.plazas.find(x=>x.id===id);
  if(!confirm(`¿Cerrar la plaza ${p?.nroPlaza}? Esta acción marca la plaza como inactiva.`)) return;
  const idx=DB.plazas.findIndex(x=>x.id===id);
  DB.plazas[idx].estado='cerrada';
  DB.plazas[idx].fechaCierre=DB.plazas[idx].fechaCierre||new Date().toISOString().split('T')[0];
  renderAdmin('plazas');
}

function eliminarPlaza(id){
  if(!canAltaPlazas()){alert('Sólo el Administrador puede eliminar plazas.');return;}
  const p=DB.plazas.find(x=>x.id===id);
  if(!p) return;
  const desigs=DB.designaciones.filter(d=>d.nroPlaza===p.nroPlaza);
  const desigActiva=desigs.find(d=>d.estado==='activa');
  if(desigActiva){
    alert(`No se puede eliminar la plaza ${p.nroPlaza}: tiene una designación activa (${DB.docentes.find(d=>d.id===desigActiva.docenteId)?.nombre||'docente'}). Primero dala de baja desde Designaciones o cerrá la plaza.`);
    return;
  }
  const precOcupante=DB.preceptores.find(pr=>pr.nroPlaza===p.nroPlaza&&pr.estado==='activo');
  if(precOcupante){
    alert(`No se puede eliminar la plaza ${p.nroPlaza}: está asignada al/a la preceptor/a ${precOcupante.nombre}. Primero desvinculá la plaza desde Preceptores.`);
    return;
  }
  const avisoHist = desigs.length
    ? ` Tiene ${desigs.length} designación${desigs.length>1?'es':''} histórica${desigs.length>1?'s':''} asociada${desigs.length>1?'s':''} que quedará${desigs.length>1?'n':''} sin referencia de plaza.`
    : '';
  if(!confirm(`¿Eliminar definitivamente la plaza ${p.nroPlaza} (${p.materia})? Esta acción no se puede deshacer.${avisoHist}`)) return;
  DB.plazas = DB.plazas.filter(x=>x.id!==id);
  refreshCurrentSection();
}

function openVerPlaza(id){
  try{ checkDesignacionesVencidas(); }catch(e){}
  const p=DB.plazas.find(x=>x.id===id);
  if(!p) return;
  const hoy=new Date().toISOString().split('T')[0];
  const desigActiva=DB.designaciones.find(d=>d.nroPlaza===p.nroPlaza&&d.estado==='activa');
  const desigHist=DB.designaciones.filter(d=>d.nroPlaza===p.nroPlaza&&d.estado!=='activa'&&!['anulada','rechazada'].includes(d.estado)).sort((a,b)=>b.desde.localeCompare(a.desde));
  // Incluye las licencias cargadas en otras instituciones que tienen asociada esta plaza.
  const licencias=DB.licencias.filter(l=>l.estado!=='anulada'&&getPlazaIds(l).includes(p.id))
    .concat(sgeLicenciasExternasQueAfectan().filter(l=>l.estado!=='anulada'&&l._plazasAca.includes(p.id)))
    .sort((a,b)=>(b.desde||'').localeCompare(a.desde||''));
  const nombreLic=l=>{
    const d=l._externa ? (INST_DATA[l._inst]?.docentes||[]).find(x=>x.id===l.docenteId) : DB.docentes.find(x=>x.id===l.docenteId);
    if(d) return d.nombre;
    const ag=l._externa?sgeAgenteDePlazasAca(l._plazasAca):null;
    return ag?ag.nombre:'—';
  };

  const docActual=desigActiva?DB.docentes.find(d=>d.id===desigActiva.docenteId):null;
  const precActual=!desigActiva?DB.preceptores.find(pr=>pr.nroPlaza===p.nroPlaza&&pr.estado==='activo'):null;

  // Días hasta cierre
  let cierreInfo='';
  if(p.tipoCierre==='fecha_limite'&&p.fechaCierre){
    const dias=Math.ceil((new Date(p.fechaCierre)-new Date())/(1000*60*60*24));
    cierreInfo=dias>0
      ?`<div style="background:#fef9c3;border-radius:6px;padding:7px 12px;font-size:12px;color:#854d0e;font-weight:600;margin-top:8px">⏰ Vence en ${dias} día${dias!==1?'s':''} (${fmtDate(p.fechaCierre)})</div>`
      :`<div style="background:#fee2e2;border-radius:6px;padding:7px 12px;font-size:12px;color:#991b1b;font-weight:600;margin-top:8px">🔴 Fecha de cierre vencida hace ${Math.abs(dias)} días</div>`;
  }

  showModal(`Plaza ${p.nroPlaza} — ${p.materia}`,`
    <!-- Encabezado -->
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;margin-bottom:18px">
      <div style="background:#f0f9ff;border-radius:8px;padding:12px;text-align:center">
        <div style="font-size:11px;color:#0369a1;font-weight:700;margin-bottom:4px">TURNO</div>
        <div style="font-size:16px;font-weight:800;color:#1a3a5c">${p.turno}</div>
      </div>
      <div style="background:#f0fdf4;border-radius:8px;padding:12px;text-align:center">
        <div style="font-size:11px;color:#166534;font-weight:700;margin-bottom:4px">HORAS CÁTEDRA</div>
        <div style="font-size:16px;font-weight:800;color:#1a5c3a">${p.horasCatedra} hs/sem</div>
      </div>
      <div style="background:#faf5ff;border-radius:8px;padding:12px;text-align:center">
        <div style="font-size:11px;color:#6d28d9;font-weight:700;margin-bottom:4px">CURSO</div>
        <div style="font-size:16px;font-weight:800;color:#3a1a5c">${p.curso||'—'}</div>
      </div>
    </div>

    <!-- Fechas -->
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px">
      <div>
        <div style="font-size:11px;color:#94a3b8;font-weight:700;margin-bottom:3px">FECHA DE CREACIÓN</div>
        <div style="font-size:14px;font-weight:600;color:#334155">${fmtDate(p.fechaCreacion)}</div>
      </div>
      <div>
        <div style="font-size:11px;color:#94a3b8;font-weight:700;margin-bottom:3px">TIPO DE CIERRE</div>
        <div style="margin-top:2px">${TIPO_CIERRE_BADGE[p.tipoCierre]||'—'}</div>
        ${cierreInfo}
      </div>
    </div>

    <!-- Ocupación actual -->
    <div style="background:${(docActual||precActual)?'#f0fdf4':'#fafbfc'};border:1px solid ${(docActual||precActual)?'#86efac':'#e2e8f0'};border-radius:10px;padding:14px;margin-bottom:16px">
      <div style="font-size:12px;font-weight:700;color:${(docActual||precActual)?'#166534':'#475569'};text-transform:uppercase;margin-bottom:8px">
        👤 Ocupación actual
      </div>
      ${docActual?`
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
          <div>
            <div style="font-weight:800;color:#1a3a5c;font-size:15px">${docActual.apellido||''}, ${docActual.nombres||docActual.nombre}</div>
            <div style="font-size:12px;color:#64748b;margin-top:3px">${desigActiva?.cargo||''} · ${desigActiva?.horas||0} hs/sem · Desde ${fmtDate(desigActiva?.desde)}</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">${badgeCaracter(desigActiva?.caracter)} ${badge(desigActiva?.estado)}</div>
        </div>`
        :precActual?`
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
          <div>
            <div style="font-weight:800;color:#1a3a5c;font-size:15px">${precActual.nombre}</div>
            <div style="font-size:12px;color:#64748b;margin-top:3px">Turno ${precActual.turno} · Cursos: ${precActual.cursos.join(', ')||'—'}</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap"><span class="badge badge-teal">🗂️ Preceptor/a</span> ${badge(precActual.estado)}</div>
        </div>`
        :'<div style="color:#94a3b8;font-size:13px">Sin docente ni preceptor/a asignado actualmente</div>'}
    </div>

    <!-- Historial -->
    ${desigHist.length?`
      <details style="margin-bottom:14px">
        <summary style="font-size:13px;font-weight:700;color:#475569;cursor:pointer;padding:6px 0;user-select:none">
          📂 Historial de ocupantes (${desigHist.length})
        </summary>
        <div style="margin-top:8px;max-height:180px;overflow-y:auto">
          ${desigHist.map(d=>{
            const doc=DB.docentes.find(x=>x.id===d.docenteId);
            return `<div style="display:flex;justify-content:space-between;padding:8px 10px;border-bottom:1px solid #f1f5f9;font-size:12px;flex-wrap:wrap;gap:4px">
              <div><strong>${doc?.apellido||'—'}, ${doc?.nombres||''}</strong> ${badgeCaracter(d.caracter)}</div>
              <div style="color:#64748b">${fmtDate(d.desde)} → ${d.hasta?fmtDate(d.hasta):'actualidad'} ${badge(d.estado)}</div>
            </div>`;
          }).join('')}
        </div>
      </details>`:''}

    <!-- Licencias asociadas -->
    <div style="background:#f8fafc;border-radius:10px;padding:14px">
      <div style="font-size:12px;font-weight:700;color:#475569;text-transform:uppercase;margin-bottom:8px">
        📋 Licencias asociadas a esta plaza (${licencias.length})
      </div>
      ${licencias.length?licencias.map(l=>`
        <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:12px;flex-wrap:wrap;gap:4px">
          <div>
            <strong>${nombreLic(l)}</strong>
            — ${l.tipo} · ${fmtDate(l.desde)} → ${fmtDate(l.hasta)}
          </div>
          <div style="display:flex;gap:4px;align-items:center">${badge(l.estado)}
            ${l.nroExp?`<span style="font-size:10px;color:#6d28d9">${l.nroExp}</span>`:''}
          </div>
        </div>`).join('')
        :'<div style="color:#94a3b8;font-size:12px">Sin licencias asociadas</div>'}
    </div>
    ${p.obs?`<div style="margin-top:12px;font-size:12px;color:#64748b;padding:10px;background:#fafbfc;border-radius:8px;border-left:3px solid #e2e8f0">📝 ${p.obs}</div>`:''}
    <div class="form-actions" style="margin-top:16px">
      <button class="btn btn-ghost" onclick="closeModal()">Cerrar</button>
      ${canManagePlazas()&&p.estado==='activa'&&p.habilitada!==false&&!plazaOcupante(p.nroPlaza)?`<button class="btn btn-primary" onclick="closeModal();openDesig(${id})">🧑‍🏫 Asignar Docente</button>`:''}
      ${canManagePlazas()&&p.estado==='activa'&&p.habilitada!==false&&!plazaOcupante(p.nroPlaza)?`<button class="btn btn-teal" onclick="closeModal();openAsignarPrecPlaza(${id})">🗂️ Asignar Preceptor/a</button>`:''}
      ${canManagePlazas()?`<button class="btn btn-primary" onclick="closeModal();openEditPlaza(${id})">✏️ Editar</button>`:''}
      ${canAltaPlazas()?`<button class="btn btn-danger" onclick="closeModal();eliminarPlaza(${id})">🗑️ Eliminar</button>`:''}
    </div>`);
}

// ══════════════════════════════════════════════════════════════
// SOLICITUDES DE ALTA DE PLAZA
// Director/a y Secretario/a solicitan al Administrador la creación
// de una nueva plaza. El admin aprueba (creando la plaza) o rechaza.
// ══════════════════════════════════════════════════════════════
function badgeSolicitudEstado(s){
  if(s.estado==='aprobada') return '<span class="badge badge-green">✅ Aprobada</span>';
  if(s.estado==='rechazada') return '<span class="badge badge-red">❌ Rechazada</span>';
  return '<span class="badge badge-yellow">⏳ Pendiente</span>';
}

function renderSolicitudesPlaza(){
  const puedeGestionar=canAltaPlazas();
  // El Administrador ve las solicitudes de TODAS las instituciones.
  let todas;
  if(puedeGestionar){
    todas=[]; const vistos=new Set();
    Object.keys(INST_DATA||{}).forEach(k=>{ const data=INST_DATA[k]; if(!data||vistos.has(data)) return; vistos.add(data);
      (data.solicitudesPlaza||[]).forEach(x=>todas.push(Object.assign(Object.create(null),x,{_instId:isNaN(+k)?k:+k,_inst:((INSTITUCIONES||[]).find(i=>String(i.id)===String(k))||{}).nombre||''}))); });
    if(!vistos.has(DB)) (DB.solicitudesPlaza||[]).forEach(x=>todas.push(Object.assign(Object.create(null),x,{_instId:currentInstitucionId,_inst:''})));
  } else todas=(DB.solicitudesPlaza||[]).slice();
  todas.sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)));
  const pendientes=todas.filter(s=>s.estado==='pendiente').length;

  const cols=[
    {key:'fecha',    label:'Fecha',       render:r=>fmtDate(r.fecha)},
    ...(puedeGestionar?[{key:'_inst', label:'Institución', render:r=>`<span style="font-size:12px;font-weight:600">${r._inst||'—'}</span>`}]:[]),
    {key:'solic',    label:'Solicitado por', render:r=>`<div style="font-size:12px"><div style="font-weight:600;color:#334155">${r.solicitadoPor}</div><div style="color:#94a3b8">${ROL_LABEL[r.solicitadoPorRol]||r.solicitadoPorRol}</div></div>`},
    {key:'materia',  label:'Materia / Espacio', render:r=>`<div style="font-weight:600;color:#334155">${r.materia}</div><div style="font-size:11px;color:#64748b">${r.nivel||''}</div>`},
    {key:'turno',    label:'Turno',       render:r=>r.turno?`<span class="badge ${r.turno==='Mañana'?'badge-blue':r.turno==='Tarde'?'badge-yellow':r.turno==='Noche'?'badge-purple':'badge-teal'}">${r.turno}</span>`:'—'},
    {key:'horas',    label:'Hs',          render:r=>r.horasCatedra||'—'},
    {key:'curso',    label:'Curso',       render:r=>r.curso||'—'},
    {key:'motivo',   label:'Motivo',      render:r=>`<div style="font-size:12px;max-width:220px;color:#475569">${r.motivo||'—'}</div>`},
    {key:'estSol',   label:'Estado',      render:r=>badgeSolicitudEstado(r)},
    {key:'resp',     label:'Respuesta',   render:r=>r.respuesta?`<div style="font-size:11px;color:#64748b;max-width:180px">${r.respuesta}${r.fechaRespuesta?`<div style="color:#94a3b8;margin-top:2px">${fmtDate(r.fechaRespuesta)}</div>`:''}</div>`:'—'},
    {key:'acc',      label:'', render:r=>{
      if(!puedeGestionar||r.estado!=='pendiente') return '';
      return `<div style="display:flex;gap:5px;flex-wrap:wrap">
        <button class="btn btn-success btn-sm" onclick="openAprobarSolicitud(${r.id},${JSON.stringify(r._instId)})">✅ Aprobar</button>
        <button class="btn btn-danger btn-sm" onclick="rechazarSolicitudPlaza(${r.id},${JSON.stringify(r._instId)})">❌ Rechazar</button>
      </div>`;
    }},
  ];

  const btnHeader = !puedeGestionar
    ? `<button class="btn btn-success" onclick="openSolicitarPlaza()">+ Nueva Solicitud</button>`
    : '';

  const avisoAdmin = puedeGestionar
    ? `<div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:10px;padding:12px 16px;margin-bottom:16px;font-size:13px;color:#0369a1">
        ℹ️ Como Administrador, podés <strong>aprobar</strong> (esto crea la plaza y le asignás el N° definitivo) o <strong>rechazar</strong>
        las solicitudes de alta de plaza enviadas por Dirección y Secretaría.
      </div>`
    : `<div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:10px;padding:12px 16px;margin-bottom:16px;font-size:13px;color:#0369a1">
        ℹ️ Las plazas nuevas las crea el Administrador. Enviá tu solicitud con los datos del espacio curricular
        y esperá la aprobación para poder designar un/a docente.
      </div>`;

  return `${sectionHeader('Solicitudes de Alta de Plaza',btnHeader)}
    <div class="cards-grid" style="margin-bottom:16px">
      ${cardHTML('Total Solicitudes',todas.length,'📝','#1a3a5c')}
      ${cardHTML('Pendientes',pendientes,'⏳','#854d0e')}
      ${cardHTML('Aprobadas',todas.filter(s=>s.estado==='aprobada').length,'✅','#166534')}
      ${cardHTML('Rechazadas',todas.filter(s=>s.estado==='rechazada').length,'❌','#991b1b')}
    </div>
    ${avisoAdmin}
    <div class="table-wrap">${tableHTML(cols,todas,'Sin solicitudes registradas')}</div>`;
}

function openSolicitarPlaza(){
  showModal('Solicitar Alta de Plaza',`
    <div style="background:#f0f9ff;border-radius:8px;padding:12px 14px;margin-bottom:14px;font-size:12px;color:#0369a1">
      Esta solicitud será enviada al Administrador del sistema. Una vez aprobada, la plaza quedará
      registrada y habilitada para poder designar un/a docente.
    </div>
    <div class="form-grid-2">
      ${formGroup('Materia / Espacio Curricular <span style="color:#ef4444">*</span>',inputH('fsp-materia','text',''))}
      ${formGroup('Nivel',selectH('fsp-nivel',NIVELES_INST.map(n=>`<option value="${n}"${n===((instActual()||{}).nivel||'Secundario')?' selected':''}>${n}</option>`).join('')))}
    </div>
    <div class="form-grid-3">
      ${formGroup('Turno',selectH('fsp-turno',TURNOS.map(t=>`<option value="${t}">${t}</option>`).join('')))}
      ${formGroup('Horas cátedra',inputH('fsp-horas','number',''))}
      ${formGroup('Curso',inputH('fsp-curso','text','','ej: 3°A'))}
    </div>
    ${formGroup('Motivo / Justificación <span style="color:#ef4444">*</span>',`<textarea id="fsp-motivo" class="form-input" style="min-height:70px" placeholder="Explicá por qué se necesita esta plaza (espacio sin cobertura, aumento de matrícula, etc.)"></textarea>`)}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-success" onclick="saveSolicitarPlaza()">Enviar Solicitud</button>
    </div>`);
}

function saveSolicitarPlaza(){
  const mat=v('fsp-materia'), motivo=v('fsp-motivo');
  if(!mat||!motivo){alert('Materia y Motivo son obligatorios');return;}
  if(!DB.solicitudesPlaza) DB.solicitudesPlaza=[];
  DB.solicitudesPlaza.push({
    id:uid(), materia:mat, nivel:v('fsp-nivel'), turno:v('fsp-turno'),
    horasCatedra:parseInt(v('fsp-horas'))||0, curso:v('fsp-curso'), motivo:motivo,
    solicitadoPor:nombreActor(), solicitadoPorRol:currentUser.rol,
    fecha:new Date().toISOString().split('T')[0], estado:'pendiente',
    respuesta:'', fechaRespuesta:'', plazaCreadaId:null,
  });
  guardarEstado(); closeModal(); showToast('📨 Solicitud enviada al Administrador'); refreshCurrentSection();
}

function openAprobarSolicitud(id, instId){
  if(!canAltaPlazas()) return;
  if(instId!=null&&INST_DATA[instId]&&INST_DATA[instId]!==DB){ sgeEnInstitucion(instId,()=>openAprobarSolicitud(id,null)); return; }
  const s=DB.solicitudesPlaza.find(x=>x.id===id);
  if(!s) return;
  showModal(`Aprobar Solicitud — ${s.materia}`,`
    <div style="background:#f0fdf4;border-radius:8px;padding:12px 14px;margin-bottom:14px;font-size:12px;color:#166534">
      Al aprobar, se creará la plaza en el registro con los datos a continuación (podés ajustarlos)
      y quedará <strong>habilitada</strong> para designar un/a docente.
    </div>
    <div style="font-size:12px;color:#64748b;margin-bottom:10px">
      Solicitado por <strong>${s.solicitadoPor}</strong> (${ROL_LABEL[s.solicitadoPorRol]||s.solicitadoPorRol}) el ${fmtDate(s.fecha)}<br>
      Motivo: ${s.motivo}
    </div>
    <div class="form-grid-2">
      ${formGroup('N° de Plaza <span style="color:#ef4444">*</span>',inputH('fp-nro','text',sugerirNroPlaza()))}
      ${formGroup('Materia / Espacio Curricular <span style="color:#ef4444">*</span>',inputH('fp-materia','text',s.materia))}
    </div>
    <div class="form-grid-3">
      ${formGroup('Turno',selectH('fp-turno',TURNOS.map(t=>`<option value="${t}"${t===s.turno?' selected':''}>${t}</option>`).join('')))}
      ${formGroup('Horas cátedra',inputH('fp-horas','number',s.horasCatedra||''))}
      ${formGroup('Curso',inputH('fp-curso','text',s.curso||''))}
    </div>
    <div class="form-grid-2">
      ${formGroup('Nivel',selectH('fp-nivel',NIVELES_INST.map(n=>`<option value="${n}"${n===s.nivel?' selected':''}>${n}</option>`).join('')))}
      ${formGroup('Fecha de creación',inputH('fp-creacion','date',new Date().toISOString().split('T')[0]))}
    </div>
    ${formGroup('Observación de aprobación (opcional)',`<textarea id="fsp-respuesta" class="form-input" style="min-height:50px" placeholder="Comentario para quien solicitó la plaza"></textarea>`)}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-success" onclick="saveAprobarSolicitud(${id},${JSON.stringify(currentInstitucionId)})">✅ Aprobar y Crear Plaza</button>
    </div>`);
}

function saveAprobarSolicitud(id, instId){
  if(!canAltaPlazas()) return;
  if(instId!=null&&INST_DATA[instId]&&INST_DATA[instId]!==DB){ sgeEnInstitucion(instId,()=>saveAprobarSolicitud(id,null)); guardarEstado(); return; }
  const s=DB.solicitudesPlaza.find(x=>x.id===id);
  if(!s) return;
  const nro=v('fp-nro'), mat=v('fp-materia');
  if(!nro||!mat){alert('N° de Plaza y Materia son obligatorios');return;}
  if(DB.plazas.find(p=>p.nroPlaza===nro)){alert('Ya existe una plaza con ese número');return;}
  asegurarCursoDesdePlaza(v('fp-curso'), v('fp-turno'));
  const nuevaPlaza={
    id:uid(), nroPlaza:nro, materia:mat, turno:v('fp-turno'), nivel:v('fp-nivel'),
    horasCatedra:parseInt(v('fp-horas'))||0, curso:v('fp-curso'),
    fechaCreacion:v('fp-creacion'), fechaCierre:'', tipoCierre:'permanente',
    estado:'activa', habilitada:true, obs:`Creada a partir de solicitud de ${s.solicitadoPor} (${ROL_LABEL[s.solicitadoPorRol]||s.solicitadoPorRol}).`,
  };
  DB.plazas.push(nuevaPlaza);
  s.estado='aprobada';
  s.respuesta=v('fsp-respuesta')||'Solicitud aprobada.';
  s.fechaRespuesta=new Date().toISOString().split('T')[0];
  s.plazaCreadaId=nuevaPlaza.id;
  s.resueltoPor=nombreActor();
  guardarEstado(); closeModal(); refreshCurrentSection();
}

function rechazarSolicitudPlaza(id, instId){
  if(!canAltaPlazas()) return;
  const data=(instId!=null&&INST_DATA[instId])?INST_DATA[instId]:DB;
  const s=(data.solicitudesPlaza||[]).find(x=>x.id===id);
  if(!s) return;
  const motivo=prompt(`Rechazar la solicitud de plaza "${s.materia}" enviada por ${s.solicitadoPor}.\n\nMotivo del rechazo:`,'');
  if(motivo===null) return;
  s.estado='rechazada';
  s.respuesta=motivo.trim()?`Rechazada: ${motivo.trim()}`:'Solicitud rechazada por el Administrador.';
  s.fechaRespuesta=new Date().toISOString().split('T')[0];
  s.resueltoPor=nombreActor();
  guardarEstado(); refreshCurrentSection();
}

// ─── LICENCIAS ───
// Devuelve la persona (docente o preceptor/a) que solicitó una licencia, normalizada.
function solicitanteLicencia(lic){
  if(lic.docenteId){
    const d=DB.docentes.find(x=>x.id===lic.docenteId);
    return d?{tipo:'docente', id:d.id, nombre:d.nombre||`${d.apellido}, ${d.nombres}`, obj:d}:null;
  }
  if(lic.preceptorId){
    const p=DB.preceptores.find(x=>x.id===lic.preceptorId);
    return p?{tipo:'preceptor', id:p.id, nombre:p.nombre, obj:p}:null;
  }
  return null;
}
let _licFiltro='todas';
function _accionesLicHTML(r){
  if(r._externa) return `<div class="acc-fila"><span style="font-size:11px;color:#64748b;white-space:nowrap">Gestionada por ${r._instNombre}</span>
    ${menuAcciones([{label:'🖨️ Formulario', onclick:`sgeEnInstitucion(${JSON.stringify(r._inst)},()=>generarFormularioLicencia(${r.id}))`},
                    {label:'🔍 Ver detalle', onclick:`sgeEnInstitucion(${JSON.stringify(r._inst)},()=>verDetalleLic(${r.id}))`}])}</div>`;
  const conPlaza=licenciaTienePlazaAsociada(r);
  const agente=r.docenteId||r.preceptorId;
  const gestion=puedeModificarLic(r);
  let visibles='';
  if(r.estado==='pendiente'){
    visibles = conPlaza
      ? `<button class="btn btn-success btn-sm" onclick="cambiarLic(${r.id},'aprobada')">✓ Aprobar</button>
         <button class="btn btn-danger btn-sm" onclick="cambiarLic(${r.id},'rechazada')" title="Rechazar">✗</button>`
      : `<button class="btn btn-primary btn-sm" onclick="asociarPlaza(${r.id})" title="Asociá una plaza para poder aprobar o rechazar">🔗 Asociar plazas</button>`;
  } else if(r.estado==='anulada'){
    visibles = `<span style="font-size:11px;color:#94a3b8">Anulada</span>`;
  } else {
    visibles = `<button class="btn btn-ghost btn-sm" onclick="verDetalleLic(${r.id})">🔍 Ver</button>`;
  }
  return `<div class="acc-fila">${visibles}${menuAcciones([
    {label:'🖨️ Formulario', onclick:`generarFormularioLicencia(${r.id})`},
    r.estado!=='pendiente'&&r.estado!=='anulada'?null:{label:'🔍 Ver detalle', onclick:`verDetalleLic(${r.id})`},
    agente&&r.estado!=='anulada'&&{label:getPlazaIds(r).length?'🔗 Editar plazas':'🔗 Asociar plazas', onclick:`asociarPlaza(${r.id})`},
    gestion&&'-',
    gestion&&{label:'✏️ Modificar', onclick:`modificarLic(${r.id})`},
    gestion&&{label:'🚫 Anular', peligro:true, onclick:`anularLic(${r.id})`},
  ])}</div>`;
}
function _tablaLicenciasHTML(filtro,q){
  const externas=sgeLicenciasExternasQueAfectan();
  let data=[...DB.licencias, ...externas];
  if(filtro==='pendientes') data=data.filter(l=>l.estado==='pendiente');
  else if(filtro==='vigentes'){ const h=new Date().toISOString().split('T')[0]; data=data.filter(l=>l.estado==='aprobada'&&(!l.hasta||l.hasta>=h)); }
  q=String(q||'').toLowerCase().trim();
  if(q) data=data.filter(l=>{ const s=l._externa?null:solicitanteLicencia(l);
    return [l.nroExp,l.tipo,l.motivo,l.estado,s&&s.nombre,l._instNombre].some(x=>String(x||'').toLowerCase().includes(q)); });
  data.sort((a,b)=>(b.desde||'').localeCompare(a.desde||''));
  const cols=[
    {key:'tipoLic', label:'Licencia', render:r=>{
      const codigo = r.nroExp || (LICENCIA_TIPO_REMUNERADA[r.tipo]===false ? 'LC' : 'LA');
      return `<span style="background:#ede9fe;color:#6d28d9;padding:2px 7px;border-radius:5px;font-size:11px;font-weight:700;white-space:nowrap">${codigo}</span>
        <div style="font-size:11.5px;color:#475569;margin-top:4px;max-width:220px">${r.motivo||r.tipo||''}</div>`;
    }},
    {key:'sol', label:'Solicitante', render:r=>{
      if(r._externa){
        const s=sgeEnInstitucion(r._inst,()=>solicitanteLicencia(r));
        const ag=s?null:sgeAgenteDePlazasAca(r._plazasAca);
        const nombre=s?s.nombre:(ag?ag.nombre:'—');
        return `<div class="persona-celda"><div class="nom">${nombre}</div><div class="sub" style="color:#6d28d9;font-weight:600">🏛️ ${r._instNombre}</div></div>`;
      }
      const s=solicitanteLicencia(r);
      if(!s) return '—';
      return `<div class="persona-celda"><div class="nom">${s.nombre}</div><div class="sub">${s.tipo==='docente'?'👩‍🏫 Docente':'🗂️ Preceptor/a'}</div></div>`;
    }},
    {key:'per', label:'Período', render:r=>{
      const d=(r.desde&&r.hasta)?Math.round((new Date(r.hasta)-new Date(r.desde))/864e5)+1:null;
      return `<div style="white-space:nowrap;font-size:12.5px">${fmtDate(r.desde)} → ${fmtDate(r.hasta||r.desde)}</div>${d?`<div style="font-size:11px;color:#64748b">${d} día${d!==1?'s':''}</div>`:''}`;
    }},
    {key:'plaza', label:'Plazas', render:r=>{
      const ids=getPlazaIds(r);
      if(!ids.length){
        if(r.preceptorId && !r._externa){
          const prec=DB.preceptores.find(p=>p.id===r.preceptorId);
          const pl=prec&&prec.nroPlaza?DB.plazas.find(p=>p.nroPlaza===prec.nroPlaza):null;
          if(pl) return `<code style="background:#ccfbf1;color:#0f766e;padding:2px 7px;border-radius:5px;font-size:12px;font-weight:700">${pl.nroPlaza}</code>`;
        }
        return '<span style="color:#94a3b8;font-size:12px">Sin asociar</span>';
      }
      return `<div style="display:flex;flex-wrap:wrap;gap:4px;max-width:200px">${ids.map(id=>{
        const aca=r._externa?r._plazasAca.includes(id):true;
        const pl=r._externa?(aca?(DB.plazas||[]).find(p=>p.id===id):sgeEnInstitucion(r._inst,()=>resolverPlaza(id))):resolverPlaza(id);
        if(!pl) return '';
        return `<code title="${pl.materia||''}" style="background:${r._externa&&aca?'#fef3c7':'#dbeafe'};color:${r._externa&&aca?'#92400e':'#1e40af'};padding:2px 7px;border-radius:5px;font-size:12px;font-weight:700">${pl.nroPlaza}</code>`;
      }).join('')}</div>`;
    }},
    {key:'estado', label:'Estado', render:r=>badge(r.estado)},
    {key:'acc',    label:'', render:r=>_accionesLicHTML(r)},
  ];
  return `${externas.length?`<div class="alert-info" style="margin-bottom:10px;font-size:12px;background:#fffbeb;border-color:#fde68a;color:#92400e">🏛️ Se incluyen licencias cargadas en otra institución que afectan plazas de esta (plaza en amarillo). Son de consulta.</div>`:''}
    <div style="font-size:12px;color:#64748b;margin:0 0 8px">${data.length} licencia${data.length!==1?'s':''}</div>
    <div class="table-wrap tabla-compacta">${tableHTML(cols,data,q?'Ninguna licencia coincide con la búsqueda':'No hay licencias registradas',
      r=>r._externa
        ? `ondblclick="sgeEnInstitucion(${JSON.stringify(r._inst)},()=>verDetalleLic(${r.id}))" style="cursor:pointer;background:#fffbeb" title="Doble clic para ver el detalle"`
        : `ondblclick="verDetalleLic(${r.id})" style="cursor:pointer" title="Doble clic para ver más detalles"`)}</div>`;
}
function renderLicencias(filtro){
  if(filtro) _licFiltro=filtro;
  const sinPlaza=DB.licencias.filter(l=>l.estado==='aprobada'&&l.docenteId&&!getPlazaIds(l).length).length;
  const alertaPlaza=sinPlaza?`<div class="alert-warning" style="margin-bottom:14px">
    📋 <strong>${sinPlaza} licencia${sinPlaza>1?'s':''} aprobada${sinPlaza>1?'s':''}</strong> sin plaza asociada. Usá <em>⋯ → 🔗 Asociar plazas</em>.</div>`:'';
  const h=new Date().toISOString().split('T')[0];
  const ext=sgeLicenciasExternasQueAfectan();
  const todas=[...DB.licencias,...ext];
  const conteo={todas:todas.length, pendientes:todas.filter(l=>l.estado==='pendiente').length,
    vigentes:todas.filter(l=>l.estado==='aprobada'&&(!l.hasta||l.hasta>=h)).length};
  const nombres={todas:'Todas',pendientes:'Pendientes',vigentes:'Vigentes'};
  const tabs=Object.keys(nombres).map(t=>`<button class="tab-btn${_licFiltro===t?' active':''}" onclick="document.querySelector('.main-content').innerHTML=renderLicencias('${t}')">${nombres[t]}<span class="cnt">${conteo[t]}</span></button>`).join('');
  return `${sectionHeader('Gestión de Licencias',`<button class="btn btn-success" onclick="irACargarTramite(2)">+ Nueva Licencia</button>`)}
    ${alertaPlaza}
    <div class="tabs" style="margin-bottom:14px">${tabs}</div>
    <input class="search-input" placeholder="🔍 Buscar por solicitante, tipo o N° de expediente…" oninput="document.getElementById('lista-licencias').innerHTML=_tablaLicenciasHTML(_licFiltro,this.value)">
    <div id="lista-licencias">${_tablaLicenciasHTML(_licFiltro,'')}</div>`;
}
function puedeModificarLic(lic){ return puedeGestionarPersonal() && lic && ['pendiente','aprobada','finalizada'].includes(lic.estado); }
function botonesGestionLic(lic, desdeDetalle){
  if(!puedeModificarLic(lic)) return '';
  const cierra = desdeDetalle?'closeModal();':'';
  return `<button class="btn btn-ghost btn-sm" onclick="${cierra}modificarLic(${lic.id})" style="border:1px solid #0e7490;color:#0e7490">✏️ Modificar</button>
    <button class="btn btn-danger btn-sm" onclick="${cierra}anularLic(${lic.id})">🚫 Anular</button>`;
}
function _licSujetoLiq(lic){
  if(lic.docenteId) return [{tipo:'docente',id:lic.docenteId}];
  const prec=(DB.preceptores||[]).find(p=>p.id===lic.preceptorId);
  return prec ? [{tipo:'preceptor',id:prec.id}, ...(prec.docenteId?[{tipo:'docente',id:prec.docenteId}]:[])] : [];
}
// Las liquidaciones en borrador del agente se recalculan con los nuevos días de licencia
function _recalcularLiqPorLicencia(lic){
  let n=0;
  _licSujetoLiq(lic).forEach(su=>{
    liqLista().filter(l=>l.sujetoTipo===su.tipo && l.sujetoId===su.id && l.estado==='Borrador').forEach(l=>{ try{ liqRecalcular(l); n++; }catch(e){} });
  });
  return n;
}
function modificarLic(id){
  const lic=DB.licencias.find(l=>l.id===id);
  if(!puedeModificarLic(lic)){ alert('No tenés permisos para modificar esta licencia, o ya no se puede modificar.'); return; }
  const s=solicitanteLicencia(lic);
  const enCat=OPCIONES_TIPO_LICENCIA_HTML.includes(`value="${lic.tipo}"`);
  const opts=enCat?OPCIONES_TIPO_LICENCIA_HTML.replace(`value="${lic.tipo}"`,`value="${lic.tipo}" selected`):`<option value="${lic.tipo}" selected>${lic.tipo}</option>`+OPCIONES_TIPO_LICENCIA_HTML;
  showModal('Modificar Licencia',`
    <div style="background:#eff6ff;border:1px solid #93c5fd;border-radius:10px;padding:12px 14px;margin-bottom:14px;font-size:13px;color:#1e40af">
      <strong>${s?s.nombre:'—'}</strong> ${lic.nroExp?`· <span style="font-size:11px;color:#6d28d9">${lic.nroExp}</span>`:''} · ${badge(lic.estado)}
    </div>
    ${formGroup('Tipo de licencia',`<select id="f-ml-tipo" class="form-input">${opts}</select>`,true)}
    <div style="display:flex;gap:12px;flex-wrap:wrap">
      <div style="flex:1;min-width:150px">${formGroup('Desde',inputH('f-ml-desde','date',lic.desde||''),true)}</div>
      <div style="flex:1;min-width:150px">${formGroup('Hasta',inputH('f-ml-hasta','date',lic.hasta||''))}</div>
    </div>
    ${formGroup('Observaciones del trámite',inputH('f-ml-obs','text',lic.motivo||''))}
    ${formGroup('N° Certificado Médico',inputH('f-ml-cert','text',lic.nroCertificadoMedico||''))}
    ${formGroup('Motivo de la modificación',`<textarea id="f-ml-motivo" class="form-input" style="min-height:70px" placeholder="Por qué se modifica esta licencia (queda en el Registro de trabajo del trámite)..."></textarea>`,true)}
    ${['aprobada','finalizada'].includes(lic.estado)?'<div class="alert-info" style="font-size:12px">Las liquidaciones en borrador del agente se recalculan con las nuevas fechas.</div>':''}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-success" onclick="guardarModificacionLic(${id})">💾 Guardar modificación</button>
    </div>`);
}
function guardarModificacionLic(id){
  const lic=DB.licencias.find(l=>l.id===id); if(!lic) return;
  const g=x=>(document.getElementById(x)?.value||'').trim();
  const nuevo={tipo:g('f-ml-tipo'), desde:g('f-ml-desde'), hasta:g('f-ml-hasta'), motivo:g('f-ml-obs'), nroCertificadoMedico:g('f-ml-cert')};
  const motivo=g('f-ml-motivo');
  if(!nuevo.tipo||!nuevo.desde){ alert('Completá el tipo y la fecha desde.'); return; }
  if(nuevo.hasta && nuevo.hasta<nuevo.desde){ alert('La fecha "Hasta" no puede ser anterior a "Desde".'); return; }
  if(!motivo){ alert('Indicá el motivo de la modificación: queda registrado en el trámite.'); return; }
  const etiquetas={tipo:'Tipo',desde:'Desde',hasta:'Hasta',motivo:'Observaciones',nroCertificadoMedico:'N° Cert. médico'};
  const fmt=(k,v)=>(k==='desde'||k==='hasta')?(v?fmtDate(v):'—'):(v||'—');
  const cambios=Object.keys(nuevo).filter(k=>(nuevo[k]||'')!==(lic[k]||'')).map(k=>`${etiquetas[k]}: ${fmt(k,lic[k])} → ${fmt(k,nuevo[k])}`);
  if(!cambios.length){ alert('No hay cambios para guardar.'); return; }
  Object.assign(lic,nuevo);
  if(nuevo.tipo) lic.normaLegal=NORMA_LEGAL_POR_TIPO[nuevo.tipo]||lic.normaLegal||'';
  registrarHistorial(lic,'MODIFICADO',`Motivo: ${motivo}. Cambios — ${cambios.join('; ')}`);
  const nLiq=['aprobada','finalizada'].includes(lic.estado)?_recalcularLiqPorLicencia(lic):0;
  if(lic.docenteId) crearNotificacion(lic.docenteId,'lic_aprobada','Tu licencia fue modificada ✏️',`Tu licencia "${lic.tipo}" fue modificada por la dirección. Motivo: ${motivo}.`);
  closeModal(); guardarEstado();
  showToast(`✏️ Licencia modificada${nLiq?` · ${nLiq} liquidación(es) en borrador recalculada(s)`:''}`,'#0e7490');
  navigate(currentSection||'licencias');
}
function anularLic(id){
  const lic=DB.licencias.find(l=>l.id===id);
  if(!puedeModificarLic(lic)){ alert('No tenés permisos para anular esta licencia, o ya no se puede anular.'); return; }
  const s=solicitanteLicencia(lic);
  const sup=(lic.docenteId&&['aprobada','finalizada'].includes(lic.estado))?DB.designaciones.find(d=>d.docenteTitularId===lic.docenteId&&d.desde===lic.desde&&(d.hasta||'')===(lic.hasta||'')&&d.estado==='activa'):null;
  const supDoc=sup?DB.docentes.find(x=>x.id===sup.docenteId):null;
  showModal('Anular Licencia',`
    <div class="alert-warning" style="margin-bottom:14px">⚠️ La licencia de <strong>${s?s.nombre:'—'}</strong> (${lic.tipo}, ${fmtDate(lic.desde)} → ${lic.hasta?fmtDate(lic.hasta):'—'}) quedará <strong>ANULADA</strong>: deja de descontarse en las liquidaciones y el agente vuelve a su cargo. El trámite no se borra.</div>
    ${formGroup('Motivo de la anulación',`<textarea id="f-al-motivo" class="form-input" style="min-height:80px" placeholder="Por qué se anula esta licencia (queda en el Registro de trabajo del trámite)..."></textarea>`,true)}
    ${sup?`<label style="display:flex;gap:8px;align-items:center;font-size:13px;margin:6px 0 12px"><input type="checkbox" id="f-al-sup" checked> Dar de baja también la suplencia vinculada${supDoc?` (${supDoc.nombre}, ${sup.caracter})`:''}</label>`:''}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-danger" onclick="confirmarAnulacionLic(${id})">🚫 Confirmar anulación</button>
    </div>`);
}
function confirmarAnulacionLic(id){
  const lic=DB.licencias.find(l=>l.id===id); if(!lic) return;
  const motivo=(document.getElementById('f-al-motivo')?.value||'').trim();
  if(!motivo){ alert('Indicá el motivo de la anulación: es obligatorio y queda registrado en el trámite.'); return; }
  const bajaSup=document.getElementById('f-al-sup')?.checked;
  const eraAprobada=['aprobada','finalizada'].includes(lic.estado);
  const hoy=new Date().toISOString().split('T')[0];
  const supDes=(lic.docenteId&&eraAprobada)?DB.designaciones.find(d=>d.docenteTitularId===lic.docenteId&&d.desde===lic.desde&&(d.hasta||'')===(lic.hasta||'')&&d.estado==='activa'):null;
  lic.estado='anulada';
  lic.anulacion={motivo, fecha:fechaHoraStr(), por:currentUser?nombreActor():'Sistema'};
  registrarHistorial(lic,'ANULADO',`Motivo de anulación: ${motivo}`);
  if(eraAprobada){
    if(lic.docenteId){
      const doc=DB.docentes.find(d=>d.id===lic.docenteId);
      const plazas=getPlazaIds(lic).map(pid=>resolverPlaza(pid)).filter(Boolean).map(p=>p.nroPlaza);
      // Las designaciones vuelven a "activa" salvo que otra licencia aprobada siga cubriendo esa plaza
      DB.designaciones.filter(d=>d.docenteId===lic.docenteId && d.estado==='licencia' && plazas.includes(d.nroPlaza)).forEach(d=>{
        const otra=DB.licencias.some(l=>l.id!==lic.id && l.estado==='aprobada' && l.docenteId===lic.docenteId && getPlazaIds(l).map(x=>resolverPlaza(x)).filter(Boolean).some(p=>p.nroPlaza===d.nroPlaza) && l.desde<=hoy && (!l.hasta||l.hasta>=hoy));
        if(!otra) d.estado='activa';
      });
      if(doc) recalcularEstadoDocentePorLicencias(doc.id);
    } else if(lic.preceptorId){
      const prec=DB.preceptores.find(p=>p.id===lic.preceptorId);
      const otra=DB.licencias.some(l=>l.id!==lic.id && l.estado==='aprobada' && l.preceptorId===lic.preceptorId && l.desde<=hoy && (!l.hasta||l.hasta>=hoy));
      if(prec && prec.estado==='licencia' && !otra) prec.estado='activo';
    }
    if(bajaSup && supDes){
      supDes.estado='inactiva'; supDes.hasta=hoy;
      registrarHistorial(supDes,'BAJA','Suplencia dada de baja por anulación de la licencia '+(lic.nroExp||''));
    }
  }
  const nLiq=_recalcularLiqPorLicencia(lic);
  if(lic.docenteId) crearNotificacion(lic.docenteId,'lic_rechazada','Tu licencia fue anulada 🚫',`Tu licencia "${lic.tipo}" (del ${fmtDate(lic.desde)} al ${lic.hasta?fmtDate(lic.hasta):'—'}) fue anulada por la dirección. Motivo: ${motivo}.`);
  closeModal(); guardarEstado();
  showToast(`🚫 Licencia anulada${nLiq?` · ${nLiq} liquidación(es) en borrador recalculada(s)`:''}`,'#991b1b');
  navigate(currentSection||'licencias');
}
function verDetalleLic(licId){
  const lic=DB.licencias.find(l=>l.id===licId);
  if(!lic) return;
  const s=solicitanteLicencia(lic);
  const esPrec=!!lic.preceptorId;
  const inst=getInstUser()||instActual()||_instPorData(DB);
  const dias = lic.hasta ? Math.round((new Date(lic.hasta)-new Date(lic.desde))/(1000*60*60*24))+1 : null;

  const ids=getPlazaIds(lic);
  let plazasObjs=[];
  if(ids.length){
    plazasObjs=ids.map(id=>resolverPlaza(id)).filter(Boolean);
  } else if(esPrec){
    const prec=DB.preceptores.find(p=>p.id===lic.preceptorId);
    const pl=prec&&prec.nroPlaza?DB.plazas.find(p=>p.nroPlaza===prec.nroPlaza):null;
    if(pl) plazasObjs=[pl];
  }
  const plazas=plazasObjs.map(pl=>({
    nroPlaza:pl.nroPlaza, cue:inst?.cue||'—',
    cargo:pl.materia==='Preceptoría'?'PRECEPTOR/A':'PROFESOR/A',
    campoDisciplinar:(pl.materia||'—').toUpperCase(),
    horas:pl.horasCatedra||0, div:pl.curso||'—', turno:(pl.turno||'—').toUpperCase(),
    fechaCreacion:fmtDate(pl.fechaCreacion), fechaCierre:pl.fechaCierre?fmtDate(pl.fechaCierre):'',
  }));

  // Suplente STF vinculado, si lo hay (sólo aplica a licencias de docentes)
  let agenteReemplazo='—';
  if(!esPrec&&lic.docenteId){
    const sup=DB.designaciones.find(d=>d.docenteTitularId===lic.docenteId&&d.desde===lic.desde&&(d.hasta||'')===(lic.hasta||'')&&d.estado==='activa');
    if(sup){
      const supDoc=DB.docentes.find(x=>x.id===sup.docenteId);
      if(supDoc) agenteReemplazo=`${supDoc.nombre} (${sup.caracter})`;
    }
  }

  const solicitanteDni = s ? (s.obj?.dni?` (${s.obj.dni})`:'') : '';
  const codigo = lic.nroExp || `LIC-${String(lic.id).slice(-6)}`;
  const campos=[
    {label:'Solicitante', value:`${s?s.nombre:'—'}${solicitanteDni}`},
    {label:'Establecimiento Origen', value: inst?`${inst.cue||'—'}-${inst.nombre}`:'—'},
    {label:'Fecha Desde', value: fmtDate(lic.desde)},
    {label:'Fecha Hasta', value: lic.hasta?fmtDate(lic.hasta):'—'},
    {label:'Tipo', value: lic.tipo||'—'},
    {label:'Cantidad de días', value: dias!=null?dias:'—'},
    {label:'Norma Legal', value: lic.normaLegal||'—'},
    {label:'N° Certificado Médico', value: lic.nroCertificadoMedico||'—'},
    {label:'Motivo', value: lic.motivo||'—'},
    {label:'Agente que cubre (suplencia)', value: agenteReemplazo},
    ...(lic.estado==='anulada'&&lic.anulacion?[{label:'Motivo de anulación', value:`${lic.anulacion.motivo} (${lic.anulacion.por}, ${lic.anulacion.fecha})`}]:[]),
  ];

  const bodyHTML = modalDetalleTramite({
    codigo, estado: lic.estado,
    fechaDesde: fmtDate(lic.desde), fechaHasta: lic.hasta?fmtDate(lic.hasta):fmtDate(lic.desde),
    campos, plazas, historial: lic.historial||[],
  });

  const acciones = `<div class="form-actions" style="margin-top:16px">
    <button class="btn btn-ghost" onclick="closeModal()">Cerrar</button>
    <button class="btn btn-ghost" onclick="abrirDesdeDetalle(()=>generarFormularioLicencia(${lic.id}))" style="border:1.5px solid #1a3a5c;color:#1a3a5c">🖨️ Formulario</button>
    ${puedeGestionarPersonal()&&lic.estado==='pendiente'?(
      licenciaTienePlazaAsociada(lic)
        ? `<button class="btn btn-ghost" onclick="closeModal();asociarPlaza(${lic.id})" style="border:1px solid #c4b5fd;color:#6d28d9">🔗 Editar Plazas</button>
           <button class="btn btn-danger" onclick="closeModal();cambiarLic(${lic.id},'rechazada')">✗ Rechazar</button>
           <button class="btn btn-success" onclick="closeModal();cambiarLic(${lic.id},'aprobada')">✓ Aprobar</button>`
        : `<button class="btn btn-primary" onclick="closeModal();asociarPlaza(${lic.id})">🔗 Asociar Plazas</button>
           <span style="font-size:11px;color:#94a3b8;align-self:center">Asociá una plaza para poder aprobar/rechazar</span>`
    ):puedeGestionarPersonal()&&(lic.docenteId||lic.preceptorId)?`
      <button class="btn btn-primary" onclick="closeModal();asociarPlaza(${lic.id})">🔗 ${ids.length?'Editar':'Asociar'} plaza</button>`:''}
    ${botonesGestionLic(lic,true)}
  </div>`;

  showModal(`Detalle de Licencia`, bodyHTML+acciones);
}
// ══════════════════════════════════════════════════════════════
// CARGOS Y HORAS CÁTEDRA POR AGENTE
// Director/a, Vice Director/a, Secretario/a y Preceptor/a son CARGOS.
// Un/a agente puede tener:
//   • 1 cargo + hasta 18 hs cátedra (con tolerancia de 2 hs más → máx. 20), o
//   • ningún cargo + hasta 36 hs cátedra.
// La carga se calcula sobre todas las instituciones donde figura la misma
// persona (mismo nombre y DNI).
// ══════════════════════════════════════════════════════════════
const CARGOS_JERARQUICOS = ['Director/a','Vice Director/a','Secretario/a','Preceptor/a'];
const LIM_HS_CON_CARGO = 18, TOLERANCIA_HS_CON_CARGO = 2, LIM_HS_SIN_CARGO = 36;
function esCargoJerarquico(cargo){ return CARGOS_JERARQUICOS.includes(cargo); }
// Carga vigente (designaciones activas/en licencia + preceptorías) de una persona
function cargaVigenteAgente(docenteId, opts={}){
  const base = DB.docentes.find(d=>d.id===docenteId);
  const cargos=[]; let horas=0;
  const conjuntos=[];
  if(base && base.dni && _normNombrePersona(base.nombre)){
    Object.keys(INST_DATA).forEach(k=>{
      const data=INST_DATA[k]; if(!data||!data.docentes) return;
      data.docentes.filter(d=>_normDni(d.dni)===_normDni(base.dni) && _normNombrePersona(d.nombre)===_normNombrePersona(base.nombre))
        .forEach(d=>conjuntos.push({data, docId:d.id, inst:INSTITUCIONES.find(i=>i.id===parseInt(k))}));
    });
  }
  if(!conjuntos.length) conjuntos.push({data:DB, docId:docenteId, inst:INSTITUCIONES.find(i=>i.id===currentInstitucionId)});
  conjuntos.forEach(({data,docId,inst})=>{
    const plazasCargo=new Set();
    // Si se indica un período, sólo cuentan las designaciones que se superponen con él.
    const p=opts.periodo, cruza=d=>!p||!p.desde||((!d.hasta||d.hasta>=p.desde)&&(!p.hasta||!d.desde||d.desde<=p.hasta));
    (data.designaciones||[]).filter(d=>d.docenteId===docId&&(d.estado==='activa'||d.estado==='licencia')&&!(data===DB&&d.id===opts.excludeDesigId)&&cruza(d)).forEach(d=>{
      horas+=(parseInt(d.horas)||0);
      if(esCargoJerarquico(d.cargo)){ cargos.push(`${d.cargo}${inst?' ('+inst.nombre+')':''}`); plazasCargo.add(d.nroPlaza); }
    });
    (data.preceptores||[]).filter(pr=>pr.docenteId===docId&&pr.estado==='activo'&&!plazasCargo.has(pr.nroPlaza)).forEach(pr=>{
      cargos.push(`Preceptor/a${inst?' ('+inst.nombre+')':''}`);
    });
  });
  return {cargos, horas};
}
// Evalúa la carga proyectada si se suma una designación (cargo + horas).
// Devuelve {nivel:'ok'|'aviso'|'error', msg}
function evaluarCargaAgente(docenteId, nuevo={}){
  const v0=cargaVigenteAgente(docenteId,{excludeDesigId:nuevo.excludeDesigId, periodo:nuevo.desde?{desde:nuevo.desde,hasta:nuevo.hasta||''}:null});
  const cargos=v0.cargos.length + (esCargoJerarquico(nuevo.cargo)?1:0);
  const horas=v0.horas + (parseInt(nuevo.horas)||0);
  const resumen=`Cargos: ${cargos}${v0.cargos.length?' ('+v0.cargos.join(', ')+(esCargoJerarquico(nuevo.cargo)?' + '+nuevo.cargo:'')+')':(esCargoJerarquico(nuevo.cargo)?' ('+nuevo.cargo+')':'')} · Horas cátedra: ${horas}`;
  if(cargos>1) return {nivel:'error', cargos, horas, msg:`Un/a agente puede tener como máximo 1 cargo (Director/a, Vice Director/a, Secretario/a o Preceptor/a). ${resumen}.`};
  if(cargos===1){
    const tope=LIM_HS_CON_CARGO+TOLERANCIA_HS_CON_CARGO;
    if(horas>tope) return {nivel:'error', cargos, horas, msg:`Con un cargo, el máximo es ${LIM_HS_CON_CARGO} hs cátedra (hasta ${tope} hs con la tolerancia de ${TOLERANCIA_HS_CON_CARGO} hs). ${resumen}.`};
    if(horas>LIM_HS_CON_CARGO) return {nivel:'aviso', cargos, horas, msg:`Con un cargo, lo habitual es hasta ${LIM_HS_CON_CARGO} hs cátedra; se está usando la tolerancia de ${TOLERANCIA_HS_CON_CARGO} hs (${horas} hs). ${resumen}.`};
  } else if(horas>LIM_HS_SIN_CARGO){
    return {nivel:'error', cargos, horas, msg:`Sin cargo, el máximo es ${LIM_HS_SIN_CARGO} hs cátedra. ${resumen}.`};
  }
  return {nivel:'ok', cargos, horas, msg:resumen};
}
// Atajo para formularios: true si se puede seguir (pide confirmación en avisos)
// Si supera el límite se puede registrar igual cuando es una designación con
// fecha pasada o una modificación justificada: se pide la justificación y
// queda guardada en el trámite (sgeTomarJustifCarga la entrega al guardar).
let _justifCarga=null;
function sgeTomarJustifCarga(){ const j=_justifCarga; _justifCarga=null; return j; }
function confirmarCargaAgente(docenteId, nuevo){
  _justifCarga=null;
  const r=evaluarCargaAgente(docenteId, nuevo);
  if(r.nivel==='error'){
    const hoy=new Date().toISOString().split('T')[0];
    const pasada=!!(nuevo.hasta&&nuevo.hasta<hoy);
    const txt=prompt(`⚠️ Supera el límite: ${r.msg}\n\n${pasada?'Es una designación con fecha pasada.':'Si es una modificación justificada (p. ej. resolución o autorización),'} escribí la justificación para registrarla igualmente. Queda registrada en el trámite.\n\nDejá vacío o cancelá para no registrarla.`, pasada?'Designación con fecha pasada (servicio ya cumplido)':'');
    if(!txt||!txt.trim()) return false;
    _justifCarga={texto:txt.trim(), control:r.msg, pasada, fecha:hoy, usuario:(currentUser&&currentUser.nombre)||''};
    return true;
  }
  if(r.nivel==='aviso') return confirm('⚠️ '+r.msg+'\n\n¿Continuar de todos modos?');
  return true;
}

// ══════════════════════════════════════════════════════════════
// CONTROLES PREVIOS A LA APROBACIÓN (estilo "Resultado de los controles
// realizados" del instructivo oficial) — se corren antes de aprobar
// cualquier trámite (Licencias, Designaciones, Traslados, Permutas, Bajas).
// Si algún control NO se supera, se avisa y se bloquea la aprobación hasta
// que se corrija (asociar plaza, liberar la plaza, etc.).
// ══════════════════════════════════════════════════════════════
function controlesAntesDeAprobar(tipo, obj){
  const controles=[];
  if(tipo==='licencia'){
    const tienePlaza=getPlazaIds(obj).length>0;
    controles.push({ok:tienePlaza, txt:tienePlaza?'Control de plaza(s) asociada(s) — Superado.':'Control de plaza(s) asociada(s) — NO Superado. Asociá la plaza con "🔗 Asociar Plazas" antes de aprobar.'});
    controles.push({ok:!!obj.tipo, txt:obj.tipo?'Control de Tipo de Licencia / Norma Legal — Superado.':'Control de Tipo de Licencia / Norma Legal — NO Superado.'});
  } else if(tipo==='designacion'){
    const plaza=DB.plazas.find(p=>p.nroPlaza===obj.nroPlaza);
    const habilitada=plaza?plaza.habilitada!==false:false;
    controles.push({ok:habilitada, txt:habilitada?'Control de plaza habilitada — Superado.':'Control de plaza habilitada — NO Superado (la plaza está deshabilitada o no existe).'});
    if(plaza&&plaza.turno){
      const chk=chequearCompatibilidadTurno(obj.docenteId, plaza.turno);
      controles.push({ok:chk.ok, txt:chk.ok?'Control de superposición de turno — Superado.':`Control de superposición de turno — NO Superado (ya tiene cargo en turno "${chk.conflictos[0]}").`});
    }
    const repetido=DB.designaciones.some(d=>d.id!==obj.id&&d.nroPlaza===obj.nroPlaza&&d.estado==='activa');
    controles.push({ok:!repetido, txt:!repetido?'Control de Repetición de Cargos — Superado.':'Control de Repetición de Cargos — NO Superado (la plaza ya tiene un/a agente activo/a).'});
    const carga=evaluarCargaAgente(obj.docenteId,{cargo:obj.cargo,horas:obj.horas,excludeDesigId:obj.id,desde:obj.desde,hasta:obj.hasta});
    const jc=obj.justificacionCarga;
    controles.push({ok:carga.nivel!=='error'||!!jc, txt:carga.nivel!=='error'?`Control de cargos y horas cátedra — Superado. ${carga.msg}`:jc?`Control de cargos y horas cátedra — Superado con justificación: «${jc.texto}» (${jc.usuario||''}, ${fmtDate(jc.fecha)}). ${carga.msg}`:`Control de cargos y horas cátedra — NO Superado. ${carga.msg}`});
  } else if(tipo==='traslado'){
    const origenOk=DB.designaciones.some(d=>d.docenteId===obj.docenteId&&d.nroPlaza===obj.nroPlazaOrigen&&d.estado==='activa');
    controles.push({ok:origenOk, txt:origenOk?'Control de designación activa en plaza de origen — Superado.':'Control de designación activa en plaza de origen — NO Superado.'});
    const destinoLibre=!DB.designaciones.some(d=>d.nroPlaza===obj.nroPlazaDestino&&d.estado==='activa');
    controles.push({ok:destinoLibre, txt:destinoLibre?'Control de plaza destino libre — Superado.':'Control de plaza destino libre — NO Superado (ya está ocupada).'});
  } else if(tipo==='permuta'){
    const origenOk=DB.designaciones.some(d=>d.docenteId===obj.docenteId&&d.nroPlaza===obj.nroPlazaOrigen&&d.estado==='activa');
    controles.push({ok:origenOk, txt:origenOk?'Control de designación activa en plaza propia — Superado.':'Control de designación activa en plaza propia — NO Superado.'});
  } else if(tipo==='baja'){
    const activa=DB.designaciones.some(d=>d.docenteId===obj.docenteId&&d.nroPlaza===obj.nroPlaza&&d.estado==='activa');
    controles.push({ok:activa, txt:activa?'Control de designación activa en la plaza — Superado.':'Control de designación activa en la plaza — NO Superado.'});
  }
  return controles;
}
// Ejecuta los controles y, si alguno falla, avisa y devuelve false (bloquea
// la aprobación). Si todo está superado, devuelve true y deja seguir.
function verificarControlesOAvisar(tipo, obj){
  const controles=controlesAntesDeAprobar(tipo, obj);
  const fallas=controles.filter(c=>!c.ok);
  if(fallas.length){
    alert('RESULTADO DE LOS CONTROLES REALIZADOS\n\nNo se puede aprobar — hay controles sin superar:\n\n'+
      controles.map(c=>`${c.ok?'✅':'❌'} ${c.txt}`).join('\n'));
    return false;
  }
  return true;
}
// Pide el motivo del rechazo manual mediante un modal propio del sistema
// (en vez de window.prompt, que algunos navegadores/visores bloquean o
// deshabilitan). Al confirmar, despacha al finalizador correspondiente
// según "tipo", pasándole el motivo ya escrito.
function abrirModalMotivoRechazo(tipo, id){
  showModal('Rechazar Trámite',`
    <div class="alert-warning" style="margin-bottom:14px">⚠️ Indicá el motivo del rechazo — va a quedar registrado en el historial del trámite.</div>
    ${formGroup('Motivo del rechazo',`<textarea id="f-motivo-rechazo" class="form-input" style="min-height:90px" placeholder="Detallá por qué se rechaza este trámite..." autofocus></textarea>`,true)}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-danger" onclick="ejecutarRechazoConMotivo('${tipo}',${id})">❌ Confirmar Rechazo</button>
    </div>`);
}
function ejecutarRechazoConMotivo(tipo, id){
  const motivo=(document.getElementById('f-motivo-rechazo')?.value||'').trim()||'Rechazado sin motivo detallado.';
  closeModal();
  if(tipo==='lic-doc') finalizarRechazoLicDoc(id, motivo);
  else if(tipo==='lic-prec') finalizarRechazoLicPrec(id, motivo);
  else if(tipo==='desig') finalizarRechazoDesig(id, motivo);
  else if(tipo==='traslado') finalizarRechazoTraslado(id, motivo);
  else if(tipo==='permuta') finalizarRechazoPermuta(id, motivo);
  else if(tipo==='baja') finalizarRechazoBaja(id, motivo);
}

function asociarPlaza(licId){
  if(!puedeGestionarPersonal()){alert('No tenés permisos para asociar plazas a licencias.');return;}
  const lic=DB.licencias.find(l=>l.id===licId);
  if(!lic) return;
  const esPrec = !!lic.preceptorId;
  const doc = esPrec ? null : DB.docentes.find(d=>d.id===lic.docenteId);
  const prec = esPrec ? DB.preceptores.find(p=>p.id===lic.preceptorId) : null;
  const nombrePersona = esPrec ? (prec?.nombre||'—') : (doc?.nombre||'—');
  // Plazas propias: designaciones del docente, o la plaza asignada al/a la preceptor/a
  const plazasPropias = esPrec
    ? (prec&&prec.nroPlaza ? [prec.nroPlaza] : [])
    : DB.designaciones.filter(d=>d.docenteId===lic.docenteId).map(d=>d.nroPlaza);
  const seleccionadas=getPlazaIds(lic);
  const plazasChecks = esPrec
    ? DB.plazas.filter(p=>p.estado==='activa').map(p=>`<label style="display:flex;align-items:center;gap:8px;padding:7px 4px;border-bottom:1px solid #f1f5f9;font-size:13px;cursor:pointer">
        <input type="checkbox" class="fl-plaza-chk" value="${p.id}"${seleccionadas.includes(p.id)?' checked':''}>
        <span>[${p.nroPlaza}] ${p.materia} — ${p.turno}${plazasPropias.includes(p.nroPlaza)?' <strong>⭐ (del preceptor/a)</strong>':''}</span>
      </label>`).join('')
    : plazasChecklistMultiInst(lic.docenteId, seleccionadas, 'fl-plaza-chk');
  showModal('Asociar Plaza(s) a Licencia',`
    <div class="alert-info" style="margin-bottom:14px;font-size:13px">
      Licencia de <strong>${nombrePersona}</strong> (${esPrec?'Preceptor/a':'Docente'}) — ${lic.tipo} (${fmtDate(lic.desde)} → ${fmtDate(lic.hasta)})
    </div>
    <label style="font-size:9.5pt;display:block;margin-bottom:6px;font-weight:bold;color:#334155">Plaza(s) afectada(s) por esta licencia</label>
    <div style="max-height:280px;overflow-y:auto;border:1px solid #e2e8f0;border-radius:8px;padding:4px 10px">${plazasChecks||'<div style="padding:10px;color:#94a3b8;font-size:12px">No hay plazas activas</div>'}</div>
    <div style="font-size:11px;color:#64748b;margin-top:8px;margin-bottom:12px">Podés marcar más de una plaza, incluso de otras instituciones si la persona trabaja en varias. Las plazas marcadas con ⭐ corresponden a ${esPrec?'la plaza del/de la preceptor/a':'designaciones del docente'}.</div>
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-primary" onclick="guardarAsocPlaza(${licId})">🔗 Asociar</button>
    </div>`);
}
function guardarAsocPlaza(licId){
  const ids=Array.from(document.querySelectorAll('.fl-plaza-chk:checked')).map(el=>parseInt(el.value));
  if(!ids.length){alert('Seleccioná al menos una plaza');return;}
  const lic=DB.licencias.find(l=>l.id===licId);
  lic.plazaIds=ids;
  delete lic.plazaId;
  const nros=ids.map(id=>resolverPlaza(id)?.nroPlaza).filter(Boolean).join(', ');
  registrarHistorial(lic,'AGREGAR PLAZAS',`Plazas asociadas: ${nros}.`);
  closeModal(); navigate(currentSection||'licencias');
}
function cambiarLic(id,estado){
  if(!puedeGestionarPersonal()){alert('No tenés permisos para aprobar/rechazar licencias.');return;}
  const lic=DB.licencias.find(l=>l.id===id);
  if(!lic) return;
  // La plaza asociada sólo es obligatoria para APROBAR. Un rechazo manual no la necesita.
  if(estado==='aprobada'&&!licenciaTienePlazaAsociada(lic)){
    alert('Primero tenés que asociar la(s) plaza(s) afectada(s) por esta licencia. Usá el botón "🔗 Asociar Plazas" antes de aprobar.');
    return;
  }
  if(estado==='aprobada'&&!verificarControlesOAvisar('licencia',lic)) return;

  // ── Rama Preceptor/a: primero se agregan las plazas, y recién al finalizar queda aprobada ──
  if(lic.preceptorId){
    const prec=DB.preceptores.find(p=>p.id===lic.preceptorId);

    if(estado==='aprobada'){
      // La(s) plaza(s) afectada(s) ya se asociaron antes con "🔗 Asociar Plazas"
      // (requisito para llegar hasta acá); acá sólo se muestran, no se vuelven a pedir.
      let plazasAsoc = getPlazaIds(lic).map(id=>resolverPlaza(id)).filter(Boolean);
      if(!plazasAsoc.length && prec&&prec.nroPlaza){
        const pl=DB.plazas.find(pl=>pl.nroPlaza===prec.nroPlaza);
        if(pl) plazasAsoc=[pl];
      }

      showModal('Aprobar Licencia',`
        <div style="background:#eff6ff;border:1px solid #93c5fd;border-radius:10px;padding:14px;margin-bottom:18px">
          <div style="font-weight:700;color:#1e40af;font-size:14px;margin-bottom:4px">📋 ${prec?.nombre||'—'} (Preceptor/a) — ${lic.tipo}</div>
          <div style="font-size:13px;color:#1e40af">
            ${fmtDate(lic.desde)} → ${fmtDate(lic.hasta)}
            ${lic.nroExp?`· <span style="font-size:11px;color:#6d28d9">${lic.nroExp}</span>`:''}
          </div>
        </div>
        <div style="background:#f8fafc;border-radius:10px;padding:16px;margin-bottom:4px;border-left:4px solid #0f766e">
          <div style="font-size:12px;font-weight:800;color:#0f766e;text-transform:uppercase;margin-bottom:10px">
            🏛️ Plaza(s) afectada(s)
          </div>
          ${plazasAsoc.length?plazasAsoc.map(p=>`<div style="padding:5px 0;font-size:13px;color:#334155">
            <code style="background:#ccfbf1;color:#0f766e;padding:2px 7px;border-radius:5px;font-size:12px;font-weight:700">${p.nroPlaza}</code> ${p.materia} — ${p.turno}
          </div>`).join(''):'<div style="color:#94a3b8;font-size:12px">Sin plazas asociadas</div>'}
          <div style="font-size:11px;color:#94a3b8;margin-top:6px">¿Hay que corregirlas? Cerrá este modal y usá "🔗 Editar Plazas" antes de aprobar.</div>
        </div>

        ${_htmlRubro7y8Licencia(lic)}
        <div class="form-actions">
          <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
          <button class="btn btn-success" onclick="finalizarAprobacionLicPrec(${id})">✅ Aprobar licencia</button>
        </div>`);
      return;
    } else if(estado==='rechazada'){
      abrirModalMotivoRechazo('lic-prec', id);
    }
    return;
  }

  const doc=DB.docentes.find(d=>d.id===lic.docenteId);

  if(estado==='aprobada'){
    const desigs=DB.designaciones.filter(d=>d.docenteId===lic.docenteId&&d.estado==='activa');
    // La(s) plaza(s) afectada(s) ya se asociaron antes con "🔗 Asociar Plazas"
    // (requisito para llegar hasta acá); acá sólo se muestran, no se vuelven a pedir.
    const plazasAsoc=getPlazaIds(lic).map(id=>resolverPlaza(id)).filter(Boolean);

    const desigOpts=desigs.map(d=>`<option value="${d.id}">[${d.nroPlaza}] ${d.materia} — ${d.curso} (${d.cargo})</option>`).join('');
    const docOpts=DB.docentes.filter(d=>d.estado==='activo').map(d=>`<option value="${d.id}">${d.nombre}</option>`).join('');

    showModal('Aprobar Licencia',`
      <div style="background:#eff6ff;border:1px solid #93c5fd;border-radius:10px;padding:14px;margin-bottom:18px">
        <div style="font-weight:700;color:#1e40af;font-size:14px;margin-bottom:4px">📋 ${doc?.nombre||'—'} — ${lic.tipo}</div>
        <div style="font-size:13px;color:#1e40af">
          ${fmtDate(lic.desde)} → ${fmtDate(lic.hasta)}
          ${lic.nroExp?`· <span style="font-size:11px;color:#6d28d9">${lic.nroExp}</span>`:''}
        </div>
      </div>

      <!-- Plaza(s) ya asociadas -->
      <div style="background:#f8fafc;border-radius:10px;padding:16px;margin-bottom:14px;border-left:4px solid #1a3a5c">
        <div style="font-size:12px;font-weight:800;color:#1a3a5c;text-transform:uppercase;margin-bottom:10px">
          🏛️ Plaza(s) afectada(s)
        </div>
        ${plazasAsoc.length?plazasAsoc.map(p=>`<div style="padding:5px 0;font-size:13px;color:#334155">
          <code style="background:#dbeafe;color:#1e40af;padding:2px 7px;border-radius:5px;font-size:12px;font-weight:700">${p.nroPlaza}</code> ${p.materia} — ${p.turno}
        </div>`).join(''):'<div style="color:#94a3b8;font-size:12px">Sin plazas asociadas</div>'}
        <div style="font-size:11px;color:#94a3b8;margin-top:6px">¿Hay que corregirlas? Cerrá este modal y usá "🔗 Editar Plazas" antes de aprobar.</div>
      </div>

      <!-- Suplente -->
      ${desigs.length?`
      <div style="background:#f8fafc;border-radius:10px;padding:16px;margin-bottom:14px;border-left:4px solid #1a5c3a">
        <div style="font-size:12px;font-weight:800;color:#1a5c3a;text-transform:uppercase;margin-bottom:10px">
          👩‍🏫 Designar suplente (opcional)
        </div>
        ${formGroup('Cargo a cubrir',selectH('f-desig-lic',`<option value="">— No designar suplente —</option>`+desigOpts))}
        ${formGroup('Docente suplente',selectH('f-suplente',`<option value="">— Seleccionar —</option>`+docOpts))}
        ${formGroup('Carácter de la suplencia',selectH('f-car-lic',CARACTERES.map(c=>`<option value="${c}"${c==='Sup. Término Fijo'?' selected':''}>${c}</option>`).join('')))}
        <div style="font-size:11px;color:#94a3b8;margin-top:-10px">Período: ${fmtDate(lic.desde)} → ${fmtDate(lic.hasta)}. Al vencer, el sistema habilitará el reintegro automático.</div>
      </div>`:''}

      ${_htmlRubro7y8Licencia(lic)}

      <div class="form-actions">
        <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
        <button class="btn btn-success" onclick="finalizarAprobacionLic(${id})">✅ Aprobar licencia</button>
      </div>`);
    return;
  }

  if(estado==='rechazada'){
    abrirModalMotivoRechazo('lic-doc', id);
    return;
  }
  navigate(currentSection||'licencias');
}

function finalizarRechazoLicPrec(id, motivo){
  const lic=DB.licencias.find(l=>l.id===id);
  if(!lic) return;
  const prec=DB.preceptores.find(p=>p.id===lic.preceptorId);
  lic.estado='rechazada';
  registrarHistorial(lic,'RECHAZADO',motivo);
  if(prec && prec.estado==='licencia') prec.estado='activo';
  showToast(`❌ Licencia de ${prec?.nombre||'preceptor/a'} rechazada`,'#991b1b');
  navigate(currentSection||'licencias');
}
function finalizarRechazoLicDoc(id, motivo){
  const lic=DB.licencias.find(l=>l.id===id);
  if(!lic) return;
  const doc=DB.docentes.find(d=>d.id===lic.docenteId);
  lic.estado='rechazada';
  registrarHistorial(lic,'RECHAZADO',motivo);
  if(doc && doc.estado==='licencia') doc.estado='activo';
  crearNotificacion(lic.docenteId,'lic_rechazada',
    'Tu licencia fue rechazada ❌',
    `Tu solicitud de Licencia "${lic.tipo}" (del ${fmtDate(lic.desde)} al ${fmtDate(lic.hasta)}) fue rechazada por la dirección. Motivo: ${motivo}.`
  );
  showToast('❌ Licencia rechazada','#991b1b');
  navigate(currentSection||'licencias');
}

function finalizarAprobacionLic(licId){
  const lic=DB.licencias.find(l=>l.id===licId);
  if(!lic) return;
  const doc=DB.docentes.find(d=>d.id===lic.docenteId);

  // La(s) plaza(s) afectada(s) ya quedaron asociadas con "🔗 Asociar Plazas"; acá no se
  // vuelven a pedir ni a recalcular — sólo se usa lo que ya está seleccionado en la licencia.

  // Recién ahora queda efectivamente aprobada la licencia
  lic.estado='aprobada';
  registrarHistorial(lic,'APROBADO','');
  // La licencia impacta sólo en la(s) plaza(s) asociada(s), no en todos los cargos del docente
  marcarDesignacionesEnLicencia(lic, doc);
  crearNotificacion(lic.docenteId,'lic_aprobada',
    'Tu licencia fue aprobada ✅',
    `Tu solicitud de Licencia "${lic.tipo}" fue aprobada. Período: del ${fmtDate(lic.desde)} al ${fmtDate(lic.hasta)}.${lic.nroExp?' Exp.: '+lic.nroExp:''} La dirección tomará nota de tu ausencia en ese período.`
  );

  // Rubro 7: Autorización del trámite
  registrarAutorizacionLic(lic);

  // Crear STF si se eligió suplente
  const desigId=parseInt(v('f-desig-lic'));
  const supId=parseInt(v('f-suplente'));
  if(desigId&&supId) crearSTFdesdeLib(licId);
  else { closeModal(); showToast('✅ Licencia aprobada correctamente','#166534'); navigate(currentSection||'licencias'); }
}
// Registra el Rubro 7 (Autorización del trámite): N° de Resolución, observaciones,
// y el/la funcionario/a autorizante (siempre el usuario director/secretario/admin que aprueba).
function registrarAutorizacionLic(lic){
  const nroRes=v('f-nro-res'), obs=v('f-obs-autorizacion');
  lic.nroResolucion = nroRes||lic.nroResolucion||'';
  lic.observacionesAutorizacion = obs||lic.observacionesAutorizacion||'';
  lic.funcionarioAutorizante = nombreActor();
  lic.fechaAutorizacion = new Date().toISOString().split('T')[0];
  // Rubro 4.2: remunerada/porcentaje, definido por el directivo según el tipo de licencia
  const selRem=document.getElementById('f-remunerada');
  if(selRem){
    lic.remunerada = selRem.value==='SI';
    lic.porcentaje = v('f-porcentaje')||(lic.remunerada?'100%':'0%');
  }
  // Rubro 8: documentación adosada, un único campo de texto libre
  const elDocs=document.getElementById('f-docs-adjuntos');
  if(elDocs) lic.docsAdjuntos = elDocs.value.trim();
  registrarHistorial(lic,'AUTORIZACIÓN REGISTRADA',`${nroRes?'Res. '+nroRes+'. ':''}Funcionario/a: ${nombreActor()}.`);
}
// Bloque HTML compartido (Rubro 4.2 remunerada, Rubro 8 documentación, Rubro 7 autorización)
// que el directivo completa al aprobar una licencia, según el tipo declarado.
function _htmlRubro7y8Licencia(lic){
  const pagoInfo = CODIGO_PAGO_INFO[codigoPagoDeLicencia(lic)];
  const remuneradaSugerida = pagoInfo?.remunerada===false ? 'NO' : 'SI';
  const porcentajeSugerido = pagoInfo?.porcentaje || (remuneradaSugerida==='SI'?'100%':'0%');
  // Si la licencia tiene un N° de Certificado Médico asociado (Salud Laboral)
  // y todavía no se cargó documentación adosada, se precompleta automáticamente
  // con ese número para que el directivo no tenga que tipearlo de nuevo.
  const docsAdjuntosSugerido = lic.docsAdjuntos || (lic.nroCertificadoMedico ? `Certificado médico N° ${lic.nroCertificadoMedico} (Salud Laboral)` : '');
  return `
    <div style="background:#f8fafc;border-radius:10px;padding:16px;margin-bottom:14px;border-left:4px solid #0f766e">
      <div style="font-size:12px;font-weight:800;color:#0f766e;text-transform:uppercase;margin-bottom:10px">💰 Rubro 4.2 — ¿Es remunerada?</div>
      <div class="form-grid-2">
        ${formGroup('¿Remunerada? (Si/No)',`<select id="f-remunerada" class="form-input" onchange="actualizarPorcentajeSugerido()"><option value="SI"${remuneradaSugerida==='SI'?' selected':''}>SI</option><option value="NO"${remuneradaSugerida==='NO'?' selected':''}>NO</option></select>`)}
        ${formGroup('Porcentaje',inputH('f-porcentaje','text',porcentajeSugerido))}
      </div>
      <div style="font-size:11px;color:#94a3b8;margin-top:-8px">Sugerido según el código de pago (${codigoPagoDeLicencia(lic)}) de esta licencia; el/la directivo/a puede modificarlo.</div>
    </div>
    <div style="background:#f8fafc;border-radius:10px;padding:16px;margin-bottom:14px;border-left:4px solid #92400e">
      <div style="font-size:12px;font-weight:800;color:#92400e;text-transform:uppercase;margin-bottom:10px">📎 Rubro 8 — Documentación adosada al trámite</div>
      ${formGroup('Documentación presentada',`<textarea id="f-docs-adjuntos" class="form-input" style="min-height:70px" placeholder="ej: Certificado médico N° 04521 (Dr. Pérez), copia de DNI">${docsAdjuntosSugerido}</textarea>`)}
      <div style="font-size:11px;color:#94a3b8;margin-top:-8px">Detallá toda la documentación efectivamente presentada. Dejalo vacío si no corresponde.</div>
    </div>
    <div style="background:#f8fafc;border-radius:10px;padding:16px;margin-bottom:4px;border-left:4px solid #6d28d9">
      <div style="font-size:12px;font-weight:800;color:#6d28d9;text-transform:uppercase;margin-bottom:10px">✍️ Rubro 7 — Autorización del trámite</div>
      <div class="form-grid-2">
        ${formGroup('N° de Resolución (opcional)',inputH('f-nro-res','text','','ej: 1234/26'))}
        ${formGroup('Observaciones de la autorización',inputH('f-obs-autorizacion','text',''))}
      </div>
      <div style="font-size:11px;color:#94a3b8;margin-top:-8px">Se registra automáticamente con tu nombre (${currentUser.nombre}) y la fecha de hoy como funcionario/a autorizante.</div>
    </div>`;
}
function actualizarPorcentajeSugerido(){
  const sel=document.getElementById('f-remunerada');
  const inp=document.getElementById('f-porcentaje');
  if(sel&&inp) inp.value = sel.value==='SI'?'100%':'0%';
}

// Asociación de plaza(s) al aprobar la licencia de un/a Preceptor/a
function finalizarAprobacionLicPrec(licId){
  const lic=DB.licencias.find(l=>l.id===licId);
  if(!lic) return;
  const prec=DB.preceptores.find(p=>p.id===lic.preceptorId);

  // La(s) plaza(s) afectada(s) ya quedaron asociadas con "🔗 Asociar Plazas"; acá no se
  // vuelven a pedir. Si la licencia quedó habilitada sólo por la plaza propia del/de la
  // preceptor/a (sin asociación explícita), se la deja registrada ahora para que quede
  // reflejada en la licencia ya aprobada.
  if(!getPlazaIds(lic).length && prec&&prec.nroPlaza){
    const pl=DB.plazas.find(pl=>pl.nroPlaza===prec.nroPlaza);
    if(pl){
      lic.plazaIds=[pl.id]; delete lic.plazaId;
      registrarHistorial(lic,'AGREGAR PLAZAS',`Plazas asociadas: ${pl.nroPlaza}.`);
    }
  }

  // Recién ahora queda efectivamente aprobada la licencia
  lic.estado='aprobada';
  registrarHistorial(lic,'APROBADO','');
  if(prec) prec.estado='licencia';

  registrarAutorizacionLic(lic);
  closeModal();
  showToast(`✅ Licencia aprobada correctamente`,'#166534');
  navigate(currentSection||'licencias');
}

function crearSTFdesdeLib(licId){
  const lic=DB.licencias.find(l=>l.id===licId);
  const desigId=parseInt(v('f-desig-lic'));
  const supId=parseInt(v('f-suplente'));
  const caracter=v('f-car-lic')||'Sup. Término Fijo';
  if(!desigId||!supId){closeModal();navigate(currentSection||'licencias');return;}

  const desigOrig=DB.designaciones.find(d=>d.id===desigId);
  if(!desigOrig){closeModal();navigate(currentSection||'licencias');return;}

  // Suspender la designación original
  desigOrig.estado='licencia';

  // Crear STF
  const nuevaSTF={
    id:uid(),
    nroPlaza:desigOrig.nroPlaza,
    docenteId:supId,
    caracter,
    cargo:desigOrig.cargo.replace('Titular','Suplente'),
    materia:desigOrig.materia,
    curso:desigOrig.curso,
    horas:desigOrig.horas,
    desde:lic.desde,
    hasta:lic.hasta,
    estado:'activa',
    docenteTitularId:desigOrig.docenteId,
    desigTitularId:desigId,
  };
  registrarHistorial(nuevaSTF,'INGRESO FORMULARIO',`Suplencia por licencia ${lic.nroExp||''}. Plazas asociadas: ${desigOrig.nroPlaza}.`);
  DB.designaciones.push(nuevaSTF);

  // Auto-vincular plaza en la licencia si no estaba asociada
  if(!getPlazaIds(lic).length){
    const plaza=DB.plazas.find(p=>p.nroPlaza===desigOrig.nroPlaza);
    if(plaza){ lic.plazaIds=[plaza.id]; delete lic.plazaId; }
  }

  // Notificar al suplente
  const suplente=DB.docentes.find(d=>d.id===supId);
  const titular=DB.docentes.find(d=>d.id===desigOrig.docenteId);
  crearNotificacion(supId,'alta_desig',
    `Nueva designación — ${caracter}`,
    `Fuiste designado/a como ${caracter} (${desigOrig.cargo.replace('Titular','Suplente')}) en ${desigOrig.materia} — ${desigOrig.curso} (Plaza ${desigOrig.nroPlaza}), cubriendo a ${titular?.nombre||'el/la titular'}. Período: ${fmtDate(lic.desde)} al ${fmtDate(lic.hasta)}.`
  );

  closeModal();
  const toast=document.createElement('div');
  toast.innerHTML=`✅ ${suplente?.nombre||'Suplente'} designado/a como ${caracter} en plaza ${desigOrig.nroPlaza}`;
  toast.style.cssText='position:fixed;bottom:24px;right:24px;background:#166534;color:#fff;padding:12px 20px;border-radius:10px;font-size:14px;font-weight:600;z-index:9999;box-shadow:0 4px 20px rgba(0,0,0,0.2)';
  document.body.appendChild(toast);
  setTimeout(()=>toast.remove(),4000);
  navigate(currentSection||'licencias');
}
function openNuevaLic(){
  const docOpts=DB.docentes.filter(d=>d.estado==='activo').map(d=>`<option value="${d.id}">${d.nombre}</option>`).join('')
    + (usuariosPendientesVinculacion('docente').length
      ? `<optgroup label="🆕 Usuarios nuevos (sin legajo docente todavía)">`+
        usuariosPendientesVinculacion('docente').map(u=>`<option value="nuevo:${u.id}">${u.datosPersonales.apellido||''}, ${u.datosPersonales.nombres||u.nombre} — @${u.usuario}</option>`).join('')+
        `</optgroup>`
      : '');
  const precOpts=DB.preceptores.filter(p=>p.estado==='activo').map(p=>`<option value="${p.id}">${p.nombre}</option>`).join('')
    + (usuariosPendientesVinculacion('preceptor').length
      ? `<optgroup label="🆕 Usuarios nuevos (sin legajo de preceptor todavía)">`+
        usuariosPendientesVinculacion('preceptor').map(u=>`<option value="nuevo:${u.id}">${u.datosPersonales.apellido||''}, ${u.datosPersonales.nombres||u.nombre} — @${u.usuario}</option>`).join('')+
        `</optgroup>`
      : '');
  showModal('Nueva Solicitud de Licencia',`
    ${formGroup('Solicitante',`<select id="f-lic-rol" class="form-input" onchange="actualizarSolicitanteLic()"><option value="docente">👩‍🏫 Docente</option><option value="preceptor">🗂️ Preceptor/a</option></select>`,true)}
    <div id="f-lic-wrap-doc">${formGroup('Docente',selectH('f-doc',docOpts),true)}</div>
    <div id="f-lic-wrap-prec" style="display:none">${formGroup('Preceptor/a',selectH('f-prec',precOpts),true)}</div>
    <div style="font-size:11px;color:#94a3b8;margin-top:-10px;margin-bottom:12px">💡 Si elegís un "usuario nuevo", se le crea su legajo automáticamente a partir de los datos que ya cargó (todavía sin plaza asignada).</div>
    ${formGroup('Tipo de Licencia (Norma Legal)',`<select id="f-tipo" class="form-input" onchange="actualizarCodigoLicSugerido()">${OPCIONES_TIPO_LICENCIA_HTML}</select>`,true)}
    <div class="form-grid-2">
      ${formGroup('Código de Licencia (situación de pago)',`<select id="f-codigoLic" class="form-input">${OPCIONES_CODIGO_LICENCIA_HTML}</select>`)}
      <div style="font-size:11px;color:#94a3b8;align-self:flex-end;padding-bottom:10px">Se sugiere según el Tipo elegido; cambialo si corresponde otra situación de pago (con/sin sueldo, 50%, gremial).</div>
    </div>
    <div class="form-grid-2">
      ${formGroup('Desde',inputH('f-desde','date',''),true)}
      ${formGroup('Hasta',inputH('f-hasta','date',''))}
    </div>
    ${formGroup('Motivo / Observaciones (opcional)',inputH('f-motivo','text',''))}
    ${formGroup('Norma Legal',inputH('f-normaLegal','text','','ej: D CS 5923 12A - Enf. Corto Tratamiento'))}
    ${formGroup('N° Certificado Médico (si aplica)',inputH('f-certMedico','text',''))}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="_certMedicaVinculando=null;closeModal()">Cancelar</button>
      <button class="btn btn-success" onclick="saveNuevaLic()">Registrar</button>
    </div>`);
}
function actualizarSolicitanteLic(){
  const rol=document.getElementById('f-lic-rol')?.value;
  const wDoc=document.getElementById('f-lic-wrap-doc'), wPrec=document.getElementById('f-lic-wrap-prec');
  if(wDoc) wDoc.style.display = rol==='preceptor'?'none':'block';
  if(wPrec) wPrec.style.display = rol==='preceptor'?'block':'none';
}
function saveNuevaLic(){
  const rol=v('f-lic-rol')||'docente';
  if(rol==='preceptor'){
    if(!v('f-prec')||!v('f-tipo')||!v('f-desde')){alert('Complete los campos obligatorios');return;}
  } else {
    if(!v('f-doc')||!v('f-tipo')||!v('f-desde')){alert('Complete los campos obligatorios');return;}
  }
  const base = {id:uid(),tipo:v('f-tipo'),desde:v('f-desde'),hasta:v('f-hasta'),motivo:v('f-motivo'),normaLegal:v('f-normaLegal'),nroCertificadoMedico:v('f-certMedico'),nroExp:generarNroExpLicencia(v('f-tipo'),v('f-desde'),v('f-codigoLic')),estado:'pendiente'};
  if(rol==='preceptor'){
    const raw=v('f-prec');
    base.preceptorId = raw.startsWith('nuevo:') ? crearPreceptorDesdeUsuarioPendiente(parseInt(raw.split(':')[1])) : parseInt(raw);
  } else {
    const raw=v('f-doc');
    base.docenteId = raw.startsWith('nuevo:') ? crearDocenteDesdeUsuarioPendiente(parseInt(raw.split(':')[1])) : parseInt(raw);
  }
  registrarHistorial(base,'INGRESO FORMULARIO','');
  DB.licencias.push(base);

  // Si esta licencia se está cargando a partir de una Certificación Médica
  // (Salud Laboral) ya aprobada, quedan asociadas entre sí.
  if(_certMedicaVinculando){
    const cert = DB.certificacionesMedicas.find(x=>x.id===_certMedicaVinculando);
    if(cert){
      cert.licenciaId = base.id;
      cert.estadoCerti = 'Cargado';
      registrarHistorial(cert,'LICENCIA ASOCIADA', `Licencia N° ${base.nroExp} cargada por la dirección.`);
    }
    _certMedicaVinculando = null;
    closeModal();
    showToast('✅ Licencia cargada y asociada a la certificación médica','#166534');
    navigate('cert-medicas');
    return;
  }

  closeModal();navigate(currentSection||'licencias');
}

// ─── DESIGNACIONES ───
// Situaciones de Revista — estilo SAGE (sage.entrerios.gov.ar). Se agregaron las
// situaciones que trae SAGE y no estaban contempladas; 'Cargo Vacante', 'Interino'
// y 'STF' se mantienen con el mismo valor interno de siempre (no se renombran) para
// no romper los lugares del sistema que ya comparan contra esos tres valores
// exactos — 'Cargo Vacante' equivale a la "SUP. CARGO VACANTE" de SAGE y 'STF' a su
// "SUP. TER. F. ART 80" (ver SIT_REVISTA_DESC, más abajo).
const CARACTERES = [
  'Titular','Suplente','Interino','Transitorio','Contratado/a',
  'Sup. Término Fijo','Cargo Vacante','Sup. Ter. F. Art. 169',
  'Idóneo (Art. 146 Res. 1000/13)','Cargo Político','Tit. Condicional R500','Estabilidad Laboral',
];
const MODALIDADES_DESIG = ['Designación por Listado','Concurso','Proyecto','Artículo 40 (Constitución Provincial)'];
// Mapeo de modalidad de designación a los códigos y etiquetas que exige el FU-01
// (Rubro 1: Trámite, y el segmento "Tipo" del N° de Trámite)
const MODALIDAD_DESIG_CODIGO = {
  'Concurso':'DC', 'Proyecto':'DP', 'Designación por Listado':'DL', 'Listado':'DL', 'Artículo 40 (Constitución Provincial)':'A40', 'Idóneo':'ID',
};
const MODALIDAD_DESIG_LABEL = {
  'Listado':'DESIGNACIÓN POR LISTADO (DL)',
  'Concurso':'DESIGNACIÓN POR CONCURSO (DC)',
  'Proyecto':'DESIGNACIÓN POR PROYECTO (DP)',
  'Designación por Listado':'DESIGNACIÓN POR LISTADO (DL)',
  'Artículo 40 (Constitución Provincial)':'DESIGNACIÓN ARTÍCULO 40 — CONSTITUCIÓN PROVINCIAL (A40)',
  'Idóneo':'DESIGNACIÓN IDÓNEO (ID)',
};

let _desigCaracter='', _desigEstado='activas';
function _tablaDesigHTML(q){
  const hoy=new Date().toISOString().split('T')[0];
  let data=DB.designaciones;
  if(_desigCaracter) data=data.filter(d=>d.caracter===_desigCaracter||(_desigCaracter==='Sup. Término Fijo'&&d.caracter==='STF'));
  if(_desigEstado==='activas') data=data.filter(sgeDesigVigente);
  else if(_desigEstado==='pendientes') data=data.filter(d=>d.estado==='pendiente');
  else if(_desigEstado==='historicas') data=data.filter(d=>d.estado!=='pendiente'&&!sgeDesigVigente(d));
  q=String(q||'').toLowerCase().trim();
  if(q) data=data.filter(d=>{ const doc=DB.docentes.find(x=>x.id===d.docenteId);
    return [d.nroPlaza,d.cargo,d.materia,d.curso,d.caracter,d.nroExp,doc&&doc.nombre,doc&&doc.dni].some(x=>String(x||'').toLowerCase().includes(q)); });
  data=data.slice().sort((a,b)=>String(a.nroPlaza||'').localeCompare(String(b.nroPlaza||''),'es',{numeric:true})||(b.desde||'').localeCompare(a.desde||''));
  const cols=[
    {key:'nroPlaza',  label:'Plaza',  render:r=>`<code style="background:#f1f5f9;padding:2px 7px;border-radius:5px;font-size:12px;font-family:monospace;color:#334155;white-space:nowrap">${r.nroPlaza||'—'}</code>`},
    {key:'docente',   label:'Docente', render:r=>{
      const doc=DB.docentes.find(d=>d.id===r.docenteId);
      const titular=r.docenteTitularId?DB.docentes.find(d=>d.id===r.docenteTitularId):null;
      return `<div class="persona-celda"><div class="nom">${doc?.nombre||'—'}</div>${titular?`<div class="sub" style="color:#854d0e">↩ reemplaza a ${titular.nombre}</div>`:(doc?.dni?`<div class="sub">DNI ${doc.dni}</div>`:'')}</div>`;
    }},
    {key:'cargoMat',  label:'Cargo / Materia', render:r=>`<div style="font-size:13px;font-weight:600;color:#334155">${r.cargo||'—'}</div>
      <div style="font-size:11.5px;color:#64748b;max-width:240px">${[r.materia, r.curso, r.horas?`${r.horas} hs`:''].filter(x=>x&&x!=='—').join(' · ')}</div>`},
    {key:'sr',        label:'Situación', render:r=>`<div style="display:flex;flex-direction:column;gap:3px;align-items:flex-start">${badgeCaracter(r.caracter)}${r.modalidad?`<span class="badge badge-purple">${r.modalidad}</span>`:''}</div>`},
    {key:'per',       label:'Período', render:r=>{
      const vencido=r.hasta&&r.hasta<hoy&&r.estado==='activa';
      return `<div style="font-size:12.5px;white-space:nowrap">${fmtDate(r.desde)}</div>
        <div style="font-size:11.5px;white-space:nowrap;${vencido?'color:#dc2626;font-weight:700':'color:#64748b'}">${r.hasta?`hasta ${fmtDate(r.hasta)}${vencido?' ⚠️':''}`:'Sin vencimiento'}</div>`;
    }},
    {key:'estado',    label:'Estado',  render:r=>badge(r.estado)},
    {key:'acc',label:'',render:r=>{
      const vencidoPendiente=r.estado==='activa'&&['STF','Interino'].includes(r.caracter)&&r.hasta&&r.hasta<hoy;
      let visibles;
      if(r.estado==='pendiente') visibles=`<button class="btn btn-success btn-sm" onclick="cambiarDesigPendiente(${r.id},'aprobada')">✅ Aprobar</button>
          <button class="btn btn-danger btn-sm" onclick="cambiarDesigPendiente(${r.id},'rechazada')" title="Rechazar">✗</button>`;
      else if(vencidoPendiente) visibles=`<button class="btn btn-sm" onclick="confirmarReintegro(${r.id})" style="background:#fff7ed;border:1.5px solid #f97316;color:#c2410c;font-weight:700">🔄 Reintegrar</button>`;
      else visibles=`<button class="btn btn-ghost btn-sm" onclick="verDetalleDesig(${r.id})">🔍 Ver</button>`;
      const editable=!['anulada','pendiente'].includes(r.estado);
      return `<div class="acc-fila">${visibles}${menuAcciones([
        {label:'🖨️ Notificación', onclick:`generarNotifDesignacion(${r.id})`},
        r.estado==='pendiente'||vencidoPendiente?{label:'🔍 Ver detalle', onclick:`verDetalleDesig(${r.id})`}:null,
        r.nroPlaza&&{label:'🕓 Historial de la plaza', onclick:`verHistorialPlaza('${r.nroPlaza}')`},
        editable&&{label:'✏️ Editar', onclick:`openEditDesig(${r.id})`},
        (puedeAnularDesig(r)||(r.estado==='activa'&&!vencidoPendiente))&&'-',
        r.estado==='activa'&&!vencidoPendiente&&{label:'⏸️ Inactivar', onclick:`inactivarDesig(${r.id})`},
        puedeAnularDesig(r)&&{label:'🚫 Anular', peligro:true, onclick:`anularDesig(${r.id})`},
      ])}</div>`;
    }},
  ];
  return `<div style="font-size:12px;color:#64748b;margin:0 0 8px">${data.length} designaci${data.length!==1?'ones':'ón'}</div>
    <div class="table-wrap tabla-compacta">${tableHTML(cols,data,q?'Ninguna designación coincide con la búsqueda':'No hay designaciones',
      r=>`ondblclick="verDetalleDesig(${r.id})" style="cursor:pointer" title="Doble clic para ver más detalles"`)}</div>`;
}
function renderDesignaciones(filtroCaracter, filtroEstado){
  if(filtroCaracter!==undefined) _desigCaracter=filtroCaracter;
  if(filtroEstado) _desigEstado=filtroEstado;
  const D=DB.designaciones;
  const tots = {
    // Vigentes (activas o en licencia, sin fecha de término cumplida).
    'Cargo Vacante': D.filter(d=>d.caracter==='Cargo Vacante'&&sgeDesigVigente(d)).length,
    'Interino':      D.filter(d=>d.caracter==='Interino'&&sgeDesigVigente(d)).length,
    'STF':           D.filter(d=>(d.caracter==='Sup. Término Fijo'||d.caracter==='STF')&&sgeDesigVigente(d)).length,
    'Pendientes':    D.filter(d=>d.estado==='pendiente').length,
  };
  const conteo={activas:D.filter(sgeDesigVigente).length, pendientes:tots.Pendientes,
    historicas:D.filter(d=>d.estado!=='pendiente'&&!sgeDesigVigente(d)).length, todas:D.length};
  const nombres={activas:'Vigentes',pendientes:'Pendientes',historicas:'Históricas',todas:'Todas'};
  const ir=(c,e)=>`document.querySelector('.main-content').innerHTML=renderDesignaciones(${JSON.stringify(c)},${JSON.stringify(e)})`;
  const tabs=Object.keys(nombres).map(t=>`<button class="tab-btn${_desigEstado===t?' active':''}" onclick="${ir(_desigCaracter,t).replace(/"/g,'&quot;')}">${nombres[t]}<span class="cnt">${conteo[t]}</span></button>`).join('');
  const filtroSR=`<select class="form-input" style="max-width:220px" onchange="${ir('__V__',_desigEstado).replace('"__V__"','this.value').replace(/"/g,'&quot;')}">
      <option value="">Todas las situaciones</option>${CARACTERES.map(c=>`<option value="${c}"${_desigCaracter===c?' selected':''}>${c}</option>`).join('')}</select>`;
  return `${sectionHeader('Designaciones en Cargos',`<button class="btn btn-success" onclick="irACargarTramite(1)">+ Nueva Designación</button>`)}
    <div class="cards-grid" style="grid-template-columns:repeat(4,1fr);margin-bottom:20px">
      <div style="cursor:pointer" title="Ver las vigentes en Cargo Vacante" onclick="${ir('Cargo Vacante','activas').replace(/"/g,'&quot;')}">${cardHTML('Cargo Vacante',tots['Cargo Vacante'],'🏛️','#1e40af')}</div>
      <div style="cursor:pointer" title="Ver las vigentes Interinas" onclick="${ir('Interino','activas').replace(/"/g,'&quot;')}">${cardHTML('Interinos',tots['Interino'],'⏳','#854d0e')}</div>
      <div style="cursor:pointer" title="Ver las vigentes Sup. Término Fijo (STF)" onclick="${ir('Sup. Término Fijo','activas').replace(/"/g,'&quot;')}">${cardHTML('STF',tots['STF'],'🔄','#6d28d9')}</div>
      <div style="cursor:pointer" title="Ver las pendientes de aprobación" onclick="${ir('','pendientes').replace(/"/g,'&quot;')}">${cardHTML('Pendientes de aprobación',tots['Pendientes'],'🕓','#92400e')}</div>
    </div>
    <div class="tabs" style="margin-bottom:14px">${tabs}</div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:10px">
      <input class="search-input" style="flex:1;min-width:220px;margin:0" placeholder="🔍 Buscar por docente, DNI, plaza, cargo, materia o expediente…" oninput="document.getElementById('lista-desig').innerHTML=_tablaDesigHTML(this.value)">
      ${filtroSR}
    </div>
    <div id="lista-desig">${_tablaDesigHTML('')}</div>`;
}

// Vista de detalle de una designación (se abre con doble clic sobre la fila)
// Busca un registro por id en TODAS las instituciones cargadas (los ids son únicos
// globalmente vía uid()). Devuelve {item, institucionId, data} o null.
function buscarRegistroGlobal(coleccion, id){
  for(const key of Object.keys(INST_DATA)){
    const data=INST_DATA[key];
    if(!data||!data[coleccion]) continue;
    const item=data[coleccion].find(x=>x.id===id);
    if(item) return {item, institucionId:parseInt(key), data};
  }
  return null;
}
// Busca el/la usuario/a (login) vinculado/a a un docenteId dentro de la institución actual,
// ya sea de forma directa o dentro de su array de instituciones múltiples.
function usuarioDeDocente(docenteId){
  return USUARIOS.find(u=>{
    if(u.docenteId===docenteId && (!u.institucionId || u.institucionId===currentInstitucionId)) return true;
    if(Array.isArray(u.instituciones)) return u.instituciones.some(v=>v.institucionId===currentInstitucionId && v.docenteId===docenteId);
    return false;
  });
}
// Busca una plaza por id en TODAS las instituciones cargadas (los ids son únicos globalmente).
function buscarPlazaGlobal(plazaId){
  const hallado = buscarRegistroGlobal('plazas', plazaId);
  if(!hallado) return null;
  const inst = INSTITUCIONES.find(i=>i.id===hallado.institucionId);
  return {plaza:hallado.item, institucionId:hallado.institucionId, inst};
}
// Arma el checklist de plazas para asociar a una licencia, agrupado por institución
// (incluye TODAS las instituciones en las que el/la docente trabaja o trabajó).
function plazasChecklistMultiInst(docenteId, idsSeleccionados, claseCheckbox){
  const usuario = usuarioDeDocente(docenteId);
  const misInsts = docenteInstituciones(usuario);
  const bloques = misInsts.map(v=>{
    const data = INST_DATA[v.institucionId];
    if(!data) return '';
    const inst = INSTITUCIONES.find(i=>i.id===v.institucionId);
    const nrosDoc = data.designaciones.filter(d=>d.docenteId===v.docenteId).map(d=>d.nroPlaza);
    const plazasInst = data.plazas.filter(p=>p.estado==='activa');
    if(!plazasInst.length) return '';
    const filas = plazasInst.map(p=>{
      const esDelDocente = nrosDoc.includes(p.nroPlaza);
      return `<label style="display:flex;align-items:center;gap:8px;padding:6px 4px;border-bottom:1px solid #f1f5f9;font-size:13px;cursor:pointer">
        <input type="checkbox" class="${claseCheckbox}" value="${p.id}"${idsSeleccionados.includes(p.id)?' checked':''}>
        <span>[${p.nroPlaza}] ${p.materia} — ${p.turno}${esDelDocente?' <strong>⭐ (del docente)</strong>':''}</span>
      </label>`;
    }).join('');
    return `<div style="margin-bottom:10px">
      <div style="font-size:11px;font-weight:800;color:#475569;margin-bottom:4px;text-transform:uppercase">🏫 ${inst?inst.nombre:'Institución '+v.institucionId} — CUE ${inst?.cue||'—'}</div>
      ${filas}
    </div>`;
  }).join('');
  return bloques || '';
}
// Devuelve una plaza por id: primero en la institución actual, si no la busca en todas.
function resolverPlaza(id){
  return DB.plazas.find(p=>p.id===id) || buscarPlazaGlobal(id)?.plaza || null;
}
function verDetalleDesig(desigId){
  let d=DB.designaciones.find(x=>x.id===desigId);
  let dataCtx=DB, institucionCtx=currentInstitucionId;
  let esOtraInstitucion=false;
  if(!d){
    const hallado=buscarRegistroGlobal('designaciones', desigId);
    if(!hallado) return;
    d=hallado.item; dataCtx=hallado.data; institucionCtx=hallado.institucionId;
    esOtraInstitucion = institucionCtx!==currentInstitucionId;
  }
  const doc=dataCtx.docentes.find(x=>x.id===d.docenteId);
  const titular=d.docenteTitularId?dataCtx.docentes.find(x=>x.id===d.docenteTitularId):null;
  const inst=INSTITUCIONES.find(i=>i.id===institucionCtx)||getInstUser()||instActual();
  const pl=dataCtx.plazas.find(p=>p.nroPlaza===d.nroPlaza);

  const plazas = pl ? [{
    nroPlaza:pl.nroPlaza, cue:inst?.cue||'—',
    cargo:(d.cargo||(pl.materia==='Preceptoría'?'Preceptor/a':'Profesor/a')).toUpperCase(),
    campoDisciplinar:(d.materia||pl.materia||'—').toUpperCase(),
    horas:d.horas||pl.horasCatedra||0, div:d.curso||pl.curso||'—', turno:(pl.turno||'—').toUpperCase(),
    fechaCreacion:fmtDate(pl.fechaCreacion), fechaCierre:pl.fechaCierre?fmtDate(pl.fechaCierre):'',
  }] : [];

  // N° de trámite real de la designación (ej: DI3456-00012-2026). Si todavía
  // no lo tiene, se le asigna ahora con la misma numeración del resto del sistema.
  if(!d.nroExp){ try{ asegurarNroExpDesignaciones(dataCtx); }catch(e){} }
  const codigo = d.nroExp || `DC-${String(d.id).slice(-6)}`;
  const campos=[
    {label:'Agente Designado', value: doc?`${doc.nombre}${doc.dni?` (${doc.dni})`:''}`:'—'},
    {label:'Establecimiento Origen', value: inst?`${inst.cue||'—'}-${inst.nombre}`:'—'},
    {label:'Fecha Desde', value: fmtDate(d.desde)},
    {label:'Fecha Hasta', value: d.hasta?fmtDate(d.hasta):'Abierto'},
    {label:'Situación Revista', value: d.caracter||'—'},
    {label:'Modalidad', value: d.modalidad||'—'},
    {label:'Cargo', value: d.cargo||'—'},
    {label:'Agente Reemplazado', value: titular?`${titular.nombre}${titular.dni?` (${titular.dni})`:''}`:'—'},
    ...(d.estado==='anulada'&&d.anulacion?[{label:'Motivo de anulación', value:`${d.anulacion.motivo} (${d.anulacion.por}, ${d.anulacion.fecha})`}]:[]),
  ];

  const bodyHTML = modalDetalleTramite({
    codigo, estado: d.estado,
    fechaDesde: fmtDate(d.desde), fechaHasta: d.hasta?fmtDate(d.hasta):fmtDate(d.desde),
    campos, plazas, historial: d.historial||[],
  });

  const acciones = esOtraInstitucion
    ? `<div class="alert-info" style="margin-top:16px">ℹ️ Esta designación pertenece a otra institución (${inst?inst.nombre:'—'}). Para gestionarla (editar, inactivar, emitir notificación), ingresá a esa institución.</div>
       <div class="form-actions" style="margin-top:10px"><button class="btn btn-ghost" onclick="closeModal()">Cerrar</button></div>`
    : `<div class="form-actions" style="margin-top:16px">
    <button class="btn btn-ghost" onclick="closeModal()">Cerrar</button>
    <button class="btn btn-ghost" onclick="abrirDesdeDetalle(()=>generarNotifDesignacion(${d.id}))" style="border:1.5px solid #1a3a5c;color:#1a3a5c">🖨️ Notificación</button>
    <button class="btn btn-ghost" onclick="abrirDesdeDetalle(()=>verHistorialPlaza('${d.nroPlaza}'),true)" style="border:1px solid #c4b5fd;color:#6d28d9">🕓 Historial de la plaza</button>
    ${puedeGestionarPersonal()&&d.estado!=='anulada'?`<button class="btn btn-ghost" onclick="closeModal();openEditDesig(${d.id})">✏️ Modificar</button>`:''}
    ${botonAnularDesig(d,true)}
    ${puedeGestionarPersonal()&&d.estado==='activa'?`<button class="btn btn-danger" onclick="closeModal();inactivarDesig(${d.id})">Inactivar</button>`:''}
  </div>`;

  showModal(`Detalle de Designación`, bodyHTML+acciones);
}

// ── Anular una designación (Admin, Director/a y Secretario/a): el motivo es obligatorio ──
function puedeAnularDesig(d){ return puedeGestionarPersonal() && d && ['pendiente','activa','licencia'].includes(d.estado); }
function botonAnularDesig(d, desdeDetalle){
  if(!puedeAnularDesig(d)) return '';
  return `<button class="btn btn-danger btn-sm" onclick="${desdeDetalle?'closeModal();':''}anularDesig(${d.id})">🚫 Anular</button>`;
}
// Las liquidaciones en borrador del agente se recalculan con los servicios vigentes
function _recalcularLiqPorDesig(d){
  let n=0;
  liqLista().filter(l=>l.sujetoTipo==='docente' && l.sujetoId===d.docenteId && l.estado==='Borrador').forEach(l=>{ try{ liqRecalcular(l); n++; }catch(e){} });
  return n;
}
function anularDesig(id){
  const d=DB.designaciones.find(x=>x.id===id);
  if(!puedeAnularDesig(d)){ alert('No tenés permisos para anular esta designación, o ya no se puede anular.'); return; }
  const doc=DB.docentes.find(x=>x.id===d.docenteId);
  const reemplazo=(d.desigTitularId&&DB.designaciones.find(x=>x.id===d.desigTitularId&&x.estado==='licencia'))||null;
  showModal('Anular Designación',`
    <div class="alert-warning" style="margin-bottom:14px">⚠️ La designación de <strong>${doc?doc.nombre:'—'}</strong> (${d.cargo||'—'}${d.materia?' · '+d.materia:''}, Plaza ${d.nroPlaza||'—'}, ${d.nroExp||''}) quedará <strong>ANULADA</strong>: la plaza se libera, deja de liquidarse y el agente no la cuenta en su carga horaria. El trámite no se borra.</div>
    ${formGroup('Motivo de la anulación',`<textarea id="f-ad-motivo" class="form-input" style="min-height:80px" placeholder="Por qué se anula esta designación (queda en el Registro de trabajo del trámite)..."></textarea>`,true)}
    ${reemplazo?'<div class="alert-info" style="font-size:12px">Esta designación reemplazaba a un titular en licencia: el cargo del titular vuelve a quedar activo.</div>':''}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-danger" onclick="confirmarAnulacionDesig(${id})">🚫 Confirmar anulación</button>
    </div>`);
}
function confirmarAnulacionDesig(id){
  const d=DB.designaciones.find(x=>x.id===id); if(!d) return;
  const motivo=(document.getElementById('f-ad-motivo')?.value||'').trim();
  if(!motivo){ alert('Indicá el motivo de la anulación: es obligatorio y queda registrado en el trámite.'); return; }
  const estabaVigente=['activa','licencia'].includes(d.estado);
  d.estado='anulada';
  d.anulacion={motivo, fecha:fechaHoraStr(), por:currentUser?nombreActor():'Sistema'};
  registrarHistorial(d,'ANULADO',`Motivo de anulación: ${motivo}`);
  // Si reemplazaba a un titular, el titular recupera su cargo (salvo que otra suplencia siga vigente)
  if(estabaVigente){
    if(d.desigTitularId){
      const dt=DB.designaciones.find(x=>x.id===d.desigTitularId);
      const otra=DB.designaciones.some(x=>x.id!==d.id && x.desigTitularId===d.desigTitularId && x.estado==='activa');
      if(dt && dt.estado==='licencia' && !otra) dt.estado='activa';
    }
    if(d.docenteTitularId){
      const otraDoc=DB.designaciones.some(x=>x.id!==d.id && x.docenteTitularId===d.docenteTitularId && x.estado==='activa');
      if(!otraDoc) recalcularEstadoDocentePorLicencias(d.docenteTitularId);
    }
    recalcularEstadoDocentePorLicencias(d.docenteId);
  }
  crearNotificacion(d.docenteId,'inact_desig','Designación anulada 🚫',`Tu designación en ${d.materia||d.cargo||'—'} (Plaza ${d.nroPlaza||'—'}, ${d.caracter||'—'}) fue anulada por la dirección. Motivo: ${motivo}.`);
  const nLiq=_recalcularLiqPorDesig(d);
  closeModal(); guardarEstado();
  showToast(`🚫 Designación anulada${nLiq?` · ${nLiq} liquidación(es) en borrador recalculada(s)`:''}`,'#991b1b');
  navigate(currentSection||'designaciones');
}
function inactivarDesig(id){
  if(!puedeGestionarPersonal()) return;
  const desig=DB.designaciones.find(d=>d.id===id);
  if(desig){
    desig.estado='inactiva';
    crearNotificacion(desig.docenteId,'inact_desig',
      'Designación dada de baja',
      `Tu designación en ${desig.materia} — ${desig.curso} (Plaza ${desig.nroPlaza}, ${desig.caracter}) fue dada de baja con fecha ${fmtDate(new Date().toISOString().split('T')[0])}. Contactá a la secretaría para mayor información.`
    );
    registrarHistorial(desig,'BAJA DE DESIGNACIÓN','');
  }
  navigate(currentSection||'designaciones');
}

// Aprobación/rechazo de una designación nueva (queda en estado "pendiente"
// hasta que un superior la apruebe). Recién al aprobarla se aplican los
// efectos reales: pasa a "activa", el titular/designación de referencia
// (si corresponde) pasa a "licencia", y se notifica al/a la docente.
function cambiarDesigPendiente(id, estado){
  if(!puedeGestionarPersonal()){ alert('No tenés permisos para aprobar/rechazar designaciones.'); return; }
  const d=DB.designaciones.find(x=>x.id===id);
  if(!d||d.estado!=='pendiente') return;
  if(estado==='aprobada'){
    if(!verificarControlesOAvisar('designacion',d)) return;
    d.estado='activa';
    if(d.desigTitularId){
      const dt=DB.designaciones.find(x=>x.id===d.desigTitularId);
      if(dt) dt.estado='licencia';
    }
    if(d.docenteTitularId){
      const dtDoc=DB.docentes.find(x=>x.id===d.docenteTitularId);
      if(dtDoc && dtDoc.estado!=='baja' && dtDoc.estado!=='renuncia') dtDoc.estado='licencia';
    }
    registrarHistorial(d,'APROBADA',`Designación aprobada por ${nombreActor()}.`);
    const hastaTexto=d.hasta?` hasta el ${fmtDate(d.hasta)}`:'(sin fecha de vencimiento)';
    crearNotificacion(d.docenteId,'alta_desig',
      `Nueva designación — ${d.caracter}`,
      `Fuiste designado/a como ${d.cargo} en ${d.materia} — ${d.curso} (Plaza ${d.nroPlaza}, ${d.caracter}) a partir del ${fmtDate(d.desde)}${hastaTexto}.`
    );
    showToast('✅ Designación aprobada','#166534');
    try{ sgeOfrecerRolTrasDesignacion(d); }catch(e){}
  } else {
    abrirModalMotivoRechazo('desig', id);
    return;
  }
  navigate(currentSection||'designaciones');
}
function finalizarRechazoDesig(id, motivo){
  const d=DB.designaciones.find(x=>x.id===id);
  if(!d) return;
  d.estado='rechazada';
  registrarHistorial(d,'RECHAZADA',motivo);
  showToast('❌ Designación rechazada','#991b1b');
  navigate(currentSection||'designaciones');
}

