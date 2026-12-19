# Re-auditoría final de G0-BRZ — veredicto QA (G0-BRZ-10)

| Campo | Valor |
|---|---|
| Fecha | 2026-12-15 |
| Auditor | Verificador de Seguridad y Calidad (`qa-safety-verifier`), auditoría independiente |
| Objeto auditado | `vehicle-packs/subaru-brz-zc6-2020/` (12 archivos; hashes §1.2), compilador `packages/pack-compiler/`, motor `packages/sim-core/`, pruebas `tests/` y documentación sincronizada (T6/T7 y P3-04, incluido `packages/viewer-2d/README.md`) |
| Solicitado | Re-auditoría final de G0-BRZ (G0-BRZ-10) tras la pasada T6 del Archivista, la ADR-0011 y la revisión P3-04 del Diseñador de Taller 3D |
| Estado auditado | `pack_hash` `4b5036deed36ee9ca887bf3344188dc6443b0750701dddaf71abebfe84c36d6d`; pack `status: draft`; procedimiento `maint.oil_and_filter` `status: draft`, `executable: false` |
| Veredicto | **PASS de G0-BRZ** con observaciones P3 no bloqueantes; sin P0/P1 abiertos; P2-01/P2-02 abiertos y planificados para ADR v0.2 antes de G1. **No equivale a `pack.status: validated` ni a `executable: true`** |
| Archivos escritos | Solo este informe. No se ha editado código, YAML, procedimientos ni documentos del entregable; las pruebas se hicieron en copias temporales en `%TEMP%` |

> **Clave de lectura:** **H** = hecho verificado en esta pasada (archivo/línea o comando reproducible); **I** = inferencia o lectura conservadora de QA; **P** = pendiente o no verificado en este entorno. Las citas de S-011/S-012/S-014/S-016/S-017 no se reextrajeron de los PDF/app en esta pasada: se acepta la evidencia de los dictámenes previos y del registro del pack (ver §7).

## 0. Resumen ejecutivo

| # | Comprobación | Resultado |
|---|---|---|
| 1 | Validez del pack, suite y determinismo (hashes propios, `validate:packs`, `npm test`, CLI ×2, BOM/EOL) | **PASS**: BRZ válido con 0 errores/0 avisos; `npm test` 103/103; 5 artefactos idénticos byte a byte entre dos compilaciones; 122 archivos de texto sin BOM y sin EOL mixto |
| 2 | Bundle BRZ (recuentos y contenido) | **PASS**: 7 fuentes; 24 specs = 15 `verified` / 2 `unverified` / 0 `quarantine` / 7 `deprecated`; 22 estados; 9 partes, 5 herramientas, 1 consumible; 1 procedimiento `draft` de 23 pasos (3 opcionales); 1 asset 2D con licencia veraz |
| 3 | Criterios G0-BRZ-01…G0-BRZ-10 (ADR-0008 §3) | **10/10 CUMPLEN** (02 y 05 con las reservas ya registradas y dictaminadas) |
| 4 | Condiciones §2.7 del dictamen previo y P3-01…P3-05 | **5/5 CUMPLEN**; P3-01, P3-02, P3-03, P3-04 y P3-05 **CERRADOS** |
| 5 | P2-01, P2-02, P2-03 | P2-03 **CERRADO**; P2-01 y P2-02 **ABIERTOS/planificados** (ADR v0.2 antes de G1; no bloquean G0-BRZ en `draft`) |
| 6 | Fail-closed del motor y pruebas negativas | **PASS**: `start_session` rechazado en `draft` sin efectos; mutaciones sobre estado protegido, `tool_required` y namespace de `support_points` rechazadas en `draft` |
| 7 | Documentación T7, enlaces y restos obsoletos | **PASS con P3 documentales menores** (F-P3-A…F-P3-E, §4); ningún defecto de seguridad ni de criterio |
| **Veredicto** | **G0-BRZ (G0-BRZ-10)** | **PASS emitido por el Verificador**; el cierre formal de la puerta conforme a ADR-0008 §3 se completa con el registro de Mavis en `docs/04` y `docs/08` y del dueño del pack en `pack.yaml`/README |

**Veredicto razonado.** El pack `subaru-brz-zc6-2020` en el estado `pack_hash 4b5036de…` cumple los diez criterios bloqueantes de G0-BRZ de la ADR-0008 §3: unidad y alcance declarados; identidad y mercado con evidencia y reservas registradas; el 100 % de las specs consumidas por pasos, parámetros, precondiciones y checks en `verified` y aplicables; R-1 y declaración de uso interno; gate S-02 con spec aplicable, estado protegido y prueba fail-closed; secuencia completa con páginas; procedimiento estructurado, estados y bindings 2D con asset original licenciado con veracidad; aviso persistente en metadatos y bundle con prueba automática; cero contradicciones críticas y cero `quarantine`; e informe de QA PASS sin P0/P1 abiertos y con lo no verificado declarado. **El PASS no cambia el estado del pack ni del procedimiento:** el pack sigue `draft` y el procedimiento `draft`/`executable: false`; la transición a `validated`/`executable: true` exige veredicto separado del Verificador y, para la secuencia completa, el ADR de contrato v0.2 (P2-01/P2-02).

**Naturaleza de las conclusiones.** Son **hechos verificados (H)** en esta pasada: hashes SHA-256 propios, `pack_hash`, resultados de `validate:packs`/`npm test`, artefactos CLI, contenido del bundle, ausencia de `== false` y de efectos sobre el estado protegido, pruebas negativas en copias temporales, rechazo de `start_session` en el motor, BOM/EOL y enlaces. Son **valoraciones de QA (I)** la suficiencia de la evidencia documental ya dictaminada, la aceptación de las dos notas del Diseñador y la calificación de los P3. Quedan **pendientes (P)** los límites de §7 y los actos de registro posteriores al PASS (§6).

## 1. Alcance, método y estado auditado

### 1.1 Alcance y método

- **Documentos leídos:** `AGENTS.md`; `docs/00-resumen-ejecutivo.md`, `docs/03-arquitectura.md`, `docs/04-hoja-de-ruta.md`, `docs/05-agentes.md`, `docs/07-calidad-seguridad-legal.md`, `docs/08-backlog-mvp.md`, `docs/fuentes.md`, `docs/schemas/README.md`, `visual/garage-twin-plan.html`, `README.md` raíz; ADR-0003, ADR-0008, ADR-0009, ADR-0010 y ADR-0011; dictamen previo `docs/reviews/2026-12-15-dictamen-g0-lu2-precondiciones-quarantine.md`; `packages/viewer-2d/README.md`; los 12 archivos del pack BRZ y los 8 del pack GT86; `packages/pack-compiler/src/semantics.ts` y `packages/sim-core/src/engine.ts`; `tests/packs-reales.test.ts`.
- **Verificación independiente:** hashes SHA-256 propios de todos los archivos; escaneo de BOM y EOL de los 122 archivos de texto del workspace; `npm run validate:packs`; `npm test`; dos compilaciones CLI completas a carpetas temporales distintas para comparar byte a byte; compilación CLI del pack GT86; análisis programático del bundle (recuentos, specs, estados, pasos, checks, bindings, aviso persistente); comprobador de coherencia (assets/node_ids/targets/tools/estados/`@spec`/partes/consumibles); comprobador de enlaces locales en 51 archivos Markdown/HTML; búsqueda de restos obsoletos; lectura del código del compilador y del motor; sesión real de `sim-core` con el bundle BRZ; pruebas negativas en copias temporales del pack.
- **Artefactos temporales (fuera del workspace):** `%TEMP\gt_qa_final_g0_20261215_a`, `…_b` y `…_gt86` (compilaciones); `%TEMP\gt_qa_analyze.mjs`, `gt_qa_consistency.mjs`, `gt_qa_links.mjs`, `gt_qa_mutations*.mjs`, `gt_qa_engine_check.mjs`; copias `%TEMP\gt_qa_mut1…4`. **Ningún artefacto se dejó dentro del pack ni del workspace.**
- **Restricción de rol respetada:** el Verificador no edita el entregable; el único archivo escrito es este informe.

### 1.2 Estado auditado y hashes SHA-256 (H)

