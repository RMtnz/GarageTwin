# 03 · Arquitectura

## 1. Principios y restricciones

1. **El contenido es dato, no código.** Los procedimientos, piezas, herramientas y especificaciones de cada vehículo viven en su Vehicle Pack versionado; el motor los interpreta. El **modelo de trabajo inicial es el Subaru BRZ 2020** (`vehicle-packs/subaru-brz-zc6-2020/`, ADR-0008) y el pack del Toyota GT86 está en reactivación desde el 2026-12-17 (ADR-0013; G0-GT86 cerrado PASS por QA el 2026-12-17); `sim-core`, `pack-compiler` y `diag-engine` no contienen lógica ni datos de ningún vehículo concreto.
2. **El núcleo es puro y determinista.** `sim-core` y `diag-engine` no conocen React, el DOM, Three.js, Tauri ni la red. Mismo pack + misma unidad + mismas acciones = mismo resultado.
3. **Seguridad fail-closed.** Un dato crítico ausente, no verificado o no aplicable bloquea el paso. No hay valores por defecto para pares, capacidades ni holguras.
4. **2D primero, 3D progresivo.** El visor 2D esquemático es obligatorio; el 3D se enlaza por identificadores estables y puede desactivarse sin perder funcionalidad.
5. **Local-first y offline.** La app funciona sin cuenta ni conexión. Los datos personales y las sesiones se quedan en el equipo.
6. **Trazabilidad de extremo a extremo.** Cada valor mostrado en la UI puede rastrearse hasta una especificación, un paso y una fuente.

## 2. Vista de contenedores

~~~mermaid
flowchart TB
  subgraph UX["Presentación · apps/desktop"]
    UI["React + TypeScript"]
    V2["Visor 2D esquemático"]
    V3["Visor 3D progresivo"]
  end
  subgraph APP["Aplicación · Tauri 2"]
    SHELL["Host Tauri (ventana, FS, SQLite)"]
    SERV["Servicios de sesión, biblioteca e informes"]
  end
  subgraph CORE["Núcleo puro · TypeScript sin UI"]
    SIM["sim-core"]
    DIAG["diag-engine"]
    COMP["pack-compiler"]
  end
  subgraph DATA["Datos"]
    PACK["Vehicle Packs compilados (BRZ 2020 inicial; GT86 en reactivación)"]
    SRC["Fuentes, resúmenes y assets"]
    DB[("SQLite local + FTS5")]
  end

  UI --> SERV
  V2 --> UI
  V3 --> UI
  SERV --> SIM
  SERV --> DIAG
  SIM --> PACK
  DIAG --> PACK
  COMP --> PACK
  PACK --> SRC
  SERV --> DB
  UI -. "solo lectura de estado" .-> SIM
~~~

**Flujo de una acción:** el usuario selecciona herramienta y objetivo → la UI envía una `Action` genérica al servicio de sesión → `sim-core` valida precondiciones, seguridad y especificación contra el pack → devuelve nuevo estado, eventos y feedback → la UI actualiza pasos, visor e informe. El visor nunca decide si una acción es válida.

## 3. Stack propuesto y alternativas

| Decisión | Elección recomendada | Por qué | Alternativa / plan B |
|---|---|---|---|
| Shell de escritorio | **Tauri 2** (Windows 10/11 primero) | Instalador pequeño, bajo consumo, host Rust para archivos/SQLite, WebView del sistema | Electron si Tauri frena el Tramo 1 por toolchain o WebView2; el núcleo y la UI no cambian |
| UI | **React + TypeScript + Vite** | Ecosistema amplio, componentes reutilizables, tipado para el contrato del pack | Svelte/Solid si el equipo lo domina; no afecta al núcleo |
| Estado de UI | **Zustand** | Simple, sin dependencia del dominio; el estado de simulación vive en `sim-core` | Redux/RTK si crece la complejidad de edición |
| Esquemas y validación | **Zod** + JSON Schema generado (fase (b): JSON Schema v0.1 embebido en `pack-compiler` sin Zod, sin dependencias externas) | Validación en compilador y borde de aplicación; errores legibles | Ajv si se necesita JSON Schema puro |
| Visor 3D | **Three.js + React Three Fiber + Drei** | glTF/GLB, animaciones, resaltado, rendimiento web; sin motor pesado | Godot/Unity solo si en el futuro VR es un requisito central; implicaría más coste de integración |
| Persistencia local | **SQLite + FTS5** vía plugin de Tauri | Sesiones, eventos, mediciones, ajustes y búsqueda offline | Archivos JSON al inicio si SQLite añade fricción; no recomendado para historial |
| Pruebas | **Vitest** (núcleo y compilador), **Playwright** (E2E), axe (accesibilidad) — fase (b): `node:test` | Rápido, tipado y compatible con el stack | Testing Library para componentes |
| Paquetes | **pnpm workspaces** (fase (b): npm workspaces) | Monorepo ligero y reproducible | npm workspaces |
| Diagnóstico real (post-MVP) | Adaptador OBD-II a través de host Tauri, **solo lectura** | Aísla el dispositivo del núcleo; permite captura y comparación | Importar archivos de captura CSV/log sin adaptador |

Estas decisiones están formalizadas como ADR-0001…ADR-0006 en [docs/adr/](adr/) (aceptadas el 2026-12-15; fase (b) del núcleo/compilador entregada según §12; UI/Tauri/Three.js y resto, pendientes; sección 12); el [ADR-0007](adr/ADR-0007-modelo-de-referencia-provisional-brz-2020.md) creó el pack Subaru BRZ 2020 en un pack separado y el [ADR-0008](adr/ADR-0008-brz-2020-modelo-de-trabajo-inicial-plataforma-multivehiculo.md) lo convierte en **modelo de trabajo inicial** del MVP (pack principal), define la puerta **G0-BRZ**, la neutralidad de vehículo del núcleo y el diseño de la ingesta de manuales. **Fase (b) de arranque del núcleo (ADR-0008 §6):** para `pack-compiler` y `sim-core` se usan npm workspaces, TypeScript nativo de Node 26 y `node:test` **sin dependencias externas** (sustituye a pnpm/Zod/Vitest en esa fase; el destino de escritorio Tauri/React/Three.js no cambia y espera autorización del toolchain Rust/Tauri). El contrato de autoría del Vehicle Pack v0.1 y las reglas del compilador están en [docs/schemas/README.md](schemas/README.md) y [vehicle-pack.v0.1.schema.json](schemas/vehicle-pack.v0.1.schema.json).

## 4. Modelo de dominio

### 4.1 Entidades principales

| Entidad | Campos clave | Notas |
|---|---|---|
| `VehiclePack` | `id`, `version`, `schema_version`, `status`, `vehicle`, `specs`, `parts`, `tools`, `consumables`, `procedures`, `diagnostics`, `sources`, `assets` | Unidad de distribución y validación; hash de contenido |
| `Vehicle` | make, model, chassis, engine, transmissions, markets | Datos generales de la gama, no de una unidad |
| `UnitProfile` | year, market, trim, transmission, mileage, modifications, `private_vin_ref` | Vive en almacenamiento local; el VIN no se versiona |
| `Spec` | `id`, label, value, unit, tolerance?, conditions, `source_refs`, `status` | Valor resoluble; `conditions` expresa año/mercado/transmisión/motor (obligatorios) y, opcionalmente, `applies_to_unit`, `tire`, `reservation` y `note` (ADR-0002; [docs/schemas/README.md](schemas/README.md) §5) |
| `Part` | `id`, name, system, parent?, replaceable, `spec_refs`, `visual_bindings` | Pieza o subconjunto; puede ser consumible |
| `Tool` | `id`, name, type, size?, calibrated?, `safety_equipment` | Herramienta o EPI; "herramienta" incluye gato, soportes, torquímetro |
| `Procedure` | `id`, title, system, risk, steps[], prerequisites[], tools[], parts[], consumables[], final_checks[] | Unidad de trabajo del taller |
| `Step` | `id`, title, instruction, `action_type`, target, tool?, parameters, preconditions[], effects[], checks[], hints[], `safety_gate`?, `visual_bindings` | El motor no entiende de UI; entiende acciones y reglas |
| `DiagnosticCase` | `id`, symptoms[], dtcs[], hidden_fault, tests[], data_model[], repair_actions[], verification[] | Escenario formativo determinista |
| `Source` | `id`, type, title, publisher, edition, market, locator, url?, accessed, status | Trazabilidad documental |

