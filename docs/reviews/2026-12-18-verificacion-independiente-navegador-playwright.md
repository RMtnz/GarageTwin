# Verificación independiente en navegador real (Playwright/Chromium) — carga, sesión GT86, exhibición, anchos, accesibilidad y contraste (2026-12-18)

- **Auditor:** Verificador de Seguridad y Calidad (`qa-safety-verifier`), independiente. No he editado código, packs, READMEs, docs ni capturas del entregable; este informe es el único archivo creado en el repositorio.
- **Fecha:** 2026-12-18, sesión de auditoría entre ~07:55 y ~08:40 CET (reloj local; las marcas de las capturas del MCP van en UTC).
- **Motivo:** levantar (o sustituir por hallazgos) la **reserva declarada** del veredicto PASS emitido en `docs/reviews/2026-12-18-reauditoria-cierre-v08-nucleo-taller-e9-perks.md` (SHA-256 `33FD8B5155FF979288C6BC8DB127A8A135604EA4A9720A8CA2670C9ABF00E472`, 34 181 bytes), que no pudo verificar en navegador real por no disponer de él. El informe previo no se modifica.
- **Herramienta:** Playwright MCP (Chromium headless, perfil aislado, viewport inicial 1280×720, DPR 1) sobre el servidor local `http://localhost:4173/?pack=toyota-gt86-zn6` (`apps/desktop/server.ts`), con interacción real (clic de ratón, teclado, rueda y arrastre vía `page.mouse`), más `Get-FileHash`/PowerShell para hashes y metadatos.
- **Veredicto:** **PARTIAL** — PASS técnico y de seguridad (0 P0, 0 P1; sin fallo de bloqueo fail-closed ni de datos), con **2 hallazgos P2 abiertos** de presentación/accesibilidad (P2-01, P2-02) y reservas que permanecen declaradas al final. La reserva de navegador queda **levantada en su mayor parte**: la sesión GT86 completa 23/23 con clics reales, la llave de contacto funciona con clic y con teclado, la exhibición gira y se detiene con rueda/arrastre/teclado y no se activa con movimiento reducido, y el resumen/medallas funcionan con datos reales. Los defectos encontrados están en dos flujos límite (volver de «Avanzado» al modo juego con sesión completada; ventana 640×360 equivalente a zoom 200 % en 1280×720).

## 1. Alcance y método

Se ha auditado el entregable servido por el servidor local sin modificarlo:

1. **Integridad previa y posterior** de bundle, packs e informe previo (hashes SHA-256 y validación de packs).
2. **Carga** de la app en Chromium headless: título, consola, red, canvas WebGL, velo «Cargando el vehículo».
3. **Sesión GT86 de extremo a extremo** en modo juego, por cuatro recorridos independientes: (a) 1280×720 con clic real en `#juego-contacto` en los pasos 19 y 21 y lectura del resumen; (b) 1280×720 segunda pasada completa (repetibilidad); (c) 1280×720 tercera pasada con la ayuda abierta una vez (para comprobar la medalla «Sin ayuda» con uso real) y la llave activada por teclado (Tab + Enter) en el paso 19; (d) 375×667 con llave a 640×720 (paso 19) y a 375×667 (paso 21).
4. **Modo exhibición:** giro tras completar y tras recargar sesión completada; parada con rueda, con arrastre de puntero y con `ArrowRight` con el lienzo enfocado; `prefers-reduced-motion: reduce` emulado; apertura de sesión nueva y salida a «Avanzado» (modo clásico) con vuelta posterior.
5. **Modo examen:** búsqueda de control en la UI, contrato de la API y sondeo directo por API.
6. **Anchos <720 px y zoom:** 640×720, 375×667 y 640×360 (proxy de zoom 200 % sobre ventana 1280×720), con referencia 1280×720; desbordamiento de página, scroll interno del cinturón, visibilidad/pulsabilidad de la llave, legibilidad y exportación del resumen.
7. **Accesibilidad verificable en headless:** árboles de accesibilidad (`browser_snapshot`) en paso 1, paso 19 (llave), resumen completado, menú ☰ y ayuda; roles/regiones vivas; `aria-valuenow`; orden de tabulación real y foco visible; Tab + Enter sobre la llave; contraste calculado desde estilos computados (cristal semitransparente compuesto sobre escena blanca y negra); movimiento reducido.
8. **Rendimiento en headless** (fps por `requestAnimationFrame`) y renderer WebGL sin enmascarar.
9. **Capturas:** 44 capturas propias de Playwright inspeccionadas por hash (15 además vistas como imagen), inventario/hashes de las 128 PNG de `packages/viewer-3d/preview-out/` y de las 60 PNG de `visual/capturas-modo-juego-2026-12-17/`, con dos y tres muestras vistas respectivamente.

**Límites de método.** Las capturas y snapshots del MCP se guardan como artefactos del servidor Playwright en `C:\Users\usuario\gt-qa-*.png` (directorio de trabajo del MCP = carpeta personal; **fuera del repositorio**; no se ha copiado ninguna al árbol). El contraste se calcula componiendo los fondos `rgba` declarados sobre blanco puro y negro puro (el `backdrop-filter: blur` real suaviza la escena y no se modela); no se ha usado un medidor de contraste sobre píxeles. El «zoom 200 %» se prueba como viewport CSS 640×360 (equivalencia de layout para una ventana 1280×720), no con el zoom nativo del navegador ni con `devicePixelRatio` cambiado. Los fps medidos son de este equipo y este Chromium, no de una GPU integrada.

## 2. Integridad previa y posterior

| Elemento | Valor previo | Valor tras la auditoría | Resultado |
|---|---|---|---|
| `packages/viewer-3d/demo/viewer-3d.bundle.js` | SHA-256 `3A02E3AAC21A61B1F26BF87C1CDF6A54E96F8FB29B7A933A1646AD663EBB51ED`, 581 598 bytes | idéntico | Intacto |
| `docs/reviews/2026-12-18-reauditoria-cierre-v08-nucleo-taller-e9-perks.md` | SHA-256 `33FD8B5155FF979288C6BC8DB127A8A135604EA4A9720A8CA2670C9ABF00E472`, 34 181 bytes | idéntico | No modificado |
| `npm run validate:packs` | exit 0; 0 errores / 0 avisos | — (mismos hashes de pack) | BRZ `pack_hash 37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190` (7 fuentes, 24 specs, 22 estados, 9 piezas, 5 herramientas, 1 consumible, 24 pasos, 1 asset); GT86 `pack_hash db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28` (20 fuentes, 25 specs, 27 estados, 9 piezas, 11 herramientas, 3 consumibles, 23 pasos, 1 asset, 4 aproximaciones de identificación) |
| Archivos del repositorio modificados durante la auditoría | — | ninguno (los últimos mtime del árbol son 2026-12-18 07:28–07:37, anteriores al inicio ~07:55: `perks-08` y cuatro documentos); este informe es el único archivo nuevo | Correcto |

Comandos: `Get-FileHash -Algorithm SHA256 <archivo>`; `npm run validate:packs`; `Get-ChildItem -Recurse -File -Force | Where-Object { $_.LastWriteTime -gt [datetime]'2026-12-18 06:00' }`.

## 3. Comprobaciones realizadas y evidencia

### A) Carga en Chromium headless

| Comprobación | Resultado observado |
|---|---|
| Navegación a `http://localhost:4173/?pack=toyota-gt86-zn6` | HTTP 200; título `GarageTwin · Taller (sesión local)`; `body[data-modo="juego"]`; `#juego` visible; estado `ready`; `#juego-paso-pill` «Sin empezar»; 23 pasos en `#steps-list`; 11 herramientas en `#juego-cinturon` |
| Canvas WebGL | `canvas.gtv3d-canvas` 1280×720 (cliente 1280×720), contexto `WebGL 1.0 (OpenGL ES 2.0 Chromium) | WebKit WebGL`; renderer sin enmascarar `ANGLE (AMD, AMD Radeon RX 9060 XT (0x00007590) Direct3D11 vs_5_0 ps_5_0, D3D11) / Google Inc. (AMD)` |
| Velo «Cargando el vehículo» | `#juego-cargando.hidden === true` y sin rects visibles a los ~8 s; `#viewer3d-status` «Modelo fiel: 65 mallas, 1152374 triángulos.» |
| Consola | 0 errores y 0 avisos al cargar; al final de la sesión, 1 único error: `Failed to load resource: the server responded with a status of 404 (Not Found) @ http://localhost:4173/favicon.ico:1` (benigno, es el único). Sin errores de shader ni de WebGL |
| Red | Todas las peticiones de la app y de la API 200/201 (incluido `POST /api/session` 201 y el GLB `/assets/models/mpgs/toyota_gt86_3d_model_free.glb` 200); único 404, `/favicon.ico` |

### B) Sesión GT86 de extremo a extremo (modo juego)

Recorrido 1 — 1280×720, sesión nueva, solo clics reales de Playwright (salvo indicación):

| Paso | Acción real observada | Resultado |
|---|---|---|
| ready → 1 | Clic en `#juego-btn-empezar` | Paso 1/23 «Prepara el vehículo»; 6 condiciones; `#juego-progress` max 23, valuenow 0, valuetext «0 de 23 pasos resueltos» |
| 1 → 2 | 6 clics en `.juego-cond` (todos `aria-pressed="true"`) + clic en `#juego-btn-comprobar` | Paso 2/23; «1 de 23 pasos resueltos» |
| 2 → 3 | Clic en hotspot `apoyo_del_der` (Soportes preseleccionada) | Paso 3/23 «Quita la tapa de llenado» |
| 3 → 4 | Hotspot `tapa_llenado` | Paso 4/23 «Vacía el aceite usado»; Bandeja preseleccionada |
| 4 → 5 | Hotspot `tapon_vaciado` | Paso 5/23 «Junta nueva del tapón» |
| 5 → 6 | Hotspot `tapon_vaciado` | Paso 6/23 «Coloca el tapón de vaciado» |
| 6 → 7 | Hotspot `tapon_vaciado` | Paso 7/23 «Aprieta el tapón de vaciado»; Llave dinamométrica preseleccionada; chip de par |
| 7 → 8 | Hotspot `tapon_vaciado` | Paso 8/23 «Extrae el filtro de aceite»; SST del filtro preseleccionada |
| 8 → 9 | Hotspot `filtro_aceite` | Paso 9/23 «Extrae la unión del filtro»; Llave de mano preseleccionada |
| 9 → 10 | Hotspot `union_filtro` | Paso 10/23 «Coloca la unión del filtro» |
| 10 → 11 | Hotspot `union_filtro` | Paso 11/23 «Aprieta la unión del filtro»; chip «Par de apriete: 45 N*m · verificado · RM2098-ES · Ver fuente» (captura gt-qa-02) |
| 11 → 12 | Hotspot `union_filtro` | Paso 12/23 «Limpia el asiento del filtro» |
| 12 → 13 | Hotspot `union_filtro` | Paso 13/23 «Lubrica la goma del filtro» |
| 13 → 14 | Hotspot `filtro_aceite` | Paso 14/23 «Coloca el filtro nuevo» |
| 14 → 15 | Hotspot `filtro_aceite` | Paso 15/23 «Aprieta el filtro de aceite»; chip «Par de apriete: 14 N*m · verificado · RM2098-ES» |
| 15 → 16 | Hotspot `filtro_aceite` | Paso 16/23 «Añade aceite nuevo»; Embudo preseleccionado; hotspot `tapa_llenado` [871,312,28,44]. **Captura gt-qa-03**: garrafa azul visible en la boca de llenado y embudo en mano; cinturón con «Embudo» marcado (`aria-pressed="true"`) |
| 16 → 17 | Hotspot `tapa_llenado` | Paso 17/23 «Coloca la tapa de llenado» |
| 17 → 18 | Hotspot `tapa_llenado` | Paso 18/23 «Baja el vehículo»; Soportes preseleccionada |
| 18 → 19 | Hotspot `apoyo_del_der` | Paso 19/23 «Arranca el motor»; `#juego-contacto` visible |
| **19 → 20** | **Clic real en `#juego-contacto`** | Antes del clic: rect [906,488,195,48], centro (1003,512), `document.elementFromPoint(1003,512)` = `SPAN#juego-contacto-motor` (dentro del botón); pila `SPAN#juego-contacto-motor → SPAN#juego-contacto-label → SPAN.juego-contacto-texto → BUTTON#juego-contacto → CANVAS.gtv3d-canvas`; `pointer-events: auto`, `z-index: 2`; aria-label «Llave de contacto: arrancar motor · motor parado»; texto «Girar llave: arrancar / Motor parado». Tras el clic: Paso 20/23 «Comprueba fugas de aceite», «19 de 23 pasos resueltos», llave oculta (`hidden: true`). Capturas gt-qa-04 (antes) y gt-qa-05 (paso 21) |
| 20 → 21 | Hotspot `carter` [862,331,28,44] | Paso 21/23 «Para el motor y espera»; llave visible con `data-motor="running"`, aria-label «Llave de contacto: parar motor · motor en marcha», texto «Girar llave: parar / ● Motor en marcha»; rect [922,488,179,48], centro (1011,512), `elementFromPoint` = `SPAN#juego-contacto-motor` (dentro del botón) |
| **21 → 22** | **Clic real en `#juego-contacto`** | Paso 22/23 «Comprueba el nivel de aceite», «21 de 23 pasos resueltos», llave oculta. Captura gt-qa-05 (estado previo al clic) |
| 22 → 23 | Hotspot `varilla_nivel` [744,241,28,44] | Paso 23/23 «Verificación final»; 1 condición |
| 23 → completado | Clic en la condición + clic en `#juego-btn-comprobar` | `#juego[data-estado="completed"]`; «Completado»; «Trabajo completado» |

