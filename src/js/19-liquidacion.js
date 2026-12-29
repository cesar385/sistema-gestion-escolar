// ══════════════════════════════════════════════════════════════
// LIQUIDACIÓN DE HABERES (Administrador)
// El administrador liquida a todos los agentes (docentes, directivos y
// preceptores) mes a mes. Cada liquidación se arma sola a partir de las
// designaciones vigentes en el período, la antigüedad y los DÍAS DE LICENCIA
// (según el código de pago LA/LB/LC/LG de cada licencia aprobada), y después
// el administrador puede agregar, modificar o quitar conceptos. Los importes
// son de SIMULACIÓN y se ajustan en "⚙️ Parámetros".
// ══════════════════════════════════════════════════════════════
const LIQ_CFG_DEFAULT = {
  valorHoraCatedra: 11500,
  cargoBasico: {'Director/a':1650000,'Vice Director/a':1480000,'Secretario/a':1380000,'Preceptor/a':1050000},
  antiguedad: [{anios:1,pct:10},{anios:2,pct:15},{anios:5,pct:30},{anios:7,pct:40},{anios:10,pct:50},{anios:12,pct:60},{anios:15,pct:70},{anios:17,pct:80},{anios:20,pct:100},{anios:22,pct:110},{anios:24,pct:120}],
  asignacionClasePct: 8,   // % sobre sueldo básico (simulación)
  estadoDocentePct: 5,     // % sobre sueldo básico (simulación)
  fonid: 60000,
  jubilacion: 11, ley19032: 3, obraSocial: 3,
};
function getLiqCfg(){
  if(!DB.liquidacionCfg) DB.liquidacionCfg = {};
  const c = DB.liquidacionCfg;
  Object.keys(LIQ_CFG_DEFAULT).forEach(k=>{ if(c[k]===undefined) c[k]=JSON.parse(JSON.stringify(LIQ_CFG_DEFAULT[k])); });
  // Migración: escala anterior (2 años = 20%) → escala vigente (2 años = 15%)
  const e2=(c.antiguedad||[]).find(x=>x.anios===2);
  if(e2 && e2.pct===20 && (c.antiguedad||[]).length===11) e2.pct=15;
  return c;
}
function liqLista(){
  if(!DB.liquidaciones) DB.liquidaciones=[];
  DB.liquidaciones.forEach(l=>{ if(!l.modalidad) l.modalidad = (l.conceptos||[]).some(c=>c.codigo==='1000') ? 'horas' : 'cargo'; });
  return DB.liquidaciones;
}
const LIQ_MODALIDADES=['cargo','horas'];
function liqModLabel(m){ return m==='cargo'?'Cargo':'Horas cátedra'; }
function liqModBadge(m){ const c=m==='cargo'?['#ede9fe','#6d28d9']:['#e0f2fe','#0369a1']; return `<span style="background:${c[0]};color:${c[1]};font-size:10.5px;font-weight:800;padding:2px 9px;border-radius:10px;white-space:nowrap">${m==='cargo'?'🏛️ Cargo':'⏱️ Horas cátedra'}</span>`; }
function liqKey(tipo,id,mod,periodo){ return `${tipo}-${id}-${mod}-${periodo}`; }
function liqExcluidas(){ if(!DB.liqExcluidas) DB.liqExcluidas=[]; return DB.liqExcluidas; }
// Liquidar sueldos: SÓLO el administrador del sistema (no el director, secretario ni el administrador de la institución).
function puedeLiquidar(){ return !!currentUser && currentUser.rol==='admin'; }
function liqMoney(n){ return '$ '+(Number(n)||0).toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2}); }
function liqRound(n){ return Math.round((Number(n)||0)*100)/100; }
function liqPeriodoLabel(p){
  const M=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const [y,m]=String(p).split('-').map(Number); return `${M[(m||1)-1]} ${y}`;
}
function liqRango(periodo){
  const [y,m]=periodo.split('-').map(Number);
  const n=new Date(y,m,0).getDate();
  const iso=d=>`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
  return {y,m,n,ini:iso(1),fin:iso(n),iso};
}
function liqDiasSolape(desde,hasta,r){
  const a=(desde&&desde>r.ini)?desde:r.ini;
  const b=(hasta&&hasta<r.fin)?hasta:r.fin;
  if(a>b) return 0;
  return Math.round((new Date(b)-new Date(a))/86400000)+1;
}
// Número a letras (pesos con centavos) para el recibo
function liqNumeroALetras(num){
  const U=['','uno','dos','tres','cuatro','cinco','seis','siete','ocho','nueve','diez','once','doce','trece','catorce','quince','dieciséis','diecisiete','dieciocho','diecinueve','veinte','veintiuno','veintidós','veintitrés','veinticuatro','veinticinco','veintiséis','veintisiete','veintiocho','veintinueve'];
  const D=['','','','treinta','cuarenta','cincuenta','sesenta','setenta','ochenta','noventa'];
  const C=['','ciento','doscientos','trescientos','cuatrocientos','quinientos','seiscientos','setecientos','ochocientos','novecientos'];
  function menos1000(n){
    if(n===0) return '';
    if(n===100) return 'cien';
    let s='';
    const c=Math.floor(n/100), r=n%100;
    if(c) s+=C[c]+(r?' ':'');
    if(r<30) s+=U[r];
    else { const d=Math.floor(r/10), u=r%10; s+=D[d]+(u?' y '+U[u]:''); }
    return s;
  }
  function entero(n){
    if(n===0) return 'cero';
    let s='';
    const mill=Math.floor(n/1000000), miles=Math.floor((n%1000000)/1000), res=n%1000;
    if(mill) s+=(mill===1?'un millón':menos1000(mill).replace(/veintiuno$/,'veintiún').replace(/uno$/,'un')+' millones')+((miles||res)?' ':'');
    if(miles) s+=(miles===1?'mil':menos1000(miles).replace(/veintiuno$/,'veintiún').replace(/uno$/,'un')+' mil')+(res?' ':'');
    if(res) s+=menos1000(res);
    return s;
  }
  const v=Math.max(0,liqRound(num));
  const ent=Math.floor(v), cent=Math.round((v-ent)*100);
  const txt=entero(ent);
  return (txt.charAt(0).toUpperCase()+txt.slice(1))+' pesos con '+String(cent).padStart(2,'0')+'/100';
}

// ── Sujetos liquidables: docentes (incluye directivos y, si son también
// preceptores, su preceptoría) y preceptores que no son docentes.
function liqPreceptorAsociado(docenteId){
  return (DB.preceptores||[]).find(p=>p.docenteId===docenteId && p.estado==='activo' && p.nroPlaza) || null;
}
function liqListaSujetos(){
  const out=[];
  (DB.docentes||[]).forEach(d=>out.push({tipo:'docente', id:d.id}));
  (DB.preceptores||[]).forEach(p=>{
    if(p.docenteId && (DB.docentes||[]).some(d=>d.id===p.docenteId)) return;   // se liquida junto con su legajo docente
    out.push({tipo:'preceptor', id:p.id});
  });
  return out;
}
function liqPersona(suj){
  return suj.tipo==='docente' ? (DB.docentes||[]).find(d=>d.id===suj.id) : (DB.preceptores||[]).find(p=>p.id===suj.id);
}
// Servicios del sujeto en el período (designaciones + preceptoría)
function liqServicios(suj, r, modalidad){
  const servicios=[];
  if(suj.tipo==='docente'){
    (DB.designaciones||[]).filter(d=>d.docenteId===suj.id).forEach(d=>{
      if(d.estado==='pendiente'||d.estado==='rechazada'||d.estado==='anulada') return;
      const vigente = d.estado==='activa'||d.estado==='licencia';
      if(!vigente && !d.hasta) return;
      const dias=liqDiasSolape(d.desde, d.hasta, r);
      if(!dias) return;
      const esC=esCargoJerarquico(d.cargo), tieneHs=(parseInt(d.horas)||0)>0;
      if(modalidad==='cargo' && !esC) return;
      if(modalidad==='horas' && !tieneHs) return;
      servicios.push({kind:'desig', d, dias});
    });
    const pr=liqPreceptorAsociado(suj.id);
    if(pr && modalidad!=='horas') servicios.push({kind:'prec', p:pr, dias:r.n});
  } else {
    const p=liqPersona(suj);
    if(p && p.estado==='activo' && p.nroPlaza && modalidad!=='horas') servicios.push({kind:'prec', p, dias:r.n});
  }
  return servicios;
}
// Modalidades que tiene un agente en el período: 'cargo' y/o 'horas'
function liqModalidadesSujeto(suj, r){
  return LIQ_MODALIDADES.filter(m=>liqServicios(suj,r,m).length>0);
}
function liqLicenciasSujeto(suj, modalidad){
  const pr = suj.tipo==='docente' ? liqPreceptorAsociado(suj.id) : null;
  // Licencia del docente: afecta cargo y horas. Licencia de preceptoría: sólo el cargo.
  return (DB.licencias||[]).filter(l=>['aprobada','finalizada'].includes(l.estado) && (
    (suj.tipo==='docente' && l.docenteId===suj.id) ||
    (suj.tipo==='preceptor' && l.preceptorId===suj.id && modalidad!=='horas') ||
    (pr && l.preceptorId===pr.id && modalidad!=='horas')));
}
function liqPorcentajePago(lic){
  let cod=String(codigoPagoDeLicencia(lic)||'').slice(0,2).toUpperCase();   // 'LA3456' → 'LA'
  if(!CODIGO_PAGO_INFO[cod]) cod = LICENCIA_TIPO_REMUNERADA[lic?.tipo]===false ? 'LC' : 'LA';
  const info=CODIGO_PAGO_INFO[cod];
  return {codigo:cod, pct: info ? parseInt(info.porcentaje) : 100, label: info?info.label:''};
}
// Antigüedad reconocida (años) al fin del período
function liqAntiguedad(persona, r){
  if(!persona) return {años:0,meses:0,dias:0};
  const ant=persona.antiguedad||{};
  const base=antigDocente(persona, r.fin);
  const nd={años:ant.noDocente?.años||0, meses:ant.noDocente?.meses||0, dias:ant.noDocente?.dias||0};
  const cs={años:ant.certServicio?.años||0, meses:ant.certServicio?.meses||0, dias:ant.certServicio?.dias||0};
  return sumarAntig(sumarAntig(base,nd),cs);
}
function liqPctAntiguedad(anios){
  const t=(getLiqCfg().antiguedad||[]).slice().sort((a,b)=>a.anios-b.anios);
  let pct=0; t.forEach(x=>{ if(anios>=x.anios) pct=x.pct; }); return pct;
}
// Genera los conceptos automáticos y el detalle de licencias del período
function liqCalcular(suj, periodo, modalidad){
  const cfg=getLiqCfg(), r=liqRango(periodo), persona=liqPersona(suj);
  const C=[]; let n=0;
  const mk=(o)=>C.push({id:uid()+(n++), porcentaje:null, baseDe:null, origen:'auto', editado:false, ...o});
  const servicios=liqServicios(suj,r,modalidad);

  servicios.forEach(s=>{
    if(s.kind==='desig'){
      const d=s.d, parcial=s.dias<r.n?` · ${s.dias} de ${r.n} días`:'';
      const horas=parseInt(d.horas)||0;
      if(modalidad==='cargo' && esCargoJerarquico(d.cargo)){
        const b=cfg.cargoBasico[d.cargo]||0;
        mk({clave:`cargo-${d.id}`, codigo:'1001', detalle:`Sueldo básico — ${d.cargo}${parcial}`, tipo:'rem', importe:liqRound(b*s.dias/r.n)});
      }
      if(modalidad==='horas' && horas>0){
        mk({clave:`hs-${d.id}`, codigo:'1000', detalle:`Sueldo básico — ${d.materia||'Horas cátedra'} · ${horas} hs cát. (Plaza ${d.nroPlaza||'—'})${parcial}`, tipo:'rem', importe:liqRound(horas*cfg.valorHoraCatedra*s.dias/r.n)});
      }
    } else {
      mk({clave:`prec-${s.p.id}`, codigo:'1001', detalle:'Sueldo básico — Preceptor/a', tipo:'rem', importe:liqRound((cfg.cargoBasico['Preceptor/a']||0))});
    }
  });
  const basico=C.filter(c=>c.tipo==='rem').reduce((a,c)=>a+c.importe,0);

  // Asignación de clase y Estado docente (% sobre el sueldo básico)
  let adicionales=0;
  if(basico>0 && cfg.asignacionClasePct>0){ const im=liqRound(basico*cfg.asignacionClasePct/100); adicionales+=im; mk({clave:'asigclase', codigo:'1008', detalle:'Asignación de clase', tipo:'rem', porcentaje:cfg.asignacionClasePct, baseDe:'basico', importe:im}); }
  if(basico>0 && cfg.estadoDocentePct>0){ const im=liqRound(basico*cfg.estadoDocentePct/100); adicionales+=im; mk({clave:'estdoc', codigo:'1009', detalle:'Estado docente', tipo:'rem', porcentaje:cfg.estadoDocentePct, baseDe:'basico', importe:im}); }

  // Antigüedad: % según años, sobre (sueldo básico + asignación de clase + estado docente)
  const ant=liqAntiguedad(persona,r), aniosAnt=Math.floor(antigADias(ant)/360), pctAnt=liqPctAntiguedad(aniosAnt);
  if(basico>0 && pctAnt>0){
    mk({clave:'antig', codigo:'1002', detalle:`Antigüedad ${aniosAnt} años`, tipo:'rem', porcentaje:pctAnt, baseDe:'basicoAdic', importe:liqRound((basico+adicionales)*pctAnt/100)});
  }
  const bruto=C.filter(c=>c.tipo==='rem').reduce((a,c)=>a+c.importe,0);

  // Licencias del período, día por día (si se superponen rige la más restrictiva)
  const lics=liqLicenciasSujeto(suj,modalidad);
  const detalle=[]; const dias={LA:0,LB:0,LC:0,LG:0};
  lics.forEach(l=>{
    const d=liqDiasSolape(l.desde,l.hasta,r);
    if(d>0){ const p=liqPorcentajePago(l); detalle.push({licId:l.id, tipo:l.tipo, desde:l.desde, hasta:l.hasta, codigo:p.codigo, pct:p.pct, label:p.label, nroExp:l.nroExp||'', diasPeriodo:d}); }
  });
  for(let dia=1; dia<=r.n; dia++){
    const f=r.iso(dia); let mejor=null;
    lics.forEach(l=>{ if(l.desde<=f && (!l.hasta||l.hasta>=f)){ const p=liqPorcentajePago(l); if(!mejor||p.pct<mejor.pct) mejor=p; } });
    if(mejor) dias[mejor.codigo]=(dias[mejor.codigo]||0)+1;
  }
  const diaImporte=bruto/r.n;
  if(dias.LC>0) mk({clave:'lic-LC', codigo:'1010', detalle:`Licencia sin goce de haberes (LC) — ${Math.min(r.n,dias.LC)} días`, tipo:'ded', importe:liqRound(diaImporte*Math.min(r.n,dias.LC))});
  if(dias.LB>0) mk({clave:'lic-LB', codigo:'1011', detalle:`Licencia con goce parcial 50% (LB) — ${Math.min(r.n,dias.LB)} días (descuento 50%)`, tipo:'ded', importe:liqRound(diaImporte*Math.min(r.n,dias.LB)*0.5)});

  if(basico>0 && cfg.fonid>0) mk({clave:'fonid', codigo:'1006', detalle:'Conceptos no remunerativos — Incentivo docente / Conectividad', tipo:'norem', importe:liqRound(cfg.fonid)});
  if(bruto>0){
    mk({clave:'jub',  codigo:'1003', detalle:'Jubilación', tipo:'ded', porcentaje:cfg.jubilacion, baseDe:'remNeto', importe:0});
    mk({clave:'ley',  codigo:'1004', detalle:'Ley 19.032 (PAMI)', tipo:'ded', porcentaje:cfg.ley19032, baseDe:'remNeto', importe:0});
    mk({clave:'os',   codigo:'1005', detalle:'Obra social', tipo:'ded', porcentaje:cfg.obraSocial, baseDe:'remNeto', importe:0});
  }
  return {conceptos:C, licencias:detalle, diasLic:dias};
}
// Recalcula importes de los conceptos porcentuales (no editados a mano)
function liqRecalcularPorcentajes(liq){
  const suma=f=>liq.conceptos.filter(f).reduce((a,c)=>a+(Number(c.importe)||0),0);
  const basico=()=>suma(c=>c.tipo==='rem' && ['1000','1001'].includes(c.codigo));
  const rem=()=>suma(c=>c.tipo==='rem');
  const remNeto=()=>rem()-suma(c=>c.tipo==='ded' && ['1010','1011'].includes(c.codigo));
  // 1) adicionales sobre el básico, 2) antigüedad sobre básico+adicionales, 3) el resto (forman parte de 'rem')
  liq.conceptos.filter(c=>c.porcentaje!=null && c.baseDe==='basico' && !c.editado).forEach(c=>{ c.importe=liqRound(basico()*c.porcentaje/100); });
  const baseAnt=()=>basico()+suma(c=>c.tipo==='rem' && ['1008','1009'].includes(c.codigo));
  liq.conceptos.filter(c=>c.porcentaje!=null && c.baseDe==='basicoAdic' && !c.editado).forEach(c=>{ c.importe=liqRound(baseAnt()*c.porcentaje/100); });
  liq.conceptos.filter(c=>c.porcentaje!=null && c.baseDe && !c.editado && !['basico','basicoAdic'].includes(c.baseDe)).forEach(c=>{
    c.importe=liqRound((c.baseDe==='rem'?rem():remNeto())*c.porcentaje/100);
  });
}
function liqTotales(liq){
  const s=t=>liqRound(liq.conceptos.filter(c=>c.tipo===t).reduce((a,c)=>a+(Number(c.importe)||0),0));
  const rem=s('rem'), norem=s('norem'), ded=s('ded');
  return {rem, norem, ded, neto:liqRound(rem+norem-ded)};
}
function liqFind(sujTipo, sujId, periodo, modalidad){
  return liqLista().find(l=>l.sujetoTipo===sujTipo && l.sujetoId===sujId && l.periodo===periodo && l.modalidad===modalidad) || null;
}
function liqGenerar(suj, periodo, modalidad, auto){
  let liq=liqFind(suj.tipo,suj.id,periodo,modalidad);
  if(liq) return liq;
  if(!auto) DB.liqExcluidas=liqExcluidas().filter(k=>k!==liqKey(suj.tipo,suj.id,modalidad,periodo));
  const calc=liqCalcular(suj,periodo,modalidad);
  const inst=instActual()||{};
  liq={ id:uid(), sujetoTipo:suj.tipo, sujetoId:suj.id, periodo, modalidad, escuela:inst.nombre||'', estado:'Borrador',
    fechaGeneracion:new Date().toISOString().split('T')[0], generadoPor:currentUser?nombreActor():'Sistema',
    fechaPago:'', conceptos:calc.conceptos, eliminados:[], licencias:calc.licencias, diasLic:calc.diasLic,
    observaciones:'', historial:[] };
  liqRecalcularPorcentajes(liq);
  registrarHistorial(liq,'GENERADA',`Liquidación de ${liqModLabel(modalidad).toLowerCase()} — ${liqPeriodoLabel(periodo)} (1 al ${liqRango(periodo).n}) generada ${auto?'automáticamente (pre-generada)':'manualmente'}.`);
  liqLista().push(liq);
  return liq;
}
// Vuelve a calcular lo automático conservando lo cargado/modificado a mano
// Pre-genera (como borrador) las liquidaciones del período para un agente o para todos
function liqPregenerarSujeto(suj, periodo){
  const r=liqRango(periodo); let n=0;
  if(periodo>new Date().toISOString().slice(0,7)) return 0;      // no se pre-generan meses futuros
  liqModalidadesSujeto(suj,r).forEach(m=>{
    if(liqFind(suj.tipo,suj.id,periodo,m)) return;
    if(liqExcluidas().includes(liqKey(suj.tipo,suj.id,m,periodo))) return;
    liqGenerar(suj,periodo,m,true); n++;
  });
  return n;
}
function liqPregenerar(periodo){
  let n=0; liqListaSujetos().forEach(suj=>{ if(liqPersona(suj)) n+=liqPregenerarSujeto(suj,periodo); });
  if(n) guardarEstado();
  return n;
}
function liqRecalcular(liq){
  const calc=liqCalcular({tipo:liq.sujetoTipo,id:liq.sujetoId}, liq.periodo, liq.modalidad);
  const nuevas=new Set(calc.conceptos.map(c=>c.clave));
  liq.conceptos=liq.conceptos.filter(c=>c.origen!=='auto' || nuevas.has(c.clave) || c.editado);
  calc.conceptos.forEach(nc=>{
    if((liq.eliminados||[]).includes(nc.clave)) return;
    const ex=liq.conceptos.find(c=>c.clave===nc.clave);
    if(!ex) liq.conceptos.push(nc);
    else if(!ex.editado){ nc.id=ex.id; liq.conceptos[liq.conceptos.indexOf(ex)]=nc; }
  });
  liq.licencias=calc.licencias; liq.diasLic=calc.diasLic;
  liqRecalcularPorcentajes(liq);
  registrarHistorial(liq,'RECALCULADA','Se recalcularon los conceptos automáticos (se conservaron los modificados manualmente).');
}
function liqOrdenar(liq){
  return liq.conceptos.slice().sort((a,b)=>String(a.codigo).localeCompare(String(b.codigo),undefined,{numeric:true}));
}
function liqNombreSujeto(liq){
  const p=liqPersona({tipo:liq.sujetoTipo,id:liq.sujetoId});
  return p?p.nombre:'—';
}
function liqDiasLicTotales(liq){
  const d=liq.diasLic||{}; const total=(d.LA||0)+(d.LB||0)+(d.LC||0)+(d.LG||0);
  return {total:Math.min(liqRango(liq.periodo).n,total), sinGoce:d.LC||0, parcial:d.LB||0, conGoce:(d.LA||0)+(d.LG||0)};
}

// ══════════════════ SECCIÓN "LIQUIDACIONES" (Administrador) ══════════════════
let liqPeriodoSel = new Date().toISOString().slice(0,7);
let _liqVolverFn = null;
function liqEstadoBadge(e){
  const m={Borrador:['#fffbeb','#fde68a','#92400e'], Liquidada:['#f0fdf4','#86efac','#166534'], 'Sin generar':['#f1f5f9','#cbd5e1','#475569']};
  const s=m[e]||m['Sin generar'];
  return `<span style="background:${s[0]};border:1px solid ${s[1]};color:${s[2]};font-size:10.5px;font-weight:800;padding:2px 9px;border-radius:10px;text-transform:uppercase;white-space:nowrap">${e}</span>`;
}
function renderLiquidaciones(){
  if(!puedeLiquidar()) return `${sectionHeader('Liquidaciones')}<div class="alert-info">Las liquidaciones las gestiona el Administrador.</div>`;
  liqPregenerar(liqPeriodoSel);          // las liquidaciones del mes quedan pre-generadas
  const r=liqRango(liqPeriodoSel), inst=instActual()||{};
  const filas=[]; let sumRem=0,sumNo=0,sumDed=0,sumNeto=0, cantGen=0, cantBorr=0; const agentes=new Set();
  const items=[];
  liqListaSujetos().forEach(suj=>{
    const persona=liqPersona(suj); if(!persona) return;
    const mods=new Set(liqModalidadesSujeto(suj,r));
    liqLista().filter(l=>l.sujetoTipo===suj.tipo && l.sujetoId===suj.id && l.periodo===liqPeriodoSel).forEach(l=>mods.add(l.modalidad));
    LIQ_MODALIDADES.filter(m=>mods.has(m)).forEach(m=>items.push({suj,persona,m}));
  });
  items.sort((a,b)=>String(a.persona.nombre).localeCompare(String(b.persona.nombre),'es')||a.m.localeCompare(b.m));
  items.forEach(({suj,persona,m})=>{
    agentes.add(suj.tipo+suj.id);
    const servicios=liqServicios(suj,r,m);
    const liq=liqFind(suj.tipo,suj.id,liqPeriodoSel,m);
    let tot=null, dl=null;
    if(liq){ tot=liqTotales(liq); dl=liqDiasLicTotales(liq); cantGen++; if(liq.estado==='Borrador') cantBorr++; sumRem+=tot.rem; sumNo+=tot.norem; sumDed+=tot.ded; sumNeto+=tot.neto; }
    const resumen=servicios.map(s=>s.kind==='desig'?(m==='cargo'?s.d.cargo:`${s.d.horas||0} hs${s.d.materia?' · '+s.d.materia:''}`):'Preceptor/a').join(' + ')||'—';
    filas.push(`<tr style="border-bottom:1px solid #f1f5f9">
      <td style="padding:9px 12px"><div style="font-weight:700;color:#1a3a5c">${persona.nombre}</div><div style="font-size:11px;color:#94a3b8">DNI ${persona.dni||'—'}${suj.tipo==='preceptor'?' · Preceptor/a':''}</div></td>
      <td style="padding:9px 12px">${liqModBadge(m)}</td>
      <td style="padding:9px 12px;font-size:12px;color:#475569">${resumen}</td>
      <td style="padding:9px 12px;text-align:center;font-size:12px">${dl?(dl.total?`<strong>${dl.total}</strong>${dl.sinGoce?`<div style="font-size:10.5px;color:#991b1b">${dl.sinGoce} s/goce</div>`:''}`:'—'):'<span style="color:#cbd5e1">—</span>'}</td>
      <td style="padding:9px 12px;text-align:right">${tot?liqMoney(tot.rem+tot.norem):'—'}</td>
      <td style="padding:9px 12px;text-align:right;color:#991b1b">${tot?liqMoney(tot.ded):'—'}</td>
      <td style="padding:9px 12px;text-align:right;font-weight:800;color:#166534">${tot?liqMoney(tot.neto):'—'}</td>
      <td style="padding:9px 12px;text-align:center">${liqEstadoBadge(liq?liq.estado:'Sin generar')}</td>
      <td style="padding:9px 12px;text-align:center;white-space:nowrap">${liq
        ? `<button class="btn btn-ghost btn-sm" onclick="liqAbrirDesdeLista(${liq.id})">✏️ ${liq.estado==='Liquidada'?'Ver':'Editar'}</button> <button class="btn btn-ghost btn-sm" onclick="liqVerRecibo(${liq.id})">🧾 Recibo</button>${liq.estado==='Liquidada'?'':` <button class="btn btn-danger btn-sm" title="Eliminar liquidación" onclick="liqEliminar(${liq.id},'lista')">🗑</button>`}`
        : `<button class="btn btn-primary btn-sm" onclick="liqGenerarUno('${suj.tipo}',${suj.id},'${m}')">⚙️ Generar</button>`}</td>
    </tr>`);
  });
  const cabecera=['Agente','Liquidación','Servicios','Días de licencia','Haberes brutos','Deducciones','Neto a percibir','Estado',''];
  return `${sectionHeader('💰 Liquidación de Haberes')}
    <div class="alert-info" style="margin-bottom:14px;font-size:12.5px">
      <strong>🏫 ${inst.nombre||'Escuela'}</strong> — las liquidaciones se hacen <strong>por escuela</strong> y de forma <strong>separada para cargos y horas cátedra</strong>. Quedan <strong>pre-generadas</strong> para todo el mes (del <strong>1 al ${r.n}</strong>) y descuentan los <strong>días de licencia</strong> según el código de pago (LA/LG con goce, LB 50%, LC sin goce). Podés abrir cada una para agregar, modificar o quitar conceptos. <em>Importes de simulación — ajustables en Parámetros.</em>
    </div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin-bottom:16px">
      <div style="min-width:170px"><label class="form-label">Período</label><input type="month" id="liq-periodo" class="form-input" value="${liqPeriodoSel}" onchange="liqCambiarPeriodo(this.value)"></div>
      <button class="btn btn-primary" onclick="liqGenerarTodos()">⚙️ Generar / completar período</button>
      <button class="btn btn-success" onclick="liqLiquidarTodos()"${cantBorr?'':' disabled'}>✅ Liquidar borradores (${cantBorr})</button>
      <button class="btn btn-danger" onclick="liqEliminarBorradores()"${cantBorr?'':' disabled'}>🗑 Eliminar borradores (${cantBorr})</button>
      <button class="btn btn-ghost" onclick="liqAbrirParametros()">🛠️ Parámetros</button>
    </div>
    <div style="font-weight:800;color:#1a3a5c;margin-bottom:8px">${liqPeriodoLabel(liqPeriodoSel)} (1 al ${r.n}) — ${agentes.size} agente${agentes.size===1?'':'s'} · ${cantGen} liquidacion${cantGen===1?'':'es'} generada${cantGen===1?'':'s'}</div>
    <div class="table-wrap"><table><thead><tr>${cabecera.map((h,i)=>`<th style="${i>=4&&i<=6?'text-align:right':i===3||i===7?'text-align:center':''}">${h}</th>`).join('')}</tr></thead>
      <tbody>${filas.join('')||'<tr><td colspan="9" class="empty-msg">Ningún agente tiene servicios en este período.</td></tr>'}</tbody>
      ${cantGen?`<tfoot><tr style="background:#f1f5f9;font-weight:800"><td colspan="4" style="padding:10px 12px;text-align:right">Totales del período</td><td style="padding:10px 12px;text-align:right">${liqMoney(sumRem+sumNo)}</td><td style="padding:10px 12px;text-align:right;color:#991b1b">${liqMoney(sumDed)}</td><td style="padding:10px 12px;text-align:right;color:#166534">${liqMoney(sumNeto)}</td><td colspan="2"></td></tr></tfoot>`:''}
    </table></div>`;
}
function liqCambiarPeriodo(p){ if(!/^\d{4}-\d{2}$/.test(p||'')) return; liqPeriodoSel=p; navigate('liquidaciones'); }
function liqGenerarUno(tipo,id,mod){
  if(!puedeLiquidar()) return;
  liqGenerar({tipo,id},liqPeriodoSel,mod);
  guardarEstado(); navigate('liquidaciones');
}
function liqGenerarTodos(){
  if(!puedeLiquidar()) return;
  const r=liqRango(liqPeriodoSel); let nuevas=0;
  liqListaSujetos().forEach(suj=>{
    if(!liqPersona(suj)) return;
    liqModalidadesSujeto(suj,r).forEach(m=>{ if(!liqFind(suj.tipo,suj.id,liqPeriodoSel,m)){ liqGenerar(suj,liqPeriodoSel,m); nuevas++; } });
  });
  guardarEstado();
  showToast(nuevas?`✅ ${nuevas} liquidación(es) generada(s)`:'No había agentes pendientes de generar', nuevas?'#166534':'#475569');
  navigate('liquidaciones');
}
function liqLiquidarTodos(){
  if(!puedeLiquidar()) return;
  const bs=liqLista().filter(l=>l.periodo===liqPeriodoSel && l.estado==='Borrador');
  if(!bs.length) return;
  liqConfirmar(`¿Marcar como <strong>LIQUIDADAS</strong> ${bs.length} liquidación(es) de ${liqPeriodoLabel(liqPeriodoSel)}? Quedarán bloqueadas para edición (podés reabrirlas una por una).`, ()=>{
    bs.forEach(l=>{ l.estado='Liquidada'; registrarHistorial(l,'LIQUIDADA','Liquidación cerrada por '+nombreActor()+'.'); });
    guardarEstado(); showToast('✅ Liquidaciones cerradas','#166534'); navigate('liquidaciones');
  }, 'Liquidar');
}
function liqEliminar(id,desde,origen,legajoId){
  if(!puedeLiquidar()) return;
  const l=liqLista().find(x=>x.id===id); if(!l) return;
  if(l.estado==='Liquidada'){ alert('Una liquidación ya liquidada no se puede eliminar: reabrila primero.'); return; }
  liqConfirmar(`¿Eliminar la liquidación de <strong>${liqNombreSujeto(l)}</strong> (${liqModLabel(l.modalidad).toLowerCase()}) — ${liqPeriodoLabel(l.periodo)}? Se pierden sus conceptos y modificaciones.`, ()=>{
    liqExcluidas().push(liqKey(l.sujetoTipo,l.sujetoId,l.modalidad,l.periodo));
    DB.liquidaciones=liqLista().filter(x=>x.id!==id);
    guardarEstado(); showToast('🗑 Liquidación eliminada','#991b1b');
    if(desde==='legajo'){ const f=liqVolverLegajo(origen,legajoId); if(f) f(); }
    else navigate('liquidaciones');
  }, 'Eliminar');
}
function liqEliminarBorradores(){
  if(!puedeLiquidar()) return;
  const bs=liqLista().filter(l=>l.periodo===liqPeriodoSel && l.estado==='Borrador');
  if(!bs.length) return;
  liqConfirmar(`¿Eliminar ${bs.length} liquidación(es) en borrador de ${liqPeriodoLabel(liqPeriodoSel)}? Las ya liquidadas no se tocan.`, ()=>{
    bs.forEach(l=>liqExcluidas().push(liqKey(l.sujetoTipo,l.sujetoId,l.modalidad,l.periodo)));
    DB.liquidaciones=liqLista().filter(l=>!(l.periodo===liqPeriodoSel && l.estado==='Borrador'));
    guardarEstado(); showToast('🗑 Borradores eliminados','#991b1b'); navigate('liquidaciones');
  }, 'Eliminar');
}
function liqAbrirDesdeLista(id){ _liqVolverFn=()=>navigate('liquidaciones'); abrirLiquidacion(id); }

// ══════════════════ DETALLE / EDICIÓN DE UNA LIQUIDACIÓN ══════════════════
function abrirLiquidacion(id){
  const liq=liqLista().find(l=>l.id===id); if(!liq) return;
  if(!puedeLiquidar()) return;
  const mc=document.querySelector('.main-content'); if(!mc) return;
  const persona=liqPersona({tipo:liq.sujetoTipo,id:liq.sujetoId})||{};
  const bloqueada=liq.estado==='Liquidada';
  const tot=liqTotales(liq), dl=liqDiasLicTotales(liq);
  const tipoLbl={rem:'Remunerativo',norem:'No remunerativo',ded:'Deducción'};
  const tipoCol={rem:'#166534',norem:'#0e7490',ded:'#991b1b'};
  const filas=liqOrdenar(liq).map(c=>`<tr style="border-bottom:1px solid #f1f5f9">
      <td style="padding:8px 12px;font-family:monospace;font-weight:700">${c.codigo}</td>
      <td style="padding:8px 12px">${c.detalle}${c.origen==='manual'?' <span style="font-size:10px;background:#ede9fe;color:#6d28d9;border-radius:6px;padding:1px 6px;font-weight:700">MANUAL</span>':(c.editado?' <span style="font-size:10px;background:#fef3c7;color:#92400e;border-radius:6px;padding:1px 6px;font-weight:700">MODIFICADO</span>':'')}</td>
      <td style="padding:8px 12px;font-size:12px;color:${tipoCol[c.tipo]};font-weight:700">${tipoLbl[c.tipo]}</td>
      <td style="padding:8px 12px;text-align:center;font-size:12px">${c.porcentaje!=null&&!c.editado?c.porcentaje+'%':''}</td>
      <td style="padding:8px 12px;text-align:right;font-weight:700;color:${tipoCol[c.tipo]}">${liqMoney(c.importe)}</td>
      <td style="padding:8px 12px;text-align:center;white-space:nowrap">${bloqueada?'':`<button class="btn btn-ghost btn-sm" onclick="liqEditarConcepto(${liq.id},${c.id})">✏️</button> <button class="btn btn-danger btn-sm" onclick="liqEliminarConcepto(${liq.id},${c.id})">🗑</button>`}</td>
    </tr>`).join('');
  const licFilas=(liq.licencias||[]).map(l=>`<tr style="border-bottom:1px solid #f1f5f9"><td style="padding:6px 12px;font-size:12px">${l.tipo}</td><td style="padding:6px 12px;text-align:center;font-size:12px">${fmtDate(l.desde)} → ${fmtDate(l.hasta)}</td><td style="padding:6px 12px;text-align:center;font-size:12px"><strong>${l.diasPeriodo}</strong></td><td style="padding:6px 12px;text-align:center;font-size:12px">${l.codigo} — ${l.label} (${l.pct}%)</td><td style="padding:6px 12px;font-size:11px;color:#6d28d9">${l.nroExp||'—'}</td></tr>`).join('');
  mc.scrollTop=0;
  mc.innerHTML=`<div style="width:100%">
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px;flex-wrap:wrap">
      <button class="btn btn-ghost btn-sm" onclick="liqVolver()">← Volver</button>
      <h2 style="font-size:19px;color:#1a3a5c;font-weight:800;margin:0;flex:1">💰 Liquidación — ${persona.nombre||'—'} <span style="font-size:14px;color:#64748b;font-weight:600">· ${liqPeriodoLabel(liq.periodo)} (1 al ${liqRango(liq.periodo).n})</span> ${liqModBadge(liq.modalidad)} ${liqEstadoBadge(liq.estado)}</h2>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px">
      ${bloqueada
        ? `<button class="btn btn-ghost" onclick="liqReabrir(${liq.id})">🔓 Reabrir</button>`
        : `<button class="btn btn-ghost" onclick="liqAgregarConcepto(${liq.id})">➕ Agregar concepto</button>
           <button class="btn btn-ghost" onclick="liqRecalcularUI(${liq.id})">↻ Recalcular automáticos</button>
           <button class="btn btn-success" onclick="liqCerrar(${liq.id})">✅ Liquidar</button>
           <button class="btn btn-danger" onclick="liqEliminar(${liq.id},'editor')">🗑 Eliminar liquidación</button>`}
      <button class="btn btn-ghost" onclick="liqVerRecibo(${liq.id})">🧾 Ver recibo</button>
    </div>
    <div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:10px;padding:12px 16px;margin-bottom:16px;font-size:12.5px;color:#0c4a6e;display:flex;gap:22px;flex-wrap:wrap">
      <div><strong>Escuela:</strong> ${liq.escuela||(instActual()||{}).nombre||'—'}</div><div><strong>DNI:</strong> ${persona.dni||'—'}</div><div><strong>CUIL:</strong> ${persona.cuil||'—'}</div>
      <div><strong>Días de licencia en el período:</strong> ${dl.total} (con goce ${dl.conGoce} · 50% ${dl.parcial} · sin goce ${dl.sinGoce})</div>
    </div>
    ${(liq.licencias||[]).length?`<div style="background:#fff;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:16px;overflow:hidden">
      <div style="background:#f1f5f9;padding:8px 14px;font-size:11.5px;font-weight:800;color:#475569;text-transform:uppercase">📋 Licencias que inciden en este período</div>
      <table style="width:100%;border-collapse:collapse"><thead><tr style="background:#f8fafc"><th style="padding:6px 12px;text-align:left;font-size:11px;color:#64748b">Tipo</th><th style="padding:6px 12px;font-size:11px;color:#64748b">Vigencia</th><th style="padding:6px 12px;font-size:11px;color:#64748b">Días del mes</th><th style="padding:6px 12px;font-size:11px;color:#64748b">Código de pago</th><th style="padding:6px 12px;text-align:left;font-size:11px;color:#64748b">Expediente</th></tr></thead><tbody>${licFilas}</tbody></table></div>`:''}
    <div class="table-wrap"><table><thead><tr><th>Código</th><th>Detalle</th><th>Tipo</th><th style="text-align:center">%</th><th style="text-align:right">Importe</th><th></th></tr></thead>
      <tbody>${filas||'<tr><td colspan="6" class="empty-msg">Sin conceptos. Agregá uno manualmente.</td></tr>'}</tbody></table></div>
    <div style="display:flex;gap:12px;flex-wrap:wrap;margin:16px 0">
      <div style="flex:1;min-width:160px;background:#f0fdf4;border:1px solid #86efac;border-radius:10px;padding:12px 16px"><div style="font-size:11px;color:#166534;font-weight:700">TOTAL REMUNERATIVO</div><div style="font-size:18px;font-weight:800;color:#166534">${liqMoney(tot.rem)}</div></div>
      <div style="flex:1;min-width:160px;background:#ecfeff;border:1px solid #a5f3fc;border-radius:10px;padding:12px 16px"><div style="font-size:11px;color:#0e7490;font-weight:700">TOTAL NO REMUNERATIVO</div><div style="font-size:18px;font-weight:800;color:#0e7490">${liqMoney(tot.norem)}</div></div>
      <div style="flex:1;min-width:160px;background:#fef2f2;border:1px solid #fca5a5;border-radius:10px;padding:12px 16px"><div style="font-size:11px;color:#991b1b;font-weight:700">TOTAL DEDUCCIONES</div><div style="font-size:18px;font-weight:800;color:#991b1b">${liqMoney(tot.ded)}</div></div>
      <div style="flex:1;min-width:160px;background:#1a3a5c;border-radius:10px;padding:12px 16px"><div style="font-size:11px;color:#bfdbfe;font-weight:700">NETO A PERCIBIR</div><div style="font-size:20px;font-weight:900;color:#fff">${liqMoney(tot.neto)}</div></div>
    </div>
    <div class="form-group"><label class="form-label">Observaciones</label>
      <textarea id="liq-obs" class="form-input" style="min-height:60px"${bloqueada?' disabled':''} onchange="liqGuardarObs(${liq.id},this.value)">${liq.observaciones||''}</textarea></div>
  </div>`;
}
function liqVolver(){ const f=_liqVolverFn; _liqVolverFn=null; if(typeof f==='function') f(); else navigate('liquidaciones'); }
function liqRefrescar(id){ abrirLiquidacion(id); guardarEstado(); }
function liqGuardarObs(id,val){ const l=liqLista().find(x=>x.id===id); if(l){ l.observaciones=val; guardarEstado(); } }
function liqRecalcularUI(id){
  const l=liqLista().find(x=>x.id===id); if(!l||l.estado==='Liquidada') return;
  liqRecalcular(l); liqRefrescar(id); showToast('↻ Conceptos automáticos recalculados','#166534');
}
function liqCerrar(id){
  const l=liqLista().find(x=>x.id===id); if(!l) return;
  return liqConfirmar('¿Marcar esta liquidación como <strong>LIQUIDADA</strong>? Quedará bloqueada para edición (podés reabrirla).', ()=>liqCerrarOk(id), 'Liquidar');
}
function liqCerrarOk(id){
  const l=liqLista().find(x=>x.id===id); if(!l) return;
  l.estado='Liquidada'; registrarHistorial(l,'LIQUIDADA','Liquidación cerrada por '+nombreActor()+'.');
  liqRefrescar(id); showToast('✅ Liquidación cerrada','#166534');
}
function liqReabrir(id){
  const l=liqLista().find(x=>x.id===id); if(!l) return;
  return liqConfirmar('¿Reabrir esta liquidación para editarla?', ()=>liqReabrirOk(id), 'Reabrir');
}
function liqReabrirOk(id){
  const l=liqLista().find(x=>x.id===id); if(!l) return;
  l.estado='Borrador'; registrarHistorial(l,'REABIERTA','Reabierta por '+nombreActor()+'.');
  liqRefrescar(id);
}
function liqAgregarConcepto(liqId){ liqFormConcepto(liqId,null); }
function liqEditarConcepto(liqId,cid){ liqFormConcepto(liqId,cid); }
function liqFormConcepto(liqId,cid){
  const liq=liqLista().find(l=>l.id===liqId); if(!liq||liq.estado==='Liquidada') return;
  const mc=document.getElementById('modal-container'); if(!mc) return;
  const c=cid?liq.conceptos.find(x=>x.id===cid):null;
  const esPct=!!(c&&c.porcentaje!=null&&!c.editado);
  mc.innerHTML=`<div class="modal-overlay" onclick="if(event.target===this) liqCerrarForm()">
    <div class="modal-box" style="width:520px">
      <div class="modal-header"><div class="modal-title">${c?'Modificar':'Agregar'} concepto</div><button class="modal-close" onclick="liqCerrarForm()">×</button></div>
      <div class="form-grid-2">
        ${formGroup('Código',`<input id="lq-codigo" class="form-input" value="${c?c.codigo:''}" placeholder="ej: 2001">`,true)}
        ${formGroup('Tipo',`<select id="lq-tipo" class="form-input">${[['rem','Remunerativo'],['norem','No remunerativo'],['ded','Deducción']].map(([v,l])=>`<option value="${v}"${c&&c.tipo===v?' selected':''}>${l}</option>`).join('')}</select>`,true)}
      </div>
      ${formGroup('Detalle',`<input id="lq-detalle" class="form-input" value="${c?String(c.detalle).replace(/"/g,'&quot;'):''}" placeholder="ej: Bonificación por zona">`,true)}
      <div class="form-grid-2">
        ${formGroup('Modo',`<select id="lq-modo" class="form-input" onchange="liqToggleModo()"><option value="fijo"${esPct?'':' selected'}>Importe fijo</option><option value="pct"${esPct?' selected':''}>% sobre remunerativo</option></select>`)}
        ${formGroup('<span id="lq-valor-lbl">'+(esPct?'Porcentaje':'Importe ($)')+'</span>',`<input id="lq-valor" type="number" step="0.01" class="form-input" value="${c?(esPct?c.porcentaje:c.importe):''}">`,true)}
      </div>
      <div class="form-actions"><button class="btn btn-ghost" onclick="liqCerrarForm()">Cancelar</button>
        <button class="btn btn-primary" onclick="liqGuardarConcepto(${liqId},${cid||'null'})">💾 Guardar</button></div>
    </div></div>`;
}
function liqToggleModo(){ const m=document.getElementById('lq-modo').value, l=document.getElementById('lq-valor-lbl'); if(l) l.textContent=m==='pct'?'Porcentaje':'Importe ($)'; }
// Confirmación propia (window.confirm puede estar bloqueado en algunos visores)
let _liqConfirmFn=null;
function liqConfirmar(msg, fn, textoBtn){
  const mc=document.getElementById('modal-container');
  if(!mc){ if(confirm(msg.replace(/<[^>]+>/g,''))) fn(); return; }
  _liqConfirmFn=fn;
  mc.innerHTML=`<div class="modal-overlay" onclick="if(event.target===this) liqCerrarForm()">
    <div class="modal-box" style="width:440px"><div class="modal-header"><div class="modal-title">Confirmar</div><button class="modal-close" onclick="liqCerrarForm()">×</button></div>
      <div style="font-size:13.5px;color:#334155;line-height:1.6;margin-bottom:16px">${msg}</div>
      <div class="form-actions"><button class="btn btn-ghost" onclick="liqCerrarForm()">Cancelar</button>
      <button class="btn btn-danger" onclick="liqConfirmarOk()">${textoBtn||'Aceptar'}</button></div></div></div>`;
}
function liqConfirmarOk(){ const f=_liqConfirmFn; _liqConfirmFn=null; liqCerrarForm(); if(typeof f==='function') f(); }
function liqCerrarForm(){ const mc=document.getElementById('modal-container'); if(mc) mc.innerHTML=''; }
function liqGuardarConcepto(liqId,cid){
  const liq=liqLista().find(l=>l.id===liqId); if(!liq||liq.estado==='Liquidada') return;
  const codigo=(document.getElementById('lq-codigo')?.value||'').trim();
  const detalle=(document.getElementById('lq-detalle')?.value||'').trim();
  const tipo=document.getElementById('lq-tipo')?.value||'rem';
  const modo=document.getElementById('lq-modo')?.value||'fijo';
  const valor=parseFloat(document.getElementById('lq-valor')?.value);
  if(!codigo||!detalle||isNaN(valor)){ alert('Completá código, detalle y valor.'); return; }
  let c=cid?liq.conceptos.find(x=>x.id===cid):null;
  if(c){
    Object.assign(c,{codigo,detalle,tipo});
    if(modo==='pct'){ c.porcentaje=valor; c.baseDe=c.baseDe&&c.baseDe!=='basico'?c.baseDe:(tipo==='ded'?'remNeto':'rem'); c.editado=false; }
    else { c.importe=liqRound(valor); c.editado=true; c.porcentaje=c.porcentaje; }
    if(c.origen==='auto') c.editado=true;
    registrarHistorial(liq,'CONCEPTO MODIFICADO',`${codigo} ${detalle}`);
  } else {
    c={id:uid(), clave:null, codigo, detalle, tipo, origen:'manual', editado:false, porcentaje:null, baseDe:null, importe:0};
    if(modo==='pct'){ c.porcentaje=valor; c.baseDe=tipo==='ded'?'remNeto':'rem'; } else c.importe=liqRound(valor);
    liq.conceptos.push(c);
    registrarHistorial(liq,'CONCEPTO AGREGADO',`${codigo} ${detalle}`);
  }
  liqRecalcularPorcentajes(liq);
  liqCerrarForm(); liqRefrescar(liqId);
}
function liqEliminarConcepto(liqId,cid){
  const liq=liqLista().find(l=>l.id===liqId); if(!liq||liq.estado==='Liquidada') return;
  const c=liq.conceptos.find(x=>x.id===cid); if(!c) return;
  liqConfirmar(`¿Quitar el concepto <strong>${c.codigo} — ${c.detalle}</strong> de esta liquidación?`, ()=>{
    if(c.clave){ liq.eliminados=liq.eliminados||[]; if(!liq.eliminados.includes(c.clave)) liq.eliminados.push(c.clave); }
    liq.conceptos=liq.conceptos.filter(x=>x.id!==cid);
    registrarHistorial(liq,'CONCEPTO ELIMINADO',`${c.codigo} ${c.detalle}`);
    liqRecalcularPorcentajes(liq); liqRefrescar(liqId);
    showToast('🗑 Concepto eliminado','#991b1b');
  }, 'Quitar');
}

// ══════════════════ PARÁMETROS ══════════════════
function liqAbrirParametros(){
  const cfg=getLiqCfg();
  const mc=document.getElementById('modal-container'); if(!mc) return;
  mc.innerHTML=`<div class="modal-overlay" onclick="if(event.target===this) liqCerrarForm()">
    <div class="modal-box" style="width:560px;max-height:88vh;overflow:auto">
      <div class="modal-header"><div class="modal-title">Parámetros de liquidación</div><button class="modal-close" onclick="liqCerrarForm()">×</button></div>
      <div style="font-size:11.5px;color:#64748b;margin-bottom:10px">Valores de simulación. Al cambiarlos, usá "↻ Recalcular automáticos" en cada liquidación en borrador.</div>
      ${formGroup('Valor de la hora cátedra ($)',`<input id="lp-hora" type="number" class="form-input" value="${cfg.valorHoraCatedra}">`)}
      <div class="form-grid-2">
        ${Object.keys(cfg.cargoBasico).map((k,i)=>formGroup('Sueldo básico — '+k+' ($)',`<input id="lp-cargo-${i}" type="number" class="form-input" value="${cfg.cargoBasico[k]}">`)).join('')}
      </div>
      <div class="form-grid-2">
        ${formGroup('Asignación de clase (% s/ básico)',`<input id="lp-asig" type="number" step="0.01" class="form-input" value="${cfg.asignacionClasePct}">`)}
        ${formGroup('Estado docente (% s/ básico)',`<input id="lp-estdoc" type="number" step="0.01" class="form-input" value="${cfg.estadoDocentePct}">`)}
      </div>
      ${formGroup('Incentivo docente / conectividad — no remunerativo ($)',`<input id="lp-fonid" type="number" class="form-input" value="${cfg.fonid}">`)}
      <div class="form-grid-3">
        ${formGroup('Jubilación %',`<input id="lp-jub" type="number" step="0.01" class="form-input" value="${cfg.jubilacion}">`)}
        ${formGroup('Ley 19.032 %',`<input id="lp-ley" type="number" step="0.01" class="form-input" value="${cfg.ley19032}">`)}
        ${formGroup('Obra social %',`<input id="lp-os" type="number" step="0.01" class="form-input" value="${cfg.obraSocial}">`)}
      </div>
      ${formGroup('Escala de antigüedad (años:% separados por coma) — se aplica sobre sueldo básico + asignación de clase + estado docente',`<textarea id="lp-ant" class="form-input" style="min-height:60px">${cfg.antiguedad.map(x=>x.anios+':'+x.pct).join(', ')}</textarea>`)}
      <div class="form-actions"><button class="btn btn-ghost" onclick="liqCerrarForm()">Cancelar</button><button class="btn btn-primary" onclick="liqGuardarParametros()">💾 Guardar</button></div>
    </div></div>`;
}
function liqGuardarParametros(){
  const cfg=getLiqCfg(); const n=id=>parseFloat(document.getElementById(id)?.value);
  const escala=(document.getElementById('lp-ant')?.value||'').split(',').map(s=>s.trim()).filter(Boolean).map(s=>{const [a,p]=s.split(':').map(Number); return {anios:a,pct:p};}).filter(x=>!isNaN(x.anios)&&!isNaN(x.pct));
  if([n('lp-hora'),n('lp-fonid'),n('lp-jub'),n('lp-ley'),n('lp-os')].some(isNaN)){ alert('Revisá los valores numéricos.'); return; }
  cfg.valorHoraCatedra=n('lp-hora'); cfg.fonid=n('lp-fonid'); if(!isNaN(n('lp-asig'))) cfg.asignacionClasePct=n('lp-asig'); if(!isNaN(n('lp-estdoc'))) cfg.estadoDocentePct=n('lp-estdoc'); cfg.jubilacion=n('lp-jub'); cfg.ley19032=n('lp-ley'); cfg.obraSocial=n('lp-os');
  Object.keys(cfg.cargoBasico).forEach((k,i)=>{ const v=n('lp-cargo-'+i); if(!isNaN(v)) cfg.cargoBasico[k]=v; });
  if(escala.length) cfg.antiguedad=escala;
  guardarEstado(); liqCerrarForm(); showToast('✅ Parámetros guardados','#166534');
}

// ══════════════════ RECIBO DE HABERES ══════════════════
function liqReciboHTML(liq){
  const persona=liqPersona({tipo:liq.sujetoTipo,id:liq.sujetoId})||{};
  const inst=instActual()||{};
  const r=liqRango(liq.periodo), tot=liqTotales(liq), dl=liqDiasLicTotales(liq);
  const serv=liqServicios({tipo:liq.sujetoTipo,id:liq.sujetoId}, r, liq.modalidad);
  const hsTot=serv.filter(s=>s.kind==='desig').reduce((a,s)=>a+(parseInt(s.d.horas)||0),0);
  const cargo = liq.modalidad==='horas' ? 'HS. CÁTEDRA NIVEL MEDIO' : (serv.map(s=>s.kind==='desig'?s.d.cargo:'Preceptor/a').filter((v,i,a)=>a.indexOf(v)===i).join(' / ')||persona.cargo||'—').toUpperCase();
  const ocupacion = liq.modalidad==='horas'
    ? (serv.filter(s=>s.kind==='desig').map(s=>s.d.materia).filter((v,i,a)=>v&&a.indexOf(v)===i).join(', ')||'—')+` · ${hsTot} hs`
    : 'CARGO';
  const ant=liqAntiguedad(persona,r);
  const legajo=persona.nroLegajo||'-';
  const basicoTot=liq.conceptos.filter(c=>c.tipo==='rem'&&['1000','1001'].includes(c.codigo)).reduce((a,c)=>a+c.importe,0);
  const fechaPago=liq.fechaPago||r.fin;
  const num=n=>(Number(n)||0).toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2});
  const esc=t=>String(t==null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;');
  // CANT.: horas cátedra, años de antigüedad o porcentaje del concepto
  const cant=c=>{
    if(c.codigo==='1000'){ const m=String(c.detalle).match(/(\d+)\s*hs/); return m?m[1]:''; }
    if(c.codigo==='1002'){ const m=String(c.detalle).match(/(\d+)\s*años/); return m?m[1]:''; }
    if(c.porcentaje!=null && !c.editado) return Number(c.porcentaje).toFixed(2)+'%';
    return '';
  };
  const cl='border-bottom:1px solid #e5e7eb;padding:5px 8px;';
  const lineas=liqOrdenar(liq).map(c=>`<tr>
      <td style="${cl}text-align:center;color:#374151">${cant(c)}</td>
      <td style="${cl}"><strong>${c.codigo}</strong> - ${esc(c.detalle)}</td>
      <td style="${cl}text-align:right">${c.tipo==='rem'?num(c.importe):''}</td>
      <td style="${cl}text-align:right">${c.tipo==='norem'?num(c.importe):''}</td>
      <td style="${cl}text-align:right">${c.tipo==='ded'?'-'+num(c.importe):''}</td></tr>`).join('');
  const lbl='font-size:9.5px;color:#4b5563;text-transform:uppercase;letter-spacing:.2px';
  const val='font-weight:700;font-size:12.5px;margin-top:2px';
  const th='padding:6px 8px;font-weight:700;font-size:10.5px;white-space:nowrap;border-bottom:2px solid #111;background:#f3f4f6';
  const campo=(l,v,al)=>`<td style="padding:6px 8px;${al?'text-align:'+al:''}"><div style="${lbl}">${l}</div><div style="${val}">${v}</div></td>`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>Recibo de haberes</title>
  <style>body{font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#111;margin:18px}table{border-collapse:collapse;width:100%}@media print{body{margin:0}}</style></head><body>
  <table><tr>
    <td style="width:90px;text-align:center;vertical-align:middle"><div style="width:70px;height:70px;border:1px solid #9ca3af;border-radius:50%;margin:auto;display:flex;align-items:center;justify-content:center;font-size:9px;color:#6b7280">ESCUDO</div></td>
    <td style="text-align:center;vertical-align:middle"><div style="font-size:19px;font-weight:700">Gobierno de la Provincia de Entre Ríos</div><div style="font-size:15px;font-weight:700;margin-top:8px">RECIBO DE HABERES</div><div style="font-size:10px;color:#6b7280;margin-top:3px">${liq.modalidad==='cargo'?'Liquidación de CARGO':'Liquidación de HORAS CÁTEDRA'} · ORIGINAL</div></td>
    <td style="width:90px;text-align:center;vertical-align:middle"><div style="width:62px;height:62px;border:1px solid #9ca3af;margin:auto;display:flex;align-items:center;justify-content:center;font-size:9px;color:#6b7280">QR</div><div style="font-size:8.5px;color:#6b7280;margin-top:2px">Escaneá para verificar</div></td></tr></table>
  <table style="border-top:1px solid #d1d5db;border-bottom:1px solid #d1d5db;margin-top:6px"><tr>
    ${campo('Apellido y nombres',esc(persona.nombre||'—').toUpperCase())}${campo('D.N.I.',persona.dni||'—')}${campo('C.U.I.L.',persona.cuil||'—')}${campo('Legajo',legajo)}${campo('Antigüedad',`${ant.años||0}-${ant.meses||0}`)}${campo('Período',`${String(r.m).padStart(2,'0')}/${r.y}`)}</tr></table>
  <div style="padding:8px 8px 2px"><div style="font-weight:700;font-size:13px">${esc(inst.cue?inst.cue+' - ':'')}${esc((liq.escuela||inst.nombre||'—').toUpperCase())}</div><div style="color:#374151">${esc(inst.direccion||'')}${inst.direccion?' · ':''}CONSEJO GRAL. DE EDUCACIÓN</div></div>
  <table style="margin-bottom:6px"><tr>${campo('Escalafón','DOCENTES')}${campo('Cargo',esc(cargo))}${campo('Ocupación','&nbsp;')}</tr></table>
  <table style="table-layout:fixed;border-top:1px solid #d1d5db">
    <colgroup><col style="width:64px"><col><col style="width:130px"><col style="width:150px"><col style="width:125px"></colgroup>
    <tr><th style="${th};text-align:center">CANT.</th><th style="${th};text-align:left">CONCEPTO</th><th style="${th};text-align:right">REMUNERATIVOS</th><th style="${th};text-align:right">NO REMUNERATIVOS</th><th style="${th};text-align:right">DEDUCCIONES</th></tr>
    ${lineas}
    <tr style="height:10px"><td></td><td></td><td></td><td></td><td></td></tr>
    <tr style="background:#f3f4f6;font-weight:700"><td colspan="2" style="padding:7px 8px;text-align:right;border-top:2px solid #111">TOTALES</td><td style="padding:7px 8px;text-align:right;border-top:2px solid #111">${num(tot.rem)}</td><td style="padding:7px 8px;text-align:right;border-top:2px solid #111">${num(tot.norem)}</td><td style="padding:7px 8px;text-align:right;border-top:2px solid #111">-${num(tot.ded)}</td></tr>
    <tr><td colspan="4" style="padding:8px;text-align:right;font-weight:700">LÍQUIDO A PAGAR</td><td style="padding:8px;text-align:right;font-weight:800;font-size:14px;border:2px solid #111">${num(tot.neto)}</td></tr>
  </table>
  <table style="border-top:1px solid #d1d5db;margin-top:6px"><tr>
    ${campo('Fecha de ingreso',fmtDate(fechaPrimeraDesignacion(persona))||'—')}${campo('Sueldo básico',num(basicoTot))}${campo('Fecha de pago',fmtDate(fechaPago))}${campo('Acreditado en',esc(persona.banco||'—'))}${campo('CBU',esc(persona.cbu||'—'))}</tr></table>
  <div style="padding:8px;border-top:1px solid #d1d5db"><strong>Importe neto en letras:</strong> ${liqNumeroALetras(tot.neto)}</div>
  <div style="padding:2px 8px"><strong>Antigüedad reconocida:</strong> ${ant.años||0} años, ${ant.meses||0} meses, ${ant.dias||0} días</div>
  <div style="padding:2px 8px 8px"><strong>Licencias en el período:</strong> ${dl.total?`${dl.total} día(s) — con goce ${dl.conGoce}, con goce 50% ${dl.parcial}, sin goce ${dl.sinGoce}`:'Sin licencias'}</div>
  <table style="margin-top:8px"><tr><td style="width:50%;padding:12px 8px;font-size:10px;color:#4b5563;vertical-align:bottom">Recibo original para el empleador, firmado por el empleado. Los recibos de haberes no generan derechos irrevocables: en caso de contener errores conceptuales o de cómputo serán susceptibles de corrección.</td><td style="height:70px;vertical-align:bottom;text-align:center;border-top:1px solid #111;font-weight:700;font-size:11px;padding-top:4px">FIRMA DEL EMPLEADO</td></tr></table>
  ${liq.estado!=='Liquidada'?'<div style="margin-top:8px;font-size:11px;color:#b45309;text-align:center">⚠️ Liquidación en BORRADOR — no válida hasta ser liquidada.</div>':''}
  <div style="margin-top:10px;padding-top:6px;border-top:1px solid #e5e7eb;font-size:9.5px;color:#6b7280;display:flex;justify-content:space-between"><span>Sistema de Gestión Escolar — importes de simulación</span><span>Página 1 de 1</span></div>
  </body></html>`;
}
function liqVolverLegajo(origen,legajoId){
  if(origen==='admin') return ()=>abrirLegajoAdmin(legajoId,'liquidaciones');
  if(origen==='propio') return ()=>abrirLegajoPropio(legajoId,'liquidaciones');
  if(origen==='prec-admin') return ()=>abrirLegajoPropioPrec(legajoId,'liquidaciones','admin');
  if(origen==='prec-propio') return ()=>abrirLegajoPropioPrec(legajoId,'liquidaciones','propio');
  return null;
}
function liqVerRecibo(id,origen,legajoId,instId){
  if(instId && instId!==currentInstitucionId){
    // recibo de otra institución del mismo agente: sólo si es propio y está liquidado
    const data=INST_DATA[instId]; const l=data&&(data.liquidaciones||[]).find(x=>x.id===id);
    if(!l || l.estado!=='Liquidada' || !currentUser || !currentUser.docenteId) return;
    if(!liqInstitucionesDelAgente(currentUser.docenteId).some(f=>f.instId===instId && f.docId===l.sujetoId)) return;
    const html=liqEnInstitucion(instId, ()=>{ if(!l.modalidad) l.modalidad=(l.conceptos||[]).some(c=>c.codigo==='1000')?'horas':'cargo'; return liqReciboHTML(l); });
    mostrarDocumentoImprimible(html,'Recibo de haberes — '+liqPeriodoLabel(l.periodo));
    if(origen) _modalReturnFn=liqVolverLegajo(origen,legajoId);
    return;
  }
  const liq=liqLista().find(l=>l.id===id); if(!liq) return;
  const enEditor=!!document.getElementById('liq-obs');
  const propio=currentUser && ((currentUser.docenteId&&liq.sujetoTipo==='docente'&&liq.sujetoId===currentUser.docenteId)||(currentUser.preceptorId&&liq.sujetoTipo==='preceptor'&&liq.sujetoId===currentUser.preceptorId));
  if(!(puedeLiquidar()||(propio&&liq.estado==='Liquidada'))) return;
  mostrarDocumentoImprimible(liqReciboHTML(liq),'Recibo de haberes — '+liqPeriodoLabel(liq.periodo));
  // Al cerrar el recibo se vuelve al lugar de origen (editor, legajo o listado)
  if(enEditor) _modalReturnFn=()=>abrirLiquidacion(id);
  else if(origen) _modalReturnFn=liqVolverLegajo(origen,legajoId);
}

