# packages/viewer-3d · Visor 3D del GT86 (modelo fiel por defecto)

> **Ámbito:** visores 2D/3D (capa de presentación). **Responsable:** Diseñador de Taller 3D (`workshop-ux-3d`).
> **Fecha:** 2026-12-17. **Estado:** prototipo jugable, sin integrar en `apps/desktop` y **sin verificar en un navegador real** (ver §9 y §14.2).
> **Origen:** decisión del usuario (2026-12-15/16) de que el visor 3D parta del **coche completo por zonas** (`docs/02-diseno-producto.md:82`, `docs/04-hoja-de-ruta.md` §5).
> **Fase 3D-2 (2026-12-17):** tras la captura del prototipo de fase 1 («cualquier parecido con la realidad es mera coincidencia»), se ha reconstruido la geometría del GT86 con proporciones de referencia y con las cotas de la biblioteca Toyota TechDoc que se documentan en §3.

## 1. Qué es y qué no es

- **Es** un visor 3D propio, sin dependencias, que muestra por defecto el **modelo fiel de terceros (CC BY 4.0)** del GT86 con presets de cámara y hotspots de pieza, y cae al modelo técnico por zonas o al modo 2D esquemático cuando falta el modelo fiel, WebGL o el rendimiento baja.
- **No es** el núcleo: no valida acciones, no calcula especificaciones, no aplica efectos ni decide seguridad. Recibe una escena y una selección y las presenta (ADR-0004, decisión 4).
- **No es una referencia de taller.** El modelo es **ilustrativo y sin escala**: las proporciones siguen cotas de referencia, pero las posiciones de los marcadores son **aproximadas** y no deben usarse como guía. El aviso sigue en la cabecera de la demo, en el estado del visor, en la etiqueta accesible de cada marcador y en la nota del marcador seleccionado.
- **La escena del pack sigue sin cargar GLB.** La escena es procedural (geometría generada por código). El contrato de `visual_bindings.model_3d` se resuelve contra los nodos de la escena y sigue cayendo a 2D si el asset no se puede comprobar (§5).
- **El modelo fiel es la vista principal.** El visor trae un cargador propio de GLB/glTF 2.0 binario (§13); la demo lo carga solo al abrir y lo activa con una vista general 3/4 propia (§13.7 y §14). No procede de ningún binding del pack y no tiene zonas ni marcadores del proyecto: sobre él solo se pintan hotspots de pieza con posiciones aproximadas. El modelo técnico y el modo 2D siguen siendo el fallback.

## 2. Cómo ejecutarlo

Requisitos: Node.js ≥ 26 para el servidor; para la demo, cualquier navegador con WebGL (si no lo tiene, verá el modo 2D). No hay `node_modules` ni instalaciones. **El modelo fiel se carga solo al abrir** (37 MB desde la biblioteca privada del workspace, servidos por `tools/serve.ts`); sin servidor, la página cae al modelo técnico y lo dice.

```bash
# Opción A · servidor local (solo 127.0.0.1, sin red, no escribe en disco)
node packages/viewer-3d/tools/serve.ts          # http://127.0.0.1:4174/
node packages/viewer-3d/tools/serve.ts 4500     # otro puerto

# Opción B · sin servidor: abrir packages/viewer-3d/demo/index.html con doble clic
# (usa demo/viewer-3d.bundle.js, un script clásico; los módulos ES no funcionan con file://)

# Regenerar el bundle si se cambia src/ (una prueba avisa si queda desincronizado)
node packages/viewer-3d/tools/build-bundle.ts

# Vista previa sin navegador (herramienta de desarrollo, ver §4): escribe PNG en la carpeta indicada
node packages/viewer-3d/tools/preview.ts packages/viewer-3d/preview-out
```

La raíz `http://127.0.0.1:4174/` **redirige (302) a `/demo/index.html`** conservando la query: en la URL raíz los recursos relativos de la página (`viewer-3d.bundle.js`, `demo.css`, `demo.js`) resolverían a `/…` y darían 404. `/demo` y `/demo/` redirigen igual.

Enlaces directos a un estado (útiles para compartir o para capturar pantallas):

| Parámetro | Ejemplo | Efecto |
|---|---|---|
| `zona` | `?zona=interior` | Selecciona la zona y su vista inicial |
| `vista` | `?vista=arriba` | Cambia la vista de la zona activa |
| `marcador` | `?marcador=tapon_vaciado` | Selecciona el marcador y lleva la cámara a él |
| `modo` | `?modo=2d` | Fuerza el modo 2D esquemático |
| `fallback` | `?fallback=1` | No carga el modelo fiel y muestra el modelo técnico (con `zona`, `vista` y `marcador`) |

## 3. Fidelidad del modelo y fuentes (fase 3D-2)

La geometría es **propia y procedural** (`src/gt86-model.js`): 33 secciones transversales con pasos de rueda recortados, más piezas añadidas (motor, transmisión, travesaños, escape, depósito, ruedas, interior). Las ilustraciones y tablas de la biblioteca se han usado **solo como referencia de modelado**: no se copian a `docs/` ni a assets redistribuibles, y aquí se citan por tema e imagen.

### 3.1 Cotas de referencia (`DIMENSIONS`, en metros)

| Cota | Valor | Origen | Estado |
|---|---|---|---|
| Batalla | 2,570 | BRM-ES `rm1000000011dms` (S-017), tabla «Batalla»: 2570 mm (101,18 in.) | Dato de la biblioteca |
| Neumático | Ø 0,6253 × 0,215 | 215/45R17 de la unidad (ficha S-013; `vehicle-packs/toyota-gt86-zn6/vehicle.yaml:50`); el diámetro es el cálculo de la designación | Neumático verificado en el pack; diámetro derivado |
| Llanta | Ø 0,4318 | 17×7,5J (S-013) | Verificado en el pack |
| Largo / ancho / alto | 4,240 / 1,775 / 1,285 | Referencia pública del modelo; **no está en la biblioteca** | Orientación sin fuente en el repositorio |
| Voladizos delantero / trasero | 0,860 / 0,810 | Referencia pública | Orientación |
| Vías delantera / trasera | 1,520 / 1,540 | Referencia pública | Orientación |
| Altura libre | 0,125 | Referencia pública | Orientación; sitúa la línea de datos del BRM sobre el suelo |

### 3.2 Puntos de la biblioteca (`REFERENCE_POINTS`)

Se han leído de la planta de la parte inferior de la carrocería (**BRM-ES `rm1000000011dms`, figura `K139442E01`**) y de la vista lateral (**`K139443E01`**). `x` es la distancia a la línea cero M/m (orificio estándar del refuerzo del piso delantero); `y` es la altura sobre la línea de datos del BRM; `z` es el semiancho.

| Punto | x (mm) | y (mm) | z (mm) |
|---|---|---|---|
| Orificio estándar del refuerzo del piso delantero (M, m) | 0 | 75 | 418 |
| Tuerca de instalación de la cubierta inferior (A, a) | 2033 / 2046 | 100 | 506 |
| Orificio de instalación de la suspensión trasera (Q, q) | 991 | 466 | 530 |
| Orificio estándar del larguero del piso trasero (S, s) | 1478 | 339 | 427 |

**Límites de esta lectura:** las cifras están en las líneas de cota de la planta; la correspondencia con cada símbolo se ha hecho por posición y por el nombre de la tabla del tema. Para estos cuatro puntos es coherente con el dibujo, pero **no se ha verificado símbolo a símbolo**. La posición de los ejes respecto a la línea cero es una **estimación de modelado**: ≈1,64 m por delante y ≈0,93 m por detrás (dos lecturas independientes de la planta y de la vista lateral, normalizadas a la batalla oficial), con una incertidumbre de varias decenas de milímetros.

### 3.3 Qué se ha usado para cada bloque de geometría

| Bloque | Qué se ha tomado | Localizador | Estado |
|---|---|---|---|
| Proporciones generales | Largo, ancho, alto, voladizos y vías | Referencias públicas (§3.1) | Orientación |
| Batalla y ruedas | 2570 mm; 215/45R17 | BRM-ES `rm1000000011dms`; S-013 | Dato |
| Anchos de carrocería | 1389–1465 mm entre marcas del panel oscilante; 1091 mm entre esquinas del techo; 1512 mm entre bisagras del capó | BRM-ES `rm1000000011dmp` (`K139438E01`); `rm1000000011dmo` (`K139437E01`) | Dato; el modelo lo respeta de forma cualitativa (semiancho de techo 0,55–0,565 m) |
| Alturas de la carrocería | 745 mm de la bisagra del capó sobre la línea de datos; 100 mm de la cubierta inferior; 75 mm del piso delantero | BRM-ES `rm1000000011dmo` (`K139437E01`); `rm1000000011dms` (`K139443E01`) | Dato; el perfil lateral del modelo es una aproximación que las respeta a grandes rasgos |
| Perfil lateral (morro, capó, parabrisas, techo, luneta, maletero) | Forma de cupé fastback 2+2 | Decisión de modelado orientada por las proporciones públicas | Aproximado |
| Pasos de rueda | Arco de 0,36 m centrado en cada eje | Decisión de modelado (radio del neumático + 45 mm) | Ilustrativo |
| Travesaño trasero | Semianchos de la figura: 1060 (casquillos), 786, 722, 604, 439 y 854 mm | BRM-ES `rm1000000011dmv` (`K139447E01`) | Dato; el modelo usa una viga de ±0,40 m y apoyos laterales |
| Travesaño delantero y motor | Tuercas de instalación a 1230–1279 y 781–986 mm por delante de la línea cero: el travesaño queda **detrás** del eje delantero, bajo la campana | BRM-ES `rm1000000011dms` (`K139442E01`) | Lectura aproximada; el modelo lo sitúa 0,30–0,65 m detrás del eje |
| Puntos de apoyo | Cuatro, en el faldón: ≈0,52 m detrás del eje delantero, ≈0,60 m delante del trasero, semiancho ≈0,72 m | RM2098-ES `rm1000000011bnh` (`D105260E01`) | Lectura de ilustración sin escala |
| Posiciones de gato | Dos, en el centro: ≈0,40 m por delante del eje delantero y en el eje trasero | RM2098-ES `rm1000000011bnh` (`D105260E01`) | Lectura de ilustración sin escala; orientación deducida (ver §3.4) |
| Filtro de aceite y unión | En la tapa de distribución (frente del motor), **lado izquierdo** del vehículo (−Z), junto a la boca de llenado (modelado en `z = −0,18`; GT-151) | RM2098-ES `rm1000000011c44` (`U146691E03`) + fotos privadas de la unidad (GT-151, solo presentación) | Aproximado (presentación); el lado izquierdo se calibra visualmente con las fotos, no es un dato verificado del pack |
| Tapa de llenado | Sobre la culata del lado **izquierdo (−Z)**, hacia el frente, junto a la tapa redonda negra del filtro (GT-151) | RM2098-ES `rm1000000011c44` (`U146691E03`) + fotos privadas de la unidad (GT-151, solo presentación) | Aproximado (presentación); lado según la foto de la unidad, no es un dato verificado del pack |
| Tapón de vaciado | En el cárter n.º 2, en el tercio delantero del cárter | RM2098-ES `rm1000000011c44` (`U146691E03`) | Lectura de ilustración oblicua |
| Batería, caja de aire, caja de fusibles, resonador, torretas, barra de torretas, depósitos de frenos y refrigerante, alternador, varilla, radiador, soporte frontal, asientos, escape | Formas esquemáticas; disposición y lados orientados por las fotos privadas de la unidad (GT-151, ver §24, solo presentación) | Decisión de modelado | Ilustrativo (aproximado, sin escala) |

### 3.4 Orientación de la figura `D105260E01`

La ilustración no indica dónde está el frente. Se ha deducido que el frente está a la **izquierda** porque: el símbolo de centro de gravedad queda más cerca del eje izquierdo (≈34 % de la batalla, frente al ≈66 % de la otra lectura); la caja entre las ruedas de ese lado encaja con el motor situado detrás del eje; la caja del extremo opuesto encaja con el silenciador trasero; y la vista en planta `D105083E02` tiene la misma orientación. **Es una inferencia, no una verificación.** Si se confirmara la orientación contraria, las dos posiciones de gato cambiarían de sentido (la delantera pasaría al eje delantero y la trasera 0,4 m por detrás del eje trasero); los cuatro puntos de apoyo no cambian.

### 3.5 Nivel de fidelidad alcanzado

- **Sí:** las proporciones globales (largo, ancho, alto, batalla, vías y neumático) se respetan en el modelo con un margen de 1 mm, y hay pruebas que lo comprueban. La silueta es la de un cupé fastback 2+2: morro largo y bajo, cabina retrasada, techo bajo, luneta en caída, trasera corta, pasos de rueda recortados, faros, parrilla, pilotos y espejos reconocibles.
- **No:** no es el modelo «exacto». Las superficies son planas por tramos; el parabrisas no tiene curvatura en planta; no hay líneas de puerta ni de capó; el interior y los bajos son esquemáticos; las posiciones de los marcadores son aproximadas.
- **Pendiente (3D-3):** el salto a alta fidelidad con un modelo externo (CC-BY o escaneo con licencia registrada) y nodos por zona. Hasta entonces, este modelo sigue marcado como ilustrativo y sin escala.

## 4. Arquitectura

```text
src/                    lógica pura (Node)            navegador
  math3d.js             vec3, mat4, cámara, rayos ──┐
  geometry.js           primitivas low-poly           │
  gt86-model.js         escena de demostración ──────┤
  scene.js              zonas, selección, pose ──────┼─> viewer.js ──> renderer-webgl.js (WebGL1 propio)
  picking.js            rayo-triángulo en CPU ───────┤      │
  schematic2d.js        esquema lateral + SVG ───────┤      └──> overlay HTML (botones) + estado (aria-live)
  layout.js             etiquetas sin solapes         │
  perf.js               umbral de degradación ───────┤
  bindings.js           visual_bindings.model_3d ────┘
  index.js              API pública
demo/                   index.html + demo.js + bundle generado
tools/                  build-bundle.ts · serve.ts · preview.ts (rasterizador de vista previa, solo desarrollo)
test/                   node:test (TypeScript por type stripping)
```

- **Sin Three.js ni React Three Fiber:** no hay dependencias vendorizadas en el monorepo, así que el renderizador es WebGL1 directo (un programa de triángulos con color por vértice y sombreado plano, otro de líneas para la rejilla y la caja de la zona activa). Dibuja a demanda: solo hay fotogramas cuando cambia algo.
- **Picking en CPU:** el clic se resuelve con un rayo contra los triángulos de la escena (3 632 triángulos, 74 piezas). Es determinista y se prueba en Node; no necesita framebuffer de color.
- **El visor es agnóstico del vehículo.** `createGt86Scene()` es solo un proveedor de datos de demostración: el Toyota GT86 (ZN6) que pidió el usuario. El pack de trabajo del proyecto es el Subaru BRZ 2020; la escena no lee nada de ningún pack.
- **Contrato de escena** (lo que consume el visor): `{ id, vehicle, illustrative, scale, notice, license, assets[], initialZoneId, poses, defaultCamera, zones[], parts[], markers[] }`. Zona: `{ id, label, description, pose, ghost[], hotspot, views[{ id, label, ghost[], camera }] }`. Pieza: `{ id, zone, label, role, pose, color, geometry }`. Marcador: `{ id, zone, view, partId, label, position, illustrative, note, focusDistance }`.
- **Constantes de modelado** que exporta `src/gt86-model.js`: `DIMENSIONS`, `REFERENCE_POINTS`, `AXLE_FRONT_X`, `AXLE_REAR_X`, `NOSE_X`, `TAIL_X`, `STATIONS`, `LOFT_PARTS`, `SEGMENT_REGIONS`, `WHEELS`, `SUPPORTS`.

### API

```js
import { createViewer3D, createGt86Scene } from "./packages/viewer-3d/src/index.js";

const scene = createGt86Scene();
const viewer = createViewer3D({
  container: document.getElementById("visor"),
  scene,
  animate: true,                       // false o prefers-reduced-motion: sin transiciones de cámara
  perf: { thresholdMs: 50, windowSize: 30, minSamples: 20 },
  onSelectionChange(selection, description) {},
  onModeChange(mode, reason) {},       // reason: inicial | usuario | webgl | rendimiento | contexto
});

viewer.selectZone("interior");
viewer.selectView("arriba");
viewer.selectMarker("tapon_vaciado");
viewer.clearMarker();
viewer.focusSelection();
viewer.resetCamera();
viewer.setMode("2d");                  // "3d" | "2d"
viewer.setSimulateSlow(true);          // solo para probar la degradación
viewer.getState();                     // modo, selección, cámara y rendimiento
viewer.destroy();
```

## 5. Enlace con `visual_bindings.model_3d` del pack

**Estado verificado (2026-12-17):** ningún pack de `vehicle-packs/` declara `model_3d`. El esquema (`docs/schemas/vehicle-pack.v0.2.schema.json`, `visualBinding3d`) define `asset` (GLB bajo `assets/`), `node_id`, `clip?` e `illustrative?`, y no admite otros campos.

Cómo lo trata el prototipo (`src/bindings.js`):

1. Un `node_id` puede señalar una **zona**, una **pieza** o un **marcador** de la escena. No hacen falta campos nuevos en el esquema.
2. La ruta `asset` se comprueba con el mismo patrón del esquema (relativa a `assets/`, sin `..` ni `//`).
3. **Fail-closed:** si la escena no declara ese asset, el nodo no existe o la ruta no es válida, el resultado es `{ ok: false, code: "E-VISUAL-3D", reason, fallback: "2d" }`. El visor no afirma que un asset exista si no lo ha comprobado. Nunca lanza y nunca bloquea.
4. La validación con autoridad (`E-VISUAL-2D`, `E-VISUAL-3D`, `E-LICENSE`) sigue siendo del compilador del pack; esto es solo una comprobación de presentación.

La demo incluye una tabla con ejemplos ficticios para ver los cuatro desenlaces. **No procede de ningún pack.**

## 6. Licencia y origen de los modelos

- Toda la geometría del **modelo técnico** es **original y procedural**, generada por código de este paquete. No procede de terceros, de Toyota ni de ningún videojuego, y no reutiliza ilustraciones de la biblioteca privada (que solo sirven de referencia para modelado propio).
- El **modelo fiel** es una obra de terceros con licencia **CC BY 4.0**, atribuida en la página de la demo y en §13. No se copia al paquete: se sirve desde la biblioteca privada del workspace.
- La biblioteca Toyota TechDoc (BRM-ES, S-017; RM2098-ES, S-014) es de uso personal y no redistribuible: de ella solo se toman cifras y disposiciones, citadas por tema e imagen en §3.
- No hay logotipos, matrículas, VIN ni datos reales.
- Uso interno; sin licencia pública elegida. No redistribuir.
- Cuando exista un asset 3D real, deberá tener su entrada de licencia y origen en el pack (`E-LICENSE`), igual que un SVG o un GLB.

## 7. Degradación a 2D

| Situación | Qué hace el visor |
|---|---|
| WebGL no disponible al arrancar | Arranca en 2D con el aviso «WebGL no está disponible» |
| Contexto WebGL perdido | Cambia a 2D con aviso |
| Media de intervalo entre fotogramas > umbral (50 ms, 20 muestras) durante la interacción | Cambia a 2D con aviso; se puede volver a 3D, que reinicia las muestras |
| La persona usuaria pulsa «Usar modo 2D» | Cambia a 2D |

En 2D se puede elegir zona y marcador, ver etiquetas y el estado; no hay cámara. Un error del 3D nunca es un bloqueo de dominio.

## 8. Rendimiento

- **Objetivo** (ADR-0004, decisión 11): 60 fps a 1080p con GPU integrada y degradación automática por debajo del umbral. **No está medido.**
- El visor dibuja a demanda (no hay bucle continuo), limita `devicePixelRatio` a 2 y el umbral de degradación es **provisional**: hay que calibrarlo con un benchmark reproducible en el equipo de referencia antes de G2.
- La escena de demostración es ligera (3 632 triángulos, 74 piezas, una llamada de dibujo por pieza; una prueba fija el techo en 5 000 triángulos y 110 piezas); eso no sustituye a la medición.

## 9. Límites y riesgos

**Verificado en esta sesión (2026-12-17)**

- 71 pruebas propias en Node (`node --test`): lógica pura (30), proporciones del modelo (10), controlador con DOM mínimo y WebGL simulado (8), demo + servidor (4), cargador GLB (12) y modelo externo en el controlador (7).
- `npm test` 271/271 y `npm run test:ui` 43/43. Las pruebas del visor ya entran en el script `test` de `package.json`.
- Servidor de la demo: sirve `demo/` y `src/` con CSP y `X-Frame-Options`, 404 fuera de esas carpetas y 403 con `Host` ajeno; `/` redirige con 302 a `/demo/index.html` y los recursos de la página se sirven con 200 (comprobado contra el servidor real en un puerto efímero).
- **Arranque del demo con callbacks síncronos:** `createViewer3D` notifica la selección y el modo iniciales **antes de devolver** el visor. `demo/demo.js` resuelve todos los elementos del DOM antes de crear el visor; una prueba carga el `demo.js` real con el bundle real y un doble de `createViewer3D` que invoca los callbacks de forma síncrona.
- **Vista previa sin navegador:** `tools/preview.ts` rasteriza la escena (z-buffer, sombreado plano, el mismo modelo de luz del renderizador WebGL) en siete vistas PNG que se han revisado a ojo: lateral, frontal 3/4, trasera 3/4, cenital, bajos, vano motor e interior. Sirve para comprobar la geometría; **no sustituye a un navegador** (no compila shaders ni prueba la maquetación).
- Los ficheros del paquete usan LF y UTF-8 sin BOM (una prueba lo comprueba).

**No verificado**

- **Render real en navegador.** El **modelo técnico** y el **modelo fiel** se han visto en un navegador real (Mavis, 2026-12-17): el fiel se cargaba y se dibujaba, pero heredaba la vista «Desde abajo» de la zona técnica y se veía oscuro, y el estado seguía mostrando los textos de zona, vista y soportes. Corregido en esta pasada (§13.7); **falta volver a verificarlo en un navegador** y medir rendimiento, maquetación y contraste con la luz nueva.
- **Apertura por doble clic (`file://`).** El bundle está preparado para ello, pero no se ha probado en un navegador.
- **Posiciones de los marcadores.** Son aproximadas (§3.3) y **no están acreditadas por ninguna fuente**. Estado real del pack GT86 (2026-12-17): está **en reactivación** (ADR-0013) con la biblioteca Toyota TechDoc registrada como fuentes S-014…S-020 y **G0-GT86 cerrado con PASS** de QA (`docs/reviews/2026-12-17-verificacion-final-cierre-g0-gt86.md`); su spec `lift.rm2098_lift_precautions` está `verified` y las ilustraciones de puntos de elevación y sujeción (RM1000000011BNH: `D103831E01`, `D105260E01`, `D105083E02`, `D105261E01`) están localizadas y revisadas visualmente, y el pack **ya registra las posiciones** en la spec `lift.support_points.jack_stand_locations_rm2098` (descripción de posiciones **sin coordenadas**; la ilustración no se reproduce; su estado de verificación lo fija el pack y la UI lo deriva de la API, sin que el visor lo decida). **Las coordenadas de los marcadores de la escena no proceden de esa spec**: siguen siendo ilustrativas y no deben usarse como guía de taller (condición C-07/P2-04, §15.1).
- **Lado de la tapa de llenado, posición del tapón de vaciado y orientación de `D105260E01`.** Son lecturas de ilustraciones oblicuas o sin escala (§3.3 y §3.4).

**Otros límites**

- El modelo fiel solo se ha comprobado con el cargador en Node (estructura, recuentos y colocación): **su dibujo en un navegador no está verificado** (§13).
- Sin animaciones, sin vista explosionada, sin física.
- Táctil: solo arrastre de un puntero (no hay pellizco para zoom).
- Las etiquetas se apilan sin líneas guía.
- El modelo es el GT86 mientras el pack de trabajo es el BRZ; no se declara equivalencia.

## 10. Enmienda propuesta a ADR-0004 (para el Arquitecto del Simulador)

No se ha tocado `docs/`. Se propone que el Arquitecto valore añadir a la ADR-0004:

1. **Coche completo por zonas.** La decisión 2 dice que las escenas se organizan por subconjunto «no como un coche completo con detalle innecesario». La decisión del usuario (2026-12-15/16) parte del coche completo por zonas. Enmienda propuesta: admitir un **activo de vehículo completo de bajo detalle con nodos de zona** como punto de entrada del 3D, con subconjuntos de detalle cargados bajo demanda. Condiciones: los nodos de zona son solo de presentación; el binding sigue siendo `model_3d` con `asset` y `node_id`; un nodo inexistente produce `E-VISUAL-3D` y fallback a 2D; retirar el activo no cambia IDs de dominio.
2. **Renderizador propio sin dependencias.** `docs/03-arquitectura.md` §3 recomienda Three.js + React Three Fiber + Drei. Mientras no haya dependencias vendorizadas, se propone admitir un **renderizador WebGL propio** como alternativa válida, con la condición de que la API del visor (`createViewer3D`) no dependa del motor de render y de que el 2D siga siendo obligatorio.
3. **Geometría procedural como asset.** La geometría generada por código del proyecto es un asset a efectos de licencia y origen, y debe registrarse igual que un GLB. Mientras no derive de documentación, se marca como ilustrativa.
4. **Resolución de `node_id` sin cambio de esquema.** `node_id` puede señalar una zona, una pieza o un marcador. No cambia `visualBinding3d` (v0.1/v0.2), así que no requiere migración.
5. **Fail-closed en el visor.** El visor no da por bueno un binding 3D cuyo asset no puede comprobar; cae a 2D con aviso.
6. **Umbral de rendimiento provisional.** Hasta que exista el benchmark de la regla verificable 7, el umbral de degradación es configurable y provisional.

## 11. Pruebas

```bash
node --test --test-reporter=spec "packages/viewer-3d/test/*.test.ts"   # 153 pruebas
```

| Fichero | Qué cubre |
|---|---|
| `test/scene.test.ts` | Zonas, piezas y geometría válida; marcadores ilustrativos y sin valores técnicos; selección inmutable; pose y piezas atenuadas; marcadores dentro de pantalla en tres tamaños; esquema 2D; etiquetas sin solapes; degradación; bindings |
| `test/bay.test.ts` | Vano motor y piezas de lubricación (ver §16–§18, §21 y §24): geometría procedural propia, válida, determinista y en presupuesto; estado visual recibido (no decidido); elevación; picking por CPU; separación del capó; detalle por pieza; anclas de hotspots; herramienta del paso 9; **disposición GT-151 sin espejo lateral y piezas dominantes (4 conductos, 2 bobinas por bancada, batería/caja de aire/varilla/depósitos en su lado, sin logotipos)**; envolvente real del hueco (cuña del morro) y ausencia de caras coplanares solapadas |
| `test/bay-viewer.test.ts` | Integración del vano y de la herramienta en mano con el controlador del visor: dibujo con capó abierto, estado de sesión, gestos (incluida la retirada del gesto de otra pieza al cambiar de paso), picking, encuadre y **modo exhibición** (giro lento de cámara, parada al interactuar, 2D y movimiento reducido) (ver §18 y §23) |
| `test/consumables.test.ts` | Consumibles, residuos y orden del taller (§23): solo se construyen con su bandera; piezas propias PBR en el suelo fuera de la carrocería; no suben con el elevador; determinismo; sin cifras ni valores de aceite; presupuesto del vano |
| `test/game-camera.test.ts` | Presets de cámara del modo juego: encuadre en la zona libre del HUD (1280×720), legibilidad del vano, materiales, límites de órbita/zoom por preset y despeje del ojo frente a carrocería y capó abierto (§17, §19, §21) |
| `test/workshop.test.ts` | Escena de taller y elevador: estado de la escena (`resolveWorkshopState`), entorno procedural detallado (presupuesto `WORKSHOP_TRIANGLE_BUDGET`), materiales PBR por vértice y emisivos, sombreado del suelo (manchas y sombra de contacto), carro móvil del elevador que sube/baja, animación ilustrativa con/sin movimiento reducido, 11 herramientas en el carro con resaltado, fail-closed, API del controlador y fallback 2D (ver §16 y §22) |
| `test/proportions.test.ts` | Cotas de referencia coherentes; largo, ancho y alto del modelo; batalla, vías y neumático; silueta de cupé fastback; reparto de la carrocería sin huecos ni solapes; pasos de rueda; puntos de la biblioteca; bajos y marcadores sobre su pieza; apoyos y posiciones de gato; presupuesto de triángulos y piezas |
| `test/math-picking.test.ts` | mat4 y proyección; cámara orbital y límites; coherencia rayo-proyección; rayo-triángulo y rayo-AABB; picking de marcadores, piezas atenuadas y pose; oclusión |
| `test/boundary.test.ts` | Sin imports del núcleo, del compilador, de Three.js ni de red; sin vocabulario de reglas de dominio; LF y sin BOM; bundle sincronizado; bundle evaluable sin DOM; escena determinista; rutas y `Host` del servidor |
| `test/demo.test.ts` | `demo/demo.js` real + bundle real con un doble de `createViewer3D` que invoca los callbacks de forma síncrona: orden de resolución del DOM, primer pintado sin error, panel del hotspot, reenvío de presets, color y estado de sesión, fallback sin servidor, `?fallback=1` y `?modo=2d`, y mensaje claro si falta un elemento; servidor real: `/` redirige (302) a `/demo/index.html` conservando la query y los recursos de la página cargan con 200. **No sustituye a una verificación en navegador.** |
| `test/faithful.test.ts` | Lógica pura del modelo fiel: aspecto por nombre de los 12 materiales del GLB (pintura configurable, cristal translúcido, goma mate, pilotos emisivos), hotspots construidos desde los marcadores del modelo técnico en pose de suelo y marcados como aproximados, estado de sesión sin inventar estados, y los ocho presets de cámara dentro de los límites |
| `test/viewer-dom.test.ts` | Controlador con DOM mínimo y WebGL simulado: arranque, overlay, teclado, puntero y clic, modo 2D, sin WebGL, degradación y `destroy`. **No sustituye a una verificación en navegador.** |
| `test/glb.test.ts` | Cargador GLB: cabecera y chunks, rechazos, accesores con y sin `byteStride`, índices de 8 y 16 bits, jerarquía de nodos, primitivas no TRIANGLES, normales por cara, colocación, picking y ruta del servidor. Con el GLB real presente, comprueba que se carga entero (64 mallas, más de un millón de triángulos, sin avisos) |
| `test/external-model.test.ts` | Modelo externo en el controlador: arranca con el técnico, carga bajo demanda, alternancia, rechazo sin índices de 32 bits y sin WebGL, degradación progresiva y clic que nombra la malla; además, activación automática con vista general 3/4 sin heredar la vista técnica, ausencia de textos de zona/vista/soportes en modo fiel, vuelta a 3D desde 2D, «Vista general» en modo fiel y términos de luz PBR del shader (hemisférica, relleno, contraluz, exposición; único sampler `uShadowMap` interno, sin texturas ni mapas de material). **No sustituye a una verificación en navegador.** |
| `test/realism.test.ts` | Tercera pasada de realismo (GT-141): tone mapping ACES y gamma; ruido/entorno deterministas y softboxes; cromo con reflejo del panel cenital, plástico negro oscuro, amarillo apagado, efecto de rugosidad/sombra/AO; AO de cavidad en pliegue cóncavo y plano limpio; materiales por vértice por sub-zonas y herramienta cromo+goma; umbrales de detalle por pieza y presupuesto base/cargado con margen; encuadre del mapa de sombras; ausencia de `Math.random` en `src/`; y (cuarta pasada, §21) paridad `shadePbr`/GLSL de `surface = 7` («brillo»), polvo de un solo pase, LOD anti-aliasing del grano y sesgo/desplazamiento de sombra. |
| `test/occluder.test.ts` | Oclusión de hotspots por la carrocería (`src/occluder.js`, §21): un panel opaco bloquea el segmento cámara→pieza y no bloquea lo que está delante; el capó practicable y los cristales/pilotos translúcidos no ocluyen; retranqueo del rótulo en modo compacto (`layoutChips`); con el GLB real, la unión se ve desde el encuadre Motor y se oculta desde atrás; el hotspot ACTIVO nunca se oculta (`hotspotOcclusion`: se atenúa si queda detrás de la chapa) y el ancla nueva de la varilla se ve desde Motor, General, Perfil y Motor en marcha. |

Las pruebas del visor ya entran en `npm test`: el script `test` de `package.json` incluye `"packages/viewer-3d/test/*.test.ts"`.

## 12. Siguiente fase

1. **Verificación real:** abrir la demo en un navegador con WebGL, revisar shaders, maquetación, contraste y foco; medir fps en el equipo de referencia y calibrar el umbral.
2. **3D-3 · Alta fidelidad:** el modelo externo con licencia registrada ya se puede cargar (§13); falta verificarlo en un navegador, medir su rendimiento y dotarlo de nodos por zona. El modelo técnico sigue marcado como ilustrativo.
3. **Confirmación de posiciones:** lado de la tapa de llenado, posición del tapón de vaciado, orientación de `D105260E01` y correspondencia símbolo a símbolo de las cotas de la planta (§3.2).
4. **Detalle por zonas:** subconjuntos con más geometría cargados bajo demanda al entrar en la zona (lubricación, freno delantero).
5. **Bindings del pack:** que el Archivista y el Arquitecto definan `model_3d` para los pasos que corresponda, con asset, nodo y licencia; hasta entonces, el 3D no se usa para pasos del pack.
6. **Animaciones ilustrativas** (`clip`, `illustrative: true`) y vista explosionada.
7. **Integración con `apps/desktop`:** servir el visor como módulo o bundle y enlazarlo con el paso actual de la sesión, sin mover reglas al visor.
8. **Accesibilidad con herramienta** y revisión de la vista 2D por un Verificador.

## 13. Modelo fiel de terceros (CC BY 4.0)
El visor muestra por defecto, **sin dependencias**, un modelo de alta fidelidad de terceros con licencia registrada: la demo lo carga solo al abrir y es la vista principal (§14). El modelo técnico (3,6k triángulos) y el modo 2D siguen siendo el fallback automático (`?fallback=1`, `?modo=2d`, sin WebGL, sin índices de 32 bits, sin servidor o si el rendimiento cae).

### 13.1 Obra, atribución y licencia

| Campo | Valor |
|---|---|
| Título | «Toyota GT86 3D Model (Free)» |
| Autor | Mpgs.studio3DModels — https://sketchfab.com/mpgs.studio |
| Licencia | Creative Commons Attribution 4.0 International (**CC BY 4.0**) — https://creativecommons.org/licenses/by/4.0/ |
| Ficha | https://sketchfab.com/3d-models/toyota-gt86-3d-model-free-ec05296ddf2f4c22a570512245d1fba0 |
| Archivo | `packages/viewer-3d/assets/models/mpgs/toyota_gt86_3d_model_free.glb` (37 399 636 B, sha256 `808eadc1…`) |
| Atribución en el propio fichero | `asset.extras`: título, autor, licencia y fuente |

La atribución (autor, título, licencia y enlaces) **se muestra en la página de la demo** cuando el modelo se ha cargado, y `ATRIBUCION.md` se sirve junto al GLB. Es una obra de terceros: **no es CAD oficial, no es una referencia de taller y no tiene zonas ni marcadores del proyecto**. No implica aval del autor ni de Toyota/Subaru.

> **Ubicación versionada (2026-12-19):** el GLB y su `ATRIBUCION.md` viven en la ruta pública del visor `packages/viewer-3d/assets/models/mpgs/`, que es la que se sirve en `/assets/models/mpgs/`; `biblioteca-privada/GT86/modelos-3d/mpgs-toyota-gt86-ccby/` queda como respaldo local si el proyecto la incluye. El servidor de la demo, el de la app, las pruebas y las herramientas buscan primero la ruta pública y, si falta, la de la biblioteca privada.

### 13.2 Qué contiene el fichero

glTF 2.0 binario (un chunk JSON y un chunk BIN), sin extensiones, sin texturas, sin animaciones y sin skins: 66 nodos, 64 mallas con una primitiva TRIANGLES cada una, 12 materiales (tres translúcidos `BLEND`), ~734 893 vértices y ~1 152 374 triángulos, índices de 32 bits y un nodo raíz con matriz (Z arriba → Y arriba).

### 13.3 Cómo se sirve y cómo se carga

- **No se incrusta el GLB en el bundle.** `tools/serve.ts` sirve la ruta `/assets/models/mpgs/<fichero>.glb|.md` primero desde la ruta pública versionada `packages/viewer-3d/assets/models/mpgs/` y, si falta ahí, desde la biblioteca privada del workspace (`biblioteca-privada/GT86/modelos-3d/mpgs-toyota-gt86-ccby/`). Solo se admiten `.glb` y `.md` en el primer nivel. El bundle `demo/viewer-3d.bundle.js` **no** incluye los 37 MB.
- **Carga bajo demanda:** `node packages/viewer-3d/tools/serve.ts` → abrir la demo → pulsar **«Cargar modelo fiel (CC BY, ~37 MB)»**. Al terminar la carga, el visor **activa el modelo fiel y encuadra una vista general 3/4 propia** (no hereda la vista de la zona técnica, §13.7), se habilitan **«Modelo fiel CC-BY»** y **«Modelo técnico BRM»** para alternar y se muestra la atribución. Si algo falla (sin servidor, sin WebGL, sin índices de 32 bits), se dice por qué y **se mantiene el modelo técnico**.
- Con `file://` no funciona: el navegador bloquea la descarga y la página lo indica.

API (todo en `src/glb.js`, lógica pura):

```js
const glb = parseGlb(arrayBuffer);            // { ok, error, json, bin, warnings }
const model = buildGlbModel(glb);             // { ok, meshes, bounds, triangleCount, warnings, ... }
placeGlbModel(model, { length, centerX, centerZ, groundY });  // escala de presentación
viewer.setExternalModel(model, { source });  // { ok, reason }
viewer.setModel("fiel");                     // "fiel" | "tecnico"
pickGlbMesh(model, ray);                     // picking básico en CPU
```

### 13.4 Colocación y orientación

El modelo de terceros está en unidades propias (~26,7 unidades de largo). `placeGlbModel` aplica una **escala de presentación**: ajusta el largo al del modelo técnico de la escena, lo centra y deja el punto más bajo en el suelo. **No es una verificación de cotas**: el ancho y el alto resultantes no se han contrastado con ninguna fuente.

El eje del largo y qué extremo es el frente son una **inferencia de modelado** (los materiales `r_glass` y los pilotos rojos quedan en un extremo, que se toma como la trasera). No hay dato verificado de orientación en el fichero; si se confirmara lo contrario, basta `reverse: true`.

### 13.5 Rendimiento y degradación

