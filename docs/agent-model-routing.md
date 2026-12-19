# Reparto de modelos entre agentes · GarageTwin

- **Estado (2026-12-18, vigente):** **todos los subagentes** usan el **modelo del plan actual** `minimax/DeepSeek-Flash` (proveedor `minimax`, el mismo modelo de la sesión principal `mavis`; alias visible «DeepSeek-Flash»); **ningún** agente usa `custom_provider:openkodo` ni `MiniMax-M4`. El reparto de esfuerzos no cambia (`high`: `sim-core-architect`, `verifier`, `workshop-ux-3d`, `model-routing-steward`; `low`: `gt86-archivist`, `obd-diagnostics`, `explore`, `worker`). `qa-safety-verifier` fue eliminado el 2026-12-19 (ver «Actualización 2026-12-19» al final).
- **Estado (2026-12-17, histórico):** **todos** los agentes del reparto usan **DeepSeek V4.1 Flash 1214** de OpenKodo (`custom_provider:openkodo/deepseek-v4.1-flash-1214`); **ningún** agente usa `MiniMax-M4`. El esfuerzo (`effort`) se asigna según la necesidad de cada agente (`high` para seguridad, arquitectura, diseño/UI, auditoría y enrutamiento; `low` para extracción, documentación, exploración y trabajo mecánico; `max` solo como escalado puntual justificado y revertido).
- **Decisión vinculante del usuario (2026-12-17):** (1) todos los agentes usan DeepSeek — `deepseek-v4.1-flash-1214` es el único DeepSeek permitido por el plan (`deepseek-v4-pro-0813` dio 403 `team_model_not_allowed`); (2) nadie usa `MiniMax-M4` (prohibido en cualquier configuración de agente y en la política activa); (3) el esfuerzo se asigna según la necesidad de cada agente; (4) la regla queda registrada en el agente balanceador `model-routing-steward` (su `agent.md`, descripción incluida) y en este documento.
- **Responsable:** `model-routing-steward` (Gestor de Enrutamiento de Modelos); supervisión de Mavis.
- **Ámbito:** asignación de modelo y esfuerzo de razonamiento por agente en MiniMax Code. No cambia contratos, esquemas ni el contenido de dominio de GarageTwin.
- **M4 prohibido / ya no se usa:** `MiniMax-M4` quedó descartado por decisión del usuario el 2026-12-17; sigue apareciendo en el catálogo del proveedor, pero no se asigna a ningún agente ni se recomienda como alternativa. Las menciones a M4 en este documento son solo históricas o motivo de la decisión.

## Proveedor y catálogo

- El proveedor está dado de alta en `C:/Users/usuario/.minimax/config.yaml` (solo lectura) como `custom_provider.openkodo` (nombre OpenKodo, `api: openai-completions`, `baseURL: https://api.openkodo.ai/v1`, api-key transversal del usuario que no se copia en documentos ni configs de agente).
- Clave canónica en el frontmatter `agent.md`: `custom_provider:openkodo/<modelId>` (el runtime la parsea como provider `custom_provider:openkodo` + modelo).
- **`custom_provider.openkodo.deepseek-v4.1-flash-1214`** («DeepSeek V4.1 Flash 1214»): `enabled: true`, modalidades texto/imagen, contexto 1 000 000, salida 65 536, `reasoning: true`, `thinking_config.mode: forced_on` y **`effortOptions: none, low, high, max`** (no existe `medium` ni `default` en este modelo). Es el único modelo que se asigna.
- **Histórico (M4 descartado):** el catálogo local todavía declara `custom_provider.openkodo.MiniMax-M4` (`effortOptions: low, medium, high, max`), y el 2026-12-15/16 se usó para el tramo fuerte (5 agentes) con incidentes 503/504 del proveedor. El 2026-12-17 el usuario decidió que nadie use M4; **prohibido** como `model` de cualquier agente.
- Sonda `GET /v1/models` (2026-12-16 19:34 CET): OpenKodo lista, entre otros, `MiniMax-M4`, `deepseek-v4.1-flash-1214`, `deepseek-v4.1-flash-1017`, `deepseek-v4.1-flash-economy`, `deepseek-v4-pro-0813`, `claude-opus-5-5`, `claude-sonnet-5-5`, `gpt-6.3-astra`, `gpt-6.2-astra`, `glm-5.3`, `glm-5.3-flash` y modelos de imagen/vídeo. Sondas `POST /v1/chat/completions` (19:34–19:36 CET): `deepseek-v4.1-flash-1214` → 200; `glm-5.3` y `deepseek-v4.1-flash-economy` → 200; `deepseek-v4-pro-0813`, `claude-opus-5-5` y `gpt-6.3-astra` → 403 `team_model_not_allowed` (fuera del plan).

