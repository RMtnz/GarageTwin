# Verificación como tester · Borrador de la segunda vertical del pack GT86 (ZN6): frenos delanteros y traseros, ruedas/neumáticos y mangueras/conductos · 2026-12-19

- **Rol:** Mavis como tester (el agente `qa-safety-verifier` fue eliminado el 2026-12-19; ver AGENTS §3 regla 8). Esta verificación no edita el entregable (pack, código ni pruebas); las correcciones las aplicaron sus propietarios: el borrador del pack, el Archivista (`gt86-archivist`); las pruebas y reglas de núcleo/gates, `sim-core-architect`; las pruebas de escritorio y el arreglo de presentación, `workshop-ux-3d`.
- **Fecha:** 2026-12-19 (~17:00 CET).
- **Objeto:** borrador de la segunda vertical del GT86 (ticket GT-173) en `vehicle-packs/toyota-gt86-zn6/` (fuente S-021, 4 procedimientos `draft`, 84 specs nuevas `unverified`, estados, herramientas, piezas, consumibles, SVG 2D), más las pruebas actualizadas y el arreglo de presentación `workshopTools()` de `apps/desktop/public/app.js`.
- **Referencias:** `docs/frenos-ruedas-y-neumaticos-gt86.md` (dossier ampliado y plan §6); `docs/04-hoja-de-ruta.md` §10; `docs/08-backlog-mvp.md` GT-173; verificación previa de la promoción vigente: `docs/reviews/2026-12-17-reverificacion-cierre-cp-i-gt86.md` (`6a20ce50…`, PASS).
- **Estado reproducido del pack GT86 (no declarado):** `pack_hash 5589f4760f19493289098238a94e73e95becf6548e07f7c649d84f4344a82d1f` · `status: validated` · `maint.oil_and_filter` `validated` / `executable: true` / `blocked_by: []` sin cambios · 4 procedimientos `draft` / `executable: false` · 21 fuentes · 109 specs (19 `verified`, 89 `unverified`, 0 `quarantine`, 1 `deprecated`) · 119 estados · 38 piezas · 23 herramientas · 6 consumibles · 5 procedimientos (182 pasos) · 2 assets · 5 aproximaciones ADR-0014 · 0 errores / 173 avisos `E-SPEC-UNVERIFIED` (todos en los 4 borradores).
- **Aislamiento (reproducido):** pack `subaru-brz-zc6-2020` `pack_hash 37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`, VÁLIDO 0 errores / 0 avisos; `procedures/cambio-aceite-y-filtro.yaml`, `procedures/cambio-aceite-y-filtro.md` y `assets/gt86-lubrication-2d.svg` sin cambios en `git diff --stat`.
- **Fuera de ámbito:** no es el dictamen de contenido de las 84 specs nuevas ni de los 4 procedimientos (siguen `unverified` y `draft`; no se promociona nada); no se re-audita la biblioteca privada ni los PDF de TechDoc; no se capturan TSB ni OM nuevos; no se abre navegador real en esta pasada (las pruebas de interfaz son DOM simulado, API, servidor y `npm run test:ui`); no se re-revisa visualmente el SVG nuevo.
- **Archivos escritos por esta verificación:** este informe y las actualizaciones de estado vigente en `AGENTS.md`, `docs/00-resumen-ejecutivo.md`, `docs/04-hoja-de-ruta.md`, `docs/05-agentes.md`, `docs/06-documentacion-gt86.md`, `docs/08-backlog-mvp.md`, `docs/checklist-legal-licencias.md`, `docs/README-interno.md` y la nota de estado de `docs/frenos-ruedas-y-neumaticos-gt86.md` (§7). Temporales de comprobación: fuera del workspace (`%TEMP%`).

## 1. Método y entorno

