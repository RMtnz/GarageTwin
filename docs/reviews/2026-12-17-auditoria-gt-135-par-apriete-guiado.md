# Auditoría QA · GT-135 «par de apriete guiado en el modo juego»

- **Fecha:** 2026-12-17 (CET)
- **Workspace auditado:** `C:\Users\usuario\GarageTwin` (estado observado en esta pasada; no hay repositorio Git, por lo que no es posible atribuir cambios por diff)
- **Auditor:** Verificador de Seguridad y Calidad (`qa-safety-verifier`), independiente; no edita el entregable.
- **Objeto:** cambios recientes de GT-135 en `apps/desktop/public/app.js`, `apps/desktop/public/index.html`, `apps/desktop/public/juego.css`, `apps/desktop/test/juego.test.ts`, `apps/desktop/test/ui-smoke.test.ts`, `apps/desktop/README.md` y `docs/08-backlog-mvp.md`.
- **Referencias leídas:** `AGENTS.md`, `docs/07-calidad-seguridad-legal.md`, `docs/02-diseno-producto.md` (§7–§10), `docs/08-backlog-mvp.md` (E9, GT-135), `apps/desktop/README.md` (modo juego), procedimiento y `vehicle.yaml` del pack GT86 (`sources.yaml` S-020), `package.json`.
- **Nota de concurrencia:** no se observaron cambios en el árbol durante esta auditoría. Los archivos de GT-135 tienen fecha 16:48–16:50; `packages/viewer-3d/src` no tiene cambios posteriores a las 16:14. Se audita el estado observado, sin tocar nada fuera de este informe.

## 1. Comprobaciones realizadas

| # | Comprobación | Resultado |
|---|---|---|
| C1 | Ningún valor de par (42/45/14 N*m) escrito en el código de la UI; chip y lectura salen de `state.plan.specs` según el `@spec(...)` del paso; `title` con etiqueta y fuente del plan | **CUMPLE** |
| C2 | Spec ausente o no `verified`: sin valor utilizable, solo aviso; la UI no valida ni bloquea | **CUMPLE** (con P3-03/P3-04) |
| C3 | HUD sin ids internos, `@spec(` ni jerga de herramientas; fallback 2D/técnico y pack BRZ intactos | **CUMPLE con observación** (P3-01: el chip muestra la referencia de fuente `S-020`; sin `@spec(`, sin ids de paso ni de herramienta) |
| C4 | `npm test` y `npm run validate:packs` ejecutados en esta pasada | **CUMPLE**: 330/330, 0 fallos; BRZ `37ce3352…` y GT86 `db9c7a3a…`, 0 errores / 0 avisos |
| C5 | Documentación coherente y migración sin alterar packs ni núcleo | **CUMPLE con P3-05** (documentación de GT-135 correcta; frase previa del README quedó obsoleta) |
| C6 | Lo no verificado se declara | **CUMPLE** (ver §5) |

## 2. Evidencia y resultados observados

### C1 · Valores de par fuera del código de la UI

