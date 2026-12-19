# Auditoría QA 2026-12-15 · Correcciones de la auditoría de pivote BRZ, núcleo/compilador (fase (b)) y excepción ADR-0009

- **Fecha:** 2026-12-15
- **Auditor:** Verificador de Seguridad y Calidad (`qa-safety-verifier`), auditoría independiente. No ha editado el entregable; este informe es el único artefacto escrito.
- **Alcance:** verificar con evidencia propia las correcciones P2-1, P2-2, P2-3, P3-1, P3-2 y P3-3 derivadas de [la auditoría de pivote BRZ del 2026-12-15](2026-12-15-auditoria-pivote-brz-nucleo-adr-0009.md) (PARTIAL, sin P0/P1; informe anterior intacto, SHA-256 `e3efefd48a80…`), y reevaluar los cuatro ámbitos y la puerta **G0-BRZ**. No se reabren los informes históricos de cierre del pack ni del GT86.
- **Workspace:** `C:/Users/usuario/.minimax/sessions/mvs_cbf270f6666246579be86eabc3e614a5/workspace`
- **Método:** revisión de archivos y líneas; SHA-256 propio; `npm test` y `npm run validate:packs`; compilación CLI con `--out` en `%TEMP%`; pruebas manuales de la guardia `--out` sobre el pack real con instantánea antes/después; validación independiente con Python 3 + PyYAML + `jsonschema` (`Draft202012Validator` + `FormatChecker`); comparación del parser YAML propio con PyYAML en los 6 YAML de ambos packs; lectura de pruebas y documentación; higiene global (BOM, EOL, enlaces relativos, tokens con forma de VIN, hashes).
- **Límites:** los PDF S-011…S-014 y la app S-016 no están en el workspace: no se han releído las fuentes primarias ni se ha re-verificado su contenido; no hay Git ni copia anterior para diferenciar literalmente los cambios; no existe UI ni checklist exportable separada (fase (c)); no se ejecutó `npm install` ni se instaló software.

## Veredicto por área

| Área | Veredicto | Resumen |
|---|---|---|
| Pivote y documentación (pivote-documental) | **PASS con observaciones P3** | P2-2 cerrado; P3-2/P3-3 cerrados en lo sustantivo; pivote coherente en ADR-0008/0007/0001/0009, AGENTS, README, docs 00/03/04/05/07/08, fuentes y vista visual; 0 enlaces relativos roto reales; quedan restos P3 de estado/hashes (H-1, H-2, H-5), sin impacto en ejecución ni seguridad. |
| Pack BRZ (`subaru-brz-zc6-2020`) | **PARTIAL** | P2-2 y P2-3 cerrados y verificados; 0 errores de esquema/compilador; 11 `verified` condicionadas intactas (R-1 + cautela de mercado), 7 `unverified` y 5 `quarantine`, S-016 `applies_to_unit: false`, 6 fuentes, 23 specs, 14 `pending`; sin P0/P1/P2 abiertos. G0-BRZ sigue abierto por criterios 05, 06 y 07 incumplidos, 03 y 09 parciales y 10 no cumplible; residual H-3. |
| Núcleo y compilador (fase (b)) | **PASS con observaciones P3** | P2-1 y P3-1 cerrados; `npm test` 103/103 en verde; `npm run validate:packs` exit 0 (BRZ 0 errores/0 avisos, GT86 1 aviso `E-UNIT`); determinismo byte a byte; guardia `--out` robusta en Windows; 6 YAML con 0 diferencias frente a PyYAML y 0 errores de `jsonschema`; observación P3 de fuerza de la prueba del aviso (H-4). |
| Excepción ADR-0009 (S-016) | **PASS con observaciones P3** | P2-3 cerrado; T1/T3 actualizados; S-016 admitida solo como fuente no oficial aportada por el usuario, aplicabilidad al BRZ 2020 no, `applies_to_unit: false`, sin elevar estados; D-17…D-20 y D-23 en `quarantine`, D-16/D-21/D-22 `unverified`; política de excepción coherente en `sources.yaml`, `pack.yaml`, README y procedimiento; residual H-3. |
| **G0-BRZ** | **PARTIAL · puerta abierta (no PASS)** | Criterios 01, 02 (con reservas registradas), 04 y 08 (fase (b) con observaciones) cumplen; 03 y 09 parciales; 05, 06 y 07 no cumplen; 10 no puede cumplirse sin PASS de G0-BRZ. Un eventual PASS de G0-BRZ no equivaldría a `validated` ni a `executable: true`. |

