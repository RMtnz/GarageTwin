# Dictamen previo QA · G0-BRZ-06/07/09 — LU-2, precondiciones de arranque y resolución de quarantine (S-016)

| Campo | Valor |
|---|---|
| Fecha | 2026-12-15 |
| Auditor | Verificador de Seguridad y Calidad (`qa-safety-verifier`) |
| Objeto auditado | `vehicle-packs/subaru-brz-zc6-2020/` (hashes del estado auditado en §1.2) |
| Solicitado | Dictamen previo sobre 7 cuestiones que bloquean G0-BRZ-06, G0-BRZ-07 y G0-BRZ-09 |
| Tipo | **Dictamen previo de QA**; **no** es el PASS de cierre de G0-BRZ (G0-BRZ-10) ni autoriza a promover el pack o el procedimiento a `validated` / `executable: true` |
| Veredicto | **PARTIAL** — las 7 cuestiones quedan dictaminadas favorablemente con condiciones; el estado auditado del pack sigue con G0-BRZ abierto (06, 07 y 09) |
| Archivos modificados | Ninguno del entregable. Único archivo creado: este informe (rol auditor: no edita código, YAML, procedimientos ni documentos del proyecto) |

> **Clave de lectura:** **H** = hecho verificado en esta pasada (archivo/línea o comando reproducible); **I** = inferencia o lectura conservadora de QA; **P** = pendiente o no verificado en este entorno. Las citas de S-011 y S-012 proceden del texto extraído de los PDF locales (no se ha inspeccionado visualmente la maquetación de las páginas citadas; ver §4). Las citas inglesas entre «» son literales del texto extraído.

## 0. Resumen ejecutivo

| # | Cuestión | Respuesta de QA | Acción que debe aplicar el Archivista / Mavis |
|---|---|---|---|
| 1 | D-14 `engine.oil.refill_low_to_full` | **SÍ elevar a `verified`** (S-011 p. 1176 + S-012 p. 358; 1,0 L entre L y F es cantidad aproximada de relleno) | Cambiar `status`, `origin`, `note` y `reservation`; mantener `value: 1.0`, `unit: L`, `source_refs: [S-011, S-012]`, sin `tolerance`; no usar en `measurement` |
| 2 | D-15 `engine.oil.level_check_wait_time` | **SÍ armonizar en «más de 5 minutos» y elevar a `verified`**; representar como parámetro de paso (`wait_time` con `@spec(...)`), **no** como check `measurement` | `value` como cadena `> 5` con `unit: min` (o `value: 5` con `label` y `note` que digan «más de 5 minutos (umbral mínimo)»); sin `tolerance` |
| 3 | Precondiciones de arranque y comprobación de fugas | **SÍ existe evidencia suficiente con página** (S-011 p. 1180 + S-012 pp. 172-173, 182, 360, 453, 462 + S-011 p. 1179). Crear una spec textual verificada y reflejarlo en el Step y sus `hints`. La extensión «sin soportes de gato» es precaución conservadora de QA: S-012 p. 462 solo prohíbe literalmente el gato | Alta de `engine.oil.start_and_leak_check_preconditions` (`verified`, textual, sin `tolerance`); redacción exacta en §2.3; documentar que la prohibición literal de p. 462 es sobre el gato |
| 4 | G0-BRZ-09 · candidatos S-016 | **SÍ**: D-17, D-18, D-19, D-20 y D-23 → `deprecated` con motivo y rastro; **recomendado** hacer lo mismo con D-21 y D-22 (dejarlos `unverified` es admisible). D-12/D-13 siguen `unverified`. La delegación del usuario (2026-12-15) basta para resolver por `deprecated`, **no** para elevar a `verified` ni para `validated`/`executable: true` | Registrar la decisión en ADR o acta (Mavis), actualizar estados/notas/recuentos; no borrar specs ni S-016; no referenciar `deprecated` en pasos/parámetros/checks |
| 5 | G0-BRZ-07 en draft | **SÍ se admite el modelado (a)** (`place_tool` con tool `safety_equipment: true`, `parameters.support_points`, check `tool_required`, `preconditions` con estados auxiliares, `effects: []`; pasos bajo el vehículo con precondición `vehicle.supported_on_jack_stands`). **No** usar `safety_gate` `vehicle.supported_on_jack_stands == false` como gate ejecutable: en v0.1 es inviable (efectos solo asignan `true`, no hay retirada/bajada y la precondición se propaga a todos los pasos posteriores). Vacío de contrato → ADR antes de G1 | Redactar `procedures/*.yaml`, estados auxiliares justificados con página, `parts/*.yaml`, `tools/*.yaml`, bindings 2D y registro de licencia veraz; documentar la limitación de v0.1 |
| 6 | Unión del filtro condicional (S-011 p. 1179) | **SÍ: pasos `optional: true` explícitos** (desmontaje opcional; montaje + par 45 N·m opcional con `@spec(engine.oil.filter_union_torque)`), sin efectos protegidos, sin check `measurement` (D-06 sin `tolerance`), sin precondiciones que dependan de estados producidos por opcionales. No hay `E-*` intrínseco en draft | Modelar los opcionales con `skip_step` operativo y conservar la nota «Perform this operation as necessary» |
| 7 | Condiciones antes de la re-auditoría final (G0-BRZ-03/06/07/09/10) y estado en el PASS | Lista de verificación en §2.7. En el PASS de G0-BRZ el pack y el procedimiento deben seguir `draft` y `executable: false`; `pack_hash` cambia y debe comunicarse | Aplicar §2.1–§2.6 y los P3 en una misma pasada; pedir re-auditoría; la transición a `validated`/`executable: true` es un veredicto separado (requiere ADR v0.2, P2-01) |

**Veredicto de este dictamen: PARTIAL.** Motivos:
- Es un dictamen **previo**: el estado auditado aún tiene 0 procedimientos estructurados, D-14/D-15 `unverified` y 5 candidatos en `quarantine` (`pack.yaml:27`; salida CLI §1.3), por lo que **G0-BRZ-06, G0-BRZ-07 y G0-BRZ-09 siguen abiertos**; G0-BRZ-03 y 08 son parciales y G0-BRZ-10 (PASS de cierre) está pendiente. G0-BRZ-05 ya está cumplido desde la re-auditoría T3 de ADR-0010 (fuente no oficial S-017; ver AGENTS.md y `docs/reviews/2026-12-15-reauditoria-t3-pack-brz-soportes.md`).
- Las respuestas 1–7 son **favorables con condiciones** (aplicables por el Archivista en una pasada documental), pero **no se ha aplicado nada** y el PASS solo puede emitirse tras re-auditar el pack modificado.
- Aparecen **tres hallazgos P2 confirmados** en el contrato v0.1 y en la redacción de la precondición de arranque (F-P2-01 a F-P2-03), más **cinco P3** documentales/legales. No hay P0 ni P1 nuevos en lo auditado; el P1-01 registrado es el bloqueo de gate ya conocido y seguido.
- No se reverificaron en esta pasada S-016/S-017 ni las figuras locales de XF8S (se acepta la evidencia de T3/T4 y ADR-0010; §4).

## 1. Comprobaciones realizadas

### 1.1 Documentos y código revisados (H)
- Reglas y diseño: `AGENTS.md`; `docs/00-resumen-ejecutivo.md`; `docs/03-arquitectura.md` (incl. §4.3 y las 14 acciones de `actionType`); `docs/07-calidad-seguridad-legal.md`; `docs/adr/ADR-0003` (motor fail-closed), `ADR-0008` §3 (criterios G0-BRZ-01…10) y `ADR-0010` (convalidación de soportes S-017).
- Informes previos: `docs/reviews/2026-12-15-reauditoria-t3-pack-brz-soportes.md` (F-T4b-01…05, C1–C14, G0-BRZ-05 cumplido), `docs/reviews/2026-12-15-auditoria-brz-evidencia-tapon-935-1188.md` (§6.A/§7 sobre `deprecated`, G0-BRZ-06/07/09/10), `docs/reviews/2026-12-15-dictamen-t4-convalidacion-soportes-s016.md` (referenciado).
- Contrato 2D: `packages/viewer-2d/README.md` (contrato de bindings, SVG original, licencia pendiente de decisión del usuario; línea 36 con el estado G0-BRZ-05 cumplido; líneas 401/422 aún con D-14/D-15 `unverified`; línea 270 con el significado de `deprecated`).
- Compilador y motor: `docs/schemas/vehicle-pack.v0.1.schema.json`; `packages/pack-compiler/src/semantics.ts`, `validate.ts`, `build.ts`, `node-input.ts`; `packages/sim-core/src/engine.ts`, `units.ts`; `packages/sim-core/test/fixtures.ts` (fixture sintético de referencia).
- Pack auditado completo (6 archivos, UTF-8 sin BOM, LF): `pack.yaml`, `vehicle.yaml`, `sources.yaml`, `states.yaml`, `README.md`, `procedures/cambio-aceite-y-filtro.md`.
- Texto extraído por página de S-011 y S-012 (`%TEMP%\gt_s011_full.txt`, `%TEMP%\gt_s012.txt`, marcadores `===PAGE N===`): lectura de S-011 pp. 4, 13, 935, 1176, 1178, 1179, 1180, 1188 y S-012 pp. 172-173, 182, 357, 358, 360, 453, 462, 492.

