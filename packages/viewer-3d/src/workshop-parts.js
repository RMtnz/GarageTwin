// packages/viewer-3d/src/workshop-parts.js
// Materiales (PBR por vértice) y constructores de geometría propia del ENTORNO de taller:
// suelo, marcas, rejilla, ventanas, cartel, luminarias y bandeja de recogida.
// Módulo puro y determinista (sin DOM, sin WebGL, sin reloj ni azar no determinista: la variación
// procedural sale de hash31/valueNoise3 de light-rig.js). No contiene reglas de dominio ni
// datos del vehículo: las cotas son de presentación y no sirven como referencia de taller.
// Licencia: geometría procedural original de GarageTwin (ver WORKSHOP_LICENSE en workshop.js).

import { createBuilder, setMaterial, addBox, addCylinder, addQuad, addTriangle, addLoft } from "./geometry.js";
import {
  addBeam,
  addChamferBox,
  addEllipsoid,
  addRevolve,
  addTube,
  addBolt,
  addWasher,
  addTorus,
  addRoundedRing,
  roundedRectPoints,
} from "./detail.js";
import { SURFACES, hash31, valueNoise3 } from "./light-rig.js";

// --- layout de presentación (m) -------------------------------------------------------------
export const ROOM = Object.freeze({ halfX: 8, halfZ: 6, height: 4.2, dado: 1.2, roofY: 4.2 });
export const POST_Z = 1.55;
export const POST_HEIGHT = 3.3;
export const CART = Object.freeze({ x: -1.75, z: 2.75, top: 0.99 });
export const JACK = Object.freeze({ x: 1.9, z: 2.65 });
export const TRAY = Object.freeze({ x: 1.15, z: 1.35 });
export const DRAIN = Object.freeze({ x0: -1.5, x1: 1.5, z0: 3.0, z1: 3.25, depth: 0.09 });
export const REAR_WHEEL = Object.freeze({ x: -1.265, z: 0.75, radius: 0.315 });

// Ventanas altas de la nave (marcos en taller_paredes, cristal emisivo en taller_ventanas).
// wall: lado de la nave; a..b: coordenada a lo largo de la pared (x en back/right-delante, z en left).
export const WINDOWS = Object.freeze([
  Object.freeze({ wall: "back", a: -6.1, b: -4.3, y0: 3.05, y1: 3.95 }),
  Object.freeze({ wall: "back", a: -3.1, b: -1.3, y0: 3.05, y1: 3.95 }),
  Object.freeze({ wall: "back", a: 0.2, b: 2.0, y0: 3.05, y1: 3.95 }),
  Object.freeze({ wall: "left", a: -4.9, b: -3.1, y0: 3.05, y1: 3.95 }),
  Object.freeze({ wall: "left", a: 2.6, b: 4.4, y0: 3.05, y1: 3.95 }),
  Object.freeze({ wall: "right", a: -4.4, b: -2.6, y0: 3.05, y1: 3.95 }),
]);

// Hueco de la puerta enrollable en la pared del fondo (z = -halfZ).
export const DOOR = Object.freeze({ x0: 2.6, x1: 5.6, height: 2.85 });

