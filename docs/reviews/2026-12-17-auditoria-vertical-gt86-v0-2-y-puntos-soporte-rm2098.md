# Auditoría independiente · vertical v0.2 del pack GT86 (ZN6) y spec de puntos de soporte RM2098 · 2026-12-17

- **Autor:** Verificador de Seguridad y Calidad (`qa-safety-verifier`), auditoría independiente; no edita el entregable.
- **Fecha:** 2026-12-17.
- **Objeto auditado:** (1) la spec candidata `lift.support_points.jack_stand_locations_rm2098` (`vehicle-packs/toyota-gt86-zn6/vehicle.yaml:557-607`) y su promovibilidad a `verified`; (2) la vertical estructurada v0.2 del cambio de aceite y filtro (`states.yaml`, `parts/`, `tools/`, `consumables/`, `procedures/cambio-aceite-y-filtro.yaml`, `assets/`); (3) el alcance de la puerta `validated` / `executable: true`; (4) la reproducción de `npm run validate:packs`, `npm test`, `npm run test:ui`, hashes, BOM/EOL y barridos de privacidad y de datos ajenos.
- **Informes previos de referencia:** `docs/reviews/2026-12-17-verificacion-final-cierre-g0-gt86.md` (SHA-256 `443e2f33485b881940cf79b8310a9f1302f61b25ecd5f212b4343d4923635a25`, G0-GT86 CERRADO PASS, condiciones residuales P2-01…P2-05) y `docs/reviews/2026-12-17-dictamen-resolucion-contradiccion-freno-palanca-gt86.md` (SHA-256 `0f7a5a8a7d3c715554dbe34343c6d0a822b10a30c1615243732fc62ad8193974`, §7.6-7.7).
- **Cambio de alcance respecto de informes anteriores:** el informe de cierre de G0 dejó explícitamente fuera «el contenido de las ilustraciones de puntos de soporte». **En esta pasada sí se audita la ilustración `D105260E01`** (lectura visual propia, sin reproducirla ni copiarla al pack ni al informe), porque es la única fuente de las posiciones y el encargo lo pide.
- **Estado del pack auditado (reproducido en esta pasada):** `pack_hash 110a82240255d909206eea37dceea179f409243342bcd26e2a161ddb30149d23` · 20 fuentes · 25 specs (18 `verified`, 6 `unverified`, 0 `quarantine`, 1 `deprecated`) · 23 estados · 9 partes · 11 herramientas · 3 consumibles · 1 procedimiento de 23 pasos (3 opcionales) · 1 asset 2D · 4 aproximaciones · `status: draft`, `maint.oil_and_filter` `executable: false` · compilador **0 errores y 2 avisos** (`E-SPEC-UNVERIFIED` en `steps/1` y `steps/17`, ambos por la spec candidata).
- **Aislamiento (reproducido):** pack `subaru-brz-zc6-2020` `pack_hash 37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`, `validated`, 24 pasos, 0 errores / 0 avisos. Este informe no toca el pack BRZ.
- **Fuera de ámbito:** no se modifica ningún archivo del entregable; no se emite veredicto favorable para `validated` ni `executable: true`; no se re-verifica el PDF de OM18092S (no está en el workspace); no se audita el contenido de NCF, EWD, BRM, SDS ni de los boletines; no se audita el modelo 3D de `packages/viewer-3d` como entregable (se audita solo su coherencia con el pack, por afectar a la spec de puntos de soporte).
- **Único archivo escrito en el workspace:** este informe. Temporales de verificación en `C:/Users/usuario/AppData/Local/Temp/gt86-audit-20261217/` (recortes ampliados de la ilustración, fuera del workspace).

## 1. Método y entorno

- **Entorno:** Windows, PowerShell 7.6.11, Node ≥ 26 (`node:test`), sin `node_modules`, sin Git, sin red.
- **Comandos ejecutados:** `npm run validate:packs` (exit 0); `npm test` (272 pruebas, 272 pass, 0 fail); `npm run test:ui` (44 pruebas, 44 pass, 0 fail); dos compilaciones independientes del GT86 con `--json` para comprobar determinismo del `pack_hash`; inventario de hashes, BOM y EOL de los 15 archivos del pack; comparación byte a byte del SVG del pack con el de `packages/viewer-2d/assets/`.
- **Lecturas de fuente primaria (biblioteca privada, solo lectura, sin reproducir contenido en el repositorio):** `biblioteca-privada/GT86/RM2098-ES/topics/rm1000000011bnh.html` (230 líneas, texto visible revisado íntegro), `topics/rm1000000011c43.html` (286 líneas, texto visible revisado íntegro) e ilustración `_assets/RM/D105260E01.png` (688 × 658 px), leída visualmente y ampliada por recortes en temporal (extremos delantero y trasero, burbuja de detalle y leyenda).
- **Lecturas del entregable:** `pack.yaml`, `vehicle.yaml` (inventario completo de specs y texto íntegro de las cuatro specs `lift.*`), `sources.yaml`, `states.yaml`, `parts/parts.yaml`, `tools/tools.yaml`, `consumables/consumables.yaml`, `procedures/cambio-aceite-y-filtro.yaml` (706 líneas), `procedures/cambio-aceite-y-filtro.md`, `README.md`, `assets/gt86-lubrication-2d.svg`, `assets/licenses.yaml`.
- **Lecturas de contrato y núcleo:** `packages/pack-compiler/src/semantics.ts` (regla de severidad de `E-SPEC-UNVERIFIED`, `E-APPROX-CONTEXT`, `E-VISUAL-2D`), `packages/sim-core/src/engine.ts` (bloqueo de sesión y de estados protegidos), `apps/desktop/src/report-export.ts` (trazabilidad de specs en el export).
- **Método de medición de la figura:** lectura visual de la ilustración original y de recortes ampliados (×3, ×4 y ×5) generados en temporal; las posiciones se dan en píxeles de la figura y, solo como orden de magnitud, en metros usando la escala derivada del neumático dibujado (rectángulo de ≈80 × 27 px, coherente con 215/45R17 ≈ 0,625 × 0,215 m ⇒ ≈7,9 mm/px). **La ilustración no declara escala:** las distancias en metros son estimaciones, no medidas.