No hay hallazgos **P0**, **P1** ni **P2** abiertos en esta re-auditoría. Los hallazgos abiertos son **P3** (H-1…H-5).

## 1. Comprobaciones realizadas y cierre de hallazgos anteriores

### P2-1 · Guardia `--out` del CLI en Windows — **CERRADO**

- **Hechos verificados:**
  - `packages/pack-compiler/src/cli.ts:6` importa `realpathSync`; `resolveRealPath` (`:74-90`) resuelve el ancestro existente más cercano con `realpathSync.native` y reañade los segmentos pendientes; `isSameOrInside` (`:94-104`) pliega a minúsculas en `win32`, usa `path.relative` y rechaza `..` y rutas absolutas; `packReal` (`:135-142`), `outReal` y comprobación (`:144-151`) devuelven «Error de uso: --out no puede estar dentro del pack (…)»; la comprobación de `--out` existente que no es directorio (`:152-164`) devuelve exit 2 antes de escribir.
  - `tests/cli.test.ts` contiene el test de Windows (omitido fuera de `win32`) con 4 casos: `--out` dentro del pack con otra caja, pack en otra caja, ancestro existente interior en otra caja con subdirectorio nuevo y control fuera del pack con otra caja permitido.
  - **Pruebas propias sobre el pack real** (instantánea de los 5 archivos antes y después): `VEHICLE-PACKS/SUBARU-BRZ-ZC6-2020/out`, `VEHICLE-PACKS/SUBARU-BRZ-ZC6-2020/PROCEDURES/out-nuevo`, `vehicle-packs/subaru-brz-zc6-2020/../subaru-brz-zc6-2020/out` y `vehicle-packs/subaru-brz-zc6-2020/../subaru-brz-zc6-2020` → todas **exit 2** con el mensaje de error de uso; el pack conserva exactamente sus 5 archivos y los SHA-256 son idénticos antes y después.
  - **Pruebas adicionales (spawnSync, temporales en `%TEMP%`):** `--out` fuera del pack con otra caja y pack pasado como `VEHICLE-PACKS/SUBARU-BRZ-ZC6-2020` → exit 0 y 5 artefactos; dos ejecuciones idénticas byte a byte (`assets.manifest.json 86d138eddbf4036e`, `compile.report.json 89aabcd4e868f905`, `pack.bundle.json 36e3955183f42a12`, `pack.hash daff159ccf76b69f`, `search.index.json b46a626b23898ab6`); `--out` apuntando a un archivo existente → exit 2 «Error de E/S: --out existe y no es un directorio» con archivo intacto; prefijos hermanos `pack-out`/`PACK-OUT2` en copia temporal → exit 0 (sin falso positivo).
- **No verificado (borde, no bloqueante):** symlinks/junctions, nombres cortos 8.3, rutas UNC o unidades de red y sufijos de punto/espacio en Windows no se han probado; no se observa defecto en el código revisado.
- **Veredicto:** cerrado; sin regresión.

### P2-2 · Aviso persistente y G0-BRZ-08 — **CERRADO (G0-BRZ-08 cumple en fase (b) con observación P3)**

- **Literal vigente (idéntico en las cuatro ubicaciones):** «Modelo de trabajo inicial Subaru BRZ 2020 (ZC6, EE. UU., 6AT/FA20). No es tu Toyota GT86 2019 ni sustituye al manual de tu coche. Paquete de formación/desarrollo fail-closed: no se declara equivalencia técnica ni aplicabilidad a la unidad real. Uso interno/local; R-1 no es una licencia; sin autorización de comercialización ni redistribución.»
- **Evidencia de ubicaciones:**
  - Primer blockquote del README del pack: `vehicle-packs/subaru-brz-zc6-2020/README.md:3` (literal exacto; antiguo «modelo de referencia provisional» ausente de esa ubicación y solo presente en el título del enlace a ADR-0007 en `:155`).
  - `pack.yaml:18` (`title`, tras el prefijo «Subaru BRZ 2020 (ZC6) · pack de referencia provisional — ») y `:20-25` (`description`, tras la primera frase); `vehicle.yaml:28` (`identity.model_years_note`); cabecera del procedimiento `procedures/cambio-aceite-y-filtro.md:3`.
  - Bundle compilado (CLI a `%TEMP%`): `bundle.id = subaru-brz-zc6-2020`, `pack_hash 839af8dc719c…`, `persistent_notice.declared = true`, `source = "README.md"`, texto normalizado **idéntico** al literal.
