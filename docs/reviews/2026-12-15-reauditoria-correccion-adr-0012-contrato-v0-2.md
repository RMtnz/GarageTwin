# Re-auditoría QA — corrección del dictamen FAIL sobre ADR-0012 (contrato v0.2), implementación y guía

- **Informe:** `docs/reviews/2026-12-15-reauditoria-correccion-adr-0012-contrato-v0-2.md`
- **Fecha:** 2026-12-15 (hora local 20:51 +01:00)
- **Emisor:** Verificador de Seguridad y Calidad — re-auditoría independiente (segunda pasada); no edita el entregable.
- **Objeto:** corrección del dictamen FAIL de 2026-12-15 (`docs/reviews/2026-12-15-dictamen-adr-0012-contrato-v0-2.md`, SHA-256 `8b1b53fc112078da36341187bd48320e0f4f0789319521211ffe82258af85a85`) aplicada por el Arquitecto del Simulador y Mavis el 2026-12-15 sobre:
  - `docs/adr/ADR-0012-contrato-v0-2-bajada-retirada-soportes-y-gate-arranque-suelo.md` (SHA-256 `2ba5197998c0e3820840876ef3e9b7238d333f1c5ff39b26809ece1ec65f6ef5`, 245 líneas).
  - `docs/adr/ADR-0003-motor-determinista-fail-closed.md` (SHA-256 `e3ae7bb891b96dc01dea52abe9e72820531fbaed1559031398b72941de08bea7`).
  - Implementación: `packages/pack-compiler/src/semantics.ts` (`bcc46218…`), `packages/pack-compiler/src/cli.ts` (`19b372bb…`), `packages/sim-core/src/engine.ts` (`dd97463a…`) y README de ambos paquetes; pruebas `packages/pack-compiler/test/v02.test.ts` (`1ab4e423…`), `packages/sim-core/test/v02.test.ts` (`e3c6f571…`) y `tests/cli.test.ts` (`a007baed…`).
  - Guía y documentación: `docs/schemas/README.md` (`97f3ab4b…`), `docs/schemas/vehicle-pack.v0.1.schema.json` (`3af4f926…`; antes `312a0795…`), `README.md`, `AGENTS.md`, `docs/00-resumen-ejecutivo.md`, `docs/03-arquitectura.md`, `docs/04-hoja-de-ruta.md`, `docs/05-agentes.md`, `docs/08-backlog-mvp.md` y `visual/garage-twin-plan.html`.
  - Estado de los packs `vehicle-packs/subaru-brz-zc6-2020` y `vehicle-packs/toyota-gt86-zn6` (no modificados por la corrección).
- **Decisión auditada para P1-01:** **opción A** (Mavis, propietario del proyecto): en v0.2 un procedimiento `draft`/no ejecutable puede declarar efectos y modelo de fases sobre el estado protegido y superar el compilador con validación completa de seguridad; `validated` + `executable: true` se reserva a la ejecución en `sim-core` (defensa en profundidad y rechazo de sesión) y a la promoción. v0.1 intacto.
- **Veredicto:** **PASS** — sin hallazgos abiertos (0 P0, 0 P1, 0 P2, 0 P3). Los seis hallazgos del dictamen previo (P1-01, P2-01, P2-02, P3-01, P3-02, P3-03) quedan cerrados y O-04 resuelta; O-01 se mantiene sin cambio según ADR-0012 §2.
- **Migración §9:** **autorizada** con las condiciones de §1.3. El veredicto separado para `status: validated` / `executable: true` queda para después de la migración (checklist §1.4 del dictamen previo).

## 1. Veredicto y decisiones

### 1.1 Cierre de los hallazgos del dictamen previo

| Hallazgo previo | Sev. | Estado | Evidencia principal |
|---|---|---|---|
| P1-01 (contradicción §4.1 ↔ §9; migración §9 bloqueada) | P1 | **Cerrado** | ADR-0012 §4.1 (l. 53), §5.8 (l. 73), §6.2–6.3 (l. 80–81), §6.7 (l. 85), §7, §8, §9 (l. 173–245), «Compatibilidad y migración» (l. 132–147) y Trazabilidad (l. 149–166) son coherentes con la opción A; `semantics.ts:992` (solo v0.1 exige `validated`+`executable` en compilación), `semantics.ts:716` y `:1011`; `engine.ts:1321` y `:1347` (guardas de ejecución); pruebas `packages/pack-compiler/test/v02.test.ts:533,553,598`; migración §9 en copia temporal nueva: exit 0, 24 pasos, 0/0, `draft`, `executable: false`, `schema_version: 0.2`; `start_session` rechazado `action_not_accepted`. |
| P2-01 (propiedades extra aceptadas en runtime) | P2 | **Cerrado** | `engine.ts:52,1032,1286–1292`; sonda runtime: propiedad extra en efecto (protegido y no protegido) ⇒ `SafetyBlocked` `E-STATE-TYPE` sin `EffectsApplied`; claves exactas válidas; bundle 0.1 con efecto objeto ⇒ `E-STATE-TYPE`; prueba `packages/sim-core/test/v02.test.ts:341`. |
| P2-02 (reactivación `true→true` aceptada en runtime) | P2 | **Cerrado** | `engine.ts:1327,1376`; reactivación `true→true` ⇒ `E-SAFETY-GATE` con `missing` «estado protegido inactivo (ya estaba activo)»; desactivación de inactivo ⇒ `protected_precondition_failed` (con precondición) o `E-SAFETY-GATE` (sin ella); prueba `packages/sim-core/test/v02.test.ts:386`. |
| P3-01 («diferidos a v0.2» para `number`/`enum`) | P3 | **Cerrado** | `docs/schemas/README.md:79,183,248`; ADR-0003 l. 5 (nota de vigencia) y 35, 114, 157; JSON v0.1 l. 1758 y 1773; no queda «diferidos a v0.2» vigente en ninguno de esos documentos. |
| P3-02 (§11.4 sin el requisito `validated`+`executable: true`) | P3 | **Cerrado** | `docs/schemas/README.md` §11.4 (l. 340–346) recoge el requisito de ejecución, que la migración en `draft` compila 0/0 y que la promoción es un acto separado con veredicto de QA; §11.2 (l. 271–306) y §11.3 (l. 308–326) reflejan la opción A, P2-01, P2-02 y el rechazo `action_not_accepted` de la sesión `draft`. |
| P3-03 (CLI imprime «v0.1» en packs v0.2) | P3 | **Cerrado** | `cli.ts:48` (ayuda `GarageTwin · pack-compiler (contratos v0.1/v0.2)`) y `cli.ts:177` (cabecera `GarageTwin · pack-compiler (contrato v…` según `report.schema_version`); `tests/cli.test.ts:31,202–210,231`; `--json`, `--out` y artefactos sin cambios. |

