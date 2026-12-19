# Verificación de la aplicación del dictamen de resolución y del cierre de G0-GT86 · 2026-12-17

- **Autor:** Verificador de Seguridad y Calidad (`qa-safety-verifier`), auditoría independiente; no edita el entregable.
- **Fecha:** 2026-12-17.
- **Objeto auditado:** la aplicación por el Archivista de Vehicle Packs y por el Arquitecto del Simulador de (a) el dictamen `docs/reviews/2026-12-17-dictamen-resolucion-contradiccion-freno-palanca-gt86.md` (SHA-256 `0f7a5a8a7d3c715554dbe34343c6d0a822b10a30c1615243732fc62ad8193974`, **verificado en esta pasada**), §7.0–§7.5, y (b) de las condiciones C-01…C-07, F-06, F-09 y F-14 del informe `docs/reviews/2026-12-17-reevaluacion-g0-gt86-biblioteca-techdoc.md` (SHA-256 `94dd7a74bd640ed3eb51b9bd9aaf9bc427f69daf7da35c27deb50f2b2c3486aa`, **verificado en esta pasada**); más la implementación en el núcleo de [ADR-0014](../adr/ADR-0014-aproximaciones-usables-simulacion-y-dato-oficial-manual.md) y el veredicto de cierre de la puerta **G0-GT86** definida en [ADR-0013](../adr/ADR-0013-reactivacion-pack-gt86-biblioteca-techdoc.md) §6.
- **Estado del pack auditado (reproducido en esta pasada):** `pack_hash 827c5f6d4ee2cfa9c3deadc8b65f1cf7ecba0d5d780cf5eb1f9ec58fb54ef651` · 20 fuentes (S-001…S-020) · 24 specs (18 `verified`, 5 `unverified`, 0 `quarantine`, 1 `deprecated`) · 4 aproximaciones de identificación · `status: draft` · `maint.oil_and_filter` `executable: false` · 0 estados, 0 piezas, 0 herramientas, 0 consumibles, 0 procedimientos estructurados, 0 assets · compilador `ok: true`, **0 errores y 0 avisos** · contrato v0.1.
- **Aislamiento (reproducido):** pack `subaru-brz-zc6-2020` `pack_hash 37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`, `validated`, 0 errores / 0 avisos. **Este informe no toca el pack BRZ.**
- **Fuera de ámbito:** no se modifica ningún archivo del entregable; no se emite veredicto sobre `validated` ni `executable: true` (puerta posterior, veredicto separado); no se revisan las ilustraciones de puntos de soporte; no se re-verifica el PDF de OM18092S (no está en el workspace).

## 1. Entorno y método

- **Entorno:** Windows, PowerShell 7.6.11, Node ≥ 26 (`node:test`), sin `node_modules`, sin Git, sin red. Workspace `C:\\Users\\usuario\\.minimax\\sessions\\mvs_cbf270f6666246579be86eabc3e614a5\\workspace`.
- **Comandos ejecutados (reproducibles en esta pasada):** `npm run validate:packs` (exit 0), `npm test` (**175 pruebas, 175 pass, 0 fail**), `npm run test:ui` (**35 pruebas, 35 pass, 0 fail**), doble compilación `node packages/pack-compiler/src/cli.ts vehicle-packs/toyota-gt86-zn6 --json` (hash idéntico en ambas ejecuciones).
- **Lecturas:** `vehicle.yaml` (571 líneas, íntegro), `sources.yaml`, `pack.yaml`, `README.md`, `procedures/cambio-aceite-y-filtro.md`, `packages/pack-compiler/src/semantics.ts` (`:300-445`, `:445-500`, `:755-805`), `packages/sim-core/src/engine.ts` (`:280-320`, `:435-495`), `docs/schemas/README.md`, `docs/schemas/vehicle-pack.v0.1.schema.json`, `docs/schemas/vehicle-pack.v0.2.schema.json`, `docs/adr/ADR-0013` §6 y `ADR-0014` §1–§8 y tareas, `docs/06-documentacion-gt86.md`, `docs/fuentes.md`, `.gitignore`, `biblioteca-privada/GT86/manifest.local.json`, `docs/04-hoja-de-ruta.md` y `docs/reviews/2026-12-15-g0-revision-om18092s.md` (contraste de las 9 specs de S-012).
- **Comprobaciones mecánicas:** SHA-256, BOM y EOL de los 8 archivos del pack; SHA-256 de los dos informes previos; barrido de patrones con forma de VIN sobre el pack; determinismo del `pack_hash`.
- **Único archivo escrito:** este informe.

## 2. Comprobaciones realizadas, evidencia y resultado

