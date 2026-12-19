# Reauditoría dirigida GT-157 · Vista única de modo juego 3D y ocultamiento del BRZ en la app

- **Fecha:** 2026-12-18, ~22:00–22:20 CET (revisión independiente del Verificador de Seguridad y Calidad).
- **Entregable auditado:** cambios de GT-157 en `apps/desktop/` (vista única de juego y ocultamiento del BRZ solo en la app) más absorción de los dos arreglos de GT-156 (P3-01 CSS ≤480×420 y P3-02 estado tras «Ver modelo técnico»). La auditoría de GT-156 se canceló; este informe cubre esos dos puntos en navegador real.
- **Entorno observado:** servidor local ya reiniciado por Mavis en `http://127.0.0.1:4173` (no se detuvo ni reinició); bundle servido `51F24B10…9B615`, 594 669 bytes. Node 26, PowerShell 7, Playwright MCP (Chromium headless). Sin Git en el workspace.

## 1. Alcance y método

- Revisión de solo lectura: lectura de `AGENTS.md`, `docs/07-calidad-seguridad-legal.md` y `apps/desktop/`; sin editar el entregable. El único archivo creado en el workspace es este informe.
- Evidencia en tres planos: (1) código y recursos servidos (HTML/JS/CSS, hashes SHA-256); (2) API HTTP real en 4173 con `curl.exe`; (3) navegador real con Playwright MCP a 1280×720, 640×360, 481×360, 480×360, 400×360, 375×667, 320×360 y 240×320, con clics reales y `elementFromPoint`. Capturas solo fuera del workspace: `C:/Users/usuario/gt-qa-157-*.png` (11 archivos).
- Pruebas ejecutadas: `node --test "apps/desktop/test/*.test.ts"` → 76/76 (api 28, server 3, juego 36, ui-smoke 6, viewer-2d 3); `npm test` → 418/418; `npm run validate:packs` → exit 0 (BRZ `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`, GT86 `db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28`, 0 errores / 0 avisos).

## 2. Comprobaciones realizadas y evidencia

### 2.1 Vista única (HTML servido y DOM real)

- `apps/desktop/public/index.html:17` declara `#juego` como raíz visible; `:20` sitúa `#viewer3d-card` dentro de `#juego`; `:74-85` contiene el menú ☰; `:118-119` el pie de seguridad; `:123` el panel `#juego-info`. No existen `app-header`, `zona-trabajo`, `zona-visor`, `zona-pasos`, `btn-volver-juego`, `juego-btn-avanzado` ni `pack-select` clásico: `grep` en `apps/desktop/public/` da 0 coincidencias salvo `juego-pack-select` (selector del menú ☰), que no es el clásico.
- Recursos servidos con SHA-256 idéntico al repositorio: `/` 9 358 B `9705f834e0972bec92dc18525c5fbfd7c4a7d8f2cb5e7733613ed8363dc6a821`; `/app.js` 142 175 B `783d8a55e68b82aeaaa8a637ff683c7f15940cce524ccb26ddef02d3eddd28fb`; `/juego.css` 28 160 B `0f7c686edf4c0ef4dbd79a851b74c1aacf1549161ddd7aeb9a1a0cab2b42cc21`; `/styles.css` 10 011 B `9938b2dd78a359543152094761ea0a19f52b56a2f5066a15e013da9c1619f982`; `/viewer3d/viewer-3d.bundle.js` 594 669 B `51f24b1036e94c7423f40a1fc84429e78505c7c3639293d7ea7ab07c8689b615`.
- Cruce automático de los 47 ids/selectores usados en `app.js` (`byId`, `getElementById`, `querySelector("#…")`) contra los 62 `id` de `index.html`: 0 referencias huérfanas. `grep` de tokens clásicos en `app.js`: 0 apariciones de `app-header`, `zona-trabajo`, `zona-visor`, `zona-pasos`, `btn-volver-juego`, `juego-btn-avanzado`, `btn-viewer3d-tecnico`, `form-accion`, `vista === "clasico"` o `clasico`.
- Navegador a 1280×720, `http://127.0.0.1:4173/`: `body[data-modo="juego"]`; `#juego.hidden=false`; `#viewer3d-card.hidden=false`; estado `in_progress`; canvas 1280×720 (backing y CSS); `#viewer3d-status` = «Modelo fiel: 65 mallas, 1152374 triángulos.»; `#juego-pack-select` con una sola opción `toyota-gt86-zn6`; `document.body.innerText` sin `/subaru|brz/i` ni «Avanzado»; 0 errores y 0 avisos de consola en la carga inicial.
- Pie «Uso formativo · no sustituye al manual oficial · ver avisos» visible (`#juego-btn-info-inline`) y sin desbordamiento (`scrollWidth = innerWidth`, `scrollHeight = innerHeight`) en los 8 tamaños medidos.

