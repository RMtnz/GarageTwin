// packages/viewer-3d/src/workshop-room.js
// Constructores propios de la nave: paredes con paneles y juntas, zócalo con bisel, puerta
// enrollable, marcos de ventanas, conductos, manguera de aire, extintor, paneles de herramientas,
// señalización con pictogramas propios (sin texto), estructura de cubierta y almacén de taller.
// Módulo puro y determinista; geometría procedural original de GarageTwin.

import {
  ROOM,
  WINDOWS,
  DOOR,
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
import { addChamferBox } from "./detail.js";
import { hash31 } from "./light-rig.js";

const HX = ROOM.halfX;
const HZ = ROOM.halfZ;
const WALL_IN = 0.016;

// Punto sobre una pared empujado hacia el interior de la nave (inset en m).
function wallPoint(wall, u, y, inset = 0) {
  if (wall === "left") return [-HX + inset, y, u];
  if (wall === "right") return [HX - inset, y, u];
  if (wall === "back") return [u, y, -HZ + inset];
  return [u, y, HZ - inset];
}

function wallLength(wall) {
  return wall === "back" || wall === "front" ? HX * 2 : HZ * 2;
}

// Punto exterior (detrás del muro) para orientar la normal hacia el interior de la nave: el
// parámetro `outwardFrom` de addQuad indica el lado opuesto a la normal resultante.
function wallOutside(wall, u, y) {
  if (wall === "left") return [-HX - 2, y, u];
  if (wall === "right") return [HX + 2, y, u];
  if (wall === "back") return [u, y, -HZ - 2];
  return [u, y, HZ + 2];
}

function wallPanelQuad(b, m, wall, u0, u1, y0, y1, inset) {
  const p0 = wallPoint(wall, u0, y0, inset);
  const p1 = wallPoint(wall, u1, y0, inset);
  const p2 = wallPoint(wall, u1, y1, inset);
  const p3 = wallPoint(wall, u0, y1, inset);
  quad(b, m, p0, p1, p2, p3, wallOutside(wall, (u0 + u1) / 2, (y0 + y1) / 2));
}

// Caja alineada con una pared: largo a lo largo de la pared, fondo (profundidad) hacia dentro.
function wallBox(b, m, wall, u, y, sizeAlong, height, depth, inset, chamfer = 0.01) {
  const c = wallPoint(wall, u, y, inset + depth / 2);
  const size = wall === "left" || wall === "right" ? [depth, height, sizeAlong] : [sizeAlong, height, depth];
  box(b, m, c, size, chamfer);
}

// --- Paredes --------------------------------------------------------------------------------
export function buildWalls(b) {
  const walls = ["left", "right", "back", "front"];
  const palette = [MATS.wallPanel, MATS.wallPanelAlt, MATS.wallPanelWarm];
  const dado = ROOM.dado;
  const midY = 2.25;

  for (const wall of walls) {
    const len = wallLength(wall);
    const n = Math.round(len);
    const u0 = -len / 2;
    for (let i = 0; i < n; i++) {
      const ua = u0 + i;
      const ub = ua + 1;
      const pick = hashPick(ua * 1.7 + (wall === "left" ? 3 : wall === "right" ? 5 : wall === "back" ? 7 : 9));
      const m = palette[pick];
      wallPanelQuad(b, m, wall, ua + 0.014, ub - 0.014, dado + 0.003, midY - 0.028, WALL_IN);
      wallPanelQuad(b, m, wall, ua + 0.014, ub - 0.014, midY + 0.028, ROOM.height, WALL_IN);
      // Junta vertical oscura entre paneles.
      wallPanelQuad(b, MATS.wallSeam, wall, ub - 0.014, ub + 0.014, dado, ROOM.height, WALL_IN - 0.008);
    }
    // Junta horizontal intermedia (perfil metálico).
    wallBox(b, MATS.steelBlue, wall, 0, midY, len, 0.055, 0.045, WALL_IN - 0.012, 0.008);
    // Zócalo superior de transición de la pared pintada.
    wallBox(b, MATS.steelDark, wall, 0, dado + 0.015, len, 0.03, 0.03, WALL_IN - 0.005, 0.006);
  }

  // Pilastras de esquina.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(b, MATS.steelBlue, [sx * (HX - 0.1), (dado + ROOM.height) / 2, sz * (HZ - 0.1)], [0.22, ROOM.height - dado, 0.22], 0.015);
      box(b, MATS.steelDark, [sx * (HX - 0.1), dado / 2 + 0.01, sz * (HZ - 0.1)], [0.26, dado - 0.02, 0.26], 0.015);
    }
  }

  buildWindowFrames(b);
  buildRollDoor(b);
  buildConduits(b);
  buildHoseReel(b);
  buildExtinguisher(b);
  buildPegboards(b);
  buildWallSigns(b);
}

