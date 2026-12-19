// packages/viewer-3d/src/gt86-model.js
// Escena de demostración: Toyota GT86 (ZN6) completo por zonas, con geometría procedural propia.
// IMPORTANTE: es un modelo ILUSTRATIVO. Las proporciones siguen cotas de referencia (ver README, §3),
// pero las posiciones de los marcadores son aproximadas y NO están verificadas: no sirven como
// referencia de taller. No contiene reglas de dominio ni valores del pack.
// El visor es agnóstico del vehículo: esta escena es solo un proveedor de datos de demostración.

import { DEG } from "./math3d.js";
import { createBuilder, addBox, addCylinder, addLoft, buildGeometry } from "./geometry.js";

export const SCENE_ID = "gt86-zn6-zonas-ilustrativo";
export const INITIAL_ZONE_ID = "bajos_lubricacion";
export const ELEVATION = 0.45;

// Cotas de referencia del modelo, en metros. Son proporciones de modelado, NO especificaciones del pack.
// Origen de cada una (detalle y localizadores en el README):
//   - biblioteca BRM-ES (S-017): batalla.
//   - biblioteca RM2098-ES (S-014) y ficha de la unidad (S-013): neumático y llanta.
//   - referencias públicas del modelo, no contenidas en la biblioteca: largo, ancho, alto, voladizos, vías y altura libre.
export const DIMENSIONS = Object.freeze({
  length: 4.24,
  width: 1.775,
  height: 1.285,
  wheelbase: 2.57,
  frontOverhang: 0.86,
  rearOverhang: 0.81,
  trackFront: 1.52,
  trackRear: 1.54,
  groundClearance: 0.125,
  tireDiameter: 0.6253, // 215/45R17: 17 in + 2 x 215 mm x 0,45
  tireWidth: 0.215,
  rimDiameter: 0.4318, // 17 in
});

// Ejes de referencia del modelo: X hacia delante, Y arriba, Z hacia la derecha del vehículo.
// El origen está en el suelo, en el punto medio de la batalla.
export const AXLE_FRONT_X = DIMENSIONS.wheelbase / 2;
export const AXLE_REAR_X = -DIMENSIONS.wheelbase / 2;
export const NOSE_X = AXLE_FRONT_X + DIMENSIONS.frontOverhang;
export const TAIL_X = AXLE_REAR_X - DIMENSIONS.rearOverhang;
const WHEEL_Y = DIMENSIONS.tireDiameter / 2;
const TRACK_FRONT_Z = DIMENSIONS.trackFront / 2;
const TRACK_REAR_Z = DIMENSIONS.trackRear / 2;
const ARCH_RADIUS = 0.36; // paso de rueda: radio del neumático más una holgura de modelado
const STRIP = 0.07; // franja superior del costado (faros y pilotos se apoyan en ella)

// Puntos de la carrocería tomados de la biblioteca y situados en el sistema del modelo (metros).
// Sirven para comprobar proporciones; no son medidas de taller.
//   x: distancia longitudinal desde la línea cero M/m (orificio estándar del refuerzo del piso delantero),
//      leída de la planta de la parte inferior; la posición de los ejes respecto a esa línea es una
//      estimación de modelado (ver README), con una incertidumbre de varias decenas de milímetros.
//   y: altura sobre el suelo = altura sobre la línea de datos del BRM + altura libre de referencia.
//   z: semiancho (la mitad de la distancia entre puntos simétricos de la planta).
const DATA_LINE_Y = DIMENSIONS.groundClearance;
const ZERO_LINE_X = AXLE_FRONT_X - 1.64;
const fromZero = (mm) => ZERO_LINE_X + mm / 1000;
const fromDataLine = (mm) => DATA_LINE_Y + mm / 1000;
export const REFERENCE_POINTS = Object.freeze({
  floorCrossmemberHole: Object.freeze({ x: ZERO_LINE_X, y: fromDataLine(75), z: 0.418 }),
  frontLowerCoverNut: Object.freeze({ x: fromZero(2040), y: fromDataLine(100), z: 0.506 }),
  rearAxleHole: Object.freeze({ x: fromZero(-991), y: fromDataLine(466), z: 0.53 }),
  rearSideMemberHole: Object.freeze({ x: fromZero(-1478), y: fromDataLine(339), z: 0.427 }),
});

// Posiciones de apoyo y de gato: aproximación por lectura de una ilustración sin escala (ver README).
const SUPPORT_Z = 0.72;
const SUPPORT_FRONT_X = AXLE_FRONT_X - 0.523;
const SUPPORT_REAR_X = AXLE_REAR_X + 0.598;
const JACK_FRONT_X = AXLE_FRONT_X + 0.4;
const JACK_REAR_X = AXLE_REAR_X;

export const COLOR = Object.freeze({
  paint: [0.34, 0.45, 0.58],
  glass: [0.13, 0.18, 0.24],
  trim: [0.09, 0.1, 0.12],
  floor: [0.34, 0.36, 0.4],
  lamp: [0.86, 0.88, 0.9],
  tail: [0.72, 0.22, 0.22],
  engine: [0.47, 0.48, 0.5],
  intake: [0.26, 0.27, 0.3],
  battery: [0.2, 0.23, 0.27],
  radiator: [0.32, 0.34, 0.37],
  oil: [0.79, 0.48, 0.25],
  oilDark: [0.62, 0.37, 0.19],
  steel: [0.68, 0.7, 0.73],
  chassis: [0.46, 0.48, 0.53],
  support: [0.18, 0.44, 0.37],
  jack: [0.17, 0.36, 0.55],
  tire: [0.08, 0.08, 0.09],
  rim: [0.62, 0.64, 0.67],
  disc: [0.48, 0.49, 0.52],
  caliper: [0.69, 0.39, 0.4],
  seat: [0.21, 0.23, 0.27],
  dash: [0.15, 0.16, 0.18],
  stand: [0.69, 0.39, 0.4],
});