- ~1,15 M triángulos con índices de 32 bits: necesita `OES_element_index_uint`. Si el navegador no la ofrece, el visor **rechaza** el modelo y se queda con el técnico.
- El dibujo es a demanda (solo hay fotogramas cuando algo cambia) y el umbral de degradación sigue siendo provisional (§8).
- **Degradación progresiva:** si el rendimiento cae con el modelo fiel, el visor vuelve primero al modelo técnico (sigue en 3D) y solo pasa a 2D si vuelve a caer.

### 13.6 Límites de esta fase

- Sin animaciones, sin skins, sin texturas (el fichero no trae ninguna; si otro GLB las trajera, se avisa y se ignoran), sin accesores dispersos, sin buffers externos y sin primitivas que no sean TRIANGLES (se avisan y se omiten).
- El picking es básico: un clic informa del **nombre de la malla del fichero de terceros**, que no corresponde a ninguna zona ni pieza del proyecto, y no cambia la selección.
- El modelo fiel **se ha dibujado en un navegador real** (Mavis, 2026-12-17) y se ha corregido lo que se vio (§13.7); la experiencia nueva de §14 (carga automática, materiales, estudio, presets y hotspots) **no se ha vuelto a verificar en un navegador**. En Node se ha comprobado que el cargador lo lee entero (64 mallas, sin avisos) y que la colocación deja el largo esperado. Falta volver a comprobar el dibujo con la vista general y la luz nuevas, medir el rendimiento y revisar el aspecto.

### 13.7 Activación automática, textos y luz del modelo fiel (2026-12-17)

Tras la revisión de Mavis en navegador real (`?zona=lubricacion` + «Cargar modelo fiel (CC BY)»):

- **Activación automática y vista general.** Al terminar la carga, `setExternalModel` deja el modelo fiel activado y la cámara en una **vista general 3/4 propia** (`yaw` 35°, `pitch` 16°, margen 1,25 sobre la caja envolvente del modelo). Antes heredaba el `yaw`/`pitch` de la vista técnica, así que con `?zona=lubricacion` se veía el modelo **desde abajo y oscuro**. Si la persona usuaria estaba en modo 2D, se vuelve a 3D (el modelo fiel solo se dibuja en 3D). «Vista general» y «Centrar en la selección» encuadran el modelo de terceros completo mientras está activo.
- **Sin textos técnicos en modo fiel.** El estado del visor muestra solo el aviso del modelo de terceros: no se añade la descripción de la selección (zona, vista y «vehículo elevado sobre soportes (ilustrativo)»). En la demo, el panel de zonas, vistas, marcadores y selección se oculta y se sustituye por una nota que lo explica; la atribución CC BY sigue visible. El modo 2D sigue disponible y avisa de que el esquema 2D es el del modelo técnico.
- **Luz.** El GLB no trae texturas ni iluminación. El shader de malla recibe ahora términos de luz por modelo: el **técnico mantiene exactamente la fórmula anterior** (0,32 + 0,42 · key + 0,30 · head) y el **fiel** añade ambiente, término hemisférico (cielo arriba, suelo abajo), una luz de relleno opuesta, un brillo especular suave y una exposición de 1,12. **No se inventa ninguna textura**: se dibuja el mismo color base por malla con otra luz.
- **Pruebas.** `test/external-model.test.ts` cubre la activación automática con la vista 3/4 (sin heredar la vista técnica), la ausencia de textos de zona/vista/soportes en modo fiel, la vuelta a 3D desde 2D, «Vista general» en modo fiel y los términos de luz del shader sin texturas; `test/demo.test.ts` cubre el panel del hotspot, el reenvío de presets, color y estado de sesión y el fallback sin servidor. **No sustituyen a una verificación en navegador**: no compilan shaders reales ni dibujan píxeles.
## 14. Experiencia del modelo fiel (2026-12-17)

Prioridad del usuario (2026-12-17): el modelo fiel es la vista principal; el modelo técnico y el 2D quedan como fallback.

### 14.1 Qué cambia

- **Carga automática.** La demo pide el GLB al abrir y, al terminar, el visor activa el modelo fiel con su vista general 3/4. En la pantalla principal no hay botones de «Cargar modelo fiel», «Modelo técnico BRM» ni «Usar modo 2D»: el modelo técnico se abre con `?fallback=1` y el 2D con `?modo=2d` (enlaces discretos en la cabecera).
- **Fallback automático.** Si el GLB no carga (sin servidor, 404, sin WebGL, sin índices de 32 bits) o el rendimiento cae, se queda el modelo técnico y se dice por qué; si vuelve a caer, modo 2D.
- **Aspecto por material** (`src/materials.js`): los 12 materiales del GLB se pintan según su nombre — carrocería con pintura configurable (blanco perla, azul, rojo, grafito) y brillo, cristales oscuros translúcidos, goma mate, llantas plata, cromados, pilotos rojos emisivos y embellecedores negros. **Es una asignación heurística por nombre, no verificada contra el coche real, y no inventa texturas**: solo cambia el color base y los parámetros de luz con los que se dibuja cada malla.
- **Luz y escenario** (`src/renderer-webgl.js`): luz de estudio (ambiente, cielo hemisférico, clave, relleno y contraluz), reflejo de entorno falso (degradado cielo/suelo), brillo especular según la rugosidad, fondo degradado con halo, suelo con sombra de contacto bajo la huella del coche y sin rejilla técnica. El modelo técnico mantiene exactamente su fórmula de luz anterior. MSAA activo y DPR limitado a 1,5 con el modelo fiel.
- **Cámara** (`src/presets.js`): ocho presets con transición suave — General 3/4, Frontal, Trasera, Lateral, Hueco motor, Bajos y lubricación (contrapicado; el suelo se oculta cuando la cámara baja de él), Ruedas y frenos, Interior —. Órbita, zoom y desplazamiento suavizados con inercia; límites amables (cabeceo −25°…80°, distancia 1,2…12 m). Las teclas 1–8 cambian de preset y Esc cierra el hotspot.
- **Hotspots** (`src/hotspots.js`): pines proyectados sobre el modelo fiel para tapa de llenado, filtro de aceite, unión del filtro, tapón de vaciado, cárter, varilla de nivel y puntos de apoyo. Sus coordenadas son las de los marcadores del modelo técnico (misma escala de presentación y mismo origen) y **son aproximadas**: no están verificadas y la nota de cada uno lo dice. La varilla de nivel no tiene marcador en el modelo técnico: su posición es aproximada y sin fuente, pendiente de calibrar. Los puntos de apoyo se marcan como ilustrativos: sus coordenadas no proceden del pack (que describe las posiciones sin coordenadas) y no deben usarse como guía; el estado del hotspot (bloqueado o sin estado de sesión) lo deriva la UI de los datos del pack, nunca el visor.
- **Etiquetas sin amontonar (2026-12-17):** en la vista general los pines se pintan sin etiqueta; el nombre aparece solo al pasar el puntero, con el foco de teclado, en el hotspot seleccionado o en el que la sesión marca como paso activo. El nombre accesible (`aria-label` del botón) y el panel de pieza no cambian: la etiqueta es un refuerzo visual, no la única vía de acceso (`src/viewer.js`, `src/viewer-3d.css`).
- **Panel de pieza**: al pulsar un hotspot se muestran nombre, tipo, estado de sesión, nota de aproximación y el `node_id` del esquema 2D del pack GT86 (`oil_filler_cap`, `oil_filter`, `oil_filter_union`, `oil_pan`, `oil_drain_plug`, `oil_level_dipstick`). No decide nada: la validez de una acción la decidirá `sim-core` cuando el pack GT86 sea ejecutable.
- **Estado de sesión**: `window.GTViewer3D_demo.setSessionState({ active, done: [], blocked: [], available: [] })` pinta el estado en los hotspots (`idle`, `available`, `active`, `done`, `blocked`). Es solo presentación: no valida, no ordena pasos y no inventa reglas.

### 14.2 Límites

- El modelo fiel es una obra de terceros (CC BY 4.0): no es CAD oficial ni una referencia de taller. La atribución está en la página, plegada.
- La escala de presentación ajusta el largo del GLB al del modelo técnico; el ancho y el alto resultantes no están verificados.
- El frente del modelo se deduce de los pilotos rojos (extremo −Z del fichero): con `reverse: false` queda en +X, igual que el modelo técnico. Si se confirmara lo contrario, bastaría `reverse: true`.
- «Hueco motor» e «Interior» son posiciones de cámara: el GLB no trae animaciones y el capó no se abre; el interior se ve a través de los cristales translúcidos.
- Los hotspots no tienen prueba de oclusión: se muestran aunque queden detrás de la carrocería.
- Esta pasada **no se ha verificado en un navegador** (§9): se ha comprobado en Node que el bundle se evalúa, que el GLB se carga entero y que las pruebas del controlador y de la demo pasan con WebGL simulado.

### 14.3 Rendimiento

- El GLB pesa ~37 MB y ~1,15 M triángulos con índices de 32 bits: la primera carga tarda lo que tarde la descarga local. El DPR se limita a 1,5 y el dibujo sigue siendo a demanda (solo hay fotogramas cuando algo cambia, más los del suavizado de cámara).
- La degradación progresiva se mantiene: con el modelo fiel, si el rendimiento cae se vuelve primero al modelo técnico y solo después a 2D.
- No se ha medido fps en un equipo de referencia: pendiente.



## 15. Integración en `apps/desktop` (2026-12-17)

El visor 3D ya se sirve desde la aplicación de escritorio (capa de presentación; sin reglas de dominio):

| Ruta del servidor local | Qué sirve |
|---|---|
| `/viewer3d/viewer-3d.bundle.js` | `packages/viewer-3d/demo/viewer-3d.bundle.js` (generado por `tools/build-bundle.ts`) |
| `/viewer3d/viewer-3d.css` | `packages/viewer-3d/src/viewer-3d.css` |
| `/assets/models/mpgs/<fichero>.glb\|.md` | el modelo fiel de terceros y su `ATRIBUCION.md`, desde `packages/viewer-3d/assets/models/mpgs/` o desde la biblioteca privada del workspace (solo lectura, sin copiar el GLB al paquete) |

- **La UI sigue recibiendo el estado desde fuera.** `apps/desktop/public/app.js` crea el visor con `createViewer3D` y le pasa los hotspots; el estado de los hotspots se deriva de datos reales del pack (inspección, sin sesión): `blocked` si el pack no tiene una especificación verificada de puntos de soporte (hotspots de apoyo) o si algún paso enlazado al nodo usa una spec no verificada; `idle` en el resto. **Nunca se declara `available`, `active` ni `done` sin sesión**: eso solo puede venir de `sim-core`.
- **El 3D no decide nada del procedimiento.** La proyección de presentación que enlaza el modelo fiel con el pack (`VIEWER3D_BINDINGS`, solo `toyota-gt86-zn6`) no es un binding del pack: ningún pack declara `model_3d`. Si el pack no aparece en esa lista, la UI se queda con el esquema 2D y lo dice.
- **Fallback permanente.** Si el bundle o el GLB no cargan (sin servidor, 404, sin WebGL, sin índices de 32 bits) o el rendimiento cae, quedan el modelo técnico y el esquema 2D; la UI ofrece además dos botones secundarios para elegirlos.
- **Textos del visor actualizados.** El estado y la etiqueta accesible del lienzo ya no dicen «sin zonas ni marcadores» a secas: explican que el modelo de terceros no tiene zonas ni marcadores del proyecto y que los hotspots que se pintan encima son posiciones aproximadas e ilustrativas. La nota de los hotspots de apoyo ya no afirma que el pack carezca de posiciones registradas: dice que las coordenadas del visor no proceden del pack ni están verificadas.
- **Encuadre por defecto configurable (2026-12-17).** `createViewer3D` expone `setViewMargin(margen)`: solo cambia la cámara de la vista general del modelo fiel (por defecto 1,25 sobre la caja envolvente; un valor no numérico o fuera de [1, 2] vuelve al valor por defecto). No afecta a los límites de cámara, a los presets con distancia propia ni a los hotspots. `apps/desktop` lo acerca a 1,12 cuando el contenedor es apaisado y lo deja por defecto en vertical o si no puede medirlo.

### 15.1 Condición C-07 / P2-04 (informe QA `docs/reviews/2026-12-17-auditoria-vertical-gt86-v0-2-y-puntos-soporte-rm2098.md`)

- **Las coordenadas del 3D son ilustrativas, no un dato del pack.** Las posiciones de la varilla de nivel, de los puntos de apoyo y de las posiciones de gato salen del modelo técnico propio (ilustrativo, sin escala) y se proyectan sobre el modelo fiel con la misma escala de presentación. No proceden de ninguna spec del pack, no están verificadas y no deben usarse como guía de taller.
- **El 3D no está vinculado al pack.** Ningún pack declara `visual_bindings.model_3d`; el modelo fiel se enlaza en la presentación solo con el pack del GT86 (ver §15). Por eso sus coordenadas no pueden usarse como dato.
- **Si algún día se vincula, manda la spec verificada.** El contrato sería `visual_bindings.model_3d` (asset con licencia registrada, `node_id`, `clip?`, `illustrative?`); la spec verificada del pack manda siempre y el 3D debe contrastarse contra ella, nunca al revés. El pack ya registra `lift.support_points.jack_stand_locations_rm2098` con las posiciones **descritas sin coordenadas** (la ilustración no se reproduce): el 3D **no** deriva de ella ninguna posición ni distancia. El estado de los hotspots de apoyo (bloqueado o sin estado de sesión) lo deriva la UI de los datos del pack; el visor solo pinta lo que recibe y su nota dice que el punto es ilustrativo.
- **El 3D no contiene reglas de dominio:** no valida acciones, no resuelve specs, no aplica efectos ni decide seguridad. Toda decisión sigue en `sim-core` y en el compilador del pack.

## 16. Escena de taller (GT-130, GT-131 y GT-132 · 2026-12-17)

Primer incremento de la épica E9 (`docs/08-backlog-mvp.md`): un modo de escena **«taller»** además del estudio de siempre. Es solo presentación: el procedimiento, los gates y las specs siguen fuera del visor.

### 16.1 Cómo se activa

| Dónde | Cómo |
|---|---|
| API del visor | `viewer.setSceneMode("taller")` · `viewer.setSceneMode("estudio")` · `viewer.getSceneMode()` (un modo desconocido devuelve `{ ok: false, reason: "modo_desconocido" }` y no cambia nada) |
| Demo | botones «Estudio / Taller» junto a las vistas, o `?escena=taller` / `?escena=estudio` |
| `apps/desktop` | botones «Escena de taller» / «Escena de estudio» de la tarjeta del visor 3D, o `?escena=` |

El modo de escena no cambia de modelo (fiel o técnico), ni los presets de cámara, ni el fallback 2D: con la escena de taller activa siguen funcionando el modelo técnico, los ocho presets, los hotspots y la degradación automática.

### 16.2 Qué hay en la escena

- **GT-130 · Nave:** suelo de hormigón con marcas de puesto, rejilla de desagüe, paredes con zócalo (se dibujan a una cara: desde fuera de la nave no tapan el coche), cartel de zona y luminarias.
- **GT-131 · Elevador, gato, soportes y calzos:** elevador de dos columnas con cuatro brazos oscilantes; gato de taller apartado; cuatro soportes de seguridad con protección de goma; calzos en las ruedas traseras.
- **GT-132 · Carro de herramientas:** carro con cajones y las herramientas que llegan por API, dibujadas como formas (llave dinamométrica, llave especial, llave de mano, embudo, trapo, guantes, ropa; la bandeja va en el suelo). La herramienta del paso activo se resalta.

### 16.3 Cómo recibe el estado (y qué no decide)

`viewer.setWorkshopState({ supported, activeToolId, tools })`:

- `supported === true` → el coche se muestra elevado (`WORKSHOP_LIFT_HEIGHT`, 0,45 m ilustrativos) con los cuatro soportes bajo los puntos de apoyo del faldón y los brazos del elevador **por debajo** de los soportes (el coche no se ve sostenido por el elevador).
- `supported === false` → coche en el suelo, elevador bajado, soportes apartados junto al poste y calzos en las ruedas traseras.
- **Cualquier otro valor, o sin estado** → escena **estática y segura**: coche en el suelo, elevador bajado y soportes apartados. El visor nunca eleva por su cuenta.
- `activeToolId` y `tools` solo resaltan una forma del carro: no se envía ni se pinta ningún valor técnico.

El estado llega ya decidido desde fuera; el visor no valida acciones, no decide gates ni comprueba nada. La elevación **no se anima**: el cambio de estado es instantáneo (el encuadre se desplaza lo mismo que el coche para no perderlo de vista).

### 16.4 Límites

- **Ilustrativo y sin escala.** Las posiciones (apoyos en los faldones, ejes, alturas y medidas de la nave) son aproximaciones de modelado: no proceden del pack, no están verificadas y no sirven como referencia de taller.
- **Sin reglas de dominio:** `src/workshop.js` no contiene vocabulario del pack (lo comprueba `test/boundary.test.ts`); las formas de herramienta son neutras (`TOOL_SHAPES`) y quien integra el visor indica la forma con `kind`.
- **Herramientas:** el carro dibuja como máximo ocho herramientas; el resto no se dibuja (la lista de la UI las sigue mostrando). El gato, los soportes, los calzos y la bandeja no van sobre el carro.
- **Calzos:** solo se muestran con el vehículo en el suelo; con el coche elevado ninguna rueda queda apoyada.
- **Cotas de taller:** el visor no publica ninguna cota; la altura de elevación y la del faldón son constantes ilustrativas del módulo.
- **Rendimiento:** el entorno completo son unos 5.500 triángulos; la degradación existente (modelo técnico y 2D) no cambia.

### 16.5 Licencia del entorno

Nave, elevador, gato, soportes, calzos, carro y herramientas son **geometría procedural original de GarageTwin** (Diseñador de Taller 3D): no proceden de terceros ni de Toyota, uso interno y sin licencia pública elegida (`WORKSHOP_LICENSE`). El modelo fiel del coche sigue siendo la obra de terceros CC BY 4.0 de §13 y §14, con su atribución intacta.

### 16.6 Verificación

- `test/workshop.test.ts` (11 pruebas): fail-closed sin estado, soportes bajo los puntos de apoyo solo con el estado recibido, calzos solo en el suelo, determinismo, herramientas y resaltado, geometría válida y API del controlador (modo de escena, estado, desplazamiento y fallback sin WebGL).
- Vista previa sin navegador: `node packages/viewer-3d/tools/preview.ts packages/viewer-3d/preview-out/taller --taller` rasteriza la escena de taller (suelo y elevado) con el rasterizador propio. **No sustituye a una verificación en navegador**: no compila shaders ni dibuja con WebGL, y esta pasada no se ha abierto en un navegador.

## 17. Modo juego: capó practicable, vano motor y piezas con estado (2026-12-17)

> Nota: la disposición del vano descrita en esta sección quedó superada por el rework de §24 (GT-151, 2026-12-18; lados, piezas y anclas nuevos); se conserva como registro histórico de la pasada. Véase también P3-07 de la reauditoría QA.

> **Estado:** integrado en `apps/desktop` (modo juego del GT86, ver `apps/desktop/README.md` §«Modo juego»). Verificado con pruebas de Node (lógica pura, controlador con DOM/WebGL simulados y UI con doble de visor); **no se ha podido abrir un navegador real en esta pasada** (sin herramienta de navegador en la sesión): la comprobación visual fina del capó y del vano queda pendiente.

### 17.1 Qué añade

- **`src/bay.js`** (lógica pura, sin DOM): construye un **vano motor** procedural (caja oscura que tapa la carrocería bajo el capó), un **motor bóxer FA20 ilustrativo** (bloque, bancadas, culatas, tapa de distribución, poleas, admisión, caja de aire, batería, radiador, torretas) y las **piezas de lubricación**: tapa de llenado, varilla de nivel, unión del filtro, filtro de aceite con goma de sellado, cárter, tapón de vaciado con junta, embudo, bandeja y chorro de vaciado. Exporta `buildBay`, `pickBay`, `resolveBayState`, `BAY_PICK_IDS`, `BAY_PART_POSITIONS`, `BAY_NOTICE` y `BAY_LICENSE`.
- **Estado visual recibido, nunca decidido:** `resolveBayState` normaliza un objeto de presentación (`capRemoved`, `plugInstalled`, `gasketNew`, `plugTightened`, `filterRemoved`, `filterNew`, `filterTightened`, `unionRemoved`, `unionTightened`, `oilDrained`, `draining`, `filled`, `filling`, `dipstickPulled`, `engineRunning`, `trayOut`, `activePart`, `lifted`/`liftY`). Sin estado, todo queda en su estado inicial y `activePart` es `null`. El visor no conoce pasos, estados de dominio ni reglas: la interfaz traduce `state.domainStates` (lo que devuelve `sim-core`) a esos booleanos.
- **Capó practicable (`detachHood` en `src/glb.js`):** el GLB fiel trae el capó fundido con las aletas en la malla `Object_16`. Tras `placeGlbModel`, `detachHood(model)` extrae a una malla aparte (`mesh.hood = true`) los triángulos de la malla de carrocería con más triángulos dentro de una **región de presentación calibrada sobre este GLB** (`HOOD_REGION`: `x1 = maxX - 0.245`, `x0 = maxX - 1.50`, `|z| ≤ 0.795`, `y ≥ 0.615`; en el GLB real del GT86: **29 656 triángulos**, bisagra en `[0.685, 0.87]`) y anota `model.hood = { triangles, pivot, region }`. No se pierde ni duplica ningún triángulo y el recuento total no cambia. La región es una **decisión de modelado**, no un dato del pack ni una cota del coche.
- **Giro del capó en el renderer (`src/renderer-webgl.js`):** el vertex shader añade `uHoodPivot` (vec2) y `uHoodAngle` (float); la malla del capó gira alrededor de la bisagra (eje Z) y el resto de mallas usa ángulo 0. Con el capó cerrado (ángulo 0) el shader no toca la posición: **el coche se ve como antes**. El visor anima la apertura (`HOOD_OPEN_ANGLE = 55°`, 420 ms; instantáneo con movimiento reducido). `pickGlbMesh` omite la malla del capó.
- **API del controlador (`src/viewer.js`):** `setBayState(input)` (añade/actualiza/quita el vano; sin llamarlo, el visor no pinta vano y el resto de flujos no cambian), `setHoodOpen(bool)`, `getBayState()`, `getBayPartPosition(id)`, `focusView({ preset } | { target, yaw, pitch, distance })` (solo modelo fiel; enfoca la cámara del paso activo) y la opción `onHotspotClick(hotspot)` (además de `onHotspotChange`, que no cambia). El vano solo se construye en modo escena `taller`; sus piezas que suben con el coche llevan `liftY` aplicado y la bandeja/chorro se quedan en el suelo.
- **Picking y clics:** con modelo fiel, `onCanvasClick` compara el rayo con las piezas del vano (`pickBay`), la caja del capó cerrado y la proximidad a los puntos de apoyo, y solo avisa a quien integra el visor con `onPick({ kind: "part" | "hood" | "support", partId?, label? })`; si no hay candidato, se mantiene el comportamiento anterior (nombre de malla del fichero de terceros). **El visor no ejecuta acciones ni valida nada.**
- **Alineación con lo existente:** las piezas usan las mismas posiciones aproximadas que los marcadores del modelo técnico y los hotspots (tapa `[1.2, ·, -0.34]`, filtro `[1.545, 0.46, 0.18]`, unión `[1.47, 0.46, 0.18]`, tapón `[1.09, 0.118, 0]`, varilla `[1.05, ·, 0.32]`); son **ilustrativas, sin escala y sin cotas del pack**. Se comprueba en `test/bay.test.ts` que las piezas del motor quedan dentro del hueco del capó y por debajo de su piel.

### 17.2 Licencia y límites

- **Geometría propia:** vano, motor bóxer, piezas y bandeja son **obra original de GarageTwin** (Diseñador de Taller 3D), procedural, sin assets de terceros ni datos de Toyota. Licencia: uso interno, sin licencia pública elegida, no redistribuir (`BAY_LICENSE`). El **modelo fiel del coche** sigue siendo el GLB de terceros **CC BY 4.0** (Mpgs.studio3DModels) con su atribución intacta; la escena de taller sigue siendo geometría propia (`WORKSHOP_LICENSE`).
- **No son datos del pack:** ni el ángulo del capó, ni la forma del motor, ni las posiciones de las piezas, ni los aros dorados de «apretado», ni el brillo de motor en marcha son cotas, pares ni estados de dominio. Son indicadores visuales de un estado que llega de fuera.
- **Fail-closed:** sin estado reconocible se pinta el estado inicial (capó cerrado, tapa y tapón puestos, filtro usado, sin bandeja).
- **Rendimiento (actualizado en §18, GT-136):** el vano de detalle alto añade ~27–29 mil triángulos procedurales sobre el modelo fiel, con presupuesto `BAY_TRIANGLE_BUDGET = 36000`; no se ha medido en GPU real.

### 17.3 Verificación

- `test/bay.test.ts` (7 pruebas): normalización fail-closed, geometría válida/ligera/determinista, cambios visuales por estado, elevación (piezas suben, bandeja no), picking por CPU y `detachHood` (sintético + GLB real: 29 656 triángulos, sin pérdida, bisagra y caja del capó).
- `test/bay-viewer.test.ts` (3 pruebas): `setBayState`/`setHoodOpen`/`focusView`/`getBayPartPosition`, shader con `uHoodAngle`/`uHoodPivot`, y clics simulados con `onPick` (capó cerrado → `hood`; capó abierto sobre la tapa → `part:tapa_llenado`; hotspot de apoyo → `onHotspotClick`).
- **Pendiente:** verificación visual en navegador real (aspecto del capó abierto, del vano y de las piezas) y medición de fps en portátil con GPU integrada.

### 17.4 Legibilidad del vano, luz de taller y cámara de juego (2026-12-17, segunda pasada)

Tras la prueba de Mavis en navegador real (modo juego en `http://127.0.0.1:4173/?pack=toyota-gt86-zn6`) se corrigieron cuatro problemas visuales. Sin cambios de dominio ni de la API de acciones.

- **El vano no se dibujaba (causa raíz del «todo negro»).** `envPartsForDraw` devolvía solo las piezas de la escena de taller: el vano se registraba en el renderizador (`setEnvironment`) y se podía pulsar (`pickBay`), pero no entraba en el fotograma. Ahora `envPartsForDraw` añade `state.bayParts` cuando el vano se ve: **capó practicable abierto (o abriéndose) o cámara por debajo del suelo** (`eye[1] <= 0,03`, vista de bajos). Con el capó cerrado y la cámara arriba el vano no se dibuja: ninguna pieza asoma por la carrocería y no se gasta dibujo. `getBayState().drawn` expone si el vano entra en el fotograma.
- **Materiales y geometría del vano** (`src/bay.js`, ~2 100–2 500 triángulos en esa pasada; superado por el modelado de detalle alto de §18, ~26–29 mil):
  - cavidad en **grises medios** (`bay_vano` [0,38; 0,41; 0,45], `bay_piso` [0,30; 0,32; 0,36]) con un **relleno emisivo suave** ([0,055; 0,06; 0,068]) para que nunca quede negro sobre negro; paredes del vano, piso y radiador marcados `hideBelowGround: true` (se ocultan en la vista de bajos, igual que el suelo del taller);
  - motor reconocible por partes: bloque/culatas en **aluminio claro** (`bay_motor`), tapas de balancines grafito (`bay_motor_tapas`), colector de admisión en tono cálido (`bay_motor_admision`), tapa de distribución más oscura y poleas en acero (`bay_motor_frente`, `bay_motor_poleas`), colectores de escape en tono óxido, caja de aire oscura pegada al cortafuegos (`bay_caja_aire`, movida para no tapar el filtro desde arriba-delante), batería con borne rojo (`bay_bateria`, `bay_bateria_borne`), torretas, depósito de refrigerante claro, manguitos azules (el superior por el lado izquierdo y el de retorno abajo a la derecha, para no cruzar delante del filtro/unión) y radiador;
  - **piezas clave con colores vivos e inconfundibles**: tapa de llenado amarilla grande con aleta en cruz (Ø 0,112 m aprox.), varilla con tirador amarillo en cruz y cuello rojo, filtro **azul** (usado azul algo más apagado; nuevo azul vivo) con goma verde al lubricar, unión en acero claro con tuerca hexagonal mayor, tapón de vaciado con **junta cobriza** (nueva) o gris (usada) y cabeza hexagonal, cárter gris aluminio con brida y refuerzo, aros dorados de apretado;
  - la **pieza activa** (`activePart`) recibe además del tinte cálido un brillo emisivo suave; el motor en marcha conserva su brillo.
  - **picking fiable en el conjunto unión/asiento/filtro**: la tuerca hexagonal de la unión (r 0,05 m) sobresale del asiento para que, con el filtro quitado, el clic sobre la unión devuelva siempre `union_filtro`; sin unión el asiento queda como disco pequeño detrás del agujero; y cuando el filtro nuevo ya está lubricado pero aún no instalado (pasos 13–14) se muestra **presentado delante del asiento** (azul con goma verde) para que el clic devuelva `filtro_aceite`. Comprobado con rayos contra el GLB real en todos los estados de paso desde los presets `Motor` y `Bajos`.
  - Son colores de **presentación** (legibilidad), no el color real de la pieza: no son datos del pack ni una referencia de taller.
- **Luz de taller extra en el vano (`src/renderer-webgl.js`).** Nueva luz `LIGHT_BAY` (ambiente 0,56 · cielo 0,20 · clave 0,40 · relleno 0,34 · contraluz 0,30 · especular 0,85 · exposición 1,05) y relleno emisivo adicional (+0,03; +0,032; +0,036) que se aplican **solo a las piezas marcadas `bay: true`** y **solo cuando el vano se dibuja** (`frame.bayLight`). El resto de la escena de taller mantiene `LIGHT_WORKSHOP`. Es iluminación de presentación: no representa una lámpara ni una medida real.
- **Presets de cámara de juego (`src/game-camera.js`).** Cinco encuadres propios (ids `juego_*`, sin tocar los ocho presets del modelo fiel de `src/presets.js`): `General` (3/4 delantero derecho, yaw 56°, pitch 15°, encuadra la caja envolvente), `Motor` (target [1,2; 0,58; 0,02], yaw 26°, pitch 43°, 2,8 m), `Bajos` (target [1,12; 0,26; 0,04], yaw 55°, pitch −20°, 2,9 m; el suelo y la tapa inferior del vano se ocultan), `Perfil` (target [0,25; 0,55; 0], yaw 56°, pitch 15°, 5,0 m) y `Motor en marcha` (target [0,45; 0,62; 0], yaw 50°, pitch 14°, 4,9 m). El 3/4 delantero derecho se eligió para que la **columna cercana del elevador** (x=0, z=1,55 m) quede a la izquierda del coche y no lo tape (con yaw 24–35° caía sobre el centro). `viewer.focusView({ preset: "juego_<clave>" })` los aplica con la transición suave de siempre (520 ms; instantánea con movimiento reducido) y les suma la altura del elevador (`withLift`). El target y las distancias son valores de presentación, no cotas.
  - **Calibración con el GLB real** (rayos contra la malla del capó girado, la carrocería del GLB y el vano): con el preset `Motor` quedan visibles la tapa, la varilla, el filtro y la unión; con `Bajos` (coche elevado o en el suelo) quedan visibles el cárter y el tapón. El filtro y la unión **no** se ven desde abajo con el GLB real (el morro cerrado del modelo los tapa), por eso los pasos de filtro/unión usan `Motor` desde arriba-delante. El ángulo de apertura del capó se mantiene en 55°: con los encuadres elegidos el capó abierto queda detrás del vano y no tapa las piezas.
- **Hotspots en modo juego (API del visor):** `setCompactHotspots(bool)` (o la opción `compactHotspots: true`) activa el modo compacto: el clic en un hotspot **no** llama a `selectHotspot` (sin selección persistente ni salto de cámara; solo avisa con `onHotspotClick`), los marcadores se pintan discretos (`.gtv3d-hotspot-compact`: punto de 8 px, borde tenue; el objetivo activo con halo) y la etiqueta solo se ve en el **objetivo único activo** o con puntero/foco; si hay varios activos (los cuatro apoyos) no se muestran etiquetas por defecto. `setHotspotFilter(ids | null)` decide qué hotspots se pintan (los demás desaparecen del overlay y del DOM) y `setHotspotStates` deja de reconstruir el overlay si el mapa no cambia (no se pierde el foco de teclado en un hotspot). En modo normal (clásico/demo) todo sigue igual: selección persistente y enfoque al pulsar. Los hotspots de tapa, filtro, unión y varilla se colocan sobre la pieza visible del vano (`BAY_PRESENTATION_POSITION` y `EXTRA` en `src/hotspots.js`); el del tapón conserva la posición del marcador técnico.
- **Vista previa sin navegador (`tools/preview.ts`).** El rasterizador reproduce ahora el modelo de luz del renderizador (técnico, entorno de taller, luz de vano y modelo fiel: difuso + especular + reflejo de entorno + emisivo), admite mallas con índices (GLB) y giro del capó. `--juego` escribe `juego-general/motor/bajos/perfil/marcha.png` (coche técnico + taller + vano + capó girado) y `--fiel` escribe `fiel-motor/bajos/inspeccion/marcha/perfil.png` con el **GLB real** (1,13 M de triángulos por vista, si está en la ruta pública del visor o en `biblioteca-privada/`). Las vistas finales están en `preview-out/final/`. **No sustituye a la verificación en navegador**: no compila shaders ni mide fps.

### 17.5 Verificación de la segunda pasada

- `test/game-camera.test.ts` (3 pruebas nuevas): los cinco presets de juego (ids propios, sin colisionar con los ocho del modelo, cabeceo y distancia dentro de `FAITHFUL_CAMERA_LIMITS`, General encuadra la caja, Motor arriba, Bajos contrapicado); legibilidad del vano (colores por encima del umbral de «casi negro», `bay: true`, `hideBelowGround` en cavidad/piso/radiador, relleno emisivo, tapa amarilla, filtro azul, goma verde, junta cobriza, tirador amarillo, cuello rojo); y que la caja de aire ya no queda delante del filtro, el filtro va delante de la unión y el cárter cuelga por debajo del bloque.
- `test/bay-viewer.test.ts` (4 pruebas, 1 nueva): `focusView` con presets `juego_*`, `setCompactHotspots`/`setHotspotFilter`, etiqueta solo en el objetivo único, sin etiquetas simultáneas en los cuatro apoyos, sin selección persistente en compacto y selección conservada en modo normal; y `getBayState().drawn` (no se dibuja con capó cerrado y cámara arriba; sí con capó abierto o cámara bajo el suelo).
- `test/bay.test.ts` (7 pruebas) sigue en verde sin cambios en sus aserciones.
- Lo que **no** se ha podido verificar aquí: el dibujo WebGL real en navegador (se ha validado con el rasterizador propio, que reproduce la luz pero no es WebGL), el foco/teclado en un navegador real y los fps en GPU integrada. Mavis lo recarga en `http://127.0.0.1:4173/?pack=toyota-gt86-zn6`.

## 18. GT-136 · Modelado 3D de detalle alto del vano y GT-138 · Herramienta en mano y gestos (2026-12-17)

> Nota: la disposición del vano descrita en esta sección quedó superada por el rework de §24 (GT-151, 2026-12-18; lados, piezas y anclas nuevos); se conserva como registro histórico de la pasada. Véase también P3-07 de la reauditoría QA.

> **Estado:** implementado en `packages/viewer-3d` e integrado en `apps/desktop` (capa de presentación). Verificado con pruebas de Node y con el rasterizador propio de vista previa; **no se ha verificado en un navegador real** (aspecto final con shaders WebGL, fps en GPU integrada ni accesibilidad real). Sin cambios en el núcleo, el compilador ni los packs.

### 18.1 Qué se ha modelado (GT-136)

Se sustituye la geometría esquemática anterior (cajas y cilindros de 8–16 segmentos) por **geometría procedural propia de detalle alto** en `src/bay.js`, con primitivas nuevas en `src/detail.js`: revolución de perfiles (`addRevolve`, con modulación radial para estrías y acanalados), cajas con todas las aristas achaflanadas (`addChamferBox`), tubos por polilínea (`addTube`), tornillos con cabeza hexagonal, chaflán, arandela y espárrago roscado (`addBolt`, `addThreadedRod`), arandelas y anillos con chaflán (`addWasher`), toros (`addTorus`), elipsoides (`addEllipsoid`), vigas (`addBeam`) y rectángulos redondeados para loft (`roundedRectPoints`).

| Pieza / grupo | Formas modeladas (ids de pieza conservados) |
|---|---|
| Tapón de vaciado | `bay_tapon_vaciado`: cabeza hexagonal de 6 caras con chaflán, brida de asiento, vástago roscado (perfil de dientes) y, extraído, orificio oscuro con rosca interior en el jefe del cárter. `bay_tapon_junta`: **junta de aplastamiento propia** (anillo con chaflán; cobriza si es nueva, gris si es usada; también visible sola cuando ya está colocada y falta el tapón). `bay_tapon_aro` dorado si apretado. |
| Filtro de aceite | `bay_filtro_aceite`: bote con base de montaje, cordón de cierre, cuerpo cilíndrico, **banda acanalada** de 18 estrías en el extremo cerrado (36 segmentos) y tapa con resalte central; nuevo (azul vivo) o usado (azul apagado); se presenta delante del asiento cuando toca colocarlo. `bay_filtro_goma`: goma de sellado con chaflán (verde lubricada / oscura). `bay_filtro_aro` si apretado. `bay_filtro_asiento` (nuevo): placa de montaje con brida, resalte y 4 tornillos; reducido cuando falta la unión. |
| Unión del filtro | `bay_union_filtro`: base con brida, **hexágono grande de 6 caras con chaflán**, **espárrago roscado** hacia el filtro (perfil de rosca) y collarín de asiento; extraída, alojamiento roscado oscuro. `bay_union_aro` dorado si apretada. |
| Cárter | `bay_carter`: cubeta con brida, paredes inclinadas y fondo escalonado (loft de 6 anillos de rectángulo redondeado), labio y fondo interior, **nervios laterales** de refuerzo, **dos costillas** en el fondo, **jefe roscado** del tapón con anillo de refuerzo. `bay_carter_tornillos` (nuevo): 12 pernos con arandela en la brida. |
| Tapa de llenado | `bay_tapa_llenado`: cuello con brida; tapa amarilla con **falda estriada** (16 estrías), plato, cubo central y **aletas de agarre en cruz**; extraída, boca abierta oscura más baja. |
| Varilla de nivel | `bay_varilla_tubo` (brida, tubo y boca reforzada), `bay_varilla_nivel` con **tirador en anilla** (toro), `bay_varilla_collar` rojo roscado, `bay_varilla_astil` (nuevo, solo extraída: lámina plana con gargantas de nivel) y `bay_varilla_marca` de aceite. |
| Bandeja y embudo | `bay_bandeja`: cubeta con borde, labio interior, asa en D con agarre estriado, refuerzos y pico de vertido; `bay_bandeja_aceite` con ondas; `bay_chorro_vaciado` curvo con ensanchamiento. `bay_embudo`: cono con **borde enrollado**, cuello dentro de la boca y asa tubular; `bay_embudo_aceite` (nuevo): hilo y superficie de aceite nuevo. |
| Motor y vano | `bay_motor` (bloque, bancadas, culatas y soportes con chaflanes; silentblocks y pernos), `bay_motor_tapas` (tapas con nervios, bobinas y tornillos), `bay_motor_admision` (plenum con chaflanes, **8 conductos curvos**, cuerpo de mariposa con brida y tornillos), `bay_motor_frente` (tapa con nervios y 8 tornillos), `bay_motor_poleas` (poleas con **gargantas** y tornillo central), `bay_motor_correa` (nueva, lazo poly-V), `bay_motor_escape` (bridas y tubos curvos), `bay_radiador` (núcleo con aletas, depósitos, cuello con tapón estriado y soportes), `bay_caja_aire`, `bay_bateria` (bornes, tapones, brida y cable), `bay_bateria_borne`, `bay_torretas` (copa, tuerca central, 3 espárragos con tuerca y refuerzo), `bay_deposito` (tapón estriado), `bay_mangueras` (3 tubos curvos), `bay_abrazaderas` (nuevo: 4 bridas con caja de tornillo) y `bay_vano` (tuercas de torre en las paredes). |