- **Búsqueda de literales en la UI:** `grep` de `N\*m|N·m|Nm\b|kgf|ft\.?\*?lbf|\b42\b|\b45\b|\b14\b` y de `42\s*N|45\s*N|14\s*N|N\*m|N·m` sobre `apps/desktop/public` y `apps/desktop` (sin pruebas): los únicos 42/45/14 son ajenos al par (`app.js:2874` recorte de título a 42 caracteres; colores/geometría en `juego.css` y `scene/*.svg`). En `index.html` no hay valores: solo el contenedor vacío `<div id="juego-spec" class="juego-spec" role="note" hidden></div>` (`index.html:257`). En `juego.css:378-409` solo hay estilos. `packages/viewer-3d/src` no contiene valores de par.
- **Origen del dato:** `torqueInfoForStep(step)` (`app.js:2900-2906`) exige `step.action_type === "torque"`, extrae el id con `parseSpecRef(params.torque)` (`app.js:267-271`, solo acepta `^@spec\(([^()]+)\)$`) y lo busca con `specById` en `app.state.plan.specs` (`app.js:255-259, 2904`).
- **Chip:** `renderJuegoSpec(step, active)` (`app.js:2923-2951`) solo pinta si la sesión está `in_progress` (`app.js:3531`), muestra `String(spec.value) + unit` con `spec.unit` del plan (`:2936-2944`), la referencia `fuente <source_refs>` (`:2938-2939`) y el `title` con `torqueSpecTitle` = `spec.label` + fuentes resueltas del catálogo con `sourceText` (`:2908-2919, 443-449`).
- **Lectura en el cinturón:** `app.js:3588-3612`: `torqueReading` sale de `torque.spec.value`/`unit` del plan y solo se pinta en el botón `tool.torque_wrench` cuando es la herramienta requerida del paso (`:3598`), con `aria-label` «· par …» (`:3606`). En el paso 15 (filtro) la herramienta requerida es la SST (`tool.oil_filter_wrench_sst`), por lo que no hay lectura en botón, solo el chip; coherente con la prueba (`juego.test.ts:853-858`).
- **Unidad y tolerancia:** las specs del pack declaran `unit: "N*m"` y **no** declaran `tolerance` (`vehicle-packs/toyota-gt86-zn6/vehicle.yaml:260-305`; notas del procedimiento `cambio-aceite-y-filtro.yaml:300, 401, 499`). La UI muestra la unidad de la spec y no inventa tolerancia: conforme a S-01 y «no inventar el coche».
- **Pruebas:** las dos pruebas nuevas usan literales 42/45/14 como oráculo de contraste contra el plan real (`juego.test.ts:811, 840, 856`), lo cual es correcto y detecta derivas del pack; no son valores de la UI.

### C2 · Fail-closed en presentación y no bloqueo en la UI

- **Spec ausente o no verificada:** `torqueInfoForStep` devuelve `{spec: null, verified: false}` si no hay spec o no es `@spec(...)`, y `verified` exige `spec.status === "verified"` (`app.js:2901-2905`). En ese caso `renderJuegoSpec` (`app.js:2945-2950`) pinta `data-kind="unverified"`, icono de alerta y el texto «Par sin verificar en el pack: el apriete no se puede completar.», sin valor, sin `title` y sin fuente (`:2946-2949`). `torqueReading` queda en `null` si no está verificado (`:3591-3593`), de modo que la llave no muestra lectura ni en texto ni en `aria-label`.
- **Prueba:** `juego.test.ts:861-916` degrada en memoria la spec `engine.oil.drain_plug_torque` a `unverified` en las respuestas de sesión y comprueba en el paso 7: chip visible con clase `unverified`, texto «Par sin verificar», ausencia de «42», sin `title`, y llave sin «42».
- **La UI no valida ni bloquea:** `executeStepAction` (`app.js:3062-3069`) solo exige la herramienta del paso y envía `buildActionForStep(step)` (`:3045-3054`), que copia tipo, objetivo, herramienta y parámetros declarados (incluido `@spec(...)`) sin mirar el estado de la spec. El clic en pieza solo comprueba que la pieza toca el paso (`handlePieceClick`, `:3073-3087`). La decisión (aceptar/rechazar/bloquear) queda en `sim-core`, como exige la arquitectura.

### C3 · HUD, fallback y BRZ

- **HUD:** en el chip y su botón no aparecen `@spec(`, ids de paso (`maint.oil_and_filter…`), ids de herramienta (`tool.…`) ni jerga (`tipo:`). Los títulos y la línea corta de los pasos de apriete son textos llanos sin cifras (`app.js:2688, 2692, 2696, 2714, 2718, 2722` en `JUEGO_STEP_TITLES`/`JUEGO_STEP_LINES`). La prueba de HUD limpio (`juego.test.ts:371-378`) sigue pasando.
- **Observación:** el chip sí muestra la referencia de fuente del plan («fuente S-020»), que es un identificador interno de `sources.yaml`, y la fuente legible («RM2098-ES · …») solo va en el atributo `title` (hover). La fuente completa sí es accesible sin hover en «?» (`renderJuegoAyuda`, `app.js:3419-3438`, «Fuente: …» con `sourceText`) y en ☰ → «Información y avisos» (`renderJuegoInfo`, `app.js:3345-3358`). Ver P3-01.
- **Fallback 2D/técnico y vista clásica:** la suite de UI pasa íntegra (330/330), incluidas «sin escena 3D pulsable…», «Avanzado devuelve la vista clásica…», recorrido completo de 23 pasos, replay y exportación (`juego.test.ts`), y las pruebas de humo clásicas (`ui-smoke.test.ts`; `juego-spec` añadido solo a `STATIC_IDS`, `:147`).
- **BRZ:** `juegoDisponible()` exige sesión con visor 3D enlazado (`app.js:2830-2836`); el pack BRZ no entra en modo juego y su validación y pruebas reales pasan sin cambios (C4).

