// apps/desktop/test/ui-smoke.test.ts
// Prueba de humo del camino de render de la UI (apps/desktop/public/app.js) sin navegador:
// se carga el módulo real con un DOM mínimo, la API real en proceso (sin red) y un doble del
// visor 3D. Cubre la vista única de juego (GT-157): arranque con el GT86, sesión guiada y
// verificación compacta, «Información y avisos», modo consulta fail-closed y la sincronización
// con el visor 3D (hotspots, escena y vano). No sustituye a una verificación visual en navegador
// (Playwright/QA): comprueba que el arranque, el pintado, el envío de acciones, el replay, la
// exportación y la carga del modelo fiel no lanzan errores y pintan lo que devuelve el núcleo.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createApi, loadPacksFromWorkspace } from "../src/api.ts";
import type { ApiHandler, PackEntry } from "../src/api.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const PUBLIC_DIR = join(ROOT, "apps", "desktop", "public");
const VIEWER_MODULE = join(ROOT, "packages", "viewer-2d", "src", "viewer-2d.js");
const APP_JS = join(PUBLIC_DIR, "app.js");
const GT86_ID = "toyota-gt86-zn6";
const GT86_PROCEDURE = "maint.oil_and_filter";

const registry = new Map<string, El>();
const requestedUrls: string[] = [];
const postedActions: any[] = [];
const createdAnchors: El[] = [];
let exportedBlobs: any[] = [];

class El {
  tagName: string;
  children: any[] = [];
  attributes: Record<string, string> = {};
  className = "";
  textContent = "";
  hidden = false;
  disabled = false;
  value = "";
  id = "";
  parentNode: El | null = null;
  listeners: Record<string, Array<() => void>> = {};
  constructor(tag: string) {
    this.tagName = tag;
  }
  setAttribute(key: string, value: string): void {
    this.attributes[key] = String(value);
    if (key === "id") {
      this.id = String(value);
      registry.set(this.id, this);
    }
  }
  getAttribute(key: string): string | null {
    return Object.prototype.hasOwnProperty.call(this.attributes, key) ? (this.attributes[key] as string) : null;
  }
  removeAttribute(key: string): void {
    delete this.attributes[key];
  }
  appendChild(node: any): any {
    if (node instanceof El) node.parentNode = this;
    this.children.push(node);
    if (node instanceof El && node.tagName === "option" && this.value === "") this.value = node.getAttribute("value") ?? "";
    return node;
  }
  removeChild(node: any): any {
    if (node instanceof El) detach(node);
    this.children = this.children.filter((c) => c !== node);
    return node;
  }
  replaceChildren(...nodes: any[]): void {
    for (const child of this.children) if (child instanceof El) detach(child);
    this.children = [];
    for (const node of nodes) this.appendChild(node);
  }
  addEventListener(type: string, fn: () => void): void {
    const list = this.listeners[type] ?? [];
    list.push(fn);
    this.listeners[type] = list;
  }
  click(): void {
    if (this.disabled === true) return;
    for (const fn of this.listeners["click"] ?? []) fn();
  }
  focus(): void {
    if (isAttached(this)) documentShim.activeElement = this;
  }
}

const body = new El("body");

function isAttached(el: El): boolean {
  let current: El | null = el;
  while (current !== null && current.parentNode !== null) current = current.parentNode;
  return current === body;
}

function containsNode(root: El, target: El | null): boolean {
  if (target === null) return false;
  if (root === target) return true;
  for (const child of root.children) if (child instanceof El && containsNode(child, target)) return true;
  return false;
}

function detach(node: El): void {
  node.parentNode = null;
  if (containsNode(node, documentShim.activeElement)) documentShim.activeElement = body;
  for (const child of node.children) if (child instanceof El) detach(child);
}

const documentShim = {
  body,
  activeElement: body as El,
  listeners: {} as Record<string, Array<(ev: any) => void>>,
  addEventListener(type: string, fn: (ev: any) => void): void {
    const list = documentShim.listeners[type] ?? [];
    list.push(fn);
    documentShim.listeners[type] = list;
  },
  createElement: (tag: string) => {
    const el = new El(tag);
    if (tag === "a") createdAnchors.push(el);
    return el;
  },
  createTextNode: (text: string) => ({ nodeType: 3, data: String(text) }),
  getElementById: (id: string): El | null => {
    const el = registry.get(id) ?? null;
    if (el === null) return null;
    if (!isAttached(el)) {
      registry.delete(id);
      return null;
    }
    return el;
  },
};

