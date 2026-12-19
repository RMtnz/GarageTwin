# Reauditoría dirigida GT-159 · Pista tras «Abortar sesión» (P3 cosmético de la reauditoría de GT-158)

- **Fecha:** 2026-12-18, ~23:40–23:55 CET (revisión independiente del Verificador de Seguridad y Calidad).
- **Entregable auditado:** GT-159 en `apps/desktop/` (3 archivos: `public/app.js`, `test/juego.test.ts`, `README.md`) para cerrar el P3 cosmético descrito en la fila GT-159 de `docs/08-backlog-mvp.md` y en el informe previo `docs/reviews/2026-12-18-reauditoria-gt158-p3-ui.md` (intacto).
- **Alcance:** (a) corrección exacta en `juegoAfterAction()` y ausencia de otros focos que dejen «Hecho.» tras abortar; (b) conservación de `start_session`, `skip_step`, completado, `rejected` y `blocked`; (c) cobertura de la prueba nueva; (d) confinamiento de cambios, integridad de packs, bundle del visor y `preview-out`; (e) suites reales; (f) verificación en navegador real del flujo de aborto y vuelta a `ready`; (g) riesgos de seguridad, regresión, neutralidad y DoD (AGENTS §6). GT-160 (`packages/viewer-3d`) no se audita: solo se comprueba que no interfiere y que las suites globales están verdes.
- **Entorno observado:** Windows, PowerShell 7, Node 26.3.0, sin Git en el workspace (`Test-Path .git` → `False`); servidor local ya en marcha en `http://127.0.0.1:4173` servido desde disco (no se detuvo ni reinició, no se levantó otro); Playwright MCP (Chromium) contra ese servidor. Sin red externa, sin fotos reales, sin `manifest.local.json`, sin instalar nada y sin tocar `config.yaml`.

## 1. Método

- Revisión de solo lectura del entregable: no se editó código, YAML, pruebas, packs ni documentos del proyecto. El único archivo creado en el workspace es este informe.
- Evidencia en tres planos: (1) código y recursos servidos (lectura directa y SHA-256 local y HTTP); (2) pruebas y validador ejecutados desde la raíz; (3) navegador real con Playwright: clics reales en botones del DOM, lectura del DOM y de la consola acotada a la navegación actual, y lista de peticiones de red.
- Confinamiento por mtime + SHA-256 (no hay Git) y comprobación de que el `app.js` servido en 4173 coincide byte a byte con el del disco.
- Sin capturas ni archivos temporales: el workspace queda sin `.playwright-mcp` ni archivos nuevos (comprobado en la raíz tras el navegador).

## 2. Comprobaciones realizadas y evidencia

### 2.1 Código y cobertura de la corrección

- `apps/desktop/public/app.js:1873-1902` (`juegoAfterAction`): el único cambio funcional es la línea `1888` (más el comentario `1886-1887`) dentro de la rama `f.outcome === "accepted"`: `if (type === "abort_session" || (app.state !== null && app.state.status === "aborted")) { setJuegoHint("info", "Sesión abortada."); return; }`.
- Estado de cada rama tras el cambio:

| Rama de `juegoAfterAction()` | Línea | Comportamiento | Cambio en GT-159 |
|---|---|---|---|
| `accepted` + `start_session` | 1884 | `setJuegoHint("ok", "Sesión iniciada.")` | sin cambios |
| `accepted` + `skip_step` | 1885 | `setJuegoHint("ok", "Paso omitido.")` | sin cambios |
| `accepted` + `abort_session` o estado `aborted` | 1888 | `setJuegoHint("info", "Sesión abortada.")` | nuevo |
| `accepted` + estado `completed` | 1889 | `setJuegoHint("ok", "Trabajo completado. Puedes exportar el informe desde ☰.")` | sin cambios |
| `accepted` normal (acción de paso, `verify`, etc.) | 1892 | `setJuegoHint("ok", "Hecho.")` | sin cambios |
| `blocked` | 1895 | `setJuegoHint("error", ...)` | sin cambios |
| `rejected` + `abort_session` | 1897 | `setJuegoHint("info", "Sesión abortada.")` | sin cambios |
| `rejected` genérico | 1898 | `setJuegoHint("error", ...)` | sin cambios |
| `info` | 1901 | `setJuegoHint("info", plainReason(f))` | sin cambios |