## 2. Comprobaciones realizadas, evidencia y resultado

| # | Comprobación | Evidencia | Resultado |
|---|---|---|---|
| 2.1 | Validación de ambos packs | `npm run validate:packs` → exit 0; BRZ `37ce3352…` VÁLIDO 0/0; GT86 `110a8224…` VÁLIDO, 0 errores, 2 avisos `E-SPEC-UNVERIFIED` (`steps/1` y `steps/17`, los dos esperados) | Reproducido |
| 2.2 | Suite completa | `npm test` → `tests 272 · pass 272 · fail 0` (5 258 ms) | Reproducido; **el fallo conocido `apps/desktop/test/api.test.ts:392` ya no se reproduce** (corregido por UX) |
| 2.3 | Suite de UI | `npm run test:ui` → `tests 44 · pass 44 · fail 0` | Reproducido |
| 2.4 | Determinismo del `pack_hash` | dos compilaciones `--json` independientes → `110a8224…` idéntico | Reproducido |
| 2.5 | Hashes, BOM y EOL del pack | 15 archivos: **sin BOM** y **EOL LF** en todos (`crlf = 0`) | Conforme |
| 2.6 | Identidad del asset 2D | `assets/gt86-lubrication-2d.svg` = 11 253 bytes, SHA-256 `4e2ec14cc02a8abfc3cac61d3c490e06db2921a1492b15b2ca372cb4b1c8c988`, **idéntico byte a byte** al de `packages/viewer-2d/assets/` y al `sha256` de `assets/licenses.yaml` | Conforme |
| 2.7 | Privacidad | barrido de patrones con forma de VIN (17 caracteres) sobre todo el pack: **0 coincidencias**; `private_vin_ref: null` | Conforme |
| 2.8 | Datos ajenos (BRZ) | barrido `BRZ|Subaru|XF8S|ZC6|37ce3352`: solo referencias explícitamente **no aplicables** (S-011 en `sources.yaml:190-200`; notas de descarte de la pista RM2760U XF8S; cautions de trazabilidad P3-13) | Conforme; ningún dato del BRZ se usa en specs, pasos ni catálogo |
| 2.9 | Recuentos de la migración | 25 specs (18/6/0/1), 23 estados, 9 partes, 11 herramientas, 3 consumibles, 23 pasos (3 opcionales), 1 asset, 4 aproximaciones | Coincide con lo anunciado |
| 2.10 | Conservación de las specs previas | inventario actual: 25 specs (18 `verified`, 6 `unverified`, 0 `quarantine`, 1 `deprecated`) frente a las 24 del estado `843dd35a…` (18/5/0/1); la única spec añadida según el manifiesto y el README es el candidato `unverified` | Recuentos y estados coinciden con lo anunciado; **la identidad byte a byte de los valores previos y la del conjunto de identificadores no han podido comprobarse** (no hay copia del estado anterior ni control de versiones) |
| 2.11 | `@spec` solo sobre specs `verified` | el compilador solo reporta los 2 avisos del candidato; ninguna aproximación respalda un parámetro de paso (`E-APPROX-CONTEXT` es error siempre) | Conforme |
| 2.12 | Bindings 2D obligatorios | los 23 pasos declaran `visual_bindings.schematic_2d` con `node_id` existentes en el SVG (`E-VISUAL-2D` sin errores); `lift.support_points` no declara binding, y el compilador lo admite (la regla solo exige `schematic_2d` cuando existe `visual_bindings`) | Conforme y documentado |
| 2.13 | Bloqueo fail-closed de la elevación | `semantics.ts` (`checkSpecRef`): `severity = ctx.executable ? "error" : "warning"` ⇒ un procedimiento `executable: true` **no compila** con una spec sin verificar; `engine.ts:814` (sesión solo con pack `validated`), `:826-830` (procedimiento `validated` + `executable`), `:1382-1404` y `:1408-1450` (activar/desactivar el estado protegido exige procedimiento validado, `support_points` verificado y coincidente, EPI con `tool_required` y precondiciones) | Conforme: el paso redactado en draft no puede llegar a ejecutarse con la spec sin verificar |
| 2.14 | Trazabilidad de specs en el export | `apps/desktop/src/report-export.ts` (`buildSpecTrace`) incluye `status` de cada spec; el anexo de aproximaciones solo se construye con specs que declaran bloque `approximation` | Conforme |

## 3. Verificación de la spec `lift.support_points.jack_stand_locations_rm2098` (encargo 1)

### 3.1 Requisitos de fuente, aplicabilidad y localización — CUMPLEN

- **Fuente:** `source_refs: [S-020]`; S-020 es la fuente de alcance acotado de RM2098-ES con `review_level: full_text`, `full_text_reviewed: true` y `applies_to_unit: true` para los tres temas revisados, entre ellos `RM1000000011BNH`. El tema tiene `term-date-from 201203` y **sin `term-date-to`** (verificado en el HTML: líneas 11 y 21), por lo que cubre la unidad de 2019 sin depender de la regla de variantes inferida.
- **Localización:** tema (`topics/rm1000000011bnh.html`), apartado y líneas de evidencia (`bnh:64`, `:70`, `:92`, `:95`) e ilustración `D105260E01` con su ruta en la biblioteca privada. Verificado que esas líneas existen y dicen lo citado.
- **Aplicabilidad:** `conditions` con `year`, `market`, `transmission`, `engine` y `applies_to_unit: true`, **idénticos** a los de `lift.rm2098_lift_precautions` (verificada y compilada sin `E-UNIT`), por lo que la promoción no introducirá un error de aplicabilidad.
- **Sin coordenadas y sin reproducción:** el pack no contiene la imagen ni coordenadas; el `value` dice «Posiciones descritas sin coordenadas» (ver §5.4 sobre la incoherencia con el modelo 3D).