// Mismos ids estáticos que la página real usados por la vista única de juego (GT-157).
const STATIC_IDS = [
  "viewer3d-card", "viewer3d", "viewer3d-status", "viewer3d-panel", "viewer3d-panel-kind",
  "viewer3d-panel-title", "viewer3d-panel-state", "viewer3d-panel-reason", "viewer3d-panel-note",
  "viewer3d-panel-node", "viewer3d-panel-close", "viewer3d-presets", "viewer3d-tools-box", "viewer3d-tools",
  "viewer3d-note", "juego", "juego-cargando", "juego-pack", "juego-paso-pill", "juego-paso-titulo",
  "juego-progress", "juego-progress-fill", "juego-progress-check", "juego-btn-capo", "juego-btn-camara",
  "juego-btn-ayuda", "juego-btn-menu", "juego-camara-menu", "juego-menu", "juego-pack-select",
  "juego-btn-info", "juego-btn-replay", "juego-btn-export-md", "juego-btn-export-json", "juego-btn-nueva",
  "juego-btn-abortar", "juego-btn-tecnico", "juego-btn-2d", "juego-btn-fiel", "juego-contacto",
  "juego-contacto-label", "juego-contacto-motor", "juego-panel-paso", "juego-pista", "juego-titulo",
  "juego-instruccion", "juego-spec", "juego-acciones", "juego-resumen", "juego-cinturon-label",
  "juego-cinturon-prev", "juego-cinturon", "juego-cinturon-next", "juego-btn-info-inline", "juego-info",
  "juego-info-body", "juego-info-cerrar", "juego-ayuda", "juego-ayuda-body", "juego-ayuda-cerrar",
];
for (const id of STATIC_IDS) {
  const el = new El("div");
  el.id = id;
  registry.set(id, el);
  body.appendChild(el);
}

function fireDocument(type: string, event: any): void {
  for (const fn of documentShim.listeners[type] ?? []) fn(event);
}

function textOf(node: any): string {
  if (node === null || node === undefined) return "";
  if (node.nodeType === 3) return String(node.data);
  let out = typeof node.textContent === "string" ? node.textContent : "";
  for (const child of node.children ?? []) out += " " + textOf(child);
  return out;
}

function pageText(): string {
  let out = "";
  for (const el of registry.values()) out += " " + textOf(el);
  return out;
}

function findAll(node: any, predicate: (el: El) => boolean): El[] {
  const out: El[] = [];
  const walk = (current: any): void => {
    for (const child of current.children ?? []) {
      if (child instanceof El) {
        if (predicate(child)) out.push(child);
        walk(child);
      }
    }
  };
  walk(node);
  return out;
}

function reg(id: string): El {
  const el = registry.get(id);
  assert.ok(el !== undefined, "falta el elemento #" + id + " en el DOM mínimo");
  return el as El;
}

function maybeId(id: string): El | null {
  return documentShim.getElementById(id);
}

let instance = 0;

function resetDom(): void {
  for (const [id, el] of Array.from(registry.entries())) {
    if (STATIC_IDS.indexOf(id) === -1) {
      registry.delete(id);
      continue;
    }
    for (const child of el.children) if (child instanceof El) detach(child);
    el.children = [];
    el.textContent = "";
    el.listeners = {};
    el.hidden = false;
    el.disabled = false;
    el.attributes = {};
  }
  body.attributes = {};
  registry.get("juego")!.hidden = true;
  registry.get("juego-info")!.hidden = true;
  registry.get("juego-ayuda")!.hidden = true;
  registry.get("juego-menu")!.hidden = true;
  documentShim.activeElement = body;
  documentShim.listeners = {};
  requestedUrls.length = 0;
  postedActions.length = 0;
  createdAnchors.length = 0;
  exportedBlobs = [];
}

function emptyRecorder(): any {
  return { options: null, created: 0, hotspotStates: [], hotspotFilters: [], sceneModes: [], workshopStates: [], bayStates: [], hoodCalls: [], focusCalls: [], models: [], modes: [], showcases: [] };
}

