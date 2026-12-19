# Reauditoría QA independiente · Rework del vano motor del GT86 (GT-151 · fase F0 de ADR-0015)

- **Fecha y hora:** 2026-12-18, 19:32–20:15 CET (sesión de verificación independiente).
- **Rol:** Verificador de Seguridad y Calidad (`qa-safety-verifier`). Auditoría independiente sin editar el entregable.
- **Alcance:** rework del vano motor del GT86 (GT-151, F0 de la ADR-0015): `packages/viewer-3d/` (`src/bay.js`, `src/bay-tools.js`, `src/hotspots.js`, `tools/preview.ts`, pruebas cambiadas, `demo/viewer-3d.bundle.js`, `README.md` y `preview-out/**`) y las ediciones documentales asociadas de Mavis en `docs/` (ADR-0015, `00`, `03`, `04`, `06`, `08`, `3d-fuentes-modelo-gt86.md` y `3d-auditoria-vano-fotos-gt86.md`).
- **Fuera de alcance (comprobado sin cambios):** `apps/desktop/`, `packages/sim-core/`, `packages/pack-compiler/`, `vehicle-packs/`, `biblioteca-privada/`, valores de seguridad y `pack_hash`.
- **Documentos de referencia:** `AGENTS.md` (reglas 1, 2, 3, 5, 6, 8 y 9; §5 propiedad), `docs/00-resumen-ejecutivo.md`, `docs/03-arquitectura.md`, `docs/07-calidad-seguridad-legal.md`, `docs/adr/ADR-0015-modelado-asistido-fotos-y-biblioteca.md`, `docs/3d-auditoria-vano-fotos-gt86.md`, `docs/08-backlog-mvp.md` (E10/GT-151), `docs/04-hoja-de-ruta.md` §10, `docs/3d-fuentes-modelo-gt86.md` y `packages/viewer-3d/README.md` §3 y §17–§24.
- **Informe QA previo (intacto):** `docs/reviews/2026-12-18-verificacion-independiente-navegador-playwright.md`, SHA-256 `A54C883EF78255E8DFC2AFAE652450659366E720146C2AAF9234EB6FF00062D6`, 86 891 bytes; hash comprobado al inicio y al final de la sesión.
- **Fotos privadas de referencia (solo lectura, no copiadas):** `C:\Users\usuario\Documents\GarageTwin\privado\GT86\fotos-vano\vano-02-general-cenital.jpg` (1280×960), `vano-03-lado-derecho.jpg` y `vano-04-lado-izquierdo.jpg` (960×1280). `vano-01-frontal-capo-abierto.jpg` no se ha abierto ni usado.
- **Veredicto:** **PASS** (0 P0, 0 P1, 0 P2; 8 P3 abiertos, menores; ver §5 y §7).

## 1. Líneas base verificadas

| Elemento | Valor verificado por QA |
|---|---|
| Bundle `packages/viewer-3d/demo/viewer-3d.bundle.js` | SHA-256 `86C6EF2790305F906B7D9E644A01931E62DB871AD82406431AC534A13009DA7C`, **593 851 bytes**, mtime `2026-12-18T18:13:37.294Z`. Coincide con el esperado. |
| Bundle **servido** por el servidor local (`http://127.0.0.1:4173/viewer3d/viewer-3d.bundle.js`) | Descargado a `C:\Users\usuario\gt-qa-served-bundle.js` (fuera del workspace): SHA-256 idéntico `86C6EF27…DA7C` y 593 851 bytes; contiene `bay_resonador`, `bay_filtro_tapa`, `bay_caja_fusibles`, `bay_barra_torretas` y `bay_deposito_frenos`. |
| Packs (`npm run validate:packs`) | Exit 0. **BRZ** `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190` (fuentes=7, specs=24, estados=22, piezas=9, herramientas=5, consumibles=1, pasos=24; errores=0, avisos=0). **GT86** `db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28` (fuentes=20, specs=25, estados=27, piezas=9, herramientas=11, consumibles=3, pasos=23, 4 aproximaciones; errores=0, avisos=0). Sin cambios. |
| `apps/desktop/` | 52 archivos; mtime máximo `2026-12-18T08:30:00.197Z` (≤ 08:30Z). Sin cambios. |
| `packages/sim-core/` / `packages/pack-compiler/` / `vehicle-packs/` | 21 / 56 / 27 archivos; mtime máximo `2026-12-17T22:12:11.871Z` / `2026-12-17T22:12:11.896Z` / `2026-12-17T12:20:37.700Z`. Sin cambios. |
| `biblioteca-privada/` | 10 261 archivos; mtime máximo `2026-12-17T08:49:51.844Z`. Sin cambios. |
| `src/workshop.js` (SUPPORT_POINTS) | SHA-256 `EC62B55E429B2E0F1F0EA095CB97376A64B6E00AC4E8918410688A02FEF857D4`, mtime `2026-12-17T23:14:46.124Z`. Intacto. |
| `src/game-camera.js` | SHA-256 `3C807E9CD74A020ABCD527D69F05CB8CA47B47A1CC820D1FDFA95124C7B36AF3`, mtime `2026-12-17T22:15:53.893Z`. Intacto (presets de cámara sin cambios). |
| `src/viewer.js` | SHA-256 `84C480E78410AE6FCE05C0B02D316A12B1A5D20863BCBE81EDF6B734930D83D8`, mtime `2026-12-17T23:43:26.588Z`. Intacto. |
| Archivos del visor tocados (mtime UTC) | `bay-tools.js` 18:01:06 (21 431 B) · `test/bay-viewer.test.ts` 18:04:00 (32 684 B) · `test/game-camera.test.ts` 18:05:06 (19 770 B) · `test/realism.test.ts` 18:05:06 (20 829 B) · `test/occluder.test.ts` 18:05:06 (11 917 B) · `tools/preview.ts` 18:05:21 (53 610 B) · `src/hotspots.js` 18:05:31 (6 197 B) · `test/faithful.test.ts` 18:06:01 (7 165 B) · `test/bay.test.ts` 18:10:09 (58 236 B) · `src/bay.js` 18:13:36 (121 188 B) · `demo/viewer-3d.bundle.js` 18:13:37 (593 851 B) · `README.md` 18:31:50 (189 182 B). |
| `docs/` (ediciones de Mavis) | mtime 17:39:50–17:50:25Z: `AGENTS.md`, `README.md` raíz, `docs/03-arquitectura.md`, `docs/00-resumen-ejecutivo.md`, `docs/g1-registro-sesiones.md`, `docs/3d-auditoria-vano-fotos-gt86.md` (nuevo), `docs/adr/ADR-0015…md`, `docs/08-backlog-mvp.md`, `docs/06-documentacion-gt86.md`, `docs/04-hoja-de-ruta.md`, `docs/3d-fuentes-modelo-gt86.md`. |

