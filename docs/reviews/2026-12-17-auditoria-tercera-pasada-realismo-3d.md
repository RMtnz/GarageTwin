# Auditoría de la tercera pasada de realismo 3D (GT-141) — QA independiente

- **Fecha:** 2026-12-17 (hora local, tras la entrega de `workshop-ux-3d` de ~22:36 CET y la verificación de Mavis de 22:38–22:44 CET).
- **Auditor:** Verificador de Seguridad y Calidad (`qa-safety-verifier`), independiente; no edita el entregable (solo este informe).
- **Alcance auditado:** entrega de la tercera pasada de realismo limitada a `packages/viewer-3d/` (`src/light-rig.js` nuevo, `src/renderer-webgl.js`, `src/geometry.js`, `src/bay.js`, `src/bay-tools.js`, `tools/preview.ts`, `test/realism.test.ts` nuevo, `test/external-model.test.ts`, `demo/viewer-3d.bundle.js`, `README.md` §11 y §20, `preview-out/**`), más las líneas añadidas por Mavis en `docs/08-backlog-mvp.md` (GT-136/GT-138) y `docs/04-hoja-de-ruta.md` (2026-12-17, ~22:44 CET).
- **Entorno de QA:** Windows, PowerShell 7, Node 26, sin `node_modules`, sin navegador/WebGL real. Todo lo que depende de navegador real se declara **no verificado** más abajo.
- **Nota de metodología:** para comprobar la sincronía del bundle se ejecutó `node packages/viewer-3d/tools/build-bundle.ts` (el script no admite `--check`); reescribió el bundle con contenido **idéntico** (SHA-256 `149536594631391E137BBFF40EE627093B6D01B1A9182496A0CEA4FB16CD3CCF` y 458 938 bytes antes y después). No se editó ningún otro archivo del entregable.

## 1. Comprobaciones realizadas

| # | Comprobación | Comando / método | Resultado |
|---|---|---|---|
| 1 | Suite completa | `npm test` | **356/356 pass**, 0 fail, exit 0 |
| 2 | Validación de packs | `npm run validate:packs` | exit 0; BRZ `VÁLIDO` 0 errores/0 avisos `37ce3352…2190`; GT86 `VÁLIDO` 0/0 `db9c7a3a…4a28` |
| 3 | Frontera del visor | `node --test packages/viewer-3d/test/boundary.test.ts` | **7/7 pass** |
| 4 | Pureza/determinismo y bundle sincronizado | `boundary.test.ts` (7/7) e inspección de `src/` | Sin imports del núcleo/Three/red, sin vocabulario de dominio, LF y UTF-8 sin BOM, bundle idéntico byte a byte al generado |
| 5 | Pruebas del visor | `node --test --test-reporter=tap "packages/viewer-3d/test/*.test.ts"` | **130/130 pass** |
| 6 | Pruebas nuevas de realismo | `node --test --test-reporter=tap packages/viewer-3d/test/realism.test.ts` | **8/8 pass** |
| 7 | Hash y tamaño del bundle | `Get-FileHash -Algorithm SHA256`, `(Get-Item).Length` | `149536594631391E137BBFF40EE627093B6D01B1A9182496A0CEA4FB16CD3CCF`, 458 938 bytes, LF=9682 CR=0 |
| 8 | LF/CRLF de fuentes y pruebas | recuento de bytes de `src/`, `test/`, `tools/` | Todos LF (CRLF=0) |
| 9 | Presupuesto de triángulos | script Node con `buildBay` | 30 piezas; base **75 512**, estado cargado **82 344**, `BAY_TRIANGLE_BUDGET` **180 000** (margen 97 656 = 54,25 %) |
| 10 | Tiempo de construcción (caché fría) | `buildBay({known:true})` en proceso nuevo | 176,3 ms (coherente con «≈172 ms», objetivo <200 ms) |
| 11 | Aleatoriedad / reloj | `grep` de `Math.random`, `Date.now`, `performance.now`, `new Date` en `src/` | Sin `Math.random` ni `Date`; `performance.now` solo en `viewer.js:708-709,854,1412` (preexistente, animación/espera de prueba de fallback) |
| 12 | Dependencias e imágenes | `package.json` raíz, `grep` de `Image`/`createImageBitmap`/`texImage2D`/`.png` en `src/` | Sin dependencias externas; `texImage2D` solo con `null` para el mapa de sombras interno RGBA8 (`renderer-webgl.js:654`); sin carga de imágenes |
| 13 | Datos personales en el visor | `grep` de `usuario`, `C:\Users`, `AppData`, `VIN`, `matrícula` en `src/` y bundle demo | Sin coincidencias |
| 14 | Capturas de la verificación de Mavis | listado de `visual/capturas-modo-juego-2026-12-17/realismo3-*.png` + lectura de 2 | 13 PNG de 1600×900, 22:38:17–22:43:26; vistas `realismo3-04` («Trabajo completado», cinturón) y `realismo3-05` (Paso 9/23, «Llave de mano» seleccionada, vano abierto) coherentes |
| 15 | Previews regeneradas | fechas de modificación de `packages/viewer-3d/preview-out/**` | `piezas/` 22 `pieza-*` (22:26–22:30; incluye los 6 nuevos) + 7 base; `taller/` 11 (22:30–22:31); `juego/` 13 (22:31/22:36); base y `final/` casi todas 22:31–22:36; **9 archivos obsoletos** (ver P2-01) |

