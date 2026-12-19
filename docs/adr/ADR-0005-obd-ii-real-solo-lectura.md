# ADR-0005 · OBD-II real separado de la simulación, de solo lectura y local

- **Estado:** Aceptada — 2026-12-15; implementación pendiente (captura real post-MVP; `diag-engine` simulado en el MVP).
- **Fecha:** 2026-12-15
- **Ámbito:** `packages/diag-engine`, host Tauri (`apps/desktop`), presentación de diagnóstico y almacenamiento local de capturas.
- **Documentos de referencia:** [03-arquitectura.md](../03-arquitectura.md) §3, §7, §8, §10, §11; [07-calidad-seguridad-legal.md](../07-calidad-seguridad-legal.md) §3 (S-09, S-11), §8; [docs/schemas/README.md](../schemas/README.md); [ADR-0001](ADR-0001-stack-escritorio-y-nucleo-puro.md), [ADR-0003](ADR-0003-motor-determinista-fail-closed.md).

## Contexto

El MVP incluye un caso formativo de fallo de encendido P0301 con ECU simulada y etiquetado como sintético hasta validación. La captura OBD-II real del vehículo es una función posterior (post-MVP) que debe aislarse del núcleo y del dispositivo, ser de solo lectura y local, y no mezclarse automáticamente con la simulación. El perfil de unidad aún no registra adaptador OBD (`obd_adapter: null`) y el protocolo físico debe confirmarse con la unidad antes de prometer compatibilidad.

## Decisión

1. **Tres capas separadas:**
   - **`diag-engine` (simulación):** escenarios deterministas con causa oculta, síntomas, DTC, modelo de datos, pruebas, acciones de reparación y verificación. TypeScript puro; no usa red ni dispositivo; mismo pack + mismo caso + mismas acciones ⇒ mismo resultado. Es la única capa de diagnóstico del MVP.
   - **Captura real (post-MVP):** adaptador OBD-II → host Tauri → registro local de **solo lectura**. No se mezcla automáticamente con la simulación: el usuario decide si compara una captura real con un caso. Alternativa de entrada sin adaptador: importar archivos de captura CSV/log.
   - **Presentación:** una misma UI de diagnóstico consume el estado del motor; el origen **"simulado"** o **"captura real"** siempre está visible y no puede ocultarse.
2. **Solo lectura en el MVP y en la captura inicial.** Se usan servicios de solo lectura (p. ej. modos genéricos de SAE J1979 / ISO 15031-5). **No** se implementan borrado de DTC, actuadores, adaptaciones, reprogramación ni escrituras. Cualquier escritura futura exigiría confirmación explícita, procedimiento validado y un ADR nuevo; el MVP no la incluye.
3. **PID genéricos primero; específicos solo con fuente.** Los PID genéricos y los específicos del fabricante se separan en el modelo. Sin fuente registrada para un PID o un umbral específico del GT86, no se muestra como dato del vehículo (ni en simulación ni en captura). Los valores genéricos se etiquetan como genéricos.
4. **Compatibilidad no prometida.** El protocolo físico (p. ej. CAN), el adaptador y la disponibilidad de PID se confirman con la unidad antes de prometer compatibilidad; el perfil de unidad tiene `obd_adapter` pendiente. Si no se confirma, la captura real no se habilita.
5. **Capturas privadas y locales.** Las capturas reales son datos privados del usuario: viven solo en el almacenamiento local privado (SQLite/directorio de datos de la app), no se versionan ni se suben a la nube ni al pack. Se exportan solo si el usuario lo pide explícitamente; en exportaciones por defecto se enmascaran VIN y matrícula (S-11). El VIN nunca entra en el pack ni en el repositorio.
6. **Caso P0301 formativo.** Definición genérica de fallo de encendido en cilindro 1; el escenario concreto es **sintético** hasta validación y así se etiqueta en UI e informes. Debe documentar causa oculta, pruebas, datos esperados, datos que no deben usarse como concluyentes y verificación posterior. Su estructura v0.1 en el esquema del pack (`DiagnosticCase`) es mínima; el modelo detallado corresponde al Ingeniero de Diagnóstico OBD.
7. **Aviso de alcance (S-09).** La UI muestra que GarageTwin es una herramienta de formación y que la captura real es de solo lectura; no se borran códigos ni se actúa sobre el vehículo.
8. **Sin red en el núcleo.** `diag-engine` y el adaptador no se mezclan: el adaptador vive en el host Tauri con lista blanca de capacidades; el núcleo de simulación nunca importa APIs de dispositivo, Tauri ni red.

