# ADR-0002 · Formato, contrato de especificaciones y versionado del Vehicle Pack

- **Estado:** Aceptada — 2026-12-15; implementación pendiente.
- **Enmienda 2026-12-15 (revisión QA Q-01, Q-02, Q-04, Q-05, Q-08):** namespace reservado `lift.support_points.*` para la spec de puntos de soporte; `E-SOURCE` exige que **todas** las fuentes de una spec `verified` estén `located` y con `applies_to_unit: true`; manifiesto `validated`/`executable: true` sin `blocked_by` y con `document` texto no vacío (esquema) y nuevo código `E-MANIFEST` para la coherencia manifiesto↔documento; nuevo código `E-PRIVACY` (escaneo de tokens con forma de VIN en todas las cadenas); `tolerance.kind: range` con `min > max` → `E-UNIT`; en v0.1 los estados de dominio son solo booleanos. Informe: [revisión del esquema v0.1 y ADR-0001…0006](../reviews/2026-12-15-esquema-v0.1-adr-revision.md).
- **Fecha:** 2026-12-15
- **Ámbito:** `vehicle-packs/`, `packages/pack-compiler`, `docs/schemas/`.
- **Documentos de referencia:** [03-arquitectura.md](../03-arquitectura.md) §4 y §5; [07-calidad-seguridad-legal.md](../07-calidad-seguridad-legal.md); [docs/schemas/README.md](../schemas/README.md); [vehicle-pack.v0.1.schema.json](../schemas/vehicle-pack.v0.1.schema.json); [informe QA G0](../reviews/2026-12-15-g0-revision-om18092s.md); [revisión QA del esquema v0.1 y ADR-0001…0006](../reviews/2026-12-15-esquema-v0.1-adr-revision.md) (Q-01…Q-05, Q-08); [ADR-0003](ADR-0003-motor-determinista-fail-closed.md).

## Contexto

- El contenido del GT86 es **dato, no código**, y vive en un Vehicle Pack versionado que el motor interpreta. En la Fase 0 solo existen [pack.yaml](../../vehicle-packs/toyota-gt86-zn6/pack.yaml), [vehicle.yaml](../../vehicle-packs/toyota-gt86-zn6/vehicle.yaml), [sources.yaml](../../vehicle-packs/toyota-gt86-zn6/sources.yaml) y borradores Markdown; el compilador todavía no existe.
- El pack actual tiene 17 entradas en `candidate_specs`: 9 `verified` con `conditions` y reserva de aplicabilidad P2-1 (OM18092S como mejor edición oficial localizada, sin confirmación oficial para el MY2019) y 8 `unverified` (pares, capacidad en seco y números de pieza solo con pistas no aplicables). El informe del Verificador de 2026-12-15 dejó P2-2: las `candidate_specs` no declaraban `conditions`; el pack ya las incorpora y este ADR fija el formato v0.1 que las valida.
- El borrador de procedimiento [cambio-aceite-y-filtro.md](../../vehicle-packs/toyota-gt86-zn6/procedures/cambio-aceite-y-filtro.md) sigue `draft`, `executable: false`, bloqueado por pares, piezas, herramientas/SST, puntos de soporte con soportes de gato y secuencia; el gate S-02 (P3-5) no está implementado.

## Decisión

### 1. Autoría en YAML/Markdown y compilación a bundle JSON de solo lectura