| # | Comprobación | Evidencia | Resultado |
|---|---|---|---|
| 2.1 | Validación del compilador de ambos packs | `npm run validate:packs` → exit 0; BRZ `37ce3352…` VÁLIDO 0/0 (contrato v0.2, 24 pasos); GT86 VÁLIDO **0 errores / 0 avisos** (contrato v0.1) | Reproducido |
| 2.2 | Suite completa | `npm test` → `tests 175 · pass 175 · fail 0` (4 619 ms); incluye «pack real compila válido y determinista: vehicle-packs/toyota-gt86-zn6» y «pack real … subaru-brz-zc6-2020» | PASS |
| 2.3 | Suite de UI | `npm run test:ui` → `tests 35 · pass 35 · fail 0` | PASS |
| 2.4 | Determinismo del pack GT86 | Dos compilaciones `--json` consecutivas → `hash1 = hash2 = 827c5f6d4ee2cfa9c3deadc8b65f1cf7ecba0d5d780cf5eb1f9ec58fb54ef651` | PASS |
| 2.5 | Recuentos del pack GT86 | CLI: `fuentes=20 · specs=24 · estados=0 · piezas=0 · herramientas=0 · consumibles=0 · procedimientos=0 · pasos=0 · diagnósticos=0 · assets=0`; «Aproximaciones de identificación (no verificadas; usables en simulación con aviso): 4» | Coincide con lo reportado |
| 2.6 | Inventario de estados de las 24 specs | Recuento por lectura de `vehicle.yaml`: 18 `verified` (9 de S-012 + 8 de RM2098-ES + `lift.rm2098_lift_precautions`), 5 `unverified` (4 números de pieza + `engine.oil.quality_sn_plus_rm2098`), 0 `quarantine`, 1 `deprecated` (`lift.parking_brake_rm2098_conflict`) | Coincide con el escenario «esta decisión + las 8 promociones» de §7.1 del dictamen |
| 2.7 | Ninguna spec `verified` cita S-014 | `source_refs` de las 18 `verified`: `[S-012]` (9) o `[S-020]` (9). S-014 solo aparece en `source_refs` de `engine.oil.quality_sn_plus_rm2098` (`unverified`) y de `lift.parking_brake_rm2098_conflict` (`deprecated`), y en el texto de `origin` | Conforme a §7.0 (opción A) |
| 2.8 | Avisos del compilador sobre aplicabilidad | 0 avisos `E-SPEC-COND` y 0 avisos `E-UNIT`: las 18 specs `verified` aplican al perfil de referencia del pack y el perfil ya no carece de campos críticos | PASS |
| 2.9 | Hashes, BOM y EOL del pack | `pack.yaml` `931f16ba…`, `README.md` `3304ae1f…`, `sources.yaml` `51d282dc…`, `vehicle.yaml` `41e99ded…`, `procedures/cambio-aceite-y-filtro.md` `14dea4b7…`, `diagnostics/p0301-fallo-encendido.md` `7da857b9…`, plantillas `6f0931da…` y `9d6e5384…`; **sin BOM y con EOL LF (CRLF = 0) en los 8 archivos** | PASS |
| 2.10 | Integridad de los informes previos citados | `Get-FileHash` de ambos informes → `94dd7a74…3486aa` y `0f7a5a8a…93974`, coinciden con el encargo | PASS |
| 2.11 | Privacidad | Barrido `JT[0-9A-Z]{15}|JF1[0-9A-Z]{14}` sobre `vehicle-packs/toyota-gt86-zn6/**` → 0 coincidencias | PASS |
| 2.12 | Aislamiento con el BRZ | `pack_hash` BRZ idéntico a la línea base; el pack GT86 no cita S-011 ni fuentes del BRZ | PASS |
| 2.13 | Licencia y no redistribución | `.gitignore` incluye `biblioteca-privada/` (con nota a F-05); `biblioteca-privada/GT86/manifest.local.json` actualizado (`estado: capturado`, 7 documentos, `_assets` 6 722 archivos); `docs/fuentes.md:52-53,60` registra S-014 y S-020 y la resolución | F-05, F-08, F-10 y F-11 **cerrados** |

## 3. Aplicación del dictamen de resolución (§7.0–§7.5)

