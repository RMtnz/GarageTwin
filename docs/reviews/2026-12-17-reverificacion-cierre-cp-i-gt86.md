# Re-verificación limitada de QA · pasada editorial CP-I del pack GT86 (ZN6) · 2026-12-17

- **Autor:** Verificador de Seguridad y Calidad (`qa-safety-verifier`), auditoría independiente; no edita el entregable.
- **Fecha:** 2026-12-17.
- **Objeto auditado:** la pasada editorial **CP-I** ejecutada por el Archivista sobre `vehicle-packs/toyota-gt86-zn6/` —condición de cierre que fijó la verificación de cierre de la promoción— y, de forma limitada, la ausencia de regresión en el pack promovido.
- **Informes previos de referencia:** `docs/reviews/2026-12-17-verificacion-cierre-promocion-gt86.md` (SHA-256 `9cccafc0fd378b0224659114eb6c73508618892edfb79fefcab1c2641c9d44e0`; PASS técnico y de seguridad, **PARTIAL** documental por P2-N2, P3-N5 y P3-N6; condición CP-I) y `docs/reviews/2026-12-17-veredicto-separado-validated-gt86.md` (SHA-256 `b8cf93d38f8d1294bfea54a96a5e679eb9589f000c27dbd60198e38d477ead4b`; FAVORABLE CONDICIONADO con CP-A…CP-H).
- **Estado del pack auditado (reproducido, no declarado):** `pack_hash db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28` · `status: validated` · entrada `maint.oil_and_filter` `validated` / `executable: true` / `blocked_by: []` · 20 fuentes · 25 specs (19 `verified`, 5 `unverified`, 0 `quarantine`, 1 `deprecated`) · 27 estados (1 protegido, 7 auxiliares, 19 de progreso; ninguno con `initial: true`) · 9 partes · 11 herramientas · 3 consumibles · 1 procedimiento de 23 pasos (ninguno opcional) · 1 asset 2D · 4 aproximaciones de identificación · `unit_profile.status: incomplete` con los cuatro campos críticos poblados · compilador **0 errores y 0 avisos**.
- **Aislamiento (reproducido):** pack `subaru-brz-zc6-2020` `pack_hash 37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`, `validated`, 24 pasos, 0 errores / 0 avisos, idéntico en dos compilaciones y sin cambios antes y después de esta auditoría.
- **Fuera de ámbito:** no se modifica ningún archivo del entregable; no se re-verifica el PDF de OM18092S (no está en el workspace); no se audita el contenido de NCF, EWD, BRM, SDS ni de los boletines; **no se ha abierto navegador**; no se re-audita el dominio del procedimiento (ya auditado en el cierre: los archivos de dominio son byte a byte los de entonces, §3.1).
- **Único archivo escrito en el workspace:** este informe. Temporales de verificación fuera del workspace: `C:/Users/usuario/AppData/Local/Temp/gt86-cpi-20261217/` (`probe.mjs`, `probe2.mjs`) y reutilización de `C:/Users/usuario/AppData/Local/Temp/gt86-cierre-20261217/probe.mjs` (sondas en memoria, sin escritura en el pack; hashes de los 15 archivos del pack comprobados idénticos antes y después, §2.7).

## 1. Método y entorno

