# Dictamen QA — ADR-0012 (contrato v0.2), implementación en `pack-compiler`/`sim-core` y guía de esquema

- **Informe:** `docs/reviews/2026-12-15-dictamen-adr-0012-contrato-v0-2.md`
- **Fecha:** 2026-12-15 (hora local 20:26 +01:00)
- **Emisor:** Verificador de Seguridad y Calidad — auditoría independiente; no edita el entregable.
- **Objeto auditado:**
  - `docs/adr/ADR-0012-contrato-v0-2-bajada-retirada-soportes-y-gate-arranque-suelo.md` (SHA-256 `debcaca22abe6739b0ef61aa5bea85e771cceecfd7ec0742477bb2860ea6fd5a`, 34.434 bytes).
  - Implementación en `packages/pack-compiler/` (esquema v0.2 embebido, validación, semántica, bundle, CLI) y `packages/sim-core/` (motor determinista fail-closed) con sus pruebas y fixtures.
  - `docs/schemas/vehicle-pack.v0.2.schema.json` (SHA-256 `edb13ffe930b2779479a492de15a5d42eeddf13dde2f68f72d2bc372de53c85d`, 49.804 bytes) y `docs/schemas/README.md` §11 (SHA-256 `34cc194a62b1268ef3634f166ecef14f060d4a8c55853fc94bcd3589e308213f`).
  - Coherencia documental en `AGENTS.md`, `README.md`, `docs/00-resumen-ejecutivo.md`, `docs/03-arquitectura.md`, `docs/04-hoja-de-ruta.md`, `docs/05-agentes.md`, `docs/08-backlog-mvp.md` y `visual/garage-twin-plan.html`.
  - Estado del pack `vehicle-packs/subaru-brz-zc6-2020` (no modificado por la ADR-0012) y no regresión del pack congelado `vehicle-packs/toyota-gt86-zn6`.
- **Veredicto:** **FAIL** — 1 hallazgo P1 bloqueante, 2 P2 y 3 P3; sin P0.
- **Nota de alcance:** el FAIL no describe un agujero de seguridad abierto que permita una acción peligrosa con un pack legítimo: en lo comprobado, compilador y motor bloquean fail-closed. El P1 es una contradicción de contrato/implementación que hace inalcanzable el plan de migración §9 y, con ello, la aceptación del entregable; los P2 son incumplimientos acotados de la defensa en profundidad prometida en ejecución.

## 1. Veredicto y respuestas exigidas

### 1.1 Resumen por severidad

| Severidad | Nº | Hallazgos |
|---|---|---|
| P0 | 0 | — |
| P1 | 1 | P1-01: contradicción ADR-0012 §4.1 ↔ §9/«Compatibilidad y migración» y en la implementación (bloquea la migración del BRZ) |
| P2 | 2 | P2-01: propiedades extra en efectos aceptadas en runtime; P2-02: reactivación de estado protegido ya activo aceptada en runtime |
| P3 | 3 | P3-01: `number`/`enum` descritos como «diferidos a v0.2»; P3-02: §11.4 omite el requisito `validated`+`executable: true`; P3-03: CLI imprime «v0.1» para packs v0.2 |

### 1.2 (a) ¿Son aceptables la ADR-0012 y su implementación?

**No, tal como están.** La dirección del contrato v0.2 es coherente con ADR-0002/ADR-0003 y con el principio de seguridad: efectos con valor tipados, `lower_vehicle` con los mismos requisitos que la activación, modelo de fases, prohibición incondicional de `start_engine` con el estado protegido activo, gate negativo efectivo y v0.1 intacto. Sin embargo:

- La ADR se contradice a sí misma: §4.1 (líneas 52 y 59) exige `validated` + `executable: true` para activar y desactivar; §9 y «Compatibilidad y migración» (líneas 131–138, 163 y 232) ordenan migrar el BRZ **manteniendo** `draft`/`executable: false` y obtener 0 errores/0 avisos con 24 pasos. La implementación (`semantics.ts:988-990` y `1007-1011`) y la prueba `v02.test.ts:232-241` aplican §4.1, de modo que la migración §9 en copia temporal devuelve exit 1 con 2 `E-SAFETY-GATE`.
- Dos promesas de defensa en profundidad del motor no se cumplen: propiedad extra en un efecto (P2-01) y reactivación de un estado protegido ya activo (P2-02).
- P3 documentales y cosméticos (P3-01, P3-02, P3-03).

Para aceptar: corregir P1-01 (ADR + implementación + prueba), P2-01 y P2-02, y P3-01/P3-02 (P3-03 opcional), y volver a someter a dictamen. La re-auditoría repetirá los mismos puntos y comprobará las pruebas nuevas.

### 1.3 (b) ¿Se autoriza al Archivista a migrar el BRZ según ADR-0012 §9?

**No en el estado actual.** El paso 7 de §9 exige `npm run validate:packs` sin errores con `draft`/`executable: false`, pero el compilador rechaza la activación y la desactivación protegidas en procedimientos que no sean `validated` + `executable: true`. La copia migrada conforme a §9 compila con exit 1, 2 `E-SAFETY-GATE` y `pack_hash: null`.

Condiciones para autorizar la migración (tras corregir P1-01 y obtener dictamen favorable de re-auditoría):

1. Documento de corrección de la ADR-0012 (fe de erratas o nueva versión con estado y fecha) que elimine la contradicción y fije inequívocamente si un procedimiento `draft`/no ejecutable puede declarar efectos sobre estados protegidos y superar el compilador; con la implementación y pruebas correspondientes aceptadas por QA.
2. Migración del §9 (ajustada a la corrección): etiquetas `@0.2` en `pack.yaml`, `vehicle.yaml`, `sources.yaml` y `states.yaml` (no en `assets/licenses.yaml`); efecto `{state: vehicle.supported_on_jack_stands, value: true}` en `place_jack_stands`; paso nuevo `lower_vehicle` entre `install_filler_cap` y `start_engine_for_level_check`; en los seis pasos posteriores, quitar la precondición protegida y añadir el gate `vehicle.supported_on_jack_stands == false`; añadirlo también en `final_checks`; actualizar textos y `hints` con los textos ya verificados del pack (S-011/S-012/spec textual), sin páginas ni valores nuevos.
3. Mantener intactos `states.yaml` (22 estados), las 24 specs, partes, herramientas, consumibles y assets; no migrar el pack GT86.
4. Compilar (`npm run validate:packs`, `npm test`): 24 pasos, 0 errores/0 avisos, nuevo `pack_hash` registrado, sin cambiar `draft`/`executable: false` (si la corrección de P1-01 mantiene esa combinación) y sin tocar `validated`/`executable: true`.
5. Solicitar a QA la re-auditoría de la migración y del nuevo `pack_hash`.

