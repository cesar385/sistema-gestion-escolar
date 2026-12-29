#!/usr/bin/env node
// Arma index.html a partir de los módulos de src/.
//
//   node herramientas/armar.js              → escribe index.html
//   node herramientas/armar.js --comprobar  → sólo verifica que index.html esté al día
//
// src/index.html es la plantilla: cada línea «@@incluir RUTA@@» se reemplaza
// por el contenido de src/RUTA, tal cual. El resultado es el mismo archivo
// único de siempre, así que GitHub Pages y Netlify no cambian nada.
'use strict';
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const SRC = path.join(RAIZ, 'src');
const SALIDA = path.join(RAIZ, 'index.html');
const MARCA = /^@@incluir (.+)@@$/;

function armar() {
  const plantilla = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  return plantilla.split('\n').map((linea) => {
    const m = linea.match(MARCA);
    if (!m) return linea;
    const ruta = path.join(SRC, m[1]);
    if (!ruta.startsWith(SRC + path.sep)) throw new Error('Ruta fuera de src/: ' + m[1]);
    return fs.readFileSync(ruta, 'utf8').replace(/\n$/, '');
  }).join('\n');
}

if (require.main === module) {
  const html = armar();
  if (process.argv.includes('--comprobar')) {
    const actual = fs.existsSync(SALIDA) ? fs.readFileSync(SALIDA, 'utf8') : '';
    if (actual !== html) {
      console.error('✗ index.html no coincide con src/. Corré: node herramientas/armar.js');
      process.exit(1);
    }
    console.log('✓ index.html está al día con src/');
  } else {
    fs.writeFileSync(SALIDA, html);
    console.log('✓ index.html armado (' + html.length + ' caracteres)');
  }
}

module.exports = { armar };
