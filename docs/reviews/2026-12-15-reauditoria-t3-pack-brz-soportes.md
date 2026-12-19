# Re-auditoría QA T4 de seguimiento · Implementación T3 de ADR-0010 en el pack BRZ 2020 (S-017, D-16 verified, states.yaml)

- **Fecha:** 2026-12-15
- **Auditor:** Verificador de Seguridad y Calidad (`qa-safety-verifier`), auditoría independiente. No ha editado el entregable; este informe es el único artefacto escrito en el workspace. Las pruebas de compilación y los casos negativos se hicieron en copias temporales fuera del workspace (`%TEMP%\gt_t4b_verify_brz_6972`, `%TEMP%\gt_t4b_neg`); ninguna tocó el pack real.
- **Alcance:** re-auditoría independiente de la implementación T3 en `vehicle-packs/subaru-brz-zc6-2020/` frente a la [ADR-0010](../adr/ADR-0010-convalidacion-puntos-apoyo-s016-brz-2020.md) y al [dictamen QA T4](2026-12-15-dictamen-t4-convalidacion-soportes-s016.md) (SHA-256 `8f59d53e6d04988dfb763aeffec74db2bfe16d419fd12058670fd7307415d3c0`): §2.2 (C1–C14), §3.2(a)–(d), §4.1 (G0-BRZ-05), §7 (hallazgos) y §9 (responsables). Incluye: hashes SHA-256 propios de los 6 archivos del pack, `pack_hash`, BOM/EOL; `npm run validate:packs` y `npm test`; CLI `--json --out` a carpeta temporal; casos negativos; comparación estructural contra la copia previa a T3 usada en T4; rehash en solo lectura de las figuras locales de XF8S; búsqueda de imágenes/nombres de figuras; estado del pack GT86; coherencia de ADR-0010 y de la sincronización documental (T5).
- **Estado del pack en esta pasada:** `status: draft`; procedimiento `executable: false`; 7 fuentes (S-011…S-017); 23 specs (12 `verified` / 6 `unverified` / 5 `quarantine`); 1 estado (`vehicle.supported_on_jack_stands`); `pack_hash a5474d9b6efc4662d0185287a9cd622cb04d778c7a012ef34117968e7ba90c02`.
- **Método:** lectura directa de AGENTS.md, ADR-0010, dictamen T4 y los 6 archivos del pack; SHA-256 propio; comparación estructura spec-a-spec y fuente-a-fuente contra `%TEMP%\gt_t4_verify_brz_v1` (copia de la auditoría T4 cuyo `pack.yaml`/`README.md`/procedimiento coinciden con los hashes pre-T3 del dictamen T4); `npm run validate:packs`; `npm test`; CLI con `--out` y `--json`; casos negativos en copias temporales; comprobador de enlaces Markdown; listado de archivos modificados desde las 18:00; búsqueda de imágenes y de nombres de figuras en el workspace.
- **Límites:** no se reextrajeron los PDF de S-011/S-012 (se toma la evidencia ya verificada por QA el 2026-12-15 y el registro del pack); no se ejecutó una sesión real de `sim-core` con el bundle BRZ porque no hay procedimiento estructurado (`procedures=0`) — el fail-closed se comprueba por código, bundle y suite de seguridad; la aplicabilidad física de los puntos de un 86 MY 2017 a un BRZ 2020 es una decisión de riesgo del propietario, no una verificación técnica; no es asesoría legal.

## Veredicto ejecutivo

| Cuestión | Veredicto | Resumen |
|---|---|---|
| 1. Implementación exacta de §3.2(a)–(d) | **PASS** | S-017 al final de `sources` (`located`, `applies_to_unit: true`, alcance acotado, hashes, límites, sin copiar imágenes); S-016 conserva `applies_to_unit: false`/`located` y su nota/política reflejan la excepción ADR-0010/T4; D-16 `verified` con `conditions` 2020/Estados Unidos/6AT/FA20 y `source_refs: [S-017]`; `states.yaml` correcto; `pack.yaml`/`README`/`procedimiento` coherentes, con `draft`, `executable: false` y `last_reviewed`/`last_review_report` sin cambiar. Solo 2 P3 documentales en el pack (F-T4b-01, F-T4b-02), no bloqueantes. |
| 2. Condiciones C1–C14 | **PASS** | 14/14 cumplidas; D-17…D-23 sin cambio de estado; D-01…D-15 y las 11 specs de aceite idénticas a la copia pre-T3; GT86 intacto; 0 imágenes en el workspace. |
| 3. Comandos, hashes y bundle | **PASS** | `validate:packs` exit 0: BRZ 0/0 (7 fuentes, 23 specs, 1 estado, `a5474d9b…`); GT86 0/1 aviso `E-UNIT` (`5908cc34…`). `npm test` exit 0: 103/103 (incluye el aviso persistente íntegro). Hashes y BOM/EOL correctos; bundle 12/6/5, S-016 `false`, S-017 `true`, 1 estado. |
| 4. G0-BRZ-05 | **CUMPLIDO** | Los 5 extremos de §4.1 verificados. |
| 4 bis. G0-BRZ global | **PARTIAL · puerta abierta** | 06, 07 y 09 abiertos; 03 parcial; 10 no cumplible; 01/02/04/08 sin cambio respecto de la auditoría previa. |
| 5. ADR-0010 y T5 | **PASS con observaciones P3** | ADR-0010 coherente en hechos, T3 y hashes que cita; 7 enlaces relativos rotos (`reviews/` → falta `../`) y filas T4/T5 aún «Pendiente de T3». T5 sigue pendiente en `docs/`, `visual/` y AGENTS.md:26; no se cuenta como hecha. |
| 6. Higiene y derechos | **PASS** | 6 archivos del pack en UTF-8 sin BOM y LF; 0 archivos de imagen en el workspace; sin copia de texto extenso de la app; solo citas breves de rótulos y títulos de sección. |
| **Dictamen T4 de seguimiento (T3)** | **PASS con observaciones P3 (no bloqueantes)** | Implementación conforme a §3.2 y C1–C14. Sin P0, P1 ni P2. Cinco P3 documentales (F-T4b-01…F-T4b-05). |
| **G0-BRZ-05** | **CUMPLIDO** | Con la reserva C8/C13: spec `verified` por convalidación acotada del propietario con fuente no oficial S-017; no es equivalencia técnica acreditada ni fuente oficial Subaru. |
| **G0-BRZ** | **PARTIAL** | Un futuro PASS de G0-BRZ no equivale a `validated` ni a `executable: true`. El pack sigue `draft` y el procedimiento `executable: false`. |

