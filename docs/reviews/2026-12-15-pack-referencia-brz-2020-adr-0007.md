# Revisión QA · Pack de referencia Subaru BRZ 2020 (ZC6) y ADR-0007

- **Fecha:** 2026-12-15
- **Revisor:** Verificador de Seguridad y Calidad (`qa-safety-verifier`) · auditoría independiente
- **Alcance:** `docs/adr/ADR-0007-modelo-de-referencia-provisional-brz-2020.md`; pack nuevo `vehicle-packs/subaru-brz-zc6-2020/` (5 archivos); contraste con la fuente S-011 (`2020_BRZ_Service_Manual_G4470BE_V1.pdf`); no transferencia y no regresión del pack `vehicle-packs/toyota-gt86-zn6/` (5 archivos); dictamen R-1; recomendación de promoción de las 11 `candidate_specs`; veredicto G0-ref y confirmación del G0 real.
- **Fuera de alcance:** revisión completa de las 4.202 páginas de S-011, datos de servicio Brembo (G2), modificación del procedimiento estructurado o del compilador, G4 y reauditoría de contenido del pack GT86.
- **Privacidad:** no se transcribe el VIN ni el nombre del Techdoc privado de la unidad real (S-013); no se ha abierto S-013 para esta revisión. No se copia texto extenso ni ilustraciones de S-011: solo resúmenes y citas breves con página.
- **Edición:** no se ha editado ningún entregable. Este informe es la única escritura en el workspace. Los temporales de validación se crearon en `%TEMP%\gt_qa_brz_20261215` y se eliminaron con `shutil.rmtree` mediante Python.
- **Convención de páginas:** las páginas de S-011 citadas son el índice de página del PDF (1-based), no la numeración impresa de sección (p. ej. PDF p. 13 = IN–11; PDF p. 1178 = LU–4). El pack y el ADR usan esa misma convención.

## 1. Veredicto global y resumen

**Veredicto global: PARTIAL.**

No hay hallazgos **P0** ni **P1**. El pack nuevo valida contra el esquema v0.1 con 0 errores, las 11 specs contrastan con S-011, el pack GT86 permanece intacto y todo sigue fail-closed (`draft`, `executable: false`, 11/11 specs `unverified`). No procede **PASS** porque R-1 solo es admisible con condiciones, el mercado EE. UU. no está confirmado en el ejemplar, hay dos defectos documentales **P2** abiertos y la comprobación documental G0-ref no puede cerrarse mientras sigan bloqueados datos críticos de la vertical y sin verificar la regla 7 (aviso en UI/checklist).

| Bloque auditado | Veredicto | Motivo breve |
|---|---|---|
| ADR-0007: decisión, salvaguardas y reglas 1–9 | **PASS** en decisión y salvaguardas (con P2-2 y P3-1 documentales) | Separa el pack de referencia, no cambia esquema, no bendice equivalencia BRZ↔GT86, mantiene GT86 intacto y dicta reglas verificables; la localización Brembo que cita es imprecisa. |
| Pack nuevo: forma, esquema v0.1 y perfiles | **PASS** | 3/3 YAML con 0 errores, claves duplicadas 0, rama `oneOf` única, 11 specs únicas, unidades del enum, condiciones y perfil conformes. |
| Contraste de S-011 (páginas, 11 valores y cautelas) | **PASS** | 11/11 valores y condiciones coinciden con las páginas citadas; las cautelas de mercado, 1998 cc, tipo/tracción y revisión selectiva son exactas. |
| Coherencia interna del pack | **PARTIAL** | P2-1 (numeración D-01…D-11 y D-11 de presión sin spec) y P2-2 (pp. 1761–1776 no son la sección de frenos). |
| No transferencia y no regresión | **PASS** | Hashes del pack GT86 idénticos a la referencia; 0 specs de GT86 citan S-011; 0 specs nuevas citan S-010/S-012/S-013/RM2760U; sin copia textual extensa. |
| Dictamen R-1 (licencia/autorización de S-011) | **ADMISIBLE CON CONDICIONES** | Solo para el pack de referencia, uso interno/local y no ejecutable; R-1 no es una licencia ni permite comercializar o redistribuir. |
| Recomendación de promoción de las 11 specs | **PROMOVER CONDICIONADO (11/11)** | Valores y páginas correctos; promoción solo dentro del pack de referencia si se registran R-1 y la cautela de mercado en `conditions.reservation` y se corrige P2-1, manteniendo `draft`/no ejecutable. |
| G0-ref (comprobación documental del pack de referencia) | **PARTIAL** | Sin P0/P1 y con la parte formal correcta; R-1 condicional, mercado sin confirmar, P2 abiertos, datos críticos bloqueados y regla 7 aún no verificable. |
| G0 de la unidad real (`toyota-gt86-zn6`) | **PARTIAL, sin cambio** | El pack GT86 no se ha tocado; su G0 sigue PARTIAL según el informe G0 de 2026-12-15. G0-ref no es el cierre del G0 real. |

## 2. Archivos leídos y método

**Documentos normativos y antecedentes leídos:** `AGENTS.md`, `docs/00-resumen-ejecutivo.md`, `docs/03-arquitectura.md` (§4–§5, §10–§13), `docs/04-hoja-de-ruta.md` (§3), `docs/06-documentacion-gt86.md` (menciones a S-011/BRZ), `docs/07-calidad-seguridad-legal.md`, `docs/fuentes.md`, `docs/adr/ADR-0002-formato-y-versionado-del-vehicle-pack.md`, `docs/adr/ADR-0007-modelo-de-referencia-provisional-brz-2020.md`, `docs/schemas/README.md`, `docs/schemas/vehicle-pack.v0.1.schema.json`, `docs/reviews/2026-12-15-piloto-aceite-equivalencia-plataforma.md`, `docs/reviews/2026-12-15-g0-revision-om18092s.md` y `docs/reviews/2026-12-15-esquema-v0.1-adr-revision-cierre-final.md`.