// --- materiales PBR (paleta display; el shader aplica pow(c, 2.2) -> lineal) ----------------
// surface: SURFACES.{castAlu:1, plastic:2, rubber:3, brushed:4, painted:5, polished:6, brillo:7}
export const MATS = Object.freeze({
  concrete: { color: [0.37, 0.375, 0.38], metallic: 0, roughness: 0.9, surface: SURFACES.brushed },
  joint: { color: [0.13, 0.135, 0.14], metallic: 0, roughness: 0.94, surface: SURFACES.brushed },
  floorPaintYellow: { color: [0.84, 0.67, 0.14], metallic: 0.02, roughness: 0.62, surface: SURFACES.painted },
  floorPaintYellowWorn: { color: [0.73, 0.59, 0.15], metallic: 0.02, roughness: 0.7, surface: SURFACES.painted },
  floorPaintYellowFaded: { color: [0.62, 0.52, 0.19], metallic: 0.02, roughness: 0.78, surface: SURFACES.painted },
  floorPaintDark: { color: [0.1, 0.105, 0.11], metallic: 0.02, roughness: 0.72, surface: SURFACES.painted },
  drainSteel: { color: [0.42, 0.44, 0.47], metallic: 0.82, roughness: 0.44, surface: SURFACES.brushed },
  drainDark: { color: [0.07, 0.075, 0.08], metallic: 0.35, roughness: 0.72, surface: SURFACES.brushed },
  drainBars: { color: [0.5, 0.52, 0.55], metallic: 0.86, roughness: 0.38, surface: SURFACES.brushed },
  wallPanel: { color: [0.6, 0.62, 0.63], metallic: 0.02, roughness: 0.74, surface: SURFACES.painted },
  wallPanelAlt: { color: [0.56, 0.585, 0.6], metallic: 0.02, roughness: 0.76, surface: SURFACES.painted },
  wallPanelWarm: { color: [0.63, 0.64, 0.63], metallic: 0.02, roughness: 0.74, surface: SURFACES.painted },
  wallSeam: { color: [0.31, 0.33, 0.35], metallic: 0.25, roughness: 0.68, surface: SURFACES.brushed },
  dado: { color: [0.17, 0.25, 0.33], metallic: 0.08, roughness: 0.52, surface: SURFACES.painted },
  dadoAlt: { color: [0.155, 0.23, 0.31], metallic: 0.08, roughness: 0.54, surface: SURFACES.painted },
  dadoRail: { color: [0.1, 0.12, 0.14], metallic: 0.45, roughness: 0.42, surface: SURFACES.painted },
  kick: { color: [0.065, 0.07, 0.075], metallic: 0.1, roughness: 0.82, surface: SURFACES.rubber },
  steelDark: { color: [0.11, 0.12, 0.14], metallic: 0.55, roughness: 0.5, surface: SURFACES.brushed },
  steelBlue: { color: [0.2, 0.27, 0.36], metallic: 0.4, roughness: 0.48, surface: SURFACES.painted },
  steelZinc: { color: [0.58, 0.6, 0.63], metallic: 0.82, roughness: 0.42, surface: SURFACES.brushed },
  steelBright: { color: [0.66, 0.68, 0.72], metallic: 0.92, roughness: 0.26, surface: SURFACES.brushed },
  chrome: { color: [0.88, 0.9, 0.94], metallic: 0.97, roughness: 0.12, surface: SURFACES.polished },
  aluminum: { color: [0.7, 0.72, 0.75], metallic: 0.9, roughness: 0.3, surface: SURFACES.brushed },
  postBlue: { color: [0.12, 0.26, 0.47], metallic: 0.3, roughness: 0.44, surface: SURFACES.painted },
  postBlueDark: { color: [0.09, 0.2, 0.37], metallic: 0.3, roughness: 0.48, surface: SURFACES.painted },
  rubber: { color: [0.06, 0.062, 0.07], metallic: 0.02, roughness: 0.92, surface: SURFACES.rubber },
  rubberGrey: { color: [0.16, 0.165, 0.175], metallic: 0.02, roughness: 0.88, surface: SURFACES.rubber },
  plasticDark: { color: [0.07, 0.075, 0.085], metallic: 0.02, roughness: 0.6, surface: SURFACES.plastic },
  plasticBlue: { color: [0.16, 0.36, 0.62], metallic: 0.02, roughness: 0.5, surface: SURFACES.plastic },
  plasticYellow: { color: [0.78, 0.62, 0.14], metallic: 0.02, roughness: 0.5, surface: SURFACES.plastic },
  plasticGrey: { color: [0.42, 0.44, 0.47], metallic: 0.02, roughness: 0.58, surface: SURFACES.plastic },
  safetyYellow: { color: [0.86, 0.68, 0.14], metallic: 0.05, roughness: 0.52, surface: SURFACES.painted },
  safetyYellowWorn: { color: [0.72, 0.58, 0.16], metallic: 0.08, roughness: 0.62, surface: SURFACES.painted },
  safetyOrange: { color: [0.86, 0.46, 0.08], metallic: 0.02, roughness: 0.82, surface: SURFACES.rubber },
  safetyOrangeDark: { color: [0.62, 0.34, 0.07], metallic: 0.02, roughness: 0.86, surface: SURFACES.rubber },
  paintRed: { color: [0.68, 0.13, 0.12], metallic: 0.18, roughness: 0.46, surface: SURFACES.painted },
  paintRedDark: { color: [0.52, 0.11, 0.11], metallic: 0.18, roughness: 0.5, surface: SURFACES.painted },
  paintWorn: { color: [0.62, 0.6, 0.58], metallic: 0.55, roughness: 0.42, surface: SURFACES.brushed },
  cartRed: { color: [0.64, 0.13, 0.12], metallic: 0.16, roughness: 0.44, surface: SURFACES.painted },
  cartRedDark: { color: [0.48, 0.1, 0.1], metallic: 0.16, roughness: 0.5, surface: SURFACES.painted },
  cartDrawer: { color: [0.15, 0.16, 0.18], metallic: 0.2, roughness: 0.56, surface: SURFACES.painted },
  cartDrawerInset: { color: [0.12, 0.13, 0.15], metallic: 0.25, roughness: 0.52, surface: SURFACES.painted },
  signBlue: { color: [0.1, 0.26, 0.48], metallic: 0.08, roughness: 0.48, surface: SURFACES.painted },
  signBlueLight: { color: [0.15, 0.34, 0.58], metallic: 0.08, roughness: 0.46, surface: SURFACES.painted },
  signYellow: { color: [0.85, 0.68, 0.14], metallic: 0.04, roughness: 0.5, surface: SURFACES.painted },
  signWhite: { color: [0.86, 0.87, 0.85], metallic: 0.02, roughness: 0.5, surface: SURFACES.painted },
  signRed: { color: [0.72, 0.14, 0.12], metallic: 0.04, roughness: 0.5, surface: SURFACES.painted },
  signGreen: { color: [0.1, 0.42, 0.22], metallic: 0.04, roughness: 0.52, surface: SURFACES.painted },
  lampHousing: { color: [0.13, 0.14, 0.16], metallic: 0.5, roughness: 0.44, surface: SURFACES.brushed },
  lampFin: { color: [0.17, 0.18, 0.2], metallic: 0.55, roughness: 0.48, surface: SURFACES.brushed },
  lampGlass: { color: [0.95, 0.94, 0.86], metallic: 0, roughness: 0.35, surface: 0 },
  doorPanel: { color: [0.45, 0.49, 0.53], metallic: 0.25, roughness: 0.46, surface: SURFACES.painted },
  doorPanelAlt: { color: [0.4, 0.44, 0.48], metallic: 0.25, roughness: 0.48, surface: SURFACES.painted },
  doorFrame: { color: [0.17, 0.19, 0.22], metallic: 0.45, roughness: 0.46, surface: SURFACES.painted },
  doorGlass: { color: [0.1, 0.13, 0.16], metallic: 0.3, roughness: 0.15, surface: SURFACES.polished },
  pegboard: { color: [0.26, 0.28, 0.3], metallic: 0.15, roughness: 0.62, surface: SURFACES.painted },
  pegHole: { color: [0.06, 0.065, 0.07], metallic: 0.1, roughness: 0.7, surface: SURFACES.plastic },
  hose: { color: [0.13, 0.13, 0.14], metallic: 0.02, roughness: 0.8, surface: SURFACES.rubber },
  hoseOrange: { color: [0.78, 0.34, 0.08], metallic: 0.02, roughness: 0.72, surface: SURFACES.rubber },
  extinguisher: { color: [0.72, 0.12, 0.1], metallic: 0.2, roughness: 0.4, surface: SURFACES.painted },
  extinguisherLabel: { color: [0.84, 0.82, 0.74], metallic: 0, roughness: 0.6, surface: SURFACES.painted },
  conduit: { color: [0.56, 0.58, 0.61], metallic: 0.78, roughness: 0.44, surface: SURFACES.brushed },
  socketBox: { color: [0.78, 0.79, 0.78], metallic: 0.05, roughness: 0.55, surface: SURFACES.plastic },
  tray: { color: [0.1, 0.11, 0.13], metallic: 0.42, roughness: 0.58, surface: SURFACES.painted },
  trayRim: { color: [0.16, 0.18, 0.21], metallic: 0.55, roughness: 0.46, surface: SURFACES.painted },
  trayOil: { color: [0.2, 0.13, 0.05], metallic: 0, roughness: 0.08, surface: 0 },
  glass: { color: [0.78, 0.85, 0.92], metallic: 0, roughness: 0.3, surface: 0 },
  roofDeck: { color: [0.16, 0.18, 0.21], metallic: 0.35, roughness: 0.58, surface: SURFACES.brushed },
  shelfSteel: { color: [0.34, 0.36, 0.39], metallic: 0.6, roughness: 0.48, surface: SURFACES.brushed },
  shelfSteelLight: { color: [0.5, 0.52, 0.54], metallic: 0.62, roughness: 0.42, surface: SURFACES.brushed },
  cardboard: { color: [0.5, 0.4, 0.28], metallic: 0, roughness: 0.86, surface: SURFACES.plastic },
  drum: { color: [0.14, 0.22, 0.26], metallic: 0.35, roughness: 0.52, surface: SURFACES.painted },
  drumBand: { color: [0.84, 0.67, 0.14], metallic: 0.08, roughness: 0.55, surface: SURFACES.painted },
});

