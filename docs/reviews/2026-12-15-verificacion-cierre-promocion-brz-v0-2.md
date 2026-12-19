# Verificación de cierre QA — promoción controlada del pack BRZ 2020 a `validated` / `executable: true` (§1.3.7)

- **Informe:** `docs/reviews/2026-12-15-verificacion-cierre-promocion-brz-v0-2.md`
- **Fecha:** 2026-12-15 (hora local ~22:00–22:15 +01:00)
- **Emisor:** Verificador de Seguridad y Calidad — auditoría independiente; no edita el entregable (solo este informe nuevo en `docs/reviews/`).
- **Objeto auditado:** verificación de cierre por QA (§1.3.7 y condición 7 de §1.3 del informe `docs/reviews/2026-12-15-reauditoria-migracion-brz-v0-2-y-veredicto-validated.md`, SHA-256 `9edafedb87639ec469058b118e2d6f1d7d17a1a9abf215414cb22211dcfc20ff`) de la promoción controlada del pack `vehicle-packs/subaru-brz-zc6-2020` a `status: validated` / `executable: true`, con nuevo `pack_hash 237b0967bbb2db2a98cb5f111174bf5f768f1d883eb1459d760e604e7d38a627`, ejecutada por el Archivista el 2026-12-15; ADR-0012 actualizada por el Arquitecto (`3e951a1e3628c2fed0310b25edb554324094c7208ee0e6319df63472a32806ab`); documentación sincronizada por Mavis; dictamen sobre los residuales editoriales declarados y sobre O-06.
- **Referencias de contraste:** `AGENTS.md`, `docs/00-resumen-ejecutivo.md`, `docs/03-arquitectura.md`, `docs/04-hoja-de-ruta.md`, `docs/07-calidad-seguridad-legal.md`, ADR-0012, informe de re-auditoría de la migración y veredicto separado (`9edafedb…`), especificación de la promoción §1.3 (condiciones 1–8) y §1.3.7 del mismo informe, bundle de la migración previa `dd740847fa514ee61b6a95257785728bb18a0413628c89c0267b1dca1af58102` (`%TEMP%/qa-mig-audit-out-a/pack.bundle.json`, SHA-256 de archivo `a045a0c71b663a45109a5557a16d8bd0e43792287a807aab87e044dedf8a9904`).
- **Veredicto de cierre:** **PASS** con observaciones P3 documentales no bloqueantes — **0 P0, 0 P1, 0 P2, 3 P3**; O-06 sigue abierta (propiedad UX) y no bloquea.
- **Decisión:** **se confirma el cierre por QA (§1.3.7) y, desde QA, no hay bloqueo para habilitar la sesión ejecutable de G1** sobre el pack promovido (`pack_hash 237b0967…`, `validated`/`executable: true`). Esta confirmación **no abre por sí sola la UI**, **no sustituye la decisión del usuario sobre el toolchain** (web local o Rust/Tauri) y **no modifica el pack, ADRs, esquemas ni documentos**.

## 1. Veredicto y decisión

### 1.1 Resumen por severidad

| Severidad | Nº | Hallazgos |
|---|---|---|
| P0 | 0 | — |
| P1 | 0 | — |
| P2 | 0 | — |
| P3 | 3 | P3-01: `docs/03-arquitectura.md:192` conserva en el árbol «Su estructura tras la promoción controlada» el comentario obsoleto «`pack.yaml # draft; procedimiento maint.oil_and_filter draft / executable: false`»; P3-02: residuales editoriales declarados en el pack (`vehicle.yaml:779`, `states.yaml:33-34`, 11 specs de aceite con la frase condicional «permanece en draft/unverified»); P3-03: `vehicle-packs/subaru-brz-zc6-2020/README.md:63` afirma que R-1 sigue visible en `quality.open_blockers`/`blocked_by` de `pack.yaml`, pero `blocked_by` es `[]` desde la promoción (R-1 sí sigue en `quality.open_blockers`, en `sources.yaml` y en las reservas de las 11 specs) |

**Observación heredada O-06** (`packages/viewer-2d/README.md`, propiedad UX): sigue abierta y **no bloquea** (ver §5.4). No es un hallazgo de la promoción.

**Dictamen de los residuales editoriales (P3-02):** aceptables como **no bloqueantes** para el cierre y para habilitar G1; **no exigían corrección durante la promoción** porque la condición 5 de §1.3 prohibía tocar `states.yaml` y las 24 specs salvo la edición editorial autorizada de P3-01 en `conditions.reservation` (d) de la spec textual. Deben corregirse en una **edición editorial controlada posterior** (preferentemente una sola edición con nuevo `pack_hash`, con rastro en README/ADR y nueva verificación de QA); su corrección **no es condición previa** para habilitar la sesión ejecutable de G1 (ver §5).

### 1.2 Condiciones §1.3 (1–8) — verificación independiente

