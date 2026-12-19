# Re-auditoría QA — migración §9 del pack BRZ al contrato v0.2 y veredicto separado `validated` / `executable: true`

- **Informe:** `docs/reviews/2026-12-15-reauditoria-migracion-brz-v0-2-y-veredicto-validated.md`
- **Fecha:** 2026-12-15 (hora local 21:24 +01:00)
- **Emisor:** Verificador de Seguridad y Calidad — auditoría independiente; no edita el entregable (solo este informe en `docs/reviews/`).
- **Objeto auditado:** migración al contrato v0.2 (ADR-0012 §9) del pack `vehicle-packs/subaru-brz-zc6-2020`, ejecutada por el Archivista el 2026-12-15; nuevo `pack_hash dd740847fa514ee61b6a95257785728bb18a0413628c89c0267b1dca1af58102`; documentación sincronizada por Mavis (21:14–21:15 CET); ADR-0012 actualizada (`67900a15…`); y veredicto separado sobre `status: validated` / `executable: true`.
- **Referencias de contraste:** `AGENTS.md`, `docs/00-resumen-ejecutivo.md`, `docs/03-arquitectura.md`, `docs/04-hoja-de-ruta.md` §10, `docs/07-calidad-seguridad-legal.md`, ADR-0012, re-auditoría de la corrección (`aad2ad2149416c9725e4ed3e26f1ac1c055b5ce1601e0c778dc1e0089e9dd745`) y checklist §1.4 del dictamen previo (`8b1b53fc112078da36341187bd48320e0f4f0789319521211ffe82258af85a85`).
- **Veredicto de la migración §9:** **PASS** con observaciones P3 documentales no bloqueantes — **0 P0, 0 P1, 0 P2, 3 P3**. El nuevo `pack_hash dd740847…` se acepta.
- **Veredicto separado `status: validated` / `executable: true`:** **FAVORABLE**. Se **autoriza** la promoción controlada por el Archivista con las condiciones de §1.3. **No se ha promovido nada en este acto**; el pack sigue `draft` / `executable: false`.

## 1. Veredicto y decisión

### 1.1 Resumen por severidad

| Severidad | Nº | Hallazgos |
|---|---|---|
| P0 | 0 | — |
| P1 | 0 | — |
| P2 | 0 | — |
| P3 | 3 | P3-01: redacción histórica de `conditions.reservation` (d) de la spec textual `engine.oil.start_and_leak_check_preconditions`; P3-02: contradicción interna en README del pack §4.4 sobre `hints` conservados/actualizados; P3-03: `docs/fuentes.md` líneas 65 y 119 con estados obsoletos |

Observación heredada **O-06** (README de `packages/viewer-2d`, propiedad UX): sigue abierta y **no bloquea** (ver §1.2.3 y §4.4). No es un hallazgo de la migración.

**Dictamen de los P2-01/P2-02 previos:** con esta re-auditoría de la migración, el modelado de P2-01 (desactivación/bajada/retirada) y P2-02 (gate ejecutable «vehículo en el suelo») queda **verificado en el pack** (`draft`): activación en paso 2, `lower_vehicle` en paso 18, gates negativos en pasos 19–24 y `final_checks`, con ejecución completa y fail-closed comprobados. Desde este dictamen pueden declararse cerrados **en el pack**; no se declara por ello `validated` ni `executable: true`.

### 1.2 Respuestas expresas a los puntos 1–6

#### 1.2.1 Condiciones §1.3 (1–7) de la re-auditoría anterior

| # | Condición | Resultado | Evidencia principal |
|---|---|---|---|
| 1 | Alcance exacto de §9: etiquetas `@0.2` en `pack.yaml`, `vehicle.yaml`, `sources.yaml`, `states.yaml` (no `assets/licenses.yaml`); activación con valor en `place_jack_stands` conservando acción/target/tool/parámetro/4 precondiciones/`tool_required`/4 gates; paso 18 `lower_vehicle` con efecto `false`, mismos `support_points`, `tool_required`, 4 gates, estado protegido + auxiliares + `engine.oil_filler_cap_installed`, `safety_gate: true`, binding 2D; pasos 19–24 sin precondición protegida y con `safety_gate "vehicle.supported_on_jack_stands == false"`; `final_checks` con el mismo gate | **Cumplida** | Diff del bundle v0.1 base (`82876bce…`) frente al bundle v0.2 (`dd740847…`): 24 pasos, solo los cambios esperados; `procedures/cambio-aceite-y-filtro.yaml:74,105,118-119,508-543,566,595,621,651,676,701`; etiquetas en `pack.yaml:24`, `vehicle.yaml:23`, `sources.yaml:15`, `states.yaml:1`, `assets/licenses.yaml:1` |
| 2 | Textos y `hints` nuevos/actualizados solo con textos verificados; sin páginas, valores, piezas ni afirmaciones nuevas | **Cumplida** | Todos los números de página citados en el paso 18 (`S-012 p. 462`, `pp. 172-173, 182 y 453`, `S-011 p. 1179`, `S-012 p. 360`, `S-011 p. 1176`) ya existían en el bundle v0.1; ningún número de página nuevo en bundle, README ni guía; sin valores técnicos nuevos (N·m, L, SAE, API sin cambios de recuento; solo metadatos ADR-0012/migración). Los `hints` modificados (pasos 2, 19, 22, 24) y el nuevo paso 18 no introducen datos técnicos nuevos (ver §3.3) |
| 3 | Intactos: `states.yaml` (22 estados; solo etiqueta/nota), 24 specs, `parts`, `tools`, `consumables`, `assets` (incluida `licenses.yaml`); GT86 sin migrar; no declarar P2-01/P2-02 cerrados antes de esta re-auditoría | **Cumplida** | Arrays `states`, `specs`, `parts`, `tools`, `consumables`, `sources`, `diagnostics`, `unit_profile` y `persistent_notice` idénticos al bundle v0.1 autenticado (`82876bce…`); hashes de archivos intactos (`parts`, `tools`, `consumables`, SVG, `licenses.yaml`); GT86 `5908cc34…`, 0/1 `E-UNIT`, artefactos idénticos a la ejecución previa; el pack y los docs declaran «pendiente de re-auditoría» hasta este dictamen |
| 4 | Estado del pack: mantener `draft`/`executable: false`; no conceder `validated`/`executable: true` | **Cumplida** | Bundle real: `pack_status: draft`, procedimiento `draft`, manifiesto `status: draft`, `executable: false`; `pack.yaml` entrada del procedimiento `status: draft` / `executable: false`; `procedures/cambio-aceite-y-filtro.yaml:30 status: draft`; `validate:packs` informa `estado draft` |
| 5 | Verificación obligatoria antes de entregar: `validate:packs` exit 0 (BRZ VÁLIDO, 24 pasos, 0/0, `draft`, nuevo hash); `npm test` verde (124/124 o más); doble compilación `--out` idéntica byte a byte; bundle `draft` rechazado en `start_session` con `action_not_accepted` | **Cumplida** | Reproducido de forma independiente en §3.1–§3.4: 124/124; BRZ VÁLIDO 0/0 24 pasos `dd740847…` `draft`; GT86 0/1 `E-UNIT`; 5 artefactos idénticos entre mis dos compilaciones y frente a las del Archivista; sonda `draft`: `ActionRejected` `action_not_accepted`, sesión `ready`, protegido `false` |
| 6 | Registro del nuevo `pack_hash` y resumen de cambios en ADR-0012/pack; solicitar re-auditoría antes de promoción | **Cumplida** | `dd740847fa514ee61b6a95257785728bb18a0413628c89c0267b1dca1af58102` registrado en ADR-0012, README, AGENTS, docs 00/03/04/05/08, `docs/fuentes.md`, vista visual y pack (`README.md`, `pack.yaml`, `vehicle.yaml`); este informe es la re-auditoría solicitada |
| 7 | Límites de propiedad: migración solo en el pack; cambios documentales fuera del pack solo reflejan el estado real | **Cumplida** (con P3-03) | 7 archivos del pack modificados y 5 intactos (hashes §5); GT86 intacto; ADR-0012 actualizada por Arquitecto/Mavis y docs por Mavis; `docs/reviews/` existente intacto; desviaciones documentales P3-01/P3-02 (pack) y P3-03 (`docs/fuentes.md`) sin efecto funcional |