// --- helpers de construcción con material por zona -------------------------------------------
export function use(b, m) {
  setMaterial(b, m);
}
export function box(b, m, center, size, chamfer = 0) {
  setMaterial(b, m);
  if (chamfer > 1e-6) addChamferBox(b, center, size, chamfer);
  else addBox(b, center, size);
}
export function cyl(b, m, center, radius, length, axis = "y", segments = 16) {
  setMaterial(b, m);
  addCylinder(b, center, radius, length, axis, segments);
}
export function rev(b, m, options) {
  setMaterial(b, m);
  addRevolve(b, options);
}
export function tube(b, m, points, radius, options = {}) {
  setMaterial(b, m);
  addTube(b, points, radius, options);
}
export function beam(b, m, from, to, width, thickness, options = {}) {
  setMaterial(b, m);
  addBeam(b, from, to, width, thickness, options);
}
export function quad(b, m, p0, p1, p2, p3, out) {
  setMaterial(b, m);
  addQuad(b, p0, p1, p2, p3, out);
}
export function tri(b, m, a, c, d, out) {
  setMaterial(b, m);
  addTriangle(b, a, c, d, out);
}
export function bolt(b, m, center, axis, options = {}) {
  setMaterial(b, m);
  addBolt(b, center, axis, options);
}
export function torus(b, m, center, axis, R, r, options = {}) {
  setMaterial(b, m);
  addTorus(b, center, axis, R, r, options);
}
export function washer(b, m, center, axis, rIn, rOut, thickness, options = {}) {
  setMaterial(b, m);
  addWasher(b, center, axis, rIn, rOut, thickness, options);
}
export function loft(b, m, rings, options = {}) {
  setMaterial(b, m);
  addLoft(b, rings, options);
}
export function ellipsoid(b, m, center, radii, options = {}) {
  setMaterial(b, m);
  addEllipsoid(b, center, radii, options);
}

function smoothstep(e0, e1, x) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

// Pendiente muy suave del suelo hacia la rejilla (m): solo en la franja próxima al desagüe.
export function floorYAt(x, z) {
  if (z <= 2.55 || z >= 3.3) return 0;
  const tz = smoothstep(2.55, 3.0, z);
  const tx = 1 - smoothstep(1.4, 2.6, Math.abs(x));
  return -0.01 * tz * tx;
}