Estado de las observaciones previas: **O-01** sin cambio (duplicado idéntico aceptado en runtime; coherente con ADR-0012 §2 y con `E-DUP` del compilador); **O-02** resuelta (ADR-0012 declara «Aceptada técnicamente — 2026-12-15; corrección de los hallazgos del dictamen QA FAIL de 2026-12-15 aplicada el 2026-12-15 y pendiente de re-auditoría», sin promoción; documentación sincronizada en consecuencia); **O-03** regularizada (`docs/04-hoja-de-ruta.md` re-sincronizado, con el estado «re-auditoría de QA pendiente y migración del pack aún no autorizada»); **O-04** resuelta (prueba del compilador adaptada a la opción A y nuevas pruebas añadidas).

### 1.2 Aceptación de la corrección

**Se aceptan** la ADR-0012 corregida, su implementación en `packages/pack-compiler` y `packages/sim-core`, las pruebas, la guía `docs/schemas/README.md` §11 y la sincronización documental. La opción A queda fijada de forma coherente en contrato (§4.1, §5.8, §6, §7, §8, §9, «Compatibilidad y migración», Trazabilidad), código (compilador y motor), pruebas (compilador, núcleo y CLI) y guía. v0.1 permanece intacto. No se ha observado ninguna regresión ni ningún camino que permita ejecutar una acción peligrosa: el compilador v0.2 valida todos los requisitos de seguridad también en `draft`; el motor rechaza la sesión sobre `draft`/no ejecutable y mantiene las guardas de ejecución; el bundle v0.2 compilado desde `draft` solo sirve para inspección/autoría.

### 1.3 Decisión expresa sobre la autorización de la migración §9 del pack `vehicle-packs/subaru-brz-zc6-2020`

**AUTORIZADA** la migración del procedimiento BRZ al contrato v0.2 conforme a ADR-0012 §9 (con la redacción de la ADR corregida, SHA-256 `2ba51979…`), con estas condiciones:

1. **Alcance exacto de §9:** etiquetas `garage-twin/*@0.2` en `pack.yaml`, `vehicle.yaml`, `sources.yaml` y `states.yaml` (no en `assets/licenses.yaml`, que conserva `garage-twin/assets@0.1`); en `place_jack_stands` sustituir `effects: []` por `[{ state: vehicle.supported_on_jack_stands, value: true }]` conservando `action_type: place_tool`, `target: lift.support_points`, `tool: tool.jack_stands`, `parameters.support_points: "@spec(lift.support_points.jack_stand_locations_s016)"`, las 4 precondiciones auxiliares, el `tool_required` y los 4 `safety_gate == true`; insertar el paso `maint.oil_and_filter.lower_vehicle_and_remove_jack_stands` (`action_type: lower_vehicle`, `target: lift.support_points`, `tool: tool.jack_stands`, mismo `support_points`, efecto `{ state: vehicle.supported_on_jack_stands, value: false }`, precondiciones con el estado protegido y los auxiliares y `engine.oil_filler_cap_installed`, `tool_required` de `tool.jack_stands` y 4 `safety_gate` auxiliares, `safety_gate: true`, `visual_bindings.schematic_2d` con `asset: assets/lubrication-2d.svg` y `node_id: lift_support_generic_illustrative`) entre `install_filler_cap` y `start_engine_for_level_check`; en los seis pasos posteriores (`start_engine_for_level_check`, `stop_engine_wait`, `check_oil_level`, `start_engine_leak_check`, `inspect_oil_leaks`, `final_verification`) retirar la precondición `vehicle.supported_on_jack_stands` y añadir en `checks` un `safety_gate` con `rule: "vehicle.supported_on_jack_stands == false"`, conservando el resto de precondiciones y checks; añadir ese mismo `safety_gate` a `final_checks` (recomendado al final, tras los existentes).
2. **Textos y `hints`:** redactar instrucción y `hints` del paso `lower_vehicle` y actualizar los comentarios/`hints` que declaran la «Limitación v0.1 (P2-01/P2-02)» (cabecera del YAML, pasos 2, 18, 21 y 23, `states.yaml`) usando únicamente los textos ya verificados del pack (S-011/S-012/spec textual `engine.oil.start_and_leak_check_preconditions`), sin añadir páginas, valores, números de pieza ni afirmaciones nuevas; el Archivista decide la redacción final y su trazabilidad.
3. **Intacto:** conservar `states.yaml` (22 estados; solo cambia la etiqueta `schema`), las 24 specs, `parts`, `tools`, `consumables` y `assets` (incluida `assets/licenses.yaml`); no migrar `toyota-gt86-zn6`; no declarar P2-01/P2-02 cerrados «en el pack» en la documentación hasta que QA re-audite la migración.
4. **Estado del pack:** mantener `status: draft` del pack, `status: draft` del procedimiento y `executable: false` en manifiesto y procedimiento. **No** conceder `validated` ni `executable: true`: la promoción es un acto separado posterior a la migración y a un veredicto favorable de QA (checklist §1.4 del dictamen previo).
5. **Verificación obligatoria antes de entregar:** `npm run validate:packs` exit 0 con BRZ VÁLIDO, 24 pasos, 0 errores/0 avisos, `draft` y nuevo `pack_hash`; `npm test` en verde (124/124 o más); dos compilaciones con `--out` idénticas byte a byte; el bundle v0.2 compilado desde `draft` conserva el rechazo `action_not_accepted` en `start_session`.
6. **Registro y solicitud de re-auditoría:** registrar el nuevo `pack_hash` y el resumen de cambios en la Trazabilidad de ADR-0012/pack y solicitar a QA la re-auditoría de la migración y del nuevo `pack_hash` antes de cualquier promoción o de declarar P2-01/P2-02 cerrados en el pack.
7. **Límites de propiedad:** la migración se limita a `vehicle-packs/subaru-brz-zc6-2020/`; cualquier cambio documental de registro fuera del pack (Mavis) debe reflejar solo el estado real (migrado, `draft`, `executable: false`, pendiente de re-auditoría de QA y de veredicto separado).

Nota de referencia: la vista previa independiente de QA en copia temporal nueva (`%TEMP%/qa-reaud-adr0012-brz-migrated`) da exit 0, 24 pasos, 0/0, `pack_status: draft`, `schema_version: 0.2` y `pack_hash 2955cbba0ade418328f4d9fee072464dc3ace80848570433090d15bf66cbfc71` con textos/`hints` de marcador propios; **no es un hash definitivo** (depende de la redacción final del Archivista), igual que el `c6aa7a87…` de la vista previa del Arquitecto, cuya reproducibilidad sí se comprobó (24 pasos, `draft`, 0/0).

### 1.4 Veredicto posterior de `status: validated` / `executable: true`