## 2. Evidencia y resultados observados

### 2.1 Pureza, determinismo, neutralidad y bundle

- **Hecho verificado:** `boundary.test.ts` pasa 7/7: los módulos de `src/` no importan `sim-core`, `pack-compiler`, `diag-engine`, Three.js, React ni red; no hay vocabulario de dominio (`applyAction`, `safety_gate`, `preconditions`, `effects`, `torque`, `spec_ref`, etc.); todos los archivos del visor son LF/UTF-8 sin BOM; el bundle coincide con `buildBundleSource()`; el bundle se evalúa sin DOM/WebGL; la escena procedural es determinista; el servidor de demo restringe rutas y `Host`.
- **Hecho verificado:** en `src/` no existe `Math.random` ni `Date`/`new Date`. `performance.now()` aparece únicamente en `viewer.js:708-709` (espera activa de la opción de prueba «simular rendimiento bajo»), `viewer.js:854` (inicio de transición de cámara) y `viewer.js:1412` (inicio de animación del capó). El código nuevo de esta pasada (`light-rig.js`, `renderer-webgl.js`, `geometry.js`, `bay.js`, `bay-tools.js`, `preview.ts`) no usa reloj ni aleatoriedad. Es decir: «sin `Math.random`» es exacto; «sin reloj en `src/`» es exacto para el código nuevo, pero `viewer.js` conserva `performance.now()` preexistente solo para temporización de animación/espera de prueba, no para geometría ni estado de sesión.
- **Hecho verificado:** `src/light-rig.js` es un módulo puro (solo importa `math3d.js`), con constantes `KEY_DIR`, `FILL_DIR`, `RIM_DIR`, `SOFTBOXES` (3 softboxes, direcciones unitarias comprobadas por prueba), `LIGHT_TECHNICAL/EXTERNAL/WORKSHOP/BAY`, `SURFACES`, `SURFACE_DETAIL`, `acesTone`, `gammaEncode`, `envReflection`, `hash31`, `valueNoise3`, `shadePbr` y `pbrGlsl`.
- **Hecho verificado:** el bundle tiene SHA-256 `149536594631391E137BBFF40EE627093B6D01B1A9182496A0CEA4FB16CD3CCF` y 458 938 bytes (coincide con lo declarado por la entrega); la cadena de 458 938 bytes frente a los 457 786 caracteres que imprime `build-bundle.ts` se explica por la longitud UTF-16 (`String.length`) frente a los bytes UTF-8 con acentos; el contenido en disco es byte a byte el generado.

### 2.2 Renderer: PBR, modelo técnico, GLB fiel, sombras y degradación segura