#### 1.2.2 Limitación conocida de la spec textual `engine.oil.start_and_leak_check_preconditions`

- **Hecho verificado:** la spec se conservó íntegra (el array `specs` completo y sus 24 elementos son idénticos al bundle v0.1); su `conditions.reservation` (d) mantiene el texto «…la spec textual no sustituye al gate ejecutable del motor: el gate de «vehículo en el suelo» queda pendiente del contrato v0.2 antes de G1 (P2-01/P2-02)» (`vehicle.yaml:746`; mismo texto en el bundle).
- **Hecho verificado:** esa cadena es solo metadato descriptivo de la spec; el motor no la evalúa para gates ni para aplicar efectos. El gate efectivo está en el procedimiento (`safety_gate "vehicle.supported_on_jack_stands == false"` en `procedures/cambio-aceite-y-filtro.yaml:74,566,595,621,651,676,701`) y en `sim-core` (prohibición incondicional de `start_engine` con el estado protegido activo y guardas de activación/desactivación; probado en §3.5).
- **Dictamen:** **aceptable como redacción histórica a efectos de esta re-auditoría y del veredicto**; **no condiciona** el veredicto favorable ni la autorización de promoción. Es, no obstante, una contradicción documental **P3-01**: un pack `validated` no debería conservar una frase que diga que el gate está pendiente. **Recomendación:** corregir solo esa frase en una edición controlada (preferentemente la propia edición de promoción, que ya cambia el `pack_hash`), sin tocar `value`, `status`, `source_refs`, `conditions.year/market/transmission/engine/applies_to_unit`, `tolerance` (ausente) ni el resto de specs; si no se corrige en la promoción, debe quedar registrada como P3 residual con edición posterior. Si se corrige, QA verificará en la revisión de cierre que solo cambió ese texto.

#### 1.2.3 O-05 y O-06

- **O-05: cerrada.** `docs/schemas/README.md:186` contiene el matiz `v0.1` corregido: «En v0.1, solo puede pasar a `true` … (a) pertenezca a un procedimiento `validated` y `executable: true`…» y «…mientras no sea `validated`/`executable: true` con veredicto separado de QA (y, en v0.1, mientras no se resuelva el contrato v0.2 o no se migre el pack), el gate S-02 sigue fail-closed en sesión». Ya no atribuye a v0.2 la exigencia de compilación de `validated`/`executable`.
- **O-06: sigue abierta y sigue siendo no bloqueante.** `packages/viewer-2d/README.md` (propiedad UX; hash `4e90a02bd1a2…`, mtime 19:40, no modificado en la sincronización de 21:14) sigue describiendo el estado T6: 23 pasos, `pack_hash 4b5036de…` (líneas 38–53), «pendiente de ADR v0.2» (p. ej. línea 451) y ausencia de gate negativo; también líneas 6, 42, 120, 202, 427, 470 y 606–607. No afecta al contrato, al pack ni al motor; debe actualizarse en la próxima sincronización de UX (junto con la UI 2D de G1). Su actualización no es condición para el veredicto de la migración ni para la promoción.

#### 1.2.4 Checklist §1.4 del dictamen previo

| Punto | Resultado | Evidencia |
|---|---|---|
| 1. Estado del pack y trazabilidad de fuentes | **Cumplido** | BRZ `@0.2` en los 4 documentos raíz; 24 pasos; 0/0; `pack_hash dd740847…` registrado; 22 estados, 24 specs (15 `verified` / 2 `unverified` / 0 `quarantine` / 7 `deprecated`), 7 fuentes, 9 partes, 5 herramientas, 1 consumible, 1 asset; `vehicle.supported_on_jack_stands` boolean/initial false/protected true; `lift.support_points.jack_stand_locations_s016` `verified`, aplicable a la unidad, respaldada por S-017 (no oficial, acotada); sin fuentes/specs/valores nuevos |
| 2. Procedimiento completo y textos contrastables | **Cumplido** | §3.3 y §3.4: activación (paso 2) y `lower_vehicle` (paso 18) con todos los campos; pasos 19–24 sin precondición protegida y con gate negativo; `final_checks` con gate negativo (9 checks); `start_engine` sin precondición protegida y con gate negativo; textos contrastados con S-011/S-012/spec textual/S-017, sin páginas ni valores nuevos; `status: validated`/`executable: true` no concedidos aún (se autorizan en §1.3) |
| 3. Compilación determinista | **Cumplido** | §3.2: 2 compilaciones propias `--out` + copia del Archivista idénticas byte a byte en los 5 artefactos; `pack.bundle.json` y `compile.report.json` `schema_version: "0.2"`; `assets.manifest.json` y `search.index.json` `"0.1"`; `pack.hash` = `compile.report.json` = `pack.bundle.json.pack_hash` = SHA-256 canónico recalculado (`dd740847…`) |
| 4. Ejecución real en `sim-core` con el bundle del pack | **Cumplido** | §3.4: sobre el bundle real compilado, en copia promovida en memoria (y en copia temporal promovida y recompilada): `createSession`/`start_session` aceptados; 24 pasos aceptados; `completed`; protegido `false` final; único cambio `from: true → to: false` en paso 18 (precedido solo por `false→true` en paso 2); 9 `final_checks` `passed`; replay determinista (mismo digest) |
| 5. Fail-closed en runtime con el pack real y mutaciones | **Cumplido** | §3.5: todos los casos exigidos: `start_engine` con protegido activo (con y sin gate negativo) → `E-SAFETY-GATE`; `lower_vehicle` con acción incorrecta / sin EPA de herramienta de seguridad / sin precondición protegida / `support_points` no coincidente / plan degradado a `draft` → `E-SAFETY-GATE`; gates negativos en pasos y `final_checks` → `safety_gate_failed`; check `state equals: false` en `final_checks` → `protected_precondition_failed`; `start_session` en `draft` → `action_not_accepted`; `schema_version` no soportada → `bundle_invalid`; propiedad extra → `E-STATE-TYPE`; reactivación `true→true` → `E-SAFETY-GATE` |
| 6. Compatibilidad GT86/v0.1 y ausencia de datos críticos nuevos sin fuente | **Cumplido** | GT86 sin cambios: `5908cc34…`, 0 errores / 1 aviso `E-UNIT` (`vehicle.yaml#/unit_profile/engine_code:47`); 5 artefactos GT86 idénticos a la ejecución previa; `docs/schemas/vehicle-pack.v0.1.schema.json` sin cambios (`3af4f926…`); `npm test` 124/124; `validate:packs` exit 0; sin especificaciones, fuentes, valores ni páginas nuevas sin respaldo; sin secretos nuevos |
| 7. Documentación y registro | **Cumplido con P3** | ADR-0012, docs 00/03/04/05/08, README, AGENTS, guía de esquemas y vista reflejan migración `draft`/`executable: false` y pendiente de QA; nuevo `pack_hash` registrado; P2-01/P2-02 no se declaran cerrados prematuramente; `docs/reviews/` existente intacto. Desviaciones P3-01/P3-02/P3-03; ingesta sigue pendiente de ADR propio |

#### 1.2.5 Veredicto separado y autorización de promoción

