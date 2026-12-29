// ══════════════════════════════════════════════════════════════
// AUTOMATISMOS: REINTEGROS Y LICENCIAS
// ══════════════════════════════════════════════════════════════

/** Llama a todos los automatismos al cargar dashboard o al hacer login */
function checkAutomatismos(){
  checkLicenciasVencidas();
  checkDesignacionesVencidas();
  checkReintegrosAutomaticos();
}

/** Al cumplirse la fecha de cierre («hasta») de una designación activa o en
 *  licencia, pasa sola a «baja» y se ve en Servicios históricos. Se revisan
 *  todas las instituciones cargadas. */
function checkDesignacionesVencidas(){
  const hoy=new Date().toISOString().split('T')[0];
  let cambios=0;
  const conjuntos=[DB, ...Object.values(INST_DATA||{}).filter(x=>x&&x!==DB)];
  // «STF» es la sigla de «Sup. Término Fijo»: se unifica para que se agrupen y cuenten juntas.
  conjuntos.forEach(data=>{ ['designaciones','plazas'].forEach(k=>(data[k]||[]).forEach(x=>{ if(x&&x.caracter==='STF'){ x.caracter='Sup. Término Fijo'; cambios++; } })); });
  try{ cambios+=sgeUnificarAntiguedades(); }catch(e){}
  try{ cambios+=sgeVincularUsuariosPorDni(); }catch(e){}
  try{ cambios+=sgeCompletarDatosPersonales(); }catch(e){}
  try{ cambios+=sgeUnificarCredenciales(); }catch(e){}
  conjuntos.forEach(data=>{
    (data.designaciones||[]).forEach(d=>{
      if((d.estado==='activa'||d.estado==='licencia')&&d.hasta&&String(d.hasta).slice(0,10)<hoy){
        // Suplencia de un titular: primero el reintegro del titular.
        if(data===DB&&d.estado==='activa'&&(d.desigTitularId||d.docenteTitularId)&&typeof _ejecutarReintegroAuto==='function'){ try{ _ejecutarReintegroAuto(d); }catch(e){} }
        const antes=d.estado;
        d.estado='baja'; d.fechaBaja=d.fechaBaja||String(d.hasta).slice(0,10); d.motivoBaja=d.motivoBaja||'Cumplimiento de fecha de cierre';
        (d.historial=d.historial||[]).push({fecha:new Date().toISOString(),operacion:'BAJA AUTOMÁTICA',comentario:`Fecha de cierre cumplida (${fmtDate(d.hasta)}): ${antes==='licencia'?'En licencia':'Activa'} → Baja.`,usuario:'Sistema'});
        if(data===DB){ try{ crearNotificacion(d.docenteId,'mod_desig','Designación finalizada',`Tu designación en ${d.materia||d.cargo||''}${d.curso?' — '+d.curso:''} (Plaza ${d.nroPlaza}) pasó a Baja por cumplirse la fecha de cierre (${fmtDate(d.hasta)}).`); }catch(e){} }
        _logAuto(`Designación ${d.id} (plaza ${d.nroPlaza}) → Baja por fecha de cierre`);
        cambios++;
      }
    });
  });
  // Plazas con fecha límite cumplida: también pasan a Baja.
  conjuntos.forEach(data=>{
    (data.plazas||[]).forEach(p=>{
      if(p.estado!=='cerrada'&&p.tipoCierre==='fecha_limite'&&p.fechaCierre&&String(p.fechaCierre).slice(0,10)<hoy){
        p.estado='cerrada'; p.bajaAutomatica=true; p.fechaBaja=String(p.fechaCierre).slice(0,10);
        (p.historial=p.historial||[]).push({fecha:new Date().toISOString(),operacion:'BAJA AUTOMÁTICA',comentario:`Fecha de cierre cumplida (${fmtDate(p.fechaCierre)}): Activa → Baja.`,usuario:'Sistema'});
        _logAuto(`Plaza ${p.nroPlaza} → Baja por fecha de cierre`);
        cambios++;
      }
    });
  });
  if(cambios){ try{ guardarEstado(); }catch(e){} }
  return cambios;
}

