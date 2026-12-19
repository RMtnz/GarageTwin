# Verificación final de cierre de G0-GT86 · 2026-12-17

- **Autor:** Verificador de Seguridad y Calidad (`qa-safety-verifier`), auditoría independiente; no edita el entregable.
- **Fecha:** 2026-12-17.
- **Objeto auditado:** (1) la enmienda de [ADR-0013](../adr/ADR-0013-reactivacion-pack-gt86-biblioteca-techdoc.md) §6.1 (precisión del criterio «perfil de unidad completo» a efectos de G0) y el cierre de la puerta **G0-GT86** con los criterios de §6 al completo; (2) las correcciones del pack `toyota-gt86-zn6` (P2-01, P2-02 y P3-05 del informe previo) y la ausencia de cambios sustantivos; (3) la coherencia de ADR-0013 y ADR-0014 con el estado real y con sus citas y hashes; (4) la implementación de UX de ADR-0014 §5 (chip «Aprox.», cautela, anexo en export y checklist, pruebas) y la corrección de la demo de `packages/viewer-3d`; (5) la sincronización documental; (6) la reproducción de `npm test`, `npm run test:ui`, `npm run validate:packs` y de hashes, BOM y EOL.
- **Informe previo:** `docs/reviews/2026-12-17-verificacion-aplicacion-dictamen-y-cierre-g0-gt86.md` (SHA-256 `c39a30f3972ec2c8ec2e8950ffe3351fe984cd8ac3f4cf2abd68369808a6961e`, **verificado en esta pasada**): aplicación del dictamen **PASS** y **G0-GT86 PARTIAL** por un único criterio (perfil de unidad), 0 P0 · 0 P1 · 3 P2 · 11 P3. Este informe lo sustituye como revisión vigente de la puerta.
- **Estado del pack auditado (reproducido en esta pasada):** `pack_hash 843dd35acb6ba1ae80b33e4f5690e3b09deba7d7cb936ebbc0b5223372676c77` · 20 fuentes (S-001…S-020) · 24 specs (18 `verified`, 5 `unverified`, 0 `quarantine`, 1 `deprecated`) · 4 aproximaciones de identificación · `status: draft` · `maint.oil_and_filter` `executable: false` con `blocked_by` de 4 entradas · 0 estados, 0 piezas, 0 herramientas, 0 consumibles, 0 procedimientos estructurados, 0 assets · compilador **0 errores y 0 avisos** · contrato v0.1.
- **Aislamiento (reproducido):** pack `subaru-brz-zc6-2020` `pack_hash 37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`, `validated`, 24 pasos, 0 errores / 0 avisos. Este informe no toca el pack BRZ.
- **Fuera de ámbito:** no se modifica ningún archivo del entregable; **no se emite veredicto sobre `validated` ni `executable: true`** (puerta posterior, veredicto separado); no se audita el contenido de las ilustraciones de puntos de soporte; no se re-verifica el PDF de OM18092S (no está en el workspace); no se revisa el contenido de NCF, EWD, BRM, SDS ni de los boletines.
- **Único archivo escrito en el workspace:** este informe. Temporales de verificación en `C:/Users/usuario/AppData/Local/Temp/gt86-audit-20261217/` (artefactos `--out` de ambos packs y un script de inventario); no se ha escrito nada en el pack, en `packages/`, en `tests/`, en `docs/` ni en las ADRs.

## 1. Entorno y método

- **Entorno:** Windows, PowerShell 7.6.11, Node ≥ 26 (`node:test`), sin `node_modules`, sin Git, sin red.
- **Comandos ejecutados (reproducibles en esta pasada):** `npm test` (**223 pruebas, 223 pass, 0 fail**); `npm run test:ui` (**42 pruebas, 42 pass, 0 fail**); `npm run validate:packs` (exit 0); `node packages/pack-compiler/src/cli.ts vehicle-packs/toyota-gt86-zn6 --out <temp> --json` y lo mismo para el BRZ (inventario del bundle compilado); barrido de patrones con forma de VIN sobre pack, `docs/` y `apps/desktop`.
- **Lecturas:** informe previo `c39a30f3…` (íntegro, incl. §7 de hallazgos); `ADR-0013` (íntegra, incl. §6, §6.1, H-5…H-7, T1…T9) y `ADR-0014` (§1–§9 y tareas); `package.json`; pack GT86 (`pack.yaml`, `vehicle.yaml` íntegro, `sources.yaml` por hash, `README.md`, `procedures/cambio-aceite-y-filtro.md`); `packages/sim-core/src/engine.ts` (`:104-109`, `:486-501`, `:840-845`), `packages/pack-compiler/src/util.ts` (`:65-70`), `semantics.ts` (`:263-266`), `schema-v01.ts` (`:240-291`), `node-input.ts`; `apps/desktop/src/report-export.ts` (íntegro), `apps/desktop/public/app.js` (`:240-390`, `:901-925`, `:1318-1324`), `public/index.html` (`:60-90`), `public/styles.css` (`:315-360`), `apps/desktop/test/api.test.ts` y `test/ui-smoke.test.ts` (bloques de aproximaciones); `packages/viewer-3d/demo/demo.js` (íntegro), `tools/serve.ts` (`:41-98`), `test/demo.test.ts`, `README.md` del visor; `AGENTS.md`, `README.md`, `docs/00`, `docs/03` (§1, §2, §9, §13), `docs/04` (§8, §10, Anexo), `docs/05`, `docs/06` (`:3,56,71,85,137,185`), `docs/07` (íntegro), `docs/08`, `docs/fuentes.md` (`:1-150`), `docs/schemas/README.md` (aproximaciones), `.gitignore`, `biblioteca-privada/GT86/manifest.local.json`.
- **Comprobaciones mecánicas:** SHA-256, BOM y EOL de los 8 archivos del pack y de los tres informes citados; SHA-256 de ADR-0013 y ADR-0014; inventario de specs, fuentes, perfil y manifiesto extraído del bundle compilado; determinismo del `pack_hash` (dos compilaciones independientes); barrido de privacidad; recuento de archivos de `biblioteca-privada/GT86/_assets`.

## 2. Comprobaciones realizadas, evidencia y resultado

