# Asistente «Generar vehículo» y plantilla multi-vehículo (F2 · GT-153) — contrato y plan

- **Estado:** **contrato vigente y F2/GT-153 cerrada** (2026-12-19 ~00:18 CET): implementado por `workshop-ux-3d` en `packages/viewer-3d/` y auditado por QA independiente **PASS** (informe `docs/reviews/2026-12-19-reauditoria-gt153-f2-generar-vehiculo.md`, 10 957 bytes, SHA-256 `54715017…b959b4`; P2-01 y los cuatro P3 corregidos en la misma pasada y reverificados en `docs/reviews/2026-12-19-reverificacion-gt153-f2-generar-vehiculo.md`, 6 966 bytes, SHA-256 `99aef661…44c3ef`, PASS 0 P0/P1/P2 y 3 P3 menores nuevos). El propietario paralelizó F2 con G1 el 2026-12-18 (~23:50 CET) y acordó proceso ligero (~23:56 CET). No cambia contratos de dominio, packs ni `pack_hash`; F1 (`docs/3d-contrato-escena-presentacion.md`) sigue vigente como base.
- **Ámbito:** `packages/viewer-3d/` (módulos puros de propuesta y plantilla, herramienta local en `tools/`, pruebas y README) y `docs/` (Mavis). **No se tocan** `vehicle-packs/*/`, `packages/sim-core/`, `packages/pack-compiler/`, `apps/desktop/` ni `tests/` raíz. No se modifica ningún `pack_hash`.
- **Referencias:** ADR-0015; `docs/08-backlog-mvp.md` (GT-153, GT-150…GT-154, GT-161); `docs/3d-contrato-escena-presentacion.md`; `docs/3d-fuentes-modelo-gt86.md`; `docs/07-calidad-seguridad-legal.md`; `AGENTS.md` reglas 1, 2, 3, 5, 6, 7, 8 y 9; `packages/viewer-3d/README.md` §26–§27.

## 1. Objetivo y no-objetivos

Flujo local y revisable que convierte **fotos privadas (metadatos) + fuentes registradas + medidas de referencia + piezas candidatas** en una **propuesta de escena de presentación** (compatible con `garagetwin/scene-presentation@0.1`) y un **checklist de fidelidad por zona**, con la etiqueta «generado asistido — ilustrativo» y estado de revisión «propuesta». La propuesta no se autoverifica: queda pendiente de revisión humana/QA.

No-objetivos duros (ADR-0015 §2.3): no hay escaneo 3D automático ni «manual → malla»; la geometría es procedural propia parametrizada; de fotos e ilustraciones **no** se derivan pares, capacidades, viscosidades, secuencias, precondiciones, gates ni mediciones (siguen exigiendo spec `verified`); no se copian manuales, ilustraciones ni fotos al repositorio, al bundle ni a assets; no se añade UI de autor a la app de escritorio en v0.1; no se crea ni modifica un pack (si en el futuro se integra en un pack, hace falta flujo E8 y ADR de esquema si este cambia); sin dependencias ni red.

## 2. Flujo

1. **Entradas locales (solo metadatos; en el repo solo fixtures sintéticos):**
   - `manifiesto`: manifiesto local de fotos de la unidad (formato de F1 `tools/compare`, `{ pack?, fotos: [{ id?, archivo, zona, encuadre?, descripcion?, fecha?, referencia_escala? }], zonas_esperadas? }`); sin VIN, matrícula ni datos personales.
   - `fuentes[]`: `{ id, tipo: "oficial"|"abierta"|"usuario", titulo, procedencia, licencia, uso: "interno", localizacion }` (solo metadatos y citas breves; nunca el contenido del manual).
   - `medidas[]`: `{ id, label, zona, valor_mm > 0, fuente (id de fuentes), localizacion }`; son cotas de referencia de presentación (BRM), nunca valores de seguridad.
   - `piezas[]`: `{ id, label, zona, estado: "presente"|"ausente"|"aproximada", evidencia?: { foto?: id del manifiesto, preset?, nota? } }`.
   - `vehiculo`: `{ id (slug), label }` y `plantilla` opcional (`id` de la plantilla multi-vehículo).
