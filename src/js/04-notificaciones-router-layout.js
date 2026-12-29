// ══════════════════════════════════════════════════════════════
// SISTEMA DE NOTIFICACIONES
// ══════════════════════════════════════════════════════════════

const NOTIF_TIPOS={
  alta_desig:    {icono:'📌', color:'#1a5c3a', label:'Alta de designación'},
  mod_desig:     {icono:'✏️', color:'#1a3a5c', label:'Modificación de designación'},
  baja_horas:    {icono:'⏱️', color:'#991b1b', label:'Baja de horas cátedra'},
  alta_horas:    {icono:'⬆️', color:'#166534', label:'Aumento de horas cátedra'},
  inact_desig:   {icono:'🚫', color:'#991b1b', label:'Designación dada de baja'},
  lic_aprobada:  {icono:'✅', color:'#166534', label:'Licencia aprobada'},
  lic_rechazada: {icono:'❌', color:'#991b1b', label:'Licencia rechazada'},
  solic_licencia:{icono:'📋', color:'#854d0e', label:'Solicitud de licencia enviada'},
  reintegro:     {icono:'🔄', color:'#0f766e', label:'Reintegro notificado'},
  baja_docente:  {icono:'📭', color:'#991b1b', label:'Movimiento de personal'},
};
// A qué sección del portal docente lleva cada tipo de notificación al hacer clic
const NOTIF_DESTINO={
  alta_desig:'mis-desig', mod_desig:'mis-desig', baja_horas:'mis-desig', alta_horas:'mis-desig',
  inact_desig:'mis-desig', reintegro:'mis-desig', baja_docente:'mis-desig',
  lic_aprobada:'mis-licencias', lic_rechazada:'mis-licencias', solic_licencia:'mis-licencias',
};

function crearNotificacion(docenteId, tipo, titulo, mensaje){
  if(!docenteId) return;
  const t=NOTIF_TIPOS[tipo]||{icono:'📬',color:'#475569'};
  const ahora=new Date();
  const prioridades={
    alta_desig:'alta', inact_desig:'alta', lic_rechazada:'alta', baja_horas:'alta', baja_docente:'alta',
    lic_aprobada:'alta', mod_desig:'media', baja_horas:'media', alta_horas:'media',
    solic_licencia:'baja', reintegro:'alta',
  };
  DB.notificaciones.push({
    id:uid(), docenteId, tipo,
    icono:t.icono, prioridad: prioridades[tipo]||'media',
    titulo, mensaje,
    fecha:ahora.toISOString().split('T')[0],
    hora:ahora.toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'}),
    leida:false,
  });
  // Actualizar badge si es el usuario actual
  if(currentUser?.rol==='docente' && currentUser.docenteId===docenteId){
    actualizarBadgeNotif();
    mostrarToastNotif(t.icono, titulo, mensaje);
  }
}

function actualizarBadgeNotif(){
  if(!currentUser || currentUser.rol!=='docente') return;
  const sinLeer=DB.notificaciones.filter(n=>n.docenteId===currentUser.docenteId&&!n.leida).length;
  const badge=document.getElementById('notif-badge');
  if(badge){
    if(sinLeer>0){ badge.style.display='flex'; badge.textContent=sinLeer>9?'9+':sinLeer; }
    else { badge.style.display='none'; }
  }
}

function mostrarToastNotif(icono, titulo, mensaje){
  // Solo si el panel está cerrado
  if(document.getElementById('notif-panel').style.display!=='none') return;
  const t=document.createElement('div');
  t.style.cssText='position:fixed;bottom:24px;right:24px;background:#1a3a5c;color:#fff;padding:14px 18px;border-radius:12px;max-width:320px;z-index:9999;box-shadow:0 6px 24px rgba(0,0,0,0.25);cursor:pointer;border-left:4px solid #60a5fa';
  t.innerHTML=`<div style="font-size:13px;font-weight:700;margin-bottom:4px">${icono} ${titulo}</div><div style="font-size:12px;opacity:0.85;line-height:1.4">${mensaje.substring(0,100)}${mensaje.length>100?'...':''}</div>`;
  t.onclick=()=>{ t.remove(); abrirPanelNotif(); };
  document.body.appendChild(t);
  setTimeout(()=>t.remove&&t.remove(),6000);
}

function abrirPanelNotif(){
  const panel=document.getElementById('notif-panel');
  const lista=document.getElementById('notif-list');
  if(!currentUser||currentUser.rol!=='docente'||!panel||!lista) return;
  const notifs=DB.notificaciones
    .filter(n=>n.docenteId===currentUser.docenteId)
    .sort((a,b)=>b.fecha.localeCompare(a.fecha)||b.hora.localeCompare(a.hora));
  if(!notifs.length){
    lista.innerHTML='<div style="padding:32px 20px;text-align:center;color:#94a3b8;font-size:13px">Sin notificaciones</div>';
  } else {
    lista.innerHTML=notifs.map(n=>{
      const t=NOTIF_TIPOS[n.tipo]||{icono:'📬',color:'#475569'};
      return `<div onclick="irANotificacion(${n.id})"
        style="padding:14px 16px;border-bottom:1px solid #f1f5f9;cursor:pointer;background:${n.leida?'#fff':'#eff6ff'};transition:background 0.15s;display:flex;gap:12px;align-items:flex-start"
        onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='${n.leida?'#fff':'#eff6ff'}'">
        <div style="font-size:22px;line-height:1;margin-top:2px;flex-shrink:0">${n.icono||t.icono}</div>
        <div style="flex:1;min-width:0">
          <div style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap">
            <div style="font-size:13px;font-weight:${n.leida?'600':'800'};color:${n.leida?'#475569':'#1a3a5c'}">${n.titulo}</div>
            ${!n.leida?'<span style="width:8px;height:8px;background:#3b82f6;border-radius:50%;flex-shrink:0;margin-top:4px"></span>':''}
          </div>
          <div style="font-size:12px;color:#64748b;margin-top:3px;line-height:1.5">${n.mensaje}</div>
          <div style="font-size:11px;color:#94a3b8;margin-top:5px">${fmtDate(n.fecha)} · ${n.hora}</div>
        </div>
      </div>`;
    }).join('');
  }
  panel.style.display='flex';
  panel.style.flexDirection='column';
  // Cerrar con click fuera
  setTimeout(()=>document.addEventListener('click',cerrarPanelOutside,{once:true}),100);
}