**Naturaleza de las conclusiones.** Son **hechos verificados** en esta pasada: los hashes propios, los resultados de `validate:packs`/`npm test`, el bundle compilado, los casos negativos, la ausencia de imágenes y la comparación estructural con la copia pre-T3. Son **valoraciones de QA**: que la implementación satisface §3.2 y C1–C14; que los P3 no bloquean; y que G0-BRZ-05 queda cumplido con la reserva de la convalidación interna. Quedan **pendientes**: las correcciones P3, T5 (Mavis), G0-BRZ-06/07/09, la obtención de fuente oficial Subaru aplicable (usuario) y cualquier veredicto sobre `validated`/`executable: true`.

## 1. Estado de la implementación T3 ítem por ítem frente a §3.2

| Ítem §3.2 | Exigido | Observado (evidencia) | Resultado |
|---|---|---|---|
| (a) S-016 | Mantener `applies_to_unit: false`, `status: located`, título/edición/mercado, clasificación no oficial; actualizar `notes` y política con la excepción ADR-0010/T4 y mantener advertencias §3(e) y posiciones A | `sources.yaml:537-678`: `status: located` (549), `applies_to_unit: false` (550); metadatos (type, title, publisher, edition, market, language, url, locator, accessed, review_level, full_text_reviewed) idénticos a la copia previa; nota con «Excepción ADR-0010/T4» (661 y ss.), que remite a S-017, mantiene §3(e) excluida y posiciones A de §5 fuera; política (líneas 24–91, párrafo «Excepción ADR-0010/T4» desde 60) | **CUMPLE** |
| (a) S-017 | Nuevo, al final de `sources`; registro de alcance acotado derivado de S-016; `status: located`; `applies_to_unit: true`; alcance acotado; hashes de figuras; límites; no copiar imágenes | `sources.yaml:680-713` es el último registro (orden S-011…S-017: líneas 121, 309, 400, 443, 499, 537, 680); `status: located` (692), `applies_to_unit: true` (693); título/notas acotan `true` a las 4 posiciones de `D105260E01` y reglas compatibles §3/§4 (no XFN4 ni D-17…D-23); hashes: `D105260E01` completo `092691304170146eb9a48824fa9897d4f25c996c22dd5513aadbe01257c00009`, complementarias `711f5b7501de…`, `6d8219863d9e…`, `45eeed77d4f0…` (§5, posiciones A, solo contexto no convalidado); límites de uso interno, no oficial, sin redistribución ni copia; locator «solo lectura; no se copian» | **CUMPLE** |
| (b) D-16 | Mismo id; `verified`; `conditions` 2020/Estados Unidos/6AT/FA20/`applies_to_unit: true`; `note` y `reservation` con convalidación del usuario, ADR-0010 y T4; `source_refs: [S-017]`; sin §3(e); sin posiciones A convalidadas; JACK POSITION no es soporte; `D103831E01` sin gato | `vehicle.yaml:662-692`: `status: verified` (666); `conditions` (668-689): `year: "2020"`, `market: "Estados Unidos"`, `transmission: "6AT"`, `engine: "FA20"`, `applies_to_unit: true`; `note` excluye §3(e) y posiciones A y remite a S-012 para precondiciones de elevación; `reservation` cita literalmente la frase del usuario (2026-12-15 ~17:50), ADR-0010 y el dictamen QA T4 y declara que no es fuente oficial ni equivalencia técnica; `source_refs: [S-017]` (692). `value` (664) describe las 4 posiciones, distingue «JACK POSITION» como puntos de gato no utilizables como único apoyo, exige goma (`D103831E01 *1 «Rubber Attachment»`; `D105083E02 «Rubber Attachment»`) y excluye §5/`D105261E01` y §3(e). `origin` (667) no atribuye gato a `D103831E01`. En bundle: idéntico | **CUMPLE** |
| (b) D-17…D-23, D-01…D-15, 11 specs de aceite | No cambiar D-17…D-23; conservar `applies_to_unit: false` y `source_refs: [S-016]`; D-01…D-15 y 11 specs de aceite sin cambios | Comparación con la copia pre-T3: cuerpos idénticos byte a byte para las 11 specs de aceite, D-12…D-15 y D-17…D-23; estados en bundle: D-17, D-18, D-19, D-20, D-23 `quarantine`; D-21, D-22 `unverified` (ambas con `applies_to_unit: false` y `source_refs: [S-016]`). Comentarios de cabecera y entrada `pending` de soportes actualizados (vehicle.yaml:1-11, 122-141, 657-661, 918) | **CUMPLE** (reserva P3 F-T4b-01 en las reservas de D-17…D-23) |
| (c) `states.yaml` | Nuevo; único estado `vehicle.supported_on_jack_stands` `boolean`/`initial: false`/`protected: true`/`source_refs: [S-017]`; descripción según §3.2(c); LF sin BOM | `states.yaml:1-9`: `schema: garage-twin/states@0.1`, `pack_ref: pack.yaml`, un solo estado con `type: boolean`, `initial: false`, `protected: true`, `source_refs: [S-017]` y descripción literal de §3.2(c). Sin otros estados. UTF-8 sin BOM, LF | **CUMPLE** |
| (d) `pack.yaml` | Recuentos y textos actualizados; `draft`, `executable: false`; `last_reviewed`/`last_review_report` sin cambiar | `pack.yaml`: descripción con 7 fuentes/23 specs (12/6/5)/1 estado y matiz S-017 (líneas 42-104); `status: draft` (27, 132); `executable: false` (133); `last_reviewed: "2026-12-15"` (154) y `last_review_report: "docs/reviews/2026-12-15-pack-referencia-brz-2020-revision-cierre.md"` (155), iguales a la copia previa; `blocked_by` (136-147), `source_policy` (152) y `open_blockers` (156-167) con la redacción matizada y «G0-BRZ-05 pendiente de re-auditoría QA» | **CUMPLE** |
| (d) `README.md` | Reflejar S-017, spec `verified` condicionada, `states.yaml` y G0-BRZ-05 pendiente; conservar límites §3(e), D-17…D-23, uso interno y derechos; aviso persistente íntegro | `README.md`: línea 3 (aviso persistente literal íntegro, 343 caracteres, verificado en bundle y por test); bloque T3 en 17; estado en 23; fuentes (7) en 25; filas de archivos 33-38 (incluye `states.yaml`); §4.1/§4.2 en 58-72; §5.3/§6/§7 en 119-157; límites conservados | **CUMPLE** (reserva P3 F-T4b-02 en línea 125) |
| (d) Procedimiento | Actualizar cabecera y §2–§3; D-16 `verified`, estado declarado, borrador no ejecutable; §3(e) excluida; D-17…D-23 sin convalidar | `procedures/cambio-aceite-y-filtro.md`: cabecera 5-6 con `draft`/`executable: false` y bloqueos; §2 (18, 21, 25); §3.2 (58, 62-71); §5/§6 (84, 90, 104, 114); errores a evitar (119-128); criterios (137-151); «no debe usarse como guía de taller» (8, 25) | **CUMPLE** |
| (d) `docs/` y `visual/` (T5, Mavis) | Sincronización documental tras T3 | No tocados por T3; siguen con el estado previo (ver F-T4b-05). No se cuenta como hecho | **PENDIENTE (T5)** |