Pack `subaru-brz-zc6-2020` (12 archivos; UTF-8 sin BOM; LF; sin imágenes; recuento tras compilar sin artefactos añadidos):

| Archivo | Bytes | Líneas | SHA-256 |
|---|---:|---:|---|
| `pack.yaml` | 22 911 | 152 | `8c768db2c2172cdd9a426affd6a52ad5c2d99790161e8d190facbdf596a51546` |
| `vehicle.yaml` | 84 178 | 979 | `3d311bcbe1e3ca855c7bf1e4ca051fc0fd8e08f40fdbba5adfad41428823b216` |
| `sources.yaml` | 50 130 | 732 | `dc7954f93eea647c352473765e4c4a5b110f27fdd7c3a061418634221e921ab5` |
| `states.yaml` | 5 856 | 119 | `a169d41aa68682ec67f8f43bc51c3f4e2a5eb6d0c836bc4574be93f879e3cd52` |
| `README.md` | 57 088 | 203 | `193908766fff116c598cefe1531cb1da7bda6e8ed4f094735f91ec73f676daae` |
| `procedures/cambio-aceite-y-filtro.md` | 52 963 | 172 | `b06d144872a90a0306a546265cd66e4879f4c9fea7090efc5fc07514a4bbee66` |
| `procedures/cambio-aceite-y-filtro.yaml` | 36 744 | 649 | `9ebed9e02b550faee3e94f6179c434adfb5ee2ae408549e06b1966639496d9f6` |
| `parts/parts.yaml` | 3 093 | 91 | `cc2ad14c2d0cf5a526fbaff3704d6815345aec58d715e5cb8d99ce35397275c1` |
| `tools/tools.yaml` | 969 | 31 | `ed078bdd0a884766319b1a11e4633e51a16e1ccc7e8f57f3f373c6db382081fc` |
| `consumables/consumables.yaml` | 256 | 5 | `ef73b1021ca20a932b876fc9ddc84163587840c59ff88361c221b8507d0eba1c` |
| `assets/licenses.yaml` | 1 313 | 8 | `9f55a2ef35b6ab9e387ef54319d0b8f2ca0e6ae241ae7967171020aee883988c` |
| `assets/lubrication-2d.svg` | 11 871 | 147 | `cbb255f9a49e836ae1d4c199640d824f6b900269e5d0d4fc8f5b8970ae79389f` |

- **`pack_hash` (compilador, CLI `--json --out`):** `4b5036deed36ee9ca887bf3344188dc6443b0750701dddaf71abebfe84c36d6d`.
- **Otros archivos verificados:** `packages/viewer-2d/README.md` (103 021 B, 671 LF, SHA-256 `54646dd91aafda0a48a50120b223556786583b909da8056abe4a0121b5c65a04`, revisión P3-04); dictamen previo (SHA-256 `f11aea4cb4899e879392ac27062ca7640a4457ed63736c4217b8b9b43898c8ba`); `README.md` raíz (CRLF=117, LF=0, SHA-256 `7a13996a70e952ad6d7946c55ca10dd26325a9da57e177d8b255635e43cebccd`).
- **Higiene (H):** 122 archivos de texto escaneados en todo el workspace: **0 con BOM y 0 con EOL mixto**; el pack usa LF; la documentación T7 que ya usaba CRLF lo conserva; sin `node_modules` ni dependencias externas; sin imágenes ni datos personales en el pack BRZ.

### 1.3 Pack GT86 congelado (H)

8 archivos, sin cambios; los 5 con hashes históricos coinciden:

| Archivo | SHA-256 |
|---|---|
| `pack.yaml` | `d231afb92e9b11046c58e5dcd905f6e888e8ceb72614efa89ddae456136bc129` |
| `vehicle.yaml` | `dc817ea1c755d7c2cb0d7773df864143252a4648f1023c0af37ba0debb814b34` |
| `sources.yaml` | `4e0f504a3987da2802f8d311223ef7c763c9e55d108c7f997ae4da48cbaf70cd` |
| `README.md` | `19f858cb3513614e564e2bb06dfd0103427931b1a84a4566d17baf9ed72004a6` |
| `procedures/cambio-aceite-y-filtro.md` | `c3ef0c3d0a9e95bcc56e8465acb44f99056977b70666362e36ae1ba36a27dbea` |
| `diagnostics/_plantilla.md` | `6f0931da79a435e42a9a2ee968aa5d3d8bea5bf1b398818d444edede3986ae52` |
| `diagnostics/p0301-fallo-encendido.md` | `7da857b935e2601e4d78ec2a40d978a56d2f4ea0a2d8cd942cb93f0ff8b79623` |
| `procedures/_plantilla.md` | `9d6e53842d1122d491f282bf5952437f4ca8c5fd96a9b849f8fe34a578c0e956` |

`validate:packs`: VÁLIDO, 0 errores, **1 aviso preexistente `E-UNIT`** (`vehicle.yaml#/unit_profile/engine_code:47`); `pack_hash 5908cc343d68ad6aa32ba4e75a70ecf365305da51a0302d8e99af9a9c5a47014`; bundle GT86 `9cf87521e2748c11ef289248e911f711c55eaa3ebf19a67e7434b8f0cf97cf31`. Sin cambio alguno por esta re-auditoría.

### 1.4 Comandos reproducidos y resultados (H)

- **`npm run validate:packs` → exit 0.** BRZ: «VÁLIDO · errores=0 · avisos=0», `fuentes=7 · specs=24 · estados=22 · piezas=9 · herramientas=5 · consumibles=1 · procedimientos=1 · pasos=23 · diagnósticos=0 · assets=1`, `pack_hash 4b5036deed36ee9ca887bf3344188dc6443b0750701dddaf71abebfe84c36d6d`. GT86: VÁLIDO, 0 errores, 1 aviso `E-UNIT` (§1.3).
- **`npm test` → exit 0: 103/103 pruebas superadas, 0 fallos** (compilador, núcleo, integración y packs reales; incluye la comprobación estricta del aviso persistente íntegro en bundle e informe).
- **CLI BRZ a `%TEMP\gt_qa_final_g0_20261215_a` y `…_b` → exit 0** en ambas; 5 artefactos **idénticos byte a byte** (cero diferencias):

| Artefacto | Bytes | SHA-256 (idéntico en A y B) |
|---|---:|---|
| `pack.bundle.json` | 262 971 | `d6bd07bfd648f93ae30817160ab9aba2052342f963bd92784c4b994b9b760544` |
| `pack.hash` | 65 | `e8fe27e448d9ce5e6db0305da4a7a307822e9364db87b4fd8140d0a675aaa671` (contenido `4b5036de…`) |
| `assets.manifest.json` | 972 | `adbf92ceb5baf462b302c0412091d2896fb1b1c586bb81475db4eb59574eec33` |
| `search.index.json` | 28 035 | `529bb7346739728937930b63da7a88c5b78e8f8ec12111256e5d889079ed7edd` |
| `compile.report.json` | 485 | `70f28c2e9d060cfccf33e007c1a23502af95aad2d174f677b874523b94b50df8` |

- `compile.report.json`: `ok: true`, `errors: []`, `warnings: []`. El pack BRZ sigue teniendo 12 archivos tras compilar (sin artefactos dentro del pack).
- **CLI GT86** a `%TEMP\gt_qa_final_g0_20261215_gt86` → exit 0; `pack.hash` y bundle según §1.3.

### 1.5 Verificación independiente del bundle BRZ (H)