Si el Arquitecto/Mavis optara por la opción B (redefinir §9 para no exigir efectos protegidos en `draft`), esta autorización condicional cambia y QA deberá re-evaluar el nuevo plan; tal como está escrito §9, la migración queda bloqueada en ambos casos.

### 1.4 (c) Qué debe verificar el veredicto posterior de `validated`/`executable: true`

1. **Estado del pack y trazabilidad de fuentes:** BRZ `@0.2` en los cuatro documentos raíz; 24 pasos (o los que fije la ADR corregida); 0 errores/0 avisos; nuevo `pack_hash` registrado; 22 estados y 24 specs sin cambios materiales; `vehicle.supported_on_jack_stands` con `type: boolean`, `initial: false` y `protected: true`; `lift.support_points.jack_stand_locations_s016` `verified` y aplicable a la unidad (S-017 acotada, no oficial); sin fuentes, specs ni valores nuevos sin respaldo.
2. **Procedimiento:** activación en `place_jack_stands` con `action_type: place_tool`, `target: lift.support_points`, `tool: tool.jack_stands`, `parameters.support_points: @spec(lift.support_points.jack_stand_locations_s016)`, cuatro precondiciones auxiliares, `tool_required` de `tool.jack_stands` (`safety_equipment: true`) y cuatro `safety_gate == true`; paso `lower_vehicle` con acción `lower_vehicle`, mismo `support_points`, efecto `false`, `tool_required` de herramienta de seguridad, precondición del estado protegido más auxiliares y gates; pasos posteriores sin precondición protegida y con gate negativo efectivo; `final_checks` con gate negativo; `start_engine` con gate negativo y sin precondición protegida; textos contrastables con S-011/S-012/spec textual (sin páginas ni valores inventados); `status: validated` y `executable: true` concedidos solo en el acto autorizado por el dictamen separado.
3. **Compilación determinista:** dos compilaciones con `--out` → cinco artefactos idénticos byte a byte; `pack.bundle.json` y `compile.report.json` con `schema_version: "0.2"`; `pack.hash` y `compile.report.json` coherentes; `assets.manifest.json` y `search.index.json` en `"0.1"`.
4. **Ejecución real en `sim-core` con el bundle del pack:** `createSession` aceptado; `start_session` aceptado; recorrido completo hasta `completed` con `vehicle.supported_on_jack_stands` en `false`; `EffectsApplied` de la bajada con `from: true` y `to: false`, sin otros cambios del estado protegido; replay determinista (mismos eventos y digest).
5. **Fail-closed en runtime con el pack real y mutaciones:** `start_engine` con el estado protegido activo → `SafetyBlocked` `E-SAFETY-GATE` (incluso si se elimina el gate negativo del bundle); `lower_vehicle` con acción incorrecta, sin herramienta de seguridad, sin precondición, con `support_points` no coincidente o con el estado degradado a `draft` → `E-SAFETY-GATE`; gate negativo en un paso con el estado activo y en `final_checks` → `safety_gate_failed`; check `state equals: false` sobre el estado activo en `final_checks` → `protected_precondition_failed`; `start_session` sobre `draft` → `action_not_accepted`; `schema_version` no soportada → `bundle_invalid`; efecto con forma inválida (incluida propiedad extra) y reactivación de protegido activo → bloqueo (exige P2-01/P2-02 corregidos).
6. **Compatibilidad:** GT86 sin cambios (`pack_hash` `5908cc34…`, 1 aviso `E-UNIT`); `npm test` en verde; `validate:packs` exit 0; `docs/schemas/vehicle-pack.v0.1.schema.json` intacto; ningún dato crítico nuevo sin fuente; sin secretos ni datos personales.
7. **Documentación:** P2-01/P2-02 cerrados en el pack solo si la migración y el veredicto lo permiten; actualizar `docs/04`, `docs/00`, `docs/03`, `docs/08`, README, AGENTS y `docs/schemas/README.md` (incluidos P3-01 y P3-02); registrar el nuevo `pack_hash`; la ingesta sigue pendiente de ADR propio.

## 2. Comprobaciones realizadas

