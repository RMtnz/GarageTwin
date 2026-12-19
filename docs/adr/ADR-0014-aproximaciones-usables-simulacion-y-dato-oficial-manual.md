# ADR-0014 · Aproximaciones usables en simulación (datos de identificación) y sustitución manual por dato oficial

- **Estado:** Propuesta formalizada por el Arquitecto del Simulador el 2026-12-17 sobre una **decisión de fondo ya tomada por el usuario** (2026-12-17, textual: «Aunque las aproximaciones queden como no verificadas, deben ser lo más fiel a la realidad posible, y deben usarse en el simulador y en el programa final a expensas de tener dato oficial, que podrá ser introducido manualmente en un futuro. NO nos equivoquemos, el simulador debe salir, no puede ser que piezas sean bloqueantes en lugar de hacerlas»). **Implementada en el núcleo el 2026-12-17** (esquemas v0.1 y v0.2 y sus copias operativas, compilador, motor y pruebas: T-1, T-2 y T-4 completas; T-3 parcial —`E-SPEC-APPROX` y proyección de catálogo hechas, `overrides_digest` pendiente con T-7—). **Verificada por el Verificador el 2026-12-17** en el informe [2026-12-17-verificacion-aplicacion-dictamen-y-cierre-g0-gt86.md](../reviews/2026-12-17-verificacion-aplicacion-dictamen-y-cierre-g0-gt86.md) (SHA-256 `c39a30f3…`): PASS del área «Aproximaciones de piezas OEM» y del área «Núcleo de ADR-0014» (§4, §5 y §8), sobre la base del informe [2026-12-17-reevaluacion-g0-gt86-biblioteca-techdoc.md](../reviews/2026-12-17-reevaluacion-g0-gt86-biblioteca-techdoc.md) (SHA-256 `94dd7a74…`). **Aplicada en el pack GT86 el 2026-12-17 (T-5):** las cuatro piezas OEM declaran el bloque `approximation` completo, siguen `unverified`, están fuera de `blocked_by` y llevan la cautela nueva en pack, README y procedimiento. **Verificada de nuevo por el Verificador el 2026-12-17** en el informe [2026-12-17-verificacion-final-cierre-g0-gt86.md](../reviews/2026-12-17-verificacion-final-cierre-g0-gt86.md) (SHA-256 `443e2f33485b881940cf79b8310a9f1302f61b25ecd5f212b4343d4923635a25`, comprobado por el Arquitecto): T-6 **implementada** (chip, cautela, anexo de export, checklist como referencia orientativa y pruebas) con la desviación P2-05 —cautela del panel de catálogo plegada por defecto—, **corregida después** por el Diseñador (panel no plegable y prueba de UI en verde; pendiente de re-auditoría de QA); **dictamen favorable sobre el matiz de S-04 (P-1)** con condición de redacción en `docs/07-calidad-seguridad-legal.md` §3 (P3-10), que corresponde a Mavis y **no se declara cerrada en esta ADR**. **Pendiente:** almacén local de overrides y `overrides_digest` (T-7 y T-3, trabajo futuro), integración documental de Mavis (T-9, en curso) y re-auditoría de QA de la corrección de P2-05. Los cambios son aditivos y no alteran ningún `pack_hash` vigente. Matiza —sin derogarlas— las reglas 1 y 2 de [AGENTS.md](../../AGENTS.md), la invariante S-01 y el alcance de S-04 de [07-calidad-seguridad-legal.md](../07-calidad-seguridad-legal.md) y la regla R-1 de [ADR-0013](ADR-0013-reactivacion-pack-gt86-biblioteca-techdoc.md) §4; **deroga en lo necesario** el último punto de ADR-0013 §2 («Piezas OEM sin fuente verificable … nunca son usables en simulación, examen, checklist ni taller real»), que queda sustituido por el régimen de §1 de esta ADR.
- **Fecha:** 2026-12-17
- **Decisores:** usuario (propietario del proyecto): política de aproximaciones usables y vía de dato oficial manual; Mavis: visión, plan e integración documental; Arquitecto del Simulador (`sim-core-architect`): contrato de dominio, compilador, motor y pruebas; Archivista de Vehicle Packs (`gt86-archivist`): ejecución en `vehicle-packs/`; Diseñador de Taller 3D (`workshop-ux-3d`): presentación y export; Verificador de Seguridad y Calidad (`qa-safety-verifier`): auditoría independiente, sin editar el entregable.
- **Ámbito:** contrato de dominio (esquemas JSON v0.1 y v0.2 y sus equivalentes embebidos `packages/pack-compiler/src/schema-v01.ts` y `schema-v02.ts`), `packages/pack-compiler` (validación semántica e informe de compilación), `packages/sim-core` (plan de sesión, resolución de specs y eventos), `apps/desktop` y `packages/viewer-2d` (presentación y export), `vehicle-packs/toyota-gt86-zn6/` (declaración de aproximaciones) y documentación asociada. **No afecta** al contenido de `vehicle-packs/subaru-brz-zc6-2020/`, que sigue `validated` / `executable: true` con `pack_hash 37ce3352…`, ni a los valores de seguridad de ningún pack.
- **Documentos de referencia:** [AGENTS.md](../../AGENTS.md) reglas 1, 2, 3, 5, 6, 7, 8 y 9; [ADR-0002](ADR-0002-formato-y-versionado-del-vehicle-pack.md); [ADR-0003](ADR-0003-motor-determinista-fail-closed.md); [ADR-0009](ADR-0009-excepcion-fuente-usuario-app-t3portal-gt86.md); [ADR-0012](ADR-0012-contrato-v0-2-bajada-retirada-soportes-y-gate-arranque-suelo.md); [ADR-0013](ADR-0013-reactivacion-pack-gt86-biblioteca-techdoc.md) §2, §3, §4, §6 y §6.1; [informe de reevaluación de G0-GT86](../reviews/2026-12-17-reevaluacion-g0-gt86-biblioteca-techdoc.md) (SHA-256 `94dd7a74…`); [verificación de la aplicación del dictamen y cierre de G0-GT86](../reviews/2026-12-17-verificacion-aplicacion-dictamen-y-cierre-g0-gt86.md) (SHA-256 `c39a30f3…`); [verificación final de cierre de G0-GT86](../reviews/2026-12-17-verificacion-final-cierre-g0-gt86.md) (SHA-256 `443e2f33…`); [03-arquitectura.md](../03-arquitectura.md) §1, §4.2 y §13; [07-calidad-seguridad-legal.md](../07-calidad-seguridad-legal.md) §1, §3 y §5; [docs/schemas/README.md](../schemas/README.md) §4.2, §5, §7.1 y §7.3; `docs/schemas/vehicle-pack.v0.1.schema.json` y `vehicle-pack.v0.2.schema.json`; `packages/pack-compiler/src/{types,units,semantics,schema-v01,schema-v02}.ts`; `packages/sim-core/src/{types,engine,report}.ts`; `apps/desktop/src/report-export.ts`; `vehicle-packs/toyota-gt86-zn6/` (`pack.yaml`, `vehicle.yaml`, `sources.yaml`, `README.md`, `procedures/cambio-aceite-y-filtro.md`).