- Orden de precedencia: `start_session` y `skip_step` se evalúan antes que el aborto; ninguna de esas acciones puede dejar `status === "aborted"`, y `abort_session` aceptado queda capturado antes del genérico «Hecho.». El caso `completed` conserva su rama propia.
- Único llamador de `juegoAfterAction()`: `sendAction()` en `app.js:669`. Único disparador de `abort_session` desde la UI: `#juego-btn-abortar` en `app.js:3115` (el otro `abort_session` de `app.js:538` es el sondeo de modo consulta para packs no ejecutables y no pasa por `juegoAfterAction()`; sigue igual).
- `setJuegoHint()` (`app.js:1858-1861`) guarda `{ kind, text }` y el render lo pinta en `#juego-pista` con `data-kind` (`app.js:2718-2728`). El cambio solo escribe el texto y el tipo de la pista; no toca `app.state`, `data-estado`, botones, deshabilitados, foco ni acciones.
- Búsqueda de focos residuales: no hay otro sitio que asigne «Hecho.» salvo `app.js:1892`, y tras un aborto aceptado `juegoAfterAction()` retorna en la línea `1888` antes de llegar a `1892`. La pista no se rellena desde otra rama tras el aborto. `app.js` no contiene coincidencias de `subaru|brz` (0).
- **Prueba nueva** (`apps/desktop/test/juego.test.ts:2917-2954`): usa `openGt86()` (API real `createApi` + `loadPacksFromWorkspace` y `app.js` real en DOM simulado), pulsa «Empezar», avanza dos pasos con `avanzarUnPaso(recorder)`, exige `data-estado="in_progress"`, pista «Hecho.» y `data-kind="ok"`; abre el menú ☰ y pulsa `#juego-btn-abortar` (acción aceptada real del núcleo); exige `data-estado="aborted"`, pista «Sesión abortada.», `data-kind="info"` y `hintText() !== "Hecho."`; pulsa `#juego-btn-reiniciar` («Abrir sesión nueva»), exige `ready` y pista «Sesión nueva abierta.»; vuelve a abrir el menú y a abortar desde `ready`, exigiendo `aborted`, «Sesión abortada.» y `info`. La prueba falla con el código anterior (la rama `accepted` devolvía «Hecho.») y no es tautológica.
- Lo que la prueba no repite (ya cubierto por la prueba GT-158 de `juego.test.ts:2784-2823` y por el navegador): pill «Abortada», títulos «Sesión abortada», panel «SESIÓN ABORTADA», ausencia de controles de paso, `#juego-spec` oculto y abortar deshabilitado.

### 2.2 Verificación en navegador real (Chromium/Playwright, 1280×720)

- URL: `http://127.0.0.1:4173/` (sesión inicial `ready`: pill «Sin empezar», título «Listo para empezar», botón «Empezar»). `GET /app.js` → `200`, 146 225 bytes, SHA-256 `a92f02761a4799392a549215efbae1db95759cc8864852366330c323eae51fc9`, idéntico al archivo local. `GET /api/health` → `{"ok":true,"app":"garage-twin-desktop","packs":1}`; `GET /api/packs` → solo `toyota-gt86-zn6:True`.
- Clic real en «Empezar» → `in_progress`, pill «Paso 1/23», título «Prepara el vehículo», pista «Sesión iniciada.» (`ok`), 6 condiciones `aria-pressed="false"`.
- Clic real en las 6 condiciones y en «Comprobar» → `in_progress`, pill «Paso 2/23», título «Coloca gato y soportes», pista **«Hecho.» con `data-kind="ok"`**, panel con «Hecho. / COLOCA GATO Y SOPORTES / Elige «Soportes»…».
- Menú ☰: `#juego-menu.hidden=false`, `aria-expanded="true"`, `#juego-btn-abortar.disabled=false`. Clic real en «Abortar sesión» y estado observado:

| Señal | Valor observado |
|---|---|
| `#juego[data-estado]` | `aborted` |
| `#juego-paso-pill` | «Abortada» |
| `#juego-titulo` / `#juego-paso-titulo` | «Sesión abortada» / «Sesión abortada» |
| `#juego-pista` / `data-kind` | **«Sesión abortada.» / `info`** (ya no «Hecho.» ni `ok`) |
| `#juego-panel-paso` (`innerText`) | «Sesión abortada. / SESIÓN ABORTADA / Abre una sesión nueva desde ☰. / Abrir sesión nueva» |
| `#juego-instruccion` | «Abre una sesión nueva desde ☰.» |
| Botones en `#juego-acciones` | `["Abrir sesión nueva"]` |
| `#juego-spec.hidden` / `#juego-contacto.hidden` | `true` / `true` |
| `#juego-btn-abortar.disabled` / `#juego-btn-nueva.disabled` | `true` / `false` |
| `#juego-btn-reiniciar` | presente, habilitado, texto «Abrir sesión nueva» |
| `#juego-menu.hidden` / `aria-expanded` de ☰ | `true` / `false` |
| `.gtv3d-hotspot` visibles | 0 |
| Foco (`document.activeElement`) | `BODY` (observación; ver §2.5) |

- Clic real en «Abrir sesión nueva» (`#juego-btn-reiniciar`) → `ready`, pill «Sin empezar», títulos «Listo para empezar», pista «Sesión nueva abierta.» (`ok`), acciones `["Empezar"]`, abortar habilitado, progreso 0/23.
- Abortar desde `ready`: menú ☰ con abortar habilitado → clic real → `aborted`, pill «Abortada», títulos «Sesión abortada», pista **«Sesión abortada.» (`info`)**, acciones `["Abrir sesión nueva"]`, abortar deshabilitado, progreso 0/23.
- Clic real en «Abrir sesión nueva» → sesión final dejada en `ready`: pill «Sin empezar», título «Listo para empezar», pista «Sesión nueva abierta.» (`ok`), acciones `["Empezar"]`, abortar habilitado, `body.innerText` sin `subaru|brz`.
- **Consola:** `Total messages: 0 (Errors: 0, Warnings: 0)` en la navegación actual. **Red:** peticiones listadas de la app todas `200`/`201` (incluida `/api/packs`, `/api/pack?pack_id=toyota-gt86-zn6`, `/api/session` → `201`, las 3 acciones de paso → `200`, el GLB `200`); sin 404. El servidor de Mavis no se detuvo ni reinició.

### 2.3 Pruebas y validación (ejecución propia desde la raíz)

- `npm run test:ui` → **81/81** (`tests 81`, `pass 81`, `fail 0`, `duration_ms 37597.76`), exit 0; incluye `✔ GT-159: tras una acción aceptada y «Abortar sesión» la pista dice «Sesión abortada.» (info) y no «Hecho.»`.
- `node --test apps/desktop/test/juego.test.ts` → **41/41** (`tests 41`, `pass 41`, `fail 0`, `duration_ms 30330.14`), exit 0; la prueba GT-159 pasa en 576 ms.
- `npm test` → **462/462** (`tests 462`, `pass 462`, `fail 0`, `duration_ms 35637.74`), exit 0.
- `npm run validate:packs` → exit 0. BRZ: VÁLIDO, 24 pasos, errores 0 / avisos 0, `pack_hash 37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`. GT86: VÁLIDO, 23 pasos, 4 aproximaciones de identificación, errores 0 / avisos 0, `pack_hash db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28`.
- Nota de cifras: la viñeta GT-159 del `README.md` de la app anota `npm test` 455/455 (antes 454), coherente con el instante en que se redactó (23:32 CET, antes de que GT-160 añadiera pruebas en `packages/viewer-3d` a partir de 23:33 CET); el recuento actual verificado es 462/462. `test:ui` 81/81 coincide. No es un defecto de GT-159.

### 2.4 Confinamiento, integridad y no interferencia de GT-160

