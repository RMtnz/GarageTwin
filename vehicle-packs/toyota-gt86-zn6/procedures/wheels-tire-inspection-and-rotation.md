# Inspección de neumáticos y llantas, presiones, rotación e inspección de mangueras/conductos y freno de estacionamiento (sin abrir circuito) · GT86 ZN6

> **Estado:** `draft` · **`executable: false`** · procedimiento `wheels.tire_inspection_and_rotation` · **Contrato v0.2** · Riesgo: medio (medium) · **Borrador de la segunda vertical (ticket GT-173, 2026-12-19)** por el Archivista GT86. Dictamen de Mavis (tester) de 2026-12-19 aplicado (`docs/reviews/2026-12-19-dictamen-specs-nuevas-segunda-vertical-gt86.md`): de las 84 specs nuevas, 76 pasan a `verified`, 7 siguen `unverified` y 1 queda en `quarantine` (el procedimiento referencia `wheels.rotation_pattern`, que sigue `unverified` por el hueco H-33; `wheels.runout_max_steel` queda en `quarantine` por el conflicto H-18); el procedimiento sigue **`draft` / `executable: false`** a la espera de la revisión de Mavis (tester) y de la promoción controlada. **Uso interno de simulación; no es una guía de taller real.**
> **Reservas declaradas:** variante seleccionada por equipamiento y metadatos `term-date-from` (regla inferida, no documentada en el manual; sin confirmación oficial de Toyota por VIN; H-12); el patrón de rotación es una inferencia de la ilustración C224078 (H-33, abierto; spec `wheels.rotation_pattern` unverified); `wheels.runout_max_steel` queda en `quarantine` (H-18, no aplica a la unidad); el equilibrado es un paso opcional; la inspección de cubos queda fuera (H-28); la profundidad de dibujo no se modela (H-25); TPWS solo como aviso (H-26).

## 1. Objetivo

Comprobar las presiones en frío de los cuatro neumáticos (215/45R17 87W: 240 kPa delante y detrás), inspeccionar neumáticos y llantas, comprobar el descentramiento de las ruedas, equilibrar de forma opcional, rotar los neumáticos, inspeccionar mangueras/conductos y comprobar el freno de estacionamiento, sin abrir el circuito hidráulico.

## 2. Condiciones previas y seguridad (gate de entrada)

- [ ] **Vehículo sin carga** antes de elevarlo — RM2098-ES RM1000000011BNH, bnh:39 (S-020; spec verificada `lift.rm2098_lift_precautions`). Gate `vehicle.unloaded` en `prepare_vehicle` y en `place_jack_stands`.
- [ ] Vehículo sobre terreno nivelado y estable, con el **freno de estacionamiento firmemente accionado** y la palanca en **P** (6AT) — OM18092S p. 394 (S-012; decisión QA 2026-12-17) —, motor apagado y **calzos obligatorios** en las ruedas que permanezcan en el suelo (RM1000000011BNH, bnh:64).
- [ ] Elevación con gato hidráulico de taller y **soportes de gato** con protección de goma exactamente en las posiciones especificadas: spec verificada `lift.support_points.jack_stand_locations_rm2098` (S-020; tema RM1000000011BNH e ilustración D105260E01 revisada visualmente sin reproducirla; sin escala, no se derivan distancias). El gato no es soporte de trabajo; nunca trabajar con el vehículo sostenido solo por el gato.
- [ ] EPI y herramientas de seguridad: guantes y ropa adecuados; llave dinamométrica; base magnética del indicador lejos del cubo/cojinete y del sensor de velocidad.
- [ ] Precondición de servicio: solo personal con formación; este simulador ensaya la secuencia y los gates, no sustituye al taller.

## 3. Modelo de fases y gates (contrato v0.2)