**Pack nuevo (leído completo):** `vehicle-packs/subaru-brz-zc6-2020/pack.yaml`, `vehicle.yaml`, `sources.yaml`, `README.md` y `procedures/cambio-aceite-y-filtro.md`.

**Pack GT86 (contraste de estado, sin edición):** `pack.yaml`, `vehicle.yaml`, `sources.yaml`, `README.md` y `procedures/cambio-aceite-y-filtro.md`; inventario de archivos del workspace.

**Método reproducible (Python 3.11.0; `pyyaml` 6.0.5, `jsonschema` 4.26.0, `pypdf` 7.4.0 desde `%TEMP%\gt_pylib`):**
- Lector YAML propio con detección de claves duplicadas en cualquier mapeo; `Draft202012Validator` + `FormatChecker` contra el esquema v0.1 con `Registry`/referencias locales; comprobación individual de las cuatro ramas de `oneOf`.
- Recorrido recursivo de todos los `source_refs`, enumeración de unidades, condiciones, reservas, estados y perfil.
- Escaneo de tokens con forma de VIN (`(?<![A-Za-z0-9])[A-HJ-NPR-Z0-9]{17}(?![A-Za-z0-9])`, insensible a mayúsculas), codificación UTF-8/BOM, CRLF/LF y enlaces Markdown/HTML relativos.
- S-011: `pypdf` sobre el PDF local (4.202 páginas); extracción de las páginas citadas; barrido automático de las 4.202 páginas (115,7 s, 0 errores de extracción, 3 páginas con <20 caracteres) buscando `1998`, `United States`/`Canada`/`USA`, `Brembo`, `FA20`, `ZC6`, `BRZ`, tipo constructivo, tracción y otros términos; comprobación de coincidencias literales de 8 tokens entre S-011 y todos los archivos de texto del workspace.
- El escaneo automático de texto completo **no** equivale a lectura humana completa de las 4.202 páginas ni sustituye la inspección visual de ilustraciones.

## 3. Comprobaciones ejecutadas y evidencia

### 3.1 Esquema, estructura e inventario del pack nuevo

| Archivo | Bytes | Claves duplicadas | Errores de esquema | Rama `oneOf` única | SHA-256 (12) |
|---|---:|---:|---:|---|---|
| `pack.yaml` | 5.318 | 0 | 0 | `packDocument` | `9a51ab1fc033` |
| `vehicle.yaml` | 19.330 | 0 | 0 | `vehicleDocument` | `d4f48e70d802` |
| `sources.yaml` | 5.160 | 0 | 0 | `sourcesDocument` | `5d407a21b78e` |

- **IDs y referencias:** `pack.id = vehicle.id = subaru-brz-zc6-2020`; `vehicle_ref: vehicle.yaml`, `sources_ref: sources.yaml`, `pack_ref: pack.yaml`; `sources` contiene solo `S-011` (sin duplicados). Las 14 apariciones de `source_refs` (identidad, motor, transmisión y 11 specs) referencian una fuente existente; 0 referencias rotas.
- **Manifiesto:** `pack.status: draft` (`pack.yaml:6`), `version: 0.1.0-plan`, `procedure maint.oil_and_filter` con `status: draft` y `executable: false` (`pack.yaml:54-55`), `diagnostics: []`, `quality.last_reviewed: null`, `last_review_report: null`, 7 `open_blockers`.
- **Fuente:** `S-011` es `service_manual`, `language: en`, `review_level: metadata_and_snippets`, `full_text_reviewed: false`, `status: located`, `applies_to_unit: true` en este pack (`sources.yaml:19-33`), con edición, mercado cautelado, localizador local y notas. En el pack GT86 sigue `applies_to_unit: false` (`toyota-gt86-zn6/sources.yaml:188-200`).
- **`candidate_specs`:** 11 entradas, 11 IDs únicos; 11/11 `unverified`; 0 `verified`; 11/11 con `source_refs: [S-011]`, `conditions.applies_to_unit: true`, tokens `2020`, `Estados Unidos`, `6AT` y `FA20` presentes, `reservation` con R-1 y `reason_not_usable`; 11/11 unidades dentro del enum (`L`, `N*m`, `SAE`, `API/ILSAC`, `P/N`, `adimensional`, `m`).
- **`unit_profile` de referencia:** `status: incomplete`, `year: 2020`, `market: "Estados Unidos"`, `transmission: 6AT`, `engine_code: FA20`; `first_registration`, `trim`, `mileage_km`, `tire_size`, `wheel_size`, `owner_manual_edition`, `maintenance_history_available`, `obd_adapter` y `private_vin_ref` en `null`; `modifications: []`; `notes` no vacío (`vehicle.yaml:41-67`). Invariante comprobada: `true`.
- **Aviso persistente literal** (normalizado a espacios simples): presente en `pack.title` (`pack.yaml:8`), `pack.description` (`pack.yaml:9-26`), `README.md:3` y `procedures/cambio-aceite-y-filtro.md:3`. El texto coincide palabra por palabra con el de ADR-0007 §5: «Modelo de referencia provisional Subaru BRZ 2020 (EE. UU.). No es tu Toyota GT86 2019 ni sustituye al manual de tu coche. Paquete de formación/desarrollo fail-closed: no se declara equivalencia técnica ni aplicabilidad a la unidad real.»
- **R-1 visible:** en política y notas de S-011 (`sources.yaml:13-18,35-40`), en las 11 `conditions.reservation`, en `blocked_by` (`pack.yaml:59`) y `open_blockers` (`pack.yaml:75`), en `README.md:36` y en el borrador (`procedures/...:6`).
- **Fail-closed de seguridad:** 0 apariciones de `lift.support_points` en el pack nuevo; no hay spec, archivo ni YAML estructurado de puntos de soporte; el borrador prohíbe fijarlos o importarlos (`procedures/...:13-19`, `vehicle.yaml:316`). No hay specs de piezas OEM, plan/intervalo/recordatorio, tolerancias no declaradas, capacidad en seco ni Brembo. El borrador advierte que no es guía de taller y que no es ejecutable (`procedures/...:7,10`).
- **Higiene:** 5/5 archivos en UTF-8 válido sin BOM, 0 CRLF, 0 CR aislado, todos terminados en LF; 0 tokens con forma de VIN en el pack y en el workspace (42 archivos antes de este informe y también en este informe; contenido y nombres); 0 PDFs en el workspace. Enlaces relativos: ADR-0007 51/51 válidos; `README.md` del pack 2/2 válidos; borrador 0 enlaces.