- **Fuentes (7):** S-011…S-017. S-016 conserva `applies_to_unit: false`; S-017 `applies_to_unit: true` con alcance acotado (extracto XF8S/D105260E01 y reglas compatibles §3/§4). Sin copias de ilustraciones ni de texto extenso en el pack.
- **Specs (24):** **15 `verified`** — D-01…D-11 (11 de aceite y filtro, condicionadas por R-1 + cautela de mercado), D-14 `engine.oil.refill_low_to_full` (1,0 L aproximados L→F, sin `tolerance`), D-15 `engine.oil.level_check_wait_time` (`value: "> 5"`, `unit: min`), D-16 `lift.support_points.jack_stand_locations_s016` (S-017) y la spec textual `engine.oil.start_and_leak_check_preconditions`; **2 `unverified`** — D-12 y D-13 (intervalos S-014, no referenciadas en pasos ni parámetros); **0 `quarantine`**; **7 `deprecated`** — D-17…D-23 (ADR-0011; conservan `source_refs: [S-016]`, `applies_to_unit: false` y valores como rastro; no usadas). **Ninguna spec con `tolerance`.** Todas las condiciones de unidad aplicables son 2020 / Estados Unidos / 6AT / FA20.
- **Consumo de specs en el procedimiento:** 13 specs distintas referenciadas por `@spec(...)` en pasos/parámetros — `engine.oil.capacity_with_filter`, `drain_plug_torque`, `filter_sst`, `filter_torque`, `filter_union_torque`, `level_check_wait_time`, `quality`, `refill_low_to_full`, `start_and_leak_check_preconditions`, `torque_wrench_formula`, `torque_wrench_l1`, `viscosity` y `jack_stand_locations_s016` — **todas `verified` y aplicables**. Las dos `verified` no referenciadas en pasos son `engine.oil.capacity_without_filter` (D-02, informativa) y `engine.oil.drain_plug_gasket` (D-11, referenciada en `parts`). Ninguna spec `unverified`/`quarantine`/`deprecated` se usa en pasos, parámetros, precondiciones, checks, partes o consumibles.
- **Estados (22):** 1 protegido `vehicle.supported_on_jack_stands` (`boolean`, `initial: false`, `protected: true`, `source_refs: [S-017]`); 4 auxiliares de preparación (`vehicle.parking_brake_set`, `vehicle.shift_in_park`, `vehicle.engine_off`, `vehicle.level_hard_surface`, `initial: false`, con `source_refs`); 17 de progreso. Todos los estados usados están declarados.
- **Partes/herramientas/consumibles/assets:** 9 partes, 5 herramientas (`tool.jack_stands` con `safety_equipment: true`), 1 consumible, 1 asset `assets/lubrication-2d.svg` con `origin` (obra original del proyecto, 2026-12-15, `workshop-ux-3d`, sin elementos de terceros ni datos derivados de S-011), `author`, `license` («uso interno/local; licencia de publicación pendiente de decisión del usuario; sin licencia pública elegida; no redistribuir») y `sha256` coincidente con el SVG (`cbb255f9…`). 12 `id` únicos en el SVG; los `node_id` de los bindings existen todos (lista de nodos: `oil_circuit_overview`, `oil_filler_cap`, `oil_level_dipstick`, `oil_filter_union`, `oil_filter`, `oil_pan`, `oil_drain_plug_gasket`, `oil_drain_plug`, `lift_support_generic_illustrative`).
- **Procedimiento `maint.oil_and_filter`:** `status: draft`; manifiesto `executable: false`, `risk: medium`, `document: procedures/cambio-aceite-y-filtro.md`; **23 pasos** en orden: `prepare_vehicle`, `place_jack_stands`, `remove_filler_cap`, `drain_engine_oil`, `install_new_gasket`, `install_drain_plug`, `torque_drain_plug`, `remove_oil_filter`, `loosen_filter_union`*, `install_filter_union`*, `torque_filter_union`*, `clean_filter_seat`, `lubricate_filter_gasket`, `install_oil_filter`, `torque_oil_filter`, `fill_engine_oil`, `install_filler_cap`, `start_engine_for_level_check`, `stop_engine_wait`, `check_oil_level`, `start_engine_leak_check`, `inspect_oil_leaks`, `final_verification` (* = `optional: true`). Los 3 opcionales tienen `effects: []`, sin `measurement`; `torque_filter_union` usa `torque: @spec(engine.oil.filter_union_torque)` y `tool.torque_wrench`; ningún paso posterior depende de efectos de opcionales.
- **`place_jack_stands` (paso 2; YAML:94-128):** `place_tool`, target `lift.support_points`, `tool.jack_stands`, `parameters.support_points: @spec(lift.support_points.jack_stand_locations_s016)`, precondiciones de los 4 auxiliares, `effects: []`, checks `tool_required` de `jack_stands` y 4 `safety_gate == true`, binding `lift_support_generic_illustrative`.
- **Protección del estado y gates:** **los 21 pasos posteriores a `place_jack_stands` (pasos 3–23, incluidos `start_engine` de nivel y fugas y `final_verification`) llevan la precondición `vehicle.supported_on_jack_stands`**; todos los gates de estado usan `== true` sobre estados declarados; **no existe ninguna regla `== false`**; **ningún `effect` de los 23 pasos referencia el estado protegido**; ningún paso ni `final_checks` usa check `measurement` (`final_checks` = 6 estados `== true` + 2 `safety_gate`: `vehicle.parking_brake_set` y `vehicle.shift_in_park`).
- **Coherencia:** el comprobador independiente (`gt_qa_consistency.mjs`) devolvió **0 incidencias**: `node_id` existentes en el SVG, targets/tools/estados declarados, parámetros textuales siempre como `@spec(...)`, ausencia de referencias a specs no verificadas en el procedimiento.
- **Aviso persistente:** el aviso del bundle es el literal exacto de `README.md:3` («Modelo de trabajo inicial Subaru BRZ 2020 (ZC6, EE. UU., 6AT/FA20). No es tu Toyota GT86 2019 ni sustituye al manual de tu coche. Paquete de formación/desarrollo fail-closed: no se declara equivalencia técnica ni aplicabilidad a la unidad real. Uso interno/local; R-1 no es una licencia; sin autorización de comercialización ni redistribución.»), con `source: README.md` y `declared: true`; `npm test` (103/103) incluye la prueba estricta de presencia íntegra en bundle e informe.

### 1.6 Pruebas negativas en copias temporales del pack (H)

| Prueba | Mutación en copia `%TEMP` | Resultado CLI |
|---|---|---|
| TEST1 | Pack `draft` + añadir `vehicle.supported_on_jack_stands` a `effects` de `place_jack_stands` | exit 1; `E-SAFETY-GATE`: efecto sobre estado protegido en procedimiento que no es `validated` y `executable: true` |
| TEST2 | Copia temporal con procedimiento/manifiesto `validated` + `executable: true` + `blocked_by: []` + efecto sobre el estado protegido | exit 0, `ok: true`, 0 errores/0 avisos (confirma que el compilador solo admite el efecto protegido en `validated`+`executable`; ver P2-01) |
| TEST3 | Igual que TEST2 pero sin check `tool_required` de `jack_stands` (herramienta `safety_equipment: true`) | exit 1; `E-SAFETY-GATE` |
| TEST4 | `support_points` cambiado a `@spec(engine.oil.drain_plug_torque)` | error de patrón/`E-SAFETY-GATE` (namespace reservado `lift.support_points.*`) |

**Nota honesta:** las pruebas TEST5/TEST6 (regla `== false` y check `measurement` sobre D-15) no llegaron a ejecutarse porque el script de mutaciones no encontró el texto exacto a sustituir. No afectan al veredicto: la ausencia de reglas `== false` y de checks `measurement` se verificó directamente sobre el bundle real (§1.5) y las reglas aplicables se leyeron en `semantics.ts`/`engine.ts`; queda declarado en §7.

### 1.7 Comportamiento fail-closed del motor con el bundle BRZ real (H)

- `createSession(bundle, 'maint.oil_and_filter', 'learn', unit_profile)`: sesión aceptada en estado `ready`, sin paso activo, `vehicle.supported_on_jack_stands = false`.
- `applyAction(start_session)`: la sesión **no** pasa a ejecución; evento `ActionRejected` con código `action_not_accepted` y feedback «no se puede iniciar la sesión: el pack no está validated (status: draft)… (S-04)»; 0 pasos completados y **ningún estado alterado**.
- Código verificado: `packages/sim-core/src/engine.ts:722-750, 934, 1001, 1251-1269`; `packages/pack-compiler/src/semantics.ts:288-290, 768-825, 833-848` (`E-STATE-TYPE`, `E-SAFETY-GATE`, exigencias de `tool_required` de `safety_equipment`, precondiciones no vacías, namespace de `support_points`, precondición protegida en pasos posteriores a la activación).

### 1.8 Documentación T7, enlaces y restos obsoletos (H)