### 2.2 Menú ☰ e «Información y avisos»

- Controles observados en `#juego-menu` a 1280×720: selector `#juego-pack-select` (solo `toyota-gt86-zn6 · validated`), Información y avisos, Comprobar replay, Exportar informe (Markdown), Exportar checklist (JSON), Abrir sesión nueva, Abortar sesión, Ver modelo técnico (respaldo), Ver esquema 2D (respaldo), Volver al modelo fiel. Sin ítem «Avanzado». El menú abre con `aria-expanded="true"` y 523 px de alto (sin scroll interno a 1280×720); Escape lo cierra, deja `aria-expanded="false"` y devuelve el foco a `#juego-btn-menu`.
- «Información y avisos» (`#juego-btn-info` → `#juego-info`): encabezados Pack y sesión, Aviso persistente del pack, Aproximaciones de identificación (Aprox.), Especificaciones y fuentes, Modelo 3D y licencias, Controles de cámara, Uso y límites. El texto normalizado del aviso persistente de `GET /api/pack` está contenido íntegro en el panel (5 003 caracteres normalizados); se muestran `pack_hash` `db9c7a3a…4a28`, las 20 fuentes del catálogo, atribución CC BY 4.0 con enlaces, 4 aproximaciones con chip «Aprox.» y la cautela «No usar en el taller real». Cerrar con `#juego-info-cerrar` no cambia el paso (sigue Paso 2/23).
- Replay desde el menú: pista «Replay correcto: reproduce el mismo estado.», estado `in_progress` y Paso 2/23.
- «Abrir sesión nueva»: estado `ready`, pill «Sin empezar», título «Listo para empezar», única acción «Empezar».

### 2.3 Recorrido del modo juego

- Empezar → Paso 1/23 «Prepara el vehículo»; 6 condiciones `#juego-panel-paso button.juego-cond` (Freno de mano puesto, Palanca en P, Motor apagado, Superficie llana y firme, Calzos colocados, Vehículo sin carga); `#juego-btn-comprobar` presente y habilitado.
- Clic real de las 6 condiciones (`aria-pressed="true"` en las 6) y clic real en Comprobar → Paso 2/23 «Coloca gato y soportes», pista «Hecho.», 4 nodos `.gtv3d-hotspot` (2 visibles: `apoyo_del_der` y `apoyo_tras_der`; los dos izquierdos quedan fuera del encuadre con rect 0×0), cada visible con `.gtv3d-hotspot-dot`.
- Clic real de ratón en `apoyo_tras_der` a 480×360 → Paso 3/23 «Quita la tapa de llenado», pista «Hecho.», estado `in_progress`.
- Respaldos en la vista única a 480×360 y texto exacto de `#viewer3d-status`:
  - técnico desde 3D fiel → «Modelo técnico (fallback): ilustrativo y sin escala. El modelo fiel sigue disponible.»; hint «Modelo técnico de respaldo: el panel inferior ofrece la acción del paso.»; 0 hotspots visibles; canvas único con aria-label de modelo esquemático.
  - fiel desde técnico → «Modo 3d (inicial). Ilustrativo, sin escala.»; 1 hotspot visible; aria-label de modelo fiel de terceros.
  - 2D → «Modo 2d (usuario). Ilustrativo, sin escala.»; hint «Esquema 2D de respaldo: usa el botón de acción del panel inferior.»; 0 hotspots.
  - técnico desde 2D → «Modelo técnico (fallback): ilustrativo y sin escala. El modelo fiel sigue disponible.» (P3-02 de GT-156 confirmado en navegador).
  - fiel desde 2D/técnico → «Modo 3d (modelo_fiel). Ilustrativo, sin escala.»; hotspot visible de nuevo.