### 3.2 Contraste directo con S-011

**Metadatos del PDF (comprobados):** 293.411.254 bytes, 4.202 páginas, SHA-256 `75679f723f31`; creado 2019-07-09, modificado 2020-02-14; título vacío. Portada, PDF p. 1: `G4470BE` y `2020`.

| Página PDF | Contenido comprobado (resumen) | Resultado |
|---|---|---|
| p. 1 | Portada «G4470BE 2020». | Coincide. No hay rótulo de mercado. |
| p. 4 | Declara omitidos los procedimientos elementales de elevación/soportes («Jacking and lifting procedures») y que los útiles generales como gatos, soportes y racks se omiten. | Coincide con el bloqueo S-02 y con la cautela del pack. |
| p. 13 | FA20: aviso y tabla de viscosidad `0W-20 (synthetic oil)`; calidad API SN o SN PLUS «Resource Conserving» / ILSAC GF-5; cantidades 5,2 L solo cambiando aceite y 5,4 L con filtro; TX6A en fluidos de transmisión automática. | Coincide con D-01…D-04 y con la nota TX6A. |
| p. 18 | Presión de aceite: 50 kPa o más a ralentí y 350 kPa o más a 6.000 rpm, 80 °C; datos de servicio TX6A. | Coincide con la presión citada; no existe spec de presión en `vehicle.yaml` (P2-1). |
| p. 27 | `BRAKE (FRONT/REAR) SERVICE DATA`, variantes `normal type` y `brembo type`. | Coincide con la existencia de datos de freno Brembo; no revisado. |
| pp. 1178–1179 | Vista explosionada: tapón de vaciado 41,7 N·m {425 kgf·cm; 30,8 ft·lbf}, unión del filtro 45 N·m {459; 33,2}, filtro 14 N·m {143; 10,3}; junta marcada `Non-reusable part`; desmontaje/montaje del filtro con SST 18332AA020; unión con nota condicional «Perform this operation as necessary» y T = 45 N·m; filtro a T = 14 N·m; fórmula `T' = T × L2 / (L1 + L2)`, L1 = 0,080 m {3.150 in}, válida con SST y torquímetro alineados en una línea; advertencia de par excesivo al alargar la herramienta; llenado y tapa. | Coincide con D-05…D-10 y con las 11 specs (la asociación par↔pieza de p. 1178 se comprobó por texto y coordenadas: 41,7 junto a `Oil pan drain plug`, 45 junto a `Oil filter union`, 14 junto a `Oil filter`). |
| p. 1180 | Nivel de aceite remite a LU-2; comprobación de fugas tras arrancar el motor en las zonas conectadas/apretadas trabajadas. | Coincide; LU-2 no revisado; el borrador lo declara pendiente. |
| pp. 1178–1180 (texto) | No consta en estas páginas el paso de retirada/instalación del tapón de vaciado ni el orden de vaciado. | La afirmación del borrador (`procedures/...:58`) es exacta; no se inventa el paso. |

**Cautelas declaradas — verificación:**
- **Mercado EE. UU.:** el barrido de las 4.202 páginas solo encuentra `United States` y `Canada` en p. 1261, como unidades de velocidad del control de crucero (`*1: United States / *2: Canada`); 0 apariciones de `U.S.A.`, `U.S.`, `Subaru of America` o `Mexico`. No hay rótulo impreso de mercado en portada ni en el texto extraído. La cautela del pack (`sources.yaml:26,73-77`; `vehicle.yaml:29-30,319`) es **exacta**.
- **Cubicaje 1998 cc:** 0 coincidencias de `1998`/`1,998` en las 4.202 páginas; las 33 apariciones de `displacement` corresponden a ángulos VVT o fórmulas de carga de motor, no a cilindrada. La cautela (`sources.yaml:78-80`; `vehicle.yaml:32-34`) es **exacta**.
- **Tipo constructivo y tracción:** 0 apariciones de `boxer`/`horizontally opposed`; `drivetrain` solo aparece en el glosario de abreviaturas de p. 45 (`AWD All Wheel Drive`), sin declarar la tracción del BRZ; `ZC6` tiene 0 apariciones. Las cautelas de tipo constructivo y tracción son **exactas**.
- **Revisión selectiva:** `review_level: metadata_and_snippets`, `full_text_reviewed: false` y «no lectura completa» son coherentes con la revisión humana selectiva del Archivista. El barrido automático de esta auditoría no cambia ese estado.
- **Brembo:** la p. 27 sí contiene datos de servicio Brembo; el barrido encuentra `brembo` en 36 páginas, no solo en p. 27 y pp. 1761–1776. Las pp. 1761–1776 pertenecen a la sección **Axle / differential (AD)** y solo cinco de ellas (1761, 1763, 1765, 1773, 1776) mencionan `Brembo type`; las secciones de frenos con variante Brembo están más adelante (BR, FB, RB, PB; p. ej. pp. 2089–2099, 2125–2144, 2147–2166, 2182–2193) y no se citan. Ver **P2-2**.

**Valoración global del contraste:** los 11 valores, unidades, páginas y condiciones de las `candidate_specs` coinciden con S-011; las cautelas de mercado, 1998 cc, tipo constructivo, tracción y revisión selectiva son fieles a lo que dice el PDF. La única imprecisión de contraste es la localización/denominación de las páginas Brembo (P2-2).

### 3.3 No copia de texto extenso ni ilustraciones