1. **Lectura y contraste documental:** `AGENTS.md`, `docs/00-resumen-ejecutivo.md`, `docs/03-arquitectura.md`, `docs/07-calidad-seguridad-legal.md`, ADR-0002, ADR-0003, ADR-0012 completa (232 líneas), `docs/schemas/README.md` (incluido §11), `README.md`, `docs/04`, `docs/05`, `docs/08`, README de `pack-compiler` y de `sim-core`, y vista visual.
2. **Lectura de código y pruebas:** `packages/pack-compiler/src/{validate,semantics,build,compiler,cli,types,schema-v01,schema-v02}.ts`, `packages/sim-core/src/{engine,types}.ts`, fixtures `example-pack-v02` y `example-demo`, `packages/pack-compiler/test/v02.test.ts`, `helpers-v02.ts`, `packages/sim-core/test/v02.test.ts` y `fixtures-v02.ts`.
3. **Suite completa:** `npm test` ejecutado al inicio y de nuevo al cierre → exit 0, **117/117** (0 fail; duración 4.651 ms al cierre). No se ejecutó `tsc` (no está instalado; no hay `node_modules`).
4. **Validación de packs:** `npm run validate:packs` → exit 0. BRZ VÁLIDO, 0 errores/0 avisos, 7 fuentes, 24 specs, 22 estados, 9 partes, 5 herramientas, 1 consumible, 1 procedimiento, 23 pasos, 0 diagnósticos, 1 asset, `pack_hash 82876bce9d19dae9bd13cb04af9df5f4d72df65885a5cce91ef059061f3d883b`. GT86 VÁLIDO, 0 errores/1 aviso `E-UNIT` en `vehicle.yaml#/unit_profile/engine_code:47`, `pack_hash 5908cc343d68ad6aa32ba4e75a70ecf365305da51a0302d8e99af9a9c5a47014`.
5. **Compilación determinista del BRZ:** dos ejecuciones con `--out` en `%TEMP%\qa-adr0012-brz-a` y `%TEMP%\qa-adr0012-brz-b` → exit 0 en ambas; los cinco artefactos son idénticos byte a byte (hashes en §3.1). El informe da `schema_version: "0.1"`, `pack_status: "draft"` y 23 pasos; el bundle es v0.1.
6. **Equivalencia de esquemas:** comparación estructural del JSON Schema v0.2 publicado con `VEHICLE_PACK_SCHEMA_V02` (y v0.1 con `VEHICLE_PACK_SCHEMA_V01`) y delta v0.1→v0.2 (script `qa-adr0012-schema-compare.mjs`, §3.2).
7. **Simulación de la migración §9:** copia temporal del pack BRZ en `%TEMP%\qa-adr0012-brz-migrated` transformada según §9 (etiquetas `@0.2`, activación, paso `lower_vehicle`, gates negativos en pasos posteriores y `final_checks`; 24 pasos) y compilada con la CLI → exit 1 con 2 `E-SAFETY-GATE` (§3.4).
8. **Elusión del compilador:** batería de 30 casos en memoria sobre fixtures sintéticos (`qa-adr0012-compiler-bypass.mjs` y `qa-adr0012-v01-check.mjs`), sin tocar `vehicle-packs/` (§3.5).
9. **Elusión del motor:** batería de 24 casos sobre fixtures sintéticos v0.2 y bundles manipulados en memoria (`qa-adr0012-runtime-bypass.mjs` y `qa-adr0012-final-gate.mjs`) (§3.6).
10. **Estado del pack y documentación:** el BRZ sigue `draft`/`executable: false`, sin migrar, 23 pasos, `effects: []` en `place_jack_stands` (`procedures/cambio-aceite-y-filtro.yaml:92-93,107`); P2-01/P2-02 siguen abiertos en el pack; la documentación revisada describe la ADR-0012 y su implementación como pendientes de dictamen QA y no promociona `validated` ni `executable: true`; la ingesta sigue pendiente de ADR propio (`docs/schemas/README.md:245`, `docs/03-arquitectura.md:373`).
11. **Privacidad y secretos:** escaneo de 140 archivos (`docs`, `packages`, `vehicle-packs`, `tests`, `visual`) y focalizado en los 17 archivos nuevos/modificados de la ADR-0012 (§3.7).
12. **Hashes y cambios concurrentes:** hashes SHA-256 de los archivos auditados antes y después; `docs/04-hoja-de-ruta.md` cambió durante la sesión (Mavis, 20:15:33) y se releyó completo su contenido sobre ADR-0012 (§3.8).

## 3. Evidencia y resultados observados

### 3.1 Suite, validación y determinismo

- `npm test` al cierre: `tests 117`, `pass 117`, `fail 0`, `cancelled 0`, `skipped 0`, `duration_ms 4651.04`, exit 0. Coincide con el total declarado en la ADR (línea 156); la ADR desglosa 38 compilador + 57 núcleo + 22 integración/neutralidad.
- `npm run validate:packs` al cierre: exit 0; BRZ y GT86 válidos; GT86 con el aviso preexistente `E-UNIT vehicle.yaml#/unit_profile/engine_code:47`.
- Compilación determinista BRZ (ambas ejecuciones exit 0; hashes idénticos en `qa-adr0012-brz-a` y `qa-adr0012-brz-b`):

| Artefacto | SHA-256 |
|---|---|
| `assets.manifest.json` | `adbf92ceb5baf462b302c0412091d2896fb1b1c586bb81475db4eb59574eec33` |
| `compile.report.json` | `139e3e5738d20842ab649f3cab4ef5f8c9e1b0812fe5c95017dee7706401bad5` |
| `pack.bundle.json` | `bc1b3a3693775831d94fa06ac53d4b4df44758013b892e3a6cb0993e71de3591` |
| `pack.hash` | `d8588a7e40b081c8576deff085231db91f990f2228d485d5581bec6b8f3813ca` (contenido: `82876bce9d19dae9bd13cb04af9df5f4d72df65885a5cce91ef059061f3d883b`) |
| `search.index.json` | `529bb7346739728937930b63da7a88c5b78e8f8ec12111256e5d889079ed7edd` |

### 3.2 Equivalencia de esquemas y delta v0.1→v0.2

- `docs/schemas/vehicle-pack.v0.2.schema.json` sin las anotaciones `title`/`description` es idéntico a `VEHICLE_PACK_SCHEMA_V02` (`packages/pack-compiler/src/schema-v02.ts`); el v0.1 también es idéntico a `VEHICLE_PACK_SCHEMA_V01`. No hay divergencia de reglas entre la especificación publicada y la embebida.
- Delta v0.1→v0.2: exactamente los nueve cambios previstos: `$id`; cuatro `const` de etiquetas `@0.2` (`pack`, `vehicle`, `sources`, `states`); `Step.effects.items` pasa a `#/$defs/effect`; eliminación de `uniqueItems` en `effects`; `lower_vehicle` añadido a `actionType`; nuevo `$defs/effect` con `oneOf` (cadena `dottedId` u objeto `{state, value}` con `additionalProperties: false`).
- La eliminación de `uniqueItems` del esquema delega la detección de duplicados en el compilador (`semantics.ts:906-919`, `E-DUP`), conforme a la ADR; en runtime los duplicados contradictorios bloquean con `E-STATE-TYPE` y los idénticos se aceptan (observación O-01).
- No se validó el JSON Schema con un validador externo independiente (no hay dependencias); ver §5.

### 3.3 Estado del pack y coherencia documental

