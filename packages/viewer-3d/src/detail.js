// packages/viewer-3d/src/detail.js
// Primitivas de detalle alto para la geometría procedural propia del vano motor (GT-136):
// revolución de perfiles (lathe), cajas con chaflán, tubos por polilínea, tornillos, arandelas,
// roscas y anillos. Lógica pura y determinista, sin DOM ni WebGL, sin dependencias externas.
// Cada triángulo sale con su normal de cara (el renderizador propio usa sombreado plano).

import { addBox, addQuad, addTriangle } from "./geometry.js";
import { cross3, dot3, normalize3, sub3, add3, scale3 } from "./math3d.js";

function pushOriented(builder, a, b, c, out) {
  const n = cross3(sub3(b, a), sub3(c, a));
  if (dot3(n, n) < 1e-18) return;
  if (dot3(n, out) < 0) addTriangle(builder, a, c, b);
  else addTriangle(builder, a, b, c);
}

// Triángulo orientado hacia la dirección `out` (vector de referencia, no hace falta normalizar).
export function addOrientedTriangle(builder, a, b, c, out) {
  pushOriented(builder, a, b, c, out);
}

// Cuadrilátero (dos triángulos) orientado hacia `out`.
export function addOrientedQuad(builder, p0, p1, p2, p3, out) {
  pushOriented(builder, p0, p1, p2, out);
  pushOriented(builder, p0, p2, p3, out);
}

const AXES = Object.freeze(["x", "y", "z"]);

// Punto de un perfil revolucionado: r es el radio y h la coordenada sobre el eje (relativa a center).
function revolveAt(center, axis, r, h, theta) {
  const u = r * Math.cos(theta);
  const w = r * Math.sin(theta);
  if (axis === "y") return [center[0] + u, center[1] + h, center[2] + w];
  if (axis === "x") return [center[0] + h, center[1] + u, center[2] + w];
  return [center[0] + u, center[1] + w, center[2] + h];
}

// Revolución de un perfil [r, h] alrededor de un eje que pasa por `center`.
// El perfil se recorre con el sólido a la izquierda en el plano (r, h): de abajo arriba por la
// pared exterior, hacia dentro por la tapa, etc. La normal exterior de cada banda es (dh, -dr).
//  - segments: divisiones alrededor del eje (24-32 para piezas grandes, 6 para hexágonos).
//  - radial(theta, i): multiplicador opcional del radio (estrías, acanalados, ranuras).
//  - closed: el perfil es un bucle cerrado (anillos, toros, arandelas).
//  - theta0: giro inicial (para hexágonos y estrías).
export function addRevolve(builder, options) {
  const center = options.center;
  const axis = AXES.includes(options.axis) ? options.axis : "y";
  const profile = options.profile;
  if (!Array.isArray(profile) || profile.length < 2) return;
  const segments = Math.max(3, Math.floor(options.segments ?? 24));
  const theta0 = typeof options.theta0 === "number" && Number.isFinite(options.theta0) ? options.theta0 : 0;
  const radial = typeof options.radial === "function" ? options.radial : null;
  const closed = options.closed === true;
  const axial = axis === "y" ? [0, 1, 0] : axis === "x" ? [1, 0, 0] : [0, 0, 1];
  const radialVec = (theta) => {
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    if (axis === "y") return [c, 0, s];
    if (axis === "x") return [0, c, s];
    return [c, s, 0];
  };
  const radiusAt = (i, theta) => {
    const base = profile[i][0];
    if (base <= 0 || radial === null) return base;
    return base * radial(theta, i);
  };
  const bands = closed ? profile.length : profile.length - 1;
  for (let i = 0; i < bands; i++) {
    const i2 = (i + 1) % profile.length;
    const r0 = profile[i][0];
    const r1 = profile[i2][0];
    const h0 = profile[i][1];
    const h1 = profile[i2][1];
    if (r0 <= 1e-9 && r1 <= 1e-9) continue;
    const dh = h1 - h0;
    const dr = r1 - r0;
    const len = Math.hypot(dh, dr);
    if (len < 1e-12) continue;
    const nr = dh / len;
    const na = -dr / len;
    for (let j = 0; j < segments; j++) {
      const thA = theta0 + (j / segments) * Math.PI * 2;
      const thB = theta0 + ((j + 1) / segments) * Math.PI * 2;
      const thMid = (thA + thB) / 2;
      const rd = radialVec(thMid);
      const out = [rd[0] * nr + axial[0] * na, rd[1] * nr + axial[1] * na, rd[2] * nr + axial[2] * na];
      if (r0 <= 1e-9) {
        const apex = revolveAt(center, axis, 0, h0, thA);
        const pa = revolveAt(center, axis, radiusAt(i2, thA), h1, thA);
        const pb = revolveAt(center, axis, radiusAt(i2, thB), h1, thB);
        pushOriented(builder, apex, pa, pb, out);
        continue;
      }
      if (r1 <= 1e-9) {
        const apex = revolveAt(center, axis, 0, h1, thA);
        const pa = revolveAt(center, axis, radiusAt(i, thA), h0, thA);
        const pb = revolveAt(center, axis, radiusAt(i, thB), h0, thB);
        pushOriented(builder, pa, pb, apex, out);
        continue;
      }
      const a0 = revolveAt(center, axis, radiusAt(i, thA), h0, thA);
      const b0 = revolveAt(center, axis, radiusAt(i, thB), h0, thB);
      const a1 = revolveAt(center, axis, radiusAt(i2, thA), h1, thA);
      const b1 = revolveAt(center, axis, radiusAt(i2, thB), h1, thB);
      pushOriented(builder, a0, b0, b1, out);
      pushOriented(builder, a0, b1, a1, out);
    }
  }
}