### 3.2 Lectura independiente de la fuente — HECHOS VERIFICADOS

**Texto del tema `RM1000000011BNH` (verificado línea a línea):** `bnh:39` «El vehículo no debe contener ninguna carga antes de elevarlo con un gato o un elevador. Nunca levante ni eleve con un gato un vehículo cargado»; `bnh:64` «Trabaje sobre una superficie llana. Utilice siempre calzos en las ruedas»; `bnh:70` «Utilice soportes de seguridad con protecciones de goma, como puede verse en la ilustración» (la ilustración asociada a esa frase es `D103831E01`, `bnh:68`); `bnh:92` «Aplique el gato y los soportes de seguridad exactamente en las posiciones especificadas del vehículo»; `bnh:95` «Nunca deje o trabaje con el vehículo únicamente sostenido por un gato. Apoye el vehículo con soportes de seguridad»; `bnh:98` instrucción de soltar freno y poner N (**no adoptada**); `bnh:101-134` reglas de calzado al elevar y al bajar. **El texto del tema no describe ninguna posición por palabras**: solo remite a la ilustración.

**Ilustración `D105260E01` (lectura visual propia):** vista inferior del vehículo con leyenda de cuatro entradas: círculo rayado = «POSICIÓN DEL GATO»; cuadro = «POSICIÓN DE APOYO»; «Plataforma de seguridad» y «Elevador de brazo oscilante» (dos equipos que usan la posición de apoyo); círculo con cuadrantes = «CENTRO DE GRAVEDAD DEL VEHÍCULO (sin carga)». Se observan **dos** símbolos de gato y **cuatro** cuadrados de apoyo, más dos burbujas de detalle del perfil del faldón.

### 3.3 Fidelidad de la descripción — PARCIAL, con un defecto de seguridad (P1-01)

| Elemento | Lo que dice la spec (`vehicle.yaml:560`) | Lo que muestra la figura | Veredicto |
|---|---|---|---|
| Gato trasero | «detrás en la zona del diferencial» | Símbolo rayado sobre el eje trasero (x ≈ 507 px), dentro del conjunto del diferencial, en el centro del vehículo; el mismo extremo muestra silenciador y colas de escape | **Fiel** |
| Apoyos | «cuatro posiciones en los faldones laterales, delanteras y traseras, una a cada lado» | Cuatro cuadros sobre los faldones: dos justo detrás de las ruedas delanteras (x ≈ 233-260 px) y dos justo delante de las traseras (x ≈ 417-447 px), uno por lado | **Fiel** |
| Protección de goma | «con protección de goma» (y en `origin`: «con detalle de protección de goma») | El requisito es textual (`bnh:70`) y su ilustración en el tema es `D103831E01`; en `D105260E01` la burbuja muestra el perfil del faldón con una entalla y una silueta discontinua, sin leyenda de goma | **Fiel en el fondo, impreciso en la atribución** (P3-02) |
| Calzos, posiciones exactas, nunca solo con gato | Recogidos en el `value` | Literales del tema (`bnh:64`, `:92`, `:95`) | **Fiel** |
| **Gato delantero** | «delante en el travesaño central (**zona central bajo el eje delantero**)» | El símbolo está en el centro del vehículo pero **por delante de las ruedas delanteras**: símbolo en x ≈ 128 px, huellas de neumático delantero en x ≈ 140-220 px (eje delantero ≈ 180 px). A la escala derivada del neumático son ≈ 0,4 m **por delante** del eje delantero, sobre el elemento transversal situado delante de la caja del motor | **NO fiel** (P1-01) |
| Orientación frente/trasera | «delante … detrás» | El extremo con silenciador, colas de escape y diferencial es la trasera; el extremo con la caja del motor y brazos de suspensión es la delantera | **Coincide** con la deducción del proyecto (`viewer-3d/README.md:95-97`) |

**Contraste con el propio proyecto:** `packages/viewer-3d/README.md:89` documenta la misma figura como «Dos, en el centro: ≈0,40 m por delante del eje delantero y en el eje trasero», `src/gt86-model.js:65-70` lo codifica (`JACK_FRONT_X = AXLE_FRONT_X + 0.4`) y `test/proportions.test.ts:171-183` lo asserts («el gato delantero va por delante del eje delantero»). Mi medición independiente de la figura coincide con esa lectura (≈0,41 m) y con las distancias de los apoyos (≈0,52 m y ≈0,60 m respecto a los ejes; semiancho ≈0,76 m frente a 0,72 m del modelo). **Dos lecturas independientes coinciden; la frase del pack es la discordante.**

### 3.4 Reservas, precautions y no contaminación — CUMPLEN

- Calzos, goma, superficie llana, posiciones exactas y prohibición de trabajar bajo el coche sostenido solo por el gato: presentes en el `value` y respaldadas por `bnh:64/70/92/95`.
- **No se mezcla la instrucción descartada:** la spec candidata no menciona freno de estacionamiento ni palanca; la instrucción de `bnh:98` sigue solo en `lift.parking_brake_rm2098_conflict` (`deprecated`) y la regla que rige (OM18092S p. 394) permanece en `lift.jack_precondition` y en los gates del procedimiento. Sin contaminación.
- La superficie llana y el vehículo sin carga no están en el `value` de la candidata (sí en `lift.rm2098_lift_precautions`, verificada); es coherente con el alcance de la spec (posiciones), aunque el procedimiento no recoge «sin carga» (hallazgo P2-02).

### 3.5 Dictamen de promoción

**La spec NO es promovible a `verified` tal cual está.** Es **promovible con condiciones**, y solo si se cumplen todas:

- **C-01 (bloqueante).** Corregir la posición delantera del gato para que sea fiel a la figura: «en el centro del vehículo, sobre el travesaño delantero, por delante de las ruedas delanteras (delante del eje delantero)». Eliminar «zona central bajo el eje delantero» y no usar «travesaño central» (P1-01, P3-03).
- **C-02.** Mantener «sin coordenadas» y «la ilustración no se reproduce»; añadir en `reservation`/`note` que la descripción procede de la lectura de una ilustración **sin escala**, que el manual prevalece y que **no se permite derivar distancias** de ella.
- **C-03.** Mantener en el `value` las reservas de seguridad (calzos, protección de goma, posiciones exactas, nunca solo con gato) y **no** introducir ninguna mención al freno ni a la palanca.
- **C-04.** Mantener `source_refs: [S-020]` y las `conditions` actuales (idénticas a las de la spec ya verificada del mismo tema).
- **C-05.** Actualizar los textos que la promoción vuelve falsos: aviso obligatorio 4 y pistas de los pasos 1, 2, 18 y 23 del procedimiento; `reservation` y `note` de `lift.rm2098_lift_precautions`; notas de S-020; `README.md:74` (hoy dicen que las posiciones «aún NO se han registrado» o que la spec «sigue ausente»).
- **C-06.** La promoción **no habilita por sí sola** la elevación: el pack sigue `draft` / `executable: false` hasta el veredicto separado, y los pasos bajo el vehículo siguen exigiendo el estado protegido `vehicle.supported_on_jack_stands`.
- **C-07.** Coordinar con el modelo 3D: mientras no esté vinculado al pack (hoy no lo está) sus coordenadas no pueden usarse como dato; si algún día se vincula, la spec verificada manda y el 3D debe contrastarse contra ella, no al revés (P2-04).

### 3.6 Implicaciones para P2-03/P2-04 y para los pasos bajo el vehículo

- **P2-04** (registrar las posiciones como candidatos con localizador, sin reproducir las ilustraciones, con dictamen de QA para promover): **queda cerrado en su parte de registro y dictamen**, condicionado a C-01…C-05 y a una re-auditoría de la corrección.
- **P2-03** (no promover ningún paso bajo el vehículo sin spec `verified` en `lift.support_points.*`): **sigue abierto** hasta que la spec esté verificada y re-auditada. El mecanismo fail-closed está intacto: con la spec `unverified`, un procedimiento `executable: true` **no compila** (regla de severidad de `checkSpecRef`) y el motor no permite activar el estado protegido.
- **Consecuencia práctica:** hasta que se apliquen las condiciones, la elevación y los pasos 3-17 siguen bloqueados, y el pack no puede pasar a `validated` / `executable: true`.

## 4. Auditoría de la vertical v0.2 (encargo 2)

### 4.1 `states.yaml` (23 estados) — CONFORME

- **Protegido (1):** `vehicle.supported_on_jack_stands`, `protected: true`, `initial: false`, `source_refs: [S-020]`, con descripción que exige procedimiento validado y ejecutable, `support_points` verificado y aplicable, `tool_required` de herramienta con `safety_equipment: true` y precondiciones satisfechas, y desactivación solo con `lower_vehicle` y los mismos `support_points`.
- **Auxiliares (6):** `vehicle.parking_brake_set`, `vehicle.shift_in_park`, `vehicle.shift_in_reverse` (separado para 6MT, no usado por la unidad 6AT), `vehicle.engine_off`, `vehicle.level_hard_surface`, `vehicle.wheel_chocks_placed`; todos `initial: false` y con `source_refs`. Son exactamente los cinco gates de mi dictamen §7.7 más el estado separado de 6MT.
- **Progreso (16):** coherentes con los efectos del procedimiento.
- **Gates antes de elevar:** `prepare_vehicle` activa los cinco auxiliares con `safety_gate == true` en `checks`; `place_jack_stands` los exige como precondiciones y como `safety_gate`.
- **Bajada:** `lower_vehicle_and_remove_jack_stands` (`action_type: lower_vehicle`) desactiva el estado protegido con `{ state: …, value: false }` y **los mismos `support_points`**, con `tool_required` de `tool.jack_stands` y las reglas de calzado al bajar (`bnh:123-134`) en el texto.
- **Arranque:** `start_engine_for_leak_check` exige `vehicle.supported_on_jack_stands == false` y además `parking_brake_set`, `shift_in_park` y `engine_off == true`; los pasos 19-23 y `final_checks` llevan el gate «vehículo en el suelo». Ningún `start_engine` exige ni permite el estado protegido activo.
- **Avisos obligatorios de checklist del dictamen §7.7:** los cuatro están en las instrucciones y pistas de `prepare_vehicle`, `place_jack_stands`, `lower_vehicle_and_remove_jack_stands` y `final_verification`.
- **Observación (P2-02):** falta «vehículo sin carga» (`bnh:39`), que sí está en la spec verificada de precauciones.

### 4.2 Catálogo — CONFORME

- **9 partes:** 8 con bindings 2D a los `node_id` del SVG y `lift.support_points` sin binding, documentado (el SVG no dibuja apoyos ni gato). Los `spec_refs` incluyen las **4 aproximaciones de identificación** solo en catálogo y **ninguna** se usa en `@spec` de paso (el compilador lista las cuatro como referenciadas solo por `parts[...]`).
- **11 herramientas:** gato de taller (no el suministrado), soportes con protección de goma, calzos, torquímetro, SST `09228-22020`, llave de mano para la unión, bandeja, embudo, trapo y dos EPI; `safety_equipment: true` en gato, soportes, calzos, guantes y ropa.
- **3 consumibles:** aceite (viscosidad, calidad y 5,4 L), filtro nuevo y junta nueva; solo referencian specs `verified`.

### 4.3 Procedimiento estructurado (23 pasos, 3 opcionales) — CONFORME CON HALLAZGOS

