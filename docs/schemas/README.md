# Esquema v0.1 y v0.2 del Vehicle Pack · guía

- **Estado:** contrato v0.1 aceptado el 2026-12-15 (implementado en `packages/pack-compiler` y `packages/sim-core`; ADR-0008). Contrato v0.2 (ADR-0012; implementado en `packages/pack-compiler` y `packages/sim-core` con 124/124 pruebas): **dictamen de QA de 2026-12-15: FAIL** ([informe](../reviews/2026-12-15-dictamen-adr-0012-contrato-v0-2.md), sin P0; 1 P1, 2 P2 y 3 P3); corrección aplicada el 2026-12-15 (opción A para P1-01; P2-01, P2-02, P3-01, P3-02 y P3-03) y **re-auditoría de QA emitida el 2026-12-15: PASS** ([informe](../reviews/2026-12-15-reauditoria-correccion-adr-0012-contrato-v0-2.md), SHA-256 `aad2ad21…`; 0 hallazgos abiertos; P1-01, P2-01, P2-02, P3-01, P3-02 y P3-03 cerrados; observaciones no bloqueantes O-05 y O-06), que autoriza la migración §9 con condiciones. El Archivista ejecutó la migración §9 del pack `subaru-brz-zc6-2020` al contrato v0.2 el 2026-12-15 (`pack_hash dd740847…`, 24 pasos, 0 errores/0 avisos; `draft` / `executable: false`; 22 estados, 24 specs, partes, herramientas, consumibles y assets intactos; GT86 sin cambios); la re-auditoría de QA de la migración emitió **PASS** el 2026-12-15 ([informe](../reviews/2026-12-15-reauditoria-migracion-brz-v0-2-y-veredicto-validated.md), SHA-256 `9edafedb…`; 0 P0/P1/P2; 3 P3 documentales; P2-01/P2-02 cerrados en el pack) con **veredicto separado favorable** para `validated` / `executable: true`, y la promoción controlada se ejecutó el mismo día (`pack_hash 37ce3352…`, 24 pasos, 0 errores/0 avisos; `validated` / `executable: true`; P3-01 y P3-02 corregidos; 22 estados y 24 pasos intactos salvo la edición editorial P3-01; GT86 sin cambios); **verificación de cierre de QA PASS el 2026-12-15 (§1.3.7 cerrada; `33c1254e…`); sesión ejecutable de G1 habilitada desde QA**. La edición editorial controlada del 2026-12-16 (P2-N1/P3-02) actualizó las frases obsoletas sin cambiar valores ni pasos y el `pack_hash` vigente quedó en `37ce3352…`; verificación final de QA del 2026-12-16: **PARTIAL** (0 P0/P1/P2; P3-N4/P3-N5 corregidos en la sincronización de Mavis; criterios humanos 1 y 5 y render real pendientes).
- **Enmienda 2026-12-15 (revisión QA Q-01, Q-02, Q-04, Q-05, Q-06, Q-08):** estados de dominio solo booleanos y declaración fija de `vehicle.supported_on_jack_stands`; namespace reservado `lift.support_points.*`; manifiesto `validated`/`executable` sin bloqueos y con `document`; `private_vin_ref` opaco `local:<id>`; nuevos códigos `E-MANIFEST` y `E-PRIVACY`; patrones de asset sin `..` ni `//`; endurecimiento de validación y casos de referencia (§7.4). Informe: [revisión del esquema v0.1 y ADR-0001…0006](../reviews/2026-12-15-esquema-v0.1-adr-revision.md).
- **Archivos normativos:** [vehicle-pack.v0.1.schema.json](vehicle-pack.v0.1.schema.json) (contrato v0.1) y [vehicle-pack.v0.2.schema.json](vehicle-pack.v0.2.schema.json) (contrato v0.2, ADR-0012); JSON Schema draft 2020-12, UTF-8. La copia operativa sin anotaciones que usa el compilador está en `packages/pack-compiler/src/schema-v01.ts` y `schema-v02.ts`; el JSON publicado y la copia operativa son equivalentes en reglas de validación.
- **Decisiones asociadas:** [ADR-0002](../adr/ADR-0002-formato-y-versionado-del-vehicle-pack.md), [ADR-0003](../adr/ADR-0003-motor-determinista-fail-closed.md), [ADR-0004](../adr/ADR-0004-visores-2d-3d-y-bindings.md), [ADR-0012](../adr/ADR-0012-contrato-v0-2-bajada-retirada-soportes-y-gate-arranque-suelo.md).
- **Ejemplo ilustrativo (sin datos del GT86):** [ejemplo-procedimiento-ilustrativo.yaml](ejemplo-procedimiento-ilustrativo.yaml).

## 1. Propósito y alcance

Esta guía cubre los contratos de datos del Vehicle Pack de GarageTwin: el contrato **v0.1** (secciones 1–10) y el contrato **v0.2** (sección 11, ADR-0012), coexistente con v0.1. El contrato v0.1:

1. Valida los **tres documentos YAML de autoría que ya existen** en el pack del GT86: [pack.yaml](../../vehicle-packs/toyota-gt86-zn6/pack.yaml), [vehicle.yaml](../../vehicle-packs/toyota-gt86-zn6/vehicle.yaml) y [sources.yaml](../../vehicle-packs/toyota-gt86-zn6/sources.yaml).
2. Declara, dentro de `$defs`, las **entidades futuras** del pack compilado (`Spec`, `Source`, `Part`, `Tool`, `Consumable`, `Procedure`, `Step`, `VisualBinding`, `DiagnosticCase`) y la declaración de estados de dominio (`domainState`), para que el compilador y los autores trabajen contra un único contrato antes de escribir código.
3. No es un esquema del bundle compilado ni sustituye al compilador: JSON Schema valida **forma y tipos**; las referencias cruzadas, la resolución de `@spec`, la aplicabilidad a la unidad y las reglas de seguridad las valida el compilador (sección 7).

El `$id` de cada esquema (`https://garagetwin.example/schemas/vehicle-pack.v0.1.schema.json` y `…/vehicle-pack.v0.2.schema.json`) es un identificador local del contrato; la app es local-first y **no descarga nada** de esa URL.

## 2. Relación con los archivos actuales del pack

| Archivo actual | `schema` en el documento | `$def` raíz | Estado |
|---|---|---|---|
| [pack.yaml](../../vehicle-packs/toyota-gt86-zn6/pack.yaml) | `garage-twin/vehicle-pack@0.1` | `packDocument` | Validado contra el esquema v0.1 (0 errores) |
| [vehicle.yaml](../../vehicle-packs/toyota-gt86-zn6/vehicle.yaml) | `garage-twin/vehicle@0.1` | `vehicleDocument` | Validado contra el esquema v0.1 (0 errores) |
| [sources.yaml](../../vehicle-packs/toyota-gt86-zn6/sources.yaml) | `garage-twin/sources@0.1` | `sourcesDocument` | Validado contra el esquema v0.1 (0 errores) |
| `states.yaml` (pack BRZ, desde 2026-12-15) | `garage-twin/states@0.1` | `domainStatesDocument` | Declara los estados de dominio (ADR-0003); implementado en el pack `subaru-brz-zc6-2020` (22 estados: 1 protegido `vehicle.supported_on_jack_stands` + 4 auxiliares de preparación + 17 de progreso; T3/T6) |

- La raíz del esquema es un `oneOf` sobre los cuatro `$defs` raíz; cada documento declara su etiqueta `schema` con un valor `const`, de modo que un documento solo puede validar contra su rama.
- El pack no se ha modificado para redactar este esquema: el esquema se adapta a los datos ya verificados y a la reserva P2-1 del informe [2026-12-15-g0-revision-om18092s.md](../reviews/2026-12-15-g0-revision-om18092s.md).
- El procedimiento estructurado YAML del GT86 **no existe todavía**: [cambio-aceite-y-filtro.md](../../vehicle-packs/toyota-gt86-zn6/procedures/cambio-aceite-y-filtro.md) es un borrador Markdown no ejecutable. Las entidades `Procedure`, `Step`, `Part`, `Tool`, `Consumable` y `DiagnosticCase` son el contrato futuro; el [ejemplo ilustrativo](ejemplo-procedimiento-ilustrativo.yaml) usa IDs ficticios (`example.*`) y ningún valor del GT86.

## 3. Cómo se valida