- **Pruebas automáticas:** `tests/packs-reales.test.ts:126-131` (literal y normalizador), `:134-156` (bundle real BRZ y artefacto `pack.bundle.json`) y `:158-241` (informe `sim-core` con bundle real y `pack_id: subaru-brz-zc6-2020`; comprueba `notice_included`, `declared`, `source`, encabezado antes de `## Sesión` y bloque de cita con el literal). No son complacientes con el literal antiguo (la aserción `.includes` fallaría si el aviso se sustituyera), aunque su fuerza es mejorable (H-4).
- **Contrato:** `docs/03-arquitectura.md:203` fija el literal y las cuatro ubicaciones obligatorias: UI de sesión (1) y biblioteca/ficha (2) en fase (c); checklist exportable (3) e informe Markdown/JSON (4) comprobados ya en fase (b) sobre el pack real; el único artefacto actual es el informe de `sim-core` con su sección de checklist.
- **Veredicto:** cerrado en fase (b); `docs/04-hoja-de-ruta.md:57` lo refleja y deja para fase (c) la UI y el checklist exportable separado. No procede exigir UI en fase (b).

### P2-3 · Estados de candidatos S-016 y coherencia del pack — **CERRADO (residual H-3)**

- **Evidencia (validación independiente y lectura):**
  - `vehicle.yaml` → `candidate_specs`: 23 specs; `{'verified': 11, 'unverified': 7, 'quarantine': 5}`.
  - 11 `verified` (D-01…D-11) conservan valor, estado, `source_refs: [S-011]`, `applies_to_unit: true` y condiciones: 5,4 L con filtro; 5,2 L sin filtro; SAE 0W-20 sintético; API SN/SN PLUS «Resource Conserving» o ILSAC GF-5; par del tapón 41,7 N·m; par de la unión 45 N·m; par del filtro 14 N·m; SST 18332AA020; fórmula de llave; L1 0,08 m; junta no reutilizable.
  - `unverified` (7): D-12 `maintenance.engine_oil.interval_normal` y D-13 `maintenance.engine_oil.interval_severe` (S-014); D-14 `engine.oil.refill_low_to_full` y D-15 `engine.oil.level_check_wait_time` (S-011/S-012); D-16 `lift.support_points.jack_stand_locations_s016`, D-21 `engine.oil.capacity_dry_fill_s016` y D-22 `engine.oil.filter_union_socket_s016` (S-016).
  - `quarantine` (5): D-17 `lift.jacking.preconditions_s016`, D-18 `engine.oil.drain_plug_torque_s016`, D-19 `engine.oil.filter_sst_s016`, D-20 `engine.oil.quality_s016` y D-23 `engine.oil.drain_sequence_s016` (S-016); notas de las 5 con «Candidato en quarantine (dictamen QA 2026-12-15…)» y motivo de conflicto.
  - `sources.yaml`: 6 fuentes; `S-016` en `:480`, `applies_to_unit: false` en `:493`, `type: service_manual`, `status: located`; política de excepción en `:7-11` y `:36-56`. Resto: S-011/S-012/S-013/S-014 `applies_to_unit: true`, S-015 `partial`.
  - `pack.yaml`: `status: draft`; `maint.oil_and_filter` en `draft`/`executable: false`; `quality.last_reviewed: 2026-12-15`, `last_review_report` = informe de cierre previo (sin cambio, correcto); `pending` en `vehicle.yaml` = 14 entradas; comentarios (`pack.yaml:7-12`), listas (`:49-55`, `:66-67`, `:107-115`) y `source_policy` (`:121`) actualizados a 7 `unverified`/5 `quarantine` y dictamen T3; `open_blockers` coherente.
  - README del pack y procedimiento actualizados con 3 `unverified` + 5 `quarantine` de S-016 y «dictamen QA 2026-12-15».
  - `docs/03-arquitectura.md:201`, README raíz `:5`, `docs/00:46`, `docs/04:48`, `docs/fuentes.md:11/20`, `visual/garage-twin-plan.html:1001/1016` y `docs/08:14` reflejan 11/7/5 (con restos de redacción en H-2).
- **Residual H-3:** el campo `conditions.reservation` de las 8 specs S-016 (incluidas las 5 en `quarantine`) conserva «candidato unverified de S-016» y «pendiente de dictamen del Verificador (ADR-0009 T3)» (p. ej. `vehicle.yaml:605-618`, y en las líneas de inicio 631, 657, 683, 709, 735, 761 y 787). No altera estados ni el bloqueo fail-closed; es contradicción textual P3.
- **Veredicto:** cerrado; H-3 se registra como P3.

