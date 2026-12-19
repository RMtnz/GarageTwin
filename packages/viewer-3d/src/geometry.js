// packages/viewer-3d/src/geometry.js
// Primitivas propias (sin dependencias) para el modelo procedural por zonas y el vano motor.
// Cada triángulo se guarda con sus tres vértices; buildGeometry calcula las normales por vértice:
//  - Por defecto suaviza entre caras vecinas que comparten posición y forman un ángulo menor que
//    el umbral de arista viva (creaseDeg): los cilindros, tubos, toros y curvas se ven redondos.
//  - Las aristas vivas (cajas, chaflanes, hexágonos, bordes de perfil) conservan su normal de
//    cara porque el ángulo entre caras supera el umbral.
//  - Hornea además una oclusión ambiental por vértice (AO de cavidad: oscurece pliegues cóncavos
//    y uniones dentro de una misma pieza) que el renderizador usa en el modelo PBR.
//  - Si la pieza etiqueta materiales por sub-zona (builder.materials), devuelve color y
//    metallic/roughness/surface por vértice para que una sola pieza tenga varios acabados
//    (p. ej. tapa de plástico + bobinas + tornillos de acero) sin multiplicar draw calls.
// Lógica pura, determinista y sin DOM ni WebGL.

import { add3, sub3, cross3, dot3, normalize3, scale3 } from "./math3d.js";

export function createBuilder() {
  return { positions: [], materials: [], material: null };
}

// Etiqueta el material de los triángulos que se añadan a partir de ahora al constructor.
// material: { color:[r,g,b], metallic, roughness, surface } (objeto compartido, no se copia).
export function setMaterial(builder, material) {
  builder.material = material ?? null;
  return builder;
}

function pushTriangle(builder, a, b, c, outwardFrom) {
  let p0 = a;
  let p1 = b;
  let p2 = c;
  const n = cross3(sub3(p1, p0), sub3(p2, p0));
  if (dot3(n, n) < 1e-16) return; // triángulo degenerado
  if (outwardFrom) {
    const centroid = [
      (p0[0] + p1[0] + p2[0]) / 3 - outwardFrom[0],
      (p0[1] + p1[1] + p2[1]) / 3 - outwardFrom[1],
      (p0[2] + p1[2] + p2[2]) / 3 - outwardFrom[2],
    ];
    if (dot3(n, centroid) < 0) {
      const tmp = p1;
      p1 = p2;
      p2 = tmp;
    }
  }
  builder.positions.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
  if (builder.materials !== undefined) builder.materials.push(initialMaterial(builder));
}

function initialMaterial(builder) {
  return builder.material === undefined ? null : builder.material;
}

// outwardFrom: punto interior de la primitiva; orienta la normal hacia fuera (robusto ante el orden de vértices).
export function addTriangle(builder, a, b, c, outwardFrom) {
  pushTriangle(builder, a, b, c, outwardFrom);
}

export function addQuad(builder, p0, p1, p2, p3, outwardFrom) {
  pushTriangle(builder, p0, p1, p2, outwardFrom);
  pushTriangle(builder, p0, p2, p3, outwardFrom);
}

export function addBox(builder, center, size) {
  const hx = size[0] / 2;
  const hy = size[1] / 2;
  const hz = size[2] / 2;
  const v = (sx, sy, sz) => [center[0] + sx * hx, center[1] + sy * hy, center[2] + sz * hz];
  const corners = [
    v(-1, -1, -1), v(1, -1, -1), v(1, 1, -1), v(-1, 1, -1),
    v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1),
  ];
  const faces = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 3, 7, 4]];
  for (const f of faces) {
    addQuad(builder, corners[f[0]], corners[f[1]], corners[f[2]], corners[f[3]], center);
  }
}

// Cilindro cerrado con el eje en "x", "y" o "z".
export function addCylinder(builder, center, radius, length, axis = "y", segments = 14) {
  const half = length / 2;
  const at = (u, w, s) => {
    if (axis === "y") return [center[0] + u, center[1] + s, center[2] + w];
    if (axis === "x") return [center[0] + s, center[1] + u, center[2] + w];
    return [center[0] + u, center[1] + w, center[2] + s];
  };
  const lo = [];
  const hi = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const u = Math.cos(a) * radius;
    const w = Math.sin(a) * radius;
    lo.push(at(u, w, -half));
    hi.push(at(u, w, half));
  }
  for (let i = 0; i < segments; i++) {
    const j = (i + 1) % segments;
    addQuad(builder, lo[i], lo[j], hi[j], hi[i], center);
    addTriangle(builder, center, lo[i], lo[j], center);
    addTriangle(builder, center, hi[i], hi[j], center);
  }
}

export function centroidOf(points) {
  const sum = [0, 0, 0];
  for (const p of points) {
    sum[0] += p[0];
    sum[1] += p[1];
    sum[2] += p[2];
  }
  return scale3(sum, 1 / Math.max(1, points.length));
}

function addFan(builder, ring, outwardFrom) {
  const c = centroidOf(ring);
  for (let j = 0; j < ring.length; j++) {
    addTriangle(builder, c, ring[j], ring[(j + 1) % ring.length], outwardFrom);
  }
}