## 2. Verificación de las condiciones C1–C14

| Id | Condición | Evidencia verificada | Resultado |
|---|---|---|---|
| C1 | Solo posiciones de `D105260E01` y reglas compatibles §3(a)-(d), (f)-(h) y §4 | D-16 `value`/`origin`/`note`/`reservation` (vehicle.yaml:664-690); S-017 `notes` (sources.yaml:697-713) | **CUMPLE** |
| C2 | §3(e) excluida; precondiciones de elevación de S-012 | D-16 `value` («ni la regla §3(e)»), `origin` («§3(e) excluida»), `note` y `reservation`; S-017 `notes` («§3(e) excluida por contradecir S-012 p. 453/462»); D-17 sigue `quarantine`; README/procedimiento | **CUMPLE** |
| C3 | Posiciones A de §5/`D105261E01` fuera y marcadas como contexto no convalidado | D-16 `value`, `origin`, `note`, `reservation`; S-017 `notes` («es §5, posiciones A, solo contexto no convalidado») | **CUMPLE** |
| C4 | Fuente no oficial (`user_provided_adaptation`), nunca «oficial» | S-017 title/publisher/notes: «copia local no oficial», «no es publicación oficial de Toyota ni está autorizada por Toyota», «Sigue siendo fuente NO oficial aportada por el usuario (user_provided_adaptation…)»; D-16 `label` «fuente no oficial» | **CUMPLE** |
| C5 | Uso interno/local, sin redistribución; declaración del usuario registrada, no verificada | S-017 `notes`; D-16 `reservation`; `pack.yaml` `blocked_by`/`source_policy`; README §4.2; procedimiento 84 | **CUMPLE** |
| C6 | Sin copiar texto ni ilustraciones | 0 archivos de imagen en el workspace; 0 archivos con nombres de figuras; figuras solo citadas por doc ID/figura/hash y descritas en palabras propias; citas textuales limitadas a rótulos breves y títulos de sección | **CUMPLE** |
| C7 | Aplicabilidad limitada a una única spec y a la unidad de referencia (2020/EE. UU./6AT/FA20) | D-16: `conditions` 2020/Estados Unidos/6AT/FA20/`applies_to_unit: true`; `note` aclara que los tokens son los de la unidad de referencia; única spec con `source_refs: [S-017]` (bundle) | **CUMPLE** |
| C8 | Reserva explícita con frase del usuario («se convalidan», 2026-12-15 ~17:50), ADR-0010 y T4; sin equivalencia técnica ni fuente oficial | D-16 `reservation` (vehicle.yaml:675-690) | **CUMPLE** |
| C9 | Sin equivalencia general BRZ↔GT86; GT86 intacto | GT86 hashes iguales a los de T4 (`pack.yaml d231afb92e9b…`, `vehicle.yaml dc817ea1c755…`, `sources.yaml 4e0f504a3987…`, `README.md 19f858cb3513…`, `procedimiento c3ef0c3d0a9e…`) y `pack_hash 5908cc34…` sin cambio; 3 archivos restantes con fecha 09:37 | **CUMPLE** |
| C10 | Nada más se eleva: D-17/18/19/20/23 `quarantine`; D-21/22 `unverified`; D-01…D-15 y 11 specs de aceite sin cambio | Bundle (12/6/5) y comparación estructural con la copia pre-T3: cuerpos de las 11 specs de aceite, D-12…D-15 y D-17…D-23 idénticos | **CUMPLE** |
| C11 | Pack y procedimiento no ejecutables | `pack.yaml`: `status: draft`, procedimiento `status: draft`, `executable: false`; bundle `status: draft` y `procedures: []`; procedimiento «No ejecutable» y «No debe usarse como guía de taller» | **CUMPLE** |
| C12 | Estado protegido declarado y ningún otro estado | `states.yaml`: un único estado `vehicle.supported_on_jack_stands` (`boolean`, `initial: false`, `protected: true`, `source_refs: [S-017]`) | **CUMPLE** |
| C13 | Sustitución por fuente oficial Subaru aplicable; S-016/S-017 pasarán a `deprecated` o la spec a `quarantine` si hay conflicto | Regla registrada en S-017 `notes` («Sustituir por fuente oficial Subaru aplicable cuando exista») y en D-16 `reservation`; sin fuente oficial aún | **CUMPLE** (regla registrada; acción futura) |
| C14 | Sin uso externo; licencias y derechos para cualquier distribución | S-017 `notes`, D-16 `reservation`, README §4.2, `pack.yaml` (prohibición de redistribución/publicación/comercialización; sin licencia ni autorización de Toyota) | **CUMPLE** |

## 3. Resultado de comandos, bundle, casos negativos y hashes propios

### 3.1 Comandos oficiales

- **`npm run validate:packs`:** exit 0.
  - BRZ: «Manifiesto: subaru-brz-zc6-2020 · versión 0.1.0-plan · estado draft»; «Recuentos: fuentes=7 · specs=23 · estados=1 · piezas=0 · herramientas=0 · consumibles=0 · procedimientos=0 · pasos=0 · diagnósticos=0 · assets=0»; «Resultado: VÁLIDO · errores=0 · avisos=0 · modo 2D»; `pack_hash: a5474d9b6efc4662d0185287a9cd622cb04d778c7a012ef34117968e7ba90c02`.
  - GT86: 0 errores, 1 aviso `E-UNIT vehicle.yaml#/unit_profile/engine_code:47`; fuentes=13 · specs=17 · estados=0; `pack_hash: 5908cc343d68ad6aa32ba4e75a70ecf365305da51a0302d8e99af9a9c5a47014` (idéntico a T4).
- **`npm test`:** exit 0; **103 tests, 103 pass, 0 fail, 0 cancelled, 0 skipped** (2,57 s). Incluye las pruebas reales de `tests/packs-reales.test.ts`, entre ellas «pack real BRZ: el bundle declara el aviso persistente íntegro desde README.md» y «pack real BRZ: el informe de sim-core para su pack_id incluye el aviso persistente íntegro», además de las pruebas de seguridad de `sim-core`.
- **CLI del compilador:** `node packages/pack-compiler/src/cli.ts vehicle-packs/subaru-brz-zc6-2020 --out %TEMP%\gt_t4b_verify_brz_6972 --json`: exit 0; `ok: true`; `errors: []`; `warnings: []`; 5 artefactos + `pack.hash` con `a5474d9b…`.
- **Bundle (`pack.bundle.json`):** `status: draft`; `schema_version: "0.1"`; `procedures: []`; recuentos 7 fuentes / 23 specs / 1 estado / 0 procedimientos; specs 12 `verified` / 6 `unverified` / 5 `quarantine`; fuentes S-011 `true`, S-012 `true`, S-013 `true`, S-014 `true`, S-015 `partial`, S-016 `false`, S-017 `true`; estado `vehicle.supported_on_jack_stands`: `boolean` / `initial: false` / `protected: true` / `source_refs: ["S-017"]`; aviso persistente `declared: true`, `source: "README.md"`, 1 párrafo, 343 caracteres, texto literal contractual; D-16 con `source_refs: ["S-017"]`; D-17…D-23 con `source_refs: ["S-016"]` y `applies_to_unit: false`.

