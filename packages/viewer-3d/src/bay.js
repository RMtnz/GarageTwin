// packages/viewer-3d/src/bay.js
// Vano motor y piezas de lubricación del GT86 en 3D: geometría procedural PROPIA, ILUSTRATIVA y de
// detalle alto (formas realistas, sombreado suave donde toca y aristas vivas donde corresponde)
// más el estado visual que se pinta a partir de lo que llega de fuera.
//
// Referencias de modelado (solo lectura; NO se copian ni incrustan, ni como texturas):
//  - Fotos privadas de la unidad real del propietario (carpeta privada local, fuera del repo;
//    GT-151 / ADR-0015): vano-02 general cenital, vano-03 lado derecho y vano-04 lado izquierdo.
//    Solo son referencia de PRESENTACIÓN (disposición, volúmenes, proporciones y colores); no se
//    derivan de ellas datos de seguridad ni del pack. La foto frontal con matrícula no se usa.
//  - _assets/RM/U146691E03.png (despiece de filtro, unión, tapón de llenado y tapón de vaciado)
//  - _assets/RM/A276915.png (unión con rosca, hexágono y asiento) y A276044.png (filtro y SST)
//  - _assets/RM/I000453.png / I102194.png (SST de copa y vaso)
//  - _assets/BRM/K139450E01.png / K139437E01.png (vano y bajos, cotas de referencia)
//  - Silueta y hueco del vano medidos sobre el GLB fiel (CC BY 4.0, ver README §18) para que la
//    cavidad y el motor queden DENTRO del hueco del capó y no atraviesen la carrocería.
// La geometría es original de GarageTwin; las fotos e ilustraciones solo se han usado como
// referencia interna de formas, proporciones y disposición. Ver README §18 y §24.
//
// Lados del coche (convención de src/math3d.js: +X frente, +Y arriba, +Z LADO DERECHO):
//  - DERECHA (+Z): batería (esquina trasera, junto al cortafuegos), caja de fusibles/relés
//    (delante de la torreta derecha), alternador (delante), varilla de nivel amarilla (delante,
//    junto al alternador/conducto), torreta y depósito/cuello de refrigerante (delantero).
//  - IZQUIERDA (−Z): caja de aire (delantera), tapón de llenado amarillo con la tapa redonda
//    negra del filtro al lado, filtro y unión en el frente del motor, torreta y depósito de
//    líquido de frenos (esquina trasera).
//
// IMPORTANTE (regla 3 de AGENTS.md): esto es una PROYECCIÓN de presentación.
//  - No contiene reglas de dominio: no valida acciones, no decide si un paso es válido ni aplica
//    nada. Los estados visuales (pieza extraída, junta nueva, filtro nuevo…) llegan ya decididos
//    desde la interfaz, que los lee del estado que devuelve el núcleo.
//  - No contiene datos del pack: ni pares, ni capacidades, ni cotas. Las posiciones y formas están
//    alineadas con las posiciones aproximadas que ya usa el visor (marcadores del modelo técnico)
//    y son ilustrativas: no son una referencia de taller ni una medida verificada.
//  - Fail-closed: sin estado reconocible se pinta el coche con las piezas en su estado inicial
//    (capó cerrado, tapón y filtro puestos, aceite sin vaciar).
//  - Los colores son de PRESENTACIÓN realista por material (aluminio, acero, plástico negro, goma,
//    cobre, azul de filtro, amarillo de tapa…): no representan una medición ni el acabado exacto de
//    la unidad real.
//  - Presupuesto de geometría: el vano completo con todas las piezas visibles se queda por debajo
//    de BAY_TRIANGLE_BUDGET (ver README §18). Es una parte pequeña del modelo fiel (~1,15 M de
//    triángulos) y se dibuja solo cuando el capó está abierto o la cámara mira por debajo del suelo.
//    La geometría de cada pieza se memoriza por (pieza, estado) para que cambiar de herramienta o
//    de paso no reconstruya el vano entero.

import { createBuilder, addBox, addLoft, addQuad, buildGeometry, setMaterial } from "./geometry.js";
import { rayAabb, rayTriangle } from "./math3d.js";
import { SURFACES } from "./light-rig.js";
import {
  addBeam,
  addBolt,
  addChamferBox,
  addEllipsoid,
  addOrientedFan,
  addRevolve,
  addThreadedRod,
  addTorus,
  addTube,
  addWasher,
  roundedRectPoints,
} from "./detail.js";
import {
  BAY_GESTURES,
  BAY_GESTURE_MS,
  BAY_TOOL_KINDS,
  BAY_TOOL_PARTS,
  applyBayMotion,
  buildHandTool,
} from "./bay-tools.js";
import { GT86_BAY_SCENE } from "./scenes/gt86-bay.js";
import { construirEscena } from "./scene-builder.js";

// Aviso y licencia de presentación: viven en la especificación de la escena GT86
// (src/scenes/gt86-bay.js, contrato garagetwin/scene-presentation@0.1) y se exportan tal cual para
// mantener una única fuente; declaran la geometría como ilustrativa (nunca verificada ni fiel).
export const BAY_NOTICE = GT86_BAY_SCENE.notice;
export const BAY_LICENSE = GT86_BAY_SCENE.license;

// Presupuesto de triángulos del vano completo (con todas las piezas visibles y herramienta en
// mano). Guarda de presupuesto de presentación: una prueba comprueba que no se supera. Con el
// modelado realista (GT-140) subió de 36 000 a 180 000; la tercera pasada de realismo (GT-141:
// más segmentos, tornillería, bobinas, rampa de inyectores, PCV, estrías y detalles de herramientas)
// lo deja holgado por debajo de 180 000 (medido en README §20): el vano sigue siendo una parte
// pequeña del GLB fiel (~1,15 M de triángulos).
export const BAY_TRIANGLE_BUDGET = 180000;

// Identificadores de pieza que se pueden pulsar en la escena (los mismos que los hotspots del visor).
export const BAY_PICK_IDS = Object.freeze([
  "tapa_llenado",
  "varilla_nivel",
  "filtro_aceite",
  "union_filtro",
  "carter",
  "tapon_vaciado",
  "motor",
]);

const ACCENT = [1.0, 0.7, 0.14];

// Paleta de presentación realista por material (valores lineales 0..1). Los materiales oscuros
// (plástico negro, goma, cárter) se leen gracias a la luz de taller del vano (LIGHT_BAY) y a que
// el renderizador suma un relleno emisivo suave a las piezas del vano.
const C = Object.freeze({
  // Cavidad del vano: chapa interior clara con polvo (como en la unidad real, GT-151)
  bayWall: [0.52, 0.535, 0.555],
  bayFloor: [0.44, 0.455, 0.475],
  bayEmissive: [0.035, 0.037, 0.04],
  seal: [0.06, 0.063, 0.068],
  // Motor: aluminios, fundición y plásticos
  alu: [0.5, 0.52, 0.55],
  aluLight: [0.68, 0.7, 0.73],
  aluDark: [0.31, 0.33, 0.36],
  cast: [0.38, 0.39, 0.41],
  cover: [0.085, 0.09, 0.1],
  plastic: [0.08, 0.085, 0.095],
  plasticGray: [0.13, 0.136, 0.145],
  rubber: [0.045, 0.047, 0.052],
  hose: [0.06, 0.063, 0.07],
  // Metales
  steel: [0.8, 0.82, 0.86],
  chrome: [0.9, 0.92, 0.96],
  steelDark: [0.38, 0.4, 0.43],
  pan: [0.28, 0.295, 0.315],
  exhaust: [0.34, 0.27, 0.215],
  belt: [0.09, 0.085, 0.08],
  copper: [0.86, 0.5, 0.2],
  gold: [0.95, 0.78, 0.26],
  // Plásticos y consumibles
  battery: [0.1, 0.105, 0.118],
  batteryCap: [0.26, 0.27, 0.285],
  reservoir: [0.72, 0.74, 0.76],
  radiator: [0.11, 0.115, 0.125],
  fan: [0.075, 0.08, 0.09],
  vinyl: [0.07, 0.072, 0.078],
  red: [0.76, 0.14, 0.1],
  yellow: [0.95, 0.74, 0.1],
  gasketOld: [0.38, 0.4, 0.43],
  filterNew: [0.07, 0.42, 0.93],
  filterDirty: [0.15, 0.3, 0.58],
  gasketGreen: [0.16, 0.6, 0.3],
  oil: [0.74, 0.46, 0.08],
  oilDark: [0.4, 0.25, 0.07],
  tray: [0.16, 0.17, 0.19],
  rag: [0.8, 0.72, 0.56],
  hole: [0.05, 0.052, 0.058],
  // Consumibles, residuos y orden del taller (GT-133 visual; colores de presentación, sin marca)
  bottle: [0.2, 0.21, 0.23],
  bottleLabel: [0.82, 0.8, 0.74],
  cardboard: [0.56, 0.43, 0.27],
  cardboardDark: [0.38, 0.3, 0.2],
  blister: [0.22, 0.24, 0.27],
});

// --- Materiales PBR de presentación (color lineal, metallic 0..1, roughness 0..1, superficie) ---
// SURFACES (src/light-rig.js): 0 liso, 1 aluminio fundido (grano), 2 plástico negro (grano fino),
// 3 goma, 4 acero cepillado, 5 pintado/plástico de color, 6 pulido (cromo), 7 cristal/brillo.
// Son valores de PRESENTACIÓN realistas (no una medición ni el acabado exacto de la unidad real).
function material(color, metallic, roughness, surface, extra = {}) {
  return Object.freeze({ color, metallic, roughness, surface, ...extra });
}
const S = SURFACES;
const MAT = Object.freeze({
  castAlu: material([0.46, 0.48, 0.51], 0.74, 0.58, S.castAlu),
  alu: material([0.56, 0.58, 0.61], 0.82, 0.48, S.brushed),
  aluLight: material([0.66, 0.68, 0.71], 0.84, 0.46, S.castAlu),
  aluDark: material([0.4, 0.42, 0.45], 0.76, 0.54, S.castAlu),
  cast: material([0.5, 0.52, 0.55], 0.6, 0.68, S.castAlu),
  cover: material([0.09, 0.094, 0.104], 0.02, 0.58, S.plastic),
  plastic: material([0.085, 0.09, 0.1], 0.02, 0.56, S.plastic),
  plasticGray: material([0.22, 0.23, 0.25], 0.03, 0.62, S.plastic),
  rubber: material([0.07, 0.072, 0.079], 0, 0.88, S.rubber),
  hose: material([0.085, 0.088, 0.097], 0, 0.86, S.rubber),
  steel: material([0.72, 0.74, 0.78], 0.94, 0.26, S.brushed),
  steelMid: material([0.56, 0.58, 0.62], 0.9, 0.34, S.brushed),
  chrome: material([0.9, 0.92, 0.95], 0.97, 0.1, S.polished),
  steelDark: material([0.4, 0.42, 0.45], 0.86, 0.44, S.brushed),
  pan: material([0.36, 0.38, 0.41], 0.66, 0.54, S.brushed),
  exhaust: material([0.38, 0.31, 0.25], 0.32, 0.8, S.castAlu),
  castIron: material([0.3, 0.27, 0.25], 0.4, 0.82, S.castAlu),
  belt: material([0.1, 0.098, 0.095], 0, 0.88, S.rubber),
  copper: material([0.82, 0.5, 0.26], 0.94, 0.34, S.brushed),
  brass: material([0.74, 0.59, 0.26], 0.9, 0.36, S.brushed),
  gold: material([0.86, 0.7, 0.28], 0.86, 0.28, S.brushed),
  battery: material([0.11, 0.115, 0.128], 0.04, 0.5, S.painted),
  batteryCap: material([0.3, 0.31, 0.33], 0.06, 0.5, S.painted),
  batteryCase: material([0.085, 0.09, 0.1], 0.03, 0.62, S.plastic),
  labelInk: material([0.14, 0.145, 0.16], 0.02, 0.72, S.smooth),
  zinc: material([0.62, 0.64, 0.67], 0.9, 0.4, S.brushed),
  lead: material([0.42, 0.43, 0.45], 0.72, 0.5, S.castAlu),
  reservoir: material([0.78, 0.8, 0.82], 0.02, 0.38, S.painted),
  radiator: material([0.11, 0.115, 0.125], 0.35, 0.58, S.castAlu),
  fan: material([0.075, 0.08, 0.09], 0.06, 0.62, S.plastic),
  fins: material([0.2, 0.21, 0.23], 0.62, 0.48, S.brushed),
  vinyl: material([0.13, 0.135, 0.145], 0.02, 0.66, S.plastic),
  red: material([0.76, 0.14, 0.1], 0.06, 0.44, S.painted),
  redMetal: material([0.7, 0.13, 0.09], 0.5, 0.4, S.painted),
  yellow: material([0.86, 0.68, 0.14], 0.03, 0.52, S.painted),
  gasketOld: material([0.4, 0.42, 0.45], 0.55, 0.55, S.smooth),
  filterNew: material([0.08, 0.36, 0.78], 0.1, 0.34, S.painted),
  filterDirty: material([0.16, 0.28, 0.5], 0.12, 0.44, S.painted),
  filterBase: material([0.4, 0.42, 0.45], 0.85, 0.36, S.brushed),
  gasketGreen: material([0.12, 0.46, 0.22], 0, 0.72, S.rubber),
  oil: material([0.62, 0.36, 0.08], 0, 0.12, S.polished),
  oilDark: material([0.34, 0.2, 0.05], 0, 0.16, S.polished),
  tray: material([0.16, 0.17, 0.19], 0.08, 0.62, S.plastic),
  rag: material([0.7, 0.63, 0.5], 0, 0.92, S.smooth),
  hole: material([0.06, 0.062, 0.068], 0.02, 0.85, S.smooth),
  bayWall: material([0.52, 0.535, 0.555], 0.32, 0.46, S.painted),
  bayFloor: material([0.44, 0.455, 0.475], 0.3, 0.52, S.painted),
  seal: material([0.1, 0.103, 0.11], 0, 0.88, S.rubber),
  grip: material([0.09, 0.092, 0.1], 0.04, 0.72, S.rubber),
  toolSteel: material([0.68, 0.7, 0.74], 0.94, 0.24, S.brushed),
  toolDark: material([0.24, 0.25, 0.27], 0.7, 0.5, S.brushed),
  bottle: material([0.2, 0.21, 0.23], 0.03, 0.5, S.plastic),
  bottleLabel: material([0.82, 0.8, 0.74], 0, 0.62, S.smooth),
  cardboard: material([0.56, 0.43, 0.27], 0, 0.88, S.smooth),
  cardboardDark: material([0.38, 0.3, 0.2], 0, 0.9, S.smooth),
  blister: material([0.22, 0.24, 0.27], 0.04, 0.42, S.plastic),
});

const HAND_TOOL_KINDS = BAY_TOOL_KINDS;
const GESTURE_NAMES = BAY_GESTURES;

// --- situación de las piezas en el vano (coordenadas del coche, metros de presentación) ------
// Valores de PRESENTACIÓN (aproximados), alineados con la geometría que se pinta, con los hotspots
// del visor (src/hotspots.js) y con las herramientas en mano. Calibración visual con las fotos
// privadas de la unidad (GT-151): la boca de llenado amarilla y la tapa redonda negra del filtro
// están en la bancada IZQUIERDA (−Z), junto al frente del motor; el filtro y su unión van en el
// frente del motor en ese mismo lado (despiece U146691E03); la varilla amarilla está a la DERECHA
// (+Z), delantera, junto al alternador y al conducto de admisión.
// FUENTE ÚNICA de las anclas de presentación: estas constantes gobiernan a la vez la geometría
// del vano, BAY_PART_POSITIONS (foco de cámara) y los hotspots del visor (src/hotspots.js importa
// BAY_PART_POSITIONS; no duplica literales). Siguen siendo aproximaciones de presentación: no son
// cotas verificadas ni una referencia de taller.
export const BAY_FILLER = Object.freeze({ x: 1.29, z: -0.41 });
export const BAY_DIPSTICK = Object.freeze({ x: 1.455, z: 0.25 });
export const BAY_FILTER_AXIS = Object.freeze({ y: 0.46, z: -0.18 });
export const BAY_UNION = Object.freeze({ x: 1.47, y: 0.46, z: -0.18 });
export const BAY_DRAIN = Object.freeze({ x: 1.09, z: 0 });
const FILLER = BAY_FILLER;
const DIPSTICK = BAY_DIPSTICK;
const FILTER_AXIS = BAY_FILTER_AXIS;
const UNION = BAY_UNION;
const DRAIN = BAY_DRAIN;
// Alturas de las anclas sobre la geometría (presentación): centro de la tapa amarilla, parte alta
// del aro de la varilla y cabeza del tapón de vaciado. La ancla de la varilla va en y = 0,88 (parte
// alta del aro cuando está extraído; el aro centrado en y = 0,765 con el tirador extraído queda por
// encima del borde del vano y su hotspot se ve desde los encuadres de juego sin quedar oculto).
const ANCHOR_Y = Object.freeze({ filler: 0.745, dipstick: 0.88, drain: 0.085 });

// Hueco del vano: cotas de PRESENTACIÓN medidas sobre el GLB fiel tras separar el capó práctico
// (hueco x 0,62..1,875 m, |z| ≤ 0,795 m). Las paredes quedan 2-4 cm por dentro para no asomar por
// la carrocería; el borde sigue la caída del faldón.
const BAY = Object.freeze({ x0: 0.68, x1: 1.84, halfZ: 0.755, floorY: 0.31 });
const RIM_PROFILE = Object.freeze([[0.68, 0.845], [0.9, 0.815], [1.2, 0.775], [1.45, 0.725], [1.65, 0.675], [1.84, 0.66]]);

function rimY(x) {
  for (let i = 1; i < RIM_PROFILE.length; i++) {
    const x1 = RIM_PROFILE[i][0];
    if (x <= x1) {
      const x0 = RIM_PROFILE[i - 1][0];
      const t = (x - x0) / (x1 - x0);
      return RIM_PROFILE[i - 1][1] + (RIM_PROFILE[i][1] - RIM_PROFILE[i - 1][1]) * t;
    }
  }
  return RIM_PROFILE[RIM_PROFILE.length - 1][1];
}

// Semianchura del hueco del vano según x: recta hasta el salpicadero y en cuña hacia el morro.
// El GLB fiel cierra el vano por delante con el travesaño/parachoques (a la altura del borde del
// capó el hueco libre pasa de |z| ≈ 0,68 m en x = 1,50 a |z| ≈ 0,41 m en x = 1,84); la pared
// sigue esa envolvente con ~1,5-2,5 cm de margen para que ninguna pieza asome por la carrocería.
const RIM_HALF_Z = Object.freeze([[0.68, 0.755], [1.4, 0.755], [1.5, 0.66], [1.6, 0.575], [1.7, 0.47], [1.78, 0.41], [1.84, 0.385]]);

function rimHalfZ(x) {
  for (let i = 1; i < RIM_HALF_Z.length; i++) {
    const x1 = RIM_HALF_Z[i][0];
    if (x <= x1) {
      const x0 = RIM_HALF_Z[i - 1][0];
      const t = (x - x0) / (x1 - x0);
      return RIM_HALF_Z[i - 1][1] + (RIM_HALF_Z[i][1] - RIM_HALF_Z[i - 1][1]) * t;
    }
  }
  return RIM_HALF_Z[RIM_HALF_Z.length - 1][1];
}

// Curva suave (Catmull-Rom) por una polilínea de control; se usa para mangueras, mazos y para el
// conducto de admisión corrugado. Determinista y sin azar.
function smoothPath(control, count) {
  const out = [];
  const n = control.length;
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : (i / (count - 1)) * (n - 1);
    const seg = Math.min(n - 2, Math.floor(t));
    const u = Math.min(1, Math.max(0, t - seg));
    const p0 = control[Math.max(0, seg - 1)];
    const p1 = control[seg];
    const p2 = control[seg + 1];
    const p3 = control[Math.min(n - 1, seg + 2)];
    const pt = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const u2 = u * u;
      const u3 = u2 * u;
      pt[k] = 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3);
    }
    out.push(pt);
  }
  return out;
}

// Tubo corrugado (fuelles): muestrea la curva y alterna radio de valle y de cresta; los extremos
// quedan lisos para encajar en la mariposa o en la caja de aire.
function addCorrugatedTube(b, control, options = {}) {
  const count = options.count ?? 40;
  const segments = options.segments ?? 18;
  const base = options.base ?? 0.045;
  const amp = options.amp ?? 0.007;
  const flatEnds = options.flatEnds ?? 2;
  const pts = smoothPath(control, count);
  const radii = pts.map((_, i) => (i <= flatEnds || i >= count - 1 - flatEnds ? base : base + (i % 2 === 0 ? amp : 0)));
  addTube(b, pts, base, { segments, radii });
}

function normalizeTool(value) {
  if (value === null || value === undefined || typeof value !== "object") return null;
  const kind = typeof value.kind === "string" && HAND_TOOL_KINDS.includes(value.kind) ? value.kind : null;
  const part = typeof value.part === "string" && BAY_PICK_IDS.includes(value.part) ? value.part : null;
  if (kind === null || part === null) return null;
  const allowed = BAY_TOOL_PARTS[kind];
  if (allowed === undefined || !allowed.includes(part)) return null;
  return { kind, part };
}

function normalizeUse(value) {
  if (value === null || value === undefined || typeof value !== "object") return null;
  const part = typeof value.part === "string" && BAY_PICK_IDS.includes(value.part) ? value.part : null;
  const gesture = typeof value.gesture === "string" && GESTURE_NAMES.includes(value.gesture) ? value.gesture : null;
  if (part === null || gesture === null) return null;
  const declaredKind = typeof value.toolKind === "string" ? value.toolKind : null;
  const toolKind = declaredKind !== null && (HAND_TOOL_KINDS.includes(declaredKind) || declaredKind === "embudo" || declaredKind === "bandeja")
    ? declaredKind
    : null;
  const seq = typeof value.seq === "number" && Number.isFinite(value.seq) ? Math.max(0, Math.trunc(value.seq)) : 0;
  return { part, gesture, toolKind, seq };
}

// Estado visual normalizado. Todo booleano por defecto es false (estado inicial) y activePart es
// el identificador de la pieza que toca en el paso activo (o null). No se interpreta nada.
// `tool` es la herramienta elegida que se muestra en reposo sobre la pieza; `use` es el gesto
// ilustrativo de una acción ya aceptada (con su número de secuencia para no repetirlo).
export function resolveBayState(input) {
  const src = input !== null && typeof input === "object" ? input : {};
  const flag = (key) => src[key] === true;
  const activePart = typeof src.activePart === "string" && BAY_PICK_IDS.includes(src.activePart) ? src.activePart : null;
  return {
    known: src.known === true,
    lifted: src.lifted === true,
    liftY: typeof src.liftY === "number" && Number.isFinite(src.liftY) ? src.liftY : 0,
    activePart,
    capRemoved: flag("capRemoved"),
    dipstickPulled: flag("dipstickPulled"),
    filterRemoved: flag("filterRemoved"),
    filterNew: flag("filterNew"),
    filterTightened: flag("filterTightened"),
    unionRemoved: flag("unionRemoved"),
    unionTightened: flag("unionTightened"),
    gasketNew: flag("gasketNew"),
    plugInstalled: flag("plugInstalled"),
    plugTightened: flag("plugTightened"),
    draining: flag("draining"),
    oilDrained: flag("oilDrained"),
    filled: flag("filled"),
    filling: flag("filling"),
    engineRunning: flag("engineRunning"),
    trayOut: flag("trayOut"),
    // Consumibles, residuos y orden del taller (GT-133 visual): piezas de presentación en el
    // suelo que solo existen si la interfaz envía su bandera (derivada de estados del núcleo).
    oilBottle: flag("oilBottle"),
    filterBox: flag("filterBox"),
    gasketTray: flag("gasketTray"),
    rag: flag("rag"),
    tool: normalizeTool(src.tool),
    use: normalizeUse(src.use),
  };
}

function targetAnim(pivot, axis, spin, spinIn, slide) {
  return { role: "target", pivot: pivot.slice(), axis: axis.slice(), spin, spinIn, slide: slide.slice() };
}

// --- geometría: construcción y caché por pieza -------------------------------------------------
// La geometría de una pieza solo depende de su clave de caché (pieza + estado que la cambia). Se
// guarda ya construida (posiciones, normales suavizadas y caja) para no reconstruir el vano entero
// cada vez que cambia la herramienta o el paso. Las piezas que suben con el elevador copian sus
// posiciones al desplazarse, para no mutar la geometría memorizada.
const GEOMETRY_CACHE = new Map();

function geometryFor(cacheKey, builder) {
  if (cacheKey === null) return buildGeometry(builder);
  const cached = GEOMETRY_CACHE.get(cacheKey);
  if (cached !== undefined) return cached;
  const geometry = buildGeometry(builder);
  GEOMETRY_CACHE.set(cacheKey, geometry);
  return geometry;
}