**Presupuesto y rendimiento:** el vano base mide **26 062 triángulos** (28 piezas); con filtro nuevo, bandeja, embudo, varilla extraída, junta y tapón puestos ronda los **27–28 mil**; con herramienta en mano, **~28 600**. La constante `BAY_TRIANGLE_BUDGET = 36000` acota el estado más cargado y una prueba lo comprueba. Es el ~2,5 % de los ~1,15 M de triángulos del GLB fiel; el vano solo se dibuja con el capó abierto o la cámara bajo el suelo (`envPartsForDraw`), las piezas opacas van en el mismo pase que el entorno y la degradación a modelo técnico/2D no cambia. **No se ha medido fps** en GPU integrada.

**Referencias (solo lectura, en `biblioteca-privada/GT86/`; no se copian ni incrustan):**

| Referencia | Uso de modelado |
|---|---|
| `_assets/RM/U146691E03.png` (RM2098-ES, tema `rm1000000011c44`) | Despiece: tapa de llenado con junta, filtro tipo bote con banda acanalada, unión con hexágono y rosca, tapón de vaciado con junta. |
| `_assets/RM/A276915.png` (RM2098-ES) | Unión instalada en el asiento: hexágono, espárrago roscado y asiento. |
| `_assets/RM/A276044.png` (RM2098-ES) | Filtro instalado y SST de copa atacando el extremo acanalado. |
| `_assets/RM/I000453.png` · `I102194.png` (RM2098-ES) | Forma de la SST de copa (falda estriada, hexágono de arrastre) y del vaso. |
| `_assets/BRM/K139450E01.png` · `K139437E01.png` (BRM-ES, `rm1000000011dmx`/`1dmo`) | Disposición general del vano y de los bajos (proporciones de referencia; las posiciones siguen siendo las aproximadas del visor). |

La geometría es **original de GarageTwin** (procedural, `BAY_LICENSE`); las ilustraciones de Toyota no salen de `biblioteca-privada/` ni se usan como textura o malla. Las formas y colores son **ilustrativos**: no son cotas ni el color real de la pieza.

### 18.2 Herramienta en mano y gestos ilustrativos (GT-138)

- **Estado recibido (solo presentación).** `resolveBayState` acepta dos campos nuevos, ya decididos por la interfaz a partir del plan y de la acción que el núcleo acepta:
  - `tool: { kind, part } | null` — herramienta elegida que se muestra **en reposo sobre la pieza**. `kind` ∈ `BAY_TOOL_KINDS` (`llave_dinamometrica`, `llave_especial`, `llave`, `trapo`) y `part` ∈ `BAY_PICK_IDS`; las combinaciones sin presentación (`BAY_TOOL_PARTS`) se descartan (fail-closed).
  - `use: { part, gesture, toolKind, seq } | null` — gesto ilustrativo de una acción aceptada; `gesture` ∈ `BAY_GESTURES` (`girar`, `extraer`, `colocar`, `limpiar`, `lubricar`, `llenar`, `vaciar`, `inspeccionar`). Un gesto o pieza desconocidos se ignoran. `seq` evita repetir el gesto.
  - El visor **no añade reglas ni valores**: no hay pares, tolerancias ni capacidades en `src/` (la prueba de frontera de vocabulario sigue pasando). El par solo se muestra en el HUD desde el plan (GT-135/GT-139).
- **Herramientas modeladas** (`src/bay-tools.js`, geometría propia): `llave_dinamometrica` (vaso que abraza el hexágono, cabezal de carraca, palanca con ventana de escala **sin cifras**, marcas en relieve, palanca de sentido, empuñadura estriada y extremo redondeado; ejes para tapón vertical y unión horizontal), `llave_especial` (SST de copa con falda estriada que abraza el extremo acanalado del filtro, hexágono de arrastre y barra en L con agarre), `llave` (llave de estrella con anillo, mango con nervio y ojo trasero) y `trapo` (paño plegado con pliegues y cola colgante). `embudo` y `bandeja` se dibujan como piezas del vano (`bay_embudo`, `bay_bandeja`).
- **Gestos:** `girar` (vaivén de la llave/copa y acompañamiento de la pieza), `colocar` (entra girada desde fuera y termina en su sitio), `extraer` (giro y salida de la herramienta), `limpiar` (vaivén del trapo), `lubricar` (giro suave del filtro presentado), `llenar` (embudo + hilo de aceite), `vaciar` (bandeja + aceite + chorro) e `inspeccionar` (varilla arriba/abajo o repaso con trapo). Cada gesto dura `BAY_GESTURE_MS = 900 ms` y termina en reposo (sin saltos).
- **Motor de animación (`src/viewer.js` + `src/renderer-webgl.js`):** `setBayState` detecta un `use.seq` nuevo y arranca el gesto; avanza con el reloj de `requestAnimationFrame` (sin bloquear la UI) y al terminar reconstruye el vano en reposo. El movimiento se aplica por pieza con uniformes nuevos del shader (`uPartPivot`, `uPartAxis`, `uPartAngle`, `uPartMove`: rotación de Rodrigues + traslación, con normales rotadas), **sin resubir geometría**; `applyBayMotion(parts, use, t)` es una función pura y determinista que solo modifica `part.motion`. En reposo el shader no toca la posición (`angle = 0`, `move = 0`).
- **Movimiento reducido:** con `prefers-reduced-motion: reduce` (o `animate: false`) no se anima nada: el estado cambia igual (lo decide el núcleo) y la herramienta elegida se sigue pintando en reposo; `getBayState().reducedMotion` lo refleja.
- **API del visor:** `getBayState()` añade `tool`, `handToolIds`, `gesture`, `gestureTool`, `animating` y `reducedMotion`. La herramienta en mano no es pulsable (`pickId: null`) y sube con el coche (su eje de giro también).
- **En `apps/desktop`:** `bayInputFromSession()` envía `tool` (herramienta elegida solo si es la que pide el plan o si el paso no exige herramienta) y `use` (gesto derivado de la acción que el núcleo acepta: `girar`, `extraer`, `colocar`, `limpiar`, `lubricar`, `llenar`, `vaciar`, `inspeccionar`; con la forma de herramienta del plan o la de presentación del gesto). No se envía ningún valor técnico.

### 18.3 Pruebas y verificación

- `test/bay.test.ts` (**9 pruebas**): las 7 anteriores actualizadas (presupuesto de detalle alto en lugar del techo de 12 000; junta y asiento como piezas propias; ástil extraído) + **GT-136** (recuento mínimo de triángulos por pieza, presupuesto del estado más cargado, todas las piezas entre el suelo y la piel del capó) + **GT-138** (normalización fail-closed de `tool`/`use`, herramienta en mano no pulsable y elevación con su eje, herramienta del gesto, giro/colocación/limpieza/llenado/vaciado y vuelta a reposo, herramientas construidas y combinaciones sin presentación).
- `test/bay-viewer.test.ts` (**5 pruebas**, 1 nueva): herramienta en mano en `getBayState()`, movimiento reducido sin animación, gesto con `animate:true` que dura ~900 ms y vuelve al reposo, misma secuencia no repite, `null` cancela y uniforms `uPart*` en el shader.
- `test/game-camera.test.ts`: actualizada la junta cobriza a su pieza propia (`bay_tapon_junta`) y comprobado que el tapón es de acero.
- **Vista previa sin navegador (`tools/preview.ts`):** el rasterizador aplica ahora `part.motion` (rotación por eje + traslación). `--piezas` genera 15 primeros planos en `preview-out/piezas/` (tapón con junta y aro, tapón con llave en reposo y girando, filtro y filtro con SST, unión y unión con llave de mano, tapa puesta/abierta, varilla extraída, cárter, bandeja, embudo, trapo limpiando, motor completo) revisados a ojo; `--juego` regenera las vistas de juego con el vano nuevo.
- **Suite:** `npm test` **335/335** (antes 330/330; +5 pruebas); `npm run validate:packs` sin cambios: BRZ `37ce3352…`, GT86 `db9c7a3a…`, 0 errores / 0 avisos.
- **No verificado:** dibujo WebGL real en navegador (el rasterizador propio reproduce la luz y el movimiento, pero no compila shaders), fps en portátil con GPU integrada, foco/teclado y lector de pantalla reales sobre el visor con las herramientas, y la pasada visual fina del vano nuevo con el GLB real en el navegador.


## 19. GT-140 · Vano realista, herramientas visibles, anclas y encuadre de juego (2026-12-17)

> Nota: la disposición del vano descrita en esta sección quedó superada por el rework de §24 (GT-151, 2026-12-18; lados, piezas y anclas nuevos); se conserva como registro histórico de la pasada. Véase también P3-07 de la reauditoría QA.

> **Estado:** implementado en `packages/viewer-3d` e integrado en `apps/desktop`. Verificado con pruebas de Node y con el rasterizador propio (`preview.ts --piezas --juego --fiel`, que ya dibuja el **GLB real** en los previews de juego); **no se ha verificado en un navegador real** (shaders WebGL, fps en GPU integrada, foco/teclado reales). Sin cambios en el núcleo, el compilador ni los packs. Esta sección **actualiza** las cifras de geometría, presupuesto, anclas y presets de §17–§18.

### 19.1 Qué se ha corregido (evidencia de la sesión real del propietario)

- **A2 · Anclas de hotspots.**
  - La **tapa de llenado** estaba en la tapa de balancines izquierda (`z = −0,34`), justo delante del depósito de refrigerante: el marcador caía sobre el depósito y el embudo se pintaba allí; además la anilla amarilla de la varilla (en la tapa derecha) se confundía con la tapa. Ahora la boca y la tapa amarilla están en la **tapa de balancines derecha, delante y por encima del filtro** (`[1,27; ·; 0,335]`), como en el despiece `U146691E03` (la línea de la tapa baja hasta el filtro); la varilla queda en la misma tapa, detrás (`[0,875; ·; 0,35]`). **Fuente única de las anclas (corregido en §19.4, P2-01):** `src/bay.js` exporta las constantes de geometría `BAY_FILLER`, `BAY_DIPSTICK`, `BAY_FILTER_AXIS`, `BAY_UNION` y `BAY_DRAIN` y deriva de ellas `BAY_PART_POSITIONS`; `src/hotspots.js` **importa** `BAY_PART_POSITIONS` y `SUPPORT_POINTS` (no tiene literales propios) y la geometría del vano usa esas mismas constantes; el embudo, el hilo de aceite y la animación de llenado van sobre esa boca.
  - **Puntos de apoyo**: las anclas se recalibraron sobre el **GLB fiel** (faldón exterior |z| ≈ 0,85 m; altura de presentación del ancla y = 0,18 m delante y 0,20 m detrás; entre los pasos de rueda x ≈ +0,79 / −0,79 m): `[±0,79; 0,18/0,20; ±0,845]`. Son los mismos puntos que usan los **soportes y brazos del taller**: `src/workshop.js` exporta `SUPPORT_POINTS` (con `x`, `y`, `z` y el id de ancla de cada punto) y `src/hotspots.js` los importa tal cual (`WORKSHOP_SILL_Y = 0,185`, `REAR_WHEEL = { x: −1,265, z: 0,75, r: 0,315 }`). En la vista «Perfil» solo se pintan los **dos apoyos del lado de la cámara**: `supportHiddenByBody` oculta los del lado opuesto (quedarían flotando sobre la chapa) y `pickFaithful` tampoco los recoge; cualquier apoyo visible vale para el paso.
- **A3 · Herramienta en mano invisible en el paso 7.** El estado sí llegaba al visor (`bayInputFromSession` envía `tool` con `tool.torque_wrench → llave_dinamometrica` y `buildBay` la montaba): la llave **se dibujaba**, pero era casi invisible porque el cárter era blanco, la llave también y la palanca quedaba coplanaria bajo el cárter y detrás de la etiqueta del hotspot (comprobado ampliando la captura). Ahora el cárter es de acero oscuro, la llave (acero brillante, `metallic 0.62`) gira con su vaso de 32 caras alrededor del tapón y la **palanca sale hacia atrás (−x) por debajo del plano del cárter**, lejos de la etiqueta; el cabezal de carraca queda entre el vaso y la palanca. Los rayos contra el GLB real con el coche elevado confirman que la llave del paso 7 es visible al 100 % desde «Bajos» y que las de los pasos 8 (SST) y 11 (llave dinamométrica sobre la unión) lo son desde «Motor». La **llave de mano del paso 9**, que en la primera pasada quedaba como una línea fina y escorzada, se rediseñó en §19.4 (P3-01): visible también en «Motor» y legible en el preview del encuadre real. El gesto `girar` se mantiene (vaivén de la llave y acompañamiento del tapón, 900 ms, sin animación con movimiento reducido).
- **A4/B · Realismo del vano y del motor.** Reescritura de `src/bay.js` (geometría procedural propia, misma API y mismos ids de pieza):
  - **Cavidad**: cubeta de chapa oscura que sigue la caída del faldón y queda **dentro del hueco del GLB** (medido: hueco x 0,62–1,875 m, |z| ≤ 0,795 m): paredes con pestaña de grosor, nervios estampados, refuerzos, panel del cowl con tuercas, piso con nervios y **juntas de goma del borde** (`bay_juntas`, nueva). Ya no asoma por la carrocería.
  - **Motor FA20**: bloque de aluminio con sección redondeada y culatas con aletas de refrigeración y soportes (silentblocks a los largueros); **tapas de balancines de plástico negro** con brida, resalte, 4 bobinas de bujía y 8 tornillos con arandela por lado; **colector de admisión negro** con plenum abultado, 8 conductos curvos con brida y tornillos, cuerpo de mariposa y **tubo de admisión** que rodea la boca de llenado hasta la caja de aire; **tapa de distribución de aluminio** con forma redondeada, nervios, retén, 10 tornillos, caja de termostato, bomba de agua y **jefe mecanizado del filtro**; **poleas** con gargantas (cigüeñal 48 caras, alternador y tensor) y **correa poly-V** como lazo cerrado (envolvente convexa de las poleas); **colectores de escape** curvos con bridas; **alternador** y compresor auxiliar con soportes; **caja de aire** negra con tapa, clips, salida y soporte al piso; **batería** con bandeja, pedestal, 6 tapones de celda, brida con varillas, bornes, cable negativo y **borne positivo** rojo con cable; **torretas** con columna, copa, tuerca central, 3 espárragos y refuerzo; **depósito de refrigerante** con soporte en L, cuello y tapón estriado; **manguitos de goma negra** (superior, inferior y retorno) con 7 **abrazaderas** metálicas; **radiador** con 24 aletas, depósitos, tapón estriado y soportes.
  - **Cárter de aceite**: caja de acero oscuro con brida, paredes escalonadas, cazoleta, 8 nervios laterales, 2 costillas en el fondo, jefe roscado con refuerzo y **16 tornillos** de brida con arandela; tapón de acero brillante con brida y espárrago roscado; junta cobriza/gris entre ambos; al extraer el tapón se ve el orificio roscado oscuro.
  - **Colores y materiales realistas por pieza** (aluminio claro en la tapa de distribución, plástico negro en tapas/admisión, acero oscuro en el cárter, goma negra en manguitos, acero en tornillería, cobre en la junta nueva, azul en el filtro, amarillo en la tapa y la varilla, rojo en el cuello): la paleta `C` de `src/bay.js`. Siguen siendo **colores de presentación**, no el acabado exacto de la unidad real. La luz de taller (`LIGHT_BAY`) y el relleno emisivo de las piezas `bay` no cambian.
  - **Sombreado suave** (`src/geometry.js`, `buildGeometry`): las normales por vértice promedian las caras vecinas que comparten posición y forman un ángulo menor de **40°** (crease de arista viva), ponderadas por área. Cilindros, tubos, toros y curvas se ven redondos; cajas, hexágonos y chaflanes (≥ 45°) conservan la arista viva. Primitiva de revolución con 32–48 segmentos, tubos de 14–22, toros de 12.
  - **Presupuesto**: `BAY_TRIANGLE_BUDGET = 180000` (antes 36 000). Estado base ≈ 50 mil triángulos; estado más cargado (filtro nuevo, bandeja, embudo, varilla extraída, junta, tapón, herramienta y gesto) ≈ **56 mil**; ~15 % del GLB fiel. La geometría de cada pieza se **memoriza por (pieza, estado)** (`GEOMETRY_CACHE`): el primer vano tarda ~80 ms y un cambio de herramienta/paso ~10 ms (medido en Node); las piezas que suben con el elevador copian sus posiciones para no mutar la caché.

### 19.2 Encuadre de cámara de juego (A5)

- **Desplazamiento de encuadre (`shiftX`/`shiftY`, `src/game-camera.js`):** fracción de la media anchura/altura NDC del viewport de referencia 1280×720 (`GAME_HUD_REFERENCE`). `applyGameShift` traslada objetivo y ojo a la vez (misma orientación y distancia), de modo que el sujeto se recoloca en la **zona libre del HUD** (a la derecha de la tarjeta de paso, x ≥ 500, y por encima de la barra inferior, y ≤ 612) sin cambiar la órbita ni el zoom manuales. `viewer.focusView` usa `gamePresetCamera` también para los presets de juego (antes pasaba por `presetCamera`).
- **Presets nuevos** (yaw/pitch/distancia/zoom y desplazamiento): General 76°/15°/caja envolvente con zoom 1,45 y shift (0,31; 0,07); Motor target [1,22; 0,58; 0], 26°/43°/3,2 m, shift (0,39; 0,17) *(preset superado por GT-162: distancia 2,8 m, shift (0,44; 0,14), ver §29)*; Bajos target [1,14; 0,20; 0,03], 52°/−18°/2,05 m, shift (0,34; 0,08); Perfil 76°/15°/5,0 m, shift (0,30; 0,08); Marcha 76°/14°/4,8 m, shift (0,335; 0,08). Con yaw 76° la **columna cercana del elevador** (x=0, z=1,55 m) queda a la izquierda del coche y ya no lo tapa.
- **Verificación numérica a 1280×720** (GLB real y/o silueta del coche, en `test/game-camera.test.ts`): General 623–1198 × 198–597 px; Perfil 596–1197 × 168–580 (igual elevado); Marcha 604–1207 × 166–559; vano completo en Motor 634–1130 × 83–602; cárter + tapón + llave en Bajos 706–1029 × 208–442. Todos dentro de la zona libre 500–1265 × 60–612.

### 19.3 Vista previa sin navegador y pruebas

- `tools/preview.ts`: `--juego` dibuja ahora el **GLB real** (con el capó practicable girado) y usa `gamePresetCamera` (mismo encuadre que la app) a 1280×720; si el GLB no está, cae al modelo técnico. El sombreado por triángulo usa la media de las tres normales de vértice. `--piezas` genera 16 primeros planos en `preview-out/piezas/` (nuevos: `pieza-tapon-llave` / `pieza-tapon-llave-giro` con la palanca hacia atrás, `pieza-union-llave-dinamometrica`; actualizados tapa, embudo, varilla, unión, filtro, cárter, motor…). `preview-out/juego/`, `fiel/`, `taller/` y la raíz regenerados.
- `test/bay.test.ts` (12 pruebas; ver §19.4 para el endurecimiento de anclas y la prueba de la llave de mano): `GT-140` sombreado suave (cilindro de 32 caras con normal única; caja y hexágono con aristas vivas; manguito con normales giradas respecto a la cara), anclas de hotspots **iguales a las constantes compartidas** (no solo dentro de la caja), embudo sobre la boca y no sobre el depósito, apoyos sobre el faldón y sobre las gomas de los soportes del taller, ocultación por carrocería; presupuesto y umbrales de detalle actualizados.
- `test/bay-viewer.test.ts` (7 pruebas): + apoyos visibles solo del lado de la cámara en «Perfil» (y los del lado izquierdo al girar la cámara), + estado real de los pasos 7, 8, 9 y 11 (con `use` de la app) montando la herramienta correcta en `handToolIds`.
- `test/game-camera.test.ts` (4 pruebas): + encuadre en la zona libre del HUD para los cinco presets, `applyGameShift`, y la prueba de materiales realistas por pieza.
- `test/faithful.test.ts` (`:79-80`): el tapón usa `BAY_PART_POSITIONS.tapon_vaciado` (derivado de `BAY_DRAIN`). La igualdad de tapa, varilla, filtro, unión, tapón y cárter con `BAY_PART_POSITIONS` se comprueba en `test/bay.test.ts:500-501`.
- **Suite tras §19.4:** `npm test` **346/346**; `npm run validate:packs` sin cambios (BRZ `37ce3352…`, GT86 `db9c7a3a…`, 0 errores / 0 avisos).
- **No verificado aquí:** render WebGL real en navegador (los previews usan el rasterizador propio, que reproduce la luz y las normales pero no compila shaders), fps en portátil con GPU integrada y accesibilidad real con teclado/lector de pantalla. Los previews no incluyen el HUD: la zona libre está calculada en las pruebas.


### 19.4 Cierre de la re-auditoría de QA (P2-01 y P3-01 · 2026-12-17)

Correcciones sobre el informe `docs/reviews/2026-12-17-reauditoria-cierre-pasada-visual-realismo-3d.md` (PARTIAL, 0 P0/P1). Sin cambios en packs, núcleo, compilador ni `docs/`.

- **P2-01 · Fuente única de las anclas (corregido).**
  - `src/bay.js` exporta las constantes de geometría `BAY_FILLER`, `BAY_DIPSTICK`, `BAY_FILTER_AXIS`, `BAY_UNION` y `BAY_DRAIN` y **deriva de ellas `BAY_PART_POSITIONS`**; las alturas de presentación de tapa, varilla y tapón son la constante local (no exportada) `ANCHOR_Y` (`src/bay.js:154`: 0,745 / 0,79 / 0,085), que entra en esa tabla. La geometría, el enfoque de cámara (`getBayPartPosition`) y los hotspots leen esa misma tabla.
  - `src/workshop.js` **exporta `SUPPORT_POINTS`** con `anchor` (id del marcador: `apoyo_del_der`, `apoyo_del_izq`, `apoyo_tras_der`, `apoyo_tras_izq`), `x`, `y` (altura de presentación del marcador: 0,18 delante / 0,20 detrás) y `z` (±0,845). Los brazos, gomas y soportes del taller se siguen colocando con `x`/`z` de esos mismos puntos.
  - `src/hotspots.js` **ya no contiene literales de posición**: importa `BAY_PART_POSITIONS` y `SUPPORT_POINTS`; las piezas del vano usan su entrada de `BAY_PART_POSITIONS` (tapa, varilla, filtro, unión, tapón y cárter), los apoyos su entrada de `SUPPORT_POINTS` y la entrada `EXTRA` de la varilla toma su posición de `BAY_PART_POSITIONS.varilla_nivel`. Se elimina la tabla duplicada `BAY_PRESENTATION_POSITION`.
  - **Valores divergentes alineados a la geometría:** `filtro_aceite` pasa de `[1,6; 0,5; 0,18]` a `[1,6; 0,46; 0,18]` (eje real del filtro: `FILTER_CENTER_INSTALLED`, `BAY_FILTER_AXIS`) y `union_filtro` de `[1,51; 0,5; 0,18]` a `[1,49; 0,46; 0,18]` (`BAY_UNION.x + 0,02`, cara del hexágono/base de la unión). El tapón usa `[1,09; 0,085; 0]` (`BAY_DRAIN` + cabeza del tapón) y el cárter `[1,16; 0,17; 0]`, ambos dentro de su pieza (el del tapón, con el tapón puesto).
  - **Prueba endurecida** (`test/bay.test.ts:492`, «bay (GT-140): las anclas de los hotspots caen sobre la geometría que se pinta y los apoyos en el faldón»; el comentario de `:497` la identifica como P2-01): igualdad exacta (`assert.deepEqual`) del hotspot con `BAY_PART_POSITIONS[id]` para tapa, varilla, filtro, unión, tapón y cárter; `BAY_PART_POSITIONS` comparada con las constantes exportadas (`BAY_FILLER`, `BAY_DIPSTICK`, `BAY_FILTER_AXIS`, `BAY_UNION`, `BAY_DRAIN`); cada ancla dentro de su pieza **sin margen**; y para los apoyos, igualdad exacta de cada hotspot con `[p.x, p.y, p.z]` de `SUPPORT_POINTS` más la alineación de las gomas del taller con esos puntos (±65 mm en x, ±45 mm en z). `test/faithful.test.ts` comprueba que el tapón usa `BAY_PART_POSITIONS.tapon_vaciado`. El README (§19.1–19.3) se ha corregido para describir lo que hace el código.
- **P3-01 · Llave de mano del paso 9 legible en «Motor» (corregido en geometría y vista previa; verificado en navegador real el 2026-12-17 (~21:09 CET) con el bundle final — capturas `visual/capturas-modo-juego-2026-12-17/despues-14-paso9-llave-mano-motor.png`, `despues-15-paso9-llave-mano-zoom.png`, `despues-16-paso9-union-detalle-motor.png` y sesión 23/23 en `despues-17-sesion-completa-23.png` — y cerrado por QA en la re-auditoría de cierre, `docs/reviews/2026-12-17-reauditoria-cierre-correcciones-p2-01-p3-01.md`: PARTIAL con PASS técnico; P2-01 y P3-01 cerrados; 0 P0/P1/P2).**
  - **Causa:** el anillo de la llave rodea el hexágono de la unión (eje x) y el mango subía recto en el plano YZ; la cámara «Motor» mira casi a lo largo de −z (ojo ≈ [1,58; 3,07; 2,58] con el coche elevado), así que el anillo quedaba casi de canto y el mango era una barra vertical fina (≈ 0,022 × 0,011 m → ~7 px de ancho a 1280×720) de acero claro sobre el gris del piso, medio tapada por la etiqueta del hotspot.
  - **Rediseño (`src/bay-tools.js`, `buildHandWrench`):** anillo de estrella de 32 caras (r 0,052–0,076 m, 24 mm de canto) alrededor del hexágono; mango **inclinado 20° hacia −z** (dirección (0; 0,94; −0,34)) para que en pantalla sea una diagonal larga sobre el fondo oscuro del vano en vez de una vertical escorzada; **espiga ancha de 42 mm** cuya cara ancha mira a la cámara (`addBeam` con `up=[0,0,1]`: ancho en x, grosor en el plano perpendicular) con **nervio central en relieve**; collarín y **empuñadura cilíndrica estriada** (Ø 46–48 mm, anillos alternos) con remate redondeado; acabado **cromo pulido** (`C.chrome = [0,9; 0,92; 0,96]`, `metallic 0.72`, `roughness 0.22`) en lugar del acero medio. ~1 300 triángulos (antes ~640). El anillo sigue abrazando la unión sin tapar el hexágono y el mango sube por delante del frente del motor, dentro del hueco del vano (AABB sin elevar: x 1,507–1,561; y 0,384–0,862; z 0,025–0,256).
  - **Medición en el encuadre real (Motor, 1280×720, coche elevado, estado del paso 9):** caja en pantalla **57 × 154 px** (antes ~30 × 92 px), de (955,261) a (1012,415), frente al ancla de la unión en (952,386): el mango sube ~125 px por encima del punto del hotspot y la etiqueta (que se dibuja a la derecha del punto) solo puede solapar el primer tramo del anillo/collarín. Rayos desde el ojo de la cámara: **131/131** vértices muestreados visibles contra el vano y contra el GLB real (capó separado), y **100 %** de la malla contra el resto del vano. Fondo dominante tras el mango: piso del vano (L≈0,16) y caja de batería (L≈0,08), oscuros frente al cromo.
  - **Prueba nueva** (`test/bay.test.ts`, «GT-140/P3-01»): con la cámara real del preset Motor a 1280×720 y el estado del paso 9, exige cromo (`lum > 0,85`, `metallic ≥ 0,65`, `roughness ≤ 0,28`), silueta en pantalla ≥ 45 px de ancho y ≥ 110 px de largo, mango que sube ≥ 110 px por encima del ancla del hotspot, ≥ 98 % de vértices muestreados sin oclusión por el resto del vano, y llave dentro del vano y bajo la piel del capó.
  - **Vista previa:** `--piezas` actualiza `pieza-union-llave.png` (cámara 26°/43°, 1,35 m) y `--juego` añade `juego/juego-motor-paso9.png` con el **GLB real y el encuadre real** del paso 9 (1280×720); revisado a ojo: la llave se distingue como una herramienta de cromo inclinada sobre el piso oscuro, con anillo en la unión, espiga ancha con nervio y empuñadura estriada.
  - **Verificación en navegador real (Chromium/WebGL, 1280×720, 2026-12-17 ~21:09 CET, bundle final) y límites:** la captura del paso 9 confirma la llave de cromo sobre el piso oscuro del vano; en el encuadre Motor el marcador del hotspot tapa parte del anillo y el mango estriado se ve por encima, y al acercar la cámara la llave es inequívoca (`despues-14-paso9-llave-mano-motor.png`, `despues-15-paso9-llave-mano-zoom.png`, `despues-16-paso9-union-detalle-motor.png`). QA dejó la observación cosmética O-04 (la etiqueta del hotspot solapa parte del anillo en el detalle; sin acción necesaria) y cerró P3-01 (`docs/reviews/2026-12-17-reauditoria-cierre-correcciones-p2-01-p3-01.md`). Siguen sin verificarse en real: fps en GPU integrada, lector de pantalla real y contraste/zoom 200 %.
- **Archivos tocados en esta pasada:** `src/bay.js`, `src/bay-tools.js`, `src/hotspots.js`, `src/workshop.js`, `tools/preview.ts`, `demo/viewer-3d.bundle.js` (regenerado), `test/bay.test.ts`, `test/faithful.test.ts`, `preview-out/piezas/pieza-union-llave.png` y `preview-out/juego/juego-motor-paso9.png` (más el resto de previews regenerados de `piezas/` y `juego/`). `apps/desktop/` no necesita cambios: el contrato `setBayState`/`setHotspotStates` no cambia y sus pruebas siguen en verde.

## 20. GT-141 · Tercera pasada de realismo: PBR, sombras, grano procedural y detalle de piezas (2026-12-17)

> Nota: la disposición del vano descrita en esta sección quedó superada por el rework de §24 (GT-151, 2026-12-18; lados, piezas y anclas nuevos); se conserva como registro histórico de la pasada. Véase también P3-07 de la reauditoría QA.

**Motivo.** El propietario vio el vano en navegador real y pidió «más realismo a las piezas»: el vano seguía pareciendo «de plástico/juguete» (sombreado plano con un especular Blinn acotado, sin tone mapping ni gamma, sin sombras ni oclusión, colores planos y saturados, piezas con un único color/material cada una y herramienta gris sin reflejos). Esta pasada sólo toca `packages/viewer-3d/` (geometría procedural propia, determinista, sin datos nuevos de dominio ni de pack, sin imágenes de Toyota; las ilustraciones de `biblioteca-privada/GT86/` siguen siendo sólo referencia interna de formas y proporciones).

### 20.1 Qué cambia

- **Modelo PBR en el renderizador (`src/renderer-webgl.js` + nuevo `src/light-rig.js`).**
  - Especular **Cook-Torrance GGX** con **Fresnel de Schlick** y geometría Smith-Schlick, conservación de energía (`diffuse = albedo·(1−F)/π`, `F0 = mix(0.04, albedo, metallic)`), flujo **metallic/roughness real**: `uMetallic`/`uRoughness`/`uSurface` se usan de verdad en el PBR y, en las piezas con sub-materiales, el flujo viaja por vértice (`aMat`).
  - **Luces:** ambiente hemisférico cielo/suelo + **clave cálida** (arriba-delante), **relleno frío**, **contraluz** y luz de cámara, todas con especular; el techo técnico no cambia.
  - **Entorno analítico con tres «softboxes»** (panel cenital grande, tira lateral fría y panel cálido) definidos en `src/light-rig.js` y generados en el GLSL desde las mismas constantes: el cromo y la pintura reflejan franjas creíbles y el desenfoque crece con la rugosidad. El reflejo base pondera cielo/suelo con el vector reflejado.
  - **Tone mapping fílmico ACES aprox. (Narkowicz) + gamma 2.2 + dithering determinista de 1 LSB** (`hash21(gl_FragCoord)`) para evitar bandas. Exposición por preset de luz (`LIGHT_EXTERNAL`, `LIGHT_WORKSHOP`, `LIGHT_BAY`, `LIGHT_TECHNICAL`).
  - **Paleta display→lineal:** los colores de presentación (los de siempre, con los umbrales que fijan las pruebas) se convierten a albedo lineal con `pow(c, 2.2)` dentro del PBR, de modo que los negros (plástico, goma, batería) se leen negros y los metales conservan contraste.
  - **Oclusión ambiental por vértice (AO de cavidad)** horneada en `buildGeometry` (`src/geometry.js`): cada vértice compara sus vecinos soldados por posición con su normal suavizada; los pliegues cóncavos se oscurecen (0,32…1) y los convexos/planos quedan a 1. Se usa en el ambiente y en el reflejo especular, y guía el polvo leve en recovecos.
  - **Mapa de sombras direccional con PCF 3×3** (1024², profundidad empaquetada en RGBA8, sin extensiones ni `WEBGL_depth_texture`): la luz clave proyecta sombras de las piezas del vano sobre las propias piezas del vano (bajo el colector, entre piezas, alrededor de tornillos, sombra de la herramienta sobre el piso). El mapa se **cachea** y sólo se rehace cuando cambia el entorno del vano o el movimiento de sus piezas; si el framebuffer no está completo (o WebGL simulado) las sombras se desactivan sin romper nada. Sin texturas externas: el único `sampler2D` del shader es `uShadowMap` (render target interno).
  - **Detalle superficial procedural determinista** (sin texturas, sin `Math.random`): `hash31` + `valueNoise3` con 7 tipos de superficie (`SURFACES`: 1 aluminio fundido, 2 plástico, 3 goma, 4 acero cepillado, 5 pintado, 6 pulido, 7 `brillo`) que modulan grano de normal (muy sutil), rugosidad y albedo; el polvo se acumula donde baja el AO. Los parámetros viven en `SURFACE_DETAIL` (`src/light-rig.js`), incluida la rama 7 en `pbrGlsl()` (ver §21: antes faltaba en el GLSL). El grano lleva **filtro LOD por huella de píxel** (`detailWeight`, mismo criterio en JS y GLSL con `uPixelAngle`): se desvanece entre 0,25 y 0,7 ciclos/píxel y no se evalúa por encima, para que no aparezca moteado («camo») en superficies planas alejadas.
  - **El modelo técnico queda intacto** (`uPbr = 0` → fórmula original 0.32 + 0.42·key + 0.30·head, sin tone mapping) y el GLB fiel conserva sus materiales, presets de cámara, hotspots y capó practicable; sólo cambia su iluminación (PBR + ACES), con el mismo programa de malla.
- **Materiales por vértice (sin más draw calls):** `createBuilder()/setMaterial(builder, material)`; `buildGeometry` devuelve `colors`, `mats` (metallic, roughness, surface, AO) y `ao`. El buffer intercalado del renderer pasa a `STRIDE = 13` (posición, normal, color, material+AO). Una pieza puede mezclar plástico negro, goma, acero, cobre, latón y aluminio (p. ej. `bay_motor_tapas` reúne tapa de plástico, bobinas, latiguillos, rampa de inyectores, PCV y tornillos) manteniendo su id, su recuento y su draw call.
- **Geometría y materiales (`src/bay.js`, `src/bay-tools.js`, `src/detail.js`):** más segmentos en cilindros/tubos/revoluciones grandes y detalle donde mira la cámara:
  - Tapas de balancines: bobinas con zapatilla de goma, conector y latiguillo hasta el canal de cables, rampa de inyectores con racord/abrazaderas/inyectores con conector, válvula PCV con manguito en codo, tornillos con arandela.
  - Admisión: plenum con placa y tornillos, conductos de 20 caras con brida y tornillería, cuerpo de mariposa de aluminio con eje, leva, tope y **muelle helicoidal**, tubo de admisión corrugado (fuelles) de 24 caras.
  - Motor: bloque con más caras de sección, culatas con 7 aletas, costillas, tapones de galería de latón, segundo tornillo de soporte, sensor de detonación con conector y latiguillo.
  - Tapa de distribución: más caras, nervios, interruptor de presión de aceite, labio de goma del retén, 12 tornillos perimetrales con arandela, jefe del filtro con 4 tornillos.
  - Poleas (56/42/36 caras) con aligeramientos y tornillería; correa de 12 caras; escape con tuercas de latón en las bridas; caja de aire con nervios, clips metálicos y tornillos; batería con refuerzos, bornes de plomo, cable y brida atornillada; torretas con gussets, goma y espárragos; depósito con marcas de nivel y soporte atornillado; manguitos de 26 caras; abrazaderas tipo resorte con orejas dobles y tornillo; alternador con aletas y soportes atornillados.
  - Lubricación: tapa de llenado con junta tórica, lengüeta de sujeción y estrías más finas (48 caras), tubo de varilla con orejeta y tornillo, unión con base/hexágono/espárrago de 28 caras y agujero roscado al extraerla, filtro con base de acero + cordón de goma + cuerpo pintado y banda acanalada (72 caras), cárter con esquinas más suaves y jefe roscado, tapón con brida y rosca, junta cobriza.
  - Herramientas: cromo pulido con collarines y remaches en las cabezas, empuñadura de goma estriada, ventana de escala sin cifras (llave dinamométrica), copa y barra de cromo con hexágono oscuro (SST), llave de mano con doble chaflán, nervio y remaches; trapo con material propio.
