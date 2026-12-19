# Re-auditoría independiente · corrección de la vertical v0.2 del pack GT86 (ZN6) y spec de puntos de soporte RM2098 · 2026-12-17

- **Autor:** Verificador de Seguridad y Calidad (`qa-safety-verifier`), auditoría independiente; no edita el entregable.
- **Fecha:** 2026-12-17.
- **Objeto auditado:** (1) la corrección aplicada por el Archivista a `vehicle-packs/toyota-gt86-zn6/` tras la auditoría del mismo día; (2) la promovibilidad a `verified` de la spec `lift.support_points.jack_stand_locations_rm2098` (`vehicle.yaml:560-575`); (3) la prueba `tests/gt86-gates.test.ts` (10 pruebas) añadida por el Arquitecto; (4) la integración del visor 3D y del modo consulta en `apps/desktop`; (5) el alcance de la puerta `validated` / `executable: true`; (6) la reproducción de `npm run validate:packs`, `npm test`, `npm run test:ui`, hashes, BOM/EOL y barridos de privacidad y de datos ajenos.
- **Informe previo de referencia:** `docs/reviews/2026-12-17-auditoria-vertical-gt86-v0-2-y-puntos-soporte-rm2098.md` (SHA-256 `1cd08b05e2c8d3deb77a45c33fd62b480f5d90222ccc9965b88db597d3ab3f33`; veredicto PARTIAL: 0 P0 · 1 P1 · 4 P2 · 7 P3; condiciones C-01…C-07 en §3.5 y hallazgos en §6).
- **Estado del pack auditado (reproducido en esta pasada):** `pack_hash cfc792c939816cb107bc2eb571addecf0b17844234aa820f85d2aea721154407` · 20 fuentes · 25 specs (18 `verified`, 6 `unverified`, 0 `quarantine`, 1 `deprecated`) · 27 estados · 9 partes · 11 herramientas · 3 consumibles · 1 procedimiento de 23 pasos (**ninguno opcional**) · 1 asset 2D · 4 aproximaciones · `status: draft`, `maint.oil_and_filter` `executable: false` · compilador **0 errores y 2 avisos** (`E-SPEC-UNVERIFIED` en `steps/1` y `steps/17`, ambos por la spec candidata).
- **Aislamiento (reproducido):** pack `subaru-brz-zc6-2020` `pack_hash 37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`, `validated`, 24 pasos, 0 errores / 0 avisos, idéntico en dos compilaciones. Este informe no toca el pack BRZ.
- **Fuera de ámbito:** no se modifica ningún archivo del entregable; no se emite veredicto favorable para `validated` ni `executable: true`; no se re-verifica el PDF de OM18092S (no está en el workspace); no se audita el diseño visual ni se ha abierto un navegador (ver §11); no se audita el contenido de NCF, EWD, BRM, SDS ni de los boletines.
- **Único archivo escrito en el workspace:** este informe. Temporales de verificación fuera del workspace: `C:/Users/usuario/AppData/Local/Temp/gt86-reaudit-20261217/` (`probe.mjs`, `probe2.mjs`; sondas en memoria, sin escritura en el pack).

## 1. Método y entorno

- **Entorno:** Windows, PowerShell 7.6.11, Node ≥ 26 (`node:test`), sin `node_modules`, sin Git, sin red.
- **Comandos ejecutados:** `npm run validate:packs` (exit 0); `npm test` (287 pruebas, 287 pass, 0 fail); `npm run test:ui` (49 pruebas, 49 pass, 0 fail); dos compilaciones `--json` independientes de cada pack; inventario de hashes, BOM y EOL de los 15 archivos del pack; comparación byte a byte del SVG del pack con `packages/viewer-2d/assets/`; barridos de VIN y de términos del BRZ.
- **Sondas en memoria (sin escribir en el pack):** compilación del pack desde memoria (`compilePackFromFiles`) en cuatro variantes: (a) tal cual; (b) spec candidata promovida a `verified`; (c) spec promovida + manifiesto y procedimiento `validated`/`executable: true`; (d) igual que (c) con `blocked_by` vaciado. Ninguna variante escribe en disco; el `pack_hash` del pack en disco se comprobó intacto después.
- **Lecturas de fuente primaria (biblioteca privada, solo lectura, sin reproducir contenido):** `biblioteca-privada/GT86/RM2098-ES/topics/rm1000000011c43.html` (líneas 72, 95, 123, 153, 158, 238, 246, 254) para reconfirmar pares, SST y capacidades.
- **Lecturas del entregable:** `pack.yaml`, `vehicle.yaml` (specs de par, capacidad, calidad, espera, nivel, tuercas, presión, precondición de gato y bloque `lift.*` completo), `sources.yaml` (S-011 y S-020), `states.yaml`, `parts/parts.yaml`, `tools/tools.yaml`, `procedures/cambio-aceite-y-filtro.yaml` (731 líneas), `procedures/cambio-aceite-y-filtro.md` (cabecera), `README.md`, `assets/licenses.yaml`; `tests/gt86-gates.test.ts` (526 líneas); `apps/desktop/server.ts`, `apps/desktop/src/api.ts` (rutas y `resolveModelFile`), `apps/desktop/public/app.js` (modo consulta y hotspots), `apps/desktop/public/index.html` (atribución); `packages/viewer-3d/README.md` (§15.1 y línea 211); `docs/schemas/README.md:52` (regla de `blocked_by`).

