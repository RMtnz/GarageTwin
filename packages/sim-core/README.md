# @garage-twin/sim-core

Motor determinista y fail-closed de sesiones de reparación de GarageTwin (ADR-0003). Es TypeScript puro sin dependencias externas: no importa React, DOM, Three.js, Tauri, módulos `node:*`, red, reloj ni aleatoriedad. Todo dato del vehículo (specs, estados, pasos, herramientas, aviso persistente) se resuelve desde el bundle compilado por `@garage-twin/pack-compiler`; no hay valores de ningún vehículo en el código. Admite bundles con `schema_version` `0.1` y `0.2` (contrato v0.2, ADR-0012). Las pruebas usan un bundle sintético del namespace `example.*`.

## API pública (`src/index.ts`)

- `createSession(bundle, procedureId, mode, unitProfileSnapshot): SessionState | SessionRejection`. Crea la sesión en estado `ready`. Rechaza con `bundle_invalid` (incluido un `schema_version` distinto de `0.1`/`0.2`), `mode_not_supported` (solo `learn` y `exam`; el modo autor no ejecuta sesiones) o `procedure_not_found`.
- `applyAction(state, action): ApplyResult` con `{ nextState, events, feedback, progress }`. No muta `state`; devuelve un estado nuevo congelado en profundidad y un registro de eventos append-only.
- `computeProgress(state): Progress` (`status`, `total_steps`, `done`, `skipped`, `required_remaining`, `current_step_id`).
- `replay(bundle, { procedure_id, mode, unit_profile_snapshot, actions }): ReplayResult`. Mismo bundle, unidad y acciones producen el mismo `final_state`, eventos, informe y `digest`.
- `renderReport(state): ReportDocument` con `{ markdown, persistent_notice, notice_included, checklist }`. Determinista y sin marcas de tiempo de host.
- `stateDigest(state)`, `sanitizeUnitProfileSnapshot(input)`, `isSessionRejection(value)`.
- `canonicalJson`, `canonicalPrettyJson`, `sha256Hex`, `sha256HexFromBytes`, `utf8Encode`.
- Registro de unidades: `UNIT_NAMES`, `getUnit`, `isKnownUnit`, `dimensionOf`, `canonicalUnitOf`, `convertToCanonical`, `areUnitsCompatible`, `toRational`, `intRational`, `makeRational`, `compareRational`, `addRational`, `subRational`, `mulRational`, `absRational`, `pow10`, `rationalToMicroNumber`.

## Máquina de estados de sesión

Estados: `ready`, `in_progress`, `blocked`, `completed`, `aborted`.

- `ready -> in_progress`: `start_session` con pack `validated`, entrada de manifiesto y procedimiento `validated` y `executable: true`, perfil con `year`, `market`, `transmission` y `engine_code`, y todas las specs `@spec(id)` referenciadas resolubles y aplicables. Eventos `SessionStarted` y `StepActivated`.
- `ready` se mantiene: cualquier otra acción o un `start_session` que no pueda comprobar pack/procedimiento/perfil/specs. Emite `ActionRejected` (`action_not_accepted`) o `MissingVerifiedSpec` con el código correspondiente; sin efectos.
- `in_progress -> completed`: último paso completado y `final_checks` superados. Evento `SessionCompleted`.
- `in_progress -> blocked`: gate de seguridad falso, precondición protegida incumplida, estado no declarado, spec no resoluble, `support_points` ausente o fuera del namespace `lift.support_points.*`, efecto sobre estado no declarado o falta de requisitos del estado protegido. Eventos `SafetyBlocked` o `MissingVerifiedSpec`; cero efectos; el paso sigue `active` y no pasa a `done` ni `failed`.
- `blocked -> blocked`: cualquier acción distinta de `abort_session` (incluidas `start_session`, `skip_step` y las de dominio) devuelve `ActionRejected` con `code: session_blocked` sin efectos. En v0.1 `blocked` no vuelve a `in_progress`.
- `ready`, `in_progress` o `blocked` -> `aborted`: `abort_session` (motivo opcional, sin penalización). Evento `SessionAborted`.
- `completed` y `aborted` son terminales: cualquier acción posterior devuelve `ActionRejected` con `code: session_terminal`.

