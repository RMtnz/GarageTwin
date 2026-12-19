# Revisión QA de cierre · Pack de referencia Subaru BRZ 2020 (ZC6), correcciones, ADR-0007 e integración documental

- **Fecha:** 2026-12-15
- **Revisor:** Verificador de Seguridad y Calidad (qa-safety-verifier) · re-revisión independiente de cierre
- **Alcance:** correcciones del pack vehicle-packs/subaru-brz-zc6-2020/ (5 archivos); ADR-0007 actualizado (docs/adr/ADR-0007-modelo-de-referencia-provisional-brz-2020.md); integración documental realizada por Mavis (docs/03-arquitectura.md, docs/fuentes.md, docs/06-documentacion-gt86.md, docs/00-resumen-ejecutivo.md, docs/04-hoja-de-ruta.md, docs/08-backlog-mvp.md, README.md, AGENTS.md, docs/05-agentes.md y docs/agent-model-routing.md); no regresión del pack vehicle-packs/toyota-gt86-zn6/; estado de P2-1, P2-2, P3-1 y P3-2; aplicación de R-1 y de la promoción condicionada 11/11; contraste directo con S-011; dictamen G0-ref y confirmación del G0 real.
- **Fuera de alcance:** revisión completa de las 4.202 páginas de S-011; extracción o revisión de datos de servicio Brembo (G2); contenido técnico del reparto de modelos entre agentes (solo se comprueba que no interfiere con el dominio); prueba en coche real (G4); reauditoría de contenido del pack GT86; asesoría legal.
- **Privacidad:** no se transcribe el VIN ni el nombre de archivo del documento privado de la unidad real (S-013); no se ha abierto S-013. No se copia texto extenso ni ilustraciones de S-011: solo resúmenes, valores y citas breves con página.
- **Edición:** no se ha editado ningún entregable. Este informe es la única escritura en el workspace. Los temporales de validación se crearon en %TEMP%\gt_qa_brz_cierre_20261215 y se eliminaron con shutil.rmtree mediante Python.
- **Convención de páginas:** índice de página del PDF S-011 (1-based), la misma que usan el pack y el ADR.

## 1. Veredicto global y resumen

**Veredicto global: PARTIAL.**

Las cuatro correcciones solicitadas están aplicadas y verificadas: **no quedan hallazgos P0, P1 ni P2 abiertos**. Las 11 specs están promovidas a verified de forma condicionada dentro del pack de referencia, con R-1 y la cautela de mercado en conditions.reservation; el pack y el procedimiento siguen en draft/no ejecutables y todos los bloqueos de seguridad están intactos. El pack GT86 permanece intacto y su G0 no cambia.

No procede **PASS** porque **G0-ref sigue en PARTIAL**: R-1 continúa siendo una admisión condicional (la licencia de S-011 no está aclarada), el rótulo impreso de mercado EE. UU. no está confirmado en el ejemplar, faltan datos críticos de la vertical para poder ejecutar (soportes S-02, secuencia de vaciado/instalación del tapón, LU-2, precondiciones de arranque, piezas OEM, plan/intervalo/recordatorio, tolerancias), el procedimiento estructurado y los bindings 2D no existen y la regla 7 del ADR-0007 (aviso persistente en UI/checklist/informe) no es verificable sin código/UI. Además quedan cuatro P3 documentales nuevos, menores y no bloqueantes.

| Bloque auditado | Veredicto | Motivo breve |
|---|---|---|
| Validación formal del pack BRZ contra el esquema v0.1 | **PASS** | 3/3 YAML con 0 errores, 0 claves duplicadas, rama oneOf única; GT86 3/3 también con 0 errores. |
| Contraste de las 11 candidate_specs con S-011 | **PASS** | 11/11 valores, unidades, páginas, condiciones (2020 / Estados Unidos / 6AT / FA20), source_refs [S-011] y reservation completa. |
| P2-1 · Numeración e inventario D-01…D-11 y presión fuera de tabla | **CORREGIDO · CERRADO** | 11 filas D-01…D-11, 1:1 y en el mismo orden que candidate_specs; sin fila de presión; p. 18 solo como dato localizado fuera de alcance. |
| P2-2 · Localización Brembo | **CORREGIDO · CERRADO** | p. 27 datos de freno normal/Brembo; pp. 1761–1776 Axle / differential (AD); secciones BR / FB / RB / PB (aprox. pp. 2089–2199) localizadas y no revisadas; G2 pospuesto; corregido en pack, sources, README, procedimiento y ADR. |
| P3-1 · Integración documental | **CORREGIDO · CERRADO** (con P3-N2 y P3-N4 nuevos) | ADR-0007 en docs/03 (§3, §5.1, §12, §13); S-011 y pack de referencia reflejados en docs/fuentes, docs/06, docs/00, docs/04, docs/08 y README; 0 enlaces relativos rotos en archivos modificados; GT86 intacto. |
| P3-2 · Cautelas de identidad y mercado | **CORREGIDO · CERRADO** (con P3-N3 nuevo) | Cautelas de mercado, ZC6, primera generación, 1998 cc, tipo constructivo y tracción coherentes en el pack y en docs; source_refs agregado de identity/engine explicitado como no acreditador de cada campo. |
| R-1 (licencia/autorización de S-011) | **ADMISIBLE CON CONDICIONES, vigente y aplicado** | R-1 visible en todo el pack y en las 11 reservas; licencia sigue pendiente; R-1 no es una licencia; sin comercialización ni redistribución. |
| Promoción condicionada de las 11 specs | **APLICADA (11/11 verified condicionadas)** | Solo dentro del pack de referencia; R-1 + cautela de mercado en conditions.reservation; sin volver ejecutable el procedimiento. |
| No regresión del pack GT86 | **PASS** | 5/5 hashes idénticos; S-011 sigue applies_to_unit: false; 0 specs de GT86 citan S-011; sin transferencia. |
| ADR-0007 | **PASS en decisión y P2-2 corregida** (con P3-N1 documental) | Decisión y reglas 1–9 sin cambios; localización Brembo corregida; quedan textos de estado previos a la corrección y una mención obsoleta a «D-11 (presión de aceite)». |
| G0-ref (comprobación documental del pack de referencia) | **PARTIAL** | Sin P0/P1/P2; R-1 condicional, mercado sin confirmar en el ejemplar, datos críticos de ejecución bloqueados, regla 7 no verificable sin código/UI y P3 documentales abiertos. |
| G0 de la unidad real (toyota-gt86-zn6) | **PARTIAL, sin cambio** | Pack GT86 no modificado; su G0 sigue PARTIAL según el informe de 2026-12-15; G0-ref no es el cierre del G0 real. |
| Reparto de modelos entre agentes | **Sin interferencia con el dominio** (contenido técnico fuera de alcance) | docs/agent-model-routing.md:5 declara que no cambia contratos, esquemas ni contenido de dominio; docs/05 y AGENTS solo añaden el agente y su propiedad sobre el reparto y config.yaml por agente. |

## 2. Documentos leídos y método

**Documentos normativos y antecedentes leídos:** AGENTS.md; docs/00-resumen-ejecutivo.md; docs/03-arquitectura.md; docs/04-hoja-de-ruta.md; docs/05-agentes.md; docs/06-documentacion-gt86.md; docs/07-calidad-seguridad-legal.md; docs/08-backlog-mvp.md; docs/fuentes.md; docs/agent-model-routing.md; README.md; docs/adr/ADR-0007-modelo-de-referencia-provisional-brz-2020.md; docs/schemas/vehicle-pack.v0.1.schema.json; docs/reviews/2026-12-15-pack-referencia-brz-2020-adr-0007.md (informe inicial); visual/garage-twin-plan.html (solo comprobación de texto obsoleto).

**Pack nuevo (leído completo):** vehicle-packs/subaru-brz-zc6-2020/pack.yaml, vehicle.yaml, sources.yaml, README.md y procedures/cambio-aceite-y-filtro.md.

