// packages/viewer-3d/src/workshop-equipment.js
// Constructores propios del equipamiento de taller: elevador de dos columnas (columnas, carros
// móviles, brazos telescópicos y apoyos), soportes de seguridad, calzos, gato de taller, carro
// de herramientas con cajones y tiradores, y herramientas del carro.
// Módulo puro y determinista; geometría procedural original de GarageTwin.
// Las alturas y posiciones son de PRESENTACIÓN: no son cotas del pack ni de un elevador real.

import {
  CART,
  JACK,
  POST_Z,
  POST_HEIGHT,
  REAR_WHEEL,
  MATS,
  box,
  cyl,
  rev,
  tube,
  beam,
  quad,
  tri,
  bolt,
  torus,
  washer,
  loft,
  ellipsoid,
  floorYAt,
} from "./workshop-parts.js";
import { SURFACES } from "./light-rig.js";
import { addBeam } from "./detail.js";

const COL_W = 0.26;
const COL_D = 0.2;
const COL_T = 0.024;

const CLOTH = { color: [0.8, 0.76, 0.66], metallic: 0, roughness: 0.92, surface: 0 };
const CLOTH_DARK = { color: [0.66, 0.62, 0.52], metallic: 0, roughness: 0.92, surface: 0 };
const GLOVE = { color: [0.18, 0.34, 0.58], metallic: 0, roughness: 0.78, surface: SURFACES.plastic };
const GLOVE_DARK = { color: [0.1, 0.16, 0.28], metallic: 0, roughness: 0.82, surface: SURFACES.plastic };
const PPE_BLUE = { color: [0.17, 0.34, 0.56], metallic: 0, roughness: 0.84, surface: SURFACES.plastic };
const PPE_DARK = { color: [0.1, 0.2, 0.36], metallic: 0, roughness: 0.86, surface: SURFACES.plastic };
const HOSE_RED = { color: [0.62, 0.12, 0.1], metallic: 0.1, roughness: 0.6, surface: SURFACES.rubber };

// --- Elevador: columnas ---------------------------------------------------------------------
export function buildLiftPosts(b) {
  const H = POST_HEIGHT;
  for (const side of [-1, 1]) {
    const z = side * POST_Z;
    const zOuter = z + side * (COL_D / 2);
    const zInner = z - side * (COL_D / 2);
    // Perfil en C abierto hacia el coche: alma, dos alas y labios.
    box(b, MATS.postBlue, [0, H / 2, zOuter - side * (COL_T / 2)], [COL_W, H, COL_T], 0.008);
    for (const sx of [-1, 1]) {
      box(b, MATS.postBlue, [sx * (COL_W / 2 - COL_T / 2), H / 2, z], [COL_T, H, COL_D], 0.008);
      box(b, MATS.postBlueDark, [sx * (COL_W / 2 - COL_T - 0.028), H / 2, zInner + side * (COL_T / 2 + 0.002)], [0.058, H, COL_T], 0.006);
      // Guías interiores de acero.
      box(b, MATS.steelBright, [sx * 0.078, H / 2, zOuter - side * (COL_D * 0.56)], [0.04, H - 0.1, 0.028], 0.004);
    }
    // Cilindro hidráulico interior y vástago cromado.
    rev(b, MATS.postBlueDark, {
      center: [0, 0.28, zOuter - side * (COL_D * 0.38)],
      axis: "y",
      segments: 14,
      profile: [[0, 0], [0.04, 0], [0.04, 2.36], [0.03, 2.42], [0.03, 2.5], [0, 2.5]],
    });
    cyl(b, MATS.chrome, [0, 3.0, zOuter - side * (COL_D * 0.38)], 0.018, 0.42, "y", 12);
    // Rigidizadores del alma (costillas exteriores).
    for (let k = 0; k < 6; k++) {
      const y = 0.55 + k * 0.48;
      box(b, MATS.postBlueDark, [0, y, zOuter + side * 0.012], [COL_W - 0.03, 0.034, 0.024], 0);
    }
    // Placa base con pernos de anclaje.
    box(b, MATS.steelDark, [0, 0.0195, z + side * 0.01], [0.5, 0.039, 0.56], 0.012);
    for (const sx of [-0.19, 0.19]) {
      for (const sz of [-0.21, 0.21]) {
        bolt(b, MATS.steelZinc, [sx, 0.039, z + side * 0.01 + sz], "y", {
          radius: 0.017, height: 0.028, washerRadius: 0.032, washerHeight: 0.006, washerSegments: 10,
        });
      }
    }
    // Cartelas de refuerzo en la base.
    for (const sx of [-1, 1]) {
      box(b, MATS.postBlueDark, [sx * 0.165, 0.09, z + side * 0.02], [0.06, 0.14, 0.16], 0.01);
    }
    // Tapa superior y franjas de seguridad propias en el alma exterior.
    box(b, MATS.postBlueDark, [0, H + 0.018, z], [0.3, 0.036, 0.26], 0.008);
    for (let k = 0; k < 8; k++) {
      const m = k % 2 === 0 ? MATS.safetyYellow : MATS.plasticDark;
      box(b, m, [0, 0.085 + k * 0.125, zOuter + side * 0.005], [COL_W - 0.02, 0.115, 0.01], 0);
    }
  }
  // Viga superior de unión entre columnas y latiguillo hidráulico.
  box(b, MATS.postBlue, [0, H + 0.16, 0], [0.22, 0.16, POST_Z * 2 + 0.22], 0.02);
  tube(b, MATS.hose, [
    [0.13, H + 0.2, -POST_Z + 0.35],
    [0.14, H + 0.27, -0.6],
    [0.14, H + 0.27, 0.6],
    [0.13, H + 0.2, POST_Z - 0.35],
  ], 0.012, { segments: 8 });
}