- **Entorno:** Windows x64, PowerShell 7, Node v26.3.0, npm 11.16.0, sin `node_modules` y sin red.
- **Comandos ejecutados:** `npm run validate:packs`; `npm test`; `npm run test:ui`; CLI `node packages/pack-compiler/src/cli.ts vehicle-packs/toyota-gt86-zn6 --json` para recuentos, avisos por archivo y catálogo de aproximaciones; inventario de archivos del pack (BOM/EOL, nombre de usuario local, SHA-256 del SVG); `git diff --stat` y revisión del diff de `apps/desktop/public/app.js`; sondeo de los 4 YAML de procedimiento (pasos, opcionales, `type: measurement`, `torque:`, `volume:`, `@spec`).
- **Sub-suites por ámbito reportadas por los propietarios y cubiertas por `npm test`:** `test:core` 92/92, `test:integration` 37/37, `test:compiler` 58/58.
- **Lectura del entregable:** dossier `docs/frenos-ruedas-y-neumaticos-gt86.md`; `pack.yaml` (bloque `procedures` y estado); los 4 YAML nuevos y sus guías `.md`; `sources.yaml`, `vehicle.yaml`, `states.yaml`, `tools/tools.yaml`, `parts/parts.yaml`, `consumables/consumables.yaml`, `assets/licenses.yaml` y `README.md` del pack; pruebas modificadas de `tests/`, `packages/sim-core/test/` y `apps/desktop/test/`.

## 2. Estado reproducido

| # | Comprobación | Evidencia | Resultado |
|---|---|---|---|
| 2.1 | Validación de ambos packs | `npm run validate:packs` → exit 0; BRZ `37ce3352…2190` VÁLIDO, errores=0 avisos=0; GT86 `5589f476…2d1f` VÁLIDO, errores=0, avisos=173 | Reproducido |
| 2.2 | Suite completa | `npm test` → `tests 494 · pass 494 · fail 0` (32,9 s) | Reproducido |
| 2.3 | Suite de interfaz/escritorio | `npm run test:ui` → `tests 91 · pass 91 · fail 0` (31,8 s) | Reproducido |
| 2.4 | Avisos del compilador | 173 avisos, todos `E-SPEC-UNVERIFIED`: `procedures/brake-hose-replacement.yaml` 58, `procedures/brake-rear-pads-and-discs.yaml` 62, `procedures/brake-pads-and-discs.yaml` 44, `procedures/wheels-tire-inspection-and-rotation.yaml` 9; 0 en `procedures/cambio-aceite-y-filtro.yaml` | Esperado en borradores |
| 2.5 | Recuentos del pack | 21 fuentes, 109 specs (19 `verified` / 89 `unverified` / 0 `quarantine` / 1 `deprecated`), 119 estados, 38 piezas, 23 herramientas, 6 consumibles, 5 procedimientos, 182 pasos, 2 assets, 5 aproximaciones | Coincide con lo anunciado |
| 2.6 | Procedimientos nuevos | 4 archivos `status: "draft"` en el pack (`executable: false` en `pack.yaml`, `blocked_by` no vacío): front 44 pasos / rear 50 / hose 53 / wheels 12 (1 opcional); `risk` high, high, high, medium; `type: measurement` 0; `volume:` 0; `torque:` solo como referencias `@spec(...)`; `@spec(brakes.front_pad_part_number)` ausente (0 coincidencias) | Conforme |
| 2.7 | Aislamiento BRZ y aceite | BRZ `37ce3352…2190` idéntico y 0/0; `cambio-aceite-y-filtro.yaml`/`.md` y `gt86-lubrication-2d.svg` no aparecen en `git diff --stat`; `maint.oil_and_filter` sigue `validated` / `executable: true` / `blocked_by: []` | Conforme |
| 2.8 | Archivos, BOM y EOL del pack | 24 archivos: 0 BOM, 0 CRLF; 0 apariciones del nombre de usuario local; SVG nuevo `assets/gt86-brakes-2d.svg` 16 813 B, SHA-256 `9b371c00a6ddde8f3cf41d9f70abce337d9374a59cf81a50c40260cfba2f6fb3` | Conforme |
| 2.9 | Privacidad y licencias | el compilador no emite `E-PRIVACY` ni errores de licencia (0 errores); 0 apariciones del nombre de usuario local; sin VIN ni datos personales nuevos en el diff | Conforme |

## 3. Contenido del borrador verificado (muestreo)

