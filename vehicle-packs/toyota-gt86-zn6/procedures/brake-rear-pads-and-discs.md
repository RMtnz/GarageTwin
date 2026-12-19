# Sustitución de pastillas y discos de freno traseros (pinzas opuestas / Brembo), con inspección del tambor y ajuste del freno de estacionamiento, y purga · GT86 ZN6

> **Estado:** `draft` · **`executable: false`** · procedimiento `brake.rear_pads_and_discs` · **Contrato v0.2** · Riesgo: alto (high) · **Borrador de la segunda vertical (ticket GT-173, 2026-12-19)** por el Archivista GT86. Dictamen de Mavis (tester) de 2026-12-19 aplicado (`docs/reviews/2026-12-19-dictamen-specs-nuevas-segunda-vertical-gt86.md`): de las 84 specs nuevas, 76 pasan a `verified`, 7 siguen `unverified` y 1 queda en `quarantine` (el procedimiento referencia `brakes.pb_adjuster_nut_torque`, que sigue `unverified` por el hueco H-24); el procedimiento sigue **`draft` / `executable: false`** a la espera de la revisión de Mavis (tester) y de la promoción controlada. **Uso interno de simulación; no es una guía de taller real.**
> **Reservas declaradas:** variante seleccionada por equipamiento y metadatos `term-date-from` (regla inferida, no documentada en el manual; sin confirmación oficial de Toyota por VIN; H-12); la sustitución de zapatas queda fuera del borrador (condicional, sin piezas OEM); la reparación de la pinza (13YOI/13YOK) queda fuera de alcance (H-31); piezas sin número OEM (H-8); discrepancias H-2 y H-21 resueltas por el dictamen de 2026-12-19; H-19 anotada (prevalecen 13YOJ/14D93); H-24 sigue abierto (spec `brakes.pb_adjuster_nut_torque` unverified); H-4, H-20 y H-32 se mantienen como reservas de modelado.

## 1. Objetivo

Sustituir pastillas y discos de freno traseros en la unidad 2019 6AT/FA20 con pinzas opuestas (Brembo), inspeccionar el tambor del freno de estacionamiento y las zapatas, ajustar el freno de estacionamiento (retorno de 10 muescas), purgar el circuito y dejar el vehículo en condiciones seguras.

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
- Pasos bajo el vehículo (lado izquierdo y lado derecho desplegados): extraer rueda, drenar líquido, extraer pastillas (punzón de 3 mm y martillo), desconectar manguera, extraer cilindro, extraer tapón de ajuste, extraer disco, inspeccionar disco (9,0/1,2 mm; 20,0/18,0 mm; 0,07 mm a 10 mm del borde con 5 tuercas a 120 N·m), cubo 0,05/0,05 mm y tambor/zapatas (190/191 mm; 3,5/1,5 mm; prueba de tiza), instalar disco (errata H-19), ajustar freno de estacionamiento (expandir hasta bloquear y retornar 10 muescas), instalar tapón, instalar y apretar cilindro (73 N·m), instalar pastillas y calces (calce n.º 1 con flecha hacia arriba), conectar manguera con 2 juntas y perno nuevos (26 N·m), nivel MIN–MAX, purga FR→FL→TR→TD con gates P y palanca en P (tapones 20 N·m), fugas y nivel, colocar y apretar rueda (120 N·m). Todos con precondición del estado protegido y `safety_gate == true`.
- `lower_vehicle_and_remove_jack_stands` (`lower_vehicle`, mismos `support_points`): desactiva el estado protegido con efecto `value: false`.
- `final_verification` y `final_checks`: `safety_gate` `vehicle.supported_on_jack_stands == false`, `vehicle.parking_brake_set == true` y `vehicle.shift_in_park == true`.
- **Recuento:** 50 pasos (2 comunes + 23 por lado × 2 + bajada + verificación final). Sin bucles ni ramas: los lados y esquinas se despliegan; estados compartidos de líquido/purga/fugas/nivel; sin check `measurement` numérico (H-4/H-32) ni `fill` con volumen inventado (H-23).

## 4. Especificaciones usadas (todas candidatas `unverified`, salvo indicación)

