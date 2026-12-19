# Re-auditoría GT-153 · F2 · Asistente «Generar vehículo» y plantilla multi-vehículo

- **Fecha:** 2026-12-19 (CET). **Auditor:** `qa-safety-verifier` (independiente; no edita el entregable).
- **Alcance:** `packages/viewer-3d/` según `docs/3d-asistente-generar-vehiculo.md`: `src/canonical-hash.js`, `src/scenes/vehicle-template.js`, `src/vehicle-proposal.js`, `src/index.js`, `tools/generate.ts`, `tools/generate-page/*`, `demo/viewer-3d.bundle.js`, `test/fixtures/propuesta-entradas-synthetic.json`, `test/vehicle-proposal.test.ts`, `test/boundary.test.ts` y `README.md` §28. Sin cambios en packs, núcleo, compilador, app ni `tests/` raíz (mtimes revisados; no hay Git).
- **Veredicto:** **PASS** con observaciones (0 P0 · 0 P1 · 1 P2 · 4 P3).

## 1. Comprobaciones y evidencia reproducible

- **Suite del visor:** `node --test "packages/viewer-3d/test/*.test.ts"` → 212 pruebas, 212 pass, 0 fail (9,1 s). Incluye la regresión GT86 de `test/scene-presentation.test.ts:551-555` (87 estados; hashes agregados `5aed0e0e…85fc1` y `129e3efa…aa9f7`) y la frontera de `test/boundary.test.ts:141-157`.
- **Packs:** `npm run validate:packs` → BRZ `VÁLIDO · errores=0 · avisos=0`, `pack_hash 37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`; GT86 `VÁLIDO · errores=0 · avisos=0`, `pack_hash db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28`.
- **Bundle:** `demo/viewer-3d.bundle.js` = 738 787 bytes, SHA-256 `8c5af44258b09300b46d7833083966c8b38489f12ca8b40f5826c2e841a6428c`, 0 ocurrencias de `node:crypto`, API de F2 presente; `test/boundary.test.ts:89-93` exige igualdad byte a byte con `buildBundleSource()` y pasó.
- **`preview-out`:** 182 PNG, 45 595 979 bytes, mtime máximo `2026-12-18T19:50:18.817Z`, 0 ficheros no PNG (intacto).
- **SHA-256 puro (sonda independiente propia, script temporal en `C:\Users\usuario\` borrado con `unlinkSync`):** 15/15 casos coinciden con `node:crypto` y con `Buffer.from(…, "utf8")` (longitudes 55/56/63/64/65/119/120, 200 000 bytes, `ñ€😀中文`, sustitutos sueltos, controles); `hashCanonico` es independiente del orden de claves y de 64 hex; sin `node:crypto`/`Buffer`/`process`/`Date`/azar en los módulos nuevos (`src/canonical-hash.js:1-146`).
- **Listas de dominio intactas:** `FORBIDDEN_DOMAIN_KEYS` = 27, `FORBIDDEN_DOMAIN_TERMS` = 17 (`scene-spec.js`); GT-161 no requirió cambios.
- **Fixture sintético** (`test/fixtures/propuesta-entradas-synthetic.json`, 3 618 B, sin datos reales): `ok:true`; `schema` `garagetwin/vehicle-proposal@0.1`; `etiqueta` exacta `generado asistido — ilustrativo`; `revision` = `propuesta`, `requiere_revision_humana:true`, `revisado_por:null`, `decision:null`; checklist `garagetwin/fidelity-checklist@0.1`; hashes `entradas b6fa72b903022e4f7818eea51a22196bfe2ba5792df745aa508d91e6129c42f1`, `escena a18a8ef39cb9780a49eae89263e1c1b3a0974fe74a3422294f529ec5382ace0e`, `propuesta 346a225e578bdc68c142c56186f382a45c7b595d14c1bd2db535830c3b6f3c91`; dos ejecuciones idénticas; `validateSceneSpec` y `construirEscena` ok; `notice` y Markdown contienen la etiqueta; Markdown LF y sin CR; salida sin términos GT86/BRZ ni barras invertidas.
- **Proyección y checklist:** `presente` sin builder → `aproximada` con nota «Estado declarado: presente; proyectada como aproximada (proyección genérica de plantilla, sin builder específico).»; `ausente` no se proyecta (escena: `plantilla_base` + 3 piezas; la ausente no aparece); evidencia (foto por id, preset, nota) conservada; 4 zonas siempre presentes; totales 0 presente / 1 ausente / 3 aproximada; cobertura vano+bajos con foto y carroceria+ruedas sin foto, sin bloquear (avisos). Entradas mínimas con arrays vacíos → `ok:true` con propuesta de 4 zonas, totales 0 y avisos (entrada válida por contrato, no fail-open).
- **Fail-closed (45 mutaciones propias):** todas `ok:false` con motivo y `propuesta:null`, sin excepciones: `valor_mm` 0, -5, `NaN`, `Infinity`, cadena; `estado` fuera de lista o con mayúsculas; fuente, zona, foto, preset y plantilla inexistentes; `schema` o `revision` inyectados y campos desconocidos → `campo_desconocido`; ids duplicados; `uso` distinto de `interno`; tipo de fuente inválido; campos obligatorios ausentes; opciones desconocidas.
- **Privacidad (13 casos propios):** `vin` (raíz y anidado), `matricula`, `email`, `nombre_propietario`, `gpsLatitud`, `EXIF` → `dato_personal_prohibido:<ruta>`; rutas Windows, Unix absoluta, UNC, `privado/…`, token `privado`, dos segmentos y `archivo` con barra → `ruta_privada_prohibida:<ruta>`. Sin binarios nuevos en el visor (solo `tools/generate-page/favicon.svg`, 557 B); sin `node_modules`; sin fotos reales ni `manifest.local.json` en el repo.
- **Dominio:** etiquetas con `verificado`/`fiel` → `etiqueta_prohibida`; términos de dominio (`par de apriete`, `capacidad`) → `termino_dominio_prohibido`; la escena generada valida con `validateSceneSpec` (presupuesto 60 000 ≤ 180 000; builders `plantillaCarroceria`, `plantillaPieza`).
- **Plantilla neutral:** 4 zonas cerradas, 3 presets, `buildersFieles: {}`, sin datos GT86/BRZ (`src/scenes/vehicle-template.js:15-146`; comprobación de neutralidad en `test/boundary.test.ts:148-152`).
- **Servidor local (levantado por mí en `127.0.0.1:4176` en segundo plano, sondeado con HTTP crudo y detenido; puerto 4176 cerrado tras `task_stop`, 4173 no usado):** 200 en los 5 recursos de la lista blanca y HEAD 200 sin cuerpo, todos con `cache-control: no-store`, CSP sin `unsafe-inline` (`script-src 'self'`, `connect-src 'none'`), `x-content-type-options: nosniff`, `x-frame-options: DENY`, `referrer-policy: no-referrer`; `/`, `/generate`, `/generate/` → 302 a `/generate/index.html` con `no-store` (query preservada); Host `localhost`, `[::1]` → 200; Host ajeno o de otro puerto → 403; POST/PUT/DELETE/PATCH/OPTIONS/TRACE → 405 con `allow: GET, HEAD`; 16 rutas fuera de lista (`privado/…`, `src/`, `test/`, `tools/`, traversal, `%2e%2e`, backslash, `%00`, `//`, mayúsculas, `AGENTS.md`, `package.json`) → 404; 403/404/405/302/200 llevan `no-store` y cabeceras.
- **Humo en navegador real (Playwright, una sesión, sin capturas):** el bundle y la página cargan; el fixture dividido en 4 JSON temporales (borrados con `unlinkSync`) deja 3 fotos, 2 fuentes, 2 medidas y 4 piezas en memoria; «Generar propuesta» muestra etiqueta, estado `propuesta`, revisión humana, totales 0/1/3, checklist por zona con evidencia, cobertura y los 3 hashes idénticos a los de la sonda; botones de exportación habilitados; 0 errores de consola. Con slug inválido (`Malo Malo`): «Propuesta rechazada… [vehiculo_id_invalido]», exportación deshabilitada y textareas vacías.
- **Frontera:** `test/boundary.test.ts:34-43,45-72,141-157` en verde; `src/index.js:222-247` exporta la API de F2; `tools/generate.ts` sin imports de escritura ni `child_process`; directorio `tools/generate-page/` con exactamente `favicon.svg`, `generate.css`, `generate.js`, `index.html`; `generate.js` sin `innerHTML`, `eval`, `fetch`, `XMLHttpRequest`, `localStorage` ni `sessionStorage` (solo `navigator.clipboard.writeText` y `Blob`/`createObjectURL` para descarga local).

## 2. Hallazgos

### P0 · Bloqueante
- Ninguno.

### P1 · Mayor
- Ninguno.

### P2 · Menor
- **P2-01 · `Origin` no se valida aunque el contrato y el README afirman que sí.**
  - *Condición:* petición con `Origin: http://evil.example`, `Origin: null` o `Sec-Fetch-Site: cross-site`.
  - *Impacto observado:* respuesta 200 con la página. No hay impacto explotable demostrado (solo GET/HEAD, sin estado ni escrituras, sin cabeceras CORS, Host validado bloquea DNS rebinding), pero spec §6 y `README.md:1236` dicen «Host/Origin válidos» y eso no lo hace el código.
  - *Evidencia:* `tools/generate.ts:116-130` solo llama a `isAllowedGenerateHostHeader`; sonda cruda: `origin_ajeno`, `origin_null`, `secfetch_cross` → 200. Mismo patrón en `tools/compare.ts:116-130` (F1).
  - *Corrección:* rechazar con 403 peticiones con `Origin` no permitido (o `Sec-Fetch-Site: cross-site`), o rectificar la afirmación en spec y README. Decisión de Mavis por afectar también a F1.
  - *Severidad:* P2 (discrepancia documentación/control; sin explotación demostrada).

### P3 · Mejoras
- **P3-01 · Rutas `../x` y `./x` de un solo separador no se rechazan en texto libre.** `medidas[].localizacion` con `../foto.png` o `./foto.png` → `ok:true`; `archivo` e `id` sí quedan protegidos por `esReferenciaSegura` (`src/compare-session.js:49-60`). Sin acceso a disco en ningún punto; solo texto exportable. Evidencia: `src/vehicle-proposal.js:92-94,163-173`.
- **P3-02 · `checklistMarkdown` y `serializarPropuesta` no revalidan estado ni etiqueta.** Solo comprueban `schema` y forma; el Markdown no escapa backticks en `vehiculo.id` ni `zona.zona`. Con la salida de `construirPropuestaVehiculo` no es explotable (slug validado, zonas cerradas), pero ambas son funciones exportadas. Evidencia: `src/vehicle-proposal.js:683-727,732-739`.
- **P3-03 · README §28.4 dice «pegar/cargar JSON locales».** La página solo ofrece carga por fichero y filas manuales; no hay área para pegar JSON de entrada. Evidencia: `tools/generate-page/index.html:33-181`, `README.md:1237`.
- **P3-04 · Guarda de auto-atribución limitada a `verificad*` y `fiel*`.** Otras fórmulas («aprobado», «revisado por QA») pasarían como nota libre del usuario; los campos normativos (`etiqueta`, `revision.*`) son fijos e inmutables desde la entrada, así que no hay impacto en la garantía de no autoverificación. Evidencia: `src/vehicle-proposal.js:96,136-142`.

## 3. Veredicto

**PASS con observaciones.** Cumple los criterios de aceptación de §8 de `docs/3d-asistente-generar-vehiculo.md`: módulos puros y deterministas, propuesta y checklist conformes al esquema, sin autoverificación, fail-closed y privacidad comprobados con 45 + 13 casos propios, plantilla neutral sin datos GT86/BRZ, regresión GT86 (87 estados) y packs intactos, bundle sincronizado, `preview-out` intacto, frontera estrecha y servidor local sin escrituras ni acceso fuera de la lista blanca, con humo real en navegador sin errores. No hay P0 ni P1. P2-01 no bloquea la aceptación porque el servidor es de solo lectura y sin estado, pero debe cerrarse antes de mantener la afirmación «Host/Origin válidos»; P3 quedan para backlog.

## 4. Sin verificar y límites

- `npm test` (480/480) y `npm run test:ui` (81/81) no se re-ejecutaron: ya los verificó Mavis y el ámbito de F2 queda cubierto por la suite del visor y `validate:packs`.
- Integridad de `vehicle-packs/` fuera de los `pack_hash` y los mtimes: sin Git no se puede comparar contenido.
- No se probaron las descargas/copia al portapapeles ni se tomaron capturas; se verificó que los botones quedan habilitados y las textareas contienen la propuesta y el checklist.
- No se abrió el puerto 4173 ni se tocó ningún servidor de Mavis.