// Secciones transversales de la carrocería, de delante a atrás.
// [x, ySuelo, yFaldón, yMedio, yCintura, yBordeTecho, yTecho, wSuelo, wMáx, wCintura, wTecho]
// El suelo queda por encima del borde inferior del faldón: los bajos (cárter, travesaños, escape) cuelgan
// por debajo del suelo y se ven desde abajo. Las secciones de paso de rueda (a menos de ARCH_RADIUS de
// un eje) sustituyen el borde inferior del costado por el arco del paso y añaden su pared interior.
const STATION_ROWS = [
  [NOSE_X, 0.19, 0.19, 0.36, 0.52, 0.59, 0.6, 0.42, 0.58, 0.56, 0.4],
  [2.09, 0.19, 0.185, 0.38, 0.555, 0.628, 0.645, 0.52, 0.7, 0.665, 0.47],
  [2.0, 0.195, 0.18, 0.41, 0.61, 0.672, 0.695, 0.64, 0.785, 0.755, 0.54],
  [1.8, 0.2, 0.165, 0.44, 0.68, 0.74, 0.765, 0.7, 0.85, 0.815, 0.6],
  [1.645, 0.205, 0.155, 0.46, 0.735, 0.788, 0.815, 0.72, 0.868, 0.835, 0.635],
  [1.605, 0.205, 0.155, 0.47, 0.755, 0.8, 0.828, 0.6, 0.872, 0.84, 0.64],
  [1.535, 0.205, 0.155, 0.47, 0.77, 0.812, 0.842, 0.6, 0.876, 0.845, 0.65],
  [1.435, 0.205, 0.15, 0.47, 0.78, 0.822, 0.852, 0.6, 0.878, 0.848, 0.655],
  [AXLE_FRONT_X, 0.205, 0.15, 0.47, 0.79, 0.832, 0.862, 0.6, 0.878, 0.85, 0.66],
  [1.135, 0.205, 0.145, 0.48, 0.805, 0.845, 0.875, 0.6, 0.876, 0.85, 0.665],
  [1.035, 0.205, 0.14, 0.49, 0.815, 0.855, 0.885, 0.6, 0.873, 0.848, 0.67],
  [0.965, 0.205, 0.135, 0.5, 0.822, 0.862, 0.892, 0.6, 0.87, 0.846, 0.672],
  [0.925, 0.205, 0.13, 0.51, 0.828, 0.868, 0.898, 0.72, 0.868, 0.845, 0.675],
  [0.7, 0.21, 0.13, 0.52, 0.85, 0.885, 0.912, 0.7, 0.858, 0.838, 0.685],
  [0.6, 0.21, 0.13, 0.53, 0.862, 0.9, 0.925, 0.7, 0.855, 0.835, 0.7],
  [0.28, 0.21, 0.13, 0.53, 0.885, 1.075, 1.095, 0.7, 0.85, 0.832, 0.62],
  [-0.05, 0.21, 0.13, 0.53, 0.895, 1.215, 1.245, 0.7, 0.848, 0.83, 0.565],
  [-0.3, 0.21, 0.13, 0.53, 0.905, 1.255, 1.285, 0.7, 0.848, 0.83, 0.555],
  [-0.58, 0.21, 0.13, 0.53, 0.915, 1.245, 1.275, 0.7, 0.85, 0.835, 0.55],
  [-0.75, 0.22, 0.135, 0.53, 0.925, 1.215, 1.245, 0.7, 0.855, 0.84, 0.548],
  [-0.925, 0.25, 0.16, 0.53, 0.938, 1.15, 1.178, 0.7, 0.868, 0.855, 0.56],
  [-0.965, 0.26, 0.17, 0.5, 0.94, 1.135, 1.162, 0.6, 0.872, 0.858, 0.563],
  [-1.035, 0.27, 0.19, 0.5, 0.943, 1.11, 1.137, 0.6, 0.878, 0.862, 0.57],
  [-1.135, 0.29, 0.21, 0.5, 0.945, 1.075, 1.1, 0.6, 0.884, 0.868, 0.58],
  [AXLE_REAR_X, 0.32, 0.24, 0.5, 0.945, 1.035, 1.058, 0.6, 0.8875, 0.872, 0.595],
  [-1.435, 0.33, 0.25, 0.5, 0.943, 0.995, 1.015, 0.6, 0.8875, 0.87, 0.61],
  [-1.535, 0.33, 0.26, 0.5, 0.94, 0.972, 0.99, 0.6, 0.885, 0.866, 0.625],
  [-1.605, 0.33, 0.265, 0.5, 0.937, 0.962, 0.98, 0.6, 0.882, 0.862, 0.63],
  [-1.645, 0.33, 0.27, 0.5, 0.934, 0.958, 0.976, 0.7, 0.878, 0.858, 0.635],
  [-1.8, 0.33, 0.285, 0.51, 0.922, 0.95, 0.966, 0.7, 0.862, 0.842, 0.63],
  [-2.0, 0.32, 0.3, 0.52, 0.905, 0.95, 0.972, 0.64, 0.82, 0.8, 0.6],
  [-2.06, 0.31, 0.305, 0.52, 0.74, 0.885, 0.905, 0.58, 0.78, 0.76, 0.58],
  [TAIL_X, 0.3, 0.31, 0.5, 0.68, 0.73, 0.74, 0.52, 0.69, 0.66, 0.5],
];