**La migración §9 y el nuevo `pack_hash dd740847fa514ee61b6a95257785728bb18a0413628c89c0267b1dca1af58102` son conformes al contrato v0.2 y a las condiciones autorizadas: PASS con observaciones P3 no bloqueantes.** El checklist §1.4 queda cumplido.

**Se autoriza al Archivista** a realizar la **promoción controlada** del pack `vehicle-packs/subaru-brz-zc6-2020` conforme a §1.3, con un **nuevo `pack_hash`**, sin que esta autorización alcance a código, esquemas, ADR, GT86, UI ni ingesta.

#### 1.2.6 Trazabilidad y documentación

- **ADR-0012:** `67900a15e277f7de120d88868bb36227b7228a099a266a81c87cf29698422231` (249 líneas, LF, sin BOM); registra el PASS de la re-auditoría anterior y la migración, sin la cita volátil `97f3ab4b…`; hashes estables correctos (`aad2ad21…`, `8b1b53fc…`, `edb13ffe…`, `6b89dd0c…`); estado «pendiente de re-auditoría de la migración y veredicto separado».
- **Documentos sincronizados:** hashes comprobados: `README.md 15acdaf82ed7…`, `AGENTS.md 62b138d0fd98…`, `docs/00 44e74a562bb2…`, `docs/03 d81d8dad4c8a…`, `docs/04 78fac1b65ee0…`, `docs/05 7de23c486461…`, `docs/08 b38da290b928…`, `visual/garage-twin-plan.html d668921e611b…`, `docs/schemas/README.md 057164411e58…`, `docs/fuentes.md 502016201902…`. Afirman el estado real (migración ejecutada, `draft`/`executable: false`, pendiente de re-auditoría y veredicto separado; 124/124; P2-01/P2-02 no cerrados aún en el pack) y registran `dd740847…`. No se encontraron afirmaciones prematuras de promoción.
- **Desviaciones documentales:** P3-01 (pack `vehicle.yaml:746`), P3-02 (pack `README.md:99-100`) y P3-03 (`docs/fuentes.md:65,119`), no bloqueantes (ver §4). `docs/reviews/` existente intacto (16 informes anteriores; mtime máximo 20:54:11, `aad2ad21…` coincide).

### 1.3 Condiciones de la promoción controlada autorizada

1. **Cambios obligatorios en `pack.yaml`:**
   - `status: validated` a nivel de pack.
   - En la entrada `maint.oil_and_filter` de `procedures[]`: `status: validated`, `executable: true`, `document: "procedures/cambio-aceite-y-filtro.yaml"` (el compilador exige que `document` apunte al Procedure estructurado cuando `executable: true`, `semantics.ts:589`) y `blocked_by: []` (el esquema `manifestProcedure` rechaza `validated`/`executable` con `blocked_by` no vacío; verificado en copia temporal).
   - Actualizar los textos de estado que quedarían falsos (`description`, `scope.stem`, `note`, `quality.source_policy`, `quality.open_blockers`): retirar «draft / pendiente de re-auditoría de la migración» y declarar P2-01/P2-02 modelados y cerrados en el pack tras este dictamen; **conservar** todas las cautelas honestas vigentes (R-1 y licencia externa de S-011, S-016/S-017 no oficiales sin redistribución, licencia de publicación del SVG pendiente, piezas OEM no disponibles, D-12/D-13 `unverified`, Brembo G2, revisión documental parcial, G0 real GT86 PARTIAL).
2. **Procedimiento `procedures/cambio-aceite-y-filtro.yaml`:** cambiar solo `status: validated` y los comentarios/`hints` que digan «draft / `executable: false` / pendiente de re-auditoría» para reflejar el nuevo estado. **No** modificar pasos, orden, títulos técnicos, `action_type`, `target`, `tool`, `parameters`, `preconditions`, `effects`, `checks`, `safety_gate`, `optional`, `visual_bindings`, `final_checks`, `tools`, `parts` ni `consumables`.
3. **Guía narrativa y README del pack:** actualizar encabezados, §4.4 y estado a `validated`/`executable: true`, con el nuevo `pack_hash` y referencia a este informe; corregir P3-02 (frase sobre `hints`) y, si se decide, P3-01.
4. **`vehicle.yaml`:** actualizar las entradas `pending` sobre migración/veredicto. Opcionalmente (recomendado, no bloqueante), corregir solo la frase histórica de `conditions.reservation` (d) de `engine.oil.start_and_leak_check_preconditions` (P3-01) para eliminar la contradicción; si se hace, mantener idénticos `value`, `label`, `unit`, `status`, `origin`, `source_refs`, `tolerance` (ausente) y `conditions.year/market/transmission/engine/applies_to_unit` y documentar la edición en README/ADR.
5. **Intactos:** `sources.yaml` (solo se admite actualizar comentario de estado si procede), `states.yaml`, `parts/parts.yaml`, `tools/tools.yaml`, `consumables/consumables.yaml`, `assets/lubrication-2d.svg`, `assets/licenses.yaml`, las 24 specs (salvo la edición editorial opcional de P3-01), los 22 estados, los 24 pasos y sus checks/efectos. `toyota-gt86-zn6`, código, esquemas, ADRs, tests y docs de Mavis no se tocan por el Archivista.
6. **Verificación obligatoria tras la promoción (Archivista):**
   - `npm run validate:packs` exit 0: BRZ **VÁLIDO**, `status: validated`, 0 errores / 0 avisos, 24 pasos, `schema_version: 0.2`, nuevo `pack_hash`; GT86 sin cambios (`5908cc34…`, 0/1 `E-UNIT`).
   - `npm test` en verde (124/124).
   - Doble compilación `--out` en directorios temporales externos al pack idéntica byte a byte (5 artefactos); `pack.bundle.json` con `status: "validated"`, procedimiento `status: "validated"` y manifiesto `executable: true`.
   - Ejecución real del bundle promovido en `sim-core` **sin modificar estado/status en memoria**: `start_session` aceptado, 24 pasos completados, `completed`, único cambio `from: true → to: false` del estado protegido en el paso 18 (más `false→true` en el paso 2), 9 `final_checks` superados y replay determinista.
   - Comprobar en runtime al menos: `start_session` ya no rechazado; `start_engine` con protegido activo bloquea `E-SAFETY-GATE`; degradación del plan a `draft` en `lower_vehicle` bloquea `E-SAFETY-GATE`; efecto con propiedad extra bloquea `E-STATE-TYPE`; reactivación `true→true` bloquea `E-SAFETY-GATE`.
   - Registrar el nuevo `pack_hash` en el pack (README/`pack.yaml`) y comunicarlo a Mavis/Arquitecto para ADR-0012 y docs.
7. **Verificación de cierre por QA antes de habilitar la sesión ejecutable de G1:** comprobará el diff limitado al alcance autorizado (ningún cambio en pasos/efectos/checks/specs/estados/partes/herramientas/consumibles/assets/GT86 salvo P3-01 autorizada), hashes, `validate:packs`, `npm test`, doble compilación, ejecución real del bundle promovido con replay y fail-closed, y registro del nuevo `pack_hash` en ADR/docs. Hasta ese cierre, la sesión ejecutable de G1 no debe abrirse.
8. **Condición documental paralela (Mavis; no bloquea esta autorización):** corregir P3-03 en `docs/fuentes.md` (líneas 65 y 119) y actualizar docs 00/03/04/05/08, README, AGENTS, vista y ADR-0012 con el nuevo estado/hash tras la promoción. O-06 (UX) sigue pendiente y no bloqueante.

## 2. Comprobaciones realizadas

