# Catálogo de piezas documentadas del Toyota GT86 (ZN6) y checklist de fidelidad del visor 3D (GT-163)

- **Fecha:** 2026-12-19 (~01:12 CET). **Autor:** Mavis (documentación e integración). **Ámbito:** solo `docs/`; sin cambios en `packages/`, `vehicle-packs/`, `apps/desktop/`, `tests/` ni `preview-out/`. Actualizado tras GT-167 (2026-12-19 ~04:05 CET).
- **Naturaleza:** inventario de **presentación** para planificar el modelado 3D de todas las piezas documentadas. No es fuente de seguridad ni dato del pack: no añade pares, capacidades, números de pieza, cotas ni secuencias. Las referencias al pack y a la biblioteca privada son de solo lectura; no se reproducen ilustraciones ni textos de terceros.
- **Fuentes examinadas (2026-12-19):** `vehicle-packs/toyota-gt86-zn6/parts/parts.yaml` (9 entradas), `tools/tools.yaml` (11 herramientas y EPI), `consumables/consumables.yaml` (3 consumibles); `docs/3d-referencias-piezas-gt86.md` (inventario de la biblioteca); `docs/3d-auditoria-vano-fotos-gt86.md` (auditoría F0/GT-151); `docs/3d-fuentes-modelo-gt86.md` (GLB CC BY 4.0); `packages/viewer-3d/src/scenes/gt86-bay.js` (`GT86_BAY_SCENE`: 5 zonas, 56 piezas, 47 builders, 7 anclas, 5 presets), `src/bay.js` (`BAY_SCENE_BUILDERS`) y `src/glb.js` (modelo fiel, 65 mallas; capó practicable con bisagra). Fotos privadas de la unidad: solo referencia de presentación (`vano-02`, `vano-03`, `vano-04`; nunca copiadas al repositorio).

## 1. Cómo leer la checklist

Estados (mismo vocabulario que `garagetwin/fidelity-checklist@0.1` de F2):

- `presente`: proyectada en `GT86_BAY_SCENE` con geometría propia de su builder.
- `aproximada`: documentada y sugerida por una forma genérica o repartida en otras piezas, sin geometría propia diferenciada.
- `ausente`: documentada pero no representada en el visor.
- `contexto`: no es una pieza física; se cubre con el conjunto de piezas.
- `otra vista`: representada fuera de `GT86_BAY_SCENE` (vista de taller, esquema 2D o GLB fiel).

La columna «En el visor» da el `id` de la pieza y el builder registrado en la escena; los datos se contrastaron con la spec viva el 2026-12-19.

## 2. Catálogo A · Piezas del vehículo declaradas en el pack (`parts.yaml`, 9 entradas)