- **PBR (`renderer-webgl.js:122-290`):** Cook-Torrance GGX (`D = a2/(π·den²)`), Fresnel de Schlick (`F0 = mix(0.04, albedo, metallic)`), Smith-Schlick (`k = (r+1)²/8`), conservación de energía (`diff = diffColor·(1−F)/π`), 4 luces direccionales (clave/relleno/contraluz/cámara) con especular, ambiente hemisférico y reflejo de entorno analítico con los 3 softboxes generados desde `light-rig.js`. Tone mapping ACES (Narkowicz) + gamma 2.2 + dithering determinista `hash21(gl_FragCoord)/255`. Cumple lo descrito en README §20.1.
- **Modelo técnico intacto:** el shader entra por `if (uPbr < 0.5)` (`renderer-webgl.js:219`) y aplica exactamente `uAmbient + uSky·hemi + uKey·key + uFill·fill + uHead·head` sin tone mapping ni gamma; `LIGHT_TECHNICAL` tiene `pbr: 0`, `ambient: 0.32`, `key: 0.42`, `head: 0.30`, `sky/fill/rim/spec = 0`, y `drawItem` fija `uPbr=0` (vía preset), `uVertexMat=1` con `mats` neutros, `uShadowEnabled=0` y no usa `uShadowMatrix` con sombras. La fórmula original `0.32 + 0.42·key + 0.30·head` se conserva.
- **GLB fiel:** `drawExternalMesh` (`renderer-webgl.js:951-984`) usa el mismo programa con `uVertexMat=0`, `uMetallic/uRoughness` del aspecto por material (`materials.js`), `uSurface = look.surface ?? 0` (los materiales del GLB no definen `surface`, luego 0: sin pago de ruido), `uShadowEnabled=0`, colores `STUDIO_SKY/GROUND`, `LIGHT_EXTERNAL` (PBR + ACES), `uHoodAngle` con la bisagra y presets de cámara/hotspots sin cambios (pruebas `faithful.test.ts` y `external-model.test.ts` en verde).
- **Materiales por vértice:** `STRIDE = 13` (`renderer-webgl.js:683`) = posición(3) + normal(3) + color(3) + material(4: metallic, roughness, surface, AO); `fillVertexData` toma color/material/AO del vértice si existen y si no el aspecto de la pieza. No añade draw calls (1 por pieza).
- **AO de cavidad:** `geometry.js:177-328` hornea AO por vértice con soldadura por posición cuantizada (hash, sin claves de texto), clamp `[0.32, 1]`, y `finishGeometry` copia `mats[c*4+3] = ao[c]` (`geometry.js:353`); `realism.test.ts` comprueba `mats.w == ao` y plano = 1 / arista cóncava < 0,75.
- **Mapa de sombras y degradación segura:**
  - Inicialización en `try/catch` (`renderer-webgl.js:646-679`): textura RGBA8 1024², renderbuffer de profundidad `DEPTH_COMPONENT16`, FBO; si `checkFramebufferStatus(FRAMEBUFFER) !== FRAMEBUFFER_COMPLETE` borra FBO/textura/renderbuffer y deja `shadow.supported = false`; si el bloque lanza, `shadow.supported = false` sin propagar la excepción. No usa `WEBGL_depth_texture` ni extensiones para el mapa (la única extensión consultada en todo el renderer es `OES_element_index_uint` para el GLB, `renderer-webgl.js:900`).
  - `updateShadowMap` (`renderer-webgl.js:823-874`) devuelve `false` si no está soportado, no hay cedentes o la caja es inválida; `draw()` solo activa `receiveShadows` si `shadowReady`; sin mapa se enlaza textura `null` y `uShadowEnabled=0` en piezas de entorno, técnicas y externas. `gl.isContextLost()` devuelve `false` al principio de `draw()`. No se observa ninguna ruta que lance en operación normal ni deje estado GL inconsistente entre fotogramas: `draw()` reafirma `viewport`, `clearColor`, `depthFunc(LEQUAL)`, `disable(CULL_FACE/BLEND)`, `depthMask(true)` y `bindMeshAttribs`/atributos externos en cada pasada; `dispose()` borra FBO, textura, renderbuffer, buffers y programas (`renderer-webgl.js:1177-1190`).
  - **Observación (no defecto observado):** durante el pase de sombras la textura `shadow.tex` permanece enlazada en la unidad 0 mientras se dibuja al FBO (`renderer-webgl.js:845-870`); como el programa de sombras no declara samplers, no hay bucle de retroalimentación según la especificación WebGL y la verificación de Mavis en navegador real reportó 0 errores, pero sería más defensivo desenlazarla antes del pase (P3-05). En la rama `catch` de la inicialización no se borran los recursos ya creados si la excepción ocurre a mitad (fuga mínima hasta `dispose`, P3-05).

