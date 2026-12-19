# Reauditoría QA independiente · GT-155 (cierre de P3-03, P3-04, P3-05 y P3-06 de presentación tras GT-151)

- **Fecha y hora:** 2026-12-18, 20:56–21:15 CET (sesión de verificación independiente).
- **Rol:** Verificador de Seguridad y Calidad (`qa-safety-verifier`). Auditoría independiente sin editar el entregable ni informes previos.
- **Alcance:** correcciones de GT-155 realizadas por `workshop-ux-3d` el 2026-12-18 ~19:33–19:53Z en `packages/viewer-3d/` y `apps/desktop/`: P3-04 (colores por vértice del filtro nuevo instalado), P3-03 (`tools/preview.ts --vista` aislado frente a pasada completa), P3-05 («Volver al modelo fiel» desde 2D) y P3-06 (paso 2 a 640×360). GT-151 no se reabre salvo regresión.
- **Informe previo (intacto):** `docs/reviews/2026-12-18-reauditoria-vano-fotos-gt151.md`, SHA-256 `8170F9BEE97666FC66EDF5D89BDC871DB1330E7AF045D1085CFDF8B010E750A3`, 39 983 bytes. Informe QA anterior (intacto): `docs/reviews/2026-12-18-verificacion-independiente-navegador-playwright.md`, SHA-256 `A54C883EF78255E8DFC2AFAE652450659366E720146C2AAF9234EB6FF00062D6`, 86 891 bytes.
- **Veredicto:** **PASS** (0 P0, 0 P1, 0 P2; 2 P3 menores, no bloqueantes; ver §4 y §5).

## 1. Comprobaciones realizadas

1. **Línea base e integridad:** bundle del repo y bundle servido, inventario/hashes/mtimes de `preview-out/**`, sincronía de `final/`, hashes de informes previos, validez y `pack_hash` de los packs, mapa de archivos modificados desde `2026-12-18T19:30Z` y mtime máximo de ámbitos ajenos frente a la línea base de GT-151; ausencia de JPG/PNG nuevos en el workspace.
2. **Suites:** `node --test "packages/viewer-3d/test/*.test.ts"`, `npm run test:ui`, `npm test` y `npm run validate:packs` (Node v26.3.0).
3. **P3-04:** ejecución de `buildBay` en **dos procesos Node separados** con órdenes `usado→nuevo` y `nuevo→usado` (más repeticiones y estado presentado), con hashes SHA-256 de `geometry.colors`, `positions`, `normals`, `mats` y `ao`, `part.color`, `pickId`, AABB y recuentos; comparación por pieza entre estado usado y nuevo; revisión de la prueba nueva en `test/bay.test.ts:175-203`.
4. **P3-03:** regeneración en carpeta temporal **fuera del workspace** de `pieza-filtro`, `pieza-filtro-sst` y `pieza-motor` aisladas (`--vista=<nombre>`, procesos separados) y de la pasada completa `--piezas` (un proceso, 31 PNG); comparación por SHA-256 entre aislada, pasada completa y repo; comprobación de `tools/preview.ts` y de README §24.4/§25; comparación con la pasada completa previa de GT-151 conservada en `C:\Users\usuario\gt-qa-preview4`.
5. **P3-05 en navegador real (Playwright MCP · Chromium headless):** servidor local `http://127.0.0.1:4173/?pack=toyota-gt86-zn6`, 1280×720. Sesión GT86 → «Empezar» → ☰ → «Ver esquema 2D (respaldo)» → medición → ☰ → «Volver al modelo fiel» → medición; ruta «Ver modelo técnico (respaldo)» → «Volver al modelo fiel» desde fiel y desde 2D; clic redundante estando ya en fiel/3D; contraste de capturas por SHA-256.
6. **P3-06 en navegador real:** paso 2 del GT86 medido a 1280×720, 640×720, 375×667, 720×400, 640×360, 600×360, 500×360, 481×360, 480×360 y 400×360 (rects, `elementFromPoint`, panel, cinturón visible, línea de seguridad, barra superior, scroll de documento y `matchMedia`); clic real en `apoyo_del_der` a 640×360; capturas fuera del workspace.
7. **Regresión de sesión:** recorrido GT86 completo 23/23 con clics reales (condiciones y «Comprobar» en paso 1; hotspots en 2–18 y 20 y 22; `#juego-contacto` en 19 y 21; condición + «Comprobar» en 23); consola; resumen; etiqueta «ilustrativo» y `BAY_NOTICE`/`BAY_LICENSE` en fuente, bundle y UI.

## 2. Evidencia y resultados observados

### 2.1 Línea base e integridad

