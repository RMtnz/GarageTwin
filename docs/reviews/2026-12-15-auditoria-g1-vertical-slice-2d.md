# Auditoría independiente · Puerta G1 · Vertical slice 2D (`apps/desktop` + `packages/viewer-2d`)

- **Fecha:** 2026-12-15
- **Verificador:** Verificador de Seguridad y Calidad (`qa-safety-verifier`).
- **Ámbito auditado (entregable):** `apps/desktop/README.md`, `server.ts`, `src/api.ts`, `src/report-export.ts`, `public/index.html`, `public/styles.css`, `public/app.js`, `test/api.test.ts`, `test/server.test.ts`, `test/ui-smoke.test.ts` y `packages/viewer-2d/README.md` (O-06).
- **Fuera de ámbito:** `packages/sim-core`, `packages/pack-compiler`, `vehicle-packs/**` y `docs/**` (ya auditados en informes previos; aquí solo se usan como referencia y para comprobar que no fueron modificados por el entregable), y `package.json` (scripts `ui`/`test:ui` pendientes del Arquitecto/Mavis).
- **Entorno:** Windows 11, PowerShell 7.6.11, Node v26.3.0, sin Git, sin `node_modules`, sin red y **sin navegador instalado**. Temporales en `%TEMP%\gt-audit` (fuera del workspace y del pack); no se instaló nada y no se escribió nada dentro del workspace ni del pack.
- **Método:** reproducción independiente de las tres suites; verificación de hashes, EOL/BOM y fechas de modificación; lectura completa del código entregado; sondas propias que ejercitan la API en proceso y el servidor HTTP real en 127.0.0.1; y mutaciones del pack sobre **copias temporales** para comprobar el compilador.
- **Convención:** cada hallazgo indica condición que lo dispara, impacto observado, evidencia reproducible y severidad. Los hechos comprobados se separan de las hipótesis.

---

## 1. Comprobaciones realizadas

| # | Comprobación | Resultado |
|---|---|---|
| 1 | `npm test` (raíz) | 124/124, exit 0 |
| 2 | `npm run validate:packs` | exit 0 · BRZ `validated`, 24 pasos, 0 errores / 0 avisos, `pack_hash 237b0967…` · GT86 `draft`, `5908cc34…`, 0/1 `E-UNIT` |
| 3 | `node --test "apps/desktop/test/*.test.ts"` | 18/18, exit 0 |
| 4 | Hashes SHA-256, BOM y EOL de los 12 archivos entregados + SVG | Todos coinciden con los declarados; 0 BOM; 0 CRLF (LF puro) |
| 5 | Fechas de modificación del workspace | Tras las 22:09 solo cambian `apps/desktop/**`, `packages/viewer-2d/README.md`, `packages/viewer-2d/src/viewer-2d.js` (22:15, intento previo) y `docs/agent-model-routing.md` (22:17, Mavis). Sin cambios en `vehicle-packs/`, `packages/sim-core/`, `packages/pack-compiler/`, `tests/`, `package.json` |
| 6 | Escritura en disco durante una sesión completa por HTTP | 0 diferencias (tamaño, mtime y SHA-256 de todos los archivos del workspace antes/después) |
| 7 | Fail-closed desde la API (16 sondas de salto/rechazo) | Todos los rechazos provienen del núcleo; sin avance de paso ni de `domainStates` |
| 8 | Fail-closed del compilador ante packs mutados (5 mutaciones en copia temporal) | 5/5 rechazadas con `E-SAFETY-GATE` / `E-STATE-TYPE` / `E-SCHEMA`, exit 1 |
| 9 | Determinismo del informe entre sesiones distintas | Markdown y JSON byte a byte idénticos (23 284 B) |
| 10 | Servidor real: enlace, cabeceras, `Host`, CORS | Solo 127.0.0.1 (ECONNREFUSED en 192.168.18.2); CSP y `nosniff` en todas las respuestas; sin ACAO; **`Host` externo servido (200)** |
| 11 | Fuentes y estados en la UI | 13/13 specs referenciadas por el procedimiento en `verified`, con `source_id`, título, edición y localizador |
| 12 | O-06 y documentación del paquete | Recuentos, hash, 24 pasos, cierre PASS, cautela del paso 18, licencia pendiente y «sin `sim-core`» verificados; sin menciones obsoletas vigentes |
| 13 | Accesibilidad y render | Revisión **estática** (teclado, foco, zoom 200 %, contraste, no solo color); render real **no verificado** (sin navegador) |

---

## 2. Evidencia y resultados observados

### 2.1 Reproducción independiente