function cerrarPanelOutside(e){
  const panel=document.getElementById('notif-panel');
  if(panel && !panel.contains(e.target) && !document.getElementById('topbar-bell')?.contains(e.target)){
    cerrarPanelNotif();
  } else if(panel && panel.style.display!=='none'){
    document.addEventListener('click',cerrarPanelOutside,{once:true});
  }
}

function cerrarPanelNotif(){
  const panel=document.getElementById('notif-panel');
  if(panel) panel.style.display='none';
}

function marcarLeida(id){
  const n=DB.notificaciones.find(x=>x.id===id);
  if(n){ n.leida=true; actualizarBadgeNotif(); }
}

// Marca como leída y navega a la sección correspondiente al tipo de notificación
// (ej: una notificación de licencia aprobada lleva a "Mis Licencias").
function irANotificacion(id){
  const n=DB.notificaciones.find(x=>x.id===id);
  if(!n) return;
  n.leida=true;
  actualizarBadgeNotif();
  cerrarPanelNotif();
  navigate(NOTIF_DESTINO[n.tipo] || 'notificaciones');
}

function marcarTodasLeidas(){
  if(!currentUser||currentUser.rol!=='docente') return;
  DB.notificaciones.filter(n=>n.docenteId===currentUser.docenteId).forEach(n=>n.leida=true);
  actualizarBadgeNotif();
}

// Sección Notificaciones en el portal docente
function renderNotificaciones(filtro='todas'){
  const todasNotifs=DB.notificaciones
    .filter(n=>n.docenteId===currentUser.docenteId)
    .sort((a,b)=>b.fecha.localeCompare(a.fecha)||b.hora.localeCompare(a.hora));
  const sinLeer=todasNotifs.filter(n=>!n.leida).length;
  const notifs=filtro==='no_leidas'?todasNotifs.filter(n=>!n.leida):
               filtro==='leidas'?todasNotifs.filter(n=>n.leida):
               todasNotifs;

  const filtros=['todas','no_leidas','leidas'];
  const filtroLabels={todas:'Todas',no_leidas:'Sin leer',leidas:'Leídas'};
  const tabsHTML=filtros.map(f=>`<button class="tab-btn${filtro===f?' active':''}" onclick="renderNotifFiltro('${f}')">${filtroLabels[f]}${f==='no_leidas'&&sinLeer?` (${sinLeer})`:''}</button>`).join('');

  const PRIORIDAD_BORDER={alta:'#dc2626',media:'#d97706',baja:'#94a3b8'};

  let html=notifs.map(n=>{
    const t=NOTIF_TIPOS[n.tipo]||{icono:'📬',color:'#475569',label:'Notificación'};
    const borderColor=n.leida?'#e2e8f0':(PRIORIDAD_BORDER[n.prioridad]||t.color);
    return `<div onclick="irANotificacion(${n.id})" title="Ver ${NOTIF_DESTINO[n.tipo]?'en '+(NOTIF_DESTINO[n.tipo]==='mis-desig'?'Mis Designaciones':'Mis Licencias'):'detalle'}"
      style="background:${n.leida?'#fff':'#f0f9ff'};border-radius:12px;padding:16px 18px;
      box-shadow:0 1px 4px rgba(0,0,0,0.06);margin-bottom:10px;cursor:pointer;
      display:flex;gap:14px;align-items:flex-start;
      border-left:4px solid ${borderColor};
      transition:background 0.15s">
      <div style="font-size:24px;line-height:1;margin-top:2px;flex-shrink:0">${n.icono||t.icono}</div>
      <div style="flex:1;min-width:0">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:6px;margin-bottom:4px">
          <div>
            <div style="font-size:14px;font-weight:${n.leida?'600':'800'};color:${n.leida?'#334155':'#1a3a5c'}">${n.titulo}</div>
            <div style="font-size:11px;color:${t.color};font-weight:700;text-transform:uppercase;letter-spacing:0.3px;margin-top:2px">${t.label}</div>
          </div>
          <div style="text-align:right;flex-shrink:0;display:flex;flex-direction:column;align-items:flex-end;gap:4px">
            <div style="font-size:11px;color:#94a3b8">${fmtDate(n.fecha)} · ${n.hora}</div>
            ${!n.leida
              ?`<span style="background:#ef4444;color:#fff;font-size:10px;font-weight:700;padding:1px 6px;border-radius:8px">No leída</span>`
              :'<span style="font-size:11px;color:#94a3b8">✓ Leída</span>'}
          </div>
        </div>
        <div style="font-size:13px;color:#475569;line-height:1.6;margin-top:4px">${n.mensaje}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
          ${!n.leida?`<button onclick="event.stopPropagation();marcarLeida(${n.id});renderNotifFiltro('${filtro}')"
            style="font-size:12px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;padding:4px 10px;cursor:pointer;color:#1e40af;font-family:inherit;font-weight:600">
            ✓ Marcar como leída
          </button>`:''}
          ${NOTIF_DESTINO[n.tipo]?`<button onclick="event.stopPropagation();irANotificacion(${n.id})"
            style="font-size:12px;background:#f0fdf4;border:1px solid #86efac;border-radius:6px;padding:4px 10px;cursor:pointer;color:#166534;font-family:inherit;font-weight:600">
            👁️ Ver detalle →
          </button>`:''}
        </div>
      </div>
    </div>`;
  }).join('');

  return `${sectionHeader('Mis Notificaciones', sinLeer?`<button class="btn btn-ghost" onclick="marcarTodasLeidas();renderNotifFiltro('todas')">✓ Marcar todas leídas</button>`:'')}
    <div class="cards-grid" style="margin-bottom:16px">
      ${cardHTML('Sin leer',sinLeer,'🔔',sinLeer?'#991b1b':'#166534',sinLeer?'pendientes':'al día')}
      ${cardHTML('Total',todasNotifs.length,'📬','#475569','historial')}
      ${cardHTML('Alta designación',todasNotifs.filter(n=>n.tipo==='alta_desig').length,'📌','#1a5c3a','')}
      ${cardHTML('Horas modificadas',todasNotifs.filter(n=>['baja_horas','alta_horas'].includes(n.tipo)).length,'⏱️','#854d0e','')}
    </div>
    <div class="tabs" style="margin-bottom:16px">${tabsHTML}</div>
    ${sinLeer&&filtro==='todas'?`<div class="alert-info" style="margin-bottom:14px">
      Tenés <strong>${sinLeer} notificación${sinLeer>1?'es':''} sin leer</strong>. Las de prioridad alta aparecen con borde rojo.
    </div>`:''}
    ${html||`<div style="background:#f0fdf4;border-radius:12px;padding:32px;text-align:center;color:#166534;font-weight:600">
      ✅ ${filtro==='no_leidas'?'No tenés notificaciones sin leer':'Sin notificaciones registradas'}
    </div>`}`;
}