### C4 · Comandos ejecutados en esta pasada

| Comando | Resultado real |
|---|---|
| `npm test` | **330 tests, 330 pass, 0 fail**, 0 cancelled/skipped/todo; duración ≈ 9,5 s. Incluye `tests/*.test.ts`, compiler, sim-core, `apps/desktop/test/*.test.ts` y viewer-3d |
| `node --test --test-reporter=spec apps/desktop/test/juego.test.ts` | **10/10 pass**, incluidos «par de apriete guiado: valor, unidad y fuente de la spec verificada en cada paso de apriete» y «par de apriete guiado: con la spec sin verificar avisa y no muestra valor» |
| `npm run validate:packs` | exit 0. **BRZ**: `validated`, 7 fuentes, 24 specs, 22 estados, 24 pasos, 0 errores / 0 avisos, `pack_hash 37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`. **GT86**: `validated`, 20 fuentes, 25 specs, 27 estados, 23 pasos, 4 aproximaciones, 0 errores / 0 avisos, `pack_hash db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28` |
| `Get-ChildItem … LastWriteTime` | Núcleo (`packages/sim-core/src`, `packages/pack-compiler/src`, `packages/viewer-2d/src`) sin cambios desde las 07:57–07:58; archivos de GT-135 en `apps/desktop` a las 16:48–16:50 |

Ambos hashes coinciden exactamente con los esperados: packs y núcleo intactos en el estado observado.

### C5 · Documentación

- **`docs/08-backlog-mvp.md:130` (GT-135):** estado coherente con el código: chip `#juego-spec` en pasos `torque` con valor, unidad y fuente de la spec `verified` del plan, etiqueta y fuente completa en el `title`, lectura en «Llave dinamométrica», aviso «Par sin verificar en el pack» sin valor, y 2 pruebas nuevas. `docs/08:133` (resumen de estado) también es coherente; su «328/328» corresponde al estado anterior (hoy 330/330).
- **`apps/desktop/README.md:231`:** describe correctamente GT-135 (valor/unidad/fuente desde `state.plan.specs`, `title`, lectura ilustrativa, aviso sin valor, la UI no bloquea). `:287` declara 10 pruebas en `juego.test.ts` y concuerda con el recuento real (10).
- **Desfase editorial (P3-05):** `apps/desktop/README.md:229` sigue diciendo que el panel de paso compacto va «Sin ids, sin `@spec`, sin chips», afirmación que el propio chip de par desmiente. Además `:287` arrastra una frase histórica mal encadenada («…tras quitar la tapa el paso 4 pide Bajos… pantalla limpia y panel Información…»), preexistente a esta pasada.
- **Fecha y workspace:** los documentos auditados no citan rutas de sesiones antiguas; el trabajo se ejecutó en `C:\Users\usuario\GarageTwin`.

## 3. Hallazgos por severidad

**P0:** ninguno.
**P1:** ninguno.
**P2:** ninguno.

### P3-01 · El chip usa la referencia interna `S-020` y deja la fuente legible solo en `title` (hover)