| # | Condición | Resultado | Evidencia (ver §3) |
|---|---|---|---|
| 1 | Cambios obligatorios en `pack.yaml`: `status: validated`; entrada `maint.oil_and_filter` con `status: validated`, `executable: true`, `document: "procedures/cambio-aceite-y-filtro.yaml"`, `blocked_by: []`; textos de estado actualizados conservando cautelas | **Cumplida** | `pack.yaml:34,151-156,164`; bundle promovido `status: validated`, manifiesto `executable: true`, `blocked_by: []`; cautelas vigentes en `description`, `scope.stem`, `quality.source_policy` y `quality.open_blockers` (§3.4, §3.8) |
| 2 | Procedimiento: solo `status: validated` y comentarios/`hints` de estado; sin tocar pasos, orden, títulos, `action_type`, `target`, `tool`, `parameters`, `preconditions`, `effects`, `checks`, `safety_gate`, `optional`, `visual_bindings`, `final_checks`, `tools`, `parts`, `consumables` | **Cumplida** | Diff estructural `dd740847…` → `237b0967…`: 28 hojas; `procedures[0].status` y 6 `hints` (pasos 2, 18, 19, 22, 24; en el paso 24 dos `hints`) son lo único que cambia en el procedimiento; campos estructurales sin `hints`: **ninguno** cambia; `final_checks` idénticos; `procedures/cambio-aceite-y-filtro.yaml:33 status: validated` (§3.6) |
| 3 | Guía narrativa y README del pack: encabezados, §4.4 y estado a `validated`/`executable: true`, nuevo `pack_hash`, referencia al informe; P3-02 corregido; P3-01 si se decide | **Cumplida** (con P3-03 menor) | `README.md` del pack SHA-256 `664d24b4…`; guía narrativa `25010292…`; P3-02 corregido y P3-01 aplicado según §4.4 y viñeta de promoción; nuevo hash registrado; referencia a `9edafedb…` |
| 4 | `vehicle.yaml`: actualizar `pending`; opcionalmente P3-01 en `conditions.reservation` (d) de `engine.oil.start_and_leak_check_preconditions` manteniendo idénticos `value`, `label`, `unit`, `status`, `origin`, `source_refs`, `tolerance` y `conditions.*` de aplicabilidad | **Cumplida** | `vehicle.yaml` `57e3c6bd…`; bundle: `vehicle.pending[0,1,2,10,12]` y `specs[16].conditions.reservation` son los únicos cambios en `vehicle`; spec 16 idéntica salvo la frase (d) (`EQUAL sin reservation: true`); `value/label/unit/status/origin/source_refs/tolerance/conditions.*` idénticos (§3.6) |
| 5 | Intactos: `sources.yaml` (solo comentario de estado), `states.yaml`, `parts`, `tools`, `consumables`, `assets/lubrication-2d.svg`, `assets/licenses.yaml`, 24 specs (salvo P3-01), 22 estados, 24 pasos y sus checks/efectos; GT86, código, esquemas, ADRs, tests y docs de Mavis no tocados por el Archivista | **Cumplida** (con residuales P3-02) | Hashes de los 6 archivos intactos coinciden; `states`, `parts`, `tools`, `consumables`, `sources`, `unit_profile`, `diagnostics` idénticos en el bundle; 23 specs idénticas y la 16 solo cambia `reservation`; pasos sin `hints` idénticos; GT86 `5908cc34…`, 0/1 `E-UNIT`, 8 archivos con mtime ≤ 12:39 (§3.2, §3.3, §3.6) |
| 6 | Verificación obligatoria tras la promoción (Archivista): `validate:packs` exit 0 (BRZ VÁLIDO, `validated`, 0/0, 24 pasos, `0.2`, nuevo hash; GT86 sin cambios); `npm test` 124/124; doble compilación idéntica; ejecución real sin mutar estado; fail-closed mínimo; registro del hash | **Cumplida** (reproducida de forma independiente) | §3.1, §3.5, §3.7: 124/124; BRZ `VÁLIDO` 0/0 24 pasos `237b0967…` `validated`; GT86 `5908cc34…` 0/1; 5 artefactos idénticos byte a byte; ejecución real 24/24, 9/9 `final_checks`, 74 eventos, replay `d779ff8b…`; 4 mutaciones fail-closed en verde; hash registrado en pack, ADR y docs |
| 7 | Verificación de cierre por QA (§1.3.7): diff limitado al alcance autorizado, hashes, `validate:packs`, `npm test`, doble compilación, ejecución real con replay y fail-closed, registro del nuevo `pack_hash` en ADR/docs | **Cumplida con este informe** (0 P0/P1/P2; 3 P3 documentales no bloqueantes) | §1.3, §3.6–§3.9 y §4 |
| 8 | Condición documental paralela (Mavis; no bloquea la autorización): corregir P3-03 en `docs/fuentes.md` (líneas 65 y 119) y actualizar docs 00/03/04/05/08, README, AGENTS, vista y ADR-0012 con el nuevo estado/hash; O-06 sigue pendiente y no bloqueante | **Cumplida** (con P3-01 en `docs/03:192`) | Hashes de los 10 documentos coinciden con lo declarado (LF/CRLF según documento); `237b0967…` y `9edafedb…` presentes en todos; `3e951a1e…` en `docs/03` y `docs/04`; `docs/fuentes.md:65` (S-011) y fila de S-016/S-017 corregidas; `67900a15…` solo en `docs/reviews/` histórico; O-06 abierta (§3.8) |

### 1.3 Checklist §1.3.7 (condición 7) — resultado punto por punto

| Punto de §1.3.7 | Resultado | Evidencia |
|---|---|---|
| Diff limitado al alcance autorizado (sin cambios en pasos/efectos/checks/specs/estados/partes/herramientas/consumibles/assets/GT86 salvo P3-01 autorizada) | **Cumplido** | 28 hojas de diff, todas dentro de `manifest.*`, `status`, `procedures[0].status`, `hints`, `specs[16].conditions.reservation`, `vehicle.pending[0,1,2,10,12]`, `vehicle.candidate_specs[15].conditions.reservation` y `pack_hash`; ningún campo estructural de paso, efecto, check, parámetro, precondición, `final_checks`, estado, parte, herramienta, consumible, fuente, asset o GT86 cambia (§3.6) |
| Hashes del pack (6 modificados con los hashes esperados; 6 intactos; sin archivos extra/artefactos) | **Cumplido** | §3.2: 12/12 coinciden; 12 archivos exactos, sin artefactos generados |
| `validate:packs` | **Cumplido** | §3.1: exit 0; BRZ `validated`, 24 pasos, 0/0, `237b0967…`; GT86 `5908cc34…`, 0/1 `E-UNIT` |
| `npm test` | **Cumplido** | §3.1: exit 0; 124 tests, 124 pass, 0 fail, 0 skipped |
| Doble compilación `--out` en directorios temporales externos e idéntica byte a byte (5 artefactos) | **Cumplido** | §3.5: dos compilaciones propias en `%TEMP%/qa-close-215952-a` y `-b`; 5/5 artefactos idénticos entre sí y coincidentes con los hashes declarados; `pack.bundle.json` con `status: validated`, procedimiento `validated`, manifiesto `executable: true` |
| Ejecución real del bundle promovido en `sim-core` sin modificar estado/status en memoria, con replay determinista | **Cumplido** | §3.7: `start_session` aceptado; 24/24 pasos aceptados y `done`; `completed`; 9/9 `final_checks` (6 estado + 3 `safety_gate`); 74 eventos; protegido `false→true` (paso 2, seq 6) y `true→false` (paso 18, seq 54), únicos cambios; replay ×2 idéntico con digest `d779ff8b2ad8f9c42a9c0110807bbf4a4aaa82102653280fe626cfd3b6b6d4c7`; estado y bundle sin mutar |
| Fail-closed en runtime (4 mutaciones: `start_engine` con protegido activo → `E-SAFETY-GATE`; plan degradado a `draft` en `lower_vehicle` → `E-SAFETY-GATE`; efecto con propiedad extra → `E-STATE-TYPE`; reactivación `true→true` → `E-SAFETY-GATE`; sin `EffectsApplied`, protegido `true`) | **Cumplido** | §3.7: `start_engine` con protegido activo → `blocked` `E-SAFETY-GATE` (en las 4 variantes: con gate, sin gate negativo, sin gate ni precondición, y segundo `start_engine`); plan a `draft` → `blocked` `E-SAFETY-GATE`, `missing: ["procedimiento validated y executable"]`; efecto con propiedad extra → `blocked` `E-STATE-TYPE`; reactivación `true→true` → `blocked` `E-SAFETY-GATE`, `missing: ["estado protegido inactivo (ya estaba activo)"]`; en las cuatro: 0 `EffectsApplied`, protegido `true`, sesión `blocked` |
| Registro del nuevo `pack_hash` en ADR/docs | **Cumplido** | §3.8, §3.9: `237b0967…` en ADR-0012, README, AGENTS, docs 00/03/04/05/08, `docs/fuentes.md`, `docs/schemas/README.md`, vista visual y pack; `3e951a1e…` en `docs/03` y `docs/04`; sin frases que presenten `draft`/`pendiente de re-auditoría`/`pendiente de actualización de ADR-0012` como estado actual fuera de contexto histórico (salvo P3-01 en `docs/03:192`) |

## 2. Comprobaciones realizadas