### P3-1 · Parser YAML plegado — **CERRADO**

- `packages/pack-compiler/src/yaml.ts:145-181` reescribe `foldLines` según YAML 1.2 §8.1.3 (estado `prev: none|text|more`, contador de líneas en blanco, conservación de líneas iniciales y finales).
- `packages/pack-compiler/test/yaml.test.ts:210-299`: patrón real de `notes`, ejemplo *Folded Scalar* de YAML 1.2 (`:240-270`, salida coincidente con PyYAML) y casos `blankThenMore` (clip/strip/keep); párrafos previos sin cambio.
- **Comparación independiente con PyYAML** de los 6 YAML de ambos packs (3 del BRZ + 3 del GT86): **6/6 idénticos, 0 diferencias** (antes había 1 diferencia en `sources.yaml`). Sin cambios de significado en el resto de escalares.
- **Veredicto:** cerrado.

### P3-2 · Sincronización de documentación de fase (b) — **CERRADO con residuales H-1/H-5**

- Verificado: `docs/03-arquitectura.md:51-66` (notas de fase (b) en Zod/JSON Schema, Vitest→`node:test`, pnpm→npm workspaces); `docs/03:323-326` (51 pruebas en `sim-core`, 29 en `pack-compiler` + CLI e integración); `docs/03:341-351` (cabecera «fase (b) entregada» y filas ADR-0001…ADR-0004/0008/0009 actualizadas); `docs/schemas/README.md:244` (fase (b) aporta compilador/validador sin Zod y pruebas); `docs/adr/ADR-0008…:3` (PARTIAL, sin P0/P1; correcciones en curso); `docs/adr/ADR-0009…:49-51` (T1 y T3 «Hecho (2026-12-15)»); `docs/05-agentes.md:26` (esqueleto del núcleo entregado en fase (b)).
- Residuales: H-5 (redacción «implementación pendiente; sección 12» en `docs/03:65`, «su esquema llegará con el compilador» en `docs/schemas/README.md:242` y descriptor «pack de referencia provisional» en títulos).

### P3-3 · Sincronización de fuentes y excepción ADR-0009 — **CERRADO (residual H-2)**

- Verificado: `docs/fuentes.md:11` (dictamen QA del pivote, 3/5, re-auditoría pendiente pre-informe), `:15` (S-011 con declaración y 11 specs + D-12…D-15), `:20` (S-016: no oficial, `applies_to_unit: false`, dictamen T3, 3/5), `:110` (cláusula de la «Única excepción acotada» con ADR-0009, uso interno, sin redistribución ni copia, nunca oficial); `sources.yaml:95` y `vehicle.yaml:55` aún con «pendiente de dictamen QA» para identidad/mercado (H-2).
- **Veredicto:** cerrado; H-2 se registra como P3.

## 2. Estado de la puerta G0-BRZ (criterios ADR-0008 §3)