function hashPick(v) {
  // Determinista (hash31 de light-rig.js), sin azar no determinista.
  const f = hash31(v, 3.1, 7.7);
  return f < 0.34 ? 0 : f < 0.67 ? 1 : 2;
}

function buildWindowFrames(b) {
  for (const w of WINDOWS) {
    const wall = w.wall;
    const mid = (w.a + w.b) / 2;
    const width = w.b - w.a;
    const ymid = (w.y0 + w.y1) / 2;
    const h = w.y1 - w.y0;
    // Marco exterior con alféizar y dintel; parteluz central.
    wallBox(b, MATS.doorFrame, wall, mid, w.y0 - 0.02, width + 0.18, 0.075, 0.15, WALL_IN, 0.012);
    wallBox(b, MATS.steelZinc, wall, mid, w.y0 - 0.06, width + 0.26, 0.028, 0.2, WALL_IN + 0.02, 0);
    wallBox(b, MATS.doorFrame, wall, mid, w.y1 + 0.025, width + 0.14, 0.06, 0.13, WALL_IN, 0);
    wallBox(b, MATS.doorFrame, wall, w.a - 0.03, ymid, 0.06, h + 0.08, 0.12, WALL_IN, 0);
    wallBox(b, MATS.doorFrame, wall, w.b + 0.03, ymid, 0.06, h + 0.08, 0.12, WALL_IN, 0);
    wallBox(b, MATS.doorFrame, wall, mid, ymid, 0.045, h, 0.085, WALL_IN + 0.005, 0);
    // Travesaño horizontal a 2/3 de altura.
    wallBox(b, MATS.doorFrame, wall, mid, w.y0 + h * 0.66, width, 0.04, 0.075, WALL_IN + 0.005, 0);
  }
}

function buildRollDoor(b) {
  const x0 = DOOR.x0;
  const x1 = DOOR.x1;
  const mid = (x0 + x1) / 2;
  const width = x1 - x0;
  const h = DOOR.height;
  const wall = "back";
  // Guías laterales y carcasa superior del enrollado.
  wallBox(b, MATS.doorFrame, wall, x0 - 0.075, h / 2, 0.15, h + 0.04, 0.16, WALL_IN, 0.014);
  wallBox(b, MATS.doorFrame, wall, x1 + 0.075, h / 2, 0.15, h + 0.04, 0.16, WALL_IN, 0.014);
  wallBox(b, MATS.doorFrame, wall, mid, h + 0.18, width + 0.36, 0.36, 0.24, WALL_IN, 0.045);
  // Motor y eje lateral del enrollado.
  box(b, MATS.steelDark, [x1 + 0.16, h + 0.19, -HZ + 0.24], [0.3, 0.22, 0.22], 0.04);
  cyl(b, MATS.steelZinc, [x1 + 0.345, h + 0.19, -HZ + 0.2], 0.07, 0.16, "x", 16);
  // Lamas horizontales (16 lamas de 0,165 m con junta).
  const slatH = 0.165;
  for (let k = 0; k < 16; k++) {
    const yc = 0.075 + slatH / 2 + k * (slatH + 0.006);
    const m = k % 2 === 0 ? MATS.doorPanel : MATS.doorPanelAlt;
    box(b, m, [mid, yc, -HZ + 0.045 + (k % 2) * 0.006], [width - 0.05, slatH, 0.045], 0.014);
  }
  // Ventanas de la puerta (fila superior) y junta de goma inferior.
  for (const dx of [-0.95, 0, 0.95]) {
    box(b, MATS.doorGlass, [mid + dx, 2.205, -HZ + 0.073], [0.56, 0.1, 0.016], 0.006);
    box(b, MATS.doorFrame, [mid + dx, 2.205, -HZ + 0.066], [0.6, 0.13, 0.012], 0.004);
  }
  box(b, MATS.rubber, [mid, 0.028, -HZ + 0.05], [width - 0.05, 0.05, 0.065], 0.01);
  // Asidero y cerradura.
  box(b, MATS.steelBright, [mid, 0.2, -HZ + 0.085], [0.24, 0.035, 0.03], 0.008);
  cyl(b, MATS.steelZinc, [mid + 0.2, 0.2, -HZ + 0.08], 0.025, 0.03, "z", 14);
  // Rieles de guía inferiores.
  wallBox(b, MATS.steelZinc, wall, x0 - 0.075, 0.02, 0.2, 0.04, 0.2, WALL_IN + 0.005, 0.008);
  wallBox(b, MATS.steelZinc, wall, x1 + 0.075, 0.02, 0.2, 0.04, 0.2, WALL_IN + 0.005, 0.008);
}