| # | Comprobación | Evidencia | Resultado |
|---|---|---|---|
| 2.1 | Validación del compilador de ambos packs | `npm run validate:packs` → exit 0; BRZ `37ce3352…` VÁLIDO, `validated`, 24 pasos, 0/0 (v0.2); GT86 `843dd35a…` VÁLIDO, 20 fuentes, 24 specs, 4 aproximaciones, **0 errores / 0 avisos** (v0.1) | Reproducido |
| 2.2 | Suite completa | `npm test` → `tests 223 · pass 223 · fail 0` (6 726 ms); incluye los packs reales, la neutralidad del núcleo y las pruebas de `apps/desktop` y `packages/viewer-3d` | PASS |
| 2.3 | Suite de UI | `npm run test:ui` → `tests 42 · pass 42 · fail 0` (6 694 ms) | PASS |
| 2.4 | `package.json` incluye las pruebas de UI y del visor 3D en `npm test` | script `test`: `tests/*.test.ts`, `packages/pack-compiler/test/*.test.ts`, `packages/sim-core/test/*.test.ts`, `apps/desktop/test/*.test.ts`, `packages/viewer-3d/test/*.test.ts` | PASS |
| 2.5 | Determinismo del pack GT86 | `validate:packs` y la compilación `--out` de esta pasada → mismo `pack_hash 843dd35acb6ba1ae80b33e4f5690e3b09deba7d7cb936ebbc0b5223372676c77` (dos compilaciones independientes) | PASS |
| 2.6 | Inventario de las 24 specs (bundle compilado) | 18 `verified` (9 con `source_refs: [S-012]` y 9 con `[S-020]`), 5 `unverified` (4 números de pieza con bloque `approximation` y `source_refs: [S-010]`, más `engine.oil.quality_sn_plus_rm2098` con `[S-014]`), 0 `quarantine`, 1 `deprecated` (`lift.parking_brake_rm2098_conflict`, `[S-014, S-012]`); valores 5,4 L / 5,2 L / 6,3 L, 42 / 14 / 45 N·m, 120 N·m, 240 kPa, «> 5» min, 1,0 L, SST 09228-22020; ninguna spec `verified` cita S-014; ninguna spec declara `tolerance` (coherente con 0 procedimientos estructurados) | Coincide con lo verificado en `c39a30f3…` |
| 2.7 | Fuentes S-014 y S-020 | Bundle: S-020 `service_manual`, `review_level: full_text`, `full_text_reviewed: true`, `status: located`, `applies_to_unit: true`, `accessed: 2026-12-16`, localizador con las tres rutas de `topics/`; S-014 `metadata_and_snippets`, `full_text_reviewed: false`, `applies_to_unit: pending` | Sin cambios |
| 2.8 | Perfil de unidad y campos críticos del motor | Bundle `unit_profile`: `year: 2019`, `market: España`, `transmission: 6AT`, `engine_code: FA20`, `status: incomplete`, `first_registration` / `trim` / `mileage_km` / `maintenance_history_available` / `obd_adapter` nulos, `modifications: []`, `private_vin_ref: null`. El motor exige exactamente esos cuatro campos (`packages/sim-core/src/engine.ts:104-109`, `:486-501`, `:840-845`), el compilador solo emite `E-UNIT` por ellos (`packages/pack-compiler/src/util.ts:65-70`, `semantics.ts:263-266`) y hay prueba de bloqueo por campo (`packages/sim-core/test/security.test.ts:227-232`) | PASS (0 avisos `E-UNIT`) |
| 2.9 | `blocked_by` sigue siendo exigible antes de `validated` | `packages/pack-compiler/src/schema-v01.ts:275-291`: si `status` es `validated`, `blocked_by` debe tener como máximo 0 elementos, y `executable: true` exige `status: validated`. El pack mantiene 4 entradas en `blocked_by` de `maint.oil_and_filter` | PASS |
| 2.10 | Hashes, BOM y EOL del pack | `pack.yaml` `762990e9…`, `vehicle.yaml` `079c1306…`, `sources.yaml` `51d282dc…`, `README.md` `2c633455…`, `procedures/cambio-aceite-y-filtro.md` `14dea4b7…`, `procedures/_plantilla.md` `9d6e5384…`, `diagnostics/p0301-fallo-encendido.md` `7da857b9…`, `diagnostics/_plantilla.md` `6f0931da…`; **sin BOM y con EOL LF (CRLF = 0) en los 8** | PASS |
| 2.11 | Archivos del pack sin cambio respecto a la pasada anterior | `sources.yaml` `51d282dc…`, `procedures/cambio-aceite-y-filtro.md` `14dea4b7…`, las dos plantillas y el diagnóstico coinciden con los hashes del anexo de `c39a30f3…`; cambian solo `pack.yaml` (931f16ba… → 762990e9…), `vehicle.yaml` (41e99ded… → 079c1306…, 571 → 584 líneas) y `README.md` (3304ae1f… → 2c633455…) | PASS |
| 2.12 | Integridad de los informes citados | `c39a30f3…`, `94dd7a74…` y `0f7a5a8a…` reproducidos con `Get-FileHash`; coinciden con las citas de ADR-0013, ADR-0014 y del encargo | PASS |
| 2.13 | Privacidad | Barrido de patrones con forma de VIN (`JT[0-9A-Z]{15}`, `JF1[0-9A-Z]{14}`, `JTE[0-9A-Z]{14}`) sobre `vehicle-packs/toyota-gt86-zn6`, `docs/` y `apps/desktop` → **0 coincidencias**; `manifest.local.json` declara que no contiene VIN ni datos personales | PASS |
| 2.14 | Licencia y no redistribución | `.gitignore` incluye `biblioteca-privada/` con nota a F-05; `biblioteca-privada/GT86/manifest.local.json` en `estado: capturado`, 7 documentos, `_assets` con 6 722 archivos (recuento reproducido) | PASS |
| 2.15 | Aislamiento con el BRZ | `pack_hash` BRZ idéntico a la línea base en las dos compilaciones; el pack GT86 no cita S-011 ni fuentes del BRZ | PASS |
| 2.16 | Reglas de aproximación en el núcleo | `E-APPROX-FIELDS`, `E-APPROX-CONTEXT` y `E-SPEC-APPROX` presentes en `packages/pack-compiler/src/semantics.ts` (13 coincidencias), `validate.ts` (3), `packages/sim-core/src/engine.ts` (1) y cubiertos por `packages/pack-compiler/test/approximation.test.ts` (8) y `packages/sim-core/test/approximation.test.ts` (5); documentados en `docs/schemas/README.md:69,132,145,158-160,186` | PASS (sin regresión) |
| 2.17 | Export y UI de aproximaciones | `apps/desktop/src/report-export.ts` (anexo, checklist y claves JSON condicionales), `public/app.js:250-380,901-925,1318-1324`, `public/index.html:77-82`, `public/styles.css:328-345`; pruebas `api.test.ts` (h, h2, h3, h4) y `ui-smoke.test.ts` (tres pruebas) | **PARTIAL** (ver P2-05) |
| 2.18 | Visor 3D: orden de resolución del DOM y redirección de la raíz | `packages/viewer-3d/demo/demo.js:12-48` (todos los elementos se resuelven y se validan **antes** de `createViewer3D`; mensaje claro si falta alguno) y `tools/serve.ts:41-58,90-98` (302 a `/demo/index.html` conservando la query); pruebas `test/demo.test.ts` en verde dentro de `npm test` | PASS (código y pruebas) |
| 2.19 | Sincronización documental | Barrido de «congelado/aparcado», hashes antiguos, recuentos y afirmaciones de estado sobre `AGENTS.md`, `README.md`, `docs/`, `packages/` y `biblioteca-privada/GT86/` | **PARTIAL** (P3-01…P3-07) |
| 2.20 | Estado de revisión de las ilustraciones de puntos de soporte | `biblioteca-privada/GT86/manifest.local.json` (campo `ilustraciones_revisadas_2026_12_17`) y `docs/06:85,137` («revisadas visualmente el 2026-12-17») frente al pack (`vehicle.yaml:519,525,532,577`, `sources.yaml:423-424,614`, `pack.yaml:59,104,134`, `README.md:67`, `procedures/cambio-aceite-y-filtro.md:5,17,40,67,126`: «no revisadas»). Los cuatro PNG existen en `biblioteca-privada/GT86/_assets/RM/` (D103831E01 15 625 B, D105260E01 30 024 B, D105083E02 43 760 B, D105261E01 22 449 B) | **Hallazgo P2-04** |

## 3. Enmienda de ADR-0013 §6.1 y criterios de la puerta G0-GT86

### 3.1 Contenido de la enmienda (verificado por lectura de `docs/adr/ADR-0013-reactivacion-pack-gt86-biblioteca-techdoc.md:107-119`)

1. Define «perfil de unidad completo» a efectos de G0 como los **cuatro campos críticos que exige el motor** (`year`, `market`, `transmission`, `engine_code`), citando `missingCriticalProfileFields` y el aviso `E-UNIT`.
2. Declara el resto del perfil (mes de primera matriculación, acabado, kilometraje, modificaciones, historial de mantenimiento y adaptador OBD) como **pendientes no críticos**, no bloqueantes para G0 y **obligatorios antes de `validated` / `executable: true`**, manteniendo `unit_profile.status: incomplete` como declaración fiel del estado real.
3. Acepta para G0 la **inferencia de gama** de `engine_code: FA20` (S-003; S-012) y deja la confirmación en etiqueta o placa como pendiente no bloqueante para G0 y obligatoria antes de `validated` (P2-01).
4. Fija P2-01, P2-02 y P2-03 como **condiciones residuales sin efecto habilitante**.
5. Declara el cierre sin declarar `verified` ningún dato, sin cambiar `status: draft` ni `executable: false`, sin habilitar pasos y sin alterar el pack BRZ, y exige **veredicto separado** para `validated` / `executable: true`.
6. Declara que la enmienda aún no había sido auditada (T8): **este informe es esa auditoría**.

### 3.2 Criterios de la puerta (ADR-0013 §6) con la precisión de §6.1

| Criterio | Estado | Evidencia |
|---|---|---|
| Criterios fijados | **Cumple** | ADR-0013 §6 y §6.1; criterio histórico de `docs/04-hoja-de-ruta.md` |
| Fuentes y specs críticas con localización | **Cumple** | 18 specs `verified` (9 de S-012 + 9 de S-020) con tema, ruta y línea; 0 avisos `E-SOURCE` y `E-SPEC-COND` (2.1, 2.6, 2.7) |
| Perfil de unidad completo (en el sentido de §6.1) | **Cumple** | Los cuatro campos críticos poblados y coherentes; el motor solo exige esos cuatro (`engine.ts:104-109`); el compilador no emite ningún aviso (2.1, 2.8) |
| Conflictos resueltos o en `quarantine` con paso bloqueado | **Cumple** | 0 `quarantine`; `lift.parking_brake_rm2098_conflict` en `deprecated` con rastro; la elevación sigue bloqueada por falta de spec en `lift.support_points.*`; 0 pasos ejecutables; `blocked_by` con 4 entradas (2.6, 2.9) |
| Informe de QA con PASS o PARTIAL sin P0/P1 | **Cumple** | Este informe: 0 P0 y 0 P1 (§10) |