function renderNotifFiltro(filtro){
  document.querySelector('.main-content').innerHTML=renderNotificaciones(filtro);
}

// ═══════════════════════════════════════════════════════════════
// SIDEBAR MOBILE TOGGLE
// ═══════════════════════════════════════════════════════════════
function toggleSidebar(){
  const sb=document.querySelector('.sidebar');
  const ov=document.getElementById('sidebar-overlay');
  if(!sb) return;
  const open=sb.classList.toggle('open');
  if(open) ov.classList.add('open'); else ov.classList.remove('open');
}
function closeSidebar(){
  const sb=document.querySelector('.sidebar');
  const ov=document.getElementById('sidebar-overlay');
  if(sb) sb.classList.remove('open');
  if(ov) ov.classList.remove('open');
}

// ═══════════════════════════════════════════════════════════════
// APP ROUTER
// ═══════════════════════════════════════════════════════════════
// ══════════════════════════════════════════════════════════════
// CUENTAS SIN INSTITUCIÓN VINCULADA
// Un usuario recién creado (docente/alumno/preceptor/padre) queda sin
// institución hasta que un vínculo (docenteId/alumnoId/preceptorId/hijoIds)
// lo asocie a una. Mientras tanto puede iniciar sesión y completar sus
// datos personales, pero no accede al resto del sistema (que depende de
// la institución) hasta ser vinculado por un/a Administrador/a.
// ══════════════════════════════════════════════════════════════
function usuarioSinInstitucion(){
  const rolesInstDependientes=['docente','alumno','padre','preceptor','director','secretario'];
  return currentUser && rolesInstDependientes.includes(currentUser.rol) && !currentUser.institucionId;
}
// Busca en qué institución "vive" un registro de docente/preceptor concreto
// (recorre todas las instituciones cargadas, ya que los ids son únicos globalmente).
function buscarInstitucionDeRegistro(tipo, id){
  if(!id) return null;
  for(const key of Object.keys(INST_DATA)){
    const data = INST_DATA[key];
    if(!data) continue;
    const arr = tipo==='docente' ? data.docentes : data.preceptores;
    if(arr && arr.some(x=>x.id===id)) return parseInt(key);
  }
  return null;
}
// Reabre la sesión sobre la institución donde vive el registro del usuario para que
// pueda editar su legajo REAL (no sólo datos sueltos), aunque todavía no tenga plaza
// y por lo tanto no acceda al resto del sistema.
function irAMiLegajoPendiente(tipo, id, institucionId){
  currentInstitucionId = institucionId;
  if(!INST_DATA[institucionId]) INST_DATA[institucionId] = createEmptyInstData();
  DB = INST_DATA[institucionId];
  if(tipo==='docente') abrirLegajoPropio(id,'personal');
  else abrirLegajoPropioPrec(id,'personal');
}
function renderSinInstitucion(){
  const rol = currentUser.rol;

  // Construye el "shell" (sidebar temático + main-content) para que el usuario
  // sienta que entra a su propia sección, aunque todavía esté pendiente de vinculación.
  const ROL_COLOR_PENDIENTE = {docente:'#1a5c3a', preceptor:'#0f766e', secretario:'#b45309', director:'#4c1d95', alumno:'#3a1a5c', padre:'#5c3a1a'};
  const colorSidebar = ROL_COLOR_PENDIENTE[rol] || '#475569';
  const itemsPendiente = [{id:'mi-legajo', icon:'📋', label:'Mi Legajo', grupo:'personal'}];
  const topPendiente = `<div class="sidebar-label">Portal ${ROL_LABEL[rol]||rol}</div>
    <div class="sidebar-title">${currentUser.nombre}</div>
    <div class="sidebar-sub" style="opacity:0.85">⚠️ Pendiente de vinculación</div>`;
  buildLayout(buildSidebar(colorSidebar, topPendiente, itemsPendiente, 'mi-legajo'), '');

  // ¿Ya está vinculado a un registro concreto (docente/preceptor) pero pendiente de plaza?
  let tipoRegistro=null, registroId=null;
  if(rol==='docente' && currentUser.docenteId){ tipoRegistro='docente'; registroId=currentUser.docenteId; }
  else if(rol==='preceptor' && currentUser.preceptorId){ tipoRegistro='preceptor'; registroId=currentUser.preceptorId; }
  const instRegistro = tipoRegistro ? buscarInstitucionDeRegistro(tipoRegistro, registroId) : null;

  if(instRegistro){
    const inst = INSTITUCIONES.find(i=>i.id===instRegistro);
    const content = `
      <div style="display:flex;align-items:center;justify-content:center;min-height:70vh;padding:24px">
        <div style="max-width:600px;width:100%;background:#fff;border-radius:16px;padding:36px;box-shadow:0 4px 20px rgba(0,0,0,0.08);text-align:center">
          <div style="font-size:48px;margin-bottom:12px">🏛️</div>
          <h2 style="font-size:20px;color:#1a3a5c;font-weight:800;margin:0 0 8px">Pendiente de asignación de plaza</h2>
          <p style="font-size:14px;color:#64748b;line-height:1.6;margin:0 0 20px">
            Hola, <strong>${currentUser.nombre}</strong>. Ya estás vinculado/a a <strong>${inst?inst.nombre:'tu institución'}</strong> como
            ${ROL_LABEL[rol]||rol}, pero todavía no tenés una plaza asignada. En cuanto Dirección/Secretaría gestione tu
            designación vas a tener acceso completo al sistema (con tus Licencias y Designaciones habilitadas). Mientras tanto, podés completar tu legajo.
          </p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
            <button class="btn btn-primary" onclick="irAMiLegajoPendiente('${tipoRegistro}',${registroId},${instRegistro})">📋 Completar / editar mi legajo</button>
            <button class="btn btn-ghost" onclick="reintentarVinculacion()">🔄 Ya me asignaron una plaza — Verificar</button>
          </div>
        </div>
      </div>`;
    const mc = document.querySelector('.main-content');
    if(mc) mc.innerHTML = content;
    return;
  }

  abrirMiLegajoPendiente('personal');
}