- **Enlaces locales:** comprobador propio sobre 51 archivos Markdown/HTML; único enlace roto real fuera de informes históricos: `vehicle-packs/subaru-brz-zc6-2020/README.md:190` → `../../docs/adr/ADR-0008-pivote-brz-2020-modelo-de-trabajo-inicial.md` (el archivo real es `ADR-0008-brz-2020-modelo-de-trabajo-inicial-plataforma-multivehiculo.md`). F-P3-B.
- **Registros T6/T7:** ADR-0011 (Trazabilidad), `docs/04:48,53` y `docs/08:14` registran la pasada T6 y el `pack_hash 4b5036de…`; `docs/04`:55 da el README de `viewer-2d` por actualizado en P3-04; `docs/04`:65 aún lo lista como pendiente (F-P3-C). `docs/08:14` contiene una nota cronológica con recuentos históricos (23 specs/12-6-5) dentro de la secuencia T4→T6: se acepta como historial, no como estado vigente.
- **Restos obsoletos:** sin coincidencias de hashes/pack_hash antiguos, «5 quarantine», «D-14/D-15 unverified» ni «G0-BRZ-05 pendiente» en documentos vigentes (solo en `docs/reviews/` y ADR-0010/ADR-0009 como texto histórico, admisible). Las menciones «G0-BRZ PARTIAL / re-auditoría final pendiente» de `docs/00`, `docs/03`, `docs/04`, `docs/08`, `docs/fuentes.md`, `README.md` raíz, `visual/garage-twin-plan.html` y del propio pack son **correctas antes de emitirse este informe** y deben actualizarse al registrar el PASS (§6).

## 2. Criterios bloqueantes G0-BRZ (ADR-0008 §3)

| ID | Exigido (ADR-0008 §3) | Evidencia verificada en esta pasada | Resultado |
|---|---|---|---|
| G0-BRZ-01 | Unidad y alcance declarados: perfil BRZ 2020 (ZC6, 1.ª gen., EE. UU., FA20, 6AT/TX6A), `incomplete` con los cuatro campos críticos y sin datos personales; alcance `maint.oil_and_filter`; 6MT y frenos fuera | `vehicle.yaml:87-102`: `unit_profile.status: incomplete`, 2020 / Estados Unidos / 6AT / FA20, `private_vin_ref: null`; alcance único `maint.oil_and_filter` (`pack.yaml`, `procedures`; `diagnostics: []`); 6MT, Brembo y frenos declarados fuera de alcance (`vehicle.yaml` `pending`, README) | **CUMPLE** |
| G0-BRZ-02 | Identidad y mercado con evidencia: cada campo con fuente localizada y página, o declarado expresamente no acreditado por S-011 con cautela; rótulo EE. UU. confirmado en ejemplar o ficha/registro oficial con URL y fecha | Campos de identidad con fuente/página o cautela en `vehicle.yaml`; dictamen QA 2026-12-15: G0-BRZ-02 cumplido con reservas registradas (edición EE. UU. 2020 acreditada por S-012/S-013/S-014; ZC6 solo por S-015, mercado Japón, aplicabilidad parcial; «primera generación» no consta en fuente; rótulo impreso de S-011 sin confirmar, cautela en `conditions.reservation` de las 11 specs). Citas de página no reextraídas en esta pasada (§7) | **CUMPLE** (con reservas registradas) |
| G0-BRZ-03 | 100 % de specs críticas del aceite en `verified` con `source_id` local, edición, página, condiciones y R-1; ningún paso/parámetro/precondición/check depende de `unverified` o `quarantine`; compilador sin `E-*` | 15 `verified` / 2 `unverified` (D-12/D-13 no referenciadas) / 0 `quarantine` / 7 `deprecated` (no citadas); 13 specs consumidas por `@spec` todas `verified` y aplicables (§1.5); `validate:packs` BRZ 0 errores/0 avisos, bundle `ok: true`; sin D-17…D-23 ni S-016 en pasos/parámetros (S-017 solo D-16); sin `E-SOURCE`, `E-SPEC-UNVERIFIED`, `E-SAFETY-GATE` | **CUMPLE** |
| G0-BRZ-04 | R-1 visible en `sources.yaml`, specs, `pack.yaml` y README; declaración del usuario (2026-12-15) registrada (uso interno, no verificada independientemente, no es asesoría legal); sin comercialización ni redistribución | R-1 y declaración en `sources.yaml`, `conditions.reservation` de las specs, `pack.yaml` (`blocked_by`, `open_blockers`, `quality.source_policy`), `vehicle.yaml` y README; advertencia literal del pack («R-1 no es una licencia; sin autorización de comercialización ni redistribución»); licencia de publicación del SVG registrada como pendiente con veracidad (P3-05 cerrado) | **CUMPLE** |
| G0-BRZ-05 | Spec `lift.support_points.*` en `verified` y aplicable con fuente aplicable ≠ S-011; `vehicle.supported_on_jack_stands` `boolean`/`initial: false`/`protected: true`; sin `E-SAFETY-GATE`; prueba de que el motor no activa el estado sin la spec verificada | D-16 `lift.support_points.jack_stand_locations_s016` `verified` con `source_refs: [S-017]` (`applies_to_unit: true`, alcance acotado ADR-0010/T4), condiciones 2020/EE. UU./6AT/FA20; estado declarado en `states.yaml`; 0 `E-SAFETY-GATE`; TEST1 rechaza efecto protegido en `draft`; `semantics.ts`/`engine.ts` exigen `validated`+`executable` y `tool_required` de herramienta `safety_equipment` (TEST3). Reconfirmado desde T3/T4 | **CUMPLE** (reserva de source no oficial y acotada ya registrada) |
| G0-BRZ-06 | Secuencia completa con página/fuente: vaciado y tapón con junta nueva y par; filtro y unión condicional `optional` no obligatoria; llenado; nivel LU-2; arranque y fugas con precondiciones propias verificadas con página; verificación final; sin pasos inferidos ni datos de otra fuente | 23 pasos en `procedures/cambio-aceite-y-filtro.yaml` (649 líneas) con instrucciones y fuentes por paso; tapón 41,7 N·m (D-05) y junta nueva (D-11); filtro 14 N·m, SST 18332AA020, fórmula y L1 0,080 m (D-07…D-10); unión 45 N·m en 3 pasos `optional: true` con `skip_step` y sin dependencias posteriores; llenado 5,4 L, 0W-20, API SN/SN PLUS/GF-5 (D-01/D-03/D-04); nivel con D-14/D-15 y LU-2 revisado (S-011 p. 1176; S-012 pp. 357-358/492); arranque/fugas con spec textual `engine.oil.start_and_leak_check_preconditions` `verified` (S-011 pp. 1179-1180; S-012 pp. 172-173, 182, 360, 453, 462); `final_checks` (6 estados + 2 gates). Sin `measurement` ni tolerancias inventadas. P2-02 (gate ejecutable «en el suelo») sigue planificado para ADR v0.2 | **CUMPLE** (en `draft`; ejecución bloqueada por contrato v0.1) |
| G0-BRZ-07 | `Procedure`/`Step` YAML v0.1; `states.yaml` con todos los estados usados; `visual_bindings.schematic_2d` por paso/objetivo sin `E-VISUAL-2D`; SVG original con origen, autor, licencia y hash sin `E-LICENSE`, sin copiar ilustraciones; contrato de bindings y wireframe acordados con UX; 3D no requisito | `procedures/cambio-aceite-y-filtro.yaml` (`draft`, 23 pasos, 3 opcionales); `states.yaml` (22 estados, 119 líneas); cada paso con `visual_bindings.schematic_2d` a `assets/lubrication-2d.svg` y `node_id` existente (comprobador: 0 incidencias); `assets/lubrication-2d.svg` obra original (copia byte a byte del SVG de `viewer-2d`, `cbb255f9…`), `licenses.yaml` con origen/autor/licencia/hash veraces; `validate:packs` sin `E-VISUAL-2D`/`E-LICENSE`; `packages/viewer-2d/README.md` actualizado (P3-04, SHA-256 `54646dd9…`) con §3.3/§3.4/§3.6/§8.4 y tabla de 23 pasos; `visual_3d_optional: true` | **CUMPLE** |
| G0-BRZ-08 | Aviso como dato en metadatos y bundle; contrato escrito de ubicaciones obligatorias; comprobación automática en datos/compilador/núcleo de que todo checklist/informe de `subaru-brz-zc6-2020` incluye el aviso íntegro, con prueba que falle si falta; comprobación visual en UI fase (c) | `README.md:3` literal íntegro; `pack.yaml` `title`/`description` con el mismo literal; bundle `persistent_notice` idéntico carácter a carácter con `source: README.md` y `declared: true`; `npm test` 103/103 incluye la prueba estricta de aviso íntegro en bundle, artefacto e informe (verificado en pasadas previas y re-ejecutado ahora); contrato de ubicaciones en `packages/viewer-2d/README.md` (wireframe y §4) y docs del proyecto | **CUMPLE** (parte datos/compilador/núcleo; UI visual en fase (c) según el propio criterio) |
| G0-BRZ-09 | Cero contradicciones críticas; `quarantine` resuelto; coherencia de valores, unidades, pares, SST, condicionalidad de la unión y capacidades; contradicciones menores como pendientes documentados | 0 `quarantine`; 7 `deprecated` motivados por ADR-0011 (no se usan, conservan rastro); valores coherentes entre fuentes, specs, pasos y documentación: 41,7 N·m (tapón), 45 N·m (unión, opcional), 14 N·m (filtro), SST 18332AA020, L1 0,080 m, 5,4 L con filtro, 1,0 L aprox. L→F, > 5 min (umbral mínimo), 0W-20, API SN/SN PLUS «Resource Conserving» o ILSAC GF-5; «primera generación» y ZC6 con reservas; recursos a S-016/S-017 solo D-16 y elevación; contradicciones menores restantes = P3 documentales F-P3-A…F-P3-E (no críticas) | **CUMPLE** |
| G0-BRZ-10 | Informe del Verificador con veredicto PASS de G0-BRZ, sin P0/P1 abiertos (P2/P3 corregidos o planificados) y con lo no verificado declarado; registro por Mavis en `docs/04`, `docs/08` y por el dueño del pack en `pack.yaml`/README | **Este informe** emite PASS de G0-BRZ sin P0/P1 abiertos; P2-01/P2-02 abiertos y planificados para ADR v0.2 antes de G1; P2-03 y P3-01…P3-05 cerrados; P3 nuevos documentales con responsable; lo no verificado en §7. El registro por Mavis y por el dueño del pack es el acto de cierre posterior (ADR-0008 §3: la puerta se declara cerrada cuando QA emite PASS **y** Mavis lo registra); este informe lo deja indicado en §6 | **CUMPLE** (informe emitido; registro por Mavis = cierre formal) |