### 3.3 Valoración de la enmienda

- **No relaja ninguna propiedad verificable del contrato.** El motor y el compilador no cambian: siguen exigiendo los cuatro campos y bloqueando con `E-UNIT` si faltan; la precisión es una definición de alcance de la puerta, no una regla de seguridad nueva ni una excepción.
- **El perfil sigue siendo exigible antes de `validated` / `executable: true` por una vía real y comprobada:** la entrada de perfil permanece en `blocked_by` del procedimiento y el esquema v0.1 exige `blocked_by` vacío para `status: validated`, con `executable: true` condicionado a `validated` (`schema-v01.ts:275-291`). Además, la puerta de la vertical exige veredicto separado de QA (§6, «Vertical ejecutable»).
- **La inferencia de gama queda registrada como tal en el propio pack** (comentario de `engine_code`, `blocked_by`, `open_blockers`, `pending` y README), sin presentarse como dato de la unidad.
- **Es coherente con S-05 de `docs/07`** («si faltan condiciones críticas de la unidad —año, mercado, transmisión…— el trabajo se bloquea»): los cuatro campos son exactamente esas condiciones críticas.
- **No hay riesgo activo:** el pack sigue `draft`, no ejecutable, con 0 procedimientos, 0 pasos, 0 estados y 0 piezas; ningún dato sin fuente se usa en simulación.
- **Límite reconocido:** la precisión es una decisión de criterio del usuario (2026-12-17) registrada en la ADR; no convierte los pendientes en resueltos. El veredicto de esta puerta se apoya en esa decisión y deja las condiciones residuales registradas (§12).

## 4. Correcciones del pack y ausencia de cambios sustantivos

| Corrección | Exigencia | Estado observado | Veredicto |
|---|---|---|---|
| P2-01 (redacción del motor/perfil) | Retirar la afirmación «motor FA20 ya confirmado» y declarar la inferencia de gama con su pendiente | `pack.yaml` (`description`, `blocked_by[3]`, `open_blockers[0]`): «código de motor FA20 tomado de la identidad de gama FA20 (S-003/S-012) … la ficha TechDoc de la unidad (S-013) no muestra el código de motor y su confirmación en la etiqueta/placa de la unidad (sin VIN) queda pendiente, no bloqueante para G0 y obligatoria antes de validated/executable: true»; `vehicle.yaml` (`unit_profile.engine_code`, comentario de `status`, `pending`) en el mismo sentido | **PASS** (P2-01 queda como condición residual) |
| P2-02 (afirmación de bloqueo no implementada) | No afirmar bloqueos que el motor no aplica | `vehicle.yaml` (comentario de `unit_profile.status`, `pending`), `pack.yaml` (`blocked_by`, `open_blockers`) y `README.md` del pack: «no aplicados como bloqueo automático de sesión por el motor/compilador en el contrato actual» y «obligatorios antes de validated/executable: true». Contraste verificado: el motor solo exige cuatro campos (`engine.ts:104-109`) y el compilador solo avisa por ellos (`util.ts:65-70`, `semantics.ts:263-266`) | **PASS** (la condición de fondo sigue vigente para la vertical: §12) |
| P3-05 (`quality.last_review_report`) | Apuntar al informe vigente | Bundle `manifest.quality.last_review_report = docs/reviews/2026-12-17-verificacion-aplicacion-dictamen-y-cierre-g0-gt86.md`, `last_reviewed: 2026-12-17` | **PASS** (debe pasar a este informe: P3-08) |
| Sin cambios sustantivos | Specs, S-020, aproximaciones y BRZ intactos | `sources.yaml`, `procedures/cambio-aceite-y-filtro.md`, plantillas y diagnóstico byte-idénticos (2.11); inventario de las 24 specs, S-014/S-020 y las 4 aproximaciones idénticos (2.6, 2.7); BRZ `37ce3352…` intacto (2.15) | **PASS** |

**Límite de método (sin cambio respecto al informe previo).** No hay Git ni copia base anterior a la pasada de las 08:34, por lo que la intactitud de las 9 specs de S-012 y de `lift.jack_precondition` se ha verificado por **contraste de valores, unidades, estados, `conditions`, `source_refs` y textos de `origin`** con el informe `c39a30f3…` y con el informe de 2026-12-15, no por comparación byte a byte. Los valores coinciden en los nueve casos (5,4 L; 5,2 L; 0W-20/5W-30; API SL/SM/SN o ILSAC; > 5 min; 1,0 L; 120 N·m; 240 kPa; precondición de elevación con P/R).

## 5. ADR-0013 y ADR-0014 frente al estado real

| Punto | Afirmación de la ADR | Estado real comprobado | Veredicto |
|---|---|---|---|
| ADR-0013 H-5 | Cita `827c5f6d…` como hash verificado por QA y `843dd35a…` como hash observado tras la pasada del Archivista de las 08:34 | El hash vigente es `843dd35a…` (2.1, 2.5) | **PASS** |
| ADR-0013 T1 | «Reabierta … debe cerrarse fijando el hash vigente» | El hash vigente es `843dd35a…`, pero T1 sigue abierta en la tabla de tareas | P3-09 |
| ADR-0013 H-7 y ADR-0014 T-4 y «Verificaciones» | `npm test` 220/220 y `test:ui` 42/42 (08:42); 175/175 y 35/35 en la implementación del núcleo | Reproducido: **223/223** y **42/42** (2.2, 2.3). Las propias ADRs advierte que el recuento no es un invariante | P3-09 |
| ADR-0013 §6.1 punto 6 y T8 | «Esta enmienda aún no ha sido auditada por el Verificador»; T8 pendiente del dictamen sobre el texto de la ADR y sobre la enmienda | Este informe audita la enmienda (§3) y dictamina el texto de la ADR en lo sustantivo | **PASS** (T8 atendida) |
| ADR-0013 T9 | «Registrar en el pack el cierre de G0-GT86 con el criterio de §6.1 … Pendiente» | El pack **no** registra el cierre: `README.md:3,69` y el comentario de `quality` siguen declarando «G0-GT86 PARTIAL solo por el criterio … (precisión de ADR-0013 §6 en tramitación)» | P3-07 |
| ADR-0014 T-5 | «Hecho … verificado por QA (`c39a30f3…`)» | Las cuatro aproximaciones siguen declaradas, `unverified`, fuera de `blocked_by` y con la cautela nueva (2.6) | **PASS** |
| ADR-0014 T-6 | «Pendiente según el informe de QA `c39a30f3…` (P3-08)» | Implementada (chip, cautela, anexo de export, checklist y pruebas); con una desviación en «visible y no descartable» (P2-05) | **PARTIAL** (P2-05) |
| ADR-0014 T-8 y P-1 | T-8 «Respondida»; el matiz de S-04 (P-1) sigue pendiente de dictamen específico | Este informe emite el dictamen del matiz de S-04 (§6.4) | **PASS** con condición de redacción (P3-10) |
| Citas de hash de informes | `c39a30f3…`, `94dd7a74…`, `0f7a5a8a…` | Los tres hashes reproducidos (2.12) | **PASS** |
| ADR-0014 §5 (UI, informe y checklist) | Chip «Aprox.», `caution` del pack visible y no descartable en ficha de pieza, paso y catálogo; export y checklist con chip, cautela y etiqueta «referencia orientativa»; `buildSpecTrace` con el bloque; en modo examen se ven pero no puntúan ni validan | Chip, cautela, anexo de export y checklist implementados y probados; la cautela del panel de catálogo está **colapsada por defecto** (P2-05); **no existe modo examen** en la UI (`apps/desktop/README.md:187`), por lo que esa cláusula no es verificable | **PARTIAL** (P2-05 + no verificado) |

## 6. UI de aproximaciones (ADR-0014 §5): verificación

### 6.1 Lo que está implementado y es correcto