function buildConduits(b) {
  const yRun = 2.13;
  // Línea principal en la pared del fondo.
  tube(b, MATS.conduit, [
    [-HX + 0.2, yRun, -HZ + 0.05],
    [HX - 0.2, yRun, -HZ + 0.05],
  ], 0.02, { segments: 10, capStart: false, capEnd: false });
  for (const jx of [-5.6, -2.2, 1.1, 6.9]) {
    box(b, MATS.steelZinc, [jx, yRun, -HZ + 0.075], [0.16, 0.14, 0.07], 0);
  }
  // Derivaciones verticales y cajas de enchufe en la pared del fondo.
  for (const sx of [-0.55, 6.75]) {
    tube(b, MATS.conduit, [
      [sx, yRun, -HZ + 0.05],
      [sx, 1.53, -HZ + 0.05],
    ], 0.016, { segments: 8, capStart: false, capEnd: false });
    box(b, MATS.socketBox, [sx, 1.46, -HZ + 0.06], [0.17, 0.11, 0.045], 0.012);
    cyl(b, MATS.plasticDark, [sx, 1.46, -HZ + 0.088], 0.035, 0.014, "z", 16);
    box(b, MATS.plasticGrey, [sx + 0.055, 1.46, -HZ + 0.086], [0.025, 0.045, 0.012], 0.004);
  }
  // Línea en la pared izquierda y bajada junto al cartel.
  tube(b, MATS.conduit, [
    [-HX + 0.05, yRun, -HZ + 0.2],
    [-HX + 0.05, yRun, HZ - 0.2],
  ], 0.02, { segments: 10, capStart: false, capEnd: false });
  for (const jz of [-4.6, -1.5, 2.2, 4.8]) {
    box(b, MATS.steelZinc, [-HX + 0.075, yRun, jz], [0.07, 0.14, 0.16], 0);
  }
  tube(b, MATS.conduit, [
    [-HX + 0.05, yRun, 1.35],
    [-HX + 0.05, 1.53, 1.35],
  ], 0.016, { segments: 8, capStart: false, capEnd: false });
  box(b, MATS.socketBox, [-HX + 0.06, 1.46, 1.35], [0.045, 0.11, 0.17], 0.012);
  cyl(b, MATS.plasticDark, [-HX + 0.088, 1.46, 1.35], 0.035, 0.014, "x", 16);
  // Abrazaderas del conducto.
  for (const cx of [-4.0, 0.2, 3.1, 5.0]) {
    box(b, MATS.steelDark, [cx, yRun, -HZ + 0.045], [0.035, 0.065, 0.055], 0);
  }
  for (const cz of [-3.2, 0.1, 3.4]) {
    box(b, MATS.steelDark, [-HX + 0.045, yRun, cz], [0.055, 0.065, 0.035], 0);
  }
}

