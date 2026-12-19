# Dictamen de contenido de las specs nuevas · Segunda vertical del pack GT86 (ZN6): frenos delanteros y traseros, ruedas/neumáticos y mangueras/conductos · 2026-12-19

- **Rol:** Mavis como tester (el agente `qa-safety-verifier` fue eliminado el 2026-12-19; AGENTS §3 regla 8). Este dictamen decide el estado de contenido de las 84 specs nuevas del borrador GT-173; la aplicación en el pack la ejecutó el Archivista (`gt86-archivist`), las pruebas dependientes las actualizaron `sim-core-architect` y `workshop-ux-3d` y la verificación de cierre es de Mavis.
- **Fecha:** 2026-12-19 (~17:25 CET).
- **Objeto:** 84 specs nuevas de `vehicle-packs/toyota-gt86-zn6/vehicle.yaml` añadidas por el borrador GT-173 (las 89 `unverified` del borrador menos las 5 previas `engine.oil.*`).
- **Referencias:** `docs/frenos-ruedas-y-neumaticos-gt86.md` (dossier: §4 tabla de verdad candidata, §5 huecos H-1…H-33); `docs/reviews/2026-12-19-verificacion-borrador-segunda-vertical-gt86.md` (PASS de borrador, `5589f476…`); `docs/reviews/2026-12-15-g0-revision-om18092s.md` (p. 561 de OM18092S, S-012: DOT 3 o DOT 4); ADR-0014 (aproximaciones de identificación).
- **Estado reproducido del pack tras aplicar el dictamen:** `pack_hash 9ffd428fb4f891200bba5b074bd1dcb359c6ebb06b14b5e933ba23fb2ef34e3f` · `status: validated` · 21 fuentes (S-015 `applies_to_unit: true` acotada a dos temas) · 109 specs (95 `verified`, 12 `unverified`, 1 `quarantine`, 1 `deprecated`) · 119 estados · 38 piezas · 23 herramientas · 6 consumibles · 5 procedimientos (182 pasos) · 2 assets · 5 aproximaciones ADR-0014 · 0 errores / 3 avisos `E-SPEC-UNVERIFIED`.
- **Aislamiento:** pack `subaru-brz-zc6-2020` `pack_hash 37ce3352…2190` VÁLIDO 0/0; `maint.oil_and_filter` sigue `validated` / `executable: true` / `blocked_by: []`; `procedures/cambio-aceite-y-filtro.*`, `assets/gt86-lubrication-2d.svg` y `assets/licenses.yaml` sin cambios.
- **Fuera de alcance:** no es el dictamen del procedimiento ni la promoción de los 4 borradores (siguen `draft` / `executable: false`); no se cambia `validated` del pack ni `maint.oil_and_filter`; no se capturan fuentes nuevas ni se abre navegador; no se revisa visualmente el SVG (H-17) ni se declara equivalencia BRZ↔GT86.
- **Archivos escritos:** este informe y las actualizaciones de estado vigente en `AGENTS.md`, `docs/00-resumen-ejecutivo.md`, `docs/04-hoja-de-ruta.md`, `docs/05-agentes.md`, `docs/06-documentacion-gt86.md`, `docs/08-backlog-mvp.md`, `docs/checklist-legal-licencias.md`, `docs/README-interno.md` y `docs/frenos-ruedas-y-neumaticos-gt86.md`. Temporales de comprobación fuera del workspace.

## 1. Método y reglas aplicadas

