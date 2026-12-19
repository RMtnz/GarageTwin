# Auditoría QA 2026-12-15 · BRZ 2020: evidencia nueva de S-011 (pp. 935 y 1188), correcciones H-2/H-3/H-4/H-5 y re-evaluación de G0-BRZ

- **Fecha:** 2026-12-15
- **Auditor:** Verificador de Seguridad y Calidad (`qa-safety-verifier`), auditoría independiente. No ha editado el entregable; este informe es el único artefacto escrito.
- **Alcance:** verificar con evidencia propia (1) la evidencia nueva atribuida a S-011: pp. 935 y 1188 (paso «Engine oil draining»), pp. 1176 y 1178–1180, p. 13, p. 4 y barrido completo de las 4.202 páginas sobre puntos de apoyo con soportes de gato; (2) que el pack `subaru-brz-zc6-2020` no ha cambiado valores, estados ni el aviso persistente literal al ampliar orígenes y `pending`; (3) las correcciones H-2, H-3, H-4 y H-5 y el estado de H-1; (4) la re-evaluación de G0-BRZ-01…G0-BRZ-10 con el pack actual; (5) la higiene, enlaces y hashes. No se reabren los informes históricos de cierre del pack ni del GT86.
- **Workspace:** `C:/Users/usuario/.minimax/sessions/mvs_cbf270f6666246579be86eabc3e614a5/workspace`
- **Método:** lectura de archivos y líneas; SHA-256 propio; `npm test` y `npm run validate:packs`; compilación CLI con `--out` en `%TEMP%`; validación independiente con Python 3 + PyYAML + `jsonschema` (`Draft202012Validator` + `FormatChecker`); relectura directa con `pypdf` del PDF de S-011 (páginas clave y barrido completo de las 4.202 páginas) y de los PDF locales S-012, S-013 y S-014; búsqueda por página en los textos extraídos; inspección de la prueba `tests/packs-reales.test.ts` y de `renderReport`; higiene global (BOM, EOL, tokens con forma de VIN, enlaces relativos).
- **Límites:** no hay Git ni copia previa del pack en el workspace: no se ha hecho un diff byte a byte contra la versión anterior; la estabilidad de valores y estados se ha comprobado contra el estado registrado en la re-auditoría anterior y contra S-011. No se ha inspeccionado visualmente la ilustración XF8S de S-016 (fuente no oficial y no aplicable, además de prohibida su copia) ni se ha vuelto a leer la app `t3Portal-GT86.app`; no se ha accedido a la web oficial japonesa S-015 (solo se verifica su registro y el dictamen previo). No existe UI ni checklist exportable separada (fase (c)). No se ejecutó `npm install` ni se instaló software.

## Veredicto por área

| Área | Veredicto | Resumen |
|---|---|---|
| Evidencia nueva de S-011 (pp. 935/1188, barrido de soportes) | **PASS** | Verificada directamente contra el PDF (4.202 páginas, SHA-256 `75679f723f312d…`): las pp. 935 (EM–77, paso 10) y 1188 (LU–14, paso 9) documentan «Engine oil draining» con tapón y junta nueva a 41.7 N·m; el barrido completo da 0 apariciones de «jack stand», «jack stands», «safety stand», «support location», «lift point», «jack point»; p. 1022 menciona «jack up point» sin localización y p. 3530 remite a IN-6 (PDF p. 8), que no contiene procedimiento de elevación. |
| Pack BRZ (`subaru-brz-zc6-2020`) | **PARTIAL** | H-3 y H-5 cerrados en el pack; H-2 cerrado en los puntos listados con un residual P3 acotado (notas de S-012/S-013/S-015 en `sources.yaml`); sin cambios de valores, estados (11/7/5), `status: draft`, `executable: false`, `last_reviewed` ni `last_review_report`; 0 errores; G0-BRZ sigue abierto (05, 06 y 07 incumplidos; 03 y 09 parciales). |
| Procedimiento borrador (`procedures/cambio-aceite-y-filtro.md`) | **PASS con observaciones P3** | Describe la secuencia ahora documentada (pp. 935/1188) sin inventar y mantiene el bloqueo fail-closed de S-02, de las precondiciones de arranque y de la unión condicional; coherente con 11/7/5. Observaciones P3 solo de textos de estado (cabecera «S-012…S-015 pendientes de dictamen QA» sin matiz) y de documentación de Mavis. |
| Aviso persistente y prueba H-4 | **PASS** | Literal contractual íntegro en README, `pack.yaml`, `vehicle.yaml` y procedimiento; bundle compilado con el aviso exacto (normalizado) y sin el literal antiguo; prueba con igualdad estricta en bundle, artefacto `pack.bundle.json` e informe `sim-core`, y ausencia del literal antiguo; 103/103 pruebas en verde. |
| Núcleo/compilador (fase (b)) | **PASS** | Sin cambios en `packages/`; `npm test` 103/103; `npm run validate:packs` exit 0; ninguna regresión. |
| Documentación de Mavis/UX fuera del pack | **PARTIAL con observaciones P3** | H-1 y H-5 cerrados en `docs/04`, `docs/08`, `docs/03:65` y `docs/schemas/README.md`; quedan hashes superados del pack, una afirmación superada en `docs/03:201` (dice que S-011 no contiene el paso de vaciado), `docs/fuentes.md` sin pp. 935/1188, el HTML visual con el aviso «pendiente de QA» y el diseño 2D con el literal antiguo. |
| **G0-BRZ** | **PARTIAL · puerta abierta (no PASS)** | 01, 02 (con reservas registradas), 04 y 08 (fase (b)) cumplen; 03 y 09 parciales; 05, 06 y 07 no cumplen; 10 no puede cumplirse sin PASS de G0-BRZ. Un futuro PASS de G0-BRZ no equivaldría a `validated` ni a `executable: true`. |

No hay hallazgos **P0**, **P1** ni **P2** abiertos. Los hallazgos abiertos son **P3** (residuales R-1…R-4).

## 1. Comprobaciones realizadas y resultados

### 1.1 Comandos y validación independiente

- **`npm test`:** exit 0; **103 pruebas, 103 pass, 0 fail, 0 cancelled, 0 skipped** (`~2,4 s`). Incluye los dos tests reales BRZ del aviso persistente y el test Windows de la CLI.
- **`npm run validate:packs`:** exit 0.
  - BRZ: «VÁLIDO · errores=0 · avisos=0 · modo 2D»; `fuentes=6 · specs=23 · estados=0 · piezas=0 · herramientas=0 · consumibles=0 · procedimientos=0 · pasos=0 · diagnósticos=0 · assets=0`; `pack_hash ae042610c68c9aa0b73dccf3c7c249d3b275dc50a59137c78d75083e8dbf36be`.
  - GT86: «VÁLIDO · errores=0 · avisos=1 · modo 2D»; 1 aviso `E-UNIT vehicle.yaml#/unit_profile/engine_code:47`; `fuentes=13 · specs=17`; `pack_hash 5908cc343d68ad6aa32ba4e75a70ecf365305da51a0302d8e99af9a9c5a47014` (idéntico a la re-auditoría anterior).
