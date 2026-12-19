# Verificación de cierre de QA · promoción controlada del pack GT86 (ZN6) a `validated` / `executable: true` · 2026-12-17

- **Autor:** Verificador de Seguridad y Calidad (`qa-safety-verifier`), auditoría independiente; no edita el entregable.
- **Fecha:** 2026-12-17.
- **Objeto auditado (CP-H del veredicto separado):** la promoción controlada ejecutada por el Archivista sobre `vehicle-packs/toyota-gt86-zn6/` —condiciones CP-A…CP-G del veredicto separado de QA— y la adaptación de pruebas y de la app por el Arquitecto y por UX (CP-F); reproducción de `npm run validate:packs`, `npm test`, `npm run test:ui`, doble compilación `--json`, sesión completa de `maint.oil_and_filter`, pruebas negativas fail-closed en memoria, barridos de privacidad y de datos ajenos, BOM/EOL y hashes de assets.
- **Informes previos de referencia:** `docs/reviews/2026-12-17-veredicto-separado-validated-gt86.md` (SHA-256 `b8cf93d38f8d1294bfea54a96a5e679eb9589f000c27dbd60198e38d477ead4b`; FAVORABLE CONDICIONADO con CP-A…CP-H; 0 P0 · 1 P1 · 1 P2 · 2 P3) y `docs/reviews/2026-12-17-reauditoria-correccion-vertical-gt86-y-spec-soportes.md` (SHA-256 `6ce951a8f2c85ec107afa0181c1ba64c4259b41cb785e295961d87141dbf175e`; PARTIAL, 0 P0/P1/P2 · 2 P3).
- **Estado del pack auditado (reproducido, no declarado):** `pack_hash e1735a43fde0f8593862a4a6b0b0f289ae99f98c79974a429094a988c547787b` · `status: validated` · entrada `maint.oil_and_filter` `validated` / `executable: true` / `blocked_by: []` · 20 fuentes · 25 specs (19 `verified`, 5 `unverified`, 0 `quarantine`, 1 `deprecated`) · 27 estados (1 protegido, 7 auxiliares, 19 de progreso; **ninguno** con `initial: true`) · 9 partes · 11 herramientas · 3 consumibles · 1 procedimiento de 23 pasos (**ninguno opcional**) · 1 asset 2D · 4 aproximaciones de identificación · `unit_profile.status: incomplete` con los cuatro campos críticos poblados (year 2019, market España, transmission 6AT, engine_code FA20) · compilador **0 errores y 0 avisos**.
- **Aislamiento (reproducido):** pack `subaru-brz-zc6-2020` `pack_hash 37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`, `validated`, 24 pasos, 0 errores / 0 avisos, idéntico en dos compilaciones y **sin cambios** antes y después de esta auditoría. Este informe no toca el pack BRZ.
- **Fuera de ámbito:** no se modifica ningún archivo del entregable; no se re-verifica el PDF de OM18092S (no está en el workspace); no se audita el contenido de NCF, EWD, BRM, SDS ni de los boletines; **no se ha abierto navegador**: la verificación en navegador real que reporta Mavis (`?pack=toyota-gt86-zn6`, `validated`, controles habilitados, paso 1 ejecutado, sin errores de consola) **no es verificación de esta auditoría**.
- **Único archivo escrito en el workspace:** este informe. Temporales de verificación fuera del workspace: `C:/Users/usuario/AppData/Local/Temp/gt86-cierre-20261217/` (`probe.mjs`, `probe2.mjs`; sondas en memoria, sin escritura en el pack; `pack_hash` de ambos packs comprobado idéntico antes y después).

## 1. Método y entorno

- **Entorno:** Windows, PowerShell 7, Node ≥ 26 (`node:test` + type stripping), sin `node_modules`, sin Git, sin red.
- **Comandos ejecutados por esta auditoría:** `npm run validate:packs` (exit 0, dos veces: al inicio y al cierre); `npm test`; `npm run test:ui`; dos compilaciones `--json` independientes de cada pack; inventario de hashes, BOM y EOL de los 15 archivos del pack; comparación del `sha256` del SVG del pack con el de `packages/viewer-2d/assets/` y con `assets/licenses.yaml`; barridos de privacidad (con `findVinLikeTokens` del propio compilador) y de términos del BRZ.
- **Sondas en memoria (sin escribir en el pack):** compilación del pack real desde disco; sesión completa de `maint.oil_and_filter` con la API pública de `sim-core` (`createSession` / `applyAction` / `replay`); seis pruebas negativas fail-closed sobre copias en memoria del bundle y de los YAML; y cuatro perfiles de unidad (6AT del pack, 6MT, year 2012, market Japón).
- **Lecturas del entregable:** `pack.yaml` (íntegro), `states.yaml` (íntegro), `vehicle.yaml` (bloque `unit_profile`, tabla de specs con `value`/`unit`/`status`, bloques `lift.*`, `pending`), `sources.yaml` (coincidencias de residuos), `parts/parts.yaml`, `assets/licenses.yaml`, `procedures/cambio-aceite-y-filtro.yaml` (**731 líneas, leídas íntegras**), `procedures/cambio-aceite-y-filtro.md` (cabecera y bloques de estado), `README.md` (aviso persistente y secciones de pendientes, elevación, gates y validación), `tests/gt86-gates.test.ts` (cabecera, helpers y pruebas 8, 9 y 12), `apps/desktop/test/api.test.ts` (prueba «API (e1)»), `packages/pack-compiler/src/notice.ts`, `packages/sim-core/src/engine.ts` (orden gates → efectos, guard de `start_engine`, `lower_vehicle` y verificación final).