/** Cuando una licencia aprobada vence → reactivar sólo las designaciones que cubría */
function checkLicenciasVencidas(){
  if(!DB.licencias) return;
  const hoy = new Date().toISOString().split('T')[0];
  DB.licencias.forEach(lic=>{
    if(lic.estado==='aprobada' && lic.hasta && lic.hasta < hoy){
      const doc = DB.docentes.find(d=>d.id===lic.docenteId);
      if(doc){
        // Reactivar únicamente las designaciones que esta licencia había puesto en licencia
        const plazasAsociadas = getPlazaIds(lic).map(id=>resolverPlaza(id)).filter(Boolean).map(p=>p.nroPlaza);
        DB.designaciones
          .filter(d=>d.docenteId===doc.id && d.estado==='licencia' && plazasAsociadas.includes(d.nroPlaza))
          .forEach(d=>{ d.estado='activa'; });
        recalcularEstadoDocentePorLicencias(doc.id);
        // Marcar licencia como finalizada
        lic.estado = 'finalizada';
        // Notificar al docente
        crearNotificacion(doc.id,'lic_aprobada',
          '✅ Tu licencia finalizó — estado restaurado a Activo',
          `Tu licencia de tipo "${lic.tipo}" venció el ${fmtDate(lic.hasta)}. Tu estado fue restaurado automáticamente a Activo. Si necesitás ampliar el período, solicitá una nueva licencia.`
        );
        _logAuto(`Licencia ID ${lic.id} vencida → docente ${doc.nombre} → Activo`);
      }
    }
  });
}

/** Cuando una designación STF/Interino vence → ejecutar reintegro automático */
function checkReintegrosAutomaticos(){
  if(!DB.designaciones) return;
  const hoy = new Date().toISOString().split('T')[0];
  const pendientes = DB.designaciones.filter(d=>
    d.estado === 'activa' &&
    ['STF','Sup. Término Fijo','Interino'].includes(d.caracter) &&
    d.hasta && d.hasta < hoy
  );
  pendientes.forEach(desig=>{
    _ejecutarReintegroAuto(desig);
  });
}

function _ejecutarReintegroAuto(desig){
  const hoy = new Date().toISOString().split('T')[0];
  // 1. Cerrar la designación STF/Interino
  desig.estado   = 'inactiva';
  desig.hasta    = desig.hasta; // mantener fecha original

  // 2. Reactivar designación titular si existe
  if(desig.desigTitularId){
    const dt = DB.designaciones.find(d=>d.id===desig.desigTitularId);
    if(dt){ dt.estado='activa'; dt.hasta=''; }
  } else if(desig.docenteTitularId){
    const dt = DB.designaciones.find(d=>
      d.docenteId===desig.docenteTitularId && d.nroPlaza===desig.nroPlaza && d.estado==='licencia'
    );
    if(dt){ dt.estado='activa'; dt.hasta=''; }
  }

  // 3. Restaurar estado del titular a activo (sólo si ya no le queda otro cargo en licencia)
  if(desig.docenteTitularId){
    recalcularEstadoDocentePorLicencias(desig.docenteTitularId);

    // 4. Marcar licencia relacionada como finalizada
    const licRel = DB.licencias.find(l=>
      l.docenteId===desig.docenteTitularId && l.hasta===desig.hasta && l.estado==='aprobada'
    );
    if(licRel) licRel.estado='finalizada';

    // 5. Notificar al titular
    const docTitNom = DB.docentes.find(d=>d.id===desig.docenteTitularId)?.nombre||'Docente';
    crearNotificacion(desig.docenteTitularId,'reintegro',
      '🔄 Reintegro automático ejecutado',
      `Tu designación en ${desig.materia} — ${desig.curso} (Plaza ${desig.nroPlaza}) fue restaurada automáticamente. El período de suplencia finalizó el ${fmtDate(desig.hasta)}. Ya podés acceder al sistema con tu rol habitual.`
    );
  }

  // 6. Notificar al suplente
  const docSup = DB.docentes.find(d=>d.id===desig.docenteId);
  if(docSup){
    crearNotificacion(desig.docenteId,'inact_desig',
      '📋 Tu suplencia finalizó',
      `Tu suplencia como ${desig.caracter} en ${desig.materia} — ${desig.curso} (Plaza ${desig.nroPlaza}) finalizó el ${fmtDate(desig.hasta)}. La designación fue cerrada automáticamente.`
    );
  }

  // 7. Registrar en historial
  if(DB.reintegros){
    DB.reintegros.push({
      id:uid(),
      docenteId: desig.docenteTitularId||desig.docenteId,
      nroPlaza:  desig.nroPlaza,
      desigSTFId:desig.id,
      fecha:     hoy,
      obs:       `Reintegro automático por vencimiento de período (${fmtDate(desig.hasta)})`,
      ejecutadoPor:'sistema',
    });
  }
  _logAuto(`Auto-reintegro plaza ${desig.nroPlaza} (${desig.caracter}) → ${fmtDate(desig.hasta)}`);
}