// Índice del tramo i (entre dos secciones) -> nombre de la zona de la carrocería.
export const SEGMENT_REGIONS = Object.freeze([
  "frontal", "frontal",
  "capo", "capo", "capo", "capo", "capo", "capo", "capo", "capo", "capo", "capo", "capo", "capo",
  "parabrisas", "parabrisas",
  "techo", "techo", "techo",
  "luneta", "luneta", "luneta", "luneta", "luneta", "luneta", "luneta", "luneta", "luneta",
  "maletero", "maletero",
  "trasera", "trasera",
]);

function makeStation(row) {
  const [x, yFloor, ySill, yMid, yBelt, yTopEdge, yTop, wFloor, wMax, wBelt, wTop] = row;
  const dx = Math.min(Math.abs(x - AXLE_FRONT_X), Math.abs(x - AXLE_REAR_X));
  const inArch = dx < ARCH_RADIUS - 1e-9;
  const yArch = inArch ? WHEEL_Y + Math.sqrt(ARCH_RADIUS * ARCH_RADIUS - dx * dx) : null;
  const yLower = inArch ? yArch : ySill;
  const yMidEff = inArch ? Math.max(yMid, yArch + 0.02) : yMid;
  const tStrip = (yBelt - STRIP - yMidEff) / (yBelt - yMidEff);
  return {
    x,
    yFloor,
    ySill,
    yWell: inArch ? yArch : yFloor,
    yLower,
    yMid: yMidEff,
    yBelt,
    yTopEdge,
    yTop,
    wFloor,
    wMax,
    wBelt,
    wTop,
    wStrip: wMax + (wBelt - wMax) * tStrip,
    inArch,
  };
}

export const STATIONS = STATION_ROWS.map(makeStation);

// Anillo cerrado de 16 puntos. Mitad derecha (0..8): centro del suelo, borde del suelo, techo de la
// pared del paso de rueda, borde inferior del costado, punto más ancho, franja, cintura, borde del
// techo y centro del techo. La mitad izquierda (9..15) es el reflejo de 7..1.
// Bandas (j): 0 suelo, 1 pared del paso, 2 bajo del faldón / techo del paso, 3 costado bajo,
// 4 costado medio, 5 franja, 6 hombro (aleta, ventanilla o pilar), 7 techo; 8..15 las simétricas.
export function ringOf(s) {
  const right = [
    [s.x, s.yFloor, 0],
    [s.x, s.yFloor, s.wFloor],
    [s.x, s.yWell, s.wFloor],
    [s.x, s.yLower, s.wMax],
    [s.x, s.yMid, s.wMax],
    [s.x, s.yBelt - STRIP, s.wStrip],
    [s.x, s.yBelt, s.wBelt],
    [s.x, s.yTopEdge, s.wTop],
    [s.x, s.yTop, 0],
  ];
  const left = [];
  for (let i = 7; i >= 1; i--) left.push([right[i][0], right[i][1], -right[i][2]]);
  return right.concat(left);
}

// Banda del lado derecho (0..7) a la que pertenece la banda j del anillo.
export const bandOf = (j) => (j < 8 ? j : 15 - j);

const between = (i, a, b) => i >= a && i <= b;
const isLampBand = (i, k) => between(i, 0, 2) && (k === 5 || k === 6);
const isTailLampBand = (i, k) => i === 31 && k === 5;

// Reparto de la carrocería en piezas por zona (tramo i, banda k del lado derecho).
export const LOFT_PARTS = [
  { id: "suelo", zone: "bajos_lubricacion", label: "Suelo de la carrocería", color: COLOR.floor, select: (i, k) => k === 0 },
  { id: "faldones", zone: "bajos_lubricacion", label: "Faldones y pasos de rueda", color: COLOR.floor, select: (i, k) => k === 1 || k === 2 },
  { id: "parachoques_delantero", zone: "delantera", label: "Parachoques delantero", color: COLOR.paint, capStart: true, select: (i, k) => between(i, 0, 1) && k >= 3 && !isLampBand(i, k) },
  { id: "faros", zone: "delantera", label: "Faros delanteros", color: COLOR.lamp, select: (i, k) => isLampBand(i, k) },
  { id: "aletas_delanteras", zone: "delantera", label: "Aletas delanteras", color: COLOR.paint, select: (i, k) => ((between(i, 2, 12) && k >= 3 && k <= 6) || (i === 13 && k === 6)) && !isLampBand(i, k) },
  { id: "capo", zone: "hueco_motor", label: "Capó", color: COLOR.paint, role: "cover", select: (i, k) => between(i, 2, 13) && k === 7 },
  { id: "parabrisas", zone: "interior", label: "Parabrisas", color: COLOR.glass, role: "cover", select: (i, k) => between(i, 14, 15) && k === 7 },
  { id: "cristales", zone: "interior", label: "Ventanillas", color: COLOR.glass, role: "cover", select: (i, k) => between(i, 14, 19) && k === 6 },
  { id: "puertas", zone: "interior", label: "Puertas", color: COLOR.paint, role: "cover", select: (i, k) => between(i, 13, 17) && k >= 3 && k <= 5 },
  { id: "techo", zone: "interior", label: "Techo", color: COLOR.paint, role: "cover", select: (i, k) => between(i, 16, 18) && k === 7 },
  { id: "luneta", zone: "interior", label: "Luneta trasera", color: COLOR.glass, role: "cover", select: (i, k) => between(i, 19, 27) && k === 7 },
  { id: "aletas_traseras", zone: "trasera", label: "Aletas traseras", color: COLOR.paint, select: (i, k) => between(i, 18, 29) && k >= 3 && k <= 6 && !(k === 6 && between(i, 18, 19)) },
  { id: "maletero", zone: "trasera", label: "Tapa del maletero", color: COLOR.paint, select: (i, k) => between(i, 28, 29) && k === 7 },
  { id: "pilotos", zone: "trasera", label: "Pilotos traseros", color: COLOR.tail, select: (i, k) => isTailLampBand(i, k) },
  { id: "parachoques_trasero", zone: "trasera", label: "Parachoques trasero", color: COLOR.paint, capEnd: true, select: (i, k) => between(i, 30, 31) && k >= 3 && k <= 7 && !isTailLampBand(i, k) },
];

