# Verificación final independiente · Edición editorial del pack BRZ y cierre de P3 de la vertical slice 2D

- **Fecha:** 2026-12-16
- **Verificador:** Verificador de Seguridad y Calidad (`qa-safety-verifier`). Auditoría independiente: no edita el entregable; el único archivo que añade al workspace es este informe.
- **Objeto:** comprobar, tras la re-auditoría `docs/reviews/2026-12-16-reauditoria-correcciones-g1-vertical-slice-2d.md` (SHA-256 `2533e09127e15115ca99a5d376810fe19b94dee67d8022b959c5f202e873416b`; PARTIAL, 0 P0/P1, P2-N1 y P3-N1/N2/N3 abiertos, P3-02 abierto), si (a) la edición editorial controlada del pack BRZ del 2026-12-16 cierra **P2-N1** y **P3-02** sin alterar nada sustantivo, y (b) las correcciones de UX cierran **P3-N1**, **P3-N2** y **P3-N3**, con el nuevo `pack_hash` `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`.
- **Ámbito auditado:** `vehicle-packs/subaru-brz-zc6-2020/**` (7 archivos modificados y 5 intactos), `apps/desktop/public/app.js`, `apps/desktop/public/styles.css`, `apps/desktop/README.md`, `apps/desktop/test/api.test.ts`, `apps/desktop/test/server.test.ts`, `apps/desktop/test/ui-smoke.test.ts`, `packages/viewer-2d/README.md`; y el comportamiento del entregable (API, export, manifiesto servido) sobre el pack real.
- **Fuera de ámbito:** `packages/sim-core`, `packages/pack-compiler`, `tests/**` y `docs/**` (no modificados; solo se usan como referencia), y la sincronización documental de Mavis, que el encargo declara pendiente y que aquí se registra como observación.
- **Entorno:** Windows 11, PowerShell 7.6.11, Node v26.3.0, sin Git, sin `node_modules`, sin red y **sin navegador**. Temporales en `%TEMP%\gt-final`. No se instaló nada, no se escribió en el pack ni en el workspace (salvo este informe) y no se usó red.
- **Método:** reproducción independiente de las tres suites; verificación de hashes SHA-256, BOM y EOL; **diff estructural del export de una sesión completa contra el export de la auditoría anterior** (pack `237b0967…`) y diff línea a línea del informe Markdown; sondas propias que ejercitan la API en proceso con el pack real (sesión completa, export Markdown/JSON, manifiesto `/api/pack`, `/api/packs`, gates auxiliares con mutación y control, fail-closed, endurecimiento, traversal); reejecución de la sonda de seguridad de la auditoría anterior; recálculo independiente de la tabla de contraste del README; y diff de instantánea completa del workspace antes y después de la auditoría.
- **Convención:** cada hallazgo indica condición que lo dispara, impacto observado, evidencia reproducible y severidad. Los hechos comprobados se separan de las hipótesis. PASS en un área significa que no hay defecto que impida aceptarla; los hallazgos abiertos se listan y condicionan el cierre de la puerta.

---

## 1. Comprobaciones realizadas