function buildHoseReel(b) {
  const rx = -3.72;
  const ry = 1.86;
  const wall = "back";
  // Soporte mural y brazo.
  wallBox(b, MATS.doorFrame, wall, rx, ry, 0.2, 0.56, 0.05, WALL_IN, 0.012);
  box(b, MATS.steelDark, [rx, ry + 0.02, -HZ + 0.12], [0.11, 0.14, 0.18], 0.015);
  // Discos laterales y tambor.
  cyl(b, MATS.paintRed, [rx, ry, -HZ + 0.235], 0.175, 0.016, "z", 12);
  cyl(b, MATS.paintRed, [rx, ry, -HZ + 0.345], 0.175, 0.016, "z", 12);
  cyl(b, MATS.steelDark, [rx, ry, -HZ + 0.29], 0.11, 0.1, "z", 12);
  // Manguera enrollada (anillos) y tramo colgante con boquilla.
  for (let k = 0; k < 2; k++) {
    torus(b, MATS.hose, [rx, ry, -HZ + 0.272 + k * 0.032], "z", 0.125 + k * 0.011, 0.016, { segments: 14, tubeSegments: 5 });
  }
  tube(b, MATS.hose, [
    [rx - 0.04, ry - 0.09, -HZ + 0.3],
    [rx - 0.06, ry - 0.26, -HZ + 0.33],
    [rx - 0.04, ry - 0.44, -HZ + 0.36],
    [rx - 0.01, ry - 0.6, -HZ + 0.38],
    [rx + 0.02, ry - 0.72, -HZ + 0.4],
  ], 0.012, { segments: 8 });
  rev(b, MATS.steelZinc, {
    center: [rx + 0.02, ry - 0.9, -HZ + 0.4],
    axis: "y",
    segments: 12,
    profile: [[0, 0], [0.012, 0], [0.022, 0.05], [0.022, 0.09], [0.014, 0.1], [0.014, 0.17], [0, 0.17]],
  });
  // Manivela.
  tube(b, MATS.steelZinc, [
    [rx + 0.12, ry + 0.05, -HZ + 0.37],
    [rx + 0.21, ry + 0.05, -HZ + 0.39],
    [rx + 0.21, ry + 0.13, -HZ + 0.39],
  ], 0.011, { segments: 8 });
}

function buildExtinguisher(b) {
  const ex = -HX + 0.115;
  const ez = 1.98;
  const y0 = 1.17;
  // Soporte mural con abrazadera.
  box(b, MATS.steelDark, [ex - 0.045, 1.5, ez], [0.05, 0.52, 0.16], 0.01);
  box(b, MATS.steelDark, [ex, 1.58, ez], [0.2, 0.045, 0.2], 0.012);
  box(b, MATS.steelDark, [ex, 1.2, ez], [0.19, 0.35, 0.21], 0.02);
  // Cuerpo rojo con hombro y cuello.
  rev(b, MATS.extinguisher, {
    center: [ex, y0, ez],
    axis: "y",
    segments: 16,
    profile: [
      [0, 0],
      [0.068, 0],
      [0.078, 0.018],
      [0.078, 0.37],
      [0.068, 0.44],
      [0.044, 0.5],
      [0.03, 0.52],
      [0.03, 0.57],
      [0, 0.57],
    ],
  });
  cyl(b, MATS.extinguisherLabel, [ex, y0 + 0.21, ez], 0.0795, 0.085, "y", 16);
  // Válvula, mango y pasador.
  box(b, MATS.steelDark, [ex, y0 + 0.6, ez], [0.075, 0.085, 0.11], 0.012);
  beam(b, MATS.steelZinc, [ex, y0 + 0.62, ez - 0.02], [ex + 0.02, y0 + 0.6, ez + 0.16], 0.05, 0.018);
  beam(b, MATS.steelDark, [ex, y0 + 0.645, ez - 0.01], [ex, y0 + 0.635, ez + 0.12], 0.04, 0.014);
  cyl(b, MATS.chrome, [ex + 0.045, y0 + 0.6, ez], 0.02, 0.035, "x", 14);
  // Manguera y boquilla.
  tube(b, MATS.rubber, [
    [ex, y0 + 0.58, ez - 0.05],
    [ex + 0.02, y0 + 0.5, ez - 0.09],
    [ex + 0.02, y0 + 0.36, ez - 0.1],
    [ex + 0.01, y0 + 0.24, ez - 0.085],
  ], 0.013, { segments: 8 });
  rev(b, MATS.plasticDark, {
    center: [ex + 0.01, y0 + 0.17, ez - 0.085],
    axis: "y",
    segments: 12,
    profile: [[0, 0], [0.016, 0.01], [0.026, 0.06], [0.02, 0.07], [0, 0.07]],
  });
}

