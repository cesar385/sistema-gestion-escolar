// ══════════════════════════════════════════════════════════════
// GESTIÓN DE USUARIOS
// ══════════════════════════════════════════════════════════════

const ROLES_DISPONIBLES = [
  {value:'docente',    label:'Docente'},
  {value:'preceptor',  label:'Preceptor/a'},
  {value:'secretario', label:'Secretario/a'},
  {value:'director',   label:'Director/a'},
  {value:'alumno',     label:'Alumno/a'},
  {value:'padre',      label:'Padre / Tutor'},
  {value:'admin',      label:'Administrador'},
];

// ── Agentes (docentes / preceptores) de la institución que todavía no tienen usuario ──
function _instIdActual(){ if(currentInstitucionId) return currentInstitucionId; const k=Object.keys(INST_DATA).find(k=>INST_DATA[k]===DB); return k?parseInt(k):null; }
function _usuarioCubreDocente(u, d){
  if(!['docente','director','secretario'].includes(u.rol) || !u.docenteId) return false;
  if(u.docenteId===d.id && (!u.institucionId || u.institucionId===_instIdActual())) return true;
  // mismo agente (nombre + DNI) con usuario vinculado desde otra institución
  const dataU=INST_DATA[u.institucionId]; const du=dataU && (dataU.docentes||[]).find(x=>x.id===u.docenteId);
  return !!(du && d.dni && _normDni(du.dni)===_normDni(d.dni) && _normNombrePersona(du.nombre)===_normNombrePersona(d.nombre));
}
function agentesSinUsuario(){
  const out=[];
  (DB.docentes||[]).forEach(d=>{
    if(d.estado==='baja') return;
    if(!USUARIOS.some(u=>_usuarioCubreDocente(u,d))) out.push({tipo:'docente', id:d.id, nombre:d.nombre, dni:d.dni, detalle:`${d.cargo||'Docente'}${d.materia?' · '+d.materia:''}`});
  });
  (DB.preceptores||[]).forEach(p=>{
    if(p.estado && p.estado!=='activo') return;
    if(p.docenteId && (DB.docentes||[]).some(d=>d.id===p.docenteId)) return;   // ya cubierto por su legajo docente
    if(!USUARIOS.some(u=>u.rol==='preceptor' && u.preceptorId===p.id)) out.push({tipo:'preceptor', id:p.id, nombre:p.nombre, dni:p.dni, detalle:'Preceptor/a'});
  });
  return out;
}
function _usuarioSugerido(nombre){
  const norm=t=>String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9 ]/g,'').trim();
  const partes=norm(nombre).split(/\s+/).filter(Boolean);
  let base=(partes[0]?partes[0][0]:'u')+(partes.length>1?partes[partes.length-1]:'');
  let u=base, n=2; while(USUARIOS.some(x=>x.usuario===u)) u=base+(n++);
  return u;
}
async function crearUsuarioAgente(tipo,id){
  const a=agentesSinUsuario().find(x=>x.tipo===tipo && x.id===id); if(!a) return;
  const clave=String(a.dni||'').replace(/\D/g,'');
  if(clave.length<4){ alert('El agente no tiene DNI cargado: creá el usuario manualmente con "+ Nuevo Usuario".'); return; }
  const nuevo={id:uid(), usuario:_usuarioSugerido(a.nombre), rol:tipo==='docente'?'docente':'preceptor', nombre:a.nombre, estado:'activo', institucionId:_instIdActual()};
  if(tipo==='docente') nuevo.docenteId=id; else nuevo.preceptorId=id;
  await establecerClave(nuevo, clave);
  USUARIOS.push(nuevo); guardarEstado();
  showToast(`✅ Usuario <strong>${nuevo.usuario}</strong> creado para ${a.nombre} — clave inicial: su DNI (sin puntos)`,'#166534');
  usrRefrescar();
}
async function crearUsuariosFaltantes(){
  for(const a of agentesSinUsuario()){ if(String(a.dni||'').replace(/\D/g,'').length>=4) await crearUsuarioAgente(a.tipo,a.id); }
}
// ── Rol de la cuenta según el cargo designado ───────────────────────────────
// El menú depende del ROL de la cuenta; el cargo está en la DESIGNACIÓN. Estas
// funciones detectan cuándo no coinciden (p. ej. una docente designada
// Director/a cuya cuenta sigue con rol Docente) y permiten corregirlo.
function sgeRolDeCargo(cargo){
  const c=String(cargo||'').toLowerCase();
  if(/director|rector/.test(c)) return 'director';
  if(/secretari/.test(c)) return 'secretario';
  return null;
}
// Rol que le corresponde a la cuenta según sus designaciones vigentes en su
// institución principal. null = no hay datos suficientes para sugerir nada.
function sgeRolSugerido(u){
  if(!u || !['docente','director','secretario'].includes(u.rol) || !u.institucionId || !u.docenteId) return null;
  const data=INST_DATA[u.institucionId]; if(!data) return null;
  const des=(data.designaciones||[]).filter(d=>d.docenteId===u.docenteId);
  if(!des.length) return null;
  const vig=des.filter(d=>d.estado==='activa'||d.estado==='licencia');
  const roles=vig.map(d=>sgeRolDeCargo(d.cargo)).filter(Boolean);
  if(roles.includes('director')) return 'director';
  if(roles.includes('secretario')) return 'secretario';
  return 'docente';
}
function sgeCuentasConRolDistinto(){
  return USUARIOS.map(u=>({u, rol:sgeRolSugerido(u)})).filter(x=>x.rol && x.rol!==x.u.rol);
}
function sgeAplicarRolPorCargo(userId, rol){
  if(!currentUser || currentUser.rol!=='admin'){ alert('Sólo el administrador puede cambiar el rol de una cuenta.'); return; }
  const u=USUARIOS.find(x=>x.id===userId); if(!u || !['docente','director','secretario'].includes(rol)) return;
  if(u.id===currentUser.id){ alert('No podés cambiar el rol de tu propia cuenta.'); return; }
  const antes=u.rol; u.rol=rol;
  const doc=(INST_DATA[u.institucionId]?.docentes||[]).find(d=>d.id===u.docenteId);
  if(doc){ if(rol==='docente') delete doc.rolInstitucional; else doc.rolInstitucional=rol; }
  guardarEstado();
  showToast(`✅ ${u.nombre}: rol ${ROL_LABEL[antes]||antes} → ${ROL_LABEL[rol]||rol}. Verá el nuevo menú al volver a ingresar.`,'#166534');
  try{ closeModal(); }catch(e){}
  usrRefrescar();
}
function sgeAvisoRolesHTML(){
  if(!currentUser || currentUser.rol!=='admin') return '';
  const lista=sgeCuentasConRolDistinto(); if(!lista.length) return '';
  return `<div style="background:#fff7ed;border:1px solid #fdba74;border-radius:12px;padding:14px 16px;margin-bottom:16px">
    <div style="font-weight:800;color:#9a3412;margin-bottom:6px">⚠️ Cuentas cuyo rol no coincide con el cargo designado</div>
    <div style="font-size:12.5px;color:#7c2d12;margin-bottom:8px">El menú de cada persona depende del rol de su cuenta. Si el cargo cambió, actualizá el rol.</div>
    ${lista.map(({u,rol})=>{ const inst=INSTITUCIONES.find(i=>i.id===u.institucionId);
      return `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 0;border-top:1px solid #fed7aa">
        <div style="font-size:13px"><strong>${u.nombre}</strong> (${u.usuario}) · ${inst?inst.nombre:'—'}<br>
        <span style="color:#9a3412">Rol actual: ${ROL_LABEL[u.rol]||u.rol} · Según su designación: <strong>${ROL_LABEL[rol]||rol}</strong></span></div>
        <button class="btn btn-sm btn-warning" onclick="sgeAplicarRolPorCargo(${u.id},'${rol}')">Cambiar a ${ROL_LABEL[rol]||rol}</button></div>`; }).join('')}
  </div>`;
}
// Después de aprobar una designación directiva, ofrece actualizar el rol de la cuenta.
function sgeOfrecerRolTrasDesignacion(d){
  if(!sgeRolDeCargo(d.cargo)) return;
  const u=USUARIOS.find(x=>x.docenteId===d.docenteId && x.institucionId===currentInstitucionId);
  if(!u) return;
  const rol=sgeRolSugerido(u);
  if(!rol || rol===u.rol) return;
  if(currentUser.rol!=='admin'){
    showToast(`ℹ️ ${u.nombre} quedó designado/a ${d.cargo}, pero su cuenta tiene rol ${ROL_LABEL[u.rol]||u.rol}. Pedile al administrador que actualice el rol (Usuarios).`,'#a16207');
    return;
  }
  setTimeout(()=>showModal('Actualizar rol de la cuenta',`<p style="font-size:14px;line-height:1.6"><strong>${u.nombre}</strong> quedó designado/a <strong>${d.cargo}</strong>, pero su cuenta (<code>${u.usuario}</code>) tiene rol <strong>${ROL_LABEL[u.rol]||u.rol}</strong>, así que no ve las opciones de ese cargo.</p>
    <p style="font-size:13px;color:#64748b">Con el rol ${ROL_LABEL[rol]||rol} accede a la gestión completa de su institución (personal, alumnos y licencias).</p>
    <div class="form-actions"><button class="btn btn-ghost" onclick="closeModal()">Ahora no</button>
    <button class="btn btn-primary" onclick="sgeAplicarRolPorCargo(${u.id},'${rol}')">Cambiar a ${ROL_LABEL[rol]||rol}</button></div>`),400);
}