| # | Comprobación | Resultado |
|---|---|---|
| 1 | `npm test` (raíz) | **159/159**, exit 0 |
| 2 | `npm run test:ui` | **35/35**, exit 0 |
| 3 | `npm run validate:packs` | exit 0 · BRZ `VÁLIDO`, `validated`, 0 errores / 0 avisos, `pack_hash 37ce3352…`, 7 fuentes · 24 specs · 22 estados · 9 piezas · 5 herramientas · 1 consumible · 1 procedimiento · 24 pasos · 1 asset · GT86 `5908cc34…`, 0 errores / 1 aviso `E-UNIT` |
| 4 | Hashes SHA-256, BOM y EOL de los 12 archivos del pack BRZ | Los 7 modificados y los 5 intactos coinciden con lo declarado; **todos LF y sin BOM**; los 5 intactos (`assets/lubrication-2d.svg` `cbb255f9…`, `assets/licenses.yaml` `9f55a2ef…`, `parts/parts.yaml` `cc2ad14c…`, `tools/tools.yaml` `ed078bdd…`, `consumables/consumables.yaml` `ef73b102…`) **sin cambios**; GT86 sin ningún cambio de archivo |
| 5 | Estados de verificación de las 24 specs (manifiesto servido) | **15 `verified` / 2 `unverified` / 0 `quarantine` / 7 `deprecated`** (idéntico al estado anterior) |
| 6 | Procedimiento | `status: validated`, `executable: true`, `blocked_by: []`, **24 pasos, 3 opcionales** (manifiesto, `/api/packs` y plan de sesión real) |
| 7 | Diff estructural del export JSON (pack anterior `237b0967…` vs actual `37ce3352…`) | Mismas claves; **3 diferencias estructurales** (`report_markdown`, `session.pack_hash`, `state_digest`) y **10 diferencias de texto de specs** (9 reservas R-1 + la nota de D-16); **0 cambios** de valor, estado, `source_refs`, fuentes, checklist, pasos, `final_checks`, `domain_states`, `manifest_entry` y aviso persistente |
| 8 | Diff línea a línea del informe Markdown exportado | 426 → 426 líneas; **13 líneas distintas**: L9 (`pack_hash`), L143 (evento `SessionStarted`), L224 (digest), 9 líneas de `Reserva:` (1 576 → 1 740 caracteres) y L400 (`Nota:` de D-16, 794 → 1 236 caracteres) |
| 9 | Frases obsoletas en el export Markdown/JSON y en el manifiesto `/api/pack` | **0 apariciones** de «sigue draft», «executable: false», «pendiente de la verificación de cierre», «queda pendiente de la verificación», «sigue pendiente de la re-auditoría», «permanece en draft» y del hash `237b0967` |
| 10 | Nota de D-16 en el export | 8/8 comprobaciones: dice `validated` y `executable: true`, cita el PASS de cierre `33c1254e…`, y **conserva** «no oficial» (S-017), «sin fuente oficial Subaru aplicable», «sin equivalencia técnica acreditada» y «no usar como guía de taller verificada»; **no** dice draft ni `executable: false` |
| 11 | Menciones residuales de «draft» | 9 en el Markdown y 12 en el manifiesto servido: **todas** dentro de la cláusula condicional de R-1 («…el pack quedaría en draft/unverified; admitido R-1 con condiciones por QA el 2026-12-15, el pack está validated y el procedimiento validated/executable: true…»); ninguna afirma el estado vigente |
| 12 | Regresión de fail-closed y endurecimiento | REEJECUTADA la sonda de la auditoría anterior: 4/4 gates auxiliares `blocked · safety_gate_failed` con **control sin mutación** `accepted · step_activated`; 11 sondas de rechazo/bloqueo sin avance; 400/415/405; predicado de `Host`; traversal 400 en 6 variantes. Sondas nuevas de perfil de unidad: año 2017, vacío, mercado UE y 6MT → `blocked · E-UNIT`, sesión `ready`, `done=0`; perfil del pack → `accepted · session_started` |
| 13 | Determinismo y privacidad | Dos sesiones distintas → Markdown y JSON **byte a byte idénticos**; el id de sesión no aparece en el export; **0 rutas privadas** en Markdown y JSON; `docs/06` sin ninguna cadena con forma de VIN (0 coincidencias) |
| 14 | P3-N1 (foco) | Revisión estática + 2 pruebas de humo nuevas: claves `detail:back`, `detail:skip`, `detail:abort`, `detail:summary:hints` y `detail:summary:form` **registradas** en `focusTargets`; estado abierto/cerrado de los `<details>` conservado; README §6 reescrito con el límite real. Comportamiento real en navegador: **no verificado** |
| 15 | P3-N2 (README y contraste) | README §6 ya no dice 75 rem (dice < 60 rem / 60 rem / 90 rem); cabecera de `styles.css` remitiendo al README §6; nueva subsección de contraste con método WCAG 2.1 y tabla de **25 filas**; **recálculo independiente: 0 errores de cálculo**, mínimo de texto 6,66:1 y no textual 3,57:1. Ver P3-N5 sobre el recuento y la clasificación |
| 16 | P3-N3 (escena) | `SCENE_GEOMETRY` solo geometría e icono por `node_id`; nombres desde `parts[].name` del pack (con `node_id` y chip de aviso si no hay etiqueta); orden por primera aparición en los bindings del procedimiento; **sin numeración 1–9**; marca de ilustrativo tomada del asset y, si el asset no carga, aviso «trátalo como ilustrativo»; pie de escena actualizado; 1 prueba de humo nueva |
| 17 | Pruebas nuevas y hash fijado | `api.test.ts` (d) comprueba que el export **no** contiene «sigue draft» y que `session.pack_hash` es `37ce3352…`; `server.test.ts:106` y `ui-smoke.test.ts:274` fijan el mismo hash; `ui-smoke.test.ts` añade dos pruebas de foco (P3-N1) y una de escena (P3-N3) |
| 18 | Estabilidad del workspace | Instantánea completa antes y después: **202 archivos, 0 cambios** durante la auditoría; desde la auditoría anterior solo cambian los 16 archivos previstos (7 del pack, 7 de `apps/desktop`, `packages/viewer-2d/README.md` y el informe de re-auditoría) |
| 19 | Sincronización documental (observación) | **72 citas** del hash superado `237b0967…` en **14 archivos vivos** fuera de `docs/reviews/` y `docs/adr/`; `docs/04:189` sigue afirmando que la nota de D-16 «conserva» la frase obsoleta, lo que ya es falso |

---

## 2. Evidencia y resultados observados

### 2.1 Reproducción independiente

