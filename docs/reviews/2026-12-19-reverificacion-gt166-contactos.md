# Reverificación acotada GT-166 · Contactos y artefactos tras P2-01/P3-01

- **Fecha:** 2026-12-19. **Auditor:** qa-safety-verifier (independiente; solo escribe este informe). **Alcance:** corrección P2-01/P3-01 en `packages/viewer-3d/` (sin tocar el informe previo ni entregables).
- **Veredicto:** **PASS** — 0 P0 · 0 P1 · 0 P2 · 0 P3 restantes. **P2-01 y P3-01 cerrados.** Queda declarado para que Mavis cierre backlog, hoja de ruta, ADR-0015, catálogo y README.

## 1. Comprobaciones realizadas y evidencia

### 1.1 Sonda de contactos (propia: SAT de 17 ejes, rejilla 0,04 m, EPS 1e-7)
- Estados: inicial, `allVisible`, cargado de prueba y Motor (`{ known: true, activePart: "tapa_llenado" }`), con la matriz y los estados del test. Totales de pares con contacto: inicial **75→73**, `allVisible` **84→82**, cargado **86→84**, Motor **75→73** (coincide con §32; el «antes» se reprodujo con una reconstrucción temporal de la geometría previa, ver §3).
- **Caja de aire↔juntas 11→0** y **resonador↔piso 36→0** en los cuatro estados. Diff completo de pares en inicial y `allVisible`: solo cambian 4 pares y todos bajan — juntas↔caja 11→0, piso↔resonador 36→0, poleas↔resonador 566→305, correa↔resonador 192→142 —; **ningún par nuevo ni aumentado**.
- Valores exigidos: resonador↔poleas **305** (≤ 558), resonador↔correa **142** (≤ 192), resonador↔abrazaderas 46, resonador↔mangueras 224, batería↔motor 200, torretas↔motor 238, caja↔admisión 213, batería↔borne 253, alternador↔poleas 3 290, caja de fusibles↔mazos 97, borne↔tapas 438, borne↔caja de fusibles 57, mangueras↔depósito 392, mangueras↔abrazaderas 540, mangueras↔radiador 496, abrazaderas↔depósito 224, torretas↔mangueras 29, mangueras↔alternador **40**, depósito↔accesorios 332.
- Despejes: resonador↔radiador **0**, alternador↔radiador **0**, ventilador **0** con todas las piezas en los cuatro estados.

### 1.2 Código, contrato, prueba y privacidad
- **Confinamiento (mtime > 2026-12-19T01:35:30Z, fuera de `preview-out/`):** solo el informe previo (01:45:35Z) y `packages/viewer-3d/`: `src/bay.js` (01:54:20Z), `test/scene-presentation.test.ts` (01:55:54Z), `demo/viewer-3d.bundle.js` (02:04:40Z), `README.md` (02:06:25Z). Sin cambios en `src/scenes/gt86-bay.js` (hash de archivo `7c5e814e…`, 00:52Z), packs (12-17), núcleo/compilador (12-17), `tests/` raíz (12-17), `apps/desktop` (12-18 22:47Z), `tools/preview.ts` (SHA-256 `cee4c5a6…a7183`) ni `docs/` (salvo el informe previo; `08-backlog` en 01:01Z).
- **Contrato:** `validateSceneSpec` → `ok: true`; 57 piezas / 57 builders registrados y usados; 5 zonas, 7 anclas, 5 presets; hash canónico de escena `b8cf30f6552ddc926891f414ca89d6006dffb56c7dcbbc509a0409edb3bb9b14` (sin cambios).
- **Prueba:** 19 `test()` y 215/215 en el visor; la prueba GT-166 conserva las aserciones de detalle/materiales/despejes/marcas y añade cuna sobre el piso (`min y ≥ 0,325` y `> pisoTop + 1e-3`) y huella de la caja (`max x 1,615`, `min z −0,5622685`); las aserciones de fallback y dominio prohibido del bloque de hashes siguen presentes.
- **Privacidad:** 0 coincidencias del nombre de usuario real en `packages/viewer-3d/`, `tools/`, `tests/` y `apps/`; sin fotos privadas (solo css/html/svg/MD/código en `viewer-3d`). Revisados `preview-out/piezas/pieza-caja-aire.png`, `preview-out/piezas/pieza-motor.png` y `preview-out/final/juego-motor-frontal.png`: sin textos ni marcas nuevas; el emblema del frontal es del GLB preexistente.