1. **Lectura de reglas, contratos y antecedentes:** `AGENTS.md`, `docs/00`, `docs/03`, `docs/04` (§10), `docs/07`, ADR-0012 completa (249 líneas), ADR-0003 (hashes/estado), los dos informes previos de ADR-0012, README/AGENTS/docs 00/03/04/05/08, `docs/fuentes.md`, `docs/schemas/README.md` §7.3/§11, vista visual, `packages/viewer-2d/README.md` (O-06) y README del pack.
2. **Lectura del pack:** `pack.yaml`, `states.yaml`, `procedures/cambio-aceite-y-filtro.yaml` completo (711 líneas), procedimiento `.md` y `README.md` del pack; comparación de narrativa con copia previa a la migración en `%TEMP%/qa-adr0012-brz-migrated`.
3. **Hashes SHA-256 independientes:** documentos de referencia, 12 archivos del pack BRZ, archivos del pack GT86, `docs/reviews` existente, código/pruebas del núcleo (coinciden con la re-auditoría previa).
4. **Suite y validación:** `npm test`, `npm run test:compiler`, `npm run test:core`, `npm run test:integration`, `npm run validate:packs`.
5. **Compilación determinista propia:** dos compilaciones BRZ con `--out` en `%TEMP%/qa-mig-audit-out-a` y `-b`; una GT86 en `%TEMP%/qa-mig-audit-gt86`; comparación byte a byte con las copias del Archivista (`%TEMP%/gt-arch-mig-615c64c516/out-a`) y con artefactos previos (`%TEMP%/qa-reaud-brz-1`, `%TEMP%/qa-reaud-gt86-1`); recálculo independiente del `pack_hash` canónico.
6. **Diff estructural bundle v0.1 → v0.2:** script propio `%TEMP%/qa-mig-audit-diff.mjs` y `qa-mig-audit-diff2.mjs` sobre `pack.bundle.json` del pack BRZ v0.1 (`82876bce…`, hash canónico verificado) y del v0.2 (`dd740847…`).
7. **Trazabilidad de textos:** `qa-mig-audit-texts.mjs` (páginas, fuentes, tokens y `hints` nuevos frente al bundle v0.1) y `qa-mig-audit-pages.mjs` (páginas/valores en README y guía frente a la copia previa).
8. **Sonda real de `sim-core`:** `%TEMP%/qa-mig-audit-probe.mjs` sobre el bundle real compilado: (a) bundle `draft` sin tocar; (b) copia promovida **solo en memoria** (`status/validated`, manifiesto `validated`/`executable: true`, procedimiento `validated`, mismo `pack_hash`) para recorrer los 24 pasos y probar replay y mutaciones; (c) `schema_version` no soportada; (d) bypass de gates y guardas en pasos 18–24 y `final_checks`; (e) guardas de `lower_vehicle`; (f) efectos inválidos y reactivaciones; (g) `tool_mismatch`/`parameters_mismatch`.
9. **Simulación de promoción en copia temporal:** `%TEMP%/qa-mig-audit-promo-copy` (copia del pack BRZ con cambios mínimos de promoción en `pack.yaml` y `procedures/...yaml`), compilada con `--out` en `%TEMP%/qa-mig-audit-promo-out` y ejecutada en `sim-core` con `qa-mig-audit-promorun.mjs` **sin modificar el bundle**.
10. **Documentación, codificación y privacidad:** escaneo de afirmaciones de estado y frases antiguas; comprobación de BOM/UTF-8/LF-CRLF y de secretos/datos personales en 19 archivos relevantes; verificación de `docs/reviews/` y de que no se modificó ningún archivo del entregable.

## 3. Evidencia y resultados observados

### 3.1 Suite, validación y línea base

| Comando | Resultado observado |
|---|---|
| `npm test` | exit 0; **124 tests, 124 pass, 0 fail**, 0 skipped (`duration_ms 3388.37`) |
| `npm run test:compiler` | exit 0; **41/41** |
| `npm run test:core` | exit 0; **60/60** |
| `npm run test:integration` | exit 0; **23/23** |
| `npm run validate:packs` | exit 0. BRZ: «Pack: …subaru-brz-zc6-2020», estado `draft`, `schema_version 0.2`, 7 fuentes, 24 specs, 22 estados, 9 piezas, 5 herramientas, 1 consumible, 1 procedimiento, **24 pasos**, 1 asset, **VÁLIDO · errores=0 · avisos=0**, `pack_hash dd740847fa514ee61b6a95257785728bb18a0413628c89c0267b1dca1af58102`. GT86: `schema_version 0.1`, **VÁLIDO**, 0 errores / **1 aviso `E-UNIT`** en `vehicle.yaml#/unit_profile/engine_code:47`, `pack_hash 5908cc343d68ad6aa32ba4e75a70ecf365305da51a0302d8e99af9a9c5a47014` |

- **Línea base v0.1 autenticada:** el bundle previo en `%TEMP%/qa-reaud-brz-1/pack.bundle.json` tiene `schema_version: "0.1"`, 23 pasos y su SHA-256 canónico recalculado (sin `pack_hash`) es `82876bce9d19dae9bd13cb04af9df5f4d72df65885a5cce91ef059061f3d883b`, que coincide con su `pack_hash` declarado y con el estado anterior documentado en ADR-0012.
- **Hashes del pack BRZ observados (12 archivos):** 7 modificados — `pack.yaml 96f1cfed2028…` (26.696 B), `vehicle.yaml 9431425784af…` (86.167 B), `sources.yaml 075ec0c2df2d…` (50.275 B), `states.yaml 8813388675b2…` (6.168 B), `procedures/cambio-aceite-y-filtro.yaml d2d1268e74bf…` (43.101 B), `procedures/cambio-aceite-y-filtro.md cfda8fefb025…` (59.174 B), `README.md d31e106fb798…` (67.040 B); 5 intactos — `parts/parts.yaml cc2ad14c2d0c…`, `tools/tools.yaml ed078bdd0a88…`, `consumables/consumables.yaml ef73b1021ca2…`, `assets/lubrication-2d.svg cbb255f9a49e…`, `assets/licenses.yaml 9f55a2ef35b6…`. Todos coinciden con los valores entregados.
- **GT86:** 8 archivos con mtimes anteriores a la migración (máximo 12:39:24); `pack_hash 5908cc34…`; 0 errores / 1 aviso `E-UNIT`; sin cambios.

### 3.2 Compilación determinista, artefactos y `pack_hash`

Compilación BRZ con `--out` en `%TEMP%/qa-mig-audit-out-a` y `-b`: exit 0 en ambas; los cinco artefactos son idénticos byte a byte entre sí y frente a `%TEMP%/gt-arch-mig-615c64c516/out-a`:

| Artefacto | Bytes | SHA-256 del archivo |
|---|---|---|
| `assets.manifest.json` | 972 | `adbf92ceb5baf462b302c0412091d2896fb1b1c586bb81475db4eb59574eec33` |
| `compile.report.json` | 485 | `cd923b3ccc68568ee40c05fb0eb6d2121b2dd419debd95a03d8ab857bacd6d23` |
| `pack.bundle.json` | 273.665 | `a045a0c71b663a45109a5557a16d8bd0e43792287a807aab87e044dedf8a9904` |
| `pack.hash` | 65 | `80580476c09857e14737289f4b409cc66bc0f5b99b42d98b4a798fcf3d0c810d` (contenido: `dd740847…`) |
| `search.index.json` | 28.719 | `169a10e1b229820f88b8f9a34ac80d7c7d75787d63d1fd793a26ea245d117d29` |