export const WHEELS = [
  { key: "del_izq", label: "delantera izquierda", x: AXLE_FRONT_X, z: -TRACK_FRONT_Z },
  { key: "del_der", label: "delantera derecha", x: AXLE_FRONT_X, z: TRACK_FRONT_Z },
  { key: "tras_izq", label: "trasera izquierda", x: AXLE_REAR_X, z: -TRACK_REAR_Z },
  { key: "tras_der", label: "trasera derecha", x: AXLE_REAR_X, z: TRACK_REAR_Z },
];

export const SUPPORTS = [
  { key: "del_izq", label: "delantero izquierdo", x: SUPPORT_FRONT_X, z: -SUPPORT_Z },
  { key: "del_der", label: "delantero derecho", x: SUPPORT_FRONT_X, z: SUPPORT_Z },
  { key: "tras_izq", label: "trasero izquierdo", x: SUPPORT_REAR_X, z: -SUPPORT_Z },
  { key: "tras_der", label: "trasero derecho", x: SUPPORT_REAR_X, z: SUPPORT_Z },
];

const PAD_HALF = 0.01;

// Piezas añadidas: cajas y cilindros alineados con los ejes.
const EXTRA_PARTS = [
  { id: "rejilla", zone: "delantera", label: "Rejilla delantera", color: COLOR.trim, boxes: [[[NOSE_X + 0.004, 0.525, 0], [0.012, 0.04, 0.6]]] },
  { id: "difusor_trasero", zone: "trasera", label: "Difusor trasero", color: COLOR.trim, boxes: [[[TAIL_X + 0.006, 0.37, 0], [0.03, 0.12, 1.0]]] },
  { id: "espejos", zone: "interior", label: "Espejos retrovisores", color: COLOR.paint, boxes: [[[0.46, 0.905, 0.885], [0.08, 0.09, 0.14]], [[0.46, 0.905, -0.885], [0.08, 0.09, 0.14]], [[0.47, 0.875, 0.83], [0.04, 0.03, 0.05]], [[0.47, 0.875, -0.83], [0.04, 0.03, 0.05]]] },
  { id: "motor_bloque", zone: "hueco_motor", label: "Bloque motor (forma esquemática)", color: COLOR.engine, boxes: [[[1.12, 0.44, 0], [0.56, 0.34, 0.5]], [[1.12, 0.5, -0.33], [0.54, 0.24, 0.18]], [[1.12, 0.5, 0.33], [0.54, 0.24, 0.18]], [[1.42, 0.45, 0], [0.05, 0.36, 0.62]]] },
  { id: "motor_admision", zone: "hueco_motor", label: "Admisión (forma esquemática)", color: COLOR.intake, boxes: [[[1.1, 0.655, -0.08], [0.44, 0.09, 0.4]]] },
  { id: "bateria", zone: "hueco_motor", label: "Batería (forma esquemática)", color: COLOR.battery, boxes: [[[1.62, 0.66, -0.5], [0.24, 0.18, 0.17]]] },
  { id: "filtro_aire", zone: "hueco_motor", label: "Caja de aire (forma esquemática)", color: COLOR.intake, boxes: [[[1.5, 0.65, 0.51], [0.3, 0.16, 0.2]]] },
  { id: "radiador", zone: "hueco_motor", label: "Radiador (forma esquemática)", color: COLOR.radiator, boxes: [[[1.93, 0.46, 0], [0.05, 0.36, 1.04]]] },
  { id: "torretas", zone: "hueco_motor", label: "Torretas (forma esquemática)", color: COLOR.engine, cylinders: [{ center: [AXLE_FRONT_X, 0.775, 0.62], radius: 0.085, length: 0.06, axis: "y" }, { center: [AXLE_FRONT_X, 0.775, -0.62], radius: 0.085, length: 0.06, axis: "y" }] },
  { id: "tapa_llenado", zone: "bajos_lubricacion", label: "Tapa de llenado de aceite", color: COLOR.oil, cylinders: [{ center: [1.2, 0.64, -0.34], radius: 0.035, length: 0.04, axis: "y" }] },
  { id: "filtro_aceite", zone: "bajos_lubricacion", label: "Filtro de aceite", color: COLOR.oilDark, cylinders: [{ center: [1.545, 0.46, 0.18], radius: 0.042, length: 0.1, axis: "x" }] },
  { id: "union_filtro", zone: "bajos_lubricacion", label: "Unión del filtro", color: COLOR.steel, cylinders: [{ center: [1.47, 0.46, 0.18], radius: 0.026, length: 0.05, axis: "x" }] },
  { id: "tapon_vaciado", zone: "bajos_lubricacion", label: "Tapón de vaciado", color: COLOR.steel, cylinders: [{ center: [1.09, 0.118, 0], radius: 0.022, length: 0.03, axis: "y" }] },
  { id: "transmision", zone: "bajos_lubricacion", label: "Transmisión (forma esquemática)", color: COLOR.engine, boxes: [[[0.69, 0.345, 0], [0.3, 0.35, 0.44]], [[0.32, 0.285, 0], [0.44, 0.23, 0.26]]] },
  { id: "travesano_delantero", zone: "bajos_lubricacion", label: "Travesaño delantero (forma esquemática)", color: COLOR.chassis, boxes: [[[0.76, 0.17, 0.37], [0.34, 0.06, 0.07]], [[0.76, 0.17, -0.37], [0.34, 0.06, 0.07]], [[0.9, 0.17, 0], [0.06, 0.06, 0.8]], [[0.62, 0.17, 0], [0.06, 0.06, 0.8]]] },
  { id: "eje", zone: "bajos_lubricacion", label: "Eje de transmisión (forma esquemática)", color: COLOR.steel, cylinders: [{ center: [-0.5, 0.19, 0], radius: 0.032, length: 1.2, axis: "x" }] },
  { id: "diferencial", zone: "bajos_lubricacion", label: "Diferencial trasero (forma esquemática)", color: COLOR.engine, boxes: [[[-1.2, 0.31, 0], [0.3, 0.2, 0.26]]] },
  { id: "travesano_trasero", zone: "bajos_lubricacion", label: "Travesaño trasero (forma esquemática)", color: COLOR.chassis, boxes: [[[AXLE_REAR_X, 0.235, 0], [0.34, 0.07, 0.8]], [[AXLE_REAR_X, 0.24, 0.46], [0.2, 0.05, 0.16]], [[AXLE_REAR_X, 0.24, -0.46], [0.2, 0.05, 0.16]]] },
  { id: "palieres", zone: "bajos_lubricacion", label: "Palieres traseros (forma esquemática)", color: COLOR.steel, cylinders: [{ center: [AXLE_REAR_X, WHEEL_Y, 0.41], radius: 0.022, length: 0.56, axis: "z" }, { center: [AXLE_REAR_X, WHEEL_Y, -0.41], radius: 0.022, length: 0.56, axis: "z" }] },
  { id: "escape", zone: "bajos_lubricacion", label: "Escape (forma esquemática)", color: COLOR.steel, boxes: [[[1.6, 0.24, 0.3], [0.3, 0.1, 0.16]], [[1.45, 0.33, 0.33], [0.1, 0.14, 0.08]]], cylinders: [{ center: [-0.1, 0.155, 0.26], radius: 0.028, length: 3.1, axis: "x" }, { center: [-2.06, 0.3, 0.36], radius: 0.03, length: 0.12, axis: "x" }] },
  { id: "silenciador", zone: "bajos_lubricacion", label: "Silenciador (forma esquemática)", color: COLOR.radiator, boxes: [[[-1.84, 0.3, 0.3], [0.36, 0.14, 0.24]]] },
  { id: "deposito", zone: "bajos_lubricacion", label: "Depósito (forma esquemática)", color: COLOR.intake, boxes: [[[-0.88, 0.24, 0.2], [0.4, 0.11, 0.36]], [[-0.88, 0.24, -0.2], [0.4, 0.11, 0.36]]] },
  { id: "posicion_gato_delantera", zone: "bajos_lubricacion", label: "Posición del gato delantera (aproximada)", color: COLOR.jack, boxes: [[[JACK_FRONT_X, 0.185, 0], [0.12, 0.02, 0.12]]] },
  { id: "posicion_gato_trasera", zone: "bajos_lubricacion", label: "Posición del gato trasera (aproximada)", color: COLOR.jack, boxes: [[[JACK_REAR_X, 0.2, 0], [0.12, 0.02, 0.12]]] },
  { id: "asiento_izq", zone: "interior", label: "Asiento izquierdo", color: COLOR.seat, boxes: [[[-0.2, 0.4, -0.37], [0.5, 0.14, 0.48]], [[-0.48, 0.72, -0.37], [0.12, 0.56, 0.46]]] },
  { id: "asiento_der", zone: "interior", label: "Asiento derecho", color: COLOR.seat, boxes: [[[-0.2, 0.4, 0.37], [0.5, 0.14, 0.48]], [[-0.48, 0.72, 0.37], [0.12, 0.56, 0.46]]] },
  { id: "salpicadero", zone: "interior", label: "Salpicadero", color: COLOR.dash, boxes: [[[0.48, 0.78, 0], [0.3, 0.2, 1.5]]] },
  { id: "volante", zone: "interior", label: "Volante", color: COLOR.trim, cylinders: [{ center: [0.3, 0.82, -0.37], radius: 0.17, length: 0.03, axis: "x" }] },
  { id: "consola", zone: "interior", label: "Consola central", color: COLOR.dash, boxes: [[[0.0, 0.38, 0], [0.9, 0.2, 0.22]]] },
  { id: "banco_trasero", zone: "interior", label: "Banco trasero", color: COLOR.seat, boxes: [[[-0.98, 0.48, 0], [0.4, 0.26, 1.16]], [[-1.22, 0.75, 0], [0.12, 0.42, 1.1]]] },
];

