# Frenos, ruedas y neumáticos del GT86 · investigación de fuentes y tabla de verdad candidata

> **Estado (2026-12-19, ~17:25 CET):** investigación de fuentes completada por el Archivista (`gt86-archivist`) sobre la biblioteca privada local `biblioteca-privada/GT86/` (RM2098-ES, NCF-ES, SDS-ES, BL-TSB) y contrastada por Mavis en los temas HTML. El dossier se redactó con el pack intacto (`db9c7a3a…4a28`); después se añadió el borrador descrito en §6 y el 2026-12-19 se aplicó el dictamen de Mavis (tester) de las 84 specs nuevas (§8; `docs/reviews/2026-12-19-dictamen-specs-nuevas-segunda-vertical-gt86.md`): 76 pasan a `verified`, 7 siguen `unverified` y 1 queda en `quarantine` (109 specs: 95 `verified`, 12 `unverified`, 1 `quarantine`, 1 `deprecated`), `pack_hash 9ffd428fb4f891200bba5b074bd1dcb359c6ebb06b14b5e933ba23fb2ef34e3f`, 0 errores / 3 avisos `E-SPEC-UNVERIFIED`; el pack mantiene `maint.oil_and_filter` en `validated`/`executable: true` y los 4 procedimientos nuevos siguen en `draft`/`executable: false`. Verificación de borrador previa: PASS de borrador (0 P0/P1; `docs/reviews/2026-12-19-verificacion-borrador-segunda-vertical-gt86.md`); verificación del dictamen: `npm test` 494/494 y `npm run test:ui` 91/91. Segunda vertical del pack `toyota-gt86-zn6` (ticket GT-173, `docs/08-backlog-mvp.md`). Uso interno de simulación; no es guía de taller real. La biblioteca Toyota no se publica ni se redistribuye: aquí solo hay resúmenes propios con localización, sin texto literal extenso ni ilustraciones.

> **Alcance ampliado (orden del propietario, 2026-12-19 ~16:10 CET):** la segunda vertical cubre **frenos delanteros y traseros (pinzas opuestas / Brembo), ruedas y neumáticos de ambos ejes, y mangueras flexibles/conductos (latiguillos)**. Este documento integra la investigación del eje delantero y la del resto (el archivo se renombró de `docs/frenos-delanteros-gt86.md` a `docs/frenos-ruedas-y-neumaticos-gt86.md` el 2026-12-19 para reflejar el alcance real).

## 1. Variante aplicable y criterio

- **Unidad:** Toyota GT86 ZN6 europeo, España, 2019 (producción 2019-01-09, sin VIN en el repositorio), 6AT, FA20, con **frenos Brembo delanteros y traseros** confirmados por la ficha Toyota TechDoc de la unidad (S-013), neumáticos 215/45R17 87W sobre llanta de aluminio 17×7,5J.
- **Criterio de variante (mismo que la vertical de aceite):** se elige la variante cuyos metadatos `term-date-from`/`term-date-to` del tema HTML cubren la fecha de producción (límite 2019-03), con la regla inferida de los metadatos —no documentada en el manual— y sin confirmación oficial por VIN (reserva P2-1/P3 ya aceptada).
- **Matiz propio de frenos:** la diferenciación principal es de **equipamiento**, no solo de fecha. Los temas «para pinzas opuestas» declaran `term-date-from 201703` sin fin; los «para las pinzas flotantes», `201203–` sin fin.
  - **Delanteras (NCF `NM1000000013U3Z`):** 17 pulgadas (BREMBO) → pinza OPZ (BREMBO), 4 cilindros de 40,0 mm, disco ventilado 326,0 × 30,0 mm, pastilla JURID636 (75 cm²); 15" y 16" son Hitachi CL28VD/CL25VD. Los temas «pinzas opuestas» describen 4 pistones/sellos/fundas y disco estándar 30,0 mm / mínimo 28,0 mm, coherente con la columna Brembo.
  - **Traseras (NCF `NM1000000013U40`):** 17 pulgadas (BREMBO) → pinza OPZ (BREMBO), 2 cilindros de 40,0 mm, rotor 316,0 × 20,0 mm, pastilla JURID636 (32 cm²); 15" Hitachi CL12 (286,0 × 10,0 mm) y 16" (290,0 × 18,0 mm, FN360/GA5019) son referencia no aplicable. Freno de estacionamiento de **tambor dentro del disco trasero**.
- **Conclusión:** «para pinzas opuestas» = frenos Brembo de la unidad (aplicable en ambos ejes). «Para las pinzas flotantes» = referencia, **no aplicable**. El dato de prensa del Reino Unido «294 mm» (S-004) corresponde al disco flotante de 16": no se usa. Sin equivalencia BRZ↔GT86.

## 2. Mapa de temas aplicables (RM2098-ES y apoyo)

Ruta: `biblioteca-privada/GT86/RM2098-ES/topics/<id en minúsculas>.html` (el archivo es el id en minúsculas + `.html`).

### 2.1 Frenos delanteros (para pinzas opuestas, 201703–)

| Tema | Contenido resumido | ¿Aplica? |
|---|---|---|
| `RM1000000013XHK` | FRENO DELANTERO (para pinzas opuestas) > COMPONENTES: solo ilustraciones (`C378335E01`, `C378336E01`), sin texto técnico. | Sí |
| `RM1000000013XHL` | EXTRACCIÓN: rueda; drenar líquido; pastillas (clips, pasadores, calces); desconectar manguera; cilindro + soporte; disco (marcas de correspondencia). | Sí |
| `RM1000000013XHM` | DESMONTAJE de la pinza (4 fundas, 4 pistones con aire comprimido, 4 sellos, 2 tapones de purga). | Solo si se repara la pinza |
| `RM1000000013XHN` | INSPECCIÓN: cilindro/pistón; espesor de forro de pastilla; espesor de disco; descentramiento de disco; apriete del disco con 5 tuercas. | Sí |
| `RM1000000013XHO` | MONTAJE de la pinza (sellos, fundas, pistones nuevos con grasa de glicol de jabón de litio). | Solo si se repara la pinza |
| `RM1000000013XHP` | INSTALACIÓN: disco; cilindro + soporte (par); pastillas, calces, placa, pasadores y clips; manguera (par); líquido; purga; fugas; nivel; rueda (par). | Sí |
| `RM1000000011CJ5`…`11CJ8`, `11CJ4`, `11CJ3` | FRENO DELANTERO (para las pinzas flotantes): espejo del bloque anterior. | No (referencia) |

### 2.2 Frenos traseros (para pinzas opuestas, 201703–)

| Tema | Contenido resumido | ¿Aplica? |
|---|---|---|
| `RM1000000013YOG` | FRENO TRASERO (para pinzas opuestas) > COMPONENTES. | Sí |
| `RM1000000013YOH` | EXTRACCIÓN: rueda; drenar líquido; pastillas (2 clips; punzón de clavo de 3 mm + martillo para 2 pasadores; placa; pastillas empujando el pistón con una llave); desconectar manguera (perno + 2 juntas); cilindro (2 pernos); tapón del orificio de ajuste; disco (liberar freno de estacionamiento; si cuesta, destornillador en el orificio para contraer el ajuste). | Sí |
| `RM1000000013YOI` | DESMONTAJE de la pinza (aire comprimido, grasa de glicol). | Solo reparación |
| `RM1000000013YOJ` | INSPECCIÓN: corrosión/rayaduras del cilindro; forro 9,0/1,2 mm; disco con micrómetro 20,0/18,0 mm; descentramiento 0,07 mm a 10 mm del borde exterior (disco apretado con 5 tuercas a 120 N·m). | Sí |
| `RM1000000013YOK` | MONTAJE de la pinza. | Solo reparación |
| `RM1000000013YOL` | INSTALACIÓN: disco (marcas); ajuste del freno de estacionamiento; tapón; cilindro 73 N·m; pastillas (grasa, calce n.° 1 con flecha hacia arriba); manguera con juntas y perno nuevos (26 N·m); líquido; purga; fugas; nivel; rueda 120 N·m. | Sí |
| `RM1000000014D93` | ESPECIFICACIONES > FRENOS TRASEROS > DATOS DE SERVICIO. | Sí |
| `RM1000000014D94` | ESPECIFICACIONES > FRENOS TRASEROS > PARES DE APRIETE. | Sí |
| `RM1000000011BPO`, `11BPP`, `11BPQ` | PREPARACIÓN > FRENOS TRASEROS (SST `09017-1C100`; DOT 3). | Sí |
| `RM1000000011CJD`…`11CJE`, `11CJF`… | FRENO TRASERO (para pinzas flotantes). | No (referencia) |

### 2.3 Freno de estacionamiento en el disco trasero (tambor)

| Tema | Contenido resumido | ¿Aplica? |
|---|---|---|
| `RM1000000013YNM` | COMPONENTES. | Sí (inspección/ajuste) |
| `RM1000000013YNH` | DESMONTAJE: colgar la pinza con un cable sin desconectar la manguera; disco; zapatas con SST `09921-00011` (muelles de tensión) y `09718-00011` (muelle de retención); arandela nueva; sentido de los tornillos de ajuste distinto izq./der. | Condicional (solo si se sustituyen zapatas) |
| `RM1000000013YNK` | MONTAJE: zapatas, arandela nueva, tornillos de ajuste, holgura (expandir hasta bloquear y retornar 10 muescas), pinza 73 N·m, recorrido de palanca 7 a 8 muescas, rueda 120 N·m. | Condicional |
| `RM1000000011CJU` | INSPECCIÓN: tambor interior del disco 190 mm estándar / 191 mm máximo; forro de zapata 3,5 mm estándar / 1,5 mm mínimo; sustituir siempre ambas zapatas si desgaste desigual; prueba de tiza en la superficie interna del disco. | Sí |
| `RM1000000011CJL` | AJUSTE: expandir hasta bloquear y retornar 10 muescas; recorrido de palanca 7 a 8 muescas a 200 N; indicador de advertencia al primer clic; tuerca de ajuste sin par especificado. | Sí |

