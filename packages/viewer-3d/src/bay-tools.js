// packages/viewer-3d/src/bay-tools.js
// Herramientas en mano sobre las piezas del vano (GT-138) y cinemática ilustrativa de los gestos.
// Lógica pura y determinista, sin DOM ni WebGL. Es solo PRESENTACIÓN:
//  - No contiene reglas de dominio ni valores técnicos (ningún par, tolerancia ni capacidad).
//  - La herramienta y el gesto llegan ya decididos desde la interfaz, que los deriva del plan y
//    del resultado que devuelve el núcleo (tool / use en el estado del vano).
//  - Las formas son propias (geometría procedural de GarageTwin) y las posiciones son aproximadas:
//    alinean la herramienta con la pieza que ya pinta el visor; no son una referencia de taller.
//  - Las animaciones son ilustrativas y breves; con movimiento reducido no se anima nada.

import { addBeam, addChamferBox, addEllipsoid, addRevolve, addTube } from "./detail.js";
import { createBuilder, setMaterial } from "./geometry.js";

// Formas de herramienta que se pueden montar sobre una pieza del vano. Los nombres son formas de
// presentación (los mismos que usa el carro de herramientas), no tipos del pack.
export const BAY_TOOL_KINDS = Object.freeze(["llave_dinamometrica", "llave_especial", "llave", "trapo"]);

// Piezas del vano sobre las que se puede montar cada forma (posiciones aproximadas del visor).
export const BAY_TOOL_PARTS = Object.freeze({
  llave_dinamometrica: Object.freeze(["tapon_vaciado", "union_filtro"]),
  llave_especial: Object.freeze(["filtro_aceite"]),
  llave: Object.freeze(["union_filtro"]),
  trapo: Object.freeze(["union_filtro", "carter"]),
});

// Gestos ilustrativos que la interfaz puede pedir (acción ya aceptada por el núcleo).
export const BAY_GESTURES = Object.freeze([
  "girar",
  "extraer",
  "colocar",
  "limpiar",
  "lubricar",
  "llenar",
  "vaciar",
  "inspeccionar",
]);

// Duración de la animación ilustrativa del gesto (ms). Breve y sin bloquear la interfaz.
export const BAY_GESTURE_MS = 900;

// Piezas del vano que acompañan al gesto sobre cada pieza pulsable.
const TARGET_PARTS = Object.freeze({
  tapa_llenado: Object.freeze(["bay_tapa_llenado"]),
  tapon_vaciado: Object.freeze(["bay_tapon_vaciado", "bay_tapon_junta"]),
  union_filtro: Object.freeze(["bay_union_filtro"]),
  filtro_aceite: Object.freeze(["bay_filtro_aceite", "bay_filtro_goma"]),
  carter: Object.freeze(["bay_carter"]),
  varilla_nivel: Object.freeze(["bay_varilla_nivel", "bay_varilla_collar", "bay_varilla_marca"]),
});

// --- geometría de las herramientas (propia, de detalle alto) --------------------------------
// Cada zona lleva su material PBR (cromo pulido, acero cepillado, empuñadura de goma, trapo):
// una sola pieza por herramienta con color y metallic/roughness por vértice.

function toolMaterials(options) {
  const m = options.materials ?? {};
  const steel = m.toolSteel ?? { color: [0.66, 0.68, 0.72], metallic: 0.94, roughness: 0.24, surface: 4 };
  return {
    chrome: m.chrome ?? { color: [0.9, 0.92, 0.96], metallic: 0.97, roughness: 0.1, surface: 6 },
    steel,
    dark: m.toolDark ?? { color: [0.16, 0.17, 0.19], metallic: 0.7, roughness: 0.5, surface: 4 },
    grip: m.grip ?? { color: [0.055, 0.057, 0.062], metallic: 0.04, roughness: 0.72, surface: 3 },
    rag: m.rag ?? { color: [0.8, 0.72, 0.56], metallic: 0, roughness: 0.92, surface: 0 },
    plastic: m.plastic ?? { color: [0.065, 0.069, 0.077], metallic: 0.02, roughness: 0.56, surface: 2 },
  };
}

function socketRing(builder, center, axis, rIn, rOut, halfLen, segments = 20) {
  const c = Math.min(0.003, halfLen * 0.4, (rOut - rIn) * 0.3);
  addRevolve(builder, {
    center,
    axis,
    segments,
    closed: true,
    profile: [
      [rIn, -halfLen],
      [rOut - c, -halfLen],
      [rOut, -halfLen + c],
      [rOut, halfLen - c],
      [rOut - c, halfLen],
      [rIn, halfLen],
    ],
  });
}