const MARKER_NOTE =
  "Posición aproximada a partir de documentación interna sin escala: no es una medida verificada; no usar como referencia de taller.";

// Interpola dos magnitudes de las secciones en una x dada (las secciones van de delante a atrás).
function lerpStations(x, pick) {
  for (let i = 0; i < STATIONS.length - 1; i++) {
    const a = STATIONS[i];
    const b = STATIONS[i + 1];
    if (x <= a.x && x >= b.x) {
      const t = (a.x - x) / (a.x - b.x);
      return pick(a) + (pick(b) - pick(a)) * t;
    }
  }
  return 0;
}

// Altura de la superficie del capó en (x, z).
function hoodSurfaceY(x, z) {
  const yEdge = lerpStations(x, (s) => s.yTopEdge);
  const yTop = lerpStations(x, (s) => s.yTop);
  const wTop = lerpStations(x, (s) => s.wTop);
  return yEdge + (yTop - yEdge) * (1 - Math.min(1, Math.abs(z) / wTop));
}

// Altura del bajo del faldón en (x, z): del borde del suelo (wSuelo) al borde exterior (wMáx).
function rockerSurfaceY(x, z) {
  const yFloor = lerpStations(x, (s) => s.yFloor);
  const ySill = lerpStations(x, (s) => s.ySill);
  const wFloor = lerpStations(x, (s) => s.wFloor);
  const wMax = lerpStations(x, (s) => s.wMax);
  if (z <= wFloor) return yFloor;
  return yFloor + (ySill - yFloor) * Math.min(1, (z - wFloor) / (wMax - wFloor));
}

