// ═══════════════════════════════════════════════════════════════
// MODAL
// ═══════════════════════════════════════════════════════════════
// ── Modal-como-panel: ocupa el área de contenido principal ──
let _modalReturnSec  = null; // sección de retorno
let _modalReturnCtx  = null; // contexto extra (ej: legajo id)
let _modalReturnFn   = null; // función de retorno custom (ej: volver a una pestaña del legajo en vez de al listado)

function showModal(title, body){
  // Guardar contexto de retorno antes de reemplazar contenido
  _modalReturnSec = currentSection;
  _modalReturnCtx = null;
  const mc = document.querySelector('.main-content');
  if(!mc) return;
  mc.scrollTop = 0;
  mc.innerHTML = `
    <div style="max-width:860px;margin:0 auto">
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:20px;flex-wrap:wrap">
        <button class="btn btn-ghost btn-sm" onclick="closeModal()" style="display:flex;align-items:center;gap:5px;white-space:nowrap">
          ← Volver
        </button>
        <h2 style="font-size:19px;color:#1a3a5c;font-weight:800;margin:0;flex:1">${title}</h2>
      </div>
      <div style="background:#fff;border-radius:14px;padding:28px;box-shadow:0 2px 10px rgba(0,0,0,0.07)">
        ${body}
      </div>
    </div>`;
  // Limpiar modal container legacy
  const legacy = document.getElementById('modal-container');
  if(legacy) legacy.innerHTML='';
}

function closeModal(){
  if(_modalReturnFn){
    const fn = _modalReturnFn;
    _modalReturnFn = null;
    _modalReturnSec = null;
    _modalReturnCtx = null;
    fn();
    return;
  }
  const sec = _modalReturnSec || currentSection;
  _modalReturnSec = null;
  _modalReturnCtx = null;
  if(sec) navigate(sec);
  else {
    const mc = document.querySelector('.main-content');
    if(mc) mc.innerHTML='';
  }
}
// Abre el detalle de un trámite desde la pestaña "Trámites" del Legajo del
// agente, de forma que al cerrar/volver se regrese a esa pestaña del legajo
// en vez de navegar al listado general de docentes.
// Abre otra vista (notificación, formulario, historial…) desde un detalle conservando el destino de
// retorno: así, al cerrar, se vuelve a donde se estaba (p.ej. Trámites del legajo) y no al listado general.
function abrirDesdeDetalle(fn,esHistorialPlaza){ const ret=_modalReturnFn; fn(); _modalReturnFn=ret; if(esHistorialPlaza&&ret) _histPlazaReturnFn=ret; }
function irDetalleTramiteLegajo(tipoLabel, id, docId, origen='admin'){
  verDetalleConsultaTramite(tipoLabel, id);
  _modalReturnFn = ()=>_volverATramitesLegajo(docId, origen);
}
// Reabre la pestaña "Trámites" del legajo correspondiente, respetando desde
// dónde se abrió: legajo administrativo de un/a docente, "Mi Legajo" del
// propio docente, o "Mi Legajo"/legajo administrativo de un/a preceptor/a.
function _volverATramitesLegajo(personaId, origen){
  if(origen==='propio') abrirLegajoPropio(personaId, 'tramites');
  else if(origen==='prec-propio') abrirLegajoPropioPrec(personaId, 'tramites', 'propio');
  else if(origen==='prec-admin') abrirLegajoPropioPrec(personaId, 'tramites', 'admin');
  else abrirLegajoAdmin(personaId, 'tramites');
}
function v(id){ const el=document.getElementById(id); return el?el.value:''; }

