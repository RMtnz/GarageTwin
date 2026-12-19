// packages/viewer-2d/src/viewer-2d.js
// Visor 2D esquemático de GarageTwin · módulo de navegador (proyección, sin reglas de dominio).
// Regla (AGENTS.md; docs/03 §1): este paquete NO importa sim-core, no valida acciones,
// no resuelve specs, no aplica efectos ni decide seguridad. Solo pinta el SVG del pack y
// aplica los estados visuales que la UI deriva del estado devuelto por el núcleo.
// Sin dependencias externas, sin red, sin DOM fuera del contenedor que se le pasa.

export const VIEWER_NODE_STATES = Object.freeze([
  "idle",
  "available",
  "active",
  "done",
  "skipped",
  "locked",
  "blocked",
  "failed",
]);

const NODE_STATE_SET = new Set(VIEWER_NODE_STATES);

/**
 * Crea la estructura del visor sobre un contenedor vacío.
 * @param {HTMLElement} container
 */
export function createViewer(container) {
  if (!(container instanceof HTMLElement)) {
    throw new Error("createViewer necesita un elemento contenedor del DOM");
  }
  return { container, svg: null, nodes: new Map(), loaded: false, asset: null };
}

/**
 * Carga el texto SVG del esquema en el contenedor (inline, para poder marcar nodos).
 * Rechaza SVG con errores de análisis o con etiquetas script (defensa en profundidad).
 * @param {ReturnType<typeof createViewer>} viewer
 * @param {string} svgText
 */
export function loadSchematic(viewer, svgText) {
  if (typeof svgText !== "string" || svgText.trim() === "") {
    return { ok: false, error: "El esquema SVG está vacío." };
  }
  if (typeof DOMParser === "undefined") {
    return { ok: false, error: "DOMParser no está disponible en este navegador." };
  }
  const doc = new DOMParser().parseFromString(svgText, "image/svg+xml");
  const parseError = doc.querySelector("parsererror");
  if (parseError !== null) {
    return { ok: false, error: "El esquema SVG no se pudo analizar." };
  }
  if (doc.querySelector("script") !== null) {
    return { ok: false, error: "El esquema SVG contiene etiquetas script no permitidas." };
  }
  const root = doc.documentElement;
  if (root === null || root.namespaceURI !== "http://www.w3.org/2000/svg" || root.localName !== "svg") {
    return { ok: false, error: "El documento recibido no es un SVG." };
  }
  const imported = document.importNode(root, true);
  const nodes = new Map();
  for (const el of imported.querySelectorAll(".gt-node")) {
    const id = el.getAttribute("data-gt-node") || el.getAttribute("id") || "";
    if (id !== "") nodes.set(id, el);
  }
  if (nodes.size === 0) {
    return { ok: false, error: "El esquema SVG no contiene nodos enlazables (.gt-node)." };
  }
  viewer.container.replaceChildren(imported);
  viewer.svg = imported;
  viewer.nodes = nodes;
  viewer.loaded = true;
  viewer.asset = imported.getAttribute("data-gt-asset") || null;
  const out = [];
  for (const [id, el] of nodes) {
    out.push({ id, illustrative: el.getAttribute("data-illustrative") === "true" });
  }
  return { ok: true, nodes: out };
}

/**
 * Aplica un modelo visual de proyección a los nodos del SVG.
 * model = { states?: Record<string,string>, dim?: Record<string,boolean>, focusNodeId?: string|null }
 * No interpreta pasos ni reglas: recibe estados ya derivados por la presentación.
 * @param {ReturnType<typeof createViewer>} viewer
 * @param {{ states?: Record<string,string>, dim?: Record<string,boolean>, focusNodeId?: string|null }} model
 */
export function applyVisualState(viewer, model) {
  if (!viewer.loaded || viewer.svg === null) return false;
  const states = model && typeof model.states === "object" && model.states !== null ? model.states : {};
  const dim = model && typeof model.dim === "object" && model.dim !== null ? model.dim : {};
  const focusNodeId = model && typeof model.focusNodeId === "string" ? model.focusNodeId : null;
  viewer.svg.setAttribute("data-gt-viewer", "ready");
  for (const [id, el] of viewer.nodes) {
    const raw = Object.prototype.hasOwnProperty.call(states, id) ? states[id] : "idle";
    const state = NODE_STATE_SET.has(raw) ? raw : "idle";
    el.setAttribute("data-gt-state", state);
    if (el.getAttribute("data-illustrative") === "true") el.setAttribute("data-illustrative", "true");
    if (Object.prototype.hasOwnProperty.call(dim, id) && dim[id] === true) el.setAttribute("data-gt-dim", "true");
    else el.removeAttribute("data-gt-dim");
    if (focusNodeId === id) el.setAttribute("data-gt-focus", "true");
    else el.removeAttribute("data-gt-focus");
  }
  return true;
}

/**
 * Devuelve la lista de nodos cargados (id, ilustrativo) en orden de documento.
 * @param {ReturnType<typeof createViewer>} viewer
 */
export function getSchematicNodes(viewer) {
  const out = [];
  for (const [id, el] of viewer.nodes) {
    out.push({ id, illustrative: el.getAttribute("data-illustrative") === "true" });
  }
  return out;
}

/**
 * Limpia el visor (fallback textual: la UI sigue siendo usable sin SVG).
 * @param {ReturnType<typeof createViewer>} viewer
 */
export function clearViewer(viewer) {
  viewer.container.replaceChildren();
  viewer.svg = null;
  viewer.nodes = new Map();
  viewer.loaded = false;
  viewer.asset = null;
}
