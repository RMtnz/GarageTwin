# Reevaluación de G0-GT86 con la biblioteca Toyota TechDoc · 2026-12-17

- **Autor:** Verificador de Seguridad y Calidad (`qa-safety-verifier`), auditoría independiente; no edita el entregable.
- **Fecha:** 2026-12-17.
- **Objeto auditado:** `vehicle-packs/toyota-gt86-zn6/` (`pack.yaml`, `vehicle.yaml`, `sources.yaml`, `README.md`, `procedures/cambio-aceite-y-filtro.md`, `diagnostics/`) y `docs/adr/ADR-0013-reactivacion-pack-gt86-biblioteca-techdoc.md` (SHA-256 `aebbb508e6b6ba6513b017433ae19fd40b913d2f9800fe1af6626596ff5a988d`, **verificado**).
- **Estado del pack auditado:** `pack_hash 1bf34523372278335bc2202be329be8862d6899e56a005a0af827049369bbcb1` · 19 fuentes · 24 specs · `status: draft` · `maint.oil_and_filter` `executable: false` · 0 estados, 0 piezas, 0 herramientas, 0 consumibles, 0 procedimientos estructurados, 0 assets.
- **Punto de partida:** informe `docs/reviews/2026-12-15-g0-revision-om18092s.md` (G0 = PARTIAL; 17 specs: 9 `verified` de S-012, 4 con pista RM2760U sin fuente, 4 de S-010).
- **Premisa incorporada (Mavis, 2026-12-17 07:43 CET, decisión del usuario):** las aproximaciones de números de pieza OEM deben quedar no verificadas pero **usables en el simulador y en el programa final**, con aviso, sin condicionarlas al catálogo EPC; el Arquitecto abrirá ADR-0014. Los valores de seguridad (pares, capacidades, secuencia, precondiciones) mantienen fail-closed. Este informe no emite ningún veredicto bloqueante por el hecho de que las piezas estén `unverified` ni por su dependencia de EPC.

## 1. Resumen de veredictos

| # | Área | Veredicto | Nota |
|---|---|---|---|
| 1 | Exactitud y localización de los valores de RM2098-ES (S-014) | **PASS** | Todos los valores citados existen en la biblioteca con localización de línea |
| 2 | Variante aplicable a la unidad (producción 2019-01-09) | **PASS con reserva P3** | Decisión correcta con la evidencia; regla no documentada en el manual (F-14) |
| 3 | 9 specs `verified` de S-012 | **PASS** | Intactas y coincidentes con el informe de 2026-12-15 |
| 4 | Specs nuevas de RM2098-ES | **PARTIAL** | 8 promovibles con condiciones C-01…C-07; 2 no promovibles; 1 `quarantine` |
| 5 | Aproximaciones de piezas OEM | **PARTIAL** | Registro y traza correctos; etiquetado y contrato a cambiar (F-04, ADR-0014); fidelidad no verificable aquí |
| 6 | Conflicto freno/palanca al elevar | **PASS en el tratamiento** | Contradicción real, correctamente en `quarantine` con paso bloqueado; sigue sin resolver |
| 7 | Perfil de unidad | **PARTIAL** | Incompleto: bloquea cualquier sesión ejecutable (F-01) |
| 8 | Privacidad (sin VIN ni datos personales) | **PASS** | Sin VIN en pack ni docs; escaneo de la biblioteca sin coincidencias (limitación en §11) |
| 9 | Licencia, procedencia y no redistribución | **PARTIAL** | F-05 (`.gitignore`), F-08 (manifiesto local), F-10 (`docs/fuentes.md`) |
| 10 | Aislamiento con el pack BRZ | **PASS** | `pack_hash 37ce3352…` intacto; sin referencias a S-011 ni a datos del BRZ |
| 11 | Reproducción de validación y pruebas | **PASS** | `validate:packs` exit 0; `npm test` 159/159; hashes, BOM y EOL verificados |
| 12 | Copia literal y assets | **PASS con observación** | Solo dos citas literales de una frase; 0 assets en el pack |
| 13 | **G0-GT86 (reevaluación)** | **PARTIAL** | 0 P0 · 0 P1 · 5 P2 · 10 P3 |

## 2. Objeto, ámbito y fuera de ámbito

**Objeto.** Reevaluar la verdad documental del pack GT86 con la biblioteca Toyota TechDoc descargada en `biblioteca-privada/GT86/`, dictaminar la variante aplicable a la unidad, el estado de las 24 especificaciones, el conflicto de seguridad de la elevación, la procedencia y licencia de las fuentes S-014…S-019 y el aislamiento con el pack BRZ.

**Ámbito.** `vehicle-packs/toyota-gt86-zn6/**`, `docs/adr/ADR-0013-…md`, lectura de contraste en `biblioteca-privada/GT86/` (RM2098-ES `toc.json`, `topics/rm1000000011c43.html`, `rm100000001iggk.html`, `rm1000000011bnh.html`, `rm1000000011bne.html`, `BL-TSB/indice-tsb.json`, `manifest.local.json`), `docs/06`, `docs/07`, `docs/fuentes.md`, `.gitignore`, `packages/sim-core/src/engine.ts` (regla de aplicabilidad) y el informe QA de 2026-12-15.

**Fuera de ámbito.** No se audita el contenido técnico de NCF-ES, EWD-EM2098, BRM-ES, SDS-ES ni de los boletines (declarado no revisado y sin datos extraídos); no se revisan las ilustraciones de RM1000000011BNH (no se reproducen ni se extraen posiciones); no se audita el pack BRZ (solo se comprueba que está intacto); no se emite veredicto sobre `validated`/`executable` (el pack es `draft` y no ejecutable; la puerta de la vertical ejecutable es posterior); no se modifica ningún archivo del entregable.