### 2.4 Mangueras flexibles y conductos (latiguillos)

| Tema | Contenido resumido | ¿Aplica? |
|---|---|---|
| `RM1000000011CJA`, `11CJB`, `11CJ9` | MANGUERA FLEXIBLE DEL FRENTE: desconexión/conexión; pares 15 / 33 / 26 N·m; clip nuevo, 2 juntas nuevas y perno de unión nuevo. | Condicional (solo sustitución) |
| `RM1000000011CJJ`, `11CJK`, `11CJI` | MANGUERA FLEXIBLE TRASERA: mismo esquema; clip nuevo; pares 15 / 33 / 26 N·m (26 N·m al cilindro); purga; fugas; nivel; rueda 120 N·m. | Condicional (solo sustitución) |
| `RM1000000011CIN` | TUBO RÍGIDO DEL FRENO > MEDIDAS DE PRECAUCIÓN (no sustitución). | Sí (precauciones) |
| `RM1000000011CIO` | TUBO RÍGIDO DEL FRENO > DIAGRAMA (`C221582E05`). Sin tema de extracción/instalación ni pares propios del tubo rígido. | Sí (contexto; hueco H-29) |
| `RM1000000011CIL` | SISTEMA DE FRENOS > PRECAUCIONES: limpieza; imanes/sensores; tapar conexiones; no reutilizar clips; mangueras sin aceite/grasa; líquido y pintura. | Sí (precauciones) |
| `RM1000000014FFU` | MANTENIMIENTO > FRENOS (201703): inspección periódica de mangueras, conductos, pedal, freno de estacionamiento, forros/tambores y líquido con espejo y buena luz; ruedas giradas a tope (delanteras). | Sí (inspección) |
| `RM1000000011BNG` | INTRODUCCIÓN > PRECAUCIONES: fórmula de par con herramienta adicional `T' = (L2/(L1+L2)) × T`. | Sí (método) |
| `RM1000000011CIR` | LÍQUIDO DE FRENOS > INSPECCIÓN EN EL VEHÍCULO: nivel MIN–MAX; DOT 3. | Sí |
| `RM1000000013YQY` | LÍQUIDO DE FRENOS > SUSTITUCIÓN (201703): llenado; purga FR→FL→TR→TD; opuestas de dentro hacia fuera; tapón 8,0 (flotantes) / 20 N·m (opuestas); fugas; nivel. | Sí |
| `RM1000000011CIP` | LÍQUIDO DE FRENOS > PURGA: P + freno de estacionamiento (AT); nivel MIN–MAX; no accionar el actuador con aire; purga de cilindro maestro (19 N·m, condicional); purga con GTS (ABS/VSC). | Sí (parte manual) |

**Aclaración de términos del RM:** «latiguillo» en «purgue el latiguillo del freno» es el nombre que da el manual a la purga del circuito; la **tubería rígida** (tubo del freno) no tiene procedimiento ni pares de sustitución en las fuentes capturadas; la **manguera flexible** (goma) sí tiene extracción/instalación con pares.

### 2.5 Ruedas, neumáticos, cubos y TPWS

| Tema | Contenido resumido | ¿Aplica? |
|---|---|---|
| `RM1000000011CFA` | NEUMÁTICO Y RUEDA > INSPECCIÓN: presiones en frío (tabla); descentramiento de ruedas (acero/aluminio); rotación de neumáticos (ilustración `C224078`) con tuercas a 120 N·m; equilibrado residual ≤ 10,0 g; enlaces a la inspección de cubos. | Sí |
| `RM1000000011BSL` | NEUMÁTICO Y RUEDA > DATOS DE SERVICIO: presiones, descentramiento máximo, falta máxima de equilibrado 10,0 g. | Sí |
| `RM1000000011BPF` | PREPARACIÓN > NEUMÁTICOS Y RUEDAS > EQUIPAMIENTO: manómetro, indicador de cuadrante con base magnética, equilibrador de ruedas, llave dinamométrica. | Sí |
| `RM1000000011BTR` | MANTENIMIENTO > CHASIS: incluye la rotación de neumáticos. | Sí (contexto) |
| `RM1000000011IEQ` | NEUMÁTICO Y RUEDA > LOCALIZACIÓN DE AVERÍAS. | Referencia |
| `RM1000000011CBU` | CUBO DEL EJE DELANTERO > INSPECCIÓN EN EL VEHÍCULO: holgura máxima del cojinete 0,05 mm; descentramiento máximo del cubo 0,05 mm; rueda 120 N·m. | Sí (dentro de la vertical delantera) |
| `RM1000000011CC3` | CUBO DEL EJE TRASERO > INSPECCIÓN EN EL VEHÍCULO: 0,05 / 0,05 mm. | Sí (dentro de la vertical trasera) |
| `RM1000000011CE8`, `11CES`, `11CEP` | SISTEMA DE AVISO DE PRESIÓN DE NEUMÁTICOS (TPWS): válvula/transmisor; registro de ID con GTS; inicialización tras ajustar presión con interruptor de reinicio (GTS para confirmar). | Condicional fuera de alcance (GTS) |

### 2.6 Otros temas y fuentes de apoyo

- `RM1000000014D0L`, `14D0K`, `14D0Q`, `14D21`, `11BPM`, `11BPN`, `11BSO`: datos de servicio y preparación delanteros (detalle en `4.1`).
- TSB `CP-0020T-0215` (BL-TSB, PDF, 16/02/2015) «Chirrido del freno delantero», GT86 ZN6: pastilla normal en lugar de alta fricción; piezas `SU003-04324` → `SU003-04678`; sustituir ambos lados; sin cambio en producción. Aplicabilidad a la unidad 2019 pendiente (H-9): solo candidato de identificación.
- Otros TSB de frenos/neumáticos en el índice de S-019 **sin PDF capturado** (metadatos, no usables): `CP-0007T-0113`, `CP-0009T-0112`, `CP-0013T-0709`, `CP-0080T-1113`, `8K3E-650`. No se descargan sin autorización del propietario.
- `BRM-ES` y `EWD-EM2098` no aportan a esta vertical; `SDS-ES` (2012/03–2017/03) es referencia no aplicable por periodo.

## 3. Estructura de procedimientos aprobada por Mavis y plan del borrador

Mavis, como responsable de plan e integración, **aprueba la recomendación del Archivista de cuatro verticales** (menos mezcla de trabajo con líquido y sin líquido, más verificable) en lugar de un único procedimiento encadenado:

| id | Título | Abre circuito / purga | Temas base |
|---|---|---|---|
| `brake.front_pads_and_discs` (ya reservado en `pack.yaml`) | Sustitución de pastillas y discos de freno delanteros (pinzas opuestas / Brembo), con inspección de espesores, descentramiento y cubo | Sí / purga 4 ruedas | `13XHK`, `13XHL`, `13XHN`, `13XHP`, `11CBU`, `13YQY`, `11CIP`, `11CIR`, `14FFU` |
| `brake.rear_pads_and_discs` (nuevo) | Sustitución de pastillas y discos de freno traseros (pinzas opuestas / Brembo), con inspección del tambor y ajuste del freno de estacionamiento, y purga | Sí / purga 4 ruedas | `13YOG`, `13YOH`, `13YOJ`, `13YOL`, `11CC3`, `11CJU`, `11CJL`, `13YQY`, `11CIP`, `11CIR`, `14FFU` |
| `wheels.tire_inspection_and_rotation` (nuevo) | Inspección de neumáticos y llantas, presiones, rotación e inspección de mangueras/conductos y freno de estacionamiento (sin abrir circuito) | No | `11CFA`, `11BSL`, `11BPF`, `11BTR`, `14FFU`, `11CIN`, `11CIL`, `11CJL` |
| `brake.hose_replacement` (nuevo, opcional) | Sustitución de mangueras flexibles de freno (delantera n.° 1 / trasera) con purga | Sí / purga 4 ruedas | `11CJA`/`11CJB`/`11CJ9`, `11CJJ`/`11CJK`/`11CJI`, `14D0K`, `14D94`, `13YQY`, `11CIP`, `11CIR` |

**Decisiones de Mavis (2026-12-19) sobre los puntos abiertos del dossier:**

- **H-22/H-28 (inspección de cubos y descentramiento):** se incluye dentro de `brake.front_pads_and_discs` y `brake.rear_pads_and_discs` (pinza y disco ya desmontados y purga prevista) y se excluye de `wheels.tire_inspection_and_rotation`. No se autoriza como inferencia la separación de la pinza delantera «colgándola» sin desconectar la manguera (no documentada; en la trasera sí existe vía documentada `13YNH`).
- **H-23/H-4/H-32 («añadir líquido» y umbrales):** se modelan como pasos `inspect`/`verify` con spec textual (nivel MIN–MAX) y sin `measurement` numérico; no se usa `fill` con volumen inventado ni tolerancias inventadas. Si en el futuro se quiere medición con rango, ADR de esquema.
- **H-2 (líquido):** una sola spec `brakes.fluid_spec` con la lectura de S-012 (DOT 3 o DOT 4, verificado) anotando que el RM solo cita DOT 3; promovida a `verified` por el dictamen de 2026-12-19.
- **H-7:** resuelto con `13YOL`/`13YQY`/`14D94` (purga FR→FL→TR→TD; opuestas de dentro hacia fuera; tapón 20 N·m en los cuatro).
- **TSB/OM (H-25, H-27):** `CP-0020T-0215` queda como referencia de identificación; no se capturan ahora más TSB ni el OM18092S (no está en la biblioteca del workspace; no hay efectos externos no autorizados). La profundidad mínima de dibujo de neumático no se modela.
- **TPWS (H-26):** solo aviso textual; inicialización con interruptor y registro con GTS fuera de alcance.
- **Freno de estacionamiento:** se modelan inspección (`11CJU`), ajuste (`11CJL`) y la holgura del ajuste al instalar el disco (`13YOH`/`13YOL`); la sustitución de zapatas con SST queda fuera del borrador (condicional, sin piezas OEM).
- **H-29 (tubo rígido):** inspección sí (`14FFU`); sustitución no modelable con las fuentes capturadas.