No se emite en esta re-auditoría ni forma parte de esta autorización. Queda para **después de ejecutada la migración §9** y se realizará conforme al checklist §1.4 del dictamen previo (estado del pack y trazabilidad de fuentes; procedimiento completo y textos contrastables; compilación determinista con los cinco artefactos; ejecución real en `sim-core` del bundle del pack con replay determinista; fail-closed en runtime con el pack real y mutaciones; compatibilidad GT86 y ausencia de datos críticos nuevos sin fuente; documentación actualizada y registro del nuevo `pack_hash`).

## 2. Comprobaciones realizadas

1. **Hashes de referencia:** verificación SHA-256 independiente de los 23 archivos de referencia (incluidos ambos packs, el informe previo y ADR-0003); todos coinciden con los valores entregados por Mavis o registrados en el dictamen previo.
2. **Lectura documental:** ADR-0012 completa (245 líneas), ADR-0003 (nota de vigencia y líneas 35, 114, 157), `docs/schemas/README.md` §11 completo y líneas 79, 183, 248, README/AGENTS/docs 00/03/04/05/08/visual (afirmaciones de estado, 124/124, opción A, re-auditoría pendiente y ausencia de promoción), README de `pack-compiler` y `sim-core`.
3. **Lectura de código:** `semantics.ts` (716–813 y 880–1114), `engine.ts` (35–79, 930–1064, 1240–1449 y validación de `schema_version`), `cli.ts` completo, y pruebas `v02.test.ts` (compilador y núcleo) y `tests/cli.test.ts`.
4. **Suite y validación:** `npm test`, `npm run test:compiler`, `npm run test:core`, `npm run test:integration` y `npm run validate:packs` (resultados en §3.1).
5. **Migración §9 en copia temporal nueva:** script propio `qa-reaud-adr0012-migrate.mjs` → `%TEMP%/qa-reaud-adr0012-brz-migrated`; compilación con `--json` y dos veces con `--out` (`qa-reaud-adr0012-out-a`, `-b`), comparación byte a byte de los cinco artefactos.
6. **Sonda del bundle `draft` migrado en `sim-core`:** `qa-reaud-adr0012-probe.mjs` (`createSession`, `start_session`, `replay`).
7. **Sonda de incumplimientos en `draft`:** `qa-reaud-adr0012-draft-violations.mjs` sobre el fixture v0.2 convertido a `draft` (9 casos: base, propiedad extra, `value` no booleano, duplicado, baja sin EPI, arranque sin gate, paso posterior sin gate negativo, estado no declarado, etiqueta mixta).
8. **Sonda v0.1 de activación protegida:** copia temporal `%TEMP%/qa-reaud-adr0012-brz-v01-activation` (pack BRZ v0.1 con efecto `vehicle.supported_on_jack_stands` en `place_jack_stands` de un procedimiento `draft`) compilada con la CLI.
9. **Re-ejecución de baterías previas:** `qa-adr0012-runtime-bypass.mjs`, `qa-adr0012-compiler-bypass.mjs`, `qa-adr0012-v01-check.mjs` y `qa-adr0012-final-gate.mjs` (se advierte que la sección `v01` de `compiler-bypass` no es válida, como ya se documentó en el dictamen previo; los resultados v0.1 válidos provienen de `v01-check`).
10. **Compilación determinista de packs reales v0.1:** BRZ y GT86, dos veces cada uno con `--out` (`qa-reaud-brz-1/2`, `qa-reaud-gt86-1/2`); artefactos BRZ comparados con los hashes registrados en el dictamen previo; vista previa del Arquitecto (`%TEMP%/arch-adr0012-brz-preview`) recompilada para verificar el `pack_hash` declarado en la ADR.
11. **Equivalencia de esquemas:** `qa-adr0012-schema-compare.mjs` (JSON publicado sin `title`/`description` frente a `schema-v01.ts`/`schema-v02.ts`; delta v0.1→v0.2).
12. **Documentación y trazabilidad:** escaneo de afirmaciones de estado en README, AGENTS, docs 00/03/04/05/08, visual, guía y README de paquetes; listado de archivos modificados tras el dictamen previo (20:26:30) y mtime máximo de `vehicle-packs/`; escaneo de secretos/datos personales en los 20 archivos modificados (solo coincide la línea de checklist «Sin secretos, datos personales ni assets sin licencia» de `AGENTS.md`); comprobación de BOM, UTF-8 y saltos de línea.
13. **Hashes de cierre:** recalculados al final de la sesión (§7).

## 3. Evidencia y resultados observados

### 3.1 Suite, validación de packs y v0.1 intacto

| Comando | Resultado |
|---|---|
| `npm test` | exit 0; **124 tests, 124 pass, 0 fail**, 0 skipped, `duration_ms 4580.49` (41 compilador + 60 núcleo + 23 integración/neutralidad; 7 pruebas CLI). |
| `npm run test:compiler` | exit 0; **41/41** (30 previas + 11 de contrato v0.2, incluidas las 3 nuevas de `draft`). |
| `npm run test:core` | exit 0; **60/60** (51 previas + 9 de contrato v0.2, incluidas las 3 nuevas de P2-01/P2-02/guardas). |
| `npm run test:integration` | exit 0; **23/23** (incluye la nueva prueba CLI de cabecera/contrato v0.2). |
| `npm run validate:packs` | exit 0. BRZ VÁLIDO: 0 errores / 0 avisos, 7 fuentes, 24 specs, 22 estados, 9 piezas, 5 herramientas, 1 consumible, 1 procedimiento, **23 pasos**, 1 asset, `pack_hash 82876bce9d19dae9bd13cb04af9df5f4d72df65885a5cce91ef059061f3d883b`. GT86 VÁLIDO: 0 errores / **1 aviso `E-UNIT`** en `vehicle.yaml#/unit_profile/engine_code:47`, `pack_hash 5908cc343d68ad6aa32ba4e75a70ecf365305da51a0302d8e99af9a9c5a47014`. |

Artefactos v0.1 compilados con `--out` (dos ejecuciones idénticas byte a byte en cada pack):