- `npm test` → `ℹ tests 124 / pass 124 / fail 0`, exit 0.
- `npm run validate:packs` → BRZ `VÁLIDO · errores=0 · avisos=0 · modo 2D`, `pack_hash: 237b0967bbb2db2a98cb5f111174bf5f768f1d883eb1459d760e604e7d38a627`, `fuentes=7 · specs=24 · estados=22 · piezas=9 · herramientas=5 · consumibles=1 · procedimientos=1 · pasos=24 · assets=1`; GT86 sin cambios (`5908cc34…`, 0/1).
- `node --test "apps/desktop/test/*.test.ts"` → 18/18, exit 0.
- Hashes entregados verificados uno a uno (por ejemplo `apps/desktop/src/api.ts` = `0f780470…`, `public/app.js` = `e0328464…`, `packages/viewer-2d/README.md` = `46021be5…`, `packages/viewer-2d/src/viewer-2d.js` = `b8f27680…`); `packages/viewer-2d/assets/lubrication-2d.svg` y `vehicle-packs/subaru-brz-zc6-2020/assets/lubrication-2d.svg` siguen siendo la misma copia byte a byte (`cbb255f9…`).

### 2.2 Fail-closed desde la UI y desde la API

**Hechos comprobados.** Ninguna regla de dominio vive en la capa de presentación: `apps/desktop/src/api.ts` solo enruta, valida la forma del transporte y delega en `applyAction` / `createSession` / `replay` / `renderReport` de `sim-core`; `public/app.js` solo pinta el estado devuelto y construye la acción; `packages/viewer-2d/src/viewer-2d.js` no importa nada y solo aplica `data-gt-state` / `data-gt-dim` / `data-gt-focus`.

Sondas propias (API en proceso, pack real):

| Intento | Resultado observado |
|---|---|
| `skip_step` sobre paso obligatorio | `rejected · step_not_optional`, sin avance |
| Acción fuera de orden (paso 5 con el 1 activo) | `rejected · action_not_accepted` |
| Tipo de acción inexistente (`teleport`) | `rejected · action_not_accepted` |
| Herramienta / parámetros / objetivo incorrectos | `rejected · tool_mismatch` / `parameters_mismatch` / `target_mismatch` |
| Claves de `parameters` no esperadas | `rejected · parameters_mismatch` (sin contaminación de `Object.prototype`) |
| Perfil de unidad falso (año 2017) | `blocked · E-SPEC-COND` en `start_session` |
| Perfil de unidad vacío | `blocked · E-UNIT` |
| Spec manipulada a `unverified` / `applies_to_unit: false` | `rejected · action_not_accepted`, sesión `ready` |
| Bundle sin el efecto de bajada del paso 18 | `blocked · E-SAFETY-GATE` (gate de arranque en el suelo) |
| Bundle sin la activación del paso 2 | `blocked · safety_gate_failed` (precondición protegida) |
| Gates auxiliares (freno, P, motor apagado, superficie) sin activar | 4/4 `blocked · safety_gate_failed`, `done=1` |
| Modo autor / procedimiento inexistente / pack desconocido | 409 `mode_not_supported` / `procedure_not_found` / 404 `pack_not_found` |
| Cuerpos malformados (JSON inválido, array, acción ausente, >256 KiB) | 400 en la API; 413 en el servidor |
| Traversal en `/api/asset` (9 variantes) y en estáticos (8 variantes) | 400/404 en todos los casos |

**Matiz verificado (no es hallazgo).** Tras una acción rechazada el `state_digest` cambia, pero solo porque el registro de eventos append-only añade el evento de rechazo: `progress.done`, el paso activo y `domainStates` no avanzan (coincide con lo que afirman `api.test.ts` (b1)/(b2) y con mi sonda).

**Barrera del compilador (copias en `%TEMP%`, el pack del workspace no se tocó).** Las cinco mutaciones fueron rechazadas:

| Mutación | Resultado del compilador |
|---|---|
| `protected: true` → `false` en `states.yaml` | `E-STATE-TYPE` (2 errores), exit 1 |
| Quitar el efecto de bajada del paso 18 | `E-SAFETY-GATE` (12 errores: falta la precondición protegida y el gate es contradictorio), exit 1 |
| Neutralizar el gate «vehículo en el suelo» (regla sustituida) | `E-SAFETY-GATE` (8 errores), exit 1 |
| Bypass completo (sin bajada + sin gate) | `E-SAFETY-GATE` (8 errores), exit 1 |
| Eliminar el gate de los pasos 19-24 y `final_checks` | `E-SCHEMA` + `E-SAFETY-GATE`, exit 1 |

Conclusión: el gate «vehículo en el suelo» y la precondición protegida están blindados **en compilación y en ejecución**; la UI no puede saltarlos ni aunque se manipule el bundle en memoria.

### 2.3 Fuentes y estados en la UI

- El plan de la sesión contiene **13 specs, las 13 en `verified`** (`engine.oil.capacity_with_filter`, `drain_plug_torque`, `filter_sst`, `filter_torque`, `filter_union_torque`, `level_check_wait_time`, `quality`, `refill_low_to_full`, `start_and_leak_check_preconditions`, `torque_wrench_formula`, `torque_wrench_l1`, `viscosity`, `lift.support_points.jack_stand_locations_s016`). Ninguna `unverified` se usa en la sesión.
- El pack tiene 24 specs: 15 `verified`, 2 `unverified` (intervalos de mantenimiento, no referenciadas), 0 `quarantine` y 7 `deprecated` (no referenciadas). Coincide con lo que afirma `packages/viewer-2d/README.md`.
- La UI muestra por spec: etiqueta, insignia de estado (símbolo + texto, no solo color), valor, tolerancia, condiciones (año/mercado/transmisión/motor/aplica a la unidad), id y **fuentes** (`source_id · título · edición · localizador`). También en el detalle del paso, junto al parámetro resuelto.
- La API solo sirve el SVG del pack bajo `assets/<nombre>.svg` (regex sin `..`, sin barras invertidas, sin subdirectorios) y comprueba que la ruta resuelta sigue dentro del directorio del pack.