- **Extracción:** las 84 specs nuevas se aislaron de `vehicle.yaml` con un script temporal fuera del repositorio (id, label, value, unit, status, origin, conditions, reason_not_usable, source_refs, approximation) y se mapearon a sus temas RM/NCF.
- **Contraste:** 38 specs numéricas y 46 textuales revisadas una a una contra las fuentes localizadas: RM2098-ES (S-021; `biblioteca-privada/GT86/RM2098-ES/topics/`), NCF-ES (S-015; temas `NM1000000013U3Z` y `NM1000000013U40`), OM18092S p. 561 (S-012; vía el registro documental previo `docs/reviews/2026-12-15-g0-revision-om18092s.md`, sin capturar el PDF) y TSB CP-0020T-0215 p. 2 (S-019). Sin capturas ni descargas nuevas; sin reproducir texto literal extenso ni ilustraciones Toyota.
- **Criterios del compilador (`packages/pack-compiler/src/semantics.ts`) y de las reglas de oro:** una spec `verified` exige `source_refs` no vacío y que cada fuente referenciada esté `located`, con `applies_to_unit: true`, `publisher`/`edition`/`market`/`notes` no vacíos, `url`/`locator` y `accessed`; una spec con `conditions.applies_to_unit !== true` no puede promoverse (emite `E-SPEC-COND` y es error si la usa un procedimiento ejecutable). Un procedimiento ejecutable con spec `unverified` es error; si es no ejecutable, aviso `E-SPEC-UNVERIFIED`. Las aproximaciones ADR-0014 (`scope: identification`) no se promueven. Un conflicto entre fuentes pasa a `quarantine`; un hueco sin fuente queda `unverified` y no se inventa (AGENTS reglas 1, 2 y 7).
- **Evidencia adicional:** antes de promover se comprobaron directamente en la biblioteca los puntos discutidos: `13YOJ` («Apriete el disco con las 5 tuercas. 120 N·m…» y «Mida con un indicador de cuadrante el descentramiento del disco a una distancia de 10 mm…»), `14D93` (tabla del par 0,07 mm; no contiene «5 tuercas»), `11CJL` («Recorrido de la palanca del freno de estacionamiento 7 a 8 muescas a 200 N (20 kgf, 45,0 lbf.)», «Retorno de 10 muescas», «Con una llave o herramienta similar apriete la tuerca de ajuste») y `13YNK` (no contiene la cifra 7–8 muescas; sí el retorno de 10 muescas y las filas de par).

## 2. Resultado global

| Grupo | Total | verified | unverified | quarantine |
|---|---|---|---|---|
| Frenos delanteros (pinzas opuestas/Brembo) | 19 | 19 | 0 | 0 |
| Frenos traseros (pinzas opuestas/Brembo) | 17 | 15 | 2 | 0 |
| Freno de estacionamiento (tambor en el disco trasero) | 14 | 13 | 1 | 0 |
| Mangueras, conductos y líquido | 14 | 12 | 2 | 0 |
| Ruedas, neumáticos, cubos y TPWS | 12 | 10 | 1 | 1 |
| Identificación (NCF, TSB) y grasa de sellado | 8 | 7 | 1 | 0 |
| **Total de las 84 specs nuevas** | **84** | **76** | **7** | **1** |

Recuento final del pack: **109 specs = 95 `verified` (19 previas + 76 nuevas), 12 `unverified` (5 previas + 7 nuevas), 1 `quarantine` (`wheels.runout_max_steel`), 1 `deprecated`**. El resto de recuentos no cambia (21 fuentes, 119 estados, 38 piezas, 23 herramientas, 6 consumibles, 5 procedimientos, 182 pasos, 2 assets, 5 aproximaciones).

## 3. Tablas por grupo (detalle de las 84 specs)

### Frenos delanteros (pinzas opuestas/Brembo) (19: 19 verified, 0 unverified, 0 quarantine)

| Spec | Valor | Fuente | Dictamen |
|---|---|---|---|
| `brakes.front_pad_thickness_standard` | 8.9 | S-021 | verified |
| `brakes.front_pad_thickness_min` | 1.2 | S-021 | verified |
| `brakes.front_disc_thickness_standard` | 30 | S-021 | verified |
| `brakes.front_disc_thickness_min` | 28 | S-021 | verified |
| `brakes.front_disc_runout_max` | 0.075 | S-021 | verified |
| `brakes.front_hub_bearing_clearance_max` | 0.05 | S-021 | verified |
| `brakes.front_hub_runout_max` | 0.05 | S-021 | verified |
| `brakes.front_caliper_to_knuckle_torque` | 120 | S-021 | verified |
| `brakes.front_caliper_to_knuckle_torque_union_wrench` | 111.6 | S-021 | verified |
| `brakes.front_hose_union_bolt_torque` | 26 | S-021 | verified |
| `brakes.front_hose_to_brake_tube_torque` | 15 | S-021 | verified |
| `brakes.front_hose_to_damper_torque` | 33 | S-021 | verified |
| `brakes.front_pad_shim_orientation` | Calces antichirrido n.º 1 y n.º 2 en cada pastilla; el n.º 2 con la flecha hacia abajo (el trasero n.º 1 va hacia arriba) | S-021 | verified |
| `brakes.front_pad_grease` | Grasa para frenos de disco en la pastilla y el calce antichirrido n.º 1 (el RM no da marca ni cantidad) | S-021 | verified |
| `brakes.front_pedal_height_at` | 150 | S-021 | verified |
| `brakes.front_pedal_free_play` | 0,5 a 2,7 | S-021 | verified |
| `brakes.front_pedal_reserve_distance` | Superior a 55 a 490 N | S-021 | verified |
| `brakes.front_caliper_bolt_tool` | SST 09017-1C130 (llave de tuercas de unión de 17 mm) y 09017-1C100 (llave de tuercas de unión de 10 mm) | S-021 | verified |
| `brakes.front_equipment` | Cinta de vinilo, regla, indicador de cuadrante con base magnética, micrómetro, llave dinamométrica y placa de madera | S-021 | verified |

