# Re-auditoría de cierre · pasada visual y realismo 3D (GT-140, V-01…V-06)

- **Fecha:** 2026-12-17 (~20:50 CET)
- **Auditor:** Verificador de Seguridad y Calidad (`qa-safety-verifier`), independiente; no ha editado el entregable.
- **Objeto:** segunda pasada de `workshop-ux-3d` entregada el 2026-12-17 (~20:35 CET) para V-01…V-06 y subida de realismo 3D del vano.
- **Alcance:** revisión de código, pruebas, bundle, fechas de modificación, ejecución propia de `npm test` y `npm run validate:packs`, y contraste de las capturas `visual/capturas-modo-juego-2026-12-17/despues-*.png` con las anteriores `01…03*.png`. Sin cambios en packs, `sim-core` ni `pack-compiler` (comprobado por fechas).

## 1. Comprobaciones realizadas

1. Lectura de `AGENTS.md`, `docs/00-resumen-ejecutivo.md`, `docs/03-arquitectura.md`, `docs/07-calidad-seguridad-legal.md` y de la entrada E9 de `docs/08-backlog-mvp.md`.
2. `npm test` completo (suite raíz + compilador + núcleo + escritorio + visor 3D) y `npm run validate:packs`, ejecutados por el auditor.
3. Fechas de modificación (LastWriteTime) de `vehicle-packs/`, `packages/sim-core/`, `packages/pack-compiler/`, `tests/`, `packages/viewer-3d/`, `apps/desktop/`, `demo/`, `tools/`, `preview-out/` y capturas.
4. Revisión de código de V-01…V-06: `packages/viewer-3d/src/{bay.js,bay-tools.js,geometry.js,game-camera.js,hotspots.js,workshop.js,viewer.js}`, `apps/desktop/public/{index.html,juego.css,app.js}`, `packages/viewer-3d/tools/build-bundle.ts`, `tools/preview.ts`.
5. Revisión de pruebas: `packages/viewer-3d/test/{bay.test.ts,bay-viewer.test.ts,game-camera.test.ts,boundary.test.ts}`, `apps/desktop/test/juego.test.ts`.
6. Medición propia de triángulos del vano con Node (`buildBay` en estado base, estado completo y estado con herramienta y gesto).
7. Búsqueda de literales de par y vocabulario de dominio en `packages/viewer-3d/src`; comprobación de sincronía del bundle; comprobación de que no se han copiado ilustraciones de Toyota fuera de `biblioteca-privada/`.
8. Lectura visual de las capturas `despues-01` … `despues-13` y de las anteriores `01-vano-motor-paso3`, `02-carter-tapon-paso7-sin-llave`, `03-cinturon-y-aviso`.

## 2. Evidencia y resultados observados

### 2.1 Ejecución propia

- `npm test`: **345 pruebas, 345 pass, 0 fail** (duración ~16,2 s; exit 0). Incluye `juego.test.ts` (17 pruebas), `bay.test.ts` (11), `bay-viewer.test.ts` (7) y `game-camera.test.ts` (4).
- `npm run validate:packs`: exit 0; **BRZ** `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190` (7 fuentes, 24 specs, 22 estados, 24 pasos, 0/0); **GT86** `db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28` (20 fuentes, 25 specs, 27 estados, 23 pasos, 0/0). Idénticos a los declarados.
- **Fechas:** último cambio en `vehicle-packs/` = 17/12 13:20 (README GT86); `packages/sim-core/` y `packages/pack-compiler/` = 17/12 08:00 (y anteriores); `tests/` = 12:49. No tocados en la pasada (~20:00–20:37). Los archivos de la pasada son `viewer-3d/src` (20:11–20:34), tests (20:26–20:30), `apps/desktop/public` (20:08), READMEs (20:36), bundle (20:37:10, posterior a las fuentes) y `preview-out/` (20:34). `docs/04-hoja-de-ruta.md` y `docs/08-backlog-mvp.md` aparecen modificados a las 20:44:09 (fuera de esta pasada; no auditados aquí).

### 2.2 V-01 · Barra inferior (cinturón + línea de seguridad)

