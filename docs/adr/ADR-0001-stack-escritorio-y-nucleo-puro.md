# ADR-0001 · Stack de escritorio y límites del núcleo puro

- **Estado:** Aceptada — 2026-12-15; implementación pendiente.
- **Enmienda 2026-12-15 (fase (b) del ADR-0008, pendiente de revisión QA):** para el arranque del núcleo y del compilador se usan npm workspaces, validación de contrato sin dependencias externas y `node:test` con TypeScript nativo de Node 26, sin instalar paquetes; pnpm, Zod y Vitest quedan aplazados (ver «Enmienda de la fase (b)»).
- **Enmienda 2026-12-15 (revisión QA Q-08):** se endurecen las reglas de validación convergente: patrones con semántica ECMA-262 (o `re.fullmatch`/`\Z` en Python), campos con patrón sin `\n`/`\r`, `format: date` asertivo y fixtures de convergencia Zod↔JSON Schema con fechas inválidas y cadenas con salto de línea final. Informe: [revisión del esquema v0.1 y ADR-0001…0006](../reviews/2026-12-15-esquema-v0.1-adr-revision.md).
- **Fecha:** 2026-12-15
- **Ámbito:** `apps/desktop`, `packages/*`, monorepo y reglas de dependencias.
- **Documentos de referencia:** [03-arquitectura.md](../03-arquitectura.md) (§1, §2, §3, §9, §10, §11, §12), [07-calidad-seguridad-legal.md](../07-calidad-seguridad-legal.md), [04-hoja-de-ruta.md](../04-hoja-de-ruta.md) §3, [08-backlog-mvp.md](../08-backlog-mvp.md) (GT-001, GT-002, GT-003), [revisión QA del esquema v0.1 y ADR-0001…0006](../reviews/2026-12-15-esquema-v0.1-adr-revision.md) (Q-08).

## Contexto

GarageTwin es un simulador de reparación local-first para Windows 10/11, sin cuenta ni conexión en el MVP. El núcleo de dominio (reglas, resolución de especificaciones, compilación del pack, ECU simulada) debe ser determinista y comprobable sin interfaz, mientras que la presentación (React, visores 2D/3D) y el host de escritorio (ventana, archivos, SQLite) deben poder evolucionar sin arrastrar reglas de dominio.

En la Fase 0 todavía no existe código (ver [AGENTS.md](../../AGENTS.md) §7). Este ADR formaliza las decisiones de stack y de fronteras ya acordadas en [03-arquitectura.md](../03-arquitectura.md) para que el primer commit del monorepo nazca con ellas. No fija versiones de herramientas ni detalles de implementación que no estén en la arquitectura.

## Decisión

1. **Shell de escritorio: Tauri 2** (Windows 10/11 primero), con host Rust para ventana, sistema de archivos y SQLite. **Electron es el plan B** solo si Tauri frena el Tramo 1 por toolchain o WebView2; en ese caso el núcleo y la UI no cambian.
2. **UI: React + TypeScript + Vite.** El estado de interfaz se gestiona con **Zustand**, sin reglas de dominio: el estado de simulación vive en `sim-core`. El visor 3D usa **Three.js + React Three Fiber + Drei**. Ningún visor decide si una acción es válida.
3. **Persistencia local: SQLite + FTS5** a través del plugin de Tauri, en el directorio de datos de la app en el perfil del usuario (p. ej. `%LOCALAPPDATA%/GarageTwin` en Windows), nunca dentro del repositorio ni del bundle de solo lectura. Guarda perfil de unidad, sesiones (`pack_id`, `pack_version`, `pack_hash`, `unit_profile_snapshot`), eventos con `seq`, mediciones, informes, marcadores y ajustes según el esquema lógico de [03-arquitectura.md](../03-arquitectura.md) §8, implementado con migraciones versionadas. Los archivos JSON al inicio son una alternativa no recomendada para el historial.
4. **Paquetes: pnpm workspaces** con la estructura objetivo de [03-arquitectura.md](../03-arquitectura.md) §9: `apps/desktop`, `packages/sim-core`, `packages/pack-compiler`, `packages/diag-engine`, `packages/viewer-2d`, `packages/viewer-3d`, `packages/ui-kit`, más `vehicle-packs/`, `docs/`, `tools/` y `tests/`.
5. **Esquemas y validación: Zod + JSON Schema generado.** En Fase 0, sin código, la revisión normativa del contrato del pack es [vehicle-pack.v0.1.schema.json](../schemas/vehicle-pack.v0.1.schema.json) (JSON Schema draft 2020-12, con su guía [docs/schemas/README.md](../schemas/README.md)). Al implementar `pack-compiler`, los esquemas Zod se escribirán conformes a ese contrato y la validación local comprobará con fixtures que el JSON Schema generado acepta y rechaza los mismos casos; cualquier divergencia se corrige con enmienda de este ADR o del esquema, nunca silenciándola. **Ajv** queda como alternativa solo si se necesita JSON Schema puro.
6. **Pruebas:** **Vitest** para núcleo y compilador (reglas, gates, resolución de specs, mediciones, unidades, informe, fixtures válidos e inválidos de cada código `E-*`, replay determinista); **Playwright** para E2E sobre la app empaquetada; **axe** para accesibilidad; Testing Library para componentes si hace falta. Ninguna puerta de salida se aprueba solo con pruebas automáticas: la revisión de fuentes y seguridad es obligatoria.
7. **Límites del núcleo puro.** `packages/sim-core`, `packages/pack-compiler` y `packages/diag-engine` son **TypeScript puro** y no pueden importar ni usar:
   - React, React DOM, JSX ni componentes de UI;
   - APIs del DOM o del navegador (`window`, `document`, `localStorage`, etc.);
   - Three.js, React Three Fiber, Drei ni ningún visor;
   - APIs de Tauri (`@tauri-apps/*`), plugins de Tauri ni IPC;
   - red (`fetch`, `WebSocket`, HTTP, telemetría);
   - acceso directo a disco, reloj del sistema o aleatoriedad no sembrada dentro de las reglas.

   Reciben datos por parámetros y contratos. `pack-compiler` puede leer archivos solo a través de un adaptador de entrada inyectado por la capa de aplicación; su lógica de validación, resolución y compilación es pura. `diag-engine` tampoco conoce dispositivo ni red. **Mismo pack + misma unidad + mismas acciones ⇒ mismo resultado.**