| Artefacto | BRZ (idéntico a la línea base del dictamen previo) | GT86 |
|---|---|---|
| `assets.manifest.json` | `adbf92ceb5baf462b302c0412091d2896fb1b1c586bb81475db4eb59574eec33` (972 B) | `346cd6c5b38fa03ae9c834dcd7e60cd8dcc68a7cf821b2959fbcee12dea3a8a7` (78 B) |
| `compile.report.json` | `139e3e5738d20842ab649f3cab4ef5f8c9e1b0812fe5c95017dee7706401bad5` (485 B) | `bb4e38d9b89bb56fa54598c50fa57e69ff99b482e701b993623a8c5829094111` (917 B) |
| `pack.bundle.json` | `bc1b3a3693775831d94fa06ac53d4b4df44758013b892e3a6cb0993e71de3591` (265.366 B) | `9cf87521e2748c11ef289248e911f711c55eaa3ebf19a67e7434b8f0cf97cf31` (74.297 B) |
| `pack.hash` | `d8588a7e40b081c8576deff085231db91f990f2228d485d5581bec6b8f3813ca` (65 B; contenido `82876bce…`) | `161a52c2185638c93681fdb499661b86c250d2e48847d5e7b55231247cd97dd9` (65 B; contenido `5908cc34…`) |
| `search.index.json` | `529bb7346739728937930b63da7a88c5b78e8f8ec12111256e5d889079ed7edd` (28.035 B) | `5e46ab1b9d08722c6cdcef0f5a72842dfac3dcc88fc48e47053705224ea38332` (9.720 B) |

### 3.2 P1-01 (opción A): ADR, implementación, pruebas, migración §9 y rechazo de sesión

- **ADR-0012:** estado «corrección aplicada y pendiente de re-auditoría» (l. 3 y 153); §4.1 requisito 1 distingue ejecución (exige `validated`+`executable: true`) y compilación (no lo exige en v0.2) (l. 53); §4.1 l. 60: en v0.2 la activación se valida en compilación también en `draft`, en ejecución exige `validated`+`executable: true` y estado inactivo, y «en v0.1 se mantiene además el requisito de compilación `validated`+`executable: true`»; §5.8 (l. 73): modelo de fases y reglas de §4/§5 se aplican con independencia del estado del procedimiento y en `draft` no se exime de `E-SAFETY-GATE`, `E-DUP`, `E-STATE-TYPE`, `E-STATE-UNDECLARED` ni `E-SCHEMA`; §6.2 (l. 80) guardas de ejecución y P2-02; §6.3 (l. 81) claves exactas y P2-01; §6.7 (l. 85) rechazo de sesión en `draft`; §7 tabla de códigos sin códigos nuevos; §8 (l. 104–109) esquema sin cambios y correcciones P1-01/P3-01/P3-02 en la guía; «Compatibilidad y migración» (l. 132–147) con P1-01 (l. 144) y §9 (l. 173–245) con la nota de que en `draft`/`executable: false` la compilación valida todos los requisitos de seguridad; Trazabilidad (l. 149–166) con dictamen previo, decisión, cambios, validación 124/124 y estado «corrección aplicada y pendiente de re-auditoría de QA».
- **Compilador:** `semantics.ts:992` exige `validated`+`executable` en compilación solo si `contractVersion === "0.1"`; en v0.2 la activación (requisitos completos), la desactivación (l. 1011–1039) y el modelo de fases (`validateProtectedPhasesV02`, l. 716–813, invocado en l. 1090–1091) se aplican con independencia del estado del procedimiento.
- **Motor:** las guardas de ejecución de activación (l. 1321) y de desactivación (l. 1347) siguen exigiendo `procedure.status === "validated"` y `manifest_entry.executable === true`; `start_session` rechaza pack no `validated`, procedimiento no `validated` o manifiesto no ejecutable (l. 750–770).
- **Pruebas del compilador:** `v02.test.ts:533` (draft con activación, `lower_vehicle` y fases compila 0/0, 9 pasos, bundle `draft`, doble compilación idéntica), `:553` (bundle `draft` no inicia sesión en `sim-core`: `action_not_accepted`, sesión `ready`, estado protegido `false`) y `:598` (incumplimientos en `draft` con `E-SAFETY-GATE`, `E-DUP`, `E-STATE-TYPE`, `E-STATE-UNDECLARED` y `E-SCHEMA`).
- **Pruebas del núcleo:** `sim-core/test/v02.test.ts:443` (guardas de ejecución de activación y `lower_vehicle` con plan degradado a `draft`/no ejecutable → `E-SAFETY-GATE` con «procedimiento validated y executable», sin efectos).
- **Migración §9 en copia nueva (QA):** `node packages/pack-compiler/src/cli.ts %TEMP%/qa-reaud-adr0012-brz-migrated --json` → **exit 0**, `ok: true`, `schema_version: "0.2"`, `pack_status: "draft"`, 7 fuentes, 24 specs, 22 estados, 9 piezas, 5 herramientas, 1 consumible, 1 procedimiento, **24 pasos**, 1 asset, 0 errores, 0 avisos, `pack_hash 2955cbba0ade418328f4d9fee072464dc3ace80848570433090d15bf66cbfc71`. Dos compilaciones con `--out` (`qa-reaud-adr0012-out-a/b`) idénticas byte a byte:

| Artefacto (preview §9 en `draft`) | SHA-256 |
|---|---|
| `assets.manifest.json` | `adbf92ceb5baf462b302c0412091d2896fb1b1c586bb81475db4eb59574eec33` (972 B; igual que v0.1: assets sin cambios) |
| `compile.report.json` | `2109107896ba045a290d7a7cd89018897c3298e81b9a92d8153567fc36f3aa43` (485 B) |
| `pack.bundle.json` | `155b6ee1734765e97c49622160b45d70c9f6f0bc92635ddcc1b0b891ab5c5eea` (268.179 B) |
| `pack.hash` | `f0c563658a690a19de359b996767ea2b9c296e37055baca1f89d1324cf59a0b4` (65 B; contenido `2955cbba…`) |
| `search.index.json` | `178503b05a5e4b66623850966cae0b4dbe723adc58578b6653bfd01f3cbbce7e` (28.462 B) |

- **Sonda del bundle `draft` en `sim-core`:** `compilePack` → bundle `schema_version "0.2"`, `status "draft"`, procedimiento `status "draft"`, manifiesto `executable false`, 24 pasos; paso `place_jack_stands` (índice 1) con efecto `{state: vehicle.supported_on_jack_stands, value: true}`; paso `lower_vehicle` en índice 17 con efecto `value: false` y precondiciones con el estado protegido; los seis pasos posteriores sin precondición protegida y con `safety_gate "vehicle.supported_on_jack_stands == false"`; `final_checks` con el gate negativo (9 checks). `createSession` aceptado (`ready`); `applyAction(start_session)` → `outcome "rejected"`, `code "action_not_accepted"`, evento `ActionRejected`, `status "ready"`, primer paso `locked`, `vehicle.supported_on_jack_stands = false`; `replay` → `ok true`, `status "ready"`, protegido `false`. La vista previa del Arquitecto (`%TEMP%/arch-adr0012-brz-preview`) recompilada da `ok true`, 24 pasos, 0 errores/0 avisos, `draft` y `pack_hash c6aa7a87f3860e9b498432314752b4080ca89d62a19a1b15e8cee2ebb5d6fe78`, como declara la ADR.
- **Incumplimientos en `draft` (sonda QA sobre fixture v0.2 en `draft`):**