// Doble del visor 3D: registra lo que la UI le envía y permite disparar clics de escena
// (onPick / onHotspotClick) como si la persona hubiera pulsado una pieza en el canvas.
function viewerDouble(recorder: any): unknown {
  return {
    createGt86Scene: () => ({ id: "fake-scene" }),
    buildHotspots: () => [
      { id: "tapa_llenado", label: "Tapa de llenado de aceite", nodeId: "oil_filler_cap", group: "lubricacion", support: false, note: "Posición aproximada.", position: [1.2, 0.68, -0.34] },
      { id: "tapon_vaciado", label: "Tapón de vaciado", nodeId: "oil_drain_plug", group: "lubricacion", support: false, note: "Posición aproximada.", position: [1.09, 0.12, 0] },
      { id: "apoyo_del_izq", label: "Punto de apoyo delantero izquierdo", nodeId: null, group: "otros", support: true, note: "Punto de apoyo ilustrativo.", position: [0.76, 0.15, -0.72] },
      { id: "apoyo_tras_der", label: "Punto de apoyo trasero derecho", nodeId: null, group: "otros", support: true, note: "Punto de apoyo ilustrativo.", position: [-0.69, 0.15, 0.72] },
    ],
    createViewer3D: (opts: any) => {
      recorder.options = opts;
      recorder.created += 1;
      let model = "fiel";
      let mode = "3d";
      const notify = () => {
        if (typeof opts.onModeChange === "function") opts.onModeChange(mode, "inicial");
        if (typeof opts.onModelChange === "function") opts.onModelChange(model, null);
      };
      notify();
      return {
        setHotspotStates: (states: any) => { recorder.hotspotStates.push(states); },
        setHotspotFilter: (ids: any) => { recorder.hotspotFilters.push(ids); return { ok: true, reason: null }; },
        setCompactHotspots: () => ({ ok: true, reason: null }),
        setSceneMode: (m: string) => { recorder.sceneModes.push(m); return { ok: true, reason: null }; },
        setWorkshopState: (s: any) => { recorder.workshopStates.push(s); return { ok: true, reason: null }; },
        setBayState: (s: any) => { recorder.bayStates.push(s); return { ok: true, reason: null }; },
        setHoodOpen: (open: boolean) => { recorder.hoodCalls.push(open === true); return { ok: true, reason: null }; },
        setShowcase: (enabled: boolean) => { recorder.showcases.push(enabled === true); return { ok: true, reason: null, enabled: enabled === true }; },
        focusView: (spec: any) => { recorder.focusCalls.push(spec); return { ok: true, reason: null }; },
        setViewPreset: () => ({ ok: true, reason: null }),
        getViewPresets: () => [{ id: "general", label: "General 3/4" }],
        setExternalModel: () => ({ ok: true, reason: null }),
        setModel: (which: string) => {
          recorder.models.push(which);
          model = which === "fiel" ? "fiel" : "tecnico";
          notify();
          return { ok: true, reason: null };
        },
        setMode: (next: string, reason = "usuario") => {
          recorder.modes.push(next);
          mode = next === "2d" ? "2d" : "3d";
          notify();
          return undefined;
        },
        clearHotspot: () => undefined,
        destroy: () => undefined,
        getState: () => ({ model, mode }),
      };
    },
    parseGlb: () => ({ ok: true }),
    buildGlbModel: () => ({ ok: true, meshes: [{ key: "m0" }], triangleCount: 10, warnings: [], bounds: { min: [0, 0, 0], max: [1, 1, 1] } }),
    sceneBounds: () => ({ min: [0, 0, 0], max: [4, 1, 2] }),
    placeGlbModel: () => undefined,
    detachHood: () => ({ ok: true, triangles: 1000, pivot: [0.68, 0.87] }),
  };
}

async function loadApp(handler: ApiHandler, options: { viewer3d?: unknown; search?: string } = {}): Promise<void> {
  resetDom();
  instance += 1;
  const source = readFileSync(APP_JS, "utf8");
  // app.js ya no importa el visor 2D clásico: se evalúa tal cual (solo se añade el marcador de instancia).
  const patched = source + "\n// instancia " + String(instance) + "\n";
  const storage = new Map<string, string>();
  (globalThis as any).document = documentShim;
  (globalThis as any).window = {
    localStorage: {
      getItem: (k: string) => (storage.has(k) ? (storage.get(k) as string) : null),
      setItem: (k: string, v: string) => { storage.set(k, String(v)); },
      removeItem: (k: string) => { storage.delete(k); },
    },
    setTimeout: setTimeout,
    location: { search: options.search ?? "" },
    GTViewer3D: options.viewer3d ?? null,
  };
  (globalThis as any).fetch = async (url: string, opts?: any) => {
    requestedUrls.push(String(url));
    if (opts !== undefined && opts.body !== undefined) {
      try {
        const parsed = JSON.parse(String(opts.body));
        if (parsed !== null && typeof parsed === "object" && parsed.action !== undefined) postedActions.push(parsed.action);
      } catch (err) {
        // cuerpo no JSON (no ocurre en estas rutas)
      }
    }
    const urlText = String(url);
    if (urlText.includes("/assets/models/mpgs/")) {
      return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({}), text: async () => "", arrayBuffer: async () => new ArrayBuffer(8) };
    }
    const res = handler({
      method: opts !== undefined && opts.method !== undefined ? String(opts.method) : "GET",
      url: urlText,
      body: opts !== undefined && opts.body !== undefined ? String(opts.body) : null,
    });
    const bodyText = typeof res.body === "string" ? res.body : "";
    return {
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      headers: { get: (name: string) => res.headers[name.toLowerCase()] ?? null },
      json: async () => JSON.parse(bodyText),
      text: async () => bodyText,
      arrayBuffer: async () => new ArrayBuffer(8),
    };
  };
  exportedBlobs = [];
  (globalThis as any).URL.createObjectURL = (blob: any) => {
    exportedBlobs.push(blob);
    return "blob:juego";
  };
  (globalThis as any).URL.revokeObjectURL = () => undefined;
  await import("data:text/javascript;base64," + Buffer.from(patched, "utf8").toString("base64"));
}