function _logAuto(msg){
  // Silently log automations for debugging
  console.log('[SGE Auto]', new Date().toLocaleTimeString(), msg);
}


// ── Accesos directos del Panel General ──
const ACCESOS_DIRECTOS=[
  ['Gestión',[['cargar-tramite','🧾','Cargar trámite'],['consulta-tramites','🔎','Consulta de trámites'],['mi-legajo','📋','Mi legajo'],['mi-credencial','🪪','Mi credencial']]],
  ['Gestión Docente',[['docentes','👩‍🏫','Docentes'],['designaciones','📌','Designaciones'],['licencias','📋','Licencias'],['plazas','🏛️','Plazas'],
    ['preceptores','🗂️','Preceptores'],['credenciales','🪪','Credenciales'],['cert-medicas','🩺','Cert. médicas'],['liquidaciones','💰','Liquidaciones']]],
  ['Gestión Alumnos',[['alumnos','🎓','Alumnos'],['lua','🧑‍🎓','Operaciones con alumnos'],['cursos','📚','Cursos'],['asistencias','✅','Asistencias'],['notas','📝','Notas']]]
];
const ACCESOS_CAT_ESTILO={'Gestión':['#0e7490','#ecfeff','🗂️'],'Gestión Docente':['#166534','#f0fdf4','👩‍🏫'],'Gestión Alumnos':['#6d28d9','#f5f3ff','🎓']};
function accesosDirectosHTML(){
  const ids=window._navIdsActual||[];
  const btn=([id,ic,lb],col)=>`<button onclick="irAcceso('${id}')" style="background:#fff;border:1px solid #e2e8f0;border-top:3px solid ${col};border-radius:12px;padding:13px 8px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px;font-family:inherit;font-size:12.5px;font-weight:700;color:#334155;box-shadow:0 1px 3px rgba(0,0,0,.05);transition:.15s" onmouseover="this.style.borderColor='${col}';this.style.transform='translateY(-2px)';this.style.boxShadow='0 4px 10px rgba(0,0,0,.1)'" onmouseout="this.style.borderColor='#e2e8f0';this.style.borderTopColor='${col}';this.style.transform='none';this.style.boxShadow='0 1px 3px rgba(0,0,0,.05)'"><span style="font-size:26px">${ic}</span><span style="text-align:center;line-height:1.25">${lb}</span></button>`;
  const grupos=ACCESOS_DIRECTOS.map(([cat,l])=>[cat,l.filter(([id])=>ids.includes(id))]).filter(([,l])=>l.length);
  if(!grupos.length) return '';
  return `<div style="margin-bottom:18px"><div style="font-size:12px;font-weight:800;color:#64748b;letter-spacing:.6px;margin-bottom:10px">⚡ ACCESOS DIRECTOS</div>`
   +grupos.map(([cat,l])=>{ const [col,bg,ic]=ACCESOS_CAT_ESTILO[cat]||['#1a3a5c','#f1f5f9','📁'];
     return `<div style="margin-bottom:16px"><div style="display:flex;align-items:center;gap:10px;background:${bg};border-left:5px solid ${col};border-radius:8px;padding:8px 14px;margin-bottom:10px"><span style="font-size:18px">${ic}</span><span style="font-size:14.5px;font-weight:900;color:${col};letter-spacing:.2px;flex:1">${cat}</span><span style="font-size:11px;font-weight:700;color:${col};opacity:.75">${l.length} acceso${l.length>1?'s':''}</span></div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px">${l.map(x=>btn(x,col)).join('')}</div></div>`; }).join('')
   +`</div>`;
}
function renderDashboard(){
  checkAutomatismos(); // ejecutar automatismos al abrir el dashboard
  const d=DB.docentes, a=DB.alumnos, c=DB.cursos, l=DB.licencias;
  const activos=d.filter(x=>x.estado==='activo').length;
  const enLic=d.filter(x=>x.estado==='licencia').length;
  const aAct=a.filter(x=>x.estado==='activo').length;
  const lPend=l.filter(x=>x.estado==='pendiente').length;
  const precAct=DB.preceptores.filter(p=>p.estado==='activo').length;
  const reintPend=getReintegrosPendientes();
  const plazasActivas=DB.plazas.filter(p=>p.estado==='activa').length;
  const solicPend=(DB.solicitudesPlaza||[]).filter(s=>s.estado==='pendiente');

  const alertaSolic=(canAltaPlazas()&&solicPend.length)?`
    <div style="background:#f0f9ff;border:2px solid #38bdf8;border-radius:12px;padding:16px 20px;margin-bottom:20px;display:flex;align-items:flex-start;gap:14px">
      <span style="font-size:28px">📝</span>
      <div style="flex:1">
        <div style="font-weight:800;color:#0369a1;font-size:15px;margin-bottom:6px">
          ${solicPend.length} solicitud${solicPend.length>1?'es':''} de alta de plaza pendiente${solicPend.length>1?'s':''}
        </div>
        ${solicPend.slice(0,4).map(s=>`<div style="font-size:13px;color:#0c4a6e;margin-bottom:4px">
            • <strong>${s.materia}</strong> — solicitado por ${s.solicitadoPor} (${ROL_LABEL[s.solicitadoPorRol]||s.solicitadoPorRol}) el ${fmtDate(s.fecha)}
          </div>`).join('')}
        <button class="btn btn-primary btn-sm" style="margin-top:8px" onclick="navigate('solicitudes-plaza')">
          📝 Ir a Solicitudes de Plaza →
        </button>
      </div>
    </div>`:'';

  const alertaReint=reintPend.length?`
    <div style="background:#fff7ed;border:2px solid #f97316;border-radius:12px;padding:16px 20px;margin-bottom:20px;display:flex;align-items:flex-start;gap:14px">
      <span style="font-size:28px">🔄</span>
      <div style="flex:1">
        <div style="font-weight:800;color:#c2410c;font-size:15px;margin-bottom:6px">
          ${reintPend.length} reintegro${reintPend.length>1?'s':''} pendiente${reintPend.length>1?'s':''}
        </div>
        ${reintPend.map(r=>{
          const suplente=DB.docentes.find(d=>d.id===r.docenteId);
          const titular=r.docenteTitularId?DB.docentes.find(d=>d.id===r.docenteTitularId):null;
          const diasVencido=Math.floor((new Date()-new Date(r.hasta))/(1000*60*60*24));
          return `<div style="font-size:13px;color:#9a3412;margin-bottom:4px">
            • Plaza <strong>${r.nroPlaza}</strong> — ${suplente?.nombre||'—'} (${r.caracter})
            venció el <strong>${fmtDate(r.hasta)}</strong>
            <span style="color:#ef4444;font-weight:700">(${diasVencido} día${diasVencido!==1?'s':''} atrás)</span>
            ${titular?`→ debe reintegrarse <strong>${titular.nombre}</strong>`:''}
          </div>`;
        }).join('')}
        <button class="btn btn-warning btn-sm" style="margin-top:8px" onclick="navigate('reintegros')">
          🔄 Ir a Reintegros →
        </button>
      </div>
    </div>`:'';
  let bars='';
  ['activo','licencia','baja','renuncia'].forEach(e=>{
    const cnt=d.filter(x=>x.estado===e).length;
    const pct=d.length?Math.round(cnt/d.length*100):0;
    const clr={activo:'#166534',licencia:'#854d0e',baja:'#991b1b',renuncia:'#475569'}[e];
    bars+=`<div style="margin-bottom:12px">
      <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px">
        <span style="text-transform:capitalize;font-weight:600;color:#334155">${e}</span>
        <span style="color:#64748b">${cnt} (${pct}%)</span>
      </div>
      <div class="progress-bar-bg"><div class="progress-bar" style="width:${pct}%;background:${clr}"></div></div>
    </div>`;
  });
  let cursosBars='';
  DB.cursos.forEach(cc=>{
    const cnt=DB.alumnos.filter(al=>al.curso===cc.nombre).length;
    cursosBars+=`<div style="margin-bottom:12px">
      <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px">
        <span style="font-weight:600;color:#334155">${cc.nombre} — ${cc.turno}</span>
        <span style="color:#64748b">${cnt} alumnos</span>
      </div>
      <div class="progress-bar-bg"><div class="progress-bar" style="width:${Math.min(cnt*10,100)}%;background:#3a1a5c"></div></div>
    </div>`;
  });
  return `${sectionHeader('Panel General')}
    ${accesosDirectosHTML()}
    ${alertaSolic}
    ${alertaReint}
    <div style="background:#fff;border-radius:14px;box-shadow:0 1px 6px rgba(0,0,0,.07);padding:16px 18px">
      <div style="font-size:12px;font-weight:800;color:#64748b;letter-spacing:.6px;margin-bottom:10px">📊 RESUMEN</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:8px">
        ${[['👩‍🏫','Docentes activos',activos,'#1a3a5c',''],['📋','En licencia',enLic,'#854d0e',''],['🏛️','Plazas activas',plazasActivas,'#1e40af',''],['🗂️','Preceptores',precAct,'#0f766e',''],
           ['🎓','Alumnos inscriptos',aAct,'#3a1a5c',''],['📚','Cursos activos',c.length,'#1a5c3a',''],['⏳','Licencias pendientes',lPend,lPend?'#991b1b':'#64748b',''],
           ...(reintPend.length?[['🔄','Reintegros pendientes',reintPend.length,'#c2410c','']]:[])]
          .map(([ic,lb,n,col])=>`<div style="display:flex;align-items:center;gap:9px;background:#f8fafc;border-radius:10px;padding:8px 11px"><span style="font-size:20px">${ic}</span><div><div style="font-size:19px;font-weight:900;color:${col};line-height:1.1">${n}</div><div style="font-size:11px;color:#64748b;font-weight:600">${lb}</div></div></div>`).join('')}
      </div>
      <details style="margin-top:12px"><summary style="cursor:pointer;font-size:12.5px;font-weight:700;color:#1a3a5c;padding:4px 0">Ver detalle: estado de docentes y alumnos por curso</summary>
        <div class="two-col" style="margin-top:12px">
          <div><h3 style="margin:0 0 12px;font-size:14px;color:#1a3a5c">Estado Docentes</h3>${bars}</div>
          <div><h3 style="margin:0 0 12px;font-size:14px;color:#1a3a5c">Alumnos por Curso</h3>${cursosBars||'<div class="empty-msg">Sin cursos.</div>'}</div>
        </div>
      </details>
    </div>`;
}

