# Reauditoría GT-167 · Fidelidad visual del motor y vano GT86

- **Fecha:** 2026-12-19 (CET). **Auditor:** qa-safety-verifier (independiente; no edita entregables; solo escribe este informe).
- **Alcance:** GT-167 (`workshop-ux-3d`, solo `packages/viewer-3d/`): `src/bay.js`, `test/scene-presentation.test.ts`, `demo/viewer-3d.bundle.js`, `README.md` §33 y `preview-out/**`; sin cambios en el resto del workspace. Sin fotos privadas; sin `--help` en `tools/preview.ts`.
- **Veredicto:** **PASS con observación** — 0 P0 · 0 P1 · 0 P2 · 1 P3 documental. **0 P0/P1: declarado para que Mavis cierre backlog, hoja de ruta, ADR-0015, catálogo y README.** La fila GT-167 del backlog sigue **EN CURSO** y sin tocar.

## 1. Comprobaciones realizadas y evidencia

### 1.1 Alcance, confinamiento y packs
- Ventana de edición GT-167 (02:37:48Z–02:48:26Z): solo `src/bay.js` (159 996 B), `demo/viewer-3d.bundle.js` (772 021 B), `test/scene-presentation.test.ts` (71 161 B), `README.md` (280 360 B) y los 182 PNG de `preview-out/` (mtime 02:39:55.781Z–02:47:58.746Z). Los cambios de `docs/` (02:16:58Z–02:18:10Z) son el cierre de GT-166 y preceden a la ventana; `docs/08-backlog-mvp.md:166` (GT-167) sigue EN CURSO e intacto.
- Sin cambios: `src/scenes/gt86-bay.js` (mtime 00:52:10Z, SHA-256 de archivo `7c5e814e…65c60be`), `packages/viewer-3d/tools/preview.ts` (SHA-256 `cee4c5a6…a7183`), `test/vehicle-proposal.test.ts` (00:52:33Z, constante `GT86_SCENE_HASH_BASE` `b8cf30f6552ddc926891f414ca89d6006dffb56c7dcbbc509a0409edb3bb9b14`), `vehicle-packs/` (máx. 2026-12-17), `sim-core`/`pack-compiler` (2026-12-17), `tests/` raíz (2026-12-17), `apps/desktop` (2026-12-18T22:47Z) y `visual/` (2026-12-18). Cero `node_modules` y cero `*.tmp/*.bak/*.log` en el workspace.
- `npm run validate:packs` → exit 0, 0 errores / 0 avisos: BRZ `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`, GT86 `db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28`.
- **Privacidad y marcas:** 0 coincidencias del usuario real ni rutas personales en `packages/viewer-3d/` (solo rutas sintéticas `usuario`/`alguien` en tests preexistentes). Sin fotos privadas. `bay.js` sin términos de marca; la spec intacta conserva el nombre `Toyota GT86` del vehículo (preexistente). Sin textos nuevos en la 3D.

### 1.2 Suites reproducidas desde la raíz
- `node --test "packages/viewer-3d/test/*.test.ts"` → 216/216, 0 fallos, exit 0.
- `npm test` → 484/484, 0 fallos, exit 0.
- `npm run validate:packs` → exit 0 (hashes arriba).

### 1.3 Contrato, prueba y calidad
- `validateSceneSpec` → `ok: true`; 57 piezas / 57 builders registrados y usados; hash canónico de escena `b8cf30f6…9b14` (sin cambios). 56 definiciones de material, todas en `MAT` (`src/bay.js:163-218`, 0 fuera); 43 materiales usados; los builders GT-167 reutilizan materiales existentes.
- Prueba GT-167 (`test/scene-presentation.test.ts:767-878`): no tautológica — suelos de triángulos, variedad de materiales (7/5/5/23/13/16/10/20/1/43), envolventes/despejes AABB, correa exactamente 720 tris y 1 material, 57/57, etiquetas ilustrativas, sin fotos/URLs/marcas y margen ≥ 70 000 en inicial, todas visibles y cargado. Aserciones de fallback fail-closed (`:590-617`) y privacidad intactas; pruebas de privacidad/vehículo sin tocar.

### 1.4 Cifras y artefactos
- **87 estados:** 87/87 válidos; agregados **presentación `adf378a90dc0e2a839985f6c0eeee0903e83566761f03a084a78687480def248`** y **geometría `f9cc1db96bb65388361960b8f7386153ec9c5a4fe733be3680ccec51ddd6ac63`**; máximo **104 156** tris / **51** piezas (estado 85); inicial **96 412** (38), `allVisible` **104 612** (53), cargado **103 244**; 10 piezas **35 172** tris (2 624/1 620/3 828/2 220/5 280/5 228/4 808/5 408/720/3 436). Margen máximo 75 844.
- **Bundle:** 772 021 B / 769 923 caracteres, SHA-256 **`15573eecb2fdecd65df39de9741bd45a029c40c4b218105f5605b8b98fcc9dd0`**, idéntico byte a byte a `buildBundleSource()` reconstruido en memoria.
- **`preview-out/`:** 182 archivos, 182 PNG válidos, **47 479 608 B**, mtime 02:39:55.781Z–02:47:58.746Z; por carpeta: raíz 61/18 149 349, `taller/` 17/2 334 911, `juego/` 22/6 502 357, `piezas/` 31/8 566 514, `fiel/` 12/1 743 751, `final/` 39/10 182 726; `final/` **39/39** con hash igual a su origen (fiel 12, juego 15, piezas 2, taller 10). Contra la baseline de hashes de GT-165 aún en `%TEMP%`: 86 cambiados (raíz 36, juego 10, piezas 23, fiel 3, final 14), 96 iguales, 0 nuevos, 0 retirados, misma distribución que GT-166 frente a GT-165 (compatible con 80/102 frente a GT-166).
- **Renders revisados:** `piezas/gt86-vano-motor.png`, `piezas/pieza-motor.png`, `piezas/pieza-frontal-motor.png` y `juego/juego-motor-frontal.png`: sin manchas, artefactos, textos ni marcas; el emblema del frontal pertenece al GLB fiel preexistente (ajeno a GT-167).