// ── "Mi Legajo" para un usuario que TODAVÍA no está vinculado a ningún registro
// (ni docente ni preceptor). Usa exactamente el mismo diseño de pestañas que ven
// docentes y preceptores, pero guardando los datos en currentUser.datosPersonales
// hasta que un admin lo vincule a una institución (y luego a una plaza).
function abrirMiLegajoPendiente(tab){
  if(!currentUser.datosPersonales) currentUser.datosPersonales={};
  const doc = currentUser.datosPersonales;
  const rol = currentUser.rol;

  // Pestañas y checklist de documentación adaptadas al rol asignado por el admin
  const TABS_POR_ROL={
    docente:   [{id:'personal',icon:'👤',label:'Datos Personales'},{id:'formacion',icon:'🎓',label:'Formación / Títulos'},{id:'antiguedad',icon:'⏳',label:'Antigüedad'},{id:'bancarios',icon:'🏦',label:'Datos Bancarios'},{id:'salud',icon:'🏥',label:'Salud'},{id:'docs',icon:'📎',label:'Documentación'},{id:'obs',icon:'📝',label:'Observaciones'}],
    preceptor: [{id:'personal',icon:'👤',label:'Datos Personales'},{id:'formacion',icon:'🎓',label:'Formación / Títulos'},{id:'antiguedad',icon:'⏳',label:'Antigüedad'},{id:'bancarios',icon:'🏦',label:'Datos Bancarios'},{id:'salud',icon:'🏥',label:'Salud'},{id:'docs',icon:'📎',label:'Documentación'},{id:'obs',icon:'📝',label:'Observaciones'}],
    director:  [{id:'personal',icon:'👤',label:'Datos Personales'},{id:'formacion',icon:'🎓',label:'Formación / Títulos'},{id:'antiguedad',icon:'⏳',label:'Antigüedad'},{id:'bancarios',icon:'🏦',label:'Datos Bancarios'},{id:'salud',icon:'🏥',label:'Salud'},{id:'docs',icon:'📎',label:'Documentación'},{id:'obs',icon:'📝',label:'Observaciones'}],
    secretario:[{id:'personal',icon:'👤',label:'Datos Personales'},{id:'formacion',icon:'🎓',label:'Formación / Títulos'},{id:'antiguedad',icon:'⏳',label:'Antigüedad'},{id:'bancarios',icon:'🏦',label:'Datos Bancarios'},{id:'salud',icon:'🏥',label:'Salud'},{id:'docs',icon:'📎',label:'Documentación'},{id:'obs',icon:'📝',label:'Observaciones'}],
    alumno:    [{id:'personal',icon:'👤',label:'Datos del/de la Alumno/a'},{id:'tutor',icon:'👨‍👩‍👧',label:'Padre/Madre/Tutor'},{id:'salud',icon:'🏥',label:'Salud'},{id:'docs',icon:'📎',label:'Documentación'},{id:'obs',icon:'📝',label:'Observaciones'}],
    padre:     [{id:'personal',icon:'👤',label:'Mis Datos'},{id:'docs',icon:'📎',label:'Documentación'},{id:'obs',icon:'📝',label:'Observaciones'}],
    admin:     [{id:'personal',icon:'👤',label:'Mis Datos'},{id:'docs',icon:'📎',label:'Documentación'},{id:'obs',icon:'📝',label:'Observaciones'}],
  };
  const DOCS_POR_ROL={
    docente:   [{key:'docTitulo',label:'Título habilitante (copia certificada)'},{key:'docDNI',label:'DNI (fotocopia doble faz)'},{key:'docFoto',label:'Foto carnet actualizada (4×4)'},{key:'docAntecedentes',label:'Certificado de antecedentes penales'}],
    preceptor: [{key:'docTitulo',label:'Título habilitante (copia certificada)'},{key:'docDNI',label:'DNI (fotocopia doble faz)'},{key:'docFoto',label:'Foto carnet actualizada (4×4)'},{key:'docAntecedentes',label:'Certificado de antecedentes penales'}],
    director:  [{key:'docTitulo',label:'Título habilitante (copia certificada)'},{key:'docDNI',label:'DNI (fotocopia doble faz)'},{key:'docFoto',label:'Foto carnet actualizada (4×4)'},{key:'docAntecedentes',label:'Certificado de antecedentes penales'}],
    secretario:[{key:'docTitulo',label:'Título habilitante (copia certificada)'},{key:'docDNI',label:'DNI (fotocopia doble faz)'},{key:'docFoto',label:'Foto carnet actualizada (4×4)'},{key:'docAntecedentes',label:'Certificado de antecedentes penales'}],
    alumno:    [{key:'docPartida',label:'Partida de nacimiento'},{key:'docDNI',label:'DNI (fotocopia)'},{key:'docFoto',label:'Foto carnet actualizada (4×4)'},{key:'docVacunas',label:'Libreta de vacunación'}],
    padre:     [{key:'docDNI',label:'DNI (fotocopia)'}],
    admin:     [{key:'docDNI',label:'DNI (fotocopia)'}],
  };
  const CAMPOS_OBL_POR_ROL={
    docente:['apellido','nombres','dni','cuil','fechaNac','domicilio','telefono','email'],
    preceptor:['apellido','nombres','dni','cuil','fechaNac','domicilio','telefono','email'],
    director:['apellido','nombres','dni','cuil','fechaNac','domicilio','telefono','email'],
    secretario:['apellido','nombres','dni','cuil','fechaNac','domicilio','telefono','email'],
    alumno:['apellido','nombres','dni','fechaNac','domicilio'],
    padre:['apellido','nombres','dni','telefono','email'],
    admin:['apellido','nombres','dni','telefono','email'],
  };

  const TABS_DOC = TABS_POR_ROL[rol] || TABS_POR_ROL.docente;
  const docsList = DOCS_POR_ROL[rol] || DOCS_POR_ROL.docente;
  const camposObl = CAMPOS_OBL_POR_ROL[rol] || CAMPOS_OBL_POR_ROL.docente;
  if(!tab || !TABS_DOC.some(t=>t.id===tab)) tab = TABS_DOC[0].id;

  const completos=camposObl.filter(c=>doc[c]&&String(doc[c]).trim()).length;
  const pct=Math.round(completos/camposObl.length*100);
  const pctColor=pct<60?'#991b1b':pct<85?'#854d0e':'#166534';
  const docOk=docsList.filter(d=>doc[d.key]).length;

  const tabsHTML=TABS_DOC.map(t=>`
    <button class="tab-btn${tab===t.id?' active':''}" onclick="abrirMiLegajoPendiente('${t.id}')">
      ${t.icon} ${t.label}
    </button>`).join('');

  let bodyHTML='';

  if(tab==='personal'){
    bodyHTML=`
      <div class="alert-info" style="margin-bottom:14px;font-size:12px">
        ✏️ Todavía no fuiste vinculado/a a ninguna institución. Podés ir completando tus datos:
        quedan guardados en tu usuario y se usarán como base de tu legajo apenas te vinculen.
      </div>
      <div class="form-grid-2">
        ${fg('Apellido/s','fmp-apellido',doc.apellido||'')}
        ${fg('Nombre/s','fmp-nombres',doc.nombres||'')}
      </div>
      <div class="form-grid-3">
        ${fg('DNI','fmp-dni',doc.dni||'')}
        ${rol==='alumno'?'':fg('CUIL','fmp-cuil',doc.cuil||'')}
        ${fg('Fecha de nacimiento','fmp-fechaNac',doc.fechaNac||'','date')}
      </div>
      <div class="form-grid-2">
        ${fg('Lugar de nacimiento','fmp-lugarNac',doc.lugarNac||'')}
        ${fg('Nacionalidad','fmp-nacionalidad',doc.nacionalidad||'')}
      </div>
      ${rol==='alumno'?'':estadoCivilSelect('fmp-estadoCivil',doc.estadoCivil||'')}
      ${formGroup('Sexo',`<select id="fmp-sexo" class="form-input"><option value=""${!doc.sexo?' selected':''}>— Seleccionar —</option><option value="M"${doc.sexo==='M'?' selected':''}>Masculino</option><option value="F"${doc.sexo==='F'?' selected':''}>Femenino</option></select>`)}
      ${fg('Domicilio actual','fmp-domicilio',doc.domicilio||'')}
      <div class="form-grid-2">
        ${fg('Teléfono / Celular','fmp-telefono',doc.telefono||'')}
        ${fg('Email','fmp-email',doc.email||'','email')}
      </div>`;
  }
  else if(tab==='tutor'){
    bodyHTML=`
      <div class="alert-info" style="margin-bottom:14px;font-size:12px">
        👨‍👩‍👧 Datos de contacto del padre, madre o tutor/a responsable del/de la alumno/a.
      </div>
      <div class="form-grid-2">
        ${fg('Nombre completo','fmp-tutorNombre',doc.tutorNombre||'')}
        ${fg('DNI','fmp-tutorDni',doc.tutorDni||'')}
      </div>
      <div class="form-grid-2">
        ${fgSel('Vínculo','fmp-tutorParentesco',['','Madre','Padre','Tutor/a legal','Abuelo/a','Otro familiar'],doc.tutorParentesco||'')}
        ${fg('Teléfono de contacto','fmp-tutorTelefono',doc.tutorTelefono||'')}
      </div>
      ${fg('Email de contacto','fmp-tutorEmail',doc.tutorEmail||'','email')}`;
  }
  else if(tab==='formacion'){
    bodyHTML=`
      ${fg('Título habilitante','fmp-tituloHab',doc.tituloHab||'')}
      <div class="form-grid-2">
        ${fg('Institución otorgante','fmp-institucionTit',doc.institucionTit||'')}
        ${fg('Año de egreso','fmp-añoEgreso',doc.añoEgreso||'','number')}
      </div>
      ${fgArea('Otros títulos / Posgrados','fmp-otrosTitulos',doc.otrosTitulos||'')}
      ${fgArea('Cursos y capacitaciones','fmp-cursos',doc.cursos||'','100px')}`;
  }
  else if(tab==='antiguedad'){
    bodyHTML=renderTabAntiguedad(doc, false);
  }
  else if(tab==='bancarios'){
    bodyHTML=`
      <div style="background:#fff7ed;border-radius:8px;padding:10px 14px;margin-bottom:14px;font-size:12px;color:#92400e">
        🔒 Información estrictamente confidencial. Solo vos y la administración pueden verla.
      </div>
      ${fg('Banco','fmp-banco',doc.banco||'')}
      ${fg('CBU (22 dígitos)','fmp-cbu',doc.cbu||'')}
      <div style="font-size:11px;color:#94a3b8;margin-top:-10px;margin-bottom:14px">Ingresá tu CBU completo para la liquidación de haberes.</div>
      ${fg('CUIL','fmp-cuil2',doc.cuil||'')}`;
  }
  else if(tab==='salud'){
    bodyHTML=`
      <div style="background:#fff7ed;border-radius:8px;padding:10px 14px;margin-bottom:14px;font-size:12px;color:#92400e">
        ⚠️ Información confidencial. Solo accesible por vos y la administración.
      </div>
      <div class="form-grid-3">
        ${fgSel('Grupo sanguíneo','fmp-grupoSang',['','A+','A-','B+','B-','AB+','AB-','O+','O-'],doc.grupoSang||'')}
        ${fg('Obra social / Prepaga','fmp-obraSocial',doc.obraSocial||'')}
        ${fg('Médico de cabecera','fmp-medico',doc.medico||'')}
      </div>
      <div class="form-grid-2">
        ${fg('Alergias conocidas','fmp-alergias',doc.alergias||'')}
        ${fg('Medicamentos habituales','fmp-medicamentos',doc.medicamentos||'')}
      </div>
      ${fgArea('Discapacidad / condición especial certificada','fmp-discapacidad',doc.discapacidad||'')}`;
  }
  else if(tab==='docs'){
    bodyHTML=`
      <div style="font-size:13px;color:#64748b;margin-bottom:14px">
        Marcá los documentos que ya entregaste en la administración.
      </div>
      ${docsList.map(d=>`
        <label style="display:flex;align-items:center;gap:12px;padding:12px 14px;background:#f8fafc;border-radius:8px;border:1.5px solid ${doc[d.key]?'#86efac':'#e2e8f0'};margin-bottom:8px;cursor:pointer">
          <input type="checkbox" id="fmp-${d.key}" ${doc[d.key]?'checked':''}
            style="width:18px;height:18px;accent-color:#1a5c3a;cursor:pointer">
          <div>
            <div style="font-size:14px;font-weight:600;color:#334155">${d.label}</div>
            <div style="font-size:11px;color:${doc[d.key]?'#166534':'#991b1b'}">${doc[d.key]?'✓ Entregado':'✗ Pendiente'}</div>
          </div>
          <span style="margin-left:auto">${doc[d.key]?'<span class="badge badge-green">OK</span>':'<span class="badge badge-red">Falta</span>'}</span>
        </label>`).join('')}`;
  }
  else if(tab==='obs'){
    bodyHTML=`
      ${fgArea('Observaciones / Comentarios','fmp-obs',doc.obs||'','120px')}
      <div style="font-size:11px;color:#94a3b8;margin-top:-10px;margin-bottom:16px">
        Podés agregar notas o aclaraciones sobre tu situación.
      </div>`;
  }

  const inicial = (doc.apellido||currentUser.nombre||'?')[0];
  const nombreHeader = (doc.apellido||doc.nombres) ? `${doc.apellido||''}${doc.nombres?', '+doc.nombres:''}` : currentUser.nombre;
  const header=`
    <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;flex-wrap:wrap">
      <div style="width:50px;height:50px;border-radius:12px;background:#475569;display:flex;align-items:center;justify-content:center;color:#fff;font-size:20px;font-weight:900;flex-shrink:0">${inicial}</div>
      <div style="flex:1;min-width:180px">
        <div style="font-size:18px;font-weight:900;color:#1a3a5c">${nombreHeader}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">
          <span class="badge badge-yellow">⚠️ Sin institución vinculada</span>
          <span class="badge badge-gray">${ROL_LABEL[rol]||rol}</span>
          <span style="font-size:11px;color:#64748b">Usuario: ${currentUser.usuario}</span>
        </div>
      </div>
      <div style="text-align:right;min-width:110px">
        <div class="progress-bar-bg" style="margin-bottom:4px"><div class="progress-bar" style="width:${pct}%;background:${pctColor}"></div></div>
        <div style="font-size:12px;font-weight:700;color:${pctColor}">${pct}% · Docs: ${docOk}/${docsList.length}</div>
      </div>
    </div>
    <div class="tabs" style="margin-bottom:18px">${tabsHTML}</div>`;

  const btnGuardar = tab!=='antiguedad'
    ? `<div style="display:flex;justify-content:flex-end;margin-top:20px;padding-top:16px;border-top:1px solid #e2e8f0">
         <button class="btn btn-success" onclick="guardarMiLegajoPendiente('${tab}')">💾 Guardar cambios</button>
       </div>`
    : '';

  let mc = document.querySelector('.main-content');
  if(!mc){ buildLayout('', ''); mc = document.querySelector('.main-content'); }
  if(mc){
    mc.scrollTop = 0;
    mc.innerHTML = `
      <div style="width:100%;max-width:900px;margin:0 auto">
        <h2 style="font-size:19px;color:#1a3a5c;font-weight:800;margin:0 0 20px">📋 Mi Legajo</h2>
        <div style="background:#fff;border-radius:14px;padding:24px;box-shadow:0 2px 8px rgba(0,0,0,0.07)">
          ${header}
          <div id="legajo-pendiente-body">${bodyHTML}</div>
          ${btnGuardar}
        </div>
      </div>`;
  }
}