- `npm test` → `ℹ tests 159 / pass 159 / fail 0`, exit 0.
- `npm run test:ui` → `ℹ tests 35 / pass 35 / fail 0`, exit 0.
- `npm run validate:packs` → exit 0; BRZ `VÁLIDO · errores=0 · avisos=0 · modo 2D`, contrato v0.2, `pack_hash: 37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`, recuentos `fuentes=7 · specs=24 · estados=22 · piezas=9 · herramientas=5 · consumibles=1 · procedimientos=1 · pasos=24 · diagnósticos=0 · assets=1`; GT86 `5908cc343d68ad6aa32ba4e75a70ecf365305da51a0302d8e99af9a9c5a47014`, 0 errores / 1 aviso `E-UNIT`.
- Hashes completos de los archivos del pack modificados (LF, sin BOM): `pack.yaml` `70d784b4cda6e7ea211df05c255219b86584bdda8b153c72a68a19b14e91f110`, `vehicle.yaml` `c8e393905fbf8f6d12c19219d34a5b75040af20677f5d3822371248ad71f782e`, `sources.yaml` `0f11910d2c09b0d8c3e2b404f618b3ee2c1a92b954dbcd0243230436fc57f698`, `states.yaml` `2a3e6a093a93c1bcd400b38ac60e1c28d84ac43bf408eb4da269cfa5743c0693`, `README.md` `fdf6bc4b5b1d6e584f620a45e070679fe957cbd498a68122a8ce2f10cbe3b376`, `procedures/cambio-aceite-y-filtro.yaml` `46a90e6285888008807fec8b3c10d94f8e6163bf9ebfe9f18c989298a6296ffa`, `procedures/cambio-aceite-y-filtro.md` `e5b0f3cdfca7fe471f81676fcb60b7d6db842246d99935fb92a0ad089e63dae2`.
- Intactos y verificados: `assets/lubrication-2d.svg` `cbb255f9a49e836ae1d4c199640d824f6b900269e5d0d4fc8f5b8970ae79389f`, `assets/licenses.yaml` `9f55a2ef35b6ab9e387ef54319d0b8f2ca0e6ae241ae7967171020aee883988c`, `parts/parts.yaml` `cc2ad14c2d0cf5a526fbaff3704d6815345aec58d715e5cb8d99ce35397275c1`, `tools/tools.yaml` `ed078bdd0a884766319b1a11e4633e51a16e1ccc7e8f57f3f373c6db382081fc`, `consumables/consumables.yaml` `ef73b1021ca20a932b876fc9ddc84163587840c59ff88361c221b8507d0eba1c`. Ningún archivo del pack GT86 cambió (mtime y hash idénticos a la instantánea de la auditoría anterior).
- Los únicos archivos del workspace con CRLF siguen siendo `README.md`, `docs/00`, `docs/01`, `docs/04`, `docs/05`, `docs/08` y `visual/garage-twin-plan.html`, todos ajenos al entregable y ninguno con BOM.

### 2.2 La edición editorial es solo textual (diff contra el estado anterior)

No hay Git ni copias anteriores del pack, por lo que el diff se hizo **sobre el documento exportable**, que es el producto del pack y de la capa de presentación: el export de la sesión completa con el pack `237b0967…` (auditoría anterior) frente al export con el pack `37ce3352…` (ahora).

- **Estructura idéntica.** Mismas claves de primer nivel. Diferencias estructurales: solo `report_markdown` (texto), `session.pack_hash` (`237b0967…` → `37ce3352…`) y `state_digest` (`5ef8f3e8…` → `6cd95e6a…`), los tres consecuencia directa del cambio de hash y de texto.
- **Specs:** los 13 identificadores coinciden; **ningún** `value_text`, `status`, `source_refs` ni `sources` cambió. Sí cambian textos: las reservas R-1 de 9 specs de aceite (1 565 → 1 729 caracteres en JSON) y la nota de D-16 (786 → 1 228 caracteres).
- **Sin cambios de dominio:** `checklist`, `steps`, `final_checks`, `domain_states`, `manifest_entry`, `progress`, `tools_used`, `measurements`, `blocking` y el aviso persistente son **idénticos**.
- **Informe Markdown:** 426 líneas antes y después; difieren exactamente 13: L9 (`pack_hash`), L143 (evento con el hash), L224 (digest), 9 líneas de `Reserva:` y L400 (`Nota:` de D-16). Ninguna otra línea cambia.
- **Cobertura del cambio en el pack completo:** el manifiesto servido (`/api/pack`) contiene las 24 specs y el texto del manifiesto; el barrido de frases obsoletas sobre esa respuesta da **0** coincidencias, y las 12 menciones de «draft» que quedan están todas dentro de la cláusula condicional de R-1, inmediatamente seguidas del estado real («…el pack está validated y el procedimiento validated/executable: true desde la promoción controlada de 2026-12-15»). En `vehicle.yaml` esa cláusula aparece en **11 specs** (líneas 171, 211, 251, 291, 331, 372, 413, 453, 494, 534 y 574), coherente con la descripción de la edición.
- **Recuentos y estados del compilador:** 7/24/22/9/5/1/1/24/1 y 15 `verified` / 2 `unverified` / 0 `quarantine` / 7 `deprecated`, idénticos al estado promovido.