| Criterio | Estado | Evidencia y motivo |
|---|---|---|
| G0-BRZ-01 Unidad y alcance | **Cumple** | `vehicle.yaml` `unit_profile` `incomplete`, 2020/EE. UU./6AT/FA20, `private_vin_ref: null`; alcance `maint.oil_and_filter`; 6MT y frenos fuera. |
| G0-BRZ-02 Identidad y mercado | **Cumple con reservas registradas** | El pack registra el dictamen (`vehicle.yaml:816`: «G0-BRZ-02 se da por cumplido con reservas registradas»); edición EE. UU. 2020 acreditada por S-012/S-013/S-014 (URL + fecha); ZC6 solo por S-015 (Japón, aplicabilidad parcial); «primera generación» declarado con cautela. Quedan textos superados en otros documentos (H-2). |
| G0-BRZ-03 100 % de specs críticas | **Parcial** | D-01…D-11 `verified` condicionadas (R-1 + cautela), 0 errores `E-*`, ningún paso ejecutable usa `unverified`/`quarantine`; al no existir `Procedure` estructurado, la comprobación de que ningún paso/parámetro/precondición dependa de datos no verificados es hoy vacía y deberá repetirse al redactarlo. |
| G0-BRZ-04 R-1 y uso interno | **Cumple** | R-1 en `sources.yaml`, reservas de las 11 specs, `pack.yaml:121` y README del pack; declaración del usuario 2026-12-15 registrada; licencia externa pendiente, sin comercialización ni redistribución. |
| G0-BRZ-05 Soportes de gato (S-02) | **No cumple · abierto** | No existe spec `lift.support_points.*` `verified` aplicable; D-16 (`unverified`) y D-17 (`quarantine`) son de S-016 (86 MY 2017 EE. UU., no oficial, `applies_to_unit: false`); la ilustración XF8S no basta como localización; sin `states.yaml` con `vehicle.supported_on_jack_stands`. El motor bloquea (pruebas de seguridad), pero falta el lado del pack. |
| G0-BRZ-06 Secuencia completa | **No cumple · abierto** | S-011 pp. 1178–1180 no contienen el paso de vaciado/instalación del tapón ni precondiciones de arranque; LU-2 y la espera (D-15: «Five minutes» frente a «more than five minutes») siguen `unverified`; S-016 aporta solo candidatos sin aplicabilidad, con D-18/D-19/D-20/D-23 en `quarantine`; la unión condicional («Perform this operation as necessary») no está modelada en un procedimiento estructurado. |
| G0-BRZ-07 Procedimiento estructurado, estados y 2D | **No cumple · abierto** | Solo existe el borrador Markdown; no hay `procedures/*.yaml`, `states.yaml`, `visual_bindings`, SVG dentro del pack ni licencia de asset registrada. El wireframe, contrato y SVG original siguen en `packages/viewer-2d/`. |
| G0-BRZ-08 Mecanismo del aviso persistente | **Cumple en fase (b) con observaciones P3** | Aviso como dato en metadatos, bundle exacto (`persistent_notice`), contrato de ubicaciones (`docs/03:203`), prueba real del bundle y del informe BRZ (`tests/packs-reales.test.ts:134-241`); UI y checklist exportable separado quedan en fase (c) según el propio contrato. Observación H-4. |
| G0-BRZ-09 Cero contradicciones críticas | **Parcial · no cumple** | Los conflictos ya no están en estado activo: D-17, D-18, D-19, D-20 y D-23 están en `quarantine` (S-06, bloqueados) y D-15 es `unverified`; pero `quarantine` no está resuelto (resolución humana pendiente) y D-15 sigue pendiente de dictamen, por lo que el criterio que exige «sin conflictos abiertos … quarantine resuelto» no se cumple todavía. El pack valida sin errores y es coherente con `draft`. |
| G0-BRZ-10 Auditoría QA sin P0/P1 y PASS | **No cumple** | Este informe no abre P0/P1, pero emite PARTIAL: no hay PASS de G0-BRZ porque 05, 06 y 07 siguen abiertos y 03 y 09 parciales. |

**Veredicto G0-BRZ: PARTIAL — puerta abierta.** No procede PASS. El pack debe seguir `draft`, el procedimiento `executable: false` y sin `blocked_by` nuevos. Un futuro PASS de G0-BRZ no equivaldría a `validated` ni a `executable: true`: esa transición exige veredicto separado del Verificador (ADR-0008 §3, ADR-0002/ADR-0003).

## 3. Hallazgos residuales y nuevos

### H-1 · P3 · Hash obsoleto de ADR-0008 en la hoja de ruta y el backlog

- **Condición que lo dispara:** leer la tabla de entregables de `docs/04` o el estado de GT-102 tras la edición de ADR-0008.
- **Impacto observado:** trazabilidad imprecisa: se cita `eb3bfce38e5e` como hash de ADR-0008, pero el archivo actual tiene SHA-256 `dd8ce26ee501` (cambió al actualizar su estado). No afecta a ejecución ni a seguridad.
- **Evidencia reproducible:** `docs/04-hoja-de-ruta.md:52` y `docs/08-backlog-mvp.md:15` (`eb3bfce38e5e`); `sha256(ADR-0008)` = `dd8ce26ee501…`.
- **Corrección sugerida:** sustituir el hash citado por `dd8ce26ee501` (o indicar «hash en el momento del pivote» si se quiere conservar el histórico) y recalcularlo tras cualquier nueva edición del ADR.

### H-2 · P3 · Textos de estado superados sobre identidad/mercado y «pendiente de dictamen QA»