### Frenos traseros (pinzas opuestas/Brembo) (17: 15 verified, 2 unverified, 0 quarantine)

| Spec | Valor | Fuente | Dictamen |
|---|---|---|---|
| `brakes.rear_pad_thickness_standard` | 9 | S-021 | verified |
| `brakes.rear_pad_thickness_min` | 1.2 | S-021 | verified |
| `brakes.rear_disc_thickness_standard` | 20 | S-021 | verified |
| `brakes.rear_disc_thickness_min` | 18 | S-021 | verified |
| `brakes.rear_disc_runout_max` | 0.07 | S-021 | verified |
| `brakes.rear_hub_bearing_clearance_max` | 0.05 | S-021 | verified |
| `brakes.rear_hub_runout_max` | 0.05 | S-021 | verified |
| `brakes.rear_caliper_to_carrier_torque` | 73 | S-021 | verified |
| `brakes.rear_hose_union_bolt_torque` | 26 | S-021 | verified |
| `brakes.rear_hose_to_bracket_torque` | 33 | S-021 | verified |
| `brakes.rear_hose_to_brake_tube_torque` | 15 | S-021 | verified |
| `brakes.rear_floating_bracket_bolt_torque` | 66 (tipo A, 14 mm) / 110 (tipo B, 17 mm) | S-021 | unverified |
| `brakes.rear_floating_caliper_to_bracket_torque` | 26 | S-021 | unverified |
| `brakes.rear_pad_shim_orientation` | Calce antichirrido trasero n.º 1 con la flecha hacia arriba (el delantero n.º 2 va hacia abajo) | S-021 | verified |
| `brakes.rear_pad_grease` | Grasa para frenos de disco en la pastilla y el calce antichirrido n.º 1 (el RM no da marca ni cantidad) | S-021 | verified |
| `brakes.rear_cylinder_condition_check` | Comprobar que no hay corrosión ni rayaduras en el cilindro y el pistón (sin valor numérico de diámetro) | S-021 | verified |
| `brakes.rear_caliper_bolt_new` | 13YNK dice «2 pernos nuevos» solo en pinzas flotantes; en opuestas: «con los 2 pernos» (sin «nuevos») | S-021 | verified |

### Freno de estacionamiento (tambor en el disco trasero) (14: 13 verified, 1 unverified, 0 quarantine)

| Spec | Valor | Fuente | Dictamen |
|---|---|---|---|
| `brakes.pb_type` | Tambor dentro del disco trasero | S-015, S-021 | verified |
| `brakes.pb_lever_travel` | 7 a 8 muescas a 200 N (20 kgf, 45,0 lbf) | S-021 | verified |
| `brakes.pb_adjuster_return_notches` | Expandir el ajuste hasta bloquear el disco y retornar 10 muescas | S-021 | verified |
| `brakes.pb_drum_inner_diameter_standard` | 190 | S-021 | verified |
| `brakes.pb_drum_inner_diameter_max` | 191 | S-021 | verified |
| `brakes.pb_shoe_lining_standard` | 3.5 | S-021 | verified |
| `brakes.pb_shoe_lining_min` | 1.5 | S-021 | verified |
| `brakes.pb_shoes_replace_both_sides` | Sustituir siempre ambas zapatas (izquierda y derecha) en la misma operación si el desgaste es desigual considerable | S-021 | verified |
| `brakes.pb_shoe_contact_test` | Marca de tiza en la superficie interna del disco, deslizar la zapata y comprobar el ajuste; limpiar la tiza | S-021 | verified |
| `brakes.pb_warning_lamp` | El indicador de advertencia se ilumina al primer clic de la palanca | S-021 | verified |
| `brakes.pb_adjuster_nut_torque` | Sin par especificado («con una llave o herramienta similar apriete la tuerca de ajuste»); hueco H-24 | S-021 | unverified |
| `brakes.pb_shoe_new_washer` | Arandela nueva de la zapata al montar (13YNK) | S-021 | verified |
| `brakes.pb_shoe_sst` | SST 09921-00011 (muelles de tensión) y 09718-00011 (muelle de retención); solo si se sustituyen zapatas (fuera del borrador) | S-021 | verified |
| `brakes.pb_adjuster_screw_direction` | El sentido del juego de tornillos de ajuste difiere entre el lado izquierdo y el derecho | S-021 | verified |