- 0 PDFs o binarios en el workspace (42 archivos antes de este informe, todos texto UTF-8 salvo 7 archivos preexistentes con CRLF ajenos a este pack; 43 con este informe); el PDF S-011 permanece fuera del workspace.
- Barrido de coincidencias literales de 8 tokens entre las 4.202 páginas de S-011 y todos los archivos de texto del workspace: **13 coincidencias**, todas en dos lugares:
  - p. 13: «oil and oil filter filling amount at oil» (cabecera de columna citada en `origin` de `engine.oil.capacity_with_filter`, `vehicle.yaml:81`);
  - p. 1245: secuencia numérica de unidades «14 n m 143 kgf cm 10 3 ft lbf» repetida en ADR-0007, vehículo, procedimiento e informe del piloto.
- No hay pasajes de prosa extensos copiados ni ilustraciones extraídas. Las citas inglesas del pack son rótulos breves (`Non-reusable part`, `Perform this operation as necessary`, `Oil & oil filter (FA20)`, etc.).

### 3.4 No transferencia y no regresión del pack GT86

| Archivo GT86 | SHA-256 actual (12) | Referencia previa (12) | ¿Intacto? |
|---|---|---|---:|
| `vehicle-packs/toyota-gt86-zn6/pack.yaml` | `d231afb92e9b` | `d231afb92e9b` | Sí |
| `vehicle-packs/toyota-gt86-zn6/vehicle.yaml` | `dc817ea1c755` | `dc817ea1c755` | Sí |
| `vehicle-packs/toyota-gt86-zn6/sources.yaml` | `4e0f504a3987` | `4e0f504a3987` | Sí |
| `vehicle-packs/toyota-gt86-zn6/README.md` | `19f858cb3513` | `19f858cb3513` | Sí |
| `vehicle-packs/toyota-gt86-zn6/procedures/cambio-aceite-y-filtro.md` | `c3ef0c3d0a9e` | `c3ef0c3d0a9e` | Sí |

- **Estado GT86:** `pack.yaml` `status: draft`; `maint.oil_and_filter` en `draft` y `executable: false`; `brake.front_pads_and_discs` en `planned` y `executable: false`; 17 specs = 9 `verified` (con reserva P2-1) y 8 `unverified`; `unit_profile.engine_code: null`; `quality.last_reviewed: 2026-12-15`, informe `docs/reviews/2026-12-15-g0-revision-om18092s.md`. Los 3 YAML GT86 validan también con 0 errores contra el mismo esquema.
- **No transferencia:** ninguna de las 17 specs de GT86 cita S-011 (0/17; tampoco ninguna `verified`); las 11 specs nuevas citan solo S-011 y ninguna cita S-010, S-012, S-013 ni RM2760U en `source_refs`, `origin` ni `conditions`. Las menciones a `S-010/S-012/S-013/RM2760U` en el pack nuevo están únicamente en textos de prohibición (`README.md:30`, `sources.yaml:9,86`, `procedures/...:8,17,77`). `S-011` conserva `applies_to_unit: false` en el `sources.yaml` de GT86.
- **Fuentes en el pack real:** S-011 sigue registrada en GT86 como fuente no aplicable, sin uso en specs.

### 3.5 ADR-0007: coherencia y compatibilidad

- **Decisión y alcance:** crea un pack separado (`id: subaru-brz-zc6-2020`), mismo esquema v0.1 y sin cambio de contrato ni códigos `E-*`; prohíbe editar GT86; mantiene `draft`/`executable: false`; no declara equivalencia técnica BRZ↔GT86 ni aplicabilidad a la unidad real (ADR-0007:28-41, 70-76, 102-110, 130-140). Compatible con AGENTS.md §3, docs/07 §3/§5/§7 y docs/03 §5.
- **Reglas verificables 1–9:** 1, 2, 3, 4, 5, 6 y 8 se cumplen en el pack actual (con la precisión de que las specs verificadas aún no existen: las 11 son `unverified` y todas llevan R-1). La regla 7 (aviso persistente en UI/checklist/informe, tomado de metadatos y no implementado en `sim-core`) **no es verificable** porque no existe código/UI. La regla 9 (independencia G0-ref/G0 real) se cumple en el estado documental; la retirada futura es una regla de proceso no ejecutable hoy.
- **Puntos abiertos del ADR:** mercado EE. UU. (pendiente 3: cautela registrada, no confirmada); licencia S-011/R-1 (pendiente 4: tratado en §5 de este informe; sigue sin aclarar); soportes de gato (pendiente 5: S-011 p. 4 los omite; bloqueo correcto); piezas OEM y plan/intervalo/recordatorio (pendiente 6: bloqueados, no inventados); Brembo G2 (pendiente 7: no revisado; la localización de páginas es imprecisa, P2-2); manual europeo para la unidad real (pendiente 8: fuera del pack de referencia); integración documental (pendiente 10: no realizada, P3-1).
- **Conclusión ADR:** coherente y no bendice equivalencia ni datos para la unidad real. Requiere corrección documental de la localización Brembo (P2-2; también en el ADR) y la integración documental pendiente (P3-1).

## 4. Hallazgos por severidad

### P0 · Bloqueante
Ninguno.

### P1 · Mayor
Ninguno. El pack es `draft`, `executable: false`, todas las specs son `unverified`, no hay puntos de soporte ni pasos ejecutables, y el borrador advierte expresamente que no es guía de taller ni aplicable al GT86 real.