## Contexto

### Hechos verificados (H)

- **H-1 · Estado actual de las cuatro specs de piezas OEM del GT86.** En `vehicle-packs/toyota-gt86-zn6/vehicle.yaml:279-335` las specs `engine.oil.filter_part_number` (SU00300311), `engine.oil.filter_union_part_number` (SU00300302), `engine.oil.drain_plug_part_number` (SU00302194) y `engine.oil.drain_plug_gasket_part_number` (SU00302159) están en `status: unverified`, con `unit: P/N`, `conditions.applies_to_unit: false`, `source_refs: [S-010]`, `origin` que cita la Parts List 2012–2015 6MT EUR (S-010, pp. 363, 364 y 334) y `label` / `reason_not_usable` con la etiqueta «aproximación no verificada — no usar en simulación ni en taller». La fuente S-010 está registrada en `sources.yaml:180-186` como `located` y `applies_to_unit: false`. **Actualización (2026-12-17, tras T-5):** las cuatro specs siguen `unverified`, con `applies_to_unit: false` y `source_refs: [S-010]`, pero ya declaran el bloque `approximation` (`scope: identification`, `basis` con página y PNC, `caution` «Aproximación no verificada: usable en simulación con aviso; no usar en el taller real; confirmar con catálogo oficial antes de comprar o instalar», `declared_on: 2026-12-17`, `declared_by`), y `label`, `origin` y `reason_not_usable` ya no dicen «no usar en simulación» (verificado por QA en `c39a30f3…`, §4).
- **H-2 · Bloqueo de pack.** `vehicle-packs/toyota-gt86-zn6/pack.yaml:76-79` incluye en `blocked_by` de `maint.oil_and_filter` la falta de números de pieza OEM. El esquema del manifiesto exige `blocked_by` ausente o vacío para que un procedimiento pueda estar `validated` o `executable: true` (`docs/schemas/README.md:52`; `allOf` de `manifestProcedure` en `docs/schemas/vehicle-pack.v0.2.schema.json`). Mientras esa entrada exista, la vertical del GT86 no puede promoverse. **Actualización (2026-12-17, tras T-5):** las cuatro aproximaciones ya **no** figuran en `blocked_by` de `maint.oil_and_filter`; el pack las declara «pendiente no bloqueante (ADR-0014)» y sigue en `draft` / `executable: false` por los demás motivos (perfil de unidad, elevación y vertical v0.2).
- **H-3 · El contrato ya distingue «referencia de catálogo» de «referencia de paso».** En `packages/pack-compiler/src/semantics.ts:521-525` y `:532-535`, `parts[].spec_refs` y `consumables[].spec_refs` solo se comprueban por existencia (`E-REF`); no se exige `verified`. En cambio, `checkSpecRef` (`semantics.ts:615-666`) exige `status === "verified"` y aplicabilidad a la unidad (`E-SPEC-UNVERIFIED` / `E-SPEC-COND`) para cualquier `@spec(...)` de paso, con severidad de error si el procedimiento es ejecutable y de aviso si no lo es.
- **H-4 · Contextos críticos actuales.** `semantics.ts:927-956` y `:968-970`: `parameters.support_points` (namespace reservado `lift.support_points.*`), `parameters.torque` en pasos `torque`, `parameters.volume` en pasos `fill` / `drain` y el `spec` de los checks `measurement`. Un literal en lugar de `@spec(...)` en esos parámetros es `E-SPEC-UNVERIFIED`.
- **H-5 · El motor resuelve specs solo desde pasos y hoy no ve el catálogo.** `packages/sim-core/src/engine.ts:377-465` (`resolveSpecRef`) bloquea con `E-SPEC-UNVERIFIED` cualquier spec no `verified` y con `E-SPEC-COND` la no aplicable; se usa en los refs del plan al iniciar sesión (`engine.ts:805-809`) y en los refs del paso en ejecución (`engine.ts:1053-1073`). `SessionPlan` (`packages/sim-core/src/types.ts:315-324`) expone `procedure`, `manifest_entry`, `specs`, `tools`, `states`, `persistent_notice`, `pack_status` y `visual_3d_optional`: **no incluye `parts` ni `consumables`**, y `engine.ts` no contiene ninguna referencia a `parts` ni `consumables` (búsqueda sin coincidencias). Un dato de pieza no llega hoy a la sesión por el motor.
- **H-6 · El enum de verificación está cerrado en cuatro valores y `Spec` no admite propiedades nuevas.** `ZipStatus` (`packages/pack-compiler/src/types.ts:29`, replicado en `packages/sim-core/src/types.ts:76`) es `verified | unverified | quarantine | deprecated`; el mismo enum está en `$defs/verificationStatus` de `docs/schemas/vehicle-pack.v0.2.schema.json:1871-1879` y en `packages/pack-compiler/src/schema-v01.ts:1789-1796` y `schema-v02.ts:1816-1823`. `Spec` (`docs/schemas/vehicle-pack.v0.2.schema.json:1030-1084`) tiene `additionalProperties: false` y los campos opcionales `origin` y `reason_not_usable`; `candidateSpec` añade `origin` como obligatorio.
- **H-7 · Las unidades de identificación son textuales en el registro.** `packages/pack-compiler/src/units.ts:122-127` registra `adimensional`, `SAE`, `API/ILSAC`, `P/N` y `condición de seguridad` con `factor: null`, es decir `kind: "textual"`, y existe `isTextualUnit()` (`units.ts:176-179`). `P/N` es la unidad de las cuatro specs de piezas.
- **H-8 · La regla S-04 no está automatizada en el compilador.** No hay coincidencias de `verified` / `unverified` en `packages/pack-compiler/src/validate.ts` ni en `compiler.ts`, y en `semantics.ts` la exigencia de `verified` aparece únicamente en `checkSpecRef` (y en la regla `E-SOURCE` para specs `verified`, `semantics.ts:305-343`). La prohibición de que «un pack con datos sin verificar pase a `validated`» (`docs/schemas/README.md:166`; S-04 en `docs/07-calidad-seguridad-legal.md:33`) se aplica hoy por revisión del Verificador y por el `blocked_by` del manifiesto, no por una regla de compilación.
- **H-9 · El export ya traza el estado de verificación.** `apps/desktop/src/report-export.ts:189-218` (`buildSpecTrace`) imprime por spec `status`, valor, tolerancia, condiciones, reserva, nota, `origin` y fuentes con su trazabilidad; el cuerpo del informe lo produce `packages/sim-core/src/report.ts`.
- **H-10 · Pruebas y neutralidad.** `tests/packs-reales.test.ts` compila los dos packs reales sin aserciones sobre recuentos ni textos; `tests/neutralidad.test.ts` mantiene la lista de términos prohibidos en `packages/`. No se ha comprobado por lectura exhaustiva si alguna prueba o documento depende del texto «no usar en simulación ni en taller» del GT86 (P-6).
- **H-11 · Estado del BRZ.** Según ADR-0013 H-7 (validación ejecutada el 2026-12-17), `npm run validate:packs` devuelve exit 0 con `subaru-brz-zc6-2020` VÁLIDO, `validated`, 24 pasos, 0 errores / 0 avisos, `pack_hash 37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`. Esta ADR no debe alterar ese resultado.
- **H-12 · Decisión del usuario registrada (2026-12-17).** Texto literal en el encabezado de «Estado». De él se derivan tres obligaciones: (a) las aproximaciones deben ser lo más fieles posible a la realidad y no inventarse; (b) deben usarse en el simulador y en el programa final aunque no estén verificadas; (c) debe existir una vía para introducir manualmente el dato oficial en el futuro. El encargo añade que la redacción de esta ADR es lo único que debe entregarse ahora.