## 3. Entorno y método

- **Entorno:** Windows, PowerShell 7.6.11, Node ≥ 26 con `node:test`; sin `node_modules`, sin Git, sin red. Workspace `C:\Users\usuario\.minimax\sessions\mvs_cbf270f6666246579be86eabc3e614a5\workspace`.
- **Comandos ejecutados (reproducibles):** `npm run validate:packs` (exit 0) y `npm test` (159 pruebas, 0 fallos).
- **Lectura de la biblioteca:** `tools.read` y `tools.grep` sobre los temas HTML citados; análisis de `toc.json` con PowerShell (búsqueda de nodos por `originalTopicId`, recuento de etiquetas de rango, jerarquía de carpetas).
- **Comprobaciones mecánicas:** SHA-256, BOM y EOL de todos los archivos del pack y de la ADR; marcas de tiempo; solapamiento literal entre los textos del pack y el texto de los temas (normalizado, umbral 80 caracteres); búsqueda de patrones con forma de VIN; recuento de archivos de la biblioteca.
- **Documento de trabajo:** este informe es el único archivo escrito (`docs/reviews/`). No se han creado temporales en el workspace.

## 4. Comprobaciones realizadas, evidencia y resultado

| # | Comprobación | Evidencia | Resultado |
|---|---|---|---|
| 4.1 | Validación del compilador | `npm run validate:packs` → BRZ `37ce3352…` VÁLIDO 0/0; GT86 VÁLIDO, 0 errores, 1 aviso `E-UNIT vehicle.yaml#/unit_profile/engine_code:47`, `pack_hash 1bf34523…` | Reproducido |
| 4.2 | Suite de pruebas | `npm test` → `tests 159 · pass 159 · fail 0`; incluye «pack real compila válido y determinista: vehicle-packs/toyota-gt86-zn6» y «un pack no ejecutable (GT86 en draft…) se rechaza» | PASS |
| 4.3 | Pares de apriete del cambio de aceite | `rm1000000011c43.html:72-74` (42 N*m / 425 kgf*cm / 31 ft.*lbf), `:123-125` (45 / 459 / 33), `:158-160` (14 / 143 / 10); `rm100000001iggk.html:68-70`, `:119-121`, `:154-156` | Coinciden con el pack |
| 4.4 | SST, capacidades y grados | SST `09228-22020` en `c43:95,153` e `iggk:91,149`; `c43:238/246/254` e `iggk:235/243/251` (5,4 / 5,2 / 6,3 L); 0W-20 y 5W-30 en `c43:203,206` e `iggk:199,202` | Coinciden |
| 4.5 | Junta nueva y lubricación de la goma | `c43:69` e `iggk:65` («…con una nueva junta del tapón de drenaje del cárter de aceite»); `iggk:136,142` (capa fina de aceite a la goma; no dañar la goma) | Coinciden |
| 4.6 | Metadatos de aplicabilidad de los temas | `c43:11-25` (`term-date-to 201903`, `term-date-from 201203`, `pub-id RM2090S`, `ttl-name ACEITE Y FILTRO DE ACEITE`); `iggk:11-23` (`term-date-from 201903`, sin `term-date-to`); `bnh:11-23` (`term-date-from 201203`, `section-name INTRODUCCIÓN`, `ttl-name INSTRUCCIONES DE REPARACIÓN`) | Coinciden con lo registrado |
| 4.7 | Jerarquía del índice | `toc.json`: nodo `JI-M3W8Bxx4OuExTt2s4` título «(201203-201903)» → `rm1000000011c43`; nodo `I4-M3W8Bxx4OuExTt2w4` título «(201903)» → `rm100000001iggk`; ambos hijos de la carpeta `CAuM3W8BtA17WXWZ2cEt` «SUSTITUCIÓN», cuyo padre es `CwuM3W8BtA17WXWZ3MOU` «ACEITE Y FILTRO DE ACEITE»; `RM1000000011BNH` es hijo de `NwuM3W8BtA17WXWZ3MOU` «INSTRUCCIONES DE REPARACIÓN» | Coincide con ADR-0013 H-4 |
| 4.8 | Número de variantes del cambio de aceite | La carpeta «SUSTITUCIÓN» del aceite tiene **exactamente dos** hijos (`childrenIds: [JI-…, I4-…]`) | Solo dos variantes posibles |
| 4.9 | Regla de aplicabilidad en la introducción | `rm1000000011bne.html` («CÓMO USAR ESTE MANUAL», `ttl-name` y título) revisado íntegro: **no contiene ninguna regla de fechas de producción ni de VIN**; la expresión «fecha de producción» no aparece en ninguno de los 2 625 temas | La regla no está documentada (F-14) |
| 4.10 | Patrón de las etiquetas de fecha única | `rm1000000011c06` título «(201606)» con `term-date-from 201606` y sin `term-date-to`; `rm1000000011c09` igual; `iggk` «(201903)» con `from 201903` sin `to` | Coherente con leer «(201903)» como «desde 2019-03» |
| 4.11 | Número de rangos de fecha | Recuento sobre `toc.json` de `\(\d{6}(-\d{6})?\)` → **22** etiquetas distintas: (201203-201307) (201203-201405) (201203-201504) (201203-201606) (201203-201703) (201203-201710) (201203-201903) (201203) (201307-201405) (201307-201606) (201307-201903) (201307) (201405-201606) (201405) (201504-201606) (201504) (201606-201903) (201606) (201703) (201710-201804) (201804) (201903) | El pack dice 20 (F-06) |
| 4.12 | Conflicto de elevación | `rm1000000011bnh.html:98` («Antes de elevar el vehículo con un gato, en primer lugar suelte el freno de estacionamiento y coloque la palanca de cambios en la posición N»); `:64` («Trabaje sobre una superficie llana. Utilice siempre calzos en las ruedas»); `:70,73,92,95` (soportes con goma, «Texto en la ilustración», posiciones especificadas, nunca solo con el gato) | Contradicción real (§7) |
| 4.13 | Números de pieza en la biblioteca | Sin coincidencias de `SU003…`, `15601…` ni `12101…` en los temas del cambio de aceite; `BL-TSB/indice-tsb.json` sin coincidencias de esos patrones (las 6 coincidencias de «aceite» son boletines de otros sistemas) | El RM no da números de pieza; no hay fuente mejor en la biblioteca |
| 4.14 | Fidelidad de las aproximaciones | `docs/fuentes.md:38,64` registra los cuatro números con PNC y página (p. 363 `15601 SU00300311`; p. 364 `15600A SU00300302`; p. 334 `12101A SU00302194` y `12101B SU00302159`), coherente con `vehicle.yaml` | Trazabilidad coherente; el PDF S-010 **no está en el workspace** (solo hay 3 PDF del BRZ) → no verificado (§11) |
| 4.15 | Copia literal | Solapamiento ≥ 80 caracteres entre el pack y el texto de los temas: solo dos coincidencias, de 119 y 140 caracteres (una frase cada una), en `vehicle.yaml` y `procedures/cambio-aceite-y-filtro.md` | Citas breves; sin copia extensa |
| 4.16 | Assets e imágenes | Sin `<svg`, `<img`, `data:image`, `.png`, `.jpg` ni `<html` en ningún archivo del pack; el compilador cuenta 0 assets | PASS |
| 4.17 | Privacidad | Sin patrón con forma de VIN (`JT[0-9A-Z]{15}`, `JF1[0-9A-Z]{14}`) en el pack; `docs/06:31` documenta la decodificación sin escribir el VIN; barrido del mismo patrón sobre `biblioteca-privada/GT86` sin coincidencias | PASS con limitación (§11) |
| 4.18 | Aislamiento con el BRZ | `pack_hash` BRZ `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190` idéntico a la línea base; última escritura de sus 12 archivos: 2026-12-16T23:08:11 (ninguna escritura el 2026-12-17); `source_refs` del GT86 solo contiene S-003, S-004, S-010, S-012 y S-014 (ninguna referencia a S-011 ni al pack BRZ) | PASS |
| 4.19 | Hashes, BOM y EOL | Los 8 archivos del pack y la ADR: sin BOM y con EOL LF (CRLF = 0). `pack.yaml` `ebb94de0…`, `README.md` `88f86eb2…`, `sources.yaml` `66c6be81…`, `vehicle.yaml` `e552ede0…`, `procedures/cambio-aceite-y-filtro.md` `31979167…`, ADR-0013 `aebbb508…` | PASS |
| 4.20 | 9 specs `verified` de S-012 | Valores en `vehicle.yaml:121-392` idénticos a la tabla del informe de 2026-12-15 (5,4 L; 5,2 L; 0W-20/5W-30; API SL/SM/SN o ILSAC; > 5 min; 1,0 L; 120 N·m; 240 kPa; precondición de elevación), con `conditions`, `applies_to_unit: true` y reserva P2-1 | Intactas |
| 4.21 | Recuentos de la biblioteca declarados en `sources.yaml` | RM 2 625 temas (coincide); NCF 312; BRM 84; EWD 458 + 27 = 485 SVG; BL-TSB 9 PDF + `manifest.pdf.json`; `_assets` 6 722 archivos | Coinciden salvo `_assets` (F-11) |