### P2-1 · Inconsistencia de inventario y numeración D-01…D-11; D-11 de presión no existe como spec
- **Condición que lo dispara:** leer conjuntamente la tabla de datos críticos del borrador (`procedures/cambio-aceite-y-filtro.md:29-39`), la tabla de páginas del `README.md` (`README.md:46-49`) y las 11 `candidate_specs` de `vehicle.yaml` (`vehicle.yaml:76-307`), o intentar mapear/promover las filas D-xx a specs.
- **Hecho observado:** D-01…D-05 coinciden en posición y contenido, pero desde D-06 la correspondencia se rompe. El borrador asigna D-06 a la junta del tapón, D-07 a la unión, D-08 al filtro, D-09 al SST, D-10 a la fórmula y D-11 a la presión de aceite (350 kPa o más a 6.000 rpm, 80 °C, p. 18). `vehicle.yaml` no tiene ninguna spec de presión: sus entradas 6.ª a 11.ª son `engine.oil.filter_union_torque`, `engine.oil.filter_torque`, `engine.oil.filter_sst`, `engine.oil.torque_wrench_formula`, `engine.oil.torque_wrench_l1` y `engine.oil.drain_plug_gasket`. El `README.md:47` afirma que la presión de p. 18 es «Spec D-11 (`unverified`, fuera de pasos)» y que las pp. 1178–1180 cubren «Specs D-05 a D-10» (`README.md:49`), mientras `README.md:19` cuenta 11 `candidate_specs` «de aceite y filtro» y `README.md:70` pide revisar y promover «las 11 specs». La fila D-10 del borrador incluye L1, pero L1 tiene spec propia (`engine.oil.torque_wrench_l1`), y la junta (spec 11.ª) queda fuera de D-05…D-10 si D-xx se lee como numeración del borrador. El valor de presión de p. 18 es correcto, pero no está registrado como spec.
- **Impacto observado:** trazabilidad D-xx ↔ `candidate_specs` rota desde D-06; una futura promoción o checklist puede omitir la junta, duplicar L1 o dar por registrada una presión que no existe. No hay impacto en sesión porque todo está `unverified` y no ejecutable; es deuda documental acotada que debe corregirse antes de promover o estructurar el procedimiento.
- **Evidencia reproducible:** `procedures/cambio-aceite-y-filtro.md:29-39`; `README.md:19,46-49,70`; `vehicle.yaml:76,97,118,139,160,181,203,224,245,266,287`. Comprobación Python: 11 specs, 11 IDs únicos, 0 con `pressure`/`presión`/`kPa`.
- **Corrección sugerida (no aplicada):** usar una numeración única y 1:1 con las 11 specs (o eliminar D-xx y citar los IDs); sacar la presión de la tabla de specs o registrarla como candidata independiente solo tras revisión; alinear README y borrador.

### P2-2 · Localización Brembo imprecisa: las pp. 1761–1776 no son la sección de frenos y faltan las páginas reales de frenos con Brembo
- **Condición que lo dispara:** consultar las páginas citadas para localizar los datos de servicio Brembo (pospuestos a G2) o revisar la afirmación de que las pp. 1761–1776 son la «sección de frenos».
- **Hecho observado:** `vehicle.yaml:24` describe «pp. 1761–1776 (sección de frenos)»; `sources.yaml:70`, `vehicle.yaml:321`, `procedures/...:48`, `README.md:55` y ADR-0007:34,75,150 repiten el rango. El contraste en S-011 muestra que p. 1761 es «Axle / differential – Front axle hub bolt AD–5» y p. 1776 es «AD–20 Rear axle hub»: todo el rango pertenece a **Axle / differential (AD)**. Solo cinco páginas del rango (1761, 1763, 1765, 1773, 1776) mencionan `Brembo type`. El barrido completo localiza `brembo` en 36 páginas: además de p. 27 y esas cinco, aparecen en p. 1975 (Temporary tire) y en las secciones de frenos BR (pp. 2089–2099), FB (pp. 2125–2144), RB (pp. 2147–2166) y PB (pp. 2182–2193), que son las que contienen los procedimientos y datos de freno con variante Brembo; no se citan en el pack ni en el ADR.
- **Impacto observado:** un futuro trabajo G2 o una revisión que siga las páginas citadas buscaría datos de frenos en la sección equivocada y podría omitir las páginas BR/FB/RB/PB relevantes. G2 está pospuesto y no se ha extraído ningún dato Brembo, por lo que no hay riesgo actual de seguridad; es un defecto de trazabilidad acotado.
- **Evidencia reproducible:** `vehicle.yaml:24,321`; `sources.yaml:69-71`; `procedures/...:48`; `README.md:55`; ADR-0007:34,75,150. Extracción `pypdf` de encabezados: p. 1761 `Axle / differential – Front axle hub bolt AD–5`; p. 1776 `AD–20 Rear axle hub`; p. 2089 `BR | Brake`; p. 2125 `FB | Front brake`; p. 2147 `RB | Rear brake`; p. 2182 `PB–14 Parking brake`. Barrido de `brembo` en 4.202 páginas: 54 coincidencias, 36 páginas.
- **Corrección sugerida (no aplicada):** corregir `brakes_note` y notas concordantes (ADR, sources, README, procedimiento): p. 27 = especificaciones de servicio de freno; pp. 1761–1776 = Axle/differential con menciones a Brembo, no sección de frenos; secciones de frenos con Brembo = BR/FB/RB/PB (pp. 2089–2199 aprox.), no revisadas; G2 pospuesto.