### Inferencias (I)

- **I-1.** Para que una aproximación «se use en el simulador» hace falta una proyección del catálogo (piezas y consumibles) hacia la sesión o hacia la capa de presentación; hoy no existe (H-5).
- **I-2.** Con el contrato actual, la forma más barata y segura de que una aproximación sea visible sin tocar la lógica de seguridad es mantenerla fuera de los `@spec(...)` de paso y referenciarla solo desde el catálogo (H-3, H-4).
- **I-3.** Un valor de estado nuevo en `Spec.status` obligaría a revisar todos los consumidores (UI, export, informes, tablas de documentación, pruebas) y a decidir su relación con `quarantine` y `deprecated`; en una base de código con comparaciones `status !== "verified"` y etiquetas por estado, el riesgo de que un valor nuevo se equipare por descuido a `verified` no es teórico.
- **I-4.** Un almacén de overrides fuera del pack rompe la terna «pack + unidad + acciones» del determinismo si no se declara como entrada explícita de la sesión.

### Pendientes (P)

- **P-1.** **Dictaminado (2026-12-17):** el Verificador dictaminó favorablemente el matiz de S-04 en el informe `443e2f33…` (§6.4), con la condición de redacción P3-10 —`docs/07-calidad-seguridad-legal.md` §3 debe recoger el matiz en la fila S-04 y la excepción acotada en S-01—; esa condición corresponde a Mavis y **no se declara cerrada en esta ADR** (observación de lectura del Arquitecto el 2026-12-17: las filas S-01 y S-04 de `docs/07` §3 ya incluyen la excepción acotada y el matiz; el cierre de P3-10 corresponde a Mavis y a QA).
- **P-2.** Confirmar si el bloque `approximation` se publica como cambio aditivo en v0.1/v0.2 o como versión de esquema nueva (§7).
- **P-3.** Confirmar la lista de campos de identificación admisibles (números de pieza y descriptivos asimilables) y que las tallas de herramienta que condicionan un par quedan fuera (§1.3).
- **P-4.** Fijar el texto de cautela estándar y si el pack puede sustituirlo por otro (§2 propone uno por defecto).
- **P-5.** Decidir el formato y la ubicación exacta del almacén local de overrides (§6), con el host de escritorio aún por decidir.
- **P-6.** Comprobar que ninguna prueba ni documento del proyecto depende del texto «no usar en simulación ni en taller» de las specs del GT86 (H-10).
- **P-7.** Registrar en `docs/reviews/` el dictamen de QA antes de cualquier promoción del pack GT86.

## Decisión

### 1. Política

1.1. **Se admiten aproximaciones para datos de identificación no críticos para la seguridad:** números de pieza OEM y campos descriptivos asimilables (denominaciones de pieza, referencias cruzadas, nombres de familia o de grupo). Una aproximación es un valor **no verificado**, sin fuente oficial aplicable a la unidad, elegido por ser **la mejor evidencia disponible** (por ejemplo, la familia de piezas de la generación anterior), con su base y su cautela declaradas. No se inventan números nuevos.

