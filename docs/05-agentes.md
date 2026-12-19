# 05 · Equipo de agentes

> **Actualización (2026-12-19):** el propietario eliminó el agente `qa-safety-verifier` («elimínalo», 2026-12-19 10:21 CET); la verificación y las pruebas las asume **Mavis como tester**. Los informes históricos de `docs/reviews/` se conservan. Las menciones al Verificador en las actas anteriores se mantienen como histórico; la tabla de §1, el flujo y la RACI ya excluyen ese agente.

> **Actualización GT86 (2026-12-19, segunda vertical con dictamen de specs):** el pack `toyota-gt86-zn6` mantiene `maint.oil_and_filter` en `validated`/`executable: true` y suma 4 procedimientos `draft`/`executable: false`; dictamen de Mavis (tester) de 2026-12-19 sobre las 84 specs nuevas: 76 pasan a `verified`, 7 siguen `unverified` y 1 queda en `quarantine` (109 specs: 95 `verified`, 12 `unverified`, 1 `quarantine`, 1 `deprecated`; 3 avisos `E-SPEC-UNVERIFIED` esperados en los borradores; S-015 `applies_to_unit: true` solo para NM1000000013U3Z/NM1000000013U40); `pack_hash 9ffd428fb4f891200bba5b074bd1dcb359c6ebb06b14b5e933ba23fb2ef34e3f`; verificación de borrador previa PASS de Mavis (tester) (0 P0/P1), procedimientos pendientes de revisión y promoción (`docs/reviews/2026-12-19-dictamen-specs-nuevas-segunda-vertical-gt86.md`).

> **Actualización GT86 (2026-12-17):** el pack `toyota-gt86-zn6` está en **`validated` / `executable: true`** (procedimiento `maint.oil_and_filter`, 23 pasos, ninguno opcional; `blocked_by: []`) desde la promoción controlada del 2026-12-17, `pack_hash db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28`, 0 errores / 0 avisos (20 fuentes, 25 specs: 19 `verified`/5 `unverified`/0 `quarantine`/1 `deprecated`, 27 estados, 9 partes, 11 herramientas, 3 consumibles, 1 asset 2D, 4 aproximaciones). Recorrido QA: auditoría de la vertical y de la spec de soportes (`1cd08b05…`, PARTIAL 1 P1/4 P2/7 P3) → correcciones → re-auditoría (`6ce951a8…`, PARTIAL 0 P0/P1/P2; promoción de la spec FAVORABLE) → veredicto separado (`b8cf93d3…`, FAVORABLE CONDICIONADO; P1-N1 de `prepare_vehicle` corregido) → promoción controlada → verificación de cierre CP-H (`9cccafc0…`, PASS técnico y de seguridad, PARTIAL documental por P2-N2/P3-N5/P3-N6, corregidos en la edición editorial CP-I); re-verificación limitada de CP-I (`6a20ce50…`): PASS (0 P0/P1/P2), promoción íntegramente verificada; P3-N7 editorial. La sesión real recorre 23/23 pasos hasta `session_completed`; `tests/gt86-gates.test.ts` cubre gates y fail-closed; la app de escritorio permite seleccionar el GT86 y ejecutar la sesión guiada con el visor 3D fiel. Reservas declaradas: uso interno/simulación (no guía de taller real), perfil de unidad parcial y `FA20` aceptado como inferencia de gama para la simulación por decisión del propietario (confirmación en placa pendiente), limitación 6MT (P2-N1: no se habilita el perfil 6MT ni la edición de perfil), plan de mantenimiento/recordatorio, re-verificación de OM18092S p. 394 con PDF, fidelidad EPC de las cuatro piezas OEM y licencia de publicación del asset 2D. Detalle en `docs/06-documentacion-gt86.md`.

## 1. Equipo creado

Los siguientes agentes están creados y verificados en MiniMax Code. Todos tienen como workspace por defecto este proyecto y leen `AGENTS.md` antes de actuar. Aparecen en la lista de agentes de la app; también puedes pedirme a mí (Mavis) que les asigne trabajo.

