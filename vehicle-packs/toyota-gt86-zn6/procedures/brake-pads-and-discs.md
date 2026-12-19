# Sustitución de pastillas y discos de freno delanteros (pinzas opuestas / Brembo), con inspección de espesores, descentramiento y cubo, y purga · GT86 ZN6

> **Estado:** `draft` · **`executable: false`** · procedimiento `brake.front_pads_and_discs` · **Contrato v0.2** · Riesgo: alto (high) · **Borrador de la segunda vertical (ticket GT-173, 2026-12-19)** por el Archivista GT86. Dictamen de Mavis (tester) de 2026-12-19 aplicado (`docs/reviews/2026-12-19-dictamen-specs-nuevas-segunda-vertical-gt86.md`): de las 84 specs nuevas, 76 pasan a `verified`, 7 siguen `unverified` y 1 queda en `quarantine`; el procedimiento sigue **`draft` / `executable: false`** a la espera de la revisión de Mavis (tester) y de la promoción controlada. **Uso interno de simulación; no es una guía de taller real.**
> **Reservas declaradas:** variante seleccionada por equipamiento y metadatos `term-date-from` (regla inferida, no documentada en el manual; sin confirmación oficial de Toyota por VIN; H-12); la pinza (desmontaje/montaje, 13XHM/13XHO) queda fuera de alcance (H-31); piezas sin número OEM (H-8); discrepancias H-1 y H-2 resueltas por el dictamen de 2026-12-19; H-4, H-20 y H-32 se mantienen como reservas de modelado (sin tolerancia ni measurement).

## 1. Objetivo

Sustituir pastillas y discos de freno delanteros en la unidad 2019 6AT/FA20 con pinzas opuestas (Brembo), inspeccionar espesores, descentramiento del disco y holgura/descentramiento del cubo, purgar el circuito y dejar el vehículo en condiciones seguras.

## 2. Condiciones previas y seguridad (gate de entrada)

- [ ] **Vehículo sin carga** antes de elevarlo — RM2098-ES RM1000000011BNH, bnh:39 (S-020; spec verificada `lift.rm2098_lift_precautions`). Gate `vehicle.unloaded` en `prepare_vehicle` y en `place_jack_stands`.
- [ ] Vehículo sobre terreno nivelado y estable, con el **freno de estacionamiento firmemente accionado** y la palanca en **P** (6AT) — OM18092S p. 394 (S-012; decisión QA 2026-12-17) —, motor apagado y **calzos obligatorios** en las ruedas que permanezcan en el suelo (RM1000000011BNH, bnh:64).
- [ ] Elevación con gato hidráulico de taller y **soportes de gato** con protección de goma exactamente en las posiciones especificadas: spec verificada `lift.support_points.jack_stand_locations_rm2098` (S-020; tema RM1000000011BNH e ilustración D105260E01 revisada visualmente sin reproducirla; sin escala, no se derivan distancias). El gato no es soporte de trabajo; nunca trabajar con el vehículo sostenido solo por el gato.
- [ ] **Líquido de frenos** (RM2098-ES 13YQY y 11CIP; spec `brakes.service_fluid_precondition`): palanca en P y freno de estacionamiento aplicado (AT) antes de sustituir o purgar; nivel entre MIN y MAX durante la purga; no accionar el actuador del freno con aire en el sistema. Lavar la pintura inmediatamente si cae líquido. Spec única `brakes.fluid_spec` (OM18092S p. 561: DOT 3 o DOT 4; el RM solo cita DOT 3; H-2).
- [ ] EPI y herramientas de seguridad: guantes y ropa adecuados; llave dinamométrica; base magnética del indicador lejos del cubo/cojinete y del sensor de velocidad.
- [ ] Precondición de servicio: solo personal con formación; este simulador ensaya la secuencia y los gates, no sustituye al taller.

## 3. Modelo de fases y gates (contrato v0.2)