- Sin Git: inventario completo de archivos del workspace con mtime ≥ 23:29:00 CET (excluida `biblioteca-privada/`). Únicos archivos de GT-159: `apps/desktop/public/app.js` (23:30:31.220), `apps/desktop/test/juego.test.ts` (23:30:37.307) y `apps/desktop/README.md` (23:32:34.709).
- Los demás archivos modificados después son de GT-160 en `packages/viewer-3d/` (desde 23:32:49 hasta 23:34:57: `src/scene-builder.js`, `src/bay.js`, `src/compare-points.js`, `tools/compare.ts`, `tools/compare-page/favicon.svg`, `src/index.js`, `test/boundary.test.ts`, `test/compare-session.test.ts`, `src/scene-spec.js`, `test/scene-presentation.test.ts`, `demo/viewer-3d.bundle.js`, `README.md`) y `docs/3d-contrato-escena-presentacion.md` (23:38:45); `docs/08-backlog-mvp.md`, `docs/04-hoja-de-ruta.md`, `docs/adr/ADR-0015-…`, `docs/3d-fuentes-modelo-gt86.md` y `docs/06-documentacion-gt86.md` a las 23:28:19 (anteriores a GT-159). Sin cambios en `vehicle-packs/`, `tests/` raíz, `packages/sim-core/`, `packages/viewer-2d/`, `packages/pack-compiler/`, `apps/desktop/src/`, `apps/desktop/public/index.html` ni otros archivos de `apps/desktop/test/`.
- **Hashes y tamaños (locales):**
  - `apps/desktop/public/app.js`: 146 225 B, mtime 2026-12-18T22:30:31.220Z, SHA-256 `a92f02761a4799392a549215efbae1db95759cc8864852366330c323eae51fc9`, UTF-8 sin BOM, 3 137 LF, 0 CRLF.
  - `apps/desktop/test/juego.test.ts`: 171 639 B, mtime 2026-12-18T22:30:37.307Z, SHA-256 `5d4ca4bbeef07f91c8eba86d0d05ab802206d023d7e3f7782f36d9e262a5f70b`, UTF-8 sin BOM, 2 954 LF, 0 CRLF.
  - `apps/desktop/README.md`: 88 699 B, mtime 2026-12-18T22:32:34.709Z, SHA-256 `78996776d762b088e26738c0e444aa077011552b6146a1be78265ba2a5a3ce80`, UTF-8 sin BOM, 354 LF, 0 CRLF.
- **Bundle del visor (GT-160, fuera de esta auditoría):** `packages/viewer-3d/demo/viewer-3d.bundle.js`, 682 742 B, mtime 2026-12-18T22:34:57.109Z, SHA-256 `f13246a453eea632068825ac65dd48bc2e0ebd33aab99f3f6b6f6e35d1a40d53`; no lo tocó GT-159 (su mtime es posterior a los tres archivos de GT-159) y las suites globales pasan con él. La afirmación «bundle del visor sin cambios» de la viñeta GT-159 era cierta al redactarse y dejó de serlo por GT-160, no por GT-159.
- **`packages/viewer-3d/preview-out`:** 182 PNG, 45 595 979 bytes, mtime máximo 2026-12-18T19:50:18.817Z (`fiel-perfil.png`), intacto respecto al valor esperado.
- **Informe previo GT-158 intacto:** `docs/reviews/2026-12-18-reauditoria-gt158-p3-ui.md`, 19 846 B, mtime 2026-12-18T21:32:03Z, SHA-256 `fcb7f3f12f88b35f09fd644c57c34e7f8a72c208516296a72c95b43c2946d9e6`. Informes de reviews sin archivos nuevos ajenos a este.

### 2.5 Seguridad, regresión, neutralidad y DoD

- **¿Afecta a `data-estado`, controles, foco o acciones disponibles?** No. El cambio solo asigna el texto y `data-kind` de la pista en la rama `accepted`; `data-estado`, botones, `disabled`, `hidden` y `#juego-acciones` salen del estado y del render, no de `app.juego.hint`. Verificado en navegador: estado `aborted`, pill «Abortada», títulos, botones `["Abrir sesión nueva"]`, abortar deshabilitado, sin controles de paso ni hotspots, y vuelta a `ready` idéntica a lo ya verificado en GT-158. El foco queda en `BODY` tras abortar; es observación de presentación coherente con que el botón pulsado desaparece al cerrarse el menú y no es atribuible a este cambio (no se toca gestión de foco).
- **Neutralidad y dominio:** el cambio es una condición de presentación sobre `action.type` y `app.state.status` (mismo patrón que la rama `completed` preexistente), sin reglas de dominio, sin validación de acciones, sin estados nuevos y sin dependencias de visor/red. `packages/sim-core`, `packages/viewer-3d` (salvo GT-160 ajeno) y `packages/viewer-2d` no se tocaron por GT-159. `app.js` sigue sin nombrar BRZ/Subaru (0 coincidencias).
- **Seguridad S-12 (abortar siempre disponible):** en `ready` e `in_progress` el botón «Abortar sesión» está habilitado y lleva a `aborted`; en `aborted` queda deshabilitado (terminal) y se ofrece «Abrir sesión nueva». Sin cambios en el núcleo. No se altera ningún dato de seguridad, par, capacidad, secuencia ni gate; no hay datos nuevos ni fuentes que verificar.
- **Fail-closed y datos:** no se añaden datos, assets ni licencias; no se usan secretos, datos personales, fotos reales ni `manifest.local.json`. Todo el tráfico del navegador fue a `127.0.0.1:4173`.
- **DoD (AGENTS §6):** (1) alcance y criterio de aceptación cumplidos; (2) sin romper seguridad ni introducir datos sin fuente; (3) prueba nueva + evidencia reproducible; (4) `test:ui` 81/81, `npm test` 462/462, `validate:packs` 0/0; (5) documentación actualizada en la viñeta GT-159 de `apps/desktop/README.md:352` (causa, arreglo, pruebas, archivos); (6) sin secretos, datos personales ni assets sin licencia. Cumple.