### 2.4 Tamaños y hotspots del paso 2 (navegador real, `elementFromPoint` en el centro del hotspot)

| Ventana | Panel `.juego-panel` (l–r, t–b) | `apoyo_tras_der` centro → hit | `apoyo_del_der` centro → hit | Solape panel/hotspot | Pie visible | Sin scroll |
|---|---|---|---|---|---|---|
| 1280×720 | 12–492, 518–609 | 625,376 → `.gtv3d-hotspot-dot` ✓ | 707,473 → `.gtv3d-hotspot-dot` ✓ | no | sí | 1280×720 |
| 640×360 | 8–290, 146–251 | 312,192 → `.gtv3d-hotspot-dot` ✓ | 353,240 → `.gtv3d-hotspot-dot` ✓ | no | sí | 640×360 |
| 481×360 | 8–220, 107–251 | 234,191 → `.gtv3d-hotspot-dot` ✓ | 268,231 → `.gtv3d-hotspot-dot` ✓ | no (borde panel = borde izq. hotspot = 220; centro libre) | sí | 481×360 |
| 480×360 | 8–181, 155–251 | 234,191 → `.gtv3d-hotspot-dot` ✓ | 267,231 → `.gtv3d-hotspot-dot` ✓ | no | sí | 480×360 |
| 400×360 | 8–152, 155–251 | 195,191 → `.gtv3d-hotspot-dot` ✓ | 222,223 → `.gtv3d-hotspot-dot` ✓ | no | sí | 400×360 |
| 375×667 | 8–367, 450–558 | 182,344 → `.gtv3d-hotspot-dot` ✓ | 207,373 → `.gtv3d-hotspot-dot` ✓ | no | sí | 375×667 |
| 320×360 | 8–123, 155–238 | 156,190 → `.gtv3d-hotspot-dot` ✓ | 177,215 → `.gtv3d-hotspot-dot` ✓ | no | sí | 320×360 |
| 240×320 | 8–94, 155–198 | 117,170 → `.gtv3d-hotspot-dot` ✓ | 133,188 → `.gtv3d-hotspot-dot` ✓ | no | sí | 240×320 |

En los 8 tamaños los dos hotspots visibles devuelven `elementFromPoint` dentro del propio hotspot (`.gtv3d-hotspot-dot`, `hitInside=true`), no hay solape con `.juego-panel`, el pie de seguridad queda dentro del viewport y no aparece scroll global.

### 2.5 Ocultamiento del BRZ en la app

