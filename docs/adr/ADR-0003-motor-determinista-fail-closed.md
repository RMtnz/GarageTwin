# ADR-0003 · Motor determinista, event-sourced, puro y fail-closed

- **Estado:** Aceptada — 2026-12-15; implementación pendiente.
- **Enmienda 2026-12-15 (revisión QA Q-01, Q-02, Q-03, Q-04, Q-05, Q-08):** `blocked` no vuelve a `in_progress` y se elimina `SessionResumed`; `start_session` entra en el algoritmo como paso 0; estados de dominio solo booleanos en v0.1 (`Step.effects` asigna `true`); declaración exacta del estado protegido S-02 y namespace reservado `lift.support_points.*`; `tolerance.kind: range` con `min > max` → `E-UNIT`; `E-PRIVACY` ligado a S-11. Informe: [revisión del esquema v0.1 y ADR-0001…0006](../reviews/2026-12-15-esquema-v0.1-adr-revision.md).
- **Nota de vigencia (2026-12-15, P3-01 del dictamen QA de ADR-0012):** las menciones de este ADR a `number`/`enum` «diferidos a v0.2» se corrigen a «diferidos a una versión posterior con ADR y migración»: ADR-0012 introdujo el contrato v0.2 con efectos con valor, `lower_vehicle` y gate de arranque en el suelo, pero no los tipos `number`/`enum` (en v0.1 y v0.2 todos los estados son booleanos). Las reglas v0.1 de este ADR no cambian. Para v0.2, [ADR-0012](ADR-0012-contrato-v0-2-bajada-retirada-soportes-y-gate-arranque-suelo.md) §4.1 precisa que la activación/desactivación del estado protegido se valida en compilación con todos los requisitos de seguridad también en `draft`/no ejecutable, y que `validated` + `executable: true` se exige en la ejecución (`sim-core`) y en la promoción.
- **Fecha:** 2026-12-15
- **Ámbito:** `packages/sim-core` (y su contrato con `packages/pack-compiler`).
- **Documentos de referencia:** [03-arquitectura.md](../03-arquitectura.md) §1, §4, §8, §10, §11; [07-calidad-seguridad-legal.md](../07-calidad-seguridad-legal.md); [docs/schemas/README.md](../schemas/README.md); [ADR-0002](ADR-0002-formato-y-versionado-del-vehicle-pack.md); [informe QA G0](../reviews/2026-12-15-g0-revision-om18092s.md) (P3-5); [revisión QA del esquema v0.1 y ADR-0001…0006](../reviews/2026-12-15-esquema-v0.1-adr-revision.md) (Q-01…Q-05, Q-08); [borrador de aceite](../../vehicle-packs/toyota-gt86-zn6/procedures/cambio-aceite-y-filtro.md).

## Contexto

`sim-core` recibe el bundle compilado del Vehicle Pack, el perfil de unidad de la sesión y acciones genéricas del usuario, y devuelve nuevo estado, eventos y feedback. Debe ser TypeScript puro (sin React, DOM, Three.js, Tauri ni red; [ADR-0001](ADR-0001-stack-escritorio-y-nucleo-puro.md)), determinista y fail-closed: un dato crítico ausente, no verificado o no aplicable bloquea el paso, y no hay valores por defecto para pares, capacidades ni holguras.

El pack actual es `draft` y su procedimiento de aceite `executable: false`: solo existen 9 especificaciones `verified` (con reserva P2-1) y 8 `unverified`, y faltan pares, piezas, herramientas, puntos de soporte con soportes de gato y secuencia. El borrador cita el estado `vehicle.supported_on_jack_stands` sin que esté definido en el modelo de dominio; el informe del Verificador de 2026-12-15 (P3-5) pide precisarlo para el futuro procedimiento estructurado. Este ADR define ese vocabulario y el resto del contrato del motor antes de escribir código.

## Decisión

### 1. Contrato puro y forma del estado

```ts
createSession(bundle, procedureId, mode, unitProfileSnapshot) -> SessionState | Rejection
applyAction(state, action) -> { nextState, events, feedback, progress }
```

- `applyAction` es una función pura: no muta `state` ni `action`, no lee reloj, red, disco, entorno ni aleatoriedad, y devuelve un `nextState` nuevo junto con los eventos nuevos (con `seq` consecutivo) y un `feedback` explicativo.
- **Estado lógico de sesión** (inmutable): `session` (modo, `procedure_id`, `pack_id`, `pack_version`, `pack_hash`, `schema_version`), `unit_profile_snapshot` (sin VIN ni datos privados), `status`, `steps` (estado y registro de intentos por paso), `domainStates` (mapa de estados declarados), `measurements[]`, `blocking` (si existe: tipo, paso, regla/spec, código), `finalChecks`, `seq`. El identificador de sesión y las marcas de tiempo (`started_at`, `ended_at`) son metadatos del host: no son entradas de las reglas ni forman parte de la comparación de replay.
- El estado solo cambia por **efectos declarados** de pasos del pack. La UI y los visores leen el estado y envían acciones; nunca escriben estados ni deciden validez.
- **Modos:** el motor recibe `mode` (`learn` o `exam`) y lo registra; las diferencias de presentación (p. ej. ocultar pistas) son de UI y no cambian las reglas de validez. El modo autor no ejecuta sesiones: solo inspecciona el pack y los errores del compilador (S-04).