// --- Elevador: detalles fijos (central hidráulica, cuadro de mando, finales de carrera) -----
export function buildLiftDetails(b) {
  const pz = -POST_Z - 0.44;
  // Central hidráulica: depósito, motor con aletas y tapón de llenado.
  box(b, MATS.steelDark, [0.02, 0.28, pz], [0.42, 0.52, 0.32], 0.03);
  box(b, MATS.postBlueDark, [0.02, 0.545, pz], [0.44, 0.03, 0.34], 0.008);
  rev(b, MATS.steelBlue, {
    center: [-0.09, 0.62, pz],
    axis: "x",
    segments: 18,
    profile: [[0, 0], [0.085, 0], [0.085, 0.2], [0.07, 0.22], [0, 0.22]],
  });
  for (let i = 0; i < 5; i++) cyl(b, MATS.lampFin, [0.01 + i * 0.03, 0.62, pz], 0.096, 0.012, "x", 18);
  cyl(b, MATS.steelZinc, [0.15, 0.58, pz + 0.08], 0.03, 0.035, "y", 12);
  cyl(b, MATS.plasticDark, [0.15, 0.6, pz + 0.08], 0.038, 0.014, "y", 12);
  // Latiguillo de presión hacia la columna y viga superior.
  tube(b, MATS.hose, [
    [0.02, 0.57, pz + 0.12],
    [0.1, 0.85, pz + 0.25],
    [0.13, 1.5, -POST_Z - 0.08],
    [0.14, 2.6, -POST_Z - 0.06],
    [0.12, H_TOP() + 0.06, -POST_Z + 0.12],
  ], 0.012, { segments: 8 });
  // Cuadro de mando en la columna +z (pulsadores de subida/bajada, sin texto).
  const cz = POST_Z + COL_D / 2 + 0.06;
  box(b, MATS.steelDark, [0, 1.45, cz], [0.2, 0.3, 0.1], 0.018);
  box(b, MATS.plasticGrey, [0, 1.45, cz + 0.052], [0.16, 0.26, 0.016], 0.006);
  cyl(b, MATS.plasticBlue, [0, 1.52, cz + 0.07], 0.022, 0.02, "z", 14);
  cyl(b, MATS.paintRed, [0, 1.43, cz + 0.07], 0.022, 0.02, "z", 14);
  cyl(b, MATS.signYellow, [-0.05, 1.39, cz + 0.064], 0.012, 0.012, "z", 10);
  // Conducto del cuadro de mando hasta el suelo.
  tube(b, MATS.conduit, [
    [0.04, 1.3, cz + 0.02],
    [0.04, 0.25, cz + 0.02],
    [0.06, 0.06, cz + 0.06],
    [0.35, 0.045, POST_Z + 0.35],
  ], 0.014, { segments: 8 });
  // Finales de carrera en la parte alta de cada columna.
  for (const side of [-1, 1]) {
    box(b, MATS.steelZinc, [0.0, POST_HEIGHT - 0.35, side * (POST_Z - COL_D / 2 - 0.05)], [0.08, 0.1, 0.05], 0.008);
    box(b, MATS.plasticDark, [0.0, POST_HEIGHT - 0.35, side * (POST_Z - COL_D / 2 - 0.08)], [0.03, 0.03, 0.03], 0.004);
  }
  // Cableado fijado al suelo entre columnas (canaleta).
  box(b, MATS.plasticDark, [0.0, 0.016, -POST_Z + 0.8], [0.07, 0.03, 1.1], 0.006);
  box(b, MATS.plasticDark, [0.0, 0.016, POST_Z - 0.8], [0.07, 0.03, 1.1], 0.006);
}

function H_TOP() {
  return POST_HEIGHT;
}