| Elemento | Resultado verificado por QA |
|---|---|
| Bundle `packages/viewer-3d/demo/viewer-3d.bundle.js` | SHA-256 `51F24B1036E94C7423F40A1FC84429E78505C7C3639293D7EA7AB07C8689B615`, **594 669 bytes**, 593 089 caracteres, mtime `2026-12-18T19:38:55.812Z`. Coincide con el esperado. |
| Bundle servido por la app (`/viewer3d/viewer-3d.bundle.js`) | Descargado a `%TEMP%\gt-qa-155-served.js` y `gt-qa-155-served-end.js` (fuera del workspace), al inicio y al final: SHA-256 idéntico `51F24B10…9615`, 594 669 bytes. |
| `preview-out/` inventario | **182 PNG** y 0 archivos no PNG: raíz 61, `taller/` 17, `juego/` 22, `piezas/` 31, `fiel/` 12, `final/` 39. Coincide con §24.4/§25.5. |
| `preview-out/` mtimes (UTC) | raíz 19:39:09–19:45:07Z; `taller/` 19:45:07–19:45:35Z; `juego/` 19:45:35–19:46:36Z; `piezas/` 19:46:37–19:50:04Z; `fiel/` 19:50:04–19:50:18Z; `final/` 19:39:09–19:50:18Z. **0 PNG con mtime < 19:30Z**. |
| `final/` vs origen | 39/39 idénticos por SHA-256 a su archivo homónimo de origen (0 discrepancias). |
| Consistencia entre carpetas no `final/` | Para cada nombre repetido en raíz/`taller/`/`juego/`/`piezas/`/`fiel/`, 0 nombres con hash distinto: p. ej. las 7 vistas base `gt86-*` son idénticas en las 6 carpetas (42/42 comparaciones idénticas). |
| PNG que cambian | `pieza-filtro.png` → `353A8672332C678DD404C0B1C32A8649506870A40D31DB3273E6776EDDF31765` (435 399 B) en raíz y `piezas/`; `pieza-filtro-sst.png` → `5595F2306BB11CB18AB399E38BE1D22DC74D4F135354AE47717D86C4498FEE60` (419 345 B) en raíz y `piezas/`. Son las 4 rutas esperadas (2 PNG lógicos). |
| Comparación con la pasada completa previa de GT-151 (`gt-qa-preview4`) | De las 24 `pieza-*.png` previas: **22 idénticas** y **solo 2 distintas**, exactamente `pieza-filtro.png` (`20DE8CDB431D31334EA430617C00BB91FE845271F5B09A0A41B08D551C8147AB`, 435 492 B → `353A8672…`) y `pieza-filtro-sst.png` (`8595BBBDA6A9A8A0D56784694E3C8A089706EB74E923528DA4C53590271F77F8`, 419 395 B → `5595F230…`). `pieza-motor.png` sigue `E0A5D9FABCDB4BE3C52EBACE6EAF3B3A7D28C16A373FF5F614C0AB68E98BA1A7`; `pieza-tapa.png` `12977A0A…`, `pieza-varilla.png` `29351257…` y `pieza-union-llave.png` `76AFB8E1…` siguen como en el informe GT-151. |
| Informes previos | Hashes y tamaños de §0 intactos; `docs/reviews/` (39 archivos) sin mtime posterior a `2026-12-18T18:59:08Z`. |
| Packs (`validate:packs`) | Exit 0, 0 errores / 0 avisos. BRZ `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190` (24 pasos); GT86 `db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28` (23 pasos). |
| Ámbitos ajenos (mtime máximo, línea base GT-151) | `packages/sim-core` `2026-12-17T22:12:11.871Z` (21 archivos); `packages/pack-compiler` `2026-12-17T22:12:11.896Z` (56); `vehicle-packs` `2026-12-17T12:20:37.700Z` (27); `biblioteca-privada` `2026-12-17T08:49:51.844Z` (10 261); `apps/desktop/public/app.js` `2026-12-18T08:05:19Z`; `apps/desktop/server.ts` `2026-12-17T10:35:51Z`; `src/workshop.js` `2026-12-17T23:14:46Z`; `src/game-camera.js` `2026-12-17T22:15:53Z`. Sin cambios. |
| Archivos modificados > 19:30Z (excluyendo `preview-out/`) | 19:31:20 `docs/agent-model-routing.md` (24 122 B; cambio de Mavis, fuera del entregable del visor) · 19:33:06 `packages/viewer-3d/src/bay.js` (121 500) · `src/viewer.js` (79 107) · `apps/desktop/public/juego.css` (28 305) · 19:33:21 `packages/viewer-3d/test/bay.test.ts` (60 399) · `test/external-model.test.ts` (19 833) · `apps/desktop/test/juego.test.ts` (150 196) · 19:38:55 `demo/viewer-3d.bundle.js` (594 669) · 19:39:25 `apps/desktop/README.md` (76 179) · 19:52:58 `packages/viewer-3d/README.md` (201 404). **Exactamente el conjunto permitido** (más este informe). |
| `tools/preview.ts` | Sin cambios: SHA-256 `CEE4C5A69C89D635BBC56D5BD64BFDB906FB5583AB63359C033E40BE402A7183`, 53 610 B, mtime `2026-12-18T18:05:21.320Z` (idéntico a la línea base de GT-151). |
| Fotos/JPG | 0 archivos `.jpg/.jpeg` en el workspace (excluida `biblioteca-privada`, sin cambios por mtime); 0 PNG nuevos fuera de `preview-out/` y `visual/`; sin capturas ni temporales dentro del workspace. |

### 2.2 Suites y validación

| Comando | Esperado | Observado | Resultado |
|---|---|---|---|
| `node --test "packages/viewer-3d/test/*.test.ts"` | 155/155 | 155 pass / 0 fail, exit 0 (4,7 s) | **Cumple** |
| `npm run test:ui` | 84/84 | 84 pass / 0 fail, exit 0 (31,3 s) | **Cumple** |
| `npm test` | 426/426 | 426 pass / 0 fail, exit 0 (36,2 s) | **Cumple** |
| `npm run validate:packs` | 0 errores / 0 avisos | BRZ y GT86 válidos, 0/0, exit 0, `pack_hash` esperados | **Cumple** |