- `compile.report.json`: `ok: true`, 0 errores / 0 avisos, `pack_id: subaru-brz-zc6-2020`, `pack_version: 0.1.0-plan`, `pack_status: draft`, `schema_version: 0.2`, `pack_hash dd740847…`, counts `{assets:1, consumables:1, diagnostics:0, parts:9, procedures:1, sources:7, specs:24, states:22, steps:24, tools:5}`.
- `pack.bundle.json` y `compile.report.json` declaran `schema_version: "0.2"`; `assets.manifest.json` y `search.index.json` declaran `"0.1"` (56 entradas en el índice; asset con licencia registrada y SHA-256 `cbb255f9…`).
- **Hash canónico recalculado de forma independiente:** eliminando `pack_hash` del bundle y aplicando la serialización canónica del compilador, SHA-256 = `dd740847fa514ee61b6a95257785728bb18a0413628c89c0267b1dca1af58102`, idéntico a `bundle.pack_hash`, `report.pack_hash` y al contenido de `pack.hash`.
- **Compatibilidad GT86:** compilada en `%TEMP%/qa-mig-audit-gt86` (exit 0); los 5 artefactos son idénticos byte a byte a `%TEMP%/qa-reaud-gt86-1` (p. ej. `pack.bundle.json 9cf87521e274…`, `pack.hash 161a52c2…`, contenido `5908cc34…`; `assets.manifest.json 346cd6c5…`, `compile.report.json bb4e38d9…`, `search.index.json 5e46ab1b…`).
- **Esquemas:** `docs/schemas/vehicle-pack.v0.2.schema.json` `edb13ffe…`, `packages/pack-compiler/src/schema-v02.ts` `6b89dd0c…`, `docs/schemas/vehicle-pack.v0.1.schema.json` `3af4f926…`, ADR-0003 `e3ae7bb8…`: sin cambios frente a la re-auditoría previa. Código/pruebas del núcleo (`engine.ts dd97463a…`, `semantics.ts bcc46218…`, `cli.ts 19b372bb…`, `v02.test.ts` respectivos, `tests/cli.test.ts a007baed…`): sin cambios concurrentes.

### 3.3 Alcance §9, integridad y trazabilidad de textos

- **Diff estructural bundle v0.1 (`82876bce…`) → v0.2 (`dd740847…`):**
  - Iguales: `id`, `version`, `status` (`draft`), `unit_profile`, `specs` (24), `states` (22), `parts` (9), `tools` (5), `consumables` (1), `sources` (7), `diagnostics` (0), `persistent_notice`, `sources_accessed` (`2026-12-15`); el procedimiento conserva id, título, sistema, riesgo, estado `draft`, prerequisites, tools, parts, consumables; `final_checks` = los 8 anteriores idénticos + `{type: safety_gate, rule: "vehicle.supported_on_jack_stands == false"}` al final (9).
  - `manifest` difiere solo en `schema` (`@0.2`), textos de estado/descripción y la lista de bloqueos; `vehicle` difiere solo en `schema` (`@0.2`) y los textos `pending`; ningún dato de unidad, specs ni fuentes cambia.
  - Pasos: mismo orden con el nuevo `maint.oil_and_filter.lower_vehicle_and_remove_jack_stands` insertado entre `install_filler_cap` y `start_engine_for_level_check` (índice 17; total 24). Cambios por paso: `place_jack_stands` (`effects` e `hints[3]`); seis pasos posteriores (antes 18–23, ahora 19–24): se retira la precondición `vehicle.supported_on_jack_stands`, se añade en `checks` el `safety_gate` negativo y cambian `hints[4]` en los dos `start_engine` y `hints[1]` en `final_verification`. Ningún otro paso cambia.
- **Paso 2 (`place_jack_stands`, `procedures/cambio-aceite-y-filtro.yaml:105-137`):** `action_type: place_tool`, `target: lift.support_points`, `tool: tool.jack_stands`, `parameters.support_points: "@spec(lift.support_points.jack_stand_locations_s016)"`, precondiciones `vehicle.parking_brake_set`, `vehicle.shift_in_park`, `vehicle.engine_off`, `vehicle.level_hard_surface`; `effects: [{state: vehicle.supported_on_jack_stands, value: true}]`; `checks`: `tool_required tool.jack_stands` + 4 `safety_gate == true`; `safety_gate: true`; binding 2D `assets/lubrication-2d.svg` / `lift_support_generic_illustrative`.
- **Paso 18 (`maint.oil_and_filter.lower_vehicle_and_remove_jack_stands`, líneas 508–546):** `action_type: lower_vehicle`, `target: lift.support_points`, `tool: tool.jack_stands`, `parameters.support_points: "@spec(lift.support_points.jack_stand_locations_s016)"`, precondiciones `vehicle.supported_on_jack_stands`, los 4 auxiliares y `engine.oil_filler_cap_installed`, `effects: [{state: vehicle.supported_on_jack_stands, value: false}]`, `checks`: `tool_required tool.jack_stands` + 4 `safety_gate` auxiliares (`parking_brake_set`, `shift_in_park`, `engine_off`, `level_hard_surface` `== true`), `safety_gate: true`, binding `assets/lubrication-2d.svg` / `lift_support_generic_illustrative`.
- **Pasos 19–24:** sin `vehicle.supported_on_jack_stands` en `preconditions`; con `safety_gate "vehicle.supported_on_jack_stands == false"` en `checks` (líneas 566, 595, 621, 651, 676, 701); el resto de precondiciones y checks se conserva; `final_checks` con el mismo gate (línea 74; 9 checks).
- **Textos/`hints`:** los 5 `hints` nuevos del paso 18 y las instrucciones usan únicamente frases/términos ya presentes en el bundle v0.1 (S-012 p. 462; S-012 pp. 172-173, 182, 453; S-012 p. 360; S-011 p. 1179; S-011 p. 1176; D105260E01; «cuatro posiciones»; «4 estados auxiliares»; «sin gato ni soportes de gato»; `tool.jack_stands`; `lift.support_points.jack_stand_locations_s016`). El único identificador externo nuevo es `ADR-0012` (referencia de contrato, no dato del vehículo). En todo el bundle v0.2 no hay ningún número de página nuevo respecto al v0.1; README y guía narrativa tampoco añaden páginas ni valores técnicos nuevos (recuentos de `N·m`, `kgf`, `ft·lbf`, `SAE`, `API` y `litros` idénticos; los cambios de `L ` en README son falsos positivos de «YAML», «FAIL»). Los 4 `hints` reemplazados sustituyen exactamente las notas «Limitación v0.1 (P2-01/P2-02)» por la descripción del estado v0.2, sin páginas ni valores nuevos.
- **Integridad:** `states.yaml` y `vehicle.yaml`/`sources.yaml` cambian en etiqueta y textos/comentarios, pero el bundle compilado prueba que las 22 declaraciones de estado, las 24 specs (15 `verified` / 2 `unverified` / 0 `quarantine` / 7 `deprecated`), 7 fuentes, 9 partes, 5 herramientas, 1 consumible, `unit_profile` y el aviso persistente son idénticos. `states.yaml` contiene `vehicle.supported_on_jack_stands` (`type: boolean`, `initial: false`, `protected: true`, `source_refs: [S-017]`); `lift.support_points.jack_stand_locations_s016` es `verified`, `applies_to_unit: true`, con la reserva de fuente no oficial S-017 (ADR-0010/T4) registrada.
- **Estado real:** bundle real `pack_status: draft`, procedimiento `draft`, manifiesto `draft`, `executable: false`; sin promoción.

### 3.4 Ejecución en `sim-core` del bundle real y replay

**A. Bundle real `draft` (sin modificar):** `createSession` aceptado; `applyAction(start_session)` → `outcome: rejected`, `code: action_not_accepted`, evento `ActionRejected`, estado `ready`, paso 0 `locked`, protegido `false`; `replay` → `ok: true`, estado `ready`, `action_not_accepted`, protegido `false`. `schema_version: "0.3"` y ausente → `createSession` rechazado con `bundle_invalid` («el motor admite 0.1 y 0.2»).