- JSON Schema **draft 2020-12** (`Draft202012Validator` de `jsonschema` o equivalente).
- Los YAML deben cargarse con un lector que **detecte claves duplicadas** (PyYAML con un `SafeLoader` que lance error en claves repetidas; los lectores YAML por defecto suelen sobrescribir en silencio).
- El esquema usa `additionalProperties: false` en todos los objetos de contrato, `const` para etiquetas de esquema e invariantes de seguridad (`fail_closed: true`, `personal_data_in_pack: false`, `full_manuals_in_pack: false`, etc.), `enum` para estados, unidades, acciones y tipos, y patrones para IDs, `@spec(...)`, reglas `safety_gate`, rutas de asset y `private_vin_ref`.
- **Motores de patrones y saltos de línea (enmienda QA Q-08):** la validación de patrones se hace con motor **ECMA-262** (Ajv/Zod) o, en Python, con `re.fullmatch`/`\Z` (con `re.search` y `$`, una cadena terminada en `\n` puede colarse). Los campos con patrón (IDs, reglas, rutas, fechas) **no admiten `\n` ni `\r`**.
- **Fechas asertivas:** `format: date` es **asertivo**; validar con `FormatChecker` o con `format-assertion` activado. Una fecha inválida (`2026-02-30`, `2026-13-45`) es error.
- **Privacidad (`E-PRIVACY`):** el compilador escanea **todas las cadenas** (claves y valores) de todos los documentos de autoría y del bundle buscando tokens con forma de VIN: secuencia de 17 caracteres del alfabeto VIN `[A-HJ-NPR-Z0-9]` (insensible a mayúsculas/minúsculas) delimitada por caracteres no alfanuméricos o por inicio/fin de cadena. Cualquier coincidencia → `E-PRIVACY` (error, pack no ejecutable). En el esquema, `private_vin_ref` solo admite `null` o una referencia opaca `^local:[a-z0-9_-]{1,16}$`; además, comprobad que ningún documento contiene un VIN ni el nombre de archivo de documentos privados.
- El ejemplo ilustrativo valida contra `#/$defs/Procedure` (no es un documento raíz del pack).

## 4. Entidades y campos

### 4.1 Documentos de autoría

| `$def` | Campos obligatorios | Campos opcionales / notas |
|---|---|---|
| `packDocument` | `schema`, `id`, `version`, `status`, `language`, `title`, `description`, `vehicle_ref`, `sources_ref`, `applies_to`, `scope`, `procedures`, `diagnostics`, `quality` | — |
| `appliesTo` | `make`, `model`, `chassis_code`, `generation`, `market`, `years` (texto), `engines[]`, `transmissions[]` | — |
| `scope` / `riskPolicy` | `stem`, `risk_policy`; las 7 claves de `risk_policy` | `fail_closed`, `simulation_requires_verified_specs`, `require_unit_profile_for_critical_conditions` y `require_visual_2d_binding` son `const: true`; `personal_data_in_pack` y `full_manuals_in_pack` son `const: false`; `visual_3d_optional` es booleano. |
| `quality` | `source_policy`, `review_required_by`, `last_reviewed`, `last_review_report`, `open_blockers[]` | `last_reviewed` es fecha ISO (`YYYY-MM-DD`) o `null`; `last_review_report` es una ruta `docs/reviews/<archivo>.md` o `null`. Registran la última revisión del Verificador; no sustituyen a `status`. |
| `manifestProcedure` | `id`, `title`, `status` (`planned\|draft\|review\|validated\|deprecated`), `executable`, `risk` (`low\|medium\|high`), `document` (ruta o `null`) | `blocked_by[]`, `note`. Si `executable: true`, el esquema exige `status: validated`; si `status: validated` (o `executable: true`), exige `document` texto no vacío (no `null`) y `blocked_by` ausente o vacío. La coherencia de `id`/`title`/`status`/`risk` con el `Procedure` estructurado es `E-MANIFEST` (compilador). |
| `manifestDiagnostic` | `id`, `title`, `status`, `executable`, `synthetic`, `risk`, `document` | `blocked_by[]`, `note`. Si `executable: true`, exige `status: validated`; si `status: validated` (o `executable: true`), exige `document` texto no vacío (no `null`) y `blocked_by` ausente o vacío. La coherencia de `id`/`title`/`status`/`risk` con el `DiagnosticCase` estructurado es `E-MANIFEST` (compilador). |
| `packStatus` | — | `draft\|review\|validated\|deprecated`. Solo un pack `validated` puede ejecutar simulación/examen (S-04). |
| `vehicleDocument` | `schema`, `id`, `pack_ref`, `identity`, `unit_profile`, `candidate_specs[]` | `maintenance_context`, `pending[]`. |
| `identity` / `engineIdentity` / `transmission` | `make`, `model`, `chassis_code`, `generation`, `market_scope`, `engine`, `drivetrain`, `transmissions[]`, `source_refs[]` | `body`, `brakes_note`, `model_years_note`; datos de motor y transmisión según el pack. |
| `unitProfile` | `status` (`incomplete\|complete`), `year`, `first_registration`, `market`, `trim`, `transmission`, `engine_code`, `mileage_km`, `modifications[]`, `tire_size`, `wheel_size`, `owner_manual_edition`, `maintenance_history_available`, `obd_adapter`, `private_vin_ref`, `notes` | Los campos desconocidos se representan con `null` (nunca se inventan). `private_vin_ref` es `null` o una referencia opaca `local:<id>` (`^local:[a-z0-9_-]{1,16}$`); no admite VIN, matrícula ni texto libre (cualquier otra forma la rechaza el esquema). `year` es entero o `null`. |
| `maintenanceContext` | `europe_schedule_ref`, `europe_schedule_note`, `us_schedule_note`, `status` (`pending\|partially_verified\|verified\|deprecated`) | — |
| `candidateSpec` | Todo lo de `Spec` más `origin` | Es la entrada de `candidate_specs[]` en `vehicle.yaml`. |
| `conditions` | `year`, `market`, `transmission`, `engine` (texto, no vacíos) | `applies_to_unit` (booleano), `tire`, `reservation`, `note` (texto). `additionalProperties: false`. Véase la sección 5. |
| `sourcesDocument` / `Source` | `schema`, `accessed`, `policy`, `sources[]`; en cada fuente: `id`, `type`, `title`, `publisher`, `edition`, `market`, `language`, `review_level`, `full_text_reviewed`, `status`, `applies_to_unit`, `notes` | `url` o `locator` (al menos uno), `accessed` por fuente. `applies_to_unit` admite `true\|false\|"partial"\|"pending"\|null`. `type` y `language` tienen `enum`/`pattern` cerrados al registro actual; añadir un tipo nuevo requiere revisar el esquema. `status` es el estado de localización de la fuente (`located\|pending\|quarantined\|deprecated`), no el estado de verificación del dato. |

> **Nota sobre `source.policy` y `status`:** la verificación del dato vive en `Spec.status`; `Source.status` describe si la fuente está localizada y disponible. Una fuente `located` no convierte por sí sola una spec en `verified`: eso exige revisión del Verificador y aplicabilidad confirmada ([07-calidad-seguridad-legal.md](../07-calidad-seguridad-legal.md) §5).

### 4.2 Entidades del pack (bundle y futuros YAML)

