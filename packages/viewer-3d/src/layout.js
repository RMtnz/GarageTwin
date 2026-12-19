// packages/viewer-3d/src/layout.js
// Colocación de etiquetas en pantalla sin solapes (lógica pura).

import { clamp } from "./math3d.js";

function overlaps(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;
}

// items: [{ id, x, y }] en píxeles. Devuelve [{ id, x, y, chipX, chipY, chipW, chipH }].
export function layoutChips(items, viewport, opts = {}) {
  const chipW = opts.chipWidth ?? 170;
  const chipH = opts.chipHeight ?? 22;
  const gap = opts.gap ?? 4;
  const offsetX = opts.offsetX ?? 16;
  const offsetY = opts.offsetY ?? -(chipH / 2);
  const ordered = items
    .map((it) => ({ id: it.id, x: it.x, y: it.y }))
    .sort((a, b) => a.y - b.y || a.x - b.x || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const placed = [];
  for (const item of ordered) {
    const chipX = clamp(item.x + offsetX, 4, Math.max(4, viewport.width - chipW - 4));
    let chipY = clamp(item.y + offsetY, 4, Math.max(4, viewport.height - chipH - 4));
    for (let guard = 0; guard < 40; guard++) {
      const hit = placed.find((p) => overlaps(p.chipX, p.chipY, chipW, chipH, chipX, chipY, chipW, chipH));
      if (hit === undefined) break;
      const below = hit.chipY + chipH + gap;
      if (below + chipH <= viewport.height - 4) {
        chipY = below;
      } else {
        const above = hit.chipY - chipH - gap;
        if (above < 4) break;
        chipY = above;
      }
    }
    placed.push({ id: item.id, x: item.x, y: item.y, chipX, chipY, chipW, chipH });
  }
  return placed;
}