## Alternativas consideradas

- **Adaptador OBD dentro de `diag-engine` o de la simulación:** descartado; contamina el núcleo puro, impide replay y arriesga mezclar datos reales con escenarios.
- **Permitir borrado de DTC o actuadores en el MVP:** descartado por seguridad (S-09) y por alcance; requeriría ADR y procedimiento validados.
- **Mostrar PID específicos sin fuente como si fueran del GT86:** descartado; viola "ningún dato crítico sin fuente".
- **Subir capturas a la nube o compartirlas por defecto:** descartado; local-first y privacidad (S-11, RGPD).
- **Solo captura por archivo CSV/log:** se mantiene como alternativa de entrada, pero no sustituye la decisión de tener adaptador de solo lectura en el host Tauri cuando sea post-MVP.

## Consecuencias

**Positivas**

- El MVP entrega diagnóstico formativo determinista sin depender de hardware ni del coche real.
- La captura real queda aislada, es auditable y no contamina el replay ni la simulación.
- Privacidad por defecto: capturas locales, exportación explícita y VIN fuera del pack.

**Negativas y riesgos**

- La captura real no estará disponible en el MVP; el adaptador y el protocolo quedan pendientes de confirmar con la unidad.
- La doble fuente (simulado/real) exige que la UI mantenga el origen siempre visible y que las pruebas E2E lo verifiquen.
- El caso P0301 sintético necesita revisión técnica y de etiquetado antes de presentarse como validado.

## Reglas verificables

1. `packages/diag-engine` no importa Tauri, adaptadores de dispositivo, red ni DOM; sus escenarios son deterministas y se prueban con Vitest y replay.
2. El adaptador OBD real, cuando exista, vive en el host Tauri, expone solo operaciones de lectura y está en la lista blanca de capacidades; no existe ninguna operación de borrado de DTC, actuador o escritura en el MVP (revisión de código y de configuración).
3. La UI muestra siempre el origen "simulado" o "captura real" y el aviso de formación; una prueba E2E verifica ambos.
4. Una captura real no se usa automáticamente en un caso simulado: la comparación requiere acción explícita del usuario.
5. Ningún PID o umbral específico del fabricante se muestra como dato del GT86 sin fuente registrada; los genéricos se etiquetan como tales.
6. Las capturas reales se guardan en almacenamiento local privado, no entran en Git ni en el pack, y solo se exportan por petición del usuario con VIN/matrícula enmascarados por defecto.
7. El caso P0301 está marcado `synthetic: true` en el pack hasta su validación y documenta causa oculta, pruebas, datos esperados, datos no concluyentes y verificación posterior.

## Referencias

- [03-arquitectura.md](../03-arquitectura.md) §3 (adaptador OBD post-MVP, solo lectura), §7 (diagnóstico y OBD-II, tres capas, reglas de seguridad, caso P0301), §8 (persistencia local), §10 (seguridad y privacidad).
- [07-calidad-seguridad-legal.md](../07-calidad-seguridad-legal.md) §2 (alcance seguro), §3 (S-09, S-11), §8 (privacidad).
- [docs/schemas/README.md](../schemas/README.md) — `DiagnosticCase`, fuera de alcance v0.1.
- [vehicle-pack.v0.1.schema.json](../schemas/vehicle-pack.v0.1.schema.json) — `$defs/DiagnosticCase`, `manifestDiagnostic`.
- [ADR-0001](ADR-0001-stack-escritorio-y-nucleo-puro.md), [ADR-0003](ADR-0003-motor-determinista-fail-closed.md).