**Pack GT86 (contraste de estado, sin edición):** pack.yaml, vehicle.yaml, sources.yaml, README.md y procedures/cambio-aceite-y-filtro.md; inventario de archivos del workspace.

**Método reproducible (Python 3.11.0; pyyaml 6.0.5, jsonschema 4.26.0, pypdf 7.4.0 desde %TEMP%\gt_pylib):**
- Lector YAML con detección de claves duplicadas en cualquier mapeo; Draft202012Validator + FormatChecker contra docs/schemas/vehicle-pack.v0.1.schema.json (SHA-256 312a0795aa93; 0 referencias externas; format «date»); comprobación individual de las cuatro ramas oneOf (packDocument, vehicleDocument, sourcesDocument, domainStatesDocument).
- Recorrido estructurado de candidate_specs, conditions, reservation, source_refs, unit_profile, fuentes y del manifiesto; parseo de la tabla Markdown D-01…D-11 del procedimiento y comparación 1:1 con candidate_specs.
- Escaneo de tokens con forma de VIN (17 caracteres [A-HJ-NPR-Z0-9] delimitados por no alfanuméricos, insensible a mayúsculas) en contenido y nombres; codificación UTF-8/BOM y finales de línea; enlaces Markdown/HTML relativos en todos los .md y en la vista HTML; búsqueda de textos obsoletos y de fuentes prohibidas.
- S-011: PDF local de 293.411.254 bytes, 4.202 páginas, SHA-256 75679f723f31 (portada p. 1 «G4470BE 2020»; metadatos: creado 2019-07-09, modificado 2020-02-14). Extracción dirigida de pp. 1, 4, 13, 14, 18, 27, 45, 1178–1180, 1261, 1761, 1776 y cabeceras BR/FB/RB/PB (2089, 2099, 2125, 2144, 2147, 2166, 2182, 2193, 2199); barrido automático de las 4.202 páginas (104,7 s, 0 errores de extracción) para mercado, ZC6, 1998, boxer, drivetrain, Brembo y solapamiento literal de 8 tokens con todos los archivos de texto del workspace; comprobación dirigida de «drive train»/«drivetrain».
- El barrido automático de texto completo **no** equivale a lectura humana completa de las 4.202 páginas ni sustituye la inspección visual de ilustraciones.

## 3. Comprobaciones ejecutadas y evidencia

### 3.1 Validación formal contra el esquema v0.1

| Archivo | Bytes | Claves duplicadas | Errores de esquema | Rama oneOf única | SHA-256 (12) |
|---|---:|---:|---:|---|---|
| vehicle-packs/subaru-brz-zc6-2020/pack.yaml | 7.296 | 0 | 0 | packDocument | 9ed5ae6f95e7 |
| vehicle-packs/subaru-brz-zc6-2020/vehicle.yaml | 24.362 | 0 | 0 | vehicleDocument | fea18b37a03f |
| vehicle-packs/subaru-brz-zc6-2020/sources.yaml | 6.753 | 0 | 0 | sourcesDocument | 7af58e5d4451 |
| vehicle-packs/toyota-gt86-zn6/pack.yaml (regresión) | 5.742 | 0 | 0 | packDocument | d231afb92e9b |
| vehicle-packs/toyota-gt86-zn6/vehicle.yaml (regresión) | 24.380 | 0 | 0 | vehicleDocument | dc817ea1c755 |
| vehicle-packs/toyota-gt86-zn6/sources.yaml (regresión) | 19.667 | 0 | 0 | sourcesDocument | 4e0f504a3987 |

- **Manifiesto del pack BRZ:** id subaru-brz-zc6-2020; version 0.1.0-plan; status: draft (pack.yaml:6); procedimiento maint.oil_and_filter con status: draft y executable: false (pack.yaml:57-60); diagnostics: []; quality.last_reviewed: «2026-12-15» (pack.yaml:78); last_review_report: docs/reviews/2026-12-15-pack-referencia-brz-2020-adr-0007.md (pack.yaml:79); 7 elementos en blocked_by y 8 en open_blockers; aviso literal de modelo de referencia en title y description; risk_policy con fail_closed: true, simulation_requires_verified_specs: true, require_unit_profile_for_critical_conditions: true, require_visual_2d_binding: true, personal_data_in_pack: false y full_manuals_in_pack: false.
- **Referencias:** 14 apariciones de source_refs (identidad, motor, transmisión y 11 specs), todas a S-011; 0 referencias rotas. sources.yaml contiene una sola fuente (S-011), status located, review_level metadata_and_snippets, full_text_reviewed: false, applies_to_unit: true (sources.yaml:26-38), con R-1 en policy y en notes.
- **unit_profile de referencia:** status incomplete; year 2020; market «Estados Unidos»; transmission 6AT; engine_code FA20; resto de campos null/[] (incluido private_vin_ref: null); solo los cuatro campos críticos informados (vehicle.yaml:46-73). Invariante comprobada.
- **Higiene:** 43 archivos de texto en el workspace antes de este informe; 43/43 UTF-8 válido sin BOM; 0 CR aislado; 0 archivos con mezcla CRLF/LF; los 7 archivos con CRLF son los preexistentes (docs/00, docs/01, docs/04, docs/05, docs/08, README.md y visual/garage-twin-plan.html), sin cambios de estilo introducidos.

### 3.2 Contraste de las 11 candidate_specs con S-011

| # | Spec (vehicle.yaml) | Valor / unidad | Página(s) | Comprobación directa en S-011 |
|---:|---|---|---|---|
| 1 | engine.oil.capacity_with_filter | 5.4 L | p. 13 | Fila FA20, columna «Oil and oil filter: Filling amount at oil replacement»: 5.4 {5.7, 4.8}. Coincide. |
| 2 | engine.oil.capacity_without_filter | 5.2 L | p. 13 | Fila FA20, columna «Only replacing oil»: 5.2 {5.5, 4.6}. Coincide. |
| 3 | engine.oil.viscosity | «SAE 0W-20 sintético» / SAE | p. 13 | «Use 0W-20 (synthetic oil)»; tabla de viscosidad «0W-20 (synthetic oil)». Coincide. |
| 4 | engine.oil.quality | «API SN/SN PLUS «Resource Conserving» o ILSAC GF-5» / API/ILSAC | p. 13 | Para API: productos con logotipos SN o SN PLUS «Resource Conserving»; para ILSAC: GF-5 «Starburst mark». Coincide. |
| 5 | engine.oil.drain_plug_torque | 41.7 N*m | p. 1178 | Vista explosionada: 41.7 {425, 30.8} en el tapón de vaciado del cárter. Coincide. |
| 6 | engine.oil.filter_union_torque | 45 N*m | pp. 1178–1179 | 45 {459, 33.2}; p. 1179 T = 45 N·m con nota condicional «Perform this operation as necessary» en desmontaje y montaje. Coincide. |
| 7 | engine.oil.filter_torque | 14 N*m | pp. 1178–1179 | 14 {143, 10.3}; p. 1179 T = 14 N·m con SST 18332AA020. Coincide. |
| 8 | engine.oil.filter_sst | «18332AA020» / P/N | p. 1179 | SST 18332AA020 en desmontaje y montaje del filtro. Coincide. |
| 9 | engine.oil.torque_wrench_formula | «T' = T × L2 / (L1 + L2)» / adimensional | p. 1179 | Fórmula T'=T×L2/(L1+L2); válida con SST y torquímetro alineados en una línea; advertencia de par excesivo al alargar la herramienta. Coincide. |
| 10 | engine.oil.torque_wrench_l1 | 0.08 m | p. 1179 | L1 = 0.080 m {3.150 in}. Coincide. |
| 11 | engine.oil.drain_plug_gasket | «No reutilizable (sustituir por junta nueva; número de pieza OEM no disponible)» / adimensional | p. 1178 | Junta marcada «Non-reusable part». Coincide en la condición de no reutilizable; el número OEM sigue bloqueado. |