- Estructura: `apps/desktop/public/index.html:252-272` define `.juego-bottom` con panel → `.juego-cinturon-wrap` (etiqueta, `#juego-cinturon-prev`, `#juego-cinturon` con `role="toolbar"`, `#juego-cinturon-next`) → `p.juego-seguridad` como fila propia.
- CSS: `apps/desktop/public/juego.css:322-333` (columna), `:501-516` (`.juego-cinturon-wrap` con `min-width:0` y `overflow:hidden`), `:525-553` (carril con `overflow-x:auto`, scrollbar fina y oscura, WebKit 7 px), `:556-587` (botones, `[hidden]{display:none!important}`, foco visible), `:617-649` (línea de seguridad con fondo oscuro, `min-height:2rem`, sin `position:absolute`).
- Lógica: `apps/desktop/public/app.js:3622-3649` (medición de desbordamiento, habilitado/deshabilitado en extremos, `scrollBy` con movimiento reducido), `:3787-3821` (render del carril y llamada a `updateJuegoCinturonScroll()`), `:3985-3991` (botones y evento `scroll`).
- Pruebas: `apps/desktop/test/juego.test.ts:1368-1436` (estructura, CSS, simulación de carril 1277/900 px con extremos deshabilitados).
- Capturas: antes `03-cinturon-y-aviso.png` (scrollbar nativo blanco y aviso sobre la escena) → después `despues-12-barra-inferior.png` y `despues-01-paso1-general.png` (scrollbar fina oscura dentro del carril, botones ‹ ›, línea de seguridad en fila propia con fondo; sin desbordamiento). **Corregido.**

### 2.3 V-02 · Anclas de hotspots y puntos de apoyo

- Tapa de llenado y varilla: `packages/viewer-3d/src/hotspots.js:36-37` en `[1.27, 0.745, 0.335]` y `[0.875, 0.79, 0.35]` (tapa de balancines derecha, `z>0`); geometría en `packages/viewer-3d/src/bay.js:138-139` (`FILLER`, `DIPSTICK`). El embudo se construye con `FILLER` (`bay.js:1439, 1473`). Prueba `packages/viewer-3d/test/bay.test.ts:491-546` (ancla dentro del AABB de la pieza, tapa lejos del depósito, embudo sobre la boca y no sobre el depósito).
- Apoyos: `hotspots.js:40-43` en `[±0.79, 0.18/0.20, ±0.845]`; `packages/viewer-3d/src/workshop.js:75-83` `SUPPORT_POINTS` con `x=±0.79, z=±0.845`. Ocultación del lado opuesto: `hotspots.js:115-120` (`supportHiddenByBody`), aplicada al pintar (`viewer.js:425`) y al hacer picking (`viewer.js:929`); pruebas `bay-viewer.test.ts:485-516` (solo los dos apoyos del lado de la cámara; al girar, los otros dos). Captura `despues-02-paso2-apoyos.png`: dos marcadores sobre el faldón derecho, no cuatro flotando.
- Capturas `despues-03`, `despues-10` y `despues-11`: tapa amarilla y embudo sobre la boca de la tapa de balancines derecha; `despues-06` filtro azul y `despues-08` unión con el hotspot encima. **Posición corregida en la presentación.**
- **Salvedad (ver P2-01):** las anclas de `hotspots.js` son literales propios; no comparten constantes con `bay.js` ni con `workshop.js` pese a lo afirmado en `packages/viewer-3d/README.md:548-549`.

### 2.4 V-03 · Herramienta en mano

- `packages/viewer-3d/src/bay-tools.js`: `buildDialWrench` (vaso de 32 caras + carraca + palanca con ventana de escala sin cifras, líneas 92-135), `buildHandWrench` (138-146), `buildCupTool` (150-192), `buildRag` (195-212); pivotes de tapón `[1.09, 0.088, 0]` con palanca hacia −x por debajo del cárter (línea 116) y de unión `[1.536, 0.46, 0.18]` (244). Sin valores de par ni de dominio en el archivo.
- Mapeo desde el plan: `apps/desktop/public/app.js:2154-2156` (`torque_tool → llave_dinamometrica`, `special_service_tool → llave_especial`, `hand_tool → llave`) y `:3272-3302` (`bayInputFromSession`).
- Pruebas: `apps/desktop/test/juego.test.ts:1458-1532` (pasos 7, 8, 9 y 11: herramienta montada, llave 7 por debajo del cárter y abrazando el tapón, SST en reposo tras el gesto, llave en la unión con palanca por encima; sin `42/45/14` en el estado); `packages/viewer-3d/test/bay-viewer.test.ts:518-561` (herramienta montada en 7, 8, 9 y 11; movimiento reducido respetado en `:400-430`).
- Capturas: `despues-04/05` (paso 7: llave dinamométrica visible bajo el cárter oscuro, vaso sobre el tapón, palanca estriada hacia atrás), `despues-06/07` (paso 8: SST de copa con barra en L sobre el filtro), `despues-08/09` (paso 11: llave dinamométrica sobre la unión con ventana y marcas visibles). Antes `02-carter-tapon-paso7-sin-llave.png` (cárter blanco, tornillos flotando, sin llave visible). **Corregido para 7, 8 y 11.**
- Paso 9: `despues-13-paso9-zoom-union.png` muestra la unión con el hotspot y la llave de mano apenas distinguible del fondo; coincide con la observación de Mavis. Ver P3-01.