| # | Punto | Comprobación | Resultado |
|---|---|---|---|
| 3.1 | Fuentes y estados | S-021 (RM2098-ES acotada) registrada; las 84 specs nuevas quedan `unverified`; ninguna promoción de estado ni de `validated`/`executable: true`; las 4 entradas nuevas del pack llevan `blocked_by` de dictamen y revisión | Conforme |
| 3.2 | Valores críticos muestreados | Coinciden con el dossier y con los temas HTML contrastados: 26 N·m (perno de unión de manguera delantera), 73 N·m, 0,07 mm, 20 N·m, 191 mm, 7–8 muescas, 10,0 g, 1,0 mm, conflicto de descentramiento de acero 2,0 vs 1,5 mm; `brakes.fluid_spec` única (DOT 3/DOT 4 con nota); `wheels.runout_max_steel` con `applies_to_unit: false` | Conforme |
| 3.3 | Seguridad por defecto | Gates de P/freno de estacionamiento y estado protegido presentes; nivel y umbrales modelados con spec textual `inspect`/`verify` (sin `measurement` ni `fill` con volumen); H-29 tubería rígida solo inspección; patrón de rotación en X como inferencia H-33; TPWS solo aviso; sin `brakes.front_pad_part_number` en `@spec` | Conforme |
| 3.4 | Aproximación ADR-0014 | Quinta aproximación `brakes.front_pad_part_number` (`scope: identification`, solo referenciada por `parts[brakes.front_pads]`, declarada por el Archivista por encargo del propietario, fuente TSB S-019, con aviso de no usar en taller real) | Conforme |
| 3.5 | Asset 2D | `assets/gt86-brakes-2d.svg` original del proyecto, SHA-256 calculado coincidente con el registrado, licencia registrada (uso interno; publicación pendiente del usuario) y revisión visual pendiente de `workshop-ux-3d` (H-17) | Conforme con reserva |
| 3.6 | Guías narrativas | Los 4 pares YAML + `.md` existen; las guías son resúmenes propios con localización; sin texto literal extenso ni ilustraciones Toyota | Conforme |

## 4. Hallazgos durante la pasada y correcciones aplicadas

| # | Hallazgo | Corrección | Estado |
|---|---|---|---|
| 4.1 | Pruebas acopladas al pack anterior (`pack_hash`, orden de procedimientos, 4 aproximaciones, `e1b`, avisos): la suite dio 454 pass / 20 fail al introducir el borrador | `sim-core-architect`: `packages/sim-core/test/real-packs-cases.test.ts` con clave `5589f476…` y `{ steps: 23, optional: 0 }`, y descubrimiento solo de procedimientos `validated` + `executable: true`; `tests/gt86-gates.test.ts` con `nonExecutableProcedureFiles` y `assertUnverifiedWarningsOnlyFromNonExecutable` (falla cerrado si un aviso viene de un archivo desconocido), aplicados en las pruebas (3), (4) —abierta/degradada/`blocked_by`— y (14). `workshop-ux-3d`: `apps/desktop/test/{api,juego,server,ui-smoke}.test.ts` (hash, catálogo por id, `e1b` con borradores en `ready` pero `action_not_accepted`, 5 aproximaciones, recuentos 109/21/119/38/23/6/5/173, manifiesto sin Procedure y id desconocido 409) | Cerrado; `npm test` 494/494 y `test:ui` 91/91 |
| 4.2 | **Bug real de presentación** en `apps/desktop/public/app.js` `workshopTools()` (líneas ~909-937): mostraba las 23 herramientas del pack en el cinturón/vano en vez de las 11 declaradas por el procedimiento activo, al haber ya 5 procedimientos | `workshop-ux-3d` filtra por `procedure.tools` del procedimiento activo (plan o procedimiento del catálogo), con respaldo al comportamiento anterior si no hay lista declarada; solo presentación (id, nombre y forma; ningún valor técnico al visor). `juego.test.ts` comprueba las 11 del aceite y la ausencia de las demás | Corregido y cubierto |
| 4.3 | Comportamiento de la app con borradores | Verificado en pruebas: `defaultProcedureId()` elige el primer ejecutable (aceite); los borradores abren `ready` pero `start_session`/acciones se rechazan con `action_not_accepted`; id desconocido 409 `procedure_not_found`; manifiesto sin Procedure 409; sin control de inicio para borradores | Conforme |

## 5. Observaciones no bloqueantes (P3)