## 2. Estado reproducido

| # | Comprobación | Evidencia | Resultado |
|---|---|---|---|
| 2.1 | Validación de ambos packs | `npm run validate:packs` → exit 0; BRZ `37ce3352…` VÁLIDO 0/0; GT86 `cfc792c9…` VÁLIDO, 0 errores, 2 avisos `E-SPEC-UNVERIFIED` (`steps/1` y `steps/17`) | Reproducido; coincide con lo anunciado |
| 2.2 | Suite completa | `npm test` → `tests 287 · pass 287 · fail 0` (5 755 ms) | Reproducido |
| 2.3 | Suite de UI | `npm run test:ui` → `tests 49 · pass 49 · fail 0` (4 596 ms) | Reproducido |
| 2.4 | Determinismo del `pack_hash` | dos compilaciones `--json` por pack: GT86 `cfc792c9…` idéntico; BRZ `37ce3352…` idéntico; además la compilación desde memoria coincide con la de disco | Reproducido |
| 2.5 | Hashes, BOM y EOL del pack | 15 archivos: **sin BOM** y **EOL LF** en todos (`crlf = 0`) | Conforme |
| 2.6 | Identidad del asset 2D | `assets/gt86-lubrication-2d.svg` = 11 253 bytes, SHA-256 `4e2ec14cc02a8abfc3cac61d3c490e06db2921a1492b15b2ca372cb4b1c8c988`, **idéntico byte a byte** al de `packages/viewer-2d/assets/` y al `sha256` de `assets/licenses.yaml` | Conforme; sin cambios |
| 2.7 | Privacidad | barrido de patrones con forma de VIN (17 caracteres) sobre todo el pack: **0 coincidencias** | Conforme |
| 2.8 | Datos ajenos (BRZ) | barrido `BRZ|Subaru|XF8S|ZC6|37ce3352`: solo referencias explícitamente no aplicables (`sources.yaml:188-200`, `vehicle.yaml:111`, `:116`, `:425`) y notas de trazabilidad (`vehicle.yaml:565`, `README.md:74`, `procedures/cambio-aceite-y-filtro.yaml:3`) | Conforme; ningún dato del BRZ se usa en specs, pasos ni catálogo |
| 2.9 | Recuentos | 25 specs (18/6/0/1), 27 estados (1 protegido, 7 auxiliares, 19 de progreso), 9 partes, 11 herramientas, 3 consumibles, 23 pasos (0 opcionales), 1 asset, 4 aproximaciones | Coincide con lo anunciado |
| 2.10 | Valores verificados no alterados | `vehicle.yaml`: 42 N·m (`:258`), 14 N·m (`:273`), 45 N·m (`:288`), SST `09228-22020` (`:445`), 5,4 L (`:141`), 5,2 L (`:158`), 6,3 L (`:175`), calidad API (`:207`), `> 5` min (`:224`), 1,0 L (`:241`), 120 N·m (`:387`), 240 kPa (`:404`), precondición de gato (`:422`) | Intactos; reconfirmados contra `rm1000000011c43.html:72/95/123/153/158/238/246/254` |
| 2.11 | Cambios respecto de la auditoría previa | comparación con los hashes del §9 del informe previo: cambian `pack.yaml`, `vehicle.yaml`, `sources.yaml`, `states.yaml`, `parts/parts.yaml`, `tools/tools.yaml`, el `.yaml` y el `.md` del procedimiento y `README.md`; **no cambian** `consumables/consumables.yaml`, `assets/gt86-lubrication-2d.svg` ni `assets/licenses.yaml` | Coherente con el alcance de la corrección |
| 2.12 | Ausencia de copias de la biblioteca privada en el repo versionable | `packages/viewer-3d/assets` **no existe**; el GLB (37 399 636 B, SHA-256 `808EADC1618B08F79A478560CFBE5A03F1ADF066ABB924C0ED06BBB185FE0FC5`, coincide con `docs/3d-fuentes-modelo-gt86.md:40`) y `ATRIBUCION.md` siguen solo en `biblioteca-privada/GT86/modelos-3d/mpgs-toyota-gt86-ccby/`; `.gitignore:22` excluye `biblioteca-privada/` | Conforme |

## 3. Verificación de las condiciones C-01…C-07 sobre la spec candidata