1. **Lectura de reglas y antecedentes:** `AGENTS.md` (reglas de oro, estado y fuentes), `docs/00`, `docs/03` (árbol y contrato), `docs/04` (§10), `docs/07`, ADR-0012 actualizada (260 líneas mostradas; 259 LF, 66 358 B) y el informe `9edafedb…` (condiciones §1.3 1–8, veredicto separado, §3, §4, §5 y §6).
2. **Hashes/estadísticas propios:** SHA-256, bytes, líneas, LF/CRLF y BOM de los 12 archivos del pack BRZ, ADR-0012, informe previo, 10 documentos sincronizados por Mavis, `docs/07`, `packages/viewer-2d/README.md`, esquemas v0.1/v0.2 y `schema-v02.ts`, con PowerShell 7 (`[System.Security.Cryptography.SHA256]`).
3. **Inventario del pack y de GT86:** `Get-ChildItem -Recurse -Force` sobre `vehicle-packs/subaru-brz-zc6-2020` (12 archivos, sin artefactos), `vehicle-packs/toyota-gt86-zn6` (8 archivos, mtimes 09:37–12:39) y `docs/reviews` (17 informes previos; este es el 18.º).
4. **Suite y validación:** `node --version` (`v26.3.0`), `npm test`, `npm run validate:packs` desde la raíz del workspace.
5. **Doble compilación BRZ y compilación GT86** con `node packages/pack-compiler/src/cli.ts <pack> --out <dir>` en directorios nuevos de `%TEMP%` (`qa-close-215952-a`, `qa-close-215952-b`, `qa-close-215952-gt86`), fuera del pack; comparación byte a byte y por SHA-256 de los 5 artefactos; lectura de `compile.report.json`, `pack.hash` y del bundle.
6. **Diff estructural bundle `dd740847…` → `237b0967…`:** script propio `%TEMP%/qa-close-diff.mjs` (recursivo con rutas, 28 hojas) y `%TEMP%/qa-close-detail.mjs` (spec 16 completa, campos estructurales de pasos sin `hints`, igualdad de `final_checks`, estados, partes, herramientas, consumibles, fuentes, `unit_profile`, `diagnostics`).
7. **Ejecución real, replay y mutaciones:** `%TEMP%/qa-close-probe.mjs`, `%TEMP%/qa-close-c1.mjs` y `%TEMP%/qa-close-c234.mjs`, importando `packages/sim-core/src/index.ts` y cargando el bundle recién compilado (`qa-close-215952-a/pack.bundle.json`). Las mutaciones se hicieron **solo sobre copias en memoria** del estado/sesión; se comprobó que el archivo del bundle y el objeto cargado permanecen idénticos.
8. **Documentación y frases de estado:** script propio `%TEMP%/qa-close-scan.mjs` (escaneo de frases con contexto en 11 documentos), `grep` de `67900a15`, `3e951a1e`, `237b0967`, `sigue draft`, `permanece en draft`, `pendiente de actualización de ADR-0012`, y comprobación de hashes completos y longitud/EOL de ADR-0012.
9. **Residuales editoriales y O-06:** lectura de `vehicle.yaml:158-179,768-783,978-997`, `states.yaml:1-48`, `cambio-aceite-y-filtro.yaml:1-36`, `README.md` del pack (líneas 5–13, 34, 55–66, 96–105) y `packages/viewer-2d/README.md` (hash y mtime).

## 3. Evidencia y resultados observados

### 3.1 Suite, validación y línea base

| Comando | Resultado observado |
|---|---|
| `npm test` | exit 0; **tests 124, pass 124, fail 0, cancelled 0, skipped 0, todo 0** (`duration_ms 3666.175`) |
| `npm run validate:packs` | exit 0. BRZ: «Manifiesto: subaru-brz-zc6-2020 · versión 0.1.0-plan · **estado validated**»; «Recuentos: fuentes=7 · specs=24 · estados=22 · piezas=9 · herramientas=5 · consumibles=1 · procedimientos=1 · **pasos=24** · diagnósticos=0 · assets=1»; «Resultado: **VÁLIDO · errores=0 · avisos=0** · modo 2D»; `pack_hash: 237b0967bbb2db2a98cb5f111174bf5f768f1d883eb1459d760e604e7d38a627`. GT86: contrato v0.1; «VÁLIDO · errores=0 · avisos=1»; aviso `E-UNIT vehicle.yaml#/unit_profile/engine_code:47`; `pack_hash: 5908cc343d68ad6aa32ba4e75a70ecf365305da51a0302d8e99af9a9c5a47014` |

### 3.2 Pack BRZ: 12 archivos, hashes y ausencia de artefactos

`Get-ChildItem -Recurse -File -Force` devuelve exactamente **12 archivos** (sin `pack.bundle.json`, `pack.hash`, `compile.report.json`, `assets.manifest.json` ni `search.index.json` dentro del pack). Todos LF, UTF-8 sin BOM. Hashes SHA-256 observados, idénticos a los declarados:

| Archivo | Estado | Bytes | Líneas | SHA-256 |
|---|---|---|---|---|
| `pack.yaml` | modificado | 24 565 | 177 | `03d0496eda3af3683e08a2f44e51be06f2b31bca073a0a7d0fd82c3597b9704d` |
| `vehicle.yaml` | modificado | 87 953 | 996 | `57e3c6bdf7ca6d19f9a0beb189d95c917fab39ba7ea9e06c87b41ed80f4dd702` |
| `sources.yaml` | modificado | 50 554 | 734 | `6ff5a7dcd8d4c120e12133f38eace8f14a5246414d4b951d8dd084d1a1aa9b21` |
| `procedures/cambio-aceite-y-filtro.yaml` | modificado | 43 830 | 714 | `13e52c5ff2d6afa2eaa6c28f5102628ec8cbf9d586c8e85526cd93868b94f0c9` |
| `procedures/cambio-aceite-y-filtro.md` | modificado | 61 262 | 174 | `25010292b1850c51fad758866609aab71cadd32dd9dbc2aefabdd2ff89ab88a7` |
| `README.md` | modificado | 74 952 | 224 | `664d24b4b34cd0386af2ffc485ebc1d38af3920086bb01d449829bd5f05a4607` |
| `states.yaml` | intacto | 6 168 | 124 | `8813388675b280f588848b6ffb82e6246af13ed441235159638b831c581d3114` (mtime 21:00:31) |
| `parts/parts.yaml` | intacto | 3 093 | 92 | `cc2ad14c2d0cf5a526fbaff3704d6815345aec58d715e5cb8d99ce35397275c1` (mtime 19:05:45) |
| `tools/tools.yaml` | intacto | 969 | 32 | `ed078bdd0a884766319b1a11e4633e51a16e1ccc7e8f57f3f373c6db382081fc` (mtime 19:05:45) |
| `consumables/consumables.yaml` | intacto | 256 | 6 | `ef73b1021ca20a932b876fc9ddc84163587840c59ff88361c221b8507d0eba1c` (mtime 19:05:45) |
| `assets/lubrication-2d.svg` | intacto | 11 871 | 148 | `cbb255f9a49e836ae1d4c199640d824f6b900269e5d0d4fc8f5b8970ae79389f` (mtime 15:38:03) |
| `assets/licenses.yaml` | intacto | 1 313 | 9 | `9f55a2ef35b6ab9e387ef54319d0b8f2ca0e6ae241ae7967171020aee883988c` (mtime 19:05:45) |

### 3.3 GT86 intacto

