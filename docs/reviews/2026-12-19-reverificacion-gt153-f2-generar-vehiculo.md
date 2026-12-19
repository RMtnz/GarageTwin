# Reverificación GT-153 · F2 · Cierre de hallazgos (generar vehículo y comparación)

- **Fecha:** 2026-12-19 (CET). **Auditor:** qa-safety-verifier (independiente; no edita el entregable; solo escribe este informe).
- **Alcance:** cierre de P2-01 y P3-01…P3-04 del informe 2026-12-19-reauditoria-gt153-f2-generar-vehiculo.md en packages/viewer-3d/tools/generate.ts, tools/compare.ts, src/vehicle-proposal.js, tools/generate-page/index.html, README.md §28.3–28.5 y aserciones nuevas de test/vehicle-proposal.test.ts y test/compare-session.test.ts. Proceso ligero: sin releer documentación entera ni repetir npm test o test:ui.
- **Veredicto:** **PASS** — P2-01 y P3-01…P3-04 cerrados. 0 P0 · 0 P1 · 0 P2 · 3 P3 residuales (observaciones nuevas de bajo impacto).

## 1. Evidencia por punto

- **P2-01 · Cerrado.** isAllowedGenerateOriginHeader e isAllowedCompareOriginHeader (tools/generate.ts:90-95, tools/compare.ts:90-95) admiten solo undefined o http://{127.0.0.1|localhost|[::1]}:<puerto> exacto; isAllowed…SecFetchSiteHeader (:98-103) admite solo ausente, same-origin o none (trim + minúsculas). Se evalúan antes de método, redirección y ruta (:143-155) y devuelven 403 text/plain con cache-control: no-store y las cuatro cabeceras de seguridad.
- **P2-01 · Sonda propia con servidores reales** (generate.ts --puerto 4176 y compare.ts --puerto 4177, HTTP crudo con node:http, 20 casos por servidor, 40/40 correctos; ambos detenidos con task_stop y puertos 4176/4177 cerrados después; 4173 no usado): sin Origin → 200; Origin http://evil.example, null, http://127.0.0.1:<otro puerto>, https://127.0.0.1:<mismo puerto> y http://127.0.0.1:<puerto>.evil.example → 403; Sec-Fetch-Site cross-site, same-site y " CROSS-SITE " → 403; same-origin y none → 200; Origin ajeno + Sec-Fetch-Site same-origin → 403; sin Origin + cross-site → 403; HEAD con Origin ajeno → 403 sin cuerpo; / con Origin ajeno → 403 (no 302); bundle con Origin null → 403.
- **P2-01 · Detalle de respuestas:** los 403 miden 18/32 B, sin doctype ni viewer-3d, con no-store, nosniff, DENY, no-referrer y CSP sin unsafe-inline; los 200 conservan cuerpo (13 895 B generate, 13 090 B compare) y no-store. Tests con servidor real: test/vehicle-proposal.test.ts:932-955 y test/compare-session.test.ts:808-833 (12 casos cada uno).
- **P3-01 · Cerrado.** RE_RUTA_PUNTO (src/vehicle-proposal.js:96, aplicada en :172) rechaza ../foto.png, ./foto.png, "ver en ../foto.png", ./, ../, (../x), (./x), a,../x, =./x, "../x", './x', "a ./b" y a/../b en nota, localizacion y descripcion con ruta_privada_prohibida:<ruta>. Legítimos propios (18 cadenas × 3 campos, todos ok): 1/2, "Lado izq./der.", "Manual, cap. 2/3; pág. 4/5 y aprox. 3/4 (sin ruta).", 11/2026, "vol. 1/2", "x./y. (cita)", "rango 0.5/1.5 mm", "e.g./etc.", "1/2 (izq./der.)", "L/D". Tests: test/vehicle-proposal.test.ts:334-354.
- **P3-02 · Cerrado.** codigoMarkdown (src/vehicle-proposal.js:679-682) escapa backticks, barras y saltos. checklistMarkdown (:695-742) devuelve null con etiqueta "verificado", revision.estado "aprobada", revision cadena/null y etiqueta ausente; serializarPropuesta (:746-756) devuelve { ok:false, reason:"propuesta_invalida", json:null } en los cinco casos. Backticks en vehiculo.id, plantilla.id, hashes.propuesta, hashes.escena y dos zonas escapados (6/6, sin fuga). Fixture sin CR, LF final y serialización idéntica. Tests: test/vehicle-proposal.test.ts:515-545.
- **P3-03 · Cerrado.** README.md:1237 coincide con tools/generate-page/index.html: cinco input type="file" (vehículo, manifiesto, fuentes, medidas, piezas) y formularios de filas manuales; no hay área para pegar JSON de entrada; los dos textarea (:179-181) son readonly de salida. "Sin fetch/XMLHttpRequest/almacenamiento/innerHTML" sigue cubierto por la prueba de página.
- **P3-04 · Cerrado.** GUARDA_ETIQUETA (src/vehicle-proposal.js:100) bloquea 19/19 fórmulas propias (aprobad*, validado/validada, revisado por QA/calidad/verificador/auditoría/seguridad, QA aprobó/validó/revisó, mayúsculas y "aprobados") con etiqueta_prohibida:<ruta>; 17/17 textos legítimos propios pasan (pendiente de aprobación/validación, sin validar, revisado por el propietario/usuario, calidad de imagen, fidelidad, "pendiente de revisión por QA", invalidado, "fielmente"). Tests: test/vehicle-proposal.test.ts:382-410.