### 1.3 Suites desde la raíz
- `node --test "packages/viewer-3d/test/*.test.ts"` → 215/215, exit 0. `npm test` → 483/483, exit 0. `npm run validate:packs` → exit 0, 0 errores / 0 avisos; BRZ `37ce3352…2190`, GT86 `db9c7a3a…4a28`.

### 1.4 Cifras, bundle y `preview-out`
- **87 estados:** 87/87 válidos; agregados **presentación `3c4ed507377f9a1a4014a92e3061cfd7e48ce20be7f1eca745105114db773720`** y **geometría `d07d1666999c2a3c08010d4a45264c4b43de23c96bb558dafa657d0145bc8d2e`** (recalculados con `hashParts`/`stateMatrix` del test); máximo 94 764 tris / 51 piezas (estado 85); inicial 87 020 (38 piezas), `allVisible` 95 220 (53), cargado 93 852 (margen 86 148); 10 piezas = **30 592** tris (2 072 / 2 576 / 2 508 / 1 772 / 1 140 / 6 784 / 2 440 / 3 552 / 4 832 / 2 916).
- **Bundle:** 761 512 B / 759 441 caracteres, SHA-256 `32370022df15ecb69412a8b33784fddfa991699ebc53b72d49ac8012ef9e5e64`, idéntico byte a byte a `buildBundleSource()`.
- **`preview-out/`:** 182 archivos, 182 PNG válidos, **47 227 787 B**, mtimes 01:56:19.375Z–02:04:07.125Z (todo regenerado tras la corrección); por carpeta: raíz 61/18 028 441, `taller/` 17/2 334 911, `juego/` 22/6 493 109, `piezas/` 31/8 455 534, `fiel/` 12/1 743 071, `final/` 39/10 172 721; `final/` **39/39** con SHA-256 igual a su origen. Regeneradas en `%TEMP%` 6 vistas con `tools/preview.ts`: `pieza-caja-aire`, `pieza-motor`, `juego-motor-frontal`, `juego-general`, `taller-cenital`, `taller-elevado` → idénticas byte a byte a `preview-out/`. Contra la baseline GT-165 aún en `%TEMP%`: 96 iguales / 86 cambiados con la misma distribución que la reauditoría previa (raíz 36, `juego/` 10, `piezas/` 23, `fiel/` 3, `final/` 14, `taller/` 0).
- **README §32:** exacto en lo comprobable: `mangueras↔alternador 38→40` (sonda 40, no 70), totales 75→73 / 84→82 / 86→84 / 75→73, caja de aire↔juntas 11→0, resonador↔piso 36→0, resonador↔poleas 558→305, resonador↔correa 192→142 y «0 pares nuevos» coherente con la sonda.
- **Temporales:** los 3 restos previos del Diseñador (`preview-before.json`, `final-map.json`, `prev-root.log`) ya no están en `%TEMP%`; los temporales de esta reverificación se borraron con la papelera canónica. En `%TEMP%` quedan 3 `.tmp` de 0 B ajenos (00:37Z, 00:50Z y 01:54:58Z; el último en la ventana de corrección, sin contenido ni relación con el workspace) y restos antiguos de otros tickets; workspace sin `*.tmp/*.bak/*.log`.

## 2. Hallazgos
- **P0 / P1 / P2 / P3 restantes: ninguno.** **P2-01 cerrado** (ambos pares a 0; sin pares nuevos ni aumentados) y **P3-01 cerrado** (cifra 40 reproducida y §32 corregido). Sin hallazgos nuevos del entregable. Observaciones no bloqueantes: los `.tmp` de 0 B ajenos en `%TEMP%` (fuera del workspace) y el límite de §3.

## 3. Qué queda sin verificar
- **50 PNG cambiados respecto a la instantánea de GT-166 inicial:** su baseline ya no está en `%TEMP%` (papelera); verificado indirectamente por mtime (182/182 regenerados en la ventana), por la regeneración byte a byte de 6 vistas y por la coherencia 20+9+10+1+10=50 con los totales por carpeta de §32; no se pudo comparar hash a hash contra esa instantánea.
- **Cifra previa 558 de resonador↔poleas:** la reconstrucción temporal de la geometría anterior reprodujo exactamente los totales previos (75/84/86/75) y 11/36/192, pero dio 566 en poleas↔resonador porque la posición exacta de los tornillos antiguos de la cuna es desconocida (se supuso x 1,50/1,62); la cifra vigente 305 y el criterio ≤ 558 sí están reproducidos.
- **No evaluados:** navegador real/fps, lector de pantalla y fidelidad subjetiva; cierre documental (backlog, hoja de ruta, ADR-0015, catálogo, README general) a cargo de Mavis.