- **Entorno:** Windows, PowerShell 7, Node ≥ 26 (`node:test` + type stripping), sin `node_modules`, sin Git, sin red.
- **Comandos ejecutados por esta auditoría:** `npm run validate:packs` (exit 0, al inicio y al cierre); `npm test`; `npm run test:ui`; dos compilaciones `--json` independientes de cada pack; inventario de hashes, BOM y EOL de los 15 archivos del pack (al inicio y al cierre); barridos de términos obsoletos y de términos del BRZ sobre el pack; escaneo de privacidad con `findVinLikeTokens` del propio compilador.
- **Sondas en memoria (sin escribir en el pack):** compilación del pack real desde disco y desde memoria; sesión completa de `maint.oil_and_filter` con la API pública de `sim-core`; seis pruebas negativas fail-closed; reconstrucción byte a byte del `pack.yaml` anterior a CP-I; tres variantes de sensibilidad del `pack_hash` (guía narrativa sustituida, cuerpo del README sustituido, comentario de `pack.yaml` retirado); prueba de dependencia del digest de replay respecto del aviso persistente.
- **Lecturas del entregable:** `README.md` (cabecera, aviso persistente, tabla de archivos y §§ de pendientes, elevación, gates y validación), `pack.yaml` (cabecera, `procedures`, `diagnostics`, bloque `quality`), `procedures/cambio-aceite-y-filtro.md` (cabecera, bloques de estado y checklist final), `procedures/cambio-aceite-y-filtro.yaml` (avisos obligatorios), `vehicle.yaml`, `sources.yaml`, `tools/tools.yaml` y `assets/licenses.yaml` (coincidencias de barrido).

## 2. Estado reproducido

| # | Comprobación | Evidencia | Resultado |
|---|---|---|---|
| 2.1 | Validación de ambos packs | `npm run validate:packs` → exit 0; BRZ `37ce3352…` VÁLIDO 0/0; GT86 `db9c7a3a…` VÁLIDO, **0 errores y 0 avisos**, 4 aproximaciones declaradas | Reproducido |
| 2.2 | Suite completa | `npm test` → `tests 293 · pass 293 · fail 0` (6 975 ms) | Reproducido (293) |
| 2.3 | Suite de UI | `npm run test:ui` → `tests 51 · pass 51 · fail 0` (5 969 ms) — **ejecutada por esta auditoría**, no declarada | Reproducido (51) |
| 2.4 | Determinismo del `pack_hash` | dos compilaciones `--json` por pack: GT86 `db9c7a3a…` idéntico; BRZ `37ce3352…` idéntico; la compilación desde memoria coincide con la de disco; hashes idénticos al inicio y al final de la auditoría | Reproducido |
| 2.5 | Recuentos | 25 specs (19/5/0/1), 27 estados, 9 partes, 11 herramientas, 3 consumibles, 23 pasos (**0 opcionales**), 1 asset, 4 aproximaciones, 10 `final_checks` (7 de estado + 3 `safety_gate`, incluido el gate de suelo) | Coincide con lo anunciado |
| 2.6 | Hashes, BOM y EOL del pack | 15 archivos: **sin BOM** y **EOL LF** en todos (`crlf = 0`); inventario repetido tras las sondas sin variación | Conforme |
| 2.7 | Privacidad | `findVinLikeTokens` sobre los 15 archivos: **0 coincidencias**; el compilador no emite `E-PRIVACY` | Conforme |
| 2.8 | Datos ajenos (BRZ) | barrido `BRZ|Subaru|XF8S|ZC6|37ce3352`: 40 coincidencias en 22 líneas de 6 archivos (`vehicle.yaml`, `sources.yaml`, `README.md`, `procedures/…yaml`, `procedures/…md`, `assets/licenses.yaml`), **revisadas una a una**: todas son referencias explícitamente no aplicables (S-011, pista RM2760U/XF8S descartada) o de trazabilidad (P3-13, `37ce3352…` del BRZ intacto, patrón S-017); ningún dato del BRZ se usa en specs, pasos ni catálogo | Conforme |
| 2.9 | Aviso persistente | §5 | Conforme |
| 2.10 | Sesión completa y fail-closed | §4.2 y §4.3 | Reproducido |

## 3. Verificación de la pasada CP-I

### 3.1 Alcance real de la pasada (solo textos) — verificado byte a byte