### 3.2 Casos negativos (copias temporales; el pack real no se tocó)

| Caso | Cambio en la copia | Resultado |
|---|---|---|
| S-017 no aplicable | `applies_to_unit: true` → `false` en S-017 | exit 1; error `E-SOURCE sources.yaml#/sources/6/applies_to_unit`: «la fuente 'S-017' no tiene applies_to_unit: true; no puede respaldar una spec verified» |
| Condición de unidad incorrecta | D-16 `transmission: "6AT"` → `"6MT"` | exit 0; aviso `E-SPEC-COND vehicle.yaml#/candidate_specs/15/conditions` (solo sería error si un procedimiento ejecutable usara la spec) |
| Spec citando S-016 | D-16 `source_refs: [S-017]` → `[S-016]` | exit 1; error `E-SOURCE sources.yaml#/sources/5/applies_to_unit` (S-016 con `false` no puede respaldar una spec `verified`) |
| Estado con `initial` verdadero | `states.yaml` `initial: false` → `true` | exit 1; error `E-STATE-TYPE`: «el valor debe ser exactamente false» y «debe declararse con type: boolean, initial: false y protected: true» |
| Estado con tipo no booleano | `states.yaml` `type: boolean` → `number` | exit 1; error `E-STATE-TYPE` (type debe ser boolean en v0.1) |
| D-16 degradada | D-16 `status: verified` → `unverified` | exit 0; `ok: true`; 0 errores/0 avisos (el pack tiene 0 procedimientos estructurados que usen la spec; ver §5 y §6) |
| Sin `states.yaml` | `states.yaml` renombrado a `states.yaml.bak` | exit 0; `ok: true`; `states: 0` (sin procedimiento estructurado que referencie el estado; ver §5 y §6) |

Los dos últimos casos no producen error de compilación porque el pack BRZ no tiene ningún `Procedure` estructurado que use la spec o el estado; no son un defecto del pack, pero confirman que la garantía de «el motor no activa el estado sin la spec verificada» es de `sim-core` en tiempo de sesión (código y pruebas), no del compilador para este pack.

### 3.3 Fail-closed del motor (verificado en código y en la suite ejecutada)

- `packages/sim-core/src/engine.ts:993-1003`: un efecto sobre estado protegido exige `parameters.support_points` en el namespace `lift.support_points.*`; si falta o está fuera, bloqueo `E-SAFETY-GATE`.
- `packages/sim-core/src/engine.ts:1250-1285`: el efecto sobre estado protegido exige procedimiento `validated` y `executable: true`, check `tool_required` con herramienta `safety_equipment: true`, precondiciones no vacías y `support_points` del namespace; `domainStates` solo se asigna después de superar todas las comprobaciones.
- Pruebas de `packages/sim-core/test/security.test.ts` ejecutadas y en verde dentro de `npm test`: «spec verified ausente del bundle: start_session bloquea con E-REF sin efectos» (154), «spec no verified (unverified/quarantine/deprecated): bloquea E-SPEC-UNVERIFIED» (181), «spec no aplicable: applies_to_unit false o condiciones de unidad distintas bloquean E-SPEC-COND» (199), «gate de seguridad falso…» (324), «estado protegido: support_points fuera del namespace reservado o ausente bloquea E-SAFETY-GATE» (496), «estado protegido: sin EPI safety_equipment, sin precondiciones o sin tool_required bloquea E-SAFETY-GATE» (556), «efecto sobre estado no declarado: bloqueo fail-closed E-STATE-UNDECLARED sin aplicar efectos» (606).

### 3.4 Hashes SHA-256 propios y BOM/EOL

| Archivo | Bytes | SHA-256 | BOM | EOL |
|---|---:|---|---|---|
| `vehicle-packs/subaru-brz-zc6-2020/pack.yaml` | 35.287 | `302fc0535d24369ae4216b2a01bcca189ce69b457ec8b1b9f13f24c33655909b` | no | LF (0 CRLF) |
| `vehicle-packs/subaru-brz-zc6-2020/vehicle.yaml` | 82.329 | `e9115713d76e5b07f3df402e45195ece18eece3478fc741455a395205d786fee` | no | LF (0 CRLF) |
| `vehicle-packs/subaru-brz-zc6-2020/sources.yaml` | 48.805 | `00f1de8cc21d77d8e71a8e67d6fa2b097417036561e20f301933b0d1400bafa7` | no | LF (0 CRLF) |
| `vehicle-packs/subaru-brz-zc6-2020/states.yaml` | 784 | `e34a3cec18b9d9659f32cfba2c3c47c34db2d221d635aa1aafa97152eb6a2c33` | no | LF (0 CRLF) |
| `vehicle-packs/subaru-brz-zc6-2020/README.md` | 68.596 | `693b4ae230d02230e5369ec7c7a66414490b5a4bf40c9f15f1312101626776ac` | no | LF (0 CRLF) |
| `vehicle-packs/subaru-brz-zc6-2020/procedures/cambio-aceite-y-filtro.md` | 56.673 | `290cb2388a51196b568fbb7d1efcae1cdde66d1049d9cc72ba50991ddc5d17b0` | no | LF (0 CRLF) |
| `docs/adr/ADR-0010-convalidacion-puntos-apoyo-s016-brz-2020.md` | 20.347 | `3c80c1326a58b8ab41562dd37feae28711b8c5dc9415b0d40f3afc750b71ce52` | no | LF |
| `docs/reviews/2026-12-15-dictamen-t4-convalidacion-soportes-s016.md` | 56.742 | `8f59d53e6d04988dfb763aeffec74db2bfe16d419fd12058670fd7307415d3c0` | no | LF |
| `AGENTS.md` | 9.107 | `ff2dceb67badb37990717262eb39dbd107ee0e54449f5bbeeef8dbafb425c743` | no | LF |
| `docs/adr/ADR-0009-excepcion-fuente-usuario-app-t3portal-gt86.md` | 14.613 | `c7c8cd53a2e58fdc532ca1b0239e348bdac9f6040c38ae0459d9336344f728de` | no | LF |
| Pack BRZ `pack_hash` (compilador) | — | `a5474d9b6efc4662d0185287a9cd622cb04d778c7a012ef34117968e7ba90c02` | — | — |
| Pack GT86 `pack_hash` (compilador) | — | `5908cc343d68ad6aa32ba4e75a70ecf365305da51a0302d8e99af9a9c5a47014` | — | — |