- **Secuencia y datos contrastados con el tema `RM1000000011C43`:** vaciado con tapón de llenado fuera, tapón de drenaje y recipiente, junta nueva y **42 N·m** (`:59-74`); extracción del filtro con limpieza de la superficie y **SST 09228-22020** (`:82-95`); unión del filtro **45 N·m** (`:103-125`); instalación del filtro con limpieza del interior de la superficie, capa fina de aceite en la goma, apriete a mano y **14 N·m** con la SST (`:133-160`); añadido de aceite con grado API/ILSAC y 0W-20/5W-30 y capacidades **5,4 L** con filtro, **5,2 L** sin filtro y **6,3 L** solo de llenado en seco (`:168-254`); arranque y comprobación de fugas (`:265-269`); el tema remite a otro tema para el nivel (`:275-277`) y el pack toma la lectura de la varilla de OM18092S. **Todos los valores del pack coinciden con la fuente.**
- **6,3 L no se usa como relleno** (C-05) y el arranque exige vehículo en el suelo (C-06): verificado en el paso de llenado y en el de arranque.
- **Sin datos del BRZ ni fuentes transferidas:** las specs usadas son S-012 y S-020; los números de pieza OEM solo aparecen como aproximación de catálogo.
- **Sin `check measurement`:** no se inventa tolerancia (las specs de par y capacidad no la declaran).
- **Hallazgo P2-01:** los tres pasos de la unión del filtro se marcan `optional: true` (`procedures/cambio-aceite-y-filtro.yaml:315-387`) con el texto «Paso condicional (solo si es necesario)» y la cabecera afirma «paso condicional del RM». **La fuente no los declara condicionales**: `rm1000000011c43.html:103-125` los enumera como pasos ordinarios, con su par. Además, los tres son independientes y con `effects: []`, por lo que el simulador permite instalar la unión y omitir el apriete a 45 N·m. Contradice la spec verificada `engine.oil.change_sequence` (`vehicle.yaml:488-502`), que los incluye sin condición.
- **Observación (P3-04):** `place_jack_stands` se redactó pese a que mi dictamen §7.7 decía que no podía redactarse hasta existir una spec verificada. El riesgo queda neutralizado por diseño: el compilador convierte `E-SPEC-UNVERIFIED` en **error** si el procedimiento es ejecutable, y el motor exige `support_points` verificado para activar el estado protegido.
- **Observación (P3-06):** `tool.wrench` se asigna a los pasos de la unión aunque la fuente no indica herramienta; la propia herramienta lo declara en su nombre.

### 4.4 Asset 2D y licencias — CONFORME

- SVG original de 960 × 620 con `role="img"`, `aria-labelledby`, `<title>` y `<desc>` en español; **8 nodos** `data-gt-node` (`oil_circuit`, `oil_filler_cap`, `oil_level_dipstick`, `oil_filter_union`, `oil_filter`, `oil_pan`, `oil_drain_plug_gasket`, `oil_drain_plug`), los mismos que declaran los bindings.
- **Sin valores técnicos** (barrido de pares, capacidades y viscosidades: 0 coincidencias reales; el único acierto es una coordenada de trazado) y **sin nodos de apoyo ni de gato**, con la decisión documentada en el propio SVG, en `parts.yaml` y en `licenses.yaml`.
- `assets/licenses.yaml`: origen, autor, licencia y `sha256` correctos; la licencia declara explícitamente que **no hay licencia pública elegida** y que el asset es de uso interno. Es un registro veraz; la decisión de licencia de publicación sigue pendiente del usuario.

### 4.5 `README.md` y `procedures/cambio-aceite-y-filtro.md` — CONFORMES CON RESERVAS

- `README.md` describe la migración a v0.2, los 23 estados, las 25 specs, el candidato, el procedimiento, el catálogo y el asset, y mantiene `draft` / `executable: false`. `pack.yaml` mantiene `blocked_by` y `open_blockers` al día.
- **P2-03:** la `reservation` de `lift.rm2098_lift_precautions` (visible en el paso y en la checklist por la condición C-03 de mi dictamen) afirma que las posiciones «aún NO se han registrado como candidatos con localizador» y que la spec de puntos de soporte «sigue ausente»; también lo repiten las notas de S-020 y `README.md:74`. El candidato **sí** está registrado (`vehicle.yaml:557`).
- **P3-01:** `procedures/cambio-aceite-y-filtro.md` conserva un párrafo desactualizado: «5 `unverified`» (son 6) y «hasta que exista la vertical estructurada v0.2» (ya existe y se describe en el mismo documento).

## 5. Alcance de la puerta: qué falta exactamente para `validated` / `executable: true` (encargo 3)

1. **Spec de puntos de soporte:** aplicar C-01…C-07 de §3.5 y **re-auditar** la corrección (cierra P2-03 y P2-04). Sin esto, la elevación no es ejecutable.
2. **Hallazgos P2 de la vertical:** P2-01 (pasos de la unión: o dejar de marcarlos opcionales, o documentar que la condicionalidad es decisión del proyecto y añadir la dependencia instalar→apretar), P2-02 (añadir «vehículo sin carga» como gate o, al menos, como condición explícita del gate de elevación), P2-03 (corregir los textos desactualizados).
3. **Perfil de unidad:** confirmación del código de motor FA20 en la etiqueta o placa de la unidad, sin VIN (P2-01 residual), y los campos pendientes para la unidad real —mes de primera matriculación, acabado, kilometraje, modificaciones, historial y adaptador OBD— (P2-02 residual). El motor y el compilador solo exigen `year`, `market`, `transmission` y `engine_code`, que están poblados: **estos pendientes no bloquean automáticamente**, pero son obligatorios por governance antes de `validated`.
4. **Re-verificación de OM18092S p. 394** cuando el PDF esté disponible (hoy la fuente se apoya en el informe de 2026-12-15 y en el registro S-012).
5. **Pruebas:** no existe ninguna prueba automatizada que ejercite los gates de la vertical GT86 con el pack real (bloqueo de sesión por `draft`, bloqueo por spec `unverified`, activación del estado protegido sin EPI o sin precondiciones, `lower_vehicle` con `support_points` distintos). Las pruebas de integración con sesión completa y replay son del BRZ. Antes de `executable: true` conviene añadir una prueba de seguridad específica del pack GT86.
6. **No bloqueantes:** fidelidad de los cuatro números de pieza OEM con catálogo EPC/FRT (ADR-0014), plan de mantenimiento e intervalo (S-005), recordatorio de mantenimiento, requisito legal local de residuos y licencia de publicación del asset 2D.
7. **Modelo 3D:** hoy ningún pack declara `model_3d` y el 3D no se usa para pasos del pack; si se decide vincularlo, antes hay que resolver P2-04.