Acciones de control: `start_session`, `skip_step` (solo pasos con `optional: true`; si no, rechazo `step_not_optional` sin marcar el paso como fallido) y `abort_session`. Acciones de dominio: `place_tool`, `remove`, `install`, `loosen`, `torque`, `measure`, `inspect`, `fill`, `drain`, `clean`, `lubricate`, `verify`, `start_engine`, `stop_engine` y `lower_vehicle` (bajada/retirada de soportes, contrato v0.2).

Orden de comprobación del paso activo: tipo de acción -> `target` -> herramienta declarada -> checks `tool_required` -> claves exactas de `parameters` -> prohibición incondicional de `start_engine` con `vehicle.supported_on_jack_stands` activo (`E-SAFETY-GATE`) -> checks `safety_gate` -> precondiciones -> checks `state` -> efecto protegido y namespace `support_points` -> resolución de `@spec(id)` -> valores de `parameters` -> medición -> efectos -> completar y avanzar -> `final_checks`. Una acción que no encaja con el paso produce `ActionRejected` + `StepFailed`, marca el paso `failed` y es reintentable (las incidencias quedan en `attempts`).

## Eventos (append-only, `seq` consecutivo desde 1)

`SessionStarted`, `StepActivated`, `EffectsApplied`, `StepCompleted`, `StepFailed`, `StepSkipped`, `MeasurementRecorded`, `SafetyBlocked`, `MissingVerifiedSpec`, `ActionRejected`, `SessionCompleted`, `SessionAborted`.

- `EffectsApplied`: `{ step_id, changes: [{ state_id, from, to }] }`; se emite al completar el paso, después de medir y antes de `StepCompleted`.
- `MeasurementRecorded`: `{ step_id, spec_id, value_original, unit_original, value_normalized, unit_normalized, status, tolerance }` con `status` en `within_tolerance`, `out_of_tolerance` o `rejected_unit`.
- `SafetyBlocked`: `{ step_id, rule, state_refs, missing, code, detail, how_to_fix }`.
- `MissingVerifiedSpec`: `{ step_id, spec_id, code, detail, how_to_fix }` (`detail` puede ser `tolerance_missing`).
- `ActionRejected`: `{ step_id, action_type, code, detail, how_to_fix }`.
- `SessionCompleted`: `{ procedure_id, steps_done, steps_skipped, measurements, final_checks_passed }`.

## Unidades y mediciones

Registro v0.1 (el mismo que usa el compilador): volumen `L`, `mL`; par `N*m`; presión `kPa`, `bar`, `psi`; tiempo `s`, `min`, `h`; temperatura `°C`; longitud `mm`, `cm`, `m`, `km`; velocidad `km/h`; `rpm`; masa `kg`, `g`; fuerza `N`; potencia `W`, `kW`; tensión `V`; corriente `A`; resistencia `ohm`; ángulo `°`; `%`; `adimensional`. Unidades textuales (no medibles): `SAE`, `API/ILSAC`, `P/N`, `condición de seguridad`.

- Las conversiones y comparaciones usan fracciones exactas con BigInt; no se redondea al comparar. `value_normalized` se redondea a 6 decimales (mitad hacia arriba) solo para representar.
- La tolerancia es inclusiva en ambos límites. Una medición fuera de tolerancia se registra igualmente (`out_of_tolerance`), la acción se rechaza con `out_of_tolerance` y el paso queda `failed` reintentable; los efectos no se aplican.
- Unidad desconocida, textual, de dimensión distinta a la spec o spec sin tolerancia explícita: la medición se rechaza con `E-UNIT` (`rejected_unit`, valores normalizados `null`). Una spec sin `tolerance` bloquea en la resolución con `E-SPEC-UNVERIFIED` y `detail: tolerance_missing`.
- Una unidad textual de la spec (p. ej. grado de fluido) no se mide: se usa como parámetro `@spec(id)` verificado.