- `GET /api/packs`: 200 con 1 pack, `toyota-gt86-zn6`, `is_default: true`, `status: validated`, `schema_version: 0.2`, `pack_hash` `db9c7a3a…4a28`, procedimiento `maint.oil_and_filter` de 23 pasos y 0 opcionales, manifiesto `executable: true`. `GET /api/health`: 200 `{"ok":true,"app":"garage-twin-desktop","packs":1}`.
- `GET /api/pack?pack_id=subaru-brz-zc6-2020` → 404 `pack_not_found` («pack desconocido»).
- `GET /api/asset?pack_id=subaru-brz-zc6-2020&asset=assets/lubrication-2d.svg` → 404 `pack_not_found` («pack desconocido o sin directorio de assets»).
- `POST /api/session` con `pack_id=subaru-brz-zc6-2020` → 404 `pack_not_found` («pack desconocido: subaru-brz-zc6-2020»), sin `session_id`.
- `GET /api/pack` sin `pack_id` → 200, `pack_id: toyota-gt86-zn6`, hash GT86.
- `GET /assets/models/mpgs/../../vehicle-packs/subaru-brz-zc6-2020/pack.yaml` → 404 `not_found` (sin traversal).
- Código: `DEFAULT_PACK_ID` en `apps/desktop/src/api.ts:28`; `HIDDEN_PACK_IDS` en `:32`; exclusión de directorios ocultos en `loadPacksFromWorkspace` (`:119`, `:133`); filtro defensivo `visiblePacks` en `createApi` (`:393-395`); `pack_not_found` en `/api/pack` (`:517-518`), `/api/asset` (`:523-525`) y `POST /api/session` (`:550-552`); health y packs (`:509`, `:513`).
- Navegador: `http://127.0.0.1:4173/?pack=subaru-brz-zc6-2020` → `body[data-modo="juego"]`, estado `in_progress`, Paso 3/23 (sesión GT86 restaurada), `#viewer3d-status` «Modelo fiel: 65 mallas, 1152374 triángulos.», selector con una sola opción `toyota-gt86-zn6`, HUD «Toyota GT86», `document.body.innerText` sin `/subaru|brz/i` ni «Avanzado», ninguna petición de red con subaru/brz y ninguna respuesta 4xx/5xx de API. La URL conserva el query `?pack=…` escrito por quien navega, pero la app no pide ni monta nada del pack oculto; `localStorage` (`garagetwin.sesion.v1`) guarda `pack_id: toyota-gt86-zn6`.
- `grep` en `apps/desktop/public/`: 0 coincidencias de `subaru|brz`. Solo se nombra en `apps/desktop/src/api.ts:32`, pruebas y README.
- Archivos de packs intactos: `vehicle-packs/subaru-brz-zc6-2020/` 12 archivos / 377 375 bytes; `vehicle-packs/toyota-gt86-zn6/` 15 archivos / 320 069 bytes. `npm run validate:packs`: BRZ VÁLIDO, 24 pasos, 0 errores / 0 avisos, `37ce3352…2190`; GT86 VÁLIDO, 23 pasos, 4 aproximaciones de identificación, 0 errores / 0 avisos, `db9c7a3a…4a28`; exit 0.

### 2.6 Pruebas y revisión de su calidad

- Recuentos por archivo: `api.test.ts` 28/28, `server.test.ts` 3/3, `juego.test.ts` 36/36, `ui-smoke.test.ts` 6/6, `viewer-2d.test.ts` 3/3 → escritorio 76/76; `npm test` 418/418; `validate:packs` 0/0.
- No son tautológicas: `api.test.ts:120-200` ejercita el handler real, exige 404/`packs:1` y prueba defensa en profundidad pasando un `PackEntry` falso con id oculto (`guarded`, `:183-190`); `api.test.ts:568-605` comprueba el HTML/JS/CSS servido, la ausencia de ids clásicos y de `subaru|brz`; `server.test.ts:76-160` levanta el servidor HTTP real y verifica cabeceras de seguridad, 1 pack, 404 de catálogo/sesión/asset, 413 y 403 por Host; `juego.test.ts:2704-2779` carga `app.js` real con DOM mínimo y API real y cubre arranque por defecto, `?pack=` oculto sin peticiones al pack y modo consulta fail-closed; `ui-smoke.test.ts` cubre arranque, menú/Información, sesión guiada, consulta y menú ☰ (replay, exportar, sesión nueva).
- Cobertura de GT-156 en pruebas: `juego.test.ts:1694-1739` (consulta ≤480×420 con bordes 480/400/375/320/240 y exclusión de 375×667, 640×720 y 1280×720) y `juego.test.ts:1741-1780` (técnico desde 3D y desde 2D, fiel y 2D con estado).