**No procede veredicto favorable separado para `validated` / `executable: true`:** con la spec de puntos de soporte `unverified`, el procedimiento ni siquiera compilaría como ejecutable, y además hay hallazgos P2 abiertos en la vertical.

## 6. Hallazgos (ordenados por severidad)

### P1-01 · La posición delantera del gato de la spec candidata no es fiel a la figura y contradice la lectura del propio proyecto
- **Condición que lo dispara:** al promover la spec a `verified` o al usar su texto como instrucción de taller o de simulación.
- **Impacto observado:** el texto dice «zona central bajo el eje delantero», mientras la figura sitúa el símbolo del gato delantero **por delante de las ruedas delanteras** (en el centro del vehículo, sobre el elemento transversal delantero). En un coche real, interpretar la frase como «bajo el eje delantero» puede llevar a apoyar el gato bajo el eje o el cárter, con riesgo de dañar el cárter o de obtener un apoyo inestable. **Hoy no hay impacto operativo**: la spec está `unverified`, el pack es `draft` / `executable: false` y el motor bloquea la elevación.
- **Evidencia reproducible:** `vehicle.yaml:557-607` (`value`); `biblioteca-privada/GT86/_assets/RM/D105260E01.png` (medición propia: símbolo en x ≈ 128 px, neumáticos delanteros en x ≈ 140-220 px, eje delantero ≈ 180 px; escala ≈ 7,9 mm/px derivada del neumático dibujado); `packages/viewer-3d/README.md:89` y `:95-97`; `packages/viewer-3d/src/gt86-model.js:65-70`; `packages/viewer-3d/test/proportions.test.ts:171-183`.
- **Severidad:** P1 (bloquea la promoción; no bloquea el estado actual del pack). **Hecho verificado** (medición y lectura de la figura); la identificación anatómica del elemento transversal como «travesaño delantero» es **inferencia** mía y del proyecto.

### P2-01 · Los tres pasos de la unión del filtro son opcionales sin apoyo en la fuente y no encadenan instalar→apretar
- **Condición:** siempre (procedimiento en `draft`).
- **Impacto:** la fuente enumera «EXTRAIGA LA UNIÓN DEL FILTRO DE ACEITE» e «INSTALE LA UNIÓN DEL FILTRO DE ACEITE» (45 N·m) como pasos ordinarios, sin condicionalidad; el pack los declara «paso condicional del RM», permite omitirlos con `skip_step` y, al no producir ningún estado, permite instalar la unión y omitir el apriete a 45 N·m. Divergencia con el manual prescrito y con la spec verificada `engine.oil.change_sequence`.
- **Evidencia:** `procedures/cambio-aceite-y-filtro.yaml:315-387` (`optional: true`, `effects: []`, «Paso condicional (solo si es necesario)») y cabecera del mismo archivo; `vehicle.yaml:488-502`; `biblioteca-privada/GT86/RM2098-ES/topics/rm1000000011c43.html:103-125`.
- **Severidad:** P2. **Hecho verificado.**

### P2-02 · La precaución «vehículo sin carga» del RM no está en los gates ni en el texto del procedimiento
- **Condición:** siempre.
- **Impacto:** el RM prohíbe taxativamente elevar un vehículo cargado (`bnh:39`); el procedimiento enuncia cinco condiciones y añade «No eleves ni trabajes bajo el vehículo si alguna de las cinco condiciones no se cumple», presentándolas como conjunto suficiente. Un usuario podría elevar un vehículo con carga sin ningún aviso. **La omisión se origina en mi propio dictamen §7.7**, que fijó cinco gates sin incluir este; el pack lo implementó fielmente.
- **Evidencia:** `vehicle.yaml:523-537` (la spec verificada sí recoge «Vehículo sin carga antes de elevarlo (nunca elevar un vehículo cargado)»); `procedures/cambio-aceite-y-filtro.yaml:94-171` (cinco condiciones; pistas con `bnh:64/70/92/95`, sin `bnh:36-39`); `topics/rm1000000011bnh.html:39`.
- **Severidad:** P2. **Hecho verificado.**

### P2-03 · Textos de reserva y de estado desactualizados que se muestran al usuario y contradicen el pack
- **Condición:** mientras la `reservation` se muestre en el paso y en la checklist (condición C-03 de mi dictamen), y al promover la spec.
- **Impacto:** se afirma que las posiciones «aún NO se han registrado como candidatos con localizador» y que la spec de puntos de soporte «sigue ausente», cuando el candidato está registrado. Un lector, un auditor o un usuario de la checklist recibe información falsa sobre el estado del pack.
- **Evidencia:** `vehicle.yaml:523-537` (`reservation` y `note` de `lift.rm2098_lift_precautions`); `sources.yaml` (notas de S-020, desde `:593`); `README.md:74`.
- **Severidad:** P2 para el texto visible al usuario; P3 para `README.md` y `sources.yaml`. **Hecho verificado.**