### 2. Acciones

- **Acciones genéricas de dominio (14):** `place_tool`, `remove`, `install`, `loosen`, `torque`, `measure`, `inspect`, `fill`, `drain`, `clean`, `lubricate`, `verify`, `start_engine`, `stop_engine`.
- **Forma de una acción:** `{ type, target?, tool?, parameters?, measurement? }`, donde `measurement` es `{ value: number, unit: string }` aportado por el usuario.
- **Acciones de control** (fuera de las 14 acciones de dominio): `start_session` (ready → in_progress), `skip_step` (solo pasos con `optional: true`) y `abort_session` (siempre disponible en cualquier estado no terminal, con motivo opcional; S-12). `abort_session` no penaliza.
- **Contrato de paso (v0.1):** `Step` usa `action_type`, `target`, `tool?`, `parameters`, `preconditions[]`, `effects[]`, `checks[]`, `hints[]`, `safety_gate?`, `optional?`, `visual_bindings`. El ejemplo ilustrativo de [03-arquitectura.md](../03-arquitectura.md) §4.3 (`install_and_torque`, `target_part`, `required_tool`) no es normativo: las operaciones compuestas se modelan como pasos secuenciales (p. ej. `install` y después `torque`), tal como fija el esquema v0.1. **`effects[]` es una lista de IDs de estado declarados en `states.yaml`; en v0.1 todos los estados son booleanos y cada efecto asigna `true` (no existe efecto con valor).** Los estados `number`/`enum` quedan diferidos a una versión posterior con ADR y migración si se necesitan (ADR-0012 introdujo el contrato v0.2 con efectos con valor, pero no los estados `number`/`enum`: en v0.1 y v0.2 todos los estados son booleanos); en v0.1 los efectos con valor siguen sin existir.
- **Parámetros críticos:** `torque` exige la clave `torque`; `fill` y `drain` exigen `volume` cuando el paso declara cantidad; `measure` exige `spec`; los pasos con efecto sobre un estado protegido exigen `support_points`, que debe ser una referencia del namespace reservado `@spec(lift.support_points.<…>)` (spec `verified` y aplicable a la unidad); cualquier otro id (p. ej. `@spec(wheels.nut_torque)`) es `E-SAFETY-GATE` en compilación y bloqueo en sesión. Todos ellos deben ser referencias `@spec(id)`; un número literal en su lugar es `E-SPEC-UNVERIFIED` en compilación. Los parámetros no críticos admiten números, booleanos o `@spec(id)` (nunca texto libre).

### 3. Estados de sesión y de paso

**Estados de sesión** (`ready → in_progress → blocked → aborted`, `in_progress → completed`; `blocked` no vuelve a `in_progress`: su única salida es `abort_session`; `completed` y `aborted` son terminales):

| Transición | Condición | Evento |
|---|---|---|
| `ready → in_progress` | Acción `start_session` con pack `validated`, procedimiento `validated` y `executable: true`, y condiciones críticas de la unidad y specs referenciadas comprobables. | `SessionStarted` + activación del primer paso (`StepActivated`) |
| `ready` se mantiene | `start_session` con pack/procedimiento no ejecutable o condiciones críticas ausentes (S-04, S-05), o cualquier acción distinta de `start_session`/`abort_session`. | `MissingVerifiedSpec` / `ActionRejected` + feedback; sin efectos |
| `in_progress → in_progress` | Acción aceptada con efectos aplicados, o intento inválido registrado (paso `failed`), o paso opcional omitido. | `EffectsApplied`, `StepCompleted`, `StepActivated`, `ActionRejected`, `StepFailed`, `StepSkipped`… |
| `in_progress → blocked` | Falla un gate de seguridad (`safety_gate` falso, precondición protegida incumplida), una spec no se puede resolver (ausente, no verificada, no aplicable, perfil incompleto, sin tolerancia, estado no declarado) o `support_points` no pertenece al namespace reservado `lift.support_points.*`. | `SafetyBlocked` o `MissingVerifiedSpec`; sin efectos; el paso no pasa a `done` y permanece `active` |
| `blocked → blocked` | Cualquier acción distinta de `abort_session` (incluidas `start_session`, `skip_step` y las 14 de dominio). | `ActionRejected` con `code: session_blocked`; sin efectos; el paso sigue `active` |
| `in_progress → completed` | Todos los pasos obligatorios `done` (opcionales `done` o `skipped`) y todos los `final_checks` verdaderos. | `SessionCompleted` |
| `ready`, `in_progress` o `blocked` → `aborted` | `abort_session` (motivo opcional, sin penalización; S-12). | `SessionAborted` |
| `completed` / `aborted` | Estado terminal: cualquier acción se rechaza sin cambios. | `ActionRejected` (`code: session_terminal`) |

**Estados de paso** (`locked → available → active → done`; `skipped` solo opcionales; `failed` para intentos inválidos registrados y reintentables):