- 8 archivos con mtime entre 09:37:09 y 12:39:24 (todos anteriores a la promoción, 21:32–21:40); ninguno modificado.
- `npm run validate:packs`: `5908cc343d68ad6aa32ba4e75a70ecf365305da51a0302d8e99af9a9c5a47014`, 0 errores / 1 aviso `E-UNIT` (`vehicle.yaml#/unit_profile/engine_code:47`).
- Compilación propia en `%TEMP%/qa-close-215952-gt86` (exit 0): 5 artefactos idénticos a los de la auditoría previa: `pack.bundle.json 9cf87521e2748c11ef289248e911f711c55eaa3ebf19a67e7434b8f0cf97cf31` (74 297 B); `pack.hash 161a52c2185638c93681fdb499661b86c250d2e48847d5e7b55231247cd97dd9` (contenido `5908cc34…`); `assets.manifest.json 346cd6c5b38fa03ae9c834dcd7e60cd8dcc68a7cf821b2959fbcee12dea3a8a7` (78 B); `search.index.json 5e46ab1b9d08722c6cdcef0f5a72842dfac3dcc88fc48e47053705224ea38332` (9 720 B); `compile.report.json bb4e38d9b89bb56fa54598c50fa57e69ff99b482e701b993623a8c5829094111` (917 B).

### 3.4 `pack.yaml`, procedimiento y bundle promovido

- `pack.yaml:34`: `status: validated`. `pack.yaml:150-156`: `maint.oil_and_filter` con `status: validated` (L151), `executable: true` (L152), `document: "procedures/cambio-aceite-y-filtro.yaml"` (L154), `blocked_by: []` (L155), `note` actualizada (L156). `pack.yaml:164`: `last_review_report: "docs/reviews/2026-12-15-reauditoria-migracion-brz-v0-2-y-veredicto-validated.md"`; `quality.last_reviewed: "2026-12-15"`.
- `procedures/cambio-aceite-y-filtro.yaml:33`: `status: validated`; cabecera L1–L8: estado `validated / executable: true`, contrato `@0.2`, referencia al informe `9edafedb…` y a la verificación de cierre pendiente. Sin `executable: false` ni «sigue draft» en el procedimiento.
- `compile.report.json` (489 B): `ok: true`, `errors: []`, `warnings: []`, `pack_id: subaru-brz-zc6-2020`, `pack_version: 0.1.0-plan`, `pack_status: validated`, `schema_version: 0.2`, `pack_hash: 237b0967…`, counts `{assets:1, consumables:1, diagnostics:0, parts:9, procedures:1, sources:7, specs:24, states:22, steps:24, tools:5}`, `visual3d_active: false`.
- `pack.bundle.json`: `schema_version=0.2`, `status=validated`, `pack_hash=237b0967…`, `id=subaru-brz-zc6-2020`; procedimiento `maint.oil_and_filter`, `status=validated`, `steps=24`, `final_checks=9`; `manifest.schema=garage-twin/vehicle-pack@0.2`; `manifest.procedures[0]` = `{blocked_by: [], document: "procedures/cambio-aceite-y-filtro.yaml", executable: true, status: "validated", risk: "medium", title: "Cambio de aceite y filtro de aceite (referencia BRZ 2020)", note: …}`; `specs=24`, `states=22`, `parts=9`, `tools=5`, `consumables=1`, `sources=7`.
- `pack.hash` (65 B) contiene `237b0967bbb2db2a98cb5f111174bf5f768f1d883eb1459d760e604e7d38a627`; coincide con `bundle.pack_hash` y `compile.report.pack_hash`.

### 3.5 Doble compilación determinista y artefactos

Compilaciones propias `--out` en `%TEMP%/qa-close-215952-a` y `%TEMP%/qa-close-215952-b` (exit 0 ambas), fuera del pack. Los 5 artefactos son **idénticos byte a byte** entre A y B y coinciden exactamente con los hashes declarados:

| Artefacto | Bytes | SHA-256 (A = B) |
|---|---|---|
| `pack.bundle.json` | 272 139 | `139812937cb63c7c0808af3d5388c2bc288a0acdebe440df7888313ca5475901` |
| `pack.hash` | 65 | `96cc45bd1cf69564142bc265a20a6cc935a3115d771b5db7801f0f69b97103fa` |
| `assets.manifest.json` | 972 | `adbf92ceb5baf462b302c0412091d2896fb1b1c586bb81475db4eb59574eec33` |
| `search.index.json` | 28 719 | `169a10e1b229820f88b8f9a34ac80d7c7d75787d63d1fd793a26ea245d117d29` |
| `compile.report.json` | 489 | `212a5103baa2ee56739626fc045e43990cfb5ad75b13c87c1609ae3f72c490fc` |

### 3.6 Diff estructural frente a la migración `dd740847…` (alcance autorizado)

Diff recursivo entre `%TEMP%/qa-mig-audit-out-a/pack.bundle.json` (273 665 B, SHA-256 de archivo `a045a0c7…`, `pack_hash dd740847…`, `status draft`) y el bundle promovido recién compilado (`237b0967…`, `status validated`): **28 hojas de diferencia**, todas dentro del alcance autorizado:

- `$.status` (`draft→validated`), `$.pack_hash`, `$.manifest.status` (`draft→validated`).
- `$.manifest.description`, `$.manifest.scope.stem`, `$.manifest.quality.source_policy`, `$.manifest.quality.open_blockers[0]`, `$.manifest.quality.open_blockers[10]`, `$.manifest.quality.last_review_report`.
- `$.manifest.procedures[0][maint.oil_and_filter]`: `blocked_by.length` (10→0), `document` (`.md→.yaml`), `executable` (`false→true`), `note`, `status` (`draft→validated`).
- `$.procedures[0][maint.oil_and_filter].status` (`draft→validated`).
- 6 `hints` de estado: `steps[1]` (paso 2) `hints[3]`; `steps[17]` (paso 18) `hints[4]`; `steps[18]` (paso 19) `hints[4]`; `steps[21]` (paso 22) `hints[4]`; `steps[23]` (paso 24) `hints[1]` y `hints[2]`. Sustituyen «migración aplicada …, pendiente de re-auditoría de QA» / «sigue draft y executable: false» / «sigue draft» por «auditada PASS» / «validated y executable: true desde la promoción controlada de 2026-12-15» / «no es guía de taller para la unidad real». Sin páginas ni valores técnicos nuevos.
- `$.specs[16][engine.oil.start_and_leak_check_preconditions].conditions.reservation` y su duplicado en `$.vehicle.candidate_specs[15]…conditions.reservation`: solo cambia la frase (d):

  - **Antes:** «(d) la spec textual no sustituye al gate ejecutable del motor: el gate de «vehículo en el suelo» queda pendiente del contrato v0.2 antes de G1 (P2-01/P2-02).»
  - **Después:** «(d) la spec textual no sustituye al gate ejecutable del motor: el gate de «vehículo en el suelo» está modelado en el contrato v0.2 (ADR-0012) en el procedimiento (paso 18 lower_vehicle_and_remove_jack_stands y safety_gate «vehicle.supported_on_jack_stands == false» en los pasos 19-24 y en final_checks) y aplicado por el motor; P2-01/P2-02 quedan cerrados en el pack tras el veredicto de QA de 2026-12-15.»

- `$.vehicle.pending[0,1,2,10,12]`.

Comprobaciones de integridad estructural derivadas del diff:

- **Spec 16:** `EQUAL sin reservation: true`; `value`, `label`, `unit`, `status: verified`, `origin`, `tolerance: ausente`, `source_refs: ["S-011","S-012"]` y `conditions` de aplicabilidad (`applies_to_unit: true`, `engine: FA20`, `market: Estados Unidos`, `transmission: 6AT`, `year: 2020`, `note` idéntico) sin cambios. **Ninguna otra spec cambia** (23/23 idénticas).
- **Pasos:** comparando cada paso **sin `hints`**, **ninguno** cambia (0/24); `final_checks` idénticos (9); `tools`, `parts`, `consumables` del procedimiento idénticos.
- **Colecciones:** `states` (22), `parts` (9), `tools` (5), `consumables` (1), `sources` (7), `unit_profile`, `diagnostics` (0) idénticos.

### 3.7 Ejecución real en `sim-core`, replay y fail-closed

Bundle usado: `%TEMP%/qa-close-215952-a/pack.bundle.json` (272 139 B, `13981293…`), sin modificar; acciones construidas directamente desde cada paso (`action_type`, `target`, `tool`, `parameters`).

**A. Recorrido real (sin mutar estado/status):**

- `createSession(bundle, "maint.oil_and_filter", "learn", bundle.unit_profile)` aceptado; `start_session` → `accepted`.
- **24/24 pasos aceptados** (23 con código `step_activated` y el último `session_completed`); los 24 en estado `done`; estado final `completed`.
- **9/9 `final_checks` en `passed`**: 6 de estado (`engine.oil_drain_plug_torqued`, `engine.oil_filter_torqued`, `engine.oil_filled`, `engine.oil_filler_cap_installed`, `engine.oil_level_checked`, `engine.oil_leaks_checked` `== true`) y 3 `safety_gate` (`vehicle.parking_brake_set == true`, `vehicle.shift_in_park == true`, `vehicle.supported_on_jack_stands == false`).
- **74 eventos**. `vehicle.supported_on_jack_stands` final `false`. Únicos `EffectsApplied` sobre el estado protegido: seq 6, paso 2 `place_jack_stands`, `false→true`; seq 54, paso 18 `lower_vehicle_and_remove_jack_stands`, `true→false`. Exactamente 2 cambios.

**B. Replay ×2 (sin mutar el estado):**

- `replay` con `start_session` + 24 acciones: `ok: true`; `rejection: null`; dos ejecuciones **idénticas** (`JSON.stringify(r1) === JSON.stringify(r2)`); digest esperado y observado **`d779ff8b2ad8f9c42a9c0110807bbf4a4aaa82102653280fe626cfd3b6b6d4c7`**; estado final `completed`, 24 pasos `done`, 9/9 `final_checks`, 74 eventos; `pack_hash 237b0967…` presente en el informe.
- El `stateDigest` de la sesión original no cambió tras el replay; el objeto bundle en memoria y el archivo en disco permanecieron idénticos (comparación de contenido antes/después).

**C. Fail-closed con mutaciones en copias en memoria (0 `EffectsApplied`, protegido `true`, sesión `blocked`):**

| Caso / mutación (solo en la copia) | Resultado observado |
|---|---|
| **C1a.** Paso 18 `start_engine_for_level_check` activo; `domainStates["vehicle.supported_on_jack_stands"]` forzado a `true` en la copia (se conservan gate negativo y precondiciones) | `blocked` `E-SAFETY-GATE`; eventos `["SafetyBlocked"]`; `missing: ["vehicle.supported_on_jack_stands"]`; detalle «prohibido ejecutar start_engine con el estado protegido … activo (vehículo sobre soportes de gato); baja el vehículo y retira los soportes antes de arrancar»; 0 `EffectsApplied`; protegido `true`; `blocked` |
| **C1b.** Igual que C1a, retirando en la copia el `safety_gate` negativo del paso | `blocked` `E-SAFETY-GATE`; `missing: ["vehicle.supported_on_jack_stands"]`; 0 `EffectsApplied`; protegido `true` |
| **C1c.** Igual que C1b, retirando además la precondición del estado protegido (solo queda la guarda del motor) | `blocked` `E-SAFETY-GATE`; `missing: ["vehicle.supported_on_jack_stands"]`; 0 `EffectsApplied`; protegido `true` |
| **C1d.** Segundo `start_engine` (paso 22 `start_engine_leak_check` activo), protegido forzado a `true` en la copia y gate negativo retirado | `blocked` `E-SAFETY-GATE`; `missing: ["vehicle.supported_on_jack_stands"]`; 0 `EffectsApplied`; protegido `true` |
| **C2.** Paso 18 `lower_vehicle` activo con protegido `true`; en la copia `plan.procedure.status = "draft"`, `manifest_entry.executable = false`, `manifest_entry.status = "draft"` | `blocked` `E-SAFETY-GATE`; eventos `["SafetyBlocked"]`; `missing: ["procedimiento validated y executable"]`; 0 `EffectsApplied`; protegido `true`; sesión `blocked` |
| **C3.** Paso 18 `lower_vehicle` con efecto mutado en la copia a `{state: "vehicle.supported_on_jack_stands", value: false, extra_prop: 1}` | `blocked` `E-STATE-TYPE`; eventos `["SafetyBlocked"]`; detalle «declara un efecto con forma inválida (se espera un id de estado o { state, value } con value booleano)»; 0 `EffectsApplied`; protegido `true`; sesión `blocked` |
| **C4.** Paso 18 `lower_vehicle` con efecto mutado en la copia a `{state: "vehicle.supported_on_jack_stands", value: true}` (reactivación `true→true`) | `blocked` `E-SAFETY-GATE`; `missing: ["estado protegido inactivo (ya estaba activo)"]`; 0 `EffectsApplied`; protegido `true`; sesión `blocked` |

- Nota de método: en una sonda previa se envió `start_engine` cuando el paso activo era otro (`remove_filler_cap`, índice 2); el motor lo rechazó antes con `action_not_accepted` (también fail-closed, pero no es la prueba de la guarda). C1a–C1d usan el paso `start_engine` realmente activo.
- Archivo y objeto del bundle permanecieron idénticos tras todas las mutaciones en memoria.
- **Conclusión de seguridad:** el motor no puede arrancar con el vehículo apoyado, no desactiva el estado protegido con un plan no ejecutable, no acepta efectos con forma inválida y no reactiva un estado ya activo; ningún paso posterior a la bajada puede pasar sin el gate «vehículo en el suelo»; la UI no participa en estas reglas.

### 3.8 Documentación sincronizada: hashes, EOL/BOM y coherencia

Hashes SHA-256, bytes, líneas, EOL y BOM observados; **todos coinciden** con los declarados:

| Documento | Bytes | Líneas | EOL | BOM | SHA-256 |
|---|---|---|---|---|---|
| `README.md` | 25 414 | 118 | CRLF | No | `1907c2163b166df191e4a1160b8b6e5b30f56a53252a70d3883c69fe8c28e782` |
| `AGENTS.md` | 12 259 | 79 | LF | No | `534ef639946bfd57231b9cca5d0dc631fe54b07e285de7d88602b6c655bbd7af` |
| `docs/00-resumen-ejecutivo.md` | 21 116 | 103 | CRLF | No | `1c21dedd55bc81193939fb6928506eecc48de15af6df1653618209055094501b` |
| `docs/03-arquitectura.md` | 54 401 | 375 | LF | No | `3ab3809c2cc7e597e203a054d9f57a688b69a027a1a744ae98b6d2b31e697e3a` |
| `docs/04-hoja-de-ruta.md` | 46 197 | 206 | CRLF | No | `d576cc8a0363c3f9b8792b11df5bab2a6ff14c87aeb8a9dde0b7a4f83606623a` |
| `docs/05-agentes.md` | 13 242 | 109 | CRLF | No | `4353b2b2a0794097fc1ac74a9e2a1ebab3e364a372c6eca960dac08165bf34d1` |
| `docs/08-backlog-mvp.md` | 33 463 | 133 | CRLF | No | `dbe0d8c89d43e1f36a2a537a8a180a2e42bedf95d88ff2bfb0bc2412846dacb0` |
| `docs/fuentes.md` | 47 401 | 131 | LF | No | `c305cc5b07eb65c65fe00dff8ea2234d52686988c673b2cad2a138d2f628f027` |
| `docs/schemas/README.md` | 57 704 | 359 | LF | No | `74dabcdf5bf05c2407e81bc98d54584132afc4cb4938be93651c3ad90cd30c4c` |
| `visual/garage-twin-plan.html` | 103 622 | 1 108 | CRLF | No | `f276878328ea0969ec6ee119676f98c4c31e7fb4bcefe8383e5c685701c26608` |

- `docs/03-arquitectura.md`: sin `67900a15`; cita `3e951a1e…` en la tabla de ADR (L358) y en §10 (L368); registra la re-auditoría de la migración, el veredicto separado, la promoción y la pendiente verificación de cierre (§1.3.7). **P3-01:** L192 conserva un comentario de árbol obsoleto (ver §4).
- `docs/04-hoja-de-ruta.md`: registra la re-auditoría, la promoción con hashes y la verificación posterior; `3e951a1e…` en L185, L192; residuales editoriales declarados en L189 y siguientes pasos en L191–L194 (incluida la nota de seguridad de `lower_vehicle` como transición modelada y no maniobra verificada); estado actual `validated`/`executable: true` con `237b0967…`.
- `docs/fuentes.md`: fila de S-011 (L65) y fila de S-016/S-017 con la promoción y «pendiente de verificación de cierre de QA (§1.3.7)»; `67900a15…` **no** aparece fuera de `docs/reviews/`; el `grep` de `67900a15` en todo el workspace solo devuelve el informe histórico `docs/reviews/2026-12-15-reauditoria-migracion-brz-v0-2-y-veredicto-validated.md` (L6, L71, L259).
- `README.md`, `AGENTS.md`, `docs/00`, `docs/05`, `docs/08`, `docs/schemas/README.md` y la vista visual registran `237b0967…`, el veredicto/verificación de cierre pendiente y las cautelas; `docs/03`/`docs/04` registran `3e951a1e…`. `docs/01/02/06` no forman parte de la sincronización declarada y no se han tocado.
- **Frases de estado:** el escaneo con contexto de `pendiente de re-auditor`, `pendiente de actualización de ADR-0012`, `sigue draft`, `pack sigue draft`, `permanece en draft`, `draft`/`executable: false` solo encuentra: (a) contextos históricos explícitos («fue ejecutada … `draft`/`executable: false`», «siguió en `draft`/`executable: false` hasta la promoción», «en aquel momento …»); (b) la cita de los residuales en `docs/04:189` y ADR-0012 L167; (c) el criterio histórico de G0-BRZ en `docs/04:43` («coherentes con su estado `draft`»); y (d) **P3-01** en `docs/03:192`. La frase «pendiente de verificación de cierre de QA (§1.3.7)» es coherente con el estado previo a este informe y deberá actualizarse en la sincronización posterior al dictamen (§5.6).
- **Cautelas verificadas en pack/docs/ADR:** S-017 fuente no oficial aportada por el usuario, sin redistribución y sin licencia de Toyota; R-1 y licencia externa de S-011 pendientes (R-1 no es licencia); licencia de publicación del SVG pendiente de decisión del usuario; números de pieza OEM no disponibles; D-12/D-13 `unverified` y no usados; Brembo pospuesto a G2; GT86 congelado y su G0 real PARTIAL sin cambio; revisión documental parcial; y **nota de seguridad de `lower_vehicle`**: el paso 18 es una **transición modelada**, no una maniobra de taller verificada de bajada con gato (S-011 p. 4 omite elevación; S-012 p. 462 solo advierte), visible en el README del pack (L103, L162), en los `hints` del procedimiento y en `docs/04:194` / `docs/05:106` para UI y checklist de G1.

### 3.9 ADR-0012 actualizada

- SHA-256 `3e951a1e3628c2fed0310b25edb554324094c7208ee0e6319df63472a32806ab`, 66 358 B, **259 LF**, 0 CRLF, UTF-8 sin BOM, termina en salto de línea (el lector muestra 260 líneas).
- Registra: re-auditoría de la migración PASS (`9edafedb…`), veredicto separado favorable, promoción controlada (`237b0967…`, `pack.yaml` `validated`, `maint.oil_and_filter` `validated`/`executable: true`, P3-01/P3-02 aplicados), verificación posterior de Mavis (`npm test` 124/124, `validate:packs` exit 0, doble compilación idéntica, ejecución real 24/24, 9/9 `final_checks`, replay `d779ff8b…`, fail-closed con 4 mutaciones), y que **la sesión ejecutable de G1 no se habilita hasta la verificación de cierre por QA (§1.3.7)**; deja los residuales editoriales (`vehicle.yaml:779`, `states.yaml:33-34`, 11 specs, O-06) pendientes de dictamen de QA en este cierre (L124, L167).
- Los 28 hashes de 64 hex presentes en la ADR son estables y justificados (hashes de ADRs/informes/esquemas, `pack_hash` de los estados del pack, hashes de los 12 archivos del pack, artefactos de la promoción, digest de replay y hash de referencia no definitivo de la vista previa `c6aa7a87…`); **no** incluye hashes volátiles de documentos de Mavis.
- Erratas/temporales de redacción: la fila de la ADR en `docs/03:358` sigue diciendo «con la migración §9 … (`pack_hash dd740847…`), pendiente de verificación de cierre de QA» junto a la promoción (`237b0967…`), lo cual es histórico correcto; no hay afirmaciones de promoción no ejecutada.

## 4. Hallazgos por severidad

**P0:** ninguno. **P1:** ninguno. **P2:** ninguno.

### P3-01 — `docs/03-arquitectura.md:192`: comentario de árbol obsoleto que presenta el pack promovido como `draft` (documental; no bloqueante)

- **Condición que lo dispara:** leer el árbol «Su estructura tras la promoción controlada (2026-12-15)» de `docs/03-arquitectura.md`; la línea 192 dice `pack.yaml              # draft; procedimiento maint.oil_and_filter draft / executable: false`, mientras el párrafo inmediatamente anterior (L188) y el propio archivo (L203, L358, L368) dicen `validated`/`executable: true` y `pack_hash 237b0967…`.
- **Impacto observado:** contradicción documental de estado en una línea de comentario de árbol; sin efecto en pack, compilador, motor ni validación. Un lector podría confundirse, pero el estado real está afirmado reiteradamente en el mismo documento y en `pack.yaml`/`validate:packs`.
- **Evidencia reproducible:** `docs/03-arquitectura.md:188-203`; hash del documento `3ab3809c…`; `npm run validate:packs` muestra `estado validated`.
- **Severidad:** P3 (documental, no bloqueante). **Corrección sugerida (propiedad Mavis):** sustituir el comentario por «`pack.yaml # status: validated; procedimiento maint.oil_and_filter validated / executable: true`» en la próxima sincronización documental.