| Caso | Resultado observado |
|---|---|
| `draft_baseline` | `ok: true`, 0 errores, 0 avisos |
| `draft_effect_extra_property` | 1 error `E-STATE-TYPE` |
| `draft_effect_value_string` | 12 errores; incluye `E-STATE-TYPE` (y errores de fase en cascada) |
| `draft_duplicate_state` | 1 error `E-DUP` |
| `draft_lower_no_safety_tool` | 1 error `E-SAFETY-GATE` |
| `draft_start_engine_no_gate` | 2 errores `E-SAFETY-GATE` |
| `draft_post_lower_no_negative_gate` | 1 error `E-SAFETY-GATE` |
| `draft_undeclared_state_gate` | 1 error `E-STATE-UNDECLARED` |
| `draft_mixed_states_tag` | 2 errores `E-SCHEMA` |

- **Batería previa de compilador re-ejecutada:** `draft_procedure_keeps_effects` pasa de 2 `E-SAFETY-GATE` a `ok: true` (0/0); `manifest_executable_false_only` (caso auxiliar) pasa de `E-MANIFEST` + 2 `E-SAFETY-GATE` a solo 1 `E-MANIFEST`; el resto de casos de seguridad conserva los mismos recuentos y códigos que en el dictamen previo (`lower_wrong_action` 1 `E-SAFETY-GATE`; `lower_without_safety_tool_check` 1; `lower_without_protected_precondition` 1; `lower_support_points_mismatch_with_valid_second_spec` 1; `phase_missing_precondition_while_active` 1; `phase_precondition_while_inactive` 1; `phase_negative_gate_while_active` 1; `phase_positive_gate_after_lowering` 1; `phase_missing_negative_gate_after_lowering` 1; `phase_double_activation` 3; `phase_double_deactivation` 5; `phase_end_active_allowed` `ok: true`; `start_engine_no_negative_gate` 2; `start_engine_positive_gate` 4; `start_engine_with_protected_precondition` 2; `start_engine_state_undeclared` 17; etiquetas mixtas 2 `E-SCHEMA`/9 errores; `v02_effect_value_string` y `v02_effect_missing_value` 12; `v02_effect_extra_property` 1 `E-STATE-TYPE`; `v02_effect_duplicate_state` 1 `E-DUP`).
- **v0.1 activación protegida en compilación (sonda QA):** copia BRZ v0.1 con efecto `vehicle.supported_on_jack_stands` en `place_jack_stands` de un procedimiento `draft` → CLI **exit 1**: 1 error `E-SAFETY-GATE` en `procedures/cambio-aceite-y-filtro.yaml` línea 94 (`#/steps/1`): «efecto sobre estado protegido (vehicle.supported_on_jack_stands) en un procedimiento que no es validated y executable: true»; `schema_version: "0.1"`, `pack_hash: null`. La sonda `v01-check` (fixture v0.1 real): `v01_baseline` `ok`; `lower_vehicle` → 1 `E-SCHEMA` en `#/steps/2/action_type`; efecto objeto → 1 `E-STATE-TYPE` en `#/steps/1/effects/0`.

### 3.3 P2-01 y P2-02: defensa en profundidad en ejecución

Sobre el fixture sintético v0.2 y bundles manipulados en memoria (batería `qa-adr0012-runtime-bypass.mjs` re-ejecutada contra el motor corregido):

| Caso | Resultado observado |
|---|---|
| Baseline v0.2 | `completed` (camino feliz con efectos con valor `{state, value}`) |
| Efecto con propiedad extra en `lower_vehicle` (protegido) | **`blocked` `E-STATE-TYPE`**, mensaje «declara un efecto con forma inválida…», eventos `[SafetyBlocked]`, protegido `true`, `status blocked`, sin `EffectsApplied` |
| Efecto con propiedad extra en `drain` (no protegido) | **`blocked` `E-STATE-TYPE`**, `drained: false`, `status blocked` |
| Efecto objeto con clave extra y valor ausente | `blocked` `E-STATE-TYPE`, protegido `true` (prueba del núcleo) |
| Bundle `schema_version "0.1"` con efecto objeto | `blocked` `E-STATE-TYPE` («efecto con valor explícito y el bundle declara schema_version 0.1»), protegido `false` |
| `value` no booleano / ausente / duplicados contradictorios | `blocked` `E-STATE-TYPE`, protegido `true` |
| Duplicado idéntico | aceptado (`step_activated`) — O-01 sin cambio, coherente con §2 |
| Reactivación `true→true` en `lower_vehicle` | **`blocked` `E-SAFETY-GATE`**, mensaje «…falta estado protegido inactivo (ya estaba activo)», eventos `[SafetyBlocked]`, `protectedBefore/After true`, `changes null` |
| Segunda desactivación con precondición protegida declarada | `blocked` `protected_precondition_failed`, sin `EffectsApplied` (prueba del núcleo) |
| Segunda desactivación sin precondición protegida (bundle manipulado) | `blocked` `E-SAFETY-GATE` con `missing` «precondición del estado protegido» y «estado protegido activo (desactivación de un estado inactivo)» (prueba del núcleo) |
| `lower_vehicle` con plan degradado a `draft`/no ejecutable | `blocked` `E-SAFETY-GATE` «…falta procedimiento validated y executable», protegido `true` |
| Activación con plan degradado a `draft`/no ejecutable | `blocked` `E-SAFETY-GATE` «…falta procedimiento validated y executable», protegido `false` (prueba del núcleo) |
| `start_engine` con protegido activo (sin gates / con gate negativo presente) | `SafetyBlocked` `E-SAFETY-GATE`; `engine_running: false`; protegido `true`; `blocked` |
| `start_session` sobre pack `draft` | `ActionRejected` `action_not_accepted`; sesión `ready` |
| `schema_version "0.3"` o ausente | `createSession` rechaza con `bundle_invalid` |
| Gate negativo en paso con estado activo / en `final_checks` | `safety_gate_failed`; `blocked`; protegido `true`; en `final_checks` `completedEvent: false` (sonda `final-gate`: 8 pasos aceptados y bloqueo final en `final_checks[2]`) |
| Check `state equals: false` sobre protegido activo en `final_checks` | `protected_precondition_failed`; `blocked` |

Código verificado: `hasExactEffectKeys` (`engine.ts:52`) exige exactamente las claves propias `state` y `value`; la normalización (`:1032`) solo acepta objetos con esa forma y marca `effectsShapeValid = false` en cualquier otro caso (`:1286–1292` → `SafetyBlocked` `E-STATE-TYPE` antes de aplicar); las guardas de activación (`:1321–1341`) y desactivación (`:1347–1394`) incluyen `inactiveOk` (`:1327`) y `activeOk` (`:1376`) con `missingParts` descriptivo; la aplicación (`:1395–1402`) registra `changes` reales y solo tras superar todas las guardas.