function usrEsDir(){ return !!currentUser && currentUser.rol==='director'; }
function usrEnAlcance(u){
  if(!u) return false;
  if(!usrEsDir()) return true;
  return false;   // el director no gestiona usuarios
  if(u.rol==='admin'||u.rol==='institucion') return false;
  const i=currentUser.institucionId;
  return u.institucionId===i || u.creadoEnInst===i || (Array.isArray(u.instituciones)&&u.instituciones.some(x=>x.institucionId===i));
}
function usrRefrescar(){ if(usrEsDir()) renderDirector('usuarios'); else renderAdmin('usuarios'); }
function renderUsuarios(filtro='todos'){
  const todos = USUARIOS.filter(usrEnAlcance);
  const data  = filtro==='activos'   ? todos.filter(u=>u.estado!=='inactivo')
              : filtro==='inactivos' ? todos.filter(u=>u.estado==='inactivo')
              : todos;

  const activos   = todos.filter(u=>u.estado!=='inactivo').length;
  const inactivos = todos.filter(u=>u.estado==='inactivo').length;

  const tabs = ['todos','activos','inactivos'];
  const tabLabels = {todos:'Todos',activos:'Activos',inactivos:'Inactivos'};
  const tabsHTML  = tabs.map(t=>`<button class="tab-btn${filtro===t?' active':''}" onclick="renderUsuariosFiltro('${t}')">${tabLabels[t]}</button>`).join('');

  const cols = [
    {key:'avatar',  label:'', render: r=>`
      <div style="width:34px;height:34px;border-radius:8px;background:${ROL_COLOR[r.rol]||'#475569'};display:flex;align-items:center;justify-content:center;color:#fff;font-size:14px;font-weight:800">
        ${r.nombre[0]}
      </div>`},
    {key:'usuario', label:'Usuario', render: r=>`
      <div>
        <div style="font-weight:700;color:#334155;font-size:13px">${r.usuario}</div>
        <div style="font-size:11px;color:#94a3b8;margin-top:1px">${r.nombre}</div>
      </div>`},
    {key:'rol',    label:'Rol', render: r=>`
      <span style="background:${ROL_COLOR[r.rol]||'#475569'}22;color:${ROL_COLOR[r.rol]||'#475569'};border:1px solid ${ROL_COLOR[r.rol]||'#475569'}44;padding:3px 10px;border-radius:12px;font-size:12px;font-weight:700">
        ${ROL_LABEL[r.rol]||r.rol}
      </span>`},
    {key:'institucion', label:'Institución', render: r=>{
      if(r.rol==='admin') return '<span style="font-size:12px;color:#94a3b8">— (global)</span>';
      const inst = r.institucionId ? INSTITUCIONES.find(i=>i.id===r.institucionId) : null;
      return inst
        ? `<span style="font-size:12px;color:#334155">🏫 ${inst.nombre}</span>`
        : `<span class="badge badge-yellow" title="Se vincula automáticamente al asignarle un docente/alumno/preceptor/hijo, o al entrar a una institución para crearlo">⚠️ Sin institución</span>`;
    }},
    {key:'vinculo', label:'Vinculado a', render: r=>{
      if(r.rol==='docente'){
        const d=DB.docentes.find(x=>x.id===r.docenteId);
        return d?`<span style="font-size:12px;color:#1a5c3a">👩‍🏫 ${d.apellido}, ${d.nombres}</span>`:'<span style="color:#ef4444;font-size:11px">⚠️ Sin vincular</span>';
      }
      if(r.rol==='alumno'){
        const a=DB.alumnos.find(x=>x.id===r.alumnoId);
        return a?`<span style="font-size:12px;color:#3a1a5c">🎓 ${a.nombre}</span>`:'<span style="color:#ef4444;font-size:11px">⚠️ Sin vincular</span>';
      }
      if(r.rol==='preceptor'){
        const p=DB.preceptores.find(x=>x.id===r.preceptorId);
        return p?`<span style="font-size:12px;color:#0f766e">🗂️ ${p.nombre}</span>`:'<span style="color:#ef4444;font-size:11px">⚠️ Sin vincular</span>';
      }
      if(r.rol==='padre'){
        const hijos=(r.hijoIds||[]).map(id=>DB.alumnos.find(a=>a.id===id)?.nombre).filter(Boolean);
        return hijos.length?`<span style="font-size:12px;color:#5c3a1a">👨‍👩‍👧 ${hijos.join(', ')}</span>`:'<span style="color:#ef4444;font-size:11px">⚠️ Sin hijos vinculados</span>';
      }
      if((r.rol==='secretario'||r.rol==='director')&&r.docenteId){
        const d=DB.docentes.find(x=>x.id===r.docenteId);
        return d?`<span style="font-size:12px;color:#6d28d9">👩‍🏫 ${d.apellido}, ${d.nombres} <span style="color:#94a3b8">(cargo: ${r.turnoCargo||'—'})</span></span>`:'<span style="color:#ef4444;font-size:11px">⚠️ Docente no encontrado</span>';
      }
      return '<span style="font-size:12px;color:#64748b">—</span>';
    }},
    {key:'clave',  label:'Contraseña', render: r=>`
      <span style="font-family:monospace;font-size:12px;color:#94a3b8;letter-spacing:2px">••••••••</span>`},
    {key:'estado', label:'Estado', render: r=>r.estado==='inactivo'
      ?'<span class="badge badge-red">Inactivo</span>'
      :'<span class="badge badge-green">Activo</span>'},
    {key:'acc',    label:'Acciones', render: r=>`
      <div style="display:flex;gap:5px;flex-wrap:wrap">
        <button class="btn btn-ghost btn-sm" onclick="openEditUsuario(${r.id})">✏️ Editar</button>
        <button class="btn btn-ghost btn-sm" onclick="openResetPass(${r.id})" style="border-color:#854d0e;color:#854d0e">🔑 Clave</button>
        ${r.id===currentUser.id?'':`<button class="btn btn-ghost btn-sm" onclick="usrConfirmarEliminar(${r.id})" style="border-color:#fca5a5;color:#991b1b">🗑️ Eliminar</button><button class="btn btn-sm" onclick="toggleEstadoUser(${r.id})"
          style="${r.estado==='inactivo'?'background:#f0fdf4;border:1px solid #86efac;color:#166534':'background:#fff7ed;border:1px solid #fca5a5;color:#991b1b'}">
          ${r.estado==='inactivo'?'✓ Activar':'⊘ Desactivar'}
        </button>`}
      </div>`},
  ];

  return `${sectionHeader(usrEsDir()?'Usuarios de mi institución':'Gestión de Usuarios', `<button class="btn btn-success" onclick="openNuevoUsuario()">+ Nuevo Usuario</button>`)}
    ${sgeAvisoRolesHTML()}
    <div class="cards-grid" style="margin-bottom:16px">
      ${cardHTML('Total',todos.length,'👥','#1a3a5c')}
      ${cardHTML('Activos',activos,'✅','#166534')}
      ${cardHTML('Inactivos',inactivos,'⊘','#991b1b')}
      ${cardHTML('Roles',ROLES_DISPONIBLES.length,'🏷️','#6d28d9')}
    </div>
    ${usrEsDir()?'':usrPanelLimpieza()}
    ${(()=>{ const f=agentesSinUsuario(); if(!f.length) return '';
      return `<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:12px 16px;margin-bottom:16px">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px"><strong style="color:#92400e;flex:1">⚠️ Agentes de la institución sin usuario (${f.length})</strong>
          <button class="btn btn-success btn-sm" onclick="crearUsuariosFaltantes()">➕ Crear usuarios para todos</button></div>
        <div style="font-size:12px;color:#78350f;margin-bottom:8px">Figuran en el sistema como docentes/preceptores pero no pueden ingresar. Al crearles el usuario, la clave inicial es su DNI (sin puntos).</div>
        ${f.map(a=>`<div style="display:flex;align-items:center;gap:10px;padding:6px 0;border-top:1px solid #fef3c7;flex-wrap:wrap"><div style="flex:1"><strong>${a.nombre}</strong> <span style="font-size:11.5px;color:#92400e">· ${a.detalle} · DNI ${a.dni||'—'}</span></div><button class="btn btn-ghost btn-sm" onclick="crearUsuarioAgente('${a.tipo}',${a.id})">Crear usuario</button></div>`).join('')}
      </div>`; })()}
    <div class="tabs" style="margin-bottom:16px">${tabsHTML}</div>
    <div class="table-wrap">${tableHTML(cols, data, 'Sin usuarios registrados')}</div>`;
}