- BRZ: 23 pasos, `draft`, `executable: false`; `place_jack_stands` con `effects: []` y comentario que advierte que en `draft` un efecto produciría `E-SAFETY-GATE` (`procedures/cambio-aceite-y-filtro.yaml:91-93,107`); 24 specs (15 `verified`, 2 `unverified`, 7 `deprecated`), 22 estados, 7 fuentes.
- `docs/schemas/README.md` §11 describe el contrato v0.2 y su migración; §11.4 (líneas 320–324) no recoge el requisito `validated`+`executable: true` (P3-02, ligado a P1-01).
- `docs/schemas/README.md:79,183` y `docs/adr/ADR-0003-motor-determinista-fail-closed.md:34,113,156` siguen diciendo que `number`/`enum` quedan «diferidos a v0.2»; es incorrecto tras ADR-0012 (el propio ADR línea 40 y `README.md:248` dicen que siguen diferidos a una versión posterior) (P3-01).
- `docs/00`, `docs/03`, `docs/04`, `docs/05`, `docs/08`, README, AGENTS y `visual/` revisados: presentan la ADR-0012 y su implementación como pendientes de dictamen QA, el pack como `draft`/no ejecutable y la migración como pendiente; no se observó promoción prematura ni equivalencia GT86/BRZ. `docs/03:358` y `docs/00:45` la describen como «Aceptada»/«publicada»; el estado de la ADR tendrá que registrarse conforme al presente dictamen (observación O-02).
- El fixture v0.2 `packages/pack-compiler/test/fixtures/example-pack-v02/pack.yaml:38-39` es `validated` + `executable: true`, razón por la que la suite en verde no detecta P1-01; la prueba `v02.test.ts:232-241` consagra el requisito actual (doble `E-SAFETY-GATE` al pasar a `executable: false`).

### 3.4 Compilación de la migración §9 (evidencia de P1-01)

Comando: `node packages/pack-compiler/src/cli.ts "$env:TEMP\qa-adr0012-brz-migrated" --json` → **exit 1**:

- `counts.steps: 24`; `pack_status: "draft"`; `schema_version: "0.2"`; `ok: false`; `pack_hash: null`; 0 avisos; 2 errores:
  - `E-SAFETY-GATE` en `procedures/cambio-aceite-y-filtro.yaml`, línea 96, `#/steps/1`: «paso 'maint.oil_and_filter.place_jack_stands': efecto sobre estado protegido (vehicle.supported_on_jack_stands) en un procedimiento que no es validated y executable: true».
  - `E-SAFETY-GATE` en `procedures/cambio-aceite-y-filtro.yaml`, línea 497, `#/steps/17`: «paso 'maint.oil_and_filter.lower_vehicle_and_remove_jack_stands': desactivación del estado protegido (vehicle.supported_on_jack_stands) en un procedimiento que no es validated y executable: true».
- La transformación aplicada a la copia sigue §9: etiquetas `@0.2` en los cuatro documentos, sustitución de `effects: []` por el efecto booleano de activación, inserción del paso `lower_vehicle` tras `install_filler_cap` (24 pasos), retirada de la precondición protegida en los seis pasos posteriores con gate negativo, y gate negativo en `final_checks`.
- Causa en código: `packages/pack-compiler/src/semantics.ts:986-990` (activación) y `semantics.ts:1007-1011` (desactivación) exigen `procedure.status === "validated" && executable`; el motor exige lo mismo en `engine.ts:1306-1328` y `1329-1374` para poder ejecutar.

### 3.5 Batería de elusión del compilador

Sobre fixture sintético v0.2 (`example-pack-v02`, `validated`+`executable: true`) y mutaciones en memoria (`qa-adr0012-compiler-bypass.mjs`):

| Caso | Resultado observado |
|---|---|
| `baseline_clean` | OK: 0 errores, 9 pasos |
| `draft_procedure_keeps_effects` (procedimiento en `draft` con activación y desactivación) | 2 `E-SAFETY-GATE` (pasos 0 y 6) |
| `lower_wrong_action` (`inspect` en lugar de `lower_vehicle`) | 1 `E-SAFETY-GATE` con pista de `lower_vehicle` |
| `lower_without_safety_tool_check` | 1 `E-SAFETY-GATE` |
| `lower_without_protected_precondition` | 1 `E-SAFETY-GATE` |
| `lower_support_points_mismatch_with_valid_second_spec` | 1 `E-SAFETY-GATE` |
| `lower_support_points_not_applicable_second_spec` | 1 `E-SPEC-COND` + 1 `E-SAFETY-GATE` + 1 aviso |
| `phase_missing_precondition_while_active` | 1 `E-SAFETY-GATE` |
| `phase_precondition_while_inactive` | 1 `E-SAFETY-GATE` |
| `phase_negative_gate_while_active` | 1 `E-SAFETY-GATE` |
| `phase_positive_gate_after_lowering` | 1 `E-SAFETY-GATE` |
| `phase_missing_negative_gate_after_lowering` | 1 `E-SAFETY-GATE` |
| `phase_double_activation` | 3 `E-SAFETY-GATE` (incluye «activa … cuando ya está activo») |
| `phase_double_deactivation` | 5 `E-SAFETY-GATE` |
| `phase_end_active_allowed` (termina con el vehículo apoyado) | OK: 0 errores, 7 pasos (permitido por ADR §5.5) |
| `start_engine_no_negative_gate` | 2 `E-SAFETY-GATE` |
| `start_engine_positive_gate` | 4 `E-SAFETY-GATE` |
| `start_engine_with_protected_precondition` | 2 `E-SAFETY-GATE` |
| `start_engine_state_undeclared` | 17 errores (`E-STATE-UNDECLARED` + `E-SAFETY-GATE`) |
| `mixed_vehicle_label_01`, `mixed_sources_label_01`, `mixed_states_label_01` | 2 `E-SCHEMA` cada uno |
| `mixed_pack_01_others_02` | 9 errores (`E-SCHEMA` + `E-STATE-TYPE`) |
| `v02_effect_value_string` | 12 errores; incluye `E-STATE-TYPE` (en cascada, errores de fase) |
| `v02_effect_missing_value` | 12 errores; incluye `E-STATE-TYPE` (en cascada, errores de fase) |
| `v02_effect_extra_property` | 1 `E-STATE-TYPE` |
| `v02_effect_duplicate_state` | 1 `E-DUP` |

Nota: el caso auxiliar `manifest_executable_false_only` (cambiar solo `executable` a `false` dejando `status: validated` en el manifiesto) produce `E-MANIFEST` por incoherencia más 2 `E-SAFETY-GATE`; no se usa como evidencia de migración.

V0.1 (fixture v0.1 real, `qa-adr0012-v01-check.mjs`):

| Caso | Resultado observado |
|---|---|
| `v01_baseline` | OK: 0 errores |
| `v01_lower_vehicle_action` | 1 `E-SCHEMA` en `#/steps/2/action_type` (valor no permitido `lower_vehicle`) |
| `v01_object_effect` | 1 `E-STATE-TYPE` en `#/steps/1/effects/0` (se esperaba string y se recibió object) |