## 5. Dictamen sobre la variante aplicable (producción 2019-01-09)

**Dictamen: la decisión registrada —variante `(201203-201903)` = tema `RM1000000011C43`, con la `(201903)` = `RM100000001IGGK` como referencia— es CORRECTA con la evidencia disponible, con reserva P3. No es una confirmación de Toyota por VIN y no debe presentarse como tal.**

Hechos verificados:

1. La operación tiene **solo dos variantes** en el manual capturado: la carpeta «ACEITE Y FILTRO DE ACEITE > SUSTITUCIÓN» contiene exactamente `rm1000000011c43` («(201203-201903)») y `rm100000001iggk` («(201903)»). No existe una tercera variante que pudiera corresponder a la unidad.
2. Los metadatos de los temas acotan la ventana: `c43` `term-date-from 201203` / `term-date-to 201903`; `iggk` `term-date-from 201903` sin `term-date-to`.
3. El patrón es internamente consistente: en la biblioteca, las etiquetas de fecha única corresponden a temas con `term-date-from` y sin `term-date-to` (`rm1000000011c06` y `c09`, «(201606)»), lo que sostiene leer «(201903)» como «producción desde 2019-03».
4. La producción 2019-01-09 (dato de `docs/06-documentacion-gt86.md:31`, decodificación de VIN en Toyota TechDoc, sin VIN en el repositorio) cae dentro de 201203–201903 y antes del límite 2019-03.
5. **Impacto de un error hipotético en la fecha: nulo para los valores de seguridad.** Los pares (42/45/14 N·m), el SST, las capacidades (5,4/5,2/6,3 L), la junta nueva, la lubricación de la goma y la secuencia son idénticos en ambas variantes; lo único variante-dependiente es la nota «SN PLUS», ya registrada como no aplicable a la unidad.

Reservas (P3, condiciones):

