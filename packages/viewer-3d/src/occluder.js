// packages/viewer-3d/src/occluder.js
// Oclusión aproximada de hotspots por la carrocería del modelo fiel (solo presentación).
// Módulo puro y determinista, sin DOM ni WebGL: voxeliza la superficie opaca del GLB en una
// rejilla regular (una celda por triángulo, centrada en su centroide) y responde si el segmento
// cámara→hotspot atraviesa alguna celda ocupada. Sirve para no pintar anillos/rótulos de piezas
// que quedan detrás del techo, capó, puerta o parachoques al girar la cámara. No decide nada del
// procedimiento ni contiene datos del vehículo.

import { appearanceFor } from "./materials.js";

export const OCCLUDER_CELL = 0.055;

// Construye la rejilla de ocupación a partir de las mallas opacas del modelo (se excluye el capó
// practicable: en modo juego está abierto y girado; también los cristales y pilotos translúcidos).
export function buildOccluder(model, options = {}) {
  if (model === null || model === undefined || typeof model !== "object" || model.ok !== true || !Array.isArray(model.meshes)) return null;
  const cell = typeof options.cell === "number" && options.cell > 0.02 && options.cell < 0.3 ? options.cell : OCCLUDER_CELL;
  const paint = options.paint;
  const meshes = [];
  for (const mesh of model.meshes) {
    if (mesh === null || typeof mesh !== "object") continue;
    if (mesh.hood === true) continue;
    const look = appearanceFor(mesh.material, { paint });
    if (look.transparent) continue;
    if (!mesh.positions || !mesh.indices) continue;
    meshes.push(mesh);
  }
  if (meshes.length === 0) return null;
  const bounds = model.bounds && Array.isArray(model.bounds.min) && Array.isArray(model.bounds.max) ? model.bounds : null;
  let minX = bounds ? bounds.min[0] : Infinity;
  let minY = bounds ? bounds.min[1] : Infinity;
  let minZ = bounds ? bounds.min[2] : Infinity;
  let maxX = bounds ? bounds.max[0] : -Infinity;
  let maxY = bounds ? bounds.max[1] : -Infinity;
  let maxZ = bounds ? bounds.max[2] : -Infinity;
  if (bounds === null) {
    for (const mesh of meshes) {
      const a = mesh.aabb;
      if (!a) continue;
      if (a.min[0] < minX) minX = a.min[0];
      if (a.min[1] < minY) minY = a.min[1];
      if (a.min[2] < minZ) minZ = a.min[2];
      if (a.max[0] > maxX) maxX = a.max[0];
      if (a.max[1] > maxY) maxY = a.max[1];
      if (a.max[2] > maxZ) maxZ = a.max[2];
    }
  }
  if (!(minX < maxX) || !(minY < maxY) || !(minZ < maxZ)) return null;
  // Margen de una celda para que ningún índice se salga.
  minX -= cell; minY -= cell; minZ -= cell;
  maxX += cell; maxY += cell; maxZ += cell;
  const nx = Math.max(1, Math.min(160, Math.ceil((maxX - minX) / cell)));
  const ny = Math.max(1, Math.min(120, Math.ceil((maxY - minY) / cell)));
  const nz = Math.max(1, Math.min(120, Math.ceil((maxZ - minZ) / cell)));
  const grid = new Uint8Array(nx * ny * nz);
  const mark = (x, y, z) => {
    const ix = Math.floor((x - minX) / cell);
    const iy = Math.floor((y - minY) / cell);
    const iz = Math.floor((z - minZ) / cell);
    if (ix < 0 || iy < 0 || iz < 0 || ix >= nx || iy >= ny || iz >= nz) return;
    grid[(iz * ny + iy) * nx + ix] = 1;
  };
  for (const mesh of meshes) {
    const pos = mesh.positions;
    const idx = mesh.indices;
    for (let t = 0; t + 2 < idx.length; t += 3) {
      const a = idx[t] * 3;
      const b = idx[t + 1] * 3;
      const c = idx[t + 2] * 3;
      const ax = pos[a], ay = pos[a + 1], az = pos[a + 2];
      const bx = pos[b], by = pos[b + 1], bz = pos[b + 2];
      const cx = pos[c], cy = pos[c + 1], cz = pos[c + 2];
      mark((ax + bx + cx) / 3, (ay + by + cy) / 3, (az + bz + cz) / 3);
      // Puntos medios de las aristas: refuerzan paneles grandes con pocos triángulos.
      mark((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
      mark((bx + cx) / 2, (by + cy) / 2, (bz + cz) / 2);
      mark((cx + ax) / 2, (cy + ay) / 2, (cz + az) / 2);
    }
  }
  return { cell, min: [minX, minY, minZ], nx, ny, nz, grid };
}

// ¿El segmento from→to atraviesa la rejilla? Se ignoran los extremos (clearance en metros) para
// no contar la propia pieza del hotspot ni el plano de la cámara.
export function occluderBlocks(occluder, from, to, clearance = 0.06) {
  if (occluder === null || occluder === undefined) return false;
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const dz = to[2] - from[2];
  const len = Math.hypot(dx, dy, dz);
  if (!(len > 1e-6)) return false;
  const clr = Math.max(0, clearance);
  const start = clr;
  const end = len - clr;
  if (end <= start) return false;
  const step = occluder.cell * 0.5;
  const steps = Math.max(1, Math.ceil((end - start) / step));
  const ux = dx / len;
  const uy = dy / len;
  const uz = dz / len;
  const { cell, min, nx, ny, nz, grid } = occluder;
  for (let i = 0; i <= steps; i++) {
    const t = start + ((end - start) * i) / steps;
    const x = from[0] + ux * t;
    const y = from[1] + uy * t;
    const z = from[2] + uz * t;
    const ix = Math.floor((x - min[0]) / cell);
    const iy = Math.floor((y - min[1]) / cell);
    const iz = Math.floor((z - min[2]) / cell);
    if (ix < 0 || iy < 0 || iz < 0 || ix >= nx || iy >= ny || iz >= nz) continue;
    if (grid[(iz * ny + iy) * nx + ix] === 1) return true;
  }
  return false;
}

// Decisión de presentación para un hotspot: ¿lo tapa la carrocería y hay que ocultarlo?
//  - enabled=false (filtro de paso apagado o fuera de pantalla) → no se pinta.
//  - PIEZA ACTIVA del paso (active=true): NUNCA se oculta por la rejilla; si la carrocería se
//    interpone se marca shellOccluded=true y el visor lo pinta atenuado (borde discontinuo) para
//    que siga siendo pulsable y la sesión no se quede bloqueada (p. ej. paso 22, varilla).
//  - Resto de piezas ocluidas → hidden=true (no flotan sobre el techo/capó/parachoques).
export function hotspotOcclusion({ occluder = null, eye, point, active = false, enabled = true, clearance = 0.06 } = {}) {
  if (enabled !== true) return { shellOccluded: false, hidden: false };
  const shellOccluded = occluder !== null && occluder !== undefined && occluderBlocks(occluder, eye, point, clearance);
  return { shellOccluded, hidden: shellOccluded && active !== true };
}
