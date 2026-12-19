# Re-auditoría de cierre · correcciones P2-01 y P3-01 (GT-140)

- **Fecha:** 2026-12-17 (~21:15 CET)
- **Auditor:** Verificador de Seguridad y Calidad (`qa-safety-verifier`), independiente; no ha editado el entregable.
- **Objeto:** correcciones de `workshop-ux-3d` entregadas el 2026-12-17 (~20:55–21:03 CET) sobre el informe `docs/reviews/2026-12-17-reauditoria-cierre-pasada-visual-realismo-3d.md` (PARTIAL; 0 P0/P1; P2-01 y P3-01).
- **Alcance:** re-auditoría acotada de P2-01, P3-01 y regresiones relacionadas; contraste de las cuatro capturas nuevas `despues-14`…`despues-17`. Sin cambios en el entregable.

## 1. Comprobaciones realizadas

1. Lectura de `AGENTS.md`, `docs/00-resumen-ejecutivo.md`, `docs/03-arquitectura.md`, `docs/07-calidad-seguridad-legal.md`, del informe previo, de `packages/viewer-3d/src/{hotspots.js,bay.js (secciones),bay-tools.js,workshop.js (sección)}`, `packages/viewer-3d/test/{bay.test.ts,faithful.test.ts}`, `packages/viewer-3d/README.md` §19, `apps/desktop/README.md` (cierre de GT-140) y `tools/preview.ts` (referencia).
2. `npm test` completo, `npm run validate:packs` y `packages/viewer-3d/test/boundary.test.ts`, ejecutados por el auditor; comparación byte a byte de `demo/viewer-3d.bundle.js` con `buildBundleSource()`.
3. Medición independiente con Node (script propio por `stdin`): coordenadas de los 11 hotspots frente a `BAY_PART_POSITIONS` y `SUPPORT_POINTS`; exportación real de `ANCHOR_Y`; triángulos de los estados base, paso 7, paso 9 y estado cargado, y de cada herramienta; encuadre de la llave de mano en la cámara «Motor» (1280×720, coche elevado 0,45 m): caja en pantalla, ancla del hotspot, oclusión por rayos contra el vano y AABB sin elevar.
4. Fechas de modificación (`LastWriteTime`) de todo el workspace (excluida `biblioteca-privada/`) posteriores a 20:50; búsqueda de vocabulario de dominio y de par en `packages/viewer-3d/src`.
5. Lectura como imagen de las cuatro capturas `visual/capturas-modo-juego-2026-12-17/despues-14…17*.png` y de los previews regenerados `preview-out/juego/juego-motor-paso9.png` y `preview-out/piezas/pieza-union-llave.png`.
6. SHA-256 abreviados de los archivos clave (tabla en §2.5).

## 2. Evidencia y resultados observados

### 2.1 Ejecución propia

- `npm test`: **346 pruebas, 346 pass, 0 fail** (~17,4 s; exit 0). Incluye `bay.test.ts` (12 pruebas), `faithful.test.ts`, `bay-viewer.test.ts`, `game-camera.test.ts` y `juego.test.ts`.
- `npm run validate:packs`: exit 0, **0 errores / 0 avisos**. BRZ `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`; GT86 `db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28`. Idénticos a los declarados.
- `node --test packages/viewer-3d/test/boundary.test.ts`: **7/7 pass** (neutralidad de imports, vocabulario de dominio, LF/UTF-8, sincronía del bundle, evaluación sin DOM/WebGL, determinismo de la escena procedural, servidor).
- **Bundle sincronizado:** `demo/viewer-3d.bundle.js` = 390 830 bytes; `buildBundleSource()` = 390 830 bytes; `iguales: true`. Contiene `buildHandWrench`, `gripS`, `SUPPORT_POINTS`, `BAY_PART_POSITIONS`, `BAY_UNION`, `0.94`, `C.chrome` y `BAY_TRIANGLE_BUDGET`. Fecha del bundle 21:02:46, posterior a las fuentes (20:55–20:56).
- **Vocabulario de dominio/par en `packages/viewer-3d/src`:** 0 coincidencias de `N·m|Nm|newton|torque|par de apriete|@spec|tolerance`.

### 2.2 P2-01 · Fuente única de las anclas — **cerrado**