- `prepare_vehicle` (`verify`, `checks: []`, `safety_gate: false`): activa los seis estados auxiliares `vehicle.parking_brake_set`, `vehicle.shift_in_park`, `vehicle.engine_off`, `vehicle.level_hard_surface`, `vehicle.wheel_chocks_placed` y `vehicle.unloaded`.
- `place_jack_stands` (`place_tool`; `tool: tool.jack_stands`, `tool_required`, seis `safety_gate`): exige los seis auxiliares y activa el estado protegido `vehicle.supported_on_jack_stands = true` con `parameters.support_points: @spec(lift.support_points.jack_stand_locations_rm2098)`.
- Pasos previos en el suelo: preparar el vehículo tal como se describe en el paso común (`prepare_vehicle`) y comprobar presiones en frío (`wheels.tire_pressure_cold`, verificado; tabla `wheels.tire_pressure_table`) e inspeccionar visualmente neumáticos y llantas (sin umbral de dibujo, H-25).
- Pasos bajo el vehículo tras `place_jack_stands`: descentramiento de ruedas (aluminio 1,0 mm; acero H-18 no aplicable), equilibrado opcional (`optional: true`; residual ≤ 10,0 g), rotación (inferencia H-33), tuercas a 120 N·m, inspección de mangueras y conductos (`brakes.hose_inspection_criteria`; H-29 sin sustitución), comprobación del recorrido de la palanca del freno de estacionamiento (7–8 muescas a 200 N) y del testigo.
- `lower_vehicle_and_remove_jack_stands` (`lower_vehicle`, mismos `support_points`): desactiva el estado protegido con efecto `value: false`.
- `final_verification` y `final_checks`: `safety_gate` `vehicle.supported_on_jack_stands == false`, `vehicle.parking_brake_set == true` y `vehicle.shift_in_park == true`.
- **Recuento:** 12 pasos (1 opcional); no incluye la inspección de cubos (H-28) ni la inicialización/registro TPWS con GTS (H-26). Sin bucles ni ramas: los lados y esquinas se despliegan; estados compartidos de líquido/purga/fugas/nivel; sin check `measurement` numérico (H-4/H-32) ni `fill` con volumen inventado (H-23).

## 4. Especificaciones usadas (todas candidatas `unverified`, salvo indicación)

| Spec | Valor | Localización |
|---|---|---|
| `wheels.tire_pressure_cold (verified)` | 240 kPa (2,4 bar, 35 psi) delante y detrás para 215/45R17 87W | S-012 p. 562; RM 11CFA, 11BSL |
| `wheels.tire_pressure_table` | 205/55R16 91V: 240/240; 215/45R17 87W: 240/240; T135/80D16 101M: 420/420 kPa | 11CFA; 11BSL |
| `wheels.runout_max_aluminum` | 1,0 mm (0,0394 in.) vertical y lateral | 11CFA; 11BSL |
| `wheels.runout_max_steel` | Conflicto: 2,0 mm (11CFA) frente a 1,5 mm (11BSL); no aplica (H-18) | 11CFA; 11BSL |
| `wheels.balance_max_residual` | 10,0 g (0,0220 lb) o menos | 11CFA; 11BSL |
| `wheels.rotation_maintenance` | Rotación de neumáticos (mantenimiento); par 120 N·m | 11BTR; 11CFA |
| `wheels.rotation_pattern` | Inferencia de C224078: cruzado en X (H-33) | 11CFA ilustración C224078 |
| `wheels.equipment` | Manómetro, indicador de cuadrante con base magnética, equilibrador de ruedas, llave dinamométrica | 11BPF |
| `wheels.tpws_notes` | Válvula/transmisor; inicialización con interruptor de reinicio; registro con GTS fuera de alcance | 11CE8; 11CES; 11CEP |
| `brakes.hose_inspection_criteria` | Inspección con espejo y luz; ruedas giradas a tope; daños, fugas, torsiones, abrazaderas firmes… | 14FFU |
| `brakes.pb_lever_travel / brakes.pb_warning_lamp` | 7 a 8 muescas a 200 N (20 kgf, 45,0 lbf); testigo al primer clic | 11CJL |
| `wheels.nut_torque (verified)` | 120 N·m (1224 kgf·cm, 89 ft·lbf) | S-012 p. 562; RM 11CFA, 11CJL, 11CBU, 11CC3 |