| Agente | Nombre técnico | Misión | Dueño de |
|---|---|---|---|
| **Archivista de Vehicle Packs** | `gt86-archivist` | Verdad documental de todos los packs: fuentes, especificaciones, piezas y procedimientos | `vehicle-packs/` (todos los packs) y registro de fuentes |
| **Arquitecto del Simulador** | `sim-core-architect` | Dominio determinista, compilador del pack, reglas, informes y pruebas de núcleo | `packages/sim-core/`, `packages/pack-compiler/`, ADRs de dominio |
| **Diseñador de Taller 3D** | `workshop-ux-3d` | Experiencia de taller, sistema visual, visores 2D/3D, accesibilidad y rendimiento | `apps/desktop/` (presentación), `packages/viewer-2d/`, `packages/viewer-3d/` |
| **Ingeniero de Diagnóstico OBD** | `obd-diagnostics` | ECU simulada, casos de diagnóstico, DTC/PID y OBD-II real de solo lectura | `packages/diag-engine/` y escenarios de diagnóstico |
| **Gestor de Enrutamiento de Modelos** | `model-routing-steward` | Asignación de modelo y esfuerzo por agente (DeepSeek V4.1 Flash / MiniMax M4), coste, calidad, pilotos y reversión | `docs/agent-model-routing.md` y `config.yaml` por agente |

**Apoyo base disponible:** los agentes incorporados `explore` (localizar evidencia), `worker` (producción acotada) y `verifier` (verificación independiente) pueden usarse para tareas concretas cuando aporten; los especializados son los dueños naturales del proyecto.

## 2. Cómo trabaja cada agente

### Archivista de Vehicle Packs (`gt86-archivist`)
- **Primer encargo:** cerrar la documentación del pack BRZ 2020 (G0-BRZ) y mantener el pack GT86 en reactivación conforme a la ADR-0013 (biblioteca TechDoc, fuentes y specs); registrar fuentes oficiales o abiertas y pedir los datos que falten.
- **Entrega:** YAML/Markdown del pack, fuentes registradas, datos verificados, bloqueados y petición concreta.
- **No hace:** código de app, reglas de motor, invención de valores, copiar manuales completos o datos privados en el repo.

### Arquitecto del Simulador
- **Primer encargo:** esquemas v0.1, reglas del compilador, máquina de estados y plan de pruebas de seguridad; esqueleto del núcleo (entregado en la fase (b) del ADR-0008 como `pack-compiler` y `sim-core` con fixture sintético, sin esperar al cierre de G0-BRZ).
- **Entrega:** contratos, código puro, pruebas, ADRs, errores accionables.
- **No hace:** UI, estilos, datos del coche sin fuente, hardcodear especificaciones.

### Diseñador de Taller 3D
- **Primer encargo:** wireframe navegable del workspace de taller, arquitectura de información y contrato de bindings 2D/3D; después, la primera UI 2D.
- **Entrega:** componentes accesibles, especificaciones de estados, fallback 2D, evidencia de teclado/rendimiento.
- **No hace:** reglas de dominio dentro de componentes, assets sin licencia, prometer 3D cuando no hay modelo.

### Ingeniero de Diagnóstico OBD
- **Primer encargo:** ficha del caso P0301 (síntoma, datos sintéticos, causa oculta, pruebas, límites) y modelo de datos de diagnóstico; después, `diag-engine` y la captura OBD de solo lectura.
- **Entrega:** escenarios deterministas, pruebas, fuentes, separación simulación/real.
- **No hace:** presentar datos sintéticos como lecturas reales, inventar PID/DTC específicos, escribir en la ECU real.

> **Verificación (desde 2026-12-19):** el agente `qa-safety-verifier` fue eliminado; Mavis actúa como tester: ejecuta pruebas, mide y emite PASS / FAIL / PARTIAL con evidencia, sin editar los informes históricos de `docs/reviews/`.

### Gestor de Enrutamiento de Modelos
- **Primer encargo:** mantener el reparto de modelos aplicado el 2026-12-15 y comprobar que cada agente arranca con su modelo.
- **Entrega:** cambios en `config.yaml` por agente, registro en `docs/agent-model-routing.md`, evidencia de calidad/coste y reversión si no hay mejora.
- **No hace:** tocar prompts, dominio, ADR, esquemas, el `config.yaml` global, la whitelist de proveedores ni credenciales sin autorización del usuario.