- **Autoría:** archivos YAML y Markdown versionados en `vehicle-packs/<pack-id>/`: manifiesto `pack.yaml`, identidad y plantilla de unidad `vehicle.yaml`, registro de fuentes `sources.yaml` y, cuando el compilador fije el esquema, `parts/`, `tools/`, `specs/`, `procedures/`, `diagnostics/`, `states.yaml`, `assets/` y `library/` ([03-arquitectura.md](../03-arquitectura.md) §5.1). Los datos personales (VIN, matrícula, fotos, capturas reales) nunca entran en el pack.
- **Compilación:** `pack-compiler` valida forma (JSON Schema/Zod), referencias, unidades, estados, fuentes, bindings y licencias, resuelve especificaciones y produce artefactos de **solo lectura** para la app:
  - `pack.bundle.json`: datos resueltos y validados (`id`, `version`, `schema_version`, `status`, `vehicle`, `unit_profile`, `specs`, `sources`, `parts`, `tools`, `consumables`, `procedures`, `diagnostics`, `states`, `quality`, trazas de resolución);
  - `assets.manifest.json`: assets referenciados con su origen y licencia;
  - `search.index.json`: índice de búsqueda (FTS) sobre títulos, resúmenes, pasos y fichas;
  - `pack.hash`: SHA-256 del contenido canónico del bundle (UTF-8, serialización canónica determinista, claves ordenadas, sin ambigüedad de formato numérico). El mismo pack produce el mismo hash; cualquier cambio de contenido cambia el hash.
- La app consume solo el bundle. El modo autor puede inspeccionar errores del compilador, pero **no ejecutar** sesiones con datos no verificados (S-04). El compilador nunca escribe en el pack ni en las sesiones.

### 2. Versionado del pack, del esquema y migraciones

- **Versión de esquema:** cada documento de autoría declara `schema: garage-twin/<documento>@<major>.<minor>`. En v0.1: `garage-twin/vehicle-pack@0.1`, `garage-twin/vehicle@0.1`, `garage-twin/sources@0.1`; el futuro catálogo de estados usará `garage-twin/states@0.1`. El esquema v0.1 fija esas etiquetas con `const`. El bundle lleva `schema_version: "0.1"`.
- **Versión de contenido:** `version` en `pack.yaml` sigue `MAJOR.MINOR.PATCH` con sufijo de prepublicación opcional (`0.1.0-plan` es válido). Reglas: **PATCH** = correcciones sin cambio de contrato ni de significado; **MINOR** = nuevas specs, procedimientos o entidades compatibles; **MAJOR** = cambio incompatible de contrato o de significado.
- **Cambio de esquema:** exige ADR nuevo (o enmienda de este), archivo de esquema nuevo `docs/schemas/vehicle-pack.v0.X.schema.json`, migración reproducible de los YAML de autoría y fixtures válidos/inválidos. Nunca se rompe compatibilidad en silencio.
- **Compatibilidad en la app:** la app rechaza bundles con `schema_version` cuyo MAJOR no conozca o cuyo MINOR sea superior al soportado, o cuyo `pack_hash` no cuadre (fail-closed). Las sesiones guardan `pack_id`, `pack_version` y `pack_hash`; el replay solo es válido contra el mismo `pack_hash`.
- **Migraciones:** se aplican sobre los YAML de autoría y se recompila; nunca se mutan el bundle ni el registro de eventos de una sesión. Los datos `deprecated` se conservan para el historial.
- **Estados:** `pack.status` ∈ `draft | review | validated | deprecated`; procedimiento y diagnóstico ∈ `planned | draft | review | validated | deprecated`. El esquema exige que `executable: true` implique `status: validated`, y que una entrada `status: validated` (o `executable: true`) de `manifestProcedure`/`manifestDiagnostic` tenga `document` como texto no vacío (no `null`) y `blocked_by` ausente o vacío. Solo un pack `validated` con procedimiento `validated` y `executable: true` puede iniciar simulación/examen; en el pack actual `status: draft`, procedimiento `draft` y `executable: false` se mantiene no ejecutable.

### 3. Contrato `Spec` y formato de `conditions` para el esquema v0.1

**`Spec`** (tabla §4.1 de [03-arquitectura.md](../03-arquitectura.md)): `id`, `label`, `value` (número o texto), `unit`, `tolerance?`, `conditions`, `source_refs[]`, `status` ∈ `verified | unverified | quarantine | deprecated`. En v0.1 se conservan además `origin` (trazabilidad textual de la localización) y `reason_not_usable` (motivo por el que una spec no verificada no se usa en simulación). El estado de verificación es el de §4.2: solo `verified` es utilizable, y solo si además aplica a la unidad.

**Formato de `conditions` v0.1 (decisión explícita):**