### 2.4 Informe y checklist exportables

- **Determinismo:** dos exportaciones de la misma sesión son idénticas; y —comprobación que la suite no hace— una sesión **distinta** creada con el mismo registro de acciones produce un Markdown y un JSON **byte a byte idénticos** (23 284 B). El identificador de sesión (`ses-0001-<uuid>`) vive en la capa de API y no entra en el estado ni en el informe.
- **Autocontención:** el informe incluye aviso persistente del pack (con su fuente `README.md`), sesión, `pack_hash`, perfil de unidad saneado (sin VIN ni `private_vin_ref`), tabla de 24 pasos, checklist de taller, mediciones, cambios de estado de dominio, verificación final (9/9 `passed`) y registro de eventos append-only. Los valores críticos aparecen en los títulos (41,7 N·m; 14 N·m; 45 N·m; SST 18332AA020; «más de 5 minutos»).
- **Aviso persistente (ADR-0007):** presente e íntegro en el informe y en el JSON (`notice_included: true`), y pintado en la cabecera de la UI.
- **Anexo de presentación:** se añade al Markdown del núcleo, se declara como capa de presentación y no altera reglas, gates ni estados. El JSON lleva las cautelas en `presentation_cautions`.
- **Cautela del paso 18:** el texto es **correcto y trazable**. Dice que `lower_vehicle` es una transición modelada del contrato v0.2 (ADR-0012) y no una maniobra de taller verificada, que el pack no contiene una maniobra verificada de bajada con gato, y que S-011 p. 4 omite la elevación y S-012 p. 462 solo advierte (prohíbe arrancar con el vehículo sostenido por el gato). Verificado contra el pack: `README.md:114` («p. 4 declara omitidos los procedimientos de elevación y soportes»), `README.md:147`, `vehicle.yaml:983`, los `hints` del paso 18 y el informe de cierre de QA `33c1254e…` §… («S-011 p. 4 omite elevación; S-012 p. 462 solo advierte»). No afirma más de lo que dicen las fuentes y no presenta el paso como técnica verificada. **Sin hallazgo.**
- El paso 18 es efectivamente el número 18 del procedimiento compilado (`maint.oil_and_filter.lower_vehicle_and_remove_jack_stands`), y la cautela se aplica por `step_id`, no por posición: si el orden cambiara, el texto «paso 18» quedaría desalineado (fragilidad menor, ver P3-04).

### 2.5 O-06 y documentación del paquete

- `packages/viewer-2d/README.md` es exacto en lo que afirma: contrato v0.2, `validated` / `executable: true`, `pack_hash 237b0967…`, 24 pasos (3 opcionales), cierre PASS `33c1254e…`, sesión ejecutable de G1 habilitada, recuentos 15/2/0/7, 22 estados, 9 partes, 5 herramientas, 1 consumible, 1 asset con licencia registrada, tabla de 24 pasos → `node_id` (verificada una a una contra el bundle), nodo ilustrativo, licencia de publicación del SVG pendiente y «el visor no importa `sim-core`».
- **Sin menciones obsoletas vigentes.** Las únicas apariciones de `4b5036de…`, `draft`, `executable: false`, T6 y «23 pasos» están en el historial (§9) y están correctamente marcadas como estado pasado («en aquel momento…»).
- **Retirada de los wireframes ASCII:** aceptable. La información que codificaban (correspondencia paso → nodo y estados) está ahora en la tabla §4, verificada contra el bundle, y el estado previo a v0.2 ya no aplica. No se pierde información de dominio; se pierde solo una maqueta de presentación que describía un contrato antiguo. El README lo declara explícitamente en §9.
- `apps/desktop/README.md` es coherente con el código: tabla de endpoints (verificada endpoint por endpoint), límite de 256 KiB, cabeceras, comportamiento de la UI, accesibilidad declarada y pruebas. Declara honestamente los límites (sin modo examen en la UI, sin persistencia en disco, render sin verificar).

### 2.6 Seguridad y privacidad