- **Condición que lo dispara:** contrastar los documentos de estado con el dictamen G0-BRZ-02 de la auditoría inicial («cumple con reservas registradas») y con la emisión del dictamen del pivote.
- **Impacto observado:** el lector puede creer que la identidad/mercado sigue sin dictamen o que el aviso persistente sigue como bloqueo, contradiciendo el estado registrado en `vehicle.yaml:816` y la verificación de esta re-auditoría. No eleva ni desciende estados; el pack sigue `draft`. Sin impacto de seguridad.
- **Evidencia reproducible:**
  - `docs/03-arquitectura.md:201` («bloqueos (… identidad y mercado con evidencia, … aviso persistente verificable) permanecen»).
  - `docs/03-arquitectura.md:357` («G0-BRZ queda pendiente de dictamen QA») y `:362` (decisión abierta 2: confirmar identidad y mercado).
  - `docs/04-hoja-de-ruta.md:72` («Identidad y mercado: … pendientes de dictamen QA»).
  - `README.md:36` y `docs/00-resumen-ejecutivo.md:46` («identidad y mercado con evidencia» / «identidad con página» como bloqueos pendientes).
  - `vehicle-packs/subaru-brz-zc6-2020/sources.yaml:95` y `vehicle.yaml:55` («pendiente de dictamen QA» sobre la edición EE. UU. documentada por S-012/S-013/S-014); reservas de las 11 `verified` en `vehicle.yaml:153, 185, 217, 249, 281, 314, 347, 379, 412, 444, 476` («S-013, S-014; pendiente de dictamen QA»).
  - `docs/08-backlog-mvp.md:14` (GT-101 conserva «pendiente de dictamen QA» al final del estado, aunque el dictamen del pivote ya se emitió).
- **Corrección sugerida:** distinguir en esos puntos dos cosas: (a) dictamen G0-BRZ-02 emitido (identidad/mercado cumplido con reservas registradas); (b) S-012…S-015 y D-12…D-15 siguen pendientes de dictamen para promoción de specs, y el aviso persistente ya está verificado en fase (b). Actualizar 201/357/362 de `docs/03`, `:72` de `docs/04`, README/docs/00, `sources.yaml:95`, `vehicle.yaml:55` y las reservas de las 11 specs, y retirar «pendiente de dictamen QA» de GT-101.

### H-3 · P3 · Reservas de las specs S-016 contradicen su estado `quarantine` y el dictamen T3 emitido

- **Condición que lo dispara:** leer `conditions.reservation` de cualquiera de las 8 specs derivadas de S-016, en particular las 5 en `quarantine`, después del dictamen T3.
- **Impacto observado:** la reserva dice «candidato unverified de S-016» y «aplicabilidad al BRZ 2020 por defecto no y pendiente de dictamen del Verificador (ADR-0009 T3)», mientras el estado es `quarantine`, la nota ya cita el dictamen T3 y la aplicabilidad ya fue dictaminada como «no». Contradicción textual que puede confundir al autor; el estado real y el bloqueo del compilador/motor no cambian. Sin impacto de seguridad.
- **Evidencia reproducible:** `vehicle-packs/subaru-brz-zc6-2020/vehicle.yaml:605` (inicio de la reserva; texto «candidato unverified de S-016 … pendiente de dictamen del Verificador (ADR-0009 T3)»), y reservas equivalentes en las líneas de inicio 631, 657, 683, 709, 735, 761 y 787; notas de estado en `:629`, `:655`, `:681`, `:707`, `:785`.
- **Corrección sugerida:** actualizar la reserva de las 8 specs para reflejar el estado real (`unverified` o `quarantine`), que S-016 fue admitida condicionalmente por T3 el 2026-12-15, que su aplicabilidad al BRZ 2020 es «no» y que los conflictos de las 5 `quarantine` están pendientes de resolución humana.

### H-4 · P3 · La prueba del aviso usa `.includes()` en vez de igualdad estricta y no comprueba la ausencia del literal antiguo

- **Condición que lo dispara:** alterar el aviso añadiendo texto extra (p. ej. reinsertar el literal antiguo junto al nuevo) sin quitar el literal vigente.
- **Impacto observado:** la prueba seguiría pasando aunque el aviso no sea exactamente el literal contractual; el comentario `tests/packs-reales.test.ts:129` («no se tolera ninguna otra diferencia») sobrestima lo comprobado. En el estado actual el texto normalizado del bundle coincide exactamente con el literal (verificado aparte), por lo que el riesgo presente es bajo. No es complacencia sobre el literal antiguo solo (sustituirlo sí hace fallar la prueba).
- **Evidencia reproducible:** `tests/packs-reales.test.ts:129` (comentario), `:146`, `:155` y `:239` (`.includes(normalizeWs(BRZ_NOTICE))`).
- **Corrección sugerida:** en la prueba del bundle, comparar por igualdad estricta el texto normalizado del aviso con el literal y comprobar que no contiene «modelo de referencia provisional»; mantener `.includes` solo para el bloque de cita del informe.

