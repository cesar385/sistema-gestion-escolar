// ═══════════════════════════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════════════════════════
// 1) Si hay datos guardados en este navegador de una sesión anterior, los carga
//    (reemplazando los datos de demostración) antes de armar la pantalla de login.
// Con Supabase los datos NO se guardan en el navegador (vienen del servidor según el rol).
const _seCargoEstadoPrevio = window.SGE_SUPABASE_ACTIVO ? false : cargarEstadoGuardado();

// 1.b) Config de Google Sheets guardada en este navegador (si se conectó antes)
if(!window.SGE_SUPABASE_ACTIVO) cargarConfigSheets();

// 2) Autoguardado: cada 5s (local siempre; a Sheets cada ~30s si está conectado)
// y también justo antes de cerrar/recargar la pestaña.
setInterval(()=>autoguardadoTick(), 5000);
window.addEventListener('beforeunload', ()=>guardarEstado());
window.addEventListener('visibilitychange', ()=>{ if(document.visibilityState==='hidden') guardarEstadoInmediato(); });

initUsers();

// 3) Trae lo último de la planilla y vuelve a abrir la sesión recordada (si la hay).
// (se invoca al final del script, cuando ya están definidas todas las variables de los módulos)
window.addEventListener('online', ()=>{ if(sheetsListoParaUsar()) sincronizarSheets(); });
window.addEventListener('focus', ()=>{ if(sheetsListoParaUsar()) sincronizarSheets(); });

if(_seCargoEstadoPrevio){
  console.log('%c📦 SGE: se restauró el estado guardado del navegador.','color:#166534;font-weight:bold');
}