- **Enlace:** `server.listen(port, "127.0.0.1")`; verificado empíricamente: conexión a `192.168.18.2:4179` → `ECONNREFUSED`.
- **Cabeceras:** `x-content-type-options: nosniff`, `referrer-policy: no-referrer` y CSP `default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'` en **todas** las respuestas (API, estáticos y SVG). Sin CDN, sin fuentes remotas, sin `url()` ni `@import` en el SVG.
- **Sin red:** ni `fetch` saliente ni dependencias externas; `node_modules` no existe.
- **Sin escritura:** `api.ts` solo usa `existsSync`/`readFileSync`/`readdirSync`/`statSync`; verificado con instantánea completa del workspace antes/después de una sesión HTTP de 24 pasos: **0 cambios**.
- **Datos personales:** el perfil de unidad se sanea en el núcleo (`sanitizeUnitProfileSnapshot` descarta `private_vin_ref`, VIN y matrícula); el informe y el JSON exportados no contienen VIN, matrícula, fuentes ni rutas locales (`JSON_HAS_SOURCES=false`, `JSON_HAS_VIN=false`). `localStorage` solo guarda `pack_id`, `procedure_id`, `mode` y el registro de acciones.
- **Rutas:** rechazo de `..`, barras invertidas, subdirectorios y rutas absolutas en `/api/asset`; en estáticos, rechazo de `..` y normalización de `%2e%2e` por el parser de URL; el módulo del visor se sirve desde una ruta fija, sin parámetros.
- **Cuerpos de petición:** tope de 256 KiB con 413 en el servidor; JSON inválido, arrays y acciones ausentes → 400; los errores internos devuelven 500 con el mensaje de la excepción (local, sin datos sensibles).

### 2.7 Pruebas nuevas

Lo que sí comprueban: recorrido completo de 24 pasos hasta `completed` con 9/9 `final_checks`; los 3 opcionales omitidos con `skip_step`; `skip_step` sobre paso obligatorio, herramienta y parámetros incorrectos y tipo de acción incorrecto; gate de arranque en el suelo y precondición protegida con **bundles manipulados**; replay ×2 con el mismo digest y coincidencia con el estado actual; reanudación desde el registro de acciones con el mismo digest; informe y checklist idénticos entre ejecuciones, con aviso y cautela del paso 18 y sin marcas de tiempo; pack no ejecutable (GT86), procedimiento no ejecutable y modo autor rechazados; `abort_session` disponible y sin penalización (S-12); SVG servido desde el pack y rutas fuera de `assets/` rechazadas; UI estática y módulo del visor sin rutas fuera del directorio público; servidor real con arranque en 127.0.0.1, cabeceras, traversal y 413; humo de UI con arranque, pintado de las tres zonas, aviso persistente, acción aceptada, rechazo mostrado sin avance, replay, exportación y fallback textual.

No son tautológicas: cada prueba afirma un resultado del núcleo (código de rechazo, digest, estado) y no reimplementa reglas. La prueba de humo es frágil por diseño en un punto: sustituye el import del visor con una regex y falla de forma ruidosa (`assert.notEqual(patched, source)`) si el formato del import cambia; es una fragilidad aceptable porque falla en voz alta.

Huecos relevantes (ver hallazgos): el camino real del visor con SVG está sustituido por un stub; los cuatro gates auxiliares del pack no tienen prueba de intento de salto; el determinismo del informe no se comprueba entre sesiones distintas (sí lo he comprobado yo); no hay prueba de aislamiento de sesiones (sí lo he comprobado yo: dos sesiones concurrentes no se interfieren); no hay pruebas de validación de entradas malformadas en la API (sí las he comprobado yo).

### 2.8 Accesibilidad y render (revisión estática)

- **Positivo:** `lang="es"`; landmarks y encabezados por zona; enlace de salto; `:focus-visible` con contorno de 3 px (`#0b4f9e`, 8,00:1); unidades `rem` y rejilla que colapsa a una columna por debajo de 75 rem (legible a zoom 200 %); estado nunca solo por color (símbolo + texto en cada insignia y en la lista de nodos); `role="alert"` para el feedback y `aria-live="polite"` para el estado; etiquetas explícitas en todos los controles; altura mínima 2,75 rem; SVG con `role="img"`, `aria-labelledby`, `<title>` y `<desc>`, y alternativa textual por nodo.
- **Contraste calculado (WCAG):** texto principal 17,93:1; texto secundario 10,03:1 y 9,21:1; insignia `verified` 6,84:1; insignias `unverified`/`quarantine`/`deprecated` 8,06:1; insignia `opcional` 7,31:1; aviso 16,31:1; botón primario 7,90:1; botón de peligro 8,06:1; texto del SVG 8,21:1 y 7,21:1. Bordes de 2 px 3,24:1 (≥ 3:1). Ningún texto por debajo de 4,5:1.
- **Negativo:** pérdida de foco al re-renderizar (P2-04) y destino del enlace de salto no enfocable (P3-05).
- **No verificado:** el render real (maquetación a zoom 200 %, contraste efectivo, orden de tabulación, foco real y dibujo del SVG). Ver §6.

---

## 3. Hallazgos (ordenados por severidad)

**P0:** ninguno. **P1:** ninguno.

### P2-01 · El informe/checklist exportado no lleva el estado ni la fuente de las specs usadas