### 1.2 Huellas del estado auditado (H)
| Archivo | SHA-256 |
|---|---|
| `vehicle-packs/subaru-brz-zc6-2020/pack.yaml` | `302fc0535d24369ae4216b2a01bcca189ce69b457ec8b1b9f13f24c33655909b` |
| `vehicle-packs/subaru-brz-zc6-2020/vehicle.yaml` | `e9115713d76e5b07f3df402e45195ece18eece3478fc741455a395205d786fee` |
| `vehicle-packs/subaru-brz-zc6-2020/sources.yaml` | `00f1de8cc21d77d8e71a8e67d6fa2b097417036561e20f301933b0d1400bafa7` |
| `vehicle-packs/subaru-brz-zc6-2020/states.yaml` | `e34a3cec18b9d9659f32cfba2c3c47c34db2d221d635aa1aafa97152eb6a2c33` |
| `vehicle-packs/subaru-brz-zc6-2020/README.md` | `693b4ae230d02230e5369ec7c7a66414490b5a4bf40c9f15f1312101626776ac` |
| `vehicle-packs/subaru-brz-zc6-2020/procedures/cambio-aceite-y-filtro.md` | `290cb2388a51196b568fbb7d1efcae1cdde66d1049d9cc72ba50991ddc5d17b0` |

Coinciden con los hashes registrados en ADR-0010/T4. El pack `toyota-gt86-zn6` no se ha tocado (hashes de la re-auditoría T4 sin cambio; `pack_hash` `5908cc34…`). PDFs locales: S-011 `75679f723f312d26b948478dbacc15cf5a9cf173400ba3c88f2896e4507f93c5` (293.411.254 bytes; coincide con el prefijo registrado en `sources.yaml`); S-012 `6aea998d4aa7a5932766ef900b8297d85525fa6180ab3c16c593504fbf335297` (10.007.929 bytes; coincide). S-016/S-017 no revertificadas en esta pasada (P).

### 1.3 Comandos ejecutados y resultado (H)
- `npm run validate:packs` → exit 0. BRZ **VÁLIDO**, 0 errores / 0 avisos, 7 fuentes, 23 specs, 1 estado, 0 procedimientos, `pack_hash` `a5474d9b6efc4662d0185287a9cd622cb04d778c7a012ef34117968e7ba90c02`. GT86: 0 errores / 1 aviso `E-UNIT` (`engine_code` nulo; pack congelado, sin cambio).
- `npm test` → exit 0, **103/103** pruebas.
- `node packages/pack-compiler/src/cli.ts vehicle-packs/subaru-brz-zc6-2020 --out "$env:TEMP\gt_qa_prev_g0_20261215" --json` → exit 0. Bundle: `status: draft`; 7 fuentes; 23 specs (**12 `verified` / 6 `unverified` / 5 `quarantine`**); 1 estado (`vehicle.supported_on_jack_stands`: boolean, `initial: false`, `protected: true`, `source_refs: [S-017]`); 0 procedimientos; 0 herramientas; 0 assets; `pack.hash` idéntico al de `validate:packs`. El compilador no emite `E-*` porque hoy ningún paso referencia specs ni estados.
- Entorno: Node v26.3.0, npm 11.16.0.

### 1.4 Base de cada respuesta
- **H** (hechos verificados): citas de página de S-011/S-012 (§2), reglas del compilador y del motor (§2.5, §2.6), estado del pack (§1.2–§1.3).
- **I** (inferencias/lecturas conservadoras): armonización de D-15 en «más de 5 minutos»; extensión de la prohibición de arrancar con gato a «sin soportes de gato»; recomendación de `deprecated` para D-21/D-22; suficiencia de la delegación del usuario para resolver por `deprecated`; elección de modelado de la unión como opcionales.
- **P** (pendientes/no verificado): §4.

## 2. Respuestas a las 7 cuestiones

### 2.1 Cuestión 1 — D-14 `engine.oil.refill_low_to_full`

**Respuesta: SÍ procede elevar `engine.oil.refill_low_to_full` a `verified`.**

**Hechos verificados (H):**
- S-011 p. 1176 (LU-2, leyenda de la ilustración): `*4` marca F, `*5` marca L, `*6` «Approx. 1.0 L (1.1 US qt, 0.9 Imp qt)».
- S-012 p. 358: «Oil quantity (Low → Full) 1.1 qt. (1.0 L, 0.9 Imp. qt.)».
- Ambas fuentes son aplicables a la unidad de referencia (BRZ 2020 EE. UU., 6AT, FA20): S-011 es el manual de servicio 2020 (G4470BE) con la cautela de mercado ya registrada (G0-BRZ-02 cumplido con reservas); S-012 es el Manual del propietario oficial EE. UU. 2020 (MSA5M2006A).
- La magnitud es la **cantidad aproximada entre las marcas L y F** del medidor, no la capacidad de llenado inicial: S-011 p. 13 y S-012 p. 492 dan la capacidad de servicio (5,2 L sin filtro / 5,4 L con filtro; D-01/D-02).

**Condiciones de redacción:**
- `status: verified`; `value: 1.0`; `unit: L`; `source_refs: [S-011, S-012]`; `conditions`: `year: 2020`, `market: Estados Unidos`, `transmission: 6AT`, `engine: FA20`, `applies_to_unit: true`.
- `origin`: «S-011 p. 1176 (LU-2, leyenda de la ilustración: *4 marca F, *5 marca L, *6 «Approx. 1.0 L (1.1 US qt, 0.9 Imp qt)»); S-012 p. 358 («Oil quantity (Low → Full) 1.1 qt. (1.0 L, 0.9 Imp. qt.)»)».
- `conditions.note`: cantidad **aproximada** L→F para rellenar. S-011 p. 1176 no explicita en el texto a qué magnitud corresponde `*6`, pero la leyenda lo asocia a las marcas F/L y S-012 p. 358 lo identifica como «Low → Full». No usar como capacidad de llenado inicial (D-01/D-02) ni como valor de una comprobación de medición.
- `conditions.reservation`: mantener R-1 (declaración del usuario 2026-12-15; licencia externa pendiente) y la cautela de mercado vigente, y añadir: (a) valor aproximado, sin precisión decimal atribuible; (b) no usar en `measurement` (no hay tolerancia ni rango); (c) en el relleno, la instrucción es rellenar hasta F comprobando la varilla (S-011 p. 1176 paso 4 «Fill up to the F line»; S-012 p. 358 «Add engine oil slowly, checking the dipstick»), no vaciar 1,0 L a ciegas.
- **No añadir `tolerance`**: sería inventarla (la cantidad es aproximada y no hay rango publicado); además una spec con `tolerance` numérica no debe usarse como medición de nivel porque el manual no da tolerancia para el nivel (solo marcas L/F).

**Limitación (P):** no se ha inspeccionado visualmente la ilustración de S-011 p. 1176; la lectura de la leyenda procede del texto extraído y se contrasta con S-012 p. 358, que fija la semántica L→F.

### 2.2 Cuestión 2 — D-15 `engine.oil.level_check_wait_time`

**Respuesta: SÍ — armonizar en «más de 5 minutos» (umbral mínimo) y elevar a `verified`; representarlo como parámetro de paso (`wait_time` → `@spec(engine.oil.level_check_wait_time)`), no como check `measurement`.**

**Hechos verificados (H):**
- S-011 p. 1176 (LU-2, paso 6): «Five minutes after stopping the engine, check that the engine oil level is between the L and F marks».
- S-012 p. 357: «Park the vehicle on level ground. After warming up the engine and turning it off, wait more than five minutes for the oil to drain back into the bottom of the engine».
- S-012 p. 492: «Warm up and turn off the engine, wait more than 5 minutes, and check the oil level on the dipstick».