## Reparto vigente (2026-12-17)

Todos los agentes: `model: custom_provider:openkodo/deepseek-v4.1-flash-1214`.

| Agente | Esfuerzo | Motivo | Escalado / retorno |
|---|---|---|---|
| `sim-core-architect` | `high` | Núcleo determinista, compilador, fail-closed y ADR; decisiones de contrato. | `low` solo para tareas repetitivas de tests ya diseñadas; `max` puntual si se justifica. |
| `verifier` (builtin) | `high` | Auditoría, revisión y veredictos contra evidencia. | `low` solo para revisiones mecánicas de bajo riesgo. |
| `workshop-ux-3d` | `high` | Diseño e implementación de UI y visores 2D/3D; verificación visual. | `low` para listas y documentos; `max` puntual en revisión visual/rendimiento compleja. |
| `model-routing-steward` | `high` | Decisión de reparto, auditoría de configuraciones y política. | `low` si solo ejecuta cambios ya decididos y verificados. |
| `gt86-archivist` | `low` | Mayor volumen de tokens (PDFs, YAML, README, procedimientos). | `high` puntual para conflictos de fuentes, licencia R-1 o resúmenes delicados. |
| `obd-diagnostics` | `low` | Motor determinista, fixtures, DTC/PID y pruebas. | `high` puntual para diseñar máquinas de estados o revisar seguridad. |
| `explore` (builtin) | `low` | Búsqueda de solo lectura y resúmenes: coste y latencia mínimos. | — |
| `worker` (builtin) | `low` | Producción acotada y repetitiva. | `high` puntual si la tarea es código difícil o cambio amplio. |
| `mavis` (orquestación) | sin `model`/`effort` propios | Hereda el modelo global (`deepseek-v4.1-flash-1214`) y el esfuerzo global; no se toca. | — |
| `bunny` (builtin) | sin `model`/`effort` propios | Hereda el modelo global (`deepseek-v4.1-flash-1214`); fuera del reparto de GarageTwin; no se toca. | — |

Nota: `deepseek-v4.1-flash-1214` admite `none`, `low`, `high` y `max`; no existe `medium`. El reparto usa `high` o `low` como base; `max` queda reservado a escalados puntuales justificados y revertidos al terminar la tarea.

## Reglas de eficiencia

1. Modelo único: DeepSeek V4.1 Flash 1214 para todos. La calidad se ajusta con el `effort`, no cambiando de modelo; `MiniMax-M4` está prohibido.
2. `high` para decidir, diseñar, escribir código difícil, UI/visión, auditar y emitir veredictos de seguridad; `low` para leer, extraer, documentar, explorar, repetir y validar mecánicamente.
3. No dejar `max` como valor por defecto: es solo un escalado puntual para una tarea concreta, documentado y revertido al valor base del agente al terminar. `none` no se usa en el reparto.
4. Antes de iterar con `high` sobre un borrador, producirlo con `low` y subir solo para revisar o adjudicar si hace falta.
5. Todo cambio de modelo o esfuerzo se registra en este documento (fecha, agente, antes→después, motivo, verificación, coste esperado) y se revierte si no hay mejora medible.
6. El `config.yaml` global, la whitelist de proveedores y las credenciales no se tocan sin autorización explícita del usuario. No se inventan alias de modelos no configurados.
7. Si OpenKodo devuelve 503/504/403, no se cambia a otro proveedor ni a M4 por cuenta propia: se revierte o se espera según indique el usuario y se registra.

## Mecanismo de cambio

