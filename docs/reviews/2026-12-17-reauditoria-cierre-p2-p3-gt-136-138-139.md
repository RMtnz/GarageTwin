# Reauditoría de cierre QA · P2-01 / P3-01 / P3-02 (GT-136/138/139)

- **Fecha:** 2026-12-17 (CET)
- **Workspace auditado:** `C:\Users\usuario\GarageTwin` (sin Git; atribución por fechas de modificación)
- **Auditor:** Verificador de Seguridad y Calidad (`qa-safety-verifier`), independiente; no edita el entregable. Único archivo escrito: este informe.
- **Objeto:** correcciones de `workshop-ux-3d` sobre `apps/desktop/public/app.js` (17:51:05), `apps/desktop/test/juego.test.ts` (17:53:00) y `apps/desktop/README.md` (17:53:35), posteriores a las 17:46 del 2026-12-17.
- **Alcance:** solo los tres hallazgos abiertos en `docs/reviews/2026-12-17-reauditoria-gt-136-138-139.md` (P2-01, P3-01, P3-02) y posibles regresiones de la corrección. No se re-audita lo ya confirmado.

## 1. Comprobaciones realizadas

| # | Comprobación | Resultado |
|---|---|---|
| C1 | `npm test` completo ejecutado por este auditor | **CUMPLE** — 336 tests, 336 pass, 0 fail (12,6 s); +1 respecto al informe previo (335) |
| C2 | `npm run validate:packs` | **CUMPLE** — BRZ `37ce3352…190` y GT86 `db9c7a3a…a28`, ambos VÁLIDO, errores=0, avisos=0 |
| C3 | Alcance de la entrega (fechas) | **CUMPLE** — solo `app.js` (17:51), `juego.test.ts` (17:53), `README.md` (17:53); `index.html`/`juego.css` 17:28 sin tocar; `vehicle-packs/` (últ. 13:20:37), `packages/sim-core/` (08:00:33), `packages/pack-compiler/` (07:59:50) y `packages/viewer-3d/` (src máx. `bay.js` 17:34:07; `preview-out` 17:38:11) sin cambios posteriores a 17:46 |
| C4 | P2-01: la ayuda usa siempre el paso activo | **CUMPLE** — `renderJuegoAyuda()` usa `activeIndex()` (`app.js:3553,3564`); `juego-btn-avanzado` y `btn-volver-juego` reinician `app.selectedStepIndex = null`, `helpReturn` y `focusHelp` (`app.js:3961-3977`); `renderJuegoAyuda` solo se invoca desde `renderJuego()` en modo juego (`app.js:3852-3856`), la vista clásica no se ve afectada |
| C5 | P3-01: foco al abrir/cerrar la ayuda | **CUMPLE** — campos `focusHelp`/`helpReturn`/`returnFocus` (`app.js:113-115`); en `render()` se captura el destino de vuelta antes de reconstruir y tras `restoreFocus` se enfoca `#juego-ayuda-cerrar` si `focusHelp` y la ayuda están abiertas (`app.js:904-937`); «Ver fuente» fija `helpReturn={key:"juego:spec-ayuda"}` y `focusHelp=true` (`app.js:3087-3088`); «?» fija `helpReturn={id:"juego-btn-ayuda"}` y `focusHelp=true` (`app.js:3932-3944`); «Cerrar» devuelve el foco a `helpReturn` o a «?» (`app.js:3946-3951`); `resetJuego()` limpia los tres campos (`app.js:2894-2896`) |
| C6 | P3-02: firma del chip sin reconstrucción innecesaria | **CUMPLE** — `renderJuegoSpec` calcula firma (`"oculto"` / `"unverified"` / JSON de vista con title, valor, detalle, tolerancia) y si coincide con `data-firma` no vacía ni reconstruye; solo re-registra el botón en `focusTargets` (`app.js:3025-3064`). Si cambia (paso, spec, estado, tolerancia) reconstruye y actualiza `data-firma`, `hidden`, `data-kind` y `title` |
| C7 | Chip no queda obsoleto | **CUMPLE** — al salir del paso de apriete la firma pasa a `"oculto"` y se oculta/limpia; al entrar en otro paso de apriete la firma cambia (label/valor/fuente distintos, probado 42→45 N*m) y se reconstruye. Al pasar la sesión a `completed`/`aborted`, `active=false` → `"oculto"` |
| C8 | Foco al cerrar con el chip reconstruido o no | **CUMPLE** — con firma sin cambios, el botón conserva su nodo y se re-registra bajo `juego:spec-ayuda` (`app.js:3051-3058`); con cambio de firma se crea un botón nuevo que también se registra bajo la misma clave (`app.js:3076`, `:3092`); `restoreFocus` lo resuelve por clave (`app.js:183-195`) |
| C9 | Sin literales de par inventados | **CUMPLE** — búsqueda `\b(42|45|14)\b\s*N|N[·*]m|newton` en `apps/desktop/public/app.js`: 0 coincidencias; el valor/unidad salen de `spec.value`/`spec.unit`; los «42/45 N*m» aparecen solo en pruebas y README |
| C10 | Sin estado sucio entre pruebas por `data-firma` | **CUMPLE** — `resetDom()` borra `attributes` de cada elemento estático (`juego.test.ts:206`); en el primer render de cada instancia la firma difiere de `null` y `renderJuegoSpec` reconstruye y pone `__gtSpecBtn = null` antes de crear el botón |
| C11 | Prueba nueva | **CUMPLE** — 13 `test(` en `juego.test.ts`; la prueba final cubre foco al abrir «Ver fuente» y «?», retorno del foco, flujo «Avanzado»→selección clásica→vuelta→«Ver fuente» con ficha/fuente del paso activo (Paso 7 de 23, `RM2098-ES`/`S-020`) y no del seleccionado, y estabilidad/renovación del nodo del chip (P3-02) |
| C12 | README coherente | **CUMPLE** — `apps/desktop/README.md:231` describe firma, foco y P2-01; `:289` «13 pruebas» y `:302` punto 13 concuerdan con la prueba real |