| Pieza | En el visor (`id` · builder) | Estado | Fuente y notas |
|---|---|---|---|
| `engine.oil_filler_cap` — Tapón de llenado de aceite del motor | `bay_tapa_llenado` · fillerNeck | presente | Tapón amarillo; variante visual al retirarlo («removed»); ancla «tapa_llenado». Referencia RM U146691E03. |
| `engine.oil_drain_plug` — Tapón de drenaje del cárter de aceite | `bay_tapon_vaciado` · drainPlug; `bay_tapon_aro` · plugRing | presente | Par 42 N·m con junta nueva; ancla «tapon_vaciado». Referencia RM U146691E03/A276044. |
| `engine.oil_drain_plug_gasket` — Junta del tapón de drenaje del cárter | `bay_tapon_junta` · plugGasket | presente | Junta nueva (sustituir, no reutilizar). |
| `engine.oil_filter` — Subconjunto del filtro de aceite | `bay_filtro_aceite` · filter; `bay_filtro_asiento` · filterSeat; `bay_filtro_goma` · filterGasket; `bay_filtro_aro` · filterRing; `bay_filtro_tapa` · filterCap | presente | Filtro (azul nuevo / oscuro usado), asiento, goma de sellado, marca de apretado y tapa; ancla «filtro_aceite». SST 09228-22020 y par 14 N·m (pack). |
| `engine.oil_filter_union` — Unión del filtro de aceite | `bay_union_filtro` · union; `bay_union_aro` · unionRing | presente | Paso ordinario, par 45 N·m; ancla «union_filtro». Referencia RM A276915. |
| `engine.oil_level_dipstick` — Varilla (medidor) del nivel de aceite | `bay_varilla_nivel` · dipstick; `bay_varilla_tubo` · dipstickTube; `bay_varilla_collar` · dipstickCollar; `bay_varilla_astil` · dipstickShaft; `bay_varilla_marca` · dipstickHandle | presente | Anilla amarilla delantera derecha; tubo, cuello, varilla, ástil extraído y marca de nivel; ancla «varilla_nivel». |
| `engine.oil_pan` — Cárter de aceite | `bay_carter` · oilPan; `bay_carter_tornillos` · panBolts | presente | Brida, cazoleta, nervios y tornillos; ancla «carter». Referencia RM U146691E03/A276044 (sin despiece dedicado). |
| `engine.oil_circuit` — Circuito de lubricación (contexto del arranque, la parada y las comprobaciones finales) | — | contexto | No es una pieza física: lo cubren las entradas anteriores y el conjunto del vano. |
| `lift.support_points` — Puntos de gato y de apoyo con soportes de gato | — | otra vista | Fuera de «GT86_BAY_SCENE»: vista de taller («SUPPORT_POINTS», 4 posiciones, gomas en «workshop.js»/«workshop-equipment.js») y anclas de «hotspots.js»; el esquema 2D no los dibuja. |

## 3. Catálogo B · Piezas del vano y los bajos documentadas por la auditoría F0, las fotos y la biblioteca

Son piezas de presentación (no tienen entrada propia en `parts.yaml`); las de lubricación y bajos del pack se catalogan en §2. Referencias F0 = `docs/3d-auditoria-vano-fotos-gt86.md` (P1-xx/P2-xx).