## 3. Flujo de colaboración

~~~text
Usuario
  │  necesidades, unidad, fuentes, decisiones de producto
  ▼
Mavis (orquestador)
  ├─▶ Archivista de Vehicle Packs ─────▶ Vehicle Packs + fuentes
  │                                      │
  ├─▶ Arquitecto del Simulador ◀────────┘  (contratos, motor, pruebas)
  │        │
  ├─▶ Diseñador de Taller 3D ◀── contrato de bindings / estados
  │
  ├─▶ Ingeniero de Diagnóstico OBD ◀── datos y fuentes del caso
  │
  └─▶ Mavis (tester) ──▶ pruebas, evidencia y veredicto
           │
           ▼
        Mavis integra, corrige el plan y entrega al usuario
~~~

**Contrato de handoff:** cada entrega incluye (1) resultado, (2) archivos tocados, (3) verificación ejecutada y observada, (4) supuestos, (5) bloqueos/riesgos, (6) siguiente acción solicitada. Si un agente necesita un dato que no puede verificar, lo pide en lugar de suponerlo.

## 4. Matriz de responsabilidades (RACI)

| Actividad | Mavis (tester) | Archivista | Arquitecto | UX/3D | OBD | Usuario |
|---|---|---|---|---|---|---|
| Alcance y prioridades | A/R | C | C | C | C | A |
| Fuentes y datos de los packs (BRZ inicial; GT86 en reactivación) | I | R | C | I | C | A (acceso/edición) |
| Esquema y compilador del pack | I | C | R/A | I | C | I |
| Motor de simulación | I | C | R/A | C | C | I |
| Experiencia y visores | C | I | C | R/A | C | I |
| Diagnóstico y OBD | I | C | C | C | R/A | I |
| Seguridad y fuentes críticas | R/A (verificación) | R | C | C | C | A (decisión final) |
| Pruebas y release | R/A (verificación) | C | R | R | R | A (aceptación real) |

*R = responsable de hacer; A = responsable final; C = consultado; I = informado.*

## 5. Reglas de escalado

1. **Conflicto de fuente o dato:** el Archivista de Vehicle Packs lo pasa a `quarantine` y lo eleva a Mavis; decide el usuario o una fuente primaria más específica.
2. **Desacuerdo de diseño entre Arquitecto y UX/3D:** prevalece el contrato del núcleo para reglas y el criterio de experiencia para presentación; si afecta a seguridad o alcance, decide Mavis con recomendación y, si es de producto, el usuario.
3. **Hallazgo crítico de la verificación (Mavis tester):** bloquea la puerta de salida; no se ignora ni se "acepta como deuda" sin decisión explícita del usuario y registro del riesgo.
4. **El usuario cambia el alcance:** Mavis lo traduce a backlog, muestra qué se desplaza y actualiza la documentación.

## 6. Cómo usarlos desde el chat

- **Pedirme una tarea a mí (recomendado para empezar):** "Mavis, encarga al Archivista de Vehicle Packs la tabla de verdad del cambio de aceite del BRZ 2020". Yo delego, reviso la entrega y te la devuelvo integrada.
- **Abrir un chat con un agente:** selecciona el agente en la app y dale el encargo con el contexto de tu unidad; el agente ya conoce las reglas del proyecto.
- **Verificación:** Mavis actúa como tester desde el 2026-12-19 (el agente `qa-safety-verifier` fue eliminado): ejecuta pruebas y emite PASS / FAIL / PARTIAL con evidencia; los informes de `docs/reviews/` quedan como registro histórico.

## 7. Ciclo de trabajo vigente (2026-12-15)