// Une anillos cerrados consecutivos (mismo número de puntos) con cuadriláteros.
// opts.select(i, j) permite repartir la malla en piezas por tramo (i) y banda (j).
export function addLoft(builder, rings, opts = {}) {
  const n = rings[0].length;
  const centroids = rings.map(centroidOf);
  for (let i = 0; i < rings.length - 1; i++) {
    const mid = scale3(add3(centroids[i], centroids[i + 1]), 0.5);
    for (let j = 0; j < n; j++) {
      if (opts.select && !opts.select(i, j)) continue;
      const k = (j + 1) % n;
      addQuad(builder, rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j], mid);
    }
  }
  if (opts.capStart && rings.length > 1) addFan(builder, rings[0], centroids[1]);
  if (opts.capEnd && rings.length > 1) addFan(builder, rings[rings.length - 1], centroids[rings.length - 2]);
}

export function aabbOfPositions(positions) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const v = positions[i + k];
      if (v < min[k]) min[k] = v;
      if (v > max[k]) max[k] = v;
    }
  }
  return { min, max };
}

export function aabbUnion(a, b) {
  return {
    min: [Math.min(a.min[0], b.min[0]), Math.min(a.min[1], b.min[1]), Math.min(a.min[2], b.min[2])],
    max: [Math.max(a.max[0], b.max[0]), Math.max(a.max[1], b.max[1]), Math.max(a.max[2], b.max[2])],
  };
}