Recuentos de pruebas citados en §25: `test/bay.test.ts` 16, `test/external-model.test.ts` 15, `apps/desktop/test/juego.test.ts` 31 (contados por QA; coinciden).

### 2.3 P3-04 · filtro nuevo instalado (`src/bay.js:1855`)

- **Clave de caché:** `"bay_filtro_aceite:" + (center === FILTER_CENTER_PRESENTED ? "new" : state.filterNew ? "in-new" : "in")` (`packages/viewer-3d/src/bay.js:1852-1855`). Estados resultantes: usado instalado `in`, nuevo instalado `in-new`, nuevo presentado `new` (`filterCenterFor`, `bay.js:1777-1781`).
- **Colores por vértice (SHA-256 de los bytes de `geometry.colors`, 16 hex):** usado `cf93b66aaee2d6ae`; nuevo instalado `9199d6ca428f6b67`; nuevo presentado `9199d6ca428f6b67`. Distintos usado vs nuevo; el presentado comparte material nuevo. **Idénticos en los dos órdenes y en procesos separados** (`usado→nuevo` y `nuevo→usado`), y estables en repeticiones dentro del mismo proceso.
- **Diferencia real de color:** 5 400 de 7 584 vértices difieren; p. ej. vértice 2184: usado `[0.16, 0.28, 0.50]` vs nuevo `[0.08, 0.36, 0.78]` (constantes de material `MAT.filterDirty`/`MAT.filterNew`, `bay.js:199-200`). Caché operativa: repeticiones del mismo estado devuelven el mismo objeto geometría; usado y nuevo son objetos distintos (`sameGeomUsedVsNew: false`).
- **`part.color` coherente:** usado `[0.15, 0.3, 0.58]`; nuevo y presentado `[0.07, 0.42, 0.93]` (`bay.js:142-143, 1857`).
- **Sin cambio de disposición, picking ni triángulos/piezas base:** base `{known:true}` = **73 964 tris / 37 piezas**; filtro = 2 528 tris en ambos estados con `positions` y `normals` idénticas (mismo SHA-256) y AABB del filtro idéntica `[1.5480, 0.4010, −0.2381]–[1.6680, 0.5190, −0.1219]`. Estado nuevo instalado (`filterNew:true, filterTightened:true`) = 38 piezas / 74 348 tris: la única pieza añadida es `bay_filtro_aro` (esperada para el aro apretado); 0 piezas comunes movidas; 0 cambios de `pickId`; `pickId` del filtro `filtro_aceite` en todos los estados. El presentado se desplaza +0,035 en X (AABB mín. 1,5830), como antes.
- **Prueba nueva (`test/bay.test.ts:175-203`):** no tautológica. Construye `buildBay` real en orden usado→nuevo y luego nuevo→usado, lee `part.geometry.colors` y `part.color` reales y compara con `notDeepEqual`/`deepEqual`. Con la clave antigua compartida (`in`) el segundo estado reutilizaba la geometría del primero y la aserción `notDeepEqual(new1.colors, used1.colors)` habría fallado. Refuerzo de QA: ambos órdenes verificados además en procesos Node separados (no solo en el mismo proceso de la prueba).

### 2.4 P3-03 · `tools/preview.ts --vista=<nombre>` aislado (`preview.ts` sin tocar)

Carpetas temporales fuera del workspace: `C:\Users\usuario\AppData\Local\Temp\gt-qa-155-205955\{aislado-pieza-filtro, aislado-pieza-filtro-sst, aislado-pieza-motor, completo-piezas}`.

| Vista | Aislada `--vista=<nombre>` | Pasada completa `--piezas` (temp) | Repo (raíz y `piezas/`) | Coincidencia |
|---|---|---|---|---|
| `pieza-filtro.png` | `353A8672332C678DD404C0B1C32A8649506870A40D31DB3273E6776EDDF31765` (435 399 B) | `353A8672…` | `353A8672…` | **Byte a byte** |
| `pieza-filtro-sst.png` | `5595F2306BB11CB18AB399E38BE1D22DC74D4F135354AE47717D86C4498FEE60` (419 345 B) | `5595F230…` | `5595F230…` | **Byte a byte** (verificado además por QA; README §25.2 no lo exigía) |
| `pieza-motor.png` | `E0A5D9FABCDB4BE3C52EBACE6EAF3B3A7D28C16A373FF5F614C0AB68E98BA1A7` (203 689 B) | `E0A5D9FA…` | `E0A5D9FA…` | **Byte a byte** |

- Pasada completa `--piezas` en temp: exit 0, 237 892 ms, **31 PNG generados, 31/31 idénticos por SHA-256** a raíz y `piezas/` del repo (0 discrepancias).
- Causa y explicación documental: README §24.4 (línea 960) y §25.2 (líneas 998-1009) atribuyen la divergencia al choque de caché de P3-04 y ya no recomiendan evitar el atajo; el texto coincide con lo observado y con la tabla de resultados. La fila `pieza-filtro-sst` con «—» en aislada no es un error (no formaba parte de la divergencia P3-03); QA confirma que también coincide aislada.
- `tools/preview.ts` no cambió (hash/mtime/tamaño en §2.1).

### 2.5 P3-05 · «Volver al modelo fiel» desde 2D (`src/viewer.js:1343-1353`)

Navegador real (Chromium headless, Playwright MCP, 1280×720), sesión GT86 nueva → «Empezar» (paso 1/23) → capturas en `C:\Users\usuario\gt-qa-155-*.png` (fuera del workspace).