function knurledGrip(builder, center, axis, radius, halfLen, segments = 32) {
  const profile = [
    [0, -halfLen],
    [radius * 0.62, -halfLen],
    [radius * 0.94, -halfLen * 0.9],
    [radius, 0],
    [radius * 0.94, halfLen * 0.9],
    [radius * 0.62, halfLen],
    [0, halfLen],
  ];
  addRevolve(builder, {
    center,
    axis,
    segments,
    profile,
    radial: (theta, i) => (i === 3 ? 1 + 0.13 * (Math.cos(theta * 16) > 0 ? 1 : -1) : 1),
  });
}

// Collarín de cromo con chaflán (detalle de las cabezas de las llaves).
function chromeCollar(builder, center, axis, rIn, rOut, thickness, segments = 28) {
  addRevolve(builder, {
    center, axis, segments, closed: true,
    profile: [
      [rIn, 0],
      [rOut - 0.002, 0],
      [rOut, 0.002],
      [rOut, thickness - 0.002],
      [rOut - 0.002, thickness],
      [rIn, thickness],
    ],
  });
}

// Llave dinamométrica con cabezal de vaso y carraca: eje del cabezal en "y" (tapón de vaciado,
// mango hacia +x) o en "x" (unión del filtro, mango hacia +y).
function buildDialWrench(builder, options, mats) {
  const [px, py, pz] = options.pivot;
  if (options.axis === "y") {
    // Vaso de 32 caras que abraza la cabeza hexagonal del tapón (deja ver el chaflán del tapón).
    setMaterial(builder, mats.chrome);
    socketRing(builder, [px, py, pz], "y", 0.034, 0.056, 0.02, 32);
    // Banda de agarre del vaso y chaflán inferior.
    chromeCollar(builder, [px, py - 0.021, pz], "y", 0.044, 0.058, 0.006, 32);
    // Cabezal de carraca bajo el vaso, ligeramente retrasado (hacia -x) para que la palanca no
    // quede debajo del cárter ni tapada por la etiqueta del hotspot desde la cámara de bajos.
    addRevolve(builder, {
      center: [px - 0.045, py - 0.012, pz],
      axis: "y",
      segments: 32,
      profile: [
        [0, 0],
        [0.016, 0],
        [0.021, 0.004],
        [0.026, 0.01],
        [0.026, 0.024],
        [0.021, 0.03],
        [0.012, 0.032],
        [0, 0.032],
      ],
    });
    addChamferBox(builder, [px - 0.036, py - 0.008, pz], [0.052, 0.03, 0.042], 0.007);
    // Palanca hacia atrás (-x), por debajo del plano del cárter: se ve entera desde abajo.
    addBeam(builder, [px - 0.06, py - 0.012, pz], [px - 0.43, py - 0.012, pz], 0.032, 0.017);
    // Ventana de escala (sin cifras) y marcas en relieve.
    setMaterial(builder, mats.dark);
    addChamferBox(builder, [px - 0.15, py - 0.002, pz], [0.112, 0.006, 0.021], 0.002);
    setMaterial(builder, mats.steel);
    for (let i = 0; i < 7; i++) addChamferBox(builder, [px - 0.108 - i * 0.014, py + 0.002, pz], [0.0035, 0.004, 0.018], 0.001);
    // Palanca de sentido (pequeña) junto al cabezal.
    addChamferBox(builder, [px - 0.078, py - 0.026, pz + 0.018], [0.022, 0.008, 0.008], 0.002);
    // Remaches del cabezal.
    addRevolve(builder, { center: [px - 0.042, py + 0.004, pz + 0.021], axis: "z", segments: 14, profile: [[0, 0], [0.005, 0], [0.005, 0.003], [0, 0.003]] });
    addRevolve(builder, { center: [px - 0.042, py + 0.004, pz - 0.024], axis: "z", segments: 14, profile: [[0, 0], [0.005, 0], [0.005, 0.003], [0, 0.003]] });
    // Mango estriado y remate.
    setMaterial(builder, mats.grip);
    knurledGrip(builder, [px - 0.315, py - 0.012, pz], "x", 0.018, 0.082, 40);
    setMaterial(builder, mats.chrome);
    addEllipsoid(builder, [px - 0.435, py - 0.012, pz], [0.016, 0.017], { axis: "x", segments: 22, rings: 6 });
  } else {
    setMaterial(builder, mats.chrome);
    socketRing(builder, [px, py, pz], "x", 0.051, 0.07, 0.016, 28);
    chromeCollar(builder, [px + 0.017, py, pz], "x", 0.056, 0.072, 0.006, 28);
    addChamferBox(builder, [px, py + 0.064, pz], [0.036, 0.036, 0.032], 0.006);
    addBeam(builder, [px, py + 0.07, pz], [px, py + 0.4, pz], 0.026, 0.014);
    setMaterial(builder, mats.dark);
    addChamferBox(builder, [px, py + 0.16, pz + 0.0085], [0.017, 0.1, 0.006], 0.002);
    setMaterial(builder, mats.steel);
    for (let i = 0; i < 7; i++) addChamferBox(builder, [px, py + 0.118 + i * 0.014, pz + 0.0125], [0.014, 0.003, 0.004], 0.001);
    addChamferBox(builder, [px + 0.018, py + 0.085, pz], [0.008, 0.008, 0.022], 0.002);
    addRevolve(builder, { center: [px + 0.019, py + 0.055, pz + 0.012], axis: "x", segments: 14, profile: [[0, 0], [0.005, 0], [0.005, 0.003], [0, 0.003]] });
    setMaterial(builder, mats.grip);
    knurledGrip(builder, [px, py + 0.285, pz], "y", 0.0155, 0.075, 36);
    setMaterial(builder, mats.chrome);
    addEllipsoid(builder, [px, py + 0.4, pz], [0.014, 0.015], { axis: "y", segments: 18, rings: 5 });
  }
}