**Análisis (I):** la diferencia es de redacción, no de sustancia: «more than five minutes» (S-012) es un umbral mínimo que satisface «five minutes after stopping» (S-011) y es la lectura conservadora (esperar más evita lecturas falsamente bajas y sobrellenados). No procede `quarantine` (reservado a conflicto de seguridad no resoluble): se armoniza en **«más de 5 minutos»**. La promoción a `verified` se apoya en S-011 p. 1176 + S-012 pp. 357 y 492.

**Representación y condiciones:**
- `status: verified`; `source_refs: [S-011, S-012]`; `conditions`: 2020 / Estados Unidos / 6AT / FA20 / `applies_to_unit: true`.
- Opción preferida: `value: "> 5"` (cadena, con comillas en YAML) y `unit: min`; `label` y `note` que digan «más de 5 minutos (umbral mínimo)». El registro `units.ts` admite `min` en la dimensión `time` y el esquema admite `value` textual; el motor acepta una spec textual como parámetro `@spec(...)`.
- Alternativa admisible: `value: 5` con `unit: min` **solo si** `label` y `conditions.note` dicen inequívocamente «más de 5 minutos (umbral mínimo)» y la instrucción del Step dice «espere más de 5 minutos». En UI/checklist nunca debe mostrarse «5 min» como valor exacto.
- `origin`: citas de S-011 p. 1176 y S-012 pp. 357 y 492 (las tres). `note`: documentar la diferencia de redacción y la armonización conservadora. `reservation`: R-1 + cautela de mercado + discrepancia menor armonizada.
- **No usar `measurement` sobre D-15** (ni sobre D-14): el check `measurement` exige `tolerance`; sin ella el compilador emite `E-SPEC-UNVERIFIED` (error si el procedimiento es ejecutable; **aviso** si es draft, lo que rompería el requisito 0 errores/0 avisos) y el motor rechaza la medición por falta de tolerancia válida (código real `rejected_unit`, `packages/sim-core/src/engine.ts:1167-1187`; el texto de `semantics.ts:582` lo llama `tolerance_missing`). Un parámetro de paso, en cambio, no lleva tolerancia: el motor solo compara la clave y el valor `@spec(...)`.
- **No añadir `tolerance`** a D-15 (sería inventarla).
- Consecuencia para el paso de nivel: no modelarlo como `action_type: measure` con check `measurement` si no existe una spec numérica con tolerancia (no existe para el nivel L/F: el manual solo da marcas). Usar `inspect` o `verify` con instrucción citando LU-2 (S-011 p. 1176; S-012 pp. 357-358 y 492) y, si se quiere trazabilidad del tiempo de espera, el parámetro `wait_time: "@spec(engine.oil.level_check_wait_time)"`.

### 2.3 Cuestión 3 — Precondiciones de arranque y comprobación de fugas (G0-BRZ-06)

**Respuesta: SÍ — la evidencia existente es suficiente y verificable con página**, combinando S-011 con el Manual del propietario oficial S-012 (fuente ya registrada y aplicable al pack).

#### 2.3.1 Hechos verificados (H) con página
- **S-011 p. 1180**: «6. Engine oil level check (Refer to LU - 2)»; «7. Engine oil leakage check (1) Start the engine and make sure that there is no oil leakage at the connected and tightened portions where the work has done». La página **no da precondiciones propias de arranque**.
- **S-011 p. 1179**: llenado del aceite e instalación de la tapa de llenado (paso de montaje); SST del filtro 18332AA020 y par del filtro 14 N·m; unión del filtro condicional («Perform this operation as necessary») a 45 N·m.
- **S-012 p. 360** (CAUTION «When replacing the engine oil»): no verter aceite sobre componentes; evitar el sobrellenado; comprobar el nivel en la varilla cada vez que se rellena; asegurarse de que la tapa de llenado queda bien apretada.
- **S-012 p. 453** («Before jacking up the vehicle»): lugar seguro en superficie dura y plana; freno de estacionamiento aplicado; palanca en **P** (AT) / **R** (MT); motor apagado; luces de emergencia.
- **S-012 p. 462** (WARNING del gato): usar el gato solo para cambiar neumáticos/cadenas; ninguna parte del cuerpo bajo un vehículo sostenido solo por el gato; «**Do not start or run the engine while your vehicle is supported by the jack**»; «Use a jack stand if it is necessary to get under the vehicle». No define puntos de apoyo con soportes de gato.
- **S-012 pp. 172-173** (arranque con botón/keyless; variante AT, la única aplicable al pack 6AT): «Check that the parking brake is set. Check that the select lever is set in P. If the select lever is not set in P, the engine may not be started. Firmly depress the brake pedal. … Press the push-button ignition switch shortly and firmly». (La variante MT de p. 173 — punto muerto + embrague — queda fuera del alcance 6AT.)
- **S-012 p. 182** (versión sin botón, con llave; AT): «Check that the parking brake is set. Check that the select lever is set in P. Firmly depress the brake pedal. Turn the engine switch to the “START” position to start the engine».
- **Nivel tras parar**: S-011 p. 1176 (paso 6) y S-012 pp. 357 y 492 (espera de más de 5 minutos; §2.2).

**Variante de arranque (H + I):** el `unit_profile` no declara `trim` y ni el pack ni el procedimiento distinguen botón de arranque frente a llave. Por tanto hay que **citar ambas variantes** (pp. 172-173 con botón; p. 182 con llave) o condicionar la instrucción («según equipamiento: botón de arranque o llave»); no se puede asumir una sola.

#### 2.3.2 Lectura conservadora «sin gato ni soportes» (H vs I)
- **H:** S-012 p. 462 prohíbe literalmente arrancar o hacer funcionar el motor con el vehículo sostenido por **el gato**; exige usar **jack stand** si hay que ponerse bajo el vehículo; p. 453 exige vehículo detenido, freno de estacionamiento, P (AT) y motor apagado antes de elevar.
- **I (precaución conservadora de QA, no cita literal):** no consta en las páginas revisadas una frase que prohíba expresamente arrancar con el vehículo sostenido por **soportes de gato**. Se adopta la regla segura: **bajar el vehículo al suelo y retirar el gato y los soportes antes de arrancar**; un vehículo sobre soportes no es un estado de marcha (el manual solo prevé el gato para cambiar neumáticos y los soportes para trabajar debajo).
- **Redacción obligatoria:** distinguir la cita literal de la precaución añadida; no atribuir a S-012 p. 462 una frase sobre soportes de gato que no dice. P2-03.

#### 2.3.3 ¿Spec nueva o Step? — Recomendación: ambas cosas coherentes
1. **Spec textual nueva `engine.oil.start_and_leak_check_preconditions`** en la lista de specs de `vehicle.yaml`:
   - `label`: «Precondiciones de arranque y comprobación de fugas tras el cambio de aceite (FA20)».
   - `value` (texto resumido): p. ej. «Vehículo en el suelo sin gato ni soportes de gato; motor apagado; freno de estacionamiento aplicado; palanca en P; pedal del freno pisado; tapa de llenado instalada; nivel comprobado tras más de 5 minutos».
   - `unit`: «condición de seguridad» (unidad textual; el fixture usa la misma unidad para la spec textual de soportes).
   - `status: verified`; `source_refs: [S-011, S-012]`; `conditions`: 2020 / Estados Unidos / 6AT / FA20 / `applies_to_unit: true`.
   - `origin`: S-011 p. 1180 (arranque y comprobación de fugas), S-011 p. 1179 (llenado y tapa), S-011 p. 1176 y S-012 pp. 357/492 (nivel), S-012 p. 360 (tapa apretada, sin sobrellenar, comprobar varilla), S-012 p. 453 (superficie dura y plana, freno, P, motor apagado), S-012 p. 462 (no arrancar con el gato; jack stand si hay que ponerse debajo), S-012 pp. 172-173 y 182 (freno aplicado, P, pisar el pedal del freno, botón o llave).
   - `note`: composición de la redacción, las dos variantes de arranque y la distinción entre la prohibición literal del gato (p. 462) y la precaución conservadora sobre soportes.
   - `reservation`: R-1 + cautela de mercado + precisión de la redacción.
   - **Sin `tolerance`** (textual; no usable en `measurement`).