## Fail-closed y seguridad (ADR-0003 §7)

- Spec ausente (`E-REF`), no verificada (`E-SPEC-UNVERIFIED`), no aplicable por `applies_to_unit` o condiciones de unidad (`E-SPEC-COND`), perfil incompleto (`E-UNIT`) o sin tolerancia (`E-SPEC-UNVERIFIED`, `tolerance_missing`): `MissingVerifiedSpec` y sesión `blocked` (o `ready` se mantiene si ocurre en `start_session`). Nunca se asume ni interpola un valor.
- `safety_gate` se evalúa contra los estados declarados: regla mal formada (`E-SAFETY-GATE`), estado no declarado (`E-STATE-UNDECLARED`), literal no booleano (`E-STATE-TYPE`) o regla falsa (`safety_gate_failed`): `SafetyBlocked` y sesión `blocked`, sin efectos.
- Precondición protegida incumplida: `SafetyBlocked` (`protected_precondition_failed`). Precondición no protegida incumplida: rechazo reintentable `precondition_unmet`.
- El paso que activa un estado protegido exige además, de forma defensiva en ejecución: procedimiento `validated` y `executable: true`, `parameters.support_points` del namespace reservado `lift.support_points.*`, check `tool_required` de una herramienta con `safety_equipment: true` y precondiciones no vacías. Si falta algo: `SafetyBlocked` con `code: E-SAFETY-GATE` y lista `missing`; cero efectos.
- Efecto sobre estado no declarado o de tipo no booleano: `SafetyBlocked` (`E-STATE-UNDECLARED` / `E-STATE-TYPE`).
- Efectos con valor (v0.2): cada efecto es un id de estado (asigna `true`) o `{ state, value }` booleano; un efecto con forma inválida, valores contradictorios para el mismo estado o una asignación `{ state, value }` en un bundle `schema_version: "0.1"` bloquean con `E-STATE-TYPE` sin aplicar efectos. En ejecución, la desactivación de un estado protegido exige además `action_type: lower_vehicle`, `parameters.support_points` del namespace y coincidente con la activación previa, `tool_required` de herramienta `safety_equipment: true` y la precondición del estado protegido; si falta algo: `SafetyBlocked` `E-SAFETY-GATE` con lista `missing`.
- Arranque en el suelo (v0.2): `start_engine` con el estado protegido `vehicle.supported_on_jack_stands` activo se bloquea siempre con `E-SAFETY-GATE` (regla `vehicle.supported_on_jack_stands == false`), antes incluso de evaluar gates y precondiciones; un `safety_gate` con literal `false` se evalúa de forma efectiva y bloquea con `safety_gate_failed` si el estado es `true`.
- Estado protegido en ejecución (v0.2): las guardas de activación y desactivación exigen procedimiento `validated` y `executable: true` (además de `support_points` del namespace, EPI con `tool_required`, precondiciones y, en la bajada, `action_type: lower_vehicle` y `support_points` coincidente con la activación). La activación exige que el estado esté inactivo (reactivación `true → true` ⇒ `SafetyBlocked` `E-SAFETY-GATE`) y la desactivación que esté activo (desactivación de un estado inactivo ⇒ `E-SAFETY-GATE`; la precondición protegida bloquea antes con `protected_precondition_failed` si está declarada).
- Efectos con valor (v0.2): un efecto objeto debe tener exactamente las claves propias `state` y `value` (con `state` cadena y `value` booleano); cualquier propiedad extra es forma inválida y bloquea con `E-STATE-TYPE` sin aplicar ningún efecto (corrección P2-01).
- Un bundle v0.2 compilado desde un procedimiento `draft`/no ejecutable se puede crear (`ready`), pero `start_session` se rechaza con `ActionRejected` `action_not_accepted` sin efectos (S-04; corrección P1-01: el compilador valida el `draft`, la ejecución se reserva a `validated`+`executable: true`).
- `final_checks` (`state`, `safety_gate`, `tool_required`, `measurement`): un check de seguridad o de estado protegido fallido bloquea; un check de estado no protegido, herramienta no usada o medición sin registro dentro de tolerancia rechaza con `final_check_failed` sin emitir `SessionCompleted`.
- El snapshot de perfil de sesión descarta `private_vin_ref`, VIN, matrícula y cualquier campo desconocido; el estado y el plan se construyen con clones congelados y nunca mutan el bundle de entrada.