// Llave de mano (llave de estrella con empuñadura estriada) para la unión del filtro.
// Legibilidad desde la cámara «Motor» (que mira desde +x,+z, casi a lo largo del eje del coche):
//  - el anillo abraza el hexágono de la unión (plano YZ, eje x);
//  - el mango sale inclinado ~20° hacia −z (alejándose del ojo de la cámara), de modo que en
//    pantalla queda una diagonal larga sobre el fondo oscuro del vano;
//  - la espiga es una barra ancha (42 mm) cuya CARA ANCHA mira a la cámara, con nervio en
//    relieve y remaches; la empuñadura es un cilindro estriado de goma con virola de cromo.
function buildHandWrench(builder, pivot, mats) {
  const [px, py, pz] = pivot;
  // Anillo de estrella (36 caras) alrededor del hexágono de la unión, con doble chaflán.
  setMaterial(builder, mats.chrome);
  socketRing(builder, [px, py, pz], "x", 0.052, 0.076, 0.012, 36);
  chromeCollar(builder, [px - 0.013, py, pz], "x", 0.058, 0.078, 0.004, 36);
  const d = [0, 0.94, -0.34];
  const dl = Math.hypot(d[0], d[1], d[2]);
  const u = [d[0] / dl, d[1] / dl, d[2] / dl];
  const up2 = [0, 0.34 / dl, 0.94 / dl]; // normal de la cara ancha (mira hacia +z/+y, al ojo de la cámara)
  const P = (s, off = 0) => [px + u[0] * s + up2[0] * off, py + u[1] * s + up2[1] * off, pz + u[2] * s + up2[2] * off];
  const flat = (from, to, width, thick) => addBeam(builder, from, to, width, thick, { up: [0, 0, 1] });
  // Cuello ancho que enlaza el anillo con la espiga.
  flat(P(0.045), P(0.125), 0.05, 0.024);
  // Espiga plana con nervio central en relieve en la cara visible y dos remaches.
  flat(P(0.1), P(0.245), 0.042, 0.018);
  flat(P(0.115, 0.012), P(0.235, 0.012), 0.014, 0.007);
  setMaterial(builder, mats.steel);
  for (const s of [0.132, 0.218]) {
    addRevolve(builder, { center: P(s, 0.0095), axis: "z", segments: 14, profile: [[0, 0], [0.0055, 0], [0.0055, 0.003], [0, 0.003]] });
  }
  // Virola de cromo entre la espiga y la empuñadura.
  setMaterial(builder, mats.chrome);
  addTube(builder, [P(0.238), P(0.246), P(0.254), P(0.262)], 0.024, { segments: 32, radii: [0.02, 0.027, 0.027, 0.02] });
  // Empuñadura cilíndrica estriada (anillos alternos) y remate redondeado.
  setMaterial(builder, mats.grip);
  const gripS = [0.258, 0.276, 0.294, 0.312, 0.33, 0.348, 0.366, 0.384, 0.402];
  const gripR = [0.017, 0.023, 0.02, 0.024, 0.02, 0.024, 0.02, 0.023, 0.017];
  addTube(builder, gripS.map((s) => P(s)), 0.022, { segments: 32, radii: gripR });
  setMaterial(builder, mats.chrome);
  addTube(builder, [P(0.4), P(0.412), P(0.42), P(0.426)], 0.014, { segments: 22, radii: [0.018, 0.016, 0.011, 0.004] });
}