### 3.1 `brake.front_pads_and_discs` · pasos candidatos (lado izquierdo; espejo derecho)

El tema de extracción de la pinza opuesta no ofrece un procedimiento aislado de solo pastillas: el orden del manual es rueda → drenar líquido → extraer pastillas → desconectar manguera → extraer cilindro + soporte → extraer disco; la instalación repite el camino inverso con juntas y perno de unión nuevos, líquido, purga, fugas y nivel.

| # | Paso (acción del manual) | Tipo de acción / herramienta | Precondiciones y gates | Efecto / estado |
|---|---|---|---|---|
| 0 | Preparar vehículo (sin carga, superficie llana, freno de estacionamiento, palanca en P [6AT], motor apagado, calzos). | `verify` | — | Seis estados auxiliares `vehicle.*` (reutilizar los verificados) |
| 1 | Elevar y apoyar con gato y soportes en las posiciones verificadas. | `place_tool` | Seis auxiliares | `vehicle.supported_on_jack_stands = true` (protegido; `@spec(lift.support_points.jack_stand_locations_rm2098)`) |
| 2 | Extraer rueda delantera. | `remove` | Estado protegido | `brakes.front_wheel_removed` (par final de rueda 120 N·m) |
| 3 | Drenar líquido de frenos (sin cantidad en el manual). | `drain` | Estado protegido | `brakes.fluid_drained` |
| 4 | Extraer pastillas: 2 clips de pasador; punzón de clavo de 3 mm y martillo para 2 pasadores deslizantes y placa de soporte; 2 pastillas; calces antichirrido n.° 1 y n.° 2 de cada pastilla. | `remove` | Estado protegido; líquido drenado | `brakes.front_pads_removed` (sin par especificado) |
| 5 | Desconectar manguera flexible delantera n.° 1 (perno de unión y 2 juntas; se instalan nuevos). | `remove` | Estado protegido | `brakes.front_hose_disconnected` |
| 6 | Extraer conjunto del cilindro y soporte (2 pernos). | `remove` | Estado protegido | `brakes.front_caliper_removed` |
| 7 | Extraer disco (marcar correspondencia disco–cubo si se reutiliza). | `remove` | Estado protegido | `brakes.front_disc_removed` |
| 8 | Inspección: cilindro/pistón; espesor de forro (estándar 8,9 mm; mínimo 1,2 mm); espesor de disco con micrómetro (estándar 30,0 mm; mínimo 28,0 mm); descentramiento con indicador de cuadrante y base magnética en el amortiguador (máx. 0,075 mm a 10 mm del borde exterior); antes, holgura del cojinete y descentramiento del cubo (máx. 0,05 mm cada uno) y disco apretado con las 5 tuercas de cubo a 120 N·m. | `inspect` (regla, micrómetro, indicador de cuadrante + base magnética) | Disco en el cubo; 5 tuercas a 120 N·m | `brakes.front_inspected` (sin `measurement` numérico) |
| 9 | Instalar disco: alinear marcas si se reutiliza; si es nuevo, montar y medir descentramiento; apretar provisionalmente las tuercas de cubo. | `install` | Inspección | `brakes.front_disc_installed` |
| 10 | Instalar cilindro + soporte (2 pernos): a mano hasta que no giren y luego a 120 N·m; perno superior con llave de tuercas de unión de 17 mm: 111,6 N·m con llave de unión de 30 mm + dinamométrica de 400 mm (fórmula de `11BNG`). | `install` + `torque` (llave dinamométrica; SST `09017-1C130`) | Disco instalado; estado protegido | `brakes.front_caliper_installed`, `brakes.front_caliper_torqued` |
| 11 | Instalar pastillas y accesorios: grasa para frenos de disco en pastilla y calce n.° 1; calce n.° 2 con la flecha hacia abajo; placa de soporte n.° 1, 2 pasadores deslizantes y 2 clips en el conjunto del cilindro. | `install` / `lubricate` | Cilindro apretado | `brakes.front_pads_installed`, `brakes.front_shims_installed` (sin par especificado) |
| 12 | Conectar manguera flexible n.° 1 con 2 juntas nuevas y perno de unión nuevo; par 26 N·m. | `install` + `torque` (llave dinamométrica; llave de unión de 10 mm / SST `09017-1C100`) | Pastillas y cilindro instalados | `brakes.front_hose_connected`, `brakes.front_hose_torqued` |
| 13 | Añadir líquido de frenos manteniendo el nivel entre MIN y MAX (sin capacidad publicada). | `verify` / `inspect` con `@spec(brakes.fluid_level_limits)` (no `fill` sin volumen) | Manguera conectada | `brakes.fluid_filled` |
| 14 | Purgar el latiguillo: tubo de vinilo al tapón; pisar el pedal varias veces y, con el pedal pisado, aflojar el tapón; apretar y soltar cuando no salga líquido; repetir hasta que no haya aire y salga líquido nuevo; tapón a 20 N·m (opuestas, `@spec(brakes.bleed_screw_torque_opposed)`); orden FR→FL→TR→TD; opuestas de dentro hacia fuera; P + freno de estacionamiento antes. | `inspect` / `verify` + `torque` (tubo de vinilo, llave) | Estado protegido; freno de estacionamiento y P | `brakes.brake_line_bled`, `brakes.bleed_screws_torqued` |
| 15 | Comprobar fugas de líquido y nivel MIN–MAX (si está bajo, buscar fugas y revisar pastillas; rellenar a MAX tras reparar). | `verify` / `inspect` | Purga realizada | `brakes.leaks_checked`, `brakes.fluid_level_checked` |
| 16 | Colocar rueda delantera: par 120 N·m (`wheels.nut_torque` ya verificado; RM corrobora). | `install` + `torque` (llave dinamométrica) | Fugas y nivel correctos | `brakes.front_wheel_installed`, `brakes.front_wheel_torqued` |
| 17 | Repetir 2–16 en el otro lado (unrollado; sin bucles en v0.2). | — | — | Estados de lado derecho |
| 18 | Bajar el vehículo y retirar los soportes (`lower_vehicle`, mismos `support_points`). | `lower_vehicle` | Ruedas instaladas y apretadas | `vehicle.supported_on_jack_stands = false` |
| 19 | Verificación final: ruedas apretadas, fugas comprobadas, nivel comprobado (opcional futuro: altura de pedal 150 mm AT, juego 0,5–2,7 mm, reserva > 55 mm a 490 N). | `verify` | Vehículo en el suelo | Estados finales |

**Avisos de seguridad declarados por el manual:** elevación (OM18092S p. 394 y RM `11BNH`; ya modelados en la vertical de aceite); líquido: P + freno de estacionamiento antes de sustituir/purgar (AT), nivel entre MIN y MAX, lavar la pintura inmediatamente si cae líquido, no accionar el actuador del freno con aire en el sistema; durante la purga manual sí se pisa el pedal (el «no pisar el pedal» solo aplica a la comprobación VSC tras la purga del actuador con GTS, fuera de la vertical); precauciones de `11CIL`; en la inspección, la base magnética no se acerca al cubo ni al sensor de velocidad (va en el amortiguador); juntas nuevas y perno de unión nuevo; flecha del calce n.° 2 hacia abajo.

### 3.2 `brake.rear_pads_and_discs` · pasos candidatos (lado izquierdo; espejo derecho)