- **Condición:** exportar el informe Markdown o el checklist JSON de una sesión completada y leerlo sin la aplicación.
- **Impacto observado:** el documento muestra valores críticos en los títulos (41,7 N·m, 14 N·m, 45 N·m, SST 18332AA020, «más de 5 minutos») y el título del paso 2 («cuatro posiciones convalidadas») **sin** `source_id`, sin estado de verificación y sin las reservas (R-1, fuente no oficial S-017 convalidada por el usuario, cautela de mercado). El anexo remite explícitamente a la aplicación. Un lector que use el checklist fuera de la app no puede saber de dónde salen los valores ni que los puntos de apoyo proceden de una fuente no oficial convalidada por el usuario. Mitiga: el aviso persistente del pack y la línea «no una intervención en un vehículo real» sí están en el informe, y los títulos no afirman nada falso.
- **Evidencia:** `apps/desktop/src/report-export.ts:86` («…el estado de verificación y la fuente se muestran en la aplicación y en el catálogo del pack»); `packages/sim-core/src/report.ts` (el informe del núcleo no tiene sección de specs ni de fuentes); informe real exportado en `%TEMP%\gt-audit\report.md` (23 284 B) y `report.json` (claves sin `sources` ni `specs`).
- **Criterio afectado:** `docs/04` §4, «El informe exportado se entiende sin abrir la app» (cumplido solo parcialmente) y el alcance «checklist para taller real».
- **Severidad:** P2.

### P2-02 · El servidor local no valida la cabecera `Host` ni fija `frame-ancestors` / `X-Frame-Options`

- **Condición:** una página web de terceros en el navegador del usuario resuelve su propio dominio a 127.0.0.1 (DNS rebinding) y solicita `http://<dominio>:4173/…`; o incrusta la UI en un iframe.
- **Impacto observado:** el servidor responde 200 a un `Host` externo porque no comprueba `req.headers.host`; la CSP no incluye `frame-ancestors` y no se envía `X-Frame-Options`. Un origen externo podría leer el catálogo del pack y crear o accionar sesiones de la app local. **No** permite escribir en el pack, alterar el motor ni obtener datos personales (las sesiones son en memoria y los exports no llevan VIN ni fuentes). Es defensa en profundidad de un servidor local, no un riesgo del procedimiento.
- **Evidencia:** `apps/desktop/server.ts:18-27` (CSP sin `frame-ancestors`; sin `X-Frame-Options`), `apps/desktop/server.ts:47-90` (sin comprobación de `Host`); sonda: `FOREIGN_HOST_STATUS=200 served=true`, `INDEX frame=(ausente)`, `ACAO=(ausente)`, `PREFLIGHT=404`; y `LAN_BIND_CHECK ip=192.168.18.2 -> RECHAZADO:ECONNREFUSED` (el enlace sí es solo loopback).
- **Severidad:** P2.

### P2-03 · Los cuatro gates auxiliares del pack no tienen prueba automática de intento de salto en `apps/desktop`

- **Condición:** mutar el bundle para que el paso 1 no active `vehicle.parking_brake_set`, `vehicle.shift_in_park`, `vehicle.engine_off` o `vehicle.level_hard_surface` y comprobar que el paso 2 bloquea.
- **Impacto observado:** el comportamiento **es correcto** (4/4 `blocked · safety_gate_failed`, `done=1`, sesión `blocked`), pero ninguna prueba de `apps/desktop/test` lo fija: una regresión futura del motor no la detectaría la suite de la UI. El mecanismo sí está cubierto por pruebas genéricas del núcleo y del compilador, y el compilador rechaza la manipulación del pack (§2.2).
- **Evidencia:** `tools.grep` de `parking_brake_set|shift_in_park|engine_off|level_hard_surface` en `apps/desktop/test` → «No matches found»; cobertura genérica en `packages/sim-core/test/v02.test.ts:306-315` y `packages/pack-compiler/test/v02.test.ts:360-371`; sondas `AUX_GATE_*`.
- **Criterio afectado:** `docs/04` §4, «Todos los gates de seguridad tienen prueba automática y no se pueden saltar desde la UI» (el gate no se puede saltar; falta la prueba dedicada de cuatro de ellos).
- **Severidad:** P2.

### P2-04 · Pérdida de foco de teclado al re-renderizar

- **Condición:** activar con teclado un botón de la lista de pasos o de la lista de nodos; o completar o abortar la sesión.
- **Impacto observado:** `render()` reconstruye `steps-list`, `node-list` y `step-detail` con `replaceChildren()`, de modo que el elemento enfocado desaparece y el foco cae al `body`; quien navega con teclado debe volver a tabular desde el principio. En el flujo normal de acción el foco se restaura en `#btn-execute`, pero no cuando el paso activo deja de existir (sesión completada o abortada).
- **Evidencia:** `apps/desktop/public/app.js:537` (`clear(list)`), `:558` (`onclick: () => { app.selectedStepIndex = index; render(); }`), `:802` (`clear(nodeList)`), `:314` (`if (execute !== null) execute.focus();`). Verificación estática; sin navegador no se ha podido confirmar el comportamiento real del foco (ver §6).
- **Severidad:** P2 (accesibilidad; la Puerta G1 no enumera accesibilidad, pero ADR-0004 regla 6 exige controles operables por teclado).