function addFlatRoundedRect(b, m, cx, cz, y, hx, hz, radius, cornerSegments = 3) {
  const ring = roundedRectPoints(cx, cz, y, hx, hz, radius, cornerSegments);
  setMaterial(b, m);
  const out = [cx, y - 1, cz];
  for (let j = 0; j < ring.length; j++) addTriangle(b, [cx, y, cz], ring[j], ring[(j + 1) % ring.length], out);
}

// --- 1. Suelo: losa de hormigón con juntas de dilatación hundidas, pendiente y manchas --------
export function buildFloor(b) {
  const { halfX, halfZ } = ROOM;
  const SLAB = 2;
  const JOINT = 0.022;
  const NC = 5;
  const dx0 = DRAIN.x0;
  const dx1 = DRAIN.x1;
  const dz0 = DRAIN.z0;
  const dz1 = DRAIN.z1;
  const emitCell = (xa, xb, za, zb) => {
    if (xb - xa < 1e-5 || zb - za < 1e-5) return;
    const p0 = [xa, floorYAt(xa, za), za];
    const p1 = [xb, floorYAt(xb, za), za];
    const p2 = [xb, floorYAt(xb, zb), zb];
    const p3 = [xa, floorYAt(xa, zb), zb];
    const cx = (xa + xb) / 2;
    const cz = (za + zb) / 2;
    addQuad(b, p0, p1, p2, p3, [cx, floorYAt(cx, cz) - 1, cz]);
  };
  setMaterial(b, MATS.concrete);
  for (let ix = 0; ix < 8; ix++) {
    for (let iz = 0; iz < 6; iz++) {
      const sx0 = -halfX + ix * SLAB + JOINT / 2;
      const sx1 = -halfX + (ix + 1) * SLAB - JOINT / 2;
      const sz0 = -halfZ + iz * SLAB + JOINT / 2;
      const sz1 = -halfZ + (iz + 1) * SLAB - JOINT / 2;
      const cw = (sx1 - sx0) / NC;
      const cd = (sz1 - sz0) / NC;
      for (let gx = 0; gx < NC; gx++) {
        for (let gz = 0; gz < NC; gz++) {
          const xa = sx0 + gx * cw;
          const xb = xa + cw;
          const za = sz0 + gz * cd;
          const zb = za + cd;
          if (xb <= dx0 || xa >= dx1 || zb <= dz0 || za >= dz1) {
            emitCell(xa, xb, za, zb);
            continue;
          }
          // Celda recortada por el hueco de la rejilla: hasta cuatro piezas rectangulares.
          if (xa < dx0) emitCell(xa, Math.min(xb, dx0), za, zb);
          if (xb > dx1) emitCell(Math.max(xa, dx1), xb, za, zb);
          const mx0 = Math.max(xa, dx0);
          const mx1 = Math.min(xb, dx1);
          if (za < dz0) emitCell(mx0, mx1, za, Math.min(zb, dz0));
          if (zb > dz1) emitCell(mx0, mx1, Math.max(za, dz1), zb);
        }
      }
    }
  }
  // Juntas de dilatación: ranuras hundidas y oscuras entre losas de 2 m.
  setMaterial(b, MATS.joint);
  for (const jx of [-6, -4, -2, 0, 2, 4, 6]) {
    for (let z = -halfZ; z < halfZ - 1e-6; z += 0.75) {
      const z1 = Math.min(halfZ, z + 0.75);
      if (jx > dx0 && jx < dx1 && z1 > dz0 && z < dz1) continue;
      const xa = jx - JOINT / 2;
      const xb = jx + JOINT / 2;
      const y0 = floorYAt(jx, z) - 0.011;
      const y1 = floorYAt(jx, z1) - 0.011;
      addQuad(b, [xa, y0, z], [xb, y0, z], [xb, y1, z1], [xa, y1, z1], [jx, -2, (z + z1) / 2]);
    }
  }
  for (const jz of [-4, -2, 0, 2, 4]) {
    for (let x = -halfX; x < halfX - 1e-6; x += 1) {
      const x1 = Math.min(halfX, x + 1);
      if (jz > dz0 && jz < dz1 && x1 > dx0 && x < dx1) continue;
      const za = jz - JOINT / 2;
      const zb = jz + JOINT / 2;
      const y0 = floorYAt(x, jz) - 0.011;
      const y1 = floorYAt(x1, jz) - 0.011;
      addQuad(b, [x, y0, za], [x1, y0, za], [x1, y1, zb], [x, y1, zb], [(x + x1) / 2, -2, jz]);
    }
  }
}

function stainField(x, z) {
  const spots = [
    [0.98, 0.12, 0.7, 0.46],
    [1.15, 1.35, 0.46, 0.34],
    [-0.8, -0.08, 0.42, 0.3],
    [2.2, 2.55, 0.38, 0.32],
  ];
  let s = 0;
  for (let i = 0; i < spots.length; i++) {
    const sp = spots[i];
    const nx = (x - sp[0]) / sp[2];
    const nz = (z - sp[1]) / sp[3];
    const d2 = nx * nx + nz * nz;
    if (d2 > 2.9) continue;
    const n = valueNoise3(x * 2.1 + i * 3.7, 0.5, z * 2.1 - i * 1.9);
    const d = Math.sqrt(d2) + (n - 0.5) * 0.6;
    const v = 1 - smoothstep(0.5, 1.0, d);
    if (v > s) s = v;
  }
  return s;
}