### 4.2 Estados de verificación

| Estado | Significado | ¿Puede usarse para simular? |
|---|---|---|
| `verified` | Fuente primaria localizada, aplicabilidad confirmada para la unidad/condiciones y dato contrastado | Sí |
| `unverified` | Valor candidato, fuente secundaria o aplicabilidad sin confirmar | No; visible solo en modo autor/validación |
| `quarantine` | Fuentes en conflicto o aplicabilidad dudosa | No; requiere resolución humana |
| `deprecated` | Sustituido por una edición o fuente posterior | No para nuevos cálculos; se conserva el historial |

### 4.3 Acciones y máquina de estados

**Acciones genéricas iniciales:** `place_tool`, `remove`, `install`, `loosen`, `torque`, `measure`, `inspect`, `fill`, `drain`, `clean`, `lubricate`, `verify`, `start_engine`, `stop_engine`. Cada paso del pack declara qué acción espera, sobre qué objetivo, con qué herramienta y con qué parámetros. Acciones de control (fuera de las 14): `start_session`, `skip_step` (solo pasos `optional: true`) y `abort_session` (ADR-0003).

**Estados de sesión:** `ready → in_progress → completed | aborted`, con `in_progress → blocked → aborted`; `completed` y `aborted` son terminales. Un bloqueo de seguridad o de especificación no cambia el paso a completado ni lo marca `failed`: el paso sigue `active`, la sesión pasa a `blocked` y su única salida en v0.1 es `abort_session` (para reintentar se abre una sesión nueva; ADR-0003). `ready`, `in_progress` y `blocked` admiten `abort_session`.

**Estados de paso:** `locked → available → active → done`; `skipped` solo para pasos opcionales marcados como tales; `failed` para intentos inválidos registrados (no necesariamente bloqueantes).

**Algoritmo de `applyAction(state, action)` (detalle en ADR-0003 §4):**

0. En `ready`: `start_session` valida pack `validated`, procedimiento `validated` y `executable: true`, y condiciones críticas de la unidad; si pasa → `in_progress`, evento `SessionStarted` y primer paso activo; si no, la sesión permanece `ready` con `MissingVerifiedSpec` o `ActionRejected`, sin efectos. En estado terminal toda acción se rechaza (`session_terminal`). `abort_session` está disponible en `ready`, `in_progress` y `blocked`. En `blocked`, cualquier acción distinta de `abort_session` se rechaza (`session_blocked`), sin efectos, y el paso sigue `active`.
1. Localizar el paso activo (o `failed`, para reintento) y comprobar que acción, objetivo, herramienta y parámetros son aceptados por el paso; si no → evento `ActionRejected`, paso `failed`, sin efectos.
2. Evaluar precondiciones y gates. Si falla un gate de seguridad o una precondición protegida → sesión `blocked`, evento `SafetyBlocked`, feedback explicativo; sin efectos.
3. Resolver parámetros `@spec(id)` (y `support_points`, del namespace reservado `lift.support_points.*`, si el paso activa un estado protegido). Si la spec falta, está `unverified`, no aplica a la unidad o el perfil está incompleto → sesión `blocked`, evento `MissingVerifiedSpec`; sin efectos.
4. Validar herramienta, parámetros y medición (unidad, rango, tolerancia).
5. Aplicar efectos de forma inmutable (en v0.1 todos los estados son booleanos y cada efecto declarado asigna `true`), registrar eventos y calcular el siguiente paso disponible.
6. Devolver `nextState`, `events`, `feedback` (qué pasó, por qué, cómo corregir) y `progress`.

**Ejemplo ilustrativo de pasos (sin valores reales del GT86; alineado con el contrato v0.1 de [docs/schemas/README.md](schemas/README.md) §4.3 y ADR-0003):** las operaciones compuestas se separan en acciones genéricas (`install` y `torque`), los campos son `target` y `tool` (no `target_part`/`required_tool`), y los estados citados (booleanos en v0.1; el efecto asigna `true`) deberán declararse en `states.yaml` cuando exista el procedimiento estructurado (`E-STATE-UNDECLARED` mientras no exista).

~~~yaml
- id: oil.install_drain_plug
  title: "Instalar el tapón de vaciado con junta nueva"
  instruction: "Colocar el tapón con junta nueva en la rosca del cárter, sin apretar todavía."
  action_type: install
  target: engine.oil_drain_plug
  tool: null
  preconditions:
    - engine.oil_drained
    - engine.oil_drain_plug.new_seal_installed
    - vehicle.supported_on_jack_stands
  parameters: {}
  effects:
    - engine.oil_drain_plug.installed
  checks: []
  hints:
    - "Sustituye la junta; no reutilices la usada."
  safety_gate: false
  visual_bindings:
    schematic_2d: { asset: "assets/lubrication.svg", node_id: "oil_drain_plug" }
    model_3d: { asset: "assets/gt86-lubrication.glb", node_id: "ENG_OilDrainPlug", clip: "install_plug", illustrative: true }

- id: oil.torque_drain_plug
  title: "Apretar el tapón de vaciado con torquímetro"
  instruction: "Aplicar el par de la especificación verificada con torquímetro."
  action_type: torque
  target: engine.oil_drain_plug
  tool: tool.torque_wrench
  preconditions:
    - engine.oil_drain_plug.installed
    - vehicle.supported_on_jack_stands
  parameters:
    torque: "@spec(engine.oil_drain_plug.torque)"
  effects:
    - engine.oil_drain_plug.torqued
  checks:
    - type: safety_gate
      rule: "vehicle.supported_on_jack_stands == true"
    - type: tool_required
      tool: tool.torque_wrench
    - type: measurement
      spec: "@spec(engine.oil_drain_plug.torque)"
  hints:
    - "Aprieta con torquímetro al valor de la especificación vigente; sin tolerancia explícita la medición se bloquea."
  safety_gate: true
  visual_bindings:
    schematic_2d: { asset: "assets/lubrication.svg", node_id: "oil_drain_plug" }
    model_3d: { asset: "assets/gt86-lubrication.glb", node_id: "ENG_OilDrainPlug", clip: "torque_plug", illustrative: true }
~~~

**Determinismo y reproducibilidad.** Cada sesión guarda `pack_id`, `pack_version`, `pack_hash`, `unit_profile_snapshot` y el registro de eventos con secuencia. Un `replay` debe producir el mismo estado final y el mismo informe. Prohibido `Math.random()` sin semilla; si un caso necesita variación, se modela explícitamente en el escenario. El tiempo real no influye en las reglas.

**Comparación de medidas.** El motor convierte unidades antes de comparar, usa tolerancias explícitas del `Spec` y trata "sin dato" como bloqueo, nunca como "dentro de rango". Las medidas del usuario se guardan con unidad original y normalizada.

## 5. Vehicle Pack y `pack-compiler`

### 5.1 Estructura

~~~text
vehicle-packs/toyota-gt86-zn6/
  pack.yaml              # manifiesto, versión, alcance, estado
  vehicle.yaml           # identidad de gama y plantilla de unidad
  sources.yaml           # registro de fuentes
  states.yaml            # catálogo de estados de dominio booleanos <entidad>.<estado> (ADR-0003; v0.1 propuesta)
  parts/                 # piezas y subconjuntos
  tools/                 # herramientas y EPI
  specs/                 # especificaciones con fuente y aplicabilidad
  procedures/            # procedimientos (YAML estructurado + MD explicativo)
  diagnostics/           # casos formativos
  assets/                # SVG, glTF/GLB, miniaturas y licencias
  library/               # resúmenes y fichas enlazadas a fuentes