**B. Recorrido completo sobre el bundle real (copia promovida solo en memoria):** se promovieron en memoria `bundle.status`, `manifest.procedures[0].status/executable` y `procedures[0].status` a `validated`/`executable: true` (sin tocar archivos ni pasos; `pack_hash` informativo sin recalcular). Resultado: `createSession` y `start_session` aceptados; los **24 pasos** se aceptan en orden (incluidos los 3 opcionales); estado final `completed`; **9/9 `final_checks` `passed`**; 74 eventos; `vehicle.supported_on_jack_stands` final `false`. Únicos eventos `EffectsApplied` sobre el estado protegido:

| Seq | Paso | Cambio |
|---|---|---|
| 6 | `maint.oil_and_filter.place_jack_stands` | `false → true` |
| 54 | `maint.oil_and_filter.lower_vehicle_and_remove_jack_stands` | `true → false` |

Replay con las mismas 25 acciones (start + 24 pasos): dos ejecuciones idénticas (mismo objeto/digest), `ok: true`, final `completed`, **digest `27e5ae761bdae96c27ab7ee032de4d686abd09f94d0f8444be4ea4968e20e26b`**, 74 eventos, 9/9 `final_checks` superados, `pack_hash` presente en el informe.

**C. Copia temporal promovida, recompilada y ejecutada sin mutar el bundle:** copia `%TEMP%/qa-mig-audit-promo-copy` con `pack.yaml` (`status: validated`; entrada `validated`/`executable: true`/`document: "procedures/cambio-aceite-y-filtro.yaml"`/`blocked_by: []`) y `procedures/...yaml` (`status: validated`), sin cambios de pasos ni textos; compila **0 errores / 0 avisos**, 24 pasos, nuevo hash de prueba `fc76e3ae8205e1b24e353261868104c5c4f061537fcb84d1f193b0a4975612d4` (hash **de prueba, no definitivo**). El bundle resultante inicia sesión real (`accepted` / `session_started` / `in_progress`), completa los 24 pasos y termina `completed`, 74 eventos, 9/9 `final_checks`, protegido `false`, únicos cambios `false→true` (paso 2) y `true→false` (paso 18), replay idéntico con digest `a323df3bf53f400efde4f65d59fb94748e7c5fbda6b21061fc76518b5163bf36`. Esto confirma que la promoción mínima es compilable y ejecutable; el hash real dependerá de la edición definitiva autorizada.

### 3.5 Fail-closed en runtime con el bundle real y mutaciones

Sobre el bundle real (copia promovida en memoria), llevando la sesión hasta el paso indicado y mutando **solo la copia en memoria** para intentar saltarse los controles:

| Caso / mutación | Resultado observado |
|---|---|
| `place_jack_stands` sin `tool` | `rejected` `tool_mismatch`, paso 1 `failed`, protegido `false` |
| `place_jack_stands` con `support_points` incorrecto | `rejected` `parameters_mismatch`, paso 1 `failed`, protegido `false` |
| `lower_vehicle` con `action_type` cambiado a `remove` (efecto `false`) | `blocked` `E-SAFETY-GATE`, `[SafetyBlocked]`, protegido `true`, falta `action_type lower_vehicle` |
| `lower_vehicle` sin check `tool_required` de herramienta de seguridad | `blocked` `E-SAFETY-GATE`, protegido `true`, falta `check tool_required de herramienta safety_equipment` |
| `lower_vehicle` sin precondición `vehicle.supported_on_jack_stands` | `blocked` `E-SAFETY-GATE`, protegido `true`, falta `precondición del estado protegido` |
| `lower_vehicle` con `support_points` no coincidente (segunda spec sintética `lift.support_points.qa_alt` en el bundle mutado usada en la activación) | `blocked` `E-SAFETY-GATE`, protegido `true`, falta `support_points coincidente con el paso de activación` |
| Plan degradado a `draft`/`executable: false` tras iniciar sesión, en `lower_vehicle` | `blocked` `E-SAFETY-GATE`, protegido `true`, falta `procedimiento validated y executable` |
| Plan degradado tras iniciar sesión, en activación `place_jack_stands` | `blocked` `E-SAFETY-GATE`, protegido `false`, falta `procedimiento validated y executable` |
| `lower_vehicle` con efecto `{state, value:false, extra:1}` (propiedad extra, P2-01) | `blocked` `E-STATE-TYPE`, evento `SafetyBlocked`, protegido `true`, sin `EffectsApplied` |
| `lower_vehicle` con efecto `{state, value:true}` (reactivación `true→true`, P2-02) | `blocked` `E-SAFETY-GATE`, protegido `true`, falta `estado protegido inactivo (ya estaba activo)` |
| Desactivación con el estado inactivo (activación y precondición protegida retiradas en mutación) | `blocked` `E-SAFETY-GATE`, protegido `false`, incluye `precondición del estado protegido`, `support_points coincidente…` y `estado protegido activo (desactivación de un estado inactivo)` |
| Gate negativo en `stop_engine_wait`, `check_oil_level`, `inspect_oil_leaks` o `final_verification` con protegido activo (mutando `lower_vehicle` para que no desactive y dejando el gate del paso objetivo) | `blocked` `safety_gate_failed`, `[SafetyBlocked]`, protegido `true`, mensaje «la regla `vehicle.supported_on_jack_stands == false` es falsa» |
| `start_engine_for_level_check` y `start_engine_leak_check` con protegido activo | `blocked` `E-SAFETY-GATE` (prohibición incondicional previa a los gates), protegido `true` |
| `start_engine_for_level_check` con el gate negativo eliminado del bundle y protegido activo | `blocked` `E-SAFETY-GATE`, protegido `true` (la prohibición no depende del gate del bundle) |
| `final_checks` con protegido activo (todos los pasos 19–24 sin gate negativo y con `start_engine` cambiado a `inspect` para poder llegar al cierre) | Sesión `blocked`; check 8 `safety_gate` **failed** («…es falsa»), detalle `safety_gate_failed`, protegido `true`, sin completar |
| `final_checks` con check `{type: state, state: vehicle.supported_on_jack_stands, equals: false}` y protegido activo (mismo bypass de pasos) | Sesión `blocked`; check 8 `state` **failed**, detalle `protected_precondition_failed`, protegido `true`, sin completar |

**Hecho confirmado:** para alcanzar pasos posteriores con el estado protegido activo fue necesario mutar el bundle en memoria (quitar el efecto del paso 18, retirar gates previos y cambiar `start_engine` por `inspect`); con el bundle real sin mutar, el paso 18 exige y aplica la desactivación antes de cualquier paso posterior. **Hecho confirmado:** ninguna mutación aplicó cambios parciales ni dejó el estado protegido en un valor distinto del esperado.

### 3.6 Documentación, textos y desviaciones P3