| Transición | Condición |
|---|---|
| `locked → available` | Todos los pasos anteriores obligatorios están `done` y los opcionales `done` o `skipped`. |
| `available → active` | La sesión está `in_progress` y es el primer paso disponible; en v0.1 solo hay un paso `active` a la vez, en el orden declarado en `Procedure.steps`. |
| `active → done` | Acción aceptada, precondiciones y checks superados, medición válida si aplica, y efectos aplicados. |
| `active → failed` | Intento inválido registrado (acción/target/herramienta/parámetros no aceptados, precondición de estado no protegida incumplida, herramienta incorrecta, medición fuera de tolerancia o con unidad inválida). No es bloqueante: la sesión sigue `in_progress`, sin efectos. |
| `active` o `failed` → `done` | Nuevo intento válido sobre el mismo paso (el reintento reevalúa desde el estado actual; el intento fallido queda en el historial). |
| `active` o `failed` → `skipped` | Solo si `optional: true`, mediante `skip_step`. |
| `failed → failed` | Nuevo intento inválido. |

Un bloqueo de seguridad o de spec **no** cambia el paso a `done` ni lo marca `failed`: el paso permanece `active` y la sesión pasa a `blocked`. Desde `blocked` no se ejecutan acciones del paso ni se vuelve a `in_progress` en v0.1: la única salida es `abort_session` y, para reintentar, se abre una sesión nueva con el pack/unidad corregidos.

### 4. Algoritmo `applyAction(state, action)`

0. **Paso 0 · `ready` y `start_session`.**
   - En `ready`, `abort_session` → `aborted` (`SessionAborted`, S-12).
   - En `ready`, `start_session`: si el pack es `validated`, el procedimiento es `validated` y `executable: true`, y las condiciones críticas de la unidad y las specs referenciadas son comprobables (S-04, S-05) → `in_progress`, evento `SessionStarted`, activación del primer paso (`StepActivated`); la acción termina aquí (no se evalúa como acción de dominio). Si no → la sesión permanece `ready`, sin efectos, con `MissingVerifiedSpec` (condición crítica o spec ausente) o `ActionRejected` (`code: action_not_accepted`, detalle: pack o procedimiento no ejecutable).
   - En `ready`, cualquier otra acción (las 14 de dominio o `skip_step`) → `ActionRejected` (`code: action_not_accepted`), sin efectos; la sesión sigue `ready`.
1. **Normalizar y localizar.** Si la sesión es terminal (`completed`/`aborted`) → sin cambios, feedback y evento `ActionRejected` (`code: session_terminal`). Si `action.type == abort_session` → `aborted` (`SessionAborted`, S-12; disponible en `ready`, `in_progress` y `blocked`). Si la sesión está `blocked` y la acción no es `abort_session` → `ActionRejected` (`code: session_blocked`), sin efectos; la sesión sigue `blocked` y el paso sigue `active`. Si `skip_step`: solo válido si el paso activo (o `failed`) es opcional; si no → `ActionRejected` (`code: step_not_optional`). En otro caso (sesión `in_progress`), localizar el paso activo (o `failed`, para reintento) y comprobar que `action.type`, `target`, `tool` y claves de `parameters` son los aceptados por el paso. Si no → sesión sigue `in_progress`, paso `failed`, evento `ActionRejected` con `code` (`action_not_accepted`, `target_mismatch`, `tool_mismatch`, `parameters_mismatch`) y feedback; sin efectos.
2. **Evaluar precondiciones y gates.**
   - Los checks `safety_gate` se evalúan contra los estados declarados: si la regla es falsa, o referencia un estado no declarado → sesión `blocked`, evento `SafetyBlocked` (estado/regla que falta, por qué y cómo resolverlo), sin efectos.
   - Las `preconditions` que referencian un estado declarado `protected` se tratan como gate de seguridad (si es falsa → `SafetyBlocked`).
   - Las demás `preconditions` de estado incumplidas → `ActionRejected` (`code: precondition_unmet`), paso `failed`, sesión `in_progress`, sin efectos.
3. **Resolver parámetros `@spec(id)`.** Para cada referencia de `parameters` y de checks `measurement`: resolver contra `specs[]` del bundle y reevaluar `status` y aplicabilidad con el `unit_profile_snapshot` (regla del ADR-0002). Si falla → sesión `blocked`, evento `MissingVerifiedSpec` con `code`:
   - `E-REF`: el id no existe en el bundle (no debería ocurrir con un bundle compilado);
   - `E-SPEC-UNVERIFIED`: la spec no es `verified` (incluye `quarantine`, `deprecated`, o spec sin tolerancia cuando la comprobación la exige, con `detail: tolerance_missing`);
   - `E-SPEC-COND`: la spec no aplica a la unidad (incluye `applies_to_unit` distinto de `true` o falta de token);
   - `E-UNIT`: el perfil de unidad carece de una condición crítica (año, mercado, transmisión o motor);
   - `E-STATE-UNDECLARED`: la regla o el estado referenciado no está declarado (defensivo).
   Además, si el paso tiene efecto sobre un estado protegido y su parámetro `support_points` falta o no es `@spec(lift.support_points.<…>)` (namespace reservado, p. ej. `@spec(wheels.nut_torque)`) → sesión `blocked`, evento `SafetyBlocked` con `code: "E-SAFETY-GATE"`, sin efectos.
   Sin efectos. En los códigos de este apartado, `E-SPEC-COND` se materializa **en sesión** como evento `MissingVerifiedSpec` con `payload.code = "E-SPEC-COND"`.