- **Vistas previas (`tools/preview.ts`):** el rasterizador de referencia evalúa ahora **PBR por píxel** (misma fórmula de `src/light-rig.js`, interpolación de normales/material corregida por perspectiva), **AO por vértice** y **sombras software PCF 3×3** con el mismo encuadre ortográfico (`shadowMatrixForBox` exportado por el renderer). Añade filtros de iteración `--vista=…` y `--ss=1|2`. Nuevos primeros planos: `pieza-bobinas`, `pieza-admision-mariposa`, `pieza-caja-aire`, `pieza-frontal-motor`, `pieza-torretas` y `pieza-llave-cromo`.

### 20.2 Presupuesto, triángulos y tiempos medidos

- **`BAY_TRIANGLE_BUDGET` = 180 000** (no ha hecho falta subirlo: el medido queda holgado).
- Medido en Node 26 (Windows, 2026-12-17), vano de 30 piezas:
  - **Base** (`{ known: true, activePart: "tapa_llenado" }`): **75 512 triángulos** (antes 49 462; ×1,53).
  - **Estado cargado** (tapón puesto + junta nueva + bandeja + vaciado + llenado + filtro extraído/nuevo + varilla extraída + llave dinamométrica + gesto de giro): **82 344 triángulos** (antes 55 598). Margen frente al presupuesto: **97 656 triángulos (54 %)**. El vano sigue siendo ~7 % de los ~1,15 M de triángulos del GLB fiel.
  - **Tiempo de construcción:** primer vano en proceso nuevo (caché fría, incluye normales suaves, AO y materiales por vértice): **≈ 172 ms** (objetivo < 200 ms; medido 159–172 ms entre ejecuciones). Segundo vano con la misma clave (caché `GEOMETRY_CACHE` por pieza+estado): **≈ 20 ms** (antes 11 ms).
  - **Caché:** por (pieza, estado). Las piezas que suben con el elevador copian sólo posiciones (`offsetPartY`) y conservan AO, color y materiales.
  - **Draw calls por pieza:** los sub-materiales no añaden draw calls (1 por pieza, 30 piezas + herramienta). El mapa de sombras añade un pase de profundidad de 1024² sólo cuando cambia el vano o hay gesto animado; en órbita de cámara estática no se repite. El grano procedural sólo se evalúa en superficies con `surface > 0` (el GLB fiel usa `surface = 0`: no paga ruido).

### 20.3 Pruebas

- **Nuevo `test/realism.test.ts` (8 pruebas):** tone mapping y gamma monótonos y acotados; ruido/entorno deterministas y softboxes unitarios; cromo que refleja el panel cenital frente al suelo, plástico negro oscuro, amarillo apagado, efecto de la rugosidad, de la sombra y del AO; AO de cavidad en un canal en L (arista < 0,75) y plano limpio (= 1); materiales por vértice por sub-zonas (rangos, coherencia `mats.w = ao`, tapa con acero+plástico+goma, filtro azul dominante, recovecos ocluidos); umbrales de detalle por pieza, herramienta cromo+goma y presupuesto base/cargado con margen; encuadre determinista del mapa de sombras; ausencia de `Math.random` en `src/` y presencia de `uShadowMap`/`acesTone`/`envReflection`/`pbrDirect`/`vnoise`/`uRim`/`uPbr` en el renderer.
- **`test/external-model.test.ts` actualizado:** el test del shader del modelo fiel sigue exigiendo hemisférica, relleno, brillo y exposición, y ahora comprueba que **el único `sampler2D` es `uShadowMap`** (sin texturas ni mapas de material externos).
- **`test/bay.test.ts` / `game-camera.test.ts`:** sin cambios de contrato; los recuentos mínimos, anclas de hotspots, presupuesto (≤ 200 000) y la prueba P3-01 de la llave de mano siguen en verde.
- **Bundle:** `demo/viewer-3d.bundle.js` regenerado con `tools/build-bundle.ts` (incluye `src/light-rig.js`).

### 20.4 Vistas previas regeneradas (`preview-out/`)

- `piezas/`: 22 primeros planos (`pieza-*`: los 16 anteriores + 6 de la tercera pasada) + 7 copias de las vistas base del modelo técnico.
- `juego/`: 14 vistas `juego-*` (las 6 de la tercera pasada + `juego-motor-frontal`, `juego-motor-zoom-max`, `juego-general-zoom-max` y `juego-trasera-techo` de la cuarta, §21 + `juego-paso22-varilla-motor`, `juego-paso22-varilla-general`, `juego-paso11-union-motor` y `juego-paso11-union-general` de la regresión, §21.5) + 7 copias de las vistas base.
- `taller/`: **10 vistas `taller-*`** (4 de conjunto: `taller-suelo`, `taller-elevado`, `taller-lateral`, `taller-cenital`; y 6 primeros planos de la pasada de modelado del entorno, §22.4: `taller-elevador-suelo`, `taller-elevador-elevado`, `taller-carro`, `taller-bandeja-rejilla`, `taller-gato`, `taller-paredes`) + 7 copias de las vistas base.
- `fiel/`: las 5 vistas del GLB fiel (`fiel-motor`, `fiel-bajos`, `fiel-inspeccion`, `fiel-marcha`, `fiel-perfil`) + 7 copias de las vistas base.
- Raíz: las 7 vistas base del modelo técnico (`gt86-*.png`).
- `final/`: copia de conjunto (7 base + 14 `juego-*` + 10 `taller-*` + 5 `fiel-*` = 36 archivos). Total de `preview-out/`: **122 PNG** (instantánea de esta pasada; el inventario vigente es el de §23.3: **128 PNG**).
- **Retirados en la cuarta pasada (P2-01 de la auditoría de la tercera):** los 9 archivos obsoletos que no regeneraba `tools/preview.ts` (`fiel/gt86-*.png` ×7, `fiel/fiel-motor-zoom.png` y `final/fiel-motor-zoom.png`); `final/` ya no contiene `fiel-motor-zoom`. Todas las vistas se regeneraron en la pasada de modelado del entorno (§22.4) con el rasterizador PBR/sombras, el LOD nuevo, el culling de paredes corregido y las herramientas de muestra del carro; no quedan archivos obsoletos.

### 20.5 Límites y verificación en navegador real (actualizado 2026-12-17)

- **Verificación en navegador real de Mavis (2026-12-17, 22:38–22:44 CET):** consta en `docs/04-hoja-de-ruta.md` §10 y `docs/08-backlog-mvp.md` (GT-136/GT-138): la app real cargó el bundle de la tercera pasada (`14953659…`, 458 938 bytes) con **0 avisos/errores de consola** y **144 fps** de media (359 fotogramas, 6,95 ms de media, p97 7,1 ms, máx 7,4 ms) en GPU discreta **AMD Radeon RX 9060 XT** vía ANGLE/D3D11, y la sesión guiada del GT86 llegó a 23/23 pasos. Esto es evidencia de Mavis/QA en navegador real; el autor de esta sección no la ha reproducido.
- **Límites que siguen abiertos:** fps en **GPU integrada** (objetivo 60 fps a 1080p), lector de pantalla real, contraste/zoom 200 %, sesión WebGL propia de QA y sombra de la carrocería. Las vistas previas software reproducen la fórmula PBR y las sombras, pero no son idénticas bit a bit al shader (precisión de GPU, dithering y supermuestreo).
- **Corrección visual posterior (cuarta pasada, §21):** los errores gráficos reportados por el propietario tras la tercera pasada (moteado «camo», piezas que atraviesan la carrocería, cámara dentro del capó, hotspots flotando sobre la chapa) están corregidos y cubiertos por las vistas previas software y las pruebas de Node y **verificados en navegador real por Mavis el 2026-12-18** (00:01–00:04 CET: 0 avisos/errores, 144 fps, sin moteado ni atravesados, límites de cámara con arrastre/rueda reales, hotspot de la varilla visible y pulsable en el paso 22, unión atenuada y pulsable en General, dos sesiones 23/23; capturas `visual/capturas-modo-juego-2026-12-17/fix5-*` y `fix6-*`; ver `docs/04-hoja-de-ruta.md` §10). Queda pendiente la verificación independiente de QA en navegador real (QA no dispone de navegador en este entorno).
- **Sombras:** el mapa direccional sólo relaciona piezas del vano entre sí (no proyecta la carrocería GLB ni el coche sobre el suelo del taller: ahí sigue la sombra de contacto del shader de suelo). Si el framebuffer de sombras no está disponible, las sombras se desactivan y el resto del PBR sigue funcionando.
- **GLB fiel:** la verificación visual aquí es la vista previa software (`juego-motor`, `fiel-*`); el aspecto real de la pintura/cristales con PBR + ACES debe confirmarse en navegador y no cambia la fidelidad geométrica ni los presets de cámara.
- **Rendimiento del vano:** el coste por fotograma sube por el PBR por píxel, el grano procedural sólo en piezas del vano y el pase de sombra cacheado; el umbral de degradación automática (`perf.js`) sigue siendo provisional y sin calibrar.

## 21. Cuarta pasada · Corrección visual: moteado, piezas fuera de la envolvente, cámara de juego y hotspots (2026-12-17)

> Nota: la disposición del vano descrita en esta sección quedó superada por el rework de §24 (GT-151, 2026-12-18; lados, piezas y anclas nuevos); se conserva como registro histórico de la pasada. Véase también P3-07 de la reauditoría QA.

**Motivo.** Tras la tercera pasada (GT-141), el propietario reportó «hay errores gráficos» en la app real y Mavis los reprodujo parcialmente en navegador real (capturas `visual/capturas-modo-juego-2026-12-17/bug4-*`). Esta pasada sólo toca `packages/viewer-3d/` (visor, preview y README); no cambia packs, `sim-core`, `pack-compiler`, datos de dominio ni el GLB de terceros. Las posiciones del vano siguen siendo **presentación ilustrativa** (no cotas ni datos del pack).

### 21.1 Causas raíz encontradas

1. **Moteado «camo» en placas planas (dos causas sumadas).**
   - **Ruido procedural sin filtrar (aliasing).** El detalle superficial de la tercera pasada (frecuencias 300–1200 ciclos/m) se evaluaba por píxel sin filtro de huella: a las distancias del modo juego (1,5–3 m) un píxel abarca más de medio ciclo de ruido y el grano se convierte en sal-y-pimienta estable sobre superficies planas (tapa de distribución, piso del vano, paredes). Reproducido en `tools/preview.ts`: con las sombras desactivadas el moteado seguía; con `detail = false` desaparecía. Afectaba a `light-rig.js` (`shadePbr`) y al GLSL generado por `pbrGlsl()` / `renderer-webgl.js`.
   - **Caras coplanares exactas dentro del vano (z-fighting).** La pata de la caja de aire (`bay_caja_aire`) tenía su cara exterior en `z = 0,755`, justo el plano de la pared del vano (`bay_vano`); el soporte del depósito de refrigerante (`bay_deposito`) en `z = -0,755`, la pestaña de las torretas en `z = ±0,755` y los topes de los depósitos del radiador en `y = 0,660`, el mismo plano que el «ledge» del soporte frontal. Dos superficies a la misma profundidad con distinto color parpadean por píxel en GPU (en la vista previa software el empate exacto se resuelve por orden, por eso allí se veía el ruido, no el tablero de ajedrez).
   - **Sombras:** no era la causa del moteado, pero se ha endurecido el sesgo por si el acné aparecía en superficies rasantes con el PCF 3×3 (ver 21.2).
2. **Piezas que atraviesan la carrocería.** Se midió la envolvente real del hueco sobre el GLB fiel (mallas `m38`/m15/m25/m19/m49 del morro y `m31`/m44 del cowl): el hueco **se cierra en cuña hacia el morro** (a la altura del borde del capó, y ≈ 0,60–0,69, el borde libre pasa de |z| ≈ 0,68 en x = 1,50 a |z| ≈ 0,41 en x = 1,84) y el cowl del GLB llega hasta x ≈ 0,87–0,90. Con la pasada anterior:
   - el **radiador** (`bay_radiador`, x = 1,79, depósitos en z = ±0,585, tapón hasta y = 0,718) asomaba por el parachoques/faro: el tapón estriado de `crop-der.png` y el depósito lateral en el hueco del faro de `crop-izq2.png`;
   - la **batería** (x 1,515–1,775, z hasta −0,615, y > 0,60) se metía en el hombro del morro (m38);
   - la **caja de aire** (x desde 0,80) tocaba el panel del cowl del GLB (m31);
   - el **depósito de refrigerante** y su soporte quedaban fuera de la cuña en x > 1,45;
   - el colector de escape cruzaba la pared trasera (x = 0,69 < 0,68).
   - Nota: el GLB de terceros trae una **caja negra interior** en el vano (`m2p0`, x 0,88–1,60, |z| ≤ 0,48, y ≤ 0,68). No se modifica el GLB; desde el encuadre Motor (ojo en z > 0,755) la tapan las paredes del vano, pero en órbitas casi frontales puede verse como revestimiento oscuro del vano.
3. **Cámara dentro del capó / carrocería.** El modo juego usaba los límites del modelo fiel (distancia mínima 1,2 m, sin tope de giro ni de paneo). Al acercar con la rueda (o tras girar) el ojo entraba en la carrocería y en la losa del capó abierto a 55° (bug4-05, bug4-08, bug4-13), y el paneo podía sacar el encuadre del HUD.
4. **Hotspots a través de la carrocería y rótulo sobre la herramienta.** Sólo se ocultaban los puntos de apoyo del lado opuesto; las piezas del vano se pintaban siempre (bug4-03/10/11/13: anillo y rótulo sobre techo, puerta o parachoques). Además el rótulo del modo compacto se colocaba a la derecha del anillo y tapaba la llave de mano sobre la unión en el encuadre Motor.
5. **Parachoques/parrilla en ACES.** Los huecos negros y aristas raras de faros y labio del parachoques son geometría del GLB fiel (mallas interiores negras y lentes translúcidas que la vista previa omite porque no dibuja translúcidos; en la app el cristal se pinta con su opacidad). El PBR/ACES no los crea y **no se han maquillado**.
6. **Hallazgos de QA de la tercera pasada:** P2-01 (9 previews obsoletos y §20.4 inexacto), P3-01 (paridad de `surface = 7` «brillo»), P3-02 (§20.5 desactualizado), P3-03 (§11 sin 4 archivos de prueba), P3-04 (regex de samplers sin calificadores de precisión), P3-05 (textura de sombra enlazada durante el pase al FBO y fuga en la rama `catch`).

### 21.2 Qué cambia

- **LOD del grano procedural y paridad JS/GLSL (`src/light-rig.js`, `src/renderer-webgl.js`, `src/viewer.js`, `tools/preview.ts`).**
  - Nuevo `detailWeight(cyclesPerPixel)` (`light-rig.js:201`): peso 1 hasta 0,25 ciclos/píxel, baja suave con `smoothstep` hasta 0 en 0,7; por encima no se evalúa el ruido. Huella = `distancia · pixelAngle / max(ndv, 0,2)`, con `pixelAngle = 2·tan(fovY/2)/alto_px`. El GLSL usa `uniform float uPixelAngle` (`renderer-webgl.js:116`, rama en :252) y `viewer.js` lo pasa por fotograma desde la cámara y el búfer real; la vista previa lo calcula con el mismo criterio. En primeros planos el grano se mantiene; a distancia de juego desaparece (sin moteado y con menos coste).
  - **P3-01:** `SURFACES.brillo = 7` (`light-rig.js:90`) y `pbrGlsl()` genera la rama de la superficie 7 con los mismos parámetros de `SURFACE_DETAIL[7]` que aplica `shadePbr`. Se corrige además la aplicación del polvo en `shadePbr` (se aplicaba dos veces al canal verde; ahora una sola vez por canal, igual que el `mix()` del GLSL).
- **Sombras más robustas (`src/renderer-webgl.js`).** Desplazamiento por normal en el vértice 0,003 m (`renderer-webgl.js:81`), `SHADOW_BIAS = 0,0022` con pendiente ×3 (`:418`) y los mismos valores en `tools/preview.ts`. **P3-05:** la textura de sombra se desenlaza antes de enlazar el FBO (`:877`) y se vuelve a enlazar al terminar; la inicialización limpia `fb`/`tex`/`depth` también en la rama `catch`.
- **Vano dentro de la envolvente real (`src/bay.js`).**
  - Nuevo perfil `RIM_HALF_Z` / `rimHalfZ(x)` (`bay.js:240`) que estrecha el vano en cuña hacia el morro; las paredes laterales, la pestaña, las juntas de goma y el piso siguen ese perfil; el piso se construye como tira de anchura variable sin caras laterales, los nervios se acortan al tramo recto y la pared frontal y su «ledge» se estrechan a |z| = 0,385.
  - **Radiador** (`bay.js:528`): x = 1,68, núcleo de 0,78 m, depósitos en z = ±0,41 (tope y = 0,65), tapón dentro de la cuña (|z| ≤ 0,455), soportes superiores/inferiores en z = ±0,27 y bridas 1 mm sobre el piso. Manguitos, retorno y abrazaderas siguen la nueva posición.
  - **Caja de aire** (`bay.js:1131`): x 0,90–1,18 (despejada del cowl), pata con cara exterior en z = 0,744 (11 mm dentro de la pared) y tornillos dentro del vano; el tubo de admisión acompaña la salida.
  - **Batería y borne** (`bay.js:1162`): x 1,35–1,61, z −0,355…−0,545 (centro 1,48 / −0,45), despejada del hombro del morro, de la torreta y del depósito; cable y brida reajustados.
  - **Depósito de refrigerante** (`bay.js:1251`): 2 cm atrás y 2 cm hacia dentro; soporte en z = −0,73 y tornillo dentro del vano. Torretas: pestaña a z ≤ 0,738. Escape: extremo en x = 0,725 (sin cruzar la pared trasera). Juntas laterales 1,4 cm dentro de la pared.
- **Cámara de juego acotada (`src/game-camera.js`, `src/viewer.js`, `src/math3d.js`).**
  - `GAME_CAMERA_LIMITS` (`game-camera.js:94`) por preset: giro (`yawSpan`), inclinación y distancia (Motor: 1,95–4,6 m, pitch 27–68°, giro ±55° alrededor de 26°; Bajos: 1,35–3,0 m, pitch −45…−6°; General/Perfil/Marcha: 0,6×–1,5× de su distancia base con pitch y giro acotados).
  - `gameCameraLimitsFor()` deriva los límites de la cámara base con elevación; `cameraClamp` respeta `minYaw/maxYaw` si están definidos; `clearGameCamera()` (`game-camera.js:162`) aleja el ojo si cae dentro de la caja de la carrocería (`GAME_KEEP_OUT.body`) o de la losa del capó abierto a 55° (`GAME_KEEP_OUT.hood`), sin pasar del máximo.
  - `viewer.js` guarda el contexto `state.game` al enfocar un preset `juego_*` (se limpia con presets del modelo fiel, `resetCamera`, cambio de modelo, `selectHotspot`, etc.), aplica esos límites en órbita/zoom/teclado y **deshabilita el paneo** en modo juego.
- **Hotspots ocluidos y rótulo retranqueado (`src/occluder.js` nuevo, `src/viewer.js`, `src/layout.js`).**
  - `buildOccluder(model)` (`occluder.js:15`) voxeliza en una rejilla de 5,5 cm la superficie opaca del GLB (excluye el capó practicable y los cristales/pilotos translúcidos) de forma determinista; `occluderBlocks()` (`:85`) indica si el segmento cámara→hotspot la atraviesa. Se construye una vez al cargar el modelo (`viewer.js:1226`) y `updateHotspots` oculta el anillo y el rótulo si está ocluido (`viewer.js:441`). Los puntos de apoyo conservan su regla propia (`supportHiddenByBody`).
  - En modo compacto (juego) el rótulo del objetivo se coloca **encima del anillo, centrado y retranqueado 26 px** (`viewer.js:470`, `layout.js` con `offsetY`), para no tapar la herramienta en mano; en la vista clásica sigue al lado.
- **Previews de regresión (`tools/preview.ts`).** Nuevas vistas `juego-motor-frontal` (frontal elevado del vano con capó abierto, similar a la captura del usuario), `juego-motor-zoom-max` (rueda hasta el tope con los límites y `clearGameCamera`, mismo caso del paso 9), `juego-general-zoom-max` y `juego-trasera-techo` (trasera/techo con el vano dibujado). La vista previa evalúa el mismo LOD y el mismo sesgo de sombra que el shader.
- **Pruebas.** `test/game-camera.test.ts` (+2: límites de los 5 presets con giro/zoom extremos y ojo fuera de la carrocería; zoom máximo de Motor a 1,95 m fuera del capó y despeje de un caso dentro), `test/realism.test.ts` (+1: paridad JS/GLSL de `brillo`, polvo de un solo pase, LOD y constantes de sombra), `test/bay.test.ts` (+2: envolvente de todas las piezas en la cuña y el morro; ausencia de caras coplanares solapadas entre piezas visibles), `test/occluder.test.ts` nuevo (4: bloqueo por panel, exclusión de capó/translúcidos, retranqueo del rótulo compacto y GLB real), `test/external-model.test.ts` (P3-04: regex de samplers con calificadores de precisión).

### 21.3 Verificación

- `node --test --test-reporter=tap "packages/viewer-3d/test/*.test.ts"`: **142/142** en verde (incluye la regresión del hotspot activo de §21.5).
- `node --test packages/viewer-3d/test/boundary.test.ts`: **7/7** (frontera, LF/UTF-8, bundle sincronizado, servidor de demo).
- `apps/desktop/test/juego.test.ts`: prueba nueva de regresión visual que recorre los 23 pasos del GT86 y los 24 del BRZ con el GLB real, el ocluidor y la cámara de cada paso (§21.5).
- `npm test` y `npm run validate:packs`: ver el informe de entrega (packs intactos).
- Bundle `demo/viewer-3d.bundle.js` regenerado con `tools/build-bundle.ts` (incluye `src/occluder.js`, `hotspotOcclusion`, `detailWeight`, límites de cámara).
- Previews: ver §20.4 (103 PNG, 0 obsoletos). Las nuevas `juego-motor-frontal` y `juego-motor-zoom-max` se revisaron a ojo: sin moteado en la tapa de distribución ni en el piso, radiador y tapón dentro del vano, sin tapón asomando por el parachoques; `juego-paso22-varilla-motor` muestra el aro amarillo extraído asomando por encima del cowl en el punto donde va el ancla.
- **Presupuesto tras la corrección** (medido en Node 26, 2026-12-17): vano base **75 492 triángulos** (30 piezas; antes 75 512), estado cargado **79 488** (38 piezas; antes 82 344, baja porque el piso y los nervios se recortaron a la cuña), `BAY_TRIANGLE_BUDGET` sigue en 180 000 (margen > 100 000); construcción en frío ≈ 150 ms (objetivo < 200 ms). El ocluidor del GLB real se construye en ≈ 50 ms (82 080 celdas, 11 678 ocupadas) y ocupa ~80 KB.

### 21.4 Límites y lo no verificado

- **Navegador real (Mavis) y verificación independiente (QA):** Mavis verificó en la app real el 2026-12-18 (00:01–00:04 CET; capturas `fix5-*`, `fix6-*`): 0 avisos/errores de consola, 144 fps, sin moteado ni atravesados, límites de cámara con arrastre/rueda reales, hotspot de la varilla visible y pulsable en el paso 22, unión atenuada (0,62) y pulsable en General, y dos sesiones GT86 23/23. QA verificó después en navegador real (Chromium headless con Playwright MCP, 2026-12-18; `docs/reviews/2026-12-18-verificacion-independiente-navegador-playwright.md`, PASS con reserva, 0 P0/P1/P2 abiertos; detalle de las correcciones P2-01/P2-02/P2-03 en `apps/desktop/README.md`): la verificación independiente en real quedó cubierta en laboratorio y las reservas restantes son lector de pantalla real, GPU integrada/otros navegadores, zoom 200 % nativo, modo examen en UI y barrido de anchos/alturas intermedios. En Node y el rasterizador software se cubrió: compilación del shader con `uPixelAngle`, desaparición del moteado con el dithering/DPR reales, comportamiento de los límites con arrastre/rueda reales (incluida la inercia del gesto), ocultación/aparición de hotspots al orbitar y que el rótulo encima del anillo no tape otra cosa en pasos con varias piezas (p. ej. apoyos, que no muestran rótulo salvo puntero/foco).
- **El ocluidor es aproximado:** rejilla de 5,5 cm sobre centroides y puntos medios de arista; un hotspot muy rasante a una arista puede ocultarse antes de tiempo o verse un instante tarde. No sustituye a una prueba de profundidad por píxel. Se reconstruye al cargar el modelo (no sigue el giro animado del capó; el capó se excluye porque en modo juego está abierto). Con el GLB real, desde el encuadre Motor quedan visibles tapa de llenado, filtro, unión y motor; el ancla de la varilla se movió a la parte alta del aro extraído (y = 0,88) y ya se ve desde Motor, General, Perfil y Motor en marcha (ver §21.5); los puntos de apoyo siguen la regla de lado opuesto. Además, el hotspot ACTIVO del paso nunca se oculta por la rejilla: si la carrocería se interpone se pinta atenuado y con borde discontinuo, y sigue siendo pulsable.
- **La caja negra interior del GLB** (`m2p0`) sigue ahí: no se toca el modelo de terceros. En órbitas casi frontales con el capó abierto puede verse como revestimiento oscuro del vano; desde el encuadre Motor queda tapada por las paredes del vano.
- **Una vista previa no dibuja translúcidos** (cristales, lentes): los huecos de faros y el aspecto del cristal sólo se pueden juzgar en la app real. Los huecos/aristas del parachoques son del GLB y no se maquillan.
- **Rendimiento:** el LOD del grano reduce el coste del ruido a distancia; el ocluidor añade una construcción única (~1,15 M de triángulos) al cargar el GLB y un recorrido corto por hotspot y fotograma. No se han medido fps en GPU integrada ni el tiempo de carga con el ocluidor en navegador real.

### 21.5 Regresión del ocluidor en la re-verificación de Mavis (23:39–23:42 CET): varilla del paso 22 y unión en General

**Síntoma reportado.** En la re-verificación en navegador real (bundle `F309832D…`) se confirmó lo bueno (0 avisos/errores, 144 fps, sin moteado, zoom de Motor topado a 1,95 m, órbita acotada, rótulo encima del anillo, hotspots ocluidos ocultos) pero apareció una **regresión**: en el paso 22/23 del GT86 («Comprueba el nivel de aceite», hotspot «Varilla de nivel») el hotspot quedaba con `display:none` en los cinco presets, con zoom y tras pequeñas órbitas: el aro amarillo se veía en el vano (`fix5-06-paso22-varilla.png`) pero no había anillo ni rótulo clicable y la sesión se quedaba en 22/23. Además, en el paso 11 el hotspot de la unión salía oculto al cambiar a General antes de orbitar (`fix5-05`).

**Causa raíz.**
1. **Ancla de la varilla detrás del cowl:** `ANCHOR_Y.dipstick = 0,79` apuntaba al centro del aro **sin extraer**; en el paso 22 la varilla está extraída (+9 cm) y la parte visible por encima del borde del cowl del GLB (m31/m44) es la parte alta del aro (y ≈ 0,86–0,893). El rayo cámara→ancla (0,79) cruzaba el cowl del GLB desde Motor, General, Perfil y Motor en marcha: el ocluidor (y el rayo exacto) lo daban por tapado en todos los presets.
2. **El ocluidor ocultaba también la pieza ACTIVA del paso:** cualquier hotspot con el segmento cámara→pieza bloqueado se ponía en `hidden`; si la pieza activa quedaba detrás de una arista (unión desde General en el paso 11) o el ancla estaba mal (varilla), la app se quedaba sin objetivo pulsable.

**Corrección.**
- **Ancla al aro visible:** `BAY_PART_POSITIONS.varilla_nivel` pasa a `y = 0,88` (`bay.js`, `ANCHOR_Y.dipstick`), en la parte alta del aro extraído. Verificado con el GLB real: el ancla es visible (rayo exacto `pickGlbMesh` y rejilla) desde Motor, General, Perfil y Motor en marcha; desde Bajos queda tapada por el coche, como corresponde.
- **El hotspot ACTIVO nunca se oculta por la carrocería:** nueva función pura `hotspotOcclusion({ occluder, eye, point, active, enabled })` en `src/occluder.js`: si está tapado y es la pieza activa del paso devuelve `{ shellOccluded: true, hidden: false }`; el resto de hotspots ocluidos siguen ocultándose (`hidden: true`). `viewer.js` la usa en `updateHotspots` con `active: st === "active"`; el anillo activo tapado se pinta **atenuado y con borde discontinuo** (`gtv3d-shell-occluded`, opacidad 0,62, se recupera al pasar el puntero o con foco, `data-shell-occluded="true"`) y su `aria-label` añade «(detrás de la carrocería: se muestra atenuado porque es la pieza del paso)»: accesible, no depende solo del color y sigue siendo pulsable. Los puntos de apoyo conservan su regla de lado opuesto.
- **Previews nuevas:** `juego-paso22-varilla-motor`, `juego-paso22-varilla-general`, `juego-paso11-union-motor` y `juego-paso11-union-general` (en Motor/General con el estado de cada paso).
- **Pruebas:**
  - `packages/viewer-3d/test/occluder.test.ts` (+3): `hotspotOcclusion` (activo oculto por la pared → atenuado, no oculto; no activo → oculto; sin filtro/sin ocluidor), varilla visible por rayo exacto y rejilla desde Motor/General/Perfil/Marcha y activa nunca oculta en los 5 presets, y cableado visor/CSS (usa `hotspotOcclusion` con el estado activo, clase y texto accesible).
  - `apps/desktop/test/juego.test.ts` (+1, «regresión visual (pasos GT86 23 y BRZ 24)»): contrasta las tablas de presentación con el recorrido real de la app en GT86 (preset pedido y `activePart` enviado al visor en cada paso) y después, con el GLB real, el ocluidor y la cámara de cada paso, comprueba en **todos los pasos de ambos packs** (GT86 23, BRZ 24; 19 pasos con interacción de escena en cada uno: 2 de apoyos + 17 de pieza) que el hotspot activo es visible por rayo exacto y por rejilla desde la cámara recomendada del paso, que la regla nunca lo oculta en ninguno de los 5 presets, y que los apoyos del lado de la cámara se pintan. Incluye explícitamente GT86 paso 22 (`varilla_nivel@motor`) y paso 11 (`union_filtro@motor`).
  - En la prueba quedan cubiertos todos los objetivos de pieza de los pasos 2–22 del GT86 (tapa, tapón, cárter, filtro, unión, varilla y apoyos): no hay ningún otro paso cuyo hotspot activo quede oculto en su cámara.

**Verificado en navegador real por Mavis (2026-12-18, 00:01–00:04 CET; capturas `fix6-02-paso11-general.png`, `fix6-03-paso22-varilla-motor.png`, `fix6-01-completado.png`):** el hotspot de la varilla aparece en Motor y el paso 22 se completa (sesión 23/23); en el paso 11 la unión en General se ve atenuada (opacidad 0,62, clase `gtv3d-shell-occluded`) y es pulsable; el estilo discontinuo se aprecia en la app real. Queda pendiente la verificación independiente de QA en navegador real (QA no dispone de navegador).

## 22. Pasada de modelado y realismo del entorno de taller (GT-130/131/132/133 visual · 2026-12-18)

**Motivo.** El propietario pidió dejar el simulador «con buenos gráficos 3D bien modelados (entorno incluido)»: las piezas del taller seguían siendo primitivas con `surface: 0` (≈2 050 triángulos en total), sin materiales PBR propios ni sombreado de contacto. Esta pasada toca sólo `packages/viewer-3d/` (visor, previews y README); no cambia `vehicle-packs/`, `sim-core`, `pack-compiler`, `apps/desktop` ni `docs/`. Toda la geometría es procedural propia y determinista (sin assets ni textos de terceros/Toyota, sin `Math.random` ni reloj: la variación sale de `hash31`/`valueNoise3` de `light-rig.js`), con licencia en `WORKSHOP_LICENSE`.

### 22.1 Qué cambia

- **Módulos nuevos (geometría del taller, pura y testeable):**
  - `src/workshop-parts.js`: tabla `MATS` (~90 materiales PBR de presentación con `color`, `metallic`, `roughness` y `surface` 1–6: castAlu, plastic, rubber, brushed, painted, polished), helpers de construcción con material por zona y constructores del suelo, marcas, rejilla, ventanas, cartel, luminarias y bandeja.
  - `src/workshop-room.js`: paredes con paneles y juntas, zócalo, puerta enrollable, marcos de ventanas, conductos, manguera de aire, extintor, paneles perforados, señalización pictográfica, estructura de cubierta y almacén.
  - `src/workshop-equipment.js`: elevador (columnas, detalles fijos, carros móviles, brazos telescópicos, apoyos), soportes, calzos, gato, carro de herramientas, cajones, tiradores y las formas de las herramientas.
  - `src/workshop.js` conserva su API pública y compone el entorno; añade `WORKSHOP_TRIANGLE_BUDGET = 120000`, la pieza `elevador_carros` (el carro móvil que antes era una caja fija en `elevador_detalles`), `carriageY`, `liftFollow` en las piezas que siguen la elevación y hasta 11 herramientas en el carro.
- **Suelo (`taller_suelo`):** losa de hormigón de 16 × 12 m en losas de 2 m con juntas de dilatación hundidas (22 mm, 11 mm por debajo), pendiente localizada de –10 mm hacia la rejilla, variación procedural determinista de albedo y rugosidad por vértice (dos octavas de `valueNoise3`), cuatro manchas de aceite/desgaste en la zona de trabajo (más oscuras y brillantes), sombra de contacto elíptica bajo la carrocería y cuatro huellas bajo los neumáticos (ejes reales ±1,285 m), horneadas en los colores del suelo para que el coche no flote y funcionen igual en WebGL y en la preview. Para las piezas planas (`taller_suelo`, `taller_marcas`, `taller_desague_barras`, `taller_ventanas`, `taller_luminarias_difusor`) `buildGeometry` admite `{ ao: false }`: se ahorran el recorrido de cavidad (AO = 1, la sombra de contacto va en los colores).
- **Paredes y zócalo (`taller_paredes`, `taller_zocalo`):** paneles de 1 m con juntas verticales y perfil horizontal a 2,25 m, zócalo de 1,2 m con banda de rodapié, refuerzo intermedio y remate biselado, pilastras de esquina; **puerta enrollable** de 3 × 2,85 m con 16 lamas, carcasa de enrollado, motor lateral, ventanillas, asidero, cerradura y junta de goma inferior (con hueco en el zócalo); **6 ventanas altas** con marco, alféizar y parteluz, cristal emisivo suave aparte (`taller_ventanas`, emisivo [0,42, 0,48, 0,56]); conductos eléctricos con cajas de registro y 3 bases de enchufe; **carrete de manguera** mural con dos anillos de goma y boquilla colgante; **extintor** con cuerpo, etiqueta, válvula, manómetro, manguera y boquilla; **2 paneles perforados** (herramientas en relieve); **4 señales con pictogramas propios sin texto** (uso obligatorio, extintor, advertencia, primeros auxilios). Todo el conjunto mantiene `cull: true` (paredes a una cara) para no tapar la cámara.
- **Cartel (`taller_cartel` + `taller_cartel_franja`):** marco con relieve (cuatro barras achaflanadas), panel pintado con bisel, franja amarilla, tornillos y pictograma propio de coche sobre elevador de dos columnas (sin texto).
- **Luminarias (`taller_luminarias` + `taller_luminarias_difusor`):** dos luminarias lineales con carcasa achaflanada, 11 aletas de refrigeración, tapas, tirantes roscados con placa al techo y rejilla/parrilla de protección (marco, lamas longitudinales y transversales); difusor emisivo aparte coherente con `LIGHT_WORKSHOP` (emisivo [0,52, 0,50, 0,42]). No se añade halo aditivo (limitación declarada en §22.5).
- **Columnas y carros del elevador (`elevador_columnas`, `elevador_detalles`, `elevador_carros`):** perfil en C abierto hacia el coche (alma, alas y labios), guías interiores de acero, cilindro hidráulico y vástago cromado, 6 rigidizadores, placa base con 4 pernos de anclaje con arandela, cartelas, tapa, franjas de seguridad amarillo/negro propias, viga superior y latiguillo; central hidráulica con motor aletado y cuadro de mando con pulsadores (sin texto), finales de carrera y canaleta. El **carro móvil** (`elevador_carros`, a ambos lados) lleva placas, abrazaderas, 4 ruedas de rodadura y orejeta de pivote, y **sube/baja con los brazos** según la altura real del estado (`liftY`; con `supported` desconocido o `false` queda abajo, fail-closed, y su mínimo nunca baja del suelo).
  - **Animación ilustrativa:** al cambiar la elevación, `viewer.js` interpola la altura dibujada (`liftDisplay`, 650 ms, suavizado) y desplaza carros, brazos, apoyos y las piezas `lifted` del vano con un `offset` por pieza sin reconstruir geometría; la cámara acompaña al coche. Con **movimiento reducido** (`prefers-reduced-motion` → `animate: false`) no hay animación: el coche y los carros pasan directamente a la altura del estado. `getWorkshopState()` expone `liftDisplay` y `liftAnimating`.
  - **Deduplicación:** `setWorkshopState` ignora llamadas con el mismo estado que la última recibida (la app lo invoca en cada `render()`), evitando reconstruir el entorno y resubir buffers.
