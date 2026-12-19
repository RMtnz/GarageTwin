# Reauditoría GT-165 · Despiece del builder `accessories` en 10 builders por pieza

- **Fecha:** 2026-12-19 (CET). **Auditor:** qa-safety-verifier (independiente; no edita el entregable; solo escribe este informe).
- **Alcance:** GT-165 (`workshop-ux-3d`, solo `packages/viewer-3d/`): `src/bay.js`, `src/scenes/gt86-bay.js`, `test/scene-presentation.test.ts`, `test/vehicle-proposal.test.ts`, `demo/viewer-3d.bundle.js`, `README.md` §31; `tools/preview.ts` y `preview-out/**` declarados sin cambios. Proceso ligero, sin navegador.
- **Veredicto:** **PASS** — 0 P0 · 0 P1 · 0 P2 · 2 P3 no bloqueantes. Refactor interno sin cambio de geometría, presentación, dominio ni seguridad; la declaración se reproduce con medios independientes.

## 1. Comprobaciones realizadas y evidencia

### 1.1 Confinamiento
- **Hecho (mtime):** la ventana de edición de GT-165 es 2026-12-19 01:52:10–01:53:35 y solo contiene archivos bajo `packages/viewer-3d/`: `src/bay.js` y `src/scenes/gt86-bay.js` (01:52:10), `test/vehicle-proposal.test.ts` y `test/scene-presentation.test.ts` (01:52:33), `demo/viewer-3d.bundle.js` (01:52:33) y `README.md` (01:53:35). Sin cambios en `apps/desktop/`, `vehicle-packs/`, `packages/sim-core/`, `packages/pack-compiler/` ni `docs/` posterior a esa hora.
- **Anteriores a la ventana:** `docs/04-hoja-de-ruta.md`, `docs/adr/ADR-0015`, `docs/08-backlog-mvp.md` y `docs/3d-catalogo-piezas-gt86.md` tienen mtime 01:49–01:50 (trabajo de Mavis, fuera del entregable); `preview-out/**` máximo 01:38:36.975; `tools/preview.ts` 01:41:30 con SHA-256 `cee4c5a69c89d635bbc56d5bd64bfdb906fb5583ab63359c033e40be402a7183`, idéntico al declarado en §30.2 (GT-164).

### 1.2 Suites y packs
- `node --test "packages/viewer-3d/test/*.test.ts"` → tests 214, pass 214, fail 0, cancelled 0, skipped 0, todo 0. Sin coincidencias de `.skip`, `.only` ni `.todo` en `packages/viewer-3d/test/*.test.ts`.
- `npm test` → tests 482, pass 482, fail 0, skipped 0 (26,6 s).
- `npm run validate:packs` → exit 0; BRZ VÁLIDO 0 errores/0 avisos (`37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`); GT86 VÁLIDO 0 errores/0 avisos (`db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28`).

### 1.3 Contrato de escena y sonda propia (Node, script por stdin; sin artefactos temporales)
- `validateSceneSpec(GT86_BAY_SCENE, { builders: Object.keys(BAY_SCENE_BUILDERS), maxTriangleBudget: BAY_TRIANGLE_BUDGET })` → `{ ok: true, reason: null }`; 57 piezas, 57 builders, `triangle_budget` 180 000.
- **87 estados** (matriz replicada de `test/scene-presentation.test.ts:104-137`): 87/87 con escena válida; hashes agregados presentación `5c7cc06f42a29de010f51348e0aa83e9f6905173dffb388bb479b796527766f9` y geometría `65c83355d41ba52dd2c1138fb8b6b0c8aa0fdd388a3f3772a60f49a964077c3b`, idénticos a GT-164 y a los fijados en `scene-presentation.test.ts:554-555`.
- **Presupuesto:** máximo 85 940 triángulos y 51 piezas; estado inicial 38 piezas / 78 196 triángulos; `bay_ventilador` presente con 2 084 triángulos.
- **Respaldo fail-closed:** con spec inválida `schema ...@9.9` en 7 estados (índices 0, 30, 64, 77, 82, 84, 86) `construirVanoConRespaldo` devuelve `ok:false`, motivo `esquema_desconocido:...` y hash de piezas idéntico a `buildBay` (38/39/40/40/39/43/40 piezas).

### 1.4 Builders, orden y paridad legacy
- `src/bay.js`: `buildAccessories` y `accessoriesPart` ausentes; 0 coincidencias de `accessoriesPart|buildAccessories|"accessories"|accessories:` en `src/*.js` y `src/scenes/*.js`; 0 en el bundle. `BAY_SCENE_BUILDERS` (`src/bay.js:2718-2742`) tiene 57 claves y ninguna `accessories`; ninguna pieza de la spec usa `accessories`.
- **10 builders nuevos** en `src/bay.js:1266, 1297, 1320, 1364, 1387, 1405, 1436, 1476, 1506, 1539`, registrados en `2718-2742` (`airbox`, `resonator`, `battery`, `batteryTerminal`, `fuseBox`, `strutTowers`, `coolantReservoir`, `radiatorHoses`, `hoseClamps`, `alternator`), todos función y distintos. Producen exactamente las 10 piezas declaradas con el mismo `id` y etiqueta que la spec, en posiciones consecutivas 14–23 de `buildBay({ known: true })`, en el mismo orden que la tabla de §31.1.
- `buildBayLegado` (`src/bay.js:2533`) llama a las 10 funciones en el mismo orden en `2575-2584` (entre `buildExhaustDetails` y `buildStrutBar`).
- **Solo cambia `builder` en la spec:** clonada en memoria `GT86_BAY_SCENE` con esas 10 piezas revertidas a `accessories`, el hash canónico es `7d1967342a678fd88929637482f69bba8ad352f34e45a38de2c5eba2ab62186b` (antiguo declarado); la spec actual da `b8cf30f6552ddc926891f414ca89d6006dffb56c7dcbbc509a0409edb3bb9b14`, que coincide con `test/vehicle-proposal.test.ts:61`.