- **Export (`apps/desktop/src/report-export.ts`):** `ApproximationTrace` y `ApproximationChecklistLine`; el anexo «Aproximaciones de identificación (Aprox.)» incluye alcance, `basis`, `caution`, `declared_on`, `declared_by`, quién la referencia y las fuentes; la sección de checklist marca cada línea como **«Referencia orientativa»** con `is_purchase_instruction: false` y el aviso de taller real; en `buildSpecTrace` las claves `approximate` y `approximation` solo aparecen si la spec declara el bloque; las claves JSON `approximations` y `approximation_checklist_reference` solo se emiten si hay alguna. La checklist de sesión (`report.checklist`) no se altera: las aproximaciones **no** se convierten en tareas.
- **UI (`apps/desktop/public/app.js`):** chip con icono, texto visible «Aprox.», texto para lector de pantalla («Aproximación no verificada: …») y atributo `title` con el aviso (`:265-271`); bloque de cautela con rol `note`, la `caution` del pack (o un texto de aviso si falta) y el aviso de taller real (`:273-280`); panel de catálogo (`:342-380`) que también lista las aproximaciones del catálogo sin pieza asociada; chip en la lista de specs (`:901-925`); bloque en el detalle del paso para las piezas cuyo `visual_bindings.schematic_2d.node_id` coincide con el del paso (`:403-406`, `:1318-1324`), explícitamente como proyección visual y no como regla del procedimiento.
- **Accesibilidad:** el estado no depende solo del color (borde discontinuo, icono y texto en `styles.css:341-345`); texto solo para lectores de pantalla en `.visually-hidden`.
- **Pruebas:** `api.test.ts` (h) la aproximación de catálogo no bloquea la sesión y llega al plan con su cautela; (h2) el export marca «Aprox.», cautela, base, fecha y origen, y la checklist como referencia orientativa; (h3) sin aproximaciones (pack BRZ real) el export no añade anexo ni claves nuevas; (h4) una aproximación sin pieza asociada llega al anexo y a la checklist. `ui-smoke.test.ts`: chip, cautela «no descartable» y bloque del paso con pieza aproximada; panel oculto y sin chip con el BRZ real; aproximación solo de catálogo listada con chip y cautela. Las 42 pruebas de UI pasan (2.3).
- **No se relaja nada de seguridad:** las aproximaciones siguen fuera de `resolveSpecRef`; el motor responde `E-SPEC-APPROX` ante un bundle manipulado y el compilador `E-APPROX-CONTEXT` ante cualquier `@spec` de paso, medición, `final_checks` o `lift.support_points.*` (2.16).

### 6.2 Desviación: la cautela del panel de catálogo no es visible por defecto (P2-05)

- **Condición que lo dispara:** cualquier sesión cuyo pack declare aproximaciones de identificación, en particular un pack sin piezas asociadas (caso del GT86: 4 aproximaciones, 0 piezas), donde el panel es el único lugar donde aparecen.
- **Impacto observado:** el panel es un elemento `details` con identificador `approximations-panel`, clase `panel` y atributo `hidden`, **sin atributo `open`** (`public/index.html:77-82`), y `renderApproximations` solo quita `hidden` (`app.js:376-378`); por tanto, cuando hay aproximaciones el panel se muestra **plegado** y el chip, la cautela del pack y el aviso de taller real quedan ocultos hasta que la persona usuaria despliega el `summary`. El comentario del código («El aviso es visible y no descartable: no hay ningún control para ocultarlo») y el texto de la página («El aviso no se puede descartar») son inexactos: el `summary` es un control que oculta el contenido. El aviso de la cabecera del panel («Aproximaciones de identificación (Aprox.)») sí queda visible, y el bloque del paso sí es visible cuando la pieza está asociada al nodo 2D del paso.
- **Evidencia reproducible:** `apps/desktop/public/index.html:77-82`; `apps/desktop/public/app.js:342-380`; `apps/desktop/test/ui-smoke.test.ts:577-612` (la prueba comprueba que el panel no está oculto y que **dentro del bloque de cautela** no hay `button` ni `summary`, pero no comprueba el estado de plegado del panel ni la ausencia de un `summary` ancestro).
- **Severidad:** P2 (requisito de ADR-0014 §5 «visible y no descartable» no plenamente cumplido y prueba que no lo cubre). No hay exposición hoy: el pack GT86 no puede abrir sesión (`draft`, `executable: false`, 0 procedimientos) y el BRZ no declara aproximaciones. **Corrección sugerida:** panel abierto por defecto o contenedor no plegable, y prueba que verifique el estado abierto (o la ausencia de `summary` ancestro).

### 6.3 Regresión en el BRZ

- Con el pack BRZ real, el export no añade anexo ni claves nuevas y la UI no pinta ningún chip (pruebas h3 y «sin aproximaciones … el panel queda oculto», en verde). La afirmación de `apps/desktop/README.md:101` de que el Markdown y el JSON exportados del BRZ son idénticos byte a byte a los de antes del cambio es **coherente por construcción** (claves y secciones condicionales) y está respaldada por la prueba h3, pero **no es verificable por QA** sin una copia base del export anterior.

### 6.4 Dictamen sobre el matiz de S-04 (ADR-0014 P-1)

- **Dictamen: favorable, con condición de redacción.** El matiz («la presencia de aproximaciones de identificación no impide por sí sola que un pack pase a `validated` / `executable: true`») es aceptable porque no abre ninguna vía por la que un dato no verificado respalde una decisión de seguridad: (a) las aproximaciones solo pueden figurar en `parts[].spec_refs` y `consumables[].spec_refs`; (b) cualquier `@spec` de paso, medición, `final_checks` o `lift.support_points.*` sobre una aproximación es **error siempre** (`E-APPROX-CONTEXT`) y, en sesión, `E-SPEC-APPROX` se comprueba antes del estado de verificación; (c) `E-SPEC-UNVERIFIED` y `E-SPEC-COND` no se relajan; (d) sigue impidiendo la promoción cualquier spec no `verified` usada en pasos ejecutables, cualquier dato de seguridad sin verificar y cualquier `blocked_by` no vacío (2.9); (e) la promoción exige además veredicto separado de QA.
- **Condición:** `docs/07-calidad-seguridad-legal.md` §3 debe recoger el matiz de forma explícita en la fila S-04 (y en S-01 la excepción acotada de identificación). Hoy el matiz está en la nueva §7 del mismo documento (`docs/07:122-126`) y en `AGENTS.md` reglas 1, 2 y 7, pero la fila S-04 no se ha enmendado.

## 7. Visor 3D y demo corregida

- **Orden de resolución del DOM (corregido):** `packages/viewer-3d/demo/demo.js:12-48` resuelve y valida los 14 elementos requeridos **antes** de crear el visor, con mensaje claro si falta alguno, y mantiene la variable del visor a nulo hasta que `createViewer3D` devuelve, de modo que los callbacks síncronos de la construcción no consultan un visor inexistente. Evita el `TypeError` de primer pintado que motivó la corrección.
- **Redirección de la raíz (corregida):** `packages/viewer-3d/tools/serve.ts:41-58,90-98` sirve `/demo/index.html` para `/`, `/demo` y `/demo/`, y redirige con 302 a `/demo/index.html` conservando la query (los enlaces directos con `zona` y `modo` siguen valiendo).
- **Sin regresiones ni reglas de dominio:** en `npm test` pasan las pruebas del visor, incluidas «los módulos del visor no importan el núcleo, el compilador ni Three.js, ni usan red», «el visor no contiene vocabulario de reglas de dominio», «los ficheros del visor usan LF y UTF-8 sin BOM», «el bundle versionado coincide con el que genera tools/build-bundle.ts», «la escena procedural es determinista», «los marcadores de lubricación … no llevan valores técnicos», «los textos de la escena no contienen datos técnicos ni reglas», «demo: los elementos del DOM se resuelven antes de crear el visor…», «demo: si falta un elemento del DOM, el arranque falla con un mensaje claro» y «servidor de la demo: la raíz redirige a /demo/index.html y los recursos de la página cargan».
- **Veredicto del área:** **PASS** en lo verificable por QA (código, pruebas, determinismo, ausencia de reglas de dominio y de valores técnicos). **No verificado por QA:** el render WebGL en un navegador real (lo verificó Mavis: canvas WebGL activo, sin errores de consola ni peticiones fallidas). El `README.md` del visor lo advierte («No sustituye a una verificación en navegador»).
- **Observación:** `packages/viewer-3d/README.md:157` sigue afirmando que «el pack GT86 está congelado y hoy no hay fuente que las acredite» (P3-06).

## 8. Sincronización documental