- **P3-01 (documental, corregida en esta pasada):** los documentos de estado vigente (`AGENTS.md` §1/§4, `docs/00-resumen-ejecutivo.md`, `docs/04-hoja-de-ruta.md` §10, `docs/05-agentes.md`, `docs/06-documentacion-gt86.md`, `docs/08-backlog-mvp.md` GT-173, `docs/checklist-legal-licencias.md` fila GT86, `docs/README-interno.md`) seguían describiendo el pack con `db9c7a3a…` y «pack intacto», y el checklist legal con 20 fuentes / 25 specs / 4 aproximaciones. Actualizados al estado vigente (`5589f476…`, 21 fuentes, 109 specs, 5 aproximaciones, 4 borradores); los párrafos históricos fechados se conservan. La cabecera del dossier `docs/frenos-ruedas-y-neumaticos-gt86.md` se matizó igualmente.
- **P3-02 (licencia y revisión visual):** el SVG nuevo `assets/gt86-brakes-2d.svg` está declarado como obra original del proyecto con uso interno y publicación pendiente de decisión del usuario; su revisión visual por `workshop-ux-3d` queda para cuando el procedimiento pase a ejecutable (H-17). No bloquea el borrador.
- **P3-03 (avisos esperados):** los 173 avisos `E-SPEC-UNVERIFIED` son la consecuencia esperada de que las 84 specs nuevas sigan `unverified`; se cerrarán con el dictamen y no afectan a `maint.oil_and_filter` (0 avisos en su archivo).
- **P3-04 (navegador real):** esta pasada no se re-ejecutó en navegador real; la interfaz se apoya en DOM simulado/API/servidor y en `npm run test:ui`. Para una futura promoción a ejecutable convendrá un humo en navegador real.

## 6. Veredicto

**PASS de borrador** (0 P0, 0 P1; 4 P3 no bloqueantes, P3-01 corregida). La pasada confirma que el borrador de la segunda vertical está completo en el pack, aislado de la vertical de aceite y del BRZ, con seguridad fail-closed, sin datos sin fuente (todo `unverified`), sin avisos fuera de los borradores y con la suite completa y la de escritorio en verde.

Este PASS **no autoriza** la promoción de los 4 procedimientos a `validated`/`executable: true` ni la de las 84 specs nuevas a `verified`: ambas quedan pendientes de dictamen de contenido (Mavis como tester) y, si procede, de promoción controlada. Reservas vigentes: uso interno/simulación (no guía de taller real), sin equivalencia BRZ↔GT86, huecos abiertos H-1…H-33 documentados en `docs/frenos-ruedas-y-neumaticos-gt86.md`, revisión visual del SVG y licencia de publicación; no se ha ampliado la captura de fuentes (TSB/OM) en esta pasada.

## 7. Documentación actualizada en esta pasada

- `AGENTS.md`: §1 (estado vigente del pack con `5589f476…` y nota del borrador) y §4 (párrafo nuevo «GT86 (2026-12-19): borrador de la segunda vertical (GT-173)»).
- `docs/00-resumen-ejecutivo.md`: actualización G1 (siguiente paso), bloque «Actualización GT86 (2026-12-19, borrador de la segunda vertical)» y «Trabajo 2».
- `docs/04-hoja-de-ruta.md`: cabecera del §10 a ~17:05 CET y bullet nuevo de cierre de la pasada (borrador, recuentos, pruebas y verificación).
- `docs/08-backlog-mvp.md`: fila GT-173 con el borrador verificado como tester y estado EN CURSO (borrador).
- `docs/05-agentes.md`, `docs/06-documentacion-gt86.md` y `docs/README-interno.md`: bloque «Actualización GT86 (2026-12-19, borrador de la segunda vertical)» antes del bloque histórico del 2026-12-17.
- `docs/checklist-legal-licencias.md`: fila GT86 actualizada (21 fuentes con S-021, 109 specs, 4 borradores, `pack_hash 5589f476…`, 2 SVG originales, 5 aproximaciones).
- `docs/frenos-ruedas-y-neumaticos-gt86.md`: nota de estado de cabecera que refleja el borrador ya añadido al pack y la verificación de tester.

*Informe redactado por Mavis como tester el 2026-12-19 (~17:00 CET); no modifica el pack, el código ni las pruebas.*