- **Validación independiente (PyYAML + `jsonschema` `Draft202012Validator` + `FormatChecker`):** `pack.yaml`, `vehicle.yaml` y `sources.yaml` del BRZ → **0 errores** en los tres.
- **Compilación CLI independiente a `%TEMP%`** (`--out C:/Users/usuario/AppData/Local/Temp/gt_qa_brz_check01 --json`): exit 0, 5 artefactos; `compile.report.json` `ok: true`, `errors: []`, `warnings: []`; bundle `status: draft`, `version: 0.1.0-plan`, `pack_hash ae042610…`, 23 specs (11 `verified` / 7 `unverified` / 5 `quarantine`), 0 procedimientos, 0 estados, 0 assets.
- **Aviso en artefactos:** `pack.bundle.json` → `persistent_notice.declared = true`, `source = README.md`, 1 párrafo; texto normalizado **igual** al literal contractual; «modelo de referencia provisional» **ausente**.
- **Higiene global (110 archivos antes de este informe):** 0 BOM; 0 archivos con EOL mixtos; CRLF solo en `README.md`, `docs/00`, `docs/01`, `docs/04`, `docs/05`, `docs/08` y `visual/garage-twin-plan.html` (los 7 ya conocidos); 103 archivos LF. Pack BRZ: exactamente 5 archivos, todos LF, sin BOM, 0 tokens con forma de VIN. Enlaces relativos: README del pack 23/23 válidos, procedimiento 7/7 válidos. `docs/reviews/` tenía 9 archivos antes de este informe.

### 1.2 Hashes SHA-256 propios (coinciden con los declarados)

| Archivo | SHA-256 (12 hex) | Coincide |
|---|---|---|
| BRZ `pack.yaml` | `2fed915658ac` | sí |
| BRZ `vehicle.yaml` | `95061e5fbb77` | sí |
| BRZ `sources.yaml` | `4f1472bbfaeb` | sí |
| BRZ `README.md` | `20e6e1549040` | sí |
| BRZ `procedures/cambio-aceite-y-filtro.md` | `1f2f5e57842e` | sí |
| `tests/packs-reales.test.ts` | `a7e54b05bef0` | sí |
| S-011 `2020_BRZ_Service_Manual_G4470BE_V1.pdf` | `75679f723f31` (completo `75679f723f312d26b948478dbacc15cf5a9cf173400ba3c88f2896e4507f93c5`) | sí (prefijo declarado) |
| S-012 `2020_BRZ_Owners_Manual_MSA5M2006A_STIS.pdf` | `6aea998d4aa7…` (completo) | sí |
| S-013 `2020_BRZ_Specifications_media_subaru_id1463.pdf` | `b61a7d7e7405…` (completo) | sí |
| S-014 `2020_Subaru_Warranty_and_Maintenance_Booklet_020720.pdf` | `a3278c2c15cf…` (completo) | sí |
| GT86 5 archivos | `d231afb92e9b` / `dc817ea1c755` / `4e0f504a3987` / `19f858cb3513` / `c3ef0c3d0a9e` | intactos (iguales a la re-auditoría anterior) |
| `ADR-0008` | `dd8ce26ee501` | coincide con `docs/04:52` y `docs/08:15` (H-1 cerrado) |

Otros hashes de documentos en este estado: `docs/03` `62b08dd19b52`, `docs/04` `63e3ea50b925`, `docs/08` `5d5a1826444f`, `docs/00` `ba2b0452870a`, `README.md` raíz `18022495d8f5`, `docs/fuentes.md` `e7e03f6dc5db`, `visual/garage-twin-plan.html` `5127fc7d285b`, `packages/viewer-2d/README.md` `0a067c3b9d72`, `docs/06-documentacion-gt86.md` `7491b4e5d7ca`, `ADR-0007` `000ae2bc51eb`, `ADR-0001` `f17a7c95fb42`, `ADR-0009` `da923629c7f3`.

## 2. Evidencia nueva de S-011: verificación independiente

### 2.1 Paso «Engine oil draining» (pp. 935 y 1188) — CONFIRMADO

Releído directamente del PDF (no solo del texto preextraído):

- **PDF p. 935** (cabecera «Engine mechanical － Partial engine ASSY (FA20) EM–77»): «10. Engine oil draining — (1) Remove the oil filler cap. (2) Remove the oil pan drain plug and gasket. (3) After draining the oil, install the oil pan drain plug with a new gasket. Standard value: T=41.7N·m {425kgf·cm} {30.8ft·lbf}».
- **PDF p. 1188** (cabecera «LU–14 Lubrication － Oil pump ASSY (FA20)»): «9. Engine oil draining — (1) Remove the oil filler cap. (2) Remove the oil pan drain plug and gasket. (3) After draining the oil, install the oil pan drain plug with a new gasket. Standard value: T=41.7N·m {425kgf·cm} {30.8ft·lbf}».

Por tanto, la afirmación del pack de que el paso de vaciado, la retirada del tapón y la instalación con junta nueva a 41.7 N·m constan en S-011 (pp. 935 y 1188, mismo manual 2020, motor FA20) es **verificada**. La última afirmación del informe anterior («S-011 pp. 1178–1180 no contienen el paso…») queda superada solo en cuanto a S-011 en conjunto: las pp. 1178–1180 siguen sin contenerlo, pero pp. 935 y 1188 sí lo contienen. El pack actual formula bien ambas cosas por separado.

### 2.2 Resto de páginas citadas de S-011 — CONFIRMADO

- **p. 1178 (LU–4):** vista explosionada «Oil & oil filter (FA20)» con 14 {143, 10.3}, 45 {459, 33.2} y 41.7 {425, 30.8}; juntas marcadas «Non-reusable part» (tapón de vaciado, unión del filtro, etc.).
- **p. 1179 (LU–5):** filtro con `SST 18332AA020`; unión del filtro: retirada y montaje con `NOTE: Perform this operation as necessary`; valor estándar del montaje `T=45N·m {459kgf·cm} {33.2ft·lbf}`; filtro nuevo: goma lubricada, apretar a mano y con SST `T=14N·m {143kgf·cm} {10.3ft·lbf}`; aviso de par excesivo al combinar torquímetro y SST; fórmula `T'=T×L2/(L1+L2)`, `L1 0.080m {3.150 in}`; llenado de aceite e instalación de la tapa.
- **p. 1180 (LU–6):** «6. Engine oil level check (Refer to LU - 2)» y «7. Engine oil leakage check (1) Start the engine and make sure that there is no oil leakage at the connected and tightened portions where the work has done.». **No da precondiciones de arranque** (ni nivel, ni tapa, ni vehículo en el suelo, etc.).
- **p. 1176 (LU–2):** «1. Engine oil level check» con paso (5) «Start the engine to circulate the oil in the engine» y (6) «Five minutes after stopping the engine, check that the engine oil level is between the L and F marks…»; leyenda *6 «Approx. 1.0 L (1.1 US qt, 0.9 Imp qt)»; «2. Engine oil quality check» y «3. Oil pressure check» (50 kPa a ralentí; 350 kPa a 6.000 rpm; 80 °C).
- **p. 13 (IN–11):** «Use 0W-20 (synthetic oil)»; API SN o SN PLUS «Resource Conserving» / ILSAC GF-5 «Starburst mark»; tabla FA20: solo cambio de aceite 5.2 {5.5, 4.6} L; aceite y filtro 5.4 {5.7, 4.8} L; nota: la cantidad de llenado es la del aceite vaciado por el tapón de vaciado.
- **p. 27 (IN–25):** rótulos «SERVICE DATA (brembo type)» para freno delantero y trasero (localizado, no revisado; pospuesto a G2).
- **Rótulo de mercado en S-011:** en la relectura del texto completo, «United States»/«Canada» solo aparece en p. 1261 (nota del control de crucero). No hay rótulo de edición; se confirma la cautela registrada en el pack.