### 3.6 Batería de elusión del motor

Sobre fixture sintético v0.2 y bundles manipulados en memoria (`qa-adr0012-runtime-bypass.mjs`; `qa-adr0012-final-gate.mjs` para el caso de `final_checks`):

| Caso | Resultado observado |
|---|---|
| Baseline v0.2 | `completed`; estado protegido `false`; `engine_running: true` |
| `start_engine` con protegido activo, sin gates | `SafetyBlocked` `E-SAFETY-GATE`; `engine_running: false`; protegido `true`; `blocked` |
| `start_engine` con protegido activo y gate negativo presente | `SafetyBlocked` `E-SAFETY-GATE`; `engine_running: false`; protegido `true`; `blocked` |
| `lower_vehicle` con acción incorrecta | `E-SAFETY-GATE` (falta `action_type lower_vehicle`); protegido `true` |
| `lower_vehicle` sin herramienta de seguridad | `E-SAFETY-GATE` (falta `tool_required` de seguridad); protegido `true` |
| `lower_vehicle` sin precondición protegida | `E-SAFETY-GATE` (falta precondición); protegido `true` |
| `lower_vehicle` con `support_points` no coincidente | `E-SAFETY-GATE`; protegido `true` |
| `lower_vehicle` con `support_points` fuera del namespace | `E-SAFETY-GATE`; protegido `true` |
| `lower_vehicle` con estado degradado a `draft` | `E-SAFETY-GATE` (falta «procedimiento validated y executable»); protegido `true` |
| Efecto con propiedad extra en paso `lower_vehicle` (protegido) | **ACEPTADO**: `step_activated`, protegido `false` (P2-01) |
| Efecto con propiedad extra en paso `drain` (no protegido) | **ACEPTADO**: `drained: true` (P2-01) |
| `value` no booleano | `E-STATE-TYPE`; protegido `true` |
| `value` ausente | `E-STATE-TYPE`; protegido `true` |
| Duplicados contradictorios (`true` y `false`) | `E-STATE-TYPE`; protegido `true` |
| Duplicado idéntico | aceptado (observación O-01) |
| Bundle `schema_version: "0.1"` con efecto objeto | `E-STATE-TYPE`; protegido `false`; `blocked` |
| `schema_version` `"0.3"` o ausente | `createSession` rechaza con `bundle_invalid` |
| Reactivación de protegido ya activo en `lower_vehicle` (`value: true`) | **ACEPTADO**: `step_activated`, `protectedBefore: true`, `protectedAfter: true`, `changes: []` (P2-02) |
| Gate negativo en paso con estado activo | `safety_gate_failed`; `blocked`; protegido `true`; efecto no aplicado (`leak: false`) |
| Gate negativo en paso intermedio con estado activo | `safety_gate_failed` en `example.step.inspect_leak` (bloquea antes de `final_checks`) |
| Gate negativo en `final_checks` con estado activo (prueba aislada) | `safety_gate_failed`; `finalChecks[2]` `failed`; `completedEvent: false` |
| Check `state equals: false` sobre protegido activo en `final_checks` | `protected_precondition_failed`; `blocked`; protegido `true` |
| `start_session` sobre pack `draft` | `ActionRejected` `action_not_accepted`; la sesión sigue en `ready` |

Precisión de método: en la primera mutación de `final_checks` el bloqueo ocurría en un paso intermedio (`inspect_leak`) porque conservaba su gate negativo; la prueba aislada `qa-adr0012-final-gate.mjs` elimina ese gate del paso intermedio y confirma el bloqueo en `final_checks` (`outcomes`: siete pasos aceptados y `blocked:safety_gate_failed`; `completedEvent: false`).

### 3.7 Privacidad y secretos

- Escaneo de 140 archivos (`.md` 52, `.ts` 44, `.yaml` 35, `.json` 4, `.svg` 4, `.html` 1) en `docs`, `packages`, `vehicle-packs`, `tests` y `visual`: 0 coincidencias de credenciales (`password`, `api_key`, `secret`, `bearer`, `authorization`), 0 correos electrónicos.
- Patrón VIN-like (17 caracteres alfanuméricos): solo fixtures sintéticos `TESTVN00000000000`, constantes numéricas de unidades y texto de pruebas; ningún VIN real.
- Rutas locales y `usuario`: aparecen en documentos previos (biblioteca privada en `docs/fuentes.md`, routing en `docs/agent-model-routing.md`, ADR-0009 e informes previos), no en los 17 archivos nuevos/modificados de la ADR-0012 (0 coincidencias en `schema-v02.ts`, `schema v0.2`, `README` de esquemas, `validate.ts`, `semantics.ts`, `engine.ts`, READMEs, pruebas v0.2, ADR-0012).
- No hay assets nuevos en esta ADR (solo código, esquema y documentación); no procede revisión de licencias nuevas.

### 3.8 Trazabilidad y cambios concurrentes

- Hashes verificados al inicio y al cierre (sin cambios): ADR-0012 `debcaca2…`; esquema v0.2 `edb13ffe…`; esquema v0.1 `312a0795…`; `docs/schemas/README.md` `34cc194a…`; `AGENTS.md` `0954eb5c…`; `README.md` `d62255f6…`; `docs/00` `31ea2208…`; `docs/03` `31c3b706…`; `docs/05` `08b61fc0…`; `docs/08` `55c046df…`; `semantics.ts` `9828ef5f…`; `engine.ts` `e1a9898d…`; procedimiento BRZ `9ebed9e0…`; `pack.yaml` BRZ `83b659b6…`.
- `docs/04-hoja-de-ruta.md`: hash al inicio de la sesión `0d208479…`; hash actual `f6eb7b082bf37b8907df18cf57383b9571a12ec6854064ce197c1b27f87a1d2b` (36.243 bytes, modificación 2026-12-15 20:15:33). Se releyó su contenido sobre ADR-0012/P2-01/P2-02: mantiene «pendiente de dictamen QA», el pack `draft`/`executable: false` y la migración como paso siguiente; es coherente. No se auditó el diff (no hay Git) ni otros cambios concurrentes de Mavis.
- No se modificó ningún archivo del entregable; solo se creó este informe. Las pruebas de mutación se ejecutaron en memoria o en copias bajo `%TEMP%`.

## 4. Hallazgos ordenados por severidad

### P1-01 — Contradicción bloqueante entre ADR-0012 §4.1 y §9/«Compatibilidad y migración», reflejada en compilador, motor y pruebas