- **Condiciones (11/11):** year «2020», market «Estados Unidos», transmission «6AT», engine «FA20», conditions.applies_to_unit: true y source_refs: [S-011] (vehicle.yaml:85-375). Las unidades de las 11 están dentro del enum del esquema.
- **Estados:** 11/11 status: verified; 0 unverified, 0 quarantine, 0 deprecated. Sin spec de presión ni token kPa/presión en candidate_specs; 0 lift.support_points.
- **Reservation:** idéntica en las 11 specs (767 caracteres cada una; vehicle.yaml:98-110 y equivalentes). Contiene R-1 literal («autorización/licencia no verificada», prohibición de comercializar o redistribuir, «R-1 no es una licencia»), cautela de mercado («el rótulo impreso «Estados Unidos» no se ha confirmado en el ejemplar; mercado tomado del registro de S-011; aplicabilidad limitada al pack de referencia, pendiente de confirmación documental»), uso interno/local y dictamen «admisible con condiciones». Comprobación automática: 10/10 atributos presentes en 11/11 reservas.
- **Nuevas referencias de identidad en S-011:** FA20 citado en pp. 13–14 y 18 (p. 14: cabecera «SPECIFICATIONS FA20 ENGINE MECHANICAL SERVICE DATA») y TX6A en p. 18 y p. 13 (tabla de fluidos de transmisión automática). Verificado.
- **Secuencia de pp. 1178–1180:** p. 1178 «Oil & oil filter (FA20)», «(1) Remove the dirt and foreign matters on the engine side installing surface», vista explosionada y junta no reutilizable; p. 1179 desmontaje del filtro con SST 18332AA020, nota condicional de la unión, montaje del filtro (limpieza, capa fina de aceite en la goma, apretar a mano, SST a 14 N·m), fórmula y llenado/tapa; p. 1180 comprobación de nivel remitida a LU-2 y arranque para comprobar fugas en las zonas conectadas y apretadas. Todas las afirmaciones del borrador son fieles a esas páginas.

### 3.3 P2-1 · Numeración e inventario D-01…D-11 y presión fuera de tabla

- El procedimiento declara «exactamente 11 filas, D-01…D-11, en el mismo orden y 1:1 con las 11 candidate_specs» (procedures/cambio-aceite-y-filtro.md:27). La tabla (líneas 31–41) contiene 11 filas D-01…D-11 cuyo spec asociado coincide 1:1 y en el mismo orden con candidate_specs: capacidad con filtro, capacidad sin filtro, viscosidad, calidad, par del tapón, par de la unión, par del filtro, SST, fórmula, L1 y junta del tapón.
- **Sin fila de presión:** 0 filas D-xx mencionan presión o kPa. D-11 es ahora engine.oil.drain_plug_gasket (procedures/...:41; vehicle.yaml:349), no la presión.
- **Presión de aceite fuera de alcance:** nota tras la tabla (procedures/...:43): dato localizado en S-011 p. 18 (350 kPa o más a 6.000 rpm, 80 °C), no registrado como spec, fuera del alcance, no se promueve ni se usa. Coincide con S-011 p. 18 (que también declara 50 kPa o más a ralentí; el pack solo cita el dato de 6.000 rpm como localizado, sin registrarlo).
- **Estados y bloqueos:** 10 filas con «verified condicionado (R-1 + mercado)»; D-11 «verified condicionado solo en la condición «no reutilizable» (R-1 + mercado); pieza OEM bloqueada».
- **README alineado:** p. 13 → Specs D-01 a D-04 (README.md:47); p. 18 → dato localizado no registrado como spec (README.md:48); pp. 1178–1180 → Specs D-05 a D-11 (README.md:50); 11 specs verified condicionadas (README.md:9, 20, 28, 32, 74). 0 apariciones de «10 specs», «D-05 a D-10» o «D-11 de presión» en el pack nuevo.
- **Resultado: P2-1 CORREGIDO y CERRADO.** (Queda la mención obsoleta a «D-11 (presión de aceite)» en ADR-0007, tratada como P3-N1.)

### 3.4 P2-2 · Localización Brembo y «nada revisado sin estarlo»

- **S-011 p. 27:** «BRAKE (FRONT) SERVICE DATA (normal type) / SERVICE DATA (brembo type)» y «BRAKE (REAR) SERVICE DATA (normal type) / SERVICE DATA (brembo type)» (más parking brake, dirección, etc.). La descripción «p. 27 = datos de servicio de freno delantero/trasero con variante Brembo» es exacta.
- **pp. 1761–1776:** p. 1761 «Axle / differential – Front axle hub bolt AD–5»; p. 1776 «AD–20 Axle / differential – Rear axle hub». Pertenece a Axle / differential (AD); solo 1761, 1763, 1765, 1773 y 1776 mencionan «Brembo type», y no es la sección de frenos.
- **Secciones de frenos con variante Brembo:** p. 2089 inicia BR (Brake); p. 2125 FB (Front brake); p. 2147 RB (Rear brake); p. 2182 PB–14 (Parking brake, con «Brembo type»); p. 2199 ya es PA (Power steering). El rango aproximado pp. 2089–2199 es correcto.
- **Barrido completo:** «brembo» aparece en 36 páginas: 27; 1761, 1763, 1765, 1773, 1776; 1975; BR (2091, 2092, 2097, 2098, 2099); FB (2125–2144); RB (2147–2166); PB (2182, 2193).
- **Corrección en todos los lugares requeridos:** vehicle.yaml:24 (brakes_note) y :388 (pending); sources.yaml:81-88; pack.yaml:68 y :87; README.md:12, 49, 57, 67 y 79; procedures/cambio-aceite-y-filtro.md:52 y :111; ADR-0007:24, 43, 84 y 159. Todas las menciones nuevas dicen «no revisado/no revisadas», «pospuesto a G2» y «sin uso en este alcance»; ninguna presenta datos Brembo como revisados. Las únicas apariciones del texto antiguo están en el informe inicial y en la documentación histórica, no en el entregable corregido.
- **Brembo no se ha revisado** (sources.yaml:81; README.md:56; ADR-0007:24); LU-2 tampoco (procedures/...:65; README.md:58); review_level metadata_and_snippets y full_text_reviewed: false son coherentes.
- **Resultado: P2-2 CORREGIDO y CERRADO.**

### 3.5 P3-1 · Integración documental, enlaces y no regresión