## 3. Condiciones §2.7 del dictamen previo y seguimiento de P2/P3

### 3.1 Condiciones §2.7 (todas obligatorias)

| # | Condición | Verificación | Resultado |
|---|---|---|---|
| 1 | G0-BRZ-03: 100 % specs consumidas `verified`, aplicables 2020/EE. UU./6AT/FA20, R-1 + cautela; sin dependencia de `unverified`/`quarantine`/`deprecated`; D-16 única `lift.support_points.*`; D-14/D-15 promovidas; D-06 solo parámetro en opcional; D-17…D-23 sin citar; D-12/D-13 no referenciadas; `validate:packs` BRZ 0/0 sin `E-*` | Bundle §1.5; `validate:packs` 0 errores/0 avisos; 13 referencias `@spec` todas `verified`; sin D-12/D-13/D-17…D-23 en pasos/parámetros/checks; D-16 `verified` S-017 | **CUMPLE** |
| 2 | G0-BRZ-06: `procedures/*.yaml` con cada paso enlazado a página/fuente (tapa, tapón+junta 41,7 N·m, filtro/SST/par/fórmula, unión opcional, llenado y tapa, LU-2 con D-14/D-15, arranque y fugas con precondiciones propias, verificación final); sin pasos inferidos; S-016/S-017 solo D-16 | YAML de 23 pasos con instrucciones, `hints` y fuentes; `final_checks`; spec textual de precondiciones; sin pasos opcionales obligatorios; §1.5 | **CUMPLE** |
| 3 | G0-BRZ-07: `Procedure`/`Step` v0.1; `states.yaml` completo; `visual_bindings.schematic_2d` sin `E-VISUAL-2D`; SVG original en `assets/` con `origin`/`author`/`license`/`sha256` verdaderos sin `E-LICENSE` (licencia de publicación pendiente registrada con veracidad); 3D opcional; target/tool/parts/consumables declarados; unión nunca obligatoria; sin `safety_gate` engañoso `== false` | 22 estados; 23 bindings válidos; `licenses.yaml` veraz; `validate:packs` 0/0; `visual_3d_optional: true`; 9 partes, 5 herramientas, 1 consumible; 3 pasos opcionales; 0 reglas `== false` en el bundle | **CUMPLE** |
| 4 | G0-BRZ-09: D-17…D-23 `deprecated` motivados (o D-21/D-22 `unverified`), cero `quarantine`; D-14/D-15 `verified`; coherencia de valores/unidades/pares/SST/condicionalidad/capacidades; contradicciones menores documentadas; textos y recuentos actualizados (P3-01/02/03); sin frases que presenten S-016/S-017 aplicables salvo D-16 | 7 `deprecated` (motivo, fecha, fuente/spec que los supera); 0 `quarantine`; D-14/D-15/`start_and_leak_check_preconditions` `verified`; recuentos coherentes en pack.yaml, README, vehicle.yaml, sources.yaml, guía y bundle (7/24-15-2-0-7/22/9/5/1/23-3/1); P3-01/02/03 cerrados; F-P3 A–E documentales no críticos | **CUMPLE** |
| 5 | G0-BRZ-10: nuevo informe QA con PASS de G0-BRZ, sin P0/P1, P2/P3 corregidos o planificados, no verificado declarado; registro por Mavis en `docs/04` y `docs/08` y por el dueño del pack en `pack.yaml` y README | Este informe (§0, §2, §4, §7); registro pendiente de Mavis/Archivista como acto posterior (§6) | **CUMPLE** (informe emitido) |

### 3.2 Seguimiento de P2 y P3 del dictamen previo

| ID | Asunto | Estado en esta pasada |
|---|---|---|
| P2-03 | Redacción de la prohibición del gato frente a la precaución «sin gato ni soportes» | **CERRADO**: spec textual `engine.oil.start_and_leak_check_preconditions` `verified` (S-011 pp. 1179-1180; S-012 pp. 172-173, 182, 360, 453, 462; S-011 p. 1176), con redacción que distingue la prohibición literal de S-012 p. 462 (no arrancar con el vehículo sostenido por el gato) de la precaución conservadora del pack; reflejada en `parameters.safety_preconditions` y `hints` de los pasos 18 y 21, en la guía y en README §4.2 |
| P2-01 | Contrato v0.1 sin efecto de desactivación del estado protegido ni acción de bajada/retirada | **ABIERTO y planificado** (no bloquea G0-BRZ en `draft`; bloquea G1). Ver §4 |
| P2-02 | Ausencia de gate ejecutable `== false` «vehículo en el suelo» | **ABIERTO y planificado** (no bloquea G0-BRZ en `draft`; bloquea G1). Ver §4 |
| P3-01 | F-T4b-01: frase histórica en reservas de D-17…D-23 | **CERRADO**: `note`/`reservation` reescritos con motivo, fecha y fuente/spec que los supera; sin la frase histórica; conservan `source_refs: [S-016]`, `applies_to_unit: false` y valores como rastro |
| P3-02 | Figuras complementarias de XF8S mal descritas | **CERRADO**: README §4.2 (corrección P3-02): `D103831E01` = detalle *1 de §3; `D105083E02` = §4; `D105261E01` = §5 (posiciones A, fuera de la convalidación); hashes de figuras registrados en S-017 |
| P3-03 | Textos y recuentos desactualizados | **CERRADO** en el pack y el bundle: 7 fuentes / 24 specs (15/2/0/7) / 22 estados / 9 partes / 5 herramientas / 1 consumible / 1 procedimiento de 23 pasos (3 opcionales) / 1 asset, coherentes en `pack.yaml`, README, `vehicle.yaml`, `sources.yaml`, guía y bundle; D-14/D-15/`start_and_leak_check_preconditions` `verified`; S-013…S-015 «pendientes de dictamen QA solo para la promoción de sus propias specs» |
| P3-04 | README de `viewer-2d` desactualizado | **CERRADO**: `packages/viewer-2d/README.md` (SHA-256 `54646dd91aafda0a48a50120b223556786583b909da8056abe4a0121b5c65a04`, 103 021 B, 671 LF) actualizado al estado T6: §1 con recuentos reales, bloqueos reales y veredicto QA pendiente; §3.3 con los 23 pasos y `node_id` reales; §3.4 límite v0.1; §3.6 integración T6; §6 verificación P3-04; §8.5 pendientes propios. El propio README declara que la revisión solo editó ese archivo |
| P3-05 | Licencia del SVG | **CERRADO**: `assets/licenses.yaml` registra con veracidad obra original del proyecto, autor `workshop-ux-3d`, uso interno/local, licencia de publicación pendiente de decisión del usuario (sin licencia pública elegida; no redistribuir) y `sha256 cbb255f9…` coincidente con el SVG; sin inventar licencia |