| Pieza | En el visor (`id` · builder) | Estado | Fuente y notas |
|---|---|---|---|
| Vano motor: paredes, panel del cowl con resaltes y tuercas, piso y juntas de goma | `bay_vano` · bayWalls; `bay_piso` · bayFloor; `bay_juntas` · baySeals | presente | Auditoría F0: P1-15 (paredes y piso), P2-06 (cowl y guarnición). El panel del cowl y sus tuercas van dentro de «bayWalls». |
| Soporte frontal, travesaño delantero y cierre del capó | `bay_soporte_frontal` · frontSupport | presente | Auditoría F0: P2-02. |
| Radiador | `bay_radiador` · radiator | presente | Auditoría F0: P2-04. |
| Ventilador del radiador | `bay_ventilador` · radiatorFan | presente | Auditoría F0: P2-04. Añadido en GT-164 (2026-12-19): electroventilador procedural de 2 084 tris (marco achaflanado, aro, buje/motor, toro, 7 palas con torsión, 4 tirantes y 4 fijaciones de acero) en la banda superior izquierda tras el radiador (AABB x 1,560–1,638, y 0,535–0,667, z −0,317–−0,173), sin contactos triángulo-triángulo con el resto; visible en el preset Motor sin tapar filtro ni tapón; pieza estática. |
| Capó practicable y bisagras del capó | — | otra vista | Auditoría F0: P2-06. En el GLB fiel («glb.js»): capó extraído como malla aparte con bisagra (giro 55°); no está en la escena procedural. |
| Motor FA20 (bloque, culatas y contexto) | `bay_motor` · engine | presente | Geometría ilustrativa de presentación; pick «motor». |
| Tapas de balancines y bobinas (2 por bancada) | `bay_motor_tapas` · engineCovers | presente | Auditoría F0: P1-13; pick «motor». |
| Tapa de distribución | `bay_motor_frente` · engineFront | presente | Auditoría F0: P1-14; pick «motor». |
| Poleas del motor | `bay_motor_poleas` · pulleys | presente | Pick «motor». |
| Correa de accesorios | `bay_motor_correa` · belt | presente | Presentación. |
| Colectores de escape | `bay_motor_escape` · exhaustDetails | presente | Presentación. |
| Colector de admisión: plenum ancho, tapa nervada, 4 conductos, cuerpo de mariposa y conducto corrugado | `bay_motor_admision` · intake | presente | Auditoría F0: P1-02 y P1-03; pulido GT-162; pick «motor». |
| Caja de aire (tapa, domo, nervios, clips y collar) | `bay_caja_aire` · airbox | presente | Auditoría F0: P1-04; pulido GT-162. |
| Resonador de admisión | `bay_resonador` · resonator | presente | Auditoría F0 (P1-05); pulido GT-162. |
| Alternador y accesorios del motor | `bay_motor_accesorios` · alternator | presente | Auditoría F0: P1-14; pick «motor». |
| Mazos eléctricos con forro corrugado | `bay_mazos` · engineLoom | presente | Auditoría F0: P2-01. |
| Manguitos del radiador y mangueras | `bay_mangueras` · radiatorHoses | presente | Auditoría F0: P2-01; pulido GT-162. |
| Abrazaderas de manguito | `bay_abrazaderas` · hoseClamps | presente | Auditoría F0: P2-01 y P2-03; pulido GT-162. |
| Batería (etiqueta genérica) y borne positivo (tapa roja) | `bay_bateria` · battery; `bay_bateria_borne` · batteryTerminal | presente | Auditoría F0: P1-07; sin textos ni marcas de terceros. |
| Caja de fusibles y relés | `bay_caja_fusibles` · fuseBox | presente | Auditoría F0: P1-01/P1-06; pulido GT-162 (sin etiqueta). |
| Torretas de suspensión | `bay_torretas` · strutTowers | presente | Auditoría F0: P1-10. |
| Depósito y cuello de refrigerante (vaso, tapón amarillo estriado y manguera de retorno) | `bay_deposito` · coolantReservoir | presente | Auditoría F0: P1-12; pulido GT-162. |
| Depósito de líquido de frenos (tapón amarillo) | `bay_deposito_frenos` · brakeReservoir | presente | Auditoría F0: P1-08. |
| Barra de torretas (con abrazadera central al cowl) | `bay_barra_torretas` · strutBar | presente | Auditoría F0: P1-09; pulido GT-162. |
| Tornillería y sujeciones (tuercas de torreta, clips, abrazaderas, tornillos remachados) | `bay_carter_tornillos` · panBolts; `bay_torretas` · strutTowers; `bay_caja_aire` · airbox; `bay_abrazaderas` · hoseClamps; `bay_vano` · bayWalls | aproximada | Auditoría F0: P2-03. Repartida en varias piezas; sin pieza propia diferenciada (brecha B-02). |

## 4. Catálogo C · Herramientas, consumibles y utilería (pack + escena)