// --- Elevador: carros móviles (suben y bajan con los brazos) --------------------------------
export function buildLiftCarriages(b, armTopY) {
  const armPivotY = armTopY - 0.055;
  // El carro se apoya por encima del pivote para no bajar del suelo con el elevador recogido.
  const cy = armPivotY + 0.14;
  for (const side of [-1, 1]) {
    const z = side * POST_Z;
    const zInner = z - side * (COL_D / 2);
    const zPlate = zInner - side * 0.03;
    // Placa frontal del carro y abrazaderas laterales que envuelven la columna.
    box(b, MATS.postBlue, [0, cy, zPlate], [0.36, 0.34, 0.032], 0.012);
    box(b, MATS.postBlueDark, [0, cy, zPlate - side * 0.02], [0.24, 0.24, 0.02], 0.008);
    for (const sx of [-1, 1]) {
      box(b, MATS.postBlue, [sx * 0.168, cy, zInner + side * 0.045], [0.034, 0.34, 0.18], 0.01);
      // Ruedas de rodadura del carro.
      for (const dy of [-0.12, 0.12]) {
        cyl(b, MATS.steelBright, [sx * 0.195, cy + dy, zInner + side * 0.055], 0.036, 0.036, "x", 14);
        cyl(b, MATS.steelDark, [sx * 0.218, cy + dy, zInner + side * 0.055], 0.014, 0.016, "x", 10);
      }
    }
    // Orejeta de pivote del brazo (sale hacia el coche).
    box(b, MATS.postBlueDark, [0, armPivotY + 0.035, zInner - side * 0.085], [0.17, 0.11, 0.12], 0.015);
    box(b, MATS.postBlue, [0, armPivotY + 0.09, zInner - side * 0.07], [0.2, 0.03, 0.09], 0.008);
    // Engrasador.
    cyl(b, MATS.steelZinc, [0.1, cy + 0.125, zPlate - side * 0.02], 0.012, 0.025, "z", 8);
  }
}

// --- Elevador: brazos oscilantes telescópicos -----------------------------------------------
export function buildLiftArms(b, armTopY, points) {
  const armPivotY = armTopY - 0.055;
  for (const point of points) {
    const side = point.z > 0 ? 1 : -1;
    const pivot = [0, armPivotY, side * (POST_Z - COL_D / 2 - 0.115)];
    const end = [point.x, armPivotY, point.z];
    const dx = end[0] - pivot[0];
    const dz = end[2] - pivot[2];
    const L = Math.hypot(dx, dz);
    if (L < 1e-4) continue;
    const ux = dx / L;
    const uz = dz / L;
    const at = (s) => [pivot[0] + ux * s, armPivotY, pivot[2] + uz * s];
    // Tramo exterior (funda) y tramo interior telescópico.
    beam(b, MATS.safetyYellow, at(0.02), at(L * 0.58), 0.105, 0.075);
    beam(b, MATS.steelBright, at(L * 0.45), at(L * 0.985), 0.075, 0.055);
    beam(b, MATS.safetyYellowWorn, at(L * 0.555), at(L * 0.59), 0.12, 0.088);
    // Tope interior y bloque de montaje del apoyo.
    const pe = at(L * 0.985);
    box(b, MATS.steelZinc, [pe[0], armPivotY + 0.008, pe[2]], [0.085, 0.075, 0.085], 0.012);
    // Bulón de giro con tuerca y arandela en el pivote del carro (no baja del suelo recogido).
    cyl(b, MATS.chrome, [pivot[0], armPivotY + 0.0425, pivot[2]], 0.024, 0.165, "y", 14);
    cyl(b, MATS.steelZinc, [pivot[0], armPivotY + 0.086, pivot[2]], 0.042, 0.01, "y", 14);
    rev(b, MATS.steelZinc, {
      center: [pivot[0], armPivotY + 0.092, pivot[2]],
      axis: "y",
      segments: 6,
      profile: [[0, 0], [0.034, 0], [0.034, 0.026], [0.028, 0.03], [0, 0.03]],
    });
    // Taladros de ajuste del tramo exterior (discos oscuros en la cara superior).
    for (let k = 0; k < 5; k++) {
      const s = L * (0.2 + k * 0.075);
      const p = at(s);
      cyl(b, MATS.plasticDark, [p[0], armPivotY + 0.0385, p[2]], 0.0125, 0.005, "y", 8);
    }
  }
}

// --- Elevador: apoyos de goma giratorios con tetones ----------------------------------------
export function buildLiftPads(b, armTopY, points) {
  for (const point of points) {
    const x = point.x;
    const z = point.z;
    const base = armTopY;
    // Plato giratorio metálico.
    rev(b, MATS.steelZinc, {
      center: [x, base - 0.07, z],
      axis: "y",
      segments: 14,
      profile: [[0, 0], [0.07, 0], [0.082, 0.007], [0.082, 0.016], [0.068, 0.023], [0.056, 0.03], [0, 0.03]],
    });
    // Goma con estrías radiales.
    rev(b, MATS.rubberGrey, {
      center: [x, base - 0.04, z],
      axis: "y",
      segments: 16,
      profile: [[0, 0], [0.068, 0], [0.074, 0.008], [0.074, 0.02], [0.064, 0.03], [0, 0.03]],
      radial: (theta, i) => (i === 2 || i === 3 ? 1 + 0.035 * Math.cos(theta * 10) : 1),
    });
    // Tetones antideslizante y tornillo central.
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      cyl(b, MATS.rubberGrey, [x + Math.cos(a) * 0.044, base - 0.005, z + Math.sin(a) * 0.044], 0.012, 0.01, "y", 6);
    }
    cyl(b, MATS.chrome, [x, base - 0.008, z], 0.012, 0.014, "y", 10);
  }
}