| Documento | Resto incoherente | Evidencia |
|---|---|---|
| `docs/00-resumen-ejecutivo.md` | La misma frase dice «reanudado el 2026-12-17» y termina con «El pack GT86 se conserva congelado»; `:49` cita el GT86 con `5908cc34…` y 1 aviso `E-UNIT`; `:101` dice «G0 reevaluado y en cierre» | `docs/00:3,49,101` |
| `README.md` | El bloque de estado termina con «El pack del GT86 está congelado e intacto (G0 real PARTIAL; 9 specs `verified` de OM18092S —S-012— y 8 `unverified`)»; `:38` cita GT86 `5908cc34…`, 0 errores/1 aviso; `:112` «G0 reevaluado y en cierre»; «Arquitectura: ADR-0001…ADR-0012» | `README.md:5,38,112` |
| `AGENTS.md` | Regla 9: «(ADR-0001…ADR-0012…)» cuando existen ADR-0013 y ADR-0014 (esta última cambia el contrato de forma aditiva). Exigido por ADR-0013 P-10 y ADR-0014 T-9 | `AGENTS.md:29` |
| `docs/03-arquitectura.md` | «el pack del Toyota GT86 se conserva congelado»; diagrama «GT86 congelado»; árbol «segundo pack, congelado (GT86 real, G0 PARTIAL)»; §13.7 «GT86 aparcado: se retoma solo si aparece el manual de servicio europeo aplicable» (falso: ya se localizó y el pack se reactivó). Exigido por ADR-0013 T7 | `docs/03:5,31,307,374` |
| `docs/05-agentes.md` | «mantener el pack GT86 congelado»; tabla «GT86 congelado»; decisión del 2026-12-16 «la cuenta figura sin suscripción: zona de pago bloqueada» (superada por la captura con suscripción activa). Exigido por ADR-0013 T7 y H-8 | `docs/05:21,78,116` |
| `docs/08-backlog-mvp.md` | Cabecera «el usuario decidió aparcar el GT86 2019 real (G0 PARTIAL, sin manual de servicio europeo)» y «El pack `toyota-gt86-zn6` se conserva congelado e intacto (G0 real PARTIAL; 9 specs `verified` … y 8 `unverified`)»; `:121` «GT86 (aparcado) … se retoma cuando aparezca el manual de servicio europeo aplicable»; `:140` misma afirmación de suscripción. Exigido por ADR-0013 T7 y H-8 | `docs/08:3,121,140` |
| `docs/fuentes.md` | «Las fuentes del pack `toyota-gt86-zn6` (congelado)»; bajo el encabezado «en reactivación (ADR-0013; G0 reevaluado 2026-12-17)» sigue «Pack aparcado a la espera del manual de servicio europeo aplicable»; «El pack GT86 sigue congelado»; y en «Próximas fuentes a localizar» el punto 1 sigue pidiendo el manual de servicio europeo aplicable «(pack congelado)» aunque el mismo archivo documenta en `:46-60` la biblioteca TechDoc y S-020 | `docs/fuentes.md:7,25,93,137` |
| `packages/viewer-3d/README.md` y `biblioteca-privada/GT86/README.md` | «el pack GT86 está congelado y hoy no hay fuente que las acredite»; «el pack GT86 está congelado: desunirlo requiere decisión/ADR y dictamen de QA» | `packages/viewer-3d/README.md:157`; `biblioteca-privada/GT86/README.md:26` |
| Pack GT86 (`README.md`, `pack.yaml`) | No registra el cierre de G0 ni el criterio de §6.1; sigue declarando «G0-GT86 queda PARTIAL solo por el criterio … (precisión de ADR-0013 §6 en tramitación)»; `quality.last_review_report` apunta al informe que este sustituye | `vehicle-packs/toyota-gt86-zn6/README.md:3,69`; `pack.yaml` (comentario de `quality`) |
| ADR-0013 y ADR-0014 | T1 «reabierta» y T9 «pendiente»; recuentos 220/220 y 42/42 (ahora 223/223 y 42/42); T-6 «pendiente según `c39a30f3…`» | `ADR-0013:156,164` y H-7; `ADR-0014` T-4, T-6 y «Verificaciones» |

**Documentos que sí están sincronizados (verificado):** `AGENTS.md` §1 y §2 (GT86 en reactivación, ADR-0013) y reglas 1, 2 y 7 (matiz de aproximaciones, ADR-0014); `docs/04-hoja-de-ruta.md` §8 (fila P2 «GT86 reanudado … criterio precisado en ADR-0013 §6.1») y Anexo (`:213-217`, con la nota de reactivación y el `pack_hash 843dd35a…`); `docs/06-documentacion-gt86.md` (`:3` actualización, `:56`, `:71`, `:137`, `:185` con la resolución del conflicto y la biblioteca); `docs/07-calidad-seguridad-legal.md` (nueva §7 de aproximaciones, contradicciones y cierre por vía del criterio); `docs/schemas/README.md` (`:69,132,145,158-160,186`); `.gitignore`; `biblioteca-privada/GT86/manifest.local.json` (estado y licencia).

## 9. Estado de los hallazgos del informe previo (`c39a30f3…`)

| Id previo | Estado en esta pasada |
|---|---|
| P2-01 (perfil y `engine_code` de gama) | **Vigente como condición residual** (no bloqueante para G0 por §6.1; obligatoria antes de `validated`). La parte (c) —afirmación «ya confirmado» en `pack.yaml`— está **corregida** |
| P2-02 (bloqueo declarado no implementado) | **Corregida en su redacción**; la condición de fondo (que el perfil sea exigible antes de `validated` / `executable: true`) sigue vigente y hoy se sostiene por `blocked_by` + esquema + veredicto separado |
| P2-03 (elevación sin spec de puntos de soporte) | **Vigente**; se añade P2-04 sobre el estado de revisión de las ilustraciones |
| P3-01 (`docs/06` desincronizado) | **Cerrada** (`docs/06:3,56,71,137,185`) |
| P3-02 (`AGENTS.md` y `docs/00` «congelado») | `AGENTS.md` **cerrada**; `docs/00:3` **reabierta** (P3-01 de este informe) |
| P3-03 (ADR-0013 desactualizada) | **Cerrada en lo sustantivo** (hash y recuentos actualizados); queda T1 y el recuento vigente (P3-09) |
| P3-04 (ADR-0014 T-5 y T-8) | **Cerrada** |
| P3-05 (`last_review_report`) | **Corregida** al informe `c39a30f3…`; debe pasar a este informe (P3-08) |
| P3-06 (p. 394 de OM18092S sin re-verificar) | **Vigente** (PDF no disponible) |
| P3-07 (fidelidad de los cuatro números de pieza) | **Vigente** (P3-11 de este informe) |
| P3-08 (T-6 sin implementar) | **Implementada**; sustituida por P2-05 (cautela del panel plegada por defecto) |
| P3-09 (`modifications: []` sin evidencia) | **Vigente** (P3-12 de este informe) |
| P3-10 (C-05 y C-06 en UI y checklist) | **Vigente** (depende de la vertical v0.2) |
| P3-11 (transmisión «6AT y 6MT») | **Vigente** (recogida en el pack) |

## 10. Hallazgos de esta pasada

### P0 — ninguno.

### P1 — ninguno.

### P2

**P2-01 · Condición residual: el código de motor de la unidad no está confirmado en el vehículo.**

- **Condición que lo dispara:** promover el pack a `validated` / `executable: true`, o cualquier sesión futura que resuelva specs por el token de motor.
- **Impacto observado:** las 18 specs `verified` resuelven hoy por `engine_code: FA20`, que procede de la identidad de gama (S-003; S-012) y no de la unidad (la ficha S-013 no muestra el código de motor). No hay riesgo activo: 0 pasos ejecutables y `executable: false`.
- **Evidencia reproducible:** `vehicle.yaml` → `unit_profile.engine_code` y su comentario; `pack.yaml` `blocked_by[3]` y `open_blockers[0]`; `engine.ts:104-109`.
- **Severidad:** P2, **no bloqueante para G0** por la precisión de §6.1 y **obligatoria antes de `validated` / `executable: true`**.

**P2-02 · Condición residual: el perfil incompleto debe seguir siendo exigible antes de la vertical ejecutable.**

- **Condición que lo dispara:** promover el pack a `validated` / `executable: true` con `unit_profile.status: incomplete`.
- **Impacto observado:** el pack ya no afirma un bloqueo automático que el motor no aplica (corrección verificada), pero el motor solo exige cuatro campos: una sesión podría abrirse con `trim`, `mileage_km`, `modifications`, `maintenance_history_available` u `obd_adapter` sin completar. Hoy la exigibilidad se sostiene por la entrada de perfil en `blocked_by` (el esquema v0.1 exige `blocked_by` vacío para `validated`) y por el veredicto separado de QA; si la entrada se retirara sin completar el perfil, nada lo impediría automáticamente.
- **Evidencia reproducible:** `engine.ts:104-109`, `:486-501`, `:840-845`; `packages/pack-compiler/src/util.ts:65-70`; `schema-v01.ts:275-291`; `pack.yaml` `blocked_by[3]`.
- **Severidad:** P2. Afecta a la puerta de la vertical ejecutable, no a G0.

**P2-03 · Condición residual: la elevación sigue sin spec verificada de puntos de soporte.**