- **Hashes (SHA-256, 12 hex) de la integración documental:** todos coinciden con los esperados (tabla en §7): docs/03-arquitectura.md 7f927d9c31bd; docs/fuentes.md f623cbfce184; docs/06-documentacion-gt86.md e913056446c3; docs/00-resumen-ejecutivo.md c89a7d2bf898; docs/04-hoja-de-ruta.md 815015b3b262; docs/08-backlog-mvp.md 95d983c8d242; README.md 490b625f1b88; AGENTS.md e93d193100d1; docs/05-agentes.md 628127a57c8c; docs/agent-model-routing.md 3b24d7f8d5c2; ADR-0007 fa7cfcce9d10.
- **ADR-0007 en docs/03-arquitectura.md:** §3 (línea 65), §5.1 (líneas 188–199, con estructura y alcance del pack de referencia), §12 (línea 342 en la tabla de ADR y línea 346 con el resumen de la revisión inicial) y §13 (línea 355, decisión abierta 6 sobre licencia de S-011 y continuidad del pack de referencia). Correcto.
- **S-011 en docs/fuentes.md y docs/06:** docs/fuentes.md:17 (S-011: fuente primaria solo del pack de referencia; no aplicable al pack toyota-gt86-zn6 ni a la unidad real; admitida con condiciones solo en el pack de referencia; R-1 no es licencia; 11 specs verified condicionadas con cautela de mercado pendiente; G0-ref PARTIAL) y docs/fuentes.md:31 (dataset: no aplicable a la unidad ni al pack GT86; admitido solo en el pack de referencia). docs/06-documentacion-gt86.md:113 (no aplicable a la unidad; desde 2026-12-15 solo en el pack de referencia con R-1 condicional, 11 specs verified condicionadas y G0-ref PARTIAL); contextos de docs/06:93 y :181 coherentes («no aplicable a la unidad», «se usa únicamente en el pack de referencia»).
- **Pack de referencia en docs 00/04/08/README:** docs/00-resumen-ejecutivo.md:39 (pack separado, draft/no ejecutable, S-011, 11 specs verified condicionadas, G0-ref PARTIAL, G0 real PARTIAL sin cambio), :88 y :91; docs/04-hoja-de-ruta.md:42 (pack de referencia draft, R-1 admisible con condiciones, cautela de mercado pendiente, G0-ref PARTIAL, pack GT86 y G0 PARTIAL sin cambios); docs/08-backlog-mvp.md:3, :14 y :22 (ADR-0007, G0-ref PARTIAL, G0 real PARTIAL sin cambio, S-011 solo en el pack de referencia); README.md:5 (G0 = PARTIAL de la unidad real, pack de referencia con G0-ref = PARTIAL, sin equivalencia), :38, :48 y :71.
- **Enlaces relativos:** 0 rotos en los archivos modificados: ADR-0007 55/55; docs/03-arquitectura.md 19/19; docs/06 7/7; docs/00 2/2; docs/fuentes.md 2/2; README.md 18/18; README del pack 7/7; procedimiento 1/1. (El escáner solo marcó 4 destinos «…» literales en informes de revisión preexistentes ajenos a esta integración; no son enlaces de los archivos modificados.)
- **Sin equivalencia BRZ↔GT86:** todas las menciones a equivalencia en el pack, ADR-0007 y docs están negadas o rechazadas («no se declara equivalencia», «no es una equivalencia técnica verificada», «ningún texto declara equivalencia… para verified», «rechazado»). No hay ninguna afirmación de equivalencia técnica verificada.
- **GT86 intacto y sin transferencia:** los 5 hashes del pack GT86 coinciden con la referencia previa (pack.yaml d231afb92e9b; vehicle.yaml dc817ea1c755; sources.yaml 4e0f504a3987; README.md 19f858cb3513; procedures/cambio-aceite-y-filtro.md c3ef0c3d0a9e); S-011 conserva applies_to_unit: false en toyota-gt86-zn6/sources.yaml; 0 specs de GT86 citan S-011 en source_refs; el pack GT86 mantiene 9 verified y 8 unverified. En el pack nuevo no hay citas a S-010/S-012/S-013/RM2760U fuera de textos de prohibición.
- **Reparto de modelos:** docs/agent-model-routing.md:5 declara expresamente que no cambia contratos, esquemas ni el contenido de dominio; docs/05-agentes.md:14 y :45-47 y AGENTS.md:49 solo añaden el agente model-routing-steward y su propiedad sobre docs/agent-model-routing.md y config.yaml por agente. No modifica invariantes S-01…S-12, fuentes, packs, esquema ni procedimientos. Sin interferencia con el dominio. (No se audita su contenido técnico.)
- **Texto obsoleto:** 0 apariciones de «10 specs»/«10 especificaciones»; las 11 specs no se presentan como unverified (las únicas apariciones de «unverified» en el pack nuevo son la definición general de estados, el código E-SPEC-UNVERIFIED y el texto condicional de R-1); 0 apariciones de «solo referencia» en el pack nuevo (sí en GT86 sources, donde es correcto, y en la vista HTML visual, P3-N2); 0 apariciones de «D-05 a D-10» o «D-11 de presión» en el pack nuevo. docs/04-hoja-de-ruta.md:42 conserva la frase «Los datasets aportados (PartsList 2012–2015 6MT, manual del BRZ 2020) y la pista RM2760U … solo orientan; no son fuente», pero el mismo párrafo añade que el BRZ 2020 es la fuente única del pack de referencia; se sugiere precisar «para la unidad real» (observación menor, no bloqueante, junto a P3-N2).
- **Resultado: P3-1 CORREGIDO y CERRADO en su ámbito.** Quedan P3-N2 (vista HTML) y P3-N4 (redacción de p. 27 en docs/fuentes.md), menores y no bloqueantes.

### 3.6 P3-2 · Cautelas de identidad y de mercado

- **Mercado EE. UU.:** cautela en sources.yaml:31 (campo market) y :90-94 (notes); vehicle.yaml:25-40 (model_years_note), unit_profile.notes (:64-73) y pending (:385); conditions.reservation de las 11 specs; pack.yaml:82 (open_blockers); README.md:54 y :77; procedimiento :98 y :109; docs/00:39; docs/03:199; docs/04:42; docs/06:113; docs/08:3; docs/fuentes.md:17 y :31; README.md:5. El barrido de S-011 no halla rótulo impreso de mercado: «United States»/«Canada» solo en p. 1261 (notas de control de crucero), 0 apariciones de U.S.A., Subaru of America o Mexico; portada p. 1 solo «G4470BE 2020». Cautela exacta.
- **Identidad:** cautelas en vehicle.yaml:16 (tipo constructivo no localizado con página), :19 (tracción no declarada), :25-40 (ZC6, «primera generación», 1998 cc, tipo constructivo, tracción, mercado y carácter agregado de source_refs de identity/engine), :389 (pending); sources.yaml:90-100; README.md:55; procedimiento :98 y :109. El barrido de 4.202 páginas da 0 apariciones de ZC6, 1998, 1,998, boxer, horizontally opposed y no hay página que declare la tracción del BRZ. Ningún texto presenta la identidad como verificada por S-011.
- **Imprecisión detectada:** la frase ««drivetrain» solo figura en el glosario de abreviaturas de p. 45» no es literalmente exacta (ver P3-N3). La cautela sustantiva (S-011 no declara la tracción del BRZ) se mantiene.
- **Resultado: P3-2 CORREGIDO y CERRADO**, con P3-N3 como precisión documental menor.

### 3.7 Privacidad, derechos de autor y copia

- **VIN y documento privado:** 0 tokens con forma de VIN en los 43 archivos de texto y en los nombres de archivo del workspace. S-013 no se ha abierto. No se transcribe ni aparece el nombre de archivo del Techdoc privado; la lista de nombres .pdf mencionados en el workspace solo contiene fuentes públicas, S-011, S-012, S-009, S-010, S-013 sin nombre y documentos de referencia.
- **Solapamiento literal de 8 tokens entre S-011 y el workspace:** 5 shingles distintos en 3 páginas: p. 13 (cabecera de columna «oil and oil filter filling amount at oil», citada en el origin de capacity_with_filter y en el informe inicial); p. 1245 (secuencia numérica de unidades «14 n m 143 kgf cm 10 3 ft lbf», en ADR, vehículo, procedimiento e informes); p. 1761 (rótulo de cabecera «axle differential front axle hub bolt ad 5», solo en el informe inicial). No hay pasajes de prosa extensos copiados ni ilustraciones extraídas; las citas inglesas del pack son rótulos breves. 0 PDFs, 0 imágenes o binarios en el workspace.
- **Revisión parcial:** review_level metadata_and_snippets y full_text_reviewed: false son correctos; el barrido automático de esta auditoría no cambia ese estado.

### 3.8 R-1 y promoción condicionada 11/11: aplicación en el pack

- **R-1 visible:** en sources.yaml (policy y notes), en las 11 conditions.reservation, en pack.yaml (source_policy, blocked_by y open_blockers), en README.md §4 y en el encabezado del procedimiento. El dictamen «admisible con condiciones» está incorporado literalmente; la licencia de S-011 sigue pendiente y R-1 no es una licencia.
- **Promoción:** 11/11 specs en verified, condicionadas dentro del pack de referencia a R-1 + cautela de mercado; sin volver ejecutable el procedimiento. El pack sigue draft; maint.oil_and_filter sigue draft/executable: false; un pack draft no inicia sesiones (S-04).
- **Bloqueos intactos:** R-1; gate S-02 (S-011 p. 4 omite elevación/soportes — verificado en S-011 p. 4: «Jacking and lifting procedures» y «tool stands, jacks and rigid racks» se omiten —; 0 specs lift.support_points y prohibición de crearlas desde S-011); piezas OEM; plan/intervalo/recordatorio; Brembo G2; procedimiento estructurado y bindings 2D; G0-ref/G0 real. 0 specs de tolerancias, capacidad en seco, piezas OEM o plan.