// --- Soportes de seguridad ------------------------------------------------------------------
export function buildStands(b, placed, topY, points) {
  points.forEach((point, index) => {
    const x = placed ? point.x : -0.75 + index * 0.32;
    const z = placed ? point.z : -(POST_Z + 0.55);
    const top = placed ? topY : 0.32;
    // Base con aristas desgastadas y cartelas.
    box(b, MATS.paintRed, [x, 0.0225, z], [0.25, 0.045, 0.25], 0.012);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        box(b, MATS.paintWorn, [x + sx * 0.105, 0.043, z + sz * 0.105], [0.042, 0.012, 0.042], 0);
      }
    }
    for (const sx of [-1, 1]) {
      box(b, MATS.paintRedDark, [x + sx * 0.07, 0.072, z], [0.022, 0.075, 0.15], 0.004);
    }
    // Tubo exterior, columna interior y taladros de altura.
    const colBottom = 0.045;
    const saddleBottom = top - 0.1;
    const hTotal = Math.max(0.08, saddleBottom - colBottom);
    const hOuter = hTotal * 0.56;
    box(b, MATS.paintRed, [x, colBottom + hOuter / 2, z], [0.086, hOuter, 0.086], 0.008);
    box(b, MATS.paintRedDark, [x, saddleBottom - (hTotal - hOuter + 0.03) / 2, z], [0.06, hTotal - hOuter + 0.03, 0.06], 0.006);
    for (let k = 0; k < 2; k++) {
      const hy = colBottom + hOuter * (0.38 + k * 0.34);
      cyl(b, MATS.plasticDark, [x, hy, z + 0.0435], 0.011, 0.005, "z", 6);
      cyl(b, MATS.plasticDark, [x + 0.0435, hy, z], 0.011, 0.005, "x", 6);
    }
    for (let k = 0; k < 2; k++) {
      const hy = colBottom + hOuter + (hTotal - hOuter) * (0.35 + k * 0.35);
      cyl(b, MATS.plasticDark, [x, hy, z + 0.031], 0.009, 0.004, "z", 6);
    }
    // Pasador de bloqueo con palanca.
    const yPin = colBottom + hOuter * 0.84;
    cyl(b, MATS.steelBright, [x, yPin, z], 0.011, 0.17, "x", 10);
    beam(b, MATS.steelBright, [x + 0.085, yPin, z], [x + 0.145, yPin + 0.055, z], 0.018, 0.014);
    // Cabezal en U: placa de asiento y orejetas (la cima llega exactamente a top).
    box(b, MATS.steelDark, [x, top - 0.085, z], [0.16, 0.03, 0.14], 0.006);
    for (const sz of [-1, 1]) {
      box(b, MATS.paintRed, [x, top - 0.035, z + sz * 0.062], [0.13, 0.07, 0.022], 0.006);
    }
    cyl(b, MATS.steelBright, [x, top - 0.035, z], 0.012, 0.18, "z", 10);
  });
}

export function buildStandPads(b, placed, topY, points) {
  points.forEach((point, index) => {
    const x = placed ? point.x : -0.75 + index * 0.32;
    const z = placed ? point.z : -(POST_Z + 0.55);
    const top = placed ? topY : 0.32;
    // Goma estriada: huella exacta 130 × 90 mm (alineada con SUPPORT_POINTS).
    box(b, MATS.rubber, [x, top - 0.019, z], [0.13, 0.03, 0.09], 0.006);
    for (let k = -2; k <= 2; k++) {
      box(b, MATS.rubberGrey, [x + k * 0.022, top - 0.001, z], [0.011, 0.006, 0.08], 0.002);
    }
  });
}

// --- Calzos de rueda ------------------------------------------------------------------------
function addChockWedge(b, cx, cz, dir) {
  const hx = 0.105;
  const hz = 0.105;
  const H = 0.145;
  const L = 0.026;
  const c = 0.02;
  const lowX = cx - dir * hx;
  const highX = cx + dir * hx;
  const ringAt = (zv) => [
    [lowX, 0, zv],
    [highX, 0, zv],
    [highX, H - c, zv],
    [highX - dir * c, H, zv],
    [lowX + dir * c, L + c * 0.5, zv],
    [lowX, L, zv],
  ];
  loft(b, MATS.safetyOrange, [ringAt(cz - hz), ringAt(cz + hz)], { capStart: true, capEnd: true });
  // Nervios antideslizantes sobre la rampa.
  const xS = lowX + dir * c;
  const yS = L + c * 0.5;
  const xE = highX - dir * c;
  const yE = H;
  for (const f of [0.22, 0.36, 0.5, 0.64, 0.78]) {
    const rx = xS + (xE - xS) * f;
    const ry = yS + (yE - yS) * f + 0.006;
    beam(b, MATS.safetyOrangeDark, [rx, ry, cz - hz + 0.024], [rx, ry, cz + hz - 0.024], 0.024, 0.014);
  }
  // Agujero pasante de agarre.
  cyl(b, MATS.plasticDark, [highX - dir * 0.042, 0.083, cz], 0.02, hz * 2 + 0.008, "z", 12);
}