## 2. Estado reproducido

| # | Comprobación | Evidencia | Resultado |
|---|---|---|---|
| 2.1 | Validación de ambos packs | `npm run validate:packs` → exit 0; BRZ `37ce3352…` VÁLIDO 0/0; GT86 `e1735a43…` VÁLIDO, **0 errores y 0 avisos**, 4 aproximaciones declaradas | Reproducido |
| 2.2 | Suite completa | `npm test` → `tests 293 · pass 293 · fail 0` (6 870 ms) | Reproducido (293, no 287) |
| 2.3 | Suite de UI | `npm run test:ui` → `tests 51 · pass 51 · fail 0` (5 951 ms) | Reproducido (51, no 49) |
| 2.4 | Determinismo del `pack_hash` | dos compilaciones `--json` por pack: GT86 `e1735a43…` idéntico; BRZ `37ce3352…` idéntico; la compilación desde memoria coincide con la de disco; hashes idénticos al inicio y al final de la auditoría | Reproducido |
| 2.5 | Hashes, BOM y EOL del pack | 15 archivos: **sin BOM** y **EOL LF** en todos (`crlf = 0`) | Conforme |
| 2.6 | Identidad del asset 2D | `assets/gt86-lubrication-2d.svg` = 11 253 B, SHA-256 `4e2ec14cc02a8abfc3cac61d3c490e06db2921a1492b15b2ca372cb4b1c8c988`, **idéntico byte a byte** al de `packages/viewer-2d/assets/` y coincidente con el `sha256` de `assets/licenses.yaml` | Conforme; sin cambios |
| 2.7 | Privacidad | `findVinLikeTokens` sobre los 15 archivos del pack: **0 coincidencias**; además el compilador no emite ningún `E-PRIVACY` | Conforme |
| 2.8 | Datos ajenos (BRZ) | barrido `BRZ|Subaru|XF8S|ZC6|37ce3352`: coincidencias solo en referencias explícitamente no aplicables o de trazabilidad (`vehicle.yaml:111`, `:116`, `:429`, `:572`; `sources.yaml:190-200`, `:458`, `:598`; `README.md:3`, `:77`, `:84`, `:86`, `:119`; `assets/licenses.yaml:4`; `procedures/…yaml:6`; `procedures/…md:41`, `:73`, `:84`) | Conforme; ningún dato del BRZ se usa en specs, pasos ni catálogo |
| 2.9 | Recuentos | 25 specs (19/5/0/1), 27 estados, 9 partes, 11 herramientas, 3 consumibles, 23 pasos (0 opcionales), 1 asset, 4 aproximaciones, 10 `final_checks` (7 de estado + 3 `safety_gate`, incluido el gate de suelo) | Coincide con lo anunciado |
| 2.10 | Valores de seguridad no alterados | `vehicle.yaml`: 5,4 L (`:145`), 5,2 L (`:162`), 6,3 L solo llenado en seco (`:179`), `> 5` min (`:228`), 1,0 L (`:245`), 42 N·m (`:262`), 14 N·m (`:277`), 45 N·m (`:292`), 120 N·m (`:391`), 240 kPa (`:408`), SST `09228-22020` (`:449`), precondición de gato (`:426`); los cuatro números de pieza OEM siguen `unverified` con bloque `approximation` (`:320`, `:341`, `:362`, `:383`) | Intactos |
| 2.11 | Sesión completa del pack promovido | §5: 23/23 pasos aceptados, `session_completed`, `protected_at_end: false`, 10/10 `final_checks` | Reproducido |
| 2.12 | Aviso persistente | §3 (CP-D) y §6 (P3-N4): 6 párrafos, 4 816 caracteres, **idéntico** entre la extracción del README y el bundle | Conforme |

## 3. Verificación de las condiciones CP-A…CP-G