```yaml
conditions:
  year: "texto"           # obligatorio
  market: "texto"         # obligatorio
  transmission: "texto"   # obligatorio
  engine: "texto"         # obligatorio
  applies_to_unit: true   # opcional, booleano
  tire: "texto"           # opcional
  reservation: "texto"    # opcional
  note: "texto"           # opcional
```

- Objeto con `additionalProperties: false`; `year`, `market`, `transmission` y `engine` son **obligatorias y de tipo texto**; `applies_to_unit` (booleano), `tire`, `reservation` y `note` (texto) son opcionales. Este formato **valida las 17 specs actuales del pack sin editarlas** (todas tienen los cuatro textos, `applies_to_unit` y `reservation` o `note`; `wheels.tire_pressure_cold` añade `tire`).
- **`reservation`** recoge la reserva de aplicabilidad P2-1 del informe QA de 2026-12-15 (OM18092S es la mejor edición oficial localizada, sin confirmación oficial de aplicabilidad al MY2019). Está en las 9 specs `verified` y debe permanecer visible en la UI y en los informes; si aparece una edición española posterior o una fuente oficial que contradiga la aplicabilidad, se revisa y se marca `deprecated` o se actualiza la condición.
- **`note`** recoge la no aplicabilidad de las pistas (`applies_to_unit: false`, p. ej. pista no oficial de EE. UU. o catálogo de otro año/transmisión). Está en las 8 specs `unverified`.
- **`tire`** es declarativo en v0.1 (no se compara automáticamente por token); el Verificador lo revisa.
- **Regla determinista de aplicabilidad v0.1** (detallada en [docs/schemas/README.md](../schemas/README.md) §5.1): una spec aplica a la unidad de la sesión solo si (1) `status == verified`; (2) `applies_to_unit === true`; (3) el `unit_profile_snapshot` tiene `year`, `market`, `transmission` y `engine_code` informados (si falta alguno → bloqueo `E-UNIT`, S-05); y (4) cada valor de la unidad aparece como **token completo** en el texto del campo correspondiente: año decimal en `year`, mercado en `market`, código de transmisión en `transmission`, código de motor en `engine`. Cualquier duda o falta de coincidencia bloquea (`E-SPEC-COND`), nunca se asume.
- **Consecuencias para el pack actual:** con `unit_profile.engine_code: null` (pendiente de confirmar), las 9 specs `verified` no se resuelven en sesión hasta informar el código de motor confirmado; es la consecuencia fail-closed de S-05 y queda reportado como pendiente. Las 9 specs comunes incluyen el token `6MT` además de `6AT`, por lo que habilitan datos comunes también para 6MT sin extrapolar lo específico de 6AT; una unidad de año 2020 no coincide y se bloquea. Limitación conocida: la coincidencia por token depende de la convención de autoría; v0.2 debería introducir condiciones estructuradas (listas de valores) con ADR y migración.
- **`tolerance`:** explícita y opcional en la spec (`symmetric` ± valor, o `range` [min, max], con `unit` opcional). En `kind: range` el compilador exige `min <= max`; si `min > max` → `E-UNIT` (el JSON Schema no compara valores). Una comprobación de medición que necesite tolerancia y no la tenga se bloquea (`MissingVerifiedSpec`, detalle `tolerance_missing`); "sin dato" nunca es "dentro de rango" (S-07).
- **`source_refs`:** lista de IDs de fuente. Una spec `verified` necesita al menos una fuente registrada con edición, mercado y localización/URL, y **todas** las fuentes de su `source_refs` deben tener `status: located` y `applies_to_unit: true`; una fuente con `applies_to_unit` `false`, `"partial"`, `"pending"` o `null` no puede respaldar una spec `verified` (puede citarse en `origin`/notas de una `unverified`). Si falta → `E-SOURCE`. Si hay fuentes aplicables en conflicto sin resolver → la spec pasa a `quarantine` y el paso se bloquea (S-06). Si hay varias aplicables, se usa la de edición más específica y se guarda el rastro.