**Limitación de método (declarada):** no se pudo diffear el YAML antiguo contra el nuevo. La conclusión «solo cambia texto» se apoya en cuatro evidencias convergentes: recuentos y estados del compilador, diff estructural del export, barrido de frases obsoletas sobre el manifiesto servido y hashes intactos de los cinco archivos no textuales. Es suficiente para este dictamen, pero no equivale a un diff de archivos.

### 2.3 Cierre de P2-N1 (nota obsoleta de D-16 en el export y en el panel de la UI)

- **Export Markdown y JSON:** 0 apariciones de «sigue draft» y de «executable: false»; la nota exportada de `lift.support_points.jack_stand_locations_s016` dice ahora «El procedimiento estructurado está validated y executable: true desde la promoción controlada de 2026-12-15 (verificación de cierre de QA PASS de 2026-12-15, … SHA-256 33c1254e…)».
- **La cautela se conserva íntegramente:** la misma nota mantiene «los puntos de apoyo siguen siendo de fuente no oficial S-017 convalidada por el usuario, sin fuente oficial Subaru aplicable ni equivalencia técnica acreditada: no usar como guía de taller verificada para trabajo real bajo el vehículo sin confirmar en fuente oficial Subaru aplicable», y mantiene las exclusiones de §3(e) y de las posiciones A de §5.
- **Sin contradicciones internas en el documento:** el encabezado del informe (`pack_status: validated`, procedimiento `validated`), la cautela del paso 18 y la nota de D-16 dicen lo mismo. La única mención de «draft» es condicional e hipotética dentro de la reserva de R-1, y va seguida del estado real en la misma frase.
- **Panel de la UI:** la «Nota de la spec» se pinta desde `conditions.note` del pack; no hay ninguna frase obsoleta fijada en `apps/desktop/public/app.js` (búsqueda en `apps/desktop`: las únicas coincidencias de «sigue draft» son las dos aserciones de la prueba (d)).
- **Prueba de regresión:** `apps/desktop/test/api.test.ts` (prueba (d)) afirma que el Markdown y el JSON **no** contienen «sigue draft» y que `doc.session.pack_hash` es `37ce3352…`.

### 2.4 Cierre de P3-02 (nota del manifiesto «pendiente de la verificación de cierre de QA»)

- **Pack:** la frase «pendiente de la verificación de cierre» ya no aparece en ningún archivo del pack BRZ. `pack.yaml` (§comentarios de cabecera, nota del procedimiento, `quality.source_policy` y `quality.open_blockers`) afirma ahora que la verificación de cierre de QA (§1.3.7) «emitió PASS el 2026-12-15 … y habilitó la sesión ejecutable de G1».
- **Manifiesto servido y export:** 0 apariciones de «pendiente de la verificación de cierre», «queda pendiente de la verificación» y «sigue pendiente de la re-auditoría».
- **Trazabilidad del cambio:** `vehicle-packs/subaru-brz-zc6-2020/README.md:105` registra el residual y su corrección («Residual editorial (corregido el 2026-12-16) … la edición editorial controlada del 2026-12-16 (P2-N1 y P3-02 de la re-auditoría de QA de G1) actualiza ambas frases al estado real»).
- **Sin autohash dentro del pack:** el `pack_hash` vigente no se escribe en el pack; `pack.yaml:33` y el README remiten a «el que reporta `npm run validate:packs`», evitando una auto-referencia que se invalidaría en cada edición.

### 2.5 Cierre de P3-N1 (foco al re-renderizar)

- `apps/desktop/public/app.js`: `registerFocusTarget` registra ahora `detail:summary:hints` (línea 1217), `detail:back` (1229), `detail:skip` (1304), `detail:abort` (1306) y `detail:summary:form` (1314), además de `hotspot:`, `legend:`, `node:` y `step:` (915, 933, 997, 1057). Los dos `<details>` conservan su estado abierto/cerrado (`app.detailOpen`, líneas 78, 1214-1215 y 1311-1312), de modo que un control interior sigue siendo enfocable tras el re-render.
- `apps/desktop/README.md` §6 ya no afirma que el foco «nunca cae al `body`»: describe el límite real (solo controles con clave o `id` de las zonas reconstruidas; un control futuro sin ambos perdería el foco y ninguna prueba lo detectaría) y declara que el comportamiento real en navegador no está verificado.
- Dos pruebas de humo nuevas dependen de la corrección: «las claves de foco del detalle del paso están registradas y el foco vuelve al control equivalente (P3-N1)» y «la clave `detail:skip` está registrada en el paso opcional activo (P3-N1)» (`apps/desktop/test/ui-smoke.test.ts:451` y `:482`).
- **No verificado:** el foco real en navegador.

### 2.6 Cierre de P3-N2 (README de accesibilidad y contraste)