| Condición | Evidencia | Resultado |
|---|---|---|
| **CP-A** · corrección de P1-N1 | `procedures/cambio-aceite-y-filtro.yaml:114-142`: `checks: []` (`:129`) y `safety_gate: false` (`:138`), conservando los seis `effects`, la `instruction` y las siete `hints` (los cuatro avisos obligatorios y la pista de `vehicle.unloaded`); los seis estados siguen exigiéndose como precondición y `safety_gate` en `place_jack_stands` (`:143-186`) y cinco en la bajada (`:559-599`). Verificación empírica: la sesión arranca y el paso 1 se acepta (§5); la regresión simulada (gate restaurado en memoria) bloquea con `safety_gate_failed` y 0 pasos hechos, lo que confirma que la corrección es exactamente lo que habilita la ejecución | **CUMPLE** |
| **CP-B** · promoción mecánica | `pack.yaml:16` `status: validated`; `:163-168` entrada `maint.oil_and_filter` `status: validated` / `executable: true` / `blocked_by: []`; `procedures/cambio-aceite-y-filtro.yaml:57` `status: validated`; `brake.front_pads_and_discs` (`:171-172`, `planned` / `executable: false`) y `diag.p0301_misfire_cylinder_1` (`:180-181`, `draft` / `executable: false`) sin tocar | **CUMPLE** |
| **CP-C** · textos que dejarían de ser falsos | Actualizados: `pack.yaml` (descripción, comentario de cabecera, `open_blockers`, bloque `quality`), `vehicle.yaml` (spec de soporte, bloques `lift.*`, `pending`), `states.yaml` (cabecera y estado protegido), `sources.yaml`, `README.md` (cabecera, tabla de archivos, secciones de elevación, gates y validación), `procedures/…yaml` (cabecera y avisos) y `procedures/…md` (cabecera y bloques de estado). **Quedan tres residuos** de la clase «texto que la promoción vuelve falso»: §7 (P2-N2, P3-N5) y la actualización post-cierre (P3-N6) | **PARCIAL** (sustancialmente aplicada; residuos en §7) |
| **CP-D** · aviso persistente | `README.md:3-11`: primer bloque de cita reescrito en **6 párrafos**; extracción con `extractPersistentNotice` → `declared: true`, `source: README.md`, 6 párrafos, 4 816 caracteres, **sin** `draft` ni «no ejecutable»; conserva uso interno/local y «no es una guía de taller real», las cuatro aproximaciones `unverified` no usables en taller real, el perfil de unidad parcial con FA20 pendiente de confirmación en placa, la biblioteca Toyota TechDoc de uso personal no redistribuible, la limitación 6MT y «no sustituye al manual oficial» | **CUMPLE** |
| **CP-E** · veracidad del manifiesto | `pack.yaml:190` `last_reviewed: 2026-12-17`; `:192` `last_review_report` → `docs/reviews/2026-12-17-veredicto-separado-validated-gt86.md` (comentario `:191` con su SHA-256); `:193-201` `open_blockers` con **8 reservas** (perfil parcial y FA20, plan de mantenimiento/recordatorio, re-verificación de OM18092S p. 394, EPC de las 4 piezas OEM, licencia del asset 2D, **limitación 6MT P2-N1**, frenos sin redactar y caso P0301) — no se vació; `vehicle.yaml:600-610` `pending` coherente | **CUMPLE** |
| **CP-F** · suite en verde y pruebas adaptadas | `tests/gt86-gates.test.ts` (69 512 B, SHA-256 `a91f9a7c…`) con las pruebas (1), (3), (4), (9), (11), (12), (13) y (14) adaptadas al estado promovido; `apps/desktop/test/api.test.ts` (SHA-256 `e3383f45…`) con «API (e1)» (`:399-437`) reescrita como invariante «el núcleo acepta `start_session` si y solo si el manifiesto declara el procedimiento ejecutable»; `npm test` 293/293 y `npm run test:ui` 51/51 en verde | **CUMPLE** |
| **CP-G** · lo que NO debía cambiar | §2.9, §2.10 y §4: valores, 27 estados, 23 pasos, gates y efectos (salvo CP-A), `final_checks`, partes/herramientas/consumibles y assets intactos; sin coordenadas, distancias ni escala en la spec de soporte; sin freno ni palanca en `value`/`label` de la spec; las cuatro aproximaciones y sus cautelas sin cambios; `unit_profile.status` sigue `incomplete` y los campos pendientes no se han rellenado; 6MT no se declara habilitado; `engine.oil.quality_sn_plus_rm2098` sigue `unverified` y sin uso; `lift.parking_brake_rm2098_conflict` sigue `deprecated`; pack BRZ intacto | **CUMPLE** |
| **CP-H** · cierre | Este informe | Emitido (§8) |

## 4. Verificación de no regresión