## 3. Hallazgos

P0: ninguno. P1: ninguno. P2: ninguno. P3: ninguno.

Observaciones no bloqueantes (no computan como hallazgo ni abren ticket de GT-159):

- La rama `rejected` de `abort_session` (`app.js:1897`) muestra «Sesión abortada.» aunque el servidor rechazara el aborto; es preexistente, no la introduce GT-159, no es alcanzable en el flujo normal (el botón está deshabilitado en estados terminales y el servidor acepta el aborto en `ready`/`in_progress`) y queda fuera del alcance de este ticket cosmético.
- Las cifras de `npm test` en la viñeta GT-159 del README (455/455) son anteriores a las 7 pruebas que GT-160 añadió en `packages/viewer-3d`; el valor vigente verificado es 462/462. El bundle del visor sí cambió por GT-160 (`f13246a4…`), no por GT-159.
- El foco queda en `BODY` tras «Abortar sesión»; comportamiento observado no atribuible al cambio (no toca foco) y sin impacto en acciones disponibles.

## 4. Reservas y no verificado

- **No verificado en navegador real:** recorrido completo 23/23 y estado `completed` en esta pasada (dirigida al P3 de aborto; la rama `completed` de la pista no cambia y está cubierta por `juego.test.ts` 41/41 y `npm test` 462/462); `skip_step` en navegador (el GT86 no tiene pasos opcionales; la rama queda intacta por lectura de código y pruebas existentes); rechazo real de `abort_session` en navegador (no alcanzable sin manipular el servidor/pack y no se manipuló).
- **No re-auditado:** GT-160 (otra auditoría en curso; aquí solo se comprobó que no interfiere, que el bundle coincide con el hash reportado y que las suites globales están verdes), lector de pantalla real, otros navegadores/GPU y el resto de reservas declaradas del pack GT86 (uso interno/simulación, `unit_profile.status: incomplete` con `FA20` inferido, limitación 6MT, plan de mantenimiento, re-verificación de OM18092S p. 394, fidelidad EPC de las cuatro piezas OEM, licencia de publicación del asset 2D).
- Queda sin verificación humana la aceptación visual del matiz «Sesión abortada.»/`info` frente a «Hecho.»/`ok`; en DOM se comprobó el texto y el atributo `data-kind`, sin captura de imagen.

## 5. Veredicto

**PASS** (0 P0 / 0 P1 / 0 P2 / 0 P3). El P3 cosmético de la reauditoría GT-158 queda cerrado: tras una acción aceptada y «Abortar sesión» desde ☰, `#juego-pista` muestra «Sesión abortada.» con `data-kind="info"` (no conserva «Hecho.»/`ok`), en `aborted` y también al abortar desde `ready`; «Abrir sesión nueva» devuelve el estado a `ready` con su pista propia. La corrección está confinada a `apps/desktop/public/app.js` (línea 1888), una prueba nueva en `apps/desktop/test/juego.test.ts` y la viñeta en `apps/desktop/README.md`; no altera `data-estado`, controles, foco, acciones disponibles, núcleo, visor ni packs. Evidencia reproducible: `npm run test:ui` 81/81, `node --test apps/desktop/test/juego.test.ts` 41/41, `npm test` 462/462, `npm run validate:packs` exit 0 (0/0; BRZ `37ce3352…2190`, GT86 `db9c7a3a…4a28`), `preview-out` 182 PNG / 45 595 979 B intacto y navegador real con consola en 0 errores / 0 avisos.
