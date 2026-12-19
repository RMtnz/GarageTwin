# Contrato de escena de presentación y modo comparación foto↔render (preparación de F1 · GT-152)

- **Estado:** **contrato vigente** desde el 2026-12-18 (~23:30 CET): F1 implementada por `workshop-ux-3d` en `packages/viewer-3d/` (partes 1 y 2), verificada por Mavis en navegador real y auditada por QA independiente con **PASS** (0 P0/P1/P2; 9 P3 no bloqueantes registrados en GT-160, informe `docs/reviews/2026-12-18-reauditoria-gt152-f1-contrato-y-comparacion.md`, 28 252 bytes, SHA-256 `94FCA78A…4DBFD`). **Cierre GT-160 (2026-12-18 ~23:45 CET):** los 8 P3 de código de F1 están resueltos y la re-auditoría emitió **PASS** (0 P0/P1/P2; 2 P3: P3-01 documental corregido en este documento, P3-02 limitación conocida de patrones amplios de `FORBIDDEN_DOMAIN_TERMS`, fail-closed, registrada en GT-161; informe `docs/reviews/2026-12-18-reauditoria-gt160-p3-f1.md`, 21 807 bytes, SHA-256 `0d025aa3…b870076`). Este documento nació como borrador de preparación (Mavis, 2026-12-18 ~20:10 CET); las secciones 1–10 se conservan como diseño de referencia y el §11 registra lo implementado y las decisiones tomadas. No cambia contratos de dominio, packs ni `pack_hash`.
- **Ámbito tras F1:** código en `packages/viewer-3d/` (presentación: validador, constructor, especificación GT86, comparación y herramienta local), documentación en `docs/` (Mavis) y README del visor. No se tocan `vehicle-packs/`, `sim-core` ni `pack-compiler`; bundle vigente tras GT-160 `f13246a4…a40d53` (682 742 bytes / 680 940 caracteres); `preview-out` (182 PNG / 45 595 979 B) sin cambios.
- **Referencias:** ADR-0015; `docs/08-backlog-mvp.md` (GT-150, GT-152, GT-153, GT-154, GT-155); `docs/3d-auditoria-vano-fotos-gt86.md`; `packages/viewer-3d/README.md` (§18 presupuesto, §24 rework GT-151); `docs/g1-registro-sesiones.md`.

## 1. Propósito de F1

F1 debe convertir el vano del GT86 (hoy una función procedural fija, `buildBay`, orientada con las fotos privadas) en una **escena de presentación especificada por datos**:

1. Una **plantilla de escena de presentación** (zonas, piezas, materiales, anclas, presets) versionada e independiente de reglas de dominio (GT-152).
2. Una **biblioteca visual privada** por vehículo y zona (GT-150) con la que se alimenta el modo comparación, sin que las fotos entren jamás en el repositorio.
3. Un **modo comparación foto↔render** (mismo encuadre, superposición, puntos de control) para ajustar parámetros de presentación con evidencia visual trazable.
4. **Determinismo y presupuesto** comprobados por pruebas, y degradación segura al vano actual si la escena no es válida.

## 2. Límites duros (heredados; no negociables)