| Invariante | Evidencia | Resultado |
|---|---|---|
| `prepare_vehicle` sin gate sobre sus propios efectos | `checks: []` (`:129`), `safety_gate: false` (`:138`); ninguna otra acción activa los seis estados (la regresión simulada bloquea con 0 pasos) | Conforme |
| Sin `initial: true` en ningún estado | bundle: `states_initial_true = []` (los 27 estados con `initial: false`) | Conforme |
| Pasos 19-23 y `final_checks` con gate de suelo | pasos 19-23 con `vehicle.supported_on_jack_stands == false` (`:601-730`) y `final_checks` (`:80-82` del bloque final: 7 de estado + 3 gates, el último de suelo). **Viveza probada** (§5, negativa E): un paso con `safety_gate` de paso = `false` (`inspect_oil_leaks`) bloquea con `safety_gate_failed` cuando el estado protegido está activo | Conforme |
| `lower_vehicle` con los mismos `support_points` | `:559-599`: `parameters.support_points: @spec(lift.support_points.jack_stand_locations_rm2098)`, idéntico al de la activación (`:143-186`); negativa C: con otros `support_points` la bajada bloquea y el estado protegido sigue activo | Conforme |
| Unión del filtro ordinaria y encadenada a 45 N·m | tres pasos no opcionales (`:331-407`): `_removed` → `_installed` → `_torqued`; el apriete es precondición de `clean_filter_seat` (`:408`), `lubricate_filter_gasket` (`:431`), `install_oil_filter` (`:455`), `start_engine_for_leak_check` (`:601`), `final_verification` (`:700`) y `final_checks`; 0 pasos con `optional` | Conforme |
| Valores 42/45/14 N·m, 5,4/5,2/6,3 L y SST 09228-22020 | §2.10 | Intactos |
| Sin freno ni palanca añadidos a la spec de soportes | `vehicle.yaml:568-569` (`label` y `value`): sin coordenadas, sin distancias, sin escala y sin mención a freno ni palanca; el rastro de freno/palanca sigue solo en `lift.parking_brake_rm2098_conflict` (`deprecated`) y en `origin`/`reservation` como trazabilidad | Conforme |
| Sin VIN ni datos personales | §2.7; `private_vin_ref: null` en el perfil del bundle | Conforme |
| SVG idéntico y coherente con licencias | §2.6 | Conforme |
| BOM/EOL de los archivos tocados | §2.5 (15/15 sin BOM, EOL LF) | Conforme |
| Barrido de datos del BRZ | §2.8 | Conforme |
| Escaneo de privacidad del compilador | §2.7 (0 coincidencias; 0 `E-PRIVACY`) | Conforme |
| Pack BRZ intacto | §2.1 y §2.4 (`37ce3352…`, 0/0, dos compilaciones idénticas) | Conforme |

## 5. Sonda de sesión completa y pruebas fail-closed (API pública, sin escribir en el pack)

**Sesión real del pack promovido** (`createSession` con el `unit_profile` del bundle, modo `learn`):

- `start_session` → `accepted` / `session_started`, estado `in_progress`, estado protegido `false`.
- **23/23 pasos aceptados**; el estado protegido solo está activo entre el paso 2 (activación) y el 18 (bajada) y vale `false` en los pasos 19-23.
- Cierre: código `session_completed`, `status: completed`, `blocking: null`, **`protected_at_end: false`**, 23/23 pasos `done`, **10/10 `final_checks` en `passed`**, evento `SessionCompleted`.
- Determinismo: dos `replay` del mismo pack, unidad y acciones producen el mismo resultado (digest `4878cbb78ceb7a7bed71db9443a88f2887f99f7039dbb825d02cbeb5603d3b93`) y el mismo `stateDigest` que el recorrido paso a paso; informe de sesión generado (31 258 caracteres).

**Pruebas negativas (copias en memoria del bundle o de los YAML; el pack en disco no se toca):**

| # | Hipótesis | Resultado observado | Veredicto |
|---|---|---|---|
| A | Spec de puntos de soporte degradada a `unverified` en el **bundle** | `start_session` → `blocked` `E-SPEC-UNVERIFIED` («no puede usarse en simulación»); estado protegido `false` | Fail-closed intacto |
| B | Spec degradada a `unverified` en el **YAML** (compilación desde memoria) | `ok = false`, **2 errores** `E-SPEC-UNVERIFIED` (pasos `place_jack_stands` y `lower_vehicle_and_remove_jack_stands`), **sin bundle** | Fail-closed intacto |
| C | Bajada con `support_points` distintos | `blocked` `E-SAFETY-GATE` («falta support_points coincidente con el paso de activación»); el estado protegido **sigue activo** | Fail-closed intacto |
| D | Arranque con el estado protegido activo (bajada sin desactivación) | `blocked` `E-SAFETY-GATE` («prohibido ejecutar start_engine con el estado protegido activo»); el estado protegido **sigue activo** | Fail-closed intacto |
| E | Viveza del gate de suelo en un paso con `safety_gate` de paso = `false` | `inspect_oil_leaks` (`safety_gate: false`) → `blocked` `safety_gate_failed` («la regla 'vehicle.supported_on_jack_stands == false' es falsa») | El gate de suelo **se evalúa** aunque el flag de paso sea `false` |
| F | Regresión de P1-N1 (gate de preparación sobre sus propios estados) | `blocked` `safety_gate_failed` en `prepare_vehicle`, sesión `blocked` con 0 pasos hechos | La corrección CP-A es lo que habilita la sesión |