### 2.5 V-04/V-05/B · Realismo del vano, sombreado, presupuesto y encuadres

- Sombras: `packages/viewer-3d/src/geometry.js:157-245` (normales por vértice ponderadas por área con `creaseDeg` por defecto 40°, agrupación por posición cuantizada a 0,05 mm, fallback a la normal de cara). Prueba `bay.test.ts:453-489` (cilindro de 32 caras con normal única; caja y hexágono con aristas vivas; manguito suavizado; todas las normales unitarias).
- Presupuesto: `bay.js:69` `BAY_TRIANGLE_BUDGET = 180000`. Medición propia: **base 49 462 triángulos / 30 piezas**; estado completo 54 514 / 39; estado con llave y gesto **55 598 / 39** (< 180 000). Coherente con README §19.1 (~50 mil base, ~56 mil cargado). Pruebas `bay.test.ts:90-109` (estado base < presupuesto), `:263-325` (umbrales por pieza, estado cargado > 45 000 y < 180 000, presupuesto ≤ 200 000), `:479-480` (120 000 ≤ presupuesto ≤ 200 000).
- Cámara: `packages/viewer-3d/src/game-camera.js:24-110` (cinco presets con `shiftX/shiftY`, `GAME_HUD_REFERENCE` 1280×720, `applyGameShift` traslada objetivo manteniendo orientación y distancia, `gamePresetCamera`); `viewer.js:1452-1454` usa `gamePresetCamera` para los presets `juego_*`; `withLift` conserva la altura del elevador. `bay-viewer.test.ts:312-397`.
- Pruebas de encuadre: `game-camera.test.ts:87-127` proyecta la silueta del coche, el vano real y cárter+tapón+llave en 1280×720 y exige que queden dentro de la zona libre 500–1265 × 60–612 (comprobado el borde inferior: la barra inferior ocupa ~112 px CSS desde abajo, luego su borde superior ronda y≈608 px; la banda del test es coherente). También comprueba que «Bajos» mira desde bajo el suelo y «Motor» desde arriba.
- Capturas: antes `01-vano-motor-paso3.png` (motor blanco, admisión dorada, depósito blanco con el hotspot de la tapa encima) → después `despues-03-paso3-vano.png` (motor oscuro con tapas/admisión negras, filtro azul, boca amarilla con el hotspot, cavidad ajustada) y `despues-10`; `despues-01` (General: coche entero a la derecha de la tarjeta y por encima del cinturón), `despues-03/06/08/10` (Motor: vano dentro de la zona libre), `despues-04/05` (Bajos: cárter y llave visibles, no tapados por la tarjeta). **Corregido.**

### 2.6 V-06 / O-01 · «Avanzado» cierra la ayuda

- `apps/desktop/public/app.js:3997-4009`: `juego-btn-avanzado` fija `helpOpen=false`, `helpReturn=null`, `focusHelp=false`, descarta `selectedStepIndex` y cambia a vista clásica.
- Prueba `apps/desktop/test/juego.test.ts:1438-1456` (abre ayuda, pasa a Avanzado, vuelve y comprueba `hidden` e `aria-expanded`). **Corregido en código y prueba.**
- Nota de Mavis: con la ayuda modal abierta, ☰ queda tapado por el panel; la ruta por clic no es alcanzable, pero el arreglo cubre la ruta existente (teclado/estado previo) y no rompe nada. Ya era una observación cosmética de la auditoría anterior (O-01).

### 2.7 Frontera, bundle y licencias

