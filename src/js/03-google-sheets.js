// ══════════════════════════════════════════════════════════════
// GOOGLE SHEETS — SINCRONIZACIÓN PERMANENTE ENTRE DISPOSITIVOS
// ══════════════════════════════════════════════════════════════
// Todo el sistema (instituciones, usuarios y los datos de cada institución)
// se guarda en la planilla de Google Sheets a través de un pequeño servidor
// hecho con Google Apps Script (ver carpeta apps-script/ del repositorio).
// Ese servidor corre con la cuenta del dueño de la planilla, así que NADIE
// tiene que iniciar sesión con Google: alcanza con el usuario y contraseña del
// SGE. Cada dispositivo recibe una "llave de sincronización" que dura 90 días
// y se renueva sola con el uso, así que queda conectado siempre.
//
// Funcionamiento:
//  • Cada cambio local se sube solo a los pocos segundos.
//  • Cada ~10 segundos se consulta si otro dispositivo guardó algo y, si es
//    así, se bajan los cambios y se actualiza la pantalla.
//  • Si dos dispositivos guardan al mismo tiempo, los cambios se combinan
//    registro por registro (no se pisa el trabajo de nadie).
// ══════════════════════════════════════════════════════════════
const SGE_SHEETS_CFG_KEY = 'sge_secundaria_sheets_cfg_v2';
const SGE_SHEETS_TOKEN_KEY = 'sge_sheets_token_v2';
const SGE_SHEETS_VERSION_KEY = 'sge_sheets_version_v2';
const SGE_SHEETS_SYNCED_KEY = 'sge_sheets_synced_v2';   // 1 = lo local coincide con la planilla
const SGE_SESION_KEY = 'sge_sesion_v1';
const SGE_SHEETS_BASE_KEY = 'sge_sheets_base_v2';       // copia de lo último que coincidió con la planilla
const ENTIDADES_INST = ['docentes','alumnos','cursos','notas','asistencias','licencias',
  'designaciones','plazas','solicitudesPlaza','preceptores','notificaciones','reintegros',
  'conceptosPeriodo','justificaciones','comunicados',
  'traslados','permutas','bajasTramite','certificacionesMedicas','antecedentesAgente',
  'liquidaciones','liqExcluidas','asistenciasMateria','credenciales','competenciasExtra','puntajesCap',
  'preinscripciones','movimientosAlumnos','pases','materiasAdeudadas','diasClase','cierreNotas','serviciosAlumno','configBoletin','credencialesSage'];
const HOJAS_GLOBALES = ['USUARIOS','INSTITUCIONES'];
const HOJA_META = 'META';
const SHEETS_ID_PREDETERMINADO = '15Iz1QYDvUkb86oPXFVDswAl5uvZ_QMrWouZfEhDtVGw';   // planilla de sincronización del sistema
// URL de la "Aplicación web" de Apps Script (termina en /exec). Al dejarla
// escrita acá, TODOS los dispositivos se conectan solos sin configurar nada.
const SHEETS_WEBAPP_URL_PREDETERMINADA = 'https://script.google.com/macros/s/AKfycbzJrsml4dzA6M3zYELVXLo9BefGCiU3FXDP09Nm_4GJ320kpvR31rwF8nqbZjsZuXE7hw/exec';

let sheetsCfg = { webAppUrl:'', spreadsheetId:SHEETS_ID_PREDETERMINADO, conectado:true };
function extraerIdPlanilla(txt){ const t=String(txt||'').trim(); const m=/\/d\/([a-zA-Z0-9_-]+)/.exec(t); return m?m[1]:t; }
let sheetsToken = null;
let sheetsSyncing = false;
let sheetsPendienteSync = false;
let sheetsUltimoSync = null;
let sheetsUltimoError = null;
let sheetsVersionConocida = null;
let sheetsConflicto = null;            // ya no se usa: los conflictos se combinan solos
let _sheetsBase = null;                // JSON del último estado que coincide con la planilla
let _sheetsTick = 0;
let _sheetsOnline = null;              // null = sin probar, true/false = resultado del último intento

function sheetsUrl(){ return (sheetsCfg.webAppUrl || SHEETS_WEBAPP_URL_PREDETERMINADA || '').trim(); }
function sheetsConfigurado(){ return !!sheetsUrl(); }
function sheetsListoParaUsar(){ return sheetsConfigurado() && !!sheetsToken; }
function sheetsTokenValido(){ return sheetsListoParaUsar(); }

function cargarConfigSheets(){
  try{
    const raw = localStorage.getItem(SGE_SHEETS_CFG_KEY);
    if(raw) sheetsCfg = Object.assign(sheetsCfg, JSON.parse(raw));
    sheetsCfg.conectado = true;
    if(!sheetsCfg.spreadsheetId) sheetsCfg.spreadsheetId = SHEETS_ID_PREDETERMINADO;
    sheetsToken = localStorage.getItem(SGE_SHEETS_TOKEN_KEY) || null;
    const v = localStorage.getItem(SGE_SHEETS_VERSION_KEY);
    sheetsVersionConocida = (v!==null && v!=='') ? parseInt(v,10) : null;
    sheetsUltimoSync = localStorage.getItem('sge_sheets_ultimo_sync') || null;
    // Base de la última sincronización (para combinar cambios hechos sin conexión).
    if(localStorage.getItem(SGE_SHEETS_SYNCED_KEY)==='1') _sheetsBase = _snapEstado();
    else _sheetsBase = localStorage.getItem(SGE_SHEETS_BASE_KEY) || null;
  }catch(e){ /* sin config previa */ }
}
function guardarConfigSheets(){
  try{ localStorage.setItem(SGE_SHEETS_CFG_KEY, JSON.stringify(sheetsCfg)); }catch(e){}
}
function _guardarToken(t){
  sheetsToken = t || null;
  try{ t ? localStorage.setItem(SGE_SHEETS_TOKEN_KEY, t) : localStorage.removeItem(SGE_SHEETS_TOKEN_KEY); }catch(e){}
}
function _guardarVersion(v){
  sheetsVersionConocida = v;
  try{ localStorage.setItem(SGE_SHEETS_VERSION_KEY, v==null?'':String(v)); }catch(e){}
}
function _marcarSincronizado(ok){
  try{ localStorage.setItem(SGE_SHEETS_SYNCED_KEY, ok?'1':'0'); }catch(e){}
  // Si hay cambios sin subir, se guarda también la base para poder combinarlos
  // aunque se cierre el navegador antes de que vuelva la conexión.
  try{
    if(ok || !_sheetsBase) localStorage.removeItem(SGE_SHEETS_BASE_KEY);
    else if(localStorage.getItem(SGE_SHEETS_BASE_KEY)!==_sheetsBase) localStorage.setItem(SGE_SHEETS_BASE_KEY, _sheetsBase);
  }catch(e){ try{ localStorage.removeItem(SGE_SHEETS_BASE_KEY); }catch(_){} }
}