// ══════════════════ PESTAÑA "LIQUIDACIONES" DEL LEGAJO ══════════════════
// modo: 'admin' (liquida/edita) · 'ver' (sólo recibos liquidados) · 'oculto' (otros roles)
// origen/legajoId: desde qué legajo se abrió (para volver a la misma pestaña)
// Mismo agente (nombre + DNI) en todas las instituciones donde trabaja: {instId, inst, data, docId}
function liqInstitucionesDelAgente(docenteId){
  const base=(DB.docentes||[]).find(d=>d.id===docenteId); const out=[];
  if(base && base.dni){
    Object.keys(INST_DATA).forEach(k=>{
      const data=INST_DATA[k]; if(!data||!data.docentes) return;
      data.docentes.filter(d=>_normDni(d.dni)===_normDni(base.dni) && _normNombrePersona(d.nombre)===_normNombrePersona(base.nombre))
        .forEach(d=>out.push({instId:parseInt(k), inst:INSTITUCIONES.find(i=>i.id===parseInt(k)), data, docId:d.id}));
    });
  }
  if(!out.some(o=>o.instId===currentInstitucionId)) out.push({instId:currentInstitucionId, inst:instActual(), data:DB, docId:docenteId});
  return out;
}
// Ejecuta fn con el contexto (DB / institución actual) de otra institución
function liqEnInstitucion(instId, fn){
  if(instId===currentInstitucionId || !INST_DATA[instId]) return fn();
  const dbPrev=DB, instPrev=currentInstitucionId;
  try{ DB=INST_DATA[instId]; currentInstitucionId=instId; return fn(); }
  finally{ DB=dbPrev; currentInstitucionId=instPrev; }
}
function renderLiquidacionesLegajoHTML(sujTipo, sujId, modo, origen, legajoId){
  if(modo==='oculto') return `<div style="padding:28px;text-align:center;color:#94a3b8;font-size:13px">Las liquidaciones las gestiona el Administrador.</div>`;
  if(modo==='admin') liqPregenerarSujeto({tipo:sujTipo,id:sujId}, new Date().toISOString().slice(0,7));
  // Un recibo por cada institución en la que trabaja el agente (el docente ve todas)
  const fuentes = (sujTipo==='docente' && modo==='ver') ? liqInstitucionesDelAgente(sujId) : [{instId:currentInstitucionId, inst:instActual(), data:DB, docId:sujId}];
  const lista=[];
  fuentes.forEach(f=>{
    liqEnInstitucion(f.instId, ()=>{
      liqLista().filter(l=>l.sujetoTipo===sujTipo && l.sujetoId===f.docId).forEach(l=>lista.push({l, instId:f.instId, instNombre:l.escuela||(f.inst&&f.inst.nombre)||'—', t:liqTotales(l)}));
    });
  });
  lista.sort((a,b)=>b.l.periodo.localeCompare(a.l.periodo)||a.instNombre.localeCompare(b.instNombre,'es')||a.l.modalidad.localeCompare(b.l.modalidad));
  const filas=lista.map(({l,instId,instNombre,t})=>{ const oculto=modo==='ver' && l.estado!=='Liquidada'; return `<tr style="border-bottom:1px solid #f1f5f9${oculto?';opacity:.75':''}">
    <td style="padding:9px 12px;font-weight:700">${liqPeriodoLabel(l.periodo)}</td>
    <td style="padding:9px 12px;font-size:12px;color:#1a3a5c;font-weight:600">🏫 ${instNombre}</td>
    <td style="padding:9px 12px">${liqModBadge(l.modalidad)}</td>
    <td style="padding:9px 12px;text-align:right">${oculto?'—':liqMoney(t.rem+t.norem)}</td><td style="padding:9px 12px;text-align:right;color:#991b1b">${oculto?'—':liqMoney(t.ded)}</td>
    <td style="padding:9px 12px;text-align:right;font-weight:800;color:#166534">${oculto?'—':liqMoney(t.neto)}</td>
    <td style="padding:9px 12px;text-align:center">${oculto?'<span style="background:#f1f5f9;border:1px solid #cbd5e1;color:#475569;font-size:10.5px;font-weight:800;padding:2px 9px;border-radius:10px;text-transform:uppercase;white-space:nowrap">En preparación</span>':liqEstadoBadge(l.estado)}</td>
    <td style="padding:9px 12px;text-align:center;white-space:nowrap">${modo==='admin'?`<button class="btn btn-ghost btn-sm" onclick="liqAbrirDesdeLegajo(${l.id},'${origen}',${legajoId})">✏️ ${l.estado==='Liquidada'?'Ver':'Editar'}</button> `:''}${oculto?'':`<button class="btn btn-ghost btn-sm" onclick="liqVerRecibo(${l.id},'${origen}',${legajoId},${instId})">🧾 Recibo</button>`}${modo==='admin'&&l.estado!=='Liquidada'?` <button class="btn btn-danger btn-sm" title="Eliminar liquidación" onclick="liqEliminar(${l.id},'legajo','${origen}',${legajoId})">🗑</button>`:''}</td></tr>`; }).join('');
  const gen = modo==='admin' ? `<div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin-bottom:14px">
      <div><label class="form-label">Liquidar período</label><input type="month" id="liq-leg-periodo" class="form-input" value="${liqPeriodoSel}"></div>
      <button class="btn btn-primary" onclick="liqGenerarDesdeLegajo('${sujTipo}',${sujId},'${origen}',${legajoId})">⚙️ Generar / abrir</button></div>` : '';
  const nota = modo==='ver' ? `<div class="alert-info" style="margin-bottom:12px;font-size:12px">Se emite un recibo por cada institución en la que trabajás (y por cargo / horas). Podés verlo e imprimirlo cuando la liquidación sea cerrada por Administración. Hasta entonces figura <strong>En preparación</strong>.</div>` : '';
  return `${gen}${nota}<div class="table-wrap"><table><thead><tr><th>Período</th><th>Institución</th><th>Liquidación</th><th style="text-align:right">Haberes brutos</th><th style="text-align:right">Deducciones</th><th style="text-align:right">Neto</th><th style="text-align:center">Estado</th><th></th></tr></thead>
    <tbody>${filas||`<tr><td colspan="8" class="empty-msg">${modo==='ver'?'Todavía no hay liquidaciones para este agente.':'Sin liquidaciones generadas para este agente.'}</td></tr>`}</tbody></table></div>`;
}
function liqAbrirDesdeLegajo(id,origen,legajoId){ _liqVolverFn=liqVolverLegajo(origen,legajoId); abrirLiquidacion(id); }
function liqGenerarDesdeLegajo(tipo,id,origen,legajoId){
  if(!puedeLiquidar()) return;
  const p=document.getElementById('liq-leg-periodo')?.value;
  if(!/^\d{4}-\d{2}$/.test(p||'')){ alert('Elegí un período.'); return; }
  liqPeriodoSel=p;
  const mods=liqModalidadesSujeto({tipo,id},liqRango(p));
  if(!mods.length){ alert('El agente no tiene servicios en ese período.'); return; }
  const liqs=mods.map(m=>liqGenerar({tipo,id},p,m));
  guardarEstado();
  if(liqs.length===1) liqAbrirDesdeLegajo(liqs[0].id,origen,legajoId);
  else { showToast('✅ Liquidaciones de cargo y horas generadas','#166534'); const f=liqVolverLegajo(origen,legajoId); if(f) f(); }
}