| Pieza | En el visor (`id` · builder) | Estado | Fuente y notas |
|---|---|---|---|
| `tool.jack` — Gato hidráulico de taller | — | otra vista | Escena de taller («workshop.js»/«workshop-equipment.js»); no en la escena del vano. |
| `tool.jack_stands` — Soportes de gato con protecciones de goma (4 posiciones) | — | otra vista | Escena de taller; anclas de «hotspots.js» («SUPPORT_POINTS»). |
| `tool.wheel_chocks` — Calzos de rueda | — | otra vista | Escena de taller; no en la escena del vano. |
| `tool.torque_wrench` — Llave dinamométrica | `bay_herramienta_llave_dinamometrica` · handToolLlaveDinamometrica | presente | Se dibuja cuando está montada en la mano (herramienta de mano). |
| `tool.oil_filter_wrench_sst` — Llave especial SST 09228-22020 | `bay_herramienta_llave_especial` · handToolLlaveEspecial | presente | SST de copa con carraca; se dibuja cuando está montada en la mano. Referencia RM I000453. |
| `tool.wrench` — Llave de mano (unión del filtro) | `bay_herramienta_llave` · handToolLlave | presente | Se dibuja cuando está montada en la mano; requisito operativo del proyecto (no dato del manual). |
| `tool.drain_tray` — Bandeja o recipiente de recogida de aceite usado | `bay_bandeja` · drainTray | presente | Bandeja de recogida (zona residuos; «no_lift»). |
| `tool.funnel` — Embudo limpio | `bay_embudo` · funnel | presente | Embudo (zona herramientas). |
| `tool.rag` — Trapo o toallita limpia | `bay_herramienta_trapo` · handToolTrapo; `bay_trapo` · workshopRag | presente | Trapo de mano (montado) y trapo plegado en el taller (consumibles). |
| `tool.oil_resistant_gloves` — Guantes protectores impermeables al aceite (EPI) | — | ausente | EPI de seguridad sin representación 3D. Decisión de alcance (2026-12-19): no se modela (indumentaria del técnico, no pieza del vehículo). |
| `tool.protective_clothing` — Ropa protectora (EPI) | — | ausente | EPI de seguridad sin representación 3D. Decisión de alcance (2026-12-19): no se modela. |
| `consumable.engine_oil` — Aceite de motor nuevo | `bay_garrafa_aceite` · oilBottle | presente | Garrafa de aceite nuevo (consumibles; «hide_below_ground», «no_lift»). |
| `consumable.oil_filter_new` — Subconjunto del filtro de aceite nuevo | `bay_caja_filtro` · filterBox | presente | Caja con filtro nuevo (consumibles). |
| `consumable.drain_plug_gasket_new` — Junta nueva del tapón de drenaje | `bay_bandeja_junta` · gasketTray | presente | Bandeja con la junta nueva (consumibles). |
| Utilería: aceite nuevo en el embudo | `bay_embudo_aceite` · funnelOil | presente | Sin entrada en el pack; pieza de presentación de la escena. |
| Utilería: aceite usado en la bandeja | `bay_bandeja_aceite` · trayOil | presente | Sin entrada en el pack; presentación. |
| Utilería: chorro de aceite usado | `bay_chorro_vaciado` · drainStream | presente | Sin entrada en el pack; presentación. |
| Utilería: trapo de taller plegado | `bay_trapo` · workshopRag | presente | Sin entrada en el pack; presentación (referenciado también en tool.rag). |

## 5. Resumen cuantitativo y cobertura

| Grupo | Filas | presente | aproximada | ausente | contexto | otra vista |
|---|---|---|---|---|---|---|
| Catálogo A | 9 | 7 | 0 | 0 | 1 | 1 |
| Catálogo B | 25 | 23 | 1 | 0 | 0 | 1 |
| Catálogo C | 18 | 13 | 0 | 2 | 0 | 3 |
| **Total** | **52** | **43** | **1** | **2** | **1** | **5** |

- **Escena viva (`GT86_BAY_SCENE`):** 57 piezas, 57 builders, 5 zonas, 7 anclas, 5 presets (tras GT-167). **Cobertura: 57/57 piezas referenciadas** en este catálogo (comprobado contra la spec viva el 2026-12-19 tras GT-167); ninguna pieza de la escena queda sin ficha. Tras GT-166 (pasada de fidelidad de los 10 accesorios): las 10 piezas con builder propio suman 30 592 tris. Tras GT-167 (pasada de fidelidad del motor y vano restantes): máximo de los 87 estados 104 156 tris / 51 piezas; estado inicial 96 412 tris; detalle en `packages/viewer-3d/README.md` §32 y §33.
- **Brechas de piezas del vehículo:** ninguna pieza del vehículo queda «ausente» en la escena del vano tras GT-164. La tornillería fina y sujeciones (B-02) se mantiene como «aproximada» repartida en varias piezas (decisión 2026-12-19: suficiente para el P2-03 de F0; solo se añadiría detalle propio si un ticket futuro lo pide). Decisión C-01 (2026-12-19): los EPI (guantes y ropa) no se modelan en 3D porque son indumentaria del técnico, no piezas del vehículo.
- **Documentado y fuera del alcance actual (no son filas):** frenos Brembo y ruedas (fotos privadas `freno-01/02`; referencia futura de G2, fuera de F0); color azul de la unidad frente al GLB blanco (P3-02 de F0); textos y logotipos de fábrica (prohibidos en la 3D: solo etiquetas genéricas, P2-05).
- **Nota de la biblioteca:** no hay despiece dedicado del cárter ni del tapón/junta como piezas sueltas ni ilustración de la varilla (solo mención textual); el resto de piezas del vano se basan en las vistas BRM con cotas y en las fotos privadas (ver `docs/3d-referencias-piezas-gt86.md`).