| Punto del dictamen | Exigencia | Estado observado | Veredicto |
|---|---|---|---|
| §7.0 (opción A) | Crear S-020 de alcance acotado (tres temas) con `review_level: full_text`, `full_text_reviewed: true`, `status: located`, `applies_to_unit: true`, `publisher/edition/market/notes/locator/accessed` | `sources.yaml` S-020: `type: service_manual`, editor «Toyota (TechDoc, toyota-tech.eu)», `edition` con los tres temas y sus `term-date-from/to`, `market` Europa, `language: es`, `locator` con las tres rutas de `topics/`, `accessed: "2026-12-16"`, `review_level: full_text`, `full_text_reviewed: true`, `status: located`, `applies_to_unit: true`, `notes` con licencia personal, regla de variante no documentada, fecha de producción por decodificación de VIN sin VIN y advertencia sobre S-014 | **PASS** |
| §7.0 | S-014 vuelve a `applies_to_unit: pending` y no es citada por specs `verified` | `sources.yaml:339-360`: S-014 `review_level: metadata_and_snippets`, `full_text_reviewed: false`, `status: located`, `applies_to_unit: pending`, con nota que remite a S-020; ninguna `verified` la cita (2.7) | **PASS** |
| §7.0 | Las 9 specs promovidas citan `[S-020]` | `source_refs: [S-020]` en las 8 de RM2098-ES y en `lift.rm2098_lift_precautions` | **PASS** |
| §7.1 a) | `lift.parking_brake_rm2098_conflict` → `deprecated`, sin borrar ni reutilizar el id, con `label`, `value`, `origin`, `conditions.note` y `reason_not_usable` según el texto exigido, `source_refs: [S-014, S-012]` | `vehicle.yaml:523-537`: `status: deprecated`; `label` «Contradicción resuelta (2026-12-17)…»; `value` con las dos citas y la resolución; `origin` con `bnh:98`, `bnh:64`, `bnh:95` y la cita del dictamen; `conditions.note` con el contexto de taller; `reason_not_usable` «no se usa en simulación/examen… se conserva como rastro»; `source_refs: [S-014, S-012]` | **PASS** |
| §7.1 b) | `lift.rm2098_lift_precautions` reescrita sin freno/palanca en `label`, `value` ni `origin`; `verified`; `conditions` con los campos admitidos; `reservation` con el texto mínimo; `reason_not_usable` eliminado; `source_refs: [S-020]` | `vehicle.yaml:508-522`: `status: verified`; ni `label`, ni `value`, ni `origin` mencionan freno de estacionamiento ni palanca; `origin` con `bnh:36-57`, `:64`, `:70/92/95`, `:101-134`, `:138-221` y cita del dictamen; `conditions` = `year` / `market` / `transmission` / `engine` / `applies_to_unit: true` / `reservation` / `note`; `reservation` incluye la instrucción no adoptada, la ausencia de posiciones, el namespace reservado y la licencia; sin `reason_not_usable`; `source_refs: [S-020]` | **PASS** (C-01…C-06 cumplidas; C-03 visible en la reserva) |
| §7.1 c) | `lift.jack_precondition` sin cambios | `vehicle.yaml:408-430`: valor, etiqueta, unidad, `status: verified`, `origin`, `conditions` (incluida la reserva P2-1) y `source_refs: [S-012]` coinciden con la tabla del informe de 2026-12-15 | **PASS** (por contraste; ver §6, límite de método) |
| §7.1 d) | `pending` con la resolución y el pendiente de re-verificación de la p. 394; se mantiene la entrada de posiciones de soporte | `vehicle.yaml:556-571`: entrada «Contradicción freno/palanca al elevar: resuelta por dictamen QA de 2026-12-17… Pendiente: re-verificar la p. 394 de OM18092S cuando el PDF esté disponible» y entrada de puntos de soporte | **PASS** |
| §7.1 e) | Comentario de cabecera con el recuento y el estado | `vehicle.yaml:124-125` (18 `verified`, 5 `unverified`, 0 `quarantine`, 1 `deprecated`) | **PASS** |
| §7.2 | `sources.yaml` con S-020 y F-09 resuelta | S-020 `full_text`/`true` para los tres temas; S-014 mantiene `metadata_and_snippets` sin contradecir al README | **PASS** |
| §7.3 | `pack.yaml`: `blocked_by` sin la contradicción; `open_blockers` y `description` actualizados; calzos obligatorios; `quality` | `pack.yaml`: `blocked_by` con 4 entradas (posiciones de soporte, v0.2, perfil, plan/recordatorio); `open_blockers` con «resuelta por dictamen QA de 2026-12-17… los calzos son obligatorios por decisión de QA»; `description` con la resolución y el recuento «24 specs (18 verified, 5 unverified, 0 quarantine y 1 deprecated)»; `quality.last_reviewed: "2026-12-17"` y `last_review_report` = dictamen de resolución | **PASS** con P3-05 (`last_review_report` debe pasar a este informe) |
| §7.4 | `README.md` con recuentos, sección de resolución y nota de RM2098-ES | `README.md`: 20 fuentes, 18 `verified`, 5 `unverified`, 0 `quarantine`, 1 `deprecated`; sección «Resolución de la contradicción freno/palanca (2026-12-17)» con qué rige, qué no se adopta, qué hace el simulador y el aviso de taller con elevador; se mantiene «no es guía de taller» y la advertencia de no redistribución | **PASS** |
| §7.5 | `procedures/cambio-aceite-y-filtro.md`: «Bloqueado por» sin la contradicción; calzos obligatorios; nota «Resuelto (2026-12-17)»; A-08; paso 1; error de freno/palanca reescrito; criterios de `review` | Procedimiento: «Bloqueado por» ya no incluye la contradicción; §2 con «**Calzos obligatorios**…»; bloque «Resuelto (2026-12-17) · precondición freno/palanca al elevar»; A-08 con precautions `verified`, conflicto `deprecated` y posiciones pendientes que bloquean; §6 con la fila «Soltar el freno de estacionamiento o poner la palanca en N para elevar (instrucción de RM2098-ES no adoptada)»; §7 con la contradicción resuelta y el criterio de posiciones de soporte mantenido | **PASS** |
| §7.6 | `docs/06`, `docs/fuentes.md`, ADR-0013 y ADR-0014 | `docs/fuentes.md` y `docs/06:71` actualizados; **`docs/06:56` y `docs/06:3` siguen desactualizados** (P3-01); ADR-0013 H-5/H-6/H-7 y ADR-0014 T-5/T-8 desactualizados (P3-03, P3-04) | **PARTIAL** (documental; propietario Mavis/Arquitecto) |
| §7.7 | Procedimiento estructurado v0.2 | No aplica todavía (0 procedimientos estructurados; T5 de ADR-0013 sin ejecutar) | No verificado (fuera de alcance) |

## 4. Condiciones C-01…C-07 del informe de reevaluación, perfil de unidad y aproximaciones