| Archivo | Hash en el cierre CP-H | Hash actual | Veredicto |
|---|---|---|---|
| `pack.yaml` | `10acc18d…` (15 841 B) | `b8c98e44161affd192516c895f23d26057fcc8f8a9918b73bce98ac9516d7b00` (16 251 B) | **Cambiado, y solo en un comentario** (prueba abajo) |
| `README.md` | `6b2f7d83…` (43 716 B) | `510d0effb23ecf9b09141b844f635f7ebe59f7b80b53a94fee328a9dd33e6281` (45 540 B) | Cambiado (texto) |
| `procedures/cambio-aceite-y-filtro.md` | `026e28fa…` (65 618 B) | `303412bfdd7441ef6edf2157ed8c0fa19d1537dd0cf60ae2ca8a80af2344c700` (66 709 B) | Cambiado (texto) |
| Los otros 12 archivos | — | **idénticos byte a byte** (`sources.yaml` `361d1b0f…`, `states.yaml` `e00c106e…`, `vehicle.yaml` `59ebddd9…`, `parts/parts.yaml` `8e056d37…`, `tools/tools.yaml` `e2f05a6d…`, `consumables/consumables.yaml` `35b3ecd0…`, `procedures/cambio-aceite-y-filtro.yaml` `9bc546d0…`, `assets/gt86-lubrication-2d.svg` `4e2ec14c…`, `assets/licenses.yaml` `e4c3b76e…`, `diagnostics/_plantilla.md` `6f0931da…`, `diagnostics/p0301-fallo-encendido.md` `7da857b9…`, `procedures/_plantilla.md` `9d6e5384…`) | **Intactos** |

- **Prueba decisiva de que `pack.yaml` solo cambió en un comentario:** al retirar de `pack.yaml:191` la frase añadida (407 caracteres, desde «Verificación de cierre de QA de la promoción emitida…» hasta el final de la línea) se obtiene un archivo de **15 841 B** con SHA-256 `10acc18dcb53696cc47d2f5f54b04622b31f8425d855ae571dfb54a1e0318a21`, **exactamente** el archivo auditado en el cierre CP-H. Por tanto, `status` (`:16`), la entrada `maint.oil_and_filter` (`:163-168`), `brake.front_pads_and_discs` (`:171-172`, `planned` / `false`), `diag.p0301_misfire_cylinder_1` (`:180-181`, `draft` / `false`), `quality.last_reviewed` (`:190`), `last_review_report` (`:192`) y las **8 entradas** de `open_blockers` (`:194-201`) no han cambiado. **Hecho verificado.**
- **Sensibilidad del `pack_hash` (tres variantes en memoria, pack en disco intacto):** guía narrativa `.md` sustituida → `db9c7a3a…`; cuerpo del README posterior al bloque de cita sustituido → `db9c7a3a…`; `pack.yaml` sin el comentario añadido → `db9c7a3a…`. **El único elemento del bundle que CP-I ha modificado es el texto del aviso persistente**; ni la guía narrativa ni el resto del README ni los comentarios del manifiesto influyen en el `pack_hash` ni en el dominio.
- **Consecuencia práctica:** cualquier retoque editorial posterior **fuera** del bloque de cita del README (por ejemplo el de §6) es neutro para el `pack_hash` y no exige recompilación ni re-verificación de dominio.

### 3.2 P2-N2 — corregido

- **Antes (cierre CP-H):** `README.md:70`, `:92` y `:93` declaraban «obligatoria / obligatorio antes de `validated`/`executable: true`» y «datos pendientes … antes de `validated`/`executable: true`», en contradicción con las reservas declaradas no bloqueantes de `pack.yaml` y `vehicle.yaml`.
- **Ahora:** `README.md:70` dice que la confirmación del FA20 en placa «es una reserva declarada que no bloquea `validated`/`executable: true` para simulación por decisión del propietario del 2026-12-17 (… P2-01 como condición histórica de G0)»; `README.md:92` dice «reservas declaradas que no bloquean `validated`/`executable: true` … (QA 2026-12-17, P2-02)»; `README.md:93` dice «reserva declarada y pendiente de verificación posterior: no bloquea `validated`/`executable: true` … (… P2-01 como condición histórica de G0)».
- **Cita histórica de `README.md:86`:** matizada como pedía CP-I; conserva la formulación del cierre de G0 («obligatoria antes de `validated` en el cierre de G0»; «mantener exigible el perfil completo antes de `validated` (en el cierre de G0)») y añade que «ambas, P2-01 y P2-02, quedaron convertidas en reservas declaradas no bloqueantes para `validated`/`executable: true` por decisión del propietario de 2026-12-17». Ya no hay contradicción interna.
- **Barrido de confirmación:** el patrón `antes de .?validated` solo coincide en `README.md:86` (cita histórica ya matizada); las coincidencias de «obligatori» restantes en el pack son obligaciones de seguridad legítimas (calzos obligatorios, avisos obligatorios, estados obligatorios, paso de residuos obligatorio), no condiciones de promoción. **Cerrado.**