- **Condición que lo dispara:** aplicar la migración del BRZ descrita en §9 (etiquetas `@0.2`; efecto de activación en `place_jack_stands`; paso `lower_vehicle` con efecto de desactivación) manteniendo `draft` e `executable: false`, y ejecutar el compilador (`npm run validate:packs` o CLI).
- **Hecho confirmado (ADR):** el requisito 1 de §4.1 (línea 52) exige para la desactivación «procedimiento `validated` y `executable: true`»; la línea 59 exige lo mismo para la activación («conserva los requisitos de ADR-0003 §7 sin cambios»). En cambio, §9 y «Compatibilidad y migración» ordenan migrar sin cambiar `draft`/`executable: false` (líneas 131–138: «No cambiar `pack.status` (`draft`) ni `executable` (`false`)»; línea 163: «El pack debe permanecer `draft` y `executable: false` hasta el veredicto separado de QA»; línea 232: «0 errores / 0 avisos, 24 pasos … Sin cambiar `draft`/`executable: false`»).
- **Hecho confirmado (implementación):** `semantics.ts:986-990` emite `E-SAFETY-GATE` para toda activación protegida si no es `validated` + `executable`; `semantics.ts:1007-1011` hace lo mismo con la desactivación; `engine.ts:1306-1328` y `1329-1374` replican el requisito en ejecución; `v02.test.ts:232-241` afirma que el paso a `executable: false` debe producir «desactivación … en un procedimiento que no es validated y executable: true» y «efecto sobre estado protegido … en un procedimiento que no es validated y executable: true».
- **Hecho confirmado (observado):** la copia migrada según §9 compila con exit 1: 2 errores `E-SAFETY-GATE` (campo `steps/1` línea 96 y `steps/17` línea 497), `ok: false`, `pack_hash: null`, 24 pasos, 0 avisos (§3.4). El fixture v0.2 de las pruebas es `validated` + `executable: true` (`example-pack-v02/pack.yaml:38-39`), por lo que `npm test` no detecta la incompatibilidad.
- **Impacto observado:** (1) la ADR-0012 es internamente contradictoria y no puede cumplirse tal como está; (2) la migración §9 queda bloqueada por diseño fail-closed; (3) el paso 7 de §9 (24 pasos, 0 errores/0 avisos) es inalcanzable sin cambiar `draft`/`false` o sin cambiar el contrato; (4) `docs/04-hoja-de-ruta.md` §10 (línea 191), `docs/00`, `docs/03` y `docs/08` instruyen al Archivista a una migración que el compilador rechaza; (5) un pack `@0.2` en `draft` con efectos protegidos no puede validarse, lo que impide revisar la migración antes de la promoción. No hay efecto peligroso abierto: el compilador bloquea y el motor no inicia sesiones `draft` (`action_not_accepted`, §3.6).
- **Evidencia reproducible:** leer ADR-0012 líneas 52, 59, 131–138, 163 y 232; compilar la copia temporal `%TEMP%\qa-adr0012-brz-migrated` (generada por `qa-adr0012-migrate.mjs`) con `node packages/pack-compiler/src/cli.ts <copia> --json`; revisar `semantics.ts:983-1033`, `v02.test.ts:232-241` y `example-pack-v02/pack.yaml:38-39`; `node %TEMP%\qa-adr0012-compiler-bypass.mjs` (caso `draft_procedure_keeps_effects`).
- **Severidad:** P1 (bloquea la aceptación de la ADR/implementación y la migración; no es P0 porque no hay elusión de seguridad, sino un bloqueo y una contradicción de contrato).
- **Hipótesis:** la intención del Arquitecto era permitir modelar en `draft` los efectos y el modelo de fases y reservar `validated`+`executable: true` para la ejecución (es coherente con el comentario del pack `cambio-aceite-y-filtro.yaml:91-93` y con el diseño de §9), pero la ADR no lo dice así en §4.1. No es un hecho confirmado.
- **Corrección requerida (propuesta de QA; no ejecutada):** decisión del Arquitecto/Mavis: (A) modificar la ADR y la implementación para que un procedimiento `draft`/no ejecutable pueda declarar efectos y modelo de fases (con validación completa de seguridad) y el requisito `validated`+`executable: true` quede para la ejecución en `sim-core`, actualizando `semantics.ts`, pruebas y documentación; o (B) redefinir §9/secuencia para no incluir efectos protegidos mientras el procedimiento siga `draft` (contradice el propósito de mantener `draft` durante la migración). Hasta la corrección no debe autorizarse la migración.

### P2-01 — El motor acepta y aplica efectos con propiedades extra (forma inválida) en bundles v0.2 manipulados

- **Condición que lo dispara:** ejecutar en `sim-core` un bundle v0.2 manipulado cuyo paso contenga un efecto objeto con propiedades adicionales, p. ej. `{state: vehicle.supported_on_jack_stands, value: false, extra: 1}` en el paso `lower_vehicle` o `{state: example.fluid_drained, value: true, extra: 1}` en `drain`.
- **Hecho confirmado:** `engine.ts:1017-1025` normaliza como efecto válido todo objeto con `state` cadena y `value` booleano, sin comprobar claves extra; el efecto se aplica (`engine.ts:1377-1381`). Resultado observado (§3.6): `effect_extra_property_protected` → `step_activated`, estado protegido `false`; `effect_extra_property_unprotected` → `accepted`, `drained: true`. En cambio, `value` no booleano o ausente sí bloquean con `E-STATE-TYPE`, y el compilador rechaza la propiedad extra con 1 `E-STATE-TYPE` (§3.5).
- **Contrato incumplido:** ADR-0012 líneas 37 y 79 (forma inválida —incluida propiedad extra— ⇒ `E-STATE-TYPE` en ejecución) y el esquema v0.2 (`additionalProperties: false` en `$defs/effect`).
- **Impacto observado:** la barrera de defensa en profundidad prometida en la sección 6 de la ADR no se cumple para bundles manipulados: un efecto malformado se aplica en silencio, con la semántica declarada. No permite saltarse gates ni la prohibición de `start_engine` con el estado activo, y un pack compilado legítimo no puede producirlo (el compilador lo rechaza).
- **Evidencia reproducible:** `engine.ts:1016-1026` y `1273-1276`; `node %TEMP%\qa-adr0012-runtime-bypass.mjs` (claves `effect_extra_property_protected` y `effect_extra_property_unprotected`); ADR-0012 líneas 37, 75–82 y 91.
- **Severidad:** P2 (defensa en profundidad incompleta en runtime; requiere bundle manipulado; sin efecto peligroso observado).
- **Hipótesis:** no se ha comprobado si un objeto con `state` vacío o con claves heredadas complica el caso; la comprobación recomendada de claves exactas (`state`, `value`) cubre la forma del contrato. No se ha probado un bundle v0.2 con `effects` no array; `Array.isArray` lo trata como lista vacía en `engine.ts:1013`.
- **Corrección requerida:** en `engine.ts`, validar que un efecto objeto tiene exactamente las claves `state` y `value` (rechazar cualquier otra con `E-STATE-TYPE`), y añadir prueba en `packages/sim-core/test/v02.test.ts`.

