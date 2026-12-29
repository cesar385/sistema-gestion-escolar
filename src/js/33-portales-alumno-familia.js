// ═════════════════════════════════════════════════════════════════════
// PORTALES ALUMNO Y FAMILIA (rediseño)
// ═════════════════════════════════════════════════════════════════════
let ptF={};
const PT_MESES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const PT_CARD='background:#fff;border-radius:14px;box-shadow:0 1px 6px rgba(0,0,0,.07);padding:18px;';
// ── Portales por institución y rol ─────────────────────────────────────────
// Una misma persona puede tener distinto rol en cada institución (p. ej.
// Director/a en una y Secretario/a o Docente en otra). El rol de cada
// institución sale de su cuenta y de sus designaciones activas allí.
function sgeCuentaBase(){ return (_sgeCuentaActual&&_sgeCuentaActual.tipo==='usuario')?_sgeCuentaActual.cuenta:null; }
function sgeRolDeDesignaciones(D,docId){
  const des=((D&&D.designaciones)||[]).filter(x=>x.docenteId===docId&&['activa','licencia'].includes(x.estado)&&!(x.hasta&&x.hasta<new Date().toISOString().slice(0,10)));
  const txt=des.map(x=>{ const pl=((D.plazas)||[]).find(p=>p.id===x.plazaId)||{}; return crdNorm((x.cargo||'')+' '+(pl.materia||'')+' '+(pl.cargo||'')); }).join(' | ');
  if(/director|rector|regente/.test(txt)) return 'director';
  if(/secretari/.test(txt)) return 'secretario';
  if(/preceptor/.test(txt)) return 'preceptor';
  return des.length?'docente':null;
}
function sgePortalesDe(base){
  if(!base) return [];
  const out=[], vistos=new Set();
  const add=(p)=>{ const k=p.rol+'|'+p.institucionId; if(vistos.has(k)) return; vistos.add(k); out.push(p); };
  if(base.institucionId!=null) add({rol:base.rol,institucionId:base.institucionId,docenteId:base.docenteId,preceptorId:base.preceptorId,base:true});
  if(['docente','director','secretario','vicedirector'].includes(base.rol)){
    docenteInstituciones(base).forEach(v=>{ if(v.institucionId==null||v.docenteId==null) return;
      const D=INST_DATA[v.institucionId]; if(!D) return;
      const rol=sgeRolDeDesignaciones(D,v.docenteId)||(v.institucionId===base.institucionId?null:'docente'); if(!rol) return;
      if(v.institucionId===base.institucionId&&rol===base.rol) return;
      add({rol,institucionId:v.institucionId,docenteId:v.docenteId});
    });
  }
  return out;
}
function sgeNombreInst(id){ const i=(INSTITUCIONES||[]).find(x=>String(x.id)===String(id)); return i?i.nombre:'—'; }
function sgePortalActual(){ return {rol:currentUser&&currentUser.rol,institucionId:currentUser&&currentUser.institucionId}; }
function sgePortalesModal(){
  const base=sgeCuentaBase(); const L=sgePortalesDe(base); if(L.length<2) return;
  const act=sgePortalActual();
  const card=(p,i)=>{ const on=p.rol===act.rol&&String(p.institucionId)===String(act.institucionId)&&!ptFam(); const c=SIDEBAR_COLOR[p.rol]||'#1a3a5c';
    return `<button onclick="sgeCambiarPortal(${i})" style="display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:${on?c:'#fff'};color:${on?'#fff':'#1e293b'};border:2px solid ${c};border-radius:12px;padding:12px 14px;margin-bottom:8px;cursor:pointer;font-family:inherit">
      <span style="font-size:22px">${{director:'🏫',secretario:'🗂️',docente:'👩‍🏫',preceptor:'🧭'}[p.rol]||'👤'}</span>
      <span style="flex:1"><span style="display:block;font-weight:900;font-size:14px">${ROL_LABEL[p.rol]||p.rol}</span><span style="display:block;font-size:12.5px;opacity:.85">${crdEsc(sgeNombreInst(p.institucionId))}</span></span>${on?'<span style="font-size:11px;font-weight:800">● Actual</span>':''}</button>`; };
  const fam=ptRolesConHijos().includes(base.rol)?`<button onclick="closeModal();if(!ptFam())ptToggleFamilia()" style="display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:${ptFam()?ROL_COLOR.padre:'#fff'};color:${ptFam()?'#fff':'#1e293b'};border:2px solid ${ROL_COLOR.padre};border-radius:12px;padding:12px 14px;cursor:pointer;font-family:inherit"><span style="font-size:22px">👨‍👩‍👧</span><span style="flex:1"><span style="display:block;font-weight:900;font-size:14px">Portal Familia</span><span style="display:block;font-size:12.5px;opacity:.85">Seguimiento de tus hijos/as</span></span></button>`:'';
  showModal('Elegí el portal',`<div style="font-size:12.5px;color:#475569;margin-bottom:12px">Tenés distintos roles según la institución. Elegí con cuál querés trabajar.</div>${L.map(card).join('')}${fam}`);
}
function sgeCambiarPortal(i){
  const base=sgeCuentaBase(); const p=sgePortalesDe(base)[i]; if(!p) return;
  ptFamUid=null; padreHijoSel=null;
  if(p.base) currentUser=base;
  else currentUser=Object.assign({},base,{rol:p.rol,institucionId:p.institucionId,docenteId:p.docenteId!=null?p.docenteId:base.docenteId,preceptorId:p.preceptorId||null,_portal:true});
  currentInstitucionId=p.institucionId;
  if(!INST_DATA[p.institucionId]) INST_DATA[p.institucionId]=createEmptyInstData();
  DB=INST_DATA[p.institucionId];
  try{ closeModal(); }catch(e){}
  try{ const vb=document.getElementById('btn-volver-panel'); if(vb) vb.remove(); }catch(e){}
  renderTopbar(); currentSection=null; renderApp();
  showToast(`🔄 Portal ${ROL_LABEL[p.rol]||p.rol} — ${sgeNombreInst(p.institucionId)}`);
}
function sgeBotonPortales(){
  const out=document.getElementById('topbar-portales'); const base=sgeCuentaBase();
  const ok=base&&sgePortalesDe(base).length>1;
  if(!ok){ if(out) out.remove(); return; }
  // Con varios portales, Portal Familia se elige desde «Cambiar portal» y no se repite arriba.
  const fam=document.getElementById('topbar-familia'); if(fam) fam.remove();
  let b=out; if(!b){ b=document.createElement('button'); b.id='topbar-portales'; b.className='btn btn-ghost btn-sm'; b.style.marginRight='8px'; b.onclick=sgePortalesModal;
    const ref=document.querySelector('.btn-logout'); if(ref&&ref.parentElement) ref.parentElement.insertBefore(b,ref); }
  b.textContent='🔄 Cambiar portal';
}
let ptFamUid=null; // id del usuario (docente, preceptor, etc.) que está mirando el Portal Familia
function ptFam(){ return !!currentUser&&(currentUser.rol==='padre'||ptFamUid===currentUser.id); }
function ptRC(){ return ptFam()?ROL_COLOR.padre:(ROL_COLOR[currentUser&&currentUser.rol]||'#3a1a5c'); }
function ptRolesConHijos(){ return ['docente','preceptor','director','secretario']; }
function ptToggleFamilia(){
  if(!currentUser) return;
  ptFamUid=(ptFamUid===currentUser.id)?null:currentUser.id; padreHijoSel=null;
  renderTopbar(); renderApp();
}
function ptBotonFamilia(){
  const out=document.getElementById('topbar-familia'); const ok=currentUser&&ptRolesConHijos().includes(currentUser.rol);
  if(!ok){ if(out) out.remove(); return; }
  let b=out; if(!b){ b=document.createElement('button'); b.id='topbar-familia'; b.className='btn btn-ghost btn-sm'; b.style.marginRight='8px'; b.onclick=ptToggleFamilia; const lo=document.querySelector('.btn-logout'); lo.parentNode.insertBefore(b,lo); }
  const n=(currentUser.hijoIds||[]).length;
  b.textContent=ptFamUid===currentUser.id?'↩ Volver a mi portal':'👨‍👩‍👧 Portal Familia'+(n?' ('+n+')':'');
}
function ptSet(k,v){ ptF[k]=v; navigate(currentSection); }
function ptColNota(n){ return n==null||n===''?'#94a3b8':n>=7?'#166534':n>=6?'#a16207':'#b91c1c'; }
function ptBgNota(n){ return n==null||n===''?'#f1f5f9':n>=7?'#dcfce7':n>=6?'#fef9c3':'#fee2e2'; }
function ptFechaCorta(f){ const p=String(f||'').split('-'); return p.length===3?p[2]+'/'+p[1]:'—'; }