### 2.3 Puntos de apoyo con soportes de gato — AUSENCIA CONFIRMADA

- **p. 4 (IN–2):** «(2) Although a description of the following elemental procedures has been omitted from this manual… (a)Jacking and lifting procedures»; «(2) …preparation items that are considered to be of general use for repair procedures (such as tool stands, jacks and rigid racks) are omitted.»
- **Barrido completo directo del PDF con `pypdf`** (4.202 páginas, 1 página sin texto, 124,2 s) sobre todo el texto extraíble:

| Término (insensible a mayúsculas) | Apariciones | Páginas |
|---|---|---|
| `jack[\s-]?stands?` | **0** | — |
| `safety\s+stands?\b` | **0** | — |
| `support\s+locations?` | **0** | — |
| `lift\s*points?` | **0** | — |
| `jack[\s-]+points?` | **0** | — |
| `jack[\s-]+up` | 3 páginas | 1022, 1837, 1887 (sin puntos de apoyo; no es el compuesto con guion «jack-up», que no aparece) |
| `tool\s+stands?` | 1 | 4 |
| `rigid\s+racks?` | 2 | 4, 1022 |
| `swing\s+arm` | 1 | 3530 |

- **p. 1022 (FU–48):** «(i) Jack up the vehicle front and set the rigid rack to the jack up point. CAUTION: When jacking up the vehicle front, be sure to set the wheel stoppers to rear tires. NOTE: Set the rigid rack height to between 410 mm and 455 mm.» — menciona «jack up point» sin definirlo ni localizarlo.
- **pp. 1837 y 1887:** «Jack up the vehicle, and then remove the front tires» (inspección de suspensión) y «Jack up the axle carrier by placing a wooden block…» (estabilización); no definen puntos de apoyo del vehículo.
- **p. 3530 (SB–8):** «(1) Lift up the vehicle by using the swing arm lift. (Refer to IN - 6)». **IN–6 = PDF p. 8** (cabecera «IN–6 Summary － Working precautions and notes / Precautions»): solo precauciones de airbags SRS, pretensores y desconexión del borne negativo de batería; 0 apariciones de «jack», «lift» o «stand». No existe procedimiento de elevación en IN–6.

**Conclusión:** S-011 no contiene puntos de apoyo con soportes de gato ni un procedimiento de elevación aplicable; no hay página oficial aplicable al BRZ 2020 que satisfaga G0-BRZ-05. Se confirma también el resto del barrido declarado (sin plan de mantenimiento, sin identidad ZC6/1998/boxer).

### 2.4 S-012, S-013, S-014 — CONFIRMADO en los PDF locales de la biblioteca privada

- **S-012** (560 páginas; SHA-256 completo coincide): p. 453 «Before jacking up the vehicle» (superficie dura y plana, freno de estacionamiento, palanca en P en automáticos o R en manuales, motor apagado, luces de emergencia); p. 457 solo «…until the notch of the jack is in contact with the jack point» (sin coordenadas; ilustración no inspeccionada); p. 462 «Using the tire jack»: el gato del vehículo solo para cambiar neumáticos o cadenas, no usar otros gatos, «Do not put any part of your body under the vehicle supported by a jack», «Do not start or run the engine while your vehicle is supported by the jack», «Use a jack stand if it is necessary to get under the vehicle» — sin puntos de apoyo con soportes de gato. pp. 357 y 492: «wait more than five minutes» / «wait more than 5 minutes»; p. 358: «Oil quantity (Low → Full) 1.1 qt. (1.0 L, 0.9 Imp. qt.)»; p. 491: FA20, «Horizontally opposed, liquid cooled 4 cylinder, 4-stroke gasoline», 86 × 86 mm, 1998 cm³; p. 492: API SN/SN PLUS (Resource Conserving), ILSAC GF-5, SAE 0W-20, 5,2 L sin filtro / 5,4 L con filtro.
- **S-013** (2 páginas; SHA-256 coincide): p. 1 contiene «horizontally opposed (SUBARU BOXER)», «1,998 cc», «Rear-wheel drive with Torsen® limited-slip differential», «Limited only».
- **S-014** (32 páginas; SHA-256 coincide): p. 28 «2020 MY All Vehicles – Federal/California Specifications Vehicles», filas «1 Engine oil» y «2 Engine oil filter» con «R» en todas las columnas (6, 12, … 132 meses / 9.600, 19.200, … km / 6.000, 12.000, … mi); p. 29 nota 1: «…engine oil and filter should be changed every 3,000 miles (4,800 km) or 3 months».
- **S-015** (catálogo web oficial de Subaru Japón): no se ha vuelto a acceder a la web; se mantiene el registro previo (solo ZC6, mercado Japón, aplicabilidad parcial; no acredita por sí sola la edición EE. UU.).
- **S-016** (`t3Portal-GT86.app`, 86 MY 2017 EE. UU., copia no oficial): no se ha releído en esta auditoría; se mantiene el dictamen T3 ya emitido (admitida condicionalmente, no oficial, aplicabilidad al BRZ 2020 **no**, ilustración XF8S no basta como localización). No se admite como fuente aplicable.

## 3. Estabilidad del pack y correcciones H-2/H-3/H-4/H-5

### 3.1 Valores, estados y aviso — sin cambios observados