## 4. Hallazgos ordenados por severidad

Escala: **P0** = dato crítico falso/no verificado que el motor o la checklist podrían ejecutar o mostrar como verificado; **P1** = bloqueo de criterio G0-BRZ o dato crítico con trazabilidad rota; **P2** = vacío de contrato/seguridad a resolver antes de la siguiente fase (validación/ejecución/G1) pero no bloqueante del `draft` ni de G0-BRZ si queda documentado y planificado; **P3** = documental o de coherencia sin impacto de seguridad.

### P0 — ninguno

No se ha encontrado ningún P0 en el estado auditado.

### P1 — ninguno abierto

- **P1-01 del dictamen previo (G0-BRZ-06/07/09 abiertos en el estado pre-T6): CERRADO.** La secuencia está documentada con páginas (G0-BRZ-06), existe el `Procedure`/`Step` YAML con `states.yaml` y bindings 2D (G0-BRZ-07) y las contradicciones críticas están resueltas por deprecación motivada (G0-BRZ-09). Sin nuevos P1.

### P2 — abiertos y planificados (no bloquean G0-BRZ en `draft`; bloquean G1)

#### P2-01 (P2, abierto y planificado) — El contrato v0.1 no permite desactivar el estado protegido ni modelar la bajada/retirada de soportes
- **Condición que lo dispara:** un procedimiento que necesite «subir/apoyar → trabajar → bajar/retirar → arrancar en el suelo → comprobar fugas» en `validated`/`executable: true`.
- **Impacto observado:** `Step.effects` solo asigna `true`; no hay efecto de desactivación ni acción de retirada/bajada; `place_jack_stands` lleva `effects: []` (YAML:94-128) y el estado protegido nunca se activa en `draft`; el compilador exige la precondición `vehicle.supported_on_jack_stands` en los 21 pasos posteriores. El procedimiento completo no puede ser ejecutable en v0.1.
- **Evidencia reproducible:** bundle BRZ (`place_jack_stands.effects = []`; pasos 3–23 con la precondición protegida); `packages/pack-compiler/src/semantics.ts` (reglas de propagación y efecto protegido solo en `validated`+`executable`); TEST2 (una copia temporal `validated`/`executable` con efecto protegido compila: por eso **no debe promoverse a ejecutable** sin el cambio de contrato); declarado en `pack.yaml:124`, `vehicle.yaml` (`pending`), `README.md` (línea 9 y §7.8), `procedures/cambio-aceite-y-filtro.md` §7.4 y `packages/viewer-2d/README.md` §3.4.
- **Tratamiento:** **ADR de cambio de contrato v0.2 (o enmienda de ADR-0003) antes de G1** — efecto de desactivación con los mismos requisitos de seguridad que la activación, acción de bajada/retirada y reglas de compilador que acoten la precondición protegida al intervalo activación→desactivación. No es competencia del Archivista; corresponde a Mavis/Arquitecto del Simulador. Planificado y registrado.

#### P2-02 (P2, abierto y planificado) — No existe gate ejecutable «vehículo en el suelo» (`== false` no es efectivo en v0.1)
- **Condición que lo dispara:** pretender ejecutar `start_engine` (nivel o fugas) con el vehículo ya bajado y sin soportes.
- **Impacto observado:** en v0.1 una regla `== false` sobre el estado protegido **no** es un gate efectivo (tras la activación el estado permanece `true` y la precondición protegida se exige en todos los pasos posteriores); el procedimiento no usa `== false` en ningún paso y modela `start_engine` con la precondición protegida (pasos 18 y 21, YAML:493-521 y 574-603). La instrucción y la spec textual exigen el vehículo en el suelo sin gato ni soportes (S-012 p. 462 prohíbe literalmente arrancar con el vehículo sostenido por el gato), pero el gate ejecutable no existe. En `draft` el riesgo está neutralizado porque el estado protegido no se activa y la sesión no inicia (S-04).
- **Evidencia reproducible:** bundle BRZ: 0 reglas `== false`; precondición protegida presente en los 21 pasos posteriores a `place_jack_stands`; `README.md:9`; `pack.yaml:124`; `procedures/cambio-aceite-y-filtro.md` §7.4; dictamen previo §2.5.
- **Tratamiento:** en el ADR v0.2: gate ejecutable «vehículo en el suelo» (`== false` o estado equivalente) obligatorio en `start_engine` y prohibición de `start_engine` con el estado protegido activo. **Hasta entonces el procedimiento no puede pasar a `validated`/`executable: true`** (veredicto separado del Verificador). Planificado y registrado.

### P2 — cerrado

#### P2-03 (P2, CERRADO) — Prohibición del gato frente a la precaución «sin gato ni soportes»
- **Condición que lo dispara:** leer la spec de precondiciones de arranque/fugas como si atribuyera a S-012 p. 462 la prohibición de los soportes.
- **Impacto observado (pre-T6):** riesgo de atribuir a la fuente una prohibición que no contiene literalmente.
- **Evidencia de cierre:** `engine.oil.start_and_leak_check_preconditions` (`vehicle.yaml`:692-741) `verified`, texto que distingue la prohibición literal de S-012 p. 462 (gato) de la precaución conservadora del pack (vehículo en el suelo, sin gato ni soportes); eco en `hints` de los pasos 18/21, guía §3.1/§12-13 y README §4.3. Sin P0/P1 asociados.

### P3 — cerrados del dictamen previo

P3-01, P3-02, P3-03, P3-04 y P3-05: **CERRADOS** (evidencia en §3.2). Ninguno queda abierto.

### P3 — nuevos (documentales, no bloqueantes; no impiden el PASS)

#### F-P3-A (P3) — Frase contradictoria en el README del pack sobre el «segundo pack congelado»
- **Condición que lo dispara:** leer `vehicle-packs/subaru-brz-zc6-2020/README.md:13`.
- **Impacto observado:** el texto dice «Desde la ADR-0008 es el segundo pack (congelado como modelo de trabajo inicial; el pack principal es `subaru-brz-zc6-2020` como modelo de trabajo inicial de desarrollo)»: se contradice (el pack BRZ no es el segundo pack ni está congelado; el congelado es `toyota-gt86-zn6` y el pack principal/objeto de trabajo es el BRZ, ADR-0008 §3). No afecta a seguridad ni a criterios; puede confundir al lector.
- **Evidencia reproducible:** `vehicle-packs/subaru-brz-zc6-2020/README.md:13`; ADR-0008 §3 y `docs/03-arquitectura.md:197` («`subaru-brz-zc6-2020` es el pack principal y modelo de trabajo inicial; `toyota-gt86-zn6` es el segundo pack, congelado»).
- **Recomendación (Archivista):** sustituir la frase por «Desde la ADR-0008, `subaru-brz-zc6-2020` es el pack principal y modelo de trabajo inicial; `toyota-gt86-zn6` es el segundo pack, congelado».