Todos los hashes del pack BRZ y de ADR-0010 coinciden con los declarados en la ADR-0010 actualizada y con los de la entrega del Archivista. Los 5 archivos clave del GT86 conservan los prefijos de T4 (`d231afb92e9b` / `dc817ea1c755` / `4e0f504a3987` / `19f858cb3513` / `c3ef0c3d0a9e`); los otros 3 (`diagnostics/_plantilla.md 6f0931da79a4…`, `p0301-fallo-encendido.md 7da857b935e2…`, `procedures/_plantilla.md 9d6e53842d11…`) tienen fecha 09:37 y el `pack_hash` del GT86 es idéntico a T4.

### 3.5 Figuras locales de XF8S (rehash en solo lectura, sin copiar)

| Archivo local (app t3Portal-GT86.app) | SHA-256 propio | Coincide con S-017 / T4 |
|---|---|---|
| `images/D103831E01.png` | `711f5b7501de6315dfcc155b795b5ab61e9ddcf2651524cd2bea9912ef67ed51` | sí (`711f5b7501de…`) |
| `images/D105260E01.png` | `092691304170146eb9a48824fa9897d4f25c996c22dd5513aadbe01257c00009` | sí (completo) |
| `images/D105083E02.png` | `6d8219863d9e804a0d0a383d1f9a18ad40c501747fb63b7a8494b4f2ec8b8ece` | sí (`6d8219863d9e…`) |
| `images/D105261E01.png` | `45eeed77d4f031511afc5039229c17bf6fab99e2bdc3959a7d74b8272af90814` | sí (`45eeed77d4f0…`) |
| `xhtml/RM100000000XF8S.html` | `59b18ba3a0a00b00992cf16bf1aa4ac4ef9b846a12e0662f1adb9a5445f04a43` | sí (T4 §1.1) |

### 3.6 Comparación con la copia previa a T3 y alcance de los cambios

- La copia `%TEMP%\gt_t4_verify_brz_v1` (auditoría T4) contiene `pack.yaml` `2fed915658aca3f73dcb00dae7add5829b846fc6745e267fcd67abcb54dfdbf7`, `README.md` `bad8abdf470a…` y procedimiento `e5afbf267057…`: coinciden exactamente con los hashes pre-T3 que cita el dictamen T4.
- Comparación estructural `vehicle.yaml` (cuerpo de cada spec, sin comentarios ni listas adyacentes): **idénticos byte a byte** los cuerpos de las 11 specs de aceite, D-12…D-15 y D-17…D-23; solo D-16 cambia (respecto al borrador de T4, con mejoras de redacción permitidas por §3.2(b): títulos de sección en `origin` y «posiciones A de §5 fuera» en `reservation`), además de comentarios de cabecera y `pending`.
- Comparación estructural `sources.yaml`: S-011…S-015 idénticas; S-016 con metadatos idénticos (solo cambia `notes` y la política); S-017 nueva.
- Archivos del workspace modificados desde las 18:00: los 6 archivos del pack BRZ (18:12–18:19), el dictamen T4 (18:05, previo a T3) y ADR-0010 (18:21, actualización de Mavis con T4/T3). Ningún archivo de `docs/` (aparte de ADR-0010) ni de `visual/` cambió: T5 sigue pendiente.
- 0 archivos de imagen (`.png/.jpg/.jpeg/.webp/.gif/.bmp/.tif/.tiff`) en el workspace y 0 archivos con nombres `D105260E01*`, `D103831E01*`, `D105083E02*`, `D105261E01*`. Las menciones a `ADR-0010`/`S-017`/`D105260E01` fuera de `docs/reviews/` solo aparecen en AGENTS.md, ADR-0009, ADR-0010 y el pack BRZ.

### 3.7 Enlaces relativos

| Documento | Enlaces relativos | Rotos | Detalle |
|---|---:|---:|---|
| `docs/adr/ADR-0010-…md` | 18 | **7** | líneas 6 (×2), 48, 61, 62, 83 (×2), 85: usan `reviews/…` en vez de `../reviews/…` → resuelven a `docs/adr/reviews/` (no existe). Ver F-T4b-03 |
| `docs/adr/ADR-0009-…md` | 17 | 0 | — |
| `AGENTS.md` | 3 | 0 | — |
| `vehicle-packs/subaru-brz-zc6-2020/README.md` | 34 | 0 | — |
| `vehicle-packs/subaru-brz-zc6-2020/procedures/cambio-aceite-y-filtro.md` | 9 | 0 | — |
| `docs/reviews/2026-12-15-dictamen-t4-…md` | 5 | 0 | — |

## 4. Evaluación de G0-BRZ-05 y de G0-BRZ

### 4.1 G0-BRZ-05: los cinco extremos de §4.1 de T4

| # | Extremo §4.1 | Comprobación | Resultado |
|---|---|---|---|
| 1 | Spec `lift.support_points.jack_stand_locations_s016` en `verified` y aplicable a la unidad (2020/Estados Unidos/6AT/FA20, `applies_to_unit: true`), `source_refs: [S-017]`; S-017 `located` + `applies_to_unit: true` | `vehicle.yaml:662-692` (status 666, conditions 668-689, source_refs 692); `sources.yaml:680-713` (status 692, applies_to_unit 693); bundle: spec `verified` con `conditions` correctas y S-017 `located/true` | **VERIFICADO** |
| 2 | `vehicle.supported_on_jack_stands` declarado en `states.yaml` como `boolean`, `initial: false`, `protected: true` | `states.yaml:4-9`; bundle `states[0]`: `type: boolean`, `initial: false`, `protected: true`, `source_refs: ["S-017"]`; sin otros estados | **VERIFICADO** |
| 3 | Pack compilado sin `E-SOURCE`, `E-SPEC-UNVERIFIED`, `E-SPEC-COND`, `E-SAFETY-GATE` ni `E-STATE-*` (0 errores y 0 avisos en `validate:packs`) | `npm run validate:packs`: BRZ «VÁLIDO · errores=0 · avisos=0 · modo 2D», `pack_hash a5474d9b…`; `compile.report.json`: `ok: true`, `errors: []`, `warnings: []` | **VERIFICADO** |
| 4 | Prueba de que el motor no activa el estado sin la spec verificada | `engine.ts:993-1003` y `1250-1285` (asignación de `domainStates` solo tras superar namespace de `support_points`, procedimiento `validated/executable`, herramienta con `safety_equipment` + `tool_required` y precondiciones); pruebas de `security.test.ts` (154, 181, 199, 324, 496, 556, 606) en verde en `npm test` 103/103; bundle con estado `initial: false`/`protected: true` y 0 procedimientos (el pack no puede iniciar sesión alguna: `draft`, S-04). Los negativos de §3.2 muestran además `E-SOURCE` si S-017 deja de ser aplicable o si la spec cita S-016 | **VERIFICADO** |
| 5 | La fuente aplicable es distinta de S-011 (XF8S/S-017, por convalidación del usuario), con reserva de no oficial y no equivalencia técnica acreditada | D-16 `source_refs: [S-017]`; `origin` «S-016/S-017 · RM100000000XF8S…»; `reservation` y `note` con la convalidación del propietario (frase literal), ADR-0010 y dictamen T4; S-017 `notes` con alcance acotado y límites | **VERIFICADO** |