- Por agente: frontmatter de `agent.md` — `C:/Users/usuario/.minimax/agents/<agente>/agent.md` (custom) y `C:/Users/usuario/.minimax/agents/.builtin/<agente>/agent.md` (`explore`, `worker`, `verifier`) — con `model: custom_provider:openkodo/deepseek-v4.1-flash-1214` y `effort: high|low` (`max` solo puntual). Preservar `name`, `description`, `x-mavis`, `tools` y el cuerpo.
- Espejo legado: `config.yaml` del agente (`C:/Users/usuario/.minimax/agents/<agente>/config.yaml`; para `explore`, `worker`, `verifier` también en `C:/Users/usuario/.minimax/agents/<agente>/config.yaml`) con `model:` y `thinking.effort:` al mismo valor. El runtime no lo lee para resolver el modelo, se mantiene por coherencia.
- `mavis` y `bunny` no tienen `model` propio y no se tocan: heredan `deepseek-v4.1-flash-1214` del global.
- Antes de cambiar, comprobar el catálogo local (`C:/Users/usuario/.minimax/config.yaml`, solo lectura). Un cambio de modelo se resuelve al abrir sesiones nuevas.
- Verificación obligatoria: lectura de vuelta del frontmatter y del espejo, barrido de `C:/Users/usuario/.minimax/agents/` (0 campos `model` con `MiniMax-M4`, todos los `effort` en `none|low|high|max`) y, cuando el alcance lo permita, prueba mínima con el agente (tarea hija sin `model` explícito) comprobando el modelo efectivo en la sesión; si no arranca o no respeta el modelo, revertir y reportar.

## Registro de cambios

### 2026-12-17 — Paso único a DeepSeek y esfuerzo por necesidad (decisión del usuario)

Cambio aplicado por Mavis el 2026-12-17 (verificación previa) y auditado/leído de vuelta por `model-routing-steward` el 2026-12-17. Espejo `config.yaml` sincronizado en los 9 agentes.

| Agente | Antes (modelo / effort) | Después (modelo / effort) | Motivo | Verificación |
|---|---|---|---|---|
| `sim-core-architect` | `deepseek-v4.1-flash-1214` (OpenKodo) / — | `deepseek-v4.1-flash-1214` / `high` | Núcleo, compilador y ADR: decisiones de contrato. | Lectura de vuelta OK (frontmatter + espejo). |
| `qa-safety-verifier` | `deepseek-v4.1-flash-1214` (OpenKodo) / — | `deepseek-v4.1-flash-1214` / `high` | Veredictos de seguridad independientes. | Lectura de vuelta OK (frontmatter + espejo). |
| `verifier` (builtin) | `deepseek-v4.1-flash-1214` (OpenKodo) / — | `deepseek-v4.1-flash-1214` / `high` | Auditorías y veredictos. | Lectura de vuelta OK (frontmatter + espejo). |
| `workshop-ux-3d` | `MiniMax-M4` / `medium` (histórico) | `deepseek-v4.1-flash-1214` / `high` | Diseño/implementación UI/3D; `medium` no existe en DeepSeek. | Lectura de vuelta OK (frontmatter + espejo). |
| `model-routing-steward` | `MiniMax-M4` / `medium` (histórico) | `deepseek-v4.1-flash-1214` / `high` | Política de reparto y auditoría; `medium` no existe en DeepSeek. `agent.md` reescrito con la política DeepSeek única y M4 prohibido. | Lectura de vuelta OK (frontmatter + espejo). |
| `gt86-archivist` | `deepseek-v4.1-flash-1214` (OpenKodo) / — | `deepseek-v4.1-flash-1214` / `low` | Volumen alto de documentos/YAML/README. | Lectura de vuelta OK (frontmatter + espejo). |
| `obd-diagnostics` | `deepseek-v4.1-flash-1214` (OpenKodo) / — | `deepseek-v4.1-flash-1214` / `low` | Motor determinista, fixtures, DTC/PID. | Lectura de vuelta OK (frontmatter + espejo). |
| `explore` (builtin) | `deepseek-v4.1-flash-1214` (OpenKodo) / — | `deepseek-v4.1-flash-1214` / `low` | Búsqueda y resumen de solo lectura. | Lectura de vuelta OK (frontmatter + espejo). |
| `worker` (builtin) | `deepseek-v4.1-flash-1214` (OpenKodo) / — | `deepseek-v4.1-flash-1214` / `low` | Producción acotada y repetitiva. | Lectura de vuelta OK (frontmatter + espejo). |
| `mavis`, `bunny` | sin `model` propio (heredan el global) | sin cambios: heredan `deepseek-v4.1-flash-1214` | No se tocan. | Comprobado: no tienen `model` en `agent.md`. |