- **La regla no está documentada en el manual capturado.** El tema de introducción «CÓMO USAR ESTE MANUAL» (`rm1000000011bne.html`) no contiene ninguna regla de fechas de producción ni de VIN, y la expresión «fecha de producción» no aparece en ninguno de los 2 625 temas. La decisión se apoya en la semántica de los metadatos `term-date-from/to` y en el patrón observado, no en una instrucción del fabricante. **La afirmación del pack de que «la regla de aplicabilidad por rango de fechas/VIN está en la introducción del RM» (`vehicle.yaml:99-100`) es incorrecta y debe corregirse** (F-14).
- **La fecha de producción no es verificable por QA** en este entorno (sin VIN, sin red, sin acceso a TechDoc). Es un dato único derivado de la decodificación del VIN registrada por el usuario.
- El pack debe mantener la formulación «regla de rangos del manual, no confirmación de Toyota por VIN» en cada spec afectada, tal como ya hace.

## 6. Dictamen sobre las 24 especificaciones

### 6.1 Las 9 `verified` de S-012 — intactas (PASS)

`engine.oil.capacity_with_filter` (5,4 L), `capacity_without_filter` (5,2 L), `viscosity`, `quality`, `level_check_wait` (> 5 min), `level_add_low_to_full` (1,0 L), `wheels.nut_torque` (120 N·m), `wheels.tire_pressure_cold` (240 kPa) y `lift.jack_precondition` conservan valor, `origin`, `conditions`, `applies_to_unit: true`, `source_refs: [S-012]` y la reserva P2-1. No han sido alteradas por la pasada del 2026-12-17.

### 6.2 Specs nuevas de RM2098-ES — 8 promovibles con condiciones (PARTIAL)

**Autorizo la promoción a `verified`** de las ocho siguientes, por tratarse de fuente primaria oficial de Toyota Europe (Toyota TechDoc, pubId `M4-M3W8Bxx4OuExTrWlV`), con mercado y edición correctos, localización exacta (tema, ruta y línea) y valores idénticos en las dos variantes —es decir, con aplicabilidad a la unidad europea ZN6 confirmada con independencia de la fecha de producción exacta dentro de 2012-03…actualidad—:

| Spec | Valor | Evidencia | Dictamen |
|---|---|---|---|
| `engine.oil.drain_plug_torque` | 42 N·m (425 kgf·cm, 31 ft·lbf) | `c43:72-74`, `iggk:68-70` | Promover |
| `engine.oil.filter_union_torque` | 45 N·m (459 kgf·cm, 33 ft·lbf) | `c43:123-125`, `iggk:119-121` | Promover |
| `engine.oil.filter_torque` | 14 N·m (143 kgf·cm, 10 ft·lbf) | `c43:158-160`, `iggk:154-156` | Promover |
| `engine.oil.capacity_dry` | 6,3 L (6,7 US qts, 5,5 Imp. qts) | `c43:254`, `iggk:251` | Promover con C-05 |
| `engine.oil.filter_sst` | SST 09228-22020 | `c43:95,153`, `iggk:91,149` | Promover |
| `engine.oil.drain_plug_gasket` | Junta nueva en el tapón de drenaje | `c43:69`, `iggk:65` | Promover |
| `engine.oil.filter_seal_lubrication` | Limpiar, lubricar la goma, apretar a mano y luego con SST | `iggk:136,142`, paso «INSTALE EL SUBCONJUNTO…» de `c43` | Promover |
| `engine.oil.change_sequence` | Secuencia de 8 pasos | Encabezados de paso de `c43` e `iggk` | Promover con C-06 |

**Condiciones para la promoción (a ejecutar por el Archivista antes de recompilar):**

- **C-01.** Añadir `conditions.applies_to_unit: true` (hoy ausente en las specs nuevas) y `conditions.year` con el año de la unidad de forma inequívoca (p. ej. «2019 (unidad declarada; producción 2019-01-09 según `docs/06`, sin VIN)»), dejando la variante en un campo propio (`variant`) o en `note`. El motor exige `applies_to_unit === true` y compara por token `conditions.year` con `profile.year` (`packages/sim-core/src/engine.ts:415-455`); una cadena que solo mencione «201203–201903» no es una declaración de aplicabilidad.
- **C-02.** `conditions.market` debe contener el token del perfil («España») y `conditions.engine` el `engine_code` real de la unidad cuando se complete (hoy `null` → E-UNIT, F-01).
- **C-03.** `conditions.transmission`: el tema no declara transmisión. Escribir «6AT y 6MT (tema común de gama; no consta transmisión en el tema)» con reserva explícita, o «6AT (unidad)» si se decide no extender a 6MT. No extrapolar a 6MT nada específico de 6AT.
- **C-04.** Sustituir la reserva P2-1 (propia de OM18092S) por una reserva propia de estas specs: «variante seleccionada por metadatos `term-date-from/to`; regla no documentada en el manual; fecha de producción de la unidad no verificable por QA».
- **C-05.** `engine.oil.capacity_dry` es **llenado en seco** (motor vacío): la etiqueta, la nota y la UI deben decirlo expresamente y el procedimiento no debe usarla como cantidad de relleno del cambio (el relleno es 5,4 L con filtro / 5,2 L sin filtro).
- **C-06.** `engine.oil.change_sequence` incluye «arrancar el motor» y el tema no indica si el vehículo debe bajarse antes; OM18092S p. 394 prohíbe arrancar con el vehículo sujeto por el gato. Al migrar a v0.2 debe combinarse con `lower_vehicle` y el gate de arranque en el suelo de ADR-0012, y la checklist debe mostrarlo. No se asume el orden.
- **C-07.** La promoción no habilita nada por sí sola: el pack sigue `draft` y `executable: false`, y el perfil de unidad incompleto bloquea la resolución de cualquier spec (E-UNIT).