~~~

Los contratos de autoría v0.1 y v0.2 están fijados en [docs/schemas/](schemas/README.md) (ADR-0002; v0.2: ADR-0012 y `docs/schemas/vehicle-pack.v0.2.schema.json`): v0.1 está validado contra el manifiesto, `vehicle.yaml` y `sources.yaml` de ambos packs, y el contrato v0.2 (efectos con valor, `lower_vehicle`, modelo de fases y gate de arranque en el suelo) está implementado en `packages/pack-compiler` y `packages/sim-core` (dictamen QA 2026-12-15: FAIL inicial, corrección aplicada y re-auditoría PASS el 2026-12-15) y el pack BRZ fue migrado a v0.2 el 2026-12-15 (`pack_hash dd740847…`, 24 pasos) y promovido a `validated`/`executable: true` el 2026-12-15 (`pack_hash 37ce3352…`; re-auditoría de QA de la migración PASS y veredicto separado favorable, verificación de cierre de QA **PASS** el 2026-12-15, `33c1254e…`); en el pack BRZ, la pasada T6 (2026-12-15) añadió `states.yaml` (22 estados: 1 protegido `vehicle.supported_on_jack_stands`, 4 auxiliares y 17 de progreso), `procedures/cambio-aceite-y-filtro.yaml` (24 pasos, 3 opcionales), `parts/`, `tools/`, `consumables/` y `assets/` (`lubrication-2d.svg` y `licenses.yaml`); las carpetas `specs/` y `library/` siguen pendientes cuando corresponda (GT-103/GT-107). **Packs vigentes (ADR-0008):** `subaru-brz-zc6-2020` es el pack principal y modelo de trabajo inicial; `toyota-gt86-zn6` es el segundo pack, en reactivación desde el 2026-12-17 (ADR-0013; G0-GT86 cerrado PASS), fixture de regresión y aislamiento (IDs locales por pack; sin transferencia de specs ni fuentes).

El **pack principal** es `vehicle-packs/subaru-brz-zc6-2020/` (Subaru BRZ 2020, **modelo de trabajo inicial** según ADR-0008, contrato v0.2 desde la migración §9 del 2026-12-15 y `validated`/`executable: true` desde la promoción controlada del mismo día, con `assets/licenses.yaml` en `@0.1`; nace como pack de referencia provisional en ADR-0007). Su estructura tras la promoción controlada (2026-12-15):

~~~text
vehicle-packs/subaru-brz-zc6-2020/
  pack.yaml              # status: validated; procedimiento maint.oil_and_filter validated / executable: true (promoción controlada 2026-12-15)
  vehicle.yaml           # identidad BRZ 2020 EE. UU. (ZC6, FA20, 6AT); 24 specs (15 verified: D-01…D-11 condicionadas + D-14 + D-15 + D-16 + engine.oil.start_and_leak_check_preconditions; 2 unverified D-12/D-13; 0 quarantine; 7 deprecated D-17…D-23, ADR-0011)
  sources.yaml           # IDs locales: S-011 (R-1 + declaración de uso interno), S-012…S-015 (fuentes oficiales), S-016 (no oficial, aportada por el usuario, ADR-0009; candidatos D-17…D-23 deprecated) y S-017 (extracto acotado XF8S convalidado por el usuario, ADR-0010/T4)
  states.yaml            # 22 estados booleanos (1 protegido vehicle.supported_on_jack_stands + 4 auxiliares + 17 de progreso; ADR-0003/ADR-0010)
  parts/, tools/, consumables/   # 9 partes, 5 herramientas, 1 consumible (T6)
  assets/lubrication-2d.svg + assets/licenses.yaml  # SVG original copiado byte a byte (SHA-256 cbb255f9a49e…); licencia: uso interno, publicación pendiente de decisión del usuario
  procedures/cambio-aceite-y-filtro.yaml   # Procedure estructurado v0.2 (@0.2), validated y executable: true, 24 pasos (3 opcionales), paso 18 lower_vehicle y gates de arranque en el suelo
  procedures/cambio-aceite-y-filtro.md     # guía narrativa, no ejecutable
  README.md
~~~

Añadidos en T6 (2026-12-15) según el dictamen previo de QA: `procedures/cambio-aceite-y-filtro.yaml`, `assets/lubrication-2d.svg` (copia byte a byte del SVG original de [packages/viewer-2d/](../packages/viewer-2d/README.md)), `assets/licenses.yaml` y los bindings 2D por paso/objetivo; `states.yaml` es el de T6 (22 estados). El procedimiento está en `validated` y `executable: true` desde la promoción controlada del 2026-12-15 (verificación de cierre de QA **PASS** el 2026-12-15, `33c1254e…`). El vacío de contrato v0.1 (sin desactivación del estado protegido ni bajada/retirada; gate de arranque en el suelo) quedó resuelto en el contrato v0.2 por la ADR-0012 y su implementación (efectos con valor, `lower_vehicle`, fases y gate de arranque en el suelo; P2-01/P2-02), con dictamen QA de 2026-12-15 FAIL inicial, corrección aplicada y re-auditoría PASS el 2026-12-15 (informe `docs/reviews/2026-12-15-reauditoria-correccion-adr-0012-contrato-v0-2.md`, SHA-256 `aad2ad21…`); el Archivista ejecutó la migración §9 el 2026-12-15 (etiquetas `@0.2` en `pack.yaml`, `vehicle.yaml`, `sources.yaml` y `states.yaml`; `assets/licenses.yaml` sigue en `@0.1`; efecto de activación `{state: vehicle.supported_on_jack_stands, value: true}` en el paso 2; paso 18 `maint.oil_and_filter.lower_vehicle_and_remove_jack_stands` con `lower_vehicle` y efecto `false`; gates `vehicle.supported_on_jack_stands == false` en los pasos 19–24 y `final_checks`; `pack_hash dd740847…`, 24 pasos, 0/0, `draft`/`executable: false`), sin cambiar 22 estados, 24 specs, partes, herramientas, consumibles ni assets; GT86 no se migra. La re-auditoría de QA de la migración §9 emitió **PASS** el 2026-12-15 (informe `docs/reviews/2026-12-15-reauditoria-migracion-brz-v0-2-y-veredicto-validated.md`, SHA-256 `9edafedb…`; 0 P0/P1/P2; P2-01/P2-02 cerrados en el pack; P3-01/P3-02 corregidos en la promoción) con **veredicto separado favorable** para `validated`/`executable: true`; la promoción controlada ejecutada el 2026-12-15 dejó `pack_hash 37ce3352…` (`validated`/`executable: true`, 24 pasos, 22 estados y 24 specs intactos salvo la edición editorial P3-01). La edición editorial controlada del 2026-12-16 (P2-N1 y P3-02 de la re-auditoría de G1) actualizó las frases obsoletas de estado (`vehicle.yaml:812`, `states.yaml:33-34`, 11 specs de aceite) sin cambiar valores, estados ni pasos: `pack_hash` vigente `37ce3352…` (verificación final de QA del 2026-12-16: **PARTIAL**, 0 P0/P1/P2; Puerta G1 pendiente de los criterios humanos 1 y 5 y del render real). Verificación de cierre de QA **PASS** el 2026-12-15 (§1.3.7 cerrada; `33c1254e…`) y sesión ejecutable de G1 habilitada desde QA.