// Variación procedural determinista del hormigón (albedo y rugosidad por vértice), manchas de
// aceite/desgaste en la zona de trabajo y sombra de contacto bajo el coche (el coche no flota).
export function bakeFloorGeometry(geometry) {
  const pos = geometry.positions;
  const colors = geometry.colors;
  const mats = geometry.mats;
  if (colors === undefined || mats === undefined) return;
  const count = pos.length / 3;
  for (let v = 0; v < count; v++) {
    const x = pos[v * 3];
    const z = pos[v * 3 + 2];
    const cr = colors[v * 3];
    const cg = colors[v * 3 + 1];
    const cb = colors[v * 3 + 2];
    // Sombra de contacto bajo la carrocería (elipse suave) y bajo cada neumático.
    const dcx = (x - 0.02) / 2.35;
    const dcz = z / 1.1;
    const dc2 = dcx * dcx + dcz * dcz;
    const contact = dc2 >= 1.3 ? 0 : 1 - smoothstep(0.58, 1.14, Math.sqrt(dc2));
    let spot = 0;
    if (contact > 0 || (Math.abs(z) < 1.02)) {
      for (const wx of [-1.285, 1.285]) {
        const sxx = (x - wx) / 0.44;
        const szz = (z - 0.76) / 0.24;
        const d1 = sxx * sxx + szz * szz;
        if (d1 < 1) { const s = 1 - smoothstep(0.3, 1.0, Math.sqrt(d1)); if (s > spot) spot = s; }
        const sz2 = (z + 0.76) / 0.24;
        const d2 = sxx * sxx + sz2 * sz2;
        if (d2 < 1) { const s = 1 - smoothstep(0.3, 1.0, Math.sqrt(d2)); if (s > spot) spot = s; }
      }
    }
    if (cr < 0.2) {
      // Junta oscura: solo se oscurece bajo el coche para que la ranura siga leyéndose.
      const k = 1 - 0.55 * contact - 0.35 * spot;
      colors[v * 3] = cr * k;
      colors[v * 3 + 1] = cg * k;
      colors[v * 3 + 2] = cb * k;
      continue;
    }
    const n1 = valueNoise3(x * 0.33, 0.0, z * 0.33);
    const n2 = valueNoise3(x * 1.15, 7.3, z * 1.15);
    const shade = 0.82 + 0.26 * n1 + 0.11 * (n2 - 0.5);
    const stain = stainField(x, z);
    const k = shade * (1 - 0.62 * contact - 0.5 * spot) * (1 - 0.4 * stain);
    colors[v * 3] = cr * k * (1 + 0.14 * stain);
    colors[v * 3 + 1] = cg * k * (1 - 0.02 * stain);
    colors[v * 3 + 2] = cb * k * (1 - 0.3 * stain);
    const rough = mats[v * 4 + 1] + (n2 - 0.5) * 0.14 - 0.5 * stain;
    mats[v * 4 + 1] = rough < 0.2 ? 0.2 : rough > 0.98 ? 0.98 : rough;
  }
}

// --- 2. Marcas del puesto: líneas pintadas con desgaste y rayado de seguridad ---------------
function clipPolyToRect(poly, x0, x1, z0, z1) {
  let out = poly;
  const clip = (pts, inside, intersect) => {
    const res = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const c = pts[(i + 1) % pts.length];
      const ia = inside(a);
      const ic = inside(c);
      if (ia) res.push(a);
      if (ia !== ic) res.push(intersect(a, c));
    }
    return res;
  };
  const ix = (a, c, x) => [x, a[1] + ((c[1] - a[1]) * (x - a[0])) / (c[0] - a[0])];
  const iz = (a, c, z) => [a[0] + ((c[0] - a[0]) * (z - a[1])) / (c[1] - a[1]), z];
  out = clip(out, (p) => p[0] >= x0, (a, c) => ix(a, c, x0));
  out = clip(out, (p) => p[0] <= x1, (a, c) => ix(a, c, x1));
  out = clip(out, (p) => p[1] >= z0, (a, c) => iz(a, c, z0));
  out = clip(out, (p) => p[1] <= z1, (a, c) => iz(a, c, z1));
  return out;
}

function addFlatPoly(b, m, poly, y, up = true) {
  if (poly.length < 3) return;
  setMaterial(b, m);
  const out = up ? [poly[0][0], y - 1, poly[0][1]] : [poly[0][0], y + 1, poly[0][1]];
  for (let i = 1; i < poly.length - 1; i++) {
    addTriangle(b, [poly[0][0], y, poly[0][1]], [poly[i][0], y, poly[i][1]], [poly[i + 1][0], y, poly[i + 1][1]], out);
  }
}

