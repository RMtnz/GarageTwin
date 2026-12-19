# Re-auditoría independiente · Correcciones y rediseño de la vertical slice 2D de G1

- **Fecha:** 2026-12-16
- **Verificador:** Verificador de Seguridad y Calidad (`qa-safety-verifier`).
- **Objeto:** comprobar si los hallazgos del informe `docs/reviews/2026-12-15-auditoria-g1-vertical-slice-2d.md` (SHA-256 `e7796e59e1a25bdc5e288cf90ab60c3ec7ea12a4dd0e700ae3b33475a4b7a92a`; veredicto PARTIAL, 0 P0, 0 P1, 4 P2 y 8 P3) están cerrados, si el rediseño visual posterior introduce regresiones y si la Puerta G1 puede cerrarse.
- **Ámbito auditado (entregable):** `apps/desktop/server.ts`, `src/api.ts`, `src/report-export.ts`, `public/index.html`, `public/styles.css`, `public/app.js`, `public/icons/*.svg` (37), `public/scene/taller-elevado.svg`, `public/scene/taller-suelo.svg`, `test/api.test.ts`, `test/server.test.ts`, `test/ui-smoke.test.ts`, `test/viewer-2d.test.ts`, `apps/desktop/README.md`, `packages/viewer-2d/README.md` y `package.json` (scripts `ui`, `test:ui` y glob de `test`).
- **Fuera de ámbito:** `packages/sim-core`, `packages/pack-compiler`, `vehicle-packs/**`, `tests/**` y `docs/**` (ya auditados en informes previos; aquí solo se usan como referencia y para comprobar que el entregable no los ha modificado).
- **Entorno:** Windows 11, PowerShell 7.6.11, Node v26.3.0, sin Git, sin `node_modules`, sin red y **sin navegador instalado**. Temporales en `%TEMP%\gt-reaudit`. No se instaló nada, no se escribió en el pack ni en el workspace (salvo este informe) y no se usó red.
- **Método:** reproducción independiente de las tres suites; verificación de hashes SHA-256, BOM, EOL y fechas de modificación; lectura completa del código entregado y de los 39 assets nuevos; sondas propias que ejercitan la API en proceso y el servidor HTTP real en 127.0.0.1 (peticiones crudas con control de la cabecera `Host`); contraste WCAG calculado sobre la paleta declarada; y diff de instantánea completa del workspace antes y después de toda la auditoría.
- **Convención:** cada hallazgo indica condición que lo dispara, impacto observado, evidencia reproducible y severidad. Los hechos comprobados se separan de las hipótesis. PASS en un área significa que no hay defecto que impida aceptarla; los hallazgos abiertos se listan y condicionan el cierre de la puerta.

---

## 1. Comprobaciones realizadas

| # | Comprobación | Resultado |
|---|---|---|
| 1 | `npm test` (raíz) | **156/156**, exit 0 (124 de núcleo/compilador/integración + 32 de `apps/desktop`) |
| 2 | `npm run test:ui` | **32/32**, exit 0 |
| 3 | `npm run validate:packs` | exit 0 · BRZ `VÁLIDO`, 24 pasos, 0 errores / 0 avisos, `pack_hash 237b0967bbb2db2a98cb5f111174bf5f768f1d883eb1459d760e604e7d38a627` · GT86 `5908cc343d68ad6aa32ba4e75a70ecf365305da51a0302d8e99af9a9c5a47014`, 0 errores / 1 aviso `E-UNIT` |
| 4 | Hashes SHA-256, BOM y EOL de los archivos tocados desde la auditoría | Ningún archivo del entregable tiene BOM ni CRLF (LF puro); los únicos archivos con CRLF del workspace son `README.md`, `docs/00`, `docs/01`, `docs/04`, `docs/05`, `docs/08` y `visual/garage-twin-plan.html`, todos ajenos al entregable; `packages/viewer-2d/src/viewer-2d.js` (`b8f27680…`) y el SVG del pack (`cbb255f9…`, ambas copias) **sin cambios** |
| 5 | Fechas de modificación | Tras las 22:44 del 2026-12-15 solo cambian `apps/desktop/**`, `packages/viewer-2d/README.md`, `package.json` y documentos de Mavis. **Sin cambios** en `vehicle-packs/`, `packages/sim-core/`, `packages/pack-compiler/` ni `tests/` |
| 6 | Diff de instantánea completa del workspace antes/después de la auditoría | 201 → 201 archivos; **0 cambios en el entregable**; 3 cambios ajenos y concurrentes (ver §2.6) |
| 7 | P2-01 (export) | 13 specs con estado, `source_refs`, reservas, `review_level` y `full_text_reviewed`; **0 rutas privadas** en Markdown y JSON |
| 8 | P2-02 (Host y cabeceras) | 403 `host_not_allowed` para `Host` ajeno, de otro puerto y sin puerto; 400 del parser para `Host` ausente; `X-Frame-Options: DENY` + `frame-ancestors 'none'` en **todas** las respuestas (200, 403, 404, 405) |
| 9 | P2-03 (gates auxiliares) | 4/4 `blocked · safety_gate_failed` con el bundle manipulado; **control sin mutación** `accepted · step_activated` (la prueba depende de la mutación) |
| 10 | P2-04 (foco) | Revisión estática + prueba de humo con DOM mínimo; el comportamiento real en navegador **no verificado** |
| 11 | P3-01, P3-03, P3-04, P3-05, P3-07, P3-08 | Verificados uno a uno (§2.2) |
| 12 | Regresión de fail-closed | 11 sondas de salto/rechazo + 5 mutaciones de bundle: todas rechazadas o bloqueadas por el núcleo, sin avance |
| 13 | Determinismo | Dos sesiones **distintas** (ids distintos) producen Markdown y JSON **byte a byte idénticos**; el id de sesión no entra en el export |
| 14 | Privacidad | VIN sintético, `private_vin_ref`, matrícula y nombre de propietario inyectados en el perfil: **0 apariciones** en el Markdown, el JSON y la vista de sesión |
| 15 | Rediseño: assets | 37 iconos y 2 escenas SVG originales, sin recursos externos ni CDN; `public/` no importa `sim-core`; el SVG del pack intacto |
| 16 | Accesibilidad estática del rediseño | 29 pares de color calculados: mínimo de texto **6,62:1**, mínimo no textual **3,96:1**; `tabindex`, `prefers-reduced-motion`, foco visible y estado nunca solo por color |
| 17 | Licencia y documentación | Licencia de los assets nuevos registrada en `apps/desktop/README.md`; `npm run ui` y `npm run test:ui` documentados |
| 18 | Puerta G1 | 5 de 7 criterios cubiertos con evidencia; criterios 1 y 5 siguen exigiendo sesiones humanas (§2.5) |