## 4. Estado de los hallazgos previos y recomendaciones

| ID previo | Estado | Evidencia de cierre |
|---|---|---|
| P2-1 · Numeración/inventario D-01…D-11 y D-11 de presión sin spec | **CORREGIDO · CERRADO** | Tabla de 11 filas 1:1 en mismo orden (procedures/...:27-41); sin fila de presión; nota de p. 18 fuera de tabla (:43); README :47-50 y :74; 0 specs de presión en vehicle.yaml; D-11 = drain_plug_gasket (vehicle.yaml:349). |
| P2-2 · Localización Brembo imprecisa | **CORREGIDO · CERRADO** | S-011 p. 27, 1761, 1776, 2089, 2125, 2147, 2182 y 2199 verificadas; corrección en vehicle.yaml:24,388; sources.yaml:81-88; pack.yaml:68,87; README.md:12,49,57,67,79; procedimiento :52,:111; ADR :24,43,84,159; nada Brembo presentado como revisado. |
| P3-1 · Integración documental pendiente | **CORREGIDO · CERRADO** | ADR-0007 en docs/03 §3, §5.1, §12, §13; S-011 y pack de referencia en docs/fuentes, docs/06, docs/00, docs/04, docs/08 y README; 0 enlaces rotos en archivos modificados; GT86 intacto. Quedan P3-N2 y P3-N4. |
| P3-2 · Cautelas de identidad (ZC6/generación) y mercado | **CORREGIDO · CERRADO** | Cautelas coherentes en vehicle.yaml:16,19,25-40,389; sources.yaml:31,90-100; README.md:54-55; pack.yaml:82; procedimiento :98,:109; reservas; docs. Queda P3-N3 (precisión «drivetrain»). |
| R-1 · Dictamen de licencia/autorización de S-011 | **VIGENTE: admisible con condiciones** | R-1 aplicado y visible; uso interno/local, sin comercialización ni redistribución; R-1 no es una licencia; licencia pendiente; no resuelve el criterio 1 de paso a revisión del procedimiento. |
| Recomendación de promoción 11/11 | **APLICADA CORRECTAMENTE (condicionada)** | 11/11 verified con R-1 + cautela de mercado en reservation (767 caracteres idénticos en las 11); pack draft y procedimiento no ejecutable; bloqueos intactos. |

- **Observación de seguimiento (no defecto):** quality.last_reviewed queda en 2026-12-15 y quality.last_review_report apunta al informe inicial (pack.yaml:78-79), lo que cumple lo exigido; tras integrar este informe de cierre, el Archivista debería actualizar last_review_report a este documento y el Arquitecto/Mavis las líneas de estado de ADR-0007 y docs/03:199,346 («nueva comprobación pendiente»). No es bloqueante.

## 5. Hallazgos nuevos por severidad

### P0 · Bloqueante
Ninguno.

### P1 · Mayor
Ninguno. El pack es draft, el procedimiento es executable: false, no hay pasos estructurados ni bindings, las 11 specs están condicionadas a R-1 y cautela de mercado, y el borrador advierte que no es guía de taller ni aplicable al GT86 real.

### P2 · Menor
Ninguno.

### P3 · Documentales / mejoras (no bloqueantes)

#### P3-N1 · ADR-0007 conserva referencias de estado previas a la corrección y una mención obsoleta a «D-11 (presión de aceite)»
- **Condición que lo dispara:** leer el ADR-0007 actualizado junto con la tabla D-01…D-11 corregida y el estado real del pack.
- **Hecho observado:** el ADR dice «P3-1 en curso» (ADR-0007:3) y que «P2-1, P2-2 y P3-2 del pack en corrección por el Archivista en paralelo; P3-1 … en curso por Mavis» (ADR-0007:14), «en aplicación por el Archivista» (ADR-0007:13) y «quedan P2-1, P2-2 y P3-2 del pack en corrección … en curso por Mavis» (ADR-0007:153, :162), cuando esas correcciones ya están aplicadas. Además, ADR-0007:154 afirma «D-11 (presión de aceite) no es una de las 11 specs y no debe promoverse como si lo fuera»; en el pack corregido D-11 es engine.oil.drain_plug_gasket (procedures/...:41; vehicle.yaml:349), que está verified condicional, y la presión de p. 18 no forma parte de la tabla (procedures/...:43).
- **Impacto observado:** contradicción documental entre ADR-0007 y el pack corregido; un lector puede dudar si D-11 (la junta) debe promoverse o si la presión ocupa D-11. No hay impacto en seguridad ni en sesión (pack draft/no ejecutable). Deuda documental acotada.
- **Evidencia reproducible:** docs/adr/ADR-0007-modelo-de-referencia-provisional-brz-2020.md:3, 13, 14, 153, 154, 162; vehicle-packs/subaru-brz-zc6-2020/procedures/cambio-aceite-y-filtro.md:41, 43; vehicle-packs/subaru-brz-zc6-2020/vehicle.yaml:349.
- **Corrección sugerida (no aplicada):** el Arquitecto actualiza el estado del ADR (P3-1 completada; promoción aplicada; P2/P3 cerrados) y sustituye la frase de D-11 por «la presión de aceite (p. 18) no es una de las 11 specs ni ocupa una fila D-xx; no debe promoverse».

#### P3-N2 · La vista visual visual/garage-twin-plan.html no refleja ADR-0007
- **Condición que lo dispara:** abrir la vista visual del plan enlazada desde README.md.
- **Hecho observado:** visual/garage-twin-plan.html:1009 dice «PartsList y BRZ 2020, solo como pista» y :1053 lista «S-011 Subaru BRZ 2020 Service Manual G4470BE (solo referencia; no aplicable)». No menciona ADR-0007, el pack subaru-brz-zc6-2020 ni G0-ref. El archivo (SHA-256 d0a7a355fcbc) no forma parte de la integración documental ejecutada ni ha cambiado.
- **Impacto observado:** la vista visual muestra un estado anterior de S-011/BRZ 2020 (aunque «no aplicable» sigue siendo cierto para la unidad real); riesgo de confusión para quien consulte el plan visual, sin efecto en la seguridad ni en la ejecución.
- **Evidencia reproducible:** visual/garage-twin-plan.html:1009, 1053; búsqueda de «BRZ|S-011|ADR-0007» en el HTML.
- **Corrección sugerida (no aplicada):** Mavis actualiza la vista visual para distinguir unidad real y pack de referencia (ADR-0007, draft/no ejecutable, S-011 solo en el pack de referencia, G0-ref PARTIAL). Nota: docs/04-hoja-de-ruta.md:42 conserva «Los datasets aportados (PartsList 2012–2015 6MT, manual del BRZ 2020) … solo orientan; no son fuente», aunque el mismo párrafo aclara después el pack de referencia; se sugiere añadir «para la unidad real».

#### P3-N3 · Precisión literal sobre «drivetrain» en la cautela de tracción
- **Condición que lo dispara:** verificar en S-011 la frase ««drivetrain» solo figura en el glosario de abreviaturas de p. 45 («AWD All Wheel Drive»)», repetida en la cautela de identidad.
- **Hecho observado:** el barrido de las 4.202 páginas da 0 apariciones de la palabra «drivetrain»; la página 45 contiene el glosario con «AWD All Wheel Drive» pero no «drivetrain»; el rótulo de sección «Drive train» (dos palabras) aparece en 55 páginas (AT, CL, MT, etc.). La cautela sustantiva —S-011 no declara la tracción del BRZ— es correcta.
- **Impacto observado:** imprecisión documental menor al citar la fuente; sin efecto en seguridad ni en ejecución.
- **Evidencia reproducible:** vehicle.yaml:19, 36 y 389; sources.yaml:98; README.md:55; barrido de S-011 (0 «drivetrain»; 55 páginas con «Drive train»; p. 45 solo «AWD All Wheel Drive»).
- **Corrección sugerida (no aplicada):** reformular como «S-011 no declara la tracción del BRZ; «Drive train» es solo rótulo de sección y «AWD All Wheel Drive» figura en el glosario de p. 45».