| Spec | Valor | Localización |
|---|---|---|
| `brakes.rear_pad_thickness_standard / _min` | 9,0 mm / 1,2 mm | 13YOJ; 14D93 |
| `brakes.rear_disc_thickness_standard / _min` | 20,0 mm / 18,0 mm | 13YOJ; 14D93 |
| `brakes.rear_disc_runout_max` | 0,07 mm a 10 mm del borde exterior (5 tuercas a 120 N·m) | 13YOJ; 14D93 |
| `brakes.rear_hub_bearing_clearance_max / _runout_max` | 0,05 mm / 0,05 mm | 11CC3 |
| `brakes.rear_caliper_to_carrier_torque` | 73 N·m (744 kgf·cm, 54 ft·lbf), 2 pernos | 13YOL; 14D94; 13YNK |
| `brakes.rear_hose_union_bolt_torque` | 26 N·m (265 kgf·cm, 19 ft·lbf) | 13YOL; 14D94 |
| `brakes.pb_drum_inner_diameter_standard / _max` | 190 mm / 191 mm (si se supera, sustituir el disco trasero) | 11CJU |
| `brakes.pb_shoe_lining_standard / _min` | 3,5 mm / 1,5 mm | 11CJU |
| `brakes.pb_shoe_contact_test` | Prueba de tiza en la superficie interna del disco | 11CJU |
| `brakes.pb_shoes_replace_both_sides` | Sustituir siempre ambas zapatas si desgaste desigual | 11CJU |
| `brakes.pb_adjuster_return_notches` | Expandir hasta bloquear y retornar 10 muescas | 11CJL; 13YNK |
| `brakes.pb_lever_travel` | 7 a 8 muescas a 200 N (20 kgf, 45,0 lbf) | 11CJL; 13YNK |
| `brakes.pb_warning_lamp` | Indicador de advertencia al primer clic | 11CJL |
| `brakes.pb_adjuster_nut_torque` | Sin par especificado (H-24) | 11CJL |
| `brakes.rear_pad_shim_orientation` | Calce antichirrido n.º 1 con la flecha hacia arriba | 13YOL |
| `brakes.rear_pad_grease` | Grasa para frenos de disco en pastilla y calce n.º 1 | 13YOL |
| `brakes.bleed_screw_torque_opposed` | 20 N·m (204 kgf·cm, 15 ft·lbf) | 13YQY; 14D0Q; 14D94 |
| `brakes.brake_line_bleed_order / service_fluid_precondition` | FR→FL→TR→TD de dentro hacia fuera; P + freno de estacionamiento | 13YQY; 11CIP |
| `brakes.fluid_spec / brakes.fluid_level_limits` | DOT 3 (RM) o DOT 3/4 (OM); nivel MIN–MAX sin volumen | 11CIR; 13YQY; S-012 p. 561 |
| `wheels.nut_torque (verified)` | 120 N·m (1224 kgf·cm, 89 ft·lbf) | S-012 p. 562; RM 13YOL, 11CJL, 11CC3, 14D94 |

## 5. Verificación final (esquema)

- Tambor y zapatas inspeccionados; ajuste realizado con retorno de 10 muescas y tapón colocado (ambos lados).
- Pinzas apretadas a 73 N·m; pastillas y calces instalados (n.º 1 con la flecha hacia arriba); mangueras a 26 N·m con juntas y perno nuevos.
- Purga en las cuatro ruedas y tapones a 20 N·m; sin fugas y nivel MIN–MAX.
- Recorrido de la palanca del freno de estacionamiento de 7 a 8 muescas a 200 N y testigo de advertencia al primer clic.
- Ruedas apretadas a 120 N·m; `final_checks` completos y `safety_gate` de vehículo en el suelo, freno y palanca en P.

## 6. Huecos, erratas y reservas declaradas

- H-19: el tema 13YOL dice «Instale el nuevo disco delantero en el cubo del eje» en el paso del disco trasero: errata evidente, se lee «trasero»; erratas H-20 (86/88 ft·lbf) y H-21 (filas de flotantes sin etiquetar en 14D94).
- H-24: no hay par para la tuerca de ajuste del freno de estacionamiento; no se inventa.
- Sustitución de zapatas (13YNH/13YNK, SST 09921-00011 y 09718-00011, arandela nueva): condicional y fuera del borrador (decisión 2026-12-19); sin piezas OEM (H-8).
- H-2, H-3/H-23, H-4/H-32 y H-14/H-15: líquido único, nivel textual sin volumen, sin tolerancias y GTS fuera de alcance.
- H-29: tubo rígido sin procedimiento ni par; solo inspección (14FFU).
- H-31: reparación de la pinza (13YOI/13YOK) fuera de alcance.
- H-17: la app sigue usando el procedimiento de aceite mientras este sea `draft`.

## 7. Trazabilidad de fuente

- **S-021** (fuente acotada RM2098-ES, `review_level: full_text`, `applies_to_unit: true` con reserva de variante; uso personal, no redistribuible): temas RM1000000013YOG, 13YOH, 13YOJ, 13YOL, 13YNK, 13YNM, 11CJU, 11CJL, 11CC3, 13YQY, 11CIP, 11CIR, 14D93, 14D94, 11BNG y 14FFU.
- **S-020** (RM2098-ES, puntos de elevación RM1000000011BNH) y **S-012** (OM18092S p. 394, p. 561, p. 562) para la elevación, el líquido y los pares verificados `wheels.nut_torque` y `wheels.tire_pressure_cold`.
- Asset 2D del borrador: `assets/gt86-brakes-2d.svg` (obra original del proyecto; licencia registrada en `assets/licenses.yaml`, uso interno/local, no redistribuir), nodos `lift_point`, `wheel`, `tire`, `disc`, `caliper`, `pads`, `shims`, `pad_hardware`, `hose`, `hose_union`, `hose_clip`, `rigid_pipe`, `pb_shoes`, `pb_plug`, `pb_lever`, `fluid_reservoir`, `bleed_screw`, `brake_circuit`, `tpws_valve`, `hub`.
- No se reproducen ilustraciones de Toyota (entre otras C378335E01, C378336E01, C224078, C221582E05); solo resúmenes propios con localización.

## 8. Criterios para pasar a `review`

- [x] Dictamen de verificación de las specs nuevas emitido el 2026-12-19 (76 `verified`, 7 `unverified`, 1 `quarantine`; docs/reviews/2026-12-19-dictamen-specs-nuevas-segunda-vertical-gt86.md); pendiente el dictamen del procedimiento.
- [ ] Revisión de Mavis (tester) con evidencia reproducible y promoción controlada posteriores; la promoción vigente del pack y de `maint.oil_and_filter` no se altera.
- [ ] Cierre de los huecos y discrepancias H-* declarados y resolución de piezas sin número OEM (H-8).
- [ ] Esquema 2D revisado/refinado por el Diseñador de Taller 3D si la vertical pasa a ejecutable.