### P2-02 — El motor permite reactivar un estado protegido ya activo (`true` → `true`) en un paso manipulado

- **Condición que lo dispara:** un bundle v0.2 manipulado donde el paso `lower_vehicle` (o cualquier paso que cumpla los requisitos de activación) tiene efecto `{state: vehicle.supported_on_jack_stands, value: true}` cuando el estado ya está activo, p. ej. sustituyendo el efecto `false` del paso de bajada.
- **Hecho confirmado:** `engine.ts:1306-1328` comprueba los requisitos de activación (procedimiento `validated` + `executable`, herramienta de seguridad, precondiciones no vacías, `support_points` del namespace) pero no comprueba que el estado esté inactivo; `engine.ts:1377-1381` aplica el valor y solo registra cambio si `from !== value`. Resultado observado (§3.6): `reactivation_while_active` → `step_activated`, `protectedBefore: true`, `protectedAfter: true`, `changes: []`.
- **Contrato incumplido:** ADR-0012 línea 59: «La validación de que solo se activa un estado inactivo … se realiza en el compilador (modelo de fases, §5) y en el motor (defensa en profundidad)»; línea 57 (no se desactiva un estado inactivo) y §5.4. El compilador sí lo cumple (`phase_double_activation`, 3 `E-SAFETY-GATE`).
- **Impacto observado:** un bundle manipulado puede marcar como completado un paso `lower_vehicle` que no desactiva el estado protegido (mentira de estado en el registro), sin bajada efectiva; los pasos posteriores quedan bloqueados por el gate negativo y `start_engine` sigue prohibido con el estado activo (`engine.ts:938-947`), por lo que no se llega a arrancar con el vehículo apoyado. Es una desviación de la defensa en profundidad prometida, sin efecto peligroso observado.
- **Evidencia reproducible:** `engine.ts:1306-1328`, `engine.ts:1329-1374` y `engine.ts:1375-1381`; `node %TEMP%\qa-adr0012-runtime-bypass.mjs` (clave `reactivation_while_active`); ADR-0012 líneas 57–59 y 68.
- **Severidad:** P2 (defensa en profundidad; el camino legítimo está protegido por el compilador y por la prohibición incondicional de `start_engine`).
- **Hipótesis:** no se ha comprobado si el motor acepta también una desactivación de un estado inactivo cuando la precondición se satisface de forma artificial; en el fixture, la precondición del estado protegido se evalúa contra `domainStates` (`engine.ts:975-1009`), por lo que con el estado inactivo falla con `precondition_unmet`. Se recomienda añadir la comprobación explícita de estado inactivo para la activación y de estado activo para la desactivación, con pruebas.
- **Corrección requerida:** en `engine.ts`, antes de aplicar, si el efecto es de activación de un estado protegido y `domainStates[pid] === true` → `SafetyBlocked` `E-SAFETY-GATE` (y simétricamente, desactivación de estado inactivo); añadir pruebas en `sim-core`.

### P3-01 — Documentación desactualizada: `number`/`enum` figuran como «diferidos a v0.2»

- **Condición que lo dispara:** consultar la guía o ADR-0003 para saber qué tipos de estado admite v0.2.
- **Hecho confirmado:** `docs/schemas/README.md:79` y `:183` dicen que `number`/`enum` «quedan diferidos a v0.2 con ADR y migración»; `docs/adr/ADR-0003-motor-determinista-fail-closed.md:34,113,156` conservan la misma afirmación. Es falso tras ADR-0012: el propio ADR (línea 40) y `docs/schemas/README.md:248` dicen que siguen diferidos a una versión posterior y que en v0.2 todos los estados son booleanos.
- **Impacto observado:** solo documental; puede inducir a un autor a usar `number`/`enum` en un pack v0.2. El esquema y el compilador los rechazan (`const: boolean`), por lo que no hay riesgo de ejecución.
- **Evidencia reproducible:** las líneas citadas; `docs/schemas/vehicle-pack.v0.2.schema.json` (domainState.type, `const: "boolean"`).
- **Severidad:** P3.
- **Corrección requerida:** sustituir «diferidos a v0.2» por «diferidos a una versión posterior con ADR y migración» (o precisar que ADR-0012 no introduce `number`/`enum`) en `docs/schemas/README.md` y en ADR-0003 (o nota de vigencia).

### P3-02 — `docs/schemas/README.md` §11.4 no advierte del requisito `validated` + `executable: true` de la migración

- **Condición que lo dispara:** seguir §11.4 para migrar un pack en `draft`.
- **Hecho confirmado:** `docs/schemas/README.md:320-324` describe la migración (etiquetas, activación, `lower_vehicle`, gate negativo) sin indicar que, con la implementación actual, el procedimiento debe ser `validated` + `executable: true` para que los efectos protegidos compilen; un lector concluiría que un pack `draft` migrado valida, cuando produce 2 `E-SAFETY-GATE`.
- **Impacto observado:** documental, pero alineado con P1-01: la guía induce el mismo plan que el compilador rechaza.
- **Evidencia reproducible:** `docs/schemas/README.md:313-326` frente a ADR-0012 líneas 52/59 y a `semantics.ts:988-990,1009-1011`.
- **Severidad:** P3 (se resolverá al corregir P1-01; si la corrección permite `draft`, actualizar §11.4; si no, advertir el requisito).
- **Corrección requerida:** actualizar §11.4 en coherencia con la corrección de P1-01.

### P3-03 — La CLI imprime «GarageTwin · pack-compiler v0.1» también para packs v0.2