function makePart(def) {
  const geometry = geometryFor(def.cacheKey ?? null, def.builder);
  const active = def.active === true;
  const baseEmissive = def.emissive ?? [0, 0, 0];
  const part = {
    id: def.id,
    label: def.label,
    geometry,
    color: (def.color ?? C.alu).slice(),
    alpha: 1,
    cull: false,
    bay: true,
    hideBelowGround: def.hideBelowGround === true,
    tint: ACCENT.slice(),
    tintAmount: active ? 0.42 : 0,
    // La pieza activa recibe un brillo cálido suave para que el objetivo se lea de un vistazo.
    emissive: active
      ? [baseEmissive[0] + 0.05, baseEmissive[1] + 0.04, baseEmissive[2] + 0.02]
      : baseEmissive.slice(),
    metallic: def.metallic ?? 0.25,
    roughness: def.roughness ?? 0.6,
    surface: def.surface ?? 0,
    toolIds: [],
    pickId: def.pickId ?? null,
    lifted: def.lifted !== false,
  };
  if (def.anim !== undefined && def.anim !== null) {
    part.anim = def.anim;
    part.motion = { pivot: def.anim.pivot.slice(), axis: def.anim.axis.slice(), angle: 0, offset: [0, 0, 0] };
  }
  return part;
}

function offsetPartY(part, dy) {
  if (dy === 0) return;
  // Copia de posiciones (la geometría puede venir de la caché y compartirse entre llamadas).
  const pos = new Float32Array(part.geometry.positions);
  for (let i = 1; i < pos.length; i += 3) pos[i] += dy;
  const box = { min: part.geometry.aabb.min.slice(), max: part.geometry.aabb.max.slice() };
  box.min[1] += dy;
  box.max[1] += dy;
  part.geometry = { ...part.geometry, positions: pos, aabb: box };
  if (part.motion !== undefined && part.motion !== null) part.motion.pivot[1] += dy;
}

// --- vano (cavidad que ocupa el hueco del capó) ----------------------------------------------
// Se marca hideBelowGround: en la vista de bajos (cámara por debajo del suelo) se oculta para
// poder ver el motor desde abajo, igual que el suelo del taller.

function buildBayWalls() {
  const b = createBuilder();
  const inside = [1.26, 0.5, 0];
  // Estaciones de la pared: unión de los quiebres del borde (rimY) y de la semianchura (rimHalfZ).
  const xs = [0.68, 0.9, 1.2, 1.4, 1.45, 1.5, 1.6, 1.65, 1.7, 1.78, 1.84];
  const zOuter = rimHalfZ(BAY.x0);
  const zInner = zOuter - 0.02;
  setMaterial(b, MAT.bayWall);
  // Paredes laterales (chapa interior del vano) siguiendo la caída del faldón y la cuña del morro.
  for (const side of [-1, 1]) {
    // La cuña del morro solo se modela hasta x = 1,40; a partir de ahí la pared sigue rimHalfZ(x).
    for (let i = 0; i < xs.length - 1; i++) {
      const xa = xs[i];
      const xb = xs[i + 1];
      const za = side * rimHalfZ(xa);
      const zb = side * rimHalfZ(xb);
      const zain = side * (rimHalfZ(xa) - 0.02);
      const zbin = side * (rimHalfZ(xb) - 0.02);
      // Cara interior de la pared.
      addQuad(b, [xa, BAY.floorY - 0.02, za], [xb, BAY.floorY - 0.02, zb], [xb, rimY(xb), zb], [xa, rimY(xa), za], inside);
      // Pestaña superior (grosor de chapa) hacia dentro.
      addQuad(b, [xa, rimY(xa), za], [xb, rimY(xb), zb], [xb, rimY(xb), zbin], [xa, rimY(xa), zain], [1.26, 0.2, side * 0.5]);
      addQuad(b, [xa, rimY(xa) - 0.014, zain], [xb, rimY(xb) - 0.014, zbin], [xb, rimY(xb), zbin], [xa, rimY(xa), zain], inside);
    }
    // Nervios estampados horizontales de la chapa (dos por lado), solo en el tramo recto.
    for (const y of [0.44, 0.57]) {
      addChamferBox(b, [1.09, y, side * (zOuter - 0.012)], [0.62, 0.034, 0.022], 0.008);
    }
    // Refuerzos verticales junto a las torretas (siguen la pared en x = 1,06 y 1,44).
    for (const x of [1.06, 1.44]) {
      addChamferBox(b, [x, 0.5, side * (rimHalfZ(x) - 0.012)], [0.03, 0.24, 0.02], 0.006);
    }
    // Tuercas remachadas de la pestaña del faldón (tres por lado) y arandelas de apoyo.
    for (const x of [0.86, 1.24, 1.62]) {
      addBolt(b, [x, rimY(x) - 0.006, side * (rimHalfZ(x) - 0.024)], "y", { radius: 0.0075, height: 0.007, washerRadius: 0.012, washerHeight: 0.0025, washerSegments: 16 });
    }
  }
  // Pared trasera (cowl) y delantera (soporte del radiador, estrecha en el morro).
  const zFront = rimHalfZ(BAY.x1);
  addQuad(b, [BAY.x0, BAY.floorY - 0.02, -zOuter], [BAY.x0, BAY.floorY - 0.02, zOuter], [BAY.x0, rimY(BAY.x0), zOuter], [BAY.x0, rimY(BAY.x0), -zOuter], inside);
  addQuad(b, [BAY.x0, rimY(BAY.x0), -zOuter], [BAY.x0, rimY(BAY.x0), zOuter], [BAY.x0 + 0.02, rimY(BAY.x0), zInner], [BAY.x0 + 0.02, rimY(BAY.x0), -zInner], [1.26, 0.2, 0]);
  addQuad(b, [BAY.x1, BAY.floorY - 0.02, -zFront], [BAY.x1, BAY.floorY - 0.02, zFront], [BAY.x1, rimY(BAY.x1), zFront], [BAY.x1, rimY(BAY.x1), -zFront], inside);
  // Ledge superior del soporte del radiador (deja ver una banda de chapa delante del radiador).
  addQuad(b, [BAY.x1 - 0.06, rimY(BAY.x1), -zFront], [BAY.x1, rimY(BAY.x1), -zFront], [BAY.x1, rimY(BAY.x1), zFront], [BAY.x1 - 0.06, rimY(BAY.x1), zFront], [1.26, 0.2, 0]);
  // Panel del cowl con dos resaltes y tuercas de fijación.
  addChamferBox(b, [BAY.x0 + 0.03, 0.8, 0], [0.03, 0.09, 1.36], 0.008);
  setMaterial(b, MAT.steelMid);
  for (const z of [-0.5, 0.5]) addBolt(b, [BAY.x0 + 0.05, 0.8, z], "x", { radius: 0.009, height: 0.008, washerRadius: 0.014, washerHeight: 0.003 });
  return makePart({
    id: "bay_vano",
    label: "Vano motor (ilustrativo)",
    cacheKey: "bay_vano",
    builder: b,
    color: C.bayWall,
    pickId: null,
    roughness: 0.82,
    metallic: 0.05,
    surface: S.painted,
    emissive: C.bayEmissive,
    hideBelowGround: true,
  });
}

// Juntas de goma del borde del vano (labio del capó): tapan la unión entre la cavidad y la chapa.
function buildBaySeals() {
  const b = createBuilder();
  setMaterial(b, MAT.seal);
  // Las juntas laterales siguen la cuña del hueco (rimHalfZ) y quedan 1 cm dentro de la pared
  // para no asomar por la carrocería en el morro.
  const xs = [0.68, 0.9, 1.2, 1.4, 1.5, 1.6, 1.7, 1.78, 1.84];
  for (const side of [-1, 1]) {
    const pts = xs.map((x) => [x, rimY(x) + 0.004, side * (rimHalfZ(x) - 0.014)]);
    addTube(b, pts, 0.012, { segments: 12 });
  }
  const z0 = rimHalfZ(BAY.x0);
  const z1 = rimHalfZ(BAY.x1) - 0.03;
  addTube(b, [[BAY.x0 + 0.004, rimY(BAY.x0) + 0.006, -z0], [BAY.x0 + 0.004, rimY(BAY.x0) + 0.006, 0], [BAY.x0 + 0.004, rimY(BAY.x0) + 0.006, z0]], 0.012, { segments: 12 });
  addTube(b, [[BAY.x1 - 0.012, rimY(BAY.x1) + 0.006, -z1], [BAY.x1 - 0.012, rimY(BAY.x1) + 0.006, 0], [BAY.x1 - 0.012, rimY(BAY.x1) + 0.006, z1]], 0.012, { segments: 12 });
  return makePart({
    id: "bay_juntas",
    label: "Juntas de goma del vano (ilustrativas)",
    cacheKey: "bay_juntas",
    builder: b,
    color: C.seal,
    pickId: null,
    roughness: 0.9,
    metallic: 0,
    surface: S.rubber,
    emissive: C.bayEmissive,
    hideBelowGround: true,
  });
}

function buildBayFloor() {
  const b = createBuilder();
  setMaterial(b, MAT.bayFloor);
  // Piso como tira de anchura variable que sigue la cuña del hueco (sin caras laterales: las
  // tapan las paredes, así no hay caras coplanares con ellas).
  const stations = [[0.7, 0], [1.4, 0], [1.5, 0], [1.6, 0], [1.7, 0], [1.78, 0], [1.82, 0]];
  const yTop = BAY.floorY;
  const yBot = BAY.floorY - 0.024;
  for (let i = 0; i < stations.length - 1; i++) {
    const xa = stations[i][0];
    const xb = stations[i + 1][0];
    const za = rimHalfZ(xa);
    const zb = rimHalfZ(xb);
    addQuad(b, [xa, yTop, za], [xb, yTop, zb], [xb, yTop, -zb], [xa, yTop, -za], [1.26, 0.9, 0]);
    addQuad(b, [xa, yBot, -za], [xb, yBot, -zb], [xb, yBot, zb], [xa, yBot, za], [1.26, 0.1, 0]);
  }
  // Tapas delantera y trasera del canto del piso.
  const zf = rimHalfZ(1.82);
  const zr = rimHalfZ(0.7);
  addQuad(b, [1.82, yBot, zf], [1.82, yBot, -zf], [1.82, yTop, -zf], [1.82, yTop, zf], [1.3, 0.5, 0]);
  addQuad(b, [0.7, yBot, -zr], [0.7, yBot, zr], [0.7, yTop, zr], [0.7, yTop, -zr], [1.2, 0.5, 0]);
  // Nervios del piso (longitudinales y transversales), dentro del tramo recto.
  for (const z of [-0.42, -0.14, 0.14, 0.42]) addChamferBox(b, [1.08, BAY.floorY + 0.004, z], [0.64, 0.012, 0.03], 0.004);
  for (const [x, half] of [[0.86, 0.72], [1.2, 0.72], [1.54, 0.6]]) addChamferBox(b, [x, BAY.floorY + 0.004, 0], [0.03, 0.012, half], 0.004);
  // Registros estampados del piso (dos tapas ciegas) y tornillos de fijación.
  for (const x of [1.02, 1.5]) {
    addChamferBox(b, [x, BAY.floorY + 0.002, -0.28], [0.14, 0.008, 0.1], 0.004);
    addChamferBox(b, [x, BAY.floorY + 0.002, 0.28], [0.14, 0.008, 0.1], 0.004);
  }
  setMaterial(b, MAT.steelDark);
  for (const [x, z] of [[0.95, -0.32], [1.09, -0.24], [1.43, 0.24], [1.57, 0.32]]) {
    addBolt(b, [x, BAY.floorY + 0.006, z], "y", { radius: 0.006, height: 0.005, washerRadius: 0.01, washerHeight: 0.002 });
  }
  return makePart({
    id: "bay_piso",
    label: "Piso del vano (ilustrativo)",
    cacheKey: "bay_piso",
    builder: b,
    color: C.bayFloor,
    pickId: null,
    roughness: 0.85,
    metallic: 0.05,
    surface: S.painted,
    emissive: C.bayEmissive,
    hideBelowGround: true,
  });
}

// --- radiador y soporte delantero -------------------------------------------------------------

function buildRadiator() {
  const b = createBuilder();
  // Radiador más estrecho y atrasado que en la pasada anterior: el hueco real del GLB se cierra
  // en cuña hacia el morro (m38/m15) y el radiador anterior (x = 1,79, z = ±0,63, tapón a y = 0,718)
  // asomaba por el parachoques/faro. Aquí cabe dentro de |z| ≤ 0,4625, x ≤ 1,742 y y ≤ 0,718.
  const x = 1.68;
  setMaterial(b, MAT.radiator);
  // Núcleo con aletas finas horizontales entre los dos depósitos laterales.
  addChamferBox(b, [x, 0.48, 0], [0.042, 0.3, 0.78], 0.01);
  setMaterial(b, MAT.fins);
  for (let i = 0; i < 28; i++) addBox(b, [x + 0.022, 0.338 + i * 0.0106, 0], [0.012, 0.0045, 0.76]);
  // Depósitos laterales (cajas redondeadas verticales) con resalte y tapones de drenaje. El tope
  // queda en y = 0,65 (1 cm por debajo del borde del vano: sin cara coplanar con el ledge).
  setMaterial(b, MAT.radiator);
  for (const side of [-1, 1]) {
    addChamferBox(b, [x, 0.475, side * 0.41], [0.07, 0.35, 0.085], 0.02);
    addChamferBox(b, [x + 0.01, 0.475, side * 0.41], [0.055, 0.2, 0.05], 0.014);
    setMaterial(b, MAT.plastic);
    addBolt(b, [x, 0.305, side * 0.41], "y", { radius: 0.01, height: 0.01, washerSegments: 16 });
    setMaterial(b, MAT.radiator);
  }
  // Sin tapón de radiador en el depósito izquierdo: en la unidad real el tapón amarillo está en
  // el cuello/vaso de refrigerante delantero derecho (pieza bay_deposito, GT-151).
  // Soportes superiores del radiador con tornillo y silentblock (z = ±0,28, dentro de la cuña).
  setMaterial(b, MAT.steelDark);
  for (const z of [-0.27, 0.27]) {
    addChamferBox(b, [x, 0.654, z], [0.06, 0.028, 0.08], 0.007);
    setMaterial(b, MAT.rubber);
    addRevolve(b, { center: [x, 0.636, z], axis: "y", segments: 18, profile: [[0, 0], [0.022, 0], [0.024, 0.004], [0.024, 0.012], [0, 0.012]] });
    setMaterial(b, MAT.steel);
    addBolt(b, [x, 0.668, z], "y", { radius: 0.008, height: 0.008, washerRadius: 0.013, washerHeight: 0.003 });
    setMaterial(b, MAT.steelDark);
  }
  // Bridas inferiores de apoyo (dos orejetas con tornillo), 1 mm sobre el piso (sin cara coplanar).
  for (const z of [-0.27, 0.27]) {
    addChamferBox(b, [x, 0.326, z], [0.07, 0.03, 0.07], 0.006);
  }
  setMaterial(b, MAT.steel);
  for (const z of [-0.27, 0.27]) addBolt(b, [x - 0.02, 0.341, z], "y", { radius: 0.007, height: 0.007, washerRadius: 0.011, washerHeight: 0.0025 });
  // GT-167: panal con canalones verticales en la cara frontal (entre las aletas horizontales) y
  // tapones de drenaje de latón con arandela de goma en la cara frontal de cada depósito.
  // Presentación: los canalones quedan por debajo de la zona de manguitos/abrazaderas (y ≤ 0,578)
  // y dentro de |z| ≤ 0,367; los tapones no pasan de x 1,726 ni de |z| 0,4525.
  setMaterial(b, MAT.fins);
  for (let i = 0; i < 13; i++) {
    const z = -0.36 + i * 0.06;
    addChamferBox(b, [1.7085, 0.458, z], [0.007, 0.24, 0.012], 0.002);
  }
  for (const side of [-1, 1]) {
    setMaterial(b, MAT.rubber);
    addWasher(b, [1.715, 0.345, side * 0.41], "x", 0.008, 0.016, 0.003, { segments: 16, bevel: 0.001 });
    setMaterial(b, MAT.brass);
    addBolt(b, [1.718, 0.345, side * 0.41], "x", { radius: 0.009, height: 0.008, theta0: 0.3 });
  }
  return makePart({
    id: "bay_radiador",
    label: "Radiador (ilustrativo)",
    cacheKey: "bay_radiador",
    builder: b,
    color: C.radiator,
    pickId: null,
    metallic: 0.45,
    roughness: 0.48,
    surface: S.castAlu,
    hideBelowGround: true,
  });
}


// --- ventilador del radiador (electroventilador, presentación; brecha B-01 de GT-163) ---------
// Va DETRÁS del radiador (su núcleo empieza en x = 1,659; soportes y bridas bajan a x = 1,645
// solo en z = ±0,27) y por delante del motor, en la banda libre por ENCIMA del filtro de aceite
// y de la unión (el filtro sobresale hasta x = 1,668 en z -0,24..-0,12, y ≤ 0,519), entre la caja
// de aire (z ≤ -0,319 en toda su altura) y la caja del resonador (z ≥ -0,045, y ≤ 0,519; su
// conducto corrugado pasa por debajo del ventilador): x 1,560..1,638, y 0,535..0,667,
// z -0,317..-0,173. Geometría procedural propia e ilustrativa, sin textos ni marcas:
// marco/carcasa rectangular, aro circular del conducto, buje con motor, 7 palas con torsión y
// 4 tirantes que sujetan el motor al aro, con 4 fijaciones.
const FAN = Object.freeze({ x: 1.619, y: 0.601, z: -0.245, halfW: 0.072, halfH: 0.066, border: 0.009, depth: 0.038, blades: 7 });

function buildRadiatorFan() {
  const b = createBuilder();
  const { x: cx, y: cy, z: cz, halfW, halfH, border, depth, blades } = FAN;
  // Marco/carcasa: cuatro travesaños achaflanados. Los horizontales van de ancho completo y los
  // laterales encajan entre ambos con 2 mm de solape (sin caras coplanares visibles).
  setMaterial(b, MAT.fan);
  addChamferBox(b, [cx, cy + halfH - border / 2, cz], [depth, border, halfW * 2], 0.003);
  addChamferBox(b, [cx, cy - halfH + border / 2, cz], [depth, border, halfW * 2], 0.003);
  const sideH = (halfH - border) * 2 + 0.002;
  for (const side of [-1, 1]) {
    addChamferBox(b, [cx, cy, cz + side * (halfW - border / 2)], [depth, sideH, border], 0.003);
  }
  // Aro circular del conducto (radio exterior 0,060: queda 3 mm encajado en el marco; radio
  // interior 0,045 para que las palas barran justo por dentro).
  addRevolve(b, {
    center: [1.613, cy, cz], axis: "x", segments: 36, closed: true,
    profile: [[0.045, -0.016], [0.058, -0.016], [0.06, -0.014], [0.06, 0.014], [0.058, 0.016], [0.045, 0.016]],
  });
  // Buje y cuerpo del motor eléctrico (acero oscuro), detrás del plano de las palas: la carcasa
  // cilíndrica sobresale hacia el motor y el buje termina en punta cónica.
  setMaterial(b, MAT.steelDark);
  addRevolve(b, {
    center: [1.56, cy, cz], axis: "x", segments: 24,
    profile: [
      [0, 0], [0.014, 0], [0.017, 0.003], [0.019, 0.008], [0.019, 0.038], [0.016, 0.043],
      [0.016, 0.047], [0.02, 0.049], [0.02, 0.053], [0.014, 0.058], [0.009, 0.061], [0, 0.061],
    ],
  });
  // Junta tórica de acero de la carcasa del motor.
  setMaterial(b, MAT.steel);
  addTorus(b, [1.583, cy, cz], "x", 0.019, 0.002, { segments: 20, tubeSegments: 6 });
  // 7 palas con torsión (más tendidas hacia la punta), sección hexagonal fina y leve barrido axial.
  setMaterial(b, MAT.fan);
  const stations = [
    { r: 0.014, chord: 0.014, pitch: 0.62, x: 1.605 },
    { r: 0.022, chord: 0.015, pitch: 0.58, x: 1.607 },
    { r: 0.03, chord: 0.0145, pitch: 0.52, x: 1.609 },
    { r: 0.038, chord: 0.0125, pitch: 0.46, x: 1.611 },
    { r: 0.044, chord: 0.0095, pitch: 0.4, x: 1.612 },
  ];
  for (let k = 0; k < blades; k++) {
    const th = 0.25 + (k * Math.PI * 2) / blades;
    const er = [0, Math.cos(th), Math.sin(th)];
    const et = [0, -Math.sin(th), Math.cos(th)];
    const rings = stations.map((st) => {
      const cp = Math.cos(st.pitch);
      const sp = Math.sin(st.pitch);
      const u = [sp, cp * et[1], cp * et[2]];
      const v = [cp, -sp * et[1], -sp * et[2]];
      const t = 0.0018;
      const section = [
        [-st.chord, 0],
        [-0.62 * st.chord, t],
        [0.45 * st.chord, 0.7 * t],
        [st.chord, 0],
        [0.45 * st.chord, -0.7 * t],
        [-0.62 * st.chord, -t],
      ];
      const base = [st.x, cy + er[1] * st.r, cz + er[2] * st.r];
      return section.map(([cu, cv]) => [
        base[0] + cu * u[0] + cv * v[0],
        base[1] + cu * u[1] + cv * v[1],
        base[2] + cu * u[2] + cv * v[2],
      ]);
    });
    addLoft(b, rings, { capStart: true, capEnd: true });
  }
  // 4 tirantes en los huecos entre palas: unen el buje con el aro (anclan el motor al conducto).
  setMaterial(b, MAT.steelDark);
  for (const a of [0.7, 2.49, 4.29, 6.08]) {
    const ey = Math.cos(a);
    const ez = Math.sin(a);
    addBeam(b, [1.6, cy + ey * 0.014, cz + ez * 0.014], [1.6, cy + ey * 0.054, cz + ez * 0.054], 0.005, 0.007);
  }
  // 4 fijaciones de acero en las esquinas del marco (cara hacia el motor).
  setMaterial(b, MAT.steel);
  const by = cy + halfH - border / 2;
  const bz = cz + halfW - border / 2;
  for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    addRevolve(b, {
      center: [cx - depth / 2, cy + sy * (by - cy), cz + sz * (bz - cz)], axis: "x", segments: 12,
      profile: [[0, -0.004], [0.003, -0.004], [0.004, -0.0028], [0.004, 0], [0, 0]],
    });
  }
  return makePart({
    id: "bay_ventilador",
    label: "Ventilador del radiador (ilustrativo)",
    cacheKey: "bay_ventilador",
    builder: b,
    color: C.fan,
    pickId: null,
    metallic: 0.08,
    roughness: 0.62,
    surface: S.plastic,
    hideBelowGround: true,
  });
}

// --- motor bóxer FA20 y componentes del vano --------------------------------------------------

// Rectángulo redondeado en el plano YZ (sección de un loft a lo largo de X).
function roundedSectionYZ(x, cy, cz, hy, hz, r, cornerSegments = 3) {
  const rr = Math.max(0.0005, Math.min(r, Math.min(hy, hz) * 0.95));
  const cs = Math.max(1, cornerSegments);
  const corners = [
    [cy + hy - rr, cz + hz - rr, 0],
    [cy - hy + rr, cz + hz - rr, Math.PI / 2],
    [cy - hy + rr, cz - hz + rr, Math.PI],
    [cy + hy - rr, cz - hz + rr, Math.PI * 1.5],
  ];
  const out = [];
  for (const [oy, oz, a0] of corners) {
    for (let k = 0; k <= cs; k++) {
      const a = a0 + (k / cs) * (Math.PI / 2);
      out.push([x, oy + Math.cos(a) * rr, oz + Math.sin(a) * rr]);
    }
  }
  return out;
}