1. **Decisión del usuario:** se aparca el GT86 2019 real (su G0 sigue PARTIAL) y el **Subaru BRZ 2020 (ZC6, EE. UU., 6AT/FA20)** pasa a ser el **modelo de trabajo inicial** (ADR-0008); S-011 se declara de obtención legítima con uso interno autorizado y la captura en internet se limita a fuentes oficiales o abiertas.
2. **Archivista de Vehicle Packs:** mantiene el pack BRZ en `validated`/`executable: true` (promoción controlada ejecutada el 2026-12-15 tras el veredicto separado favorable de QA: `pack_hash 37ce3352…`, 24 pasos, 0 errores/0 avisos; T6 aplicado: 7 fuentes, 24 specs —15 `verified`, 2 `unverified`, 0 `quarantine`, 7 `deprecated`—, 22 estados, `cambio-aceite-y-filtro.yaml`, SVG licenciado), conserva el rastro de D-17…D-23 y busca fuentes oficiales o abiertas para lo que sigue abierto (rótulo de mercado en S-011, piezas OEM, plan/intervalo si consta); no cambia `pack.status`/`executable` sin dictamen de QA; tras la re-auditoría QA de la ADR-0012 (PASS 2026-12-15, `aad2ad21…`) ejecutó la migración §9 al contrato v0.2 el 2026-12-15 (`pack_hash dd740847…`, `draft`/`executable: false`) y, con el PASS de la re-auditoría de la migración y el veredicto separado favorable (`9edafedb…`), la promoción controlada el 2026-12-15 (`pack.yaml` `status: validated`, procedimiento `validated`/`executable: true`, `blocked_by: []`; P3-01 editorial en `vehicle.yaml` y P3-02 en el README del pack; `sources.yaml` solo comentarios de cabecera; intactos `states.yaml`, pasos, efectos, checks, partes, herramientas, consumibles, assets y GT86); la verificación de cierre de QA (§1.3.7) fue **PASS** el 2026-12-15 (`33c1254e…`) y dictaminó los residuales editoriales como P3 no bloqueantes (edición editorial controlada posterior; el pack conserva de momento `pack_hash 37ce3352…`).
3. **Arquitecto del Simulador:** `pack-compiler` y `sim-core` entregados (fase (b), 103/103) y ampliados con la ADR-0012 (contrato v0.2: efectos con valor, `lower_vehicle` para la desactivación del estado protegido, modelo de fases y gate de arranque «vehículo en el suelo»; P2-01/P2-02 del dictamen previo de QA) y su implementación en ambos paquetes (124/124 pruebas); dictamen QA 2026-12-15: FAIL inicial, corrección aplicada y re-auditoría PASS el 2026-12-15 (informe `docs/reviews/2026-12-15-reauditoria-correccion-adr-0012-contrato-v0-2.md`, SHA-256 `aad2ad21…`); la migración §9 del pack (Archivista) fue ejecutada el 2026-12-15 (`pack_hash dd740847…`, 24 pasos, `draft`/`executable: false`), la re-auditoría de QA de la migración obtuvo PASS (`9edafedb…`) con veredicto separado favorable y la promoción controlada se ejecutó el 2026-12-15 (`pack_hash 37ce3352…`, `validated`/`executable: true`); la ADR-0012 fue actualizada con la promoción por el Arquitecto (Estado, Pendientes, Riesgos, §9 y Trazabilidad; SHA-256 `3e951a1e…`); verificación de cierre de QA **PASS** el 2026-12-15 (§1.3.7 cerrada; `33c1254e…`).
4. **Diseñador de Taller 3D:** wireframe 2D, contrato de bindings y SVG original del cambio de aceite BRZ entregados e integrados en el pack (T6); `packages/viewer-2d/README.md` actualizado al estado T6 (P3-04); UI 2D en G1 (Tramo 1) habilitada tras la verificación de cierre de QA **PASS** del 2026-12-15 (`33c1254e…`; promoción ya ejecutada: (`pack_hash 37ce3352…`, `validated`/`executable: true`); O-06: actualizar `packages/viewer-2d/README.md` (aún cita «pendiente de ADR v0.2») al estado v0.2/promoción. En la UI y la checklist debe quedar visible que el paso 18 `lower_vehicle` es una transición modelada y no una maniobra verificada de bajada con gato (nota de seguridad de QA para G1).
5. **Verificador de Seguridad y Calidad:** emitió la re-auditoría final de G0-BRZ (G0-BRZ-10) el 2026-12-15 con **PASS de G0-BRZ** ([informe](reviews/2026-12-15-reauditoria-final-g0-brz.md), SHA-256 `78b4c5c8…`), sin P0/P1 abiertos; emitió el dictamen de la ADR-0012 (contrato v0.2) y su implementación el 2026-12-15 (**FAIL** inicial; informe `docs/reviews/2026-12-15-dictamen-adr-0012-contrato-v0-2.md`, SHA-256 `8b1b53fc…`) y la re-auditoría de la corrección el 2026-12-15 (**PASS**; informe `docs/reviews/2026-12-15-reauditoria-correccion-adr-0012-contrato-v0-2.md`, SHA-256 `aad2ad21…`, 0 hallazgos abiertos), con autorización condicionada de la migración §9; el 2026-12-15 emitió la re-auditoría de la migración §9 del pack BRZ y el veredicto separado (**PASS** y veredicto **favorable** para `validated`/`executable: true`; informe [2026-12-15-reauditoria-migracion-brz-v0-2-y-veredicto-validated.md](reviews/2026-12-15-reauditoria-migracion-brz-v0-2-y-veredicto-validated.md), SHA-256 `9edafedb87639ec469058b118e2d6f1d7d17a1a9abf215414cb22211dcfc20ff`; 0 P0/P1/P2; 3 P3 no bloqueantes); emitió la verificación de cierre de la promoción (§1.3.7 del informe: `pack_hash 37ce3352…`, `validated`/`executable: true`) el 2026-12-15 con **PASS** (0 P0/P1/P2; 3 P3 no bloqueantes; informe [2026-12-15-verificacion-cierre-promocion-brz-v0-2.md](reviews/2026-12-15-verificacion-cierre-promocion-brz-v0-2.md), SHA-256 `33c1254e…`), lo que habilita la sesión ejecutable de G1; sigue vigente la auditoría del núcleo (determinismo/seguridad).
6. **Mavis:** integra la documentación (T7, la del contrato v0.2: `docs/schemas/vehicle-pack.v0.2.schema.json`, `docs/schemas/README.md` §11, docs 00/03/04/05/08 y vista visual, y la sincronización post-promoción con el `pack_hash 37ce3352…`), verifica que `npm test` 124/124 y `npm run validate:packs` sigan en verde, registra el estado de G0-BRZ y de G1 y propone el siguiente tramo; no edita `vehicle-packs/`, `packages/`, ADRs de dominio ni informes de QA ajenos.

## Actualización (2026-12-16, 20:25 CET)

- **Vertical slice 2D de G1 entregada (2026-12-15) y verificada por Mavis:** `apps/desktop/` es una aplicación web local sin dependencias (servidor Node 26 en `127.0.0.1` que orquesta `sim-core`/`pack-compiler` en solo lectura; taller con 24 pasos, visor 2D, modo Aprender, persistencia en `localStorage`, replay determinista, informe Markdown y checklist JSON con aviso persistente, cautela del paso 18 y anexo de trazabilidad de specs) y `packages/viewer-2d/README.md` quedó actualizado (O-06 cerrada). El Arquitecto añadió en `package.json` raíz `ui`, `test:ui` y las pruebas de la UI dentro de `npm test`: 156/156 (124 + 32), `validate:packs` exit 0 con `pack_hash 37ce3352…` intacto.
- **Auditoría QA independiente de la puerta G1 (2026-12-15, 22:44 CET):** PARTIAL (`docs/reviews/2026-12-15-auditoria-g1-vertical-slice-2d.md`, SHA-256 `e7796e59…`; 0 P0/P1, 4 P2, 8 P3); PASS en fuentes, seguridad y consistencia; PARTIAL en UI/visores y puerta G1 (criterios 1 y 5 humanos sin evidencia, criterio 7 parcial por P2-01, render real en navegador sin verificar). Correcciones de UX el 2026-12-15 22:54 (P2-01 anexo de trazabilidad en el export; P2-02 validación de `Host` y cabeceras de marco; P2-03 pruebas de los 4 gates auxiliares; P2-04 foco; y P3-01/03/04/05/07/08); P3-06 resuelto por el Arquitecto; P3-02 (nota obsoleta en el manifiesto del pack) queda para la edición editorial controlada del pack. Re-auditoría de QA de las correcciones de UX (2026-12-16) y verificación final: **PARTIAL** en ambas (`docs/reviews/2026-12-16-reauditoria-correcciones-g1-vertical-slice-2d.md`, `2533e091…`; `docs/reviews/2026-12-16-verificacion-final-edicion-editorial-y-p3.md`, `2b00ee81…`), 0 P0/P1/P2 abiertos, P2-N1/P3-02/P3-N1/P3-N2/P3-N3 cerrados, P3-N4/P3-N5 corregidos en la sincronización de Mavis y Puerta G1 pendiente de los criterios humanos 1 y 5 y del render real.
- **Rediseño visual del taller 2D (2026-12-15, 23:13–23:20 CET):** tema oscuro de taller, escena ilustrada original del vehículo elevado con marcadores por paso, 37 iconos originales, esquema del pack como sección de proyección y paso actual como tarjeta principal (pedido del usuario). La tarea de UX se interrumpió por el límite del plan; Mavis completó dos arreglos en navegador real (falta de `grid-template-areas` en la rejilla base de `styles.css`; `children.slice` sobre `HTMLCollection` en `renderFeedback`) y verificó el recorrido completo de 24 pasos en el navegador de la sesión sin errores de consola ni peticiones fallidas. Pendientes: pasada visual en ancho de escritorio y zoom 200 % y revisión de accesibilidad con herramienta.
- **Reparto de modelos (2026-12-16):** los nueve agentes pasan al proveedor OpenKodo con la misma distribución: cinco con `custom_provider:openkodo/MiniMax-M4` (`sim-core-architect`, `qa-safety-verifier`, `verifier`, `workshop-ux-3d`, `model-routing-steward`) y cuatro con `custom_provider:openkodo/deepseek-v4.1-flash-1214` (`gt86-archivist`, `obd-diagnostics`, `explore`, `worker`); `explore` fue verificado por smoke-test real. OpenKodo devolvió 503/504 para `MiniMax-M4` entre las 19:34 y las 20:06 y respondió 200 a las 20:21. Detalle en `docs/agent-model-routing.md`.
- **Decisiones del usuario registradas el 2026-12-16:** el visor 3D partirá del coche completo por zonas (ver `docs/02-diseno-producto.md` y `docs/04-hoja-de-ruta.md` §5); el VIN del GT86 es dato privado (solo en almacenamiento local, fuera del repo) y Toyota TechDoc lo decodifica como GT86, modelo básico ZN6, producción 9 ene 2019 (anotado en `docs/06-documentacion-gt86.md` sin VIN); toyota-tech.eu exige login para todo y suscripción de pago para los Manuales de reparación (superado el 2026-12-16: biblioteca Toyota TechDoc capturada con suscripción personal: RM2098-ES, NCF-ES, EWD-EM2098, BRM-ES, SDS-ES y BL-TSB; ver `docs/fuentes.md`).

- **Edición editorial del pack BRZ, verificación final de QA y sincronización documental (2026-12-16, ~23:00 CET):** edición editorial controlada (P2-N1/P3-02) con `pack_hash` vigente `37ce3352…` (`validated`/`executable: true`, 24 pasos, 0/0); verificación final de QA **PARTIAL** (0 P0/P1/P2; P2-N1, P3-02 y P3-N1/N2/N3 cerrados; P3-N4 y P3-N5 corregidos en esta sincronización); Mavis sincroniza docs/00, 03, 04, 05, 08, `docs/fuentes.md`, `docs/schemas/README.md`, `README.md`, `AGENTS.md`, `visual/`, `packages/viewer-2d/README.md`, ADR-0012 y la referencia de línea del README del pack, y verifica `npm test` 159/159, `npm run test:ui` 35/35 y `npm run validate:packs` exit 0 (BRZ `37ce3352…` 0/0; GT86 `5908cc34…` 0/1). La Puerta G1 sigue pendiente de los criterios humanos 1 y 5 y del render real.

## Actualización (2026-12-19)

- **Supresión del agente QA:** por orden del propietario (2026-12-19 10:21 CET, «el agente de QA me entorpece demasiado el trabajo... elimínalo») se eliminó `qa-safety-verifier` de MiniMax Code; Mavis asume las pruebas y la verificación como tester. Tabla de §1, flujo, RACI y §6 actualizados; el histórico de `docs/reviews/` se conserva.
