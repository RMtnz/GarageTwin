# 01 · Plan de acción

> **Nota de alcance vigente (2026-12-15):** este plan se redactó para el GT86 2019. Por decisión del usuario, el GT86 real queda aparcado (G0 PARTIAL, sin manual de servicio europeo) y el **Subaru BRZ 2020 (ZC6, EE. UU., 6AT/FA20)** pasa a ser el **modelo de trabajo inicial** (ADR-0008), con la prioridad «G0-BRZ y núcleo». Donde este documento dice «GT86» o «tu GT86», la ejecución actual se refiere al pack de trabajo BRZ 2020; el pack GT86 se conserva congelado. La hoja de ruta y el backlog vigentes están en `docs/04-hoja-de-ruta.md` y `docs/08-backlog-mvp.md`.

## 1. Objetivo y estrategia

**North star:** que una persona pueda ensayar en GarageTwin un trabajo de mantenimiento o diagnóstico sobre su GT86, entender cada decisión y llegar al coche real con una checklist correcta y sin saltarse ningún paso crítico.

**Estrategia de ejecución:**

1. **Vertical slice primero.** Un solo trabajo (aceite y filtro), un solo vehículo, de principio a fin, con calidad de producto real.
2. **Contenido y motor antes que gráficos.** La verdad del pack y la lógica determinista son el producto; el 3D es una mejora progresiva.
3. **2D siempre funcional, 3D cuando aporte.** Ningún asset 3D bloquea una puerta de salida.
4. **Todo dato crítico con fuente o bloqueado.** La seguridad se diseña como regla del motor, no como consejo en un banner.
5. **Local-first y sin dependencias de nube.** La app funciona sin conexión; la IA no es requisito del MVP.

## 2. Frentes de trabajo y responsables

| Frente | Resultado esperado | Líder | Apoyo |
|---|---|---|---|
| **F0 · Producto e integración** | Alcance, prioridades, decisiones, entregables y revisión semanal | Mavis | Todos |
| **F1 · Verdad del vehículo** | Vehicle Pack GT86 v0.1 con fuentes, especificaciones y procedimientos | Archivista GT86 | Verificador |
| **F2 · Núcleo de simulación** | `sim-core` + `pack-compiler` deterministas, validados y probados | Arquitecto del Simulador | Verificador |
| **F3 · Experiencia de taller** | App shell, workspace de trabajo, visor 2D y luego 3D, accesibilidad | Diseñador de Taller 3D | Arquitecto |
| **F4 · Diagnóstico** | Caso P0301 formativo, ECU simulada y captura OBD de solo lectura | Ingeniero de Diagnóstico OBD | Arquitecto, Archivista |
| **F5 · Confianza y entrega** | Auditoría de fuentes/seguridad, pruebas E2E, instalador Windows, release notes | Verificador de Seguridad y Calidad | Mavis |

Ningún frente empieza una funcionalidad nueva si el pack no valida o si la puerta anterior está abierta con fallos críticos.

## 3. Primeros 14 días (Fase 0 y arranque del Tramo 1)

### Días 1–2 · Verdad mínima de la unidad y del proyecto
- [x] El usuario aporta datos parciales (mercado España, transmisión automática) y confirma el año **2019**; aporta primero OM18075S (oficial Toyota Europe en español, edición 2016–2017 anterior a la unidad) y dos datasets locales (PartsList 2012–2015 y manual del BRZ 2020), y después el **manual aplicable OM18092S** (S-012, 584 pág., revisado a texto completo) y el **Toyota Techdoc de la unidad** (S-013; 6AT confirmada, frenos Brembo, neumáticos 215/45R17 87W sobre 17×7,5J); el VIN se guarda solo en local. Faltan mes de primera matriculación, acabado, kilometraje, modificaciones e historial.
- [x] Archivista GT86 actualiza `vehicle.yaml`, `pack.yaml`, `sources.yaml` (S-001…S-013; S-012 OM18092S aplicable, S-013 ficha de unidad; S-009 OM18075S como referencia histórica), el README del pack y el borrador de aceite; el Verificador los audita el 2026-12-15 (informe `docs/reviews/2026-12-15-g0-revision-om18092s.md`): 9 especificaciones de S-012 pasan a `verified` con `conditions`; 8 siguen `unverified`; G0 = PARTIAL.
- [x] Mavis fija el alcance del MVP y crea el backlog inicial con [08-backlog-mvp.md](08-backlog-mvp.md).
- [x] Arquitecto del Simulador registra ADR-0001 (stack y límites del núcleo), ADR-0002 (formato del pack) y el resto de decisiones (ADR-0003…ADR-0006). _(Hecho el 2026-12-15: ADR-0001…ADR-0006 en `docs/adr/` y esquema JSON v0.1 + guía del compilador en `docs/schemas/`, validado contra `pack.yaml`, `vehicle.yaml` y `sources.yaml` con 0 errores; revisión del Verificador el 2026-12-15: **PARTIAL** inicial (Q-01…Q-09); enmiendas de contrato aplicadas para cerrar Q-01…Q-08 y cierre verificado con **PASS** el mismo día (`docs/reviews/2026-12-15-esquema-v0.1-adr-revision-cierre-final.md`); implementación en código pendiente.)_
- [ ] **Salida:** perfil de unidad con huecos explícitos y alcance congelado.