Estado final del recorrido 1 (captura gt-qa-06, 1280×720):

- `#juego-resumen`: visible, `role="status" aria-live="polite" aria-label="Resumen de la sesión"`; texto: «RESUMEN DE LA SESIÓN · Pasos completados: 23/23 · Pasos omitidos: 0 · Rechazos del núcleo: 0 · Consultas de ayuda: 0 · Sesión completa · Sin rechazos · Sin omitir pasos · Sin ayuda · Resumen de presentación (logros lúdicos): no es una nota oficial ni se guarda entre sesiones. · Exportar informe (Markdown) · Exportar checklist (JSON)».
- 4 medallas (`.juego-medalla`): «Sesión completa», «Sin rechazos», «Sin omitir pasos», «Sin ayuda», dentro de `ul.juego-medallas[aria-label="Logros de la sesión (presentación)"]`.
- Botones de exportar en `.juego-resumen-acciones`; botón «Abrir sesión nueva» en `#juego-btn-reiniciar` dentro de la tarjeta.
- Barra: `aria-valuenow="23"`, `aria-valuemax="23"`, `aria-valuetext="23 de 23 pasos resueltos · completado"`, `data-completo="true"`; marca `#juego-progress-check` visible («✓»); llave oculta.

Recorridos adicionales:

- **Recorrido 2 (1280×720, repetibilidad):** desde «Abrir sesión nueva» del resumen, segunda pasada completa con clics reales: 23/23, estado `completed`, mismo resumen con 4 medallas, 0 rechazos/0 omitidos/0 ayuda; barra «23 de 23 pasos resueltos · completado».
- **Recorrido 3 (1280×720, ayuda + teclado):** tras recargar, se abrió la ayuda «?» una vez en el paso 1 (`#juego-ayuda` visible, foco en «Cerrar»). En el paso 19, con foco en `#juego-btn-menu`, un `Tab` llevó el foco a `BUTTON#juego-contacto` (aria-label «Llave de contacto: arrancar motor · motor parado», `outline: solid 3px rgb(124, 196, 255)`) y `Enter` activó la acción real → Paso 20/23. Paso 20 por clic en `carter`; paso 21 por clic en la llave; 22 por clic en `varilla_nivel`; 23 condición + «Comprobar» → completado. Resumen: «Consultas de ayuda: 1», 3 medallas («Sesión completa», «Sin rechazos», «Sin omitir pasos»; **sin «Sin ayuda»**), misma nota y botones (captura gt-qa-44). Es decir, las medallas reaccionan a uso real (la ayuda consumida retira la medalla correspondiente).
- **Recorrido 4 (anchos reducidos):** ver sección E.

### C) Modo exhibición

Todas las parejas de capturas son propias de este auditor, en el mismo viewport y con ~1,8 s de separación salvo indicación; SHA-256 completo en la tabla de la sección H.

| Prueba | Capturas | SHA-256 (16 hex iniciales) | Resultado |
|---|---|---|---|
| Giro tras completar (1280×720) | gt-qa-07 / gt-qa-08 | `CAFAEC13…` vs `46E03A87…` | **Distintas**; visualmente el ángulo de cámara cambia (trasera 3/4 vs lateral) y la escena se desplaza. Gira |
| Parada con **rueda** (`page.mouse.wheel(0,-120)` en (900,250)) | gt-qa-09 / gt-qa-10 | `7E85D86B…` = `7E85D86B…` | **Idénticas byte a byte** tras la rueda. Se detiene |
| Recarga de sesión completada (reanudada con 24 acciones desde `localStorage` vía API) | gt-qa-11 / gt-qa-12 | `25524EA6…` vs `62F8DC61…` | **Distintas**: la exhibición se reactiva al recargar completada |
| Parada con **arrastre de puntero** real (`mouse.move/down/move/up` sobre el lienzo) | gt-qa-13 / gt-qa-14 | `3E506D51…` = `3E506D51…` | **Idénticas**. Se detiene |
| Antes del teclado (recarga) | gt-qa-15 / gt-qa-16 | `5507E33C…` vs `DDF05101…` | Distintas: gira |
| Parada con **`ArrowRight`** con el lienzo enfocado (`canvas.focus()`; `tabIndex 0`, `document.activeElement === canvas`; `role="img"`; tecla real) | gt-qa-17 / gt-qa-18 | `515B257A…` = `515B257A…` | **Idénticas** tras la tecla; además gt-qa-16 (antes) ≠ gt-qa-17 (después), coherente con el giro de cámara que aplica la tecla. Se detiene |
| **`prefers-reduced-motion: reduce`** emulado (`browser_emulate_media`; `matchMedia('(prefers-reduced-motion: reduce)').matches === true`) con sesión completada recargada | gt-qa-19 / gt-qa-20 | `780E1FF1…` = `780E1FF1…` | **Idénticas**: la exhibición **no se activa** con movimiento reducido; `animation-name` computado de `#juego-panel-paso` = `none` |
| **Abrir sesión nueva** (clic real en `#juego-btn-reiniciar`) | gt-qa-21/22 (antes) vs gt-qa-23/24 (después) | `CA017472…` vs `58DDBBE9…` (antes, gira); `809AF17F…` = `809AF17F…` (después) | Estado `ready`; **idénticas** tras abrir sesión nueva. Se desactiva |
| **Salir del modo juego** (☰ → «Avanzado»: `body[data-modo="clasico"]`, `#juego.hidden = true`, `#btn-volver-juego` visible) | gt-qa-25/26 (antes) vs gt-qa-27/28 (después) | `CD85FA39…` vs `51C4257A…` (antes, gira); `47E8292A…` = `47E8292A…` (clásico) | **Idénticas** en modo clásico. Se desactiva al salir |
| Volver al modo juego (`#btn-volver-juego`) con la sesión aún completada | gt-qa-29 / gt-qa-30 | `044BBA7B…` vs `76F5B08B…` | **Distintas**: la exhibición se vuelve a activar al reentrar con estado `completed` (coherente con «al completar»; ver P3-01) |

### D) Modo examen