4. **Validar herramienta, parámetros y medición.**
   - Herramienta: si el paso declara `tool`, `action.tool` debe coincidir; si el paso no declara herramienta, la acción no puede introducir una. Si hay check `tool_required`, la herramienta exigida debe estar en uso/declarada. Fallo → `ActionRejected` (`tool_mismatch`), paso `failed`, sin efectos.
   - Parámetros: cada valor debe ser del tipo esperado y, si es `@spec`, su unidad debe ser compatible con la del parámetro (si no → `ActionRejected`, `code: E-UNIT`).
   - Medición: si el paso o un check `measurement` la requieren, la acción debe aportarla. Se registra siempre con unidad original y normalizada (`MeasurementRecorded`). La unidad debe existir en el registro y ser de la misma dimensión que la spec (si no → `E-UNIT` en el evento y en `ActionRejected`, paso `failed`). La comparación usa la tolerancia explícita de la spec; si la spec no tiene tolerancia → sesión `blocked`, `MissingVerifiedSpec` (`code: E-SPEC-UNVERIFIED`, `detail: tolerance_missing`). Fuera de tolerancia → `MeasurementRecorded` con `status: out_of_tolerance` y `ActionRejected` (`code: out_of_tolerance`), paso `failed`, sin efectos. Dentro → `status: within_tolerance`.
5. **Aplicar efectos de forma inmutable.** Solo se aplican estados declarados en `states[]`; en v0.1 todos los estados son booleanos y cada efecto declarado en `Step.effects` asigna `true` (no hay efecto con valor). Un efecto sobre un estado no declarado es `E-STATE-UNDECLARED` en compilación y bloqueo fail-closed (`SafetyBlocked`, `code: E-STATE-UNDECLARED`) si ocurriera en sesión; un estado no booleano o un valor incompatible es `E-STATE-TYPE` en compilación (imposible en v0.1 con el esquema) y bloqueo fail-closed (`SafetyBlocked`, `code: E-STATE-TYPE`) si ocurriera en sesión. Los efectos de un estado `protected` solo pueden ponerlo en `true` si el paso cumple las condiciones de la sección 7. Se aplican en el orden declarado, se registra `EffectsApplied` con el diff de estados y `StepCompleted`.
6. **Calcular el siguiente paso y el cierre.** El paso completado pasa a `done`; el siguiente paso en orden pasa de `locked` a `available` y, al estar la sesión `in_progress`, a `active` (`StepActivated`). Si ya no quedan pasos obligatorios, se evalúan los `final_checks`: si todos son verdaderos → `completed` (`SessionCompleted`); si alguno falla → la sesión sigue `in_progress`, con `feedback` y `ActionRejected`/`MissingVerifiedSpec`/`SafetyBlocked` según el tipo de check, sin marcar `completed`.
7. **Devolver** `{ nextState, events, feedback, progress }`. `feedback` es determinista y en español: qué pasó, por qué (regla, spec, fuente, unidad) y cómo corregir; `progress` cuenta pasos hechos, totales y obligatorios restantes. El orden de eventos dentro de una acción es fijo (el descrito arriba) y forma parte del contrato de replay.

### 5. Eventos (registro append-only)

- **Envoltorio:** `{ seq: number, type: string, payload: object }`. `seq` empieza en 1 y crece de uno en uno; los eventos son inmutables y solo se añaden. El informe se deriva del estado y del registro de eventos.
- **Tipos v0.1:** `SessionStarted`, `ActionRejected`, `MeasurementRecorded`, `SafetyBlocked`, `MissingVerifiedSpec`, `EffectsApplied`, `StepActivated`, `StepCompleted`, `StepFailed`, `StepSkipped`, `SessionCompleted`, `SessionAborted`. (Enmienda QA Q-03: `SessionResumed` se elimina del contrato; `blocked` no vuelve a `in_progress`.)
- **`SafetyBlocked.payload`:** `{ step_id, rule?, state_refs[], missing[], code: "safety_gate_failed" | "protected_precondition_failed" | "E-STATE-UNDECLARED" | "E-SAFETY-GATE" | "E-STATE-TYPE", detail, how_to_fix }`.
- **`MissingVerifiedSpec.payload`:** `{ step_id, spec_id?, code: "E-SPEC-UNVERIFIED" | "E-SPEC-COND" | "E-REF" | "E-UNIT" | "E-STATE-UNDECLARED", detail?, how_to_fix }`. `E-SPEC-COND` es el código del bloqueo en sesión cuando la spec existe pero no aplica a la unidad.
- **`ActionRejected.payload`:** `{ step_id?, action_type, code, detail, how_to_fix }` con códigos `session_terminal`, `session_blocked`, `action_not_accepted`, `target_mismatch`, `tool_mismatch`, `parameters_mismatch`, `precondition_unmet`, `step_not_optional`, `E-UNIT`, `out_of_tolerance`, `final_check_failed`, `tool_missing`. Un intento inválido emite además `StepFailed` cuando corresponda. `session_blocked` es el rechazo de cualquier acción distinta de `abort_session` en estado `blocked`; `action_not_accepted` cubre también las acciones rechazadas en `ready` y un `start_session` con pack/procedimiento no ejecutable.
- **`MeasurementRecorded.payload`:** `{ step_id, spec_id?, value_original, unit_original, value_normalized, unit_normalized, status: "recorded" | "within_tolerance" | "out_of_tolerance" | "rejected_unit", tolerance? }`.

### 6. Medidas, unidades y tolerancias