export function buildChocks(b) {
  for (const side of [1, -1]) {
    const z = side * REAR_WHEEL.z;
    addChockWedge(b, REAR_WHEEL.x + REAR_WHEEL.radius + 0.1, z, -1);
    addChockWedge(b, REAR_WHEEL.x - REAR_WHEEL.radius - 0.1, z, 1);
  }
}

// --- Gato de taller: parte pintada y goma ----------------------------------------------------
export function buildJack(b) {
  const jx = JACK.x;
  const jz = JACK.z;
  const yb = floorYAt(jx, jz);
  // Chasis en U: dos largueros, travesaños y refuerzo central.
  for (const sz of [-1, 1]) {
    box(b, MATS.paintRed, [jx, yb + 0.085, jz + sz * 0.115], [0.62, 0.07, 0.032], 0.012);
  }
  box(b, MATS.paintRed, [jx - 0.285, yb + 0.085, jz], [0.06, 0.07, 0.26], 0.01);
  box(b, MATS.paintRed, [jx + 0.285, yb + 0.085, jz], [0.07, 0.07, 0.26], 0.01);
  box(b, MATS.paintRedDark, [jx + 0.02, yb + 0.068, jz], [0.42, 0.04, 0.1], 0.008);
  // Brazo elevador (dos barras) y bloque del platillo.
  for (const sz of [-1, 1]) {
    beam(b, MATS.paintRed, [jx + 0.16, yb + 0.155, jz + sz * 0.046], [jx - 0.265, yb + 0.31, jz + sz * 0.046], 0.03, 0.05);
  }
  box(b, MATS.paintRed, [jx - 0.248, yb + 0.306, jz], [0.07, 0.055, 0.14], 0.01);
  // Bomba: cuerpo, culata y volante de descarga.
  rev(b, MATS.paintRed, {
    center: [jx + 0.07, yb + 0.115, jz - 0.055],
    axis: "y",
    segments: 16,
    profile: [[0, 0], [0.045, 0], [0.045, 0.028], [0.038, 0.04], [0.038, 0.15], [0.047, 0.158], [0.047, 0.18], [0.02, 0.19], [0, 0.19]],
  });
  rev(b, MATS.paintRedDark, {
    center: [jx + 0.215, yb + 0.15, jz + 0.075],
    axis: "y",
    segments: 12,
    profile: [[0, 0], [0.022, 0], [0.022, 0.02], [0.014, 0.026], [0.014, 0.06], [0, 0.06]],
    radial: (theta, i) => (i === 1 ? 1 + 0.08 * Math.cos(theta * 8) : 1),
  });
  // Empuñadura de goma del mango.
  const A = [jx + 0.34, yb + 0.42, jz];
  const C = [jx + 0.72, yb + 1.06, jz];
  const P = (t) => [A[0] + (C[0] - A[0]) * t, A[1] + (C[1] - A[1]) * t, jz];
  tube(b, MATS.rubber, [P(0.56), P(0.7), P(0.83), P(0.94)], 0.026, { segments: 14, radii: [0.024, 0.03, 0.03, 0.024] });
}