### 3.3 P3-N5 — corregido

- **Antes:** `procedures/cambio-aceite-y-filtro.md:6` decía «borrador de trabajo … el futuro procedimiento».
- **Ahora:** `:6` dice «Este documento es la **guía narrativa de simulación** que acompaña al procedimiento estructurado `validated` / `executable: true` … Sigue sin ser una guía de taller real: no debe usarse como guía de taller».
- **Barrido:** «borrador de trabajo» → **0 coincidencias**; «futuro procedimiento» → **0 coincidencias** en todo el pack. **Cerrado.**

### 3.4 P3-N6 — corregido

- **Antes:** cinco frases «la verificación de cierre de QA (CP-H) queda pendiente de solicitud» (aviso persistente, README y guía narrativa) y la instrucción de no presentar el pack como ejecutable.
- **Ahora:** `README.md:5` (párrafo 2 del aviso persistente) cita la verificación de cierre emitida el 2026-12-17 con su SHA-256 y su veredicto («PASS técnico y de seguridad» con «PARTIAL documental (residuos P2-N2, P3-N5 y P3-N6, corregidos en la pasada editorial CP-I)»); `README.md:106`, `README.md:138`, `procedures/cambio-aceite-y-filtro.md:3`, `:136` y `:179` dicen lo mismo.
- **Barrido:** «pendiente de solicitud» → **0 coincidencias**; «no debe presentarse» → una única coincidencia (`README.md:138`), que es el residuo P3-N7 de §6; «no ejecutable» → solo `README.md:34` («no ejecutable por sí sola», descripción correcta de la guía narrativa) y `diagnostics/p0301-fallo-encendido.md:3` (caso `draft`, correcto); «todavía no» → solo el caso P0301 en `draft`; `draft` → `pack.yaml:180` (diagnóstico), plantillas y `pack.yaml:16` (comentario del enum). **Cerrado**, con el residuo de §6.

### 3.5 Veracidad del manifiesto

- `pack.yaml:192` `last_review_report` sigue apuntando a `docs/reviews/2026-12-17-veredicto-separado-validated-gt86.md`; el comentario de `:191` registra la verificación de cierre como referencia y dice expresamente que «no sustituye como `last_review_report` al veredicto separado». **Conforme** (la referencia al cierre no lo sustituye).
- `open_blockers` conserva las **8 reservas** (perfil parcial y FA20, plan/recordatorio, OM18092S p. 394, EPC de las 4 piezas, licencia del asset, limitación 6MT P2-N1, frenos, P0301): no se ha vaciado ni recortado.

## 4. Verificación de no regresión

### 4.1 Dominio intacto

Los doce archivos de dominio y de catálogo son byte a byte los auditados en el cierre CP-H (§3.1) y `pack.yaml` solo difiere en un comentario (prueba de reconstrucción). No hay, por tanto, ningún cambio de valor, estado, paso, gate, efecto, `final_checks`, parte, herramienta, consumible ni asset. El SVG `assets/gt86-lubrication-2d.svg` sigue en `4e2ec14cc02a8abfc3cac61d3c490e06db2921a1492b15b2ca372cb4b1c8c988` (11 253 B), coincidente con `assets/licenses.yaml`.