| Acción real | Estado observado |
|---|---|
| ☰ (`#juego-btn-menu`) | Menú visible, `aria-expanded="true"`; «Volver al modelo fiel» visible y `hit:true` [21, 575.5, 1238, 44]. |
| «Ver esquema 2D (respaldo)» (`#juego-btn-2d`) | `#viewer3d-status` = «Modo 2d (usuario). Ilustrativo, sin escala.»; canvas `hidden`, 0×0; `.gtv3d-schematic` visible [0, 0, 1280, 720]; menú cerrado (`aria-expanded="false"`); paso 1/23 intacto. Captura `gt-qa-155-02-2d.png`. |
| ☰ → «Volver al modelo fiel» (`#juego-btn-fiel`, antes fallaba) | `#viewer3d-status` = **«Modo 3d (modelo_fiel). Ilustrativo, sin escala.»**; canvas visible [0, 0, 1280, 720]; esquema oculto 0×0; menú cerrado; paso 1/23; aviso visible «Modelo fiel de nuevo: ya puedes pulsar las piezas del coche.»; `aria-label` del canvas = modelo fiel. Captura `gt-qa-155-03-fiel.png` (`CD9ECC8858BC20460D3C4F8B5D960A51738F0B0196DF9440C47C9B3F19A9D6C4`). **Corregido.** |
| Ruta alternativa desde fiel: ☰ → «Ver modelo técnico (respaldo)» → ☰ → «Volver al modelo fiel» | La captura en técnico (`gt-qa-155-04-tecnico.png`, `69FA71D4…B96E0`, 618 238 B) difiere de la de fiel; al volver a fiel la captura `gt-qa-155-05-fiel-antes-noop.png` es **idéntica byte a byte** a `03-fiel` (`CD9ECC88…`), con estado «Modo 3d (modelo_fiel)…», canvas visible y esquema oculto. |
| Ruta alternativa desde 2D: 2D → «Ver modelo técnico (respaldo)» → «Volver al modelo fiel» | Tras técnico desde 2D se permanece en 2D (canvas oculto, esquema visible), pero el `aria-label` pasa a «Modelo 3D esquemático…» y el aviso visible a «Modelo técnico de respaldo: el panel inferior ofrece la acción del paso.»; después «Volver al modelo fiel» restaura «Modo 3d (modelo_fiel). Ilustrativo, sin escala.», canvas visible y esquema oculto (captura `gt-qa-155-07-tecnico-desde-2d.png`). La ruta sigue funcionando. |
| Ya en fiel/3D: ☰ → «Volver al modelo fiel» | No-op real: estado, paso, canvas y aviso sin cambios; captura `gt-qa-155-06-fiel-despues-noop.png` **idéntica byte a byte** a `03-fiel` y `05-fiel-antes-noop` (`CD9ECC88…`). Menú cerrado. |

- Código: `packages/viewer-3d/src/viewer.js:1343-1353` implementa la salida del 2D en la rama `next === state.model` solo si `next === "fiel" && state.mode !== "3d"`, con `setMode("3d","modelo_fiel")`, `moveCamera(externalCamera(), 0)`, `setStatus(statusText())`, `notify()` y `requestRender()`; en 3D con el mismo modelo no toca cámara ni modo. `apps/desktop/public/app.js` no se tocó (mtime 08:05Z; `juego-btn-fiel` en `app.js:4368-4374`).
- Prueba nueva (`test/external-model.test.ts:388-410`): usa el visor montado real y comprueba `mode:"3d"`, `model:"fiel"`, `modeReason:"modelo_fiel"`, lienzo visible, estado «Modelo fiel…» y que la segunda llamada en 3D no altera la cámara. No es tautológica; cubre exactamente la regresión.
- Nota de presentación (preexistente, fuera de GT-155; ver P3-02 en §4): el texto de `#viewer3d-status` no se refresca al pulsar «Ver modelo técnico (respaldo)» en modo juego, aunque el modelo, el `aria-label` del canvas y el aviso visible sí cambian; el flujo de P3-05 («Volver al modelo fiel») sí deja el estado correcto.

### 2.6 P3-06 · paso 2 en ventanas bajas (`apps/desktop/public/juego.css:827-829`)

Consulta nueva: `@media (max-height: 420px) and (min-width: 481px) and (max-width: 720px) { .juego-panel { width: min(286px, 44vw); max-width: min(286px, 44vw); } }`. Mediciones con `getBoundingClientRect`, `elementFromPoint` en el centro del hotspot y `window.matchMedia` (paso 2/23 del GT86; rects redondeados a px):