---

## 2. Evidencia y resultados observados

### 2.1 Reproducción independiente

- `npm test` → `ℹ tests 156 / pass 156 / fail 0`, exit 0.
- `npm run test:ui` → `ℹ tests 32 / pass 32 / fail 0`, exit 0.
- `npm run validate:packs` → exit 0; BRZ `VÁLIDO · errores=0 · avisos=0 · modo 2D`, contrato v0.2, `pack_hash: 237b0967bbb2db2a98cb5f111174bf5f768f1d883eb1459d760e604e7d38a627`, `fuentes=7 · specs=24 · estados=22 · piezas=9 · herramientas=5 · consumibles=1 · procedimientos=1 · pasos=24 · assets=1`; GT86 sin cambios (`5908cc34…`, 0/1 `E-UNIT`).
- Hashes del entregable (SHA-256, todos sin BOM y con LF): `server.ts 8ddf8c01…`, `src/api.ts 85b63722…`, `src/report-export.ts eb2fbc04…`, `public/index.html 370437e7…`, `public/styles.css 69e19d3f…`, `public/app.js d7a4dc8a…`, `apps/desktop/README.md ec8851c4…`, `packages/viewer-2d/README.md 27fe3065…`, `package.json d3181aad…`.
- El SVG del pack y el de `packages/viewer-2d/assets/` siguen siendo la misma copia byte a byte: `cbb255f9a49e836ae1d4c199640d824f6b900269e5d0d4fc8f5b8970ae79389f` (11 871 B, 147 líneas LF). `packages/viewer-2d/src/viewer-2d.js` sigue en `b8f27680…`: **el módulo del visor no se tocó**.

### 2.2 Estado de los hallazgos anteriores