export function aabbCenter(box) {
  return [(box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2, (box.min[2] + box.max[2]) / 2];
}

export function aabbOffset(box, offset) {
  return {
    min: add3(box.min, offset),
    max: add3(box.max, offset),
  };
}

const DEFAULT_MATERIAL = Object.freeze({ color: [0.5, 0.5, 0.5], metallic: 0, roughness: 0.6, surface: 0 });

// Convierte el constructor en geometría: posiciones, normales, oclusión y (si hay etiquetas de
// material) color y parámetros PBR por vértice (3 vértices por triángulo).
//  - options.smooth === false: sombreado plano (normal de cara en los tres vértices).
//  - options.creaseDeg: ángulo máximo (grados) entre caras vecinas para promediar sus normales.
//    Por defecto 40°.
//  - options.defaultMaterial: material para triángulos sin etiqueta cuando la pieza usa materiales.
export function buildGeometry(builder, options = {}) {
  const positions = new Float32Array(builder.positions);
  const normals = new Float32Array(positions.length);
  const cornerCount = positions.length / 3;
  const triangleCount = cornerCount / 3;
  const ao = new Float32Array(cornerCount);
  ao.fill(1);
  if (triangleCount === 0) return { positions, normals, triangleCount, aabb: aabbOfPositions(positions), ao };

  // Normales de cara sin normalizar (módulo = 2·área): peso para el promedio y para la cavidad.
  const faceN = new Float32Array(triangleCount * 3);
  const unit = new Float32Array(triangleCount * 3);
  for (let t = 0; t < triangleCount; t++) {
    const o = t * 9;
    const ax = positions[o + 3] - positions[o];
    const ay = positions[o + 4] - positions[o + 1];
    const az = positions[o + 5] - positions[o + 2];
    const bx = positions[o + 6] - positions[o];
    const by = positions[o + 7] - positions[o + 1];
    const bz = positions[o + 8] - positions[o + 2];
    const nx = ay * bz - az * by;
    const ny = az * bx - ax * bz;
    const nz = ax * by - ay * bx;
    faceN[t * 3] = nx;
    faceN[t * 3 + 1] = ny;
    faceN[t * 3 + 2] = nz;
    const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    unit[t * 3] = nx / len;
    unit[t * 3 + 1] = ny / len;
    unit[t * 3 + 2] = nz / len;
  }

  if (options.smooth === false) {
    for (let t = 0; t < triangleCount; t++) {
      for (let k = 0; k < 3; k++) {
        const o = t * 9 + k * 3;
        normals[o] = unit[t * 3];
        normals[o + 1] = unit[t * 3 + 1];
        normals[o + 2] = unit[t * 3 + 2];
      }
    }
    return finishGeometry(builder, positions, normals, triangleCount, ao, options);
  }

  const crease = options.creaseDeg === undefined ? 40 : options.creaseDeg;
  const cosCrease = Math.cos((Math.max(0, crease) * Math.PI) / 180);
  // options.ao === false: piezas planas (suelo, marcas, cristales) se ahorran el recorrido de
  // cavidad y quedan con AO = 1; el sombreado de contacto se hornea aparte en sus colores.
  const computeAo = options.ao !== false;

  // Soldadura por posición cuantizada a 0,05 mm con tabla hash abierta (sin claves de texto):
  // rápida incluso con cientos de miles de triángulos.
  const Q = 20000;
  const tableSize = 1 << Math.ceil(Math.log2(Math.max(16, cornerCount * 2)));
  const tableMask = tableSize - 1;
  const table = new Int32Array(tableSize);
  table.fill(-1);
  const qx = new Int32Array(cornerCount);
  const qy = new Int32Array(cornerCount);
  const qz = new Int32Array(cornerCount);
  for (let c = 0; c < cornerCount; c++) {
    qx[c] = Math.round(positions[c * 3] * Q);
    qy[c] = Math.round(positions[c * 3 + 1] * Q);
    qz[c] = Math.round(positions[c * 3 + 2] * Q);
  }
  const groupOf = new Int32Array(cornerCount);
  const groupHead = [];
  const nextCorner = new Int32Array(cornerCount);
  nextCorner.fill(-1);
  let groupCount = 0;
  for (let c = 0; c < cornerCount; c++) {
    const kx = qx[c];
    const ky = qy[c];
    const kz = qz[c];
    let h = ((kx * 73856093) ^ (ky * 19349663) ^ (kz * 83492791)) >>> 0;
    let slot = h & tableMask;
    let found = -1;
    for (;;) {
      const g = table[slot];
      if (g < 0) break;
      const head = groupHead[g];
      if (qx[head] === kx && qy[head] === ky && qz[head] === kz) {
        found = g;
        break;
      }
      slot = (slot + 1) & tableMask;
    }
    let g = found;
    if (g < 0) {
      g = groupCount++;
      groupHead.push(c);
      table[slot] = g;
    } else {
      nextCorner[c] = groupHead[g];
      groupHead[g] = c;
    }
    groupOf[c] = g;
  }

  for (let t = 0; t < triangleCount; t++) {
    const tx = unit[t * 3];
    const ty = unit[t * 3 + 1];
    const tz = unit[t * 3 + 2];
    for (let k = 0; k < 3; k++) {
      const c = t * 3 + k;
      const o = c * 3;
      let nx = 0;
      let ny = 0;
      let nz = 0;
      let cav = 0;
      let neighbours = 0;
      for (let c2 = groupHead[groupOf[c]]; c2 >= 0; c2 = nextCorner[c2]) {
        const f = (c2 / 3) | 0;
        const fx = unit[f * 3];
        const fy = unit[f * 3 + 1];
        const fz = unit[f * 3 + 2];
        if (f === t || fx * tx + fy * ty + fz * tz >= cosCrease) {
          nx += faceN[f * 3];
          ny += faceN[f * 3 + 1];
          nz += faceN[f * 3 + 2];
        }
        // Vecinos del grupo para la cavidad: los otros vértices de cada triángulo que toca el punto.
        if (computeAo) {
          const base = f * 9;
          for (let m = 0; m < 3; m++) {
            if (f * 3 + m === c2) continue;
            const dx = positions[base + m * 3] - positions[o];
            const dy = positions[base + m * 3 + 1] - positions[o + 1];
            const dz = positions[base + m * 3 + 2] - positions[o + 2];
            const dl = Math.sqrt(dx * dx + dy * dy + dz * dz);
            if (dl < 1e-7) continue;
            cav += (dx * tx + dy * ty + dz * tz) / dl;
            neighbours += 1;
          }
        }
      }
      // La propia cara siempre cuenta (aunque el promedio dé casi cero en un pliegue).
      if (nx * tx + ny * ty + nz * tz <= 0) {
        nx = tx;
        ny = ty;
        nz = tz;
      }
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      const un = [nx / len, ny / len, nz / len];
      normals[o] = un[0];
      normals[o + 1] = un[1];
      normals[o + 2] = un[2];
      // AO de cavidad: vecinos por encima del plano tangente (cóncavo) oscurecen; convexo no.
      if (neighbours > 0) {
        const avg = cav / neighbours;
        const occ = avg > 0 ? avg : 0;
        const value = 1 - 1.2 * occ;
        ao[c] = value < 0.32 ? 0.32 : value > 1 ? 1 : value;
      }
    }
  }
  return finishGeometry(builder, positions, normals, triangleCount, ao, options);
}

function finishGeometry(builder, positions, normals, triangleCount, ao, options) {
  const geometry = { positions, normals, triangleCount, aabb: aabbOfPositions(positions), ao };
  const matList = builder.materials;
  if (Array.isArray(matList) && matList.some((m) => m !== null && m !== undefined)) {
    const cornerCount = positions.length / 3;
    const colors = new Float32Array(positions.length);
    const mats = new Float32Array(cornerCount * 4);
    const fallback = options.defaultMaterial ?? DEFAULT_MATERIAL;
    for (let t = 0; t < triangleCount; t++) {
      const m = matList[t] ?? fallback;
      const col = m.color ?? fallback.color;
      const metallic = m.metallic ?? fallback.metallic ?? 0;
      const roughness = m.roughness ?? fallback.roughness ?? 0.6;
      const surface = m.surface ?? 0;
      for (let k = 0; k < 3; k++) {
        const c = t * 3 + k;
        colors[c * 3] = col[0];
        colors[c * 3 + 1] = col[1];
        colors[c * 3 + 2] = col[2];
        mats[c * 4] = metallic;
        mats[c * 4 + 1] = roughness;
        mats[c * 4 + 2] = surface;
        mats[c * 4 + 3] = ao[c];
      }
    }
    geometry.colors = colors;
    geometry.mats = mats;
  }
  return geometry;
}