- **Condición que lo dispara:** cualquier trabajo bajo el vehículo.
- **Impacto observado:** apoyar el vehículo en puntos equivocados es un riesgo grave de caída. No hay peligro activo: 0 procedimientos estructurados, `executable: false`, sin `states.yaml`, y el núcleo exige una spec verificada del namespace reservado para activar el estado protegido.
- **Evidencia reproducible:** `vehicle.yaml` `lift.rm2098_lift_precautions` (reserva: «no habilita ningún paso bajo el vehículo ni sustituye a la spec de puntos de soporte … que sigue ausente»); `pack.yaml` `blocked_by[0]`; `procedures/cambio-aceite-y-filtro.md:5,23,126`.
- **Severidad:** P2. **Condición:** no promover ningún paso bajo el vehículo hasta registrar las posiciones como candidatos con localizador, sin reproducirlas, y verificarlas con fuente aplicable.

**P2-04 · Contradicción sobre el estado de revisión de las ilustraciones de puntos de soporte (nuevo).**

- **Condición que lo dispara:** cualquier lector que consulte a la vez el manifiesto de la biblioteca, `docs/06` y el pack para decidir si las posiciones de gato y de soportes pueden registrarse.
- **Impacto observado:** `biblioteca-privada/GT86/manifest.local.json` declara `ilustraciones_revisadas_2026_12_17` con las cuatro figuras y una nota de contenido («Gato y soportes de seguridad; posiciones de gato y de apoyo en los bajos (D105260E01); elevador de brazo oscilante (D105083E02); plataforma con bloques (D105261E01)»), y `docs/06:85,137` afirma que fueron «revisadas visualmente el 2026-12-17»; el pack, en cambio, declara en seis sitios que las ilustraciones **no** están revisadas (`vehicle.yaml:519,525,532,577`; `sources.yaml:423-424,614`; `pack.yaml:59,104,134`; `README.md:67`; `procedures/cambio-aceite-y-filtro.md:5,17,40,67,126`), y la frase final de `procedures/cambio-aceite-y-filtro.md:137` («posiciones … revisadas en las ilustraciones … (sigue pendiente y bloquea el paso)») es ambigua. No se ha registrado ningún candidato y no existe spec en `lift.support_points.*`, de modo que **no hay dato peligroso**; el riesgo es de trazabilidad: un lector puede concluir que las posiciones ya están revisadas y disponibles, o que no lo están, según el documento que abra. Una revisión visual del Archivista no equivale a verificación de QA.
- **Evidencia reproducible:** `biblioteca-privada/GT86/manifest.local.json` (campo `ilustraciones_revisadas_2026_12_17`); `docs/06-documentacion-gt86.md:85,137`; `vehicle-packs/toyota-gt86-zn6/vehicle.yaml:519,525,532,577`; `pack.yaml:59,104,134`; `README.md:67`; `procedures/cambio-aceite-y-filtro.md:5,17,40,67,126,137`; existencia de los cuatro PNG en `biblioteca-privada/GT86/_assets/RM/` (D103831E01, D105260E01, D105083E02, D105261E01).
- **Severidad:** P2. No altera el veredicto de G0 (la elevación sigue bloqueada y documentada) y debe resolverse antes de registrar candidatos: o se corrige el manifiesto y `docs/06`, o se actualiza el pack y se registran los candidatos `unverified` con localizador de ilustración sin reproducirlas (ADR-0013 P-5), con dictamen de QA para cualquier promoción.

**P2-05 · La cautela de aproximaciones del panel de catálogo no es visible por defecto (nuevo).**

- **Condición que lo dispara:** cualquier sesión con aproximaciones de identificación, en particular con aproximaciones sin pieza asociada (caso del GT86).
- **Impacto observado:** el panel es un `details` sin `open` y `renderApproximations` solo quita `hidden`, de modo que chip, cautela del pack y aviso de taller real quedan ocultos hasta que la persona usuaria despliega el `summary`; el comentario del código y el texto de la página («El aviso no se puede descartar») son inexactos y la prueba solo comprueba que no hay controles **dentro** del bloque de cautela. El bloque del paso sí es visible cuando la pieza está asociada al nodo 2D del paso, y la cabecera del panel anuncia que existen aproximaciones.
- **Evidencia reproducible:** `apps/desktop/public/index.html:77-82`; `apps/desktop/public/app.js:342-380`; `apps/desktop/test/ui-smoke.test.ts:577-612`.
- **Severidad:** P2. Sin exposición hoy (el GT86 no puede abrir sesión; el BRZ no declara aproximaciones).

### P3

**P3-01 · `docs/00-resumen-ejecutivo.md` se contradice y cita estado obsoleto del GT86.** Condición: lectura del resumen ejecutivo tras ADR-0013. Impacto: la frase de estado dice a la vez «reanudado el 2026-12-17» y «El pack GT86 se conserva congelado»; `:49` cita `5908cc34…` con 1 aviso `E-UNIT` y `:101` «G0 reevaluado y en cierre». Evidencia: `docs/00-resumen-ejecutivo.md:3,49,101`. Severidad: P3 (propietario Mavis).

**P3-02 · `README.md` mantiene la afirmación de pack congelado y datos obsoletos del GT86.** Condición: lectura del README raíz. Impacto: el bloque de estado termina con «El pack del GT86 está congelado e intacto (G0 real PARTIAL; 9 specs `verified` … y 8 `unverified`)»; `:38` cita `5908cc34…` con 0 errores/1 aviso; `:112` «G0 reevaluado y en cierre»; «Arquitectura: ADR-0001…ADR-0012». Evidencia: `README.md:5,38,112`. Severidad: P3 (Mavis).

**P3-03 · `AGENTS.md` regla 9 desactualizada.** Condición: usar la regla 9 como inventario de ADRs. Impacto: cita «ADR-0001…ADR-0012» cuando existen ADR-0013 (reactivación) y ADR-0014 (cambio aditivo del contrato); ADR-0013 P-10 y ADR-0014 T-9 exigen actualizarla. Evidencia: `AGENTS.md:29`. Severidad: P3 (Mavis).

**P3-04 · `docs/03`, `docs/05` y `docs/08` siguen describiendo el GT86 como congelado o aparcado, con afirmaciones ya falsas.** Condición: lectura de la arquitectura, del equipo de agentes y del backlog. Impacto: `docs/03:374` («se retoma solo si aparece el manual de servicio europeo aplicable») es falso; `docs/05:116` y `docs/08:140` («la cuenta figura sin suscripción: zona de pago bloqueada») están superados por la captura con suscripción activa; `docs/08:3` repite el estado y los recuentos antiguos. ADR-0013 T7 los incluye. Evidencia: `docs/03-arquitectura.md:5,31,307,374`; `docs/05-agentes.md:21,78,116`; `docs/08-backlog-mvp.md:3,121,140`. Severidad: P3 (Mavis).

**P3-05 · `docs/fuentes.md` mezcla el estado reactivado con restos de «congelado/aparcado» y una petición ya resuelta.** Condición: usar el registro de fuentes como estado del GT86. Impacto: bajo el encabezado «en reactivación (ADR-0013; G0 reevaluado 2026-12-17)» sigue «Pack aparcado a la espera del manual de servicio europeo aplicable»; `:7` y `:93` repiten «congelado»; y en «Próximas fuentes a localizar» el punto 1 sigue pidiendo el manual de servicio europeo aplicable aunque `:46-60` documenta la biblioteca TechDoc y S-020. Evidencia: `docs/fuentes.md:7,25,93,137`. Severidad: P3 (Mavis y Archivista).

**P3-06 · READMEs de `packages/viewer-3d` y de la biblioteca con el pack «congelado».** Condición: lectura de esos README. Impacto: afirmaciones obsoletas sobre el estado del pack y sobre la ausencia de fuente para las posiciones de los marcadores. Evidencia: `packages/viewer-3d/README.md:157`; `biblioteca-privada/GT86/README.md:26`. Severidad: P3 (Diseñador de Taller 3D y Archivista).

**P3-07 · El pack no registra el cierre de G0-GT86 ni el criterio de §6.1 (ADR-0013 T9 pendiente).** Condición: trazabilidad del cierre desde el propio entregable. Impacto: `README.md` del pack y el comentario de `quality` en `pack.yaml` siguen declarando «G0-GT86 PARTIAL solo por el criterio … (precisión de ADR-0013 §6 en tramitación)»; el cierre vive solo en la ADR. Evidencia: `vehicle-packs/toyota-gt86-zn6/README.md:3,69`; `pack.yaml` (comentario de `quality`); `ADR-0013:164` (T9 «Pendiente»). Severidad: P3 (Archivista).