#### F-P3-B (P3) — Enlace roto a la ADR-0008 en el README del pack
- **Condición que lo dispara:** seguir el enlace de `vehicle-packs/subaru-brz-zc6-2020/README.md:190`.
- **Impacto observado:** apunta a `../../docs/adr/ADR-0008-pivote-brz-2020-modelo-de-trabajo-inicial.md`, archivo inexistente; el real es `docs/adr/ADR-0008-brz-2020-modelo-de-trabajo-inicial-plataforma-multivehiculo.md`. Único enlace roto real detectado en 51 archivos Markdown/HTML fuera de informes históricos.
- **Evidencia reproducible:** comprobador de enlaces `gt_qa_links.mjs`; `docs/adr/` contiene `ADR-0008-brz-2020-modelo-de-trabajo-inicial-plataforma-multivehiculo.md`. Todos los demás enlaces del pack y de docs resuelven.
- **Recomendación (Archivista):** corregir la ruta y el título del enlace.

#### F-P3-C (P3) — Pendientes T6 desactualizados tras T7/P3-04
- **Condición que lo dispara:** leer los pendientes del pack y de la guía tras completarse T7 y P3-04.
- **Impacto observado:** `vehicle-packs/subaru-brz-zc6-2020/README.md:163` y `procedures/cambio-aceite-y-filtro.md:162` siguen listando como pendientes «anotar la pasada T6 y su `pack_hash` en la Trazabilidad de la ADR-0011, actualizar `docs/04-hoja-de-ruta.md` y `docs/08-backlog-mvp.md`» y «P3-04: actualizar `packages/viewer-2d/README.md` (… ya no ciertos)», cuando la Trazabilidad de ADR-0011, `docs/04` y `docs/08` ya citan T6/`pack_hash 4b5036de…` y el README de `viewer-2d` ya está actualizado (P3-04 verificado en §3.2). Además `docs/04-hoja-de-ruta.md:65` aún incluye «actualizar el README de `viewer-2d` (P3-04, propiedad UX)» como tarea pendiente, mientras `docs/04:55` lo da por hecho. Sin impacto de seguridad; incoherencia de mantenimiento.
- **Evidencia reproducible:** `README.md:163` (pack), `procedures/cambio-aceite-y-filtro.md:162`, `docs/04-hoja-de-ruta.md:55,65`, ADR-0011 Trazabilidad T6, SHA-256 `54646dd9…` del README de `viewer-2d`.
- **Recomendación (Archivista/Mavis):** marcar esos pendientes como cumplidos en la pasada de registro del PASS y quitar P3-04 de la lista de pendientes de `docs/04:65`.

#### F-P3-D (P3) — Efecto `engine.oil_filter_removed` listado en el grupo de pasos equivocado de la guía
- **Condición que lo dispara:** leer el grupo 10 de `procedures/cambio-aceite-y-filtro.md:105`.
- **Impacto observado:** incluye `engine.oil_filter_removed` entre los «Efectos» del grupo 10 (limpiar asiento, lubricar goma, instalar y apretar filtro), cuando es el efecto del paso 8 `remove_oil_filter` (ya listado en la línea 103). En el YAML estructurado (fuente de verdad) cada paso tiene su efecto correcto; afecta solo a la guía narrativa.
- **Evidencia reproducible:** `procedures/cambio-aceite-y-filtro.md:103,105` frente a `procedures/cambio-aceite-y-filtro.yaml` (pasos `remove_oil_filter` y `clean_filter_seat`…).
- **Recomendación (Archivista):** retirar `engine.oil_filter_removed` de la lista de efectos del grupo 10 o anotar que procede del paso 8.

#### F-P3-E (P3) — Pre-registro de `last_review_report` a un informe aún no emitido
- **Condición que lo dispara:** leer `vehicle-packs/subaru-brz-zc6-2020/pack.yaml:141` antes de la emisión de este informe.
- **Impacto observado:** `quality.last_review_report: "docs/reviews/2026-12-15-reauditoria-final-g0-brz.md"` apuntaba a un archivo inexistente (también `pack.yaml:5-6,123,143`; `README.md:5,34,162-163`; guía:5,156; `packages/viewer-2d/README.md:44,200`), si bien todos declaran explícitamente que el informe está «previsto, aún no emitido» y que «el veredicto no se afirma». Con la emisión de este informe en la ruta exacta, la referencia queda resuelta. **No es defecto del veredicto**; el pre-registro de una ruta no existente es una práctica frágil (si el informe no se emite o el veredicto difiere, el manifiesto queda con una referencia falsa).
- **Evidencia reproducible:** `pack.yaml:140-143`; ausencia del archivo en el listado de `docs/reviews/` anterior a esta emisión; existencia ahora de este informe.
- **Recomendación (Archivista):** en futuras pasadas, usar `last_review_report: null` (o `pending`) hasta que el informe exista; en el registro del PASS, actualizar estado/textos del pack sin cambiar `draft`/`executable: false`.

**Observaciones que no son hallazgos:** (I) `docs/08-backlog-mvp.md:14` conserva en la celda GT-101 una secuencia histórica con «23 specs: 12 verified / 6 unverified / 5 quarantine» seguida del estado T6 correcto (24 specs: 15/2/0/7): es una nota cronológica de la evolución T4→T6, no estado vigente. (II) `docs/08-backlog-mvp.md:17` (GT-104) dice «pendiente la auditoría QA de diseño»: la revisión del contrato 2D se realiza en esta pasada; Mavis puede actualizarlo al registrar el PASS.

## 5. Notas del Diseñador de Taller 3D y pre-registro

### 5.1 Nota (a): nodo ilustrativo y texto «punto de apoyo no verificado; no usar como guía» con D-16 ya `verified`
**Valoración de QA: SE ACEPTA (correcta y conservadora).** Hechos verificados: (H) el SVG v1 no dibuja posiciones de apoyo reales: `lift_support_generic_illustrative` es un recuadro discontinuo con pictograma genérico y `data-illustrative="true"`, separado del dibujo del vehículo, con el texto exacto en dos líneas; `place_jack_stands` (`draft`, `effects: []`) lo enlaza como único binding y `parameters.support_points` referencia `@spec(lift.support_points.jack_stand_locations_s016)`; `assets/licenses.yaml` describe el nodo como ilustrativo y no verificado; `packages/viewer-2d/README.md` (§3.4, §3.6, §8.4) mantiene el texto mientras el SVG v1 no represente posiciones reales y remite la geometría exacta a la figura local de S-017, que no se copia; la spec D-16 es `verified` por convalidación acotada con fuente no oficial S-017. (I) Mantener el texto de cautela es más seguro que retirarlo: el asset no es una guía de taller y D-16 no convierte el pictograma en ubicación real. No procede cambio.

### 5.2 Nota (b): etiqueta de D-15 «más de 5 minutos (umbral mínimo)» sin reproducir el valor numérico
**Valoración de QA: SE ACEPTA.** Hechos verificados: (H) la spec D-15 tiene `value: "> 5"`, `unit: min`, sin `tolerance`, y la etiqueta/notas la presentan como «más de 5 minutos (umbral mínimo)»; `check_oil_level` la usa como parámetro `wait_time: @spec(engine.oil.level_check_wait_time)` y no como check `measurement`; el README de `viewer-2d` (§2.4 y §3.3) la presenta como «más de 5 minutos (umbral mínimo)», nunca como valor exacto; la guía narrativa usa la misma formulación. (I) Cumple la condición del dictamen previo §2.2 y no inventa tolerancia ni medición. No procede cambio.

### 5.3 Pre-registro de la ruta del informe
La ruta pre-registrada en `pack.yaml:141` coincide exactamente con la ruta de este informe; la referencia queda resuelta al emitirse. El pack declaró en todos los puntos que era provisional y que el veredicto no se afirmaba, por lo que no hubo anticipación indebida de PASS. Se recomienda la práctica de F-P3-E para el futuro.

## 6. Actos posteriores al PASS (cierre formal y antes de G1)

El PASS emitido por el Verificador es el informe de G0-BRZ-10; conforme a ADR-0008 §3, **la puerta se declara cerrada cuando, además, Mavis lo registra**. Este informe no edita el pack ni los docs. Acciones que corresponden a otros responsables (no son condiciones del PASS, son su registro y la limpieza documental):