export function buildMarkings(b) {
  const y = 0.0045;
  const halfX = 3.2;
  const halfZ = 2.2;
  const line = 0.1;
  const variants = [MATS.floorPaintYellow, MATS.floorPaintYellowWorn, MATS.floorPaintYellowFaded];
  const strip = (x0, z0, x1, z1, alongX) => {
    const len = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
    const parts = Math.max(1, Math.round(len / 0.4));
    for (let i = 0; i < parts; i++) {
      const t0 = i / parts;
      const t1 = (i + 1) / parts;
      const px0 = alongX ? x0 + (x1 - x0) * t0 : x0;
      const px1 = alongX ? x0 + (x1 - x0) * t1 : x1;
      const pz0 = alongX ? z0 : z0 + (z1 - z0) * t0;
      const pz1 = alongX ? z1 : z0 + (z1 - z0) * t1;
      const pick = hash31(px0 * 3.1, 1.7, pz0 * 2.3);
      const m = pick < 0.56 ? variants[0] : pick < 0.86 ? variants[1] : variants[2];
      quad(b, m, [px0, y, pz0], [px1, y, pz0], [px1, y, pz1], [px0, y, pz1], [(px0 + px1) / 2, -1, (pz0 + pz1) / 2]);
    }
  };
  strip(-halfX, -halfZ, halfX, -halfZ + line, true);
  strip(-halfX, halfZ - line, halfX, halfZ, true);
  strip(-halfX, -halfZ + line, -halfX + line, halfZ - line, false);
  strip(halfX - line, -halfZ + line, halfX, halfZ - line, false);
  // Zona de rayado de seguridad delante de la rejilla (franjas diagonales amarillo/negro).
  const hx0 = -1.7;
  const hx1 = 1.7;
  const hz0 = 3.42;
  const hz1 = 3.84;
  const py = 0.004;
  quad(b, MATS.floorPaintYellow, [hx0, py, hz0], [hx1, py, hz0], [hx1, py, hz1], [hx0, py, hz1], [0, -1, 3.6]);
  const step = 0.24;
  const w = 0.115;
  for (let c = hx0 - hz1; c < hx1 - hz0; c += step) {
    const poly = [
      [c + hz0, hz0],
      [c + w + hz0, hz0],
      [c + w + hz1, hz1],
      [c + hz1, hz1],
    ];
    const clipped = clipPolyToRect(poly, hx0, hx1, hz0, hz1);
    addFlatPoly(b, MATS.floorPaintDark, clipped, py + 0.0004);
  }
  // Pequeñas marcas de esquina interiores (sin texto).
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * (halfX - line - 0.24);
      const cz = sz * (halfZ - line - 0.24);
      quad(b, MATS.floorPaintYellowWorn, [cx - 0.1, y, cz - 0.025], [cx + 0.1, y, cz - 0.025], [cx + 0.1, y, cz + 0.025], [cx - 0.1, y, cz + 0.025], [cx, -1, cz]);
    }
  }
}

// --- 3. Rejilla de desagüe: marco de acero, cubeta hundida y barras -------------------------
export function buildDrain(b) {
  const { x0, x1, z0, z1, depth } = DRAIN;
  const frameW = 0.05;
  const topY = 0.004;
  const bottomY = -depth;
  // Marco perimetral (pletina de acero con chaflán).
  box(b, MATS.drainSteel, [0, topY - 0.016, z0 + frameW / 2], [x1 - x0 + frameW * 2, 0.036, frameW], 0.008);
  box(b, MATS.drainSteel, [0, topY - 0.016, z1 - frameW / 2], [x1 - x0 + frameW * 2, 0.036, frameW], 0.008);
  box(b, MATS.drainSteel, [x0 + frameW / 2, topY - 0.016, (z0 + z1) / 2], [frameW, 0.036, z1 - z0 - frameW * 2], 0.008);
  box(b, MATS.drainSteel, [x1 - frameW / 2, topY - 0.016, (z0 + z1) / 2], [frameW, 0.036, z1 - z0 - frameW * 2], 0.008);
  // Paredes interiores de la cubeta y fondo.
  const ix0 = x0 + frameW;
  const ix1 = x1 - frameW;
  const iz0 = z0 + frameW;
  const iz1 = z1 - frameW;
  const wallH = topY - 0.006 - bottomY;
  const wy = bottomY + wallH / 2;
  box(b, MATS.drainDark, [0, wy, iz0 + 0.012], [ix1 - ix0, wallH, 0.024], 0);
  box(b, MATS.drainDark, [0, wy, iz1 - 0.012], [ix1 - ix0, wallH, 0.024], 0);
  box(b, MATS.drainDark, [ix0 + 0.012, wy, (iz0 + iz1) / 2], [0.024, wallH, iz1 - iz0], 0);
  box(b, MATS.drainDark, [ix1 - 0.012, wy, (iz0 + iz1) / 2], [0.024, wallH, iz1 - iz0], 0);
  quad(b, MATS.drainDark, [ix0, bottomY, iz0], [ix1, bottomY, iz0], [ix1, bottomY, iz1], [ix0, bottomY, iz1], [0, bottomY - 1, (iz0 + iz1) / 2]);
  // Sedimento y brillo de aceite en el fondo.
  quad(b, MATS.trayOil, [ix0 + 0.05, bottomY + 0.002, iz0 + 0.035], [ix1 - 0.05, bottomY + 0.002, iz0 + 0.035], [ix1 - 0.05, bottomY + 0.002, iz1 - 0.035], [ix0 + 0.05, bottomY + 0.002, iz1 - 0.035], [0, bottomY - 1, (iz0 + iz1) / 2]);
  // Tornillos de fijación del marco en las cuatro esquinas.
  for (const sx of [x0 + 0.027, x1 - 0.027]) {
    for (const sz of [z0 + 0.027, z1 - 0.027]) {
      bolt(b, MATS.steelDark, [sx + (sx < 0 ? -frameW * 0.35 : frameW * 0.35), topY + 0.002, sz], "y", { radius: 0.009, height: 0.007, washerRadius: 0.015, washerHeight: 0.003, washerSegments: 10 });
    }
  }
}