### 4.2 Sesión completa (reproducida)

- `start_session` → `accepted` / `session_started`, estado `in_progress`, estado protegido `false`.
- **23/23 pasos aceptados**; cierre `session_completed`, `blocking: null`, **`protected_at_end: false`**, 23/23 pasos `done`, **10/10 `final_checks` en `passed`**, evento `SessionCompleted`.
- Determinismo: dos `replay` del mismo pack, unidad y acciones producen el mismo resultado (digest `75c8d71e155e37b0bf9c953347a2afe864ab8b35361e506a9d4767d3c6e6c44e`) y el mismo `stateDigest` que el recorrido paso a paso.
- **Nota sobre el digest:** difiere del `4878cbb7…` del cierre CP-H. Causa comprobada: el digest depende del aviso persistente —sustituyendo solo el aviso en una copia en memoria, el digest cambia a `9ea6efbd…` y el informe de sesión pasa de 31 620 a 26 425 caracteres—. El crecimiento del informe (31 258 → 31 620 caracteres) coincide exactamente con el del aviso (4 816 → 5 178). El recorrido de dominio es el mismo (23/23, 10/10). **No es una regresión.**

### 4.3 Fail-closed (reproducido)

| # | Hipótesis | Resultado observado | Veredicto |
|---|---|---|---|
| A | Spec de puntos de soporte degradada a `unverified` en el bundle | `blocked` `E-SPEC-UNVERIFIED`; estado protegido `false` | Fail-closed intacto |
| B | Spec degradada en el YAML (compilación desde memoria) | `ok = false`, **2 errores** `E-SPEC-UNVERIFIED` (`place_jack_stands`, `lower_vehicle_and_remove_jack_stands`), **sin bundle** | Fail-closed intacto |
| C | Bajada con `support_points` distintos | `blocked` `E-SAFETY-GATE`; el estado protegido **sigue activo** | Fail-closed intacto |
| D | Arranque con el estado protegido activo | `blocked` `E-SAFETY-GATE`; el estado protegido **sigue activo** | Fail-closed intacto |
| E | Gate de suelo en un paso con `safety_gate` de paso = `false` | `inspect_oil_leaks` → `blocked` `safety_gate_failed` | El gate de suelo se evalúa |
| F | Regresión de P1-N1 (gate de preparación sobre sus propios estados) | `blocked` `safety_gate_failed` en `prepare_vehicle`, 0 pasos hechos | La corrección CP-A sigue siendo lo que habilita la sesión |

## 5. Aviso persistente (CP-D)

- Extracción con `extractPersistentNotice` del compilador: `declared: true`, `source: README.md`, **6 párrafos**, **5 178 caracteres**; el texto del bundle es **idéntico** al extraído (no se pliega ni se trunca).
- Sin `draft`, sin «no ejecutable» y sin «pendiente de solicitud».
- Conserva todas las reservas: uso interno/local y «no es una guía de taller real»; «no sustituye al manual oficial»; las cuatro aproximaciones de identificación `unverified` no usables en taller real; perfil de unidad parcial con FA20 pendiente de confirmación en placa; biblioteca Toyota TechDoc de uso personal y no redistribuible; limitación 6MT (P2-N1); y el párrafo de seguridad (gates no físicos, nunca bajo un vehículo sostenido solo por el gato).
- **Novedad de CP-I en el aviso:** el párrafo 2 ya no afirma que la verificación de cierre esté pendiente; cita la verificación emitida, su SHA-256 y su veredicto. No afirma que CP-I esté re-verificada por QA (correcto: esta auditoría es esa re-verificación).

## 6. Hallazgo nuevo

### P3-N7 · `README.md:138` conserva la condición «mientras no se re-verifique CP-I», que esta misma re-verificación deja obsoleta