### 2.3 Pruebas

- **`test/realism.test.ts` (8 pruebas, 8/8 en verde):** corresponden a lo afirmado en README §20.3: (1) `acesTone`/`gammaEncode` monótonos y acotados; (2) ruido/entorno deterministas, 3 softboxes unitarios, `LIGHT_TECHNICAL.pbr=0`, `LIGHT_BAY.pbr=1`; (3) cromo brillante frente a suelo, plástico negro oscuro, amarillo apagado, efecto de rugosidad, sombra y AO en `shadePbr`; (4) AO de cavidad (plano = 1, canal en L < 0,75, rango `[0.3,1]`); (5) materiales por vértice por sub-zonas (rangos, `mats.w == ao`, tapa con acero+plástico negro+goma, ≥4 combinaciones, filtro azul dominante, ≥8 piezas con recovecos ocluidos); (6) umbrales de detalle por pieza (tapas ≥9000, admisión ≥6500, etc.), herramienta cromo >1000 vértices + goma >300, presupuesto base ≥65 000, cargado < 180 000, margen ≥50 000, presupuesto ≤200 000; (7) `shadowMatrixForBox` determinista y 8 esquinas dentro del mapa; (8) ausencia de `Math.random` en `src/*.js` y presencia de `uShadowMap`, `shadowFactor`, `acesTone`, `envReflection`, `pbrDirect`, `vnoise`, `uRim`, `uPbr`, `uVertexMat`, `uSurface` en el renderer y de `SOFTBOXES`, `SURFACE_DETAIL`, `acesTone`, `envReflection`, `shadePbr` en `light-rig.js`.
- **Límite de la prueba 8:** no verifica el uso de reloj ni la ausencia de samplers externos (eso queda en `external-model.test.ts`). Es coherente con lo que declara.
- **`test/external-model.test.ts` actualizado (no debilitado):** la prueba del shader del modelo fiel (`external-model.test.ts:410-430`) sigue exigiendo `uAmbient`, `uSky`, `uFill`, `uSpec`, `uExposure`, `uRim`, `uPbr`, y añade `assert.deepEqual(samplers, ["uShadowMap"])` sobre todos los fuentes de shader compilados, más `assert.equal(/uAlbedo|uNormalMap|uRoughnessMap|uMetalMap|uEmissiveMap/.test(shaders), false)`. Es una garantía equivalente o más estricta que antes. Matiz de endurecimiento (P3-04): la expresión regular `/uniform\s+sampler2D\s+/` no capturaría una declaración con calificador de precisión (`uniform highp sampler2D`); hoy no existe ninguna y el renderer declara `uniform sampler2D uShadowMap;` (`renderer-webgl.js:116`).
- **`test/bay.test.ts`:** mantiene el presupuesto acotado y coherente con `180 000`: `tris < BAY_TRIANGLE_BUDGET` (línea 102), estado cargado `< BAY_TRIANGLE_BUDGET` y `BAY_TRIANGLE_BUDGET <= 200000` (líneas 316-320), y `>= 120000 && <= 200000` (línea 481). `bay.js:73` declara `BAY_TRIANGLE_BUDGET = 180000`.
- **Pruebas del visor:** 130/130 (coincide con README §11 `# 130 pruebas`); `npm test` 356/356.