No es la unidad real ni declara equivalencia técnica con el GT86; sus IDs de fuente son locales al pack (S-011 solo es aplicable allí y sigue `applies_to_unit: false` en el pack GT86) y no se transfieren specs, fuentes ni condiciones. **Modelo de trabajo inicial (ADR-0008):** el pack BRZ es el pack principal del MVP; el encuadre «provisional» de ADR-0007 queda superado y el resto de sus decisiones sigue vigente. La revisión QA de cierre del 2026-12-15 ([informe](reviews/2026-12-15-pack-referencia-brz-2020-revision-cierre.md)) emitió **PARTIAL**, sin P0/P1/P2 abiertos; P2-1, P2-2, P3-1 y P3-2 cerrados y verificados; 11 specs `verified` condicionadas (R-1 + cautela de mercado). El usuario declaró el 2026-12-15 la obtención legítima de S-011 y autorizó su uso interno (la licencia externa sigue pendiente; R-1 no es una licencia). Actualización documental del 2026-12-15: declaración de uso interno registrada en los cinco archivos del pack; S-011 ampliado con LU-2 (p. 1176), pp. 1178–1180 y pp. 935 y 1188 (paso «Engine oil draining»: retirada del tapón de vaciado y junta; instalación con junta nueva a 41,7 N·m; el barrido completo de las 4.202 páginas no encuentra puntos de apoyo con soportes de gato: 0 apariciones de «jack stand(s)», «safety stand», «support location», «lift point» y «jack point»; p. 1022 «jack up point» sin localización; p. 3530 remite a IN–6 = p. 8, sin procedimiento); sin plan/intervalo, tolerancias ni identidad tras barrido completo; fuentes oficiales S-012 (Manual del propietario 2020), S-013 (hoja de especificaciones 2020) y S-014 (2020 Warranty & Maintenance Booklet) descargadas solo a la biblioteca local privada, y S-015 (catálogo oficial de Subaru Japón, solo código de chasis ZC6, aplicabilidad parcial); 4 candidatos nuevos `unverified` D-12…D-15 (intervalos, cantidad L→F y espera de nivel). Bajo la ADR-0009 se registró la fuente no oficial aportada por el usuario S-016 (app `t3Portal-GT86.app`, copia no autorizada de RM2760U, 86 MY 2017 EE. UU.) y 8 candidatos D-16…D-23 (localizaciones de soporte solo en ilustración, precondiciones, tapón 42 N·m, SST 09228-22020, calidad SL/SM/SN, 6,3 L en seco, vaso de 24 mm y secuencia); tras el dictamen QA T4 (2026-12-15, [informe](reviews/2026-12-15-dictamen-t4-convalidacion-soportes-s016.md)) y su re-auditoría ([informe](reviews/2026-12-15-reauditoria-t3-pack-brz-soportes.md), PASS con observaciones P3): por convalidación acotada del usuario (ADR-0010) se crea la fuente acotada S-017 (`applies_to_unit: true`), D-16 (`lift.support_points.jack_stand_locations_s016`) pasa a `verified` con `source_refs: [S-017]` y `states.yaml` declara `vehicle.supported_on_jack_stands`; S-016 sigue `applies_to_unit: false`. Después, el dictamen previo de QA de 2026-12-15 ([informe](reviews/2026-12-15-dictamen-g0-lu2-precondiciones-quarantine.md)) y la ADR-0011 resuelven los candidatos restantes: D-17, D-18, D-19, D-20, D-21, D-22 y D-23 pasan a `deprecated` motivados (no aplicables al BRZ 2020; superados por S-011/S-012), sin uso y conservando el rastro; D-14, D-15 y la nueva spec textual `engine.oil.start_and_leak_check_preconditions` pasan a `verified`; D-12/D-13 siguen `unverified`. Auditoría QA del pivote y del núcleo (2026-12-15): **PARTIAL** sin P0/P1 y re-auditoría de correcciones: **PASS con observaciones P3**; auditoría QA de la evidencia nueva (2026-12-15, [informe](reviews/2026-12-15-auditoria-brz-evidencia-tapon-935-1188.md)): evidencia de S-011 **PASS**, pack y **G0-BRZ PARTIAL**, sin P0/P1/P2 (criterios 05, 06 y 07 abiertos; 03 y 09 parciales), con H-1…H-5 cerrados y residuales P3 R-1…R-4 (R-1, R-2 y R-3 cerrados en el dictamen T4 y confirmados en la re-auditoría de T3; R-4 informativa); H-4 cerrado (prueba estricta del aviso en bundle, artefacto e informe). El pack compila con 7 fuentes, 24 specs (15 `verified` / 2 `unverified` / 0 `quarantine` / 7 `deprecated`), 22 estados, 1 procedimiento estructurado (24 pasos) y 1 asset 2D (`pack_hash 37ce3352…` tras la promoción controlada del 2026-12-15; estado auditado de G0-BRZ con PASS `4b5036de…`, registro T8 `82876bce…`, migración §9 `dd740847…`; `npm run validate:packs`: 0 errores, 0 avisos, `validated`; `npm test` 124/124). `parts.subaru.com` devolvió 403: sin números de pieza OEM. La **puerta G0-BRZ** (ADR-0008 §3, criterios G0-BRZ-01…G0-BRZ-10) solo se cierra con PASS del Verificador y registro de Mavis; el pack está en `validated`/`executable: true` desde la promoción controlada del 2026-12-15 y los bloqueos reales (piezas OEM; plan/intervalo D-12/D-13; R-1/licencia externa; Brembo G2; revisión completa de manuales) permanecen; el gate S-02 queda cubierto internamente por la spec `lift.support_points.jack_stand_locations_s016` (`verified`, S-017; G0-BRZ-05 cumplido en la re-auditoría de 2026-12-15); identidad y mercado se dan por cumplidos con reservas registradas (G0-BRZ-02, dictamen QA 2026-12-15) y el aviso persistente queda verificado en fase (b) (G0-BRZ-08, H-4 cerrado), pendiente solo de UI y checklist exportable de fase (c). **G0-BRZ: PASS de QA emitido el 2026-12-15** (G0-BRZ-10, [informe](reviews/2026-12-15-reauditoria-final-g0-brz.md), SHA-256 `78b4c5c8…`), cerrado formalmente con el registro (T8): 10/10 criterios cumplen (02 y 05 con reservas registradas), condiciones §2.7 satisfechas, P3-01…P3-05 cerrados, sin P0/P1 abiertos (P3 documentales no bloqueantes); el pack y el procedimiento están en `validated`/`executable: true` desde la promoción controlada del 2026-12-15 (`pack_hash 37ce3352…`; ADR-0012 v0.2 con re-auditoría PASS, migración §9 con re-auditoría PASS `9edafedb…` y veredicto separado favorable), verificación de cierre de QA **PASS** el 2026-12-15 (§1.3.7 cerrada; `33c1254e…`) y sesión ejecutable de G1 habilitada desde QA. El G0 de la unidad real GT86 sigue PARTIAL sin cambio.

**Aviso persistente (ADR-0007/ADR-0008; G0-BRZ-08):** es un dato del pack, no una regla del motor. Su literal vive en el primer bloque de cita del `README.md` del pack y se repite íntegro en `pack.yaml` (`title`/`description`), `vehicle.yaml` (`model_years_note`) y la cabecera del procedimiento. El compilador lo extrae a `bundle.persistent_notice` (`declared`, `source`, `text`) y `sim-core` lo incorpora tal cual al informe/checklist generado para su `pack_id` (`notice_included`), sin inventarlo si falta. **Ubicaciones obligatorias:** (1) sesión de taller en la UI (cabecera permanente mientras haya sesión abierta), (2) biblioteca/ficha del trabajo y del pack, (3) checklist exportable para el taller real (cabecera) y (4) informe Markdown/JSON. Las ubicaciones de UI (1 y 2) se verifican en la fase (c); las de artefacto (3 y 4) se comprueban ya en la fase (b) sobre el bundle real del BRZ (`tests/packs-reales.test.ts`). Literal vigente (2026-12-15): «Modelo de trabajo inicial Subaru BRZ 2020 (ZC6, EE. UU., 6AT/FA20). No es tu Toyota GT86 2019 ni sustituye al manual de tu coche. Paquete de formación/desarrollo fail-closed: no se declara equivalencia técnica ni aplicabilidad a la unidad real. Uso interno/local; R-1 no es una licencia; sin autorización de comercialización ni redistribución.»