function buildEngine(running) {
  const b = createBuilder();
  const cx = 1.1;
  // Bloque (cárter motor): sección redondeada, algo más estrecho en los extremos, aluminio fundido.
  setMaterial(b, MAT.castAlu);
  const blockRings = [
    roundedSectionYZ(0.845, 0.45, 0, 0.092, 0.17, 0.05, 5),
    roundedSectionYZ(0.9, 0.45, 0, 0.104, 0.2, 0.055, 5),
    roundedSectionYZ(1.1, 0.45, 0, 0.106, 0.205, 0.055, 5),
    roundedSectionYZ(1.3, 0.45, 0, 0.104, 0.2, 0.055, 5),
    roundedSectionYZ(1.35, 0.45, 0, 0.094, 0.175, 0.05, 5),
  ];
  addLoftRings(b, blockRings, true, true);
  // Bancadas de cilindros opuestos (bóxer) y culatas de aluminio con aletas de refrigeración.
  for (const side of [-1, 1]) {
    setMaterial(b, MAT.alu);
    addChamferBox(b, [cx, 0.535, side * 0.295], [0.43, 0.13, 0.21], 0.022);
    // Aletas de refrigeración en la cara exterior de la culata (bajo la tapa de balancines).
    for (let i = 0; i < 7; i++) {
      addChamferBox(b, [0.925 + i * 0.058, 0.505, side * 0.403], [0.018, 0.072, 0.02], 0.005);
    }
    // Costillas verticales de la bancada (entre el bloque y la culata).
    setMaterial(b, MAT.castAlu);
    for (let i = 0; i < 5; i++) {
      addChamferBox(b, [0.93 + i * 0.085, 0.47, side * 0.2], [0.024, 0.14, 0.02], 0.005);
    }
    // Tapones de galería (latón) en la cara inferior de la culata.
    setMaterial(b, MAT.brass);
    for (const x of [0.98, 1.1, 1.22]) {
      addRevolve(b, { center: [x, 0.468, side * 0.404], axis: "z", segments: 14, profile: [[0, 0], [0.013, 0], [0.015, 0.003], [0.015, 0.006], [0, 0.006]] });
    }
    // Soportes del motor (silentblocks) hacia los largueros del vano.
    setMaterial(b, MAT.steelDark);
    addChamferBox(b, [0.92, 0.435, side * 0.55], [0.085, 0.05, 0.34], 0.014);
    addChamferBox(b, [0.92, 0.4, side * 0.5], [0.1, 0.075, 0.1], 0.012);
    setMaterial(b, MAT.rubber);
    addRevolve(b, {
      center: [0.92, 0.375, side * 0.5], axis: "y", segments: 22,
      profile: [[0, 0], [0.036, 0], [0.04, 0.006], [0.04, 0.03], [0.034, 0.036], [0, 0.036]],
    });
    setMaterial(b, MAT.steel);
    addBolt(b, [0.92, 0.46, side * 0.72], "y", { radius: 0.01, height: 0.01, washerRadius: 0.016, washerHeight: 0.004 });
    addBolt(b, [0.92, 0.425, side * 0.6], "y", { radius: 0.009, height: 0.009, washerRadius: 0.014, washerHeight: 0.003 });
  }
  // Brida inferior (asiento del cárter de aceite) y refuerzo delantero.
  setMaterial(b, MAT.castAlu);
  addChamferBox(b, [cx, 0.34, 0], [0.53, 0.03, 0.41], 0.012);
  addChamferBox(b, [0.86, 0.38, 0], [0.05, 0.09, 0.2], 0.012);
  // Brida trasera (campana del cambio): une el bloque con la caja, dentro del vano.
  setMaterial(b, MAT.aluDark);
  addChamferBox(b, [0.8, 0.45, 0], [0.06, 0.2, 0.3], 0.03);
  // Sensor de detonación bajo la admisión, con conector y latiguillo.
  setMaterial(b, MAT.steelMid);
  addRevolve(b, { center: [1.17, 0.552, -0.12], axis: "y", segments: 16, profile: [[0, 0], [0.011, 0], [0.013, 0.004], [0.013, 0.012], [0.009, 0.016], [0, 0.016]] });
  setMaterial(b, MAT.plastic);
  addChamferBox(b, [1.17, 0.576, -0.12], [0.018, 0.016, 0.014], 0.003);
  setMaterial(b, MAT.hose);
  addTube(b, [[1.17, 0.585, -0.12], [1.14, 0.602, -0.135], [1.1, 0.612, -0.165], [1.07, 0.618, -0.19]], 0.003, { segments: 6 });
  // GT-167: nervios verticales y larguero inferior en la falda del bloque, dos nervios por culata,
  // tapones de galería en los costados del bloque y tornillería trasera de la campana.
  for (const side of [-1, 1]) {
    setMaterial(b, MAT.castAlu);
    for (const x of [0.9725, 1.0575, 1.1425, 1.2275]) addChamferBox(b, [x, 0.405, side * 0.209], [0.022, 0.1, 0.016], 0.004);
    addChamferBox(b, [1.11, 0.362, side * 0.209], [0.42, 0.02, 0.014], 0.004);
    setMaterial(b, MAT.alu);
    for (const x of [0.91, 1.3]) addChamferBox(b, [x, 0.53, side * 0.403], [0.016, 0.1, 0.018], 0.004);
    setMaterial(b, MAT.brass);
    for (const x of [0.97, 1.11, 1.25]) {
      addRevolve(b, {
        center: [x, 0.415, side === 1 ? 0.204 : -0.214], axis: "z", segments: 14,
        profile: side === 1
          ? [[0, 0], [0.013, 0], [0.013, 0.002], [0.017, 0.003], [0.019, 0.006], [0.019, 0.01], [0, 0.01]]
          : [[0, 0], [0.019, 0], [0.019, 0.004], [0.017, 0.007], [0.013, 0.008], [0.013, 0.01], [0, 0.01]],
      });
    }
  }
  setMaterial(b, MAT.steel);
  for (const y of [0.42, 0.48]) for (const z of [-0.09, 0.09]) {
    addBolt(b, [0.76, y, z], "x", { radius: 0.008, height: 0.008, washerRadius: 0.012, washerHeight: 0.003 });
  }
  const emissive = running === true ? [0.14, 0.055, 0.015] : [0, 0, 0];
  return makePart({
    id: "bay_motor",
    label: "Motor FA20 (ilustrativo)",
    cacheKey: "bay_motor",
    builder: b,
    color: C.alu,
    pickId: "motor",
    metallic: 0.55,
    roughness: 0.42,
    surface: S.castAlu,
    emissive,
  });
}

// Loft de anillos (lista de puntos) con tapas opcionales (usado por bloque y tapa de distribución).
function addLoftRings(b, rings, capStart, capEnd) {
  const n = rings[0].length;
  const centroidOf = (ring) => {
    let x = 0, y = 0, z = 0;
    for (const p of ring) { x += p[0]; y += p[1]; z += p[2]; }
    return [x / ring.length, y / ring.length, z / ring.length];
  };
  const centroids = rings.map(centroidOf);
  for (let i = 0; i < rings.length - 1; i++) {
    const mid = [(centroids[i][0] + centroids[i + 1][0]) / 2, (centroids[i][1] + centroids[i + 1][1]) / 2, (centroids[i][2] + centroids[i + 1][2]) / 2];
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      addQuad(b, rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j], mid);
    }
  }
  if (capStart && rings.length > 1) addOrientedFan(b, centroids[0], rings[0], [centroids[0][0] - 1, centroids[0][1], centroids[0][2]]);
  if (capEnd && rings.length > 1) addOrientedFan(b, centroids[rings.length - 1], rings[rings.length - 1], [centroids[rings.length - 1][0] + 1, centroids[rings.length - 1][1], centroids[rings.length - 1][2]]);
}

function buildEngineCovers() {
  const b = createBuilder();
  // Tapas de balancines de plástico negro, bajas y en su mayor parte ocultas bajo el colector y
  // los conductos (como en las fotos de la unidad, GT-151): junta de goma, cuerpo, resalte,
  // 2 bobinas de bujía por bancada (4 en total), canal de cables, PCV en la izquierda y tornillería.
  for (const side of [-1, 1]) {
    const zc = side * 0.39;
    // Brida perimetral (junta de goma) sobre la culata.
    setMaterial(b, MAT.rubber);
    addChamferBox(b, [1.095, 0.604, zc], [0.43, 0.016, 0.16], 0.008);
    // Cuerpo de la tapa (plástico moldeado) y resalte central.
    setMaterial(b, MAT.cover);
    addChamferBox(b, [1.095, 0.632, zc], [0.4, 0.04, 0.15], 0.016);
    addChamferBox(b, [1.095, 0.656, zc], [0.32, 0.016, 0.07], 0.008);
    for (const dz of [-0.024, 0.024]) addChamferBox(b, [1.095, 0.663, zc + dz], [0.28, 0.006, 0.01], 0.002);
    // Dos bobinas de bujía por bancada (cuatro en total): cuerpo, zapatilla de goma, conector y
    // latiguillo hasta el canal de cables.
    for (const x of [1.02, 1.17]) {
      setMaterial(b, MAT.plasticGray);
      addRevolve(b, {
        center: [x, 0.662, zc], axis: "y", segments: 20,
        profile: [[0, 0], [0.02, 0], [0.024, 0.006], [0.024, 0.018], [0.018, 0.024], [0.012, 0.027], [0.012, 0.036], [0, 0.036]],
      });
      setMaterial(b, MAT.rubber);
      addRevolve(b, { center: [x, 0.662, zc], axis: "y", segments: 18, closed: true, profile: [[0.0235, 0.004], [0.0252, 0.006], [0.0252, 0.012], [0.0235, 0.014]] });
      setMaterial(b, MAT.plastic);
      addChamferBox(b, [x, 0.684, zc - side * 0.026], [0.018, 0.014, 0.02], 0.003);
      setMaterial(b, MAT.hose);
      addTube(b, [[x, 0.682, zc - side * 0.036], [x + 0.004, 0.672, zc - side * 0.056], [x + 0.012, 0.658, zc - side * 0.07]], 0.003, { segments: 6 });
      setMaterial(b, MAT.steel);
      addBolt(b, [x, 0.698, zc], "y", { radius: 0.0055, height: 0.005, washerSegments: 12 });
    }
    // Canal de cables longitudinal junto al borde interior de la tapa.
    setMaterial(b, MAT.plastic);
    addChamferBox(b, [1.095, 0.646, zc - side * 0.064], [0.3, 0.012, 0.018], 0.004);
    // Tornillos perimetrales de la tapa (con arandela).
    setMaterial(b, MAT.steel);
    for (const x of [0.91, 1.095, 1.28]) {
      for (const dz of [-0.058, 0.058]) addBolt(b, [x, 0.622, zc + dz], "y", { radius: 0.006, height: 0.006, washerRadius: 0.009, washerHeight: 0.002 });
    }
    if (side === -1) {
      // Válvula PCV en la tapa izquierda con manguito en codo hacia la admisión.
      setMaterial(b, MAT.steelMid);
      addRevolve(b, { center: [0.93, 0.66, -0.32], axis: "y", segments: 18, profile: [[0, 0], [0.013, 0], [0.015, 0.004], [0.015, 0.02], [0.011, 0.024], [0.008, 0.032], [0, 0.032]] });
      setMaterial(b, MAT.hose);
      addTube(b, [[0.93, 0.69, -0.32], [0.936, 0.704, -0.28], [0.955, 0.704, -0.2], [0.99, 0.69, -0.12]], 0.006, { segments: 10 });
    }
  }
  // GT-167: nervios moldeados transversales y longitudinales, zócalo oscuro y orejeta con tornillo
  // en las bobinas (se omite la orejeta de la bobina derecha delantera, bajo el cable del borne).
  for (const side of [-1, 1]) {
    const zc = side * 0.39;
    setMaterial(b, MAT.cover);
    for (const x of side === -1 ? [0.955, 1.2] : [1.235]) addChamferBox(b, [x, 0.662, zc], [0.014, 0.03, 0.124], 0.004);
    for (const dz of [-0.05, 0.05]) addChamferBox(b, [1.0725, 0.6555, zc + dz], [0.235, 0.007, 0.008], 0.002);
    for (const x of [1.02, 1.17]) {
      setMaterial(b, MAT.hole);
      addBox(b, [x, 0.684, zc - side * 0.0368], [0.011, 0.007, 0.0025]);
      setMaterial(b, MAT.cover);
      addChamferBox(b, [x, 0.6925, zc - side * 0.024], [0.009, 0.004, 0.011], 0.0015);
      if (side === 1 && x === 1.02) continue;
      addChamferBox(b, [x, 0.6715, zc + side * 0.029], [0.014, 0.007, 0.014], 0.003);
      setMaterial(b, MAT.steel);
      addBolt(b, [x, 0.675, zc + side * 0.029], "y", { radius: 0.004, height: 0.004, washerSegments: 12 });
    }
  }
  return makePart({
    id: "bay_motor_tapas",
    label: "Tapas de balancines (ilustrativo)",
    cacheKey: "bay_motor_tapas",
    builder: b,
    color: C.cover,
    pickId: "motor",
    metallic: 0.08,
    roughness: 0.55,
    surface: S.plastic,
  });
}

function addCoilSpring(b, cx, cy, cz, axis, radius, turns, length, wire, steps = 36) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * turns * Math.PI * 2;
    const h = (t - 0.5) * length;
    if (axis === "z") pts.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, cz + h]);
    else pts.push([cx + Math.cos(a) * radius, cy + h, cz + Math.sin(a) * radius]);
  }
  addTube(b, pts, wire, { segments: 6 });
}

function buildIntake() {
  const b = createBuilder();
  // Colector de admisión de plástico negro (FA20, GT-162): cámara abultada centrada y ancha en Z,
  // tapa superior moldeada TRANSVERSAL (más ancha que profunda, como en las fotos de la unidad) con
  // resalte central y panel genérico sin texto ni logotipo; 4 conductos curvos y gruesos (2 por
  // bancada) con brida y tornillería; cuerpo de mariposa de aluminio con actuador y conducto de
  // admisión corrugado de gran diámetro que baja desde la mariposa y gira hacia la caja de aire
  // (delantera izquierda) por delante del motor. Todo ilustrativo y sin textos de marca.
  setMaterial(b, MAT.plastic);
  const plenumRings = [
    roundedSectionYZ(0.925, 0.738, 0, 0.03, 0.085, 0.026, 4),
    roundedSectionYZ(0.975, 0.742, 0, 0.058, 0.158, 0.05, 5),
    roundedSectionYZ(1.07, 0.745, 0, 0.07, 0.185, 0.06, 6),
    roundedSectionYZ(1.16, 0.742, 0, 0.06, 0.166, 0.052, 5),
    roundedSectionYZ(1.205, 0.738, 0, 0.034, 0.095, 0.03, 4),
  ];
  addLoftRings(b, plenumRings, true, true);
  // Tapa moldeada superior transversal: placa de base, resalte central abultado con nervios.
  addChamferBox(b, [1.065, 0.806, 0], [0.225, 0.034, 0.35], 0.014);
  addChamferBox(b, [1.065, 0.833, 0], [0.165, 0.036, 0.24], 0.012);
  for (const x of [1.02, 1.065, 1.11]) {
    for (const z of [-0.098, 0.098]) addChamferBox(b, [x, 0.8505, z], [0.014, 0.005, 0.024], 0.002);
  }
  // Panel genérico moldeado en el resalte (sin texto ni marca).
  setMaterial(b, MAT.plasticGray);
  addChamferBox(b, [1.06, 0.853, 0], [0.1, 0.005, 0.15], 0.002);
  setMaterial(b, MAT.steelMid);
  for (const side of [-1, 1]) for (const x of [0.985, 1.145]) {
    addBolt(b, [x, 0.825, side * 0.152], "y", { radius: 0.0065, height: 0.005, washerRadius: 0.011, washerHeight: 0.002 });
  }
  // Cuatro conductos curvos y gruesos (dos por bancada) hacia las culatas, con brida y tornillos.
  setMaterial(b, MAT.plastic);
  for (const side of [-1, 1]) {
    for (const x of [0.99, 1.16]) {
      addTube(b, [
        [x, 0.732, side * 0.125],
        [x, 0.734, side * 0.172],
        [x, 0.722, side * 0.214],
        [x, 0.69, side * 0.248],
        [x, 0.655, side * 0.263],
        [x, 0.63, side * 0.27],
      ], 0.036, { segments: 20 });
      addChamferBox(b, [x, 0.6, side * 0.276], [0.078, 0.02, 0.03], 0.006);
      setMaterial(b, MAT.steel);
      for (const dz of [-0.025, 0.025]) addBolt(b, [x + dz, 0.612, side * 0.276], "y", { radius: 0.0055, height: 0.006, washerRadius: 0.009, washerHeight: 0.002 });
      setMaterial(b, MAT.plastic);
    }
  }
  // Cuello y cuerpo de mariposa (aluminio) en el centro-delante del colector.
  addTube(b, [[1.2, 0.735, 0], [1.245, 0.715, 0], [1.292, 0.7, 0]], 0.048, { segments: 20, radii: [0.054, 0.047, 0.052] });
  setMaterial(b, MAT.aluLight);
  addRevolve(b, {
    center: [1.292, 0.7, 0], axis: "x", segments: 36,
    profile: [
      [0, 0], [0.046, 0], [0.052, 0.006], [0.052, 0.014], [0.044, 0.018], [0.044, 0.048],
      [0.054, 0.052], [0.054, 0.064], [0.048, 0.068], [0, 0.068],
    ],
  });
  setMaterial(b, MAT.steelMid);
  addTube(b, [[1.326, 0.7, -0.048], [1.326, 0.7, 0.048]], 0.004, { segments: 10 });
  // Actuador de la mariposa (caja negra en el lado derecho, visible) con conector.
  setMaterial(b, MAT.plastic);
  addChamferBox(b, [1.315, 0.757, 0.042], [0.05, 0.036, 0.044], 0.008);
  addChamferBox(b, [1.315, 0.748, 0.069], [0.02, 0.016, 0.016], 0.003);
  setMaterial(b, MAT.steel);
  for (const dz of [-0.036, 0.036]) addBolt(b, [1.364, 0.7, dz], "x", { radius: 0.0075, height: 0.007, washerRadius: 0.011, washerHeight: 0.003 });
  for (const dy of [0.036, -0.036]) addBolt(b, [1.344, 0.7 + dy, -0.04], "x", { radius: 0.0065, height: 0.006, washerRadius: 0.01, washerHeight: 0.0025 });
  // Conducto de admisión corrugado (gran diámetro, con fuelles) desde la mariposa: baja y barre en
  // curva por delante del motor hasta la boca de la caja de aire delantera izquierda, pasando por
  // encima de la unión/filtro (sin tocarlos).
  setMaterial(b, MAT.rubber);
  addCorrugatedTube(b, [
    [1.36, 0.7, 0.0],
    [1.392, 0.701, -0.004],
    [1.422, 0.685, -0.03],
    [1.444, 0.648, -0.075],
    [1.456, 0.612, -0.135],
    [1.466, 0.588, -0.205],
    [1.476, 0.578, -0.275],
    [1.49, 0.577, -0.335],
  ], { count: 52, segments: 20, base: 0.048, amp: 0.008, flatEnds: 3 });
  return makePart({
    id: "bay_motor_admision",
    label: "Colector de admisión (ilustrativo)",
    cacheKey: "bay_motor_admision",
    builder: b,
    color: C.plastic,
    pickId: "motor",
    metallic: 0.06,
    roughness: 0.52,
    surface: S.plastic,
  });
}

function buildEngineFront() {
  const b = createBuilder();
  // Tapa de distribución (aluminio) en el frente del motor, con forma redondeada, nervios,
  // retén del cigüeñal, tornillos perimetrales y el soporte del filtro de aceite.
  setMaterial(b, MAT.aluLight);
  const rings = [
    roundedSectionYZ(1.36, 0.463, 0, 0.168, 0.325, 0.09, 6),
    roundedSectionYZ(1.41, 0.463, 0, 0.166, 0.322, 0.09, 6),
    roundedSectionYZ(1.43, 0.463, 0, 0.154, 0.305, 0.085, 6),
    roundedSectionYZ(1.44, 0.463, 0, 0.14, 0.29, 0.08, 6),
  ];
  addLoftRings(b, rings, false, true);
  // Nervios radiales de la tapa.
  for (const z of [-0.19, -0.06, 0.07, 0.24]) addChamferBox(b, [1.445, 0.47, z], [0.012, 0.2, 0.028], 0.004);
  addChamferBox(b, [1.445, 0.545, 0], [0.012, 0.03, 0.46], 0.005);
  for (const z of [-0.135, 0.145]) addChamferBox(b, [1.445, 0.385, z], [0.012, 0.07, 0.024], 0.004);
  // Caja del termostato (arriba a la izquierda) y bomba de agua (abajo a la derecha).
  setMaterial(b, MAT.aluDark);
  addChamferBox(b, [1.425, 0.598, -0.18], [0.06, 0.075, 0.085], 0.016);
  setMaterial(b, MAT.alu);
  addChamferBox(b, [1.425, 0.36, 0.29], [0.055, 0.07, 0.08], 0.014);
  // Interruptor de presión de aceite (lado izquierdo) con conector.
  setMaterial(b, MAT.steelMid);
  addRevolve(b, { center: [1.438, 0.405, -0.155], axis: "x", segments: 18, profile: [[0, 0], [0.012, 0], [0.013, 0.004], [0.013, 0.02], [0.009, 0.026], [0, 0.026]] });
  setMaterial(b, MAT.plastic);
  addChamferBox(b, [1.468, 0.405, -0.155], [0.016, 0.018, 0.014], 0.003);
  // Retén del cigüeñal (jefe circular) en la parte baja central, con labio de goma.
  setMaterial(b, MAT.steelDark);
  addRevolve(b, {
    center: [1.43, 0.325, 0], axis: "x", segments: 32,
    profile: [[0.03, 0], [0.056, 0], [0.06, 0.006], [0.06, 0.019], [0.054, 0.024], [0.034, 0.024], [0.03, 0.018]],
  });
  setMaterial(b, MAT.rubber);
  addTorus(b, [1.446, 0.325, 0], "x", 0.036, 0.0035, { segments: 28, tubeSegments: 8 });
  // Tornillos perimetrales de la tapa de distribución.
  setMaterial(b, MAT.steel);
  for (const [y, z] of [[0.34, -0.27], [0.34, 0.27], [0.47, -0.305], [0.47, 0.305], [0.59, -0.26], [0.59, 0.26], [0.605, -0.12], [0.605, 0.12], [0.32, -0.13], [0.32, 0.12], [0.43, -0.3], [0.43, 0.3]]) {
    addBolt(b, [1.441, y, z], "x", { radius: 0.0075, height: 0.008, washerRadius: 0.0115, washerHeight: 0.003 });
  }
  // Soporte del filtro: jefe mecanizado en el lado derecho del frente (donde asienta la unión).
  setMaterial(b, MAT.aluLight);
  addRevolve(b, {
    center: [1.435, FILTER_AXIS.y, FILTER_AXIS.z], axis: "x", segments: 40,
    profile: [[0, 0], [0.086, 0], [0.09, 0.006], [0.09, 0.036], [0.082, 0.046], [0.07, 0.05], [0, 0.05]],
  });
  setMaterial(b, MAT.steel);
  for (const a of [0.8, 2.35, 3.93, 5.48]) {
    addBolt(b, [1.482, FILTER_AXIS.y + Math.sin(a) * 0.074, FILTER_AXIS.z + Math.cos(a) * 0.074], "x", { radius: 0.007, height: 0.008, washerRadius: 0.0105, washerHeight: 0.0025 });
  }
  // GT-167: nervios verticales y transversal en el frente, dos nervios superiores siguiendo la
  // caída de la tapa y cuatro tornillos alrededor del retén (fuera de su radio y por detrás de la
  // cara posterior de la polea del cigüeñal).
  setMaterial(b, MAT.aluLight);
  for (const z of [0.105, 0.19]) addChamferBox(b, [1.445, 0.52, z], [0.012, 0.13, 0.02], 0.004);
  addChamferBox(b, [1.445, 0.585, 0.145], [0.012, 0.02, 0.12], 0.004);
  for (const z of [0.04, 0.18]) addBeam(b, [1.378, 0.6305, z], [1.436, 0.606, z], 0.016, 0.008);
  setMaterial(b, MAT.steel);
  for (const a of [0.62, 1.12, 2.02, 2.52]) {
    addBolt(b, [1.4395, 0.325 + Math.sin(a) * 0.072, Math.cos(a) * 0.072], "x", { radius: 0.006, height: 0.006, washerRadius: 0.0095, washerHeight: 0.0025 });
  }
  return makePart({
    id: "bay_motor_frente",
    label: "Tapa de distribución (ilustrativa)",
    cacheKey: "bay_motor_frente",
    builder: b,
    color: C.aluLight,
    pickId: "motor",
    metallic: 0.55,
    roughness: 0.4,
    surface: S.castAlu,
  });
}

function pulleyProfile(radius, halfLen, grooves) {
  const hub = radius * 0.34;
  const profile = [
    [0, -halfLen],
    [hub, -halfLen],
    [hub, -halfLen * 0.55],
    [radius * 0.96, -halfLen * 0.5],
  ];
  const rimStart = -halfLen * 0.5;
  const rimEnd = halfLen * 0.5;
  const span = rimEnd - rimStart;
  const count = Math.max(1, grooves);
  for (let g = 0; g < count; g++) {
    const a = rimStart + (g / count) * span;
    const b = rimStart + ((g + 1) / count) * span;
    const step = b - a;
    profile.push([radius * 0.9, a + step * 0.22]);
    profile.push([radius * 0.9, a + step * 0.74]);
    profile.push([radius, b - step * 0.14]);
  }
  profile.push([radius * 0.88, halfLen * 0.58]);
  profile.push([hub, halfLen * 0.55]);
  profile.push([hub, halfLen]);
  profile.push([0, halfLen]);
  return profile;
}

// Poleas del motor en el plano de la correa (x ≈ 1,48): cigüeñal, alternador (DERECHA, +z) y
// rodillo tensor (entre ambos, también a la derecha; el lado izquierdo queda para el filtro/unión).
const PULLEYS = Object.freeze([
  Object.freeze({ y: 0.325, z: 0, r: 0.084, halfLen: 0.024, grooves: 5, segments: 56 }),
  Object.freeze({ y: 0.585, z: 0.3, r: 0.05, halfLen: 0.018, grooves: 3, segments: 42 }),
  Object.freeze({ y: 0.49, z: 0.17, r: 0.044, halfLen: 0.016, grooves: 2, segments: 36 }),
]);
const PULLEY_X = 1.482;

