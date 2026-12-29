# Código fuente del SGE

`index.html`, en la raíz del repositorio, es el archivo que publican GitHub Pages y Netlify. **No se edita a mano**: se arma a partir de esta carpeta.

## Cómo se trabaja

1. Editá el módulo que corresponda en `src/js/` o los estilos en `src/estilos/sge.css`.
2. Armá el sistema:
   ```
   node herramientas/armar.js
   ```
3. Probá y subí **los dos**: los cambios de `src/` y el `index.html` armado.

Para verificar que `index.html` está al día con `src/` sin escribir nada:

```
node herramientas/armar.js --comprobar
```

La prueba `pruebas/armado.test.js` hace lo mismo y falla si alguien editó `index.html` directamente.

## Cómo está armado

`src/index.html` es la plantilla: el HTML de la página con líneas `@@incluir RUTA@@` donde van los estilos y los módulos. El armador las reemplaza por el contenido de cada archivo, en el mismo orden. El resultado es un único archivo, igual que antes. Por eso:

- **Los módulos comparten el mismo ámbito.** Una función de un módulo se puede usar desde cualquier otro, igual que cuando todo estaba en un solo archivo.
- **El orden importa sólo para el código que se ejecuta al cargar** (por ejemplo, `21-inicio.js`). Las funciones se pueden llamar entre módulos sin importar el orden.
- **Hay dos bloques `<script>`.** Los módulos `00` a `21` van en el primero y los `30` a `34` en el segundo, como estaba el original.

## Módulos

| Archivo | Contenido |
|---|---|
| `00-datos.js` | Datos iniciales: usuarios, instituciones, datos por institución |
| `01-ayudas.js` | Funciones de uso general, vinculación de usuarios, historial de trámites |
| `02-login-persistencia-seguridad.js` | Ingreso, guardado en el navegador, textos seguros |
| `03-google-sheets.js` | Sincronización permanente con Google Sheets |
| `04-notificaciones-router-layout.js` | Notificaciones, menú lateral, navegación entre secciones, armado de pantallas |
| `05-admin-pof-directivos.js` | Administrador, POF/PON, portales de Director/a y Secretario/a, instituciones, configuración |
| `06-usuarios.js` | Gestión de usuarios |
| `07-automatismos.js` | Automatismos que corren al ingresar: reintegros, licencias vencidas (`checkAutomatismos`) |
| `08-plazas-cargos-controles.js` | Plazas, compatibilidad de cargos, solicitudes de plaza, controles previos a aprobar |
| `09-reintegros-designaciones-licencias.js` | Reintegros, designaciones y licencias |
| `10-portal-docente.js` | Portal docente |
| `11-documentos-catalogo-licencias.js` | Documentos imprimibles, formato FU-01, catálogo de licencias (Decreto 5923/00) |
| `12-tramites.js` | Cargar trámite, Consulta de trámites, asistente de 3 pasos |
| `13-fu01-rubros.js` | FU-01: traslados, permutas, baja o cese |
| `14-portal-alumno-padre.js` | Portal alumno y portal padre (versión anterior) |
| `15-modal.js` | Ventanas y paneles |
| `16-legajo.js` | Legajo docente (vista del administrador) |
| `17-certificaciones-medicas.js` | Certificaciones médicas (Salud Laboral) |
| `18-legajo-propio-antiguedad.js` | Legajo propio del agente, tabla de antigüedad |
| `19-liquidacion.js` | Liquidación de haberes |
| `20-portal-preceptor.js` | Portal preceptor |
| `21-inicio.js` | Arranque: restaura el estado guardado |
| `30-lua-operaciones-alumnos.js` | L.U.A.: operaciones con alumnos (instructivo SAGE) |
| `31-cursos-adultos.js` | Cursos de adultos: cuadro de calificación |
| `32-academico-por-materia.js` | Notas y asistencia por materia |
| `33-portales-alumno-familia.js` | Portales alumno y familia (versión nueva), cambio de portal |
| `34-mi-credencial.js` | Mi credencial, datos de SAGE, y todo lo que se unifica por DNI entre instituciones: credenciales, cuentas de usuario, datos personales |

## Pruebas

Antes de subir un cambio, armá y corré todas las pruebas:

```
npm i jsdom@24          # sólo la primera vez
node herramientas/armar.js
bash pruebas/correr-todo.sh
```

| Prueba | Qué controla |
|---|---|
| `pruebas/armado.test.js` | Que `index.html` esté al día con `src/` |
| `pruebas/roles.test.js` | Roles, permisos y datos de agentes con cargos en varias instituciones |
| `pruebas/cliente.test.js` | Comportamiento en el navegador (sesión, sincronización) |
| `pruebas/circuitos.test.js` | Circuitos completos: cargar trámite con el asistente, aprobar y rechazar licencias, traer datos por DNI, validar y rechazar antecedentes, emitir credencial, cambiar de portal, datos personales unificados |
