#!/usr/bin/env bash
# Corre todas las pruebas del sistema. Requiere: npm i jsdom@24
# Uso: bash pruebas/correr-todo.sh
set -u
cd "$(dirname "$0")/.."
fallo=0
paso(){ printf '\n── %s\n' "$1"; }

paso "Armado (index.html al día con src/)"
node pruebas/armado.test.js || fallo=1

paso "Roles y permisos"
salida=$(node pruebas/roles.test.js 2>&1); echo "$salida" | grep -v '^ok' ; n=$(echo "$salida" | grep -c '^ok'); echo "$n controles ok"
echo "$salida" | grep -qv '^ok' && fallo=1

paso "Navegador (cliente)"
node pruebas/cliente.test.js 2>&1 | tail -3 | tee /tmp/sge-cliente.txt; grep -q 'FIN' /tmp/sge-cliente.txt || fallo=1

paso "Circuitos principales"
node pruebas/circuitos.test.js | grep -v '^ok' || true
node pruebas/circuitos.test.js >/dev/null 2>&1 || fallo=1

echo
if [ $fallo = 0 ]; then echo "✅ TODAS LAS PRUEBAS PASARON"; else echo "❌ HAY PRUEBAS QUE FALLARON"; exit 1; fi