- `apps/desktop/README.md` §6 ya no menciona 75 rem: describe una columna por debajo de 60 rem, dos a partir de 60 rem y tres a partir de 90 rem, citando los `@media (min-width: 60rem)` y `(min-width: 90rem)` de `styles.css`; la sección 5 del mismo README dice lo mismo, de modo que la contradicción interna desapareció.
- `apps/desktop/public/styles.css:4` ya no remite a un «contraste AA comprobado» inexistente: remite a la tabla y al método de `apps/desktop/README.md` §6.
- Nueva subsección «Contraste de la paleta declarada» con el método (luminancia relativa y razón de WCAG 2.1) y la advertencia explícita «Es un cálculo sobre la paleta declarada, no una medición en navegador».
- **Recálculo independiente** de las 25 filas de la tabla: **0 errores** (todas las razones declaradas coinciden con el cálculo dentro de 0,02). Mínimo de las 20 primeras filas (texto): **6,66:1** (`#ff9c9c` sobre `#4d2228`), por encima del umbral AA de 4,5:1. Mínimo de las 5 últimas filas (no textual): **3,57:1** (`#6d7b8d` sobre `#1e2530`), por encima de 3:1. Los bordes `--line` (1,65:1) se declaran decorativos y no transmiten estado.
- **Residuo:** el recuento y la clasificación de pares del propio README no cuadran con su tabla (ver P3-N5).

### 2.7 Cierre de P3-N3 (nombres y numeración de la escena ilustrativa)

- `SCENE_NODES` se sustituye por `SCENE_GEOMETRY` (`app.js:27-37`): solo coordenadas e icono por `node_id`; el comentario de cabecera declara que «aquí no hay nombres, ni numeración, ni datos técnicos».
- Los nombres salen del pack: `packPartForNode()` busca la pieza cuyo `visual_bindings.schematic_2d.node_id` coincide y usa `part.name` (`app.js:794-800`, `806-825`); si el pack no trae etiqueta, se muestra el `node_id` con un chip «sin etiqueta en el pack: se muestra el node_id».
- El orden sale de la primera aparición de cada binding en el procedimiento (`app.js:809-826`); la escena solo pinta nodos que el procedimiento declara **y** que la ilustración sabe colocar.
- **Sin numeración inventada:** las etiquetas accesibles y los marcadores ya no llevan número 1–9; dicen «nombre · nodo <node_id> · estado … · N paso(s)».
- **Marca de ilustrativo:** procede del nodo real del asset (`app.viewerNodes`); si el asset no se pudo cargar o el nodo no está en él, la UI **avisa** («marca de ilustrativo sin confirmar en el asset del pack: trátalo como ilustrativo») y lo trata como ilustrativo, que es el lado conservador.
- Pie de escena actualizado: «Los nombres de los nodos son los de las piezas del pack con binding 2D y el orden es el del procedimiento».
- Prueba de humo nueva: «la escena toma los nombres y el orden de los nodos del pack, sin numeración inventada (P3-N3)» (`apps/desktop/test/ui-smoke.test.ts:500`).
- Impacto de seguridad: ninguno; la escena sigue declarándose ilustrativa y sin escala, y no contiene valores técnicos.

### 2.8 Sin regresiones en lo ya verificado

- **Fail-closed y gates** (sonda de la auditoría anterior reejecutada sobre el pack actual): `skip_step` sobre paso obligatorio → `rejected · step_not_optional`, `done=0`; acción fuera de orden → `rejected · action_not_accepted`; tipo inexistente → rechazado; parámetros extra → `rejected · parameters_mismatch` sin contaminación de prototipo; spec manipulada a `unverified` → `blocked · E-SPEC-UNVERIFIED`; bundle sin el efecto de bajada del paso 18 → `blocked · E-SAFETY-GATE`; bundle sin la activación del paso 2 → `blocked · safety_gate_failed`; los cuatro gates auxiliares sin activar → 4/4 `blocked · safety_gate_failed` con control `accepted · step_activated`; modo autor / procedimiento inexistente / pack desconocido → 409 / 409 / 404.
- **Perfiles de unidad (sondas nuevas):** año 2017, perfil vacío, mercado UE y 6MT → sesión creada pero `start_session` `blocked · E-UNIT`, estado `ready`, `done=0`; el perfil del pack → `accepted · session_started`. El bloqueo no es un falso positivo del endurecimiento.
- **Endurecimiento y red:** campos desconocidos → 400 sin registrar la acción; `content-type` de texto o ausente → 415; `DELETE /api/packs` y `OPTIONS /api/packs` → 405 con `Allow: GET, HEAD`; `HEAD /` → 200 `text/html`; predicado de `Host` (`evil.example:puerto`, sin puerto y vacío → falso); traversal en `/api/asset` → 400 en las 6 variantes y 200 solo para el asset del pack.
- **Código no tocado:** `apps/desktop/src/api.ts`, `apps/desktop/server.ts` y `apps/desktop/src/report-export.ts` no han cambiado desde la auditoría anterior (no aparecen en el diff de hashes), por lo que las conclusiones de seguridad de esa auditoría siguen siendo aplicables; las sondas lo confirman.
- **Determinismo y privacidad:** dos sesiones distintas producen Markdown y JSON byte a byte idénticos, el id de sesión no aparece en el export y no hay rutas locales privadas ni datos personales en ninguno de los dos documentos.