**G0-BRZ-05: CUMPLIDO** a la vista de los cinco extremos, con la naturaleza de la convalidación: aplicabilidad interna sustentada en la decisión del propietario (ADR-0010) y en el dictamen T4, no en una equivalencia técnica acreditada ni en fuente oficial Subaru aplicable (sustituible conforme a C13). Ello no cambia el estado del pack: sigue `draft` y el procedimiento `executable: false`.

### 4.2 G0-BRZ global: PARTIAL

| Criterio | Estado | Qué falta |
|---|---|---|
| G0-BRZ-05 | **CUMPLIDO** (esta re-auditoría) | Nada para el criterio; queda la sustitución por fuente oficial cuando exista (C13) y el seguimiento de los P3. |
| G0-BRZ-06 | **No cumple · abierto** | Precondiciones de arranque/comprobación de fugas con página; unión condicional modelada; dictamen de D-14/D-15; `Procedure`/`Step` estructurado. |
| G0-BRZ-07 | **No cumple · abierto** | `procedures/*.yaml`, `states.yaml` completo para el procedimiento, `visual_bindings.schematic_2d` para cada paso/objetivo, asset SVG original con licencia/origen/hash. |
| G0-BRZ-09 | **No cumple · abierto** | Resolución humana de los `quarantine` (D-17, D-18, D-19, D-20, D-23) y dictamen de D-15; coherencia textual tras T3. |
| G0-BRZ-03 | **Parcial** | Las 11 specs de aceite siguen `verified` condicionadas; la comprobación «ningún paso/parámetro/precondición depende de datos no verificados» solo puede cerrarse sobre el procedimiento estructurado, que no existe. |
| G0-BRZ-10 | **No cumple** | Requiere PASS de G0-BRZ; este informe no lo es. |
| 01, 02, 04, 08 | Sin cambio respecto de la auditoría previa | 01/04 cumplen; 02 cumple con reservas; 08 fase (b) cumplida y fase (c) pendiente. |

**G0-BRZ: PARTIAL · puerta abierta.** Un futuro PASS de G0-BRZ no equivale a `pack.status: validated` ni a procedimiento `executable: true`: esas transiciones requieren veredicto separado del Verificador conforme a ADR-0002/ADR-0003 y ADR-0008 §3.

## 5. Hallazgos (ordenados por severidad)

**P0:** ninguno. **P1:** ninguno. **P2:** ninguno. **P3:** cinco.

### F-T4b-01 · P3 · La frase histórica de T3 en las reservas de D-17…D-23 puede leerse como estado actual incorrecto

- **Condición que lo dispara:** leer `conditions.reservation` de cualquiera de D-17…D-23 (`vehicle.yaml:720-722`, `751-753`, `782-784`, `813-815`, `844-846`, `875-877`, `906-908`).
- **Impacto observado:** la frase «…D-16, D-21 y D-22 siguen unverified sin elevar y D-17, D-18, D-19, D-20 y D-23 están en quarantine con conflictos pendientes de resolución humana; ningún estado se eleva.» está en presente y afirma que **D-16 sigue unverified**, cuando D-16 es `verified` (`vehicle.yaml:666`) y `states.yaml` declara el estado protegido `vehicle.supported_on_jack_stands`. **Sí puede leerse como estado actual incorrecto** si se aísla la frase. Mitigantes que justifican P3 y no P2: (i) va precedida de «Dictamen QA T3 emitido el 2026-12-15 (…)» y de «Reserva (2026-12-15, ADR-0009)», de modo que en contexto es la síntesis del dictamen T3 en su fecha; (ii) solo aparece en candidatos `quarantine`/`unverified` que no se usan en simulación, checklist ni examen; (iii) la ficha de D-16, la cabecera, `pack.yaml`, README y procedimiento sí reflejan el estado vigente; (iv) el error, en todo caso, es conservador (presenta como no verificado algo verificado), no habilita ninguna acción insegura. Origen: T4 §3.2(b) indicó «No cambiar en `vehicle.yaml`: D-17…» y el Archivista lo cumplió; el residual procede de esa instrucción de T4, no de una desviación de T3.
- **Evidencia reproducible:** `vehicle.yaml:720-722` (y los otros seis pares); contraste con `vehicle.yaml:662-692` y `states.yaml:4-9`; `Select-String -Path vehicle-packs/subaru-brz-zc6-2020/vehicle.yaml -Pattern 'D-16, D-21 y D-22 siguen unverified sin elevar|ningún estado se eleva'` → 14 coincidencias en 7 bloques.
- **Corrección sugerida (no bloqueante; Archivista en próxima pasada):** calificar la frase como histórica («a la fecha del dictamen T3 (2026-12-15)») o sustituirla por el estado vigente («D-16 pasó a verified por ADR-0010/T4 vía S-017; D-21 y D-22 siguen unverified; ningún estado se activa: initial false»). Si se edita `vehicle.yaml`, recalcular `pack_hash` y comunicarlo para T5.

### F-T4b-02 · P3 · README §5.3 agrupa las tres figuras complementarias como «§5, posiciones A, solo contexto no convalidado»

- **Condición que lo dispara:** leer `vehicle-packs/subaru-brz-zc6-2020/README.md:125`.
- **Impacto observado:** la fila XF8S dice «…complementarias `D103831E01`, `D105083E02` y `D105261E01` (§5, posiciones A, solo contexto no convalidado)…». El paréntesis, colocado tras las tres figuras, puede leerse como que las tres pertenecen a §5/posiciones A y no están convalidadas; en realidad solo `D105261E01` es §5 (posiciones A); `D103831E01` es el detalle `*1 «Rubber Attachment»` de §3 y `D105083E02` es la figura de §4 (mismas cuatro posiciones, elevador de brazos oscilantes). El error va en dirección conservadora (podría hacer que un lector descarte figuras complementarias válidas como contexto), no habilita uso indebido. La fila S-017 (`README.md:127`), D-16 (`vehicle.yaml:667`), S-017 (`sources.yaml:710-712`) y el procedimiento (línea 62) sí distinguen correctamente cada figura. P3.
- **Evidencia reproducible:** `README.md:125` frente a `README.md:127` y `vehicle.yaml:667`.
- **Corrección sugerida (no bloqueante; Archivista):** reescribir el paréntesis como «complementarias `D103831E01` (detalle `*1` de §3), `D105083E02` (§4) y `D105261E01` (§5, posiciones A, solo contexto no convalidado)». Si se edita README, recalcular `pack_hash` (el aviso persistente no cambia si no se toca la línea 3).