- **Motivo:** decisión vinculante del usuario (2026-12-17): todos DeepSeek, nadie M4, esfuerzo por necesidad; `deepseek-v4-pro-0813` quedó fuera por 403 `team_model_not_allowed`.
- **Rotación anterior (histórico):** el 2026-12-15 los nueve agentes pasaron de heredar `DeepSeek-Flash` a un reparto 5 + 4 (`MiniMax-M4` `high`/`medium` para arquitecto, QA, verifier, UX y steward; `DeepSeek-Flash` `default` para archivist, OBD, explore y worker); el 2026-12-16 se migró a claves OpenKodo (`MiniMax-M4` y `deepseek-v4.1-flash-1214` con `effort: low` para los cuatro de volumen). El 2026-12-16 19:34–20:06 M4 devolvió 503/504 en OpenKodo y se restauró a las 20:21. El 2026-12-17 M4 queda prohibido y todo pasa a DeepSeek.
- **Verificación (2026-12-17, lectura de vuelta por `model-routing-steward`):** los 9 `agent.md` (6 custom + `verifier`, `explore`, `worker`) declaran `model: custom_provider:openkodo/deepseek-v4.1-flash-1214` con el `effort` de la tabla; los 9 `config.yaml` espejo coinciden (`model:` y `thinking.effort:`); barrido de `C:/Users/usuario/.minimax/agents/`: 0 campos `model` con `MiniMax-M4` (las únicas menciones a M4 eran el `agent.md` del steward, ya reescrito: ahora solo figura como prohibido); `mavis` y `bunny` sin `model` propio; catálogo global (solo lectura) declara para `deepseek-v4.1-flash-1214` las opciones `none, low, high, max`.
- **Sesiones nuevas:** el modelo y el esfuerzo de un agente se resuelven al abrir sesiones nuevas; las sesiones ya abiertas conservan el modelo con el que se iniciaron. La prueba mínima de tarea hija sin `model` explícito no se ejecutó en este turno (el steward no delega tareas); queda como comprobación de arranque cuando Mavis abra sesiones con los agentes. Evidencia previa del tramo DeepSeek: tarea hija `bg_8876f02a-2e99-4026-a8b9-20cdb4e6e163` (sesión `mvs_d28e340d0e864210b98bed6beb287b69`, `explore`, 2026-12-16): `effectiveModel = custom_provider:openkodo/deepseek-v4.1-flash-1214`, `effort = low`, respuesta `OK-OPENKODO-DS`.
- **Coste/calidad esperado:** todos los agentes en el modelo barato de OpenKodo con el mismo techo de contexto (1 M); el esfuerzo `high` en 5 agentes de decisión/auditoría y `low` en 4 de volumen/mecánicos debe mantener la calidad de veredictos y contratos sin el coste ni los incidentes de M4. Si `high` no aporta mejora medible en algún agente, se revisa con piloto A/B y se devuelve a `low`.
- **Estado:** aplicado y verificado por lectura de vuelta; pendiente de prueba mínima de sesión hija al abrir sesiones nuevas.

## Migración a GarageTwin (2026-12-17)

Auditoría de solo lectura por `model-routing-steward` el 2026-12-17 tras la migración del workspace de la sesión antigua a `C:\Users\usuario\GarageTwin` (sin sesiones de prueba para no generar coste). **Resultado: el reparto y la configuración de los agentes son los mismos que antes de la migración; no hubo nada que corregir.**