## 2. Comprobaciones base

- **Suite del visor (una vez):** node --test "packages/viewer-3d/test/*.test.ts" → 212 pruebas, 212 pass, 0 fail (8,8 s); boundary.test.ts en verde contra el bundle actual.
- **Bundle:** demo/viewer-3d.bundle.js = 740 240 B, SHA-256 323cd921918a3baa9483177ef000467f9b21ddc2266f44732616433383b7b42e (coincide con README §28.5).
- **preview-out:** 182 ficheros, 182 PNG, 0 no PNG, 45 595 979 B, mtime máximo 2026-12-18T19:50:18.8171214Z (intacto).
- **Packs:** npm run validate:packs exit 0; BRZ 37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190 y GT86 db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28, 0 errores / 0 avisos.
- **Higiene:** sondas temporales en C:/Users/usuario/ (fuera del workspace) borradas con unlinkSync; sin temporales en el workspace; 4173 pertenece a otro proceso y no se tocó.

## 3. Hallazgos residuales

- **P0:** ninguno. **P1:** ninguno. **P2:** ninguno.
- **P3-R1 · Prefijos ":" y ";" no cubiertos por RE_RUTA_PUNTO.** Condición: texto libre con ../ o ./ inmediatamente tras dos puntos o punto y coma ("ruta:../x", "ruta:./x", "x;../y") en nota, localizacion o descripcion → ok:true. Impacto: solo texto exportable, sin acceso a disco; la frase de README §28.3 sobre segmentos ./ y ../ es más amplia que el código. Evidencia: src/vehicle-proposal.js:96 (clase de prefijo: inicio, espacio, comilla, paréntesis, =, coma) y sonda propia; no cubierto por tests.
- **P3-R2 · Negaciones simples rechazadas por la guarda.** Condición: "Pieza no aprobada" o "Conjunto no validado" → etiqueta_prohibida, igual que el preexistente "no verificado". Impacto: falla cerrado, sin impacto de seguridad; solo fricción de entrada (reformular como "aprobación pendiente"). Evidencia: src/vehicle-proposal.js:100 y sonda propia.
- **P3-R3 · Backtick suelto en zonas[].label.** Condición: checklistMarkdown con zonas[0].label "Zona `x" produce el encabezado "## Zona: Zona `x (`carroceria`)" porque celdaMarkdown (:672-675) no escapa backticks. Impacto: cosmético en la misma línea; ids, zonas, hashes y plantilla sí escapan. Evidencia: sonda propia sobre copia mutada de la propuesta del fixture.

## 4. Sin verificar y límites

- No se repitieron npm test (480/480) ni test:ui (81/81) por instrucción; el ámbito F2/F1 queda cubierto por la suite del visor y validate:packs.
- No se repitió el humo en navegador ni capturas; no se probaron descargas ni portapapeles.
- Sin Git, la integridad de packs y preview-out se acredita por pack_hash, recuento, bytes y mtime, no por diff de contenido.