| Hallazgo | Estado | Evidencia de cierre |
|---|---|---|
| **P2-01** · export sin estado ni fuente de las specs | **CERRADO** | El anexo `### Trazabilidad de las especificaciones usadas` del export (líneas 235-405 del informe real exportado) lista las **13 specs** con id, estado, valor, tolerancia, condiciones, `reservation`, `note`, `origin` y, por cada `source_ref`, id, título, edición, mercado, localizador, `review_level`, `full_text_reviewed` y estado de la fuente; más la tabla de los 10 pasos que usan specs. Sonda propia: `A.spec_traceability_len = 13`, todas `verified`, `A.private_hits_md = 0/0/0/0/0/0` y `A.private_hits_json = 0/0/0/0/0/0`. Ver §3, P2-N1 (efecto secundario). |
| **P2-02** · sin validación de `Host` ni `frame-ancestors` | **CERRADO** | `server.ts` valida `Host` antes de leer el cuerpo (`isAllowedHostHeader`, `src/api.ts:219`) y responde 403 `host_not_allowed`; `SECURITY_HEADERS` incluye `x-frame-options: DENY` y `frame-ancestors 'none'`. Sonda cruda: `Host` ajeno → **403** (en `/` y en `/api/packs`, también en POST), otro puerto → **403**, sin puerto → **403**, ausente → **400** del parser de Node; `127.0.0.1:puerto`, `localhost:puerto` y `[::1]:puerto` → 200. Cabeceras presentes en 200, 403, 404 y 405; sin `ACAO`; `OPTIONS /api/packs` → 405 con `Allow: GET, HEAD`. Enlace solo loopback: `192.168.18.2` → `ECONNREFUSED`. |
| **P2-03** · gates auxiliares sin prueba dedicada | **CERRADO** | `test/api.test.ts` prueba **(f)**: por cada uno de los cuatro estados (`vehicle.parking_brake_set`, `shift_in_park`, `engine_off`, `level_hard_surface`) quita la activación del paso 1 y comprueba que el paso 2 bloquea, la sesión queda `blocked` y no avanza. Sonda propia: 4/4 `blocked/safety_gate_failed done=1 status=blocked`; **control sin mutación** `accepted/step_activated done=2`, lo que demuestra que la prueba depende de la mutación y no pasa por casualidad. |
| **P2-04** · pérdida de foco al re-renderizar | **CERRADO en lo sustantivo** (residuo P3-N1) | `captureFocus`/`restoreFocus` (`public/app.js:133-160`) guardan la clave `data-focus-key` o el `id` del elemento activo y la restauran sobre el equivalente del nuevo render, con destino estable (`btn-execute` → `step-detail-heading` → `session-status`) si no hay equivalente. Registrados los hotspots de escena, la leyenda, los nodos y los pasos (`app.js:880, 898, 959, 1018`). Cubierto por dos pruebas de humo (foco de paso y foco de nodo). Ver P3-N1. |
| **P3-01** · reservas y nivel de revisión no pintados | **CERRADO** | `renderTrabajo` pinta el texto completo de `conditions.reservation` (con `role="note"`), `conditions.note` y `sourceReviewText` (`review_level`, `full_text_reviewed`, estado de la fuente). La prueba de humo lo asserts («Reserva de aplicabilidad de esta spec», «R-1», «nivel de revisión: metadata_and_snippets», «texto completo revisado: no»). |
| **P3-02** · nota obsoleta del manifiesto («la sesión ejecutable de G1 queda pendiente…») | **SIGUE ABIERTO** (deliberado) | Sigue en `vehicle-packs/subaru-brz-zc6-2020/pack.yaml:156` y en el README del pack; no se pinta en la UI ni entra en los exports. Propietario: Archivista; se deja para una edición editorial controlada que no altere el `pack_hash 237b0967…`. Sin cambio respecto a la auditoría anterior. |
| **P3-03** · campos desconocidos y sin límites | **CERRADO** | `validateActionShape` rechaza campos fuera de `type/target/tool/parameters/measurement/reason` (400 `bad_request`, sin registrar la acción) y valida la forma de `parameters` y `measurement`; `MAX_SESSIONS = 50` y `MAX_ACTIONS_PER_SESSION = 500` con 429; el cuerpo de POST exige `application/json` (415). Sondas: `campos_desconocidos=400/bad_request acciones=0`, `content_type_texto=415`, `content_type_ausente=415`. Los 429 los cubre la prueba de límites de la suite (32/32). |
| **P3-04** · asset solo del primer paso y cautela numerada por posición | **CERRADO** | `wantedAsset()` pide el asset del binding del paso mostrado y lo recarga si cambia (`ensureAsset`); la prueba de humo lo verifica con un bundle manipulado. El título de la cautela se calcula con la posición real del `step_id` (`cautionsForState`): sonda `A.caution_step_number = …lower_vehicle_and_remove_jack_stands=18`. |
| **P3-05** · destino del enlace de salto no enfocable | **CERRADO** | `tabindex="-1"` en las tres zonas y en los encabezados de resultado (`index.html:34, 83, 117, 121, 122`). |
| **P3-06** · pruebas de `apps/desktop` fuera de `npm test` | **CERRADO** | `package.json` incluye `apps/desktop/test/*.test.ts` en `test` y añade `ui` y `test:ui`; `npm test` = 156 = 124 + 32. |
| **P3-07** · camino real del visor sin cobertura | **CERRADO** (con DOM mínimo, no navegador) | `test/viewer-2d.test.ts` carga el **módulo real** y el **SVG real del pack** sobre un DOM mínimo propio: 9 nodos `data-gt-node`, marca `data-illustrative` del apoyo genérico, mapeo `applyVisualState` → `data-gt-state`/`dim`/`focus`, limpieza de atributos y rechazos (vacío, no-SVG, con `script`, sin nodos, mal formado). El propio archivo declara lo que no cubre. |
| **P3-08** · `HEAD` y métodos no admitidos | **CERRADO** | `HEAD` se sirve como `GET` sin cuerpo (sonda en conexión limpia: `HEAD /` → 200, 0 bytes, `text/html`; `HEAD /styles.css` → 200; `HEAD /api/pack` → 200); método no admitido sobre ruta conocida → **405 con `Allow`** (`DELETE /api/packs`, `OPTIONS /api/packs`, `POST /index.html`); ruta desconocida sigue en 404. |

### 2.3 Sin regresiones en lo ya verificado

**Fail-closed (11 sondas propias + 5 mutaciones de bundle, pack real).**

| Intento | Resultado observado |
|---|---|
| `skip_step` sobre paso obligatorio | `rejected · step_not_optional`, `done=0` |
| Acción fuera de orden (paso 5 con el 1 activo) | `rejected · action_not_accepted`, `done=0` |
| Tipo de acción inexistente | `rejected · action_not_accepted` |
| Claves de `parameters` no esperadas | `rejected · parameters_mismatch`, sin contaminación de `Object.prototype` |
| Perfil de unidad del pack con año 2017 | `blocked · E-SPEC-COND` en `start_session`, sesión `ready`, `done=0` |
| Perfil vacío / incompleto | `blocked · E-UNIT`, sesión `ready`, `done=0` |
| Spec manipulada a `unverified` | `blocked · E-SPEC-UNVERIFIED`, sesión `ready` |
| Bundle sin el efecto de bajada del paso 18 | `blocked · E-SAFETY-GATE`, sesión `blocked` |
| Bundle sin la activación del paso 2 | `blocked · safety_gate_failed`, sesión `blocked` |
| Los 4 gates auxiliares sin activar | 4/4 `blocked · safety_gate_failed`, `done=1` |
| Modo autor / procedimiento inexistente / pack desconocido | 409 `mode_not_supported` / 409 `procedure_not_found` / 404 `pack_not_found` |
| Traversal en `/api/asset` (7 variantes) y en estáticos | 400/404 en todos los casos |