function guardarMiLegajoPendiente(tab){
  const doc = currentUser.datosPersonales;
  const g=id=>{ const el=document.getElementById(id); return el?el.value.trim():undefined; };
  const gc=id=>{ const el=document.getElementById(id); return el?el.checked:undefined; };

  if(tab==='personal'){
    Object.assign(doc,{
      apellido:g('fmp-apellido'), nombres:g('fmp-nombres'),
      dni:g('fmp-dni'), cuil:g('fmp-cuil')!==undefined?g('fmp-cuil'):doc.cuil,
      fechaNac:g('fmp-fechaNac'), lugarNac:g('fmp-lugarNac'), sexo:g('fmp-sexo'),
      nacionalidad:g('fmp-nacionalidad'), domicilio:g('fmp-domicilio'),
      estadoCivil:g('fmp-estadoCivil')!==undefined?g('fmp-estadoCivil'):doc.estadoCivil,
      telefono:g('fmp-telefono'), email:g('fmp-email'),
    });
    try{ sgePropagarDatosPersonales(doc); }catch(e){}
  } else if(tab==='tutor'){
    Object.assign(doc,{tutorNombre:g('fmp-tutorNombre'),tutorDni:g('fmp-tutorDni'),tutorParentesco:g('fmp-tutorParentesco'),tutorTelefono:g('fmp-tutorTelefono'),tutorEmail:g('fmp-tutorEmail')});
  } else if(tab==='formacion'){
    Object.assign(doc,{tituloHab:g('fmp-tituloHab'),institucionTit:g('fmp-institucionTit'),añoEgreso:g('fmp-añoEgreso'),otrosTitulos:g('fmp-otrosTitulos'),cursos:g('fmp-cursos')});
  } else if(tab==='bancarios'){
    Object.assign(doc,{banco:g('fmp-banco'),cbu:g('fmp-cbu'),cuil:g('fmp-cuil2')||doc.cuil});
  } else if(tab==='salud'){
    Object.assign(doc,{grupoSang:g('fmp-grupoSang'),obraSocial:g('fmp-obraSocial'),medico:g('fmp-medico'),alergias:g('fmp-alergias'),medicamentos:g('fmp-medicamentos'),discapacidad:g('fmp-discapacidad')});
  } else if(tab==='docs'){
    const rol=currentUser.rol;
    const DOCS_POR_ROL={
      docente:['docTitulo','docDNI','docFoto','docAntecedentes'], preceptor:['docTitulo','docDNI','docFoto','docAntecedentes'],
      director:['docTitulo','docDNI','docFoto','docAntecedentes'], secretario:['docTitulo','docDNI','docFoto','docAntecedentes'],
      alumno:['docPartida','docDNI','docFoto','docVacunas'], padre:['docDNI'], admin:['docDNI'],
    };
    (DOCS_POR_ROL[rol]||DOCS_POR_ROL.docente).forEach(k=>{ doc[k]=gc('fmp-'+k); });
  } else if(tab==='obs'){
    doc.obs=g('fmp-obs');
  }

  showToast('✅ Datos guardados correctamente','#166534');
  abrirMiLegajoPendiente(tab);
}