8. **Dependencias permitidas** ([03-arquitectura.md](../03-arquitectura.md) §9): `apps/desktop → packages/*`; `viewer-* → ui-kit`; `sim-core`, `diag-engine` y `pack-compiler` no dependen de `apps` ni de visores. El compilador puede compartir tipos con `sim-core` mediante un paquete `contracts` si hace falta, sin invertir dependencias de dominio. Los visores presentan estado y bindings; no contienen reglas de dominio ni deciden la validez de una acción.
9. **Superficie de seguridad** ([03-arquitectura.md](../03-arquitectura.md) §10): Tauri con lista blanca de capacidades (lectura de recursos, SQLite, diálogos de archivo, exportación), sin shell arbitraria ni acceso remoto; contenido local empaquetado con CSP estricta y sin scripts remotos; enlaces externos abiertos en el navegador del sistema con confirmación; versiones fijadas, auditoría de dependencias en la validación local y sin telemetría ni analytics en el MVP. Los documentos y notas de terceros se tratan como datos no confiables.
10. **Exportación y copia de seguridad:** informes Markdown/JSON en el MVP (PDF más adelante si hace falta); export/import de perfil y sesiones en JSON; sin sincronización en nube; borrado de datos desde Ajustes.
11. **Endurecimiento de la validación (enmienda QA Q-08):** la validación de patrones se hace con motor **ECMA-262** (Ajv/Zod) o, en Python, con `re.fullmatch`/`\Z` (con `re.search` y `$`, una cadena terminada en `\n` puede colarse). Los campos con patrón (IDs, reglas, rutas, fechas) no admiten `\n`/`\r`. `format: date` es **asertivo**: se valida con `FormatChecker` o con `format-assertion` activado, y una fecha inválida (`2026-02-30`, `2026-13-45`) es error. Estas reglas aplican por igual al JSON Schema de `docs/schemas/` y a los esquemas Zod de `pack-compiler`.

### Enmienda de la fase (b) · ADR-0008 (2026-12-15)

Mientras no se autoricen dependencias externas ni el toolchain Rust/Tauri, el arranque del núcleo y del compilador (fase (b) del [ADR-0008](ADR-0008-brz-2020-modelo-de-trabajo-inicial-plataforma-multivehiculo.md) §6) se rige por:

- **Paquetes:** npm workspaces (npm 11.16.0 disponible), no pnpm.
- **Ejecución y pruebas:** TypeScript nativo de Node 26 y `node:test`; sin `tsc`, Zod, Vitest ni instalación de paquetes. La validación del contrato v0.1 en el compilador es propia y sin dependencias; la convergencia Zod↔JSON Schema (§5, regla 6) se retoma cuando el usuario autorice instalar dependencias, con enmienda o ADR.
- **Límites del núcleo (§7), dependencias permitidas (§8), seguridad (§9) y reglas verificables 1, 2, 4 y 7:** siguen vigentes sin cambios. Las reglas 3, 5, 6 y 8 se adaptan en la fase (b) a lo que exista (sin apps/desktop, sin SQLite ni Zod todavía) y se comprobarán cuando existan esos componentes.

## Alternativas consideradas