- **En la UI no existe control para iniciarlo:** `app.js` solo contiene la rama de presentación del resumen (`app.js:3295, 3320, 3328, 3356, 3376`) y el comentario de `juegoResumen`; no hay selector ni botón de modo en `index.html` ni en `app.js`. La creación de sesión desde la UI envía siempre `mode: "learn"` (`apps/desktop/public/app.js:692`), el guardado local escribe `mode: "learn"` (`app.js:229`) y la reanudación no transporta modo (`app.js:570`). Por tanto **no es posible recorrer una sesión de modo examen extremo a extremo desde la UI**; la rama `exam` del resumen queda cubierta solo por la prueba unitaria con estado simulado que ya constaba en el informe previo.
- **La API sí lo admite:** `POST /api/session` con `{"pack_id":"toyota-gt86-zn6","procedure_id":"maint.oil_and_filter","mode":"exam","actions":[]}` devolvió `201`, sesión `ses-0041-ad36d701`, `state.session.mode = "exam"`, estado `ready`; se abortó a continuación (`abort_session` aceptada). Esto confirma el contrato del servidor, no un flujo de UI. Queda como no verificado extremo a extremo (ver `5).

### E) Anchos <720 px, resumen y zoom 200 % (proxy)

Medidas tomadas en la página (`innerWidth/Height`, `scrollWidth` vs `clientWidth`, rects de controles y `elementFromPoint` en el centro de cada botón):

| Viewport | Estado | Desbordo horizontal | Resumen `#juego-resumen` | Botones del resumen | Cinturón | Observaciones |
|---|---|---|---|---|---|---|
| 1280×720 | completado | no (1280 = 1280) | visible (captura gt-qa-06) | dentro del viewport | scroll interno | Referencia |
| 640×720 | completado | no (640 = 640) | visible [19,395,601,207] | Exportar MD [19,565,235,37] y JSON [260,565,203,37], en viewport | `scrollWidth 1283 > clientWidth 426`, `overflow-x: auto` | Legible; captura gt-qa-34. Los únicos elementos que exceden el ancho son botones dentro del cinturón (scroll interno esperado) |
| 375×667 | completado | no (375 = 375) | visible [19,253,336,296]; cabecera en dos líneas (135 px) | MD [19,470,235,37] y JSON [19,512,203,37], ambos dentro del viewport; en la captura gt-qa-35 los botones salen apilados y legibles | `scrollWidth 1283 > clientWidth 161`; clic real en `#juego-cinturon-next` → `scrollLeft 0 → 120` | Clic real en «Exportar checklist (JSON)» del resumen → pista «Informe exportado: garagetwin-sesion-maint.oil_and_filter.json.» y feedback «Información · export_done …» (captura gt-qa-36) |
| 375×667 | en curso (pasos 1–23) | no (375 = 375) | — | — | scroll interno operativo | Sesión completa 23/23 con clics reales en hotspots y en `#juego-contacto` (llave en paso 21: rect [188,420,175,47], dentro del viewport, `elementFromPoint` = `SPAN#juego-contacto-motor` dentro del botón, `data-motor="running"`; captura gt-qa-39). Captura gt-qa-40 (completado a 375×667) |
| 640×720 | en curso (paso 19) | no | — | — | — | Llave visible, rect [437,457,191,47], en viewport, `elementFromPoint` dentro del botón; clic real → paso 20 (captura gt-qa-38). Captura gt-qa-37: paso 19 a 375×667, llave rect [172,420,191,47], `hit: true` |
| **640×360** (proxy zoom 200 % de 1280×720) | `ready` | no (640 = 640) | — | — | visible | Todo accesible: panel [8,121,624,130]; botones superiores con `hit: true`; cinturón [8,256,624,54] y línea de seguridad [8,316,624,36] dentro (captura gt-qa-42) |
| **640×360** | **paso 1 en curso** (6 condiciones) | no | — | — | visible | Panel [8,11,624,242] **tapa la barra superior**: `elementFromPoint` en el centro de `#juego-btn-capo`, `#juego-btn-camara`, `#juego-btn-ayuda` y `#juego-btn-menu` devuelve `P#juego-instruccion` (`hit: false` en los cuatro). Captura gt-qa-43: barra superior no visible; cinturón [8,259,624,53] y línea de seguridad [8,317,624,35] sí visibles |
| **640×360** | **completado** | no | visible pero llena la pantalla: panel [8,11,624,345], resumen [20,140,600,207]; botones MD [20,310,235,37] y JSON [261,310,203,37] visibles | alcanzables | **fuera de pantalla**: cinturón [8,362,624,12], línea de seguridad [8,379,624,32] (`inVp: false`) | Barra superior tapada por el panel (`hit: false` en Capó, Cámara, Ayuda y Menú; `elementFromPoint` = `P#juego-instruccion`); `body{overflow:hidden}` y `documentElement.scrollHeight === clientHeight === 360` → lo recortado no se puede alcanzar con scroll. Captura gt-qa-41 |

Conclusión de la sección E: a 640×720 y 375×667 (anchos <720 px) la UI es usable y no hay desbordamiento horizontal; a **640×360** (proxy de zoom 200 % sobre ventana 1280×720) el panel inferior tapa la barra superior cuando la tarjeta es alta (pasos con condiciones, estado completado) y en completado el cinturón y la línea de seguridad quedan recortados sin scroll. Ver **P2-02**.

### F) Accesibilidad verificable en headless

| Comprobación | Evidencia observada |
|---|---|
| Árbol de accesibilidad, paso 1 | `region "2 Visor"`; `img "Modelo fiel de terceros (CC BY 4.0): …"`; `status` del visor; `progressbar "Progreso del trabajo"`; botones `"Abrir capó"`, `"Cámara: elegir vista"`, `"Ayuda del paso"` («?»), `"Menú"` («☰»); `status: "Sesión iniciada."`; `heading "Prepara el vehículo" [level=2]`; 6 botones de condición con su texto; `button "Comprobar"`; `toolbar "Herramientas"` con 11 botones con nombre llano (Bandeja, Embudo, Gato de taller, Soportes, SST del filtro, Guantes, Ropa protectora, Trapo, Llave dinamométrica, Calzos, Llave de mano); botones «Desplazar herramientas a la izquierda/derecha»; botón «Uso formativo · no sustituye al manual oficial · ver avisos» |
| Árbol, paso 19 (llave) | `button "Llave de contacto: arrancar motor · motor parado"` con textos «Girar llave: arrancar» y «○ Motor parado»; `status: "Hecho."`; `heading "Arranca el motor" [level=2]`; `button "Arrancar motor"` |
| Árbol, resumen completado | `status "Resumen de la sesión"` con listitems «Pasos completados: 23/23», «✓ Sesión completa», «✓ Sin rechazos», «✓ Sin omitir pasos» (y «✓ Sin ayuda» en los recorridos sin ayuda); párrafo «Resumen de presentación (logros lúdicos): no es una nota oficial ni se guarda entre sesiones.»; `button "Exportar informe (Markdown)"` y `button "Exportar checklist (JSON)"`; `button "Abrir sesión nueva"` |
| Árbol, menú ☰ | Botón «Menú» con `[expanded]`; `navigation "Menú de la sesión"`; `combobox "Vehículo (pack)"` (opciones BRZ `validated` y GT86 `validated` seleccionada); botones «Información y avisos», «Comprobar replay», «Exportar informe (Markdown)», «Exportar checklist (JSON)», «Abrir sesión nueva», «Abortar sesión», «Avanzado (formulario e información técnica)», «Ver modelo técnico (respaldo)», «Ver esquema 2D (respaldo)», «Volver al modelo fiel» |
| Árbol, ayuda «?» | Botón «Ayuda del paso» con `[expanded]`; `dialog "Ayuda del paso"` (`role="dialog"`, `aria-labelledby="juego-ayuda-title"`); heading «Ayuda del paso»; botón «Cerrar» con el foco (`document.activeElement.id === "juego-ayuda-cerrar"`, foco dentro del diálogo); headings «Último resultado del motor», «Pistas» (incluye la línea de fuentes: «OM18092S p. 394 (S-012; lift.jack_precondition, verified con reserva P2-1); RM2098-ES RM1000000011BNH (S-020; rm2098_lift_precautions, verified)»), «Qué se comprueba» |
| Regiones vivas y roles | `#juego-pista`: `role="status" aria-live="polite"`; `#juego-spec`: `role="status" aria-live="polite" aria-atomic="true"`; `#juego-resumen`: `role="status" aria-live="polite" aria-label="Resumen de la sesión"`; `#feedback`: `role="alert" aria-live="assertive"`; `#juego-cinturon`: `role="toolbar" aria-labelledby="juego-cinturon-label"`; grupo «Controles de la escena»; `#juego-progress`: `role="progressbar" aria-label="Progreso del trabajo" aria-valuemin="0" aria-valuemax="23"`, `aria-valuenow` 0 → 23 con `aria-valuetext` «N de 23 pasos resueltos» (y «· completado» al final) |
| Orden de tabulación real y foco visible (14 `Tab` desde `Abrir capó`, paso 1, 1280×720) | Cámara → Ayuda → Menú → Freno de mano puesto → Palanca en P → Motor apagado → Superficie llana y firme → Calzos colocados → Vehículo sin carga → Comprobar → Desplazar herramientas a la izquierda → Bandeja → Embudo → Gato de taller. Todos con `outline: solid 3px rgb(124, 196, 255)` y dentro del viewport |
| Teclado sobre la llave | Paso 19: `Tab` desde Menú → `#juego-contacto` (foco visible, anillo 3 px) → `Enter` → paso 20 (acción aceptada). La llave es `<button type="button">` con `aria-label` dinámico |
| Contraste desde estilos computados (composición del cristal sobre escena blanca pura / negra pura; peor caso / mejor caso) | Etiqueta «TOYOTA GT86» (12,48 px): **4,45** / 8,90; píldora de paso (amarilla, texto oscuro): 10,27 / 10,27; título de paso en barra (16 px, 600): 9,06 / 18,12; botón superior (16,8 px, 600): 10,52 / 18,05; título de tarjeta (17,28 px, 700): 8,35 / 12,36; instrucción (14,72 px): 9,78 / 14,49; pista (13,6 px, 600): 7,23 / 10,71; condición (14,4 px): 10,41 / 16,27; nota (13,44 px): 5,96 / 8,84; botón «Comprobar» (amarillo): 10,27 / 10,27; enlace de seguridad (12,8 px): 8,58 / 12,72; herramienta del cinturón (13,76 px): 10,41 / 16,27; rótulo «HERRAMIENTAS» (11,84 px): 5,96 / 8,84. Todos los textos principales superan 4,5:1 incluso con escena blanca pura detrás, salvo la etiqueta «TOYOTA GT86» en ese caso extremo teórico (4,45:1; en la escena real oscura ~8,9:1). Ver P3-02 |
| `prefers-reduced-motion: reduce` | Emulación real de la media query (`matchMedia(...).matches === true`); la exhibición no se activa (capturas idénticas gt-qa-19/20) y `animation-name` de la tarjeta es `none` |
| Lector de pantalla real (NVDA/Narrator) | **No verificado** en este entorno (no hay lector de pantalla en Chromium headless). Solo árbol de accesibilidad del navegador |

### G) Rendimiento en headless (informativo)

- Medición en estado `completed` con la exhibición activa a 1280×720: 431 fotogramas en 3000 ms (descartados los 2 primeros), **media 6,94 ms (144,1 fps), p95 7,2 ms, máximo 7,4 ms**.
- **El renderer de este Chromium no es software:** `WEBGL_debug_renderer_info` devuelve `ANGLE (AMD, AMD Radeon RX 9060 XT (0x00007590) Direct3D11 vs_5_0 ps_5_0, D3D11) / Google Inc. (AMD)`. Es decir, la medición corresponde a la GPU discreta AMD Radeon RX 9060 XT de este equipo (los ~6,94 ms coinciden con un límite de sincronización de 144 Hz), **no a una GPU integrada**. La premisa de la comisión («WebGL software») no se cumplió en este entorno. Sigue sin verificarse en GPU integrada u otros equipos.

### H) Capturas

**Capturas propias (44 PNG, artefactos del MCP en `C:\Users\usuario\gt-qa-*.png`, fuera del repositorio).** Vistas como imagen (15): gt-qa-01, 02, 03, 04, 05, 06, 07, 08, 31, 33, 34, 35, 37, 41 y 43. El resto se comprobó por DOM y/o SHA-256.

| Archivo | Bytes | SHA-256 |
|---|---|---|
| gt-qa-01-inicial.png | 749 155 | `C53D34C08E94FC883A3752949CFFA4F1CA53DDC08DDEF3BD9328642AC0F3860A` |
| gt-qa-02-paso11-par.png | 759 113 | `8F0ADF8292500A5ADC79E157BA3B751F043AB58CF0DABE02BFDC3960BAA0FD81` |
| gt-qa-03-paso16-llenado.png | 764 367 | `9BA5352F4053ED9C7E39C3CA4761C6DD61349B5E11230E430525D519FF46D1B2` |
| gt-qa-04-paso19-llave.png | 733 007 | `8E74CD2FC809639389EF4B699410C6C61A7D9482B306E453672C5DD5DAA6C1E2` |
| gt-qa-05-paso21-llave-encendido.png | 728 615 | `89691F0554FCBB2CE3C9E46FE42003089067459D8B887CF8AF900D5236DF92E3` |
| gt-qa-06-completado.png | 677 533 | `167538C3045F1258BDE1F3D7FEFD64C14177A19F75CABFCFBBAD91E7B56C7A38` |
| gt-qa-07-exhibicion-a.png | 625 932 | `CAFAEC1338F3CA95915A461CA94999731C68FE540CF31D43693E1EF8403366B5` |
| gt-qa-08-exhibicion-b.png | 640 063 | `46E03A87B3922FA8F88325569086FE323607D2C8BC4288DFF5BA2811A4400E2D` |
| gt-qa-09-tras-rueda-a.png | 713 274 | `7E85D86B5B8CA58490F1A929A0791F18E9D6BD7510CDAC15C9CA6B8CA19F8EC9` |
| gt-qa-10-tras-rueda-b.png | 713 274 | `7E85D86B5B8CA58490F1A929A0791F18E9D6BD7510CDAC15C9CA6B8CA19F8EC9` |
| gt-qa-11-recarga-exhib-a.png | 681 519 | `25524EA67CEE478A6B1CB8E842CEAB07B381F9C8C261A22DA3CC4895EE2E4286` |
| gt-qa-12-recarga-exhib-b.png | 659 039 | `62F8DC617E11EF7B3A702DF79DCA04D373CCF802AAC31E344C581A655CD34DE3` |
| gt-qa-13-tras-arrastre-a.png | 643 296 | `3E506D51AEC07BD321BBFCE3BA5E2E53BB8466B9A3C0D55A1C5348F9CBF6544F` |
| gt-qa-14-tras-arrastre-b.png | 643 296 | `3E506D51AEC07BD321BBFCE3BA5E2E53BB8466B9A3C0D55A1C5348F9CBF6544F` |
| gt-qa-15-teclado-pre-a.png | 676 025 | `5507E33CBB45DD95D16D47BB5298F27C5B5AF37902F2D21A8DE45E3954D0E9A2` |
| gt-qa-16-teclado-pre-b.png | 679 794 | `DDF05101AB8A3F2F5BCC72C014804944926658FA5F8980051F7F61D713614E3B` |
| gt-qa-17-tras-tecla-a.png | 673 151 | `515B257AB264490B781D5083A12A0C5C6A1D219376899CE4C225F1927F701B7E` |
| gt-qa-18-tras-tecla-b.png | 673 151 | `515B257AB264490B781D5083A12A0C5C6A1D219376899CE4C225F1927F701B7E` |
| gt-qa-19-rm-a.png | 702 778 | `780E1FF1F00FC4FBBE7FEE884B485325F081273B38EFF2991EE030F5025B8588` |
| gt-qa-20-rm-b.png | 702 778 | `780E1FF1F00FC4FBBE7FEE884B485325F081273B38EFF2991EE030F5025B8588` |
| gt-qa-21-antes-nueva-a.png | 676 251 | `CA01747209137378314F5B3F9D8D1599789993A9B0D0A11B50E41244E5376F13` |
| gt-qa-22-antes-nueva-b.png | 679 642 | `58DDBBE982CC83A831C339777E6D0686AC6CEDB43F28BD5D5DD68F3E3ED9C380` |
| gt-qa-23-nueva-sesion-a.png | 744 025 | `809AF17FED901F39E2DDE0567D102EBC414B002CB9EE02AC70F674831FD13B10` |
| gt-qa-24-nueva-sesion-b.png | 744 025 | `809AF17FED901F39E2DDE0567D102EBC414B002CB9EE02AC70F674831FD13B10` |
| gt-qa-25-salir-pre-a.png | 695 351 | `CD85FA394EFAAEE41B867B181BF0155BC575756019F930883FA0530172B6F5F2` |
| gt-qa-26-salir-pre-b.png | 704 682 | `51C4257AD51AE1E5170714E6D40E30F6F2EC533E03428DC22AB5C0D8B451AEDE` |
| gt-qa-27-clasico-a.png | 143 145 | `47E8292AADBDD71BCDE6058917C2375705D6E5D88300BB8B68C1B90324659417` |
| gt-qa-28-clasico-b.png | 143 145 | `47E8292AADBDD71BCDE6058917C2375705D6E5D88300BB8B68C1B90324659417` |
| gt-qa-29-vuelta-a.png | 757 235 | `044BBA7B508E1AE05E867CFD5CF49C496FECA2718A931FA02BEB5CB5EEAB1A04` |
| gt-qa-30-vuelta-b.png | 734 153 | `76F5B08B25EEADD618D23792045EC34EA41EC1B333E416249569742BC07A588F` |
| gt-qa-31-completado-640x720.png | 339 856 | `72F4BAC982D4629465CEBAB5403F22A52766BE7C19DC38DFCB38D774A988FBF9` |
| gt-qa-32-640-reload-pre.png | 251 780 | `CDBC522E29857FB36DD967398EF387460932D3BD05A074A890D33EB4E5BDBB86` |
| gt-qa-33-640-tras-volver.png | 337 557 | `A7A9FA662B9068D144012D0B5978CF13C3092FC0EC580BC8F1EBE36BA7D9D1DA` |
| gt-qa-34-resumen-640x720.png | 252 961 | `159A40861810FC47BDB10093D30D33A65BC5EF6E7B30155BF4080EC8326352DD` |
| gt-qa-35-resumen-375x667.png | 122 114 | `F2B2100EE087EFB795C928DCA9EC839817EFAE4AB7BA274E3E37FFCAEF410ECF` |
| gt-qa-36-375-cinturon-scroll.png | 131 912 | `EF15B666B892F0C00808FFD9F8461FDBAC93AC64B31C324AF7F4EBEFFF418665` |
| gt-qa-37-paso19-llave-375x667.png | 185 124 | `71A8190B8EA4D6DBFFE4A9207DCA45DFD08F1F86133658C79A2B0148198A5C15` |
| gt-qa-38-paso19-llave-640x720.png | 341 693 | `2E3C6F56FFA664F5AA098BA58D85A462BB551B8583831B750BB07C6F6B9B8539` |
| gt-qa-39-paso21-llave-375x667.png | 182 641 | `AFEE162AD7F4731C7DD64BB4D1FF73456F88939983BBD28F090DABDD32E0DBE5` |
| gt-qa-40-completado-375x667.png | 104 882 | `38CF9CE40D04B903E3601FB7EDA652D07570E900E34C18E4B26FBCCF9BC2D946` |
| gt-qa-41-zoom200-proxy-640x360.png | 108 859 | `206A04F9DDD6647D36F81F6D0B80C56E9338D73376B84B558A0CE82C19AAEA9F` |
| gt-qa-42-ready-640x360.png | 155 040 | `E9B42FB13250AC9FD656E764884A7BA9459068897AEA374730EA58CC79A262E1` |
| gt-qa-43-paso1-640x360.png | 131 972 | `2741412CCA1E79B0D88EC6F63A9B17026061B7326ADF6218AA8E38FE7B726362` |
| gt-qa-44-completado-con-ayuda.png | 667 731 | `118A1BD3B1F8396E9EF09233F1B21AE324036F232A5BD26FC77EF5A4668E8316` |

**Capturas de Mavis (`visual/capturas-modo-juego-2026-12-17/`):** 60 PNG, 21 KB–1,22 MB, mtime 2026-12-17 19:51 → 2026-12-18 07:28. Muestras de hash: `perks-04-paso19-llave.png` 1 056 438 B `604ABBE66A32BC95…`; `perks-07-completado-final.png` 980 192 B `F58AD2A4443B36EC…`; `perks-08-parada-exhibicion-teclado.png` 948 375 B `4C909203CF270DA2…` (coincide con el tamaño y hash citados en la adenda del informe previo). **Vistas como imagen (3 de 60):** perks-04 (llave «Girar llave: arrancar / Motor parado» sobre el capó abierto, HUD íntegro; coherente con mi captura gt-qa-04 y con mi propio clic real), perks-07 (resumen 23/23 con 4 medallas, nota y exportar; coherente con gt-qa-06) y perks-08 (resumen con ángulo de cámara girado). **No revisadas una a una las 57 restantes**; por metadatos se observa que `perks-01-inicial.png` y `perks-02-exhibicion-3s.png` son idénticas (mismo SHA-256 `DCC62EA764FCE996…`, 1 003 129 B), lo que es coherente con el defecto de exhibición que Mavis documentó y corrigió después (`perks-05/06` sí difieren: `FC5CDA38…` vs `05D1D685…`); `fix6-01-completado.png` y `realismo3-04-completado.png` comparten hash (`02A625C4…`). No certifico el origen, la hora de captura ni el bundle usado en cada una de las 60.

**Previews (`packages/viewer-3d/preview-out/`):** 128 PNG (fiel 12, final 39, juego 22, piezas 31, taller 17, raíz 7), 61 hashes únicos (los duplicados corresponden a las 7 vistas base repetidas por carpeta y a copias entre `final/` y otras carpetas); dimensiones: 1300×800=2, 900×640=26, 1400×800=8, 1200×800=4, 1400×620=6, 1100×760=4, 1280×720=30, 1100×800=2, 1024×576=10, 1200×720=36. **Vistas como imagen (2 de 128):** `juego/juego-consumibles.png` (garrafa azul, caja con filtro, bandeja con junta y trapo en el suelo del puesto; coherente con la app) y `juego/juego-paso11-union-motor.png` (unión del filtro con llave dinamométrica en el vano; coherente con gt-qa-02). No revisadas una a una las 126 restantes; no he encontrado archivos obsoletos por nombre (no existe `fiel-motor-zoom.png` ni `gt86-*.png` en `fiel/`).

## 4. Hallazgos por severidad

**No se han encontrado hallazgos P0 ni P1.** Ningún dato crítico nuevo, ningún bloqueo fail-closed eludido, ningún error de dominio: todos los rechazos/aceptaciones vinieron del núcleo a través de la API (200/201) y la UI no presentó valores fuera de las specs verificadas (45 N·m y 14 N·m con fuente RM2098-ES en los pasos 11 y 15).

### P2-01 · El resumen, las medallas y los botones de exportar desaparecen tras salir a «Avanzado» y volver al modo juego
- **Condición que lo dispara:** sesión completada → ☰ → «Avanzado (formulario e información técnica)» → «Volver al modo juego» sin recargar la página.
- **Impacto observado:** `#juego-resumen` queda con `hidden=true` (rect 0×0; botones con ancho 0) y la tarjeta muestra solo «TRABAJO COMPLETADO · Puedes exportar el informe desde ☰ o abrir una sesión nueva. · Abrir sesión nueva»: se pierden de vista el resumen 23/23, las medallas, la nota «no es una nota oficial» y los botones de exportar del resumen. Se conserva el acceso por el menú ☰ y se recupera recargando (la sesión se reanuda completada). No afecta a la corrección del procedimiento ni a la seguridad; es fricción de UX y un caso límite no cubierto (P2 · Menor). No ocurría en los tres recorridos sin salir a «Avanzado» (completar, recargar, abrir sesión nueva).
- **Evidencia reproducible:**
  - Reproducción aislada a 640×720: recargar con sesión completada → `resumenHidden: false` (captura gt-qa-32, con resumen visible); ☰ → «Avanzado» → `body[data-modo="clasico"]` y `resumenHidden: true`; «Volver al modo juego» → `modo "juego"`, `estado "completed"`, `resumenHidden: true`, `resumenRect [0,0,0,0]`, botones medidos [0,0], texto de la tarjeta sin resumen (captura gt-qa-33).
  - Causa en código: al salir al modo clásico, `renderJuego()` oculta `#juego-resumen` (`apps/desktop/public/app.js:3877`); al volver, `renderJuegoResumen()` sale antes de tiempo cuando la firma no ha cambiado (`app.js:3346-3351`) sin volver a poner `el.hidden = false` (que solo está en la rama de reconstrucción, `app.js:3352`). La firma `data-firma` del resumen es la misma antes y después.
  - Archivos/estructura implicados: `apps/desktop/public/index.html:274`; `apps/desktop/public/app.js:3333-3405 y 3866-3880`.
- **Severidad:** P2 (Menor). Corresponde al desarrollador de escritorio/UX (`apps/desktop/public/app.js`), no a QA.

### P2-02 · A 640×360 (equivalente a zoom 200 % en ventana 1280×720) el panel tapa la barra superior y, al completar, el cinturón y la línea de seguridad quedan fuera de pantalla sin scroll
- **Condición que lo dispara:** ventana de 640×360 px CSS (en una ventana 1280×720 con zoom de navegador al 200 %) en modo juego, cuando la tarjeta inferior es alta: paso de verificación con condiciones (p. ej. paso 1, 6 condiciones) y estado completado. En estado `ready` y con la tarjeta corta (p. ej. paso 19, capturado a 640×720/375×667) no se observa.
- **Impacto observado:** con el paso 1 activo, el panel [8,11,624,242] cubre la barra superior: `elementFromPoint` en el centro de «Abrir capó», «Cámara», «?» (ayuda) y «☰» (menú) devuelve `P#juego-instruccion` (`hit:false` en los cuatro; captura gt-qa-43). Al completar, el panel [8,11,624,345] tapa igualmente la barra superior y el cinturón [8,362,624,12] y la línea de seguridad [8,379,624,32] quedan fuera del viewport (`inVp:false`); como `body` tiene `overflow:hidden` y `scrollHeight === clientHeight === 360`, no se pueden alcanzar con scroll (captura gt-qa-41). El resumen y sus botones de exportar sí quedan visibles. Impacto: un usuario con zoom 200 % en una ventana 720p no puede abrir el menú ☰, la ayuda ni la cámara durante los pasos con condiciones, ni ver el cinturón/la línea de seguridad al completar (fricción de accesibilidad y caso límite no cubierto; no impide completar el flujo porque las condiciones y «Comprobar» sí se ven). P2 · Menor.
- **Evidencia reproducible:** mediciones de la tabla de la sección E (filas 640×360); capturas gt-qa-41 (completado), gt-qa-42 (`ready`, donde todo es accesible) y gt-qa-43 (paso 1, barra superior tapada). Reglas CSS relevantes: `apps/desktop/public/juego.css:321` (`.juego-bottom`), `:337` (`.juego-panel`), `:756-759` (`@media (max-height: 640px)`: solo reduce relleno y tamaño de instrucción) y `:969-975` (`.juego-contacto` en anchos ≤720 px). A 375×667 y 640×720 no se reproduce: el problema es de altura disponible combinada con tarjeta alta.
- **Severidad:** P2 (Menor). Propiedad: `workshop-ux-3d` (`apps/desktop/public/juego.css`).

### P3-01 (observación, no defecto) · La exhibición se reactiva al volver al modo juego con la sesión aún completada
- **Condición:** completado → «Avanzado» (se detiene: gt-qa-27/28 idénticas) → «Volver al modo juego» (gt-qa-29/30 distintas).
- **Impacto:** ninguno de seguridad; es coherente con el contrato «al completar se pide setShowcase(true)» y con que la app reenvía la petición porque `showcaseSent` se limpió al salir. Puede sorprender al usuario que vuelve; si se prefiere, bastaría no reactivarla hasta una nueva acción. Severidad P3 (observación).

### P3-02 (observación) · Contraste de la etiqueta «TOYOTA GT86» en el peor caso teórico
- **Condición:** etiqueta `.juego-pack` (12,48 px, `rgb(163,176,191)`) sobre `.juego-top-left` (`rgba(11,15,20,0.78)` + `blur(4px)`) si la escena detrás fuera blanca pura (`4,45:1`, justo por debajo de 4,5:1 AA para texto normal). Con la escena oscura real del taller, ~8,9:1; el resto de textos principales supera 5,96:1 incluso sobre blanco puro. Sin impacto práctico observado; si se quiere margen, subir la opacidad del fondo o aclarar el color. Severidad P3 (mejora).

### Observaciones sin hallazgo
- **`/favicon.ico` 404:** único error de consola; benigno (confirmado que no afecta a la app).
- **`perks-01` = `perks-02`:** capturas históricas idénticas que corresponden a un estado previo a la corrección de la exhibición que Mavis ya documentó; no es un defecto actual (mi verificación en vivo muestra giro y parada correctos).
- **Modo examen:** la UI no ofrece flujo para crearlo; la API sí lo admite. No es un defecto nuevo (ya constaba como observación informativa en el informe previo); permanece como no verificado extremo a extremo.

## 5. Reservas: qué queda levantado y qué permanece

**Quedan levantadas (verificado de forma independiente en navegador real por QA):**
1. Carga en Chromium con WebGL, sin errores de consola salvo el 404 benigno de favicon, y sin velo de carga residual.
2. Sesión GT86 de extremo a extremo en modo juego: 23/23 en tres recorridos a 1280×720 y uno a 375×667, con clics reales en hotspots, condiciones y llave; consumibles visibles en el paso 16 (garrafa azul; captura gt-qa-03); chips de par verificados (45 N·m y 14 N·m, RM2098-ES).
3. Clic real en `#juego-contacto` en los pasos 19 y 21 (`elementFromPoint` dentro del botón; avance 19→20 y 21→22; testigos «Motor parado» y «Motor en marcha»); además activación por teclado (Tab + Enter) en el paso 19.
4. Aspecto real de la llave y del resumen a 1280×720, 640×720 y 375×667 (capturas gt-qa-04/05/06/34/35/37/39/40/44) y funcionamiento de los botones de exportar y «Abrir sesión nueva»; medallas derivadas de datos reales (4 con 0 ayuda; 3 y «Consultas de ayuda: 1» con una ayuda real).
5. Modo exhibición: gira al completar y al recargar completada; se detiene con rueda, con arrastre de puntero y con `ArrowRight` con el lienzo enfocado (dos capturas idénticas byte a byte en cada caso); no se activa con `prefers-reduced-motion: reduce` emulado; se desactiva al abrir sesión nueva y al salir a «Avanzado».
6. Anchos <720 px: 640×720 y 375×667 sin desbordamiento horizontal, resumen legible, cinturón con scroll interno operativo, llave visible y pulsable, exportación operativa.
7. Accesibilidad verificable en headless: árboles de accesibilidad en paso 1, llave, resumen, menú y ayuda; nombres accesibles; regiones vivas y roles; `aria-valuenow` 0→23; orden de tabulación real; foco visible (anillo de 3 px) incluida la llave; contraste desde estilos computados.
8. fps medidos en este equipo (144 fps, 6,94 ms medios) y renderer identificado (no software).

**Permanecen (no verificables en este entorno o fuera de alcance):**
1. **Lector de pantalla real** (NVDA/Narrator/VoiceOver): solo se verificó el árbol de accesibilidad del navegador; falta prueba con locutor real.
2. **GPU integrada y otros equipos/navegadores:** la medición de fps resultó en una GPU discreta (AMD Radeon RX 9060 XT, ANGLE/D3D11) con este Chromium en este equipo; no se ha probado GPU integrada, portátiles, ni Firefox/WebKit/macOS.
3. **Zoom 200 % nativo del navegador:** se usó el proxy de viewport 640×360 (que además destapó P2-02); no se probó el zoom real con `devicePixelRatio` cambiado ni la UI del navegador.
4. **Modo examen extremo a extremo en la UI:** no hay control para iniciarlo; solo se comprobó el contrato por API (`mode: "exam"` aceptado) y la rama de presentación por lectura/prueba unitaria previa.
5. **Revisión exhaustiva de capturas:** inspeccionadas 15 de 44 propias, 3 de 60 de Mavis y 2 de 128 de `preview-out/`; el resto solo por metadatos/hash. No se certifica origen ni hora de las capturas de Mavis.
6. **Criterios humanos de la puerta G1 (1 y 5), comentario cosmético de `workshop.js:77-79` y reservas de publicación del pack:** siguen fuera del alcance de esta re-auditoría (sin cambios).

## 6. Veredicto

**PARTIAL** — **PASS técnico y de seguridad** con **0 P0, 0 P1** y **2 P2 abiertos** de presentación/accesibilidad (P2-01: el resumen y las medallas desaparecen al volver de «Avanzado» al modo juego; P2-02: a 640×360, proxy de zoom 200 % en 1280×720, el panel tapa la barra superior en pasos con condiciones y al completar el cinturón y la línea de seguridad quedan recortados sin scroll) más 2 observaciones P3 no bloqueantes. La reserva de navegador del informe previo queda **sustancialmente levantada** con evidencia independiente: la sesión GT86 se completa 23/23 con clics reales, la llave responde a clic y teclado sin interceptación, el modo exhibición gira y se detiene con rueda/arrastre/teclado, no se activa con movimiento reducido y se desactiva al abrir sesión nueva o salir del modo juego, y el resumen con medallas funciona con datos reales. El veredicto no es PASS porque la propia verificación en navegador ha destapado dos defectos reales de presentación/accesibilidad (ambos P2, sin impacto en la seguridad del procedimiento ni en el fail-closed, y con ruta de acceso alternativa o recarga); corregidos P2-01 y P2-02 y re-verificados, el veredicto podría pasar a **PASS con reserva** manteniendo las reservas 1–5 de la sección 5 (lector de pantalla real, GPU integrada/otros navegadores, zoom 200 % nativo, modo examen e2e en la UI y revisión exhaustiva de capturas).

> Nota de trazabilidad: este informe es nuevo y no modifica el anterior (`33FD8B51…`); su propio SHA-256 y tamaño se indican en la respuesta de entrega, no aquí.

---

## Adenda de re-verificación limitada (2026-12-18, ~08:43–08:58 CET)

- **Motivo y alcance:** re-verificación independiente y limitada de las correcciones de **P2-01** y **P2-02** emitidas en este informe, entregadas después por `workshop-ux-3d` (solo `apps/desktop/`), más comprobación de regresión de los flujos ya verificados. No se ha editado el entregable; esta adenda es el único cambio y se añade al final del mismo informe. El informe previo (`33FD8B51…`) no se toca.
- **Herramienta:** Playwright MCP (Chromium headless, mismo perfil y servidor `http://localhost:4173/?pack=toyota-gt86-zn6`) con clics, rueda y teclado reales (`page.locator().click()`, `page.mouse`, `page.keyboard`), más PowerShell (`Get-FileHash`, `Get-ChildItem`) y las suites npm. La sesión `localStorage` del perfil del MCP tenía una sesión en curso del paso 2/23; se abrió sesión nueva desde la UI para el recorrido.

### 1. Integridad y pruebas (comprobado de nuevo, de forma independiente)

| Comprobación | Resultado observado |
|---|---|
| Bundle `packages/viewer-3d/demo/viewer-3d.bundle.js` | SHA-256 `3A02E3AAC21A61B1F26BF87C1CDF6A54E96F8FB29B7A933A1646AD663EBB51ED`, 581 598 bytes → idéntico |
| Packs (`npm run validate:packs`) | exit 0; 0 errores / 0 avisos; BRZ `pack_hash 37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190` (7 fuentes, 24 specs, 22 estados, 9 piezas, 5 herramientas, 1 consumible, 24 pasos, 1 asset); GT86 `pack_hash db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28` (20 fuentes, 25 specs, 27 estados, 9 piezas, 11 herramientas, 3 consumibles, 23 pasos, 1 asset, 4 aproximaciones de identificación) |
| Este informe antes de la adenda | SHA-256 `64C17082D33FB57097C4003AE45985CC397A7C9545F59E64E6256F0296FA133A`, 45 735 bytes, mtime 08:28:39 → sin cambios |
| Informe anterior `docs/reviews/2026-12-18-reauditoria-cierre-v08-nucleo-taller-e9-perks.md` | SHA-256 `33FD8B5155FF979288C6BC8DB127A8A135604EA4A9720A8CA2670C9ABF00E472` → sin cambios |
| Archivos del workspace con mtime posterior a las 08:28:40 (excluido `preview-out/`, 0 cambios) | **Solo** `apps/desktop/public/app.js` (202 288 B, 08:35:16), `apps/desktop/public/juego.css` (26 198 B, 08:35:17) y `apps/desktop/test/juego.test.ts` (140 495 B, 08:35:44) |
| `node --test apps/desktop/test/juego.test.ts` | **28/28** pass, 0 fail, exit 0 |
| `npm run test:ui` | **81/81** pass, 0 fail, exit 0 |
| `npm test` | **420/420** pass, 0 fail, exit 0 |
| Repositorio | No hay Git inicializado: no existe diff textual contra la versión auditada; la revisión de las pruebas es lógica (siguiente párrafo) |

**Revisión lógica de las pruebas nuevas (`apps/desktop/test/juego.test.ts`):**

- **P2-01 (`juego.test.ts:2073` y ss.):** recorre 23 pasos con la API real en proceso, sale por `#juego-btn-menu` → `#juego-btn-avanzado` (comprueba `data-modo="clasico"`, `resumen.hidden === true` y firma conservada), vuelve con `#btn-volver-juego` y asserta `hidden === false`, misma `data-firma`, **mismo primer hijo** (no reconstrucción de la región viva), mismas medallas, mismos botones, texto «Pasos completados: 23/23» y «no es una nota oficial», exportación Markdown (blob) y que «Abrir sesión nueva» sí lo oculta. Cubre el defecto real y su mecanismo.
- **P2-02 (`juego.test.ts:1611-1645`):** lee `juego.css` y comprueba por expresión regular `--juego-hud-alto: 0rem` por defecto, `max-height: calc(100vh - var(--juego-hud-alto) - 1.2rem)` en `.juego-bottom`, `flex: 0 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain` en `.juego-panel`, `flex: 0 0 auto` en cinturón y seguridad, `z-index ≥ 3` en `.juego-top`, las consultas `(max-height: 560px) and (max-width: 720px)` → `6rem` y `(max-height: 640px) and (max-width: 480px)` → `9rem`, y que ninguna consulta `max-height` alcanza 667 ni 720 px. Es una aserción sobre el **texto de las reglas CSS**, no sobre el layout renderizado: guarda el mecanismo frente a borrados, pero no detectaría una regla posterior que anulase el efecto; la comprobación de geometría real es esta verificación en navegador (observación P3-03 abajo).
- **Sin debilitar pruebas existentes:** 28 llamadas `test(` en el archivo; 0 coincidencias de `.skip`, `.only` o `todo:`; las dos pruebas nuevas son adicionales y las 26 restantes siguen pasando.

### 2. P2-01 — **CERRADO** (verificado en vivo con clics reales)

Recorrido nuevo a 1280×720 con clics reales: Empezar → paso 1 (6 condiciones + «Comprobar») → hotspots `apoyo_del_der`, `tapa_llenado`, `tapon_vaciado`×4, `filtro_aceite`×3, `union_filtro`×4, `tapa_llenado`×2, `apoyo_del_der` → `#juego-contacto` → `carter` → `#juego-contacto` → `varilla_nivel` → paso 23 (1 condición + «Comprobar») → **Completado 23/23**, estado `completed`. Después, ☰ → «Avanzado (formulario e información técnica)» → «Volver al modo juego», sin recargar (`page.url()` sin cambios):

| Momento | `body[data-modo]` | `#juego-resumen` | Rect del resumen | `data-firma` | Medallas | Botones del resumen |
|---|---|---|---|---|---|---|
| A. Completado antes de salir | `juego` | `hidden=false`, visible | `[25,343,454,255]` | `{"total":23,"done":23,"skipped":0,"rejected":0,"blocked":0,"failed":0,"help":0,"exam":false,"mode":"learn","badges":[completa,sin-rechazos,sin-omitir,sin-ayuda]}` (293 car.) | 4: `completa`, `sin-rechazos`, `sin-omitir`, `sin-ayuda` | Markdown `[25,560,235,38]` `hit:true`; JSON `[266,560,203,38]` `hit:true`; `disabled=false` |
| B. Tras «Avanzado» | `clasico` | `hidden=true`, rect `[0,0,0,0]` | — | idéntica | (en DOM) | rect `[0,0,0,0]` |
| C. Tras «Volver al modo juego» | `juego` (estado `completed`) | `hidden=false`, visible, **mismo nodo** (`firstElementChild` === nodo marcado en A) | `[25,343,454,255]` (idéntico) | idéntica | 4, mismas | Markdown `[25,560,235,38]` `hit:true`; JSON `[266,560,203,38]` `hit:true`; `disabled=false` |

- Texto del resumen en C: «Resumen de la sesión · Pasos completados: 23/23 · Pasos omitidos: 0 · Rechazos del núcleo: 0 · Consultas de ayuda: 0 · Sesión completa · Sin rechazos · Sin omitir pasos · Sin ayuda · Resumen de presentación (logros lúdicos): no es una nota oficial ni se guarda entre sesiones. · Exportar informe (Markdown) · Exportar checklist (JSON)». Se conserva todo íntegro y la región viva no se reconstruye (mismo nodo y misma firma).
- Clic real en «Exportar informe (Markdown)» del resumen tras volver → descarga `garagetwin-sesion-maint.oil_and_filter.md` y pista «Informe exportado: garagetwin-sesion-maint.oil_and_filter.md.».
- **Sesión nueva oculta el resumen:** tras ☰ → «Abrir sesión nueva» (comprobado a 1280×720 y a 640×360): estado `ready`, `#juego-resumen` `hidden=true`, `data-firma="oculto"`, rect `[0,0,0,0]`.
- Corresponde al cambio en `apps/desktop/public/app.js:3346-3357` (rama de firma igual: `el.hidden = false` y re-registro de objetivos de foco sin reconstruir). Nota neutral: tras volver, el foco de teclado queda en `BODY` (el botón pulsado «Volver al modo juego» se oculta al salir de la vista clásica); no es defecto.

### 3. P2-02 — **CERRADO** (verificado en vivo a 640×360 y sin regresión en los tamaños de referencia)

**(a) 640×360, paso 1/23 «Prepara el vehículo» (6 condiciones):**

- HUD superior `.juego-top` `[8,8,624,88]` (2 filas), `z-index: 3`; `--juego-hud-alto: 6rem`. Botones: Capó `[360,57,97,38]`, Cámara `[464,57,78,38]`, «?» `[549,57,38,38]`, ☰ `[594,57,38,38]`: `elementFromPoint` en el centro → **`hit:true` en los cuatro**.
- Panel `.juego-panel` `[8,107,624,144]`; intersección panel×barra superior = **0 px²**; `.juego-bottom` `max-height: 244.8px`. `scrollHeight 240 > clientHeight 142`, `overflow-y: auto`, `flex: 0 1 auto`, `min-height: 0`.
- En `scrollTop 0`: 3 condiciones visibles y `hit:true`; las otras 3 y «Comprobar» quedan bajo el borde interior del panel (`hit:false`, el punto lo ocupa el lienzo). **Rueda real sobre el panel: `scrollTop 0 → 98`**; tras ella, las 6 condiciones y «Comprobar» `[20,178,116,37]` son `hit:true`.
- **Clic real de ratón** (coordenadas) en las 6 condiciones → las 6 con `aria-pressed="true"`; tras el re-render y nueva rueda (`scrollTop 70`), «Comprobar» `[20,178,116,37]` `hit:true` y **clic real → Paso 2/23 «Coloca gato y soportes»**, pista «Hecho.».
- Cinturón `.juego-cinturon-wrap` `[8,256,624,54]` dentro del viewport (`inVp:true`; carril `scrollWidth 1283 > clientWidth 426`, `overflow-x:auto`); línea de seguridad `.juego-seguridad` `[8,316,624,36]` `inVp:true`. Sin desbordamiento horizontal (640 = 640) ni vertical de página (360 = 360). Captura gt-qa-46.

**(b) 640×360, sesión completada:**

- Barra superior `[8,8,624,88]`: los 4 botones `hit:true`; intersección panel×barra = **0 px²**; `--juego-hud-alto: 6rem`.
- Panel `[8,107,624,144]` (antes `[8,11,624,345]`): `scrollHeight 343 > clientHeight 142`, `overflow-y: auto`, `overscroll-behavior: contain`.
- Cinturón `[8,256,624,54]` `inVp:true` y seguridad `[8,316,624,36]` `inVp:true` (antes fuera del viewport: `[8,362,…]` y `[8,379,…]`).
- Resumen visible (`hidden=false`, rect `[20,236,600,207]`, 23/23, 4 medallas). En `scrollTop 0` los botones de exportar están en y=406 (fuera del área visible del panel, `hit:false`); **rueda real sobre el panel: `scrollTop 0 → 201`**; botones Markdown `[20,205,235,37]` y JSON `[261,205,203,37]` con **`hit:true`**; **clic real en JSON** → descarga `garagetwin-sesion-maint.oil_and_filter.json` y pista «Informe exportado: garagetwin-sesion-maint.oil_and_filter.json.».
- Botón «Abrir sesión nueva» del panel `[20,191,158,37]` `hit:true` en `scrollTop 0`; usado para abrir sesión nueva (resumen oculto, `data-firma="oculto"`).

**(c) Regresión en los tamaños de referencia (misma sesión completada, mediciones tras redimensionar):**

| Viewport | `--juego-hud-alto` | Desbord. horizontal | Panel | Resumen | Botones MD / JSON | Cinturón | Seguridad |
|---|---|---|---|---|---|---|---|
| 1280×720 | `0rem` | no (1280 = 1280) | `[12,209,480,401]`, `399 = 399` (sin scroll interno) | `[25,343,454,255]`, 4 medallas | `[25,560,235,38]` / `[266,560,203,38]`, `hit:true` | wrap `[12,615,1256,54]` `inVp`; carril 1283 > 1058 | `[12,675,1256,36]` `inVp` |
| 640×720 | `0rem` | no (640 = 640) | `[8,264,624,347]`, `345 = 345` | `[19,395,601,207]` (idéntico al informe) | `[19,565,235,37]` / `[260,565,203,37]`, `hit:true` (idénticos) | wrap `[8,616,624,54]` `inVp`; carril 1283 > 426 (idéntico) | `[8,676,624,36]` `inVp` |
| 375×667 | `0rem` | no (375 = 375) | `[8,85,359,473]`, `471 = 471` | `[19,253,336,296]` (idéntico) | `[19,470,235,37]` / `[19,512,203,37]`, `hit:true` (idénticos) | wrap `[8,563,359,54]` `inVp`; carril 1283 > 161 (idéntico) | `[8,623,359,36]` `inVp` |

Las medidas de 640×720, 375×667 y 1280×720 coinciden con las del informe: las consultas `@media` nuevas no alcanzan 667/720 px de alto y el resto de reglas no altera esos tamaños. Capturas propias nuevas (fuera del repositorio): `C:\Users\usuario\gt-qa-45-menu-640x360.png` (SHA-256 `7AB7128F…`) y `C:\Users\usuario\gt-qa-46-paso1-640x360.png` (`402158B7…`).

### 4. Hallazgo nuevo observado en esta re-verificación (no constaba antes; no es regresión del parche)

#### P2-03 · El menú ☰ no cabe en ventanas bajas y, al abrirse en anchos ≤ 720 px, tapa el propio botón ☰ (no se cierra pulsándolo de nuevo)

- **Condición que lo dispara:** en modo juego, pulsar ☰. A 640×360 el menú queda cortado por el borde inferior; a 375×667 y 640×720 cabe entero pero cubre el botón ☰.
- **Impacto observado:**
  - **640×360:** `.juego-menu` mide `[12,58,616,571]` (fondo en y=629), `scrollHeight 569 = clientHeight 569`, `overflow-y: visible`, `max-height: none`; `document.documentElement.scrollHeight 360 = clientHeight 360` y `body{overflow:hidden}` → sin scroll. Quedan **fuera del viewport**: «Abortar sesión» `[21,384,598,44]`, «Avanzado (formulario e información técnica)» `[21,432,…]`, «Ver modelo técnico (respaldo)» `[21,480,…]`, «Ver esquema 2D (respaldo)» `[21,528,…]` y «Volver al modelo fiel» `[21,576,…]`; «Abrir sesión nueva» `[21,336,…]` queda recortado por abajo (solo 24 px visibles, su centro y=358 sí es pulsable: se usó con éxito). Rueda real sobre el menú: `menuScrollTop 0`, `window.scrollY 0`. `locator('#juego-btn-avanzado').click()` y `locator('#juego-btn-abortar').click()`: timeout (no accionables). Clic real en ☰ para cerrar: interceptado por `LABEL.juego-menu-label` del propio menú (el menú empieza en y=58; ☰ ocupa `[594,57,38,38]`); `Escape` no lo cierra; clic fuera (120,30) tampoco. Únicas salidas con ratón: elegir una de las opciones visibles (el select de pack, «Información y avisos», «Comprobar replay», «Exportar…», «Abrir sesión nueva») o recargar.
  - **375×667 y 640×720:** todas las opciones del menú están dentro del viewport y con `hit:true`, pero el menú tapa ☰: `elementFromPoint` en el centro de ☰ devuelve `SELECT#juego-pack-select` (375×667) y `LABEL.juego-menu-label` (640×720); el clic real en ☰ para cerrar falla (timeout). Se cierra eligiendo cualquier opción (comprobado con «Información y avisos»: abre el panel lateral y cierra el menú) o recargando.
  - **640×480 (intermedio):** quedan fuera «Ver modelo técnico (respaldo)», «Ver esquema 2D (respaldo)» y «Volver al modelo fiel»; también tapa ☰.
  - **1280×720:** sin problema: el menú no tapa ☰ (`elementFromPoint` = `BUTTON#juego-btn-menu`) y el clic de cierre funciona.
  - No afecta al procedimiento ni al fail-closed (la sesión se completa y la barra superior, el panel y el cinturón funcionan); el impacto es de accesibilidad: a 640×360 no se puede llegar desde la UI a «Avanzado» (vista clásica/respaldo), «Abortar sesión», las vistas de respaldo ni «Volver al modelo fiel»; a 375×667 y 640×720 el menú no se descarta con ☰ ni con Escape (hay que elegir una opción).
- **Causa en código:** `.juego-menu` (`apps/desktop/public/juego.css`: `position:absolute; top:3.6rem; right:0.75rem; min-width:16rem; max-width: calc(100vw - 1.5rem)`, sin `max-height` ni `overflow-y`) presupone barra superior de una fila y no se ajusta cuando a ≤720 px envuelve a 2–3 filas (la barra sí queda ahora por encima del panel gracias a `z-index:3`, pero el menú, con `z-index:25`, la solapa). En `apps/desktop/public/app.js` el único cierre sin acción es `onClick("juego-btn-menu", …)` (toggle); no hay cierre por `Escape` ni por clic fuera.
- **Evidencia reproducible:** mediciones anteriores y captura `C:\Users\usuario\gt-qa-45-menu-640x360.png` (SHA-256 `7AB7128FA2672DB92D34ECC86B9EB4C5CF2F21A3852B35927619332A8F9D13FC`, 640×360: menú abierto sobre el paso 2/23, barra superior tapada y última opción visible «Abrir sesión nueva» cortada por el borde inferior).
- **Alcance y antigüedad:** es **preexistente** (el CSS del menú no cambió con la corrección y su geometría era la misma antes); **no es una regresión del parche de P2-02**, pero a 640×360 solo ahora es observable porque la corrección devolvió el acceso a ☰. No constaba en este informe ni en los previos.
- **Severidad:** **P2 (Menor)** — fricción de accesibilidad real en el mismo escenario de zoom 200 % (640×360) y en los anchos estrechos que el informe certificó como usables; sin impacto en la corrección del procedimiento ni en el fail-closed, con ruta alternativa (elegir opción o recargar; a 640×360, ampliar ventana/reducir zoom para las opciones cortadas). Propiedad: `workshop-ux-3d` (`apps/desktop/public/juego.css` y, si se añade cierre por `Escape`/clic fuera, `apps/desktop/public/app.js`).

### 5. Observaciones P3 (no bloqueantes)

- **P3-01** (la exhibición se reactiva al volver al modo juego con la sesión completada): sin cambios en el código de exhibición; sigue como observación.
- **P3-02** (contraste teórico de la etiqueta «TOYOTA GT86» sobre blanco puro): sin cambios de color; sigue como observación.
- **P3-03 (nueva, sobre pruebas):** la prueba de regresión de P2-02 es una aserción sobre el texto de las reglas CSS, no sobre el layout renderizado; protege el mecanismo pero no la geometría real. Se recomienda acompañarla de una prueba de layout (o mantener esta verificación en navegador) si se quiere cubrir regresiones por reglas posteriores.
- Sin otros cambios de comportamiento observados en los flujos re-medidos. El 404 de `/favicon.ico` no se re-revisó en esta sesión limitada (ya constaba como benigno).

### 6. Veredicto actualizado

**PARTIAL** — **PASS técnico y de seguridad** (0 P0, 0 P1; sin fallo de bloqueo fail-closed ni de datos), con **P2-01 CERRADO** y **P2-02 CERRADO** con evidencia independiente en navegador real, y **1 P2 nuevo abierto (P2-03)**: el menú ☰ no cabe a 640×360 (5 opciones inalcanzables, incluidas «Avanzado» y «Abortar sesión») y a 375×667/640×720 tapa el propio botón ☰ sin cierre por Escape ni por clic fuera. P2-03 es preexistente y no causado por la corrección, pero impide emitir «PASS con reserva» conforme al criterio de esta re-verificación («ambos P2 cerrados y sin defectos nuevos»). Corregido P2-03 (menú con `max-height`/`overflow-y:auto`, situado por debajo de la barra real y con cierre por `Escape`/clic fuera) y re-verificado, procede **PASS con reserva**.

**Reservas que permanecen (sin cambios respecto a la sección 5, más una añadida):**

1. Lector de pantalla real (NVDA/Narrator/VoiceOver): solo se verificó el árbol de accesibilidad del navegador; falta prueba con locutor real.
2. GPU integrada y otros equipos/navegadores: la medición de fps correspondió a una GPU discreta (AMD Radeon RX 9060 XT, ANGLE/D3D11); no se ha probado GPU integrada, portátiles ni Firefox/WebKit/macOS.
3. Zoom 200 % nativo del navegador: se usó el proxy de viewport 640×360; no se probó el zoom real.
4. Modo examen extremo a extremo en la UI: no hay control para iniciarlo; solo contrato por API y prueba unitaria.
5. Revisión exhaustiva de capturas y certificación de las de Mavis: sin cambios (en esta adenda solo se han inspeccionado las dos capturas propias citadas).
6. Criterios humanos de la puerta G1 (1 y 5), comentario cosmético de `workshop.js:77-79` y reservas de publicación del pack: fuera del alcance.
7. **Nueva:** el menú se midió a 375×667, 640×480, 640×360, 640×720 y 1280×720; no se barró todo ancho/altura intermedio (p. ej. 500–720 px de ancho con altura > 640 px), donde el mismo acoplamiento barra/menú puede variar.

### 7. Qué queda sin verificar y qué se necesita

- **P2-03 corregido:** requiere nueva entrega de `workshop-ux-3d` y re-verificación de geometría/foco en 640×360, 375×667, 640×720 y 1280×720, comprobando que el menú cabe o tiene scroll interno, no tapa ☰ y se cierra con ☰, `Escape` y clic fuera.
- Reservas 1–6: siguen necesitando lector de pantalla real, GPU integrada/otros equipos y navegadores, zoom 200 % nativo, flujo de examen en UI, revisión exhaustiva de capturas y decisión humana para G1/publicación.
- Integridad posterior a esta adenda: solo cambia este informe; bundle, packs y los tres archivos de `apps/desktop/` no se modificaron durante la re-verificación.


---

## Adenda de re-verificación limitada — corrección de P2-03 (2026-12-18, ~09:14–09:26 CET)

- **Auditor:** Verificador de Seguridad y Calidad (`qa-safety-verifier`), independiente. No he editado código, packs ni otros documentos; el único cambio es esta adenda al final de este mismo informe.
- **Fecha y hora:** 2026-12-18, entre ~09:14 y ~09:26 CET (reloj local). Navegador: Chromium headless vía Playwright MCP (perfil compartido con las pruebas previas; al inicio tenía una sesión en curso en el paso 2/23), sobre `http://localhost:4173/?pack=toyota-gt86-zn6`. Interacción real: `page.mouse.click` sobre el centro del control (verificando antes `elementFromPoint`), `page.mouse.wheel` con el puntero sobre el menú o el panel, y `page.keyboard.press('Escape')`.
- **Motivo:** re-verificar la corrección de P2-03 entregada por `workshop-ux-3d` (solo `apps/desktop/`) y confirmar que P2-01 y P2-02 siguen cerrados, sin editar el entregable.

### 1. Integridad y pruebas (comprobado de nuevo, de forma independiente)

| Elemento | Estado observado | Resultado |
|---|---|---|
| `packages/viewer-3d/demo/viewer-3d.bundle.js` | SHA-256 `3A02E3AAC21A61B1F26BF87C1CDF6A54E96F8FB29B7A933A1646AD663EBB51ED`, 581 598 bytes, mtime 00:45:08 | Intacto (idéntico al informe) |
| `docs/reviews/2026-12-18-reauditoria-cierre-v08-nucleo-taller-e9-perks.md` | SHA-256 `33FD8B5155FF979288C6BC8DB127A8A135604EA4A9720A8CA2670C9ABF00E472`, 34 181 bytes, mtime 07:35:57 | Intacto |
| Este informe antes de esta adenda | 65 097 bytes, mtime 08:59:33; su SHA-256 coincidía con el estado de partida (hash omitido aquí por la regla de no citar el hash propio del informe) | Sin cambios hasta añadir esta adenda |
| Archivos del workspace con mtime posterior a las 08:59 | Solo `apps/desktop/public/juego.css` (09:04:48, `3A249D80…`, 27 711 bytes), `apps/desktop/public/app.js` (09:05:19, `DBCC528E…`, 205 610 bytes) y `apps/desktop/test/juego.test.ts` (09:07:27, `FB5DBF81…`, 147 708 bytes). Re-comprobados a las 09:25: hashes y mtime sin cambios; ningún otro archivo modificado y ningún artefacto nuevo de Playwright en el workspace (las capturas se guardaron en `C:\Users\usuario\`, fuera del repositorio) | Correcto |
| `npm run validate:packs` | Exit 0. BRZ: VÁLIDO, errores=0, avisos=0, modo 2D, `pack_hash 37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`. GT86: VÁLIDO, errores=0, avisos=0, modo 2D, `pack_hash db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28` (20 fuentes, 25 specs, 27 estados, 9 piezas, 11 herramientas, 3 consumibles, 23 pasos, 1 asset, 4 aproximaciones) | Sin cambios |

Pruebas ejecutadas por mí (no solo reportadas por el agente):

| Comando | Resultado exacto |
|---|---|
| `node --test apps/desktop/test/juego.test.ts` | tests 30 · pass 30 · fail 0 · skipped 0 · todo 0 (~26,7 s) |
| `npm run test:ui` | tests 83 · pass 83 · fail 0 · skipped 0 · todo 0 (~27,1 s) |
| `npm test` | tests 422 · pass 422 · fail 0 · skipped 0 · todo 0 (~27,7 s) |

- **Cobertura y no debilitamiento de pruebas:** siguen presentes las pruebas de P2-02 (`apps/desktop/test/juego.test.ts:1622`), P2-01 (`juego.test.ts:2201`) y la de P2-01 de regresión visual; las nuevas de P2-03 están en `juego.test.ts:1658` (CSS: `top`/`max-height` con `--juego-menu-top`, `overflow-y:auto`, `box-sizing`, `overscroll-behavior`, `flex: 0 0 auto`, las tres consultas `@media` de respaldo y su orden, ninguna consulta que alcance 1280×720, presencia de `ajustarMenuJuego` y del listener de `resize`) y `juego.test.ts:1699` (DOM con shim: apertura, `aria-expanded`, cierre por `Escape` con foco en ☰, `Escape` con el menú cerrado, clic dentro sin cierre, ☰ como interruptor, clic fuera, inactividad en modo clásico, coherencia al volver y cierre al elegir opción). `juego.test.ts` no contiene `.skip`, `.only` ni `todo`; los únicos `t.skip` del ámbito son guardas condicionales preexistentes en `apps/desktop/test/ui-smoke.test.ts:977,981,1026,1169` que no se dispararon (0 skipped en la ejecución).
- **Limitación (P3, no bloqueante):** las pruebas nuevas de P2-03 validan el CSS como texto y la lógica de cierre con un shim DOM; no miden layout renderizado, por lo que no detectarían reglas posteriores que alteren la geometría. La geometría real queda cubierta por esta verificación en navegador.

### 2. P2-03 — **CERRADO** (verificado en vivo con clic, rueda y teclado reales)

Rects en px CSS `[x,y,ancho,alto]`; «barra» = `.juego-top`, «menú» = `#juego-menu`, «☰» = `#juego-btn-menu`. Estados: `ready` (sesión nueva), `in_progress` (pasos 1/23 y 2/23) y `completed` (23/23).

| Viewport (estado) | Barra | Menú | `--juego-menu-top` efectivo (inline) | `top` / `max-height` / `overflow-y` computados | Scroll interno: inicial→máx, `scrollHeight`, `clientHeight`, máx | `elementFromPoint` en ☰ | Cierre ☰ | Cierre `Escape` (foco) | Cierre clic fuera |
|---|---|---|---|---|---|---|---|---|---|
| 640×360 (paso 2/23) | `[8,8,624,88]` (fin y=96) | `[12,104,616,248]` (fin y=352) | 104 px (inline `--juego-menu-top: 104px`) | 104 px / 248 px / auto | 0→323, 569, 246, 323 | `BUTTON#juego-btn-menu` | Sí (`aria-expanded="false"`, foco en ☰) | Sí (foco en ☰) | Sí (punto (320,356)) |
| 640×480 (ready) | `[8,8,624,88]` | `[12,104,616,368]` (fin y=472) | 104 px (inline) | 104 px / 368 px / auto | 63→203, 569, 366, 203 | `BUTTON#juego-btn-menu` | Sí | Sí (foco en ☰) | Sí (320,477) |
| 640×720 (ready) | `[8,8,624,88]` | `[12,104,616,571]` (fin y=675) | 104 px (inline) | 104 px / 608 px / auto | 0, 569, 569, 0 (sin scroll) | `BUTTON#juego-btn-menu` | Sí | Sí (foco en ☰) | Sí (320,717) |
| 1280×720 (ready) | `[12,12,1256,38]` (fin y=50) | `[12,58,1256,571]` (fin y=629) | 3.6rem (sin inline) → 57.6 px | 57.6 px / 654.4 px / auto | 0, 569, 569, 0 (sin scroll) | `BUTTON#juego-btn-menu` | Sí | Sí (foco en ☰) | Sí (640,717) |
| 375×667 (ready) | `[8,8,359,106]` (fin y=114) | `[12,122,351,537]` (fin y=659) | 122 px (inline) | 122 px / 537 px / auto | 0→34, 569, 535, 34 | `BUTTON#juego-btn-menu` | Sí | Sí (foco en ☰) | Sí (187,664) |
| 375×667 (paso 1/23) | `[8,8,359,106]` | `[12,122,351,537]` (fin y=659) | 122 px (inline) | 122 px / 537 px / auto | 34, 569, 535, 34 | `BUTTON#juego-btn-menu` | Sí | Sí (foco en ☰) | Sí |
| 375×667 (paso 2/23) | `[8,8,359,119]` (fin y=127) | `[12,135,351,524]` (fin y=659) | 135 px (inline) | 135 px / 524 px / auto | 34→47, 569, 522, 47 | `BUTTON#juego-btn-menu` | Sí | Sí (foco en ☰) | Sí |

- **Común a todos los viewports:** `overflow-y:auto`, `overscroll-behavior:contain` y `box-sizing:border-box` computados; `window.scrollY` permaneció en 0 al rodar sobre el menú (sin scroll encadenado a la página); el menú empieza siempre por debajo del borde inferior real de la barra y ☰ queda siempre pulsable (el menú nunca lo solapa). En 1280×720 y 640×720 el menú cabe entero sin scroll interno (569 = 569): sin cambio visual respecto al valor por defecto (1280×720: `top 57.6 px`, `[12,58,1256,571]`, sin `style` inline; idéntico al informe original).
- **640×360, rueda real y opciones:** en `scrollTop 0` son visibles, dentro del menú y del viewport, y con `hitSelf`: el selector de pack, «Información y avisos», «Comprobar replay» y «Exportar informe (Markdown)». Una rueda real de 150 px llevó `scrollTop` a 150; al tope (323) son visibles, dentro del menú y del viewport, y con `hitSelf`: «Abortar sesión» `[21,107,598,44]`, «Avanzado (formulario e información técnica)» `[21,155,…]`, «Ver modelo técnico (respaldo)» `[21,203,…]`, «Ver esquema 2D (respaldo)» `[21,251,…]` y «Volver al modelo fiel» `[21,299,598,44]`; «Exportar checklist (JSON)» y «Abrir sesión nueva» quedan plenamente visibles a mitad de recorrido. Las **11 opciones** (select + 10 botones) son alcanzables con scroll interno; barra y ☰ siguen sin tapar en todo el recorrido (menú en y=104, barra hasta y=96). No se repitió el fallo de P2-03 (antes: menú `[12,58,616,571]`, sin scroll, cinco opciones fuera y ☰ tapado).
- **640×360, clics reales en las opciones:** «Volver al modelo fiel» → cierra el menú y muestra «Modelo fiel de nuevo…» con lienzo visible; «Ver esquema 2D (respaldo)» → «Esquema 2D de respaldo…» y canvas 3D oculto; «Ver modelo técnico (respaldo)» → «Modelo técnico de respaldo…»; «Volver al modelo fiel» → «Modelo fiel de nuevo…» y canvas visible otra vez; «Avanzado (formulario e información técnica)» → `body[data-modo="clasico"]` y `#juego.hidden=true`; «Volver al juego» (scroll real hasta `[20,158,416,44]`) → `data-modo="juego"`, `#juego.hidden=false`, menú oculto y `aria-expanded="false"`; «Abortar sesión» → `#juego[data-estado="aborted"]` y botón «Abortar sesión» deshabilitado; «Abrir sesión nueva» → `data-estado="ready"`, «Listo para empezar» y `#juego-btn-empezar` visible; un clic dentro del menú sobre la etiqueta «VEHÍCULO (PACK)» (sin control) no lo cierra (`hidden=false`, `aria-expanded="true"`).
- **Cierres:** ☰ funciona como interruptor en todos los viewports (abre con `aria-expanded="true"`; cierra con `aria-expanded="false"` y el foco en el botón). `Escape` cierra en todos los viewports y devuelve el foco a `BUTTON#juego-btn-menu` con `aria-expanded="false"`. El clic fuera (punto fuera del menú y de ☰) cierra en todos los viewports con `aria-expanded="false"`. En modo clásico los listeners no actúan (cubierto por la prueba unitaria; el menú y ☰ están ocultos con `#juego`).
- **375×667:** la barra real mide 106 px en `ready` y paso 1 (menú a 122 px) y **119 px en el paso 2** (menú a **135 px**): `ajustarMenuJuego()` sigue a la barra cuando cambia de filas; el respaldo CSS de `≤480 px` (10rem = 160 px) no se usa mientras `app.js` mide, y el menú termina en y=659 `≤ 667`. Las 11 opciones quedan a ≤47 px de scroll interno: con la rueda al tope se alcanzan todas (en el paso 2, con `scrollTop 34`, el selector de pack queda por encima y «Volver al modelo fiel» por debajo; tras rodar a 47, «Volver al modelo fiel» queda visible y con `hitSelf`). En `ready`/paso 1, en `scrollTop 0` son visibles 10 opciones y «Volver al modelo fiel» queda 34 px por debajo; tras rodar a 34, es visible y accionable.
- **640×480:** con el menú recién abierto (`scrollTop 63`) el selector de pack queda recortado por arriba y las tres últimas opciones por abajo; tras rueda real al tope (203), «Ver modelo técnico (respaldo)», «Ver esquema 2D (respaldo)» y «Volver al modelo fiel» quedan visibles, dentro del menú y del viewport, y con `hitSelf`; todas alcanzables.
- **1280×720:** las 11 opciones visibles y con `hitSelf`, sin scroll interno (569 = 569); cierres ☰/`Escape`/clic fuera correctos; sin regresión.
- **Causa verificada en código:** `apps/desktop/public/juego.css:282-308` (`.juego-menu` con `top: var(--juego-menu-top, 3.6rem)`, `max-height: calc(100vh - var(--juego-menu-top, 3.6rem) - 0.5rem)`, `overflow-y:auto`, `overscroll-behavior:contain`, `box-sizing:border-box` y `.juego-menu > * { flex: 0 0 auto }`); respaldos `@media` en `juego.css:311-319` (7rem / 6.75rem / 10rem), que no alcanzan 1280×720; `apps/desktop/public/app.js:4211-4223` (`ajustarMenuJuego()` mide `.juego-top` y fija `rect.bottom + 8` px inline en `#juego-menu` solo si `> 58` px), llamado al abrir desde `render()` (`app.js:4132-4136`) y al redimensionar (`app.js:4310`); cierre por `Escape` y clic fuera en `app.js:4316-4333` con guardas de `menuOpen` y `data-modo === "juego"` y `nodoDentro()` (`app.js:4226-4233`) para no cerrar con clics dentro del menú ni en ☰. Sin hallazgos nuevos P0/P1/P2 en P2-03.

### 3. P2-01 — **CERRADO** (sin regresión)

Sesión nueva completada 23/23 a 1280×720 con clics reales (todos con `hit:true` en el centro): Empezar `(73,579)` → paso 1 (6 condiciones + «Comprobar») → hotspots `apoyo_del_der`, `tapa_llenado`, `tapon_vaciado`×4, `filtro_aceite`, `union_filtro`×4, `filtro_aceite`×3, `tapa_llenado`×2, `apoyo_del_der`, `#juego-contacto`, `carter`, `#juego-contacto`, `varilla_nivel` → paso 23 (1 condición + «Comprobar») → `#juego[data-estado="completed"]`, «23 de 23 pasos resueltos · completado». Después ☰ → «Avanzado (formulario e información técnica)» (`hit:true`) → «Volver al juego» (clic real), sin recargar (`page.url()` sin cambios):

| Momento | `body[data-modo]` | `#juego-resumen` | Rect | Mismo nodo (marcador `__qa`) | `data-firma` | Medallas | Botones del resumen |
|---|---|---|---|---|---|---|---|
| A. Completado antes de salir | `juego` | visible | `[25,343,454,255]` | — | `{"total":23,"done":23,"skipped":0,"rejected":0,"blocked":0,"failed":0,"help":0,"exam":false,"mode":"learn",…4 badges}` | 4: `completa`, `sin-rechazos`, `sin-omitir`, `sin-ayuda` | Markdown `[25,560,235,38]` `hit:true`; JSON `[266,560,203,38]` `hit:true`; `disabled=false` |
| B. Tras «Avanzado» | `clasico` | `hidden=true`, rect `[0,0,0,0]` | — | sí (en DOM) | idéntica | (en DOM) | rect `[0,0,0,0]` |
| C. Tras «Volver al modo juego» | `juego` (`completed`) | visible | `[25,343,454,255]` (idéntico) | **sí** | idéntica | 4, mismas | Markdown `[25,560,235,38]` `hit:true`; JSON `[266,560,203,38]` `hit:true`; `disabled=false` |

- Texto en C: «RESUMEN DE LA SESIÓN · Pasos completados: 23/23 · Pasos omitidos: 0 · Rechazos del núcleo: 0 · Consultas de ayuda: 0 · Sesión completa · Sin rechazos · Sin omitir pasos · Sin ayuda · Resumen de presentación (logros lúdicos): no es una nota oficial ni se guarda entre sesiones. · Exportar informe (Markdown) · Exportar checklist (JSON)» (íntegro). El foco queda en `BODY` tras volver (mismo comportamiento neutro ya documentado). Los clics de hotspots y condiciones de toda la sesión no se vieron afectados por el listener global de clic (solo actúa con el menú abierto).

### 4. P2-02 — **CERRADO** (sin regresión)

**(a) 640×360, sesión completada:**
- Barra `[8,8,624,88]` (`z-index 3`, `--juego-hud-alto: 6rem`); botones Capó `[360,57,97,38]`, Cámara `[464,57,78,38]`, «?» `[549,57,38,38]` y ☰ `[594,57,38,38]`: `hit:true` en los cuatro. Intersección panel×barra = **0 px²**.
- Panel `[8,107,624,144]`; `overflow-y:auto`, `overscroll-behavior:contain`, `flex: 0 1 auto`, `min-height:0`; `scrollHeight 343 > clientHeight 142`, `scrollTop 0`; `.juego-bottom` `max-height: 244.8px`.
- Resumen visible (`hidden=false`, `[20,236,600,207]`, 4 medallas). En `scrollTop 0` los botones de exportar quedan en `[20,406,235,37]` y `[261,406,203,37]` (`hit:false`, fuera del área visible del panel); **rueda real sobre el panel: `scrollTop 0 → 201`**; tras ella, Markdown `[20,205,235,37]` y JSON `[261,205,203,37]` con **`hit:true`** (idénticos al informe previo).
- Cinturón `.juego-cinturon-wrap` `[8,256,624,54]` `inVp:true`; carril `#juego-cinturon` `[158,262,426,43]`, `scrollWidth 1283 > clientWidth 426`, `overflow-x:auto`; línea de seguridad `.juego-seguridad` `[8,316,624,36]` `inVp:true`. Sin desbordamiento de página (640=640, 360=360).

**(b) Tamaños de referencia (misma sesión completada, tras redimensionar):**

| Viewport | `--juego-hud-alto` | Panel (`scrollHeight = clientHeight`) | Resumen | Botones MD / JSON (`hit`) | Cinturón (wrap) | Carril del cinturón | Seguridad | Desborde |
|---|---|---|---|---|---|---|---|---|
| 1280×720 | `0rem` | `[12,209,480,401]` (399=399) | `[25,343,454,255]` | `[25,560,235,38]` / `[266,560,203,38]` `hit:true` | `[12,615,1256,54]` `inVp` | — | `[12,675,1256,36]` `inVp` | no (1280=1280) |
| 640×720 | `0rem` | `[8,264,624,347]` (345=345) | `[19,395,601,207]` | `[19,565,235,37]` / `[260,565,203,37]` `hit:true` | `[8,616,624,54]` `inVp` | — | `[8,676,624,36]` `inVp` | no (640=640) |
| 375×667 | `0rem` | `[8,85,359,473]` (471=471) | `[19,253,336,296]` | `[19,470,235,37]` / `[19,512,203,37]` `hit:true` | `[8,563,359,54]` `inVp` | `[158,569,161,43]`, 1283 > 161, `overflow-x:auto` | `[8,623,359,36]` `inVp` | no (375=375) |

Todas las medidas coinciden con las del informe y de su adenda previa (mismos rects). A 375×667 en estado completado se observa el solape preexistente barra/párrafo descrito en P3-05, que no afecta al resumen, medallas, botones ni cinturón/seguridad.

### 5. Observaciones P3 (no bloqueantes)

- **P3-01** (la exhibición se reactiva al volver al modo juego con la sesión completada): no re-medida en esta sesión limitada; el código de exhibición no cambió y sigue como observación.
- **P3-02** (contraste teórico de la etiqueta «TOYOTA GT86»): sin cambios de color; sigue como observación.
- **P3-03** (pruebas de geometría basadas en texto CSS): se mantiene y se amplía a las pruebas nuevas de P2-03 (texto CSS + shim DOM); la geometría real solo queda cubierta por esta verificación en navegador.
- **P3-04 (nueva, menú ☰):** al cerrar el menú con la rueda al fondo y reabrirlo, Chromium conserva el `scrollTop` interno (p. ej. 323 a 640×360 y 640×480, 63; 34 a 375×667). Al reabrir se ven las opciones inferiores en lugar del selector de pack; todas siguen siendo alcanzables con rueda, ☰ no queda tapado y `Escape`/clic fuera funcionan. Es UX/cosmético y no bloquea; conviene que `workshop-ux-3d` lo valore (reiniciar `scrollTop` al abrir).
- **P3-05 (nueva, 375×667 completado; preexistente, no causada por la corrección de P2-03):** la barra superior (`[8,8,359,135]`, `z-index 3`, fondo transparente) se superpone a la parte superior del panel `[8,85,359,473]`: el párrafo `#juego-pista` «Trabajo completado. Puedes exportar el informe desde ☰.» (`[19,94,336,41]`) queda parcialmente detrás de la fila de botones (`elementFromPoint` en (40,100) devuelve `DIV.juego-top`; en (187,110) devuelve `BUTTON#juego-btn-capo`). La geometría es idéntica a la ya registrada en el informe original (cabecera de 135 px y panel `[8,85,…]`) y la corrección de P2-03 solo añade reglas de `.juego-menu` y `--juego-menu-top`; no afecta al título «TRABAJO COMPLETADO» (`[19,139,336,20]`, legible), al resumen, a las medallas, a los botones de exportar (todos `hit:true`) ni al cinturón/seguridad. Captura propia: `C:\Users\usuario\gt-qa-47-375x667-completado.png`, SHA-256 `A9595B3E1CAB48B07556B22315ECC72051B3ADF07C375D35C6479C3CF4358CE9`.
- Sin nuevos hallazgos P0/P1/P2. El 404 de `/favicon.ico` no se re-revisó en esta sesión limitada (ya constaba como benigno).

Capturas propias nuevas (fuera del repositorio): `C:\Users\usuario\gt-qa-48-menu-640x360-fondo.png` (menú abierto al fondo a 640×360, con «Abortar sesión», «Avanzado…», vistas de respaldo y «Volver al modelo fiel» visibles bajo la barra; SHA-256 `66FB50642E06D87CF347C7B3FB5E753CB04D5A1828FCFB815D3B0CFF7A5A920C`), `C:\Users\usuario\gt-qa-49-menu-640x360-inicio.png` (`DE8AE5514444E01B881C5C23E593465FDD7A91885AB29FCF00E2920660C59B92`) y `C:\Users\usuario\gt-qa-47-375x667-completado.png` (`A9595B3E…`).

### 6. Veredicto actualizado

**PASS con reserva** — **PASS técnico y de seguridad** (0 P0, 0 P1, 0 P2 abiertos). **P2-03 CERRADO** con evidencia independiente en navegador real a 640×360, 640×480, 375×667 (ready, pasos 1 y 2), 640×720 y 1280×720: el menú queda bajo la barra real, no tapa ☰, tiene scroll interno cuando hace falta (`overflow-y:auto`, rueda real operativa), todas las opciones son alcanzables y accionables con clic real, y se cierra con ☰, `Escape` (foco devuelto a ☰) y clic fuera sin cerrarse por clic dentro; `aria-expanded` coherente. **P2-01 CERRADO sin regresión** (resumen, medallas y botones intactos tras «Avanzado» → «Volver al modo juego») y **P2-02 CERRADO sin regresión** (mismas medidas del informe previo a 640×360, 640×720, 375×667 y 1280×720). Las observaciones P3 restantes son no bloqueantes.

**Reservas que permanecen (sin cambios respecto al informe y su adenda anterior, más las acotadas de esta sesión):**
1. Lector de pantalla real (NVDA/Narrator/VoiceOver): solo se verificó el árbol de accesibilidad del navegador.
2. GPU integrada y otros equipos/navegadores: la medición de fps correspondió a una GPU discreta; no se ha probado GPU integrada, portátiles ni Firefox/WebKit/macOS.
3. Zoom 200 % nativo del navegador: se usó el proxy de viewport 640×360.
4. Modo examen extremo a extremo en la UI: no hay control para iniciarlo; solo contrato por API y prueba unitaria.
5. Revisión exhaustiva de capturas y certificación de las de Mavis.
6. Criterios humanos de la puerta G1 (1 y 5), comentario cosmético de `workshop.js:77-79` y reservas de publicación del pack.
7. Barrido de todos los anchos/alturas intermedios: en esta adenda se han medido 640×360, 640×480, 375×667, 640×720 y 1280×720; no se han barrido, p. ej., 500–720 px de ancho con alturas > 640 px ni combinaciones como 375×360.
8. Observaciones P3-04 (retención de scroll del menú al reabrir) y P3-05 (solape preexistente barra/párrafo a 375×667 en completado): no bloquean, pero conviene que `workshop-ux-3d` las valore en backlog.

### 7. Qué queda sin verificar y qué se necesita

- Reservas 1–6: siguen necesitando los medios indicados (lector de pantalla real, equipos/navegadores alternativos, zoom nativo, flujo de examen en UI, revisión de capturas y decisión humana).
- P3-04 y P3-05: valoración de `workshop-ux-3d` en backlog; para verificar una corrección de P3-05 haría falta re-medir a 375×667 en estado completado, y para P3-04 reabrir el menú tras rodarlo en ventana baja.
- Integridad posterior a esta adenda: solo cambia este informe (se añade esta adenda); bundle, packs y los tres archivos de `apps/desktop/` no se modificaron durante la re-verificación (comprobado a las 09:25).