function settle(): Promise<void> {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, 20));
}

async function settleAll(times = 4): Promise<void> {
  for (let i = 0; i < times; i += 1) await settle();
}

function makeHandler(packs?: ReadonlyArray<PackEntry>): ApiHandler {
  return createApi({
    packs: packs ?? loadPacksFromWorkspace(ROOT),
    publicDir: PUBLIC_DIR,
    viewerModulePath: VIEWER_MODULE,
  });
}

function hintText(): string {
  return textOf(reg("juego-pista")).trim();
}

function hintKind(): string {
  return reg("juego-pista").getAttribute("data-kind") ?? "";
}

function condButtons(): El[] {
  return findAll(reg("juego-acciones"), (el) => el.tagName === "button" && el.getAttribute("data-cond") !== null);
}

async function markAllConditions(): Promise<void> {
  for (const btn of condButtons()) if (btn.getAttribute("aria-pressed") !== "true") btn.click();
  await settle();
}

function lastBay(recorder: any): any {
  return recorder.bayStates[recorder.bayStates.length - 1];
}

function gt86Catalog(handler: ApiHandler): any {
  const res = handler({ method: "GET", url: "/api/pack?pack_id=" + GT86_ID });
  assert.equal(res.status, 200, "el catálogo del GT86 se puede leer");
  return JSON.parse(res.body);
}

// Pack GT86 manipulado en memoria solo para las pruebas del modo consulta: el mismo pack real del
// workspace con el procedimiento estructurado declarado no ejecutable (y el pack en draft). Así el
// camino fail-closed de la UI sigue cubierto aunque el pack real esté promovido.
function packsWithNonExecutableGt86(): ReadonlyArray<PackEntry> {
  const packs = loadPacksFromWorkspace(ROOT);
  const gt86 = packs.find((p) => p.id === GT86_ID);
  if (gt86 === undefined || gt86.bundle === null) throw new Error("falta el pack GT86");
  const clone = JSON.parse(JSON.stringify(gt86.bundle));
  clone.status = "draft";
  for (const entry of clone.manifest.procedures) {
    if (Array.isArray(clone.procedures) && clone.procedures.some((p: any) => p.id === entry.id)) {
      entry.executable = false;
      entry.status = "draft";
    }
  }
  for (const procedure of clone.procedures) procedure.status = "draft";
  const tampered: PackEntry = { id: GT86_ID, dir: gt86.dir, bundle: clone, compile_issues: [], is_default: gt86.is_default };
  return packs.map((p) => (p.id === GT86_ID ? tampered : p));
}