**Perfiles de unidad (`probe2.mjs`):** perfil del pack (6AT) → `session_started`; **perfil 6MT → `session_started`** (la limitación P2-N1 sigue viva, §6); year 2012 → `blocked` `E-SPEC-COND`; market Japón → `blocked` `E-SPEC-COND`.

**Conclusión de §5:** la promoción **no ha abierto ningún agujero**: el pack declarado ejecutable ejecuta la sesión completa con todos los gates, y cada hipótesis de dato degradado, de `support_points` distintos, de arranque con el vehículo apoyado o de gate de suelo incumplido bloquea.

## 6. P2 y P3 residuales del veredicto separado

| Hallazgo | Estado | Evidencia |
|---|---|---|
| **P2-N1** · una unidad 6MT puede abrir sesión y ejecutar el procedimiento de 6AT | **VIVO y declarado como limitación** (no bloquea la unidad 6AT) | Reproducido en §5: perfil 6MT → `session_started`; year 2012 y market Japón → `E-SPEC-COND`. Declarado en `pack.yaml` (`open_blockers`, entrada «Limitación declarada P2-N1»), en el aviso persistente (párrafo 5) y en `vehicle.yaml`/`states.yaml` («6MT no se habilita»). **No verificado por esta auditoría:** la guarda efectiva en la app que impide enviar un perfil 6MT (solo se ha comprobado que el pack lo declara y que el núcleo no lo bloquea) |
| **P3-N3** · `last_review_report` desactualizado | **CERRADO** | `pack.yaml:191-192`: apunta al veredicto separado de 2026-12-17 con su SHA-256 `b8cf93d3…` |
| **P3-N4** · aviso persistente en un único párrafo denso | **CUMPLIDO** | 6 párrafos, 4 816 caracteres, extracción **íntegra** (el texto del bundle es idéntico al extraído: no se pliega ni se trunca). **Cumple y supera lo que exige el BRZ**, cuyo aviso persistente es un único párrafo de 343 caracteres; el del GT86 conserva además todas las reservas de seguridad (uso interno, no guía de taller, aproximaciones, perfil parcial, TechDoc no redistribuible, 6MT y gates no físicos) |

## 7. Hallazgos nuevos

### P2-N2 · El README del pack promovido sigue declarando «obligatorio antes de `validated`/`executable: true`» tres verificaciones que el propio manifiesto declara reservas no bloqueantes

- **Condición que lo dispara:** lectura del `README.md` del pack tras la promoción (o de la tabla de archivos del pack en modo autor).
- **Impacto observado:** el pack está `validated` y el procedimiento `executable: true` mientras el README afirma que (a) la confirmación del código de motor en la placa es «obligatoria antes de `validated`/`executable: true` (QA 2026-12-17, P2-01)» y (b) acabado, kilometraje, modificaciones, historial y adaptador OBD son «datos pendientes para la unidad real y antes de `validated`/`executable: true` (QA 2026-12-17, P2-02)». Esas mismas verificaciones figuran como **reservas declaradas no bloqueantes** en `pack.yaml` (`open_blockers`, primera entrada), en `vehicle.yaml:41` y en el aviso persistente. El pack promovido contiene, por tanto, una contradicción interna sobre su propia legitimidad: un lector puede concluir que la promoción es inválida o, a la inversa, que los pendientes están cubiertos. **No afecta a ningún valor, gate, efecto, precondición, estado ni bloqueo**, y no llega al texto que ve el usuario de la app (el aviso persistente no contiene esas frases).
- **Evidencia reproducible:** `vehicle-packs/toyota-gt86-zn6/README.md:70` («…no bloqueante para G0 y obligatoria antes de `validated`/`executable: true` (QA 2026-12-17, P2-01)»), `README.md:92` («…datos pendientes para la unidad real y antes de `validated`/`executable: true`… (QA 2026-12-17, P2-02)») y `README.md:93` («…pendiente no bloqueante para G0 y obligatorio antes de `validated`/`executable: true` (QA 2026-12-17, P2-01)»), frente a `pack.yaml:194` (primera entrada de `open_blockers`) y `vehicle.yaml:41` («…asumidos como reserva declarada por decisión del propietario (2026-12-17) y no bloqueantes para el perfil 6AT de simulación…»). Contexto adicional: `README.md:86` cita las condiciones residuales P2-01/P2-02 del cierre de G0 («obligatoria antes de `validated`»; «mantener exigible el perfil completo antes de `validated`») como cita histórica del informe de G0, sin señalar que la decisión del propietario de 2026-12-17 las convirtió en reservas no bloqueantes.
- **Severidad:** **P2** (veracidad del entregable promovido y de una condición declarada bloqueante —CP-C—; sin impacto de seguridad ni de contrato). **Hecho verificado.** Propietario: Archivista de Vehicle Packs.

### P3-N5 · La guía narrativa sigue presentándose como «borrador de trabajo» del «futuro procedimiento»