- `prepare_vehicle` (`verify`, `checks: []`, `safety_gate: false`): activa los seis estados auxiliares `vehicle.parking_brake_set`, `vehicle.shift_in_park`, `vehicle.engine_off`, `vehicle.level_hard_surface`, `vehicle.wheel_chocks_placed` y `vehicle.unloaded`.
- `place_jack_stands` (`place_tool`; `tool: tool.jack_stands`, `tool_required`, seis `safety_gate`): exige los seis auxiliares y activa el estado protegido `vehicle.supported_on_jack_stands = true` con `parameters.support_points: @spec(lift.support_points.jack_stand_locations_rm2098)`.
- Pasos bajo el vehículo (lado izquierdo y lado derecho desplegados): extraer rueda, drenar líquido, extraer pastillas, desconectar manguera, extraer cilindro y soporte, extraer disco, inspeccionar (8,9/1,2 mm; 30,0/28,0 mm; 0,075 mm; cubo 0,05/0,05 mm), instalar disco, instalar y apretar cilindro (120 N·m y 111,6 N·m con SST 17 mm), instalar pastillas y calces (n.º 2 con flecha hacia abajo), instalar manguera con 2 juntas y perno de unión nuevos (26 N·m), nivel MIN–MAX, purga FR→FL→TR→TD de dentro hacia fuera con gates P y palanca en P (tapones 20 N·m), fugas y nivel, colocar y apretar rueda (120 N·m). Todos con precondición del estado protegido y `safety_gate == true`.
- `lower_vehicle_and_remove_jack_stands` (`lower_vehicle`, mismos `support_points`): desactiva el estado protegido con efecto `value: false`.
- `final_verification` y `final_checks`: `safety_gate` `vehicle.supported_on_jack_stands == false`, `vehicle.parking_brake_set == true` y `vehicle.shift_in_park == true`.
- **Recuento:** 44 pasos (2 comunes + 20 por lado × 2 + bajada + verificación final); 19 estados nuevos del lado × 2 más compartidos y herramientas/piezas del borrador. Sin bucles ni ramas: los lados y esquinas se despliegan; estados compartidos de líquido/purga/fugas/nivel; sin check `measurement` numérico (H-4/H-32) ni `fill` con volumen inventado (H-23).

## 4. Especificaciones usadas (todas candidatas `unverified`, salvo indicación)

| Spec | Valor | Localización |
|---|---|---|
| `brakes.front_pad_thickness_standard` | 8,9 mm | 13XHN; 14D0L |
| `brakes.front_pad_thickness_min` | 1,2 mm | 13XHN; 14D0L |
| `brakes.front_disc_thickness_standard` | 30,0 mm | 13XHN; 14D0L |
| `brakes.front_disc_thickness_min` | 28,0 mm | 13XHN; 14D0L |
| `brakes.front_disc_runout_max` | 0,075 mm a 10 mm del borde exterior | 13XHN; 14D0L |
| `brakes.front_hub_bearing_clearance_max / _runout_max` | 0,05 mm / 0,05 mm | 11CBU |
| `brakes.front_caliper_to_knuckle_torque` | 120 N·m (1224 kgf·cm, 89 ft·lbf) | 13XHP; 14D0K (H-1) |
| `brakes.front_caliper_to_knuckle_torque_union_wrench` | 111,6 N·m con llave de unión de 17 mm (SST 09017-1C130) y dinamométrica de 400 mm | 13XHP; 14D0K |
| `brakes.front_hose_union_bolt_torque` | 26 N·m (265 kgf·cm, 19 ft·lbf) | 13XHP; 14D0K; 11CJ9 |
| `brakes.bleed_screw_torque_opposed` | 20 N·m (204 kgf·cm, 15 ft·lbf) | 13YQY; 14D0Q |
| `brakes.brake_line_bleed_order` | FR→FL→TR→TD; opuestas de dentro hacia fuera | 13YQY |
| `brakes.service_fluid_precondition` | P + freno de estacionamiento (AT); nivel MIN–MAX; no accionar con aire | 13YQY; 11CIP |
| `brakes.fluid_spec` | RM: SAE J1703 o DOT 3; OM: DOT 3 o DOT 4 | 11CIR; 13YQY; S-012 p. 561 |
| `brakes.fluid_level_limits` | MIN–MAX; si está bajo, buscar fugas y revisar pastillas; rellenar a MAX tras reparar | 11CIR |
| `brakes.front_pad_shim_orientation` | Calces n.º 1 y n.º 2; el n.º 2 con la flecha hacia abajo | 13XHP; 13XHL |
| `brakes.front_pad_grease` | Grasa para frenos de disco en pastilla y calce n.º 1 | 13XHP |
| `wheels.nut_torque (verified)` | 120 N·m (1224 kgf·cm, 89 ft·lbf) | S-012 p. 562; RM 13XHP, 11CBU, 14D0K |

## 5. Verificación final (esquema)