| `$def` | Campos obligatorios | Campos opcionales / notas |
|---|---|---|
| `Spec` | `id`, `label`, `value` (número o texto), `unit`, `conditions`, `source_refs[]`, `status` (`verified\|unverified\|quarantine\|deprecated`) | `tolerance`, `origin`, `reason_not_usable`, `approximation` (bloque aditivo de ADR-0014: `scope: "identification"`, `basis`, `caution`, `declared_on`, `declared_by?`; solo con `status: unverified`, sin `tolerance`, para datos de identificación no críticos; se usa únicamente en `parts[].spec_refs`/`consumables[].spec_refs`, nunca en `@spec` de seguridad). `value` numérico o texto; los valores con comparación numérica exigen `tolerance` explícita. Los IDs `lift.support_points.*` están reservados a puntos de soporte del vehículo (S-02). |
| `tolerance` | `kind: symmetric` + `value` ≥ 0, o `kind: range` + `min`/`max` | `unit` opcional (por defecto, la unidad de la Spec). Sin tolerancia no se evalúa "dentro de rango". En `kind: range` el compilador exige `min <= max`; si `min > max` → `E-UNIT` (el esquema no compara valores). |
| `Part` | `id`, `name`, `system`, `replaceable`, `spec_refs[]` | `parent` (ID o `null`), `visual_bindings`. |
| `Tool` | `id`, `name`, `type`, `safety_equipment` (booleano: EPI/equipo de seguridad) | `size`, `calibrated`. `type` es un identificador en minúsculas; la taxonomía de tipos queda abierta en v0.1. |
| `Consumable` | `id`, `name`, `spec_refs[]` | `system`, `visual_bindings`. Campos mínimos propuestos en v0.1 (docs/03 solo menciona `consumables[]`). |
| `Procedure` | `id`, `title`, `system`, `risk`, `status`, `steps[]` (≥ 1), `prerequisites[]`, `tools[]`, `parts[]`, `consumables[]`, `final_checks[]` | — |
| `Step` | `id`, `title`, `instruction`, `action_type`, `target`, `preconditions[]`, `effects[]`, `checks[]`, `hints[]`, `visual_bindings` | `tool` (ID o `null`), `parameters`, `safety_gate` (booleano), `optional` (booleano; solo los pasos opcionales pueden quedar `skipped`). `effects[]` es una lista de IDs de estado declarados; en v0.1 cada efecto asigna `true` (solo estados booleanos; sin efecto con valor). `parameters` admite números, booleanos o `@spec(...)`; si contiene la clave `support_points`, su valor solo puede ser `@spec(lift.support_points.<…>)` (`$defs/supportPointsRef`). |
| `VisualBinding` | `schematic_2d` (`asset`: `assets/…svg`, `node_id`) | `model_3d` (`asset`: `assets/…glb`, `node_id`, `clip`, `illustrative`). El binding 3D es opcional; el 2D es obligatorio. `asset` es una ruta relativa a `assets/` sin segmentos `..` ni `//` (p. ej. `assets/lubrication.svg`, `assets/sub/gt86-lubrication.glb`); el esquema la rechaza en otro caso. |
| `check` | `safety_gate` (`rule`: `<estado> == <literal>`); `tool_required` (`tool`); `state` (`state`, `equals`); `measurement` (`spec`: `@spec(...)`) | Se usa en `Step.checks` y en `Procedure.final_checks`. El esquema mantiene la gramática amplia de `rule` y `equals`; el compilador exige que el literal sea compatible con el tipo declarado del estado (booleano en v0.1: `true`/`false`); si no → `E-STATE-TYPE`. |
| `DiagnosticCase` | `id`, `title`, `status`, `synthetic`, `risk`, `symptoms[]`, `dtcs[]`, `hidden_fault`, `tests[]`, `data_model[]`, `repair_actions[]`, `verification[]` | `dtcs` con patrón `^[PCBU][0-9A-F]{4}$`; los elementos de `tests`, `data_model`, `repair_actions` y `verification` son `diagnosticItem` (`id`, `title`; opcionales `detail`, `expected`, `data_refs`). Estructura **mínima** v0.1: el modelo detallado del caso corresponde al Ingeniero de Diagnóstico OBD. |
| `domainState` | `id`, `type` (`boolean` en v0.1), `initial` (booleano), `description` | `protected` (booleano), `source_refs[]`. **Solo booleanos en v0.1:** `type` es `const: "boolean"`, `initial` es booleano y no existe `values`; `number`/`enum` quedan diferidos a una versión posterior con ADR y migración (ADR-0012 mantiene solo booleanos en v0.2). La declaración de `vehicle.supported_on_jack_stands` debe ser exactamente `type: boolean`, `initial: false`, `protected: true` (con `protected` presente): el esquema lo impone con `if/then` y cualquier otra declaración es `E-STATE-TYPE`. Declara el vocabulario de estados de dominio (sección 7.3). |

### 4.3 Campos de `Step`: decisión sobre el ejemplo de `docs/03`

El ejemplo ilustrativo de [03-arquitectura.md](../03-arquitectura.md) (§4.3) se actualizó el 2026-12-15 al contrato v0.1: la versión anterior usaba `action_type: install_and_torque`, `target_part` y `required_tool`, que **no** coinciden con la tabla de entidades (§4.1: `target`, `tool?`) ni con la lista cerrada de 14 acciones genéricas de §4.3. El ejemplo vigente consta de dos pasos (`install` y `torque`) que validan contra `#/$defs/Step`; la discrepancia se resuelve a favor de la tabla y de la lista de acciones (ADR-0003):

- `action_type` ∈ `place_tool`, `remove`, `install`, `loosen`, `torque`, `measure`, `inspect`, `fill`, `drain`, `clean`, `lubricate`, `verify`, `start_engine`, `stop_engine`.
- Los campos del paso son `target` y `tool`; no `target_part` ni `required_tool`.
- Las operaciones compuestas se modelan como pasos secuenciales (p. ej. `install` y después `torque`), no como una acción inventada.
- `parameters` solo admite números, booleanos o referencias `@spec(id)`; los parámetros críticos por acción se detallan en la sección 6.
- `safety_gate` es un booleano que marca el paso como gate crítico; el gate se expresa además en `checks` (`safety_gate` / `tool_required`).

## 5. Semántica de `conditions` (contrato v0.1, ADR-0002)

```yaml
conditions:
  year: "2019 (unidad declarada; confirmar año de modelo o de matriculación)"
  market: "España (gama europea ZN6, LHD)"
  transmission: "6AT y 6MT (dato común OM18092S; unidad 6AT)"
  engine: "FA20 (4U-GSE)"
  applies_to_unit: true
  tire: "..."        # opcional, declarativo en v0.1
  reservation: "..." # opcional: reserva de aplicabilidad (P2-1)
  note: "..."        # opcional: nota de no aplicabilidad (p. ej. pista de otro mercado/año)
```

- **Forma:** objeto con `year`, `market`, `transmission` y `engine` obligatorios y de tipo texto; `applies_to_unit` booleano, `tire`, `reservation` y `note` texto opcionales; sin propiedades adicionales. Valida las 17 specs actuales de `vehicle.yaml` sin editar el pack.
- **`reservation`:** recoge la reserva de aplicabilidad P2-1 del informe QA de 2026-12-15 (OM18092S es la mejor edición oficial localizada, sin confirmación oficial para el MY2019). Está presente en las 9 specs `verified` y debe permanecer visible.
- **`note`:** recoge la no aplicabilidad de las pistas (p. ej. pista no oficial de EE. UU. o catálogo de otro año/transmisión). Está presente en las 8 specs `unverified`.
- **`applies_to_unit`:** `true` solo si la spec aplica a la unidad de referencia del pack; `false` si es una pista de otra unidad, mercado o año.

### 5.1 Regla determinista de aplicabilidad v0.1

Una spec es **aplicable a la unidad de una sesión** solo si se cumple todo:

1. `status == "verified"`. Si no, bloqueo `E-SPEC-UNVERIFIED`.
2. `conditions.applies_to_unit === true`. Si es `false` o falta, bloqueo `E-SPEC-COND`.
3. El perfil de unidad de la sesión (`unit_profile_snapshot`) tiene informadas las cuatro condiciones críticas: `year`, `market`, `transmission` y `engine_code`. Si falta alguna, bloqueo `E-UNIT` (S-05); nunca se completa por defecto.
4. Coincidencia **por token completo** entre el perfil de la unidad y el texto de `conditions`:
   - `year`: el año en decimal (p. ej. `2019`) aparece delimitado por caracteres no alfanuméricos;
   - `market`: el valor de `unit_profile.market` aparece como token (p. ej. `España`);
   - `transmission`: el código de `unit_profile.transmission` aparece como token (p. ej. `6AT` o `6MT`);
   - `engine`: `unit_profile.engine_code` aparece como token (p. ej. `FA20`).
   - La coincidencia es **literal y sensible a mayúsculas/minúsculas** (y a la puntuación): `6at` no coincide con `6AT`. El valor canónico recomendado de `unit_profile.engine_code` es **`FA20`**; `4U-GSE` es un alias que también coincide por token porque aparece en `conditions.engine` («FA20 (4U-GSE)»), pero no es el valor canónico.

Consecuencias explícitas para el pack actual:

- La unidad tiene `engine_code: null` (pendiente de confirmar en etiqueta/documentación). Con la regla fail-closed anterior, **las 9 specs `verified` no se resuelven en sesión hasta que el perfil de unidad tenga un `engine_code` confirmado** (p. ej. `FA20`); el perfil lo marca como pendiente y S-05 obliga a bloquear y explicar qué falta. Es una consecuencia deliberada de no asumir valores.
- Las 9 specs comunes escriben `6AT y 6MT` en `transmission`, por lo que la coincidencia por token habilitaría también una unidad `6MT` para esos datos comunes; lo específico de 6AT no se extrapola. `lift.jack_precondition` incluye ambas transmisiones con su regla P (6AT) / R (6MT).
- Una unidad con año o mercado distinto (p. ej. 2020) no coincide por token y queda bloqueada con `E-SPEC-COND`.
- `tire` es **declarativo** en v0.1: no se compara por token; el Verificador lo revisa a mano. No usar `tire` como única barrera de seguridad de un paso.
- Prueba rápida con los datos actuales: 9/9 specs `verified` aplican a `{year: 2019, market: España, transmission: 6AT, engine_code: FA20}` y a `6MT` con `FA20`; ninguna aplica con `engine_code: null` o año 2020; las 8 `unverified` quedan excluidas por estado y por token.