#### P3-N4 · Redacción de p. 27 en docs/fuentes.md
- **Condición que lo dispara:** contrastar docs/fuentes.md:31 con el estado de p. 27 declarado en el pack.
- **Hecho observado:** docs/fuentes.md:31 dice «Revisión selectiva (pp. 1, 4, 13, 18, 27, 1178–1180)», mientras el pack describe p. 27 como «Localizado, no revisado» (README.md:49; sources.yaml:81; pack.yaml:68). La fila de docs/fuentes no afirma que se hayan extraído datos Brembo (solo detalla aceite, filtro y p. 4), pero la inclusión de p. 27 en «Revisión selectiva» puede leerse como revisada.
- **Impacto observado:** posible confusión documental mínima; no hay afirmación positiva de revisión de valores Brembo y no afecta a seguridad ni ejecución.
- **Evidencia reproducible:** docs/fuentes.md:31; README.md:49; sources.yaml:81; pack.yaml:68.
- **Corrección sugerida (no aplicada):** precisar en docs/fuentes.md:31 «pp. 1, 4, 13, 18 y 1178–1180 revisadas; p. 27 localizada (variante Brembo), datos no revisados».

## 6. Dictamen G0-ref y G0 real

### 6.1 G0-ref (comprobación documental del pack de referencia) — **PARTIAL**

La parte formal y documental mejora respecto a la revisión inicial y es correcta: esquema 0 errores, rama oneOf única, 11/11 valores/unidades/páginas/condiciones contrastados con S-011, 11/11 specs verified condicionadas con R-1 y cautela de mercado en reservation, R-1 visible, perfil de referencia conforme, aviso literal, sin P0/P1/P2, GT86 intacto, integración documental completada, privacidad y derechos de autor respetados. **No procede FAIL** (no hay P0/P1/P2). **No procede PASS** porque persisten condiciones de la puerta:

1. **R-1 no resuelto:** la licencia/autorización de S-011 no está aclarada; la admisión es condicional, solo para uso interno/local, sin comercialización ni redistribución; R-1 no es una licencia y no resuelve el criterio 1 de paso a revisión del procedimiento.
2. **Mercado EE. UU. sin confirmar en el ejemplar:** el rótulo impreso no se ha localizado (solo p. 1261 como nota de control de crucero); la cautela está registrada en conditions.reservation, pero la confirmación documental sigue pendiente.
3. **Datos críticos de la vertical aún bloqueados:** S-011 p. 4 omite elevación/soportes (gate S-02 fail-closed, sin spec de puntos de soporte); no consta en pp. 1178–1180 el paso de vaciado/instalación del tapón; LU-2 no revisado; precondiciones de arranque no verificadas; piezas OEM, plan/intervalo/recordatorio y tolerancias sin fuente aplicable.
4. **Procedimiento estructurado y bindings 2D inexistentes:** el borrador Markdown no es ejecutable; faltan YAML de Procedure/Step, catálogo de estados y SVG con licencia registrada.
5. **Regla 7 de ADR-0007 no verificable:** el aviso persistente en UI/checklist/informe tomado de los metadatos del pack no puede comprobarse sin compilador, app o UI.
6. **P3 documentales abiertos:** P3-N1 (ADR-0007), P3-N2 (vista visual), P3-N3 (precisión «drivetrain») y P3-N4 (docs/fuentes.md:31), menores y no bloqueantes.

### 6.2 G0 de la unidad real (toyota-gt86-zn6) — **PARTIAL, sin cambio**

El pack real no se ha modificado: sus 5 archivos conservan los hashes de referencia; S-011 sigue applies_to_unit: false en su sources.yaml; 0 specs del pack GT86 citan S-011; sus 17 specs siguen 9 verified y 8 unverified. El G0 de la unidad real sigue en **PARTIAL** conforme a docs/reviews/2026-12-15-g0-revision-om18092s.md y la reserva P2-1 de OM18092S. **G0-ref no es el cierre del G0 real y no se presenta como tal.** La regla 7 de ADR-0007 no es verificable sin código/UI, también para la unidad real.

## 7. Hashes SHA-256 (prefijos de 12 hex)

| Archivo auditado | SHA-256 (12) |
|---|---|
| AGENTS.md | e93d193100d1 |
| README.md | 490b625f1b88 |
| docs/00-resumen-ejecutivo.md | c89a7d2bf898 |
| docs/03-arquitectura.md | 7f927d9c31bd |
| docs/04-hoja-de-ruta.md | 815015b3b262 |
| docs/05-agentes.md | 628127a57c8c |
| docs/06-documentacion-gt86.md | e913056446c3 |
| docs/07-calidad-seguridad-legal.md | d1eddde9f549 |
| docs/08-backlog-mvp.md | 95d983c8d242 |
| docs/fuentes.md | f623cbfce184 |
| docs/agent-model-routing.md | 3b24d7f8d5c2 |
| docs/adr/ADR-0007-modelo-de-referencia-provisional-brz-2020.md | fa7cfcce9d10 |
| docs/schemas/vehicle-pack.v0.1.schema.json | 312a0795aa93 |
| docs/schemas/README.md | 33a1ec5be8d8 |
| docs/reviews/2026-12-15-pack-referencia-brz-2020-adr-0007.md (informe inicial) | f6449cfd9312 |
| vehicle-packs/subaru-brz-zc6-2020/pack.yaml | 9ed5ae6f95e7 |
| vehicle-packs/subaru-brz-zc6-2020/vehicle.yaml | fea18b37a03f |
| vehicle-packs/subaru-brz-zc6-2020/sources.yaml | 7af58e5d4451 |
| vehicle-packs/subaru-brz-zc6-2020/README.md | effd2d7321c8 |
| vehicle-packs/subaru-brz-zc6-2020/procedures/cambio-aceite-y-filtro.md | 312c8953ccea |
| vehicle-packs/toyota-gt86-zn6/pack.yaml | d231afb92e9b |
| vehicle-packs/toyota-gt86-zn6/vehicle.yaml | dc817ea1c755 |
| vehicle-packs/toyota-gt86-zn6/sources.yaml | 4e0f504a3987 |
| vehicle-packs/toyota-gt86-zn6/README.md | 19f858cb3513 |
| vehicle-packs/toyota-gt86-zn6/procedures/cambio-aceite-y-filtro.md | c3ef0c3d0a9e |
| visual/garage-twin-plan.html | d0a7a355fcbc |
| S-011 · 2020_BRZ_Service_Manual_G4470BE_V1.pdf (fuente externa local) | 75679f723f31 |

## 8. Lo que queda sin verificar y qué se necesita

