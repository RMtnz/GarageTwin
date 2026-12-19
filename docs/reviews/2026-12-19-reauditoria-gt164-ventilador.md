# Reauditoría GT-164 · Ventilador del radiador en la escena del vano GT86

- **Fecha:** 2026-12-19 (CET). **Auditor:** qa-safety-verifier (independiente; no edita el entregable; solo escribe este informe).
- **Alcance:** GT-164 (pieza `bay_ventilador` / builder `radiatorFan` en `packages/viewer-3d/`): `src/bay.js`, `src/scenes/gt86-bay.js`, `test/scene-presentation.test.ts`, `test/vehicle-proposal.test.ts`, `demo/viewer-3d.bundle.js`, `preview-out/**`, `tools/preview.ts` (declarado intacto) y `README.md` §30. Proceso ligero: sin navegador ni servidores.
- **Veredicto:** **PASS** — 0 P0 · 0 P1 · 0 P2 · 2 P3 no bloqueantes. La declaración del Diseñador se reproduce con medios independientes; pieza solo de presentación, sin impacto de dominio, seguridad, privacidad ni presupuesto.

## 1. Comprobaciones realizadas y evidencia

### 1.1 Confinamiento
- **Hecho (mtime):** posterior a 2026-12-19 01:12:15 (cierre GT-163), excluidos `preview-out/` y `docs/08-backlog-mvp.md` (registro de Mavis, 01:16:33): solo `packages/viewer-3d/README.md` (01:43:32), `tools/preview.ts` (01:41:30), `demo/viewer-3d.bundle.js` (01:26:24), `src/bay.js` (01:26:08), `test/scene-presentation.test.ts` y `test/vehicle-proposal.test.ts` (01:25:21) y `src/scenes/gt86-bay.js` (01:19:54). Sin cambios en `apps/desktop/`, `vehicle-packs/`, `packages/sim-core/`, `packages/pack-compiler/` ni `tests/` raíz.
- **`tools/preview.ts`:** SHA-256 `cee4c5a69c89d635bbc56d5bd64bfdb906fb5583ab63359c033e40be402a7183` (53 610 B, 985 líneas), idéntico al declarado en §30.2 y sin referencias al ventilador. Ver P3-01 por su mtime.

### 1.2 Suites y packs
- `node --test "packages/viewer-3d/test/*.test.ts"` → tests 213, pass 213, fail 0, cancelled 0, skipped 0, todo 0; exit 0 (8,9 s). Sin `.skip`, `.only` ni `.todo` en `packages/viewer-3d/test/`.
- `npm test` → tests 481, pass 481, fail 0, skipped 0; exit 0 (32,8 s).
- `npm run validate:packs` → exit 0; BRZ VÁLIDO 0 errores/0 avisos, `pack_hash 37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`; GT86 VÁLIDO 0 errores/0 avisos, `pack_hash db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28`.