2. **Reflejo en el Step:** instrucción y `hints` del paso de arranque (`action_type: start_engine`) y del paso de comprobación de fugas (`inspect`/`verify`) con el texto exacto §2.3.4; referencia a la spec en `hints` o como parámetro textual (`@spec(engine.oil.start_and_leak_check_preconditions)`), si el Archivista decide usarla como parámetro (claves de `parameters` admitidas por el esquema: `^[a-z][a-z0-9_]*$`).
3. **Gates de estado (v0.1):** solo pueden expresarse sobre estados booleanos declarados en `states.yaml`. En draft pueden añadirse `safety_gate` sobre estados auxiliares con `initial: true` (freno de estacionamiento aplicado, palanca en P, motor apagado); **no** puede expresarse todavía «vehículo en el suelo y sin soportes» (P2-01/P2-02). La spec textual **no sustituye** al gate del motor: deja la trazabilidad y la instrucción verificables; el gate ejecutable exige el cambio de contrato/ADR (v0.2) antes de G1.

#### 2.3.4 Texto recomendado de la precondición (para `value` de la spec y `hints`)
«Antes de arrancar: (1) vehículo en el suelo, sin gato ni soportes de gato bajo el vehículo — S-012 p. 462 prohíbe arrancar con el vehículo sostenido por el gato; por precaución conservadora el pack exige además retirar los soportes y bajar el vehículo al suelo —; (2) motor apagado antes del arranque; (3) freno de estacionamiento aplicado y palanca selectora en P (S-012 pp. 172-173, 182 y 453); (4) aceite llenado y tapa de llenado instalada (S-011 p. 1179; S-012 p. 360); (5) pisar firmemente el pedal del freno y accionar el botón de arranque (versión push-button) o girar la llave a START (versión con llave) (S-012 pp. 172-173 y 182). Tras arrancar, comprobar que no hay fugas en las uniones y tapones intervenidos (S-011 p. 1180); tras parar el motor, esperar más de 5 minutos y comprobar el nivel (S-011 p. 1176; S-012 pp. 357 y 492).»

### 2.4 Cuestión 4 — G0-BRZ-09: resolución de `quarantine` y candidatos S-016

**Respuesta: SÍ — procede pasar D-17, D-18, D-19, D-20 y D-23 a `deprecated` con motivo explícito y rastro; es recomendable hacer lo mismo con D-21 y D-22 (admitido dejarlos `unverified`). D-14 y D-15 pasan a `verified` (§2.1, §2.2). D-12 y D-13 siguen `unverified` y no bloquean G0-BRZ mientras no se usen en pasos ejecutables ni se presenten como verificados.**

| Spec | Estado actual | Motivo de `deprecated` (que debe quedar escrito en `conditions.note`/`reservation`) | Fuente aplicable que lo supera |
|---|---|---|---|
| D-17 `lift.jacking.preconditions_s016` | `quarantine` | Fuente S-016 (86 MY 2017 EE. UU., no oficial, `applies_to_unit: false`) no aplicable; su §3(e) (soltar freno y palanca en N) contradice S-012 p. 453/462; las precondiciones aplicables ya están en S-012 p. 453 (superficie dura y plana, freno, P en AT, motor apagado) y p. 462 (jack stand; no arrancar con el gato); §3(e) excluida por ADR-0010 | S-012 pp. 453, 462; ADR-0010 |
| D-18 `engine.oil.drain_plug_torque_s016` | `quarantine` | 42 N·m de XFN4 (no oficial, 86 MY 2017) superado por 41,7 N·m de S-011 pp. 935, 1178 y 1188 (2020, FA20) | D-05 (S-011 pp. 935, 1178, 1188) |
| D-19 `engine.oil.filter_sst_s016` | `quarantine` | SST 09228-22020 (XFN4) superado por SST 18332AA020 de S-011 p. 1179 | D-08 (S-011 p. 1179) |
| D-20 `engine.oil.quality_s016` | `quarantine` | API SL/SM «energy-conserving», SN «resource-conserving» o ILSAC (XFN4) superado por API SN/SN PLUS Resource Conserving o ILSAC GF-5 de S-011 p. 13 y S-012 p. 492 (0W-20) | D-04 (S-011 p. 13; S-012 p. 492) |
| D-23 `engine.oil.drain_sequence_s016` | `quarantine` | Secuencia de XFN4 (no aplicable) superada por S-011 pp. 935, 1178-1180, 1188 y S-012; en S-011 p. 1179 la unión del filtro es condicional («Perform this operation as necessary»), no paso numerado obligatorio | S-011 pp. 935, 1178-1180, 1188; S-012 |
| D-21 `engine.oil.capacity_dry_fill_s016` | `unverified` | 6,3 L en seco de XFN4 no aplicable (no consta en S-011 p. 13 ni en S-012 pp. 492/560); capacidad en seco no es cantidad de servicio; recomendable `deprecated` por coherencia y limpieza de recuentos; `unverified` admisible si no se usa | — |
| D-22 `engine.oil.filter_union_socket_s016` | `unverified` | Vaso de 24 mm de XFN4 no aplicable (S-011 p. 1179 no da medida de vaso); recomendable `deprecated`; `unverified` admisible | — |

**Cómo ejecutar los `deprecated` (condiciones):**
- **No borrar** ninguna spec ni S-016: `status: deprecated`; se conserva `source_refs: [S-016]`, `conditions.applies_to_unit: false` y los valores candidatos como rastro histórico; se reescriben `conditions.note` y `reservation` con el motivo, la fuente que supera el dato y la fecha (2026-12-15), eliminando la frase histórica de F-T4b-01 (P3-01).
- **`deprecated` sigue bloqueando:** el compilador lo trata como no `verified` (`status !== "verified"` → `E-SPEC-UNVERIFIED`, error en ejecutable y aviso en draft; `semantics.ts:551-560`); `docs/03` §4.2 y `packages/viewer-2d/README.md:270` lo definen como «bloquea pasos nuevos; se conserva historial». Por tanto no puede citarse en pasos, parámetros ni checks (ni siquiera en draft, para mantener `validate:packs` en 0 errores / 0 avisos).
- **`sources.yaml`:** S-016 se mantiene registrada como fuente no oficial aportada por el usuario, `applies_to_unit: false`, con nota de que sus candidatos D-17…D-23 quedan `deprecated` y no se usan; S-017 y ADR-0010 no cambian.
- **Recuentos resultantes (23 specs):** con D-21 y D-22 también `deprecated` → **14 `verified` / 2 `unverified` / 0 `quarantine` / 7 `deprecated`**; si D-21 y D-22 quedan `unverified` → 14 / 4 / 0 / 5. Actualizar todos los textos y recuentos (P3-03).
- **Registro de la decisión:** recomendar a Mavis un ADR (p. ej. ADR-0011 «resolución por deprecación de candidatos S-016 no aplicables al BRZ 2020») o, como mínimo, acta de decisión en `docs/` con fecha y responsable (Mavis y Archivista, con visto bueno de QA en este dictamen). No es cambio de esquema (regla 9 no lo exige formalmente), pero la deprecación de 5–7 candidatos es una decisión de dominio que conviene dejar registrada y enlazada desde S-016/vehicle.yaml.
- **¿Cierra G0-BRZ-09?** Sí, a efectos de conflictos abiertos: los valores de S-016 quedan fuera de uso y superados por S-011/S-012; las contradicciones pasan a estar resueltas por deprecación, no pendientes. QA seguirá comprobando que los textos no presenten D-17…D-23 como candidatos activos ni como datos usables.

**Sobre la delegación del usuario (2026-12-15) «Hazlo persistente a tu criterio hasta terminar G0-BRZ y poder pasar a G1, si hace falta busca todo por internet»:**
- **I:** la delegación es suficiente para esta resolución por `deprecated` porque es conservadora (no eleva ningún dato de otra unidad/mercado, no borra rastro, es reversible, no relaja reglas, no cambia licencias y no sustituye el PASS de QA). No hace falta confirmación expresa del usuario ítem por ítem.
- **Límites de la delegación:** no autoriza a promover D-17…D-23 a `verified`, ni a usarlos como datos críticos, ni a marcar `validated` / `executable: true` (eso requiere veredicto separado del Verificador y, para la secuencia completa, ADR v0.2); tampoco resuelve R-1/licencias ni autoriza fuentes no admitidas (la política del pack excluye espejos, foros, Scribd, ManualsLib y copias no autorizadas).
- **¿Buscar por internet?** No es necesario para estas 7 cuestiones: las fuentes aplicables que superan los valores de S-016 ya están en el pack (S-011 y S-012). Si en el futuro se trajera una fuente nueva, debería registrarse con URL, fecha de acceso y SHA-256 y pasar por dictamen antes de usarse.