### 5.2 Reglas de validación (errores accionables)

| Código | Condición | Efecto |
|---|---|---|
| `E-REF` | Referencia a pieza, herramienta, paso, spec, fuente o asset inexistente | Error de compilación |
| `E-DUP` | ID duplicado | Error |
| `E-SPEC-UNVERIFIED` | Paso crítico usa una `Spec` no `verified` | Error en modo simulación; el pack se marca `draft` |
| `E-SPEC-COND` | `Spec` no aplica a la condición de la unidad (año/mercado/transmisión/motor; regla de aplicabilidad por token) | Paso bloqueado en sesión; error de compilación si afecta al pack base |
| `E-UNIT` | Unidad desconocida o incompatible, o `tolerance.kind: range` con `min > max` (ADR-0002/0003) | Error |
| `E-SAFETY-GATE` | Procedimiento de riesgo alto sin gates, EPI, herramientas o verificación final; paso bajo el vehículo sin precondición de soporte; efecto sobre estado protegido sin los requisitos de ADR-0003 (incluido `support_points` ausente o fuera de `lift.support_points.*`) | Error |
| `E-SOURCE` | `Spec` `verified` sin fuente completa, sin localización (`located`) o con alguna fuente sin `applies_to_unit: true` (ADR-0002) | Error |
| `E-VISUAL-2D` | Paso sin binding 2D para su objetivo | Error |
| `E-VISUAL-3D` | Binding 3D apunta a nodo inexistente | Aviso en modo 2D; error si el módulo 3D se declara activo |
| `E-LICENSE` | Asset sin licencia/origen registrado | Error |
| `E-STATE-UNDECLARED` | Precondición, efecto, check o regla `safety_gate` usa un estado `<entidad>.<estado>` no declarado en `states.yaml` (o no hay `states.yaml` y se referencia alguno) (ADR-0003) | Error en compilación; bloqueo fail-closed en sesión |
| `E-STATE-TYPE` | Declaración de estado inválida en v0.1 (solo booleanos; `vehicle.supported_on_jack_stands` exactamente `boolean`/`initial: false`/`protected: true`) o uso incompatible con el tipo declarado (ADR-0003) | Error |
| `E-MANIFEST` | Discrepancia entre la entrada del manifiesto en `pack.yaml` (`id`, `title`, `status`, `risk`) y el documento estructurado correspondiente (`Procedure`/`DiagnosticCase`); la existencia de `document` la comprueba `E-REF` (ADR-0002) | Error |
| `E-PRIVACY` | Cualquier cadena de los documentos de autoría o del bundle contiene un token con forma de VIN (17 caracteres del alfabeto VIN delimitados por caracteres no alfanuméricos o por inicio/fin de cadena) (ADR-0002; S-11) | Error; el pack no compila |

**Salida del compilador:** `pack.bundle.json` (datos resueltos y validados), `assets.manifest.json`, `search.index.json` (FTS) y `pack.hash`. El bundle es de solo lectura para la app; el modo autor puede inspeccionar errores, pero no ejecutar con datos no verificados.

### 5.3 Resolución de especificaciones

Las referencias `@spec(id)` se resuelven en tiempo de compilación/sesión según las condiciones de la unidad. Si hay varias fuentes aplicables, se usa la de edición más específica y se guarda el rastro; si hay conflicto sin resolver, la spec pasa a `quarantine` y el paso se bloquea. La UI muestra valor, unidad, tolerancia, condiciones y fuente.

## 6. Visores 2D y 3D

**Contrato de bindings:**

~~~yaml
visual_bindings:
  schematic_2d:
    asset: "assets/lubrication.svg"
    node_id: "oil_drain_plug"
  model_3d:
    asset: "assets/gt86-lubrication.glb"
    node_id: "ENG_OilDrainPlug"
    clip: "remove_plug"
    illustrative: true
~~~

- **2D obligatorio:** SVG esquemático con `node_id` por pieza; resaltado, contorno, etiquetas y estados (objetivo, bloqueado, completado). Es la base funcional y el fallback.
- **3D progresivo:** escenas GLB por subconjunto (p. ej., lubricación, freno delantero), no un coche completo con detalle innecesario. Se cargan bajo demanda; el mapeo de nodos vive en el pack.
- **Animaciones:** clips cortos de extracción/instalación o resaltado; cuando sean ilustrativas y no derivadas de documentación, se etiquetan como tales. No simulan física de fluidos ni deformaciones con precisión ingenieril.
- **Física:** el MVP no usa motor de cuerpo rígido. Las acciones son discretas y autoradas. Si en el futuro se añade física (p. ej., piezas sueltas), será un módulo visual opcional que no cambia las reglas de seguridad ni los requisitos del pack.
- **Rendimiento objetivo (no medido aún):** ventana usable en menos de 3 s en un portátil de referencia; subconjunto 3D listo en menos de 2 s; 60 fps a 1080p con GPU integrada; degradación automática a 2D si cae por debajo del umbral configurado. Se medirá con benchmark antes de G2.
- **Cámara y control:** órbita, zoom, foco en objetivo, vista explosiva si el asset la soporta, botón "centrar en el paso"; todos los controles accesibles por teclado.

## 7. Diagnóstico y OBD-II

**Separación estricta de tres capas:**

1. **`diag-engine` (simulación):** escenarios deterministas con causa oculta, síntomas, DTC, modelo de datos, pruebas, acciones de reparación y verificación. No usa red ni dispositivo.
2. **Captura real (post-MVP):** adaptador OBD-II → host Tauri → registro local de solo lectura. No se mezcla automáticamente con la simulación; el usuario decide si compara una captura real con un caso.
3. **Presentación:** una misma UI de diagnóstico consume el estado del motor; el origen "simulado" o "captura real" siempre está visible.

**Reglas de seguridad OBD:**
- Servicios de solo lectura (p. ej., modos genéricos de SAE J1979 / ISO 15031-5) primero. Nada de borrar DTC, actuadores, adaptaciones ni escrituras sin confirmación explícita y procedimiento validado; el MVP no lo incluye.
- PID genéricos y específicos del fabricante se separan en el modelo. Sin fuente para un PID o umbral específico, no se muestra como dato del GT86.
- El protocolo físico (p. ej., CAN) y el adaptador se confirman con la unidad antes de prometer compatibilidad.
- Las capturas reales son privadas y locales; se exportan solo si el usuario lo pide.

**Caso P0301:** definición genérica de fallo de encendido en cilindro 1; el escenario concreto es sintético hasta validación. Debe documentar causa oculta, pruebas, datos esperados, datos que no deben usarse como concluyentes y verificación posterior.

## 8. Persistencia y datos locales

~~~sql
-- Esquema lógico inicial; se implementará como migraciones versionadas
unit_profile(id, year, market, trim, transmission, mileage_km, modifications_json, private_vin_ref)
sessions(id, pack_id, pack_version, pack_hash, procedure_id, mode, status, started_at, ended_at, unit_snapshot_json)
events(id, session_id, seq, type, payload_json, created_at)
measurements(id, session_id, step_id, spec_id, value_original, unit_original, value_normalized, unit_normalized, status)
reports(id, session_id, format, path_or_blob, created_at)
bookmarks(id, resource_type, resource_id, note, created_at)
settings(key, value_json)
~~~

- **Ubicación:** directorio de datos de la app en el perfil del usuario (p. ej., `%LOCALAPPDATA%/GarageTwin` en Windows); nunca dentro del repositorio ni del bundle de solo lectura.
- **VIN y datos privados:** el VIN completo no se guarda en el pack versionado. Si se guarda localmente para comprobar campañas, se hace en el perfil privado y se muestra enmascarado en capturas/exportaciones por defecto.
- **Búsqueda:** FTS5 sobre títulos, resúmenes, pasos y fichas del pack; los PDFs completos del usuario no se indexan ni se copian al repositorio por defecto.
- **Exportación:** informe Markdown/JSON (MVP); PDF más adelante si se necesita. Los datos deben poder borrarse desde Ajustes.
- **Copia de seguridad:** export/import de perfil y sesiones en JSON; sin sincronización en nube en el MVP.