### 3.4 P3-01, P3-02 y P3-03

- **P3-01:** `docs/schemas/README.md:79` y `:183` dicen «`number`/`enum` quedan diferidos a una versión posterior con ADR y migración (ADR-0012 mantiene solo booleanos en v0.2)»; `:248` dice «diferidos a una versión futura con ADR y migración; en v0.1 (y en v0.2) todos los estados son booleanos». `ADR-0003` añade nota de vigencia (l. 5) y corrige l. 35, 114 y 157 («diferidos a una versión posterior con ADR y migración»; l. 157 conserva la mención histórica «se difirieron a v0.2» referida a efectos con valor, que sí se introdujeron en ADR-0012). En `vehicle-pack.v0.1.schema.json` las dos anotaciones afectadas (l. 1758 y 1773) dicen «quedan diferidos a una versión posterior con ADR y migración». El grep global de «diferidos a v0.2» solo encuentra menciones históricas en la Trazabilidad de ADR-0012, la nota de vigencia de ADR-0003 y el dictamen previo. El cambio del JSON v0.1 es **solo de anotaciones**: al retirar `title`/`description`, el JSON v0.1 es idéntico a `VEHICLE_PACK_SCHEMA_V01` (0 diferencias) y el v0.2 a `VEHICLE_PACK_SCHEMA_V02` (0 diferencias); el delta v0.1→v0.2 sigue siendo de 9 cambios (ver §3.5); `validate:packs` mantiene ambos packs válidos con sus hashes; la validación de packs v0.1 no cambia. No hay copia de los bytes anteriores ni Git para un diff byte a byte, pero como ambas versiones son estructuralmente iguales a `schema-v01.ts` sin anotaciones, la diferencia queda confinada a anotaciones y las dos de `number`/`enum` son las corregidas.
- **P3-02:** `docs/schemas/README.md` §11.2 (l. 271–306): efectos con claves exactas y propiedades extra ⇒ `E-STATE-TYPE` «también en el motor, P2-01»; activación y desactivación validadas en v0.2 también en `draft`/no ejecutable (P1-01, opción A), con `validated`+`executable: true` exigido en ejecución y promoción (en v0.1 también en compilación); fases y `start_engine`. §11.3 (l. 308–326): sesión rechazada `action_not_accepted` si pack/procedimiento no `validated` o manifiesto no ejecutable (P1-01, opción A), con «Un bundle v0.2 `draft` compila con validación completa de seguridad pero no es ejecutable»; P2-02 (solo se activa inactivo y se desactiva activo; reactivación `true→true` o desactivación de inactivo ⇒ `E-SAFETY-GATE`); P2-01 (forma inválida, propiedades extra, contradictorios o efecto con valor en bundle 0.1 ⇒ `E-STATE-TYPE`); `safety_gate` con literal `false` efectivo. §11.4 (l. 328–347): migración de un pack; **«Requisito de ejecución (v0.2, P3-02)»** (l. 340–346): modelar y compilar en `draft`/no ejecutable está permitido con validación completa; para que `sim-core` inicie sesión y aplique efectos protegidos el pack y el procedimiento deben estar `validated` y el manifiesto `executable: true`; la migración de §9 conserva `draft`/`executable: false` y la promoción a `validated`/`executable: true` exige veredicto separado de QA.
- **P3-03:** `cli.ts:48` imprime en ayuda `GarageTwin · pack-compiler (contratos v0.1/v0.2)`; `cli.ts:177` imprime la cabecera `GarageTwin · pack-compiler (contrato v` + `report.schema_version` + `)`, es decir «(contrato v0.1)» o «(contrato v0.2)» según el contrato detectado (observado en `validate:packs` y en la compilación de la copia v0.2; la salida `--json` y los artefactos no cambian); `tests/cli.test.ts` actualiza la aserción de cabecera v0.1 (l. 31) y añade la prueba v0.2 (l. 202–231: ayuda con «contratos v0.1/v0.2», cabecera «contrato v0.2», ausencia de «contrato v0.1», `--json` parseable, `--out` y hash). El resto de aserciones v0.1 no cambia (mismas rutas y expectativas; los artefactos BRZ/GT86 son idénticos).

### 3.5 Esquemas y delta v0.1→v0.2

- `qa-adr0012-schema-compare.mjs`: `json01_strip_eq_ts01: true` (0 diferencias), `json02_strip_eq_ts02: true` (0 diferencias), `v02_minus_v01_count: 9`: `$id`; cuatro `const` de etiqueta `0.2` (`pack`, `vehicle`, `sources`, `states`); `Step.effects.items.$ref` de `#/$defs/dottedId` a `#/$defs/effect`; desaparición de `uniqueItems: true` en `Step.effects`; `lower_vehicle` añadido al enum `actionType` (índice 14); nuevo `$defs/effect` con `oneOf` (cadena `dottedId` u objeto `{state, value}` con `additionalProperties: false`). `docs/schemas/vehicle-pack.v0.2.schema.json` (`edb13ffe…`) y `schema-v02.ts` (`6b89dd0c…`) no cambian respecto al dictamen previo.
- No se validó el JSON Schema con un validador externo independiente (sin dependencias); sí la equivalencia estructural con la copia operativa.

### 3.6 Documentación sincronizada, estado real de la ADR y del pack