- **Condición que lo dispara:** emisión de este informe (re-verificación de CP-I).
- **Impacto observado:** `README.md:138` dice que el pack «no debe presentarse como «promoción íntegramente verificada» mientras no se re-verifique CP-I». La condición ya se ha cumplido. Es el mismo patrón que P3-N6 (texto que el informe de QA vuelve obsoleto), pero **en dirección conservadora**: el texto subestima el estado del pack en lugar de sobreestimarlo, y **no está en el aviso persistente** (que ve el usuario de la app), sino en el cuerpo del README. No afecta a ningún valor, estado, paso, gate, efecto, `final_checks`, bloqueo, privacidad ni licencia.
- **Evidencia reproducible:** `vehicle-packs/toyota-gt86-zn6/README.md:138` («…no es una guía de taller real y no debe presentarse como «promoción íntegramente verificada» mientras no se re-verifique CP-I.»). Barrido: es la **única** coincidencia de «no debe presentarse» y de «re-verifique» en el pack.
- **Severidad:** **P3** (residuo editorial; no bloquea el cierre ni la simulación). **Hecho verificado.**
- **Condición de cierre sugerida (CP-J, un solo enunciado):** sustituir esa frase por el veredicto de este informe. Al estar fuera del bloque de cita, **el cambio no altera el `pack_hash`** (§3.1, variante del cuerpo del README), por lo que no requiere recompilación ni re-verificación de dominio.

## 7. Veredicto de cierre de CP-I

- **Alcance de la pasada: PASS.** CP-I se ha limitado a textos: tres archivos, de los cuales `pack.yaml` cambió **solo en un comentario** (reconstrucción byte a byte del archivo anterior, §3.1) y los otros dos son documentos narrativos sin efecto en el bundle ni en el dominio (tres variantes de sensibilidad del `pack_hash`).
- **Corrección de los hallazgos: PASS.** P2-N2, P3-N5 y P3-N6 quedan **cerrados** en el pack, sin contradicción interna y sin residuos de su clase (barridos de §3.2-§3.4).
- **No regresión: PASS.** Validación 0/0 en ambos packs, `pack_hash` estable y determinista, `npm test` 293/293, `npm run test:ui` 51/51, sesión completa 23/23 con `protected_at_end: false` y 10/10 `final_checks`, seis pruebas negativas fail-closed reproducidas, aviso persistente íntegro con todas las reservas, privacidad sin coincidencias y datos ajenos solo en referencias no aplicables o de trazabilidad.
- **Veredicto de cierre de CP-I: PASS** (0 P0 · 0 P1 · 0 P2 · **1 P3 nuevo**, P3-N7, no bloqueante; P2-N1 sigue vivo y declarado como limitación).

**¿Queda la promoción íntegramente verificada y puede usarse el README/aviso como texto definitivo?**

- **Sí.** La promoción del pack GT86 a `validated` / `executable: true` queda **íntegramente verificada** (técnica, de seguridad y documental). El `README.md` y el aviso persistente del pack pueden usarse como **texto definitivo** del pack GT86 `validated` / `executable: true` para **simulación de uso interno**, con las reservas que el propio aviso declara.
- **Con una observación que no impide el cierre:** el residuo P3-N7 de §6 (una frase del cuerpo del README que esta re-verificación deja obsoleta, en dirección conservadora y fuera del aviso visible) conviene sustituirlo en una pasada CP-J de un solo enunciado, neutra para el `pack_hash`.
- **En ningún caso** el pack es una guía de taller real, ni sus aproximaciones de identificación son usables en el taller, ni la simulación sustituye al manual oficial.

**Escalado (docs/07-calidad-seguridad-legal.md §4):** corresponde a Mavis registrar que CP-I fue aplicada y re-verificada por QA con veredicto PASS, y que queda una observación editorial P3-N7 (CP-J) sin impacto de dominio.

## 8. Pendientes declarados que siguen vigentes (no bloqueantes para la simulación)