2. **Módulo puro** `construirPropuestaVehiculo(entradas, opciones)` (nombre a fijar por el Diseñador): valida entradas fail-closed, construye la escena propuesta sobre la plantilla multi-vehículo, calcula el checklist de fidelidad y devuelve la propuesta canónica y determinista.
3. **Propuesta** (`garagetwin/vehicle-proposal@0.1`) y **checklist** (JSON y Markdown) exportables solo desde la herramienta local; estado `revision.estado = "propuesta"`, `revision.requiere_revision_humana = true`, `revision.revisado_por = null`.
4. **Revisión humana/QA:** fuera del asistente; ninguna función del visor puede marcar la propuesta como verificada ni promoverla a pack.

## 3. Esquema de salida `garagetwin/vehicle-proposal@0.1` (campos mínimos)

- `schema`: exactamente `garagetwin/vehicle-proposal@0.1`.
- `vehiculo`: `{ id, label }`.
- `etiqueta`: exactamente `generado asistido — ilustrativo` (visible en propuesta, checklist y escena).
- `revision`: `{ estado: "propuesta", requiere_revision_humana: true, revisado_por: null, decision: null, avisos: [] }` (cualquier otro valor en la salida automática → rechazo).
- `escena`: especificación válida según `validateSceneSpec` (`garagetwin/scene-presentation@0.1`, `notice` con la etiqueta de F2, claves y términos de dominio prohibidos, builders registrados, presupuesto ≤ 180 000, `comparison` opcional con puntos de control de presentación).
- `plantilla`: `{ id, version }` de la plantilla multi-vehículo usada.
- `fotos[]`, `fuentes[]`, `medidas[]`, `piezas[]`: entradas normalizadas (solo metadatos; nunca binarios ni rutas privadas absolutas en la salida exportable).
- `fidelidad`: `{ zonas: [{ zona, label, piezas: [{ id, label, estado, evidencia }], cobertura_fotos: { con_foto, fotos[] }, totales: { presente, ausente, aproximada } }], totales: { presente, ausente, aproximada } }`.
- `hashes`: huellas canónicas deterministas de entradas y propuesta (`canonicalJson` + SHA-256 si está disponible en el entorno del visor sin red; si no, hash canónico propio documentado).

## 4. Plantilla multi-vehículo

- Plantilla de escena **neutral** (sin datos del GT86 ni del BRZ) reutilizable: zonas, materiales, anclas y presets de presentación con `id` genéricos y builder(s) registrados del visor; el Diseñador decide cómo proyectar piezas candidatas a builders y puede devolver `aproximada` cuando no haya builder fiel, sin inventar geometría no soportada.
- El GT86 sigue usando `GT86_BAY_SCENE` (`src/scenes/gt86-bay.js`) sin cambios de geometría ni de presentación; el BRZ conserva su pack intacto. Ningún archivo de `vehicle-packs/` se escribe desde el asistente.
- La etiqueta «generado asistido — ilustrativo» no sustituye al aviso «ilustrativo» de la escena GT86; se aplica a la propuesta generada.

## 5. Reglas fail-closed y privacidad

- Entrada inválida (campo obligatorio ausente, `valor_mm` no finito o ≤ 0, `estado` fuera de `presente|ausente|aproximada`, `fuente` inexistente, `zona` no declarada, `evidencia.foto` inexistente, esquema desconocido) → propuesta rechazada con motivo; nunca se rellena por aproximación.
- Privacidad: se rechazan campos prohibidos de datos personales en entradas y salida (`vin`, `matricula`, `plate`, `direccion`, `telefono`, `email`, `nombre_propietario`, EXIF o equivalentes) y rutas absolutas de la carpeta privada; las fotos solo se referencian por `id` y metadatos ya existentes en el manifiesto local.
- Dominio: la escena resultante pasa por `validateSceneSpec` con las listas vigentes de F1/GT-160 (27 claves, 17 patrones de términos; vigilancia GT-161 si el vocabulario de presentación de F2 produce falsos positivos: en ese caso se acota el patrón sin debilitar la prohibición). Ningún dato crítico ni valor de seguridad puede aparecer en la propuesta.
- Determinismo: misma entrada → misma propuesta canónica y mismas huellas; sin reloj, aleatoriedad, DOM ni red en los módulos puros.

## 6. Herramienta local (`tools/generate.ts` + `tools/generate-page/`)