### 1.5 Bundle, `preview-out` y privacidad
- **Bundle:** `demo/viewer-3d.bundle.js` SHA-256 `d8bde0887ea5cb540d48efba56443ae584385bd6b4a6b9d2de07416888be0e47`, 747 997 B; coincide byte a byte con `buildBundleSource()` calculado desde `src/` y no contiene `accessories`, `accessoriesPart` ni `buildAccessories`.
- **`preview-out/`:** 182 PNG, 46 961 710 B; `final/` 39/39 PNG; mtime máximo 2026-12-19T01:38:36.975 (anterior a la ventana de GT-165, coherente con «no regenerado»). El agregado declarado `21f81a4d…` no se reproduce (ver P3-01).
- **Privacidad:** 0 coincidencias de `usuario`, `C:\Users` o `biblioteca-privada` en `src/bay.js`, `src/scenes/gt86-bay.js`, `test/scene-presentation.test.ts`, bundle y texto nuevo de README §31 (0 coincidencias tras `## 31`). `test/vehicle-proposal.test.ts:322,727,905` solo usa rutas sintéticas neutras `C:/Users/alguien` y `C:/Users/usuario`. El README completo conserva 9 menciones preexistentes, incluida `usuario` en `README.md:1113` (ver P3-02).

### 1.6 Aserciones no debilitadas y README §31
- `test/scene-presentation.test.ts`: presupuesto 180 000 intacto (`134, 201, 537-538`); `maxParts === 51` (`576`); hashes agregados exactos (`573-574`); respaldo fail-closed con spec inválida, clave de dominio, builder inexistente y presupuesto excedido (`590-620, 936-957`); 7 estados del respaldo comparados por hash con `buildBay` (≥ 3 exigidos). Privacidad conservada en `test/vehicle-proposal.test.ts:291,682`. La prueba GT-165 (`test/scene-presentation.test.ts:664-700`) comprueba builders, ausencia de `accessories`, ids, unicidad y 57/57; la sonda propia añade etiquetas y orden.
- **README §31:** consistente con lo medido (48→57 builders, 57 piezas, tabla de builders, hashes, bundle `d8bde088…0e47` / 747 997 B, `preview-out` no regenerado, visor 214/214, `npm test` 482/482, packs 0/0).

## 2. Hallazgos
- **P0 / P1 / P2:** ninguno.
- **P3-01 — hash agregado de `preview-out` no reproducible.** Condición: §31.3 declara `21f81a4d8e37970e72f67175df44a100cee641fa45a1647febd85fbfca12fa16` sin documentar el algoritmo; no coincide con SHA-256 de líneas de hash ordenadas ni con las convenciones ya probadas en `docs/reviews/2026-12-18-reauditoria-gt157-modo-unico-y-brz-oculto.md:123`. Impacto: ninguno en el entregable; sí impide verificar por hash la identidad byte a byte frente a la instantánea previa, aunque recuento (182), bytes (46 961 710), `final/` (39/39) y mtime máximo (01:38:36.975, previo a GT-165) lo respaldan. Evidencia: sonda propia y mtime.
- **P3-02 — ruta con usuario real en `packages/viewer-3d/README.md:1113` (preexistente).** Condición: el README tocado (solo al añadir §31) conserva `C:\Users\usuario\Documents\GarageTwin\privado\GT86\fotos-vano\` en una sección antigua. Impacto: documental/privacidad; no introducido por GT-165 y ausente de §31, pruebas y código. Evidencia: `tools.grep` sobre el README; recomendación: neutralizar el segmento de usuario en una pasada documental.

## 3. Qué queda sin verificar
- **Algoritmo del agregado SHA-256 de `preview-out`:** no consta en docs; no se pudo reproducir (P3-01). Para verificarlo haría falta el script/comando con que se calculó o un manifiesto previo por archivo.
- **Diff exacto de `src/bay.js` frente a GT-164:** sin Git ni copia previa; la paridad se acredita con los hashes agregados de 87 estados idénticos a GT-164, la reconstrucción del hash canónico antiguo y la revisión de los 10 bloques y del respaldo legacy.
- **Navegador real y fps:** no ejecutados (proceso ligero y refactor sin cambio visual); requiere abrir la demo en navegador si se exige.
- **Cierre documental:** `docs/08-backlog-mvp.md:163` y `docs/3d-catalogo-piezas-gt86.md:106` aún dicen «EN CURSO»; es tarea de Mavis tras este informe, no del entregable.