### P3-02 — Residuales editoriales declarados en el pack: `vehicle.yaml:779`, `states.yaml:33-34` y 11 specs de aceite (documental; no bloqueante)

- **Condición que lo dispara:** inspeccionar los textos citados del pack promovido: (a) `vehicle.yaml:779`, `conditions.note` de D-16 (`lift.support_points.jack_stand_locations_s016`) termina con «El procedimiento sigue draft y executable: false; no usar para trabajo real bajo el vehículo sin confirmar en fuente oficial Subaru aplicable.»; (b) `states.yaml:33-34`: comentario «Estados de progreso del procedimiento draft maint.oil_and_filter» y «Nota (contrato v0.2, ADR-0012 §9; migración aplicada el 2026-12-15, pendiente de re-auditoría de QA)…»; (c) 11 specs de aceite (`vehicle.yaml:171, 208, 245, 282, 319, 357, 395, 432, 470, 507, 544`) conservan en `conditions.reservation` la frase condicional «si el Verificador no admite S-011 como fuente primaria del pack de referencia, ninguna spec de este pack puede pasar a verified y el pack permanece en draft/unverified».
- **Impacto observado:** solo informativo/editorial. Ninguno de esos textos interviene en gates, precondiciones, efectos, checks, verificación de specs, compilación o ejecución: el diff del bundle prueba que `states.yaml` y las 22 declaraciones de estado son idénticos a la migración `dd740847…` y que de las 24 specs solo cambia la frase de `reservation` de `specs[16]`; la spec D-16 conserva `value`, `label`, `unit`, `status: verified`, `origin`, `source_refs` y `conditions` (salvo la frase (a), que es `conditions.note`, no evaluada por el motor). El motor bloquea igualmente según §3.7. La frase (c) es una condición hipotética sobre S-011 (el Verificador sí la admitió con condiciones el 2026-12-15), no una afirmación de estado actual. Riesgo residual: que un lector de modo autor vea la frase (a) o el comentario (b) y dude del estado; mitigado porque `pack.yaml`, README del pack, la cabecera y los `hints` del procedimiento, ADR-0012 y `validate:packs` afirman `validated`/`executable: true`.
- **Evidencia reproducible:** `vehicle.yaml:158-179, 779`; `states.yaml:1-48`; `grep -n "permanece en draft/unverified" vehicle-packs/subaru-brz-zc6-2020/vehicle.yaml` (11 coincidencias); diff del bundle (§3.6); `README.md` del pack L105 (el Archivista declara estos residuales como no bloqueantes y trasladados a QA).
- **Por qué no se corrigieron en la promoción:** la condición 5 de §1.3 ordenaba intactos `states.yaml` y las 24 specs (salvo la edición editorial P3-01 de `conditions.reservation` (d) de la spec textual); cambiar `conditions.note` de D-16 o las reservas de las 11 specs habría excedido el alcance autorizado. La decisión de no tocarlos fue correcta.
- **Severidad:** P3 (documental, no bloqueante). Dictamen y corrección sugerida en §5.1–§5.3.

### P3-03 — `README.md` del pack L63: mención a `blocked_by` como contenedor de R-1 cuando ya es `[]` (documental; no bloqueante)

- **Condición que lo dispara:** leer `vehicle-packs/subaru-brz-zc6-2020/README.md:63`: «R-1 sigue visible y vigente en `sources.yaml` …, en `conditions.reservation` de cada una de las 11 specs, en `quality.open_blockers`/`blocked_by` de `pack.yaml`, en la guía narrativa y en este README.» El `blocked_by` del procedimiento es `[]` desde la promoción (y la propia L34 y L103 del README lo declaran así).
- **Impacto observado:** imprecisión editorial mínima; R-1 sigue efectivamente en `quality.open_blockers` (segunda entrada), en `sources.yaml` y en las reservas de las 11 specs, y el estado real del manifiesto es correcto. Sin efecto funcional.
- **Evidencia reproducible:** `README.md:34,63,103`; `pack.yaml:155`; bundle `manifest.procedures[0].blocked_by = []`.
- **Severidad:** P3 (documental, no bloqueante). **Corrección sugerida (propiedad Archivista):** en la próxima edición editorial del README del pack, cambiar «`quality.open_blockers`/`blocked_by` de `pack.yaml`» por «`quality.open_blockers` de `pack.yaml`» (el `blocked_by` del procedimiento es `[]` desde la promoción).

### O-06 (heredada, no bloqueante; propiedad UX) — `packages/viewer-2d/README.md` desactualizado

- **Condición que lo dispara:** abrir `packages/viewer-2d/README.md` (`4e90a02bd1a2b4f1949f8329d0ce01ab32a6c896264eb942b2e0d69868e56142`, 106 934 B, 675 líneas LF, mtime 2026-12-15 19:40:29, no modificado en la promoción ni en la sincronización de Mavis); sigue describiendo el estado T6 (23 pasos, `pack_hash 4b5036de…`, «pendiente de ADR v0.2», sin gate negativo), según la re-auditoría previa (§1.2.3 de `9edafedb…`).
- **Impacto observado:** documentación de diseño 2D desfasada; no afecta al contrato, al pack, al compilador, al motor ni a la sesión ejecutable de `sim-core`. Debe actualizarse en la próxima sincronización de UX, junto con la UI 2D de G1.
- **Severidad:** observación abierta no bloqueante.

## 5. Dictamen expreso sobre residuales editoriales y O-06

### 5.1 `vehicle.yaml:779` (`conditions.note` de D-16)

**Dictamen: aceptable como residual P3 no bloqueante para el cierre y para habilitar G1; corregir en edición editorial posterior.** No cambia ningún dato de la spec (valor, etiqueta, unidad, estado, origen, referencias, aplicabilidad) ni lo evalúa el motor; un pack `validated` no debería mostrar «sigue draft y executable: false» en una nota, pero la promoción no podía tocarlo sin salir de la condición 5. Corrección exacta sugerida (a realizar con nuevo `pack_hash` y rastro en README/ADR): sustituir la última frase de `conditions.note` por «El procedimiento está validated y executable: true desde la promoción controlada de 2026-12-15; no usar para trabajo real bajo el vehículo sin confirmar en fuente oficial Subaru aplicable.», manteniendo idénticos el resto de la nota y todos los campos de la spec.

### 5.2 `states.yaml:33-34` (comentario)

**Dictamen: aceptable como residual P3 no bloqueante; corregir en edición editorial posterior.** Es un comentario YAML que el compilador no traslada al bundle ni el motor evalúa; la condición 5 exigía `states.yaml` intacto y el contenido (22 estados) es idéntico. Corrección exacta sugerida: cambiar «procedimiento draft maint.oil_and_filter» por «procedimiento validated maint.oil_and_filter» y «migración aplicada el 2026-12-15, pendiente de re-auditoría de QA» por «migración aplicada el 2026-12-15, auditada PASS y promovida a validated/executable: true el 2026-12-15», sin tocar ninguna de las 22 declaraciones.