// Abultamiento central del capó: [x, semiancho, realce]
function addHoodBulge(builder) {
  const rows = [
    [1.93, 0.2, 0.006],
    [1.7, 0.29, 0.022],
    [AXLE_FRONT_X, 0.32, 0.028],
    [0.95, 0.32, 0.026],
    [0.74, 0.29, 0.01],
  ];
  const rings = rows.map(([x, half, raise]) => {
    const base = hoodSurfaceY(x, half) - 0.004;
    const top = hoodSurfaceY(x, half * 0.75) + raise;
    return [
      [x, base, -half],
      [x, base, half],
      [x, top, half * 0.75],
      [x, top, -half * 0.75],
    ];
  });
  addLoft(builder, rings, { capStart: true, capEnd: true });
}

// Losa entre dos cuadriláteros (para piezas que no son cajas alineadas con los ejes).
function addSlab(builder, back, front) {
  addLoft(builder, [back, front], { capStart: true, capEnd: true });
}

// Radio de la llanta: prisma plano girado en el plano de la rueda.
function addSpoke(builder, cx, cy, zIn, zOut, angle, r0, r1, halfWidth) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const quad = (z) => [
    [cx + c * r0 - s * halfWidth, cy + s * r0 + c * halfWidth, z],
    [cx + c * r1 - s * halfWidth, cy + s * r1 + c * halfWidth, z],
    [cx + c * r1 + s * halfWidth, cy + s * r1 - c * halfWidth, z],
    [cx + c * r0 + s * halfWidth, cy + s * r0 - c * halfWidth, z],
  ];
  addSlab(builder, quad(zIn), quad(zOut));
}