### 2.5 Cuestión 5 — G0-BRZ-07 en fase draft: modelado de soportes y `safety_gate == false`

**Respuesta: SÍ se admite el modelado (a) en draft sin `E-*`, con las precisiones siguientes. El vacío de contrato v0.1 que impide la secuencia completa es real y exige ADR antes de la sesión guiada de G1.**

#### 2.5.1 Paso de colocación de soportes (admitido)
- `action_type: place_tool`; `tool` declarada en `tools/*.yaml` con `id`, `name`, `type` (enum admitido) y **`safety_equipment: true`** (p. ej. `tool.jack_stands`; patrón del fixture: `tool.example_stand`, `safety_equipment: true`).
- `parameters: { support_points: "@spec(lift.support_points.jack_stand_locations_s016)" }` — spec `verified` y aplicable (T4, S-017) → no `E-SPEC-*`; namespace reservado cumplido (`semantics.ts:723` exige `@spec(lift.support_points.*)`).
- `checks`: `{ type: tool_required, tool: tool.jack_stands }` (obligatorio: es el eje del gate S-02) y, opcionalmente, `safety_gate` sobre estados auxiliares (`... == true`).
- `preconditions`: **no vacías** (`semantics.ts:796`), con estados declarados en `states.yaml` **distintos del protegido** (el protegido es el efecto, no la precondición). Recomendado declarar estados auxiliares no protegidos, booleanos, justificados con página y con `source_refs`: `vehicle.parking_brake_set` (S-012 pp. 172-173, 182, 453), `vehicle.shift_in_park` (S-012 p. 453, AT), `vehicle.engine_off` (S-012 p. 453), `vehicle.level_hard_surface` (S-011 p. 1176 «nivelada»; S-012 p. 453 superficie dura y plana). Patrón del fixture: estados auxiliares con `initial: true` que describen la condición de partida (`example.parking_brake_set`, initial `true`). Si se declara `initial: true`, la `description` y la instrucción/checklist deben indicar que el usuario debe verificarlo; si se prefiere `initial: false`, hace falta un paso previo con `effects` (estados no protegidos: permitido en draft) que los active. No dar por hecha una acción de seguridad sin instrucción verificable.
- `effects: []` en draft: activar `vehicle.supported_on_jack_stands` con el procedimiento no `validated` + `executable: true` produce `E-SAFETY-GATE` (`semantics.ts:778`).
- `visual_bindings.schematic_2d`: asset existente en `assets/*.svg` y `node_id` presente (`E-VISUAL-2D`); para la ilustración genérica de soportes, usar el nodo ilustrativo previsto en el contrato 2D (`packages/viewer-2d/README.md` §3.4/§3.6; **comprobar el `node_id` exacto contra el SVG al redactar**, P).
- **Pasos bajo el vehículo** (`drain`, `loosen`, `remove`, `install`, `torque`, `lubricate`, `fill`, etc.): todos deben llevar `vehicle.supported_on_jack_stands` en `preconditions`. El compilador lo exige para `drain` (`semantics.ts:805-807`) y para todos los pasos posteriores a una activación (`semantics.ts:810-825`); en draft sin activación la segunda regla no se dispara, pero **QA exige la precondición en todos los pasos posteriores a la colocación**, incluidos filtro, unión, tapón y relleno, por coherencia con el gate S-02.
- **Entidades declaradas:** `target` de cada Step debe ser un `Part` declarado en `parts/*.yaml` (`id, name, system, replaceable, spec_refs`); las herramientas usadas, en `tools/*.yaml` (`id, name, type, safety_equipment`); los consumibles, en `consumables/*.yaml` (`id, name, spec_refs`); `procedure.tools/parts/consumables/prerequisites` deben referenciar entidades/estados existentes (`E-REF` si no).
- **Manifiesto y forma del Procedure:** `id, title, system, risk, status, steps, prerequisites, tools, parts, consumables, final_checks`; `title`, `status` y `risk` deben coincidir con la entrada de `pack.yaml` (`E-MANIFEST`, `semantics.ts:652-661`). El `document` actual `procedures/cambio-aceite-y-filtro.md` puede mantenerse mientras `executable: false` (`semantics.ts:498-500` exige que exista); si se cambia a un `.yaml`, debe apuntar al archivo estructurado real (`semantics.ts:507-508`).

#### 2.5.2 `safety_gate` con `vehicle.supported_on_jack_stands == false` en el paso de arranque
- **Compila (H):** la gramática `<estado> == true|false` con estado booleano declarado es válida (`semantics.ts:587-632`); el compilador no comprueba contradicciones semánticas.
- **Pero en v0.1 no puede ser un gate efectivo (H):** los efectos solo asignan `true` (`engine.ts:1238-1285`; `docs/schemas/vehicle-pack.v0.1.schema.json:1417-1424`), no existe efecto de desactivación ni acción de retirada/bajada (`docs/03-arquitectura.md:95`: 14 acciones sin retirada de soportes ni bajada), y el compilador exige `vehicle.supported_on_jack_stands` en la precondición de **todos** los pasos posteriores a la activación (`semantics.ts:810-825`), incluido el arranque. Si el estado está activo, la regla `== false` es siempre falsa → bloqueo `safety_gate_failed` (`engine.ts:951`). En un draft con `effects: []` la regla pasaría, pero no hay sesión ejecutable (el motor rechaza el pack `draft`; `engine.ts:720-795`) y ofrece una apariencia de gate ejecutable que la propia regla de compilación contradice.
- **Recomendación de QA:** **no usar la regla `== false` en el draft**; llevar la precondición al texto verificado de la spec `engine.oil.start_and_leak_check_preconditions` y a `instruction`/`hints` del Step, y documentar en el procedimiento/README que el gate ejecutable de «vehículo en el suelo» queda pendiente del contrato v0.2. Si aun así se incluye la regla, debe marcarse explícitamente como placeholder no ejecutable y QA no la aceptará como evidencia de gate real.

#### 2.5.3 Vacío de contrato v0.1 (hallazgo P2-01, H)
- `Step.effects` en v0.1 asigna `true` de forma inmutable; no hay forma de volver a `false` (`engine.ts:1238-1285`; esquema `vehicle-pack.v0.1.schema.json:1417-1424`).
- No existe acción `remove_tool` / `lower_vehicle` entre las 14 de `actionType` (`docs/03-arquitectura.md:95`).
- `semantics.ts:810-825`: tras la activación, todos los pasos posteriores deben exigir `vehicle.supported_on_jack_stands`, lo que impide un paso de arranque en el suelo después de trabajar con soportes.
- El fixture de referencia (`packages/sim-core/test/fixtures.ts:100-234`) modela precisamente un servicio que permanece con vehículo sostenido hasta `final_checks`; confirma que v0.1 solo cubre ese caso.
- **Consecuencia:** el procedimiento completo subir/apoyar → trabajar → bajar/retirar → arrancar en el suelo → comprobar fugas no puede ser `executable: true` en v0.1. No bloquea el G0-BRZ en draft (el procedimiento queda `draft`/`executable: false` y el vacío se documenta), pero **bloquea la sesión guiada de G1** hasta un ADR de cambio de contrato (v0.2 o enmienda de ADR-0003). Propuesta para el ADR: efecto de desactivación con los mismos requisitos de seguridad que la activación (paso validated/executable, tool `safety_equipment: true`, `support_points` verificado, precondiciones, efecto solo `false`), reglas de compilador que permitan la precondición protegida solo entre activación y desactivación, que exijan un gate «vehículo en el suelo» (`== false` o estado equivalente) en `start_engine`, y que prohíban `start_engine` con el estado protegido activo. No es competencia del Archivista editar el código: debe registrarse como pendiente de Mavis/Arquitecto del Simulador.

### 2.6 Cuestión 6 — Unión del filtro condicional (S-011 p. 1179)

**Respuesta: SÍ — modelar como pasos `optional: true` explícitos, sin efectos protegidos y sin check `measurement`.**

**Hechos verificados (H):** S-011 p. 1179 documenta que la unión del filtro se desmonta/monta «as necessary» (NOTE «Perform this operation as necessary»), con par de 45 N·m; la vista explosionada de p. 1178 muestra la unión con 45 N·m y el filtro con 14 N·m; S-011 p. 13 y S-012 p. 492 no convierten la unión en paso obligatorio de mantenimiento.