- **Condición que lo dispara:** ejecutar la CLI sobre un pack `@0.2` (p. ej. el fixture `example-pack-v02`).
- **Hecho confirmado:** `packages/pack-compiler/src/cli.ts:48` y `:175` escriben la cadena literal «GarageTwin · pack-compiler v0.1». Salida observada sobre `example-pack-v02` (VÁLIDO, 0 errores, contrato v0.2): primera línea «GarageTwin · pack-compiler v0.1» (§2, comprobación 8). El `schema_version` del informe y del bundle sí es correcto (`0.2`); el hash no se ve afectado.
- **Impacto observado:** cosmético; puede confundir sobre la versión del compilador/contrato al leer la salida.
- **Evidencia reproducible:** `cli.ts:48,175`; `node packages/pack-compiler/src/cli.ts packages/pack-compiler/test/fixtures/example-pack-v02`.
- **Severidad:** P3.
- **Corrección requerida:** mostrar la versión del compilador o la del contrato detectado (p. ej. «pack-compiler (v0.1/v0.2)») sin alterar artefactos ni hashes.

### Observaciones no bloqueantes

- **O-01 (duplicado idéntico en runtime):** un paso manipulado con `[{state: …, value: false}, {state: …, value: false}]` se acepta y aplica el efecto; ADR-0012 §2 solo exige bloquear valores contradictorios en ejecución y el compilador emite `E-DUP` (`semantics.ts:906-919`), por lo que no es hallazgo. Conviene documentarlo o rechazar también duplicados idénticos en runtime si se quiere coherencia total.
- **O-02 (estado de la ADR):** ADR-0012 línea 3 se declara «Aceptada» y `docs/03:358`/`docs/00:45` la presentan como aceptada/publicada antes de este dictamen. No es promoción de pack (`draft`/`executable: false` se mantienen), pero Mavis debería registrar el resultado FAIL y el estado «corrección pendiente» hasta la re-auditoría.
- **O-03 (`docs/04-hoja-de-ruta.md`):** modificado por Mavis a las 20:15:33 durante la auditoría (hash `f6eb7b08…`); releído y coherente. No se auditó el diff.
- **O-04 (prueba que fija el requisito):** `v02.test.ts:232-241` deberá actualizarse si la corrección de P1-01 cambia el comportamiento de `draft` con efectos protegidos.

## 5. Qué queda sin verificar y qué se necesita para verificarlo

| No verificado | Motivo | Qué se necesita |
|---|---|---|
| Chequeo estricto de tipos (`tsc`) | No hay `tsc` ni `node_modules`; Node 26 ejecuta con type stripping | Toolchain TypeScript autorizado o revisión estática equivalente |
| Validación del JSON Schema v0.2 con un validador externo independiente (Ajv u otro) | Sin dependencias externas | Validador autorizado en un entorno aislado; la equivalencia estructural ya se comprobó |
| Ejecución en `sim-core` del pack BRZ migrado | La migración §9 no compila (P1-01) | Corregir P1-01, migrar y ejecutar el recorrido real en el veredicto posterior |
| Redacción e idoneidad del paso `lower_vehicle` del BRZ | No existe aún en el pack (migración no ejecutada) | Verificación en el dictamen de migración contra S-011/S-012 y la spec textual, sin páginas ni valores nuevos |
| Reglas de fase y runtime para un estado protegido distinto de `vehicle.supported_on_jack_stands` | El fixture y el pack solo usan el estado reservado | Prueba sintética adicional con otro estado protegido |
| Visor 2D/3D, UI y aviso en pantalla | Fuera del ámbito de esta ADR (sin cambios de UI) | Pruebas de UI en su propio ámbito |
| Compilación de GT86 a artefactos con `--out` y flag `--3d` de la CLI | No necesario para el objeto; solo se validó y probó | Ejecución puntual si se requiere registro |
| Derechos de autor de assets nuevos | No hay assets nuevos en la ADR-0012 | No aplica en este dictamen |
| Diff de cambios concurrentes de Mavis en `docs/04` | No hay Git en el workspace | Registro de cambios del responsable |

## 6. Trazabilidad de la auditoría

- Scripts temporales (fuera del workspace, en `%TEMP%`): `qa-adr0012-schema-compare.mjs`, `qa-adr0012-migrate.mjs`, `qa-adr0012-compiler-bypass.mjs`, `qa-adr0012-v01-check.mjs`, `qa-adr0012-runtime-bypass.mjs`, `qa-adr0012-final-gate.mjs`.
- Copias y artefactos temporales: `%TEMP%\qa-adr0012-brz-migrated`, `%TEMP%\qa-adr0012-brz-a`, `%TEMP%\qa-adr0012-brz-b`, `%TEMP%\qa-adr0012-brz-a.json`, `%TEMP%\qa-adr0012-brz-b.json`.
- Comandos ejecutados: `npm test`; `npm run validate:packs`; `node packages/pack-compiler/src/cli.ts vehicle-packs/subaru-brz-zc6-2020 --out <dir> --json` (dos veces); `node packages/pack-compiler/src/cli.ts %TEMP%\qa-adr0012-brz-migrated --json`; `node %TEMP%\qa-adr0012-schema-compare.mjs`; `node %TEMP%\qa-adr0012-compiler-bypass.mjs`; `node %TEMP%\qa-adr0012-v01-check.mjs`; `node %TEMP%\qa-adr0012-runtime-bypass.mjs`; `node %TEMP%\qa-adr0012-final-gate.mjs`; `node packages/pack-compiler/src/cli.ts packages/pack-compiler/test/fixtures/example-pack-v02`.
- Autocorrección de método: la sección `v01` de `qa-adr0012-compiler-bypass.mjs` no es válida (aplicaba mutaciones sobre el fixture v0.2); los resultados v0.1 citados provienen de `qa-adr0012-v01-check.mjs`, que carga el fixture v0.1 correcto.
- La primera prueba de gate negativo en `final_checks` bloqueaba en `inspect_leak`; se aisló en `qa-adr0012-final-gate.mjs` y se confirmó el bloqueo en `final_checks`.
- No se instaló software ni dependencias; no se modificó ningún archivo del entregable; no se tocó `vehicle-packs/` ni el almacenamiento personal.
- Este informe es el único archivo creado en el workspace: `docs/reviews/2026-12-15-dictamen-adr-0012-contrato-v0-2.md`.