| Condición | Exigencia | Estado observado | Veredicto |
|---|---|---|---|
| C-01 | `conditions.applies_to_unit: true`, `conditions.year` con el año de la unidad y variante en `note` (no en un campo `variant`, que el esquema no admite) | Las 8 specs de RM2098-ES y `lift.rm2098_lift_precautions`: `applies_to_unit: true`; `year: "2019 (unidad declarada; producción 2019-01-09 según docs/06, sin VIN)"`; variante en `conditions.note`; sin campo `variant` (P3-01 del dictamen respetado) | **PASS** |
| C-02 | `conditions.market` con el token «España» y `conditions.engine` con el `engine_code` de la unidad | `market: "España (gama europea ZN6; edición española de Toyota TechDoc, RM2098-ES)"`; `engine: "FA20 (4U-GSE)"`; `unit_profile.engine_code: FA20` | **PASS con P2-01** (el código de motor es identidad de gama, no dato de la unidad) |
| C-03 | `conditions.transmission` sin extrapolar a 6MT | `"6AT y 6MT (tema común de gama; no consta transmisión en el tema)"` (y «; unidad 6AT» en las precautions) | **PASS** con P3-11 |
| C-04 | Reserva propia de variante en lugar de P2-1 | `reservation: "Variante seleccionada por metadatos term-date-from/to; regla no documentada en el manual; fecha de producción de la unidad no verificable por QA."` en las 8; reserva propia en `lift.rm2098_lift_precautions` | **PASS** |
| C-05 | `capacity_dry` solo para llenado en seco | `label`: «Capacidad en seco (solo llenado en seco con motor vacío; no es la cantidad de relleno del cambio)»; `conditions.note` con el relleno 5,4/5,2 L; procedimiento A-03 y fila de error «Usar la capacidad en seco (6,3 L) como cantidad de relleno…» | **PASS** (la parte de UI/checklist queda diferida a v0.2: P3-10) |
| C-06 | Secuencia y arranque | `change_sequence` con `conditions.note` que exige `lower_vehicle` y gate de arranque en el suelo (ADR-0012) sin asumir el orden; procedimiento A-09 y paso 8 con la misma cautela | **PASS** (implementación diferida a v0.2: P3-10) |
| C-07 | La promoción no habilita nada | `pack.yaml`: `status: draft`, `executable: false`; 0 procedimientos estructurados | **PASS** |
| F-06 | «20 rangos de fecha» → recuento real | `README.md` y procedimiento: «22 etiquetas de fecha distintas (14 rangos dobles y 8 fechas únicas: 201307, 201405, 201504, 201606, 201703, 201710, 201804 y 201903)», sin la etiqueta inexistente 201306 | **Cerrada** |
| F-09 | `review_level` coherente | S-014 `metadata_and_snippets` + `full_text_reviewed: false`; S-020 `full_text` + `true` para los tres temas | **Cerrada** |
| F-14 | Afirmación sobre la regla de aplicabilidad | `vehicle.yaml` y `README.md`: «regla inferida de los metadatos term-date-from/to; no está documentada en el manual capturado» | **Cerrada** |
| Perfil de unidad | `engine_code` corregido | `unit_profile.engine_code: FA20` con comentario que cita S-003 y advierte que la ficha S-013 no muestra el código de motor; el aviso `E-UNIT` del compilador ha desaparecido (0 avisos) | **PASS con P2-01** |
| Perfil de unidad | Estado del perfil | `unit_profile.status: incomplete`; pendientes `first_registration`, `trim`, `mileage_km`, `modifications`, `maintenance_history_available`, `obd_adapter` | **No cumplido** (criterio 3 de la puerta: P2-01) |
| Aproximaciones | 4 piezas con bloque `approximation` completo | `scope: identification`, `basis` (familia de piezas de S-010 con página y PNC), `caution` («Aproximación no verificada: usable en simulación con aviso; no usar en el taller real; confirmar con catálogo oficial antes de comprar o instalar»), `declared_on: "2026-12-17"`, `declared_by`; las 4 siguen `status: unverified`, con `applies_to_unit: false` y `source_refs: [S-010]` | **PASS** |
| Aproximaciones | Reetiquetado | `label` «(aproximación de identificación)»; `origin` y `reason_not_usable` ya no dicen «no usar en simulación»; README y procedimiento (A-05/A-06) con el texto nuevo | **PASS** |
| Aproximaciones | Fuera de `blocked_by` | `pack.yaml` `blocked_by` no las incluye; hay una nota explícita de «pendiente no bloqueante (ADR-0014)» | **PASS** |
| Aproximaciones | Uso exclusivo en catálogo | El pack tiene 0 piezas y 0 consumibles y ningún `@spec`; el compilador informa «referenciada por: (sin referencias de catálogo)» | **PASS** (sin exposición aún; T-6 pendiente: P3-08) |

## 5. Núcleo de ADR-0014 (esquema, compilador, motor y pruebas)

| # | Comprobación | Evidencia | Resultado |
|---|---|---|---|
| 5.1 | `approximation` es aditivo en v0.1 y v0.2 | `docs/schemas/vehicle-pack.v0.1.schema.json:1083-1084,1101`, `vehicle-pack.v0.2.schema.json:1083-1084,1101`, `packages/pack-compiler/src/schema-v01.ts:1052-1069`, `schema-v02.ts:1057-1074`, `types.ts:99`, `packages/sim-core/src/types.ts:89`; `docs/schemas/README.md:69` documenta el bloque y sus restricciones | PASS |
| 5.2 | `E-APPROX-FIELDS` existe y es error | `packages/pack-compiler/src/semantics.ts:325-420` (`scope` distinto de `identification`; `basis`/`caution`/`declared_on` ausentes o vacíos; fecha no ISO; `declared_by` vacío; `status` distinto de `unverified`; `tolerance` declarada; `source_refs` vacío; unidad no textual; valor numérico) y `validate.ts:114-131` | PASS |
| 5.3 | `E-APPROX-CONTEXT` existe y prohíbe el uso en `@spec` de seguridad | `semantics.ts:420-435` (namespace reservado `lift.support_points.*`) y `semantics.ts:770-790` (`checkSpecRef`: cualquier `@spec` de parámetro de paso o de medición, **con independencia de que el procedimiento sea ejecutable**) | PASS |
| 5.4 | `E-SPEC-APPROX` en el motor, antes del estado de verificación | `packages/sim-core/src/engine.ts:453-467`: si la spec del bundle trae `approximation`, devuelve `E-SPEC-APPROX` aunque el `status` dijera `verified`; a continuación sigue intacto `E-SPEC-UNVERIFIED` (`:468-480`) | PASS |
| 5.5 | No se relaja `E-SPEC-UNVERIFIED` | `semantics.ts:780-800` y `engine.ts:468-480` conservan la regla; `docs/schemas/README.md:158-160,186` | PASS |
| 5.6 | Proyección de catálogo no normativa | `engine.ts:290-320` (`projectCatalogSpec` con `approximate` y `caution`; solo presentación, no participa en la validez de acciones ni en `resolveSpecRef`) | PASS |
| 5.7 | Pruebas | `packages/pack-compiler/test/approximation.test.ts` (E-APPROX-FIELDS por campo; E-APPROX-CONTEXT en `@spec` de paso, mediciones, `final_checks` y `lift.support_points.*`; sección `approximations` del informe) y `packages/sim-core/test/approximation.test.ts` (bundle manipulado → `E-SPEC-APPROX`; sin bloque sigue `E-SPEC-UNVERIFIED`; proyección en `SessionPlan`) | PASS |
| 5.8 | Los packs actuales compilan igual | BRZ `pack_hash 37ce3352…` intacto; GT86 determinista (2.4); 175/175 y 35/35 | PASS |
| 5.9 | Contrato de overrides (`overrides_digest`) | ADR-0014 T-3 «Parcial»: `overrides_digest` pendiente junto con T-7 | No implementado (trabajo futuro declarado; no afecta a este pack) |