| # | Paso (acción del manual) | Tipo de acción / herramienta | Precondiciones y gates | Efecto / estado |
|---|---|---|---|---|
| 0 | Preparar vehículo (mismos seis auxiliares). | `verify` | — | Seis estados auxiliares `vehicle.*` |
| 1 | Elevar y apoyar con gato y soportes (`@spec(lift.support_points.jack_stand_locations_rm2098)`). | `place_tool` | Seis auxiliares | `vehicle.supported_on_jack_stands = true` (protegido) |
| 2 | Extraer rueda trasera izquierda. | `remove` | Estado protegido | `brakes.rear_wheel_removed_left` |
| 3 | Drenar líquido de frenos (sin cantidad). | `drain` | Estado protegido | `brakes.fluid_drained` |
| 4 | Extraer kit de pastillas: 2 clips; punzón de clavo de 3 mm + martillo para 2 pasadores deslizantes; placa de soporte; pastillas (empujar el pistón con una llave). | `remove` (punzón de 3 mm, martillo) | Estado protegido; líquido drenado | `brakes.rear_pads_removed_left` |
| 5 | Desconectar manguera flexible trasera izquierda (perno de unión + 2 juntas). | `remove` | Estado protegido | `brakes.rear_hose_disconnected_left` |
| 6 | Extraer conjunto del cilindro trasero izquierdo (2 pernos). | `remove` | Estado protegido | `brakes.rear_caliper_removed_left` |
| 7 | Extraer tapón del orificio de ajuste de la zapata. | `remove` | Estado protegido | `brakes.pb_plug_removed_left` |
| 8 | Extraer disco trasero (marcas disco–cubo si se reutiliza; liberar freno de estacionamiento; si cuesta, destornillador en el orificio para contraer el ajuste). | `remove` | Estado protegido; freno de estacionamiento liberado | `brakes.rear_disc_removed_left` |
| 9 | Inspección: corrosión/rayaduras del cilindro y pistón; forro 9,0/1,2 mm; disco 20,0/18,0 mm (micrómetro); descentramiento 0,07 mm a 10 mm del borde con 5 tuercas a 120 N·m; cubo 0,05/0,05 mm; tambor/zapatas 190/191 mm y 3,5/1,5 mm + prueba de tiza. | `inspect` (regla, micrómetro, indicador de cuadrante + base magnética, medidor de tambor, tiza) | Disco en el cubo; 5 tuercas a 120 N·m; `tool_required` | `brakes.rear_inspected_left`, `brakes.pb_inspected_left` (sin `measurement` numérico) |
| 10 | Instalar disco (marcas si se reutiliza; si es nuevo, medir descentramiento; tuercas de cubo provisionales). | `install` | Inspección | `brakes.rear_disc_installed_left` |
| 11 | Ajustar el freno de estacionamiento: expandir el ajuste hasta bloquear y retornar 10 muescas; comprobar que no roza. | `inspect` / `verify` | Disco instalado | `brakes.pb_adjusted_left` |
| 12 | Instalar tapón del orificio de ajuste. | `install` | Ajuste hecho | `brakes.pb_plug_installed_left` |
| 13 | Instalar conjunto del cilindro trasero (2 pernos, 73 N·m). | `install` + `torque` (`@spec(brakes.rear_caliper_to_carrier_torque)`) | Disco y ajuste | `brakes.rear_caliper_installed_left`, `brakes.rear_caliper_torqued_left` |
| 14 | Instalar kit de pastillas: grasa para frenos de disco en pastilla y calce n.° 1; calce n.° 1 con la flecha hacia arriba; placa, 2 pasadores y 2 clips. | `install` / `lubricate` | Cilindro apretado | `brakes.rear_pads_installed_left` |
| 15 | Conectar manguera con 2 juntas nuevas y perno de unión nuevo (26 N·m). | `install` + `torque` (`@spec(brakes.rear_hose_union_bolt_torque)`) | Pastillas instaladas | `brakes.rear_hose_connected_left`, `brakes.rear_hose_torqued_left` |
| 16 | Añadir líquido manteniendo el nivel entre MIN y MAX (sin capacidad; H-23). | `verify` / `inspect` (`@spec(brakes.fluid_level_limits)`; no `fill`) | Manguera conectada | `brakes.fluid_filled` |
| 17 | Purgar: orden FR→FL→TR→TD; opuestas de dentro hacia fuera; P + freno de estacionamiento aplicado; tubo de vinilo; pisar el pedal varias veces y con el pedal pisado abrir el tapón; cerrar cuando no salga líquido; repetir; tapón 20 N·m; nivel MIN–MAX. | `inspect` / `verify` + `torque` (`@spec(brakes.bleed_screw_torque_opposed)`) | Estado protegido; P y freno de estacionamiento; `safety_gate` | `brakes.brake_line_bled`, `brakes.bleed_screw_torqued` |
| 18 | Comprobar fugas y nivel (MIN–MAX). | `verify` | Purga hecha | `brakes.leaks_checked`, `brakes.fluid_level_checked` |
| 19 | Colocar rueda trasera izquierda (120 N·m). | `install` + `torque` (`@spec(wheels.nut_torque)` verified) | Fugas y nivel correctos | `brakes.rear_wheel_installed_left`, `brakes.rear_wheel_torqued_left` |
| 20 | Repetir 2–19 en la derecha (unrollado; sin bucles en v0.2). | — | — | Estados `*_right` |
| 21 | Bajar vehículo y retirar soportes (`lower_vehicle`, mismos `support_points`). | `lower_vehicle` | Ruedas instaladas y apretadas | `vehicle.supported_on_jack_stands = false` |
| 22 | Comprobación final: recorrido de palanca 7–8 muescas a 200 N; indicador de advertencia al primer clic; ruedas apretadas, fugas y nivel comprobados. | `verify` | Vehículo en el suelo | `final_checks` |

**Avisos del manual:** P + freno de estacionamiento antes de sustituir/purgar (AT); nivel MIN–MAX; no accionar el actuador con aire; lavar la pintura si cae líquido; no reutilizar clips/abrazaderas; mangueras sin aceite/grasa; base magnética lejos del cubo/cojinete y del sensor de velocidad; flecha del calce trasero n.° 1 **hacia arriba**; 5 tuercas de cubo 120 N·m para medir descentramiento; «no pisar el pedal» solo aplica a la comprobación VSC con GTS (`11CIP`), fuera de la vertical; la reparación de la pinza (aire comprimido, grasa de glicol, sellos nuevos) queda fuera de alcance (`13YOI`/`13YOK`). Errata detectada en `13YOL`: en el paso del disco dice «Instale el nuevo disco delantero en el cubo del eje» (H-19): se lee «trasero».

### 3.3 `wheels.tire_inspection_and_rotation` · pasos candidatos (sin abrir circuito)

| # | Paso | Acción / herramienta | Precondiciones | Efecto |
|---|---|---|---|---|
| 0 | Preparar vehículo (seis auxiliares). | `verify` | — | Seis `vehicle.*` |
| 1 | Elevar y apoyar (mismos puntos; solo si se levantan ruedas). | `place_tool` `@spec(lift…)` | Seis auxiliares | `vehicle.supported_on_jack_stands = true` (protegido) |
| 2 | Comprobar presión en frío de las 4 ruedas (215/45R17 87W: 240 kPa delante y detrás; reutilizar `wheels.tire_pressure_cold`) y desgaste. | `inspect` / `verify` (manómetro) | Estado protegido | `wheels.pressures_checked`, `wheels.tires_inspected` |
| 3 | Comprobar descentramiento de ruedas con indicador (aluminio 1,0 mm; acero: conflicto H-18; sin `measurement` numérico). | `inspect` (indicador + base magnética) | Rueda montada | `wheels.runout_checked` |
| 4 | (Opcional/condicional) Equilibrado fuera del coche; residual ≤ 10,0 g. | `inspect` (equilibrador de ruedas; fuera de la app si no hay modelo) | — | `wheels.balance_checked` |
| 5 | Rotación de las 4 ruedas según la ilustración `C224078` (patrón cruzado en X, lectura de la figura: inferencia a contrastar; H-33); tras rotar, tuercas a 120 N·m. | `install`/`remove` + `torque` (`@spec(wheels.nut_torque)`) | Ruedas en el cubo | `wheels.rotated`, `wheels.nuts_torqued` |
| 6 | Inspeccionar mangueras flexibles y conductos (`14FFU`: luz, espejo, ruedas giradas a tope; daños, desgaste, deformación, grietas, pliegues, corrosión, fugas, torsiones; abrazaderas firmes; lejos de aristas, piezas móviles o escape; tubos por el centro de los ojales). | `inspect` (`@spec(brakes.hose_inspection_criteria)`) | Estado protegido | `brakes.hoses_pipes_inspected` |
| 7 | Comprobar freno de estacionamiento: recorrido de palanca 7–8 muescas a 200 N; cables sin deformar ni agarrotar; indicador al primer clic. | `inspect` / `verify` | Estado protegido (rueda trasera desmontada si se requiere acceso, opcional) | `brakes.pb_lever_checked` |
| 8 | Bajar vehículo. | `lower_vehicle` | Ruedas apretadas | `vehicle.supported_on_jack_stands = false` |
| 9 | Comprobación final: presiones, tuercas apretadas, TPWS sin aviso tras inicialización (aviso; GTS fuera de alcance). | `verify` | Suelo | `final_checks` |

No incluye holgura/descentramiento de cubo (H-28: va en las verticales de frenos) ni equilibrado dentro del coche. Aviso TPWS: inicialización con interruptor de reinicio tras ajustar la presión; registro con GTS solo si se sustituyen válvulas/transmisores o ECU/receptor (fuera de alcance).

### 3.4 `brake.hose_replacement` · pasos candidatos (manguera delantera n.° 1 / trasera izquierda; espejo derecha)

0 preparar vehículo; 1 elevar y apoyar; 2 extraer rueda; 3 drenar líquido; 4 soltar: perno de fijación (amortiguador delantero o soporte trasero, 33 N·m), perno de unión + 2 juntas, sujetar con llave y soltar el tubo con SST `09017-1C100` (10 mm) retirando el clip; 5 instalar manguera nueva con **clip nuevo**; conectar tubo con llave de tuercas de unión (15 N·m, con fórmula de par `11BNG`); fijar al soporte/amortiguador (33 N·m); conexión al cilindro con 2 juntas nuevas y perno de unión nuevo (26 N·m); 6 añadir líquido (nivel MIN–MAX); 7 purgar (orden FR→FL→TR→TD y 20 N·m); 8 fugas; 9 nivel; 10 rueda 120 N·m; 11 repetir el otro lado; 12 bajar; 13 comprobación final. Avisos: no doblar/dañar el tubo; evitar suciedad; sin torsiones; mangueras exentas de aceite/grasa; sin interferencias; no reutilizar clips ni abrazaderas de plástico. Herramientas: llave, SST `09017-1C100`, llave dinamométrica.

### 3.5 No modelable en v0.2 (debe declararse)

- Ramas y bucles: «si el forro/disco < mínimo sustituir», «repetir hasta que no salgan burbujas», «repetir en los otros lados», «si el disco no sale, usar destornillador» → se unrollan los lados y las instrucciones van en `hints`/texto.
- Umbrales máximos/mínimos sin tolerancia para `measurement` (H-4/H-32): pasos `inspect`/`verify` con specs textuales; no usar `measurement` numérico ni inventar tolerancias.
- `fill` de líquido de frenos sin capacidad (H-23).
- Par de la tuerca de ajuste del freno de estacionamiento (H-24): sin par; no inventar.
- GTS: purga del actuador (ABS/VSC), comprobación VSC, registro/confirmación TPWS (`11CIP`, `11CES`, `11CEP`).
- Sustitución de tubería rígida (latiguillo) y de bridas/abrazaderas de plástico: sin procedimiento ni piezas capturadas (H-29).
- Equilibrado de ruedas (equilibrador), montaje/desmontaje de neumáticos y válvulas TPWS: fuera de las acciones disponibles; solo inspección/aviso.
- Elección de perno tipo A/B (solo flotantes, no aplica a la unidad) y fórmula de par: la fórmula es metodología (spec textual).
- Alinear marcas disco–cubo: decisión del técnico; modelar como `install` con nota.

## 4. Tabla de verdad candidata de specs

