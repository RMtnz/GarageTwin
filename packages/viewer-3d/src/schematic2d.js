// packages/viewer-3d/src/schematic2d.js
// Modo 2D esquemático (fallback permanente): vista lateral generada a partir de los datos de la
// escena. Es lógica pura: devuelve geometría 2D y un SVG como texto, sin DOM.

import { sceneBounds, zoneBounds } from "./scene.js";

export const SCHEMATIC_SCALE = 220; // px por unidad de escena (el modelo no tiene escala real)
export const SCHEMATIC_PAD = 28;

export function buildSideSchematic(scene, opts = {}) {
  const scale = opts.scale ?? SCHEMATIC_SCALE;
  const pad = opts.pad ?? SCHEMATIC_PAD;
  const bounds = sceneBounds(scene);
  const width = (bounds.max[0] - bounds.min[0]) * scale + pad * 2;
  const height = (bounds.max[1] - bounds.min[1]) * scale + pad * 2;
  const sx = (x) => pad + (bounds.max[0] - x) * scale; // el frente queda a la izquierda
  const sy = (y) => pad + (bounds.max[1] - y) * scale;

  const rects = [];
  for (const part of scene.parts) {
    if (part.pose) continue;
    const b = part.geometry.aabb;
    rects.push({
      partId: part.id,
      zoneId: part.zone,
      role: part.role,
      color: part.color,
      x: sx(b.max[0]),
      y: sy(b.max[1]),
      w: (b.max[0] - b.min[0]) * scale,
      h: (b.max[1] - b.min[1]) * scale,
    });
  }

  const zones = scene.zones.map((zone) => {
    const b = zoneBounds(scene, zone.id);
    const x = sx(b.max[0]);
    const y = sy(b.max[1]);
    const w = (b.max[0] - b.min[0]) * scale;
    const h = (b.max[1] - b.min[1]) * scale;
    return {
      zoneId: zone.id,
      label: zone.label,
      x,
      y,
      w,
      h,
      hotspotX: x + w / 2,
      hotspotY: zone.hotspot === "bottom" ? y + h : y,
    };
  });

  const markers = scene.markers.map((m) => ({
    markerId: m.id,
    zoneId: m.zone,
    label: m.label,
    x: sx(m.position[0]),
    y: sy(m.position[1]),
  }));

  return { width, height, scale, pad, groundY: sy(0), rects, zones, markers };
}

export function escapeXml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function rgb(color) {
  return "rgb(" + Math.round(color[0] * 255) + "," + Math.round(color[1] * 255) + "," + Math.round(color[2] * 255) + ")";
}

function num(v) {
  return String(Math.round(v * 100) / 100);
}

// opts: { activeZoneId, selectedPartId, title, desc }
export function schematicToSvg(schematic, opts = {}) {
  const title = opts.title ?? "Esquema lateral del vehículo por zonas";
  const desc =
    opts.desc ??
    "Vista lateral esquemática sin escala. Las zonas se distinguen por posición y etiqueta, no solo por color.";
  const active = opts.activeZoneId ?? null;
  const selected = opts.selectedPartId ?? null;
  const out = [];
  out.push(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + num(schematic.width) + " " + num(schematic.height) +
      '" preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby="gtv3d-schematic-title gtv3d-schematic-desc">',
  );
  out.push('<title id="gtv3d-schematic-title">' + escapeXml(title) + "</title>");
  out.push('<desc id="gtv3d-schematic-desc">' + escapeXml(desc) + "</desc>");
  out.push('<rect x="0" y="0" width="' + num(schematic.width) + '" height="' + num(schematic.height) + '" fill="#0e131a"/>');
  out.push(
    '<line x1="0" y1="' + num(schematic.groundY) + '" x2="' + num(schematic.width) + '" y2="' + num(schematic.groundY) +
      '" stroke="#6d7b8d" stroke-width="1.5" stroke-dasharray="6 4"/>',
  );
  for (const r of schematic.rects) {
    const isActive = active === null || r.zoneId === active;
    const fillOpacity = r.role === "cover" ? (isActive ? 0.1 : 0.05) : isActive ? 0.34 : 0.12;
    const strokeOpacity = isActive ? 0.85 : 0.3;
    const isSelected = r.partId === selected;
    out.push(
      '<rect data-part="' + escapeXml(r.partId) + '" data-zone="' + escapeXml(r.zoneId) + '" x="' + num(r.x) + '" y="' + num(r.y) +
        '" width="' + num(r.w) + '" height="' + num(r.h) + '" fill="' + rgb(r.color) + '" fill-opacity="' + fillOpacity +
        '" stroke="' + (isSelected ? "#ffb224" : rgb(r.color)) + '" stroke-opacity="' + strokeOpacity + '" stroke-width="' + (isSelected ? 2.5 : 1) + '"/>',
    );
  }
  for (const m of schematic.markers) {
    if (active !== null && m.zoneId !== active) continue;
    out.push(
      '<circle data-marker="' + escapeXml(m.markerId) + '" cx="' + num(m.x) + '" cy="' + num(m.y) +
        '" r="5" fill="#0e131a" stroke="#ffb224" stroke-width="2"/>',
    );
  }
  out.push("</svg>");
  return out.join("");
}