| Tamaño | Consulta | Panel [x,y,w,h] | Borde der. panel | `apoyo_del_der` [x,y,w,h] / hit | `apoyo_tras_der` [x,y,w,h] / hit | Cinturón visible / seguridad / barra | Desbord. |
|---|---|---|---|---|---|---|---|
| **1280×720** | no | [12, 518, 480, 92] | 492 | [693, 451, 28, 44] / **true** | [611, 354, 28, 44] / **true** | [162, 621, 1058, 43] · [12, 675, 1256, 36] · [12, 12, 1256, 38], todo dentro | 0 |
| **640×720** | no | [8, 523, 624, 88] | 632 | [341, 401, 28, 44] / **true** | [297, 351, 28, 44] / **true** | tira [158, 622, 426, 43] dentro · [8, 676, 624, 36] · [8, 8, 624, 88] | 0 |
| **375×667** | no | [8, 450, 359, 107] | 367 | [193, 351, 28, 44] / **true** | [168, 322, 28, 44] / **true** | tira [158, 569, 161, 43] dentro · [8, 623, 359, 36] · [8, 8, 359, 119] | 0 |
| **720×400** | sí | [8, 186, 286, 105] | 294 | [383, 244, 28, 44] / **true** | [338, 190, 28, 44] / **true** | tira [158, 302, 506, 43] dentro · [8, 356, 704, 36] · [8, 8, 704, 88] | 0 |
| **640×360** | sí | **[8, 146, 282, 105]** | **289,59** | **[339, 218, 28, 44] / true** | **[298, 170, 28, 44] / true** | `wrap` [8, 256, 624, 54] (tira [158, 262, 426, 43], scroll interno 1287/426) · [8, 316, 624, 36] · [8, 8, 624, 88] | 0 |
| **600×360** | sí | [8, 146, 264, 105] | 272 | [319, 218, 28, 44] / **true** | [278, 170, 28, 44] / **true** | dentro del viewport | 0 |
| **500×360** | sí | [8, 126, 220, 124] | 228 | [264, 211, 28, 44] / **true** | [229, 169, 28, 44] / **true** | tira [158, 262, 286, 43] dentro · [8, 316, 484, 36] · [8, 8, 484, 88] | 0 |
| **481×360** | sí | [8, 107, 212, 143] | 219,63 | [254, 209, 28, 44] / **true** | [220, 169, 28, 44] / **true** (margen 0,37 px) | dentro del viewport | 0 |
| 480×360 | **no** | [8, 165, 464, 86] | 472 | [253, 209, 28, 44] / **false** | [220, 169, 28, 44] / **false** | dentro del viewport | 0 |
| 400×360 | **no** | [8, 155, 384, 96] | 392 | [208, 201, 28, 44] / **false** | [181, 169, 28, 44] / **false** | dentro del viewport | 0 |

- **640×360 cumple exactamente lo esperado:** panel [8, 146, 282, 105] con borde derecho 289,59 < 298 (x de `apoyo_tras_der`); ambos hotspots `hit:true`; sin desbordamiento de documento (640×360); cinturón y línea de seguridad dentro del viewport; el cinturón conserva su scroll horizontal interno y «Soportes» es `hit:true` en [487, 264, 101, 37]. **Clic real** en `apoyo_del_der` a 640×360 → paso 3/23 (`tapa_llenado` [506, 161, 28, 44]); captura `gt-qa-155-01-640x360-paso3.png` (el archivo se llama `…-01-640x360-paso2.png` pero se tomó ya en el paso 3).
- **1280×720 y 375×667 sin regresión:** hotspots y pulsables, panel/cinturón/seguridad dentro del viewport, sin desbordamiento; las posiciones de hotspots coinciden con las del informe GT-151 ([693,451]/[611,354] y [193,351]/[168,322]).
- **500×360 y 720×400:** ambos `hit:true`, sin solapes ni desbordamiento; a 500×360 el borde del panel queda a 1,33 px del hotspot trasero (ajustado pero suficiente).
- **La consulta no afecta a 667 ni 720 px de alto:** `matchMedia` = false a 375×667, 640×720 y 1280×720; el panel conserva su ancho base (359 / 624 / 480 px). Las reasignaciones de `--juego-menu-top` siguen siendo 3 (`juego.css:312, 315, 318`), como afirma §25.4.
- Capturas revisadas como imagen (fuera del workspace): `gt-qa-155-09-640x360-paso2.png`, `-11-500x360-paso2.png`, `-10-375x667-paso2.png`, `-12-720x400-paso2.png`: en las cuatro se ven los hotspots libres a la derecha/arriba del panel y la columna inferior completa.
- Prueba nueva (`apps/desktop/test/juego.test.ts:1658-1688`): fija la consulta y el ancho `min(286px, 44vw)`, comprueba que no altera scroll/flex/alto del panel, evalúa la condición a 640×360 (entra) y a 375×667/640×720/1280×720 (no entra) y el borde derecho a 640 px. Es una prueba estática de CSS (el propio README lo declara); la verificación real en navegador es la de esta reauditoría.
- **Borde no cubierto (P3-01 en §4):** a ancho ≤ 480 px y alto ≤ 420 px (480×360, 400×360) la consulta no aplica y los dos hotspots del paso 2 vuelven a quedar cubiertos por la tarjeta (`hit:false`). Es preexistente (no regresión de GT-155) y queda fuera del caso 640×360 de P3-06, pero conviene registrarlo.

### 2.7 Regresión de sesión, consola, «ilustrativo» y avisos/ licencias