// ── GESTIÓN DE USUARIOS: limpieza de duplicados / sin institución ───
function usrSinInstitucion(){
  return USUARIOS.filter(u=>u.rol!=='admin'&&!u.institucionId&&!(Array.isArray(u.instituciones)&&u.instituciones.length)&&u.id!==currentUser.id);
}
function usrDuplicados(){
  const norm=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\s+/g,' ').trim();
  const grupos={};
  USUARIOS.forEach(u=>{
    if(u.rol==='admin') return;
    const vin=u.docenteId?'doc'+u.docenteId:u.alumnoId?'al'+u.alumnoId:u.preceptorId?'pre'+u.preceptorId:'';
    const k1='user|'+norm(u.usuario);
    const k2=vin?('vin|'+u.rol+'|'+vin+'|'+(u.institucionId||'')):('nom|'+u.rol+'|'+norm(u.nombre)+'|'+(u.institucionId||''));
    [[k1,'mismo nombre de usuario'],[k2,vin?'misma persona vinculada':'mismo nombre y rol']].forEach(([k,m])=>{ (grupos[k]=grupos[k]||{motivo:m,lista:[]}).lista.push(u); });
  });
  const vistos=new Set(), out=[];
  Object.values(grupos).filter(g=>g.lista.length>1).forEach(g=>{
    const ids=g.lista.map(u=>u.id).sort().join(',');
    if(vistos.has(ids)) return; vistos.add(ids);
    const ord=[...g.lista].sort((a,b)=>((b.institucionId?1:0)-(a.institucionId?1:0))||((a.estado==='activo'?0:1)-(b.estado==='activo'?0:1))||(a.id-b.id));
    let keep=ord[0]; const cu=g.lista.find(u=>u.id===currentUser.id); if(cu) keep=cu;
    out.push({motivo:g.motivo,keep,remove:g.lista.filter(u=>u!==keep)});
  });
  const keepers=new Set(out.map(g=>g.keep.id)), ya=new Set();
  out.forEach(g=>{ g.remove=g.remove.filter(u=>{ if(keepers.has(u.id)||ya.has(u.id)) return false; ya.add(u.id); return true; }); });
  return out.filter(g=>g.remove.length);
}
function usrPanelLimpieza(){
  const sin=usrSinInstitucion(), dup=usrDuplicados(); if(!sin.length&&!dup.length) return '';
  const fila=(u,tag)=>`<div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-top:1px solid #fde68a;flex-wrap:wrap"><div style="flex:1;min-width:200px"><strong>${luaEsc(u.usuario)}</strong> <span style="font-size:11.5px;color:#92400e">· ${luaEsc(u.nombre)} · ${ROL_LABEL[u.rol]||u.rol}${u.institucionId?'':' · sin institución'}</span></div>${tag}</div>`;
  const nDup=dup.reduce((s,g)=>s+g.remove.length,0);
  return `<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:12px 16px;margin-bottom:16px">
    <div style="font-weight:800;color:#92400e;margin-bottom:6px">🧹 Limpieza de usuarios</div>
    <div style="font-size:12px;color:#78350f;margin-bottom:8px">Los usuarios duplicados o sin institución pueden causar errores de acceso. Al eliminar un usuario <strong>no se borra</strong> el docente, alumno o preceptor vinculado: sólo su cuenta de ingreso.</div>
    ${nDup?`<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:6px 0"><strong style="flex:1">Duplicados (${nDup} a eliminar)</strong><button class="btn btn-danger btn-sm" onclick="usrConfirmarLote('dup')">🗑️ Eliminar duplicados</button></div>
      ${dup.map(g=>`<div style="font-size:11.5px;color:#92400e;margin-top:6px">${g.motivo}</div>${fila(g.keep,'<span class="badge badge-green">Se conserva</span>')}${g.remove.map(u=>fila(u,`<button class="btn btn-danger btn-sm" onclick="usrConfirmarEliminar(${u.id})">Eliminar</button>`)).join('')}`).join('')}`:''}
    ${sin.length?`<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:12px 0 4px"><strong style="flex:1">Sin institución (${sin.length})</strong><button class="btn btn-danger btn-sm" onclick="usrConfirmarLote('sin')">🗑️ Eliminar todos</button></div>
      ${sin.map(u=>fila(u,`<button class="btn btn-danger btn-sm" onclick="usrConfirmarEliminar(${u.id})">Eliminar</button>`)).join('')}`:''}
  </div>`;
}
function usrPuedeEliminar(u){
  if(!u) return 'Usuario inexistente.';
  if(u.id===currentUser.id) return 'No podés eliminar tu propio usuario.';
  if(u.rol==='admin'&&USUARIOS.filter(x=>x.rol==='admin').length<=1) return 'No se puede eliminar el único administrador.';
  return '';
}
function usrConfirmarEliminar(id){
  const u=USUARIOS.find(x=>x.id===id); if(!usrEnAlcance(u)) return; const err=usrPuedeEliminar(u); if(err){ showToast(err,'#991b1b'); return; }
  showModal('Eliminar usuario',`<p style="font-size:14px;line-height:1.6">¿Eliminar el usuario <strong>${luaEsc(u.usuario)}</strong> (${luaEsc(u.nombre)}, ${ROL_LABEL[u.rol]||u.rol})? No podrá volver a ingresar. Su ficha de docente/alumno/preceptor, si la tiene, <strong>no se borra</strong>.</p>
    <div style="display:flex;gap:8px;margin-top:14px"><button class="btn btn-danger" onclick="usrEliminar([${u.id}])">Sí, eliminar</button><button class="btn btn-ghost" onclick="closeModal()">Cancelar</button></div>`);
}
function usrConfirmarLote(tipo){
  const l=tipo==='dup'?usrDuplicados().flatMap(g=>g.remove):usrSinInstitucion(); const ok=l.filter(u=>!usrPuedeEliminar(u)); if(!ok.length){ showToast('No hay usuarios para eliminar.','#a16207'); return; }
  showModal(tipo==='dup'?'Eliminar usuarios duplicados':'Eliminar usuarios sin institución',`<p style="font-size:14px;line-height:1.6">Se van a eliminar <strong>${ok.length}</strong> usuario${ok.length>1?'s':''}:</p>
    <ul style="font-size:13px;line-height:1.7;margin:8px 0 8px 18px">${ok.map(u=>`<li><strong>${luaEsc(u.usuario)}</strong> — ${luaEsc(u.nombre)} (${ROL_LABEL[u.rol]||u.rol})</li>`).join('')}</ul>
    <p style="font-size:12.5px;color:#64748b">Las fichas de docentes, alumnos y preceptores no se borran.</p>
    <div style="display:flex;gap:8px;margin-top:14px"><button class="btn btn-danger" onclick="usrEliminar([${ok.map(u=>u.id).join(',')}])">Sí, eliminar ${ok.length}</button><button class="btn btn-ghost" onclick="closeModal()">Cancelar</button></div>`);
}
function usrEliminar(ids){
  let n=0; ids.forEach(id=>{ const u=USUARIOS.find(x=>x.id===id); if(u&&usrEnAlcance(u)&&!usrPuedeEliminar(u)){ USUARIOS.splice(USUARIOS.indexOf(u),1); n++; } });
  guardarEstado(); showToast('🗑️ '+n+' usuario'+(n===1?'':'s')+' eliminado'+(n===1?'':'s')+'.'); closeModal(); usrRefrescar();
}