### P3-1 · Integración documental pendiente: ADR-0007 ausente de la tabla de ADR y S-011 sin reflejo en `docs/fuentes.md`
- **Condición que lo dispara:** consultar las fuentes canónicas `docs/03-arquitectura.md` §12 o `docs/fuentes.md` para saber si ADR-0007 y el pack de referencia existen.
- **Hecho observado:** ADR-0007:153 lo declara pendiente («Integración documental por sus dueños»). En el estado actual, `docs/03-arquitectura.md:321-328` solo lista ADR-0001…ADR-0006 y no menciona ADR-0007 ni el pack de referencia; `docs/fuentes.md:17` mantiene S-011 como «Solo referencia | No aplicable (otro modelo, otro año y otro mercado); no se usa para valores críticos», sin registrar que en el pack de referencia tiene `applies_to_unit: true`; `docs/00`, `docs/04` y `docs/06` siguen describiendo el BRZ 2020 solo como orientación para la unidad real. La afirmación es correcta para la unidad real, pero contradictoria/ambigua para el pack de referencia.
- **Impacto observado:** riesgo de confusión y de que un contribuyente no descubra ADR-0007 o crea que S-011 no puede usarse en ningún pack. No afecta a la ejecución ni cambia el estado fail-closed. Está declarado como pendiente, por lo que no bloquea por sí solo.
- **Evidencia reproducible:** `docs/03-arquitectura.md:319-330`; `docs/fuentes.md:17,31`; ADR-0007:153. `grep` de `ADR-0007|subaru-brz` en `docs/03-arquitectura.md`: 0 coincidencias; en `docs/fuentes.md`: 0 menciones al pack de referencia.
- **Corrección sugerida (no aplicada):** completar la integración documental del pendiente 10 de ADR-0007 (tabla §12, `docs/fuentes.md`, `docs/00`, `docs/04`, `docs/06`, `docs/08`) diferenciando siempre unidad real y pack de referencia.

### P3-2 · `source_refs: [S-011]` en identidad es agregado y no distingue campos sin página en S-011
- **Condición que lo dispara:** interpretar `identity.source_refs: [S-011]` / `engine.source_refs: [S-011]` como respaldo documental de todos los campos de identidad.
- **Hecho observado:** `identity` incluye `chassis_code: ZC6`, `generation: primera`, `displacement_cc: 1998`, `drivetrain` y `transmissions[0].name` («Automática de 6 velocidades…»), con `source_refs: [S-011]`. El barrido de S-011 da 0 apariciones de `ZC6`, `1998`, `boxer` y ningún dato de tracción; el mercado solo aparece como unidad de control de crucero en p. 1261. El pack cautela correctamente mercado, 1998 cc, tipo constructivo y tracción en notas/`pending` (`vehicle.yaml:29-36,319-323`; `sources.yaml:73-80`), pero no cautela `ZC6` ni `generation`, y el esquema v0.1 no permite estado por campo de identidad.
- **Impacto observado:** la cautela textual es correcta y visible, pero el `source_refs` agregado puede leerse como que S-011 acredita también ZC6/generación/1998. Sin efecto en sesión (la identidad no se evalúa por tokens en v0.1). No debe presentarse la identidad como «verificada por S-011» sin fuente con página.
- **Evidencia reproducible:** `vehicle.yaml:11-19,22,37`; barrido S-011: `ZC6=0`, `1998=0`, `boxer=0`, `drivetrain` solo glosario p. 45. `sources.yaml:78-80`.
- **Corrección sugerida (no aplicada):** añadir cautela expresa para ZC6/generación en `model_years_note`/identidad; evitar tratar `source_refs` de identidad como verificación de cada campo; si se promueven specs, no usar la identidad como dato verificado por S-011.

## 5. Dictamen expreso sobre R-1 (licencia/autorización de S-011)

**Hechos comprobados:** S-011 es un PDF local aportado por el usuario, de 293.411.254 bytes, 4.202 páginas, SHA-256 `75679f723f31`; está registrado con R-1 visible; **no consta autorización ni licencia aclarada en el workspace** y esta revisión no es un dictamen jurídico. A diferencia de RM2760U, no se ha encontrado una declaración de copia no autorizada; tampoco hay URL pública ni prueba de licencia. El uso actual del pack es local, interno, en borrador y limitado a resúmenes y valores con página, sin copiar el manual ni ilustraciones.

**Dictamen: ADMISIBLE CON CONDICIONES.** S-011 se admite como fuente primaria **solo dentro del pack de referencia `subaru-brz-zc6-2020`**, en los términos de docs/07 §7 (consulta personal, resúmenes originales breves con cita, sin copia ni redistribución) y con estas condiciones acumulativas:

1. **Ámbito exclusivo:** solo pack de referencia, uso interno/local y fail-closed; nunca como fuente del pack real `toyota-gt86-zn6` ni de la unidad real.
2. **Sin licencia aclarada no hay comercialización ni redistribución:** prohibido publicar, redistribuir, vender o incorporar el PDF o extractos extensos/ilustraciones a un producto distribuible. Antes de cualquier uso externo o comercialización, o de convertir el pack en entregable público, debe aclararse la licencia con el usuario y, si procede, con asesoría legal. R-1 debe permanecer visible en `sources.yaml`, `pack.yaml`, `conditions.reservation` de cada spec, `README.md` y, cuando exista, en UI/checklist/informes.
3. **R-1 no es una licencia:** basta como reserva para mantener el pack de referencia en `draft`, con specs `verified` condicionadas al ámbito interno, pero **no resuelve R-1** a los efectos del criterio 1 de paso a revisión del procedimiento (`procedures/...:88`). El pack sigue `draft`, `executable: false`, con R-1 en `blocked_by`/`open_blockers` y sin permiso de distribución.
4. **Cautela de mercado:** como el rótulo EE. UU. no está confirmado en el ejemplar, antes de promover cualquiera de las 11 specs debe añadirse esa cautela a `conditions.reservation` (junto a R-1) o confirmarse el mercado en el documento. Sin ese registro, la aplicabilidad a la unidad de referencia no queda documentalmente cerrada.
5. **Si no se aceptan estas condiciones** (p. ej. se pretende distribución pública/comercial sin licencia aclarada), el dictamen cambia a **no admisible** y ninguna spec puede promoverse; el pack permanece `unverified`/`draft`.

**Consecuencia:** favorable únicamente para mantener el desarrollo y la formación interna con el pack de referencia separado, sin ejecución; no autoriza a usar S-011 en el GT86 real, no cierra G0 real y no sustituye la revisión legal antes de publicar.

## 6. Recomendación de promoción de las 11 specs