El perfil correcto del pack sigue aceptándose (`accepted · session_started`), es decir, el bloqueo no es un falso positivo del endurecimiento. Los directorios `packages/sim-core`, `packages/pack-compiler`, `vehicle-packs` y `tests` no han cambiado desde la auditoría anterior (ningún archivo con mtime posterior a las 22:44 del 2026-12-15), por lo que el comportamiento del núcleo no puede haberse degradado; las sondas lo confirman igualmente.

**Determinismo.** Dos sesiones distintas (ids `ses-0001-…` y `ses-0002-…`) con el mismo registro de acciones producen Markdown (69 107 B) y JSON (95 266 B) **byte a byte idénticos**, y el identificador de sesión no aparece en ninguno de los dos. El export no lleva marcas de tiempo de host.

**Privacidad.** Con un perfil de unidad del pack al que se le añadieron un VIN sintético de 17 caracteres, un `private_vin_ref`, una matrícula y un nombre de propietario, la sesión se completa (24/24) y **ninguna de las cuatro cadenas aparece** en el Markdown exportado, en el JSON exportado ni en la vista de sesión; el tamaño del export es idéntico al de la sesión con el perfil limpio (69 107 B / 95 266 B), lo que confirma que el núcleo sanea el perfil antes de que entre en la sesión. El JSON no lleva rutas locales ni el catálogo de fuentes completo.

**Sin escritura y sin red.** `src/api.ts` solo usa `existsSync`/`readFileSync`/`readdirSync`/`statSync`; el diff de instantánea del workspace (§2.6) no muestra ningún cambio en el entregable ni en el pack tras ejecutar las tres suites y todas las sondas. No hay `fetch` saliente, ni dependencias externas, ni CDN: `node_modules` no existe.

### 2.4 Auditoría del rediseño visual

**Assets nuevos (37 iconos + 2 escenas).**

- Los 37 SVG de `public/icons/` y los 2 de `public/scene/` son obra original del proyecto: formas vectoriales propias, sin `<image>`, sin `xlink:href`, sin `url()` a recursos externos, sin `<script>` y sin `@import`. La única URL que aparece es el espacio de nombres XML `http://www.w3.org/2000/svg`, que no se descarga. No hay ninguna referencia a CDN, fuentes remotas ni imágenes externas en `public/`.
- Los iconos se aplican como máscara CSS (`mask: var(--i)`, `styles.css:85-120`) desde rutas del propio origen (`/icons/*.svg`), y hay un `@supports` que los oculta si el navegador no soporta `mask`.
- Las dos escenas declaran `role="img"`, `<title>` y `<desc>` con el aviso de que son ilustrativas, sin escala y sin posiciones reales de montaje ni puntos de apoyo, y que los valores y la secuencia salen del pack.
- **La escena no afirma datos técnicos:** no contiene pares, capacidades, números de pieza ni posiciones etiquetadas como reales. Dibuja el vehículo sobre dos soportes de gato genéricos con un marcador «?» y un comentario en el propio SVG («soportes de gato y bandeja: ilustrativos, no son puntos de apoyo reales»). La UI refuerza el aviso por cuatro vías: el chip «Ilustración · sin escala» (`index.html:89`), el `alt` de la imagen (`app.js:859`), el pie de escena (`app.js:917`) y la marca «ilustrativo (no usar como guía)» del nodo 9 en la leyenda y en la lista de nodos.
- La variante de escena (vehículo elevado o en el suelo) la decide `domainStates["vehicle.supported_on_jack_stands"]` devuelto por el núcleo: es una proyección del estado, no una decisión de la UI.
- El SVG del pack (`assets/lubrication-2d.svg`) **no se ha tocado**: `cbb255f9…` en las dos copias, servido en solo lectura por `/api/asset`.

**Neutralidad de la capa de presentación.**

- `public/app.js` importa únicamente `/viewer/viewer-2d.js`; no importa `sim-core` ni `pack-compiler`, y no reimplementa reglas: no valida acciones, no resuelve specs, no aplica efectos y no decide gates. Lo que sí calcula es agregación de presentación (qué estado mostrar en un nodo con varios pasos, `nodeStateModel`) y el rellenado del formulario del modo Aprender con los valores que declara el pack; la validez la decide siempre el núcleo (las sondas de rechazo de §2.3 provienen todas del núcleo).
- `apps/desktop/src/api.ts` sigue siendo solo enrutado, forma de transporte y límites; `report-export.ts` añade un anexo de presentación explícitamente declarado como tal y no altera reglas, gates ni estados.

**Accesibilidad estática del nuevo HTML/CSS.**

- `lang="es"`; enlace de salto a `#zona-pasos` con destino enfocable (`tabindex="-1"` en las tres zonas y en los encabezados de resultado); `:focus-visible` con contorno de 3 px (`styles.css:69`); unidades `rem`; altura mínima de 2,75 rem en los controles; rejilla con `grid-template-areas` en la base (apiladas) y en 60 rem / 90 rem (`styles.css:197, 209, 217`).
- `@media (prefers-reduced-motion: reduce)` desactiva transiciones y animaciones (`styles.css:616`); el SVG del pack tiene su propia regla equivalente.
- Ningún estado se indica solo por color: cada chip y cada marcador llevan icono y texto; el nodo ilustrativo se marca con texto además de color.
- Contraste WCAG 2.1 calculado sobre la paleta declarada (29 pares): mínimo de texto **6,62:1** (texto de peligro del SVG del pack sobre su papel `#f7f5f0`), mínimo no textual **3,96:1** (borde `--line-strong` sobre panel). Todos los pares de texto superan 4,5:1 y todos los no textuales 3:1. Los valores más bajos de la UI son 6,99:1 (texto atenuado sobre panel-2) y 3,96:1 (bordes).
- **No verificado:** el render real (maquetación a zoom 200 %, contraste efectivo, orden de tabulación, foco visible real y dibujo del SVG y de la escena). Ver §5.