- `packages/viewer-3d/src/hotspots.js:15-16` importa `BAY_PART_POSITIONS` de `./bay.js` y `SUPPORT_POINTS` de `./workshop.js`. `SUPPORT_ANCHORS` se deriva en `:39-41` (`Object.fromEntries(SUPPORT_POINTS.map(p => [p.anchor, [p.x, p.y, p.z]]))`). `presentationBase` (`:46-50`) resuelve primero `BAY_PART_POSITIONS`, luego `SUPPORT_ANCHORS`; `EXTRA` (varilla) ya no tiene posición (`:54-63`) y toma `BAY_PART_POSITIONS.varilla_nivel` (`:89`). La tabla duplicada `BAY_PRESENTATION_POSITION` ya no existe. Búsqueda de literales numéricos en `hotspots.js`: solo `focusDistance` 1.5/2.0 y el umbral `0.9` de `supportHiddenByBody` (`:124`, umbral de dirección de cámara, no coordenada).
- `packages/viewer-3d/src/bay.js:142-154`: exporta `BAY_FILLER` (`x 1.27, z 0.335`), `BAY_DIPSTICK` (`x 0.875, z 0.35`), `BAY_FILTER_AXIS` (`y 0.46, z 0.18`), `BAY_UNION` (`x 1.47, y 0.46, z 0.18`) y `BAY_DRAIN` (`x 1.09, z 0`); los alias internos `FILLER`/… los usan la geometría (p. ej. `:986-987`, `:1036`, `:1131`, `:1334`, `:1451-1452`). `BAY_PART_POSITIONS` (`:1710-1718`) se deriva de ellos y de `FILTER_CENTER_INSTALLED = 1.6` (`:1192`).
- `packages/viewer-3d/src/workshop.js:79-84`: `SUPPORT_POINTS` exportado con `key`, `anchor`, `x`, `y`, `z`; los soportes del taller lo consumen en `:437, :455, :471, :492`.
- **Medición propia de los 11 hotspots** (pose de suelo, `offset = [0,0,0]`):

| Hotspot | Valor medido | Fuente | Exacto |
|---|---|---|---|
| `tapa_llenado` | [1.27, 0.745, 0.335] | `BAY_PART_POSITIONS.tapa_llenado` = [`BAY_FILLER.x`, `ANCHOR_Y.filler`, `BAY_FILLER.z`] | sí |
| `varilla_nivel` | [0.875, 0.79, 0.35] | `BAY_PART_POSITIONS.varilla_nivel` (derivada de `BAY_DIPSTICK`) | sí |
| `filtro_aceite` | [1.6, 0.46, 0.18] | `BAY_PART_POSITIONS.filtro_aceite` (`FILTER_CENTER_INSTALLED`, `BAY_FILTER_AXIS`) | sí (antes [1.6, 0.5, 0.18]) |
| `union_filtro` | [1.49, 0.46, 0.18] | `BAY_PART_POSITIONS.union_filtro` (`BAY_UNION.x + 0.02`, y, z) | sí (antes [1.51, 0.5, 0.18]) |
| `tapon_vaciado` | [1.09, 0.085, 0] | `BAY_PART_POSITIONS.tapon_vaciado` (`BAY_DRAIN`, `ANCHOR_Y.drain`) | sí |
| `carter` | [1.16, 0.17, 0] | `BAY_PART_POSITIONS.carter` | sí |
| `apoyo_del_der` / `apoyo_del_izq` | [0.79, 0.18, ±0.845] | `SUPPORT_POINTS` | sí |
| `apoyo_tras_der` / `apoyo_tras_izq` | [−0.79, 0.2, ±0.845] | `SUPPORT_POINTS` | sí |

- **Pruebas endurecidas:** `packages/viewer-3d/test/bay.test.ts:492-562` (`assert.deepEqual(spot(id).position, BAY_PART_POSITIONS[id])` para los seis ids, `deepEqual` de `BAY_PART_POSITIONS` con las constantes exportadas `:503-507`, pertenencia al AABB de la pieza sin margen `:520-528`, `deepEqual` de cada apoyo con `[sp.x, sp.y, sp.z]` `:545-546` y alineación de las gomas del taller ±65 mm en x / ±45 mm en z `:552-556`). `test/faithful.test.ts:79-80` comprueba el tapón frente a `BAY_PART_POSITIONS.tapon_vaciado` y `BAY_DRAIN`. Pasan.
- **README §19.1–19.3:** la descripción de fuente única ahora se corresponde con el código; §19.4 describe el cambio. Dos imprecisiones documentales menores → P3-N1 y P3-N2 (§3).

### 2.3 P3-01 · Llave de mano del paso 9 — **cerrado**