- **Brazos y apoyos (`elevador_brazos`, `elevador_apoyos`):** cuatro brazos telescópicos en dos tramos (funda amarilla + tramo interior de acero, collarín, bloque de apoyo), 5 taladros de ajuste por brazo, bulón cromado con arandela y tuerca hexagonal; apoyos con plato giratorio metálico, goma con estrías radiales, 6 tetones antideslizante y tornillo central.
- **Soportes (`soportes_seguridad`, `soportes_goma`):** base con cartelas y aristas desgastadas (`paintWorn`), tubo exterior e interior con taladros de altura, pasador de bloqueo con palanca, cabezal en U con orejetas y pasador; goma estriada aparte que conserva la huella exacta de 130 × 90 mm que verifica `bay.test.ts` y la cima exacta del soporte (`standTop`).
- **Calzos (`calzos_rueda`):** cuña de goma por loft con chaflán, 5 nervios antideslizantes, agujero pasante de agarre y color de seguridad naranja (`surface: rubber`).
- **Gato (`gato_taller`, `gato_taller_acero`):** chasis en U con travesaños y refuerzo, brazo doble con bulón y tuercas hexagonales, bomba con pistón cromado y biela, volante de descarga estriado, mango tubular con funda de goma, platillo dentado de 24 caras, dos ruedas fijas y dos orientables con horquilla (goma + buje + ejes).
- **Carro de herramientas (`carro_herramientas`, `carro_cajones`, `carro_tiradores`):** chapa con bordes achaflanados, encimera con pestaña trasera y lateral, 5 cajones con frente, panel en relieve y cerradura, tiradores de aluminio con postes, 4 ruedas con horquilla, asidero tubular con funda de goma, alfombrilla de goma estriada, refuerzos laterales y cantoneras. Acepta **hasta 11 herramientas** (rejilla 4 × 3) con formas detalladas: llave dinamométrica (cabezal, cuadradillo, ventana de escala con marcas, empuñadura estriada), SST de copa (copa estriada, hexágono, carraca, mango), llave de estrella, embudo hueco, trapo plegado, par de guantes, ropa plegada y genérica; la herramienta activa se resalta con tinte cálido **y emisivo suave** (presentación).
- **Bandeja (`bandeja_aceite`, `bandeja_aceite_contenido`):** cubeta por loft con borde enrollado, pico vertedor, asa tubular con funda de goma, refuerzos laterales y superficie de aceite brillante. Se conserva la bandeja propia del vano (`bay_bandeja_aceite` en `bay.js`) porque pertenece al flujo del vano (vaciado); no se duplica su id.
- **Rejilla (`taller_desague`, `taller_desague_barras`):** hueco real en el suelo (celdas recortadas alrededor del desagüe), marco de acero con 4 tornillos, cubeta hundida de 9 cm con paredes y fondo, sedimento/brillo de aceite, 22 barras de acero achaflanadas y dos travesaños de refuerzo.
- **Marcas (`taller_marcas`):** líneas del puesto de 10 cm en tramos con tres tonos de desgaste (hash determinista), marcas de esquina y zona de rayado de seguridad de 3,4 × 0,42 m con franjas diagonales amarillo/negro recortadas al rectángulo.
- **Fondo, techo y almacén (`taller_estructura`, `taller_almacen`):** segunda crujía al fondo con dos pórticos (z = –4,75 y –2,35) de pilares en H y cerchas con montantes y diagonales, cubierta de chapa nervada sólo sobre el fondo (z = –6…–2,5; deja libre la vertical del puesto para la vista cenital y la órbita), correas y bajante; estantería metálica de 4 baldas con garrafas, cajas y botes, y bidón de residuos con banda amarilla (visual ilustrativo de orden/residuos, GT-133 visual: no está ligado a datos del pack).
- **Sombreado del entorno:** todas las piezas llevan material PBR por vértice (color, metallic, roughness, surface, AO de cavidad) y se dibujan con `LIGHT_WORKSHOP` + ACES + gamma + reflejo analítico; el mapa de sombras direccional (1024²) **sigue reservado al vano** (no se amplía al taller para no perder resolución, disparar el acné ni el coste): el sombreado del taller se apoya en el AO de cavidad, los emisivos y las sombras de contacto/manchas horneadas en el suelo. `renderer-webgl.js` no necesita cambios de contrato: ya soporta materiales por vértice, emisivos, `cull` y `motion.offset` por pieza.
- **`src/geometry.js`:** nueva opción `ao: false` (omite el recorrido de cavidad en piezas planas) y micro-optimización de los bucles de normales/AO (`Math.sqrt` en lugar de `Math.hypot`), que reduce el tiempo de construcción del vano y del entorno sin cambiar la semántica ni las pruebas.
- **Vistas previas (`tools/preview.ts`):** se corrige el **culling a una cara** del rasterizador (usaba `centroide − ojo` en lugar de `ojo − centroide`: las paredes de `cull: true` no se veían en las previews aunque sí en WebGL); `writeWorkshopPreviews` usa `SS = 1` y pasa herramientas de muestra (`PREVIEW_TOOLS`, 11 formas de presentación) al carro; se añaden 6 primeros planos: `taller-elevador-suelo`, `taller-elevador-elevado`, `taller-carro` (con la llave resaltada), `taller-bandeja-rejilla`, `taller-gato` y `taller-paredes`. El rasterizador reproduce el mismo PBR/AO/emisivos/materiales por vértice que el shader para el taller.

### 22.2 Presupuesto, triángulos y tiempos medidos

- **`WORKSHOP_TRIANGLE_BUDGET = 120 000`** (entorno completo, sin vano ni coche; el vano conserva `BAY_TRIANGLE_BUDGET = 180 000`).
- Medido en Node 26 (Windows, 2026-12-18), antes/después:
  - **Antes:** 23 piezas, **2 050 triángulos** de entorno (con 1 herramienta; geometría primitiva, `surface: 0`).
  - **Después (sin herramientas):** 27 piezas elevado / 28 en suelo, **37 754 / 38 282 triángulos** (×18,4 aprox.).
  - **Después (con las 11 herramientas del cinturón):** 34 piezas elevado / 35 en suelo, **40 606 / 41 134 triángulos**; margen frente al presupuesto: **79 394 triángulos (66,2 %)**.
  - **Tiempo de arranque en proceso nuevo** (módulo cargado, sin caché): antes de esta pasada `buildBay({ known: true, activePart: "tapa_llenado" })` medía 138–161 ms + entorno 4,4 ms ≈ **143–165 ms**; después, vano **81,7–87,6 ms** + entorno **46,0–50,2 ms** ≈ **130–138 ms** (objetivo < 250 ms; la mejora del vano se debe a la micro-optimización de `geometry.js`). El coste del entorno por pieza se concentra en paredes (~8,1 k tris), suelo (~2,7 k tris + horneado), columnas, soportes y almacén.
  - **Draw calls:** 1 por pieza (27–35 del entorno + vano), sin texturas ni samplers nuevos; el mapa de sombras no se recalcula para el taller.
  - **Memoria del búfer:** `STRIDE = 13` flotantes por vértice (posición, normal, color, material+AO), igual que el vano.

### 22.3 Pruebas

- **`test/workshop.test.ts` (16 pruebas, 16/16):** se sustituye «la geometría del entorno es válida y ligera» (< 6 000 tris) por el presupuesto real y se añaden 5 pruebas nuevas:
  - presupuesto y validez: todo el entorno (elevado y en suelo) entre 30 000 tris y `WORKSHOP_TRIANGLE_BUDGET` con margen ≥ 50 000, coordenadas/normales finitas, material+color+AO por vértice en rango, superficies válidas 0–7, AO coherente con `mats.w`, piezas nuevas presentes y `cull` en paredes/zócalo/ventanas/cartel;
  - materiales: al menos superficies 2, 3, 4, 5 y 6; cromo/acero (> 0,9 metallic) y superficies muy lisas; ventanas y difusor emisivos, carcasa de luminaria sin emisivo; suelo con variación de albedo (> 1,25×) y rugosidad (> 0,1), manchas más brillantes y sombra de contacto bajo el coche (media bajo el coche < 75 % de la zona lejana);
  - carro del elevador: sube/baja exactamente con `carriageY` y los brazos (`elevador_carros`, `elevador_brazos`, `elevador_apoyos`), sin bajar del suelo recogido, con `liftFollow`, y con estado desconocido queda como en el suelo (fail-closed);
  - 11 herramientas: caben 11 en la rejilla 4 × 3 dentro de la tapa (xAABB, zAABB y altura sobre la alfombrilla), umbrales mínimos de detalle (≥ 120 tris; ≥ 400 en llaves), la activa con tinte ≥ 0,6 **y** emisivo, el resto sin tinte ni emisivo;
  - determinismo: los cuatro módulos del taller no usan `Math.random`/`Date`;
  - animación del visor: con `animate: true` la subida arranca (`liftAnimating`), progresa con valores intermedios (también en los uniformes de desplazamiento por pieza) y termina en `WORKSHOP_LIFT_HEIGHT`; la bajada también anima; con `animate: false` (movimiento reducido) el cambio es directo y sin animación.
- **Resultados de la pasada:** `node --test packages/viewer-3d/test/workshop.test.ts` 16/16; suite del visor **147/147**; `npm test` **407/407**; `npm run validate:packs` exit 0 (BRZ `37ce3352…` y GT86 `db9c7a3a…` intactos, 0 errores / 0 avisos); `node --test packages/viewer-3d/test/boundary.test.ts` **7/7** (frontera, vocabulario, LF/UTF-8, bundle sincronizado, demo).
- **Bundle:** `demo/viewer-3d.bundle.js` regenerado con `tools/build-bundle.ts`: SHA-256 **`1070CA1A87F3FB12F9DB8131A00AC3F6B7371966160FDBCABBEFC4E5BB8A37E1`**, **568 275 bytes** (incluye `workshop-parts.js`, `workshop-room.js` y `workshop-equipment.js`).

### 22.4 Vistas previas regeneradas (`preview-out/`)

- Inventario verificado tras regenerar con `tools/preview.ts`: **122 PNG** — raíz 7 base `gt86-*`; `taller/` 10 `taller-*` + 7 base; `juego/` 14 `juego-*` + 7 base; `fiel/` 5 `fiel-*` + 7 base; `piezas/` 22 `pieza-*` + 7 base; `final/` 36 (7 base + 14 `juego-*` + 10 `taller-*` + 5 `fiel-*`). Sin archivos obsoletos. (Instantánea de esta pasada; el inventario vigente es el de §23.3: **128 PNG** tras añadir las tres vistas de consumibles.)
- **Nuevos primeros planos revisados a ojo:** `taller-elevador-suelo` y `taller-elevador-elevado` (columnas en C, placa base con pernos, carro y brazos amarillos, apoyos, soportes rojos, calzos), `taller-carro` (cajones, tiradores, ruedas, asa, alfombrilla y 7 herramientas sobre la tapa con la llave resaltada), `taller-bandeja-rejilla` (bandeja con aceite, rejilla con cubeta y barras, gato, sombra de contacto bajo el coche), `taller-gato` y `taller-paredes` (puerta enrollable, ventanas, conductos, cartel, rejilla de pared, extintor, señales).
- Las vistas `juego-*` se regeneraron con el GLB real y las 5 cámaras de juego: el taller rodea el coche sin tapar el vano en Motor/General/Perfil/Marcha; en Bajos el suelo sigue ocultándose por `hideBelowGround`, como antes.
- La preview software no es idéntica bit a bit al shader (precisión de GPU, dithering, sin antialiasing hardware en el rasterizador): sirve para revisar geometría, materiales, emisivos y encuadre, no para medir fps.

### 22.5 Límites y lo no verificado

- **Navegador real (Mavis) y verificación independiente (QA):** Mavis verificó la pasada en la app real el 2026-12-18 (00:30–00:32 CET): carga 274 ms, 0 avisos/errores de consola, 144 fps en GPU discreta (media 6,94 ms, p95 7,0–7,1, máx 7,2), tercera sesión GT86 23/23 con el taller nuevo y capturas `visual/capturas-modo-juego-2026-12-17/taller-01…05-*.png`; la animación de elevación y las sombras de contacto se vieron correctas en esa pasada. La verificación independiente en navegador real se realizó después con Playwright MCP (QA, 2026-12-18; `docs/reviews/2026-12-18-verificacion-independiente-navegador-playwright.md`, PASS con reserva, 0 P0/P1/P2 abiertos): sesión GT86 23/23 con el taller, WebGL y 144 fps en GPU discreta, sin errores de consola salvo el 404 benigno de `/favicon.ico`. La confirmación específica de la animación de elevación y de las sombras horneadas no consta en ese informe y se mantiene como reserva. Quedan por confirmar en la app real: compilación del shader con las piezas nuevas (materiales por vértice en el taller, `cull` de paredes y cristales desde dentro/fuera de la nave), aspecto de las sombras de contacto horneadas frente al shader, suavidad de la animación de elevación (650 ms) con `requestAnimationFrame` y fps en GPU integrada (objetivo 60 fps a 1080p).
- **Sombras:** el mapa direccional 1024² sigue relacionando sólo piezas del vano entre sí. El taller no proyecta ni recibe sombra del mapa: usa AO de cavidad + sombras de contacto/manchas horneadas en el suelo. La sombra de contacto del coche es fija (no se desplaza ni se suaviza cuando el coche sube 0,45 m) y no incluye la silueta de la carrocería GLB más allá de la elipse y las huellas de neumático.
- **Halo de luminarias:** no se añadió el halo aditivo opcional (evita translúcidas y mantiene la paridad preview/WebGL); el difusor emisivo va separado de la carcasa.
- **GT-133:** en esta pasada sólo se añadió ambientación visual genérica (estantería con consumibles y bidón de residuos); el estado visual de consumibles/residuos ligado a los estados del núcleo se añadió en la pasada siguiente (ver §23).
- **Piezas del taller en la app:** el carro dibuja las herramientas que la app ya envía (11 en el GT86: 7 sobre el carro y gato, soportes, calzos y bandeja en su sitio); si un pack aportara más de 11 formas de carro, las sobrantes seguirían listadas en `skippedToolIds` y en la lista accesible.
- **Ficheros tocados:** `src/workshop.js`, `src/workshop-parts.js` (nuevo), `src/workshop-room.js` (nuevo), `src/workshop-equipment.js` (nuevo), `src/geometry.js`, `src/viewer.js`, `tools/preview.ts`, `test/workshop.test.ts`, `demo/viewer-3d.bundle.js` (regenerado), `preview-out/**` (122 PNG regenerados) y `README.md` (§11, §20.4 y §22). `apps/desktop`, packs, núcleo, compilador y `docs/` sin cambios.
## 23. Modo juego: consumibles y residuos (GT-133 visual), limpieza de restos, modo exhibición y propuesta de sonido (2026-12-18)

**Motivo.** Cerrar los restos de E9 de la prueba piloto del cambio de aceite (GT-133 consumibles/residuos/orden, retirada de marcadores y gestos del paso anterior, celebración sobria con giro de cámara al completar) y las mejoras de UX del modo juego. Esta pasada toca sólo presentación (`packages/viewer-3d/` y `apps/desktop/public/` + pruebas); **no** cambia `vehicle-packs/`, `sim-core`, `pack-compiler` ni `docs/`, y no introduce valores críticos ni reglas de dominio en el visor o la UI.

### 23.1 Qué cambia en el visor (`packages/viewer-3d`)

- **Consumibles y residuos en el suelo del puesto (`src/bay.js`, GT-133 visual):** cuatro piezas procedurales propias, PBR por vértice y deterministas, con la paleta y los materiales del vano (`MAT.bottle`, `bottleLabel`, `cardboard`, `cardboardDark`, `blister`, `copper`, `filterNew`, `rag`). Solo se construyen si la interfaz envía su bandera booleana derivada de los estados del núcleo; **si la bandera no llega, la pieza no existe** (no se inventa):
  - `bay_garrafa_aceite` — garrafa de aceite nuevo con hombro, cuello, asa lateral, banda de etiqueta lisa (sin texto ni marca) y tapón estriado; visible al llenar y retirada en cuanto el núcleo marca aceite añadido.
  - `bay_caja_filtro` — caja de cartón abierta con solapas y el filtro nuevo (azul, goma verde) asomando; visible antes de instalar el filtro nuevo y retirada cuando el filtro se presenta o se instala.
  - `bay_bandeja_junta` — bandejita con la junta nueva cobriza del tapón; a ras de suelo junto a la bandeja de vaciado (`hideBelowGround: false`, visible desde la cámara de bajos) antes de colocarla.
  - `bay_trapo` — trapo plegado en dos pliegues con torsión; visible durante el trabajo en el motor y recogido al colocar la tapa / completar.
  - Las cuatro van con `lifted: false`, `pickId: null` y sin cifras ni valores de aceite/consumibles; las posiciones son aproximadas de modelado (`BAY_CONSUMABLE_POSITIONS`, exportada en la API pública) y **no** son cotas ni un dato del pack. La bandeja de vaciado con aceite usado (`bay_bandeja_aceite`) ya existía y se conserva; al bajar el coche / completar se recoge con la bandeja (`trayOut: false`).
  - Presupuesto medido (Node 26, 2026-12-18): las cuatro piezas suman **2 424 triángulos** (garrafa 468 · caja con filtro 1 298 · bandeja con junta 450 · trapo 208); el vano base mide 75 492 y con todos los consumibles, bandeja, estados de trabajo y herramienta en mano **81 888 < `BAY_TRIANGLE_BUDGET = 180 000`** (margen 54,5 %).
- **Retirada de restos del paso anterior (`src/viewer.js`):**
  - Un gesto ilustrativo (`use`) de una pieza que **no** es la pieza activa del paso nuevo no se reproduce; si cambia la pieza activa con la misma secuencia de gesto, el gesto viejo se cancela. Al quedarse sin gesto ni `tool` (pasos de verificar, elevar/bajar, motor o al completar) no queda herramienta en mano.
  - Los hotspots, el anillo/foco activo, el filtro de hotspots y la pista los sigue retirando la app al cambiar de paso (ver `apps/desktop/README.md`); al completar el filtro queda vacío y ningún hotspot queda `active`.
- **Modo exhibición (`src/viewer.js`, celebración sobria al completar):** nueva API `setShowcase(enabled)` → `{ ok, reason, enabled }` y campo `showcase` en `getState()`. Con `enabled: true` y animación activa, el bucle de dibujo gira despacio la cámara alrededor del coche (`SHOWCASE_YAW_RATE = 0,16 rad/s`, ~9°/s, determinista por delta de tiempo de `requestAnimationFrame`). Se detiene al interactuar (puntero, rueda o teclado), con cualquier transición de cámara pedida por la interfaz (`focusView`, presets, `resetCamera`), al cambiar de escena/modelo, en modo 2D, o si la degradación automática salta a modelo técnico/2D. Con **movimiento reducido** (`animate: false`) no se activa (`reason: "reduced_motion"`); en 2D devuelve `reason: "modo_2d"`. Al detenerse por interacción se olvidan los límites del preset de juego para que la órbita manual continúe desde el ángulo actual sin saltar.
- **Vistas previas nuevas (`tools/preview.ts`):** `pieza-consumibles` (garrafa, caja con filtro y trapo juntos), `pieza-junta-bandeja` (bandeja con junta junto al vaciado) y `juego-consumibles` (coche real con capó abierto y los consumibles en el suelo del puesto).

### 23.2 Integración en la app (`apps/desktop`)

- **Banderas de consumibles (`bayInputFromSession` en `public/app.js`):** `oilBottle` (paso de llenado y `!engine.oil_filled`), `filterBox` (`engine.oil_filter_removed` y filtro nuevo aún no presentado/instalado/apretado), `gasketTray` (paso `install_new_gasket` activo y `!engine.oil_drain_plug_gasket_installed`), `rag` (tapa extraída sin colocar, o paso de limpiar). `use` solo se envía si su pieza coincide con la pieza activa del paso; al completar `use`, `tool`, `activePart`, bandeja y consumibles quedan a `null`/`false` (puesto recogido).
- **Resumen de resultados y logros al completar** en `#juego-resumen` (región `role="status" aria-live="polite"` con `data-firma`): pasos completados N/N y omitidos (de `state.steps`), rechazos (`ActionRejected`), bloqueos (`SafetyBlocked`/`MissingVerifiedSpec`) y fallos de paso (`StepFailed`) contados de `state.events` reales del núcleo, y contador local de ayuda/«Ver fuente» (no persistido, deja de contar al completar). Medallas lúdicas **de presentación**: «Sesión completa», «Sin rechazos» (solo con 0 rechazos/bloqueos/fallos), «Sin omitir pasos» (solo con 0 omitidos) y «Sin ayuda» (solo con 0 consultas); nota visible «Resumen de presentación (logros lúdicos): no es una nota oficial ni se guarda entre sesiones». En **modo examen** (`session.mode === "exam"`) no se muestran medallas ni contadores lúdicos: solo «Sesión completada» y los botones de exportar.
- **Celebración sobria:** barra al 100 % (`aria-valuenow = total`, `data-completo="true"`, texto «… · completado»), marca ✓ (`#juego-progress-check`), borde de éxito en la tarjeta, microanimación de acierto al avanzar de paso (`juego-panel-avance`) y petición de modo exhibición al visor (`setShowcase(true)`, una sola vez; `setShowcase(false)` al abrir sesión nueva o salir del modo juego). Todo desactivado con `prefers-reduced-motion`.
- **Botones:** se mantienen «Exportar informe (Markdown)», «Exportar checklist (JSON)» (menú ☰ y ahora también en el resumen de fin de sesión, con el mismo `exportReport` verificado) y «Abrir sesión nueva».
- **Llave de contacto en el habitáculo** (`#juego-contacto`): botón flotante sobre la escena (ratón y teclado, foco visible, `aria-label` con acción y estado del motor) que solo aparece en pasos `start_engine`/`stop_engine` y en modo juego (oculto en «Avanzado»); ejecuta la **misma** `buildActionForStep`/`sendAction` que el botón del HUD («Arrancar/Parar motor», que se conserva) y muestra un testigo textual «Motor parado»/«Motor en marcha» derivado de `domainStates` (`engine.oil_engine_started_for_leaks` y `!engine.oil_engine_stopped_for_level`), con giro ilustrativo de llave por CSS (sin animación con movimiento reducido). Sin marcas ni textos de terceros.
- **Clic en pieza no objetivo:** la pista muestra su nombre («Esa pieza no toca ahora: Cárter de aceite.») usando una tabla de presentación y, si falta, la etiqueta del hotspot; no llama a la API.
- **Pista y gesto por paso:** la pista de un paso anterior se retira al cambiar de paso; el gesto de una pieza que deja de ser la activa no se envía al visor.

### 23.3 Pruebas y resultados

- **Visor:** `node --test packages/viewer-3d/test/*.test.ts` **152/152** (nuevas: `consumables.test.ts` 3 pruebas —piezas con/sin bandera, elevación y recogida, determinismo/sin cifras/presupuesto— y 2 en `bay-viewer.test.ts` —modo exhibición con parada por puntero/rueda/teclado/transición/2D/movimiento reducido, y gestos de otra pieza no reproducidos—).
- **App de escritorio:** `node --test apps/desktop/test/*.test.ts` **79/79**; `apps/desktop/test/juego.test.ts` **26 pruebas** (5 nuevas de E9/perks: resumen/celebración/exportación/sesión nueva; resumen con estados simulados —rechazos, fallos, omitidos y ayuda— y modo examen sin medallas; llave de contacto; consumibles/residuos/orden con `domainStates` y geometría real de `buildBay`; retirada de restos, nombre de pieza no objetivo y vista clásica intacta; y 1 de regresión del puntero de la llave: `.juego-bottom` con `pointer-events: none`, hijos interactivos con `auto` y `#juego-contacto` con `z-index: 2` fuera de la columna). Se actualizaron las pruebas GT-138 de gestos a la nueva regla «sin gestos de otra pieza». La prueba de resumen/celebración se amplió con el reintento de `setShowcase(true)` cuando el visor responde `enabled: false`. Tras las correcciones P2-01/P2-02/P2-03 de la verificación en navegador (QA, 2026-12-18), `apps/desktop/test/juego.test.ts` tiene **30/30** pruebas y la suite de escritorio **83/83**.
- **Suite completa:** `npm test` **418/418** (0 fallos; 417/417 antes de las correcciones de Mavis del 2026-12-18: reintento de exhibición en `app.js` y puntero de la llave en `juego.css`); `npm run validate:packs` exit 0 (BRZ `37ce3352…` y GT86 `db9c7a3a…` intactos, 0 errores / 0 avisos); `node --test packages/viewer-3d/test/boundary.test.ts` **7/7** (frontera, vocabulario, LF/UTF-8 sin BOM, bundle sincronizado, demo). El bundle del visor no cambió en esas correcciones (`3A02E3AA…`, 581 598 bytes). Tras las correcciones P2-01/P2-02/P2-03 (solo `apps/desktop/`, 2026-12-18), `npm test` es **422/422**, la suite de escritorio **83/83** y el bundle sigue siendo `3A02E3AA…` (581 598 bytes) sin cambios.
- **Bundle:** `demo/viewer-3d.bundle.js` regenerado con `tools/build-bundle.ts`: SHA-256 **`3A02E3AAC21A61B1F26BF87C1CDF6A54E96F8FB29B7A933A1646AD663EBB51ED`**, **580 087 caracteres / 581 598 bytes** en disco (UTF-8).
- **Vistas previas:** **128 PNG** en `preview-out/` (raíz 7 base; `taller/` 10 `taller-*` + 7 base; `juego/` 15 `juego-*` + 7 base; `fiel/` 5 `fiel-*` + 7 base; `piezas/` 24 `pieza-*` + 7 base; `final/` 39 = 7 base + 15 `juego-*` + 10 `taller-*` + 5 `fiel-*` + 2 `pieza-*`). Nuevas: `pieza-consumibles.png`, `pieza-junta-bandeja.png`, `juego-consumibles.png` (revisadas a ojo: garrafa con etiqueta lisa y tapón amarillo, caja de cartón con filtro azul, trapo plegado, bandeja con aro cobrizo junto al vaciado y los consumibles en el suelo del puesto en el encuadre Motor).

### 23.4 Límites y lo no verificado

- **Navegador real (Mavis) y verificación independiente (QA):** Mavis verificó en la app real el 2026-12-18 (00:50–01:00 CET y 07:24–07:29 CET): dos sesiones GT86 nuevas 23/23, una de ellas con clic real en la llave de contacto en los pasos 19→20 y 21→22 (`elementFromPoint` = `#juego-contacto`), consumibles visibles en el paso 16, resumen con las cuatro medallas, giro de exhibición tras completar y al restaurar una sesión completada, parada del giro con rueda, con arrastre de puntero y con teclado (`ArrowRight` con el lienzo enfocado), 144 fps (media 6,94 ms, p95 7,0, máx 7,1) y 0 avisos/errores de consola; capturas `visual/capturas-modo-juego-2026-12-17/perks-01…08` (incluida `perks-08-parada-exhibicion-teclado.png`, tras detener el giro con `ArrowRight`). Dos bugs se encontraron y corrigieron en esa verificación (reintento de exhibición al restaurar y puntero de la llave interceptado por `.juego-bottom`; ver `apps/desktop/README.md`). QA verificó después en navegador real con Playwright MCP (2026-12-18; `docs/reviews/2026-12-18-verificacion-independiente-navegador-playwright.md`, PASS con reserva, 0 P0/P1/P2 abiertos): carga/WebGL/consola, sesión GT86 23/23 en tres recorridos a 1280×720 y uno a 375×667, clic real en la llave de contacto (pasos 19→20 y 21→22), consumibles del paso 16, chips de par 45/14 N·m (`RM2098-ES`), resumen 23/23 con 4 medallas (3 con una ayuda real), exportación MD/JSON, exhibición girando y detenida con rueda/arrastre/`ArrowRight` y no activada con `prefers-reduced-motion: reduce` emulado, anchos 640×720 y 375×667 sin desbordamiento, accesibilidad headless (árboles, regiones vivas, `aria-valuenow` 0→23, tabulación real y foco visible, contraste computado ≥5,96:1 salvo el extremo teórico 4,45:1) y 144 fps en GPU discreta. Tras detectar P2-01/P2-02/P2-03 en la UI, `workshop-ux-3d` los corrigió solo en `apps/desktop/` y QA los cerró; el bundle (`3A02E3AA…`) no cambió. Reservas que permanecen: lector de pantalla real, GPU integrada y otros equipos/navegadores (Firefox/WebKit/macOS), zoom 200 % nativo (solo proxy 640×360), modo examen extremo a extremo en la UI, revisión exhaustiva de capturas, barrido de anchos/alturas intermedios y criterios humanos de G1; observaciones P3 no bloqueantes P3-04 (el menú conserva el `scrollTop` al reabrir) y P3-05 (a 375×667 en completado la barra de 135 px solapa parte del párrafo de pista, preexistente). Todo lo demás se ha validado con Node (DOM/WebGL simulados) y con el rasterizador propio, que no reproduce CSS ni eventos reales.
- **Consumibles:** son presentación ilustrativa; sus posiciones en el suelo son aproximadas y no representan cotas del taller. La garrafa no tiene marca, graduación ni cifra; la caja y el trapo no llevan texto. El trapo plegado del suelo (`bay_trapo`) es distinto del trapo en mano del gesto de limpiar (`bay-tools.js`) y del trapo del carro.
- **Modo exhibición:** gira la cámara libremente alrededor del coche sin respetar los límites de órbita del preset de juego (para que el giro sea completo); al detenerse por interacción se vuelve a los límites amables del modelo fiel. Si el rendimiento cae y el visor degrada a modelo técnico o 2D, el modo exhibición se cancela sin volver a activarse solo.

### 23.5 Propuesta de sonido sintético opcional (no implementado)

No se implementó a medias: el audio sintético con WebAudio (sin assets) queda como **propuesta** para una pasada con verificación auditiva real en navegador:
- Botón de sonido en el menú ☰ con `aria-pressed`, **apagado por defecto** y sin persistencia entre sesiones; nada de información transmitida solo por sonido (siempre hay texto/estado visible).
- Efectos generados por osciladores y ruido: clic breve de carraca/trinquete al usar llave dinamométrica o SST, arranque/paro suave del motor (barrido de baja frecuencia con envolvente, sin muestras de terceros) y ambiente muy tenue de taller; sin voces ni marcas.
- Requiere comprobar en navegador que no rompe la política de autoplay (el contexto se crea solo tras el gesto que activa el botón), que el volumen es bajo y se detiene al desactivar, y que no añade avisos de consola ni coste apreciable de fps.

### 23.6 Ficheros tocados

- Visor: `src/bay.js`, `src/viewer.js`, `src/index.js`, `tools/preview.ts`, `test/consumables.test.ts` (nuevo), `test/bay-viewer.test.ts`, `demo/viewer-3d.bundle.js` (regenerado), `preview-out/**` (3 PNG nuevos + copias en `final/`) y este `README.md` (§11, §22.5 y §23).
- App de escritorio: `public/app.js`, `public/index.html`, `public/juego.css`, `test/juego.test.ts`, `test/ui-smoke.test.ts` y `apps/desktop/README.md`. Packs, núcleo, compilador y `docs/` sin cambios.


## 24. GT-151 · Rework del vano motor con las fotos privadas de la unidad (ADR-0015 · F0, 2026-12-18)

**Motivo y alcance.** Ejecución de la auditoría `docs/3d-auditoria-vano-fotos-gt86.md` (GT-151): rework de la geometría procedural del vano en `src/bay.js`, anclas y nota de la varilla en `src/hotspots.js`, colocación de herramientas en mano en `src/bay-tools.js`, encuadres de primeros planos en `tools/preview.ts`, pruebas del visor y este README. Solo presentación: **no** cambia `sim-core`, `pack-compiler`, `vehicle-packs/`, `apps/desktop/`, `docs/` ni ningún `pack_hash`; no se derivan datos de seguridad de las fotos.

**Referencia privada (solo lectura, no versionada).** Fotos propias del propietario en la carpeta privada local (fuera del repositorio): `vano-02-general-cenital.jpg` (referencia principal de disposición), `vano-03-lado-derecho.jpg` (lado derecho) y `vano-04-lado-izquierdo.jpg` (lado izquierdo). La foto frontal con matrícula visible (`vano-01`) y las de ruedas/frenos **no** se han usado. No se copió ninguna foto a `docs/`, `vehicle-packs/`, `visual/`, `preview-out/`, renders, pruebas ni fixtures, ni se incrustó como textura: solo se usaron como referencia visual de formas, proporciones, colores y disposición. El aviso `BAY_NOTICE` y la licencia `BAY_LICENSE` lo declaran y mantienen el carácter ilustrativo y el uso interno sin licencia pública. No se reproducen logotipos ni textos de marca (ni TOYOTA, SUBARU, D-4S, BOXER, DENSO, TAB ni Brembo) en la geometría: una prueba comprueba que `src/bay.js` no contiene `D-4S`, `BOXER`, `DENSO` ni `Brembo` (`test/bay.test.ts`); la palabra «Toyota» aparece solo de forma nominativa en el texto de `BAY_LICENSE` («no procede de terceros, de Toyota ni de videojuegos»), no en la geometría (P3-02 de la reauditoría QA).

**Convención de coordenadas.** `+X` frente, `+Y` arriba, `+Z` **lado derecho** del vehículo (`src/math3d.js:129`). En la foto cenital (cámara delante mirando al parabrisas, no invertida) la derecha del coche queda a la izquierda de la imagen.

### 24.1 Qué cambia (por hallazgo de la auditoría)

| ID | Estado | Qué se ha hecho |
|---|---|---|
| P1-01 | Hecho | Espejo lateral corregido: batería, caja de fusibles y alternador a la **derecha (+Z)**; caja de aire, tapa de llenado, tapa redonda del filtro, filtro y unión a la **izquierda (−Z)**; depósito de frenos a la trasera izquierda; depósito/cuello de refrigerante a la delantera derecha; torretas y barra junto al cortafuegos. Anclas, comentarios, `README` §3 y pruebas actualizadas. |
| P1-02 | Hecho | Colector de admisión negro centrado con cámara abultada, tapa superior moldeada con resalte y nervios (forma sí, sin texto), **4 conductos curvos (2 por bancada)** con brida y tornillería. |
| P1-03 | Hecho | Cuerpo de mariposa de aluminio con actuador visible en el centro-delante y **conducto corrugado de gran diámetro con fuelles** (`addCorrugatedTube`, ~0,09–0,104 m de diámetro) desde la mariposa hasta la caja de aire, con abrazaderas metálicas. |
| P1-04 | Hecho | Caja de aire **delantera izquierda**, mayor, tapa gris oscuro nervada con **cierres metálicos** (clips), salida al conducto y soporte al piso del vano (no flota). |
| P1-05 | Hecho | **Resonador** delantero negro mate alargado entre la caja de aire y el centro, con boca frontal y tubo corrugado hasta la caja de aire (`bay_resonador`). |
| P1-06 | Hecho | **Caja de fusibles y relés** grande negro mate con tapa redondeada, etiqueta genérica sin texto, soporte al piso y mazo (`bay_caja_fusibles`, `bay_mazos`), a la derecha y por delante de la torreta derecha. |
| P1-07 | Hecho | **Batería** en la esquina trasera derecha (x ≈ 0,69–0,93; z ≈ 0,35–0,53), con tapa roja del borne positivo (lado interior), etiqueta genérica sin marca, brida, cable negativo y borne positivo con cable al mazo. |
| P1-08 | Hecho | **Depósito de líquido de frenos** blanco/translúcido con tapón amarillo, marcas de nivel, soporte y manguera en la esquina trasera izquierda (`bay_deposito_frenos`). |
| P1-09 | Hecho | **Barra de torretas** tubular negra entre ambas torretas, curvada hacia el cortafuegos por detrás del colector, con abrazaderas y tornillos (`bay_barra_torretas`). |
| P1-10 | Hecho | **Torretas** en forma de copa estampada de chapa clara junto al cortafuegos (x ≈ 0,98; z ≈ ±0,625), con tapa/vástago negro central, **3 espárragos con tuerca** y refuerzos (`bay_torretas`). |
| P1-11 | Hecho | **Varilla de nivel** a la **derecha (+Z) y delantera** (x = 1,455; z = 0,25), junto al alternador y al conducto, con anillo amarillo y cuello rojo; tubo guía con orejeta al frente del motor. Ancla y nota del hotspot actualizadas (calibración visual con fotos privadas; sigue aproximada y no verificada). |
| P1-12 | Hecho | **Cuello + vaso blanco translúcido de refrigerante** delantero derecho (x ≈ 1,58 / 1,555; z ≈ 0,50 / 0,405) con tapón amarillo estriado, marcas de nivel, soportes al piso y manguera de retorno; se retira el antiguo tapón gris del radiador. |
| P1-13 | Hecho | Tapas de balancines bajas y en su mayor parte ocultas bajo el colector; **2 bobinas por bancada (4 en total)**, con zapatilla de goma, conector y latiguillo. Se simplifican rampa de inyectores y canales no visibles en las fotos. |
| P1-14 | Hecho | Balance de materiales: plástico negro y goma dominantes (colector, tapa, conducto, caja de aire, resonador, caja de fusibles, barra, mangueras); tapa de distribución y poleas solo entreabiertas entre accesorios; alternador plateado visible a la derecha (cuerpo de aluminio claro, tapa trasera negra, soportes). |
| P1-15 | Hecho | Paredes y piso del vano en **chapa interior clara con polvo** (`MAT.bayWall` / `MAT.bayFloor` y paleta `C`), conservando la envolvente y la ausencia de caras coplanares. |
| P2-01 | Parcial | Mangueras negras de recorrido orgánico (superior, inferior y retornos del vaso), mazo con forro corrugado (caja de fusibles → frente del motor y bajada al larguero) y cable positivo con funda corrugada. No se modelan todos los mazos del vano real. |
| P2-02 | Hecho | **Travesaño/soporte frontal** superior con agujeros de aligeramiento, cierre del capó, topes de goma y tuercas (`bay_soporte_frontal`); el radiador queda más oculto tras él. |
| P2-03 | Hecho | Tornillería y sujeciones: tuercas de torreta, clips de caja de aire, abrazaderas de manguito/conducto, tornillos de soportes y tapones de celda. |
| P2-04 | Hecho | Radiador (aletas y depósitos) conservado y atrasado, oculto tras el soporte frontal; sin valores nuevos. |
| P2-05 | Hecho | Amarillo en llenado, varilla, frenos y refrigerante; rojo en el borne positivo; negro en la tapa redonda del filtro; etiquetas genéricas lisas sin texto; sin logotipos ni textos de marca. |
| P2-06 | Parcial | Refuerzos de torreta y panel del cowl existentes; no se añade rejilla de cowl ni bisagras de capó (fuera del hueco visible y cerca del límite de altura y ≤ 0,87 m). |
| P3-01 | Parcial | Materiales PBR por material ya existentes (rugosidad/grano y polvo por AO); sin texturas externas. |
| P3-02 | No hecho (fuera de F0) | La carrocería es blanca en el GLB fiel y la unidad es azul: afecta al modelo de terceros y queda para ticket posterior. |

**Piezas nuevas:** `bay_soporte_frontal`, `bay_filtro_tapa`, `bay_resonador`, `bay_caja_fusibles`, `bay_mazos`, `bay_barra_torretas`, `bay_deposito_frenos`. Se conservan todos los ids y etiquetas existentes (los que cambian de lado conservan su id: `bay_bateria`, `bay_bateria_borne`, `bay_caja_aire`, `bay_torretas`, `bay_deposito`, etc.).

### 24.2 Anclas y lados (fuente única en `src/bay.js`)