**Modelado recomendado:**
- **Paso opcional de desmontaje:** `action_type: loosen` (o `remove`), `target` = Part declarado de la unión del filtro, `tool` declarada (herramienta de descripción genérica; **no** usar el vaso de 24 mm de D-22, que se depreca), `parameters: {}`, `optional: true`, `preconditions: [vehicle.supported_on_jack_stands]`, `effects: []`, `checks`: opcional `safety_gate` `vehicle.supported_on_jack_stands == true`; `instruction`/`hints` citando S-011 p. 1179 y «solo si es necesario».
- **Paso(s) opcional(es) de montaje y par:** `install` (junta/unión) y `torque` con `parameters: { torque: "@spec(engine.oil.filter_union_torque)" }` (D-06, `verified`); `optional: true`; mismas `preconditions`; `effects: []`.
- **Sin check `measurement`:** D-06 (45 N·m) y D-07 (14 N·m) no declaran `tolerance`; usar `measurement` produciría `E-SPEC-UNVERIFIED` (error en ejecutable; aviso en draft → rompe 0/0) y el motor bloquearía la medición por falta de tolerancia (`rejected_unit`, `engine.ts:1167-1187`). El par se modela como **parámetro** `@spec(...)` del paso `torque`, no como medición.
- **Semántica de la omisión (H):** `skip_step` solo se acepta si `step.optional === true` (`engine.ts:833-851`); al omitir, el paso queda `skipped` y se avanza **sin aplicar efectos**; los pasos opcionales no cuentan en `required_remaining` (`engine.ts:321-343`). Por eso: **no** hacer depender la precondición de un paso posterior de un estado producido por un paso opcional (si se omite, el posterior quedaría bloqueado), y lo más limpio es **no usar efectos** en los opcionales (`effects: []`).
- **¿Hay algún `E-*` con pasos opcionales?** No existe regla que prohíba `optional: true` ni `optional: true` con efectos; en draft, efectos sobre estados no protegidos declarados compilarían, pero efectos sobre el estado protegido darían `E-SAFETY-GATE` (procedimiento no validated+executable). Con `effects: []` no hay `E-*`.
- **Bindings 2D:** cada paso opcional necesita `visual_bindings.schematic_2d` con asset y `node_id` existentes (`E-VISUAL-2D`); comprobar en el SVG original el nodo de la unión del filtro (o crearlo en el asset original con licencia registrada).
- **Presentación:** en la checklist/UI la unión debe aparecer como condicional («solo si es necesario»), nunca como obligatoria; QA lo comprobará en la re-auditoría.

### 2.7 Cuestión 7 — Condiciones y verificaciones antes de la re-auditoría final (G0-BRZ-03/06/07/09/10) y estado del pack en el PASS

**Condiciones que debe cumplir el pack al solicitar la re-auditoría (todas obligatorias):**
1. **G0-BRZ-03 (datos y aplicabilidad):** el 100 % de las specs consumidas por pasos, parámetros, precondiciones y checks en `verified`, aplicables a 2020 / EE. UU. / 6AT / FA20 y con R-1 + cautela de mercado registradas; ninguna dependencia de `unverified`, `quarantine` o `deprecated`. D-16 es la única spec `lift.support_points.*` (verified, S-017); D-14 y D-15 promovidas según §2.1/§2.2; D-06 usada solo como parámetro en paso opcional; D-17…D-23 sin citar; D-12/D-13 no referenciadas. `validate:packs` BRZ debe seguir **0 errores y 0 avisos** (sin `E-SOURCE`, `E-SPEC-UNVERIFIED`, `E-SAFETY-GATE`, `E-STATE-*`, `E-VISUAL-2D`, `E-LICENSE`, `E-REF`, `E-MANIFEST`, `E-UNIT`).
2. **G0-BRZ-06 (secuencia y páginas):** `procedures/*.yaml` con cada paso enlazado a página/fuente: tapa de llenado (S-011 pp. 935, 1188), tapón + junta nueva a 41,7 N·m (S-011 pp. 935, 1178, 1188), filtro/SST/par/fórmula (S-011 pp. 1178-1179; D-07/D-08/D-09/D-10), unión condicional opcional (S-011 p. 1179; D-06), llenado y tapa (S-011 p. 1179; p. 13; D-01/D-03/D-04), nivel LU-2 con D-14/D-15 verificadas (S-011 pp. 1176, 1180; S-012 pp. 357-358, 492), arranque y fugas con precondiciones propias verificadas con página (S-011 p. 1180; S-012 pp. 172-173, 182, 360, 453, 462; spec nueva §2.3) y verificación final (`final_checks`). Sin pasos inferidos ni datos de otra fuente; S-016/S-017 solo mediante D-16 (puntos de apoyo).
3. **G0-BRZ-07 (estructura, estados, 2D y licencias):** `Procedure`/`Step` YAML v0.1 conformes (§2.5.1, §2.6); `states.yaml` con todos los estados booleanos usados (el protegido + auxiliares justificados con página y `source_refs`); `visual_bindings.schematic_2d` para cada paso sin `E-VISUAL-2D`; asset SVG original en `assets/lubrication-2d.svg` (u homólogo) con `origin`, `author`, `license` y `sha256` verdaderos en `assets/licenses.yaml` sin `E-LICENSE` (ver P3-05: la licencia de publicación del SVG sigue pendiente de decisión del usuario; la entrada debe registrar esa situación con veracidad, sin inventar licencia); 3D no es requisito (`visual_3d_optional: true`); `target`, `tool`, `parts`, `consumables` declarados; la unión del filtro nunca como paso obligatorio; sin `safety_gate` engañoso `== false` (P2-02).
4. **G0-BRZ-09 (contradicciones):** D-17…D-23 resueltos como `deprecated` motivados (o D-21/D-22 `unverified`), cero `quarantine`; D-14/D-15 `verified`; coherencia de valores, unidades, pares, SST, condicionalidad y capacidades entre fuentes, specs, pasos y documentación; contradicciones menores documentadas; textos y recuentos actualizados (P3-01, P3-02, P3-03); sin frases que presenten S-016/S-017 como aplicables salvo D-16.
5. **G0-BRZ-10 (PASS de cierre):** nuevo informe de QA con veredicto **PASS de G0-BRZ**, sin P0/P1 abiertos (P2/P3 corregidos o planificados con responsable), con lo no verificado declarado; registro por Mavis en `docs/04` y `docs/08` y por el dueño del pack en `pack.yaml` (`last_reviewed`, `last_review_report`) y README.

**Estado que debe tener el pack en el momento del PASS de G0-BRZ:**
- **El pack sigue `status: draft` y el procedimiento `status: draft` + `executable: false`.** Un PASS de G0-BRZ **no** equivale a `validated` ni autoriza sesión guiada o examen: esas transiciones requieren veredicto separado del Verificador y, para el procedimiento completo, el ADR v0.2 (P2-01).
- `pack_hash` nuevo (cambia al editar `vehicle.yaml`, `pack.yaml`, README, etc.) y debe comunicarse a Mavis para T5 y para las pruebas de integración.
- El aviso persistente literal vigente se conserva sin cambios (`pack.yaml` title/description; `README.md:3`). No se inventan datos para «cerrar»: lo que siga sin fuente queda en `pending`.

**P3 que QA espera corregidos en la misma pasada (o justificados):** F-T4b-01 (P3-01), F-T4b-02 (P3-02), textos y recuentos (P3-03), actualización del README de `viewer-2d` por Mavis/UX (P3-04) y registro veraz de licencia del SVG (P3-05).

## 3. Hallazgos ordenados por severidad

Escala usada: **P0** = dato crítico falso o no verificado que el motor/checklist podría ejecutar o mostrar como verificado (riesgo directo de daño o decisión errónea en el coche real); **P1** = bloqueo de criterio de aceptación G0-BRZ o dato crítico con trazabilidad rota; **P2** = defecto o vacío de contrato/seguridad que debe resolverse antes de la siguiente fase (validación/ejecución/sesión guiada) pero no impide el draft ni la re-auditoría de gate si queda documentado; **P3** = documental o de coherencia sin impacto de seguridad.