- **Sesión GT86 completa 23/23 con clics reales** (1280×720, sesión nueva, sin recargar; navegador real): paso 1 con las 6 condiciones (`aria-pressed="true"`) + «Comprobar» → paso 2; 2→3 `apoyo_del_der` [693,451]; 3→4 `tapa_llenado` [1026,337]; 4→5 `tapon_vaciado` [838,378]; 5→6, 6→7 y 7→8 `tapon_vaciado`; 8→9 `filtro_aceite` [996,314]; 9→10, 10→11, 11→12 y 12→13 `union_filtro` [963,304]; 13→14, 14→15 y 15→16 `filtro_aceite`; 16→17 y 17→18 `tapa_llenado` [938,183]; 18→19 `apoyo_del_der` [693,451]; **19→20 clic real en `#juego-contacto`** [906,488,195,48] («Llave de contacto: arrancar motor · motor parado»); 20→21 `carter` [862,331]; **21→22 clic real en `#juego-contacto`** [922,488,179,48] («Llave de contacto: parar motor · motor en marcha»); 22→23 `varilla_nivel` [952,276]; **23→Completado** con la condición + «Comprobar». Todos los hotspots usados devolvieron `hit:true`.
- **Resumen final:** `#juego[data-estado="completed"]`, `#juego-resumen` visible [25, 343, 454, 255]: «Pasos completados: 23/23», «Pasos omitidos: 0», «Rechazos del núcleo: 0», «Consultas de ayuda: 0», 4 medallas («Sesión completa», «Sin rechazos», «Sin omitir pasos», «Sin ayuda»), nota «no es una nota oficial…», progreso `aria-valuenow="23"` / «23 de 23 pasos resueltos · completado». Captura `gt-qa-155-13-completado.png`.
- **Consola:** durante toda la sesión, menús, 2D/3D y cambios de tamaño: **1 error** (404 de `/favicon.ico`, preexistente y admisible), **0 avisos**; resto de recursos sin errores.
- **Etiqueta «ilustrativo»:** estado «Modo 3d (modelo_fiel). Ilustrativo, sin escala.» tras volver de 2D; `aria-label` del canvas: «Modelo fiel de terceros (CC BY 4.0)… los hotspots son posiciones aproximadas e ilustrativas. No es una referencia de taller. Escena de taller ilustrativa…»; en el juego es visible «Uso formativo · no sustituye al manual oficial · ver avisos» (capturas de paso 2).
- **`BAY_NOTICE` / `BAY_LICENSE`:** presentes e íntegros en `packages/viewer-3d/src/bay.js:71-83` y en el bundle regenerado (`demo/viewer-3d.bundle.js:4377-4390`, exportados en la línea 6835; 10 coincidencias de texto en el bundle). `BAY_NOTICE` conserva «Vano motor y piezas ilustrativos…», la referencia a las fotos privadas como presentación y que el visor no decide nada del procedimiento; `BAY_LICENSE` conserva «geometría procedural original de GarageTwin… uso interno; sin licencia pública elegida». `test/bay.test.ts:109-110` sigue comprobando ambos. El modal «Información y avisos» (`#juego-info`, [724, 12, 544, 696]) muestra en «MODELO 3D Y LICENCIAS»: «…Vano motor, capó practicable, motor y piezas de lubricación: geometría procedural original de GarageTwin, ilustrativa y sin escala; no procede de terceros ni de Toyota…», además del aviso persistente del pack GT86 y su `pack_hash`. Coherente.
- **GT-151 no reabierto:** sin regresiones observadas en la sesión, el modo 2D, los presets (hotspots en las mismas coordenadas que en la reauditoría GT-151 a 1280×720 y 375×667), el resumen ni la consola; a 640×360 el único cambio es la mejora de P3-06.

### 2.8 Documentación (§25 y notas de README)

Verificado frente a la evidencia: §25.1 (claves `in`/`in-new`/`new`, colores, 73 964/37, prueba 16); §25.2 (tabla de hashes y coincidencia aislada = completa); §25.3 (rama de `setModel`, no-op en 3D, prueba 15); §25.4 (consulta CSS, ancho 281,6 px, borde ≈289,6 px, tamaños excluidos, 3 reasignaciones de `--juego-menu-top`, prueba 31; la advertencia de «no verificado en navegador real» queda cubierta por esta reauditoría); §25.5 (bundle `51F24B10…`, 593 089 caracteres / 594 669 bytes; 182 PNG; 2 PNG lógicos / 4 rutas; suites 155/84/426; `validate:packs` 0/0). README de escritorio (línea 346) coincide. La nota de §24.4 sobre `--vista` es correcta. Sin discrepancias documentales detectadas.

## 3. Criterios de aceptación de GT-155

| Criterio (GT-155) | Resultado |
|---|---|
| (a) P3-04 corregido en `packages/viewer-3d` sin cambiar estados ni pack | **Cumple:** colores por vértice distintos y estables en ambos órdenes; `part.color` coherente; sin cambios de disposición/picking/triángulos base; prueba de regresión no tautológica; packs intactos. |
| (b) P3-03 documentado y resuelto | **Cumple:** aislada = completa = repo byte a byte para `pieza-filtro`, `pieza-filtro-sst` y `pieza-motor`; 31/31 de la pasada completa coinciden; `preview.ts` sin cambios; §24.4/§25.2 correctos. |
| (c1) P3-05 corregido y verificado en navegador real | **Cumple:** 2D → «Volver al modelo fiel» sale del 2D («Modo 3d (modelo_fiel)…», canvas visible, esquema oculto, ☰ cerrado); ruta por técnico operativa; no-op real en fiel/3D. |
| (c2) P3-06 corregido y verificado en navegador real a 640×360 | **Cumple:** panel [8,146,282,105] con borde 289,59 < 298; hotspots [339,218,28,44] y [298,170,28,44] `hit:true`; clic real funciona; 500×360 y 720×400 también; 1280×720 y 375×667 sin regresión; 667/720 px de alto no afectados. Reserva P3-01 para ≤480×360. |
| (d) README histórico con nota de superada | **Cumple** (cerrado por Mavis; §24.4 y §25 actualizados y verificados por QA). |
| Solo presentación/documentación; sin tocar núcleo, packs, biblioteca, `app.js` ni informes previos | **Cumple:** mapa de cambios confinado a la lista permitida + `docs/agent-model-routing.md` (Mavis); ámbitos ajenos con mtime de línea base; packs y `pack_hash` intactos; informes previos intactos; sin fotos/JPG nuevos. |
| Suites y validación | **Cumple:** 155/155, 84/84, 426/426, `validate:packs` 0/0. |
| Sin regresión de GT-151 | **Cumple:** sesión GT-86 23/23, 0 rechazos, 0 errores de consola nuevos, hotspots y resumen como en la línea base. |