- **Recuento real (PyYAML y bundle):** 23 `candidate_specs` → **11 `verified`** (D-01…D-11: `engine.oil.capacity_with_filter` 5.4 L, `capacity_without_filter` 5.2 L, `viscosity` «SAE 0W-20 sintético», `quality` «API SN/SN PLUS «Resource Conserving» o ILSAC GF-5», `drain_plug_torque` 41.7 N*m, `filter_union_torque` 45 N*m, `filter_torque` 14 N*m, `filter_sst` 18332AA020, `torque_wrench_formula`, `torque_wrench_l1` 0.08 m, `drain_plug_gasket` no reutilizable), **7 `unverified`** (D-12, D-13, D-14, D-15, D-16, D-21, D-22), **5 `quarantine`** (D-17, D-18, D-19, D-20, D-23). Valores y estados coinciden con los registrados en la re-auditoría anterior; no hay Git ni copia previa para diff literal (ver límites).
- **S-016:** las 8 specs tienen `applies_to_unit: false` (`vehicle.yaml:648-901`); la reserva común y las `conditions.note` reflejan el estado real (D-16/D-21/D-22 «Candidato unverified…»; D-17/D-18/D-19/D-20/D-23 «Candidato en quarantine…»).
- **D-05 y D-11:** el `origin` se amplía a pp. 935 y 1188 sin cambiar valor, unidad, condiciones ni estado (`vehicle.yaml:276` y `:495`; comprobado en el volcado estructurado).
- **`pack.yaml`:** `status: draft` (`:20`), `maint.oil_and_filter` `status: draft` / `executable: false` (`:106-109`), `last_reviewed: "2026-12-15"` y `last_review_report: "docs/reviews/2026-12-15-pack-referencia-brz-2020-revision-cierre.md"` sin cambios (`:130-131`).
- **`pending`:** 14 entradas en `vehicle.yaml:903` (0 en `pack.yaml`, donde el esquema no lo admite).
- **Aviso persistente literal** (normalizado a espacios simples): presente 1 vez en `README.md` (primer blockquote, línea 3), 2 en `pack.yaml` (`title` y `description`), 1 en `vehicle.yaml` (`model_years_note`) y 1 en la cabecera del procedimiento (línea 3). Frase antigua «Modelo de referencia provisional»: 0 apariciones en `pack.yaml`, `vehicle.yaml` y procedimiento; 1 en `README.md:159`, que es el título legítimo del enlace a ADR-0007.

### 3.2 H-2 · Textos de identidad/mercado y reservas de las 11 `verified` — CERRADO en lo listado, con residual R-1 (P3)

- Verificado en el pack: `pack.yaml`, `vehicle.yaml`, `README.md` y el procedimiento distinguen «G0-BRZ-02 cumplido con reservas registradas» (edición EE. UU. 2020 acreditada por S-012/S-013/S-014; ZC6 solo por S-015, Japón, parcial; «primera generación» no consta en fuente) de «S-012…S-015 y D-12…D-15 pendientes de dictamen QA solo para la promoción de sus propias specs». Las 11 reservas de las specs `verified` son idénticas entre sí, contienen «dictamen QA 2026-12-15: G0-BRZ-02 cumplido con reservas registradas» y ya no contienen «S-013, S-014; pendiente».
- **Residual R-1 (P3):** las notas de fuente de S-012 (`sources.yaml:369-370`: «Pendiente de dictamen del Verificador para cualquier uso en specs o identidad»), S-013 (`:411-412`: «Pendiente de dictamen del Verificador para su uso en identidad») y S-015 (`:504`: «Pendiente de dictamen del Verificador») no se actualizaron y contradicen el estado proclamado en el resto del pack. No cambia estados ni bloqueos; es contradicción textual P3.

### 3.3 H-3 · Reservas de las 8 specs S-016 — CERRADO

- Las 8 `conditions.reservation` son idénticas y dicen: S-016 admitida condicionalmente por T3 (2026-12-15), aplicabilidad al BRZ 2020: no, la ilustración XF8S no basta como localización, «D-16, D-21 y D-22 siguen unverified sin elevar y D-17, D-18, D-19, D-20 y D-23 están en quarantine con conflictos pendientes de resolución humana; ningún estado se eleva». Ya no aparecen «candidato unverified de S-016» ni «pendiente de dictamen del Verificador (ADR-0009 T3)».
- Las `conditions.note` de las 8 specs coinciden con su estado real (3 «Candidato unverified…», 5 «Candidato en quarantine…») e indican motivo y no uso en simulación/checklist/examen.

### 3.4 H-5 · Descriptor «pack de trabajo inicial (origen ADR-0007)» — CERRADO en el pack

- Títulos/cabeceras verificados: `pack.yaml:1` y `title` (línea 21), `README.md:1`, `vehicle.yaml:2`, `sources.yaml:1` y `procedures/cambio-aceite-y-filtro.md:1` usan «pack de trabajo inicial (origen ADR-0007)». En el pack no queda «pack de referencia provisional» salvo el título real de ADR-0007 enlazado en `README.md:159`.
- `docs/03-arquitectura.md:65` ya matiza la fase (b) («entregada según §12; UI/Tauri/Three.js y resto, pendientes») y `docs/schemas/README.md` ya no contiene «llegará con el compilador».
- **Residual R-3 (P3, fuera del pack):** `packages/viewer-2d/README.md:73` y `:233` conservan el literal antiguo del aviso (diseño 2D); `docs/06-documentacion-gt86.md:115` y `:183` dicen aún «pack de referencia provisional (ADR-0007)» en contexto histórico.

### 3.5 H-4 · Prueba del aviso — CERRADO

- `tests/packs-reales.test.ts:126-127` fija el literal contractual; `:130` el literal antiguo («Modelo de referencia provisional Subaru BRZ 2020»); `:133-135` `normalizeWs` solo colapsa espacios/saltos; `:137-143` `assertNoOldNotice`.
- Bundle real: `:145-161` exige `declared === true`, `source === "README.md"`, igualdad estricta normalizada del texto con el literal y ausencia del literal antiguo. Artefacto `pack.bundle.json`: `:163-174` igualdad estricta normalizada y ausencia del literal antiguo. Informe `sim-core`: `:177-262`, con estado construido desde el bundle real (el `persistent_notice` del plan es el del bundle), exige `notice_included === true`, encabezado del aviso antes de «## Sesión», igualdad estricta normalizada del bloque de cita y ausencia del literal antiguo.
- `packages/sim-core/src/report.ts:33-34` y `:53-57`: el informe toma el aviso de `state.plan.persistent_notice` y solo lo incluye si está declarado y no vacío; no lo inventa.
- Resultado: 2 tests BRZ del aviso en verde dentro de los 103/103; verificación independiente en el bundle compilado (sección 1.1). La observación H-4 queda cerrada.

## 4. Re-evaluación de G0-BRZ-01…G0-BRZ-10