### 2.7 Integridad, confinamiento y limpieza

- Archivos modificados después de las 21:40 CET (excluyendo `preview-out/` y `biblioteca-privada/`): solo `apps/desktop/README.md` (21:58:58), `test/ui-smoke.test.ts`, `test/juego.test.ts`, `test/server.test.ts`, `test/api.test.ts`, `public/juego.css`, `public/styles.css`, `src/api.ts`, `public/app.js` y `public/index.html` (21:40:42). Último cambio ajeno: docs a las 21:16:04, anterior al entregable. Sin Git, la evidencia es mtime + hashes.
- LF y UTF-8 sin BOM en los 13 archivos revisados de `apps/desktop/` (todos `bom=False`, `crlf=0`): `index.html` 142 LF, `app.js` 3 071, `styles.css` 257, `juego.css` 1 039, `api.ts` 798, `report-export.ts` 695, `server.ts` 155, `api.test.ts` 988, `server.test.ts` 214, `juego.test.ts` 2 779, `ui-smoke.test.ts` 678, `viewer-2d.test.ts` 351, `README.md` 350.
- `packages/viewer-3d/demo/viewer-3d.bundle.js`: 594 669 bytes, SHA-256 `51f24b1036e94c7423f40a1fc84429e78505c7c3639293d7ea7ab07c8689b615`, mtime 20:38:55, anterior al entregable; el servido por HTTP es idéntico.
- `packages/viewer-3d/preview-out`: 182 PNG recursivos (subcarpetas fiel, final, juego, piezas, taller), 45 595 979 bytes; PNG más reciente 20:50:18, anterior al entregable. El hash agregado declarado `c328c3c8b255139ceafb4ae161418d575d0dd1824849ab257d88fea0b774b387` no consta en docs y no se ha podido reproducir (ver §4).
- Informes QA previos intactos: `2026-12-18-verificacion-independiente-navegador-playwright.md` 86 891 B `a54c883e…62d6`; `2026-12-18-reauditoria-gt155-p3-presentacion.md` 35 326 B `6bfbf8ee…4d36`; `2026-12-18-reauditoria-cierre-v08-nucleo-taller-e9-perks.md` 34 181 B `33fd8b51…e472`; `2026-12-18-reauditoria-vano-fotos-gt151.md` 39 983 B `8170f9be…50a3`. Ninguno modificado después de las 21:14:57.
- Sin capturas nuevas ni fotos privadas en el workspace; las de `visual/` son previas (más reciente 2026-12-18 07:28:50). Sin archivos temporales sueltos en la raíz ni en `apps/desktop/`. Capturas de esta auditoría en `C:/Users/usuario/gt-qa-157-*.png` (11 archivos); descargas para hash en `%TEMP%/gt-qa-157/`, fuera del workspace.
- Cabeceras del servidor: `x-content-type-options: nosniff`, `referrer-policy: no-referrer`, `x-frame-options: DENY`, CSP `default-src 'self' … frame-ancestors 'none'`, sin CORS.

### 2.8 Seguridad y legal

- Aviso persistente íntegro y accesible en modo juego (Información y avisos y pie de seguridad clicable); fuentes y `pack_hash` visibles; aproximaciones «Aprox.» con cautela de taller real cuando hay sesión activa. Ningún dato de dominio nuevo en la UI: los valores salen de `/api/pack` y del estado de sesión; `packages/` no se tocó (mtime anterior al entregable).
- Fail-closed del modo consulta comprobado por pruebas: con el pack GT86 clonado a `draft`/no ejecutable y con 409 en `POST /api/session`, `#juego` sigue siendo la única vista, pill «Modo consulta», título «Sesión no disponible», motivo real, sin controles de paso, `#juego-btn-nueva`/`#juego-btn-abortar`/`#juego-btn-replay` deshabilitados, y el visor no declara ningún hotspot disponible/activo/completado ni `supported: true` (`ui-smoke.test.ts` caso consulta; `juego.test.ts` caso consulta).
- Sin red externa ni CDN en la UI; el modelo fiel GLB se sirve en local con atribución CC BY 4.0.

