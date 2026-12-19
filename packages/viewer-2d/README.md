# viewer-2d · Visor 2D esquemático del Taller

> **Vertical:** cambio de aceite y filtro · **Pack de trabajo:** `subaru-brz-zc6-2020` (Subaru BRZ 2020, ZC6, EE. UU., 6AT/FA20; `status: validated`, procedimiento `maint.oil_and_filter` en `validated` / `executable: true`).
> **Contrato:** v0.2 ([ADR-0012](../../docs/adr/ADR-0012-contrato-v0-2-bajada-retirada-soportes-y-gate-arranque-suelo.md)) · **`pack_hash`:** `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190` (edición editorial del pack del 2026-12-16) · **24 pasos** (3 opcionales).
> **Cierre de QA:** verificación de cierre de la promoción **PASS** el 2026-12-15 (`docs/reviews/2026-12-15-verificacion-cierre-promocion-brz-v0-2.md`, SHA-256 `33c1254ef518d4ca7e7ee254c5c24b71a3e4e13aece881d4da5b103490447d05`; 0 P0/P1/P2 y 3 P3 documentales no bloqueantes). **La sesión ejecutable de G1 está habilitada desde QA.**
> **Estado de este documento:** contrato del visor 2D y del asset, actualizado al estado real del pack (O-06). La UI 2D ya existe y vive en `apps/desktop` (sección 7).
> **Fecha:** 2026-12-15 · **Responsable:** Diseñador de Taller 3D (`workshop-ux-3d`).

**Contenido del paquete**

```text
packages/viewer-2d/
  README.md                  # este documento
  assets/lubrication-2d.svg  # esquema 2D original (obra del proyecto; licencia de publicación pendiente)
  assets/gt86-lubrication-2d.svg  # esquema 2D original del GT86 (sección 10; aún no copiado al pack)
  src/viewer-2d.js           # módulo de navegador: proyección del SVG (sin reglas de dominio)
```

**Convenciones de lectura**

| Marca | Significado |
|---|---|
| **[Hecho]** | Verificado en la documentación o en el pack citado. |
| **[Decisión]** | Decisión de diseño de este documento (presentación; no cambia reglas de dominio). |
| **[Pendiente]** | Falta dato, fuente, licencia, código o verificación. |

---

## 1. Alcance y estado real del pack

**[Hecho]** El pack `subaru-brz-zc6-2020` está en `status: validated` y el procedimiento `maint.oil_and_filter` en `status: validated` con `executable: true` (`vehicle-packs/subaru-brz-zc6-2020/pack.yaml`), tras la promoción controlada del 2026-12-15 (re-auditoría de la migración: PASS y veredicto separado favorable de QA) y la verificación de cierre de QA **PASS** del 2026-12-15 (`33c1254e…`).

**[Hecho]** Estado del pack con el que se ha contrastado este documento (`npm run validate:packs` → BRZ `VÁLIDO · errores=0 · avisos=0`, `pack_hash` `37ce3352…`, vigente tras la edición editorial del pack del 2026-12-16):

- **Fuentes y especificaciones:** 7 fuentes (S-011…S-017) y **24 specs = 15 `verified` / 2 `unverified` (D-12, D-13) / 0 `quarantine` / 7 `deprecated` (D-17…D-23)**. Las dos `unverified` no se usan en pasos ni en simulación.
- **Estados:** 22 (1 protegido `vehicle.supported_on_jack_stands`, 4 auxiliares de preparación y 17 de progreso).
- **Catálogo:** 9 partes, 5 herramientas (incluida `tool.jack_stands` con `safety_equipment: true`), 1 consumible y 1 asset 2D con licencia registrada.
- **Procedimiento estructurado:** `procedures/cambio-aceite-y-filtro.yaml`, **24 pasos** (3 `optional: true` de la unión del filtro), contrato v0.2: el paso 2 activa el estado protegido (`{ state: vehicle.supported_on_jack_stands, value: true }`), el paso 18 (`lower_vehicle`) lo desactiva (`value: false`) con los mismos `support_points`, los pasos 3–17 exigen la precondición protegida y los pasos 19–24 y `final_checks` llevan el gate ejecutable `vehicle.supported_on_jack_stands == false`.
- **Sin checks `measurement`:** D-05, D-06, D-07, D-14 y D-15 no declaran `tolerance` y no se inventa ninguna.