function buildPulleys() {
  const b = createBuilder();
  for (const p of PULLEYS) {
    // GT-167: cubo trasero/delantero en acero oscuro y corona con gargantas en acero medio. Los
    // sub-perfiles comparten los puntos de corte: mismas bandas y mismos triángulos que antes.
    const prof = pulleyProfile(p.r, p.halfLen, p.grooves);
    const rimStart = 3;
    const rimEnd = 3 + p.grooves * 3;
    setMaterial(b, MAT.steelDark);
    addRevolve(b, { center: [PULLEY_X, p.y, p.z], axis: "x", segments: p.segments, profile: prof.slice(0, rimStart + 1) });
    setMaterial(b, MAT.steelMid);
    addRevolve(b, { center: [PULLEY_X, p.y, p.z], axis: "x", segments: p.segments, profile: prof.slice(rimStart, rimEnd + 1) });
    setMaterial(b, MAT.steelDark);
    addRevolve(b, { center: [PULLEY_X, p.y, p.z], axis: "x", segments: p.segments, profile: prof.slice(rimEnd) });
    if (p.grooves === 5) {
      // Aligeramientos de la polea del cigüeñal (taladros oscuros en la cara).
      setMaterial(b, MAT.hole);
      for (const a of [0.55, 2.12, 3.69, 5.26]) {
        addRevolve(b, {
          center: [PULLEY_X + p.halfLen + 0.0005, p.y + Math.sin(a) * 0.048, p.z + Math.cos(a) * 0.048],
          axis: "x", segments: 16,
          profile: [[0, 0], [0.011, 0], [0.011, 0.0015], [0, 0.0015]],
        });
      }
      // GT-167: dos marcas mecanizadas en la cara del cubo, fuera de la arandela del tornillo.
      setMaterial(b, MAT.hole);
      for (const side of [-1, 1]) {
        addRevolve(b, { center: [PULLEY_X + p.halfLen - 0.0004, p.y + 0.0085, p.z + side * 0.0219], axis: "x", segments: 12, profile: [[0, 0], [0.0028, 0], [0.0028, 0.0016], [0, 0.0016]] });
      }
    }
    setMaterial(b, MAT.steel);
    addBolt(b, [PULLEY_X + p.halfLen + 0.002, p.y, p.z], "x", { radius: Math.max(0.009, p.r * 0.16), height: 0.01, washerRadius: p.r * 0.24, washerHeight: 0.004, washerSegments: 18 });
  }
  // Eje del cigüeñal hacia la tapa (radio pequeño entre polea y retén).
  setMaterial(b, MAT.steelDark);
  addRevolve(b, { center: [1.43, 0.325, 0], axis: "x", segments: 28, profile: [[0, 0], [0.034, 0], [0.034, PULLEY_X - 1.43 - 0.024], [0, PULLEY_X - 1.43 - 0.024]] });
  return makePart({
    id: "bay_motor_poleas",
    label: "Poleas del motor (ilustrativas)",
    cacheKey: "bay_motor_poleas",
    builder: b,
    color: C.steelDark,
    pickId: "motor",
    metallic: 0.6,
    roughness: 0.38,
    surface: S.brushed,
  });
}

// Contorno convexo (2D) de un conjunto de círculos (y, z, r): envolvente de la correa.
function beltHull(circles, samples = 28) {
  const pts = [];
  for (const c of circles) {
    for (let i = 0; i < samples; i++) {
      const a = (i / samples) * Math.PI * 2;
      pts.push([c.y + Math.sin(a) * c.r, c.z + Math.cos(a) * c.r]);
    }
  }
  pts.sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]));
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

function buildBelt() {
  const b = createBuilder();
  setMaterial(b, MAT.belt);
  // Correa poly-V: lazo cerrado alrededor de las poleas (cigüeñal, alternador y tensor).
  const hull = beltHull(PULLEYS.map((p) => ({ y: p.y, z: p.z, r: p.r * 0.9 + 0.006 })));
  const pts = hull.map((p) => [PULLEY_X, p[0], p[1]]);
  pts.push([PULLEY_X, hull[0][0], hull[0][1]]);
  addTube(b, pts, 0.012, { segments: 12, capStart: false, capEnd: false });
  // Nervio interior de la correa (más fino, en el borde del lazo).
  return makePart({
    id: "bay_motor_correa",
    label: "Correa de accesorios (ilustrativa)",
    cacheKey: "bay_motor_correa",
    builder: b,
    color: C.belt,
    pickId: null,
    metallic: 0.05,
    roughness: 0.88,
    surface: S.rubber,
  });
}

function buildExhaustDetails() {
  const b = createBuilder();
  // Colectores de escape (fundición oxidada): brida en la culata con tuercas de latón, dos
  // conductos por lado que bajan y se unen en un colector común bajo la culata, dentro del vano.
  for (const side of [-1, 1]) {
    for (const x of [0.98, 1.16]) {
      setMaterial(b, MAT.exhaust);
      addChamferBox(b, [x, 0.48, side * 0.415], [0.07, 0.09, 0.02], 0.008);
      addTube(b, [
        [x, 0.48, side * 0.42],
        [x, 0.455, side * 0.47],
        [x - 0.03, 0.415, side * 0.5],
        [x - 0.08, 0.385, side * 0.5],
        [x - 0.14, 0.375, side * 0.47],
      ], 0.024, { segments: 20 });
      setMaterial(b, MAT.brass);
      for (const dx of [-0.022, 0.022]) {
        addBolt(b, [x + dx, 0.506, side * 0.43], "z", { radius: 0.006, height: 0.006, washerSegments: 14 });
      }
    }
    setMaterial(b, MAT.castIron);
    addTube(b, [
      [1.0, 0.378, side * 0.47],
      [0.9, 0.365, side * 0.46],
      [0.81, 0.35, side * 0.43],
      [0.74, 0.325, side * 0.38],
      [0.725, 0.31, side * 0.34],
    ], 0.031, { segments: 22 });
  }
  // GT-167: pantallas térmicas sobre los colectores con refuerzo, soportes y tornillos, collares
  // de soldadura en los conductos, tuercas inferiores de brida y toma de sonda roscada.
  for (const side of [-1, 1]) {
    setMaterial(b, MAT.steelMid);
    addChamferBox(b, [1.04, 0.43, side * 0.455], [0.11, 0.008, 0.1], 0.003);
    addChamferBox(b, [1.04, 0.4225, side * 0.455], [0.1, 0.006, 0.02], 0.002);
    setMaterial(b, MAT.steelDark);
    for (const x of [0.99, 1.09]) addChamferBox(b, [x, 0.413, side * 0.455], [0.014, 0.028, 0.06], 0.003);
    setMaterial(b, MAT.steel);
    for (const x of [0.99, 1.09]) addBolt(b, [x, 0.434, side * 0.485], "y", { radius: 0.005, height: 0.004, washerRadius: 0.008, washerHeight: 0.002 });
  }
  setMaterial(b, MAT.steelMid);
  addWasher(b, [0.986, 0.3762, 0.469], "x", 0.0312, 0.0362, 0.012, { segments: 22, bevel: 0.0015 });
  addWasher(b, [0.986, 0.3762, -0.4686], "x", 0.0312, 0.0362, 0.012, { segments: 22, bevel: 0.0015 });
  setMaterial(b, MAT.brass);
  addBolt(b, [1.002, 0.455, 0.425], "z", { radius: 0.0055, height: 0.006, theta0: 0.3 });
  addBolt(b, [1.002, 0.455, -0.431], "z", { radius: 0.0055, height: 0.006, theta0: 0.3 });
  for (const x of [1.138, 1.182]) addBolt(b, [x, 0.455, 0.425], "z", { radius: 0.0055, height: 0.006, theta0: 0.3 });
  setMaterial(b, MAT.steelMid);
  addRevolve(b, { center: [0.84, 0.383, -0.44], axis: "y", segments: 6, theta0: 0.26, profile: [[0, 0], [0.012, 0], [0.012, 0.014], [0.009, 0.018], [0, 0.018]] });
  return makePart({
    id: "bay_motor_escape",
    label: "Colectores de escape (ilustrativos)",
    cacheKey: "bay_motor_escape",
    builder: b,
    color: C.exhaust,
    pickId: null,
    metallic: 0.35,
    roughness: 0.72,
    surface: S.castAlu,
  });
}

// Caja de aire (DELANTERA IZQUIERDA, delante de la torreta izquierda, junto al faro): volumen
// mayor, tapa nervada gris oscuro con cierres metálicos, salida al conducto corrugado y soporte
// al piso del vano (no flota).
function buildAirbox() {
  const b = createBuilder();
  setMaterial(b, MAT.plastic);
  // Cuerpo x 1,41..1,605, y 0,478..0,634, z −0,549..−0,335 (dentro de la cuña del hueco).
  addChamferBox(b, [1.5075, 0.556, -0.442], [0.195, 0.156, 0.214], 0.03);
  setMaterial(b, MAT.plasticGray);
  // Tapa gris oscuro x 1,40..1,615, y 0,638..0,686, z −0,554..−0,33, con domo bajo y tres nervios
  // longitudinales suaves (relieve de ~7 mm, como la tapa moldeada de la foto; sin rejilla).
  addChamferBox(b, [1.5075, 0.662, -0.442], [0.215, 0.048, 0.224], 0.024);
  addChamferBox(b, [1.5075, 0.691, -0.442], [0.16, 0.014, 0.17], 0.01);
  for (const z of [-0.492, -0.442, -0.392]) addChamferBox(b, [1.5075, 0.6995, z], [0.15, 0.007, 0.012], 0.002);
  // Bisagras traseras de la tapa (dos orejetas con pasador, lado del cortafuegos).
  for (const z of [-0.492, -0.392]) addChamferBox(b, [1.4065, 0.662, z], [0.013, 0.024, 0.03], 0.004);
  setMaterial(b, MAT.steelMid);
  addTube(b, [[1.404, 0.662, -0.507], [1.404, 0.662, -0.377]], 0.0032, { segments: 8 });
  // Cierres metálicos perimetrales (clips de alambre con pestaña y gancho): dos por lado largo.
  // Lado interior (+z, cara z = −0,335) en x 1,445 y 1,575; lado exterior (−z, cara z = −0,549)
  // en x 1,445 y 1,550: el clip exterior delantero se retira 25 mm hacia atrás para no cruzar
  // la junta lateral de goma, que en la cuña del hueco pasa por z ≈ −0,56 en x ≈ 1,59. El alambre
  // baja desde la tapa, abraza el cuerpo y engancha en la pestaña inferior. Sin salir del vano.
  for (const x of [1.445, 1.575]) {
    // Lado interior (+z).
    setMaterial(b, MAT.zinc);
    addChamferBox(b, [x, 0.679, -0.3255], [0.034, 0.014, 0.013], 0.003);
    addChamferBox(b, [x, 0.564, -0.3335], [0.026, 0.012, 0.012], 0.003);
    addTube(b, smoothPath([
      [x, 0.681, -0.3285], [x, 0.671, -0.3255], [x, 0.648, -0.3235], [x, 0.607, -0.324],
      [x, 0.578, -0.327], [x, 0.567, -0.3325],
    ], 9), 0.0028, { segments: 8 });
    // Lado exterior (−z).
    const xo = x > 1.5 ? 1.55 : x;
    addChamferBox(b, [xo, 0.679, -0.5555], [0.034, 0.014, 0.011], 0.003);
    addChamferBox(b, [xo, 0.564, -0.553], [0.026, 0.012, 0.012], 0.003);
    addTube(b, smoothPath([
      [xo, 0.681, -0.5565], [xo, 0.671, -0.5585], [xo, 0.648, -0.5595], [xo, 0.607, -0.559],
      [xo, 0.578, -0.5565], [xo, 0.567, -0.551],
    ], 9), 0.0028, { segments: 8 });
  }
  // Boca de salida al conducto corrugado: collar escalonado con labio y garganta (toma el
  // conducto de admisión de gran diámetro que llega desde la mariposa).
  setMaterial(b, MAT.plastic);
  addRevolve(b, {
    center: [1.49, 0.577, -0.345], axis: "z", segments: 30,
    profile: [
      [0.046, 0], [0.059, 0], [0.06, 0.003], [0.056, 0.006], [0.056, 0.014],
      [0.06, 0.017], [0.059, 0.02], [0.05, 0.02], [0.05, 0.016], [0.046, 0.014],
    ],
  });
  // Soporte al piso del vano (no flota) con pata, pie y tornillo.
  setMaterial(b, MAT.steelDark);
  addChamferBox(b, [1.5, 0.405, -0.445], [0.1, 0.16, 0.08], 0.01);
  addChamferBox(b, [1.5, 0.323, -0.445], [0.14, 0.022, 0.12], 0.008);
  setMaterial(b, MAT.steel);
  addBolt(b, [1.555, 0.336, -0.445], "y", { radius: 0.007, height: 0.007, washerRadius: 0.011, washerHeight: 0.0025 });
  return makePart({ id: "bay_caja_aire", label: "Caja de aire (ilustrativa)", cacheKey: "bay_caja_aire", builder: b, color: C.plastic, pickId: null, metallic: 0.05, roughness: 0.68, surface: S.plastic});
}

// Resonador (caja acústica) delantero: caja negra mate alargada delante del motor, entre la
// caja de aire y el centro, con boca al frente y tubo corrugado hasta la caja de aire.
function buildResonator() {
  const b = createBuilder();
  setMaterial(b, MAT.plastic);
  // Caja x 1,46..1,655 (4 mm retirada del radiador), y 0,343..0,493, z −0,04..0,16.
  addChamferBox(b, [1.5575, 0.418, 0.06], [0.195, 0.15, 0.2], 0.028);
  addChamferBox(b, [1.56, 0.496, 0.06], [0.13, 0.008, 0.16], 0.004);
  for (const z of [0.02, 0.1]) addChamferBox(b, [1.56, 0.502, z], [0.09, 0.004, 0.022], 0.002);
  // Nervios moldeados laterales (±z) y placa genérica en la tapa (sin texto ni marca).
  for (const x of [1.5, 1.54, 1.58, 1.62]) {
    addChamferBox(b, [x, 0.418, 0.162], [0.014, 0.1, 0.006], 0.002);
    addChamferBox(b, [x, 0.418, -0.042], [0.014, 0.1, 0.006], 0.002);
  }
  setMaterial(b, MAT.plasticGray);
  addChamferBox(b, [1.56, 0.502, 0.06], [0.03, 0.005, 0.055], 0.002);
  // Boca frontal circular con labio (x 1,646..1,658, antes del radiador) y garganta oscura.
  setMaterial(b, MAT.plastic);
  addRevolve(b, {
    center: [1.646, 0.418, 0.06], axis: "x", segments: 26,
    profile: [[0.03, 0], [0.036, 0], [0.036, 0.004], [0.033, 0.008], [0.033, 0.012], [0.03, 0.012]],
  });
  setMaterial(b, MAT.hole);
  addRevolve(b, { center: [1.6465, 0.418, 0.06], axis: "x", segments: 22, profile: [[0, 0], [0.03, 0], [0.03, 0.0105], [0, 0.0105]] });
  // Conducto corrugado hasta la caja de aire.
  setMaterial(b, MAT.rubber);
  addCorrugatedTube(b, [
    [1.55, 0.44, -0.03],
    [1.535, 0.395, -0.11],
    [1.52, 0.362, -0.19],
    [1.512, 0.39, -0.27],
    [1.508, 0.472, -0.33],
  ], { count: 26, segments: 16, base: 0.022, amp: 0.005, flatEnds: 2 });
  // Sujeción: cuna con brida sobre el piso, dos tornillos, orejeta lateral con tornillo y
  // abrazadera superior sobre la tapa (entre nervios, libre del manguito del radiador). La cuna
  // ocupa x 1,524–1,645 (delante de la polea del cigüeñal, que llega a x ≈ 1,522) y va elevada
  // 11 mm: cara inferior en y 0,325, por encima del nervio del piso (y 0,320) y del techo del
  // piso con sus tornillos (y 0,323); tornillos sobre la cara superior (y 0,341).
  setMaterial(b, MAT.steelDark);
  addChamferBox(b, [1.5845, 0.333, 0.06], [0.121, 0.016, 0.17], 0.006);
  setMaterial(b, MAT.steel);
  for (const x of [1.55, 1.62]) addBolt(b, [x, 0.341, 0.06], "y", { radius: 0.006, height: 0.006, washerRadius: 0.0095, washerHeight: 0.002 });
  setMaterial(b, MAT.steelMid);
  addChamferBox(b, [1.56, 0.402, 0.166], [0.05, 0.06, 0.016], 0.006);
  setMaterial(b, MAT.steel);
  addBolt(b, [1.56, 0.402, 0.174], "z", { radius: 0.006, height: 0.006, washerRadius: 0.0095, washerHeight: 0.002 });
  setMaterial(b, MAT.steelMid);
  addChamferBox(b, [1.5, 0.502, 0.125], [0.016, 0.01, 0.03], 0.003);
  addChamferBox(b, [1.56, 0.502, 0.125], [0.016, 0.01, 0.03], 0.003);
  addBeam(b, [1.5, 0.509, 0.125], [1.56, 0.509, 0.125], 0.018, 0.005);
  setMaterial(b, MAT.steel);
  addBolt(b, [1.5, 0.5115, 0.125], "y", { radius: 0.005, height: 0.005, washerRadius: 0.008, washerHeight: 0.002, washerSegments: 12 });
  addBolt(b, [1.56, 0.5115, 0.125], "y", { radius: 0.005, height: 0.005, washerRadius: 0.008, washerHeight: 0.002, washerSegments: 12 });
  return makePart({ id: "bay_resonador", label: "Resonador de admisión (ilustrativo)", cacheKey: "bay_resonador", builder: b, color: C.plastic, pickId: null, metallic: 0.04, roughness: 0.7, surface: S.plastic});
}

// Batería (esquina TRASERA DERECHA, junto al cortafuegos y por dentro de la torreta derecha):
// bandeja, caja, tapones de celda, brida, bornes de plomo, cable negativo y etiqueta genérica.
function buildBattery() {
  const bx = 0.81;
  const bz = 0.44;
  const b = createBuilder();
  setMaterial(b, MAT.steelDark);
  addChamferBox(b, [bx, 0.337, bz], [0.25, 0.05, 0.19], 0.01);
  setMaterial(b, MAT.plastic);
  addChamferBox(b, [bx, 0.367, bz], [0.28, 0.024, 0.21], 0.008);
  // Caja de plástico negro satinado y tapa/labio moldeado.
  setMaterial(b, MAT.batteryCase);
  addChamferBox(b, [bx, 0.5, bz], [0.25, 0.24, 0.18], 0.022);
  setMaterial(b, MAT.battery);
  addChamferBox(b, [bx, 0.626, bz], [0.24, 0.016, 0.17], 0.008);
  addChamferBox(b, [bx, 0.638, bz], [0.18, 0.01, 0.055], 0.004);
  // Refuerzos verticales de la caja (cara interior).
  for (const x of [bx - 0.045, bx + 0.045]) addChamferBox(b, [x, 0.49, bz - 0.086], [0.02, 0.18, 0.008], 0.003);
  // Etiqueta genérica (sin texto ni marca): banda clara en la cubierta (fuera del labio central)
  // y etiqueta lateral en la cara exterior (+x), con recuadro amarillo de aviso y barras de tinta.
  setMaterial(b, MAT.bottleLabel);
  addChamferBox(b, [bx - 0.01, 0.6355, bz + 0.052], [0.11, 0.003, 0.042], 0.001);
  addChamferBox(b, [0.745, 0.5, 0.5315], [0.07, 0.085, 0.003], 0.001);
  setMaterial(b, MAT.labelInk);
  addBox(b, [bx + 0.007, 0.6372, bz + 0.063], [0.07, 0.0018, 0.004]);
  addBox(b, [bx - 0.0065, 0.6372, bz + 0.052], [0.097, 0.0018, 0.004]);
  addBox(b, [bx - 0.022, 0.6372, bz + 0.041], [0.066, 0.0018, 0.004]);
  addBox(b, [0.745, 0.532, 0.5334], [0.06, 0.006, 0.0015]);
  addBox(b, [0.745, 0.518, 0.5334], [0.045, 0.006, 0.0015]);
  addBox(b, [0.745, 0.504, 0.5334], [0.055, 0.006, 0.0015]);
  setMaterial(b, MAT.yellow);
  addBox(b, [bx - 0.045, 0.6372, bz + 0.063], [0.025, 0.0018, 0.014]);
  addBox(b, [0.727, 0.472, 0.5338], [0.026, 0.024, 0.002]);
  setMaterial(b, MAT.labelInk);
  addBox(b, [0.727, 0.472, 0.535], [0.016, 0.012, 0.0012]);
  // Tacos de goma de apoyo en las esquinas de la tapa (sin texto).
  setMaterial(b, MAT.rubber);
  for (const dx of [-0.085, 0.085]) addChamferBox(b, [bx + dx, 0.643, bz + 0.07], [0.03, 0.018, 0.022], 0.004);
  // Tapones de celda (seis) con ranura de destornillador y bornes de plomo.
  setMaterial(b, MAT.batteryCap);
  for (let i = 0; i < 6; i++) {
    const cx = bx - 0.07 + i * 0.028;
    addRevolve(b, { center: [cx, 0.643, bz], axis: "y", segments: 20, profile: [[0, 0], [0.016, 0], [0.018, 0.003], [0.018, 0.008], [0, 0.01]] });
    setMaterial(b, MAT.hole);
    addBox(b, [cx, 0.6536, bz], [0.014, 0.0012, 0.005]);
    setMaterial(b, MAT.batteryCap);
  }
  setMaterial(b, MAT.lead);
  for (const dz of [-0.065, 0.065]) {
    addRevolve(b, { center: [bx, 0.634, bz + dz], axis: "y", segments: 22, profile: [[0, 0], [0.016, 0], [0.017, 0.004], [0.015, 0.008], [0.015, 0.024], [0.011, 0.027], [0, 0.027]] });
  }
  // Brida de sujeción con barra y varillas en J hasta la bandeja (pie hacia dentro).
  setMaterial(b, MAT.steelDark);
  addBeam(b, [bx, 0.655, bz - 0.105], [bx, 0.655, bz + 0.105], 0.032, 0.008);
  for (const dz of [-0.105, 0.105]) {
    addBeam(b, [bx, 0.655, bz + dz], [bx, 0.352, bz + dz], 0.012, 0.012);
    addBeam(b, [bx, 0.348, bz + dz], [bx, 0.348, bz + dz - Math.sign(dz) * 0.03], 0.012, 0.006);
    setMaterial(b, MAT.steel);
    addBolt(b, [bx, 0.66, bz + dz], "y", { radius: 0.008, height: 0.008, washerRadius: 0.013, washerHeight: 0.003 });
    addBolt(b, [bx, 0.395, bz + dz], "y", { radius: 0.008, height: 0.008, washerRadius: 0.013, washerHeight: 0.003 });
    setMaterial(b, MAT.steelDark);
  }
  // Cable negativo con terminal (del borne exterior a la carrocería).
  setMaterial(b, MAT.hose);
  addTube(b, [[bx, 0.648, bz + 0.065], [0.765, 0.652, 0.53], [0.735, 0.59, 0.6], [0.715, 0.5, 0.64]], 0.008, { segments: 12 });
  return makePart({ id: "bay_bateria", label: "Batería (ilustrativa)", cacheKey: "bay_bateria", builder: b, color: C.battery, pickId: null, metallic: 0.1, roughness: 0.6, surface: S.painted});
}

// Borne positivo de la batería (interior): abrazadera de plomo, tapa roja, tornillo y cable al
// mazo/caja de fusibles. Mismas constantes de posición que la batería (bx, bz y pz = bz − 0,065).
function buildBatteryTerminal() {
  const bx = 0.81;
  const bz = 0.44;
  const r = createBuilder();
  // Borne positivo (interior): abrazadera de plomo, tapa roja, tornillo y cable al mazo/caja de fusibles.
  const pz = bz - 0.065;
  setMaterial(r, MAT.redMetal);
  addChamferBox(r, [bx, 0.668, pz], [0.07, 0.03, 0.062], 0.008);
  setMaterial(r, MAT.lead);
  addRevolve(r, { center: [bx, 0.655, pz], axis: "y", segments: 24, profile: [[0.015, 0], [0.03, 0], [0.032, 0.005], [0.032, 0.02], [0.024, 0.026], [0, 0.026]] });
  setMaterial(r, MAT.steel);
  addBolt(r, [bx, 0.682, pz - 0.026], "y", { radius: 0.007, height: 0.008, washerRadius: 0.011, washerHeight: 0.0025 });
  // Tapa roja aislante del borne: falda con cúpula, dos orejetas de bisagra con pasador y
  // lengüeta lateral (sin texto ni marca).
  setMaterial(r, MAT.red);
  addChamferBox(r, [bx, 0.687, pz + 0.01], [0.076, 0.018, 0.044], 0.007);
  addRevolve(r, {
    center: [bx, 0.695, pz + 0.01], axis: "y", segments: 26,
    profile: [[0, 0], [0.034, 0], [0.036, 0.004], [0.036, 0.012], [0.03, 0.02], [0.02, 0.025], [0.012, 0.027], [0.012, 0.022], [0, 0.022]],
  });
  for (const dx of [-0.02, 0.02]) addChamferBox(r, [bx + dx, 0.69, pz + 0.037], [0.012, 0.016, 0.012], 0.003);
  addChamferBox(r, [bx - 0.043, 0.686, pz - 0.006], [0.016, 0.01, 0.03], 0.003);
  setMaterial(r, MAT.steelMid);
  addTube(r, [[bx - 0.028, 0.692, pz + 0.037], [bx + 0.028, 0.692, pz + 0.037]], 0.0035, { segments: 8 });
  // Pasacables de goma a la salida del cable y brida de fijación del mazo.
  setMaterial(r, MAT.rubber);
  addChamferBox(r, [bx + 0.032, 0.674, pz + 0.004], [0.024, 0.028, 0.036], 0.005);
  addChamferBox(r, [0.95, 0.665, 0.36], [0.014, 0.022, 0.022], 0.005);
  setMaterial(r, MAT.hose);
  addTube(r, smoothPath([[bx, 0.672, pz + 0.008], [0.86, 0.678, 0.36], [0.95, 0.665, 0.36], [1.05, 0.62, 0.42], [1.14, 0.58, 0.5], [1.18, 0.56, 0.56]], 20), 0.009, { segments: 10 });
  setMaterial(r, MAT.rubber);
  addCorrugatedTube(r, [[0.9, 0.672, 0.36], [0.97, 0.655, 0.37], [1.03, 0.63, 0.41], [1.08, 0.6, 0.46]], { count: 16, segments: 10, base: 0.011, amp: 0.003, flatEnds: 1 });
  return makePart({ id: "bay_bateria_borne", label: "Borne positivo de la batería (ilustrativo)", cacheKey: "bay_bateria_borne", builder: r, color: C.red, pickId: null, metallic: 0.15, roughness: 0.5, surface: S.painted});
}