## 6. Límite de método

No hay repositorio Git ni copia base del pack anterior a esta pasada, por lo que **la «intactitud» de las 9 specs `verified` de S-012 y de `lift.jack_precondition` se ha verificado por contraste de valores, unidades, `conditions`, `source_refs` y textos de `origin` con el informe de 2026-12-15 y con el informe de reevaluación de 2026-12-17, no por comparación byte a byte**. Los valores coinciden en los nueve casos (5,4 L; 5,2 L; 0W-20/5W-30; API SL/SM/SN o ILSAC; > 5 min; 1,0 L; 120 N·m; 240 kPa; precondición de elevación con P/R), con `applies_to_unit: true` y la reserva P2-1. Para una certeza mayor haría falta un `pack_hash` de referencia anterior, que el proyecto no conserva.

## 7. Hallazgos

### P0 — ninguno.

### P1 — ninguno.

### P2

**P2-01 · Criterio 3 de la puerta G0-GT86 incumplido: perfil de unidad incompleto, con un campo crítico relleno por evidencia de gama y descrito como «confirmado».**

- **Condición que lo dispara:** declarar cerrado G0-GT86 con el pack en su estado actual, o abrir cualquier sesión futura sobre este perfil.
- **Impacto observado:** (a) el criterio «perfil de unidad completo» de ADR-0013 §6 no se cumple y el propio entregable lo declara (`unit_profile.status: incomplete`); (b) `engine_code: FA20` procede de la identidad de gama (S-003, press kit de 2017) y no de la unidad (la ficha S-013 no muestra el código de motor, según el propio comentario del campo), de modo que las 18 specs `verified` resuelven hoy por un token de motor no confirmado en el vehículo; (c) `pack.yaml` afirma en `blocked_by` que «motor FA20 … ya confirmado», en contradicción con `vehicle.yaml`.
- **Evidencia reproducible:** `vehicle.yaml` → `unit_profile` (`status: incomplete`; `first_registration: null`, `trim: null`, `mileage_km: null`, `modifications: []`, `maintenance_history_available: null`, `obd_adapter: null`; comentario de `engine_code` que pide confirmar en etiqueta/placa); `pack.yaml` → `blocked_by` y `open_blockers`; `packages/sim-core/src/engine.ts:104-110` (el motor solo exige `year`, `market`, `transmission` y `engine_code`); `npm run validate:packs` → 0 avisos.
- **Severidad:** P2. No hay riesgo activo: 0 pasos ejecutables, `status: draft`, `executable: false`.

**P2-02 · La promesa «los pendientes del perfil bloquean la sesión ejecutable» no está implementada en el motor ni en el compilador.**

- **Condición que lo dispara:** promover el pack a `validated`/`executable: true` con el perfil en `status: incomplete`.
- **Impacto observado:** el comentario de `unit_profile.status` («pendientes no bloqueantes de G0; bloquean la sesión ejecutable») y `blocked_by` declaran un bloqueo fail-closed que ninguna regla aplica: el motor solo comprueba cuatro campos críticos, de modo que una sesión podría abrirse con `trim`, `mileage_km`, `modifications` o `maintenance_history_available` sin completar y sin aviso. Es una afirmación de seguridad del entregable no respaldada por el contrato.
- **Evidencia reproducible:** `packages/sim-core/src/engine.ts:104-110`, `:486-494`, `:840-843`; `packages/pack-compiler/src/semantics.ts` (el aviso `E-UNIT` solo se emite por campos críticos; el pack actual emite 0 avisos); `vehicle.yaml` comentario de `unit_profile.status`; `pack.yaml` `blocked_by`.
- **Severidad:** P2. Afecta a la puerta de la vertical ejecutable, no a G0.

**P2-03 · La elevación sigue sin spec verificada de puntos de soporte; las posiciones solo constan en ilustraciones.**

- **Condición que lo dispara:** cualquier trabajo bajo el vehículo.
- **Impacto observado:** apoyar el vehículo en puntos equivocados es un riesgo grave de caída. Hoy no hay peligro activo porque no existe ningún paso ejecutable (0 procedimientos estructurados, `executable: false`, sin `states.yaml`) y porque el núcleo exige una spec verificada del namespace reservado para activar el estado protegido.
- **Evidencia reproducible:** `vehicle.yaml` `lift.rm2098_lift_precautions` (reserva: «esta spec no habilita ningún paso bajo el vehículo ni sustituye a la spec de puntos de soporte del namespace reservado `lift.support_points.*`, que sigue ausente»); `pack.yaml` `blocked_by`; `docs/fuentes.md:60` y `docs/06:71` (ilustraciones `D103831E01`, `D105260E01`, `D105083E02` y `D105261E01` localizadas en `biblioteca-privada/GT86/_assets/RM/`); `packages/pack-compiler/src/semantics.ts` (namespace reservado) y `engine.ts` (activación del estado protegido con `parameters.support_points` verificado).
- **Severidad:** P2 (se mantiene desde F-02 del informe de reevaluación). **Condición:** no promover ningún paso bajo el vehículo hasta revisar las ilustraciones y registrar las posiciones como candidatos con localizador, sin reproducirlas, y verificarlas con fuente aplicable.

### P3

**P3-01 · `docs/06-documentacion-gt86.md` sigue desincronizado en cuatro puntos.** Condición: lectura de la tabla de verdad del GT86 tras la aplicación de los dictámenes. Impacto: quien lea el documento concluirá que el conflicto de elevación se resolvió solo por descarte de la pista estadounidense y que no existe manual de servicio europeo. Evidencia: `docs/06:3` («conflicto freno/palanca en resolución delegada al Verificador»), `:56` («Resuelve el conflicto: … la pista no oficial RM2760U XF8S … no aplica», P3-02 del dictamen), `:137` (A-08: «puntos de soporte … pendiente manual de servicio») y `:185` («sin acceso a toyota-tech.eu por ahora y sin compra»). Severidad: P3 (propietario Mavis; `docs/06:71` sí recoge la resolución).