| Agente | `model` | `effort` | Workspace / prompt | Espejo `config.yaml` |
|---|---|---|---|---|
| `sim-core-architect` | `custom_provider:openkodo/deepseek-v4.1-flash-1214` | `high` | `defaultWorkspaceDir: C:\Users\usuario\GarageTwin`; prompt con espacio de trabajo `C:\Users\usuario\GarageTwin` | `agents/sim-core-architect/config.yaml` coincide (`effort: high`) |
| `qa-safety-verifier` | `custom_provider:openkodo/deepseek-v4.1-flash-1214` | `high` | `defaultWorkspaceDir: C:\Users\usuario\GarageTwin`; prompt con espacio de trabajo `C:\Users\usuario\GarageTwin` | `agents/qa-safety-verifier/config.yaml` coincide (`effort: high`) |
| `verifier` (builtin) | `custom_provider:openkodo/deepseek-v4.1-flash-1214` | `high` | sin `defaultWorkspaceDir` propio (builtin); prompt genérico | `agents/verifier/config.yaml` coincide (`effort: high`) |
| `workshop-ux-3d` | `custom_provider:openkodo/deepseek-v4.1-flash-1214` | `high` | `defaultWorkspaceDir: C:\Users\usuario\GarageTwin`; prompt con espacio de trabajo `C:\Users\usuario\GarageTwin` | `agents/workshop-ux-3d/config.yaml` coincide (`effort: high`) |
| `model-routing-steward` | `custom_provider:openkodo/deepseek-v4.1-flash-1214` | `high` | `defaultWorkspaceDir: C:\Users\usuario\GarageTwin`; prompt con workspace `C:\Users\usuario\GarageTwin` | `agents/model-routing-steward/config.yaml` coincide (`effort: high`) |
| `gt86-archivist` | `custom_provider:openkodo/deepseek-v4.1-flash-1214` | `low` | `defaultWorkspaceDir: C:\Users\usuario\GarageTwin`; prompt con espacio de trabajo `C:\Users\usuario\GarageTwin` | `agents/gt86-archivist/config.yaml` coincide (`effort: low`) |
| `obd-diagnostics` | `custom_provider:openkodo/deepseek-v4.1-flash-1214` | `low` | `defaultWorkspaceDir: C:\Users\usuario\GarageTwin`; prompt con espacio de trabajo `C:\Users\usuario\GarageTwin` | `agents/obd-diagnostics/config.yaml` coincide (`effort: low`) |
| `explore` (builtin) | `custom_provider:openkodo/deepseek-v4.1-flash-1214` | `low` | sin `defaultWorkspaceDir` propio (builtin); prompt genérico | `agents/explore/config.yaml` coincide (`effort: low`) |
| `worker` (builtin) | `custom_provider:openkodo/deepseek-v4.1-flash-1214` | `low` | sin `defaultWorkspaceDir` propio (builtin); prompt genérico | `agents/worker/config.yaml` coincide (`effort: low`) |
| `mavis`, `bunny` (builtin) | sin `model` propio | sin `effort` propio | no se tocan (heredan el global) | sin `config.yaml` espejo en `agents/` |

- **Evidencia (lectura de vuelta, rutas relativas a `C:/Users/usuario/.minimax/`):** frontmatter `model`/`effort` en `agents/sim-core-architect/agent.md:4-5`, `agents/qa-safety-verifier/agent.md:4-5`, `agents/workshop-ux-3d/agent.md:4-5`, `agents/model-routing-steward/agent.md:4-5`, `agents/gt86-archivist/agent.md:5-6`, `agents/obd-diagnostics/agent.md:4-5`, `.builtin/explore/agent.md:4-5`, `.builtin/worker/agent.md:4-5`, `.builtin/verifier/agent.md:4-5`; `defaultWorkspaceDir: C:\Users\usuario\GarageTwin` en `agents/<agente>/agent.md:9` (línea 10 en `gt86-archivist/agent.md`); los 9 espejos (`agents/<agente>/config.yaml`, incluidos `agents/explore`, `agents/worker` y `agents/verifier`) tienen `model:` en la línea 1 y `thinking.effort:` en la línea 3 iguales al frontmatter.
- **Prompts:** los 6 agentes custom declaran `Espacio de trabajo: C:\Users\usuario\GarageTwin` (`gt86-archivist/agent.md:60`; `obd-diagnostics`, `workshop-ux-3d`, `sim-core-architect`, `qa-safety-verifier` en la línea 14) y `model-routing-steward` usa `C:\Users\usuario\GarageTwin` en su ámbito; 0 coincidencias del ID del workspace antiguo (`mvs_cbf…614a5`) en `agents/` (en esta política solo aparece en esta nota de verificación).
- **Barrido:** 0 campos `model` con `MiniMax-M4` en `C:/Users/usuario/.minimax/agents/` (las únicas menciones a M4 están en `agents/model-routing-steward/agent.md` como prohibición); todos los `effort` son `low` o `high`, válidos para DeepSeek (`none`, `low`, `high`, `max`). Catálogo global (solo lectura): `custom_provider.openkodo.deepseek-v4.1-flash-1214` con `effortOptions: none, low, high, max` (`config.yaml:268-284`).
- **Observación (fuera del ámbito del steward; sin cambios):** el `config.yaml` global (solo lectura) declara `defaultModel: minimax/DeepSeek-Flash` (línea 234; modelo `minimax` «DeepSeek-Flash-1214», contexto 400 000) y `defaultModelThinking.effort: max` (líneas 252-253), que es lo que heredan `mavis` y `bunny`. La configuración global no se toca sin autorización explícita del usuario; se reporta para que Mavis/usuario confirme si debe seguir así o apuntar a `custom_provider:openkodo/deepseek-v4.1-flash-1214`.
- **Cambios realizados:** ninguno en agentes ni en `config.yaml`; solo se añade esta sección de registro en `docs/agent-model-routing.md`.
- **Sesiones:** el modelo y el esfuerzo se resuelven al abrir sesiones nuevas; las sesiones ya abiertas conservan su modelo y esfuerzo históricos y no se tocan. En esta verificación no se lanzaron sesiones hijas de prueba (lectura de vuelta de archivos y del catálogo local).
- **Estado:** verificado por lectura de vuelta; reparto sin cambios respecto al 2026-12-17.