1.2. Una aproximación **se usa en el simulador y en el programa final, con aviso visible y no descartable, y no bloquea** ni el paso ni el pack.

1.3. **Los valores de seguridad siguen exigiendo `verified` y aplicables a la unidad, sin excepción:** pares de apriete, capacidades y volúmenes, viscosidades y calidades de fluido, holguras, secuencias, precondiciones, gates de seguridad, puntos de soporte (`lift.support_points.*`), mediciones y tolerancias, y herramientas cuyo dato condiciona un par o un paso de seguridad (SST). En esos campos una aproximación **nunca** puede usarse: compilador y motor siguen bloqueando. El fail-closed queda intacto.

1.4. Una aproximación **no es una verificación**: no eleva el estado de ningún dato, no sustituye a una fuente oficial y nunca se presenta como número de pieza de la unidad.

1.5. Cada aproximación requiere revisión del Verificador de Seguridad y Calidad (base, cautela y alcance) antes de que el pack que la contiene pueda promoverse a `validated`.

### 2. Contrato de datos: opción elegida

**Opción B (elegida): `Spec.status` se mantiene en `unverified` y se añade un bloque opcional cerrado `approximation` que declara el alcance de uso.**

```yaml
- id: engine.oil.filter_part_number
  label: "Número de pieza del filtro de aceite (aproximación)"
  value: "SU00300311"
  unit: "P/N"
  status: unverified
  source_refs: [S-010]
  origin: "Parts List S-010 (2012–2015, 6MT, EUR), p. 363: 15601 FILTER SUB-ASSY, OIL; familia de piezas de la generación anterior. Falta catálogo EPC/FRT oficial del modelo 2019 6AT (por VIN; el VIN nunca entra en el pack)."
  conditions:
    year: "…"
    market: "…"
    transmission: "…"
    engine: "…"
    applies_to_unit: false
    note: "Aproximación de identificación: la fuente no es aplicable a la unidad."
  approximation:
    scope: identification
    basis: "Familia de piezas de la generación anterior (S-010, pp. 363–364 y 334); no hay catálogo oficial aplicable a la unidad."
    caution: "Aproximación no verificada — no usar en taller real; confirmar con catálogo oficial por VIN antes de pedir o instalar la pieza."
    declared_on: "2026-12-17"
    declared_by: "usuario (propietario del proyecto)"
```

**Forma del bloque:** objeto con `additionalProperties: false`; `scope` obligatorio con un único valor admitido (`identification`) en v0.1 y v0.2; `basis`, `caution` y `declared_on` (fecha ISO `YYYY-MM-DD`) obligatorios y no vacíos; `declared_by` opcional. Se añade como propiedad opcional de `Spec` en `docs/schemas/vehicle-pack.v0.1.schema.json`, `docs/schemas/vehicle-pack.v0.2.schema.json`, `packages/pack-compiler/src/schema-v01.ts`, `packages/pack-compiler/src/schema-v02.ts`, `packages/pack-compiler/src/types.ts` y `packages/sim-core/src/types.ts`, y viaja al bundle en el mapeo 1:1 de `candidateSpec` a `Spec`.

**Por qué B y no A (`status: approximate`) ni C (`usable_in_simulation: true`):**

- Con B, **todo el código existente sigue viendo `unverified`**: las comparaciones `status !== "verified"` de `checkSpecRef` y de `resolveSpecRef` siguen bloqueando sin una sola línea nueva. El fail-closed se conserva por construcción y no por una regla añadida que pueda olvidarse.
- B separa dos dimensiones que hoy están mezcladas: **evidencia** (estado de verificación, cuatro valores con semántica propia en `docs/03` §4.2 y en `docs/07`) y **uso permitido** (solo identificación). Un estado nuevo (A) obligaría a decidir su relación con `quarantine` y `deprecated` y a revisar todos los consumidores de `status` (UI, export, informes, tablas de documentación, pruebas), con el riesgo de I-3.
- Un booleano suelto (C) es más fácil de aplicar por error a un par de apriete y no obliga a declarar base ni cautela. El bloque de B hace **obligatorios** la base y el aviso, que es exactamente lo que pide la decisión del usuario: «lo más fiel a la realidad posible» y «con aviso».
- B es aditivo y reversible: cuando llegue el dato oficial, se retira el bloque y la spec se promueve por el flujo normal (fuente registrada + dictamen de QA), sin migrar estados.

### 3. Validación en el compilador (`packages/pack-compiler`)

Reglas nuevas, todas **error**, también en procedimientos no ejecutables (a diferencia de `E-SPEC-UNVERIFIED`, que es aviso cuando el procedimiento no es ejecutable):

- **`E-APPROX-FIELDS`**: `approximation` presente y concurre alguna de estas condiciones: `status` distinto de `unverified`; `scope` distinto de `identification`; falta o está vacío `basis`, `caution` o `declared_on`; `declared_on` con formato distinto de fecha ISO; `tolerance` declarada; `source_refs` vacío; unidad no textual según el registro (`isTextualUnit`, `units.ts:176-179`) o valor numérico. El mensaje debe indicar qué campo falta, dónde está y por qué.
- **`E-APPROX-CONTEXT`**: una spec con `approximation` referenciada por `@spec(...)` en `Step.parameters` (cualquier clave, incluido `support_points`), en `checks[].spec` de tipo `measurement` o en `Procedure.final_checks[].spec`; y, como defensa en profundidad, cualquier spec con `approximation` cuyo id esté en el namespace reservado `lift.support_points.*`. Sugerencia de mensaje: «una aproximación de identificación no puede respaldar un parámetro de paso ni una medición; usa una spec `verified` y aplicable, o deja el dato en el catálogo de piezas».
- **Sin relajación de lo existente:** `E-SPEC-UNVERIFIED` y `E-SPEC-COND` siguen igual para el resto de specs. Cuando la spec es una aproximación, se emite además `E-APPROX-CONTEXT`, que es el código específico y accionable.
- **Contextos permitidos:** `parts[].spec_refs` y `consumables[].spec_refs` (ya validados solo por existencia, `semantics.ts:521-535`). Referenciar una aproximación desde el catálogo **no** produce error ni aviso.
- **Informe:** `compile.report.json` y el resumen de la CLI incluirán una sección `approximations` (id, `basis`, `caution`, `declared_on`, `source_refs` y quién las referencia), para que la auditoría no dependa de leer el YAML.