function renderApp(){
  const r=currentUser.rol;
  if(usuarioSinInstitucion()){ renderSinInstitucion(); return; }
  if(r!=='padre'&&ptFamUid===currentUser.id){ renderPadre('resumen'); return; }
  if(r==='admin'){
    currentInstitucionId = null;
    renderAdmin('instituciones');
  }
  else if(r==='institucion') renderAdmin('dashboard'); // va directo al dashboard de su institución
  else if(r==='docente')    renderDocente('inicio');
  else if(r==='alumno')     renderAlumno('inicio');
  else if(r==='padre')      renderPadre('resumen');
  else if(r==='preceptor')  renderPreceptor('inicio');
  else if(r==='director')   renderDirector('dashboard');
  else if(r==='secretario') renderSecretario('dashboard');
}
function navigate(sec){
  currentSection=sec;
  closeSidebar();
  // Designaciones / plazas con fecha de baja o término cumplida → Baja
  // (también las cargadas o aprobadas con fecha ya pasada).
  try{ checkDesignacionesVencidas(); }catch(e){}
  const r=currentUser.rol;
  if(r!=='docente') academicoBannerHTML='';
  if(usuarioSinInstitucion()){ renderSinInstitucion(); return; }
  if(r!=='padre'&&ptFamUid===currentUser.id){ renderPadre(sec); return; }
  if(r==='admin'||r==='institucion') renderAdmin(sec);
  else if(r==='docente')    renderDocente(sec);
  else if(r==='alumno')     renderAlumno(sec);
  else if(r==='padre')      renderPadre(sec);
  else if(r==='preceptor')  renderPreceptor(sec);
  else if(r==='director')   renderDirector(sec);
  else if(r==='secretario') renderSecretario(sec);
}