function renderUsuariosFiltro(f){
  document.querySelector('.main-content').innerHTML = renderUsuarios(f);
}

function toggleEstadoUser(id){
  const u = USUARIOS.find(x=>x.id===id);
  if(!u||!usrEnAlcance(u)) return;
  u.estado = u.estado==='inactivo' ? 'activo' : 'inactivo';
  usrRefrescar();
}

function openNuevoUsuario(){
  showModal('Nuevo Usuario', buildFormUsuario(null));
}

function openEditUsuario(id){
  const u = USUARIOS.find(x=>x.id===id);
  if(!u||!usrEnAlcance(u)) return;
  showModal(`Editar Usuario — ${u.usuario}`, buildFormUsuario(u));
}

function buildFormUsuario(u){
  const esNuevo = !u;
  const rolOpts = (esNuevo?`<option value="" selected disabled>— Seleccioná un rol —</option>`:'')
    + ROLES_DISPONIBLES.filter(r=>!(usrEsDir()&&r.value==='admin')).map(r=>`<option value="${r.value}"${u&&u.rol===r.value?' selected':''}>${r.label}</option>`).join('');

  // Opciones de vinculación (se muestran/ocultan con JS según rol)
  const instSel0 = usrEsDir() ? currentUser.institucionId : u&&u.institucionId ? u.institucionId : (currentInstitucionId||(INSTITUCIONES.length===1?INSTITUCIONES[0].id:null));
  const DBu = (instSel0&&INST_DATA[instSel0])||DB;
  const instOpts = `<option value="">— Seleccioná la institución —</option>`+INSTITUCIONES.filter(i=>!usrEsDir()||i.id===currentUser.institucionId).map(i=>`<option value="${i.id}"${i.id===instSel0?' selected':''}>${i.nombre}</option>`).join('');
  const docenteOpts  = DBu.docentes.map(d=>`<option value="${d.id}"${u&&u.docenteId===d.id?' selected':''}>${d.apellido}, ${d.nombres} (DNI ${d.dni})</option>`).join('');
  const alumnoOpts   = DBu.alumnos.map(a=>`<option value="${a.id}"${u&&u.alumnoId===a.id?' selected':''}>${a.nombre} — ${a.curso}</option>`).join('');
  const preceptOpts  = DBu.preceptores.map(p=>`<option value="${p.id}"${u&&u.preceptorId===p.id?' selected':''}>${p.nombre}</option>`).join('');
  const alumnosMulti = DBu.alumnos.map(a=>`<option value="${a.id}"${u&&(u.hijoIds||[]).includes(a.id)?' selected':''}>${a.nombre} — ${a.curso}</option>`).join('');
  const docenteCargoOpts = docenteOptsParaCargo(u?.docenteId||null);
  const rolEsAdmin = u&&u.rol==='admin';
  const turnoCargoOpts = ['Mañana','Tarde','Noche'].map(t=>`<option value="${t}"${u&&u.turnoCargo===t?' selected':''}>${t}</option>`).join('');

  return `
    <div class="form-grid-2">
      ${formGroup('Nombre completo <span style="color:#ef4444">*</span>', inputH('fu-nombre','text',u?.nombre||''))}
      ${formGroup('Nombre de usuario <span style="color:#ef4444">*</span>', inputH('fu-usuario','text',u?.usuario||''))}
    </div>
    <div class="form-grid-2">
      ${formGroup(esNuevo?'Contraseña <span style="color:#ef4444">*</span>':'Nueva contraseña (dejar vacío = sin cambio)',
        `<div style="position:relative">
          <input id="fu-clave" type="password" class="form-input" value="${esNuevo?'':''}">
          <button type="button" onclick="const i=document.getElementById('fu-clave');i.type=i.type==='password'?'text':'password'"
            style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;font-size:14px;color:#94a3b8">👁</button>
        </div>`)}
      ${formGroup('Rol <span style="color:#ef4444">*</span>', `<select id="fu-rol" class="form-input" onchange="actualizarVinculacion()">${rolOpts}</select>`)}
    </div>

    <div id="fu-inst-wrap" style="display:${rolEsAdmin?'none':'block'}">
      ${formGroup('Institución', `<select id="fu-inst" class="form-input" onchange="usrCambiarInst()">${instOpts}</select>`)}
      <div style="font-size:11px;color:#94a3b8;margin:-6px 0 10px">Los datos para vincular (docentes, alumnos, preceptores) se toman de esta institución. <strong>Docentes y preceptores</strong> quedan sin institución hasta que sean designados; entonces se les asigna automáticamente.</div>
    </div>
    <!-- VINCULACIÓN DINÁMICA -->
    <div id="fu-vinc-wrap">
      <div id="fu-vinc-docente" style="display:${!u||u.rol==='docente'?'block':'none'}">
        ${formGroup('Vincular a docente',`<select id="fu-docente" class="form-input" onchange="toggleDatosPersonalesNuevoUsuario('docente')"><option value="">— Sin vincular —</option>${docenteOpts}</select>`)}
        <div id="fu-datos-doc-nuevo" style="${u&&u.docenteId?'display:none':''}">
          <div style="font-size:11px;color:#94a3b8;margin:-6px 0 10px">Si todavía no tiene legajo docente en ninguna institución, completá estos datos: así se lo va a poder encontrar por DNI al designarlo/a en cualquier escuela.</div>
          <div class="form-grid-2">
            ${formGroup('Apellido',inputH('fu-doc-apellido','text',u?.datosPersonales?.apellido||''))}
            ${formGroup('Nombres',inputH('fu-doc-nombres','text',u?.datosPersonales?.nombres||''))}
          </div>
          ${formGroup('DNI',inputH('fu-doc-dni','text',u?.datosPersonales?.dni||'','ej: 30.123.456'))}
        </div>
      </div>
      <div id="fu-vinc-alumno" style="display:${u&&u.rol==='alumno'?'block':'none'}">
        ${formGroup('Vincular a alumno',`<select id="fu-alumno" class="form-input"><option value="">— Sin vincular —</option>${alumnoOpts}</select>`)}
      </div>
      <div id="fu-vinc-preceptor" style="display:${u&&u.rol==='preceptor'?'block':'none'}">
        ${formGroup('Vincular a preceptor/a',`<select id="fu-preceptor" class="form-input" onchange="toggleDatosPersonalesNuevoUsuario('preceptor')"><option value="">— Sin vincular —</option>${preceptOpts}</select>`)}
        <div id="fu-datos-prec-nuevo" style="${u&&u.preceptorId?'display:none':''}">
          <div style="font-size:11px;color:#94a3b8;margin:-6px 0 10px">Si todavía no tiene legajo de preceptor/a en ninguna institución, completá estos datos para poder encontrarlo/a por DNI.</div>
          <div class="form-grid-2">
            ${formGroup('Apellido',inputH('fu-prec-apellido','text',u?.datosPersonales?.apellido||''))}
            ${formGroup('Nombres',inputH('fu-prec-nombres','text',u?.datosPersonales?.nombres||''))}
          </div>
          ${formGroup('DNI',inputH('fu-prec-dni','text',u?.datosPersonales?.dni||'','ej: 30.123.456'))}
        </div>
      </div>
      <div id="fu-vinc-padre" style="display:${u&&u.rol==='padre'?'block':'none'}">
        ${formGroup('Hijos/as vinculados (Ctrl+clic para varios)',`<select id="fu-hijos" class="form-input" multiple size="4">${alumnosMulti}</select>`)}
      </div>
      <div id="fu-vinc-cargo" style="display:${u&&(u.rol==='secretario'||u.rol==='director')?'block':'none'}">
        <div style="background:#faf5ff;border-radius:8px;padding:14px;margin-bottom:4px">
          <div style="font-size:12px;font-weight:700;color:#6d28d9;margin-bottom:8px">👩‍🏫 ¿Es también Docente?</div>
          ${formGroup('Docente vinculado/a (opcional)',`<select id="fu-docente-cargo" class="form-input">${docenteCargoOpts}</select>`)}
          ${formGroup('Turno del cargo administrativo',`<select id="fu-turno-cargo" class="form-input">${turnoCargoOpts}</select>`)}
          <div style="font-size:11px;color:#94a3b8">Puede coincidir con el turno de otros cargos que ya tenga.</div>
        </div>
      </div>
    </div>

    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-success" onclick="${esNuevo?'saveNuevoUsuario()':'saveEditUsuario('+u.id+')'}">${esNuevo?'Crear Usuario':'Guardar Cambios'}</button>
    </div>`;
}