El Verificador no edita el entregable. Esta es la recomendación para que el Archivista actúe; **todas las specs están hoy `unverified`**. La recomendación es **promover a `verified` de forma condicionada, dentro del pack de referencia**, porque valor, unidad, página y condiciones coinciden con S-011. Condiciones comunes a todas: (C-1) mantener R-1 en `conditions.reservation` y en el resto de ubicaciones; (C-2) añadir la cautela de mercado a `conditions.reservation` o confirmar el rótulo EE. UU.; (C-3) corregir P2-1 antes o junto con la promoción; (C-4) el pack y el procedimiento siguen `draft` y `executable: false`, con el gate S-02, piezas OEM y plan bloqueados; (C-5) no se añade ningún dato sin página. Si C-1/C-2/C-3 no se cumplen, las 11 se mantienen `unverified`.

| # | Spec (`vehicle.yaml`) | Valor / unidad | Evidencia en S-011 | Estado actual | Recomendación |
|---:|---|---|---|---|---|
| 1 | `engine.oil.capacity_with_filter` | 5.4 L | p. 13, tabla FA20, columna con filtro: 5.4 L {5.7, 4.8} | `unverified` | **Promover (condicionado)** |
| 2 | `engine.oil.capacity_without_filter` | 5.2 L | p. 13, tabla FA20, columna solo aceite: 5.2 L {5.5, 4.6} | `unverified` | **Promover (condicionado)** |
| 3 | `engine.oil.viscosity` | `SAE 0W-20 sintético` | p. 13: aviso y tabla `0W-20 (synthetic oil)` | `unverified` | **Promover (condicionado)** |
| 4 | `engine.oil.quality` | `API SN/SN PLUS «Resource Conserving» o ILSAC GF-5` | p. 13: SN o SN PLUS «Resource Conserving» / GF-5 «Starburst» | `unverified` | **Promover (condicionado)** |
| 5 | `engine.oil.drain_plug_torque` | 41.7 N*m | p. 1178: tapón de vaciado 41.7 {425 kgf*cm, 30.8 ft*lbf} | `unverified` | **Promover (condicionado)** |
| 6 | `engine.oil.filter_union_torque` | 45 N*m | pp. 1178–1179: 45 {459, 33.2}; T = 45 N·m; nota «Perform this operation as necessary» | `unverified` | **Promover (condicionado)**; conservar la nota de operación condicional |
| 7 | `engine.oil.filter_torque` | 14 N*m | pp. 1178–1179: 14 {143 kgf·cm, 10.3 ft·lbf} con SST 18332AA020; T = 14 N·m | `unverified` | **Promover (condicionado)**; conservar la dependencia de SST/fórmula y alineación |
| 8 | `engine.oil.filter_sst` | `18332AA020` (P/N) | p. 1179: SST 18332AA020 en desmontaje y montaje del filtro | `unverified` | **Promover (condicionado)** |
| 9 | `engine.oil.torque_wrench_formula` | `T' = T × L2 / (L1 + L2)` (adimensional) | p. 1179: fórmula T'=T×L2/(L1+L2); T' lectura; T=14 N·m; L2 longitud efectiva; alineación SST-torquímetro | `unverified` | **Promover (condicionado)** |
| 10 | `engine.oil.torque_wrench_l1` | 0.08 m | p. 1179: L1 0.080 m {3.150 in} | `unverified` | **Promover (condicionado)** |
| 11 | `engine.oil.drain_plug_gasket` | `No reutilizable (sustituir por junta nueva; número de pieza OEM no disponible)` (adimensional) | p. 1178: `Gasket` + `Non-reusable part` en la vista explosionada | `unverified` | **Promover (condicionado)**; solo la condición de no reutilizable; el número OEM sigue bloqueado |

- **Ninguna se recomienda a `quarantine`:** no hay conflicto de valores dentro del pack de referencia; las diferencias de redacción o redondeo con S-012/RM2760U no son conflicto para esta unidad de referencia y no se usan para reforzar nada.
- **D-11 (presión de aceite) no está en la lista:** no es una de las 11 specs y no debe promoverse como si lo fuera; si se quiere registrar, debe crearse una candidata nueva con su propia revisión.
- **La promoción de las 11 specs no vuelve ejecutable el procedimiento:** S-011 p. 4 omite elevación/soportes; faltan secuencia de vaciado/instalación del tapón, LU-2, precondiciones de arranque, piezas OEM, plan/intervalo/recordatorio, tolerancias y procedimiento estructurado/bindings 2D.

## 7. Veredicto G0-ref y estado del G0 real

### 7.1 G0-ref (pack de referencia) — **PARTIAL**

La parte formal y documental del pack es correcta: esquema 0 errores, rama `oneOf` única, R-1 visible, 11/11 valores y condiciones contrastados, perfil de referencia conforme, aviso literal, privacidad y no transferencia. No hay P0/P1 y no procede FAIL. No procede PASS porque:

1. **R-1 no está resuelto:** no hay licencia/autorización aclarada; la admisión es condicional, interna y sin redistribución/comercialización.
2. **Mercado EE. UU. sin confirmar en el ejemplar:** depende del registro; la cautela debe quedar en `conditions.reservation` antes de promover.
3. **Defectos documentales abiertos:** P2-1 (numeración/inventario y D-11 inexistente) y P2-2 (localización Brembo); P3-1 (integración documental).
4. **Datos críticos de la vertical aún bloqueados:** S-011 omite elevación/soportes (p. 4), no consta el paso de vaciado/instalación del tapón en pp. 1178–1180, LU-2 no está revisado, faltan precondiciones de arranque, piezas OEM, plan/intervalo/recordatorio y tolerancias; no hay fuente alternativa ni plan de obtención aprobado para esos huecos. El propio pack lo declara.
5. **Regla 7 de ADR-0007 no verificable:** no existe UI/checklist/bundle que demuestre el aviso persistente desde metadatos; no hay compilador ni pruebas automáticas.
6. **Promoción pendiente:** las 11 specs siguen `unverified` a la espera de que el Archivista aplique las condiciones de §6 y actualice `quality.last_reviewed`/`last_review_report` a este informe.