## 5. Verificación final (esquema)

- Presiones de los cuatro neumáticos a 240 kPa en frío; neumáticos y llantas inspeccionados.
- Descentramiento de ruedas comprobado (aluminio 1,0 mm); rotación realizada y tuercas a 120 N·m.
- Mangueras y conductos inspeccionados; recorrido de la palanca del freno de estacionamiento de 7 a 8 muescas a 200 N y testigo al primer clic.
- Aviso TPWS: inicialización con interruptor de reinicio tras ajustar la presión; registro con GTS fuera de alcance (H-26).
- `final_checks` no exige el equilibrado (opcional); `safety_gate` de vehículo en el suelo, freno y palanca en P.

## 6. Huecos, erratas y reservas declaradas

- H-33: el texto de 11CFA no describe el patrón de rotación; la lectura de la ilustración C224078 (cruzado en X) es una inferencia a contrastar y no se declara verificada.
- H-18: discrepancia del descentramiento máximo de llanta de acero entre 11CFA y 11BSL; no aplica a la unidad (llanta de aluminio 17×7,5J, S-013); la fila de acero no se usa.
- H-25: sin profundidad mínima de dibujo de neumático en los temas revisados; el OM18092S no está en la biblioteca del workspace; no se modela umbral.
- H-26: inicialización del TPWS con el interruptor de reinicio (GTS para confirmar) y registro de ID con GTS fuera de alcance; solo aviso textual.
- H-28: inspección de cubos (holgura/descentramiento 0,05/0,05 mm) excluida por decisión de Mavis; va en las verticales de frenos.
- H-29: sustitución de tubería rígida no modelable (solo inspección).
- H-4/H-32: sin tolerancias para `measurement`; comparaciones en texto con las specs.
- H-17: la app sigue usando el procedimiento de aceite mientras este sea `draft`.

## 7. Trazabilidad de fuente

- **S-021** (fuente acotada RM2098-ES, `review_level: full_text`, `applies_to_unit: true` con reserva de variante; uso personal, no redistribuible): temas RM1000000011CFA, 11BSL, 11BPF, 11BTR, 14FFU, 11CIN, 11CIL, 11CJL, 11CJU, 11CE8/11CES/11CEP (TPWS) y 11IEQ (referencia).
- **S-020** (RM2098-ES, puntos de elevación RM1000000011BNH) y **S-012** (OM18092S p. 394, p. 561, p. 562) para la elevación, el líquido y los pares verificados `wheels.nut_torque` y `wheels.tire_pressure_cold`.
- Asset 2D del borrador: `assets/gt86-brakes-2d.svg` (obra original del proyecto; licencia registrada en `assets/licenses.yaml`, uso interno/local, no redistribuir), nodos `lift_point`, `wheel`, `tire`, `disc`, `caliper`, `pads`, `shims`, `pad_hardware`, `hose`, `hose_union`, `hose_clip`, `rigid_pipe`, `pb_shoes`, `pb_plug`, `pb_lever`, `fluid_reservoir`, `bleed_screw`, `brake_circuit`, `tpws_valve`, `hub`.
- No se reproducen ilustraciones de Toyota (entre otras C378335E01, C378336E01, C224078, C221582E05); solo resúmenes propios con localización.

## 8. Criterios para pasar a `review`

- [x] Dictamen de verificación de las specs nuevas emitido el 2026-12-19 (76 `verified`, 7 `unverified`, 1 `quarantine`; docs/reviews/2026-12-19-dictamen-specs-nuevas-segunda-vertical-gt86.md); pendiente el dictamen del procedimiento.
- [ ] Revisión de Mavis (tester) con evidencia reproducible y promoción controlada posteriores; la promoción vigente del pack y de `maint.oil_and_filter` no se altera.
- [ ] Cierre de los huecos y discrepancias H-* declarados y resolución de piezas sin número OEM (H-8).
- [ ] Esquema 2D revisado/refinado por el Diseñador de Taller 3D si la vertical pasa a ejecutable.
