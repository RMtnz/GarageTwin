// packages/viewer-3d/src/bindings.js
// Enlace con visual_bindings del pack (lógica pura). El visor NO decide nada de dominio:
// solo resuelve si un binding 3D apunta a un nodo de la escena y, si no, devuelve un aviso
// y el fallback a 2D. La validación con autoridad (E-VISUAL-2D / E-VISUAL-3D / E-LICENSE)
// es del compilador del pack; aquí se hace una comprobación de presentación, fail-closed.

export const WARNING_3D = "E-VISUAL-3D";
export const WARNING_2D = "E-VISUAL-2D";

// Mismo patrón que el esquema del pack para model_3d.asset (rutas relativas a assets/, sin ".." ni "//").
export const ASSET_GLB_PATTERN = /^assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9][A-Za-z0-9._-]*\.glb$/;

export function isValidGlbPath(asset) {
  return typeof asset === "string" && ASSET_GLB_PATTERN.test(asset);
}

// Nodos de la escena que un binding puede señalar: zonas, piezas y marcadores.
export function indexSceneNodes(scene) {
  const nodes = new Map();
  for (const zone of scene.zones) nodes.set(zone.id, { kind: "zone", id: zone.id, zoneId: zone.id });
  for (const part of scene.parts) nodes.set(part.id, { kind: "part", id: part.id, zoneId: part.zone });
  for (const marker of scene.markers) nodes.set(marker.id, { kind: "marker", id: marker.id, zoneId: marker.zone });
  return nodes;
}

function fail(reason) {
  return { ok: false, code: WARNING_3D, reason, fallback: "2d" };
}

// Resuelve visual_bindings.model_3d contra la escena. Nunca lanza.
// Si la escena no declara assets (p. ej. escena procedural sin GLB), el asset NO se puede verificar
// y el resultado es fallback a 2D: el visor no afirma que un asset exista si no lo ha comprobado.
export function resolveModelBinding(scene, binding, index = indexSceneNodes(scene)) {
  if (binding === null || typeof binding !== "object") return fail("binding_ausente");
  if (!isValidGlbPath(binding.asset)) return fail("asset_invalido");
  const nodeId = typeof binding.node_id === "string" ? binding.node_id : "";
  const node = index.get(nodeId);
  if (node === undefined) return fail("nodo_inexistente");
  const assets = Array.isArray(scene.assets) ? scene.assets : [];
  if (!assets.includes(binding.asset)) return fail("asset_no_verificable");
  const clip = typeof binding.clip === "string" && binding.clip.length > 0 ? binding.clip : null;
  return {
    ok: true,
    asset: binding.asset,
    nodeId,
    kind: node.kind,
    zoneId: node.zoneId,
    clip,
    illustrative: binding.illustrative === true,
  };
}

// Resuelve los bindings de un paso. El 2D es la base; el 3D es opcional y nunca bloquea.
export function resolveVisualBindings(scene, visualBindings, index = indexSceneNodes(scene)) {
  const out = { schematic2d: null, model3d: null, warnings: [] };
  if (visualBindings === null || typeof visualBindings !== "object") {
    out.warnings.push({ code: WARNING_2D, reason: "sin_visual_bindings" });
    return out;
  }
  const s2d = visualBindings.schematic_2d;
  if (s2d !== null && typeof s2d === "object" && typeof s2d.node_id === "string") {
    out.schematic2d = { asset: typeof s2d.asset === "string" ? s2d.asset : null, nodeId: s2d.node_id };
  } else {
    out.warnings.push({ code: WARNING_2D, reason: "sin_schematic_2d" });
  }
  if (visualBindings.model_3d !== undefined && visualBindings.model_3d !== null) {
    const result = resolveModelBinding(scene, visualBindings.model_3d, index);
    out.model3d = result;
    if (!result.ok) out.warnings.push({ code: result.code, reason: result.reason });
  }
  return out;
}