function buildPegboards(b) {
  const boards = [
    { wall: "back", u: 6.68, y: 2.0, w: 1.48, h: 1.05 },
    { wall: "left", u: -1.45, y: 1.76, w: 1.3, h: 0.78 },
  ];
  for (const bd of boards) {
    const { wall, u, y, w, h } = bd;
    wallBox(b, MATS.doorFrame, wall, u, y + h / 2 + 0.025, w + 0.1, 0.055, 0.055, WALL_IN, 0.01);
    wallBox(b, MATS.doorFrame, wall, u, y - h / 2 - 0.025, w + 0.1, 0.055, 0.055, WALL_IN, 0.01);
    wallBox(b, MATS.doorFrame, wall, u - w / 2 - 0.025, y, 0.055, h, 0.055, WALL_IN, 0.01);
    wallBox(b, MATS.doorFrame, wall, u + w / 2 + 0.025, y, 0.055, h, 0.055, WALL_IN, 0.01);
    wallBox(b, MATS.pegboard, wall, u, y, w, h, 0.028, WALL_IN + 0.01, 0.008);
    // Taladros de la placa perforada (muestra ordenada).
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 3; j++) {
        const pu = u - w / 2 + 0.16 + i * ((w - 0.32) / 3);
        const py = y - h / 2 + 0.15 + j * ((h - 0.28) / 2);
        wallPanelQuad(b, MATS.pegHole, wall, pu - 0.009, pu + 0.009, py - 0.009, py + 0.009, WALL_IN + 0.042);
      }
    }
    // Herramientas colgadas (pictogramas propios en relieve) solo en el panel del fondo.
    const toolMat = MATS.steelBright;
    const p = (du, dy) => wallPoint(wall, u + du, y + dy, WALL_IN + 0.052);
    if (wall === "back") {
      const zAxis = "z";
      washer(b, toolMat, p(-0.42, 0.02), zAxis, 0.022, 0.042, 0.014, { segments: 10 });
      beam(b, toolMat, p(-0.42, 0.0), p(-0.3, -0.18), 0.014, 0.038, { up: [0, 0, 1] });
      beam(b, toolMat, p(-0.3, -0.18), p(-0.24, -0.1), 0.02, 0.016, { up: [0, 0, 1] });
      // Segunda llave (estrella).
      washer(b, toolMat, p(0.05, 0.12), zAxis, 0.018, 0.036, 0.014, { segments: 10 });
      beam(b, toolMat, p(0.07, 0.09), p(0.22, -0.12), 0.014, 0.034, { up: [0, 0, 1] });
      washer(b, toolMat, p(0.24, -0.15), zAxis, 0.018, 0.036, 0.014, { segments: 10 });
      // Destornillador (mango + vástago).
      box(b, MATS.plasticYellow, [p(0.47, 0.05)[0] + 0.02, p(0.47, 0.05)[1], p(0.47, 0.05)[2] + 0.02], [0.035, 0.14, 0.03], 0.012);
      beam(b, toolMat, p(0.47, -0.03), p(0.47, -0.25), 0.012, 0.026, { up: [0, 0, 1] });
    }
  }
}