- **Aproximaciones (ADR-0014):** la regla de aplicabilidad anterior se aplica íntegra a todo `@spec(...)` de procedimientos. Las specs con bloque `approximation` (`scope: identification`) siguen siendo `unverified` y **nunca** se resuelven por `@spec`; su uso permitido es solo de identificación en `parts[].spec_refs` y `consumables[].spec_refs`, se proyectan en `SessionPlan.parts`/`consumables` con la marca `approximate` y la cautela, y la UI/export las muestra con aviso «Aprox.» (no usables en taller real; sustituibles por dato oficial manual).

Limitación conocida: la coincidencia por token depende de que los autores escriban los tokens exactos en `conditions`. Una versión futura debería sustituirla por condiciones estructuradas (listas de años, mercados, transmisiones y motores) con ADR y migración (el contrato v0.2 no cambia `conditions`); hasta entonces, esta regla es la única evaluación automática admitida y cualquier ambigüedad se resuelve bloqueando.

## 6. Resolución de `@spec(id)`

- **Patrón:** `^@spec\([a-z][a-z0-9_-]*(\.[a-z0-9][a-z0-9_-]*)+\)$` (el `id` es un `dottedId` como `engine.oil.drain_plug_torque`; exige al menos un punto, igual que ADR-0002 y el esquema). Cualquier otro texto en un parámetro o check no es válido.
- **Dónde se usa:** `Step.parameters` (valores `@spec(...)`), checks `measurement` (`spec`) y `@spec(...)` en `parameters` de pasos. Los parámetros críticos por acción en v0.1: `torque` exige la clave `torque`; `fill` y `drain` exigen `volume` cuando el paso declara cantidad; `measure` exige `spec`; los pasos con efecto sobre un estado protegido exigen `support_points`. Un número literal en lugar de `@spec(...)` en un parámetro crítico es `E-SPEC-UNVERIFIED` (no hay spec verificada que lo respalde).
- **Namespace reservado `lift.support_points.*` (enmienda QA Q-01):** los IDs que empiezan por `lift.support_points.` están reservados a puntos de soporte del vehículo (S-02). El parámetro `support_points` de un paso que activa un estado protegido debe ser `@spec(lift.support_points.<…>)` (patrón `^@spec\(lift\.support_points\.[a-z0-9][a-z0-9_-]*(?:\.[a-z0-9][a-z0-9_-]*)*\)$`, `$defs/supportPointsRef`), con spec `verified` y aplicable a la unidad. Cualquier otro id (p. ej. `@spec(wheels.nut_torque)`) es `E-SAFETY-GATE` en compilación y bloqueo en sesión (`SafetyBlocked`); un literal distinto de `@spec(...)` en `support_points` lo rechaza ya el esquema. Las specs del namespace que no sean `verified` o no apliquen → `E-SPEC-UNVERIFIED`/`E-SPEC-COND` o bloqueo.
- **Resolución en compilación:** el compilador resuelve cada `@spec(id)` contra `specs[]` del bundle. Si el id no existe → `E-REF`; si la spec no es `verified` → `E-SPEC-UNVERIFIED`; si no aplica a la unidad de referencia del pack → `E-SPEC-COND`; si hay conflicto entre fuentes aplicables sin resolver → la spec pasa a `quarantine` y el paso se bloquea (`E-SPEC-UNVERIFIED`). Si hay varias fuentes aplicables se usa la de edición más específica y se guarda el rastro en el bundle.
- **Resolución en sesión:** el motor vuelve a evaluar `status` y aplicabilidad contra el `unit_profile_snapshot` de la sesión (sección 5.1). Si falla, la sesión pasa a `blocked`, se emite `MissingVerifiedSpec` con `code` `E-SPEC-UNVERIFIED`, `E-SPEC-COND`, `E-REF` o `E-UNIT` según el caso, y **no se aplican efectos** (ADR-0003).
- **Trazabilidad:** el bundle y la UI conservan valor, unidad, tolerancia, condiciones, origen y fuentes; la UI muestra la cadena spec → paso → fuente.

- **Aproximaciones (`approximation`, ADR-0014):** un `@spec` que referencie una spec con bloque `approximation` produce `E-APPROX-CONTEXT` en compilación y bloqueo `E-SPEC-APPROX` en sesión (defensa ante bundles manipulados, comprobada antes del estado de verificación); las aproximaciones solo pueden figurar en `parts[].spec_refs` y `consumables[].spec_refs`, que el compilador valida (`E-APPROX-FIELDS`/`E-APPROX-CONTEXT`) y el motor proyecta en `SessionPlan`.

## 7. Reglas del compilador v0.1

### 7.1 Tabla de códigos