### 1.3 Contrato de escena y sonda propia (Node 26.3.0, script temporal en %TEMP% ya en papelera)
- `validateSceneSpec(GT86_BAY_SCENE, { builders: Object.keys(BAY_SCENE_BUILDERS), maxTriangleBudget: 180000 })` → `{ ok: true, reason: null }`; con `triangle_budget: 180001` → `presupuesto_excedido:180001:180000`. Spec: 57 piezas, 48 builders usados y 48 registrados, 5 zonas, 7 anclas, 5 presets, presupuesto 180 000 (`GT86_BAY_SCENE.triangle_budget` = `BAY_TRIANGLE_BUDGET`).
- **Matriz propia de 87 estados** (replicada de `scene-presentation.test.ts:103-137`): 87/87 con `construirVanoConEscena(...).ok === true`; hashes agregados recalculados: presentación `5c7cc06f42a29de010f51348e0aa83e9f6905173dffb388bb479b796527766f9`, geometría `65c83355d41ba52dd2c1138fb8b6b0c8aa0fdd388a3f3772a60f49a964077c3b`, idénticos a los fijados en `test/scene-presentation.test.ts:554-555`.
- **Presupuesto y piezas:** máximo 85 940 triángulos y 51 piezas (`maxParts === 51` en la prueba); estado inicial 38 piezas / 78 196 triángulos; 0 coordenadas no finitas; `bay_ventilador` presente en los 87 estados con 2 084 triángulos; dos construcciones consecutivas del peor caso dan el mismo hash (determinismo).
- **Respaldo fail-closed:** con spec inválida (`schema ...@9.9`) en `initial`, `presentedNew` y `allVisible`: `construirVanoConEscena` devuelve `ok:false` y 0 piezas; `construirVanoConRespaldo` devuelve `ok:false`, motivo `esquema_desconocido:...`, y partes idénticas en hash y longitud a `buildBay` (38/38/53 piezas, con el ventilador incluido), luego `buildBayLegado` (`src/bay.js:2522-2556`) sí incluye `buildRadiatorFan()`.

### 1.4 Geometría, colocación y marcas
- **AABB propia (estado inicial):** min `[1.560, 0.535, −0.317]`, max `[1.638, 0.667, −0.173]` (vértices en esos mismos límites); 2 084 triángulos; etiqueta «Ventilador del radiador (ilustrativo)»; color `[0.075, 0.08, 0.09]`, metallic 0.08, roughness 0.62, surface 2 (plástico); `pickId: null`, `hideBelowGround: true`, `lifted: true` (3 AABB distintos en los 87 estados por la elevación, coherente con el radiador).
- **Relación con vecinos:** detrás del radiador (max x 1.638 ≤ min x radiador 1.645) y del soporte frontal (min x 1.770); por delante de la tapa de distribución (max x 1.4925); por encima del filtro (max y 0.51904) y del resonador (max y 0.504); a 2 mm de la caja de aire (max z −0.319); orden inmediatamente posterior a `bay_radiador` en la spec (`src/scenes/gt86-bay.js:60-61`) y en `BAY_SCENE_BUILDERS` (`src/bay.js:2713-2715`).
- **Contactos reales:** sonda triángulo-triángulo (SAT de 11 ejes, epsilon 1e-9) del ventilador contra las 5 piezas con AABB solapado (`bay_vano`, `bay_juntas`, `bay_mangueras`, `bay_abrazaderas`, `bay_motor_accesorios`) en `initial`, `filterTightened`, `presentedNew` y `allVisible`: 0 cruces de AABB por triángulo y 0 intersecciones en los 4 estados; el resto de piezas no solapa su AABB.
- **Sin marcas:** 0 coincidencias de marca en el bloque del ventilador (`src/bay.js:650-759`), etiqueta y material; el spec no lleva `pick_id` ni ancla (solo presentación, sin datos de dominio ni pares).

### 1.5 Bundle, `preview-out`, privacidad y renders
- **Bundle:** `demo/viewer-3d.bundle.js` SHA-256 `ff5a6162fe658e0ffd11f83edb0113f36caf5b2e738cf241bdef730b74067afe`, 747 986 B (coincide); posterior a `bay.js`; contiene `bay_ventilador`, `radiatorFan` y la etiqueta del ventilador.
- **`preview-out/`:** 182 archivos, 182 PNG, 0 no PNG, 46 961 710 B; todos con mtime 2026-12-19 01:26:49–01:38:36 (posteriores al bundle; 0 anteriores a 01:20); por carpeta: raíz 61/17 905 583 B, `taller/` 17/2 334 911, `juego/` 22/6 473 697, `piezas/` 31/8 353 252, `fiel/` 12/1 741 907, `final/` 39/10 152 360. `final/` 39/39 con hash idéntico a su copia homónima fuera de `final/`; 82 pares raíz↔subcarpeta, 0 discrepancias.
- **Privacidad:** 0 coincidencias de `usuario`, rutas con perfil de usuario o `biblioteca-privada` en `src/bay.js`, `src/scenes/gt86-bay.js`, ambos tests tocados, bundle y texto de §30; `test/vehicle-proposal.test.ts:727,905` solo usa `/C:/Users/usuario/...` neutro. Las menciones a `biblioteca-privada` en `tools/preview.ts:41` y en el README son preexistentes y ajenas a GT-164.
- **Renders revisados:** `preview-out/final/juego-motor.png` (1280×720) y `preview-out/piezas/pieza-frontal-motor.png` (900×640): el vano muestra un módulo oscuro pequeño tras el radiador, compatible con el ventilador, sin rótulos de marca en la pieza; el emblema del frontal del coche es preexistente y ajeno a GT-164. Fidelidad subjetiva no evaluada.