test("UI (humo) · vista única: arranca en #juego con el GT86, sin vista clásica ni peticiones al pack oculto", async () => {
  const recorder = emptyRecorder();
  await loadApp(makeHandler(), { viewer3d: viewerDouble(recorder) });
  await settleAll(6);

  assert.equal(documentShim.body.getAttribute("data-modo"), "juego", "la app abre en modo juego");
  assert.equal(reg("juego").hidden, false, "#juego es la vista visible");
  assert.equal(reg("juego").getAttribute("data-estado"), "ready", "sesión GT86 lista para empezar");
  assert.equal(reg("juego-paso-pill").textContent, "Sin empezar");
  assert.equal(reg("viewer3d-card").hidden, false, "la escena 3D del GT86 es la vista principal");
  assert.ok(textOf(reg("viewer3d-status")).includes("Modelo fiel"), "el modelo fiel se carga al arrancar: " + textOf(reg("viewer3d-status")));
  assert.equal(reg("viewer3d-note").hidden, true, "sin nota de pack sin 3D");
  assert.ok(requestedUrls.some((u) => u === "/api/packs"), "se pidió la lista de packs");
  assert.ok(requestedUrls.some((u) => u === "/api/pack?pack_id=" + GT86_ID), "se abrió el catálogo del GT86");
  assert.equal(requestedUrls.some((u) => /subaru|brz/i.test(u)), false, "la app no pide nada del pack oculto");

  // Sin restos de la vista clásica en el DOM de la aplicación.
  for (const id of ["btn-start", "btn-abort", "btn-new", "btn-replay", "btn-export-md", "btn-export-json", "pack-select", "notice-text", "feedback", "steps-list", "step-detail", "viewer", "scene", "zona-escena", "zona-pasos", "zona-detalle", "approximations-panel", "draft-banner", "juego-btn-avanzado", "btn-volver-juego"]) {
    assert.equal(registry.has(id), false, "no existe en la vista única el id clásico #" + id);
  }

  // El menú ☰ conserva el selector (solo el pack visible) y los respaldos.
  reg("juego-btn-menu").click();
  await settle();
  assert.equal(reg("juego-menu").hidden, false, "el menú ☰ se despliega");
  const select = reg("juego-pack-select");
  assert.equal(select.children.length, 1, "el menú lista solo el pack visible de la aplicación");
  assert.equal(select.children[0].getAttribute("value"), GT86_ID);
  assert.equal(select.value, GT86_ID, "el selector muestra el pack activo");
  assert.ok(textOf(select).includes("GT86") || textOf(select).includes("Toyota"), "con su título legible");
  for (const id of ["juego-btn-info", "juego-btn-replay", "juego-btn-export-md", "juego-btn-export-json", "juego-btn-nueva", "juego-btn-abortar", "juego-btn-tecnico", "juego-btn-2d", "juego-btn-fiel"]) {
    assert.ok(maybeId(id) !== null, "el menú conserva #" + id);
  }
  reg("juego-btn-menu").click();
  await settle();
  assert.equal(reg("juego-menu").hidden, true, "el menú ☰ se pliega");

  // El HUD nombra el vehículo y no queda texto de la vista clásica.
  assert.ok(pageText().includes("GT86") || pageText().includes("Toyota"), "el HUD nombra el vehículo");
  assert.equal(pageText().includes("Volver al modo juego"), false, "sin botón de vuelta a la vista clásica");
});

test("UI (humo) · sesión guiada: iniciar, verificación compacta, pieza que no toca y clic en apoyo real", async () => {
  const recorder = emptyRecorder();
  await loadApp(makeHandler(), { viewer3d: viewerDouble(recorder) });
  await settleAll(6);

  reg("juego-btn-empezar").click();
  await settle();
  assert.equal(reg("juego-paso-pill").textContent, "Paso 1/23", "Empezar abre el paso 1");
  assert.equal(textOf(reg("juego-titulo")), "Prepara el vehículo");
  assert.equal(condButtons().length, 6, "el paso de verificación muestra seis condiciones");

  // Sin marcar todas las condiciones no se llama a la API: solo una pista.
  const before = postedActions.length;
  reg("juego-btn-comprobar").click();
  await settle();
  assert.equal(postedActions.length, before, "no se envía nada con condiciones sin marcar");
  assert.equal(hintKind(), "warn");
  assert.ok(hintText().includes("Marca todas las condiciones (0/6)"), "pista de condiciones: " + hintText());

  // Marcar las seis y comprobar: se envía la acción verify del plan.
  await markAllConditions();
  reg("juego-btn-comprobar").click();
  await settle();
  assert.equal(postedActions.length, before + 1, "se envía una acción al núcleo");
  const action = postedActions[postedActions.length - 1];
  assert.equal(action.type, "verify");
  assert.equal(action.target, "lift.support_points");
  assert.equal(reg("juego-paso-pill").textContent, "Paso 2/23", "el núcleo acepta y avanza al paso 2");
  assert.ok(hintText().startsWith("Hecho."), "feedback breve de éxito: " + hintText());

  // Clic en una pieza que no toca: no llama a la API y la pista dice su nombre.
  const n1 = postedActions.length;
  recorder.options.onPick({ kind: "part", partId: "tapa_llenado", label: "Tapa de llenado de aceite" });
  await settle();
  assert.equal(postedActions.length, n1, "una pieza que no toca no envía acción");
  assert.equal(hintKind(), "warn");
  assert.equal(hintText(), "Esa pieza no toca ahora: Tapa de llenado.");
  assert.equal(reg("juego-paso-pill").textContent, "Paso 2/23", "la sesión no avanza");

  // Clic en un punto de apoyo de la escena con la herramienta preseleccionada: place_tool real.
  recorder.options.onHotspotClick({ id: "apoyo_del_izq", support: true, label: "Punto de apoyo delantero izquierdo" });
  await settle();
  assert.equal(postedActions.length, n1 + 1, "el clic en el apoyo envía una acción");
  const place = postedActions[postedActions.length - 1];
  assert.equal(place.type, "place_tool");
  assert.equal(place.target, "lift.support_points");
  assert.equal(place.tool, "tool.jack_stands");
  assert.equal(reg("juego-paso-pill").textContent, "Paso 3/23", "avanza tras colocar los soportes");
  assert.equal(lastBay(recorder).activePart, "tapa_llenado", "se resalta la tapa de llenado");
});