function buildParts() {
  const parts = [];
  const push = (def, builder) => {
    const geometry = buildGeometry(builder);
    if (geometry.triangleCount === 0) throw new Error("pieza sin geometría: " + def.id);
    parts.push({
      id: def.id,
      zone: def.zone,
      label: def.label,
      role: def.role ?? "solid",
      pose: def.pose ?? null,
      color: def.color,
      geometry,
    });
  };

  const rings = STATIONS.map(ringOf);
  for (const def of LOFT_PARTS) {
    const builder = createBuilder();
    addLoft(builder, rings, {
      select: (i, j) => def.select(i, bandOf(j)),
      capStart: def.capStart === true,
      capEnd: def.capEnd === true,
    });
    if (def.id === "capo") addHoodBulge(builder);
    push(def, builder);
  }

  for (const def of EXTRA_PARTS) {
    const builder = createBuilder();
    for (const [center, size] of def.boxes ?? []) addBox(builder, center, size);
    for (const c of def.cylinders ?? []) addCylinder(builder, c.center, c.radius, c.length, c.axis);
    push(def, builder);
  }

  // Apertura inferior de la parrilla: trapecio sobre el frente del morro.
  {
    const builder = createBuilder();
    const quad = (x) => [
      [x, 0.245, -0.34],
      [x, 0.245, 0.34],
      [x, 0.445, 0.43],
      [x, 0.445, -0.43],
    ];
    addSlab(builder, quad(NOSE_X - 0.004), quad(NOSE_X + 0.008));
    push({ id: "rejilla_inferior", zone: "delantera", label: "Apertura inferior del parachoques", color: COLOR.trim }, builder);
  }

  // Pilotos: losa en la cara trasera que prolonga hacia dentro la franja roja de la esquina.
  {
    const builder = createBuilder();
    for (const s of [1, -1]) {
      const quad = (x) => [
        [x, 0.59, s * 0.26],
        [x, 0.59, s * 0.66],
        [x, 0.675, s * 0.66],
        [x, 0.675, s * 0.26],
      ];
      addSlab(builder, quad(TAIL_X + 0.006), quad(TAIL_X - 0.006));
    }
    push({ id: "pilotos_traseros", zone: "trasera", label: "Pilotos en la tapa del maletero", color: COLOR.tail }, builder);
  }

  // Faros: losa en el frente del morro que prolonga hacia dentro la franja clara de la esquina.
  {
    const builder = createBuilder();
    for (const s of [1, -1]) {
      const quad = (x) => [
        [x, 0.46, s * 0.33],
        [x, 0.46, s * 0.555],
        [x, 0.535, s * 0.555],
        [x, 0.585, s * 0.33],
      ];
      addSlab(builder, quad(NOSE_X - 0.004), quad(NOSE_X + 0.006));
    }
    push({ id: "faros_frontales", zone: "delantera", label: "Faros en el frente del morro", color: COLOR.lamp }, builder);
  }

  // Cárter: tronco de pirámide bajo el bloque (más estrecho en el fondo).
  {
    const builder = createBuilder();
    const top = [
      [0.93, 0.27, -0.21],
      [0.93, 0.27, 0.21],
      [1.4, 0.27, 0.21],
      [1.4, 0.27, -0.21],
    ];
    const bottom = [
      [0.96, 0.125, -0.16],
      [0.96, 0.125, 0.16],
      [1.36, 0.125, 0.16],
      [1.36, 0.125, -0.16],
    ];
    addSlab(builder, top, bottom);
    push({ id: "carter", zone: "bajos_lubricacion", label: "Cárter de aceite", color: COLOR.oil }, builder);
  }

  // Brazos inferiores delanteros: del travesaño (detrás del eje) a la mangueta.
  {
    const builder = createBuilder();
    for (const s of [1, -1]) {
      const inner = [
        [0.86, 0.16, s * 0.37],
        [0.86, 0.2, s * 0.37],
        [0.94, 0.2, s * 0.37],
        [0.94, 0.16, s * 0.37],
      ];
      const outer = [
        [1.25, 0.17, s * 0.66],
        [1.25, 0.21, s * 0.66],
        [1.32, 0.21, s * 0.66],
        [1.32, 0.17, s * 0.66],
      ];
      addSlab(builder, inner, outer);
    }
    push({ id: "brazos_delanteros", zone: "bajos_lubricacion", label: "Brazos inferiores delanteros (forma esquemática)", color: COLOR.chassis }, builder);
  }

  for (const w of WHEELS) {
    const s = Math.sign(w.z);
    const tire = createBuilder();
    addCylinder(tire, [w.x, WHEEL_Y, w.z], WHEEL_Y, DIMENSIONS.tireWidth, "z", 20);
    push({ id: "neumatico_" + w.key, zone: "ruedas_frenos", label: "Neumático " + w.label, color: COLOR.tire }, tire);

    const rim = createBuilder();
    addCylinder(rim, [w.x, WHEEL_Y, w.z], DIMENSIONS.rimDiameter / 2, DIMENSIONS.tireWidth + 0.006, "z", 16);
    const face = w.z + s * (DIMENSIONS.tireWidth / 2 + 0.003);
    for (let n = 0; n < 5; n++) addSpoke(rim, w.x, WHEEL_Y, face - s * 0.002, face + s * 0.01, (n / 5) * Math.PI * 2 + 0.3, 0.03, 0.2, 0.022);
    push({ id: "llanta_" + w.key, zone: "ruedas_frenos", label: "Llanta " + w.label, color: COLOR.rim }, rim);

    const discZ = w.z - s * 0.03;
    const disc = createBuilder();
    addCylinder(disc, [w.x, WHEEL_Y, discZ], 0.15, 0.028, "z", 16);
    push({ id: "disco_" + w.key, zone: "ruedas_frenos", label: "Disco " + w.label, color: COLOR.disc }, disc);

    const caliper = createBuilder();
    addBox(caliper, [w.x + 0.12, WHEEL_Y + 0.05, discZ], [0.08, 0.13, 0.07]);
    push({ id: "pinza_" + w.key, zone: "ruedas_frenos", label: "Pinza " + w.label, color: COLOR.caliper }, caliper);
  }

  for (const p of SUPPORTS) {
    const padY = rockerSurfaceY(p.x, Math.abs(p.z)) - 0.012;
    const pad = createBuilder();
    addBox(pad, [p.x, padY, p.z], [0.16, PAD_HALF * 2, 0.08]);
    push({ id: "apoyo_" + p.key, zone: "bajos_lubricacion", label: "Punto de apoyo " + p.label, color: COLOR.support }, pad);

    // Soporte de gato: solo visible con el vehículo elevado (pose ilustrativa).
    const top = ELEVATION + padY - PAD_HALF;
    const stand = createBuilder();
    addBox(stand, [p.x, top / 2, p.z], [0.1, top, 0.1]);
    addBox(stand, [p.x, 0.02, p.z], [0.26, 0.04, 0.26]);
    push({ id: "soporte_" + p.key, zone: "bajos_lubricacion", label: "Soporte de gato " + p.label, color: COLOR.stand, pose: "elevado" }, stand);
  }

  return parts;
}