### Mangueras, conductos y líquido (14: 12 verified, 2 unverified, 0 quarantine)

| Spec | Valor | Fuente | Dictamen |
|---|---|---|---|
| `brakes.bleed_screw_torque_opposed` | 20 | S-021 | verified |
| `brakes.bleed_screw_torque_floating` | 8 | S-021 | unverified |
| `brakes.brake_line_bleed_order` | Delantero derecho → Delantero izquierdo → Trasero izquierdo → Trasero derecho; en pinzas opuestas, de dentro hacia fuera | S-021 | verified |
| `brakes.master_cylinder_tube_torque` | 19 | S-021 | verified |
| `brakes.service_fluid_precondition` | Palanca en P y freno de estacionamiento aplicado (AT) antes de sustituir/purgar; nivel entre MIN y MAX durante la purga; no accionar el actuador del freno con aire en el sistema | S-021 | verified |
| `brakes.fluid_spec` | RM2098-ES: SAE J1703 o FMVSS N.º 116 DOT 3; OM18092S p. 561 (S-012): SAE J1703/FMVSS N.º 116 DOT 3 o SAE J1704/FMVSS N.º 116 DOT 4 | S-021, S-012 | verified |
| `brakes.fluid_level_limits` | Nivel entre las líneas MIN y MAX; si está por debajo, buscar fugas e inspeccionar las pastillas; rellenar hasta MAX tras reparar (sin volumen publicado) | S-021 | verified |
| `brakes.vacuum_pump_vacuum_min` | Más de 93 al ralentí | S-021 | verified |
| `brakes.hose_new_consumables` | Clip nuevo; 2 juntas nuevas y perno de unión nuevo por conexión a la pinza; no reutilizar clips ni abrazaderas de plástico | S-021 | verified |
| `brakes.hose_installation_cautions` | Sujetar con llave y usar llave de tuercas de unión sin deformar el tubo; no doblar ni dañar el tubo; evitar suciedad; sin torsiones ni retorceduras; mangueras exentas de aceite/grasa; sin interferencias; tubo por el centro de los ojales; girar ligeramente la manguera si no coincide con la ranura del soporte | S-021 | verified |
| `brakes.hose_union_nut_wrench_formula` | T' = (L2/(L1+L2)) × T (fórmula de par con herramienta adicional, tema RM1000000011BNG) | S-021 | verified |
| `brakes.hose_inspection_criteria` | Inspección con espejo, buena luz y ruedas giradas a tope (delanteras): daños, desgaste, deformación, grietas, pliegues, corrosión, fugas y torsiones; abrazaderas firmes; sin fugas en conexiones; lejos de aristas, piezas móviles o escape; tubos por el centro de los ojales | S-021 | verified |
| `brakes.rigid_pipe_replacement` | Sin procedimiento, pares ni piezas en las fuentes capturadas (solo precauciones del tema RM1000000011CIN y diagrama del tema RM1000000011CIO); hueco H-29 | S-021 | unverified |
| `brakes.hose_sst_10mm` | SST 09017-1C100, llave de tuercas de unión de 10 mm | S-021 | verified |

### Ruedas, neumáticos, cubos y TPWS (12: 10 verified, 1 unverified, 1 quarantine)

| Spec | Valor | Fuente | Dictamen |
|---|---|---|---|
| `wheels.tire_pressure_table` | 205/55R16 91V: 240/240 kPa; 215/45R17 87W: 240/240 kPa; T135/80D16 101M: 420/420 kPa | S-021 | verified |
| `wheels.runout_max_aluminum` | 1 | S-021 | verified |
| `wheels.runout_max_steel` | 2,0 (11CFA) / 1,5 (11BSL) — conflicto H-18 | S-021 | quarantine |
| `wheels.balance_max_residual` | 10 | S-021 | verified |
| `wheels.rotation_maintenance` | Operación de mantenimiento: realizar la rotación de los neumáticos según la ilustración C224078; después, tuercas a 120 N·m (spec verified wheels.nut_torque) | S-021 | verified |
| `wheels.rotation_pattern` | Patrón cruzado en X: los delanteros pasan al trasero del lado opuesto y los traseros al delantero del mismo lado (lectura de la figura C224078; el texto no describe el patrón) | S-021 | unverified |
| `wheels.hub_front_clearance_max` | 0.05 | S-021 | verified |
| `wheels.hub_front_runout_max` | 0.05 | S-021 | verified |
| `wheels.hub_rear_clearance_max` | 0.05 | S-021 | verified |
| `wheels.hub_rear_runout_max` | 0.05 | S-021 | verified |
| `wheels.equipment` | Manómetro, indicador de cuadrante con base magnética, equilibrador de ruedas y llave dinamométrica | S-021 | verified |
| `wheels.tpws_notes` | Válvula/transmisor: no dañar con el talón; bajar el transmisor al desmontar; ojal, arandela y tuerca nuevos; registrar los ID con GTS si se sustituye válvula/transmisor o ECU/receptor; inicialización tras ajustar la presión con el interruptor de reinicio (GTS para confirmar); tapa especificada | S-021 | verified |