### P3-01 · La UI no muestra `conditions.reservation` / `note` ni `review_level` / `full_text_reviewed`

- **Condición:** leer el panel de especificaciones de una spec con reservas (por ejemplo `lift.support_points.jack_stand_locations_s016`, fuente no oficial S-017; o las 11 specs con R-1 y cautela de mercado).
- **Impacto observado:** se ve «✔ verified», el valor y la fuente (cuyo título ya dice «copia local no oficial» y «convalidadas por el usuario»), pero no el texto de reserva que advierte de que no es equivalencia técnica acreditada ni guía de taller, ni el nivel de revisión de la fuente (`S-011` es `metadata_and_snippets`, `full_text_reviewed: false`). Riesgo de sobreconfianza mitigado por el título de la fuente, el aviso persistente y las cautelas de los pasos 2 y 18.
- **Evidencia:** `apps/desktop/public/app.js:511-525` (`condText` solo año/mercado/transmisión/motor/aplica a la unidad; `sourceText` = id · título · edición · localizador); `packages/sim-core/src/types.ts` (`SpecConditions.reservation`, `note`, `SourceRecord.review_level`, `full_text_reviewed`).
- **Severidad:** P3.

### P3-02 · El catálogo `/api/pack` sirve una nota del manifiesto que sigue diciendo que la sesión de G1 está pendiente

- **Condición:** `GET /api/pack?pack_id=subaru-brz-zc6-2020` → `manifest.procedures[0].note`.
- **Impacto observado:** la nota dice «La sesión ejecutable de G1 queda pendiente de la verificación de cierre de QA (§1.3.7 del informe)», lo que contradice el estado real (cierre PASS `33c1254e…`) y el README de `viewer-2d` («La sesión ejecutable de G1 está habilitada desde QA»). No se pinta en la UI ni entra en los exports, pero sí en la respuesta de la API y en `pack.yaml` / `README.md` del pack (propiedad del Archivista, fuera de este entregable).
- **Evidencia:** sonda `manifest.procedures[0].note`; `vehicle-packs/subaru-brz-zc6-2020/README.md:103,161-162` y `procedures/cambio-aceite-y-filtro.md:152` con la misma frase.
- **Severidad:** P3 (propietario: Archivista de Vehicle Packs).

### P3-03 · La API acepta y almacena campos desconocidos en la acción y no limita sesiones ni acciones

- **Condición:** `POST /api/session/:id/action` con `{"action": {…, "hacking": true, "admin": 1}}`.
- **Impacto observado:** la acción se acepta si el núcleo valida tipo, objetivo, herramienta y parámetros (los campos extra se ignoran) y se guarda en el registro de la sesión, que la UI persiste en `localStorage`. Sin impacto en reglas: el núcleo solo lee campos conocidos y rechaza claves de `parameters` no esperadas. No hay tope de sesiones ni de acciones en memoria (servidor local de un solo usuario).
- **Evidencia:** sonda `EXTRA_FIELDS -> outcome=accepted code=step_activated`; `PROTO_POLLUTION -> parameters_mismatch` con `Object.prototype.polluted=undefined`; `apps/desktop/src/api.ts` (`stored.actions = [...stored.actions, action]`, `sessions` sin límite).
- **Severidad:** P3.

### P3-04 · El visor carga solo el asset del primer paso con binding y la cautela numera el paso por su posición actual

- **Condición:** un procedimiento cuyos pasos usen más de un `assets/*.svg`; o un cambio de orden de pasos.
- **Impacto observado:** `loadAsset()` toma el asset del primer paso con binding y lo reutiliza para todos (con el pack BRZ no hay efecto: los 24 pasos usan `assets/lubrication-2d.svg`). Además, el título de la cautela dice «Cautela del paso 18» mientras la aplicación se hace por `step_id`: si el orden cambiara, el rótulo quedaría desalineado.
- **Evidencia:** `apps/desktop/public/app.js:252-259` (bucle con `break`); `apps/desktop/src/report-export.ts:20-32` (título con el número 18 y `step_id`).
- **Severidad:** P3.

### P3-05 · El enlace «Saltar al panel de pasos» apunta a una sección no enfocable

- **Condición:** activar el enlace de salto con teclado.
- **Impacto observado:** `#zona-pasos` es un `<section>` sin `tabindex`, por lo que en algunos navegadores el foco no se mueve al destino y el enlace no cumple su función.
- **Evidencia:** `apps/desktop/public/index.html:10` y `:55`.
- **Severidad:** P3.

### P3-06 · Las pruebas de `apps/desktop` no están enganchadas a `npm test`

- **Condición:** ejecutar `npm test` en la raíz.
- **Impacto observado:** la suite raíz corre 124 pruebas y no incluye las 18 de `apps/desktop`; una regresión de la UI o de la API no se detecta con el comando de referencia. El README documenta el comando manual, que sí funciona.
- **Evidencia:** `package.json:14`; `npm test` → 124 pruebas; `node --test "apps/desktop/test/*.test.ts"` → 18.
- **Severidad:** P3 (pendiente ya registrado; propietario: Arquitecto/Mavis).