// SST de copa con carraca (llave especial): copa estriada que abraza el extremo acanalado del
// filtro, hexágono de arrastre y barra en L.
function buildCupTool(builder, options, mats) {
  const fc = options.filterCenterX;
  const axis = "x";
  const axisPos = options.filterAxis ?? { y: 0.46, z: -0.18 };
  const cy = axisPos.y;
  const cz = axisPos.z;
  const cupX = fc + 0.032; // el borde de la copa abraza el extremo del filtro
  setMaterial(builder, mats.chrome);
  addRevolve(builder, {
    center: [cupX, cy, cz],
    axis,
    segments: 40,
    profile: [
      [0.0645, 0.026],
      [0.0645, 0.0],
      [0.0725, 0.0],
      [0.0725, 0.034],
      [0.0725, 0.068],
      [0.068, 0.076],
      [0.058, 0.079],
      [0.026, 0.081],
      [0.02, 0.082],
    ],
    radial: (theta, i) => (i === 2 || i === 3 ? 1 + 0.05 * Math.cos(theta * 18) : 1),
  });
  // Hexágono de arrastre y alojamiento de la carraca.
  setMaterial(builder, mats.dark);
  addRevolve(builder, {
    center: [cupX, cy, cz],
    axis,
    segments: 6,
    profile: [
      [0, 0.078],
      [0.019, 0.078],
      [0.023, 0.082],
      [0.023, 0.102],
      [0.019, 0.106],
      [0, 0.106],
    ],
  });
  const barX = cupX + 0.094;
  setMaterial(builder, mats.chrome);
  chromeCollar(builder, [barX - 0.016, cy, cz], "x", 0.024, 0.038, 0.016, 24);
  socketRing(builder, [barX, cy, cz], "x", 0.0235, 0.036, 0.016, 24);
  addBeam(builder, [barX, cy + 0.036, cz], [barX, cy + 0.37, cz], 0.022, 0.016);
  setMaterial(builder, mats.grip);
  knurledGrip(builder, [barX, cy + 0.29, cz], "y", 0.014, 0.05, 32);
  setMaterial(builder, mats.chrome);
  addEllipsoid(builder, [barX, cy + 0.374, cz], [0.013, 0.014], { axis: "y", segments: 18, rings: 5 });
}

// Trapo plegado (limpiar el asiento de la unión o repasar el cárter).
function buildRag(builder, pivot, mats) {
  const [px, py, pz] = pivot;
  setMaterial(builder, mats.rag);
  if (pz < 0.03 && px > 1.5) {
    // Asiento del filtro: paño frontal con pliegues y cola colgante.
    addChamferBox(builder, [px, py, pz], [0.042, 0.1, 0.13], 0.014);
    for (const dz of [-0.036, 0, 0.036]) {
      addChamferBox(builder, [px + 0.021, py + 0.004, pz + dz], [0.012, 0.082, 0.018], 0.005);
    }
    addBeam(builder, [px + 0.006, py - 0.04, pz + 0.04], [px + 0.02, py - 0.135, pz + 0.06], 0.07, 0.012);
  } else {
    // Cárter: paño apoyado en el lateral del cárter con cola colgante.
    addChamferBox(builder, [px, py, pz], [0.11, 0.045, 0.13], 0.014);
    for (const dx of [-0.032, 0, 0.032]) {
      addChamferBox(builder, [px + dx, py + 0.02, pz + 0.012], [0.018, 0.012, 0.1], 0.005);
    }
    addBeam(builder, [px + 0.036, py - 0.015, pz + 0.045], [px + 0.05, py - 0.095, pz + 0.06], 0.07, 0.012);
  }
}