- **Electron como shell principal:** descartado por instalador y consumo mayores; se conserva como plan B si Tauri bloquea el Tramo 1, sin cambiar núcleo ni UI.
- **Svelte o Solid en la UI:** viables si el equipo los domina; no afectan al núcleo. Se elige React + TypeScript + Vite por ecosistema y reutilización de componentes.
- **Redux/RTK para estado de UI:** más ceremonia; Zustand es suficiente y no contamina el dominio.
- **Ajv en lugar de Zod:** solo si se necesita JSON Schema puro; Zod da errores legibles y tipos en compilador y borde de aplicación.
- **Godot/Unity para el 3D:** solo tendría sentido si VR fuese requisito central; implicaría más coste de integración.
- **Archivos JSON en vez de SQLite:** fricción para historial, eventos y FTS; no recomendado.
- **npm workspaces:** se elige pnpm por monorepo ligero y reproducible.
- **Poner reglas de dominio en la UI, en el host Tauri o en los visores:** rechazado; rompe determinismo, tests puros y la regla de que el visor nunca decide validez.

## Consecuencias

**Positivas**

- Instalador pequeño, bajo consumo y funcionamiento offline; el host Rust concentra archivos y SQLite.
- Núcleo puro, rápido de probar con Vitest y portable a otro shell o UI.
- Fronteras claras entre contenido (pack), dominio (núcleo), presentación y persistencia.
- Contrato del pack validable con JSON Schema estándar desde ya, sin esperar al código.

**Negativas y riesgos**

- Dependencia del toolchain Rust y de WebView2 en Windows; mitigación: plan B Electron acordado.
- Mantener alineados Zod y el JSON Schema de `docs/schemas/` exige fixtures y disciplina de revisión.
- SQLite + FTS5 requiere migraciones versionadas desde el primer día.
- Las reglas de frontera solo son reales si se comprueban automáticamente; se incluyen como reglas verificables.
- Un cambio futuro a Electron costaría shell/host, no dominio ni UI.

## Reglas verificables

1. Ningún archivo de `packages/sim-core`, `packages/diag-engine` o `packages/pack-compiler` importa React, `react-dom`, Three.js, R3F, Drei, `@tauri-apps/*`, APIs del DOM ni módulos de red; una prueba de frontera ejecutada en entorno sin DOM falla si aparece alguno.
2. Las funciones de reglas del núcleo (`applyAction`, resolución de specs, compilador, comparación de medidas) no llaman a `Math.random`, no leen el reloj real ni variables de entorno/red; el replay determinista lo verifica (ADR-0003).
3. El grafo de dependencias cumple §9: `apps/desktop → packages/*`; `viewer-* → ui-kit`; el núcleo no depende de `apps` ni de visores (comprobación automática en la validación local, GT-003).
4. Toda sesión persistida contiene `pack_id`, `pack_version`, `pack_hash`, `unit_profile_snapshot`, eventos con `seq` y mediciones; el esquema SQLite solo cambia con migraciones versionadas.
5. La configuración de Tauri enumera solo capacidades de lectura de recursos, SQLite, diálogos y exportación; no hay shell arbitraria, acceso remoto ni telemetría.
6. Los esquemas Zod de `pack-compiler` y el JSON Schema de `docs/schemas/` aceptan y rechazan los mismos fixtures válidos e inválidos; una divergencia rompe la validación. Los fixtures de convergencia incluyen fechas inválidas (`2026-02-30`, `2026-13-45`) y cadenas con salto de línea final (`… == true\n`) en campos con patrón, y ambos validadores las rechazan: los patrones se evalúan con semántica ECMA-262 (Ajv/Zod) o, en Python, con `re.fullmatch`/`\Z` (nunca `re.search` con `$`), `format: date` es asertivo (`FormatChecker` o `format-assertion` activado) y los campos con patrón no admiten `\n`/`\r`.
7. Ninguna decisión de validez de acción se implementa en `apps/desktop`, `viewer-2d` o `viewer-3d`.
8. Los datos locales (SQLite, exportaciones) se escriben en el directorio de datos de la app, nunca dentro del repositorio, del pack ni del bundle de solo lectura.

## Referencias

- [03-arquitectura.md](../03-arquitectura.md) — principios, contenedores, stack, estructura del monorepo, seguridad, pruebas, ADR.
- [07-calidad-seguridad-legal.md](../07-calidad-seguridad-legal.md) — invariantes S-01…S-12, privacidad y licencias.
- [04-hoja-de-ruta.md](../04-hoja-de-ruta.md) §3 — Fase 0 y entregables.
- [08-backlog-mvp.md](../08-backlog-mvp.md) — GT-001, GT-002, GT-003.
- [AGENTS.md](../../AGENTS.md) — reglas de oro y propiedad de agentes.
- [docs/schemas/README.md](../schemas/README.md) — contrato v0.1 y reglas del compilador.
- [revisión QA del esquema v0.1 y ADR-0001…0006](../reviews/2026-12-15-esquema-v0.1-adr-revision.md) — hallazgo Q-08 (endurecimiento de validación).