## 4. Hallazgos (ordenados por severidad)

### P0 · Críticos

Ninguno.

### P1 · Bloqueantes

Ninguno.

### P2 · Mayores

Ninguno.

### P3 · Menores (abiertos, no bloqueantes)

**P3-01 · Borde inferior de la consulta de P3-06: con ancho ≤ 480 px y alto ≤ 420 px los hotspots del paso 2 vuelven a quedar bajo la tarjeta.**
- **Condición que lo dispara:** ventana de 481 px o menos de ancho y 420 px o menos de alto, p. ej. 480×360 o 400×360, en el paso 2 del GT86.
- **Impacto observado:** la consulta nueva exige `min-width: 481px`, así que no aplica y el panel conserva el 100 % (464 px a 480×360; 384 px a 400×360): `apoyo_del_der` [253,209,28,44] y `apoyo_tras_der` [220,169,28,44] a 480×360, y [208,201,28,44]/[181,169,28,44] a 400×360, quedan con `hit:false` (cubiertos por el panel). No hay desbordamiento de documento y cinturón/seguridad siguen dentro del viewport. Es la misma clase de limitación que P3-06 pero en ventanas muy estrechas y bajas (móvil apaisado o zoom alto sobre ventanas pequeñas); **preexistente**, no una regresión de GT-155 (el caso aceptado 640×360 y el rango 481–720 px de ancho sí quedan corregidos; a 481×360 el margen es de solo 0,37 px). Sin impacto de seguridad: los hotspots siguen siendo pulsables por teclado y el cinturón conserva «Soportes».
- **Evidencia:** mediciones de §2.6 (480×360 y 400×360: `queryApplies:false`, `hit:false`; 481×360: `queryApplies:true`, margen 219,63 vs 220 px); `apps/desktop/public/juego.css:827-829`; `apps/desktop/test/juego.test.ts:1658-1688` (la prueba evalúa 640×360, 375×667, 640×720 y 1280×720, no el borde ≤480).
- **Sugerencia (no vinculante, para próxima pasada de UI):** ampliar el rango de la consulta a `max-width: 480px` con un ancho aún menor, o reubicar hotspots/tarjeta en ese régimen.

**P3-02 · Preexistente y fuera de GT-155: «Ver modelo técnico (respaldo)» en modo juego no refresca `#viewer3d-status`.**
- **Condición que lo dispara:** en partida, ☰ → «Ver modelo técnico (respaldo)» (`#juego-btn-tecnico`), tanto desde fiel/3D como desde 2D.
- **Impacto observado:** el modelo cambia (la captura pasa de fiel a técnica; el `aria-label` del canvas pasa a «Modelo 3D esquemático…» y el aviso visible a «Modelo técnico de respaldo: el panel inferior ofrece la acción del paso.»), pero `#viewer3d-status` conserva el texto anterior («Modo 3d (modelo_fiel). Ilustrativo, sin escala.» o «Modo 2d (usuario)…»). Si ese nodo es región viva para lector de pantalla, anunciaría un estado que no coincide con el modelo mostrado. El flujo de P3-05 («Volver al modelo fiel») sí actualiza correctamente el estado. Solo presentación/accesibilidad; sin efecto en sesión, seguridad ni datos.
- **Evidencia:** `apps/desktop/public/app.js:4361-4366` (no llama a `setViewer3dStatus`, a diferencia de `btn-viewer3d-tecnico` en `app.js:4183-4190`); mediciones de navegador de §2.5 (tras técnico: estado «Modo 3d (modelo_fiel)…»/«Modo 2d…» con `aria` técnico); `app.js` no modificado en GT-155 (mtime `2026-12-18T08:05:19Z`), por lo que no es regresión del entregable actual.

## 5. Veredicto

**PASS** — PASS técnico y de seguridad de la reauditoría independiente de GT-155.

- **Hallazgos:** **0 P0, 0 P1, 0 P2, 2 P3** (P3-01 residual de borde de P3-06, fuera del caso 640×360; P3-02 preexistente fuera de GT-155). Ninguno bloquea la aceptación de GT-155.
- **P3-03, P3-04, P3-05 y P3-06 (caso 640×360):** corregidos y verificados con evidencia reproducible; P3-03 y P3-04 confirmados en procesos separados; P3-05 y P3-06 confirmados en navegador real con clics reales.
- **GT-155 queda pendiente de registro por Mavis.** Este informe **no declara cerrado GT-155**; sus hallazgos P3-01 y P3-02 quedan abiertos hasta que Mavis los registre en el backlog (`docs/08-backlog-mvp.md`, fila GT-155) y decida su tratamiento. GT-151 permanece cerrado sin reapertura.

## 6. Reservas y lo no verificado