### Días 3–5 · Fuentes y especificaciones del trabajo de aceite
- [x] Archivista GT86 registra el manual aplicable **OM18092S** (S-012; español, 584 pág., desde 10/2017) y el plan de mantenimiento candidato (S-005). OM18075S (S-009) queda como referencia histórica de la edición 2016–2017 anterior.
- [ ] Para el cambio de aceite y filtro: capacidad, tipo/viscosidad, tapón de vaciado, filtro, junta, pares de apriete, herramientas y puntos de elevación. _Parcial: OM18092S (S-012, aplicable con reserva P2-1; datos verificados por el Verificador el 2026-12-15) cubre calidad/viscosidad y capacidad (pp. 554–555, 584), nivel y añadido (pp. 396–398), advertencias de elevación y precondición freno/palanca (pp. 393–394), líquido de frenos DOT 3/DOT 4 (pp. 560–561), tuercas de rueda 120 N·m y presión 240 kPa (p. 562) y residuos (p. 398). Faltan pares del tapón/filtro/unión, números de pieza, herramientas/SST, puntos de soporte con soportes de gato y secuencia de cambio (solo pistas no verificadas: RM2760U de EE. UU. y PartsList 2012–2015)._ 
- [ ] Cada dato queda `verified` con localización, o `unverified` bloqueado con una petición concreta. _En curso: 9 especificaciones de OM18092S (S-012, fuente aplicable) extraídas con página y verificadas por el Verificador el 2026-12-15 (informe `docs/reviews/2026-12-15-g0-revision-om18092s.md`), con `conditions` y reserva P2-1; candidatos de la pista RM2760U y del PartsList marcados `unverified` y bloqueados; el conflicto de precondición de elevación (freno/palanca) quedó resuelto por OM18092S p. 394 (freno accionado y palanca P/R) y la pista XF8S de EE. UU. se descarta por no aplicable._
- [ ] Si falta el manual de servicio, se decide cómo obtenerlo (suscripción oficial, compra o acceso del usuario) antes de seguir. _Usuario sin acceso a toyota-tech.eu por ahora (2026-12-15); no se compra nada. Ruta cuando convenga: toyota-tech.eu (suscripción por horas/día; RM, NCF, EWD y SDS del GT86 ZN6 europeo aplicables a 2019). Los enlaces no oficiales y datasets aportados (RM2760U de EE. UU., PartsList 2012–2015, manual del BRZ 2020 y EWD del BRZ 2018) se usan solo como pista, no como fuente. Plan B activo: el manual del propietario aplicable (OM18092S, S-012) ya está registrado y verificado; queda construir biblioteca/checklist 2D y desarrollo fail-closed mientras llega el manual de servicio._
- [ ] **Salida:** checklist de especificaciones del aceite con semáforo verde/rojo por dato.

### Días 6–8 · Contrato, motor y primera prueba de concepto
- [ ] Arquitecto del Simulador implementa esquemas v0.1, compilador/validador y la máquina de estados mínima: seleccionar herramienta, acción, precondición, efecto, medición y gate de seguridad.
- [ ] El procedimiento de aceite se porta a `procedures/cambio-aceite-y-filtro.md`; los datos críticos se referencian como `@spec(...)`, nunca se copian a mano.
- [ ] Pruebas unitarias: camino feliz, falta de soporte seguro, par ausente, herramienta incorrecta, dato sin verificar.
- [ ] **Salida:** sesión de aceite ejecutable por línea de comandos o test, con replay determinista.

### Días 9–10 · Primera experiencia de taller
- [ ] Diseñador de Taller 3D construye el shell de la app y el workspace: pasos a la izquierda, visor 2D al centro, herramientas/piezas/especificaciones a la derecha.
- [ ] Visor 2D esquemático con hotspots enlazados a `part_id`; estados de bloqueo, error y éxito; navegación por teclado.
- [ ] Informe de sesión en Markdown/JSON con pasos, mediciones, errores y fuentes.
- [ ] **Salida:** vertical slice usable de principio a fin en modo guiado.

### Días 11–12 · Diagnóstico y biblioteca: diseño, no implementación todavía
- [ ] Ingeniero de Diagnóstico OBD entrega el diseño del caso P0301: objetivo, datos sintéticos, causa oculta, pruebas, evidencias y límites; etiqueta "sintético, no validado" hasta revisión.
- [ ] Archivista GT86 define el índice de biblioteca y qué documentos son enlazables, resumibles o privados.
- [ ] **Salida:** especificación del caso y del índice listas para el Tramo 3.