function ptDocenteDe(al,materia){
  try{
    const d=DB.designaciones.find(x=>x.materia===materia&&x.estado==='activa'&&x.curso&&(x.curso===al.curso||String(x.curso).replace(/\s/g,'').toLowerCase().includes(String(al.curso).replace(/\s/g,'').toLowerCase())));
    if(!d) return '';
    const doc=DB.docentes.find(x=>x.id===d.docenteId); return doc?doc.nombre:'';
  }catch(e){ return ''; }
}
function ptStats(al){
  const mats=[...new Set(DB.notas.filter(n=>n.alumnoId===al.id&&!n.cicloAnterior).map(n=>n.materia))].sort((a,b)=>a.localeCompare(b));
  const materias=mats.map(m=>{ const p=luaPromedio(al,m); const nt=p.ns.filter(n=>n&&n.nota).length;
    const estado=!nt?'Sin notas':(p.finalN<6?'En riesgo':(nt<3?'En curso':'Aprobada'));
    return {m,p,nt,estado,docente:ptDocenteDe(al,m)}; });
  const con=materias.filter(x=>x.p.finalN!=null);
  const prom=con.length?con.reduce((s,x)=>s+x.p.finalN,0)/con.length:null;
  const asist=DB.asistencias.filter(a=>a.alumnoId===al.id).sort((a,b)=>b.fecha.localeCompare(a.fecha));
  const dias=new Set(asist.map(a=>a.fecha)).size;
  const faltas=asist.filter(a=>a.estado==='ausente').reduce((s,a)=>s+(a.cantidad!=null?a.cantidad:1),0);
  const tard=asist.filter(a=>a.estado==='tardanza').length;
  const pres=asist.filter(a=>a.estado==='presente').length;
  const pct=dias?Math.max(0,Math.round((1-faltas/dias)*100)):100;
  const just=DB.justificaciones.filter(j=>j.alumnoId===al.id);
  return {materias,prom,asist,dias,faltas,tard,pres,pct,just,riesgo:materias.filter(x=>x.estado==='En riesgo')};
}
function ptComunicados(al){
  return (DB.comunicados||[]).filter(c=>!c.curso||c.curso===al.curso||c.curso==='Todos').sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)));
}
function ptHero(al,rc,sub){
  const ap=luaApeNom(al), c=DB.cursos.find(x=>x.nombre===al.curso)||{}; const inst=getInstUser();
  return `<div style="background:linear-gradient(135deg,${rc},${rc}cc);border-radius:16px;padding:22px 24px;color:#fff;display:flex;gap:18px;align-items:center;flex-wrap:wrap;margin-bottom:18px;box-shadow:0 4px 14px ${rc}44">
    <div style="width:64px;height:64px;border-radius:18px;background:rgba(255,255,255,.2);display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:900">${luaEsc((ap.nom||al.nombre||'?')[0])}${luaEsc((ap.ape||'')[0]||'')}</div>
    <div style="flex:1;min-width:220px">
      <div style="font-size:12px;opacity:.8;font-weight:700;letter-spacing:.6px;text-transform:uppercase">${sub}</div>
      <div style="font-size:23px;font-weight:900;margin:2px 0">${luaEsc(ap.ape)}, ${luaEsc(ap.nom)}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:12.5px;margin-top:6px">
        <span style="background:rgba(255,255,255,.18);border-radius:20px;padding:3px 11px">🎓 ${luaEsc(al.curso||'—')}${c.turno?' · '+luaEsc(c.turno):''}</span>
        <span style="background:rgba(255,255,255,.18);border-radius:20px;padding:3px 11px">🪪 DNI ${luaEsc(al.dni||'—')}</span>
        ${inst?`<span style="background:rgba(255,255,255,.18);border-radius:20px;padding:3px 11px">🏫 ${luaEsc(inst.nombre)}</span>`:''}
        <span style="background:rgba(255,255,255,.18);border-radius:20px;padding:3px 11px">Ciclo ${luaAnio()}</span>
      </div></div></div>`;
}
function ptKpi(icon,label,value,sub,color){
  return `<div style="${PT_CARD}border-top:4px solid ${color};display:flex;gap:12px;align-items:center"><div style="font-size:28px">${icon}</div>
    <div><div style="font-size:11px;color:#64748b;font-weight:700;text-transform:uppercase;letter-spacing:.4px">${label}</div>
    <div style="font-size:26px;font-weight:900;color:${color};line-height:1.15">${value}</div>${sub?`<div style="font-size:11.5px;color:#94a3b8">${sub}</div>`:''}</div></div>`;
}
function ptKpis(st){
  const asC=st.pct<75?'#b91c1c':st.pct<85?'#a16207':'#166534';
  return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin-bottom:18px">
    ${ptKpi('📊','Promedio general',st.prom==null?'—':st.prom.toFixed(2),st.materias.length+' materias',ptColNota(st.prom))}
    ${ptKpi('✅','Asistencia',st.pct+'%',st.dias+' días registrados',asC)}
    ${ptKpi('📅','Inasistencias',String(st.faltas).replace('.',','),'Tardanzas: '+st.tard,st.faltas>=20?'#b91c1c':st.faltas>=12?'#a16207':'#334155')}
    ${ptKpi('⚠️','Materias en riesgo',st.riesgo.length,st.riesgo.length?st.riesgo.map(x=>luaEsc(x.m)).join(', '):'Todo al día',st.riesgo.length?'#b91c1c':'#166534')}
  </div>`;
}
function ptAlertas(al,st,esFamilia){
  const a=[]; const quien=esFamilia?luaEsc(al.nombres||al.nombre):'vos';
  if(st.riesgo.length) a.push(['err',`📉 Promedio menor a 6 en: <strong>${st.riesgo.map(x=>luaEsc(x.m)).join(', ')}</strong>. Conviene reforzar${esFamilia?' y consultar con los docentes':' y consultar a tus docentes'}.`]);
  if(st.faltas>=20) a.push(['err',`🚨 ${quien==='vos'?'Tenés':'Registra'} <strong>${String(st.faltas).replace('.',',')}</strong> inasistencias. El límite de referencia es 25.`]);
  else if(st.faltas>=12) a.push(['warn',`⚠️ Llevás <strong>${String(st.faltas).replace('.',',')}</strong> inasistencias acumuladas (referencia: 25).`.replace('Llevás',esFamilia?'Lleva':'Llevás')]);
  const pend=st.just.filter(j=>j.estado==='pendiente').length; if(pend) a.push(['warn',`📄 Hay <strong>${pend}</strong> justificación${pend>1?'es':''} pendiente${pend>1?'s':''} de revisión del preceptor.`]);
  const sinJ=st.asist.filter(x=>x.estado==='ausente'&&!x.justificada&&!st.just.some(j=>j.fecha===x.fecha)).length;
  if(sinJ) a.push(['info',`ℹ️ ${sinJ} inasistencia${sinJ>1?'s':''} sin justificar.${esFamilia?' Podés cargar la justificación desde <a href="#" onclick="navigate(\'asistencia\');return false">Asistencia</a>.':''}`]);
  return a.length?a.map(([t,x])=>luaNota(x,t==='err'?'err':t==='warn'?'warn':'')).join(''):luaNota('🎉 Todo en orden: sin alertas académicas ni de asistencia.');
}
function ptNotaChip(n,lbl){
  const v=n&&n.nota?n.nota:null;
  return `<div style="text-align:center;min-width:52px"><div style="font-size:10px;color:#94a3b8;font-weight:700;margin-bottom:3px">${lbl}</div>
    <div style="background:${ptBgNota(v)};color:${ptColNota(v)};border-radius:9px;padding:6px 0;font-size:17px;font-weight:900">${v||(n&&n.ausente?'Aus':'·')}</div></div>`;
}
function ptMateriaCard(x,rc){
  const p=x.p, bar=p.finalN!=null?Math.round(p.finalN*10):0;
  const eb=x.estado==='En riesgo'?'#fee2e2;color:#991b1b':x.estado==='Aprobada'?'#dcfce7;color:#166534':x.estado==='En curso'?'#dbeafe;color:#1e40af':'#f1f5f9;color:#64748b';
  const obs=p.ns.filter(n=>n&&n.obs).map(n=>`<div style="font-size:12px;color:#475569;margin-top:6px"><strong>${n.bimestre}° trim.:</strong> ${luaEsc(n.obs)}</div>`).join('');
  return `<div style="${PT_CARD}margin-bottom:12px;border-left:5px solid ${p.finalN==null?'#cbd5e1':ptColNota(p.finalN)}">
    <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:flex-start">
      <div><div style="font-size:16px;font-weight:800;color:#1e293b">${luaEsc(x.m)}</div>${x.docente?`<div style="font-size:12px;color:#64748b">👩‍🏫 ${luaEsc(x.docente)}</div>`:''}</div>
      <span style="background:${eb};border-radius:20px;padding:3px 12px;font-size:11.5px;font-weight:800">${x.estado}</span></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:12px">
      ${ptNotaChip(p.ns[0],'1° TRIM')}${ptNotaChip(p.ns[1],'2° TRIM')}${ptNotaChip(p.ns[2],'3° TRIM')}
      ${(p.dic||p.mar)?ptNotaChip(p.dic,'DIC.')+ptNotaChip(p.mar,'MARZO'):''}
      <div style="flex:1;min-width:140px;margin-left:8px"><div style="display:flex;justify-content:space-between;font-size:11px;color:#64748b;font-weight:700;margin-bottom:4px"><span>PROMEDIO</span><span style="color:${ptColNota(p.finalN)};font-size:15px;font-weight:900">${p.finalN==null?'—':p.finalN.toFixed(2)}</span></div>
      <div style="height:8px;background:#e2e8f0;border-radius:6px;overflow:hidden"><div style="height:100%;width:${bar}%;background:${ptColNota(p.finalN)}"></div></div></div>
    </div>${obs}</div>`;
}
function ptComunicadosHTML(al,limit){
  const l=ptComunicados(al).slice(0,limit||50);
  if(!l.length) return '<div class="empty-msg">Sin comunicados.</div>';
  return l.map(c=>`<div style="${PT_CARD}margin-bottom:10px;padding:14px 16px;border-left:4px solid #0e7490">
    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><strong style="color:#1e293b">📢 ${luaEsc(c.asunto)}</strong><span style="font-size:11.5px;color:#94a3b8">${fmtDate(c.fecha)}${c.curso?' · '+luaEsc(c.curso):''}</span></div>
    <div style="font-size:13.5px;color:#475569;margin-top:6px;line-height:1.5">${luaEsc(c.texto)}</div></div>`).join('');
}
function ptInicio(al,esFamilia,rc){
  const st=ptStats(al);
  const mats=st.materias.length?st.materias.map(x=>`<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:13.5px">
     <div style="flex:1;font-weight:600;color:#334155">${luaEsc(x.m)}</div>
     <div style="width:90px;height:7px;background:#e2e8f0;border-radius:5px;overflow:hidden"><div style="height:100%;width:${x.p.finalN?Math.round(x.p.finalN*10):0}%;background:${ptColNota(x.p.finalN)}"></div></div>
     <div style="width:38px;text-align:right;font-weight:900;color:${ptColNota(x.p.finalN)}">${x.p.finalN==null?'—':x.p.finalN.toFixed(1)}</div></div>`).join(''):'<div class="empty-msg">Sin calificaciones.</div>';
  return ptHero(al,rc,esFamilia?'Portal Familia — hijo/a':'Mi portal')+ptKpis(st)+ptAlertas(al,st,esFamilia)
   +`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px">
     <div style="${PT_CARD}"><div style="font-weight:800;color:${rc};margin-bottom:6px">📚 Rendimiento por materia</div>${mats}
       <button class="btn btn-ghost btn-sm" style="margin-top:12px" onclick="navigate('notas')">Ver detalle de notas →</button></div>
     <div><div style="font-weight:800;color:${rc};margin:0 0 10px">📢 Últimos comunicados</div>${ptComunicadosHTML(al,3)}
       <button class="btn btn-ghost btn-sm" onclick="navigate('comunicados')">Ver todos →</button></div></div>
   <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px">
     <button class="btn btn-primary btn-sm" onclick="navigate('libreta')">📒 Libreta</button>
     <button class="btn btn-ghost btn-sm" onclick="navigate('asistencia')">✅ Asistencia</button>
     <button class="btn btn-ghost btn-sm" onclick="ptConstancia(${al.id})">🖨️ Constancia de alumno regular</button></div>`;
}
function ptNotas(al,esFamilia){
  const st=ptStats(al), rc=ptRC();
  const sum=`<div style="${PT_CARD}margin-bottom:16px;display:flex;gap:22px;flex-wrap:wrap;align-items:center">
    <div><div style="font-size:11px;color:#64748b;font-weight:700">PROMEDIO GENERAL</div><div style="font-size:34px;font-weight:900;color:${ptColNota(st.prom)}">${st.prom==null?'—':st.prom.toFixed(2)}</div></div>
    <div style="font-size:13px;color:#475569;line-height:1.7"><span style="color:#166534;font-weight:800">● 7 a 10</span> muy bueno · <span style="color:#a16207;font-weight:800">● 6</span> aprobado · <span style="color:#b91c1c;font-weight:800">● menor a 6</span> en riesgo<br>Las notas las carga cada docente en su materia y se reflejan acá y en la libreta.</div></div>`;
  return sectionHeader(esFamilia?'Notas de '+luaEsc(al.nombres||al.nombre):'Mis Notas')+sum
   +(st.materias.length?st.materias.map(x=>ptMateriaCard(x,rc)).join(''):'<div class="table-wrap"><div class="empty-msg">Todavía no hay notas cargadas.</div></div>');
}
function ptLibreta(al,esFamilia){
  luaEnsure(DB);
  return sectionHeader(esFamilia?'Libreta de '+luaEsc(al.nombres||al.nombre):'Mi Libreta',
     `<button class="btn btn-primary btn-sm" onclick="luaLibretaVer([${al.id}])">🖨️ Ver / imprimir libreta</button>`)
   +luaNota('Esta es la libreta oficial con los trimestres, diciembre, marzo, inasistencias y observaciones. Usá <strong>Ver / imprimir</strong> para imprimirla o guardarla.')
   +`<style>${LUA_LIB_CSS}</style><div style="${PT_CARD}overflow-x:auto">${luaLibretaHTML(al)}</div>`;
}
// Calendario mensual de asistencia
function ptCalendario(al,st){
  const y=luaAnio(); let mes=ptF.mes||((st.asist[0]&&st.asist[0].fecha)||luaHoy()).slice(0,7); const [yy,mm]=mes.split('-').map(Number);
  const map={}; st.asist.forEach(a=>{ map[a.fecha]=a; });
  const jus=new Set(st.just.filter(j=>j.estado!=='rechazada').map(j=>j.fecha));
  const first=new Date(yy,mm-1,1), dim=new Date(yy,mm,0).getDate(); const off=(first.getDay()+6)%7;
  const prev=new Date(yy,mm-2,1), next=new Date(yy,mm,1); const k=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
  let cells=''; for(let i=0;i<off;i++) cells+='<div></div>';
  for(let d=1;d<=dim;d++){
    const f=mes+'-'+String(d).padStart(2,'0'), a=map[f], wd=(off+d-1)%7>=5;
    let bg='#f8fafc',col='#cbd5e1',tt='';
    if(a){ if(a.estado==='presente'){bg='#dcfce7';col='#166534';tt='Presente';} else if(a.estado==='tardanza'){bg='#fef3c7';col='#92400e';tt='Tardanza';} else {const j=a.justificada||jus.has(f); bg=j?'#dbeafe':'#fee2e2'; col=j?'#1e40af':'#991b1b'; tt=(a.cantidad===0.5?'Media falta':'Ausente')+(j?' (justificada)':'');} }
    else if(!wd) col='#94a3b8';
    cells+=`<div title="${tt}" style="aspect-ratio:1.25;border-radius:9px;background:${wd&&!a?'transparent':bg};color:${col};display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:800;font-size:13px">${d}${a?`<span style="font-size:9px;font-weight:700">${a.estado==='presente'?'P':a.estado==='tardanza'?'T':(a.cantidad===0.5?'½':'A')}</span>`:''}</div>`;
  }
  return `<div style="${PT_CARD}margin-bottom:16px"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
    <button class="btn btn-ghost btn-sm" onclick="ptSet('mes','${k(prev)}')">‹</button><strong style="color:#1e293b">${PT_MESES[mm-1]} ${yy}</strong><button class="btn btn-ghost btn-sm" onclick="ptSet('mes','${k(next)}')">›</button></div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:5px;text-align:center;font-size:11px;color:#94a3b8;font-weight:700;margin-bottom:5px">${['L','M','M','J','V','S','D'].map(x=>`<div>${x}</div>`).join('')}</div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:5px">${cells}</div>
    <div style="display:flex;gap:12px;flex-wrap:wrap;font-size:11.5px;color:#64748b;margin-top:12px"><span>🟩 Presente</span><span>🟨 Tardanza</span><span>🟥 Ausente</span><span>🟦 Justificada</span></div></div>`;
}
function ptAsistencia(al,esFamilia){
  const st=ptStats(al), rc=ptRC();
  const faltas=st.asist.filter(a=>a.estado!=='presente');
  const jDe=f=>st.just.find(j=>j.fecha===f);
  const rows=faltas.map(a=>{ const j=jDe(a.fecha); const est=a.justificada||(j&&j.estado==='aprobada')?'<span class="badge badge-green">Justificada</span>':j&&j.estado==='pendiente'?'<span class="badge badge-yellow">Justificación en revisión</span>':j&&j.estado==='rechazada'?'<span class="badge badge-red">Justificación rechazada</span>':'<span class="badge badge-red">Sin justificar</span>';
    const btn=esFamilia&&a.estado==='ausente'&&!a.justificada&&!j?`<button class="btn btn-ghost btn-sm" onclick="ptJustificar(${al.id},'${a.fecha}')">Justificar</button>`:'';
    return `<tr><td>${fmtDate(a.fecha)}</td><td>${a.estado==='tardanza'?'⏰ Tardanza':(a.cantidad===0.5?'½ Falta':'❌ Ausente')}</td><td>${est}</td><td>${btn}</td></tr>`; }).join('');
  return sectionHeader(esFamilia?'Asistencia de '+luaEsc(al.nombres||al.nombre):'Mi Asistencia',esFamilia?`<button class="btn btn-primary btn-sm" onclick="ptJustificar(${al.id})">📄 Justificar inasistencia</button>`:'')
   +`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:14px;margin-bottom:16px">
      ${ptKpi('✅','Presentes',st.pres,st.pct+'% de asistencia','#166534')}${ptKpi('❌','Faltas',String(st.faltas).replace('.',','),'Referencia: 25','#b91c1c')}${ptKpi('⏰','Tardanzas',st.tard,'','#a16207')}${ptKpi('📄','Justificaciones',st.just.length,st.just.filter(j=>j.estado==='pendiente').length+' pendientes','#1e40af')}</div>`
   +`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px"><div>${ptCalendario(al,st)}</div>
     <div style="${PT_CARD}"><div style="font-weight:800;color:${rc};margin-bottom:10px">Inasistencias y tardanzas</div>
     ${rows?`<div style="overflow-x:auto;max-height:430px;overflow-y:auto"><table><thead><tr><th>Fecha</th><th>Tipo</th><th>Estado</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`:'<div class="empty-msg">Sin inasistencias. ¡Muy bien!</div>'}</div></div>`;
}
function ptJustificar(alId,fecha){
  const al=DB.alumnos.find(a=>a.id===alId); if(!al) return;
  const st=ptStats(al); const opts=st.asist.filter(a=>a.estado==='ausente'&&!a.justificada&&!st.just.some(j=>j.fecha===a.fecha)).map(a=>a.fecha);
  if(fecha&&!opts.includes(fecha)) opts.unshift(fecha);
  showModal('Justificar inasistencia — '+luaEsc(al.nombre),`
    ${luaNota('El pedido llega al preceptor/a del curso, que lo aprueba o lo rechaza. Podés consultar el estado en <strong>Asistencia</strong>.')}
    <div class="form-grid-2">
     ${formGroup('Fecha de la inasistencia',`<select class="form-input" id="pt-j-fecha">${opts.length?opts.map(f=>`<option value="${f}"${f===fecha?' selected':''}>${fmtDate(f)}</option>`).join(''):`<option value="">— Sin inasistencias pendientes —</option>`}</select>`,true)}
     ${formGroup('Tipo',`<select class="form-input" id="pt-j-tipo">${['Médica','Particular','Familiar','Otra'].map(t=>`<option>${t}</option>`).join('')}</select>`,true)}</div>
    ${formGroup('Motivo',`<textarea class="form-input" id="pt-j-motivo" rows="3" placeholder="Ej.: turno médico, certificado en secretaría…"></textarea>`,true)}
    <div style="display:flex;gap:8px;margin-top:10px"><button class="btn btn-success" onclick="ptJustificarGuardar(${alId})">Enviar</button><button class="btn btn-ghost" onclick="closeModal()">Cancelar</button></div>`);
}
function ptJustificarGuardar(alId){
  const f=luaGet('pt-j-fecha'), t=luaGet('pt-j-tipo'), m=luaGet('pt-j-motivo').trim();
  if(!f||!m){ showToast('Elegí la fecha y escribí el motivo.','#991b1b'); return; }
  DB.justificaciones.push({id:uid(),alumnoId:alId,fecha:f,motivo:m,tipo:t,estado:'pendiente',obs:'',origen:'Familia',solicitante:currentUser.nombre});
  guardarEstado(); showToast('✅ Justificación enviada al preceptor.'); closeModal(); navigate('asistencia');
}
function ptComunicadosPag(al){
  return sectionHeader('Comunicados')+ptComunicadosHTML(al);
}
function ptConstancia(id){ try{ luaEnsure(DB); luaCertificado(id,'regular'); }catch(e){ showToast('No se pudo generar la constancia.','#991b1b'); } }
function ptDatos(al,esFamilia){
  const rc=ptRC();
  const bloque=(t,rows)=>`<div style="${PT_CARD}margin-bottom:14px"><div style="font-weight:800;color:${rc};margin-bottom:6px">${t}</div>${rows.map(([k,v])=>`<div style="display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid #f1f5f9;font-size:14px"><span style="color:#94a3b8;font-weight:600;font-size:12px">${k}</span><span style="color:#334155;font-weight:600;text-align:right">${luaEsc(v||'—')}</span></div>`).join('')}</div>`;
  const ap=luaApeNom(al);
  return sectionHeader(esFamilia?'Datos del alumno/a':'Mis Datos',`<button class="btn btn-ghost btn-sm" onclick="ptConstancia(${al.id})">🖨️ Constancia de alumno regular</button>`)
   +`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:14px">`
   +bloque('👤 Datos personales',[['Apellido',ap.ape],['Nombre',ap.nom],['DNI',al.dni],['CUIL',al.cuil],['Fecha de nacimiento',fmtDate(al.fechaNac)],['Lugar de nacimiento',al.lugarNac],['Nacionalidad',al.nacionalidad]])
   +bloque('🏫 Escolaridad',[['Curso',al.curso],['Estado',al.estado],['Ciclo lectivo',String(luaAnio())]])
   +bloque('📞 Contacto',[['Domicilio',al.domicilio],['Teléfono',al.telefono],['Email',al.email]])
   +bloque('👪 Familia',[['Padre',al.padre],['Madre',al.madre],['Tutor',al.tutor],['Tel. tutor',al.telTutor]])
   +`</div>`+(esFamilia?`<button class="btn btn-primary" onclick="solicitarCambioAlumno(${al.id})">✏️ Solicitar cambio de datos</button>${solMisSolicitudesHTML(al.id)}`:`<button class="btn btn-primary" onclick="navigate('mi-legajo')">📋 Ver mi legajo completo</button>`);
}