- **Condición:** paso `torque` activo con spec `verified` (pasos 7, 11 y 15 del GT86).
- **Impacto:** el texto visible del HUD muestra «verificado · fuente S-020», un identificador interno del pack poco claro para el usuario; la fuente legible (RM2098-ES, edición, localizador) solo está en el atributo `title`, que no se muestra de forma fiable con teclado ni en pantalla táctil. En sentido estricto contradice «sin ids» de `README.md:229`. Mitigación verificada: la fuente completa sí está en «?» y en «Información y avisos».
- **Evidencia:** `apps/desktop/public/app.js:2913-2919, 2938-2944`; `apps/desktop/test/juego.test.ts:813` (fija «fuente S-020»); `apps/desktop/README.md:229` frente a `:231`; `index.html:257`.
- **Sugerencia:** mostrar en el texto visible una fuente corta legible (p. ej. «RM2098-ES») o enlazar el chip con el panel «?»; corregir `README.md:229`.

### P3-02 · El valor de par no se anuncia automáticamente al cambiar de paso

- **Condición:** cambio al paso activo de apriete con lector de pantalla.
- **Impacto:** `#juego-spec` es `role="note"` sin región viva (`index.html:257`); la única región viva del panel (`#juego-pista`, `role="status" aria-live="polite"`, `index.html:254`) anuncia en el paso 7 «Elige la herramienta: Llave dinamométrica.», no el par. El dato crítico del paso queda visible y en orden de lectura, pero no se anuncia solo.
- **Evidencia:** `index.html:253-257`; `app.js:3531-3541`; ausencia de `aria-live`/`aria-describedby` en `renderJuegoSpec` (`app.js:2923-2951`).
- **Sugerencia:** incluir el par en la pista anunciada o añadir `aria-live="polite"`/`aria-describedby` al chip.

### P3-03 · En el escenario hipotético de spec no verificada, «?» y «Avanzado» siguen mostrando el valor desde el texto del pack

- **Condición:** estado de sesión manipulado en memoria (spec `unverified` o ausente) como el de la prueba `juego.test.ts:861-916`. **No es alcanzable con un pack validated**: el compilador rechaza `@spec` no verificado (`E-SPEC-UNVERIFIED`, cubierto por `tests/gt86-gates.test.ts`).
- **Impacto:** en ese escenario defensivo, el HUD y la llave cumplen (solo aviso, sin valor), pero el panel «?» (`app.js:3408-3438`) muestra la instrucción completa del pack (`cambio-aceite-y-filtro.yaml:282, 383, 481`, que citan 42/45/14 N·m) y la lista «Datos del paso» imprime valor y estado `unverified`. Es texto del pack, no de la UI, y no se inventa nada; solo debilita la afirmación «solo aviso» si algún día se admitiera un bundle no validado en modo juego.
- **Evidencia:** `vehicle-packs/toyota-gt86-zn6/procedures/cambio-aceite-y-filtro.yaml:281-282, 382-383, 480-481`; `app.js:3408-3438`; `app.js:2945-2950`.

### P3-04 · Huecos acotados de cobertura de las pruebas nuevas

- **Condición:** revisión de `juego.test.ts:779-916`.
- **Impacto:** (a) la prueba negativa cubre `status: "unverified"`, pero no la spec ausente ni un `parameters.torque` que no sea `@spec(...)` (el código los trata igual: `spec: null` → aviso, `app.js:2903-2905`); (b) no se comprueba que, con spec no verificada, la UI siga enviando la acción y sea `sim-core` quien rechace (verificado por lectura de `app.js:3045-3069`, no por prueba); (c) la prueba de «HUD sin ids» (`juego.test.ts:372`) no incluye `juego-spec`, por lo que no habría detectado la referencia `S-020` de P3-01.
- **Evidencia:** `apps/desktop/test/juego.test.ts:372, 861-916`; `apps/desktop/public/app.js:2900-2906, 2945-2950, 3062-3069`.

### P3-05 · Frase obsoleta en el README del modo juego y recuento histórico

- **Condición:** leer `apps/desktop/README.md` como especificación vigente del HUD.
- **Impacto:** `:229` afirma «Sin ids, sin `@spec`, sin chips» para el panel de paso, ya falso tras GT-135; `:287` encadena mal la descripción de las 10 pruebas (texto histórico preexistente). En `docs/08:133` el «328/328» es histórico y no refleja el 330/330 actual.
- **Evidencia:** `apps/desktop/README.md:229, 287`; `docs/08-backlog-mvp.md:133`.
- **Sugerencia:** precisar en `:229` «sin chips salvo el de par de apriete (GT-135)» o «sin ids internos salvo la referencia de fuente», y ordenar `:287`.