| Código | Condición | Compilación | En sesión | Corrección |
|---|---|---|---|---|
| `E-REF` | Referencia inexistente: `@spec(id)` sin Spec, `source_refs` a fuente no registrada, `target`/`tool`/`tools`/`parts`/`consumables`/`parent` sin declarar, `pack_ref`/`document` inexistente, asset no listado. | Error | El pack no compila; no ejecutable. | Declarar la entidad o corregir el ID. |
| `E-DUP` | ID duplicado en el mismo espacio (specs, sources, parts, tools, consumables, procedures, diagnostics, states o pasos dentro de un procedimiento). | Error | No ejecutable. | Renombrar o eliminar el duplicado. |
| `E-SPEC-UNVERIFIED` | Paso crítico o procedimiento ejecutable usa una Spec no `verified`; parámetro crítico literal sin `@spec(...)`; Spec `verified` sin tolerancia explícita cuando una comprobación de medición la necesita; Spec en `quarantine`/`deprecated` usada en paso. | Error en modo simulación; el pack se marca `draft` (no ejecutable). En modo autor se inspecciona el error. | Sesión `blocked`, evento `MissingVerifiedSpec` con `code: E-SPEC-UNVERIFIED` (detalle `tolerance_missing` si falta tolerancia); sin efectos. | Obtener fuente, verificar la spec y su tolerancia, o usar `@spec(...)`. |
| `E-SPEC-COND` | Spec no aplica a la unidad: `applies_to_unit` no es `true`, o falta la coincidencia por token de `year`/`market`/`transmission`/`engine`, o el perfil de unidad carece de una condición crítica. | Error si una spec referenciada por un procedimiento ejecutable no aplica al perfil de unidad de referencia del pack; si no, no es error de compilación (la spec puede existir como candidata de otra unidad). | Sesión `blocked`, evento `MissingVerifiedSpec` con `code: E-SPEC-COND` (no aplica) o `E-UNIT` (perfil incompleto/incompatible); sin efectos. | Usar una spec aplicable y verificada, o completar el perfil de unidad. |
| `E-UNIT` | Unidad desconocida o incompatible: `unit` fuera del registro v0.1, `tolerance.unit` de dimensión incompatible, `tolerance.kind: range` con `min > max` (el esquema no compara valores), medición en unidad desconocida o comparación entre dimensiones distintas. | Error | `ActionRejected` con `code: E-UNIT` si la medición/parámetro del usuario trae unidad inválida (paso `failed`, sin efectos, sesión sigue `in_progress`); bloqueo `MissingVerifiedSpec`/`E-UNIT` si el perfil de unidad está incompleto. | Usar una unidad del registro; convertir solo dentro de la misma dimensión; corregir la tolerancia (`min <= max`); completar el perfil. |
| `E-APPROX-FIELDS` | Bloque `approximation` mal formado: `scope` distinto de `identification`, `basis`/`caution`/`declared_on` ausentes o vacíos, `status` distinto de `unverified`, con `tolerance`, unidad no textual o `source_refs` vacío. | Error | No aplica (el bloque no se usa en sesión). | Completar el bloque o retirar la marca; mantener `status: unverified`. |
| `E-APPROX-CONTEXT` | Spec con `approximation` usada en un contexto no permitido: cualquier `@spec(...)` de `Step.parameters`, checks de medición, `final_checks` o namespace `lift.support_points.*`. | Error (además de `E-SPEC-UNVERIFIED` cuando proceda). | — | Usar la aproximación solo en `parts[].spec_refs`/`consumables[].spec_refs`. |
| `E-SPEC-APPROX` | Defensa en sesión: un bundle manipulado resuelve por `@spec` una spec con `approximation` (comprobada antes del estado de verificación). | — | Sesión bloqueada, evento `MissingVerifiedSpec` con `code: E-SPEC-APPROX`, sin efectos. | Recompilar el pack; una aproximación nunca se usa como parámetro de seguridad. |
| `E-SAFETY-GATE` | Procedimiento de riesgo alto sin gates de seguridad, EPI (`Tool.safety_equipment`), herramientas o verificación final; paso `safety_gate: true` sin check `safety_gate`/`tool_required`; paso bajo el vehículo sin precondición de soporte/elevación; efecto sobre estado protegido sin los requisitos del ADR-0003, incluido `support_points` ausente o fuera del namespace reservado `lift.support_points.*` (p. ej. `@spec(wheels.nut_torque)`); `rule` con gramática inválida. | Error | Sesión `blocked`, evento `SafetyBlocked` (con `code: E-SAFETY-GATE` cuando `support_points` no pertenece al namespace), sin efectos; el paso no se marca `done`. | Añadir gate, EPI, herramienta, verificación final o una spec verificada de puntos de soporte en `lift.support_points.*`. |
| `E-SOURCE` | Spec `verified` sin fuente, edición, mercado o localización: `verified` con `source_refs` vacío; fuente sin `edition`, `market`, `publisher`, `url`/`locator` o `notes`; `verified` en la que **alguna** fuente de `source_refs` no está `located` o no tiene `applies_to_unit: true` (una fuente con `applies_to_unit` `false`, `"partial"`, `"pending"` o `null` no puede respaldar una spec `verified`; puede citarse en `origin`/notas de una `unverified`); registro sin `accessed`. | Error | Bloqueo `MissingVerifiedSpec`/`E-SPEC-UNVERIFIED` (la spec no puede ser `verified` sin fuente). | Registrar la fuente completa y aplicable, o degradar la spec y bloquear el paso. |
| `E-VISUAL-2D` | Paso sin `visual_bindings.schematic_2d`, `node_id` inexistente en el SVG, o asset 2D inexistente. | Error | El pack no compila; no ejecutable. | Crear el SVG con `node_id` y registrar el asset con licencia. |
| `E-VISUAL-3D` | `model_3d.asset`, `node_id` o `clip` inexistente en el GLB. | **Aviso** en modo 2D (se ignora el binding 3D y se usa 2D); **error** si el módulo 3D se declara activo. | Nunca bloquea: degradación automática a 2D. | Corregir el binding o retirar el asset 3D. |
| `E-LICENSE` | Asset (SVG/GLB/miniatura) sin licencia u origen registrado. | Error | No ejecutable mientras el asset falte. | Registrar origen, autor, licencia y permisos; retirar el asset si no procede. |
| `E-STATE-UNDECLARED` *(nuevo)* | Precondición, efecto, check `state`, regla `safety_gate` o `final_checks` usa un estado `<entidad>.<estado>` que no está declarado en `states.yaml` (o no hay catálogo de estados y se referencia alguno). | Error | Sesión `blocked`, evento `SafetyBlocked` con `code: E-STATE-UNDECLARED` si un gate referencia un estado desconocido; un efecto sobre estado no declarado bloquea fail-closed; un estado desconocido nunca evalúa como verdadero. | Declarar el estado en `states.yaml` (id, tipo `boolean`, valor inicial booleano, descripción) o corregir el ID. |
| `E-STATE-TYPE` *(nuevo)* | Declaración de estado inválida en v0.1 (`type` distinto de `boolean`, `initial` no booleano, `values` presente, `protected` no booleano, o declaración de `vehicle.supported_on_jack_stands` distinta de `type: boolean` + `initial: false` + `protected: true` con `protected` presente) o uso incompatible con el tipo declarado (literal de `check.state.equals` o de la regla `safety_gate` no booleano, o efecto con valor incompatible; en v0.1 todo estado es booleano y el efecto asigna `true`). El esquema ya rechaza las declaraciones inválidas y mantiene la gramática amplia de `rule`/`equals`; la comprobación de tipos es del compilador. | Error | Bloqueo fail-closed (`SafetyBlocked`, `code: E-STATE-TYPE`) si ocurriera con un bundle manipulado. | Corregir declaración, `initial`, `protected`, tipo o literal/efecto. |
| `E-MANIFEST` *(nuevo)* | Discrepancia entre la entrada del manifiesto en `pack.yaml` (`procedures[]`/`diagnostics[]`: `id`, `title`, `status`, `risk`, y `document` existente) y el documento estructurado correspondiente (`Procedure`/`DiagnosticCase`). Un `document` inexistente sigue siendo `E-REF`. | Error | El pack no compila; no ejecutable. | Alinear `id`, `title`, `status` y `risk` entre manifiesto y documento estructurado. |
| `E-PRIVACY` *(nuevo)* | Cualquier cadena (clave o valor) de los documentos de autoría o del bundle contiene un token con forma de VIN: 17 caracteres de `[A-HJ-NPR-Z0-9]` (insensible a mayúsculas/minúsculas) delimitados por caracteres no alfanuméricos o por inicio/fin de cadena (títulos, notas, `origin`, `description`, `instruction`, `hints`, etc.). | Error | El pack no compila; no ejecutable. | Eliminar el dato personal del pack y referenciarlo solo en el almacén local (`private_vin_ref: local:<id>`); revisar S-11. |

Avisos y estados de autor:

- Una spec `unverified`, `quarantine` o `deprecated` **no referenciada** por pasos ejecutables es válida en modo autor (se lista como aviso informativo; no produce error de compilación). El pack que contiene datos sin verificar no puede pasar a `validated` ni ejecutar simulación/examen (S-04).
- Un procedimiento `draft` o `planned` con `executable: false` se compila para inspección, pero no se ejecuta.
- `E-VISUAL-3D` es el único código de la tabla que es aviso en modo 2D; todos los demás son errores de compilación (o bloqueo de sesión según la columna).

### 7.2 Estados de verificación

| Estado | Significado | ¿Simulación/examen? | Compilador / motor |
|---|---|---|---|
| `verified` | Fuente primaria localizada, aplicabilidad confirmada y dato contrastado. | Sí, si además aplica a la unidad. | Única utilizable en pasos críticos. |
| `unverified` | Valor candidato, fuente secundaria o aplicabilidad sin confirmar. | No. | Visible solo en modo autor; en paso crítico → `E-SPEC-UNVERIFIED`. |
| `quarantine` | Fuentes en conflicto o aplicabilidad dudosa. | No; requiere resolución humana. | Bloquea el paso y la resolución de `@spec` (S-06). |
| `deprecated` | Sustituido por edición o fuente posterior; se conserva el rastro. | No para nuevos cálculos. | Bloquea pasos nuevos; se conserva en el historial. |

**Aproximaciones (ADR-0014):** el estado `unverified` con bloque `approximation` no cambia la tabla anterior: sigue sin ser usable en `@spec` de seguridad. Su uso admitido es informativo (piezas/consumibles), con proyección en `SessionPlan` y aviso «Aprox.» en UI/export; el dato oficial podrá sustituirla manualmente en el futuro.

### 7.3 Estados de dominio y `states.yaml`