### Identificación (NCF, TSB) y grasa de sellado (8: 7 verified, 1 unverified, 0 quarantine)

| Spec | Valor | Fuente | Dictamen |
|---|---|---|---|
| `brakes.front_caliper_type` | OPZ (BREMBO), cilindro de rueda de 40,0 mm × 4 | S-015 | verified |
| `brakes.front_disc_dimensions` | 326,0 mm × 30,0 mm, ventilado de 17 pulgadas | S-015 | verified |
| `brakes.front_pad_friction_material` | JURID636; 75 cm² | S-015 | verified |
| `brakes.rear_caliper_type` | OPZ (BREMBO), 17 pulgadas, cilindro de rueda de 40,0 mm × 2 | S-015 | verified |
| `brakes.rear_disc_dimensions` | 316,0 × 20,0 mm, 17 pulgadas | S-015 | verified |
| `brakes.rear_pad_friction_material` | JURID636; 32 cm² | S-015 | verified |
| `brakes.caliper_seal_grease` | Grasa de glicol a base de jabón de litio (solo reparación de pinza; fuera del alcance del borrador) | S-021 | verified |
| `brakes.front_pad_part_number` | SU003-04678 (actual) / SU003-04324 (anterior) | S-019 | unverified |



## 4. Specs que no se promueven (7 `unverified` + 1 `quarantine`)

| Spec | Valor | Dictamen | Motivo |
|---|---|---|---|
| `brakes.bleed_screw_torque_floating` | 8,0 N·m | unverified (`applies_to_unit: false`) | Referencia de pinzas flotantes; la unidad monta pinzas opuestas Brembo (S-013). El valor aplicable es `brakes.bleed_screw_torque_opposed` = 20 N·m (verified). |
| `brakes.rear_floating_bracket_bolt_torque` | 66 (tipo A, 14 mm) / 110 (tipo B, 17 mm) | unverified (`applies_to_unit: false`) | H-21 resuelta: filas de pinzas flotantes (`13YNK` separa «para pinzas opuestas» de flotantes); no aplica a la unidad. Se conserva como contexto. |
| `brakes.rear_floating_caliper_to_bracket_torque` | 26 N·m | unverified (`applies_to_unit: false`) | H-21 resuelta: 26 N·m es de pinzas flotantes por contraste con los 73 N·m de las opuestas (`13YOL`/`13YNK`/`14D94`); no aplica a la unidad. |
| `brakes.pb_adjuster_nut_torque` | Sin par especificado; hueco H-24 | unverified | `11CJL` no da par para la tuerca de ajuste; no se inventa. **Referenciada por el borrador `brake.rear_pads_and_discs`** (pasos `adjust_pb_left`/`adjust_pb_right`): bloquea su promoción mientras siga `unverified`. |
| `brakes.rigid_pipe_replacement` | Sin procedimiento, pares ni piezas; hueco H-29 | unverified | Solo precauciones (`11CIN`) y diagrama (`11CIO`) en los temas revisados; no promovible. No lo referencia ningún borrador (el de mangueras declara que no se modela). |
| `wheels.rotation_pattern` | Patrón cruzado en X (lectura de la figura `C224078`) | unverified | H-33: el texto de `11CFA` solo dice «Gire los neumáticos como se indica en la ilustración»; el patrón no es verificable sin revisión humana/OM. **Referenciada por el borrador `wheels.tire_inspection_and_rotation`** (paso `rotate_tires`): bloquea su promoción mientras siga `unverified`. |
| `brakes.front_pad_part_number` | SU003-04678 (actual) / SU003-04324 (anterior) | unverified (aproximación ADR-0014) | TSB CP-0020T-0215 (2015): aplicabilidad a la unidad 2019 pendiente (H-9) y relación con la NCF 201703 no establecida (H-10); no promovible; usable en simulación con aviso «Aprox.», nunca en taller real ni en `@spec`. |
| `wheels.runout_max_steel` | 2,0 (`11CFA`) / 1,5 (`11BSL`) mm — conflicto H-18 | **quarantine** (`applies_to_unit: false`) | Conflicto entre temas sin resolver; además no aplica a la unidad (llanta de aluminio 17×7,5J, S-013; el máximo de aluminio es 1,0 mm, verified). No se usa. |