| Constante | Antes | Ahora | Pieza |
|---|---|---|---|
| `BAY_FILLER` | `{ x: 1.27, z: 0.335 }` | **`{ x: 1.29, z: −0.41 }`** | Tapa de llenado (bancada izquierda, frente) |
| `BAY_DIPSTICK` | `{ x: 0.875, z: 0.35 }` | **`{ x: 1.455, z: 0.25 }`** | Varilla de nivel (derecha, delantera, delante de la boca) |
| `BAY_FILTER_AXIS` | `{ y: 0.46, z: 0.18 }` | **`{ y: 0.46, z: −0.18 }`** | Eje del filtro (frente del motor, izquierda) |
| `BAY_UNION` | `{ x: 1.47, y: 0.46, z: 0.18 }` | **`{ x: 1.47, y: 0.46, z: −0.18 }`** | Unión del filtro (frente del motor, izquierda) |
| `BAY_DRAIN` | `{ x: 1.09, z: 0 }` | sin cambios | Tapón de vaciado (cárter sin cambios) |
| `ANCHOR_Y` | `{ filler: 0.745, dipstick: 0.88, drain: 0.085 }` | sin cambios | Alturas de ancla de presentación |
| `BAY_TRIANGLE_BUDGET` | 180 000 | sin cambios | Presupuesto de triángulos |

`BAY_PART_POSITIONS` resultante (la importan `src/hotspots.js` y `src/viewer.js`; sin literales duplicados): `tapa_llenado [1.29, 0.745, −0.41]`, `varilla_nivel [1.455, 0.88, 0.25]`, `filtro_aceite [1.6, 0.46, −0.18]`, `union_filtro [1.49, 0.46, −0.18]`, `carter [1.16, 0.17, 0]`, `tapon_vaciado [1.09, 0.085, 0]`, `motor [1.15, 0.6, 0]`. Las herramientas en mano (`src/bay-tools.js`) reciben `union` y `filterAxis` desde `buildBay` (`UNION`/`FILTER_AXIS`), de modo que la llave, la dinamométrica, la SST de copa y el trapo siguen montando sobre la unión/filtro sin duplicar coordenadas; no cambian gestos, animaciones ni formas de herramienta. La nota del hotspot `varilla_nivel` dice ahora que es una posición aproximada calibrada visualmente con las fotos privadas de la unidad (GT-151), que el pack no tiene una posición verificada y que no es una cota de taller. `SUPPORT_POINTS` y todo `src/workshop.js` quedan intactos.

Lados de referencia resultantes: **derecha (+Z)** = batería (trasera), caja de fusibles (delante de la torreta derecha), alternador y tensor (delante), varilla amarilla (delantera), torreta derecha y depósito/cuello de refrigerante (delantero). **Izquierda (−Z)** = caja de aire (delantera), resonador (delantero, centro-izquierda), tapón de llenado y tapa redonda negra del filtro (frente de la bancada), filtro y unión (frente del motor), torreta izquierda y depósito de líquido de frenos (trasero). **Centro** = colector negro con tapa moldeada y 4 conductos, mariposa, conducto corrugado, barra de torretas junto al cortafuegos y soporte frontal en el morro.

### 24.3 Presupuesto de triángulos medido (Node 26, 2026-12-18)

| Estado | Triángulos | Piezas | Margen frente a 180 000 |
|---|---|---|---|
| Base (`{ known: true }`) | **73 964** | 37 | 106 036 (58,9 %) |
| Cargado de las pruebas (filtro nuevo, bandeja, embudo, varilla extraída, junta, tapón, herramienta y gesto) | **80 796** | — | 99 204 (55,1 %) |
| Máximo observado por QA (todos los flags + `filling` + `draining` + llave dinamométrica sobre el tapón) | **82 816** | 52 | **97 184 (54,0 %)** |

Medición de la pasada del Diseñador (Node 26): base 73 964 tris / 37 piezas; estado cargado de las pruebas 80 796; su combinación máxima 82 432 / 51. QA reprodujo la base (73 964 / 37) y midió un máximo de 82 816 / 52 (también 82 428 / 52 con llave de mano sobre la unión): misma magnitud y margen > 54 % frente a 180 000 (P3-01 de la reauditoría QA; cifras corregidas).

Piezas más pesadas (base): `bay_motor_admision` 6 492 · `bay_torretas` 5 840 · `bay_motor_poleas` 5 312 · `bay_abrazaderas` 4 992 · `bay_motor_tapas` 4 420 · `bay_motor_frente` 4 124 · `bay_motor` 3 296 · `bay_union_filtro` 2 940 · `bay_barra_torretas` 2 288 · `bay_bateria` 2 172. La caché por pieza (`GEOMETRY_CACHE`), la etiqueta «ilustrativo», `BAY_PICK_IDS`, gestos, estados visuales y nombres de pieza no cambian.

### 24.4 Vistas previas regeneradas y revisión a ojo

- **Inventario real de `preview-out/` tras GT-151 (182 PNG, todos regenerados el 2026-12-18):**

| Carpeta | PNG | Contenido |
|---|---|---|
| `preview-out/` (raíz) | 61 | Copia plana de la ejecución directa `node packages/viewer-3d/tools/preview.ts packages/viewer-3d/preview-out --taller --juego --piezas --fiel`: 7 `gt86-*.png` base + 10 `taller-*` + 15 `juego-*` + 24 `pieza-*` + 5 `fiel-*`. Los archivos caen sueltos en la raíz, no en subcarpetas. |
| `preview-out/taller/` | 17 | 7 `gt86-*.png` base + 10 `taller-*.png` |
| `preview-out/juego/` | 22 | 7 `gt86-*.png` base + 15 `juego-*.png` |
| `preview-out/piezas/` | 31 | 7 `gt86-*.png` base + 24 `pieza-*.png` |
| `preview-out/fiel/` | 12 | 7 `gt86-*.png` base + 5 `fiel-*.png` |
| `preview-out/final/` | 39 | Copias seleccionadas idénticas por SHA-256 a su origen: 7 base + 15 `juego-*` + 10 `taller-*` + 5 `fiel-*` + 2 `pieza-*` (`pieza-consumibles.png` y `pieza-junta-bandeja.png`) |

- **Regeneración (2026-12-18):** la primera pasada de GT-151 escribió 61 PNG planos en la raíz de `preview-out/` y copió 39 en `final/`, pero no refrescó las cuatro carpetas organizadas (`taller/`, `juego/`, `piezas/`, `fiel/`), que conservaban 82 PNG del 2026-12-17. La pasada de corrección las regeneró con la propia herramienta, carpeta a carpeta y en dos pasos: primero `node packages/viewer-3d/tools/preview.ts packages/viewer-3d/preview-out/<carpeta> --solo=base` (7 `gt86-*.png` base) y después `node packages/viewer-3d/tools/preview.ts packages/viewer-3d/preview-out/<carpeta> --solo=<carpeta> --taller|--juego|--piezas|--fiel`. Comprobación final (mtime UTC): raíz 61 PNG (18:13:50–18:18:52Z), `taller/` 17 (18:25:57–18:26:20Z), `juego/` 22 (18:26:20–18:27:16Z), `piezas/` 31 (18:27:17–18:30:38Z), `fiel/` 12 (18:30:38–18:30:52Z) y `final/` 39 (18:13:50–18:18:52Z); **ningún PNG de `preview-out/**` es anterior al 2026-12-18T18:10Z** y no quedó ningún archivo antiguo con nombre que ya no se genere. El inventario de §23.3 (128 PNG) es el de la pasada GT-133; el vigente es esta tabla (182 PNG).
- **Atajo `--vista=<nombre>` (P3-03 de la reauditoría QA; cerrado en GT-155 el 2026-12-18, ver §25):** la divergencia entre `--vista=<nombre>` aislado y la pasada completa (`pieza-filtro`: `353A8672…` vs `20DE8CDB…`; `pieza-motor`: `422EB3E5…` vs `E0A5D9FA…`) se debía al choque de caché de geometría del filtro (`bay_filtro_aceite:in` compartida por el filtro usado y el nuevo instalado, P3-04). Con la clave separada (`in` / `in-new` / `new`), la vista aislada coincide byte a byte con la pasada completa (comprobado en `$env:TEMP\gt-preview-aislado`); se sigue recomendando la pasada completa para regenerar el conjunto canónico.
- **Encuadres:** los de `PART_VIEWS` que dependían de las anclas antiguas se han movido con las constantes (`BAY_FILLER`, `BAY_DIPSTICK`, `BAY_FILTER_AXIS`, `BAY_UNION`) y los de caja de aire, torretas, frontal del motor, bobinas y llave cromo se han reencuadrado a la disposición nueva.
- Revisadas a ojo: `juego/juego-motor.png`, `juego/juego-motor-frontal.png` (primer plano frontal equivalente a la captura del propietario; revisada también en `preview-out/juego/juego-motor-frontal.png` tras la regeneración de la carpeta), `juego/juego-motor-paso9.png`, `juego/juego-paso22-varilla-motor.png`, `piezas/pieza-motor.png`, `pieza-caja-aire.png` (revisada también en `preview-out/piezas/pieza-caja-aire.png` tras la regeneración de la carpeta), `pieza-torretas.png`, `pieza-frontal-motor.png`, `pieza-union-llave.png`, `pieza-varilla.png` y `pieza-tapa.png`. La vista se lee como vano GT86/BRZ FA20: colector negro con tapa moldeada y 4 conductos, conducto corrugado ancho con abrazaderas, caja de aire delantero-izquierda con tapa nervada y clips, resonador, alternador plateado a la derecha, caja de fusibles y batería con borne rojo en la derecha, barra y torretas junto al cortafuegos, tapón de llenado amarillo con tapa redonda negra del filtro al lado, varilla amarilla delantera derecha, depósito de frenos blanco con tapón amarillo atrás a la izquierda, vaso/tapón de refrigerante delantero derecho y soporte frontal en el morro.
- **Presets de cámara del modo juego:** `src/game-camera.js` no cambia. El preset «Motor» (target [1,22; 0,58; 0], 26°/43°/3,2 m, shift 0,39/0,17; encuadre superado por GT-162: 2,8 m, shift 0,44/0,14, ver §29) sigue encuadrando el vano completo en la zona libre del HUD a 1280×720 y en los tamaños reducidos ya verificados; `test/game-camera.test.ts` y `test/occluder.test.ts` siguen en verde con la geometría nueva (la unión, la varilla y el resto de anclas se ven desde los presets de juego).

### 24.5 Pruebas y resultados (2026-12-18)

- **Visor 3D:** `node --test "packages/viewer-3d/test/*.test.ts"` **153/153** (0 fallos).
  - `test/bay.test.ts` (15 pruebas): actualizadas picking (rayo sobre la boca en su nueva posición), aserciones de lado en anclas (tapa izquierda, varilla derecha y delante de la boca, depósito de refrigerante en el lado opuesto), envolvente (batería trasera derecha y caja de aire delantera izquierda con apoyo en el piso) y umbrales de detalle/reparto. **Nueva prueba GT-151** que impide volver al espejo lateral y comprueba: batería y borne positivo traseros derechos, caja de fusibles derecha delante de la torreta, caja de aire delantera izquierda, resonador delantero, soporte frontal, barra de torretas entre ambas torretas, torretas junto al cortafuegos, depósito de frenos trasero izquierdo, depósito/cuello de refrigerante delantero derecho, tapa de llenado izquierda con la tapa del filtro redonda al lado, filtro y unión a la izquierda, varilla amarilla delantera derecha delante de la boca, alternador plateado a la derecha, **2 conductos por bancada (4 en total)** en el colector, **2 bobinas por bancada (4 en total)** en las tapas y ausencia de `D-4S`, `BOXER`, `DENSO` y `Brembo` en `bay.js` (la mención nominativa a Toyota en `BAY_LICENSE` no es geometría; ver P3-02).
  - `test/bay-viewer.test.ts`: posición de foco y clic de la tapa de llenado actualizados a la nueva ancla.
  - `test/game-camera.test.ts`: la caja de aire queda por fuera (izquierda) del filtro y la unión; el resto (zona libre del HUD, límites, materiales) sin cambios.
  - `test/realism.test.ts`: umbrales de detalle ajustados al diseño nuevo (tapas ≥ 3 500, admisión ≥ 5 000, torretas ≥ 4 500) manteniendo piezas de detalle alto y el margen de presupuesto (≥ 50 000).
  - `test/faithful.test.ts`: la nota de la varilla exige «aproximada», «fotos privadas» y que no es una posición verificada ni una cota de taller.
  - `test/occluder.test.ts`: la visibilidad desde Motor usa `BAY_PART_POSITIONS.union_filtro` (sin literal duplicado); la varilla y el resto de anclas siguen visibles desde los presets de juego.
  - `test/boundary.test.ts`: bundle sincronizado, sin dependencias ni vocabulario de dominio, LF/UTF-8 sin BOM.
- **App de escritorio:** `npm run test:ui` **83/83** (usa `buildBay` real; sin cambios en `apps/desktop/`).
- **Suite completa:** `npm test` **423/423** (0 fallos).
- **Packs:** `npm run validate:packs` sin cambios: BRZ `37ce3352…` y GT86 `db9c7a3a…`, 0 errores / 0 avisos. No se ha tocado ningún pack, núcleo, compilador, `apps/desktop/` ni `docs/`.
- **Bundle:** `demo/viewer-3d.bundle.js` regenerado con `tools/build-bundle.ts`: SHA-256 **`86C6EF2790305F906B7D9E644A01931E62DB871AD82406431AC534A13009DA7C`**, **592 277 caracteres / 593 851 bytes** en disco (antes del rework: `3A02E3AA…`, 580 087 caracteres / 581 598 bytes; +12 253 bytes).

### 24.6 Límites, reservas y lo no verificado

- **Verificación posterior (2026-12-18 ~20:00 CET):** la reauditoría independiente de QA (`docs/reviews/2026-12-18-reauditoria-vano-fotos-gt151.md`, SHA-256 `8170F9BE…50A3`, 39 983 bytes) emitió **PASS** (0 P0/P1/P2; 8 P3 menores) con sesión GT86 23/23 con clics reales en Playwright/Chromium headless (1280×720, 375×667 y 640×360 con la limitación preexistente P3-06) y revisión de las vistas frente a las fotos privadas. Las vistas previas usan el rasterizador propio (misma luz PBR, normales, AO y sombras que el renderizador WebGL, sin compilar shaders ni medir fps). Reservas de esa pasada: fps en GPU integrada, Firefox/WebKit/macOS, lector de pantalla real y otros tamaños; P3 preexistentes anotados en `docs/08` GT-155.
- **Aproximación, no réplica:** las posiciones, proporciones y alturas son de presentación, calibradas a ojo con las fotos privadas de la unidad; no son cotas verificadas ni una referencia de taller, y el pack GT86 sigue sin posiciones verificadas de estas piezas. Los lados de batería, caja de aire, caja de fusibles, alternador, varilla, depósitos, tapones, tapa del filtro, filtro/unión y torretas siguen la foto; las alturas y recorridos de cables y mangueras son simplificaciones de modelado.
- **Encuadre:** el preset «Motor» no cambia; en la vista general de juego el vano se ve como antes de tamaño (el detalle se aprecia en el zoom del usuario y en `juego-motor-frontal.png`). El encuadre del HUD se ha comprobado por proyección en `test/game-camera.test.ts`, no en navegador con el HUD real.
- **No incluido:** carrocería azul de la unidad (P3-02, afecta al GLB de terceros), rejilla de cowl/bisagras de capó (P2-06 parcial), todos los mazos del vano real (P2-01 parcial), texturas externas o fotos como texturas (prohibido por privacidad y licencia).
- **Privacidad:** no se ha copiado ni mostrado ninguna foto privada en el repositorio, capturas, renders ni pruebas; no hay matrícula, VIN ni datos personales en ningún artefacto.

## 25. GT-155 · Cierre de los P3 de presentación y documentación tras GT-151 (2026-12-18)

**Alcance.** Ejecución de GT-155 (P3 de presentación/documentación tras GT-151) en los ámbitos del Diseñador de Taller 3D: `packages/viewer-3d/` y `apps/desktop/`. Cierra P3-03, P3-04, P3-05 y P3-06 del informe `docs/reviews/2026-12-18-reauditoria-vano-fotos-gt151.md`. Solo presentación y documentación: **no** cambia `sim-core`, `pack-compiler`, `vehicle-packs/`, `docs/` (ningún informe de `docs/reviews/`), `biblioteca-privada/`, el servidor de la app ni ningún `pack_hash`; sin dependencias, red, fotos ni Git. Archivos tocados: `packages/viewer-3d/src/bay.js`, `src/viewer.js`, `test/bay.test.ts`, `test/external-model.test.ts`, `demo/viewer-3d.bundle.js` (regenerado), `preview-out/**` (4 rutas PNG regeneradas, ver §25.5), `README.md` (§24.4 y esta §25); `apps/desktop/public/juego.css`, `apps/desktop/test/juego.test.ts`, `apps/desktop/README.md`.

### 25.1 P3-04 · El filtro nuevo instalado ya no hereda los colores del usado (`src/bay.js`)

- **Causa:** en `buildFilter` (`src/bay.js:1852`) la clave de caché de geometría era `"bay_filtro_aceite:" + (center === FILTER_CENTER_PRESENTED ? "new" : "in")`: el filtro usado instalado y el nuevo instalado compartían `in`, así que el segundo reutilizaba la geometría (con colores por vértice de `MAT.filterDirty`) del primero aunque `part.color` fuese el nuevo.
- **Corrección:** clave por pieza y estado visual: **`bay_filtro_aceite:in`** (usado instalado, `filterNew: false`), **`bay_filtro_aceite:in-new`** (nuevo instalado, `filterNew: true` sin extraer) y **`bay_filtro_aceite:new`** (nuevo presentado delante del asiento; `filterCenterFor` solo devuelve `FILTER_CENTER_PRESENTED` con `filterRemoved && filterNew`, siempre material nuevo). No cambia la API, la disposición, el picking ni la seguridad; el resto de claves de caché no se tocan. La geometría de ambos estados ya no es el mismo objeto (`mismaGeomUsadoNuevo: false`) y los triángulos/piezas no cambian: base **73 964 tris / 37 piezas** (idéntico a §24.3). Colores de parte: usado `[0.15, 0.30, 0.58]`, nuevo `[0.07, 0.42, 0.93]`.
- **Prueba de regresión (`test/bay.test.ts`, nueva):** construye en orden usado → nuevo y nuevo → usado (y repite ambos) y comprueba que los colores por vértice de `geometry.colors` del filtro nuevo son distintos de los del usado, estables en cualquier orden, que `part.color` coincide con el estado, que el nuevo es más azul y que el presentado (`new`) comparte los colores del material nuevo. 16 pruebas en `test/bay.test.ts`.

### 25.2 P3-03 · `tools/preview.ts --vista=<nombre>` aislado ya coincide con la pasada completa

- **Causa:** el mismo choque de caché de P3-04. En la pasada completa, las primeras vistas (`pieza-tapon…`, filtro usado) memorizaban `bay_filtro_aceite:in` con colores usados; `pieza-filtro` y `pieza-filtro-sst` (estado `filterNew: true` instalado) reutilizaban esa geometría, mientras que aisladas construían `in` con colores nuevos. `pieza-motor`, aislada, construía `in` usado y coincidía con la pasada completa; la divergencia observada por QA era arrastre de la misma caché compartida en la invocación aislada. No fue necesario cambiar `tools/preview.ts`: corregido (a), la herramienta es determinista e independiente del orden de vistas.
- **Evidencia (carpeta temporal fuera del workspace `%TEMP%\gt-preview-aislado`, 2026-12-18 ~20:34 CET; procesos Node separados):**

| Vista | Aislada (`--vista=<nombre>`) | Pasada completa `--piezas` tras el arreglo | Repo antes de GT-155 |
|---|---|---|---|
| `pieza-filtro` | `353A8672332C678D…` | `353A8672332C678D…` (coincide byte a byte) | `20DE8CDB431D3133…` (cambia: antes heredaba color usado) |
| `pieza-filtro-sst` | — (no forma parte de la divergencia P3-03) | `5595F2306BB11CB1…` | `8595BBBDA6A9A8A0…` (cambia por la misma causa) |
| `pieza-motor` | `E0A5D9FABCDB4BE3…` | `E0A5D9FABCDB4BE3…` (coincide byte a byte) | `E0A5D9FABCDB4BE3…` (sin cambio) |

- La nota de §24.4 sobre `--vista` queda actualizada; se mantiene la recomendación de usar la pasada completa para el conjunto canónico.

### 25.3 P3-05 · «Volver al modelo fiel» sale del 2D aunque el modelo ya fuera «fiel» (`src/viewer.js`)

- **Corrección:** en `setModel(which)`, la salida temprana `next === state.model` pasa a comprobar: si `next === "fiel"` y `state.mode !== "3d"`, ejecuta `setMode("3d", "modelo_fiel")`, `moveCamera(withLift(externalCamera()), 0)`, `setStatus(statusText())`, `notify()` y `requestRender()` antes de devolver `{ ok: true, reason: null }`, igual que la rama de cambio de modelo. En 3D con el mismo modelo sigue siendo un no-op (no toca cámara ni modo). `apps/desktop/public/app.js` no necesita cambios.
- **Prueba de regresión (`test/external-model.test.ts`, nueva):** `setExternalModel` → `setMode("2d")` → `setModel("fiel")` deja `mode: "3d"`, `model: "fiel"`, `modeReason: "modelo_fiel"`, lienzo visible y estado «Modelo fiel…»; una segunda llamada en 3D no altera la cámara. 15 pruebas en `test/external-model.test.ts`.

### 25.4 P3-06 · A 640×360 la tarjeta de paso deja libres los hotspots del paso 2 (`apps/desktop/public/juego.css`)

- **Corrección (solo CSS, sin tocar posiciones de hotspots, `SUPPORT_POINTS` ni `game-camera.js`):** nueva consulta tras las de ventana baja existentes:

```css
@media (max-height: 420px) and (min-width: 481px) and (max-width: 720px) {
  .juego-panel { width: min(286px, 44vw); max-width: min(286px, 44vw); }
}
```

- A 640×360 (barra del HUD en 2 filas, reserva `--juego-hud-alto: 6rem` intacta) el ancho efectivo es `min(286px, 44vw) = 281,6 px`; con `.juego-bottom` a `left: 0.5rem` (8 px), el borde derecho de la tarjeta queda en ≈ 289,6 px, antes de `apoyo_tras_der` (x = 298) y de `apoyo_del_der` (x = 339). La tarjeta conserva `flex: 0 1 auto`, `min-height: 0`, `overflow-y: auto` y `overscroll-behavior: contain`, y el cinturón y la línea de seguridad (`flex: 0 0 auto`) siguen dentro del viewport. La consulta **no alcanza** 375×667 (alto 667 > 420 y ancho 375 < 481), 640×720 (alto 720 > 420) ni 1280×720; no añade ninguna consulta que reubique `--juego-menu-top` (siguen 3).
- **Prueba de regresión (`apps/desktop/test/juego.test.ts`, nueva):** fija la consulta y el ancho `min(286px, 44vw)`, comprueba que no altera scroll/flex/alto del panel (la regla base conserva `overflow-y: auto`), evalúa la condición a 640×360 (entra) y a 375×667, 640×720 y 1280×720 (no entra), y que el borde derecho a 640 px queda antes de `apoyo_tras_der` (x = 298). 31 pruebas en `juego.test.ts`.
- **No verificado en navegador real:** esta pasada no dispone de navegador; el layout a 640×360 se ha validado con CSS, aritmética de anchos y prueba estática. Queda pendiente de re-verificación Playwright/QA (rects y `elementFromPoint` del paso 2) y de revisar tamaños intermedios (p. ej. 500×360, 720×400) no medidos.

### 25.5 Bundle, vistas previas y pruebas (2026-12-18)

- **Bundle:** `demo/viewer-3d.bundle.js` regenerado con `tools/build-bundle.ts`: SHA-256 **`51F24B1036E94C7423F40A1FC84429E78505C7C3639293D7EA7AB07C8689B615`**, **593 089 caracteres / 594 669 bytes** en disco UTF-8 (antes: `86C6EF27…`, 592 277 caracteres / 593 851 bytes; +812 caracteres / +818 bytes). `test/boundary.test.ts` 7/7 (bundle sincronizado, LF/UTF-8 sin BOM, sin dependencias ni vocabulario de dominio).
- **Vistas previas (182 PNG, ningún PNG nuevo ni obsoleto):** regeneradas con la pasada completa documentada en §24.4 (raíz `--taller --juego --piezas --fiel` y, carpeta a carpeta, `--solo=base` y `--solo=<carpeta> --taller|--juego|--piezas|--fiel`), 2026-12-18 20:39–20:50 CET, exit 0 en las 9 invocaciones. Inventario: raíz 61, `taller/` 17, `juego/` 22, `piezas/` 31, `fiel/` 12 y `final/` 39; `final/` sincronizado (39 copias idénticas por SHA-256 a su origen, 0 discrepancias). **Cambian 2 PNG lógicos (4 rutas por estar en raíz y en `piezas/`):** `pieza-filtro.png` (`20DE8CDB431D3133…` → `353A8672332C678D…`) y `pieza-filtro-sst.png` (`8595BBBDA6A9A8A0…` → `5595F2306BB11CB1…`), exactamente las dos vistas con filtro nuevo instalado (`filterNew: true`); el resto (178 rutas) conserva su SHA-256. `final/` no cambia de contenido (sus 2 `pieza-*`, consumibles y junta-bandeja, no usan `filterNew`). El inventario de §24.4 (182 PNG) sigue siendo el vigente.
- **Pruebas:** `node --test "packages/viewer-3d/test/*.test.ts"` **155/155** (antes 153/153; +2 nuevas); `npm run test:ui` **84/84** (antes 83/83; +1 nueva en `juego.test.ts`); `npm test` **426/426** (antes 423/423; 0 fallos); `npm run validate:packs` exit 0 (BRZ `37ce3352…2190`, GT86 `db9c7a3a…4a28`, 0 errores / 0 avisos).
- **Pendiente / no verificado:** comportamiento real en navegador de P3-05 (clic ☰ → «Ver esquema 2D» → «Volver al modelo fiel») y P3-06 (rects y clicables a 640×360) y verificación independiente de QA; no se ha medido fps ni probado GPU integrada, Firefox/WebKit/macOS ni zoom 200 % nativo. Los packs, `docs/`, `sim-core`, `pack-compiler`, `biblioteca-privada/` y el resto de ámbitos no se han tocado.

## 26. GT-152 · F1 · Contrato de presentación de escena, constructor puro, comparación y especificación GT86 (ADR-0015 · 2026-12-18)

Parte 1 del entregable GT-152 (la UI del modo comparación foto↔render es parte 2 y no se implementa aquí). Todo lo nuevo vive en `packages/viewer-3d/`; no se ha tocado el dominio, el pack, la documentación ni `apps/desktop`.

### 26.1 Contrato `garagetwin/scene-presentation@0.1` (`src/scene-spec.js`)

- **Constantes:** `SCENE_SCHEMA = "garagetwin/scene-presentation@0.1"`, `SCENE_AXES = "x-front,y-up,z-right"`, `SCENE_TRIANGLE_BUDGET_MAX = 180000`, `SCENE_PART_FLAGS = ["hide_below_ground", "no_lift"]`, `FORBIDDEN_DOMAIN_KEYS` (**27 claves**: 15 inglesas + 12 españolas —`par_apriete`, `apriete`, `capacidad`, `viscosidad`, `holgura`, `tolerancia`, `secuencia`, `precondicion`, `medicion`, `id_spec`, `fuente`, `hash_pack`—, normalizadas sin tildes y por inclusión) y `FORBIDDEN_DOMAIN_TERMS` (**17 patrones regex** acotados de vocabulario de dominio en textos: `torque`, `par (de) apriete`, `apriete`, unidades `N·m`/`Nm`, `capacidad(es)`, `viscosidad(es)`, `holgura(s)`, `tolerancia(s)`, `secuencia(s)`, `precondición(es)`, `medición(es)`, `par nominal`, `número de pieza`, `fuentes de datos`, `source_id`, `spec_id`, `pack_hash`; exportadas también en `src/index.js`).
- **`validateSceneSpec(spec, { builders, maxTriangleBudget })` → `{ ok, reason }`**, fail-closed y puro. Rechaza: claves desconocidas en cualquier objeto; claves de dominio en cualquier nivel (coincidencia normalizada por inclusión, derivada de `FORBIDDEN_DOMAIN_KEYS`); ciclos y profundidad > 64; `schema` ausente o distinto (se comprueba antes que el resto); `axes` distinto; `license` vacía; **textos de presentación prohibidos** (`vehicle.label`, `license`, `notice`, `zones[].label`, `parts[].label`, `parts[].states.*.label`, `presets[].label`, `comparison.note` y `comparison.points[].label`): «verificado»/«fiel» → `etiqueta_prohibida:<ruta>` y vocabulario de dominio de `FORBIDDEN_DOMAIN_TERMS` → `termino_dominio_prohibido:<ruta>`; `notice` debe contener además «ilustrativ» (si no, `etiqueta_no_ilustrativa`); `triangle_budget` no entero, ≤ 0 o > tope; zonas sin id o repetidas (y `lifted`/`hideBelowGround` booleanos si están); anclas que no sean `[x,y,z]` finitos; presets sin id/key únicos o con campos no finitos (distance `null` o > 0); piezas sin id único, label, pick_id, zona existente, **`anchor` obligatorio (`null` o id existente)**, builder registrado, `material` completo (`name`, `color[3]` en 0..1, `metallic`, `roughness`, `surface` entero ≥ 0), `states` mapa variante → override `{label?, pick_id?, material?}`, `flags` limitadas al catálogo; `comparison` opcional (`aspect`, `note`, `points` con `label` no vacío si está, `render`/`photo` en [0,1]²). La spec GT86 vigente (licencia, aviso y etiquetas como «Marca visual de unión apretada») valida sin cambios.
- **`canonicalJson(valor)`:** JSON con claves ordenadas recursivamente y números finitos; se usa para comparar/hashear especificaciones de forma determinista. Un array disperso (hueco sin índice propio, p. ej. `[1,,3]`) lanza `TypeError` explícito (`canonicalJson: array disperso en índice N`, fail-closed); un `undefined` explícito en array se serializa como `null` igual que `JSON.stringify`. La salida de estructuras válidas no cambia.
- **Sin dominio:** el módulo no lee el pack, no decide estados, no conoce pasos. Las listas declarativas `FORBIDDEN_DOMAIN_KEYS` y `FORBIDDEN_DOMAIN_TERMS` se retiran del escaneo de vocabulario en `test/boundary.test.ts` solo en sus bloques exactos de declaración; el resto del archivo (comentarios incluidos) pasa la prueba.

### 26.2 Especificación GT86 (`src/scenes/gt86-bay.js`)

- `GT86_BAY_SCENE` congelado (generado a partir de la salida real del vano legado, no escrito a mano), sin `export default` (el transformador de `build-bundle.ts` no lo admite). Importa solo `DEG` de `../math3d.js`.
- Contenido: `vehicle: toyota-gt86-zn6`, `license`/`notice` textualmente idénticos a los antiguos `BAY_LICENSE`/`BAY_NOTICE`, `axes`, `triangle_budget: 180000`, **5 zonas**, **7 anclas** (= `BAY_PART_POSITIONS`), **56 piezas** (52 fijas + 4 herramientas), **5 presets** (target/yaw/pitch/distance/zoom/shift), variantes `states` en 7 piezas: `bay_tapa_llenado` (removed), `bay_union_filtro` (removed), `bay_filtro_aceite` (installed_new, presented_new), `bay_filtro_goma` (new), `bay_carter` (filled), `bay_tapon_vaciado` (removed), `bay_tapon_junta` (new). El resto de variaciones visuales (emissive de motor en marcha, resaltado `active`) las sigue resolviendo el builder.

### 26.3 Constructor de escena (`src/scene-builder.js`)

- `construirEscena(spec, estadoVisual, { builders, maxTriangleBudget })` → `{ ok, reason, parts, state }`; `state` es el objeto recibido (no llama a `resolveBayState`).
- Los builders registrados reciben `(estado, partSpec, ctx)` y devuelven `pieza`, `null` (pieza ausente) o `{ part, variant }`; el constructor aplica id/etiqueta/pick_id/material/flags y el override de la variante. `ctx.memo` memoriza por construcción.
- **Zonas (GT-160):** `zones[].hideBelowGround === true` marca `hideBelowGround = true` en todas las piezas de la zona (se suma al flag `hide_below_ground` de la pieza; `false` no lo limpia); `zones[].lifted === false` marca `lifted = false` en las piezas de la zona, de modo que `aplicarElevacion` no las eleva; el flag `no_lift` de la pieza siempre gana y `lifted: true` mantiene el comportamiento por defecto. Sin declararlos, la salida es la histórica (la spec GT86 no los usa y sus 87 estados no cambian).
- Fail-closed (`parts: []`): spec inválida, builder ausente/no función/lanza, pieza devuelta que no coincide, variante desconocida, resultado inválido o presupuesto excedido.

### 26.4 Integración en el vano y la cámara (`src/bay.js`, `src/game-camera.js`, `src/index.js`)

- `buildBay(input)` usa `construirVanoConRespaldo(GT86_BAY_SCENE, input)`: comparte con `construirVanoConEscena` una **única llamada** a `construirEscena` mediante el auxiliar `construirVanoInterno` (con `BAY_SCENE_BUILDERS`, 47 nombres, incl. las 4 herramientas y `accessories` compartido, y `BAY_TRIANGLE_BUDGET`) y, si falla, reutiliza el motivo para devolver el vano legado completo (`buildBayLegado`, conservado intacto) con `ok:false` y `reason`.
- La ruta de escena aplica `aplicarElevacion` (`offsetPartY` con `lifted`/`liftY`), corregido durante la implementación al detectar que solo los estados elevados diferían.
- `GAME_CAMERA_PRESETS` se deriva de `GT86_BAY_SCENE.presets` con la misma forma congelada (verificado `deepStrictEqual` con los 5 presets y `DEG`).
- `tools/build-bundle.ts`: `IMPORT_RE` admite `./` y `../`; `resolveModuleId` normaliza con `posix` y rechaza salir de `src/`.
- `src/index.js` exporta además: `BAY_SCENE_BUILDERS`, `construirVanoConEscena`, `construirVanoConRespaldo`, `GT86_BAY_SCENE`, `FORBIDDEN_DOMAIN_KEYS`, `FORBIDDEN_DOMAIN_TERMS`, `SCENE_AXES`, `SCENE_PART_FLAGS`, `SCENE_SCHEMA`, `SCENE_TRIANGLE_BUDGET_MAX`, `canonicalJson`, `validateSceneSpec`, `construirEscena`, `COMPARISON_NOTE`, `errorEntrePuntos`, `evaluarComparacion`, `normalizarPunto`. La API pública anterior queda intacta.

### 26.5 Comparación pura (`src/compare-points.js`)

- `COMPARISON_NOTE`, `normalizarPunto(punto, tamano?)`, `errorEntrePuntos(render, foto)`, `evaluarComparacion(entrada)` (acepta lista o `{points}`; devuelve `{ ok, reason, count, points, meanError, maxError, worstId }`; empates gana el primero; fail-closed). `label` ausente se sustituye por `id`; `label` presente vacío, solo espacios o no cadena → `etiqueta_invalida:<id>` (fail-closed, `points: []`). Es base de la parte 2; **no** hay UI ni carga de fotos reales en F1 (el fixture sintético no contiene fotos ni URLs).

### 26.6 Decisiones de diseño (§9 del borrador, para Mavis)

- **Q1 (adaptador vs sustitución):** adaptador/fábrica. La spec alimenta orden, presencia condicional (builders devuelven `null`), id/etiqueta/pick_id/material/flags/variantes; los builders aportan geometría, animación, emissive y cacheKey. El vano legado se conserva como respaldo fail-closed.
- **Q2 (presets):** la spec es fuente única; `game-camera.js` deriva `GAME_CAMERA_PRESETS` de ella.
- **Q3 (modo comparación):** en F1 solo funciones puras y campo `comparison` opcional en el esquema; para la parte 2 se propone herramienta local de desarrollo en `tools/` (sin UI de autor en v0.1).
- **Q4 (caché):** se conserva la clave `(pieza, estado)` sin versionar (incluidas las del filtro `in`/`in-new`/`new` de GT-155); no requiere invalidación porque geometría y presentación son idénticas bit a bit.

### 26.7 Regresión de geometría y presentación (87 estados)

- Línea base propia antes de tocar código y tras el refactor: `aggregatePresentationHash = 5aed0e0e182680003e67ae268e3b0c5a4377de7ab271083f67645294f4785fc1`, `aggregateGeometryHash = 129e3efa33b9629395b97ffee98b1f99aded25d9cf8aaf6e081905e3be8aa9f7`; **coinciden exactamente**. `maxTris = 81 708` (≤ 180 000), `maxParts = 50`. Por estado: initial `055fd982…` (37 piezas, 73 964 tris), active `d75e0cd1…`, mid `d18bb71a…` (41, 70 780), liftedMid `17ca207b…` (43, 78 642). Constantes y matriz embebidas en `test/scene-presentation.test.ts`; se comprueba además el fallback (spec inválida, clave de dominio, builder malo, presupuesto excedido). *(Línea base superada por GT-162 (§29): presentación `6c597059…ac23`, geometría `47141117…7d89`; máx. 83 856 tris.)*

### 26.8 Pruebas

- **Nuevas:** `test/fixtures/scene-presentation-synthetic.json` (2 zonas, 2 piezas, 1 ancla, 1 preset, `comparison` con 2 puntos sintéticos, sin fotos ni URLs) y `test/scene-presentation.test.ts` (10 pruebas: validez, rechazos por regla, claves de dominio, `canonicalJson`, constructor, determinismo incluido proceso hijo Node, regresión GT86, equivalencia de 87 estados + fallback, comparación pura, bundle con módulos nuevos). `test/boundary.test.ts` ampliado (7 pruebas).
- **Resultados medidos (2026-12-18):** `node --test "packages/viewer-3d/test/*.test.ts"` **165/165** (antes 155/155; +10); `npm test` **432/432**, exit 0; `npm run test:ui` **80/80**, exit 0 (**observación:** §25.5 cita 84/84 para `test:ui`; la cifra medida ahora es 80/80 con exit 0; no se ha investigado la diferencia, no es de este cambio); `npm run validate:packs` exit 0, ambos packs VÁLIDOS con 0 errores / 0 avisos (BRZ `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`, GT86 `db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28`, los esperados).
- **Actualización GT-160 (2026-12-18, cierre de P3 de F1):** `test/scene-presentation.test.ts` pasa a **16 pruebas** (+6: guarda «verificado»/«fiel» en licencia y etiquetas, claves y textos de dominio en español, `canonicalJson` disperso, consumo de `zones[].lifted`/`hideBelowGround`, llamada única a `construirEscena` en `bay.js`, `label` vacío en `evaluarComparacion`) y `test/compare-session.test.ts` a **23** (+1: favicon con licencia registrada); suite del visor **194/194** (antes 187/187), `npm test` **462/462**, `npm run test:ui` **81/81**, `npm run validate:packs` 0/0 con packs intactos. Hashes agregados de los 87 estados sin cambios en GT-160 (`5aed0e0e…85fc1` y `129e3efa…aa9f7`; línea base sustituida por GT-162, ver §29).
- **Integridad:** `preview-out/` intacto (182 PNG, 45 595 979 bytes, mtime máximo 2026-12-18 20:50:18); no regenerado. `vehicle-packs/`, `packages/sim-core/`, `packages/pack-compiler/`, `tests/`, `docs/`, `packages/viewer-2d/` y `apps/desktop/` sin cambios de este trabajo (últimas modificaciones ajenas del 2026-12-17/18).