### 2.4 Documentación y evidencia visual

- **README §20.1–20.3:** contrastado con el código; descripciones de PBR, softboxes, ACES/gamma/dithering, AO, mapa de sombras, materiales por vértice, detalle geométrico, vista previa PBR, nuevas pruebas y cifras (1,53× base, margen 54 %, ≈172 ms, 30 piezas + herramienta) coinciden con el código y con las mediciones propias (75 512 / 82 344 / 180 000; 176,3 ms en frío).
- **README §11:** el número de pruebas del visor (130) es exacto y el comando ejecuta todos los archivos. La tabla de la sección describe 10 de los 14 archivos de prueba del visor; omite `test/bay.test.ts`, `test/bay-viewer.test.ts`, `test/game-camera.test.ts` y `test/workshop.test.ts` (los cuatro están documentados en otras secciones del propio README, §16/§18/§19, y sí se ejecutan en los 130). Es una omisión documental preexistente o no corregida en esta pasada (P3-03).
- **README §20.4 y previews:** `piezas/` tiene 22 archivos `pieza-*` (16 anteriores + 6 nuevos: `pieza-bobinas`, `pieza-admision-mariposa`, `pieza-caja-aire`, `pieza-frontal-motor`, `pieza-torretas`, `pieza-llave-cromo`), todos regenerados entre 22:26 y 22:30, más 7 vistas base regeneradas a las 22:36. `taller/` (11), `juego/` (13), la raíz (7) y `final/` (21 de 23) están regenerados entre 22:31 y 22:36. **Pero quedan 9 archivos con fecha anterior a la pasada:** `preview-out/fiel/gt86-*.png` (7 archivos, 20:34:51–52), `preview-out/fiel/fiel-motor-zoom.png` (16:01:35) y `preview-out/final/fiel-motor-zoom.png` (16:01:35). `writeFaithfulPreviews` (`tools/preview.ts:713-784`) solo escribe 5 vistas (`fiel-motor`, `fiel-bajos`, `fiel-inspeccion`, `fiel-marcha`, `fiel-perfil`) y ya no genera `fiel-motor-zoom` ni las `gt86-*` dentro de `fiel/`; esos 9 archivos son restos de ejecuciones anteriores del rasterizador y no se regeneraron ni retiraron, mientras README §20.4 afirma que `fiel/` y las vistas base se regeneraron con el rasterizador PBR/sombras. Ver P2-01.
- **README §20.5:** afirma «Verificación en navegador real pendiente (Mavis/QA)» y «no se han medido fps…». Es cierto que lo escribió el autor antes de la verificación de Mavis, pero ha quedado desactualizado: `docs/04-hoja-de-ruta.md:219` y `docs/08-backlog-mvp.md:133` registran la verificación en navegador real de Mavis (22:38–22:44 CET) con límites declarados. Ver P3-02.
- **`docs/08-backlog-mvp.md:133` (GT-136/GT-138) y `docs/04-hoja-de-ruta.md:219`:** lo contrastable por mí es exacto: `npm test` 356/356, `validate:packs` 0/0 con BRZ `37ce3352…` y GT86 `db9c7a3a…` intactos, bundle `149536594631391E137BBFF40EE627093B6D01B1A9182496A0CEA4FB16CD3CCF` (458 938 bytes), 75 512 / 82 344 triángulos, 8 pruebas nuevas, 6 primeros planos nuevos, GT86 23/23 pasos y 144 fps atribuidos a la sesión de Mavis en navegador real con GPU discreta AMD Radeon RX 9060 XT vía ANGLE/D3D11, con los límites declarados (GPU integrada, lector de pantalla real, contraste/zoom 200 %, sesión WebGL propia de QA, sombra de la carrocería). No hay exageración sobre lo verificado por mí; las afirmaciones de navegador real/fps/consola son de Mavis y las dejo como **no verificadas por QA** (ver §5). La frase «previews regeneradas (6 primeros planos nuevos)» es cierta para los 6 primeros planos, pero arrastra la misma imprecisión de P2-01 sobre `fiel/` y `final/`.