## 5. Resolución de discrepancias y huecos

- **H-1 (resuelta):** la tabla `14D0K`, bajo FRENOS DELANTEROS, rotula «trasero» la fila de 120/111,6 N·m; el tema `13XHP` da 120 N·m (1224 kgf·cm, 89 ft·lbf) a los 2 pernos del cilindro y 111,6 N·m (1138 kgf·cm, 82 ft·lbf) con llave de unión de 17 mm y dinamométrica de 400 mm (fórmula `11BNG`). Prevalece `13XHP`; errata de rótulo anotada. Se promueven `brakes.front_caliper_to_knuckle_torque` y `brakes.front_caliper_to_knuckle_torque_union_wrench`.
- **H-2 (cerrado):** `brakes.fluid_spec` = DOT 3 en RM2098-ES (`11CIR`, `13YQY`, `11BPN`: SAE J1703/FMVSS N.º 116 DOT 3) y DOT 3 o DOT 4 en OM18092S p. 561 (S-012: SAE J1703/J1704; `docs/reviews/2026-12-15-g0-revision-om18092s.md`). Una sola spec con `source_refs: [S-021, S-012]`, promovida.
- **H-3 (resuelto como spec textual):** sin capacidad de líquido en las fuentes (`11BPN` y OM «—»); se promueve `brakes.fluid_level_limits` (nivel MIN–MAX) sin inventar volumen.
- **H-4 y H-32 (resueltas como modelado textual):** los umbrales máximo/mínimo sin tolerancia v0.2 se modelan con `inspect`/`verify` y spec textual; los procedimientos siguen sin `type: measurement` ni `fill` con volumen inventado (H-23).
- **H-19 (errata anotada):** `13YOL` escribe «Instale el nuevo disco delantero en el cubo del eje» en el paso del disco trasero; se lee «trasero». Los valores traseros se confirman con `13YOJ` y `14D93` (disco 20,0/18,0 mm; descentramiento 0,07 mm; cubo 0,05 mm; par de pinza trasera 73 N·m; etc.).
- **H-20 (erratas de conversión, sin efecto):** `14D0Q` imprime la tuerca del cubo a 120 N·m (86 ft·lbf) frente a 89 ft·lbf del resto, y `11CJI` imprime la rueda trasera a 120 N·m (88 ft·lbf) frente a 89; prevalece 120 N·m y 89 ft·lbf. No cambia ningún valor.
- **H-21 (resuelta):** `14D94` no etiqueta por tipo de pinza; `13YNK` distingue «para pinzas opuestas» de flotantes y `13YOL`/`13YNK`/`14D94` dan 73 N·m a la unión cilindro–soporte en opuestas. Las filas «soporte de la pinza × soporte del eje trasero» (66 tipo A 14 mm / 110 tipo B 17 mm) y «conjunto del cilindro × soporte de la pinza» (26 N·m) son de pinzas flotantes: quedan `unverified` con `applies_to_unit: false` y no se usan en la unidad.
- **H-18 (conflicto sin resolver → cuarentena):** `11CFA` da 2,0 mm de descentramiento máximo de rueda de acero y `11BSL` 1,5 mm (aluminio 1,0 mm en ambos). `wheels.runout_max_steel` pasa a `quarantine`; no aplica a la unidad (llanta de aluminio, S-013). Se promueve `wheels.runout_max_aluminum` (1,0 mm).
- **H-33 (inferencia no verificable):** el patrón de rotación solo aparece en la ilustración `C224078`; el texto no lo describe. `wheels.rotation_pattern` sigue `unverified`. Se promueven `wheels.rotation_maintenance` (realizar la rotación) y la tabla de presiones (`wheels.tire_pressure_table`: 205/55R16 91V 240/240 kPa; 215/45R17 87W 240/240; T135/80D16 101M 420/420).
- **H-24 (hueco):** `11CJL` no publica par para la tuerca de ajuste; `brakes.pb_adjuster_nut_torque` sigue `unverified` y referenciada por el borrador trasero (2 avisos `E-SPEC-UNVERIFIED`).
- **H-29 (hueco):** no hay procedimiento, par ni piezas para la sustitución del tubo rígido independiente («latiguillo»); solo precauciones (`11CIN`) y diagrama (`11CIO`). `brakes.rigid_pipe_replacement` sigue `unverified`; la inspección de mangueras/conductos (`brakes.hose_inspection_criteria`, `14FFU`) sí se promueve.
- **H-9/H-10 (abiertos):** `brakes.front_pad_part_number` (TSB 2015) queda como aproximación ADR-0014 `unverified`, con `applies_to_unit: false` y nunca en `@spec`; no se promueve.
- **H-12/H-13 (reservas):** la variante `201703–` «para pinzas opuestas» (Brembo; equipamiento confirmado por S-013) se selecciona por equipamiento y metadatos `term-date-from`; es regla inferida, no documentada en el manual, y no hay confirmación oficial de Toyota por VIN. La reserva se mantiene en las 76 specs promovidas.
- **H-17 (fuera de este dictamen):** revisión visual del SVG `assets/gt86-brakes-2d.svg` y licencia de publicación siguen pendientes.