### P1-01 (P1, vigente, ya seguido) — G0-BRZ-06, 07 y 09 abiertos en el estado auditado
- **Condición que lo dispara:** estado auditado con 0 procedimientos estructurados, D-14/D-15 `unverified`, 5 candidatos `quarantine` y procedimiento `draft` / `executable: false` (hashes §1.2).
- **Impacto observado:** `validate:packs` sale 0 (0 errores / 0 avisos; 23 specs; 7 fuentes; 1 estado; 0 procedimientos), pero no existe secuencia estructurada (06), ni estructura/estados/bindings 2D (07), ni resolución de conflictos (09); el motor no permite sesión (pack `draft` → rechazo sin efectos; `engine.ts:720-795`, por lectura de código). G0-BRZ-05 sí está cumplido (re-auditoría T3); 03 y 08 parciales; 10 pendiente de PASS.
- **Evidencia:** `pack.yaml:27`; `vehicle.yaml:587-652, 693-909`; `states.yaml:1-9`; salida CLI §1.3 (procedures 0; 12/6/5).
- **Cierre:** aplicar §2.1–§2.6 y pedir re-auditoría.

### P2-01 (P2, nuevo confirmado) — v0.1 no permite desactivar el estado protegido ni modelar la bajada del vehículo
- **Condición:** cualquier intento de modelar elevar/apoyar → trabajar → bajar/retirar soportes → arrancar en el suelo → comprobar fugas como procedimiento ejecutable.
- **Impacto observado:** `Step.effects` solo asigna `true`; no hay efecto de desactivación ni acción de retirada/bajada; el compilador propaga la precondición protegida a todos los pasos posteriores a la activación. Un procedimiento ejecutable no puede arrancar el motor en el suelo tras trabajar sobre soportes; v0.1 solo cubre procedimientos que permanecen sostenidos (fixture de referencia). Bloquea la sesión guiada de G1, no el G0-BRZ en draft si se documenta.
- **Evidencia:** `packages/sim-core/src/engine.ts:1238-1285`; `packages/pack-compiler/src/semantics.ts:802-825`; `docs/schemas/vehicle-pack.v0.1.schema.json:1417-1424`; `docs/03-arquitectura.md:95`; `packages/sim-core/test/fixtures.ts:100-234`.
- **Acción:** ADR de cambio de contrato (v0.2 o enmienda de ADR-0003) antes de G1; no lo edita el Archivista.

### P2-02 (P2, nuevo confirmado) — `safety_gate` `vehicle.supported_on_jack_stands == false` compila pero no puede cumplirse como gate efectivo en v0.1
- **Condición:** paso de arranque/verificación con `safety_gate` `vehicle.supported_on_jack_stands == false` en un procedimiento que active el estado protegido.
- **Impacto observado:** con el estado activo la regla es siempre falsa → bloqueo `safety_gate_failed`; además el compilador exige la precondición `vehicle.supported_on_jack_stands` en todos los pasos posteriores a la activación, incluido el arranque, contradiciendo el requisito de arrancar en el suelo. En draft sin activación la regla pasaría, pero no hay sesión ejecutable: apariencia de gate con semántica incoherente.
- **Evidencia:** `packages/pack-compiler/src/semantics.ts:587-632, 810-825`; `packages/sim-core/src/engine.ts:951, 1238-1285`.
- **Acción:** no usar `== false` en draft; documentar la precondición en la spec textual verificada y en instrucción/hints; dejar constancia de la limitación v0.1.

### P2-03 (P2, nuevo confirmado) — La prohibición de arrancar «sin soportes de gato» no es literal de S-012 p. 462 (que cita el gato)
- **Condición:** si la spec/paso atribuye a S-012 p. 462 la prohibición de arrancar con el vehículo sostenido por soportes de gato sin distinguir cita literal y precaución añadida.
- **Impacto observado:** sobre-atribución de fuente (trazabilidad) y posible lectura de que el manual autoriza arrancar sobre soportes (no lo dice; p. 462 exige jack stand si hay que ponerse bajo el vehículo y p. 453 exige vehículo detenido, freno, P y motor apagado antes de elevar). La regla segura es bajar el vehículo al suelo y retirar gato y soportes antes de arrancar.
- **Evidencia:** S-012 p. 462 («Do not start or run the engine while your vehicle is supported by the jack»; «Use a jack stand if it is necessary to get under the vehicle»); S-012 p. 453; S-011 p. 1180 (sin precondiciones propias).
- **Acción:** redacción exacta §2.3.2/§2.3.4 en la spec y en los hints.

### P3-01 (P3, confirmado, ya señalado en T4) — F-T4b-01: frases históricas en las reservas de D-17…D-23
- **Condición:** `conditions.reservation` de D-17…D-23 (`vehicle.yaml:720-722, 751-753, 782-784, 813-815, 844-846, 875-877, 906-908`) afirma «D-16, D-21 y D-22 siguen unverified sin elevar y D-17, D-18, D-19, D-20 y D-23 están en quarantine», cuando D-16 ya es `verified` (dictamen T4).
- **Impacto observado:** contradicción textual y con los recuentos; reescribir en la misma pasada al pasar a `deprecated`.
- **Evidencia:** `vehicle-packs/subaru-brz-zc6-2020/vehicle.yaml:720-722` (y las 6 ubicaciones citadas).

### P3-02 (P3, confirmado, ya señalado en T4) — F-T4b-02: `README.md:125` agrupa mal las figuras complementarias de XF8S
- **Condición:** `README.md:125` presenta `D103831E01`, `D105083E02` y `D105261E01` como «(§5, posiciones A, solo contexto no convalidado)»; según la re-auditoría T4, `D103831E01` es detalle `*1` de §3, `D105083E02` es §4 y solo `D105261E01` es §5 (posiciones A no convalidadas).
- **Impacto observado:** imprecisión documental de trazabilidad; corregir al reescribir la fila (verificar contra S-017).
- **Evidencia:** `vehicle-packs/subaru-brz-zc6-2020/README.md:125` (y lista de figuras en `README.md:65`); `docs/reviews/2026-12-15-reauditoria-t3-pack-brz-soportes.md` (F-T4b-02; no reextraído de la app en esta pasada, P).

### P3-03 (P3, confirmado) — Textos y recuentos desactualizados tras el T4 y pendientes de esta pasada
- **Condición:** tras la implementación T4 y antes de aplicar este dictamen, el pack conserva textos y recuentos anteriores: `pack.yaml` (comentarios 12 y 22; 43, 52, 75, 81, 83-84 «G0-BRZ-05 pendiente de re-auditoría QA» cuando ya está cumplido; 95, 98, 100 «precondiciones de arranque sin verificar», «unión condicional sin modelar», «procedimiento estructurado y bindings 2D sin redactar»; blockers 131-147, 152, 158-167); `vehicle.yaml` (5, 8, 129, 587-652, 659, 693-909, 922, 930); `sources.yaml` (5; 288, 397, 440, 534 «pendientes de dictamen solo para la promoción de sus propias specs»); `README.md` (17, 65, 119, 125, 133, 142, 147, 162); `procedures/cambio-aceite-y-filtro.md` (6, 8, 17, 22, 49, 55-56, 58, 67-68, 76, 111, 114, 121, 135).
- **Impacto observado:** incoherencia entre el estado aplicado y la documentación; actualizar estados, motivos, recuentos (14/2/0/7 o 14/4/0/5), pendientes de arranque/unión y «T3/T4 pendiente de re-auditoría» en la misma pasada. Conservar intacto el aviso persistente literal (`README.md:3`; `pack.yaml` title/description).
- **Evidencia:** líneas citadas (ver §5 para `Select-String`).

### P3-04 (P3, confirmado) — `packages/viewer-2d/README.md` quedará desactualizado tras aplicar este dictamen
- **Condición:** `packages/viewer-2d/README.md:36` (bloqueo por «precondiciones de arranque y comprobación de fugas con página (S-011 p. 1180 no las da)», «unión condicional del filtro sin modelar en el YAML», «LU-2 (D-14 y D-15 `unverified`)») y `:401`, `:422` (tabla de pasos: D-14/D-15 `unverified` y `tolerance_missing`) dejarán de ser ciertos cuando el Archivista aplique §2.1–§2.3 y §2.6.
- **Impacto observado:** documentación de UX contradiciendo el pack; **no es propiedad del Archivista** (propiedad de `workshop-ux-3d`/Mavis): pedir a Mavis que lo actualice en la misma pasada.
- **Evidencia:** `packages/viewer-2d/README.md:36, 401, 422` (texto actual leído en esta pasada).