### 2.5 Capturas y sesión de Mavis (evidencia documental, no reproducida por QA)

- Existen 13 capturas `visual/capturas-modo-juego-2026-12-17/realismo3-*.png` (1600×900 px; 22:38:17–22:43:26). Se abrieron dos: `realismo3-04-completado.png` muestra el HUD «TOYOTA GT86 · Completado · Trabajo completado», la tarjeta «TRABAJO COMPLETADO», el cinturón con herramientas y el coche en el taller; `realismo3-05-paso9-llave-mano.png` muestra «Paso 9/23 · Extrae la unión del filtro», «Elige la herramienta: Llave de mano», el botón «Llave de mano» resaltado, el capó abierto con el vano y el hotspot «Unión del filtro». Son coherentes con la sesión declarada; no acreditan por sí solas fps, consola ni la totalidad de los 23 pasos.

## 3. Hallazgos ordenados por severidad

**P0 (bloqueante): ninguno.**
**P1 (mayor): ninguno.**
No se detecta riesgo de daño, fuga de datos personales, dato inventado, regla de dominio en el visor, pérdida del modelo técnico ni del GLB fiel, ni ruta del renderer que lance o rompa el fallback en operación normal.

### P2-01 · Previews obsoletas en `preview-out/fiel/` y `preview-out/final/` y README §20.4 inexacto

- **Condición que lo dispara:** inspección de fechas de `packages/viewer-3d/preview-out/**` tras la entrega.
- **Evidencia:** `preview-out/fiel/gt86-{bajos,cenital,frontal-34,interior,lateral,trasera-34,vano-motor}.png` tienen 20:34:51–52; `preview-out/fiel/fiel-motor-zoom.png` y `preview-out/final/fiel-motor-zoom.png` tienen 16:01:35; el resto de `fiel/` (5 archivos) es de 22:31. `tools/preview.ts:713-784` (`writeFaithfulPreviews`) solo escribe 5 vistas y no genera `fiel-motor-zoom` ni `gt86-*` en `fiel/`; `README.md:642` afirma «`juego/`, `fiel/`, `taller/`, `final/` y las 7 vistas base del modelo técnico: regeneradas con el rasterizador PBR/sombras».
- **Impacto observado:** 9 archivos de `preview-out` (8 en `fiel/`, 1 duplicado en `final/`) muestran el rasterizador anterior y no la pasada PBR/sombras; la afirmación de regeneración completa es inexacta y puede inducir a error a quien use las previews como evidencia. No afecta a la aplicación, al pack ni a seguridad.
- **Severidad:** P2 (menor, documentación/evidencia).
- **Sugerencia:** regenerar o eliminar los 9 archivos obsoletos y ajustar README §20.4 (y la mención de docs/04) a lo realmente regenerado.

### P3-01 · Divergencia latente entre `shadePbr` (vista previa) y el GLSL para `surface = 7` («brillo»)

- **Condición que lo dispara:** usar `surface = 7` en una pieza o material.
- **Evidencia:** `src/light-rig.js:91-101` define `SURFACE_DETAIL[7]` (freq 1200, bump 0.06, dust 0.16) y `shadePbr` (`light-rig.js:199-224`) lo aplica; `pbrGlsl` (`light-rig.js:346`) genera ramas solo para `castAlu, plastic, rubber, brushed, painted, polished` (ids 1–6), de modo que en el shader WebGL `surface = 7` cae sin rama (`freq = 0`, liso) mientras la vista previa JS le aplica grano. `SURFACES` (`light-rig.js:82-89`) tampoco tiene nombre exportado para 7, aunque README §20.1 enumera «7 tipos de superficie (SURFACES: … brillo)».
- **Impacto observado:** ninguno actual: `grep` en `src/` muestra que `bay.js`, `bay-tools.js` y `geometry.js` solo usan superficies 0–6 (`polished` como máximo); las previews y el shader coinciden en todo lo dibujado hoy. La afirmación de README §20.1 de que el GLSL se genera «desde las mismas constantes» y de 7 tipos es imprecisa para el índice 7.
- **Severidad:** P3 (deuda acotada / exactitud documental).
- **Sugerencia:** añadir la rama de `brillo` en `pbrGlsl` (o eliminar el índice 7) y alinear la redacción de §20.1.