Convención: prefijos `brakes.*` / `brakes.rear_*` / `wheels.*`; **S** = seguridad/medición/par/secuencia; **I** = identificación/contexto. Todas las filas nuevas quedaron en **`unverified` (candidato)** hasta el dictamen de 2026-12-19, que promovió 76 a `verified`, dejó 7 en `unverified` y pasó 1 a `quarantine` (ver §8 y `docs/reviews/2026-12-19-dictamen-specs-nuevas-segunda-vertical-gt86.md`); variante `201703–` salvo indicación. Se reutilizan `wheels.nut_torque` y `wheels.tire_pressure_cold` (verified, S-012).

### 4.1 Frenos delanteros (pinzas opuestas)

| id propuesto | Valor | Unidad | Localización | Tipo |
|---|---|---|---|---|
| `brakes.front_pad_thickness_standard` | 8,9 | mm | `13XHN` (inspección del forro); `14D0L` (datos de servicio, opuestas) | S |
| `brakes.front_pad_thickness_min` | 1,2 | mm | `13XHN`; `14D0L` | S |
| `brakes.front_disc_thickness_standard` | 30,0 | mm | `13XHN`; `14D0L` | S |
| `brakes.front_disc_thickness_min` | 28,0 | mm | `13XHN`; `14D0L` | S |
| `brakes.front_disc_runout_max` | 0,075 (a 10 mm del borde exterior) | mm | `13XHN`; `14D0L` | S |
| `brakes.front_hub_bearing_clearance_max` | 0,05 | mm | `11CBU` | S |
| `brakes.front_hub_runout_max` | 0,05 | mm | `11CBU` | S |
| `brakes.front_caliper_to_knuckle_torque` | 120 (1224 kgf·cm, 89 ft·lbf) | N·m | `13XHP`; `14D0K` (fila rotulada «trasero», H-1) | S |
| `brakes.front_caliper_to_knuckle_torque_union_wrench` | 111,6 (1138 kgf·cm, 82 ft·lbf) con llave de unión de 17 mm y dinamométrica de 400 mm | N·m | `13XHP`; `14D0K` | S |
| `brakes.front_hose_union_bolt_torque` | 26 (265 kgf·cm, 19 ft·lbf) | N·m | `13XHP`; `14D0K`; `11CJ9` | S |
| `brakes.front_hose_to_brake_tube_torque` | 15 (155 kgf·cm, 11 ft·lbf) | N·m | `11CJ9`; `14D0K` (solo si se sustituye la manguera) | S (cond.) |
| `brakes.front_hose_to_damper_torque` | 33 (337 kgf·cm, 24 ft·lbf) | N·m | `11CJ9`; `14D0K` (solo si se sustituye la manguera) | S (cond.) |
| `brakes.bleed_screw_torque_opposed` (compartida del./tras.) | 20 (204 kgf·cm, 15 ft·lbf) | N·m | `13YQY`; `14D0Q`; `14D94` | S |
| `brakes.bleed_screw_torque_floating` | 8,0 (82 kgf·cm, 6 ft·lbf) | N·m | `13YQY`; `14D0Q`; `14D94` | S (ref. no aplicable) |
| `brakes.brake_line_bleed_order` | Delantero derecho → Delantero izquierdo → Trasero izquierdo → Trasero derecho; en opuestas, de dentro hacia fuera | secuencia | `13YQY` | S |
| `brakes.master_cylinder_tube_torque` | 19 (194 kgf·cm, 14 ft·lbf) | N·m | `11CIP`; `14D0Q` (condicional, purga de cilindro maestro) | S (cond.) |
| `brakes.service_fluid_precondition` | Palanca en P + freno de estacionamiento aplicado (AT) antes de sustituir/purgar; nivel MIN–MAX durante la purga; no accionar el actuador con aire | condición | `13YQY`; `11CIP` | S |
| `brakes.fluid_spec` | RM: SAE J1703 o FMVSS N.° 116 DOT 3; OM18092S p. 561 (S-012): DOT 3 o DOT 4 (SAE J1703/J1704) | texto | `11CIR`; `13YQY`; `11BPN`; S-012 p. 561 | S / consumible |
| `brakes.fluid_level_limits` | Nivel entre líneas MIN y MAX; si está bajo, buscar fugas e inspeccionar pastillas; rellenar a MAX tras reparar (sin volumen) | nivel | `11CIR` | S |
| `brakes.front_pad_shim_orientation` | Calces antichirrido n.° 1 y n.° 2 en cada pastilla; el n.° 2 con la flecha hacia abajo | texto | `13XHP`; `13XHL` | I / procedimiento |
| `brakes.front_pad_grease` | Grasa para frenos de disco en la pastilla y el calce antichirrido n.° 1 (sin marca ni cantidad) | texto | `13XHP` | I / procedimiento |
| `brakes.front_pedal_height_at` | 150 (AT; 145 en MT) | mm | `11BSO` | S (opcional) |
| `brakes.front_pedal_free_play` | 0,5 a 2,7 | mm | `11BSO` | S (opcional) |
| `brakes.front_pedal_reserve_distance` | Superior a 55 a 490 N | mm | `11BSO` | S (opcional) |
| `brakes.vacuum_pump_vacuum_min` | Más de 93 al ralentí | kPa | `11BSO` | S (referencia) |

### 4.2 Frenos traseros (pinzas opuestas)

| id propuesto | Valor | Unidad | Localización | Tipo |
|---|---|---|---|---|
| `brakes.rear_pad_thickness_standard` | 9,0 (0,354 in.) | mm | `13YOJ`; `14D93` tabla 2 | S |
| `brakes.rear_pad_thickness_min` | 1,2 (0,0472 in.) | mm | `13YOJ`; `14D93` | S |
| `brakes.rear_disc_thickness_standard` | 20,0 (0,787 in.) | mm | `13YOJ`; `14D93` | S |
| `brakes.rear_disc_thickness_min` | 18,0 (0,709 in.) | mm | `13YOJ`; `14D93` | S |
| `brakes.rear_disc_runout_max` | 0,07 (0,0028 in.) a 10 mm del borde exterior, con disco apretado con 5 tuercas a 120 N·m | mm | `13YOJ`; `14D93` | S |
| `brakes.rear_hub_bearing_clearance_max` | 0,05 (0,00196 in.) | mm | `11CC3` | S |
| `brakes.rear_hub_runout_max` | 0,05 (0,00196 in.) | mm | `11CC3` | S |
| `brakes.rear_caliper_to_carrier_torque` | 73 (744 kgf·cm, 54 ft·lbf), 2 pernos | N·m | `13YOL`; `14D94`; `13YNK` | S |
| `brakes.rear_hose_union_bolt_torque` | 26 (265 kgf·cm, 19 ft·lbf) con 2 juntas y perno de unión nuevos | N·m | `13YOL`; `14D94` | S |
| `brakes.rear_hose_to_bracket_torque` | 33 (337 kgf·cm, 24 ft·lbf) | N·m | `11CJI`; `14D94` | S (cond.) |
| `brakes.rear_hose_to_brake_tube_torque` | 15 (155 kgf·cm, 11 ft·lbf), con llave de tuercas de unión y fórmula de par | N·m | `11CJI`; `14D94` | S (cond.) |
| `brakes.rear_floating_bracket_bolt_torque` | 66 (tipo A, 14 mm) / 110 (tipo B, 17 mm) | N·m | `14D94`; `13YNK` (flotantes; referencia) | S (ref.) |
| `brakes.rear_floating_caliper_to_bracket_torque` | 26 | N·m | `14D94` (flotantes; referencia) | S (ref.) |
| `brakes.rear_pad_shim_orientation` | Calce antichirrido trasero n.° 1 con la flecha **hacia arriba** (el delantero n.° 2 va hacia abajo) | texto | `13YOL` | I / procedimiento |
| `brakes.rear_pad_grease` | Grasa para frenos de disco en pastilla y calce antichirrido n.° 1 | texto | `13YOL` | I / procedimiento |
| `brakes.rear_cylinder_condition_check` | Comprobar corrosión o rayaduras en cilindro y pistón (sin valor numérico de diámetro) | texto | `13YOJ` | S (cualitativa) |
| `brakes.rear_caliper_bolt_new` | `13YNK` dice «2 pernos nuevos» solo en pinzas flotantes; en opuestas: «con los 2 pernos» (sin «nuevos») | texto | `13YNK` | I (matiz) |

### 4.3 Freno de estacionamiento en el disco trasero (tambor)

| id propuesto | Valor | Unidad | Localización | Tipo |
|---|---|---|---|---|
| `brakes.pb_type` | Tambor dentro del disco trasero | texto | NCF `NM1000000013U40` descripción | I |
| `brakes.pb_lever_travel` | 7 a 8 muescas a 200 N (20 kgf, 45,0 lbf) | muescas/carga | `11CJL`; `13YNK` | S |
| `brakes.pb_adjuster_return_notches` | Expandir hasta bloquear el disco y retornar 10 muescas | muescas | `11CJL`; `13YNK` | S |
| `brakes.pb_drum_inner_diameter_standard` | 190 (7,48 in.) | mm | `11CJU` | S |
| `brakes.pb_drum_inner_diameter_max` | 191 (7,52 in.); si se supera, sustituir el disco trasero | mm | `11CJU` | S |
| `brakes.pb_shoe_lining_standard` | 3,5 (0,1378 in.) | mm | `11CJU` | S |
| `brakes.pb_shoe_lining_min` | 1,5 (0,0591 in.) | mm | `11CJU` | S |
| `brakes.pb_shoes_replace_both_sides` | Sustituir siempre ambas zapatas (izq. y der.) en la misma operación si desgaste desigual considerable | texto | `11CJU` | S |
| `brakes.pb_shoe_contact_test` | Marca de tiza en la superficie interna del disco, deslizar la zapata y comprobar el ajuste; limpiar la tiza | texto | `11CJU` | S |
| `brakes.pb_warning_lamp` | El indicador de advertencia se ilumina al primer clic de la palanca | texto | `11CJL` | S |
| `brakes.pb_adjuster_nut_torque` | Sin par especificado («con una llave o herramienta similar apriete la tuerca de ajuste») | — | `11CJL` | Hueco H-24 |
| `brakes.pb_shoe_new_washer` | Arandela nueva de la zapata al montar | texto | `13YNK` | I |
| `brakes.pb_shoe_sst` | SST `09921-00011` (muelles de tensión) y `09718-00011` (muelle de retención) | ids | `13YNH`; `13YNK` | I |
| `brakes.pb_adjuster_screw_direction` | El sentido del juego de tornillos de ajuste difiere izq./der. | texto | `13YNK` | S |