### H-5 · P3 · Redacción residual de fase (b) y descriptor «pack de referencia provisional»

- **Condición que lo dispara:** leer el párrafo posterior a la tabla de stack, la sección 9 de `docs/schemas/README.md` o los títulos del pack.
- **Impacto observado:** `docs/03:65` sigue diciendo «(aceptadas el 2026-12-15; implementación pendiente; sección 12)» para ADR-0001…ADR-0006 aunque la tabla de §12 ya matiza la fase (b); `docs/schemas/README.md:242` dice que el esquema formal del bundle «llegará con el compilador (GT-001/GT-003)» cuando el compilador ya existe; los títulos/encabezados del pack conservan «pack de referencia provisional» (`pack.yaml:1, 18, 20, 88`; `README.md:1, 15`; `vehicle.yaml:2, 87`; `sources.yaml:1`; procedimiento `:1`). Es terminología heredada de ADR-0007, no contradice el aviso persistente ni los datos, pero puede leerse como estado vigente. Sin impacto de seguridad.
- **Evidencia reproducible:** `docs/03-arquitectura.md:65`; `docs/schemas/README.md:242`; líneas citadas del pack (verificadas por búsqueda literal).
- **Corrección sugerida:** aclarar en `docs/03:65` que «implementación pendiente» se refiere a UI/Tauri/Three.js/resto de ADR y que la fase (b) está entregada según §12; en `docs/schemas/README.md:242` decir que el esquema formal del bundle está pendiente de documentar o describir el contrato de facto de `pack.bundle.json`; opcionalmente añadir «(origen ADR-0007)» en los títulos del pack.

## 4. Evidencia y resultados propios

- **`npm test`:** exit 0; **103 pruebas, 103 pass, 0 fail, 0 skipped** (~2,43 s). Incluye el test Windows de la CLI (`tests/cli.test.ts`, ~158-200) y los dos tests reales BRZ de `tests/packs-reales.test.ts` (134-156 y 158-241).
- **`npm run validate:packs`:** exit 0. BRZ: `fuentes=6 · specs=23`, VÁLIDO, errores=0, avisos=0, modo 2D, `pack_hash 839af8dc719c049babd5fae3fb544823355e81c1ba030da804b46bf072035426`. GT86: `fuentes=13 · specs=17`, VÁLIDO, errores=0, 1 aviso `E-UNIT vehicle.yaml#/unit_profile/engine_code:47`, `pack_hash 5908cc343d68ad6aa32ba4e75a70ecf365305da51a0302d8e99af9a9c5a47014`.
- **Validación independiente (Python + PyYAML + `jsonschema`):** 6 YAML (pack/vehicle/sources de ambos packs) → `Draft202012Validator` + `FormatChecker`: **0 errores** en los 6; recuentos BRZ 6 fuentes / 23 specs (11/7/5) / 14 `pending`; GT86 13 fuentes / 17 specs (9 `verified` / 8 `unverified`); S-016 `applies_to_unit: false`. Comparación del parser propio frente a PyYAML: **0 diferencias** en 6/6.
- **Higiene global (109 archivos antes de este informe):** 0 BOM; 0 archivos con EOL mixtos; CRLF solo en `README.md`, `docs/00`, `docs/01`, `docs/04`, `docs/05`, `docs/08` y `visual/garage-twin-plan.html`; 101 archivos LF. Enlaces relativos comprobados: 441; 0 roto real (4 falsos positivos por «…» en informes antiguos: `docs/reviews/2026-12-15-esquema-v0.1-adr-revision-cierre.md`, `…-adr-revision.md` ×2 y `…-g0-revision-om18092s.md`). Tokens con forma de VIN: solo en fixtures de test (`packages/pack-compiler/test/validation.test.ts`, `packages/sim-core/test/engine.test.ts`, `tests/integracion.test.ts`), ninguno en docs/pack/visual.
- **Dependencias y estado:** sin `node_modules`, sin `package-lock.json`; pack BRZ con exactamente 5 archivos; `docs/reviews/` con 8 informes antes de este; informe anterior con SHA-256 `e3efefd48a80…` intacto.
- **Hashes actuales (SHA-256, 12 hex):** `AGENTS.md 08d4e87664fd`; `README.md aadab301077a`; `docs/00 974a67d1f66c`; `docs/03 93b3fa3e41b0`; `docs/04 27401351f901`; `docs/05 32c8280daa58`; `docs/07 cc9196d323b0`; `docs/08 3844326b7813`; `docs/fuentes.md e7e03f6dc5db`; `docs/schemas/README.md 3aa940a5822a`; `vehicle-pack.v0.1.schema.json 312a0795aa93`; `visual/garage-twin-plan.html 6f1505994aea`; ADR-0001 `f17a7c95fb42`, ADR-0007 `000ae2bc51eb`, `ADR-0008 dd8ce26ee501`, `ADR-0009 da923629c7f3`. Pack BRZ: `pack.yaml 624e5f378946`, `vehicle.yaml e5ca0c0c7db9`, `sources.yaml 56f67b6bfbad`, `README.md f6ecb8304e09`, `procedures/cambio-aceite-y-filtro.md a73e3364bbd8` (coinciden con `docs/04`). Pack GT86 intacto: `pack.yaml d231afb92e9b`, `vehicle.yaml dc817ea1c755`, `sources.yaml 4e0f504a3987`, `README.md 19f858cb3513`, procedimiento `c3ef0c3d0a9e`.