### F-T4b-03 · P3 · Siete enlaces relativos rotos en ADR-0010

- **Condición que lo dispara:** seguir los enlaces a informes desde `docs/adr/ADR-0010-convalidacion-puntos-apoyo-s016-brz-2020.md` (o ejecutar un comprobador de enlaces).
- **Impacto observado:** 7 enlaces usan `](reviews/…` en lugar de `](../reviews/…`) y resuelven a `docs/adr/reviews/…`, que no existe: líneas 6 (2 enlaces), 48, 61, 62, 83 (2 enlaces) y 85, incluido el enlace al dictamen T4. Afecta a la trazabilidad/navegación de la ADR; sin impacto en compilación ni seguridad. El resto de ADR usan `../reviews/`.
- **Evidencia reproducible:** comprobador de enlaces: ADR-0010 18 enlaces relativos, 7 rotos; `Test-Path docs/adr/reviews` → `False`; `docs/adr/ADR-0010…md`:6,48,61,62,83,85.
- **Corrección exigida (Mavis, T5):** sustituir `](reviews/` por `](../reviews/` en esas siete apariciones.

### F-T4b-04 · P3 · ADR-0010 y AGENTS.md con estado de tareas desactualizado tras T3/T4

- **Condición que lo dispara:** leer `docs/adr/ADR-0010…md:63-64` y `AGENTS.md:26`.
- **Impacto observado:** (i) la tabla de implementación marca T3 «Hecho (2026-12-15)» pero T4 y T5 siguen «Pendiente de T3» cuando T3 ya está hecho, T4 de seguimiento se ha ejecutado con este informe y T5 está desbloqueada y pendiente; (ii) `AGENTS.md:26` sigue diciendo que la convalidación de ADR-0010 está «pendiente de dictamen QA; no eleva estados por sí sola», cuando el dictamen T4 se emitió (favorable con condiciones) y T3 se implementó con dictamen posterior. Un lector puede creer que falta el dictamen o que T5 depende aún de T3. Sin impacto de seguridad ni de compilación.
- **Evidencia reproducible:** `ADR-0010:3,63,64`; `AGENTS.md:26`.
- **Corrección exigida (Mavis, T5):** fila T4 → «Hecho (2026-12-15): informe `docs/reviews/2026-12-15-reauditoria-t3-pack-brz-soportes.md`, SHA-256 `<sha de este informe>`»; fila T5 → «Pendiente (T4 emitido; en ejecución por Mavis)»; actualizar `AGENTS.md:26` (p. ej. «convalidación acotada conforme a ADR-0010 y dictamen QA T4; no eleva nada por sí sola») y enlazar este informe desde ADR-0010 con `../reviews/`.

### F-T4b-05 · P3 · Sincronización documental T5 pendiente (docs/ y visual/ con el estado anterior a T3)

- **Condición que lo dispara:** buscar `ADR-0010`, `S-017`, `a5474d9b` o `states.yaml` en `docs/` y `visual/`.
- **Impacto observado:** `docs/00`, `docs/03`, `docs/04`, `docs/07`, `docs/08`, `docs/fuentes.md`, `docs/schemas/README.md`, README raíz y `visual/garage-twin-plan.html` siguen describiendo el estado previo: `pack_hash 4582b79fbc08…` y 6 fuentes en docs/00 y docs/03; hashes pre-T3 (`2fed915658ac`…) en docs/04:53; «ADR-0001…ADR-0009» en README raíz:5,74; tabla de ADR de docs/03 terminando en ADR-0009 (línea 351); `docs/fuentes.md:20` sin fila S-017; `docs/schemas/README.md:26` dice «`states.yaml` (futuro, aún no existe)»; `visual/garage-twin-plan.html:1001` con el estado anterior. No es un defecto de T3: es la tarea T5 de Mavis, pendiente y no ejecutada. No bloquea T3 ni G0-BRZ-05, pero impide declarar sincronizado el estado documental.
- **Evidencia reproducible:** `README.md:5,74`; `docs/03-arquitectura.md:194,201,351`; `docs/00-resumen-ejecutivo.md:48`; `docs/04-hoja-de-ruta.md:53`; `docs/fuentes.md:20`; `docs/schemas/README.md:26`; `docs/07-calidad-seguridad-legal.md:89`; `visual/garage-twin-plan.html:1001`; búsqueda de `ADR-0010`/`S-017`/`D105260E01`: solo AGENTS.md, ADR-0009, ADR-0010 y el pack BRZ.
- **Corrección exigida (Mavis, T5):** sincronizar todo lo indicado en la fila T5 de ADR-0010 con S-017 (fila nueva en `docs/fuentes.md`), D-16 `verified`, `states.yaml` existente, `pack_hash a5474d9b…`, 7 fuentes/23 specs (12/6/5)/1 estado, G0-BRZ-05 cumplido, G0-BRZ PARTIAL, vínculo a este informe y precisión F-T4-03.

### Residuales de T4

- **F-T4-01 y F-T4-02 (P2 preventivos):** implementados correctamente (S-017 separada; S-016 `false`; D-16 cita solo S-017; §3(e) y posiciones A excluidas y marcadas; negativos `E-SOURCE` y `E-SPEC-COND` de §3.2). **Cerrados.**
- **F-T4-03 (P3):** corregido en `ADR-0010:17` y no atribuido un gato a `D103831E01` en la spec, S-017, README ni procedimiento. **Cerrado.**
- **F-T4-04 (P3):** sigue abierto como F-T4b-05 (T5 pendiente).
- **R-1, R-2, R-3:** cerrados en T4; sin cambio. **R-4** (rutas locales con nombre de usuario en `locator` de S-016/S-017): informativo, amparado por el uso interno.

## 6. Qué queda sin verificar y qué se necesita para verificarlo