**Documentación y licencia.**

- `apps/desktop/README.md` documenta `npm run ui` y `npm run test:ui`, la tabla de endpoints (verificada endpoint por endpoint, incluidas las nuevas respuestas 403/405/415/429), la validación de `Host`, los límites, el contrato de `action`, el anexo de trazabilidad y los límites conocidos (sin modo examen, sin persistencia en disco, render parcialmente verificado).
- La sección «Apariencia y assets propios» registra la licencia de los assets nuevos: obra original del proyecto, uso interno/local, sin licencia pública elegida, no redistribuir, sin procedencia de Internet ni de terceros. Coherente con el estado real (no hay ningún asset de terceros en `public/`).
- La «Nota de integración (Mavis)» describe los dos arreglos aplicados en navegador real (`grid-template-areas` en la rejilla base y `Array.from(block.children)` en `renderFeedback`); ambos están presentes en el código actual (`styles.css:197` y `app.js:615`).
- `packages/viewer-2d/README.md` se actualiza con P3-04 y P3-07 y sigue describiendo el estado real (v0.2, `validated`/`executable: true`, `237b0967…`, 24 pasos, cierre PASS `33c1254e…`, licencia del SVG pendiente, visor sin `sim-core`).

### 2.5 Puerta G1 (`docs/04` §4)

| Criterio | Estado | Evidencia |
|---|---|---|
| 1. Una persona completa el cambio de principio a fin en modo guiado sin ayuda externa | **NO CUBIERTO** | Mavis recorrió los 24 pasos en el navegador de la sesión (ancho estrecho), pero es una ejecución por un agente, no una sesión de una persona sin ayuda externa; no hay registro de incidencias. El Verificador no dispone de navegador. |
| 2. Todos los gates tienen prueba automática y no se pueden saltar desde la UI | **CUBIERTO** | Pruebas (b3), (b4) y (f) con bundles manipulados + sondas propias (§2.3); la UI no tiene acción de salto de paso y toda acción pasa por el núcleo. |
| 3. 100 % de specs críticas del procedimiento en `verified` con fuente visible en la UI | **CUBIERTO** | 13/13 specs del procedimiento en `verified`, con `source_id`, título, edición, mercado y localizador en la UI y en el export; ninguna `unverified` se usa. |
| 4. Replay determinista produce el mismo estado e informe | **CUBIERTO** | Prueba (c) + sonda propia: replay con el mismo digest y export byte a byte idéntico entre sesiones distintas. |
| 5. Al menos 3 sesiones internas de prueba; ningún error crítico no anunciado; fricciones corregidas | **NO CUBIERTO** | No hay ninguna evidencia de sesiones internas en el workspace. |
| 6. El Verificador emite PASS en fuentes, seguridad y consistencia; cero P0/P1 abiertos | **CUBIERTO por este dictamen** | §4: PASS en las tres áreas, 0 P0 y 0 P1 abiertos. |
| 7. El informe exportado se entiende sin abrir la app | **CUBIERTO con un P2 abierto** | El anexo de trazabilidad hace el documento autocontenido (estado, valor, reservas, fuente, nivel de revisión y tabla de pasos). Queda una contradicción interna introducida por una nota obsoleta del pack (P2-N1). |

### 2.6 Cambios en el workspace durante la auditoría

- El diff de instantánea (201 archivos antes y después) no muestra **ningún cambio** en `apps/desktop/**`, `packages/**`, `vehicle-packs/**`, `tests/**` ni `package.json`: el entregable auditado ha permanecido estable mientras se ejecutaban las suites y las sondas.
- Sí aparecen **tres cambios ajenos al entregable y ajenos a esta auditoría**, con mtime de las 20:23–20:24 del 2026-12-16 (durante esta sesión): `docs/05-agentes.md` (`27a4d525…` → `a5d4f68e…`), `docs/08-backlog-mvp.md` (`a4a8bdcf…` → `79747ee9…`) y `visual/garage-twin-plan.html` (`e4ff49e4…` → `e353b930…`). Son documentos de Mavis, fuera del ámbito de esta auditoría: **no los he auditado** y no afectan a ninguna conclusión de este informe.
- Hecho adicional: `docs/03-arquitectura.md` **no** ha cambiado desde el 2026-12-15 22:09:37 (`8f3e2c39…`), pese a que el encargo lo incluía entre los documentos actualizados por Mavis. Se registra como hecho verificado, sin valoración.
- `docs/06-documentacion-gt86.md` no contiene ninguna cadena con forma de VIN (búsqueda de 17 caracteres alfanuméricos en mayúsculas sin I, O ni Q: 0 coincidencias). No se ha escrito ningún VIN en este informe.

---

## 3. Hallazgos

**P0:** ninguno. **P1:** ninguno.

### P2-N1 · La corrección de P2-01/P3-01 exporta y pinta una nota obsoleta del pack que afirma que el procedimiento sigue en `draft` y `executable: false`