### 26.9 Bundle y pendientes

- **Bundle:** `demo/viewer-3d.bundle.js` regenerado con `node packages/viewer-3d/tools/build-bundle.ts`: SHA-256 **`86bb5afc275f121b39abf4749064cab8023d9f291ae7c1486a86d3a70d1d2ec2`**, **650 745 caracteres / 652 483 bytes** en disco UTF-8 (antes §25.5: `51F24B10…9B615`, 593 089 caracteres / 594 669 bytes). Tras GT-160 y la parte 2 (§27.7): **`f13246a453eea632068825ac65dd48bc2e0ebd33aab99f3f6b6f6e35d1a40d53`**, 680 940 caracteres / 682 742 bytes.
- **No verificado:** comportamiento en navegador real, fps en GPU integrada, verificación independiente de QA y la UI del modo comparación foto↔render (parte 2, fuera de este alcance).

## 27. GT-152 · F1 parte 2 · Modo comparación foto↔render como herramienta local de desarrollo (2026-12-18)

Parte 2 del entregable GT-152: utilidad de desarrollo **solo local** para comparar a ojo una foto privada de la unidad con el render ilustrativo del vano GT86 mediante puntos de control de presentación. Todo vive en `packages/viewer-3d/` (`src/compare-session.js`, `tools/compare.ts`, `tools/compare-page/`, fixtures y pruebas); no toca dominio, packs, `apps/desktop`, `docs/` ni `tests/` raíz. La foto nunca entra en el repositorio: se lee en el navegador como object URL en memoria.

### 27.1 Arranque y servidor

```
node packages/viewer-3d/tools/compare.ts                 # http://127.0.0.1:4175/
node packages/viewer-3d/tools/compare.ts --puerto 4180   # o --puerto=4180; env GT_COMPARE_PORT
```

- Escucha **solo en 127.0.0.1**; `--puerto 0` (puerto efímero) se admite para pruebas; opción inválida → exit 2.
- Lista blanca exacta de rutas (`/compare/index.html`, `/compare/compare.js`, `/compare/compare.css`, `/compare/favicon.svg`, `/demo/viewer-3d.bundle.js`); `/`, `/compare` y `/compare/` redirigen (302) a `/compare/index.html` conservando la query.
- Valida `Host` (`127.0.0.1:<puerto>`, `localhost:<puerto>`, `[::1]:<puerto>`; resto 403), solo GET/HEAD (resto 405), resto 404. No sirve `src/`, `tools/`, `test/`, `demo/index.html` ni nada de `privado/`; no escribe en disco.
- Cabeceras: CSP sin inline (`default-src 'self'; img-src 'self' blob:; style-src 'self'; script-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`), `no-store`, `nosniff`, `no-referrer`, `X-Frame-Options: DENY`. **`cache-control: no-store` se envía en todas las respuestas**, incluidas 403 (Host), 405 (método), 404 (ruta fuera de lista blanca) y el 404 de lectura fallida, además de 200 y 302. La página no usa red, ni storage, ni scripts/estilos inline (el único origen de imagen externo admitido es `blob:` para la foto local).

### 27.2 Privacidad y alcance