### 6.3 Specs no promovibles

- `engine.oil.quality_sn_plus_rm2098` — **sigue `unverified`**: pertenece a la variante 201903, no aplicable a la unidad; se conserva como referencia y no modifica la spec `verified` `engine.oil.quality`.
- `lift.rm2098_lift_precautions` — **sigue `unverified`**: la spec mezcla precauciones válidas con la instrucción en conflicto (freno/N) y remite a ilustraciones no revisadas. **Recomendación:** dividirla en dos specs (precauciones sin la instrucción de freno/palanca; instrucción de freno/palanca en `quarantine`) y promover solo la primera cuando el conflicto esté resuelto y las ilustraciones revisadas.
- `lift.parking_brake_rm2098_conflict` — **sigue `quarantine`** (§7).
- `engine.oil.filter_part_number`, `filter_union_part_number`, `drain_plug_part_number`, `drain_plug_gasket_part_number` — **siguen `unverified`** por decisión del usuario; su tratamiento se dictamina en §8.

## 7. Dictamen sobre el conflicto de freno/palanca al elevar

**Es una contradicción real entre dos fuentes oficiales de Toyota Europe, no una mala lectura, y está correctamente tratada.**

- RM2098-ES, `rm1000000011bnh.html:98`, apartado de uso del gato y del soporte de seguridad: «Antes de elevar el vehículo con un gato, en primer lugar suelte el freno de estacionamiento y coloque la palanca de cambios en la posición N».
- OM18092S p. 394 (S-012, `verified`): freno de estacionamiento firmemente accionado y palanca en P (6AT) o R (6MT).
- **Matiz de seguridad que conviene documentar:** el mismo apartado del RM exige «Trabaje sobre una superficie llana. Utilice siempre calzos en las ruedas» (`:64`) y «Nunca deje o trabaje con el vehículo únicamente sostenido por un gato» (`:95`). Es decir, el RM compensa el freno suelto con calzos obligatorios, mientras que la instrucción del OM no menciona calzos. El riesgo práctico aparece si se siguiera la instrucción del RM **sin** los calzos: vehículo sin freno durante la elevación.
- **Impacto en el simulador:** si el simulador enseñara la instrucción del RM sin los calzos, induciría un error peligroso en el coche real. Por eso la `quarantine` es la medida correcta y el paso debe permanecer bloqueado.
- **¿Bloquea G0?** No. El criterio de ADR-0013 §6 admite «conflictos resueltos o en `quarantine` con paso bloqueado», y hoy no existe ningún paso ejecutable (0 procedimientos estructurados, `executable: false`). **Condición que sí exige:** ninguna promoción de `lift.rm2098_lift_precautions` ni habilitación de cualquier paso de elevación hasta resolución humana (decisión del propietario o consulta a Toyota); mientras tanto rige la precondición `verified` `lift.jack_precondition` (OM18092S p. 394), ya registrada como tal en el pack.
- **Consistencia con el BRZ:** en el pack BRZ la instrucción XF8S (soltar freno y N) se empleó para convalidar posiciones de apoyo con fuente acotada (ADR-0010). Aquí no se transfiere nada: el GT86 no cita S-011 ni fuentes del BRZ, y la pista no oficial RM2760U sigue descartada y sin registrar. Sin contaminación entre packs.

## 8. Piezas OEM: aproximaciones usables (premisa del usuario del 2026-12-17)

**Estado actual (correcto en registro y traza, pendiente de reetiquetado):** los cuatro números (`SU00300311` filtro, `SU00300302` unión, `SU00302194` tapón, `SU00302159` junta) están en `vehicle.yaml` como `unverified`, con `origin` que cita S-010 con página y PNC, `conditions` de la edición de origen (2012–2015, EUR, 6MT) y `applies_to_unit: false`, y con la etiqueta «aproximación no verificada». No se han inventado números nuevos y la traza coincide con `docs/fuentes.md:38,64`.

**Valoración de fidelidad:** son la mejor aproximación disponible con lo capturado. Verificado que RM2098-ES **no** da números de pieza en los temas del cambio de aceite y que el índice de boletines tampoco aporta esos números; el catálogo EPC/FRT no se pudo capturar (403 por token CSRF) y S-010 es de 2012–2015 y 6MT. **No he podido verificar los números contra el PDF S-010** (no está en el workspace): es la comprobación que falta y la que más mejoraría la fidelidad.

**Cambios necesarios (ADR-0014 del Arquitecto + Archivista):**

1. **Reetiquetado:** sustituir «no usar en simulación ni en taller» por «aproximación no verificada: usable en simulación con aviso; **no usar en el taller real**; confirmar con catálogo oficial antes de comprar o instalar». Hoy aparece en `vehicle.yaml` (labels y `reason_not_usable` de las cuatro specs) y en `README.md` y en `procedures/cambio-aceite-y-filtro.md` (A-05/A-06).
2. **Contrato:** hoy el motor bloquea cualquier spec no `verified` (`engine.ts:404-413`, `E-SPEC-UNVERIFIED`) y el esquema v0.1 solo admite `verified | unverified | quarantine | deprecated`. Se necesita un mecanismo explícito y **acotado**: p. ej. un estado o marca `approximation` con `usable_in_simulation: true`, y una regla de motor que solo lo admita en piezas, **nunca** en valores de seguridad (pares, capacidades, secuencia, precondiciones, puntos de apoyo). No debe relajarse `E-SPEC-UNVERIFIED` de forma general.
3. **UI y checklist:** aviso visible en el paso y en la checklist exportada («número de pieza aproximado; confirmar antes de comprar/instalar»), y trazabilidad del origen (S-010, edición no aplicable a la unidad).
4. **Sustitución manual por dato oficial:** el pack debe permitir reemplazar la aproximación por un número oficial sin cambiar el resto del contrato, conservando el rastro de la aproximación anterior (`deprecated`).
5. **Piezas en v0.2:** el pack tiene hoy 0 piezas; al migrar, las cuatro deben ir a `parts.yaml` con la marca de aproximación y su fuente, y el simulador debe poder ejecutar el paso de montaje con aviso.