## 5. Qué queda sin verificar y qué se necesita para verificarlo

1. **Contenido de las fuentes primarias (S-011…S-014) y de la app S-016:** no están en el workspace; no se ha releído su texto/páginas ni la ilustración XF8S. Para verificar de nuevo su contenido haría falta acceso local a los PDF/app y una revisión con página. La presente auditoría verifica la coherencia interna del pack y su trazabilidad registrada, no la fidelidad a las fuentes.
2. **UI y checklist exportable separada (G0-BRZ-08, fase (c)):** no existen; solo se ha verificado el informe Markdown/JSON de `sim-core` y el bundle. Hará falta la UI y, si se añade, el artefacto de checklist exportable con su prueba.
3. **Procedimiento estructurado, `states.yaml` y bindings 2D:** no existen; la comprobación de G0-BRZ-03/05/06/07/09 deberá repetirse sobre ellos cuando se redacten.
4. **Guardia `--out` en casos de borde de Windows:** symlinks/junctions, 8.3, UNC, unidades de red, sufijos de punto/espacio; se necesitan pruebas específicas si se quiere cubrirlos.
5. **Licencia de S-011 para uso externo/distribución:** no verificada (es decisión legal/licencia, no técnica); la declaración del usuario cubre solo el uso interno.
6. **Comprobación estática de tipos y build de escritorio:** no hay `tsc`, Rust/Tauri ni `node_modules`; no se ha verificado tipado estático ni empaquetado.
7. **Modo 3D sobre packs reales, `docs/06-documentacion-gt86.md` y HTML visual:** el primero no tiene bindings en packs reales; los segundos se revisaron por hashes, enlaces y búsqueda de afirmaciones clave, no línea a línea. El GT86 no se ha reauditado (solo hashes, validación de esquema y sonda de enlaces); su G0 sigue PARTIAL.
8. **Diferencias literales del pack respecto a la versión previa:** sin Git ni copia previa no se puede hacer diff; se ha verificado el estado actual, los hashes y la ausencia/presencia de literales concretos.
9. **Temporales de prueba:** quedan directorios de trabajo en `%TEMP%` (p. ej. `garage-twin-reaudit-cli-asbR0K`) porque la política de borrado del entorno bloqueó `Remove-Item`; no están en el workspace ni afectan al entregable.

## 6. Conclusión

Las correcciones de la auditoría anterior están aplicadas y verificadas: **P2-1, P2-2, P2-3, P3-1, P3-2 y P3-3 quedan cerrados** en lo sustantivo. El núcleo/compilador y la excepción ADR-0009 pasan a **PASS con observaciones P3**; el pivote documental pasa a **PASS con observaciones P3**; el pack BRZ y **G0-BRZ siguen en PARTIAL**. **G0-BRZ permanece abierto**: faltan datos críticos y estructura (soportes de gato S-02, secuencia del tapón/precondiciones y LU-2 con página, procedimiento YAML + `states.yaml` + bindings 2D + SVG licenciado) y la resolución de los conflictos en `quarantine`; no procede declarar PASS ni promover el pack a `validated` ni el procedimiento a `executable: true`. Los cinco hallazgos abiertos son P3 documentales o de fuerza de prueba; se recomienda corregirlos antes de la próxima instantánea documental, pero no bloquean por sí solos ninguna puerta.