| Extremo no verificado en esta pasada | Qué se necesita |
|---|---|
| Aplicabilidad física real de las cuatro posiciones de un 86 MY 2017 EE. UU. a un BRZ 2020 EE. UU. 6AT/FA20 | Documentación oficial Subaru aplicable (servicio/boletín) que documente los puntos de apoyo del BRZ 2020; la convalidación del usuario es una decisión de riesgo interna, no una verificación técnica. |
| Reextracción directa de S-011 y S-012 | Disponer de librería PDF en el entorno o abrir los PDF localmente; en esta pasada se toma la evidencia ya verificada por QA el 2026-12-15 y el registro del pack. |
| Sesión real de `sim-core` con el bundle BRZ | El bundle tiene 0 procedimientos estructurados (`procedures: []`): no puede iniciarse sesión. El fail-closed se verificó por `engine.ts:993-1003,1250-1285`, las pruebas de `security.test.ts` (103/103) y el bundle (estado `initial: false`/`protected: true`). Se requiere G0-BRZ-06/07 (`Procedure`/`Step`, herramientas, bindings 2D) para una prueba end-to-end. |
| Comportamiento del compilador al degradar D-16 o retirar `states.yaml` | En copia temporal ambos casos compilan con 0 errores porque no hay procedimiento estructurado que use la spec o el estado (§3.2). El bloqueo efectivo es de `sim-core` en sesión; cuando exista el procedimiento estructurado, `E-SPEC-UNVERIFIED`/`E-STATE-UNDECLARED` serán aplicables en compilación. No se ejecutó `npm test` contra las copias temporales (la suite apunta a los packs reales). |
| Licencias y derechos de autor | Aclaración del usuario y asesoría legal antes de cualquier uso externo; no es objeto de este dictamen. |
| UI/checklist exportable y visualización 2D/3D | No existen todavía (fase (c)); objeto de G0-BRZ-07/08 y fases posteriores. |

## 7. Responsables y siguientes pasos

| Responsable | Acción |
|---|---|
| **Archivista de Vehicle Packs** (`gt86-archivist`) | T3 aceptada (PASS con observaciones P3 no bloqueantes). Correcciones P3 recomendadas en próxima pasada: F-T4b-01 (frase histórica en reservas de D-17…D-23, `vehicle.yaml:720-722`…`906-908`) y F-T4b-02 (`README.md:125`). Si las aplica: reejecutar `npm run validate:packs` y `npm test`, comunicar el nuevo `pack_hash` y hashes, y pedir a Mavis que actualice las referencias en T5. No cambiar D-17…D-23 de estado ni tocar GT86. |
| **Mavis** | T5: sincronizar `docs/00`, 03, 04, 07, 08, `docs/fuentes.md` (S-017), `docs/schemas/README.md` (`states.yaml` ya existe), README raíz (`pack_hash a5474d9b…`, ADR-0010), `visual/garage-twin-plan.html` y `AGENTS.md:26`; en ADR-0010 corregir los 7 enlaces `reviews/`→`../reviews/`, actualizar filas T4 (Hecho, con este informe y su SHA-256) y T5 (pendiente/en ejecución) y registrar este informe. No declarar G0-BRZ cerrado. |
| **Verificador de Seguridad y Calidad** | QA futuro: G0-BRZ-06, 07 y 09 (y 03 sobre el procedimiento estructurado; 10 tras PASS de G0-BRZ). Cualquier transición a `validated` o `executable: true` exige veredicto separado; no se otorga en este informe. |
| **Usuario / propietario** | Aportar documentación oficial Subaru aplicable para sustituir o revisar S-017 y la convalidación (C13: S-016/S-017 pasarían a `deprecated` conservando el rastro); no usar el pack como guía de taller real; cualquier uso externo exige aclarar licencias y derechos de autor (C14). |

## Anexo A. Comandos reproducibles

```powershell
# Desde la raíz del workspace
npm run validate:packs
npm test

# Hashes SHA-256 propios de los 6 archivos del pack
Get-ChildItem -LiteralPath 'vehicle-packs/subaru-brz-zc6-2020' -Recurse -File |
  ForEach-Object { (Get-FileHash -Algorithm SHA256 -LiteralPath $_.FullName).Hash.ToLower() + '  ' + $_.Name }

# BOM / EOL de un archivo del pack (repetir por archivo)
$b = [IO.File]::ReadAllBytes((Resolve-Path 'vehicle-packs/subaru-brz-zc6-2020/states.yaml'))
$t = [Text.Encoding]::UTF8.GetString($b)
"BOM=$($b[0] -eq 0xEF -and $b[1] -eq 0xBB -and $b[2] -eq 0xBF) CRLF=$(([regex]::Matches($t, "`r`n")).Count) LF=$(([regex]::Matches($t, "(?<!`r)`n")).Count)"

# Compilación con artefactos + JSON en carpeta temporal FUERA del workspace
$out = Join-Path $env:TEMP 'gt_t4b_verify_brz_6972'
node packages/pack-compiler/src/cli.ts vehicle-packs/subaru-brz-zc6-2020 --out $out --json
Get-Content -LiteralPath (Join-Path $out 'pack.hash') -Raw
Get-Content -LiteralPath (Join-Path $out 'compile.report.json') -Raw

# Figuras locales de XF8S (solo lectura; no copiar)
$base = 'C:/Users/usuario/Documents/DATASET GT86/t3Portal-GT86.app/t3Portal-GT86.app/Contents/Resources/app.nw/t3Portal/document/rm/RM2760U'
'D103831E01.png','D105260E01.png','D105083E02.png','D105261E01.png' |
  ForEach-Object { (Get-FileHash -Algorithm SHA256 -LiteralPath "$base/images/$_").Hash.ToLower() + '  ' + $_ }

# Búsqueda de imágenes copiadas en el workspace (debe dar 0 resultados)
Get-ChildItem -Recurse -File -Include *.png,*.jpg,*.jpeg,*.webp,*.gif,*.bmp,*.tif,*.tiff |
  ForEach-Object { $_.FullName }

# Frase histórica en reservas de D-17…D-23 (F-T4b-01)
Select-String -LiteralPath 'vehicle-packs/subaru-brz-zc6-2020/vehicle.yaml' -Pattern 'D-16, D-21 y D-22 siguen unverified sin elevar|ningún estado se eleva'

# Enlaces relativos de ADR-0010 (F-T4b-03)
Select-String -LiteralPath 'docs/adr/ADR-0010-convalidacion-puntos-apoyo-s016-brz-2020.md' -Pattern '](reviews/'
Test-Path -LiteralPath 'docs/adr/reviews'   # False
```

Los casos negativos se ejecutaron sobre copias del pack en `%TEMP%\gt_t4b_neg` (S-017 `false`, D-16 `6MT`, D-16 citando S-016, `states.yaml` con `initial: true`, `states.yaml` con `type: number`, D-16 degradada a `unverified`, `states.yaml` renombrado); ninguna copia forma parte del entregable y el pack real no se modificó. La comparación estructural pre-T3 usó la copia `%TEMP%\gt_t4_verify_brz_v1` de la auditoría T4 (cuyos `pack.yaml`, `README.md` y procedimiento coinciden con los hashes pre-T3 del dictamen T4).

---

**Resumen del dictamen:** implementación T3 **PASS con observaciones P3 (no bloqueantes)**; sin P0, P1 ni P2. **G0-BRZ-05: CUMPLIDO** (5/5 extremos; convalidación interna no oficial). **G0-BRZ: PARTIAL** (06, 07, 09 abiertos; 03 parcial; 10 no cumplible). El pack sigue `draft` y el procedimiento `executable: false`; no se otorga `validated` ni `executable: true`. T5 (Mavis) sigue pendiente.