### 4. Tratamiento en `sim-core`

- `resolveSpecRef` (`engine.ts:377-465`) **no cambia su regla**: toda spec no `verified` o no aplicable bloquea. Se añade una defensa explícita: si la spec del bundle trae `approximation`, el fallo se reporta con código `E-SPEC-APPROX` («aproximación de identificación; no resoluble en parámetros ni mediciones») **aunque el `status` del bundle dijera `verified`**, para cubrir bundles manipulados igual que ya se contempla con `E-STATE-TYPE`.
- La existencia de aproximaciones **no bloquea** `start_session` ni ningún paso: ni el plan (`engine.ts:805-809`) ni la validación de paso (`engine.ts:1053-1073`) deben recorrer `parts[].spec_refs` ni `consumables[].spec_refs`.
- **Proyección de catálogo (aditiva y no normativa):** `SessionPlan` (`packages/sim-core/src/types.ts:315-324`) se amplía con `parts` y `consumables` de solo lectura, cada entrada con sus `spec_refs` resueltos a etiqueta, valor y unidad, y una marca `approximate: true | false`. Esta proyección es **solo de presentación**: no participa en la validez de ninguna acción, no entra en `resolveSpecRef` y no altera eventos ni replay. Es el mecanismo por el que las aproximaciones «se usan en el simulador» (I-1).

### 5. UI, informe y checklist

- Cualquier valor de identificación con `approximation` se muestra con **chip «Aprox.»** y con el texto de `caution` del pack, **visible y no descartable**, en la ficha de pieza, en el paso que la menciona y en el catálogo.
- En el informe exportable y en la checklist de taller real, la fila lleva el chip y la cautela y **no se redacta como instrucción de compra ni de instalación**: se etiqueta como «referencia orientativa; confirmar con catálogo oficial».
- `buildSpecTrace` (`apps/desktop/src/report-export.ts:189-218`) añade el bloque `approximation` y un anexo «Aproximaciones» con base, cautela, fecha y fuentes. En modo examen las aproximaciones pueden verse, pero no puntúan ni validan nada.

### 6. Sustitución manual por dato oficial (overrides)

- **Dónde:** fuera del pack y fuera de Git, en el almacenamiento local de la aplicación (fichero `overrides/<pack_id>.overrides.json` en el directorio de datos del usuario; SQLite cuando exista el host de escritorio). Nunca en `vehicle-packs/`, `docs/`, `biblioteca-privada/` ni en el repositorio.
- **Campos mínimos:** `pack_id`, `pack_hash` al que se asocia, `spec_id`, `official_value`, `source_note` (fuente o nota del usuario), `declared_on` (ISO) y, opcional, `declared_by`.
- **Alcance:** solo se admiten overrides sobre specs **con `approximation`** (identificación). Un override sobre una spec de seguridad se rechaza.
- **Efecto:** en UI y export, el valor mostrado pasa a «Dato oficial introducido manualmente» (chip propio), conservando la aproximación como rastro. **No** cambia `Spec.status` en el pack, **no** crea `verified`, **no** desbloquea pasos y **no** modifica `pack_hash`. Si se quiere que ese valor llegue a ser `verified`, sigue el flujo normal: fuente registrada en `sources.yaml` y dictamen de QA.
- **Determinismo:** el conjunto de overrides aplicado es una **entrada explícita de la sesión**, con su `overrides_digest` registrado en el estado y en el registro de eventos; el replay lo usa. Sin overrides, el conjunto vacío. Así «mismo pack + misma unidad + mismas acciones + mismo conjunto de overrides» sigue dando el mismo resultado (I-4).
- **Alcance de implementación:** el contrato de datos queda fijado en esta ADR; el almacén, su UI y su exportación son **trabajo futuro** (T-7). Hasta que existan, la aproximación se muestra como aproximación.

### 7. Compatibilidad y migración

- **Cambio aditivo en v0.1 y v0.2, sin crear una versión de esquema nueva.** Se añade una propiedad **opcional** a `Spec`. Los packs existentes siguen validando igual: el BRZ no declara aproximaciones, su contenido no cambia y su `pack_hash` vigente (`37ce3352…`) no se altera; los bundles ya compilados se leen igual (campo ausente = no aproximación).
- La forma del bloque y las reglas del compilador son idénticas en v0.1 y v0.2; el campo es ortogonal a las diferencias entre ambos contratos (efectos con valor, `lower_vehicle`, modelo de fases). El pack GT86, hoy v0.1, puede declarar aproximaciones durante la reactivación y migrar a v0.2 según ADR-0013 §3(b) sin cambios adicionales.
- **Incompatibilidad conocida y aceptada:** un validador externo que use el esquema publicado antes de esta ADR rechazaría un pack que declare `approximation` (propiedad desconocida). Se acepta porque esquemas y compilador se versionan juntos en el repositorio y el campo es opcional; queda documentado en `docs/schemas/README.md`. Si el Verificador prefiere una versión de esquema nueva, la migración es trivial (solo etiquetas `schema`) y se decidiría en el dictamen (P-2).
- No se cambia el enum `verificationStatus` ni la tabla de estados de `docs/schemas/README.md` §7.3; se añade una fila nueva sobre aproximaciones y dos códigos nuevos en §7.1.

### 8. Lo que esta ADR no hace