function buildWallSigns(b) {
  // 1) Señal de uso obligatorio (azul) en la pared izquierda, junto al cartel.
  {
    const x = -HX + 0.04;
    box(b, MATS.steelZinc, [x - 0.01, 2.55, -2.35], [0.02, 0.36, 0.36], 0.008);
    cyl(b, MATS.plasticBlue, [x + 0.012, 2.55, -2.35], 0.145, 0.016, "x", 24);
    cyl(b, MATS.signWhite, [x + 0.022, 2.57, -2.35], 0.045, 0.012, "x", 16);
    box(b, MATS.signWhite, [x + 0.024, 2.622, -2.35], [0.012, 0.048, 0.13], 0.014);
    box(b, MATS.signWhite, [x + 0.024, 2.5, -2.35], [0.012, 0.075, 0.17], 0.02);
  }
  // 2) Señal de extintor (roja) en la pared izquierda sobre el extintor.
  {
    const x = -HX + 0.04;
    box(b, MATS.signRed, [x, 2.52, 1.98], [0.024, 0.38, 0.32], 0.008);
    box(b, MATS.signWhite, [x + 0.018, 2.5, 1.98], [0.012, 0.19, 0.075], 0.016);
    box(b, MATS.signWhite, [x + 0.018, 2.63, 1.98], [0.012, 0.045, 0.03], 0.006);
    tube(b, MATS.signWhite, [
      [x + 0.028, 2.6, 1.945],
      [x + 0.028, 2.55, 1.915],
      [x + 0.028, 2.45, 1.91],
    ], 0.011, { segments: 6 });
  }
  // 3) Señal de advertencia (triángulo amarillo con exclamación) en la pared del fondo.
  {
    const z = -HZ + 0.04;
    const cx = 1.1;
    const cy = 2.55;
    const r = 0.2;
    const a = [cx - r, cy - 0.13, z];
    const c = [cx + r, cy - 0.13, z];
    const t = [cx, cy + 0.2, z];
    tri(b, MATS.plasticDark, [a[0] - 0.014, a[1] - 0.012, z - 0.006], [c[0] + 0.014, c[1] - 0.012, z - 0.006], [t[0], t[1] + 0.012, z - 0.006], [cx, cy, z - 1]);
    tri(b, MATS.signYellow, a, c, t, [cx, cy, z - 1]);
    box(b, MATS.plasticDark, [cx, cy + 0.03, z + 0.012], [0.032, 0.13, 0.014], 0.004);
    cyl(b, MATS.plasticDark, [cx, cy - 0.085, z + 0.014], 0.018, 0.014, "z", 12);
  }
  // 4) Señal de primeros auxilios (verde con cruz blanca) junto a la puerta.
  {
    const z = -HZ + 0.04;
    box(b, MATS.signGreen, [2.12, 2.42, z], [0.3, 0.3, 0.024], 0.01);
    box(b, MATS.signWhite, [2.12, 2.42, z + 0.016], [0.16, 0.05, 0.012], 0.004);
    box(b, MATS.signWhite, [2.12, 2.42, z + 0.016], [0.05, 0.16, 0.012], 0.004);
  }
}

// --- Zócalo ---------------------------------------------------------------------------------
export function buildZocalo(b) {
  const walls = ["left", "right", "back", "front"];
  const dado = ROOM.dado;
  const kickH = 0.1;
  const top = dado;
  for (const wall of walls) {
    const len = wallLength(wall);
    const n = Math.round(len);
    const u0 = -len / 2;
    // Zócalo rígido y banda superior con bisel.
    if (wall !== "back") {
      wallBox(b, MATS.kick, wall, 0, kickH / 2, len, kickH, 0.045, WALL_IN, 0.012);
      wallBox(b, MATS.dadoRail, wall, 0, top - 0.03, len, 0.06, 0.07, WALL_IN, 0.014);
      wallBox(b, MATS.dadoRail, wall, 0, 0.64, len, 0.022, 0.04, WALL_IN, 0.006);
    } else {
      const gapL = DOOR.x0 - 0.15;
      const gapR = DOOR.x1 + 0.15;
      for (const [a, c] of [[-len / 2, gapL], [gapR, len / 2]]) {
        const mid = (a + c) / 2;
        const w = c - a;
        wallBox(b, MATS.kick, wall, mid, kickH / 2, w, kickH, 0.045, WALL_IN, 0.012);
        wallBox(b, MATS.dadoRail, wall, mid, top - 0.03, w, 0.06, 0.07, WALL_IN, 0.014);
        wallBox(b, MATS.dadoRail, wall, mid, 0.64, w, 0.022, 0.04, WALL_IN, 0.006);
      }
    }
    for (let i = 0; i < n; i++) {
      const ua = u0 + i;
      const ub = ua + 1;
      if (wall === "back") {
        const midBa = (ua + ub) / 2;
        if (midBa > DOOR.x0 - 0.16 && midBa < DOOR.x1 + 0.16) continue;
      }
      const pick = hashPick(ua * 2.3 + (wall === "left" ? 1 : wall === "right" ? 2 : wall === "back" ? 3 : 4));
      const m = pick % 2 === 0 ? MATS.dado : MATS.dadoAlt;
      wallPanelQuad(b, m, wall, ua + 0.012, ub - 0.012, kickH + 0.004, top - 0.064, WALL_IN + 0.022);
      wallPanelQuad(b, MATS.wallSeam, wall, ub - 0.012, ub + 0.012, kickH, top - 0.06, WALL_IN + 0.014);
    }
  }
}