### 1.5 Contactos triángulo-triángulo (sonda propia SAT de 17 ejes, rejilla 0,04 m, EPS 1e-7)
- Estados inicial, `allVisible`, cargado de prueba y Motor (`{ known: true, activePart: "tapa_llenado" }`): totales de pares con contacto **73 / 82 / 84 / 73**, idénticos a la línea base de GT-166.
- Reproducidas las cifras documentadas de GT-166 (§32/§33): radiador↔mangueras **496**, ↔filtro **144** (1 116 con filtro nuevo), ↔piso **56**; motor↔escape **1 045**; escape↔batería **376**; escape↔depósito de frenos **103**; depósito (refrigerante)↔mangueras **392**; resonador↔poleas **305**; resonador↔correa **142**; cadena de accesorios (batería↔motor 200, torretas↔motor 238, caja↔admisión 213, batería↔borne 253, alternador↔poleas 3 290, caja de fusibles↔mazos 97, borne↔tapas 438, borne↔caja de fusibles 57, mangueras↔abrazaderas 540, abrazaderas↔depósito 224, torretas↔mangueras 29, mangueras↔alternador 40, depósito↔accesorios 332, resonador↔abrazaderas 46, resonador↔mangueras 224). Despejes: resonador↔radiador **0**, alternador↔radiador **0**, ventilador **0** con las 57 piezas.
- **Sin pares nuevos ni aumentados atribuibles a GT-167:** los 294 pares radiador↔abrazaderas (cifra del Diseñador: 279) no usan ningún triángulo nuevo del radiador (0 con índice ≥ 1 572); en poleas↔correa los 16 pares de más frente a 1 146 son roces x≈1,493 de gargantas antiguas; ningún par usa las marcas nuevas del cubo (x > 1,50; máximo x de polea en los pares 1,4959). Las cifras divergentes de §33 corresponden a un umbral más estricto: 1 146 y 108 aparecen con holgura ≤ 1e-9; 539, 3 266 y 404 con holgura ≤ 0; pares de geometría no tocada confirman que es semántica de sonda (mangueras↔abrazaderas 540, carter↔tapón 112).

## 2. Hallazgos (por severidad)
- **P0 / P1 / P2:** ninguno.
- **P3-01 · Cifras de ejemplo de contactos en README §33 no exactas.** Condición: §33 cita `radiador↔abrazaderas 279` (sonda: 294), `poleas↔correa 1 146` (1 162), `poleas↔accesorios 3 266` (3 290; §32 dice 3 290), `mangueras↔abrazaderas 539` (540; §32 dice 540), `varilla↔collar 404` (varilla de nivel↔collar 240; tubo↔collar 544), `carter↔tapón 108` (112) y `depósito de frenos↔mangueras 392` (0; los 392 son depósito de refrigerante↔mangueras, como decía §32), atribuyéndolas a la sonda Möller/SAT con EPS 1e-7. Impacto: solo documental; los totales 73/82/84/73 y la ausencia de pares nuevos/aumentados se sostienen con la sonda propia, y las diferencias son de umbral/etiqueta, no de geometría. Evidencia: sonda propia (§1.5), `src/bay.js:638-652` y `:1232-1236` (geometría nueva fuera de las zonas de contacto). Recomendación: corregir cifras/etiqueta de §33 al cerrar, o documentar el criterio exacto de la sonda del Diseñador.

## 3. Qué queda sin verificar
- **Diff completo par a par frente a la geometría GT-166:** sin Git ni copia del `bay.js`/manifiesto de `preview-out` de GT-166, no se pudo recalcular el mapa de 73 pares ni comparar hash a hash los 80/102 PNG; verificado por totales idénticos, cifras documentadas de GT-166, atribución geométrica y baseline GT-165 (86 cambiados/96 iguales, 0 nuevos/retirados, compatible). El reparto 80 cambiados/102 iguales frente a GT-166 no se reprodujo directamente.
- **No evaluados:** fps en GPU integrada, Firefox/WebKit/macOS, lector de pantalla real, navegador real y fidelidad subjetiva frente a fotos privadas; solo revisión de 4 PNG y pruebas en Node.
- **Temporales:** los de esta reauditoría se movieron a la papelera canónica (exit 0, directorio ausente); en `%TEMP%` quedan restos antiguos ajenos (fuera del workspace).

## 4. Veredicto
**PASS con observación** — 0 P0 · 0 P1 · 0 P2 · 1 P3 documental. Criterios de aceptación reproducidos: confinamiento, packs intactos, 57/57, suites 216/216 y 484/484, presupuesto/hashes/bundle/`preview-out`, contactos 73/82/84/73 sin pares nuevos atribuibles y README §33 salvo P3-01. **Declarado para que Mavis cierre backlog, hoja de ruta, ADR-0015, catálogo y README.**