**[Hecho]** El pack **no** es una guía de taller para la unidad real ni declara equivalencia técnica con el Toyota GT86. El aviso persistente del pack sigue vigente y la UI lo mantiene visible.

## 2. Reglas que respeta este paquete

- El procedimiento manda; el visor 2D/3D es una proyección. `viewer-2d` **no importa `sim-core`**, no valida acciones, no resuelve specs, no aplica efectos ni decide seguridad.
- Todo paso ejecutable tiene binding `visual_bindings.schematic_2d` con `asset` bajo `assets/` y `node_id` existente en el SVG (`E-VISUAL-2D`); todo asset tiene origen y licencia registrados (`E-LICENSE`).
- El visor 2D es la base funcional permanente y el fallback del 3D; un fallo visual nunca bloquea la sesión (la UI cae a modo textual).
- No se inventan piezas, posiciones, pares de apriete, capacidades ni animaciones con datos técnicos no verificados.

## 3. Asset 2D: nodos enlazables

**[Hecho]** `assets/lubrication-2d.svg` es un esquema didáctico original del proyecto (sin escala, sin orientación real de montaje y sin valores técnicos), con `role="img"`, `<title>` y `<desc>`. Nodos con `class="gt-node"` y `data-gt-node`:

| `node_id` | Elemento | Uso en el procedimiento |
|---|---|---|
| `oil_circuit_overview` | Recuadro de contexto del circuito | Pasos sin pieza física única (1, 19, 20, 22 y 24) |
| `oil_filler_cap` | Tapa de llenado | Pasos 3, 16 y 17 |
| `oil_level_dipstick` | Varilla de nivel | Paso 21 |
| `oil_filter_union` | Unión del filtro | Pasos 9, 10 y 11 (opcionales) y 12 |
| `oil_filter` | Filtro de aceite | Pasos 8, 13, 14 y 15 |
| `oil_pan` | Cárter de aceite | Paso 23 |
| `oil_drain_plug_gasket` | Junta del tapón | Paso 5 |
| `oil_drain_plug` | Tapón de vaciado | Pasos 4, 6 y 7 |
| `lift_support_generic_illustrative` | Apoyo genérico **ilustrativo** (`data-illustrative="true"`) | Pasos 2 y 18 |

**[Hecho]** El SVG del pack (`vehicle-packs/subaru-brz-zc6-2020/assets/lubrication-2d.svg`) es **copia byte a byte** de `packages/viewer-2d/assets/lubrication-2d.svg` (SHA-256 `cbb255f9a49e836ae1d4c199640d824f6b900269e5d0d4fc8f5b8970ae79389f`), registrada en `assets/licenses.yaml`. El asset no se modifica desde este paquete.

## 4. Correspondencia paso → `node_id` (24 pasos, contrato v0.2)

**[Hecho]** Todos los pasos usan `asset: assets/lubrication-2d.svg`. La tabla refleja el `Procedure` compilado; no crea ni cambia nada del dominio.