## 9. Estructura objetivo del monorepo

~~~text
garage-twin/
  apps/
    desktop/                 # Tauri + React; capa de presentación y servicios de app
  packages/
    sim-core/                # dominio, motor de reglas, sesión, informe (TS puro)
    pack-compiler/           # esquemas, validador, compilador, CLI
    diag-engine/             # ECU simulada, casos, pruebas (TS puro)
    viewer-2d/               # render SVG esquemático y bindings
    viewer-3d/               # componentes Three.js/R3F y carga de GLB
    ui-kit/                  # tokens, componentes accesibles
  vehicle-packs/
    subaru-brz-zc6-2020/     # pack principal: modelo de trabajo inicial (ADR-0008)
    toyota-gt86-zn6/         # segundo pack, en reactivación (GT86; G0 cerrado 2026-12-17)
  docs/
    adr/                     # decisiones de arquitectura
    reviews/                 # auditorías del verificador
    sprints/                 # notas de planificación
  tools/                     # scripts de validación, importación y benchmark
  tests/                     # fixtures, escenarios E2E y datos sintéticos
~~~

Dependencias permitidas: `apps/desktop → packages/*`; `viewer-* → ui-kit`; `sim-core`, `diag-engine` y `pack-compiler` no dependen de `apps` ni de visores. El compilador puede compartir tipos con `sim-core` mediante un paquete `contracts` si hace falta, sin invertir dependencias de dominio.

**Estado real (fase (b), 2026-12-15):** existen `packages/pack-compiler/` (parser YAML propio, esquemas JSON v0.1 y v0.2 como dato, validador genérico, semántica, unidades exactas, SHA-256 puro, JSON canónico, aviso persistente, bundle/5 artefactos deterministas, CLI y adaptadores de entrada; `test/` con fixtures sintéticos `example-pack`/`example-demo` (v0.1) y `example-pack-v02` (v0.2)), `packages/sim-core/` (motor determinista fail-closed: sesión, pasos, acciones, gates, resolución de specs, mediciones/tolerancias, replay, informe/checklist; `test/`), `packages/viewer-2d/` (solo diseño: README + SVG original) y `tests/` en la raíz (integración, CLI, neutralidad del núcleo y packs reales). Raíz: `package.json` con npm workspaces, `tsconfig.base.json` (preparado para un futuro `tsc`, no instalado) y `.gitignore`. No hay `node_modules` ni dependencias externas. Comandos: `npm test` (124/124 en verde; 41 compilador + 60 núcleo + 23 integración/neutralidad), `npm run validate:packs` (BRZ contrato v0.2 válido, 24 pasos, 0 errores/0 avisos; GT86 válido con 1 aviso `E-UNIT`), `npm run compile:brz|gt86` y `node packages/pack-compiler/src/cli.ts <pack-dir> [--out <dir>] [--json] [--3d]`. `diag-engine/`, `viewer-3d/`, `ui-kit/`, `apps/desktop/` y `tools/` son objetivo futuro.

## 10. Seguridad, privacidad e IA

- **Superficie mínima:** Tauri con lista blanca de capacidades (lectura de recursos, SQLite, diálogos de archivo, exportación). Sin shell arbitraria ni acceso remoto.
- **WebView:** contenido local empaquetado, CSP estricta, sin cargar scripts remotos; enlaces externos se abren en el navegador del sistema con confirmación.
- **Dependencias:** versiones fijadas, auditoría de dependencias en CI, sin telemetría ni analytics en el MVP.
- **Documentos como datos no confiables e ingesta:** el texto de PDFs o notas de terceros nunca se ejecuta ni se interpreta como instrucciones para el agente, el compilador o el motor; es material de consulta. Los manuales completos viven solo en una **biblioteca local privada** fuera del repositorio, del pack y de lo distribuible. La captura desde internet se limita a fuentes oficiales o abiertas (o aportadas por el usuario con declaración de procedencia legítima y uso autorizado); nunca copias no autorizadas. El diseño de la capa de ingesta está en ADR-0008 §5 y se implementa en la fase (d) con ADR de esquema de ingesta y migración. Excepción acotada: la [ADR-0009](adr/ADR-0009-excepcion-fuente-usuario-app-t3portal-gt86.md) admite la app aportada por el usuario `t3Portal-GT86.app` solo como fuente no oficial para candidatos `unverified` (uso interno, sin redistribución; nunca oficial).
- **Copiloto de biblioteca (fase posterior, opcional):** responde solo con recuperación sobre fuentes registradas, cita fuente y localización, y no puede ejecutar acciones ni inventar valores. Si no encuentra un dato verificado, dice "no consta". Por defecto desactivado; si se usa un proveedor externo, se explica qué texto sale del equipo y se requiere consentimiento. El producto debe ser completamente útil sin IA.

## 11. Calidad y pruebas

| Nivel | Qué cubre | Herramientas / evidencia |
|---|---|---|
| Unitario de dominio | Reglas, gates, resolución de specs, mediciones, unidades, informe | Vitest (fase (b): `node:test`, 51 pruebas en `sim-core`); cobertura de caminos críticos y de bloqueo |
| Compilador | Fixtures válidos e inválidos para cada código `E-*` | Vitest (fase (b): `node:test`, 29 pruebas en `pack-compiler` + CLI e integración); fixtures sintéticos y packs reales |
| Replay determinista | Misma secuencia de eventos ⇒ mismo estado e informe | Escenarios guardados y comparación de snapshots |
| Contrato de visores | Bindings 2D/3D, estados visuales, fallback | Pruebas de componentes y fixtures SVG/GLB |
| E2E | Aceite, frenos, examen, diagnóstico, exportación, biblioteca | Playwright sobre la app empaquetada |
| Accesibilidad | Teclado, foco, contraste, anuncios, zoom 200 % | axe + revisión manual |
| Rendimiento | Arranque, carga 3D, fps, degradación | Benchmark en equipo de referencia |
| Contenido y seguridad | Fuentes, aplicabilidad, secuencia, gates, claridad | Auditoría del Verificador + revisión humana |

Ninguna puerta de salida se aprueba solo con pruebas automáticas: la revisión de fuentes y seguridad es obligatoria.

## 12. ADRs iniciales (formalizados el 2026-12-15; fase (b) entregada)