- **Condición:** completar una sesión con el pack BRZ actual y exportar el informe Markdown o el checklist JSON (o abrir el panel de especificaciones en la UI).
- **Impacto observado:** el documento exportado incluye, en la spec `lift.support_points.jack_stand_locations_s016`, la nota «…El procedimiento sigue draft y executable: false; no usar para trabajo real bajo el vehículo sin confirmar en fuente oficial Subaru aplicable», cuando el procedimiento está `validated` / `executable: true` desde la promoción controlada del 2026-12-15 (`pack_hash 237b0967…`). El mismo documento dice lo contrario en su encabezado y en la cautela del paso 18. Un lector de taller que use el checklist fuera de la app recibe una afirmación falsa sobre el estado del pack. La frase es conservadora (recomienda no usar el trabajo bajo el vehículo sin confirmar fuente oficial), por lo que **no induce una acción peligrosa**, pero es una contradicción interna en el entregable exportable y afecta al criterio 7 de la Puerta G1. La UI muestra la misma frase como «Nota de la spec».
- **Evidencia:** `vehicle-packs/subaru-brz-zc6-2020/vehicle.yaml:779` (`conditions.note` de D-16); export real en `%TEMP%\gt-reaudit\report.md` (línea 400, sección `#### 13. lift.support_points.jack_stand_locations_s016`) y `report.json` (`spec_traceability[12].note`); `apps/desktop/src/report-export.ts:202` (la nota se exporta tal cual) y `apps/desktop/public/app.js` (`renderTrabajo`, «Nota de la spec: »). El propio pack reconoce el residual en `vehicle-packs/subaru-brz-zc6-2020/README.md:105` («Residual editorial no bloqueante … se traslada a QA para una edición posterior»). La prueba (d) de `apps/desktop/test/api.test.ts` comprueba el anexo pero no la ausencia de esa frase.
- **Origen y propietario:** el texto obsoleto es del pack (Archivista); la exposición la crea la corrección de UX, que es correcta en sí misma (exportar `conditions.note` es lo adecuado). La solución no es filtrar la nota en la capa de presentación —eso ocultaría datos del pack—, sino la edición editorial controlada de `vehicle.yaml:779` (y `states.yaml:33-34`) en la próxima revisión del pack, con re-validación y actualización del `pack_hash`.
- **Severidad:** P2.

### P3-N1 · Residuo de foco: los controles sin `data-focus-key` ni `id` de las zonas reconstruidas pueden perder el foco, pese a lo que afirma el README

- **Condición:** tener el foco en un `<summary>` de los dos `<details>` del detalle del paso (o en cualquier control sin clave ni id dentro de una zona que `render()` reconstruye) cuando se produce un re-render asíncrono (`ensureAsset()` → `loadAsset().then(() => render())`, `app.js:451-460`).
- **Impacto observado:** `captureFocus()` devuelve `null` y `restoreFocus()` no actúa, de modo que el foco cae al `body`, justo lo que el README §6 afirma que nunca ocurre («…y nunca cae al `body`»). Con el pack BRZ (un único asset para los 24 pasos) el re-render asíncrono no se dispara tras la carga inicial, por lo que el riesgo real es estrecho; con un pack de varios assets, no. Además, las claves `detail:back`, `detail:skip` y `detail:abort` se declaran en los botones pero **no** se registran en `focusTargets` (solo se registran `hotspot:`, `legend:`, `node:` y `step:`), por lo que en un re-render que no destruya el botón el foco salta al destino estable en lugar de volver al control equivalente.
- **Evidencia:** `apps/desktop/public/app.js:141` (`captureFocus` solo lee `data-focus-key` o `id`), `:150` (`restoreFocus`), `:880, 898, 959, 1018` (claves registradas) frente a `:1190, 1265, 1267` (claves declaradas y no registradas); `apps/desktop/README.md` §6. Verificación estática; el comportamiento real en navegador no se ha comprobado.
- **Severidad:** P3 (residuo de P2-04, que queda cerrado en lo sustantivo).

### P3-N2 · El README de `apps/desktop` describe un breakpoint que no existe y remite a un contraste que no documenta

- **Condición:** leer la sección 6 (Accesibilidad) de `apps/desktop/README.md` o el comentario de cabecera de `public/styles.css`.
- **Impacto observado:** el README afirma que el layout «se reordena a una sola columna por debajo de **75 rem**», cuando el CSS define 60 rem (dos columnas) y 90 rem (tres columnas); la propia sección 5 del mismo README dice 60 rem y 90 rem, de modo que el documento se contradice. Además, `styles.css:4` remite al README para el «contraste AA comprobado», pero el README no contiene ninguna cifra de contraste. Un lector puede asumir un breakpoint inexistente o dar por documentada una comprobación que no lo está.
- **Evidencia:** `apps/desktop/README.md:103` frente a `apps/desktop/public/styles.css:209` y `:217` y `apps/desktop/README.md:74`; `apps/desktop/public/styles.css:4`. El contraste sí está comprobado por esta auditoría (§2.4), con mínimo de texto 6,62:1 y no textual 3,96:1.
- **Severidad:** P3.

### P3-N3 · La escena ilustrativa fija en la UI nombres y numeración de nodos que deberían proceder del pack