- **Registro de unidades v0.1:** el `enum` `unit` del esquema v0.1. Dimensiones y unidad canónica: volumen → `L`; par → `N*m`; presión → `kPa`; tiempo → `s`; temperatura → `°C`; longitud → `mm`; velocidad → `km/h`; régimen → `rpm`; masa → `kg`; fuerza → `N`; potencia → `kW`; tensión → `V`; corriente → `A`; resistencia → `ohm`; ángulo → `°`; ratio → `%`; adimensional → `adimensional`. `SAE`, `API/ILSAC`, `P/N` y `condición de seguridad` son categorías de comparación textual/igualdad, sin conversión.
- **Conversión:** solo dentro de la misma dimensión; una unidad desconocida o de dimensión distinta es `E-UNIT` (compilación o `ActionRejected` en sesión). Se normaliza con aritmética decimal de precisión fija definida por el motor (sin comparaciones directas de coma flotante); no hay redondeos implícitos. La medida se guarda con unidad original y normalizada (campos `value_original`, `unit_original`, `value_normalized`, `unit_normalized`, `status` de [03-arquitectura.md](../03-arquitectura.md) §8).
- **Tolerancia:** solo la explícita de la `Spec` (`symmetric` ± valor o `range` [min, max], con unidad opcional convertida a la canónica). Límites inclusivos. En `kind: range` el compilador exige `min <= max`; si `min > max` → `E-UNIT` (el JSON Schema no compara valores). Si la comprobación necesita tolerancia y la spec no la tiene → bloqueo (`MissingVerifiedSpec`, `E-SPEC-UNVERIFIED`, detalle `tolerance_missing`). "Sin dato" nunca es "dentro de rango" (S-07).
- Las 9 specs `verified` actuales no declaran `tolerance`. Es correcto para datos de tipo texto o referencia; cuando el Archivista/Verificador autoricen pasos de `torque` o `measure` contra una spec numérica (p. ej. `wheels.nut_torque`), la spec deberá incorporar una tolerancia explícita con fuente o el paso quedará bloqueado.

### 7. Vocabulario de estados de dominio y `vehicle.supported_on_jack_stands` (respuesta a P3-5)

- **Identificación:** un estado de dominio se identifica como `<entidad>.<estado>` (`dottedId`: minúsculas, segmentos separados por puntos, p. ej. `vehicle.supported_on_jack_stands`, `engine.oil_drained`, `engine.oil_drain_plug.installed`). El último segmento es el estado; los anteriores, la entidad.
- **Declaración explícita, sin estados implícitos:** todos los estados usados en `preconditions`, `effects`, `checks` (`state` y reglas `safety_gate`) o `final_checks` deben estar declarados en `states.yaml` (`schema: garage-twin/states@0.1`, `$defs/domainState`): `id`, `type` (`boolean` en v0.1), `initial` (booleano), `protected?` (booleano), `description`, `source_refs[]?`. El compilador los vuelca a `states[]` del bundle. En la creación de sesión, `domainStates` se inicializa con los valores `initial` declarados.
- **Solo booleanos en v0.1 (enmienda QA Q-02):** `domainState.type` es `const: "boolean"`, `initial` es booleano y no existe `values`. `Step.effects` es una lista de IDs de estado declarados y cada efecto asigna `true`; no hay efecto con valor. `number`/`enum` quedan diferidos a una versión posterior con ADR y migración si se necesitan (ADR-0012 no los introduce: en v0.2 todos los estados siguen siendo booleanos).
- **Reglas de compilador:** usar un estado no declarado → error `E-STATE-UNDECLARED`. Declaración o uso incoherente → error `E-STATE-TYPE`: `type` distinto de `boolean`, `initial` no booleano, `values` presente, declaración de `vehicle.supported_on_jack_stands` distinta de `type: boolean`, `initial: false`, `protected: true` (con `protected` presente), o literal de `check.state.equals` / regla `safety_gate` incompatible con el tipo declarado (booleano en v0.1: solo `true`/`false`). El esquema mantiene la gramática amplia de `rule` y `equals`, y la comprobación de tipos es del compilador. En runtime, un estado desconocido en un gate evalúa como bloqueo (`SafetyBlocked`), nunca como verdadero; un efecto sobre estado no declarado o con valor incompatible bloquea fail-closed.
- **`states.yaml` aún no existe en el pack actual.** Mientras falte, cualquier procedimiento estructurado que use estados falla la compilación con `E-STATE-UNDECLARED` y no es ejecutable. Es el comportamiento fail-closed correcto.
- **Estado protegido `vehicle.supported_on_jack_stands`:** `boolean`, `initial: false`, `protected: true`, con `protected` presente. El esquema impone esa declaración exacta (`if` `id == vehicle.supported_on_jack_stands` `then` `type: boolean`, `initial: false`, `protected: true`); cualquier otra declaración (`initial: true`, `protected: false`, `type` no booleano o `protected` ausente) es `E-STATE-TYPE`. Reglas:
  1. Solo puede pasar a `true` mediante el **efecto declarado** de un paso que pertenezca a un procedimiento `validated` y `executable: true`.
  2. El paso debe incluir un check `tool_required` sobre una herramienta declarada con `safety_equipment: true` (soportes de gato).
  3. El paso debe declarar el parámetro `support_points: "@spec(lift.support_points.<…>)"`, del namespace reservado `lift.support_points.*` (predicado determinista de puntos de soporte). Si el parámetro falta o su id está fuera del namespace (p. ej. `@spec(wheels.nut_torque)`) → `E-SAFETY-GATE` en compilación y bloqueo en sesión (`SafetyBlocked`, `code: "E-SAFETY-GATE"`). Si pertenece al namespace, la spec debe ser `verified` y aplicable a la unidad; si no → `E-SPEC-UNVERIFIED`/`E-SPEC-COND` (compilación) o bloqueo (sesión).
  4. Debe tener satisfechas sus precondiciones (terreno nivelado, freno de estacionamiento, palanca en P/R, etc.).
  Nunca lo activa la UI, ni el mero uso del gato hidráulico, ni un dato sin verificar; colocarlo en `false` o no declararlo no autoriza nada.