- Los estados se identifican como `<entidad>.<estado>` (`dottedId`, p. ej. `vehicle.supported_on_jack_stands`, `engine.oil_drained`, `engine.oil_drain_plug.installed`). El último segmento es el estado; los anteriores, la entidad.
- **No hay estados implícitos:** todo estado usado en `preconditions`, `effects`, `checks`, `safety_gate` o `final_checks` debe estar declarado en `states.yaml` (`garage-twin/states@0.1`, `$def domainState`). Si un estado no está declarado → `E-STATE-UNDECLARED`.
- **Solo booleanos en v0.1 (enmienda QA Q-02):** `domainState.type` es `const: "boolean"`, `initial` es booleano y `protected` es booleano opcional; no existe `values`. `Step.effects` es una lista de IDs de estado declarados y cada efecto asigna `true` (no hay efecto con valor). `number`/`enum` quedan diferidos a una versión posterior con ADR y migración (ADR-0012 mantiene solo booleanos en v0.2). Un `type` no booleano, un `initial` no booleano, `values` presente o un `protected` no booleano los rechaza el esquema y son `E-STATE-TYPE`.
- **Tipos en checks:** el esquema mantiene la gramática amplia de `check.state.equals` y de la regla `safety_gate` (`<estado> == <literal>`); el compilador exige que el literal sea compatible con el tipo declarado del estado (booleano en v0.1: solo `true`/`false`). Si no → `E-STATE-TYPE`.
- `states.yaml` existe en el pack BRZ desde el 2026-12-15 (T3; ampliado en T6 a 22 estados: 1 protegido `vehicle.supported_on_jack_stands`, 4 auxiliares de preparación y 17 de progreso); el pack GT86 (congelado) no tiene catálogo. Si un procedimiento usa un estado no declarado (o se usa un estado sin `states.yaml`), la compilación falla con `E-STATE-UNDECLARED` (fail-closed).
- `vehicle.supported_on_jack_stands`: estado booleano, `initial: false`, `protected: true` (con `protected` presente). El esquema impone esa declaración exacta (`if` `id == vehicle.supported_on_jack_stands` `then` `type: boolean`, `initial: false`, `protected: true`); cualquier otra declaración (`initial: true`, `protected: false`, `type: number`, `protected` ausente) la rechaza el esquema y es `E-STATE-TYPE` en el compilador. En v0.1, solo puede pasar a `true` por el efecto declarado de un paso verificado que (a) pertenezca a un procedimiento `validated` y `executable: true`, (b) incluya un check `tool_required` de soportes de gato declarados como `safety_equipment`, (c) declare el parámetro `support_points: "@spec(lift.support_points.<…>)"` del namespace reservado `lift.support_points.*` con una spec `verified` y aplicable a la unidad de puntos de soporte —si el parámetro falta o su id está fuera del namespace (p. ej. `@spec(wheels.nut_torque)`) → `E-SAFETY-GATE` en compilación y bloqueo en sesión; si es del namespace pero no es `verified` o no aplica → `E-SPEC-UNVERIFIED`/`E-SPEC-COND` o bloqueo—, y (d) tenga satisfechas sus precondiciones. Nunca lo activa la UI, ni el mero uso del gato, ni un dato sin verificar. En el pack BRZ los puntos de soporte con soportes de gato están declarados en `states.yaml` y respaldados por la spec `lift.support_points.jack_stand_locations_s016` (`verified`, `source_refs: [S-017]`; ADR-0010/T4/re-auditoría 2026-12-15). El procedimiento estructurado del pack BRZ existe en `draft` desde T6 (`procedures/cambio-aceite-y-filtro.yaml`, 24 pasos tras la migración §9 del 2026-12-15 al contrato v0.2; el paso de soportes usa `safety_equipment`, `parameters.support_points` y el efecto de activación `{state: vehicle.supported_on_jack_stands, value: true}` según §11; el paso 18 `lower_vehicle` lo desactiva y los pasos 19–24 y `final_checks` exigen `vehicle.supported_on_jack_stands == false`); el pack y el procedimiento están en `validated`/`executable: true` desde la promoción controlada del 2026-12-15 (`pack_hash 37ce3352…`), con re-auditoría de QA de la migración PASS (`9edafedb…`) y veredicto separado favorable, verificación de cierre de QA **PASS** el 2026-12-15 (§1.3.7 cerrada; `33c1254e…`) y sesión ejecutable de G1 habilitada desde QA.

### 7.4 Casos de aceptación/rechazo de referencia

Casos que el compilador y las futuras pruebas de `pack-compiler` deben cubrir (enmiendas QA Q-01…Q-05 y Q-08). Los rechazos marcados «esquema» los produce ya `vehicle-pack.v0.1.schema.json`; los marcados «compilador» son válidos para el esquema y debe rechazarlos el compilador con el código indicado.

**Rechazados por el esquema**

| Caso | Entrada | Resultado esperado |
|---|---|---|
| Declaración alterada de S-02 (Q-01) | `states.yaml` con `vehicle.supported_on_jack_stands` `initial: true`; o `protected: false`; o `protected` ausente; o `type: number` | Rechazado por `#/$defs/domainState` (`if/then`); el compilador emite además `E-STATE-TYPE` |
| Declaración válida de S-02 (control) | `vehicle.supported_on_jack_stands` con `type: boolean`, `initial: false`, `protected: true` | Aceptado |
| `support_points` fuera del namespace (Q-01) | `Step.parameters.support_points: "@spec(wheels.nut_torque)"`, o literal booleano/numérico | Rechazado por `#/$defs/supportPointsRef` (y `E-SAFETY-GATE` si llegara al compilador) |
| `support_points` del namespace (control) | `support_points: "@spec(lift.support_points.jack_stands)"` | Aceptado por el esquema (el compilador exige además spec existente, `verified` y aplicable) |
| `domainState` no booleano (Q-02) | `type: number` con `initial: 1`; `type: enum` con `values: [a, b]`; `values` presente en un estado booleano; `initial: "x"` | Rechazado por `#/$defs/domainState` (`type` `const: "boolean"`, `initial` booleano, sin `values`) |
| `domainState` booleano (control) | `type: boolean`, `initial: false`, `protected: false` (otro estado distinto de S-02) | Aceptado |
| Manifiesto `validated`/`executable` con `document: null` o `blocked_by` no vacío (Q-04) | `manifestProcedure` con `status: validated`, `executable: true`, `document: null`; el mismo con `document` ruta y `blocked_by: ["pendiente"]`; `status: validated`, `executable: false`, `document: null`; `manifestDiagnostic` con los mismos casos | Rechazado por `manifestProcedure`/`manifestDiagnostic` (`allOf` de `if/then`) |
| Manifiesto ejecutable coherente (control) | `status: validated`, `executable: true`, `document` ruta y sin `blocked_by` (o `blocked_by: []`); diagnóstico igual | Aceptado |
| `private_vin_ref` no opaco (Q-05) | 17 caracteres alfanuméricos; `VIN: ` + 17 alfanuméricos; 17 alfanuméricos con espacio; cualquier texto libre | Rechazado por `unitProfile.private_vin_ref` (`oneOf` null / `^local:[a-z0-9_-]{1,16}$`) |
| `private_vin_ref` opaco (control) | `null`; `local:unit-01` | Aceptado |
| Assets con `..` o `//` (Q-08) | `schematic_2d.asset: "assets/a/../../x.svg"`; `model_3d.asset: "assets/sub/../evil.glb"`; `assets//x.svg` | Rechazado por `visualBinding2d`/`visualBinding3d` |
| Assets conformes (control) | `assets/lubrication.svg`; `assets/gt86-lubrication.glb`; `assets/sub/example.svg` | Aceptado |
| `@spec(id)` sin punto (Q-06) | `"@spec(engine)"` | Rechazado por `specRef` (`+` exige al menos un punto) |
| Campos con patrón con salto de línea final (Q-08) | `rule: "vehicle.supported_on_jack_stands == true\n"` u otro campo con patrón acabado en salto de línea | Rechazado en ECMA-262 y con `re.fullmatch`/`\Z`; el fixture de convergencia Zod↔JSON Schema lo exige en ambos |
| Fecha inválida (Q-08) | `last_reviewed: "2026-02-30"`, `accessed: "2026-13-45"` | Rechazado con `format: date` asertivo (`FormatChecker`/`format-assertion`) en ambos validadores |

**Aceptados por el esquema; el compilador debe rechazarlos con su código**

| Caso | Entrada | Código esperado |
|---|---|---|
| Token con forma de VIN en texto libre (Q-05) | 17 caracteres de `[A-HJ-NPR-Z0-9]` (mayúsculas o minúsculas) delimitados por no alfanuméricos en `origin`, `notes`, `description`, `instruction`, `hints`, `title`, nombre de clave o cualquier cadena del bundle | `E-PRIVACY` |
| Spec `verified` con fuente `partial`, `pending`, `null` o `false` (Q-04) | `source_refs` con una fuente `located` y `applies_to_unit: true` más otra con `partial`/`pending`/`null`/`false`; o solo la no aplicable | `E-SOURCE` |
| Fuente no localizada (Q-04) | `source_refs` con una fuente `status: pending`, `quarantined` o `deprecated` | `E-SOURCE` |
| Discrepancia manifiesto↔documento (Q-04) | `manifestProcedure.status: draft` y `Procedure.status: validated` (o distinto `title`/`risk`/`id`); `manifestDiagnostic` igual frente a `DiagnosticCase` | `E-MANIFEST` |
| `document` inexistente (Q-04) | `manifestProcedure.document` / `manifestDiagnostic.document` apunta a un archivo que no existe | `E-REF` |
| `support_points` fuera del namespace (Q-01) | `support_points: "@spec(wheels.nut_torque)"` si se saltara la validación de esquema; o spec `lift.support_points.*` `unverified`/no aplicable | `E-SAFETY-GATE` (namespace) / `E-SPEC-UNVERIFIED` o `E-SPEC-COND` (spec) |
| Efecto sobre estado no declarado (Q-02) | `Step.effects` o `preconditions` con un estado ausente de `states.yaml` (o sin `states.yaml`) | `E-STATE-UNDECLARED` |
| Tipo de estado o literal incompatible (Q-02) | `domainState` con `type: number`/`enum` o `values`; `check.state.equals: "done"` o `rule: "estado == 1"` sobre estado booleano (literal no booleano); `initial` no booleano; declaración alterada de S-02 | `E-STATE-TYPE` |
| Tolerancia `range` con `min > max` (Q-08) | `tolerance: { kind: range, min: 10, max: 5 }` | `E-UNIT` |
| ID duplicado | Dos specs, fuentes, estados o pasos con el mismo ID | `E-DUP` |
| `@spec` a spec `unverified` o literal crítico | `torque: 42`; `@spec` a una spec `unverified` | `E-SPEC-UNVERIFIED` |