- `packages/viewer-3d/src/bay-tools.js` `buildHandWrench`: anillo con `socketRing(…, "x", 0.052, 0.076, 0.012, 32)`; dirección del mango `d = [0, 0.94, −0.34]` (inclinación ≈ 19,9° hacia −z, coherente con «~20°»); espiga ancha 42 mm con nervio en relieve; collarín `addTube`; empuñadura estriada de 9 anillos (r 0,017–0,024) y remate. En `buildHandTool`: cromo `[0.9, 0.92, 0.96]`, `metallic 0.72`, `roughness 0.22`; pivote de la unión `[1.534, 0.46, 0.18]`. Sin cifras de par ni vocabulario de dominio.
- **Medición propia (cámara «Motor», 1280×720, elevador 0,45 m, estado del paso 9):**
  - Llave de mano: **1 308 triángulos** (README ‹~1 300›; antes ~640).
  - Caja en pantalla **57 × 154 px**, de (955, 261) a (1012, 415); ancla de la unión proyectada en (952, 386); el mango sube **125 px** por encima del ancla. Coincide exactamente con README §19.4.
  - Oclusión contra el resto del vano (rayos desde el ojo de la cámara Motor): **82/82** vértices muestreados visibles con el muestreo de la prueba (la prueba exige ≥ 60 muestras y ≥ 98 %).
  - AABB sin elevar: min **[1.507, 0.384, 0.025]**, max **[1.561, 0.862, 0.256]**; idéntico al declarado en README §19.4 (bajo la piel del capó, dentro del vano).
- **Prueba** `packages/viewer-3d/test/bay.test.ts:565-616` («bay (GT-140/P3-01): la llave de mano del paso 9 se lee en el encuadre Motor (tamaño, contraste y sin oclusión)»): cromo (`lum > 0.85`, `metallic ≥ 0.65`, `roughness ≤ 0.28`), silueta ≥ 45 × 110 px, mango ≥ 110 px sobre el ancla, ≥ 98 % visible, dentro del vano y bajo el capó. Pasa.
- **Previews regenerados** (20:56:49 y 20:56:40): `preview-out/juego/juego-motor-paso9.png` (1280×720) y `preview-out/piezas/pieza-union-llave.png` (900×640). Revisados como imagen: el de pieza muestra la llave con anillo, espiga con nervio, collarín y empuñadura estriada; el de juego muestra el cromo sobre el piso oscuro, con algo menos de contraste que la captura WebGL (el rasterizador propio no compila shaders).
- **Capturas de Mavis (leídas como imagen):**
  - `despues-14-paso9-llave-mano-motor.png` (1600×900): encuadre «Motor», paso 9/23 «Extrae la unión del filtro»; la llave de cromo se ve ascendiendo desde la unión junto al hotspot «Unión del filtro» y se separa del fondo oscuro del vano.
  - `despues-15-paso9-llave-mano-zoom.png` (1600×900): zoom; anillo abrazando el hexágono dorado, espiga ancha con nervio, collarín y empuñadura estriada; claramente legible.
  - `despues-16-paso9-union-detalle-motor.png` (375×350): recorte del detalle con la etiqueta «Unión del filtro»; la etiqueta solapa la zona del anillo/collarín, pero el mango cromado sigue distinguiéndose por encima (ver O-04).
  - `despues-17-sesion-completa-23.png` (1600×900): cabecera «Completado / Trabajo completado», barra de progreso llena, coche en el suelo, botón «Abrir sesión nueva». Coherente con la sesión terminada; la captura no muestra un contador literal «23/23» (ver §5).
- **Dictamen:** la llave del paso 9 pasa de apenas distinguible (`despues-13`) a herramienta de cromo reconocible en el encuadre real «Motor» y en detalle. **P3-01 cerrado.**

### 2.4 Regresiones y alcance de los cambios