1. Perfil de unidad parcial y declarado (`status: incomplete`): confirmación del código de motor FA20 en la etiqueta/placa de la unidad (sin VIN en el repositorio); mes de primera matriculación, acabado, kilometraje, modificaciones, historial de mantenimiento y adaptador OBD pendientes y no fabricados.
2. Plan de mantenimiento e intervalo exacto sin confirmar (S-005 candidato; reserva P2-1 de aplicabilidad de OM18092S al MY2019) y recordatorio de mantenimiento sin verificar.
3. Re-verificación de OM18092S p. 394 cuando el PDF esté disponible.
4. Fidelidad de los cuatro números de pieza OEM con catálogo EPC/FRT oficial (2019 6AT, por VIN; el VIN nunca entra en el pack): aproximaciones ADR-0014, usables en simulación con aviso «Aprox.» y nunca en taller real.
5. Licencia de publicación del asset 2D pendiente de decisión del usuario (registro veraz de uso interno en `assets/licenses.yaml`).
6. **Limitación P2-N1 (viva):** una unidad 6MT puede abrir sesión y ejecutar el procedimiento de 6AT; el perfil 6MT no se habilita y la guarda efectiva en la app no está verificada por esta auditoría.
7. Procedimiento de frenos sin redactar y caso P0301 sin causa oculta ni pruebas definidas.

## 9. No verificado y qué se necesita

| # | Qué no se ha verificado | Qué se necesita |
|---|---|---|
| 1 | El comportamiento en navegador de la app con `?pack=toyota-gt86-zn6` (sesión, pasos, consola, peticiones fallidas) | Verificación en navegador por QA/UX; **esta auditoría no la reproduce** |
| 2 | La guarda efectiva que impide a la app abrir sesión con un perfil 6MT (P2-N1) | Prueba de la app o guarda en el contrato; hoy solo consta la declaración del pack |
| 3 | El texto literal de OM18092S p. 394 (y pp. 396-397, 554-555, 562) | El PDF de OM18092S en el workspace |
| 4 | La escala real de la ilustración `D105260E01` y cualquier distancia | Confirmación de Toyota o fuente con cotas; la spec **no debe declarar distancias** |
| 5 | La identidad anatómica del elemento transversal delantero donde está el símbolo del gato | Fuente oficial con el nombre de la pieza o despiece |
| 6 | La fidelidad de los cuatro números de pieza OEM con catálogo EPC/FRT oficial | Catálogo oficial por VIN (el VIN nunca entra en el pack) |
| 7 | La licencia de publicación del asset 2D | Decisión del usuario |
| 8 | La confirmación del código de motor en la placa de la unidad y los campos pendientes del perfil | Dato del usuario (sin VIN en el repositorio); declarado reserva no bloqueante |
| 9 | Si el tema `RM1000000011C43` o el `IGGK` marcan la unión del filtro como condicional en alguna variante o nota no visible | Revisión del tema de la variante 201903; los pasos no deben marcarse opcionales (no lo están) |
| 10 | El diff línea a línea del `README.md` y de la guía narrativa anteriores a CP-I | No hay Git ni copia de las versiones anteriores en el workspace; la corrección se ha verificado por el **contenido actual** (§3.2-§3.4) y, para `pack.yaml`, por **reconstrucción byte a byte** (§3.1) |

## 10. Anexo · hashes y evidencia