| Condición | Evidencia | Resultado |
|---|---|---|
| **C-01 (bloqueante, P1-01)** | `vehicle.yaml:562`: «Gato: delante en el centro del vehículo, sobre el travesaño delantero, por delante de las ruedas delanteras (delante del eje delantero); y detrás en la zona del diferencial». No aparece «travesaño central» ni «bajo el eje delantero» en ningún archivo del pack (barrido). El mismo texto se repite en `procedures/cambio-aceite-y-filtro.yaml:145` y `:179`, `pack.yaml:158` y `README.md:109` | **CUMPLE**; P1-01 **cerrado** |
| **C-02** | `vehicle.yaml:562` («Posiciones descritas sin coordenadas; la ilustración no se reproduce») y `:572` (`reservation`): «procede de la lectura visual de la ilustración D105260E01 (sin escala…)», «No se permite derivar distancias de la ilustración; el manual prevalece» | **CUMPLE** |
| **C-03** | `vehicle.yaml:562`: calzos, protección de goma, «aplicar el gato y los soportes exactamente en las posiciones especificadas», «nunca trabajar con el vehículo sostenido solo por el gato». Ninguna mención a freno de estacionamiento ni palanca en la spec candidata (el rastro sigue solo en `lift.parking_brake_rm2098_conflict`, `deprecated`) | **CUMPLE** |
| **C-04** | `vehicle.yaml:575` `source_refs: [S-020]`; `conditions` (`:567-571`) idénticas campo a campo a las de `lift.rm2098_lift_precautions` (`:531-535`) | **CUMPLE** |
| **C-05** | Aviso obligatorio 4 y pistas: `procedures/cambio-aceite-y-filtro.yaml:38`, `:134`, `:595`, `:723`; `reservation` y `note` de `lift.rm2098_lift_precautions`: `vehicle.yaml:536-537`; notas de S-020: `sources.yaml:618-624`; `README.md:74`, `:109`, `:85`. Ninguno afirma ya que las posiciones «aún NO se han registrado» ni que la spec «sigue ausente» | **CUMPLE en el pack**; queda un residuo fuera del pack (P3-N2, §7) |
| **C-06** | `pack.yaml:12` `status: draft`; `:152-153` procedimiento `status: draft` / `executable: false`; `procedures/cambio-aceite-y-filtro.yaml:45` `status: draft`; los pasos bajo el vehículo siguen exigiendo `vehicle.supported_on_jack_stands` | **CUMPLE** |
| **C-07** | `vehicle.yaml:572-573`: «Las coordenadas del modelo 3D del visor (hoy no vinculado al pack) son ilustrativas y no son dato del pack; si algún día se vincula, manda la spec verificada»; `packages/viewer-3d/README.md:375-379` (§15.1); el pack no declara `model_3d` (compilador: «modo 2D», 1 asset); `apps/desktop/public/app.js:2070-2075` pinta los hotspots de apoyo como **bloqueados** mientras no exista spec verificada en `lift.support_points.*` | **CUMPLE** |

**Conclusión de §3:** la spec candidata satisface C-01…C-07 tal como están redactadas. El defecto de seguridad P1-01 (posición delantera del gato) está corregido y es coherente en los cuatro lugares donde el texto se muestra.

## 4. Estado de los hallazgos de la auditoría previa