### 4. `candidate_specs`: por qué se mantiene el nombre y cómo se mapea a `Spec`

- En `vehicle.yaml` v0.1 las specs se siguen llamando **`candidate_specs`**: es el área de autoría del Archivista (extraer → `unverified` → contraste y aplicabilidad → revisión del Verificador → `verified`), el pack actual ya usa ese nombre y renombrarlo rompería los archivos y la documentación sin aportar nada al motor. El nombre no implica que todas sean candidatas sin verificar: el estado lo da `status`.
- **Mapeo al bundle:** el compilador promueve cada entrada de `candidate_specs` 1:1 a un elemento `specs[]` conforme a `$defs/Spec` (`id`, `label`, `value`, `unit`, `tolerance?`, `conditions`, `source_refs`, `status`, conservando `origin` y `reason_not_usable` como traza de autoría). En autoría, `origin` es obligatorio (`$defs/candidateSpec`); en el bundle `Spec` es opcional. IDs duplicados → `E-DUP`; `source_refs` no resolubles → `E-REF`; `@spec(id)` se resuelve contra `specs[]`. Si en el futuro se crea `specs/`, sus entradas se compilan al mismo `specs[]` y comparten el espacio de IDs.

### 5. `quality`: última revisión y bloqueos

- `pack.yaml` declara `quality`: `source_policy`, `review_required_by`, `last_reviewed` (fecha ISO `YYYY-MM-DD` o `null`), `last_review_report` (ruta `docs/reviews/<archivo>.md` o `null`) y `open_blockers[]`. En el pack actual: `last_reviewed: 2026-12-15`, `last_review_report: docs/reviews/2026-12-15-g0-revision-om18092s.md`, 7 bloqueos abiertos; el dictamen G0 es PARTIAL.
- `last_reviewed` y `last_review_report` no sustituyen a `status`: un pack `draft` sigue sin ejecutar simulación/examen aunque tenga revisión registrada. Una revisión posterior debe actualizar ambos campos y el informe enlazado.

### 6. Resolución de `@spec(id)` y errores del compilador

- Las referencias `@spec(id)` (patrón `^@spec\([a-z][a-z0-9_-]*(\.[a-z0-9][a-z0-9_-]*)+\)$`) se resuelven en compilación y en sesión según `status` y aplicabilidad a la unidad; la UI muestra valor, unidad, tolerancia, condiciones y fuente. Parámetros críticos por acción en v0.1: `torque` → `torque`; `fill`/`drain` → `volume` cuando el paso declara cantidad; `measure` → `spec`; pasos con efecto sobre un estado protegido → `support_points`. Un literal numérico en un parámetro crítico sin `@spec(...)` es `E-SPEC-UNVERIFIED`.
- **Namespace reservado `lift.support_points.*` (enmienda QA Q-01):** los IDs de spec que empiezan por `lift.support_points.` están reservados a puntos de soporte del vehículo (S-02, ADR-0003 §7). El parámetro `support_points` de un paso que activa un estado protegido debe ser `@spec(lift.support_points.<…>)` (patrón del esquema `$defs/supportPointsRef`) y la spec debe ser `verified` y aplicable a la unidad; cualquier otro id (p. ej. `@spec(wheels.nut_torque)`) es `E-SAFETY-GATE` en compilación y bloqueo en sesión, y el esquema rechaza el valor.
- **Coherencia manifiesto↔documento (`E-MANIFEST`):** el compilador compara cada entrada de `procedures[]`/`diagnostics[]` en `pack.yaml` (`id`, `title`, `status`, `risk`, y `document` existente) con el documento estructurado correspondiente (`Procedure`/`DiagnosticCase`); cualquier discrepancia en `id`, `title`, `status` o `risk` es `E-MANIFEST` (error). Un `document` inexistente sigue siendo `E-REF`; una entrada `validated` o `executable: true` con `document: null` o `blocked_by` no vacío la rechaza ya el esquema.
- **Privacidad (`E-PRIVACY`):** el compilador escanea **todas las cadenas** de todos los documentos de autoría y del bundle (claves y valores: títulos, notas, `origin`, `description`, `instruction`, `hints`, etc.) buscando tokens con forma de VIN: secuencia de 17 caracteres del alfabeto VIN `[A-HJ-NPR-Z0-9]` (insensible a mayúsculas/minúsculas) delimitada por caracteres no alfanuméricos o por inicio/fin de cadena. Cualquier coincidencia → `E-PRIVACY` (error, pack no ejecutable). Se relaciona con S-11 (ADR-0003) y con `private_vin_ref`, que en el esquema solo admite `null` o una referencia opaca `local:<id>` (`^local:[a-z0-9_-]{1,16}$`).
- Los códigos y su efecto (compilación, aviso o bloqueo en sesión) están en la tabla de reglas del compilador de [docs/schemas/README.md](../schemas/README.md) §7: `E-REF`, `E-DUP`, `E-SPEC-UNVERIFIED`, `E-SPEC-COND`, `E-UNIT` (incluida `tolerance.kind: range` con `min > max`), `E-SAFETY-GATE`, `E-SOURCE`, `E-VISUAL-2D`, `E-VISUAL-3D` (aviso en modo 2D; error si el 3D está activo), `E-LICENSE`, `E-MANIFEST`, `E-PRIVACY` y los nuevos `E-STATE-UNDECLARED` y `E-STATE-TYPE` definidos en el ADR-0003. Este ADR no duplica la tabla: la remite como contrato normativo.