- No modifica código, esquemas, packs ni pruebas: la implementación son las tareas T-1…T-9.
- No declara `verified` ningún dato ni promueve ninguna spec del GT86; los pares, capacidades, secuencia y precondiciones de elevación localizados en RM2098-ES (S-014) siguen su camino de QA (ADR-0013 §3(a) y §6).
- No autoriza aproximaciones en valores de seguridad.
- No rehabilita fuentes no oficiales ni cambia la política de licencias (ADR-0009, ADR-0013 §2).
- No toca el pack BRZ ni su contrato.

### 9. Alternativas consideradas

1. **Nuevo estado `approximate` en `Spec.status`** — rechazado (§2, I-3).
2. **Booleano `usable_in_simulation: true`** — rechazado (§2).
3. **Mantener el bloqueo y pedir el catálogo oficial antes de seguir** — rechazado por el usuario el 2026-12-17: «el simulador debe salir, no puede ser que piezas sean bloqueantes en lugar de hacerlas».
4. **Permitir aproximaciones también en pares y capacidades, con aviso** — rechazado: rompería S-01, S-02 y S-07 y el principio rector de `docs/07` («es mejor un simulador que bloquee un paso que un simulador que enseñe un paso peligroso con seguridad falsa»). La decisión del usuario pide aproximaciones «no verificadas» y «lo más fiel posible», no que sustituyan datos de seguridad.
5. **Guardar el dato oficial manual dentro del pack** — rechazado: el pack es versionado y compartido; un dato de la unidad del usuario no debe entrar en él (regla 5 de AGENTS.md), y modificar el pack por cada corrección manual destruiría la trazabilidad y el determinismo.

## Consecuencias

- **GT86:** las cuatro specs de piezas OEM pasan a `status: unverified` con `approximation.scope: identification`, `basis` y `caution`; se retiran de `label` y `reason_not_usable` las etiquetas «no usar en simulación ni en taller» (sustituidas por la cautela estándar) y **salen de `blocked_by`** en `pack.yaml`. Desaparece el bloqueo de pack asociado a las piezas, aunque el pack siga en `draft` y no ejecutable hasta resolver lo demás (ADR-0013 §6).
- El simulador y el programa final muestran los números de pieza como aproximación, con chip y cautela, y pueden sustituirse por dato oficial manual sin tocar el pack.
- **S-04 se matiza:** la presencia de aproximaciones de identificación **no impide por sí sola** que un pack pase a `validated` / `executable: true`. Lo que sigue impidiéndolo es cualquier spec no `verified` referenciada por `@spec(...)` en pasos ejecutables (regla ya vigente), cualquier dato de seguridad sin verificar y cualquier `blocked_by` no vacío. Este matiz fue dictaminado favorablemente por el Verificador el 2026-12-17 (`443e2f33…`, §6.4), con la condición de redacción P3-10 en `docs/07` §3, que corresponde a Mavis y no se declara cerrada en esta ADR (P-1).
- **Documentación a sincronizar:** `AGENTS.md` (reglas 1 y 2 con el matiz de aproximaciones de identificación; regla 9: ADR-0001…ADR-0014), `docs/07-calidad-seguridad-legal.md` (S-01, S-04 y §5), `docs/03-arquitectura.md` (§1.3 fail-closed, §4.2 estados, §13), `docs/schemas/README.md` (§4.2 `Spec`, §5 aplicabilidad, §7.1 códigos nuevos, §7.3 tabla de estados), `docs/schemas/vehicle-pack.v0.1.schema.json` y `vehicle-pack.v0.2.schema.json`, `README.md`, `visual/garage-twin-plan.html` (si muestra estados de verificación), `apps/desktop/README.md` y, en el pack GT86, `README.md` y `procedures/cambio-aceite-y-filtro.md` (filas A-05 y A-06 y apartado de piezas OEM).
- **Pruebas a añadir:** compilador (aproximación válida referenciada desde el catálogo; `E-APPROX-CONTEXT` en `torque`, `volume`, `support_points` y `measurement`; `E-APPROX-FIELDS` en cada campo obligatorio; namespace `lift.support_points.*`; sección `approximations` del informe), motor (sesión que no se bloquea por aproximaciones; `E-SPEC-APPROX` con bundle manipulado; plan con `parts` y `consumables` sin efecto en la validez de los pasos; replay determinista con y sin overrides), integración (`tests/packs-reales.test.ts` sin regresión; BRZ intacto) y neutralidad (`packages/` sin términos del GT86 ni sus números de pieza).
- **Coste:** el núcleo gana un bloque de datos, dos códigos de error y una proyección de catálogo. El riesgo se concentra en que un autor use una aproximación donde hace falta una spec verificada, mitigado por `E-APPROX-CONTEXT` (error siempre) y por la revisión de QA.

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Confundir una aproximación con un dato verificado | `status` sigue siendo `unverified`; chip «Aprox.» y cautela no descartable en UI, informe y checklist; `E-APPROX-FIELDS` si alguien declara una aproximación como `verified` |
| Usar una aproximación en un campo de seguridad | `E-APPROX-CONTEXT` como error en cualquier `@spec(...)` de paso, en `measurement` y en el namespace `lift.support_points.*`; `E-SPEC-APPROX` en el motor; pruebas de mutación |
| Regresión de seguridad o de compilación del BRZ | Cambio aditivo y opcional; ninguna spec del BRZ cambia; verificación obligatoria de `npm test`, `npm run validate:packs` y `pack_hash 37ce3352…` intacto |
| Que el simulador «salga» con piezas falsas | La aproximación se declara con base y cautela obligatorias, se elige la mejor evidencia disponible y no se inventan números; QA revisa cada declaración antes de `validated` |
| Uso en taller real | Cautela visible en la checklist; la fila no se redacta como instrucción de compra ni de instalación; el programa no sustituye al catálogo oficial |
| Deriva de la política hacia datos de seguridad | §1.3 y §8 lo prohíben expresamente; cualquier ampliación de alcance requiere una ADR nueva |
| Determinismo roto por los overrides | Overrides fuera del pack, pero como entrada explícita de la sesión con `overrides_digest` en estado y eventos; replay con el mismo conjunto |
| Fuga de datos personales o problemas de licencia | El almacén de overrides no admite VIN ni datos personales y vive fuera del repositorio; la aproximación cita la fuente sin reproducirla |
| Herramientas antiguas que rechacen el campo | Documentado en `docs/schemas/README.md`; campo opcional; compilador y esquemas se despliegan juntos |