- Arranque: `node packages/viewer-3d/tools/generate.ts [--puerto 4176]`; solo `127.0.0.1`; sin escritura en disco ni en el repositorio.
- Página local: selectores para manifiesto, fuentes, medidas, piezas y vehículo (ficheros JSON locales o filas introducidas a mano, en memoria), botón «Generar propuesta», vista del checklist de fidelidad por zona (presente/ausente/aproximada y evidencia) y del alcance de fotos por zona, y exportación por descarga/copia del navegador (JSON de propuesta y checklist Markdown).
- Defensas como en F1 (`tools/compare.ts`): Host y Origin válidos, métodos solo GET/HEAD, lista blanca de rutas, CSP sin scripts inline, `cache-control: no-store` en todas las respuestas (incluidas 403/405/404), sin acceso a `privado/`, `src/` ni `test/`, sin rutas que escriban.
- No usa fotos reales en pruebas del repositorio: solo estrategia sintética/fixtures.

## 7. Pruebas exigibles y regresión

1. Determinismo de la propuesta y del checklist (dos ejecuciones y huellas idénticas).
2. Esquema y validación fail-closed de la propuesta; etiqueta exacta; `revision.estado` solo `propuesta`; rechazo de datos personales y de términos/claves de dominio.
3. Checklist por zona: todas las zonas esperadas presentes, cada pieza en `presente|ausente|aproximada` con su evidencia referenciada, totales correctos, cobertura de fotos sin bloquear por ausencia.
4. Plantilla multi-vehículo: propuesta para un vehículo sintético distinto de GT86/BRZ que valida contra `validateSceneSpec` con presupuesto; sin datos del GT86 ni del BRZ.
5. Regresión GT86 y BRZ: `GT86_BAY_SCENE` y sus 87 estados con los hashes agregados fijados en el repositorio (`6c597059…ac23`, `47141117…7d89` desde GT-162; antes `5aed0e0e…85fc1`, `129e3efa…aa9f7`); `validate:packs` 0/0 con `pack_hash` BRZ `37ce3352…2190` y GT86 `db9c7a3a…4a28`; ningún archivo de `vehicle-packs/` modificado.
6. Frontera y seguridad: módulos nuevos puros (sin DOM, red, `sim-core`, `diag-engine` ni packs), excepción de frontera solo la de F1/GT-160 si procede; servidor local con las pruebas de seguridad de F1; bundle sincronizado; `preview-out` intacto.

## 8. Criterios de aceptación de F2 (GT-153)

- Módulos puros y herramienta local entregados y documentados en el README del visor; fixtures sintéticos en `packages/viewer-3d/test/fixtures/`; ninguna foto, manual, dato personal ni ruta privada en el repositorio.
- Suites en verde: visor (con las pruebas nuevas), `npm test`, `test:ui`, `validate:packs`; bundle regenerado si cambia `packages/viewer-3d/src`; `preview-out` intacto.
- Verificación de Mavis en navegador real de la herramienta local con fixtures sintéticos; QA independiente sin P0/P1.
- Cierre documental por Mavis: estado en `docs/08-backlog-mvp.md` GT-153, nota en ADR-0015 §6, actualización de `docs/04-hoja-de-ruta.md` y este documento pasa a «contrato vigente» al implementarse.

## 9. Preguntas abiertas (para el Diseñador; no bloquean)

1. Nombres de módulos y exports concretos (`src/vehicle-proposal.js` o similar; `VEHICLE_SCENE_TEMPLATE`), y ubicación de la plantilla.
2. Cómo se apoya la escena propuesta en los builders registrados del visor (`BAY_SCENE_BUILDERS`) sin presentar geometría GT86 como si fuera de otro vehículo; opción admitida: geometría mínima genérica de presentación y piezas marcadas `aproximada` cuando no haya builder fiel.
3. Formato final de huellas deterministas si no se usa criptografía de Node en los módulos puros (el bundle no importa `node:crypto`); documentar el algoritmo elegido y su prueba.
4. Exportación del checklist en Markdown (columnas y encabezado con etiqueta y aviso de propuesta).

## 10. Registro

- 2026-12-18 (~23:50 CET): creado este documento por Mavis tras la decisión del propietario de paralelizar F2/GT-153 con G1 (respuesta «Paralelizar F2/GT-153 con G1» al cierre de GT-159/GT-160). Alcance confinado a `packages/viewer-3d/` y `docs/`; sin cambios en packs, núcleo ni compilador. PP3-02 de GT-160 (patrones amplios de `FORBIDDEN_DOMAIN_TERMS`) queda vigilado por GT-161.

## 11. Implementación y cierre (2026-12-19 ~00:18 CET)