**P3-02 · `AGENTS.md` y `docs/00-resumen-ejecutivo.md` siguen declarando el pack GT86 «congelado»/«aparcado».** Condición: lectura de las reglas del proyecto tras ADR-0013 §1 («Se levanta la congelación del pack `toyota-gt86-zn6`»). Impacto: la misión y el orden de lectura describen un estado que ya no es real y pueden inducir a tratar el pack como congelado. Evidencia: `AGENTS.md:9,16`; `docs/00:3,33,48,53,65,101`. Severidad: P3 (propietario Mavis).

**P3-03 · ADR-0013 desactualizada (F-07 persiste).** Condición: citar la ADR como estado del pack. Impacto: la trazabilidad de la puerta cita un `pack_hash`, un recuento de fuentes y un aviso que ya no son vigentes. Evidencia: `ADR-0013:17` (`pack_hash 1bf34523…`, 19 fuentes, 1 aviso `E-UNIT`), `:18` (19 fuentes), `:19` (GT86 con 1 aviso `E-UNIT`), `:170` (`npm test` 159/159), frente al estado reproducido (`827c5f6d…`, 20 fuentes, 0 avisos, 175/175). Severidad: P3 (propietario Arquitecto/Mavis).

**P3-04 · ADR-0014 no refleja el estado de T-5 ni el dictamen de T-8.** Condición: usar la tabla de tareas de la ADR como estado. Impacto: la ADR declara pendiente la declaración de las cuatro aproximaciones (ya hechas y verificadas en §4) y el dictamen del Verificador. Evidencia: `ADR-0014` estado y tareas T-5 y T-8 («Pendiente»). Severidad: P3. Este informe es la respuesta a T-8.

**P3-05 · `pack.yaml` `quality.last_review_report` sigue apuntando al dictamen de resolución.** Condición: trazabilidad de la última revisión. Impacto: el pack no declara este informe como revisión vigente. Evidencia: `pack.yaml` `quality.last_review_report: docs/reviews/2026-12-17-dictamen-resolucion-contradiccion-freno-palanca-gt86.md`. Severidad: P3 (Archivista).

**P3-06 · La p. 394 de OM18092S no se ha podido re-verificar en esta pasada.** Condición: ausencia del PDF en el workspace. Impacto: la regla que rige la elevación (D-01) se apoya en la verificación literal del informe de 2026-12-15, no en una lectura propia. Evidencia: `biblioteca-privada/` contiene solo los PDF del BRZ; `sources.yaml` declara el OM como documento local aportado; informe de 2026-12-15 (tabla de la p. 394). Severidad: P3, con condición de reapertura (D-06 d del dictamen).

**P3-07 · Fidelidad de los cuatro números de pieza OEM no verificada contra el catálogo aplicable.** Condición: comprar o instalar la pieza. Impacto: podría comprarse una pieza incorrecta si el número de la familia 2012–2015 6MT no coincide con el de la unidad 2019 6AT. Evidencia: `vehicle.yaml` (bloques `approximation` con `applies_to_unit: false` y `source_refs: [S-010]`); el PDF de S-010 no está en el workspace. Severidad: P3. **No bloquea G0** por decisión del usuario de 2026-12-17 y por ADR-0014 §1.2: la cautela «no usar en el taller real» está declarada en las cuatro specs, en el README y en el procedimiento.

**P3-08 · T-6 (chip «Aprox.», cautela no descartable y anexo en export/checklist) sin implementar.** Condición: que el pack tenga piezas o sesión. Impacto: hoy no hay exposición (0 piezas, 0 consumibles, 0 pasos), pero la condición «aviso visible y no descartable» de ADR-0014 §5 no estará satisfecha hasta que exista. Evidencia: `ADR-0014` T-6 «Pendiente»; CLI: «referenciada por: (sin referencias de catálogo)». Severidad: P3, con condición para la vertical.

**P3-09 · `modifications: []` declarado sin evidencia.** Condición: que la unidad tenga alguna modificación relevante. Impacto: el perfil afirma implícitamente «sin modificaciones» mientras `pending` pide «confirmar que no invalidan el procedimiento». Evidencia: `vehicle.yaml` `unit_profile.modifications: []` y entrada de `pending`. Severidad: P3.

**P3-10 · La parte de UI y checklist de C-05 y C-06 sigue diferida a v0.2.** Condición: que exista un procedimiento estructurado y una checklist exportable. Impacto: el aviso «6,3 L solo llenado en seco» y el gate de arranque en el suelo dependen de la vertical. Evidencia: `vehicle.yaml` (`capacity_dry`, `change_sequence`) y procedimiento (A-03, A-09, §6); ADR-0012. Severidad: P3, con condición para la vertical.

**P3-11 · Transmisión declarada «6AT y 6MT» sin que el tema declare transmisión.** Condición: habilitar el pack para 6MT. Impacto: la unidad es 6AT; para 6MT la aplicabilidad no está confirmada y nada específico de 6AT debe extrapolarse. Evidencia: `conditions.transmission` de las 8 specs y de `lift.rm2098_lift_precautions`; `pack.yaml` `open_blockers`. Severidad: P3 (ya recogido en el pack).

## 8. Veredicto por área