// Construye la herramienta en mano para una forma y una pieza. Devuelve la definición de pieza
// (builder, color, anim) o null si la combinación no tiene presentación.
// options: { filterCenterX, colors: { tool, toolDark, rag } }
export function buildHandTool(kind, part, options = {}) {
  if (!BAY_TOOL_KINDS.includes(kind) || typeof part !== "string") return null;
  const allowed = BAY_TOOL_PARTS[kind];
  if (allowed === undefined || !allowed.includes(part)) return null;
  const colors = options.colors ?? {};
  const toolColor = colors.tool ?? [0.85, 0.87, 0.91];
  const mats = toolMaterials(options);
  const builder = createBuilder();
  let label = "Herramienta";
  let pivot = [0, 0, 0];
  let axis = [0, 1, 0];
  let turn = 0.5;
  let slide = [0, 0, 0];
  let out = [0, 0, 0];
  let wipe = [0, 0, 0];
  let color = toolColor;
  let metallic = 0.62;
  let roughness = 0.34;
  let surface = 0;
  // Anclas de presentación de la unión y del filtro: las pasa bay.js desde sus constantes
  // (BAY_UNION / BAY_FILTER_AXIS); si no llegan, se usan los valores de presentación del vano.
  const union = options.union ?? { x: 1.47, y: 0.46, z: -0.18 };
  const filterAxis = options.filterAxis ?? { y: 0.46, z: -0.18 };
  const ux = union.x;
  const uy = union.y;
  const uz = union.z;
  if (kind === "llave_dinamometrica") {
    label = "Llave dinamométrica (ilustrativa)";
    if (part === "tapon_vaciado") {
      pivot = [1.09, 0.088, 0];
      axis = [0, 1, 0];
      turn = 0.6;
      slide = [0, -0.035, 0];
      out = [0, -0.05, 0];
      buildDialWrench(builder, { pivot, axis: "y" }, mats);
    } else {
      pivot = [ux + 0.066, uy, uz];
      axis = [1, 0, 0];
      turn = 0.5;
      slide = [0.07, 0, 0];
      out = [0, 0, 0];
      buildDialWrench(builder, { pivot, axis: "x" }, mats);
    }
  } else if (kind === "llave_especial") {
    label = "SST de copa con carraca (ilustrativa)";
    const fc = typeof options.filterCenterX === "number" && Number.isFinite(options.filterCenterX) ? options.filterCenterX : 1.6;
    pivot = [fc + 0.06, filterAxis.y, filterAxis.z];
    axis = [1, 0, 0];
    turn = 0.9;
    slide = [0.05, 0, 0];
    out = [0.14, 0, 0];
    buildCupTool(builder, { filterCenterX: fc, filterAxis }, mats);
  } else if (kind === "llave") {
    label = "Llave de mano (ilustrativa)";
    pivot = [ux + 0.064, uy, uz];
    axis = [1, 0, 0];
    turn = 0.5;
    slide = [0.075, 0, 0];
    out = [0.12, 0, 0];
    // Cromo pulido: la llave de mano se lee sobre el fondo oscuro del vano en la cámara «Motor».
    color = colors.chrome ?? [0.9, 0.92, 0.96];
    metallic = 0.95;
    roughness = 0.12;
    surface = 6;
    buildHandWrench(builder, pivot, mats);
  } else {
    label = "Trapo de taller (ilustrativo)";
    color = colors.rag ?? [0.86, 0.78, 0.62];
    metallic = 0;
    roughness = 0.92;
    if (part === "union_filtro") {
      pivot = [ux + 0.078, uy + 0.008, uz];
      axis = [1, 0, 0];
      turn = 0.25;
      wipe = [0, 0, 0.05];
      buildRag(builder, [ux + 0.078, uy + 0.008, uz], mats);
    } else {
      pivot = [1.16, 0.16, 0.105];
      axis = [1, 0, 0];
      turn = 0.2;
      wipe = [0.05, 0, 0];
      buildRag(builder, [1.16, 0.16, 0.105], mats);
    }
  }
  return {
    id: "bay_herramienta_" + kind,
    label,
    builder,
    color: color.slice(),
    metallic,
    roughness,
    surface,
    pivot: pivot.slice(),
    axis: axis.slice(),
    anim: {
      role: "tool",
      kind,
      part,
      pivot: pivot.slice(),
      axis: axis.slice(),
      turn,
      slide: slide.slice(),
      out: out.slice(),
      wipe: wipe.slice(),
    },
  };
}

// --- cinemática ilustrativa de los gestos ---------------------------------------------------

function setOffset(motion, vec, k) {
  motion.offset[0] = vec[0] * k;
  motion.offset[1] = vec[1] * k;
  motion.offset[2] = vec[2] * k;
}

