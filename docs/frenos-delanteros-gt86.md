# Frenos delanteros del GT86 · investigación de fuentes y tabla de verdad candidata

> **Ampliación de alcance (2026-12-19, ~16:10 CET):** por orden del propietario («Deberían ir también las traseras, tanto ruedas, neumáticos como frenos así como conductos, latiguillos, etc»), la segunda vertical cubrirá también el eje trasero (frenos Brembo traseros según S-013), las ruedas y neumáticos de ambos ejes y los conductos/latiguillos de freno. Este documento recoge por ahora la investigación del eje delantero; la investigación ampliada está en curso y se integrará aquí antes de redactar el borrador en el pack.

> **Estado (2026-12-19, ~16:25 CET):** investigación de fuentes completada por el Archivista (`gt86-archivist`) sobre la biblioteca privada local `biblioteca-privada/GT86/` (RM2098-ES, NCF-ES, SDS-ES, BL-TSB) y contrastada por Mavis en los temas HTML. Los valores son **candidatos `unverified`** hasta dictamen de verificación; no se ha modificado el pack (GT86 sigue `validated`/`executable: true` con `maint.oil_and_filter`, `pack_hash db9c7a3a…4a28`). Segunda vertical del pack `toyota-gt86-zn6` (ticket GT-173, `docs/08-backlog-mvp.md`). Uso interno de simulación; no es guía de taller real. La biblioteca Toyota no se publica ni se redistribuye: aquí solo hay resúmenes propios con localización, sin texto literal extenso ni ilustraciones.

## 1. Variante aplicable y criterio

- **Unidad:** Toyota GT86 ZN6 europeo, España, 2019 (producción 2019-01-09, sin VIN en el repositorio), 6AT, FA20, con **frenos Brembo delanteros y traseros** confirmados por la ficha Toyota TechDoc de la unidad (S-013).
- **Criterio de variante (mismo que la vertical de aceite):** se elige la variante cuyos metadatos `term-date-from`/`term-date-to` del tema HTML cubren la fecha de producción (límite 2019-03), con la regla inferida de los metadatos —no documentada en el manual— y sin confirmación oficial por VIN (reserva P2-1/P3 ya aceptada).
- **Matiz propio de frenos:** la diferenciación principal es de **equipamiento**, no solo de fecha. Los temas «para pinzas opuestas» declaran `term-date-from 201703` sin fin; los «para las pinzas flotantes», `201203–` sin fin. La NCF `NM1000000013U3Z` identifica **17 pulgadas (BREMBO) → pinza OPZ (BREMBO), 4 cilindros de 40,0 mm, disco ventilado 326,0 × 30,0 mm, pastilla JURID636 (75 cm²)**; las de 15" y 16" son Hitachi CL28VD/CL25VD. Los temas «pinzas opuestas» describen 4 pistones/sellos/fundas y disco estándar 30,0 mm / mínimo 28,0 mm, coherente con la columna Brembo.
- **Conclusión:** «para pinzas opuestas» = frenos Brembo de la unidad (aplicable). «Para las pinzas flotantes» = referencia, **no aplicable**. El dato de prensa del Reino Unido «294 mm» (S-004) corresponde al disco flotante de 16": no se usa. Sin equivalencia BRZ↔GT86.

## 2. Mapa de temas aplicables (RM2098-ES y apoyo)

Ruta: `biblioteca-privada/GT86/RM2098-ES/topics/<id en minúsculas>.html` (el archivo es el id en minúsculas + `.html`).

