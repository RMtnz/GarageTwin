# Auditoría visual del vano motor del GT86 frente a las fotos reales de la unidad (ADR-0015 · F0 · GT-151)

- **Fecha:** 2026-12-18 (~18:50 CET).
- **Autor:** Mavis (visión e integración). **Ejecución del rework:** Diseñador de Taller 3D (`workshop-ux-3d`), dueño de `packages/viewer-3d/`.
- **Estado:** **F0 cerrada (2026-12-18 ~20:10 CET).** Auditoría emitida; rework GT-151 ejecutado por el Diseñador de Taller 3D; verificación independiente de QA **PASS** (0 P0/P1/P2; 8 P3 menores; informe `docs/reviews/2026-12-18-reauditoria-vano-fotos-gt151.md`).
- **Alcance:** hallazgos de **presentación** (geometría procedural, anclas de hotspots y presets de cámara). No se derivan de las fotos datos de seguridad ni datos del pack; no cambia `sim-core`, `pack-compiler`, los packs ni `pack_hash`.

## 1. Referencia privada (no versionada)

Fotos propias del propietario en `C:\Users\usuario\Documents\GarageTwin\privado\GT86\fotos-vano\` (fuera del repositorio; no se copian a `docs/`, `vehicle-packs/`, `visual/`, `preview-out` ni a renders; registro y SHA-256 en `manifest.local.json`, sin VIN ni matrícula):

| Archivo | Contenido | Uso en el rework |
|---|---|---|
| `vano-01-frontal-capo-abierto.jpg` | Frontal con capó abierto; **matrícula visible** y fondo | **No usar** para modelar; uso estrictamente privado |
| `vano-02-general-cenital.jpg` | Vano completo desde delante/arriba (1280×960) | **Referencia principal** de disposición, volúmenes y materiales |
| `vano-03-lado-derecho.jpg` | Lado derecho del vehículo (960×1280): batería, caja de fusibles, torreta, alternador, varilla, caja de aire, vaso | **Referencia** del lado derecho |
| `vano-04-lado-izquierdo.jpg` | Lado izquierdo (960×1280): colector, conducto, caja de aire, tapón de llenado y tapa redonda contigua, torreta, depósito de frenos | **Referencia** del lado izquierdo |
| `freno-01-rueda-brembo-a.jpg`, `freno-02-rueda-brembo-b.jpg` | Ruedas con pinza Brembo | Fuera de F0 (referencia futura de G2; no vinculadas a datos de seguridad) |

La orientación se deduce de la foto cenital: está tomada delante del coche mirando hacia el parabrisas y **no está invertida** (el texto de fábrica del cubre-motor se lee en orden).

## 2. Convención de coordenadas y evidencia comparada

- Coche: `+X` frente (radiador/morro ≈ 1,70–1,84), `+Y` arriba (piso del vano ≈ 0,31), `+Z` **lado derecho** del vehículo (`src/math3d.js:130`; `SUPPORT_POINTS` en `src/workshop.js:83-88`).
- En la foto cenital, la **derecha del vehículo queda a la izquierda de la imagen** y la izquierda a la derecha.
- En las fotos reales: **derecha del coche** = batería (con tapa roja del borne positivo), caja de fusibles/relés, alternador, varilla amarilla, torreta derecha. **Izquierda del coche** = caja de aire, tapón de llenado amarillo con la tapa redonda negra del filtro al lado, depósito de líquido de frenos (tapón amarillo) junto al cortafuegos, depósito/cuello de refrigerante delantero.
- Comparado: renders vigentes `preview-out/final/juego-motor-frontal.png`, `preview-out/final/juego-motor.png` y `preview-out/juego/gt86-vano-motor.png`; código `packages/viewer-3d/src/bay.js`, `src/hotspots.js` y `src/game-camera.js`.

## 3. Hallazgos priorizados

### P1 · Bloquean el parecido (identidad, lados, piezas dominantes)

| ID | Hallazgo | Foto | Estado actual | Acción mínima |
|---|---|---|---|---|
| P1-01 | **Lado invertido (espejo izquierda↔derecha) en la mayoría de accesorios** | vano-02/03/04 | Batería en `z=-0,45` (izquierda), caja de aire en `z=+0,53` (derecha), alternador en `z=-0,3` (izquierda), tapa de llenado en `z=+0,335` (derecha), depósito de refrigerante en `z=-0,62`; `README` §3 dice «hacia la derecha del vehículo» para filtro/llenado y `test/bay.test.ts:529-534` afirma `z>0` | Pasar cada elemento a su lado real (`+Z` derecha / `-Z` izquierda): batería, caja de fusibles y alternador a la derecha; caja de aire, tapa de llenado y tapa del filtro a la izquierda; actualizar anclas, descripciones y pruebas |
| P1-02 | **Colector de admisión**: sin volumen negro dominante ni tapa moldeada; 8 conductos | vano-02/03/04 | Plenum bajo (x 0,91–1,29, y≈0,735) con 4 conductos por lado (8 en total) y placa pequeña; domina el metal claro | Colector de plástico negro centrado con cámara abultada, **tapa superior moldeada con resalte** (forma sí, texto de fábrica no) y **4 conductos curvos (2 por bancada)** visibles desde arriba, con bridas y tornillería |
| P1-03 | **Conducto de admisión corrugado y cuerpo de mariposa** | vano-02/03/04 | Tubo de Ø≈0,034–0,0395 casi liso, pegado al lado derecho del plenum y saliendo hacia la caja de aire; la mariposa queda tapada por la tapa de distribución | Tubo corrugado de **gran diámetro con fuelles** desde la mariposa (centro-delante) hasta la caja de aire (delante-izquierda), cruzando por delante del motor, con abrazaderas; mariposa de aluminio con actuador visible |
| P1-04 | **Caja de aire**: posición y forma | vano-02/03/04 | Caja negra lisa en x 0,90–1,18, z=+0,53 (pegada al cortafuegos) | Mover a la zona **delantera izquierda** (delante de la torreta izquierda, junto a faro/parachoques); volumen mayor, tapa nervada gris oscuro y **cierres metálicos**, salida al conducto y soporte al piso (sin flotar) |
| P1-05 | **Resonador (caja acústica) delantero** | vano-02/03 | Inexistente | Añadir caja negra mate alargada delante del motor (entre la caja de aire y el centro), con boca/tubo al conducto |
| P1-06 | **Caja de fusibles/relés** | vano-02/03 | Inexistente | Añadir caja grande negro mate rectangular con tapa redondeada en el lado derecho, por delante de la torreta derecha, con soportes y mazo |
| P1-07 | **Batería y borne positivo** | vano-02/03 | Batería en x=1,48, z=-0,45 (delante-izquierda) | Mover a la **esquina trasera derecha** (junto al cortafuegos, detrás/por fuera de la torreta derecha), con tapa roja del borne positivo, etiqueta genérica sin marca y brida |
| P1-08 | **Depósito de líquido de frenos** | vano-02/04 | Inexistente | Añadir depósito blanco/translúcido con tapón amarillo en la esquina trasera izquierda, junto al cortafuegos y a la torreta izquierda |
| P1-09 | **Barra de torretas** | vano-02/03/04 | Inexistente | Añadir barra tubular negra entre ambas torretas por delante del cortafuegos, con placas de anclaje y tornillos (elemento visual muy identificativo) |
| P1-10 | **Torretas** | vano-02/03/04 | Pedestales cilíndricos en x=1,2, z=±0,6 | Forma de copa estampada con tapa/vástago negro central y 3 espárragos con tuerca, **junto al cortafuegos** (zona trasera del vano), integradas en la chapa |
| P1-11 | **Varilla de nivel** | vano-02/03 | `BAY_DIPSTICK = {x:0,875; z:0,35}` (derecha, atrás) y nota «sin fuente» | Mover a la posición de la foto: **lado derecho, delante**, junto al alternador/conducto (anilla amarilla); actualizar `BAY_DIPSTICK`, su ancla y la nota del hotspot (calibración visual con fotos de la unidad; sigue aproximada y no verificada) |
| P1-12 | **Depósito/cuello de refrigerante delantero** | vano-02/03 | Caja blanca pequeña en z=-0,62, x=1,4 y tapón sobre el depósito del radiador | Moldeado delantero derecho: cuello metálico con tapón amarillo + vaso blanco translúcido redondeado, manguera de retorno y abrazaderas |
| P1-13 | **Tapas de balancines y bobinas** | vano-02/03/04 | 4 bobinas por lado (8 en total) | Dejar **2 bobinas por bancada** (4 en total) y ocultar las tapas bajo el colector como en la foto; no añadir detalle no visible |
| P1-14 | **Balance de materiales y oclusión** | vano-02/03/04 | Aluminio claro dominante (tapa de distribución muy expuesta) | La vista superior debe estar dominada por plástico negro y goma; tapa de distribución y poleas solo entreabiertas entre accesorios; alternador plateado visible a la derecha |
| P1-15 | **Paredes y piso del vano** | vano-02/03/04 | Gris oscuro (`bayWall`/`bayFloor`) | Chapa interior clara (blanco/gris claro con polvo) como en la foto; conservar envolvente y ausencia de caras coplanares |

### P2 · Detalle que suma realismo (no bloquea)

- **P2-01 · Mangueras y mazos:** mangueras negras de recorrido orgánico (radiador, retorno, servofreno desde la torreta izquierda), mazo con forro corrugado y conectores.
- **P2-02 · Travesaño/soporte frontal:** borde de chapa visible con agujeros, tuercas y cierre del capó; radiador más oculto tras el soporte.
- **P2-03 · Tornillería y sujeciones:** tuercas de torreta, clips de la caja de aire, abrazaderas de manguito, pasadores y tornillos remachados.
- **P2-04 · Radiador y ventilador:** aletas y depósitos con colores de presentación, sin valores nuevos.
- **P2-05 · Tapones, colores y etiquetas:** amarillo en llenado, varilla, frenos y refrigerante; rojo en el borne positivo; negro en el filtro; **sin textos ni logotipos de terceros** (Toyota, Subaru, D-4S, BOXER, DENSO, TAB, Brembo…); etiquetas genéricas.
- **P2-06 · Cowl y guarnición** junto al parabrisas; bisagras del capó en el borde.

### P3 · Acabado

- **P3-01:** variación de rugosidad/grano por material, polvo suave y sombras de contacto; sin texturas externas.
- **P3-02:** la unidad es azul y el GLB fiel es blanco; **fuera de alcance de F0** (afecta al modelo de terceros y a la verificación vigente; anotar para ticket posterior).

## 4. Anclas, contratos y límites para el rework

- **Fuente única de anclas:** `BAY_FILLER`, `BAY_DIPSTICK`, `BAY_FILTER_AXIS`, `BAY_UNION`, `BAY_DRAIN`, `ANCHOR_Y` y `BAY_PART_POSITIONS` en `bay.js`; `hotspots.js` importa `BAY_PART_POSITIONS`; las pruebas comparan por igualdad con esas constantes. Mover una pieza mueve su ancla.
- **Cambios de lado y posición:** tapa de llenado, tapa del filtro y unión pasan al lado izquierdo (`-Z`) junto al frente del motor (coherente con la ilustración RM `U146691E03`, donde el filtro y su unión van bajo/junto a la boca de llenado, y con la foto, que muestra la tapa redonda negra junto al tapón amarillo); la varilla pasa a la zona delantera derecha. `BAY_DRAIN` y el cárter no cambian (bajos; las fotos del vano no los muestran).
- **No se toca:** `BAY_PICK_IDS`, gestos, herramientas, animaciones, estados visuales, presupuesto `BAY_TRIANGLE_BUDGET` (180 000) y etiqueta ilustrativa (`BAY_NOTICE`, `BAY_LICENSE`, añadiendo que las fotos privadas de la unidad son referencia de presentación).
- **Prohibido:** tocar `packages/sim-core/`, `packages/pack-compiler/`, `vehicle-packs/`, `apps/desktop/` (salvo que sea imprescindible, y entonces se re-verifica todo con Playwright/QA), la biblioteca privada, ni copiar fotos al repositorio, a `preview-out` o a renders; no reproducir textos ni logos de terceros; no usar las fotos como fuente de pares, capacidades, secuencias ni mediciones.
- **Privacidad:** no usar `vano-01-frontal-capo-abierto.jpg` (matrícula visible); modelar solo con `vano-02`, `vano-03` y `vano-04`.

## 5. Criterios de aceptación del rework (GT-151)

1. La vista «Motor» del modo juego muestra un vano reconociblemente GT86/BRZ FA20: colector negro con tapa y 4 conductos, conducto corrugado ancho, caja de aire delantera izquierda con cierres, resonador, alternador a la derecha, caja de fusibles a la derecha, batería trasera derecha con borne rojo, barra de torretas, torretas junto al cortafuegos, tapón de llenado y tapa del filtro a la izquierda, varilla amarilla delantera derecha, depósito de frenos trasero izquierdo, depósito/cuello de refrigerante delantero derecho.
2. Ningún elemento queda en el lado invertido respecto a las fotos.
3. Anclas y hotspots apuntan a sus piezas; pruebas del visor actualizadas y en verde; `npm test` completo en verde; `validate:packs` sin cambios.
4. `preview-out` regenerado (juego/piezas/taller/final según `tools/preview.ts`) y revisado a ojo; presupuesto de triángulos respetado e informado; sin errores de consola en navegador; encuadre en la zona libre del HUD (1280×720 y tamaños reducidos ya verificados).
5. `packages/viewer-3d/README.md` actualizado (cambios, triángulos y evidencia) y nota del hotspot de la varilla actualizada.
6. Verificación independiente de QA y cierre documental en backlog/hoja de ruta.

## 6. Seguimiento

- [x] Fotos privadas y manifiesto (GT-150).
- [x] Auditoría visual frente a renders y código (este documento).
- [x] Rework en `packages/viewer-3d` (GT-151, `workshop-ux-3d`): 15 P1 resueltos; anclas `BAY_FILLER {x:1,29; z:-0,41}`, `BAY_DIPSTICK {x:1,455; z:0,25}`, `BAY_FILTER_AXIS`/`BAY_UNION` z=-0,18; `BAY_DRAIN`, `ANCHOR_Y`, `BAY_TRIANGLE_BUDGET` (180 000) y `SUPPORT_POINTS` intactos; 37 piezas base / 73 964 triángulos y máximo observado 82 816 / 52; bundle `86C6EF27…` (593 851 bytes); 182 PNG de vistas previas regenerados.
- [x] Verificación en navegador (Playwright) y QA independiente: **PASS** (informe `docs/reviews/2026-12-18-reauditoria-vano-fotos-gt151.md`, SHA-256 `8170F9BE…50A3`, 39 983 bytes; 0 P0/P1/P2; sesión GT86 23/23 con clics reales; `npm test` 423/423, `test:ui` 83/83, visor 153/153, `validate:packs` 0/0; packs y ámbitos ajenos intactos).
- [x] Cierre documental (ADR-0015, `docs/04`, `docs/06`, `docs/08`, `docs/3d-fuentes-modelo-gt86.md`, README del visor).
- P3 menores abiertos (no bloquean; ver informe QA §5): P3-01/02/03/07 documentales del README del visor (corregidos tras QA), P3-04 (preexistente: filtro nuevo con colores del usado), P3-05 (preexistente: 2D→fiel directo), P3-06 (preexistente: 640×360) y P3-08 (este cierre). Los P3 preexistentes quedan anotados en `docs/08` GT-155.