### P3-07 · La prueba de humo sustituye el módulo del visor y no cubre el camino real del SVG

- **Condición:** ejecutar `apps/desktop/test/ui-smoke.test.ts`.
- **Impacto observado:** `loadSchematic`, `applyVisualState` y `getSchematicNodes` se sustituyen por un stub que falla la carga, de modo que la prueba solo cubre el modo textual; el mapeo real `data-gt-node` → `data-gt-state`, el aviso de nodo ilustrativo y la lista de nodos quedan sin cobertura automática. El SVG sí tiene los 9 nodos, la marca `data-illustrative="true"` en `lift_support_generic_illustrative`, `role="img"`, `<title>`, `<desc>`, sin `<script>` ni `url()` (verificado estáticamente).
- **Evidencia:** `apps/desktop/test/ui-smoke.test.ts:133-139`; `packages/viewer-2d/src/viewer-2d.js`; `packages/viewer-2d/assets/lubrication-2d.svg`.
- **Severidad:** P3 (hueco de cobertura; el riesgo asociado es el render no verificado, ver §6).

### P3-08 · Respuestas HTTP menores

- **Condición:** `HEAD /` o `DELETE /api/packs`.
- **Impacto observado:** `HEAD` sobre estáticos devuelve 405 y los métodos no admitidos sobre rutas de API conocidas devuelven 404 en lugar de 405. Sin impacto funcional ni de seguridad; conviene por interoperabilidad con herramientas y proxies.
- **Evidencia:** sondas `HEAD_STATIC -> 405`, `DELETE_API -> 404`; `apps/desktop/src/api.ts` (las rutas de API solo reconocen su método).
- **Severidad:** P3.

---

## 4. Cierres verificados

- **O-06 (propiedad UX):** cerrada en lo que a este entregable se refiere. El README de `viewer-2d` describe el estado real (v0.2, `validated`/`executable: true`, `237b0967…`, 24 pasos, cierre PASS `33c1254e…`, cautela del paso 18, licencia del SVG pendiente, visor sin `sim-core`), sin menciones obsoletas vigentes y con la retirada de wireframes declarada y justificada.
- **Cautela del paso 18 (revisión solicitada por `apps/desktop/README.md` §8):** revisada y conforme. El texto refleja que `lower_vehicle` es una transición modelada sin maniobra verificada de bajada con gato, cita S-011 p. 4 y S-012 p. 462 sin exceder lo que dicen las fuentes, y no presenta el paso como técnica de taller verificada. Se aplica por `step_id` y aparece en la lista de pasos (insignia), en el detalle del paso y en el informe exportado.
- **Aviso persistente (ADR-0007):** presente e íntegro en la UI y en el informe exportado.
- **S-01/S-02/S-04/S-05/S-07/S-09/S-11/S-12** en lo que afecta a la vertical slice: specs no verificadas bloquean; el estado protegido y el gate «vehículo en el suelo» no se pueden saltar (compilador y motor); un pack no ejecutable no abre sesión; un perfil de unidad incompleto o falso bloquea; no hay mediciones en este procedimiento y el motor exige medición con tolerancia cuando las hay; el aviso de formación está visible; los exports no llevan datos personales; abortar siempre está disponible.
- **Neutralidad:** `apps/desktop` y `packages/viewer-2d` no contienen reglas de dominio ni importan `sim-core`; el visor es una proyección.
- **Sin escritura en el pack ni en el workspace** durante el uso normal.

---

## 5. Veredicto por área

| Área | Veredicto | Motivo |
|---|---|---|
| **Fuentes** | **PASS** | 13/13 specs del procedimiento en `verified` con fuente, aplicabilidad y localizador visibles en la UI; nada `unverified` se usa ni se presenta como válido; cautela del paso 18 trazable y exacta. P3-01 abierto (reservas y nivel de revisión no pintados). |
| **Seguridad** | **PASS** | Fail-closed verificado en 16 sondas de salto y en 5 mutaciones del pack (compilador y motor); enlace solo en 127.0.0.1 comprobado empíricamente; sin escritura, sin red, sin datos personales en exports; cabeceras de seguridad en todas las respuestas. P2-02 (validación de `Host` / `frame-ancestors`) y P3-03 abiertos. |
| **Consistencia** | **PASS** | Documentación coherente con el código y con el estado real del pack; hashes, recuentos y EOL verificados; determinismo del informe comprobado incluso entre sesiones distintas; sin menciones obsoletas vigentes. P2-01 (el informe difiere a la app para estado y fuente de las specs), P3-02 y P3-06 abiertos. |
| **UI / visores** | **PARTIAL** | El código es correcto y sin reglas de dominio, y la revisión estática de accesibilidad es sólida, pero el camino real del visor con SVG no está cubierto por ninguna prueba ni ejecutado en ningún entorno, y el render no se ha podido verificar. P2-04, P3-04, P3-05 y P3-07 abiertos. |
| **Puerta G1** | **PARTIAL — no cerrable aún** | Ver §6. Criterios 3 y 4 cumplidos; criterio 2 cumplido en lo sustantivo con hueco de cobertura (P2-03); criterio 7 parcialmente cumplido (P2-01); criterios 1 y 5 sin evidencia. |