| Hallazgo | Estado | Evidencia |
|---|---|---|
| **P1-01** · posición delantera del gato | **CERRADO** | `vehicle.yaml:562` y §3 |
| **P2-01** · pasos de la unión del filtro opcionales y sin encadenar | **CERRADO en el mecanismo**; residuo textual P3-N1 | 0 pasos con `optional` en el pack (barrido); `procedures/cambio-aceite-y-filtro.yaml:331-407` (extracción → instalación → apriete, con `engine.oil_filter_union_removed` → `_installed` → `_torqued`, precondiciones encadenadas); el apriete es precondición de `clean_filter_seat` (`:418`), `lubricate_filter_gasket` (`:441`), `install_oil_filter` (`:464`), `start_engine_for_leak_check` (`:613`) y `final_verification` (`:710`), y `final_checks` (`:80-82`). Contradicción con `engine.oil.change_sequence` (`vehicle.yaml:488-502`) eliminada |
| **P2-02** · «vehículo sin carga» fuera de los gates | **CERRADO** | `states.yaml:48-52` declara `vehicle.unloaded` (`source_refs: [S-020]`, bnh:39); efecto de `prepare_vehicle` (`procedures/…yaml:116`) con `safety_gate` (`:128-129`); precondición (`:157`) y gate (`:174-175`) de `place_jack_stands`; instrucción con «las seis condiciones» (`:104`) y pista con bnh:39 (`:135`, `:178`) |
| **P2-03** · textos de reserva y de estado desactualizados | **CERRADO en el pack**; residuo fuera del pack P3-N2 | §3, fila C-05 |
| **P2-04** · coordenadas del 3D frente a «sin coordenadas» | **CERRADO en registro, dictamen y coordinación** | §3, fila C-07 |
| **P3-01** · párrafo desactualizado del `.md` | **CERRADO** | `procedures/cambio-aceite-y-filtro.md:4` (18 `verified`, 6 `unverified`, «La vertical estructurada v0.2 ya existe», 27 estados, 23 pasos ninguno opcional) |
| **P3-02** · atribución de la protección de goma a `D105260E01` | **CERRADO** | `vehicle.yaml:565`: «El requisito de protección de goma es textual (bnh:70) y su ilustración en el tema es D103831E01 (bnh:68-70); no se atribuye a D105260E01»; también `procedures/…yaml:177` y `README.md:109` |
| **P3-03** · terminología «travesaño central» | **CERRADO** | barrido sin coincidencias; se usa «travesaño delantero» |
| **P3-04** · paso de soportes redactado antes de existir spec verificada | **SE MANTIENE** (neutralizado por diseño) | `procedures/…yaml:143-187`; el compilador convierte el aviso en error si el procedimiento es ejecutable (verificado en §9) y el motor exige spec verificada |
| **P3-05** · sin prueba de los gates de la vertical GT86 | **CERRADO** | `tests/gt86-gates.test.ts` (10 pruebas; §5) |
| **P3-06** · `tool.wrench` sin fuente | **CERRADO** | `tools/tools.yaml:5-7` y `:40` («requisito operativo del proyecto… no es dato del manual»); `procedures/…yaml:348`, `:374` |
| **P3-07** · S-011 con el mismo identificador en los dos packs | **CERRADO** | `sources.yaml:200`: «la cita cruzada se hace siempre por pack_id + source_id (subaru-brz-zc6-2020/S-011 frente a toyota-gt86-zn6/S-011)» |

## 5. Evaluación de `tests/gt86-gates.test.ts` (P3-05)

**Lo que la prueba hace (verificado por lectura y por la salida de `npm test`):** compila el pack real una vez (solo lectura) y ejercita: (1) bloqueo de `start_session` por `draft` / `executable: false` con el motivo real del núcleo; (2) rechazo de cinco acciones directas (incluidas `place_tool`, `lower_vehicle` y `set_state` sobre el estado protegido) sin efectos; (3) `status: unverified` de la spec candidata y ausencia de cualquier spec verificada en `lift.support_points.*`, más los avisos del compilador; (4) copia hipotética **en memoria** del manifiesto y del procedimiento promovidos, comprobando que el aviso pasa a error y que el pack en disco no cambia; (5) el paso de activación exige EPI con `safety_equipment`, precondiciones y `support_points` del namespace reservado; (6) todos los pasos entre activación y bajada exigen el estado protegido y ninguno lo modifica; (7) la bajada usa los mismos `support_points` y es el único camino de desactivación; (8) el arranque y todos los pasos posteriores exigen el vehículo en el suelo, y `final_checks` también; (9) determinismo de `replay` y de la compilación; (10) **fixture sintético v0.2** (`example.*`, no el pack GT86) para el gate interno del motor, con contraste verificado/no verificado.

**Valoración:** la prueba cubre lo que declara y es honesta sobre sus límites: el encabezado (`:5-12`) distingue qué usa el pack real y qué usa el fixture sintético, y la prueba (10) dice explícitamente que no es el pack GT86. No hay recuentos frágiles (localiza pasos por efecto y estados por nombre). El bridge sintético es correcto: con la spec de apoyo `unverified`, `start_session` devuelve `blocked` / `E-SPEC-UNVERIFIED` y el estado protegido nunca se activa; con la spec verificada, el estado solo se activa en el paso de activación.

**Dos límites que conviene registrar (no son defectos):**
- La prueba (4) no menciona que, además del `E-SPEC-UNVERIFIED`, la copia hipotética también falla por `E-SCHEMA` en `blocked_by` (§9). La aserción `asErrors.length >= 1` sigue siendo cierta, pero el informe de la prueba queda incompleto.
- Las pruebas (3) y (4) **codifican que la spec candidata está `unverified`** (`:279`, `:285`, `:295`, `:325`). Si la spec se promueve a `verified` sin actualizar este archivo, `npm test` deja de pasar (verificado: con la spec verificada la compilación da 0 avisos y, con el manifiesto promovido, 0 errores `E-SPEC-UNVERIFIED`). Es una condición de coordinación de la pasada de promoción (§8, CP-04), no un fallo actual.

## 6. Integración del visor 3D y modo consulta (UX)