## 3. Hallazgos

P0: ninguno. P1: ninguno. P2: ninguno.

### P3-01 · Cabecera y sección de modo juego del README de escritorio desactualizadas
- **Condición que lo dispara:** leer `apps/desktop/README.md:4` («Estado: sesión guiada local … pack `subaru-brz-zc6-2020` …») o `:226` («El pack BRZ … y la vista clásica no cambian. El botón `☰ → Avanzado` devuelve la vista clásica…»).
- **Impacto observado:** documentación de mantenimiento que contradice el comportamiento real (BRZ oculto; «Avanzado» eliminado). La viñeta GT-157 en `:348` sí describe el estado real. No afecta a la app ni a la seguridad; es documentación. La cabecera y la sección son preexistentes y el entregable añadió la viñeta sin actualizarlas.
- **Evidencia:** `apps/desktop/README.md:4`, `:226`, `:348`.

### P3-02 · Tras «Abortar sesión», el HUD conserva pill y título del paso anterior
- **Condición que lo dispara:** en Paso 3/23, menú ☰ → «Abortar sesión».
- **Impacto observado:** `#juego[data-estado="aborted"]`, botón «Abrir sesión nueva» presentado (`#juego-btn-reiniciar`) y pista «Sesión abortada.», pero `#juego-paso-pill` sigue «Paso 3/23» y `#juego-titulo` «Quita la tapa de llenado»: `renderJuego` resuelve el paso activo antes que la rama `aborted` (`app.js:2614` precede a `:2619-2620`). No hay controles de paso y `juego-btn-abortar` queda deshabilitado (`app.js:2804`), por lo que no es peligroso; es una inconsistencia de presentación. La lógica de `renderJuego` es la del modo juego previo; no atribuible a la retirada de la vista clásica (sin Git no hay diff).
- **Evidencia:** observación en navegador; `apps/desktop/public/app.js:1838`, `:2548`, `:2614`, `:2619-2620`, `:2804`.

### P3-03 · 404 de `/favicon.ico` en la consola del navegador
- **Condición que lo dispara:** abrir o recargar la app (también con `?pack=…`).
- **Impacto observado:** Chromium registra 1 error de consola: «Failed to load resource: the server responded with a status of 404 (Not Found) … http://127.0.0.1:4173/favicon.ico». No hay `<link rel="icon">` en `index.html` ni ruta de favicon en el servidor; es ruido de consola sin efecto funcional. Preexistente y ajeno a GT-157 (`server.ts` no se modificó en el entregable).
- **Evidencia:** `apps/desktop/public/index.html` (sin favicon), `apps/desktop/server.ts` (sin ruta), consola de Playwright.

### P3-04 · En modo consulta, «Información y avisos» no lista aproximaciones ni specs del catálogo
- **Condición que lo dispara:** pack visible no ejecutable (modo consulta, `app.state === null`) y abrir Información y avisos.
- **Impacto observado:** `app.js:2381` condiciona `approximateItems()` a `st !== null` y `:2388` toma las specs solo del plan de sesión; en consulta solo se muestran aviso persistente, atribución, cámara y límites. Es comportamiento previo del modo juego; el pack GT86 real es ejecutable y en sesión activa sí se listan las 4 aproximaciones «Aprox.» y las fuentes. Se registra como P3 no bloqueante para decidir si en consulta deben mostrarse también los datos del catálogo.
- **Evidencia:** `apps/desktop/public/app.js:289`, `:2381`, `:2388`; `apps/desktop/test/ui-smoke.test.ts` (caso consulta: solo verifica aviso y límites).