| # | Límite | Consecuencia práctica en F1 |
|---|---|---|
| L1 | Presentación, no dominio (regla 3) | El contrato y el constructor de escena no validan pasos, no deciden estados, no leen el pack. El estado visual sigue llegando ya decidido (`resolveBayState`). |
| L2 | Sin datos del pack ni de seguridad (regla 1) | El esquema **rechaza** claves de dominio (p. ej. `torque`, `capacity`, `viscosity`, `sequence`, `precondition`, `gate`, `spec_id`). Pares, capacidades, secuencias y gates no salen de fotos ni de medidas de presentación. |
| L3 | Privacidad (regla 5) | Las fotos y los puntos de control medidos sobre ellas viven en `privado\GT86\fotos-vano\` (o subcarpeta privada); el repositorio solo admite un **fixture sintético** sin fotos reales. Ningún render de comparación con foto real se guarda en el workspace. |
| L4 | Licencias (regla 6) | Geometría procedural propia registrada en `BAY_LICENSE`; GLB CC BY 4.0 con atribución; nada de ilustraciones de manual como textura o malla. |
| L5 | Determinismo y offline | Misma especificación → misma geometría (hash idéntico entre ejecuciones y procesos). Sin `Date`, aleatoriedad, red ni dependencias. |
| L6 | Presupuesto | `BAY_TRIANGLE_BUDGET` = 180 000 triángulos para el vano completo (GT86); una prueba debe medir el peor caso con todas las piezas visibles. |
| L7 | Etiquetas | «Ilustrativo» y «generado asistido — ilustrativo» visibles en UI/nota y en licencias; jamás «verificado» ni «fiel» para el vano procedural. |
| L8 | Fail-closed y 2D primero | Escena inválida o desconocida → se pinta el vano actual (o modelo técnico/2D) y se registra el motivo; nunca se pinta a medias. La vista 2D sigue siendo la referencia funcional. |
| L9 | Propiedad | La especificación y el constructor viven en `packages/viewer-3d/` (Diseñador); este documento es solo preparación documental (Mavis). |

## 3. Inventario del contrato vigente (lo que F1 debe describir sin duplicar)

Identificadores reales de `packages/viewer-3d/src/` que el esquema debe poder representar o derivar:

- **Convención de ejes** (`math3d.js`): `+X` frente, `+Y` arriba, `+Z` lado derecho. Lado izquierdo = `−Z`.
- **Aviso y licencia:** `BAY_NOTICE`, `BAY_LICENSE` (`bay.js`).
- **Presupuesto:** `BAY_TRIANGLE_BUDGET = 180000` (`bay.js`).
- **Piezas pulsables:** `BAY_PICK_IDS` = `tapa_llenado`, `varilla_nivel`, `filtro_aceite`, `union_filtro`, `carter`, `tapon_vaciado`, `motor`.
- **Anclas de piezas:** `BAY_PART_POSITIONS` (7 entradas derivadas de `BAY_FILLER`, `BAY_DIPSTICK`, `BAY_FILTER_AXIS`, `BAY_UNION`, `BAY_DRAIN` y `ANCHOR_Y`); fuente única para enfoque de cámara y hotspots del modelo fiel (`hotspots.js` las importa tal cual).
- **Consumibles/residuos:** `BAY_CONSUMABLE_POSITIONS` = `oilBottle`, `filterBox`, `gasketTray`, `rag`.
- **Entrada/salida:** `resolveBayState(input)` (estado visual ya decidido fuera), `buildBay(input) → { parts, state }`, `pickBay(parts, ray)`.
- **Hotspots:** `HOTSPOT_STATES` = `idle`, `available`, `active`, `done`, `blocked`; `NODE_BY_MARKER` (6 correspondencias con el SVG 2D del pack); `EXTRA` (`varilla_nivel`, nota de aproximación); anclas de apoyos derivadas de `SUPPORT_POINTS` (`workshop.js`).
- **Presets de cámara de juego** (`game-camera.js`): `juego_general`, `juego_motor`, `juego_bajos`, `juego_perfil`, `juego_marcha` (con `target`, `yaw`, `pitch`, `distance`, `zoom`, `shiftX`, `shiftY`).
- **Caché de geometría:** por `(pieza, estado)`; cualquier cambio de esquema debe conservar la clave o invalidarla de forma explícita (ver P3-04/GT-155).

## 4. Esquema propuesto: `garagetwin/scene-presentation@0.1`

Archivo de especificación **de presentación**, JSON canónico (claves ordenadas, números finitos, sin comentarios), versionado en `packages/viewer-3d/src/scenes/` (nombre a decidir por el Diseñador). Campos mínimos propuestos:

| Campo | Tipo | Regla |
|---|---|---|
| `schema` | string | Debe ser exactamente `garagetwin/scene-presentation@0.1`; otra versión → fail-closed. |
| `vehicle` | `{ id, label }` | Solo metadatos de presentación (p. ej. `toyota-gt86-zn6`); no sustituye al `pack_id` ni lo importa. |
| `license` | string | Texto de licencia de la geometría de la escena (coherente con `BAY_LICENSE`). |
| `notice` | string | Etiqueta visible («ilustrativo»; si procede, «generado asistido — ilustrativo»). |
| `axes` | `"x-front,y-up,z-right"` | Fija la convención; un valor distinto → fail-closed. |
| `triangle_budget` | entero > 0 | Presupuesto de la escena; para GT86 no puede superar 180 000. |
| `zones[]` | `{ id, label, lifted?, hideBelowGround? }` | Zonas de presentación (vano, bajos, consumibles…). Semántica implementada (GT-160): `lifted: false` deja fijas las piezas de la zona (coherente con `aplicarElevacion`; el flag `no_lift` de la pieza gana) y `hideBelowGround: true` oculta todas las piezas de la zona (se suma al flag `hide_below_ground`; `false` no lo limpia). |
| `parts[]` | `{ id, label, pick_id?, zone, anchor, material, builder, states?, flags? }` | `id` estable y único; `pick_id` solo si existe en la interfaz; `builder` referencia una función procedural registrada en el constructor (no código en el JSON); `anchor` es una posición de presentación en metros de escena (no cota). |
| `anchors{}` | mapa `id → [x,y,z]` | Derivables de las constantes de geometría para que mover una pieza mueva su ancla; en GT86 debe reproducir `BAY_PART_POSITIONS` (prueba de regresión por igualdad exacta). |
| `presets[]` | `{ id, key, label, target, yaw, pitch, distance, zoom?, shiftX?, shiftY? }` | En GT86 debe reproducir los cinco presets actuales de `game-camera.js`. |
| `comparison{}` | ver §5 | Opcional; solo puntos de control de presentación. |

Reglas de validación (fail-closed):

1. Esquema desconocido, campos obligatorios ausentes, `id` duplicados, `anchor` no finito o `builder` no registrado → **escena rechazada** y se usa el vano actual; se devuelve `{ ok: false, reason }` para diagnóstico.
2. Claves de dominio prohibidas en cualquier nivel (`torque`, `torque_spec`, `capacity`, `viscosity`, `sequence`, `precondition`, `gate`, `measurement`, `spec_id`, fuentes de seguridad) → rechazo. La lista es `FORBIDDEN_DOMAIN_KEYS` (27 claves desde GT-160, incluidas las españolas `par_apriete`, `apriete`, `capacidad`, `viscosidad`, `holgura`, `tolerancia`, `secuencia`, `precondicion`, `medicion`, `id_spec`, `fuente`, `hash_pack`, normalizadas sin tildes) y `FORBIDDEN_DOMAIN_TERMS` (17 patrones acotados) para textos de presentación (etiquetas, avisos, licencia); la guarda de válvula «verificado»/«fiel» se aplica también a `license`, etiquetas de vehículo/zonas/piezas/estados/presets y textos de `comparison` (`etiqueta_prohibida:<ruta>`). Se permite un `reference_id` opaco de presentación, nunca una fuente de seguridad.
3. El constructor de escena es **puro**: `construirEscena(spec, estadoVisual) → { parts, state }` con la misma forma que `buildBay` hoy; sin acceso a DOM, red, reloj ni aleatoriedad.
4. La escena GT86 actual se migra a una especificación equivalente (regresión: geometría resultante equivalente y presupuesto ≤ 180 000; las anclas deben dar igualdad exacta con `BAY_PART_POSITIONS`).

## 5. Modo comparación foto↔render

Objetivo: ajustar la presentación con evidencia visual, sin derivar de la foto ningún dato de seguridad ni subir la foto al repositorio.

- **Carga local:** la foto se elige en la carpeta privada del propietario (`file://` o selector local) desde una utilidad de desarrollo/local; nunca se incrusta en el bundle, en `preview-out/` ni en capturas del workspace.
- **Mismo encuadre:** se renderiza la escena con un preset concreto (o cámara de comparación guardada) al mismo `aspect` que la foto (recorte/encaje explícito y registrado en la ficha local).
- **Superposición:** control de opacidad/«cortinilla» entre foto y render, y vista lado a lado; la foto solo existe en memoria/local.
- **Puntos de control:** pares `(punto_render ∈ [0,1]², punto_foto ∈ [0,1]²)` con `id` y `label`; se dibujan como marcadores. El error por punto (distancia euclídea normalizada) es **informativo de presentación**; no es una medida ni una tolerancia de ingeniería.
- **Dónde se guardan los puntos:** en la ficha local privada (p. ej. `privado\GT86\fotos-vano\comparacion.local.json`) referidos al `id` de la foto en `manifest.local.json`; en el repositorio solo habrá un fixture sintético con puntos ficticios.
- **Capturas:** las capturas de comparación con foto real son privadas (carpeta privada del propietario); para QA y docs se admiten capturas del render sin foto y, si se comparan, enmascarando/recortando matrícula y datos personales.
- **Trazabilidad:** cada ajuste de parámetros que nazca de una comparación se anota en la ficha local y en el registro de cambios del README del visor; nunca se cita una foto como fuente de un dato del pack.