- **Rendimiento/GPU:** no se han medido fps ni probado GPU integrada; el navegador de la sesión es Chromium headless (Playwright MCP del entorno), sin datos de renderer.
- **Navegadores/plataformas:** no probados Firefox, WebKit, Safari ni macOS.
- **Accesibilidad real:** no se ha probado lector de pantalla real ni zoom nativo del navegador (640×360 es proxy de viewport de zoom 200 %); solo atributos/ARIA y texto observados en el DOM. La incidencia P3-02 sobre `#viewer3d-status` se basa en el texto del nodo, no en una prueba con lector de pantalla.
- **Tamaños:** medidos 1280×720, 640×720, 375×667, 720×400, 640×360, 600×360, 500×360, 481×360, 480×360 y 400×360; no se ha barrido todo el rango intermedio (p. ej. alturas 421–519 px o anchos 721–900 px con poca altura) ni orientaciones adicionales. A ≤480 px de ancho y ≤420 px de alto persiste P3-01.
- **PNG supuestamente sin cambio:** la comparación independiente con la pasada previa de GT-151 (`gt-qa-preview4`) cubre las 24 piezas (22 idénticas, 2 cambiadas) y las 7 vistas base en sus 6 carpetas (42/42 idénticas); no existe un manifiesto previo completo de las 178 rutas restantes de `preview-out/` para compararlas todas una a una (sí se comprobó que las 31 de la pasada completa `--piezas` actual reproducen el repo y que `final/` y las carpetas son coherentes entre sí). Las vistas de `taller/`, `juego/` y `fiel/` no se regeneraron en temp en esta pasada (solo se regeneró `--piezas`; las demás se validaron por mtime > 19:30Z, inventario y consistencia interna); tampoco se revisaron a ojo las 182 imágenes (la revisión visual de GT-155 se limita a las 4 capturas de navegador citadas en §2.6; las vistas previas ya fueron revisadas a ojo en GT-151 y las 2 piezas cambiadas se validaron por hash/coincidencia con la regeneración, no a ojo en esta pasada).
- **Exportación MD/JSON:** no se ha vuelto a probar el flujo de exportación (sin cambios en `app.js`; validado en el informe QA previo).
- **Clics reales:** la sesión 23/23 se ejecutó con clics de Playwright sobre los elementos reales; no se probó interacción táctil ni puntero físico.
- **Dependencia del entorno:** el servidor local en `127.0.0.1:4173` ya estaba activo y sirvió el bundle nuevo (hash verificado antes y después); durante la sesión la página fue recargada una vez a `http://127.0.0.1:4173/` (pack BRZ) sin acción de QA sobre la URL, por lo que el recorrido 23/23 se reinició desde una navegación explícita al pack GT86; no se observó ningún error de consola asociado (solo el 404 de favicon). No se modificó el servidor.

## 7. Integridad final y artefactos de la auditoría

- **Único archivo nuevo en el workspace:** este informe (`docs/reviews/2026-12-18-reauditoria-gt155-p3-presentacion.md`). No se editó código, YAML, pruebas, README, `preview-out/` ni informes previos.
- **Incidencia de la propia auditoría (transparencia):** una invocación errónea de ayuda `node packages/viewer-3d/tools/preview.ts --help` interpretó `--help` como carpeta de salida y creó `C:\Users\usuario\GarageTwin\--help` con 7 PNG `gt86-*.png` recién generados; se verificó que solo contenía esos 7 archivos (mtime 19:59:21–19:59:23Z) y se envió a la papelera con el launcher del entorno (`mavis-trash`). El workspace quedó restaurado; no hay restos en la raíz ni archivos nuevos fuera de este informe.
- **Capturas (todas fuera del workspace, `C:\Users\usuario\gt-qa-155-*.png`):** `01-640x360-paso2.png` (en realidad paso 3 a 640×360, 211 302 B), `02-2d.png`, `03-fiel.png` (`CD9ECC88…`), `04-tecnico.png` (`69FA71D4…`), `05-fiel-antes-noop.png` (= `03`), `06-fiel-despues-noop.png` (= `03`), `07-tecnico-desde-2d.png`, `09-640x360-paso2.png`, `10-375x667-paso2.png`, `11-500x360-paso2.png`, `12-720x400-paso2.png`, `13-completado.png`. Revisadas como imagen: `09`, `10`, `11`, `12`; el resto mediante métricas/hashes.
- **Temporales fuera del workspace:** `C:\Users\usuario\AppData\Local\Temp\gt-qa-155-205955\` (aisladas y pasada completa `--piezas`), `%TEMP%\gt-qa-155-served.js` y `gt-qa-155-served-end.js`; `C:\Users\usuario\gt-qa-preview*` y `C:\Users\usuario\.playwright-mcp\` son del entorno/QA previo y están fuera del workspace.
- **Hashes de referencia al cierre:** bundle repo = servido = `51F24B1036E94C7423F40A1FC84429E78505C7C3639293D7EA7AB07C8689B615` (594 669 B); BRZ `37ce3352…2190`; GT86 `db9c7a3a…4a28`; informe GT-151 `8170F9BE…50A3` (39 983 B); informe QA previo `A54C883E…62D6` (86 891 B); `tools/preview.ts` `CEE4C5A6…A7183` (53 610 B); packs y ámbitos ajenos sin cambios.

*Informe de revisión independiente. GT-155 no se declara cerrado por QA; los hallazgos P3-01 y P3-02 quedan abiertos hasta que Mavis los registre.*