| # | Comprobación | Evidencia | Resultado |
|---|---|---|---|
| 6.1 | Servidor local sin exposición | `apps/desktop/server.ts:33` (127.0.0.1), `:75-88` (Host validado, 403), `:36-44` (CSP, `frame-ancestors 'none'`, sin CORS), `:96-102` (413) | Conforme |
| 6.2 | Ruta del modelo fiel sin traversal | `apps/desktop/src/api.ts:277-292`: prefijo fijo, rechazo de `/`, `\` y `\0`, lista blanca de extensiones `.glb`/ `.md`, y comprobación `target.startsWith(dir + sep)` tras `normalize`; `:730-741` sirve binario o texto | Conforme; sin separadores no hay traversal posible |
| 6.3 | Rutas estáticas | `apps/desktop/src/api.ts:743-750`: rechazo de `..` y `\`, `isInside(publicDir, full)`, solo ficheros | Conforme |
| 6.4 | Modo consulta fail-closed | `apps/desktop/public/app.js:495`, `:613-616` (pasa a `consulta` con el motivo real de la API), `:950-955` (`btn-new`, `btn-replay`, `btn-export-md` y `btn-export-json` deshabilitados sin sesión), `:957-977` (muestra `rejection.code`, `detail` y `how_to_fix` del núcleo), `:1444-1462` (pasos en lectura, `data-status: consulta`). La API solo expone `GET /api/health|packs|pack|asset` y `POST /api/session` (`api.ts:176-177`, `:485-524`) | Conforme: en `draft` no se puede iniciar, omitir, reproducir ni exportar; lo que se muestra es el rechazo real del núcleo |
| 6.5 | Atribución CC BY 4.0 visible | `apps/desktop/public/index.html:114` («Visor 3D · modelo fiel (CC BY 4.0)»), `:136-137` (autor y enlace a la licencia); `ATRIBUCION.md` con autor, fuente, licencia y texto de atribución; `packages/viewer-3d/README.md:324` | Conforme |
| 6.6 | El 3D no contiene reglas de dominio | `packages/viewer-3d/README.md:377-379`; pruebas «los módulos del visor no importan el núcleo…» y «el visor no contiene vocabulario de reglas de dominio» en verde; los hotspots del modelo fiel solo reciben estado (`README.md:338`) | Conforme |
| 6.7 | Hotspots de apoyo bloqueados sin spec verificada | `apps/desktop/public/app.js:2061-2095`: `hotspotStatesFromPack` solo produce `"idle"` o `"blocked"`; nunca `available`, `active` ni `done` (que solo provienen de una sesión); con el pack GT86 actual, `verifiedSupport` es falso y los hotspots de apoyo se pintan bloqueados con el motivo | Conforme y fail-closed |
| 6.8 | El 3D no se ha copiado al repo versionable | §2.12 | Conforme |

**Observación (O-1, sin severidad):** `hotspotStatesFromPack` (`app.js:2065-2095`) evalúa en la capa de presentación una condición de dominio (existencia de una spec `verified` en `lift.support_points.*` y estado de las specs usadas por los pasos enlazados). No decide ejecución, no puede habilitar nada y su sentido es conservador; se recomienda, cuando se toque esa zona, derivar ese estado de datos ya resueltos por el núcleo o por el compilador en lugar de recalcularlo en la UI, para evitar divergencias futuras.

**Observación (O-2, sin severidad):** el GLB (37 MB) se sirve con `readFileSync` completo por petición (`api.ts:739-740`) y `cache-control: no-store`. En una app local de un solo usuario en loopback no tiene impacto práctico; si algún día se expone a varios clientes, conviene streaming y caché.

## 7. Hallazgos nuevos

### P3-N1 · El nombre de la pieza de la unión del filtro sigue diciendo «paso condicional»
- **Condición que lo dispara:** siempre que se muestre el catálogo de piezas (plan, panel de catálogo o checklist).
- **Impacto observado:** `parts/parts.yaml:55` describe `engine.oil_filter_union` como «Unión del filtro de aceite (paso condicional; par 45 N·m; n.º de pieza aproximado)», mientras el procedimiento corregido y los estados (`states.yaml:87`, `:92`; `procedures/…yaml:24`, `:347`, `:373`, `:400`) afirman que son pasos ordinarios y no condicionales. Es el mismo enunciado que motivó P2-01, ahora reducido a una etiqueta de catálogo: no altera ningún gate ni permite omitir el apriete a 45 N·m, pero reintroduce en la interfaz la idea de que la unión es opcional.
- **Evidencia reproducible:** `vehicle-packs/toyota-gt86-zn6/parts/parts.yaml:55`; contraste con `states.yaml:84-98` y `procedures/cambio-aceite-y-filtro.yaml:331-407`.
- **Severidad:** P3. **Hecho verificado.**

### P3-N2 · `packages/viewer-3d/README.md` sigue afirmando que las posiciones «no se han registrado»
- **Condición que lo dispara:** lectura del README del visor por cualquier agente o auditor.
- **Impacto observado:** `packages/viewer-3d/README.md:211` dice que las posiciones de las ilustraciones «**no se han registrado**» y que «Registrar esas posiciones… es un pendiente del Archivista», cuando el candidato `lift.support_points.jack_stand_locations_rm2098` está registrado desde el 2026-12-17 y corregido en esta pasada. Es la misma clase de texto desactualizado que P2-03 (corregido dentro del pack) y contradice el estado real del proyecto. La segunda mitad de la frase («no existe spec verificada en `lift.support_points.*`») sigue siendo cierta.
- **Evidencia reproducible:** `packages/viewer-3d/README.md:211`; el README del visor no menciona en ningún punto el identificador del candidato (barrido de `jack_stand_locations_rm2098` en `packages/viewer-3d`: 0 coincidencias); contraste con `vehicle.yaml:560-575` y `vehicle-packs/toyota-gt86-zn6/README.md:109`.
- **Severidad:** P3 (documentación de paquete; no se muestra al usuario de la app). **Hecho verificado.** Propietario: Diseñador de Taller 3D.

## 8. Veredicto de promoción de la spec `lift.support_points.jack_stand_locations_rm2098`

**La spec es PROMOVIBLE a `verified`.** El contenido, la fuente, la aplicabilidad, la localización, las reservas de seguridad y la no contaminación cumplen C-01…C-07 (§3); el defecto de seguridad P1-01 está corregido y es coherente en todos los textos del pack; `source_refs: [S-020]` y `conditions` son idénticos a los de la spec ya verificada del mismo tema, por lo que la promoción no introduce un error de aplicabilidad.

**Comprobación empírica (sonda en memoria, sin escribir en el pack):** promote la spec a `verified` y compilar desde memoria da **0 errores y 0 avisos** (`ok=true`), es decir, los dos `E-SPEC-UNVERIFIED` desaparecen y no aparece ningún error nuevo. El pack en disco quedó intacto (`pack_hash cfc792c9…` antes y después).

**Condiciones de la pasada de promoción (CP), todas obligatorias para no dejar el pack con afirmaciones falsas ni la suite en rojo:**

- **CP-01.** Promover **solo** `status: unverified` → `verified` de esta spec; el pack sigue `draft` y el procedimiento `executable: false` (C-06). No tocar `blocked_by` en esta pasada (sigue siendo obligatorio mientras el procedimiento no sea ejecutable).
- **CP-02.** Actualizar en la misma pasada los textos que la promoción vuelve falsos: `label` (`vehicle.yaml:561`), `reservation` (`:572`), `note` (`:573`) y `reason_not_usable` (`:574`) de la propia spec; los comentarios de bloque (`:517-523`, `:554-559`) y el `pending` (`:603`); `pack.yaml` (descripción, `blocked_by`, `open_blockers`); `states.yaml:14`; `parts/parts.yaml:7`; `sources.yaml:618-624`; `README.md:74`, `:85`, `:109`, `:128`; `procedures/cambio-aceite-y-filtro.yaml:29-32`, `:38`, `:134`, `:179`, `:181`, `:595`, `:723`, `:726`; `procedures/cambio-aceite-y-filtro.md` (cabecera y §A-08). El compilador no obliga a retirar `reason_not_usable` (no hay regla de esquema), pero mantenerlo en una spec `verified` sería una afirmación falsa.
- **CP-03.** No añadir coordenadas, distancias ni escala; no reproducir la ilustración; no mencionar freno ni palanca (C-02, C-03).
- **CP-04.** Coordinar con el Arquitecto la actualización de `tests/gt86-gates.test.ts`: las pruebas (3) y (4) afirman que la spec está `unverified` (`:279`, `:285`, `:295`, `:325`) y dejarían de pasar tras la promoción. La promoción y la actualización de esa prueba deben ir en la misma pasada o en pasadas consecutivas verificadas.
- **CP-05.** Resolver P3-N1 (`parts/parts.yaml:55`) en la misma pasada, para que el catálogo no vuelva a llamar condicional a la unión del filtro.
- **CP-06.** P3-N2 (`packages/viewer-3d/README.md:211`) no bloquea la promoción de la spec, pero debe corregirse antes de la puerta `validated` (propiedad de UX).

## 9. Puerta `validated` / `executable: true`

**No procede veredicto favorable.** Qué lo bloquea, con evidencia:

1. **`blocked_by` no vacío (obstáculo formal del esquema, no de la spec).** `docs/schemas/README.md:52`: si `status: validated` (o `executable: true`), el esquema exige `blocked_by` ausente o vacío. Verificado empíricamente: con la spec promoted **y** el manifiesto y el procedimiento promovidos, la compilación falla con un único error `E-SCHEMA pack.yaml #/procedures/0/blocked_by :: lista demasiado larga (máximo 0 elementos)`. Con la spec sin promover, fallan además los dos `E-SPEC-UNVERIFIED`. **Conclusión:** la regla de `blocked_by` **no** es un obstáculo para promover la spec (la spec puede promoverse con el pack en `draft`), y **sí** lo es para `validated`/`executable`. Vaciar `blocked_by` solo es legítimo cuando los bloqueos que enumera se han resuelto de verdad, no para que el esquema deje de quejarse.
2. **Spec de puntos de soporte.** Mientras siga `unverified`, un procedimiento ejecutable ni siquiera compila (regla de severidad de `checkSpecRef`). Tras la promoción de §8 desaparece este obstáculo.
3. **Perfil de unidad (governance, no bloqueo automático).** Confirmación del código de motor FA20 en la etiqueta o placa de la unidad sin VIN (`pack.yaml:160`, `vehicle.yaml:598`), y los campos pendientes para la unidad real (mes de primera matriculación, acabado, kilometraje, modificaciones, historial y adaptador OBD; `vehicle.yaml:597`). El motor y el compilador solo exigen `year`, `market`, `transmission` y `engine_code`, que están poblados: **no bloquean automáticamente**, pero son obligatorios antes de `validated` por decisión de QA.
4. **Re-verificación de OM18092S p. 394** cuando el PDF esté disponible (hoy la fuente se apoya en el informe de 2026-12-15 y en S-012).
5. **Veredicto separado de QA** para `validated` / `executable: true`, que este informe no emite.
6. **Suite en verde tras la promoción** (CP-04): `npm test` debe volver a pasar con la spec `verified`.