**Veredicto global de esta auditoría: PARTIAL.** No hay P0 ni P1 abiertos. El código de la vertical slice 2D puede considerarse aceptable en fuentes, seguridad y consistencia, con cuatro P2 y ocho P3 pendientes; la Puerta G1 **no puede declararse cerrada** porque dos de sus criterios exigen sesiones humanas que no se han realizado y el render real no se ha verificado.

---

## 6. No verificado y qué se necesita

| # | Qué queda sin verificar | Por qué | Qué se necesita |
|---|---|---|---|
| 1 | **Criterio 1 de la Puerta G1** («una persona completa el cambio de aceite y filtro de principio a fin en modo guiado sin ayuda externa») | Solo hay un recorrido automatizado por la API (24/24) y un humo de UI de dos pasos; nadie ha ejecutado la UI en un navegador | Una sesión completa guiada por una persona en la app real, con registro de incidencias |
| 2 | **Criterio 5** («al menos 3 sesiones internas de prueba; ningún error crítico de seguridad no advertidos; fricciones principales corregidas») | No hay ninguna evidencia en el workspace de sesiones internas | Tres sesiones internas registradas (quién, qué falló, qué se corrigió) |
| 3 | **Render real en navegador**: maquetación a zoom 200 %, contraste efectivo, orden de tabulación, foco visible, dibujo del SVG y mapeo de nodos/hotspots | No hay navegador instalado ni herramienta de navegador; no se instaló nada | Una pasada visual (y, si se autoriza instalar, axe o equivalente) antes de cerrar G1 |
| 4 | **Comportamiento real del foco** (P2-04) y del enlace de salto (P3-05) | Verificados solo por lectura de código | Confirmación en navegador; la corrección es sencilla (restaurar el foco tras `render()` y `tabindex="-1"` en el destino) |
| 5 | **Camino real del visor 2D** (`loadSchematic` + `applyVisualState` + lista de nodos) | La prueba de humo lo sustituye por un stub; el SVG solo se ha verificado estáticamente | Una prueba que cargue el SVG real (por ejemplo con un DOM de prueba más completo) o la pasada visual |
| 6 | **Contenido de las fuentes primarias** (S-011, S-012, S-017) | Fuera de alcance: las afirmaciones de la cautela se han contrastado con el pack, las ADRs y los informes de QA, no con los PDF | Ninguna para este dictamen; corresponde a las auditorías de fuentes ya emitidas |
| 7 | **Compilador y motor** más allá de las sondas descritas | Ya auditados en los informes de la migración y del contrato v0.2 | Ninguna |

**¿Es bloqueante la falta de navegador para el dictamen de código?** No: la revisión estática no ha encontrado ningún defecto que impida emitir PASS en fuentes, seguridad y consistencia, y el código de la UI y del visor es correcto en lo que se puede comprobar sin render. **Sí es bloqueante para cerrar la Puerta G1**, porque los criterios 1 y 5 son criterios humanos y el criterio 7 depende de que el informe se entienda sin abrir la app (hoy solo parcialmente, P2-01).

---

## 7. Anexo · comandos y sondas (reproducibles)

```powershell
# Reproducción independiente
npm test
npm run validate:packs
node --test "apps/desktop/test/*.test.ts"

# Hashes, BOM y EOL de los archivos entregados
Get-FileHash -Algorithm SHA256 apps/desktop/src/api.ts, apps/desktop/public/app.js, packages/viewer-2d/README.md

# Servidor real (solo 127.0.0.1)
$env:GT_PORT=4179; node apps/desktop/server.ts
Invoke-WebRequest http://127.0.0.1:4179/api/health | Select-Object -ExpandProperty Headers
```

Sondas propias (escritas en `%TEMP%\gt-audit`, fuera del workspace; importan `apps/desktop/src/api.ts` y el pack real):

- `probe1.ts` — volcado del pack compilado: 24 pasos, parámetros, checks, 24 specs y 7 fuentes.
- `probe2.ts` — fail-closed (16 casos), determinismo del informe entre sesiones, aislamiento de sesiones, traversal y payloads malformados.
- `probe3.ts` — recuentos de specs (15/2/0/7) y ratios de contraste WCAG.
- `probe4.ts` — servidor real: enlace externo, `Host`, CORS, `HEAD`, sesión completa por HTTP, instantánea del workspace antes/después.
- `probe5.ts` — gates auxiliares y manipulaciones de bundle (spec `unverified`, `applies_to_unit: false`, gate y `protected` eliminados).
- `probe6.ts` — compilación de cinco packs mutados en copia temporal (todos rechazados).

Ninguna sonda escribió en el workspace ni en `vehicle-packs/`: el pack solo se copió a `%TEMP%\gt-audit\pack-mut` para las mutaciones y la copia se eliminó al terminar.