1. **Mavis (docs):** registrar el PASS de G0-BRZ y la referencia a este informe (con su SHA-256) en `docs/04`, `docs/08`, `docs/00`, `docs/03`, `docs/fuentes.md`, `README.md` raíz, `visual/garage-twin-plan.html` y `docs/adr/ADR-0011` (Trazabilidad: de «re-auditoría final pendiente» a PASS emitido), sustituyendo «G0-BRZ PARTIAL / re-auditoría final pendiente» por «G0-BRZ: PASS de QA emitido; cerrado con el registro; pack y procedimiento siguen `draft`/`executable: false`». Incluye `docs/04:65` (quitar P3-04 de pendientes), `docs/08:17` (revisión de diseño QA) y `packages/viewer-2d/README.md:44,200,637` (veredicto ya pendiente → PASS; los bloqueos de `validated`/G1 siguen).
2. **Archivista de Vehicle Packs (pack):** registrar el PASS en `pack.yaml` (comentarios 5-6, `blocked_by` 123, `open_blockers` 143, `quality`; **sin cambiar `status: draft` ni `executable: false`**), `README.md` (5, 13, 162-163; §8), `procedures/cambio-aceite-y-filtro.md` (5, 156, 162) y `vehicle.yaml` (`pending`), y corregir F-P3-A…F-P3-D. Cualquier edición cambia el `pack_hash`: comunicarlo a Mavis y re-ejecutar `npm run validate:packs` y `npm test` (mantener BRZ 0 errores/0 avisos y 103/103).
3. **G0-BRZ-05** sigue cumplido con la reserva ya registrada (D-16 por convalidación acotada del usuario con S-017, fuente no oficial; cuando exista fuente oficial Subaru aplicable, sustituir o revisar S-017 y la convalidación).
4. **Antes de G1 (no autorizado por este PASS):**
   - **ADR v0.2** (P2-01/P2-02): desactivación del estado protegido, bajada/retirada de soportes, gate ejecutable «vehículo en el suelo» en `start_engine` y prohibición de `start_engine` con el estado protegido activo (Mavis/Arquitecto del Simulador).
   - **Veredicto separado del Verificador** para `pack.status: validated` y procedimiento `status: validated` + `executable: true` (sin `blocked_by`), con re-auditoría del procedimiento y de las pruebas del motor.
   - Decisiones del usuario: licencia de publicación del SVG; licencia de S-011 para uso externo/distribución (R-1 no es licencia); fuente oficial Subaru para puntos de apoyo; números OEM; D-12/D-13 (siguen `unverified`, no usables); toolchain de UI; Brembo queda para G2.
5. **Prohibiciones vigentes:** no presentar el pack como guía de taller real; no comercializar ni redistribuir (S-011, S-016/S-017 sin licencia; SVG sin licencia de publicación); no importar datos de S-016/S-017 fuera de D-16; no usar D-17…D-23 ni D-12/D-13 en pasos, checklist, simulación o examen.

## 7. No verificado / límites

- **Fuentes primarias no reextraídas (P):** no se reabrieron en esta pasada los PDF locales de S-011/S-012/S-014 ni la app local S-016/S-017; las citas de página y valores se aceptan de los dictámenes previos de QA (R-1, LU-2, precondiciones de arranque, D-16) y del registro del pack. Cualquier cambio de página/valor exigirá nueva comprobación.
- **Verificación visual del SVG (P):** no se renderizó el SVG en navegador real ni se comprobaron zoom 200 %, contraste o teclado; el propio Diseñador declara no haber podido obtener captura en su sesión. Se verificaron estructura, `id`/`node_id` y ausencia de datos numéricos del coche, no la maquetación renderizada. Corresponde a la UI/fase (c).
- **Sesión guiada / UI / 3D (P):** no existen aún código de `viewer-2d`, `apps/desktop` ni `viewer-3d`; no hay prueba E2E ni checklist exportable reales. El fail-closed se verificó con el motor y el bundle reales (la sesión no inicia en `draft`); no es posible una sesión ejecutable porque el contrato v0.1 no la admite (P2-01/P2-02).
- **Pruebas negativas TEST5/TEST6 (P):** no se ejecutaron (script sin coincidencia del texto a mutar). La propiedad subyacente (ausencia de `== false` y de `measurement` en el procedimiento real) se comprobó directamente en el bundle; las reglas de compilador/motor se leyeron en el código.
- **Legal y licencias (P):** no es asesoría legal ni verificación independiente de la procedencia de S-011 ni de la titularidad de S-016/S-017; la declaración del usuario (2026-12-15) está registrada pero no verificada de forma independiente; el readme de la app declara copia no autorizada de Toyota. La convalidación de los puntos de apoyo XF8S (86 MY 2017 EE. UU.) para el BRZ 2020 es una decisión interna de riesgo del propietario, no una equivalencia técnica ni fuente oficial Subaru.
- **Cobertura documental (P):** revisión humana completa de S-011 (4.202 páginas) y S-012 no realizada (revisión selectiva, `full_text_reviewed: false`); S-013…S-015 y D-12/D-13 siguen pendientes de dictamen solo para la promoción de sus propias specs; no afectan a G0-BRZ. Brembo y frenos (G2) no revisados.
- **Unidad real GT86 (P):** G0 real PARTIAL y pack congelado sin cambio; este PASS no valida el Toyota GT86 2019 del usuario ni sustituye el manual de su coche.
- **Promoción (P):** este informe **no** verifica ni concede `validated`/`executable: true`; la comprobación de que el compilador admita un procedimiento protegido en modo `validated`+`executable` (TEST2) confirma que esa promoción exige re-auditoría y ADR v0.2, no la autoriza.

## Anexo · Comandos reproducibles (PowerShell, raíz del workspace)

```powershell
npm run validate:packs
npm test
node packages/pack-compiler/src/cli.ts vehicle-packs/subaru-brz-zc6-2020 --out "$env:TEMP\gt_qa_final_g0_20261215_a" --json
node packages/pack-compiler/src/cli.ts vehicle-packs/subaru-brz-zc6-2020 --out "$env:TEMP\gt_qa_final_g0_20261215_b" --json
node packages/pack-compiler/src/cli.ts vehicle-packs/toyota-gt86-zn6 --out "$env:TEMP\gt_qa_final_g0_20261215_gt86" --json
Get-FileHash -Algorithm SHA256 -LiteralPath vehicle-packs/subaru-brz-zc6-2020/pack.yaml, vehicle-packs/subaru-brz-zc6-2020/vehicle.yaml, vehicle-packs/subaru-brz-zc6-2020/sources.yaml, vehicle-packs/subaru-brz-zc6-2020/states.yaml, vehicle-packs/subaru-brz-zc6-2020/README.md, vehicle-packs/subaru-brz-zc6-2020/procedures/cambio-aceite-y-filtro.yaml, vehicle-packs/subaru-brz-zc6-2020/procedures/cambio-aceite-y-filtro.md, vehicle-packs/subaru-brz-zc6-2020/parts/parts.yaml, vehicle-packs/subaru-brz-zc6-2020/tools/tools.yaml, vehicle-packs/subaru-brz-zc6-2020/consumables/consumables.yaml, vehicle-packs/subaru-brz-zc6-2020/assets/licenses.yaml, vehicle-packs/subaru-brz-zc6-2020/assets/lubrication-2d.svg, packages/viewer-2d/README.md
node "%TEMP\gt_qa_consistency.mjs"
node "%TEMP\gt_qa_links.mjs"
node "%TEMP\gt_qa_engine_check.mjs"
```

Los scripts `gt_qa_analyze.mjs`, `gt_qa_consistency.mjs`, `gt_qa_links.mjs`, `gt_qa_mutations*.mjs` y `gt_qa_engine_check.mjs` viven en `%TEMP` (fuera del workspace) y no forman parte del entregable. Las copias mutadas `gt_qa_mut1…4` son temporales y no tocaron el pack real.

---

**Veredicto final: PASS de G0-BRZ** (informe de G0-BRZ-10) para el estado `pack_hash 4b5036deed36ee9ca887bf3344188dc6443b0750701dddaf71abebfe84c36d6d`. Sin P0/P1 abiertos. P2-01/P2-02 abiertos y planificados (ADR v0.2 antes de G1); P2-03 y P3-01…P3-05 cerrados; P3 nuevos documentales F-P3-A…F-P3-E no bloqueantes. El pack y el procedimiento **siguen `draft` y `executable: false`**; el cierre formal de la puerta queda sujeto al registro de Mavis (`docs/04`, `docs/08`) y del dueño del pack (`pack.yaml`/README), y la promoción a `validated`/`executable: true` exige veredicto separado y el ADR v0.2.