## Informe y replay

- `renderReport(state)` genera Markdown con secciones: Sesión, Perfil de unidad (snapshot sin datos privados), Pasos, Checklist de taller (`- [x]` / `- [ ]`), Mediciones, Cambios de estado de dominio, Verificación final y Registro de eventos. Incluye el aviso persistente del bundle solo si `persistent_notice.declared` es verdadero y el texto no está vacío; nunca inventa uno ni añade timestamps.
- `replay(bundle, request)` ejecuta una lista de acciones y devuelve `ok`, rechazo de creación (si lo hay), `final_state`, `events`, `feedback_log` (con `state_digest` por paso), `report_markdown` y `digest`. En un rechazo de creación, `ok` es `false`, `final_state` y `report_markdown` son `null` y el `digest` es determinista.
- `digest = sha256(canonicalJson({ final_state, report_markdown }))`; `stateDigest(state) = sha256(canonicalJson(state))`.

## Pruebas

- `npm run test:core` o `node --test --test-reporter=spec "packages/sim-core/test/*.test.ts"`.
- `test/units.test.ts`: registro de unidades y racionales. `test/engine.test.ts`: sesión, camino feliz, pasos, mediciones y determinismo. `test/security.test.ts`: bloqueos fail-closed y S-04/S-05/S-12. `test/replay.test.ts`: replay, informe y aviso persistente. `test/v02.test.ts`: contrato v0.2 (efectos con valor —claves exactas, P2-01—, `lower_vehicle`, prohibición de arrancar con el estado protegido activo, guardas de activación/desactivación —estado inactivo/activo, P2-02, y `validated`+`executable: true`— y replay determinista) sobre el fixture `test/fixtures-v02.ts`. `test/repair-cases.test.ts`: casos sintéticos de reparación (límites exactos de tolerancia, tolerancias en otra unidad o inválidas, doble aplicación, fuera de orden, omisión de opcionales y cierre terminal). `test/real-packs-cases.test.ts`: casos sobre los packs reales del workspace, descubiertos en ejecución y con `pack_hash` pinneado (recorrido completo derivado del plan, matriz de rechazo fail-closed por paso, doble aplicación, fuera de orden, `skip_step`, gate de arranque en el suelo, pasos de seguridad omitidos en copias en memoria, specs degradadas/ausentes/no aplicables, perfil incompleto, replay determinista, incompleto, manipulado y con acciones intercambiadas).
- El fixture sintético `test/fixtures.ts` usa únicamente IDs y valores `example.*`; la prueba de neutralidad del núcleo vive en `tests/neutralidad.test.ts`.

## Límites conocidos

- v0.1/v0.2: estados de dominio solo booleanos; sin ramas alternativas ni pasos condicionales; `blocked` no se reanuda en la misma sesión; sin UI, 3D, red ni OBD.
- El motor no interpreta texto libre ni reglas arbitrarias: los `safety_gate` usan la gramática `<estado> == true|false`.
- Sin `tsc` en este entorno (Node 26 con type stripping): las pruebas se ejecutan con `node:test`, sin comprobación estática de tipos.