- **Fechas posteriores a 20:50 (todo el workspace, sin `biblioteca-privada/`):** `viewer-3d/src` 20:55:29–20:56:25 (`workshop.js`, `hotspots.js`, `bay-tools.js`, `bay.js`); `tools/preview.ts` 20:56:34; `preview-out/**` 20:56:35–20:56:52; `test/bay.test.ts` 20:59:27 y `test/faithful.test.ts` 20:58:59; `packages/viewer-3d/README.md` 21:02:26; `apps/desktop/README.md` 21:02:37; `demo/viewer-3d.bundle.js` 21:02:46; capturas `despues-14…17` 21:06:49–21:09:38; `docs/04-hoja-de-ruta.md` y `docs/08-backlog-mvp.md` 21:10:23 (fuera del alcance, no auditados).
- **`apps/desktop`:** solo cambió `README.md` (documentación del cierre, sin código). `public/app.js` 20:08:55, `public/juego.css` 20:08:46, `public/index.html` 20:08:46 y `test/juego.test.ts` 20:30:02 son anteriores a la pasada. Sin cambios de código en la app; coherente con el contrato `setBayState`/`setHotspotStates` sin cambios.
- **Packs, núcleo y compilador intactos:** `vehicle-packs/` último cambio 13:20 (`toyota-gt86-zn6/README.md`); `packages/sim-core` y `packages/pack-compiler` 08:00; `tests/` 12:49. Hashes de pack idénticos (§2.1).
- **Presupuesto de triángulos:** `BAY_TRIANGLE_BUDGET = 180 000` (`bay.js:69`). Medido: base **49 462** / 30 piezas; paso 9 **48 514** (llave 1 308); paso 7 **52 810** (dinamométrica 1 780); estado cargado (tapa, tapón con junta nueva, filtro nuevo, llenado, varilla, bandeja, llave dinamométrica) **53 686**. Coherente con README §19.1 (≈ 50 mil base, ≈ 56 mil cargado) y muy por debajo del presupuesto.
- **Licencias/assets:** solo hay binarios regenerados propios (`preview-out/**`, rasterizaciones de `tools/preview.ts`) y capturas de navegador; no aparecen ilustraciones ni texto de Toyota fuera de `biblioteca-privada/`.

### 2.5 Huellas SHA-256 (16 hex iniciales)

| Archivo | SHA-256 (16) |
|---|---|
| `packages/viewer-3d/src/bay.js` | `cffc95156d964c14` |
| `packages/viewer-3d/src/bay-tools.js` | `b1834deeda5b58ae` |
| `packages/viewer-3d/src/hotspots.js` | `27340dd6e0a382da` |
| `packages/viewer-3d/src/workshop.js` | `dc204941202ea5d1` |
| `packages/viewer-3d/demo/viewer-3d.bundle.js` | `df49600afe119712` |
| `packages/viewer-3d/test/bay.test.ts` | `f1bac089cf68bc3b` |
| `packages/viewer-3d/test/faithful.test.ts` | `8cd55ec606f8c156` |
| `packages/viewer-3d/preview-out/juego/juego-motor-paso9.png` | `3d81a8b2b53e63be` |
| `packages/viewer-3d/preview-out/piezas/pieza-union-llave.png` | `eecf9877482be712` |
| `visual/…/despues-14-paso9-llave-mano-motor.png` | `614ec064565b9fa9` |
| `visual/…/despues-15-paso9-llave-mano-zoom.png` | `b2aa3eecf217295d` |
| `visual/…/despues-16-paso9-union-detalle-motor.png` | `0678cab13914dd4a` |
| `visual/…/despues-17-sesion-completa-23.png` | `ceda3b6e9bcd976e` |

## 3. Hallazgos por severidad

### P0 · Bloqueante
Ninguno.

### P1 · Mayor
Ninguno.

### P2 · Menor
Ninguno. **P2-01 queda cerrado.**

### P3 · Mejora / documentación

**P3-N1 · El README §19.4 afirma que `bay.js` exporta `ANCHOR_Y`; no lo exporta**
- **Condición que lo dispara:** leer `packages/viewer-3d/README.md` §19.4 («`src/bay.js` exporta las constantes de geometría … (más `ANCHOR_Y` para las alturas de presentación…)») y `packages/viewer-3d/src/bay.js:154`, donde `ANCHOR_Y` es `const` local sin `export`.
- **Impacto observado:** solo documental. `ANCHOR_Y` no es necesario fuera de `bay.js`; las pruebas usan `0.745`, `0.79` y `0.085` literales en sus aserciones (`test/bay.test.ts:503-507`), lo que es aceptable porque comprueban la derivación interna de `BAY_PART_POSITIONS`.
- **Evidencia:** `node --input-type=module` con `import * as bayMod from "./packages/viewer-3d/src/bay.js"` → `ANCHOR_Y exportado: false`; `grep "^export "` en `bay.js` no lista `ANCHOR_Y`.
- **Corrección sugerida (no aplicada):** exportar `ANCHOR_Y` o retirar la palabra «exporta» para esa constante en §19.4 (y en `apps/desktop/README.md` si se replica).