export function buildJackSteel(b) {
  const jx = JACK.x;
  const jz = JACK.z;
  const yb = floorYAt(jx, jz);
  // Bulón de giro del brazo con tuercas hexagonales.
  cyl(b, MATS.steelZinc, [jx + 0.16, yb + 0.155, jz], 0.018, 0.3, "z", 12);
  for (const sz of [-1, 1]) {
    rev(b, MATS.steelZinc, {
      center: [jx + 0.16, yb + 0.155, jz + sz * 0.158],
      axis: "z",
      segments: 6,
      profile: sz > 0 ? [[0, 0], [0.03, 0], [0.03, 0.018], [0, 0.018]] : [[0, 0], [0.03, 0], [0.03, -0.018], [0, -0.018]],
    });
  }
  // Platillo dentado giratorio y soporte.
  box(b, MATS.steelZinc, [jx - 0.27, yb + 0.33, jz], [0.09, 0.03, 0.11], 0.008);
  rev(b, MATS.steelBright, {
    center: [jx - 0.27, yb + 0.338, jz],
    axis: "y",
    segments: 24,
    profile: [[0, 0], [0.062, 0], [0.075, 0.008], [0.075, 0.022], [0.066, 0.03], [0, 0.032]],
    radial: (theta, i) => (i === 2 || i === 3 ? 1 + 0.055 * (Math.cos(theta * 12) > 0 ? 1 : -1) : 1),
  });
  // Vástago cromado de la bomba, biela y mango tubular.
  cyl(b, MATS.chrome, [jx + 0.07, yb + 0.39, jz - 0.055], 0.013, 0.16, "y", 12);
  beam(b, MATS.steelZinc, [jx + 0.075, yb + 0.455, jz - 0.05], [jx + 0.295, yb + 0.32, jz], 0.028, 0.02);
  box(b, MATS.steelZinc, [jx + 0.075, yb + 0.455, jz - 0.05], [0.045, 0.035, 0.045], 0.008);
  tube(b, MATS.steelBright, [
    [jx + 0.3, yb + 0.3, jz],
    [jx + 0.34, yb + 0.42, jz],
    [jx + 0.72, yb + 1.06, jz],
  ], 0.016, { segments: 12 });
  ellipsoid(b, MATS.chrome, [jx + 0.72, yb + 1.06, jz], [0.028, 0.028], { axis: "y", segments: 14, rings: 6 });
  // Ruedas delanteras fijas (toro de goma + buje de acero).
  for (const sz of [-1, 1]) {
    rev(b, MATS.rubber, {
      center: [jx - 0.24, yb + 0.058, jz + sz * 0.145],
      axis: "z",
      segments: 14,
      profile: [[0, -0.022], [0.02, -0.022], [0.045, -0.022], [0.058, -0.012], [0.058, 0.012], [0.045, 0.022], [0.02, 0.022], [0, 0.022]],
    });
    cyl(b, MATS.steelDark, [jx - 0.24, yb + 0.058, jz + sz * 0.145], 0.025, 0.05, "z", 12);
  }
  cyl(b, MATS.steelZinc, [jx - 0.24, yb + 0.058, jz], 0.01, 0.34, "z", 10);
  for (const sz of [-1, 1]) {
    rev(b, MATS.steelZinc, {
      center: [jx - 0.24, yb + 0.058, jz + sz * 0.172],
      axis: "z",
      segments: 6,
      profile: sz > 0 ? [[0, 0], [0.017, 0], [0.017, 0.012], [0, 0.012]] : [[0, 0], [0.017, 0], [0.017, -0.012], [0, -0.012]],
    });
  }
  // Ruedas traseras orientables con horquilla.
  for (const sz of [-1, 1]) {
    const rz = jz + sz * 0.13;
    rev(b, MATS.rubber, {
      center: [jx + 0.25, yb + 0.045, rz],
      axis: "z",
      segments: 12,
      profile: [[0, -0.017], [0.018, -0.017], [0.036, -0.017], [0.045, -0.009], [0.045, 0.009], [0.036, 0.017], [0.018, 0.017], [0, 0.017]],
    });
    cyl(b, MATS.steelDark, [jx + 0.25, yb + 0.045, rz], 0.02, 0.038, "z", 10);
    for (const dz of [-0.024, 0.024]) {
      box(b, MATS.steelZinc, [jx + 0.25, yb + 0.088, rz + dz], [0.08, 0.07, 0.012], 0.004);
    }
    box(b, MATS.steelDark, [jx + 0.25, yb + 0.128, rz], [0.085, 0.014, 0.075], 0.004);
    cyl(b, MATS.steelZinc, [jx + 0.25, yb + 0.115, rz], 0.012, 0.04, "y", 8);
    cyl(b, MATS.steelZinc, [jx + 0.25, yb + 0.045, rz], 0.007, 0.062, "z", 8);
  }
}

// --- Carro de herramientas ------------------------------------------------------------------
const DRAWER_HEIGHTS = [0.1, 0.13, 0.13, 0.16, 0.2];
function drawerCenters() {
  const out = [];
  let y = 0.16;
  for (const h of DRAWER_HEIGHTS) {
    out.push({ y: y + h / 2, h });
    y += h + 0.014;
  }
  return out;
}

export function buildCart(b) {
  const { x, z, top } = CART;
  // Cuerpo de chapa con bordes redondeados.
  box(b, MATS.cartRed, [x, 0.551, z], [0.9, 0.822, 0.48], 0.025);
  // Encimera con pestaña trasera y laterales.
  box(b, MATS.cartRed, [x, top - 0.025, z], [0.98, 0.05, 0.56], 0.018);
  box(b, MATS.cartRed, [x, top + 0.03, z - 0.265], [0.96, 0.06, 0.03], 0.008);
  for (const sx of [-1, 1]) {
    box(b, MATS.cartRed, [x + sx * 0.472, top + 0.022, z], [0.035, 0.045, 0.5], 0.008);
    // Refuerzos estampados del lateral.
    for (const dz of [-0.14, 0.14]) {
      box(b, MATS.cartRedDark, [x + sx * 0.452, 0.5, z + dz], [0.018, 0.64, 0.034], 0.006);
    }
    // Cantoneras de goma.
    box(b, MATS.rubber, [x + sx * 0.462, top - 0.006, z - 0.255], [0.06, 0.05, 0.06], 0.012);
    box(b, MATS.rubber, [x + sx * 0.462, top - 0.006, z + 0.255], [0.06, 0.05, 0.06], 0.012);
  }
  // Alfombrilla de goma en la tapa con nervios.
  box(b, MATS.rubber, [x, top + 0.004, z], [0.88, 0.008, 0.46], 0.004);
  for (const dz of [-0.08, 0.08]) {
    box(b, MATS.rubberGrey, [x, top + 0.011, z + dz], [0.84, 0.006, 0.012], 0.002);
  }
  // Asidero lateral tubular con funda de goma.
  tube(b, MATS.steelBright, [
    [x + 0.46, 0.88, z - 0.2],
    [x + 0.55, 0.9, z - 0.2],
    [x + 0.57, 1.03, z - 0.16],
    [x + 0.57, 1.03, z + 0.16],
    [x + 0.55, 0.9, z + 0.2],
    [x + 0.46, 0.88, z + 0.2],
  ], 0.016, { segments: 10 });
  tube(b, MATS.rubber, [
    [x + 0.57, 1.03, z - 0.13],
    [x + 0.57, 1.03, z],
    [x + 0.57, 1.03, z + 0.13],
  ], 0.022, { segments: 12, radii: [0.02, 0.023, 0.02] });
  for (const sz of [-1, 1]) {
    box(b, MATS.steelDark, [x + 0.465, 0.885, z + sz * 0.2], [0.05, 0.08, 0.07], 0.01);
  }
}