// ── PORTAL ALUMNO ───────────────────────────────────────────────────
function renderAlumno(sec){
  currentSection=sec; ptF=ptF||{};
  const al=DB.alumnos.find(a=>a.id===currentUser.alumnoId);
  if(!al){document.getElementById('app-body').innerHTML='<div style="padding:40px;text-align:center;color:#ef4444">Alumno no encontrado</div>';return;}
  const rc=ptRC(), nCom=ptComunicados(al).length;
  const items=[
    {id:'inicio',icon:'🏠',label:'Inicio',grupo:'general'},
    {id:'libreta',icon:'📒',label:'Mi Libreta',grupo:'academico'},
    {id:'notas',icon:'📝',label:'Mis Notas',grupo:'academico'},
    {id:'asistencia',icon:'✅',label:'Mi Asistencia',grupo:'academico'},
    {id:'comunicados',icon:'📢',label:'Comunicados'+(nCom?` <span style="background:rgba(255,255,255,.25);border-radius:10px;padding:0 7px;font-size:11px">${nCom}</span>`:''),grupo:'academico'},
    {id:'datos',icon:'👤',label:'Mis Datos',grupo:'personal'},
    {id:'familia',icon:'👪',label:'Mi Familia',grupo:'personal'},
    {id:'mi-legajo',icon:'📋',label:'Mi Legajo',grupo:'personal'},
  ];
  if(sec==='mis-notas') sec=currentSection='notas'; if(sec==='mi-asist') sec=currentSection='asistencia'; if(sec==='mis-datos') sec=currentSection='datos';
  const top=`<div class="sidebar-label">Portal Alumno</div><div class="sidebar-title">${luaEsc(al.nombre)}</div><div class="sidebar-sub">Curso: ${luaEsc(al.curso)}</div>${instChip(getInstUser())}`;
  const sidebar=buildSidebar(rc,top,items,sec);
  let content='';
  if(sec==='inicio') content=ptInicio(al,false,rc);
  else if(sec==='libreta') content=ptLibreta(al,false);
  else if(sec==='notas') content=ptNotas(al,false);
  else if(sec==='asistencia') content=ptAsistencia(al,false);
  else if(sec==='comunicados') content=ptComunicadosPag(al);
  else if(sec==='datos') content=ptDatos(al,false);
  else if(sec==='familia') content=ptMiFamilia(al);
  else if(sec==='mi-legajo'){ content=''; setTimeout(()=>abrirLegajo(al.id,'personal'),30); }
  buildLayout(sidebar,content);
}