---

## 3. Hallazgos

**P0:** ninguno. **P1:** ninguno. **P2:** ninguno abierto.

### P3-N4 · Referencia de línea interna del pack desactualizada tras la edición editorial

- **Condición:** buscar en el pack la nota corregida de D-16 siguiendo la referencia que el propio pack da, o auditar el pack con las referencias de línea de la documentación.
- **Impacto observado:** `vehicle-packs/subaru-brz-zc6-2020/README.md:105` describe el residual ya corregido como «la de `conditions.note` de D-16 (`vehicle.yaml:779`)», pero tras la edición la nota está en `vehicle.yaml:812` (el archivo creció). Quien siga esa referencia aterrizará en otra spec. La referencia a `states.yaml:33-34` **sigue siendo exacta** (el comentario está en esas líneas). Impacto de seguridad: ninguno; impacto de trazabilidad: mínimo, porque la frase del README está redactada en pasado («se conservaron…») y describe dónde estaba el texto obsoleto, no dónde está hoy.
- **Evidencia:** `README.md:105` frente a `vehicle.yaml:812` (nota de `lift.support_points.jack_stand_locations_s016`); `states.yaml:33-34` (comentario de los estados de progreso). La misma referencia antigua aparece en documentación ajena al entregable (`docs/04:53`, `:189`, `:191`, `:195`; ADR-0012 `:3`, `:21`, `:124`, `:167`, `:185`), que pertenece a la sincronización pendiente.
- **Severidad:** P3 (documental, no bloqueante).

### P3-N5 · La subsección de contraste del README no cuadra con su propia tabla (recuento y clasificación de pares)

- **Condición:** leer la subsección «Contraste de la paleta declarada» de `apps/desktop/README.md` §6 y contar las filas de su tabla.
- **Impacto observado:** el README afirma «**No textual (8 pares)**» mientras que la tabla contiene **5 filas no textuales** (bordes de control sobre panel y panel-2, borde de marcador, marcador activo y relleno de la barra de progreso), sin la nota de agrupación que sí se da para el texto («la tabla agrupa los que comparten colores y razón»). Además, las 20 filas llamadas «texto» incluyen cuatro que son contenido no textual según WCAG 1.4.11: los tres anillos de foco y el icono de herramienta. Ningún umbral se incumple por ello (el mínimo no textual sigue siendo 3,57:1 y el de texto 6,66:1, y los cuatro pares citados están muy por encima de 3:1), pero el documento afirma un número de pares que su tabla no respalda y clasifica como texto elementos gráficos.
- **Evidencia:** `apps/desktop/README.md` §6, líneas 115-117 y tabla de 25 filas (líneas 119-143); recálculo propio: 25 filas, 0 errores de cálculo, mínimo de las filas 1-20 = 6,66:1 y de las filas 21-25 = 3,57:1.
- **Severidad:** P3 (documental, no bloqueante). No afecta a la accesibilidad real ni a ningún umbral.

### Observaciones sin hallazgo

- **Prueba de regresión de P2-N1 más estrecha que la corrección.** `apps/desktop/test/api.test.ts:352` y `:384` solo comprueban la subcadena «sigue draft»; una regresión que dijera «permanece draft» o solo «executable: false» no la detectaría. La corrección es correcta y mi sonda comprueba la propiedad más fuerte (0 apariciones de «sigue draft», «executable: false», «permanece en draft» y del hash antiguo en Markdown, JSON y manifiesto servido). Sugerencia, no requisito: ampliar la aserción.
- **Sincronización documental pendiente (propiedad de Mavis; el encargo la excluye del veredicto del entregable).** Quedan **72 citas** del hash superado `237b0967…` en **14 archivos vivos** fuera de `docs/reviews/` y `docs/adr/`: `docs/04-hoja-de-ruta.md` (19), `visual/garage-twin-plan.html` (10), `docs/08-backlog-mvp.md` (7), `README.md` (6), `docs/03-arquitectura.md` (6), `docs/05-agentes.md` (6), `docs/00-resumen-ejecutivo.md` (4), `docs/schemas/README.md` (3), `docs/fuentes.md` (2), `AGENTS.md` (1), `packages/viewer-2d/README.md` (1, en una entrada histórica fechada) y tres archivos del propio pack (que citan el hash de la promoción como histórico y remiten al vigente). Varias lo presentan como hash vigente o «intacto» (`docs/05:104`, `docs/05:112`, `docs/08:136`, `README.md:64`, `docs/00:48`, `docs/04:54`) y `docs/04:189` afirma que la nota de D-16 «conserva» la frase obsoleta, lo que ya es falso. Además, las referencias de línea `vehicle.yaml:779` de `docs/04` deben actualizarse a `vehicle.yaml:812`.
- **Cobertura de la tabla de contraste.** La tabla del README cubre solo la paleta de `public/styles.css`; el SVG del pack (`assets/lubrication-2d.svg`) no está en ella (su mínimo de texto, 6,62:1, se calculó en la auditoría anterior). El README lo declara así («aplicada a los colores declarados en `public/styles.css`»), de modo que no es un defecto.
- **El export incluye el `pack_hash` vigente** (`session.pack_hash`, 2 apariciones en el Markdown y 3 en el JSON) y ninguna referencia al hash superado: el documento exportable es coherente con el estado actual.