## Implementación (tareas)

| Id | Responsable | Tarea | Estado |
|---|---|---|---|
| T-1 | Arquitecto del Simulador | Añadir `approximation` a `Spec` en los esquemas JSON v0.1 y v0.2, en `schema-v01.ts`, `schema-v02.ts` y en los tipos de compilador y motor | **Hecho (2026-12-17)** |
| T-2 | Arquitecto del Simulador | Reglas `E-APPROX-FIELDS` y `E-APPROX-CONTEXT` y sección `approximations` del informe de compilación | **Hecho (2026-12-17)** |
| T-3 | Arquitecto del Simulador | `E-SPEC-APPROX` en `resolveSpecRef`; proyección `parts` y `consumables` en `SessionPlan`; `overrides_digest` en estado y eventos | **Parcial (2026-12-17):** `E-SPEC-APPROX` y la proyección hechas; `overrides_digest` pendiente junto con T-7 |
| T-4 | Arquitecto del Simulador | Pruebas de compilador, motor, integración y neutralidad; `npm test` y `npm run validate:packs` en verde | **Hecho (2026-12-17):** `npm test` 175/175 y `npm run test:ui` 35/35 al implementar el núcleo; reproducido al cerrar esta actualización con `npm test` **254/254**, `npm run test:ui` **43/43** y `npm run validate:packs` exit 0 (BRZ `37ce3352…` intacto, 0/0; GT86 `cf6031e4…`, 0 errores / 0 avisos) |
| T-5 | Archivista de Vehicle Packs | Declarar las cuatro aproximaciones del GT86, retirar las etiquetas «no usar en simulación ni en taller» y sacarlas de `blocked_by`; sincronizar el README del pack y `procedures/cambio-aceite-y-filtro.md` | **Hecho (2026-12-17):** aplicado y verificado por QA (`c39a30f3…`, §4 y §8 área 3, PASS) |
| T-6 | Diseñador de Taller 3D | Chip «Aprox.», cautela no descartable y anexo «Aproximaciones» en el export y en la checklist | **Implementada y verificada por QA (2026-12-17, `443e2f33…`, §6):** chip, cautela, anexo de export, checklist como referencia orientativa y pruebas, con la desviación P2-05 (panel de catálogo plegado por defecto). **P2-05 corregida después por el Diseñador:** el panel es un `section` no plegable (`apps/desktop/public/index.html`) y la prueba «el panel de aproximaciones es visible por defecto y no se puede plegar (P2-05)» está en verde (`npm run test:ui` 43/43); comprobado por lectura del Arquitecto, pendiente de re-auditoría de QA |
| T-7 | Diseñador + Arquitecto | Almacén local de overrides y su UI (trabajo futuro; contrato fijado en §6) | Pendiente |
| T-8 | Verificador de Seguridad y Calidad | Dictamen de esta ADR, del matiz de S-04 y de las aproximaciones declaradas por el Archivista | **Respondida (2026-12-17):** PASS de las áreas «Aproximaciones de piezas OEM» y «Núcleo de ADR-0014» en `c39a30f3…` (P3-04), con las condiciones P3-07 (fidelidad de los cuatro números de pieza no verificada contra el catálogo aplicable) y P3-08 (T-6); el matiz de S-04 (P-1) fue dictaminado **favorable con condición de redacción** en `443e2f33…` (§6.4 y P3-10), condición que corresponde a Mavis y no se declara cerrada en esta ADR |
| T-9 | Mavis | Integración documental: `AGENTS.md`, `docs/03`, `docs/07`, `docs/schemas/README.md`, `README.md` y `visual/` | **En curso (2026-12-17), comprobado por lectura:** `AGENTS.md` (reglas 1, 2 y 7 con el matiz; regla 9 cita ADR-0001…ADR-0014) y `docs/07` §7 ya recogen el régimen; la condición de redacción de `docs/07` §3 (P3-10) y el resto de la sincronización (`docs/03`, `docs/schemas/README.md`, `README.md`, `visual/`) corresponden a Mavis y no se cierran aquí |

## Trazabilidad

**Archivos afectados (a actualizar por su propietario):**

| Archivo | Qué cambia | Propietario |
|---|---|---|
| `docs/schemas/vehicle-pack.v0.1.schema.json`, `docs/schemas/vehicle-pack.v0.2.schema.json` | Propiedad opcional `approximation` en `Spec` | Arquitecto |
| `packages/pack-compiler/src/schema-v01.ts`, `schema-v02.ts`, `types.ts` | Lo mismo, más el tipo | Arquitecto |
| `packages/pack-compiler/src/semantics.ts` | `E-APPROX-FIELDS`, `E-APPROX-CONTEXT` y sección `approximations` del informe | Arquitecto |
| `packages/sim-core/src/types.ts`, `engine.ts` | `approximation` en `Spec`; `parts` y `consumables` en `SessionPlan`; `E-SPEC-APPROX`; `overrides_digest` | Arquitecto |
| `apps/desktop/src/report-export.ts`, `apps/desktop/public/app.js`, `packages/viewer-2d/` | Chip «Aprox.», cautela y anexo | Diseñador |
| `vehicle-packs/toyota-gt86-zn6/` | `vehicle.yaml`, `pack.yaml`, `README.md`, `procedures/cambio-aceite-y-filtro.md` | Archivista |
| `AGENTS.md`, `docs/03-arquitectura.md`, `docs/07-calidad-seguridad-legal.md`, `docs/schemas/README.md`, `README.md`, `visual/garage-twin-plan.html` | Matiz de las reglas 1 y 2, de S-01 y S-04, códigos y estados | Mavis |