## 6. Brechas priorizadas y plan de modelado (propuesta)

1. **B-01 · Ventilador del radiador (P2-04) — CERRADO en GT-164 (2026-12-19, ~01:48 CET).** Pieza `bay_ventilador` (builder `radiatorFan`, 2 084 tris) en la banda superior izquierda tras el radiador (x 1,560–1,638, y 0,535–0,667, z −0,317–−0,173; 0 contactos triángulo-triángulo con el resto en 4 estados; el filtro conserva 658 tris visibles en Motor). Escena viva: 57 piezas / 48 builders; hashes de 87 estados `5c7cc06f…66f9` / `65c83355…7c3b`, `GT86_SCENE_HASH_BASE` `7d196734…2186b`, `maxParts` 51; bundle `ff5a6162…7afe` (747 986 B); `preview-out` 182 PNG / 46 961 710 B (56 cambiados, 126 sin cambios, `final/` 39/39); QA independiente PASS (`docs/reviews/2026-12-19-reauditoria-gt164-ventilador.md`; 0 P0/P1/P2, 2 P3 no bloqueantes).
2. **B-02 · Tornillería y sujeciones (P2-03) — decisión 2026-12-19: se mantiene repartida.** La representación actual (tornillos de cárter, tuercas de torreta, clips de caja de aire, abrazaderas y tornillería del soporte frontal dentro de sus builders) se considera suficiente para P2-03; añadir piezas propias de tornillería queda para un ticket futuro si se busca más detalle.
3. **Despiece de `accessories` — CERRADO en GT-165 (2026-12-19, ~02:00 CET).** Las 10 piezas del vano que compartían el builder genérico tienen builder propio registrado en `BAY_SCENE_BUILDERS` (tabla en `packages/viewer-3d/README.md` §31.1): `bay_caja_aire` · `airbox`, `bay_resonador` · `resonator`, `bay_bateria` · `battery`, `bay_bateria_borne` · `batteryTerminal`, `bay_caja_fusibles` · `fuseBox`, `bay_torretas` · `strutTowers`, `bay_deposito` · `coolantReservoir`, `bay_mangueras` · `radiatorHoses`, `bay_abrazaderas` · `hoseClamps`, `bay_motor_accesorios` · `alternator`. Sin cambio visual: presentación y geometría agregadas de 87 estados idénticas bit a bit (`5c7cc06f…66f9` / `65c83355…7c3b`), `GT86_SCENE_HASH_BASE` `b8cf30f6552ddc926891f414ca89d6006dffb56c7dcbbc509a0409edb3bb9b14` (antes `7d196734…2186b`), `preview-out` 182/182 PNG idénticos byte a byte; escena viva 57 piezas / 57 builders (antes 48). QA independiente PASS (`docs/reviews/2026-12-19-reauditoria-gt165-despiece-accessories.md`; 0 P0/P1/P2, 2 P3 no bloqueantes). Facilita modelar una pieza sin tocar las demás.
4. **C-01 · EPI (guantes y ropa) — decisión 2026-12-19: fuera de la 3D.** No se modelan (indumentaria del técnico, no pieza del vehículo); si en el futuro se representan en la escena de taller, será con ticket propio.
5. **Frenos Brembo/ruedas (G2) y color azul de la unidad (P3-02).** Fuera de F0; si se abordan, con ticket propio y sin datos de seguridad nuevos. Cualquier textura o malla de terceros exige licencia registrada y atribución.
6. **Blender 5.3.1 offline (instalado el 2026-12-19).** Herramienta de autoría externa (GPL, sin dependencia runtime). Si se usa, será para geometría procedural propia exportada o renders de comprobación; la fuente de licencia de cada asset resultante se registra en `docs/` y `assets/licenses.yaml` cuando aplique.