### P3-06 · La «lectura» del botón de la llave no lleva etiqueta visible de objetivo

- **Condición:** paso 7 u 11 con la llave dinamométrica en el cinturón.
- **Impacto:** el botón muestra la píldora «42 N*m» sin texto «objetivo»/«par»; el `aria-label` dice «· par 42 N*m» y el chip contiguo dice «Par de apriete: 42 N*m», por lo que no induce a error, pero podría leerse como una medición en lugar de la referencia a aplicar. El backlog lo denomina «lectura ilustrativa».
- **Evidencia:** `app.js:3588-3612`; `juego.css:401-409`; `juego.test.ts:818-820`.

## 4. Hechos verificados frente a inferencias

- **Hechos verificados:** ausencia de valores de par en el código de la UI; lectura del plan `state.plan.specs` por `@spec(...)`; aviso sin valor con `status` distinto de `verified`; la UI no bloquea; suite 330/330; `juego.test.ts` 10/10; `validate:packs` con BRZ `37ce3352…` y GT86 `db9c7a3a…`, 0 errores / 0 avisos; núcleo sin modificar desde las 07:57–07:58; las specs de par no declaran tolerancia; la fuente legible está en «?» e «Información».
- **Inferencias:** que en un navegador real el chip no se solape con la tarjeta de 480 px ni desborde el panel (CSS revisado, no renderizado); que el contraste de `#b9f3e1`/`#ffd0d0` sobre los fondos del chip cumple WCAG (no medido con herramienta); que el estado de una sesión real con spec no verificada es inalcanzable (deducido del compilador y de `tests/gt86-gates.test.ts`, no de una prueba específica de este paso).
- **No atribuible:** sin repositorio Git no puede demostrarse por diff que no existan otros cambios ajenos a GT-135; se declara el estado observado con fechas de modificación.

## 5. Lo que queda sin verificar y qué se necesita

- **Pasada visual en navegador real:** no se ha abierto navegador (no hay herramienta de navegador en esta sesión). Falta comprobar a 1280×720 y zoom 200 % la tarjeta de paso con el chip nuevo, el chip en los pasos 7, 11 y 15 (incluida la diferencia de longitud del aviso sin verificar), contraste real, ausencia de solapes con el cinturón y con la escena. **Necesario:** abrir `node apps/desktop/server.ts` en un navegador real y recorrer los pasos 7, 11 y 15.
- **Accesibilidad real:** foco/teclado y lector de pantalla sobre el chip y el botón de la llave; comportamiento de `title` en táctil. **Necesario:** prueba manual con teclado y, si procede, auditoría con herramienta (axe o similar).
- **Comportamiento del núcleo ante spec de par no verificada en sesión:** no se ha ejecutado una sesión real con la spec de par degradada (el compilador ya impide el bundle; la suite cubre fail-closed de otras specs y de puntos de apoyo). **Necesario:** prueba de `sim-core` con bundle manipulado sobre `engine.oil.drain_plug_torque` si se quiere evidencia directa.
- **Verificación de que la UI no bloquea con spec no verificada:** confirmada por lectura de código; falta prueba automatizada que pulse la pieza con la llave y compruebe que se envía la acción y que el rechazo viene del núcleo.

## 6. Veredicto

**PARTIAL.** Corrección, seguridad de presentación, trazabilidad del dato y documentación de GT-135: **conformes** (0 P0, 0 P1, 0 P2; solo P3). No hay valores de par en el código de la UI, la spec no verificada no produce valor utilizable, la UI no bloquea y el núcleo, los packs y los hashes están intactos; `npm test` 330/330 y `validate:packs` 0/0.

El veredicto es **PARTIAL** y no PASS porque la pasada visual en navegador real y la accesibilidad real del chip nuevo no se han podido verificar en este entorno; se cerrará a PASS con esa pasada y, si se desea, corrigiendo las observaciones P3-01, P3-02 y P3-05.