**Comprobación de que no hay obstáculos formales ocultos:** con la spec promovida, el manifiesto y el procedimiento promovidos **y** `blocked_by` vaciado, la compilación desde memoria da **0 errores y 0 avisos** (`ok=true`). Es decir, fuera de `blocked_by` y de la propia spec, el contrato no opone ningún otro obstáculo formal; lo que falta es de governance y de evidencia (puntos 3-5).

## 10. Veredictos

- **Corrección de P1-01 y de C-01…C-07: PASS.** P1-01 cerrado; C-01…C-07 cumplidas; el pack sigue `draft` / `executable: false` (C-06) y la elevación sigue bloqueada.
- **Hallazgos previos: P1-01, P2-01 (mecanismo), P2-02, P2-03 (en el pack), P2-04, P3-01, P3-02, P3-03, P3-05, P3-06 y P3-07 CERRADOS; P3-04 se mantiene como observación neutralizada por diseño.** Quedan dos residuos textuales nuevos: P3-N1 (dentro del pack) y P3-N2 (fuera del pack).
- **Spec `lift.support_points.jack_stand_locations_rm2098`: FAVORABLE a la promoción a `verified`**, con las condiciones CP-01…CP-06 de §8. El Archivista puede promoverla en una pasada separada; este informe **no** la promote.
- **Vertical v0.2 del pack GT86: PARTIAL.** Estructura, trazabilidad, determinismo, catálogo, asset, licencias, comportamiento fail-closed y pruebas de gates: conformes. 0 P0 · 0 P1 · 0 P2 · 2 P3 nuevos (P3-N1, P3-N2).
- **Puerta `validated` / `executable: true`: NO PROCEDE** veredicto favorable (§9).
- **Estado de G0-GT86: sigue CERRADO (PASS)**; sus condiciones residuales P2-01…P2-05 siguen vigentes y las ligadas a la elevación quedan cubiertas por el veredicto de §8 solo cuando se ejecute la promoción.
- **Veredicto global de esta re-auditoría: PARTIAL** (0 P0 · 0 P1 · 0 P2 · 2 P3).