Para pasar a PASS, el Archivista/Mavis deberían: corregir P2-1 y P2-2 (y P3-1), registrar la cautela de mercado y las condiciones de promoción, actualizar los estados que correspondan, y aportar las fuentes o el plan aprobado para soportes, secuencia de vaciado, LU-2, arranque, piezas y plan. La regla 7 se verificará cuando exista código/UI.

### 7.2 G0 de la unidad real — **PARTIAL, sin cambio**

El G0 del pack real `toyota-gt86-zn6` **sigue en PARTIAL** conforme a `docs/reviews/2026-12-15-g0-revision-om18092s.md`; este informe no lo reabre ni lo cierra. Los cinco archivos hash-verificados del pack GT86 no han cambiado y su G0 no se modifica por el pack de referencia. **El G0-ref no es el cierre del G0 real y no debe presentarse como tal.**

## 8. Hashes SHA-256 (prefijos de 12 hex)

| Archivo auditado | SHA-256 (12) |
|---|---|
| `AGENTS.md` | `9390f8038b7f` |
| `docs/00-resumen-ejecutivo.md` | `b10e24058c21` |
| `docs/03-arquitectura.md` | `660619dc6e2a` |
| `docs/04-hoja-de-ruta.md` | `c53f7aefeb3f` |
| `docs/06-documentacion-gt86.md` | `8453da34ee52` |
| `docs/07-calidad-seguridad-legal.md` | `d1eddde9f549` |
| `docs/fuentes.md` | `d3d2c21ad94d` |
| `docs/adr/ADR-0002-formato-y-versionado-del-vehicle-pack.md` | `c78791723320` |
| `docs/adr/ADR-0007-modelo-de-referencia-provisional-brz-2020.md` | `7c4f85423888` |
| `docs/schemas/README.md` | `33a1ec5be8d8` |
| `docs/schemas/vehicle-pack.v0.1.schema.json` | `312a0795aa93` |
| `docs/reviews/2026-12-15-piloto-aceite-equivalencia-plataforma.md` | `73b7d4a436fe` |
| `docs/reviews/2026-12-15-g0-revision-om18092s.md` | `b4ea279d7a2a` |
| `docs/reviews/2026-12-15-esquema-v0.1-adr-revision-cierre-final.md` | `95e9e0561b87` |
| `vehicle-packs/subaru-brz-zc6-2020/pack.yaml` | `9a51ab1fc033` |
| `vehicle-packs/subaru-brz-zc6-2020/vehicle.yaml` | `d4f48e70d802` |
| `vehicle-packs/subaru-brz-zc6-2020/sources.yaml` | `5d407a21b78e` |
| `vehicle-packs/subaru-brz-zc6-2020/README.md` | `74d5d6b61f36` |
| `vehicle-packs/subaru-brz-zc6-2020/procedures/cambio-aceite-y-filtro.md` | `36f4421f4806` |
| `vehicle-packs/toyota-gt86-zn6/pack.yaml` | `d231afb92e9b` |
| `vehicle-packs/toyota-gt86-zn6/vehicle.yaml` | `dc817ea1c755` |
| `vehicle-packs/toyota-gt86-zn6/sources.yaml` | `4e0f504a3987` |
| `vehicle-packs/toyota-gt86-zn6/README.md` | `19f858cb3513` |
| `vehicle-packs/toyota-gt86-zn6/procedures/cambio-aceite-y-filtro.md` | `c3ef0c3d0a9e` |
| S-011 · `2020_BRZ_Service_Manual_G4470BE_V1.pdf` (fuente externa local) | `75679f723f31` |

Nota: el esquema JSON conserva `312a0795aa93`; `docs/03-arquitectura.md` y `docs/schemas/README.md` tienen los hashes actuales leídos en esta auditoría. El PDF S-011 no está en el workspace.

## 9. Lo que queda sin verificar y qué se necesita

1. **Licencia/autorización de S-011:** no consta documento de licencia; se necesita aclaración del usuario y revisión legal antes de comercializar, redistribuir o publicar el pack. Este informe no es asesoría legal.
2. **Rótulo de mercado EE. UU.:** el texto extraído no lo contiene (solo p. 1261 como unidad de control de crucero); se necesita confirmación en la edición/portada o registro oficial, o mantener la cautela en `conditions.reservation`.
3. **ZC6, generación, 1998 cc, tipo constructivo y tracción:** sin página en S-011; se necesita ficha oficial del BRZ 2020 o fuente con página; las cautelas actuales cubren mercado, 1998, tipo y tracción, pero no ZC6/generación.
4. **Revisión humana completa de S-011:** no realizada (solo extracción selectiva y barrido automático de patrones); `full_text_reviewed: false` es correcto. Las ilustraciones no se inspeccionaron visualmente.
5. **LU-2, secuencia de vaciado/instalación del tapón, precondiciones de arranque y tolerancias:** no revisadas o ausentes en las páginas citadas; se necesitan páginas de S-011 o fuente aplicable antes de estructurar pasos ejecutables.
6. **Soportes de gato (S-02):** S-011 p. 4 los omite; se necesita fuente aplicable con puntos de soporte; el gate debe seguir bloqueado.
7. **Piezas OEM, plan de mantenimiento, intervalo y recordatorio:** sin catálogo/plan oficial aplicable; se necesitan fuentes oficiales o mantenerlos bloqueados.
8. **Regla 7 (aviso persistente en UI/checklist/informe desde metadatos, no en `sim-core`):** no verificable sin código/UI; se comprobará al implementar el compilador y la app.
9. **Promoción de specs y actualización de `quality`:** pendiente de que el Archivista aplique §6 y registre este informe; el Verificador no edita el entregable y será necesaria una nueva comprobación tras los cambios.
10. **Brembo G2 y prueba en coche real (G4):** fuera de alcance; las secciones BR/FB/RB/PB no se han revisado.

---

*Fin del informe. Auditoría independiente; no se modificó ningún archivo del entregable. Temporales eliminados con Python; sin archivos residuales fuera de este informe.*