- **Estado actual del gate S-02 en el pack:** los puntos de soporte con soportes de gato están pendientes (A-08 del borrador de aceite: OM18092S pp. 393–394 solo da diagramas de gato y advertencias generales; no detalla puntos de apoyo con soportes de gato, y la precondición verificada `lift.jack_precondition` cubre advertencias, terreno, freno y palanca P/R, no los puntos de apoyo). No existe `states.yaml` ni spec verificada de puntos de soporte; por tanto ningún paso puede poner `vehicle.supported_on_jack_stands` en `true` y cualquier paso bajo el vehículo que lo exija queda bloqueado. El gate S-02 del borrador [cambio-aceite-y-filtro.md](../../vehicle-packs/toyota-gt86-zn6/procedures/cambio-aceite-y-filtro.md) sigue fail-closed hasta que el manual de servicio europeo aporte los puntos de soporte y el Verificador los apruebe.
- Los nombres de estado del ejemplo ilustrativo de [03-arquitectura.md](../03-arquitectura.md) §4.3 (`engine.oil_drained`, `engine.oil_drain_plug.installed`, etc.) son solo patrón: en un pack real deben declararse en `states.yaml`. El [ejemplo ilustrativo del esquema](../schemas/ejemplo-procedimiento-ilustrativo.yaml) usa estados ficticios `example.*`.

### 8. Determinismo, replay y persistencia

- **Prohibido** `Math.random()` sin semilla y cualquier dependencia del reloj real en las reglas; si un escenario necesita variación, se modela explícitamente en el pack/escenario. El tiempo real no influye en precondiciones, checks ni efectos.
- **Mismo pack + misma unidad + mismas acciones ⇒ mismo estado, mismos eventos y mismo informe.** El replay toma `pack.bundle.json` (identificado por `pack_id`, `pack_version`, `pack_hash`), el `unit_profile_snapshot` y la secuencia ordenada de acciones (incluidas las de control y las mediciones con valor y unidad exactos) y reproduce el estado final, el registro de eventos y el informe. Las comparaciones de replay usan serialización canónica y excluyen metadatos de host (identificador de sesión, marcas de tiempo).
- **Persistencia local** ([03-arquitectura.md](../03-arquitectura.md) §8): la app guarda en SQLite `sessions` (`pack_id`, `pack_version`, `pack_hash`, `procedure_id`, `mode`, `status`, `started_at`, `ended_at`, `unit_snapshot_json`), `events` (`session_id`, `seq`, `type`, `payload_json`, `created_at`), `measurements` y `reports`. El `unit_profile_snapshot` no incluye VIN, matrícula ni datos privados; en exportaciones por defecto se enmascaran (S-11).

### 9. Invariantes de seguridad S-01…S-12 en el motor

| ID | Garantía en el motor / compilador | Evidencia esperada |
|---|---|---|
| S-01 | Solo se usan specs `verified` y aplicables; si no → `MissingVerifiedSpec` / `E-SPEC-*`; sin valores por defecto. | Pruebas con spec `unverified`, `quarantine`, `deprecated`, cadena vacía o no coincidente. |
| S-02 | `vehicle.supported_on_jack_stands` protegido, inicial `false`, declaración fijada por esquema y compilador (`boolean`/`false`/`protected: true`), solo por efecto de paso verificado con `support_points: @spec(lift.support_points.<…>)` verificado y aplicable; el gato no es soporte. | Prueba que intenta trabajar bajo el coche sin el estado → `SafetyBlocked`; fixtures con declaración alterada → `E-STATE-TYPE` y con `support_points` fuera del namespace → `E-SAFETY-GATE`; en el pack actual el gate queda bloqueado (sin `states.yaml`, A-08 pendiente). |
| S-03 | Esquema y compilador exigen gates, EPI (`Tool.safety_equipment`), herramientas y verificación final en riesgo alto (`E-SAFETY-GATE`). | Fixtures de procedimiento de riesgo alto incompleto → error; auditoría QA. |
| S-04 | `start_session` exige pack `validated`, procedimiento `validated` y `executable: true`; en `ready` cualquier otra acción se rechaza y la sesión permanece `ready`; modo autor solo inspecciona. | Prueba con pack `draft`/`executable: false` → rechazo de inicio sin efectos y sesión en `ready`. |
| S-05 | Si faltan condiciones críticas de la unidad (año, mercado, transmisión, motor) → bloqueo explicando qué falta (`E-UNIT`). | Pruebas con cada campo a `null` en `unit_profile_snapshot`. |
| S-06 | Specs en `quarantine` bloquean; conflicto entre fuentes aplicables no se resuelve "a la más cómoda". | Fixture con dos fuentes en conflicto → spec en cuarentena y paso bloqueado. |
| S-07 | Medición validada con unidad, rango y tolerancia explícita; sin tolerancia → bloqueo; "sin dato" ≠ "correcto". | Pruebas de medición fuera de rango, unidad inválida, tolerancia ausente. |
| S-08 | Solo los efectos declarados cambian estados declarados (booleanos en v0.1; cada efecto asigna `true`); cada cambio queda en `EffectsApplied`; sin estado oculto. | Prueba de diff de estado = efectos declarados; fixtures de efecto sobre estado no declarado → `E-STATE-UNDECLARED` y de declaración/literal incompatible → `E-STATE-TYPE`; revisión de que la UI no escribe estados. |
| S-09 | Aviso de formación en la app y en informes; OBD real de solo lectura (ADR-0005); sin borrado de DTC ni actuadores. | Textos y revisión de capacidades; pruebas E2E de aviso. |
| S-10 | La IA no genera valores críticos ni ejecuta acciones (ADR-0006); el motor no tiene ninguna vía de IA. | Revisión de arquitectura y de fronteras; el copiloto no importa `sim-core` para escribir. |
| S-11 | El estado y el `unit_profile_snapshot` no contienen VIN ni datos privados; `private_vin_ref` es `null` o `local:<id>`; el compilador emite `E-PRIVACY` si cualquier cadena del pack o del bundle contiene un token con forma de VIN (17 caracteres `[A-HJ-NPR-Z0-9]` delimitados por no alfanuméricos); exportaciones los enmascaran por defecto. | Prueba de serialización del snapshot sin campos privados; fixture con VIN en `origin`/`notes`/`hints` → `E-PRIVACY`; escaneo de tokens con forma de VIN en documentos y bundle; revisión de artefactos. |
| S-12 | `abort_session` siempre disponible en estados no terminales, sin penalización y con motivo opcional. | Prueba de aborto desde `ready`, `in_progress` y `blocked`. |