// ── PORTAL FAMILIA ──────────────────────────────────────────────────
function renderPadre(sec){
  currentSection=sec;
  const hijos=DB.alumnos.filter(a=>currentUser.hijoIds&&currentUser.hijoIds.includes(a.id));
  const rc=ptRC();
  if(!hijos.length){
    const top0=`<div class="sidebar-label">Portal Familia</div><div class="sidebar-title">${luaEsc(currentUser.nombre)}</div>${instChip(getInstUser())}`;
    currentSection='hijos';
    buildLayout(buildSidebar(rc,top0,[{id:'hijos',icon:'👨‍👩‍👧',label:'Mis hijos/as',grupo:'general'}],'hijos'),ptHijos()); return;
  }
  if(!padreHijoSel||!hijos.some(h=>h.id===padreHijoSel)) padreHijoSel=hijos[0].id;
  const al=hijos.find(a=>a.id===padreHijoSel)||hijos[0];
  if(sec==='hijos'){} else if(sec==='notas'||sec==='asistencia'||sec==='libreta'||sec==='comunicados'||sec==='datos'||sec==='resumen'||sec==='mi-legajo'){} else sec=currentSection='resumen';
  const pendHijo=h=>ptStats(h).just.filter(j=>j.estado==='pendiente').length;
  const items=[
    {id:'resumen',icon:'🏠',label:'Resumen',grupo:'general'},
    {id:'hijos',icon:'👨‍👩‍👧',label:'Mis hijos/as',grupo:'general'},
    {id:'libreta',icon:'📒',label:'Libreta',grupo:'academico'},
    {id:'notas',icon:'📝',label:'Notas',grupo:'academico'},
    {id:'asistencia',icon:'✅',label:'Asistencia',grupo:'academico'},
    {id:'comunicados',icon:'📢',label:'Comunicados',grupo:'academico'},
    {id:'datos',icon:'👤',label:'Datos del alumno/a',grupo:'personal'},
    {id:'mi-legajo',icon:'📋',label:'Mi Legajo',grupo:'personal'},
  ];
  if(currentUser.rol!=='padre') items.splice(items.findIndex(i=>i.id==='mi-legajo'),1);
  const hijoSel=hijos.length>1?`<select onchange="padreHijoSel=parseInt(this.value);navigate('${sec}')" style="margin-top:8px;width:100%;padding:4px 8px;background:rgba(255,255,255,0.15);border:1px solid rgba(255,255,255,0.3);color:#fff;border-radius:6px;font-size:12px;font-family:inherit">${hijos.map(h=>`<option style="color:#000" value="${h.id}"${h.id===padreHijoSel?' selected':''}>${luaEsc(h.nombre)}</option>`).join('')}</select>`:`<div style="font-size:12px;color:rgba(255,255,255,0.7);margin-top:4px">👤 ${luaEsc(al.nombre)}</div>`;
  const top=`<div class="sidebar-label">Portal Familia</div><div class="sidebar-title">${luaEsc(currentUser.nombre)}</div>${hijoSel}${instChip(getInstUser())}`;
  const sidebar=buildSidebar(rc,top,items,sec);
  const barra=hijos.length>1&&sec!=='mi-legajo'&&sec!=='hijos'?`<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px">${hijos.map(h=>{ const s=ptStats(h), on=h.id===padreHijoSel; const ap=luaApeNom(h);
     return `<button onclick="padreHijoSel=${h.id};navigate('${sec}')" style="cursor:pointer;text-align:left;border:2px solid ${on?rc:'#e2e8f0'};background:${on?rc:'#fff'};color:${on?'#fff':'#334155'};border-radius:14px;padding:10px 16px;min-width:200px;font-family:inherit">
       <div style="font-weight:800">${luaEsc(ap.nom)} ${luaEsc(ap.ape)}</div><div style="font-size:12px;opacity:.85">${luaEsc(h.curso)} · prom. ${s.prom==null?'—':s.prom.toFixed(1)} · asist. ${s.pct}%</div></button>`; }).join('')}</div>`:'';
  let content='';
  if(sec==='resumen') content=ptInicio(al,true,rc);
  else if(sec==='libreta') content=ptLibreta(al,true);
  else if(sec==='notas') content=ptNotas(al,true);
  else if(sec==='asistencia') content=ptAsistencia(al,true);
  else if(sec==='comunicados') content=ptComunicadosPag(al);
  else if(sec==='datos') content=ptDatos(al,true);
  else if(sec==='hijos') content=ptHijos();
  else if(sec==='mi-legajo'){ content=''; setTimeout(()=>abrirMiLegajoPendiente('personal'),0); }
  buildLayout(sidebar,sec==='mi-legajo'?'':barra+content);
}


