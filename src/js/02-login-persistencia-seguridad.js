// ═══════════════════════════════════════════════════════════════
// LOGIN
// ═══════════════════════════════════════════════════════════════
// ══════════════════════════════════════════════════════════════
// PERSISTENCIA LIVIANA (localStorage) — sin servidor propio.
// Guarda/restaura el estado completo del sistema (instituciones, usuarios
// y los datos de cada institución) para que no se pierda al recargar o
// cerrar el navegador. No reemplaza una base de datos real, pero evita
// perder el trabajo de una sesión a otra en el mismo navegador/equipo.
// ══════════════════════════════════════════════════════════════
const SGE_STORAGE_KEY = 'sge_secundaria_estado_v1';

// ══════════════════════════════════════════════════════════════
// SEGURIDAD DEL LADO DEL NAVEGADOR
// ══════════════════════════════════════════════════════════════
// 1) Textos seguros: los datos se muestran armando HTML, así que un nombre u
//    observación con "<", ">" o comillas podría inyectar código (XSS). Esos
//    caracteres se reemplazan por equivalentes visuales inofensivos (＜ ＞ ”)
//    al escribir en un formulario, al cargar datos y antes de guardar/subir.
const _SGE_CHARS_PELIGROSOS = /[<>"]/;
function sgeTextoSeguro(s){
  return (typeof s==='string' && _SGE_CHARS_PELIGROSOS.test(s))
    ? s.replace(/</g,'＜').replace(/>/g,'＞').replace(/"/g,'”') : s;
}
function sgeSanearProfundo(obj, prof){
  prof = prof||0;
  if(!obj || typeof obj!=='object' || prof>12) return obj;
  if(Array.isArray(obj)){
    for(let i=0;i<obj.length;i++){
      const x=obj[i];
      if(typeof x==='string'){ if(_SGE_CHARS_PELIGROSOS.test(x)) obj[i]=sgeTextoSeguro(x); }
      else if(x && typeof x==='object') sgeSanearProfundo(x, prof+1);
    }
  } else {
    for(const k in obj){
      if(!Object.prototype.hasOwnProperty.call(obj,k)) continue;
      const x=obj[k];
      if(typeof x==='string'){ if(_SGE_CHARS_PELIGROSOS.test(x)) obj[k]=sgeTextoSeguro(x); }
      else if(x && typeof x==='object') sgeSanearProfundo(x, prof+1);
    }
  }
  return obj;
}
function sgeSanearEstado(){
  try{ sgeSanearProfundo(USUARIOS); sgeSanearProfundo(INSTITUCIONES); sgeSanearProfundo(INST_DATA); }catch(e){}
}
// Lo que se escribe en cualquier campo de texto se limpia en el momento
// (no se tocan contraseñas ni archivos).
function _sgeSanearCampo(ev){
  const el = ev.target;
  if(!el || !(el.tagName==='INPUT' || el.tagName==='TEXTAREA')) return;
  const t = (el.type||'').toLowerCase();
  if(t==='password' || t==='file' || t==='checkbox' || t==='radio') return;
  if(typeof el.value==='string' && _SGE_CHARS_PELIGROSOS.test(el.value)){
    const pos = el.selectionStart;
    el.value = sgeTextoSeguro(el.value);
    try{ if(pos!=null) el.setSelectionRange(pos,pos); }catch(_){}
  }
}
document.addEventListener('input', _sgeSanearCampo, true);
document.addEventListener('change', _sgeSanearCampo, true);

// 2) Contraseñas de demostración: están en el código público, así que quien
//    las use debe cambiarlas obligatoriamente al ingresar.
const SGE_HASHES_DEMO = new Set([
  '240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9',
  '9b8769a4a742959a2d0298c36fb70623f2dfacda8436237df08d8dfd5b37374c',
  'ee63c6506c68d4613b9553820393f22db66a1dbc9ba6dc5640df9fce741e6258',
]);
function sgeClaveEsDemo(cuenta){ return !!(cuenta && cuenta.claveHash && SGE_HASHES_DEMO.has(cuenta.claveHash)); }

// 3) Institución activa: los usuarios de una institución suspendida o
//    inactiva no pueden ingresar (el administrador general sí).
function sgeInstitucionBloqueada(u){
  if(!u || u.rol==='admin' || !u.institucionId) return null;
  const inst = INSTITUCIONES.find(i=>i.id===u.institucionId);
  if(inst && inst.estado && inst.estado!=='activa') return inst;
  return null;
}

// 4) Sesión recordada firmada: se guarda junto a una firma que depende de la
//    contraseña de la cuenta y de una clave aleatoria de este dispositivo. Ya
//    no alcanza con escribir {tipo,id} a mano, y si se cambia la contraseña
//    las sesiones recordadas se cierran solas.
const SGE_DISPOSITIVO_KEY = 'sge_dispositivo_v1';
function _sgeClaveDispositivo(){
  try{
    let k = localStorage.getItem(SGE_DISPOSITIVO_KEY);
    if(!k){
      const a = new Uint8Array(24); crypto.getRandomValues(a);
      k = Array.from(a).map(b=>b.toString(16).padStart(2,'0')).join('');
      localStorage.setItem(SGE_DISPOSITIVO_KEY, k);
    }
    return k;
  }catch(e){ return ''; }
}
async function _sgeFirmaSesion(tipo, cuenta){
  return sha256(['sge-sesion', tipo, cuenta.id, cuenta.claveHash||'', _sgeClaveDispositivo()].join('|'));
}

function guardarEstado(){
  // Con Supabase activo nunca se guardan datos personales en el navegador
  // (js/sge-supabase.js reemplaza esta función al cargar).
  if(window.SGE_SUPABASE_ACTIVO) return true;
  try{ asegurarNroExpDesignacionesTodas(); }catch(e){}
  try{ sgeUnificarCredenciales(); }catch(e){}
  sgeSanearEstado();
  try{
    const snapshot = {
      version: 1,
      guardadoEn: new Date().toISOString(),
      INST_DATA, USUARIOS, INSTITUCIONES,
    };
    localStorage.setItem(SGE_STORAGE_KEY, JSON.stringify(snapshot));
    return true;
  }catch(e){
    console.error('No se pudo guardar el estado del sistema:', e);
    return false;
  }
}

function hayEstadoGuardado(){
  try{ return !!localStorage.getItem(SGE_STORAGE_KEY); }catch(e){ return false; }
}

function fechaUltimoGuardado(){
  try{
    const raw = localStorage.getItem(SGE_STORAGE_KEY);
    if(!raw) return null;
    const snap = JSON.parse(raw);
    return snap.guardadoEn || null;
  }catch(e){ return null; }
}

// Se llama una sola vez al cargar la página, ANTES de initUsers(), para que el
// estado guardado (si existe) reemplace a los datos de demostración.
function cargarEstadoGuardado(){
  try{
    const raw = localStorage.getItem(SGE_STORAGE_KEY);
    if(!raw) return false;
    const snap = JSON.parse(raw);
    if(snap.INST_DATA) INST_DATA = snap.INST_DATA;
    if(Array.isArray(snap.USUARIOS)){ USUARIOS.length=0; snap.USUARIOS.forEach(u=>USUARIOS.push(u)); }
    if(Array.isArray(snap.INSTITUCIONES)){ INSTITUCIONES.length=0; snap.INSTITUCIONES.forEach(i=>INSTITUCIONES.push(i)); }
    // Migración: un estado guardado de una versión anterior puede no tener
    // todavía los arrays agregados después (p.ej. traslados/permutas/bajasTramite
    // de CARGAR TRAMITE). Se completan vacíos para no romper el resto del sistema.
    Object.keys(INST_DATA).forEach(k=>{
      const vacio = createEmptyInstData();
      INST_DATA[k] = Object.assign({}, vacio, INST_DATA[k]);
    });
    sgeSanearEstado();
    return true;
  }catch(e){
    console.error('No se pudo cargar el estado guardado, se usarán los datos de demostración:', e);
    return false;
  }
}

// Borra el estado guardado del navegador (no afecta a los datos en memoria de la sesión actual)
function borrarEstadoGuardado(){
  try{ localStorage.removeItem(SGE_STORAGE_KEY); return true; }catch(e){ return false; }
}