### 1.6 Aserciones no debilitadas
- `test/scene-presentation.test.ts:551-618`: conserva igualdad exacta de ambos hashes, presupuesto `<= 180000`, `maxParts === 51` (único cambio 50→51, justificado por la pieza nueva), peor caso visible `>= 50` piezas y `> 60000` triángulos, y rechazo fail-closed por spec inválida, clave de dominio, builder inexistente y presupuesto excedido con respaldo idéntico a `buildBay`. `test/vehicle-proposal.test.ts:61` solo fija `GT86_SCENE_HASH_BASE = 7d196734…2186b`; la suite en verde lo valida.

## 2. Hallazgos

- **P0 / P1 / P2:** ninguno.
- **P3-01 — mtime de `tools/preview.ts` posterior a la generación de `preview-out`.** Condición: el archivo tiene mtime 01:41:30, después de los PNG (máximo 01:38:36) y de la revisión con «cámara temporal» descrita en §30.2. Impacto: ninguno en el contenido actual (SHA-256 igual al declarado y sin lógica del ventilador) y ninguno funcional; solo impide demostrar por mtime que no se editó durante GT-164 (sin Git ni hash previo anotado en la revisión de GT-162). Evidencia: `Get-FileHash packages/viewer-3d/tools/preview.ts`; `Get-Item ... | % LastWriteTime`. Recomendación: anotar hashes de referencia al inicio de cada ticket si se exige «intacto».
- **P3-02 — comentario de colocación desactualizado en `src/bay.js:653-654`.** Condición: el comentario declara «y 0,521..0,667, z -0,290..-0,070» y «entre la caja de aire (z <= -0,319) y el resonador (z >= -0,04)», mientras el AABB real medido es y 0,535–0,667, z −0,317–−0,173 (coincide con README §30 y con la prueba). Impacto: solo documental dentro del código; no afecta a geometría, seguridad ni pruebas. Evidencia: `packages/viewer-3d/src/bay.js:651-657` frente a la sonda y `test/scene-presentation.test.ts:619-668`.

## 3. Qué queda sin verificar

- **Navegador real** (Chrome/Firefox/WebKit) con el bundle nuevo y **fps** en GPU integrada: no ejecutado; requiere abrir la app en navegador y medir.
- **Fidelidad subjetiva** frente a las fotos privadas y aspecto del ventilador en primer plano a tamaño real: solo revisión de dos PNG; no se ejecutó humo de render con `tools/preview.ts` (no necesario para el veredicto).
- **Reparto «56 PNG cambiados / 126 sin cambios»** de §30.2: no verificable sin manifiesto de hashes previo; sí se verificó que los 182 PNG son posteriores al bundle y que `final/` está sincronizado.
- **Contenido de `tools/preview.ts` frente a la línea base de GT-162:** no hay hash previo registrado; solo se confirma que coincide con el declarado en §30.2 y que no contiene código del ventilador.
- **Estado del backlog:** `docs/08-backlog-mvp.md:162` sigue marcando GT-164 «EN CURSO»; su cierre es de Mavis tras este informe.
