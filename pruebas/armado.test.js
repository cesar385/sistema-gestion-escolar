// Verifica que index.html coincida con lo que arma herramientas/armar.js a partir de src/.
const fs = require('fs');
const path = require('path');
const { armar } = require('../herramientas/armar.js');
const actual = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
if (armar() !== actual) {
  console.error('FALLA: index.html no coincide con src/. Corré: node herramientas/armar.js');
  process.exit(1);
}
const src = path.join(__dirname, '..', 'src', 'js');
const plantilla = fs.readFileSync(path.join(__dirname, '..', 'src', 'index.html'), 'utf8');
const sinUsar = fs.readdirSync(src).filter(f => f.endsWith('.js') && !plantilla.includes('@@incluir js/' + f + '@@'));
if (sinUsar.length) { console.error('FALLA: módulos que no se incluyen en la plantilla: ' + sinUsar.join(', ')); process.exit(1); }
console.log('ok armado: index.html al día con src/');
