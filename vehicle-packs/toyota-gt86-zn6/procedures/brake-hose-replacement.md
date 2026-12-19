# Sustitución de mangueras flexibles de freno (delanteras y traseras), con clip, juntas y perno de unión nuevos, y purga · GT86 ZN6

> **Estado:** `draft` · **`executable: false`** · procedimiento `brake.hose_replacement` · **Contrato v0.2** · Riesgo: alto (high) · **Borrador de la segunda vertical (ticket GT-173, 2026-12-19)** por el Archivista GT86. Dictamen de Mavis (tester) de 2026-12-19 aplicado (`docs/reviews/2026-12-19-dictamen-specs-nuevas-segunda-vertical-gt86.md`): de las 84 specs nuevas, 76 pasan a `verified`, 7 siguen `unverified` y 1 queda en `quarantine`; el procedimiento sigue **`draft` / `executable: false`** a la espera de la revisión de Mavis (tester) y de la promoción controlada. **Uso interno de simulación; no es una guía de taller real.**
> **Reservas declaradas:** variante seleccionada por equipamiento y metadatos `term-date-from` (regla inferida, no documentada en el manual; sin confirmación oficial de Toyota por VIN; H-12); la sustitución del tubo rígido no es modelable (H-29, abierto); piezas sin número OEM (H-8); discrepancia H-2 resuelta por el dictamen de 2026-12-19; H-4, H-20 y H-32 se mantienen como reservas de modelado.

## 1. Objetivo

Sustituir las cuatro mangueras flexibles de freno (delantera n.º 1 y trasera, en ambos lados) con clip nuevo, 2 juntas nuevas y perno de unión nuevo por conexión a pinza; apretar la tuerca de unión al tubo (15 N·m), la fijación (33 N·m) y el perno de unión (26 N·m); purgar el circuito y dejar el vehículo en condiciones seguras.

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
- Paso común de drenaje bajo el vehículo (`drain`; precondición del estado protegido) y, después, cuatro esquinas desplegadas sin bucles (delantera izquierda, delantera derecha, trasera izquierda, trasera derecha): extraer rueda, soltar y retirar la manguera (perno de fijación, perno de unión y 2 juntas, tuerca de unión al tubo con SST 09017-1C100 de 10 mm y llave, retirando el clip), instalar la manguera nueva con clip nuevo, apretar la tuerca de unión al tubo (15 N·m, fórmula de par `brakes.hose_union_nut_wrench_formula`), apretar la fijación al amortiguador delantero o soporte trasero (33 N·m), conectar y apretar el perno de unión a la pinza con 2 juntas y perno nuevos (26 N·m), nivel MIN–MAX, purga FR→FL→TR→TD de dentro hacia fuera con gates P y palanca en P (tapones 20 N·m), fugas y nivel, colocar y apretar rueda (120 N·m). Todos con precondición del estado protegido y `safety_gate == true`.
- `lower_vehicle_and_remove_jack_stands` (`lower_vehicle`, mismos `support_points`): desactiva el estado protegido con efecto `value: false`.
- `final_verification` y `final_checks`: `safety_gate` `vehicle.supported_on_jack_stands == false`, `vehicle.parking_brake_set == true` y `vehicle.shift_in_park == true`.
- **Recuento:** 53 pasos (2 comunes + drenaje + 12 por esquina × 4 + bajada + verificación final). Sin bucles ni ramas: los lados y esquinas se despliegan; estados compartidos de líquido/purga/fugas/nivel; sin check `measurement` numérico (H-4/H-32) ni `fill` con volumen inventado (H-23).

## 4. Especificaciones usadas (todas candidatas `unverified`, salvo indicación)

| Spec | Valor | Localización |
|---|---|---|
| `brakes.front_hose_to_brake_tube_torque / rear_…` | 15 N·m (155 kgf·cm, 11 ft·lbf), con llave de tuercas de unión | 11CJ9; 11CJI; 14D0K; 14D94 |
| `brakes.front_hose_to_damper_torque` | 33 N·m (337 kgf·cm, 24 ft·lbf) | 11CJ9; 14D0K |
| `brakes.rear_hose_to_bracket_torque` | 33 N·m (337 kgf·cm, 24 ft·lbf) | 11CJI; 14D94 |
| `brakes.front_hose_union_bolt_torque` | 26 N·m (265 kgf·cm, 19 ft·lbf) | 13XHP; 14D0K; 11CJ9 |
| `brakes.rear_hose_union_bolt_torque` | 26 N·m (265 kgf·cm, 19 ft·lbf) | 13YOL; 14D94 |
| `brakes.hose_new_consumables` | Clip nuevo; 2 juntas y perno de unión nuevos; no reutilizar clips ni abrazaderas | 11CJ9; 11CJI; 11CIN; 11CIL |
| `brakes.hose_installation_cautions` | Sujetar con llave; no doblar ni dañar el tubo; sin torsiones; sin aceite/grasa; tubo por el centro de los ojales | 11CJB; 11CJ9; 11CJK; 11CJI; 11CIN |
| `brakes.hose_union_nut_wrench_formula` | T' = (L2/(L1+L2)) × T | 11CJ9; 11CJI; 11BNG |
| `brakes.hose_sst_10mm` | SST 09017-1C100 (llave de tuercas de unión de 10 mm) | 11CJ9; 11CJI; 14D21; 11BPO |
| `brakes.hose_inspection_criteria` | Inspección con espejo y luz; daños, fugas, torsiones… | 14FFU |
| `brakes.rigid_pipe_replacement` | Sin procedimiento, pares ni piezas (H-29) | 11CIN; 11CIO |
| `brakes.bleed_screw_torque_opposed` | 20 N·m (204 kgf·cm, 15 ft·lbf) | 13YQY; 14D0Q; 14D94 |
| `brakes.brake_line_bleed_order / service_fluid_precondition` | FR→FL→TR→TD de dentro hacia fuera; P + freno de estacionamiento; no accionar con aire | 13YQY; 11CIP |
| `brakes.fluid_spec / brakes.fluid_level_limits` | DOT 3 (RM) o DOT 3/4 (OM); nivel MIN–MAX sin volumen | 11CIR; 13YQY; S-012 p. 561 |
| `wheels.nut_torque (verified)` | 120 N·m (1224 kgf·cm, 89 ft·lbf) | S-012 p. 562; RM 11CJI, 13YOL, 13XHP, 14D0K |