// Caja de fusibles y relés (DERECHA, por delante de la torreta derecha): caja grande negro mate
// con tapa redondeada, etiqueta genérica sin texto y soporte al piso.
function buildFuseBox() {
  const b = createBuilder();
  setMaterial(b, MAT.plastic);
  addChamferBox(b, [1.24, 0.57, 0.6], [0.2, 0.15, 0.15], 0.02);
  // Tapa con faldón perimetral y placa genérica (sin texto ni marca).
  addChamferBox(b, [1.24, 0.6445, 0.6], [0.218, 0.011, 0.168], 0.005);
  addChamferBox(b, [1.24, 0.655, 0.6], [0.21, 0.03, 0.16], 0.022);
  addChamferBox(b, [1.24, 0.675, 0.6], [0.15, 0.014, 0.11], 0.008);
  setMaterial(b, MAT.plasticGray);
  addChamferBox(b, [1.24, 0.6835, 0.6], [0.1, 0.006, 0.064], 0.003);
  // Dos barras de tinta sobre la placa (etiqueta genérica, sin solaparse).
  setMaterial(b, MAT.labelInk);
  addBox(b, [1.216, 0.687, 0.6], [0.045, 0.0016, 0.004]);
  addBox(b, [1.262, 0.687, 0.6], [0.04, 0.0016, 0.004]);
  // Cuatro cierres laterales de la tapa (dos por lado) y cuatro tornillos de esquina.
  setMaterial(b, MAT.steelMid);
  for (const x of [1.185, 1.295]) {
    addChamferBox(b, [x, 0.646, 0.686], [0.028, 0.03, 0.012], 0.003);
    addChamferBox(b, [x, 0.646, 0.514], [0.028, 0.03, 0.012], 0.003);
  }
  setMaterial(b, MAT.steel);
  for (const x of [1.18, 1.3]) for (const z of [0.56, 0.64]) addBolt(b, [x, 0.682, z], "y", { radius: 0.0045, height: 0.004 });
  // Soportes al piso: dos patas, base y tornillos.
  setMaterial(b, MAT.steelDark);
  addChamferBox(b, [1.2, 0.4035, 0.6], [0.05, 0.183, 0.11], 0.01);
  addChamferBox(b, [1.295, 0.4145, 0.6], [0.044, 0.161, 0.1], 0.008);
  addChamferBox(b, [1.24, 0.323, 0.6], [0.16, 0.022, 0.13], 0.008);
  setMaterial(b, MAT.steel);
  addBolt(b, [1.19, 0.336, 0.6], "y", { radius: 0.007, height: 0.007, washerRadius: 0.011, washerHeight: 0.0025 });
  addBolt(b, [1.29, 0.336, 0.6], "y", { radius: 0.007, height: 0.007, washerRadius: 0.011, washerHeight: 0.0025 });
  // Pasamazos de goma por donde entran los mazos a la caja (sin texto).
  setMaterial(b, MAT.rubber);
  addChamferBox(b, [1.18, 0.56, 0.522], [0.045, 0.045, 0.016], 0.005);
  addChamferBox(b, [1.245, 0.494, 0.585], [0.036, 0.014, 0.03], 0.005);
  addChamferBox(b, [1.137, 0.53, 0.6], [0.012, 0.04, 0.04], 0.004);
  return makePart({ id: "bay_caja_fusibles", label: "Caja de fusibles y relés (ilustrativa)", cacheKey: "bay_caja_fusibles", builder: b, color: C.plastic, pickId: null, metallic: 0.04, roughness: 0.68, surface: S.plastic});
}

// Torretas de suspensión (JUNTO AL CORTAFUEGOS, integradas en la chapa): copa estampada, tapa
// negra central, 3 espárragos con tuerca y refuerzos hacia la pared.
function buildStrutTowers() {
  const b = createBuilder();
  for (const side of [-1, 1]) {
    const tx = 0.98;
    const tz = side * 0.625;
    setMaterial(b, MAT.bayWall);
    addRevolve(b, {
      center: [tx, 0.31, tz], axis: "y", segments: 40,
      profile: [
        [0, 0], [0.098, 0], [0.098, 0.022], [0.09, 0.09], [0.078, 0.2], [0.07, 0.3], [0.068, 0.355],
        [0.078, 0.378], [0.086, 0.388], [0.086, 0.396], [0.072, 0.404], [0.05, 0.404], [0.05, 0.39], [0, 0.39],
      ],
    });
    // Cordón perimetral de la base (estampado) y dos nervios verticales en la cara delantera de
    // la copa, por delante de los soportes del motor (sin invadirlos).
    setMaterial(b, MAT.bayWall);
    addWasher(b, [tx, 0.3225, tz], "y", 0.094, 0.1, 0.007, { segments: 32, bevel: 0.002 });
    for (const dz of [-0.025, 0.025]) addChamferBox(b, [tx + 0.086, 0.405, tz + dz], [0.016, 0.075, 0.02], 0.004);
    // Tapa/vástago negro central.
    setMaterial(b, MAT.rubber);
    addRevolve(b, { center: [tx, 0.7, tz], axis: "y", segments: 30, profile: [[0, 0], [0.05, 0], [0.054, 0.006], [0.054, 0.02], [0.046, 0.026], [0.028, 0.028], [0, 0.028]] });
    // Tres espárragos con tuerca.
    setMaterial(b, MAT.steel);
    for (const a of [Math.PI / 2, Math.PI * 7 / 6, Math.PI * 11 / 6]) {
      addBolt(b, [tx + Math.cos(a) * 0.062, 0.714, tz + Math.sin(a) * 0.062], "y", { radius: 0.0085, height: 0.01, washerRadius: 0.013, washerHeight: 0.003, stud: 0.013, pitch: 0.004, studSegments: 14 });
    }
    // Refuerzos de la copa hacia la pared y hacia el cortafuegos.
    setMaterial(b, MAT.steelDark);
    addChamferBox(b, [tx, 0.52, side * 0.705], [0.05, 0.1, 0.04], 0.008);
    addChamferBox(b, [tx - 0.085, 0.52, side * 0.625], [0.03, 0.1, 0.06], 0.008);
  }
  return makePart({ id: "bay_torretas", label: "Torretas de suspensión (ilustrativas)", cacheKey: "bay_torretas", builder: b, color: C.aluDark, pickId: null, metallic: 0.35, roughness: 0.55, surface: S.painted});
}

// Depósito y cuello de refrigerante (DELANTEROS DERECHOS): cuello metálico con tapón amarillo,
// vaso blanco translúcido redondeado, marcas de nivel y soportes al piso (no flota).
function buildCoolantReservoir() {
  const b = createBuilder();
  const nx = 1.58;
  const nz = 0.5;
  setMaterial(b, MAT.steelDark);
  addChamferBox(b, [nx, 0.406, nz], [0.05, 0.188, 0.05], 0.008);
  addChamferBox(b, [nx, 0.321, nz], [0.09, 0.018, 0.09], 0.006);
  setMaterial(b, MAT.alu);
  addRevolve(b, {
    center: [nx, 0.5, nz], axis: "y", segments: 32,
    profile: [[0, 0], [0.032, 0], [0.032, 0.018], [0.025, 0.026], [0.025, 0.2], [0.03, 0.21], [0.032, 0.214], [0, 0.214]],
  });
  // Tapón grande amarillo estriado (doce estrías verticales) con falda y cúpula.
  setMaterial(b, MAT.yellow);
  addRevolve(b, {
    center: [nx, 0.712, nz], axis: "y", segments: 48,
    profile: [[0, 0], [0.034, 0], [0.037, 0.004], [0.037, 0.022], [0.034, 0.03], [0.027, 0.036], [0.018, 0.041], [0.012, 0.044], [0.012, 0.038], [0, 0.038]],
    radial: (theta, i) => (i >= 2 && i <= 5 ? 1 + 0.05 * Math.cos(theta * 12) : 1),
  });
  // Vaso translúcido redondeado (loft de sección redondeada) con tapa y tres marcas de nivel.
  setMaterial(b, MAT.reservoir);
  const cx = 1.555;
  const cz = 0.405;
  addLoft(b, [
    roundedRectPoints(cx, cz, 0.535, 0.036, 0.04, 0.018, 3),
    roundedRectPoints(cx, cz, 0.548, 0.048, 0.052, 0.024, 3),
    roundedRectPoints(cx, cz, 0.585, 0.05, 0.054, 0.025, 3),
    roundedRectPoints(cx, cz, 0.625, 0.05, 0.054, 0.025, 3),
    roundedRectPoints(cx, cz, 0.658, 0.044, 0.048, 0.022, 3),
    roundedRectPoints(cx, cz, 0.668, 0.034, 0.038, 0.018, 3),
  ], { capStart: true, capEnd: true });
  addChamferBox(b, [cx, 0.667, cz], [0.075, 0.01, 0.08], 0.01);
  setMaterial(b, MAT.labelInk);
  for (const [y, w] of [[0.59, 0.05], [0.605, 0.028], [0.62, 0.05]]) addBox(b, [1.6065, y, cz], [0.003, 0.005, w]);
  // Tapón pequeño amarillo estriado del vaso y niple de retorno (sin texto).
  setMaterial(b, MAT.yellow);
  addRevolve(b, {
    center: [cx, 0.672, cz], axis: "y", segments: 48,
    profile: [[0, 0], [0.024, 0], [0.027, 0.004], [0.027, 0.016], [0.022, 0.022], [0.01, 0.025], [0, 0.026]],
    radial: (theta, i) => (i >= 2 && i <= 4 ? 1 + 0.05 * Math.cos(theta * 12) : 1),
  });
  setMaterial(b, MAT.plastic);
  addRevolve(b, {
    center: [cx, 0.672, 0.442], axis: "y", segments: 12,
    profile: [[0, 0], [0.008, 0], [0.009, 0.003], [0.009, 0.012], [0.007, 0.016], [0, 0.016]],
  });
  setMaterial(b, MAT.steelDark);
  addChamferBox(b, [1.555, 0.4265, 0.405], [0.06, 0.227, 0.075], 0.01);
  addChamferBox(b, [1.555, 0.322, 0.405], [0.1, 0.02, 0.1], 0.006);
  setMaterial(b, MAT.steel);
  addBolt(b, [1.615, 0.332, nz], "y", { radius: 0.007, height: 0.007, washerRadius: 0.011, washerHeight: 0.0025 });
  addBolt(b, [1.6, 0.332, 0.445], "y", { radius: 0.007, height: 0.007, washerRadius: 0.011, washerHeight: 0.0025 });
  return makePart({ id: "bay_deposito", label: "Depósito y cuello de refrigerante (ilustrativo)", cacheKey: "bay_deposito", builder: b, color: C.reservoir, pickId: null, metallic: 0.05, roughness: 0.35, surface: S.painted});
}

// Manguitos del radiador (goma negra): superior al termostato, inferior a la bomba de agua y
// retorno del depósito de refrigerante. Recorridos ajustados a la cuña del hueco.
function buildRadiatorHoses() {
  const b = createBuilder();
  // Radios con leve ensanchamiento en los extremos (labio de encaje en el manguito), sin
  // cambiar el recorrido ni el diámetro nominal.
  const radiiFor = (count, base, flare) => {
    const out = [];
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : i / (count - 1);
      const end = Math.min(t, 1 - t);
      const s = Math.max(0, 1 - end / 0.12);
      out.push(base + flare * s * s * (3 - 2 * s));
    }
    return out;
  };
  setMaterial(b, MAT.hose);
  // Manguito superior (termostato) y manguito inferior (bomba de agua): curvas suaves con
  // 20 segmentos de sección y extremos ligeramente abocinados.
  const upper = smoothPath([
    [1.69, 0.64, 0.375],
    [1.69, 0.635, 0.24],
    [1.675, 0.63, 0.16],
    [1.63, 0.585, 0.115],
    [1.56, 0.51, 0.08],
    [1.5, 0.495, 0.06],
    [1.445, 0.49, 0.05],
  ], 24);
  addTube(b, upper, 0.028, { segments: 20, radii: radiiFor(upper.length, 0.028, 0.002) });
  const lower = smoothPath([
    [1.685, 0.4, -0.41],
    [1.63, 0.395, -0.4],
    [1.57, 0.385, -0.38],
    [1.5, 0.375, -0.35],
    [1.45, 0.36, -0.3],
    [1.43, 0.35, -0.29],
  ], 22);
  addTube(b, lower, 0.026, { segments: 20, radii: radiiFor(lower.length, 0.026, 0.0015) });
  // Retorno del depósito de refrigerante y respiradero del cuello.
  const ret = smoothPath([[1.56, 0.655, 0.43], [1.6, 0.665, 0.45], [1.64, 0.64, 0.44], [1.675, 0.6, 0.42]], 14);
  addTube(b, ret, 0.008, { segments: 10, radii: radiiFor(ret.length, 0.008, 0.0006) });
  const breather = smoothPath([[1.555, 0.672, 0.44], [1.566, 0.702, 0.47], [1.578, 0.712, 0.488]], 10);
  addTube(b, breather, 0.007, { segments: 10, radii: radiiFor(breather.length, 0.007, 0.0005) });
  // Manguera de vacío del servofreno: arco desde la torreta izquierda hasta el colector (foto).
  const vac = smoothPath([[0.975, 0.735, -0.595], [1.0, 0.786, -0.5], [1.05, 0.796, -0.38], [1.1, 0.788, -0.28], [1.13, 0.77, -0.195]], 22);
  addTube(b, vac, 0.011, { segments: 14, radii: radiiFor(vac.length, 0.011, 0.0008) });
  // Manguera de refrigerante del cuello al motor, bordeando el alternador por su cara delantera (foto).
  const cool = smoothPath([[1.585, 0.70, 0.48], [1.615, 0.69, 0.41], [1.625, 0.675, 0.33], [1.6, 0.648, 0.25], [1.54, 0.605, 0.17], [1.47, 0.57, 0.1]], 22);
  addTube(b, cool, 0.013, { segments: 14, radii: radiiFor(cool.length, 0.013, 0.001) });
  return makePart({ id: "bay_mangueras", label: "Manguitos del radiador (ilustrativos)", cacheKey: "bay_mangueras", builder: b, color: C.hose, pickId: null, roughness: 0.78, metallic: 0, surface: S.rubber});
}

// Abrazaderas de manguito tipo resorte y de conducto (banda, orejas y tornillo de apriete).
function buildHoseClamps() {
  const b = createBuilder();
  // Perfil del tornillo sinfín (vástago, cabeza y punta) a escala k según el diámetro del manguito.
  const screwProfile = (k) => [
    [0, 0], [0.0042 * k, 0], [0.0042 * k, 0.018 * k], [0.0062 * k, 0.020 * k],
    [0.0062 * k, 0.032 * k], [0.0048 * k, 0.036 * k], [0, 0.04 * k],
  ];
  const clampX = (center, radius) => {
    const k = radius > 0.04 ? 1.3 : 1;
    const hy = center[1] + radius + 0.012;
    setMaterial(b, MAT.zinc);
    addWasher(b, center, "x", radius, radius + 0.0065, 0.013, { segments: 30, bevel: 0.002 });
    addChamferBox(b, [center[0], center[1] + radius + 0.008, center[2] + 0.007], [0.013, 0.016, 0.006], 0.002);
    addChamferBox(b, [center[0], center[1] + radius + 0.008, center[2] - 0.007], [0.013, 0.016, 0.006], 0.002);
    // Carcasa del tornillo sinfín y tornillo tangencial (eje z) con ranura en la cabeza.
    setMaterial(b, MAT.steelMid);
    addChamferBox(b, [center[0], hy, center[2]], [0.018, 0.014, 0.036], 0.004);
    setMaterial(b, MAT.steel);
    addRevolve(b, { center: [center[0], hy, center[2] - 0.02 * k], axis: "z", segments: 10, profile: screwProfile(k) });
    setMaterial(b, MAT.hole);
    addBox(b, [center[0], hy, center[2] + 0.02 * k + 0.0006], [0.0018 * k, 0.007 * k, 0.0012]);
  };
  const clampZ = (center, radius) => {
    const k = radius > 0.04 ? 1.3 : 1;
    const hy = center[1] + radius + 0.012;
    setMaterial(b, MAT.zinc);
    addWasher(b, center, "z", radius, radius + 0.0065, 0.013, { segments: 30, bevel: 0.002 });
    addChamferBox(b, [center[0] + 0.007, center[1] + radius + 0.008, center[2]], [0.006, 0.016, 0.013], 0.002);
    addChamferBox(b, [center[0] - 0.007, center[1] + radius + 0.008, center[2]], [0.006, 0.016, 0.013], 0.002);
    setMaterial(b, MAT.steelMid);
    addChamferBox(b, [center[0], hy, center[2]], [0.036, 0.014, 0.018], 0.004);
    setMaterial(b, MAT.steel);
    addRevolve(b, { center: [center[0] - 0.02 * k, hy, center[2]], axis: "x", segments: 10, profile: screwProfile(k) });
    setMaterial(b, MAT.hole);
    addBox(b, [center[0] + 0.02 * k + 0.0006, hy, center[2]], [0.0012, 0.007 * k, 0.0018 * k]);
  };
  clampZ([1.677, 0.63, 0.18], 0.031);
  clampX([1.463, 0.498, 0.068], 0.031);
  clampX([1.632, 0.395, -0.4], 0.029);
  clampX([1.457, 0.36, -0.3], 0.029);
  clampX([1.392, 0.701, -0.006], 0.056);
  clampZ([1.482, 0.577, -0.3], 0.056);
  clampX([1.642, 0.638, 0.44], 0.011);
  clampX([1.572, 0.707, 0.479], 0.01);
  return makePart({ id: "bay_abrazaderas", label: "Abrazaderas de manguito (ilustrativas)", cacheKey: "bay_abrazaderas", builder: b, color: C.steelDark, pickId: null, metallic: 0.6, roughness: 0.4, surface: S.brushed});
}

// Alternador plateado a la DERECHA (+Z), delante, con su polea en el plano de la correa (la
// polea la pinta bay_motor_poleas) y soportes al bloque; compresor auxiliar bajo la culata izquierda.
function buildAlternator() {
  const b = createBuilder();
  setMaterial(b, MAT.aluLight);
  addRevolve(b, {
    center: [1.575, 0.585, 0.3], axis: "x", segments: 40,
    profile: [[0, -0.075], [0.05, -0.075], [0.06, -0.066], [0.066, -0.045], [0.07, 0.02], [0.06, 0.055], [0.04, 0.07], [0.02, 0.076], [0, 0.078]],
    radial: (theta, i) => (i >= 2 && i <= 4 ? 1 + 0.05 * (Math.sin(theta * 14) > 0.35 ? 1 : 0) : 1),
  });
  setMaterial(b, MAT.plastic);
  addRevolve(b, { center: [1.5, 0.585, 0.3], axis: "x", segments: 28, profile: [[0, 0], [0.058, 0], [0.062, 0.006], [0.062, 0.02], [0.05, 0.026], [0, 0.026]] });
  setMaterial(b, MAT.alu);
  for (let i = 0; i < 6; i++) addChamferBox(b, [1.555, 0.585 + Math.cos(i * 1.047) * 0.066, 0.3 + Math.sin(i * 1.047) * 0.066], [0.03, 0.012, 0.02], 0.003);
  // Segunda fila de aletas radiales girada 30° (se omite la que cae bajo el manguito de
  // refrigerante para no tocarlo).
  for (let i = 0; i < 6; i++) {
    if (i === 5) continue;
    const a = i * 1.047 + 0.5236;
    addChamferBox(b, [1.6, 0.585 + Math.cos(a) * 0.066, 0.3 + Math.sin(a) * 0.066], [0.03, 0.012, 0.02], 0.003);
  }
  // Faja perimetral y tapa trasera con cuatro ranuras oscuras de ventilación (x ≤ 1,650, sin
  // tocar el soporte superior del radiador en x ≥ 1,650).
  setMaterial(b, MAT.aluDark);
  addWasher(b, [1.618, 0.585, 0.3], "x", 0.056, 0.066, 0.008, { segments: 32, bevel: 0.002 });
  setMaterial(b, MAT.aluLight);
  addRevolve(b, {
    center: [1.641, 0.585, 0.3], axis: "x", segments: 32,
    profile: [[0, 0], [0.062, 0], [0.069, 0.004], [0.069, 0.008], [0.06, 0.008], [0, 0.008]],
  });
  setMaterial(b, MAT.hole);
  addBox(b, [1.649, 0.625, 0.3], [0.0012, 0.028, 0.008]);
  addBox(b, [1.649, 0.545, 0.3], [0.0012, 0.028, 0.008]);
  addBox(b, [1.649, 0.585, 0.34], [0.0012, 0.008, 0.028]);
  addBox(b, [1.649, 0.585, 0.26], [0.0012, 0.008, 0.028]);
  // Conector eléctrico con dos cavidades y lengüeta de anclaje (sin texto).
  setMaterial(b, MAT.plastic);
  addChamferBox(b, [1.535, 0.654, 0.262], [0.034, 0.026, 0.028], 0.006);
  addChamferBox(b, [1.535, 0.671, 0.274], [0.016, 0.008, 0.012], 0.003);
  setMaterial(b, MAT.hole);
  addBox(b, [1.5275, 0.6674, 0.262], [0.006, 0.002, 0.008]);
  addBox(b, [1.5425, 0.6674, 0.262], [0.006, 0.002, 0.008]);
  setMaterial(b, MAT.steelMid);
  addRevolve(b, { center: [PULLEY_X, 0.585, 0.3], axis: "x", segments: 22, profile: [[0, 0], [0.022, 0], [0.022, 0.03], [0, 0.03]] });
  setMaterial(b, MAT.steelDark);
  addChamferBox(b, [1.52, 0.52, 0.44], [0.06, 0.05, 0.16], 0.012);
  addChamferBox(b, [1.52, 0.54, 0.36], [0.05, 0.04, 0.08], 0.01);
  addChamferBox(b, [1.47, 0.56, 0.42], [0.1, 0.04, 0.07], 0.01);
  setMaterial(b, MAT.steel);
  addBolt(b, [1.52, 0.548, 0.42], "y", { radius: 0.007, height: 0.007, washerRadius: 0.011, washerHeight: 0.0025 });
  addBolt(b, [1.52, 0.548, 0.49], "y", { radius: 0.007, height: 0.007, washerRadius: 0.011, washerHeight: 0.0025 });
  // Compresor auxiliar bajo la culata izquierda.
  setMaterial(b, MAT.aluDark);
  addRevolve(b, { center: [1.32, 0.43, -0.46], axis: "x", segments: 32, profile: [[0, -0.07], [0.05, -0.07], [0.062, -0.05], [0.062, 0.04], [0.05, 0.06], [0.03, 0.07], [0, 0.072]] });
  setMaterial(b, MAT.steelDark);
  addChamferBox(b, [1.2, 0.44, -0.42], [0.16, 0.04, 0.08], 0.01);
  return makePart({ id: "bay_motor_accesorios", label: "Alternador y accesorios del motor (ilustrativos)", cacheKey: "bay_motor_accesorios", builder: b, color: C.alu, pickId: "motor", metallic: 0.55, roughness: 0.42, surface: S.castAlu});
}

// --- piezas de vano añadidas en el rework GT-151 (presentación) --------------------------------

// Tapa redonda negra del filtro de aceite (bancada izquierda, junto al tapón de llenado): cuerpo
// de aluminio y tapa de plástico negro estriada, sin texto ni marca.
function buildFilterCap() {
  const b = createBuilder();
  const cx = 1.265;
  const cz = -0.285;
  setMaterial(b, MAT.aluDark);
  addRevolve(b, { center: [cx, 0.6, cz], axis: "y", segments: 32, profile: [[0, -0.006], [0.062, -0.006], [0.062, 0.048], [0.058, 0.06], [0.052, 0.066], [0, 0.066]] });
  setMaterial(b, MAT.cover);
  addRevolve(b, {
    center: [cx, 0.664, cz], axis: "y", segments: 40,
    profile: [[0, 0], [0.052, 0], [0.055, 0.005], [0.055, 0.03], [0.05, 0.04], [0.042, 0.048], [0.03, 0.052], [0.016, 0.054], [0.014, 0.06], [0, 0.06]],
    radial: (theta, i) => (i >= 2 && i <= 4 ? 1 + 0.05 * Math.cos(theta * 18) : 1),
  });
  return makePart({ id: "bay_filtro_tapa", label: "Tapa del filtro de aceite (ilustrativa)", cacheKey: "bay_filtro_tapa", builder: b, color: C.cover, pickId: null, metallic: 0.2, roughness: 0.5, surface: S.plastic });
}