// Arandela o anillo de sección rectangular con chaflán exterior (rIn, rOut, espesor).
export function addWasher(builder, center, axis, rIn, rOut, thickness, options = {}) {
  const segments = Math.max(8, Math.floor(options.segments ?? 24));
  const bevel = Math.min(options.bevel ?? thickness * 0.25, thickness * 0.45, (rOut - rIn) * 0.3);
  const h0 = 0;
  const h1 = thickness;
  const profile = bevel > 1e-6
    ? [
        [rIn, h0],
        [rOut - bevel, h0],
        [rOut, h0 + bevel],
        [rOut, h1 - bevel],
        [rOut - bevel, h1],
        [rIn, h1],
      ]
    : [
        [rIn, h0],
        [rOut, h0],
        [rOut, h1],
        [rIn, h1],
      ];
  addRevolve(builder, { center, axis, profile, closed: true, segments, theta0: options.theta0 ?? 0 });
}

// Toro (junta tórica): sección circular de radio r alrededor de un anillo de radio R.
export function addTorus(builder, center, axis, R, r, options = {}) {
  const segments = Math.max(8, Math.floor(options.segments ?? 24));
  const tubeSegments = Math.max(5, Math.floor(options.tubeSegments ?? 8));
  const profile = [];
  for (let k = 0; k < tubeSegments; k++) {
    const a = (k / tubeSegments) * Math.PI * 2;
    profile.push([R + r * Math.cos(a), r * Math.sin(a)]);
  }
  addRevolve(builder, { center, axis, profile, closed: true, segments });
}

// Esfera o elipsoide de revolución (extremo redondeado, cabeza de rótula, etc.).
export function addEllipsoid(builder, center, radii, options = {}) {
  const segments = Math.max(8, Math.floor(options.segments ?? 18));
  const rings = Math.max(4, Math.floor(options.rings ?? 8));
  const axis = AXES.includes(options.axis) ? options.axis : "y";
  const rx = radii[0];
  const ry = radii[1];
  const profile = [];
  for (let k = 0; k <= rings; k++) {
    const phi = -Math.PI / 2 + (k / rings) * Math.PI;
    const r = k === 0 || k === rings ? 0 : Math.abs(rx * Math.cos(phi));
    profile.push([r, ry * Math.sin(phi)]);
  }
  addRevolve(builder, { center, axis, profile, segments });
}