## 9. Hallazgos

### P0 — ninguno.

### P1 — ninguno.

### P2

**F-01 · Perfil de unidad incompleto: bloquea cualquier uso de specs verificadas.**
Condición: `unit_profile.engine_code: null` (`vehicle.yaml:47`), además de `first_registration`, `trim`, `mileage_km` y `modifications` sin completar. Impacto: el motor rechaza la resolución de cualquier spec —incluidas las 9 `verified`— con `E-UNIT` (`engine.ts:425-434`), el compilador emite el aviso `E-UNIT` y el criterio de G0 «perfil de unidad completo» no se cumple; sin completar `engine_code` no puede confirmarse la aplicabilidad por token de motor. Evidencia: `npm run validate:packs` (aviso `E-UNIT vehicle.yaml#/unit_profile/engine_code:47`), `engine.ts:425-434`, prueba «perfil de unidad incompleto: start_session bloquea E-UNIT por cada campo crítico (S-05)». Severidad: P2 (no bloquea la puerta G0, que admite PARTIAL; sí bloquea cualquier sesión ejecutable).

**F-02 · Posiciones concretas de gato y de soportes de gato sin dato textual (solo ilustraciones).**
Condición: cualquier trabajo bajo el vehículo. Impacto: apoyar el vehículo en puntos equivocados es un riesgo grave de caída; hoy no hay peligro activo porque no existe ningún paso ejecutable (0 procedimientos estructurados, `executable: false`, sin `states.yaml`). Evidencia: `rm1000000011bnh.html:70,73,92,95` («soportes de seguridad con protecciones de goma, como puede verse en la ilustración», «Tabla 1. Texto en la ilustración», «posiciones especificadas del vehículo», «Nunca deje o trabaje con el vehículo únicamente sostenido por un gato»); `vehicle.yaml` `lift.rm2098_lift_precautions`; `pack.yaml` `open_blockers`. Severidad: P2. Condición exigida: no promover ningún paso bajo el vehículo hasta revisar las ilustraciones y registrar las posiciones como candidatos con localizador, sin reproducirlas.

**F-03 · Contradicción real entre fuentes oficiales sobre freno/palanca al elevar.**
Condición: paso de elevación con gato. Impacto: seguir la instrucción del RM sin calzos deja el vehículo sin freno durante la elevación; el RM mitiga con calzos obligatorios (`:64`) que la instrucción del OM no menciona. Evidencia: `rm1000000011bnh.html:98` frente a OM18092S p. 394 (S-012); `vehicle.yaml` `lift.parking_brake_rm2098_conflict` (`quarantine`). Severidad: P2. Estado: correctamente en `quarantine`, paso bloqueado, rige `lift.jack_precondition`. No bloquea G0 (§7).

**F-04 · El etiquetado de las aproximaciones de piezas contradice la decisión del usuario del 2026-12-17.**
Condición: uso de las piezas en el simulador y en el programa final. Impacto: el pack declara «no usar en simulación ni en taller» mientras la decisión del usuario es usarlas en simulación con aviso y no usables en el taller real; además el motor bloquea hoy cualquier spec no `verified`, por lo que harían falta un cambio de contrato (ADR-0014) y el reetiquetado. Evidencia: `vehicle.yaml` (labels y `reason_not_usable` de `engine.oil.filter_part_number`, `filter_union_part_number`, `drain_plug_part_number`, `drain_plug_gasket_part_number`), `README.md`, `procedures/cambio-aceite-y-filtro.md` (A-05/A-06), `engine.ts:404-413`. Severidad: P2 **por cambio de contrato y etiquetado requerido**; **no** es un hallazgo de seguridad, **no** bloquea G0 y **no** se basa en que las piezas estén `unverified` ni en su dependencia del catálogo EPC.

**F-05 · `.gitignore` no excluye `biblioteca-privada/`.**
Condición: inicializar Git en el workspace, o copiar/publicar el workspace sin revisar. Impacto: los PDF, HTML y SVG con licencia personal de Toyota TechDoc (metadatos «(C) Copyright 2020» en los temas) quedarían versionados y podrían subirse a un remoto, incumpliendo la regla 6 de `AGENTS.md`, la decisión del usuario del 2026-12-16 y `docs/07:87,116` (repositorio no distribuible mientras contenga la biblioteca). Evidencia: `.gitignore` (sin entrada para `biblioteca-privada/`); `biblioteca-privada/GT86/` dentro del workspace. Severidad: P2 (condicional; hoy no hay Git ni remoto). Mitigación trivial: añadir `biblioteca-privada/` a `.gitignore` y mantener la regla de no distribución.

### P3

**F-06 · «20 rangos de fecha de producción» no coincide con el índice.** Hay 22 etiquetas distintas en `toc.json` (14 con rango doble y 8 de fecha única). Además, el procedimiento enumera «201306…», etiqueta que no existe (las reales son 201307, 201405, 201504, 201606, 201703, 201710, 201804 y 201903). Evidencia: `README.md:64`, `procedures/cambio-aceite-y-filtro.md:54` frente al recuento del §4.11. Impacto: descriptivo; puede inducir a error sobre el número de variantes. Severidad: P3.