### P2-04 · El modelo 3D del GT86 ya contiene coordenadas métricas de apoyos y gato derivadas de la misma ilustración, mientras el pack afirma «sin coordenadas»
- **Condición:** hoy sin exposición (ningún pack declara `model_3d`, el 3D no se usa para pasos del pack, la escena se declara ilustrativa y sus marcadores «aproximados»). Se activa si el 3D se vincula al pack o si se promueve la spec sin coordinarlo.
- **Impacto:** (a) incoherencia de trazabilidad entre artefactos (el pack afirma que no se extraen coordenadas; el 3D sí las tiene, documentadas y codificadas); (b) si el 3D se vinculase, posiciones no verificadas pasarían a ser instrucción operativa; (c) las cifras del 3D son estimaciones de una ilustración sin escala con error desconocido.
- **Evidencia:** `packages/viewer-3d/src/gt86-model.js:65-70`, `:234-238`, `:267-268`, `:491-502`, `:603-604`; `packages/viewer-3d/README.md:88-89`, `:95-97`, `:159`, `:211`, `:259`, `:338`; `packages/viewer-3d/test/proportions.test.ts:171-183`; `vehicle.yaml:557-607` y `:562` («no se extraen coordenadas ni se reproduce la imagen»).
- **Severidad:** P2. **Hecho verificado** (coordenadas y documentación); la ausencia de exposición actual está **verificada** por el recuento del compilador (1 asset, modo 2D) y por `viewer-3d/README.md:159`.

### P3-01 · Párrafo desactualizado en `procedures/cambio-aceite-y-filtro.md`
«5 `unverified`» (son 6) y «hasta que exista la vertical estructurada v0.2» (ya existe). Evidencia: cabecera del `.md` (párrafo «Nota de reactivación»). **Hecho verificado.**

### P3-02 · Atribución imprecisa de la «protección de goma» a la figura `D105260E01`
El `origin` de la candidata atribuye a `D105260E01` un «detalle de protección de goma»; la ilustración de protección de goma del tema es `D103831E01` (`bnh:68-70`). Evidencia: `vehicle.yaml:562`; `topics/rm1000000011bnh.html:67-70`. **Hecho verificado** (no pude confirmar una leyenda de goma en la burbuja de `D105260E01`).

### P3-03 · Terminología «travesaño central»
No coincide con el vocabulario del proyecto («travesaño delantero/trasero» en el modelo 3D) y puede confundirse con un travesaño central del vehículo. Evidencia: `vehicle.yaml:560`; `packages/viewer-3d/src/gt86-model.js` (piezas `travesano_delantero` / `travesano_trasero`). **Hecho verificado** en cuanto a la discordancia de vocabulario; el alcance del riesgo es **inferencia**.

### P3-04 · Paso de colocación de soportes redactado antes de existir spec verificada
Mi dictamen §7.7 decía que no podía redactarse; el pack lo redactó en `draft` con la spec candidata. Neutralizado por diseño (error de compilación si el procedimiento es ejecutable; bloqueo del motor). Evidencia: `procedures/cambio-aceite-y-filtro.yaml:131-171`; `packages/pack-compiler/src/semantics.ts` (`checkSpecRef`); `packages/sim-core/src/engine.ts:1382-1404`. **Hecho verificado.**

### P3-05 · Sin prueba automatizada de los gates de la vertical GT86
Las pruebas con sesión completa y replay usan el pack BRZ; las del GT86 se limitan a compilación, CLI y «el núcleo no inventa procedimientos». Evidencia: salida de `npm test` de esta pasada. **Hecho verificado.**

### P3-06 · Herramienta asignada a los pasos de la unión sin fuente
`tool.wrench` se asigna a `loosen_filter_union` e `install_filter_union` aunque el tema no indica herramienta ni medida de vaso; la propia herramienta lo declara. Evidencia: `tools/tools.yaml`; `procedures/cambio-aceite-y-filtro.yaml:315-361`. **Hecho verificado.**

### P3-07 · Mismo documento registrado como S-011 en los dos packs
El manual de servicio del BRZ 2020 figura como S-011 en el pack GT86 (explícitamente `applies_to_unit: false`) y también como S-011 en el pack BRZ. No hay transferencia de datos, pero la coincidencia de identificador invita a confusión; la regla de citación cruzada es `pack_id` + `source_id`. Evidencia: `sources.yaml:190-200`. **Hecho verificado.**

## 7. Veredictos

- **Spec `lift.support_points.jack_stand_locations_rm2098`: PARTIAL.** Requisitos de fuente, aplicabilidad, localización, reservas y no contaminación: **cumplen**. Contenido: **fiel en apoyos, gato trasero, calzos y precauciones**, pero **no fiel en la posición delantera del gato** (P1-01). **Promovible a `verified` solo con las condiciones C-01…C-07 de §3.5 y re-auditoría de la corrección; no promovible tal cual está.** Hasta entonces, P2-03 sigue abierto y la elevación sigue bloqueada; P2-04 queda cerrado en su parte de registro y dictamen.
- **Vertical v0.2 del pack GT86: PARTIAL.** Estructura, trazabilidad, determinismo, catálogo, asset, licencias y comportamiento fail-closed: **conformes**. 0 P0 · 1 P1 (P1-01, que solo bloquea la promoción de la spec) · 4 P2 · 7 P3. **No apta para `validated` / `executable: true`** por P2-01, P2-02, P2-03 y por las condiciones de puerta de §5.
- **Estado de G0-GT86: sigue CERRADO (PASS).** La migración no contradice ninguno de sus criterios (las 24 specs previas, S-014/S-020 y las 4 aproximaciones se conservan en recuento y estado; se añade una spec `unverified` y la vertical en `draft`). No se han re-auditado los criterios de G0 en esta pasada; sus condiciones residuales P2-01…P2-05 siguen vigentes. El `pack_hash` vigente (`110a8224…`) es distinto del del cierre (`843dd35a…`), por lo que las evidencias del informe de cierre se refieren al estado anterior.
- **Veredicto global de esta auditoría: PARTIAL** (0 P0 · 1 P1 · 4 P2 · 7 P3). No procede ningún veredicto favorable para `validated` ni `executable: true`.

## 8. No verificado y qué se necesita