### Días 13–14 · Revisión de G0 y corte de avance de G1
- [ ] Verificador de Seguridad y Calidad audita fuentes del aceite, gates, referencias y pruebas; emite PASS/FAIL/PARTIAL. G0 se declara cerrada o se corrige antes de continuar.
- [ ] Sesión de juego/prueba interna: ¿se entiende qué hacer sin leer un párrafo?, ¿el bloqueo de seguridad se entiende?, ¿el informe sirve para el taller real?
- [ ] Se corrigen bloqueantes, se actualizan ADRs y backlog; Mavis confirma G0 y fija el plan para cerrar G1 dentro del Tramo 1 (semanas 2–4).
- [ ] **Salida:** acta de G0, estado de avance hacia G1, lista de correcciones y plan de las dos semanas siguientes.

## 4. Cómo se trabaja cada semana

| Día | Foco | Evidencia que se guarda |
|---|---|---|
| Lunes | Planificación corta: 3–5 objetivos, dependencias, riesgos | Nota de sprint en `docs/sprints/` (se creará con el código) |
| Martes–jueves | Ejecución por frentes; decisiones asíncronas | Commits/archivos, pruebas, actualizaciones del pack |
| Viernes | Demostración, verificación y puerta | Informe del Verificador, acta de decisión, backlog actualizado |

**Revisión de Mavis al cerrar cada hito:** qué se prometió, qué existe de verdad, qué se verificó, qué no, qué decisión falta. Nada se declara terminado solo porque está escrito.

## 5. Reglas de priorización

1. **Seguridad y verdad documental** primero: un dato crítico falso o ausente es un P0.
2. **Desbloquear la vertical slice** antes que añadir alcance lateral.
3. **Quitar trabajo** antes que añadir: si una función no acerca al usuario a ensayar y ejecutar un trabajo, se pospone.
4. **3D no bloquea 2D**: si un asset tarda, se publica la experiencia 2D y el 3D se activa cuando esté licenciado y validado.
5. **Sin fuente, no hay número**: los números críticos nunca se estiman "a ojo".

## 6. Definición de Preparado (DoR) y Terminado (DoD)

**DoR de un ticket**
- Objetivo y usuario afectado claros.
- Criterio de aceptación verificable.
- Dependencias de datos/fuentes identificadas.
- Responsable único y archivo(s) que puede tocar.
- Riesgo de seguridad evaluado (ninguno / medio / alto).

**DoD de un ticket**
- Implementado o documentado según su naturaleza.
- Criterio de aceptación demostrado con evidencia (prueba, captura, validación de pack o revisión).
- Referencias, fuentes y estados actualizados.
- Sin datos personales, secretos ni assets sin licencia.
- Revisado por el Verificador cuando toque seguridad, fuente crítica o puerta de salida.

## 7. Gestión de bloqueos y decisiones

- **Bloqueo técnico:** el agente responsable lo documenta con la condición exacta que falta y una propuesta de alternativa; no rellena con suposiciones.
- **Conflicto entre fuentes:** el dato pasa a `quarantine`, se muestran ambas fuentes y decide el usuario o una fuente primaria más específica.
- **Decisión de producto:** la toma el usuario con recomendación de Mavis. Las decisiones de implementación las toma el responsable técnico y se registran si cambian un contrato.
- **Cambio de alcance:** entra al backlog como propuesta, no se ejecuta hasta desplazar algo de forma explícita.

## 8. Indicadores de avance (no vanidad)

- **Verdad:** % de especificaciones críticas del procedimiento activo en `verified` con localización; objetivo antes de simular: 100 %.
- **Calidad del pack:** errores de validación por release; referencias huérfanas = 0.
- **Simulación:** pruebas de replay determinista en verde; bloqueos de seguridad cubiertos por test = 100 % de los gates del procedimiento.
- **Aprendizaje:** en pruebas internas, el usuario completa el trabajo sin ayuda externa y sin errores críticos de seguridad; los errores de procedimiento se explican por el simulador.
- **Utilidad real:** la checklist exportada se usa en el coche y las diferencias se registran para la siguiente versión.

## 9. Primer encargo a cada agente

| Agente | Encargo inmediato |
|---|---|
| Archivista GT86 | Cerrar la ficha de la unidad y la tabla de verdad documental del cambio de aceite; pedir al usuario los datos faltantes |
| Arquitecto del Simulador | Especificar esquemas v0.1 y máquina de estados; preparar pruebas de seguridad antes de implementar |
| Diseñador de Taller 3D | Wireframe del workspace de taller y del visor 2D; contrato de bindings con el pack |
| Ingeniero de Diagnóstico OBD | Ficha del caso P0301 y modelo de datos de diagnóstico; marcar todo lo sintético |
| Verificador de Seguridad y Calidad | Plan de auditoría para G0 y para la puerta G1; criterios de PASS/FAIL/PARTIAL |