### P3-05 (P3, confirmado) — El registro de licencia del SVG 2D debe ser veraz: el compilador no valida que la licencia sea real
- **Condición:** al añadir `assets/lubrication-2d.svg` y `assets/licenses.yaml` para G0-BRZ-07. `validate.ts` solo exige `origin`, `author`, `license` no vacíos y `sha256` de 64 hex coincidente con el archivo; no comprueba que `license` sea una licencia existente.
- **Impacto observado:** el asset 2D es obra original del proyecto (SHA-256 declarado, prefijo `cbb255f9a49e…`), pero su **licencia de publicación está pendiente de decisión del usuario** (`packages/viewer-2d/README.md`). Registrar una licencia inventada sería un falso registro legal; la entrada debe decir la verdad («obra original del proyecto; uso interno; licencia de publicación pendiente de decisión del usuario») y `origin`/`author` reales.
- **Evidencia:** `packages/pack-compiler/src/validate.ts` (comprobación de `assets/licenses.yaml`), `packages/viewer-2d/README.md` (licencia pendiente del usuario). No bloquea el draft interno; queda como reserva legal R-1 para distribución (no es asesoría legal).

## 4. Qué queda sin verificar y qué se necesita para verificarlo
- **S-016/S-017 y figuras locales de XF8S (P):** no se han reextraído ni recomputado sus hashes en esta pasada; se acepta la evidencia de T3/T4 y ADR-0010 (incluido el reparto de figuras de F-T4b-02). Para verificarlo: re-inspección local en solo lectura de la app y de las figuras (hashes en `sources.yaml` S-017) o nueva re-auditoría T4 de seguimiento.
- **Inspección visual de ilustraciones de S-011 y S-012 (P):** las citas de §2 proceden de texto extraído de los PDF (`%TEMP%\gt_s011_full.txt`, `%TEMP%\gt_s012.txt`); no se ha comprobado la maquetación ni las ilustraciones (p. ej. la figura de la varilla de S-011 p. 1176). Para verificarlo: abrir las páginas en el PDF local o renderizarlas.
- **Comportamiento de un procedimiento BRZ real en compilador/motor (P):** no existe aún `procedures/*.yaml` del BRZ y por tanto no se ha compilado ni ejecutado ninguno; el análisis de §2.5–§2.6 es por lectura de código y por la suite de 103 pruebas con el fixture sintético. Para verificarlo: compilar y ejecutar en la re-auditoría el procedimiento que redacte el Archivista (CLI `--out` + `npm test`), y pruebas específicas de pasos opcionales.
- **SVG 2D (P):** no se ha renderizado ni inspeccionado `packages/viewer-2d/assets/lubrication-2d.svg` ni comprobado el `node_id` de los nodos (unión del filtro, soportes genéricos); verificar al redactar los bindings contra el asset y `assets/licenses.yaml`.
- **S-013, S-014 y S-015; D-12 y D-13 (P):** fuera del alcance de este dictamen; no se han revisado. No bloquean G0-BRZ mientras no se usen en pasos ejecutables ni se presenten como verificados. Para verificarlo: dictamen específico cuando se aborde plan/intervalo/recordatorio.
- **Licencias (P):** no es asesoría legal. R-1 vigente (S-011: uso interno por declaración del usuario; licencia externa pendiente; R-1 no es licencia) y licencia de publicación del SVG pendiente de decisión del usuario; verificar con asesoría legal cuando se pretenda distribuir.
- **Unidad real del usuario (GT86 2019) y sesión real (P):** fuera del alcance de este pack de referencia; no se ha ejecutado ninguna sesión de usuario ni se han usado datos personales.
- **Extracción de texto (P):** la extracción de PDF puede contener errores puntuales; las citas clave (D-14, D-15) se han contrastado entre S-011 y S-012 y son coincidentes en semántica.

## 5. Anexo — comandos reproducibles (PowerShell)

```powershell
# 1) Validación, pruebas y compilación a carpeta temporal (raíz del workspace)
npm run validate:packs
npm test
node packages/pack-compiler/src/cli.ts vehicle-packs/subaru-brz-zc6-2020 --out "$env:TEMP\gt_qa_prev_g0_20261215" --json

# 2) Huellas del pack y de los PDFs
Get-ChildItem -LiteralPath 'vehicle-packs/subaru-brz-zc6-2020' -Recurse -File | Get-FileHash -Algorithm SHA256
Get-FileHash -Algorithm SHA256 -LiteralPath 'C:\Users\usuario\Documents\DATASET GT86\2020_BRZ_Service_Manual_G4470BE_V1.pdf'
Get-FileHash -Algorithm SHA256 -LiteralPath 'C:\Users\usuario\Documents\GarageTwin\biblioteca-privada\2020_BRZ_Owners_Manual_MSA5M2006A_STIS.pdf'

# 3) Lectura de una página del texto extraído (marcadores ===PAGE N===)
$lineas = [IO.File]::ReadAllLines((Join-Path $env:TEMP 'gt_s012.txt'), [Text.Encoding]::UTF8)
$ini = [Array]::IndexOf($lineas, '===PAGE 462===')
$fin = [Array]::IndexOf($lineas, '===PAGE 463===')
$lineas[($ini+1)..($fin-1)]

# 4) Comprobaciones de coherencia sobre el pack (antes y después de aplicar el dictamen)
Select-String -Path 'vehicle-packs/subaru-brz-zc6-2020/*.yaml','vehicle-packs/subaru-brz-zc6-2020/*.md','vehicle-packs/subaru-brz-zc6-2020/procedures/*' -Pattern 'unverified|quarantine|deprecated|safety_gate|supported_on_jack_stands'
Select-String -Path 'vehicle-packs/subaru-brz-zc6-2020/pack.yaml' -Pattern 'status:|executable:'
Get-FileHash -Algorithm SHA256 -LiteralPath 'docs/reviews/2026-12-15-dictamen-g0-lu2-precondiciones-quarantine.md'
```

## 6. Cierre

**Resumen claro:** las 7 cuestiones quedan respondidas así: (1) D-14 → `verified` (S-011 p. 1176 + S-012 p. 358; cantidad aproximada L→F, sin `tolerance`, no medición); (2) D-15 → armonizar «más de 5 minutos» y `verified` (S-011 p. 1176; S-012 pp. 357 y 492), como parámetro `wait_time` (`@spec`), no como `measurement`; (3) precondiciones de arranque y fugas → sí hay evidencia con página (S-011 p. 1180; S-012 pp. 172-173, 182, 360, 453, 462; S-011 p. 1179): crear `engine.oil.start_and_leak_check_preconditions` verificada y reflejarla en el Step/hints, distinguiendo la prohibición literal del gato (S-012 p. 462) de la precaución conservadora «sin gato ni soportes»; (4) G0-BRZ-09 → D-17, D-18, D-19, D-20 y D-23 a `deprecated` motivados, D-21/D-22 recomendables también `deprecated` (`unverified` admisible), D-12/D-13 siguen `unverified`; la delegación del usuario basta para esto y no para elevar ni para `validated`/`executable: true`; (5) G0-BRZ-07 en draft → se admite el modelado (a) con `place_tool` + tool `safety_equipment: true` + `support_points` + `tool_required` + `preconditions` + `effects: []`, y NO se usa `safety_gate == false` como gate real; el vacío de contrato v0.1 (sin desactivación del estado protegido ni bajada) es real y exige ADR v0.2 antes de G1; (6) unión del filtro → pasos `optional: true` explícitos, `skip_step` operativo, sin efectos protegidos, sin `measurement` (D-06/D-07 sin `tolerance`), sin dependencias de estados opcionales; (7) antes de la re-auditoría final: G0-BRZ-03 con 100 % de specs usadas `verified`/aplicables y `validate:packs` 0/0; G0-BRZ-06 secuencia completa con página; G0-BRZ-07 YAML + estados + bindings 2D + licencia veraz; G0-BRZ-09 cero `quarantine` y coherencia; G0-BRZ-10 nuevo informe QA PASS; en el PASS el pack y el procedimiento siguen `draft` y `executable: false`, con `pack_hash` nuevo comunicado a Mavis.

**Veredicto: PARTIAL.** Dictamen previo emitido con condiciones; el pack auditado no se modifica en esta pasada y su estado sigue con G0-BRZ abierto (06, 07 y 09) hasta que el Archivista aplique las condiciones y QA re-audite. Hallazgos: 1 P1 vigente ya seguido (P1-01), 3 P2 nuevos confirmados (P2-01 a P2-03) y 5 P3 (P3-01 a P3-05); ningún P0.

— Verificador de Seguridad y Calidad (`qa-safety-verifier`), 2026-12-15