**P3-08 · `quality.last_review_report` debe pasar a este informe.** Condición: trazabilidad de la revisión vigente. Impacto: el pack declara como revisión vigente el informe `c39a30f3…`, que este sustituye. Evidencia: bundle `manifest.quality.last_review_report`. Severidad: P3 (Archivista).

**P3-09 · ADR-0013 y ADR-0014 con tareas y recuentos por cerrar.** Condición: usar las tablas de tareas como estado. Impacto: T1 «reabierta» pese a que el hash vigente es `843dd35a…`; H-7 y las «Verificaciones» citan 220/220 y 42/42 (ahora 223/223 y 42/42); T-6 sigue «pendiente según `c39a30f3…`» y T9 «pendiente». Evidencia: `ADR-0013:17,19,156,164`; `ADR-0014` T-4, T-6 y «Verificaciones». Severidad: P3 (Arquitecto y Mavis).

**P3-10 · El matiz de S-04 no está recogido en la fila S-04 de `docs/07`.** Condición: aplicar S-04 a un pack con aproximaciones. Impacto: la nueva §7 de `docs/07` y `AGENTS.md` describen el régimen, pero la tabla de invariantes (§3) no lo menciona; ADR-0014 lo lista como documentación a sincronizar. Evidencia: `docs/07-calidad-seguridad-legal.md:33` (S-04) y `:122-126` (§7); `ADR-0014` «Documentación a sincronizar». Severidad: P3 (Mavis).

**P3-11 · Fidelidad de los cuatro números de pieza OEM no verificada contra el catálogo aplicable.** Condición: comprar o instalar la pieza. Impacto: podría comprarse una pieza incorrecta si el número de la familia 2012–2015 6MT no coincide con el de la unidad 2019 6AT; la cautela «no usar en el taller real» está declarada en las cuatro specs, en el README y en el procedimiento. Evidencia: `vehicle.yaml` (bloques `approximation` con `applies_to_unit: false` y `source_refs: [S-010]`); el PDF de S-010 no está en el workspace. Severidad: P3.

**P3-12 · `modifications: []` declarado sin evidencia.** Condición: que la unidad tenga alguna modificación relevante. Impacto: el perfil afirma implícitamente «sin modificaciones» mientras `pending` pide «confirmar que no invalidan el procedimiento». Evidencia: `vehicle.yaml` `unit_profile.modifications` y entrada de `pending`. Severidad: P3.

**P3-13 · Coincidencia de identificador de figura entre packs (precaución de trazabilidad).** Condición: registrar en el futuro candidatos de puntos de soporte del GT86. Impacto: la figura `D105260E01` del tema RM1000000011BNH (RM2098-ES, pack GT86) coincide en identificador con la figura `D105260E01` de XF8S (RM2760U, EE. UU.) que sostiene la convalidación acotada del pack BRZ (ADR-0010; S-017). La convalidación es local al pack BRZ y a una fuente no oficial estadounidense: no puede transferirse ni citarse en el GT86 (ADR-0013 R-4; regla de IDs locales). Evidencia: `biblioteca-privada/GT86/manifest.local.json`; `docs/fuentes.md:60` y fila S-017; `docs/07` (excepción ADR-0010). Severidad: P3, sin efecto actual (no existe spec en `lift.support_points.*` en el GT86).

**P3-14 · Afirmación de comportamiento del simulador en el README del pack aún no verificable.** Condición: lectura de la sección «Resolución de la contradicción freno/palanca». Impacto: «Qué hace el simulador: … cualquier paso de elevación o bajo el vehículo se bloquea con un aviso que cita esta decisión; no existe ningún modo que permita elevar con el freno suelto o en N» describe un gate que hoy no existe porque el pack no tiene pasos ni estados; es una promesa normativa que deberá verificarse cuando exista la vertical. Evidencia: `vehicle-packs/toyota-gt86-zn6/README.md` (sección «Resolución de la contradicción freno/palanca (2026-12-17)»); `procedures/cambio-aceite-y-filtro.md:23` (gate S-02 «borrador, pendiente de implementación»). Severidad: P3, con condición para la puerta de la vertical.

## 11. Veredicto por área y veredicto final

| # | Área | Veredicto | Motivo |
|---|---|---|---|
| 1 | Enmienda ADR-0013 §6.1 y criterios de la puerta | **PASS** | Los cinco criterios de §6 se cumplen con la precisión de §6.1; la enmienda no relaja ninguna regla del motor ni del compilador y deja el perfil exigible antes de `validated` por `blocked_by` + esquema + veredicto separado |
| 2 | Correcciones del pack (P2-01, P2-02, P3-05) y ausencia de cambios sustantivos | **PASS** | Correcciones verificadas; specs, S-014/S-020, aproximaciones y BRZ intactos; límite de método declarado (contraste, no byte a byte) |
| 3 | ADR-0013 y ADR-0014 frente al estado real | **PARTIAL** | Citas y hashes correctos; T1, T9, T-6 y recuentos por cerrar (P3-07, P3-08, P3-09); matiz de S-04 dictaminado favorable con condición de redacción (P3-10) |
| 4 | UI de aproximaciones (ADR-0014 §5) | **PARTIAL** | Chip, cautela, anexo de export, checklist como referencia orientativa y pruebas correctos; la cautela del panel de catálogo está plegada por defecto (P2-05); modo examen no verificable |
| 5 | Visor 3D y demo corregida | **PASS** (código, pruebas y determinismo) | Orden de resolución del DOM y redirección de la raíz corregidos y cubiertos por pruebas; sin reglas de dominio ni valores técnicos; render en navegador real no verificado por QA |
| 6 | Sincronización documental | **PARTIAL** | P3-01…P3-07; sin efecto sobre el pack ni sobre la simulación |
| 7 | Reproducción, determinismo, privacidad, licencia y aislamiento | **PASS** | 223/223, 42/42, `validate:packs` 0/0 en ambos packs, `pack_hash` estable, 0 patrones de VIN, `.gitignore` y manifiesto correctos, BRZ intacto |
| 8 | **G0-GT86** | **PASS (CERRADO)** | 0 P0 · 0 P1 · 5 P2 · 14 P3 |

### Veredicto final de G0-GT86

**G0-GT86: CERRADO (PASS), con las condiciones residuales P2-01, P2-02 y P2-03 y con los nuevos P2-04 y P2-05, más los P3 de esta pasada.** No procede FAIL ni PARTIAL.

- **Por qué puede declararse cerrado:** con la precisión de §6.1, los cinco criterios de la puerta se cumplen (3.2); la enmienda no debilita ninguna propiedad verificable del contrato y el pack sigue `draft`, no ejecutable, con 0 pasos y con el perfil pendiente registrado como bloqueo de promoción (3.3); las correcciones del pack son correctas y no hay cambios sustantivos (4); la reproducción de pruebas, validación, determinismo, privacidad y aislamiento es PASS (2).
- **Qué no habilita el cierre:** no declara `verified` ningún dato nuevo, no cambia `status: draft` ni `executable: false`, no habilita ningún paso, no rehabilita fuentes no oficiales y no altera el pack BRZ.
- **`validated` / `executable: true` requiere veredicto separado de QA.** Este informe **no** lo emite. Antes de esa puerta deben cumplirse, además de la migración a v0.2 y del procedimiento estructurado con su asset 2D original: perfil de unidad completo con confirmación del código de motor en placa (P2-01), regla que haga exigible el perfil o retirada de la entrada de `blocked_by` solo con el perfil completo (P2-02), candidatos de puntos de soporte registrados y verificados (P2-03, P2-04), chip y cautela visibles por defecto (P2-05) y las condiciones de UI y checklist de C-05 y C-06.
- **Condición de cierre (trazabilidad):** el Archivista debe registrar en el pack el cierre de G0-GT86 con el criterio de §6.1 y apuntar `quality.last_review_report` a este informe (P3-07, P3-08; ADR-0013 T9). Mientras no se haga, el pack sigue declarando G0 PARTIAL y la trazabilidad del cierre vive solo en la ADR.

## 12. Condiciones residuales y condiciones para las puertas siguientes