// Barra de torretas: tubo negro entre ambas torretas, curvado hacia el cortafuegos por detrás del
// colector, con abrazaderas y tornillos en cada torreta.
function buildStrutBar() {
  const b = createBuilder();
  setMaterial(b, MAT.cover);
  const bar = smoothPath([
    [0.98, 0.75, 0.625], [0.9, 0.768, 0.55], [0.82, 0.786, 0.38], [0.776, 0.798, 0.16],
    [0.762, 0.802, 0], [0.776, 0.798, -0.16], [0.82, 0.786, -0.38], [0.9, 0.768, -0.55], [0.98, 0.75, -0.625],
  ], 44);
  addTube(b, bar, 0.0145, { segments: 16 });
  for (const side of [-1, 1]) {
    setMaterial(b, MAT.steelDark);
    addChamferBox(b, [0.98, 0.75, side * 0.625], [0.06, 0.034, 0.06], 0.008);
    setMaterial(b, MAT.steel);
    for (const dx of [-0.022, 0, 0.022]) {
      addBolt(b, [0.98 + dx, 0.768, side * 0.625], "y", { radius: 0.0065, height: 0.008, washerRadius: 0.0105, washerHeight: 0.003 });
    }
  }
  // Abrazadera central unida al panel del cowl (dos tornillos), como en la foto de la unidad.
  setMaterial(b, MAT.steelDark);
  addChamferBox(b, [0.722, 0.804, 0], [0.085, 0.02, 0.12], 0.006);
  addChamferBox(b, [0.762, 0.804, 0], [0.03, 0.03, 0.07], 0.006);
  setMaterial(b, MAT.steel);
  for (const dz of [-0.038, 0.038]) addBolt(b, [0.705, 0.818, dz], "y", { radius: 0.006, height: 0.007, washerRadius: 0.01, washerHeight: 0.0025 });
  // GT-167: puente central con dos tornillos, silletas bajo el tubo y cuatro collares abrazadera
  // en el tramo curvo (x >= 0,744: libres del panel del cowl, que termina en x = 0,725).
  setMaterial(b, MAT.steelDark);
  for (const side of [-1, 1]) addChamferBox(b, [0.762, 0.811, side * 0.028], [0.036, 0.012, 0.01], 0.002);
  setMaterial(b, MAT.steelMid);
  addChamferBox(b, [0.766, 0.8225, 0], [0.042, 0.009, 0.06], 0.002);
  setMaterial(b, MAT.zinc);
  for (const dz of [-0.018, 0.018]) addBolt(b, [0.766, 0.827, dz], "y", { radius: 0.005, height: 0.004 });
  for (const [z, cx, cy] of [[0.16, 0.7778, 0.798], [0.3, 0.804, 0.7904], [-0.16, 0.7778, 0.798], [-0.3, 0.804, 0.7904]]) {
    addWasher(b, [cx, cy, z - 0.013], "z", 0.0165, 0.0225, 0.026, { segments: 20, bevel: 0.002 });
  }
  return makePart({ id: "bay_barra_torretas", label: "Barra de torretas (ilustrativa)", cacheKey: "bay_barra_torretas", builder: b, color: C.cover, pickId: null, metallic: 0.25, roughness: 0.5, surface: S.painted });
}

// Depósito de líquido de frenos (esquina TRASERA IZQUIERDA, junto al cortafuegos y a la torreta
// izquierda): vaso blanco/translúcido con tapón amarillo, marcas de nivel, soporte y manguera.
function buildBrakeReservoir() {
  const b = createBuilder();
  setMaterial(b, MAT.reservoir);
  addChamferBox(b, [0.8, 0.64, -0.425], [0.1, 0.1, 0.075], 0.02);
  addChamferBox(b, [0.8, 0.585, -0.425], [0.085, 0.032, 0.06], 0.012);
  addRevolve(b, { center: [0.8, 0.69, -0.425], axis: "y", segments: 28, profile: [[0, 0], [0.028, 0], [0.03, 0.004], [0.03, 0.016], [0, 0.016]] });
  setMaterial(b, MAT.yellow);
  addRevolve(b, {
    center: [0.8, 0.705, -0.425], axis: "y", segments: 32,
    profile: [[0, 0], [0.034, 0], [0.037, 0.005], [0.037, 0.024], [0.032, 0.032], [0.022, 0.038], [0.01, 0.041], [0, 0.042]],
    radial: (theta, i) => (i >= 2 && i <= 4 ? 1 + 0.05 * Math.cos(theta * 16) : 1),
  });
  setMaterial(b, MAT.bottleLabel);
  for (const y of [0.628, 0.656]) addChamferBox(b, [0.8505, y, -0.425], [0.003, 0.005, 0.04], 0.001);
  setMaterial(b, MAT.steelDark);
  addChamferBox(b, [0.747, 0.47, -0.425], [0.012, 0.31, 0.07], 0.004);
  addChamferBox(b, [0.78, 0.323, -0.44], [0.08, 0.022, 0.07], 0.006);
  setMaterial(b, MAT.hose);
  addTube(b, [[0.8, 0.572, -0.425], [0.82, 0.53, -0.385], [0.86, 0.48, -0.325], [0.92, 0.46, -0.285]], 0.008, { segments: 12 });
  setMaterial(b, MAT.steel);
  addBolt(b, [0.79, 0.336, -0.44], "y", { radius: 0.006, height: 0.006, washerRadius: 0.009, washerHeight: 0.002 });
  // GT-167: cordón ecuatorial, nervios verticales, collarín bajo el tapón, placa de escala con
  // tercera marca y marcas de tinta, boquilla inferior con abrazadera, correa y banda del tapón y
  // cartela de soporte (geometría de presentación, sin textos ni datos técnicos).
  setMaterial(b, MAT.reservoir);
  addChamferBox(b, [0.8, 0.64, -0.425], [0.106, 0.012, 0.081], 0.004);
  for (const x of [0.782, 0.818]) addChamferBox(b, [x, 0.64, -0.4645], [0.012, 0.068, 0.006], 0.002);
  addChamferBox(b, [0.8, 0.694, -0.425], [0.066, 0.01, 0.066], 0.004);
  setMaterial(b, MAT.bottleLabel);
  addChamferBox(b, [0.8502, 0.6375, -0.425], [0.0026, 0.088, 0.062], 0.001);
  addChamferBox(b, [0.8505, 0.612, -0.425], [0.003, 0.005, 0.04], 0.001);
  setMaterial(b, MAT.labelInk);
  for (const y of [0.612, 0.628, 0.656]) {
    for (const z of [-0.444, -0.425, -0.406]) addBox(b, [0.8519, y, z], [0.0014, 0.01, 0.0035]);
  }
  setMaterial(b, MAT.reservoir);
  addRevolve(b, { center: [0.8, 0.548, -0.425], axis: "y", segments: 20, profile: [[0, 0], [0.011, 0], [0.011, 0.016], [0.008, 0.022], [0, 0.022]] });
  setMaterial(b, MAT.zinc);
  addTorus(b, [0.81, 0.554, -0.407], "y", 0.0105, 0.0022, { segments: 16, tubeSegments: 6 });
  setMaterial(b, MAT.plastic);
  addTube(b, smoothPath([[0.835, 0.726, -0.425], [0.846, 0.712, -0.425], [0.842, 0.697, -0.425], [0.83, 0.695, -0.425]], 10), 0.0028, { segments: 8 });
  setMaterial(b, MAT.plasticGray);
  addWasher(b, [0.8, 0.739, -0.425], "y", 0.021, 0.028, 0.006, { segments: 24, bevel: 0.001 });
  setMaterial(b, MAT.steelDark);
  addChamferBox(b, [0.755, 0.565, -0.425], [0.02, 0.036, 0.04], 0.004);
  return makePart({ id: "bay_deposito_frenos", label: "Depósito de líquido de frenos (ilustrativo)", cacheKey: "bay_deposito_frenos", builder: b, color: C.reservoir, pickId: null, metallic: 0.05, roughness: 0.35, surface: S.painted });
}

// Mazos eléctricos con forro corrugado (presentación): caja de fusibles → frente del motor y
// bajada de la caja hacia el larguero derecho.
function buildEngineLoom() {
  const b = createBuilder();
  setMaterial(b, MAT.rubber);
  addCorrugatedTube(b, [
    [1.24, 0.5, 0.555], [1.265, 0.47, 0.5], [1.3, 0.45, 0.42], [1.355, 0.47, 0.33], [1.4, 0.54, 0.22], [1.42, 0.57, 0.17],
  ], { count: 30, segments: 12, base: 0.012, amp: 0.003, flatEnds: 2 });
  addCorrugatedTube(b, [
    [1.15, 0.53, 0.6], [1.12, 0.5, 0.64], [1.1, 0.47, 0.68], [1.09, 0.44, 0.7],
  ], { count: 18, segments: 10, base: 0.011, amp: 0.003, flatEnds: 2 });
  return makePart({ id: "bay_mazos", label: "Mazos eléctricos con forro corrugado (ilustrativos)", cacheKey: "bay_mazos", builder: b, color: C.hose, pickId: null, metallic: 0.02, roughness: 0.8, surface: S.rubber });
}

// Soporte frontal superior (travesaño del morro) con agujeros de aligeramiento, tuercas, cierre
// del capó y topes de goma: deja el radiador más oculto tras la chapa frontal.
function buildFrontSupport() {
  const b = createBuilder();
  setMaterial(b, MAT.bayWall);
  addChamferBox(b, [1.8, 0.625, 0], [0.05, 0.05, 0.74], 0.01);
  setMaterial(b, MAT.hole);
  for (const z of [-0.28, -0.17, -0.06, 0.06, 0.17, 0.28]) addChamferBox(b, [1.8, 0.651, z], [0.027, 0.004, 0.04], 0.0015);
  setMaterial(b, MAT.steelDark);
  addChamferBox(b, [1.8, 0.652, 0], [0.06, 0.012, 0.065], 0.004);
  addChamferBox(b, [1.82, 0.638, 0], [0.012, 0.026, 0.03], 0.003);
  setMaterial(b, MAT.rubber);
  for (const z of [-0.25, 0.25]) addRevolve(b, { center: [1.805, 0.65, z], axis: "y", segments: 16, profile: [[0, 0], [0.016, 0], [0.016, 0.012], [0.012, 0.016], [0, 0.016]] });
  setMaterial(b, MAT.steel);
  for (const z of [-0.33, 0.33]) addBolt(b, [1.8, 0.65, z], "y", { radius: 0.008, height: 0.006, washerRadius: 0.012, washerHeight: 0.0025 });
  // GT-167: canal inferior bajo el travesaño, postes con cartelas, agujeros oscuros y tornillería
  // (franja y 0,581..0,649: libre de juntas y de la pestaña del vano, que empiezan en y = 0,65;
  // la caja de la pieza se mantiene en la banda del morro que fija bay.test).
  setMaterial(b, MAT.bayWall);
  addChamferBox(b, [1.8, 0.596, 0], [0.032, 0.03, 0.7], 0.004);
  for (const side of [-1, 1]) {
    addChamferBox(b, [1.8, 0.602, side * 0.335], [0.032, 0.042, 0.04], 0.004);
    addBeam(b, [1.8, 0.611, side * 0.285], [1.8, 0.632, side * 0.335], 0.026, 0.01, { up: [1, 0, 0] });
  }
  setMaterial(b, MAT.hole);
  for (const z of [-0.27, -0.18, -0.09, 0, 0.09, 0.18, 0.27]) addBox(b, [1.8165, 0.596, z], [0.002, 0.012, 0.055]);
  setMaterial(b, MAT.steel);
  for (const z of [-0.2, 0.2]) addBolt(b, [1.816, 0.596, z], "x", { radius: 0.006, height: 0.005, washerRadius: 0.009, washerHeight: 0.002 });
  for (const side of [-1, 1]) addBolt(b, [1.816, 0.602, side * 0.335], "x", { radius: 0.006, height: 0.005, washerRadius: 0.009, washerHeight: 0.002 });
  return makePart({ id: "bay_soporte_frontal", label: "Soporte frontal y cierre del capó (ilustrativo)", cacheKey: "bay_soporte_frontal", builder: b, color: C.bayWall, pickId: null, metallic: 0.25, roughness: 0.55, surface: S.painted, hideBelowGround: true });
}

// --- piezas de lubricación -----------------------------------------------------------------

function buildFillerNeck(state) {
  const b = createBuilder();
  const x = FILLER.x;
  const z = FILLER.z;
  // Brida y cuello roscado sobre la tapa de balancines IZQUIERDA (−Z), en el frente del motor,
  // junto a la tapa redonda negra del filtro (foto de la unidad; presentación aproximada).
  setMaterial(b, MAT.aluDark);
  addWasher(b, [x, 0.668, z], "y", 0.03, 0.056, 0.012, { segments: 36, bevel: 0.004 });
  setMaterial(b, MAT.steel);
  for (const dz of [-0.045, 0.045]) {
    addBolt(b, [x, 0.68, z + dz], "y", { radius: 0.006, height: 0.006, washerRadius: 0.009, washerHeight: 0.0025 });
  }
  if (state.capRemoved) {
    // Boca abierta: cuello con labio, rosca interior y fondo oscuro.
    setMaterial(b, MAT.aluDark);
    addRevolve(b, {
      center: [x, 0.68, z], axis: "y", segments: 36,
      profile: [
        [0.028, 0], [0.042, 0], [0.045, 0.005], [0.045, 0.032], [0.041, 0.038], [0.037, 0.036],
        [0.036, 0.03], [0.032, 0.03], [0.03, 0.022], [0.028, 0.022], [0.028, 0.004],
      ],
    });
    setMaterial(b, MAT.hole);
    addRevolve(b, { center: [x, 0.684, z], axis: "y", segments: 24, profile: [[0, 0], [0.0275, 0], [0.0275, 0.002], [0, 0.002]] });
  } else {
    setMaterial(b, MAT.aluDark);
    addRevolve(b, { center: [x, 0.68, z], axis: "y", segments: 36, profile: [[0.028, 0], [0.042, 0], [0.044, 0.004], [0.044, 0.026], [0.038, 0.03], [0.028, 0.03], [0, 0.03]] });
    // Tapa amarilla de llenado: falda estriada, plato, aletas de agarre en cruz y cubo central.
    setMaterial(b, MAT.yellow);
    addRevolve(b, {
      center: [x, 0.705, z], axis: "y", segments: 48,
      profile: [
        [0, 0], [0.05, 0], [0.053, 0.005], [0.053, 0.026], [0.05, 0.032], [0.046, 0.04],
        [0.04, 0.046], [0.034, 0.05], [0, 0.05],
      ],
      radial: (theta, i) => (i >= 2 && i <= 4 ? 1 + 0.045 * Math.cos(theta * 24) : 1),
    });
    // Aleta de agarre en cruz (dos nervios con chaflán) y cubo central.
    addChamferBox(b, [x, 0.756, z], [0.094, 0.012, 0.02], 0.005);
    addChamferBox(b, [x, 0.756, z], [0.02, 0.012, 0.094], 0.005);
    addRevolve(b, { center: [x, 0.752, z], axis: "y", segments: 24, profile: [[0, 0], [0.015, 0], [0.017, 0.004], [0.017, 0.01], [0.013, 0.013], [0, 0.013]] });
    // Junta tórica de la tapa y lengüeta de sujeción (sin textos ni cifras).
    setMaterial(b, MAT.rubber);
    addTorus(b, [x, 0.706, z], "y", 0.041, 0.0035, { segments: 36, tubeSegments: 8 });
    setMaterial(b, MAT.plasticGray);
    addTube(b, [[x + 0.05, 0.716, z], [x + 0.062, 0.7, z + 0.012], [x + 0.056, 0.681, z + 0.028], [x + 0.046, 0.674, z + 0.036]], 0.0032, { segments: 8 });
  }
  return makePart({
    id: "bay_tapa_llenado",
    label: state.capRemoved ? "Boca de llenado (tapa extraída)" : "Tapa de llenado de aceite",
    cacheKey: "bay_tapa_llenado:" + (state.capRemoved ? "open" : "closed"),
    builder: b,
    color: state.capRemoved ? C.aluDark : C.yellow,
    pickId: "tapa_llenado",
    active: state.activePart === "tapa_llenado",
    metallic: state.capRemoved ? 0.4 : 0.12,
    roughness: 0.42,
    surface: state.capRemoved ? S.castAlu : S.painted,
    anim: state.capRemoved ? undefined : targetAnim([x, 0.74, z], [0, 1, 0], 0.1, 1.5, [0, 0.045, 0]),
  });
}

function buildDipstickTube() {
  const b = createBuilder();
  // Tubo guía de la varilla (acero oscuro): brida, tubo y boca reforzada en la zona DELANTERA
  // DERECHA, junto al alternador y al conducto de admisión, con orejeta de fijación al frente del
  // motor (posición aproximada de presentación; no es una cota verificada).
  setMaterial(b, MAT.steelDark);
  addRevolve(b, {
    center: [DIPSTICK.x, 0.57, DIPSTICK.z], axis: "y", segments: 32,
    profile: [
      [0, 0], [0.024, 0], [0.024, 0.008], [0.016, 0.012], [0.012, 0.016], [0.012, 0.128],
      [0.016, 0.132], [0.016, 0.142], [0.012, 0.146], [0, 0.146],
    ],
  });
  // Orejeta de fijación al frente del motor, con tornillo.
  addChamferBox(b, [DIPSTICK.x - 0.03, 0.63, DIPSTICK.z], [0.065, 0.012, 0.036], 0.004);
  setMaterial(b, MAT.steel);
  addBolt(b, [DIPSTICK.x + 0.014, 0.636, DIPSTICK.z], "y", { radius: 0.006, height: 0.006, washerRadius: 0.009, washerHeight: 0.0025 });
  return makePart({ id: "bay_varilla_tubo", label: "Tubo guía de la varilla", cacheKey: "bay_varilla_tubo", builder: b, color: C.steelDark, pickId: null, metallic: 0.45, roughness: 0.45, surface: S.brushed });
}

function buildDipstick(state) {
  const b = createBuilder();
  const x = DIPSTICK.x;
  const z = DIPSTICK.z;
  const lift = state.dipstickPulled ? 0.09 : 0;
  // Tirador amarillo en anilla sobre el cuello, con vástago de unión.
  setMaterial(b, MAT.yellow);
  addTorus(b, [x, 0.765 + lift, z], "z", 0.03, 0.0085, { segments: 36, tubeSegments: 14 });
  addChamferBox(b, [x, 0.742 + lift, z], [0.022, 0.04, 0.016], 0.005);
  return makePart({
    id: "bay_varilla_nivel",
    label: "Varilla de nivel de aceite",
    cacheKey: "bay_varilla_nivel:" + (state.dipstickPulled ? "pulled" : "in"),
    builder: b,
    color: C.yellow,
    pickId: "varilla_nivel",
    active: state.activePart === "varilla_nivel",
    metallic: 0.12,
    roughness: 0.42,
    surface: S.painted,
    anim: targetAnim([x, 0.73, z], [0, 1, 0], 0.25, 0.3, [0, 0.05, 0]),
  });
}

function buildDipstickCollar(state) {
  const b = createBuilder();
  // Cuello rojo roscado sobre el tubo (siempre presente).
  setMaterial(b, MAT.red);
  addWasher(b, [DIPSTICK.x, 0.702, DIPSTICK.z], "y", 0.013, 0.027, 0.02, { segments: 32, bevel: 0.005 });
  addRevolve(b, { center: [DIPSTICK.x, 0.722, DIPSTICK.z], axis: "y", segments: 28, profile: [[0, 0], [0.023, 0], [0.025, 0.004], [0.025, 0.012], [0.02, 0.016], [0, 0.016]] });
  return makePart({
    id: "bay_varilla_collar",
    label: "Cuello de la varilla",
    cacheKey: "bay_varilla_collar",
    builder: b,
    color: C.red,
    pickId: "varilla_nivel",
    active: state.activePart === "varilla_nivel",
    metallic: 0.2,
    roughness: 0.45,
    surface: S.painted,
    anim: targetAnim([DIPSTICK.x, 0.73, DIPSTICK.z], [0, 1, 0], 0.25, 0.3, [0, 0.05, 0]),
  });
}

function buildDipstickShaft(state) {
  if (!state.dipstickPulled) return null;
  const b = createBuilder();
  const x = DIPSTICK.x;
  const z = DIPSTICK.z;
  // Ástil metálico extraído: lámina plana con el extremo de lectura.
  setMaterial(b, MAT.steel);
  addChamferBox(b, [x, 0.755, z], [0.016, 0.15, 0.005], 0.0015);
  addChamferBox(b, [x, 0.684, z], [0.02, 0.03, 0.007], 0.002);
  for (const y of [0.676, 0.69]) addChamferBox(b, [x, y, z + 0.002], [0.014, 0.004, 0.004], 0.001);
  return makePart({
    id: "bay_varilla_astil",
    label: "Ástil extraído de la varilla",
    cacheKey: "bay_varilla_astil",
    builder: b,
    color: C.steel,
    pickId: "varilla_nivel",
    active: state.activePart === "varilla_nivel",
    metallic: 0.6,
    roughness: 0.3,
    surface: S.brushed,
    anim: targetAnim([x, 0.73, z], [0, 1, 0], 0.25, 0.3, [0, 0.05, 0]),
  });
}

function buildDipstickHandle(state) {
  if (!state.dipstickPulled) return null;
  const b = createBuilder();
  // Marca de aceite en la punta de la varilla (solo cuando está extraída).
  setMaterial(b, MAT.oil);
  addChamferBox(b, [DIPSTICK.x, 0.662, DIPSTICK.z], [0.021, 0.032, 0.0085], 0.002);
  return makePart({
    id: "bay_varilla_marca",
    label: "Marca de nivel en la varilla",
    cacheKey: "bay_varilla_marca",
    builder: b,
    color: C.oil,
    pickId: null,
    roughness: 0.3,
    metallic: 0,
    surface: S.polished,
    anim: targetAnim([DIPSTICK.x, 0.73, DIPSTICK.z], [0, 1, 0], 0.25, 0.3, [0, 0.05, 0]),
  });
}

function buildUnion(state) {
  const b = createBuilder();
  const [ux, uy, uz] = [UNION.x, UNION.y, UNION.z];
  if (state.unionRemoved) {
    // Unión extraída: base roscada con alojamiento (agujero) en la cara frontal.
    setMaterial(b, MAT.aluDark);
    addRevolve(b, {
      center: [ux, uy, uz], axis: "x", segments: 40,
      profile: [
        [0, -0.06], [0.052, -0.06], [0.058, -0.054], [0.058, -0.046], [0.052, -0.04], [0.05, -0.02],
        [0.05, 0.04], [0.05, 0.056], [0.046, 0.062], [0.034, 0.062], [0.031, 0.056], [0.031, 0.03],
        [0.026, 0.026], [0.026, 0.02], [0, 0.02],
      ],
    });
    setMaterial(b, MAT.hole);
    addRevolve(b, { center: [ux, uy, uz], axis: "x", segments: 24, profile: [[0, 0.026], [0.0255, 0.026], [0.0255, 0.02], [0, 0.02]] });
  } else {
    // Unión instalada: base, hexágono grande, espárrago roscado hacia el filtro y collarín.
    setMaterial(b, MAT.steelMid);
    addRevolve(b, {
      center: [ux, uy, uz], axis: "x", segments: 40,
      profile: [
        [0, -0.06], [0.052, -0.06], [0.058, -0.054], [0.058, -0.046], [0.052, -0.04], [0.05, -0.02],
        [0.05, 0.03], [0.046, 0.04], [0.036, 0.044], [0, 0.044],
      ],
    });
    setMaterial(b, MAT.steel);
    addRevolve(b, {
      center: [ux, uy, uz], axis: "x", segments: 6, theta0: Math.PI / 6,
      profile: [[0, 0.044], [0.044, 0.044], [0.05, 0.052], [0.05, 0.076], [0.044, 0.084], [0.026, 0.084], [0, 0.084]],
    });
    addThreadedRod(b, [ux, uy, uz], "x", 0.08, 0.118, 0.02, 0.0265, 0.0046, 28);
    addWasher(b, [ux + 0.033, uy, uz], "x", 0.026, 0.034, 0.008, { segments: 28, bevel: 0.002 });
  }
  return makePart({
    id: "bay_union_filtro",
    label: state.unionRemoved ? "Unión del filtro extraída" : "Unión del filtro de aceite",
    cacheKey: "bay_union_filtro:" + (state.unionRemoved ? "out" : "in"),
    builder: b,
    color: state.unionRemoved ? C.aluDark : C.steel,
    pickId: "union_filtro",
    active: state.activePart === "union_filtro",
    metallic: 0.72,
    roughness: 0.3,
    surface: state.unionRemoved ? S.castAlu : S.brushed,
    anim: targetAnim([ux + 0.03, uy, uz], [1, 0, 0], 0.14, 1.6, [0.075, 0, 0]),
  });
}