### 4.4 Mangueras flexibles y conductos

| id propuesto | Valor | Unidad | Localización | Tipo |
|---|---|---|---|---|
| `brakes.hose_new_consumables` | Clip nuevo; 2 juntas nuevas y perno de unión nuevo por conexión a pinza; no reutilizar clips ni abrazaderas de plástico | texto | `11CJ9`; `11CJI`; `11CIN`; `11CIL` | S |
| `brakes.hose_installation_cautions` | Sujetar con llave y usar llave de tuercas de unión sin deformar el tubo; no doblar/dañar el tubo; evitar suciedad; sin torsiones ni retorceduras; mangueras exentas de aceite/grasa; sin interferencias; tubo por el centro de los ojales; girar ligeramente la manguera si no coincide con la ranura del soporte | texto | `11CJB`; `11CJ9`; `11CJK`; `11CJI`; `11CIN` | S |
| `brakes.hose_union_nut_wrench_formula` | `T' = (L2/(L1+L2)) × T` (fórmula de par con herramienta adicional, `11BNG`) | fórmula | `11CJ9`; `11CJI`; `11BNG` | S (método) |
| `brakes.hose_inspection_criteria` | Inspección de mantenimiento con espejo, buena luz y ruedas giradas a tope (delanteras): daños, desgaste, deformación, grietas, pliegues, corrosión, fugas, torsiones; abrazaderas firmes; sin fugas en conexiones; lejos de aristas, piezas móviles o escape; tubos por el centro de los ojales | texto | `14FFU` | S |
| `brakes.rigid_pipe_replacement` | Sin procedimiento, pares ni piezas en las fuentes capturadas (solo precauciones y diagrama `11CIO`) | — | `11CIN`; `11CIO` | Hueco H-29 |
| `brakes.hose_sst_10mm` | SST `09017-1C100`, llave de tuercas de unión de 10 mm | id | `14D21`; `11BPO` | I |

### 4.5 Ruedas y neumáticos

| id propuesto | Valor | Unidad | Localización | Tipo |
|---|---|---|---|---|
| `wheels.tire_pressure_cold` (ya verificado, S-012 p. 562; RM corrobora) | 240 (2,4; 35) para 215/45R17 87W delante y detrás | kPa | `11CFA`; `11BSL` | S |
| `wheels.tire_pressure_table` | 205/55R16 91V: 240/240; 215/45R17 87W: 240/240; T135/80D16 101M: 420/420 | kPa | `11CFA`; `11BSL` | S (la fila 215 ya está verificada; las otras, referencia) |
| `wheels.runout_max_aluminum` | 1,0 (0,0394 in.) vertical y lateral | mm | `11CFA`; `11BSL` | S |
| `wheels.runout_max_steel` | **Conflicto**: 2,0 (0,0787 in.) en `11CFA` frente a 1,5 (0,0591 in.) en `11BSL` (H-18; no aplica: llanta de aluminio S-013) | mm | `11CFA`; `11BSL` | S (no usada) |
| `wheels.balance_max_residual` | 10,0 (0,0220 lb) o menos | g | `11CFA`; `11BSL` | S |
| `wheels.rotation_maintenance` | Operación de mantenimiento («REALICE LA ROTACIÓN DE LOS NEUMÁTICOS», `11BTR`) según ilustración `C224078`; par 120 N·m | texto/figura | `11BTR`; `11CFA` | S |
| `wheels.rotation_pattern` | Lectura de la figura `C224078`: patrón cruzado en X (delanteros al trasero del lado opuesto; traseros al delantero del mismo lado). El texto no describe el patrón: **inferencia a contrastar** (H-33) | texto | `11CFA` ilustración `C224078` | I (inferencia) |
| `wheels.nut_torque` (ya verificado, S-012 p. 562) | 120 (1224 kgf·cm, 89 ft·lbf), en las cuatro ruedas | N·m | `11CFA`; `11CJL`; `13YOL`; `13XHP`; `11CBU`; `11CC3`; `14D0K`; `14D94` | S |
| `wheels.hub_front_clearance_max` / `_runout_max` | 0,05 / 0,05 | mm | `11CBU` | S |
| `wheels.hub_rear_clearance_max` / `_runout_max` | 0,05 / 0,05 | mm | `11CC3` | S |
| `wheels.equipment` | Manómetro, indicador de cuadrante con base magnética, equilibrador de ruedas, llave dinamométrica | lista | `11BPF` | I (herramienta) |
| `wheels.tpws_notes` | Válvula/transmisor: no dañar con el talón; bajar el transmisor al desmontar; ojal, arandela y tuerca nuevos; registrar los ID con GTS si se sustituye válvula/transmisor o ECU/receptor; inicialización tras ajustar la presión con el interruptor de reinicio (GTS para confirmar); tapa especificada | texto | `11CE8`; `11CES`; `11CEP` | S (condicional, GTS) |

### 4.6 Identificación (NCF y TSB; candidatos ADR-0014)

| id propuesto | Valor | Localización | Tipo |
|---|---|---|---|
| `brakes.front_caliper_type` | OPZ (BREMBO), cilindro de rueda 40,0 mm × 4 | NCF `NM1000000013U3Z` | I |
| `brakes.front_disc_dimensions` | 326,0 mm × 30,0 mm, ventilado de 17" | NCF `NM1000000013U3Z` | I |
| `brakes.front_pad_friction_material` | JURID636; 75 cm² | NCF `NM1000000013U3Z` | I |
| `brakes.rear_caliper_type` | OPZ (BREMBO), 17", cilindro 40,0 mm × 2 | NCF `NM1000000013U40` | I |
| `brakes.rear_disc_dimensions` | 316,0 × 20,0 mm, 17" (coincide con estándar 20,0 / mínimo 18,0 de `13YOJ`/`14D93`) | NCF `NM1000000013U40` | I |
| `brakes.rear_pad_friction_material` | JURID636; 32 cm² | NCF `NM1000000013U40` | I |
| `brakes.front_pad_part_number` | `SU003-04678` (actual) / `SU003-04324` (anterior) | TSB `CP-0020T-0215` p. 2 (solo delantero; aplicabilidad a la unidad pendiente) | I (aproximación) |
| `brakes.caliper_seal_grease` | Grasa de glicol a base de jabón de litio (solo reparación de pinza) | `13XHO` | I (referencia) |
| `brakes.front_caliper_bolt_tool` | SST `09017-1C130` (llave de tuercas de unión de 17 mm) y `09017-1C100` (10 mm) | `13XHP`; `14D21` | I (herramienta) |
| `brakes.front_equipment` | Cinta de vinilo, regla, indicador de cuadrante con base magnética, micrómetro, llave dinamométrica, placa de madera | `11BPM` | I (herramienta) |

**Piezas sin número de pieza en las fuentes capturadas (hueco EPC):** discos, pinzas, mangueras, clips, juntas, perno de unión, pastillas traseras y zapatas del freno de estacionamiento.

## 5. Huecos, discrepancias y riesgos

