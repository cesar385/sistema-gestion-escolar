// Pruebas de punta a punta de los circuitos principales del SGE.
// Uso: npm i jsdom@24 && node pruebas/circuitos.test.js
//
// Carga index.html completo en un navegador simulado (jsdom), arma dos
// instituciones con datos de prueba y recorre, como lo haría una persona:
//   1. Cargar trámite (licencia) con el asistente de 3 pasos
//   2. Aprobar y rechazar licencias
//   3. Traer los datos de un agente por DNI desde otra institución
//   4. Validar y rechazar antecedentes (sólo el Administrador)
//   5. Emitir la credencial
//   6. Cambiar de portal según el rol en cada institución
//   7. Datos personales iguales en todos los legajos de la persona
// Cada línea «ok» es un control que pasó; cualquier «FALLA» indica un problema.
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const R = require('path').resolve(__dirname, '..');

let html = fs.readFileSync(R + '/index.html', 'utf8').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '');
html = html.replace('<script src="js/sge-config.js"></script>', '<script>' + fs.readFileSync(R + '/js/sge-config.js', 'utf8') + '</script>')
  .replace(/<script src="vendor\/supabase-[^"]+"[^>]*><\/script>/, '').replace('<script src="js/sge-supabase.js"></script>', '');

const errores = [];
const vc = new VirtualConsole();
vc.on('jsdomError', e => { if (!/Not implemented/.test(e.message)) errores.push(e.message); });
const alertas = [];
const d = new JSDOM(html, {
  runScripts: 'dangerously', url: 'https://cesar385.github.io/sistema-gestion-escolar/', virtualConsole: vc,
  beforeParse(w) {
    w.fetch = async () => ({ ok: false, json: async () => ({}) });
    w.alert = m => alertas.push(String(m));
    w.confirm = () => true;
    w.prompt = () => 'Motivo de prueba';
  },
});

let fallas = 0;
const ok = (c, m) => { if (!c) fallas++; console.log(c ? 'ok ' : 'FALLA', m); };