## 6. Biblioteca visual privada (GT-150) — interfaz con F1

La carpeta privada (`privado\GT86\fotos-vano\`) ya tiene `LEEME.md` y `manifest.local.json` (6 fotos; sin VIN ni matrícula; declaración de uso). F1 añade, sin cambiar lo existente:

- Uso de `id`, `zona` y `encuadre` del manifiesto para listar fotos disponibles por zona en la utilidad de comparación.
- Campo opcional local (no en el repo) para los puntos de control y la cámara de comparación de cada foto.
- Lista de comprobación de cobertura por zona (qué fotos existen, cuáles faltan) mostrada al propietario; la ausencia de una foto no bloquea nada (es presentación).

## 7. Fixture sintético y pruebas exigibles

- **Fixture:** `packages/viewer-3d/test/fixtures/scene-presentation-synthetic.json` (nombre a decidir): escena mínima de caja/volumen con 2 zonas, 2 piezas, 1 ancla y 1 preset, sin fotos ni datos reales; y un caso inválido por cada regla de rechazo.
- **Pruebas propuestas (todas offline, `node --test`):**
  1. **Determinismo:** dos construcciones de la misma spec producen posiciones/normales/colores idénticos (comparación exacta y hash de geometría); repetir en dos procesos da el mismo hash.
  2. **Presupuesto:** la escena GT86 completa (todas las piezas visibles) mide ≤ 180 000 triángulos; la escena sintética ≤ su presupuesto declarado.
  3. **Rechazo de dominio:** spec con claves prohibidas o `schema` distinto → `{ ok: false }` y fallback al vano actual.
  4. **Regresión GT86:** anclas de la spec = `BAY_PART_POSITIONS` (igualdad exacta); presets = los cinco actuales; `BAY_PICK_IDS` intactos.
  5. **Separación:** el módulo del constructor de escena no importa `sim-core`, `diag-engine`, DOM, red ni el pack (ampliar la prueba de frontera existente `boundary.test.ts`).
  6. **Comparación:** función pura de proyección/error de puntos de control con valores de fixture (sin fotos) → resultado determinista.
- **Sin dependencias externas** ni cambios en `sim-core`/`pack-compiler`/packs.

## 8. Plan de ejecución de F1 (cuando se cumpla la condición de ADR-0015)

| Paso | Responsable | Entregable |
|---|---|---|
| 1. Esquema + validador + constructor de escena | `workshop-ux-3d` | Módulo(s) en `packages/viewer-3d/src/`, spec GT86 equivalente, fixture sintético, pruebas 1–5 |
| 2. Modo comparación (herramienta local) | `workshop-ux-3d` | Utilidad/dev tool con carga local de foto, puntos de control y superposición; sin fotos en el repo |
| 3. Documentación | `workshop-ux-3d` + Mavis | README del visor (§ nueva de F1), nota en `docs/06`/`docs/3d-fuentes`; este documento pasa a estado «contrato vigente» |
| 4. Verificación | Mavis (pruebas) + `qa-safety-verifier` (informe) | `npm test`, visor, `test:ui`, `validate:packs` en verde; QA sin P0/P1; sin cambios de bundle no auditados |
| 5. Cierre | Mavis | Estado en `docs/08` GT-152, ADR-0015 §6 y hoja de ruta |

**Criterio de inicio:** G1 cerrado (criterios humanos 1 y 5) o decisión expresa del propietario de paralelizar F1; y disponibilidad de subagentes o trabajo directo autorizado según propiedad. **Criterio de aceptación de F1:** esquema documentado y con fixture sintético; determinismo y presupuesto comprobados; sin reglas de dominio en el visor; sin fotos ni datos personales en el repositorio; QA sin P0/P1.

## 9. Preguntas abiertas (para el Diseñador; no bloquean este borrador)

1. ¿La especificación sustituye a la fábrica actual (`createBay(spec)` y la spec GT86 como datos) o convive con `buildBay` como adaptador que la consume?
2. ¿Los presets de cámara de la escena sustituyen a los presets actuales de `game-camera.js` o los alimentan (fuente única)?
3. ¿El modo comparación es una herramienta de desarrollo (`tools/`) o una vista oculta para autor en la app? (la primera opción evita UI de autor en v0.1).
4. ¿Se conserva la clave de caché `(pieza, estado)` o se versiona para invalidar al cambiar la spec (relacionado con P3-04/GT-155)?

## 10. Registro

- 2026-12-18 (~21:15 CET): creado este borrador por Mavis como preparación documental de F1/GT-152 (sin tocar código, bundle ni packs). Motivo: F0/GT-151 cerrada y verificada; F1 requiere G1 y la cuota del proveedor de subagentes está agotada hasta el 2026-12-22 18:15 UTC. No es normativo hasta su implementación y verificación.

## 11. Registro de implementación de F1 (2026-12-18 ~23:30 CET)

- **Contrato y validador:** `src/scene-spec.js` (esquema `garagetwin/scene-presentation@0.1`, ejes, presupuesto máximo 180 000, `FORBIDDEN_DOMAIN_KEYS` (27 claves desde GT-160) y `FORBIDDEN_DOMAIN_TERMS` (17 patrones), `validateSceneSpec(spec, { builders, maxTriangleBudget })` fail-closed, `canonicalJson` (rechaza arrays dispersos con `TypeError`)), con fixture sintético `test/fixtures/scene-presentation-synthetic.json` y casos inválidos por regla.
- **Constructor y especificación GT86:** `src/scene-builder.js` (`construirEscena(spec, estadoVisual, opciones)` puro, builders registrados, `ctx.memo`, fail-closed con `parts: []`) y `src/scenes/gt86-bay.js` (`GT86_BAY_SCENE` congelado: 5 zonas, 7 anclas = `BAY_PART_POSITIONS`, 56 piezas, variantes, 5 presets = `GAME_CAMERA_PRESETS`, licencia y aviso textualmente idénticos, presupuesto 180 000; módulo JS porque el generador de bundle no incluye JSON). `buildBay` delega en `construirVanoConRespaldo(GT86_BAY_SCENE, input)` con el vano legado (`buildBayLegado`) como respaldo fail-closed; `GAME_CAMERA_PRESETS` se deriva de la spec.
- **Equivalencia medidas:** 87 estados con geometría y presentación idénticas bit a bit a la línea base (hashes agregados `5aed0e0e…85fc1` y `129e3efa…aa9f7`; máximo 81 708 triángulos y 50 piezas; base 37 piezas / 73 964 triángulos); el fallback con specs inválidas devuelve el vano legado idéntico. `preview-out` queda intacto.
- **Comparación:** `src/compare-points.js` (punto normalizado, error euclídeo, evaluación determinista) y `src/compare-session.js` (ficha `garagetwin/local-comparison@0.1`, manifiesto local, cobertura por zona, exportación canónica); herramienta local `tools/compare.ts` + `tools/compare-page/` (arranque `node packages/viewer-3d/tools/compare.ts [--puerto 4175]`; foto solo como object URL en memoria; servidor solo 127.0.0.1 con lista blanca de rutas, Host, métodos y cabeceras de seguridad; sin acceso a `privado/`, `src/` ni `test/`; exportación solo por descarga/copia del navegador). Fixtures sintéticos `test/fixtures/manifiesto-synthetic.json` y `comparacion-synthetic.json` (sin fotos ni datos privados).
- **Respuestas a las preguntas abiertas §9:** Q1 adaptador/fábrica con la spec como orden, presencia, presentación y variantes y el legado como respaldo fail-closed; Q2 la spec es la fuente única de los presets; Q3 en F1 solo lógica pura + campo `comparison` y herramienta local en `tools/` sin UI de autor; Q4 la clave de caché `(pieza, estado)` no se versiona (geometría y presentación idénticas).
- **Pruebas y artefactos (histórico: vigentes tras GT-160; cifras vigentes tras GT-162 al final de esta sección; entre paréntesis, cifras del cierre inicial de F1):** visor `node --test \"packages/viewer-3d/test/*.test.ts\"` **194/194** (187/187; `scene-presentation.test.ts` 16 y `compare-session.test.ts` 23, además de `boundary.test.ts` ampliado); `npm test` **462/462** (454/454); `test:ui` **81/81** (80/80); `validate:packs` 0/0 (BRZ `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`, GT86 `db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28`); bundle `demo/viewer-3d.bundle.js` SHA-256 `f13246a453eea632068825ac65dd48bc2e0ebd33aab99f3f6b6f6e35d1a40d53` (682 742 bytes / 680 940 caracteres; antes de GT-160 `b12457d8…8978e`, 678 054 bytes); `preview-out` 182 PNG / 45 595 979 B intacto; 87 estados con hashes agregados sin cambios (`5aed0e0e…85fc1` y `129e3efa…aa9f7`).
- **Verificación:** Mavis en navegador real (app en `http://127.0.0.1:4173` con el bundle nuevo: GT86 fiel, 65 mallas, 0 errores de consola; herramienta de comparación con SVG y fixtures sintéticos: foto 800×500 en memoria, 3 puntos con error medio 0,0133 y máximo 0,0200, cortinilla, manifiesto con cobertura y `bajos` faltante sin bloquear, 0 errores de consola; sin fotos reales ni capturas en el workspace) y QA independiente **PASS** (0 P0/P1/P2; 9 P3 no bloqueantes, los documentales del README corregidos por Mavis, el resto en GT-160).
- **Cierre GT-160 (2026-12-18 ~23:45 CET):** resueltos y verificados los 8 P3 de código: (a) guarda «verificado»/«fiel» en `license`, etiquetas de vehículo/zonas/piezas/estados/presets y textos de `comparison`; (b) `FORBIDDEN_DOMAIN_KEYS` 27 claves (españolas normalizadas sin tildes) y `FORBIDDEN_DOMAIN_TERMS` 17 patrones acotados; (c) `canonicalJson` rechaza arrays dispersos con `TypeError`; (d) `cache-control: no-store` en 403/405/404 (incluido el 404 de lectura fallida) de `tools/compare.ts`; (e) una sola llamada a `construirEscena` compartida por `construirVanoConEscena`/`construirVanoConRespaldo`; (f) `construirEscena` consume `zones[].lifted`/`hideBelowGround` con la semántica de la tabla §4; (g) `evaluarComparacion`/`normalizarComparacion` rechazan `label` vacío; (h) licencia del favicon registrada en el SVG y en el README §27. **QA independiente PASS** (`docs/reviews/2026-12-18-reauditoria-gt160-p3-f1.md`, 21 807 bytes, SHA-256 `0d025aa398e1f4e441d50467648333def17b10d99be632f4cbc689354b870076`): 0 P0/P1/P2; 2 P3: P3-01 cifras documentales corregidas aquí; P3-02 limitación conocida (los patrones amplios de `FORBIDDEN_DOMAIN_TERMS` pueden rechazar textos de presentación legítimos futuros como «Capacidad de la bandeja (ilustrativa)»; efecto fail-closed al vano legado, sin impacto actual en GT86; vigilancia registrada en GT-161).
- **Límites:** no se usaron las fotos reales de la unidad en la verificación (solo un SVG sintético); sin fps en GPU integrada ni Firefox/WebKit; el vano sigue siendo ilustrativo y sin escala; `generado asistido — ilustrativo` es etiqueta de F2; la herramienta no mide ni calibra ni escribe en disco.

- **Actualización GT-162 (2026-12-19 ~01:10 CET):** el pulido de fidelidad visual del vano (`packages/viewer-3d/`; informe de QA `docs/reviews/2026-12-19-reauditoria-gt162-pulido-vano.md`, PASS 0 P0/P1/P2) ajustó el preset Motor de `GT86_BAY_SCENE` (`distance: 2.8`, `shiftX: 0.44`, `shiftY: 0.14`; yaw 26°, pitch 43° y `GAME_CAMERA_LIMITS.juego_motor` intactos; General, Bajos, Perfil y Marcha sin cambios), la geometría procedural y el sombreado. Línea base vigente de los 87 estados: presentación `6c597059ecc1f89b50a9b74e31627b154d4410e76d95149e0018298774d7ac23`, geometría `47141117bcef0bfcf4c2f8d10b89bcf58ccb2d1e80f97d1120d20c0878d77d89` (máx. 83 856 triángulos, 50 piezas; inicial 37 piezas / 76 112 triángulos). Bundle `0c6845febf956e0a03edee29abad5449f6117070ac44fb354b7aa106a68a9a8b` (742 180 B); `preview-out` 182 PNG / 46 897 853 B regenerado. Las cifras anteriores (`5aed0e0e…85fc1`, `129e3efa…aa9f7`, bundle `f13246a4…`/`323cd921…`, `preview-out` 45 595 979 B) quedan como histórico. El esquema, las listas de dominio (27 claves, 17 patrones) y el validador no cambian.