| Tema | Contenido resumido | Variante | ¿Aplica? |
|---|---|---|---|
| `RM1000000013XHK` | FRENO DELANTERO (para pinzas opuestas) > COMPONENTES: solo ilustraciones (`C378335E01`, `C378336E01`), sin texto técnico. | 201703– | Sí |
| `RM1000000013XHL` | EXTRACCIÓN: rueda; drenar líquido; pastillas (clips, pasadores, calces); desconectar manguera; cilindro + soporte; disco (marcas de correspondencia). | 201703– | Sí |
| `RM1000000013XHM` | DESMONTAJE de la pinza (4 fundas, 4 pistones con aire comprimido, 4 sellos, 2 tapones de purga). | 201703– | Solo si se repara la pinza |
| `RM1000000013XHN` | INSPECCIÓN: cilindro/pistón; espesor de forro de pastilla; espesor de disco; descentramiento de disco; apriete del disco con 5 tuercas. | 201703– | Sí |
| `RM1000000013XHO` | MONTAJE de la pinza (sellos, fundas, pistones nuevos con grasa de glicol de jabón de litio). | 201703– | Solo si se repara la pinza |
| `RM1000000013XHP` | INSTALACIÓN: disco; cilindro + soporte (par); pastillas, calces, placa, pasadores y clips; manguera (par); líquido; purga; fugas; nivel; rueda (par). | 201703– | Sí |
| `RM1000000011CJ5`…`11CJ8`, `11CJ4`, `11CJ3` | FRENO DELANTERO (para las pinzas flotantes): espejo del bloque anterior. | 201203– | No (referencia) |
| `RM1000000011CJA`, `11CJB`, `11CJ9` | MANGUERA FLEXIBLE DEL FRENTE: desconexión/conexión; pares 15 / 33 / 26 N·m; clip, 2 juntas y perno de unión nuevos. | 201203– | Condicional (solo si se sustituye la manguera) |
| `RM1000000011CIR` | LÍQUIDO DE FRENOS > INSPECCIÓN EN EL VEHÍCULO: nivel entre MIN y MAX; si está bajo, buscar fugas e inspeccionar pastillas; líquido DOT 3. | 201203– | Sí |
| `RM1000000013YQY` | LÍQUIDO DE FRENOS > SUSTITUCIÓN (201703): llenado; purga en orden FR→FL→TR→TD; opuestas de dentro hacia fuera; tapón de purga 8,0 N·m (flotantes) / 20 N·m (opuestas); fugas; nivel. | 201703– | Sí |
| `RM1000000011CIP` | LÍQUIDO DE FRENOS > PURGA: notas (P + freno de estacionamiento en AT; nivel MIN–MAX; no accionar el actuador con aire); purga de cilindro maestro (19 N·m, condicional); purga de latiguillo; purga del actuador con GTS (ABS/VSC); fugas; nivel. | 201203– | Sí (parte de purga de latiguillo) |
| `RM1000000011CIL` | SISTEMA DE FRENOS > MEDIDAS DE PRECAUCIÓN: limpieza; imanes y sensores de velocidad; tapar conexiones; no reutilizar clips; mangueras sin aceite ni grasa; líquido y pintura. | 201203– | Sí (precauciones) |
| `RM1000000014D0L` | ESPECIFICACIONES > FRENOS (DELANTEROS) > DATOS DE SERVICIO: tabla de espesores y descentramiento para flotantes y opuestas. | 201703– | Sí |
| `RM1000000014D0K` | ESPECIFICACIONES > FRENOS (DELANTEROS) > PARES DE APRIETE: tuerca de cubo 120; opuestas cilindro×pivote 120 / 111,6 (con llave de unión); manguera 26, 15, 33 N·m. | 201703– | Sí |
| `RM1000000014D0Q` | SISTEMA DE FRENOS (OTROS) > PARES DE APRIETE: tapón de purga 8,0 (flotantes) / 20 N·m (opuestas); cilindro maestro×tubo 19; tuerca de cubo 120; otros. | 201703– | Sí |
| `RM1000000014D21` | PREPARACIÓN > FRENOS (DELANTEROS) > HERRAMIENTAS RECOMENDADAS: SST `09017-1C100` (llave de tuercas de unión de 10 mm) y `09017-1C130` (17 mm). | 201703– | Sí |
| `RM1000000011BPM` | FRENOS (DELANTEROS) > EQUIPAMIENTO: cinta de vinilo, regla, indicador de cuadrante con base magnética, micrómetro, llave dinamométrica, placa de madera. | 201203– | Sí |
| `RM1000000011BPN` | FRENOS (DELANTEROS) > LUBRICANTE: líquido de frenos, capacidad «—», clasificación SAE J1703 o FMVSS N.° 116 DOT3. | 201203– | Sí |
| `RM1000000011BSO` | SISTEMA DE FRENOS (OTROS) > DATOS DE SERVICIO: altura de pedal 150 mm AT (145 MT), juego libre 0,5–2,7 mm, reserva > 55 mm a 490 N, vacío > 93 kPa al ralentí. | 201203– | Sí (referencia) |
| `RM1000000011CBU` | CUBO DEL EJE DELANTERO > INSPECCIÓN EN EL VEHÍCULO: holgura máxima del cojinete 0,05 mm; descentramiento máximo del cubo 0,05 mm; rueda 120 N·m. | 201203– | Sí (enlazado desde `13XHN`) |
| `RM1000000011BNG` | INTRODUCCIÓN > MEDIDAS DE PRECAUCIÓN: fórmula de par con herramienta adicional T' = (L2/(L1+L2)) × T; aviso de sobrepar. | 201203– | Sí (método) |
| `RM1000000014FFU` | MANTENIMIENTO > FRENOS > MANTENIMIENTO GENERAL (201703): inspecciones periódicas; enlaza flotantes y opuestas. | 201703– | Sí (contexto) |
| NCF `NM1000000013U3Z` | NCF-ES > FRENOS (DELANTEROS) > INFORMACIÓN GENERAL: descripción y tabla de los tres frenos delanteros (15"/16"/17" BREMBO). | 201703– | Sí (identificación, candidato `unverified`) |
| TSB `CP-0020T-0215` | BL-TSB (PDF, 16/02/2015) «Chirrido del freno delantero», GT86 ZN6: pastilla normal en lugar de alta fricción; piezas `SU003-04324` → `SU003-04678`; sustituir ambos lados; sin cambio en producción. | 2015 | Referencia; aplicabilidad a la unidad pendiente |

Temas no relevantes para esta vertical: freno trasero, freno de estacionamiento, pedal, cilindro maestro, servofreno, bomba de vacío, ABS/VSC (salvo la purga del actuador con GTS descrita en `11CIP`). `EWD-EM2098` y `BRM-ES` no aportan nada a este procedimiento mecánico. `SDS-ES` (2012/03–2017/03) repite DOT3 y solo corrobora como referencia no aplicable por periodo.

## 3. Procedimiento candidato (`brake.front_pads_and_discs`)

El tema de extracción de la pinza opuesta no ofrece un procedimiento aislado de solo pastillas: el orden del manual es rueda → drenar líquido → extraer pastillas → desconectar manguera → extraer cilindro + soporte → extraer disco; la instalación repite el camino inverso con juntas y perno de unión nuevos, líquido, purga, fugas y nivel. El `pack.yaml` ya reserva el id **`brake.front_pads_and_discs`** («Sustitución de pastillas y discos de freno delanteros», estado `planned`). El RM describe el lado izquierdo e indica repetir en el derecho (mismo procedimiento en ambos lados).

| # | Paso (acción del manual) | Tipo de acción / herramienta | Precondiciones y gates | Efecto / estado |
|---|---|---|---|---|
| 0 | Preparar vehículo (sin carga, superficie llana, freno de estacionamiento, palanca en P [6AT], motor apagado, calzos). | `verify` | — | Seis estados auxiliares `vehicle.*` (reutilizar los ya verificados) |
| 1 | Elevar y apoyar con gato y soportes en las posiciones verificadas. | `place_tool` | Seis auxiliares | `vehicle.supported_on_jack_stands = true` (protegido; `@spec(lift.support_points.jack_stand_locations_rm2098)`) |
| 2 | Extraer rueda delantera. | `remove` | Estado protegido | `brakes.front_wheel_removed` (par final de rueda 120 N·m) |
| 3 | Drenar líquido de frenos (sin cantidad en el manual). | `drain` | Estado protegido | `brakes.fluid_drained` |
| 4 | Extraer pastillas: 2 clips de pasador; punzón de clavo de 3 mm y martillo para 2 pasadores deslizantes y placa de soporte; 2 pastillas; calces antichirrido n.° 1 y n.° 2 de cada pastilla. | `remove` | Estado protegido; líquido drenado | `brakes.front_pads_removed` (sin par especificado) |
| 5 | Desconectar manguera flexible delantera n.° 1 (perno de unión y 2 juntas; se instalan nuevos). | `remove` | Estado protegido | `brakes.front_hose_disconnected` |
| 6 | Extraer conjunto del cilindro y soporte (2 pernos). | `remove` | Estado protegido | `brakes.front_caliper_removed` |
| 7 | Extraer disco (marcar correspondencia disco–cubo si se reutiliza). | `remove` | Estado protegido | `brakes.front_disc_removed` |
| 8 | Inspección: cilindro/pistón; espesor de forro (estándar 8,9 mm; mínimo 1,2 mm); espesor de disco con micrómetro (estándar 30,0 mm; mínimo 28,0 mm); descentramiento con indicador de cuadrante y base magnética en el amortiguador (máx. 0,075 mm a 10 mm del borde exterior); antes, holgura del cojinete y descentramiento del cubo (máx. 0,05 mm cada uno) y disco apretado con las 5 tuercas de cubo a 120 N·m. | `inspect` (regla, micrómetro, indicador de cuadrante + base magnética) | Disco en el cubo; 5 tuercas a 120 N·m | `brakes.front_inspected` (ver §5 sobre mediciones) |
| 9 | Instalar disco: alinear marcas si se reutiliza; si es nuevo, montar y medir descentramiento; apretar provisionalmente las tuercas de cubo. | `install` | Inspección | `brakes.front_disc_installed` |
| 10 | Instalar cilindro + soporte (2 pernos): a mano hasta que no giren y luego a 120 N·m; perno superior con llave de tuercas de unión de 17 mm: 111,6 N·m con llave de unión de 30 mm + dinamométrica de 400 mm (fórmula de `11BNG`). | `install` + `torque` (llave dinamométrica; SST `09017-1C130`) | Disco instalado; estado protegido | `brakes.front_caliper_installed`, `brakes.front_caliper_torqued` |
| 11 | Instalar pastillas y accesorios: grasa para frenos de disco en pastilla y calce n.° 1; calce n.° 2 con la flecha hacia abajo; placa de soporte n.° 1, 2 pasadores deslizantes y 2 clips en el conjunto del cilindro. | `install` / `lubricate` | Cilindro apretado | `brakes.front_pads_installed`, `brakes.front_shims_installed` (sin par especificado) |
| 12 | Conectar manguera flexible n.° 1 con 2 juntas nuevas y perno de unión nuevo; par 26 N·m. | `install` + `torque` (llave dinamométrica; llave de unión de 10 mm / SST `09017-1C100`) | Pastillas y cilindro instalados | `brakes.front_hose_connected`, `brakes.front_hose_torqued` |
| 13 | Añadir líquido de frenos manteniendo el nivel entre MIN y MAX (sin capacidad publicada). | `fill` | Manguera conectada | `brakes.fluid_filled` |
| 14 | Purgar el latiguillo: tubo de vinilo al tapón; pisar el pedal varias veces y, con el pedal pisado, aflojar el tapón; apretar y soltar cuando no salga líquido; repetir hasta que no haya aire y salga líquido nuevo; tapón a 20 N·m (opuestas); orden FR→FL→TR→TD; opuestas de dentro hacia fuera; P + freno de estacionamiento antes. | `inspect` / `verify` (tubo de vinilo, llave) | Estado protegido; freno de estacionamiento y P | `brakes.brake_line_bled`, `brakes.bleed_screws_torqued` |
| 15 | Comprobar fugas de líquido y nivel MIN–MAX (si está bajo, buscar fugas y revisar pastillas; rellenar a MAX tras reparar). | `verify` / `inspect` | Purga realizada | `brakes.leaks_checked`, `brakes.fluid_level_checked` |
| 16 | Colocar rueda delantera: par 120 N·m (`wheels.nut_torque` ya verificado; RM corrobora). | `install` + `torque` (llave dinamométrica) | Fugas y nivel correctos | `brakes.front_wheel_installed`, `brakes.front_wheel_torqued` |
| 17 | Repetir 2–16 en el otro lado. | — | — | — |
| 18 | Bajar el vehículo y retirar los soportes (`lower_vehicle`, mismos `support_points`). | `lower_vehicle` | Ruedas instaladas y apretadas | `vehicle.supported_on_jack_stands = false` |
| 19 | Verificación final: ruedas apretadas, fugas comprobadas, nivel comprobado (opcional futuro: altura de pedal 150 mm AT, juego 0,5–2,7 mm, reserva > 55 mm a 490 N). | `verify` | Vehículo en el suelo | Estados finales |

**Avisos de seguridad declarados por el manual:** elevación (OM18092S p. 394 y RM `11BNH`; ya modelados en la vertical de aceite); líquido: P + freno de estacionamiento antes de sustituir/purgar (AT), nivel entre MIN y MAX, lavar la pintura inmediatamente si cae líquido, no accionar el actuador del freno con aire en el sistema; durante la purga manual sí se pisa el pedal (el «no pisar el pedal» solo aplica a la comprobación VSC tras la purga del actuador con GTS, fuera de la vertical); precauciones de `11CIL`; en la inspección, la base magnética no se acerca al cubo ni al sensor de velocidad (va en el amortiguador); juntas nuevas y perno de unión nuevo; flecha del calce n.° 2 hacia abajo.

## 4. Tabla de verdad candidata de specs

Convención propuesta: prefijo `brakes.`/`brakes.front_`; se reutiliza `wheels.nut_torque` (verified). Tipo «S» = seguridad/medición/par/secuencia; «I» = identificación/contexto. Todas las filas nuevas quedan en **`unverified` (candidato)** hasta dictamen.

### 4.1 Seguridad, medición y pares (pinzas opuestas)

| id propuesto | Valor | Unidad | Localización | Tipo |
|---|---|---|---|---|
| `brakes.front_pad_thickness_standard` | 8,9 | mm | `13XHN` (inspección del forro) y `14D0L` (datos de servicio, pinzas opuestas) | S |
| `brakes.front_pad_thickness_min` | 1,2 | mm | `13XHN`; `14D0L` | S |
| `brakes.front_disc_thickness_standard` | 30,0 | mm | `13XHN`; `14D0L` | S |
| `brakes.front_disc_thickness_min` | 28,0 | mm | `13XHN`; `14D0L` | S |
| `brakes.front_disc_runout_max` | 0,075 (medido a 10 mm del borde exterior) | mm | `13XHN`; `14D0L` | S |
| `brakes.front_hub_bearing_clearance_max` | 0,05 | mm | `11CBU` | S |
| `brakes.front_hub_runout_max` | 0,05 | mm | `11CBU` | S |
| `brakes.front_caliper_to_knuckle_torque` | 120 (1224 kgf·cm, 89 ft·lbf) | N·m | `13XHP`; `14D0K` (fila rotulada «trasero», ver H-1) | S |
| `brakes.front_caliper_to_knuckle_torque_union_wrench` | 111,6 (1138 kgf·cm, 82 ft·lbf) con llave de unión de 17 mm y dinamométrica de 400 mm | N·m | `13XHP`; `14D0K` | S |
| `brakes.front_hose_union_bolt_torque` | 26 (265 kgf·cm, 19 ft·lbf) | N·m | `13XHP`; `14D0K` | S |
| `brakes.front_hose_to_brake_tube_torque` | 15 (155 kgf·cm, 11 ft·lbf) | N·m | `11CJ9`; `14D0K` (solo si se sustituye la manguera) | S (ref.) |
| `brakes.front_hose_to_damper_torque` | 33 (337 kgf·cm, 24 ft·lbf) | N·m | `11CJ9`; `14D0K` (solo si se sustituye la manguera) | S (ref.) |
| `brakes.bleed_screw_torque_opposed` | 20 (204 kgf·cm, 15 ft·lbf) | N·m | `13YQY`; `14D0Q` | S |
| `brakes.bleed_screw_torque_floating` | 8,0 (82 kgf·cm, 6 ft·lbf) | N·m | `13YQY`; `14D0Q`; `11CIQ` | S (referencia no aplicable) |
| `brakes.brake_line_bleed_order` | Delantero derecho → Delantero izquierdo → Trasero izquierdo → Trasero derecho; en opuestas, de dentro hacia fuera | secuencia | `13YQY` | S |
| `brakes.master_cylinder_tube_torque` | 19 (194 kgf·cm, 14 ft·lbf) | N·m | `11CIP`; `14D0Q` (condicional, purga de cilindro maestro) | S (cond.) |
| `brakes.service_fluid_precondition` | Palanca en P + freno de estacionamiento aplicado (AT) antes de sustituir/purgar; nivel MIN–MAX durante la purga; no accionar el actuador con aire | condición | `13YQY`; `11CIP` | S |
| `brakes.fluid_spec` | RM: SAE J1703 o FMVSS N.° 116 DOT 3; OM18092S p. 561: DOT 3 o DOT 4 (SAE J1703/J1704) | texto | `11CIR`; `13YQY`; `11BPN`; S-012 p. 561 (ya verificado para DOT 3/DOT 4) | S / consumible |
| `brakes.fluid_level_limits` | Nivel entre líneas MIN y MAX; si está bajo, buscar fugas e inspeccionar pastillas; rellenar a MAX tras reparar (sin volumen) | nivel | `11CIR` | S |
| `brakes.front_pad_shim_orientation` | Calces antichirrido n.° 1 y n.° 2 en cada pastilla; el n.° 2 con la flecha hacia abajo | texto | `13XHP`; `13XHL` | I / procedimiento |
| `brakes.front_pad_grease` | Grasa para frenos de disco en la pastilla y el calce antichirrido n.° 1 (sin marca ni cantidad) | texto | `13XHP` | I / procedimiento |
| `brakes.front_pedal_height_at` | 150 (AT; 145 en MT) | mm | `11BSO` | S (opcional) |
| `brakes.front_pedal_free_play` | 0,5 a 2,7 | mm | `11BSO` | S (opcional) |
| `brakes.front_pedal_reserve_distance` | Superior a 55 a 490 N | mm | `11BSO` | S (opcional) |
| `brakes.vacuum_pump_vacuum_min` | Más de 93 al ralentí | kPa | `11BSO` | S (referencia) |

### 4.2 Identificación, herramientas y piezas (ADR-0014 / NCF / TSB)

| id propuesto | Valor | Localización | Tipo |
|---|---|---|---|
| `brakes.front_caliper_type` | OPZ (BREMBO), cilindro de rueda 40,0 mm × 4 | NCF `NM1000000013U3Z` (columna 17 inch BREMBO) | I |
| `brakes.front_disc_dimensions` | 326,0 mm × 30,0 mm, ventilado de 17" | NCF `NM1000000013U3Z`; grosor estándar coincide con `13XHN` | I |
| `brakes.front_pad_friction_material` | JURID636; 75 cm² | NCF `NM1000000013U3Z` | I |
| `brakes.front_pad_part_number` | `SU003-04678` (actual), `SU003-04324` (anterior), «CONJUNTO DE PASTILLAS, FRENO DE DISCO, DELANTERO» | TSB `CP-0020T-0215` pág. 2; aplicabilidad a la unidad 2019 pendiente (H-9/H-10) | I (posible aproximación ADR-0014) |
| `brakes.caliper_seal_grease` | Grasa de glicol a base de jabón de litio (solo reparación de pinza) | `13XHO` | I (referencia) |
| `brakes.front_caliper_bolt_tool` | SST `09017-1C130` (llave de tuercas de unión de 17 mm) y `09017-1C100` (10 mm) | `13XHP`; `14D21` | I (herramienta) |
| `brakes.front_equipment` | Cinta de vinilo, regla, indicador de cuadrante con base magnética, micrómetro, llave dinamométrica, placa de madera | `11BPM` | I (herramienta) |

**Piezas sin número de pieza en las fuentes capturadas (huecos):** disco delantero, cilindro/soporte, manguera, perno de unión y juntas.

## 5. Huecos y riesgos

| # | Hueco / riesgo | Qué hacer |
|---|---|---|
| H-1 | La tabla `14D0K` (bajo FRENOS (DELANTEROS)) rotula «Conjunto del cilindro del freno de disco **trasero** x Pivote de la dirección (para pinzas opuestas)» la fila de 120 / 111,6 N·m. | El tema de procedimiento `13XHP` (FRENO DELANTERO, opuestas) da 120 N·m a los 2 pernos y el cálculo de 111,6 N·m con llave de 17 mm; registrar la discrepancia y que el dictamen confirme la lectura «delantero». |
| H-2 | Líquido DOT 3 (RM) frente a DOT 3/DOT 4 (OM18092S p. 561, S-012). | Adoptar la redacción de S-012 (ya verificado) anotando que el RM solo cita DOT 3, o separar dos specs por fuente; dictamen. |
| H-3 | Sin capacidad de líquido de frenos (RM `11BPN` y OM ponen «—»). | Spec textual de nivel MIN–MAX; no inventar capacidad. |
| H-4 | Umbrales de mínimo o máximo sin tolerancia v0.2 (1,2 mm; 28,0 mm; > 55 mm): el check `measurement` exige tolerancia (`symmetric` o `range [min,max]`) y un check sin tolerancia bloquea. | No usar `measurement` numérico sobre estos mínimos: modelarlos como `inspect`/`verify` con la spec textual (o ampliar contrato con ADR si se quisiera medición); decisión de Arquitecto/verificación. |
| H-5 | Sin ramas ni bucles en v0.2 (sustituir si < mínimo; repetir purga; lados L/R; purga de actuador condicional). | Modelar la sustitución directa en ambos lados y la purga como paso único con instrucción de repetición; purga con GTS fuera de alcance. |
| H-6 | El RM de opuestas no tiene procedimiento «solo pastillas»: incluye drenar líquido, desconectar manguera, quitar cilindro y disco. | Alcance = pastillas + disco (+ desconexión/conexión de manguera con perno y juntas nuevos) según `13XHL`/`13XHP`; alternativa futura: vertical separada de inspección (`13XHN` + `11CBU`), sin abrir circuito. |
| H-7 | La purga (`13YQY`) recorre las cuatro ruedas (FR→FL→TR→TD) y los traseros también son Brembo (S-013); los temas traseros no se han revisado. | Incluir la purga con la spec de par del tapón (20 N·m, opuestas) y reserva sobre el detalle trasero, o limitarla al circuito delantero con dictamen. |
| H-8 | Números de pieza: solo el TSB de 2015 aporta pastillas; no hay discos, pinzas, mangueras, perno ni juntas. | No prometer compra de piezas oficial; aproximación ADR-0014 solo si el dictamen lo admite y con aviso «Aprox.»; confirmar con EPC por VIN en local. |
| H-9 | Aplicabilidad del TSB `CP-0020T-0215` (2015, sin cambio en producción) a la unidad 2019: no especifica pinza Brembo ni rango de fechas. | Dejar como referencia/consulta; no convertir en spec funcional sin dictamen y confirmación por VIN. |
| H-10 | Relación entre el TSB («alta fricción» → normal) y la NCF 201703 (JURID636 en 17" Brembo) no establecida. | No asumir; pregunta abierta para dictamen/EPC. |
| H-11 | Ilustraciones `C378335E01`, `C378336E01` y detalles de montaje: no se copian. | Citar los ids de figura sin reproducirlas; si UX quiere esquema 2D propio, es obra original con licencia registrada. |
| H-12 | Regla de variante por fechas y equipamiento inferida de metadatos; sin confirmación por VIN. | Repetir la reserva en cada spec (mismo criterio que la vertical de aceite). |
| H-13 | Perfil de unidad incompleto (acabado/equipamiento exacto no registrado; S-013 confirma Brembo). | Mantener la reserva; confirmar con ficha/foto de la pinza o código de equipamiento si aparece. |
| H-14 | Purga del actuador con GTS y comprobación VSC/ABS (`11CIP`): exige GTS y motor arrancado. | Fuera de alcance; aviso condicional en pistas. |
| H-15 | «No pisar el pedal» solo aplica a la comprobación VSC tras la purga del actuador (`11CIP`); durante la purga manual sí se pisa el pedal. | No poner un aviso global «no pisar el pedal»; ubicarlo solo en la comprobación VSC fuera de la vertical básica. |
| H-16 | Metrología y herramientas: micrómetro, indicador de cuadrante con base magnética, regla, punzón de clavo de 3 mm, martillo, SST `09017-1C130` (17 mm). | Declararlas en `tools.yaml` y exigirlas con `tool_required` donde aplique. |
| H-17 | La app de escritorio elige el primer procedimiento ejecutable del manifiesto (`defaultProcedureId()` en `apps/desktop/public/app.js`) y el visor 3D/2D actual es el del vano motor (aceite). | Mientras el procedimiento sea `draft`/no ejecutable no cambia la app; al habilitarlo hará falta selector de procedimiento, esquema 2D propio y/o vista coherente (trabajo de `workshop-ux-3d`). |

## 6. Propuesta de alcance y plan

1. **Alcance principal:** `brake.front_pads_and_discs` — «Sustitución de pastillas y discos de freno delanteros (pinzas opuestas / Brembo), con inspección de espesores y descentramiento y purga del circuito», según `13XHL`, `13XHN`, `13XHP`, `11CBU`, `13YQY`, `11CIP` y `11CIR`, con los gates de elevación ya verificados y `wheels.nut_torque`. Reutiliza los estados `vehicle.*` auxiliares y el protegido `vehicle.supported_on_jack_stands`.
2. **Rebanada previa posible (2A):** `maint.front_brake_inspection` o variante equivalente — «Inspección de frenos delanteros» según `13XHN` + `11CBU`, sin abrir circuito y sin purga; lineal y corta, permite cerrar antes la cuestión de los mínimos sin tolerancia (H-4). Requiere su propia entrada en `pack.yaml` (la actual `brake.front_pads_and_discs` es la sustitución completa).
3. **Fuente:** crear una fuente acotada nueva en `sources.yaml` (p. ej. S-021, «RM2098-ES · temas de frenos delanteros revisados», con la lista de ids, `review_level: full_text`, uso personal no redistribuible); la NCF `NM1000000013U3Z` y el TSB `CP-0020T-0215` solo para candidatos `unverified` de identificación.
4. **Estados nuevos propuestos (prefijo `brakes.`):** `front_wheel_removed`, `fluid_drained`, `front_pads_removed`, `front_hose_disconnected`, `front_caliper_removed`, `front_disc_removed`, `front_inspected`, `front_disc_installed`, `front_caliper_installed`, `front_caliper_torqued`, `front_pads_installed`, `front_shims_installed`, `front_hose_connected`, `front_hose_torqued`, `fluid_filled`, `brake_line_bled`, `bleed_screws_torqued`, `leaks_checked`, `fluid_level_checked`, `front_wheel_installed`, `front_wheel_torqued` (equivalentes de lado derecho o estados de par «ambos lados»: decisión de autoría).
5. **Gates y checks:** estado protegido en todos los pasos bajo el vehículo; `tool_required` de gato, soportes, calzos, llave dinamométrica, punzón de 3 mm, llave de unión de 17 mm (SST) y metrología de inspección; `safety_gate` de `vehicle.parking_brake_set == true` y `vehicle.shift_in_park == true` en la purga; sin `measurement` numérico mientras no haya tolerancia documentada.
6. **Herramientas, piezas y consumibles:** añadir a `tools.yaml` (llave de ruedas/vaso, llave de carraca, SST `09017-1C130` y `09017-1C100`, punzón de 3 mm, martillo, regla, micrómetro, indicador de cuadrante con base magnética, cinta de vinilo, tubo de vinilo, bandeja, embudo, trapos, EPI), `parts/parts.yaml` (pastillas, discos, manguera, perno de unión y juntas, placa, pasadores, clips, calces) y `consumables/consumables.yaml` (líquido de frenos, pastillas/discos nuevos, juntas y perno nuevos, grasa para frenos de disco); sin inventar números OEM.
7. **Verificación exigible (Mavis como tester):** cada valor con `source_id`, tema, sección/línea; dictamen de H-1, H-2 y H-4; `npm run validate:packs` (avisos de borrador esperados y documentados), `npm test` en verde; sesión completa de la vertical, fail-closed de gates/herramientas/specs `unverified` cuando se promueva, replay determinista e informe con aviso persistente; informe en `docs/reviews/` con PASS/FAIL/PARTIAL y huecos residuales.

## 7. Verificación de Mavis (tester) del 2026-12-19

Contraste propio y de solo lectura en los HTML de `biblioteca-privada/GT86/RM2098-ES/topics/` (script temporal fuera del repositorio; sin modificar el pack):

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

**Resultado del contraste:** coinciden todos los valores críticos comprobados. Queda pendiente el dictamen formal de las specs candidatas y del procedimiento antes de cualquier promoción (hoy siguen `unverified` y el pack conserva `maint.oil_and_filter` como único procedimiento ejecutable).