### Estado de los hallazgos anteriores

| Hallazgo | Estado | Evidencia |
|---|---|---|
| **P2-N1** · nota obsoleta de D-16 en el export y en la UI | **CERRADO** | §2.3: 0 apariciones de la frase obsoleta; nota nueva veraz y con la cautela íntegra; prueba (d) ampliada; diff del export |
| **P3-02** · nota del manifiesto «pendiente de la verificación de cierre de QA» | **CERRADO** | §2.4: 0 apariciones en el pack, en el manifiesto servido y en el export; `pack.yaml` afirma el PASS de cierre; README del pack registra la corrección |
| **P3-N1** · residuo de foco en el detalle del paso | **CERRADO en lo sustantivo** | §2.5: claves registradas, estado de `<details>` conservado, README con el límite real, 2 pruebas nuevas. El foco real en navegador sigue sin verificarse |
| **P3-N2** · breakpoint inexistente y contraste no documentado | **CERRADO** (residuo P3-N5) | §2.6: 60/90 rem correctos, cabecera de `styles.css` corregida, subsección de contraste con método y tabla recalculada sin errores |
| **P3-N3** · nombres y numeración fijados en la UI | **CERRADO** | §2.7: geometría sola, nombres del pack, orden del procedimiento, sin numeración, marca ilustrativa conservadora, prueba nueva |
| P2-01, P2-02, P2-03, P2-04 (auditoría del 2026-12-15) | **CERRADOS, sin regresión** | Código de `api.ts`, `server.ts` y `report-export.ts` sin cambios; sondas de §2.8 y suite 159/159 |
| P3-01, P3-03, P3-04, P3-05, P3-06, P3-07, P3-08 | **CERRADOS, sin regresión** | Suite `test:ui` 35/35 y `npm test` 159/159; endurecimiento y traversal reverificados en §2.8 |

---

## 4. Veredicto por área

| Área | Veredicto | Motivo |
|---|---|---|
| **Fuentes** | **PASS** | Las 13 specs que usa el procedimiento siguen en `verified` con fuente, aplicabilidad, localizador y nivel de revisión; ningún valor, estado ni `source_refs` ha cambiado; la cautela de D-16 (S-017 no oficial, sin fuente oficial Subaru, sin equivalencia técnica, no guía de taller verificada) se conserva íntegra y ahora es además veraz sobre el estado del procedimiento. |
| **Seguridad** | **PASS** | Fail-closed reverificado (gates auxiliares con control sin mutación, 11 sondas de rechazo/bloqueo, 5 sondas nuevas de perfil de unidad, mutaciones de bundle); endurecimiento, validación de `Host` y traversal intactos; sin escritura, sin red y sin datos personales ni rutas privadas en los exports; la edición editorial no toca pasos, efectos, gates ni estados. |
| **Consistencia** | **PASS** | El pack, el manifiesto servido y el documento exportable son coherentes entre sí y con el estado real (`validated` / `executable: true`, `pack_hash 37ce3352…`); el diff del export demuestra que solo cambió texto; quedan abiertos P3-N4 (referencia de línea en el README del pack) y P3-N5 (recuento de pares del README de `apps/desktop`), ambos documentales, y queda pendiente la sincronización documental de Mavis, ajena al entregable. |
| **UI / visores** | **PARTIAL** | El código es correcto y sin reglas de dominio; P3-N1, P3-N2 y P3-N3 están cerrados en lo sustantivo con pruebas nuevas y con el README alineado con el comportamiento real. El render real, el foco real, el contraste efectivo y la escena en ejecución siguen sin verificarse (no hay navegador en este entorno), y P3-N5 documenta un desajuste de recuento en la propia tabla de contraste. |
| **Puerta G1** | **PARTIAL — sigue sin poder declararse cerrada** | Criterios 2, 3, 4, 6 y 7 cubiertos con evidencia; el criterio 7 ya no está condicionado por P2-N1 (el informe exportado es autocontenido y sin contradicciones). Los criterios 1 y 5 siguen exigiendo sesiones humanas y el render real sigue sin verificarse. |

**Veredicto global de esta verificación final: PARTIAL.** No hay P0, P1 ni P2 abiertos. **P2-N1 y P3-02 quedan cerrados** por la edición editorial controlada del pack, y **P3-N1, P3-N2 y P3-N3 quedan cerrados** en lo sustantivo por las correcciones de UX, sin regresiones en lo ya verificado. La corrección ha introducido dos P3 documentales nuevos (P3-N4 y P3-N5), ninguno de ellos con impacto en la seguridad del procedimiento ni en los umbrales de accesibilidad. La Puerta G1 no puede declararse cerrada por los criterios 1 y 5 (sesiones humanas) y por el render real sin verificar.