| # | `id` | `action_type` | `target` | `tool` | `node_id` |
|---|---|---|---|---|---|
| 1 | `prepare_vehicle` | verify | `lift.support_points` | — | `oil_circuit_overview` |
| 2 | `place_jack_stands` | place_tool | `lift.support_points` | `tool.jack_stands` | `lift_support_generic_illustrative` (ilustrativo) |
| 3 | `remove_filler_cap` | remove | `engine.oil_filler_cap` | — | `oil_filler_cap` |
| 4 | `drain_engine_oil` | drain | `engine.oil_drain_plug` | `tool.drain_tray` | `oil_drain_plug` |
| 5 | `install_new_gasket` | install | `engine.oil_drain_plug_gasket` | — | `oil_drain_plug_gasket` |
| 6 | `install_drain_plug` | install | `engine.oil_drain_plug` | — | `oil_drain_plug` |
| 7 | `torque_drain_plug` | torque | `engine.oil_drain_plug` | `tool.torque_wrench` | `oil_drain_plug` |
| 8 | `remove_oil_filter` | remove | `engine.oil_filter` | `tool.oil_filter_wrench_sst` | `oil_filter` |
| 9 | `loosen_filter_union` (opcional) | loosen | `engine.oil_filter_union` | `tool.wrench` | `oil_filter_union` |
| 10 | `install_filter_union` (opcional) | install | `engine.oil_filter_union` | `tool.wrench` | `oil_filter_union` |
| 11 | `torque_filter_union` (opcional) | torque | `engine.oil_filter_union` | `tool.torque_wrench` | `oil_filter_union` |
| 12 | `clean_filter_seat` | clean | `engine.oil_filter_union` | — | `oil_filter_union` |
| 13 | `lubricate_filter_gasket` | lubricate | `engine.oil_filter` | — | `oil_filter` |
| 14 | `install_oil_filter` | install | `engine.oil_filter` | — | `oil_filter` |
| 15 | `torque_oil_filter` | torque | `engine.oil_filter` | `tool.oil_filter_wrench_sst` | `oil_filter` |
| 16 | `fill_engine_oil` | fill | `engine.oil_filler_cap` | — | `oil_filler_cap` |
| 17 | `install_filler_cap` | install | `engine.oil_filler_cap` | — | `oil_filler_cap` |
| 18 | `lower_vehicle_and_remove_jack_stands` | lower_vehicle | `lift.support_points` | `tool.jack_stands` | `lift_support_generic_illustrative` (ilustrativo) |
| 19 | `start_engine_for_level_check` | start_engine | `engine.oil_circuit` | — | `oil_circuit_overview` |
| 20 | `stop_engine_wait` | stop_engine | `engine.oil_circuit` | — | `oil_circuit_overview` |
| 21 | `check_oil_level` | inspect | `engine.oil_level_dipstick` | — | `oil_level_dipstick` |
| 22 | `start_engine_leak_check` | start_engine | `engine.oil_circuit` | — | `oil_circuit_overview` |
| 23 | `inspect_oil_leaks` | inspect | `engine.oil_pan` | — | `oil_pan` |
| 24 | `final_verification` | verify | `lift.support_points` | — | `oil_circuit_overview` |

**[Hecho]** El paso 12 (limpieza del asiento del filtro) no tiene nodo propio: se resalta `oil_filter_union` y el panel de pasos muestra el texto del paso para que la correspondencia no se lea como una ubicación distinta.

## 5. Nodo ilustrativo y cautela del paso 18

**[Decisión]** `lift_support_generic_illustrative` es un pictograma genérico con el texto «punto de apoyo no verificado; no usar como guía» y `data-illustrative="true"`. No representa ningún punto de apoyo, ubicación ni contacto con el vehículo: el SVG v1 no dibuja posiciones reales y ningún `node_id` de este asset es un punto de apoyo. Nunca se enlaza a `oil_pan` ni a otro nodo que sugiera una ubicación real. Cambiar el texto o el dibujo exigiría una versión 2 del asset con licencia y bindings actualizados.

**[Hecho]** El paso 18 (`lower_vehicle_and_remove_jack_stands`, `action_type: lower_vehicle`) es una **transición modelada** del contrato v0.2 (ADR-0012): el pack no contiene una maniobra verificada de bajada del vehículo con gato (S-011 p. 4 omite la elevación; S-012 p. 462 solo advierte). La UI lo marca como «transición modelada» en la lista de pasos, muestra la cautela en el detalle del paso y la incluye en el informe exportado; no debe presentarse como técnica de taller verificada.