- **Estado de la ADR-0012:** «Aceptada técnicamente — 2026-12-15; corrección de los hallazgos del dictamen QA FAIL de 2026-12-15 aplicada el 2026-12-15 y pendiente de re-auditoría» (l. 3), «re-auditoría de QA pendiente» (l. 4) y «Estado: corrección aplicada y verificada en local; pendiente de re-auditoría de QA» (l. 153). No se presenta como re-auditada ni promovida.
- **Documentación de Mavis/Arquitecto revisada** (`README.md`, `AGENTS.md`, `docs/00`, `docs/03`, `docs/04`, `docs/05`, `docs/08`, `visual/garage-twin-plan.html`, `docs/schemas/README.md`, README de paquetes): afirma **124/124** (41 compilador + 60 núcleo + 23 integración/neutralidad), el estado «dictamen QA FAIL; corrección aplicada (opción A para P1-01, P2-01, P2-02, P3-01…P3-03) y re-auditoría pendiente», que la migración del pack no está autorizada aún / está pendiente, que el pack BRZ sigue `draft`/`executable: false` con 23 pasos y `pack_hash 82876bce…`, que P2-01/P2-02 siguen abiertos en el pack hasta la migración, y que el veredicto separado de QA para `validated`/`executable: true` queda para después de la migración. El escaneo de patrones de promoción o re-auditoría positiva solo devuelve negaciones («aún no se ha migrado», «no está autorizada», «siguen abiertos en el pack») o contextos v0.1/ajenos (una frase de §7.3 v0.1 de la guía, una mención histórica a la re-auditoría de T3 y el paso futuro 3 de `docs/04` «re-auditoría de QA del pack migrado»). `docs/04-hoja-de-ruta.md` línea 181 recoge la verificación local de la corrección (124/124; migración §9 en copia temporal: exit 0, 24 pasos, 0/0, en `draft`), «re-auditoría de QA pendiente y migración del pack aún no autorizada».
- **Pack BRZ:** sin cambios (mtime máximo 19:44:45, anterior al dictamen previo de 20:26); `pack.yaml` `schema: garage-twin/vehicle-pack@0.1`, `status: draft`, procedimiento `status: draft`/`executable: false`; 23 pasos; `place_jack_stands` con `effects: []`; `states.yaml` 22 estados con `vehicle.supported_on_jack_stands` (`type: boolean`, `initial: false`, `protected: true`); `validate:packs` 0/0 y `pack_hash 82876bce…` idéntico. GT86 sin cambios (`5908cc34…`, 1 aviso `E-UNIT`).
- **Archivos modificados tras el dictamen previo (20:26:30):** exactamente 20 (los 6 de código/pruebas del Arquitecto: `semantics.ts`, `engine.ts`, `cli.ts`, `pack-compiler/test/v02.test.ts`, `sim-core/test/v02.test.ts`, `tests/cli.test.ts`; los 2 README de paquetes y `ADR-0003`, es decir 3; y los 11 de Mavis: `AGENTS.md`, `docs/05`, `docs/08`, `docs/schemas/README.md`, `docs/schemas/vehicle-pack.v0.1.schema.json`, `visual/garage-twin-plan.html`, `docs/00`, `README.md`, `ADR-0012`, `docs/03`, `docs/04`). Ningún archivo de `vehicle-packs/` ni `vehicle-pack.v0.2.schema.json` ni `schema-v02.ts` figura entre ellos.

### 3.7 Codificación, privacidad y límites de la comprobación

- **BOM/UTF-8/fin de línea de los 20 archivos modificados:** todos UTF-8 válidos, **sin BOM**; sin mezcla de finales de línea: LF íntegro en 14 archivos (`semantics.ts`, `engine.ts`, `cli.ts`, las 3 pruebas, `ADR-0003`, README de `pack-compiler`, README de `sim-core`, `AGENTS.md`, `docs/schemas/README.md`, JSON v0.1, `ADR-0012` y `docs/03`) y CRLF íntegro en 6 (`docs/05`, `docs/08`, `docs/00`, `README.md`, `docs/04` y `visual/garage-twin-plan.html`). No se observan caracteres de sustitución ni secuencias inválidas.
- **Privacidad/secretos:** escaneo de los 20 archivos modificados por `usuario`, credenciales (`password`, `api_key`, `secret`, `bearer`, `authorization`) y correos: única coincidencia, la línea de checklist de `AGENTS.md` 62 («Sin secretos, datos personales ni assets sin licencia»). No hay VIN reales ni datos personales nuevos; los fixtures nuevos siguen siendo sintéticos (`example.*`).
- **Límite de método:** sin Git no se puede hacer diff textual de los 20 archivos frente al estado anterior; se verificó el contenido actual íntegro en las zonas afectadas, los hashes de referencia, la lista de mtimes y las pruebas. Tampoco hay copia de los bytes anteriores del JSON v0.1 (§3.4).

## 4. Hallazgos ordenados por severidad

**Ninguno abierto.** P0 = 0, P1 = 0, P2 = 0, P3 = 0. Los hallazgos P1-01, P2-01, P2-02, P3-01, P3-02 y P3-03 del dictamen de 2026-12-15 quedan **cerrados** con la evidencia de §1.1 y §3.

### Observaciones no bloqueantes (no afectan al veredicto ni a la autorización)

- **O-05 (matiz documental en sección v0.1):** `docs/schemas/README.md:186` (§7.3, contrato v0.1) mantiene la redacción «pertenezca a un procedimiento `validated` y `executable: true`» y «no se resuelva el contrato v0.2»; es correcta para v0.1 y §11.2–§11.4 aclara v0.2, pero si se toca la guía en la próxima pasada puede precisarse «en v0.1» / «no se migre el pack». Sin impacto en la corrección ni en la seguridad.
- **O-06 (README del visor 2D fuera de la sincronización):** `packages/viewer-2d/README.md` (no modificado en esta corrección) sigue citando «pendiente de ADR v0.2» en su descripción del vacío v0.1 (p. ej. l. 46, 451, 470); su descripción del estado real del pack (`draft`, 23 pasos, sin migrar, sin gate negativo) sigue siendo correcta. Conviene actualizarlo cuando se migre el pack o en la próxima sincronización documental; no bloquea.

## 5. Qué queda sin verificar y qué se necesita para verificarlo

| No verificado | Motivo | Qué se necesita |
|---|---|---|
| Chequeo estricto de tipos (`tsc`) | No hay `tsc` ni `node_modules`; Node 26 ejecuta con type stripping | Toolchain TypeScript autorizado o revisión estática equivalente |
| Validación del JSON Schema con un validador externo independiente | Sin dependencias externas | Validador autorizado en entorno aislado; la equivalencia estructural ya se comprobó |
| Ejecución en `sim-core` del pack BRZ migrado | La migración §9 no se ha ejecutado (el pack real sigue en v0.1, `draft`, 23 pasos) | Ejecutarla conforme a la autorización §1.3 y re-auditar el bundle real en el siguiente veredicto |
| Redacción e idoneidad del paso `lower_vehicle` y `hints` del BRZ | No existe aún en el pack | Verificación en la re-auditoría de la migración contra S-011/S-012/spec textual, sin páginas ni valores nuevos |
| Edge case: estado protegido genérico con `initial: true` (distinto del reservado, cuyo esquema fija `initial: false`) desactivado sin activación previa | No ejercitado por fixtures ni pack; por lectura de código, el compilador no exige coincidencia de `support_points` al no haber activación previa y el motor bloquea fail-closed (`spMatchOk` falso ⇒ `E-SAFETY-GATE`) | Prueba sintética si se introduce otro estado protegido; no afecta a este pack ni al veredicto |
| Diff byte a byte del JSON v0.1 y de los 20 archivos frente al estado anterior | Sin Git ni copia retenida de los bytes previos | Registro de cambios del responsable; no obstante, la equivalencia en reglas con `schema-v01.ts` está probada |
| UI/visor 2D/3D y flujo de taller | Fuera del ámbito de esta ADR | Pruebas de UI en su propio ámbito |
| Derechos de autor de assets | No hay assets nuevos en esta corrección | No aplica en esta re-auditoría |

## 6. Trazabilidad de la auditoría