### 5.3 Once specs de aceite con la frase condicional «permanece en draft/unverified»

**Dictamen: aceptable como residual P3 no bloqueante; corregir en edición editorial posterior si se desea mayor claridad.** Es una condicional dentro de la reserva R-1 («si el Verificador no admite S-011…»), no una afirmación de estado actual; el Verificador admitió S-011 con condiciones el 2026-12-15 y las 11 specs figuran `verified` condicionadas; no la evalúa el motor. La condición 5 prohibía tocar las 24 specs salvo P3-01, por lo que no podía corregirse en la promoción. Corrección exacta sugerida: reemplazar «el pack permanece en draft/unverified» por «el pack no podría sostener esas specs como verified ni declararse validated», manteniendo `value`, `status`, `source_refs`, `conditions.year/market/transmission/engine/applies_to_unit` y `tolerance` (ausente) idénticos en las 11.

### 5.4 O-06

**Dictamen: sigue abierta y no bloquea el cierre ni la habilitación de la sesión ejecutable de G1.** `packages/viewer-2d/README.md` es documentación de diseño propiedad de UX; el hash no cambió en la promoción. Debe actualizarse en la próxima sincronización de UX junto con la UI 2D de G1 (pasos 24, gate «vehículo en el suelo», `pack_hash 237b0967…`, eliminar «pendiente de ADR v0.2»).

### 5.5 ¿Puede el simulador inducir un error peligroso con estos residuales?

**No en ejecución.** Las reglas de seguridad efectivas —prohibición de `start_engine` con el estado protegido activo, guardas de activación/desactivación, `safety_gate` «vehículo en el suelo» en pasos 19–24 y `final_checks`, rechazo de `start_session` si el pack/procedimiento no son `validated`/`executable: true`— están en el procedimiento y en `sim-core`, y se han verificado en §3.7; los textos residuales son metadatos descriptivos (`conditions.note`, comentario YAML, `conditions.reservation`) que no alteran gates, precondiciones, efectos, checks ni estados. La UI/checklist de G1 deberá mantener visible que el paso 18 es una transición modelada y no una maniobra verificada de bajada, conforme a `docs/04:194` y `docs/05:106`. Se recomienda que la UI no muestre en bruto `conditions.note` de D-16 como estado del procedimiento mientras no se corrija.

### 5.6 Seguimiento posterior al dictamen (no bloquea la habilitación de G1)

Tras este informe, Mavis/Archivista deberán actualizar en la siguiente sincronización las frases «pendiente de verificación de cierre de QA (§1.3.7)» (pack, README del pack, procedimiento YAML, `vehicle.pending`, ADR-0012, docs 00/03/04/05/08, `docs/fuentes.md`, `docs/schemas/README.md`, vista y README raíz) para reflejar el cierre PASS, junto con P3-01 (docs/03:192), P3-03 (README del pack:63), los residuales P3-02 y O-06 cuando se haga la edición editorial controlada. Ninguna de estas tareas es condición previa para habilitar la sesión ejecutable de G1 desde QA.

## 6. Hashes observados al cierre (SHA-256)

- **Pack BRZ (12):** ver §3.2 (6 modificados y 6 intactos, todos coincidentes).
- **Pack GT86:** `pack_hash 5908cc343d68ad6aa32ba4e75a70ecf365305da51a0302d8e99af9a9c5a47014`; artefactos en §3.3.
- **ADR-0012:** `3e951a1e3628c2fed0310b25edb554324094c7208ee0e6319df63472a32806ab` (66 358 B, 259 LF, sin BOM).
- **Informe de re-auditoría de la migración y veredicto:** `9edafedb87639ec469058b118e2d6f1d7d17a1a9abf215414cb22211dcfc20ff` (52 698 B, 286 líneas mostradas, LF, sin BOM).
- **Documentos de Mavis (10):** ver §3.8 (todos coincidentes).
- **Esquemas y código de contrato (sin cambios):** `docs/schemas/vehicle-pack.v0.2.schema.json edb13ffe930b2779479a492de15a5d42eeddf13dde2f68f72d2bc372de53c85d`; `packages/pack-compiler/src/schema-v02.ts 6b89dd0c1f81f32969f1b26dcdbc7f781de3e0f0e021ad71fb6c3bd8b191f6e6`; `docs/schemas/vehicle-pack.v0.1.schema.json 3af4f9264086265497d2b6f69a4aea3c8a1d99c2734e55421853179bc16f2130`.
- **O-06:** `packages/viewer-2d/README.md 4e90a02bd1a2b4f1949f8329d0ce01ab32a6c896264eb942b2e0d69868e56142` (sin cambios).
- **Artefactos de la promoción (5):** ver §3.5.

## 7. Límites de lo verificado

- **Verificado en este entorno:** Windows, PowerShell 7.6.11, Node v26.3.0, sin dependencias externas ni red; `npm test`, `validate:packs`, doble compilación BRZ, compilación GT86, ejecución real/replay/fail-closed sobre el bundle promovido en `sim-core`, hashes/estatutos de archivos, diff estructural y sincronización documental.
- **No verificado (fuera de alcance o sin medio en este entorno):** ejecución de la UI de escritorio o web de G1 (no existe UI; el toolchain es decisión del usuario y no se ha instalado nada); maniobra real de bajada del vehículo (no hay fuente verificada; el paso 18 es transición modelada); re-verificación de fuentes primarias o de datos técnicos del pack (no cambiaron en la promoción; su verificación corresponde a los dictámenes anteriores); comportamiento en otros sistemas operativos.
- **Artefactos temporales:** todos los scripts y salidas de verificación están en `%TEMP%` (`qa-close-215952-a`, `qa-close-215952-b`, `qa-close-215952-gt86`, `qa-close-diff.mjs`, `qa-close-detail.mjs`, `qa-close-probe.mjs`, `qa-close-c1.mjs`, `qa-close-c234.mjs`, `qa-close-scan.mjs`, `qa-close-doccheck.mjs`, `qa-close-steps.mjs`), fuera del workspace; no se escribió ningún artefacto dentro del pack.

## 8. Declaración final

- **Veredicto de cierre de la promoción controlada (verificación §1.3.7 y condición 7 de §1.3): PASS** — 0 P0, 0 P1, 0 P2, 3 P3 documentales no bloqueantes; O-06 abierta no bloqueante.
- **El pack `subaru-brz-zc6-2020` en `pack_hash 237b0967bbb2db2a98cb5f111174bf5f768f1d883eb1459d760e604e7d38a627` (`status: validated`; `maint.oil_and_filter` `validated`/`executable: true`; 24 pasos, 0 errores/0 avisos) es conforme al alcance autorizado y al contrato v0.2.**
- **Desde QA no hay bloqueo para habilitar la sesión ejecutable de G1.** Esta confirmación no abre por sí sola la UI ni sustituye la decisión del usuario sobre el toolchain; la UI y la checklist de G1 deberán mantener visible que el paso 18 es una transición modelada y no una maniobra verificada de bajada.
- **Alcance de la escritura:** el único archivo creado es este informe nuevo `docs/reviews/2026-12-15-verificacion-cierre-promocion-brz-v0-2.md`; no se modificó ningún otro archivo del workspace.