- **Condición:** que el pack cambie las etiquetas del asset 2D, añada o retire nodos, o que la UI se use con otro pack.
- **Impacto observado:** `SCENE_NODES` (`app.js:23-45`) fija en la capa de presentación el nombre y el número (1–9) de cada nodo. Los **ids** sí se filtran contra los `visual_bindings` del procedimiento (`app.js:796-802`), de modo que la escena nunca inventa una pieza que el procedimiento no declara; pero los **nombres** no proceden del pack y dos no coinciden literalmente con el asset («Circuito de lubricación (vista general)» frente a «Circuito de lubricación» / «Contexto esquemático del motor»; «Apoyo genérico (ilustrativo)» frente a «Apoyo ilustrativo»), y la numeración 1–9 no existe en el asset, pese a que el comentario de `app.js:20-22` afirma que «los nombres son las etiquetas del propio asset del pack». Si el pack cambia, la escena queda desalineada sin que ninguna prueba lo detecte. Riesgo adicional menor: los números de marcador (1–9) conviven con la numeración de pasos (1–24) y podrían confundirse; la etiqueta accesible los distingue («6 · Cárter de aceite · estado … · N paso(s)»).
- **Impacto de seguridad:** ninguno. La escena no contiene valores técnicos, se declara ilustrativa y sin escala por cuatro vías, y el nodo de apoyo se marca como ilustrativo. Es un riesgo de deriva y de exactitud del comentario, no de seguridad.
- **Evidencia:** `apps/desktop/public/app.js:20-45`, `:796-802`, `:839-925`; `vehicle-packs/subaru-brz-zc6-2020/assets/lubrication-2d.svg` (etiquetas de los nodos y ausencia de numeración).
- **Severidad:** P3.

### P3-02 (anterior) · Sigue abierto, sin cambios

La nota del manifiesto del pack «La sesión ejecutable de G1 queda pendiente de la verificación de cierre de QA (§1.3.7 del informe)» sigue en `pack.yaml:156` y en el README del pack. No se pinta en la UI ni entra en los exports, y su cierre corresponde al Archivista en una edición editorial controlada que no altere el `pack_hash 237b0967…`. Se mantiene como P3 abierto, igual que en la auditoría anterior.

### Observaciones sin hallazgo

- La UI pinta el `locator` de cada fuente, que en este pack es una ruta local privada del usuario (`C:/Users/…`). Es la app local del propio usuario y el dato no sale del equipo: el export omite esos localizadores y lo declara («localizador omitido: es una ruta local privada del usuario y no se exporta»). No hay impacto de privacidad en el entregable exportable.
- El export omite el localizador de **todas** las fuentes del pack (S-011 y S-015 no lo declaran; S-012, S-013, S-014, S-016 y S-017 lo tienen como ruta privada). La localización útil para el taller no se pierde: cada spec exporta `origin` con las páginas concretas (por ejemplo «S-011 p. 1178 …», «S-012 p. 462 …»).
- El export es voluminoso (69 107 B de Markdown y 95 266 B de JSON) porque las reservas R-1 y las notas de las 11 specs de aceite son extensas. Es legible y determinista; no es un defecto.
- El SVG del pack declara `font-family` con «Outfit» y «DM Serif Display», fuentes que no se cargan (no hay `@font-face` ni descarga): el navegador usa el fallback del sistema. No hay petición de red.
- Mi sonda HTTP devolvió un 400 en un `HEAD /` posterior a un POST mal formado mío (cabecera `content-length` sin cuerpo) por reutilización de la conexión keep-alive; repetido en conexión limpia, `HEAD /` responde **200 sin cuerpo** con `text/html` y `X-Frame-Options: DENY`. Fue un artefacto de la sonda, no del servidor.

---

## 4. Veredicto por área

| Área | Veredicto | Motivo |
|---|---|---|
| **Fuentes** | **PASS** | 13/13 specs del procedimiento en `verified`, con fuente, aplicabilidad, localizador y nivel de revisión visibles en la UI y en el export; ninguna `unverified` se usa ni se presenta como válida; la cautela del paso 18 sigue siendo trazable y exacta. |
| **Seguridad** | **PASS** | Fail-closed verificado en 11 sondas y 5 mutaciones de bundle (compilador y motor intactos); validación de `Host` con 403 y `X-Frame-Options: DENY` + `frame-ancestors 'none'` en todas las respuestas; enlace solo en 127.0.0.1 comprobado empíricamente; sin escritura, sin red y sin datos personales en los exports. |
| **Consistencia** | **PASS** | Documentación coherente con el código y con el estado real del pack; hashes, recuentos y EOL verificados; determinismo comprobado incluso entre sesiones distintas; SVG del pack y módulo del visor intactos. Quedan abiertos P2-N1 (contradicción en el export, de origen en el pack) y P3-N2 (README), que deben cerrarse antes de declarar cerrada la puerta. |
| **UI / visores** | **PARTIAL** | El código es correcto, sin reglas de dominio, y la revisión estática de accesibilidad y de los assets nuevos es sólida (contraste calculado, `tabindex`, `prefers-reduced-motion`, avisos de la escena, licencia registrada). Pero el render real sigue sin verificarse, el camino del visor y el foco solo están cubiertos con un DOM mínimo y la escena no se ha ejecutado en ningún navegador. P3-N1 y P3-N3 abiertos. |
| **Puerta G1** | **PARTIAL — no cerrable aún** | Criterios 2, 3, 4 y 6 cubiertos con evidencia; criterio 7 cubierto con un P2 abierto (P2-N1); criterios 1 y 5 dependen de sesiones humanas que no se han realizado. |

**Veredicto global de esta re-auditoría: PARTIAL.** No hay P0 ni P1 abiertos. Los cuatro P2 de la auditoría anterior (P2-01…P2-04) están cerrados —P2-04 con un residuo P3— y seis de los ocho P3 también (P3-01, P3-03, P3-04, P3-05, P3-06, P3-07 y P3-08); P3-02 sigue abierto de forma deliberada. La corrección y el rediseño han introducido **un P2 nuevo** (P2-N1) y tres P3 nuevos (P3-N1, P3-N2, P3-N3), ninguno de ellos de seguridad del procedimiento: el más relevante es una afirmación obsoleta del pack que ahora llega al documento exportable. La Puerta G1 **no puede declararse cerrada** porque dos de sus criterios exigen sesiones humanas y el render real sigue sin verificarse.