- Permisos de cilindro apretados a 120 N·m y perno superior con llave de unión a 111,6 N·m (ambos lados).
- Mangueras conectadas con 2 juntas y perno de unión nuevos, apretadas a 26 N·m.
- Pastillas y calces instalados (n.º 2 con la flecha hacia abajo); disco instalado e inspeccionado.
- Purga realizada en las cuatro ruedas (FR→FL→TR→TD, de dentro hacia fuera) y tapones a 20 N·m.
- Sin fugas y nivel entre MIN y MAX; ruedas apretadas a 120 N·m; herramientas recogidas.
- `final_checks`: estados de ambos lados y compartidos a `true`; `safety_gate` vehículo en el suelo, freno y palanca en P.

## 6. Huecos, erratas y reservas declaradas

- H-1: la tabla 14D0K rotula la fila 120/111,6 N·m como «trasero» dentro de frenos delanteros; prevalece 13XHP.
- H-2: líquido DOT 3 (RM) frente a DOT 3 o DOT 4 (OM18092S p. 561); spec única `brakes.fluid_spec` anotando la discrepancia.
- H-3/H-23: el RM no publica capacidad de líquido; nivel modelado como `inspect` con spec textual, sin `fill` con volumen inventado.
- H-4/H-32: sin tolerancia para `measurement`; umbrales como specs textuales.
- H-8: piezas sin número OEM; `brakes.front_pad_part_number` es aproximación de identificación ADR-0014 (S-019, TSB CP-0020T-0215; aplicabilidad a la unidad 2019 pendiente, H-9), nunca usada en pasos.
- H-14/H-15: purga con GTS (ABS/VSC) y del cilindro maestro (19 N·m) fuera de alcance; «no pisar el pedal» solo aplica a la comprobación VSC con GTS.
- H-17: la app de escritorio sigue seleccionando el procedimiento ejecutable de aceite mientras este sea `draft`.
- H-20: erratas de conversión 86/88 ft·lbf; prevalece 120 N·m y 89 ft·lbf.
- H-22/H-28: inspección de cubos incluida en esta vertical; no se infiere separar la pinza delantera sin desconectar la manguera.
- H-31: reparación de la pinza (13XHM/13XHO) fuera de alcance.
- Huecos opcionales no modelados: altura de pedal (150 mm AT), juego libre (0,5–2,7 mm) y reserva (> 55 mm a 490 N) — 11BSO; vacío de la bomba (> 93 kPa al ralentí).

## 7. Trazabilidad de fuente

- **S-021** (fuente acotada RM2098-ES, `review_level: full_text`, `applies_to_unit: true` con reserva de variante; uso personal, no redistribuible): temas RM1000000013XHK, 13XHL, 13XHN, 13XHP, 14D0L, 14D0K, 14D0Q, 14D21, 11CBU, 13YQY, 11CIP, 11CIR, 11CIN, 11CIR, 11BNG, 14FFU y 11BNG.
- **S-020** (RM2098-ES, puntos de elevación RM1000000011BNH) y **S-012** (OM18092S p. 394, p. 561, p. 562) para la elevación, el líquido y los pares verificados `wheels.nut_torque` y `wheels.tire_pressure_cold`.
- Asset 2D del borrador: `assets/gt86-brakes-2d.svg` (obra original del proyecto; licencia registrada en `assets/licenses.yaml`, uso interno/local, no redistribuir), nodos `lift_point`, `wheel`, `tire`, `disc`, `caliper`, `pads`, `shims`, `pad_hardware`, `hose`, `hose_union`, `hose_clip`, `rigid_pipe`, `pb_shoes`, `pb_plug`, `pb_lever`, `fluid_reservoir`, `bleed_screw`, `brake_circuit`, `tpws_valve`, `hub`.
- No se reproducen ilustraciones de Toyota (entre otras C378335E01, C378336E01, C224078, C221582E05); solo resúmenes propios con localización.

## 8. Criterios para pasar a `review`

- [x] Dictamen de verificación de las specs nuevas emitido el 2026-12-19 (76 `verified`, 7 `unverified`, 1 `quarantine`; docs/reviews/2026-12-19-dictamen-specs-nuevas-segunda-vertical-gt86.md); pendiente el dictamen del procedimiento.
- [ ] Revisión de Mavis (tester) con evidencia reproducible y promoción controlada posteriores; la promoción vigente del pack y de `maint.oil_and_filter` no se altera.
- [ ] Cierre de los huecos y discrepancias H-* declarados y resolución de piezas sin número OEM (H-8).
- [ ] Esquema 2D revisado/refinado por el Diseñador de Taller 3D si la vertical pasa a ejecutable.