## 4. Absorción de GT-156

- **P3-01 (borde ≤480×420):** consulta CSS en `apps/desktop/public/juego.css:809-811` (`@media (max-height: 420px) and (max-width: 480px)` con `.juego-panel` a `min(180px, 36vw)`), declarada tras la de 481–720 (`:799-801`). Verificado en navegador real: a 480×360 el panel ocupa x 8–181 y los hotspots `apoyo_tras_der` (x 220–248) y `apoyo_del_der` (x 253–281) son clicables; a 400×360 panel 8–152 y hotspots en 181–209 y 208–236; a 320×360 panel 8–123; a 240×320 panel 8–94; 375×667 queda fuera por alto. Todos con hit real en `.gtv3d-hotspot-dot` y sin solape.
- **P3-02 (estado tras «Ver modelo técnico»):** `mostrarModeloTecnico()` en `apps/desktop/public/app.js:2901-2909`, usado en `:3050-3054`; en navegador, técnico desde 3D y desde 2D dejan `#viewer3d-status` en «Modelo técnico (fallback): ilustrativo y sin escala. El modelo fiel sigue disponible.»; «Volver al modelo fiel» (`:3056-3061`) deja «Modo 3d (modelo_fiel). Ilustrativo, sin escala.» desde 2D y «Modo 3d (inicial). Ilustrativo, sin escala.» desde técnico; «Ver esquema 2D» (`:3063-3068`) deja «Modo 2d (usuario). Ilustrativo, sin escala.».

## 5. Reservas y no verificado

- **Hash agregado de `preview-out`** `c328c3c8…387`: no consta el algoritmo en docs y no se reproduce con las convenciones probadas (sha256 de hashes concatenados, `ruta:hash`, `hash  ruta`, concatenación de bytes, con y sin separador). No verificado en este entorno. Sí verificado el recuento (182 PNG), los bytes (45 595 979) y el mtime máximo (20:50:18, anterior al entregable).
- **Exportaciones Markdown/JSON en navegador real:** no se pulsaron los botones de descarga para no generar descargas; los ítems del menú están presentes y las pruebas automatizadas (API + DOM simulado) cubren el blob, el enlace y el contenido determinista.
- **Recorrido 23/23 en navegador real:** no repetido en esta pasada dirigida; se recorrió hasta Paso 3/23 con clics reales (condiciones, Comprobar y apoyo). `juego.test.ts` 36/36 cubre el recorrido completo 23/23 en DOM simulado con API real; QA ya verificó 23/23 en navegador real sobre el bundle/UX previo (sin cambios en `viewer-3d`).
- **Modo consulta en navegador real:** no probado con un pack real no ejecutable (el GT86 real es ejecutable y no se manipuló el pack); cubierto por pruebas automatizadas (`ui-smoke.test.ts`, `juego.test.ts`).
- **No re-auditado:** lector de pantalla real, GPU integrada y otros navegadores. Siguen vigentes las reservas declaradas del pack GT86: uso interno/simulación y no guía de taller real; `unit_profile.status: incomplete` con `FA20` inferido y confirmación en placa pendiente; limitación 6MT; plan de mantenimiento/recordatorio; re-verificación de OM18092S p. 394 con PDF; fidelidad EPC de las cuatro piezas OEM; licencia de publicación del asset 2D.

## 6. Veredicto

**PASS** (0 P0 / 0 P1 / 0 P2; 4 P3 no bloqueantes). La vista única de modo juego 3D y el ocultamiento del BRZ solo en la app cumplen el alcance verificado en código, API real y navegador real; los dos arreglos de GT-156 quedan confirmados en navegador. Archivos de ambos packs, bundle, previews, informes QA previos y ámbitos ajenos a `apps/desktop/` están intactos. Los P3 no bloquean la aceptación y el único punto no reproducible (hash agregado de `preview-out`) no afecta al entregable.