export function buildDrainBars(b) {
  const { x0, x1, z0, z1 } = DRAIN;
  const barZ = (z0 + z1) / 2;
  const len = z1 - z0 - 0.13;
  setMaterial(b, MATS.drainBars);
  for (let x = x0 + 0.105; x <= x1 - 0.1; x += 0.13) {
    addChamferBox(b, [x, -0.002, barZ], [0.045, 0.014, len], 0.004);
  }
  // Travesaños de refuerzo bajo las barras.
  box(b, MATS.drainDark, [0, -0.022, barZ - 0.055], [x1 - x0 - 0.16, 0.014, 0.024], 0);
  box(b, MATS.drainDark, [0, -0.022, barZ + 0.055], [x1 - x0 - 0.16, 0.014, 0.024], 0);
}

// --- 4. Ventanas altas: cristal emisivo suave (los marcos van en taller_paredes) ------------
export function buildWindows(b) {
  setMaterial(b, MATS.glass);
  for (const w of WINDOWS) {
    const ya = w.y0 + 0.05;
    const yb = w.y1 - 0.05;
    const mid = (w.a + w.b) / 2;
    const gap = 0.035;
    const panes = [
      [w.a + 0.05, mid - gap],
      [mid + gap, w.b - 0.05],
    ];
    for (const [a, c] of panes) {
      if (c - a < 0.05) continue;
      if (w.wall === "back") {
        const z = -ROOM.halfZ + 0.035;
        addQuad(b, [a, ya, z], [c, ya, z], [c, yb, z], [a, yb, z], [mid, (ya + yb) / 2, -ROOM.halfZ - 2]);
      } else if (w.wall === "left") {
        const x = -ROOM.halfX + 0.035;
        addQuad(b, [x, ya, a], [x, ya, c], [x, yb, c], [x, yb, a], [-ROOM.halfX - 2, (ya + yb) / 2, mid]);
      } else {
        const x = ROOM.halfX - 0.035;
        addQuad(b, [x, ya, a], [x, ya, c], [x, yb, c], [x, yb, a], [ROOM.halfX + 2, (ya + yb) / 2, mid]);
      }
    }
  }
}

// --- 5. Cartel de zona: marco con relieve y bisel, panel pintado con franja y pictograma -----
export function buildSign(b) {
  const x = -ROOM.halfX + 0.05;
  // Marco con relieve (cuatro barras achaflanadas).
  box(b, MATS.steelBlue, [x - 0.015, 3.03, 0], [0.11, 0.09, 2.34], 0.012);
  box(b, MATS.steelBlue, [x - 0.015, 2.27, 0], [0.11, 0.09, 2.34], 0.012);
  box(b, MATS.steelBlue, [x - 0.015, 2.65, -1.105], [0.11, 0.85, 0.09], 0.012);
  box(b, MATS.steelBlue, [x - 0.015, 2.65, 1.105], [0.11, 0.85, 0.09], 0.012);
  // Panel pintado con bisel.
  box(b, MATS.signBlue, [x, 2.65, 0], [0.05, 0.64, 2.06], 0.012);
  box(b, MATS.signBlueLight, [x + 0.03, 2.69, 0], [0.014, 0.5, 1.9], 0.005);
  // Pictograma genérico (propio, sin texto): coche sobre elevador de dos columnas.
  const px = x + 0.042;
  const pz = -0.12;
  for (const side of [-1, 1]) {
    box(b, MATS.signWhite, [px, 2.68, pz + side * 0.44], [0.012, 0.3, 0.05], 0.004);
    box(b, MATS.signWhite, [px, 2.535, pz + side * 0.44], [0.016, 0.035, 0.12], 0.004);
    box(b, MATS.signYellow, [px + 0.004, 2.625, pz + side * 0.3], [0.012, 0.032, 0.22], 0.004);
  }
  box(b, MATS.signWhite, [px + 0.008, 2.74, pz], [0.014, 0.1, 0.58], 0.03);
  box(b, MATS.signWhite, [px + 0.008, 2.805, pz], [0.014, 0.06, 0.32], 0.025);
  for (const dz of [-0.19, 0.19]) {
    cyl(b, MATS.plasticDark, [px + 0.012, 2.695, pz + dz], 0.05, 0.016, "x", 18);
    washer(b, MATS.signWhite, [px + 0.02, 2.695, pz + dz], "x", 0.024, 0.04, 0.006, { segments: 16 });
  }
}

