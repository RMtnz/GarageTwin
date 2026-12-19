// packages/viewer-3d/src/picking.js
// Picking por triángulos en CPU (lógica pura): no necesita framebuffer de color ni WebGL,
// y es determinista, así que se prueba desde Node.

import { add3, sub3, length3, rayAabb, rayTriangle } from "./math3d.js";
import { aabbOffset } from "./geometry.js";
import { isPartVisible } from "./scene.js";

function forEachCandidate(scene, ray, opts, visit) {
  const offset = opts.offset ?? [0, 0, 0];
  const skip = new Set(opts.skipPartIds ?? []);
  const pose = opts.pose ?? null;
  for (const part of scene.parts) {
    if (skip.has(part.id)) continue;
    if (pose !== null && !isPartVisible(part, pose)) continue;
    if (rayAabb(ray.origin, ray.dir, aabbOffset(part.geometry.aabb, offset)) === null) continue;
    const pos = part.geometry.positions;
    for (let o = 0; o < pos.length; o += 9) {
      const a = [pos[o] + offset[0], pos[o + 1] + offset[1], pos[o + 2] + offset[2]];
      const b = [pos[o + 3] + offset[0], pos[o + 4] + offset[1], pos[o + 5] + offset[2]];
      const c = [pos[o + 6] + offset[0], pos[o + 7] + offset[1], pos[o + 8] + offset[2]];
      const t = rayTriangle(ray.origin, ray.dir, a, b, c);
      if (t !== null) visit(part, t);
    }
  }
}

// Devuelve la pieza más cercana al rayo, o null. opts: { offset, skipPartIds, pose }.
export function pickPart(scene, ray, opts = {}) {
  let best = null;
  forEachCandidate(scene, ray, opts, (part, t) => {
    if (best === null || t < best.t) best = { part, t };
  });
  return best;
}

// ¿Hay alguna pieza entre "from" y "to"? (para marcar marcadores tapados por la carrocería)
export function isOccluded(scene, from, to, opts = {}) {
  const dir = sub3(to, from);
  const dist = length3(dir);
  if (dist < 1e-6) return false;
  const ray = { origin: from, dir: [dir[0] / dist, dir[1] / dist, dir[2] / dist] };
  let hit = false;
  forEachCandidate(scene, ray, opts, (part, t) => {
    if (t < dist - 0.02) hit = true;
  });
  return hit;
}

export function offsetPoint(p, offset) {
  return add3(p, offset ?? [0, 0, 0]);
}