function toggleDatosPersonalesNuevoUsuario(tipo){
  const sel = document.getElementById(tipo==='docente'?'fu-docente':'fu-preceptor');
  const wrap = document.getElementById(tipo==='docente'?'fu-datos-doc-nuevo':'fu-datos-prec-nuevo');
  if(wrap) wrap.style.display = (sel&&sel.value) ? 'none' : 'block';
}
function actualizarVinculacion(){
  const rol = document.getElementById('fu-rol')?.value;
  ['docente','alumno','preceptor','padre'].forEach(r=>{
    const el = document.getElementById('fu-vinc-'+r);
    if(el) el.style.display = rol===r?'block':'none';
  });
  const cargoEl = document.getElementById('fu-vinc-cargo');
  if(cargoEl) cargoEl.style.display = (rol==='secretario'||rol==='director')?'block':'none';
  const iw = document.getElementById('fu-inst-wrap'); if(iw) iw.style.display = rol==='admin'?'none':'block';
}
// Al cambiar la institución se recargan las listas para vincular con los datos de esa institución
function usrCambiarInst(){
  const id=parseInt(v('fu-inst')); const D=(id&&INST_DATA[id])||DB;
  const fill=(sel,html)=>{ const e=document.getElementById(sel); if(e){ const keepFirst=e.multiple?'':'<option value="">— Sin vincular —</option>'; e.innerHTML=keepFirst+html; } };
  fill('fu-docente',D.docentes.map(d=>`<option value="${d.id}">${d.apellido}, ${d.nombres} (DNI ${d.dni})</option>`).join(''));
  fill('fu-alumno',D.alumnos.map(a=>`<option value="${a.id}">${a.nombre} — ${a.curso}</option>`).join(''));
  fill('fu-preceptor',D.preceptores.map(pr=>`<option value="${pr.id}">${pr.nombre}</option>`).join(''));
  fill('fu-hijos',D.alumnos.map(a=>`<option value="${a.id}">${a.nombre} — ${a.curso}</option>`).join(''));
  toggleDatosPersonalesNuevoUsuario('docente'); toggleDatosPersonalesNuevoUsuario('preceptor');
}
// Institución elegida en el formulario (admin = ninguna)
function usrInstElegida(rol){
  if(usrEsDir()) return rol==='admin'?null:currentUser.institucionId;
  if(rol==='admin') return null;
  const id=parseInt(v('fu-inst')); return id||null;
}
// Institución que realmente se le asigna al usuario:
// · docente / preceptor: sólo si ya fue designado (designación activa / plaza). Hasta entonces queda
//   sin institución y se le asigna sola cuando lo designan (al iniciar sesión o con "reintentar").
// · resto de los roles: la elegida en el formulario.
function usrInstFinal(rol,u){
  const id=usrInstElegida(rol); if(!id) return null;
  const D=INST_DATA[id]; if(!D) return null;
  if(rol==='docente') return (u.docenteId&&D.designaciones.some(d=>d.docenteId===u.docenteId&&d.estado==='activa'))?id:null;
  if(rol==='preceptor'){ const pr=D.preceptores.find(x=>x.id===u.preceptorId); return (pr&&pr.nroPlaza)?id:null; }
  return id;
}