| # | Área | Veredicto | Motivo |
|---|---|---|---|
| 1 | Aplicación del dictamen de resolución §7.0–§7.5 | **PASS** | S-020 creada y acotada; S-014 en `pending` y no citada por specs `verified`; las 9 promovidas citan `[S-020]`; conflicto en `deprecated` con rastro; precautions reescrita y `verified` con C-01…C-06; `jack_precondition` y las 9 de S-012 intactas; `pending`, `pack.yaml`, README y procedimiento coherentes |
| 2 | Condiciones C-01…C-07 y F-06, F-09, F-14 | **PASS** | Las siete condiciones aplicadas; F-06, F-09 y F-14 cerradas |
| 3 | Aproximaciones de piezas OEM (ADR-0014) | **PASS** | Bloque `approximation` completo en las cuatro, `unverified`, fuera de `blocked_by`, reetiquetadas y con cautela visible en pack, README y procedimiento |
| 4 | Núcleo de ADR-0014 | **PASS** | `E-APPROX-FIELDS`, `E-APPROX-CONTEXT` y `E-SPEC-APPROX` existen; una aproximación nunca respalda un `@spec` de paso, una medición, un `final_check` ni `lift.support_points.*`; `E-SPEC-UNVERIFIED` intacto; los dos packs compilan igual |
| 5 | Reproducción, determinismo, privacidad, licencia y aislamiento | **PASS** | `validate:packs` 0/0, `npm test` 175/175, `test:ui` 35/35, `pack_hash` estable, sin VIN, `.gitignore` y manifiesto local corregidos, BRZ intacto |
| 6 | Sincronización documental (`docs/06`, `AGENTS.md`, `docs/00`, ADR-0013, ADR-0014) | **PARTIAL** | P3-01…P3-04; ningún efecto sobre el pack ni sobre la simulación |
| 7 | Perfil de unidad | **PARTIAL** | P2-01 y P2-02 |
| 8 | Elevación | **PARTIAL** | P2-03 (bloqueada y documentada; sin spec de puntos de soporte) |
| 9 | **G0-GT86** | **PARTIAL** | 0 P0 · 0 P1 · 3 P2 · 11 P3 |

## 9. Veredicto final de G0-GT86

**G0-GT86: PARTIAL. No puede declararse cerrado todavía con el estado actual del pack.** No procede FAIL.

Evaluación de los criterios de la puerta (ADR-0013 §6):

| Criterio | Estado | Evidencia |
|---|---|---|
| Criterios fijados | **Cumple** | ADR-0013 §6 y, para el contenido, el criterio histórico de `docs/04-hoja-de-ruta.md` |
| Fuentes y specs críticas con localización | **Cumple** | 18 specs `verified` (9 de S-012 + 9 de S-020) con tema, ruta y línea; 0 avisos `E-SOURCE` y `E-SPEC-COND`; por primera vez los pares, la SST, la junta, la lubricación, la capacidad en seco y la secuencia del cambio tienen fuente oficial europea localizada |
| Perfil de unidad completo | **No cumple** | `unit_profile.status: incomplete` con seis campos pendientes; `engine_code` con evidencia de gama (P2-01) |
| Conflictos resueltos o en `quarantine` con paso bloqueado | **Cumple** | 0 `quarantine`; `lift.parking_brake_rm2098_conflict` en `deprecated` con rastro; la elevación sigue bloqueada por falta de spec de puntos de soporte y no existe ningún paso ejecutable |
| Informe de QA con PASS o PARTIAL sin P0/P1 | **Cumple** | Este informe: 0 P0 y 0 P1 |

**Motivo del veredicto.** El trabajo aplicado por el Archivista y el Arquitecto es correcto y completo: la aplicación del dictamen de resolución y de las condiciones C-01…C-07 es **PASS**, y el pack ha pasado de 9 specs `verified` con 1 aviso `E-UNIT` a 18 specs `verified` con **0 errores y 0 avisos**, con la contradicción de elevación resuelta y documentada, las cuatro piezas OEM como aproximaciones usables con cautela y el núcleo fail-closed intacto. Lo que impide declarar el cierre es un único criterio de la puerta, el del perfil de unidad, que el propio entregable declara incumplido (`status: incomplete`) y que además se ha rellenado en un campo crítico con evidencia de gama. No hay ningún riesgo activo: el pack sigue `draft`, no ejecutable, con 0 pasos, 0 estados y 0 piezas, y ningún dato sin fuente se usa en simulación.

**Qué falta para cerrar G0-GT86 (dos vías, a elección de Mavis con el usuario):**

1. **Vía del dato (sin cambiar el criterio):** completar `unit_profile` (`first_registration`, `trim`, `mileage_km`, `modifications`, `maintenance_history_available`, `obd_adapter`, o declararlos explícitamente como «desconocido/no aplica»), y confirmar el código de motor en la etiqueta o placa del vehículo (sin VIN en el repositorio) o registrar formalmente que se acepta la inferencia de gama con su fuente. Después, re-auditoría de QA de esos campos.
2. **Vía del criterio (ADR):** enmendar ADR-0013 §6 para precisar qué significa «perfil de unidad completo» (por ejemplo, los cuatro campos que el motor exige para resolver specs críticas, con el resto como pendientes no críticos documentados). Con esa precisión, el criterio 3 se cumple con el estado actual y el cierre es inmediato, con P2-01, P2-02 y P2-03 como condiciones residuales registradas.

**Condiciones residuales que no impiden el cierre de G0 pero deben quedar registradas y ninguna habilita nada:**

- La elevación no puede habilitarse hasta que exista una spec verificada en `lift.support_points.*` (P2-03).
- Antes de cualquier `validated`/`executable: true` deben completarse el perfil y la confirmación del motor (P2-01), y debe existir una regla que haga cierto el bloqueo declarado por perfil incompleto (P2-02), o bien retirarse esa afirmación del pack.
- Antes de la vertical: migración a v0.2 con `lower_vehicle` y gate de arranque en el suelo (C-06), aviso de `capacity_dry` en UI y checklist (C-05), chip «Aprox.» no descartable (T-6), revisión de las ilustraciones de soporte, re-verificación de la p. 394 de OM18092S y veredicto separado de QA.
- Sincronización documental de Mavis y del Arquitecto (P3-01…P3-05) y `quality.last_review_report` del pack (P3-05).
- `validated`/`executable: true` requiere **veredicto separado** de QA; este informe no lo emite.

## 10. No verificado y qué se necesita