| # | Hueco / riesgo | Qué hacer |
|---|---|---|
| H-1 | La tabla `14D0K` (bajo FRENOS DELANTEROS) rotula «Conjunto del cilindro del freno de disco **trasero** x Pivote de la dirección (para pinzas opuestas)» la fila de 120 / 111,6 N·m. | El tema `13XHP` da 120 N·m a los 2 pernos y el cálculo de 111,6 N·m con llave de 17 mm; registrar la discrepancia y que el dictamen confirme la lectura «delantero». |
| H-2 | Líquido DOT 3 (RM) frente a DOT 3/DOT 4 (OM18092S p. 561, S-012). | Decidido: una spec `brakes.fluid_spec` con la lectura de S-012 anotando que el RM solo cita DOT 3; dictamen. |
| H-3 | Sin capacidad de líquido de frenos (RM `11BPN` y OM ponen «—»). | Spec textual de nivel MIN–MAX; no inventar capacidad. |
| H-4 | Umbrales de mínimo o máximo sin tolerancia v0.2: el check `measurement` exige tolerancia y un check sin tolerancia bloquea. | Decidido: modelar como `inspect`/`verify` con spec textual (sin `measurement` numérico). |
| H-5 | Sin ramas ni bucles en v0.2. | Unrollar lados; instrucciones de repetición en `hints`/texto; purga con GTS fuera de alcance. |
| H-6 | El RM de opuestas no tiene procedimiento «solo pastillas». | Alcance = pastillas + disco (+ manguera con perno y juntas nuevos) según `13XHL`/`13XHP`; inspección sin abrir circuito solo la de ruedas/neumáticos y mangueras. |
| H-7 | La purga recorre las cuatro ruedas y los traseros también son Brembo. | **Resuelto** con `13YOL`/`13YQY`/`14D94`: FR→FL→TR→TD, de dentro hacia fuera, tapón 20 N·m en los cuatro. |
| H-8 | Números de pieza: solo el TSB de 2015 aporta pastillas delanteras; no hay discos, pinzas, mangueras, perno, juntas ni pastillas traseras. | No prometer compra de piezas oficial; aproximación ADR-0014 solo si el dictamen lo admite y con aviso «Aprox.»; confirmar con EPC por VIN en local. |
| H-9 | Aplicabilidad del TSB `CP-0020T-0215` (2015, sin cambio en producción) a la unidad 2019. | Dejar como referencia/consulta; no convertir en spec funcional sin dictamen y confirmación por VIN. |
| H-10 | Relación entre el TSB («alta fricción» → normal) y la NCF 201703 (JURID636) no establecida. | No asumir; pregunta abierta para dictamen/EPC. |
| H-11 | Ilustraciones `C378335E01`, `C378336E01`, `C224078` y detalles de montaje: no se copian. | Citar los ids de figura sin reproducirlas; el SVG 2D del borrador es obra original propia con licencia registrada. |
| H-12 | Regla de variante por fechas y equipamiento inferida de metadatos; sin confirmación por VIN. | Repetir la reserva en cada spec (mismo criterio que la vertical de aceite). |
| H-13 | Perfil de unidad incompleto (acabado/equipamiento exacto no registrado; S-013 confirma Brembo). | Mantener la reserva; confirmar con ficha/foto de la pinza o código de equipamiento si aparece. |
| H-14 | Purga del actuador con GTS y comprobación VSC/ABS (`11CIP`): exige GTS y motor arrancado. | Fuera de alcance; aviso condicional en pistas. |
| H-15 | «No pisar el pedal» solo aplica a la comprobación VSC tras la purga del actuador (`11CIP`); durante la purga manual sí se pisa el pedal. | Ubicar el aviso solo en la comprobación VSC fuera de la vertical básica. |
| H-16 | Metrología y herramientas: micrómetro, indicador de cuadrante con base magnética, regla, punzón de clavo de 3 mm, martillo, SST `09017-1C130`/`09017-1C100`, medidor de tambor, tiza, equilibrador, manómetro. | Declararlas en `tools.yaml` y exigirlas con `tool_required` donde aplique. |
| H-17 | La app de escritorio elige el primer procedimiento ejecutable del manifiesto (`defaultProcedureId()` en `apps/desktop/public/app.js`) y el visor 3D/2D actual es el del vano motor (aceite). | Mientras los procedimientos sean `draft`/no ejecutables no cambia la app; al habilitarlos hará falta selector de procedimiento, esquema 2D propio y/o vista coherente (`workshop-ux-3d`). |
| H-18 | `11CFA` da descentramiento máx. de rueda de acero 2,0 mm; `11BSL` 1,5 mm (aluminio 1,0 mm en ambos). No aplica a la unidad (llanta de aluminio, S-013). | Registrar la discrepancia; no usar la fila de acero. |
| H-19 | `13YOL` dice «Instale el nuevo disco **delantero** en el cubo del eje» en el paso del disco trasero: errata evidente. | Anotar errata; leer «trasero»; dictamen. |
| H-20 | `14D0Q` imprime tuerca del cubo 120 N·m (86 ft·lbf) frente a 89 ft·lbf en el resto; `11CJI` imprime la rueda trasera 120 N·m (88 ft·lbf) frente a 89. | Erratas de conversión; prevalece N·m (120) y 89 ft·lbf. |
| H-21 | `14D94` no etiqueta por tipo de pinza las filas «soporte de la pinza × soporte del eje trasero» (66/110) y «conjunto del cilindro × soporte de la pinza» (26); por analogía con `14D0K` y `13YNK` (opuestas usan 73) serían de pinzas flotantes. | Marcar como inferencia; no usar en la unidad; pedir dictamen. |
| H-22 | Enlaces internos incoherentes: `11CBU` enlaza a pinzas flotantes; `11CC3` enlaza a extracción/instalación de flotantes y al desmontaje del freno de estacionamiento; la vía para separar la pinza delantera opuesta sin abrir circuito no está documentada (la extracción `13XHL` desconecta la manguera; en la trasera sí hay vía `13YNH` de colgar la pinza). | Para la unidad usar `13XHL`/`13XHP` (delantero), `13YOH`/`13YOL` (trasero), `13YNH`/`13YNK` (freno de estacionamiento). Decidido: inspección de cubos dentro de las verticales de frenos; no inferir la separación de la pinza delantera sin desconectar. |
| H-23 | El RM no publica capacidad de líquido de frenos; la acción `fill` del compilador exige `parameters.volume: @spec(...)`. | Decidido: modelar «añadir líquido» como `verify`/`inspect` con spec textual de nivel; no usar `fill` con volumen inventado. |
| H-24 | No hay par para la tuerca de ajuste del freno de estacionamiento (`11CJL`); sí 73 N·m para la pinza y 120 N·m para la rueda. | Dejar sin spec de par; no inventar. |
| H-25 | No hay profundidad mínima de dibujo de neumático en `11CFA`; el OM no está en la biblioteca del workspace para comprobarlo ahora. | Hueco: no modelar umbral de dibujo; pedir página del OM si se quiere cerrar. |
| H-26 | La rotación gira los neumáticos; la unidad tiene TPWS y el RM exige inicialización tras ajustar presiones (GTS para confirmar) y registro solo al sustituir válvulas/transmisor o ECU/receptor. | Modelar la rotación con aviso de TPWS; inicialización/registro con GTS fuera de la vertical. |
| H-27 | El índice de S-019 tiene más TSB de frenos/neumáticos sin PDF capturado (`CP-0007T-0113`, `CP-0009T-0112`, `CP-0013T-0709`, `CP-0080T-1113`, `8K3E-650`). | No usables; nueva descarga solo con autorización del propietario. |
| H-28 | `11CFA` incluye enlaces a la inspección de cubos delantero/trasero, que exige desmontar pinza y disco. | Decidido: la inspección de cubos va dentro de las verticales de frenos y se excluye de la de ruedas/neumáticos. |
| H-29 | No hay par ni procedimiento para el tubo rígido (latiguillo) independiente de la manguera; solo la tuerca de unión a 15 N·m en la instalación de la manguera. | La sustitución de tubería rígida no es modelable; la inspección sí (`14FFU`). |
| H-30 | El RM de ruedas/neumáticos no tiene tema propio de extracción/instalación de rueda (es paso de otros procedimientos); el par 120 N·m está corroborado por 7 temas. | Modelar rueda con `torque` y `wheels.nut_torque` (ya verificado). |
| H-31 | `13YOI`/`13YOK` (revisión de pinza trasera) y `13XHM`/`13XHO` (delantera) requieren aire comprimido y grasa de glicol. | Fuera de alcance (solo si se repara la pinza). |
| H-32 | Tolerancia de mediciones: los umbrales «máximo/mínimo» no traen tolerancia para el check `measurement` v0.2 (H-4). | Reafirmado para todas las mediciones nuevas (0,05; 0,07; 9,0/1,2; 20,0/18,0; 1,0; 10,0 g; 190/191; 3,5/1,5): modelado textual. |
| H-33 | El texto de `11CFA` no describe el patrón de rotación; solo la ilustración `C224078` lo muestra (lectura del Archivista: cruzado en X). | Registrar como inferencia de la figura; contrastar con el OM o con una revisión visual humana antes de usarlo en un paso; no declararlo verificado. |

## 6. Plan del borrador en el pack (Archivista) y verificación

1. **Fuente acotada nueva S-021** en `sources.yaml` (patrón S-020): RM2098-ES · temas revisados de frenos delanteros y traseros, freno de estacionamiento, mangueras/conductos, ruedas/neumáticos, cubos y mantenimiento (lista de ids), `review_level: full_text`, uso personal no redistribuible, `applies_to_unit: true` con la reserva de variante; la publicación completa sigue en S-014. La NCF (S-015) y el TSB (S-019) solo para candidatos de identificación.
2. **Specs nuevas todas `unverified`** (`4.1–`4.6); sin `measurement` numérico; `brakes.fluid_spec` única; sin números OEM inventados (`SU003-04678`/`SU003-04324` solo si se registran como aproximación de identificación con reserva).
3. **Estados nuevos** prefijo `brakes.*`/`wheels.*` (booleanos, `initial: false`), reutilizando los siete auxiliares `vehicle.*` y el protegido `vehicle.supported_on_jack_stands`; lados izquierdo/derecho unrollados; estados compartidos de líquido/purga/fugas/nivel.
4. **Herramientas nuevas** en `tools/tools.yaml`: SST `09017-1C100` (10 mm) y `09017-1C130` (17 mm), punzón de 3 mm, martillo, regla, micrómetro, indicador de cuadrante con base magnética, manómetro de neumáticos, equilibrador de ruedas, medidor de tambor, tiza, tubo de vinilo, cable, SST de zapatas (`09921-00011`, `09718-00011`, solo si se usan); reutilizar llave dinamométrica, gato, soportes, calzos y EPI; no especificar el tamaño del vaso de rueda (no consta en el RM).
5. **Piezas** en `parts/parts.yaml` (pastillas y discos delanteros/traseros, manguera delantera n.° 1 y trasera, perno de unión, juntas, clip, calces n.° 2 delantero y n.° 1 trasero, placa, pasadores, clips de pasador; zapatas/arandela/tornillos de ajuste solo si se usan; sin OEM) y **consumibles** en `consumables/consumables.yaml` (líquido de frenos, grasa para frenos de disco, grasa de glicol de jabón de litio solo referencia, tiza, cable si se modela como consumible).
6. **Procedimientos `draft` / `executable: false`** en `pack.yaml`: `brake.front_pads_and_discs` (ya reservado, pasa de `planned` a `draft` con `document` propio), `brake.rear_pads_and_discs`, `wheels.tire_inspection_and_rotation` y `brake.hose_replacement`; riesgo `high` en los tres de frenos con EPI, gates de seguridad y `final_checks`; `maint.oil_and_filter` y todo lo existente intactos; actualizar `brakes_note`/`open_blockers` sin borrar reservas vigentes.
7. **Binding 2D del borrador:** el esquema v0.2 exige `visual_bindings.schematic_2d` en cada paso (`E-SCHEMA`/`E-VISUAL-2D` si falta o si el `node_id` no existe en el SVG). Como el SVG de aceite no es de frenos, el borrador necesita un SVG original propio en `assets/` (p. ej. `assets/gt86-brakes-2d.svg`, esquema propio mínimo del rincón de rueda/freno con nodos para rueda, cubo, disco, pinza, pastillas, manguera y freno de estacionamiento), registrado en `assets/licenses.yaml` como obra original del proyecto, uso interno/local, licencia de publicación pendiente de decisión del usuario; será revisado/refinado por `workshop-ux-3d` para el visor cuando la vertical pase a ejecutable.
8. **Verificación exigible (Mavis como tester):** cada valor con `source_id`, tema y sección; dictamen de las specs y del procedimiento; `npm run validate:packs` (avisos de borrador `E-SPEC-UNVERIFIED` esperados y documentados, 0 errores), `npm test` en verde (actualizar `EXPECTED_PACKS` en `packages/sim-core/test/real-packs-cases.test.ts` si cambia `pack_hash`), sesión de los procedimientos en borrador no ejecutable o en memoria si aplica, `replay` determinista e informe en `docs/reviews/` con PASS/FAIL/PARTIAL y huecos residuales.