setTimeout(() => {
  const w = d.window, E = c => w.eval(c);
  const hoy = new Date().toISOString().slice(0, 10);
  const enDias = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };

  // ── Escenario ───────────────────────────────────────────────────────────
  E(`
    INSTITUCIONES.push({id:600,nombre:'Escuela de Prueba A',estado:'activa',nivel:'Secundario'},
                       {id:601,nombre:'Escuela de Prueba B',estado:'activa',nivel:'Secundario'});
    INST_DATA[600]=createEmptyInstData(); INST_DATA[601]=createEmptyInstData();
    const A=INST_DATA[600], B=INST_DATA[601];
    A.docentes.push({id:6001,nombre:'Gómez, Ana',apellido:'Gómez',nombres:'Ana',dni:'30.100.200',cuil:'27-30100200-4',sexo:'F',estado:'activo',estadoCivil:'Casado/a'});
    A.plazas.push({id:6101,nroPlaza:'P-MAT-1',materia:'Matemática',turno:'Mañana',estado:'activa'});
    A.designaciones.push({id:6201,docenteId:6001,nroPlaza:'P-MAT-1',cargo:'Profesor/a',materia:'Matemática',curso:'1°A',horas:4,caracter:'Titular',estado:'activa',desde:'2026-03-01'});
    B.docentes.push({id:6002,nombre:'Ruiz, Pedro',apellido:'Ruiz',nombres:'Pedro',dni:'28.500.600',cuil:'20-28500600-1',sexo:'M',estado:'activo',domicilio:'San Martín 100'});
    B.docentes.push({id:6003,nombre:'Gómez, Ana',apellido:'Gómez',nombres:'Ana',dni:'30.100.200',estado:'activo'});
    B.plazas.push({id:6102,nroPlaza:'S-SEC-1',materia:'Secretario/a',cargo:'Secretario/a',turno:'Tarde',estado:'activa'});
    B.designaciones.push({id:6202,docenteId:6003,nroPlaza:'S-SEC-1',plazaId:6102,cargo:'Secretario/a',caracter:'Contratado/a',estado:'activa',desde:'2026-03-01'});
    USUARIOS.push({id:6901,usuario:'dprueba',rol:'director',nombre:'Directora de Prueba',estado:'activo',institucionId:600,docenteId:null});
    USUARIOS.push({id:6902,usuario:'agomez',rol:'docente',nombre:'Gómez, Ana',estado:'activo',institucionId:600,docenteId:6001,
                   instituciones:[{institucionId:600,docenteId:6001},{institucionId:601,docenteId:6003}]});
  `);
  const entrar = (usuario, inst) => E(`(function(){ const u=USUARIOS.find(x=>x.usuario==='${usuario}');
    _entrarConCuenta('usuario',u); ${inst ? `currentInstitucionId=${inst}; DB=INST_DATA[${inst}];` : ''}
    const cc=document.getElementById('sge-cambio-clave'); if(cc) cc.remove(); })()`);
  const val = (id, v) => E(`(function(){ const el=document.getElementById('${id}'); if(!el) return false; el.value=${JSON.stringify(v)}; el.dispatchEvent(new Event('change')); return true; })()`);
  const abrirWizard = () => E(`wizTramite=null; document.querySelector('.main-content').innerHTML=renderCargarTramite('nuevo');`);

  // ── 1. Cargar trámite: licencia con el asistente ──────────────────────
  entrar('dprueba', 600);
  abrirWizard();
  ok(E(`!!document.getElementById('f-ct-doc')`), 'Cargar trámite: se abre el paso 1 (carátula)');
  val('f-ct-doc', '6001');
  E(`actualizarDatosDocCargarTramite()`);
  ok(E(`document.getElementById('f-ct-dni').value`).replace(/\D/g, '') === '30100200', 'paso 1: al elegir el agente se completa su DNI');
  val('f-ct-desde', enDias(-1));
  E(`document.getElementById('f-rubro-2').checked=true; toggleRubroCargarTramite(2);`);
  const tipo = E(`(function(){ const s=document.getElementById('f-l-tipo'); const o=[...s.options].find(o=>o.value); s.value=o.value; return o.value; })()`);
  val('f-l-hasta', enDias(3));
  E(`avanzarPaso1Wizard()`);
  ok(E(`wizTramite&&wizTramite.paso`) === 2, 'paso 1 → paso 2 (asociar plazas)');
  E(`irPaso3Wizard()`);
  ok(E(`wizTramite.paso`) === 2 && alertas.some(a => /asociar al menos una plaza/.test(a)), 'paso 2: no deja avanzar sin plaza asociada');
  ok(E(`!!document.querySelector('.wiz-plaza-chk[value="P-MAT-1"]')`), 'paso 2: ofrece la plaza del agente');
  E(`document.querySelector('.wiz-plaza-chk[value="P-MAT-1"]').checked=true; asociarPlazasWizard(); irPaso3Wizard();`);
  ok(E(`wizTramite.paso`) === 3, 'paso 2 → paso 3 (verificar)');
  E(`enviarTramiteWizard()`);
  const lic = JSON.parse(E(`JSON.stringify(INST_DATA[600].licencias.find(l=>l.docenteId===6001)||null)`));
  ok(lic && lic.estado === 'pendiente' && lic.tipo === tipo && lic.nroExp, 'paso 3: la licencia queda pendiente, con tipo y N° de expediente');
  ok(lic && (lic.plazaIds || []).includes(6101), 'la licencia queda asociada a su plaza');
  ok(E(`wizTramite`) === null, 'el borrador se cierra al enviar');

  // ── 2. Aprobar y rechazar licencias ──────────────────────────────────
  alertas.length = 0;
  E(`cambiarLic(${lic.id},'aprobada')`);
  if (E(`INST_DATA[600].licencias.find(l=>l.id===${lic.id}).estado`) !== 'aprobada') E(`finalizarAprobacionLic(${lic.id})`);
  const licA = JSON.parse(E(`JSON.stringify(INST_DATA[600].licencias.find(l=>l.id===${lic.id}))`));
  ok(licA.estado === 'aprobada', 'Aprobar licencia: queda aprobada');
  ok((licA.historial || []).some(h => /APROBADO/.test(h.accion || h.estado || JSON.stringify(h))), 'la aprobación queda en el historial del trámite');
  ok(E(`INST_DATA[600].designaciones.find(x=>x.id===6201).estado`) === 'licencia', 'la designación de la plaza pasa a «en licencia»');
  ok(E(`(INST_DATA[600].notificaciones||[]).some(n=>n.tipo==='lic_aprobada')||(typeof NOTIFICACIONES!=='undefined'&&NOTIFICACIONES.some(n=>n.tipo==='lic_aprobada'))||JSON.stringify(INST_DATA[600]).includes('lic_aprobada')`), 'el agente recibe la notificación de aprobación');
  E(`INST_DATA[600].licencias.push({id:6301,docenteId:6001,tipo:${JSON.stringify(tipo)},desde:'${enDias(10)}',hasta:'${enDias(12)}',estado:'pendiente'});`);
  E(`cambiarLic(6301,'aprobada')`);
  ok(E(`INST_DATA[600].licencias.find(l=>l.id===6301).estado`) === 'pendiente', 'no se aprueba una licencia sin plaza asociada');
  E(`finalizarRechazoLicDoc(6301,'Falta documentación')`);
  ok(E(`INST_DATA[600].licencias.find(l=>l.id===6301).estado`) === 'rechazada', 'Rechazar licencia: queda rechazada');
  entrar('agomez', 600);
  E(`cambiarLic(6301,'aprobada')`);
  ok(alertas.some(a => /permisos/.test(a)), 'un docente no puede aprobar licencias');

  // ── 3. Traer datos por DNI desde otra institución ────────────────────
  entrar('dprueba', 600);
  abrirWizard();
  val('f-ct-dni', '28500600');
  E(`ctBuscarPorDni()`);
  ok(E(`(document.getElementById('modal-container').innerText||document.getElementById('modal-container').textContent).includes('Ruiz, Pedro')`), 'DNI de otra institución: muestra al agente encontrado');
  ok(E(`!!document.getElementById('f-ct-doc')`), 'el formulario del trámite sigue abierto detrás');
  E(`ctTraerHallazgo(0)`);
  const nuevo = JSON.parse(E(`JSON.stringify(INST_DATA[600].docentes.find(x=>_normDni(x.dni)==='28500600')||null)`));
  ok(nuevo && nuevo.cuil === '20-28500600-1' && nuevo.domicilio === 'San Martín 100', 'se crea su legajo en esta institución con sus datos');
  ok(E(`document.getElementById('f-ct-doc').value`) === String(nuevo && nuevo.id), 'queda elegido en el trámite');
  val('f-ct-dni', '28500600'); E(`ctBuscarPorDni()`);
  ok(E(`INST_DATA[600].docentes.filter(x=>_normDni(x.dni)==='28500600').length`) === 1, 'una segunda búsqueda no duplica el legajo');
  const antes = E(`INST_DATA[600].docentes.length`);
  val('f-ct-dni', '11222333'); E(`ctBuscarPorDni()`);
  ok(E(`INST_DATA[600].docentes.length`) === antes, 'un DNI inexistente no crea nada');

  // ── 4. Validar y rechazar antecedentes ───────────────────────────────
  E(`INST_DATA[600].antecedentesAgente=(INST_DATA[600].antecedentesAgente||[]).concat([
      {id:6401,docenteId:6001,tipo:'Titulo',nombre:'Profesora de Matemática',estado:'Pendiente'},
      {id:6402,docenteId:6001,tipo:'Titulo',nombre:'Título sin respaldo',estado:'Pendiente'}]);`);
  E(`validarAntecedenteAgente(6401,'Validado')`);
  ok(E(`INST_DATA[600].antecedentesAgente.find(r=>r.id===6401).estado`) === 'Pendiente', 'la dirección no puede validar antecedentes');
  E(`USUARIOS.push({id:6903,usuario:'aprueba',rol:'admin',nombre:'Admin de Prueba',estado:'activo'})`);
  entrar('aprueba', 600);
  E(`crdRevValidar(6401,'docenteId',6001)`);
  ok(E(`INST_DATA[600].antecedentesAgente.find(r=>r.id===6401).estado`) === 'Validado', 'el Administrador valida un título');
  E(`crdRevRechazarModal(6402,'docenteId',6001); document.getElementById('crd-rev-mot').value=''; crdRevRechazar(6402,'docenteId',6001);`);
  ok(E(`INST_DATA[600].antecedentesAgente.find(r=>r.id===6402).estado`) === 'Pendiente', 'no se rechaza sin motivo');

  // ── 5. Emitir la credencial ──────────────────────────────────────────
  E(`crdEmitirModal('docenteId',6001)`);
  ok(!E(`!!document.getElementById('crd-vig')`), 'con antecedentes pendientes no se ofrece emitir');
  E(`crdRevRechazarModal(6402,'docenteId',6001); document.getElementById('crd-rev-mot').value='Sin copia certificada'; crdRevRechazar(6402,'docenteId',6001);`);
  ok(E(`INST_DATA[600].antecedentesAgente.find(r=>r.id===6402).comentarioValidacion`) === 'Sin copia certificada', 'el rechazo guarda el motivo para el agente');
  E(`crdEmitirModal('docenteId',6001)`);
  ok(E(`!!document.getElementById('crd-vig')`), 'sin pendientes, se abre el formulario de emisión');
  E(`document.getElementById('crd-vig').value='${enDias(-1)}'; crdEmitir('docenteId',6001);`);
  ok(!E(`crdVigente(crdAgenteDe('docenteId',6001))`), 'no se emite con vigencia vencida');
  E(`crdEmitirModal('docenteId',6001); document.getElementById('crd-vig').value='${enDias(365)}'; crdEmitir('docenteId',6001);`);
  const cred = JSON.parse(E(`JSON.stringify(crdRec(crdAgenteDe('docenteId',6001))||null)`));
  ok(cred && cred.estado === 'Emitida' && /\d/.test(cred.nro || '') && cred.vigencia === enDias(365), 'Emitir credencial: queda emitida, con número y vigencia');
  ok(E(`(function(){ let r=null; sgeEnInstitucion(601,()=>{ r=crdRec(crdAgenteDe('docenteId',6003)); }); return r&&r.nro; })()`) === cred.nro, 'es la misma credencial en la otra institución de la persona');
  E(`crdEmitirModal('docenteId',${nuevo.id}); document.getElementById('crd-vig').value='${enDias(365)}'; crdEmitir('docenteId',${nuevo.id});`);
  const nro2 = E(`(crdRec(crdAgenteDe('docenteId',${nuevo.id}))||{}).nro`);
  ok(nro2 && nro2 !== cred.nro, 'otra persona recibe otro número de credencial');
  entrar('dprueba', 600);
  ok(E(`puedeEmitirCredencial()`) !== undefined, 'puedeEmitirCredencial responde para la dirección');

  // ── 6. Cambiar de portal ─────────────────────────────────────────────
  entrar('agomez', null);
  const portales = JSON.parse(E(`JSON.stringify(sgePortalesDe(sgeCuentaBase()).map(p=>p.rol+'@'+p.institucionId))`));
  ok(portales.includes('docente@600') && portales.includes('secretario@601'), 'Cambiar portal: docente en A y secretaria en B (por su designación)');
  ok(E(`!!document.getElementById('topbar-portales')`) && !E(`!!document.getElementById('topbar-familia')`), 'aparece «Cambiar portal» y Portal Familia no se repite arriba');
  E(`sgeCambiarPortal(sgePortalesDe(sgeCuentaBase()).findIndex(p=>p.institucionId===601))`);
  ok(E(`currentUser.rol`) === 'secretario' && E(`currentInstitucionId`) === 601, 'entra como Secretario/a en la otra institución');
  ok(E(`USUARIOS.find(u=>u.id===6902).rol`) === 'docente', 'la cuenta guardada no cambia de rol');
  E(`sgeCambiarPortal(0)`);
  ok(E(`currentUser===USUARIOS.find(u=>u.id===6902)`), 'vuelve a su portal de siempre');

  // ── 7. Datos personales en todos los legajos ─────────────────────────
  E(`sgeCompletarDatosPersonales()`);
  ok(E(`INST_DATA[601].docentes.find(x=>x.id===6003).estadoCivil`) === 'Casado/a', 'un dato vacío se completa con el de su otro legajo');
  E(`(function(){ const o=INST_DATA[601].docentes.find(x=>x.id===6003); o.domicilio='Belgrano 50'; sgePropagarDatosPersonales(o); })()`);
  ok(E(`INST_DATA[600].docentes.find(x=>x.id===6001).domicilio`) === 'Belgrano 50', 'un cambio guardado se copia a los demás legajos');

  ok(!errores.length, 'sin errores de JavaScript' + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
  console.log(fallas ? `\n${fallas} control(es) fallaron` : '\nTODOS LOS CIRCUITOS OK');
  process.exit(fallas ? 1 : 0);
}, 1500);