**Control de literales booleanos (Q-02):** sobre un estado booleano, `rule: "estado == false"` y `check.state.equals: false` son literales **válidos** y el compilador debe aceptarlos; `rule: "estado == 1"` y `check.state.equals: "false"` (texto) son incompatibles → `E-STATE-TYPE`.

## 8. Política de versionado y migración

- **Versión de esquema:** cada documento de autoría lleva `schema: garage-twin/<documento>@<major>.<minor>` (`pack@0.1`, `vehicle@0.1`, `sources@0.1`, `states@0.1`; en v0.2 los cuatro pasan a `@0.2`). Cada versión de contrato tiene su archivo de esquema (`vehicle-pack.v0.1.schema.json`, `vehicle-pack.v0.2.schema.json`).
- **Versiones coexistentes:** v0.1 y v0.2 (ADR-0012) conviven; un pack declara su contrato en `schema` de `pack.yaml` (`garage-twin/vehicle-pack@0.2` ⇒ v0.2; cualquier otra ⇒ v0.1) y los cuatro documentos raíz deben usar la misma etiqueta (etiqueta divergente ⇒ `E-SCHEMA`). Los packs v0.1 conservan bundle, artefactos y `pack_hash`; no hay migración automática (sección 11.4).
- **Versión de contenido del pack:** `version` sigue `MAJOR.MINOR.PATCH` con sufijo de prepublicación opcional (`0.1.0-plan` es válido). Reglas: PATCH = correcciones sin cambio de contrato ni de significado; MINOR = nuevas specs, procedimientos o entidades compatibles; MAJOR = cambio incompatible de contrato o de significado. Un cambio de esquema (nuevo `@0.x`) requiere **ADR nuevo, archivo de esquema nuevo** (`vehicle-pack.v0.X.schema.json`), migración y fixtures; nunca se rompe compatibilidad en silencio.
- **Bundle compilado:** `pack.bundle.json` (solo lectura), `assets.manifest.json`, `search.index.json` (FTS) y `pack.hash` (SHA-256 del contenido canónico del bundle). El bundle lleva `schema_version`, `id`, `version` y `pack_hash`; la app rechaza bundles con versión mayor desconocida o con hash que no cuadre. Las sesiones guardan `pack_id`, `pack_version` y `pack_hash`: un replay solo es válido contra el mismo hash (ADR-0002, ADR-0003).
- **Migraciones:** se aplican sobre los YAML de autoría (nunca sobre el bundle ni sobre el registro de eventos de sesiones) y se recompilan; cada migración es reproducible y se prueba con los packs de fixtures. Los estados `deprecated` se conservan para el historial.
- **Calidad:** `quality.last_reviewed` y `quality.last_review_report` en `pack.yaml` registran la última revisión del Verificador; un pack `draft` no ejecuta simulación/examen aunque sus specs estén verificadas.

## 9. Fuera de alcance de v0.1

- El **procedimiento estructurado YAML del GT86** no existe todavía; el borrador Markdown [cambio-aceite-y-filtro.md](../../vehicle-packs/toyota-gt86-zn6/procedures/cambio-aceite-y-filtro.md) no es ejecutable. El [ejemplo ilustrativo](ejemplo-procedimiento-ilustrativo.yaml) es ficticio.
- El pack BRZ ya aporta `states.yaml` (22 estados; T6), `parts/`, `tools/`, `consumables/`, `assets/` y un procedimiento YAML `draft` no ejecutable; el GT86 congelado no los tiene. Las entidades `Part`, `Tool`, `Consumable`, `Procedure`, `Step`, `VisualBinding`, `DiagnosticCase` y `domainState` son el contrato v0.1 para esos archivos. No existen aún `specs/` en YAML, diagnósticos YAML ni `library/`.
- No hay **esquema formal del bundle compilado** (`pack.bundle.json`): existe el contrato conceptual del ADR-0002; el compilador (fase (b), `packages/pack-compiler`) ya produce un bundle de facto con esa forma y 5 artefactos deterministas (`pack.bundle.json`, `pack.hash`, `assets.manifest.json`, `search.index.json`, `compile.report.json`); su esquema formal documentado queda pendiente.
- No hay **registro de licencias de assets** definido (`E-LICENSE` queda reservado y documentado; la estructura concreta llegará con `assets/`).
- En la fase (a) de redacción no existía código; la fase (b) (ADR-0008) ya aporta el compilador/validador TypeScript sin Zod y las pruebas automáticas (`packages/pack-compiler`, `packages/sim-core`, `tests/`). Siguen pendientes los scripts de migración, SQLite, la UI y el esquema de la ingesta (con ADR).
- JSON Schema **no valida** las reglas semánticas: referencias cruzadas entre archivos, duplicados entre documentos, resolución `@spec`, aplicabilidad por token, gramática de acciones/parámetros, reglas de gates ni licencias. Eso corresponde al compilador.
- El **modelo detallado del caso de diagnóstico** (señales OBD, PID genéricos/específicos, pruebas, causa oculta) queda pendiente de coordinación con `obd-diagnostics`; `DiagnosticCase` v0.1 es una estructura mínima.
- Los estados de dominio `number`/`enum` quedan diferidos a una versión futura con ADR y migración; en v0.1 (y en v0.2) todos los estados son booleanos. Los efectos con valor y la bajada/retirada de soportes (`lower_vehicle`) se incorporan en el contrato v0.2 (sección 11, ADR-0012); en v0.1 `Step.effects` asigna `true`.
- El esquema no puede comparar valores (`tolerance.kind: range` con `min > max`), comprobar tipos de literales en reglas/checks ni escanear texto libre en busca de VIN: lo hacen el compilador (`E-UNIT`, `E-STATE-TYPE`, `E-PRIVACY`, `E-MANIFEST`, `E-SOURCE`) y los casos de referencia de §7.4.
- `tire` en `conditions` es declarativo y no se compara por token en v0.1; `url`/`locator` no se verifican en red (local-first); no hay firma criptográfica del bundle ni valores por defecto para tolerancias.
- Las acciones, eventos, estados de sesión y algoritmo de `sim-core` no se describen con este JSON Schema; su contrato está en el [ADR-0003](../adr/ADR-0003-motor-determinista-fail-closed.md).

## 11. Contrato v0.2 (ADR-0012): efectos con valor, `lower_vehicle` y gate «vehículo en el suelo»

El contrato v0.2 convive con v0.1 sin romperlo (ADR-0012). Un pack decide su contrato por la
etiqueta `schema` de `pack.yaml`: `garage-twin/vehicle-pack@0.2` ⇒ v0.2; cualquier otra ⇒ v0.1.
Los cuatro documentos raíz de un pack v0.2 declaran `@0.2` (`vehicle-pack`, `vehicle`, `sources`,
`states`); una etiqueta divergente respecto al manifiesto es `E-SCHEMA` en `#/schema`.
`assets/licenses.yaml` conserva `garage-twin/assets@0.1`.

### 11.1 Esquema (`docs/schemas/vehicle-pack.v0.2.schema.json`)

Cambios respecto a v0.1:
- Etiquetas `const` `@0.2` en `packDocument`, `vehicleDocument`, `sourcesDocument` y `statesDocument`.
- `actionType` añade `lower_vehicle` (decimoquinta acción de dominio; solo v0.2).
- `effect` (`$defs/effect`) es `oneOf`: `dottedId` (cadena; asigna `true`) u objeto
  `{ state: dottedId, value: boolean }` con `additionalProperties: false`.
- `Step.effects.items` referencia `#/$defs/effect` y no usa `uniqueItems` (la unicidad de estado
  por paso se valida con `E-DUP`).

### 11.2 Reglas de compilación