---

## 5. No verificado y qué se necesita

| # | Qué queda sin verificar | Por qué | Qué se necesita |
|---|---|---|---|
| 1 | **Render real en navegador**: maquetación a ≥ 90 rem, zoom 200 %, contraste efectivo, orden de tabulación, foco visible real, dibujo del SVG del pack y de las dos escenas, correspondencia de marcadores con las líneas de llamada | No hay navegador instalado ni herramienta de navegador; no se instaló nada | Una pasada visual en escritorio y a zoom 200 % (y, si se autoriza instalar, axe o equivalente) antes de cerrar G1 |
| 2 | **Comportamiento real del foco** (P3-N1) y del enlace de salto | Verificado por lectura de código y con un DOM mínimo que emula el foco | Confirmación en navegador |
| 3 | **Criterio 1 de la Puerta G1** (una persona completa el cambio de principio a fin sin ayuda externa) | Solo constan un recorrido automatizado por la API (24/24), pruebas de humo con DOM mínimo y un recorrido en navegador ejecutado por un agente | Una sesión completa guiada por una persona en la app real, con registro de incidencias |
| 4 | **Criterio 5** (al menos 3 sesiones internas; ningún error crítico no anunciado; fricciones corregidas) | No hay evidencia de sesiones internas en el workspace | Tres sesiones internas registradas (quién, qué falló, qué se corrigió) |
| 5 | **Diff de archivos del pack** (YAML antiguo vs nuevo) | Sin Git ni copias anteriores; el diff se hizo sobre el export y el manifiesto servido | Ninguna para este dictamen; si se quiere evidencia de archivo, conservar el árbol anterior o el bundle compilado previo |
| 6 | **Sincronización documental posterior de Mavis** (`docs/00`, `03`, `04`, `05`, `08`, `docs/fuentes.md`, `docs/schemas/README.md`, `README.md`, `AGENTS.md`, `visual/`) | El encargo la declara pendiente y la excluye del veredicto del entregable | Actualizar las citas del hash vigente y las referencias de línea (`vehicle.yaml:779` → `812`) y retirar la afirmación de `docs/04:189` |
| 7 | **Contenido de las fuentes primarias** (S-011, S-012, S-017) | Fuera de alcance: las afirmaciones se han contrastado con el pack, las ADRs y los informes de QA, no con los PDF | Ninguna para este dictamen; corresponde a las auditorías de fuentes ya emitidas |

**¿Es bloqueante la falta de navegador para el dictamen de código?** No: la revisión estática, el diff del export y las sondas no han encontrado ningún defecto que impida emitir PASS en fuentes, seguridad y consistencia. **Sí es bloqueante para cerrar la Puerta G1**, por los criterios 1 y 5 y por el render real sin verificar.

---

## 6. Anexo · comandos y sondas (reproducibles)

```powershell
# Reproducción independiente
npm test
npm run test:ui
npm run validate:packs

# Hashes, BOM y EOL del pack y del entregable
Get-FileHash -Algorithm SHA256 vehicle-packs/subaru-brz-zc6-2020/pack.yaml, vehicle-packs/subaru-brz-zc6-2020/vehicle.yaml, apps/desktop/public/app.js

# Frases obsoletas en el pack y en la UI
Select-String -Path vehicle-packs/subaru-brz-zc6-2020/*, vehicle-packs/subaru-brz-zc6-2020/procedures/* -Pattern 'sigue draft','executable: false','pendiente de la verificación de cierre'
```

Sondas propias (escritas en `%TEMP%\gt-final`, fuera del workspace y del pack; importan `apps/desktop/src/api.ts` y el pack real en solo lectura):

- `probe-final.ts` — sesión completa con el pack real (24/24), export Markdown y JSON, barrido de frases obsoletas, nota de D-16 con 8 comprobaciones, recuentos y estados del manifiesto servido (`/api/pack`, `/api/packs`), aviso persistente y rutas privadas.
- `diff-final.ts` — diff estructural del export actual contra el export de la auditoría anterior (`%TEMP%\gt-reaudit\report.json`, pack `237b0967…`) y recálculo independiente de las 25 filas de la tabla de contraste del README.
- `inv-final.ts` — diff línea a línea de los informes Markdown, inventario de citas del hash superado en documentos vivos y control de VIN en `docs/06`.
- `probe-unit2.ts` — perfiles de unidad (correcto, año 2017, vacío, mercado UE, 6MT) y su bloqueo en `start_session`.
- `probe-api.ts` (reejecutada desde `%TEMP%\gt-reaudit`) — gates auxiliares con mutación y control, 11 sondas de fail-closed, endurecimiento de la API, predicado de `Host` y traversal.
- `snapshot-before.json` / `snapshot-after.json` — instantánea completa del workspace (ruta, tamaño, mtime, SHA-256, BOM, CRLF/LF) antes y después de la auditoría: 202 archivos, 0 cambios.

Ninguna sonda escribió en el workspace ni en `vehicle-packs/`. El único archivo añadido al workspace por esta auditoría es este informe.