| Criterio | Estado | Evidencia y motivo |
|---|---|---|
| G0-BRZ-01 Unidad y alcance | **Cumple** | `vehicle.yaml:79-80` `unit_profile` `status: incomplete`, 2020 / EE. UU. / 6AT / FA20, `private_vin_ref: null`; alcance `maint.oil_and_filter`; 6MT y frenos fuera; Brembo pospuesto a G2. |
| G0-BRZ-02 Identidad y mercado | **Cumple con reservas registradas** | Verificado independientemente: S-012 p. 491 (FA20, bóxer, 1998 cm³), S-013 p. 1 (SUBARU BOXER, 1.998 cc, tracción trasera Torsen), S-014 EE. UU. 2020, S-015 ZC6 solo Japón (parcial); «primera generación» no consta en fuente; rótulo de mercado no localizado en S-011 (solo p. 1261, nota de control de crucero). El pack lo registra así en `pack.yaml`, `vehicle.yaml`, README y reservas. Residual P3 R-1 en notas de S-012/S-013/S-015. |
| G0-BRZ-03 100 % de specs críticas | **Parcial** | D-01…D-11 `verified` condicionadas (R-1 + cautela de mercado), 0 errores `E-*`; ningún paso ejecutable usa `unverified`/`quarantine` porque no existe procedimiento estructurado; la comprobación «ningún paso/parámetro/precondición depende de datos no verificados» es hoy vacía y deberá repetirse sobre el `Procedure` YAML. |
| G0-BRZ-04 R-1 y uso interno | **Cumple** | R-1 en `sources.yaml`, reservas de las 11 specs, `pack.yaml` y README del pack; declaración del usuario (2026-12-15) registrada; licencia externa pendiente; sin comercialización ni redistribución. |
| G0-BRZ-05 Soportes de gato (gate S-02) | **No cumple · abierto** | Confirmado con barrido completo directo del PDF: S-011 no contiene puntos de apoyo con soportes de gato (0 «jack stand/jack stands/safety stand/support location/lift point/jack point»; p. 4 omite elevación y herramientas generales; p. 1022 «jack up point» sin localización; pp. 1837/1887 sin puntos; p. 3530 remite a IN–6 = p. 8, solo precauciones SRS/batería). S-012 p. 462 exige jack stand pero no da puntos; p. 457 solo nombra el «jack point» del gato del vehículo para cambiar un neumático. S-016 no es aplicable (2017 86 EE. UU., no oficial, `applies_to_unit: false`, T3); D-16 `unverified` y D-17 `quarantine`; la ilustración no basta como localización. No existe spec `lift.support_points.*` verificada ni `states.yaml` con `vehicle.supported_on_jack_stands`. |
| G0-BRZ-06 Secuencia completa documentada | **No cumple · abierto (con avance)** | **Documentado con página:** paso «Engine oil draining» en S-011 pp. 935 (EM–77, paso 10) y 1188 (LU–14, paso 9) — tapa de llenado, retirada del tapón de vaciado y junta, instalación con junta nueva a T = 41.7 N·m {425 kgf·cm} {30.8 ft·lbf}; vista explosionada y pares en p. 1178; filtro/SST/fórmula/unión condicional en p. 1179; llenado/tapa en p. 1179 y p. 13; nivel remitido a LU-2 en p. 1180 y LU-2 en p. 1176; fugas en p. 1180. **Falta:** (a) precondiciones del arranque/comprobación de fugas: S-011 p. 1180 no las da y pp. 935/1188 tampoco; S-012 p. 462 solo prohíbe arrancar con el vehículo sostenido por el gato; S-016 (XFN4 paso 7) no precisa si está en el suelo y no es aplicable/en quarantine; (b) modelar la unión condicional («Perform this operation as necessary», p. 1179) como condicional/opcional explícita en procedimiento estructurado; (c) dictamen de D-14 (1,0 L L→F) y D-15 (espera: «Five minutes» frente a «more than five minutes»), hoy `unverified`; (d) el `Procedure`/`Step` estructurado con verificación final no existe. |
| G0-BRZ-07 Procedimiento estructurado, estados y 2D | **No cumple · abierto** | Solo existe el borrador Markdown; el pack contiene 5 archivos y 0 `procedures/*.yaml`, 0 `states.yaml`, 0 `visual_bindings`, 0 `assets/`/SVG y 0 registro de licencias. El wireframe, contrato y SVG original siguen en `packages/viewer-2d/`, fuera del pack (pendiente copiar y licenciar). No puede completarse con una spec `lift.support_points.*` ausente: el compilador exige en pasos `drain` la precondición `vehicle.supported_on_jack_stands` o emite `E-SAFETY-GATE` (`semantics.ts:804-807`), el estado debe estar declarado en `states.yaml` o `E-STATE-UNDECLARED` (`:308`), activar el estado protegido en un procedimiento no `validated`/`executable` es `E-SAFETY-GATE` (`:777-779`), `parameters.support_points` debe ser `@spec(lift.support_points.<…>)` (`:721-730`; spec inexistente → `E-REF`; D-16 `unverified` → `E-SPEC-UNVERIFIED`, error si es ejecutable; forzarla a `verified` daría `E-SOURCE` porque S-016 tiene `applies_to_unit: false`, `:241-243`, además de `E-SPEC-COND` por condiciones 2017). Sin bindings 2D → `E-VISUAL-2D`; sin licencia → `E-LICENSE`. |
| G0-BRZ-08 Mecanismo del aviso persistente | **Cumple en fase (b) (sin observación H-4)** | Aviso literal nuevo en los 4 lugares del pack; bundle `persistent_notice` exacto y sin literal antiguo; contrato de ubicaciones en `docs/03-arquitectura.md:203`; prueba real sobre bundle, artefacto e informe del `pack_id` (H-4 cerrado). Quedan para fase (c) las ubicaciones de UI (sesión y biblioteca) y la checklist exportable separada. |
| G0-BRZ-09 Cero contradicciones críticas | **Parcial · no cumple** | Los conflictos están aislados en `quarantine` (D-17, D-18, D-19, D-20, D-23; S-016 no aplicable al BRZ 2020) y D-15 es `unverified`, pero el criterio exige «`quarantine` resuelto»: la resolución humana de los 5 candidatos sigue pendiente y D-15 sigue sin dictamen registrado. No hay contradicción crítica activa en datos aplicables: la evidencia de S-011 pp. 935/1188/1178/1180 y p. 13 permite resolver los conflictos de S-016 por no aplicabilidad y prevalencia de la fuente aplicable (ver §6.A). |
| G0-BRZ-10 Auditoría QA sin P0/P1 y PASS | **No cumple** | Este informe no abre P0/P1/P2, pero emite PARTIAL: no hay PASS de G0-BRZ mientras 05, 06 y 07 sigan abiertos y 03 y 09 parciales. |

**Veredicto G0-BRZ: PARTIAL — puerta abierta.** No existe base para PASS. El pack debe seguir `draft`, el procedimiento `executable: false` y sin promociones; un futuro PASS de G0-BRZ no equivaldría a `validated` ni a `executable: true` (decisión separada del Verificador, ADR-0008 §3, ADR-0002/ADR-0003).

## 5. Hallazgos

**P0:** ninguno. **P1:** ninguno. **P2:** ninguno.

### R-1 · P3 · Notas de fuente S-012/S-013/S-015 aún «pendientes de dictamen» para identidad (residual H-2)

- **Condición que lo dispara:** leer las notas de S-012, S-013 y S-015 en `sources.yaml` después de que el dictamen QA 2026-12-15 diera G0-BRZ-02 por cumplido con reservas registradas.
- **Impacto observado:** contradicción textual de estado: las notas dicen que cualquier uso en specs o identidad está pendiente de dictamen, mientras `pack.yaml`, `vehicle.yaml`, README y las reservas de las 11 specs afirman que la identidad/mercado está dictaminada con reservas y que S-012…S-015 solo siguen pendientes para la promoción de sus propias specs. No eleva ni rebaja estados, no altera bloqueos ni comportamiento del compilador. Sin impacto de seguridad.
- **Evidencia reproducible:** `vehicle-packs/subaru-brz-zc6-2020/sources.yaml:369-370` (S-012), `:411-412` (S-013), `:504` (S-015).
- **Corrección sugerida:** sustituir esas frases por «dictamen QA G0-BRZ-02 emitido con reservas registradas (2026-12-15: identidad/mercado); pendiente de dictamen solo para la promoción de sus propias specs».