### P3-02 · README §20.5 desactualizado tras la verificación de Mavis

- **Condición que lo dispara:** leer README §20.5 después de la verificación real de 2026-12-17 22:38–22:44 CET.
- **Evidencia:** `README.md:646` dice «Verificación en navegador real pendiente (Mavis/QA): aquí sólo se ha ejecutado Node…»; `docs/04-hoja-de-ruta.md:219` y `docs/08-backlog-mvp.md:133` registran la verificación en navegador real de Mavis y sus límites.
- **Impacto observado:** documentación del visor contradictoria con la de proyecto; el lector del README no ve la evidencia real ni los límites actuales.
- **Severidad:** P3 (documentación).
- **Sugerencia:** actualizar §20.5 con la verificación de Mavis (22:38–22:44 CET, GPU discreta) y los límites todavía abiertos (GPU integrada, lector de pantalla, contraste/zoom 200 %, sesión WebGL propia de QA).

### P3-03 · README §11 no enumera 4 de los 14 archivos de prueba del visor

- **Condición que lo dispara:** contar filas de la tabla de README §11 (`README.md:239-250`) frente a `packages/viewer-3d/test/*.test.ts`.
- **Evidencia:** la tabla lista 10 archivos (scene, proportions, math-picking, boundary, demo, faithful, viewer-dom, glb, external-model, realism) y omite `test/bay.test.ts`, `test/bay-viewer.test.ts`, `test/game-camera.test.ts` y `test/workshop.test.ts`. El total declarado, 130 pruebas (`README.md:236`), sí es correcto (verificado 130/130) y los cuatro archivos están descritos en §16, §18 y §19.
- **Impacto observado:** la sección «Pruebas» no es un índice completo; el recuento y el comando son correctos.
- **Severidad:** P3 (documentación).
- **Sugerencia:** añadir las cuatro filas a la tabla de §11.

### P3-04 · Endurecimiento de la garantía «sin texturas»: la expresión regular no admite calificadores de precisión

- **Condición que lo dispara:** un futuro sampler declarado como `uniform highp sampler2D uFoo;`.
- **Evidencia:** `test/external-model.test.ts:422` usa `/uniform\s+sampler2D\s+([A-Za-z0-9_]+)/g`; el shader actual declara `uniform sampler2D uShadowMap;` (`renderer-webgl.js:116`) y no hay otros samplers (la prueba pasa con `["uShadowMap"]`).
- **Impacto observado:** ninguno hoy; la prueba no se ha debilitado respecto a la garantía de «sin texturas ni mapas de material», pero la comprobación es sensible al formato de declaración.
- **Severidad:** P3 (endurecimiento de prueba).
- **Sugerencia:** usar `/uniform\s+(?:(?:lowp|mediump|highp)\s+)?sampler2D\s+([A-Za-z0-9_]+)/g`.

### P3-05 · Endurecimiento del pase de sombras e inicialización (sin fallo observado)

- **Condición que lo dispara:** revisión estática de `renderer-webgl.js:646-679` y `823-874`; o una excepción a mitad de inicialización del FBO.
- **Evidencia:** en `updateShadowMap` se dibuja al FBO mientras `shadow.tex` sigue enlazada en `TEXTURE_0` desde el fotograma anterior (`renderer-webgl.js:845-870`, `1078-1080`); el programa de sombras (`SHADOW_FRAG`) no declara samplers, por lo que según la especificación WebGL no hay bucle de retroalimentación (y la sesión real de Mavis no registró errores), pero algunos drivers son más estrictos. Si el `try` de inicialización (`renderer-webgl.js:647-678`) captura una excepción después de crear `fb`/`tex`/`depth`, esos objetos no se borran (solo se borran en la rama `status !== FRAMEBUFFER_COMPLETE`); se liberarían en `dispose()` únicamente si la inicialización llegó a asignarlos a `shadow`.
- **Impacto observado:** ninguno reproducido; la ruta de framebuffer incompleto desactiva sombras de forma segura (`shadow.supported = false`, textura nula y `uShadowEnabled = 0`).
- **Severidad:** P3 (robustez).
- **Sugerencia:** desenlazar `TEXTURE_2D` antes de enlazar el FBO y borrar los recursos creados en la rama `catch`.