## 6. Licencia del asset

**[Pendiente]** `assets/lubrication-2d.svg` es obra original del proyecto (Diseñador de Taller 3D, 2026-12-15). **La licencia de publicación sigue pendiente de decisión del usuario**; uso interno/local y sin redistribución. El registro veraz (origen, autor, licencia y SHA-256) está en `vehicle-packs/subaru-brz-zc6-2020/assets/licenses.yaml`.

## 7. Implementación real de la UI 2D

**[Hecho]** La UI 2D ya no es una maqueta: vive en **[apps/desktop](../../apps/desktop/README.md)** y se lanza con `node apps/desktop/server.ts` (servidor local en 127.0.0.1, sin dependencias ni red).

- La interfaz de taller de 3 zonas (trabajo, pasos y visor 2D) presenta el estado devuelto por la API JSON local y envía acciones; **toda la lógica de dominio y fail-closed se ejecuta en el servidor** invocando `packages/sim-core`.
- El módulo `src/viewer-2d.js` se sirve en `/viewer/viewer-2d.js` y la UI lo usa como proyección: `loadSchematic` para cargar el SVG del pack y `applyVisualState` para marcar nodos según el estado de los pasos. La UI pide el asset del **binding del paso mostrado** (`visual_bindings.schematic_2d.asset`) y lo recarga cuando cambia; con este pack todos los pasos usan el mismo asset.
- Si el SVG no carga o no se puede analizar, la UI muestra un **modo textual** con la lista de nodos por paso y la sesión sigue siendo usable.
- El SVG se sirve desde el pack (solo lectura, ruta `assets/<nombre>.svg` validada); no se modifica ni se copia desde aquí.

## 8. Verificación y límites

**[Hecho]** Comprobado con el pack real: los 24 `node_id` del procedimiento existen en el SVG; `npm run validate:packs` → BRZ `VÁLIDO · errores=0 · avisos=0` (`pack_hash` `37ce3352…`); las pruebas de `apps/desktop` recorren la sesión completa por la API, comprueban que los gates no se pueden saltar, el replay determinista y el informe exportable.

**[Hecho]** El camino real del visor está cubierto por `apps/desktop/test/viewer-2d.test.ts`: carga el módulo real `src/viewer-2d.js` y el SVG real del pack sobre un DOM mínimo propio (sin navegador ni dependencias) y comprueba los 9 nodos `data-gt-node`, la marca `data-illustrative="true"` de `lift_support_generic_illustrative`, el mapeo `applyVisualState` → `data-gt-state` / `data-gt-dim` / `data-gt-focus`, la lista de nodos y los rechazos del módulo (SVG vacío, no-SVG, con `script`, sin nodos, mal formado). El módulo no necesitó cambios. El DOM mínimo es un stub fiel de lo que el módulo usa; **no** cubre el dibujo real, el CSS del SVG ni el foco real en navegador.

**[Pendiente]**

- Verificación visual del render en navegador dentro del flujo de G1 (la API, el servidor y la sintaxis de los módulos sí están verificados).
- Modo examen y visor 3D progresivo (G2), siempre con fallback 2D.
- Licencia de publicación del SVG (decisión del usuario).
- Números de pieza OEM, plan e intervalo D-12/D-13 (`unverified`, no usados), licencia de S-011 para uso externo y fuente oficial Subaru para los puntos de apoyo: pendientes del pack, ajenos a este contrato.

## 9. Historial de revisiones de este documento

- **Asset 2D del GT86 (2026-12-17):** se añade la sección 10 con el esquema original `assets/gt86-lubrication-2d.svg`, sus `node_id`, la ausencia deliberada de nodos de apoyo y el texto de licencia sugerido. No se modifica el asset del BRZ ni el módulo `src/viewer-2d.js`.