function buildUnionRing(state) {
  if (state.unionRemoved || !state.unionTightened) return null;
  const b = createBuilder();
  // Marca visual de unión apretada (aro dorado ilustrativo, no es un dato).
  addWasher(b, [UNION.x + 0.082, UNION.y, UNION.z], "x", 0.026, 0.052, 0.012, { segments: 32, bevel: 0.003 });
  return makePart({
    id: "bay_union_aro",
    label: "Marca visual de unión apretada",
    cacheKey: "bay_union_aro",
    builder: b,
    color: C.gold,
    pickId: "union_filtro",
    active: state.activePart === "union_filtro",
    metallic: 0.65,
    roughness: 0.25,
    emissive: [0.1, 0.08, 0.01],
    anim: targetAnim([UNION.x + 0.03, UNION.y, UNION.z], [1, 0, 0], 0.14, 1.6, [0.075, 0, 0]),
  });
}

const FILTER_CENTER_INSTALLED = 1.6;
const FILTER_CENTER_PRESENTED = 1.635;

function filterCenterFor(state) {
  if (!state.filterRemoved) return FILTER_CENTER_INSTALLED;
  return state.filterNew ? FILTER_CENTER_PRESENTED : null;
}

function buildFilterSeat(state) {
  const b = createBuilder();
  const [uy, uz] = [FILTER_AXIS.y, FILTER_AXIS.z];
  if (state.unionRemoved) {
    setMaterial(b, MAT.aluDark);
    addRevolve(b, { center: [UNION.x, uy, uz], axis: "x", segments: 30, profile: [[0, -0.02], [0.028, -0.02], [0.031, -0.014], [0.031, 0.04], [0.027, 0.046], [0, 0.046]] });
  } else {
    // Placa de montaje del filtro sobre el jefe de la tapa de distribución: brida, resalte y
    // refuerzos.
    setMaterial(b, MAT.aluDark);
    addRevolve(b, {
      center: [UNION.x, uy, uz], axis: "x", segments: 40,
      profile: [
        [0, -0.012], [0.064, -0.012], [0.07, -0.008], [0.07, -0.002], [0.062, 0.004], [0.054, 0.006],
        [0.048, 0.012], [0.046, 0.044], [0.042, 0.05], [0, 0.05],
      ],
    });
    setMaterial(b, MAT.steel);
    for (const a of [0.6, 2.2, 3.8, 5.4]) {
      addBolt(b, [UNION.x + 0.003, uy + Math.sin(a) * 0.059, uz + Math.cos(a) * 0.059], "x", { radius: 0.007, height: 0.006, washerRadius: 0.0105, washerHeight: 0.0025 });
    }
  }
  return makePart({
    id: "bay_filtro_asiento",
    label: "Asiento del filtro de aceite",
    cacheKey: "bay_filtro_asiento:" + (state.unionRemoved ? "open" : "closed"),
    builder: b,
    color: C.aluDark,
    pickId: "filtro_aceite",
    active: state.activePart === "filtro_aceite",
    metallic: 0.5,
    roughness: 0.42,
    surface: S.castAlu,
  });
}

function buildFilter(state) {
  const center = filterCenterFor(state);
  if (center === null) return null;
  const b = createBuilder();
  // Filtro de aceite tipo bote: base de montaje de acero, cordón de goma, cuerpo cilíndrico
  // pintado, banda acanalada en el extremo cerrado (donde agarra la SST) y tapa con resalte.
  const c0 = [center, FILTER_AXIS.y, FILTER_AXIS.z];
  setMaterial(b, MAT.filterBase);
  addRevolve(b, {
    center: c0, axis: "x", segments: 56,
    profile: [[0, -0.052], [0.05, -0.052], [0.054, -0.05], [0.054, -0.036], [0.052, -0.034]],
  });
  setMaterial(b, MAT.rubber);
  addRevolve(b, {
    center: c0, axis: "x", segments: 56,
    profile: [[0.052, -0.034], [0.0562, -0.03], [0.0562, -0.022], [0.052, -0.018]],
  });
  setMaterial(b, state.filterNew ? MAT.filterNew : MAT.filterDirty);
  addRevolve(b, {
    center: c0, axis: "x", segments: 72,
    profile: [
      [0.052, -0.018], [0.054, -0.016], [0.054, 0.026],
      [0.0565, 0.03], [0.0565, 0.038], [0.0565, 0.046], [0.0565, 0.052],
      [0.05, 0.055], [0.048, 0.058], [0.032, 0.061], [0.02, 0.062], [0.019, 0.066], [0.012, 0.0675], [0, 0.068],
    ],
    radial: (theta, i) => (i >= 3 && i <= 5 ? 1 + 0.045 * Math.cos(theta * 18) : 1),
  });
  const presented = state.filterRemoved && state.filterNew;
  const label = presented ? "Filtro nuevo listo para colocar" : state.filterRemoved ? "Asiento del filtro (filtro extraído)" : state.filterNew ? "Filtro de aceite nuevo" : "Filtro de aceite";
  return makePart({
    id: "bay_filtro_aceite",
    label,
    // Clave por pieza y estado visual (GT-155/P3-04): usado instalado ("in"), nuevo instalado
    // ("in-new") y nuevo presentado delante del asiento ("new") tienen colores por vértice
    // distintos (MAT.filterDirty / MAT.filterNew) y no deben compartir geometría memorizada.
    cacheKey: "bay_filtro_aceite:" + (center === FILTER_CENTER_PRESENTED ? "new" : state.filterNew ? "in-new" : "in"),
    builder: b,
    color: state.filterNew ? C.filterNew : C.filterDirty,
    pickId: "filtro_aceite",
    active: state.activePart === "filtro_aceite",
    metallic: 0.12,
    roughness: 0.42,
    surface: S.painted,
    anim: targetAnim([FILTER_CENTER_INSTALLED, FILTER_AXIS.y, FILTER_AXIS.z], [1, 0, 0], 0.3, 2.6, [0.038, 0, 0]),
  });
}

function buildFilterGasket(state) {
  const center = filterCenterFor(state);
  if (center === null) return null;
  const b = createBuilder();
  // Goma de sellado en la cara de montaje: verde si ya está lubricada, oscura si no.
  setMaterial(b, state.filterNew ? MAT.gasketGreen : MAT.rubber);
  addWasher(b, [center - 0.065, FILTER_AXIS.y, FILTER_AXIS.z], "x", 0.046, 0.06, 0.012, { segments: 40, bevel: 0.003 });
  return makePart({
    id: "bay_filtro_goma",
    label: "Goma de sellado del filtro",
    cacheKey: "bay_filtro_goma:" + (state.filterNew ? "lubed" : "dry"),
    builder: b,
    color: state.filterNew ? C.gasketGreen : C.rubber,
    pickId: "filtro_aceite",
    active: state.activePart === "filtro_aceite",
    roughness: 0.8,
    metallic: 0,
    surface: S.rubber,
    anim: targetAnim([center, FILTER_AXIS.y, FILTER_AXIS.z], [1, 0, 0], 0.3, 2.6, [0.038, 0, 0]),
  });
}

function buildFilterRing(state) {
  if (state.filterRemoved || !state.filterTightened) return null;
  const b = createBuilder();
  // Marca visual de filtro apretado (aro dorado ilustrativo).
  addWasher(b, [1.668, FILTER_AXIS.y, FILTER_AXIS.z], "x", 0.024, 0.042, 0.01, { segments: 32, bevel: 0.0025 });
  return makePart({
    id: "bay_filtro_aro",
    label: "Marca visual de filtro apretado",
    cacheKey: "bay_filtro_aro",
    builder: b,
    color: C.gold,
    pickId: "filtro_aceite",
    active: state.activePart === "filtro_aceite",
    metallic: 0.65,
    roughness: 0.25,
    emissive: [0.1, 0.08, 0.01],
    anim: targetAnim([FILTER_CENTER_INSTALLED, FILTER_AXIS.y, FILTER_AXIS.z], [1, 0, 0], 0.3, 2.6, [0.038, 0, 0]),
  });
}

// Cárter de aceite: caja de acero con brida atornillada al bloque, paredes escalonadas, cazoleta
// profunda, nervios estampados y jefe roscado del tapón de vaciado.
function buildOilPan(state) {
  const b = createBuilder();
  const cx = 1.165;
  const cz = 0;
  const ring = (y, hx, hz, r) => roundedRectPoints(cx, cz, y, hx, hz, r, 5);
  setMaterial(b, state.filled ? MAT.aluDark : MAT.pan);
  const outer = [
    ring(0.325, 0.255, 0.21, 0.05),
    ring(0.305, 0.255, 0.21, 0.05),
    ring(0.29, 0.24, 0.195, 0.05),
    ring(0.23, 0.23, 0.185, 0.05),
    ring(0.175, 0.222, 0.177, 0.05),
    ring(0.145, 0.214, 0.169, 0.048),
    ring(0.125, 0.196, 0.152, 0.045),
  ];
  addLoft(b, outer, { capEnd: true });
  // Cara superior de la brida, labio interior y fondo interior.
  const rimInner = ring(0.325, 0.214, 0.17, 0.045);
  addLoft(b, [outer[0], rimInner], {});
  const innerLower = ring(0.3, 0.21, 0.166, 0.045);
  addLoft(b, [rimInner, innerLower], {});
  addOrientedFan(b, [cx, 0.3, cz], innerLower, [0, 1, 0]);
  // Nervios laterales de refuerzo (estampados en los costados).
  for (const side of [-1, 1]) {
    for (const x of [0.99, 1.12, 1.25, 1.36]) addChamferBox(b, [x, 0.21, side * 0.198], [0.02, 0.11, 0.03], 0.006);
  }
  // Refuerzos del fondo (dos costillas longitudinales).
  for (const z of [-0.075, 0.075]) addChamferBox(b, [1.16, 0.118, z], [0.24, 0.014, 0.02], 0.004);
  // Jefe roscado del tapón de vaciado en el tercio delantero del cárter.
  setMaterial(b, MAT.steelDark);
  addRevolve(b, { center: [DRAIN.x, 0.1, DRAIN.z], axis: "y", segments: 40, profile: [[0, 0], [0.048, 0], [0.052, 0.006], [0.052, 0.036], [0.042, 0.05], [0, 0.05]] });
  addTorus(b, [DRAIN.x, 0.103, DRAIN.z], "y", 0.046, 0.004, { segments: 40, tubeSegments: 8 });
  return makePart({
    id: "bay_carter",
    label: "Cárter de aceite",
    cacheKey: "bay_carter:" + (state.filled ? "filled" : "dry"),
    builder: b,
    color: state.filled ? C.aluDark : C.pan,
    pickId: "carter",
    active: state.activePart === "carter",
    metallic: 0.6,
    roughness: 0.42,
    surface: S.brushed,
    anim: targetAnim([1.16, 0.2, 0], [0, 1, 0], 0.05, 0.3, [0, -0.02, 0]),
  });
}

function buildPanBolts() {
  const b = createBuilder();
  // Tornillería perimetral de la brida del cárter: cabezas hexagonales con brida y arandela.
  setMaterial(b, MAT.steelDark);
  const spots = [];
  for (const z of [-0.185, 0.185]) for (const x of [0.945, 1.055, 1.175, 1.3, 1.385]) spots.push([x, z]);
  for (const z of [-0.09, 0, 0.09]) for (const x of [0.925, 1.405]) spots.push([x, z]);
  for (const [x, z] of spots) {
    addBolt(b, [x, 0.294, z], "y", { radius: 0.0085, height: 0.009, washerRadius: 0.013, washerHeight: 0.003, washerSegments: 16 });
  }
  return makePart({
    id: "bay_carter_tornillos",
    label: "Tornillos de la brida del cárter",
    cacheKey: "bay_carter_tornillos",
    builder: b,
    color: C.steelDark,
    pickId: "carter",
    active: false,
    metallic: 0.65,
    roughness: 0.38,
    surface: S.brushed,
  });
}

function buildDrainPlug(state) {
  const b = createBuilder();
  const x = DRAIN.x;
  const cy = 0.093;
  if (state.plugInstalled) {
    // Tapón de vaciado: cabeza hexagonal con chaflán, brida de asiento y vástago roscado.
    setMaterial(b, MAT.steel);
    addRevolve(b, {
      center: [x, cy, 0], axis: "y", segments: 6, theta0: Math.PI / 6,
      profile: [[0, -0.03], [0.019, -0.03], [0.0235, -0.027], [0.027, -0.024], [0.027, -0.007], [0.0235, -0.004], [0, -0.004]],
    });
    addRevolve(b, {
      center: [x, cy, 0], axis: "y", segments: 36,
      profile: [[0, -0.004], [0.03, -0.004], [0.033, -0.002], [0.033, 0.001], [0.03, 0.004], [0.022, 0.004], [0, 0.004]],
    });
    addThreadedRod(b, [x, cy, 0], "y", 0.003, 0.026, 0.018, 0.0215, 0.0045, 26);
  } else {
    // Tapón extraído: orificio oscuro con rosca interior en el jefe del cárter.
    setMaterial(b, MAT.hole);
    addRevolve(b, {
      center: [x, 0.1, 0], axis: "y", segments: 32,
      profile: [[0.023, 0.02], [0.0245, 0.018], [0.0245, -0.002], [0.021, -0.006], [0.019, -0.006], [0, -0.006]],
    });
  }
  return makePart({
    id: "bay_tapon_vaciado",
    label: state.plugInstalled ? "Tapón de vaciado del cárter" : "Orificio de vaciado (tapón extraído)",
    cacheKey: "bay_tapon_vaciado:" + (state.plugInstalled ? "in" : "out"),
    builder: b,
    color: state.plugInstalled ? C.steel : C.hole,
    pickId: "tapon_vaciado",
    active: state.activePart === "tapon_vaciado",
    metallic: state.plugInstalled ? 0.75 : 0.05,
    roughness: state.plugInstalled ? 0.28 : 0.7,
    surface: state.plugInstalled ? S.brushed : S.smooth,
    anim: targetAnim([DRAIN.x, 0.088, DRAIN.z], [0, 1, 0], 0.14, 2.4, [0, -0.035, 0]),
  });
}

function buildPlugGasket(state) {
  if (!state.plugInstalled && !state.gasketNew) return null;
  const b = createBuilder();
  // Junta de aplastamiento: nueva cobriza, usada gris; se asienta entre la brida del tapón y el
  // jefe del cárter (también visible sola cuando ya está colocada y falta el tapón).
  setMaterial(b, state.gasketNew ? MAT.copper : MAT.gasketOld);
  addWasher(b, [DRAIN.x, 0.097, DRAIN.z], "y", 0.0235, 0.037, 0.009, { segments: 36, bevel: 0.0025 });
  return makePart({
    id: "bay_tapon_junta",
    label: state.gasketNew ? "Junta nueva del tapón (cobriza)" : "Junta del tapón de vaciado",
    cacheKey: "bay_tapon_junta:" + (state.gasketNew ? "new" : "old"),
    builder: b,
    color: state.gasketNew ? C.copper : C.gasketOld,
    pickId: "tapon_vaciado",
    active: state.activePart === "tapon_vaciado",
    metallic: state.gasketNew ? 0.7 : 0.4,
    roughness: 0.32,
    surface: state.gasketNew ? S.brushed : S.smooth,
    anim: targetAnim([DRAIN.x, 0.088, DRAIN.z], [0, 1, 0], 0.14, 2.4, [0, -0.035, 0]),
  });
}

function buildPlugRing(state) {
  if (!state.plugInstalled || !state.plugTightened) return null;
  const b = createBuilder();
  // Marca visual de tapón apretado (aro dorado ilustrativo, no es un dato).
  addWasher(b, [DRAIN.x, 0.063, DRAIN.z], "y", 0.029, 0.041, 0.01, { segments: 32, bevel: 0.0025 });
  return makePart({
    id: "bay_tapon_aro",
    label: "Marca visual de tapón apretado",
    cacheKey: "bay_tapon_aro",
    builder: b,
    color: C.gold,
    pickId: "tapon_vaciado",
    active: state.activePart === "tapon_vaciado",
    metallic: 0.65,
    roughness: 0.25,
    emissive: [0.1, 0.08, 0.01],
    anim: targetAnim([DRAIN.x, 0.088, DRAIN.z], [0, 1, 0], 0.14, 2.4, [0, -0.035, 0]),
  });
}

function buildFunnel(state, funnelOn) {
  if (!funnelOn) return null;
  const b = createBuilder();
  const cx = FILLER.x;
  const cz = FILLER.z;
  // Embudo sobre la boca de llenado (bancada izquierda, −Z): cono con borde enrollado,
  // cuello dentro del orificio y asa lateral.
  addRevolve(b, {
    center: [cx, 0, cz], axis: "y", segments: 40,
    profile: [
      [0.016, 0.7], [0.02, 0.708], [0.024, 0.735], [0.032, 0.755], [0.06, 0.815], [0.082, 0.85],
      [0.09, 0.86], [0.09, 0.872], [0.082, 0.878], [0.076, 0.872], [0.076, 0.862], [0.054, 0.825],
      [0.028, 0.782], [0.02, 0.76], [0.016, 0.74], [0.016, 0.7],
    ],
  });
  addTube(b, [
    [cx + 0.082, 0.858, cz],
    [cx + 0.12, 0.87, cz],
    [cx + 0.124, 0.848, cz],
    [cx + 0.102, 0.82, cz],
  ], 0.008, { segments: 12 });
  return makePart({
    id: "bay_embudo",
    label: "Embudo (ilustrativo)",
    cacheKey: "bay_embudo",
    builder: b,
    color: C.aluLight,
    pickId: null,
    metallic: 0.3,
    roughness: 0.45,
    anim: targetAnim([cx, 0.86, cz], [0, 0, 1], 0.06, 0.06, [0, 0, 0]),
  });
}

function buildFunnelOil(state, funnelOn) {
  if (!funnelOn) return null;
  const b = createBuilder();
  const cx = FILLER.x;
  const cz = FILLER.z;
  // Aceite nuevo: hilo de llenado y superficie dentro del cono (ilustrativo).
  addTube(b, [[cx, 0.888, cz], [cx, 0.86, cz], [cx, 0.835, cz]], 0.007, { segments: 12, radii: [0.0085, 0.0075, 0.006] });
  const pool = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    pool.push([cx + Math.cos(a) * 0.066, 0.838, cz + Math.sin(a) * 0.066]);
  }
  addOrientedFan(b, [cx, 0.838, cz], pool, [0, 1, 0]);
  return makePart({
    id: "bay_embudo_aceite",
    label: "Aceite nuevo en el embudo (ilustrativo)",
    cacheKey: "bay_embudo_aceite",
    builder: b,
    color: C.oil,
    pickId: null,
    roughness: 0.22,
    metallic: 0,
    anim: targetAnim([cx, 0.86, cz], [0, 0, 1], 0.06, 0.06, [0, 0, 0]),
  });
}

// Bandeja y chorro de vaciado: van en el SUELO, no suben con el coche.
function buildDrainTray(state, trayOn) {
  if (!trayOn) return null;
  const b = createBuilder();
  const cx = DRAIN.x;
  const cz = DRAIN.z;
  const ring = (y, hx, hz, r) => roundedRectPoints(cx, cz, y, hx, hz, r, 4);
  // Bandeja de recogida: cubeta con borde enrollado, asa y refuerzos.
  const outer = [
    ring(0.07, 0.275, 0.2, 0.05),
    ring(0.058, 0.272, 0.197, 0.05),
    ring(0.03, 0.262, 0.188, 0.045),
    ring(0.006, 0.25, 0.178, 0.04),
    ring(0.0, 0.244, 0.172, 0.038),
  ];
  addLoft(b, outer, { capEnd: true });
  const innerRim = ring(0.066, 0.262, 0.188, 0.045);
  addLoft(b, [outer[0], innerRim], {});
  const innerFloor = ring(0.022, 0.238, 0.166, 0.036);
  addLoft(b, [innerRim, innerFloor], {});
  addOrientedFan(b, [cx, 0.022, cz], innerFloor, [0, 1, 0]);
  // Asa en D en el lado derecho con agarre estriado.
  for (const z of [-0.09, 0.09]) addChamferBox(b, [cx + 0.302, 0.082, z], [0.05, 0.032, 0.022], 0.006);
  addBeam(b, [cx + 0.328, 0.09, -0.1], [cx + 0.328, 0.09, 0.1], 0.022, 0.022);
  addRevolve(b, {
    center: [cx + 0.328, 0.09, 0], axis: "z", segments: 24,
    profile: [[0, -0.06], [0.011, -0.06], [0.015, -0.052], [0.015, 0.052], [0.011, 0.06], [0, 0.06]],
    radial: (theta, i) => (i === 2 ? 1 + 0.12 * (Math.cos(theta * 12) > 0 ? 1 : -1) : 1),
  });
  // Refuerzos laterales y pico de vertido en una esquina.
  for (const side of [-1, 1]) {
    for (const dx of [-0.13, 0.04]) addChamferBox(b, [cx + dx, 0.045, side * 0.194], [0.1, 0.02, 0.012], 0.004);
  }
  addChamferBox(b, [cx - 0.262, 0.066, -0.16], [0.05, 0.02, 0.06], 0.006);
  return makePart({
    id: "bay_bandeja",
    label: "Bandeja de recogida de aceite usado",
    cacheKey: "bay_bandeja",
    builder: b,
    color: C.tray,
    pickId: null,
    lifted: false,
    metallic: 0.2,
    roughness: 0.65,
    anim: targetAnim([DRAIN.x, 0.05, 0], [1, 0, 0], 0.05, 0.05, [0, 0, 0]),
  });
}

function buildTrayOil(state, trayOn) {
  if (!trayOn || (!state.oilDrained && !state.draining && !state.oilInTray)) return null;
  const b = createBuilder();
  const y = 0.048;
  // Superficie de aceite usado en la bandeja.
  const ringPts = roundedRectPoints(DRAIN.x, DRAIN.z, y, 0.246, 0.172, 0.04, 4);
  addOrientedFan(b, [DRAIN.x, y, DRAIN.z], ringPts, [0, 1, 0]);
  // Un par de ondas concéntricas alrededor del punto de caída.
  addTorus(b, [DRAIN.x, y + 0.002, DRAIN.z], "y", 0.04, 0.004, { segments: 24, tubeSegments: 6 });
  return makePart({
    id: "bay_bandeja_aceite",
    label: "Aceite usado en la bandeja",
    cacheKey: "bay_bandeja_aceite",
    builder: b,
    color: C.oilDark,
    pickId: null,
    lifted: false,
    roughness: 0.22,
    metallic: 0,
    anim: targetAnim([DRAIN.x, 0.05, 0], [1, 0, 0], 0.05, 0.05, [0, 0, 0]),
  });
}

function buildDrainStream(state, trayOn, streamOn) {
  if (!streamOn || !trayOn) return null;
  const b = createBuilder();
  // Chorro de aceite usado desde el orificio del cárter hasta la bandeja (ilustrativo), con
  // ligera curvatura y ensanchamiento al caer.
  const top = (state.lifted ? state.liftY : 0) + 0.098;
  const bottom = 0.05;
  const mid = bottom + (top - bottom) * 0.45;
  addTube(b, [
    [DRAIN.x, top, DRAIN.z],
    [DRAIN.x - 0.0015, mid, 0.003],
    [DRAIN.x, bottom, 0],
  ], 0.008, { segments: 12, radii: [0.007, 0.008, 0.012] });
  return makePart({
    id: "bay_chorro_vaciado",
    label: "Chorro de aceite usado (ilustrativo)",
    cacheKey: "bay_chorro_vaciado:" + String(top),
    builder: b,
    color: C.oil,
    pickId: null,
    lifted: false,
    roughness: 0.22,
    metallic: 0,
  });
}


// --- Consumibles, residuos y orden del taller (GT-133 visual) --------------------------------
// Piezas de PRESENTACIÓN en el suelo del puesto, fuera de la carrocería y sin subir con el
// elevador (`lifted: false`). Solo se construyen si la interfaz envía su bandera (derivada de los
// estados de dominio que devuelve el núcleo); si la bandera no llega, la pieza no existe y no se
// inventa nada. Las posiciones son aproximadas de modelado (no son cotas ni un dato del pack),
// no llevan marcas ni cifras y no contienen valores de aceite ni de consumibles.
const CONSUMABLES = Object.freeze({
  bottle: Object.freeze([1.44, 1.06]),
  filterBox: Object.freeze([0.98, 1.06]),
  gasketTray: Object.freeze([1.42, 0.34]),
  rag: Object.freeze([1.68, 1.1]),
});

export const BAY_CONSUMABLE_POSITIONS = Object.freeze({
  oilBottle: CONSUMABLES.bottle,
  filterBox: CONSUMABLES.filterBox,
  gasketTray: CONSUMABLES.gasketTray,
  rag: CONSUMABLES.rag,
});

function floorFlagBase(def) {
  return {
    ...def,
    pickId: null,
    lifted: false,
  };
}