### Observaciones sin hallazgo

- `performance.now()` en `viewer.js:708-709,854,1412` es preexistente y solo afecta a espera de la prueba de fallback y a las animaciones de cámara/capó; no interviene en geometría, materiales ni estado de sesión. El código nuevo no usa reloj ni `Math.random`.
- Tiempo de construcción en frío medido por QA: 176,3 ms en proceso nuevo, coherente con «≈172 ms (159–172 ms)» y por debajo del objetivo de 200 ms; la diferencia entra en la variabilidad de la máquina.

## 4. Veredicto

**PARTIAL** — PASS técnico y de seguridad en lo reproducible en este entorno, sin P0 ni P1; **1 P2** (P2-01: 9 previews obsoletas y README §20.4 inexacto) y **5 P3** documentales/robustez. La entrega conserva el modelo técnico (`uPbr=0`), el GLB fiel (materiales/capó/presets), el presupuesto (75 512 / 82 344 < 180 000), el determinismo, la frontera del visor (7/7), el bundle sincronizado byte a byte (SHA-256 `149536594631391E137BBFF40EE627093B6D01B1A9182496A0CEA4FB16CD3CCF`, 458 938 bytes), la suite completa (356/356) y los packs intactos (BRZ `37ce3352…`, GT86 `db9c7a3a…`, 0/0). El veredicto es PARTIAL y no PASS porque parte de la evidencia declarada (navegador real, fps, consola, sesión 23/23, accesibilidad real) no es verificable por QA en este entorno sin navegador y porque persiste el P2-01 de evidencia/documentación; ambos son acotados y no bloquean la seguridad.

## 5. Qué queda sin verificar y qué se necesita para verificarlo

- **Compilación real de shaders PBR, aspecto visual real (pintura/cristales/cromo/ACES) y 0 avisos/errores de consola:** declarado por Mavis en Chromium/ANGLE-D3D11; QA no tiene navegador ni WebGL. Se necesita repetir la carga de `demo/` o de la app con el bundle `14953659…` en un navegador real y capturar consola/WebGL.
- **144 fps estables (359 fotogramas, media 6,95 ms, p95 7,1 ms, máx 7,4 ms) en GPU discreta RX 9060 XT y fps en GPU integrada:** no medidos por QA. Se necesita perfilado en navegador real en ambos equipos (integrada y discreta).
- **Sesión GT86 23/23 con clic real, selección de herramienta en el cinturón y avance de pasos:** existe evidencia documental (13 capturas y registro en docs/04 y docs/08); QA solo comprobó existencia, formato y dos capturas. Se necesita ejecución propia o acta con trazas si se requiere verificación independiente.
- **Lector de pantalla real, contraste y zoom 200 %:** no verificado; requiere pasada de accesibilidad con lector real y zoom de navegador al 200 %.
- **Sesión WebGL propia de QA:** no disponible en este entorno.
- **Adecuación visual del mapa de sombras (ausencia de acné/moteado en drivers reales):** las pruebas cubren el encuadre de la matriz y la fórmula, no el resultado en GPU; se necesita revisión en navegador real. La limitación declarada (las sombras solo relacionan piezas del vano entre sí, no la carrocería GLB ni el coche sobre el suelo) es coherente con el código.
- **Previews obsoletas (P2-01) y P3 documentales:** se verifican por inspección de fechas y de README tras la corrección; no requieren navegador.