---

## 5. No verificado y qué se necesita

| # | Qué queda sin verificar | Por qué | Qué se necesita |
|---|---|---|---|
| 1 | **Criterio 1 de la Puerta G1** (una persona completa el cambio de principio a fin sin ayuda externa) | Solo constan un recorrido automatizado por la API (24/24), pruebas de humo con DOM mínimo y un recorrido en navegador ejecutado por Mavis (agente), no por una persona | Una sesión completa guiada por una persona en la app real, con registro de incidencias |
| 2 | **Criterio 5** (al menos 3 sesiones internas; ningún error crítico no anunciado; fricciones corregidas) | No hay ninguna evidencia de sesiones internas en el workspace | Tres sesiones internas registradas (quién, qué falló, qué se corrigió) |
| 3 | **Render real en navegador**: maquetación en ancho de escritorio (≥ 90 rem), zoom 200 %, contraste efectivo, orden de tabulación, foco visible real, dibujo del SVG del pack y de las dos escenas, y correspondencia visual de los marcadores con las líneas de llamada | No hay navegador instalado ni herramienta de navegador; no se instaló nada | Una pasada visual en escritorio y a zoom 200 % (y, si se autoriza instalar, axe o equivalente) antes de cerrar G1 |
| 4 | **Comportamiento real del foco** (P2-04 y P3-N1) y del enlace de salto (P3-05) | Verificados por lectura de código y con un DOM mínimo que emula el foco | Confirmación en navegador |
| 5 | **Escena ilustrativa en ejecución**: alineación de marcadores, cambio de variante elevado/suelo y avisos en pantalla | Solo lectura estática del SVG, del `alt`, del pie y de la leyenda | La pasada visual del punto 3 |
| 6 | **Recorrido de Mavis en navegador (24/24)** | Referido en `docs/04` §10 y en el README de `apps/desktop`; no lo he reproducido (sin navegador) | Ninguna para este dictamen; se tendrá en cuenta cuando exista la pasada visual |
| 7 | **Contenido de las fuentes primarias** (S-011, S-012, S-017) | Fuera de alcance: las afirmaciones se han contrastado con el pack, las ADRs y los informes de QA, no con los PDF | Ninguna para este dictamen; corresponde a las auditorías de fuentes ya emitidas |
| 8 | **Cambios de Mavis en `docs/05`, `docs/08` y `visual/garage-twin-plan.html`** (producidos durante esta sesión) | Fuera del ámbito de esta auditoría | Ninguna aquí; conviene que Mavis los tenga en cuenta para la sincronización documental |

**¿Es bloqueante la falta de navegador para el dictamen de código?** No: la revisión estática y las sondas no han encontrado ningún defecto que impida emitir PASS en fuentes, seguridad y consistencia, y el código de la UI, del servidor y del export es correcto en todo lo que se puede comprobar sin render. **Sí es bloqueante para cerrar la Puerta G1**, por los criterios 1 y 5 y por el criterio 7 mientras P2-N1 siga abierto.

---

## 6. Anexo · comandos y sondas (reproducibles)

```powershell
# Reproducción independiente
npm test
npm run test:ui
npm run validate:packs

# Hashes, BOM y EOL del entregable
Get-FileHash -Algorithm SHA256 apps/desktop/src/api.ts, apps/desktop/public/app.js, packages/viewer-2d/README.md

# Servidor real (solo 127.0.0.1) y sonda de Host
$env:GT_PORT=4179; node apps/desktop/server.ts
Invoke-WebRequest http://127.0.0.1:4179/api/health | Select-Object -ExpandProperty Headers
```

Sondas propias (escritas en `%TEMP%\gt-reaudit`, fuera del workspace y del pack; importan `apps/desktop/src/api.ts` y el pack real en solo lectura):

- `probe-api.ts` — export real de una sesión completa (13 specs, reservas, nivel de revisión, 0 rutas privadas), determinismo entre sesiones distintas, los 4 gates auxiliares con mutación y su control sin mutación, 11 sondas de fail-closed, endurecimiento de la API (campos desconocidos, `content-type`, 405/HEAD, límites, predicado de `Host`) y traversal en `/api/asset`.
- `probe-http.ts` — servidor real en puerto efímero con peticiones crudas: `Host` ajeno, de otro puerto, sin puerto y ausente; cabeceras de seguridad en 200/403/404/405; `HEAD`; `OPTIONS`; estáticos e iconos; traversal; y comprobación de enlace solo en loopback.
- `probe3.ts` — `HEAD` en conexión limpia y perfiles de unidad (correcto, año falso, con datos personales).
- `probe4.ts` — privacidad: sesión completa con VIN sintético, `private_vin_ref`, matrícula y nombre inyectados; búsqueda de las cuatro cadenas en Markdown, JSON y vista de sesión.
- `contrast.mjs` — contraste WCAG 2.1 de 29 pares de la paleta declarada en `styles.css` y del SVG del pack.
- `snapshot.json` / `snapshot2.json` — instantánea completa del workspace (ruta, tamaño, mtime, SHA-256, BOM, CRLF/LF) antes y después de la auditoría.

Ninguna sonda escribió en el workspace ni en `vehicle-packs/`. El único archivo añadido al workspace por esta auditoría es este informe.