- **Estado real en docs:** `README.md`, `AGENTS.md`, `docs/00`, `docs/03`, `docs/04` §10, `docs/05`, `docs/08`, `docs/fuentes.md:11`, `visual/garage-twin-plan.html` y `docs/schemas/README.md` describen la migración ejecutada en `draft`/`executable: false`, pendiente de re-auditoría de la migración y veredicto separado, 124/124, BRZ `dd740847…` 0/0 y GT86 `5908cc34…` 0/1, sin declarar P2-01/P2-02 cerrados en el pack ni `validated`. No se halló ninguna afirmación positiva prematura de promoción.
- **ADR-0012:** actualizada; estado «migración §9 aplicada … pendiente de re-auditoría de QA de la migración y veredicto separado para validated/executable: true»; Trazabilidad con `aad2ad21…`, `8b1b53fc…` y `dd740847…`; sin `97f3ab4b…`; hashes estables `edb13ffe…` y `6b89dd0c…` conservados.
- **P3 detectados (detalle en §4):** P3-01 en `vehicle.yaml:746`; P3-02 en `vehicle-packs/subaru-brz-zc6-2020/README.md:99-100`; P3-03 en `docs/fuentes.md:65,119`. **O-06** en `packages/viewer-2d/README.md` (heredada).
- **Codificación/privacidad:** los 19 archivos relevantes (7 del pack, ADR-0012, 8 docs/README/AGENTS/vista, guía de esquemas, README de viewer-2d) son UTF-8 válidos, **sin BOM**, sin reemplazos y con fin de línea homogéneo (LF o CRLF). No hay secretos, correos, VIN ni datos personales nuevos; las rutas locales preexistentes (`C:/Users/usuario/...`) en `sources.yaml`, README del pack y `docs/fuentes.md` son las ya registradas antes de la migración (el array `sources` del bundle es idéntico al v0.1) y no se introducen en secciones nuevas.
- **`docs/reviews/`:** 16 informes previos intactos (mtime máximo 20:54:11; `aad2ad214941…` y `8b1b53fc…` coinciden). Este informe es el único archivo nuevo.

### 3.7 Límites de lo verificado

- **No verificado en este entorno:** ejecución de UI 2D/3D, Tauri/escritorio, exportación real de checklist, uso en taller físico y funcionamiento del motor con un pack promovido definitivamente (el ensayo de promoción se hizo en copia temporal y el recorrido completo sobre el bundle real se hizo con una copia promovida en memoria; el hash `fc76e3ae…` es de prueba y no sustituye el hash de la promoción real).
- **No se re-auditaron** los contenidos de los manuales S-011/S-012 ni las 24 specs en cuanto a su verdad material: se verificó la integridad byte/estructural de specs y fuentes frente a la línea base ya auditada; la limitación de la reserva (d) se dictamina como P3 documental.
- **No hay validador JSON Schema externo independiente** (sin dependencias): la validación se apoya en el compilador del proyecto (que embebe el esquema) y en la equivalencia ya establecida en la re-auditoría anterior; `npm test` cubre los esquemas y la CLI.
- **Metodología de mutaciones:** las sondas mutan copias en memoria del bundle; los casos que exigen llegar a pasos posteriores con el estado protegido activo cambian en la copia el efecto del paso 18, retiran gates previos y/o cambian `start_engine` por `inspect`, como se detalla en §3.5. No se modificó ningún archivo del workspace.
- **Sin Git:** la comparación con la línea base v0.1 se hizo mediante el bundle compilado previo autenticado por su hash canónico (`82876bce…`) y la copia previa de README/guía en `%TEMP%`; no hay diff de commit.
- **Cierre de promoción:** requiere la verificación de cierre de QA indicada en §1.3.7; hasta entonces no debe habilitarse la sesión ejecutable de G1.
- **Nota de seguridad para G1/UI (no es hallazgo de la migración):** el paso 18 es una «transición modelada» (así lo declara su hint 1 y la guía); el pack no contiene un procedimiento verificado de maniobra de bajada con gato (S-011 p. 4 omite elevación; S-012 p. 462 solo advierte). La UI/checklist deberá mantener visible ese carácter modelado y no presentar la instrucción como una técnica de taller no verificada; no se autoriza añadir detalles no respaldados por fuente.

## 4. Hallazgos

### P3-01 — Redacción histórica de la reserva (d) de la spec textual (pack, documental; no bloqueante)

- **Condición que lo dispara:** consulta de `conditions.reservation` (d) de `engine.oil.start_and_leak_check_preconditions` en el pack migrado.
- **Impacto observado:** el texto afirma que el gate de «vehículo en el suelo» «queda pendiente del contrato v0.2 antes de G1 (P2-01/P2-02)», cuando el contrato v0.2 está implementado, el pack está migrado y el gate es efectivo en procedimiento y motor. Contradicción documental; **sin efecto funcional** (el motor no evalúa `reservation`; la ejecución y las mutaciones de §3.4–§3.5 prueban el gate).
- **Evidencia reproducible:** `vehicle-packs/subaru-brz-zc6-2020/vehicle.yaml:746`; campo homónimo en `pack.bundle.json` de la spec; `Select-String -LiteralPath 'vehicle-packs/subaru-brz-zc6-2020/vehicle.yaml' -Pattern 'queda pendiente del contrato v0\.2'`; el array `specs` es idéntico al bundle v0.1 (`82876bce…`), por lo que se conservó íntegro conforme a la condición §1.3.3.
- **Severidad:** **P3** (documental, no bloqueante). **Hecho confirmado**, no hipótesis. **Dictamen:** aceptable como redacción histórica; no condiciona el veredicto ni la autorización. **Seguimiento:** edición editorial controlada recomendada (solo esa frase) en la promoción o posterior, con verificación de que `value`, `status`, `source_refs` y condiciones de aplicabilidad no cambian.

### P3-02 — README del pack §4.4: frase contradictoria sobre `hints` conservados/actualizados (documental; no bloqueante)

- **Condición que lo dispara:** lectura del resumen de cambios de §4.4 del README del pack.
- **Impacto observado:** la línea 99 afirma que en los pasos 19–24 «se conservan … y `hints`», pero la línea 100 dice que se actualizaron los `hints` de los pasos 2, 19, 22 y 24; el diff real confirma que `hints[4]` cambia en los pasos 19 y 22 y `hints[1]` en el paso 24. Descripción interna inexacta; no afecta al contenido compilado ni a la seguridad.
- **Evidencia reproducible:** `vehicle-packs/subaru-brz-zc6-2020/README.md:99-100`; diff de bundles (`HINTS CHANGED place_jack_stands, start_engine_for_level_check, start_engine_leak_check, final_verification`).
- **Severidad:** **P3** (documental, no bloqueante). **Hecho confirmado.** **Seguimiento:** corregir la frase al actualizar el README en la promoción (p. ej. «se conservan … salvo los `hints` de estado indicados»).

### P3-03 — `docs/fuentes.md`: estados obsoletos de G0-BRZ y de pendientes de fuentes (documental; no bloqueante para la migración/promoción)

- **Condición que lo dispara:** lectura de `docs/fuentes.md` en la sincronización de 2026-12-15.
- **Impacto observado:** la línea 65 (fila del PDF de S-011) afirma «G0-BRZ PARTIAL pendiente de la re-auditoría final de QA (fail-closed)», contradiciendo la línea 11 del mismo documento y el estado real (PASS de G0-BRZ emitido y registrado el 2026-12-15). La línea 119 («Próximas fuentes a localizar») dice que «Siguen pendientes: puntos de soporte con soportes de gato …, secuencia de vaciado/instalación del tapón y precondiciones de arranque con página», pese a que T6/ADR-0010/T4 y las 24 specs `verified` los resolvieron y el pack está migrado a v0.2. Afecta a la fiabilidad de la documentación, no al pack ni al motor.
- **Evidencia reproducible:** `docs/fuentes.md:65` y `:119`; `Select-String -LiteralPath 'docs/fuentes.md' -Pattern 'G0-BRZ PARTIAL pendiente|Siguen pendientes: puntos de soporte'`; contraste con `docs/fuentes.md:11` y `docs/04-hoja-de-ruta.md` §10.
- **Severidad:** **P3** (documental, no bloqueante; propiedad Mavis). **Hecho confirmado.** **Seguimiento:** actualizar ambas líneas en la sincronización posterior a este dictamen (G0-BRZ PASS/cerrado; T6/ADR-0010/S-017 y D-16 aplicados; pendientes reales: piezas OEM, rótulo de mercado de S-011, licencia externa, revisión documental completa, Brembo G2, etc.).

### O-06 (heredada, no bloqueante) — README de `packages/viewer-2d` desactualizado