function buildMarkers() {
  const markers = [
    { id: "tapa_llenado", view: "arriba", partId: "tapa_llenado", label: "Tapa de llenado de aceite", position: [1.2, 0.66, -0.34], focusDistance: 1.6 },
    { id: "filtro_aceite", view: "arriba", partId: "filtro_aceite", label: "Filtro de aceite", position: [1.545, 0.502, 0.18], focusDistance: 1.6 },
    { id: "union_filtro", view: "arriba", partId: "union_filtro", label: "Unión del filtro", position: [1.47, 0.486, 0.18], focusDistance: 1.4 },
    { id: "carter", view: "abajo", partId: "carter", label: "Cárter de aceite", position: [1.16, 0.125, 0], focusDistance: 2.0 },
    { id: "tapon_vaciado", view: "abajo", partId: "tapon_vaciado", label: "Tapón de vaciado", position: [1.09, 0.103, 0], focusDistance: 1.6 },
  ];
  for (const p of SUPPORTS) {
    markers.push({
      id: "apoyo_" + p.key,
      view: "abajo",
      partId: "apoyo_" + p.key,
      label: "Punto de apoyo " + p.label,
      position: [p.x, rockerSurfaceY(p.x, Math.abs(p.z)) - 0.012 - PAD_HALF, p.z],
      focusDistance: 2.2,
    });
  }
  return markers.map((m) => ({
    ...m,
    zone: INITIAL_ZONE_ID,
    illustrative: true,
    note: MARKER_NOTE,
  }));
}

function buildZones() {
  return [
    {
      id: "delantera",
      label: "Delantera",
      description: "Parachoques, aletas, faros y rejilla. Formas esquemáticas con proporciones de referencia.",
      pose: "suelo",
      ghost: [],
      hotspot: "top",
      views: [{ id: "general", label: "Vista general", camera: { target: [1.8, 0.5, 0], yaw: 60 * DEG, pitch: 10 * DEG, distance: 4.0 } }],
    },
    {
      id: "trasera",
      label: "Trasera",
      description: "Parachoques, aletas, tapa del maletero y pilotos traseros. Formas esquemáticas con proporciones de referencia.",
      pose: "suelo",
      ghost: [],
      hotspot: "top",
      views: [{ id: "general", label: "Vista general", camera: { target: [-1.75, 0.55, 0], yaw: -60 * DEG, pitch: 10 * DEG, distance: 4.0 } }],
    },
    {
      id: "hueco_motor",
      label: "Hueco motor",
      description: "Vano motor con el capó atenuado: bloque, admisión, batería, radiador y torretas como formas esquemáticas.",
      pose: "suelo",
      ghost: ["capo"],
      hotspot: "top",
      views: [{ id: "general", label: "Vista general", camera: { target: [1.2, 0.6, 0], yaw: 30 * DEG, pitch: 52 * DEG, distance: 3.3 } }],
    },
    {
      id: INITIAL_ZONE_ID,
      label: "Bajos y lubricación",
      description: "Zona de trabajo de lubricación: cárter, tapón de vaciado, filtro, unión del filtro, tapa de llenado, puntos de apoyo y posiciones de gato. Vehículo elevado sobre soportes (ilustrativo).",
      pose: "elevado",
      ghost: [],
      hotspot: "bottom",
      views: [
        { id: "abajo", label: "Desde abajo", ghost: [], camera: { target: [0.9, 0.25, 0], yaw: 35 * DEG, pitch: -30 * DEG, distance: 4.4 } },
        { id: "arriba", label: "Vano motor", ghost: ["capo"], camera: { target: [1.2, 0.6, 0], yaw: 25 * DEG, pitch: 50 * DEG, distance: 3.2 } },
      ],
    },
    {
      id: "ruedas_frenos",
      label: "Ruedas y frenos",
      description: "Ruedas con el neumático atenuado para ver disco y pinza. Formas esquemáticas.",
      pose: "suelo",
      ghost: WHEELS.map((w) => "neumatico_" + w.key),
      hotspot: "bottom",
      views: [{ id: "general", label: "Vista general", camera: { target: [AXLE_FRONT_X, 0.33, TRACK_FRONT_Z], yaw: 15 * DEG, pitch: 6 * DEG, distance: 2.6 } }],
    },
    {
      id: "interior",
      label: "Interior",
      description: "Habitáculo con techo, puertas y cristales atenuados: asientos, salpicadero, volante y consola. Formas esquemáticas.",
      pose: "suelo",
      ghost: ["cristales", "parabrisas", "luneta", "techo", "puertas"],
      hotspot: "top",
      views: [{ id: "general", label: "Vista general", camera: { target: [-0.25, 0.75, 0], yaw: 55 * DEG, pitch: 40 * DEG, distance: 4.4 } }],
    },
  ];
}

// Construye la escena completa. Es determinista: dos llamadas producen la misma geometría.
export function createGt86Scene() {
  return {
    id: SCENE_ID,
    vehicle: "Toyota GT86 (ZN6) · modelo esquemático propio",
    illustrative: true,
    scale: "sin escala",
    notice: "Modelo ilustrativo sin escala: las proporciones son aproximadas y las posiciones no están verificadas.",
    license: "Geometría procedural original de GarageTwin (Diseñador de Taller 3D); no procede de terceros ni de Toyota; uso interno; sin licencia pública elegida.",
    // El prototipo no carga GLB: la escena es procedural y no declara ningún asset del pack.
    assets: [],
    initialZoneId: INITIAL_ZONE_ID,
    poses: { suelo: [0, 0, 0], elevado: [0, ELEVATION, 0] },
    defaultCamera: { target: [0, 0.6, 0], yaw: 35 * DEG, pitch: 14 * DEG, distance: 6.4 },
    zones: buildZones(),
    parts: buildParts(),
    markers: buildMarkers(),
  };
}