// Descarga un archivo JSON con una copia completa de todo el sistema tal como
// está en este momento (independiente de Google Sheets).
function descargarBackupJSON(){
  const snapshot = {
    generadoEn: new Date().toISOString(),
    generadoPor: (currentUser&&currentUser.nombre)||'—',
    version: 1,
    INST_DATA, USUARIOS, INSTITUCIONES,
  };
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const fecha = new Date().toISOString().slice(0,19).replace(/[:T]/g,'-');
  a.href = url;
  a.download = `sistema-gestion-escolar-backup-${fecha}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast('📥 Backup descargado','#0f766e');
}

// ── Comunicación con el servidor (Apps Script) ──────────────────────────────
// Se envía como text/plain para evitar el "preflight" CORS que Apps Script no admite.
async function _sheetsApi(payload, cuerpoCrudo){
  const url = sheetsUrl();
  if(!url) throw new Error('Falta la URL del servidor de sincronización');
  const ctrl = (typeof AbortController!=='undefined') ? new AbortController() : null;
  const t = ctrl ? setTimeout(()=>ctrl.abort(), 60000) : null;
  try{
    const res = await fetch(url, {
      method:'POST', redirect:'follow',
      headers:{ 'Content-Type':'text/plain;charset=utf-8' },
      body: cuerpoCrudo || JSON.stringify(payload),
      signal: ctrl ? ctrl.signal : undefined,
    });
    if(!res.ok) throw new Error('HTTP '+res.status);
    const j = await res.json();
    _sheetsOnline = true;
    if(j && j.ok===false && j.error==='sesion'){
      _guardarToken(null);
      sheetsUltimoError = j.msg || 'La llave de sincronización venció';
      actualizarBannerSheets();
    }
    return j;
  }catch(e){
    _sheetsOnline = false;
    throw e;
  }finally{ if(t) clearTimeout(t); }
}

// Obtiene la llave de sincronización con el usuario y contraseña del SGE.
async function sheetsLogin(usuario, clave){
  if(!sheetsConfigurado()) return { ok:false, error:'config' };
  const j = await _sheetsApi({ action:'login', usuario, claveHash: await sha256(clave) });
  if(j && j.ok && j.token){
    _guardarToken(j.token);
    sheetsUltimoError = null;
  }
  return j || { ok:false };
}

async function leerMetaSheets(){
  try{
    const j = await _sheetsApi({ action:'meta', token:sheetsToken });
    return (j && j.ok && j.meta) ? j.meta : { version:0, ultimoUsuario:'', ultimaFecha:'' };
  }catch(e){ return { version:0, ultimoUsuario:'', ultimaFecha:'' }; }
}

// ── Estado local ⇄ planilla ─────────────────────────────────────────────────
function _snapEstado(){
  try{ asegurarNroExpDesignacionesTodas(); }catch(e){}
  sgeSanearEstado();
  return JSON.stringify({ USUARIOS, INSTITUCIONES, INST_DATA });
}

function _normalizarRemoto(r){
  const instData = {};
  Object.keys(r.INST_DATA||{}).forEach(k=>{ instData[k] = Object.assign(createEmptyInstData(), r.INST_DATA[k]); });
  (r.INSTITUCIONES||[]).forEach(i=>{ if(!instData[i.id]) instData[i.id] = createEmptyInstData(); });
  return sgeSanearProfundo({ USUARIOS: r.USUARIOS||[], INSTITUCIONES: r.INSTITUCIONES||[], INST_DATA: instData });
}

// Reemplaza el estado en memoria por otro (remoto o combinado) y mantiene la sesión abierta.
function _aplicarEstado(est){
  USUARIOS.length = 0; (est.USUARIOS||[]).forEach(u=>USUARIOS.push(u));
  INSTITUCIONES.length = 0; (est.INSTITUCIONES||[]).forEach(i=>INSTITUCIONES.push(i));
  INST_DATA = est.INST_DATA || {};
  Object.keys(INST_DATA).forEach(k=>{ INST_DATA[k] = Object.assign(createEmptyInstData(), INST_DATA[k]); });
  if(currentUser){
    if(currentUser.rol==='institucion'){
      const inst = INSTITUCIONES.find(i=>'inst_'+i.id===currentUser.id);
      if(inst){ currentUser.nombre = inst.nombre; }
    } else {
      const u = USUARIOS.find(x=>x.id===currentUser.id);
      if(u) currentUser = u;
    }
  }
  const primeraInstId = INSTITUCIONES[0] ? INSTITUCIONES[0].id : Object.keys(INST_DATA)[0];
  if(currentInstitucionId!=null && !INST_DATA[currentInstitucionId]) INST_DATA[currentInstitucionId] = createEmptyInstData();
  DB = (currentInstitucionId!=null ? INST_DATA[currentInstitucionId] : null) || INST_DATA[primeraInstId] || createEmptyInstData();
  guardarEstado();
}

// Redibuja la pantalla sólo si no interrumpe al usuario (no está escribiendo
// ni tiene abierto un detalle/formulario).
function _refrescarPantallaSiSePuede(){
  if(!currentUser) return false;
  const app = document.getElementById('app-screen');
  if(!app || app.style.display==='none') return false;
  const ae = document.activeElement;
  if(ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return false;
  if(typeof _modalReturnSec!=='undefined' && _modalReturnSec) return false;
  if(typeof _modalReturnFn!=='undefined' && _modalReturnFn) return false;
  try{ renderTopbar(); navigate(currentSection||'dashboard'); return true; }catch(e){ return false; }
}

// Combina, registro por registro (por id), los cambios locales hechos desde la
// última sincronización (base) con lo que hay ahora en la planilla (remoto).
function _mergeColeccion(base, local, remoto){
  if(!Array.isArray(local)) return remoto!==undefined ? remoto : local;
  if(!Array.isArray(remoto)) return local;
  const k = o => (o && typeof o==='object' && o.id!=null) ? 'i'+String(o.id) : null;
  const baseArr = Array.isArray(base) ? base : null;
  if(local.some(o=>k(o)===null) || remoto.some(o=>k(o)===null)){
    return JSON.stringify(local)!==JSON.stringify(baseArr||[]) ? local : remoto;
  }
  const bm = new Map((baseArr||[]).map(o=>[k(o), JSON.stringify(o)]));
  const lm = new Map(local.map(o=>[k(o), o]));
  const res = [], vistos = new Set();
  remoto.forEach(r=>{
    const key = k(r); vistos.add(key);
    if(lm.has(key)){
      const l = lm.get(key);
      res.push(bm.get(key)!==JSON.stringify(l) ? l : r);   // si lo cambié yo, gana lo mío
    } else if(baseArr && bm.has(key)){
      if(JSON.stringify(r)!==bm.get(key)) res.push(r);      // lo borré yo, salvo que otro lo haya modificado
    } else {
      res.push(r);                                          // nuevo de otro dispositivo
    }
  });
  local.forEach(l=>{ const key=k(l); if(!vistos.has(key) && !bm.has(key)) res.push(l); }); // nuevo mío
  return res;
}
function _mergeEstado(base, local, remoto){
  base = base || {};
  const out = {
    USUARIOS: _mergeColeccion(base.USUARIOS, local.USUARIOS, remoto.USUARIOS),
    INSTITUCIONES: _mergeColeccion(base.INSTITUCIONES, local.INSTITUCIONES, remoto.INSTITUCIONES),
    INST_DATA: {},
  };
  const bI = base.INST_DATA || {}, lI = local.INST_DATA || {}, rI = remoto.INST_DATA || {};
  new Set([...Object.keys(lI), ...Object.keys(rI)]).forEach(inst=>{
    const b = bI[inst]||{}, l = lI[inst], r = rI[inst];
    if(!l){ if(!bI[inst]) out.INST_DATA[inst] = r; return; }
    if(!r){ out.INST_DATA[inst] = l; return; }
    const d = {};
    new Set([...Object.keys(l), ...Object.keys(r)]).forEach(tipo=>{
      d[tipo] = _mergeColeccion(b[tipo], l[tipo], r[tipo]);
    });
    out.INST_DATA[inst] = d;
  });
  return out;
}

// Baja todo desde la planilla. Si hay cambios locales sin subir, los combina.
async function _pullYAplicar(opts={}){
  const r = await _sheetsApi({ action:'load', token:sheetsToken });
  if(!r || !r.ok) throw new Error((r&&r.msg)||'No se pudo leer la planilla');
  const remoto = _normalizarRemoto(r);
  const vacia = !remoto.USUARIOS.length && !remoto.INSTITUCIONES.length;
  const localStr = _snapEstado();
  // Sin base conocida (dispositivo nuevo o que nunca sincronizó) manda la planilla:
  // así un dispositivo nuevo nunca pisa los datos compartidos con sus datos de ejemplo.
  const hayCambiosLocales = (opts.descartarLocal || _sheetsBase===null) ? false : (localStr!==_sheetsBase);
  if(vacia){
    // Planilla nueva: se inicializa con lo que hay en este dispositivo.
    _guardarVersion(r.meta ? r.meta.version : 0);
    _sheetsBase = null;
    return { vacia:true };
  }
  const remotoStr = JSON.stringify(remoto);
  if(!hayCambiosLocales){
    if(remotoStr!==localStr) _aplicarEstado(remoto);
  } else {
    const baseObj = (_sheetsBase && _sheetsBase[0]==='{') ? JSON.parse(_sheetsBase) : null;
    _aplicarEstado(_mergeEstado(baseObj, JSON.parse(localStr), remoto));
  }
  _sheetsBase = remotoStr;
  _guardarVersion(r.meta ? r.meta.version : 0);
  _marcarSincronizado(_snapEstado()===_sheetsBase);
  return { cambiosLocales: hayCambiosLocales, cambio: remotoStr!==localStr };
}

function _cuerpoGuardar(localStr, baseVersion){
  return `{"action":"save","token":${JSON.stringify(sheetsToken)},"baseVersion":${baseVersion==null?'null':baseVersion},"usuario":${JSON.stringify((currentUser&&currentUser.nombre)||'—')},"data":${localStr}}`;
}

// Ciclo principal: sube lo local si cambió; si no, revisa si hay novedades.
async function sincronizarSheets(opts={}){
  if(!sheetsListoParaUsar()) return false;
  if(sheetsSyncing){ sheetsPendienteSync = true; return false; }
  sheetsSyncing = true;
  try{
    if(_sheetsBase===null || sheetsVersionConocida===null){
      const res = await _pullYAplicar();
      if(res.cambio) _refrescarPantallaSiSePuede();
    }
    let localStr = _snapEstado();
    if(localStr!==_sheetsBase){
      let subido = false;
      for(let intento=0; intento<4; intento++){
        const r = await _sheetsApi(null, _cuerpoGuardar(localStr, sheetsVersionConocida));
        if(r && r.ok){
          subido = true;
          _sheetsBase = localStr;
          _guardarVersion(r.version);
          _marcarSincronizado(_snapEstado()===_sheetsBase);
          sheetsUltimoSync = new Date().toISOString();
          try{ localStorage.setItem('sge_sheets_ultimo_sync', sheetsUltimoSync); }catch(e){}
          break;
        }
        if(r && r.conflicto){
          // Otro dispositivo guardó primero: traemos lo suyo, combinamos y reintentamos.
          await _pullYAplicar();
          _refrescarPantallaSiSePuede();
          localStr = _snapEstado();
          if(localStr===_sheetsBase){ subido = true; break; }
          continue;
        }
        throw new Error((r&&r.msg)||'No se pudo guardar en la planilla');
      }
      if(!subido) throw new Error('Otros dispositivos están guardando al mismo tiempo; se reintentará en unos segundos');
    } else if(opts.revisarRemoto!==false){
      const j = await _sheetsApi({ action:'meta', token:sheetsToken });
      if(j && j.ok && j.meta && j.meta.version!==sheetsVersionConocida){
        const res = await _pullYAplicar();
        if(res.cambio && _refrescarPantallaSiSePuede()) showToast('🔄 Datos actualizados desde otro dispositivo','#0f766e');
      }
    }
    sheetsUltimoError = null;
    sheetsConflicto = null;
    actualizarBannerSheets();
    return true;
  }catch(e){
    console.warn('Sincronización con Google Sheets:', e);
    sheetsUltimoError = String(e.message||e);
    actualizarBannerSheets();
    return false;
  }finally{
    sheetsSyncing = false;
    if(sheetsPendienteSync){ sheetsPendienteSync = false; setTimeout(()=>sincronizarSheets(), 400); }
  }
}

// Compatibilidad con los botones/llamadas existentes
async function guardarEstadoEnSheets(){ return sincronizarSheets({ revisarRemoto:false }); }
async function cargarEstadoDesdeSheets(){
  if(!sheetsListoParaUsar()){ showToast('⚠️ La sincronización no está conectada en este dispositivo','#b91c1c'); return false; }
  try{
    showToast('⏳ Cargando datos desde Google Sheets...','#0f766e');
    const res = await _pullYAplicar({ descartarLocal:true });
    if(res.vacia){ showToast('⚠️ La planilla todavía está vacía','#854d0e'); return false; }
    showToast('✅ Datos cargados desde Google Sheets','#166534');
    if(currentUser) renderApp();
    return true;
  }catch(e){
    sheetsUltimoError = String(e.message||e);
    showToast('⚠️ No se pudo cargar desde Google Sheets','#b91c1c');
    return false;
  }
}
// "Subir estado actual" forzado: lo de este dispositivo reemplaza la planilla.
async function forzarSubidaSheets(){
  if(!sheetsListoParaUsar()) return false;
  const localStr = _snapEstado();
  const r = await _sheetsApi(null, _cuerpoGuardar(localStr, null)).catch(e=>({ok:false,msg:String(e.message||e)}));
  if(r && r.ok){
    _sheetsBase = localStr; _guardarVersion(r.version); _marcarSincronizado(true);
    sheetsUltimoSync = new Date().toISOString(); sheetsUltimoError = null;
    try{ localStorage.setItem('sge_sheets_ultimo_sync', sheetsUltimoSync); }catch(e){}
    return true;
  }
  sheetsUltimoError = (r&&r.msg)||'Error al subir';
  return false;
}

function conectarGoogleSheets(){
  const url = (document.getElementById('sheets-webapp-url')?.value||'').trim();
  sheetsCfg.webAppUrl = url;
  guardarConfigSheets();
  if(!sheetsConfigurado()){ showToast('⚠️ Pegá la URL de la aplicación web de Apps Script','#b91c1c'); navigate('configuracion'); return; }
  showToast('ℹ️ Listo. Cerrá sesión y volvé a ingresar para activar la sincronización en este dispositivo','#1a73e8');
  navigate('configuracion');
}
function desconectarGoogleSheets(){ showToast('☁️ La sincronización con Google Sheets está siempre activada','#334155'); }
function pedirTokenSheets(){ if(sheetsConfigurado() && !sheetsToken) showToast('ℹ️ Volvé a ingresar con tu usuario y contraseña para reconectar la sincronización','#1a73e8'); }

// Aviso fijo abajo cuando la sincronización no está funcionando.
function actualizarBannerSheets(){
  let b = document.getElementById('sheets-banner');
  const app = document.getElementById('app-screen');
  let msg = '';
  if(currentUser && app && app.style.display!=='none' && sheetsConfigurado()){
    if(!sheetsToken) msg = '☁️ Este dispositivo no está sincronizando con Google Sheets. <button class="btn btn-primary btn-sm" onclick="doLogout()">Volver a ingresar</button>';
    else if(_sheetsOnline===false) msg = '📴 Sin conexión con Google Sheets: los cambios se guardan en este dispositivo y se suben solos cuando vuelve la conexión.';
  }
  if(!msg){ if(b) b.remove(); return; }
  if(!b){
    b = document.createElement('div');
    b.id = 'sheets-banner';
    b.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:9999;background:#fef3c7;color:#854d0e;border-top:1px solid #fcd34d;padding:8px 14px;font-size:13px;display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap;text-align:center';
    document.body.appendChild(b);
  }
  if(b.innerHTML!==msg) b.innerHTML = msg;
}

// Guarda ahora mismo en este dispositivo y dispara la sincronización.
function guardarEstadoInmediato(){
  guardarEstado();
  if(sheetsListoParaUsar()) sincronizarSheets({ revisarRemoto:false });
}

// Cada 5 s: guarda local siempre; sube enseguida si hubo cambios y cada
// ~10 s revisa si otro dispositivo guardó algo.
function autoguardadoTick(){
  guardarEstado();
  _sheetsTick++;
  if(!sheetsListoParaUsar() || sheetsSyncing) return;
  const cambiado = _sheetsBase===null || _snapEstado()!==_sheetsBase;
  if(cambiado){ _marcarSincronizado(false); sincronizarSheets(); }
  else if(_sheetsTick % 2 === 0 && document.visibilityState!=='hidden') sincronizarSheets();
}

// ── Sesión recordada en el dispositivo ──────────────────────────────────────
async function recordarSesion(tipo, cuenta){
  try{
    const firma = await _sgeFirmaSesion(tipo, cuenta);
    localStorage.setItem(SGE_SESION_KEY, JSON.stringify({tipo, id:cuenta.id, firma}));
  }catch(e){}
}
function olvidarSesion(){ try{ localStorage.removeItem(SGE_SESION_KEY); }catch(e){} }
function _entrarConCuenta(tipo, cuenta){
  if(tipo==='usuario'){
    currentUser=cuenta;
    recalcularInstitucionUsuario(cuenta);
    if(cuenta.institucionId){
      currentInstitucionId = cuenta.institucionId;
      if(!INST_DATA[cuenta.institucionId]) INST_DATA[cuenta.institucionId] = createEmptyInstData();
      DB = INST_DATA[cuenta.institucionId];
    } else {
      // Todavía no vinculado a ninguna institución: DB "vacía" de resguardo.
      currentInstitucionId = null;
      DB = createEmptyInstData();
    }
  } else {
    currentUser={ id:'inst_'+cuenta.id, usuario:cuenta.usuario, rol:'institucion', nombre:cuenta.nombre, institucionId:cuenta.id, estado:'activo' };
    currentInstitucionId = cuenta.id;
    if(!INST_DATA[cuenta.id]) INST_DATA[cuenta.id] = createEmptyInstData();
    DB = INST_DATA[cuenta.id];
  }
  _sgeCuentaActual = { tipo, cuenta };
  sgeMarcarActividad(true);
  try{ const mi=document.getElementById('sge-msg-inact'); if(mi) mi.remove(); }catch(e){}
  recordarSesion(tipo, cuenta);
  _bootApp();
  if(sgeClaveEsDemo(cuenta)) setTimeout(sgePedirCambioClaveObligatorio, 300);
}
let _sgeCuentaActual = null;

// Pantalla que no se puede cerrar hasta cambiar una contraseña de demostración.
function sgePedirCambioClaveObligatorio(){
  if(document.getElementById('sge-cambio-clave')) return;
  const ov = document.createElement('div');
  ov.id = 'sge-cambio-clave';
  ov.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(15,23,42,.75);display:flex;align-items:center;justify-content:center;padding:16px';
  ov.innerHTML = `
    <div style="background:#fff;border-radius:14px;max-width:420px;width:100%;padding:24px;box-shadow:0 20px 50px rgba(0,0,0,.35);font-family:inherit">
      <div style="font-size:18px;font-weight:800;color:#1a3a5c;margin-bottom:6px">🔐 Cambiá tu contraseña</div>
      <div style="font-size:13px;color:#475569;margin-bottom:16px;line-height:1.45">
        Esta cuenta usa una contraseña de demostración que figura en el código público del sistema.
        Para seguir, elegí una contraseña nueva (mínimo 8 caracteres).
      </div>
      <input id="sge-cc-1" type="password" class="form-input" placeholder="Nueva contraseña" style="margin-bottom:10px;width:100%">
      <input id="sge-cc-2" type="password" class="form-input" placeholder="Repetir contraseña" style="margin-bottom:10px;width:100%">
      <div id="sge-cc-err" style="display:none;color:#b91c1c;font-size:13px;margin-bottom:10px"></div>
      <div style="display:flex;gap:8px;justify-content:flex-end">
        <button class="btn btn-ghost" onclick="document.getElementById('sge-cambio-clave').remove();doLogout()">Cerrar sesión</button>
        <button class="btn btn-primary" onclick="sgeGuardarCambioClaveObligatorio()">Guardar</button>
      </div>
    </div>`;
  document.body.appendChild(ov);
  setTimeout(()=>{ const i=document.getElementById('sge-cc-1'); if(i) i.focus(); }, 50);
}
async function sgeGuardarCambioClaveObligatorio(){
  const c1 = (document.getElementById('sge-cc-1')||{}).value||'';
  const c2 = (document.getElementById('sge-cc-2')||{}).value||'';
  const err = document.getElementById('sge-cc-err');
  const mal = m => { err.textContent = m; err.style.display='block'; };
  if(c1.length<8) return mal('La contraseña debe tener al menos 8 caracteres.');
  if(c1!==c2) return mal('Las contraseñas no coinciden.');
  if(!_sgeCuentaActual) return mal('No hay una sesión activa.');
  const tipo = _sgeCuentaActual.tipo;
  // Se busca de nuevo por id: la sincronización puede haber reemplazado el objeto.
  const id = _sgeCuentaActual.cuenta.id;
  const cuenta = (tipo==='usuario' ? USUARIOS : INSTITUCIONES).find(x=>x.id===id) || _sgeCuentaActual.cuenta;
  await establecerClave(cuenta, c1);
  if(sgeClaveEsDemo(cuenta)) return mal('Elegí una contraseña distinta.');
  await recordarSesion(tipo, cuenta);
  document.getElementById('sge-cambio-clave').remove();
  guardarEstadoInmediato();
  showToast('🔑 Contraseña actualizada','#166534');
}

async function restaurarSesionRecordada(){
  try{
    if(currentUser) return true;
    const s = JSON.parse(localStorage.getItem(SGE_SESION_KEY)||'null');
    if(s && sgeSesionVencidaPorInactividad()){ olvidarSesion(); sgeAvisoSesionCerrada(); return false; }
    if(!s || !s.firma){ olvidarSesion(); return false; }
    let tipo, cuenta;
    if(s.tipo==='usuario'){
      cuenta = USUARIOS.find(x=>x.id===s.id); tipo='usuario';
      if(!cuenta || cuenta.estado==='inactivo' || sgeInstitucionBloqueada(cuenta)){ olvidarSesion(); return false; }
    } else {
      cuenta = INSTITUCIONES.find(i=>i.id===s.id && i.estado==='activa'); tipo='inst';
      if(!cuenta){ olvidarSesion(); return false; }
    }
    if(await _sgeFirmaSesion(tipo, cuenta) !== s.firma){ olvidarSesion(); return false; }
    _entrarConCuenta(tipo, cuenta); return true;
  }catch(e){ return false; }
}

// Arranque: trae lo último de la planilla (si este dispositivo ya tiene llave)
// y vuelve a abrir la sesión recordada.
async function iniciarSincronizacionYSesion(){
  const btn = document.querySelector('#login-screen button[onclick*="doLogin"]');
  if(sheetsListoParaUsar()){
    if(btn){ btn.disabled=true; btn.dataset.txt=btn.textContent; btn.textContent='⏳ Sincronizando…'; }
    try{ await Promise.race([ sincronizarSheets(), new Promise(r=>setTimeout(r,20000)) ]); }catch(e){}
    if(btn){ btn.disabled=false; btn.textContent=btn.dataset.txt||'Ingresar al Sistema'; }
  }
  await restaurarSesionRecordada();
}
function intentarReconexionSilenciosaSheets(){ /* reemplazada por iniciarSincronizacionYSesion() */ }

function initUsers(){
  // El panel de "usuarios de prueba" fue removido de la pantalla de login por
  // seguridad (no se deben exponer usuarios/contraseñas, ni siquiera de demo,
  // en un sitio público). Esta función queda vacía a propósito.
}
function toggleUsers(){
  const el=document.getElementById('users-list');
  const btn=el.previousElementSibling;
  if(el.style.display==='none'){el.style.display='flex';btn.textContent='▲ Ocultar usuarios de prueba';}
  else{el.style.display='none';btn.textContent='▼ Ver usuarios de prueba';}
}
function fillLogin(u,p){
  document.getElementById('inp-user').value=u;
  document.getElementById('inp-pass').value=p;
  document.getElementById('login-error').style.display='none';
}
// Si un usuario todavía no tiene institución pero ya está vinculado a un docente/preceptor
// que mientras tanto obtuvo una plaza real, se la asigna automáticamente al iniciar sesión.
function recalcularInstitucionUsuario(u){
  if(!u || u.institucionId) return;
  if(u.rol==='docente' && u.docenteId){
    const instId = buscarInstitucionDeRegistro('docente', u.docenteId);
    if(instId){
      const data = INST_DATA[instId];
      const tienePlaza = data.designaciones.some(d=>d.docenteId===u.docenteId&&d.estado==='activa');
      if(tienePlaza) u.institucionId = instId;
    }
  } else if(u.rol==='preceptor' && u.preceptorId){
    const instId = buscarInstitucionDeRegistro('preceptor', u.preceptorId);
    if(instId){
      const prec = INST_DATA[instId].preceptores.find(p=>p.id===u.preceptorId);
      if(prec && prec.nroPlaza) u.institucionId = instId;
    }
  }
}
// Permite al usuario, sin volver a loguearse, revisar si ya le asignaron una plaza
// y pasar directo a su portal completo (con Mis Licencias / Mis Designaciones habilitadas).
function reintentarVinculacion(){
  recalcularInstitucionUsuario(currentUser);
  if(currentUser.institucionId){
    currentInstitucionId = currentUser.institucionId;
    if(!INST_DATA[currentUser.institucionId]) INST_DATA[currentUser.institucionId]=createEmptyInstData();
    DB = INST_DATA[currentUser.institucionId];
    renderTopbar();
    showToast('✅ ¡Ya tenés una plaza asignada! Ingresando a tu portal completo…','#166534');
    renderApp();
  } else {
    showToast('Todavía no se detecta una plaza asignada. Probá de nuevo más tarde.','#854d0e');
  }
}
// Contraseñas: se guardan como hash SHA-256 (Web Crypto, nativo del navegador),
// nunca en texto plano. Si una cuenta vieja todavía tiene "clave" en texto plano
// (de antes de este cambio), se migra automáticamente al hash en el primer login
// exitoso y se borra el texto plano.
async function sha256(texto){
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('');
}
async function verificarClave(cuenta, claveIngresada){
  if(!cuenta) return false;
  const hashIngresado = await sha256(claveIngresada);
  if(cuenta.claveHash) return cuenta.claveHash === hashIngresado;
  if(cuenta.clave && cuenta.clave === claveIngresada){
    cuenta.claveHash = hashIngresado; // migración automática a hash
    delete cuenta.clave;
    return true;
  }
  return false;
}
async function establecerClave(cuenta, claveNueva){
  cuenta.claveHash = await sha256(claveNueva);
  delete cuenta.clave;
}
async function doLogin(){
  const u=document.getElementById('inp-user').value.trim();
  const p=document.getElementById('inp-pass').value.trim();
  const errEl=document.getElementById('login-error');
  if(errEl) errEl.style.display='none';
  const btn=document.querySelector('#login-screen button[onclick*="doLogin"]');
  const txtBtn=btn?btn.textContent:'';

  // 0. Sincronización: con el mismo usuario y contraseña se obtiene la llave
  //    del dispositivo y se bajan los datos más recientes de la planilla (así
  //    funciona en cualquier dispositivo, aunque sea la primera vez que entra).
  let servidorOk = false;
  if(sheetsConfigurado() && u && p){
    if(btn){ btn.disabled=true; btn.textContent='⏳ Conectando…'; }
    try{
      const r = await sheetsLogin(u, p);
      if(r && r.ok){ servidorOk = true; await sincronizarSheets(); }
    }catch(e){ console.warn('Sin conexión con el servidor de sincronización:', e); }
    if(btn){ btn.disabled=false; btn.textContent=txtBtn; }
  }
  // Un dispositivo que nunca bajó los datos reales sólo tiene los datos de
  // demostración del código: no se deja entrar sin el servidor.
  if(sheetsConfigurado() && !servidorOk && sheetsVersionConocida===null){
    errEl.textContent = _sheetsOnline===false
      ? '📴 No se pudo conectar con el servidor. La primera vez en este dispositivo se necesita conexión a Internet.'
      : '⚠️ Usuario o contraseña incorrectos';
    errEl.style.display='block';
    return;
  }

  // 1. Buscar en USUARIOS normales
  const candidatoUsuario=USUARIOS.find(x=>x.usuario===u);
  const found=(candidatoUsuario && await verificarClave(candidatoUsuario, p)) ? candidatoUsuario : null;
  if(found){
    if(found.estado==='inactivo'){
      errEl.textContent='⊘ Este usuario está inactivo. Contactá al administrador.';
      errEl.style.display='block';
      return;
    }
    const instBloq = sgeInstitucionBloqueada(found);
    if(instBloq){
      errEl.textContent=`⊘ La institución "${instBloq.nombre}" está ${instBloq.estado}. Contactá al administrador.`;
      errEl.style.display='block';
      return;
    }
    _entrarConCuenta('usuario', found);
    return;
  }

  // 2. Buscar en INSTITUCIONES (acceso directo de la escuela)
  const candidatoInst=INSTITUCIONES.find(i=>i.usuario===u&&i.estado==='activa');
  const inst=(candidatoInst && await verificarClave(candidatoInst, p)) ? candidatoInst : null;
  if(inst){
    _entrarConCuenta('inst', inst);
    return;
  }

  // 3. No encontrado
  errEl.textContent='⚠️ Usuario o contraseña incorrectos';
  errEl.style.display='block';
}

function _bootApp(){
  try{ normalizarTodosLosDocentes(); asegurarNroExpDesignacionesTodas(); }catch(e){}
  document.getElementById('login-screen').style.display='none';
  document.getElementById('app-screen').style.display='block';
  renderTopbar();
  renderApp();
  setTimeout(()=>checkAutomatismos(), 500);
  // Revisa cada hora (si el sistema queda abierto al pasar la fecha de cierre).
  if(!window._sgeIntervaloBajas) window._sgeIntervaloBajas=setInterval(()=>{ try{ if(checkDesignacionesVencidas()) navigate(currentSection); }catch(e){} }, 3600000);
  setTimeout(actualizarBannerSheets, 1500);
}
function doLogout(){
  _accesoSec=null; try{ const vb=document.getElementById('btn-volver-panel'); if(vb) vb.remove(); }catch(e){}
  ptFamUid=null; try{ const b=document.getElementById('topbar-familia'); if(b) b.remove(); const bp=document.getElementById('topbar-portales'); if(bp) bp.remove(); }catch(e){}
  if(currentUser&&currentUser._portal){ const b=sgeCuentaBase(); if(b) currentUser=b; }
  guardarEstadoInmediato();
  olvidarSesion();
  currentUser=null;
  currentInstitucionId=null;
  docAcademicoInstId=null;
  academicoBannerHTML='';
  DB = INST_DATA[1]; // reset to default
  document.getElementById('login-screen').style.display='flex';
  document.getElementById('app-screen').style.display='none';
  actualizarBannerSheets();
  document.getElementById('inp-user').value='';
  document.getElementById('inp-pass').value='';
  // Refresh login panel so new users/institutions appear
  initUsers();
}
// ── Cierre de sesión automático por inactividad (10 minutos) ───────────────
// La última actividad se guarda en el dispositivo, así todas las pestañas
// comparten el mismo reloj y al recargar no se reabre una sesión vencida.
const SGE_INACTIVIDAD_MS = 10*60*1000;      // 10 minutos sin actividad → se cierra
const SGE_AVISO_INACT_MS = 60*1000;         // se avisa 1 minuto antes
const SGE_ACTIVIDAD_KEY = 'sge_ultima_actividad_v1';
let _sgeActLocal = 0;
function sgeMarcarActividad(forzar){
  const ahora = Date.now();
  if(!forzar && ahora - _sgeActLocal < 5000) return;   // como mucho cada 5 s
  _sgeActLocal = ahora;
  try{ localStorage.setItem(SGE_ACTIVIDAD_KEY, String(ahora)); }catch(e){}
  if(document.getElementById('sge-aviso-inact')) sgeOcultarAvisoInactividad();
}
function sgeUltimaActividad(){
  let v = 0; try{ v = parseInt(localStorage.getItem(SGE_ACTIVIDAD_KEY)||'0',10)||0; }catch(e){}
  return Math.max(v, _sgeActLocal);
}
function sgeSesionVencidaPorInactividad(){
  const u = sgeUltimaActividad();
  return u>0 && (Date.now()-u) >= SGE_INACTIVIDAD_MS;
}
function sgeOcultarAvisoInactividad(){ const a=document.getElementById('sge-aviso-inact'); if(a) a.remove(); }
function sgeMostrarAvisoInactividad(restanMs){
  let a = document.getElementById('sge-aviso-inact');
  const seg = Math.max(0, Math.ceil(restanMs/1000));
  if(!a){
    a = document.createElement('div');
    a.id = 'sge-aviso-inact';
    a.setAttribute('role','alertdialog');
    a.style.cssText = 'position:fixed;inset:0;z-index:100001;background:rgba(15,23,42,.6);display:flex;align-items:center;justify-content:center;padding:16px';
    a.innerHTML = '<div style="background:#fff;border-radius:14px;max-width:380px;width:100%;padding:22px;box-shadow:0 20px 50px rgba(0,0,0,.35);text-align:center;font-family:inherit">'
      + '<div style="font-size:34px;margin-bottom:6px">⏳</div>'
      + '<div style="font-size:17px;font-weight:800;color:#1a3a5c;margin-bottom:6px">¿Seguís ahí?</div>'
      + '<div style="font-size:13px;color:#475569;line-height:1.45;margin-bottom:16px">Por seguridad, la sesión se cierra sola después de 10 minutos sin actividad. Se va a cerrar en <b id="sge-inact-seg"></b> segundos.</div>'
      + '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">'
      + '<button class="btn btn-primary" onclick="sgeMarcarActividad(true)">Seguir conectado</button>'
      + '<button class="btn btn-ghost" onclick="sgeOcultarAvisoInactividad();doLogout()">Cerrar sesión</button></div></div>';
    document.body.appendChild(a);
  }
  const s = document.getElementById('sge-inact-seg'); if(s) s.textContent = seg;
}
function sgeRevisarInactividad(){
  if(!currentUser){ sgeOcultarAvisoInactividad(); return; }
  const restan = SGE_INACTIVIDAD_MS - (Date.now() - sgeUltimaActividad());
  if(restan <= 0){
    sgeOcultarAvisoInactividad();
    try{ const cc=document.getElementById('sge-cambio-clave'); if(cc) cc.remove(); }catch(e){}
    doLogout();
    sgeAvisoSesionCerrada();
  } else if(restan <= SGE_AVISO_INACT_MS){
    sgeMostrarAvisoInactividad(restan);
  } else sgeOcultarAvisoInactividad();
}
function sgeAvisoSesionCerrada(){
  try{ showToast('🔒 La sesión se cerró por inactividad (10 minutos)','#1a3a5c'); }catch(e){}
  try{
    const ls = document.querySelector('#login-screen form, #login-screen .login-right, #login-screen');
    let m = document.getElementById('sge-msg-inact');
    if(!m && ls){
      m = document.createElement('div'); m.id='sge-msg-inact';
      m.style.cssText='background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;border-radius:8px;padding:9px 12px;font-size:13px;margin:0 0 12px';
      m.textContent='🔒 Tu sesión se cerró por inactividad. Volvé a ingresar.';
      const u = document.getElementById('inp-user');
      const ancla = u ? (u.closest('.form-group')||u.parentElement) : null;
      if(ancla && ancla.parentElement) ancla.parentElement.insertBefore(m, ancla); else ls.prepend(m);
    }
  }catch(e){}
}
['mousemove','mousedown','keydown','scroll','wheel','touchstart','pointerdown'].forEach(ev=>
  window.addEventListener(ev, ()=>{ if(currentUser && !document.getElementById('sge-aviso-inact')) sgeMarcarActividad(); }, {passive:true, capture:true}));
document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState==='visible') sgeRevisarInactividad(); });
window.addEventListener('storage', e=>{ if(e.key===SGE_ACTIVIDAD_KEY) { _sgeActLocal = Math.max(_sgeActLocal, parseInt(e.newValue||'0',10)||0); if(currentUser) sgeRevisarInactividad(); } });
setInterval(sgeRevisarInactividad, 1000);
function renderTopbar(){
  document.getElementById('topbar-name').textContent=currentUser.nombre;

  const rolEl = document.getElementById('topbar-rol');

  // Admin/institución: mostrar institución activa
  if(currentUser.rol==='admin'||currentUser.rol==='institucion'){
    const inst = instActual();
    if(inst){ rolEl.innerHTML=`<span style="color:#60a5fa;font-weight:700">🏫 ${inst.nombre}</span>`; }
    else { rolEl.textContent = ROL_LABEL[currentUser.rol]||''; }
  }
  // Otros roles: mostrar su rol + institución si la tienen
  else {
    const inst = getInstUser();
    if(inst){
      rolEl.innerHTML=`${ROL_LABEL[currentUser.rol]||currentUser.rol}
        <span style="margin-left:6px;background:#dbeafe;color:#1e40af;font-size:10px;font-weight:700;padding:1px 7px;border-radius:8px;vertical-align:middle">
          🏫 ${inst.nombre.length>28?inst.nombre.substring(0,26)+'…':inst.nombre}
        </span>`;
    } else {
      rolEl.textContent = ROL_LABEL[currentUser.rol]||'';
    }
  }

  // Campana solo para docentes
  try{ ptBotonFamilia(); }catch(e){}
  try{ sgeBotonPortales(); }catch(e){}
  const bell=document.getElementById('topbar-bell');
  if(currentUser.rol==='docente'){ bell.style.display='block'; actualizarBadgeNotif(); }
  else { bell.style.display='none'; }
}