- Sin reglas de dominio ni valores de par en el visor: `packages/viewer-3d/test/boundary.test.ts:28-47` (prohibidos imports de núcleo/compilador/red y vocabulario `torque|par de apriete|spec_ref|@spec(`) pasa; búsqueda propia en `packages/viewer-3d/src`: 0 coincidencias de `N·m`, `Nm`, `newton`, `torque`, `par de apriete`, `@spec`. El chip de par de `app.js:3793-3803` sigue leyendo del plan de la sesión (GT-135, ya auditado).
- Bundle regenerado y sincronizado: `boundary.test.ts:64-68` compara byte a byte con `buildBundleSource()`; pasa. `demo/viewer-3d.bundle.js` (20:37:10) contiene `applyGameShift`, `shiftX`, `supportHiddenByBody` y `BAY_TRIANGLE_BUDGET = 180000`.
- Licencias: los únicos binarios nuevos o regenerados son `preview-out/**` (rasterizaciones propias de `tools/preview.ts`, algunas con el GLB CC BY 4.0 ya registrado) y las capturas de navegador en `visual/capturas-modo-juego-2026-12-17/`; no hay imágenes ni texto de Toyota copiados fuera de `biblioteca-privada/`. La geometría del vano mantiene `BAY_LICENSE` (obra propia, uso interno) y la del taller `WORKSHOP_LICENSE`.

## 3. Hallazgos por severidad

### P0 · Bloqueante
Ninguno.

### P1 · Mayor
Ninguno.

### P2-01 · Las anclas de los hotspots no comparten constantes con la geometría ni con los puntos de apoyo; el README afirma que sí
- **Condición que lo dispara:** al leer `packages/viewer-3d/src/hotspots.js:7`, el módulo solo importa `poseOffset` de `scene.js`; su tabla `BAY_PRESENTATION_POSITION` (`hotspots.js:35-44`) y la entrada `EXTRA` de la varilla (posición `[0.875, 0.79, 0.35]` repetida como literal) duplican valores de `bay.js:138-142, 1695-1703` y de `workshop.js:78-83`. Además, dos anclas ya difieren de la posición publicada de la pieza: `filtro_aceite` `[1.6, 0.5, 0.18]` frente a `BAY_PART_POSITIONS.filtro_aceite` `[1.6, 0.46, 0.18]` (`bay.js:1698`), y `union_filtro` `[1.51, 0.5, 0.18]` frente a `[1.49, 0.46, 0.18]` (`bay.js:1699`). `packages/viewer-3d/README.md:548-549` afirma que `BAY_PART_POSITIONS`, `BAY_PRESENTATION_POSITION` y la geometría «usan las mismas constantes (`FILLER`, `DIPSTICK`)`» y que los apoyos «son los mismos puntos que usan los soportes y brazos del taller (`SUPPORT_POINTS`…)`», lo que no se corresponde con el código.
- **Impacto observado:** solo presentación (anclas marcadas `approximate`, sin efecto en datos, gates ni estado de sesión). Riesgo de deriva silenciosa: si se mueven `FILLER`, `FILTER_AXIS`, `UNION` o `SUPPORT_POINTS`, los marcadores no se mueven y el clic puede caer fuera de la pieza; la prueba `bay.test.ts:491-546` solo exige pertenencia al AABB con margen de 0,02, por lo que tolera las diferencias actuales de 2–4 cm.
- **Evidencia:** `hotspots.js:7,35-44`; `bay.js:138-142,1695-1703`; `workshop.js:78-83`; `README.md:548-549`; `bay.test.ts:504-511,527-539`. Reproducible con `node --input-type=module -e "import {BAY_PART_POSITIONS} from './packages/viewer-3d/src/bay.js'; import {buildHotspots} from './packages/viewer-3d/src/hotspots.js'; import {createGt86Scene} from './packages/viewer-3d/src/gt86-model.js'; console.log(JSON.stringify(BAY_PART_POSITIONS)); console.log(JSON.stringify(buildHotspots(createGt86Scene()).filter(h=>['tapa_llenado','varilla_nivel','filtro_aceite','union_filtro'].includes(h.id)).map(h=>[h.id,h.position])))"` (salida comprobada: `tapa_llenado` [1.27,0.745,0.335] y `varilla_nivel` [0.875,0.79,0.35] coinciden; `filtro_aceite` [1.6,0.5,0.18] frente a [1.6,0.46,0.18] y `union_filtro` [1.51,0.5,0.18] frente a [1.49,0.46,0.18] no coinciden).
- **Corrección esperada (no aplicada por el auditor):** importar `BAY_PART_POSITIONS` (y exportar/compartir `SUPPORT_POINTS` desde `workshop.js`) en `hotspots.js`, o corregir la afirmación del README; añadir una prueba de igualdad con las constantes compartidas en lugar de solo el AABB.