- **Condición:** lectura de `procedures/cambio-aceite-y-filtro.md` tras la promoción.
- **Impacto observado:** la cabecera (`:3-5`) declara el documento alineado con el procedimiento `validated`/`executable: true`, pero `:6` sigue diciendo «Este documento es un **borrador de trabajo** para organizar la verdad documental y **el futuro procedimiento**. No debe usarse como guía de taller todavía». La segunda mitad sigue siendo cierta (el pack no es una guía de taller); «el futuro procedimiento» ya no lo es: el procedimiento estructurado existe, está `validated` y es ejecutable.
- **Evidencia reproducible:** `vehicle-packs/toyota-gt86-zn6/procedures/cambio-aceite-y-filtro.md:6`, en contraste con `:3-4` y con `README.md:34` («Guía narrativa de simulación (no ejecutable por sí sola; no es una guía de taller real)»).
- **Severidad:** **P3** (residuo textual dentro del pack; sin efecto en la sesión ni en el aviso persistente). **Hecho verificado.**

### P3-N6 · Cinco frases «la verificación de cierre de QA (CP-H) queda pendiente de solicitud» y la instrucción de no presentar el pack como ejecutable quedan obsoletas al emitirse este informe

- **Condición:** emisión de esta verificación de cierre (CP-H).
- **Impacto observado:** el aviso persistente (que **se muestra en el informe de sesión de la app**), el README y la guía narrativa afirman que la verificación de cierre está pendiente y que «hasta que se emita esa verificación de cierre, el pack no debe presentarse como ejecutable ante el usuario final». Era cierto en el momento de la promoción; deja de serlo con este informe, que la emite con veredicto **PARTIAL** y una condición editorial (§8).
- **Evidencia reproducible:** `vehicle-packs/toyota-gt86-zn6/README.md:5` (párrafo 2 del aviso persistente), `README.md:106`, `README.md:138` («[Pendiente para QA · CP-H]»); `procedures/cambio-aceite-y-filtro.md:3`, `:136` y `:179`.
- **Severidad:** **P3** (texto desactualizado, uno de ellos visible para el usuario; sin efecto en gates, valores ni bloqueos). **Hecho verificado.**

## 8. Veredicto de cierre

- **Cierre técnico de la promoción (seguridad, contrato, fail-closed, determinismo y sesión): PASS.** El pack promovido compila 0/0, es determinista, ejecuta la sesión completa (23/23, `session_completed`, `protected_at_end: false`, 10/10 `final_checks`) y conserva íntegro el comportamiento fail-closed en las seis hipótesis negativas probadas (§5). CP-A, CP-B, CP-D, CP-E, CP-F y CP-G están **efectivamente aplicadas** y no se ha colado ninguna regresión (§3 y §4). P1-N1 queda **cerrado** en el pack.
- **Cierre documental (CP-C): PARTIAL.** Sustancialmente aplicado, con tres residuos: **P2-N2** y **P3-N5** (textos del pack que la promoción volvió falsos) y **P3-N6** (textos que este informe vuelve falsos).
- **Veredicto de cierre global: PARTIAL** (0 P0 · 0 P1 · 1 P2 · 2 P3 nuevos; P2-N1 vivo y declarado; P3-N3 y P3-N4 cerrados/cumplidos).

**¿Queda verificada la promoción para que el pack GT86 se presente como `validated` / `executable: true` (uso interno/simulación, no taller real)?**

- **Sí en lo técnico y de seguridad:** el pack puede mantener `status: validated` y `maint.oil_and_filter` `executable: true` para **simulación de uso interno**, porque ningún hallazgo afecta a valores, estados, pasos, gates, efectos, precondiciones, `final_checks`, bloqueos, privacidad ni licencias, y porque el fail-closed se ha reproducido. La promoción no ha abierto ningún agujero.
- **No en lo documental, hasta aplicar CP-I:** el pack **no debe presentarse como «promoción íntegramente verificada»** ni usarse su README/aviso como texto definitivo ante el usuario final mientras sigan vivos P2-N2, P3-N5 y P3-N6. En ningún caso el pack es una guía de taller real.

**Condición de cierre (CP-I, obligatoria y puramente editorial; no bloquea la simulación interna):** en una sola pasada, sin tocar valores, estados, pasos, gates, efectos, `final_checks`, partes, herramientas, consumibles ni assets: (1) reescribir `README.md:70`, `:92` y `:93` para que reflejen la decisión del propietario (reservas declaradas no bloqueantes) y, si se desea, matizar la cita histórica de `README.md:86`; (2) actualizar `procedures/cambio-aceite-y-filtro.md:6` («borrador de trabajo» / «futuro procedimiento»); (3) sustituir las cinco frases de «CP-H pendiente de solicitud» y la instrucción de `README.md:138` por el veredicto de este informe (PARTIAL, con CP-I), en el aviso persistente, en el README y en la guía narrativa; (4) si el proyecto lo desea, apuntar `quality.last_review_report` a este informe (ello cambia el `pack_hash`). Re-verificación de QA limitada a la pasada: `npm run validate:packs` (0/0 en ambos packs), doble compilación con el nuevo `pack_hash` estable, `npm test`, `npm run test:ui` y comprobación de que el aviso persistente se extrae íntegro y sin `draft`/«no ejecutable».