## 2. Hallazgos

Ningún P0, P1 ni P2 abierto.

- **O-01 (P3, observación, fuera del alcance de la corrección):** `juego-btn-avanzado` (`app.js:3961-3969`) no pone `app.juego.helpOpen = false`. Si la ayuda estuviera abierta y se pudiera pulsar ☰ → «Avanzado», al volver con «Volver al modo juego» el panel de ayuda se reabriría. La prueba solo cubre la vuelta con la ayuda cerrada y la observación surge por lectura estática (no reproducida en navegador; el panel lateral puede tapar el HUD en pantallas estrechas). No afecta a P2-01/P3-01/P3-02 ni a seguridad. Condición que lo dispara: ayuda abierta + clic en «Avanzado» + «Volver al modo juego». Impacto: cosmético (panel reabierto).
- **O-02 (P3, informativo):** el foco entra en `#juego-ayuda-cerrar` (botón «Cerrar», `index.html:281`), no en el contenedor del diálogo; no hay trampa de foco ni cierre con Esc en el diálogo. No forma parte de los hallazgos previos y no se ha valorado en navegador real.

## 3. Veredicto

**PASS** — P2-01, P3-01 y P3-02 quedan corregidos con evidencia en código y prueba automatizada; la suite completa (336/336) y la validación de packs pasan; no se observan regresiones ni cambios fuera de `apps/desktop/`. Queda una observación P3 (O-01) que no bloquea.

## 4. Lo que no se ha verificado

- Navegador real: entrada/retorno real de foco en `#juego-ayuda-cerrar` y en el botón «Ver fuente» tras reconstrucción, y comportamiento del panel lateral con `position: absolute` sobre el HUD en distintos anchos (relevante para O-01).
- Lector de pantalla real: que el chip no se re-anuncie y que el diálogo se anuncie al recibir el foco (solo DOM mínimo en Node).
- Fps en GPU integrada (no afectado por esta corrección).
- Al no haber Git, la ausencia de otros cambios ajenos se sostiene solo por fechas de modificación.