### P3-01 · La llave de mano del paso 9 se distingue con dificultad en el encuadre real
- **Condición que lo dispara:** paso 9 (llave de mano sobre la unión) con la cámara «Motor». El asa se dibuja en `bay-tools.js:138-146` y las pruebas comprueban que la herramienta se monta y tiene > 500 triángulos (`juego.test.ts:1512-1518`), y `README.md:550` afirma visibilidad al 100 % por rayos; pero la legibilidad visual no se mide en esas pruebas.
- **Impacto observado:** el usuario puede no ver con claridad qué herramienta está usando en ese paso (fricción de UX, sin riesgo de dato ni de procedimiento). Declarado por Mavis y confirmado en `despues-13-paso9-zoom-union.png` (la llave apenas se separa del fondo oscuro de la unión).
- **Evidencia:** captura `visual/capturas-modo-juego-2026-12-17/despues-13-paso9-zoom-union.png`; `juego.test.ts:1512-1518`; `README.md:550`.
- **Recomendación:** contraste/ángulo del mango o cámara más cercana en el paso 9; prueba visual en la próxima pasada en navegador.

### Observaciones sin severidad
- **O-01 (cosmético, ya conocido):** con la ayuda modal abierta, ☰ queda tapado por el panel y el menú no es alcanzable por clic; el arreglo de V-06 cubre la ruta existente (estado/teclado) y la prueba unitaria pasa.
- `docs/04-hoja-de-ruta.md` y `docs/08-backlog-mvp.md` fueron modificados a las 20:44:09, después de la entrega; no forman parte de esta revisión.

## 4. Veredicto

**PARTIAL** — PASS técnico y de seguridad en todo lo verificable aquí: `npm test` 345/345, `validate:packs` 0/0 con hashes intactos, packs/núcleo/compilador sin tocar, bundle sincronizado, sin valores de par ni reglas de dominio en el visor, sin ilustraciones de Toyota copiadas, y V-01, V-03 (pasos 7, 8 y 11), V-04, V-05 y V-06 confirmados en código, pruebas y capturas; V-02 confirmado visualmente. Se rebaja a PARTIAL por: (1) **P2-01**, la afirmación del README §19.1 sobre constantes compartidas no se cumple (anclas duplicadas y con diferencias de 2–4 cm en filtro/unión) y (2) extremos no verificables en este entorno (abajo). No hay P0 ni P1 abiertos.

## 5. Qué queda sin verificar y qué se necesita

- **FPS en GPU integrada:** no medido. Requiere abrir la app en el navegador real con el build nuevo, ejecutar el recorrido completo del GT86 y registrar `requestAnimationFrame`/temporización de fotograma y uso de CPU/GPU durante el vano abierto, el gesto y la cámara «Bajos» (no basta el rasterizador de `tools/preview.ts`).
- **Lector de pantalla real:** no probado (NVDA/Narrator con Chromium): orden de lectura de `.juego-bottom`, `role="toolbar"` del cinturón con botones ‹ ›, anuncio de `#juego-spec` y `#juego-pista`. Requiere sesión manual con lector o herramienta de accesibilidad.
- **Contraste y zoom 200 %:** no medidos en esta pasada; el CSS de la barra nueva (fondo `rgba(11,15,20,0.86)`, texto `#c7d2de`, scrollbar `#4a5a6e`) parece suficiente, pero falta cálculo de contraste y comprobación de reflow a 1280×720 con zoom 200 % (y en móvil/estrecho, `juego.css:743`).
- **Reproducción independiente en navegador real:** este auditor no ha abierto navegador; la evidencia visual son capturas de Mavis (1600×900 px, coherentes con 1280×720 CSS a DPR 1,25). Conviene una pasada propia o adjuntar el log de consola de la sesión 23/23.
- **Legibilidad del paso 9:** ver P3-01; y comprobar en navegador que la ocultación de apoyos (`supportHiddenByBody`) se comporta igual en «General», «Perfil» y «Marcha» al girar la cámara.

## 6. Incidencias del proceso de auditoría

- La primera ejecución de `npm test` redirigió su salida a `-npm-test.log` en la raíz del workspace por un error de expansión de variable en PowerShell; el archivo se eliminó inmediatamente (`Test-Path` → `False`) y no formaba parte del entregable.