**Verificaciones ejecutadas al redactar esta ADR (2026-12-17):** lectura de `AGENTS.md`, `docs/00-resumen-ejecutivo.md`, `docs/03-arquitectura.md`, `ADR-0012`, `ADR-0013`, `docs/schemas/README.md`, `docs/07-calidad-seguridad-legal.md` (§3 y §7), `docs/schemas/vehicle-pack.v0.1.schema.json` y `v0.2.schema.json` (`Spec`, `verificationStatus`, `manifestProcedure`), `packages/pack-compiler/src/{types,units,semantics,schema-v01,schema-v02,validate,compiler}.ts`, `packages/sim-core/src/{types,engine,report}.ts`, `apps/desktop/src/report-export.ts` y del pack GT86 (`pack.yaml`, `vehicle.yaml`, `sources.yaml`, `README.md`, `procedures/cambio-aceite-y-filtro.md`). **En esa redacción no se ejecutó `npm test` ni `npm run validate:packs` ni se modificó ningún archivo del proyecto:** el encargo era únicamente redactar esta ADR.

**Verificaciones ejecutadas al implementar el núcleo (2026-12-17, Arquitecto del Simulador):**

- `npm test` → `tests 175 · pass 175 · fail 0` (las 159 pruebas previas más 16 nuevas: 10 en `packages/pack-compiler/test/approximation.test.ts` —v0.1 y v0.2— y 6 en `packages/sim-core/test/approximation.test.ts`). **Actualización (2026-12-17, 08:42):** con `packages/viewer-3d/test/*.test.ts` añadido al script `test`, `npm test` → `tests 220 · pass 220 · fail 0` (el recuento crece por trabajo concurrente del Diseñador sobre `apps/desktop/test/` y `packages/viewer-3d/test/`).
- `npm run test:ui` → `tests 35 · pass 35 · fail 0` en el momento de implementar el núcleo (la UI aún no consumía aproximaciones). **Actualización (2026-12-17, 08:42):** `tests 42 · pass 42 · fail 0`; entre las pruebas nuevas de `apps/desktop/test/` hay cobertura de aproximaciones en la API, en el export (chip «Aprox.», cautela, base, fecha y origen, y checklist como referencia orientativa) y en el humo de UI (chip y cautela no descartable).
- `npm run validate:packs` → exit 0: `subaru-brz-zc6-2020` VÁLIDO, 0 errores / 0 avisos, `pack_hash 37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`; `toyota-gt86-zn6` VÁLIDO, 0 errores / 1 aviso `E-UNIT`, `pack_hash 1bf34523372278335bc2202be329be8862d6899e56a005a0af827049369bbcb1`. Ambos hashes idénticos a la línea base. **Actualización (2026-12-17):** el GT86 ya no emite el aviso `E-UNIT`; el Verificador reprodujo `pack_hash 827c5f6d…` (20 fuentes, 24 specs, 4 aproximaciones, 0 errores y 0 avisos) en `c39a30f3…`, y el Arquitecto observó después `843dd35a…` con los mismos recuentos (pasada del Archivista de las 08:34 del 2026-12-17). El BRZ sigue en `37ce3352…`. **Reproducción del Arquitecto al cerrar esta actualización (2026-12-17):** `npm run validate:packs` exit 0 (BRZ `37ce3352…`, 0/0; GT86 `cf6031e4e21e4920eed60bb34e86ba1d35d1d889095856636d21a1aea86d55f4`, 20 fuentes, 24 specs, 4 aproximaciones, 0 errores / 0 avisos), `npm test` **254/254** y `npm run test:ui` **43/43**; SHA-256 del informe `443e2f33…` comprobado.
- Equivalencia de esquemas comprobada con Node: el JSON publicado sin `title`/`description` es idéntico a `packages/pack-compiler/src/schema-v01.ts` y `schema-v02.ts` (v0.1 y v0.2).

**Notas de implementación (2026-12-17):**

- Los defectos estructurales del bloque (campo obligatorio ausente, `scope` distinto de `identification`, `declared_on` no ISO, propiedad desconocida) se reportan con el código `E-APPROX-FIELDS` (mapeo de `validate.ts`), de modo que el error es accionable y no un `E-SCHEMA` genérico; la regla semántica añade `status` distinto de `unverified`, `tolerance` declarada, `source_refs` vacío, unidad no textual y valor numérico.
- `E-APPROX-CONTEXT` es **error siempre**, también en procedimientos no ejecutables, y se emite **además** de `E-SPEC-UNVERIFIED` cuando la spec es una aproximación.
- La proyección `parts`/`consumables` de `SessionPlan` es de solo lectura, se ordena por id y no participa en `resolveSpecRef`, en la validez de ninguna acción ni en los eventos; una aproximación de catálogo no bloquea `start_session` ni ningún paso.
- `E-SPEC-APPROX` se comprueba antes que el estado de verificación: bloquea aunque el `status` del bundle diga `verified` (defensa ante bundles manipulados). El bloqueo en `start_session` devuelve feedback `blocked` y el evento `MissingVerifiedSpec` sin iniciar la sesión, igual que el resto de bloqueos de arranque.
- El almacén de overrides (§6) y su `overrides_digest` **no** se han implementado: siguen siendo trabajo futuro (T-7).

**Pendientes abiertos:** P-2…P-7 (P-1 dictaminado favorablemente con condición de redacción en `docs/07` §3, no declarada cerrada), T-3 (solo `overrides_digest`), T-7 (almacén local de overrides: trabajo futuro, sin implementar) y T-9 (integración documental de Mavis, en curso); T-6 implementada y verificada por QA con P2-05 corregida y pendiente de re-auditoría; T-5 hecha y verificada por QA; T-8 respondida por los informes `c39a30f3…` y `443e2f33…`.