// ═══════════════════════════════════════════════════════════════
// LAYOUT BUILDER
// ═══════════════════════════════════════════════════════════════
// Pie de página común a todas las pantallas del sistema.
function sgeFooterHTML(){
  let inst={}; try{ if(currentInstitucionId!=null&&typeof instActual==='function') inst=instActual()||{}; }catch(e){}
  return `<footer class="sge-footer">
    <span>© ${new Date().getFullYear()} <span class="marca">SGE</span> — Sistema de Gestión Escolar${inst.nombre?` <span class="sep">|</span> ${inst.nombre}${inst.cue?' · CUE '+inst.cue:''}`:''}</span>
    <span><a href="privacidad.html" target="_blank" rel="noopener">Política de privacidad</a> <span class="sep">·</span> Datos protegidos por la Ley 25.326 <span class="sep">·</span> Powered by <strong>Cesar Danderfert</strong></span>
  </footer>`;
}
function buildLayout(sidebarHTML, contentHTML){
  document.getElementById('app-body').innerHTML=`
    <div class="layout">
      <aside class="sidebar">${sidebarHTML}</aside>
      <div class="main-col">
        <main class="main-content">${contentHTML}</main>
        ${sgeFooterHTML()}
      </div>
    </div>`;
}
// Etiquetas del menú en mayúsculas («CARGAR TRAMITE») → «Cargar trámite».
function sbTexto(t){
  t=String(t||'');
  if(t.length<6||t!==t.toUpperCase()||!/[A-ZÁÉÍÓÚÑ]{4}/.test(t)) return t;
  const acentos={TRAMITE:'trámite',TRAMITES:'trámites',GESTION:'gestión',INSCRIPCION:'inscripción',CALIFICACION:'calificación'};
  const r=t.split(/(\s+)/).map(w=>{ const k=w.replace(/[^A-ZÁÉÍÓÚÑ]/g,''); return acentos[k]?w.replace(k,acentos[k]):(/^[A-ZÁÉÍÓÚÑ]{2,4}$/.test(k)&&w===k&&['POF','PON','POI','DNI','CUE','LUA','DDJJ'].includes(k)?w:w.toLowerCase()); }).join('');
  return r.charAt(0).toUpperCase()+r.slice(1);
}
function sbPlano(t){ return sbTexto(String(t||'').replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').replace(/"/g,'').trim(); }
function sbGrupoAbierto(){ try{ return localStorage.getItem('sge_menu_abierto')||''; }catch(e){ return ''; } }
function sbToggleGrupo(g,btn){
  const cont=btn&&btn.closest('.sidebar-grupo'); if(!cont) return;
  const abrir=cont.classList.contains('cerrado');
  document.querySelectorAll('.sidebar .sidebar-grupo').forEach(x=>x.classList.add('cerrado'));
  if(abrir){ cont.classList.remove('cerrado'); try{ localStorage.setItem('sge_menu_abierto',g); }catch(e){} }
}
// Modo compacto (solo íconos) en computadoras; se recuerda la elección.
function sbAlternarMini(){
  const on=document.body.classList.toggle('sb-mini');
  try{ localStorage.setItem('sge_menu_mini',on?'1':''); }catch(e){}
  const b=document.querySelector('.sb-pie button span'); if(b) b.textContent=on?'»':'«';
}
try{ if(localStorage.getItem('sge_menu_mini')==='1') document.body.classList.add('sb-mini'); }catch(e){}
function sbFiltrar(q){
  q=String(q||'').toLowerCase().trim();
  document.querySelectorAll('.sidebar .sidebar-grupo').forEach(gr=>{
    let visibles=0;
    gr.querySelectorAll('.sidebar-btn').forEach(b=>{ const ok=!q||(b.dataset.txt||'').includes(q); b.style.display=ok?'':'none'; if(ok) visibles++; });
    gr.style.display=visibles?'':'none';
  });
}
function buildSidebar(color, topHTML, items, active){
  window._navIdsActual=items.map(i=>i.id);
  const grouped = {};
  items.forEach(i=>{ if(!grouped[i.grupo]) grouped[i.grupo]=[]; grouped[i.grupo].push(i); });
  const groupLabels = {general:'General',docentes:'Gestión Docente',alumnos:'Gestión Alumnos',personal:'Mi Espacio',academico:'Académico'};
  const groupIcons = {general:'🏠',docentes:'👩‍🏫',alumnos:'🎓',personal:'👤',academico:'📚'};
  // Todos los grupos a la vista (sin desplegables); la barra queda fija y con
  // su propio desplazamiento.
  let nav='';
  Object.keys(grouped).forEach(g=>{
    nav+=`<div class="sidebar-grupo" data-grupo="${g}">
      <div class="sidebar-group-label" title="${groupLabels[g]||g}"><span class="txt">${groupIcons[g]?`<span class="gico">${groupIcons[g]}</span>`:''}${groupLabels[g]||g}</span></div>
      <div class="sidebar-items">${grouped[g].map(it=>`<button class="sidebar-btn${active===it.id?' active':''}" data-txt="${sbPlano(it.label).toLowerCase()}" onclick="navigate('${it.id}')" title="${sbPlano(it.label)}"><span class="ico">${it.icon}</span><span class="lbl">${sbTexto(it.label)}</span></button>`).join('')}</div>
    </div>`;
  });
  const buscador=items.length>10?`<div class="sidebar-buscar"><span>🔍</span><input type="search" placeholder="Buscar en el menú…" oninput="sbFiltrar(this.value)"></div>`:'';
  return `<div style="background:${color};min-height:100%;color:#fff">
    <div class="sidebar-header" style="border-bottom:1px solid rgba(255,255,255,0.1)">${topHTML}</div>
    ${buscador}<nav style="padding:8px 0 16px">${nav}</nav>
    <div class="sb-pie"><button type="button" onclick="sbAlternarMini()" title="Contraer / expandir el menú"><span>${document.body.classList.contains('sb-mini')?'»':'«'}</span><span class="lbl">Contraer menú</span></button></div></div>`;
}