1. **Licencia/autorización de S-011 (R-1):** no consta documento de licencia; se necesita aclaración del usuario y, si procede, asesoría legal antes de comercializar, redistribuir o publicar el pack. Este informe no es asesoría legal. Hasta entonces, uso interno/local con R-1 visible y sin comercialización ni redistribución.
2. **Rótulo de mercado EE. UU.:** confirmar en portada/páginas de edición/registro oficial; si no se confirma, mantener la cautela en conditions.reservation y no presentar el mercado como confirmado en el ejemplar.
3. **Identidad con página (ZC6, primera generación, 1998 cc, tipo constructivo, tracción):** obtener ficha oficial del BRZ 2020 o fuente con página; no presentar la identidad como verificada por S-011. Corregir la redacción de «drivetrain» (P3-N3).
4. **Soportes de gato (S-02):** S-011 p. 4 los omite; se necesita fuente aplicable con puntos de soporte y spec verificada; el gate S-02 debe seguir fail-closed.
5. **Secuencia de vaciado/instalación del tapón, LU-2, precondiciones de arranque/comprobación de fugas y tolerancias:** no constan en las páginas revisadas o no se han revisado (LU-2); se necesitan páginas de S-011 o fuente aplicable antes de estructurar pasos ejecutables.
6. **Piezas OEM (filtro, unión, tapón, junta), plan de mantenimiento, intervalo y recordatorio:** obtener catálogo y plan oficiales aplicables o mantenerlos bloqueados; no se infieren.
7. **Procedimiento estructurado, catálogo de estados y bindings 2D con assets SVG licenciados:** sin redactar; necesarios para pasar a review/validated y para ejecutar.
8. **Regla 7 de ADR-0007 (aviso persistente en UI/checklist/informe desde metadatos, no en sim-core):** no verificable sin compilador/app/UI; se comprobará cuando existan.
9. **Lectura humana completa de S-011 e inspección visual de ilustraciones:** no realizada; full_text_reviewed: false es correcto. El barrido automático de esta auditoría no la sustituye.
10. **Brembo (G2):** datos de servicio de p. 27 y secciones BR / FB / RB / PB (aprox. pp. 2089–2199) no revisados; requieren gates de riesgo alto y fuente aplicable cuando se aborden.
11. **Prueba en coche real (G4) y manual europeo del GT86 2019:** fuera del alcance de esta revisión; siguen pendientes para el pack real.
12. **P3 documentales (no bloqueantes):** P3-N1 (ADR-0007), P3-N2 (visual/garage-twin-plan.html), P3-N3 (redacción «drivetrain») y P3-N4 (docs/fuentes.md:31); actualizar además quality.last_review_report a este informe de cierre, las líneas de estado de ADR-0007 y docs/03:199,346, y el G0-ref cuando se cumplan las condiciones de §6.1.
13. **Reparto de modelos entre agentes:** su contenido técnico no se ha auditado (fuera de alcance); solo se comprobó que no interfiere con el dominio. El smoke-test de arranque de agentes con su modelo queda fuera de esta revisión.

---

*Fin del informe. Auditoría independiente; no se modificó ningún archivo del entregable. Temporales eliminados con Python; sin archivos residuales fuera de este informe.*
---

## Addendum · Verificación de correcciones posteriores (2026-12-15)

- **Fecha:** 2026-12-15
- **Revisor:** Verificador de Seguridad y Calidad (`qa-safety-verifier`) · verificación independiente posterior al informe de cierre
- **Alcance acotado:** solo P3-N1…P3-N4 y actualización de estados, hashes y no regresión tras las correcciones. No se reescanearon las 4.202 páginas de S-011; no se reabrieron P2-1, P2-2, P3-1 ni P3-2; no se añaden requisitos nuevos.
- **Privacidad y edición:** este addendum es la única escritura en el workspace. No se edita el entregable. No se transcribe VIN ni el nombre del documento privado de la unidad (S-013); no se copia texto extenso de S-011.

### 1. Estado de P3-N1…P3-N4

| Hallazgo | Estado | Evidencia principal |
|---|---|---|
| P3-N1 · ADR-0007 (estado y D-11) | **CORREGIDO · CERRADO** | ADR-0007:3, 13–15, 155, 168; 0 apariciones de las frases prohibidas; 59/59 enlaces relativos válidos; decisiones y reglas 1–9 intactas. |
| P3-N2 · Vista visual y docs/04:42 | **CORREGIDO · CERRADO** | visual/garage-twin-plan.html:998, 1009, 1045, 1053; 0 frases obsoletas; S-011 sigue no aplicable a la unidad GT86; docs/04-hoja-de-ruta.md:42 precisa «para la unidad real» y cita el informe de cierre. |
| P3-N3 · Precisión «drivetrain» | **CORREGIDO · CERRADO** (precisión literal de S-011 no reescaneada en esta pasada) | vehicle.yaml:19, 36, 396; sources.yaml:98–99; README.md:57; cautela sustantiva intacta; source_refs de identity/engine sin cambio; 11/11 specs y reserva sin cambio. |
| P3-N4 · docs/fuentes.md (p. 27) | **CORREGIDO · CERRADO** | docs/fuentes.md:31 separa pp. 1, 4, 13, 18 y 1178–1180 revisadas de p. 27 localizada con datos Brembo no revisados; :17 y :31 mantienen S-011 no aplicable a la unidad y admitido solo en el pack de referencia. |

**P3-N1 · ADR-0007.** Comprobadas 0 apariciones (insensible a mayúsculas) de «en curso», «en corrección», «en aplicación por», «D-11 (presión de aceite)» y «P3-1 en curso» en las 185 líneas del ADR. El estado (ADR-0007:3 y «Actualización 2026-12-15», :11–15) recoge: revisión de cierre **PARTIAL**, sin P0/P1/P2 abiertos; P2-1, P2-2, P3-1 y P3-2 cerrados; 11/11 specs `verified` condicionadas; P3-N1…P3-N4 corregidos después del informe (el informe no los reaudita); **G0-ref PARTIAL** y **G0 real PARTIAL** sin cambio; R-1 admisible con condiciones vigente y licencia de S-011 pendiente. ADR-0007:155 precisa que la presión de aceite de p. 18 no es una de las 11 specs ni ocupa fila D-xx, que D-11 es la junta del tapón (`engine.oil.drain_plug_gasket`, `verified` condicionada) y que la presión no debe promoverse. Las decisiones sustantivas (pack separado, sin cambio de esquema v0.1, `applies_to_unit` de S-011 solo en el pack de referencia, bloqueo del gate S-02, R-1, G0-ref independiente del G0 real) y las reglas verificables 1–9 permanecen intactas; 59/59 enlaces relativos válidos.

**P3-N2 · Vista visual y hoja de ruta.** `visual/garage-twin-plan.html` refleja ADR-0007 y el pack `subaru-brz-zc6-2020` como borrador no ejecutable, con 11 especificaciones de aceite y filtro verificadas condicionadas (R-1 y cautela de mercado) y G0-ref parcial (:998, :1009); la ficha de fuentes (:1045, :1053) indica que S-011 se admite solo en el pack de referencia provisional, para uso interno/local, y que **no es aplicable a la unidad GT86**. 0 apariciones de «PartsList y BRZ 2020, solo como pista» y de «(solo referencia; no aplicable)»; la mención «PartsList solo como pista» se refiere a S-010 (GT86 2012–2015 6MT), no al BRZ 2020. El HTML tiene 17 atributos `href`/`src`, todos externos o ancla (0 relativos, 0 rotos). `docs/04-hoja-de-ruta.md:42` añade «solo orientan para la unidad real y no son fuente de ella» y cita la re-revisión de cierre (`docs/reviews/2026-12-15-pack-referencia-brz-2020-revision-cierre.md`: PARTIAL, sin P0/P1/P2 abiertos, P2-1/P2-2/P3-1/P3-2 cerrados, P3-N1…P3-N4 documentales corregidos después).

**P3-N3 · Precisión sobre «drivetrain».** La cautela se reformula en `vehicle.yaml:19, 36, 396`, `sources.yaml:98–99` y `README.md:57` como: S-011 no declara la tracción del BRZ; el término «drivetrain» no aparece en el barrido de las 4.202 páginas; «Drive train» es solo rótulo de sección y «AWD All Wheel Drive» figura en el glosario de abreviaturas de p. 45, sin declarar la tracción. La palabra «drivetrain» solo aparece en esa formulación negativa y como clave de esquema (`identity.drivetrain`); no se afirma que S-011 la contenga. La cautela sustantiva (no se declara tipo de tracción) está intacta. El `source_refs` agregado de `identity` y `engine` sigue siendo `[S-011]` (sin otros cambios de estructura). Las 11 specs conservan valores, unidades, páginas, condiciones (2020 / Estados Unidos / 6AT / FA20, `applies_to_unit: true`), estado `verified` y la misma reserva de 767 caracteres con R-1 + cautela de mercado; 0 tokens de presión/kPa en `candidate_specs`; 0 `lift.support_points`; D-11 en `vehicle.yaml:356` es la junta. **No re-verificado directamente en S-011 en esta pasada:** el PDF no está en el workspace (0 PDFs entre 44 archivos de texto) y no se reescaneó; la afirmación de 0 apariciones de «drivetrain», del rótulo «Drive train» y del glosario de p. 45 se apoya en el barrido previo registrado en §3.6 y §5 (P3-N3) de este informe.