// Caja con todas las aristas achaflanadas (26 caras: 6 principales, 12 chaflanes y 8 esquinas).
export function addChamferBox(builder, center, size, chamfer = 0.008) {
  const c = Math.min(Math.max(0, chamfer), Math.min(size[0], size[1], size[2]) * 0.45);
  if (c <= 1e-6) {
    addBox(builder, center, size);
    return;
  }
  const hx = size[0] / 2;
  const hy = size[1] / 2;
  const hz = size[2] / 2;
  const P = (dx, dy, dz) => [center[0] + dx, center[1] + dy, center[2] + dz];
  const vx = (sx, sy, sz) => P(sx * hx, sy * (hy - c), sz * (hz - c));
  const vy = (sx, sy, sz) => P(sx * (hx - c), sy * hy, sz * (hz - c));
  const vz = (sx, sy, sz) => P(sx * (hx - c), sy * (hy - c), sz * hz);
  for (const sx of [-1, 1]) {
    addOrientedQuad(builder, vx(sx, -1, -1), vx(sx, -1, 1), vx(sx, 1, 1), vx(sx, 1, -1), [sx, 0, 0]);
  }
  for (const sy of [-1, 1]) {
    addOrientedQuad(builder, vy(-1, sy, -1), vy(-1, sy, 1), vy(1, sy, 1), vy(1, sy, -1), [0, sy, 0]);
  }
  for (const sz of [-1, 1]) {
    addOrientedQuad(builder, vz(-1, -1, sz), vz(1, -1, sz), vz(1, 1, sz), vz(-1, 1, sz), [0, 0, sz]);
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    addOrientedQuad(builder, vx(sx, sy, -1), vx(sx, sy, 1), vy(sx, sy, 1), vy(sx, sy, -1), [sx, sy, 0]);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addOrientedQuad(builder, vx(sx, -1, sz), vx(sx, 1, sz), vz(sx, 1, sz), vz(sx, -1, sz), [sx, 0, sz]);
  }
  for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    addOrientedQuad(builder, vy(-1, sy, sz), vy(1, sy, sz), vz(1, sy, sz), vz(-1, sy, sz), [0, sy, sz]);
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    addOrientedTriangle(builder, vx(sx, sy, sz), vy(sx, sy, sz), vz(sx, sy, sz), [sx, sy, sz]);
  }
}