## Verificación histórica (2026-12-16, 19:31–19:36 CET)

- **Frontmatter leído de vuelta** en los nueve `agent.md` (custom y builtin) y `config.yaml` legado sincronizado.
- **DeepSeek:** tarea hija `bg_8876f02a-2e99-4026-a8b9-20cdb4e6e163` (`explore`): `effectiveModel = custom_provider:openkodo/deepseek-v4.1-flash-1214`, `thinking = {"effort":"low"}`; respuesta `OK-OPENKODO-DS`; fila en `local_runtime_token_usage` con 1 025 tokens de entrada y 33 de salida.
- **M4 (histórico, hoy prohibido):** tarea hija `bg_18ee0357-26d8-4b10-bf41-c4769a20d489` (`model-routing-steward`): el runtime resolvió `custom_provider:openkodo/MiniMax-M4` `medium`, pero OpenKodo devolvió 503 `model_unavailable` / 504; sonda directa 200 (`pong`, 4 720 ms) a las 20:21 CET. Descartado el 2026-12-17.
- **Sesión raíz `mavis`:** marcha con `custom_provider:openkodo/deepseek-v4.1-flash-1214`.

## Actualización 2026-12-18 — Subagentes al plan actual (decisión del usuario)

**Motivo.** El proveedor BYOK `custom_provider:openkodo/deepseek-v4.1-flash-1214` devolvió HTTP 429 «You've used 100% of your 7-day allowance. It refills at Dec 22, 18:15 UTC» en las tareas de subagentes durante el 2026-12-18 (p. ej. `bg_1785e80d…`, `bg_c7145615…`). El usuario ordenó el 2026-12-18 (~20:20 CET): «Pasa el proveedor de subagentes al Plan actual». La sesión principal `mavis` funciona en el plan actual con `minimax/DeepSeek-Flash` (`defaultModel` del `config.yaml` global), así que los subagentes pasan al mismo modelo y proveedor.

**Cambio aplicado por Mavis el 2026-12-18 (~20:30 CET):** en los 9 `agent.md` (frontmatter `model`) y sus 9 `config.yaml` espejo (línea `model:`) se sustituye `custom_provider:openkodo/deepseek-v4.1-flash-1214` por `minimax/DeepSeek-Flash`. El `effort` no cambia. `mavis` y `bunny` siguen sin `model` propio. El prompt de `model-routing-steward` se actualiza a la nueva política (la política anterior de OpenKodo queda como histórico en este documento).