## 11. No verificado y qué se necesita

| # | Qué no se ha verificado | Qué se necesita |
|---|---|---|
| 1 | El comportamiento en navegador del visor 3D, del modo consulta y del panel de aproximaciones (**no se ha abierto navegador ni se ha hecho verificación visual**) | Verificación en navegador por QA/UX; fuera del alcance de esta pasada |
| 2 | La identidad byte a byte de los valores de las 24 specs previas respecto al estado `843dd35a…` | Una copia del `vehicle.yaml` anterior o control de versiones; en esta pasada se han reconfirmado contra la fuente los valores de seguridad del cambio de aceite (§2.10) |
| 3 | El texto literal de OM18092S p. 394 (y pp. 396-397, 554-555, 562) | El PDF de OM18092S en el workspace |
| 4 | La escala real de la ilustración `D105260E01` y cualquier distancia en metros | Confirmación de Toyota o una fuente con cotas; la spec **no debe declarar distancias** (C-02) |
| 5 | La identidad anatómica del elemento transversal delantero donde está el símbolo del gato | Fuente oficial con el nombre de la pieza o despiece; hoy es inferencia de lectura de figura, compartida con el modelo 3D del proyecto |
| 6 | Si el tema `RM1000000011C43` o el `IGGK` marcan la unión del filtro como condicional en alguna variante o nota no visible | Revisión del tema de la variante 201903 y de posibles notas; mientras no aparezca, los pasos no deben marcarse opcionales (ya no lo están) |
| 7 | La fidelidad de los cuatro números de pieza OEM con catálogo EPC/FRT oficial (2019 6AT) | Catálogo oficial por VIN (el VIN nunca entra en el pack) |
| 8 | La licencia de publicación del asset 2D | Decisión del usuario; el registro actual es veraz y el asset es de uso interno |
| 9 | La confirmación del código de motor en la placa de la unidad y los campos pendientes del perfil | Dato del usuario (sin VIN en el repositorio); obligatorio antes de `validated` |