// Tubo por una polilínea de puntos (manguitos, colectores, asas) con tapas opcionales.
export function addTube(builder, points, radius, options = {}) {
  if (!Array.isArray(points) || points.length < 2) return;
  const segments = Math.max(5, Math.floor(options.segments ?? 10));
  const capStart = options.capStart !== false;
  const capEnd = options.capEnd !== false;
  const radii = Array.isArray(options.radii) ? options.radii : null;
  const frames = [];
  let side = null;
  for (let i = 0; i < points.length; i++) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    const dir = sub3(next, prev);
    const len = Math.hypot(dir[0], dir[1], dir[2]);
    const tangent = len < 1e-9 ? [0, 1, 0] : scale3(dir, 1 / len);
    if (side === null) {
      const ref = Math.abs(tangent[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      side = normalize3(cross3(tangent, ref));
    } else {
      const projected = sub3(side, scale3(tangent, dot3(side, tangent)));
      const plen = Math.hypot(projected[0], projected[1], projected[2]);
      side = plen < 1e-6 ? normalize3(cross3(tangent, Math.abs(tangent[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])) : scale3(projected, 1 / plen);
    }
    const up = normalize3(cross3(tangent, side));
    frames.push({ tangent, side, up });
  }
  const rings = [];
  for (let i = 0; i < points.length; i++) {
    const r = radii !== null && typeof radii[i] === "number" ? radii[i] : radius;
    const p = points[i];
    const f = frames[i];
    const ring = [];
    for (let j = 0; j < segments; j++) {
      const a = (j / segments) * Math.PI * 2;
      const c = Math.cos(a) * r;
      const s = Math.sin(a) * r;
      ring.push([
        p[0] + f.side[0] * c + f.up[0] * s,
        p[1] + f.side[1] * c + f.up[1] * s,
        p[2] + f.side[2] * c + f.up[2] * s,
      ]);
    }
    rings.push(ring);
  }
  for (let i = 0; i < points.length - 1; i++) {
    const mid = scale3(add3(points[i], points[i + 1]), 0.5);
    for (let j = 0; j < segments; j++) {
      const k = (j + 1) % segments;
      addQuad(builder, rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j], mid);
    }
  }
  if (capStart) {
    for (let j = 0; j < segments; j++) {
      const k = (j + 1) % segments;
      addTriangle(builder, points[0], rings[0][k], rings[0][j], points[1]);
    }
  }
  if (capEnd) {
    const last = points.length - 1;
    for (let j = 0; j < segments; j++) {
      const k = (j + 1) % segments;
      addTriangle(builder, points[last], rings[last][j], rings[last][k], points[last - 1]);
    }
  }
}

// Viga de sección rectangular entre dos puntos (llaves, barras, asas).
export function addBeam(builder, from, to, width, thickness, options = {}) {
  const axis = sub3(to, from);
  const length = Math.hypot(axis[0], axis[1], axis[2]);
  if (length < 1e-9) return;
  const u = scale3(axis, 1 / length);
  let side = cross3(options.up ?? [0, 1, 0], u);
  let sl = Math.hypot(side[0], side[1], side[2]);
  if (sl < 1e-6) {
    side = cross3([0, 0, 1], u);
    sl = Math.hypot(side[0], side[1], side[2]);
  }
  side = scale3(side, 1 / sl);
  const up = normalize3(cross3(u, side));
  const hw = scale3(side, width / 2);
  const hh = scale3(up, thickness / 2);
  const corner = (base, sx, sy) => [
    base[0] + hw[0] * sx + hh[0] * sy,
    base[1] + hw[1] * sx + hh[1] * sy,
    base[2] + hw[2] * sx + hh[2] * sy,
  ];
  const a = [corner(from, -1, -1), corner(from, 1, -1), corner(from, 1, 1), corner(from, -1, 1)];
  const b = [corner(to, -1, -1), corner(to, 1, -1), corner(to, 1, 1), corner(to, -1, 1)];
  const mid = scale3(add3(from, to), 0.5);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    addQuad(builder, a[i], a[j], b[j], b[i], mid);
  }
  addQuad(builder, a[0], a[1], a[2], a[3], mid);
  addQuad(builder, b[0], b[1], b[2], b[3], mid);
}

// Tornillo o perno: cabeza hexagonal con chaflán y, opcionalmente, arandela integrada y espárrago.
export function addBolt(builder, center, axis, options = {}) {
  const r = options.radius ?? 0.01;
  const h = options.height ?? 0.012;
  const chamfer = options.chamfer ?? Math.min(r * 0.24, h * 0.3);
  const washerR = options.washerRadius ?? 0;
  const washerH = options.washerHeight ?? 0;
  const theta0 = options.theta0 ?? 0;
  if (washerR > 0 && washerH > 0) {
    addRevolve(builder, {
      center,
      axis,
      segments: options.washerSegments ?? 14,
      profile: [[0, 0], [washerR, 0], [washerR, washerH], [washerR - Math.min(washerH * 0.4, 0.002), washerH], [0, washerH]],
    });
  }
  const y0 = washerR > 0 && washerH > 0 ? washerH : 0;
  addRevolve(builder, {
    center,
    axis,
    segments: 6,
    theta0,
    profile: [
      [0, y0],
      [r * 0.86, y0],
      [r, y0 + chamfer],
      [r, y0 + h - chamfer],
      [r * 0.86, y0 + h],
      [0, y0 + h],
    ],
  });
  if (typeof options.stud === "number" && options.stud > 0) {
    const studSegments = Math.max(6, Math.floor(options.studSegments ?? 14));
    addThreadedRod(builder, center, axis, y0 + h, y0 + h + options.stud, r * 0.5, r * 0.62, (options.pitch ?? r * 0.34), studSegments);
  }
}