export function buildSignStripe(b) {
  const x = -ROOM.halfX + 0.085;
  box(b, MATS.signYellow, [x, 2.4, 0], [0.016, 0.1, 1.92], 0.004);
  // Pequeños tornillos del panel en las esquinas.
  for (const sz of [-0.93, 0.93]) {
    washer(b, MATS.steelZinc, [x + 0.009, 2.4, sz], "x", 0.008, 0.018, 0.005, { segments: 10 });
  }
}

// --- 6. Luminarias: carcasa con aletas, tirantes y rejilla; difusor emisivo aparte ----------
export function buildLamps(b) {
  for (const z of [-2.8, 2.8]) {
    box(b, MATS.lampHousing, [0, 3.94, z], [2.4, 0.09, 0.3], 0.025);
    for (const sx of [-1, 1]) box(b, MATS.lampFin, [sx * 1.2, 3.93, z], [0.055, 0.13, 0.33], 0.012);
    for (let i = 0; i < 11; i++) {
      const fx = -1.05 + i * 0.21;
      box(b, MATS.lampFin, [fx, 4.015, z], [0.028, 0.06, 0.26], 0);
    }
    // Tirantes roscados con tuerca y placa de anclaje al techo.
    for (const sx of [-0.85, 0.85]) {
      cyl(b, MATS.steelZinc, [sx, 4.125, z], 0.008, 0.17, "y", 8);
      cyl(b, MATS.steelDark, [sx, 4.035, z], 0.017, 0.02, "y", 6);
      box(b, MATS.steelDark, [sx, 4.19, z], [0.11, 0.02, 0.08], 0.004);
    }
    // Rejilla/parrilla de protección bajo la carcasa.
    box(b, MATS.lampFin, [0, 3.885, z - 0.13], [2.3, 0.024, 0.018], 0);
    box(b, MATS.lampFin, [0, 3.885, z + 0.13], [2.3, 0.024, 0.018], 0);
    box(b, MATS.lampFin, [-1.15, 3.885, z], [0.018, 0.024, 0.26], 0);
    box(b, MATS.lampFin, [1.15, 3.885, z], [0.018, 0.024, 0.26], 0);
    for (const dz of [-0.065, 0, 0.065]) box(b, MATS.lampFin, [0, 3.884, z + dz], [2.2, 0.014, 0.012], 0);
    for (let i = 0; i < 9; i++) {
      box(b, MATS.lampFin, [-1.0 + i * 0.25, 3.887, z], [0.012, 0.012, 0.24], 0);
    }
  }
}

export function buildLampDiffuser(b) {
  for (const z of [-2.8, 2.8]) {
    box(b, MATS.lampGlass, [0, 3.905, z], [2.22, 0.018, 0.22], 0.006);
  }
}

// --- 7. Bandeja de recogida de aceite con borde enrollado, asa y pico -----------------------
export function buildTray(b) {
  const cx = TRAY.x;
  const cz = TRAY.z;
  const rr = (y, hx, hz, r) => roundedRectPoints(cx, cz, y, hx, hz, r, 3);
  const rings = [
    rr(0.006, 0.228, 0.162, 0.05),
    rr(0.03, 0.258, 0.186, 0.058),
    rr(0.088, 0.266, 0.192, 0.06),
    rr(0.1, 0.279, 0.205, 0.066),
    rr(0.108, 0.276, 0.202, 0.064),
    rr(0.1, 0.258, 0.186, 0.058),
    rr(0.03, 0.244, 0.172, 0.054),
    rr(0.022, 0.224, 0.154, 0.05),
  ];
  loft(b, MATS.tray, rings, { capStart: true, capEnd: true });
  // Borde superior reforzado.
  setMaterial(b, MATS.trayRim);
  addRoundedRing(b, [cx, 0.104, cz], "y", 0.236, 0.008, 0.008, { segments: 28, tubeSegments: 8 });
  // Pico vertedor en la esquina +x/+z.
  beam(b, MATS.trayRim, [cx + 0.2, 0.104, cz + 0.155], [cx + 0.33, 0.118, cz + 0.25], 0.1, 0.022);
  beam(b, MATS.tray, [cx + 0.235, 0.112, cz + 0.178], [cx + 0.31, 0.122, cz + 0.238], 0.064, 0.01);
  // Asa tubular en el lado opuesto con funda de goma.
  const hx = cx - 0.255;
  tube(b, MATS.steelZinc, [
    [hx, 0.072, cz - 0.085],
    [hx - 0.065, 0.09, cz - 0.075],
    [hx - 0.085, 0.095, cz],
    [hx - 0.065, 0.09, cz + 0.075],
    [hx, 0.072, cz + 0.085],
  ], 0.011, { segments: 10, capStart: false, capEnd: false });
  tube(b, MATS.rubber, [
    [hx - 0.078, 0.0936, cz - 0.045],
    [hx - 0.085, 0.095, cz],
    [hx - 0.078, 0.0936, cz + 0.045],
  ], 0.015, { segments: 10, radii: [0.014, 0.016, 0.014] });
  // Refuerzos laterales del casco.
  for (const sz of [-1, 1]) {
    box(b, MATS.trayRim, [cx, 0.06, cz + sz * 0.205], [0.28, 0.012, 0.018], 0.004);
  }
}

export function buildTrayOil(b) {
  addFlatRoundedRect(b, MATS.trayOil, TRAY.x, TRAY.z, 0.055, 0.235, 0.165, 0.05, 3);
}