## 5. Verificación final (esquema)

- Cuatro mangueras nuevas con clip nuevo, 2 juntas nuevas y perno de unión nuevo en cada pinza.
- Tuercas de unión a 15 N·m; fijaciones a 33 N·m; pernos de unión a 26 N·m.
- Purga realizada en las cuatro ruedas y tapones a 20 N·m; sin fugas y nivel MIN–MAX.
- Ruedas apretadas a 120 N·m; mangueras sin torsiones y sin contacto con aristas, piezas móviles o el escape.
- `final_checks` con los 16 estados de esquinas y los 4 compartidos a `true`; `safety_gate` vehículo en el suelo, freno y palanca en P.

## 6. Huecos, erratas y reservas declaradas

- H-29: no hay procedimiento ni par para la tubería rígida independiente de la manguera; solo precauciones (11CIN) y diagrama (11CIO). No se modela sustitución.
- H-8: piezas sin número OEM (mangueras, perno de unión, juntas, clip).
- H-2: líquido DOT 3 (RM) frente a DOT 3 o DOT 4 (OM18092S p. 561); spec única `brakes.fluid_spec`.
- H-3/H-23: sin capacidad de líquido; nivel textual sin `fill` con volumen inventado.
- H-4/H-32: sin tolerancias para `measurement`.
- H-20: erratas de conversión en 11CJI (88 ft·lbf) y 14D0Q (86 ft·lbf); prevalece 120 N·m y 89 ft·lbf.
- H-14/H-15: GTS (purga del actuador, comprobación VSC) fuera de alcance.
- H-17: la app sigue usando el procedimiento de aceite mientras este sea `draft`.

## 7. Trazabilidad de fuente

- **S-021** (fuente acotada RM2098-ES, `review_level: full_text`, `applies_to_unit: true` con reserva de variante; uso personal, no redistribuible): temas RM1000000011CJA, 11CJB, 11CJ9, 11CJJ, 11CJK, 11CJI, 11CIN, 11CIO, 11CIL, 11BNG, 14D0K, 14D94, 14D21, 11BPO, 13YQY, 11CIP, 11CIR y 14FFU.
- **S-020** (RM2098-ES, puntos de elevación RM1000000011BNH) y **S-012** (OM18092S p. 394, p. 561, p. 562) para la elevación, el líquido y los pares verificados `wheels.nut_torque` y `wheels.tire_pressure_cold`.
- Asset 2D del borrador: `assets/gt86-brakes-2d.svg` (obra original del proyecto; licencia registrada en `assets/licenses.yaml`, uso interno/local, no redistribuir), nodos `lift_point`, `wheel`, `tire`, `disc`, `caliper`, `pads`, `shims`, `pad_hardware`, `hose`, `hose_union`, `hose_clip`, `rigid_pipe`, `pb_shoes`, `pb_plug`, `pb_lever`, `fluid_reservoir`, `bleed_screw`, `brake_circuit`, `tpws_valve`, `hub`.
- No se reproducen ilustraciones de Toyota (entre otras C378335E01, C378336E01, C224078, C221582E05); solo resúmenes propios con localización.

## 8. Criterios para pasar a `review`

- [x] Dictamen de verificación de las specs nuevas emitido el 2026-12-19 (76 `verified`, 7 `unverified`, 1 `quarantine`; docs/reviews/2026-12-19-dictamen-specs-nuevas-segunda-vertical-gt86.md); pendiente el dictamen del procedimiento.
- [ ] Revisión de Mavis (tester) con evidencia reproducible y promoción controlada posteriores; la promoción vigente del pack y de `maint.oil_and_filter` no se altera.
- [ ] Cierre de los huecos y discrepancias H-* declarados y resolución de piezas sin número OEM (H-8).
- [ ] Esquema 2D revisado/refinado por el Diseñador de Taller 3D si la vertical pasa a ejecutable.