| Agente | Antes (modelo / effort) | Después (modelo / effort) |
|---|---|---|
| `sim-core-architect` | `custom_provider:openkodo/deepseek-v4.1-flash-1214` / `high` | `minimax/DeepSeek-Flash` / `high` |
| `qa-safety-verifier` | `custom_provider:openkodo/deepseek-v4.1-flash-1214` / `high` | `minimax/DeepSeek-Flash` / `high` |
| `verifier` (builtin) | `custom_provider:openkodo/deepseek-v4.1-flash-1214` / `high` | `minimax/DeepSeek-Flash` / `high` |
| `workshop-ux-3d` | `custom_provider:openkodo/deepseek-v4.1-flash-1214` / `high` | `minimax/DeepSeek-Flash` / `high` |
| `model-routing-steward` | `custom_provider:openkodo/deepseek-v4.1-flash-1214` / `high` | `minimax/DeepSeek-Flash` / `high` |
| `gt86-archivist` | `custom_provider:openkodo/deepseek-v4.1-flash-1214` / `low` | `minimax/DeepSeek-Flash` / `low` |
| `obd-diagnostics` | `custom_provider:openkodo/deepseek-v4.1-flash-1214` / `low` | `minimax/DeepSeek-Flash` / `low` |
| `explore` (builtin) | `custom_provider:openkodo/deepseek-v4.1-flash-1214` / `low` | `minimax/DeepSeek-Flash` / `low` |
| `worker` (builtin) | `custom_provider:openkodo/deepseek-v4.1-flash-1214` / `low` | `minimax/DeepSeek-Flash` / `low` |

- **Verificación (lectura de vuelta, 2026-12-18 ~20:30 CET):** los 9 `agent.md` y los 9 espejos declaran `model: minimax/DeepSeek-Flash`; `effort` intacto (5 `high`, 4 `low`); 0 `model` con `MiniMax-M4`; 0 campos `model` en OpenKodo; `mavis` y `bunny` sin `model` propio.
- **Prueba mínima:** tarea hija `bg_0e7df5c4-47de-449b-862f-044212e93c05` (`workshop-ux-3d`, sesión `mvs_82754abc9ca745188bedebffd303cdf0`, 2026-12-18 ~20:29 CET): `run_status: succeeded`, respuesta «OK» (sin 429; el modelo se resuelve al abrir la sesión nueva).
- **Opciones de esfuerzo del modelo del plan:** `minimax/DeepSeek-Flash` declara en el catálogo local `effortOptions: low, medium, high, xhigh, max, default`; el reparto sigue usando solo `high` y `low`.
- **Estado:** aplicado y verificado; pendiente de lectura de auditoría por `model-routing-steward` cuando se le pida. Reversión: volver a `custom_provider:openkodo/deepseek-v4.1-flash-1214` solo si el usuario lo ordena (la cuota se repone el 2026-12-22 18:15 UTC).

## Fuentes

- `C:/Users/usuario/.minimax/config.yaml` (catálogo local, solo lectura; consultado el 2026-12-16 y de nuevo el 2026-12-17: `deepseek-v4.1-flash-1214` con `effortOptions: none, low, high, max`).
- `C:/Users/usuario/.minimax/agents/<agente>/agent.md` y `config.yaml` espejo (lectura de vuelta del 2026-12-17); `C:/Users/usuario/.minimax/agents/.builtin/<agente>/agent.md`.
- Sondas HTTP propias a `https://api.openkodo.ai/v1/models` y `/v1/chat/completions` (2026-12-16, 19:34–19:36 CET; la api-key no se imprime ni se copia).
- `C:/Users/usuario/.minimax/v2/sqlite/runtime-state.sqlite` (solo lectura): `local_runtime_session_agent_definitions` y `local_runtime_token_usage` de los smoke-tests.

## Actualización 2026-12-19

- **Baja de `qa-safety-verifier`:** el propietario eliminó el agente QA el 2026-12-19 10:21 CET («elimínalo»); Mavis asume la verificación como tester. Se retira de la lista de esfuerzos vigente; el resto de menciones de este documento y de `docs/reviews/` quedan como histórico. Agentes activos: `sim-core-architect` (`high`), `verifier` (`high`), `workshop-ux-3d` (`high`), `model-routing-steward` (`high`), `gt86-archivist` (`low`), `obd-diagnostics` (`low`), `explore` (`low`) y `worker` (`low`).