| # | Qué no se ha verificado | Qué se necesita |
|---|---|---|
| 1 | La identidad byte a byte de los valores de las 24 specs previas respecto al estado `843dd35a…` | Una copia del `vehicle.yaml` del estado anterior, o control de versiones; sin ello solo constan recuentos y estados |
| 2 | El texto literal de OM18092S p. 394 (y pp. 396-397, 554-555) | El PDF de OM18092S en el workspace para re-verificar la fila 394 del informe de 2026-12-15 |
| 3 | La escala real de la ilustración `D105260E01` y, con ella, cualquier distancia en metros | Confirmación de Toyota o una fuente con cotas; **la spec no debe declarar distancias** |
| 4 | La identidad anatómica del elemento transversal delantero donde está el símbolo del gato | Una fuente oficial con el nombre de la pieza o el despiece; hoy es inferencia de lectura de figura |
| 5 | La aplicabilidad de la regla de variantes del RM a la unidad (producción 9-ene-2019) | Sigue sin documentar en el manual capturado; no afecta al tema `RM1000000011BNH` (sin `term-date-to`) |
| 6 | Si el tema `RM1000000011C43` o el `IGGK` marcan la unión del filtro como condicional en alguna variante o nota no visible | Revisión del tema de la variante 201903 y de posibles notas; si no aparece, los pasos no deben marcarse opcionales |
| 7 | El contenido de NCF, EWD, BRM, SDS-ES y de los boletines | Revisión específica cuando se solicite; nada se ha extraído al pack |
| 8 | El comportamiento en navegador del visor 3D y del panel de aproximaciones | Verificación en navegador por QA/UX; fuera del alcance de esta auditoría |
| 9 | La fidelidad de los cuatro números de pieza OEM con catálogo EPC/FRT oficial (2019 6AT) | Catálogo oficial por VIN (el VIN nunca entra en el pack) |
| 10 | La licencia de publicación del asset 2D | Decisión del usuario; hoy el registro es veraz y el asset es de uso interno |

## 9. Anexo · referencias de evidencia

- **Pack GT86 (hashes de esta pasada, sin BOM, EOL LF):** `pack.yaml` `f90a5d8277bfe3baca1f3e8e3853244cd92a665bf12b69f1c3c4b61cbb62c588` · `vehicle.yaml` `7316394a2bc490787054d892a02282a2e3cb44ce3bc0e8eeaae49d6e9b4e2c38` · `sources.yaml` `92a452ec2c292df2422c473a34c6209833c06b5567fad08cb04b3eab2badeec5` · `states.yaml` `eeb0e735d42132656c13ccf91c665fb984656ffa4e3b090587cdd048e76c05e7` · `parts/parts.yaml` `ad1b132bb4a9a9461ae718ca106735026ecc9e4a89d3164d102c30c23780dcbc` · `tools/tools.yaml` `a7b694acdf3767c6e4c54e97eb9ec0bf7909fbc215b666c9205e4e55c280f9c1` · `consumables/consumables.yaml` `35b3ecd08512e97f8c9c1c8e6c8c4c868c3c25c872c0c54f4f75a90ce3f887ef` · `procedures/cambio-aceite-y-filtro.yaml` `12189b8dad3f1a7498f2b0b05c7715dbee86a69880e694e242417afad46fdee9` · `procedures/cambio-aceite-y-filtro.md` `2d9c793209da9f1db2a144271d17aff4ee45c59ee62c395391cdfeecc2b0117f` · `README.md` `6335ead0c367812c7a95ce270c3dfbf379e609dfee806e27fd1cc30f848663fb` · `assets/gt86-lubrication-2d.svg` `4e2ec14cc02a8abfc3cac61d3c490e06db2921a1492b15b2ca372cb4b1c8c988` · `assets/licenses.yaml` `e4c3b76e7ff28bc98e0ddc1af88122fdbd82d83d42fae18bcb0f8ab6b82c080e`.
- **Hashes de pack:** GT86 `110a82240255d909206eea37dceea179f409243342bcd26e2a161ddb30149d23` (reproducido en dos compilaciones independientes) · BRZ `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190` (sin cambios).
- **Fuente primaria (lectura, sin reproducir contenido en el repositorio):** `biblioteca-privada/GT86/RM2098-ES/topics/rm1000000011bnh.html` (líneas 11, 21, 39, 64, 68-70, 92, 95, 98, 101-134, 125, 159, 218) · `topics/rm1000000011c43.html` (líneas 59-74, 82-95, 103-125, 133-160, 168-254, 265-269, 275-277) · `_assets/RM/D105260E01.png` (688 × 658 px).
- **Contrato y núcleo:** `packages/pack-compiler/src/semantics.ts` (`checkSpecRef`: `severity = ctx.executable ? "error" : "warning"`; `E-APPROX-CONTEXT`; `E-VISUAL-2D`) · `packages/sim-core/src/engine.ts:814`, `:826-830`, `:1382-1404`, `:1408-1450` · `apps/desktop/src/report-export.ts` (`buildSpecTrace`).
- **Modelo 3D (coherencia con el pack):** `packages/viewer-3d/src/gt86-model.js:65-70`, `:234-238`, `:267-268`, `:491-502`, `:603-604` · `packages/viewer-3d/README.md:88-89`, `:95-97`, `:159`, `:211`, `:259`, `:338` · `packages/viewer-3d/test/proportions.test.ts:171-183`.
- **Reproducido en esta pasada:** `npm run validate:packs` exit 0 (BRZ 0/0; GT86 0 errores / 2 avisos) · `npm test` 272/272 · `npm run test:ui` 44/44 · `pack_hash` estable · 15 archivos sin BOM y con EOL LF · SVG idéntico byte a byte y con `sha256` coincidente · barrido de VIN: 0 coincidencias · barrido de datos del BRZ: solo referencias no aplicables.
- **Temporales de verificación (fuera del workspace):** `C:/Users/usuario/AppData/Local/Temp/gt86-audit-20261217/` (recortes ampliados de la ilustración: `crop-izq.png`, `crop-der.png`, `crop-burbuja.png`, `crop-leyenda.png`, `crop-frente.png`, `crop-trasero.png`).