export function buildCartDrawers(b) {
  const { x, z } = CART;
  const centers = drawerCenters();
  centers.forEach((d, index) => {
    // Frente de cajón con panel interior en relieve.
    box(b, MATS.cartDrawer, [x, d.y, z + 0.252], [0.84, d.h, 0.026], 0.008);
    box(b, MATS.cartDrawerInset, [x, d.y, z + 0.268], [0.76, d.h - 0.034, 0.014], 0.006);
    if (index === centers.length - 1) {
      cyl(b, MATS.chrome, [x + 0.33, d.y, z + 0.278], 0.012, 0.012, "z", 12);
    }
  });
  // Cuatro ruedas con horquilla.
  for (const sx of [-0.36, 0.36]) {
    for (const sz of [-0.18, 0.18]) {
      const cx = x + sx;
      const cz = z + sz;
      box(b, MATS.steelDark, [cx, 0.134, cz], [0.09, 0.014, 0.09], 0);
      cyl(b, MATS.steelZinc, [cx, 0.114, cz], 0.016, 0.04, "y", 10);
      for (const dz of [-0.026, 0.026]) {
        box(b, MATS.steelZinc, [cx, 0.086, cz + dz], [0.085, 0.07, 0.012], 0);
      }
      rev(b, MATS.rubber, {
        center: [cx, 0.06, cz],
        axis: "z",
        segments: 12,
        profile: [[0, -0.02], [0.022, -0.02], [0.048, -0.02], [0.06, -0.011], [0.06, 0.011], [0.048, 0.02], [0.022, 0.02], [0, 0.02]],
      });
      cyl(b, MATS.steelDark, [cx, 0.06, cz], 0.026, 0.046, "z", 8);
      cyl(b, MATS.steelZinc, [cx, 0.06, cz], 0.008, 0.07, "z", 8);
    }
  }
}

export function buildCartHandles(b) {
  const { x, z } = CART;
  for (const d of drawerCenters()) {
    box(b, MATS.aluminum, [x, d.y, z + 0.265 + 0.022], [0.6, 0.02, 0.016], 0.006);
    for (const sx of [-0.25, 0.25]) {
      box(b, MATS.aluminum, [x + sx, d.y, z + 0.265 + 0.009], [0.022, 0.022, 0.022], 0.004);
    }
  }
}