**F-07 · ADR-0013 desactualizada en tres puntos.** H-5 cita `pack_hash c8541050…` (vigente `1bf34523…`); H-6 afirma que `pack.yaml` y `README.md` «siguen diciendo 13 fuentes y manual de servicio europeo no disponible» (ya dicen 19 fuentes y describen RM2098-ES); y la sección de verificaciones indica que no se ha ejecutado `npm test` (ejecutado en esta auditoría: 159/159). Evidencia: `ADR-0013:17,18,170` frente al estado observado. Impacto: trazabilidad de la puerta; la propia ADR advierte que sus citas son observaciones con fecha. Severidad: P3.

**F-08 · `biblioteca-privada/GT86/manifest.local.json` sigue declarando «bloqueado — ninguna descarga realizada», `documentos: []` y la biblioteca «fuera del repositorio».** La biblioteca existe dentro del workspace (2 625 temas RM, 312 NCF, 84 BRM, 485 SVG, 9 PDF + CAB, 6 722 archivos en `_assets`). Evidencia: `manifest.local.json` frente al recuento del §4.21. Ya registrado como H-3 y tarea T2 de la ADR. Impacto: un registro de procedencia que contradice la realidad puede inducir a error sobre el estado de licencia y de captura. Severidad: P3.

**F-09 · `review_level` de S-014 incoherente con la afirmación de revisión.** `sources.yaml` declara `review_level: metadata_and_snippets` y `full_text_reviewed: false`, mientras `README.md` afirma «S-014 con tres temas revisados a texto completo» y las notas de S-014 describen los tres temas leídos. Impacto: quien lea el campo estructurado concluirá que la fuente no se ha leído. Recomendación: mantener el campo (la publicación completa, 2 625 temas, no se ha revisado) y añadir un campo explícito con los temas revisados, o corregir la redacción del README. Severidad: P3.

**F-10 · `docs/fuentes.md` no registra la biblioteca TechDoc del GT86 y su línea 44 sigue diciendo que los manuales completos viven «fuera del repositorio y del pack; no se versionan, no se copian al workspace».** Además, las rutas que cita para los PDF del BRZ (`C:/Users/usuario/Documents/GarageTwin/biblioteca-privada/…`) no coinciden con la ubicación actual. Evidencia: `docs/fuentes.md:38,44,48-50,64`. Impacto: la lectura humana de las fuentes (regla de `AGENTS.md` §4) no refleja S-014…S-019 ni la ubicación real. Tarea T7 de la ADR (Mavis). Severidad: P3.

**F-11 · Recuentos de la biblioteca no coincidentes.** ADR-0013 H-1 declara `_assets` con 6 321 recursos (6 319 PNG + 2 CSS) y RM2098-ES con 47,3 MB; lo medido es 6 722 archivos en `_assets` (incluido `manifest.images.json`) y 49,0 MB en `RM2098-ES`. Sin impacto funcional. Severidad: P3.

**F-12 · Riesgo de uso indebido de `engine.oil.capacity_dry` (6,3 L).** Es capacidad de **llenado en seco**; usada como cantidad de relleno de un cambio normal produciría sobrellenado. El pack ya distingue 5,4 L con filtro y 5,2 L sin filtro, pero la etiqueta y la UI deben decir expresamente «solo para llenado en seco (motor vacío)» y el procedimiento no debe usarla como cantidad de relleno. Severidad: P3 (condición C-05).

**F-13 · `engine.oil.change_sequence` y el arranque del motor.** La secuencia incluye «arrancar el motor» y el tema no indica si el vehículo debe bajarse antes; OM18092S p. 394 lo prohíbe con el vehículo sujeto por el gato. El pack lo detecta y no asume el orden. Condición al migrar a v0.2: `lower_vehicle` + gate de arranque en el suelo (ADR-0012) y visibilidad en la checklist. Severidad: P3 (condición C-06).

**F-14 · Afirmación incorrecta sobre la regla de aplicabilidad.** `vehicle.yaml:99-100` afirma que «la regla de aplicabilidad por rango de fechas/VIN está en la introducción del RM»; verificado que el tema de introducción «CÓMO USAR ESTE MANUAL» (`rm1000000011bne.html`) no contiene regla alguna de fechas ni de VIN y que «fecha de producción» no aparece en ninguno de los 2 625 temas. Debe corregirse la afirmación y sustituirla por «regla inferida de los metadatos `term-date-from/to`; no documentada en el manual capturado». Severidad: P3.

**F-15 · `sourceType` sin valor propio para NCF y boletines.** S-015 (NCF) se registra como `service_manual` y S-019 (boletines) como `recall_notice`, con nota de que el enum de v0.1 no tiene valor específico. S-019 son boletines técnicos, no campañas de seguridad: el riesgo es que un lector los interprete como campaña aplicable a la unidad. Ninguna spec deriva hoy de esas fuentes. Decisión pendiente del Arquitecto (ADR-0013 T6 / P-8). Severidad: P3.

## 10. Veredicto

**G0-GT86 (reevaluación con la biblioteca TechDoc): PARTIAL.** 0 hallazgos P0, 0 P1, 5 P2 y 10 P3.