## Alternativas consideradas

- **Estado mutable con eventos generados por la UI:** descartado; oculta cambios, impide replay y permite que la UI invente estados.
- **Motor imperativo con acceso a reloj, red o aleatoriedad:** descartado; rompe determinismo y pruebas puras.
- **Reglas como scripts o expresiones evaluadas con `eval` dentro del pack:** descartado por seguridad y determinismo; las reglas son datos declarativos con gramática cerrada.
- **Inferir `vehicle.supported_on_jack_stands` al colocar el gato o al pulsar un botón:** descartado por S-02 y P3-5; el estado es explícito, declarado y protegido.
- **`failed` como estado terminal del paso:** descartado; el documento lo define como intento inválido registrado no necesariamente bloqueante, por lo que se permite reintento.
- **Permitir `blocked → in_progress` (`SessionResumed`) tras un `SafetyBlocked`:** descartado en v0.1; con el paso bloqueado sin ejecutar acciones y los efectos aplicándose solo al completar el paso, esa transición es inalcanzable. Se elige la opción fail-closed simple: `blocked` no vuelve a `in_progress` y su única salida es `abort_session` (enmienda QA Q-03); si en el futuro se necesita reanudación, se definirá con ADR.
- **Efectos con valor (`{state, value}`) y estados `number`/`enum` en v0.1:** descartados; en v0.1 solo hay estados booleanos y el efecto asigna `true`; los efectos con valor se difirieron a v0.2 con ADR y migración y se introdujeron en ADR-0012; los estados `number`/`enum` siguen diferidos a una versión posterior con ADR y migración (enmienda QA Q-02; ADR-0012 no los introduce).
- **Salir de `blocked` automáticamente por tiempo o por acción de UI:** descartado; un bloqueo por spec solo se resuelve corrigiendo pack/unidad y abriendo sesión nueva.
- **Simulación física de fluidos o deformaciones:** fuera del MVP; las acciones son discretas y autoradas.

## Consecuencias

**Positivas**

- Reglas deterministas, explicables y comprobables con Vitest y replay; mismo bundle y mismas acciones dan el mismo estado, eventos e informe.
- Seguridad fail-closed verificable: gates, specs, fuentes, unidades, tolerancias y estados protegidos se bloquean con eventos y feedback accionable.
- El vocabulario de estados y `states.yaml` elimina el estado implícito y da respuesta directa a P3-5.

**Negativas y riesgos**

- El motor no ejecutará nada útil hasta que existan procedimiento estructurado, `states.yaml`, pares, herramientas y puntos de soporte verificados; es el comportamiento acordado (G0 = PARTIAL).
- Una sesión que entra en `blocked` no se reanuda en v0.1: hay que abortar y abrir una sesión nueva con el pack/unidad corregidos.
- Las 9 specs `verified` no tienen `tolerance`: los pasos de `torque`/`measure` contra specs numéricas quedarán bloqueados hasta añadir tolerancia con fuente.
- La regla de aplicabilidad por token y la exigencia de `engine_code` confirmado pueden bloquear sesiones que un humano consideraría obvias; se prefiere el bloqueo a asumir.
- Más estados y eventos que un motor ad hoc; requiere disciplina de contrato y pruebas de replay.

## Reglas verificables