## 7. Mantenimiento y verificación

- Al añadir, quitar o renombrar piezas en `GT86_BAY_SCENE` (o al ampliar `parts/tools/consumables` del pack), actualizar este catálogo. La cobertura se comprueba contrastando las filas con la spec viva: 57/57 piezas y 57 builders el 2026-12-19 (tras GT-167).
- El vocabulario de estados coincide con `garagetwin/fidelity-checklist@0.1`; este catálogo no es una propuesta de vehículo de F2 ni un pack, y no sustituye la revisión humana ni la de QA.
- Prohibido en este documento y en los renders asociados: ilustraciones de la biblioteca privada, fotos de la unidad, textos o marcas de terceros.

## 8. Registro

- 2026-12-19 (~01:12 CET): **GT-163 creado y cerrado** (documento). Comprobación de cobertura: 56/56 piezas de la escena referenciadas; 52 filas (presente 42, aproximada 1, ausente 3, contexto 1, otra vista 5). Sin cambios en código, packs, pruebas ni `preview-out`.
- 2026-12-19 (~01:48 CET): **actualización tras GT-164** (ventilador del radiador, QA PASS): la fila del ventilador pasa de `ausente` a `presente` (`bay_ventilador` · radiatorFan; 2 084 tris); recuento de estados: `presente` 43, `aproximada` 1, `ausente` 2 (solo EPI), `contexto` 1, `otra vista` 5; cobertura 57/57 piezas y 48 builders. Sin cambios en código desde GT-164.
- 2026-12-19 (~01:52 CET): decisiones de alcance: C-01 (EPI fuera de la 3D) y B-02 (tornillería repartida suficiente); GT-165 (despiece de `accessories`) en curso.
- 2026-12-19 (~02:00 CET): **actualización tras GT-165** (despiece de `accessories`, QA PASS): las 10 piezas usan su builder propio (tabla en §3; 57 piezas / 57 builders); sin cambio visual: hashes agregados de 87 estados idénticos (`5c7cc06f…66f9` / `65c83355…7c3b`), `preview-out` 182 PNG idénticos byte a byte, `GT86_SCENE_HASH_BASE` `b8cf30f6…9b14`, bundle `d8bde088…0e47` (747 997 B); visor 214/214 y `npm test` 482/482.
- 2026-12-19 (~03:16 CET): **actualización tras GT-166** (pasada de fidelidad de los 10 accesorios despiezados, QA PASS): 3 materiales nuevos y builders de caja de aire, resonador, batería, borne, caja de fusibles, torretas, depósito, mangueras, abrazaderas y alternador enriquecidos (10 piezas 21 768→30 592 tris; máximo 94 764 tris / 51 piezas; estado inicial 87 020 tris); corrección tras QA inicial (2 contactos nuevos 11→0 y 36→0, sin pares nuevos); hashes agregados 87 estados `3c4ed507…3720` / `d07d1666…8d2e`, `GT86_SCENE_HASH_BASE` sin cambios, bundle `32370022…5e64` (761 512 B), `preview-out` 182 PNG / 47 227 787 B; visor 215/215, `npm test` 483/483, QA PASS y reverificación PASS.
- 2026-12-19 (~04:05 CET): **actualización tras GT-167** (pasada de fidelidad del motor y vano restantes, QA PASS con observación): 9 piezas enriquecidas (radiador, soporte frontal, barra de torretas, depósito de frenos, motor, tapas, frente, poleas y escape; correa sin cambios); 10 piezas 25 780→35 172 tris; máximo 104 156 tris / 51 piezas, inicial 96 412; contactos 73/82/84/73 sin pares nuevos; hashes agregados 87 estados `adf378a9…f248` / `f9cc1db9…ac63`, `GT86_SCENE_HASH_BASE` sin cambios, bundle `15573eec…9dd0` (772 021 B), `preview-out` 182 PNG / 47 479 608 B; visor 216/216, `npm test` 484/484; P3-01 documental corregido en README §33 al cerrar.