// --- Estructura de cubierta y segunda crujía al fondo ---------------------------------------
export function buildStructure(b) {
  const frames = [-4.75, -2.35];
  for (const zf of frames) {
    for (const sx of [-1, 1]) {
      const cx = sx * (HX - 0.48);
      // Pilar en H con placa base.
      box(b, MATS.steelBlue, [cx, 2.1, zf], [0.055, 4.2, 0.22], 0.01);
      box(b, MATS.steelBlue, [cx, 2.1, zf - 0.1], [0.17, 4.2, 0.04], 0);
      box(b, MATS.steelBlue, [cx, 2.1, zf + 0.1], [0.17, 4.2, 0.04], 0);
      box(b, MATS.steelDark, [cx, 0.018, zf], [0.36, 0.036, 0.36], 0.012);
      // Cartelas al arranque de la cercha.
      box(b, MATS.steelBlue, [cx - sx * 0.22, 4.13, zf], [0.42, 0.07, 0.07], 0.01);
    }
    // Cercha: cordón superior e inferior con montantes y diagonales.
    box(b, MATS.steelBlue, [0, 4.55, zf], [HX * 2 - 0.86, 0.09, 0.1], 0.012);
    box(b, MATS.steelBlue, [0, 4.22, zf], [HX * 2 - 1.1, 0.075, 0.08], 0.012);
    const xs = [-6.9, -5.3, -3.7, -2.1, -0.7, 0.7, 2.1, 3.7, 5.3, 6.9];
    for (let i = 0; i < xs.length; i++) {
      const x = xs[i];
      beam(b, MATS.steelBlue, [x, 4.26, zf], [x, 4.5, zf], 0.06, 0.06);
      if (i < xs.length - 1) {
        const x2 = xs[i + 1];
        if (i % 2 === 0) beam(b, MATS.steelBlue, [x, 4.26, zf], [x2, 4.5, zf], 0.045, 0.045);
        else beam(b, MATS.steelBlue, [x, 4.5, zf], [x2, 4.26, zf], 0.045, 0.045);
      }
    }
  }
  // Cubierta de chapa nervada solo sobre el fondo (deja libre la vertical del puesto y la vista cenital).
  const zBack = -HZ + 0.02;
  const zDeck = -2.5;
  const yDeck = 4.67;
  for (let i = 0; i < 8; i++) {
    const za = zBack + ((zDeck - zBack) * i) / 8;
    const zb = zBack + ((zDeck - zBack) * (i + 1)) / 8;
    quad(
      b,
      MATS.roofDeck,
      [-HX + 0.02, yDeck, za],
      [HX - 0.02, yDeck, za],
      [HX - 0.02, yDeck, zb],
      [-HX + 0.02, yDeck, zb],
      [0, 3.5, (za + zb) / 2],
    );
    // Nervio de la chapa.
    box(b, MATS.steelDark, [0, yDeck - 0.025, za + 0.02], [HX * 2 - 0.1, 0.05, 0.035], 0);
  }
  // Correas sobre las cerchas.
  for (const cx of [-6.2, -3.1, 0, 3.1, 6.2]) {
    box(b, MATS.steelDark, [cx, yDeck - 0.08, (zBack + zDeck) / 2], [0.075, 0.11, zDeck - zBack - 0.1], 0);
  }
  // Bajante de aguas junto al pilar del fondo izquierdo.
  tube(b, MATS.steelZinc, [
    [-HX + 0.36, 4.55, -4.55],
    [-HX + 0.36, 0.06, -4.55],
  ], 0.055, { segments: 12 });
  for (const yy of [1.1, 2.4, 3.7]) {
    box(b, MATS.steelDark, [-HX + 0.22, yy, -4.55], [0.26, 0.035, 0.16], 0.006);
  }
}

// --- Almacén de taller (orden y residuos; visual ilustrativo, sin datos) --------------------
function addJug(b, x, y, z, r, h, mat, handle = true) {
  rev(b, mat, {
    center: [x, y, z],
    axis: "y",
    segments: 12,
    profile: [
      [0, 0],
      [r * 0.94, 0],
      [r, r * 0.16],
      [r, h * 0.72],
      [r * 0.72, h * 0.86],
      [r * 0.32, h * 0.92],
      [r * 0.32, h * 0.99],
      [0, h],
    ],
  });
  cyl(b, MATS.plasticDark, [x, y + h + 0.012, z], r * 0.36, 0.03, "y", 8);
  if (handle) {
    tube(b, mat, [
      [x + r * 0.75, y + h * 0.72, z],
      [x + r * 1.12, y + h * 0.82, z],
      [x + r * 1.05, y + h * 0.94, z],
      [x + r * 0.45, y + h * 0.9, z],
    ], r * 0.16, { segments: 6 });
  }
}