1. `applyAction` no muta `state` ni `action` y no usa reloj, red, disco, entorno ni aleatoriedad; dos ejecuciones con las mismas entradas producen el mismo `nextState`, los mismos eventos y el mismo informe.
2. Un gate de seguridad falso, una precondición protegida incumplida o un `support_points` ausente o fuera del namespace reservado `lift.support_points.*` producen sesión `blocked`, evento `SafetyBlocked` y **cero** efectos; el paso no pasa a `done`.
3. Una spec ausente, no verificada, no aplicable, con perfil incompleto o sin tolerancia produce sesión `blocked`, evento `MissingVerifiedSpec` con el `code` correspondiente y **cero** efectos.
4. Un intento con acción/target/herramienta/parámetros incorrectos o medición fuera de tolerancia produce `ActionRejected` y paso `failed` reintentable, sin efectos y sin bloquear la sesión.
5. Todo estado usado en precondiciones, efectos, checks o reglas está declarado en `states[]`; un estado no declarado es `E-STATE-UNDECLARED` y en runtime bloquea. En v0.1 todo estado es booleano y cada efecto asigna `true`; un `type` no booleano, un `initial` no booleano, `values`, una declaración alterada de `vehicle.supported_on_jack_stands` o un literal de `check.state.equals`/regla `safety_gate` incompatible son `E-STATE-TYPE` (lo comprueban esquema y compilador).
6. `vehicle.supported_on_jack_stands` solo cambia a `true` por efecto de un paso que cumple las cuatro reglas de la sección 7 (incluido `support_points: @spec(lift.support_points.<…>)` verificado y aplicable); el paquete de pruebas incluye intentos de saltarse el gate por UI/acción directa y todos fallan, y fixtures negativos de declaración alterada (`E-STATE-TYPE`) y de `support_points` fuera del namespace (`E-SAFETY-GATE`).
7. `abort_session` está disponible en `ready`, `in_progress` y `blocked`, no penaliza y registra motivo opcional; `blocked` no vuelve a `in_progress` (cualquier otra acción produce `ActionRejected` con `code: session_blocked`, sin efectos y con el paso aún `active`); `completed` y `aborted` son terminales.
8. El registro de eventos tiene `seq` consecutivo desde 1, es append-only y el informe se deriva de estado + eventos; los metadatos de host no alteran la comparación de replay.
9. `start_session` rechaza pack `draft`, procedimiento no `validated` o `executable: false` y deja la sesión en `ready` sin efectos; en `ready`, cualquier acción distinta de `start_session`/`abort_session` produce `ActionRejected` (`code: action_not_accepted`); el modo autor no ejecuta acciones de simulación.
10. Las mediciones se guardan con unidad original y normalizada; una unidad desconocida o de dimensión incompatible produce `E-UNIT`; una tolerancia `range` con `min > max` es `E-UNIT` en compilación; sin tolerancia explícita no se evalúa "dentro de rango".
11. El compilador comprueba que el literal de `check.state.equals` y de la regla `safety_gate` es compatible con el tipo declarado del estado (booleano en v0.1); si no → `E-STATE-TYPE`. `support_points` fuera de `lift.support_points.*` → `E-SAFETY-GATE`.
12. S-11 y privacidad: `private_vin_ref` solo es `null` o `local:<id>` (`^local:[a-z0-9_-]{1,16}$`), y el compilador emite `E-PRIVACY` (error, pack no ejecutable) si cualquier cadena de los documentos de autoría o del bundle contiene un token con forma de VIN (17 caracteres `[A-HJ-NPR-Z0-9]`, insensible a mayúsculas, delimitado por no alfanuméricos); el escaneo de los documentos actuales da cero coincidencias.

## Referencias

- [03-arquitectura.md](../03-arquitectura.md) §4 (modelo de dominio, acciones, máquina de estados, determinismo y medidas), §7 (diagnóstico y OBD), §8 (persistencia), §10 (IA), §11 (pruebas).
- [07-calidad-seguridad-legal.md](../07-calidad-seguridad-legal.md) §3 (invariantes S-01…S-12), §6 (pruebas de seguridad que intentan saltarse gates).
- [docs/schemas/README.md](../schemas/README.md) — tablas de códigos `E-*`, `states.yaml`, ejemplo ilustrativo.
- [vehicle-pack.v0.1.schema.json](../schemas/vehicle-pack.v0.1.schema.json) — `$defs` `Step`, `check`, `domainState`, `Procedure`.
- [ADR-0001](ADR-0001-stack-escritorio-y-nucleo-puro.md), [ADR-0002](ADR-0002-formato-y-versionado-del-vehicle-pack.md), [ADR-0004](ADR-0004-visores-2d-3d-y-bindings.md), [ADR-0005](ADR-0005-obd-ii-real-solo-lectura.md), [ADR-0006](ADR-0006-copiloto-ia-de-biblioteca.md).
- [2026-12-15-g0-revision-om18092s.md](../reviews/2026-12-15-g0-revision-om18092s.md) — P3-5 y estado fail-closed del gate S-02.
- [2026-12-15-esquema-v0.1-adr-revision.md](../reviews/2026-12-15-esquema-v0.1-adr-revision.md) — revisión QA del esquema v0.1 y de los ADR-0001…ADR-0006 (Q-01…Q-05, Q-08); enmienda de 2026-12-15.
- [cambio-aceite-y-filtro.md](../../vehicle-packs/toyota-gt86-zn6/procedures/cambio-aceite-y-filtro.md) — borrador no ejecutable y nota del gate S-02.