function ease01(t) {
  const x = Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 0;
  return x * x * (3 - 2 * x);
}

function applyToolMotion(anim, motion, gesture, e) {
  const sin = Math.sin(Math.PI * e);
  const twoPi = Math.sin(2 * Math.PI * e);
  if (gesture === "girar") {
    motion.angle = anim.turn * sin;
    return;
  }
  if (gesture === "colocar") {
    motion.angle = -anim.turn * 1.4 * (1 - e);
    setOffset(motion, anim.slide, 1 - e);
    return;
  }
  if (gesture === "extraer") {
    motion.angle = anim.turn * 2.2 * e;
    setOffset(motion, anim.out, e);
    return;
  }
  if (gesture === "limpiar") {
    motion.angle = anim.turn * 0.6 * twoPi;
    setOffset(motion, anim.wipe, twoPi);
    return;
  }
  if (gesture === "inspeccionar") {
    // Repaso con el trapo: vaivén corto sobre la pieza.
    motion.angle = anim.turn * 0.5 * twoPi;
    setOffset(motion, anim.wipe, twoPi);
    return;
  }
  if (gesture === "llenar" || gesture === "lubricar" || gesture === "vaciar") {
    motion.angle = anim.turn * 0.3 * twoPi;
  }
}

function applyTargetMotion(anim, motion, gesture, e, partPick, partId) {
  const sin = Math.sin(Math.PI * e);
  const twoPi = Math.sin(2 * Math.PI * e);
  if (gesture === "girar") {
    motion.angle = anim.spin * 0.3 * sin;
    return;
  }
  if (gesture === "colocar") {
    motion.angle = -anim.spinIn * (1 - e);
    setOffset(motion, anim.slide, 1 - e);
    return;
  }
  if (gesture === "extraer") {
    // Lo que queda a la vista (p. ej. la base de la unión) gira un poco al soltarse.
    motion.angle = anim.spinIn * 0.12 * e;
    return;
  }
  if (gesture === "lubricar") {
    if (partPick === "filtro_aceite" && String(partId).startsWith("bay_filtro_")) motion.angle = anim.spin * 2.6 * twoPi;
    return;
  }
  if (gesture === "llenar") {
    if (!String(partId).startsWith("bay_embudo")) return;
    motion.angle = anim.spin * 0.6 * twoPi;
    setOffset(motion, [0, 1, 0], 0.008 * sin);
    return;
  }
  if (gesture === "vaciar") {
    if (!String(partId).startsWith("bay_bandeja")) return;
    setOffset(motion, [1, 0, 0], 0.005 * Math.sin(4 * Math.PI * e));
    return;
  }
  if (gesture === "inspeccionar") {
    if (partPick === "varilla_nivel" && String(partId).startsWith("bay_varilla_")) {
      setOffset(motion, anim.slide, sin);
      motion.angle = anim.spin * 1.4 * twoPi;
    }
  }
}

// Aplica el gesto `use` en el instante t ∈ [0, 1] a las piezas del vano (modifica `part.motion`
// de las piezas animadas; el resto no se toca). Sin gesto (use null) deja todas las piezas en su
// pose de reposo. Determinista y sin dependencias del reloj: el visor decide el tiempo.
export function applyBayMotion(parts, use, t) {
  if (!Array.isArray(parts)) return;
  for (const part of parts) {
    const motion = part.motion;
    if (motion === undefined || motion === null) continue;
    motion.angle = 0;
    if (Array.isArray(motion.offset)) {
      motion.offset[0] = 0;
      motion.offset[1] = 0;
      motion.offset[2] = 0;
    }
  }
  if (use === null || use === undefined || typeof use !== "object") return;
  if (!BAY_GESTURES.includes(use.gesture)) return;
  const e = ease01(t);
  const targets = use.gesture === "llenar"
    ? ["bay_embudo", "bay_embudo_aceite"]
    : use.gesture === "vaciar"
      ? ["bay_bandeja", "bay_bandeja_aceite"]
      : TARGET_PARTS[use.part] ?? [];
  for (const part of parts) {
    const anim = part.anim;
    const motion = part.motion;
    if (anim === undefined || anim === null || motion === undefined || motion === null) continue;
    if (anim.role === "tool") applyToolMotion(anim, motion, use.gesture, e);
    else if (anim.role === "target" && targets.includes(part.id)) applyTargetMotion(anim, motion, use.gesture, e, use.part, part.id);
  }
}