| ADR | Decisión | Estado |
|---|---|---|
| [ADR-0001](adr/ADR-0001-stack-escritorio-y-nucleo-puro.md) | Tauri 2 + React/TypeScript para escritorio Windows; Electron como plan B | Aceptada (2026-12-15); fase (b): enmienda sin dependencias aplicada (npm workspaces, Node 26, `node:test`); UI/Tauri y `diag-engine` pendientes |
| [ADR-0002](adr/ADR-0002-formato-y-versionado-del-vehicle-pack.md) | Vehicle Pack en YAML/Markdown compilado a bundle JSON con hash y FTS; contrato `Spec`, `conditions` y versionado | Aceptada (2026-12-15); fase (b): formato v0.1, validador y bundle en `pack-compiler`; contrato v0.2 complementado por ADR-0012 (implementado; re-auditoría QA PASS el 2026-12-15; pack BRZ migrado el 2026-12-15 y promovido a `validated`/`executable: true` el mismo día, verificación de cierre de QA **PASS** el 2026-12-15, `33c1254e…`); ingesta (fase (d)) pendiente |
| [ADR-0003](adr/ADR-0003-motor-determinista-fail-closed.md) | Motor determinista event-sourced, puro y fail-closed; estados de dominio y `vehicle.supported_on_jack_stands` | Aceptada (2026-12-15); fase (b): motor fail-closed en `sim-core` (gates, specs, unidades, replay, informe); pendiente prueba con procedimiento real |
| [ADR-0004](adr/ADR-0004-visores-2d-3d-y-bindings.md) | 2D obligatorio y 3D progresivo por bindings; sin física de cuerpo rígido en MVP | Aceptada (2026-12-15); implementación pendiente (visor 2D: solo diseño y SVG en `packages/viewer-2d/`) |
| [ADR-0005](adr/ADR-0005-obd-ii-real-solo-lectura.md) | OBD-II real separado, solo lectura y local | Aceptada (2026-12-15); implementación pendiente (post-MVP) |
| [ADR-0006](adr/ADR-0006-copiloto-ia-de-biblioteca.md) | Copiloto IA opcional basado en recuperación con citas; no requerido para el MVP | Aceptada (2026-12-15); implementación pendiente (fase posterior) |
| [ADR-0007](adr/ADR-0007-modelo-de-referencia-provisional-brz-2020.md) | Modelo de referencia provisional Subaru BRZ 2020 (ZC6) en pack separado; aviso persistente, reserva R-1 y sin equivalencia BRZ↔GT86 para `verified` | Aceptada (2026-12-15); encuadre «provisional» superado por ADR-0008; resto vigente; pack `draft`/no ejecutable (G0-BRZ: PASS de QA emitido el 2026-12-15, cerrado con el registro) |
| [ADR-0008](adr/ADR-0008-brz-2020-modelo-de-trabajo-inicial-plataforma-multivehiculo.md) | Subaru BRZ 2020 como modelo de trabajo inicial y pack principal; puerta G0-BRZ (G0-BRZ-01…10); núcleo agnóstico del vehículo y packs como datos aislados; diseño de la ingesta por procedencia y licencia; fase (b) sin dependencias externas | Aceptada (2026-12-15); fase (b) entregada (núcleo y compilador; 124 pruebas en verde tras la ADR-0012 y su corrección de 2026-12-15; validación de packs con 0 errores); revisión QA del 2026-12-15 emitida (PARTIAL, sin P0/P1; informe `docs/reviews/2026-12-15-auditoria-pivote-brz-nucleo-adr-0009.md`); correcciones P2-1…P2-3 y P3-1…P3-3 aplicadas; re-auditoría emitida el 2026-12-15 (PASS con observaciones P3; informe `docs/reviews/2026-12-15-auditoria-pivote-brz-nucleo-adr-0009-correcciones.md`); auditoría QA de la evidencia nueva (2026-12-15): evidencia S-011 pp. 935/1188 PASS, pack y G0-BRZ PARTIAL con residuales P3 R-1…R-4; re-auditoría final de G0-BRZ emitida el 2026-12-15: **PASS de G0-BRZ** (10/10 criterios; sin P0/P1 abiertos; P3 documentales no bloqueantes) |
| [ADR-0009](adr/ADR-0009-excepcion-fuente-usuario-app-t3portal-gt86.md) | Excepción acotada: app aportada por el usuario `t3Portal-GT86.app` (copia no oficial de RM2760U, 86 MY 2017 EE. UU.) como fuente no oficial solo para candidatos `unverified` y pendientes; sin cambio de esquema | Aceptada (2026-12-15, decisión del usuario); T1 registrada en el pack (`sources.yaml` S-016, `vehicle.yaml` D-16…D-23); dictamen QA (T3) emitido el 2026-12-15 (PARTIAL: S-016 admitida condicionalmente, aplicabilidad al BRZ 2020: no); correcciones aplicadas y re-auditoría emitida el 2026-12-15 (PASS con observaciones P3); después, dictamen previo QA 2026-12-15 y ADR-0011: D-16 `verified` (S-017) y D-17…D-23 `deprecated` (sin uso) |
| [ADR-0010](adr/ADR-0010-convalidacion-puntos-apoyo-s016-brz-2020.md) | Convalidación acotada por el usuario de las 4 posiciones de apoyo con soportes de gato de XF8S (`D105260E01`) para `lift.support_points.jack_stand_locations_s016`, con fuente acotada S-017 no oficial y `states.yaml`; sin cambio de esquema v0.1 | Aceptada (2026-12-15, decisión del usuario); dictamen QA T4 favorable con condiciones (2026-12-15) y re-auditoría PASS con observaciones P3; implementación T3 en el pack BRZ (tras T6, `pack_hash 4b5036deed36…`); G0-BRZ-05 cumplido; D-17…D-23 pasan a `deprecated` por ADR-0011 (2026-12-15) |
| [ADR-0011](adr/ADR-0011-resolucion-deprecacion-candidatos-s016-brz-2020.md) | Resolución por deprecación de los candidatos S-016 no aplicables al BRZ 2020 (D-17…D-23) conforme al dictamen previo de QA; D-14/D-15 y spec de precondiciones de arranque promovidas por dictamen; sin cambio de esquema v0.1 | Aceptada (2026-12-15, decisión delegada por el usuario); T6 implementada en el pack BRZ (`pack_hash 4b5036deed36…`); re-auditoría final de QA del 2026-12-15: **PASS de G0-BRZ** (informe `docs/reviews/2026-12-15-reauditoria-final-g0-brz.md`) |
| [ADR-0012](adr/ADR-0012-contrato-v0-2-bajada-retirada-soportes-y-gate-arranque-suelo.md) | Contrato v0.2 coexistente con v0.1: efectos con valor, `lower_vehicle` (desactivación del estado protegido), modelo de fases y gate de arranque en el suelo (`start_engine` exige `vehicle.supported_on_jack_stands == false`); sin códigos `E-*` nuevos | Aceptada técnicamente el 2026-12-15; dictamen QA FAIL inicial (P1-01, P2-01, P2-02, P3-01…P3-03) corregido (opción A para P1-01; ADR-0012 actualizada con la promoción controlada, SHA-256 `3e951a1e…`) y re-auditoría de QA **PASS** del 2026-12-15 (`docs/reviews/2026-12-15-reauditoria-correccion-adr-0012-contrato-v0-2.md`, SHA-256 `aad2ad21…`; 0 hallazgos abiertos; O-05 y O-06 no bloqueantes); implementación en `packages/pack-compiler` y `packages/sim-core` (124/124 pruebas: 41 compilador + 60 núcleo + 23 integración/neutralidad; packs v0.1 con bundle y `pack_hash` intactos); publicada en `docs/schemas/vehicle-pack.v0.2.schema.json` y `docs/schemas/README.md`; migración §9 del pack BRZ ejecutada por el Archivista el 2026-12-15 (`pack_hash dd740847…`, 24 pasos, 0/0, etiquetas `@0.2` salvo `assets/licenses.yaml` en `@0.1`, GT86 sin cambios); re-auditoría de QA de la migración **PASS** el 2026-12-15 (`docs/reviews/2026-12-15-reauditoria-migracion-brz-v0-2-y-veredicto-validated.md`, SHA-256 `9edafedb…`; 0 P0/P1/P2; 3 P3 documentales; P2-01/P2-02 cerrados en el pack) y **veredicto separado favorable**; promoción controlada ejecutada el 2026-12-15 (`pack_hash 37ce3352…`, `validated`/`executable: true`, 24 pasos, 0/0; P3-01 y P3-02 corregidos), verificación de cierre de QA **PASS** el 2026-12-15 (§1.3.7 cerrada; `33c1254e…`) |
| [ADR-0015](adr/ADR-0015-modelado-asistido-fotos-y-biblioteca.md) | Modelado asistido por fotos de la unidad y biblioteca técnica: fotos privadas como referencia de presentación (F0: rework del vano del GT86), biblioteca visual + constructor de escena con comparación foto↔render (F1) y asistente «Generar vehículo» + plantilla multi-vehículo (F2); sin derivar datos de seguridad ni tocar packs | Aceptada el 2026-12-18 (decisión delegada del usuario); F0 preparada a la espera de las fotos de la unidad; sin impacto en núcleo, packs ni `pack_hash` |