- **Correcciones tras la re-auditoría de G1 (2026-12-16, `docs/reviews/2026-12-16-reauditoria-correcciones-g1-vertical-slice-2d.md`):** se actualiza el `pack_hash` a `37ce3352…` tras la edición editorial del pack (P2-N1 y P3-02, del Archivista). En `apps/desktop` se cierran P3-N1 (claves de foco del detalle del paso y estado de los `<details>`), P3-N2 (README y comentario de `styles.css`) y P3-N3 (nombres y orden de los nodos de la escena tomados del pack). El módulo `src/viewer-2d.js` y el asset no se modifican.
- **Correcciones tras la auditoría de G1 (2026-12-15, `docs/reviews/2026-12-15-auditoria-g1-vertical-slice-2d.md`):** se añade la prueba del camino real del visor (P3-07) y se documenta que la UI carga el asset del binding del paso mostrado (P3-04). El módulo `src/viewer-2d.js` y el asset no se modifican.
- **P3-04 (2026-12-15):** actualización al estado del pack tras la pasada T6.
- **Registro del PASS de G0-BRZ (2026-12-15):** PASS emitido para el estado `4b5036de…`; en aquel momento el pack y el procedimiento seguían `draft` / `executable: false`.
- **O-06 (2026-12-15):** sincronización con el estado real tras la migración al contrato v0.2, la promoción controlada y la verificación de cierre de QA (**PASS**, `33c1254e…`): `validated` / `executable: true`, `pack_hash` `37ce3352…`, **24 pasos** (3 opcionales) y sesión ejecutable de G1 habilitada. Se retiran las menciones obsoletas (T6 como estado vigente, 23 pasos, `4b5036de…`, `draft` / `executable: false` y «bloqueado para `validated`») y los wireframes ASCII que codificaban el estado previo a v0.2; se mantienen el contrato del nodo ilustrativo, la cautela del paso 18, la licencia pendiente del SVG y la regla de que el visor no importa `sim-core`, y se añade la sección 7 con la implementación real en `apps/desktop`.

---

## 10. Asset 2D del pack GT86 (`assets/gt86-lubrication-2d.svg`)

**[Hecho]** `assets/gt86-lubrication-2d.svg` (11 253 B, SHA-256 `4e2ec14cc02a8abfc3cac61d3c490e06db2921a1492b15b2ca372cb4b1c8c988`) es un **esquema 2D original** del cambio de aceite y filtro del **Toyota GT86 (ZN6)** del pack `toyota-gt86-zn6`, creado el 2026-12-17 por el Diseñador de Taller 3D. Es una **obra distinta** del asset del BRZ: no reutiliza su SVG ni su composición, y **no reproduce ni calca** ninguna ilustración de la biblioteca Toyota TechDoc (los temas de `RM2098-ES` se han consultado solo como referencia de qué elementos intervienen; el dibujo, la composición y el estilo son propios).

**[Hecho]** Es un **esquema de relaciones, sin escala y sin posiciones reales de montaje**: no afirma dónde está cada pieza en el vehículo, no dibuja puntos de apoyo ni de gato y no contiene ningún valor técnico (ni pares, ni capacidades, ni números de pieza). El recorrido de la banda del circuito es esquemático y el propio SVG lo dice («no describe el circuito real»).

**[Hecho]** Nodos enlazables (`class="gt-node"`, con `id` y `data-gt-node`; una sola definición por nodo):