**Escalado (docs/07-calidad-seguridad-legal.md §4):** corresponde a Mavis registrar que el propietario ordenó la promoción, que QA la verificó técnicamente y que el cierre documental queda condicionado a CP-I.

## 9. Pendientes declarados que siguen vigentes (no bloqueantes para la simulación)

1. Perfil de unidad parcial y declarado (`status: incomplete`): confirmación del código de motor FA20 en la etiqueta/placa de la unidad (sin VIN en el repositorio); mes de primera matriculación, acabado, kilometraje, modificaciones, historial de mantenimiento y adaptador OBD pendientes y no fabricados.
2. Plan de mantenimiento e intervalo exacto sin confirmar (S-005 candidato; reserva P2-1 de aplicabilidad de OM18092S al MY2019) y recordatorio de mantenimiento sin verificar.
3. Re-verificación de OM18092S p. 394 cuando el PDF esté disponible.
4. Fidelidad de los cuatro números de pieza OEM con catálogo EPC/FRT oficial (2019 6AT, por VIN; el VIN nunca entra en el pack): aproximaciones ADR-0014, usables en simulación con aviso «Aprox.» y nunca en taller real.
5. Licencia de publicación del asset 2D pendiente de decisión del usuario (registro veraz de uso interno en `assets/licenses.yaml`).
6. **Limitación P2-N1 (viva):** una unidad 6MT puede abrir sesión y ejecutar el procedimiento de 6AT; el perfil 6MT no se habilita y la guarda efectiva en la app no está verificada por esta auditoría.
7. Procedimiento de frenos sin redactar y caso P0301 sin causa oculta ni pruebas definidas.

## 10. No verificado y qué se necesita

| # | Qué no se ha verificado | Qué se necesita |
|---|---|---|
| 1 | El comportamiento en navegador de la app con `?pack=toyota-gt86-zn6` (sesión, paso 1, paso 2 activo, consola, peticiones fallidas) que reporta Mavis | Verificación en navegador por QA/UX; **esta auditoría no la reproduce** |
| 2 | La guarda efectiva que impide a la app abrir sesión con un perfil 6MT (P2-N1) | Prueba de la app o guarda en el contrato; hoy solo consta la declaración del pack |
| 3 | El texto literal de OM18092S p. 394 (y pp. 396-397, 554-555, 562) | El PDF de OM18092S en el workspace |
| 4 | La escala real de la ilustración `D105260E01` y cualquier distancia | Confirmación de Toyota o fuente con cotas; la spec **no debe declarar distancias** |
| 5 | La identidad anatómica del elemento transversal delantero donde está el símbolo del gato | Fuente oficial con el nombre de la pieza o despiece |
| 6 | La fidelidad de los cuatro números de pieza OEM con catálogo EPC/FRT oficial | Catálogo oficial por VIN (el VIN nunca entra en el pack) |
| 7 | La licencia de publicación del asset 2D | Decisión del usuario |
| 8 | La confirmación del código de motor en la placa de la unidad y los campos pendientes del perfil | Dato del usuario (sin VIN en el repositorio); declarado reserva no bloqueante |
| 9 | Si el tema `RM1000000011C43` o el `IGGK` marcan la unión del filtro como condicional en alguna variante o nota no visible | Revisión del tema de la variante 201903; los pasos no deben marcarse opcionales (no lo están) |

## 11. Anexo · hashes y evidencia