// --- Herramientas del carro (formas propias y detalladas; caben en la celda 0,20 × 0,16 m) ---
export function drawCartTool(b, kind, at) {
  const [x, y, z] = at;
  switch (kind) {
    case "llave_dinamometrica": {
      // Cabezal de carraca, cuadradillo de arrastre, vástago con ventana de escala y empuñadura.
      rev(b, MATS.chrome, {
        center: [x + 0.072, y + 0.012, z], axis: "y", segments: 20,
        profile: [[0, 0], [0.019, 0], [0.024, 0.004], [0.024, 0.016], [0.019, 0.022], [0, 0.022]],
      });
      cyl(b, MATS.steelDark, [x + 0.072, y + 0.024, z], 0.0075, 0.014, "y", 8);
      box(b, MATS.steelDark, [x + 0.056, y + 0.026, z + 0.014], [0.02, 0.008, 0.008], 0.002);
      box(b, MATS.chrome, [x - 0.004, y + 0.012, z], [0.11, 0.011, 0.024], 0.003);
      box(b, MATS.steelDark, [x - 0.004, y + 0.0185, z], [0.056, 0.003, 0.013], 0.001);
      for (let i = 0; i < 5; i++) {
        box(b, MATS.aluminum, [x - 0.024 + i * 0.01, y + 0.0205, z], [0.003, 0.002, 0.011], 0);
      }
      rev(b, MATS.rubber, {
        center: [x - 0.06, y + 0.013, z], axis: "x", segments: 18,
        profile: [[0, -0.038], [0.013, -0.038], [0.016, -0.032], [0.016, 0.032], [0.013, 0.038], [0, 0.038]],
        radial: (theta, i) => (i === 3 ? 1 + 0.1 * (Math.cos(theta * 12) > 0 ? 1 : -1) : 1),
      });
      cyl(b, MATS.chrome, [x - 0.101, y + 0.013, z], 0.014, 0.012, "x", 12);
      break;
    }
    case "llave_especial": {
      // Copa estriada con hexágono de arrastre, carraca y mango con empuñadura.
      rev(b, MATS.chrome, {
        center: [x - 0.07, y + 0.041, z], axis: "x", segments: 20,
        profile: [[0.03, 0], [0.038, 0], [0.038, 0.018], [0.04, 0.02], [0.04, 0.05], [0.034, 0.056], [0.012, 0.058], [0.012, 0.072], [0, 0.072]],
        radial: (theta, i) => (i === 3 || i === 4 ? 1 + 0.04 * Math.cos(theta * 14) : 1),
      });
      rev(b, MATS.steelDark, {
        center: [x + 0.004, y + 0.041, z], axis: "x", segments: 6,
        profile: [[0, 0], [0.014, 0], [0.014, 0.02], [0, 0.02]],
      });
      box(b, MATS.chrome, [x + 0.036, y + 0.036, z], [0.046, 0.03, 0.034], 0.006);
      box(b, MATS.chrome, [x + 0.066, y + 0.018, z], [0.06, 0.016, 0.022], 0.004);
      rev(b, MATS.rubber, {
        center: [x + 0.062, y + 0.018, z], axis: "x", segments: 16,
        profile: [[0, -0.03], [0.014, -0.03], [0.016, -0.024], [0.016, 0.024], [0.014, 0.03], [0, 0.03]],
      });
      break;
    }
    case "llave": {
      // Llave de estrella con anilla y boca abierta.
      box(b, MATS.chrome, [x - 0.004, y + 0.008, z], [0.11, 0.01, 0.022], 0.003);
      washer(b, MATS.chrome, [x - 0.068, y + 0.004, z], "y", 0.016, 0.031, 0.011, { segments: 18 });
      box(b, MATS.chrome, [x + 0.048, y + 0.008, z], [0.02, 0.011, 0.036], 0.003);
      for (const sz of [-1, 1]) {
        beam(b, MATS.chrome, [x + 0.05, y + 0.008, z + sz * 0.012], [x + 0.088, y + 0.008, z + sz * 0.024], 0.011, 0.012);
      }
      break;
    }
    case "embudo": {
      rev(b, MATS.plasticBlue, {
        center: [x, y, z], axis: "y", segments: 20,
        profile: [
          [0, 0.002], [0.018, 0.002], [0.018, 0.03], [0.024, 0.036], [0.06, 0.1],
          [0.066, 0.105], [0.066, 0.112], [0.058, 0.114], [0.052, 0.102], [0.02, 0.04],
          [0.013, 0.036], [0.013, 0.004], [0, 0.004],
        ],
      });
      box(b, MATS.plasticBlue, [x - 0.068, y + 0.108, z], [0.024, 0.014, 0.014], 0.005);
      break;
    }
    case "trapo": {
      box(b, CLOTH, [x, y + 0.008, z], [0.15, 0.016, 0.11], 0.006);
      box(b, CLOTH_DARK, [x - 0.008, y + 0.019, z + 0.004], [0.126, 0.012, 0.09], 0.005);
      box(b, CLOTH, [x + 0.012, y + 0.029, z - 0.006], [0.095, 0.01, 0.072], 0.004);
      break;
    }
    case "guantes": {
      for (const dx of [-0.036, 0.036]) {
        const gx = x + dx;
        box(b, GLOVE, [gx, y + 0.01, z], [0.062, 0.018, 0.082], 0.012);
        for (let k = 0; k < 4; k++) {
          box(b, GLOVE, [gx + 0.044, y + 0.01, z - 0.03 + k * 0.02], [0.036, 0.014, 0.015], 0.006);
        }
        box(b, GLOVE_DARK, [gx + 0.008, y + 0.011, z + 0.046], [0.032, 0.015, 0.022], 0.008);
        box(b, GLOVE_DARK, [gx - 0.042, y + 0.011, z], [0.026, 0.02, 0.08], 0.008);
      }
      break;
    }
    case "ropa": {
      box(b, PPE_BLUE, [x, y + 0.016, z], [0.165, 0.032, 0.112], 0.012);
      box(b, PPE_DARK, [x - 0.004, y + 0.037, z], [0.142, 0.012, 0.096], 0.008);
      box(b, MATS.plasticDark, [x + 0.006, y + 0.044, z], [0.12, 0.006, 0.012], 0.002);
      box(b, MATS.steelBright, [x - 0.05, y + 0.0445, z], [0.02, 0.006, 0.06], 0.002);
      break;
    }
    default: {
      box(b, MATS.aluminum, [x, y + 0.02, z], [0.12, 0.04, 0.08], 0.01);
      box(b, MATS.steelDark, [x, y + 0.045, z], [0.07, 0.012, 0.018], 0.004);
    }
  }
}