async function saveNuevoUsuario(){
  const nombre  = v('fu-nombre').trim();
  const usuario = v('fu-usuario').trim().toLowerCase();
  const clave   = v('fu-clave').trim();
  const rol     = v('fu-rol');

  if(!nombre||!usuario||!clave||!rol){ showToast('Completá todos los campos obligatorios','#991b1b'); return; }
  if(rol!=='admin'&&rol!=='docente'&&rol!=='preceptor'&&!usrInstElegida(rol)){ showToast('Elegí la institución del usuario.','#991b1b'); return; }
  if(clave.length < 4){ alert('La contraseña debe tener al menos 4 caracteres'); return; }
  if(USUARIOS.find(u=>u.usuario===usuario)){ alert('Ese nombre de usuario ya existe. Elegí otro.'); return; }
  if(!/^[a-z0-9_.\-]+$/.test(usuario)){ alert('El usuario solo puede tener letras minúsculas, números, puntos y guiones bajos'); return; }
  const chkCargo = validarCargoDocenteCompatibleUsuario(rol);
  if(!chkCargo.ok){ alert(chkCargo.msg); return; }

  if(usrEsDir()&&rol==='admin'){ showToast('No podés crear administradores.','#991b1b'); return; }
  const nuevo = { id: uid(), usuario, rol, nombre, estado:'activo', institucionId: null };
  if(usrEsDir()) nuevo.creadoEnInst = currentUser.institucionId;
  await establecerClave(nuevo, clave);
  asignarVinculacion(nuevo, rol);
  nuevo.institucionId = usrInstFinal(rol, nuevo);
  USUARIOS.push(nuevo);
  guardarEstado();

  closeModal();
  showToast(`✅ Usuario <strong>${usuario}</strong> creado correctamente${nuevo.institucionId?'':' — sin institución vinculada aún'}`,'#166534');
  usrRefrescar();
}