export function buildStorage(b) {
  const sx = -6.42;
  const sz = -5.56;
  const w = 1.95;
  const d = 0.44;
  // Estantería metálica de 4 baldas.
  for (const ux of [-1, 1]) {
    for (const uz of [-1, 1]) {
      box(b, MATS.shelfSteel, [sx + ux * (w / 2 - 0.025), 0.95, sz + uz * (d / 2 - 0.025)], [0.05, 1.9, 0.05], 0.008);
    }
  }
  const shelfY = [0.24, 0.76, 1.26, 1.76];
  for (const sy of shelfY) {
    box(b, MATS.shelfSteelLight, [sx, sy, sz], [w, 0.035, d], 0);
    // Refuerzo frontal.
    box(b, MATS.shelfSteel, [sx, sy - 0.035, sz + d / 2 - 0.01], [w - 0.08, 0.05, 0.025], 0);
  }
  // Cruces traseros.
  beam(b, MATS.shelfSteel, [sx - w / 2 + 0.05, 0.26, sz - d / 2 + 0.02], [sx + w / 2 - 0.05, 1.7, sz - d / 2 + 0.02], 0.03, 0.02);
  beam(b, MATS.shelfSteel, [sx + w / 2 - 0.05, 0.26, sz - d / 2 + 0.02], [sx - w / 2 + 0.05, 1.7, sz - d / 2 + 0.02], 0.03, 0.02);
  // Bidones/garrafas y cajas (genéricos, sin etiquetas ni texto).
  addJug(b, sx - 0.62, shelfY[1] + 0.02, sz + 0.02, 0.09, 0.28, MATS.plasticBlue, true);
  addJug(b, sx - 0.32, shelfY[1] + 0.02, sz - 0.03, 0.08, 0.25, MATS.plasticYellow, true);

  box(b, MATS.cardboard, [sx + 0.55, shelfY[1] + 0.19, sz], [0.56, 0.34, 0.36], 0);
  box(b, MATS.cardboard, [sx - 0.45, shelfY[2] + 0.15, sz], [0.68, 0.26, 0.34], 0);
  box(b, MATS.cardboard, [sx + 0.42, shelfY[2] + 0.17, sz + 0.01], [0.52, 0.3, 0.34], 0);
  cyl(b, MATS.plasticGrey, [sx + 0.0, shelfY[3] + 0.19, sz], 0.14, 0.34, "y", 16);
  cyl(b, MATS.safetyYellow, [sx + 0.0, shelfY[3] + 0.185, sz], 0.142, 0.06, "y", 16);
  addJug(b, sx - 0.55, shelfY[0] + 0.02, sz + 0.02, 0.085, 0.26, MATS.plasticGrey, true);
  box(b, MATS.plasticDark, [sx + 0.46, shelfY[0] + 0.13, sz], [0.62, 0.22, 0.32], 0.02);
  // Bidón de residuos en el rincón del fondo derecho.
  const dx = 7.18;
  const dz = -5.36;
  const y0 = floorYAt(dx, dz);
  rev(b, MATS.drum, {
    center: [dx, y0, dz],
    axis: "y",
    segments: 16,
    profile: [
      [0, 0],
      [0.285, 0],
      [0.295, 0.03],
      [0.285, 0.06],
      [0.285, 0.3],
      [0.3, 0.32],
      [0.3, 0.35],
      [0.285, 0.37],
      [0.285, 0.6],
      [0.3, 0.62],
      [0.3, 0.65],
      [0.285, 0.67],
      [0.285, 0.84],
      [0.27, 0.88],
      [0.24, 0.885],
      [0.24, 0.9],
      [0, 0.9],
    ],
  });
  cyl(b, MATS.drumBand, [dx, y0 + 0.56, dz], 0.292, 0.11, "y", 16);
  cyl(b, MATS.steelZinc, [dx + 0.14, y0 + 0.905, dz + 0.05], 0.035, 0.025, "y", 12);
  cyl(b, MATS.steelZinc, [dx - 0.17, y0 + 0.905, dz - 0.06], 0.022, 0.025, "y", 10);
}