## 12. Anexo · hashes y evidencia

- **Pack GT86 (hashes de esta pasada, sin BOM, EOL LF):** `pack.yaml` `2e85260d2585334bc2dcc6be8a160732e94716029373acf8be3aadd8d4a53f37` · `vehicle.yaml` `e5213383a2715575a2580fc3ff6136c3b7401dccf8b057c682c449bfa0c06720` · `sources.yaml` `e86cdc3fe5afd1874d3a7e81a4a3e541bf1b77858aabc837e8a0e7a99dace1d0` · `states.yaml` `c16844c883d984cfe089e40a6b7ce629b06bd3aefc0fb9f42eaa94ce1e4a4285` · `parts/parts.yaml` `21daa301ee71c9488d7124df83dd1f5744f05d54c6800c39e99c17ff3fe4b769` · `tools/tools.yaml` `e2f05a6db0ee6c53de57ff3419f14525a90c52d873b4d55b06c6cfc1de483319` · `consumables/consumables.yaml` `35b3ecd08512e97f8c9c1c8e6c8c4c868c3c25c872c0c54f4f75a90ce3f887ef` (sin cambios) · `procedures/cambio-aceite-y-filtro.yaml` `989eb138412da6c6f56e36b9d3b3c3af238d3a8a9d9df931d73cff63689d9315` · `procedures/cambio-aceite-y-filtro.md` `92627d567a3fd3fb6a44d6c9178f33548ab535920dc5250ba7cc50d0d28a5ef7` · `README.md` `b1ff6dec2e070bb90280d399db8800b56de89a9531ee0805b3ca3360e4fc24da` · `assets/gt86-lubrication-2d.svg` `4e2ec14cc02a8abfc3cac61d3c490e06db2921a1492b15b2ca372cb4b1c8c988` (sin cambios) · `assets/licenses.yaml` `e4c3b76e7ff28bc98e0ddc1af88122fdbd82d83d42fae18bcb0f8ab6b82c080e` (sin cambios).
- **Hashes de pack:** GT86 `cfc792c939816cb107bc2eb571addecf0b17844234aa820f85d2aea721154407` (dos compilaciones `--json` idénticas y coincidente con la compilación desde memoria) · BRZ `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190` (dos compilaciones idénticas; sin cambios).
- **Modelo 3D de terceros:** `biblioteca-privada/GT86/modelos-3d/mpgs-toyota-gt86-ccby/toyota_gt86_3d_model_free.glb` (37 399 636 B, SHA-256 `808EADC1618B08F79A478560CFBE5A03F1ADF066ABB924C0ED06BBB185FE0FC5`, coincide con `docs/3d-fuentes-modelo-gt86.md:40`) y `ATRIBUCION.md` (SHA-256 `2C1FDEF292681C34B81A6AC59B4FDEE791B57D892A867EF039F28516F719E849`); servidos en solo lectura, sin copia en el repo versionable.
- **Sondas en memoria (fuera del workspace):** `C:/Users/usuario/AppData/Local/Temp/gt86-reaudit-20261217/probe.mjs` y `probe2.mjs`. Resultados: base `ok=true` 0 errores / 2 avisos; spec promoted `ok=true` 0/0; spec + `validated`/`executable` → 1 error `E-SCHEMA #/procedures/0/blocked_by`; sin spec promoted → 3 errores (`E-SCHEMA` + 2 `E-SPEC-UNVERIFIED`); spec + `validated`/`executable` + `blocked_by` vaciado → `ok=true` 0/0.
- **Fuente primaria (lectura, sin reproducir contenido en el repositorio):** `biblioteca-privada/GT86/RM2098-ES/topics/rm1000000011c43.html` (líneas 72, 95, 123, 153, 158, 238, 246, 254).
- **Contrato y núcleo:** `docs/schemas/README.md:52` y `:211-212` (regla de `blocked_by`); `packages/pack-compiler/src/semantics.ts` (`checkSpecRef`); `packages/sim-core/src/engine.ts` (sesión solo con pack `validated`, guards de activación y `lower_vehicle`).
- **Reproducido en esta pasada:** `npm run validate:packs` exit 0 (BRZ 0/0; GT86 0 errores / 2 avisos) · `npm test` 287/287 · `npm run test:ui` 49/49 · `pack_hash` estable en ambos packs · 15 archivos sin BOM y con EOL LF · SVG idéntico byte a byte y con `sha256` coincidente · barrido de VIN: 0 coincidencias · barrido de datos del BRZ: solo referencias no aplicables · `packages/viewer-3d/assets` inexistente.