**P3-N2 · El README §19.4 cita la prueba endurecida como «GT-140/P2-01», pero ese título no existe**
- **Condición que lo dispara:** `packages/viewer-3d/README.md` §19.4 («Prueba endurecida (`test/bay.test.ts`, «GT-140/P2-01»)») frente a `packages/viewer-3d/test/bay.test.ts:492`, cuyo título es «bay (GT-140): las anclas de los hotspots caen sobre la geometría que se pinta y los apoyos en el faldón». «P2-01» solo aparece en un comentario (`bay.test.ts:497`).
- **Impacto observado:** trazabilidad/localización de la prueba; sin efecto funcional ni de seguridad.
- **Evidencia:** `grep "P2-01|P3-01"` en `packages/viewer-3d/test` → `bay.test.ts:497` (comentario), `bay.test.ts:565` (título real de P3-01), `faithful.test.ts:76` (comentario).
- **Corrección sugerida (no aplicada):** añadir «P2-01» al título de la prueba en `bay.test.ts:492` o corregir la cita en §19.4.

### Observaciones sin severidad

- **O-02:** README §19.3 dice que `test/faithful.test.ts` comprueba que «tapa, filtro, unión y varilla usan la misma tabla»; en `faithful.test.ts` solo se comprueba el tapón (`:79-80`); las otras cuatro están en `bay.test.ts:500-501`. La cobertura real existe.
- **O-03:** el comentario de `workshop.js:77-79` y README §19.1 dicen «borde inferior y ≈ 0,17 m delante» frente a `SUPPORT_POINTS` con `y = 0.18` delante (0,20 detrás). Diferencia de 1 cm solo en el texto; el valor usado y probado es 0.18 (el comentario de `hotspots.js:43-44` ya dice 0,18/0,20).
- **O-04:** en `despues-16` la etiqueta del hotspot solapa parcialmente el anillo/collarín de la llave en el detalle; el mango cromado sigue legible por encima. Cosmético, sin acción necesaria.
- **O-05:** `docs/04-hoja-de-ruta.md` y `docs/08-backlog-mvp.md` se modificaron a las 21:10:23, después de la entrega; fuera del alcance de esta revisión.

## 4. Veredicto

**PARTIAL** — **PASS técnico y de seguridad para el alcance de esta re-auditoría.** P2-01 **cerrado**; P3-01 **cerrado**; 0 P0/P1/P2 abiertos; solo 2 P3 documentales (P3-N1, P3-N2) y observaciones cosméticas. Suite 346/346, packs 0/0 con hashes intactos, bundle sincronizado byte a byte, sin literales de par ni vocabulario de dominio en el visor, presupuesto coherente, packs/núcleo/compilador sin tocar y código de `apps/desktop` sin cambios.

Se mantiene **PARTIAL** (no PASS) exclusivamente porque siguen sin poder verificarse en este entorno los extremos ya declarados en el informe previo (§5), no por defecto abierto del entregable.

## 5. Qué queda sin verificar y qué se necesita

- **FPS en GPU integrada:** no medido. Requiere ejecutar la app en navegador real con WebGL y registrar temporización de fotograma y uso de CPU/GPU durante el vano abierto, el gesto y la cámara «Bajos».
- **Lector de pantalla real (NVDA/Narrator con Chromium):** no probado; requiere sesión manual o herramienta de accesibilidad sobre el HUD y el cinturón.
- **Contraste y zoom 200 %:** no medidos en esta pasada; requiere cálculo de contraste y comprobación de reflow a 1280×720 con zoom 200 %.
- **Sesión en navegador real propia de QA:** no ejecutada (QA no dispone de navegador en este turno); la evidencia visual son las capturas de Mavis (1600×900, coherentes con 1280×720 CSS a DPR 1,25), leídas como imagen. No se adjuntó log de consola de la sesión.
- **Recuento literal 23/23 en pantalla:** `despues-17` muestra «Completado / Trabajo completado» y barra llena, sin contador de pasos; el 23/23 se apoya en la prueba automatizada «GT86 real (9)» (recorre los 23 pasos hasta `session_completed`) y en el informe de Mavis, no en una observación propia.
- **Cifra «131/131 vértices muestreados contra el vano y el GLB real»:** mi medición independiente contra el vano procedural da 82/82 con el muestreo de la prueba; los 131 con el GLB real no se reprodujeron aquí.
- **Conducta de `supportHiddenByBody` al orbitar en navegador real:** sigue cubierta solo por pruebas unitarias.