Motivo: la puerta exige, según ADR-0013 §6, criterios fijados, fuentes y specs críticas con localización, perfil de unidad completo, conflictos resueltos o en `quarantine` con paso bloqueado, e informe de QA con PASS o PARTIAL sin P0/P1; y según el criterio histórico de `docs/04-hoja-de-ruta.md:35`, el 100 % de las especificaciones críticas del cambio de aceite con fuente y localización o plan de obtención aprobado. Se cumple la localización de las specs críticas del cambio (por primera vez con fuente oficial europea), se cumple el aislamiento con el BRZ, la privacidad y la reproducibilidad; **no** se cumple el perfil de unidad completo (F-01), quedan abiertos los puntos de soporte (F-02) y el conflicto de elevación (F-03, correctamente en `quarantine` con paso bloqueado), y quedan abiertos el intervalo de mantenimiento, el recordatorio y la edición aplicable de OM18092S (reserva P2-1). No procede FAIL porque el pack permanece fail-closed (`draft`, `executable: false`, 0 pasos ejecutables) y ningún dato sin fuente se usa en simulación.

**Consecuencia práctica:** el Archivista puede (a) promover a `verified` las 8 specs de §6.2 aplicando C-01…C-07, (b) mantener en `unverified` las 2 de §6.3 y en `quarantine` el conflicto de elevación, (c) reetiquetar las cuatro aproximaciones de piezas conforme a §8, y (d) corregir F-06, F-09 y F-14. La vertical ejecutable del GT86 sigue requiriendo migración a v0.2, perfil de unidad completo, revisión de las ilustraciones de soporte, resolución del conflicto de elevación y un veredicto separado de QA para `validated`/`executable: true`.

## 11. No verificado y qué se necesita

| # | Qué no se ha verificado | Qué se necesita |
|---|---|---|
| 1 | Los cuatro números de pieza y sus páginas/PNC frente al catálogo S-010 | El PDF `PartsList.pdf` (2012–2015 6MT EUR) o una captura de las pp. 334, 363 y 364; hoy solo consta la cita en `docs/fuentes.md:64` |
| 2 | La fecha de producción 9-ene-2019 (decodificación de VIN en TechDoc) | Confirmación del propietario o captura de la ficha/placa sin VIN; QA no puede verificarlo sin VIN ni acceso |
| 3 | La regla de aplicabilidad por variante | Introducción completa de la publicación en TechDoc u otra documentación oficial; en el manual capturado no existe |
| 4 | Las posiciones de gato y soportes de las ilustraciones de RM1000000011BNH | Revisión de las imágenes de `biblioteca-privada/GT86/_assets/RM/` y registro de posiciones como candidatos con localizador, sin reproducirlas |
| 5 | La aplicabilidad de OM18092S al MY2019 (reserva P2-1) | Confirmación por vía oficial (Toyota España, portal del propietario o documentación de entrega) |
| 6 | Plan de mantenimiento e intervalo (S-005) y recordatorio de mantenimiento | Edición aplicable del plan y confirmación de si la unidad tiene recordatorio y cómo se reinicia |
| 7 | SDS-ES (S-018): solo periodo 2012/03–2017/03 capturado | Captura del periodo que cubra 2019; hoy no es aplicable a la unidad |
| 8 | Contenido de NCF, EWD, BRM y boletines (194 PDF sin descargar) | Revisión específica cuando se solicite; nada se ha extraído al pack |
| 9 | Ausencia de VIN en los PDF binarios de boletines | El barrido de patrones VIN sobre la biblioteca no devolvió coincidencias, pero los PDF binarios pueden quedar fuera del escaneo de texto; si se requiere certeza, extraer texto de los 9 PDF y repetir el barrido |
| 10 | Compilación de artefactos (`--out`) y validación 3D del GT86 | Fuera del alcance de este encargo; no ejecutadas |

## 12. Anexo · referencias de evidencia

- **Biblioteca:** `biblioteca-privada/GT86/RM2098-ES/topics/rm1000000011c43.html`, `rm100000001iggk.html`, `rm1000000011bnh.html`, `rm1000000011bne.html`, `biblioteca-privada/GT86/RM2098-ES/toc.json`, `biblioteca-privada/GT86/BL-TSB/indice-tsb.json`, `biblioteca-privada/GT86/manifest.local.json`.
- **Pack:** `vehicle-packs/toyota-gt86-zn6/{pack.yaml,vehicle.yaml,sources.yaml,README.md,procedures/cambio-aceite-y-filtro.md}`.
- **Documentos:** `docs/adr/ADR-0013-reactivacion-pack-gt86-biblioteca-techdoc.md`, `docs/06-documentacion-gt86.md`, `docs/07-calidad-seguridad-legal.md`, `docs/fuentes.md`, `.gitignore`, `docs/reviews/2026-12-15-g0-revision-om18092s.md`.
- **Núcleo:** `packages/sim-core/src/engine.ts:395-465` (regla de resolución de specs).
- **Hashes de la pasada auditada:** `pack.yaml` `ebb94de08a10ce081766b2e4a4f8df7528b3dfaa0a5280b226c975b5434d479f` · `README.md` `88f86eb214488719e992283c8420f04d58524938cacb529ce8cd01dc6341cdae` · `sources.yaml` `66c6be812ba08e02049768949f31aed1d788d05baab9cab0205bd4ccc4e96ad2` · `vehicle.yaml` `e552ede07c6de5375dd6388a388c76d43e289d8dbeeb1a4a716261b15d4b984e` · `procedures/cambio-aceite-y-filtro.md` `31979167df777a3a7af6994878e3247ce2f0907907f0a5293df9fd8e7b8a745f` · `ADR-0013` `aebbb508e6b6ba6513b017433ae19fd40b913d2f9800fe1af6626596ff5a988d`.
- **Hashes de pack:** GT86 `1bf34523372278335bc2202be329be8862d6899e56a005a0af827049369bbcb1` · BRZ `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190` (sin cambios).