Los esquemas v0.1 y v0.2 del Vehicle Pack, sus reglas del compilador y la guía están en [docs/schemas/README.md](schemas/README.md) (v0.2: `docs/schemas/vehicle-pack.v0.2.schema.json`, ADR-0012; implementado en compilador y motor; dictamen QA 2026-12-15: FAIL inicial, corrección aplicada y re-auditoría PASS el 2026-12-15); los ADR están en `docs/adr/`. La revisión independiente del Verificador de 2026-12-15 ([informe](reviews/2026-12-15-esquema-v0.1-adr-revision.md)) emitió **PARTIAL** (sin P0/P1; Q-01…Q-05 P2 y Q-06…Q-09 P3): ADR-0001…ADR-0004 y el esquema se enmendaron el mismo día para cerrar Q-01…Q-06 y Q-08 (estados booleanos, `blocked` sin retorno, namespace `lift.support_points.*`, `E-MANIFEST`, `E-PRIVACY`, validación endurecida). El cierre se verificó con **PASS** el mismo día ([informe final](reviews/2026-12-15-esquema-v0.1-adr-revision-cierre-final.md)); después del PASS solo se corrigió un P3 de formato (H-03) en `docs/schemas/README.md` §7.4, sin cambiar el contenido.

El 2026-12-15 se revisó además el pack de referencia provisional BRZ 2020 y el ADR-0007 ([informe](reviews/2026-12-15-pack-referencia-brz-2020-adr-0007.md)): **PARTIAL** sin P0/P1, con P2-1 (numeración e inventario D-01…D-11), P2-2 (localización Brembo: p. 27 y secciones BR/FB/RB/PB, no las pp. 1761–1776 de Axle/differential), P3-1 (integración documental) y P3-2 (cautelas de identidad); R-1 admisible con condiciones y promoción condicionada de las 11 specs; G0-ref PARTIAL y G0 real PARTIAL sin cambio. Las correcciones del pack y la integración documental se aplicaron el mismo día y la re-revisión de cierre del Verificador ([informe](reviews/2026-12-15-pack-referencia-brz-2020-revision-cierre.md)) confirmó el cierre de P2-1, P2-2, P3-1 y P3-2: **PARTIAL**, sin P0/P1/P2 abiertos, G0-ref PARTIAL y G0 real PARTIAL sin cambio; cuatro P3 documentales (P3-N1…P3-N4) corregidos después del informe.

El 2026-12-15, con las respuestas del usuario (S-011 de obtención legítima con uso interno autorizado; internet solo fuentes oficiales o abiertas; prioridad «BRZ 2020: G0 y núcleo»), el [ADR-0008](adr/ADR-0008-brz-2020-modelo-de-trabajo-inicial-plataforma-multivehiculo.md) establece el **Subaru BRZ 2020 como modelo de trabajo inicial y pack principal** (con el GT86 congelado e intacto entonces (reactivado el 2026-12-17, ADR-0013)), la puerta **G0-BRZ** (criterios G0-BRZ-01…G0-BRZ-10; solo se cierra con PASS del Verificador y registro de Mavis), la neutralidad de vehículo del núcleo y el diseño de la ingesta (fase (d), con ADR de esquema de ingesta y migración). El ADR-0007 mantiene sus decisiones; solo se supera el encuadre «provisional». El pack BRZ estaba entonces en `draft`/no ejecutable; la auditoría QA del 2026-12-15 emitió **PARTIAL** sin P0/P1 (informe `docs/reviews/2026-12-15-auditoria-pivote-brz-nucleo-adr-0009.md`), con correcciones P2/P3 aplicadas y una re-auditoría posterior (PASS con observaciones P3 en pivote, núcleo y excepción). Después, tras T6, ADR-0011 y la re-auditoría final de QA del 2026-12-15, **G0-BRZ: PASS** (G0-BRZ-10, informe `docs/reviews/2026-12-15-reauditoria-final-g0-brz.md`), registrado en T8; el pack y el procedimiento están en `validated`/`executable: true` desde la promoción controlada del 2026-12-15 (`pack_hash 37ce3352…`, 24 pasos), tras re-auditorías PASS de la ADR-0012 y de la migración §9 y veredicto separado favorable; la verificación de cierre de QA (§1.3.7) fue **PASS** el 2026-12-15, por lo que la sesión ejecutable de G1 queda habilitada desde QA.

## 13. Decisiones abiertas

1. **Cierre de G0-BRZ:** **G0-BRZ cerrado con PASS de QA** emitido el 2026-12-15 (G0-BRZ-10, informe `docs/reviews/2026-12-15-reauditoria-final-g0-brz.md`) y registrado en T8; los puntos de soporte con soportes de gato quedan cubiertos internamente por la convalidación del usuario (ADR-0010; S-017; G0-BRZ-05 cumplido), con la reserva de fuente no oficial y la sustitución por fuente oficial Subaru aplicable cuando exista (C13). Tras T6 (2026-12-15) y ADR-0011 están documentados con página las precondiciones de arranque/fugas (spec textual nueva), D-14/D-15 `verified`, la unión condicional como pasos opcionales en el `Procedure`/`Step` YAML con bindings 2D y SVG licenciado, y D-17…D-23 `deprecated`. La corrección de la ADR-0012 (contrato v0.2: efectos con valor, desactivación del estado protegido/bajada con `lower_vehicle` y gate de arranque en el suelo, P2-01/P2-02; dictamen 2026-12-15: FAIL inicial, corrección aplicada) y su implementación obtuvieron re-auditoría PASS del 2026-12-15 (informe `docs/reviews/2026-12-15-reauditoria-correccion-adr-0012-contrato-v0-2.md`, SHA-256 `aad2ad21…`); la migración §9 del `Procedure` BRZ al contrato v0.2 fue ejecutada por el Archivista el 2026-12-15 (24 pasos, `pack_hash dd740847…`), re-auditada por QA con **PASS** el 2026-12-15 (informe `docs/reviews/2026-12-15-reauditoria-migracion-brz-v0-2-y-veredicto-validated.md`, SHA-256 `9edafedb…`) y promovida en control a `status: validated` y `executable: true` el 2026-12-15 (`pack_hash 37ce3352…`); la ADR-0012 actualizada con la promoción tiene SHA-256 `3e951a1e…`; la verificación de cierre de QA (§1.3.7) de la promoción fue **PASS** el 2026-12-15, por lo que la sesión ejecutable de G1 queda habilitada desde QA.
2. **Identidad y mercado del BRZ 2020:** confirmar el rótulo de mercado EE. UU. y la identidad (ZC6, 1998 cc, tipo constructivo, tracción) con página o ficha/registro oficial; si S-011 no lo acredita, queda declarado como no acreditado con cautela (G0-BRZ-02). **Dictamen QA 2026-12-15:** G0-BRZ-02 cumplido con reservas registradas: S-012/S-013/S-014 acreditan la edición EE. UU. 2020 con URL y fecha; ZC6 solo por S-015 (Japón, parcial) y «primera generación» no consta en fuente; quedan declarados con cautela.
3. **Orden del segundo trabajo** tras G1: frenos delanteros del BRZ (revisar S-011 p. 27 y secciones BR/FB/RB/PB), diagnóstico o ingesta multi-vehículo.
4. **Toolchain de escritorio:** Rust/Tauri y WebView2 requieren autorización expresa para instalar software del sistema; mientras tanto la fase (b) usa Node 26 sin dependencias y la UI puede empezar como web local.
5. **Licencia de S-011 y uso externo:** la declaración del usuario cubre el uso interno; para distribuir, publicar o comercializar el pack BRZ hace falta licencia verificada (R-1 no es una licencia). La licencia de código y packs está por decidir.
6. **Ingesta multi-vehículo y su esquema:** procedencia, licencia y condiciones estructuradas; ADR de esquema de ingesta y migración; la captura desde internet se limita a fuentes oficiales o abiertas.
7. **GT86 en reactivación (2026-12-17, ADR-0013):** biblioteca TechDoc capturada (S-014…S-020), G0-GT86 cerrado (PASS, `443e2f33…`); pendiente migración a v0.2 y vertical del cambio de aceite; sin equivalencia con el BRZ.