**Codificación y saltos de línea:** comprobado byte a byte en los 12 archivos del visor tocados (incluido el bundle): **LF, sin CR y UTF-8 sin BOM** (p. ej. `bay.js` 2 524 LF / 0 CR; `bay-tools.js` 525 LF; `hotspots.js` 127 LF; `preview.ts` 985 LF; `README.md` 977 LF; bundle 11 983 LF / 0 CR; 0 BOM en todos). Lo cubre además `test/boundary.test.ts:47-63` (pasa).

**Confinamiento:** ningún PNG modificado desde 2026-12-18T10:00Z fuera de `packages/viewer-3d/preview-out/`; **0** archivos `.jpg/.jpeg` en el workspace (fuera de `biblioteca-privada/`, que tampoco tiene JPG); **0** archivos que coincidan con `vano-0*` o `freno-0*`; **0** archivos `gt-qa*` en el workspace. Las menciones de texto a las fotos privadas en `README.md`, `bay.js` y `hotspots.js` son admisibles. Las capturas y artefactos de QA viven solo en `C:\Users\usuario\` (ver §3.6) y no se copian al workspace.

## 2. Método y evidencia reproducible

1. **Integridad:** `Get-FileHash` y `Get-Item` de bundle, packs, informe QA previo y archivos por ámbito; `npm run validate:packs`; barrido de archivos modificados desde 2026-12-18T10:00Z fuera de los ámbitos esperados.
2. **Contrato y código:** lectura de `bay.js` (aviso, licencia, presupuesto, picking, anclas, `BAY_PART_POSITIONS`, admisión, accesorios, barra, frenos, mazos, soporte frontal, filtro, unión), `bay-tools.js`, `hotspots.js` y `tools/preview.ts`; ejecución con Node de `buildBay` para leer `BAY_PART_POSITIONS`, `BAY_PICK_IDS`, `BAY_TRIANGLE_BUDGET`, colores por vértice y recuento de triángulos/piezas.
3. **Pruebas:** `npm test`, `npm run test:ui` y `node --test "packages/viewer-3d/test/*.test.ts"`; lectura de las pruebas GT-151 y de frontera.
4. **Vistas previas:** inventario y mtimes de `preview-out/**`; comparación SHA-256 de `final/` contra la raíz; regeneración de `pieza-filtro`, `pieza-motor`, `pieza-tapa`, `pieza-varilla` y `pieza-union-llave` en `C:\Users\usuario\gt-qa-preview4` (carpeta fuera del workspace) con `node packages/viewer-3d/tools/preview.ts <dir> --piezas`, y de `pieza-union` y `pieza-union-llave` en `C:\Users\usuario\gt-qa-preview`.
5. **Revisión visual:** lectura como imagen de las tres fotos privadas (solo lectura) y de 17 vistas de `preview-out/` (§3.5), más 8 capturas del navegador.
6. **Navegador real:** Playwright MCP (Chromium headless) contra el servidor local ya activo `http://127.0.0.1:4173/?pack=toyota-gt86-zn6`; clics reales (no `dispatchEvent`), lectura de rects, `elementFromPoint`, estado `data-estado`, resumen y consola (§3.6).

## 3. Comprobaciones realizadas

### 3.1 Contrato del visor y código (sin reglas de dominio)

- **Avisos y licencia conservados y actualizados:** `BAY_NOTICE` (`bay.js:71-75`) mantiene «ilustrativo… sin cotas del pack, sin escala» y añade que la presentación se orienta con fotos privadas de la unidad («referencia visual interna, no versionada ni incrustada») y que el visor no decide nada del procedimiento. `BAY_LICENSE` (`bay.js:77-83`) mantiene geometría procedural original, uso interno, sin licencia pública, y declara que las fotos privadas solo se usaron como referencia de presentación y no se copian ni incrustan. |
- **Presupuesto y picking:** `BAY_TRIANGLE_BUDGET = 180000` (`bay.js:90`) sin cambios; `BAY_PICK_IDS` (`bay.js:93-101`) conserva los 7 ids (`tapa_llenado`, `varilla_nivel`, `filtro_aceite`, `union_filtro`, `carter`, `tapon_vaciado`, `motor`). Verificado en ejecución: `BAY_PICK_IDS = ["tapa_llenado","varilla_nivel","filtro_aceite","union_filtro","carter","tapon_vaciado","motor"]`.
- **Anclas (fuente única):** `BAY_FILLER {x:1.29, z:-0.41}` (`bay.js:235`), `BAY_DIPSTICK {x:1.455, z:0.25}` (:236), `BAY_FILTER_AXIS {y:0.46, z:-0.18}` (:237), `BAY_UNION {x:1.47, y:0.46, z:-0.18}` (:238), `BAY_DRAIN {x:1.09, z:0}` (:239) y `ANCHOR_Y {filler:0.745, dipstick:0.88, drain:0.085}` (:249) sin cambios en estos dos últimos. `BAY_PART_POSITIONS` (`bay.js:2505-2513`) leída en ejecución: `tapa_llenado [1.29,0.745,-0.41]`, `varilla_nivel [1.455,0.88,0.25]`, `filtro_aceite [1.6,0.46,-0.18]`, `union_filtro [1.49,0.46,-0.18]`, `carter [1.16,0.17,0]`, `tapon_vaciado [1.09,0.085,0]`, `motor [1.15,0.6,0]`. Coherente con la tabla de §24.2.
- **`hotspots.js`:** importa `BAY_PART_POSITIONS` y deriva los anclas de apoyo de `SUPPORT_POINTS` (sin literales duplicados). Nota de `varilla_nivel` (`hotspots.js:61`): «Posición aproximada: calibración visual con las fotos privadas de la unidad (presentación, GT-151). El pack GT86 no tiene una posición verificada de la varilla; no es una cota de taller.» La prueba `test/faithful.test.ts:74-83` exige «aproximada», «fotos privadas» y «no tiene una posición verificada|no es una cota de taller». Correcto.
- **`bay-tools.js`:** `BAY_TOOL_KINDS` (4 formas), `BAY_TOOL_PARTS`, `BAY_GESTURES` (8 gestos), `BAY_GESTURE_MS = 900` conservados; `buildHandTool` usa por defecto `union {x:1.47,y:0.46,z:-0.18}` y `filterAxis {y:0.46,z:-0.18}`, y `buildBay` le pasa `UNION` y `FILTER_AXIS`; el trapo distingue el asiento del filtro por `z < 0.03 && x > 1.5` (sigue siendo cierto con `z = -0.18`). Sin cambios de gestos, animaciones ni formas.
- **Datos del pack / seguridad:** `resolveBayState` (`bay.js:351-383`) solo normaliza booleanos de presentación; `buildBay` no contiene pares, capacidades, tolerancias ni secuencias; las etiquetas llevan «(ilustrativo)»; `test/boundary.test.ts` (6/6) comprueba que `src/` no importa núcleo/compilador/Three/red y no contiene vocabulario de dominio (`applyAction|startSession|safety_gate|preconditions?|effects|torque|par de apriete|spec_ref|@spec(`). Pasa.
- **Marcas/logotipos:** grep sobre `packages/viewer-3d/src` de `TOYOTA|SUBARU|TAB|D-4S|BOXER|DENSO|Brembo`: no hay ninguno en la geometría; la única aparición es «Toyota» en la licencia nominativa (`bay.js:80`; también `gt86-model.js:2,600,604` y `workshop.js:73`, preexistentes). No hay primitivas de texto ni texturas con texto en `bay.js`/`bay-tools.js`. El emblema Toyota que se ve en el parachoques de primeros planos pertenece al GLB de terceros (preexistente, fuera de F0). |
- **Piezas nuevas y ubicación (coordenadas de `bay.js` contrastadas con la prueba GT-151 de `test/bay.test.ts:570-670`):** caja de aire x 1,41–1,605, z −0,545 a −0,345 (delantera izquierda, con pies al piso y 4 clips); resonador (1,57; 0,415; 0,06) delantero centro; batería (0,81; 0,44) trasera derecha con tapa roja del borne positivo en `z = 0,375` (interior, como en la foto); caja de fusibles (1,24; 0,57–0,675; 0,60) derecha delante de la torreta; torretas x 0,98, z ±0,625 con 3 espárragos; depósito/cuello de refrigerante (1,58; 0,50) y vaso (1,555; 0,405); depósito de frenos (0,8; 0,64; −0,425) trasero izquierdo con tapón amarillo; tapa redonda del filtro (1,265; −0,285), más interior que la boca (z −0,41) como en la foto; barra de torretas de torreta a torreta curvada hacia el cortafuegos (y 0,75–0,80); soporte frontal x 1,8, z ±0,74.
- **Recuento de triángulos (reproducido con Node 26, `buildBay`):** base `{known:true}` = **73 964 tris / 37 piezas** (coincide con el README en triángulos; ver P3-01 en piezas). Combinaciones máximas probadas: **82 816 tris / 52 piezas** (todos los flags + `filling` + `draining` + llave dinamométrica sobre el tapón), 82 428 / 52 (llave de mano sobre la unión), 81 420 / 50 (`draining` + llave dinamométrica sobre el tapón). Siempre muy por debajo de 180 000. Las pruebas de margen (`test/realism.test.ts`) pasan.

### 3.2 Pruebas automatizadas (ejecutadas por QA)

| Comando | Resultado exacto |
|---|---|
| `npm test` | **423 tests, 423 pass, 0 fail**, 0 cancelados, 0 omitidos (33,7 s). |
| `npm run test:ui` | **83 tests, 83 pass, 0 fail** (29,4 s). |
| `node --test "packages/viewer-3d/test/*.test.ts"` | **153 tests, 153 pass, 0 fail** (4,3 s). |
| `npm run validate:packs` | Exit 0; BRZ y GT86 válidos, 0 errores / 0 avisos, `pack_hash` intactos (§1). |
| `test/boundary.test.ts` (dentro de las suites) | 6/6: sin imports prohibidos, sin vocabulario de dominio (incluidos todos los `src/*.js`), LF/UTF-8 sin BOM, bundle sincronizado con `build-bundle.ts`, bundle evaluable sin DOM/WebGL, escena determinista. |

Las pruebas GT-151 son sustantivas: `test/bay.test.ts:570-670` comprueba piezas nuevas presentes, lados (batería/borne/caja de fusibles/aire/resonador/soporte/barra/torretas/frenos/refrigerante/tapa y filtro/unión/varilla/alternador), 2 columnas de conductos por bancada (4) y 2 de bobinas por bancada (4), y ausencia de logotipos; `test/faithful.test.ts` la nota de la varilla; `test/occluder.test.ts:101` la visibilidad de la unión desde «Motor» con el GLB real; `test/game-camera.test.ts:185` la caja de aire por fuera del filtro/unión.

### 3.3 Vistas previas (`preview-out/`)

- **Inventario real:** **182 PNG** = raíz 61 + `taller/` 17 + `juego/` 22 + `piezas/` 31 + `fiel/` 12 + `final/` 39. Coincide exactamente con la tabla de §24.4.
- **Fechas:** mtime mínimo `2026-12-18T18:13:50.576Z` (`gt86-lateral.png`), máximo `2026-12-18T18:30:52.876Z` (`fiel-perfil.png`); **0 PNG anteriores a 18:10Z** (ninguno obsoleto por fecha). Los 61 nombres de la raíz corresponden a los 7 `gt86-*` base + 10 `taller-*` + 15 `juego-*` + 24 `pieza-*` + 5 `fiel-*` que genera la herramienta; `final/` contiene 39 copias.
- **`final/` vs raíz:** 39/39 con SHA-256 idéntico al archivo homónimo de la raíz (0 discrepancias).
- **Reproducibilidad:** la pasada completa `--piezas` en carpeta externa reproduce byte a byte los PNG del repo (`pieza-filtro 20DE8CDB431D…`, `pieza-motor E0A5D9FABCDB…`, `pieza-tapa 12977A0A3050…`, `pieza-varilla 293512572156…`, `pieza-union-llave 76AFB8E10BBF…`). El atajo `--vista=<nombre>` aislado sí diverge en dos vistas (ver P3-03).

### 3.4 Revisión visual de fidelidad de presentación

Vistas leídas como imagen: `final/juego-motor-frontal.png`, `final/juego-motor.png`, `final/juego-motor-paso9.png`, `final/juego-paso22-varilla-motor.png`, `pieza-motor.png`, `pieza-frontal-motor.png`, `pieza-caja-aire.png`, `pieza-torretas.png`, `pieza-admision-mariposa.png`, `pieza-bobinas.png`, `pieza-varilla.png`, `pieza-tapa.png`, `pieza-union-llave.png`, `pieza-llave-cromo.png`, `pieza-union.png`, `pieza-filtro.png` y `juego-motor-zoom-max.png`, contrastadas con las tres fotos privadas.

| Criterio de la auditoría (§5) | Resultado verificado |
|---|---|
| Lado **derecho (+Z)**: batería trasera con borne rojo, caja de fusibles delante de la torreta, alternador plateado, varilla amarilla delantera, torreta y depósito/cuello de refrigerante delantero | **Cumple.** En el render cenital (imagen-izquierda = derecha del coche, misma convención que la foto) y en `pieza-torretas`/`pieza-varilla`/`pieza-motor`: batería con tapa roja, caja de fusibles, alternador plateado, aro amarillo de varilla con cuello rojo, torreta con 3 espárragos y tapón amarillo de refrigerante. |
| Lado **izquierdo (−Z)**: caja de aire delantera con cierres, resonador, tapón de llenado amarillo con tapa redonda negra al lado, filtro/unión, torreta y depósito de frenos trasero | **Cumple.** `pieza-caja-aire`/`pieza-tapa`: caja nervada gris oscura con clips, tubo corrugado con abrazadera, tapón amarillo y tapa negra redonda contigua (más interior que el tapón, como en la foto); `pieza-filtro`/`pieza-union`: filtro azul y unión en el frente izquierdo; `pieza-admision-mariposa`: depósito de frenos blanco/translúcido con tapón amarillo junto al cortafuegos y torreta izquierda. |
| Colector negro con tapa moldeada y 4 conductos (2 por bancada) | **Cumple.** `pieza-admision-mariposa` y `pieza-bobinas`: cámara negra centrada, tapa con resalte y nervios, 4 conductos curvos con bridas y tornillos; sin texto ni marca. |
| Conducto corrugado ancho con abrazaderas | **Cumple.** Diámetro ~90–104 mm, 46 fuelles, mariposa de aluminio con actuador y 2 abrazaderas de acero. |
| Barra de torretas entre torretas junto al cortafuegos | **Cumple.** Tubular negra curvada tras el colector con placas y tornillos. |
| 2 bobinas por bancada (4 en total) | **Cumple.** `pieza-bobinas` y prueba GT-151 (dos columnas por lado). |
| Chapa interior clara, sin piezas flotando ni atravesando, sin piezas del vano antiguo mal ubicadas | **Cumple.** Paredes/piso gris claro con polvo; caja de aire con pies al piso (x 1,5), resonador y caja de fusibles con soporte, batería en bandeja, frenos y vaso de refrigerante con soporte; sin tapón gris antiguo de radiador ni caja de aire junto al cortafuegos. En WebGL (paso 22) el vano queda dentro del hueco del capó sin atravesar carrocería. |
| Ausencia de logotipos o textos de marca | **Cumple** en la geometría del vano. (El emblema del parachoques es del GLB de terceros, preexistente y fuera de F0.) |
| Balance de materiales (plástico negro y goma dominantes; aluminio entreabierto) | **Cumple.** En `juego-motor-frontal` y `pieza-motor` dominan negro/goma; alternador y tapa de distribución asoman entre accesorios. |

**Observación de lectura (no es defecto):** en las vistas por pieza el elemento activo recibe el tinte ámbar de pieza activa (`ACCENT [1.0,0.7,0.14]`, `tintAmount 0.42`, `bay.js:103,407-424`), por lo que en `pieza-union*` y `pieza-filtro` la unión (acero) y el cuerpo del filtro (azul) se ven dorados. Comprobado que los colores por vértice de `bay_union_filtro` son acero (`0.56,0.58,0.62` / `0.70,0.72,0.76`) y los del filtro son azul (`0.16,0.28,0.50`). No es un material erróneo.

### 3.5 Verificación en navegador (Playwright MCP · Chromium headless · 1280×720 salvo indicación)

Servidor: `http://127.0.0.1:4173/?pack=toyota-gt86-zn6` (ya activo; no se modificó el workspace). Capturas en `C:\Users\usuario\gt-qa-151-*.png` (fuera del workspace).

**Carga inicial.** HTTP 200; título `GarageTwin · Taller (sesión local)`; `body[data-modo="juego"]`; `#juego[data-estado="ready"]`; `#juego-paso-pill` «Sin empezar»; `#viewer3d-status` «Modelo fiel: 65 mallas, 1152374 triángulos.»; canvas 1280×720; `#juego-cargando.hidden = true`; 23 pasos en `#steps-list`; 11 herramientas en `#juego-cinturon`. Consola: **1 error** (404 de `/favicon.ico`, preexistente y benigno), 0 avisos; todas las demás peticiones 200/201 (incluido el GLB y `/viewer3d/viewer-3d.bundle.js`).

**Sesión GT86 de extremo a extremo, clics reales, sin recargar:**

| Paso | Acción real (rect del elemento) | Resultado |
|---|---|---|
| ready → 1 | Clic en `#juego-btn-empezar` | Paso 1/23 «Prepara el vehículo»; 6 condiciones `.juego-cond` (todas `hit:true`). |
| 1 → 2 | 6 clics reales en las condiciones + clic en `#juego-btn-comprobar` | Paso 2/23 «Coloca gato y soportes»; hotspots visibles `apoyo_del_der` [693,451,28,44] y `apoyo_tras_der` [611,354,28,44], ambos `hit:true`. |
| 2 → 3 | `apoyo_del_der` [693,451,28,44] | Paso 3/23 «Quita la tapa de llenado»; hotspot `tapa_llenado` [1026,337,28,44] `hit:true`. |
| 3 → 4 | `tapa_llenado` [1026,337,28,44] | Paso 4/23 «Vacía el aceite usado»; hotspot `tapon_vaciado` [838,378,28,44] (vista Bajos). Captura `gt-qa-151-01-paso4-bajos.png` |
| 4 → 5 | `tapon_vaciado` [838,378,28,44] | Paso 5/23 «Junta nueva del tapón». Captura `gt-qa-151-02-vaciado.png` |
| 5 → 6 | `carter` (hotspot activo/pulsable) | Paso 6/23 «Coloca el tapón de vaciado». |
| 6 → 7 | `tapon_vaciado` | Paso 7/23 «Aprieta el tapón de vaciado». |
| 7 → 8 | `tapon_vaciado` | Paso 8/23 «Extrae el filtro de aceite»; `filtro_aceite` [996,314,28,44] `hit:true`. |
| 8 → 9 | `filtro_aceite` [996,314,28,44] | Paso 9/23 «Extrae la unión del filtro»; `union_filtro` [963,304,28,44] `hit:true`; llave de mano montada. Captura `gt-qa-151-03-paso9-filtro-union.png` |
| 9 → 10 | `union_filtro` [963,304,28,44] | Paso 10/23 «Coloca la unión del filtro». |
| 10 → 11 | `union_filtro` | Paso 11/23 «Aprieta la unión del filtro»; chip «Par de apriete: 45 N·m · verificado · RM2098-ES · Ver fuente»; llave dinamométrica en mano y marcada en el cinturón. Captura `gt-qa-151-04-paso11-union-dinamometrica.png` |
| 11 → 12 | `union_filtro` | Paso 12/23 «Limpia el asiento del filtro». |
| 12 → 13 | `union_filtro` | Paso 13/23 «Lubrica la goma del filtro». |
| 13 → 14 | `filtro_aceite` [996,314,28,44] | Paso 14/23 «Coloca el filtro nuevo». |
| 14 → 15 | `filtro_aceite` | Paso 15/23 «Aprieta el filtro de aceite» (chip 14 N·m visible por contrato de la app). |
| 15 → 16 | `filtro_aceite` | Paso 16/23 «Añade aceite nuevo»; hotspot `tapa_llenado` [938,183,28,44] `hit:true` en la parte alta del vano (lado izquierdo, junto a la caja de aire), en zona libre del HUD. Captura `gt-qa-151-05-paso16-llenado.png` |
| 16 → 17 | `tapa_llenado` [938,183,28,44] | Paso 17/23 «Coloca la tapa de llenado». |
| 17 → 18 | `tapa_llenado` | Paso 18/23 «Baja el vehículo». |
| 18 → 19 | `apoyo_del_der` [693,451,28,44] | Paso 19/23 «Arranca el motor»; `#juego-contacto` visible [906,488,195,48] `hit:true`, `aria-label` «Llave de contacto: arrancar motor · motor parado». Captura `gt-qa-151-06-paso19-arranque.png` |
| **19 → 20** | **Clic real en `#juego-contacto`** | Paso 20/23 «Comprueba fugas de aceite»; llave oculta; hotspot `carter` [862,331,28,44] `hit:true`. |
| 20 → 21 | `carter` [862,331,28,44] | Paso 21/23 «Para el motor y espera»; `#juego-contacto` [922,488,179,48] `hit:true`, `data-motor="running"`, `aria-label` «Llave de contacto: parar motor · motor en marcha». Captura `gt-qa-151-07-paso21-parar-motor.png` |
| **21 → 22** | **Clic real en `#juego-contacto`** | Paso 22/23 «Comprueba el nivel de aceite»; hotspot `varilla_nivel` [952,276,28,44] `hit:true`, sobre la varilla extraída (aro amarillo y cuello rojo) en el lado derecho delantero del vano. Captura `gt-qa-151-08-paso22-varilla.png` |
| 22 → 23 | `varilla_nivel` [952,276,28,44] | Paso 23/23 «Verificación final»; 1 condición. Captura `gt-qa-151-09-paso23-final.png` |
| 23 → completado | Clic en la condición + `#juego-btn-comprobar` | `#juego[data-estado="completed"]`; píldora «Completado»; «Trabajo completado»; `#juego-resumen` visible [25,343,454,255] con «Pasos completados: 23/23», «Rechazos del núcleo: 0», «no es una nota oficial…» y botones de exportar; 4 medallas («Sesión completa», «Sin rechazos», «Sin omitir pasos», «Sin ayuda»); progreso `aria-valuenow="23"`, `aria-valuetext="23 de 23 pasos resueltos · completado"`. Captura `gt-qa-151-10-completado.png` |

Todos los clics de hotspot devolvieron `hit:true` en el centro en el momento del clic. Los rects difieren de los del informe previo (p. ej. `varilla_nivel` [952,276] antes [744,241]; `tapa_llenado` [938,183] antes [871,312]) porque las anclas se han movido a su lado nuevo manteniendo los presets de cámara, no por cambio de cámara.

**Vistas y coherencia WebGL:** captura `gt-qa-151-15-motor-webgl.png` (sesión nueva → Empezar → Cámara → `[data-camara="motor"]` → `Abrir capó`): el preset «Motor» es el 3/4 delantero con el vano a la derecha que reproduce `preview-out/final/juego-motor.png`; capó abierto, vano dentro del hueco sin atravesar carrocería, iluminación legible, sin artefactos; el hotspot de cada paso cae en la zona libre (tarjeta `#juego-panel-paso` abajo-izquierda, cinturón y línea de seguridad abajo).

**Modo avanzado (ida y vuelta, sin recargar):** ☰ → «Avanzado (formulario e información técnica)» → `body[data-modo="clasico"]`, `#juego.hidden = true`, `#btn-volver-juego` visible; vuelta con clic real → `data-modo="juego"`, `#juego.hidden = false`, `#juego-resumen` visible [25,343,454,255] con la misma `data-firma` y 4 medallas (el P2-01 del informe previo sigue corregido). Capturas `gt-qa-151-11-avanzado.png` y `gt-qa-151-12-vuelta-juego.png`.

**Degradación 2D:** ☰ → «Ver esquema 2D (respaldo)» → estado «Modo 2d (usuario). Ilustrativo, sin escala.», canvas oculto (0×0), `.gtv3d-schematic` visible [0,0,1280,720] (captura `gt-qa-151-13-esquema-2d.png`). Vuelta: «Ver modelo técnico (respaldo)» → «Volver al modelo fiel» → «Modo 3d (modelo_fiel). Ilustrativo, sin escala.», canvas visible de nuevo (captura `gt-qa-151-14-vuelta-modelo-fiel.png`). La vuelta directa 2D → «Volver al modelo fiel» no restaura el 3D (ver P3-05, preexistente).

**Tamaños reducidos:**

| Tamaño | Resultado |
|---|---|
| **640×360** (paso 1→2) | Sin desbordamiento (0/0). Barra superior [8,8,624,88] con ☰, Cámara, «?» y «Abrir/Cerrar capó» `hit:true`. Panel [8,107,624,144]; cinturón [8,256,624,54]; línea de seguridad [8,316,624,36]. «Comprobar» [20,248,116,37] requiere scroll interno del panel (el clic con auto-scroll funcionó → paso 2). Captura `gt-qa-151-16-640x360-paso1.png`. **Paso 2:** panel [8,165,624,86]; hotspots `apoyo_del_der` [339,218,28,44] y `apoyo_tras_der` [298,170,28,44] con `hit:false` (debajo del panel; P3-06, preexistente). Captura `gt-qa-151-17-640x360-paso2.png`. |
| **375×667** (paso 2→3) | Sin desbordamiento (0/0). Barra [8,8,359,119]; panel [8,450,359,107]; cinturón [8,563,359,54]; seguridad [8,623,359,36]. Hotspots `apoyo_del_der` [193,351,28,44] y `apoyo_tras_der` [168,322,28,44] `hit:true`; clic real en `apoyo_del_der` → paso 3; `tapa_llenado` [286,317,28,44] `hit:true`. Capturas `gt-qa-151-18-375x667-paso2.png` y `gt-qa-151-19-375x667-paso3.png`. |

**Consola tras toda la interacción:** 1 error (404 `favicon.ico`, preexistente), 0 avisos. El resto de recursos, 200/201.

## 4. Criterios de aceptación (ADR-0015 F0 · auditoría §5 · GT-151)

| # | Criterio | Resultado |
|---|---|---|
| F0-1 | Checklist de discrepancias actual vs. foto con evidencia | **Cumple.** `docs/3d-auditoria-vano-fotos-gt86.md` §3 (P1-01…P1-15, P2-01…P2-06, P3-01/02) con referencia a foto y código; §2 convención de coordenadas; §5 criterios del rework. |
| F0-2 | Cambios confinados a `packages/viewer-3d/` y su README (y protocolo en `docs/`) | **Cumple.** Solo `packages/viewer-3d/**` (mtime 18:01–18:31Z), `docs/**` y `README.md`/`AGENTS.md` de Mavis (17:39–17:50Z). `apps/desktop/`, núcleo, compilador, packs y biblioteca privada sin tocar (§1). |
| F0-3 | Sin valores nuevos de seguridad ni cambios en packs | **Cumple.** `validate:packs` 0/0 con `pack_hash` intactos; `bay.js`/`bay-tools.js` sin pares, capacidades ni mediciones; solo paleta/geometría de presentación; `boundary.test.ts` sin vocabulario de dominio. |
| F0-4 | Sin fotos ni datos personales en el workspace versionable | **Cumple.** 0 JPG, 0 `vano-0*/freno-0*`, 0 PNG nuevos fuera de `preview-out/`; las fotos siguen solo en la carpeta privada; `vano-01` no usado. |
| F0-5 | Pruebas y verificación en navegador/QA sin P0/P1 | **Cumple.** `npm test` 423/423, `test:ui` 83/83, visor 153/153, `validate:packs` 0/0; sesión 23/23 con clics reales y 0 errores de consola nuevos; esta reauditoría: 0 P0, 0 P1, 0 P2. |
| GT151-1 | Vista «Motor» con vano reconocible GT86/BRZ FA20 (todos los elementos) | **Cumple** (§3.4; piezas presentes y en su lado). |
| GT151-2 | Ningún elemento en el lado invertido | **Cumple** (coordenadas + pruebas GT-151 + render/WebGL). |
| GT151-3 | Anclas y hotspots a sus piezas; pruebas actualizadas y en verde; `npm test` y `validate:packs` | **Cumple.** Nota de la varilla actualizada; prueba de foco/clic de `tapa_llenado` (`bay-viewer.test.ts`), cámara, oclusión y nota; suites en verde. |
| GT151-4 | `preview-out` regenerado y revisado; presupuesto respetado e informado; sin errores de consola; encuadre en zona libre del HUD | **Cumple** (182 PNG, revisión, 73 964 base / máx. observado 82 816 < 180 000; encuadre verificado en 1280×720 y 375×667; 640×360 con P3-06 preexistente). |
| GT151-5 | README del visor actualizado (cambios, triángulos y evidencia) y nota del hotspot de la varilla | **Cumple** (§24, líneas 870-977; ver P3-01/P3-02 por cifras/afirmación menor). |
| GT151-6 | Verificación independiente de QA y cierre documental en backlog/hoja de ruta | **Parcial (QA cumplido con este informe).** El cierre documental en `docs/08` (GT-151:150) y `docs/04` §10, y las casillas §6 de la auditoría, siguen indicando «rework encargado»/pendientes (archivos con mtime 17:39–17:50Z, anteriores a los artefactos de 18:01–18:31Z): corresponde a Mavis tras este informe (P3-08). |

## 5. Hallazgos (ordenados por severidad)

### P0 · Críticos

Ninguno.

### P1 · Bloqueantes

Ninguno. Los 15 P1 de `docs/3d-auditoria-vano-fotos-gt86.md` (identidad, lados, piezas dominantes, materiales, paredes) están resueltos y verificados en código, pruebas, vistas y navegador. No se ha detectado ningún elemento en el lado invertido, ninguna pieza dominante ausente ni piezas del vano antiguo mal ubicadas.

### P2 · Mayores

Ninguno nuevo ni abierto del rework.

### P3 · Menores (abiertos)

**P3-01 · README §24.3: recuento de piezas base y máximo de triángulos no reproducidos exactamente.**
- **Condición que lo dispara:** comparar la tabla de `packages/viewer-3d/README.md:928-930` con `buildBay` ejecutado en Node 26.
- **Impacto observado:** la fila base declara 39 piezas y `buildBay({known:true}).parts.length` devuelve **37** (los triángulos sí coinciden: 73 964). El «Máximo … 82 432 / 51» no se reproduce con las combinaciones probadas: el máximo obtenido por QA es **82 816 / 52** (todos los flags + `filling` + `draining` + llave dinamométrica sobre el tapón) y 82 428 / 52 (llave de mano sobre la unión). Sin efecto en seguridad ni en el presupuesto (todos << 180 000; las pruebas de margen pasan).
- **Evidencia:** `node --input-type=module -e "import {buildBay} from './packages/viewer-3d/src/bay.js'; …"` (recuento base y combinaciones); `README.md:928-930`. **Hipótesis (no confirmada):** el estado exacto con el que se midió el máximo no está documentado en el README.

**P3-02 · README §24 afirma una cobertura de prueba de marcas mayor que la real.**
- **Condición que lo dispara:** leer `README.md:874` junto a `test/bay.test.ts:669`.
- **Impacto observado:** el README dice que una prueba comprueba que `src/bay.js` no contiene «TOYOTA, SUBARU, D-4S, BOXER, DENSO, TAB ni Brembo»; la aserción realmente es `/D-4S|BOXER|DENSO|Brembo/i` sobre `bay.js` (no incluye TOYOTA, SUBARU ni TAB, y no revisa `bay-tools.js`). QA ha comprobado por grep que la geometría no contiene esos textos y que «Toyota» solo aparece en la licencia nominativa (`bay.js:80`): no hay defecto en el entregable, solo en la afirmación sobre la prueba.
- **Evidencia:** `test/bay.test.ts:669`; `bay.js:80`; `README.md:874`.

**P3-03 · `tools/preview.ts --vista=<nombre>` aislado no reproduce exactamente algunos PNG de la pasada completa.**
- **Condición que lo dispara:** regenerar una sola vista con `--vista=` en una invocación aislada.
- **Impacto observado:** `pieza-filtro` aislada = `353A8672332C…` frente a `20DE8CDB431D…` del repo (6 265 px distintos, máx. 39/255, en una región de 83×134 px del filtro); `pieza-motor` aislada = `422EB3E57813…` frente a `E0A5D9FABCDB…` (2 006 canales). Determinista dentro de la misma invocación, pero depende del orden de vistas. La **pasada completa** por carpeta (`--piezas` sin `--vista`, que es la documentada en §24.4) reproduce byte a byte los PNG del repo (`pieza-filtro`, `pieza-motor`, `pieza-tapa`, `pieza-varilla`, `pieza-union-llave`, `pieza-union`). Afecta solo al atajo de iteración de la herramienta de desarrollo, no a la app ni a los artefactos versionados.
- **Evidencia:** regeneraciones en `C:\Users\usuario\gt-qa-preview` (aislado), `gt-qa-preview3` (tapon+filtro) y `gt-qa-preview4` (pasada completa) comparadas por SHA-256 y diferencia por píxel.

**P3-04 · Presentación (preexistente): el filtro nuevo instalado conserva los colores por vértice del filtro usado.**
- **Condición que lo dispara:** `buildBay({known:true, filterNew:true})` (filtro instalado, sin extraer).
- **Impacto observado:** la geometría del filtro se cachea por `bay_filtro_aceite:in` (`bay.js:1852`) tanto para el filtro usado como para el nuevo instalado, de modo que los colores por vértice siguen siendo `[0.16,0.28,0.50]` (usado) aunque `part.color` sea `[0.07,0.42,0.93]` (nuevo). Las pruebas comparan solo `part.color` (`test/bay.test.ts:146`, `test/game-camera.test.ts:163`). Diferencia cromática sutil en un estado no crítico; no cambia disposición, picking ni seguridad. No consta que GT-151 lo haya introducido (la caché por pieza ya existía).
- **Evidencia:** ejecución de `buildBay` e inspección de `geometry.colors` de `bay_filtro_aceite`; `bay.js:1820-1862`; `bay.js:396-404`.

**P3-05 · UX (preexistente, fuera de GT-151): «Volver al modelo fiel» no sale del modo 2D si el modelo ya era «fiel».**
- **Condición que lo dispara:** ☰ → «Ver esquema 2D (respaldo)» → abrir ☰ → «Volver al modelo fiel».
- **Impacto observado:** el estado sigue en «Modo 2d (usuario)…» y el canvas queda oculto; el aviso «Modelo fiel de nuevo…» aparece aunque no se vuelve a 3D. Causa: `viewer.setModel('fiel')` devuelve antes de tiempo si `next === state.model` (`viewer.js:1341-1342`) antes de `setMode('3d','modelo_fiel')`, y `app.js:4368-4373` solo llama a `setModel('fiel')`. Ruta alternativa verificada: «Ver modelo técnico (respaldo)» → «Volver al modelo fiel» sí restaura el 3D («Modo 3d (modelo_fiel)…», canvas visible). `viewer.js` y `app.js` no se han tocado en GT-151 (mtimes 2026-12-17 y ≤ 2026-12-18T08:30Z).
- **Evidencia:** `packages/viewer-3d/src/viewer.js:1338-1356`; `apps/desktop/public/app.js:4361-4374`; medición en navegador (§3.5).

**P3-06 · Accesibilidad (preexistente, fuera de GT-151): a 640×360 los hotspots del paso 2 quedan bajo la tarjeta de paso.**
- **Condición que lo dispara:** ventana 640×360 (equivalente a zoom 200 % sobre 1280×720), paso 2.
- **Impacto observado:** `apoyo_del_der` [339,218,28,44] y `apoyo_tras_der` [298,170,28,44] con `hit:false` porque el panel [8,165,624,86] los cubre; en el paso 1 «Comprobar» [20,248,116,37] exige scroll interno del panel. A 375×667 no ocurre (hotspots libres y pulsables). No es regresión de GT-151: `apps/desktop/`, `game-camera.js` y `SUPPORT_POINTS` no han cambiado. En 640×360 la barra superior y el menú siguen accesibles (correcciones previas intactas).
- **Evidencia:** medición de rects y `elementFromPoint` (§3.5); capturas `gt-qa-151-16/17`; `apps/desktop/public/juego.css` (sin cambios).

**P3-07 · Documentación: secciones históricas del README del visor describen la disposición antigua sin marca de superada.**
- **Condición que lo dispara:** leer `packages/viewer-3d/README.md` fuera de §24 (p. ej. línea 473: «caja de aire oscura pegada al cortafuegos»; línea 594: AABB de la llave de cromo con z 0,025–0,256, del lado antiguo).
- **Impacto observado:** posible confusión al cruzarlas con la disposición nueva; la §24 declara el cambio y prevalece, y `README.md:90` ya describe el filtro/unión en el lado izquierdo. Solo documentación.
- **Evidencia:** `packages/viewer-3d/README.md:90,473,594,870-977`.

**P3-08 · Cierre documental pendiente (propiedad de Mavis).**
- **Condición que lo dispara:** revisar `docs/08-backlog-mvp.md:150`, `docs/04-hoja-de-ruta.md` §10 y `docs/3d-auditoria-vano-fotos-gt86.md` §6.
- **Impacto observado:** GT-151 sigue «rework encargado a `workshop-ux-3d`» y las casillas de rework/verificación/cierre siguen sin marcar (mtime 17:39–17:50Z, anterior a los artefactos de 18:01–18:31Z). El criterio GT151-6 queda parcial hasta que Mavis cierre backlog/hoja de ruta/auditoría con este informe y lo registre en la ADR-0015. Fuera del entregable del visor.
- **Evidencia:** mtimes de `docs/**` (§1); contenido de `docs/08-backlog-mvp.md:150` y `docs/3d-auditoria-vano-fotos-gt86.md` §6.

## 6. Reservas y limitaciones (lo no verificado)

- **Capturas:** se tomaron 19 capturas en `C:\Users\usuario\` (gentileza del entorno, fuera del workspace); se revisaron como imagen 8 de ellas (`gt-qa-151-03`, `-04`, `-05`, `-08`, `-10`, `-15`, `-17`, `-19`) y las 11 restantes no se revisaron una a una (sí sus métricas de estado/rects).
- **Tamaños:** medidos 1280×720, 640×360 y 375×667; no se probaron otros tamaños intermedios. A 640×360 persiste la limitación preexistente P3-06.
- **Entorno:** Chromium headless con WebGL por software/ANGLE en el servidor del entorno; no se han medido fps ni probado GPU integrada, Firefox, WebKit ni macOS. No se ha probado lector de pantalla real, zoom nativo del navegador ni `prefers-reduced-motion` real (sin cambios en esta iteración; ver informe QA previo).
- **Presupuesto exacto:** el «máximo 82 432 / 51» del README no se reprodujo exactamente (máx. QA 82 816 / 52; ver P3-01); el límite de 180 000 se cumple con holgura en todas las combinaciones probadas.
- **Fotos privadas:** usadas solo como referencia de presentación (no se copiaron ni citaron como fuente técnica); `vano-01` no se usó. La valoración de parecido es de QA a ojo sobre 17 vistas y las capturas, no una comparación métrica.
- **Otros:** no se ha probado el flujo de exportación MD/JSON en esta pasada (sin cambios desde el informe previo, que lo validó); no se ha auditado el contenido de la biblioteca privada ni los packs (fuera de alcance y verificados como no tocados por hash/mtime).

## 7. Veredicto

**PASS** — PASS técnico y de seguridad en la reauditoría del rework del vano motor del GT86 (GT-151, F0 de ADR-0015).

- **Hallazgos abiertos:** **0 P0, 0 P1, 0 P2, 8 P3** (P3-01…P3-08). Ninguno bloquea la aceptación: P3-01/P3-02/P3-07 son exactitudes documentales del README, P3-03 es la herramienta de desarrollo de vistas previas, P3-04 es un matiz cromático preexistente de presentación, P3-05/P3-06 son comportamientos preexistentes en archivos no tocados (fuera de GT-151) y P3-08 es el cierre documental que corresponde a Mavis.
- **Criterios F0 (ADR-0015):** F0-1 a F0-5 cumplidos; **GT151-1 a GT151-5 cumplidos**; **GT151-6 parcial** únicamente por el cierre documental pendiente en `docs/08`/`docs/04`/auditoría (P3-08).
- **Integridad:** bundle `86C6EF27…DA7C` (593 851 bytes) servido e idéntico al del repo; packs BRZ `37ce3352…2190` y GT86 `db9c7a3a…4a28` válidos (0/0); informe QA previo `A54C883E…62D6` (86 891 bytes) intacto; ámbitos ajenos sin cambios; sin fotos ni capturas en el workspace.
- **Pruebas:** `npm test` 423/423, `test:ui` 83/83, visor 153/153, `validate:packs` exit 0.
- **Navegador:** sesión GT86 23/23 con clics reales sin recargar (llave de contacto en los pasos 19 y 21, `carter`, `varilla_nivel` en su lado derecho delantero, `tapa_llenado` y filtro/unión a la izquierda), 0 errores de consola nuevos, modo avanzado ida/vuelta y degradación 2D operativos (con P3-05), 375×667 sin regresión.

*Informe de revisión independiente. No se ha editado código, YAML, pruebas, README ni informes previos; solo se ha creado este archivo en `docs/reviews/`.*