- **Efectos:** en v0.2 `effects[]` acepta cadena (asigna `true`) u objeto `{ state, value }`
  booleano con exactamente esas dos claves (`additionalProperties: false`). Forma inválida,
  propiedades extra o `value` no booleano ⇒ `E-STATE-TYPE` (también en el motor, P2-01); estado
  duplicado en el mismo paso ⇒ `E-DUP`; efecto con valor en un pack v0.1 ⇒ `E-STATE-TYPE` (el
  esquema v0.1 no cambia).
- **Activación de estado protegido:** en v0.2 el compilador valida todos los requisitos de
  seguridad también cuando el procedimiento está en `draft` o no es ejecutable (P1-01, opción A):
  `support_points` en `lift.support_points.*`, `tool_required` de herramienta
  `safety_equipment: true`, precondiciones no vacías y estado inactivo (no se reactiva un estado
  ya activo). Incumplimiento ⇒ `E-SAFETY-GATE`. El requisito de procedimiento `validated` y
  `executable: true` se exige en la ejecución (`sim-core`, §11.3) y para la promoción; en v0.1 se
  sigue exigiendo también en la compilación.
- **Desactivación de estado protegido:** exige `action_type: lower_vehicle`,
  `parameters.support_points` del namespace `lift.support_points.*` (spec `verified` y aplicable)
  **coincidente con el de la activación vigente**, check `tool_required` de herramienta
  `safety_equipment: true`, precondiciones no vacías que incluyan el propio estado protegido, y que
  el estado esté activo. Igual que la activación, en v0.2 se valida con independencia del estado
  del procedimiento (también en `draft`); `validated` y `executable: true` se exigen al ejecutar y
  al promover. Incumplimiento ⇒ `E-SAFETY-GATE`.
- **Fases (recorrido lineal de pasos por estado protegido, desde `initial`):**
  - activo ⇒ todos los pasos exigen la precondición del estado protegido y se prohíben gates
    `== false` sobre él (el propio paso de desactivación exige la precondición por la regla anterior);
  - inactivo ⇒ se prohíben la precondición del estado protegido y los gates `== true` sobre él;
  - tras la primera desactivación y hasta una nueva activación ⇒ todos los pasos exigen un gate
    negativo efectivo: `safety_gate "<estado> == false"` o check `state` con `equals: false`;
  - no se exige que el procedimiento termine con el estado desactivado; si termina activo,
    `start_engine` resulta imposible.
- **`start_engine`:** todo paso `start_engine` en v0.2 exige un gate negativo efectivo sobre
  `vehicle.supported_on_jack_stands` (`safety_gate "vehicle.supported_on_jack_stands == false"` o
  check `state` `equals: false`), prohíbe exigir su precondición y prohíbe gates `== true` sobre
  él; si el estado no está declarado en `states.yaml` ⇒ `E-STATE-UNDECLARED` + `E-SAFETY-GATE`.
- **Códigos:** no se añaden códigos nuevos. Las violaciones anteriores se reportan con
  `E-SCHEMA`, `E-DUP`, `E-STATE-TYPE`, `E-SAFETY-GATE` y `E-STATE-UNDECLARED`, con mensaje, ruta,
  línea y pista accionables.

### 11.3 Motor (`sim-core`)

- Admite bundles `schema_version` `"0.1"` y `"0.2"`; otra versión ⇒ rechazo `bundle_invalid`.
- **Sesión y ejecución:** `start_session` se rechaza (`action_not_accepted`) si el pack no está
  `validated`, o si el procedimiento no está `validated` o la entrada del manifiesto no tiene
  `executable: true` (P1-01, opción A). Un bundle v0.2 `draft` compila con validación completa de
  seguridad pero no es ejecutable.
- Prohibición incondicional: `start_engine` con `vehicle.supported_on_jack_stands` activo ⇒
  `SafetyBlocked` `E-SAFETY-GATE`, regla `vehicle.supported_on_jack_stands == false`, sin efectos y
  antes de evaluar gates y precondiciones.
- Guardas en ejecución de la activación y la desactivación (mismos requisitos que en compilación);
  si falta algo, `SafetyBlocked` `E-SAFETY-GATE` con lista `missing`. Solo se activa un estado
  protegido inactivo y solo se desactiva uno activo: una reactivación `true → true` o una
  desactivación de un estado inactivo bloquea con `E-SAFETY-GATE` (P2-02).
- Efecto con forma inválida (incluido objeto con propiedades extra), valores contradictorios o
  efecto `{ state, value }` en bundle `0.1` ⇒ `SafetyBlocked` `E-STATE-TYPE` (P2-01); estado no
  declarado ⇒ `E-STATE-UNDECLARED`.
- `safety_gate` con literal `false` es efectivo: bloquea con `safety_gate_failed` si el estado es
  `true` (también en `final_checks`).

### 11.4 Compatibilidad y migración

- Los packs v0.1 conservan bundle, artefactos y `pack_hash` sin cambios; el compilador elige v0.1
  salvo que `pack.yaml` declare `@0.2`.
- En v0.2, `pack.bundle.json` y `compile.report.json` llevan `schema_version: "0.2"`;
  `assets.manifest.json` y `search.index.json` mantienen `"0.1"`. `pack_hash` se calcula igual
  (SHA-256 canónico sin `pack_hash`).
- Migración de un pack: etiquetas `@0.2` en los cuatro documentos raíz; efecto de activación
  `{ state: ..., value: true }` en el paso de soportes; paso nuevo `action_type: lower_vehicle` con
  efecto `{ state: vehicle.supported_on_jack_stands, value: false }`; en los pasos posteriores,
  sustituir la precondición protegida por el gate `vehicle.supported_on_jack_stands == false`.
  Cualquier punto omitido produce un error accionable del compilador.
- **Requisito de ejecución (v0.2, P3-02):** modelar y compilar efectos y fases sobre estados
  protegidos en `draft`/no ejecutable está permitido con validación completa (P1-01, opción A);
  para que `sim-core` inicie una sesión y aplique efectos sobre estados protegidos, el pack y el
  procedimiento deben estar `validated` y la entrada del manifiesto tener `executable: true`. La
  migración §9 conservó `draft` y `executable: false`; la promoción a `validated`/`executable: true` del pack BRZ se ejecutó el 2026-12-15 tras el veredicto separado favorable de QA (`pack_hash 37ce3352…`), verificación de cierre de QA **PASS** el 2026-12-15 (§1.3.7 cerrada; `33c1254e…`).
- Los consumidores del bundle deben comprobar `schema_version` y aceptar efectos como cadena u
  objeto en v0.2; los `visual_bindings` 2D no cambian.

## 10. Referencias

- [03-arquitectura.md](../03-arquitectura.md) — modelo de dominio (§4), Vehicle Pack y compilador (§5), visores (§6), diagnóstico (§7), estructura del monorepo (§9).
- [07-calidad-seguridad-legal.md](../07-calidad-seguridad-legal.md) — invariantes S-01…S-12 y flujo de verificación.
- [ADR-0002 · Formato y versionado del Vehicle Pack](../adr/ADR-0002-formato-y-versionado-del-vehicle-pack.md)
- [ADR-0003 · Motor determinista, event-sourced, puro y fail-closed](../adr/ADR-0003-motor-determinista-fail-closed.md)
- [ADR-0004 · Visor 2D obligatorio y 3D progresivo por bindings](../adr/ADR-0004-visores-2d-3d-y-bindings.md)
- [ADR-0012 · Contrato v0.2: bajada/retirada de soportes y gate de arranque en el suelo](../adr/ADR-0012-contrato-v0-2-bajada-retirada-soportes-y-gate-arranque-suelo.md)
- [Informe del Verificador · revisión G0 de 2026-12-15](../reviews/2026-12-15-g0-revision-om18092s.md) — P2-1 (reserva de aplicabilidad), P2-2 (`conditions`), P3-5 (gate S-02 y estado de soporte).
- [Informe del Verificador · revisión del esquema v0.1 y de los ADR-0001…ADR-0006 (2026-12-15)](../reviews/2026-12-15-esquema-v0.1-adr-revision.md) — hallazgos Q-01…Q-08; enmienda de 2026-12-15 y casos de referencia de §7.4.
- [06-documentacion-gt86.md](../06-documentacion-gt86.md) y los archivos del pack [pack.yaml](../../vehicle-packs/toyota-gt86-zn6/pack.yaml), [vehicle.yaml](../../vehicle-packs/toyota-gt86-zn6/vehicle.yaml), [sources.yaml](../../vehicle-packs/toyota-gt86-zn6/sources.yaml).