| # | Qué no se ha verificado | Qué se necesita |
|---|---|---|
| 1 | La intactitud byte a byte de las 9 specs de S-012 y de `lift.jack_precondition` | Un `pack_hash` o una copia base anterior a la pasada; hoy solo hay contraste de valores con los informes previos |
| 2 | El texto literal de OM18092S p. 394 | El PDF de OM18092S en el workspace para re-verificar la fila 394 del informe de 2026-12-15 |
| 3 | Las posiciones de gato y de soportes de las ilustraciones de RM1000000011BNH | Revisión de `biblioteca-privada/GT86/_assets/RM/` y registro de posiciones como candidatos con localizador, sin reproducirlas; hasta entonces, sin spec en `lift.support_points.*` |
| 4 | Los cuatro números de pieza y sus páginas/PNC frente al catálogo aplicable (S-010 y EPC/FRT 2019 6AT) | El PDF `PartsList.pdf` o captura de las pp. 334, 363 y 364, y/o el catálogo EPC oficial por VIN |
| 5 | El código de motor de la unidad | Confirmación en etiqueta/placa sin VIN, o aceptación formal de la inferencia de gama (S-003) |
| 6 | La fecha de producción 9-ene-2019 | Confirmación del propietario o captura de la ficha/placa sin VIN; QA no puede verificarlo sin VIN ni acceso |
| 7 | La regla de aplicabilidad por variante del RM | Introducción completa de la publicación u otra documentación oficial; en el manual capturado no existe (F-14, cerrada como redacción) |
| 8 | Plan de mantenimiento e intervalo (S-005) y recordatorio de mantenimiento | Edición aplicable del plan y confirmación de si la unidad tiene recordatorio y cómo se reinicia |
| 9 | Contenido de NCF, EWD, BRM, SDS-ES y boletines (194 PDF sin descargar) | Revisión específica cuando se solicite; nada se ha extraído al pack |
| 10 | Compilación de artefactos (`--out`) del GT86 y validación 3D | Fuera del alcance de este encargo; no ejecutadas |
| 11 | La UI y la checklist exportable del GT86 (chip «Aprox.», avisos C-05/C-06) | No existen todavía para este pack (T-6 y vertical v0.2) |

## 11. Anexo · referencias de evidencia

- **Pack GT86 (leído íntegro):** `vehicle-packs/toyota-gt86-zn6/{vehicle.yaml, sources.yaml, pack.yaml, README.md, procedures/cambio-aceite-y-filtro.md}`. Hashes de esta pasada: `pack.yaml` `931f16baae3199dbfa23352f10539f9d3625ff93c74eb193ee198a7cb5aca791` · `vehicle.yaml` `41e99ded82c9125e327dbd79772901163bbaa160d3a2aafc37c3544f54370945` · `sources.yaml` `51d282dc9e790b87d32117b8a883948f4c410386bafd2f13d9c358a8058bc8b5` · `README.md` `3304ae1fbd8c17e43620fe6d227cd6b837512a127903ac639654bf346d820e6d` · `procedures/cambio-aceite-y-filtro.md` `14dea4b741387682ff88b8b2a6796f6300e11f18790f08afabb3e5c452fd6c74`. Los 8 archivos sin BOM y con EOL LF.
- **Hashes de pack:** GT86 `827c5f6d4ee2cfa9c3deadc8b65f1cf7ecba0d5d780cf5eb1f9ec58fb54ef651` (reproducido dos veces) · BRZ `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190` (sin cambios).
- **Núcleo:** `packages/pack-compiler/src/semantics.ts:325-435` (`E-APPROX-FIELDS`, `E-APPROX-CONTEXT`), `:445-500` (regla de fuentes de specs `verified`), `:770-800` (`checkSpecRef`); `packages/pack-compiler/src/validate.ts:114-131`; `packages/sim-core/src/engine.ts:104-110` (campos críticos del perfil), `:290-320` (proyección de catálogo), `:453-495` (`E-SPEC-APPROX` y `E-SPEC-UNVERIFIED`); pruebas `packages/pack-compiler/test/approximation.test.ts` y `packages/sim-core/test/approximation.test.ts`.
- **Esquemas:** `docs/schemas/vehicle-pack.v0.1.schema.json:1083-1101`, `docs/schemas/vehicle-pack.v0.2.schema.json:1083-1101`, `docs/schemas/README.md:69,132,145,158-160,186`.
- **Documentos:** `docs/adr/ADR-0013-reactivacion-pack-gt86-biblioteca-techdoc.md` (§6 y H-5…H-7), `docs/adr/ADR-0014-aproximaciones-usables-simulacion-y-dato-oficial-manual.md` (§1–§8 y tareas), `docs/06-documentacion-gt86.md` (`:3,56,71,137,185`), `docs/fuentes.md` (`:44,52-53,60`), `docs/00-resumen-ejecutivo.md` (`:3,33,48,53,65,101`), `AGENTS.md` (`:9,16`), `.gitignore`, `biblioteca-privada/GT86/manifest.local.json`.
- **Informes previos:** `docs/reviews/2026-12-17-reevaluacion-g0-gt86-biblioteca-techdoc.md` (SHA-256 `94dd7a74bd640ed3eb51b9bd9aaf9bc427f69daf7da35c27deb50f2b2c3486aa`) · `docs/reviews/2026-12-17-dictamen-resolucion-contradiccion-freno-palanca-gt86.md` (SHA-256 `0f7a5a8a7d3c715554dbe34343c6d0a822b10a30c1615243732fc62ad8193974`) · `docs/reviews/2026-12-15-g0-revision-om18092s.md`.
- **Reproducido en esta pasada:** `npm run validate:packs` (exit 0; BRZ 0/0; GT86 0 errores / 0 avisos) · `npm test` 175/175 · `npm run test:ui` 35/35 · doble compilación del GT86 con `pack_hash` idéntico · barrido de patrones VIN sobre el pack: 0 coincidencias.