- **Scripts temporales (fuera del workspace, en `%TEMP%`):** `qa-reaud-adr0012-migrate.mjs`, `qa-reaud-adr0012-probe.mjs`, `qa-reaud-adr0012-draft-violations.mjs`, `qa-reaud-adr0012-v01-probe.mjs`, `qa-reaud-summarize.mjs`, `qa-reaud-docscan.mjs`, `qa-reaud-docsum.mjs`, `qa-reaud-badfilter.mjs`; reutilizados de la auditoría previa: `qa-adr0012-schema-compare.mjs`, `qa-adr0012-runtime-bypass.mjs`, `qa-adr0012-compiler-bypass.mjs`, `qa-adr0012-v01-check.mjs`, `qa-adr0012-final-gate.mjs`.
- **Copias y artefactos temporales:** `%TEMP%/qa-reaud-adr0012-brz-migrated`, `%TEMP%/qa-reaud-adr0012-out-a`, `%TEMP%/qa-reaud-adr0012-out-b`, `%TEMP%/qa-reaud-adr0012-brz-v01-activation`, `%TEMP%/qa-reaud-brz-1`, `-2`, `%TEMP%/qa-reaud-gt86-1`, `-2`, `%TEMP%/qa-reaud-cb.json`, `qa-reaud-v01.json`, `qa-reaud-fg.json`, `qa-reaud-rb.json`, `qa-reaud-docscan.json`; vista previa del Arquitecto recompilada sin escribir: `%TEMP%/arch-adr0012-brz-preview`.
- **Comandos principales:** `npm test`; `npm run test:compiler`; `npm run test:core`; `npm run test:integration`; `npm run validate:packs`; `node packages/pack-compiler/src/cli.ts <copia> [--json|--out <dir>]`; `node packages/pack-compiler/src/cli.ts vehicle-packs/<pack> --out <dir>`; scripts de sonda enumerados arriba.
- **No se instaló software ni dependencias; no se modificó ningún archivo del entregable; solo se creó este informe en `docs/reviews/`. No se tocó `vehicle-packs/` ni datos personales.**

## 7. Hashes observados al cierre (SHA-256)

| Archivo | SHA-256 |
|---|---|
| `docs/adr/ADR-0012-contrato-v0-2-bajada-retirada-soportes-y-gate-arranque-suelo.md` | `2ba5197998c0e3820840876ef3e9b7238d333f1c5ff39b26809ece1ec65f6ef5` |
| `docs/adr/ADR-0003-motor-determinista-fail-closed.md` | `e3ae7bb891b96dc01dea52abe9e72820531fbaed1559031398b72941de08bea7` |
| `packages/pack-compiler/src/semantics.ts` | `bcc462181d666025f57ba15c0d07ecbf27934778c6a27f65a6249c7a7cc8d5ed` |
| `packages/sim-core/src/engine.ts` | `dd97463ae27dee2f815fc4cd5a6f46219bebc010be5a9ee6763baccd848f3a9a` |
| `packages/pack-compiler/src/cli.ts` | `19b372bb98c9735a873ecea069380129fb02f534a951a248ec4182816b109b9d` |
| `packages/pack-compiler/test/v02.test.ts` | `1ab4e4234212861b79c8fe9cc8283246a6db00210f82a4fadfcfd323879ecfe0` |
| `packages/sim-core/test/v02.test.ts` | `e3c6f5715055311555ecbc1104f4e957cf030121c90a9276bbd02e483444ce95` |
| `tests/cli.test.ts` | `a007baedf45fa7ae0a8907a46bf9ec0149a5d268fb1b4390ae80a95ca85d27d6` |
| `packages/pack-compiler/src/schema-v02.ts` (sin cambios) | `6b89dd0c1f81f32969f1b26dcdbc7f781de3e0f0e021ad71fb6c3bd8b191f6e6` |
| `docs/schemas/vehicle-pack.v0.2.schema.json` (sin cambios) | `edb13ffe930b2779479a492de15a5d42eeddf13dde2f68f72d2bc372de53c85d` |
| `docs/schemas/vehicle-pack.v0.1.schema.json` (antes `312a0795…`) | `3af4f9264086265497d2b6f69a4aea3c8a1d99c2734e55421853179bc16f2130` |
| `docs/schemas/README.md` | `97f3ab4b400bba8384145331f6d681550555880f4ce8fcbcb37831d9ad21128d` |
| `README.md` | `bcd79ee28ac0792827442095c6679ef3c9a530dc02c602e812a2f430b671c285` |
| `AGENTS.md` | `04989b6bea5dc2001d997b1c2d66aaa544155c3def8b744687279e2edec4d34b` |
| `docs/00-resumen-ejecutivo.md` | `7974e32874c8ba0adfaa66451bd80d13f04206e1e829c4b13345a9e04275e3f8` |
| `docs/03-arquitectura.md` | `856afa2d836696db3ba7bb62800b967aaf091a523046252499b5f818a51da154` |
| `docs/04-hoja-de-ruta.md` | `7828e94c765ccc64a14cb8111cb7576ff1958b2b16c56cae718e3d864f694a1b` |
| `docs/05-agentes.md` | `5eb67b7b882666769ad8d341f0383396e1dabdbbf32e85bc48993fac8dc417a9` |
| `docs/08-backlog-mvp.md` | `2d6a11ff4e991fab26e075e47d0887ab3c347560f3ae5a9188f2c006657f5990` |
| `visual/garage-twin-plan.html` | `581e66d9dd4b1291a7a4286cb2f5a6b6571a0e8f2336a45e4f1b8916ad40423e` |
| `packages/pack-compiler/README.md` | `be3b06108195e530b5a616491d8325cb1aebb716891e01d0356f6b4d50ad7d1e` |
| `packages/sim-core/README.md` | `62a90665c15a48dc96a8fa9b6e3aa6a07002b43e8b322f3329cd1c2161aebbef` |
| Pack BRZ `subaru-brz-zc6-2020` (contenido técnico sin cambios) | `pack_hash 82876bce9d19dae9bd13cb04af9df5f4d72df65885a5cce91ef059061f3d883b` |
| Pack GT86 `toyota-gt86-zn6` (congelado) | `pack_hash 5908cc343d68ad6aa32ba4e75a70ecf365305da51a0302d8e99af9a9c5a47014` |

## 8. Declaración final

Con la evidencia anterior, el suscrito Verificador de Seguridad y Calidad emite **PASS** para la corrección de 2026-12-15 de ADR-0012 (contrato v0.2), su implementación, sus pruebas y la guía, **autoriza la migración §9** del pack `vehicle-packs/subaru-brz-zc6-2020` en las condiciones de §1.3, y recuerda que el veredicto separado para `status: validated` / `executable: true` queda para después de esa migración y su re-auditoría (checklist §1.4 del dictamen previo). No se promociona nada en este acto.