// ─── DOCENTES ───
// Menú "⋯" con acciones secundarias de una fila (cierra al elegir o al tocar fuera).
function menuAcciones(items){
  const it=items.filter(Boolean);
  if(!it.length) return '';
  return `<details class="acc-menu" onclick="event.stopPropagation()"><summary title="Más acciones">⋯</summary><div class="acc-menu-lista">${
    it.map(x=>x==='-'?'<hr>':`<button type="button" class="${x.peligro?'peligro':''}" title="${x.title||''}" onclick="this.closest('details').open=false;${x.onclick}">${x.label}</button>`).join('')
  }</div></details>`;
}
document.addEventListener('click',e=>{ document.querySelectorAll('details.acc-menu[open]').forEach(d=>{ if(!d.contains(e.target)) d.open=false; }); });
// La tabla tiene scroll horizontal: el menú se ubica "fijo" en pantalla para no quedar recortado.
document.addEventListener('toggle',e=>{
  const d=e.target;
  if(!d.classList || !d.classList.contains('acc-menu') || !d.open) return;
  document.querySelectorAll('details.acc-menu[open]').forEach(x=>{ if(x!==d) x.open=false; });
  const r=d.querySelector('summary').getBoundingClientRect(), l=d.querySelector('.acc-menu-lista');
  l.style.position='fixed'; l.style.right=Math.max(8,window.innerWidth-r.right)+'px'; l.style.top=(r.bottom+4)+'px';
  const h=l.offsetHeight;
  if(r.bottom+4+h>window.innerHeight-8) l.style.top=Math.max(8,r.top-4-h)+'px';
},true);
window.addEventListener('scroll',()=>document.querySelectorAll('details.acc-menu[open]').forEach(d=>d.open=false),true);
function _pctLegajoDoc(r){
  const camposObl=['apellido','nombres','dni','cuil','fechaNac','domicilio','telefono','email','tituloHab','cbu'];
  const docsObl=['docTitulo','docDNI','docFoto','docAntecedentes'];
  const docs=docsObl.filter(k=>r[k]).length;
  const pct=Math.round((camposObl.filter(c=>r[c]&&String(r[c]).trim()).length+docs)/(camposObl.length+docsObl.length)*100);
  return {pct,docs};
}
function _nombreDocente(r){ return (r.apellido&&r.nombres)?`${r.apellido}, ${r.nombres}`:(r.nombre||'—'); }
function _filtrarDocentes(buscar,tab){
  let data=DB.docentes;
  const tabFilter={lista:null,altas:'activo',bajas:'baja',renuncias:'renuncia'};
  if(tabFilter[tab]) data=data.filter(d=>d.estado===tabFilter[tab]);
  const q=String(buscar||'').toLowerCase().trim();
  if(q){
    const qd=q.replace(/\D/g,'');
    data=data.filter(d=>[d.nombre,d.apellido,d.nombres,d.materia,d.cargo,d.email].some(x=>String(x||'').toLowerCase().includes(q))
      || (qd && (String(d.dni||'').replace(/\D/g,'').includes(qd) || String(d.cuil||'').replace(/\D/g,'').includes(qd))));
  }
  return data.slice().sort((a,b)=>_nombreDocente(a).localeCompare(_nombreDocente(b),'es'));
}
function _tablaDocentesHTML(buscar,tab){
  const data=_filtrarDocentes(buscar,tab);
  const puedeEditar=currentUser.rol!=='secretario';
  const cols=[
    {key:'nombre',  label:'Docente', render:r=>`<div class="persona-celda"><div class="nom">${_nombreDocente(r)}</div><div class="sub">DNI ${r.dni||'—'}${r.email?` · ${r.email}`:''}</div></div>`},
    {key:'cargo',   label:'Cargo / Materia', render:r=>`<div style="font-size:13px;font-weight:600;color:#334155">${r.cargo||'—'}</div><div style="font-size:11.5px;color:#64748b;max-width:240px">${r.materia||''}</div>`},
    {key:'horas',   label:'Hs', render:r=>`<span style="font-weight:700">${r.horas||'—'}</span>`},
    {key:'otrosCargos', label:'Otros cargos', render:r=>{
      const partes=[];
      const prec=DB.preceptores.find(p=>p.docenteId===r.id&&p.estado==='activo');
      if(prec) partes.push(`<span class="badge badge-teal" title="Preceptor/a">🗂️ Preceptor/a (${prec.turno})</span>`);
      const cargoUser=USUARIOS.find(u=>u.docenteId===r.id&&(u.rol==='secretario'||u.rol==='director')&&u.estado!=='inactivo'&&u.institucionId===currentInstitucionId);
      if(cargoUser) partes.push(`<span class="badge badge-purple" title="${ROL_LABEL[cargoUser.rol]}">${cargoUser.rol==='director'?'🏫':'🗂️'} ${ROL_LABEL[cargoUser.rol]}${cargoUser.turnoCargo?` (${cargoUser.turnoCargo})`:''}</span>`);
      return partes.length?`<div style="display:flex;flex-direction:column;gap:3px;align-items:flex-start">${partes.join('')}</div>`:'<span style="color:#cbd5e1">—</span>';
    }},
    {key:'legajo',  label:'Legajo', render:r=>{
      const {pct,docs}=_pctLegajoDoc(r);
      const color=pct<60?'#991b1b':pct<85?'#854d0e':'#166534';
      return `<div style="min-width:90px" title="Datos y documentación del legajo"><div style="font-size:11px;font-weight:700;color:${color}">${pct}% · Docs ${docs}/4</div><div class="progress-bar-bg" style="height:5px;margin-top:3px"><div class="progress-bar" style="width:${pct}%;background:${color};height:5px"></div></div></div>`;
    }},
    {key:'estado',  label:'Estado', render:r=>badge(r.estado)},
    {key:'acc',     label:'', render:r=>`<div class="acc-fila">
        <button class="btn btn-primary btn-sm" onclick="verLegajoDocente(${r.id})">📋 Legajo</button>
        ${puedeEditar?`<button class="btn btn-ghost btn-sm" onclick="openEditDoc(${r.id})" title="Editar datos">✏️</button>`:''}
        ${menuAcciones(r.estado==='activo'?[
          {label:'🚶 Traslado (FU-01)', title:'Generar FU-01 — Rubro 4.3 Traslados', onclick:`openGenerarFU01Traslado('docente',${r.id})`},
          {label:'🔄 Permuta (FU-01)',  title:'Generar FU-01 — Rubro 4.4 Permutas',  onclick:`openGenerarFU01Permuta('docente',${r.id})`},
          '-',
          {label:'📄 Registrar renuncia', onclick:`openRenunciaDoc(${r.id})`},
          {label:'🚫 Dar de baja', peligro:true, onclick:`openBajaDoc(${r.id})`},
        ]:[
          {label:'🖨️ FU-01 Baja/Cese', title:'Generar FU-01 — Rubro 4.5 Baja o Cese', onclick:`generarFU01BajaCese('docente',${r.id})`},
        ])}
      </div>`},
  ];
  return `<div style="font-size:12px;color:#64748b;margin:0 0 8px">${data.length} docente${data.length!==1?'s':''}${buscar?` para “${String(buscar).replace(/[<>&"]/g,'')}”`:''}</div>
    <div class="table-wrap tabla-compacta">${tableHTML(cols,data,buscar?'Ningún docente coincide con la búsqueda':'No hay docentes en esta categoría')}</div>`;
}
let _docTab='lista';
function renderDocentes(buscar='',tab='lista'){
  _docTab=tab;
  const conteo={lista:DB.docentes.length, altas:DB.docentes.filter(d=>d.estado==='activo').length,
    bajas:DB.docentes.filter(d=>d.estado==='baja').length, renuncias:DB.docentes.filter(d=>d.estado==='renuncia').length};
  const nombresTab={lista:'Todos',altas:'Activos',bajas:'Bajas',renuncias:'Renuncias'};
  const tabsHTML=Object.keys(nombresTab).map(t=>`<button class="tab-btn${tab===t?' active':''}" onclick="navigate_docentes('${t}','')">${nombresTab[t]}<span class="cnt">${conteo[t]}</span></button>`).join('');
  const sinDocs=DB.docentes.filter(d=>d.estado==='activo'&&_pctLegajoDoc(d).docs<4).length;
  const alertaHTML=sinDocs?`<div class="alert-warning" style="margin-bottom:14px">⚠️ <strong>${sinDocs} docente${sinDocs>1?'s':''}</strong> con documentación incompleta.</div>`:'';
  return `${sectionHeader('Gestión de Docentes',`<button class="btn btn-success" onclick="openAltaDoc()">+ Nueva Alta</button>`)}
    <div class="tabs">${tabsHTML}</div>
    ${alertaHTML}
    <input class="search-input" id="buscar-docentes" placeholder="🔍 Buscar por nombre, DNI/CUIL, materia o cargo…" value="${String(buscar).replace(/"/g,'&quot;')}" oninput="filtrarDocentesLista(this.value)">
    <div id="lista-docentes">${_tablaDocentesHTML(buscar,tab)}</div>`;
}
// Al escribir sólo se actualiza la tabla (el buscador no pierde el foco).
function filtrarDocentesLista(q){
  const cont=document.getElementById('lista-docentes');
  if(cont) cont.innerHTML=_tablaDocentesHTML(q,_docTab); else navigate_docentes(_docTab,q);
}
function navigate_docentes(tab,buscar){
  document.querySelector('.main-content').innerHTML=renderDocentes(buscar,tab);
}

function openAltaDoc(){
  showModal('Alta de Docente',`
    ${formGroup('Nombre completo',inputH('f-nombre','text','')+'',true)}
    ${formGroup('DNI',inputH('f-dni','text',''),true)}
    ${formGroup('Email institucional',inputH('f-email','email',''))}
    ${formGroup('Materia',inputH('f-materia','text',''),true)}
    ${formGroup('Cargo',selectH('f-cargo',['Profesor/a Titular','Profesor/a Adjunto','Profesor/a Suplente','Preceptor/a'].map(v=>`<option value="${v}">${v}</option>`).join('')))}
    ${formGroup('Horas cátedra',inputH('f-horas','number',''))}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-success" onclick="saveAltaDoc()">Registrar Alta</button>
    </div>`);
}
function saveAltaDoc(){
  const n=v('f-nombre'),d=v('f-dni'),m=v('f-materia');
  if(!n||!d||!m){alert('Complete los campos obligatorios');return;}
  const dup=buscarDocenteDuplicado(n,d,null);
  if(dup){alert(`Ya existe un docente con el mismo nombre y DNI: ${dup.nombre} (DNI ${dup.dni}). No se puede registrar dos veces.`);return;}
  DB.docentes.push({id:uid(),nombre:n,dni:d,email:v('f-email'),materia:m,cargo:v('f-cargo'),horas:parseInt(v('f-horas'))||0,estado:'activo',fechaIngreso:new Date().toISOString().split('T')[0]});
  closeModal();navigate('docentes');
}
function openEditDoc(id){
  const d=DB.docentes.find(x=>x.id===id);
  showModal('Editar Docente',`
    ${formGroup('Nombre',inputH('f-nombre','text',d.nombre))}
    ${formGroup('DNI',inputH('f-dni','text',d.dni))}
    ${formGroup('Email',inputH('f-email','email',d.email))}
    ${formGroup('Materia',inputH('f-materia','text',d.materia))}
    ${formGroup('Horas',inputH('f-horas','number',d.horas))}
    ${formGroup('Estado',selectH('f-estado',['activo','licencia','baja','renuncia'].map(e=>`<option value="${e}"${e===d.estado?' selected':''}>${e}</option>`).join('')))}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-primary" onclick="saveEditDoc(${id})">Guardar</button>
    </div>`);
}
function saveEditDoc(id){
  const idx=DB.docentes.findIndex(x=>x.id===id);
  const dup=buscarDocenteDuplicado(v('f-nombre'),v('f-dni'),id);
  if(dup){alert(`Ya existe otro docente con el mismo nombre y DNI: ${dup.nombre} (DNI ${dup.dni}).`);return;}
  DB.docentes[idx]={...DB.docentes[idx],nombre:v('f-nombre'),dni:v('f-dni'),email:v('f-email'),materia:v('f-materia'),horas:parseInt(v('f-horas'))||0,estado:v('f-estado')};
  closeModal();navigate('docentes');
}
function openBajaDoc(id){
  const d=DB.docentes.find(x=>x.id===id);
  showModal('Registrar Baja',`
    <div class="alert-danger">⚠️ Se dará de baja a <strong>${d.nombre}</strong>. Esta acción cambiará su estado a BAJA.</div>
    ${formGroup('Motivo de la baja',inputH('f-motivo','text',''),true)}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-danger" onclick="confirmBaja(${id})">Confirmar Baja</button>
    </div>`);
}
function confirmBaja(id){
  if(!v('f-motivo')){alert('Ingrese un motivo');return;}
  const doc=DB.docentes.find(x=>x.id===id);
  DB.docentes.find(x=>x.id===id).estado='baja';
  registrarHistorial(doc,'BAJA',v('f-motivo'));
  crearNotificacion(id,'baja_docente',
    'Movimiento de personal — Baja',
    `Se registró tu baja del plantel docente${v('f-motivo')?' por: '+v('f-motivo'):''}. Fecha: ${fmtDate(new Date().toISOString().split('T')[0])}. Para consultas contactá a la secretaría.`
  );
  closeModal();navigate('docentes');
}
function openRenunciaDoc(id){
  const d=DB.docentes.find(x=>x.id===id);
  showModal('Registrar Renuncia',`
    <div class="alert-warning">Se registrará la renuncia de <strong>${d.nombre}</strong>.</div>
    ${formGroup('Fecha de presentación',inputH('f-fecha','date',''))}
    ${formGroup('Motivo (opcional)',inputH('f-motivo','text',''))}
    <div class="form-actions">
      <button class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-warning" onclick="confirmRenuncia(${id})">Registrar Renuncia</button>
    </div>`);
}
function confirmRenuncia(id){
  const doc=DB.docentes.find(x=>x.id===id);
  doc.estado='renuncia';
  registrarHistorial(doc,'RENUNCIA',`${v('f-fecha')?'Fecha: '+fmtDate(v('f-fecha'))+'. ':''}${v('f-motivo')||''}`);
  crearNotificacion(id,'baja_docente',
    'Renuncia registrada',
    `Tu renuncia fue registrada formalmente${v('f-fecha')?' con fecha '+fmtDate(v('f-fecha')):''}.${v('f-motivo')?' Motivo: '+v('f-motivo'):''} Cualquier consulta dirigite a la secretaría.`
  );
  closeModal();navigate('docentes');
}