- **Pack GT86 (15 archivos; sin BOM, EOL LF; inventario repetido tras las sondas sin variación):** `pack.yaml` `b8c98e44161affd192516c895f23d26057fcc8f8a9918b73bce98ac9516d7b00` (16 251 B) · `README.md` `510d0effb23ecf9b09141b844f635f7ebe59f7b80b53a94fee328a9dd33e6281` (45 540 B) · `procedures/cambio-aceite-y-filtro.md` `303412bfdd7441ef6edf2157ed8c0fa19d1537dd0cf60ae2ca8a80af2344c700` (66 709 B) · `sources.yaml` `361d1b0f0b63e5b37c419b53f23289cbdb7e2a5a114d386209bb76cb77d2792d` (39 844 B) · `states.yaml` `e00c106e84d2756d601f74250e103aa1a502081516d4f27bd410af90d2d5f7cd` (10 157 B) · `vehicle.yaml` `59ebddd9974f156d6725f22f3176d61066cf0ecdee8ba2a36269d7da6434e710` (66 954 B) · `parts/parts.yaml` `8e056d37b6e45c6330c88186478d6e501d318e5b7af6d03a0f54a87799af4b33` (3 936 B) · `tools/tools.yaml` `e2f05a6db0ee6c53de57ff3419f14525a90c52d873b4d55b06c6cfc1de483319` (3 014 B) · `consumables/consumables.yaml` `35b3ecd08512e97f8c9c1c8e6c8c4c868c3c25c872c0c54f4f75a90ce3f887ef` (1 065 B) · `procedures/cambio-aceite-y-filtro.yaml` `9bc546d09b6a810c2860755005edc62b6cd5897c2ea6ef3c10c8ed73f1289618` (47 414 B) · `assets/gt86-lubrication-2d.svg` `4e2ec14cc02a8abfc3cac61d3c490e06db2921a1492b15b2ca372cb4b1c8c988` (11 253 B) · `assets/licenses.yaml` `e4c3b76e7ff28bc98e0ddc1af88122fdbd82d83d42fae18bcb0f8ab6b82c080e` (1 377 B) · `diagnostics/_plantilla.md` `6f0931da79a435e42a9a2ee968aa5d3d8bea5bf1b398818d444edede3986ae52` · `diagnostics/p0301-fallo-encendido.md` `7da857b935e2601e4d78ec2a40d978a56d2f4ea0a2d8cd942cb93f0ff8b79623` · `procedures/_plantilla.md` `9d6e53842d1122d491f282bf5952437f4ca8c5fd96a9b849f8fe34a578c0e956`.
- **Reconstrucción de `pack.yaml` anterior a CP-I:** retirando 407 caracteres de `:191` → 15 841 B, SHA-256 `10acc18dcb53696cc47d2f5f54b04622b31f8425d855ae571dfb54a1e0318a21` (idéntico al auditado en el cierre CP-H).
- **Hashes de pack:** GT86 `db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28` (dos compilaciones `--json` idénticas, coincidente con la compilación desde memoria y estable durante toda la auditoría) · BRZ `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190` (dos compilaciones idénticas; sin cambios).
- **Sondas (fuera del workspace):** `C:/Users/usuario/AppData/Local/Temp/gt86-cpi-20261217/probe.mjs` (reconstrucción de `pack.yaml` y tres variantes de sensibilidad del `pack_hash`), `probe2.mjs` (dependencia del digest respecto del aviso) y `C:/Users/usuario/AppData/Local/Temp/gt86-cierre-20261217/probe.mjs` (compilación, aviso, sesión, seis negativas, privacidad). Resultados: sesión 23/23 `session_completed`, `protected_at_end: false`, 10/10 `final_checks`; digest de replay `75c8d71e155e37b0bf9c953347a2afe864ab8b35361e506a9d4767d3c6e6c44e` (idéntico en dos réplicas); aviso 6 párrafos / 5 178 caracteres idéntico entre extracción y bundle; privacidad: 0 coincidencias en 15 archivos.
- **Reproducido en esta pasada:** `npm run validate:packs` exit 0 (BRZ 0/0; GT86 0 errores / 0 avisos) · `npm test` 293/293 · `npm run test:ui` 51/51 · `pack_hash` estable en ambos packs · 15 archivos sin BOM y con EOL LF, sin variación tras las sondas · SVG idéntico · barrido de VIN del compilador: 0 coincidencias · barrido de datos del BRZ: solo referencias no aplicables o de trazabilidad · sesión completa 23/23 con 10/10 `final_checks` · seis pruebas negativas fail-closed · aviso persistente íntegro y sin `draft`/«no ejecutable»/«pendiente de solicitud».
- **SHA-256 de este informe:** se entrega en el acta de la sesión de QA (no puede ir dentro del propio archivo).