- **Pack GT86 (15 archivos; sin BOM, EOL LF):** `pack.yaml` `10acc18dcb53696cc47d2f5f54b04622b31f8425d855ae571dfb54a1e0318a21` (15 841 B) · `README.md` `6b2f7d8344fbeb49854c190b72713241826a7d4f58e2ed61f38b7c8dccc73c93` (43 716 B) · `sources.yaml` `361d1b0f0b63e5b37c419b53f23289cbdb7e2a5a114d386209bb76cb77d2792d` (39 844 B) · `states.yaml` `e00c106e84d2756d601f74250e103aa1a502081516d4f27bd410af90d2d5f7cd` (10 157 B) · `vehicle.yaml` `59ebddd9974f156d6725f22f3176d61066cf0ecdee8ba2a36269d7da6434e710` (66 954 B) · `parts/parts.yaml` `8e056d37b6e45c6330c88186478d6e501d318e5b7af6d03a0f54a87799af4b33` (3 936 B) · `tools/tools.yaml` `e2f05a6db0ee6c53de57ff3419f14525a90c52d873b4d55b06c6cfc1de483319` (3 014 B) · `consumables/consumables.yaml` `35b3ecd08512e97f8c9c1c8e6c8c4c868c3c25c872c0c54f4f75a90ce3f887ef` (1 065 B) · `procedures/cambio-aceite-y-filtro.yaml` `9bc546d09b6a810c2860755005edc62b6cd5897c2ea6ef3c10c8ed73f1289618` (47 414 B) · `procedures/cambio-aceite-y-filtro.md` `026e28faa0e24d4c457e60e1ecfe4478090736929db33d72c1ae866ee7742382` (65 618 B) · `assets/gt86-lubrication-2d.svg` `4e2ec14cc02a8abfc3cac61d3c490e06db2921a1492b15b2ca372cb4b1c8c988` (11 253 B) · `assets/licenses.yaml` `e4c3b76e7ff28bc98e0ddc1af88122fdbd82d83d42fae18bcb0f8ab6b82c080e` (1 377 B) · `diagnostics/_plantilla.md` `6f0931da79a435e42a9a2ee968aa5d3d8bea5bf1b398818d444edede3986ae52` · `diagnostics/p0301-fallo-encendido.md` `7da857b935e2601e4d78ec2a40d978a56d2f4ea0a2d8cd942cb93f0ff8b79623` · `procedures/_plantilla.md` `9d6e53842d1122d491f282bf5952437f4ca8c5fd96a9b849f8fe34a578c0e956`.
- **Hashes de pack:** GT86 `e1735a43fde0f8593862a4a6b0b0f289ae99f98c79974a429094a988c547787b` (dos compilaciones `--json` idénticas, coincidente con la compilación desde memoria y estable durante toda la auditoría) · BRZ `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190` (dos compilaciones idénticas; sin cambios).
- **Sondas (fuera del workspace):** `C:/Users/usuario/AppData/Local/Temp/gt86-cierre-20261217/probe.mjs` y `probe2.mjs`. Resultados: sesión 23/23 `session_completed`, `protected_at_end: false`, 10/10 `final_checks`; digest de replay `4878cbb78ceb7a7bed71db9443a88f2887f99f7039dbb825d02cbeb5603d3b93`; negativas A (`E-SPEC-UNVERIFIED` en el bundle), B (2 `E-SPEC-UNVERIFIED` en el compilador, sin bundle), C (`E-SAFETY-GATE`, estado protegido intacto), D (`E-SAFETY-GATE`, estado protegido intacto), E (`safety_gate_failed` en un paso con flag de paso `false`) y F (`safety_gate_failed` con 0 pasos); perfiles: 6AT `session_started`, 6MT `session_started`, year 2012 y market Japón `blocked` `E-SPEC-COND`; privacidad: 0 coincidencias en 15 archivos.
- **Pruebas y núcleo (no modificados por esta auditoría):** `tests/gt86-gates.test.ts` SHA-256 `a91f9a7cec0c4caff5e1220a59fb80679ee932abc49f877d8e4ecb64f667b513` (69 512 B) · `apps/desktop/test/api.test.ts` `e3383f4599abe19ec74dbf5491676ac36fefc90da9b7d4876e004a82a408e8ab` (51 441 B; «API (e1)» en `:399-437`) · `apps/desktop/test/ui-smoke.test.ts` `a9a5232c49b6ec16bd3d8c16c6be11cf91b0d6cb449dc72db8a22163375beca9` (55 520 B) · `packages/sim-core/src/engine.ts` `d293c2d69aa2f6f3d2f5557804668e55caa24ff3bb7bf6b29841e8dc0496171b` (75 800 B) · `packages/pack-compiler/src/notice.ts` `b9e6b0ea872e18e3137dbcba552ebaaee1fa94df1e8bfd14da344f38e3f498db`.
- **Contrato y núcleo consultados:** `packages/sim-core/src/engine.ts` (los `checks` de tipo `safety_gate` se evalúan siempre, con independencia del flag de paso `safety_gate`; guard de `start_engine` con el estado protegido activo; coincidencia de `support_points` en `lower_vehicle`; verificación final con `safety_gate`) y `packages/pack-compiler/src/notice.ts` (extracción del primer bloque de cita del README con conservación de párrafos).
- **Reproducido en esta pasada:** `npm run validate:packs` exit 0 (BRZ 0/0; GT86 0 errores / 0 avisos) · `npm test` 293/293 · `npm run test:ui` 51/51 · `pack_hash` estable en ambos packs · 15 archivos sin BOM y con EOL LF · SVG idéntico byte a byte y con `sha256` coincidente con `assets/licenses.yaml` · barrido de VIN del compilador: 0 coincidencias · barrido de datos del BRZ: solo referencias no aplicables o de trazabilidad · sesión completa 23/23 con 10/10 `final_checks` · seis pruebas negativas fail-closed.
- **SHA-256 de este informe:** se entrega en el acta de la sesión de QA (no puede ir dentro del propio archivo); si el proyecto lo desea, `quality.last_review_report` del pack puede apuntar a este informe en la pasada CP-I.