**P3-N4 · docs/fuentes.md.** La fila de S-011 (:31) dice ahora «Revisión selectiva (pp. 1, 4, 13, 18 y 1178–1180 revisadas; p. 27 localizada, datos Brembo no revisados)»: p. 27 ya no figura entre las páginas revisadas y los datos Brembo no se presentan como revisados. Las filas :17 y :31 mantienen S-011 como **no aplicable** al pack `toyota-gt86-zn6` ni a la unidad real, admitida solo en el pack de referencia provisional con R-1 condicional, 11 specs `verified` condicionadas, cautela de mercado pendiente y G0-ref PARTIAL.

### 2. Estado de revisión y validación

- **pack.yaml:** `status: draft` (:6); procedimiento `maint.oil_and_filter` en `draft`/`executable: false` (:62–63); `quality.last_reviewed: 2026-12-15` (:81); `last_review_report: docs/reviews/2026-12-15-pack-referencia-brz-2020-revision-cierre.md` (:82); 7 elementos en `blocked_by` y 8 en `open_blockers`; `diagnostics: []`; aviso de modelo de referencia en `title`/`description` (:8–9); 5 archivos en el pack, sin specs nuevas, sin spec de presión y sin cambio de esquema.
- **README del pack y procedimiento:** enlazan el informe de cierre (README.md:5, 9, 76, 88, 100–101; procedures/cambio-aceite-y-filtro.md:5) y afirman expresamente que ese informe **no verificó** los P3 corregidos después (README.md:5, 9, 88; procedimiento:5); no le atribuyen esa verificación.
- **docs/03-arquitectura.md:** :199 y :346 reflejan la revisión de cierre (PARTIAL, sin P0/P1/P2 abiertos, P2-1/P2-2/P3-1/P3-2 cerrados, P3-N1…P3-N4 corregidos después, G0-ref PARTIAL, G0 real PARTIAL sin cambio); 0 apariciones de «nueva comprobación pendiente».
- **README.md:** :5 menciona la revisión de cierre (PARTIAL, sin P0/P1/P2 abiertos; previos cerrados; pack de referencia `draft`/no ejecutable con 11 specs verificadas condicionadas y G0-ref PARTIAL).
- **Validación formal:** 6/6 YAML (3 BRZ + 3 GT86) con 0 claves duplicadas, 0 errores contra `vehicle-pack.v0.1.schema.json` (Draft202012Validator + FormatChecker) y exactamente una rama `oneOf` válida por archivo (`packDocument`, `vehicleDocument`, `sourcesDocument`); esquema JSON v0.1 sin cambios (hash `312a0795aa93`).

### 3. Hashes SHA-256 (12 hex) y no regresión

| Archivo | Observado | Esperado |
|---|---|---|
| docs/adr/ADR-0007-modelo-de-referencia-provisional-brz-2020.md | `26a338106369` | `26a338106369` ✓ (antes `fa7cfcce9d10`) |
| visual/garage-twin-plan.html | `ef43800d1fab` | `ef43800d1fab` ✓ (antes `d0a7a355fcbc`) |
| vehicle-packs/subaru-brz-zc6-2020/pack.yaml | `913bef124224` | ✓ |
| vehicle-packs/subaru-brz-zc6-2020/vehicle.yaml | `aa8c2edb6e00` | ✓ |
| vehicle-packs/subaru-brz-zc6-2020/sources.yaml | `90774d33caae` | ✓ |
| vehicle-packs/subaru-brz-zc6-2020/README.md | `2dff39e87fd3` | ✓ |
| vehicle-packs/subaru-brz-zc6-2020/procedures/cambio-aceite-y-filtro.md | `128b152487b1` | ✓ |
| docs/fuentes.md | `6943156224fa` | ✓ |
| docs/03-arquitectura.md | `72f664a9d26b` | ✓ |
| docs/04-hoja-de-ruta.md | `1b3ba5ac259f` | ✓ |
| README.md | `f88edc7381bf` | ✓ |
| docs/00-resumen-ejecutivo.md (sin cambios) | `c89a7d2bf898` | ✓ |
| docs/06-documentacion-gt86.md (sin cambios) | `e913056446c3` | ✓ |
| docs/08-backlog-mvp.md (sin cambios) | `95d983c8d242` | ✓ |
| AGENTS.md (sin cambios) | `e93d193100d1` | ✓ |
| docs/05-agentes.md (sin cambios) | `628127a57c8c` | ✓ |
| docs/agent-model-routing.md (sin cambios) | `3b24d7f8d5c2` | ✓ |
| docs/schemas/vehicle-pack.v0.1.schema.json (sin cambios) | `312a0795aa93` | ✓ |
| GT86 pack.yaml / vehicle.yaml / sources.yaml | `d231afb92e9b` / `dc817ea1c755` / `4e0f504a3987` | ✓ |
| GT86 README.md / procedures/cambio-aceite-y-filtro.md | `19f858cb3513` / `c3ef0c3d0a9e` | ✓ |

- **Pack GT86 intacto:** S-011 conserva `applies_to_unit: false` en `toyota-gt86-zn6/sources.yaml`; 0 specs GT86 citan S-011; 17 specs con 9 `verified` y 8 `unverified`, sin cambio.
- **Higiene:** 44/44 archivos de texto decodifican en UTF-8 válido y 0 con BOM; 0 CR aislados ni mezcla de finales. CRLF en docs/00, docs/04, docs/08, README.md y visual/garage-twin-plan.html (y docs/05 preexistente sin cambios); LF en ADR-0007, pack BRZ, docs/fuentes.md, docs/03-arquitectura.md y este informe. 0 tokens con forma de VIN en los 44 archivos; 0 PDFs/binarios nuevos; sin nombre del documento privado (S-013).
- **Enlaces relativos (rotos/total):** ADR-0007 0/59; docs/03-arquitectura.md 0/21; README.md 0/18; README del pack 0/14; procedimiento del pack 0/5; docs/fuentes.md 0/2; docs/04-hoja-de-ruta.md 0/0; este informe 0/0; HTML de la vista 0 relativos.

### 4. Veredicto del addendum

**P3-N1, P3-N2, P3-N3 y P3-N4: CORREGIDOS · CERRADOS** en el alcance acotado, sin residuales P0–P3 detectados.

**Veredicto: PARTIAL se mantiene.** G0-ref sigue en PARTIAL y el G0 de la unidad real sigue en PARTIAL sin cambio. Se mantienen las condiciones ya registradas: R-1 vigente y licencia de S-011 pendiente (R-1 no es una licencia); rótulo de mercado EE. UU. sin confirmar en el ejemplar; datos críticos de ejecución bloqueados (soportes/gate S-02, secuencia de vaciado/instalación del tapón, LU-2 y precondiciones de arranque, piezas OEM, plan/intervalo/recordatorio, tolerancias); identidad con página pendiente; procedimiento estructurado y bindings 2D inexistentes; regla 7 no verificable sin código/UI. Este addendum no cambia G0-ref ni G0 real.

**Sin verificar en esta pasada:** barrido de las 4.202 páginas de S-011 (no reejecutado; hechos de «drivetrain»/p. 45 tomados del barrido previo de §3.6 y §5 P3-N3); S-013 no se ha abierto; no hay código/UI para la regla 7; no hay repositorio Git en el workspace, por lo que la no regresión del contenido se comprobó contra los hashes esperados y contra los valores, unidades, condiciones y reservas documentados en §3.2–§3.3 de este informe.

*Fin del addendum.*