- **Condición:** apertura de `packages/viewer-2d/README.md` como referencia de estado del pack.
- **Impacto:** describe el estado T6 (23 pasos, `pack_hash 4b5036de…`, «pendiente de ADR v0.2», sin gate negativo), no la migración v0.2; es documentación de diseño UX y no se usa como fuente de dominio.
- **Evidencia:** `packages/viewer-2d/README.md` líneas 6, 38–53, 120, 202, 427, 451, 470, 606–607; hash `4e90a02bd1a2…` (sin cambios desde 19:40); ya registrada como O-06 en la re-auditoría previa y en `docs/05-agentes.md:106`.
- **Severidad:** **P3 / observación heredada, no bloqueante.** **Seguimiento:** actualizar en la próxima sincronización de UX; no condiciona migración ni promoción.

## 5. Hashes observados al cierre (SHA-256)

| Archivo / entidad | SHA-256 |
|---|---|
| `README.md` | `15acdaf82ed7ab90105db7bfadd9e4f4801a0a13bb845f6b15a471d6f5985996` |
| `AGENTS.md` | `62b138d0fd982a57fb63192e8995b0360ef35131db3907c8b9aa88dfe83de88e` |
| `docs/00-resumen-ejecutivo.md` | `44e74a562bb252f2623468cfeedb4001571e5e604703f5b27712a71ded81e82e` |
| `docs/03-arquitectura.md` | `d81d8dad4c8a3a1fbdfb0b733a803b9a55256d60ccf0d114d175d63e1d200e41` |
| `docs/04-hoja-de-ruta.md` | `78fac1b65ee0a5b2300a4a1b7aeee7ad7d1991fec8c654c31d1fa8b7233fe1bb` |
| `docs/05-agentes.md` | `7de23c486461cf2bc0710c35216e768a154ea8b96610e0e325570f7a6638cbc4` |
| `docs/08-backlog-mvp.md` | `b38da290b9281e4eee47e59b56857359a40c0f11abed8dec2ab48112d6059b17` |
| `docs/fuentes.md` | `5020162019024c30d3c4655876c72b4050f1b9680061b1de69611212fbdc192b` |
| `docs/schemas/README.md` | `057164411e588551fb560e5c69161d764426715863e90a1111fa2c5221c88c23` |
| `docs/schemas/vehicle-pack.v0.2.schema.json` | `edb13ffe930b2779479a492de15a5d42eeddf13dde2f68f72d2bc372de53c85d` |
| `docs/schemas/vehicle-pack.v0.1.schema.json` | `3af4f9264086265497d2b6f69a4aea3c8a1d99c2734e55421853179bc16f2130` |
| `packages/pack-compiler/src/schema-v02.ts` | `6b89dd0c1f81f32969f1b26dcdbc7f781de3e0f0e021ad71fb6c3bd8b191f6e6` |
| `docs/adr/ADR-0012-contrato-v0-2-bajada-retirada-soportes-y-gate-arranque-suelo.md` | `67900a15e277f7de120d88868bb36227b7228a099a266a81c87cf29698422231` |
| `docs/adr/ADR-0003-motor-determinista-fail-closed.md` | `e3ae7bb891b96dc01dea52abe9e72820531fbaed1559031398b72941de08bea7` |
| `visual/garage-twin-plan.html` | `d668921e611b251960a95311a67d7a002f0061f19b08d8b9c897aac0ca32a12c` |
| `packages/viewer-2d/README.md` | `4e90a02bd1a2b4f1949f8329d0ce01ab32a6c896264eb942b2e0d69868e56142` |
| `docs/reviews/2026-12-15-reauditoria-correccion-adr-0012-contrato-v0-2.md` | `aad2ad2149416c9725e4ed3e26f1ac1c055b5ce1601e0c778dc1e0089e9dd745` |
| `docs/reviews/2026-12-15-dictamen-adr-0012-contrato-v0-2.md` | `8b1b53fc112078da36341187bd48320e0f4f0789319521211ffe82258af85a85` |
| Pack BRZ `pack.yaml` | `96f1cfed2028234d3cd2a550fec3e530cf920a228168bb5ee96b5a00fbcac65b` |
| Pack BRZ `vehicle.yaml` | `9431425784af9c4b4e660add3637f5b2d0947464075ff6f1933e366ae112ae85` |
| Pack BRZ `sources.yaml` | `075ec0c2df2d513ae89c08f26836ac683c99b5dcd9b02e5d22aca30f95ebc1d4` |
| Pack BRZ `states.yaml` | `8813388675b280f588848b6ffb82e6246af13ed441235159638b831c581d3114` |
| Pack BRZ `procedures/cambio-aceite-y-filtro.yaml` | `d2d1268e74bfd69fdad8d1ca77b3861cc4cfa234afa002ae8bacfb510217b04e` |
| Pack BRZ `procedures/cambio-aceite-y-filtro.md` | `cfda8fefb025ac2748edef6da132c1bb10b92c561d9fec98ebac90f43e35a6ab` |
| Pack BRZ `README.md` | `d31e106fb7986b175f0e234d3c7338a85baef9e35fb118bee966d7d78bf18857` |
| Pack BRZ `parts/parts.yaml` (intacto) | `cc2ad14c2d0cf5a526fbaff3704d6815345aec58d715e5cb8d99ce35397275c1` |
| Pack BRZ `tools/tools.yaml` (intacto) | `ed078bdd0a884766319b1a11e4633e51a16e1ccc7e8f57f3f373c6db382081fc` |
| Pack BRZ `consumables/consumables.yaml` (intacto) | `ef73b1021ca20a932b876fc9ddc84163587840c59ff88361c221b8507d0eba1c` |
| Pack BRZ `assets/lubrication-2d.svg` (intacto) | `cbb255f9a49e836ae1d4c199640d824f6b900269e5d0d4fc8f5b8970ae79389f` |
| Pack BRZ `assets/licenses.yaml` (intacto) | `9f55a2ef35b6ab9e387ef54319d0b8f2ca0e6ae241ae7967171020aee883988c` |
| Pack BRZ (nuevo `pack_hash`) | `dd740847fa514ee61b6a95257785728bb18a0413628c89c0267b1dca1af58102` |
| Pack BRZ anterior v0.1 (línea base) | `82876bce9d19dae9bd13cb04af9df5f4d72df65885a5cce91ef059061f3d883b` |
| Pack GT86 (congelado) | `5908cc343d68ad6aa32ba4e75a70ecf365305da51a0302d8e99af9a9c5a47014` |

**Artefactos de compilación BRZ `dd740847…`:** `assets.manifest.json adbf92ce…`, `compile.report.json cd923b3c…`, `pack.bundle.json a045a0c7…`, `pack.hash 80580476…` (contenido `dd740847…`), `search.index.json 169a10e1…`.

## 6. Declaración final

Con la evidencia anterior, el suscrito Verificador de Seguridad y Calidad emite **PASS con observaciones P3 no bloqueantes** para la migración §9 del pack `vehicle-packs/subaru-brz-zc6-2020` al contrato v0.2 y para el nuevo `pack_hash dd740847fa514ee61b6a95257785728bb18a0413628c89c0267b1dca1af58102`; declara **cerrados en el pack** los P2-01/P2-02 modelados (activación, `lower_vehicle`, gates negativos y verificación final) y emite **veredicto separado favorable** para `status: validated` / `executable: true`, **autorizando la promoción controlada** por el Archivista con las condiciones de §1.3. No se ha modificado ningún archivo del entregable ni se ha promocionado nada en este acto. El cierre de la promoción (nuevo `pack_hash`) requerirá la verificación de cierre de QA indicada en §1.3.7 antes de habilitar la sesión ejecutable de G1.
