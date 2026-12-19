# GarageTwin

**Simulador formativo de reparación y mantenimiento de automóviles: local, determinista y guiado por documentación verificada.**

GarageTwin convierte documentación técnica fiable en práctica guiada. Cada paso, herramienta, precaución y especificación proviene de un Vehicle Pack trazable; el usuario aprende haciendo sobre un vehículo simulado y la sesión termina en un informe y una checklist exportable para preparar el trabajo real.

## Descargar y probar

### Opción A — Windows x64, sin instalar nada (recomendada)

1. Abre la página de [Releases](https://github.com/RMtnz/GarageTwin/releases/latest) y descarga **`GarageTwin-win-x64.zip`**. También puedes descargar el repositorio (botón **Code** → **Download ZIP**) y usar el `GarageTwin.exe` de la raíz.
2. Descomprime el ZIP en cualquier carpeta (por ejemplo, `Documentos\GarageTwin`).
3. Entra en la carpeta `GarageTwin` y haz doble clic en **`GarageTwin.exe`**.
4. Se abrirá una ventana de consola y, en unos segundos, el navegador en `http://127.0.0.1:4173/`. Si no se abre solo, entra en esa dirección.
5. Para detener la app, cierra la ventana de consola o pulsa Ctrl+C en ella.

**Requisitos:** Windows 10/11 de 64 bits y un navegador moderno (Edge, Chrome o Firefox). No hace falta instalar Node.js ni tener conexión a internet. `GarageTwin.exe` usa el `runtime/node.exe` incluido y el resto del proyecto debe permanecer en la misma carpeta. Variables opcionales: `GT_PORT` (puerto local, por defecto 4173) y `GARAGE_TWIN_NO_BROWSER=1`.

### Opción B — Desde el código (Windows, macOS o Linux)

1. Instala Node.js 26 o superior desde [nodejs.org](https://nodejs.org/).
2. Descarga el repositorio (botón **Code** → **Download ZIP**) o clónalo:

```bash
git clone https://github.com/RMtnz/GarageTwin.git
cd GarageTwin
```

3. Arranca la app:

```bash
node apps/desktop/server.ts       # http://127.0.0.1:4173/
npm run ui                        # igual, mediante el script del proyecto
```

No hay dependencias externas que instalar ni hace falta `npm install`, y no se necesita conexión a internet.

### Primeros pasos dentro de la app

1. Al abrir la página aparece el taller 3D con el vehículo. Pulsa **Empezar** para iniciar la sesión y abrir el primer paso.
2. Sigue las instrucciones del panel inferior de cada paso. Puedes interactuar con las piezas del vehículo o usar el botón de acción del panel cuando se ofrezca; las herramientas y los consumibles del paso están en la franja inferior.
3. Botones útiles: **Capó** abre o cierra el capó; **Cámara** cambia la vista; **?** abre la ayuda del paso; el menú **☰** permite abrir una sesión nueva, consultar «Información y avisos», comprobar el replay y exportar el informe (Markdown) o la checklist (JSON) al completar el trabajo.
4. El procedimiento disponible es el cambio de aceite y filtro de aceite del Toyota GT86 (ZN6), con 23 pasos. Al completarlo se muestra el resumen de la sesión y puedes exportar los informes.
5. Si tu equipo no puede dibujar la escena 3D, el menú ☰ ofrece los modos de respaldo «Ver modelo técnico» y «Ver esquema 2D».

### Comandos de desarrollo

| Comando | Qué hace |
|---|---|
| `npm test` | Suite completa de pruebas |
| `npm run test:ui` | Pruebas de la aplicación de escritorio |
| `npm run validate:packs` | Valida los Vehicle Packs con el compilador |
| `node apps/desktop/tools/build-app.ts` | Genera la app ejecutable de Windows en `dist/` |
| `node apps/desktop/tools/package-share.ts` | Genera un paquete portable del proyecto |

### Modo red opcional

Por defecto la app escucha solo en `127.0.0.1` y no tiene cuentas ni telemetría. Para consultarla desde otro equipo de la red se puede activar un modo con token (`GT_HOST`, `GT_ACCESS_TOKEN` y `GT_ALLOWED_HOSTS`). No usa TLS: úsalo solo en una red o VPN de confianza. Detalle en [apps/desktop/README.md](apps/desktop/README.md).

## Qué incluye

- **Simulación determinista y segura por diseño:** el motor fail-closed bloquea cualquier acción si falta un dato crítico, una herramienta o una precondición de seguridad; nunca asume ni interpola valores.
- **Datos con trazabilidad:** cada par de apriete, capacidad, viscosidad o secuencia cita su fuente, edición y localización; los datos sin verificar quedan bloqueados en la simulación.
- **Práctica guiada 3D:** vista de taller en el navegador con escena 3D del vehículo, paso actual, herramientas, consumibles y comprobaciones.
- **Checklist e informe:** al terminar la sesión se exporta un informe (Markdown/JSON) con la checklist del trabajo.
- **Aplicación local sin instalación:** servidor local en Node.js sin dependencias externas y app ejecutable para Windows x64.
- **Multi-vehículo:** el primer pack validado y ejecutable es el **Toyota GT86 (ZN6)** con el procedimiento de cambio de aceite y filtro de aceite (23 pasos). El repositorio incluye además el pack de referencia **Subaru BRZ 2020 (ZC6)**. El diagnóstico OBD y nuevas verticales están en desarrollo.

## Estructura del proyecto

| Ruta | Contenido |
|---|---|
| `apps/desktop/` | Aplicación local: servidor y UI de taller 3D, API JSON y herramientas de empaquetado |
| `packages/sim-core/` | Motor de simulación determinista y fail-closed (estados, acciones, gates, informes) |
| `packages/pack-compiler/` | Validador y compilador de Vehicle Packs |
| `packages/viewer-2d/` y `packages/viewer-3d/` | Visores esquemático 2D y 3D; el modelo 3D del vehículo y su licencia están en `packages/viewer-3d/assets/models/mpgs/` |
| `vehicle-packs/toyota-gt86-zn6/` | Pack del Toyota GT86 (ZN6): fuentes, especificaciones, procedimiento y assets |
| `vehicle-packs/subaru-brz-zc6-2020/` | Pack de referencia del Subaru BRZ 2020 (ZC6) |
| `tests/` | Pruebas de integración y neutralidad del núcleo |
| `docs/` | Resumen del proyecto, arquitectura, calidad y seguridad, hoja de ruta y ADR |
| `runtime/` y `GarageTwin.exe` | Runtime Node.js y lanzador de la app para Windows x64 |

El repositorio contiene todo lo que el programa necesita para funcionar (código, packs con sus datos verificados y modelo 3D). No incluye los manuales de servicio de terceros usados como fuentes; sus datos y su trazabilidad están en los packs.

## Principios

- **Ningún dato crítico sin fuente.** Si el pack no tiene el dato con fuente aplicable, no se inventa: queda pendiente o bloqueado.
- **Seguridad fail-closed.** Ante la duda, el motor se detiene; no asume ni interpola.
- **Núcleo puro y determinista.** Mismo pack, misma unidad y mismas acciones producen siempre el mismo resultado.
- **Local-first y privado por defecto.** Sin cuentas, sin nube y sin telemetría; los datos personales de la unidad no forman parte del repositorio ni de los packs.
- **Presentación separada del dominio.** El 3D es una proyección de los datos; las reglas viven en el núcleo.

## Avisos

- GarageTwin es una herramienta de formación y preparación. **No sustituye** al manual de servicio oficial, a las campañas del fabricante ni a un profesional cualificado; no es una guía para intervenir sobre un vehículo real. Cada usuario es responsable de cualquier trabajo en su vehículo.
- GarageTwin no está afiliado, patrocinado ni respaldado por Toyota, Subaru ni sus marcas asociadas. Las denominaciones Toyota, GT86, Subaru y BRZ se usan de forma nominativa para identificar los vehículos simulados.
- Los manuales y la documentación de terceros conservan la licencia de sus titulares y no se incluyen ni se redistribuyen con el proyecto.
- El runtime Node.js incluido en `runtime/` se distribuye bajo licencia MIT (`runtime/Node-LICENSE.txt`).
- El modelo 3D «Toyota GT86 3D Model (Free)» es obra de Mpgs.studio3DModels (@mpgs.studio) y se usa bajo licencia Creative Commons Attribution 4.0 International (CC BY 4.0); la atribución completa está en `packages/viewer-3d/assets/models/mpgs/ATRIBUCION.md` y en el panel «Información y avisos» de la app.

## Documentación

- [Resumen del proyecto](docs/00-resumen-ejecutivo.md)
- [Arquitectura](docs/03-arquitectura.md)
- [Calidad, seguridad y aspectos legales](docs/07-calidad-seguridad-legal.md)
- [Aplicación de escritorio](apps/desktop/README.md)
- [Decisiones de arquitectura (ADR)](docs/adr/)

**Estado:** prototipo funcional en desarrollo activo. La app ejecutable está disponible para Windows x64; el código y las pruebas se ejecutan con Node.js 26 o superior.