let _antEditAdmin=null;   // id del agente cuya antigüedad está modificando el Administrador
function renderTabAntiguedad(doc, esAdmin){
  if(!doc) return '';
  const hoy=new Date().toISOString().split('T')[0];
  const ant=doc.antiguedad||{};
  const puedeModificar=esAdmin&&currentUser&&currentUser.rol==='admin';
  const editandoAdmin=puedeModificar&&_antEditAdmin===doc.id;
  const vistaAdmin=esAdmin;           // contexto (botones, notas)
  esAdmin=esAdmin&&!editandoAdmin;    // a partir de acá: «solo lectura»
  const desdeDoc=fechaPrimeraDesignacion(doc), periodos=periodosDesignacionAgente(doc);

  // Fila DOCENTE: suma de los períodos de las designaciones
  const antDoc=antigDocente(doc);

  // Fila NO DOCENTE: manual
  const antND={ años:ant.noDocente?.años||0, meses:ant.noDocente?.meses||0, dias:ant.noDocente?.dias||0 };
  const obsND=ant.noDocente?.obs||'';

  // Fila CERTIFICACIÓN DE SERVICIO: manual + fechas
  const antCS={ años:ant.certServicio?.años||0, meses:ant.certServicio?.meses||0, dias:ant.certServicio?.dias||0 };
  const obsCS=ant.certServicio?.obs||'';
  const csDesde=ant.certServicio?.desde||'';
  const csHasta=ant.certServicio?.hasta||'';

  // Fila TOTAL (Liq. Doc. + Ant. Complementaria)
  const total=sumarAntig(sumarAntig(antDoc, antND), antCS);

  // ── Estilos de la tabla oficial ──
  const thStyle='padding:10px 14px;text-align:center;color:#fff;font-size:12px;font-weight:700;white-space:nowrap;border-right:1px solid rgba(255,255,255,0.2)';
  const thLStyle='padding:10px 14px;text-align:left;color:#fff;font-size:12px;font-weight:700;border-right:1px solid rgba(255,255,255,0.2)';
  const tdNumStyle='padding:12px 14px;text-align:center;font-size:18px;font-weight:800;border-right:1px solid #e2e8f0;border-bottom:1px solid #f1f5f9';
  const tdLabelStyle='padding:12px 16px;font-weight:700;color:#1a3a5c;font-size:13px;border-right:1px solid #e2e8f0;border-bottom:1px solid #f1f5f9;vertical-align:middle';
  const tdTotalNumStyle='padding:12px 14px;text-align:center;font-size:20px;font-weight:900;border-right:1px solid rgba(255,255,255,0.2);color:#fff';
  const tdAldiaStyle='padding:12px 14px;text-align:center;font-size:12px;font-weight:600;color:#475569;border-bottom:1px solid #f1f5f9;vertical-align:middle';

  // helper para celdas numéricas (editable o solo-lectura)
  const numCell=(id,val,color,ro)=>ro
    ? `<td style="${tdNumStyle}color:${color}">${val}</td>`
    : `<td style="${tdNumStyle}padding:4px"><input id="${id}" type="number" min="0" value="${val}"
        style="width:52px;text-align:center;border:none;font-size:17px;font-weight:800;color:${color};
        background:transparent;outline:none;font-family:inherit;padding:6px 2px"></td>`;

  // Fila generica
  const fila=(label,ant,color,ro,subId,obsVal,showFechas,csD,csH)=>`
    <tr>
      <td style="${tdLabelStyle}">${label}</td>
      ${numCell(subId?`ant-${subId}-a`:'',ant.años,color,ro)}
      ${numCell(subId?`ant-${subId}-m`:'',ant.meses,color,ro)}
      ${numCell(subId?`ant-${subId}-d`:'',ant.dias,color,ro)}
      <td style="${tdAldiaStyle}">
        <div style="font-size:11px;font-weight:700;color:#64748b">${fmtDate(hoy)}</div>
        <div style="font-size:10px;color:#94a3b8;margin-top:2px">al día</div>
      </td>
    </tr>
    ${(!ro&&obsVal!==undefined)||obsVal?`
    <tr>
      <td colspan="5" style="padding:4px 14px 12px;border-bottom:1px solid #f1f5f9">
        ${!ro
          ?`<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              <input id="ant-${subId}-obs" class="form-input" style="flex:1;font-size:12px;padding:5px 8px" 
                placeholder="Institución / detalle..." value="${obsVal||''}">
              ${showFechas?`
                <input id="ant-${subId}-desde" type="date" class="form-input" style="width:140px;font-size:12px;padding:5px 8px" value="${csD||''}">
                <input id="ant-${subId}-hasta" type="date" class="form-input" style="width:140px;font-size:12px;padding:5px 8px" value="${csH||''}">
              `:''}
            </div>`
          :`<div style="font-size:12px;color:#475569;padding:4px 0">
              ${obsVal?`📋 ${obsVal}`:''}
              ${showFechas&&csD?`<span style="margin-left:8px;color:#94a3b8">(${fmtDate(csD)} → ${fmtDate(csH)||'actualidad'})</span>`:''}
            </div>`}
      </td>
    </tr>`:''
  }`;

  const hist=(ant.historial||[]).slice().reverse();
  const histHTML=vistaAdmin&&hist.length?`<details style="margin-top:14px"><summary style="cursor:pointer;font-size:12.5px;font-weight:700;color:#475569">🕓 Modificaciones del Administrador (${hist.length})</summary>
      <div style="margin-top:8px">${hist.map(h=>`<div style="font-size:12px;color:#334155;padding:6px 0;border-bottom:1px solid #f1f5f9"><strong>${fmtDate(h.fecha)}</strong> · ${h.usuario||'—'} — ${h.motivo||''}<div style="color:#64748b;font-size:11.5px">${h.detalle||''}</div></div>`).join('')}</div></details>`:'';
  const notaEditable=editandoAdmin
    ? `<div class="alert-warning" style="margin-bottom:14px;font-size:12px">✏️ <strong>Modificación por el Administrador.</strong> Podés corregir los valores de No Docente y Certificación de Servicio. La antigüedad Docente se calcula siempre con las fechas de las designaciones. Indicá el motivo: queda registrado.</div>`
    : esAdmin
    ? `<div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;padding:10px 14px;font-size:12px;color:#0369a1;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <span>🔒 La antigüedad la registra el/la docente desde su portal, previa certificación.${puedeModificar?' Si es necesario, el Administrador puede corregirla.':''}</span>
        ${puedeModificar?`<button class="btn btn-primary btn-sm" onclick="antAdminEditar(${doc.id})">✏️ Modificar antigüedad</button>`:''}
      </div>`
    : `<div class="alert-info" style="margin-bottom:14px;font-size:12px">
        ✏️ Completá los campos de <strong>No Docente</strong> y <strong>Certificación de Servicio</strong>. 
        La antigüedad <em>Docente</em> se calcula automáticamente desde tu fecha de ingreso.
        Guardá los cambios para actualizar tu legajo.
      </div>`;

  return `
    ${notaEditable}

    <!-- Tabla oficial de antigüedad -->
    <div style="border-radius:12px;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,0.1);margin-bottom:20px">
      <table style="width:100%;border-collapse:collapse">
        <thead>
          <tr style="background:#1a3a5c">
            <th style="${thLStyle};min-width:220px">Concepto</th>
            <th style="${thStyle}">Años</th>
            <th style="${thStyle}">Meses</th>
            <th style="${thStyle}">Días</th>
            <th style="${thStyle};border-right:none">Al día</th>
          </tr>
        </thead>
        <tbody>
          <!-- DOCENTE (auto-calculado) -->
          <tr>
            <td style="${tdLabelStyle}">
              <div>Docente</div>
              <div style="font-size:10px;color:#94a3b8;margin-top:2px">
                Según ${periodos.length} período${periodos.length!==1?'s':''} de designación${desdeDoc?' · desde '+fmtDate(desdeDoc):''} · calculado al ${fmtDate(hoy)}
              </div>
              ${periodos.length?`<details style="margin-top:4px"><summary style="font-size:10.5px;color:#64748b;cursor:pointer;font-weight:600">Ver períodos</summary>
                <div style="font-size:10.5px;color:#475569;margin-top:3px;font-weight:500">${periodos.map(([x,y])=>`${fmtDate(x)} → ${fmtDate(y)}`).join('<br>')}</div></details>`:''}
            </td>
            <td style="${tdNumStyle}color:#1a3a5c">${antDoc.años}</td>
            <td style="${tdNumStyle}color:#1a3a5c">${antDoc.meses}</td>
            <td style="${tdNumStyle}color:#1a3a5c">${antDoc.dias}</td>
            <td style="${tdAldiaStyle}">
              <div style="font-size:11px;font-weight:700;color:#1a3a5c">${fmtAntig(antDoc)}</div>
              <div style="font-size:10px;color:#94a3b8;margin-top:2px">automático</div>
            </td>
          </tr>

          <!-- NO DOCENTE (manual) -->
          ${fila(
            `<div>No Docente</div><div style="font-size:10px;color:#94a3b8;margin-top:2px">Servicios administrativos</div>`,
            antND,'#854d0e',esAdmin,'nd',obsND,false,'',''
          )}

          <!-- CERTIFICACIÓN DE SERVICIO (manual + fechas) -->
          ${fila(
            `<div>Certificación de Servicio</div><div style="font-size:10px;color:#94a3b8;margin-top:2px">Otros establecimientos</div>`,
            antCS,'#6d28d9',esAdmin,'cs',obsCS,true,csDesde,csHasta
          )}

          <!-- TOTAL (Liq. Doc. + Ant. Complementaria) -->
          <tr style="background:#1a3a5c">
            <td style="padding:14px 16px;font-weight:800;color:#fff;font-size:13px;border-right:1px solid rgba(255,255,255,0.2)">
              <div>Liq. Doc. + Ant. Complementaria</div>
              <div style="font-size:10px;color:rgba(255,255,255,0.6);margin-top:2px">Total acumulado</div>
            </td>
            <td style="${tdTotalNumStyle}">${total.años}</td>
            <td style="${tdTotalNumStyle}">${total.meses}</td>
            <td style="${tdTotalNumStyle}">${total.dias}</td>
            <td style="padding:12px 14px;text-align:center;border-right:none">
              <div style="font-size:12px;font-weight:800;color:#fff">${fmtAntig(total)}</div>
              <div style="font-size:10px;color:rgba(255,255,255,0.6);margin-top:2px">al ${fmtDate(hoy)}</div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Resumen visual -->
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:${esAdmin?'0':'14px'}">
      <div style="background:#eff6ff;border-radius:10px;padding:14px;text-align:center">
        <div style="font-size:11px;color:#1e40af;font-weight:700;text-transform:uppercase;margin-bottom:4px">Docente</div>
        <div style="font-size:22px;font-weight:900;color:#1a3a5c">${antDoc.años}<span style="font-size:12px;font-weight:600"> a</span></div>
        <div style="font-size:12px;color:#1e40af">${antDoc.meses} m · ${antDoc.dias} d</div>
      </div>
      <div style="background:#faf5ff;border-radius:10px;padding:14px;text-align:center">
        <div style="font-size:11px;color:#6d28d9;font-weight:700;text-transform:uppercase;margin-bottom:4px">Cert. Servicio</div>
        <div style="font-size:22px;font-weight:900;color:#3a1a5c">${antCS.años}<span style="font-size:12px;font-weight:600"> a</span></div>
        <div style="font-size:12px;color:#6d28d9">${antCS.meses} m · ${antCS.dias} d</div>
      </div>
      <div style="background:#f0fdf4;border-radius:10px;padding:14px;text-align:center;border:2px solid #86efac">
        <div style="font-size:11px;color:#166534;font-weight:700;text-transform:uppercase;margin-bottom:4px">Total</div>
        <div style="font-size:22px;font-weight:900;color:#1a5c3a">${total.años}<span style="font-size:12px;font-weight:600"> a</span></div>
        <div style="font-size:12px;color:#166534">${total.meses} m · ${total.dias} d</div>
      </div>
    </div>

    ${editandoAdmin?`
    <div style="margin-top:14px;border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px">
      <div style="font-weight:800;color:#1a3a5c;font-size:13px;margin-bottom:4px">Antigüedad para concurso por nivel (certificada)</div>
      <div style="font-size:11.5px;color:#64748b;margin-bottom:8px">Valor certificado a una fecha. Desde ese día se le suman solas las designaciones del mismo nivel. No cambia la antigüedad docente total.</div>
      <table style="width:100%;border-collapse:collapse;font-size:12.5px"><thead><tr><th style="text-align:left;padding:4px">Nivel</th><th>Años</th><th>Meses</th><th>Días</th><th>Al</th></tr></thead><tbody>
      ${['Inicial','Primario','Secundario','Superior'].map(n=>{ const c=((ant.porNivel||{})[n])||{}; const k=n.toLowerCase();
        return `<tr><td style="padding:4px;font-weight:700">${n==='Secundario'?'Medio':n}</td>
          <td><input id="antn-${k}-a" type="number" min="0" class="form-input" style="width:64px;padding:4px 6px" value="${c.años||0}"></td>
          <td><input id="antn-${k}-m" type="number" min="0" max="11" class="form-input" style="width:64px;padding:4px 6px" value="${c.meses||0}"></td>
          <td><input id="antn-${k}-d" type="number" min="0" max="30" class="form-input" style="width:64px;padding:4px 6px" value="${c.dias||0}"></td>
          <td><input id="antn-${k}-al" type="date" class="form-input" style="width:150px;padding:4px 6px" value="${c.al||''}"></td></tr>`; }).join('')}
      </tbody></table>
    </div>
    <div style="margin-top:12px">${formGroup('Motivo de la modificación',`<input id="ant-motivo" class="form-input" placeholder="Ej.: corrección según certificación de servicios Nº …">`,true)}</div>
    <div class="form-actions" style="margin-top:8px">
      <button class="btn btn-ghost" onclick="antAdminCancelar(${doc.id})">Cancelar</button>
      <button class="btn btn-success" onclick="antAdminGuardar(${doc.id})">💾 Guardar antigüedad</button>
    </div>`
    :!esAdmin?`
    <div class="form-actions" style="margin-top:8px">
      <button class="btn btn-ghost" onclick="closeModal()">Cerrar</button>
      <button class="btn btn-success" onclick="guardarLegajoDocente(${doc.id},'antiguedad')">💾 Guardar Antigüedad</button>
    </div>`:''}
    ${histHTML}`;
}
// ── El Administrador corrige la antigüedad (queda registrado con motivo) ──
// La antigüedad (No Docente, Certificación, por nivel e historial) es de la
// persona: se comparte entre todos sus legajos (mismo DNI o CUIL) en todas
// las instituciones.
function sgeMismasPersonas(doc){
  const dni=_normDni(doc&&doc.dni), cuil=_normDni(doc&&doc.cuil), res=[];
  if(!dni&&!cuil) return [doc];
  const conjuntos=[DB, ...Object.values(INST_DATA||{}).filter(x=>x&&x!==DB)];
  conjuntos.forEach(data=>(data.docentes||[]).forEach(d=>{ if(d===doc||(dni&&_normDni(d.dni)===dni)||(cuil&&_normDni(d.cuil)===cuil)) if(!res.includes(d)) res.push(d); }));
  return res;
}
function sgeCompartirAntiguedad(doc){
  if(!doc||!doc.antiguedad) return;
  const copia=JSON.parse(JSON.stringify(doc.antiguedad));
  sgeMismasPersonas(doc).forEach(d=>{ if(d!==doc) d.antiguedad=JSON.parse(JSON.stringify(copia)); });
}
// Unifica al cargar: para cada persona se toma la antigüedad del legajo con
// más modificaciones registradas (o con valores cargados) y se copia al resto.
function sgeUnificarAntiguedades(){
  let cambios=0; const vistos=new Set();
  const conjuntos=[DB, ...Object.values(INST_DATA||{}).filter(x=>x&&x!==DB)];
  const peso=d=>{ const a=d.antiguedad||{}; const n=x=>(x&&((x.años||0)+(x.meses||0)+(x.dias||0)))?1:0;
    return (a.historial||[]).length*10+n(a.noDocente)+n(a.certServicio)+Object.keys(a.porNivel||{}).length; };
  conjuntos.forEach(data=>(data.docentes||[]).forEach(d=>{
    if(vistos.has(d)) return;
    const grupo=sgeMismasPersonas(d); grupo.forEach(x=>vistos.add(x));
    if(grupo.length<2) return;
    const mejor=grupo.slice().sort((a,b)=>peso(b)-peso(a))[0];
    if(!mejor.antiguedad) return;
    const txt=JSON.stringify(mejor.antiguedad);
    grupo.forEach(x=>{ if(x!==mejor&&JSON.stringify(x.antiguedad||null)!==txt){ x.antiguedad=JSON.parse(txt); cambios++; } });
  }));
  return cambios;
}
function antAdminEditar(docId){ _antEditAdmin=docId; abrirLegajoAdmin(docId,'antiguedad'); }
function antAdminCancelar(docId){ _antEditAdmin=null; abrirLegajoAdmin(docId,'antiguedad'); }
function antAdminGuardar(docId){
  if(!currentUser||currentUser.rol!=='admin'){ showToast('Solo el Administrador puede modificar la antigüedad.','#991b1b'); return; }
  const doc=DB.docentes.find(d=>d.id===docId); if(!doc) return;
  const g=id=>{ const el=document.getElementById(id); return el?String(el.value||'').trim():''; };
  const gn=id=>Math.max(0,parseInt(g(id))||0);
  const motivo=g('ant-motivo'); if(!motivo){ showToast('Indicá el motivo de la modificación.','#991b1b'); return; }
  const ant=doc.antiguedad=doc.antiguedad||{};
  const txt=a=>`${a.años||0}a ${a.meses||0}m ${a.dias||0}d`;
  const antes={nd:txt(ant.noDocente||{}), cs:txt(ant.certServicio||{})};
  delete ant.docenteDesde;
  ant.noDocente={años:gn('ant-nd-a'), meses:gn('ant-nd-m'), dias:gn('ant-nd-d'), obs:g('ant-nd-obs')};
  ant.certServicio={años:gn('ant-cs-a'), meses:gn('ant-cs-m'), dias:gn('ant-cs-d'), obs:g('ant-cs-obs'), desde:g('ant-cs-desde'), hasta:g('ant-cs-hasta')};
  const nivAntes=JSON.stringify(ant.porNivel||{});
  const porNivel={};
  ['Inicial','Primario','Secundario','Superior'].forEach(n=>{ const k=n.toLowerCase(); const v={años:gn(`antn-${k}-a`),meses:gn(`antn-${k}-m`),dias:gn(`antn-${k}-d`),al:g(`antn-${k}-al`)};
    if(v.años||v.meses||v.dias) porNivel[n]=v; });
  ant.porNivel=porNivel;
  const despues={nd:txt(ant.noDocente), cs:txt(ant.certServicio)};
  const cambios=[];
  if(nivAntes!==JSON.stringify(porNivel)) cambios.push('Antigüedad por nivel: '+(Object.keys(porNivel).map(n=>`${n==='Secundario'?'Medio':n} ${txt(porNivel[n])}${porNivel[n].al?' al '+fmtDate(porNivel[n].al):''}`).join(', ')||'sin valores certificados'));
  if(antes.nd!==despues.nd) cambios.push(`No Docente ${antes.nd} → ${despues.nd}`);
  if(antes.cs!==despues.cs) cambios.push(`Cert. de Servicio ${antes.cs} → ${despues.cs}`);
  (ant.historial=ant.historial||[]).push({fecha:new Date().toISOString().split('T')[0], usuario:currentUser.nombre||currentUser.usuario||'Administrador', motivo, detalle:cambios.join(' · ')||'Sin cambios en los valores'});
  sgeCompartirAntiguedad(doc);
  _antEditAdmin=null; guardarEstado(); abrirLegajoAdmin(docId,'antiguedad'); showToast('✅ Antigüedad actualizada');
}

// ─── Entrada desde la tabla de admin ───
function verLegajoDocente(id){
  legajoAdminOrigen = currentSection||'docentes';
  abrirLegajoAdmin(id,'situacion');
}