| Id | Condición | Puerta a la que aplica |
|---|---|---|
| P2-01 | Confirmar el código de motor en la etiqueta o placa de la unidad (sin VIN en el repositorio) | `validated` / `executable: true` |
| P2-02 | Mantener exigible el perfil completo antes de `validated` (entrada de `blocked_by` o regla equivalente) y no retirarla sin completar el perfil | `validated` / `executable: true` |
| P2-03 | No promover ningún paso bajo el vehículo hasta que exista una spec `verified` en `lift.support_points.*` | Vertical ejecutable |
| P2-04 | Resolver la contradicción sobre el estado de revisión de las ilustraciones y registrar los candidatos con localizador, sin reproducirlas, con dictamen de QA para promover | Vertical ejecutable (y trazabilidad de P2-03) |
| P2-05 | Hacer visible por defecto la cautela de aproximaciones del panel de catálogo y cubrirlo con prueba | UI de aproximaciones y vertical ejecutable |
| P3-07, P3-08 | Registrar el cierre en el pack y actualizar `quality.last_review_report` a este informe | Trazabilidad del cierre de G0 (inmediato) |
| P3-01…P3-06, P3-09, P3-10 | Sincronización documental y cierre de tareas de las ADRs | Antes de la siguiente puerta |
| P3-11, P3-12, P3-13, P3-14 | Fidelidad de piezas, modificaciones de la unidad, precaución de identificadores de figura y verificación del gate de freno/palanca | Vertical ejecutable |

## 13. No verificado y qué se necesita

| # | Qué no se ha verificado | Qué se necesita |
|---|---|---|
| 1 | El contenido de las cuatro ilustraciones de puntos de soporte (D103831E01, D105260E01, D105083E02, D105261E01) y la revisión visual del 2026-12-17 que declaran el manifiesto y `docs/06` | Revisión de las imágenes por QA y registro de candidatos con localizador; hasta entonces, sin spec en `lift.support_points.*` |
| 2 | La intactitud byte a byte de las 9 specs de S-012 y de `lift.jack_precondition` respecto a la versión anterior a la pasada de las 08:34 | Una copia base o control de versiones; hoy solo hay contraste de valores con los informes previos |
| 3 | El texto literal de OM18092S p. 394 | El PDF de OM18092S en el workspace |
| 4 | Los cuatro números de pieza y sus páginas/PNC frente al catálogo aplicable (S-010 y EPC/FRT 2019 6AT) | El PDF de S-010 o captura de las pp. 334, 363 y 364, y/o el catálogo EPC oficial por VIN |
| 5 | El código de motor de la unidad | Confirmación en etiqueta o placa sin VIN |
| 6 | La fecha de producción 9-ene-2019 y la regla de aplicabilidad por variante del RM | Confirmación del propietario o captura de la ficha/placa sin VIN; introducción completa de la publicación u otra documentación oficial |
| 7 | Plan de mantenimiento e intervalo (S-005) y recordatorio de mantenimiento | Edición aplicable del plan y confirmación de si la unidad tiene recordatorio y cómo se reinicia |
| 8 | El render WebGL de la demo del visor 3D en un navegador real y el comportamiento visual del panel de aproximaciones | Verificación en navegador por QA (Mavis verificó la demo; el plegado del panel se ha deducido del HTML y del código) |
| 9 | La identidad byte a byte del export del BRZ antes y después del cambio de aproximaciones (`apps/desktop/README.md:101`) | Una copia base del export anterior; hoy solo hay coherencia estructural y la prueba h3 |
| 10 | El comportamiento en modo examen de las aproximaciones (ADR-0014 §5, última frase) | No existe modo examen en la UI (`apps/desktop/README.md:187`); verificable cuando se implemente |
| 11 | La validación 3D del compilador (`--3d`) y la compilación de artefactos del GT86 fuera de esta pasada | Fuera del alcance de este encargo (los artefactos `--out` se generaron en temporal solo para el inventario) |
| 12 | El contenido de NCF, EWD, BRM, SDS-ES y de los boletines (194 PDF sin descargar) | Revisión específica cuando se solicite; nada se ha extraído al pack |

## 14. Anexo · referencias de evidencia

- **Pack GT86 (hashes de esta pasada, sin BOM y con EOL LF):** `pack.yaml` `762990e9cbdad6b6492e77ec440a3548f4c4b4472009fdf2bbb6aea3062c1048` · `vehicle.yaml` `079c1306ad951865ca125d321b9963cb5382aa5fd81f446c1ddea7b8a421f13a` · `sources.yaml` `51d282dc9e790b87d32117b8a883948f4c410386bafd2f13d9c358a8058bc8b5` · `README.md` `2c633455615532246922c86dfb6f6a392a952ef19da21eabcfbc8711cd4d3f4a` · `procedures/cambio-aceite-y-filtro.md` `14dea4b741387682ff88b8b2a6796f6300e11f18790f08afabb3e5c452fd6c74` · `procedures/_plantilla.md` `9d6e53842d1122d491f282bf5952437f4ca8c5fd96a9b849f8fe34a578c0e956` · `diagnostics/p0301-fallo-encendido.md` `7da857b935e2601e4d78ec2a40d978a56d2f4ea0a2d8cd942cb93f0ff8b79623` · `diagnostics/_plantilla.md` `6f0931da79a435e42a9a2ee968aa5d3d8bea5bf1b398818d444edede3986ae52`.
- **Hashes de pack:** GT86 `843dd35acb6ba1ae80b33e4f5690e3b09deba7d7cb936ebbc0b5223372676c77` (reproducido en dos compilaciones independientes) · BRZ `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190` (sin cambios).
- **Informes y ADRs (hashes de esta pasada):** informe previo `c39a30f3972ec2c8ec2e8950ffe3351fe984cd8ac3f4cf2abd68369808a6961e` · reevaluación `94dd7a74bd640ed3eb51b9bd9aaf9bc427f69daf7da35c27deb50f2b2c3486aa` · dictamen de resolución `0f7a5a8a7d3c715554dbe34343c6d0a822b10a30c1615243732fc62ad8193974` · `ADR-0013` `d6b6bf58a83751a92d04b55f1cd870d3577906abcb63d49a283541b8d4ca5fd0` · `ADR-0014` `97ffa3dec437debd151bff2fd2c28b271d2694f5caba263cd46f6f307a85f42f`.
- **Núcleo y esquema:** `packages/sim-core/src/engine.ts:104-109` (campos críticos del perfil), `:486-501` (resolución de specs), `:840-845` (bloqueo de `start_session`); `packages/pack-compiler/src/util.ts:65-70` y `semantics.ts:263-266` (aviso `E-UNIT` solo por campos críticos); `packages/pack-compiler/src/schema-v01.ts:240-291` (`blocked_by` vacío para `validated`); pruebas `packages/sim-core/test/security.test.ts:227-232` y `packages/pack-compiler/test/validation.test.ts:168-178`.
- **UI de aproximaciones:** `apps/desktop/src/report-export.ts` (tipos, `buildApproximations`, `buildApproximationChecklist`, anexo y claves condicionales); `apps/desktop/public/app.js:250-380,901-925,1318-1324`; `apps/desktop/public/index.html:77-82`; `apps/desktop/public/styles.css:328-345`; `apps/desktop/test/api.test.ts:623-791`; `apps/desktop/test/ui-smoke.test.ts:540-680`.
- **Visor 3D:** `packages/viewer-3d/demo/demo.js:12-48`; `packages/viewer-3d/tools/serve.ts:41-58,90-98`; `packages/viewer-3d/test/demo.test.ts:138-260`; `packages/viewer-3d/README.md:30,148,157,188`.
- **Documentos:** `AGENTS.md:9,16,21,22,27,29`; `README.md:5,38,112`; `docs/00-resumen-ejecutivo.md:3,33,44,46,48,49,53,65,101`; `docs/03-arquitectura.md:5,31,307,374`; `docs/04-hoja-de-ruta.md:163,184,213-217`; `docs/05-agentes.md:21,78,116`; `docs/06-documentacion-gt86.md:3,56,71,85,137,185`; `docs/07-calidad-seguridad-legal.md:33,45-53,122-126`; `docs/08-backlog-mvp.md:3,121,140`; `docs/fuentes.md:7,25,44,46,50,52,53,60,69,93,137`; `docs/schemas/README.md:69,132,145,158-160,186`; `.gitignore`; `biblioteca-privada/GT86/manifest.local.json`; `biblioteca-privada/GT86/README.md:26`.
- **Reproducido en esta pasada:** `npm test` 223/223 · `npm run test:ui` 42/42 · `npm run validate:packs` exit 0 (BRZ 0/0; GT86 0 errores / 0 avisos) · `pack_hash` del GT86 estable en dos compilaciones · barrido de patrones con forma de VIN: 0 coincidencias · 6 722 archivos en `biblioteca-privada/GT86/_assets` · los cuatro PNG de puntos de soporte existen.
- **Temporales de verificación (fuera del workspace):** `C:/Users/usuario/AppData/Local/Temp/gt86-audit-20261217/` (artefactos `--out` de ambos packs, `inventory.mjs` y las cinco partes de este informe).