// Garrafa de aceite nuevo: cuerpo con hombro y cuello, banda de etiqueta lisa (sin texto),
// asa lateral y tapón estriado. Se retira cuando la interfaz deja de enviar `oilBottle`.
function buildOilBottleNew(state) {
  if (!state.oilBottle) return null;
  const cx = CONSUMABLES.bottle[0];
  const cz = CONSUMABLES.bottle[1];
  const b = createBuilder();
  const ring = (y, hx, hz, r) => roundedRectPoints(cx, cz, y, hx, hz, r, 4);
  setMaterial(b, MAT.bottle);
  addLoft(b, [
    ring(0.008, 0.07, 0.046, 0.02),
    ring(0.03, 0.076, 0.05, 0.022),
    ring(0.185, 0.076, 0.05, 0.022),
    ring(0.215, 0.05, 0.036, 0.02),
    ring(0.232, 0.028, 0.026, 0.012),
  ], { capStart: true, capEnd: true });
  // Etiqueta lisa (banda clara, sin texto ni cifras).
  setMaterial(b, MAT.bottleLabel);
  addLoft(b, [ring(0.085, 0.0775, 0.051, 0.022), ring(0.155, 0.0775, 0.051, 0.022)], {});
  // Asa lateral: dos montantes y un travesaño.
  setMaterial(b, MAT.bottle);
  for (const dz of [-0.026, 0.026]) addBeam(b, [cx - 0.066, 0.2, cz + dz], [cx - 0.104, 0.205, cz + dz], 0.012, 0.012);
  addBeam(b, [cx - 0.104, 0.205, cz - 0.032], [cx - 0.104, 0.205, cz + 0.032], 0.014, 0.014);
  // Tapón estriado (presentación; sin marca).
  setMaterial(b, MAT.yellow);
  addRevolve(b, {
    center: [cx, 0.232, cz], axis: "y", segments: 24,
    profile: [[0, 0], [0.024, 0], [0.026, 0.004], [0.026, 0.018], [0.022, 0.024], [0, 0.024]],
    radial: (theta) => 1 + 0.06 * Math.max(0, Math.cos(theta * 12)),
  });
  return makePart(floorFlagBase({
    id: "bay_garrafa_aceite",
    label: "Garrafa de aceite nuevo (ilustrativa)",
    cacheKey: "bay_garrafa_aceite",
    builder: b,
    color: C.bottle,
    hideBelowGround: true,
    metallic: 0.03,
    roughness: 0.5,
    surface: S.plastic,
  }));
}

// Caja de cartón abierta con el filtro de aceite nuevo dentro (visible antes de instalarlo).
function buildFilterBox(state) {
  if (!state.filterBox) return null;
  const cx = CONSUMABLES.filterBox[0];
  const cz = CONSUMABLES.filterBox[1];
  const b = createBuilder();
  const ring = (y, hx, hz, r) => roundedRectPoints(cx, cz, y, hx, hz, r, 3);
  // Caja: paredes exteriores, fondo y borde superior; sin tapa para que se vea el filtro.
  setMaterial(b, MAT.cardboard);
  addLoft(b, [
    ring(0.078, 0.1, 0.08, 0.012),
    ring(0.07, 0.1, 0.08, 0.012),
    ring(0.004, 0.1, 0.08, 0.012),
    ring(0, 0.1, 0.08, 0.012),
  ], { capEnd: true });
  // Solapas laterales abiertas (dos placas inclinadas) y refuerzo interior más oscuro.
  setMaterial(b, MAT.cardboardDark);
  addChamferBox(b, [cx, 0.081, cz - 0.084], [0.16, 0.008, 0.02], 0.003);
  addChamferBox(b, [cx, 0.081, cz + 0.084], [0.16, 0.008, 0.02], 0.003);
  addQuad(b, [cx - 0.09, 0.006, cz - 0.07], [cx + 0.09, 0.006, cz - 0.07], [cx + 0.09, 0.006, cz + 0.07], [cx - 0.09, 0.006, cz + 0.07], [0, 1, 0]);
  // Filtro nuevo asomando en la caja: base metálica, cuerpo azul y tapa con resalte.
  setMaterial(b, MAT.filterBase);
  addRevolve(b, { center: [cx, 0.008, cz], axis: "y", segments: 32, profile: [[0, 0], [0.044, 0], [0.046, 0.004], [0.046, 0.016], [0.042, 0.02], [0, 0.02]] });
  setMaterial(b, MAT.filterNew);
  addRevolve(b, {
    center: [cx, 0.02, cz], axis: "y", segments: 36,
    profile: [[0, 0], [0.042, 0], [0.044, 0.004], [0.044, 0.07], [0.041, 0.076], [0.026, 0.08], [0.014, 0.08], [0.012, 0.084], [0, 0.084]],
    radial: (theta, i) => (i >= 2 && i <= 3 ? 1 + 0.05 * Math.cos(theta * 16) : 1),
  });
  setMaterial(b, MAT.gasketGreen);
  addWasher(b, [cx, 0.018, cz], "y", 0.034, 0.045, 0.006, { segments: 28, bevel: 0.0015 });
  return makePart(floorFlagBase({
    id: "bay_caja_filtro",
    label: "Caja con filtro de aceite nuevo (ilustrativa)",
    cacheKey: "bay_caja_filtro",
    builder: b,
    color: C.cardboard,
    hideBelowGround: true,
    metallic: 0.04,
    roughness: 0.74,
    surface: S.smooth,
  }));
}

// Bandeja con la junta nueva del tapón (aro cobrizo) antes de colocarla. Se queda a ras de
// suelo junto a la bandeja de vaciado y se ve también desde la cámara de bajos (la bandeja de
// vaciado del vano tampoco tiene hideBelowGround).
function buildGasketTray(state) {
  if (!state.gasketTray) return null;
  const cx = CONSUMABLES.gasketTray[0];
  const cz = CONSUMABLES.gasketTray[1];
  const b = createBuilder();
  const ring = (y, hx, hz, r) => roundedRectPoints(cx, cz, y, hx, hz, r, 3);
  setMaterial(b, MAT.blister);
  addLoft(b, [ring(0.014, 0.07, 0.055, 0.012), ring(0.011, 0.07, 0.055, 0.012), ring(0.002, 0.066, 0.051, 0.012), ring(0, 0.066, 0.051, 0.012)], { capEnd: true });
  // Hueco interior (fondo oscuro) y junta nueva cobriza.
  setMaterial(b, MAT.hole);
  addQuad(b, [cx - 0.056, 0.006, cz - 0.043], [cx + 0.056, 0.006, cz - 0.043], [cx + 0.056, 0.006, cz + 0.043], [cx - 0.056, 0.006, cz + 0.043], [0, 1, 0]);
  setMaterial(b, MAT.copper);
  addWasher(b, [cx, 0.008, cz], "y", 0.0235, 0.037, 0.009, { segments: 28, bevel: 0.002 });
  return makePart(floorFlagBase({
    id: "bay_bandeja_junta",
    label: "Bandeja con la junta nueva del tapón (ilustrativa)",
    cacheKey: "bay_bandeja_junta",
    builder: b,
    color: C.blister,
    hideBelowGround: false,
    metallic: 0.08,
    roughness: 0.46,
    surface: S.plastic,
  }));
}

// Trapo plegado en el suelo junto al puesto (presentación; se retira al recoger el taller).
function buildWorkshopRag(state) {
  if (!state.rag) return null;
  const cx = CONSUMABLES.rag[0];
  const cz = CONSUMABLES.rag[1];
  const b = createBuilder();
  const ring = (y, hx, hz, ox, oz) => roundedRectPoints(cx + ox, cz + oz, y, hx, hz, 0.018, 3);
  setMaterial(b, MAT.rag);
  // Dos pliegues superpuestos con ligera torsión (sin ejes simétricos para que se lea como tela).
  addLoft(b, [ring(0.034, 0.08, 0.052, 0.006, 0.004), ring(0.026, 0.084, 0.056, 0.004, 0.002), ring(0.002, 0.09, 0.062, 0, 0), ring(0, 0.09, 0.062, 0, 0)], { capEnd: true });
  addLoft(b, [ring(0.03, 0.07, 0.036, -0.02, 0.03), ring(0.022, 0.074, 0.04, -0.018, 0.028), ring(0.012, 0.078, 0.044, -0.016, 0.026)], { capStart: true, capEnd: true });
  return makePart(floorFlagBase({
    id: "bay_trapo",
    label: "Trapo de taller plegado (ilustrativo)",
    cacheKey: "bay_trapo",
    builder: b,
    color: C.rag,
    hideBelowGround: true,
    metallic: 0,
    roughness: 0.92,
    surface: S.smooth,
  }));
}

// Vano actual (legado): construye todas las piezas del vano y de las piezas de lubricación con las
// funciones procedurales de este módulo. Determinista: mismo estado de entrada, misma geometría.
// Devuelve { parts, state }. Se conserva como respaldo fail-closed de la escena de presentación: si
// la especificación no valida o el constructor falla, buildBay pinta este vano completo (nunca una
// escena a medias).
function buildBayLegado(input) {
  const state = resolveBayState(input);
  const gesture = state.use !== null ? state.use.gesture : null;
  const gestureToolKind = state.use !== null ? state.use.toolKind : null;
  const gestureUse = gesture !== null;
  const funnelOn = state.filling || (gesture === "llenar" && gestureToolKind === "embudo");
  const trayOn = state.trayOut || gesture === "vaciar";
  const streamOn = state.draining || gesture === "vaciar";
  const oilInTray = state.oilDrained || state.draining || gesture === "vaciar";
  // Herramienta en mano: la del gesto en curso (si tiene modelo propio) o, en reposo, la elegida.
  let hand = null;
  if (gestureUse && gestureToolKind !== null && HAND_TOOL_KINDS.includes(gestureToolKind)) {
    hand = { kind: gestureToolKind, part: state.use.part };
  } else if (state.tool !== null) {
    hand = { kind: state.tool.kind, part: state.tool.part };
  }
  const filterCenter = filterCenterFor(state);
  const toolDef = hand === null
    ? null
    : buildHandTool(hand.kind, hand.part, {
        filterCenterX: filterCenter === null ? FILTER_CENTER_INSTALLED : filterCenter,
        filterAxis: FILTER_AXIS,
        union: UNION,
        colors: { tool: C.steel, chrome: C.chrome, rag: C.rag },
        materials: { chrome: MAT.chrome, steel: MAT.steel, toolSteel: MAT.toolSteel, toolDark: MAT.toolDark, grip: MAT.grip, rag: MAT.rag, plastic: MAT.plastic },
      });
  const trayState = oilInTray && !state.oilDrained && !state.draining ? { ...state, oilDrained: true } : state;
  const parts = [
    buildBayWalls(),
    buildBaySeals(),
    buildBayFloor(),
    buildRadiator(),
    buildRadiatorFan(),
    buildFrontSupport(),
    buildEngine(state.engineRunning),
    buildEngineCovers(),
    buildFilterCap(),
    buildIntake(),
    buildEngineFront(),
    buildPulleys(),
    buildBelt(),
    buildExhaustDetails(),
    buildAirbox(),
    buildResonator(),
    buildBattery(),
    buildBatteryTerminal(),
    buildFuseBox(),
    buildStrutTowers(),
    buildCoolantReservoir(),
    buildRadiatorHoses(),
    buildHoseClamps(),
    buildAlternator(),
    buildStrutBar(),
    buildBrakeReservoir(),
    buildEngineLoom(),
    buildFillerNeck(state),
    buildDipstickTube(),
    buildDipstick(state),
    buildDipstickCollar(state),
    buildDipstickShaft(state),
    buildDipstickHandle(state),
    buildUnion(state),
    buildUnionRing(state),
    buildFilterSeat(state),
    buildFilter(state),
    buildFilterGasket(state),
    buildFilterRing(state),
    buildOilPan(state),
    buildPanBolts(),
    buildDrainPlug(state),
    buildPlugGasket(state),
    buildPlugRing(state),
    buildFunnel(state, funnelOn),
    buildFunnelOil(state, funnelOn),
    buildDrainTray(state, trayOn),
    buildTrayOil(trayState, trayOn),
    buildDrainStream(state, trayOn, streamOn),
    // Consumibles, residuos y orden del taller (GT-133 visual): solo si la interfaz los pide.
    buildOilBottleNew(state),
    buildFilterBox(state),
    buildGasketTray(state),
    buildWorkshopRag(state),
    toolDef === null
      ? null
      : makePart({
          id: toolDef.id,
          label: toolDef.label,
          cacheKey: "bay_herramienta:" + hand.kind + ":" + hand.part + ":" + String(filterCenter),
          builder: toolDef.builder,
          color: toolDef.color,
          pickId: null,
          active: false,
          metallic: toolDef.metallic,
          roughness: toolDef.roughness,
          surface: toolDef.surface ?? 0,
          anim: toolDef.anim,
        }),
  ].filter((p) => p !== null);
  if (state.lifted && state.liftY !== 0) {
    for (const part of parts) if (part.lifted) offsetPartY(part, state.liftY);
  }
  return { parts, state };
}

// --- Escena de presentación GT86 (contrato garagetwin/scene-presentation@0.1) ---------------------
// La especificación src/scenes/gt86-bay.js describe zonas, piezas y orden, materiales de escena,
// anclas y presets; el constructor puro (src/scene-builder.js) invoca los builders procedurales
// registrados aquí y aplica esa presentación. La geometría sigue saliendo de las funciones de este
// módulo (idéntica a la del vano legado). Fail-closed: si la especificación no valida o el
// constructor falla, buildBay devuelve el vano legado completo y el motivo queda en ok/reason.

// Contexto de presentación de un estado visual (misma prelude que buildBayLegado): decide qué
// piezas condicionales se pintan (embudo, bandeja, chorro, consumibles, herramienta en mano).
function bayContext(state) {
  const gesture = state.use !== null ? state.use.gesture : null;
  const gestureToolKind = state.use !== null ? state.use.toolKind : null;
  const gestureUse = gesture !== null;
  const funnelOn = state.filling || (gesture === "llenar" && gestureToolKind === "embudo");
  const trayOn = state.trayOut || gesture === "vaciar";
  const streamOn = state.draining || gesture === "vaciar";
  const oilInTray = state.oilDrained || state.draining || gesture === "vaciar";
  let hand = null;
  if (gestureUse && gestureToolKind !== null && HAND_TOOL_KINDS.includes(gestureToolKind)) {
    hand = { kind: gestureToolKind, part: state.use.part };
  } else if (state.tool !== null) {
    hand = { kind: state.tool.kind, part: state.tool.part };
  }
  const filterCenter = filterCenterFor(state);
  const toolDef = hand === null
    ? null
    : buildHandTool(hand.kind, hand.part, {
        filterCenterX: filterCenter === null ? FILTER_CENTER_INSTALLED : filterCenter,
        filterAxis: FILTER_AXIS,
        union: UNION,
        colors: { tool: C.steel, chrome: C.chrome, rag: C.rag },
        materials: { chrome: MAT.chrome, steel: MAT.steel, toolSteel: MAT.toolSteel, toolDark: MAT.toolDark, grip: MAT.grip, rag: MAT.rag, plastic: MAT.plastic },
      });
  const trayState = oilInTray && !state.oilDrained && !state.draining ? { ...state, oilDrained: true } : state;
  return { gesture, funnelOn, trayOn, streamOn, oilInTray, hand, filterCenter, toolDef, trayState };
}

function contextCached(state, ctx) {
  let cx = ctx.memo.get("bayContext");
  if (cx === undefined) {
    cx = bayContext(state);
    ctx.memo.set("bayContext", cx);
  }
  return cx;
}

// Pieza con variante de presentación (etiqueta/material por estado) declarada en part.states.
function withVariant(part, variant) {
  if (part === null || part === undefined) return null;
  return { part, variant };
}

// Herramienta en mano: mismo makePart que usaba el vano legado (id/label/material según toolDef).
function buildHandToolPart(cx) {
  if (cx.toolDef === null) return null;
  const hand = cx.hand;
  return makePart({
    id: cx.toolDef.id,
    label: cx.toolDef.label,
    cacheKey: "bay_herramienta:" + hand.kind + ":" + hand.part + ":" + String(cx.filterCenter),
    builder: cx.toolDef.builder,
    color: cx.toolDef.color,
    pickId: null,
    active: false,
    metallic: cx.toolDef.metallic,
    roughness: cx.toolDef.roughness,
    surface: cx.toolDef.surface ?? 0,
    anim: cx.toolDef.anim,
  });
}

function toolBuilder(kind) {
  return (state, partSpec, ctx) => {
    const cx = contextCached(state, ctx);
    if (cx.hand === null || cx.hand.kind !== kind) return null;
    return buildHandToolPart(cx);
  };
}

// Registro de builders procedurales de la escena GT86: nombre en la spec -> función (estado, pieza)
// que devuelve una pieza, null (pieza no aplica en este estado) o { part, variant }.
export const BAY_SCENE_BUILDERS = Object.freeze({
  bayWalls: () => buildBayWalls(),
  baySeals: () => buildBaySeals(),
  bayFloor: () => buildBayFloor(),
  radiator: () => buildRadiator(),
  radiatorFan: () => buildRadiatorFan(),
  frontSupport: () => buildFrontSupport(),
  engine: (state) => buildEngine(state.engineRunning),
  engineCovers: () => buildEngineCovers(),
  filterCap: () => buildFilterCap(),
  intake: () => buildIntake(),
  engineFront: () => buildEngineFront(),
  pulleys: () => buildPulleys(),
  belt: () => buildBelt(),
  exhaustDetails: () => buildExhaustDetails(),
  airbox: () => buildAirbox(),
  resonator: () => buildResonator(),
  battery: () => buildBattery(),
  batteryTerminal: () => buildBatteryTerminal(),
  fuseBox: () => buildFuseBox(),
  strutTowers: () => buildStrutTowers(),
  coolantReservoir: () => buildCoolantReservoir(),
  radiatorHoses: () => buildRadiatorHoses(),
  hoseClamps: () => buildHoseClamps(),
  alternator: () => buildAlternator(),
  strutBar: () => buildStrutBar(),
  brakeReservoir: () => buildBrakeReservoir(),
  engineLoom: () => buildEngineLoom(),
  fillerNeck: (state) => withVariant(buildFillerNeck(state), state.capRemoved ? "removed" : null),
  dipstickTube: () => buildDipstickTube(),
  dipstick: (state) => buildDipstick(state),
  dipstickCollar: (state) => buildDipstickCollar(state),
  dipstickShaft: (state) => buildDipstickShaft(state),
  dipstickHandle: (state) => buildDipstickHandle(state),
  union: (state) => withVariant(buildUnion(state), state.unionRemoved ? "removed" : null),
  unionRing: (state) => buildUnionRing(state),
  filterSeat: (state) => buildFilterSeat(state),
  filter: (state) => withVariant(buildFilter(state), state.filterRemoved ? "presented_new" : state.filterNew ? "installed_new" : null),
  filterGasket: (state) => withVariant(buildFilterGasket(state), state.filterNew ? "new" : null),
  filterRing: (state) => buildFilterRing(state),
  oilPan: (state) => withVariant(buildOilPan(state), state.filled ? "filled" : null),
  panBolts: () => buildPanBolts(),
  drainPlug: (state) => withVariant(buildDrainPlug(state), state.plugInstalled ? null : "removed"),
  plugGasket: (state) => withVariant(buildPlugGasket(state), state.gasketNew ? "new" : null),
  plugRing: (state) => buildPlugRing(state),
  funnel: (state, partSpec, ctx) => buildFunnel(state, contextCached(state, ctx).funnelOn),
  funnelOil: (state, partSpec, ctx) => buildFunnelOil(state, contextCached(state, ctx).funnelOn),
  drainTray: (state, partSpec, ctx) => buildDrainTray(state, contextCached(state, ctx).trayOn),
  trayOil: (state, partSpec, ctx) => {
    const cx = contextCached(state, ctx);
    return buildTrayOil(cx.trayState, cx.trayOn);
  },
  drainStream: (state, partSpec, ctx) => {
    const cx = contextCached(state, ctx);
    return buildDrainStream(state, cx.trayOn, cx.streamOn);
  },
  oilBottle: (state) => buildOilBottleNew(state),
  filterBox: (state) => buildFilterBox(state),
  gasketTray: (state) => buildGasketTray(state),
  workshopRag: (state) => buildWorkshopRag(state),
  handToolLlaveDinamometrica: toolBuilder("llave_dinamometrica"),
  handToolLlaveEspecial: toolBuilder("llave_especial"),
  handToolLlave: toolBuilder("llave"),
  handToolTrapo: toolBuilder("trapo"),
});

// Elevación de presentación: las piezas elevables suben con el coche (copia de posiciones, sin
// mutar la geometría memorizada). Mismo criterio que el final de buildBayLegado.
function aplicarElevacion(parts, estado) {
  if (estado.lifted && estado.liftY !== 0) {
    for (const part of parts) if (part.lifted) offsetPartY(part, estado.liftY);
  }
  return parts;
}

// Única llamada a construirEscena compartida por la ruta pura y la de respaldo: valida la
// especificación, construye con los builders del vano y aplica la elevación de presentación.
// Devuelve { ok, reason, parts, state }; si falla, parts es [] (nunca a medias).
function construirVanoInterno(spec, estado) {
  const scene = construirEscena(spec, estado, { builders: BAY_SCENE_BUILDERS, maxTriangleBudget: BAY_TRIANGLE_BUDGET });
  if (scene.ok) aplicarElevacion(scene.parts, estado);
  return { ok: scene.ok, reason: scene.reason, parts: scene.parts, state: scene.state };
}

// Intento puro de escena de presentación: resuelve el estado y delega en la llamada única.
export function construirVanoConEscena(spec, input) {
  const estado = resolveBayState(input);
  return construirVanoInterno(spec, estado);
}

// Escena de presentación con respaldo fail-closed: si la especificación no valida o el constructor
// falla, se pinta el vano legado completo y se devuelve el motivo en reason. Reutiliza el
// resultado/error de la llamada única a construirEscena (sin duplicarla).
export function construirVanoConRespaldo(spec, input) {
  const estado = resolveBayState(input);
  const scene = construirVanoInterno(spec, estado);
  if (scene.ok) return { ok: true, reason: null, parts: scene.parts, state: scene.state };
  const legado = buildBayLegado(estado);
  return { ok: false, reason: scene.reason, parts: legado.parts, state: legado.state };
}

// Construye todas las piezas del vano y de las piezas de lubricación a partir de la escena de
// presentación GT86 (spec + constructor puro); si la escena no es válida cae al vano legado.
// Determinista: mismo estado de entrada, misma geometría. Devuelve { parts, state }.
export function buildBay(input) {
  const resultado = construirVanoConRespaldo(GT86_BAY_SCENE, input);
  return { parts: resultado.parts, state: resultado.state };
}

// Picking por CPU sobre las piezas del vano: devuelve la pieza pulsable más cercana al rayo.
export function pickBay(parts, ray) {
  if (!Array.isArray(parts)) return null;
  let best = null;
  for (const part of parts) {
    if (part.pickId === null || part.pickId === undefined) continue;
    if (rayAabb(ray.origin, ray.dir, part.geometry.aabb) === null) continue;
    const pos = part.geometry.positions;
    for (let o = 0; o + 8 < pos.length; o += 9) {
      const t = rayTriangle(ray.origin, ray.dir, [pos[o], pos[o + 1], pos[o + 2]], [pos[o + 3], pos[o + 4], pos[o + 5]], [pos[o + 6], pos[o + 7], pos[o + 8]]);
      if (t !== null && (best === null || t < best.t)) best = { partId: part.pickId, part: part.id, label: part.label, t };
    }
  }
  return best;
}

// Posición ilustrativa del centro de cada pieza (coordenadas del coche, sin la elevación), para
// que la interfaz pueda enfocar la cámara en el paso activo y para los hotspots del visor. Son
// las mismas posiciones aproximadas de los marcadores; no son una medida verificada.
// Tabla única de anclas de las piezas del vano: la usan el enfoque de cámara (getBayPartPosition),
// los hotspots del modelo fiel (src/hotspots.js la importa tal cual) y las pruebas de anclaje.
// Cada valor se deriva de las constantes de geometría (FILLER, DIPSTICK, FILTER_AXIS, UNION,
// DRAIN) para que mover una pieza mueva con ella su ancla.
export const BAY_PART_POSITIONS = Object.freeze({
  tapa_llenado: Object.freeze([FILLER.x, ANCHOR_Y.filler, FILLER.z]),
  varilla_nivel: Object.freeze([DIPSTICK.x, ANCHOR_Y.dipstick, DIPSTICK.z]),
  filtro_aceite: Object.freeze([FILTER_CENTER_INSTALLED, FILTER_AXIS.y, FILTER_AXIS.z]),
  union_filtro: Object.freeze([UNION.x + 0.02, UNION.y, UNION.z]),
  carter: Object.freeze([1.16, 0.17, 0]),
  tapon_vaciado: Object.freeze([DRAIN.x, ANCHOR_Y.drain, DRAIN.z]),
  motor: Object.freeze([1.15, 0.6, 0]),
});

// La animación de gestos y las herramientas se exportan también desde aquí para quien use el
// módulo del vano directamente (la API pública las reexporta en src/index.js).
export const BAY_HAND_TOOL_KINDS = HAND_TOOL_KINDS;
export const BAY_HAND_TOOL_PARTS = BAY_TOOL_PARTS;
export const BAY_HAND_GESTURES = GESTURE_NAMES;
export const BAY_HAND_GESTURE_MS = BAY_GESTURE_MS;
export { BAY_GESTURES, BAY_GESTURE_MS, BAY_TOOL_KINDS, BAY_TOOL_PARTS, applyBayMotion, buildHandTool };