## Alternativas consideradas

- **Un único YAML monolítico:** descartado; tres documentos con propietario y ciclo de revisión claros (manifiesto, vehículo/unidad/specs, fuentes) facilitan el diff y la auditoría.
- **`conditions` como cadena libre:** descartado; no se puede validar presencia de año/mercado/transmisión/motor.
- **`conditions` con listas estructuradas en v0.1:** sería más robusto para el motor, pero obligaría a reescribir las 17 specs actuales (fuera del alcance de este trabajo, que no edita el pack). Se pospone a v0.2 con ADR y migración; en v0.1 se usa texto obligatorio + coincidencia por token fail-closed.
- **Renombrar `candidate_specs` a `specs` en `vehicle.yaml`:** rompe el pack actual y mezcla autoría con bundle; se mantiene el nombre y se mapea a `Spec` en `specs[]`.
- **Compilar directamente a SQLite como fuente de verdad:** el bundle JSON con hash y el índice FTS separado son inspeccionables y reproducibles; SQLite queda para sesiones, mediciones, ajustes y búsqueda local.
- **Versionar solo por fecha o nombre de archivo:** no reproducible; se usa `schema` + `version` + `pack.hash`.
- **Aceptar specs `unverified` en simulación:** viola S-01 y S-04; descartado.

## Consecuencias

**Positivas**

- El pack actual valida sin cambios en el esquema v0.1; `conditions`, la reserva P2-1 y la no aplicabilidad de pistas quedan representadas y auditables.
- Bundle inmutable, hash reproducible y replay ligado a un pack exacto.
- Reglas de compatibilidad y migración explícitas antes de escribir código.

**Negativas y riesgos**

- La coincidencia por token es sensible a la redacción de `conditions`; se mitiga con la convención documentada, revisión QA y paso a condiciones estructuradas en v0.2.
- La canonicalización exacta del hash debe especificarse y probarse con vectores al implementar el compilador.
- Con `engine_code: null` en el perfil de unidad, las specs verificadas quedan bloqueadas en sesión hasta confirmar el dato (fail-closed deseado, pero requiere gestión del Archivista/Mavis).
- El compilador debe mantener su tabla de códigos sincronizada con la documentación; los cambios de código son cambios de contrato (ADR).

## Reglas verificables