// Varilla roscada o espárrago: perfil de dientes en sierra a lo largo de h0..h1.
export function addThreadedRod(builder, center, axis, h0, h1, rRoot, rCrest, pitch, segments = 20) {
  const span = h1 - h0;
  if (span <= 1e-6) return;
  const p = Math.max(1e-4, pitch);
  const ridges = Math.max(1, Math.round(span / p));
  const step = span / ridges;
  const profile = [[0, h0], [rRoot * 0.9, h0], [rRoot, h0 + step * 0.12]];
  for (let k = 0; k < ridges; k++) {
    const base = h0 + k * step;
    profile.push([rCrest, base + step * 0.28]);
    profile.push([rCrest, base + step * 0.48]);
    profile.push([rRoot, base + step * 0.72]);
    if (k < ridges - 1) profile.push([rRoot, base + step * 0.9]);
  }
  profile.push([rRoot * 0.9, h1]);
  profile.push([0, h1]);
  addRevolve(builder, { center, axis, profile, segments });
}

// Anillo de sección circular con radio variable por ángulo (manguito, abrazadera, fuelle).
export function addGroovedCollar(builder, center, axis, rInner, rOuter, h0, h1, options = {}) {
  const segments = Math.max(12, Math.floor(options.segments ?? 24));
  addWasher(builder, [center[0], center[1] + 0, center[2]], axis, rInner, rOuter, h1 - h0, { segments, bevel: 0.002 });
}

// Anillo de perfil redondeado (junta de goma, fuelle, abrazadera): sección elíptica.
export function addRoundedRing(builder, center, axis, rCenter, radialHalf, axialHalf, options = {}) {
  const segments = Math.max(12, Math.floor(options.segments ?? 24));
  const tubeSegments = Math.max(6, Math.floor(options.tubeSegments ?? 8));
  const profile = [];
  for (let k = 0; k < tubeSegments; k++) {
    const a = (k / tubeSegments) * Math.PI * 2;
    profile.push([rCenter + radialHalf * Math.cos(a), axialHalf * Math.sin(a)]);
  }
  addRevolve(builder, { center, axis, profile, closed: true, segments });
}

// Puntos de un rectángulo redondeado en el plano XZ a la altura y (para loft de cárter, bandeja).
export function roundedRectPoints(cx, cz, y, hx, hz, radius, cornerSegments = 3) {
  const rr = Math.max(0.0005, Math.min(radius, Math.min(hx, hz) * 0.95));
  const cs = Math.max(1, Math.floor(cornerSegments));
  const corners = [
    [cx + hx - rr, cz + hz - rr, 0],
    [cx - hx + rr, cz + hz - rr, Math.PI / 2],
    [cx - hx + rr, cz - hz + rr, Math.PI],
    [cx + hx - rr, cz - hz + rr, Math.PI * 1.5],
  ];
  const out = [];
  for (const [ox, oz, a0] of corners) {
    for (let k = 0; k <= cs; k++) {
      const a = a0 + (k / cs) * (Math.PI / 2);
      out.push([ox + Math.cos(a) * rr, y, oz + Math.sin(a) * rr]);
    }
  }
  return out;
}

export function addOrientedFan(builder, center, ring, out) {
  for (let j = 0; j < ring.length; j++) {
    pushOriented(builder, center, ring[j], ring[(j + 1) % ring.length], out);
  }
}