async function saveEditUsuario(id){
  const u       = USUARIOS.find(x=>x.id===id);
  if(!u||!usrEnAlcance(u)) return;
  const nombre  = v('fu-nombre').trim();
  const usuario = v('fu-usuario').trim().toLowerCase();
  const clave   = v('fu-clave').trim();
  const rol     = v('fu-rol');

  if(!nombre||!usuario||!rol){ showToast('Completá todos los campos obligatorios','#991b1b'); return; }
  if(rol!=='admin'&&rol!=='docente'&&rol!=='preceptor'&&!usrInstElegida(rol)){ showToast('Elegí la institución del usuario.','#991b1b'); return; }
  if(usuario!==u.usuario && USUARIOS.find(x=>x.usuario===usuario)){ alert('Ese nombre de usuario ya existe'); return; }
  if(clave && clave.length<4){ alert('La contraseña debe tener al menos 4 caracteres'); return; }
  const chkCargo = validarCargoDocenteCompatibleUsuario(rol,{excludeUserId:id});
  if(!chkCargo.ok){ alert(chkCargo.msg); return; }

  if(usrEsDir()&&rol==='admin'){ showToast('No podés asignar el rol Administrador.','#991b1b'); return; }
  u.nombre  = nombre;
  u.usuario = usuario;
  u.rol     = rol;
  if(clave) await establecerClave(u, clave);

  // Limpiar vinculaciones previas y reasignar
  delete u.docenteId; delete u.alumnoId; delete u.preceptorId; delete u.hijoIds; delete u.turnoCargo;
  asignarVinculacion(u, rol);
  u.institucionId = usrInstFinal(rol, u);
  guardarEstado();

  closeModal();
  showToast(`✅ Usuario <strong>${usuario}</strong> actualizado`+(u.institucionId?'':' — todavía sin institución vinculada'),'#1a3a5c');
  usrRefrescar();
}