1. Los tres YAML actuales (y todo pack nuevo) validan contra [vehicle-pack.v0.1.schema.json](../schemas/vehicle-pack.v0.1.schema.json) con detección de claves duplicadas; un pack inválido falla con errores accionables (código, archivo, ruta, causa y corrección).
2. El compilador produce `pack.bundle.json`, `assets.manifest.json`, `search.index.json` y `pack.hash` de forma determinista: mismo pack ⇒ mismo hash; el bundle es de solo lectura para la app.
3. La etiqueta `schema` de cada documento coincide con la versión del esquema; `version` cumple el patrón; `executable: true` implica `status: validated`, y `status: validated` implica `document` no nulo y `blocked_by` vacío (comprobado por esquema y compilador).
4. Un pack `draft` o un procedimiento no validado no inician sesión de simulación/examen (S-04).
5. Toda spec `verified` usada en paso crítico tiene `conditions` completas, `applies_to_unit: true`, y **todas** las fuentes de su `source_refs` están registradas, `located`, con edición, mercado y localización/URL, y con `applies_to_unit: true`; si no, se emite `E-SPEC-*` o `E-SOURCE` y el paso no es ejecutable.
6. `quality.last_reviewed` es una fecha ISO o `null`; `quality.last_review_report` es una ruta `docs/reviews/*.md` existente o `null`.
7. Toda sesión guarda `pack_id`, `pack_version`, `pack_hash` y `unit_profile_snapshot`; un replay con el mismo bundle y las mismas acciones produce el mismo estado e informe.
8. Cualquier cambio de esquema o de código `E-*` requiere ADR, archivo de esquema nuevo, migración y fixtures; un cambio sin ellos falla la revisión.
9. El compilador emite `E-MANIFEST` si `id`, `title`, `status` o `risk` de una entrada de `procedures[]`/`diagnostics[]` en `pack.yaml` no coincide con el documento estructurado (`Procedure`/`DiagnosticCase`) referenciado por `document`; un `document` inexistente es `E-REF`.
10. El compilador escanea todas las cadenas (claves y valores) de los documentos de autoría y del bundle y emite `E-PRIVACY` (error) ante cualquier token de 17 caracteres `[A-HJ-NPR-Z0-9]` (insensible a mayúsculas) delimitado por caracteres no alfanuméricos o por inicio/fin de cadena; `private_vin_ref` solo admite `null` o `^local:[a-z0-9_-]{1,16}$`.
11. El parámetro `support_points` de un paso que activa un estado protegido es `@spec(lift.support_points.<…>)` con spec `verified` y aplicable; cualquier otro id → `E-SAFETY-GATE`. `tolerance.kind: range` con `min > max` → `E-UNIT`.

## Referencias

- [03-arquitectura.md](../03-arquitectura.md) §4 (modelo de dominio, estados, acciones), §5 (Vehicle Pack, reglas de validación, resolución de specs), §12.
- [07-calidad-seguridad-legal.md](../07-calidad-seguridad-legal.md) §3 (S-01…S-12), §5 (flujo de verificación).
- [docs/schemas/README.md](../schemas/README.md) — guía del esquema, semántica de `conditions`, resolución `@spec`, reglas del compilador, versionado y fuera de alcance.
- [vehicle-pack.v0.1.schema.json](../schemas/vehicle-pack.v0.1.schema.json) — contrato normativo v0.1.
- [2026-12-15-g0-revision-om18092s.md](../reviews/2026-12-15-g0-revision-om18092s.md) — P2-1, P2-2, P3-5.
- [2026-12-15-esquema-v0.1-adr-revision.md](../reviews/2026-12-15-esquema-v0.1-adr-revision.md) — revisión QA del esquema v0.1 y de los ADR-0001…ADR-0006 (Q-01…Q-05, Q-08); enmienda de 2026-12-15.
- [pack.yaml](../../vehicle-packs/toyota-gt86-zn6/pack.yaml), [vehicle.yaml](../../vehicle-packs/toyota-gt86-zn6/vehicle.yaml), [sources.yaml](../../vehicle-packs/toyota-gt86-zn6/sources.yaml), [cambio-aceite-y-filtro.md](../../vehicle-packs/toyota-gt86-zn6/procedures/cambio-aceite-y-filtro.md).
- [ADR-0003 · Motor determinista, event-sourced, puro y fail-closed](ADR-0003-motor-determinista-fail-closed.md).