## 6. Fuentes y aplicabilidad

- **S-015 (NCF-ES):** `applies_to_unit: true` solo para los dos temas revisados, `NM1000000013U3Z` (frenos delanteros, columna 17" BREMBO: OPZ BREMBO, cilindro 40,0 mm × 4, disco 326,0 × 30,0 mm, JURID636 75 cm²) y `NM1000000013U40` (frenos traseros, columna 17" BREMBO: «frenos de disco macizo de tipo tambor y frenos de disco ventilado», OPZ BREMBO, cilindro 40,0 mm × 2, disco 316,0 × 20,0 mm, JURID636 32 cm²), ambos con `term-date-from 201703`. Se mantienen `review_level: metadata_and_snippets`, `full_text_reviewed: false`, `status: located` y `accessed: "2026-12-16"`; el resto de la NCF no se ha revisado. De S-015 se promueven 7 specs (tipo, dimensiones y material de fricción de delanteros y traseros, y `brakes.pb_type`).
- **S-021 (RM2098-ES acotada):** fuente de las 69 specs restantes promovidas y de las no promovidas salvo el TSB. `brakes.pb_type` amplía `source_refs` a `[S-015, S-021]` (también en RM `11CJU`/`11CJL`/`13YNK`).
- **S-012 (OM18092S):** se usa el registro documental previo de la p. 561 para `brakes.fluid_spec` (DOT 3 o DOT 4); no se modifica S-012.
- **S-019 (TSB):** no se toca; sigue `applies_to_unit: pending`. Solo respalda la aproximación `brakes.front_pad_part_number`, no promovida.
- **Correcciones de origen aplicadas por el Archivista:** `brakes.pb_lever_travel` cita solo `11CJL` (se comprobó que `13YNK` no contiene la cifra 7–8 muescas); `brakes.rear_disc_runout_max` precisa que 0,07 mm figura en `13YOJ` y `14D93` y que «5 tuercas a 120 N·m» y «10 mm del borde» solo en `13YOJ`; `brakes.pb_type` amplía fuente y origen; tres `conditions.reservation: undefined` literales del borrador se sustituyen por la frase de promoción.

## 7. Aplicación en el pack y verificación

- **Archivista (`gt86-archivist`):** aplicó el dictamen en 12 archivos del pack (`vehicle.yaml`, `sources.yaml`, `pack.yaml`, `README.md` y cabeceras/bloques de estado de los 4 borradores `.yaml`/`.md`; sin tocar pasos, valores, estados, `hints`, herramientas, piezas ni `cambio-aceite-y-filtro.*`). Nuevo `pack_hash 9ffd428f…4e3f`. Las 76 promovidas no tienen `reason_not_usable`, conservan `value`/`unit`/`applies_to_unit` y tienen `source_refs` con fuentes `located` y `applies_to_unit: true`; las 7 no promovidas y la `quarantine` tienen motivo actualizado; `conditions.applies_to_unit` no cambia en ninguna spec. `blocked_by` de los 4 borradores actualizado: en `brake.rear_pads_and_discs` y `wheels.tire_inspection_and_rotation` queda documentada la spec `unverified` que referencian; los otros dos no referencian ninguna. `last_reviewed: 2026-12-19` con comentario que aclara que `last_review_report` sigue siendo el veredicto separado de 2026-12-17 de la promoción.
- **Pruebas (`sim-core-architect` y `workshop-ux-3d`):** `packages/sim-core/test/real-packs-cases.test.ts` (clave `EXPECTED_PACKS` al nuevo hash, `{ steps: 23, optional: 0 }`); `apps/desktop/test/api.test.ts` (`GT86_HASH`, aserción de `compile_issues` = 3 avisos `E-SPEC-UNVERIFIED` en `adjust_pb_left`/`adjust_pb_right`/`rotate_tires`, y reparto 95/12/1/1 en el catálogo); `apps/desktop/test/server.test.ts` (hash); `apps/desktop/README.md` (estado). `tests/gt86-gates.test.ts` no requirió cambios y pasa (sus helpers genéricos siguen siendo válidos con 3 avisos en 2 borradores no ejecutables).
- **Comandos de verificación de Mavis (tester):**