// ── VÍNCULO FAMILIA ⇄ ALUMNO (con código de vinculación) ────────────
function ptCodigo(al,nuevo){
  if(!al.codigoVinculo||nuevo){ const c='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s=''; for(let i=0;i<6;i++) s+=c[Math.floor(Math.random()*c.length)]; al.codigoVinculo=s; try{ guardarEstado(); }catch(e){} }
  return al.codigoVinculo;
}
function ptFamiliares(al){ return USUARIOS.filter(u=>u.rol==='padre'&&(u.hijoIds||[]).includes(al.id)); }
function ptMiFamilia(al){
  const rc=ptRC(), cod=ptCodigo(al), fam=ptFamiliares(al);
  return sectionHeader('Mi Familia')
   +luaNota('Para que tu madre, padre o tutor vea tus notas y asistencia, pasale este <strong>código de vinculación</strong>. Lo ingresan en su portal, en <strong>Mis hijos/as</strong>, junto con tu DNI.')
   +`<div style="${PT_CARD}margin-bottom:16px;text-align:center"><div style="font-size:12px;color:#64748b;font-weight:700;letter-spacing:.6px">TU CÓDIGO DE VINCULACIÓN</div>
      <div style="font-size:42px;font-weight:900;letter-spacing:8px;color:${rc};margin:8px 0;font-family:monospace">${luaEsc(cod)}</div>
      <div style="font-size:12px;color:#94a3b8;margin-bottom:12px">Tu DNI: ${luaEsc(al.dni||'—')} · Si lo compartiste por error, generá uno nuevo.</div>
      <button class="btn btn-ghost btn-sm" onclick="ptCodigoNuevo(${al.id})">🔄 Generar código nuevo</button></div>`
   +`<div style="${PT_CARD}"><div style="font-weight:800;color:${rc};margin-bottom:8px">👪 Familiares vinculados</div>`
   +(fam.length?fam.map(f=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 0;border-bottom:1px solid #f1f5f9"><div><strong>${luaEsc(f.nombre)}</strong><div style="font-size:12px;color:#94a3b8">Usuario: ${luaEsc(f.usuario)}</div></div><button class="btn btn-danger btn-sm" onclick="ptDesvincular(${f.id},${al.id})">Quitar</button></div>`).join(''):'<div class="empty-msg">Todavía no hay familiares vinculados.</div>')+`</div>`;
}
function ptCodigoNuevo(id){ const al=DB.alumnos.find(a=>a.id===id); if(!al) return; ptCodigo(al,true); showToast('🔄 Código nuevo generado. El anterior ya no sirve.'); navigate('familia'); }
function ptDesvincular(uid_,alId){
  const u=USUARIOS.find(x=>x.id===uid_), al=DB.alumnos.find(a=>a.id===alId); if(!u||!al) return;
  showModal('Quitar vínculo',`<p style="font-size:14px;line-height:1.6">¿Quitar el vínculo entre <strong>${luaEsc(u.nombre)}</strong> y <strong>${luaEsc(al.nombre)}</strong>? ${luaEsc(u.nombre)} dejará de ver sus notas y asistencia.</p>
    <div style="display:flex;gap:8px;margin-top:14px"><button class="btn btn-danger" onclick="ptDesvincularOk(${uid_},${alId})">Sí, quitar</button><button class="btn btn-ghost" onclick="closeModal()">Cancelar</button></div>`);
}
function ptDesvincularOk(uid_,alId){
  const u=USUARIOS.find(x=>x.id===uid_); if(u) u.hijoIds=(u.hijoIds||[]).filter(i=>i!==alId);
  guardarEstado(); showToast('Vínculo eliminado.'); closeModal();
  if(ptFam()){ if(padreHijoSel===alId) padreHijoSel=null; navigate('hijos'); } else navigate('familia');
}
function ptHijos(){
  const rc=ptRC(), hijos=DB.alumnos.filter(a=>(currentUser.hijoIds||[]).includes(a.id));
  return sectionHeader('Mis hijos/as')
   +luaNota('Para vincular a un hijo/a necesitás su <strong>DNI</strong> y el <strong>código de vinculación</strong> que ve el alumno en su portal (<em>Mi Familia</em>) o que te entrega la escuela.')
   +`<div style="${PT_CARD}margin-bottom:16px"><div style="font-weight:800;color:${rc};margin-bottom:10px">➕ Vincular un hijo/a</div>
     <div class="form-grid-2">${formGroup('DNI del alumno/a',`<input class="form-input" id="pt-v-dni" placeholder="Ej.: 47.300.903">`,true)}${formGroup('Código de vinculación',`<input class="form-input" id="pt-v-cod" maxlength="8" style="text-transform:uppercase;letter-spacing:3px;font-family:monospace" placeholder="ABC123">`,true)}</div>
     <button class="btn btn-success" onclick="ptVincular()">Vincular</button></div>`
   +`<div style="${PT_CARD}"><div style="font-weight:800;color:${rc};margin-bottom:8px">👨‍👩‍👧 Hijos/as vinculados (${hijos.length})</div>`
   +(hijos.length?hijos.map(h=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 0;border-bottom:1px solid #f1f5f9;flex-wrap:wrap"><div><strong>${luaEsc(h.nombre)}</strong><div style="font-size:12px;color:#94a3b8">${luaEsc(h.curso||'—')} · DNI ${luaEsc(h.dni||'—')}</div></div><div style="display:flex;gap:6px"><button class="btn btn-ghost btn-sm" onclick="padreHijoSel=${h.id};navigate('resumen')">Ver</button><button class="btn btn-danger btn-sm" onclick="ptDesvincular(${currentUser.id},${h.id})">Desvincular</button></div></div>`).join(''):'<div class="empty-msg">Todavía no vinculaste a ningún hijo/a.</div>')+`</div>`;
}
function ptVincular(){
  const dni=luaNorm(luaGet('pt-v-dni')), cod=luaGet('pt-v-cod').trim().toUpperCase();
  if(!dni||!cod){ showToast('Ingresá el DNI y el código.','#991b1b'); return; }
  const al=DB.alumnos.find(a=>luaNorm(a.dni)===dni&&a.codigoVinculo&&String(a.codigoVinculo).toUpperCase()===cod);
  if(!al){ showToast('DNI o código incorrectos.','#991b1b'); return; }
  currentUser.hijoIds=currentUser.hijoIds||[];
  if(currentUser.hijoIds.includes(al.id)){ showToast('Ese alumno/a ya está vinculado.','#a16207'); return; }
  currentUser.hijoIds.push(al.id); padreHijoSel=al.id;
  const u=USUARIOS.find(x=>x.id===currentUser.id); if(u&&u!==currentUser) u.hijoIds=currentUser.hijoIds;
  guardarEstado(); showToast('✅ Vinculaste a '+al.nombre+'.'); navigate('resumen');
}

// ── CUENTAS Y DATOS DE PRUEBA (se crean una sola vez) ───────────────
function ptSeedDemo(){
  try{
    const D1=INST_DATA[1];
    if(D1){
      [[901,'ROJ901'],[902,'ROJ902']].forEach(([id,c])=>{ const a=D1.alumnos.find(x=>x.id===id); if(a&&!a.codigoVinculo) a.codigoVinculo=c; });
      if(!D1.alumnos.some(a=>a.id===903)) D1.alumnos.push({id:903,nombre:'Lucía Benítez',apellido:'Benítez',nombres:'Lucía',dni:'47.300.903',cuil:'27-47300903-4',curso:'3°A',estado:'activo',fechaNac:'2010-02-02',lugarNac:'Federal, Entre Ríos',nacionalidad:'Argentina',domicilio:'Mitre 120, Federal',telefono:'3456-700300',email:'lucia.benitez@alumno.edu.ar',padre:'',madre:'',tutor:'',telTutor:'',codigoVinculo:'LUC903'});
    }
  }catch(e){}
  try{
    const DB1=INST_DATA[1]; if(!DB1||USUARIOS.some(u=>u.usuario==='crojas')) return;
    const hash='ff960cb55673958c594d0daaab1e368651c75c02f9687192a1811e7b180336a7'; // clave: prueba123
    const y=new Date().getFullYear(), hoy=new Date().toISOString().split('T')[0];
    const ya=(id,ape,nom,dni,curso,fn,tut)=>({id,nombre:nom+' '+ape,apellido:ape,nombres:nom,dni,cuil:'27-'+dni.replace(/\./g,'')+'-4',curso,estado:'activo',fechaNac:fn,lugarNac:'Federal, Entre Ríos',nacionalidad:'Argentina',domicilio:'Urquiza 320, Federal',telefono:'3456-700100',email:nom.toLowerCase()+'.rojas@alumno.edu.ar',padre:'Hernán Rojas',madre:'Marcela Rojas',tutor:'Marcela Rojas',telTutor:'3456-700200'});
    if(!DB1.alumnos.some(a=>a.id===901)) DB1.alumnos.push(ya(901,'Rojas','Camila','47.100.901','3°A','2010-04-12'));
    if(!DB1.alumnos.some(a=>a.id===902)) DB1.alumnos.push(ya(902,'Rojas','Mateo','46.100.902','4°B','2009-08-30'));
    const mk=(id,al,mats)=>{ mats.forEach(([m,t,o])=>t.forEach((n,i)=>{ if(n) DB1.notas.push({id:id++,alumnoId:al,materia:m,bimestre:i+1,nota:n,obs:(o&&o[i])||'',anio:y,ausente:false}); })); return id; };
    let nid=900100;
    nid=mk(nid,901,[['Matemática',[8,9,8]],['Lengua',[9,8,9],['Muy buena participación oral','','']],['Historia',[5,4,5],['Debe reforzar el trabajo con fuentes.','Recuperatorio pendiente.','']],['Biología',[7,8,7]],['Inglés',[9,10,9]],['Educación Física',[10,10,10]],['Geografía',[6,7,null]]]);
    nid=mk(nid,902,[['Matemática',[6,7,null]],['Lengua',[7,7,8]],['Física',[8,8,9]],['Historia',[9,8,8]]]);
    const feriado=new Set(['03-24','04-02','04-03','05-01','05-25','06-15','06-20','07-09','08-17','10-12']);
    const gen=(id,al,ausentes,tard,media,just)=>{ let i=0,d=new Date(y,2,9);
      while(d.toISOString().split('T')[0]<hoy){ const wd=d.getDay(), f=d.toISOString().split('T')[0];
        if(wd>0&&wd<6&&!feriado.has(f.slice(5))){ i++; let r={id:id++,alumnoId:al,fecha:f,estado:'presente',origen:'preceptor'};
          if(ausentes.includes(i)) r={...r,estado:'ausente',tipo:'Falta',cantidad:1,estadoInasistencia:'Efectiva',justificada:just.includes(i),justificacion:just.includes(i)?'Certificado médico':''};
          else if(media.includes(i)) r={...r,estado:'ausente',tipo:'Falta',cantidad:0.5,estadoInasistencia:'Efectiva',justificada:false};
          else if(tard.includes(i)) r.estado='tardanza';
          DB1.asistencias.push(r); }
        d.setDate(d.getDate()+1); } return id; };
    let aid=900500;
    aid=gen(aid,901,[8,9,27,41,60,75,90,104,118,131],[5,15,33,48,70,99],[20,55,110],[8,9,41]);
    aid=gen(aid,902,[12,30,52,88],[7,22],[],[12]);
    const inst=DB1.preceptores&&DB1.preceptores[0]?DB1.preceptores[0].id:1;
    [['3°A','Reunión de padres y entrega de boletines','Se convoca a reunión de padres el viernes a las 17:00 hs en el SUM. Se entregarán los boletines del 2° trimestre.',-4],
     ['3°A','Salida educativa — Museo Histórico','La salida del jueves requiere autorización firmada. Llevar DNI y colación.',-11],
     ['4°B','Alerta de inasistencias','Recordamos que superar el 25% de inasistencias implica pérdida de regularidad.',-6],
     ['Todos','Acto por el Día de la Bandera','Los alumnos deben concurrir con uniforme. Horario habitual.',-20]].forEach(([c,a,t,off],i)=>{ const dd=new Date(); dd.setDate(dd.getDate()+off); DB1.comunicados.push({id:900900+i,preceptorId:inst,curso:c,asunto:a,texto:t,fecha:dd.toISOString().split('T')[0],estado:'enviado'}); });
    DB1.justificaciones.push({id:900950,alumnoId:901,fecha:(()=>{const f=DB1.asistencias.filter(a=>a.alumnoId===901&&a.estado==='ausente'&&!a.justificada).map(a=>a.fecha).sort();return f[f.length-1];})(),motivo:'Consulta médica',tipo:'Médica',estado:'pendiente',obs:'',origen:'Familia',solicitante:'Marcela Rojas'});
    const ids=USUARIOS.map(u=>u.id); const nx=Math.max(...ids)+1;
    USUARIOS.push({id:nx,usuario:'crojas',claveHash:hash,rol:'alumno',nombre:'Camila Rojas',estado:'activo',alumnoId:901,institucionId:1});
    USUARIOS.push({id:nx+1,usuario:'mrojas',claveHash:hash,rol:'padre',nombre:'Marcela Rojas',estado:'activo',hijoIds:[901,902],institucionId:1});
    try{ guardarEstado(); }catch(e){}
  }catch(e){ console.error('Seed demo portales:',e); }
}

// ── Volver al Panel General desde un acceso directo ──
var _accesoSec=null;
function irAcceso(id){ _accesoSec=id; navigate(id); }
function btnVolverPanel(){
  const old=document.getElementById('btn-volver-panel'); if(old) old.remove();
  if(!_accesoSec||!currentUser||currentSection==='dashboard') return;
  const b=document.createElement('button'); b.id='btn-volver-panel';
  b.textContent='🏠 Volver al Panel General';
  b.style.cssText='position:fixed;right:20px;bottom:64px;z-index:60;background:#1a3a5c;color:#fff;border:none;border-radius:24px;padding:11px 18px;font-size:13px;font-weight:700;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.25);font-family:inherit';
  b.onclick=()=>{ _accesoSec=null; navigate('dashboard'); };
  document.body.appendChild(b);
}
(function(){ const orig=navigate; navigate=function(sec){ if(sec!==_accesoSec) _accesoSec=null; const r=orig.apply(this,arguments); try{ btnVolverPanel(); }catch(e){} return r; }; })();
ptSeedDemo();