// Valida que el cargo administrativo (Secretario/a o Director/a) vinculado a un/a docente
// sea a contraturno respecto de sus otros cargos activos (docencia, preceptoría, etc.)
function validarCargoDocenteCompatibleUsuario(rol, opts={}){
  if(rol!=='secretario'&&rol!=='director') return {ok:true};
  const docenteId = parseInt(v('fu-docente-cargo'))||null;
  if(!docenteId) return {ok:true};
  const turnoCargo = v('fu-turno-cargo');
  const chk = chequearCompatibilidadTurno(docenteId, turnoCargo, opts);
  if(!chk.ok){
    return {ok:false, msg:`No se puede asignar: el/la docente ya tiene un cargo en turno "${chk.conflictos[0]}", que se superpone con el turno del cargo de ${ROL_LABEL[rol]} (${turnoCargo}). Los cargos deben ser a contraturno.\n\nCargos actuales: ${resumenCargosDocente(docenteId,opts).join(' · ')}`};
  }
  return {ok:true};
}

// Determina la institución que corresponde a un usuario recién creado/editado:
// - admin: nunca tiene institución (rol global).
// - secretario/director: son roles inherentemente institucionales → la del contexto actual.
// - docente: sólo tiene institución si está vinculado a un registro docente Y ese
//   docente tiene al menos una designación activa (una plaza real asignada).
// - preceptor: sólo tiene institución si está vinculado a un registro Y ese registro
//   tiene una plaza (nroPlaza) asignada.
// - alumno/padre: sólo requieren su vínculo (no aplica el concepto de "plaza").
// Sin institución todavía, el usuario puede loguearse y completar su legajo
// (ver usuarioSinInstitucion / renderSinInstitucion), pero no accede al resto del sistema.
function institucionParaRol(rol, u){
  if(rol==='admin') return null;
  if(rol==='secretario'||rol==='director') return currentInstitucionId||null;
  if(rol==='docente'){
    if(!u.docenteId) return null;
    const tienePlaza = DB.designaciones.some(d=>d.docenteId===u.docenteId&&d.estado==='activa');
    return tienePlaza ? (currentInstitucionId||null) : null;
  }
  if(rol==='preceptor'){
    if(!u.preceptorId) return null;
    const prec = DB.preceptores.find(p=>p.id===u.preceptorId);
    return (prec&&prec.nroPlaza) ? (currentInstitucionId||null) : null;
  }
  const tieneVinculo = !!(u.alumnoId||(u.hijoIds&&u.hijoIds.length));
  return tieneVinculo ? (currentInstitucionId||null) : null;
}
function asignarVinculacion(u, rol){
  if(rol==='docente'){
    const id=parseInt(v('fu-docente'));
    if(id) u.docenteId=id;
    else{
      const apellido=v('fu-doc-apellido').trim(), nombres=v('fu-doc-nombres').trim(), dni=v('fu-doc-dni').trim();
      if(apellido||nombres||dni) u.datosPersonales={apellido, nombres, dni};
    }
  } else if(rol==='alumno'){
    const id=parseInt(v('fu-alumno'));
    if(id) u.alumnoId=id;
  } else if(rol==='preceptor'){
    const id=parseInt(v('fu-preceptor'));
    if(id) u.preceptorId=id;
    else{
      const apellido=v('fu-prec-apellido').trim(), nombres=v('fu-prec-nombres').trim(), dni=v('fu-prec-dni').trim();
      if(apellido||nombres||dni) u.datosPersonales={apellido, nombres, dni};
    }
  } else if(rol==='padre'){
    const sel=document.getElementById('fu-hijos');
    if(sel) u.hijoIds=[...sel.selectedOptions].map(o=>parseInt(o.value)).filter(Boolean);
  } else if(rol==='secretario'||rol==='director'){
    const id=parseInt(v('fu-docente-cargo'));
    if(id){ u.docenteId=id; u.turnoCargo=v('fu-turno-cargo'); }
  }
}

function openResetPass(id){
  const u = USUARIOS.find(x=>x.id===id);
  if(!u||!usrEnAlcance(u)) return;
  showModal(`Cambiar contraseña — ${u.usuario}`, `
    <div class="alert-info" style="margin-bottom:14px;font-size:13px">
      Ingresá la nueva contraseña para <strong>${u.nombre}</strong> (<code>${u.usuario}</code>).
    </div>
    ${formGroup('Nueva contraseña <span style="color:#ef4444">*</span>',`
      <div style="position:relative">
        <input id="rp-clave" type="password" class="form-input" placeholder="Mínimo 4 caracteres">
        <button type="button" onclick="const i=document.getElementById('rp-clave');i.type=i.type==='password'?'text':'password'"
          style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;font-size:14px;color:#94a3b8">👁</button>
      </div>`)}
    ${formGroup('Confirmar contraseña',`<input id="rp-confirm" type="password" class="form-input" placeholder="Repetir contraseña">`)}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-warning" onclick="guardarResetPass(${id})">🔑 Actualizar contraseña</button>
    </div>`);
}

async function guardarResetPass(id){
  if(!usrEnAlcance(USUARIOS.find(x=>x.id===id))) return;
  const clave   = v('rp-clave').trim();
  const confirm = v('rp-confirm').trim();
  if(!clave){ alert('Ingresá la nueva contraseña'); return; }
  if(clave.length<4){ alert('La contraseña debe tener al menos 4 caracteres'); return; }
  if(clave!==confirm){ alert('Las contraseñas no coinciden'); return; }
  await establecerClave(USUARIOS.find(x=>x.id===id), clave);
  closeModal();
  showToast('🔑 Contraseña actualizada correctamente','#854d0e');
  usrRefrescar();
}

function showToast(msg, color='#166534'){
  const t=document.createElement('div');
  t.innerHTML=msg;
  t.style.cssText=`position:fixed;bottom:24px;right:24px;background:${color};color:#fff;padding:13px 20px;border-radius:10px;font-size:14px;font-weight:600;z-index:9999;box-shadow:0 4px 20px rgba(0,0,0,0.22);animation:fadeIn 0.2s;max-width:340px;line-height:1.4`;
  document.body.appendChild(t);
  setTimeout(()=>t.remove(), 3000);
}