## 7. Verificación de Mavis (tester) del 2026-12-19

Contraste propio y de solo lectura en los HTML de `biblioteca-privada/GT86/RM2098-ES/topics/` (script temporal fuera del repositorio; sin modificar el pack):

**Eje delantero (contrastado previamente):**

- `rm1000000013xhn.html`: «Grosor estándar 8,9 mm (0,350 in.)», «Grosor mínimo 1,2 mm (0,0472 in.)», «Grosor estándar 30,0 mm (1,18 in.)», «Grosor mínimo 28,0 mm (1,10 in.)», «Descentramiento máximo del disco 0,075 mm (0,0030 in.)», «Apriete el disco con las 5 tuercas. 120 N·m».
- `rm1000000013xhp.html`: 120 N·m (1224 kgf·cm, 89 ft·lbf) para los 2 pernos del cilindro; 111,6 N·m (1138 kgf·cm, 82 ft·lbf) con llave de unión de 17 mm y dinamométrica de 400 mm; 26 N·m (265 kgf·cm, 19 ft·lbf) para el perno de unión de la manguera; calce n.° 2 con la flecha hacia abajo; grasa para frenos de disco.
- `rm1000000013xhl.html`: orden del procedimiento (rueda, drenar líquido, pastillas, manguera, cilindro + soporte, disco); punzón de clavo de 3 mm y martillo; clips, pasadores, calces n.° 1 y n.° 2.
- `rm1000000013yqy.html`: «Para las pinzas opuestas 20 N·m (204 kgf·cm, 15 ft·lbf)»; «Para las pinzas flotantes 8,0 N·m»; orden «Delantero derecho → Delantero izquierdo → Trasero izquierdo → Trasero derecho»; en opuestas de dentro hacia fuera; palanca en P y freno de estacionamiento (AT); líquido SAE J1703 o FMVSS n.° 116 DOT 3.
- `rm1000000014d0l.html`: tabla de pinzas opuestas con 8,9/1,2 mm, 30,0/28,0 mm y 0,075 mm.
- `rm1000000014d0k.html`: tuerca del cubo 120; pinzas opuestas 120 / 111,6; manguera 26, 15 y 33 N·m; confirmada la fila rotulada «Conjunto del cilindro del freno de disco trasero x Pivote de la dirección (para pinzas opuestas)» en la sección de frenos delanteros (H-1).
- `rm1000000014d0q.html`: tapón de purga 8,0 (flotantes) / 20 N·m (opuestas); cilindro maestro × tubo 19; tuerca de cubo 120.
- `rm1000000014d21.html`: SST `09017-1C100` (10 mm) y `09017-1C130` (17 mm).
- `rm1000000011cir.html` y `rm1000000011bpn.html`: DOT 3; líneas MIN y MAX; capacidad «—».
- `rm1000000011cbu.html`: holgura máxima del cojinete del cubo 0,05 mm; rueda 120 N·m.
- `nm1000000013u3z.html` (NCF): columna «Disco ventilado de 17 inch (BREMBO)» con pinza «OPZ (BREMBO)», cilindro de rueda 40,0 mm × 4.

**Eje trasero, freno de estacionamiento, mangueras, ruedas/neumáticos (contrastado el 2026-12-19 ~16:45 CET):**

- `rm1000000013yoj.html`: «Grosor estándar 9,0 mm (0,354 in.)», «Grosor mínimo 1,2 mm (0,0472 in.)»; «Grosor estándar 20,0 mm (0,787 in.)», «Grosor mínimo 18,0 mm (0,709 in.)»; «Descentramiento máximo del disco 0,07 mm (0,0028 in.)»; comprobar juego axial del cojinete y descentramiento del cubo.
- `rm1000000013yol.html`: cilindro trasero izquierdo con 2 pernos, 73 N·m (744 kgf·cm, 54 ft·lbf); manguera con 2 juntas nuevas y perno de unión nuevo, 26 N·m (265 kgf·cm, 19 ft·lbf); calce antichirrido trasero n.° 1 con la flecha hacia arriba; grasa para frenos de disco en pastilla y calce n.° 1.
- `rm1000000011cji.html` (manguera trasera): soporte trasero 33 N·m (337 kgf·cm, 24 ft·lbf); tubo del freno con llave de tuercas de unión 15 N·m (155 kgf·cm, 11 ft·lbf); cilindro con 2 juntas nuevas y perno nuevo 26 N·m; clip nuevo; no doblar ni dañar el tubo.
- `rm1000000011cj9.html` (manguera delantera): amortiguador delantero 33 N·m; tubo 15 N·m; cilindro 26 N·m; clip nuevo.
- `rm1000000011cfa.html`: tabla de presiones (215/45R17 87W: 240 [2.4, 35] kPa delante y detrás); descentramiento máximo: acero 2,00 mm, aluminio 1,0 mm (vertical y lateral); desequilibrio después del ajuste 10,0 g (0,0220 lb) o menos; rotación de los neumáticos con ilustración (tabla 2).
- `rm1000000011bsl.html`: descentramiento máximo: acero **1,5 mm** (frente a 2,0 mm de `11CFA`; H-18); aluminio 1,0 mm; falta máxima de equilibrado 10,0 g (0,0220 lb); presiones 240/240 para 215/45R17 87W.
- `rm1000000011cju.html`: diámetro interior estándar 190 mm (7,48 in.), máximo 191 mm (7,52 in.); grosor de forro estándar 3,5 mm (0,1378 in.), mínimo 1,5 mm (0,0591 in.).
- `rm1000000011cjl.html`: recorrido de palanca 7 a 8 muescas a 200 N (20 kgf, 45,0 lbf); retorno de 10 muescas; tuerca de ajuste con «una llave o herramienta similar» (sin par).
- `rm1000000013ynk.html`: pinza trasera izquierda con los 2 pernos, 73 N·m (744 kgf·cm, 54 ft·lbf); retorno de 10 muescas; arandela ondulada y arandela de la zapata al montar.
- `rm1000000011cc3.html`: holgura máxima 0,05 mm (0,00196 in.); descentramiento máximo 0,05 mm (0,00196 in.).
- `rm1000000013yqy.html`: tapón de purga 8,0 N·m (flotantes) / 20 N·m (opuestas).
- `nm1000000013u40.html` (NCF): columna de 17" con rotor 316,0 × 20,0 mm (12,441 in. × 0,787 in.), pinza OPZ (BREMBO), cilindro de rueda 40,0 mm × 2, pastilla JURID636 32 cm² (4,96 in.²); las columnas de 15" (286,0 × 10,0 mm) y 16" (290,0 × 18,0 mm) son referencia.

**Resultado del contraste:** coinciden todos los valores críticos comprobados. Las discrepancias H-1, H-18, H-19, H-20 y H-21 quedan documentadas; H-33 (patrón de rotación) es lectura de figura sin confirmar. El dictamen de las specs nuevas se emitió el 2026-12-19 (§8); el dictamen/revisión de los 4 procedimientos sigue pendiente y el pack conserva `maint.oil_and_filter` como único procedimiento ejecutable.

## 8. Dictamen de las specs nuevas (2026-12-19)

Mavis (tester) emitió el dictamen de contenido de las 84 specs nuevas en `docs/reviews/2026-12-19-dictamen-specs-nuevas-segunda-vertical-gt86.md`: **76 pasan a `verified`, 7 siguen `unverified` y 1 pasa a `quarantine`** (el pack queda en 109 specs: 95 `verified`, 12 `unverified`, 1 `quarantine`, 1 `deprecated`). Resueltos H-1 (errata de rótulo de `14D0K`; prevalece `13XHP`), H-2 (DOT 3/DOT 4; spec única), H-18 (`wheels.runout_max_steel` a `quarantine`), H-19 (errata de `13YOL`) y H-21 (filas de pinzas flotantes 66/110 y 26 N·m); siguen abiertos H-33 (`wheels.rotation_pattern`), H-24 (`brakes.pb_adjuster_nut_torque`), H-29 (`brakes.rigid_pipe_replacement`), H-9/H-10 (`brakes.front_pad_part_number`, aproximación ADR-0014 no promovida), H-12/H-13 (reserva de variante) y H-17 (revisión visual y licencia del SVG). S-015 pasa a `applies_to_unit: true` solo para NM1000000013U3Z y NM1000000013U40; S-019 queda intacta. Aplicado por el Archivista en el pack (`pack_hash 9ffd428fb4f891200bba5b074bd1dcb359c6ebb06b14b5e933ba23fb2ef34e3f`, 0 errores / 3 avisos `E-SPEC-UNVERIFIED`: `brakes.pb_adjuster_nut_torque` en `brake.rear_pads_and_discs` ×2 y `wheels.rotation_pattern` en `wheels.tire_inspection_and_rotation`); los 4 procedimientos siguen `draft`/`executable: false`. Verificación de Mavis (tester): `npm run validate:packs` 0/0 BRZ y 0 errores / 3 avisos GT86; `npm test` 494/494; `npm run test:ui` 91/91.