```text
npm run validate:packs
  BRZ   37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190  VÁLIDO · errores=0 · avisos=0
  GT86  9ffd428fb4f891200bba5b074bd1dcb359c6ebb06b14b5e933ba23fb2ef34e3f  VÁLIDO · errores=0 · avisos=3
  avisos: brake-rear-pads-and-discs.yaml adjust_pb_left y adjust_pb_right (brakes.pb_adjuster_nut_torque);
          wheels-tire-inspection-and-rotation.yaml rotate_tires (wheels.rotation_pattern)
node packages/pack-compiler/src/cli.ts vehicle-packs/toyota-gt86-zn6 --json
  ok=true · counts: fuentes=21 specs=109 estados=119 piezas=38 herramientas=23 consumibles=6 procedimientos=5 pasos=182 assets=2
  aproximaciones=5 · warnings=3 · errors=0
npm test        -> tests 494 · pass 494 · fail 0 (33,3 s)
npm run test:ui -> tests 91 · pass 91 · fail 0 (31,7 s)
Sub-suites: test:core 92/92 · test:compiler 58/58 · test:integration 37/37
```

- **Comprobación de coherencia (script temporal):** 109 specs, cambios de estado exactamente «unverified→verified» 76 y «unverified→quarantine» 1; 0 cambios de `value`/`unit`; único cambio de `source_refs` el de `brakes.pb_type`; 0 cambios de `applies_to_unit`; 0 specs `verified` sin `source_refs`, con `reason_not_usable`, sin `reservation` o con `applies_to_unit != true`.
- **Nota de ejecución:** una ejecución intermedia de `npm test` mostró un fallo aislado en `apps/desktop/test/server.test.ts:310` (comprobación de la línea de log de `GT_ALLOWED_HOSTS` al arrancar el servidor real) sin relación con el pack; no se reprodujo al repetir la suite completa (494/494), al ejecutar `server.test.ts` de forma aislada (8/8) ni en `npm run test:ui` (91/91). Se registra como fallo transitorio de la prueba de servidor, no del dictamen.
- **Privacidad y formato:** el diff no introduce el nombre de usuario local ni VIN; los archivos del pack y los documentos mantienen LF/CRLF según su convención y UTF-8 sin BOM.

## 8. Veredicto del dictamen

**PASS del dictamen de las 84 specs nuevas (0 P0, 0 P1).** De las 84: **76 pasan a `verified`**, **7 permanecen `unverified`** y **1 pasa a `quarantine`**; el pack queda en 109 specs (95/12/1/1), 0 errores y 3 avisos `E-SPEC-UNVERIFIED`, que provienen únicamente de las dos specs no verificadas referenciadas por los borradores `brake.rear_pads_and_discs` (2) y `wheels.tire_inspection_and_rotation` (1). El pack sigue `validated` y `maint.oil_and_filter` sigue `validated`/`executable: true` sin cambios. **No se promociona ningún procedimiento**: los 4 siguen `draft`/`executable: false` y requieren su dictamen/revisión de Mavis (tester) y la promoción controlada.

**Reservas y pendientes tras el dictamen:** H-33 (`wheels.rotation_pattern`), H-24 (`brakes.pb_adjuster_nut_torque`), H-29 (tubo rígido), H-9/H-10 (`brakes.front_pad_part_number` y EPC), H-12/H-13 (variante por equipamiento y metadatos, sin confirmación oficial por VIN), H-17 (revisión visual y licencia de publicación de `assets/gt86-brakes-2d.svg`). Los `hints` de los pasos de los 4 borradores conservan la redacción previa al dictamen y se revisarán al revisar el procedimiento; las casillas de criterios de las guías `.md` se actualizaron en lo relativo al dictamen de specs.