test("UI (humo) · «Información y avisos»: aviso persistente, pack_hash, aproximaciones «Aprox.» y cierre con botón y Escape del menú", async () => {
  const recorder = emptyRecorder();
  const handler = makeHandler();
  await loadApp(handler, { viewer3d: viewerDouble(recorder) });
  await settleAll(6);
  const catalog = gt86Catalog(handler);

  assert.equal(reg("juego-info").hidden, true, "el panel Información arranca cerrado");
  reg("juego-btn-menu").click();
  await settle();
  reg("juego-btn-info").click();
  await settle();
  assert.equal(reg("juego-info").hidden, false, "el menú abre Información y avisos");

  const infoNode = reg("juego-info-body");
  const info = textOf(infoNode);
  const noticeText = String(catalog.persistent_notice.text);
  const snippet = noticeText.replace(/[*`]/g, "").split(/\n+/).map((l: string) => l.replace(/^[-*•]\s*/, "").trim()).filter((l: string) => l.length > 40)[0];
  assert.ok(snippet !== undefined, "el pack trae aviso persistente");
  assert.ok(info.includes(snippet.slice(0, 60)), "Información incluye el aviso persistente íntegro. Buscado: " + snippet.slice(0, 60));
  assert.ok(info.includes(String(catalog.pack_hash)), "Información muestra el pack_hash");
  assert.ok(info.includes(GT86_ID), "Información muestra el pack");
  assert.ok(info.includes("Controles de cámara"), "controles de cámara");
  assert.ok(info.includes("CC BY 4.0") && info.includes("Mpgs.studio3DModels"), "atribución CC BY 4.0 completa");
  assert.ok(info.includes("Uso y límites"), "límites de uso");
  assert.ok(info.includes("Marcas y afiliación"), "sección de marcas y afiliación (GT-168)");
  assert.ok(info.includes("GarageTwin no está afiliado, patrocinado ni respaldado por Toyota, Subaru ni sus marcas asociadas."), "aviso de no afiliación con Toyota y Subaru (GT-168)");
  assert.ok(info.includes("Las denominaciones Toyota, GT86, Subaru y BRZ se usan de forma nominativa para identificar el vehículo simulado."), "uso nominativo de marcas (GT-168)");
  assert.ok(info.includes("Aprox."), "sección de aproximaciones con chip textual");
  assert.ok(info.includes("No usar en el taller real"), "cautela de las aproximaciones");
  const approxSpecs = catalog.specs.filter((s: any) => s.approximation !== undefined && s.approximation !== null);
  assert.equal(approxSpecs.length, 5, "el catálogo GT86 declara 5 aproximaciones (4 de aceite + 1 de frenos, GT-173)");
  const approxItems = findAll(infoNode, (el) => el.getAttribute("data-approx-item") !== null);
  assert.equal(approxItems.length, approxSpecs.length, "se listan las 5 aproximaciones de identificación del plan: " + String(approxItems.length));
  for (const item of approxItems) assert.ok(textOf(item).includes("Aprox."), "cada aproximación lleva chip «Aprox.»: " + textOf(item).slice(0, 120));
  for (const spec of approxSpecs) assert.ok(approxItems.some((item) => textOf(item).includes(String(spec.label))), "aproximación del plan listada: " + spec.id);
  assert.ok(info.includes("Especificaciones y fuentes"), "la sesión activa sigue mostrando las especificaciones del plan");
  assert.ok(info.includes("Fuente: "), "las especificaciones citan sus fuentes");

  reg("juego-info-cerrar").click();
  await settle();
  assert.equal(reg("juego-info").hidden, true, "el botón Cerrar cierra Información y avisos");
  assert.equal(reg("juego-paso-pill").textContent, "Sin empezar", "abrir y cerrar Información no cambia el estado de la sesión");

  // El menú ☰ sigue cerrándose con Escape (P2-03) y devuelve el foco al botón ☰.
  reg("juego-btn-menu").click();
  await settle();
  assert.equal(reg("juego-menu").hidden, false);
  fireDocument("keydown", { key: "Escape", target: body, preventDefault() {} });
  await settle();
  assert.equal(reg("juego-menu").hidden, true, "Escape cierra el menú ☰");
  assert.equal(reg("juego-btn-menu").getAttribute("aria-expanded"), "false", "aria-expanded coherente tras cerrar");
});

test("UI (humo) · modo consulta fail-closed: #juego sigue visible, sin controles de sesión y con el visor en estudio", async () => {
  const handler = makeHandler(packsWithNonExecutableGt86());
  const catalog = gt86Catalog(handler);
  const specs = Array.isArray(catalog.specs) ? catalog.specs : [];
  const verifiedSupport = specs.some((s: any) => typeof s.id === "string" && s.id.indexOf("lift.support_points") === 0 && s.status === "verified");
  const recorder = emptyRecorder();
  await loadApp(handler, { viewer3d: viewerDouble(recorder) });
  await settleAll(7);

  assert.equal(documentShim.body.getAttribute("data-modo"), "juego", "no hay vista clásica a la que caer");
  assert.equal(reg("juego").hidden, false, "#juego sigue visible en modo consulta");
  assert.equal(reg("juego").getAttribute("data-estado"), "consulta");
  assert.equal(reg("juego-paso-pill").textContent, "Modo consulta");
  assert.equal(textOf(reg("juego-titulo")), "Sesión no disponible");
  assert.ok(textOf(reg("juego-instruccion")).length > 0, "se muestra el motivo real del bloqueo");
  assert.equal(hintKind(), "warn", "la pista avisa del modo consulta");
  assert.equal(findAll(reg("juego-acciones"), (el) => el.tagName === "button").length, 0, "sin controles para iniciar ni simular");
  for (const id of ["juego-btn-nueva", "juego-btn-abortar", "juego-btn-replay"]) {
    assert.equal(reg(id).disabled, true, "control deshabilitado en modo consulta: " + id);
  }
  // La UI no envía ninguna acción de paso al núcleo (como mucho el sondeo de inicio/aborto).
  assert.ok(postedActions.every((a) => a.type === "start_session" || a.type === "abort_session"), "sin acciones de paso en consulta");
  assert.equal(requestedUrls.some((u) => /subaru|brz/i.test(u)), false, "ninguna petición al pack oculto");

  // Información y avisos sigue accesible.
  reg("juego-btn-info-inline").click();
  await settle();
  assert.equal(reg("juego-info").hidden, false, "Información y avisos accesible en consulta");
  const info = textOf(reg("juego-info-body"));
  assert.ok(info.includes("Aviso persistente del pack"), "incluye el aviso persistente");
  assert.ok(info.includes("Uso y límites"), "incluye los límites de uso");
  assert.ok(info.includes("Marcas y afiliación"), "incluye marcas y afiliación (GT-168)");
  assert.ok(info.includes("no está afiliado, patrocinado ni respaldado por Toyota, Subaru"), "no afiliación visible también en modo consulta (GT-168)");
  reg("juego-info-cerrar").click();
  await settle();
  assert.equal(reg("juego-info").hidden, true);

  // Visor 3D: modelo fiel cargado, escena de estudio y hotspots solo derivados del pack.
  assert.equal(recorder.created, 1, "el visor 3D se crea una vez");
  assert.equal(reg("viewer3d-card").hidden, false, "el visor 3D es la vista principal del GT86");
  assert.ok(textOf(reg("viewer3d-status")).includes("Modelo fiel"), "el modelo fiel se carga como vista principal: " + textOf(reg("viewer3d-status")));
  assert.equal(recorder.sceneModes[recorder.sceneModes.length - 1], "estudio", "sin estado de sesión se deja la escena de estudio");
  assert.ok(recorder.workshopStates.length > 0, "el visor recibe el estado de la escena de taller");
  for (const state of recorder.workshopStates) assert.notEqual(state.supported, true, "sin sesión no se declara ni se eleva nada (fail-closed)");
  const lastShop = recorder.workshopStates[recorder.workshopStates.length - 1];
  assert.ok(Array.isArray(lastShop.tools) && lastShop.tools.length > 0, "las herramientas del catálogo llegan al visor");
  for (const tool of lastShop.tools) assert.equal("size" in tool, false, "no se envía ningún valor técnico al visor: " + JSON.stringify(tool));
  const states = recorder.hotspotStates[recorder.hotspotStates.length - 1] as Record<string, string>;
  assert.ok(states !== undefined && Object.keys(states).length > 0, "se aplica el estado derivado del pack");
  for (const id of Object.keys(states)) assert.ok(["idle", "blocked"].includes(states[id]), "sin sesión no se declara disponible, activo ni completado: " + id + "=" + String(states[id]));
  assert.equal(states["apoyo_del_izq"], verifiedSupport ? "idle" : "blocked", "el punto de apoyo solo se desbloquea si el pack tiene una spec verificada de puntos de soporte");
});

test("UI (humo) · con sesión GT86 el visor recibe escena de taller, hotspots del paso activo y el estado del vano", async () => {
  const recorder = emptyRecorder();
  await loadApp(makeHandler(), { viewer3d: viewerDouble(recorder) });
  await settleAll(7);

  assert.equal(recorder.sceneModes[recorder.sceneModes.length - 1], "taller", "con estado de sesión la escena por defecto es la de taller");
  reg("juego-btn-empezar").click();
  await settle();
  assert.equal(reg("juego-paso-pill").textContent, "Paso 1/23");
  let states = recorder.hotspotStates[recorder.hotspotStates.length - 1] as Record<string, string>;
  assert.equal(Object.values(states).some((v) => v === "active"), false, "en verificación ningún hotspot está activo");

  await markAllConditions();
  reg("juego-btn-comprobar").click();
  await settle();
  assert.equal(reg("juego-paso-pill").textContent, "Paso 2/23");
  states = recorder.hotspotStates[recorder.hotspotStates.length - 1] as Record<string, string>;
  assert.equal(states["apoyo_del_izq"], "active", "los puntos de apoyo son el objetivo del paso 2");
  assert.notEqual(states["tapa_llenado"], "active", "la pieza del paso anterior no queda activa");
  assert.deepEqual(recorder.hotspotFilters[recorder.hotspotFilters.length - 1], ["apoyo_del_izq", "apoyo_tras_der"], "paso 2: solo los puntos de apoyo");
  assert.notEqual(recorder.workshopStates[recorder.workshopStates.length - 1].supported, true, "sin colocar los soportes no se eleva el coche");

  recorder.options.onHotspotClick({ id: "apoyo_tras_der", support: true, label: "Punto de apoyo trasero derecho" });
  await settle();
  assert.equal(reg("juego-paso-pill").textContent, "Paso 3/23");
  assert.equal(recorder.workshopStates[recorder.workshopStates.length - 1].supported, true, "cuando el núcleo declara el vehículo apoyado, el visor lo recibe");
  assert.deepEqual(recorder.hotspotFilters[recorder.hotspotFilters.length - 1], ["tapa_llenado"], "paso 3: solo el hotspot de la pieza objetivo");
  states = recorder.hotspotStates[recorder.hotspotStates.length - 1] as Record<string, string>;
  assert.equal(states["tapa_llenado"], "active", "el hotspot del paso activo refleja el estado del núcleo");
  assert.notEqual(states["apoyo_del_izq"], "active", "el anillo activo anterior se retira");
  assert.equal(lastBay(recorder).activePart, "tapa_llenado");
  const tools = findAll(reg("viewer3d-tools"), (el) => el.tagName === "li");
  assert.ok(tools.length > 0, "la lista de herramientas se pinta");
});

test("UI (humo) · menú ☰ en la vista única: replay, exportar Markdown/JSON y abrir sesión nueva", async () => {
  const recorder = emptyRecorder();
  await loadApp(makeHandler(), { viewer3d: viewerDouble(recorder) });
  await settleAll(7);
  reg("juego-btn-empezar").click();
  await settle();
  assert.equal(reg("juego-paso-pill").textContent, "Paso 1/23");

  // Replay determinista desde el menú.
  reg("juego-btn-menu").click();
  await settle();
  reg("juego-btn-replay").click();
  await settleAll(4);
  assert.ok(hintText().includes("Replay"), "el replay deja constancia en la pista: " + hintText());
  assert.equal(reg("juego").getAttribute("data-estado"), "in_progress", "la vista única sigue en la sesión");

  // Exportar informe Markdown.
  reg("juego-btn-menu").click();
  await settle();
  reg("juego-btn-export-md").click();
  await settleAll(4);
  assert.ok(exportedBlobs.length >= 1, "el informe Markdown se descarga");
  assert.ok(hintText().includes("Informe exportado"), "la pista anuncia el informe: " + hintText());
  assert.ok(createdAnchors.some((a) => String(a.getAttribute("download") ?? "").endsWith(".md")), "enlace de descarga .md");

  // Exportar checklist JSON.
  reg("juego-btn-menu").click();
  await settle();
  reg("juego-btn-export-json").click();
  await settleAll(4);
  assert.ok(exportedBlobs.length >= 2, "también se descarga el checklist JSON");
  assert.ok(createdAnchors.some((a) => String(a.getAttribute("download") ?? "").endsWith(".json")), "enlace de descarga .json");
  assert.ok(hintText().includes("Informe exportado"), "la pista anuncia el JSON: " + hintText());

  // Abrir sesión nueva sin salir de la vista única.
  reg("juego-btn-menu").click();
  await settle();
  reg("juego-btn-nueva").click();
  await settleAll(4);
  assert.equal(reg("juego-paso-pill").textContent, "Sin empezar", "sesión nueva en la misma vista única");
  assert.equal(documentShim.body.getAttribute("data-modo"), "juego");
  assert.equal(reg("juego").hidden, false);
});