### R-2 · P3 · Redacción superada en la nota de S-016 («a dictamen QA»)

- **Condición que lo dispara:** leer `sources.yaml` en la entrada S-016.
- **Impacto observado:** la frase «Divergencias con las fuentes oficiales del BRZ 2020 (sin resolver; a dictamen QA, ADR-0009 T3)» sugiere que el dictamen T3 aún no se ha emitido, aunque el mismo archivo lo cita después como emitido y las specs ya están en `quarantine`/`unverified`. Sin impacto de seguridad.
- **Evidencia reproducible:** `sources.yaml:591-592`.
- **Corrección sugerida:** «…(resueltas en lo que respecta a su no aplicabilidad y estado por el dictamen QA T3 de 2026-12-15; conflictos conservados en `quarantine` para resolución humana)».

### R-3 · P3 · Documentación de Mavis/UX con hashes superados y afirmaciones anteriores a la evidencia de pp. 935/1188

- **Condición que lo dispara:** contrastar los documentos de estado con el pack actual y con la evidencia verificada de S-011.
- **Impacto observado:** el lector puede creer que S-011 no contiene el paso de vaciado (falso) o que el pack sigue en la instantánea anterior (`pack_hash 839af8dc719c…` y hashes de archivo antiguos). El diseño 2D y la vista visual aún muestran el aviso con literal antiguo o como «pendiente de QA». No afecta a ejecución, bloqueos ni seguridad; el pack sigue en `draft`.
- **Evidencia reproducible:**
  - `docs/03-arquitectura.md:201`: «…pp. 1178–1180 (sin paso de vaciado/instalación del tapón ni precondiciones de arranque en el texto…» y «`pack_hash 839af8dc719c…`».
  - `docs/00-resumen-ejecutivo.md:48` y `README.md:64`: BRZ «`pack_hash 839af8dc719c…`» (actual: `ae042610c68c…`).
  - `docs/04-hoja-de-ruta.md:53`: hashes de archivo del pack anteriores (`624e5f378946`, `e5ca0c0c7db9`, `56f67b6bfbad`, `f6ecb8304e09`, `a73e3364bbd8`; actuales `2fed915658ac`, `95061e5fbb77`, `4f1472bbfaeb`, `20e6e1549040`, `1f2f5e57842e`); `docs/04:57` aún «observación P3 (prueba del aviso)» ya cerrada; `docs/04:58` «Auditoría QA… Pendiente (siguiente paso)».
  - `docs/08-backlog-mvp.md:14` (GT-101: «S-011 ampliado (LU-2 p. 1176, pp. 1178–1180…)» sin pp. 935/1188).
  - `docs/fuentes.md:15` y `:64`: revisión de S-011 sin pp. 935/1188 ni el barrido nuevo.
  - `visual/garage-twin-plan.html:1008`: «La redacción literal del aviso persistente pasará de… (pendiente de QA)» (ya aplicada y verificada).
  - `packages/viewer-2d/README.md:73` y `:233`: literal antiguo «Modelo de referencia provisional Subaru BRZ 2020 (EE. UU.)…» en el diseño 2D.
  - `docs/06-documentacion-gt86.md:115` y `:183`: «pack de referencia provisional … (ADR-0007)».
- **Corrección sugerida:** actualizar hashes y textos de estado en `docs/00`, `docs/03`, `docs/04`, `docs/08`, `docs/fuentes.md` y `README.md`; retirar «sin paso de vaciado» de `docs/03:201`; actualizar el literal del aviso en `visual/garage-twin-plan.html` y `packages/viewer-2d/README.md` (o rotularlo como histórico); opcionalmente añadir «histórico» en `docs/06`. La cabecera del procedimiento (`:4`) también puede matizar «S-012…S-015 (oficiales, pendientes de dictamen QA solo para la promoción de sus propias specs)».

### R-4 · P3 informativo · Rutas locales con nombre de usuario en el pack

- **Condición que lo dispara:** publicar o compartir el pack fuera del uso interno/local.
- **Impacto observado:** `README.md` y `sources.yaml` contienen rutas `C:/Users/usuario/…` como `locator` de la biblioteca privada y de la app S-016 (6 y 10 menciones). No son VIN ni datos de la unidad; ya se señaló en la auditoría anterior como amparadas por el uso interno de ADR-0009. Sin impacto de seguridad en uso interno.
- **Evidencia reproducible:** `README.md` y `sources.yaml` del pack (búsqueda `usuario`).
- **Corrección sugerida:** mantener el pack sin publicar; si alguna vez se distribuye, parametrizar o retirar las rutas locales.

### Cierre de H-1…H-5

| Hallazgo previo | Estado actual |
|---|---|
| H-1 (hash de ADR-0008) | **Cerrado**: `docs/04:52` y `docs/08:15` citan `dd8ce26ee501` = SHA-256 actual de ADR-0008. |
| H-2 (identidad/mercado y reservas) | **Cerrado en el pack** (pack.yaml, vehicle.yaml, README, procedimiento, reservas de las 11 `verified`); residual **R-1** P3 en notas de S-012/S-013/S-015. |
| H-3 (reservas S-016) | **Cerrado**. |
| H-4 (prueba del aviso) | **Cerrado**. |
| H-5 (descriptor y restos de fase (b)) | **Cerrado en el pack**; `docs/03:65` y `docs/schemas/README.md` actualizados; residual **R-3** P3 en `packages/viewer-2d/README.md` y `docs/06`. |

## 6. Respuesta a las cuestiones planteadas

### A. Re-evaluación de G0-BRZ y dictamen sobre 05, 06, 07 y 09

- **G0-BRZ-05 — sigue «no cumple».** Ninguna página oficial aplicable al BRZ 2020 satisface el criterio: S-011 no contiene puntos de apoyo con soportes de gato (confirmado con el barrido completo directo del PDF y lectura de pp. 4, 8/IN–6, 1022, 1837, 1887 y 3530); S-012 p. 462 exige jack stand pero no da puntos (p. 457 solo nombra el «jack point» del gato del vehículo para cambiar un neumático); S-016 no es aplicable (86 MY 2017 EE. UU., no oficial, T3) y su ilustración no basta como localización. Sin spec `lift.support_points.*` `verified` aplicable y sin estado `vehicle.supported_on_jack_stands` declarado, S-02 sigue fail-closed.
- **G0-BRZ-06 — sigue «no cumple», con avance documental sustancial.** Queda documentado con página: el vaciado y la instalación del tapón con junta nueva a 41.7 N·m (S-011 pp. 935 y 1188), el par del tapón en la vista explosionada y la junta no reutilizable (p. 1178), desmontaje/montaje del filtro con SST 18332AA020 a 14 N·m, fórmula del torquímetro, unión del filtro condicional a 45 N·m (p. 1179), llenado y tapa (p. 1179; cantidades y calidad en p. 13), referencia de nivel a LU-2 (p. 1180) con LU-2 revisado (p. 1176) y comprobación de fugas (p. 1180). **Falta exactamente para cumplirlo cuando exista el procedimiento estructurado:** (1) **precondiciones de arranque y comprobación de fugas verificadas con página** (S-011 p. 1180 no las da; pp. 935/1188 tampoco; S-012 p. 462 solo prohíbe arrancar con el vehículo sostenido por el gato; S-016 XFN4 paso 7 no precisa si el vehículo está en el suelo y no es aplicable); (2) **modelar la unión condicional** («Perform this operation as necessary», p. 1179) como paso condicional/opcional explícito y no obligatorio en el YAML; (3) **dictamen de LU-2:** D-14 (1,0 L L→F) y D-15 (espera) son hoy `unverified` (ver más abajo la recomendación sobre D-15); (4) **el propio `Procedure`/`Step` estructurado de la secuencia completa**, con cada paso enlazado a página/fuente y a specs `verified` aplicables (D-01…D-05, D-07…D-11; D-06 modelada como condicional), sin pasos inferidos ni datos de S-016, más la verificación final.
- **G0-BRZ-07 — sigue «no cumple».** Confirmado: el pack tiene 5 archivos y 0 `procedures/*.yaml`, 0 `states.yaml`, 0 `visual_bindings`, 0 SVG dentro del pack y 0 licencia registrada; el borrador Markdown no es ejecutable. No puede completarse con una spec `lift.support_points.*` ausente: un paso `drain` sin la precondición `vehicle.supported_on_jack_stands` produce `E-SAFETY-GATE`; el estado debe estar declarado (`E-STATE-UNDECLARED` si falta); activar el estado protegido en un procedimiento no `validated`/`executable` produce `E-SAFETY-GATE`; `parameters.support_points` está obligado a `@spec(lift.support_points.<…>)` (inexistente → `E-REF`; D-16 `unverified` → `E-SPEC-UNVERIFIED`, error si el procedimiento es ejecutable; forzarla a `verified` → `E-SOURCE` por S-016 con `applies_to_unit: false` y `E-SPEC-COND` por condiciones de 2017); faltan además `visual_bindings.schematic_2d` (`E-VISUAL-2D`) y el asset SVG con licencia (`E-LICENSE`).
- **G0-BRZ-09 — cómo resolver `quarantine` legítimamente (recomendación; no se edita el pack):**
  - **D-17, D-18, D-19, D-20 y D-23 → pasar de `quarantine` a `deprecated` con motivación explícita y conservando el rastro** (no borrar la spec ni la fuente S-016). A la vista de T3 (S-016 no oficial, 86 MY 2017 EE. UU., aplicabilidad al BRZ 2020 **no**) y de S-011 pp. 935, 1178–1180 y 1188, ya no hay conflicto abierto entre fuentes aplicables al BRZ 2020: el BRZ 2020 tiene su propio dato aplicable y documentado (D-05 41,7 N·m en pp. 935/1178/1188 frente a 42 N·m de XFN4; D-08 SST 18332AA020 en p. 1179 frente a 09228-22020; D-04 SN/SN PLUS «Resource Conserving» o ILSAC GF-5 en p. 13 / S-012 p. 492 frente a SL/SM/SN; la secuencia consta en pp. 935/1188 y 1178–1180; S-012 p. 453 — freno de estacionamiento y P/R — contradice las precondiciones con palanca en N de XF8S). La resolución humana debe quedar registrada como decisión (fecha, firma del dueño del pack con visto bueno QA): «candidato no aplicable al BRZ 2020 y superado por fuente aplicable (S-011/S-012); se conserva como rastro histórico en `deprecated` y no se usa en pasos ejecutables ni en cálculo». En `deprecated` el compilador sigue bloqueando su uso en pasos (`E-SPEC-UNVERIFIED` si se referencia) y se elimina el conflicto abierto a efectos de G0-BRZ-09. Alternativa solo si el dueño prefiere no cerrar D-17 por su contenido de seguridad: mantenerlo en `quarantine` y aceptar que G0-BRZ-09 no puede cumplirse; pero para cerrar G0-BRZ-09 la vía legítima es la decisión humana documentada, no borrar ni promover a `verified`.
  - **D-16, D-21 y D-22** (`unverified`) no son conflictos abiertos y no impiden por sí solos G0-BRZ-09; pueden quedarse como rastro `unverified` (bloqueados y no aplicables) o, por coherencia, pasar también a `deprecated` si el dueño decide que no se usarán en este pack. En ningún caso son utilizables en pasos ejecutables.
  - **D-15 (`engine.oil.level_check_wait_time`): no es una contradicción crítica; es una discrepancia menor documentable y no requiere `quarantine`.** S-011 p. 1176 dice «Five minutes after stopping the engine, check…» (paso 6 de LU-2) y S-012 pp. 357 y 492 dicen «wait more than five minutes» / «wait more than 5 minutes»: ambas fuentes oficiales del BRZ 2020 EE. UU. apuntan a una espera de al menos ~5 minutos y la dirección conservadora (esperar más de 5 minutos) evita la lectura falsamente baja y el sobrellenado; no hay acción incompatible ni valor de seguridad en conflicto. Recomendación: registrar D-15 como discrepancia menor armonizada en «más de 5 minutos» (o «≥ 5 min», preferible «> 5 min») citando S-011 p. 1176 y S-012 pp. 357/492; mantenerla `unverified` hasta que el dueño del pack redacte ese texto y el Verificador lo ratifique; una vez dictaminada, puede promoverse a `verified` con ambas páginas para el paso de comprobación de nivel. Mientras siga `unverified` no puede usarse en un paso ejecutable. Una vez resueltos los 5 `quarantine` y dictaminada D-15 como discrepancia menor documentada, G0-BRZ-09 podría darse por cumplido (las contradicciones menores no críticas pueden quedar como pendientes explícitos documentados).
  - Al cerrar la resolución, actualizar también `sources.yaml:591-592` (R-2) y las notas de `vehicle.yaml`/`pack.yaml`/README que siguen describiendo D-17…D-23 como «quarantine (conflicto sin resolver)».

### B. ¿Sigue G0-BRZ en PARTIAL? ¿Base para PASS? ¿Hallazgos nuevos?

- **Sí, G0-BRZ sigue PARTIAL y no existe base para PASS.** 05, 06 y 07 siguen sin cumplirse; 03 y 09 son parciales; 10 no es cumplible sin PASS. No se ha abierto ningún **P0, P1 ni P2** nuevo. Las únicas incidencias nuevas son **P3** (R-1 en notas de fuentes del pack; R-2 redacción; R-3 documentación de Mavis/UX; R-4 rutas locales, informativa).
- **H-2:** cerrado en los puntos listados en la re-auditoría anterior (pack.yaml, vehicle.yaml, README, procedimiento y reservas de las 11 `verified`); residual R-1 (notas S-012/S-013/S-015).
- **H-3:** cerrado. **H-4:** cerrado. **H-5:** cerrado en el pack (y en `docs/03:65` y `docs/schemas/README.md`); residual R-3 en `packages/viewer-2d/README.md` y `docs/06`.
- **H-1:** cerrado (hash actual de ADR-0008 `dd8ce26ee501` coincide con `docs/04:52` y `docs/08:15`).
- **Documentación de Mavis:** pendiente lo descrito en R-3 (hashes del pack en `docs/00:48`, `docs/03:201`, `docs/04:53` y `README.md:64`; afirmación superada de `docs/03:201`; `docs/fuentes.md` y `docs/08:14` sin pp. 935/1188; `docs/04:57-58`; `visual/garage-twin-plan.html:1008`) y del Diseñador de Taller 3D (literal del aviso en `packages/viewer-2d/README.md`).

### C. Veredicto sobre el pack actualizado, el procedimiento y la prueba del aviso

- **Pack BRZ actualizado: PARTIAL.** Correcciones H-2/H-3/H-5 aplicadas y verificadas en lo sustantivo, H-4 cerrado, sin cambios de valores/estados ni del aviso literal; 0 errores de esquema/compilador; G0-BRZ abierto por 05, 06, 07 y 09 y parciales 03. Residuales P3 R-1, R-2 y R-4.
- **Procedimiento `maint.oil_and_filter` (borrador Markdown): PASS como borrador no ejecutable**, con observaciones P3 de textos de estado (cabecera «S-012…S-015 pendientes de dictamen QA» sin el matiz «solo para sus propias specs»). Refleja correctamente la evidencia de pp. 935/1188, no fija puntos de elevación/soportes, bloquea el arranque hasta tener precondiciones verificadas y marca la unión como condicional; no induce a error peligroso en su estado actual porque declara expresamente que no es guía de taller y el pack/el motor bloquean la ejecución (`draft`, `executable: false`, 0 procedimientos estructurados).
- **Prueba del aviso (H-4): PASS.** Igualdad estricta normalizada del aviso en bundle, artefacto `pack.bundle.json` e informe del `pack_id` real, ausencia del literal antiguo en los tres, y 103/103 pruebas en verde.

## 7. Qué falta para cerrar G0-BRZ

1. **G0-BRZ-05 (bloqueante):** fuente oficial aplicable al BRZ 2020 EE. UU. que documente puntos de apoyo con soportes de gato con página/localización (no S-011, no S-012, no S-016); registrarla; crear la spec `lift.support_points.*` en `verified` y aplicable; declarar `vehicle.supported_on_jack_stands` en `states.yaml` (`boolean`, `initial: false`, `protected: true`) y las herramientas con `safety_equipment`; superar `E-SAFETY-GATE`; prueba de que el motor no activa el estado sin la spec verificada.
2. **G0-BRZ-06 (bloqueante):** página verificada con las precondiciones de arranque/comprobación de fugas; modelar la unión condicional como opcional/condicional; dictaminar D-14 y D-15 (D-15 como discrepancia menor armonizada); redactar el `Procedure`/`Step` estructurado completo con páginas/fuentes, verificación final y sin datos `unverified`/`quarantine`/`deprecated`.
3. **G0-BRZ-07 (bloqueante):** `procedures/*.yaml` conforme a v0.1, `states.yaml` con todos los estados usados, `visual_bindings.schematic_2d` para cada paso/objetivo, SVG original en `assets/` con origen, autor, licencia y hash en `assets/licenses.yaml`, y contrato de bindings/wireframe 2D acordado con el Diseñador de Taller 3D.
4. **G0-BRZ-09:** resolución humana documentada de D-17, D-18, D-19, D-20 y D-23 (recomendado: `deprecated` motivado por no aplicabilidad a la vista de S-011/S-012 y T3, conservando rastro); dictamen de D-15 como discrepancia menor; actualizar textos (R-2 y notas de estados).
5. **G0-BRZ-03:** repetir la comprobación sobre el procedimiento estructurado: 100 % de specs consumidas en `verified` aplicables; ningún paso, parámetro, precondición ni check depende de `unverified`/`quarantine`/`deprecated`; 0 errores `E-*`.
6. **G0-BRZ-08 (fase (c)):** ubicaciones de UI (sesión y biblioteca) y checklist exportable separada con el aviso íntegro y su prueba, cuando existan.
7. **G0-BRZ-10:** nueva auditoría QA con veredicto **PASS de G0-BRZ** sin P0/P1 y registro por Mavis en `docs/04`, `docs/08` y, por el dueño del pack, en `pack.yaml`/README. Ese PASS no promueve por sí solo a `validated`/`executable: true`.
8. **P3:** cerrar R-1, R-2, R-3 y, si se va a compartir el pack, R-4.

## 8. Qué queda sin verificar y qué se necesita para verificarlo

1. **Contenido de la app S-016 y de la ilustración XF8S:** no releídos en esta auditoría; no son necesarios para la aplicabilidad al BRZ 2020 (dictamen T3: no aplicable, no oficial) y su ilustración no se copia. Si se quisiera reabrir, haría falta lectura local de la app y un dictamen nuevo.
2. **S-015 (catálogo web oficial japonés):** no se ha vuelto a consultar la web; se mantiene el registro y dictamen previos. Verificarlo exigiría acceso a la URL registrada.
3. **Inmutabilidad literal del pack respecto a la versión anterior:** sin Git ni copia previa no hay diff byte a byte; la estabilidad de valores y estados se ha comprobado contra el estado registrado en la re-auditoría anterior y contra S-011. Para una comprobación literal haría falta la instantánea anterior o hashes por campo.
4. **UI y checklist exportable separada (G0-BRZ-08, fase (c)):** no existen; hará falta implementarlas y probar la inclusión del aviso.
5. **Procedimiento estructurado, `states.yaml` y bindings 2D:** no existen; la comprobación de 03/05/06/07/09 deberá repetirse sobre ellos.
6. **Licencia de S-011 para uso externo/distribución:** no verificada (cuestión legal/decisión del usuario; la declaración del usuario cubre solo el uso interno).
7. **Tipado estático y empaquetado de escritorio:** sin `tsc`, Rust/Tauri ni `node_modules`; no verificados. Modo 3D sobre packs reales no aplica (sin bindings).
8. **GT86:** no reauditado; solo hashes (intactos), validación (válido, 1 aviso `E-UNIT`, mismo `pack_hash`) y `docs/06` por búsqueda; su G0 sigue PARTIAL sin cambio.

## 9. Conclusión

La evidencia nueva de S-011 (pp. 935 y 1188, y el barrido completo sin puntos de apoyo con soportes de gato) queda **verificada de forma independiente contra el PDF**. El pack actualizado conserva valores, estados (11 `verified` / 7 `unverified` / 5 `quarantine`) y el aviso persistente literal; **H-3, H-4, H-5 (en el pack) y H-1 quedan cerrados**, y **H-2 queda cerrado en el pack con un residual P3 acotado** en las notas de S-012/S-013/S-015. El procedimiento borrador es coherente y fail-closed, y la prueba del aviso es estricta. **G0-BRZ sigue en PARTIAL, puerta abierta y sin base para PASS**: faltan los puntos de apoyo con soportes de gato, las precondiciones de arranque, el modelado de la unión condicional, el dictamen de LU-2/D-15, la resolución de los 5 `quarantine`, el procedimiento estructurado con `states.yaml` y bindings 2D con SVG licenciado. El pack debe permanecer en `draft` y el procedimiento en `executable: false`.