| `node_id` | Elemento dibujado | Significado |
|---|---|---|
| `oil_circuit` | Banda superior con el recorrido del circuito | Nodo de contexto para pasos sin pieza física única (arranque, parada, comprobaciones finales); el recorrido es esquemático |
| `oil_filler_cap` | Tapón de llenado de aceite (tapón con cuello sobre el bloque) | Punto de llenado y de cierre del circuito de llenado |
| `oil_level_dipstick` | Varilla de nivel (varilla con anilla) | Comprobación del nivel de aceite |
| `oil_filter_union` | Unión del filtro de aceite (racor entre el bloque y el filtro) | Asiento de montaje del filtro; limpieza de la superficie de instalación |
| `oil_filter` | Filtro de aceite (cartucho cilíndrico) | Extracción e instalación del filtro |
| `oil_pan` | Cárter de aceite (bandeja bajo el bloque) | Depósito de aceite; inspección de fugas |
| `oil_drain_plug_gasket` | Junta del tapón de vaciado (anillo) | Junta nueva del tapón |
| `oil_drain_plug` | Tapón de vaciado (espiga roscada con cabeza hexagonal) | Vaciado e instalación del tapón |

**[Decisión]** El asset **no incluye ningún nodo de apoyo, gato ni soportes**. El pack GT86 sigue sin spec verificada en `lift.support_points.*` (condiciones residuales P2-03 y P2-04 de G0-GT86) y la elevación está bloqueada: dibujar un punto de apoyo sería inventar una posición no verificada.

**[Decisión]** El asset usa `id` **y** `data-gt-node` con el mismo valor porque el compilador exige `id="<node_id>"` (`E-VISUAL-2D`) y el módulo `src/viewer-2d.js` lee `data-gt-node`. Cada `node_id` está definido **una sola vez** como elemento; la cadena aparece además en el `<desc>` por accesibilidad.

**[Pendiente]** El asset **todavía no está en el pack**: lo registra el Archivista en `vehicle-packs/toyota-gt86-zn6/assets/` con su entrada en `assets/licenses.yaml`, y los `visual_bindings.schematic_2d` del procedimiento migrado a v0.2 deberán apuntar a `assets/gt86-lubrication-2d.svg` con estos `node_id`. Hasta entonces, ningún paso del pack GT86 lo referencia.

**[Pendiente]** Verificación visual del render en navegador. Lo comprobado el 2026-12-17: XML bien formado (parser XML real), declaración XML de cabecera, UTF-8 sin BOM, saltos LF, los 8 `node_id` definidos una sola vez cada uno, `role="img"` con `<title>` y `<desc>`, y ausencia de `script`, `image`, `use`, `foreignObject`, `href`, `url(` y `@import`.

### 10.1 Texto de licencia sugerido (para `assets/licenses.yaml` del pack GT86)

```yaml
- asset: "assets/gt86-lubrication-2d.svg"
  origin: "Obra original del proyecto GarageTwin (esquema 2D de relaciones del cambio de aceite y filtro del Toyota GT86 ZN6), creada el 2026-12-17 por el Diseñador de Taller 3D (workshop-ux-3d). Dibujo, composición y estilo propios: no reutiliza el SVG del BRZ ni reproduce ilustraciones de la biblioteca Toyota TechDoc; sin elementos de terceros y sin valores numéricos del vehículo. Ruta de origen: packages/viewer-2d/assets/gt86-lubrication-2d.svg."
  author: "Diseñador de Taller 3D (workshop-ux-3d) del proyecto GarageTwin"
  license: "Obra original del proyecto GarageTwin; uso interno/local; licencia de publicación pendiente de decisión del usuario (sin licencia pública elegida; no redistribuir)"
  notes: "Esquema sin escala, sin posiciones reales de montaje, sin puntos de apoyo y sin valores técnicos; el recorrido del nodo oil_circuit es esquemático y no describe el circuito real. Registro veraz: el compilador no valida que la licencia sea real y no se inventa una licencia pública."
  sha256: "4e2ec14cc02a8abfc3cac61d3c490e06db2921a1492b15b2ca372cb4b1c8c988"
```

**[Pendiente]** El texto es una propuesta: el registro definitivo (y el `sha256` vigente si el asset cambia) lo hace el Archivista en el pack.