- **Módulos puros:** `src/canonical-hash.js` (SHA-256 puro JS sobre `canonicalJson`, verificado 15/15 frente a `node:crypto`), `src/scenes/vehicle-template.js` (plantilla neutral multi-vehículo: 4 zonas cerradas, 3 presets, builders `plantillaCarroceria`/`plantillaPieza`, presupuesto 60 000, sin datos GT86/BRZ) y `src/vehicle-proposal.js` (`construirPropuestaVehiculo`, `checklistMarkdown`, `serializarPropuesta`; `garagetwin/vehicle-proposal@0.1` + `garagetwin/fidelity-checklist@0.1`; etiqueta exacta «generado asistido — ilustrativo»; `revision.estado: "propuesta"`, `requiere_revision_humana: true`, `revisado_por: null`, `decision: null`; fail-closed, privacidad, dominio y hashes `entradas`/`escena`/`propuesta`). Decisiones: piezas `presente` sin builder → `aproximada` conservando «Estado declarado: presente»; `ausente` no se proyecta; zonas cerradas (`zona_no_declarada:<zona>`); sin cambios en `FORBIDDEN_DOMAIN_KEYS` (27) ni `FORBIDDEN_DOMAIN_TERMS` (17), por lo que GT-161 no requirió ajuste.
- **Herramienta local y pruebas:** `tools/generate.ts` + `tools/generate-page/{index.html,generate.js,generate.css,favicon.svg}` (127.0.0.1:4176, Host y Origin/Sec-Fetch-Site validados, GET/HEAD, lista blanca, CSP sin inline, `no-store` en todo, sin escrituras); `tools/compare.ts` recibe la misma validación de Origin/Sec-Fetch-Site; página en memoria con checklist por zona, cobertura y exportación JSON/MD; fixture sintético `test/fixtures/propuesta-entradas-synthetic.json` (hashes `entradas b6fa72b9…c2f1`, `escena a18a8ef3…ce0e`, `propuesta 346a225e…3c91`), `test/vehicle-proposal.test.ts` (17 pruebas) y `test/boundary.test.ts` (8/8); README del visor §28.
- **Verificación:** visor **212/212**, `npm test` **480/480**, `test:ui` **81/81**, `validate:packs` 0/0 (BRZ `37ce3352…2190`, GT86 `db9c7a3a…4a28`); bundle `demo/viewer-3d.bundle.js` SHA-256 `323cd921918a3baa9483177ef000467f9b21ddc2266f44732616433383b7b42e` (740 240 bytes / 738 260 caracteres); 87 estados GT86 sin cambios; `preview-out` intacto (182 PNG / 45 595 979 B). QA independiente: PASS con observaciones (`docs/reviews/2026-12-19-reauditoria-gt153-f2-generar-vehiculo.md`, 10 957 bytes, SHA-256 `5471501796835aa1b016f013287ac794819da683873cf0ec28faaef2a0d959b4`; 0 P0/P1, P2-01 Origin/Sec-Fetch-Site + 4 P3) → corregidos en la misma pasada → reverificación PASS (`docs/reviews/2026-12-19-reverificacion-gt153-f2-generar-vehiculo.md`, 6 966 bytes, SHA-256 `99aef6613546b06726dd57be7e458fe5ec62817b578b60a459702f334844c3ef`; 0 P0/P1/P2, 3 P3 menores nuevos: prefijos `:`/`;` en la guarda de rutas, negaciones simples «no aprobado»/«no validado» y backtick suelto cosmético en `zonas[].label`). Sin cambios en packs, núcleo, compilador, `apps/desktop/`, `tests/` raíz ni `pack_hash`; G1 sigue en manos del propietario.

## 12. Registro posterior (GT-162, 2026-12-19)

- El pulido de fidelidad visual del vano (GT-162, solo presentación en `packages/viewer-3d/`: `src/bay.js`, `src/light-rig.js`, `src/scenes/gt86-bay.js`) cambió el preset Motor (`distance: 2.8`, `shiftX: 0.44`, `shiftY: 0.14`), la geometría y el sombreado; no cambia el esquema, la etiqueta «generado asistido — ilustrativo», la revisión humana ni las listas de dominio (27 claves, 17 patrones). Línea base vigente de los 87 estados: presentación `6c597059…ac23`, geometría `47141117…7d89`; bundle `0c6845fe…a9a8b` (742 180 B); `preview-out` regenerado (182 PNG / 46 897 853 B). QA independiente PASS (`docs/reviews/2026-12-19-reauditoria-gt162-pulido-vano.md`; 0 P0/P1/P2; 4 P3 no bloqueantes).