- Fotos reales: solo en la carpeta privada fuera del workspace (`Documentos del usuario\GarageTwin\privado\GT86\fotos-vano\`, con su `LEEME.md` y `manifest.local.json`). Ninguna foto real, captura ni dato personal en el repositorio; las pruebas usan un SVG generado en memoria y fixtures JSON sintéticos.
- La imagen se carga con `<input type="file">` y vive como object URL en memoria; la herramienta no la copia, no la sube, no la escribe en disco; el servidor no puede servirla. «Quitar foto» revoca el object URL.
- Puntos de control **solo de presentación e informativos**: la nota `COMPARISON_NOTE` («Puntos de control de presentación: el error euclídeo normalizado en [0,1]² es informativo y no es una medida de ingeniería ni un dato del pack.») se muestra siempre junto al formulario de puntos. No debe interpretarse como verificación, fidelidad ni medida; no se usa el vocabulario «verificado»/«fiel».
- El JSON exportado se descarga o copia desde el navegador; debe guardarse en la carpeta privada de fotos como `comparacion.local.json`, **nunca** dentro del repositorio.

### 27.3 Flujo en la página

1. **Archivos locales**: elige la foto (muestra tamaño en px y aspecto natural; el marco adopta el aspecto de la foto si no se ha fijado uno a mano; botón «Usar aspecto de la foto»). Carga después el manifiesto privado y, si existe, una ficha de comparación. El input JSON detecta solo el tipo: si trae `schema` es ficha; si no y hay `fotos[].archivo` es manifiesto; cualquier otra cosa se rechaza sin cambiar el estado.
2. **Manifiesto y cobertura**: selector con las fotos agrupadas por zona y tabla de cobertura; si el manifiesto declara `zonas_esperadas`, marca las zonas sin fotos («Falta (sin fotos)»), sin bloquear. Al elegir una foto del manifiesto se muestra el archivo esperado y, si la ficha tiene registro para ella, se aplican encuadre y puntos.
3. **Encuadre del render**: preset del vano (`juego_general` General, `juego_motor` Motor, `juego_bajos` Bajos, `juego_perfil` Perfil, `juego_marcha` Motor en marcha) o `comparacion` con cámara propia en grados/metros (`yawDeg`, `pitchDeg`, `distance`, `fovYDeg`, `target`, `shiftX`, `shiftY`). Aspecto del marco y encaje:
   - `encaje` (marco completo): la foto y el render caben enteros, con bandas si el aspecto no coincide;
   - `recorte`: se cubre el marco entero y se recortan los bordes.
4. **Vista**: superposición (opacidad ajustable o cortinilla vertical móvil) o lado a lado; la foto y el render comparten marco y aspecto.
5. **Puntos de control**: rellena a mano `id`, `label` y `render [u,v]`, `photo [u,v]` en [0,1]², o usa «Capturar clic en render»/«Capturar clic en foto» y haz clic en el marco (normalizado al marco del render y al rectángulo dibujado real de la imagen, que depende de encaje/recorte). Tabla con error por punto, editar y eliminar. El resumen muestra número de puntos, error medio, error máximo y peor id, con el aviso de que es informativo.
6. **Exportar**: «Preparar y copiar JSON» o «Preparar y descargar comparacion.local.json». Antes de exportar se normaliza y valida la ficha (incluido el manifiesto cargado, si lo hay); si falla, se muestra el motivo en el estado de exportación y no se descarga nada.

Estados vacío, sin foto, sin manifiesto, JSON rechazado (con motivo), WebGL no disponible y exportación bloqueada tienen mensaje accesible (`role="status"`/`aria-live`).

### 27.4 Formatos locales

**Manifiesto privado** (`manifest.local.json`, en la carpeta privada de fotos):

```json
{
  "pack": "toyota-gt86-zn6",
  "fotos": [
    { "id": "opcional; si falta se usa archivo", "archivo": "mi-foto-frontal.jpg", "zona": "frontal", "encuadre": "opcional (texto descriptivo)", "descripcion": "opcional", "fecha": "opcional", "referencia_escala": "opcional" }
  ],
  "zonas_esperadas": ["frontal", "lateral", "bajos"]
}
```

- Campos obligatorios por foto: `archivo` y `zona`; se toleran campos extra; `id` explícito o `archivo` actúan como referencia única; `zonas_esperadas` es opcional (sin ella no se listan faltantes).
- Se rechazan claves de dominio en cualquier nivel (`buscarClaveDominio`: p. ej. `torque`, `measurement`, `source_id`, `safety_gate`…) y referencias de foto con `/`, `\`, `:`, NUL, `..`, punto inicial o espacios extremos.

**Ficha de comparación** (`garagetwin/local-comparison@0.1`, archivo descargado `comparacion.local.json`):

```json
{
  "schema": "garagetwin/local-comparison@0.1",
  "pack": "opcional",
  "fotos": [
    {
      "foto": "id o archivo del manifiesto",
      "encuadre": { "preset": "juego_motor", "aspect": 1.5, "encaje": "encaje" },
      "puntos": [
        { "id": "p1", "label": "Punto de control", "render": [0.5, 0.5], "photo": [0.52, 0.5] }
      ],
      "nota": "opcional"
    },
    {
      "foto": "otra-foto.jpg",
      "encuadre": {
        "preset": "comparacion",
        "camara": { "target": [1.3, 0.5, -0.1], "yawDeg": 26, "pitchDeg": 42, "distance": 2.4, "fovYDeg": 40, "shiftX": 0, "shiftY": 0 },
        "aspect": 1.3333333333333333,
        "encaje": "recorte"
      },
      "puntos": []
    }
  ],
  "notas": "opcional"
}
```

- `preset` es uno de los cinco presets de la escena GT86 o `"comparacion"`; con `"comparacion"` la `camara` es obligatoria (y prohibida con preset con nombre). Campos de cámara: `target` (3 números), `yawDeg`, `pitchDeg` (|valor| ≤ 89), `distance` > 0 obligatorios; `fovYDeg` opcional en (5°, 120°] (40° por defecto); `shiftX`/`shiftY` opcionales en ±3. `aspect` en [0.1, 20]; `encaje` ∈ {`encaje`, `recorte`}. Grados en la ficha; internamente se convierten a radianes con las funciones del visor (`resolverCamaraComparacion`).
- Puntos: validados y normalizados por `evaluarComparacion` (`id` no vacío; `label` ausente → por defecto `id`; `label` presente vacío o solo espacios, o no cadena → rechazo fail-closed `etiqueta_invalida:<id>`; coordenadas en [0,1]²). Si hay manifiesto cargado, `foto` debe referenciar una foto existente.
- `normalizarComparacion` es idempotente y fail-closed: rechaza esquema distinto, campos desconocidos, claves de dominio en cualquier nivel, fotos duplicadas o referencias inseguras. `serializarComparacion` produce JSON determinista con orden fijo de campos (schema, pack, fotos, notas; en cada registro foto, encuadre, puntos, nota), 2 espacios y `\n` final; `registrarComparacion` sustituye el registro de la misma foto o lo añade.

### 27.5 Render y degradación

- El render de la herramienta es el vano procedural del visor (`buildBay({known:true})`, 37 piezas; `createWebglRenderer` + `setEnvironment` + `draw` con estudio y luz de vano), dibujado en un canvas WebGL oculto y copiado a un canvas 2D visible; los marcadores y líneas de error son DOM/SVG.
- Es una utilidad de desarrollo: si el navegador no ofrece WebGL, muestra un mensaje explícito y no hay visor 2D alternativo en esta página (la app principal conserva su respaldo 2D; la regla de modo 2D siempre disponible aplica al visor de la app, no a esta utilidad). El encuadre es ilustrativo: no es una proyección calibrada ni una reconstrucción métrica.
- Rendimiento: la escena es la del visor (≤ 180 000 triángulos; 73 964 en el preset `juego_motor`); no se ha medido fps en GPU integrada.

### 27.6 Archivos y pruebas

- **Nuevos**: `src/compare-session.js` (lógica pura: manifiesto, cobertura, ficha, detección de JSON local, registro, serialización, resolución de cámara de comparación; `COMPARISON_SCHEMA`, `COMPARISON_ENCAJES`, `PRESET_COMPARACION`), `tools/compare.ts` (servidor local), `tools/compare-page/index.html`, `compare.css`, `compare.js`, `favicon.svg`, `test/fixtures/manifiesto-synthetic.json`, `test/fixtures/comparacion-synthetic.json` y `test/compare-session.test.ts` (22 pruebas; 23 tras GT-160).
- **GT-160 (2026-12-18):** `tools/compare.ts` añade `cache-control: no-store` a 403/405/404 (incluido el 404 de lectura fallida); `src/compare-points.js` rechaza `label` vacío o solo espacios; `tools/compare-page/favicon.svg` lleva comentario de autoría/licencia (`Obra propia interna; sin licencia pública elegida; no procede de terceros`) y se sirve igual; prueba nueva en `test/compare-session.test.ts` (23) y cobertura de `no-store` en todas las respuestas del servidor real.
- **Tocados**: `src/scene-spec.js` (export `buscarClaveDominio`), `src/index.js` (exports de compare-session, `createWebglRenderer`, `DEFAULT_FOV_Y`, `DEG`, `cameraEye`, `cameraFit`, `cameraViewProj`, `createCamera`), `demo/viewer-3d.bundle.js` (reconstruido) y `README.md` (esta sección). Los ficheros de `tools/compare-page/` y `tools/compare.ts` no entran en el bundle.
- **Pruebas**: `test/compare-session.test.ts` cubre manifiesto/cobertura, ficha válida e idempotente, rechazos (esquema, campos desconocidos, claves de dominio, fotos inseguras/duplicadas/desconocidas, preset desconocido, cámara obligatoria/prohibida/inválida, aspecto, encaje, puntos), detección de JSON local, registro, serialización determinista, cámara (presets = `gamePresetCamera`; cámara propia = `applyGameShift(createCamera(…))`), API y tokens privados en el bundle, página (scripts locales exactos, sin inline, sin red/storage/URLs externas, ids y labels coherentes), servidor puro (rutas, Host, redirecciones, cabeceras), servidor real (spawn con `--puerto 0`: redirección, recursos, HEAD, 404/traversal/privado, Host malo 403, POST/PUT 405) y CLI inválido (exit 2).
- **Medido (2026-12-18, GT-152):** `node --test "packages/viewer-3d/test/*.test.ts"` **187/187** (antes 165/165; +22); `npm test` **454/454**, exit 0; `npm run test:ui` **80/80**, exit 0; **tras GT-160:** visor **194/194**, `npm test` **462/462**, `npm run test:ui` **81/81**, `validate:packs` 0/0 (mismos hashes BRZ/GT86); `npm run validate:packs` exit 0, ambos packs VÁLIDOS con 0 errores / 0 avisos (BRZ `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`, GT86 `db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28`).
- **Prueba de humo en Chromium real (Playwright MCP, 2026-12-18)** con foto SVG sintética en memoria (800×500) y los fixtures: carga de foto (aspecto automático 1.6), manifiesto (3 fotos, 3 zonas, `bajos` como falta sin bloquear), ficha (2 registros; primero aplicado con 3 puntos, error medio 0.0133, peor `p1`), selección del registro lateral (cámara propia 26/42/2.4, aspecto 1.3333, recorte, 1 punto, error 0.0283), vista lado a lado, cortinilla, opacidad 35 %, captura por clic en render y foto (u/v normalizados), alta/edición/borrado de puntos, exportación por copia y descarga (`comparacion.local.json` con 2 registros), rechazos de JSON (sintaxis, no reconocido, esquema desconocido, clave de dominio), exportación sin referencia (bloqueada con mensaje), viewport 800×600 sin desbordamiento horizontal, orden de tabulación y foco visible (outline sólido 3 px), sin errores ni avisos de consola. Durante la prueba se corrigió un `TypeError` en la página (`aplicarRegistro` leía `enc.puntos` en lugar de `registro.puntos`).
- **No verificado:** fotos reales ni la carpeta privada real (el `manifest.local.json` real no se ha leído ni usado en pruebas; lo verificará Mavis), fps en GPU integrada y verificación independiente de QA.

### 27.7 Bundle y pendientes

- **Bundle:** `demo/viewer-3d.bundle.js` regenerado con `node packages/viewer-3d/tools/build-bundle.ts` tras añadir `compare-session.js`, los exports nuevos y los cambios de GT-160: SHA-256 **`f13246a453eea632068825ac65dd48bc2e0ebd33aab99f3f6b6f6e35d1a40d53`**, **680 940 caracteres / 682 742 bytes** en disco (antes de GT-160: `b12457d8…`, 676 278 caracteres / 678 054 bytes; parte 1, §26.9: `86bb5afc…`, 650 745 caracteres / 652 483 bytes). `test/boundary.test.ts` exige que el bundle coincida con el que genera el script.
- **Pendientes / límites:** la herramienta no mide ni calibra (puntos y error solo orientativos); no guarda historial ni escribe la ficha en disco (solo descarga del navegador); sin respaldo 2D propio; sin validación de licencia de las fotos (el manifiesto es del usuario y vive fuera del repo); la ficha exportada es local y no debe entrar en el repositorio.

> **Nota (2026-12-18, cierre GT-152):** `tools/compare-page/favicon.svg` es un SVG original propio de la herramienta local de desarrollo (uso interno; sin licencia pública elegida), igual que el resto de la geometría procedural de GarageTwin. Correcciones documentales tras la reauditoría QA de GT-152: §26.1 (15 claves en `FORBIDDEN_DOMAIN_KEYS`, no 16), §26.4 (47 builders; redacción de `construirVanoConEscena`) y §27.4 (`label` opcional en `evaluarComparacion`); los P3 de código se registran en GT-160.
>
> **Nota (2026-12-18, cierre GT-160):** P3 de código de F1 cerrados: (a) guarda «verificado»/«fiel» en licencia y etiquetas; (b) claves y textos de dominio en español (`FORBIDDEN_DOMAIN_KEYS` 27 claves, `FORBIDDEN_DOMAIN_TERMS` 17 patrones); (c) `canonicalJson` fail-closed con arrays dispersos; (d) `cache-control: no-store` en 403/405/404 del servidor de comparación; (e) llamada única a `construirEscena` compartida por `construirVanoConEscena`/`construirVanoConRespaldo`; (f) `zones[].lifted` y `zones[].hideBelowGround` consumidos por `construirEscena`; (g) `label` vacío rechazado por `evaluarComparacion` y `normalizarComparacion`; (h) **licencia registrada del favicon**: SVG original propio de GarageTwin (`tools/compare-page/favicon.svg`), obra propia interna, sin licencia pública elegida, no procede de terceros (comentario en el propio SVG y esta sección). `docs/3d-contrato-escena-presentacion.md` actualizado por Mavis el 2026-12-18 (27 claves + `FORBIDDEN_DOMAIN_TERMS`, consumo de `zones[].lifted`/`hideBelowGround` y cifras vigentes); **QA independiente PASS** (`docs/reviews/2026-12-18-reauditoria-gt160-p3-f1.md`, 21 807 bytes, SHA-256 `0d025aa3…b870076`; 0 P0/P1/P2, 2 P3 no bloqueantes: P3-01 documental corregido y P3-02 patrones amplios con riesgo de falso positivo futuro en F2, fail-closed, registrado en GT-161).

## 28. GT-153 · F2 · Asistente «Generar vehículo», plantilla multi-vehículo y herramienta local (ADR-0015 · 2026-12-18)

Contrato de referencia: `docs/3d-asistente-generar-vehiculo.md`. Cambios confinados a `packages/viewer-3d/` (no se tocaron `docs/`, `apps/desktop/`, `vehicle-packs/`, `tests/` raíz, `packages/sim-core/` ni `packages/pack-compiler/`).

### 28.1 Flujo, módulos y decisiones

- `src/canonical-hash.js`: SHA-256 puro en JS (`sha256Hex`, `utf8Bytes`, `hashCanonico` sobre `canonicalJson`), sin `node:crypto` en el bundle; contrastado con `node:crypto` y vectores conocidos en pruebas.
- `src/scenes/vehicle-template.js`: plantilla neutral (sin datos GT86/BRZ): `VEHICLE_TEMPLATE_ID = "plantilla-vehiculo-generica"` v`0.1`, 4 zonas cerradas (`carroceria`, `vano`, `bajos`, `ruedas`), materiales, ranuras deterministas (`anclaSlotPlantilla`), 3 presets (`plantilla_general`, `plantilla_planta`, `plantilla_perfil`), builders procedurales `plantillaCarroceria` (24 tris) y `plantillaPieza` (12 tris), presupuesto 60 000 triángulos; `buildersFieles` vacío.
- `src/vehicle-proposal.js`: `construirPropuestaVehiculo(entradas, opciones)` → `{ ok, reason, propuesta, checklist, checklistMarkdown }`; `checklistMarkdown(propuesta)` y `serializarPropuesta(propuesta)` (JSON 2 espacios + `\n`).
- Entradas: `{ vehiculo: { id, label }, plantilla?, manifiesto, fuentes[], medidas[], piezas[] }`. El manifiesto se normaliza con `normalizarManifiesto` (F1); fuentes `{ id, tipo: oficial|abierta|usuario, titulo, procedencia, licencia, uso: "interno", localizacion }`; medidas `{ id, label, zona, valor_mm > 0, fuente (id de fuentes), localizacion }`; piezas `{ id, label, zona, estado: presente|ausente|aproximada, evidencia?: { foto?, preset?, nota? } }`.
- Reglas fail-closed con motivo: campos obligatorios/desconocidos, ids duplicados, zona fuera de la plantilla (`zona_no_declarada:<zona>`), fuente inexistente, foto inexistente (por id o por archivo normalizado a id), preset desconocido, `valor_mm` no finito o ≤ 0. `presente` sin builder específico se proyecta como `aproximada` con nota «Estado declarado: presente; proyectada como aproximada (proyección genérica de plantilla, sin builder específico).»; `ausente` no se proyecta; checklist y Markdown usan las piezas efectivas.

### 28.2 Esquema de salida y checklist

- `garagetwin/vehicle-proposal@0.1`: `{ schema, vehiculo, etiqueta: "generado asistido — ilustrativo", revision: { estado: "propuesta", requiere_revision_humana: true, revisado_por: null, decision: null, avisos[] }, escena, plantilla: { id, version }, fotos[], fuentes[], medidas[], piezas[], fidelidad, hashes }`.
- `escena`: `garagetwin/scene-presentation@0.1` validada con `validateSceneSpec` y construida con `construirEscena` (partes `plantilla_base` + `pieza_<NN>_<slug>`, anclas `slot_<zona>_<n>`; `notice` y `license` con la etiqueta e «ilustrativa»; `triangle_budget` 60 000).
- `hashes` (JSON canónico + SHA-256 puro): `entradas` = entradas normalizadas declaradas, `escena` = `hashCanonico(escena)`, `propuesta` = hash de la propuesta sin el bloque `hashes`.
- `fidelidad`: `{ zonas: [{ zona, label, piezas: [{ id, label, estado, evidencia: { foto, preset, nota } }], cobertura_fotos: { con_foto, fotos[] }, totales }], totales, cobertura_fotos: { zonas_con_foto, zonas_sin_foto, total_fotos } }`. `revision.avisos` deterministas: proyección genérica, cobertura incompleta, ausencia de fuentes/medidas y revisión humana pendiente. La falta de fotos no bloquea.
- Checklist `garagetwin/fidelity-checklist@0.1` (objeto y Markdown): encabezado con etiqueta y aviso de propuesta; por zona tabla `| Pieza | Id | Estado | Evidencia (foto · preset · nota) |`; totales y cobertura; escapes `\|` y saltos de línea normalizados a espacio.

### 28.3 Privacidad, dominio y licencias

- Datos personales prohibidos en cualquier nivel (`vin`, `matricula`, `plate`, `direccion`, `telefono`, `email`, propietario, EXIF/GPS/coordenadas y prefijos) → `dato_personal_prohibido:<ruta>`.
- Rutas privadas en cualquier texto → `ruta_privada_prohibida:<ruta>`: barra invertida, letra de unidad, ruta absoluta Unix, dos o más segmentos, segmentos de ruta relativa explícitos `./` o `../` (aunque tengan un solo separador), o segmento/token `privado` / `fotos-vano` (construidos por concatenación para no incrustar el nombre en el bundle). La salida solo lleva metadatos normalizados (ids de foto del manifiesto, sin rutas ni binarios). Fixtures y pruebas son sintéticos; sin fotos reales.
- Dominio: guarda de auto-atribución (`verificad*`, `fiel*`, `aprobad*`, `validado/validada`, `revisado por QA/calidad/verificador/auditoría/seguridad`, `QA aprobó/validó/revisó`) → `etiqueta_prohibida:<ruta>`; vocabulario de `FORBIDDEN_DOMAIN_TERMS` → `termino_dominio_prohibido:<ruta>`; la escena pasa `validateSceneSpec`. Listas de F1/GT-160 intactas (27 claves, 17 patrones); F2 no colisiona con ellas, por lo que GT-161 no requirió cambios.
- Licencias: `VEHICLE_TEMPLATE_LICENSE` declara geometría procedural original e ilustrativa de GarageTwin, sin terceros, uso interno y sin licencia pública elegida; `tools/generate-page/favicon.svg` es obra propia con comentario de autoría/licencia (uso interno, sin licencia pública elegida, no procede de terceros).

### 28.4 Herramienta local (`tools/generate.ts` + `tools/generate-page/`)

- `node packages/viewer-3d/tools/generate.ts [--puerto 4176]` (`GT_GENERATE_PORT`), solo `127.0.0.1`, sin escrituras en disco. Sirve `/generate/{index.html,generate.js,generate.css,favicon.svg}` y `/demo/viewer-3d.bundle.js`; `/`, `/generate`, `/generate/` redirigen a `/generate/index.html`; Host, Origin y Sec-Fetch-Site validados (403 a Host ajeno, `Origin` ajeno o `null`, y `Sec-Fetch-Site` distinto de `same-origin`/`none`; sin `Origin` y con `Sec-Fetch-Site` ausente/`same-origin`/`none` pasa), solo GET/HEAD, lista blanca estricta (404 a todo lo demás, traversal, `src/`, `test/`, privado), CSP sin inline (`connect-src 'none'`), `x-frame-options: DENY`, `x-content-type-options: nosniff`, `referrer-policy: no-referrer` y `cache-control: no-store` en todas las respuestas.
- Página: carga de ficheros JSON locales (vehículo, manifiesto, fuentes, medidas y piezas) y edición manual de filas (manifiesto, fuentes, medidas, piezas, vehículo) en memoria; no hay área para pegar JSON de entrada; botón «Generar propuesta»; checklist por zona, cobertura, avisos y estados vacío/error; exportación por descarga (`propuesta-vehiculo.json`, `checklist-fidelidad.md`) o copia. Sin `fetch`/`XMLHttpRequest`/almacenamiento/`innerHTML`; teclado y foco visible; `role="status" aria-live="polite"`.

### 28.5 Archivos, pruebas, medidas y bundle

- **Nuevos**: `src/canonical-hash.js`, `src/vehicle-proposal.js`, `src/scenes/vehicle-template.js`, `tools/generate.ts`, `tools/generate-page/{index.html,generate.js,generate.css,favicon.svg}`, `test/fixtures/propuesta-entradas-synthetic.json`, `test/vehicle-proposal.test.ts` (17 pruebas).
- **Tocados**: `src/index.js` (exports de F2), `test/boundary.test.ts` (+1 prueba de API/frontera en el bundle), `demo/viewer-3d.bundle.js` (reconstruido) y `README.md` (esta sección).
- **Pruebas**: `test/vehicle-proposal.test.ts` cubre hash canónico, esquema/etiqueta/revisión, determinismo entre procesos y huellas, fail-closed (entradas, manifiesto, zonas, fuentes, medidas, piezas, evidencia), privacidad (claves y rutas), dominio y listas intactas, checklist JSON/Markdown, entradas mínimas, plantilla multi-vehículo con vehículo sintético distinto, API de F2 en el bundle sin fixture, página (scripts locales, sin red/storage/innerHTML, ids/labels), servidor puro (rutas, Host, cabeceras) y servidor real (`--puerto 0`: redirecciones, recursos, HEAD, 404/traversal/privado, Host 403, POST/PUT/DELETE 405, `no-store` en todo) y CLI inválido (exit 2).
- **Medido (2026-12-18):** visor **212/212**; `npm test` **480/480**, exit 0; `npm run test:ui` **81/81**, exit 0; `npm run validate:packs` exit 0, ambos packs VÁLIDOS con 0 errores / 0 avisos (BRZ `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`, GT86 `db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28`); hashes agregados de los 87 estados GT86 sin cambios (cubiertos por `scene-presentation.test.ts`); `preview-out` intacto (182 PNG, 45 595 979 bytes, mtime máx. 2026-12-18T19:50:18.8171214Z). Fixture sintético: `entradas b6fa72b903022e4f7818eea51a22196bfe2ba5792df745aa508d91e6129c42f1`, `escena a18a8ef39cb9780a49eae89263e1c1b3a0974fe74a3422294f529ec5382ace0e`, `propuesta 346a225e578bdc68c142c56186f382a45c7b595d14c1bd2db535830c3b6f3c91`.
- **Bundle:** `demo/viewer-3d.bundle.js` (regenerado con `build-bundle.ts`): SHA-256 **`323cd921918a3baa9483177ef000467f9b21ddc2266f44732616433383b7b42e`**, **740 240 bytes / 738 260 caracteres** (regenerado el 2026-12-19 tras cerrar la re-auditoría GT-153; antes `8c5af442…a6428c`, 738 787 bytes).
- **No verificado:** humo en navegador real de la página de generación (pendiente de verificación de Mavis), fps en GPU integrada y verificación independiente de QA.

> **Nota (2026-12-19, cierre de hallazgos de la re-auditoría GT-153):** P2-01 cerrado con validación de `Origin` y `Sec-Fetch-Site` en `tools/generate.ts` y `tools/compare.ts` (403 con `cache-control: no-store` y cabeceras de seguridad a `Origin` ajeno o `null` y a `Sec-Fetch-Site` distinto de `same-origin`/`none`; sin `Origin` y con `same-origin`/`none`/ausente pasa). P3-01: rechazo de `./` y `../` en texto libre. P3-02: `checklistMarkdown` y `serializarPropuesta` revalidan `etiqueta` y `revision.estado === "propuesta"`, y el Markdown escapa backticks en ids y zonas. P3-03: §28.4 ajustada a la página real (carga por fichero JSON y filas manuales; sin área para pegar JSON). P3-04: guarda de auto-atribución ampliada (`aprobad*`, `validado/validada`, `revisado por QA/calidad/verificador/auditoría/seguridad`, `QA aprobó/validó/revisó`). Suites: visor **212/212** (aserciones nuevas dentro de `test/vehicle-proposal.test.ts` y `test/compare-session.test.ts` con servidor real); packs BRZ `37ce3352…2190` y GT86 `db9c7a3a…4a28` con 0 errores / 0 avisos; 87 estados GT86 sin cambios (`scene-presentation.test.ts` en verde); `preview-out` intacto (182 ficheros, 45 595 979 bytes, mtime máx. 2026-12-18T19:50:18.817Z).
>
> **Nota (2026-12-18, cierre F2/GT-153):** cierre documental pendiente por Mavis en `docs/` (`docs/3d-asistente-generar-vehiculo.md` como contrato vigente, GT-153 en `docs/08-backlog-mvp.md`, ADR-0015 §6 y `docs/04-hoja-de-ruta.md`). Decisiones de diseño registradas: nombres de módulos/exports; SHA-256 puro propio sobre `canonicalJson`; plantilla neutral con builders genéricos y `buildersFieles` vacío (piezas `presente` → `aproximada`); checklist por zona en JSON y Markdown; GT-161 sin cambios en las listas de F1/GT-160.

## 29. GT-162 · Pulido de fidelidad visual del vano 3D GT86 (2026-12-19)

Pulido de presentación tras F0/GT-151, F1/GT-152 y F2/GT-153, ejecutado por `workshop-ux-3d` (2026-12-19, 00:29–00:56 CET) solo en `packages/viewer-3d/` y verificado por QA independiente (PASS). Referencia de presentación: fotos privadas de la unidad (solo lectura, nunca copiadas al repositorio; sin valores de seguridad derivados de fotos).

### 29.1 Cambios

- **Sombreado y materiales (`src/light-rig.js`):** `SURFACE_DETAIL` afinado (8 entradas; `shadePbr` y `pbrGlsl` leen la misma tabla; módulo puro, solo importa `math3d.js`). Ajuste de presentación sin datos del vehículo.
- **Geometría procedural (`src/bay.js`):** colector de admisión ancho en Z con tapa transversal, resalte, nervios y 4 conductos gruesos; conducto corrugado hasta la caja de aire con bridas; caja de aire con tapa, domo, 3 nervios, clips y collar; resonador alargado y conducto; caja de fusibles sin etiqueta; batería con etiqueta genérica; depósito de refrigerante con tapón amarillo estriado; mangueras de vacío y de refrigerante; barra de torretas con abrazadera central al cowl. Sin logos ni textos de marca (solo geometría y colores de presentación).
- **Encuadre Motor (`src/scenes/gt86-bay.js`; comentario en `src/game-camera.js`):** preset `juego_motor` con `distance` 3,2 → 2,8 m y `shiftX`/`shiftY` (0,39; 0,17) → (0,44; 0,14); yaw 26° y pitch 43° intactos; `GAME_CAMERA_LIMITS.juego_motor` sin cambios (1,95–4,6 m; pitch 27°–68°; `yawSpan` 55°). Vano en pantalla 381×368 → 438×423 px a 1280×720 (caja [664–1102, 125–548]); llave del paso 9 visible (81/82 en la sonda). General, Perfil, Bajos y Marcha sin cambios.
- **Pruebas:** `test/scene-presentation.test.ts` (hashes agregados GT-162; textos corregidos para no citar la «línea base previa a F1»), `test/game-camera.test.ts` y `test/vehicle-proposal.test.ts` (constante de hash canónico de la spec actualizada por el nuevo encuadre Motor). Sin cambios de aserciones de presupuesto, `maxParts = 50` ni fallback.

### 29.2 Medidas e integridad (2026-12-19)

- **Suites:** visor **212/212**; `npm test` **480/480**; `npm run test:ui` **81/81** (app no tocada; no re-ejecutado en esta pasada); `validate:packs` 0/0 (BRZ `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`, GT86 `db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28`).
- **Bundle:** `demo/viewer-3d.bundle.js` SHA-256 **`0c6845febf956e0a03edee29abad5449f6117070ac44fb354b7aa106a68a9a8b`**, **742 180 bytes** (antes `323cd921…b7b42e`, 740 240 bytes).
- **87 estados GT86:** hashes agregados de presentación `6c597059ecc1f89b50a9b74e31627b154d4410e76d95149e0018298774d7ac23` y de geometría `47141117bcef0bfcf4c2f8d10b89bcf58ccb2d1e80f97d1120d20c0878d77d89`; máximo 83 856 triángulos (antes 81 708; margen 96 144 sobre 180 000) y 50 piezas; estado inicial 37 piezas / 76 112 triángulos (antes 73 964).
- **`preview-out/`:** regenerado; 182 PNG (0 no PNG), **46 897 853 bytes**, mtime máximo 2026-12-18T23:52:51.854Z; 140 PNG cambiados y 42 sin cambios (vistas base `gt86-*` ×5 y 7 copias en `final/`); `final/` 39/39 sincronizado byte a byte.
- **Verificación de Mavis en navegador real:** app en `http://127.0.0.1:4173` con el bundle nuevo: `estado=ready`, «Modelo fiel: 65 mallas, 1152374 triángulos.», canvas 1280×720, pill «Sin empezar», consola 0 errores / 0 avisos; render `preview-out/final/juego-motor.png` revisado (sin logos ni textos de marca). Sin capturas ni fotos privadas en el workspace.
- **QA independiente:** PASS (`docs/reviews/2026-12-19-reauditoria-gt162-pulido-vano.md`, 10 166 bytes, SHA-256 `20fe95544b49dc3662887d78a7e1e3fcd0e7c4f4192e140e27133abb48df1215`, 47 líneas): 0 P0/P1/P2; 4 P3 no bloqueantes: P3-01 (textos de pruebas) y P3-04 (rutas de ejemplo con usuario real en `test/vehicle-proposal.test.ts` y `test/compare-session.test.ts` → segmento neutro `usuario`; nombre de usuario real ausente de `packages/viewer-3d/test/`) corregidos en la misma pasada sin ticket; P3-02 (cifras documentales) y P3-03 (trazabilidad) cubiertos con esta sección y el cierre en `docs/`. Suite del visor 212/212 tras la corrección; bundle sin cambios.
- **No verificado:** fps en GPU integrada, fidelidad subjetiva frente a fotos privadas, Firefox/WebKit/macOS.

> **Nota de cifras superadas (GT-162):** las cifras de §19.2 (preset Motor a 3,2 m, shift 0,39/0,17), §24.4 (Motor 3,2 m), §26.7/§26.8 (hashes `5aed0e0e…85fc1` / `129e3efa…aa9f7`, máx. 81 708 tris) y §28.5 (`preview-out` 45 595 979 B, bundle `323cd921…`, 87 estados sin cambios) son históricas; las vigentes son las de esta sección.

## 30. GT-164 · Ventilador del radiador en la escena procedural GT86 (2026-12-19)

Cierre de la brecha B-01 del catálogo de piezas 3D (`docs/3d-catalogo-piezas-gt86.md` §3 y §6), ejecutado por `workshop-ux-3d` solo en `packages/viewer-3d/`. Pieza ilustrativa de presentación: geometría procedural propia, sin aportar datos de dominio, pares ni cotas del pack y sin logos ni textos de marca.

### 30.1 Cambios

- **Geometría procedural (`src/bay.js`):** nueva paleta `C.fan = [0.075, 0.08, 0.09]` y material `MAT.fan` (metallic 0.08, roughness 0.62, superficie plástico); constante `FAN = { x: 1.619, y: 0.601, z: -0.245, halfW: 0.072, halfH: 0.066, border: 0.009, depth: 0.038, blades: 7 }` y `buildRadiatorFan()` (2 084 triángulos): marco/carcasa de 4 travesaños achaflanados (x 1.600–1.638, y 0.535–0.667, z −0.317–−0.173), aro circular por revolución en eje x (R 0.045–0.060; x 1.597–1.629; 36 segmentos; encajado 3 mm en el marco), buje/motor por revolución en acero oscuro (x 1.560–1.621; radios 0.014–0.020), toro de acero de junta (x 1.583), 7 palas con torsión (loft de 5 estaciones hexagonales; r 0.014–0.044; espesor 0.0018; paso 0.62→0.40 rad; x 1.605–1.612), 4 tirantes `addBeam` en los huecos entre palas (ángulos 0.7, 2.49, 4.29 y 6.08 rad; r 0.014–0.054; x 1.600) y 4 fijaciones de acero en las esquinas del marco (cara al motor). Builder `radiatorFan` registrado en `BAY_SCENE_BUILDERS` tras `radiator` y llamado también en `buildBayLegado` (paridad del respaldo fail-closed comprobada por prueba). Sin animación asociada (pieza estática).
- **Escena (`src/scenes/gt86-bay.js`):** pieza `bay_ventilador` (label «Ventilador del radiador (ilustrativo)», zona `vano`, `anchor: null`, `builder: "radiatorFan"`, material `fanShroud`, flags `["hide_below_ground"]`, `pickId: null`) entre `bay_radiador` y `bay_soporte_frontal`. Escena viva: **57 piezas, 48 builders**, 5 zonas, 7 anclas y 5 presets (antes 56 piezas y 47 builders). AABB en el vano: x 1.560–1.638, y 0.535–0.667, z −0.317–−0.173.
- **Colocación:** el filtro de aceite (`bay_filtro_aceite`, x 1.548–1.668, y 0.403–0.519, z −0.237–−0.123) y su unión ocupan el centro-bajo tras el radiador, y el resonador, la caja de aire y las mangueras cierran el resto; la única banda libre sin intersecciones es la superior izquierda del radiador (y 0.535–0.667, z −0.317–−0.173). El ventilador (marco 14,4×13,2 cm; aro Ø12 cm) se coloca ahí: 0 contactos triángulo-triángulo con el resto de piezas en los estados `initial`, `filterTightened`, `presentedNew` y `allVisible`; en el preset Motor el filtro conserva sus 658 triángulos visibles con 0 tapados por el ventilador y el ancla del filtro `[1.6, 0.46, -0.18]` sigue impactando `bay_filtro_aceite`.
- **Pruebas:** `test/scene-presentation.test.ts` con hashes agregados GT-164 de los 87 estados (presentación `5c7cc06f42a29de010f51348e0aa83e9f6905173dffb388bb479b796527766f9`, geometría `65c83355d41ba52dd2c1138fb8b6b0c8aa0fdd388a3f3772a60f49a964077c3b`), `maxParts` 50 → **51** y nueva prueba enfocada «GT-164: ventilador del radiador (bay_ventilador) presente, detrás del radiador, sin marcas y dentro del vano» (spec y builder registrado, orden tras el radiador, `pickId null`, `hideBelowGround`, 1 500–4 000 triángulos, AABB por detrás del radiador y delante de la tapa de distribución, por encima del filtro y del resonador, dentro del vano y la semianchura, vértices en el vano, sin marcas). `test/vehicle-proposal.test.ts`: `GT86_SCENE_HASH_BASE` `74678a98…c198` → **`7d1967342a678fd88929637482f69bba8ad352f34e45a38de2c5eba2ab62186b`**. Sin debilitar aserciones de presupuesto (180 000), fallback fail-closed, privacidad ni `maxParts` (solo el 50 → 51 que exige la pieza nueva).

### 30.2 Medidas e integridad (2026-12-19)

- **Suites:** visor **213/213** (antes 212; prueba nueva en verde); `npm test` **481/481**, exit 0 (antes 480); `npm run validate:packs` exit 0, ambos packs VÁLIDOS con 0 errores / 0 avisos (BRZ `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`, GT86 `db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28`). `npm run test:ui` no re-ejecutado (app no tocada).
- **87 estados GT86:** máximo **85 940** triángulos (antes 83 856; margen 94 060 sobre 180 000) y **51** piezas; estado inicial 38 piezas / 78 196 triángulos (antes 37 / 76 112); ventilador 2 084 triángulos.
- **Bundle:** `demo/viewer-3d.bundle.js` regenerado con `build-bundle.ts`: SHA-256 **`ff5a6162fe658e0ffd11f83edb0113f36caf5b2e738cf241bdef730b74067afe`**, **747 986 bytes** (antes `0c6845fe…`, 742 180 bytes).
- **`preview-out/`:** regenerado con la pasada completa canónica (§24.4: raíz `--taller --juego --piezas --fiel` y por carpeta `--solo=base` / `--solo=<carpeta>`); 182 PNG (0 no PNG), **46 961 710 bytes**, mtime máximo 2026-12-19T00:38:36.975Z; **56 PNG cambiados, 126 sin cambios, 0 nuevos, 0 retirados** (`final/` 39/39 sincronizado byte a byte). Por carpeta: raíz 61 (17 905 583 B), `taller/` 17 (2 334 911 B, 0 cambiados), `juego/` 22 (6 473 697 B, 9 cambiados), `piezas/` 31 (8 353 252 B, 13 cambiados), `fiel/` 12 (1 741 907 B, 1 cambiado: `fiel-motor.png` y copias en `final/`), `final/` 39 (10 152 360 B, 10 cambiados). Cambian las vistas con vano/capó abierto (juego-motor*, paso 9, pasos 11/22, juego-motor-frontal, piezas del vano afectadas, fiel-motor); las vistas base `gt86-*`, taller y piezas sin vano visible no cambian.
- **Revisión visual (rasterizador `preview.ts`, no navegador):** en primer plano el conjunto se lee como marco rectangular con aro circular, buje, palas, tirantes y fijaciones de acero tras el radiador (revisión con cámara temporal en `%TEMP%` no conservada; `tools/preview.ts` quedó sin cambios, SHA-256 `cee4c5a69c89d635bbc56d5bd64bfdb906fb5583ab63359c033e40be402a7183`); en el preset Motor (`juego-motor.png`) ocupa ~50 px de ancho y se lee como módulo oscuro pequeño tras el radiador, sin tapar el tapón de llenado ni el filtro.
- **No verificado:** fps en GPU integrada, fidelidad subjetiva frente a fotos privadas, navegador real (Chrome/Firefox/WebKit) y verificación independiente de QA. La pieza es estática (sin animación ni giro simulado).

> **Nota de cifras superadas (GT-164):** las cifras de §29.1/§29.2 y §28.5 (56 piezas / 47 builders, `maxParts = 50`, hashes `6c597059…ac23` / `47141117…7d89`, máx. 83 856 tris y 50 piezas, estado inicial 37 piezas / 76 112 tris, bundle `0c6845fe…` de 742 180 bytes, `preview-out` 46 897 853 B con 140 cambiados, `GT86_SCENE_HASH_BASE` `74678a98…c198`; `npm test` 480/480 y visor 212/212) son históricas; las vigentes son las de esta sección.

## 31. GT-165 · Despiece del builder `accessories` en 10 builders por pieza (2026-12-19)

Refactor de estructura interna sin cambio visual, ejecutado por `workshop-ux-3d` solo en `packages/viewer-3d/`. Las 10 piezas de la zona `vano` que compartían el builder `accessories` (`accessoriesPart` → `buildAccessories()` memoizado y búsqueda por id en `src/bay.js`) pasan a tener un builder propio registrado en `BAY_SCENE_BUILDERS`. La escena viva sigue con **57 piezas** y pasa de **48 builders a 57 builders** (uno por pieza; desaparece el builder genérico `accessories`). Mismo orden de piezas, mismos ids, etiquetas, zonas, materiales, flags, `pickId` y geometría (vértices, normales, colores, caja y triángulos); sin piezas nuevas ni cambios de colocación.

### 31.1 Cambios

- **Geometría procedural (`src/bay.js`):** se elimina `buildAccessories()` (y el auxiliar `accessoriesPart`); cada bloque de geometría se conserva literalmente en su función propia, en el orden original y devolviendo `makePart`. El bloque de la batería se parte en batería y borne positivo (el borne reutiliza las mismas constantes `bx = 0,81`, `bz = 0,44` y `pz = bz − 0,065`). `buildBayLegado` llama a las 10 funciones en el mismo orden donde antes esparcía `...buildAccessories()` (paridad legacy↔escena: mismos objetos de pieza, mismo campo `builder` interno de geometría).

| Pieza (id) | Builder anterior | Builder nuevo (`BAY_SCENE_BUILDERS`) | Función (`src/bay.js`) |
|---|---|---|---|
| `bay_caja_aire` | `accessories` | `airbox` | `buildAirbox()` |
| `bay_resonador` | `accessories` | `resonator` | `buildResonator()` |
| `bay_bateria` | `accessories` | `battery` | `buildBattery()` |
| `bay_bateria_borne` | `accessories` | `batteryTerminal` | `buildBatteryTerminal()` |
| `bay_caja_fusibles` | `accessories` | `fuseBox` | `buildFuseBox()` |
| `bay_torretas` | `accessories` | `strutTowers` | `buildStrutTowers()` |
| `bay_deposito` | `accessories` | `coolantReservoir` | `buildCoolantReservoir()` |
| `bay_mangueras` | `accessories` | `radiatorHoses` | `buildRadiatorHoses()` |
| `bay_abrazaderas` | `accessories` | `hoseClamps` | `buildHoseClamps()` |
| `bay_motor_accesorios` | `accessories` | `alternator` | `buildAlternator()` |

- **Escena (`src/scenes/gt86-bay.js`):** solo cambia el campo `builder` de esas 10 piezas, en su misma posición (entre `exhaustDetails` y `strutBar` en el registro); ids, etiquetas, zonas, anclas, materiales, flags y orden intactos. 57 piezas / 57 builders.
- **Pruebas:** `test/scene-presentation.test.ts` añade la prueba enfocada «GT-165: las 10 piezas del vano antes compartidas tienen builder propio y desaparece el builder genérico accessories» (las 10 piezas declaran y registran su builder, 10 builders distintos, `accessories` ausente del registro y de la spec, cada builder produce la pieza con su id, 57 builders / 57 piezas). `test/vehicle-proposal.test.ts`: `GT86_SCENE_HASH_BASE` `7d196734…2186b` → **`b8cf30f6552ddc926891f414ca89d6006dffb56c7dcbbc509a0409edb3bb9b14`**. Sin cambios en el resto de pruebas ni en las aserciones de presupuesto (180 000), fallback fail-closed, privacidad o `maxParts` (51).

### 31.2 Paridad de hashes

- **Presentación agregada (87 estados):** `5c7cc06f42a29de010f51348e0aa83e9f6905173dffb388bb479b796527766f9` — **sin cambios** (`hashParts` no incluye el nombre del builder; los campos de presentación de la pieza no cambian).
- **Geometría agregada (87 estados):** `65c83355d41ba52dd2c1138fb8b6b0c8aa0fdd388a3f3772a60f49a964077c3b` — **sin cambios** (idéntica bit a bit en posiciones, normales, colores, mats, AO, caja y triángulos).
- **`GT86_SCENE_HASH_BASE` (JSON canónico de la spec):** `7d1967342a678fd88929637482f69bba8ad352f34e45a38de2c5eba2ab62186b` → **`b8cf30f6552ddc926891f414ca89d6006dffb56c7dcbbc509a0409edb3bb9b14`** (el JSON canónico incluye el campo `builder` de cada pieza).
- **Presupuesto:** máximo **85 940** triángulos y **51** piezas (sin cambios).

### 31.3 Suites, bundle y preview (2026-12-19)

- **Suites:** visor **214/214** (antes 213; prueba nueva en verde); `npm test` **482/482**, exit 0 (antes 481); `npm run validate:packs` exit 0, ambos packs VÁLIDOS con 0 errores / 0 avisos (BRZ `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`, GT86 `db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28`). `npm run test:ui` no re-ejecutado (app no tocada).
- **Bundle:** `demo/viewer-3d.bundle.js` regenerado con `build-bundle.ts`: SHA-256 **`d8bde0887ea5cb540d48efba56443ae584385bd6b4a6b9d2de07416888be0e47`**, **747 997 bytes** (antes `ff5a6162…7afe`, 747 986 bytes).
- **`preview-out/`:** **no regenerado** (el cambio es interno y visualmente nulo). Instantánea SHA-256 antes y después: 182/182 PNG **idénticos byte a byte**, 46 961 710 bytes, agregado `21f81a4d8e37970e72f67175df44a100cee641fa45a1647febd85fbfca12fa16` estable.
- **No verificado:** fps en GPU integrada (no tocado), navegador real y verificación independiente de QA.

## 32. GT-166 · Pasada de fidelidad visual de las 10 piezas del vano GT86 y corrección P2-01/P3-01 (2026-12-19)

Pasada de fidelidad de presentación sobre las 10 piezas del vano que desde GT-165 tienen builder propio (`bay_caja_aire`, `bay_resonador`, `bay_bateria`, `bay_bateria_borne`, `bay_caja_fusibles`, `bay_torretas`, `bay_deposito`, `bay_mangueras`, `bay_abrazaderas`, `bay_motor_accesorios`), ejecutada por `workshop-ux-3d` solo en `packages/viewer-3d/` (`src/bay.js`, pruebas, bundle, `preview-out/**` y este README). Referencias de presentación: `docs/3d-auditoria-vano-fotos-gt86.md`, `docs/3d-referencias-piezas-gt86.md` y `docs/3d-catalogo-piezas-gt86.md` (solo lectura); sin fotos privadas, sin datos técnicos nuevos, sin cambios en pack/procedimiento, sin textos ni logotipos de marca (etiquetas genéricas lisas y barras de tinta).

**Corrección P2-01/P3-01 (mismo 2026-12-19):** tras la reauditoría independiente (`docs/reviews/2026-12-19-reauditoria-gt166-fidelidad-accesorios.md`, PASS con observaciones: 1 P2 no bloqueante y 3 P3) se corrigen dos geometrías y la documentación: el clip exterior delantero de la caja de aire se retira a x 1,55 para no cruzar la junta lateral de goma y la cuna del resonador se recoloca delante de la polea del cigüeñal y se eleva 11 mm; no se toca la especificación (`src/scenes/gt86-bay.js`), ni el pack, ni `apps/desktop/`, ni `docs/`.

### 32.1 Cambios por pieza (`src/bay.js`)

- **Materiales (`MAT`):** tres entradas nuevas de presentación: `batteryCase` (plástico negro satinado de caja de batería), `labelInk` (tinta oscura de etiqueta genérica) y `zinc` (bandas y cierres de zinc). `src/scenes/gt86-bay.js` **no se toca**: ids, etiquetas, zonas, anclas, flags, `pickId`, materiales de escena y orden quedan intactos.
- **Caja de aire (`buildAirbox`):** 828 → **2 072** tris. Bisagras traseras (2 orejetas y pasador), 4 clips de alambre perimetrales (bracket, pestaña y alambre en zinc; 2 por lado largo; el exterior delantero en x 1,55 —25 mm atrás respecto a 1,575— para librar la junta lateral de goma, que a x ≈ 1,59 llega a z ≈ −0,553; los otros tres siguen en x 1,445/1,575), collar de salida escalonado con labio y garganta (revolve en z). Cuerpo, tapa, domo, nervios y soporte iguales; AABB x 1,400–1,615, y 0,312–0,703, z −0,562–−0,319 (misma huella, sin invadir el ventilador).
- **Resonador (`buildResonator`):** 1 096 → **2 576** tris. Caja retirada 4 mm del radiador (x ≤ 1,658 frente al núcleo en 1,659), 4 nervios laterales por lado, placa genérica en la tapa, boca frontal circular con labio y garganta oscura, cuna con brida y 2 tornillos en x 1,524–1,645 (delante de la polea del cigüeñal, que llega a x ≈ 1,522), y 0,325–0,341 (11 mm elevada: cara inferior por encima del nervio del piso en y 0,320 y del techo del piso con tornillos en y 0,323; AABB del resonador y 0,325–0,5185), orejeta lateral con tornillo y abrazadera superior con 2 tornillos; conducto corrugado igual.
- **Batería (`buildBattery`):** 2 172 → **2 508** tris. Caja `batteryCase` y tapa `battery`, banda de etiqueta clara en la cubierta (fuera del labio central), etiqueta lateral en la cara +z (la cara +x queda contra el soporte del motor), barras de tinta y recuadro amarillo con barra (sin texto), ranura en los 6 tapones de celda, 2 tacos de goma en la tapa y varillas en J hasta la bandeja con pie hacia dentro; bornes, cable negativo y brida conservados.
- **Borne positivo (`buildBatteryTerminal`):** 900 → **1 772** tris. Tapa roja aislante con falda y cúpula, 2 orejetas de bisagra con pasador de acero, lengüeta lateral, pasacables de goma, brida de mazo y cable suavizado (20 muestras, 10 segmentos); abrazadera, plomo, tornillo y tubo corrugado conservados. AABB y 0,551–0,722 (la cúpula sube la cota; sigue junto a la batería).
- **Caja de fusibles (`buildFuseBox`):** 396 → **1 140** tris. Faldón perimetral de tapa, placa gris con 2 barras de tinta, 4 cierres laterales, 4 tornillos de esquina, segunda pata al piso con 2 tornillos de base y 3 pasamazos de goma (sin texto).
- **Torretas (`buildStrutTowers`):** 5 840 → **6 784** tris. Cordón perimetral de base (anillo 0,094–0,100 en y 0,3225) y 2 nervios verticales en la cara delantera por torreta, con espárragos algo mayores (radio 0,0085, arandela 0,013, espárrago 0,013; tope y 0,740). Se descartaron un anillo 360° y 4 cartelas diagonales porque solapaban los soportes del motor (los contactos torretas↔motor vuelven al nivel previo, 238 pares). AABB x 0,880–1,080, y 0,310–0,740, z −0,725–0,725.
- **Depósito de refrigerante (`buildCoolantReservoir`):** 1 732 → **2 440** tris. Tapón grande estriado (12 estrías, 48 segmentos, perfil de 10 puntos), vaso por loft de sección redondeada (6 anillos con tapas), tapa de vaso, 3 marcas de nivel, tapón pequeño estriado (12 estrías, 48 segmentos) y niple de retorno de plástico; cuello, soportes y tornillería iguales.
- **Manguitos (`buildRadiatorHoses`):** 1 916 → **3 552** tris. Radios con leve abocinamiento en los extremos (`radiiFor`) sin cambiar recorridos ni diámetro nominal; manguito superior (24 puntos/20 segmentos) e inferior (22/20), retorno (14/10), respiradero (10/10), vacío (22/14) y refrigerante (22/14).
- **Abrazaderas (`buildHoseClamps`):** 4 992 → **4 832** tris. Banda y orejetas en zinc, carcasa `steelMid`, tornillo sinfín tangencial con perfil (vástago, cabeza y punta; escala 1,3 en manguitos grandes) y ranura oscura en la cabeza (eje z en `clampX`, eje x en `clampZ`); mismas 8 posiciones y radios.
- **Alternador y accesorios (`buildAlternator`):** 1 896 → **2 916** tris. Segunda fila de aletas radiales girada 30° (se omite la que caía bajo el manguito de refrigerante), faja en aluminio oscuro (r 0,056–0,066; x 1,618–1,626), tapa trasera en aluminio claro (x 1,641–1,649; r 0,069) con 4 ranuras oscuras (x ≤ 1,650) y conector con 2 cavidades y lengüeta; cuerpo, polea, soportes, compresor y tornillería iguales. AABB x 1,120–1,653, y 0,368–0,675, z −0,522–0,520; 0 contactos con el radiador.
- **P3-02 de GT-164 (comentario obsoleto del ventilador):** corregido en `src/bay.js`; el comentario de colocación cita ahora las cotas reales (x 1,560–1,638, y 0,535–0,667, z −0,317–−0,173; núcleo del radiador desde x 1,659; filtro hasta x 1,668 en z −0,24…−0,12 con y ≤ 0,519; caja de aire z ≤ −0,319; caja del resonador z ≥ −0,045 con y ≤ 0,519 y su conducto corrugado por debajo).

### 32.2 Medidas, integridad y verificación (2026-12-19)

- **Presupuesto (sin cambios de recuento tras la corrección P2-01):** las 10 piezas suman 21 768 → **30 592** triángulos (+8 824; caja de aire 2 072, resonador 2 576, batería 2 508, borne 1 772, caja de fusibles 1 140, torretas 6 784, depósito 2 440, mangueras 3 552, abrazaderas 4 832, accesorios 2 916). Estado inicial 78 196 → **87 020** tris (38 piezas); `allVisible` **95 220** tris (53 piezas); estado cargado de prueba **93 852** tris con margen **86 148** sobre 180 000 (≥ 50 000 exigido); máximo en los 87 estados **94 764** tris y **51** piezas (estado 85).
- **Contactos triángulo-triángulo (Möller/SAT propio, rejilla 0,04 m, EPS 1e-7; sonda en estado inicial, `allVisible`, cargado de prueba y tipo Motor —`{ known: true, activePart: "tapa_llenado" }`, mismo mapa que inicial—; antes y después de la corrección P2-01):** **0 pares nuevos** respecto a las cifras pre-GT-166 documentadas; los dos pares nuevos de GT-166 bajan a **0**: caja de aire↔juntas **11→0** (el clip exterior delantero pasa de x 1,575 a 1,55, libre de la junta de goma) y resonador↔piso **36→0** (cuna elevada de y 0,314–0,330 a y 0,325–0,341 y recolocada en x 1,524–1,645, delante de la polea del cigüeñal). Pares totales con contacto: inicial 75→**73**, `allVisible` 84→**82**, cargado 86→**84**, Motor 75→**73** (solo desaparecen los dos pares anteriores; ningún par sube). El resto queda igual salvo dos a la baja por la cuna: resonador↔poleas **558→305** y resonador↔correa **192→142** (la cuna anterior, x 1,475–1,645, cruzaba la polea del cigüeñal y su tornillo; la nueva empieza en x 1,524). Sin cambios: batería↔motor 200, torretas↔motor 238, caja de aire↔admisión 213, batería↔borne 253, resonador↔abrazaderas 46, resonador↔mangueras 224. Despejes: resonador↔radiador 0, alternador↔radiador 0 y ventilador 0 con las 57 piezas. Preexistentes que suben solo por densidad de malla o piezas de paso: caja de fusibles↔mazos 55→97 (pasamazos de goma rodeando el mazo), borne↔tapas 408→438 y borne↔caja de fusibles 26→57 (cable más suave y denso en su zona de paso), mangueras↔depósito 263→392, mangueras↔abrazaderas 497→540, mangueras↔radiador 470→496, mangueras↔alternador 38→40 (el manguito ya rozaba el cuerpo del alternador; la sonda da 40, no 70), abrazaderas↔depósito 187→224, torretas↔mangueras 17→29; depósito↔accesorios 332 es preexistente. El filtro, la unión y los picks no cambian de posición ni de reglas.
- **Hashes agregados (87 estados, `test/scene-presentation.test.ts`):** presentación `5c7cc06f…` → GT-166 `3c197df0…` → **`3c4ed507377f9a1a4014a92e3061cfd7e48ce20be7f1eca745105114db773720`**; geometría `65c83355…` → GT-166 `5596791f…` → **`d07d1666999c2a3c08010d4a45264c4b43de23c96bb558dafa657d0145bc8d2e`**. `GT86_SCENE_HASH_BASE` de `test/vehicle-proposal.test.ts` **no cambia** (`b8cf30f6552ddc926891f414ca89d6006dffb56c7dcbbc509a0409edb3bb9b14`): `src/scenes/gt86-bay.js` no se ha tocado.
- **Suites (re-ejecutadas tras la corrección):** visor **215/215** (la prueba «GT-166: pasada de fidelidad de las 10 piezas del vano (geometría, materiales, despejes y sin marcas)» suma aserciones de la cuna sobre el piso y de la huella de la caja de aire); `npm test` **483/483**, exit 0; `npm run validate:packs` exit 0, ambos packs VÁLIDOS con 0 errores / 0 avisos (BRZ `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`, GT86 `db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28`). `npm run test:ui` no re-ejecutado (app no tocada).
- **Bundle:** `demo/viewer-3d.bundle.js` regenerado con `build-bundle.ts`: SHA-256 **`32370022df15ecb69412a8b33784fddfa991699ebc53b72d49ac8012ef9e5e64`**, **759 441 caracteres / 761 512 bytes** en disco UTF-8 (+559 caracteres / +573 bytes sobre GT-166: `9f02b8e2…`, 758 882/760 939); reconstruido de nuevo byte a byte idéntico (`buildBundleSource()`).
- **`preview-out/`:** regenerado con la pasada completa canónica (§24.4: raíz `--taller --juego --piezas --fiel` y, carpeta a carpeta, `--solo=base` y `--solo=<carpeta> --taller|--juego|--piezas|--fiel`), exit 0 en las 9 invocaciones; 182 PNG (0 no PNG), **47 227 787 bytes**, mtime máximo 2026-12-19T02:04:07.125Z; respecto a la instantánea de GT-166: **50 PNG con contenido cambiado** (hash), 132 regenerados con contenido idéntico (mismo SHA-256, solo cambia mtime), 0 nuevos, 0 retirados; `final/` 39/39 sincronizado byte a byte con su origen. Por carpeta (PNG, bytes, cambiados de contenido): raíz 61 (18 028 441 B, 20), `taller/` 17 (2 334 911 B, 0), `juego/` 22 (6 493 109 B, 9), `piezas/` 31 (8 455 534 B, 10), `fiel/` 12 (1 743 071 B, 1), `final/` 39 (10 172 721 B, 10). Cambian solo vistas que encuadran la cuna del resonador o el clip exterior de la caja de aire (el resto de `juego-*`, `pieza-*`, `fiel-*` y `final/` conserva su hash); las vistas base `gt86-*` y `taller/` no cambian. Revisadas a ojo en el rasterizador `preview.ts` tras la corrección: `pieza-caja-aire.png`, `pieza-motor.png` y `juego-motor-frontal.png` (sin logos ni textos de marca; etiquetas genéricas).
- **No verificado:** fps en GPU integrada (objetivo 60 fps a 1080p sin medir), Firefox/WebKit/macOS, lector de pantalla real, navegador real con HUD (solo rasterizador `preview.ts`, que no compila shaders ni mide fps), fidelidad subjetiva frente a las fotos privadas de la unidad y verificación independiente de QA de esta corrección.

> **Nota de cifras superadas (GT-166):** los hashes agregados `5c7cc06f…` / `65c83355…`, el máximo de 85 940 tris, el estado inicial de 78 196 tris, el bundle `d8bde088…` (747 997 bytes) y la instantánea de `preview-out` de 46 961 710 bytes de §30.2/§31.3 son históricas; las vigentes son las de esta sección.

## 33. GT-167 · Pasada de fidelidad visual de las 10 piezas del motor/vano GT86 (2026-12-19)

Pasada de fidelidad de presentación sobre las 10 piezas del motor y el vano no cubiertas por GT-166 (`bay_radiador`, `bay_soporte_frontal`, `bay_barra_torretas`, `bay_deposito_frenos`, `bay_motor`, `bay_motor_tapas`, `bay_motor_frente`, `bay_motor_poleas`, `bay_motor_correa`, `bay_motor_escape`), ejecutada por `workshop-ux-3d` solo en `packages/viewer-3d/` (`src/bay.js`, `test/scene-presentation.test.ts`, `demo/viewer-3d.bundle.js`, `preview-out/**` y este README). Referencias de presentación (solo lectura): `docs/3d-auditoria-vano-fotos-gt86.md`, `docs/3d-referencias-piezas-gt86.md` y `docs/3d-catalogo-piezas-gt86.md`. Sin fotos privadas, sin datos técnicos nuevos, sin cambios en pack, procedimiento, `src/scenes/gt86-bay.js`, `apps/desktop/`, `docs/` ni pruebas de otros ámbitos; geometría procedural propia, sin textos ni logotipos de marca (etiquetas y marcas de tinta genéricas).

### 33.1 Cambios por pieza (`src/bay.js`)

| Pieza (id) | Builder | Tris GT-166 → GT-167 | Detalle añadido |
|---|---|---|---|
| `bay_radiador` | `buildRadiator` | 1 572 → **2 624** | 13 canalones verticales del panal en la cara frontal (x 1,705–1,712, y 0,338–0,578, |z| ≤ 0,366) y 2 tapones de drenaje de latón con arandela de goma en la cara frontal de los depósitos (y 0,345, z ±0,41; x ≤ 1,726). |
| `bay_soporte_frontal` | `buildFrontSupport` | 852 → **1 620** | Canal inferior bajo el travesaño (y 0,581–0,611, z ±0,35), 2 postes en los extremos, 2 cartelas inclinadas, 7 agujeros oscuros en la cara frontal del canal, 2 tornillos en el canal y 2 en los postes; todo en la franja y 0,581–0,649 (la caja de la pieza sigue en y 0,581–0,666: `bay.test` exige min[1] > 0,58). |
| `bay_barra_torretas` | `buildStrutBar` | 2 640 → **3 828** | Puente central en acero medio con 2 tornillos de zinc, 2 silletas bajo el tubo y 4 collares abrazadera de zinc (z ±0,16 y ±0,30) sobre el tubo; x ≥ 0,744, libres del panel del cowl (x ≤ 0,725). |
| `bay_deposito_frenos` | `buildBrakeReservoir` | 1 044 → **2 220** | Cordón ecuatorial, 2 nervios verticales en la cara exterior, collarín bajo el tapón, placa de escala clara con tercera marca y 9 marcas de tinta genéricas (sin texto), boquilla inferior con abrazadera de zinc, correa del tapón, banda gris del tapón y cartela de soporte. |
| `bay_motor` | `buildEngine` | 3 296 → **5 280** | 4 nervios verticales y larguero inferior por lado en la falda del bloque, 2 nervios verticales por culata (x 0,91 y 1,30), 6 tapones de galería de latón en los costados del bloque y 4 tornillos traseros de la campana (x 0,76–0,771). |
| `bay_motor_tapas` | `buildEngineCovers` | 4 420 → **5 228** | 3 nervios transversales moldeados (izquierda x 0,955 y 1,20; derecha x 1,235), 4 nervios longitudinales y, por bobina, zócalo oscuro, pestaña y orejeta con tornillo (se omite la orejeta de la bobina derecha delantera, bajo el cable del borne). |
| `bay_motor_frente` | `buildEngineFront` | 4 124 → **4 808** | 2 nervios verticales y 1 transversal en el frente, 2 nervios superiores siguiendo la caída de la tapa (z 0,04 y 0,18) y 4 tornillos en anillo alrededor del retén del cigüeñal (radio 0,072; x ≤ 1,448, detrás de la cara posterior de la polea en x 1,458). |
| `bay_motor_poleas` | `buildPulleys` | 5 312 → **5 408** | Materiales separados por sub-perfiles con puntos de corte compartidos (cubo trasero/delantero en `steelDark`, corona con gargantas en `steelMid`; mismas bandas y triángulos que antes) y 2 marcas mecanizadas oscuras en la cara del cubo del cigüeñal (radio 0,0235, fuera de la arandela del tornillo). |
| `bay_motor_correa` | `buildBelt` | 720 → **720** (sin cambios) | Se probó una banda poly-V de 25 puntos de sección (1 500 tris) contenida en el tubo base de radio 0,012 y se descartó: aunque el sólido queda dentro del tubo, el conteo de pares de triángulo subía con poleas (1 146→2 233), piso (98→200), mangueras (74→146) y resonador (142→161). Se conserva el tubo base. |
| `bay_motor_escape` | `buildExhaustDetails` | 1 800 → **3 436** | 2 pantallas térmicas con refuerzo, 2 soportes y 2 tornillos por lado (x 0,985–1,095, z ±0,405–0,505), 2 collares de soldadura (x 0,986 en ambos colectores), 4 tuercas inferiores de brida de latón (x 1,002 en ambos lados y 1,138/1,182 en el derecho; se omiten las interiores al soporte del motor y las del lado izquierdo junto al compresor) y 1 toma de sonda hexagonal en el colector izquierdo (x 0,84). |

- **Método:** se conserva la geometría existente y se añade detalle solo en zonas libres. La primera colocación de los collares de soldadura (x 0,962 y 0,894) y de la toma de sonda (x 0,86) subía motor↔escape (1 045→1 209) al cruzar los silentblocks; se reubicaron a x 0,986 y x 0,84, con lo que el par vuelve a 1 045.
- **Materiales:** no se añaden entradas nuevas a `MAT`; se reutilizan las de presentación existentes (`fins`, `brass`, `zinc`, `steelMid`, `steelDark`, `hole`, `steel`, `bottleLabel`, `labelInk`, `plasticGray`, `reservoir`, `castAlu`, `alu`, `cover`, `rubber`, `exhaust`, `castIron`). `src/scenes/gt86-bay.js` **no se toca**: ids, etiquetas, zonas, anclas, flags, `pickId`, materiales de escena y orden intactos (57 piezas / 57 builders).

### 33.2 Medidas, integridad y verificación (2026-12-19)

- **Presupuesto:** las 10 piezas suman 25 780 → **35 172** triángulos (+9 392). Estado inicial 87 020 → **96 412** tris (38 piezas); `allVisible` 95 220 → **104 612** tris (53 piezas); estado cargado de prueba 93 852 → **103 244** tris; máximo en los 87 estados 94 764 → **104 156** tris y **51** piezas (estado 85), margen **75 844** sobre 180 000 (≥ 50 000 exigido). En la prueba GT-167, margen ≥ 70 000 en inicial, todas visibles y cargado.
- **Contactos triángulo-triángulo (sonda propia Möller/SAT, rejilla 0,04 m, EPS 1e-7; estados inicial, `allVisible`, cargado de prueba y Motor `{ known: true, activePart: "tapa_llenado" }`; antes y después):** **0 pares nuevos, ningún par aumentado y ninguno eliminado**; pares totales con contacto: inicial 73→**73**, `allVisible` 82→**82**, cargado 84→**84**, Motor 73→**73**. Todos los pares conservan su conteo (p. ej. radiador↔mangueras 496, ↔abrazaderas 294, ↔filtro de aceite 144, ↔piso 56; motor↔escape 1 045; motor↔batería 200; motor↔torretas 238; poleas↔correa 1 162; poleas↔accesorios 3 290; escape↔batería 376; escape↔depósito de frenos 103; depósito de refrigerante↔mangueras 392; mangueras↔abrazaderas 540; varilla de nivel↔collar 240 y tubo↔collar 544; carter↔tapón 112). Cifras de ejemplo contrastadas con la sonda de QA con EPS 1e-7 (P3-01 corregido en el cierre).
- **Hashes agregados (87 estados, `test/scene-presentation.test.ts`):** presentación `3c4ed507377f9a1a4014a92e3061cfd7e48ce20be7f1eca745105114db773720` → **`adf378a90dc0e2a839985f6c0eeee0903e83566761f03a084a78687480def248`**; geometría `d07d1666999c2a3c08010d4a45264c4b43de23c96bb558dafa657d0145bc8d2e` → **`f9cc1db96bb65388361960b8f7386153ec9c5a4fe733be3680ccec51ddd6ac63`**. `GT86_SCENE_HASH_BASE` de `test/vehicle-proposal.test.ts` **no cambia** (`b8cf30f6552ddc926891f414ca89d6006dffb56c7dcbbc509a0409edb3bb9b14`): `src/scenes/gt86-bay.js` no se ha tocado.
- **Pruebas:** `test/scene-presentation.test.ts` añade la prueba enfocada «GT-167: fidelidad de las 10 piezas del motor/vano (detalle, materiales, despejes, correa intacta y presupuesto)»: suelos de triángulos de las 9 piezas mejoradas, correa exactamente en 720 tris y 1 material, umbrales de materiales por pieza, envolventes y despejes (radiador x ≤ 1,726 y |z| ≤ 0,4526; soporte en y 0,58–0,666; barra x ≤ 1,0126 y ≤ 0,831; botella del depósito x ≤ 0,853 y ≤ 0,7486; motor x ≥ 0,76; tapas y tapa de distribución en su caja; poleas x ≤ 1,522; escape |z| ≤ 0,5235 y ≤ 0,525), 57 piezas / 57 builders, etiquetas ilustrativas, sin fotos, URLs ni marcas en aviso, licencia, etiquetas y materiales, y margen de presupuesto ≥ 70 000 en inicial, todas visibles y cargado. Conserva íntegras las aserciones de contrato, privacidad y fallback fail-closed existentes.
- **Suites:** visor **216/216** (antes 215; prueba nueva en verde); `npm test` **484/484**, exit 0 (antes 483); `npm run validate:packs` exit 0, ambos packs VÁLIDOS con 0 errores / 0 avisos (BRZ `37ce335257108b11792bb04075de33663da71ae7a7d90e61f6f60f8c01532190`, GT86 `db9c7a3a77823c501e691b0e8853b3d99c27b76923723d13dc02f1f19de04a28`). `npm run test:ui` no re-ejecutado (app no tocada).
- **Bundle:** `demo/viewer-3d.bundle.js` regenerado con `build-bundle.ts`: SHA-256 **`15573eecb2fdecd65df39de9741bd45a029c40c4b218105f5605b8b98fcc9dd0`**, **769 923 caracteres / 772 021 bytes** en disco UTF-8 (antes `32370022…`, 759 441/761 512 bytes).
- **`preview-out/`:** regenerado con la pasada completa canónica (§24.4: raíz `--taller --juego --piezas --fiel` y, carpeta a carpeta, `--solo=base` y `--solo=<carpeta> --taller|--juego|--piezas|--fiel`), exit 0 en las 9 invocaciones; 182 PNG (0 no PNG), **47 479 608 bytes**, mtime máximo 2026-12-19T02:47:58.746Z; respecto a la instantánea previa (182 PNG, 47 227 787 B): **80 PNG con contenido cambiado** (hash), 102 regenerados con contenido idéntico (mismo SHA-256, solo cambia mtime), 0 nuevos, 0 retirados; `final/` 39/39 sincronizado byte a byte con su origen (14 copias actualizadas a mano porque `preview.ts` no escribe `final/`). Por carpeta (PNG, bytes, cambiados de contenido): raíz 61 (18 149 349 B, 33), `taller/` 17 (2 334 911 B, 0), `juego/` 22 (6 502 357 B, 10), `piezas/` 31 (8 566 514 B, 20), `fiel/` 12 (1 743 751 B, 3), `final/` 39 (10 182 726 B, 14). Cambian las vistas que encuadran el motor o el vano (juego-motor y derivados, frontal del motor, bobinas, admisión, caja de aire, torretas, consumibles, tapa, filtro/unión/varilla con motor de fondo, fiel-motor/bajos/inspeccion) y las base `gt86-*` de la raíz; `taller/` no cambia y `pieza-tapon`/`pieza-carter`/`pieza-bandeja`/`pieza-tapa` conservan hash. Revisadas a ojo en el rasterizador `preview.ts`: `pieza-motor.png`, `pieza-frontal-motor.png`, `pieza-bobinas.png` y `juego-motor-frontal.png` (sin logos ni textos de marca; etiquetas y marcas de tinta genéricas).
- **No verificado:** fps en GPU integrada (objetivo 60 fps a 1080p sin medir), Firefox/WebKit/macOS, lector de pantalla real, navegador real (solo rasterizador `preview.ts`, que no compila shaders ni mide fps) y verificación independiente de QA de esta pasada.

